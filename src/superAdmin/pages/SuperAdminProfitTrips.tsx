import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  TrendingUp,
  IndianRupee,
  Compass,
  CheckCircle2,
  XCircle,
  Clock,
  Receipt,
  Users,
  RefreshCw,
  Search,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { API_BASE_URL } from "../../api";
import { getSuperAdminToken, clearSuperAdminAuth } from "../authHelper";

interface SeriesPoint {
  key: string;
  label: string;
  revenue: number;
  refunds: number;
  expenses: number;
  captainFees: number;
  netProfit: number;
  bookings: number;
}

interface TripCaptainTag {
  id: string;
  name: string;
  role: string;
  fee: number;
  payoutStatus: string;
}

interface TripBreakdownRow {
  slotId: string;
  tripId: string;
  tripTitle: string;
  location: string;
  isPrivate: boolean;
  date: string;
  status: string;
  totalSlots: number;
  bookedSlots: number;
  bookingsCount: number;
  cancelledBookingsCount: number;
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  expenses: number;
  captainFees: number;
  netProfit: number;
  captains: TripCaptainTag[];
}

interface CaptainSummaryRow {
  captainId: string;
  name: string;
  phone: string;
  role: string;
  status: string;
  tripsAssigned: number;
  tripsCompleted: number;
  tripsUpcoming: number;
  tripsCancelled: number;
  totalFee: number;
  payoutPaid: number;
  payoutPending: number;
  expensesLogged: number;
}

interface ProfitAnalyticsResponse {
  success: boolean;
  tripsSummary: {
    totalTemplates: number;
    totalDepartures: number;
    catalogDepartures: number;
    privateDepartures: number;
    completedTrips: number;
    inProgressTrips: number;
    upcomingTrips: number;
    cancelledTrips: number;
    confirmedBookings: number;
    cancelledBookings: number;
  };
  financials: {
    grossRevenue: number;
    refundedAmount: number;
    netRevenue: number;
    tripExpenses: number;
    captainFees: number;
    totalDeductions: number;
    netProfit: number;
    profitMarginPct: number;
  };
  series: SeriesPoint[];
  tripBreakdown: TripBreakdownRow[];
  captainSummary: CaptainSummaryRow[];
}

const formatINR = (value: number) => {
  const num = Number(value) || 0;
  const abs = Math.abs(Math.round(num));
  const formatted = `₹${abs.toLocaleString("en-IN")}`;
  return num < 0 ? `-${formatted}` : formatted;
};

