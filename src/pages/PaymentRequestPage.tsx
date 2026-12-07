import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  Calendar,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { API_BASE_URL } from "../api";
import logo from "../assets/logo.jpg";

interface PublicPaymentRequest {
  requestCode: string;
  bookingCode: string;
  tripTitle: string;
  travelDate?: string;
  travellers?: number;
  pickupLocation?: string;
  customerName: string;
  requestType: "PaymentLink" | "DynamicQR";
  requestedAmountPaise: number;
  currency: string;
  requestStatus: "Pending" | "Expired" | "Cancelled";
  transactionStatus: string;
  expiresAt: string;
  qrData: string;
  isPreviewMode: boolean;
  provider: string;
}

function formatCountdown(expiresAt: string, nowMs: number) {
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return "Expired";
  const totalSec = Math.floor(diff / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

export default function PaymentRequestPage() {
  const { requestCode } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [data, setData] = useState<PublicPaymentRequest | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadRequest = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/public/payment-requests/${requestCode}`,
        { params: { token } }
      );
      setData(res.data.paymentRequest);
      setError("");
    } catch (err: any) {
      setError(err.response?.data?.message || "Unable to load payment request.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequest();
    const poll = setInterval(loadRequest, 5000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [requestCode, token]);

  const qrImageUrl = useMemo(() => {
    if (!requestCode || !token) return "";
    return `${API_BASE_URL}/api/public/payment-requests/${requestCode}/qr.svg?token=${encodeURIComponent(token)}`;
  }, [requestCode, token]);

  const countdown = data ? formatCountdown(data.expiresAt, nowMs) : "";
  const isExpired = data?.requestStatus === "Expired" || countdown === "Expired";
  const isPaid = data?.transactionStatus === "Succeeded";

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9", padding: "28px 14px", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      <div style={{ maxWidth: "460px", margin: "0 auto", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2e8f0", overflow: "hidden", boxShadow: "0 14px 34px rgba(14, 56, 32, 0.08)" }}>
        {/* Official Traviska Branded Header */}
        <div style={{ background: "#0e3820", color: "#ffffff", padding: "22px 24px", textAlign: "center" }}>
          <img
            src={logo}
            alt="Traviska Logo"
            style={{ width: "44px", height: "44px", borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(255,255,255,0.25)", margin: "0 auto 8px", display: "block" }}
          />
          <div style={{ fontSize: "17px", fontWeight: 700, letterSpacing: "0.08em" }}>TRAVISKA</div>
          <div style={{ fontSize: "10.5px", opacity: 0.82, letterSpacing: "0.14em", marginTop: "3px" }}>
            TRAVEL • EXPLORE • EXPERIENCE
          </div>
        </div>

        <div style={{ padding: "22px" }}>
          {loading ? (
            <div style={{ textAlign: "center", color: "#64748b", padding: "32px 0", fontSize: "14px" }}>
              Loading secure Traviska payment page...
            </div>
          ) : error || !data ? (
            <div style={{ textAlign: "center", color: "#991b1b", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "18px", fontSize: "13.5px" }}>
              {error || "Payment request not found."}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* Status & Amount Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>
                  Ref: {data.requestCode}
                </span>
                <span
                  style={{
                    fontSize: "11.5px",
                    fontWeight: 700,
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: isPaid ? "#dcfce7" : isExpired ? "#fef3c7" : "#ecfdf5",
                    color: isPaid ? "#166534" : isExpired ? "#92400e" : "#0e3820",
                  }}
                >
                  {isPaid ? "Payment Verified" : isExpired ? "Link Expired" : "Payment Pending"}
                </span>
              </div>

              {/* Amount Card */}
              <div style={{ textAlign: "center", padding: "18px 14px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: "12px", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Total Amount Due
                </div>
                <div style={{ fontSize: "32px", fontWeight: 800, color: "#0e3820", marginTop: "4px" }}>
                  ₹{(data.requestedAmountPaise / 100).toLocaleString("en-IN")}
                </div>
                {!isPaid && !isExpired && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", marginTop: "8px", fontSize: "12px", color: "#b45309", background: "#fffbeb", border: "1px solid #fde68a", padding: "3px 10px", borderRadius: "999px", fontWeight: 600 }}>
                    <Clock size={12} />
                    <span>Expires in {countdown}</span>
                  </div>
                )}
              </div>

              {/* Booking Details Card */}
              <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "9px", fontSize: "13px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span style={{ color: "#64748b" }}>Booking ID</span>
                  <strong style={{ color: "#0f172a" }}>{data.bookingCode}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span style={{ color: "#64748b" }}>Traveller</span>
                  <strong style={{ color: "#0f172a" }}>{data.customerName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span style={{ color: "#64748b" }}>Trip Package</span>
                  <strong style={{ color: "#0f172a", textAlign: "right" }}>{data.tripTitle}</strong>
                </div>
                {data.travelDate && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                    <span style={{ color: "#64748b", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <Calendar size={13} /> Departure
                    </span>
                    <span style={{ color: "#0f172a", fontWeight: 600 }}>{data.travelDate}</span>
                  </div>
                )}
                {data.travellers && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                    <span style={{ color: "#64748b", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <Users size={13} /> Travellers
                    </span>
                    <span style={{ color: "#0f172a", fontWeight: 600 }}>{data.travellers} Pax</span>
                  </div>
                )}
                {data.pickupLocation && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                    <span style={{ color: "#64748b", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <MapPin size={13} /> Pickup
                    </span>
                    <span style={{ color: "#0f172a", textAlign: "right" }}>{data.pickupLocation}</span>
                  </div>
                )}
              </div>

              {/* Active Payment View: Dynamic QR OR Payment Link */}
              {!isPaid && !isExpired && (
                data.requestType === "DynamicQR" && qrImageUrl ? (
                  <div style={{ border: "1px solid #d1d5db", borderRadius: "12px", padding: "18px 14px", textAlign: "center", background: "#ffffff" }}>
                    <div style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a", marginBottom: "4px" }}>
                      Scan &amp; Pay via Any UPI App
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#64748b", marginBottom: "12px" }}>
                      GPay • PhonePe • Paytm • BHIM • Amazon Pay
                    </div>
                    <div style={{ display: "inline-block", padding: "12px", border: "1px solid #e2e8f0", borderRadius: "12px", background: "#fff", marginBottom: "12px" }}>
                      <img
                        src={qrImageUrl}
                        alt={`Dynamic UPI QR for ${data.bookingCode}`}
                        style={{ width: "210px", height: "210px", display: "block" }}
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" }}>
                      {data.qrData && (
                        <a
                          href={data.qrData}
                          style={{ width: "100%", display: "inline-flex", justifyContent: "center", alignItems: "center", gap: "7px", background: "#0e3820", color: "#ffffff", padding: "12px 16px", borderRadius: "10px", fontWeight: 600, fontSize: "13.5px", textDecoration: "none" }}
                        >
                          <Smartphone size={16} />
                          <span>Open in UPI App</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={loadRequest}
                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "transparent", border: "none", color: "#0e3820", fontSize: "12.5px", fontWeight: 600, cursor: "pointer" }}
                      >
                        <RefreshCw size={13} />
                        <span>Check Payment Status</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ border: "1px solid #d1d5db", borderRadius: "12px", padding: "16px", textAlign: "center", background: "#ffffff", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a" }}>
                      Secure Online Payment
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#475569" }}>
                      Pay safely using UPI, Debit/Credit Card, or NetBanking via ICICI Bank Merchant Gateway.
                    </div>
                    <button
                      type="button"
                      disabled={data.isPreviewMode}
                      style={{ width: "100%", padding: "12px 16px", borderRadius: "10px", border: "none", background: data.isPreviewMode ? "#94a3b8" : "#0e3820", color: "#ffffff", fontWeight: 700, fontSize: "14px", cursor: data.isPreviewMode ? "not-allowed" : "pointer" }}
                    >
                      {data.isPreviewMode
                        ? "Pay Now (ICICI Gateway Pending Activation)"
                        : `Pay ₹${(data.requestedAmountPaise / 100).toLocaleString("en-IN")} Securely`}
                    </button>
                  </div>
                )
              )}

              {/* Expired State */}
              {!isPaid && isExpired && (
                <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "10px", padding: "14px", color: "#92400e", fontSize: "13px", textAlign: "center" }}>
                  This payment request has expired. Please request a fresh payment link from <strong>My Trips</strong> or contact Traviska support.
                </div>
              )}

              {/* Paid & Verified State */}
              {isPaid && (
                <div style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "12px", padding: "16px", color: "#065f46", fontSize: "13px", display: "flex", flexDirection: "column", gap: "10px", textAlign: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontWeight: 700, fontSize: "14.5px" }}>
                    <ShieldCheck size={20} />
                    <span>Payment Verified &amp; Confirmed!</span>
                  </div>
                  <div>Your booking confirmation and official invoice PDF have been sent to your email.</div>
                  <a
                    href="/customer/dashboard"
                    style={{ display: "inline-block", background: "#0e3820", color: "#fff", padding: "10px 16px", borderRadius: "8px", fontWeight: 600, fontSize: "13px", textDecoration: "none" }}
                  >
                    View My Trips
                  </a>
                </div>
              )}

              {/* Official Footer */}
              <div style={{ textAlign: "center", fontSize: "11px", color: "#64748b", paddingTop: "10px", borderTop: "1px solid #e2e8f0", display: "flex", flexDirection: "column", gap: "3px" }}>
                <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px", color: "#475569", fontWeight: 600 }}>
                  <Lock size={11} />
                  <span>256-Bit Encrypted Traviska Payment Portal</span>
                </div>
                <div>traviska.com • Support: admin@traviska.com</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
