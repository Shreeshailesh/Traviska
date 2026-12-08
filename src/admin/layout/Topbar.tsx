import React, { useState, useRef, useEffect, useMemo } from "react";
import axios from "axios";
import { Search, Bell, LogOut, Menu, X, Calendar, Mountain, Shield, Users, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../api";
import logo from "../../assets/logo.jpg";

interface TopbarProps {
  onToggleSidebar?: () => void;
}

const QUICK_PAGES = [
  { label: "Dashboard", path: "/admin", keywords: "dashboard home overview" },
  { label: "Bookings", path: "/admin/bookings", keywords: "bookings travellers reservations" },
  { label: "Refunds & Requests", path: "/admin/booking-requests", keywords: "requests cancellations reschedules refunds" },
  { label: "Trips", path: "/admin/trips", keywords: "trips departures slots" },
  { label: "Customers", path: "/admin/customers", keywords: "customers users travellers" },
  { label: "Invoices", path: "/admin/invoices", keywords: "invoices billing pdf" },
  { label: "Payments", path: "/admin/payments", keywords: "payments partial balance links" },
  { label: "Trip Expenses", path: "/admin/operations/expenses", keywords: "expenses claims bills" },
  { label: "Captain Payouts", path: "/admin/operations/payouts", keywords: "payouts honorarium settle captain" },
  { label: "Company Settlements", path: "/admin/operations/company-settlements", keywords: "company settlements collections handover" },
  { label: "Trip Captains", path: "/admin/operations/captains", keywords: "captains staff team" },
  { label: "Captain History", path: "/admin/operations/history", keywords: "captain history ledger" },
  { label: "Reports", path: "/admin/reports", keywords: "reports analytics csv" },
  { label: "Settings", path: "/admin/settings", keywords: "settings config" },
];

export const Topbar: React.FC<TopbarProps> = ({ onToggleSidebar }) => {
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifCounts, setNotifCounts] = useState<any>({});
  const [recentReqs, setRecentReqs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchDataLoaded, setSearchDataLoaded] = useState(false);
  const [cachedBookings, setCachedBookings] = useState<any[]>([]);
  const [cachedTrips, setCachedTrips] = useState<any[]>([]);
  const [cachedCaptains, setCachedCaptains] = useState<any[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Poll live Admin Booking Requests, Refund Alerts & Checkout Payment Issues every 45s
  const fetchAlerts = async () => {
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
      if (!token) return;
      const [reqRes, issuesRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/admin/booking-requests`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios
          .get(`${API_BASE_URL}/api/admin/payment-issues`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => null),
      ]);
      const counts = reqRes?.data?.success ? { ...(reqRes.data.counts || {}) } : {};
      const issues = issuesRes?.data?.success ? issuesRes.data.issues || [] : [];
      counts.paymentIssues = issues.filter((i: any) => i.status === "NeedsReview").length;
      setNotifCounts(counts);
      if (reqRes?.data?.success) {
        setRecentReqs((reqRes.data.requests || []).slice(0, 5));
      }
    } catch {
      // Ignore transient poll failure
    }
  };

  useEffect(() => {
    fetchAlerts();
    const timer = setInterval(fetchAlerts, 45000);
    return () => clearInterval(timer);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        searchRef.current &&
        !searchRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load searchable admin data on first search focus/type
  const ensureSearchData = async () => {
    if (searchDataLoaded || searchLoading) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    setSearchLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [bRes, tRes, cRes] = await Promise.allSettled([
        axios.get(`${API_BASE_URL}/admin/bookings/list?limit=100`, { headers }),
        axios.get(`${API_BASE_URL}/trips`, { headers }),
        axios.get(`${API_BASE_URL}/admin/operations/captains`, { headers }),
      ]);
      if (bRes.status === "fulfilled" && bRes.value.data) {
        setCachedBookings(bRes.value.data.bookings || bRes.value.data || []);
      }
      if (tRes.status === "fulfilled" && tRes.value.data) {
        setCachedTrips(Array.isArray(tRes.value.data) ? tRes.value.data : tRes.value.data.trips || []);
      }
      if (cRes.status === "fulfilled" && cRes.value.data) {
        setCachedCaptains(cRes.value.data.captains || cRes.value.data || []);
      }
      setSearchDataLoaded(true);
    } catch {
      // ignore transient error
    } finally {
      setSearchLoading(false);
    }
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        pages: QUICK_PAGES.slice(0, 6),
        bookings: [] as any[],
        trips: [] as any[],
        captains: [] as any[],
        customers: [] as any[],
      };
    }

    const pages = QUICK_PAGES.filter(
      (p) => p.label.toLowerCase().includes(q) || p.keywords.includes(q)
    ).slice(0, 4);

    const bookings = cachedBookings
      .filter((b) =>
        `${b.bookingCode || ""} ${b.name || ""} ${b.phone || ""} ${b.email || ""} ${b.trip?.title || ""}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);

    const trips = cachedTrips
      .filter((t) =>
        `${t.title || ""} ${t.location || ""}`.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const captains = cachedCaptains
      .filter((c) =>
        `${c.name || ""} ${c.phone || ""} ${c.role || ""}`.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const custMap = new Map<string, any>();
    cachedBookings.forEach((b) => {
      const key = (b.email || b.phone || b.name || "").toLowerCase();
      if (!key || custMap.has(key)) return;
      if (`${b.name || ""} ${b.email || ""} ${b.phone || ""}`.toLowerCase().includes(q)) {
        custMap.set(key, { name: b.name, email: b.email, phone: b.phone });
      }
    });

    return {
      pages,
      bookings,
      trips,
      captains,
      customers: Array.from(custMap.values()).slice(0, 4),
    };
  }, [searchQuery, cachedBookings, cachedTrips, cachedCaptains]);

  // ⌘K shortcut focus & Escape close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
        ensureSearchData();
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchDataLoaded, searchLoading]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("isAdmin");
    navigate("/admin/login", { replace: true });
  };

  return (
    <header className="admin-topbar">
      {/* Mobile Toggle Button */}
      <button
        type="button"
        className="admin-topbar-icon-btn mobile-toggle-btn"
        onClick={onToggleSidebar}
        aria-label="Toggle Navigation"
      >
        <Menu size={20} />
      </button>

      {/* Mobile Compact Brand (hidden on desktop) */}
      <Link to="/admin" className="admin-mobile-brand">
        <img src={logo} alt="Traviska" className="admin-mobile-brand-logo" />
        <span className="admin-mobile-brand-title">Traviska</span>
      </Link>

      {/* Global Search Bar */}
      <div className="admin-search-wrapper" ref={searchRef} style={{ position: "relative" }}>
        <Search size={16} className="admin-search-icon" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onFocus={() => {
            setSearchOpen(true);
            ensureSearchData();
          }}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchOpen(true);
            ensureSearchData();
          }}
          className="admin-search-input"
          placeholder="Search bookings, trips, captains, customers..."
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
            style={{
              position: "absolute",
              right: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              border: "none",
              background: "transparent",
              color: "#64748b",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "2px",
            }}
          >
            <X size={14} />
          </button>
        ) : (
          <span className="admin-search-shortcut">⌘ K</span>
        )}

        {searchOpen && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              left: 0,
              right: 0,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "14px",
              boxShadow: "0 16px 32px rgba(15, 23, 42, 0.14)",
              zIndex: 80,
              maxHeight: "420px",
              overflowY: "auto",
              padding: "10px",
            }}
          >
            {searchLoading && !searchDataLoaded && (
              <div style={{ padding: "8px 10px", fontSize: "12px", color: "#64748b" }}>
                Loading bookings, trips & captains...
              </div>
            )}

            {searchResults.bookings.length > 0 && (
              <div style={{ marginBottom: "8px" }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", padding: "4px 8px" }}>
                  Bookings
                </div>
                {searchResults.bookings.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate("/admin/bookings");
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <Calendar size={14} color="#166534" />
                      <div style={{ overflow: "hidden" }}>
                        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}>
                          {b.bookingCode || "Booking"} • {b.name}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          {b.trip?.title || "Trip"} • {b.phone || b.email}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#15803d", flexShrink: 0 }}>
                      {b.status}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {searchResults.trips.length > 0 && (
              <div style={{ marginBottom: "8px" }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", padding: "4px 8px" }}>
                  Trips
                </div>
                {searchResults.trips.map((t) => (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate("/admin/trips");
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Mountain size={14} color="#0369a1" />
                      <div>
                        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}>{t.title}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{t.location}</div>
                      </div>
                    </div>
                    <ArrowRight size={13} color="#94a3b8" />
                  </button>
                ))}
              </div>
            )}

            {searchResults.captains.length > 0 && (
              <div style={{ marginBottom: "8px" }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", padding: "4px 8px" }}>
                  Captains
                </div>
                {searchResults.captains.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/admin/operations/captains/${c._id}`);
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Shield size={14} color="#b45309" />
                      <div>
                        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}>{c.name}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{c.role || "Captain"} • {c.phone}</div>
                      </div>
                    </div>
                    <ArrowRight size={13} color="#94a3b8" />
                  </button>
                ))}
              </div>
            )}

            {searchResults.customers.length > 0 && (
              <div style={{ marginBottom: "8px" }}>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", padding: "4px 8px" }}>
                  Customers
                </div>
                {searchResults.customers.map((cu, idx) => (
                  <button
                    key={`${cu.email}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate("/admin/customers");
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Users size={14} color="#475569" />
                      <div>
                        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}>{cu.name}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{cu.phone || cu.email}</div>
                      </div>
                    </div>
                    <ArrowRight size={13} color="#94a3b8" />
                  </button>
                ))}
              </div>
            )}

            {searchResults.pages.length > 0 && (
              <div>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", padding: "4px 8px" }}>
                  Quick Pages
                </div>
                {searchResults.pages.map((p) => (
                  <button
                    key={p.path}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(p.path);
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "7px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: "#0f172a",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <span>{p.label}</span>
                    <ArrowRight size={13} color="#94a3b8" />
                  </button>
                ))}
              </div>
            )}

            {searchQuery.trim() &&
              searchResults.bookings.length === 0 &&
              searchResults.trips.length === 0 &&
              searchResults.captains.length === 0 &&
              searchResults.customers.length === 0 &&
              searchResults.pages.length === 0 && (
                <div style={{ padding: "14px 10px", textAlign: "center", fontSize: "12px", color: "#64748b" }}>
                  No results found for "{searchQuery}".
                </div>
              )}
          </div>
        )}
      </div>

      {/* Topbar Actions */}
      <div className="admin-topbar-actions">
        {/* Notifications */}
        <div style={{ position: "relative" }} ref={notifRef}>
          <button
            type="button"
            className="admin-topbar-icon-btn"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            title="Refunds, Cancellations & Reschedule Alerts"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) fetchAlerts();
            }}
          >
            <Bell size={18} />
            {(notifCounts.unread > 0 ||
              notifCounts.pendingCancellations > 0 ||
              notifCounts.pendingReschedules > 0 ||
              notifCounts.pendingRefunds > 0 ||
              notifCounts.failedNotifications > 0 ||
              notifCounts.paymentIssues > 0) && (
              <span className="admin-notification-badge" />
            )}
          </button>

          {notifOpen && (
            <div
              className="admin-notif-popover"
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                marginTop: "8px",
                width: "310px",
                maxWidth: "calc(100vw - 24px)",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                boxShadow: "0 12px 24px rgba(0,0,0,0.12)",
                padding: "12px",
                zIndex: 120,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <strong style={{ fontSize: "13px", color: "#0e3820" }}>Actionable Alerts</strong>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate("/admin/booking-requests");
                  }}
                  style={{ border: "none", background: "none", color: "#15803d", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                >
                  View All
                </button>
              </div>
              <div style={{ fontSize: "12px", color: "#334155", display: "grid", gap: "4px", marginBottom: "8px" }}>
                {[
                  { label: "Pending Cancellations", value: notifCounts.pendingCancellations || 0, to: "/admin/booking-requests" },
                  { label: "Pending Reschedules", value: notifCounts.pendingReschedules || 0, to: "/admin/booking-requests" },
                  { label: "Pending Refunds", value: notifCounts.pendingRefunds || 0, to: "/admin/booking-requests" },
                  { label: "Failed Alerts", value: notifCounts.failedNotifications || 0, to: "/admin/booking-requests" },
                  { label: "Payment Issues (Needs Review)", value: notifCounts.paymentIssues || 0, to: "/admin/payments" },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate(item.to);
                    }}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "4px 6px",
                      borderRadius: "6px",
                      border: "none",
                      background: item.value > 0 ? "#fef2f2" : "transparent",
                      color: item.value > 0 ? "#991b1b" : "#334155",
                      cursor: "pointer",
                      fontSize: "12px",
                      textAlign: "left",
                    }}
                  >
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </button>
                ))}
              </div>
              {recentReqs.length > 0 ? (
                <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: "8px", display: "grid", gap: "6px", maxHeight: "220px", overflowY: "auto" }}>
                  {recentReqs.map((r) => (
                    <button
                      key={r._id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/admin/booking-requests");
                      }}
                      style={{ textAlign: "left", padding: "6px 8px", borderRadius: "6px", border: "none", background: "#f8fafc", cursor: "pointer", fontSize: "12px" }}
                    >
                      <div style={{ fontWeight: 600, color: "#0f172a" }}>{r.requestCode} — {r.requestType}</div>
                      <div style={{ color: "#64748b" }}>{r.bookingCode} • {r.status}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: "8px", fontSize: "12px", color: "#64748b", textAlign: "center" }}>
                  All caught up — no pending alerts.
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile Pill */}
        <div style={{ position: "relative" }} ref={dropdownRef}>
          <div
            className="admin-user-profile-pill"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <div className="admin-user-avatar">SK</div>
            <div className="admin-user-info">
              <span className="admin-user-name">Shailesh K.</span>
              <span className="admin-user-role">Super Admin</span>
            </div>
          </div>

          {dropdownOpen && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                marginTop: "8px",
                width: "180px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                padding: "6px",
                zIndex: 60,
              }}
            >
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "8px 12px",
                  border: "none",
                  background: "transparent",
                  color: "#b91c1c",
                  fontSize: "13px",
                  fontWeight: 500,
                  borderRadius: "6px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "#fee2e2")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Topbar;

