import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  Building2,
  Headphones,
  LogOut,
  ChevronRight,
  Phone,
  Mail,
  X,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useCaptainAuth } from "./CaptainAuthContext";
import { API_BASE_URL } from "../api";
import "./CaptainProfile.css";

export const CaptainProfile: React.FC = () => {
  const { captain, logout, token } = useCaptainAuth();
  const navigate = useNavigate();

  const [walletCredit, setWalletCredit] = useState<number>(12000);
  const [totalTrips, setTotalTrips] = useState<number>(15);
  const [rating] = useState<string>("4.9");
  const [reviewCount] = useState<string>("18 verified reviews");

  const [showSupport, setShowSupport] = useState<boolean>(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);

  useEffect(() => {
    fetchProfileStats();
  }, [token]);

  const fetchProfileStats = async () => {
    try {
      const curToken = token || localStorage.getItem("captainToken");
      if (!curToken) return;

      const resWallet = await fetch(`${API_BASE_URL}/captain/wallet`, {
        headers: { Authorization: `Bearer ${curToken}` },
      });
      const dataWallet = await resWallet.json();
      if (dataWallet.success && dataWallet.wallet) {
        setWalletCredit(dataWallet.wallet.pendingBalance || 0);
      }

      const resTrips = await fetch(`${API_BASE_URL}/captain/portal/trips`, {
        headers: { Authorization: `Bearer ${curToken}` },
      });
      const dataTrips = await resTrips.json();
      if (dataTrips.success && Array.isArray(dataTrips.trips)) {
        setTotalTrips(dataTrips.trips.length);
      }
    } catch (err) {
      console.error("Profile stats fetch fallback:", err);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/captain/login");
  };

  const captainName = captain?.name || "Shailesh";
  const initial = captainName.charAt(0).toUpperCase() || "S";
  const captainPhone = captain?.phone
    ? `+91 ${captain.phone.replace(/^\+91/, "")}`
    : "+91 91234 56789";
  const captainRole = captain?.role || "Head Captain";

  return (
    <div className="cp-page">
      {/* Page Header */}
      <header className="cp-header">
        <div>
          <div className="cp-title-row">
            <h1 className="cp-title">Captain Officer Profile</h1>
            <span className="cp-verified-pill">
              <span className="cp-verified-dot" aria-hidden="true" />
              <span>Verified Captain</span>
            </span>
          </div>
          <p className="cp-subtitle">
            Officer credential record, operational permissions, rating summary, and disbursement profile.
          </p>
        </div>

        <div className="cp-header-actions">
          <button
            type="button"
            className="cp-btn-outline"
            onClick={() => setShowSupport(true)}
          >
            <Headphones size={15} />
            <span>Operations Hotline</span>
          </button>

          <button
            type="button"
            className="cp-btn-outline danger"
            onClick={() => setShowLogoutConfirm(true)}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Asymmetrical 2-Column Bento */}
      <section className="cp-bento-grid" aria-label="Officer credentials and operations">
        {/* Left: Deep Pine Credential Card */}
        <article className="cp-credential-card">
          <div className="cp-identity-row">
            <div className="cp-avatar">{initial}</div>
            <div className="cp-identity-meta">
              <div className="cp-name-line">
                <h2 className="cp-hero-name">{captainName}</h2>
                <span className="cp-role-pill">{captainRole}</span>
              </div>
              <div className="cp-contact-line">
                <span className="cp-contact-item">
                  <Phone size={14} color="#a8e063" />
                  <span>{captainPhone}</span>
                </span>
                <span className="cp-badge-chip">
                  <ShieldCheck size={14} color="#a8e063" />
                  <span>Officer Badge Verified</span>
                </span>
              </div>
            </div>
          </div>

          <div className="cp-telemetry-grid">
            <div className="cp-telemetry-well">
              <span className="cp-telemetry-label">Total Expeditions</span>
              <span className="cp-telemetry-val">{totalTrips} Trips</span>
              <span className="cp-telemetry-sub">100% completion rate</span>
            </div>

            <div className="cp-telemetry-well">
              <span className="cp-telemetry-label">Traveller Rating</span>
              <span className="cp-telemetry-val">
                <Star size={18} fill="#a8e063" color="#a8e063" />
                <span>{rating}</span>
              </span>
              <span className="cp-telemetry-sub">{reviewCount}</span>
            </div>

            <div className="cp-telemetry-well">
              <span className="cp-telemetry-label">Pending Balance</span>
              <span className="cp-telemetry-val">
                ₹ {walletCredit.toLocaleString("en-IN")}
              </span>
              <span className="cp-telemetry-sub">Ready for disbursement</span>
            </div>

            <div className="cp-telemetry-well">
              <span className="cp-telemetry-label">Duty Status</span>
              <span className="cp-telemetry-val">
                <span className="cp-duty-dot" aria-hidden="true" />
                <span>Active On Duty</span>
              </span>
              <span className="cp-telemetry-sub">Authorized for departures</span>
            </div>
          </div>

          <div className="cp-credential-actions">
            <button
              type="button"
              className="cp-btn-lime"
              onClick={() => navigate("/captain/bank-details")}
            >
              <Building2 size={15} />
              <span>Bank Details</span>
            </button>

            <button
              type="button"
              className="cp-btn-dark"
              onClick={() => navigate("/captain/payout-history")}
            >
              <Wallet size={15} />
              <span>Payout Ledger</span>
            </button>
          </div>
        </article>

        {/* Right: 2 Stacked Operations Cards (Desktop) */}
        <div className="cp-side-stack">
          <button
            type="button"
            className="cp-light-card"
            onClick={() => navigate("/captain/bank-details")}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className="cp-card-head">
                <div className="cp-card-icon">
                  <Building2 size={19} />
                </div>
                <div>
                  <h3 className="cp-card-title">Bank &amp; UPI Account</h3>
                  <p className="cp-card-sub">Direct settlement destination</p>
                </div>
              </div>
              <p className="cp-card-desc">
                Manage your account number, IFSC code, and primary UPI ID for automatic deposits.
              </p>
            </div>
            <div className="cp-card-link">
              <span>Configure Settlement Account</span>
              <ChevronRight size={16} />
            </div>
          </button>

          <button
            type="button"
            className="cp-light-card"
            onClick={() => setShowSupport(true)}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className="cp-card-head">
                <div className="cp-card-icon">
                  <Headphones size={19} />
                </div>
                <div>
                  <h3 className="cp-card-title">Operations Desk Hotline</h3>
                  <p className="cp-card-sub">24x7 dispatch &amp; road support</p>
                </div>
              </div>
              <div className="cp-hotline-details">
                <div>
                  <strong>+91 99027 42004</strong> (24x7 dispatch)
                </div>
                <div style={{ color: "#46604d" }}>admin@traviska.com</div>
              </div>
            </div>
            <div className="cp-card-link">
              <span>Reach Operations Desk</span>
              <ChevronRight size={16} />
            </div>
          </button>
        </div>
      </section>

      {/* Desktop Bottom Ledger Bar */}
      <div
        role="button"
        tabIndex={0}
        className="cp-ledger-bar"
        onClick={() => navigate("/captain/payout-history")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            navigate("/captain/payout-history");
          }
        }}
      >
        <div>
          <h3 className="cp-card-title">Payouts &amp; Settlement Ledger</h3>
          <p className="cp-card-desc" style={{ marginTop: "4px" }}>
            Audit past settlements, check processing status of recent trips, and track reimbursements disbursed by finance.
          </p>
        </div>
        <span className="cp-btn-outline">
          <span>View Complete Ledger</span>
          <ChevronRight size={15} />
        </span>
      </div>

      {/* Mobile Compact Action List */}
      <div className="cp-mobile-list-only">
        <button
          type="button"
          className="cp-mobile-action-card"
          onClick={() => navigate("/captain/bank-details")}
        >
          <div className="cp-mobile-action-left">
            <div className="cp-card-icon">
              <Building2 size={18} />
            </div>
            <div>
              <h3 className="cp-card-title" style={{ fontSize: "14px", lineHeight: "20px" }}>
                Bank &amp; UPI Account
              </h3>
              <p className="cp-card-sub">Configure Settlement Account</p>
            </div>
          </div>
          <ChevronRight size={16} color="#0b1f12" />
        </button>

        <button
          type="button"
          className="cp-mobile-action-card"
          onClick={() => navigate("/captain/payout-history")}
        >
          <div className="cp-mobile-action-left">
            <div className="cp-card-icon">
              <Wallet size={18} />
            </div>
            <div>
              <h3 className="cp-card-title" style={{ fontSize: "14px", lineHeight: "20px" }}>
                Payouts &amp; Settlement Ledger
              </h3>
              <p className="cp-card-sub">View Complete Ledger</p>
            </div>
          </div>
          <ChevronRight size={16} color="#0b1f12" />
        </button>

        <button
          type="button"
          className="cp-mobile-action-card"
          onClick={() => setShowSupport(true)}
        >
          <div className="cp-mobile-action-left">
            <div className="cp-card-icon">
              <Headphones size={18} />
            </div>
            <div>
              <h3 className="cp-card-title" style={{ fontSize: "14px", lineHeight: "20px" }}>
                Operations Desk Hotline
              </h3>
              <p className="cp-card-sub">Reach Operations Desk</p>
            </div>
          </div>
          <ChevronRight size={16} color="#0b1f12" />
        </button>
      </div>

      {/* Operations Hotline Modal */}
      {showSupport &&
        createPortal(
          <div className="cp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Operations Desk Hotline">
            <div className="cp-modal-card">
              <div className="cp-modal-head">
                <div className="cp-modal-title-wrap">
                  <Headphones size={18} color="#a8e063" />
                  <h3 className="cp-modal-title">Operations Desk Hotline</h3>
                </div>
                <button
                  type="button"
                  className="cp-modal-close"
                  onClick={() => setShowSupport(false)}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cp-modal-body">
                <div className="cp-modal-well">
                  <div className="cp-modal-well-label">24x7 Emergency Operations Line</div>
                  <a href="tel:+919902742004" className="cp-modal-well-link">
                    <Phone size={16} color="#166534" />
                    <span>+91 99027 42004</span>
                  </a>
                </div>

                <div className="cp-modal-well">
                  <div className="cp-modal-well-label">Operations Desk Email</div>
                  <a href="mailto:admin@traviska.com" className="cp-modal-well-link">
                    <Mail size={16} color="#166534" />
                    <span>admin@traviska.com</span>
                  </a>
                </div>

                <button
                  type="button"
                  className="cp-btn-outline"
                  onClick={() => setShowSupport(false)}
                  style={{ width: "100%", marginTop: "4px" }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm &&
        createPortal(
          <div className="cp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm Sign Out">
            <div className="cp-modal-card">
              <div className="cp-modal-head">
                <div className="cp-modal-title-wrap">
                  <LogOut size={18} color="#f87171" />
                  <h3 className="cp-modal-title">Confirm Sign Out</h3>
                </div>
                <button
                  type="button"
                  className="cp-modal-close"
                  onClick={() => setShowLogoutConfirm(false)}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cp-modal-body">
                <p className="cp-card-desc" style={{ color: "#0b1f12" }}>
                  Are you sure you want to log out of the Captain Operations Portal?
                </p>

                <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "8px" }}>
                  <button
                    type="button"
                    className="cp-btn-outline"
                    onClick={() => setShowLogoutConfirm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="cp-btn-outline danger"
                    onClick={handleLogout}
                    style={{ background: "#dc2626", borderColor: "#dc2626", color: "#ffffff" }}
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default CaptainProfile;
