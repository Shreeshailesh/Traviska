const express = require("express");
const crypto = require("crypto");
const QRCode = require("qrcode");

const Booking = require("../models/Booking");
const PaymentRequest = require("../models/PaymentRequest");
const PaymentEvent = require("../models/PaymentEvent");
const PaymentIssue = require("../models/PaymentIssue");
const { sendStaffAlertEmail } = require("../services/notificationOutboxService");
const {
  getGatewayAdapter,
  isIciciGatewayConfigured,
  isRazorpayGatewayConfigured,
} = require("../services/paymentGatewayAdapter");

function isActiveGatewayConfigured() {
  const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim();
  if (activeProvider === "razorpay") return isRazorpayGatewayConfigured();
  return isIciciGatewayConfigured();
}
const {
  computeBookingFinancials,
  createPaymentRequestForBooking,
  dispatchPaymentRequestNotifications,
  markPaymentRequestExpired,
  processVerifiedPaymentCallback,
  hashAccessToken,
} = require("../services/paymentCollectionService");

module.exports = function paymentCollectionRoutes({ authMiddleware, adminMiddleware }) {
  const router = express.Router();

  async function sweepExpiredPendingRequests() {
    const now = new Date();
    const expiredCandidates = await PaymentRequest.find({
      requestStatus: "Pending",
      expiresAt: { $lte: now },
      transactionStatus: { $nin: ["Succeeded", "Processing"] },
    }).limit(50);

    for (const reqDoc of expiredCandidates) {
      await markPaymentRequestExpired(reqDoc, "ExpirySweep", false);
    }

    // Any request that expired while transactionStatus was still "Processing" -> flag for reconciliation
    await PaymentRequest.updateMany(
      {
        requestStatus: "Pending",
        expiresAt: { $lte: now },
        transactionStatus: "Processing",
      },
      {
        $set: {
          requestStatus: "Expired",
          expiredAt: now,
          transactionStatus: "Reconciliation Required",
        },
        $push: {
          auditHistory: {
            action: "Expired While Processing",
            actor: "ExpirySweep",
            note: "Request expired while transaction was Processing; flagged for Reconciliation Required.",
          },
        },
      }
    );
  }

  // Admin: List all PaymentRequests with server-calculated booking financials
  router.get("/api/admin/payment-requests", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      await sweepExpiredPendingRequests();

      const { requestStatus, transactionStatus, search } = req.query;
      const filter = {};
      if (requestStatus && requestStatus !== "All") filter.requestStatus = String(requestStatus);
      if (transactionStatus && transactionStatus !== "All") filter.transactionStatus = String(transactionStatus);
      if (search && String(search).trim()) {
        const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [
          { requestCode: rx },
          { bookingCode: rx },
          { tripTitle: rx },
          { "customerSnapshot.name": rx },
          { "customerSnapshot.email": rx },
          { "customerSnapshot.phone": rx },
          { providerRequestId: rx },
          { providerOrderId: rx },
          { providerPaymentId: rx },
          { bankUtr: rx },
          { settlementReference: rx },
          { "paymentAttempts.providerPaymentId": rx },
          { "paymentAttempts.bankUtr": rx },
        ];
      }

      const requests = await PaymentRequest.find(filter).sort({ createdAt: -1 }).limit(200).lean();
      const bookingIds = [...new Set(requests.map((r) => String(r.bookingId)).filter(Boolean))];
      const bookings = await Booking.find({ _id: { $in: bookingIds } }).lean();
      const bookingMap = new Map(bookings.map((b) => [String(b._id), b]));

      const enriched = await Promise.all(
        requests.map(async (r) => {
          const b = bookingMap.get(String(r.bookingId));
          const financials = b
            ? await computeBookingFinancials(b)
            : { totalRupees: 0, paidRupees: 0, outstandingRupees: 0, bookingPaymentState: "Unpaid" };
          return {
            ...r,
            publicAccessTokenHash: undefined,
            bookingPaymentState: financials.bookingPaymentState,
            totalAmountRupees: financials.totalRupees,
            paidAmountRupees: financials.paidRupees,
            outstandingAmountRupees: financials.outstandingRupees,
          };
        })
      );

      const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim();
      const gatewayConfigured = isActiveGatewayConfigured();
      return res.json({
        success: true,
        activeProvider,
        gatewayConfigured,
        iciciConfigured: gatewayConfigured,
        previewAllowed: process.env.NODE_ENV !== "production",
        requests: enriched,
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to load payment requests" });
    }
  });

  // Admin: Full Payment Record Details (before/after payment, attempts, regenerated requests, events)
  router.get("/api/admin/payment-requests/:id/details", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      await sweepExpiredPendingRequests();
      const paymentRequest = await PaymentRequest.findById(req.params.id).select("-publicAccessTokenHash").lean();
      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }
      const [booking, bookingRequests, bookingEvents] = await Promise.all([
        Booking.findById(paymentRequest.bookingId).lean(),
        PaymentRequest.find({ bookingId: paymentRequest.bookingId })
          .sort({ createdAt: -1 })
          .select("-publicAccessTokenHash")
          .lean(),
        PaymentEvent.find({ bookingId: paymentRequest.bookingId }).sort({ createdAt: -1 }).lean(),
      ]);
      const financials = booking ? await computeBookingFinancials(booking) : null;
      return res.json({
        success: true,
        paymentRequest,
        booking: booking
          ? {
              _id: booking._id,
              bookingCode: booking.bookingCode,
              name: booking.name,
              email: booking.email,
              phone: booking.phone,
              status: booking.status,
              paymentStatus: booking.paymentStatus,
              refundState: booking.refundState,
            }
          : null,
        financials,
        regenerationHistory: bookingRequests,
        paymentEvents: bookingEvents,
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to load payment details" });
    }
  });

  // Admin: Booking payment summary + history
  router.get("/api/admin/bookings/:bookingId/payment-summary", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      await sweepExpiredPendingRequests();
      const booking = await Booking.findById(req.params.bookingId).lean();
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      const [financials, paymentRequests, paymentEvents] = await Promise.all([
        computeBookingFinancials(booking),
        PaymentRequest.find({ bookingId: booking._id }).sort({ createdAt: -1 }).select("-publicAccessTokenHash").lean(),
        PaymentEvent.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
      ]);
      const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim();
      const gatewayConfigured = isActiveGatewayConfigured();
      return res.json({
        success: true,
        activeProvider,
        gatewayConfigured,
        iciciConfigured: gatewayConfigured,
        previewAllowed: process.env.NODE_ENV !== "production",
        booking: {
          _id: booking._id,
          bookingCode: booking.bookingCode,
          name: booking.name,
          email: booking.email,
          phone: booking.phone,
          status: booking.status,
          paymentStatus: booking.paymentStatus,
          tripTitle: booking.trip?.title || "",
        },
        financials,
        paymentRequests,
        paymentEvents,
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to load payment summary" });
    }
  });

  // Admin: Generate Payment Request (PaymentLink or DynamicQR)
  router.post("/api/admin/bookings/:bookingId/payment-requests", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const {
        requestType = "PaymentLink",
        requestedAmount,
        expiryMinutes = 60,
        deliveryMethod = "both",
        previewMode = false,
        idempotencyKey = "",
      } = req.body || {};

      if (previewMode && process.env.NODE_ENV === "production") {
        return res.status(403).json({
          success: false,
          message: "Preview mode is disabled in production.",
        });
      }

      const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim() || "razorpay";
      const result = await createPaymentRequestForBooking({
        bookingId: req.params.bookingId,
        requestType,
        requestedAmountRupees: requestedAmount,
        expiryMinutes,
        deliveryMethod,
        previewMode: false,
        provider: activeProvider,
        actorEmail: req.user?.email || "Admin",
        baseUrl: req.headers.origin || process.env.PUBLIC_WEBSITE_URL || "",
        idempotencyKey,
      });

      return res.status(201).json({
        success: true,
        ...result,
      });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "Failed to create payment request",
      });
    }
  });

  // Admin: Resend Payment Reminder
  router.post("/api/admin/payment-requests/:id/resend", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const paymentRequest = await PaymentRequest.findById(req.params.id);
      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }
      if (paymentRequest.requestStatus !== "Pending" || new Date(paymentRequest.expiresAt) <= new Date()) {
        return res.status(400).json({
          success: false,
          message: "Only active, unexpired payment requests can be resent. Regenerate an expired request instead.",
        });
      }
      if (paymentRequest.transactionStatus === "Succeeded") {
        return res.status(400).json({ success: false, message: "Payment has already succeeded." });
      }
      const booking = await Booking.findById(paymentRequest.bookingId);
      if (!booking) {
        return res.status(404).json({ success: false, message: "Associated booking not found" });
      }

      const financials = await computeBookingFinancials(booking);
      const deliveryMethod = req.body?.deliveryMethod || (paymentRequest.deliveryMethod === "generate_only" ? "both" : paymentRequest.deliveryMethod);
      const summary = await dispatchPaymentRequestNotifications({
        booking,
        paymentRequest,
        kind: "reminder",
        deliveryMethod,
        outstandingPaise: financials.outstandingPaise,
      });
      paymentRequest.auditHistory.push({
        action: "Payment Reminder Resent",
        actor: req.user?.email || "Admin",
        note: `Delivery: ${deliveryMethod}`,
      });
      await paymentRequest.save();

      return res.json({ success: true, paymentRequest, notificationSummary: summary });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to resend payment request" });
    }
  });

  // Admin: Manually Expire a Pending Payment Request
  router.post("/api/admin/payment-requests/:id/expire", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const paymentRequest = await PaymentRequest.findById(req.params.id);
      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }
      if (paymentRequest.transactionStatus === "Succeeded") {
        return res.status(409).json({ success: false, message: "Cannot expire a request whose payment already succeeded." });
      }
      if (paymentRequest.transactionStatus === "Processing") {
        paymentRequest.transactionStatus = "Reconciliation Required";
      }
      const updated = await markPaymentRequestExpired(
        paymentRequest,
        req.user?.email || "Admin",
        req.body?.notifyCustomer !== false
      );
      return res.json({ success: true, paymentRequest: updated });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to expire payment request" });
    }
  });

  // Admin: Regenerate an Expired (or Pending) Payment Request safely
  router.post("/api/admin/payment-requests/:id/regenerate", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const oldReq = await PaymentRequest.findById(req.params.id);
      if (!oldReq) {
        return res.status(404).json({ success: false, message: "Original payment request not found" });
      }
      if (oldReq.transactionStatus === "Succeeded") {
        return res.status(409).json({
          success: false,
          message: "Original request already has a succeeded payment. Cannot regenerate.",
        });
      }
      if (oldReq.transactionStatus === "Processing" || oldReq.transactionStatus === "Reconciliation Required") {
        return res.status(409).json({
          success: false,
          message: "Original request has an unresolved/processing payment. Reconcile payment status before regenerating.",
        });
      }

      if (oldReq.requestStatus === "Pending") {
        await markPaymentRequestExpired(oldReq, req.user?.email || "Admin", false);
      }

      const previewMode =
        req.body?.previewMode !== undefined ? Boolean(req.body.previewMode) : Boolean(oldReq.isPreviewMode);

      const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim() || "razorpay";
      const result = await createPaymentRequestForBooking({
        bookingId: oldReq.bookingId,
        requestType: req.body?.requestType || oldReq.requestType,
        requestedAmountRupees: req.body?.requestedAmount,
        expiryMinutes: req.body?.expiryMinutes || 60,
        deliveryMethod: req.body?.deliveryMethod || oldReq.deliveryMethod,
        previewMode: false,
        provider: activeProvider,
        actorEmail: req.user?.email || "Admin",
        baseUrl: req.headers.origin || process.env.PUBLIC_WEBSITE_URL || "",
        regeneratedFromRequestId: oldReq._id,
      });

      return res.status(201).json({ success: true, ...result });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "Failed to regenerate payment request",
      });
    }
  });

  // Admin: Reconcile uncertain/processing payment via provider adapter
  router.post("/api/admin/payment-requests/:id/reconcile", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const paymentRequest = await PaymentRequest.findById(req.params.id);
      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }
      const adapter = getGatewayAdapter(paymentRequest.provider || "icici");
      const rec = await adapter.reconcilePayment({
        providerRequestId: paymentRequest.providerRequestId,
        requestCode: paymentRequest.requestCode,
      });
      return res.json({ success: true, reconciliation: rec, paymentRequest });
    } catch (err) {
      return res.status(err.statusCode || 500).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "Reconciliation failed",
      });
    }
  });

  // Customer: Request a fresh payment link if previous expired (authenticated owner)
  router.post("/api/customer/bookings/:bookingId/request-payment-link", authMiddleware, async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.bookingId);
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      const userEmail = String(req.currentUser?.email || "").trim().toLowerCase();
      const owns =
        (booking.customerId && req.currentUser?._id && String(booking.customerId) === String(req.currentUser._id)) ||
        (userEmail && String(booking.email || "").trim().toLowerCase() === userEmail);
      if (!owns) {
        return res.status(403).json({ success: false, message: "Forbidden" });
      }

      const unresolved = await PaymentRequest.findOne({
        bookingId: booking._id,
        transactionStatus: { $in: ["Processing", "Reconciliation Required"] },
      });
      if (unresolved) {
        return res.status(409).json({
          success: false,
          message: "A payment is currently processing/pending reconciliation for this booking.",
        });
      }

      const activeProvider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim() || "razorpay";
      const result = await createPaymentRequestForBooking({
        bookingId: booking._id,
        requestType: req.body?.requestType || "PaymentLink",
        expiryMinutes: 60,
        deliveryMethod: "email",
        previewMode: false,
        provider: activeProvider,
        actorEmail: userEmail || "Customer",
        baseUrl: req.headers.origin || process.env.PUBLIC_WEBSITE_URL || "",
      });

      return res.status(201).json({ success: true, ...result });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "Unable to generate payment link",
      });
    }
  });

  // Public Secure Payment / Dynamic QR Page Fetch (token-validated, zero merchant secrets)
  router.get("/api/public/payment-requests/:requestCode", async (req, res) => {
    try {
      await sweepExpiredPendingRequests();
      const token = String(req.query.token || "").trim();
      const paymentRequest = await PaymentRequest.findOne({
        requestCode: String(req.params.requestCode || "").trim(),
      }).lean();

      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }

      const expectedHash = paymentRequest.publicAccessTokenHash || "";
      const providedHash = hashAccessToken(token);
      if (
        !token ||
        !expectedHash ||
        expectedHash.length !== providedHash.length ||
        !crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(providedHash))
      ) {
        return res.status(403).json({ success: false, message: "Invalid or missing payment access token." });
      }

      const booking = await Booking.findById(paymentRequest.bookingId)
        .select("date travellers pickupLocation")
        .lean();

      return res.json({
        success: true,
        paymentRequest: {
          requestCode: paymentRequest.requestCode,
          bookingCode: paymentRequest.bookingCode,
          tripTitle: paymentRequest.tripTitle,
          travelDate: booking?.date || "",
          travellers: booking?.travellers || 1,
          pickupLocation: booking?.pickupLocation || "",
          customerName: paymentRequest.customerSnapshot?.name || "Traveller",
          requestType: paymentRequest.requestType,
          requestedAmountPaise: paymentRequest.requestedAmountPaise,
          currency: paymentRequest.currency,
          requestStatus: paymentRequest.requestStatus,
          transactionStatus: paymentRequest.transactionStatus,
          expiresAt: paymentRequest.expiresAt,
          qrData: paymentRequest.qrData || "",
          isPreviewMode: Boolean(paymentRequest.isPreviewMode),
          provider: paymentRequest.provider,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: "Failed to load payment page" });
    }
  });

  // Public QR Code SVG Renderer (token-validated)
  router.get("/api/public/payment-requests/:requestCode/qr.svg", async (req, res) => {
    try {
      const token = String(req.query.token || "").trim();
      const paymentRequest = await PaymentRequest.findOne({
        requestCode: String(req.params.requestCode || "").trim(),
      }).lean();

      if (!paymentRequest) {
        return res.status(404).send("Not found");
      }

      const expectedHash = paymentRequest.publicAccessTokenHash || "";
      const providedHash = hashAccessToken(token);
      if (
        !token ||
        !expectedHash ||
        expectedHash.length !== providedHash.length ||
        !crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(providedHash))
      ) {
        return res.status(403).send("Forbidden");
      }

      const qrPayload = paymentRequest.qrData || paymentRequest.paymentUrl || paymentRequest.requestCode;
      const svg = await QRCode.toString(qrPayload, {
        type: "svg",
        width: 260,
        margin: 1,
        color: { dark: "#0e3820", light: "#ffffff" },
      });

      res.setHeader("Content-Type", "image/svg+xml");
      res.setHeader("Cache-Control", "no-store");
      return res.send(svg);
    } catch {
      return res.status(500).send("QR generation failed");
    }
  });

  // Preview Simulator (disabled for live gateway readiness)
  router.post("/api/public/payment-requests/:requestCode/simulate", async (req, res) => {
    return res.status(403).json({ success: false, message: "Preview simulation is disabled." });
    try {
      const token = String(req.query.token || req.body?.token || "").trim();
      const paymentRequest = await PaymentRequest.findOne({
        requestCode: String(req.params.requestCode || "").trim(),
      });
      if (!paymentRequest) {
        return res.status(404).json({ success: false, message: "Payment request not found" });
      }
      if (!paymentRequest.isPreviewMode) {
        return res.status(403).json({ success: false, message: "Only preview-mode requests can be simulated." });
      }
      const expectedHash = paymentRequest.publicAccessTokenHash || "";
      const providedHash = hashAccessToken(token);
      if (
        !token ||
        !expectedHash ||
        expectedHash.length !== providedHash.length ||
        !crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(providedHash))
      ) {
        return res.status(403).json({ success: false, message: "Invalid or missing payment access token." });
      }

      const outcome = ["succeeded", "failed", "processing"].includes(req.body?.status)
        ? req.body.status
        : "succeeded";
      const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
      const result = await processVerifiedPaymentCallback({
        provider: "simulator",
        eventId: `SIM_EVT_${suffix}`,
        requestCode: paymentRequest.requestCode,
        providerRequestId: paymentRequest.providerRequestId,
        providerPaymentId: `SIM_PAY_${suffix}`,
        providerOrderId: paymentRequest.providerOrderId,
        bankUtr: outcome === "succeeded" ? `UTR${Date.now().toString().slice(-10)}` : "",
        amountPaise: Number(req.body?.amountPaise || paymentRequest.requestedAmountPaise),
        status: outcome,
        paymentMethod: paymentRequest.requestType === "DynamicQR" ? "UPI" : "Payment Link (Preview)",
        settlementStatus: outcome === "succeeded" ? "Settled (Preview)" : "",
        settlementReference: outcome === "succeeded" ? `SETL_${suffix}` : "",
        verified: true,
        rawPayload: { simulatedFromPreviewPage: true, outcome },
      });

      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message || "Preview simulation failed",
      });
    }
  });

  const classifyRazorpayPayment = (p, matchedBooking, existing) => {
    const amt = Number(p.amount || 0);
    const amtRefunded = Number(p.amount_refunded || 0);
    const isRefunded = p.status === "refunded" || (amt > 0 && amtRefunded >= amt);
    const isBookingCompleted =
      matchedBooking &&
      matchedBooking.status === "Confirmed" &&
      matchedBooking.paymentStatus === "Paid";

    if (isRefunded) {
      return {
        category: "Refunded",
        status: "Refunded",
        isSeen: true,
        reason: "Payment refunded on Razorpay",
        razorpayStatus: "refunded",
      };
    }

    if (isBookingCompleted) {
      return {
        category: "Completed",
        status: "Completed",
        isSeen: true,
        reason: `Payment paid & booking ${matchedBooking.bookingCode || ""} confirmed`.trim(),
        razorpayStatus: p.status || "captured",
      };
    }

    if (p.status === "captured") {
      const alreadySeen = Boolean(existing?.isSeen);
      return {
        category: "Captured",
        status: existing?.status === "Completed" ? "Completed" : alreadySeen ? "Captured" : "NeedsReview",
        isSeen: existing?.status === "Completed" ? true : alreadySeen,
        reason: matchedBooking
          ? `Payment captured on Razorpay (Booking ${matchedBooking.bookingCode || ""} is ${matchedBooking.status})`
          : "Payment captured on Razorpay without a confirmed booking",
        razorpayStatus: "captured",
      };
    }

    if (p.status === "created" || p.status === "authorized") {
      const createdMs = p.created_at ? p.created_at * 1000 : Date.now();
      const timedOut = Date.now() - createdMs > 15 * 60 * 1000;
      if (timedOut) {
        return {
          category: "Timeout",
          status: "Timeout",
          isSeen: true,
          reason: "Payment started and timed out without completion",
          razorpayStatus: "timeout",
        };
      }
      const alreadySeen = Boolean(existing?.isSeen);
      return {
        category: "Captured",
        status: alreadySeen ? "Captured" : "NeedsReview",
        isSeen: alreadySeen,
        reason: "Payment started on Razorpay (awaiting completion)",
        razorpayStatus: p.status,
      };
    }

    const errText = String(p.error_description || p.error_reason || existing?.reason || "").toLowerCase();
    if (/time|timeout|expired|in time/.test(errText)) {
      return {
        category: "Timeout",
        status: "Timeout",
        isSeen: true,
        reason: p.error_description || existing?.reason || "Payment timed out",
        razorpayStatus: "failed",
      };
    }
    if (/cancel/.test(errText)) {
      const alreadySeen = Boolean(existing?.isSeen);
      return {
        category: "Cancelled",
        status: alreadySeen ? "Cancelled" : "NeedsReview",
        isSeen: alreadySeen,
        reason: p.error_description || existing?.reason || "Customer cancelled the payment",
        razorpayStatus: "failed",
      };
    }

    const alreadySeen = Boolean(existing?.isSeen);
    return {
      category: "Failed",
      status: alreadySeen ? "Failed" : "NeedsReview",
      isSeen: alreadySeen,
      reason: p.error_description || p.error_reason || existing?.reason || "Razorpay payment failed",
      razorpayStatus: "failed",
    };
  };

  const syncRazorpayPaymentIssues = async () => {
    try {
      const adapter = getGatewayAdapter("razorpay");
      const client = adapter.getClient();
      const Booking = require("../models/Booking");

      const rzpList = await client.payments.all({ count: 50 });
      const items = Array.isArray(rzpList?.items) ? rzpList.items : [];
      const orderIds = items.map((p) => String(p.order_id || "")).filter(Boolean);
      const paymentIds = items.map((p) => String(p.id || "")).filter(Boolean);

      const bookings = await Booking.find({
        $or: [
          ...(orderIds.length ? [{ orderId: { $in: orderIds } }] : []),
          ...(paymentIds.length ? [{ paymentReference: { $in: paymentIds } }] : []),
        ],
      })
        .select("_id bookingCode orderId paymentReference status paymentStatus refundStatus refundAmount")
        .lean();

      const bookingByOrder = new Map();
      const bookingByPayment = new Map();
      for (const b of bookings) {
        if (b.orderId) bookingByOrder.set(String(b.orderId), b);
        if (b.paymentReference) bookingByPayment.set(String(b.paymentReference), b);
      }

      for (const p of items) {
        const payId = String(p.id || "").trim();
        const ordId = String(p.order_id || payId).trim();
        if (!payId) continue;

        const amt = Number(p.amount || 0);
        const amtRefunded = Number(p.amount_refunded || 0);
        const matchedBooking = bookingByPayment.get(payId) || bookingByOrder.get(ordId) || null;
        const existing = await PaymentIssue.findOne({
          $or: [{ orderId: ordId }, { paymentId: payId }],
        });

        const classified = classifyRazorpayPayment(p, matchedBooking, existing);
        const baseDetails = {
          ...(existing?.details || {}),
          amount: amt,
          amountRefunded: amtRefunded,
          currency: p.currency || "INR",
          email: p.email || existing?.details?.email || "",
          contact: p.contact || existing?.details?.contact || "",
          method: p.method || existing?.details?.method || "",
          razorpayStatus: classified.razorpayStatus,
          errorCode: p.error_code || existing?.details?.errorCode || "",
          errorSource: p.error_source || existing?.details?.errorSource || "",
          errorStep: p.error_step || existing?.details?.errorStep || "",
          bookingId: matchedBooking?._id ? String(matchedBooking._id) : existing?.details?.bookingId || "",
          bookingCode: matchedBooking?.bookingCode || existing?.details?.bookingCode || "",
          razorpayCreatedAt: p.created_at ? new Date(p.created_at * 1000).toISOString() : undefined,
          syncedAt: new Date().toISOString(),
        };

        if (existing) {
          existing.paymentId = payId;
          existing.category = classified.category;
          existing.status = classified.status;
          existing.isSeen = classified.isSeen;
          existing.reason = classified.reason;
          existing.details = baseDetails;
          await existing.save();
        } else {
          await PaymentIssue.create({
            orderId: ordId,
            paymentId: payId,
            category: classified.category,
            status: classified.status,
            isSeen: classified.isSeen,
            reason: classified.reason,
            details: baseDetails,
          });
        }
      }

      // Auto-timeout any older local "created"/"authorized" PaymentIssues (>15 mins)
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
      await PaymentIssue.updateMany(
        {
          "details.razorpayStatus": { $in: ["created", "authorized"] },
          createdAt: { $lt: fifteenMinsAgo },
          status: { $nin: ["Completed", "Refunded", "Timeout"] },
        },
        {
          $set: {
            category: "Timeout",
            status: "Timeout",
            isSeen: true,
            "details.razorpayStatus": "timeout",
          },
        }
      );
    } catch (syncErr) {
      console.warn("Razorpay PaymentIssue sync skipped/failed:", syncErr?.message || syncErr);
    }
  };

  // Admin: List checkout payment issues & failed/unreconciled payments (with live Razorpay sync)
  router.get("/api/admin/payment-issues", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      if (String(req.query.sync || "1") !== "0") {
        await syncRazorpayPaymentIssues();
      }
      const issues = await PaymentIssue.find().sort({ createdAt: -1 }).limit(150).lean();
      return res.json({ success: true, issues });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to load payment issues" });
    }
  });

  // Admin: Sync a single PaymentIssue directly from Razorpay
  router.post("/api/admin/payment-issues/:id/sync", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const issue = await PaymentIssue.findById(req.params.id);
      if (!issue) {
        return res.status(404).json({ success: false, message: "Payment issue not found" });
      }
      if (!issue.paymentId || !String(issue.paymentId).startsWith("pay_")) {
        return res.status(400).json({ success: false, message: "No valid Razorpay paymentId to sync." });
      }
      const adapter = getGatewayAdapter("razorpay");
      const client = adapter.getClient();
      const p = await client.payments.fetch(issue.paymentId);
      const Booking = require("../models/Booking");
      const matchedBooking = await Booking.findOne({
        $or: [{ orderId: issue.orderId }, { paymentReference: issue.paymentId }],
      })
        .select("_id bookingCode status paymentStatus")
        .lean();

      const classified = classifyRazorpayPayment(p, matchedBooking, issue);
      issue.category = classified.category;
      issue.status = classified.status;
      issue.isSeen = classified.isSeen;
      issue.reason = classified.reason;

      issue.details = {
        ...(issue.details || {}),
        amount: Number(p.amount || 0),
        amountRefunded: Number(p.amount_refunded || 0),
        razorpayStatus: classified.razorpayStatus,
        method: p.method || issue.details?.method || "",
        email: p.email || issue.details?.email || "",
        contact: p.contact || issue.details?.contact || "",
        bookingId: matchedBooking?._id ? String(matchedBooking._id) : "",
        bookingCode: matchedBooking?.bookingCode || "",
        syncedAt: new Date().toISOString(),
      };
      await issue.save();
      return res.json({ success: true, issue });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err?.error?.description || err?.message || "Failed to sync payment from Razorpay",
      });
    }
  });

  // Admin: Update status or issue Razorpay refund for a PaymentIssue
  router.patch("/api/admin/payment-issues/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const issue = await PaymentIssue.findById(req.params.id);
      if (!issue) {
        return res.status(404).json({ success: false, message: "Payment issue not found" });
      }
      const { status, issueRefund = false, note = "" } = req.body || {};

      let refundData = null;
      if (issueRefund) {
        if (!issue.paymentId || !String(issue.paymentId).startsWith("pay_")) {
          return res.status(400).json({
            success: false,
            message: "Cannot refund via Razorpay: valid pay_... payment ID is missing.",
          });
        }
        const adapter = getGatewayAdapter("razorpay");
        const client = adapter.getClient();
        const amountPaise = Number(issue.details?.amount || 0);
        refundData = await client.payments.refund(
          issue.paymentId,
          amountPaise > 0
            ? { amount: amountPaise, notes: { orderId: issue.orderId, resolvedBy: req.user?.email || "Admin" } }
            : { notes: { orderId: issue.orderId, resolvedBy: req.user?.email || "Admin" } }
        );
        issue.status = "Refunded";
      } else if (["NeedsReview", "Captured", "Completed", "Cancelled", "Refunded", "Resolved"].includes(status)) {
        issue.status = status;
      }

      issue.details = {
        ...(issue.details || {}),
        ...(refundData ? { refundId: refundData.id, refundStatus: refundData.status } : {}),
        ...(note ? { adminNote: note } : {}),
        updatedBy: req.user?.email || "Admin",
        updatedAt: new Date().toISOString(),
      };
      await issue.save();
      return res.json({ success: true, issue, refund: refundData });
    } catch (err) {
      const msg = err?.error?.description || err?.message || "Failed to update payment issue";
      return res.status(err?.statusCode || 400).json({ success: false, message: msg });
    }
  });

  // Admin: Auto-mark all Needs Action items as seen and move each to its respective section
  router.post("/api/admin/payment-issues/mark-failed-viewed", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const candidates = await PaymentIssue.find({ status: "NeedsReview" });

      let updatedCount = 0;
      for (const doc of candidates) {
        const txt = String(doc.reason || "").toLowerCase();
        const rzp = String(doc.details?.razorpayStatus || "").toLowerCase();
        const nextCat =
          doc.category ||
          (rzp === "refunded"
            ? "Refunded"
            : rzp === "captured" || rzp === "created" || rzp === "authorized" || /captured/.test(txt)
              ? "Captured"
              : /time|timeout|expired|in time/.test(txt)
                ? "Timeout"
                : /cancel/.test(txt)
                  ? "Cancelled"
                  : "Failed");
        doc.category = nextCat;
        doc.status = nextCat;
        doc.isSeen = true;
        await doc.save();
        updatedCount += 1;
      }

      return res.json({ success: true, updatedCount });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to mark issues viewed" });
    }
  });

  // Admin: Clear old Resolved / Cancelled checkout issue logs
  router.delete("/api/admin/payment-issues/resolved", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const result = await PaymentIssue.deleteMany({ status: { $in: ["Resolved", "Cancelled"] } });
      return res.json({ success: true, deletedCount: result.deletedCount || 0 });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message || "Failed to clear resolved issues" });
    }
  });

  // Razorpay Webhook Endpoint (Payment Links, Captured Payments & Refund Settlements)
  router.post("/api/webhooks/payments/razorpay", async (req, res) => {
    try {
      const adapter = getGatewayAdapter("razorpay");
      const { payload } = await adapter.verifyWebhookSignature(req);
      const eventName = String(payload?.event || "").trim();

      if (eventName === "payment_link.paid" || eventName === "payment.captured" || eventName === "order.paid") {
        const plEntity = payload?.payload?.payment_link?.entity || {};
        const payEntity = payload?.payload?.payment?.entity || {};
        const orderEntity = payload?.payload?.order?.entity || {};
        const requestCode =
          plEntity.reference_id ||
          payEntity.notes?.requestCode ||
          plEntity.notes?.requestCode ||
          "";

        if (requestCode) {
          const result = await processVerifiedPaymentCallback({
            provider: "razorpay",
            eventId: `${eventName}:${payEntity.id || plEntity.id || Date.now()}`,
            requestCode,
            providerRequestId: plEntity.id || "",
            providerPaymentId: payEntity.id || "",
            providerOrderId: payEntity.order_id || "",
            bankUtr: payEntity.acquirer_data?.rrn || payEntity.acquirer_data?.upi_transaction_id || "",
            amountPaise: Number(payEntity.amount || plEntity.amount_paid || 0),
            status: "succeeded",
            paymentMethod: payEntity.method || "Razorpay",
            settlementStatus: "Captured",
            verified: true,
            rawPayload: payload,
          });
          return res.json({ success: true, ...result });
        }

        // Regular website checkout payment captured without a PaymentLink requestCode:
        // Ensure a Confirmed & Paid Booking exists; otherwise record a PaymentIssue for Admin!
        const rzpPaymentId = String(payEntity.id || "").trim();
        const rzpOrderId = String(payEntity.order_id || orderEntity.id || rzpPaymentId).trim();
        if (rzpOrderId || rzpPaymentId) {
          const existingBooking = await Booking.findOne({
            $or: [
              ...(rzpPaymentId ? [{ paymentId: rzpPaymentId }] : []),
              ...(rzpOrderId ? [{ orderId: rzpOrderId }] : []),
            ],
          }).lean();

          if (!existingBooking || existingBooking.status !== "Confirmed" || existingBooking.paymentStatus !== "Paid") {
            await PaymentIssue.findOneAndUpdate(
              { orderId: rzpOrderId || rzpPaymentId },
              {
                $setOnInsert: {
                  orderId: rzpOrderId || rzpPaymentId,
                  paymentId: rzpPaymentId || rzpOrderId,
                  reason: existingBooking
                    ? `Payment captured on Razorpay while booking is ${existingBooking.status}/${existingBooking.paymentStatus}`
                    : "Payment captured on Razorpay without a confirmed booking",
                  status: "NeedsReview",
                  details: {
                    amount: Number(payEntity.amount || orderEntity.amount || 0),
                    currency: payEntity.currency || "INR",
                    email: payEntity.email || "",
                    contact: payEntity.contact || "",
                    method: payEntity.method || "",
                    rrn: payEntity.acquirer_data?.rrn || payEntity.acquirer_data?.upi_transaction_id || "",
                    notes: payEntity.notes || orderEntity.notes || {},
                    bookingId: existingBooking ? String(existingBooking._id) : null,
                    bookingCode: existingBooking?.bookingCode || "",
                    source: `webhook:${eventName}`,
                  },
                },
              },
              { upsert: true, new: true }
            );
            sendStaffAlertEmail?.({
              subject: `[Traviska Alert] Unreconciled Razorpay Payment ${rzpPaymentId || rzpOrderId}`,
              text: `Razorpay captured ₹${(Number(payEntity.amount || 0) / 100).toFixed(2)} (${rzpPaymentId}) for ${payEntity.email || payEntity.contact || "customer"}, but no confirmed booking was found. Review in Admin -> Payments.`,
            }).catch(() => {});
          }
        }
      }

      if (eventName === "payment.failed") {
        const plEntity = payload?.payload?.payment_link?.entity || {};
        const payEntity = payload?.payload?.payment?.entity || {};
        const requestCode =
          plEntity.reference_id ||
          payEntity.notes?.requestCode ||
          plEntity.notes?.requestCode ||
          "";

        if (requestCode) {
          await processVerifiedPaymentCallback({
            provider: "razorpay",
            eventId: `${eventName}:${payEntity.id || Date.now()}`,
            requestCode,
            providerRequestId: plEntity.id || "",
            providerPaymentId: payEntity.id || "",
            providerOrderId: payEntity.order_id || "",
            amountPaise: Number(payEntity.amount || 0),
            status: "failed",
            paymentMethod: payEntity.method || "Razorpay",
            settlementStatus: "Failed",
            verified: true,
            rawPayload: payload,
          });
        } else if (payEntity.id || payEntity.order_id) {
          const rzpOrderId = String(payEntity.order_id || payEntity.id).trim();
          const rzpPaymentId = String(payEntity.id || rzpOrderId).trim();
          const failClassified = classifyRazorpayPayment(payEntity, null, null);
          await PaymentIssue.findOneAndUpdate(
            { orderId: rzpOrderId },
            {
              $setOnInsert: {
                orderId: rzpOrderId,
                paymentId: rzpPaymentId,
                category: failClassified.category,
                reason: failClassified.reason,
                status: failClassified.status,
                isSeen: failClassified.isSeen,
                details: {
                  amount: Number(payEntity.amount || 0),
                  currency: payEntity.currency || "INR",
                  email: payEntity.email || "",
                  contact: payEntity.contact || "",
                  method: payEntity.method || "",
                  razorpayStatus: failClassified.razorpayStatus,
                  errorCode: payEntity.error_code || "",
                  errorSource: payEntity.error_source || "",
                  errorStep: payEntity.error_step || "",
                  notes: payEntity.notes || {},
                  source: "webhook:payment.failed",
                },
              },
            },
            { upsert: true, new: true }
          );
        }
      }

      if (eventName === "refund.processed" || eventName === "payment.refunded") {
        const refEntity = payload?.payload?.refund?.entity || {};
        const payEntity = payload?.payload?.payment?.entity || {};
        const refundId = refEntity.id || "";
        const refundPaymentId = refEntity.payment_id || payEntity.id || "";
        const bookingId = refEntity.notes?.bookingId || "";
        if (refundPaymentId) {
          await PaymentIssue.updateMany(
            { paymentId: refundPaymentId },
            {
              $set: {
                category: "Refunded",
                status: "Refunded",
                isSeen: true,
                reason: "Payment refunded on Razorpay",
                "details.razorpayStatus": "refunded",
                ...(refundId ? { "details.refundId": refundId } : {}),
              },
            }
          );
        }
        if (bookingId || refundId) {
          const Booking = require("../models/Booking");
          const Invoice = require("../models/Invoice");
          const bk = bookingId
            ? await Booking.findById(bookingId)
            : await Booking.findOne({ refundReference: refundId });
          if (bk) {
            bk.refundState = "Credited";
            bk.refundCreditedAt = new Date();
            await bk.save();
            const inv = await Invoice.findOne({ bookingId: bk._id }).sort({ createdAt: -1 });
            if (inv) {
              inv.refundSettlement = {
                ...(inv.refundSettlement || {}),
                status: "Credited",
                creditedAt: new Date(),
                refundReference: refundId || inv.refundSettlement?.refundReference || "",
              };
              await inv.save();
            }
          }
        }
      }

      return res.json({ success: true, received: true, event: eventName });
    } catch (err) {
      return res.status(err.statusCode || 401).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "Razorpay webhook verification failed",
      });
    }
  });

  // ICICI Webhook Endpoint (strictly disabled until verified ICICI webhook signature spec is configured)
  router.post("/api/webhooks/payments/icici", async (req, res) => {
    try {
      const adapter = getGatewayAdapter("icici");
      await adapter.verifyWebhookSignature(req);
      // Execution will only reach here once ICICI adapter & signature verification are implemented
      return res.status(501).json({ success: false, message: "ICICI webhook processing not activated yet." });
    } catch (err) {
      return res.status(err.statusCode || 401).json({
        success: false,
        code: err.code || undefined,
        message: err.message || "ICICI webhook verification failed",
      });
    }
  });

  // Simulator Webhook (disabled for live gateway readiness)
  router.post("/api/webhooks/payments/simulator", async (req, res) => {
    return res.status(403).json({ success: false, message: "Simulator webhook is disabled." });
    try {
      const adapter = getGatewayAdapter("simulator");
      const { verified, payload } = await adapter.verifyWebhookSignature(req);
      const result = await processVerifiedPaymentCallback({
        provider: "simulator",
        eventId: payload.eventId,
        requestCode: payload.requestCode,
        providerRequestId: payload.providerRequestId,
        providerPaymentId: payload.providerPaymentId,
        providerOrderId: payload.providerOrderId,
        bankUtr: payload.bankUtr || "",
        amountPaise: payload.amountPaise,
        status: payload.status || "succeeded",
        paymentMethod: payload.paymentMethod || "UPI",
        settlementStatus: payload.settlementStatus || "",
        settlementReference: payload.settlementReference || "",
        paidAt: payload.paidAt || null,
        rawPayload: payload,
        verified,
      });
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message || "Simulator webhook failed",
      });
    }
  });

  return router;
};
