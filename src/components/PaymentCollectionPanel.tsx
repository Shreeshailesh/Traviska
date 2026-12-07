import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  History,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
} from "lucide-react";
import { API_BASE_URL } from "../api";

interface PaymentRequestItem {
  _id: string;
  requestCode: string;
  provider: string;
  requestType: "PaymentLink" | "DynamicQR";
  requestedAmountPaise: number;
  requestStatus: "Pending" | "Expired" | "Cancelled";
  transactionStatus: "Pending" | "Processing" | "Succeeded" | "Failed" | "Reconciliation Required";
  paymentUrl: string;
  qrData: string;
  isPreviewMode: boolean;
  expiresAt: string;
  createdAt: string;
  deliveryMethod: string;
  notificationSummary?: {
    emailStatus?: string;
    emailLastError?: string;
    whatsappStatus?: string;
    whatsappLastError?: string;
  };
}

interface PaymentEventItem {
  _id: string;
  eventId: string;
  provider: string;
  providerPaymentId?: string;
  paymentType: string;
  paymentMethod: string;
  amountPaise: number;
  status: string;
  occurredAt?: string;
  createdAt?: string;
}

interface PaymentSummaryResponse {
  iciciConfigured: boolean;
  previewAllowed: boolean;
  booking: {
    _id: string;
    bookingCode: string;
    name: string;
    email: string;
    phone: string;
    status: string;
    paymentStatus: string;
    tripTitle: string;
  };
  financials: {
    totalRupees: number;
    paidRupees: number;
    outstandingRupees: number;
    bookingPaymentState: string;
  };
  paymentRequests: PaymentRequestItem[];
  paymentEvents: PaymentEventItem[];
}

interface Props {
  bookingId: string;
  onUpdated?: () => void;
}