export function SuperAdminProfitTrips() {
  const navigate = useNavigate();
  const [data, setData] = useState<ProfitAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [granularity, setGranularity] = useState<"date" | "week" | "month">("date");
  const [tripType, setTripType] = useState<"all" | "catalog" | "private">("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"trips" | "captains">("trips");
  const [tripStatusFilter, setTripStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = getSuperAdminToken();
      if (!token) {
        navigate("/super-admin/login");
        return;
      }
      const res = await axios.get<ProfitAnalyticsResponse>(
        `${API_BASE_URL}/api/super-admin/profit-analytics`,
        {
          headers: { Authorization: `Bearer ${token}` },
          params: {
            granularity,
            tripType,
            ...(startDate ? { startDate } : {}),
            ...(endDate ? { endDate } : {}),
          },
        }
      );
      if (res.data?.success) {
        setData(res.data);
      } else {
        setError("Failed to load profit & trips analytics.");
      }
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        clearSuperAdminAuth();
        navigate("/super-admin/login");
      } else {
        setError(err.response?.data?.message || "Failed to load profit & trips analytics.");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, granularity, tripType, startDate, endDate]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const filteredTrips = useMemo(() => {
    if (!data?.tripBreakdown) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.tripBreakdown.filter((row) => {
      if (tripStatusFilter !== "all" && row.status.toLowerCase() !== tripStatusFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const capMatch = row.captains.some((c) => c.name.toLowerCase().includes(q));
      return (
        row.tripTitle.toLowerCase().includes(q) ||
        row.location.toLowerCase().includes(q) ||
        capMatch
      );
    });
  }, [data, tripStatusFilter, searchQuery]);

  const filteredCaptains = useMemo(() => {
    if (!data?.captainSummary) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.captainSummary;
    return data.captainSummary.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  const series = data?.series || [];
  const maxChartVal = Math.max(
    1,
    ...series.map((s) => Math.max(s.revenue, Math.abs(s.netProfit), s.expenses + s.captainFees))
  );
  const hoveredPoint = series.find((s) => s.key === hoveredKey) || null;

  const statusBadgeStyle = (status: string): React.CSSProperties => {
    const s = status.toLowerCase();
    if (s === "completed") return { background: "#dcfce7", color: "#15803d" };
    if (s === "cancelled") return { background: "#fee2e2", color: "#b91c1c" };
    if (s === "in progress") return { background: "#dbeafe", color: "#1d4ed8" };
    return { background: "#fef3c7", color: "#b45309" };
  };

  const ts = data?.tripsSummary;
  const fin = data?.financials;

  return (
    <div className="sa-dashboard-root" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {error && (
        <div className="sa-error-banner" role="alert">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="sa-action-btn sa-action-btn-primary"
            style={{ padding: "7px 14px", fontSize: "12.5px" }}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Header & Filter Bar */}
      <div
        className="sa-card"
        style={{
          padding: "18px 22px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#0f172a" }}>
              Profit & Trips
            </h2>
            <p style={{ margin: "3px 0 0", fontSize: "13px", color: "#64748b" }}>
              Trips created, completed and cancelled, net profit after expenses, and captain fees.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            disabled={loading}
            className="sa-action-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "7px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#0f172a",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            paddingTop: "12px",
            borderTop: "1px solid #f1f5f9",
          }}
        >
          {/* Trip Type Tabs */}
          <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "9px", gap: "3px" }}>
            {(
              [
                { id: "all", label: "All Trips" },
                { id: "catalog", label: "Catalog" },
                { id: "private", label: "Private" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTripType(t.id)}
                style={{
                  padding: "6px 13px",
                  borderRadius: "7px",
                  border: "none",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  background: tripType === t.id ? "#0e3820" : "transparent",
                  color: tripType === t.id ? "#ffffff" : "#475569",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Date Range + Granularity */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Calendar size={14} color="#64748b" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date"
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12.5px",
                  color: "#0f172a",
                  background: "#fff",
                }}
              />
              <span style={{ fontSize: "12px", color: "#64748b" }}>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date"
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12.5px",
                  color: "#0f172a",
                  background: "#fff",
                }}
              />
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#475569",
                    cursor: "pointer",
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "9px", gap: "3px" }}>
              {(["date", "week", "month"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "7px",
                    border: "none",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    background: granularity === g ? "#0e3820" : "transparent",
                    color: granularity === g ? "#ffffff" : "#475569",
                    textTransform: "capitalize",
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Financial Summary */}
      <div className="sa-kpi-grid">
        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#eff6ff", color: "#1d4ed8" }}>
            <IndianRupee size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Gross Revenue</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{formatINR(fin?.grossRevenue ?? 0)}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              Net after refunds: {formatINR(fin?.netRevenue ?? 0)}
            </div>
          </div>
        </div>

        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#fff7ed", color: "#c2410c" }}>
            <Receipt size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Expenses & Refunds</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">
                  {formatINR((fin?.tripExpenses ?? 0) + (fin?.refundedAmount ?? 0))}
                </span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              Trips {formatINR(fin?.tripExpenses ?? 0)} · Refunds {formatINR(fin?.refundedAmount ?? 0)}
            </div>
          </div>
        </div>

        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#f5f3ff", color: "#6d28d9" }}>
            <Users size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Captain Fees</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{formatINR(fin?.captainFees ?? 0)}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {data?.captainSummary?.length ?? 0} trip captains
            </div>
          </div>
        </div>

        <div
          className="sa-card sa-kpi-card sa-kpi-premium"
          style={{
            borderColor: (fin?.netProfit ?? 0) >= 0 ? "#bbf7d0" : "#fecaca",
          }}
        >
          <div
            className="sa-kpi-icon-box"
            style={{
              background: (fin?.netProfit ?? 0) >= 0 ? "#dcfce7" : "#fee2e2",
              color: (fin?.netProfit ?? 0) >= 0 ? "#15803d" : "#b91c1c",
            }}
          >
            <TrendingUp size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Net Profit</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span
                  className="sa-kpi-number"
                  style={{ color: (fin?.netProfit ?? 0) >= 0 ? "#15803d" : "#b91c1c" }}
                >
                  {formatINR(fin?.netProfit ?? 0)}
                </span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {fin?.profitMarginPct ?? 0}% margin after all deductions
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Trips Overview */}
      <div className="sa-kpi-grid">
        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#ecfdf5", color: "#047857" }}>
            <Compass size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Trips Created</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{ts?.totalDepartures ?? 0}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {ts?.catalogDepartures ?? 0} catalog · {ts?.privateDepartures ?? 0} private
            </div>
          </div>
        </div>

        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#dcfce7", color: "#15803d" }}>
            <CheckCircle2 size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Completed</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{ts?.completedTrips ?? 0}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {ts?.inProgressTrips ?? 0} in progress
            </div>
          </div>
        </div>

        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#fef3c7", color: "#b45309" }}>
            <Clock size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Upcoming</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{ts?.upcomingTrips ?? 0}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {ts?.confirmedBookings ?? 0} confirmed bookings
            </div>
          </div>
        </div>

        <div className="sa-card sa-kpi-card sa-kpi-premium">
          <div className="sa-kpi-icon-box" style={{ background: "#fee2e2", color: "#b91c1c" }}>
            <XCircle size={20} />
          </div>
          <div className="sa-kpi-info">
            <div className="sa-kpi-label">Cancelled</div>
            <div className="sa-kpi-value-row">
              {loading && !data ? (
                <span className="sa-skeleton sa-skeleton-num" />
              ) : (
                <span className="sa-kpi-number">{ts?.cancelledTrips ?? 0}</span>
              )}
            </div>
            <div className="sa-kpi-subtext">
              {ts?.cancelledBookings ?? 0} cancelled bookings
            </div>
          </div>
        </div>
      </div>

      {/* Chart Card */}
      <div className="sa-card sa-panel-card">
        <div className="sa-panel-header" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h3 className="sa-panel-title">Revenue & Net Profit</h3>
            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
              {hoveredPoint
                ? `${hoveredPoint.label} — Revenue: ${formatINR(hoveredPoint.revenue)} · Expenses & Fees: ${formatINR(
                    hoveredPoint.expenses + hoveredPoint.captainFees
                  )} · Refunds: ${formatINR(hoveredPoint.refunds)} · Net Profit: ${formatINR(
                    hoveredPoint.netProfit
                  )}`
                : `Grouped by ${granularity} · Peak: ${formatINR(maxChartVal)}`}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "12px", color: "#475569" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#0e3820" }} />
              Revenue
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#f59e0b" }} />
              Expenses & Fees
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#16a34a" }} />
              Net Profit
            </span>
          </div>
        </div>

        {series.length === 0 ? (
          <div
            style={{
              height: "180px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#94a3b8",
              border: "1px dashed #cbd5e1",
              borderRadius: "10px",
              fontSize: "13px",
            }}
          >
            No financial data in selected date range
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: "8px",
              height: "200px",
              padding: "16px 12px 8px",
              borderTop: "1px solid #f1f5f9",
              borderBottom: "1px solid #e2e8f0",
              overflowX: "auto",
            }}
          >
            {series.map((pt) => {
              const revH = pt.revenue > 0 ? Math.max(8, Math.round((pt.revenue / maxChartVal) * 145)) : 2;
              const expTotal = pt.expenses + pt.captainFees;
              const expH = expTotal > 0 ? Math.max(6, Math.round((expTotal / maxChartVal) * 145)) : 2;
              const profH =
                Math.abs(pt.netProfit) > 0
                  ? Math.max(8, Math.round((Math.abs(pt.netProfit) / maxChartVal) * 145))
                  : 2;
              const isActive = hoveredKey === pt.key;

              return (
                <div
                  key={pt.key}
                  onMouseEnter={() => setHoveredKey(pt.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  style={{
                    flex: "1 0 48px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    padding: "4px 2px",
                    borderRadius: "8px",
                    background: isActive ? "#f8fafc" : "transparent",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "148px" }}>
                    <div
                      style={{
                        width: 10,
                        height: revH,
                        background: "#0e3820",
                        borderRadius: "3px 3px 0 0",
                        opacity: pt.revenue > 0 ? 1 : 0.15,
                      }}
                    />
                    <div
                      style={{
                        width: 10,
                        height: expH,
                        background: "#f59e0b",
                        borderRadius: "3px 3px 0 0",
                        opacity: expTotal > 0 ? 1 : 0.15,
                      }}
                    />
                    <div
                      style={{
                        width: 10,
                        height: profH,
                        background: pt.netProfit >= 0 ? "#16a34a" : "#dc2626",
                        borderRadius: "3px 3px 0 0",
                        opacity: pt.netProfit !== 0 ? 1 : 0.15,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: "11px", color: "#64748b", whiteSpace: "nowrap", fontWeight: 500 }}>
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Table Card */}
      <div className="sa-card sa-panel-card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "inline-flex", background: "#f1f5f9", padding: "3px", borderRadius: "9px", gap: "4px" }}>
            <button
              type="button"
              onClick={() => setActiveTab("trips")}
              style={{
                padding: "7px 14px",
                borderRadius: "7px",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                background: activeTab === "trips" ? "#0e3820" : "transparent",
                color: activeTab === "trips" ? "#ffffff" : "#475569",
              }}
            >
              Trip-by-Trip Breakdown ({filteredTrips.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("captains")}
              style={{
                padding: "7px 14px",
                borderRadius: "7px",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                background: activeTab === "captains" ? "#0e3820" : "transparent",
                color: activeTab === "captains" ? "#ffffff" : "#475569",
              }}
            >
              Trip Captains ({filteredCaptains.length})
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {activeTab === "trips" && (
              <select
                value={tripStatusFilter}
                onChange={(e) => setTripStatusFilter(e.target.value)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  background: "#fff",
                  color: "#0f172a",
                }}
              >
                <option value="all">All Statuses</option>
                <option value="Completed">Completed</option>
                <option value="Scheduled">Upcoming</option>
                <option value="In Progress">In Progress</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            )}

            <div style={{ position: "relative" }}>
              <Search
                size={14}
                color="#94a3b8"
                style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === "trips" ? "Search trip or captain..." : "Search captain..."}
                style={{
                  padding: "7px 12px 7px 30px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  minWidth: "200px",
                  color: "#0f172a",
                }}
              />
            </div>
          </div>
        </div>

        {activeTab === "trips" ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e2e8f0", textAlign: "left", color: "#64748b", fontSize: "12px" }}>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Trip</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Date</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Status</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Seats</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Revenue</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Expenses</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Captain Fee</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Net Profit</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Captains</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrips.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: "28px", textAlign: "center", color: "#94a3b8" }}>
                      No trips found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredTrips.map((row) => (
                    <tr key={row.slotId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "12px 8px" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.tripTitle}</div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>
                          {row.location || "—"} · {row.isPrivate ? "Private" : "Catalog"}
                        </div>
                      </td>
                      <td style={{ padding: "12px 8px", whiteSpace: "nowrap", color: "#334155" }}>
                        {row.date
                          ? new Date(row.date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td style={{ padding: "12px 8px" }}>
                        <span
                          style={{
                            ...statusBadgeStyle(row.status),
                            padding: "3px 9px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td style={{ padding: "12px 8px", color: "#334155" }}>
                        <div>
                          {row.bookedSlots}/{row.totalSlots}
                        </div>
                        {row.cancelledBookingsCount > 0 && (
                          <div style={{ fontSize: "11px", color: "#b91c1c" }}>
                            {row.cancelledBookingsCount} cancelled
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 600, color: "#0f172a" }}>
                        {formatINR(row.grossRevenue)}
                        {row.refundedAmount > 0 && (
                          <div style={{ fontSize: "11px", color: "#b91c1c", fontWeight: 500 }}>
                            -{formatINR(row.refundedAmount)} ref
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", color: "#c2410c" }}>
                        {formatINR(row.expenses)}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", color: "#6d28d9" }}>
                        {formatINR(row.captainFees)}
                      </td>
                      <td
                        style={{
                          padding: "12px 8px",
                          textAlign: "right",
                          fontWeight: 700,
                          color: row.netProfit >= 0 ? "#15803d" : "#b91c1c",
                        }}
                      >
                        {formatINR(row.netProfit)}
                      </td>
                      <td style={{ padding: "12px 8px", color: "#475569", fontSize: "12px" }}>
                        {row.captains.length === 0
                          ? "Unassigned"
                          : row.captains.map((c) => `${c.name} (${formatINR(c.fee)})`).join(", ")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e2e8f0", textAlign: "left", color: "#64748b", fontSize: "12px" }}>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Captain</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600 }}>Role</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "center" }}>Assigned</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "center" }}>Done</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "center" }}>Upcoming</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "center" }}>Cancelled</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Total Fee</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Paid</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Pending</th>
                  <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Expenses</th>
                </tr>
              </thead>
              <tbody>
                {filteredCaptains.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ padding: "28px", textAlign: "center", color: "#94a3b8" }}>
                      No trip captains found.
                    </td>
                  </tr>
                ) : (
                  filteredCaptains.map((cap) => (
                    <tr key={cap.captainId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "12px 8px" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{cap.name}</div>
                        <div style={{ fontSize: "11.5px", color: "#64748b" }}>{cap.phone || "—"}</div>
                      </td>
                      <td style={{ padding: "12px 8px", color: "#334155" }}>
                        <div>{cap.role}</div>
                        <div style={{ fontSize: "11px", color: cap.status === "Active" ? "#15803d" : "#64748b" }}>
                          {cap.status}
                        </div>
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center", fontWeight: 600 }}>
                        {cap.tripsAssigned}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center", color: "#15803d", fontWeight: 600 }}>
                        {cap.tripsCompleted}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center", color: "#b45309", fontWeight: 600 }}>
                        {cap.tripsUpcoming}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "center", color: "#b91c1c", fontWeight: 600 }}>
                        {cap.tripsCancelled}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 600, color: "#0f172a" }}>
                        {formatINR(cap.totalFee)}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", color: "#15803d" }}>
                        {formatINR(cap.payoutPaid)}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", color: "#b45309", fontWeight: 600 }}>
                        {formatINR(cap.payoutPending)}
                      </td>
                      <td style={{ padding: "12px 8px", textAlign: "right", color: "#475569" }}>
                        {formatINR(cap.expensesLogged)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SuperAdminProfitTrips;
