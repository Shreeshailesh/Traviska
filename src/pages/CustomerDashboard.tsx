import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import axios from "axios";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../firebase";
import { API_BASE_URL } from "../api";
import { usePolicyModal } from "../context/PolicyModalContext";
import {
  User,
  Calendar,
  Check,
  AlertCircle,
  Compass,
  Edit2,
  Save,
  Loader2,
  ArrowRight,
  Mail,
  Phone,
  Luggage,
  Pencil,
  Mountain,
  CalendarCheck,
  UserCheck,
  Bell,
  Percent,
  ShieldCheck,
  X,
  CheckCircle2,
  Users,
  FileText,
  Download,
  XCircle,
  Clock,
  ExternalLink,
} from "lucide-react";
import bottomDrawingImg from "../assets/dashboard-bottom-drawing.jpg";
import { AVATAR_PRESETS } from "../assets/avatarPresets";
import { CustomerBookingActionsModal } from "../components/CustomerBookingActionsModal";
import { MagneticButton, ScrollReveal, TiltCard } from "../components/LuxuryMotion";
import "./CustomerDashboard.css";

type CustomerProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  isEmailVerified?: boolean;
  authProvider?: string;
  photoUrl?: string;
  isNewCustomer?: boolean;
};

type CustomerBooking = {
  _id: string;
  bookingCode?: string;
  trip?: {
    title?: string;
    location?: string;
    duration?: string;
    image?: string;
  };
  date?: string;
  travellers?: number;
  total?: number;
  paidAmount?: number;
  outstandingAmount?: number | null;
  bookingPaymentState?: string;
  status?: string;
  bookingState?: string;
  paymentStatus?: string;
  refundState?: string;
  refundAmount?: number;
  pickupLocation?: string;
  createdAt?: string;
};

function formatCustomerTripDate(raw?: string): string {
  if (!raw) return "Date TBA";
  const trimmed = String(raw).trim();
  if (!trimmed) return "Date TBA";
  // Strip raw JS Date string timezone noise or parse ISO/Date
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return trimmed.replace(/\s+\d{2}:\d{2}:\d{2}\s+GMT[+-]\d{4}.*$/i, "");
}

function formatRefundStatusLabel(refundState?: string): string {
  switch (refundState) {
    case "Pending Admin Approval":
      return "Refund Awaiting Admin Approval";
    case "Approved — Pending Initiation":
    case "Initiation In Progress":
      return "Refund Approved — Awaiting Initiation";
    case "Initiated":
      return "Refund Initiated";
    case "Processing":
      return "Refund Processing";
    case "Completed":
      return "Refund Completed";
    case "Failed — Requires Action":
    case "Failed / Requires Action":
    case "Reconciliation Required":
      return "Refund Requires Assistance";
    default:
      return refundState ? `Refund ${refundState}` : "";
  }
}

function classifyBookingTab(b: CustomerBooking): "upcoming" | "cancelled" | "completed" {
  const isCancelled =
    String(b.status || "").toLowerCase() === "cancelled" ||
    String(b.bookingState || "").toLowerCase() === "cancelled";
  if (isCancelled) return "cancelled";

  if (b.date) {
    const parsed = new Date(b.date);
    if (!Number.isNaN(parsed.getTime())) {
      const endOfTripDay = new Date(parsed);
      endOfTripDay.setHours(23, 59, 59, 999);
      if (endOfTripDay.getTime() < Date.now() && String(b.status || "").toLowerCase() === "confirmed") {
        return "completed";
      }
    }
  }
  return "upcoming";
}

