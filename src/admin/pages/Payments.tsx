import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  QrCode,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { API_BASE_URL } from "../../api";
import { Modal } from "../ui/Modal";
import "./Payments.css";

interface PaymentRequestRow {
  _id: string;
  requestCode: string;
  bookingId: string;
  bookingCode: string;
  tripTitle: string;
  customerSnapshot?: { name?: string; email?: string; phone?: string };
  provider: string;
  requestType: "PaymentLink" | "DynamicQR";
  requestedAmountPaise: number;
  paidAmountRupees: number;
  outstandingAmountRupees: number;
  totalAmountRupees: number;
  bookingPaymentState: string;
  requestStatus: "Pending" | "Expired" | "Cancelled";
  transactionStatus: "Pending" | "Processing" | "Succeeded" | "Failed" | "Reconciliation Required";
  providerPaymentId?: string;
  providerRequestId?: string;
  providerOrderId?: string;
  bankUtr?: string;
  paymentMethod?: string;
  receivedAmountPaise?: number;
  paidAt?: string;
  gatewayVerified?: boolean;
  settlementStatus?: string;
  settlementReference?: string;
  paymentAttempts?: Array<{
    eventId?: string;
    providerPaymentId?: string;
    bankUtr?: string;
    paymentMethod?: string;
    amountPaise?: number;
    status?: string;
    verified?: boolean;
    settlementStatus?: string;
    settlementReference?: string;
    occurredAt?: string;
  }>;
  auditHistory?: Array<{ action: string; actor: string; note: string; at: string }>;
  regeneratedFromRequestId?: string | null;
  paymentUrl?: string;
  qrData?: string;
  isPreviewMode?: boolean;
  createdAt: string;
  expiresAt: string;
  notificationSummary?: {
    emailStatus?: string;
    emailLastError?: string;
    whatsappStatus?: string;
    whatsappLastError?: string;
  };
}

