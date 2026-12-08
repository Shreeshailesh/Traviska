const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Trip = require("../models/Trip");
const TripSlot = require("../models/TripSlot");
const Coupon = require("../models/Coupon");
const BookingRequest = require("../models/BookingRequest");
const Invoice = require("../models/Invoice");
const PaymentEvent = require("../models/PaymentEvent");
const { POLICY_VERSION, isPartialPaymentBooking, calculateCancellationRefund } = require("../services/cancellationPolicyService");
const {
  queueAndSendEmail,
  queueAndSendWhatsApp,
  sendStaffAlertEmail,
} = require("../services/notificationOutboxService");
const { renderCustomerEmail } = require("../services/emailTemplateService");
const { getPolicyAttachmentFilename } = require("../services/policyPdfService");
const { sendDepartureGroupLinkWhatsApp } = require("../services/whatsappService");

// Helper to format dates in Indian Standard Time (Asia/Kolkata)
function formatISTDate(rawDate) {
  if (!rawDate) return "Upcoming";
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

// Format booking code consistently: TVK + 4 chars from ID or custom code
function formatBookingCode(booking) {
  if (booking.bookingCode && booking.bookingCode.trim()) {
    return booking.bookingCode.trim().toUpperCase();
  }
  const idStr = String(booking._id || "");
  return `TVK${idStr.slice(-4).toUpperCase()}`;
}

module.exports = function adminBookingRoutes({ authMiddleware, adminMiddleware }) {
  const router = express.Router();

  /**
   * GET /admin/bookings/overview
   * Returns all trips, their departure slots, and booking capacities
   */
  router.get("/admin/bookings/overview", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const [trips, slots, bookings] = await Promise.all([
        Trip.find().sort({ createdAt: -1 }).lean(),
        TripSlot.find()
          .populate("assignedCaptain", "name phone rating role photo")
          .populate("assignedCaptains.captain", "name phone rating role photo")
          .sort({ date: 1 })
          .lean(),
        Booking.find().select("slotId trip travellers status isRescheduled createdAt").lean(),
      ]);

      // Map slots by tripId
      const slotsByTrip = new Map();
      slots.forEach((s) => {
        const tripId = String(s.trip?._id || s.trip || "");
        if (!slotsByTrip.has(tripId)) {
          slotsByTrip.set(tripId, []);
        }
        slotsByTrip.get(tripId).push(s);
      });

      // Count bookings by slotId and track latest booking per trip
      const slotBookingCounts = new Map();
      const tripBookingCounts = new Map();
      const tripLatestBookingAt = new Map();

      bookings.forEach((b) => {
        if (b.status === "Cancelled") return;
        const count = Number(b.travellers) || 1;
        const bCreatedAt = b.createdAt ? new Date(b.createdAt).getTime() : 0;

        if (b.slotId) {
          const sid = String(b.slotId?._id || b.slotId);
          slotBookingCounts.set(sid, (slotBookingCounts.get(sid) || 0) + count);
        }

        // Track by trip title
        const bTripTitle = (b.trip?.title || "").trim().toLowerCase();
        if (bTripTitle) {
          tripBookingCounts.set(bTripTitle, (tripBookingCounts.get(bTripTitle) || 0) + count);
          if (bCreatedAt > (tripLatestBookingAt.get(bTripTitle) || 0)) {
            tripLatestBookingAt.set(bTripTitle, bCreatedAt);
          }
        }
      });

      // Deduplicate catalog trips by title; keep every Private trip distinct by its own _id
      const tripMapByTitle = new Map();
      trips.forEach((t) => {
        const normTitle = (t.title || "").trim().toLowerCase();
        if (!normTitle) return;
        const mapKey = t.isPrivate ? `private:${String(t._id)}` : `catalog:${normTitle}`;
        if (!tripMapByTitle.has(mapKey)) {
          tripMapByTitle.set(mapKey, { ...t, duplicateIds: [String(t._id)] });
        } else {
          tripMapByTitle.get(mapKey).duplicateIds.push(String(t._id));
        }
      });

      const uniqueTrips = Array.from(tripMapByTitle.values());

      // Build rich trip list
      const tripList = uniqueTrips.map((t) => {
        // Collect all slots belonging to this trip or any of its duplicate IDs
        let tripSlots = [];
        t.duplicateIds.forEach((tid) => {
          const sList = slotsByTrip.get(tid) || [];
          tripSlots = tripSlots.concat(sList);
        });

        // Deduplicate slots by _id
        const uniqueSlotMap = new Map();
        tripSlots.forEach((s) => uniqueSlotMap.set(String(s._id), s));
        const deduplicatedSlots = Array.from(uniqueSlotMap.values());

        // Sort slots by date (upcoming first)
        deduplicatedSlots.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        let totalCapacity = 0;
        let totalBooked = 0;

        const departures = deduplicatedSlots.map((s) => {
          const sid = String(s._id);
          // Prioritize actual confirmed bookings in the Booking collection
          const actualBooked = slotBookingCounts.get(sid) || 0;
          const capacity = Number(s.totalSlots) || 24;

          totalCapacity += capacity;
          totalBooked += actualBooked;

          // Asynchronously sync TripSlot.bookedSlots in the DB if it is out of sync
          if (Number(s.bookedSlots) !== actualBooked) {
            TripSlot.updateOne({ _id: s._id }, { bookedSlots: actualBooked }).exec().catch(() => {});
          }

          return {
            _id: s._id,
            date: s.date,
            formattedDate: formatISTDate(s.date),
            totalSlots: capacity,
            bookedSlots: actualBooked,
            availableSlots: Math.max(0, capacity - actualBooked),
            isClosed: Boolean(s.isClosed),
            assignedCaptain: s.assignedCaptain || null,
            assignedCaptains: s.assignedCaptains || [],
            whatsappGroupLink: s.whatsappGroupLink || "",
            photoDriveLink: s.photoDriveLink || "",
            billDriveLink: s.billDriveLink || "",
          };
        });

        // Primary departure: prioritize one that has real bookings, then upcoming, then first
        const primarySlot =
          departures.find((d) => d.bookedSlots > 0) ||
          departures.find((d) => new Date(d.date) >= new Date()) ||
          departures[0];

        // Clean default images
        const tripImage =
          t.image && t.image.trim()
            ? t.image
            : Array.isArray(t.photos) && t.photos.length > 0
            ? t.photos[0]
            : "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500";

        const normTitle = (t.title || "").trim().toLowerCase();
        const latestBookingTime = tripLatestBookingAt.get(normTitle) || 0;

        return {
          _id: t._id,
          title: t.title?.trim() || "Trip Package",
          location: t.location?.trim() || "India",
          duration: t.duration?.trim() || "2 Days / 1 Night",
          price: Number(t.price) || 0,
          image: tripImage,
          isPrivate: Boolean(t.isPrivate),
          departuresCount: departures.length,
          totalCapacity: totalCapacity > 0 ? totalCapacity : 24,
          totalBooked: totalBooked,
          departures,
          primaryDeparture: primarySlot || null,
          latestBookingAt: latestBookingTime,
        };
      });

      // Sort trips: trips with most recent bookings first, then totalBooked, then alphabetically
      tripList.sort((a, b) => {
        if (b.latestBookingAt !== a.latestBookingAt) {
          return b.latestBookingAt - a.latestBookingAt;
        }
        if (b.totalBooked !== a.totalBooked) {
          return b.totalBooked - a.totalBooked;
        }
        return (a.title || "").localeCompare(b.title || "");
      });

      return res.json({
        success: true,
        trips: tripList,
        totalTrips: tripList.length,
      });
    } catch (err) {
      console.error("Failed to load bookings overview:", err);
      return res.status(500).json({
        success: false,
        message: err.message || "Failed to load bookings overview",
      });
    }
  });

  /**
   * GET /admin/bookings/list
   * Returns list of bookings filtered by tripId, slotId, status tab, pickup, search query
   */
  router.get("/admin/bookings/list", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { tripId, slotId, tab = "booked", search = "", pickup = "", status = "" } = req.query;

      let filtered = [];

      if (slotId && slotId !== "all" && mongoose.isValidObjectId(slotId)) {
        // Query specific departure slot
        const targetSlot = await TripSlot.findById(slotId).populate("trip", "title").lean();
        const targetSlotIdStr = String(slotId);
        let slotDateStr = "";
        try {
          if (targetSlot?.date) {
            slotDateStr = new Date(targetSlot.date).toISOString().split("T")[0];
          }
        } catch {}

        const queryOr = [
          { slotId: new mongoose.Types.ObjectId(slotId) },
          { slotId: targetSlotIdStr },
        ];

        filtered = await Booking.find({ $or: queryOr })
          .populate({
            path: "slotId",
            populate: { path: "trip", select: "title location duration price image" },
          })
          .sort({ createdAt: -1 })
          .lean();

        // If no bookings matched direct slotId, check fallback by slot date & trip title
        if (filtered.length === 0 && targetSlot?.trip?.title && slotDateStr) {
          const tripTitle = targetSlot.trip.title.trim();
          const fallbackBookings = await Booking.find({
            "trip.title": new RegExp(`^${tripTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
          })
            .populate({
              path: "slotId",
              populate: { path: "trip", select: "title location duration price image" },
            })
            .sort({ createdAt: -1 })
            .lean();

          filtered = fallbackBookings.filter((b) => {
            if (!b.date) return false;
            try {
              const bDateStr = new Date(b.date).toISOString().split("T")[0];
              return bDateStr === slotDateStr;
            } catch {
              return String(b.date).includes(slotDateStr);
            }
          });
        }
      } else if (tripId && mongoose.isValidObjectId(tripId)) {
        // Find all bookings for this trip (across all departure slots)
        const targetTrip = await Trip.findById(tripId).select("title isPrivate").lean();
        const targetTitle = targetTrip?.title?.trim();

        if (targetTrip?.isPrivate) {
          // Private trips must match strictly by their own slots so unrelated/old bookings with the same title never leak in
          const tripSlots = await TripSlot.find({ trip: tripId }).select("_id").lean();
          const slotIds = tripSlots.map((s) => s._id);
          filtered = slotIds.length
            ? await Booking.find({ slotId: { $in: slotIds } })
                .populate({
                  path: "slotId",
                  populate: { path: "trip", select: "title location duration price image isPrivate" },
                })
                .sort({ createdAt: -1 })
                .lean()
            : [];
        } else {
          const matchingTrips = targetTitle
            ? await Trip.find({
                isPrivate: { $ne: true },
                title: new RegExp(`^${targetTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
              })
                .select("_id")
                .lean()
            : [];
          const allTripIds = [tripId, ...matchingTrips.map((t) => String(t._id))];

          const tripSlots = await TripSlot.find({ trip: { $in: allTripIds } }).select("_id").lean();
          const slotIds = tripSlots.map((s) => s._id);

          const query = {
            isPrivateTrip: { $ne: true },
            $or: [
              { slotId: { $in: slotIds } },
              ...(targetTitle
                ? [{ "trip.title": new RegExp(`^${targetTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") }]
                : []),
            ],
          };

          filtered = await Booking.find(query)
            .populate({
              path: "slotId",
              populate: { path: "trip", select: "title location duration price image isPrivate" },
            })
            .sort({ createdAt: -1 })
            .lean();
        }
      } else {
        // "all" view - return all bookings
        filtered = await Booking.find()
          .populate({
            path: "slotId",
            populate: { path: "trip", select: "title location duration price image" },
          })
          .sort({ createdAt: -1 })
          .lean();
      }

      // Collect available pickups
      const pickupSet = new Set();
      filtered.forEach((b) => {
        if (b.pickupDetails?.name && b.pickupDetails.name.trim()) {
          pickupSet.add(b.pickupDetails.name.trim());
        } else if (b.pickupLocation && b.pickupLocation.trim()) {
          pickupSet.add(b.pickupLocation.trim());
        }
      });

      // Calculate tab counts for current view
      let bookedCount = 0;
      let partiallyPaidCount = 0;
      let rescheduledCount = 0;
      let cancelledCount = 0;

      filtered.forEach((b) => {
        if (b.status === "Cancelled") {
          cancelledCount += 1;
        } else {
          bookedCount += 1;
          if (b.bookingPaymentState === "Partially Paid" || Number(b.outstandingAmount || 0) > 0) {
            partiallyPaidCount += 1;
          }
        }

        if (b.isRescheduled || (Array.isArray(b.rescheduleHistory) && b.rescheduleHistory.length > 0)) {
          rescheduledCount += 1;
        }
      });

      // Filter by tab
      if (tab === "booked") {
        filtered = filtered.filter((b) => b.status !== "Cancelled");
      } else if (tab === "partiallyPaid") {
        filtered = filtered.filter(
          (b) => b.status !== "Cancelled" && (b.bookingPaymentState === "Partially Paid" || Number(b.outstandingAmount || 0) > 0)
        );
      } else if (tab === "rescheduled") {
        filtered = filtered.filter(
          (b) => b.isRescheduled || (Array.isArray(b.rescheduleHistory) && b.rescheduleHistory.length > 0)
        );
      } else if (tab === "cancelled") {
        filtered = filtered.filter((b) => b.status === "Cancelled");
      }

      // Filter by pickup
      if (pickup && pickup !== "all") {
        filtered = filtered.filter((b) => b.pickupLocation?.trim() === pickup.trim());
      }

      // Filter by status (Paid, Pending, Failed)
      if (status && status !== "all") {
        filtered = filtered.filter((b) => b.paymentStatus === status || b.status === status);
      }

      // Filter by search query
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter((b) => {
          const code = formatBookingCode(b).toLowerCase();
          const name = String(b.name || "").toLowerCase();
          const phone = String(b.phone || "").toLowerCase();
          const email = String(b.email || "").toLowerCase();
          const pickupLoc = String(b.pickupLocation || "").toLowerCase();
          return (
            code.includes(q) ||
            name.includes(q) ||
            phone.includes(q) ||
            email.includes(q) ||
            pickupLoc.includes(q)
          );
        });
      }

      // Pre-load all trip slots to ensure departure WhatsApp group link is always resolved
      const allTripSlots = await TripSlot.find().lean();
      const slotMap = new Map();
      allTripSlots.forEach((s) => {
        slotMap.set(String(s._id), s);
        if (s.date) {
          try {
            const dStr = new Date(s.date).toISOString().split("T")[0];
            slotMap.set(`${s.trip}_${dStr}`, s);
            if (!slotMap.has(dStr)) slotMap.set(dStr, s);
          } catch {}
        }
      });

      // Format response records cleanly
      const formattedBookings = filtered.map((b) => {
        // Resolve trip information
        const tripTitle =
          b.slotId?.trip?.title?.trim() ||
          b.trip?.title?.trim() ||
          "Custom Trip";
        const tripLocation =
          b.slotId?.trip?.location?.trim() ||
          b.trip?.location?.trim() ||
          "India";
        const tripDuration =
          b.slotId?.trip?.duration?.trim() ||
          b.trip?.duration?.trim() ||
          "2 Days / 1 Night";

        // Resolve departure date & slot
        const departureDate = b.slotId?.date || b.date;
        const formattedDate = formatISTDate(departureDate);

        let dateKey = "";
        try {
          if (b.date) dateKey = new Date(b.date).toISOString().split("T")[0];
        } catch {}

        const matchedSlot =
          b.slotId && typeof b.slotId === "object" && b.slotId.whatsappGroupLink !== undefined
            ? b.slotId
            : slotMap.get(String(b.slotId?._id || b.slotId)) || (dateKey ? slotMap.get(dateKey) : null);

        const slotWhatsappGroupLink = (matchedSlot?.whatsappGroupLink || "").trim();
        const resolvedSlotId = matchedSlot?._id ? String(matchedSlot._id) : (b.slotId?._id || b.slotId || null);

        return {
          _id: b._id,
          bookingCode: formatBookingCode(b),
          isPrivateTrip: Boolean(b.isPrivateTrip),
          name: b.name?.trim() || "Traveller",
          phone: b.phone?.trim() || "-",
          email: b.email?.trim() || "",
          travellers: Number(b.travellers) || 1,
          travellerDetails: Array.isArray(b.travellerDetails) ? b.travellerDetails : [],
          pickupLocation:
            b.pickupDetails?.name
              ? `${b.pickupDetails.name}${b.pickupDetails.pickupTime ? ` (${b.pickupDetails.pickupTime})` : ""}`
              : b.pickupLocation?.trim() || "Standard Pickup",
          pickupDetails: b.pickupDetails || {
            name: b.pickupLocation?.trim() || "",
            address: "",
            landmark: "",
            pickupTime: "",
            googleMapsUrl: "",
          },
          pickupLocationId: b.pickupLocationId || null,
          amount: Number(b.total) || 0,
          originalTotal: b.originalTotal != null ? Number(b.originalTotal) : Number(b.total) || 0,
          couponCode: b.couponCode || null,
          discountAmount: Number(b.discountAmount) || 0,
          paymentStatus: b.paymentStatus || "Pending",
          bookingPaymentState: b.bookingPaymentState || (b.paymentStatus === "Paid" ? "Fully Paid" : "Unpaid"),
          paidAmount: Number(b.paidAmount || (b.paymentStatus === "Paid" ? b.total || 0 : 0)),
          outstandingAmount:
            b.outstandingAmount != null
              ? Number(b.outstandingAmount)
              : Math.max(0, Number(b.total || 0) - Number(b.paidAmount || (b.paymentStatus === "Paid" ? b.total || 0 : 0))),
          captainCollection: b.captainCollection || null,
          paymentMethod: b.paymentMethod || "Online",
          paymentReference: b.paymentReference || b.paymentId || "-",
          status: b.status || "Confirmed",
          isRescheduled: Boolean(b.isRescheduled),
          rescheduledAt: b.rescheduledAt || null,
          rescheduleHistory: b.rescheduleHistory || [],
          cancelledAt: b.cancelledAt || null,
          cancellationReason: b.cancellationReason || "",
          cancellationNotes: b.cancellationNotes || "",
          requests: b.requests || "",
          date: formattedDate,
          rawDate: departureDate,
          trip: {
            title: tripTitle,
            location: tripLocation,
            duration: tripDuration,
            image: b.slotId?.trip?.image || b.trip?.image || "",
          },
          slotId: resolvedSlotId,
          slotWhatsappGroupLink,
          createdAt: b.createdAt,
        };
      });

      return res.json({
        success: true,
        bookings: formattedBookings,
        counts: {
          booked: bookedCount,
          partiallyPaid: partiallyPaidCount,
          rescheduled: rescheduledCount,
          cancelled: cancelledCount,
          total: bookedCount + cancelledCount,
        },
        availablePickups: Array.from(pickupSet),
      });
    } catch (err) {
      console.error("Failed to load bookings list:", err);
      return res.status(500).json({
        success: false,
        message: err.message || "Failed to load bookings list",
      });
    }
  });

  /**
   * POST /admin/bookings/:id/reschedule
   * Reschedules a booking to a new valid departure slot and updates seat capacities
   */
  router.post("/admin/bookings/:id/reschedule", authMiddleware, adminMiddleware, async (req, res) => {
    const { newSlotId, reason } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    if (!newSlotId || !mongoose.isValidObjectId(newSlotId)) {
      return res.status(400).json({ success: false, message: "Please select a valid departure slot" });
    }

    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: "Booking not found" });
      }

      if (booking.status === "Cancelled") {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "Cancelled bookings cannot be rescheduled. Please create a new booking.",
        });
      }

      const currentSlotId = booking.slotId ? String(booking.slotId) : null;
      if (currentSlotId === String(newSlotId)) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "Booking is already scheduled for this departure date",
        });
      }

      const newSlot = await TripSlot.findById(newSlotId).populate("trip").session(session);
      if (!newSlot) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: "Selected departure slot not found" });
      }

      if (newSlot.isClosed) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "The selected departure slot is closed for new bookings",
        });
      }

      const travellersCount = Number(booking.travellers) || 1;
      const isConfirmed = booking.status === "Confirmed";
      const availableSeats = (newSlot.totalSlots || 24) - (newSlot.bookedSlots || 0);

      if (availableSeats < travellersCount) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: `Insufficient seats available in selected departure (Only ${availableSeats} seats left, needed ${travellersCount})`,
        });
      }

      let oldDateStr = booking.date || "Previous Date";
      if (currentSlotId) {
        if (isConfirmed) {
          // Atomically reserve seats in the new slot BEFORE releasing the old slot
          const reservedNewSlot = await TripSlot.findOneAndUpdate(
            {
              _id: newSlotId,
              isClosed: false,
              $expr: {
                $gte: [
                  { $subtract: ["$totalSlots", "$bookedSlots"] },
                  travellersCount,
                ],
              },
            },
            { $inc: { bookedSlots: travellersCount } },
            { new: true, session }
          );

          if (!reservedNewSlot) {
            await session.abortTransaction();
            return res.status(409).json({
              success: false,
              message: "Not enough seats available in selected departure",
            });
          }

          const oldSlot = await TripSlot.findOneAndUpdate(
            {
              _id: currentSlotId,
              bookedSlots: { $gte: travellersCount },
            },
            { $inc: { bookedSlots: -travellersCount } },
            { new: true, session }
          );
          if (oldSlot) {
            oldDateStr = formatISTDate(oldSlot.date);
          }
        } else {
          const oldSlot = await TripSlot.findById(currentSlotId).session(session);
          if (oldSlot) {
            oldDateStr = formatISTDate(oldSlot.date);
          }
        }
      } else if (isConfirmed) {
        const reservedNewSlot = await TripSlot.findOneAndUpdate(
          {
            _id: newSlotId,
            isClosed: false,
            $expr: {
              $gte: [
                { $subtract: ["$totalSlots", "$bookedSlots"] },
                travellersCount,
              ],
            },
          },
          { $inc: { bookedSlots: travellersCount } },
          { new: true, session }
        );
        if (!reservedNewSlot) {
          await session.abortTransaction();
          return res.status(409).json({
            success: false,
            message: "Not enough seats available in selected departure",
          });
        }
      }

      // Step 3: Record reschedule history
      const rescheduleEntry = {
        previousSlotId: currentSlotId ? new mongoose.Types.ObjectId(currentSlotId) : null,
        previousDate: oldDateStr,
        newSlotId: newSlot._id,
        newDate: formatISTDate(newSlot.date),
        reason: reason?.trim() || "Rescheduled by Admin",
        rescheduledAt: new Date(),
        rescheduledBy: req.user?.name || "Admin",
      };

      booking.slotId = newSlot._id;
      booking.date = formatISTDate(newSlot.date);
      booking.isRescheduled = true;
      booking.rescheduledAt = new Date();
      booking.rescheduledFrom = oldDateStr;
      booking.rescheduleReason = reason?.trim() || "Rescheduled by Admin";
      booking.bookingState = "Rescheduled";
      booking.rescheduleCount = (booking.rescheduleCount || 0) + 1;

      if (!Array.isArray(booking.rescheduleHistory)) {
        booking.rescheduleHistory = [];
      }
      booking.rescheduleHistory.push(rescheduleEntry);

      // If target trip package updated
      if (newSlot.trip) {
        booking.trip = {
          title: newSlot.trip.title,
          location: newSlot.trip.location,
          duration: newSlot.trip.duration,
          price: String(newSlot.trip.price),
          image: newSlot.trip.image,
          description: newSlot.trip.description,
        };
      }

      await booking.save({ session });
      await session.commitTransaction();

      // Record durable BookingRequest & send customer/staff notifications
      try {
        const newDateStr = formatISTDate(newSlot.date);
        const reqDoc = await BookingRequest.create({
          requestCode: `REQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          bookingId: booking._id,
          bookingCode: formatBookingCode(booking),
          customerId: booking.customerId || null,
          customerSnapshot: { name: booking.name || "", email: booking.email || "", phone: booking.phone || "" },
          tripTitle: booking.trip?.title || "",
          requestType: "CustomerReschedule",
          status: "Completed",
          reason: booking.rescheduleReason,
          oldSlotId: currentSlotId || null,
          oldDate: oldDateStr,
          proposedSlotId: newSlot._id,
          proposedDate: newDateStr,
          travellers: travellersCount,
          reviewedBy: req.user?.email || req.user?.name || "Admin",
          reviewedAt: new Date(),
          isReadByAdmin: true,
          auditHistory: [
            {
              action: "Admin Rescheduled Booking",
              actor: req.user?.email || req.user?.name || "Admin",
              note: `Moved ${travellersCount} seat(s) from ${oldDateStr} to ${newDateStr}.`,
            },
          ],
        });

        const adminReschedEmail = renderCustomerEmail({
          eyebrow: "RESCHEDULE UPDATE",
          statusLabel: "Rescheduled",
          statusTone: "success",
          title: "Booking Rescheduled",
          customerName: booking.name || "Traveller",
          introParagraphs: [
            `Your booking ${formatBookingCode(booking)} for ${booking.trip?.title || "Traviska Trip"} has been rescheduled.`,
          ],
          details: [
            { label: "Booking ID", value: formatBookingCode(booking) },
            { label: "Trip", value: booking.trip?.title || "Traviska Trip" },
            { label: "Previous Date", value: oldDateStr },
            { label: "New Departure Date", value: newDateStr, highlight: true },
            { label: "Reason", value: booking.rescheduleReason },
          ],
          nextStepsBody: "Your seats are confirmed on the new departure date. View updated itinerary details in My Trips.",
          ctaLabel: "View My Trips",
          ctaUrl: "https://traviska.com/customer/dashboard",
          policyAttachmentName: getPolicyAttachmentFilename(booking.policyVersion || POLICY_VERSION),
        });

        await queueAndSendEmail({
          audience: "customer",
          eventType: "AdminRescheduledBooking",
          bookingId: booking._id,
          requestId: reqDoc._id,
          recipient: booking.email,
          subject: `Traviska — Booking Rescheduled (${formatBookingCode(booking)})`,
          textBody: adminReschedEmail.text,
          htmlBody: adminReschedEmail.html,
          attachPolicyVersion: booking.policyVersion || POLICY_VERSION,
          idempotencyKey: `admin-resched-email:${reqDoc._id}`,
        });

        await queueAndSendWhatsApp({
          booking,
          eventType: "AdminRescheduledBooking",
          requestId: reqDoc._id,
          templateName: process.env.WHATSAPP_RESCHEDULE_CONFIRMED_TEMPLATE_NAME || "traviska_reschedule_confirmed",
          templateParams: [
            booking.name || "Traveller",
            formatBookingCode(booking),
            booking.trip?.title || "Traviska Trip",
            newDateStr,
          ],
          idempotencyKey: `admin-resched-wa:${reqDoc._id}`,
        });

        await sendStaffAlertEmail({
          eventType: "Admin Rescheduled Booking",
          booking,
          request: reqDoc,
          summaryText: `Booking rescheduled from ${oldDateStr} to ${newDateStr}. Reason: ${booking.rescheduleReason}`,
          idempotencyKeyPrefix: `staff-admin-resched:${reqDoc._id}`,
        });
      } catch (notifErr) {
        console.warn("Post-reschedule request/notification warning:", notifErr.message);
      }

      return res.json({
        success: true,
        message: `Booking successfully rescheduled to ${formatISTDate(newSlot.date)}`,
        booking,
        targetTripId: newSlot.trip?._id ? String(newSlot.trip._id) : (newSlot.trip ? String(newSlot.trip) : null),
        targetSlotId: String(newSlot._id),
      });
    } catch (err) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      console.error("Reschedule failed:", err);
      return res.status(500).json({
        success: false,
        message: err.message || "Failed to reschedule booking",
      });
    } finally {
      await session.endSession();
    }
  });

  /**
   * POST /admin/bookings/:id/cancel
   * Cancels a booking, releases its reserved seats, and updates booking status
   */
  router.post("/admin/bookings/:id/cancel", authMiddleware, adminMiddleware, async (req, res) => {
    const { reason = "Cancelled by admin", notes = "" } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: "Booking not found" });
      }

      if (booking.status === "Cancelled") {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "This booking is already cancelled",
        });
      }

      const travellersCount = Number(booking.travellers) || 1;
      const wasConfirmed = booking.status === "Confirmed";

      // Only release seats if the booking had actually confirmed/reserved them
      if (wasConfirmed && booking.slotId) {
        await TripSlot.findOneAndUpdate(
          {
            _id: booking.slotId,
            bookedSlots: { $gte: travellersCount },
          },
          { $inc: { bookedSlots: -travellersCount } },
          { new: true, session }
        );
      }

      // Release coupon usage limit reservation if a confirmed booking used a coupon
      if (wasConfirmed && booking.couponCode) {
        await Coupon.updateOne(
          { code: booking.couponCode, usageCount: { $gt: 0 } },
          { $inc: { usageCount: -1 } },
          { session }
        );
      }

      const source = req.body?.cancellationSource === "Traviska" ? "Traviska" : "Customer";
      const customerFacingReason = String(req.body?.customerFacingExplanation || reason).trim();

      let amountPaidRupees =
        booking.paymentStatus === "Paid"
          ? Math.round(Number(booking.total || 0))
          : Number(booking.paidAmount || 0) > 0
          ? Math.round(Number(booking.paidAmount || 0))
          : 0;
      let slotDate = booking.date;
      try {
        const [inv, slotDoc] = await Promise.all([
          Invoice.findOne({ bookingId: booking._id }).lean(),
          booking.slotId ? TripSlot.findById(booking.slotId).lean() : null,
        ]);
        if (inv?.pricing?.netPaidPaise !== undefined) {
          amountPaidRupees = Math.round(Number(inv.pricing.netPaidPaise) / 100);
        }
        if (slotDoc?.date) slotDate = slotDoc.date;
      } catch {
        // Fallback to booking fields when mocked/unavailable
      }

      const preview = calculateCancellationRefund({
        amountPaidRupees,
        departureDate: slotDate,
        source,
        isPartialPayment: isPartialPaymentBooking(booking),
      });

      booking.status = "Cancelled";
      booking.bookingState = "Cancelled";
      booking.cancellationSource = source;
      booking.cancelledAt = new Date();
      booking.cancelledBy = req.user?.email || req.user?.name || "Admin";
      booking.cancellationReason = reason.trim();
      booking.customerFacingReason = customerFacingReason;
      booking.cancellationNotes = notes.trim();
      booking.refundAmount = preview.eligibleRefundRupees;
      booking.refundStatus = preview.eligibleRefundRupees > 0 ? "Pending" : "None";
      booking.refundState = preview.eligibleRefundRupees > 0 ? "Pending Admin Approval" : "Not Applicable";

      await booking.save({ session });
      await session.commitTransaction();

      try {
        const reqDoc = await BookingRequest.create({
          requestCode: `REQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          bookingId: booking._id,
          bookingCode: formatBookingCode(booking),
          customerId: booking.customerId || null,
          customerSnapshot: { name: booking.name || "", email: booking.email || "", phone: booking.phone || "" },
          tripTitle: booking.trip?.title || "",
          requestType: preview.eligibleRefundRupees > 0 ? "ManualRefundAction" : "CustomerCancel",
          status: preview.eligibleRefundRupees > 0 ? "Pending Review" : "Completed",
          reason: booking.cancellationReason,
          customerExplanation: booking.customerFacingReason,
          internalNotes: booking.cancellationNotes,
          oldSlotId: booking.slotId || null,
          oldDate: formatISTDate(slotDate),
          travellers: travellersCount,
          amountPaidRupees,
          cancellationFeeRupees: preview.cancellationFeeRupees,
          eligibleRefundAmount: preview.eligibleRefundRupees,
          refundPercentage: preview.refundPercentage,
          cancellationSource: source,
          originalPaymentMethod: booking.paymentMethod || "Razorpay",
          gatewayTransactionRef: booking.paymentId || booking.orderId || booking.paymentReference || "",
          policyVersion: booking.policyVersion || POLICY_VERSION,
          refundState: booking.refundState,
          reviewedBy: preview.eligibleRefundRupees > 0 ? "" : req.user?.email || "Admin",
          reviewedAt: preview.eligibleRefundRupees > 0 ? null : new Date(),
          isReadByAdmin: preview.eligibleRefundRupees === 0,
          auditHistory: [
            {
              action: `Admin Cancelled (${source})`,
              actor: req.user?.email || req.user?.name || "Admin",
              note: `${preview.tierLabel}. Refund: ₹${preview.eligibleRefundRupees} (${booking.refundState}).`,
            },
          ],
        });

        const adminCancelRendered = renderCustomerEmail({
          eyebrow: source === "Traviska" ? "TRIP CANCELLATION" : "BOOKING UPDATE",
          statusLabel: booking.refundState,
          statusTone: source === "Traviska" ? "info" : preview.eligibleRefundRupees > 0 ? "warning" : "neutral",
          title: source === "Traviska" ? "Trip Cancelled — 100% Refund" : "Booking Cancellation Confirmed",
          customerName: booking.name || "Traveller",
          introParagraphs: [
            source === "Traviska"
              ? `We regret to inform you that ${booking.trip?.title || "Traviska Trip"} (${formatBookingCode(booking)}) has been cancelled by Traviska. You are entitled to a 100% refund.`
              : `Your booking ${formatBookingCode(booking)} for ${booking.trip?.title || "Traviska Trip"} has been cancelled.`,
          ],
          details: [
            { label: "Booking ID", value: formatBookingCode(booking) },
            { label: "Trip", value: booking.trip?.title || "Traviska Trip" },
            { label: "Departure Date", value: formatISTDate(slotDate) },
            { label: "Reason", value: booking.customerFacingReason },
            { label: "Amount Paid", value: `₹${amountPaidRupees.toLocaleString("en-IN")}` },
            { label: "Cancellation Charge", value: `₹${preview.cancellationFeeRupees.toLocaleString("en-IN")}` },
            { label: "Eligible Refund", value: `₹${preview.eligibleRefundRupees.toLocaleString("en-IN")} (${preview.refundPercentage}%)`, highlight: true },
          ],
          nextStepsBody:
            preview.eligibleRefundRupees > 0
              ? "Your refund payout is awaiting Admin approval and will be processed to your original payment method or verified bank account."
              : "Per the applicable cancellation policy, no refund is due for this cancellation.",
          ctaLabel: "View My Trips",
          ctaUrl: "https://traviska.com/customer/dashboard",
          policyAttachmentName: getPolicyAttachmentFilename(booking.policyVersion || POLICY_VERSION),
        });

        await queueAndSendEmail({
          audience: "customer",
          eventType: source === "Traviska" ? "CompanyTripCancelled" : "CustomerBookingCancelled",
          bookingId: booking._id,
          requestId: reqDoc._id,
          recipient: booking.email,
          subject: `Traviska — Booking Cancelled (${formatBookingCode(booking)})`,
          textBody: adminCancelRendered.text,
          htmlBody: adminCancelRendered.html,
          attachPolicyVersion: booking.policyVersion || POLICY_VERSION,
          idempotencyKey: `admin-cancel-email:${booking._id}`,
        });

        await queueAndSendWhatsApp({
          booking,
          eventType: source === "Traviska" ? "CompanyTripCancelled" : "CustomerBookingCancelled",
          requestId: reqDoc._id,
          templateName:
            source === "Traviska"
              ? process.env.WHATSAPP_COMPANY_CANCELLED_TEMPLATE_NAME || "traviska_company_trip_cancelled"
              : process.env.WHATSAPP_CANCELLED_TEMPLATE_NAME || "traviska_booking_cancelled",
          templateParams: [
            booking.name || "Traveller",
            formatBookingCode(booking),
            booking.trip?.title || "Traviska Trip",
            formatISTDate(slotDate),
            booking.customerFacingReason,
            `₹${preview.eligibleRefundRupees} (${booking.refundState})`,
          ],
          idempotencyKey: `admin-cancel-wa:${booking._id}`,
        });

        await sendStaffAlertEmail({
          eventType: preview.eligibleRefundRupees > 0 ? "Refund Pending Admin Approval" : "Admin Booking Cancelled",
          booking,
          request: reqDoc,
          summaryText: `Admin cancelled (${source}: ${booking.cancellationReason}). Eligible refund: ₹${preview.eligibleRefundRupees}.`,
          idempotencyKeyPrefix: `staff-admin-cancel:${booking._id}`,
        });
      } catch (notifErr) {
        console.warn("Post-cancel request/notification warning:", notifErr.message);
      }

      return res.json({
        success: true,
        message: `Booking ${formatBookingCode(booking)} cancelled successfully. ${travellersCount} seat(s) released.`,
        booking,
      });
    } catch (err) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      console.error("Cancellation failed:", err);
      return res.status(500).json({
        success: false,
        message: err.message || "Failed to cancel booking",
      });
    } finally {
      await session.endSession();
    }
  });

  /**
   * POST /admin/bookings/:id/private-reschedule
   * Reschedule a private trip booking with new date, optional new place, reason, and optional extra charges.
   */
  router.post("/admin/bookings/:id/private-reschedule", authMiddleware, adminMiddleware, async (req, res) => {
    const {
      newDate,
      reason = "Rescheduled by admin",
      newPlace = "",
      extraCharge = 0,
      paymentMethod = "UPI",
      paymentReference = "",
    } = req.body || {};

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }
    const parsedDate = newDate ? new Date(newDate) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ success: false, message: "Please select a valid new departure date." });
    }
    const extraNum = Math.max(0, Math.round(Number(extraCharge) || 0));
    if (extraNum > 0 && paymentMethod !== "Cash" && !String(paymentReference || "").trim()) {
      return res.status(400).json({ success: false, message: "Payment / UTR reference is required for extra charges." });
    }

    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      if (booking.status === "Cancelled") {
        await session.abortTransaction();
        return res.status(400).json({ success: false, message: "Cancelled bookings cannot be rescheduled." });
      }

      const oldDateStr = formatISTDate(booking.date);
      const newDateStr = formatISTDate(parsedDate);
      const oldPlace = booking.trip?.location || "";
      const cleanPlace = String(newPlace || "").trim() || oldPlace;
      const cleanReason = String(reason || "").trim() || "Rescheduled by admin";

      if (booking.slotId) {
        const slot = await TripSlot.findById(booking.slotId).session(session);
        if (slot) {
          slot.date = parsedDate;
          await slot.save({ session });
          if (cleanPlace && cleanPlace !== oldPlace && slot.trip) {
            await Trip.updateOne({ _id: slot.trip }, { $set: { location: cleanPlace } }, { session });
          }
        }
      }

      booking.date = parsedDate;
      if (cleanPlace && booking.trip) {
        booking.trip.location = cleanPlace;
      }
      if (extraNum > 0) {
        booking.total = Number(booking.total || 0) + extraNum;
        booking.paidAmount = Number(booking.paidAmount || 0) + extraNum;
      }
      booking.isRescheduled = true;
      booking.rescheduledAt = new Date();
      booking.rescheduleReason = cleanReason;
      booking.rescheduleHistory = booking.rescheduleHistory || [];
      booking.rescheduleHistory.push({
        oldSlotId: booking.slotId || null,
        newSlotId: booking.slotId || null,
        oldDate: oldDateStr,
        newDate: newDateStr,
        reason: cleanReason,
        note: [
          cleanPlace !== oldPlace ? `Place changed: ${oldPlace} -> ${cleanPlace}` : "",
          extraNum > 0 ? `Extra charge: ₹${extraNum} (${paymentMethod}${paymentReference ? ` • ${paymentReference}` : ""})` : "",
        ]
          .filter(Boolean)
          .join(" | "),
        rescheduledAt: new Date(),
        rescheduledBy: req.user?.email || req.user?.name || "Admin",
      });

      await booking.save({ session });
      await session.commitTransaction();

      if (extraNum > 0) {
        try {
          const isProdEnv = process.env.NODE_ENV === "production";
          await PaymentEvent.create({
            eventId: `PVT_RESCHED_${booking._id}_${Date.now()}`,
            environment: isProdEnv ? "live" : "test",
            isSimulated: !isProdEnv,
            bookingId: booking._id,
            bookingCode: formatBookingCode(booking),
            provider: "admin_manual",
            providerPaymentId: String(paymentReference || "").trim() || `RESCH_${String(booking._id).slice(-6)}`,
            paymentType: "Balance",
            paymentMethod: paymentMethod || "UPI",
            amountPaise: extraNum * 100,
            currency: "INR",
            status: "succeeded",
            verified: true,
            notes: `Private trip reschedule extra charge (${cleanReason})`,
            occurredAt: new Date(),
            createdBy: req.user?._id || null,
          });
          const inv = await Invoice.findOne({ bookingId: booking._id });
          if (inv && inv.pricing) {
            inv.pricing.totalPayablePaise = Number(inv.pricing.totalPayablePaise || 0) + extraNum * 100;
            inv.pricing.netPaidPaise = Number(inv.pricing.netPaidPaise || 0) + extraNum * 100;
            await inv.save();
          }
        } catch (payErr) {
          console.warn("Private reschedule extra charge record warning:", payErr.message);
        }
      }

      try {
        const reqDoc = await BookingRequest.create({
          requestCode: `REQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          bookingId: booking._id,
          bookingCode: formatBookingCode(booking),
          customerId: booking.customerId || null,
          customerSnapshot: { name: booking.name || "", email: booking.email || "", phone: booking.phone || "" },
          tripTitle: booking.trip?.title || "",
          requestType: "CustomerReschedule",
          status: "Completed",
          reason: cleanReason,
          oldSlotId: booking.slotId || null,
          oldDate: oldDateStr,
          proposedSlotId: booking.slotId || null,
          proposedDate: newDateStr,
          travellers: Number(booking.travellers) || 1,
          reviewedBy: req.user?.email || req.user?.name || "Admin",
          reviewedAt: new Date(),
          isReadByAdmin: true,
          auditHistory: [
            {
              action: "Admin Rescheduled Private Trip",
              actor: req.user?.email || req.user?.name || "Admin",
              note: `Moved from ${oldDateStr} to ${newDateStr}${cleanPlace !== oldPlace ? `, place: ${cleanPlace}` : ""}${extraNum > 0 ? `, extra charge: ₹${extraNum}` : ""}.`,
            },
          ],
        });

        const details = [
          { label: "Booking ID", value: formatBookingCode(booking) },
          { label: "Trip", value: booking.trip?.title || "Traviska Trip" },
          { label: "Previous Date", value: oldDateStr },
          { label: "New Departure Date", value: newDateStr, highlight: true },
          { label: "Location / Place", value: cleanPlace || "—" },
          { label: "Reason", value: cleanReason },
        ];
        if (extraNum > 0) {
          details.push({ label: "Extra Charges", value: `₹${extraNum.toLocaleString("en-IN")} (${paymentMethod})` });
        }

        const adminReschedEmail = renderCustomerEmail({
          eyebrow: "RESCHEDULE UPDATE",
          statusLabel: "Rescheduled",
          statusTone: "success",
          title: "Private Trip Rescheduled",
          customerName: booking.name || "Traveller",
          introParagraphs: [
            `Your private trip booking ${formatBookingCode(booking)} (${booking.trip?.title || "Traviska Trip"}) has been rescheduled.`,
          ],
          details,
          nextStepsBody: "Your updated trip schedule is confirmed. View updated details in My Trips.",
          ctaLabel: "View My Trips",
          ctaUrl: "https://traviska.com/customer/dashboard",
          policyAttachmentName: getPolicyAttachmentFilename(booking.policyVersion || POLICY_VERSION),
        });

        await queueAndSendEmail({
          audience: "customer",
          eventType: "AdminRescheduledBooking",
          bookingId: booking._id,
          requestId: reqDoc._id,
          recipient: booking.email,
          subject: `Traviska — Booking Rescheduled (${formatBookingCode(booking)})`,
          textBody: adminReschedEmail.text,
          htmlBody: adminReschedEmail.html,
          attachPolicyVersion: booking.policyVersion || POLICY_VERSION,
          idempotencyKey: `admin-resched-email:${reqDoc._id}`,
        });

        await queueAndSendWhatsApp({
          booking,
          eventType: "AdminRescheduledBooking",
          requestId: reqDoc._id,
          templateName: process.env.WHATSAPP_RESCHEDULE_CONFIRMED_TEMPLATE_NAME || "traviska_reschedule_confirmed",
          templateParams: [
            booking.name || "Traveller",
            formatBookingCode(booking),
            booking.trip?.title || "Traviska Trip",
            newDateStr,
          ],
          idempotencyKey: `admin-resched-wa:${reqDoc._id}`,
        });

        await sendStaffAlertEmail({
          eventType: "Admin Rescheduled Private Trip",
          booking,
          request: reqDoc,
          summaryText: `Private trip rescheduled from ${oldDateStr} to ${newDateStr} (${cleanPlace}). Reason: ${cleanReason}${extraNum > 0 ? `. Extra charge: ₹${extraNum}` : ""}`,
          idempotencyKeyPrefix: `staff-admin-resched:${reqDoc._id}`,
        });
      } catch (notifErr) {
        console.warn("Post-private-reschedule notification warning:", notifErr.message);
      }

      return res.json({
        success: true,
        message: `Private trip rescheduled to ${newDateStr}`,
        booking,
      });
    } catch (err) {
      if (session.inTransaction()) await session.abortTransaction();
      console.error("Private reschedule failed:", err);
      return res.status(500).json({ success: false, message: err.message || "Failed to reschedule private trip" });
    } finally {
      await session.endSession();
    }
  });

  /**
   * POST /admin/bookings/:id/add-travellers
   * Add additional travellers to an existing private trip booking.
   */
  router.post("/admin/bookings/:id/add-travellers", authMiddleware, adminMiddleware, async (req, res) => {
    const {
      newTravellers = [],
      extraAmount = 0,
      paymentMethod = "UPI",
      paymentReference = "",
    } = req.body || {};

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }
    if (!Array.isArray(newTravellers) || newTravellers.length === 0) {
      return res.status(400).json({ success: false, message: "Please provide at least one traveller to add." });
    }
    const extraNum = Math.max(0, Math.round(Number(extraAmount) || 0));
    if (extraNum > 0 && paymentMethod !== "Cash" && !String(paymentReference || "").trim()) {
      return res.status(400).json({ success: false, message: "Payment / UTR reference is required when charging extra." });
    }

    const cleanedTravellers = newTravellers.map((t) => ({
      name: String(t?.name || "").trim(),
      phone: String(t?.phone || "").trim(),
      gender: String(t?.gender || "Male"),
      age: String(t?.age || "25").trim(),
    }));
    if (cleanedTravellers.some((t) => !t.name)) {
      return res.status(400).json({ success: false, message: "Each new traveller must have a full name." });
    }

    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      if (booking.status === "Cancelled") {
        await session.abortTransaction();
        return res.status(400).json({ success: false, message: "Cannot add travellers to a cancelled booking." });
      }

      const addedCount = cleanedTravellers.length;
      booking.travellers = (Number(booking.travellers) || 0) + addedCount;
      booking.travellerDetails = [...(booking.travellerDetails || []), ...cleanedTravellers];
      if (extraNum > 0) {
        booking.total = Number(booking.total || 0) + extraNum;
        booking.paidAmount = Number(booking.paidAmount || 0) + extraNum;
      }
      booking.markModified("travellerDetails");
      await booking.save({ session });

      let slotDoc = null;
      if (booking.slotId) {
        slotDoc = await TripSlot.findByIdAndUpdate(
          booking.slotId,
          { $inc: { totalSlots: addedCount, bookedSlots: booking.status === "Confirmed" ? addedCount : 0 } },
          { new: true, session }
        );
      }

      await session.commitTransaction();

      if (extraNum > 0) {
        try {
          const isProdEnv = process.env.NODE_ENV === "production";
          await PaymentEvent.create({
            eventId: `PVT_ADD_TRAV_${booking._id}_${Date.now()}`,
            environment: isProdEnv ? "live" : "test",
            isSimulated: !isProdEnv,
            bookingId: booking._id,
            bookingCode: formatBookingCode(booking),
            provider: "admin_manual",
            providerPaymentId: String(paymentReference || "").trim() || `ADD_${String(booking._id).slice(-6)}`,
            paymentType: "Balance",
            paymentMethod: paymentMethod || "UPI",
            amountPaise: extraNum * 100,
            currency: "INR",
            status: "succeeded",
            verified: true,
            notes: `Added ${addedCount} traveller(s) to private trip`,
            occurredAt: new Date(),
            createdBy: req.user?._id || null,
          });
          const inv = await Invoice.findOne({ bookingId: booking._id });
          if (inv && inv.pricing) {
            inv.pricing.totalPayablePaise = Number(inv.pricing.totalPayablePaise || 0) + extraNum * 100;
            inv.pricing.netPaidPaise = Number(inv.pricing.netPaidPaise || 0) + extraNum * 100;
            await inv.save();
          }
        } catch (payErr) {
          console.warn("Add travellers payment record warning:", payErr.message);
        }
      }

      if (booking.whatsappOptIn && slotDoc?.whatsappGroupLink && /^https?:\/\//i.test(slotDoc.whatsappGroupLink)) {
        const tripTitle = booking.trip?.title || "Traviska Trip";
        const departureDate = formatISTDate(slotDoc.date || booking.date);
        for (const t of cleanedTravellers) {
          if (t.phone && t.phone.replace(/\D/g, "").length >= 10) {
            await sendDepartureGroupLinkWhatsApp({
              phone: t.phone,
              customerName: t.name,
              tripTitle,
              departureDate,
              groupLink: slotDoc.whatsappGroupLink,
              bookingCode: formatBookingCode(booking),
            }).catch(() => {});
          }
        }
      }

      return res.json({
        success: true,
        message: `Added ${addedCount} traveller(s) to ${formatBookingCode(booking)}.`,
        booking,
      });
    } catch (err) {
      if (session.inTransaction()) await session.abortTransaction();
      console.error("Add travellers failed:", err);
      return res.status(500).json({ success: false, message: err.message || "Failed to add travellers" });
    } finally {
      await session.endSession();
    }
  });

  /**
   * DELETE /admin/bookings/:id
   * Permanently deletes a single booking and releases slot capacity if confirmed
   */
  router.delete("/admin/bookings/:id", authMiddleware, adminMiddleware, async (_req, res) => {
    return res.status(403).json({
      success: false,
      message: "Booking history cannot be deleted. Cancel or reschedule bookings instead.",
    });
  });

  /**
   * POST /admin/bookings/bulk-delete
   * Disabled to protect booking history and financial records.
   */
  router.post("/admin/bookings/bulk-delete", authMiddleware, adminMiddleware, async (_req, res) => {
    return res.status(403).json({
      success: false,
      message: "Booking history cannot be deleted. Cancel or reschedule bookings instead.",
    });
  });

  /**
   * POST /admin/bookings/purge-test
   * Destructive booking purge is disabled to protect financial audit and customer record integrity.
   * Super Admin authorization is strictly required. Unsafe heuristic deletion based on cancellation,
   * rescheduling, amounts, names, emails, or phone patterns has been permanently removed.
   */
  router.post("/admin/bookings/purge-test", authMiddleware, adminMiddleware, async (req, res) => {
    // Strictly require Super Admin authorization for any cleanup requests
    if (req.user?.role !== "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin authorization required for database cleanup operations.",
      });
    }

    // Endpoint is disabled to guarantee financial records and genuine customer bookings are never deleted
    return res.status(403).json({
      success: false,
      message: "Destructive booking purge is disabled. Legitimate customer records, cancelled bookings, and rescheduled bookings are protected under financial retention policies.",
    });
  });

  /**
   * PATCH /admin/bookings/:id/traveller-phone
   * Update primary or co-traveller phone number on a booking.
   */
  router.patch("/admin/bookings/:id/traveller-phone", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: "Invalid booking ID." });
      }
      const { travellerIndex, isLead, phone } = req.body || {};
      const cleanPhone = String(phone || "").trim();
      const digits = cleanPhone.replace(/\D/g, "");
      if (digits.length < 10) {
        return res.status(400).json({ success: false, message: "Please enter a valid 10-digit phone number." });
      }

      const booking = await Booking.findById(id);
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found." });
      }

      if (isLead) {
        booking.phone = cleanPhone;
        if (Array.isArray(booking.travellerDetails) && booking.travellerDetails.length > 0) {
          booking.travellerDetails[0].phone = cleanPhone;
        }
      } else if (
        Number.isInteger(travellerIndex) &&
        travellerIndex >= 0 &&
        Array.isArray(booking.travellerDetails) &&
        booking.travellerDetails[travellerIndex]
      ) {
        booking.travellerDetails[travellerIndex].phone = cleanPhone;
        if (travellerIndex === 0) {
          booking.phone = cleanPhone;
        }
      } else {
        return res.status(400).json({ success: false, message: "Traveller not found on booking." });
      }

      booking.markModified("travellerDetails");
      await booking.save();

      return res.json({
        success: true,
        message: "Phone number updated.",
        booking,
      });
    } catch (err) {
      console.error("Update traveller phone error:", err);
      return res.status(500).json({ success: false, message: "Failed to update phone number." });
    }
  });

  /**
   * POST /admin/bookings/:id/send-group-link
   * Send WhatsApp Group Link via Meta Cloud API to a specific traveller phone on a booking.
   */
  router.post("/admin/bookings/:id/send-group-link", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: "Invalid booking ID." });
      }
      const { phone, name, groupLink } = req.body || {};
      const cleanPhone = String(phone || "").trim();
      if (!cleanPhone || cleanPhone.replace(/\D/g, "").length < 10) {
        return res.status(400).json({ success: false, message: "Valid phone number is required." });
      }

      const booking = await Booking.findById(id).lean();
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found." });
      }

      const slot = booking.slotId
        ? await TripSlot.findById(booking.slotId).populate("trip", "title").lean()
        : null;
      const effectiveLink = String(groupLink || slot?.whatsappGroupLink || "").trim();
      if (!effectiveLink || !/^https?:\/\//i.test(effectiveLink)) {
        return res.status(400).json({ success: false, message: "Please enter/save a valid WhatsApp group link first." });
      }

      const tripTitle = booking.trip?.title || slot?.trip?.title || "Traviska Trip";
      const departureDate = formatISTDate(slot?.date || booking.date);

      const sendRes = await sendDepartureGroupLinkWhatsApp({
        phone: cleanPhone,
        customerName: String(name || booking.name || "Traveller").trim(),
        tripTitle,
        departureDate,
        groupLink: effectiveLink,
        bookingCode: formatBookingCode(booking),
      });

      return res.json({
        success: sendRes.status === "API Accepted",
        status: sendRes.status,
        message:
          sendRes.status === "API Accepted"
            ? `WhatsApp group link sent to ${cleanPhone}`
            : sendRes.error || `WhatsApp status: ${sendRes.status}`,
      });
    } catch (err) {
      console.error("Send single group link error:", err);
      return res.status(500).json({ success: false, message: "Failed to send WhatsApp group link." });
    }
  });

  return router;
};