export default function CustomerDashboard() {
  // Profile State
  const [profile, setProfile] = useState<CustomerProfile | null>(() => {
    const saved = localStorage.getItem("customer");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const storedAvatar = localStorage.getItem("customerAvatar");
        return { ...parsed, photoUrl: parsed.photoUrl || storedAvatar || "" };
      } catch {}
    }
    return null;
  });
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState<string>(() => {
    const saved = localStorage.getItem("customer");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.photoUrl) return parsed.photoUrl;
      } catch {}
    }
    return localStorage.getItem("customerAvatar") || "";
  });

  const [profileSaving, setProfileSaving] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Email verification state
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  // Auto-dismiss notification after 4 seconds
  useEffect(() => {
    if (!profileMessage) return;
    const timer = setTimeout(() => {
      setProfileMessage(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [profileMessage]);

  // Bookings State
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [bookingFilterTab, setBookingFilterTab] = useState<"all" | "upcoming" | "cancelled" | "completed">("all");
  const [customerInvoices, setCustomerInvoices] = useState<any[]>([]);
  const [invoicePreview, setInvoicePreview] = useState<{
    invoiceNumber: string;
    blobUrl?: string;
    htmlContent?: string;
  } | null>(null);
  const [invoiceBusyKey, setInvoiceBusyKey] = useState<string>("");
  const [bookingRequests, setBookingRequests] = useState<any[]>([]);
  const [activeActionModal, setActiveActionModal] = useState<{
    mode: "cancel" | "reschedule" | "decision";
    booking: any;
    proposal?: any;
  } | null>(null);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const { openPolicyModal } = usePolicyModal();

  const getCustomerToken = () => localStorage.getItem("customerToken");

  // Load Profile
  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      try {
        const token = getCustomerToken();
        if (!token) return;

        const res = await fetch(`${API_BASE_URL}/customer/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to load profile");

        if (!cancelled) {
          const cust = data.customer;
          const storedAvatar = localStorage.getItem("customerAvatar") || "";
          const activePhoto = cust.photoUrl || storedAvatar || "";
          setProfile((prev) => ({
            ...cust,
            photoUrl: activePhoto,
            isNewCustomer: prev?.isNewCustomer || cust.isNewCustomer,
          }));
          setProfileName(cust.name || "");
          setProfileEmail(cust.email || "");
          setProfilePhone(cust.phone || "");
          setSelectedAvatar(activePhoto);
        }
      } catch (err: any) {
        console.error("Profile load error:", err);
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const [payingBalanceId, setPayingBalanceId] = useState<string>("");

  const handlePayBalance = async (booking: any) => {
    const token = localStorage.getItem("customerToken");
    if (!token) {
      alert("Please sign in to complete your payment.");
      return;
    }
    setPayingBalanceId(booking._id);
    try {
      const linkRes = await axios.post(
        `${API_BASE_URL}/api/customer/bookings/${booking._id}/request-payment-link`,
        {
          requestType: "PaymentLink",
          previewMode: !import.meta.env.PROD,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const paymentUrl = linkRes.data?.paymentRequest?.paymentUrl;
      if (linkRes.data?.success && paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }
      throw new Error(linkRes.data?.message || "Could not generate payment link");
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || "Could not generate payment link.");
    } finally {
      setPayingBalanceId("");
    }
  };

  const fetchBookingsAndRequests = async () => {
    const token = getCustomerToken();
    if (!token) return;
    const [res, invRes, reqRes] = await Promise.all([
      axios.get(`${API_BASE_URL}/customer/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      axios
        .get(`${API_BASE_URL}/api/customer/invoices`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .catch(() => ({ data: { invoices: [] } })),
      axios
        .get(`${API_BASE_URL}/api/customer/booking-requests`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .catch(() => ({ data: { requests: [] } })),
    ]);
    setBookings(res.data.bookings || []);
    setCustomerInvoices(invRes.data?.invoices || []);
    setBookingRequests(reqRes.data?.requests || []);
  };

  // Load Bookings
  useEffect(() => {
    let cancelled = false;

    const loadBookings = async () => {
      try {
        await fetchBookingsAndRequests();
        if (!cancelled) {
          setBookingsError("");
        }
      } catch (err: any) {
        console.error("Bookings load error:", err);
        if (!cancelled) {
          setBookingsError(
            "Unable to load your bookings. Please check back shortly."
          );
        }
      } finally {
        if (!cancelled) setBookingsLoading(false);
      }
    };

    loadBookings();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenEditProfile = () => {
    const currentAvatar = profile?.photoUrl || localStorage.getItem("customerAvatar") || "";
    setSelectedAvatar(currentAvatar);
    setIsEditingProfile(true);
  };

  const handleSelectAvatar = (url: string) => {
    setSelectedAvatar(url);
    // Instant live update in state and Card 1
    setProfile((prev) => (prev ? { ...prev, photoUrl: url } : prev));
    if (url) {
      localStorage.setItem("customerAvatar", url);
    } else {
      localStorage.removeItem("customerAvatar");
    }
    const saved = localStorage.getItem("customer");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        localStorage.setItem("customer", JSON.stringify({ ...parsed, photoUrl: url }));
      } catch {}
    }
    window.dispatchEvent(new Event("traviska-avatar-updated"));
  };

  // Save Profile Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);

    const name = profileName.trim();
    const email = profileEmail.trim();
    const phone = profilePhone.trim();
    const photoUrl = selectedAvatar;

    if (!name) {
      setProfileMessage({ type: "error", text: "Name cannot be empty." });
      setProfileSaving(false);
      return;
    }

    try {
      const token = getCustomerToken();
      const res = await fetch(`${API_BASE_URL}/customer/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, email, phone, photoUrl }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update profile");

      const finalPhotoUrl = data.customer?.photoUrl || photoUrl;
      setProfile({
        ...data.customer,
        photoUrl: finalPhotoUrl,
      });
      if (finalPhotoUrl) {
        localStorage.setItem("customerAvatar", finalPhotoUrl);
      } else {
        localStorage.removeItem("customerAvatar");
      }
      setProfileMessage({
        type: "success",
        text: "Profile updated successfully!",
      });
      setIsEditingProfile(false);

      // Sync local storage
      const saved = localStorage.getItem("customer");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          localStorage.setItem(
            "customer",
            JSON.stringify({
              ...parsed,
              name: data.customer.name,
              email: data.customer.email,
              phone: data.customer.phone,
              photoUrl: finalPhotoUrl,
            })
          );
        } catch {}
      }
    } catch (err: any) {
      setProfileMessage({
        type: "error",
        text: err?.message || "Failed to save profile.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  // Resend Email Verification link
  const handleResendEmailVerification = async () => {
    if (!auth.currentUser) return;
    setResendingVerification(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationSent(true);
    } catch (err: any) {
      console.error("Verification resend error:", err);
    } finally {
      setResendingVerification(false);
    }
  };

  const isEmailVerified =
    profile?.isEmailVerified || auth.currentUser?.emailVerified;

  // Display Name logic
  const displayName =
    profile?.name && profile.name !== "Customer"
      ? profile.name
      : profile?.email
      ? profile.email.split("@")[0]
      : "Shaileshkatharki";

  // New vs Returning Traveller Greeting ("Welcome," for new users, "Welcome back," for returning users)
  const isNewUserGreeting = (() => {
    if (profile?.isNewCustomer) return true;
    try {
      if (sessionStorage.getItem("traviska:isNewUserSession") === "true") return true;
    } catch {}
    const fbMeta = auth.currentUser?.metadata;
    if (fbMeta?.creationTime && fbMeta?.lastSignInTime) {
      const createdMs = new Date(fbMeta.creationTime).getTime();
      const lastSignInMs = new Date(fbMeta.lastSignInTime).getTime();
      if (!Number.isNaN(createdMs) && !Number.isNaN(lastSignInMs)) {
        if (Math.abs(lastSignInMs - createdMs) < 15000 && bookings.length === 0) {
          return true;
        }
      }
    }
    return false;
  })();

  return (
    <div className="customer-dashboard-page">
      {/* ===========================
          HERO BANNER
          =========================== */}
      <section className="dashboard-hero">
        {/* Airplane flight path graphic */}
        <div className="dash-flight-path" aria-hidden="true">
          <svg viewBox="0 0 400 90" fill="none">
            <path
              d="M 10 70 Q 180 10 360 45"
              stroke="rgba(255, 255, 255, 0.45)"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <g transform="translate(360, 44) rotate(18)">
              <path
                d="M 0 -8 L 4 0 L 12 3 L 4 5 L 3 10 L 0 8 L -2 10 L -1 5 L -8 3 L 0 0 Z"
                fill="#ffffff"
              />
            </g>
          </svg>
        </div>

        <div className="dash-hero-container">
          {/* Header Tag */}
          <div className="dash-hero-tag lx-hero-stagger-1">
            <span className="dash-hero-tag-bar"></span>
            <span>TRAVELLER DASHBOARD</span>
          </div>

          {/* Heading */}
          <h1 className="dash-hero-title lx-hero-stagger-2">
            {isNewUserGreeting ? "Welcome," : "Welcome back,"}
            <br />
            <span className="dash-hero-name">
              {displayName}!
              <svg
                className="dash-name-brush"
                viewBox="0 0 240 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 10 C 60 4, 180 4, 236 12 C 180 7, 70 7, 8 14"
                  stroke="#a8e063"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="dash-hero-subtitle lx-hero-stagger-3">
            Manage your travels, bookings and profile in one place.
          </p>

          {/* CTAs */}
          <div className="dash-hero-actions lx-hero-stagger-4">
            <MagneticButton>
              <Link to="/trips" className="dash-btn-explore">
                <Compass size={18} />
                <span>Explore Trips</span>
                <ArrowRight size={16} />
              </Link>
            </MagneticButton>
            <MagneticButton>
              <a href="#my-bookings" className="dash-btn-bookings">
                <Calendar size={16} />
                <span>My Bookings</span>
              </a>
            </MagneticButton>
          </div>
        </div>

        {/* Wavy transition into main content */}
        <div className="dash-wave-divider" aria-hidden="true">
          <svg viewBox="0 0 1440 70" fill="none" preserveAspectRatio="none">
            <path
              d="M0 70 L0 25 Q 360 65 720 30 T 1440 35 L 1440 70 Z"
              fill="#faf7f0"
              opacity="0.55"
            />
            <path
              d="M0 70 L0 38 Q 420 75 880 25 T 1440 48 L 1440 70 Z"
              fill="#faf7f0"
            />
          </svg>
        </div>
      </section>

      {/* ===========================
          MAIN CONTENT CARDS
          =========================== */}
      <main className="dash-main-content">
        {/* Profile Alert */}
        {profileMessage && (
          <div className={`dash-alert ${profileMessage.type}`} role="alert">
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1, minWidth: 0 }}>
              {profileMessage.type === "success" ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
              )}
              <span>{profileMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setProfileMessage(null)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px",
                display: "flex",
                alignItems: "center",
                color: "inherit",
                opacity: 0.7,
              }}
              title="Dismiss"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="dash-grid">
          {/* =========================================================
              CARD 1: USER BADGE (LEFT)
              Deep forest green with topography, pass header, avatar & nested 16px ledger
             ========================================================= */}
          <TiltCard className="dash-card-user" maxTiltDeg={3.5}>
            <div className="dash-user-top-tag">
              <span className="dash-pass-code">PASS &bull; TVK</span>
              <span className="dash-status-dot-pill">
                <span className="dash-status-dot" />
                <span>Active</span>
              </span>
            </div>

            <div className="dash-user-center">
              {/* Avatar Container */}
              <div className="dash-avatar-container">
                {profile?.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={displayName}
                    className="dash-avatar-img"
                  />
                ) : (
                  <div className="dash-avatar-fallback">
                    <User size={34} color="#d4f8a6" />
                  </div>
                )}
                <button
                  type="button"
                  className="dash-avatar-edit-btn"
                  onClick={handleOpenEditProfile}
                  title="Change avatar & edit profile"
                  aria-label="Change avatar & edit profile"
                >
                  <Pencil size={13} />
                </button>
              </div>

              {/* Name */}
              <h3 className="dash-user-name">{displayName}</h3>

              {/* Role Badge */}
              <div className="dash-role-pill">
                <Compass size={13} color="#bbf2a3" />
                <span>Traveller</span>
              </div>
            </div>

            {/* Nested 16px Inner Ledger Box */}
            <div className="dash-user-ledger">
              <div className="dash-user-ledger-cell">
                <div className="dash-ledger-val">
                  {String(bookings.length).padStart(2, "0")}
                </div>
                <div className="dash-ledger-lbl">Expeditions</div>
              </div>
              <div className="dash-user-ledger-cell">
                <div className="dash-ledger-val">
                  {(() => {
                    const createdTime = auth.currentUser?.metadata?.creationTime;
                    if (createdTime) {
                      const yr = new Date(createdTime).getFullYear();
                      if (!Number.isNaN(yr)) return yr;
                    }
                    return new Date().getFullYear();
                  })()}
                </div>
                <div className="dash-ledger-lbl">Member</div>
              </div>
            </div>
          </TiltCard>

          {/* =========================================================
              CARD 2: MY PROFILE (CENTER)
              Contact info, verified email badge, and link phone in 16px nested wells
             ========================================================= */}
          <TiltCard className="dash-card-profile" maxTiltDeg={2.5}>
            <div className="dash-card-header">
              <div className="dash-card-header-left">
                <div className="dash-card-header-icon">
                  <User size={20} />
                </div>
                <div>
                  <h3 className="dash-card-title">My Profile</h3>
                  <p className="dash-card-subtitle">
                    Traveller Contact Information
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="dash-btn-edit-profile"
                onClick={handleOpenEditProfile}
              >
                <Edit2 size={13} />
                <span>Edit Profile</span>
              </button>
            </div>

            <div className="dash-profile-rows">
              {/* Full Name */}
              <div className="dash-profile-row">
                <div className="dash-row-left">
                  <div className="dash-row-icon">
                    <User size={16} />
                  </div>
                  <div className="dash-row-info">
                    <div className="dash-row-label">Full Name</div>
                    <div className="dash-row-value">{displayName}</div>
                  </div>
                </div>
                <span className="dash-primary-pill">Primary</span>
              </div>

              {/* Email Address */}
              <div className="dash-profile-row dash-profile-row-email">
                <div className="dash-row-left">
                  <div className="dash-row-icon">
                    <Mail size={16} />
                  </div>
                  <div className="dash-row-info">
                    <div className="dash-row-label-row">
                      <span className="dash-row-label">Email Address</span>
                      {isEmailVerified && (
                        <span className="dash-verified-badge dash-verified-badge-label">
                          <Check size={11} strokeWidth={3} />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>
                    <div className="dash-row-value dash-row-value-email">
                      {profile?.email || "shaileshkatharki@gmail.com"}
                    </div>
                  </div>
                </div>
                {!isEmailVerified && (
                  <button
                    type="button"
                    className="dash-btn-action-pill"
                    onClick={handleResendEmailVerification}
                    disabled={resendingVerification || verificationSent}
                  >
                    {verificationSent
                      ? "Link Sent!"
                      : resendingVerification
                      ? "Sending..."
                      : "Verify Now"}
                  </button>
                )}
              </div>

              {/* Phone Number */}
              <div className="dash-profile-row">
                <div className="dash-row-left">
                  <div className="dash-row-icon">
                    <Phone size={16} />
                  </div>
                  <div className="dash-row-info">
                    <div className="dash-row-label">Phone Number</div>
                    <div className="dash-row-value">
                      {profile?.phone || "Not linked"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="dash-btn-action-pill"
                  onClick={handleOpenEditProfile}
                >
                  {profile?.phone ? "Change" : "Link Now"}
                </button>
              </div>
            </div>
          </TiltCard>

          {/* =========================================================
              CARD 3: MY EXPEDITIONS & BOOKINGS (RIGHT)
              Scrollable bookings list keeping card height aligned
             ========================================================= */}
          <div id="my-bookings" className="dash-card-bookings">
            <div className="dash-card-header">
              <div className="dash-card-header-left">
                <div className="dash-card-header-icon">
                  <Luggage size={20} />
                </div>
                <div>
                  <h3 className="dash-card-title">My Expeditions &amp; Bookings</h3>
                  <p className="dash-card-subtitle">
                    Your trips, bookings and requests
                  </p>
                </div>
              </div>
            </div>

            {bookingsError && (
              <div className="dash-alert error" style={{ margin: "10px 14px" }}>
                <AlertCircle size={15} />
                <span>{bookingsError}</span>
              </div>
            )}

            {bookingsLoading ? (
              <div className="dash-empty-bookings">
                <Loader2 size={24} className="spin-animate" color="#166534" />
                <p style={{ marginTop: "10px", fontSize: "13px", color: "#647568" }}>
                  Loading your expeditions...
                </p>
              </div>
            ) : bookings.length === 0 ? (
              <div className="dash-empty-bookings">
                {/* =========================================================
                    EXACT CAMPING TENT & MOUNTAIN SCENE ILLUSTRATION
                    Layered peaks, 3 pines left, 3 pines right, glowing A-frame tent
                   ========================================================= */}
                <svg
                  viewBox="0 0 200 96"
                  fill="none"
                  className="dash-tent-scene"
                  aria-hidden="true"
                >
                  {/* Subtle Rising Sun Glow */}
                  <circle cx="152" cy="30" r="14" fill="#fde68a" opacity="0.7" />
                  <circle cx="152" cy="30" r="22" fill="#fef08a" opacity="0.3" />

                  {/* Distant Mountain Peak (Left) */}
                  <polygon points="18,84 62,32 108,84" fill="#a7d8ba" opacity="0.45" />

                  {/* Main Mountain Peak (Center-Back) */}
                  <polygon points="50,84 100,16 150,84" fill="#88c49e" opacity="0.65" />
                  {/* Mountain Snow Peak Tip */}
                  <polygon points="90,32 100,16 110,32 105,30 100,34 95,29" fill="#ffffff" opacity="0.85" />

                  {/* Distant Mountain Peak (Right) */}
                  <polygon points="112,84 154,34 194,84" fill="#9cd2b0" opacity="0.5" />

                  {/* Rolling Grassy Hill Mound */}
                  <ellipse cx="100" cy="85" rx="88" ry="14" fill="#cbe6ce" />

                  {/* --- 3 TIERED PINE TREES (LEFT) --- */}
                  {/* Tree 1 (Back, Tall) */}
                  <polygon points="34,84 41,52 48,84" fill="#144e23" />
                  <polygon points="36,68 41,52 46,68" fill="#1b5e2b" />
                  {/* Tree 2 (Middle) */}
                  <polygon points="46,84 53,44 60,84" fill="#0d3b19" />
                  <polygon points="48,64 53,44 58,64" fill="#165625" />
                  {/* Tree 3 (Front, Shorter) */}
                  <polygon points="58,84 64,56 70,84" fill="#1f7134" />
                  <polygon points="60,72 64,56 68,72" fill="#298a41" />

                  {/* --- 3 TIERED PINE TREES (RIGHT) --- */}
                  {/* Tree 4 (Front) */}
                  <polygon points="130,84 136,54 142,84" fill="#1f7134" />
                  <polygon points="132,70 136,54 140,70" fill="#298a41" />
                  {/* Tree 5 (Middle) */}
                  <polygon points="140,84 147,42 154,84" fill="#0d3b19" />
                  <polygon points="142,62 147,42 152,62" fill="#165625" />
                  {/* Tree 6 (Back, Tall) */}
                  <polygon points="152,84 159,50 166,84" fill="#144e23" />
                  <polygon points="154,66 159,50 164,66" fill="#1b5e2b" />

                  {/* --- CLASSIC A-FRAME CAMPING TENT (CENTER) --- */}
                  {/* Tent Shadow on Ground */}
                  <ellipse cx="100" cy="85" rx="28" ry="4" fill="#9bbd9e" opacity="0.6" />

                  {/* Tent Left Flap (Bright Warm Orange) */}
                  <polygon points="76,84 100,42 100,84" fill="#f97316" />
                  {/* Tent Right Flap (Rich Sunset Rust Orange) */}
                  <polygon points="100,42 124,84 100,84" fill="#ea580c" />
                  {/* Tent Side Wall / Roof Angle */}
                  <polygon points="100,42 124,84 114,84 94,42" fill="#c2410c" opacity="0.3" />

                  {/* Tent Front Triangular Opening (Luminous Warm Glow) */}
                  <polygon points="86,84 100,56 114,84" fill="#fef08a" />
                  {/* Tent Inner Dark Depth */}
                  <polygon points="94,84 100,66 106,84" fill="#78350f" opacity="0.75" />

                  {/* Front Crossed Tent Poles (Charcoal) */}
                  <line x1="82" y1="84" x2="103" y2="38" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="118" y1="84" x2="97" y2="38" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
                </svg>

                <h4 className="dash-empty-title">No bookings found</h4>
                <p className="dash-empty-desc">
                  You haven't reserved any trips with this account yet.
                </p>
                <Link to="/trips" className="dash-btn-browse">
                  <span>Browse All Trips</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            ) : (
              (() => {
                const counts = {
                  all: bookings.length,
                  upcoming: bookings.filter((x) => classifyBookingTab(x) === "upcoming").length,
                  cancelled: bookings.filter((x) => classifyBookingTab(x) === "cancelled").length,
                  completed: bookings.filter((x) => classifyBookingTab(x) === "completed").length,
                };
                const filteredBookings =
                  bookingFilterTab === "all"
                    ? bookings
                    : bookings.filter((x) => classifyBookingTab(x) === bookingFilterTab);

                return (
                  <>
                    <div className="dash-filter-strip" role="tablist" aria-label="Filter bookings">
                      {(
                        [
                          { id: "all", label: `All Trips (${counts.all})` },
                          { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
                          { id: "cancelled", label: `Cancelled (${counts.cancelled})` },
                          { id: "completed", label: `Completed (${counts.completed})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={bookingFilterTab === tab.id}
                          className={`dash-filter-pill ${bookingFilterTab === tab.id ? "active" : ""}`}
                          onClick={() => setBookingFilterTab(tab.id)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {filteredBookings.length === 0 ? (
                      <div className="dash-empty-bookings" style={{ padding: "24px 12px" }}>
                        <h4 className="dash-empty-title">No {bookingFilterTab} trips</h4>
                        <p className="dash-empty-desc">
                          No bookings match this filter right now.
                        </p>
                      </div>
                    ) : (
                      <div className="dash-bookings-list">
                        {filteredBookings.map((b) => {
                          const matchedInvoice = customerInvoices.find(
                            (inv) =>
                              (inv.bookingId && String(inv.bookingId) === String(b._id)) ||
                              (b.bookingCode && inv.bookingCode === b.bookingCode)
                          );

                          const fetchInvoiceBlobUrl = async (inline: boolean) => {
                            if (!matchedInvoice) return null;
                            const token = getCustomerToken();
                            const res = await axios.get(
                              `${API_BASE_URL}/api/customer/invoices/${matchedInvoice._id}/pdf`,
                              {
                                params: inline ? { disposition: "inline" } : undefined,
                                headers: { Authorization: `Bearer ${token}` },
                                responseType: "blob",
                              }
                            );
                            const blob = new Blob([res.data], { type: "application/pdf" });
                            if (!blob.size) throw new Error("Empty PDF");
                            return window.URL.createObjectURL(blob);
                          };

                          const handleDownloadCustomerInvoice = async () => {
                            if (!matchedInvoice) {
                              alert("Invoice is not available for this booking yet.");
                              return;
                            }
                            setInvoiceBusyKey(`dl:${b._id}`);
                            try {
                              const url = await fetchInvoiceBlobUrl(false);
                              if (!url) return;
                              const fileName = `${String(matchedInvoice.invoiceNumber || b.bookingCode || "invoice").replace(/\//g, "-")}.pdf`;
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = fileName;
                              a.rel = "noopener";
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              setTimeout(() => window.URL.revokeObjectURL(url), 60000);
                            } catch {
                              alert("Unable to download invoice right now. Please try again.");
                            } finally {
                              setInvoiceBusyKey("");
                            }
                          };

                          const handleViewCustomerInvoice = async () => {
                            if (!matchedInvoice) {
                              alert("Invoice is not available for this booking yet.");
                              return;
                            }
                            setInvoiceBusyKey(`view:${b._id}`);
                            try {
                              const url = await fetchInvoiceBlobUrl(true);
                              if (url) {
                                setInvoicePreview({
                                  invoiceNumber: matchedInvoice.invoiceNumber || b.bookingCode || "Invoice",
                                  blobUrl: url,
                                });
                                return;
                              }
                            } catch {
                              // Fall back to official HTML invoice view if PDF binary generation is unavailable
                            }

                            try {
                              const token = getCustomerToken();
                              const htmlRes = await axios.get(
                                `${API_BASE_URL}/api/customer/invoices/${matchedInvoice._id}/html`,
                                {
                                  headers: { Authorization: `Bearer ${token}` },
                                  responseType: "text",
                                }
                              );
                              if (typeof htmlRes.data === "string" && htmlRes.data.trim()) {
                                setInvoicePreview({
                                  invoiceNumber: matchedInvoice.invoiceNumber || b.bookingCode || "Invoice",
                                  htmlContent: htmlRes.data,
                                });
                                return;
                              }
                            } catch {
                              // Ignore and fall through to alert
                            } finally {
                              setInvoiceBusyKey("");
                            }
                            alert("Unable to load invoice preview right now.");
                          };

                          const activeProposal = bookingRequests.find(
                            (r) =>
                              String(r.bookingId) === String(b._id) &&
                              r.requestType === "CompanyRescheduleProposal" &&
                              r.status === "Awaiting Customer Response"
                          );

                          const isCancelled =
                            String(b.status || "").toLowerCase() === "cancelled" ||
                            String(b.bookingState || "").toLowerCase() === "cancelled";
                          const isConfirmed =
                            !isCancelled && String(b.status || "").toLowerCase() === "confirmed";
                          const isCompleted = classifyBookingTab(b) === "completed";
                          const showUpcomingActions = isConfirmed && !isCompleted;

                          const refundAmountNum = Number(b.refundAmount || 0);
                          const hasRefundNotice =
                            isCancelled &&
                            Boolean(b.refundState) &&
                            b.refundState !== "Not Applicable" &&
                            refundAmountNum > 0;
                          const refundLabel = formatRefundStatusLabel(b.refundState);

                          const amountDisplay = Number(b.paidAmount || b.total || 0);

                          return (
                            <div key={b._id} className="dash-booking-card">
                              <div className="dash-booking-card-top">
                                <div className="dash-booking-thumb-wrap">
                                  {b.trip?.image ? (
                                    <img
                                      src={b.trip.image}
                                      alt={b.trip.title || "Trip"}
                                      className="dash-booking-card-thumb"
                                    />
                                  ) : (
                                    <div className="dash-booking-thumb-fallback">
                                      <Mountain size={26} color="#0e3820" />
                                    </div>
                                  )}
                                </div>

                                <div className="dash-booking-card-info">
                                  <h5 className="dash-booking-card-title">
                                    {b.trip?.title || "Traviska Expedition"}
                                  </h5>
                                  <div className="dash-booking-specs-row">
                                    <div className="dash-booking-card-detail">
                                      <Calendar size={13} />
                                      <span>{formatCustomerTripDate(b.date)}</span>
                                    </div>
                                    <span className="dash-booking-spec-dot" aria-hidden="true">&bull;</span>
                                    <div className="dash-booking-card-detail">
                                      <Users size={13} />
                                      <span>
                                        {b.travellers || 1} {(b.travellers || 1) === 1 ? "Traveller" : "Travellers"}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="dash-booking-card-id">
                                    <span>Booking ID:</span>
                                    <strong>{b.bookingCode || String(b._id).slice(-6).toUpperCase()}</strong>
                                  </div>
                                </div>

                                <div className="dash-booking-card-right">
                                  <span
                                    className={`dash-status-badge ${
                                      isCancelled
                                        ? "cancelled"
                                        : isConfirmed
                                        ? "confirmed"
                                        : "pending"
                                    }`}
                                  >
                                    {isCancelled ? (
                                      <>
                                        <X size={11} />
                                        <span>Cancelled</span>
                                      </>
                                    ) : isConfirmed ? (
                                      <>
                                        <Check size={11} />
                                        <span>{b.bookingState && b.bookingState !== "Confirmed" ? b.bookingState : "Confirmed"}</span>
                                      </>
                                    ) : (
                                      <span>{b.bookingState || b.status || "Pending"}</span>
                                    )}
                                  </span>

                                  {!isCancelled ? (
                                    <div className="dash-booking-amount-block">
                                      <div className="dash-booking-amount-label">
                                        {b.paymentStatus === "Paid" ? "Amount Paid" : "Total Amount"}
                                      </div>
                                      <div className="dash-booking-amount-value">
                                        ₹{amountDisplay.toLocaleString("en-IN")}
                                      </div>
                                    </div>
                                  ) : hasRefundNotice ? (
                                    <div className="dash-booking-refund-box">
                                      <div className="dash-booking-refund-status">
                                        <Clock size={12} style={{ flexShrink: 0, marginTop: "2px" }} />
                                        <span>{refundLabel}</span>
                                      </div>
                                      <div className="dash-booking-refund-amt">
                                        Refund Amount: <strong>₹{refundAmountNum.toLocaleString("en-IN")}</strong>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="dash-booking-no-refund">
                                      No Refund Applicable (₹0)
                                    </div>
                                  )}
                                </div>
                              </div>

                              {activeProposal && (
                                <div className="dash-proposal-banner">
                                  <span>
                                    <strong>Action Required:</strong> Traviska proposed moving your departure to{" "}
                                    <strong>{formatCustomerTripDate(activeProposal.proposedDate)}</strong>.
                                  </span>
                                  <button
                                    type="button"
                                    className="dash-proposal-btn"
                                    onClick={() => setActiveActionModal({ mode: "decision", booking: b, proposal: activeProposal })}
                                  >
                                    Choose Accept / 100% Refund
                                  </button>
                                </div>
                              )}

                              {(b.bookingPaymentState === "Partially Paid" || Number(b.outstandingAmount || 0) > 0) && !isCancelled && (
                                <div className="dash-proposal-banner" style={{ background: "#fffbeb", borderColor: "#fde68a", color: "#92400e" }}>
                                  <span>
                                    <strong>Partially Paid:</strong> Paid ₹{Number(b.paidAmount || 0).toLocaleString("en-IN")} •{" "}
                                    <strong>Balance Due: ₹{Number(b.outstandingAmount || Math.max(0, Number(b.total || 0) - Number(b.paidAmount || 0))).toLocaleString("en-IN")}</strong>{" "}
                                    (Pay online now or to Captain before entering the bus)
                                  </span>
                                  <button
                                    type="button"
                                    className="dash-proposal-btn"
                                    disabled={payingBalanceId === b._id}
                                    onClick={() => handlePayBalance(b)}
                                  >
                                    {payingBalanceId === b._id
                                      ? "Generating Link..."
                                      : `Complete Payment (₹${Number(b.outstandingAmount || Math.max(0, Number(b.total || 0) - Number(b.paidAmount || 0))).toLocaleString("en-IN")})`}
                                  </button>
                                </div>
                              )}

                              {(showUpcomingActions || matchedInvoice || isCancelled) && (
                                <div className="dash-booking-actions-grid">
                                  <div className="dash-booking-actions-left">
                                    {showUpcomingActions && (
                                      <>
                                        <button
                                          type="button"
                                          className="dash-btn-outline-green"
                                          onClick={() => setActiveActionModal({ mode: "reschedule", booking: b })}
                                        >
                                          <Calendar size={13} />
                                          <span>Request Reschedule</span>
                                        </button>
                                        <button
                                          type="button"
                                          className="dash-btn-outline-red"
                                          onClick={() => setActiveActionModal({ mode: "cancel", booking: b })}
                                        >
                                          <XCircle size={13} />
                                          <span>Cancel Booking</span>
                                        </button>
                                      </>
                                    )}

                                    <button
                                      type="button"
                                      className="dash-btn-outline-green"
                                      title={`View Cancellation Policy (${(b as any).policyVersion || "2026-11-v2"})`}
                                      onClick={() =>
                                        openPolicyModal("cancellation", {
                                          policyVersion: (b as any).policyVersion || "2026-11-v2",
                                        })
                                      }
                                    >
                                      <ShieldCheck size={13} />
                                      <span>Policy</span>
                                    </button>
                                  </div>

                                  {matchedInvoice ? (
                                    <div className="dash-booking-actions-right">
                                      <button
                                        type="button"
                                        className="dash-btn-outline-neutral"
                                        disabled={invoiceBusyKey === `dl:${b._id}`}
                                        onClick={handleDownloadCustomerInvoice}
                                        title="Download Invoice PDF"
                                        aria-label="Download Invoice PDF"
                                      >
                                        <Download size={13} />
                                        <span>{invoiceBusyKey === `dl:${b._id}` ? "Saving..." : "Download"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="dash-btn-solid-green"
                                        disabled={invoiceBusyKey === `view:${b._id}`}
                                        onClick={handleViewCustomerInvoice}
                                      >
                                        <FileText size={13} />
                                        <span>{invoiceBusyKey === `view:${b._id}` ? "Opening..." : "View Invoice"}</span>
                                        <ArrowRight size={13} />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="dash-invoice-unavailable">
                                      Invoice not issued yet
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()
            )}
          </div>
        </div>
        {activeActionModal && getCustomerToken() && createPortal(
          <CustomerBookingActionsModal
            mode={activeActionModal.mode}
            booking={activeActionModal.booking}
            proposal={activeActionModal.proposal}
            token={getCustomerToken()!}
            onClose={() => setActiveActionModal(null)}
            onSuccess={() => {
              setActiveActionModal(null);
              fetchBookingsAndRequests();
            }}
          />,
          document.body
        )}

        {invoicePreview && createPortal(
          <div
            className="dash-invoice-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Invoice ${invoicePreview.invoiceNumber}`}
            onClick={() => {
              if (invoicePreview.blobUrl) window.URL.revokeObjectURL(invoicePreview.blobUrl);
              setInvoicePreview(null);
            }}
          >
            <div className="dash-invoice-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="dash-invoice-modal-header">
                <div>
                  <div className="dash-invoice-modal-title">Invoice {invoicePreview.invoiceNumber}</div>
                  <div className="dash-invoice-modal-sub">Official Traviska Tax / Booking Invoice</div>
                </div>
                <div className="dash-invoice-modal-actions">
                  {invoicePreview.blobUrl && (
                    <>
                      <a
                        href={invoicePreview.blobUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="dash-btn-outline-neutral"
                        style={{ textDecoration: "none", padding: "6px 10px" }}
                      >
                        <ExternalLink size={13} />
                        <span>Open Tab</span>
                      </a>
                      <a
                        href={invoicePreview.blobUrl}
                        download={`${invoicePreview.invoiceNumber.replace(/\//g, "-")}.pdf`}
                        className="dash-btn-solid-green"
                        style={{ textDecoration: "none", padding: "6px 10px" }}
                      >
                        <Download size={13} />
                        <span>Download</span>
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    className="dash-invoice-modal-close"
                    onClick={() => {
                      if (invoicePreview.blobUrl) window.URL.revokeObjectURL(invoicePreview.blobUrl);
                      setInvoicePreview(null);
                    }}
                    aria-label="Close invoice preview"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              {invoicePreview.blobUrl ? (
                <iframe
                  src={invoicePreview.blobUrl}
                  title={`Invoice ${invoicePreview.invoiceNumber}`}
                  className="dash-invoice-modal-frame"
                />
              ) : (
                <iframe
                  srcDoc={invoicePreview.htmlContent || ""}
                  title={`Invoice ${invoicePreview.invoiceNumber}`}
                  className="dash-invoice-modal-frame"
                />
              )}
            </div>
          </div>,
          document.body
        )}

        {/* =========================================================
            FEATURE HIGHLIGHTS RIBBON BAR
            Exact pill shape, 5 features, dividers, and right map pin
           ========================================================= */}
        <ScrollReveal delayMs={100}>
        <section className="dash-ribbon" aria-label="Dashboard Features">
          {/* 1. Discover */}
          <div className="dash-ribbon-item">
            <Mountain size={22} className="dash-ribbon-icon" />
            <div className="dash-ribbon-text">
              <span className="dash-ribbon-label-top">Discover</span>
              <span className="dash-ribbon-label-bottom">Curated Trips</span>
            </div>
          </div>

          <div className="dash-ribbon-divider" aria-hidden="true" />

          {/* 2. Manage */}
          <div className="dash-ribbon-item">
            <CalendarCheck size={22} className="dash-ribbon-icon" />
            <div className="dash-ribbon-text">
              <span className="dash-ribbon-label-top">Manage</span>
              <span className="dash-ribbon-label-bottom">Your Bookings</span>
            </div>
          </div>

          <div className="dash-ribbon-divider" aria-hidden="true" />

          {/* 3. Update */}
          <div className="dash-ribbon-item">
            <UserCheck size={22} className="dash-ribbon-icon" />
            <div className="dash-ribbon-text">
              <span className="dash-ribbon-label-top">Update</span>
              <span className="dash-ribbon-label-bottom">Your Profile</span>
            </div>
          </div>

          <div className="dash-ribbon-divider" aria-hidden="true" />

          {/* 4. Get */}
          <div className="dash-ribbon-item">
            <Bell size={22} className="dash-ribbon-icon" />
            <div className="dash-ribbon-text">
              <span className="dash-ribbon-label-top">Get</span>
              <span className="dash-ribbon-label-bottom">Trip Updates</span>
            </div>
          </div>

          <div className="dash-ribbon-divider" aria-hidden="true" />

          {/* 5. Exclusive */}
          <div className="dash-ribbon-item">
            <Percent size={22} className="dash-ribbon-icon" />
            <div className="dash-ribbon-text">
              <span className="dash-ribbon-label-top">Exclusive</span>
              <span className="dash-ribbon-label-bottom">Traveller Offers</span>
            </div>
          </div>

          {/* Far Right Green Destination Pin */}
          <svg
            className="dash-ribbon-pin"
            width="22"
            height="26"
            viewBox="0 0 24 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M12 0 C5.37 0 0 5.37 0 12 C0 19.5 10.5 27.2 11.2 27.7 C11.6 28 12.4 28 12.8 27.7 C13.5 27.2 24 19.5 24 12 C24 5.37 18.63 0 12 0 Z"
              fill="#166534"
            />
            <circle cx="12" cy="11" r="4.5" fill="#ffffff" />
          </svg>
        </section>
        </ScrollReveal>
      </main>

      {/* =========================================================
          BOTTOM LANDSCAPE DRAWING (EDGE-TO-EDGE)
          Exact user-provided drawing extending 100% full width
         ========================================================= */}
      <div className="dash-bottom-decor-edge-to-edge" aria-hidden="true">
        <img
          src={bottomDrawingImg}
          alt=""
          className="dash-bottom-decor-img"
        />
      </div>

      {/* ===========================
          EDIT PROFILE MODAL
          =========================== */}
      {isEditingProfile && (
        <div
          className="dash-modal-backdrop"
          onClick={() => setIsEditingProfile(false)}
        >
          <div className="dash-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="dash-modal-close"
              onClick={() => setIsEditingProfile(false)}
              aria-label="Close edit profile modal"
            >
              <X size={18} />
            </button>

            <h3
              style={{
                fontSize: "18px",
                fontWeight: 800,
                color: "#162d1c",
                margin: "0 0 4px",
              }}
            >
              Edit Traveller Profile
            </h3>
            <p
              style={{
                fontSize: "13px",
                color: "#647568",
                margin: "0 0 20px",
              }}
            >
              Update your contact details to receive departure &amp; booking
              updates.
            </p>

            <form onSubmit={handleSaveProfile}>
              {/* CHOOSE AVATAR */}
              <div className="dash-form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <label className="dash-form-label" style={{ margin: 0 }}>
                    Choose Avatar
                  </label>
                  {selectedAvatar && (
                    <button
                      type="button"
                      className="dash-btn-clear-avatar"
                      onClick={() => handleSelectAvatar("")}
                    >
                      Reset to default
                    </button>
                  )}
                </div>

                {/* LIVE PREVIEW OF SELECTED AVATAR */}
                <div className="dash-modal-avatar-preview-box">
                  <div className="dash-modal-preview-circle">
                    {selectedAvatar ? (
                      <img src={selectedAvatar} alt="Selected Avatar" className="dash-avatar-img" />
                    ) : (
                      <div className="dash-avatar-fallback">
                        <User size={28} color="#d4f8a6" />
                      </div>
                    )}
                  </div>
                  <div className="dash-modal-preview-text">
                    <span className="dash-modal-preview-title">
                      {AVATAR_PRESETS.find((a) => a.url === selectedAvatar)?.name || "Default Silhouette"}
                    </span>
                    <span className="dash-modal-preview-sub">
                      Selected Avatar (Live Preview)
                    </span>
                  </div>
                </div>

                <div className="dash-avatar-picker-grid">
                  {AVATAR_PRESETS.map((av) => {
                    const isSelected = selectedAvatar === av.url;
                    return (
                      <button
                        type="button"
                        key={av.id}
                        className={`dash-avatar-option-btn ${isSelected ? "selected" : ""}`}
                        onClick={() => handleSelectAvatar(av.url)}
                        title={av.name}
                        aria-label={`Select ${av.name} avatar`}
                      >
                        <img
                          src={av.url}
                          alt={av.name}
                          className="dash-avatar-option-img"
                        />
                        {isSelected && (
                          <span className="dash-avatar-check-badge">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label" htmlFor="edit-name">
                  Full Name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  className="dash-input"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g. Shailesh Katharki"
                  required
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label" htmlFor="edit-email">
                  Email Address
                </label>
                <input
                  id="edit-email"
                  type="email"
                  className="dash-input"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  placeholder="e.g. traveller@example.com"
                  required
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label" htmlFor="edit-phone">
                  Phone Number
                </label>
                <input
                  id="edit-phone"
                  type="tel"
                  className="dash-input"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+91 9876543210"
                />
              </div>

              <div className="dash-modal-actions">
                <button
                  type="button"
                  className="dash-btn-cancel"
                  onClick={() => setIsEditingProfile(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="dash-btn-save"
                  disabled={profileSaving}
                >
                  {profileSaving ? (
                    <>
                      <Loader2 size={16} className="spin-animate" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
