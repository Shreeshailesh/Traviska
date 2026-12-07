import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  IndianRupee,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { API_BASE_URL } from "../../../api";
import { StatCard } from "../../ui/StatCard";

interface CaptainCollectionItem {
  bookingId: string;
  bookingCode: string;
  customerName: string;
  tripTitle: string;
  captainId: string | null;
  captainName: string;
  collectedAmount: number;
  collectionMode: string;
  collectedAt: string;
  remittedToCompany: boolean;
  remittedAt: string | null;
  remittedReference: string;
}

export const CompanySettlements: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collections, setCollections] = useState<CaptainCollectionItem[]>([]);
  const [summary, setSummary] = useState({ pendingFromCaptains: 0, receivedFromCaptains: 0 });

  const [activeTripKey, setActiveTripKey] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "received">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [refInput, setRefInput] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchCollections = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE_URL}/admin/operations/captain-collections`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCollections(data.collections || []);
        if (data.summary) setSummary(data.summary);
      } else {
        setError(data.message || "Failed to load captain collections");
      }
    } catch {
      setError("Network error connecting to backend service");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const tripBuckets = useMemo(() => {
    const map = new Map<
      string,
      {
        tripKey: string;
        tripTitle: string;
        captainNames: Set<string>;
        totalCount: number;
        pendingAmount: number;
        pendingCount: number;
        receivedAmount: number;
        receivedCount: number;
      }
    >();

    collections.forEach((c) => {
      const key = String(c.tripTitle || "Untitled Trip").trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          tripKey: key,
          tripTitle: c.tripTitle || "Untitled Trip",
          captainNames: new Set<string>(),
          totalCount: 0,
          pendingAmount: 0,
          pendingCount: 0,
          receivedAmount: 0,
          receivedCount: 0,
        });
      }
      const b = map.get(key)!;
      if (c.captainName) b.captainNames.add(c.captainName);
      b.totalCount += 1;
      const amt = Number(c.collectedAmount || 0);
      if (c.remittedToCompany) {
        b.receivedAmount += amt;
        b.receivedCount += 1;
      } else {
        b.pendingAmount += amt;
        b.pendingCount += 1;
      }
    });

    return Array.from(map.values());
  }, [collections]);

  const activeTripBucket = useMemo(
    () => (activeTripKey ? tripBuckets.find((b) => b.tripKey === activeTripKey) || null : null),
    [tripBuckets, activeTripKey]
  );

  const visibleCollections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collections.filter((c) => {
      const key = String(c.tripTitle || "Untitled Trip").trim().toLowerCase();
      if (activeTripKey && key !== activeTripKey) return false;
      if (statusFilter === "pending" && c.remittedToCompany) return false;
      if (statusFilter === "received" && !c.remittedToCompany) return false;
      if (
        q &&
        !`${c.captainName} ${c.customerName} ${c.bookingCode} ${c.tripTitle} ${c.collectionMode}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [collections, activeTripKey, statusFilter, searchQuery]);

  const pendingCount = useMemo(
    () => collections.filter((c) => !c.remittedToCompany).length,
    [collections]
  );
  const receivedCount = useMemo(
    () => collections.filter((c) => c.remittedToCompany).length,
    [collections]
  );
  const totalCollected = summary.pendingFromCaptains + summary.receivedFromCaptains;

  const handleConfirmReceived = async (bookingId: string) => {
    setSavingId(bookingId);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE_URL}/admin/operations/captain-collections/${bookingId}/mark-received`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ reference: refInput.trim() }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setConfirmingId(null);
        setRefInput("");
        await fetchCollections(true);
      } else {
        alert(data.message || "Failed to mark received");
      }
    } catch {
      alert("Network error");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="admin-page-container">
      {/* Header */}
      <div className="admin-page-header">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="admin-page-title">Company Settlements (From Captains)</h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Building2 className="w-3 h-3" />
              Boarding Collections
            </span>
          </div>
          <p className="admin-page-subtitle">
            Track partial-payment balances collected by captains from travellers at boarding and confirm handover to Traviska.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchCollections(true)}
            disabled={refreshing}
            className="admin-btn admin-btn-secondary"
          >
            <RotateCcw size={15} className={refreshing ? "spin-icon" : ""} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 mb-4 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchCollections(true)}
            className="px-3 py-1 bg-red-600 text-white rounded-lg cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top 4 KPI Cards (Stay on top) */}
      <div className="admin-stats-grid">
        <StatCard
          icon={<Clock size={18} />}
          label="Pending from Captains"
          value={loading ? "..." : `₹${summary.pendingFromCaptains.toLocaleString("en-IN")}`}
          subtitle={`${pendingCount} ${pendingCount === 1 ? "collection" : "collections"} awaiting handover`}
          change={pendingCount > 0 ? `${pendingCount} Pending` : undefined}
          isPositive={pendingCount === 0}
          iconTheme="gold"
        />
        <StatCard
          icon={<CheckCircle2 size={18} />}
          label="Received by Company"
          value={loading ? "..." : `₹${summary.receivedFromCaptains.toLocaleString("en-IN")}`}
          subtitle={`${receivedCount} ${receivedCount === 1 ? "collection" : "collections"} settled`}
          iconTheme="green"
        />
        <StatCard
          icon={<IndianRupee size={18} />}
          label="Total Collected at Boarding"
          value={loading ? "..." : `₹${totalCollected.toLocaleString("en-IN")}`}
          subtitle={`Across ${collections.length} ${collections.length === 1 ? "booking" : "bookings"}`}
          iconTheme="blue"
        />
        <StatCard
          icon={<Wallet size={18} />}
          label="Trips with Collections"
          value={loading ? "..." : String(tripBuckets.length)}
          subtitle="Separated trip-wise below"
          iconTheme="default"
        />
      </div>

      {/* Trip-wise Selection Grid OR Selected Trip Detail */}
      {activeTripKey === null ? (
        <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-gray-900 tracking-tight">
                Select a Trip to View Captain Collections
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Each trip is separated so you can verify boarding cash/UPI collected by captains and mark it received by Traviska.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
              {tripBuckets.length} {tripBuckets.length === 1 ? "Trip" : "Trips"}
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-gray-500">Loading collections...</div>
          ) : tripBuckets.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-500">
              No boarding collections recorded by captains yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {tripBuckets.map((tb) => (
                <button
                  key={tb.tripKey}
                  type="button"
                  onClick={() => {
                    setActiveTripKey(tb.tripKey);
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                  className="text-left bg-white hover:bg-emerald-50/30 border border-gray-200 hover:border-emerald-300 rounded-2xl p-4 transition-all shadow-2xs hover:shadow-sm cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-gray-900">{tb.tripTitle}</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {tb.captainNames.size} {tb.captainNames.size === 1 ? "Captain" : "Captains"} • {tb.totalCount}{" "}
                        {tb.totalCount === 1 ? "Collection" : "Collections"}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold shrink-0">
                      Open <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-xs">
                    <div>
                      <div className="text-[10.5px] text-gray-500 uppercase font-semibold">Pending Handover</div>
                      <div className="font-bold text-amber-700">₹{tb.pendingAmount.toLocaleString("en-IN")}</div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-gray-500 uppercase font-semibold">Received by Company</div>
                      <div className="font-bold text-emerald-700">₹{tb.receivedAmount.toLocaleString("en-IN")}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Selected Trip Header Bar */}
          <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTripKey(null);
                  setConfirmingId(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Trips</span>
              </button>
              <div>
                <div className="text-sm font-extrabold text-gray-900">
                  {activeTripBucket?.tripTitle || "Selected Trip"}
                </div>
                <div className="text-xs text-gray-500">
                  {activeTripBucket?.captainNames.size || 0} Captain(s) • {activeTripBucket?.totalCount || 0} Collection(s)
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                Pending: ₹{(activeTripBucket?.pendingAmount || 0).toLocaleString("en-IN")}
              </span>
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold">
                Received: ₹{(activeTripBucket?.receivedAmount || 0).toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(["all", "pending", "received"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    statusFilter === tab
                      ? "bg-[#0d2b17] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {tab === "all" ? "All" : tab === "pending" ? "Pending Handover" : "Received by Company"}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search captain, traveller, booking..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          {/* Collections Table */}
          <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50/80 border-b border-gray-200/80 text-gray-600 font-semibold uppercase tracking-wider text-[10.5px]">
                  <tr>
                    <th className="px-5 py-3.5">Captain & Mode</th>
                    <th className="px-4 py-3.5">Traveller & Booking</th>
                    <th className="px-4 py-3.5">Collected On</th>
                    <th className="px-4 py-3.5 text-right">Amount Collected</th>
                    <th className="px-4 py-3.5">Handover Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleCollections.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-gray-500">
                        No collections match the current filter.
                      </td>
                    </tr>
                  ) : (
                    visibleCollections.map((c) => (
                      <tr key={c.bookingId} className="hover:bg-gray-50/60 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-gray-900">{c.captainName}</div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-medium text-[11px]">
                            {c.collectionMode}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-gray-900">{c.customerName}</div>
                          <div className="text-[11px] text-gray-500 font-mono">{c.bookingCode}</div>
                        </td>
                        <td className="px-4 py-3.5 text-gray-600">
                          {c.collectedAt
                            ? new Date(c.collectedAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right font-extrabold text-gray-900 text-sm">
                          ₹{Number(c.collectedAmount || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3.5">
                          {c.remittedToCompany ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Received by Company{c.remittedReference ? ` (${c.remittedReference})` : ""}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3.5 h-3.5" />
                              Pending Handover
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {c.remittedToCompany ? (
                            <span className="text-[11px] font-semibold text-gray-400">Completed</span>
                          ) : confirmingId === c.bookingId ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-2">
                              <input
                                type="text"
                                value={refInput}
                                onChange={(e) => setRefInput(e.target.value)}
                                placeholder="UTR / Cash note (optional)"
                                className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg w-44 focus:outline-none focus:border-emerald-700"
                              />
                              <button
                                type="button"
                                disabled={savingId === c.bookingId}
                                onClick={() => handleConfirmReceived(c.bookingId)}
                                className="px-3 py-1.5 bg-[#0d2b17] hover:bg-[#164e23] text-white font-bold rounded-lg text-xs cursor-pointer"
                              >
                                {savingId === c.bookingId ? "Saving..." : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingId(null);
                                  setRefInput("");
                                }}
                                className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmingId(c.bookingId);
                                setRefInput("");
                              }}
                              className="px-3.5 py-2 bg-[#0d2b17] hover:bg-[#164e23] text-white font-bold rounded-xl text-xs cursor-pointer transition-colors shadow-2xs"
                            >
                              Mark as Received
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanySettlements;
