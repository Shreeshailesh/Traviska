
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, ChevronRight, User, LogOut, LayoutDashboard, ChevronDown, Bell, Tag, Copy, Check, Calendar, CreditCard } from "lucide-react";
import { API_BASE_URL } from "../api";
import "./Navbar.css";

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customer, setCustomer] = useState<{ id?: string; name?: string; phone?: string; photoUrl?: string } | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [offers, setOffers] = useState<any[]>([]);
  const [tripUpdates, setTripUpdates] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string>("");
  const [notifSeenCount, setNotifSeenCount] = useState<number>(() => {
    const saved = Number(localStorage.getItem("traviska_notif_seen_count") || 0);
    return Number.isFinite(saved) ? saved : 0;
  });
  const userDropdownRef = useRef<HTMLDivElement>(null);
  const desktopNotifRef = useRef<HTMLDivElement>(null);
  const mobileNotifRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Sync customer auth state from localStorage on route changes
  useEffect(() => {
    const syncCustomer = () => {
      const token = localStorage.getItem("customerToken");
      const stored = localStorage.getItem("customer");
      if (token && stored) {
        try {
          const parsed = JSON.parse(stored);
          const storedAvatar = localStorage.getItem("customerAvatar");
          setCustomer({ ...parsed, photoUrl: parsed.photoUrl || storedAvatar || "" });
        } catch {
          setCustomer({ phone: "Traveller" });
        }
      } else {
        setCustomer(null);
      }
    };

    syncCustomer();
    setMenuOpen(false);
    setUserDropdownOpen(false);
    setNotifOpen(false);

    window.addEventListener("storage", syncCustomer);
    window.addEventListener("traviska-avatar-updated", syncCustomer);
    return () => {
      window.removeEventListener("storage", syncCustomer);
      window.removeEventListener("traviska-avatar-updated", syncCustomer);
    };
  }, [location.pathname]);

  // Load active offers & personal booking/trip updates for notification bell
  const fetchUserNotifications = async () => {
    try {
      const offersReq = axios.get(`${API_BASE_URL}/coupons/available`);
      const token = localStorage.getItem("customerToken");
      const bookingsReq = token
        ? axios
            .get(`${API_BASE_URL}/customer/bookings`, {
              headers: { Authorization: `Bearer ${token}` },
            })
            .catch(() => null)
        : Promise.resolve(null);

      const [offersRes, bookingsRes] = await Promise.all([offersReq, bookingsReq]);
      if (offersRes?.data?.success && Array.isArray(offersRes.data.offers)) {
        setOffers(offersRes.data.offers);
      }

      const bookings = bookingsRes?.data?.bookings || bookingsRes?.data?.data || [];
      if (Array.isArray(bookings)) {
        const updates: any[] = [];
        const now = Date.now();
        bookings.forEach((b: any) => {
          const tripTitle = b.trip?.title || b.tripTitle || "Your Trip";
          const code = b.bookingCode || "";
          const total = Number(b.total || 0);
          const paid = Number(b.paidAmount || 0);
          const due = Math.max(0, total - paid);
          if (b.status !== "Cancelled" && b.paymentStatus !== "Paid" && due > 0) {
            updates.push({
              id: `due-${b._id}`,
              type: "payment",
              title: `Balance Due: ₹${due.toLocaleString("en-IN")}`,
              subtitle: `${tripTitle}${code ? ` (${code})` : ""} — Complete payment in My Trips`,
            });
          }
          if (b.refundStatus === "Pending" || b.cancellationStatus === "Pending" || b.rescheduleStatus === "Pending") {
            updates.push({
              id: `req-${b._id}`,
              type: "update",
              title: "Booking Request Update",
              subtitle: `${tripTitle}${code ? ` (${code})` : ""} has an active request`,
            });
          } else if (b.status === "Confirmed" && b.departureDate) {
            const depMs = new Date(b.departureDate).getTime();
            const daysAway = Math.ceil((depMs - now) / (1000 * 60 * 60 * 24));
            if (daysAway >= 0 && daysAway <= 14) {
              updates.push({
                id: `trip-${b._id}`,
                type: "trip",
                title: daysAway === 0 ? "Trip Departs Today!" : `Trip in ${daysAway} day${daysAway === 1 ? "" : "s"}`,
                subtitle: `${tripTitle}${code ? ` (${code})` : ""}`,
              });
            }
          }
        });
        setTripUpdates(updates);
      } else {
        setTripUpdates([]);
      }
    } catch {
      // Ignore transient network errors
    }
  };

  useEffect(() => {
    fetchUserNotifications();
  }, [location.pathname, customer?.id]);

  // Click outside to close customer & notification dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setUserDropdownOpen(false);
      }
      const inDesktopNotif = desktopNotifRef.current && desktopNotifRef.current.contains(target);
      const inMobileNotif = mobileNotifRef.current && mobileNotifRef.current.contains(target);
      if (!inDesktopNotif && !inMobileNotif) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalNotifCount = offers.length + tripUpdates.length;
  const unreadNotifCount = Math.max(0, totalNotifCount - notifSeenCount);

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setUserDropdownOpen(false);
    if (next) {
      fetchUserNotifications();
      setNotifSeenCount(totalNotifCount);
      localStorage.setItem("traviska_notif_seen_count", String(totalNotifCount));
    }
  };

  const handleCopyCoupon = (code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(""), 1800);
  };

  const renderNotificationsPopover = (alignRight = true) => (
    <div className={`nav-notif-popover ${alignRight ? "align-right" : ""}`}>
      <div className="nav-notif-header">
        <span>Offers &amp; Updates</span>
        <span className="nav-notif-count-pill">{totalNotifCount}</span>
      </div>

      <div className="nav-notif-body">
        {tripUpdates.length > 0 && (
          <div className="nav-notif-section">
            <div className="nav-notif-section-title">Trip &amp; Booking Updates</div>
            {tripUpdates.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-notif-item"
                onClick={() => {
                  setNotifOpen(false);
                  navigate("/customer/dashboard");
                }}
              >
                <div className="nav-notif-item-icon">
                  {item.type === "payment" ? <CreditCard size={15} /> : <Calendar size={15} />}
                </div>
                <div className="nav-notif-item-content">
                  <div className="nav-notif-item-title">{item.title}</div>
                  <div className="nav-notif-item-sub">{item.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="nav-notif-section">
          <div className="nav-notif-section-title">Active Offers &amp; Coupons</div>
          {offers.length > 0 ? (
            offers.map((offer) => (
              <div key={offer.id || offer.code} className="nav-notif-offer-card">
                <div className="nav-notif-offer-left">
                  <div className="nav-notif-offer-badge">
                    <Tag size={12} />
                    <span>{offer.code}</span>
                  </div>
                  <div className="nav-notif-offer-desc">
                    <strong>{offer.shortDescription}</strong>
                    {offer.minBookingAmount > 0 ? ` • Min ₹${Number(offer.minBookingAmount).toLocaleString("en-IN")}` : ""}
                  </div>
                  {offer.validUntil && (
                    <div className="nav-notif-offer-valid">Valid till {offer.validUntil}</div>
                  )}
                </div>
                <button
                  type="button"
                  className="nav-notif-copy-btn"
                  onClick={() => handleCopyCoupon(offer.code)}
                  title="Copy coupon code"
                >
                  {copiedCode === offer.code ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedCode === offer.code ? "Copied" : "Copy"}</span>
                </button>
              </div>
            ))
          ) : (
            <div className="nav-notif-empty">
              No active promo offers right now. Check out our upcoming trips!
            </div>
          )}
        </div>
      </div>

      <div className="nav-notif-footer">
        <Link
          to="/trips"
          className="nav-notif-footer-link"
          onClick={() => setNotifOpen(false)}
        >
          Explore Trips <ChevronRight size={14} />
        </Link>
        {customer && (
          <Link
            to="/customer/dashboard"
            className="nav-notif-footer-link"
            onClick={() => setNotifOpen(false)}
          >
            My Trips <ChevronRight size={14} />
          </Link>
        )}
      </div>
    </div>
  );

  const handleLogout = async () => {
    try {
      const [{ signOut }, { auth }] = await Promise.all([
        import("firebase/auth"),
        import("../firebase"),
      ]);
      await signOut(auth);
    } catch (e) {
      console.warn("Firebase signout error:", e);
    }
    localStorage.removeItem("customerToken");
    localStorage.removeItem("customer");
    setCustomer(null);
    setUserDropdownOpen(false);
    setMenuOpen(false);
    navigate("/");
  };

  const handleSearch = () => {
    setMenuOpen(false);
    setNotifOpen(false);
    setUserDropdownOpen(false);
    if (searchQuery.trim()) {
      navigate(`/trips?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate("/trips");
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const isTransparentPage =
    location.pathname === "/about" ||
    location.pathname === "/contact";

  const isTransparent =
    location.pathname === "/" ||
    isTransparentPage ||
    location.pathname === "/customer/dashboard";

  return (
    <nav
      className={`navbar ${scrolled ? "scrolled" : ""} ${
        isTransparent && !scrolled ? "navbar-transparent" : ""
      } ${isTransparentPage ? "navbar-transparent-page" : ""}`.trim()}
    >
      {/* LOGO */}
      <Link to="/" className="logo-section">
        <img
          src="/favicon-512x512.png"
          alt="Traviska"
          width={44}
          height={44}
          className="logo-img"
        />
        <span className="logo-divider" />
        <span className="logo-text">TRAVISKA</span>
      </Link>

      {/* SEARCH BAR - desktop */}
      <div className="nav-search-bar">
        <Search size={18} className="nav-search-icon" />
        <input
          type="text"
          aria-label="Search destinations"
          placeholder="Search destinations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          className="nav-search-input"
        />
        <button
          type="button"
          className="nav-search-btn"
          onClick={handleSearch}
        >
          Search Trips <ChevronRight size={16} />
        </button>
      </div>

      {/* MOBILE ACTIONS & HAMBURGER */}
      <div className="nav-mobile-right-actions">
        <div className="nav-notif-wrap" ref={mobileNotifRef}>
          <button
            type="button"
            className="nav-mobile-bell-wrap"
            title="Offers & Notifications"
            aria-label="Offers & Notifications"
            aria-expanded={notifOpen}
            onClick={toggleNotifications}
          >
            <Bell size={21} color="#ffffff" strokeWidth={2} />
            {unreadNotifCount > 0 && <span className="nav-bell-dot">{unreadNotifCount}</span>}
          </button>
          {notifOpen && renderNotificationsPopover(true)}
        </div>
        <button
          type="button"
          className={`menu-toggle ${customer && !menuOpen ? "menu-toggle-avatar" : ""}`}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="traviska-nav-links"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? (
            "✕"
          ) : customer ? (
            customer.photoUrl ? (
              <img
                src={customer.photoUrl}
                alt=""
                style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
              />
            ) : (
              <User size={19} color="#ffffff" />
            )
          ) : (
            "☰"
          )}
        </button>
      </div>

      {/* NAV LINKS */}
      <div
        id="traviska-nav-links"
        className={`nav-links ${menuOpen ? "open" : ""}`}
      >
        {menuOpen && (
          <div className="mobile-search-bar">
            <Search size={17} className="nav-search-icon" />
            <input
              type="text"
              placeholder="Search destinations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="nav-search-input"
            />
            <button
              type="button"
              className="nav-search-btn"
              onClick={handleSearch}
            >
              Search <ChevronRight size={15} />
            </button>
          </div>
        )}

        <Link
          to="/"
          className={location.pathname === "/" ? "nav-active" : ""}
          onClick={() => setMenuOpen(false)}
        >
          Home
        </Link>

        <Link
          to="/trips"
          className={location.pathname === "/trips" ? "nav-active" : ""}
          onClick={() => setMenuOpen(false)}
        >
          Trips
        </Link>

        <Link
          to="/about"
          className={location.pathname === "/about" ? "nav-active" : ""}
          onClick={() => setMenuOpen(false)}
        >
          About
        </Link>

        <Link
          to="/contact"
          className={location.pathname === "/contact" ? "nav-active" : ""}
          onClick={() => setMenuOpen(false)}
        >
          Contact
        </Link>

        {/* CUSTOMER AUTHENTICATION (Desktop) */}
        <div className="nav-desktop-auth">
          <div className="nav-notif-wrap" ref={desktopNotifRef}>
            <button
              type="button"
              className="nav-desktop-bell-btn"
              title="Offers & Notifications"
              aria-label="Offers & Notifications"
              aria-expanded={notifOpen}
              onClick={toggleNotifications}
            >
              <Bell size={18} strokeWidth={2} />
              {unreadNotifCount > 0 && <span className="nav-bell-dot">{unreadNotifCount}</span>}
            </button>
            {notifOpen && renderNotificationsPopover(true)}
          </div>
          {customer ? (
            <div className="nav-customer-menu-wrap" ref={userDropdownRef}>
              <button
                type="button"
                className="nav-customer-pill"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-expanded={userDropdownOpen}
              >
                <div className="nav-customer-avatar">
                  {customer.photoUrl ? (
                    <img
                      src={customer.photoUrl}
                      alt=""
                      style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
                    />
                  ) : (
                    <User size={15} />
                  )}
                </div>
                <span className="nav-customer-name">
                  {customer.name && customer.name !== "Customer"
                    ? customer.name.split(" ")[0]
                    : customer.phone || "Account"}
                </span>
                <ChevronDown size={14} className={`nav-customer-arrow ${userDropdownOpen ? "open" : ""}`} />
              </button>

              {userDropdownOpen && (
                <div className="nav-customer-dropdown">
                  <div className="nav-dropdown-profile-header">
                    <span className="nav-dropdown-title">
                      {customer.name && customer.name !== "Customer" ? customer.name : "Traveller"}
                    </span>
                    <span className="nav-dropdown-phone">{customer.phone}</span>
                  </div>
                  <Link
                    to="/customer/dashboard"
                    className="nav-dropdown-link"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <LayoutDashboard size={15} />
                    <span>Dashboard &amp; Bookings</span>
                  </Link>
                  <button
                    type="button"
                    className="nav-dropdown-link nav-dropdown-logout"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="nav-customer-login-btn"
              onClick={() => setMenuOpen(false)}
            >
              <User size={15} />
              <span>Traveller Login / Register</span>
            </Link>
          )}
        </div>

        {/* CUSTOMER SECTION IN MOBILE MENU */}
        {menuOpen && (
          <div className="nav-mobile-auth-section">
            {customer ? (
              <>
                <div className="mobile-auth-user-info">
                  <User size={16} color="#a8e063" />
                  <span>{customer.name && customer.name !== "Customer" ? customer.name : customer.phone}</span>
                </div>
                <Link
                  to="/customer/dashboard"
                  className="mobile-auth-link"
                  onClick={() => setMenuOpen(false)}
                >
                  <LayoutDashboard size={16} />
                  <span>My Dashboard &amp; Bookings</span>
                </Link>
                <button
                  type="button"
                  className="mobile-auth-link mobile-logout-btn"
                  onClick={handleLogout}
                >
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="mobile-auth-login-cta"
                onClick={() => setMenuOpen(false)}
              >
                <User size={16} />
                <span>Traveller Login / Register</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
