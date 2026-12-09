import React, { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  Search,
  Plus,
  RefreshCw,
  Mountain,
  List,
  Calendar,
  MapPin,
  Clock,
  Users,
  CheckCircle,
  AlertCircle,
  XCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Phone,
  FileText,
  Eye,
  X,
  ExternalLink,
  MessageCircle,
  Send,
  Check,
  Copy,
  Share2,
  CreditCard,
  Pencil,
} from "lucide-react";

import { API_BASE_URL } from "../../api";
import { StatusBadge } from "../ui/StatusBadge";
import { Drawer } from "../ui/Drawer";
import { Modal } from "../ui/Modal";
import PaymentCollectionPanel from "../../components/PaymentCollectionPanel";
import "../admin.css";

// Types
export interface DepartureSlot {
  _id: string;
  date: string;
  formattedDate: string;
  totalSlots: number;
  bookedSlots: number;
  availableSlots: number;
  isClosed: boolean;
  assignedCaptain?: any;
  assignedCaptains?: any[];
  whatsappGroupLink?: string;
}

export interface TripPackage {
  _id: string;
  title: string;
  location: string;
  duration: string;
  price: number;
  image: string;
  departuresCount: number;
  totalCapacity: number;
  totalBooked: number;
  departures: DepartureSlot[];
  primaryDeparture?: DepartureSlot | null;
}

export interface TravellerDetail {
  _id?: string;
  name: string;
  age?: string;
  gender?: string;
  phone?: string;
}

export interface RescheduleHistoryItem {
  previousSlotId?: string;
  previousDate?: string;
  newSlotId?: string;
  newDate?: string;
  reason?: string;
  rescheduledAt?: string;
  rescheduledBy?: string;
}

export interface BookingItem {
  _id: string;
  bookingCode: string;
  name: string;
  phone: string;
  email?: string;
  travellers: number;
  travellerDetails?: TravellerDetail[];
  pickupLocation: string;
  pickupLocationId?: string | null;
  pickupDetails?: {
    name?: string;
    address?: string;
    landmark?: string;
    pickupTime?: string;
    googleMapsUrl?: string;
  };
  amount: number;
  originalTotal?: number;
  couponCode?: string | null;
  discountAmount?: number;
  paymentStatus: "Paid" | "Pending" | "Failed";
  bookingPaymentState?: string;
  paidAmount?: number;
  outstandingAmount?: number;
  captainCollection?: {
    collected?: boolean;
    collectedByCaptainName?: string;
    collectedAmount?: number;
    collectionMode?: string;
  } | null;
  paymentMethod: string;
  paymentReference: string;
  status: "Pending" | "Confirmed" | "Cancelled";
  isRescheduled: boolean;
  rescheduledAt?: string | null;
  rescheduleHistory?: RescheduleHistoryItem[];
  cancelledAt?: string | null;
  cancellationReason?: string;
  cancellationNotes?: string;
  requests?: string;
  date: string;
  rawDate?: string;
  trip: {
    title: string;
    location: string;
    duration: string;
    image: string;
  };
  slotId?: string | null;
  slotWhatsappGroupLink?: string;
  createdAt: string;
}