export default function PaymentsPage() {
  const [requests, setRequests] = useState<PaymentRequestRow[]>([]);
  const [previewAllowed, setPreviewAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [reqFilter, setReqFilter] = useState("All");
  const [txFilter, setTxFilter] = useState("All");
  const [copiedId, setCopiedId] = useState("");
  const [qrRow, setQrRow] = useState<PaymentRequestRow | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [busyId, setBusyId] = useState("");
  const [partialBookings, setPartialBookings] = useState<any[]>([]);
  const [paymentIssues, setPaymentIssues] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<"payments" | "issues">("payments");
  const [issueFilter, setIssueFilter] = useState<
    "NeedsReview" | "Captured" | "Completed" | "Cancelled" | "Timeout" | "Failed" | "Refunded"
  >("NeedsReview");
  const [sessionSeenIds, setSessionSeenIds] = useState<string[]>([]);

  const unreadNeedsActionCount = useMemo(
    () => paymentIssues.filter((i: any) => i.status === "NeedsReview").length,
    [paymentIssues]
  );

  // When user enters Checkout Issues -> Needs Action:
  // 1. Keep all Needs Action items visible during this visit (`sessionSeenIds`)
  // 2. Automatically mark them seen in DB and move them to their respective sections,
  //    clearing the red Needs Action badge immediately.
  useEffect(() => {
    if (activeSection !== "issues" || issueFilter !== "NeedsReview") {
      setSessionSeenIds([]);
      return;
    }

    const unseenItems = paymentIssues.filter((i: any) => i.status === "NeedsReview");
    if (unseenItems.length === 0) return;

    const ids = unseenItems.map((i: any) => String(i._id));
    setSessionSeenIds((prev) => Array.from(new Set([...prev, ...ids])));

    const token = localStorage.getItem("token");
    axios
      .post(
        `${API_BASE_URL}/api/admin/payment-issues/mark-failed-viewed`,
        {},
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      .then(() => {
        setPaymentIssues((prev) =>
          prev.map((i: any) => {
            if (!ids.includes(String(i._id))) return i;
            const txt = String(i?.reason || "").toLowerCase();
            const rzp = String(i?.details?.razorpayStatus || "").toLowerCase();
            const cat =
              i.category ||
              (rzp === "refunded"
                ? "Refunded"
                : rzp === "captured" || rzp === "created" || rzp === "authorized" || /captured/.test(txt)
                  ? "Captured"
                  : /time|timeout|expired|in time/.test(txt)
                    ? "Timeout"
                    : /cancel/.test(txt)
                      ? "Cancelled"
                      : "Failed");
            return { ...i, category: cat, status: cat, isSeen: true };
          })
        );
      })
      .catch(() => {});
  }, [activeSection, issueFilter, paymentIssues]);
  const [collectModalBooking, setCollectModalBooking] = useState<any | null>(null);
  const [collectMode, setCollectMode] = useState<"Cash" | "UPI">("Cash");
  const [collectNote, setCollectNote] = useState("");

  const openDetails = async (row: PaymentRequestRow) => {
    setBusyId(row._id);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/api/admin/payment-requests/${row._id}/details`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDetailData(res.data);
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to load payment details");
    } finally {
      setBusyId("");
    }
  };

  const fetchRequests = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE_URL}/api/admin/payment-requests`, {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          search: search.trim() || undefined,
          requestStatus: reqFilter !== "All" ? reqFilter : undefined,
          transactionStatus: txFilter !== "All" ? txFilter : undefined,
        },
      });
      setRequests(res.data.requests || []);
      setPreviewAllowed(Boolean(res.data.previewAllowed));
      try {
        const [partialRes, issuesRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/admin/bookings/partially-paid`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${API_BASE_URL}/api/admin/payment-issues`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (partialRes.data?.success) {
          setPartialBookings(partialRes.data.bookings || []);
        }
        if (issuesRes.data?.success) {
          setPaymentIssues(issuesRes.data.issues || []);
        }
      } catch {}
    } catch (err) {
      console.error("Failed to fetch payment requests:", err);
    } finally {
      setLoading(false);
    }
  }, [search, reqFilter, txFilter]);

  useEffect(() => {
    fetchRequests();
    const timer = setInterval(fetchRequests, 15000);
    return () => clearInterval(timer);
  }, [fetchRequests]);

  const handleSendPartialLink = async (booking: any) => {
    const due =
      booking.outstandingAmount != null
        ? Number(booking.outstandingAmount)
        : Math.max(0, Number(booking.total || 0) - Number(booking.paidAmount || 0));
    if (due <= 0) return;
    setBusyId(booking._id);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/bookings/${booking._id}/payment-requests`,
        {
          requestType: "PaymentLink",
          amountRupees: due,
          sendEmail: true,
          sendWhatsApp: true,
          previewMode: previewAllowed,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.success) {
        await fetchRequests();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to send balance payment link");
    } finally {
      setBusyId("");
    }
  };

  const handleAdminCollectBalance = async () => {
    if (!collectModalBooking) return;
    setBusyId(collectModalBooking._id);
    try {
      const token = localStorage.getItem("token");
      const due =
        collectModalBooking.outstandingAmount != null
          ? Number(collectModalBooking.outstandingAmount)
          : Math.max(0, Number(collectModalBooking.total || 0) - Number(collectModalBooking.paidAmount || 0));
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/bookings/${collectModalBooking._id}/collect-balance`,
        {
          amount: due,
          collectionMode: collectMode,
          note: collectNote.trim() || "Collected by Admin",
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.success) {
        setCollectModalBooking(null);
        setCollectNote("");
        await fetchRequests();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to collect balance");
    } finally {
      setBusyId("");
    }
  };

  const handleAction = async (row: PaymentRequestRow, action: "resend" | "regenerate" | "expire" | "reconcile") => {
    setBusyId(row._id);
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API_BASE_URL}/api/admin/payment-requests/${row._id}/${action}`,
        action === "regenerate" ? { previewMode: row.isPreviewMode && previewAllowed } : {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || `Failed to ${action}`);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="pay-page">
      <div className="pay-header">
        <div>
          <h1 className="pay-title">
            <CreditCard size={22} color="#0e3820" />
            <span>Payment Collection &amp; Links</span>
          </h1>
          <p className="pay-subtitle">
            Track Razorpay Payment Links, Dynamic UPI QRs, partial/full balances, and notification delivery.
          </p>
        </div>
        <button type="button" className="admin-btn admin-btn-secondary pay-refresh-btn" onClick={fetchRequests}>
          <RefreshCw size={14} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Section Switcher: Payments & Links vs Separate Checkout Issues */}
      <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "4px", borderRadius: "10px", gap: "4px", marginBottom: "16px", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => {
            setSessionSeenIds([]);
            setActiveSection("payments");
          }}
          style={{
            padding: "7px 14px",
            borderRadius: "8px",
            border: "none",
            background: activeSection === "payments" ? "#0e3820" : "transparent",
            color: activeSection === "payments" ? "#ffffff" : "#475569",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Payments &amp; Links ({requests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSection("issues")}
          style={{
            padding: "7px 14px",
            borderRadius: "8px",
            border: "none",
            background: activeSection === "issues" ? "#0e3820" : "transparent",
            color: activeSection === "issues" ? "#ffffff" : "#475569",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <span>Checkout Issues</span>
          {unreadNeedsActionCount > 0 && (
            <span style={{ background: "#dc2626", color: "#fff", borderRadius: "999px", padding: "1px 7px", fontSize: "11px" }}>
              {unreadNeedsActionCount} Needs Action
            </span>
          )}
        </button>
      </div>

      {/* Partially Paid Customers (Balance Due) */}
      {activeSection === "payments" && partialBookings.length > 0 && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #fde68a",
            borderRadius: "14px",
            padding: "14px 16px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#92400e" }}>
                Partially Paid Customers ({partialBookings.length})
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#b45309" }}>
                Send a balance payment link or mark cash/UPI balance collected directly.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {partialBookings.map((b: any) => {
              const due =
                b.outstandingAmount != null
                  ? Number(b.outstandingAmount)
                  : Math.max(0, Number(b.total || 0) - Number(b.paidAmount || 0));
              return (
                <div
                  key={b._id}
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    borderRadius: "10px",
                    padding: "10px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#0f172a" }}>
                      {b.name} <span style={{ fontSize: "12px", color: "#166534" }}>({b.bookingCode})</span>
                    </div>
                    <div style={{ fontSize: "12px", color: "#475569" }}>
                      {b.trip?.title} • Paid: ₹{Number(b.paidAmount || 0).toLocaleString("en-IN")} •{" "}
                      <strong style={{ color: "#b45309" }}>Balance Due: ₹{due.toLocaleString("en-IN")}</strong>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      disabled={busyId === b._id}
                      onClick={() => handleSendPartialLink(b)}
                    >
                      <Send size={13} />
                      <span>Send Link</span>
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-primary"
                      disabled={busyId === b._id}
                      onClick={() => {
                        setCollectModalBooking(b);
                        setCollectMode("Cash");
                        setCollectNote("");
                      }}
                    >
                      <Check size={13} />
                      <span>Mark Collected</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Separate Section: Checkout Payment Issues & Failed / Unreconciled Razorpay Payments */}
      {activeSection === "issues" && (() => {
        const getCategory = (i: any): "Captured" | "Completed" | "Cancelled" | "Timeout" | "Failed" | "Refunded" => {
          if (i.category) return i.category;
          const rzp = String(i?.details?.razorpayStatus || "").toLowerCase();
          const txt = String(i?.reason || "").toLowerCase();
          if (i.status === "Refunded" || rzp === "refunded") return "Refunded";
          if (i.status === "Completed" || i.status === "Resolved") return "Completed";
          if (rzp === "captured" || rzp === "created" || rzp === "authorized" || /captured/.test(txt)) return "Captured";
          if (i.status === "Timeout" || rzp === "timeout" || /time|timeout|expired|in time/.test(txt)) return "Timeout";
          if (i.status === "Cancelled" || /cancel/.test(txt)) return "Cancelled";
          return "Failed";
        };

        const needsReviewIssues = paymentIssues.filter(
          (i: any) => i.status === "NeedsReview" || sessionSeenIds.includes(String(i._id))
        );
        const capturedIssues = paymentIssues.filter((i: any) => getCategory(i) === "Captured");
        const completedIssues = paymentIssues.filter((i: any) => getCategory(i) === "Completed");
        const cancelledIssues = paymentIssues.filter((i: any) => getCategory(i) === "Cancelled");
        const timeoutIssues = paymentIssues.filter((i: any) => getCategory(i) === "Timeout");
        const failedIssues = paymentIssues.filter((i: any) => getCategory(i) === "Failed");
        const refundedIssues = paymentIssues.filter((i: any) => getCategory(i) === "Refunded");

        const visibleIssues =
          issueFilter === "NeedsReview"
            ? needsReviewIssues
            : issueFilter === "Captured"
              ? capturedIssues
              : issueFilter === "Completed"
                ? completedIssues
                : issueFilter === "Cancelled"
                  ? cancelledIssues
                  : issueFilter === "Timeout"
                    ? timeoutIssues
                    : issueFilter === "Failed"
                      ? failedIssues
                      : refundedIssues;

        return (
          <div
            style={{
              background: "#fff",
              border: `1px solid ${unreadNeedsActionCount > 0 ? "#fecaca" : "#e2e8f0"}`,
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "16px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px", gap: "10px", flexWrap: "wrap" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "15px", color: unreadNeedsActionCount > 0 ? "#991b1b" : "#0f172a" }}>
                  Checkout Payment Issues ({unreadNeedsActionCount} Needs Action)
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "#64748b" }}>
                  Auto-synced with Razorpay: Needs Action, Captured, Completed, Cancelled, Timeout, Failed, and Refunded.
                </p>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "9px", gap: "4px", flexWrap: "wrap" }}>
                  {(
                    [
                      { id: "NeedsReview", label: `Needs Action (${unreadNeedsActionCount})` },
                      { id: "Captured", label: `Captured (${capturedIssues.length})` },
                      { id: "Completed", label: `Completed (${completedIssues.length})` },
                      { id: "Cancelled", label: `Cancelled (${cancelledIssues.length})` },
                      { id: "Timeout", label: `Timeout (${timeoutIssues.length})` },
                      { id: "Failed", label: `Failed (${failedIssues.length})` },
                      { id: "Refunded", label: `Refunded (${refundedIssues.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        if (tab.id !== "NeedsReview") setSessionSeenIds([]);
                        setIssueFilter(tab.id);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: "none",
                        background: issueFilter === tab.id ? "#0e3820" : "transparent",
                        color: issueFilter === tab.id ? "#ffffff" : "#475569",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleIssues.length === 0 ? (
              <div
                style={{
                  padding: "24px",
                  textAlign: "center",
                  color: issueFilter === "NeedsReview" ? "#166534" : "#64748b",
                  fontSize: "13px",
                  fontWeight: 600,
                  background: issueFilter === "NeedsReview" ? "#f0fdf4" : "#f8fafc",
                  border: `1px solid ${issueFilter === "NeedsReview" ? "#bbf7d0" : "#e2e8f0"}`,
                  borderRadius: "10px",
                }}
              >
                {issueFilter === "NeedsReview"
                  ? "All caught up — 0 checkout issues need action."
                  : "No records in this category."}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {visibleIssues.map((issue: any) => {
                  const amountRupees = issue.details?.amount ? Number(issue.details.amount) / 100 : null;
                  const isNeedsReview = issue.status === "NeedsReview";
                  const cat = getCategory(issue);
                  const refunded = cat === "Refunded";
                  const rzpStatus = String(issue.details?.razorpayStatus || "").toLowerCase();
                  const hasValidPayId = String(issue.paymentId || "").startsWith("pay_");

                  const pillStyle = refunded
                    ? { background: "#ede9fe", color: "#5b21b6" }
                    : cat === "Completed"
                      ? { background: "#dcfce7", color: "#166534" }
                      : isNeedsReview
                        ? { background: "#fee2e2", color: "#991b1b" }
                        : cat === "Timeout"
                          ? { background: "#fef3c7", color: "#92400e" }
                          : { background: "#e2e8f0", color: "#475569" };

                  return (
                    <div
                      key={issue._id}
                      style={{
                        background: isNeedsReview ? "#fef2f2" : "#f8fafc",
                        border: `1px solid ${isNeedsReview ? "#fecaca" : "#e2e8f0"}`,
                        borderRadius: "10px",
                        padding: "10px 12px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "10px",
                      }}
                    >
                      <div style={{ fontSize: "12.5px", color: "#0f172a" }}>
                        <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span>{issue.paymentId}</span>
                          <span style={{ color: "#64748b", fontWeight: 500 }}>Order: {issue.orderId}</span>
                          {amountRupees !== null && (
                            <span style={{ color: isNeedsReview ? "#991b1b" : "#0f172a" }}>
                              ₹{amountRupees.toLocaleString("en-IN")}
                            </span>
                          )}
                          {rzpStatus && (
                            <span
                              style={{
                                fontSize: "11px",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: rzpStatus === "captured" ? "#fef3c7" : rzpStatus === "refunded" ? "#ede9fe" : "#e2e8f0",
                                color: rzpStatus === "captured" ? "#92400e" : rzpStatus === "refunded" ? "#5b21b6" : "#475569",
                                fontWeight: 700,
                                textTransform: "capitalize",
                              }}
                            >
                              Razorpay: {rzpStatus}
                            </span>
                          )}
                          {issue.details?.bookingCode && (
                            <span
                              style={{
                                fontSize: "11px",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: "#ecfdf5",
                                color: "#047857",
                                fontWeight: 700,
                              }}
                            >
                              Booking: {issue.details.bookingCode}
                            </span>
                          )}
                          <span
                            style={{
                              fontSize: "11px",
                              padding: "2px 8px",
                              borderRadius: "999px",
                              ...pillStyle,
                              fontWeight: 700,
                            }}
                          >
                            {issue.status}
                          </span>
                        </div>
                        <div style={{ color: isNeedsReview ? "#991b1b" : "#334155", marginTop: "3px", fontWeight: 600 }}>
                          {issue.reason}
                        </div>
                        <div style={{ color: "#475569", marginTop: "2px", fontSize: "12px" }}>
                          {issue.details?.email ? `Email: ${issue.details.email} • ` : ""}
                          {issue.details?.contact ? `Phone: ${issue.details.contact} • ` : ""}
                          {issue.details?.method ? `Method: ${issue.details.method} • ` : ""}
                          {issue.createdAt ? new Date(issue.createdAt).toLocaleString("en-IN") : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        {hasValidPayId && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            style={{ fontSize: "12px", padding: "6px 10px" }}
                            disabled={busyId === issue._id}
                            onClick={async () => {
                              setBusyId(issue._id);
                              try {
                                const token = localStorage.getItem("token");
                                await axios.post(
                                  `${API_BASE_URL}/api/admin/payment-issues/${issue._id}/sync`,
                                  {},
                                  { headers: token ? { Authorization: `Bearer ${token}` } : {} }
                                );
                                await fetchRequests();
                              } catch (err: any) {
                                alert(err?.response?.data?.message || "Failed to sync from Razorpay");
                              } finally {
                                setBusyId("");
                              }
                            }}
                          >
                            <RefreshCw size={13} />
                            <span>Sync Razorpay</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Collect Balance Modal */}
      <Modal
        isOpen={Boolean(collectModalBooking)}
        onClose={() => setCollectModalBooking(null)}
        title={collectModalBooking ? `Collect Balance — ${collectModalBooking.bookingCode}` : "Collect Balance"}
        subtitle={collectModalBooking ? `${collectModalBooking.name} • ${collectModalBooking.trip?.title || ""}` : ""}
      >
        {collectModalBooking && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "13px" }}>
            <div>
              Balance Due:{" "}
              <strong>
                ₹
                {(
                  collectModalBooking.outstandingAmount ??
                  Math.max(0, Number(collectModalBooking.total || 0) - Number(collectModalBooking.paidAmount || 0))
                ).toLocaleString("en-IN")}
              </strong>
            </div>
            <label style={{ fontWeight: 600 }}>
              Collection Mode
              <select
                value={collectMode}
                onChange={(e) => setCollectMode(e.target.value as "Cash" | "UPI")}
                style={{ width: "100%", marginTop: "4px", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
              </select>
            </label>
            <label style={{ fontWeight: 600 }}>
              Note (Optional)
              <input
                type="text"
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="e.g. Received at office / UPI ref"
                style={{ width: "100%", marginTop: "4px", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setCollectModalBooking(null)}>
                Cancel
              </button>
              <button type="button" className="admin-btn admin-btn-primary" disabled={busyId === collectModalBooking._id} onClick={handleAdminCollectBalance}>
                {busyId === collectModalBooking._id ? "Saving..." : "Confirm Collected"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Filters & Payment Requests (only on Payments & Links tab) */}
      {activeSection === "payments" && (
        <>
          <div className="pay-filters-row">
        <div className="pay-search-wrap">
          <Search size={15} className="pay-search-icon" />
          <input
            type="text"
            placeholder="Search Booking ID, Request ID, Gateway Payment ID, UTR..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="admin-search-input pay-search-input"
          />
        </div>
        <div className="pay-selects-wrap">
          <select value={reqFilter} onChange={(e) => setReqFilter(e.target.value)} className="bookings-filter-select pay-filter-select">
            <option value="All">All Request States</option>
            <option value="Pending">Pending</option>
            <option value="Expired">Expired</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <select value={txFilter} onChange={(e) => setTxFilter(e.target.value)} className="bookings-filter-select pay-filter-select">
            <option value="All">All Transaction States</option>
            <option value="Pending">Pending</option>
            <option value="Processing">Processing</option>
            <option value="Succeeded">Succeeded</option>
            <option value="Failed">Failed</option>
            <option value="Reconciliation Required">Reconciliation Required</option>
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="pay-table-card pay-desktop-table">
        <div className="pay-table-scroll">
          <table className="pay-table">
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left", color: "#475569" }}>
              <th style={{ padding: "12px" }}>Request / Booking</th>
              <th style={{ padding: "12px" }}>Customer &amp; Trip</th>
              <th style={{ padding: "12px" }}>Amounts</th>
              <th style={{ padding: "12px" }}>Provider / Type</th>
              <th style={{ padding: "12px" }}>Request vs Tx State</th>
              <th style={{ padding: "12px" }}>Timestamps / Ref</th>
              <th style={{ padding: "12px" }}>Notifications</th>
              <th style={{ padding: "12px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>Loading payment requests...</td></tr>
            ) : requests.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>No payment requests found.</td></tr>
            ) : (
              requests.map((r) => (
                <tr key={r._id} style={{ borderBottom: "1px solid #f1f5f9", verticalAlign: "top" }}>
                  <td style={{ padding: "12px" }}>
                    <div style={{ fontWeight: 700, color: "#0f172a" }}>{r.requestCode}</div>
                    <div style={{ fontSize: "12px", color: "#14532d", fontWeight: 600 }}>{r.bookingCode}</div>
                    {r.isPreviewMode && (
                      <span style={{ fontSize: "10px", background: "#fef3c7", color: "#92400e", padding: "1px 6px", borderRadius: "4px" }}>PREVIEW</span>
                    )}
                  </td>
                  <td style={{ padding: "12px" }}>
                    <div style={{ fontWeight: 600 }}>{r.customerSnapshot?.name || "—"}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748b" }}>{r.customerSnapshot?.phone} • {r.customerSnapshot?.email}</div>
                    <div style={{ fontSize: "12px", color: "#334155", marginTop: "2px" }}>{r.tripTitle}</div>
                  </td>
                  <td style={{ padding: "12px" }}>
                    <div>Req: <strong>₹{(r.requestedAmountPaise / 100).toLocaleString("en-IN")}</strong></div>
                    <div style={{ fontSize: "11.5px", color: "#15803d" }}>Paid: ₹{(r.paidAmountRupees || 0).toLocaleString("en-IN")}</div>
                    <div style={{ fontSize: "11.5px", color: "#b45309" }}>Due: ₹{(r.outstandingAmountRupees || 0).toLocaleString("en-IN")}</div>
                    <div style={{ fontSize: "11px", color: "#475569", marginTop: "2px" }}>{r.bookingPaymentState}</div>
                  </td>
                  <td style={{ padding: "12px" }}>
                    <div style={{ fontWeight: 600, textTransform: "uppercase", fontSize: "11.5px" }}>{r.provider}</div>
                    <div style={{ fontSize: "12px", color: "#475569" }}>{r.requestType}</div>
                  </td>
                  <td style={{ padding: "12px" }}>
                    <div style={{ marginBottom: "4px" }}>
                      <span style={{ fontSize: "11px", padding: "2px 7px", borderRadius: "999px", fontWeight: 600, background: r.requestStatus === "Expired" ? "#fef3c7" : "#e2e8f0", color: r.requestStatus === "Expired" ? "#92400e" : "#1e293b" }}>
                        Req: {r.requestStatus}
                      </span>
                    </div>
                    <div>
                      <span style={{
                        fontSize: "11px",
                        padding: "2px 7px",
                        borderRadius: "999px",
                        fontWeight: 600,
                        background: r.transactionStatus === "Succeeded" ? "#dcfce7" : r.transactionStatus === "Failed" ? "#fee2e2" : "#f1f5f9",
                        color: r.transactionStatus === "Succeeded" ? "#166534" : r.transactionStatus === "Failed" ? "#991b1b" : "#334155",
                      }}>
                        Tx: {r.transactionStatus}
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: "12px", fontSize: "11.5px", color: "#475569" }}>
                    <div>Created: {new Date(r.createdAt).toLocaleString("en-IN")}</div>
                    <div>Expires: {new Date(r.expiresAt).toLocaleString("en-IN")}</div>
                    {r.providerRequestId && <div>Req ID: {r.providerRequestId}</div>}
                    {r.providerPaymentId && <div style={{ color: "#0f172a", fontWeight: 600 }}>Pay ID: {r.providerPaymentId}</div>}
                    {r.bankUtr && <div style={{ color: "#14532d", fontWeight: 600 }}>UTR: {r.bankUtr}</div>}
                  </td>
                  <td style={{ padding: "12px", fontSize: "11.5px" }}>
                    <div>Email: <strong>{r.notificationSummary?.emailStatus || "—"}</strong></div>
                    <div>WA: <strong>{r.notificationSummary?.whatsappStatus || "—"}</strong></div>
                  </td>
                  <td style={{ padding: "12px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {r.paymentUrl && (
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          onClick={() => {
                            navigator.clipboard.writeText(r.paymentUrl || "");
                            setCopiedId(r._id);
                            setTimeout(() => setCopiedId(""), 2000);
                          }}
                        >
                          {copiedId === r._id ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedId === r._id ? "Copied" : "Copy"}</span>
                        </button>
                      )}
                      {(r.qrData || r.paymentUrl) && (
                        <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setQrRow(r)}>
                          <QrCode size={12} />
                          <span>QR</span>
                        </button>
                      )}
                      {r.requestStatus === "Pending" && r.transactionStatus !== "Succeeded" && (
                        <>
                          <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "resend")}>
                            <Send size={12} />
                            <span>Resend</span>
                          </button>
                          <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "expire")}>
                            <XCircle size={12} />
                            <span>Expire</span>
                          </button>
                        </>
                      )}
                      {r.transactionStatus !== "Succeeded" && (
                        <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "regenerate")}>
                          <RefreshCw size={12} />
                          <span>Regenerate</span>
                        </button>
                      )}
                      <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => openDetails(r)}>
                        <Eye size={12} />
                        <span>Details</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="pay-mobile-cards">
        {loading ? (
          <div className="pay-mobile-empty">Loading payment requests...</div>
        ) : requests.length === 0 ? (
          <div className="pay-mobile-empty">No payment requests found.</div>
        ) : (
          requests.map((r) => (
            <div key={r._id} className="pay-mobile-card">
              <div className="pay-mobile-card-head">
                <div>
                  <div className="pay-mobile-req-code">
                    <span>{r.requestCode}</span>
                    {r.isPreviewMode && <span className="pay-mobile-preview-badge">PREVIEW</span>}
                  </div>
                  <div className="pay-mobile-booking-code">{r.bookingCode} • {r.provider.toUpperCase()} ({r.requestType})</div>
                </div>
                <div className="pay-mobile-badges">
                  <span className={`pay-mobile-chip ${r.requestStatus === "Expired" ? "warn" : "neutral"}`}>
                    Req: {r.requestStatus}
                  </span>
                  <span className={`pay-mobile-chip ${r.transactionStatus === "Succeeded" ? "success" : r.transactionStatus === "Failed" ? "danger" : "neutral"}`}>
                    Tx: {r.transactionStatus}
                  </span>
                </div>
              </div>

              <div className="pay-mobile-customer">
                <div className="pay-mobile-customer-name">{r.customerSnapshot?.name || "—"}</div>
                <div className="pay-mobile-customer-sub">
                  {r.customerSnapshot?.phone || "—"}{r.customerSnapshot?.email ? ` • ${r.customerSnapshot.email}` : ""}
                </div>
                <div className="pay-mobile-trip-title">{r.tripTitle}</div>
              </div>

              <div className="pay-mobile-amounts-grid">
                <div className="pay-mobile-amt-cell">
                  <span className="pay-mobile-amt-label">Requested</span>
                  <strong className="pay-mobile-amt-val">₹{(r.requestedAmountPaise / 100).toLocaleString("en-IN")}</strong>
                </div>
                <div className="pay-mobile-amt-cell">
                  <span className="pay-mobile-amt-label">Paid</span>
                  <strong className="pay-mobile-amt-val paid">₹{(r.paidAmountRupees || 0).toLocaleString("en-IN")}</strong>
                </div>
                <div className="pay-mobile-amt-cell">
                  <span className="pay-mobile-amt-label">Due</span>
                  <strong className="pay-mobile-amt-val due">₹{(r.outstandingAmountRupees || 0).toLocaleString("en-IN")}</strong>
                </div>
              </div>

              <div className="pay-mobile-meta">
                <span>State: <strong>{r.bookingPaymentState}</strong></span>
                <span>Email: <strong>{r.notificationSummary?.emailStatus || "—"}</strong> • WA: <strong>{r.notificationSummary?.whatsappStatus || "—"}</strong></span>
                {r.bankUtr && <span>UTR: <strong>{r.bankUtr}</strong></span>}
              </div>

              <div className="pay-mobile-actions">
                {r.paymentUrl && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(r.paymentUrl || "");
                      setCopiedId(r._id);
                      setTimeout(() => setCopiedId(""), 2000);
                    }}
                  >
                    {copiedId === r._id ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === r._id ? "Copied" : "Copy"}</span>
                  </button>
                )}
                {(r.qrData || r.paymentUrl) && (
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setQrRow(r)}>
                    <QrCode size={12} />
                    <span>QR</span>
                  </button>
                )}
                {r.requestStatus === "Pending" && r.transactionStatus !== "Succeeded" && (
                  <>
                    <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "resend")}>
                      <Send size={12} />
                      <span>Resend</span>
                    </button>
                    <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "expire")}>
                      <XCircle size={12} />
                      <span>Expire</span>
                    </button>
                  </>
                )}
                {r.transactionStatus !== "Succeeded" && (
                  <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => handleAction(r, "regenerate")}>
                    <RefreshCw size={12} />
                    <span>Regenerate</span>
                  </button>
                )}
                <button type="button" className="admin-btn admin-btn-secondary" disabled={busyId === r._id} onClick={() => openDetails(r)}>
                  <Eye size={12} />
                  <span>Details</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.paymentRequest ? `Payment Record — ${detailData.paymentRequest.requestCode}` : "Payment Record"}
        subtitle={detailData?.paymentRequest ? `Booking ${detailData.paymentRequest.bookingCode} • ${detailData.paymentRequest.tripTitle}` : ""}
      >
        {detailData?.paymentRequest && (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "12.5px", maxHeight: "70vh", overflowY: "auto" }}>
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontWeight: 700, marginBottom: "6px", color: "#0f172a" }}>Before Payment (Request Details)</div>
              <div>Booking: <strong>{detailData.paymentRequest.bookingCode}</strong> • Customer: <strong>{detailData.paymentRequest.customerSnapshot?.name}</strong> ({detailData.paymentRequest.customerSnapshot?.phone} / {detailData.paymentRequest.customerSnapshot?.email})</div>
              <div>Trip: {detailData.paymentRequest.tripTitle} • Requested: <strong>₹{(detailData.paymentRequest.requestedAmountPaise / 100).toLocaleString("en-IN")}</strong></div>
              <div>Provider: <strong>{detailData.paymentRequest.provider}</strong> • Type: {detailData.paymentRequest.requestType}</div>
              <div>Gateway Req/Order ID: {detailData.paymentRequest.providerRequestId || "—"} / {detailData.paymentRequest.providerOrderId || "—"}</div>
              <div>Created: {new Date(detailData.paymentRequest.createdAt).toLocaleString("en-IN")} • Expires: {new Date(detailData.paymentRequest.expiresAt).toLocaleString("en-IN")}</div>
              <div>Request Status: <strong>{detailData.paymentRequest.requestStatus}</strong> • Email: {detailData.paymentRequest.notificationSummary?.emailStatus || "—"} • WA: {detailData.paymentRequest.notificationSummary?.whatsappStatus || "—"}</div>
            </div>

            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontWeight: 700, marginBottom: "6px", color: "#14532d" }}>After Verified Payment (Original Refund Source)</div>
              <div>Gateway Payment ID: <strong>{detailData.paymentRequest.providerPaymentId || "Pending"}</strong></div>
              <div>Bank UTR / Ref: <strong>{detailData.paymentRequest.bankUtr || "—"}</strong> • Method: {detailData.paymentRequest.paymentMethod || "—"}</div>
              <div>Amount Received: <strong>₹{((detailData.paymentRequest.receivedAmountPaise || 0) / 100).toLocaleString("en-IN")}</strong> • Verified: <strong>{detailData.paymentRequest.gatewayVerified ? "Yes (Verified)" : "No"}</strong></div>
              <div>Paid At: {detailData.paymentRequest.paidAt ? new Date(detailData.paymentRequest.paidAt).toLocaleString("en-IN") : "—"}</div>
              <div>Settlement Status: {detailData.paymentRequest.settlementStatus || "—"} • Settlement Ref: {detailData.paymentRequest.settlementReference || "—"}</div>
            </div>

            <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontWeight: 700, marginBottom: "6px" }}>Payment Attempts ({(detailData.paymentRequest.paymentAttempts || []).length})</div>
              {(detailData.paymentRequest.paymentAttempts || []).length === 0 ? (
                <div style={{ color: "#64748b" }}>No gateway payment attempts recorded yet.</div>
              ) : (
                (detailData.paymentRequest.paymentAttempts || []).map((a: any, idx: number) => (
                  <div key={idx} style={{ padding: "5px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <strong>{a.status}</strong> • ₹{((a.amountPaise || 0) / 100).toLocaleString("en-IN")} • PayID: {a.providerPaymentId || "—"} • UTR: {a.bankUtr || "—"} • Verified: {a.verified ? "Yes" : "No"}
                  </div>
                ))
              )}
            </div>

            <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px" }}>
              <div style={{ fontWeight: 700, marginBottom: "6px" }}>Regenerated Request History ({(detailData.regenerationHistory || []).length})</div>
              {(detailData.regenerationHistory || []).map((h: any) => (
                <div key={h._id} style={{ padding: "4px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <strong>{h.requestCode}</strong> ({h.requestType}) • Req: {h.requestStatus} • Tx: {h.transactionStatus} • PayID: {h.providerPaymentId || "—"} • UTR: {h.bankUtr || "—"}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(qrRow)}
        onClose={() => setQrRow(null)}
        title={qrRow ? `Payment Request — ${qrRow.requestCode}` : "Payment QR"}
        subtitle={qrRow ? `${qrRow.bookingCode} • ${qrRow.tripTitle}` : ""}
      >
        {qrRow && (
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "10px" }}>
            {qrRow.isPreviewMode && (
              <div style={{ background: "#fffbeb", border: "1px solid #fde68a", padding: "8px", borderRadius: "8px", fontSize: "12px", color: "#92400e" }}>
                LOCAL PREVIEW ONLY — ICICI Gateway is disabled
              </div>
            )}
            {(() => {
              const tokenParam = qrRow.paymentUrl?.split("token=")[1]?.split("&")[0] || "";
              const qrSrc = tokenParam
                ? `${API_BASE_URL}/api/public/payment-requests/${qrRow.requestCode}/qr.svg?token=${encodeURIComponent(tokenParam)}`
                : "";
              return qrSrc ? (
                <div style={{ margin: "0 auto", padding: "10px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
                  <img src={qrSrc} alt={`QR Code for ${qrRow.requestCode}`} style={{ width: "200px", height: "200px", display: "block" }} />
                </div>
              ) : null;
            })()}
            <div style={{ fontSize: "12px", background: "#f8fafc", padding: "10px", borderRadius: "8px", wordBreak: "break-all" }}>
              {qrRow.qrData || qrRow.paymentUrl}
            </div>
            {qrRow.paymentUrl && (
              <a href={qrRow.paymentUrl} target="_blank" rel="noreferrer" style={{ color: "#14532d", fontWeight: 600, fontSize: "13px", display: "inline-flex", justifyContent: "center", alignItems: "center", gap: "5px" }}>
                <span>Open Secure Payment Page</span>
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        )}
      </Modal>
        </>
      )}
    </div>
  );
}