export default function PaymentCollectionPanel({ bookingId, onUpdated }: Props) {
  const [summary, setSummary] = useState<PaymentSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestType, setRequestType] = useState<"PaymentLink" | "DynamicQR">("PaymentLink");
  const [requestedAmount, setRequestedAmount] = useState<string>("");
  const [expiryMinutes, setExpiryMinutes] = useState<number>(60);
  const [deliveryMethod, setDeliveryMethod] = useState<"both" | "whatsapp" | "email" | "generate_only">("both");
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string>("");
  const [qrModalReq, setQrModalReq] = useState<PaymentRequestItem | null>(null);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const fetchSummary = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get<PaymentSummaryResponse>(
        `${API_BASE_URL}/api/admin/bookings/${bookingId}/payment-summary`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSummary(res.data);
      setRequestedAmount((prev) =>
        prev ? prev : String(res.data.financials.outstandingRupees || "")
      );
      if (!res.data.iciciConfigured && res.data.previewAllowed) {
        setPreviewMode(true);
      }
      setErrorMsg("");
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to load payment collection summary");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleGenerate = async () => {
    if (!summary) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/bookings/${bookingId}/payment-requests`,
        {
          requestType,
          requestedAmount: Number(requestedAmount || summary.financials.outstandingRupees),
          expiryMinutes,
          deliveryMethod,
          previewMode,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        await fetchSummary();
        onUpdated?.();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to generate payment request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (reqId: string, action: "resend" | "regenerate" | "expire") => {
    setSubmitting(true);
    setErrorMsg("");
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API_BASE_URL}/api/admin/payment-requests/${reqId}/${action}`,
        action === "regenerate" ? { previewMode, expiryMinutes, deliveryMethod } : {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchSummary();
      onUpdated?.();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || `Failed to ${action} payment request`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = (id: string, url: string) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  if (loading && !summary) {
    return (
      <div style={{ padding: "18px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
        Loading payment collection details...
      </div>
    );
  }

  if (!summary) {
    return (
      <div style={{ padding: "14px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", color: "#991b1b", fontSize: "13px" }}>
        {errorMsg || "Unable to load payment details."}
      </div>
    );
  }

  const { booking, financials, paymentRequests, paymentEvents } = summary;
  const activeReq = paymentRequests.find((r) => r.requestStatus === "Pending") || paymentRequests[0] || null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {/* Gateway Status Banner */}
      <div
        style={{
          background: summary.iciciConfigured ? "#ecfdf5" : "#fffbeb",
          border: `1px solid ${summary.iciciConfigured ? "#a7f3d0" : "#fde68a"}`,
          borderRadius: "8px",
          padding: "10px 12px",
          fontSize: "12.5px",
          color: summary.iciciConfigured ? "#065f46" : "#92400e",
          display: "flex",
          alignItems: "flex-start",
          gap: "8px",
        }}
      >
        <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
        <div>
          <strong>
            {summary.iciciConfigured
              ? "ICICI Bank Gateway Connected"
              : "ICICI Bank Gateway Disabled (Awaiting Verified API Docs & Credentials)"}
          </strong>
          <div style={{ fontSize: "11.5px", marginTop: "2px" }}>
            {summary.iciciConfigured
              ? "Live ICICI payment links and dynamic UPI QR generation are active."
              : summary.previewAllowed
              ? "Live ICICI calls are blocked. Local Preview Mode is available for UI & workflow testing only."
              : "Live ICICI payment requests remain disabled in production until merchant credentials are configured."}
          </div>
        </div>
      </div>

      {/* Booking & Server-Calculated Financials */}
      <div
        style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          padding: "12px 14px",
          display: "grid",
          gridTemplateColumns: "repeat(2, 1fr)",
          gap: "8px 12px",
          fontSize: "12.5px",
        }}
      >
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Booking ID</div>
          <div style={{ fontWeight: 700, color: "#0f172a" }}>{booking.bookingCode}</div>
        </div>
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Payment State</div>
          <div style={{ fontWeight: 700, color: "#14532d" }}>{financials.bookingPaymentState}</div>
        </div>
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Customer Phone</div>
          <div style={{ fontWeight: 500, color: "#0f172a" }}>{booking.phone || "—"}</div>
        </div>
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Customer Email</div>
          <div style={{ fontWeight: 500, color: "#0f172a", wordBreak: "break-all" }}>{booking.email || "—"}</div>
        </div>
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Total Booking Amount</div>
          <div style={{ fontWeight: 600 }}>₹{financials.totalRupees.toLocaleString("en-IN")}</div>
        </div>
        <div>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Already Paid</div>
          <div style={{ fontWeight: 600, color: "#15803d" }}>₹{financials.paidRupees.toLocaleString("en-IN")}</div>
        </div>
        <div style={{ gridColumn: "1 / -1", borderTop: "1px dashed #cbd5e1", paddingTop: "6px" }}>
          <div style={{ color: "#64748b", fontSize: "11px" }}>Outstanding Balance</div>
          <div style={{ fontSize: "16px", fontWeight: 700, color: financials.outstandingRupees > 0 ? "#b45309" : "#15803d" }}>
            ₹{financials.outstandingRupees.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: "10px 12px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", color: "#991b1b", fontSize: "12.5px" }}>
          {errorMsg}
        </div>
      )}

      {/* Create New Payment Request Form */}
      {financials.outstandingRupees > 0 && (
        <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px", background: "#fff", display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ fontWeight: 700, fontSize: "13.5px", color: "#0f172a", display: "flex", alignItems: "center", gap: "6px" }}>
            <CreditCard size={15} />
            <span>Payment Collection</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
                Collection Mode
              </label>
              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as any)}
                className="bookings-filter-select"
                style={{ width: "100%" }}
              >
                <option value="PaymentLink">Payment Link</option>
                <option value="DynamicQR">Dynamic UPI QR</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
                Request Amount (₹)
              </label>
              <input
                type="number"
                min={1}
                max={financials.outstandingRupees}
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                className="admin-search-input"
                style={{ background: "#fff" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
                Payment Expiry
              </label>
              <select
                value={expiryMinutes}
                onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                className="bookings-filter-select"
                style={{ width: "100%" }}
              >
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={60}>1 Hour</option>
                <option value={360}>6 Hours</option>
                <option value={1440}>24 Hours</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
                Delivery Method
              </label>
              <select
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value as any)}
                className="bookings-filter-select"
                style={{ width: "100%" }}
              >
                <option value="both">WhatsApp + Email</option>
                <option value="whatsapp">WhatsApp Only</option>
                <option value="email">Email Only</option>
                <option value="generate_only">Generate Only</option>
              </select>
            </div>
          </div>

          {summary.previewAllowed && (
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#475569", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={previewMode}
                onChange={(e) => setPreviewMode(e.target.checked)}
              />
              <span>Use Local Safe Preview Mode (uncheck to test live ICICI guard)</span>
            </label>
          )}

          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={handleGenerate}
            disabled={submitting}
            style={{ justifyContent: "center" }}
          >
            <Send size={14} />
            <span>{submitting ? "Generating..." : "Generate Payment Request"}</span>
          </button>
        </div>
      )}

      {/* Latest / Active Request Actions */}
      {activeReq && (
        <div style={{ border: "1px solid #cbd5e1", borderRadius: "10px", padding: "12px 14px", background: "#f8fafc", display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
            <div style={{ fontWeight: 700, fontSize: "13px" }}>
              {activeReq.requestCode} • ₹{(activeReq.requestedAmountPaise / 100).toLocaleString("en-IN")}
              {activeReq.isPreviewMode && (
                <span style={{ marginLeft: "6px", fontSize: "11px", background: "#fef3c7", color: "#92400e", padding: "2px 6px", borderRadius: "4px" }}>
                  PREVIEW
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: "6px", fontSize: "11px" }}>
              <span style={{ background: "#e2e8f0", padding: "2px 7px", borderRadius: "999px", fontWeight: 600 }}>
                Req: {activeReq.requestStatus}
              </span>
              <span style={{ background: "#dcfce7", color: "#166534", padding: "2px 7px", borderRadius: "999px", fontWeight: 600 }}>
                Tx: {activeReq.transactionStatus}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {activeReq.paymentUrl && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => handleCopyLink(activeReq._id, activeReq.paymentUrl)}
              >
                {copiedId === activeReq._id ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedId === activeReq._id ? "Copied" : "Copy Payment Link"}</span>
              </button>
            )}
            {(activeReq.qrData || activeReq.paymentUrl) && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setQrModalReq(activeReq)}
              >
                <QrCode size={13} />
                <span>View QR</span>
              </button>
            )}
            {activeReq.requestStatus === "Pending" && activeReq.transactionStatus !== "Succeeded" && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => handleAction(activeReq._id, "resend")}
                disabled={submitting}
              >
                <Send size={13} />
                <span>Resend Request</span>
              </button>
            )}
            {(activeReq.requestStatus === "Expired" || activeReq.requestStatus === "Pending") &&
              activeReq.transactionStatus !== "Succeeded" && (
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => handleAction(activeReq._id, "regenerate")}
                  disabled={submitting}
                >
                  <RefreshCw size={13} />
                  <span>Regenerate Expired Request</span>
                </button>
              )}
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => setShowHistory((s) => !s)}
            >
              <History size={13} />
              <span>View Payment History ({paymentRequests.length + paymentEvents.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* QR Preview Card */}
      {qrModalReq && (
        <div style={{ border: "1px solid #0e3820", borderRadius: "10px", padding: "14px", background: "#fff", textAlign: "center" }}>
          <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "6px" }}>
            {qrModalReq.requestCode} — {qrModalReq.requestType}
          </div>
          {qrModalReq.isPreviewMode && (
            <div style={{ fontSize: "11.5px", color: "#92400e", background: "#fffbeb", padding: "4px 8px", borderRadius: "6px", marginBottom: "8px" }}>
              LOCAL PREVIEW ONLY — Not a live ICICI merchant QR
            </div>
          )}
          {(() => {
            const tokenParam = qrModalReq.paymentUrl?.split("token=")[1]?.split("&")[0] || "";
            const qrSrc = tokenParam
              ? `${API_BASE_URL}/api/public/payment-requests/${qrModalReq.requestCode}/qr.svg?token=${encodeURIComponent(tokenParam)}`
              : "";
            return qrSrc ? (
              <div style={{ display: "inline-block", padding: "10px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", marginBottom: "8px" }}>
                <img src={qrSrc} alt={`QR Code for ${qrModalReq.requestCode}`} style={{ width: "180px", height: "180px", display: "block" }} />
              </div>
            ) : null;
          })()}
          <div style={{ fontSize: "11.5px", color: "#475569", wordBreak: "break-all", background: "#f8fafc", padding: "8px", borderRadius: "6px", marginBottom: "8px" }}>
            {qrModalReq.qrData || qrModalReq.paymentUrl}
          </div>
          {qrModalReq.paymentUrl && (
            <a
              href={qrModalReq.paymentUrl}
              target="_blank"
              rel="noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12.5px", color: "#14532d", fontWeight: 600 }}
            >
              <span>Open Secure Customer Payment Page</span>
              <ExternalLink size={13} />
            </a>
          )}
          <div style={{ marginTop: "8px" }}>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setQrModalReq(null)}>
              Close QR
            </button>
          </div>
        </div>
      )}

      {/* Payment History */}
      {showHistory && (
        <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px", background: "#fff", fontSize: "12px" }}>
          <div style={{ fontWeight: 700, marginBottom: "8px" }}>Payment Requests &amp; Captured Events</div>
          {paymentEvents.map((ev) => (
            <div key={ev._id} style={{ padding: "6px 0", borderBottom: "1px solid #f1f5f9" }}>
              <strong>{ev.paymentType}</strong> • ₹{(ev.amountPaise / 100).toLocaleString("en-IN")} • {ev.status} ({ev.provider}) • Ref: {ev.providerPaymentId || ev.eventId}
            </div>
          ))}
          {paymentRequests.map((r) => (
            <div key={r._id} style={{ padding: "6px 0", borderBottom: "1px solid #f1f5f9", color: "#475569" }}>
              {r.requestCode} ({r.requestType}) • Req: {r.requestStatus} • Tx: {r.transactionStatus} • Email: {r.notificationSummary?.emailStatus || "—"} • WA: {r.notificationSummary?.whatsappStatus || "—"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