export const Bookings: React.FC = () => {
  const [searchParams] = useSearchParams();

  // Top switcher: "trip-wise" or "all"
  const [viewMode, setViewMode] = useState<"trip-wise" | "all">("trip-wise");

  // Trips & overview state
  const [trips, setTrips] = useState<TripPackage[]>([]);
  const [tripSectionTab, setTripSectionTab] = useState<"catalog" | "private">("catalog");
  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [tripsLoading, setTripsLoading] = useState<boolean>(true);
  const [tripSearch, setTripSearch] = useState<string>("");
  const [tripsPage, setTripsPage] = useState<number>(1);
  const TRIPS_PER_PAGE = 5;

  // Bookings list state
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState<boolean>(true);
  const [tabCounts, setTabCounts] = useState({ booked: 0, partiallyPaid: 0, rescheduled: 0, cancelled: 0, total: 0 });
  const [availablePickups, setAvailablePickups] = useState<string[]>([]);

  // Sub-tabs in table: "booked" | "partiallyPaid" | "rescheduled" | "cancelled"
  const [activeTab, setActiveTab] = useState<"booked" | "partiallyPaid" | "rescheduled" | "cancelled">("booked");

  // Filters for bookings table
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedPickup, setSelectedPickup] = useState<string>("all");
  const [cancelSource, setCancelSource] = useState<"Customer" | "Traviska">("Customer");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [bookingsPage, setBookingsPage] = useState<number>(1);
  const BOOKINGS_PER_PAGE = 5;

  // Modals & Drawers
  const [viewingBooking, setViewingBooking] = useState<BookingItem | null>(null);
  const [paymentCollectionBookingId, setPaymentCollectionBookingId] = useState<string | null>(null);
  const [rescheduleBooking, setRescheduleBooking] = useState<BookingItem | null>(null);
  const [privateRescheduleDate, setPrivateRescheduleDate] = useState<string>("");
  const [privateReschedulePlace, setPrivateReschedulePlace] = useState<string>("");
  const [privateRescheduleExtra, setPrivateRescheduleExtra] = useState<string>("");
  const [privateReschedulePayMethod, setPrivateReschedulePayMethod] = useState<"UPI" | "Bank Transfer" | "Cash">("UPI");
  const [privateReschedulePayRef, setPrivateReschedulePayRef] = useState<string>("");
  const [addTravellersBooking, setAddTravellersBooking] = useState<BookingItem | null>(null);
  const [addTravellersCount, setAddTravellersCount] = useState<number>(1);
  const [addTravellersList, setAddTravellersList] = useState<
    Array<{ name: string; phone: string; gender: "Male" | "Female" | "Other"; age: string }>
  >([{ name: "", phone: "", gender: "Male", age: "25" }]);
  const [addTravellersExtra, setAddTravellersExtra] = useState<string>("");
  const [addTravellersPayMethod, setAddTravellersPayMethod] = useState<"UPI" | "Bank Transfer" | "Cash">("UPI");
  const [addTravellersPayRef, setAddTravellersPayRef] = useState<string>("");
  const [addingTravellersSubmitting, setAddingTravellersSubmitting] = useState<boolean>(false);
  const [targetRescheduleSlotId, setTargetRescheduleSlotId] = useState<string>("");
  const [rescheduleReason, setRescheduleReason] = useState<string>("Customer requested date change");
  const [reschedulingSubmitting, setReschedulingSubmitting] = useState<boolean>(false);

  const [cancelBooking, setCancelBooking] = useState<BookingItem | null>(null);
  const [cancelReason, setCancelReason] = useState<string>("Customer Request");
  const [cancelNotes, setCancelNotes] = useState<string>("");
  const [cancelSubmitting, setCancelSubmitting] = useState<boolean>(false);

  // Manual Add Booking Drawer State
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(searchParams.get("action") === "new");
  const [manualBookingMode, setManualBookingMode] = useState<"catalog" | "private">("catalog");
  const [privateTripTitle, setPrivateTripTitle] = useState("");
  const [privateLocation, setPrivateLocation] = useState("");
  const [privateDuration, setPrivateDuration] = useState("2D / 1N");
  const [privateDepartureDate, setPrivateDepartureDate] = useState("");
  const [privateTotalAmount, setPrivateTotalAmount] = useState("");
  const [privateWhatsappGroupLink, setPrivateWhatsappGroupLink] = useState("");
  const [privateCaptainId, setPrivateCaptainId] = useState("");
  const [availableCaptains, setAvailableCaptains] = useState<Array<{ _id: string; name: string; phone?: string }>>([]);
  const [createdBookingSummary, setCreatedBookingSummary] = useState<{
    isPrivate: boolean;
    bookingCode?: string;
    tripTitle?: string;
    invoiceNumber?: string;
    emailStatus?: string;
    waStatus?: string;
  } | null>(null);
  const [manualCustomerName, setManualCustomerName] = useState("");
  const [manualCustomerPhone, setManualCustomerPhone] = useState("");
  const [manualCustomerEmail, setManualCustomerEmail] = useState("");
  const [manualSlotId, setManualSlotId] = useState("");
  const [manualTravellersCount, setManualTravellersCount] = useState<number>(1);
  const [manualTravellerDetails, setManualTravellerDetails] = useState<
    Array<{ name: string; phone: string; gender: "Male" | "Female" | "Other"; age: string }>
  >([{ name: "", phone: "", gender: "Male", age: "25" }]);
  const [manualPickup, setManualPickup] = useState("Majestic, Bengaluru – 10:00 PM");
  const [manualPickupOptions, setManualPickupOptions] = useState<Array<{ _id: string; name: string; effectivePickupTime?: string; pickupTime?: string }>>([]);
  const [manualPickupId, setManualPickupId] = useState<string>("");
  const [manualPaymentMethod, setManualPaymentMethod] = useState<"UPI" | "Bank Transfer" | "Cash">("UPI");
  const [manualPaymentRef, setManualPaymentRef] = useState("");
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [manualPaymentOption, setManualPaymentOption] = useState<"full" | "partial">("full");
  const [manualPartialAmount, setManualPartialAmount] = useState<string>("");
  const [manualRequests, setManualRequests] = useState("");
  const [manualWhatsappOptIn, setManualWhatsappOptIn] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // WhatsApp Invite Link Modal (when departure link needs configuration)
  const [whatsAppModalBooking, setWhatsAppModalBooking] = useState<BookingItem | null>(null);
  const [whatsAppInputLink, setWhatsAppInputLink] = useState<string>("");
  const [savingWhatsAppLink, setSavingWhatsAppLink] = useState<boolean>(false);

  // Departure Bulk WhatsApp Broadcast Modal
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState<boolean>(false);
  const [broadcastSlotId, setBroadcastSlotId] = useState<string>("");
  const [broadcastLink, setBroadcastLink] = useState<string>("");
  const [broadcastCustomers, setBroadcastCustomers] = useState<BookingItem[]>([]);
  const [loadingBroadcastCustomers, setLoadingBroadcastCustomers] = useState<boolean>(false);
  const [savingBroadcastLink, setSavingBroadcastLink] = useState<boolean>(false);
  const [metaBroadcasting, setMetaBroadcasting] = useState<boolean>(false);
  const [metaBroadcastSummary, setMetaBroadcastSummary] = useState<string | null>(null);
  const [editingRecipientId, setEditingRecipientId] = useState<string | null>(null);
  const [editingRecipientPhone, setEditingRecipientPhone] = useState<string>("");
  const [savingRecipientPhone, setSavingRecipientPhone] = useState<boolean>(false);
  const [broadcastSentIds, setBroadcastSentIds] = useState<string[]>([]);
  const [broadcastCurrentIndex, setBroadcastCurrentIndex] = useState<number>(0);
  const [isBroadcastActive, setIsBroadcastActive] = useState<boolean>(false);
  const [numbersCopied, setNumbersCopied] = useState<boolean>(false);
  const [messageCopied, setMessageCopied] = useState<boolean>(false);

  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Delete Modals State

  // Body scroll lock and Escape key listener for Modals
  useEffect(() => {
    const isModalOpen = Boolean(
      rescheduleBooking || cancelBooking
    );
    if (isModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRescheduleBooking(null);
        setCancelBooking(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [rescheduleBooking, cancelBooking]);

  // Active Selected Trip
  const selectedTrip = useMemo(() => {
    return trips.find((t) => t._id === selectedTripId) || trips[0] || null;
  }, [trips, selectedTripId]);

  // Active Selected Departure
  const selectedSlot = useMemo(() => {
    if (!selectedTrip || !selectedTrip.departures || selectedTrip.departures.length === 0) {
      return null;
    }
    if (selectedSlotId && selectedSlotId !== "all") {
      const match = selectedTrip.departures.find((d) => d._id === selectedSlotId);
      if (match) return match;
    }
    return null;
  }, [selectedTrip, selectedSlotId]);

  // Load Trips Overview
  const fetchOverview = async () => {
    setTripsLoading(true);
    const token = localStorage.getItem("token");
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/bookings/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data.success && Array.isArray(res.data.trips)) {
        const loadedTrips: TripPackage[] = res.data.trips;
        setTrips(loadedTrips);

        if (loadedTrips.length > 0) {
          const currentExists = loadedTrips.some((t) => t._id === selectedTripId);
          if (!selectedTripId || !currentExists) {
            const initialTrip =
              (tripSectionTab === "private"
                ? loadedTrips.find((t: any) => Boolean(t.isPrivate))
                : loadedTrips.find((t: any) => !t.isPrivate)) || loadedTrips[0];
            setSelectedTripId(initialTrip._id);
            setSelectedSlotId("all");
          }
        }
      }
    } catch (err) {
      console.error("Failed to load overview:", err);
    } finally {
      setTripsLoading(false);
    }
  };

  // Load Bookings List
  const fetchBookingsList = async () => {
    setBookingsLoading(true);
    const token = localStorage.getItem("token");
    try {
      const params: any = {
        tab: activeTab,
        search: searchQuery.trim(),
        pickup: selectedPickup !== "all" ? selectedPickup : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
      };

      if (viewMode === "trip-wise") {
        if (!selectedTripId) {
          setBookings([]);
          setTabCounts({ booked: 0, partiallyPaid: 0, rescheduled: 0, cancelled: 0, total: 0 });
          setBookingsLoading(false);
          return;
        }
        if (selectedSlotId && selectedSlotId !== "all") {
          params.slotId = selectedSlotId;
        } else if (selectedTripId) {
          params.tripId = selectedTripId;
        }
      }

      const res = await axios.get(`${API_BASE_URL}/admin/bookings/list`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      });

      if (res.data.success) {
        setBookings(res.data.bookings || []);
        if (res.data.counts) {
          setTabCounts(res.data.counts);
        }
        if (Array.isArray(res.data.availablePickups)) {
          setAvailablePickups(res.data.availablePickups);
        }
      }
    } catch (err) {
      console.error("Failed to load bookings list:", err);
    } finally {
      setBookingsLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchOverview();
  }, []);

  // When selection or filters change, reload bookings
  useEffect(() => {
    fetchBookingsList();
  }, [viewMode, selectedTripId, selectedSlotId, activeTab, selectedPickup, selectedStatus, searchQuery]);

  // When trip selection changes, default to "all" departures
  const handleSelectTrip = (trip: TripPackage) => {
    setSelectedTripId(trip._id);
    setSelectedSlotId("all");
    setBookingsPage(1);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([fetchOverview(), fetchBookingsList()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const catalogTrips = useMemo(() => trips.filter((t: any) => !t.isPrivate), [trips]);
  const privateTrips = useMemo(() => trips.filter((t: any) => Boolean(t.isPrivate)), [trips]);

  // Filtered trips list for left panel search
  const filteredTrips = useMemo(() => {
    const base = tripSectionTab === "private" ? privateTrips : catalogTrips;
    if (!tripSearch.trim()) return base;
    const q = tripSearch.toLowerCase();
    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q)
    );
  }, [tripSectionTab, privateTrips, catalogTrips, tripSearch]);

  useEffect(() => {
    if (viewMode !== "trip-wise" || !tripSearch.trim()) return;
    if (filteredTrips.length > 0 && !filteredTrips.some((t) => t._id === selectedTripId)) {
      handleSelectTrip(filteredTrips[0]);
    }
  }, [tripSearch, filteredTrips, viewMode, selectedTripId]);

  // Paginated trips in sidebar
  const paginatedTrips = useMemo(() => {
    const start = (tripsPage - 1) * TRIPS_PER_PAGE;
    return filteredTrips.slice(start, start + TRIPS_PER_PAGE);
  }, [filteredTrips, tripsPage]);

  const totalTripPages = Math.ceil(filteredTrips.length / TRIPS_PER_PAGE) || 1;

  // Paginated bookings in table
  const paginatedBookings = useMemo(() => {
    const start = (bookingsPage - 1) * BOOKINGS_PER_PAGE;
    return bookings.slice(start, start + BOOKINGS_PER_PAGE);
  }, [bookings, bookingsPage]);

  const totalBookingPages = Math.ceil(bookings.length / BOOKINGS_PER_PAGE) || 1;

  // Handle select all rows

  // Reschedule submission
  const handleConfirmReschedule = async () => {
    if (!rescheduleBooking) return;
    const isPrivate =
      Boolean((rescheduleBooking as any)?.isPrivateTrip) || Boolean((selectedTrip as any)?.isPrivate);

    if (isPrivate) {
      if (!privateRescheduleDate) {
        alert("Please select a new departure date");
        return;
      }
      const extraNum = Math.max(0, Math.round(Number(privateRescheduleExtra) || 0));
      if (extraNum > 0 && privateReschedulePayMethod !== "Cash" && !privateReschedulePayRef.trim()) {
        alert("Please enter the payment / UTR reference for the extra charge");
        return;
      }
    } else if (!targetRescheduleSlotId) {
      alert("Please select a new departure date");
      return;
    }
    setReschedulingSubmitting(true);
    const token = localStorage.getItem("token");

    try {
      const endpoint = isPrivate
        ? `${API_BASE_URL}/admin/bookings/${rescheduleBooking._id}/private-reschedule`
        : `${API_BASE_URL}/admin/bookings/${rescheduleBooking._id}/reschedule`;
      const payload = isPrivate
        ? {
            newDate: privateRescheduleDate,
            reason: rescheduleReason.trim() || "Rescheduled by admin",
            newPlace: privateReschedulePlace.trim() || rescheduleBooking.trip?.location || "",
            extraCharge: Math.max(0, Math.round(Number(privateRescheduleExtra) || 0)),
            paymentMethod: privateReschedulePayMethod,
            paymentReference: privateReschedulePayRef.trim(),
          }
        : {
            newSlotId: targetRescheduleSlotId,
            reason: rescheduleReason.trim(),
          };
      const res = await axios.post(endpoint, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data.success) {
        alert(res.data.message || "Booking rescheduled successfully!");
        setRescheduleBooking(null);
        setTargetRescheduleSlotId("");
        setPrivateRescheduleDate("");
        setPrivateRescheduleExtra("");
        setPrivateReschedulePayRef("");
        if (res.data.targetTripId) {
          setSelectedTripId(res.data.targetTripId);
        }
        if (res.data.targetSlotId) {
          setSelectedSlotId(res.data.targetSlotId);
        }
        setViewMode("trip-wise");
        fetchOverview();
        fetchBookingsList();
      }
    } catch (err: any) {
      console.error("Reschedule failed:", err);
      alert(err.response?.data?.message || "Failed to reschedule booking");
    } finally {
      setReschedulingSubmitting(false);
    }
  };

  const openRescheduleModalForBooking = (b: BookingItem) => {
    setRescheduleBooking(b);
    if (selectedSlotId) setTargetRescheduleSlotId("");
    setPrivateRescheduleDate("");
    setPrivateReschedulePlace(b.trip?.location || "");
    setPrivateRescheduleExtra("");
    setPrivateReschedulePayMethod("UPI");
    setPrivateReschedulePayRef("");
  };

  const openAddTravellersModalForBooking = (b: BookingItem) => {
    setAddTravellersBooking(b);
    setAddTravellersCount(1);
    setAddTravellersList([{ name: "", phone: "", gender: "Male", age: "25" }]);
    setAddTravellersExtra("");
    setAddTravellersPayMethod("UPI");
    setAddTravellersPayRef("");
  };

  useEffect(() => {
    setAddTravellersList((prev) => {
      const next = [...prev];
      while (next.length < addTravellersCount) {
        next.push({ name: "", phone: "", gender: "Male", age: "25" });
      }
      if (next.length > addTravellersCount) {
        next.length = addTravellersCount;
      }
      return next;
    });
  }, [addTravellersCount]);

  const handleConfirmAddTravellers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addTravellersBooking) return;
    const listToSubmit = addTravellersList.slice(0, addTravellersCount);
    for (let i = 0; i < listToSubmit.length; i += 1) {
      if (!listToSubmit[i].name.trim()) {
        alert(`Please enter full name for New Traveller ${i + 1}`);
        return;
      }
    }
    const extraNum = Math.max(0, Math.round(Number(addTravellersExtra) || 0));
    if (extraNum > 0 && addTravellersPayMethod !== "Cash" && !addTravellersPayRef.trim()) {
      alert("Please enter the payment / UTR reference for the extra charge");
      return;
    }

    setAddingTravellersSubmitting(true);
    const token = localStorage.getItem("token");
    try {
      const res = await axios.post(
        `${API_BASE_URL}/admin/bookings/${addTravellersBooking._id}/add-travellers`,
        {
          newTravellers: listToSubmit,
          extraAmount: extraNum,
          paymentMethod: addTravellersPayMethod,
          paymentReference: addTravellersPayRef.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.success) {
        alert(res.data.message || "Travellers added successfully!");
        setAddTravellersBooking(null);
        fetchOverview();
        fetchBookingsList();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to add travellers");
    } finally {
      setAddingTravellersSubmitting(false);
    }
  };

  // Cancellation submission
  const handleConfirmCancel = async () => {
    if (!cancelBooking) return;
    setCancelSubmitting(true);
    const token = localStorage.getItem("token");

    try {
      const res = await axios.post(
        `${API_BASE_URL}/admin/bookings/${cancelBooking._id}/cancel`,
        {
          cancellationSource: cancelSource,
          reason: cancelReason,
          notes: cancelNotes.trim(),
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.data.success) {
        alert(res.data.message || "Booking cancelled successfully");
        setCancelBooking(null);
        setCancelNotes("");
        fetchOverview();
        fetchBookingsList();
      }
    } catch (err: any) {
      console.error("Cancellation failed:", err);
      alert(err.response?.data?.message || "Failed to cancel booking");
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Helper to resolve WhatsApp group link for a booking's specific departure
  const getDepartureWhatsAppLink = (booking: BookingItem): string => {
    if (booking.slotWhatsappGroupLink && booking.slotWhatsappGroupLink.trim()) {
      return booking.slotWhatsappGroupLink.trim();
    }
    // Try finding by slotId in loaded trips
    if (booking.slotId) {
      for (const t of trips) {
        const slot = t.departures?.find((d) => String(d._id) === String(booking.slotId));
        if (slot?.whatsappGroupLink && slot.whatsappGroupLink.trim()) {
          return slot.whatsappGroupLink.trim();
        }
      }
    }
    // Try matching by departure date and trip title
    for (const t of trips) {
      if (t.title.trim().toLowerCase() === booking.trip?.title?.trim().toLowerCase()) {
        const slot = t.departures?.find((d) => d.formattedDate === booking.date || d.date === booking.rawDate);
        if (slot?.whatsappGroupLink && slot.whatsappGroupLink.trim()) {
          return slot.whatsappGroupLink.trim();
        }
      }
    }
    return "";
  };

  // Open WhatsApp Web or mobile app with pre-filled departure group invitation
  const openWhatsAppChat = (booking: BookingItem, groupLink: string) => {
    const customerName = (booking.name || "Traveller").trim();
    const tripTitle = booking.trip?.title || "your upcoming trip";
    const departureDate = booking.date || "your booked departure";
    const bookingCode = booking.bookingCode || "";
    const travellers = booking.travellers || 1;
    const pickup = booking.pickupLocation || "";

    const message =
      `Hi ${customerName}, greetings from Traviska! 🌄\n\n` +
      `Here is the official WhatsApp group joining link for your booked departure of *${tripTitle}* on *${departureDate}*:\n\n` +
      `👉 ${groupLink.trim()}\n\n` +
      `Please join the group to stay updated on pickup timings, packing checklist, and connect with your trip captains and co-travellers!\n\n` +
      `• Booking ID: ${bookingCode}\n` +
      `• Travellers: ${travellers}\n` +
      (pickup ? `• Pickup: ${pickup}\n\n` : `\n`) +
      `If you have any questions, feel free to reply directly to this message. See you soon on the trip! 🎒✨`;

    let cleanPhone = (booking.phone || "").replace(/[^0-9]/g, "");
    if (cleanPhone.length === 10) {
      cleanPhone = `91${cleanPhone}`;
    }

    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  // Click handler for sending WhatsApp group link
  const handleSendWhatsApp = (booking: BookingItem) => {
    const link = getDepartureWhatsAppLink(booking);
    if (link) {
      openWhatsAppChat(booking, link);
    } else {
      // Slot doesn't have a WhatsApp link yet — open configuration prompt
      setWhatsAppModalBooking(booking);
      setWhatsAppInputLink("");
    }
  };

  // Save new link to departure slot and immediately trigger WhatsApp chat
  const handleSaveAndSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatsAppModalBooking || !whatsAppInputLink.trim()) return;

    const trimmedLink = whatsAppInputLink.trim();
    setSavingWhatsAppLink(true);

    const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
    const targetSlotId = whatsAppModalBooking.slotId;

    try {
      if (targetSlotId) {
        await axios.put(
          `${API_BASE_URL}/admin/operations/slots/${targetSlotId}/links`,
          { whatsappGroupLink: trimmedLink },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
      }

      // Update local state in trips
      setTrips((prevTrips) =>
        prevTrips.map((t) => ({
          ...t,
          departures: t.departures.map((d) =>
            String(d._id) === String(targetSlotId)
              ? { ...d, whatsappGroupLink: trimmedLink }
              : d
          ),
        }))
      );

      // Update local state in bookings
      setBookings((prevBookings) =>
        prevBookings.map((b) =>
          String(b.slotId) === String(targetSlotId)
            ? { ...b, slotWhatsappGroupLink: trimmedLink }
            : b
        )
      );

      const updatedBooking = { ...whatsAppModalBooking, slotWhatsappGroupLink: trimmedLink };
      setWhatsAppModalBooking(null);
      setWhatsAppInputLink("");
      openWhatsAppChat(updatedBooking, trimmedLink);
    } catch (err) {
      console.error("Failed to save slot link:", err);
      // Fallback: still open WhatsApp even if backend save encountered issue
      openWhatsAppChat(whatsAppModalBooking, trimmedLink);
      setWhatsAppModalBooking(null);
    } finally {
      setSavingWhatsAppLink(false);
    }
  };

  const handleMetaBroadcastAll = async () => {
    if (!broadcastSlotId) return;
    const cleanLink = broadcastLink.trim();
    if (!cleanLink || !/^https?:\/\//i.test(cleanLink)) {
      alert("Please enter a valid WhatsApp group invite link starting with https://");
      return;
    }
    if (
      !window.confirm(
        `Send the official WhatsApp group link via Meta Cloud API to all opted-in customers on this departure?`
      )
    ) {
      return;
    }

    setMetaBroadcasting(true);
    setMetaBroadcastSummary(null);
    const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/bookings/broadcast-whatsapp-group`,
        { slotId: broadcastSlotId, whatsappGroupLink: cleanLink },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.success) {
        const { sentCount, skippedOptInCount, failedCount, captainSentCount = 0, captainResults = [], results } = res.data;
        const sentBookingIds = (results || [])
          .filter((r: any) => r.status === "API Accepted")
          .map((r: any) => r.bookingId);
        if (sentBookingIds.length > 0) {
          setBroadcastSentIds((prev) => Array.from(new Set([...prev, ...sentBookingIds])));
        }
        const capErr = (captainResults || []).find((c: any) => c.status !== "API Accepted");
        const capNote = capErr ? ` (Captain: ${capErr.error || capErr.status})` : "";
        setMetaBroadcastSummary(
          `Meta Cloud API Broadcast: ${sentCount} Customer(s) Sent • ${captainSentCount} Captain(s) Sent${capNote} • ${skippedOptInCount} Skipped (No Opt-In) • ${failedCount} Failed`
        );
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to send via Meta Cloud API.");
    } finally {
      setMetaBroadcasting(false);
    }
  };

  // Open departure broadcast modal
  const handleOpenDepartureBroadcast = async (preferredSlotId?: string) => {
    if (!selectedTrip || !selectedTrip.departures || selectedTrip.departures.length === 0) {
      alert("No scheduled departures available for this trip package yet.");
      return;
    }

    // Determine target departure slot
    let targetSlot = selectedTrip.departures.find((d) => d._id === preferredSlotId);
    if (!targetSlot) {
      targetSlot =
        selectedTrip.departures.find((d) => d.bookedSlots > 0) ||
        selectedTrip.departures.find((d) => new Date(d.date) >= new Date()) ||
        selectedTrip.departures[0];
    }

    if (!targetSlot) return;

    setBroadcastSlotId(targetSlot._id);
    setBroadcastLink(targetSlot.whatsappGroupLink || "");
    setBroadcastSentIds([]);
    setBroadcastCurrentIndex(0);
    setIsBroadcastActive(false);
    setNumbersCopied(false);
    setMessageCopied(false);
    setIsBroadcastModalOpen(true);

    await loadBroadcastCustomers(targetSlot._id);
  };

  // Load confirmed customers for chosen departure
  const loadBroadcastCustomers = async (slotId: string) => {
    setLoadingBroadcastCustomers(true);
    const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/bookings/list`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        params: {
          slotId,
          tab: "booked",
        },
      });
      if (res.data?.success && Array.isArray(res.data.bookings)) {
        setBroadcastCustomers(res.data.bookings);
      } else {
        setBroadcastCustomers([]);
      }
    } catch (err) {
      console.error("Failed to load departure customers for broadcast:", err);
      setBroadcastCustomers([]);
    } finally {
      setLoadingBroadcastCustomers(false);
    }
  };

  // Handle departure date dropdown switch inside modal
  const handleBroadcastSlotChange = async (newSlotId: string) => {
    setBroadcastSlotId(newSlotId);
    const match = selectedTrip?.departures?.find((d) => d._id === newSlotId);
    if (match) {
      setBroadcastLink(match.whatsappGroupLink || "");
    }
    setBroadcastSentIds([]);
    setBroadcastCurrentIndex(0);
    setIsBroadcastActive(false);
    await loadBroadcastCustomers(newSlotId);
  };

  // Save WhatsApp group link to departure slot
  const handleSaveBroadcastLink = async () => {
    if (!broadcastSlotId || !broadcastLink.trim()) return;
    setSavingBroadcastLink(true);
    const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
    try {
      await axios.put(
        `${API_BASE_URL}/trip-slots/${broadcastSlotId}`,
        { whatsappGroupLink: broadcastLink.trim() },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      // Update local state in trips
      setTrips((prev) =>
        prev.map((t) => ({
          ...t,
          departures: t.departures.map((d) =>
            d._id === broadcastSlotId ? { ...d, whatsappGroupLink: broadcastLink.trim() } : d
          ),
        }))
      );
      setBookings((prev) =>
        prev.map((b) =>
          String(b.slotId) === String(broadcastSlotId)
            ? { ...b, slotWhatsappGroupLink: broadcastLink.trim() }
            : b
        )
      );
    } catch (err) {
      console.error("Failed to save broadcast group link:", err);
    } finally {
      setSavingBroadcastLink(false);
    }
  };

  const broadcastRecipients = useMemo(() => {
    const list: Array<{
      recipientId: string;
      name: string;
      phone: string;
      isLead: boolean;
      travellerIndex?: number;
      booking: BookingItem;
    }> = [];
    const normalizeLast10 = (p: string) => String(p || "").replace(/\D/g, "").slice(-10);
    const seenPhones = new Set<string>();

    broadcastCustomers.forEach((c) => {
      const leadPhone = String(c.phone || "").trim();
      const leadLast10 = normalizeLast10(leadPhone);
      if (leadPhone) {
        if (leadLast10) seenPhones.add(leadLast10);
        list.push({
          recipientId: c._id,
          name: c.name,
          phone: leadPhone,
          isLead: true,
          booking: c,
        });
      }

      if (Array.isArray((c as any).travellerDetails)) {
        (c as any).travellerDetails.forEach((t: any, idx: number) => {
          const tPhone = String(t?.phone || "").trim();
          const tLast10 = normalizeLast10(tPhone);
          if (tPhone && tLast10 && !seenPhones.has(tLast10)) {
            seenPhones.add(tLast10);
            list.push({
              recipientId: `${c._id}-t-${idx}`,
              name: String(t?.name || c.name).trim(),
              phone: tPhone,
              isLead: false,
              travellerIndex: idx,
              booking: c,
            });
          }
        });
      }
    });

    return list;
  }, [broadcastCustomers]);

  const handleSaveRecipientPhone = async (
    r: {
      recipientId: string;
      name: string;
      phone: string;
      isLead: boolean;
      travellerIndex?: number;
      booking: BookingItem;
    },
    sendAfterSave: boolean
  ) => {
    const cleanPhone = editingRecipientPhone.trim();
    if (cleanPhone.replace(/\D/g, "").length < 10) {
      setMetaBroadcastSummary("Please enter a valid 10-digit phone number.");
      return;
    }
    setSavingRecipientPhone(true);
    const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/admin/bookings/${r.booking._id}/traveller-phone`,
        {
          isLead: r.isLead,
          travellerIndex: r.travellerIndex,
          phone: cleanPhone,
        },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.booking) {
        setBroadcastCustomers((prev) =>
          prev.map((item) => (item._id === r.booking._id ? { ...item, ...res.data.booking } : item))
        );
      }
      setEditingRecipientId(null);
      setEditingRecipientPhone("");

      if (sendAfterSave && broadcastLink.trim()) {
        const sendRes = await axios.post(
          `${API_BASE_URL}/admin/bookings/${r.booking._id}/send-group-link`,
          {
            phone: cleanPhone,
            name: r.name,
            groupLink: broadcastLink.trim(),
          },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
        setMetaBroadcastSummary(sendRes.data?.message || `Group link sent to ${cleanPhone}`);
        if (sendRes.data?.success) {
          setBroadcastSentIds((prev) => (prev.includes(r.recipientId) ? prev : [...prev, r.recipientId]));
        }
      } else {
        setMetaBroadcastSummary(`Updated ${r.name}'s number to ${cleanPhone}.`);
      }
    } catch (err: any) {
      setMetaBroadcastSummary(err.response?.data?.message || "Failed to update phone number.");
    } finally {
      setSavingRecipientPhone(false);
    }
  };

  // Start sending to all customers & co-travellers
  const handleStartBroadcast = async () => {
    if (!broadcastLink.trim()) {
      alert("Please enter the WhatsApp Group Joining Link first.");
      return;
    }
    if (broadcastRecipients.length === 0) {
      alert("No confirmed travellers have booked this departure yet.");
      return;
    }

    // Auto-save link if needed
    await handleSaveBroadcastLink();

    const first = broadcastRecipients[0];
    openWhatsAppChat({ ...first.booking, name: first.name, phone: first.phone }, broadcastLink.trim());
    setBroadcastSentIds([first.recipientId]);
    setIsBroadcastActive(true);
    setBroadcastCurrentIndex(1);
  };

  // Advance to next traveller in queue
  const handleSendNextCustomer = () => {
    if (broadcastCurrentIndex >= broadcastRecipients.length) return;
    const nextRecipient = broadcastRecipients[broadcastCurrentIndex];
    openWhatsAppChat(
      { ...nextRecipient.booking, name: nextRecipient.name, phone: nextRecipient.phone },
      broadcastLink.trim()
    );
    setBroadcastSentIds((prev) =>
      prev.includes(nextRecipient.recipientId) ? prev : [...prev, nextRecipient.recipientId]
    );
    setBroadcastCurrentIndex((prev) => prev + 1);
  };

  // Copy all customer & co-traveller phone numbers
  const handleCopyAllNumbers = () => {
    const phones = broadcastRecipients
      .map((r) => {
        let p = (r.phone || "").replace(/[^0-9]/g, "");
        if (p.length === 10) p = `+91 ${p}`;
        return p;
      })
      .filter(Boolean)
      .join(", ");

    if (phones) {
      navigator.clipboard.writeText(phones);
      setNumbersCopied(true);
      setTimeout(() => setNumbersCopied(false), 2000);
    }
  };

  // Copy full invite message template
  const handleCopyBroadcastMessage = () => {
    const targetSlot = selectedTrip?.departures?.find((d) => d._id === broadcastSlotId);
    const dateStr = targetSlot?.formattedDate || "your departure date";
    const msg =
      `Hi [Customer Name], greetings from Traviska! 🌄\n\n` +
      `Here is the official WhatsApp group joining link for your booked departure of *${selectedTrip?.title}* on *${dateStr}*:\n\n` +
      `👉 ${broadcastLink.trim()}\n\n` +
      `Please join the group to stay updated on pickup timings, packing checklist, and connect with your trip captains and co-travellers!\n\n` +
      `See you soon on the trip! 🎒✨\n- Team Traviska`;

    navigator.clipboard.writeText(msg);
    setMessageCopied(true);
    setTimeout(() => setMessageCopied(false), 2000);
  };

  // Sync manualTravellerDetails length with manualTravellersCount
  useEffect(() => {
    setManualTravellerDetails((prev) => {
      const next = [...prev];
      while (next.length < manualTravellersCount) {
        next.push({ name: "", phone: "", gender: "Male", age: "" });
      }
      if (next.length > manualTravellersCount) {
        next.length = manualTravellersCount;
      }
      return next;
    });
  }, [manualTravellersCount]);

  // Manual booking submission
  useEffect(() => {
    if (!isAddDrawerOpen || manualBookingMode !== "private" || availableCaptains.length > 0) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    axios
      .get(`${API_BASE_URL}/admin/operations/captains`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (Array.isArray(res.data?.captains)) {
          setAvailableCaptains(res.data.captains);
        }
      })
      .catch(() => {});
  }, [isAddDrawerOpen, manualBookingMode, availableCaptains.length]);

  const handleCreateManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCustomerName.trim() || !manualCustomerPhone.trim() || !manualCustomerEmail.trim()) {
      alert("Customer name, phone, and email are required");
      return;
    }
    if (manualBookingMode === "catalog" && !manualSlotId) {
      alert("Please select a valid trip departure slot");
      return;
    }
    if (manualBookingMode === "private") {
      if (!privateTripTitle.trim() || !privateDepartureDate) {
        alert("Please enter the Private Trip Name and Departure Date");
        return;
      }
      if (!privateTotalAmount || Number(privateTotalAmount) <= 0) {
        alert("Please enter a valid Total Package Price (₹)");
        return;
      }
    }
    for (let i = 0; i < manualTravellersCount; i += 1) {
      const t = manualTravellerDetails[i] || { name: "", phone: "", gender: "Male", age: "" };
      const tName = (i === 0 ? t.name || manualCustomerName : t.name).trim();
      if (!tName) {
        alert(`Please enter full name for Traveller ${i + 1}`);
        return;
      }
      if (!t.age || Number(t.age) < 1) {
        alert(`Please enter a valid age for Traveller ${i + 1}`);
        return;
      }
    }

    setManualSubmitting(true);
    const token = localStorage.getItem("token");

    try {
      const normalizedTravellers = manualTravellerDetails.slice(0, manualTravellersCount).map((t, idx) => ({
        name: (idx === 0 ? t.name || manualCustomerName : t.name).trim(),
        phone: (idx === 0 ? t.phone || manualCustomerPhone : t.phone).trim(),
        gender: t.gender || "Male",
        age: String(t.age || "25").trim(),
      }));

      const endpoint =
        manualBookingMode === "private"
          ? `${API_BASE_URL}/admin/private-bookings`
          : `${API_BASE_URL}/admin/manual-bookings`;

      const payload =
        manualBookingMode === "private"
          ? {
              name: manualCustomerName.trim(),
              phone: manualCustomerPhone.trim(),
              email: manualCustomerEmail.trim(),
              tripTitle: privateTripTitle.trim(),
              location: privateLocation.trim() || privateTripTitle.trim(),
              duration: privateDuration.trim() || "Custom",
              departureDate: privateDepartureDate,
              totalAmount: Number(privateTotalAmount),
              travellers: manualTravellersCount,
              travellerDetails: normalizedTravellers,
              pickupLocation: manualPickup,
              paymentMethod: manualPaymentMethod,
              paymentReference: manualPaymentRef.trim() || undefined,
              paymentConfirmed: manualConfirmed,
              paymentOption: manualPaymentOption,
              partialPaidAmount:
                manualPaymentOption === "partial" && manualPartialAmount.trim()
                  ? Number(manualPartialAmount)
                  : undefined,
              whatsappGroupLink: privateWhatsappGroupLink.trim() || undefined,
              captainId: privateCaptainId || undefined,
              requests: manualRequests.trim(),
              whatsappOptIn: manualWhatsappOptIn,
            }
          : {
              name: manualCustomerName.trim(),
              phone: manualCustomerPhone.trim(),
              email: manualCustomerEmail.trim(),
              slotId: manualSlotId,
              travellers: manualTravellersCount,
              travellerDetails: normalizedTravellers,
              pickupLocation: manualPickup,
              pickupLocationId: manualPickupId || undefined,
              paymentMethod: manualPaymentMethod,
              paymentReference: manualPaymentRef.trim() || undefined,
              paymentConfirmed: manualConfirmed,
              paymentOption: manualPaymentOption,
              partialPaidAmount:
                manualPaymentOption === "partial" && manualPartialAmount.trim()
                  ? Number(manualPartialAmount)
                  : undefined,
              requests: manualRequests.trim(),
              whatsappOptIn: manualWhatsappOptIn,
            };

      const res = await axios.post(endpoint, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data.success || res.data.booking) {
        const invNum = res.data.invoice?.invoiceNumber;
        const emailStatus = res.data.emailResult?.status;
        const waStatus = res.data.whatsappPreview?.status;
        const createdBookingId = res.data.booking?._id;
        if (!manualConfirmed && manualBookingMode === "catalog" && createdBookingId) {
          setIsAddDrawerOpen(false);
          setPaymentCollectionBookingId(createdBookingId);
        } else {
          setIsAddDrawerOpen(false);
          setCreatedBookingSummary({
            isPrivate: manualBookingMode === "private",
            bookingCode: res.data.booking?.bookingCode,
            tripTitle: res.data.booking?.trip?.title,
            invoiceNumber: invNum,
            emailStatus,
            waStatus,
          });
        }
        setManualCustomerName("");
        setManualCustomerPhone("");
        setManualCustomerEmail("");
        setPrivateTripTitle("");
        setPrivateLocation("");
        setPrivateDuration("2D / 1N");
        setPrivateDepartureDate("");
        setPrivateTotalAmount("");
        setPrivateWhatsappGroupLink("");
        setPrivateCaptainId("");
        setManualTravellersCount(1);
        setManualTravellerDetails([{ name: "", phone: "", gender: "Male", age: "25" }]);
        setManualPaymentRef("");
        setManualRequests("");
        setManualWhatsappOptIn(false);
        fetchOverview();
        fetchBookingsList();
      }
    } catch (err: any) {
      console.error("Manual booking error:", err);
      alert(err.response?.data?.message || "Failed to create booking");
    } finally {
      setManualSubmitting(false);
    }
  };

  // Find all available departure slots across all trips for reschedule modal
  const allAvailableDepartureSlots = useMemo(() => {
    const list: Array<{ tripTitle: string; slot: DepartureSlot }> = [];
    trips.forEach((t) => {
      t.departures.forEach((s) => {
        if (!s.isClosed) {
          list.push({ tripTitle: t.title, slot: s });
        }
      });
    });
    return list;
  }, [trips]);

  useEffect(() => {
    if (!isAddDrawerOpen || !manualSlotId) {
      if (!manualSlotId) {
        setManualPickupOptions([]);
        setManualPickupId("");
      }
      return;
    }
    const matchedTrip = trips.find((t) => t.departures.some((s) => s._id === manualSlotId));
    const matchedSlot = matchedTrip?.departures.find((s) => s._id === manualSlotId);
    const matchedTripId = matchedTrip?._id;
    if (!matchedTripId) return;

    axios
      .get(`${API_BASE_URL}/trips/${matchedTripId}/pickups`, {
        params: {
          slotId: manualSlotId,
          date: matchedSlot?.date || undefined,
          _t: Date.now(),
        },
      })
      .then((res) => {
        const list = Array.isArray(res.data?.pickupLocations)
          ? res.data.pickupLocations.filter((p: any) => p.isActive !== false)
          : [];
        setManualPickupOptions(list);
        if (list.length > 0) {
          const existing = list.find((p: any) => p._id === manualPickupId);
          const chosen = existing || list[0];
          const t = chosen.effectivePickupTime || chosen.pickupTime || "";
          setManualPickupId(chosen._id || "");
          setManualPickup(t ? `${chosen.name} (${t})` : chosen.name);
        } else {
          setManualPickupId("");
        }
      })
      .catch(() => {
        setManualPickupOptions([]);
        setManualPickupId("");
      });
  }, [isAddDrawerOpen, manualSlotId, trips]);

  return (
    <div style={{ width: "100%", paddingBottom: "48px" }}>
      {/* ======================================================================
          HEADER SECTION (Title, Subtitle, Switcher Pills, Actions)
          ====================================================================== */}
      <div className="admin-page-header">
        <div className="admin-page-title-box">
          <h1>Bookings</h1>
          <p>View bookings trip-wise, manage customers, reschedule or cancel bookings.</p>
        </div>

        <div className="bookings-header-actions" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh bookings and trips"
          >
            <RefreshCw size={15} className={isRefreshing ? "spin-icon" : ""} />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>


          <button
            type="button"
            className="admin-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              background: "#ecfdf3",
              color: "#15803d",
              border: "1px solid #86efac",
              borderRadius: "10px",
              padding: "8px 14px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
            onClick={() => handleOpenDepartureBroadcast(selectedSlotId !== "all" ? selectedSlotId : "")}
            title="Send WhatsApp Group Invite to departure customers and assigned captains"
          >
            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: "#16a34a",
                display: "inline-block",
              }}
            />
            <MessageCircle size={15} />
            <span>WhatsApp Group Link</span>
          </button>

          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => {
              if (trips.length > 0 && trips[0].departures.length > 0) {
                setManualSlotId(trips[0].departures[0]._id);
              }
              setIsAddDrawerOpen(true);
            }}
          >
            <Plus size={16} />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* Top Switcher: Trip-wise vs All Bookings */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "14px", marginBottom: "8px" }}>
        <button
          type="button"
          onClick={() => {
            setViewMode("trip-wise");
            setBookingsPage(1);
          }}
          className={`bookings-tab-pill ${viewMode === "trip-wise" ? "active" : ""}`}
        >
          <Mountain size={16} color={viewMode === "trip-wise" ? "#164e23" : "#64748b"} />
          <span>Trip-wise Bookings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode("all");
            setBookingsPage(1);
          }}
          className={`bookings-tab-pill ${viewMode === "all" ? "active" : ""}`}
        >
          <List size={16} color={viewMode === "all" ? "#164e23" : "#64748b"} />
          <span>All Bookings</span>
        </button>
      </div>

      {/* ======================================================================
          MAIN BOOKINGS WORKSPACE
          ====================================================================== */}
      <div className="bookings-layout">
        {/* ====================================================================
            LEFT SIDEBAR: TRIPS LIST (Visible in Trip-wise mode)
            ==================================================================== */}
        {viewMode === "trip-wise" && (
          <aside className="bookings-trips-panel">
            <div className="bookings-panel-header">
              <h3>{tripSectionTab === "private" ? `Private Trips (${privateTrips.length})` : `Trips (${catalogTrips.length})`}</h3>
              <p>Select a trip to view its bookings</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", marginTop: "10px", padding: "3px", background: "#f1f5f9", borderRadius: "9px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setTripSectionTab("catalog");
                    setTripSearch("");
                    setTripsPage(1);
                    if (catalogTrips[0]) {
                      handleSelectTrip(catalogTrips[0]);
                    } else {
                      setSelectedTripId("");
                      setSelectedSlotId("all");
                    }
                  }}
                  style={{
                    padding: "6px 8px",
                    borderRadius: "7px",
                    border: "none",
                    background: tripSectionTab === "catalog" ? "#0e3820" : "transparent",
                    color: tripSectionTab === "catalog" ? "#ffffff" : "#475569",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Trips ({catalogTrips.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTripSectionTab("private");
                    setTripSearch("");
                    setTripsPage(1);
                    if (privateTrips[0]) {
                      handleSelectTrip(privateTrips[0]);
                    } else {
                      setSelectedTripId("");
                      setSelectedSlotId("all");
                    }
                  }}
                  style={{
                    padding: "6px 8px",
                    borderRadius: "7px",
                    border: "none",
                    background: tripSectionTab === "private" ? "#0e3820" : "transparent",
                    color: tripSectionTab === "private" ? "#ffffff" : "#475569",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Private ({privateTrips.length})
                </button>
              </div>
            </div>

            {/* Trip search input */}
            <div className="bookings-trip-search">
              <Search size={15} className="bookings-trip-search-icon" />
              <input
                type="text"
                placeholder="Search trips..."
                value={tripSearch}
                onChange={(e) => {
                  setTripSearch(e.target.value);
                  setTripsPage(1);
                }}
              />
            </div>

            {/* Trips List Items */}
            {tripsLoading ? (
              <div style={{ padding: "30px 0", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                Loading real trip packages...
              </div>
            ) : filteredTrips.length === 0 ? (
              <div style={{ padding: "30px 0", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                No trips found
              </div>
            ) : (
              <div className="bookings-trips-list">
                {paginatedTrips.map((trip) => {
                  const isSelected = trip._id === selectedTripId;
                  const displayDate = trip.primaryDeparture?.formattedDate || "No departure";
                  const totalBooked = trip.totalBooked || 0;
                  const totalCap = trip.totalCapacity || 24;

                  return (
                    <button
                      key={trip._id}
                      type="button"
                      onClick={() => handleSelectTrip(trip)}
                      className={`bookings-trip-card ${isSelected ? "active" : ""}`}
                    >
                      <img
                        src={trip.image}
                        alt={trip.title}
                        className="bookings-trip-thumb"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=200";
                        }}
                      />

                      <div className="bookings-trip-info">
                        <span className="bookings-trip-title">{trip.title}</span>
                        <span className="bookings-trip-meta">
                          <Calendar size={11} />
                          <span>{displayDate}</span>
                          <span>•</span>
                          <span>{trip.duration}</span>
                        </span>
                      </div>

                      <div className="bookings-trip-stat">
                        <span className="bookings-trip-stat-count">
                          {totalBooked} / {totalCap}
                        </span>
                        <span className="bookings-trip-stat-label">Booked</span>
                      </div>

                      <ChevronRight size={14} color={isSelected ? "#164e23" : "#94a3b8"} />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sidebar pagination */}
            {totalTripPages > 1 && (
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                <button
                  type="button"
                  className="bookings-page-btn"
                  disabled={tripsPage === 1}
                  onClick={() => setTripsPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>

                {Array.from({ length: totalTripPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`bookings-page-btn ${tripsPage === i + 1 ? "active" : ""}`}
                    onClick={() => setTripsPage(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}

                <button
                  type="button"
                  className="bookings-page-btn"
                  disabled={tripsPage === totalTripPages}
                  onClick={() => setTripsPage((p) => Math.min(totalTripPages, p + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </aside>
        )}

        {/* ====================================================================
            RIGHT MAIN PANEL: HERO CARD, STATUS TABS, FILTER & TABLE
            ==================================================================== */}
        <div className="bookings-main-panel">
          {/* Selected Trip Hero Card (in Trip-wise view) */}
          {viewMode === "trip-wise" && selectedTrip && (
            <div className="bookings-hero-card">
              <div className="bookings-hero-left">
                <img
                  src={selectedTrip.image}
                  alt={selectedTrip.title}
                  className="bookings-hero-img"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=300";
                  }}
                />

                <div className="bookings-hero-details">
                  <h2 className="bookings-hero-title">{selectedTrip.title}</h2>

                  <div className="bookings-hero-meta-row">
                    <span className="bookings-hero-meta-item">
                      <MapPin size={14} color="#164e23" />
                      <span>{selectedTrip.location}</span>
                    </span>

                    {/* Departure selector if departures exist */}
                    <span className="bookings-hero-meta-item">
                      <Calendar size={14} color="#164e23" />
                      {selectedTrip.departures && selectedTrip.departures.length > 0 ? (
                        <select
                          className="bookings-departure-select"
                          value={selectedSlotId}
                          onChange={(e) => {
                            setSelectedSlotId(e.target.value);
                            setBookingsPage(1);
                          }}
                        >
                          <option value="all">
                            All Departures ({selectedTrip.totalBooked}/{selectedTrip.totalCapacity} seats)
                          </option>
                          {selectedTrip.departures.map((d) => (
                            <option key={d._id} value={d._id}>
                              {d.formattedDate} ({d.bookedSlots}/{d.totalSlots} seats)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>No departures scheduled</span>
                      )}
                    </span>

                    <span className="bookings-hero-meta-item">
                      <Clock size={14} color="#164e23" />
                      <span>{selectedTrip.duration}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Side: Smaller WhatsApp Button ABOVE Seats Booked Badge */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: "7px",
                  flexShrink: 0,
                }}
              >
                {/* Smaller, compact WhatsApp Button */}
                <button
                  type="button"
                  onClick={() => handleOpenDepartureBroadcast(selectedSlotId !== "all" ? selectedSlotId : "")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    background: "#25D366",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "14px",
                    padding: "4px 10px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: "0 1px 3px rgba(37, 211, 102, 0.35)",
                    transition: "all 0.15s ease",
                    whiteSpace: "nowrap",
                  }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "#1ebc59")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "#25D366")}
                  title="Send WhatsApp Group Invite to all customers of a departure date"
                >
                  <MessageCircle size={12} />
                  <span>Send WhatsApp to Departure</span>
                </button>

                {/* Seats Booked Badge & More Options */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <div className="bookings-hero-badge">
                    <span className="bookings-hero-badge-count">
                      {selectedSlot
                        ? `${selectedSlot.bookedSlots} / ${selectedSlot.totalSlots}`
                        : `${selectedTrip.totalBooked} / ${selectedTrip.totalCapacity}`}
                    </span>
                    <span className="bookings-hero-badge-label">
                      {selectedSlot ? "Seats Booked" : "Total Trip Seats Booked"}
                    </span>
                    {(() => {
                      const bookedVal = selectedSlot ? selectedSlot.bookedSlots : selectedTrip.totalBooked;
                      const capVal = selectedSlot ? selectedSlot.totalSlots : selectedTrip.totalCapacity;
                      if (capVal > 0 && bookedVal > capVal) {
                        return (
                          <span
                            style={{
                              marginTop: "4px",
                              fontSize: "10.5px",
                              fontWeight: 700,
                              color: "#991b1b",
                              background: "#fee2e2",
                              border: "1px solid #fecaca",
                              borderRadius: "999px",
                              padding: "2px 8px",
                            }}
                          >
                            Overbooked (+{bookedVal - capVal})
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>

                  <button
                    type="button"
                    className="booking-action-icon-btn"
                    title="More Options"
                    onClick={() => {
                      alert(`Trip: ${selectedTrip.title}\nDepartures: ${selectedTrip.departuresCount}\nPrice: ₹${selectedTrip.price}`);
                    }}
                  >
                    <MoreVertical size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Status Tabs Bar */}
          <div className="bookings-tabs-row">
            <button
              type="button"
              onClick={() => {
                setActiveTab("booked");
                setBookingsPage(1);
              }}
              className={`bookings-tab-pill ${activeTab === "booked" ? "active" : ""}`}
            >
              <Users size={15} />
              <span>Booked Customers ({tabCounts.booked})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("partiallyPaid");
                setBookingsPage(1);
              }}
              className={`bookings-tab-pill ${activeTab === "partiallyPaid" ? "active" : ""}`}
            >
              <CreditCard size={15} />
              <span>Partially Paid ({tabCounts.partiallyPaid || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("rescheduled");
                setBookingsPage(1);
              }}
              className={`bookings-tab-pill ${activeTab === "rescheduled" ? "active" : ""}`}
            >
              <Calendar size={15} />
              <span>Rescheduled ({tabCounts.rescheduled})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("cancelled");
                setBookingsPage(1);
              }}
              className={`bookings-tab-pill ${activeTab === "cancelled" ? "active" : ""}`}
            >
              <XCircle size={15} />
              <span>Cancelled ({tabCounts.cancelled})</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="bookings-filters-card">
            <div className="bookings-search-input-box">
              <Search size={16} className="bookings-trip-search-icon" />
              <input
                type="text"
                placeholder="Search by customer, phone or booking ID..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setBookingsPage(1);
                }}
              />
            </div>

            <div className="bookings-filter-dropdowns">
              {/* Pickup location filter */}
              <select
                className="bookings-filter-select"
                value={selectedPickup}
                onChange={(e) => {
                  setSelectedPickup(e.target.value);
                  setBookingsPage(1);
                }}
              >
                <option value="all">All Pickups</option>
                {availablePickups.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              {/* Status filter */}
              <select
                className="bookings-filter-select"
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setBookingsPage(1);
                }}
              >
                <option value="all">All Status</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          {/* Bookings Table Card */}
          <div className="bookings-table-card">
            {/* Mobile Booking Cards (<= 768px) */}
            <div className="bookings-mobile-cards">
              {bookingsLoading ? (
                <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  {[1, 2, 3].map((n) => (
                    <div key={n} style={{ height: "110px", borderRadius: "12px", background: "#f1f5f9" }} />
                  ))}
                </div>
              ) : paginatedBookings.length === 0 ? (
                <div style={{ textAlign: "center", padding: "36px 16px" }}>
                  <FileText size={30} color="#cbd5e1" style={{ margin: "0 auto 8px" }} />
                  <p style={{ margin: 0, fontWeight: 600, color: "#475569", fontSize: "14px" }}>
                    No bookings found
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                    {activeTab === "cancelled"
                      ? "No cancelled bookings for this selection."
                      : activeTab === "rescheduled"
                        ? "No rescheduled bookings for this selection."
                        : "No customers have booked this departure yet."}
                  </p>
                </div>
              ) : (
                paginatedBookings.map((b) => {
                  return (
                    <div
                      key={`mob-${b._id}`}
                      className="booking-mobile-card"
                      style={{ background: "#ffffff" }}
                    >
                      <div className="booking-mobile-card-header" onClick={() => setViewingBooking(b)}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                          <span className="booking-code-badge">{b.bookingCode}</span>
                        </div>
                        <StatusBadge
                          status={
                            b.bookingPaymentState === "Partially Paid" || Number(b.outstandingAmount || 0) > 0
                              ? "Partially Paid"
                              : b.paymentStatus
                          }
                        />
                      </div>

                      <div className="booking-mobile-card-body" onClick={() => setViewingBooking(b)}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: "14.5px", color: "#0f172a", wordBreak: "break-word" }}>
                              {b.name}
                            </div>
                            <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "2px" }}>
                              {b.phone}
                            </div>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: "15px", color: "#0d2b17", flexShrink: 0 }}>
                            ₹{b.amount.toLocaleString("en-IN")}
                          </div>
                        </div>

                        <div className="booking-mobile-card-meta">
                          <span>📅 {b.date || "—"}</span>
                          <span>•</span>
                          <span>👥 {b.travellers} {b.travellers === 1 ? "Traveller" : "Travellers"}</span>
                          <span>•</span>
                          <span>📍 {b.pickupLocation || "—"}</span>
                        </div>
                      </div>

                      <div className="booking-mobile-card-actions">
                        {b.phone && b.phone !== "-" && (
                          <a
                            href={`tel:${b.phone}`}
                            className="booking-action-btn"
                            style={{ textDecoration: "none", color: "#0f172a" }}
                          >
                            <Phone size={13} />
                            <span>Call</span>
                          </a>
                        )}
                        {b.status !== "Cancelled" && (
                          <button
                            type="button"
                            className="booking-action-btn whatsapp"
                            onClick={() => handleSendWhatsApp(b)}
                          >
                            <MessageCircle size={13} color="#15803d" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                        {b.status !== "Cancelled" && ((b as any).isPrivateTrip || (selectedTrip as any)?.isPrivate) && (
                          <button
                            type="button"
                            className="booking-action-btn"
                            style={{ background: "#f0fdf4", color: "#166534", borderColor: "#bbf7d0" }}
                            onClick={() => openAddTravellersModalForBooking(b)}
                          >
                            <Users size={13} />
                            <span>+ Travellers</span>
                          </button>
                        )}
                        {b.status !== "Cancelled" && (
                          <button
                            type="button"
                            className="booking-action-btn reschedule"
                            onClick={() => openRescheduleModalForBooking(b)}
                          >
                            <Calendar size={13} />
                            <span>Reschedule</span>
                          </button>
                        )}
                        {b.status !== "Cancelled" && (
                          <button
                            type="button"
                            className="booking-action-btn cancel"
                            onClick={() => {
                              setCancelBooking(b);
                              setCancelReason("Customer Request");
                              setCancelNotes("");
                            }}
                          >
                            <X size={13} />
                            <span>Cancel</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="booking-action-btn"
                          onClick={() => setViewingBooking(b)}
                        >
                          <Eye size={13} />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="admin-table-container bookings-desktop-table">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Booking ID</th>
                    <th>Customer & Contact</th>
                    <th>Travellers</th>
                    <th>Pickup Location</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {bookingsLoading ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                        Loading customer bookings...
                      </td>
                    </tr>
                  ) : paginatedBookings.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: "48px 20px" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                          <FileText size={32} color="#cbd5e1" />
                          <p style={{ margin: 0, fontWeight: 600, color: "#475569" }}>
                            No bookings found
                          </p>
                          <p style={{ margin: 0, fontSize: "12px", color: "#94a3b8" }}>
                            {activeTab === "cancelled"
                              ? "No cancelled bookings for this selection."
                              : activeTab === "rescheduled"
                                ? "No rescheduled bookings for this selection."
                                : "No customers have booked this departure yet."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedBookings.map((b) => {
                      return (
                        <tr key={b._id}>

                          {/* Booking ID */}
                          <td>
                            <span className="booking-code-badge">{b.bookingCode}</span>
                          </td>

                          {/* Customer & Contact */}
                          <td>
                            <div className="booking-customer-cell">
                              <span className="booking-customer-name">{b.name}</span>
                              <span className="booking-customer-phone" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                <Phone size={11} color="#64748b" />
                                <span>{b.phone}</span>
                                {b.phone && b.phone !== "-" && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSendWhatsApp(b);
                                    }}
                                    title={`Send WhatsApp Group Link to ${b.name}`}
                                    style={{
                                      background: "none",
                                      border: "none",
                                      padding: "1px 2px",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: "#16a34a",
                                    }}
                                  >
                                    <MessageCircle size={12} />
                                  </button>
                                )}
                              </span>
                            </div>
                          </td>

                          {/* Travellers */}
                          <td>
                            <span
                              className="booking-traveller-pill"
                              style={{ cursor: "pointer" }}
                              onClick={() => setViewingBooking(b)}
                              title="Click to view traveller details"
                            >
                              <Users size={12} />
                              <span>
                                {b.travellers} {b.travellers === 1 ? "Traveller" : "Travellers"}
                              </span>
                            </span>
                          </td>

                          {/* Pickup Location */}
                          <td>
                            <div className="booking-pickup-cell">
                              <MapPin size={13} color="#164e23" />
                              <span>{b.pickupLocation}</span>
                            </div>
                          </td>

                          {/* Amount */}
                          <td>
                            <span className="booking-amount-cell">
                              ₹{b.amount.toLocaleString("en-IN")}
                            </span>
                          </td>

                          {/* Payment status badge */}
                          <td>
                            <StatusBadge
                          status={
                            b.bookingPaymentState === "Partially Paid" || Number(b.outstandingAmount || 0) > 0
                              ? "Partially Paid"
                              : b.paymentStatus
                          }
                        />
                          </td>

                          {/* Action Buttons */}
                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "flex-end", gap: "6px", flexWrap: "wrap", maxWidth: "250px" }}>
                              {/* Direct WhatsApp Group Invite Button */}
                              {b.status !== "Cancelled" && (
                                <button
                                  type="button"
                                  className="booking-action-btn whatsapp"
                                  onClick={() => handleSendWhatsApp(b)}
                                  title={`Send departure WhatsApp group link to ${b.name}`}
                                >
                                  <MessageCircle size={13} color="#15803d" />
                                  <span>WhatsApp</span>
                                </button>
                              )}

                              {b.status !== "Cancelled" && ((b as any).isPrivateTrip || (selectedTrip as any)?.isPrivate) && (
                                <button
                                  type="button"
                                  className="booking-action-btn"
                                  style={{ background: "#f0fdf4", color: "#166534", borderColor: "#bbf7d0" }}
                                  onClick={() => openAddTravellersModalForBooking(b)}
                                  title="Add travellers to this private trip"
                                >
                                  <Users size={13} />
                                  <span>+ Travellers</span>
                                </button>
                              )}
                              {b.status !== "Cancelled" && (
                                <button
                                  type="button"
                                  className="booking-action-btn reschedule"
                                  onClick={() => openRescheduleModalForBooking(b)}
                                  title="Reschedule this booking"
                                >
                                  <Calendar size={13} />
                                  <span>Reschedule</span>
                                </button>
                              )}

                              {b.status !== "Cancelled" && (
                                <button
                                  type="button"
                                  className="booking-action-btn cancel"
                                  onClick={() => {
                                    setCancelBooking(b);
                                    setCancelReason("Customer Request");
                                    setCancelNotes("");
                                  }}
                                  title="Cancel this booking"
                                >
                                  <X size={13} />
                                  <span>Cancel</span>
                                </button>
                              )}

                              {b.status !== "Cancelled" && b.paymentStatus !== "Paid" && (
                                <button
                                  type="button"
                                  className="booking-action-btn"
                                  onClick={() => setPaymentCollectionBookingId(b._id)}
                                  title="Collect payment via link or Dynamic QR"
                                >
                                  <CreditCard size={13} />
                                  <span>Collect Pay</span>
                                </button>
                              )}

                              <button
                                type="button"
                                className="booking-action-icon-btn"
                                onClick={() => setViewingBooking(b)}
                                title="View full booking details"
                              >
                                <Eye size={14} />
                              </button>

                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Pagination Footer */}
            <div className="bookings-table-footer">
              <span>
                Showing{" "}
                {bookings.length > 0 ? (bookingsPage - 1) * BOOKINGS_PER_PAGE + 1 : 0}–
                {Math.min(bookingsPage * BOOKINGS_PER_PAGE, bookings.length)} of{" "}
                {bookings.length} customers
              </span>

              {totalBookingPages > 1 && (
                <div className="bookings-pagination">
                  <button
                    type="button"
                    className="bookings-page-btn"
                    disabled={bookingsPage === 1}
                    onClick={() => setBookingsPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous bookings page"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  {Array.from({ length: totalBookingPages }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`bookings-page-btn ${bookingsPage === i + 1 ? "active" : ""}`}
                      onClick={() => setBookingsPage(i + 1)}
                    >
                      {i + 1}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="bookings-page-btn"
                    disabled={bookingsPage === totalBookingPages}
                    onClick={() => setBookingsPage((p) => Math.min(totalBookingPages, p + 1))}
                    aria-label="Next bookings page"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================================
          MODAL 1: RESCHEDULE BOOKING
          ====================================================================== */}
      {rescheduleBooking && (() => {
        const isPrivateResched =
          Boolean((rescheduleBooking as any)?.isPrivateTrip) || Boolean((selectedTrip as any)?.isPrivate);
        return (
          <Modal
            isOpen={Boolean(rescheduleBooking)}
            onClose={() => setRescheduleBooking(null)}
            title={
              isPrivateResched
                ? `Reschedule Private Trip — ${rescheduleBooking.bookingCode}`
                : `Reschedule Booking — ${rescheduleBooking.bookingCode}`
            }
            subtitle={`Customer: ${rescheduleBooking.name} • Travellers: ${rescheduleBooking.travellers}`}
            maxWidth="560px"
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* Current Departure Notice */}
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: "8px",
                  background: "#f1f5f9",
                  border: "1px solid #e2e8f0",
                  fontSize: "13px",
                  color: "#334155",
                }}
              >
                <strong>Current Schedule:</strong> {rescheduleBooking.trip.title} ({rescheduleBooking.trip.location}) on{" "}
                <strong>{rescheduleBooking.date}</strong>
              </div>

              {isPrivateResched ? (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                        New Departure Date *
                      </label>
                      <input
                        type="date"
                        value={privateRescheduleDate}
                        onChange={(e) => setPrivateRescheduleDate(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "9px 12px",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "13.5px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                        Place / Location
                      </label>
                      <input
                        type="text"
                        placeholder="Default: same place"
                        value={privateReschedulePlace}
                        onChange={(e) => setPrivateReschedulePlace(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "9px 12px",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "13.5px",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      Reschedule Reason *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Customer requested date/place change"
                      value={rescheduleReason}
                      onChange={(e) => setRescheduleReason(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      Extra Charges (₹) — leave blank or 0 if none
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={privateRescheduleExtra}
                      onChange={(e) => setPrivateRescheduleExtra(e.target.value.replace(/^0+(?=\d)/, ""))}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13.5px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {Number(privateRescheduleExtra) > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                          Payment Method
                        </label>
                        <select
                          value={privateReschedulePayMethod}
                          onChange={(e) => setPrivateReschedulePayMethod(e.target.value as any)}
                          className="bookings-filter-select"
                          style={{ width: "100%" }}
                        >
                          <option value="UPI">UPI</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Cash">Cash</option>
                        </select>
                      </div>
                      {privateReschedulePayMethod !== "Cash" && (
                        <div>
                          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                            Payment Reference *
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. UPI Ref # / UTR"
                            value={privateReschedulePayRef}
                            onChange={(e) => setPrivateReschedulePayRef(e.target.value)}
                            className="admin-search-input"
                            style={{ background: "#ffffff" }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    style={{
                      background: "#eef7ed",
                      border: "1px solid #b9deb4",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      fontSize: "12px",
                      color: "#164e23",
                    }}
                  >
                    Customer &amp; team will receive the standard reschedule email and WhatsApp confirmation automatically.
                  </div>
                </>
              ) : (
                <>
                  {/* Select Target Departure Slot */}
                  <div>
                    <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      Select New Departure Date *
                    </label>
                    <select
                      value={targetRescheduleSlotId}
                      onChange={(e) => setTargetRescheduleSlotId(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13.5px",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    >
                      <option value="">-- Choose target departure date --</option>
                      {allAvailableDepartureSlots.map(({ tripTitle, slot }) => {
                        const isSame = String(rescheduleBooking.slotId) === String(slot._id);
                        const remaining = Math.max(0, slot.totalSlots - slot.bookedSlots);
                        const hasEnoughSeats = remaining >= rescheduleBooking.travellers;

                        return (
                          <option
                            key={slot._id}
                            value={slot._id}
                            disabled={isSame || !hasEnoughSeats}
                          >
                            {tripTitle} — {slot.formattedDate} ({remaining} seats available
                            {isSame ? " • Current Slot" : !hasEnoughSeats ? " • Full" : ""})
                          </option>
                        );
                      })}
                    </select>
                    <span style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", display: "block" }}>
                      Only open departure slots with sufficient available seats ({rescheduleBooking.travellers} seats) are enabled.
                    </span>
                  </div>

                  {/* Reason input */}
                  <div>
                    <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                      Reschedule Reason (Internal Record)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Customer requested date change due to personal emergency"
                      value={rescheduleReason}
                      onChange={(e) => setRescheduleReason(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13px",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  {/* Capacity change preview */}
                  <div
                    style={{
                      background: "#eef7ed",
                      border: "1px solid #b9deb4",
                      borderRadius: "8px",
                      padding: "12px 14px",
                      fontSize: "12.5px",
                      color: "#164e23",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                      <CheckCircle size={15} />
                      <span>Automatic Capacity &amp; Website Sync</span>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: "11.5px" }}>
                      Submitting will automatically release {rescheduleBooking.travellers} seat(s) from the current departure and reserve {rescheduleBooking.travellers} seat(s) in the new departure.
                    </p>
                  </div>
                </>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px", paddingTop: "14px", borderTop: "1px solid #e2e8f0" }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setRescheduleBooking(null)}
                  disabled={reschedulingSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  onClick={handleConfirmReschedule}
                  disabled={
                    reschedulingSubmitting ||
                    (isPrivateResched ? !privateRescheduleDate : !targetRescheduleSlotId)
                  }
                >
                  {reschedulingSubmitting ? "Rescheduling..." : "Confirm Reschedule"}
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {addTravellersBooking && (
        <Modal
          isOpen={Boolean(addTravellersBooking)}
          onClose={() => setAddTravellersBooking(null)}
          title={`Add Travellers — ${addTravellersBooking.bookingCode}`}
          subtitle={`${addTravellersBooking.trip.title} • Current Travellers: ${addTravellersBooking.travellers}`}
          maxWidth="540px"
        >
          <form onSubmit={handleConfirmAddTravellers} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                How many new travellers to add?
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                <button
                  type="button"
                  onClick={() => setAddTravellersCount((c) => Math.max(1, c - 1))}
                  className="admin-btn admin-btn-secondary"
                  style={{ padding: "6px 12px" }}
                >
                  −
                </button>
                <span style={{ fontWeight: 700, fontSize: "15px", minWidth: "28px", textAlign: "center" }}>
                  {addTravellersCount}
                </span>
                <button
                  type="button"
                  onClick={() => setAddTravellersCount((c) => Math.min(20, c + 1))}
                  className="admin-btn admin-btn-secondary"
                  style={{ padding: "6px 12px" }}
                >
                  +
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "230px", overflowY: "auto" }}>
                {addTravellersList.slice(0, addTravellersCount).map((trav, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      padding: "10px 12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#0e3820" }}>
                      New Traveller {idx + 1}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      <input
                        type="text"
                        required
                        placeholder="Full Name *"
                        value={trav.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAddTravellersList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                          );
                        }}
                        className="admin-search-input"
                        style={{ background: "#ffffff" }}
                      />
                      <input
                        type="tel"
                        placeholder="Phone (for WhatsApp link)"
                        value={trav.phone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAddTravellersList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, phone: val } : item))
                          );
                        }}
                        className="admin-search-input"
                        style={{ background: "#ffffff" }}
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      <select
                        value={trav.gender}
                        onChange={(e) => {
                          const val = e.target.value as "Male" | "Female" | "Other";
                          setAddTravellersList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, gender: val } : item))
                          );
                        }}
                        className="bookings-filter-select"
                        style={{ width: "100%" }}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        placeholder="Age *"
                        value={trav.age}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAddTravellersList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, age: val } : item))
                          );
                        }}
                        className="admin-search-input"
                        style={{ background: "#ffffff" }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                Extra Charges (₹) — leave blank or 0 if included
              </label>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={addTravellersExtra}
                onChange={(e) => setAddTravellersExtra(e.target.value.replace(/^0+(?=\d)/, ""))}
                className="admin-search-input"
                style={{ background: "#ffffff" }}
              />
            </div>

            {Number(addTravellersExtra) > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Payment Method
                  </label>
                  <select
                    value={addTravellersPayMethod}
                    onChange={(e) => setAddTravellersPayMethod(e.target.value as any)}
                    className="bookings-filter-select"
                    style={{ width: "100%" }}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                {addTravellersPayMethod !== "Cash" && (
                  <div>
                    <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                      Payment Reference *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UPI Ref # / UTR"
                      value={addTravellersPayRef}
                      onChange={(e) => setAddTravellersPayRef(e.target.value)}
                      className="admin-search-input"
                      style={{ background: "#ffffff" }}
                    />
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingTop: "10px", borderTop: "1px solid #e2e8f0" }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setAddTravellersBooking(null)}
                disabled={addingTravellersSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="admin-btn admin-btn-primary"
                disabled={addingTravellersSubmitting}
              >
                {addingTravellersSubmitting ? "Adding..." : "Add Travellers"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ======================================================================
          MODAL 2: CANCEL BOOKING
          ====================================================================== */}
      {cancelBooking && (
        <Modal
          isOpen={Boolean(cancelBooking)}
          onClose={() => setCancelBooking(null)}
          title={`Cancel Booking — ${cancelBooking.bookingCode}`}
          subtitle={`Customer: ${cancelBooking.name} • Amount: ₹${cancelBooking.amount.toLocaleString("en-IN")}`}
          maxWidth="520px"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {(cancelBooking as any)?.isPrivateTrip || (selectedTrip as any)?.isPrivate ? (
              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: "8px",
                  padding: "12px 14px",
                  fontSize: "12.5px",
                  color: "#14532d",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
                  <AlertCircle size={15} />
                  <span>Private Trip Cancellation</span>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: "11.5px", color: "#166534" }}>
                  Cancelling sends a cancellation confirmation to the customer. Refund will be processed directly by Admin (UPI / Bank / Cash — no Razorpay, and no Refund Initiated message until you complete payout).
                </p>
              </div>
            ) : (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "8px",
                  padding: "12px 14px",
                  fontSize: "12.5px",
                  color: "#991b1b",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
                  <AlertCircle size={15} />
                  <span>Seat Release Notice</span>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: "11.5px", color: "#b91c1c" }}>
                  Cancelling will immediately release <strong>{cancelBooking.travellers} seat(s)</strong> back to the departure slot so other travellers can book online.
                </p>
              </div>
            )}

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Cancellation Source *
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "12px" }}>
                <button
                  type="button"
                  onClick={() => setCancelSource("Customer")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: cancelSource === "Customer" ? "2px solid #0e3820" : "1px solid #cbd5e1",
                    background: cancelSource === "Customer" ? "#f0fdf4" : "#fff",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  Customer Requested
                  <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569" }}>
                    Standard tiered policy (90/50/25/0%)
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setCancelSource("Traviska")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: cancelSource === "Traviska" ? "2px solid #0e3820" : "1px solid #cbd5e1",
                    background: cancelSource === "Traviska" ? "#f0fdf4" : "#fff",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  Traviska Initiated
                  <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569" }}>
                    100% Refund Guarantee (0% fee)
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Cancellation Reason *
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13.5px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="Customer Request">Customer Request (Personal / Change of plans)</option>
                <option value="Medical Emergency">Medical Emergency</option>
                <option value="Weather / Natural Disaster">Weather / Natural Constraints</option>
                <option value="Payment Issue">Payment Issue / Unverified Payment</option>
                <option value="Operational Cancellation">Operational / Route Cancellation</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Internal Notes & Refund Remarks
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Customer informed via WhatsApp, refund processed via UPI transaction #..."
                value={cancelNotes}
                onChange={(e) => setCancelNotes(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px", paddingTop: "14px", borderTop: "1px solid #e2e8f0" }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setCancelBooking(null)}
                disabled={cancelSubmitting}
              >
                Keep Booking
              </button>
              <button
                type="button"
                className="admin-btn"
                style={{ background: "#dc2626", color: "#ffffff", borderColor: "#dc2626" }}
                onClick={handleConfirmCancel}
                disabled={cancelSubmitting}
              >
                {cancelSubmitting ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </Modal>
      )}


      {/* ======================================================================
          DRAWER: VIEW FULL BOOKING DETAILS
          ====================================================================== */}
      <Drawer
        isOpen={Boolean(viewingBooking)}
        onClose={() => setViewingBooking(null)}
        title={viewingBooking ? `Booking Details — ${viewingBooking.bookingCode}` : "Booking Details"}
        width="560px"
      >
        {viewingBooking && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Status Header Pill */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 16px",
                background: "#f8fafc",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div>
                <span style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: 600 }}>
                  Booking Status
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                  <StatusBadge status={viewingBooking.status} />
                  <StatusBadge status={viewingBooking.paymentStatus} />
                  {viewingBooking.isRescheduled && (
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: "12px",
                        background: "#e0f2fe",
                        color: "#0369a1",
                        fontSize: "11px",
                        fontWeight: 600,
                      }}
                    >
                      Rescheduled
                    </span>
                  )}
                </div>
              </div>

              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: 600 }}>
                  Total Amount
                </span>
                <div style={{ fontSize: "18px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                  ₹{viewingBooking.amount.toLocaleString("en-IN")}
                </div>
                {viewingBooking.couponCode && (
                  <div style={{ marginTop: "4px", fontSize: "11px", color: "#15803d", fontWeight: 600 }}>
                    <span style={{ textDecoration: "line-through", color: "#94a3b8", marginRight: "6px" }}>
                      ₹{(viewingBooking.originalTotal || viewingBooking.amount + (viewingBooking.discountAmount || 0)).toLocaleString("en-IN")}
                    </span>
                    Coupon {viewingBooking.couponCode} (-₹{(viewingBooking.discountAmount || 0).toLocaleString("en-IN")})
                  </div>
                )}
              </div>
            </div>

            {/* Customer Details */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px" }}>
              <h4 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                Customer Information
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11.5px" }}>Primary Name</span>
                  <div style={{ fontWeight: 600, color: "#0f172a" }}>{viewingBooking.name}</div>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11.5px" }}>Phone Number</span>
                  <div style={{ fontWeight: 600, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                    <a href={`tel:${viewingBooking.phone}`} style={{ color: "#164e23", textDecoration: "none" }}>
                      {viewingBooking.phone}
                    </a>
                    {viewingBooking.phone && viewingBooking.phone !== "-" && (
                      <button
                        type="button"
                        onClick={() => handleSendWhatsApp(viewingBooking)}
                        title="Send WhatsApp Group Join Link"
                        style={{
                          background: "#f0fdf4",
                          border: "1px solid #86efac",
                          color: "#15803d",
                          padding: "2px 8px",
                          borderRadius: "4px",
                          fontSize: "11px",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 600,
                        }}
                      >
                        <MessageCircle size={11} />
                        <span>Send WhatsApp Link</span>
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11.5px" }}>Email</span>
                  <div style={{ fontWeight: 500, color: "#0f172a" }}>
                    {viewingBooking.email ? (
                      <a href={`mailto:${viewingBooking.email}`} style={{ color: "#164e23", textDecoration: "none" }}>
                        {viewingBooking.email}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </div>
                </div>

                {/* Full Pickup Point Details */}
                <div style={{ gridColumn: "span 2", borderTop: "1px solid #f1f5f9", paddingTop: "10px", marginTop: "4px" }}>
                  <span style={{ color: "#64748b", fontSize: "11.5px", fontWeight: 600, display: "flex", alignItems: "center", gap: "5px" }}>
                    <MapPin size={13} color="#166534" /> Boarding Point & Pickup Details
                  </span>
                  <div style={{ marginTop: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13.5px" }}>
                      {viewingBooking.pickupDetails?.name || viewingBooking.pickupLocation}
                    </div>

                    {viewingBooking.pickupDetails?.pickupTime && (
                      <div style={{ fontSize: "12px", color: "#166534", fontWeight: 600, marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Clock size={12} /> Scheduled Pickup: {viewingBooking.pickupDetails.pickupTime}
                      </div>
                    )}

                    {viewingBooking.pickupDetails?.address && (
                      <div style={{ fontSize: "12px", color: "#475569", marginTop: "3px" }}>
                        Address: {viewingBooking.pickupDetails.address}
                      </div>
                    )}

                    {viewingBooking.pickupDetails?.landmark && (
                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                        Landmark: <strong>{viewingBooking.pickupDetails.landmark}</strong>
                      </div>
                    )}

                    {viewingBooking.pickupDetails?.googleMapsUrl && (
                      <div style={{ marginTop: "6px" }}>
                        <a
                          href={viewingBooking.pickupDetails.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#2563eb",
                            textDecoration: "none",
                            background: "#eff6ff",
                            padding: "4px 8px",
                            borderRadius: "6px",
                          }}
                        >
                          <MapPin size={12} /> Open in Google Maps <ExternalLink size={11} />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Trip & Departure */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px" }}>
              <h4 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                Trip & Departure
              </h4>
              <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                <img
                  src={viewingBooking.trip.image}
                  alt={viewingBooking.trip.title}
                  style={{ width: "54px", height: "54px", borderRadius: "8px", objectFit: "cover" }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=200";
                  }}
                />
                <div>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
                    {viewingBooking.trip.title}
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                    📍 {viewingBooking.trip.location} • 📅 {viewingBooking.date} • ⏱️ {viewingBooking.trip.duration}
                  </div>
                </div>
              </div>
            </div>

            {/* Travellers List */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px" }}>
              <h4 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                Travellers ({viewingBooking.travellers})
              </h4>
              {viewingBooking.travellerDetails && viewingBooking.travellerDetails.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {viewingBooking.travellerDetails.map((t, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 12px",
                        background: "#f8fafc",
                        borderRadius: "6px",
                        fontSize: "12.5px",
                      }}
                    >
                      <div>
                        <strong>{t.name || `Traveller #${idx + 1}`}</strong>{" "}
                        <span style={{ color: "#64748b" }}>
                          ({t.gender || "Not specified"}, {t.age ? `${t.age} yrs` : "Age -"})
                        </span>
                      </div>
                      {t.phone && <div style={{ color: "#64748b", fontSize: "12px" }}>📞 {t.phone}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                  Primary traveller: {viewingBooking.name} ({viewingBooking.travellers} seat(s) booked).
                </div>
              )}
            </div>

            {/* Payment & Transaction */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px" }}>
              <h4 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                Payment & Transactions
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "12.5px" }}>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11px" }}>Payment Method</span>
                  <div style={{ fontWeight: 600 }}>{viewingBooking.paymentMethod}</div>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11px" }}>Payment Reference / ID</span>
                  <div style={{ fontWeight: 600, fontFamily: "monospace" }}>
                    {viewingBooking.paymentReference}
                  </div>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11px" }}>Booked On</span>
                  <div style={{ color: "#334155" }}>
                    {new Date(viewingBooking.createdAt).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
                  </div>
                </div>
                <div>
                  <span style={{ color: "#64748b", fontSize: "11px" }}>Special Requests</span>
                  <div style={{ color: "#334155" }}>{viewingBooking.requests || "None"}</div>
                </div>
              </div>
            </div>

            {/* Cancellation or Reschedule History if present */}
            {viewingBooking.status === "Cancelled" && (
              <div style={{ border: "1px solid #fecaca", background: "#fef2f2", borderRadius: "10px", padding: "16px" }}>
                <h4 style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: 700, color: "#b91c1c" }}>
                  Cancellation Information
                </h4>
                <div style={{ fontSize: "12.5px", color: "#7f1d1d" }}>
                  <div><strong>Reason:</strong> {viewingBooking.cancellationReason || "Not specified"}</div>
                  {viewingBooking.cancellationNotes && (
                    <div style={{ marginTop: "4px" }}><strong>Notes:</strong> {viewingBooking.cancellationNotes}</div>
                  )}
                  {viewingBooking.cancelledAt && (
                    <div style={{ marginTop: "4px", fontSize: "11.5px", color: "#991b1b" }}>
                      Cancelled at: {new Date(viewingBooking.cancelledAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick Actions at bottom of drawer */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px" }}>
              {viewingBooking.status !== "Cancelled" && (
                <button
                  type="button"
                  className="admin-btn"
                  style={{
                    width: "100%",
                    background: "#f0fdf4",
                    color: "#15803d",
                    border: "1px solid #86efac",
                    fontWeight: 700,
                    padding: "10px",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                  onClick={() => handleSendWhatsApp(viewingBooking)}
                >
                  <MessageCircle size={16} color="#15803d" />
                  <span>Send WhatsApp Group Joining Link</span>
                </button>
              )}

              <div style={{ display: "flex", gap: "10px" }}>
                {viewingBooking.status !== "Cancelled" && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => {
                      const b = viewingBooking;
                      setViewingBooking(null);
                      openRescheduleModalForBooking(b);
                    }}
                  >
                    <Calendar size={15} />
                    <span>Reschedule Booking</span>
                  </button>
                )}

                {viewingBooking.status !== "Cancelled" && (
                  <button
                    type="button"
                    className="admin-btn"
                    style={{ flex: 1, background: "#dc2626", color: "#ffffff", borderColor: "#dc2626" }}
                    onClick={() => {
                      const b = viewingBooking;
                      setViewingBooking(null);
                      setCancelBooking(b);
                    }}
                  >
                    <X size={15} />
                    <span>Cancel Booking</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* ======================================================================
          DRAWER: MANUAL BOOKING CREATION
          ====================================================================== */}
      <Drawer
        isOpen={isAddDrawerOpen}
        onClose={() => setIsAddDrawerOpen(false)}
        title="Create New Booking"
        width="540px"
      >
        <form onSubmit={handleCreateManualBooking} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", padding: "4px", background: "#f1f5f9", borderRadius: "10px" }}>
            <button
              type="button"
              onClick={() => setManualBookingMode("catalog")}
              style={{
                padding: "8px 10px",
                borderRadius: "8px",
                border: "none",
                background: manualBookingMode === "catalog" ? "#0e3820" : "transparent",
                color: manualBookingMode === "catalog" ? "#ffffff" : "#475569",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Catalog Trip
            </button>
            <button
              type="button"
              onClick={() => {
                setManualBookingMode("private");
                setManualConfirmed(true);
                setManualPickupOptions([]);
                setManualPickupId("");
              }}
              style={{
                padding: "8px 10px",
                borderRadius: "8px",
                border: "none",
                background: manualBookingMode === "private" ? "#0e3820" : "transparent",
                color: manualBookingMode === "private" ? "#ffffff" : "#475569",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Private Trip (Custom)
            </button>
          </div>

          {manualBookingMode === "private" && (
            <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#f0fdf4", border: "1px solid #bbf7d0", fontSize: "12px", color: "#14532d", lineHeight: 1.45 }}>
              Private trips stay hidden from the public website, use direct Scanner / UPI / Bank / Cash payments &amp; direct refunds (no Razorpay), and still support invoices, email/WhatsApp, group link &amp; captain assignment.
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
              Customer Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Kushal Gowda"
              value={manualCustomerName}
              onChange={(e) => setManualCustomerName(e.target.value)}
              className="admin-search-input"
              style={{ background: "#ffffff" }}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                Phone Number *
              </label>
              <input
                type="tel"
                required
                placeholder="e.g. 9876543210"
                value={manualCustomerPhone}
                onChange={(e) => setManualCustomerPhone(e.target.value)}
                className="admin-search-input"
                style={{ background: "#ffffff" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="e.g. kushal@example.com"
                value={manualCustomerEmail}
                onChange={(e) => setManualCustomerEmail(e.target.value)}
                className="admin-search-input"
                style={{ background: "#ffffff" }}
              />
            </div>
          </div>

          <div
            style={{
              padding: "12px 14px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
            }}
          >
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "6px" }}>
              WhatsApp Notifications
            </div>
            <label
              htmlFor="admin-manual-whatsapp-optin"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                fontSize: "12.5px",
                color: "#334155",
                lineHeight: 1.45,
                cursor: "pointer",
              }}
            >
              <input
                id="admin-manual-whatsapp-optin"
                type="checkbox"
                checked={manualWhatsappOptIn}
                onChange={(e) => setManualWhatsappOptIn(e.target.checked)}
                style={{
                  marginTop: "2px",
                  width: "16px",
                  height: "16px",
                  accentColor: "#166534",
                  flexShrink: 0,
                  cursor: "pointer",
                }}
              />
              <span>
                I confirm that the customer has agreed to receive booking confirmations, invoices and trip updates from Traviska via WhatsApp.
              </span>
            </label>
          </div>

          {manualBookingMode === "catalog" ? (
            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                Select Trip & Departure Date *
              </label>
              <select
                required
                value={manualSlotId}
                onChange={(e) => setManualSlotId(e.target.value)}
                className="bookings-filter-select"
                style={{ width: "100%", padding: "10px" }}
              >
                <option value="">-- Select Departure Slot --</option>
                {allAvailableDepartureSlots.map(({ tripTitle, slot }) => {
                  const remaining = Math.max(0, slot.totalSlots - slot.bookedSlots);
                  return (
                    <option key={slot._id} value={slot._id} disabled={remaining <= 0}>
                      {tripTitle} — {slot.formattedDate} ({remaining} seats remaining)
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                  Private Trip Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Coorg Private Corporate Batch"
                  value={privateTripTitle}
                  onChange={(e) => setPrivateTripTitle(e.target.value)}
                  className="admin-search-input"
                  style={{ background: "#ffffff" }}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Destination / Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Coorg, Karnataka"
                    value={privateLocation}
                    onChange={(e) => setPrivateLocation(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Duration
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2D / 1N"
                    value={privateDuration}
                    onChange={(e) => setPrivateDuration(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Departure Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={privateDepartureDate}
                    onChange={(e) => setPrivateDepartureDate(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Total Package Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 45000"
                    value={privateTotalAmount}
                    onChange={(e) => setPrivateTotalAmount(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Assign Captain (Optional)
                  </label>
                  <select
                    value={privateCaptainId}
                    onChange={(e) => setPrivateCaptainId(e.target.value)}
                    className="bookings-filter-select"
                    style={{ width: "100%", padding: "9px" }}
                  >
                    <option value="">-- Assign Later in Operations --</option>
                    {availableCaptains.map((cap) => (
                      <option key={cap._id} value={cap._id}>
                        {cap.name} {cap.phone ? `(${cap.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    WhatsApp Group Link (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://chat.whatsapp.com/..."
                    value={privateWhatsappGroupLink}
                    onChange={(e) => setPrivateWhatsappGroupLink(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
              Number of Travellers *
            </label>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
              <button
                type="button"
                onClick={() => setManualTravellersCount((c) => Math.max(1, c - 1))}
                className="admin-btn admin-btn-secondary"
                style={{ padding: "6px 12px" }}
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={30}
                value={manualTravellersCount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setManualTravellersCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className="admin-search-input"
                style={{
                  width: "84px",
                  padding: "8px 10px",
                  textAlign: "center",
                  background: "#ffffff",
                  color: "#0f172a",
                  fontWeight: 700,
                }}
              />
              <button
                type="button"
                onClick={() => setManualTravellersCount((c) => Math.min(30, c + 1))}
                className="admin-btn admin-btn-secondary"
                style={{ padding: "6px 12px" }}
              >
                +
              </button>
              <span style={{ fontSize: "12px", color: "#64748b" }}>
                {manualTravellersCount === 1 ? "Solo traveller" : `Group of ${manualTravellersCount} members`}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "260px", overflowY: "auto", paddingRight: "2px" }}>
              {manualTravellerDetails.slice(0, manualTravellersCount).map((trav, idx) => (
                <div
                  key={idx}
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "10px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "#0e3820" }}>
                    Traveller {idx + 1} {idx === 0 ? "(Primary Contact)" : ""}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <input
                      type="text"
                      placeholder={idx === 0 ? manualCustomerName || "Full Name *" : "Full Name *"}
                      value={idx === 0 && !trav.name ? manualCustomerName : trav.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setManualTravellerDetails((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                        );
                      }}
                      className="admin-search-input"
                      style={{ background: "#ffffff" }}
                    />
                    <input
                      type="text"
                      placeholder={idx === 0 ? manualCustomerPhone || "Phone (Optional)" : "Phone (Optional)"}
                      value={idx === 0 && !trav.phone ? manualCustomerPhone : trav.phone}
                      onChange={(e) => {
                        const val = e.target.value;
                        setManualTravellerDetails((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, phone: val } : item))
                        );
                      }}
                      className="admin-search-input"
                      style={{ background: "#ffffff" }}
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <select
                      value={trav.gender}
                      onChange={(e) => {
                        const val = e.target.value as "Male" | "Female" | "Other";
                        setManualTravellerDetails((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, gender: val } : item))
                        );
                      }}
                      className="bookings-filter-select"
                      style={{ width: "100%" }}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={100}
                      placeholder="Age *"
                      value={trav.age}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => {
                        const val = e.target.value;
                        setManualTravellerDetails((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, age: val } : item))
                        );
                      }}
                      className="admin-search-input"
                      style={{ background: "#ffffff" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
              Pickup Location
            </label>
            {manualPickupOptions.length > 0 ? (
              <select
                value={manualPickupId}
                onChange={(e) => {
                  const chosen = manualPickupOptions.find((p) => p._id === e.target.value);
                  setManualPickupId(e.target.value);
                  if (chosen) {
                    const t = chosen.effectivePickupTime || chosen.pickupTime || "";
                    setManualPickup(t ? `${chosen.name} (${t})` : chosen.name);
                  }
                }}
                className="admin-search-input"
                style={{ background: "#ffffff", cursor: "pointer" }}
              >
                {manualPickupOptions.map((p) => {
                  const t = p.effectivePickupTime || p.pickupTime || "";
                  return (
                    <option key={p._id} value={p._id}>
                      {t ? `${p.name} — ${t}` : p.name}
                    </option>
                  );
                })}
              </select>
            ) : (
              <input
                type="text"
                placeholder="e.g. Majestic, Bengaluru – 10:00 PM"
                value={manualPickup}
                onChange={(e) => setManualPickup(e.target.value)}
                className="admin-search-input"
                style={{ background: "#ffffff" }}
              />
            )}
          </div>

          <div>
            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
              Payment Plan (No Date Restriction for Admin)
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
              <button
                type="button"
                onClick={() => setManualPaymentOption("full")}
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: manualPaymentOption === "full" ? "2px solid #0e3820" : "1px solid #cbd5e1",
                  background: manualPaymentOption === "full" ? "#f0fdf4" : "#fff",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                Full Payment (100%)
                <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569", marginTop: "2px" }}>
                  Full trip amount
                </div>
              </button>
              <button
                type="button"
                onClick={() => setManualPaymentOption("partial")}
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: manualPaymentOption === "partial" ? "2px solid #0e3820" : "1px solid #cbd5e1",
                  background: manualPaymentOption === "partial" ? "#fffbeb" : "#fff",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                Partial Payment
                <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569", marginTop: "2px" }}>
                  50% default or custom advance
                </div>
              </button>
            </div>
            {manualPaymentOption === "partial" && (
              <div style={{ marginBottom: "10px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#334155" }}>
                  Advance Amount (₹) — leave blank for 50%
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 2250 (optional, defaults to 50%)"
                  value={manualPartialAmount}
                  onChange={(e) => setManualPartialAmount(e.target.value)}
                  className="admin-search-input"
                  style={{ background: "#ffffff" }}
                />
              </div>
            )}
          </div>

          {manualBookingMode === "catalog" && (
            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Payment Collection Mode
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
                <button
                  type="button"
                  onClick={() => setManualConfirmed(false)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: !manualConfirmed ? "2px solid #0e3820" : "1px solid #cbd5e1",
                    background: !manualConfirmed ? "#f0fdf4" : "#fff",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  Send Payment Link / QR
                  <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569", marginTop: "2px" }}>
                    No reference needed now
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setManualConfirmed(true)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: manualConfirmed ? "2px solid #0e3820" : "1px solid #cbd5e1",
                    background: manualConfirmed ? "#f0fdf4" : "#fff",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  Already Paid Offline
                  <div style={{ fontSize: "11px", fontWeight: 400, color: "#475569", marginTop: "2px" }}>
                    Mark Paid &amp; Confirmed now
                  </div>
                </button>
              </div>
            </div>
          )}

          {(manualConfirmed || manualBookingMode === "private") && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                  Payment Method
                </label>
                <select
                  value={manualPaymentMethod}
                  onChange={(e) => setManualPaymentMethod(e.target.value as any)}
                  className="bookings-filter-select"
                  style={{ width: "100%" }}
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              {manualPaymentMethod !== "Cash" && (
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Payment Reference *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI Ref # / UTR"
                    value={manualPaymentRef}
                    onChange={(e) => setManualPaymentRef(e.target.value)}
                    className="admin-search-input"
                    style={{ background: "#ffffff" }}
                  />
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: "16px" }}>
            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ width: "100%", justifyContent: "center", padding: "12px" }}
              disabled={manualSubmitting}
            >
              {manualSubmitting ? "Creating Booking..." : "Create Booking"}
            </button>
          </div>
        </form>
      </Drawer>

      <Modal
        isOpen={Boolean(createdBookingSummary)}
        onClose={() => setCreatedBookingSummary(null)}
        title={createdBookingSummary?.isPrivate ? "Private Trip Booking Created" : "Booking Created"}
        maxWidth="440px"
      >
        {createdBookingSummary && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <CheckCircle size={24} color="#166534" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#14532d" }}>
                  Booking confirmed &amp; notifications triggered
                </div>
                {createdBookingSummary.tripTitle && (
                  <div style={{ fontSize: "12.5px", color: "#166534", marginTop: "2px" }}>
                    {createdBookingSummary.tripTitle}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "14px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "13px" }}>
              {createdBookingSummary.bookingCode && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "#64748b", fontWeight: 500 }}>Booking ID</span>
                  <span style={{ fontWeight: 700, color: "#0f172a" }}>{createdBookingSummary.bookingCode}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#64748b", fontWeight: 500 }}>Invoice</span>
                <span style={{ fontWeight: 700, color: "#0f172a" }}>{createdBookingSummary.invoiceNumber || "—"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#64748b", fontWeight: 500 }}>Email</span>
                <span style={{ fontWeight: 600, color: "#166534", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px", fontSize: "12px" }}>
                  {createdBookingSummary.emailStatus || "—"}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#64748b", fontWeight: 500 }}>WhatsApp</span>
                <span style={{ fontWeight: 600, color: "#166534", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px", fontSize: "12px" }}>
                  {createdBookingSummary.waStatus || "—"}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="admin-btn admin-btn-primary"
              style={{ width: "100%", justifyContent: "center", padding: "11px" }}
              onClick={() => setCreatedBookingSummary(null)}
            >
              Done
            </button>
          </div>
        )}
      </Modal>

      {/* ======================================================================
          MODAL: PAYMENT COLLECTION (PAYMENT LINK / DYNAMIC QR)
          ====================================================================== */}
      <Modal
        isOpen={Boolean(paymentCollectionBookingId)}
        onClose={() => setPaymentCollectionBookingId(null)}
        title="Payment Collection — Link & Dynamic QR"
        subtitle="Generate Razorpay Payment Link or Dynamic UPI QR using server-calculated booking balances"
      >
        {paymentCollectionBookingId && (
          <PaymentCollectionPanel
            bookingId={paymentCollectionBookingId}
            onUpdated={() => {
              fetchOverview();
              fetchBookingsList();
            }}
          />
        )}
      </Modal>

      {/* ======================================================================
          MODAL: CONFIGURE DEPARTURE WHATSAPP LINK & SEND
          ====================================================================== */}
      <Modal
        isOpen={Boolean(whatsAppModalBooking)}
        onClose={() => {
          setWhatsAppModalBooking(null);
          setWhatsAppInputLink("");
        }}
        title="Send WhatsApp Group Joining Link"
        subtitle={
          whatsAppModalBooking
            ? `Configure WhatsApp group link for ${whatsAppModalBooking.trip?.title} (${whatsAppModalBooking.date}) and send to ${whatsAppModalBooking.name}`
            : "Configure departure WhatsApp group link"
        }
      >
        <form onSubmit={handleSaveAndSendWhatsApp} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              borderRadius: "8px",
              padding: "12px 14px",
              fontSize: "12.5px",
              color: "#166534",
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>
              No WhatsApp group link is configured yet for this departure.
            </div>
            <div>
              Enter the invite link below. It will be saved for this departure slot (syncing with the Captain Portal) and immediately opened in WhatsApp to send to <strong>{whatsAppModalBooking?.name}</strong>.
            </div>
          </div>

          <div>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>
              <MessageCircle size={15} color="#16a34a" />
              <span>WhatsApp Group Invite Link *</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://chat.whatsapp.com/..."
              value={whatsAppInputLink}
              onChange={(e) => setWhatsAppInputLink(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                fontSize: "13px",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setWhatsAppModalBooking(null);
                setWhatsAppInputLink("");
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingWhatsAppLink || !whatsAppInputLink.trim()}
              className="admin-btn admin-btn-primary"
              style={{ background: "#16a34a", borderColor: "#16a34a", gap: "6px" }}
            >
              <MessageCircle size={14} />
              <span>{savingWhatsAppLink ? "Saving..." : "Save & Open WhatsApp"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* ======================================================================
          MODAL: BROADCAST WHATSAPP INVITE LINK BY DEPARTURE DATE
          ====================================================================== */}
      <Modal
        isOpen={isBroadcastModalOpen}
        onClose={() => {
          setIsBroadcastModalOpen(false);
          setIsBroadcastActive(false);
        }}
        title="Broadcast WhatsApp Group Link by Departure"
        subtitle={`Select a departure date, verify group invite link, and send to all booked customers.`}
        maxWidth="640px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Redesigned Forest-Green Trip Header Banner */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              background: "linear-gradient(135deg, #092312 0%, #144526 100%)",
              borderRadius: "14px",
              padding: "14px 16px",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
              <div
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "10px",
                  background: "rgba(168, 224, 99, 0.16)",
                  border: "1px solid rgba(168, 224, 99, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#a8e063",
                  flexShrink: 0,
                }}
              >
                <MessageCircle size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {selectedTrip?.title}
                </div>
                <div style={{ fontSize: "12px", color: "#a8e063", marginTop: "1px" }}>
                  {selectedTrip?.location} • {selectedTrip?.duration}
                </div>
              </div>
            </div>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: 700,
                background: broadcastLink.trim() ? "rgba(168, 224, 99, 0.2)" : "rgba(255, 255, 255, 0.12)",
                color: broadcastLink.trim() ? "#a8e063" : "#e2e8f0",
                border: broadcastLink.trim() ? "1px solid rgba(168, 224, 99, 0.4)" : "1px solid rgba(255, 255, 255, 0.2)",
                flexShrink: 0,
              }}
            >
              {broadcastLink.trim() ? "Link Ready" : "Needs Link"}
            </span>
          </div>

          {/* 1. SELECT DEPARTURE DATE */}
          <div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#334155",
                marginBottom: "6px",
              }}
            >
              <Calendar size={14} color="#166534" />
              <span>Departure Date &amp; Slot *</span>
            </label>
            <select
              value={broadcastSlotId}
              onChange={(e) => handleBroadcastSlotChange(e.target.value)}
              style={{
                width: "100%",
                padding: "10px 12px",
                border: "1.5px solid #cbd5e1",
                borderRadius: "10px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#0f172a",
                background: "#f8fafc",
                boxSizing: "border-box",
                cursor: "pointer",
              }}
            >
              {selectedTrip?.departures && selectedTrip.departures.length > 0 ? (
                selectedTrip.departures.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.formattedDate} — ({d.bookedSlots} / {d.totalSlots} seats booked)
                    {d.whatsappGroupLink ? " • Link Ready" : " • Needs Link"}
                  </option>
                ))
              ) : (
                <option value="">No departures scheduled</option>
              )}
            </select>
          </div>

          {/* 2. WHATSAPP GROUP INVITE LINK */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#334155",
              }}
            >
              <Share2 size={14} color="#15803d" />
              <span>WhatsApp Group Invite Link *</span>
            </label>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={broadcastLink}
                onChange={(e) => setBroadcastLink(e.target.value)}
                style={{
                  flex: 1,
                  padding: "9px 12px",
                  border: "1.5px solid #cbd5e1",
                  borderRadius: "10px",
                  fontSize: "13px",
                  color: "#0f172a",
                  background: "#ffffff",
                  boxSizing: "border-box",
                }}
              />
              <button
                type="button"
                onClick={handleSaveBroadcastLink}
                disabled={savingBroadcastLink || !broadcastLink.trim()}
                style={{
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: "1.5px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#0f172a",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: savingBroadcastLink || !broadcastLink.trim() ? "not-allowed" : "pointer",
                  opacity: savingBroadcastLink || !broadcastLink.trim() ? 0.55 : 1,
                }}
              >
                {savingBroadcastLink ? "Saving..." : "Save"}
              </button>
            </div>
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "10px",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                fontSize: "12px",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>Auto-notifies assigned captain via Meta template</span>
              <span style={{ fontWeight: 800 }}>✓</span>
            </div>
          </div>

          {/* 3. CUSTOMERS TO BE CONTACTED */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "6px" }}>
                <Users size={14} color="#166534" />
                <span>Booked Travellers for this Departure ({broadcastRecipients.length})</span>
              </div>
              {broadcastRecipients.length > 0 && (
                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={handleCopyAllNumbers}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#166534",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {numbersCopied ? <Check size={12} color="#15803d" /> : <Copy size={12} />}
                    <span>{numbersCopied ? "Numbers Copied!" : "Copy Numbers"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyBroadcastMessage}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#166534",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {messageCopied ? <Check size={12} color="#15803d" /> : <Copy size={12} />}
                    <span>{messageCopied ? "Message Copied!" : "Copy Message"}</span>
                  </button>
                </div>
              )}
            </div>

            {loadingBroadcastCustomers ? (
              <div style={{ padding: "20px", textAlign: "center", color: "#64748b", fontSize: "13px", background: "#f8fafc", borderRadius: "8px" }}>
                Loading departure customers...
              </div>
            ) : broadcastRecipients.length === 0 ? (
              <div style={{ padding: "24px 16px", textAlign: "center", color: "#64748b", fontSize: "13px", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #cbd5e1" }}>
                <div style={{ fontWeight: 600, color: "#334155", marginBottom: "2px" }}>No Booked Customers for this Departure</div>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>Select a departure date with active bookings above to send invites.</div>
              </div>
            ) : (
              <div style={{ maxHeight: "190px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px", background: "#ffffff" }}>
                {broadcastRecipients.map((r, idx) => {
                  const isSent = broadcastSentIds.includes(r.recipientId);
                  const isUpNext = isBroadcastActive && broadcastCurrentIndex === idx;

                  return (
                    <div
                      key={r.recipientId}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "9px 12px",
                        borderBottom: idx < broadcastRecipients.length - 1 ? "1px solid #f1f5f9" : "none",
                        background: isSent ? "#f0fdf4" : isUpNext ? "#fffbeb" : "#ffffff",
                      }}
                    >
                      <div className="bookings-header-actions" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <div
                          style={{
                            width: "30px",
                            height: "30px",
                            borderRadius: "50%",
                            background: isSent ? "#dcfce7" : "#e2e8f0",
                            color: isSent ? "#15803d" : "#475569",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "12px",
                            fontWeight: 700,
                          }}
                        >
                          {isSent ? "✓" : (r.name || "T").slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                            {r.name}
                            <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 400, marginLeft: "6px" }}>
                              ({r.booking.bookingCode}){!r.isLead ? " · Co-Traveller" : ""}
                            </span>
                          </div>
                          {editingRecipientId === r.recipientId ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px", flexWrap: "wrap" }}>
                              <input
                                type="tel"
                                value={editingRecipientPhone}
                                onChange={(e) => setEditingRecipientPhone(e.target.value)}
                                placeholder="10-digit mobile"
                                style={{
                                  width: "135px",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  border: "1px solid #166534",
                                  fontSize: "12px",
                                }}
                              />
                              <button
                                type="button"
                                disabled={savingRecipientPhone}
                                onClick={() => handleSaveRecipientPhone(r, Boolean(broadcastLink.trim()))}
                                style={{
                                  padding: "4px 9px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "#0e3820",
                                  color: "#ffffff",
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                {savingRecipientPhone ? "Saving..." : broadcastLink.trim() ? "Save & Send" : "Save"}
                              </button>
                              <button
                                type="button"
                                disabled={savingRecipientPhone}
                                onClick={() => {
                                  setEditingRecipientId(null);
                                  setEditingRecipientPhone("");
                                }}
                                style={{
                                  padding: "4px 7px",
                                  borderRadius: "6px",
                                  border: "1px solid #cbd5e1",
                                  background: "#ffffff",
                                  color: "#475569",
                                  fontSize: "11px",
                                  cursor: "pointer",
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", color: "#475569", marginTop: "1px" }}>
                              <span>{r.phone}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRecipientId(r.recipientId);
                                  setEditingRecipientPhone(r.phone);
                                }}
                                title="Edit phone number"
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: "2px 4px",
                                  cursor: "pointer",
                                  color: "#166534",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                  fontSize: "11px",
                                  fontWeight: 600,
                                }}
                              >
                                <Pencil size={11} /> Edit
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {isSent ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "11px",
                              fontWeight: 700,
                              color: "#15803d",
                              background: "#dcfce7",
                              padding: "3px 8px",
                              borderRadius: "12px",
                            }}
                          >
                            <Check size={11} /> Sent
                          </span>
                        ) : isUpNext ? (
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              color: "#b45309",
                              background: "#fef3c7",
                              padding: "3px 8px",
                              borderRadius: "12px",
                            }}
                          >
                            Up Next
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: "11px",
                              color: "#64748b",
                              background: "#f1f5f9",
                              padding: "3px 8px",
                              borderRadius: "12px",
                            }}
                          >
                            Ready
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (!broadcastLink.trim()) {
                              alert("Please enter WhatsApp group link first.");
                              return;
                            }
                            openWhatsAppChat({ ...r.booking, name: r.name, phone: r.phone }, broadcastLink.trim());
                            setBroadcastSentIds((prev) =>
                              prev.includes(r.recipientId) ? prev : [...prev, r.recipientId]
                            );
                          }}
                          title={`Send directly to ${r.name}`}
                          style={{
                            background: "none",
                            border: "1px solid #cbd5e1",
                            borderRadius: "6px",
                            padding: "4px 8px",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11.5px",
                            color: "#166534",
                          }}
                        >
                          <MessageCircle size={12} color="#25D366" />
                          <span>Send</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. BROADCAST PROGRESS / ACTIONS */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              marginTop: "4px",
              paddingTop: "12px",
              borderTop: "1px solid #e2e8f0",
            }}
          >
            {isBroadcastActive && broadcastRecipients.length > 1 && (
              <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>
                  <span>Broadcast Progress</span>
                  <span>
                    {broadcastSentIds.length} of {broadcastRecipients.length} Sent
                  </span>
                </div>
                <div style={{ width: "100%", height: "6px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${(broadcastSentIds.length / broadcastRecipients.length) * 100}%`,
                      height: "100%",
                      background: "#25D366",
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </div>
            )}

            {metaBroadcastSummary && (
              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  color: "#166534",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                {metaBroadcastSummary}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => {
                  setIsBroadcastModalOpen(false);
                  setIsBroadcastActive(false);
                  setMetaBroadcastSummary(null);
                }}
              >
                Close
              </button>

              {!isBroadcastActive && (
                <button
                  type="button"
                  onClick={handleMetaBroadcastAll}
                  disabled={metaBroadcasting || loadingBroadcastCustomers || broadcastRecipients.length === 0}
                  className="admin-btn admin-btn-primary"
                  style={{
                    background: broadcastRecipients.length > 0 ? "#0e3820" : "#94a3b8",
                    borderColor: broadcastRecipients.length > 0 ? "#0e3820" : "#94a3b8",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "10px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  <Send size={14} />
                  <span>{metaBroadcasting ? "Sending via Meta..." : "Send via Meta Cloud API"}</span>
                </button>
              )}

              {isBroadcastActive && broadcastCurrentIndex < broadcastRecipients.length ? (
                <button
                  type="button"
                  onClick={handleSendNextCustomer}
                  className="admin-btn admin-btn-primary"
                  style={{
                    background: "#16a34a",
                    borderColor: "#16a34a",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "9px 18px",
                    fontWeight: 700,
                  }}
                >
                  <Send size={15} />
                  <span>
                    Open Next Traveller ({broadcastCurrentIndex + 1}/{broadcastRecipients.length}:{" "}
                    {broadcastRecipients[broadcastCurrentIndex]?.name || ""})
                  </span>
                </button>
              ) : isBroadcastActive && broadcastCurrentIndex >= broadcastRecipients.length ? (
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "#15803d",
                    fontWeight: 700,
                    fontSize: "13px",
                    padding: "8px 14px",
                    background: "#dcfce7",
                    borderRadius: "8px",
                  }}
                >
                  <CheckCircle size={16} />
                  <span>All Travellers Opened in WhatsApp!</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartBroadcast}
                  disabled={loadingBroadcastCustomers || broadcastRecipients.length === 0}
                  className="admin-btn admin-btn-primary"
                  style={{
                    background: broadcastRecipients.length > 0 ? "#25D366" : "#94a3b8",
                    borderColor: broadcastRecipients.length > 0 ? "#25D366" : "#94a3b8",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 20px",
                    fontSize: "13.5px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    cursor: broadcastRecipients.length > 0 ? "pointer" : "not-allowed",
                    boxShadow: broadcastRecipients.length > 0 ? "0 2px 8px rgba(37, 211, 102, 0.35)" : "none",
                  }}
                >
                  <MessageCircle size={16} />
                  <span>
                    Send Invite to All Travellers ({broadcastRecipients.length})
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Bookings;
