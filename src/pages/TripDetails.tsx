import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { SEO } from "../components/SEO";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Users,
  Activity,
  Leaf,
  Camera,
  ArrowRight,
  ShieldCheck,
  Info,
  MessageCircle,
  X,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { API_BASE_URL } from "../api";
import TripDetailSections from "../components/TripDetailSections";
import {
  TitleBrush,
} from "../components/HomeIllustrations";
import "./TripDetails.css";

// Sample expedition photos matching Image 3 if trip has no photos attached
const FALLBACK_MOMENTS = [
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1539635278303-d4002c07eae3?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1533105079780-92b9be482077?w=800&auto=format&fit=crop&q=80",
];

function TripDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Seamless zero-flash state initialization from server-rendered initial data
  const initialTrip = useMemo(() => {
    if (
      typeof window !== "undefined" &&
      (window as any).__INITIAL_TRIP__ &&
      String((window as any).__INITIAL_TRIP__._id) === String(id)
    ) {
      return (window as any).__INITIAL_TRIP__;
    }
    return null;
  }, [id]);

  const [trip, setTrip] = useState<any>(initialTrip);
  const [slots, setSlots] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [travellers, setTravellers] = useState(1);
  const [activeTab, setActiveTab] = useState<
    "overview" | "itinerary" | "inclusions" | "exclusions" | "other"
  >("overview");
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const [loading, setLoading] = useState(!initialTrip);
  const [loadError, setLoadError] = useState("");
  const [globalSections, setGlobalSections] = useState<any>(null);

  // Enquiry Modal State
  const [isEnquireModalOpen, setIsEnquireModalOpen] = useState(false);
  const enquiryNameInputRef = useRef<HTMLInputElement | null>(null);
  const [enquireForm, setEnquireForm] = useState({
    name: "",
    email: "",
    phone: "",
    preferredDate: "",
    notes: "",
  });
  const [isSubmittingEnquiry, setIsSubmittingEnquiry] = useState(false);
  const [enquirySuccessId, setEnquirySuccessId] = useState<string | null>(null);

  const openEnquiryModal = () => {
    setEnquirySuccessId(null);
    setIsEnquireModalOpen(true);
    window.setTimeout(() => {
      enquiryNameInputRef.current?.focus();
    }, 80);
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquireForm.name.trim() || !enquireForm.email.trim() || !enquireForm.phone.trim()) {
      alert("Please provide your name, email, and mobile number.");
      return;
    }

    try {
      setIsSubmittingEnquiry(true);
      const matchedSlot = trip?.slots?.find((s: any) => s._id === selectedSlot);
      const res = await axios.post(`${API_BASE_URL}/api/enquiries/public`, {
        name: enquireForm.name,
        email: enquireForm.email,
        phone: enquireForm.phone,
        tripId: trip?._id,
        tripTitle: trip?.title,
        slotId: selectedSlot || undefined,
        departureDate: enquireForm.preferredDate || matchedSlot?.date || "",
        numTravelers: travellers,
        budget: totalPrice,
        notes: enquireForm.notes,
        source: "Website",
      });

      if (res.data.success) {
        setEnquirySuccessId(res.data.enquiryId);
        setEnquireForm({ name: "", email: "", phone: "", preferredDate: "", notes: "" });
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to submit enquiry. Please try again.");
    } finally {
      setIsSubmittingEnquiry(false);
    }
  };

  // 1. Fetch Global Detailed Trip Sections (with sessionStorage SWR cache)
  useEffect(() => {
    let cancelled = false;
    const GLOBAL_CACHE_KEY = "traviska:global-trip-sections:v1";
    try {
      const cached = sessionStorage.getItem(GLOBAL_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object") {
          setGlobalSections(parsed);
        }
      }
    } catch {
      // Ignore cache read error
    }

    const fetchGlobal = async () => {
      try {
        const { data } = await axios.get(`${API_BASE_URL}/global-trip-sections`);
        if (!cancelled && data) {
          setGlobalSections(data);
          try {
            sessionStorage.setItem(GLOBAL_CACHE_KEY, JSON.stringify(data));
          } catch {
            // Ignore storage errors
          }
        }
      } catch (err) {
        console.error("Failed to load global sections:", err);
      }
    };
    fetchGlobal();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Fetch Trip Details & Slots concurrently
  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const fetchTripAndSlots = async () => {
      if (!initialTrip) {
        setLoading(true);
      }
      setLoadError("");

      const [tripResult, slotsResult] = await Promise.allSettled([
        axios.get(`${API_BASE_URL}/trips/${id}`),
        axios.get(`${API_BASE_URL}/trips/${id}/slots`),
      ]);

      if (cancelled) return;

      if (tripResult.status === "fulfilled") {
        const data = tripResult.value.data;
        if (data) {
          setTrip(data);
        } else {
          setLoadError("Trip not found.");
        }
      } else {
        console.error("Failed to load trip:", tripResult.reason);
        if (!initialTrip) {
          setLoadError("Unable to load trip details.");
        }
      }

      if (slotsResult.status === "fulfilled" && Array.isArray(slotsResult.value.data)) {
        const data = slotsResult.value.data;
        // Closed slots must completely disappear from customer view
        const activeSlots = data.filter((s: any) => !s.isClosed && s.status !== "Closed");
        setSlots(activeSlots);
        const firstAvailable = activeSlots.find((s: any) => s.status !== "Sold Out");
        if (firstAvailable) {
          setSelectedSlot(firstAvailable._id);
        } else if (activeSlots.length > 0) {
          setSelectedSlot(activeSlots[0]._id);
        } else {
          setSelectedSlot("");
        }
      } else if (slotsResult.status === "rejected") {
        console.error("Failed to load slots:", slotsResult.reason);
      }

      setLoading(false);
    };

    fetchTripAndSlots();
    return () => {
      cancelled = true;
    };
  }, [id, initialTrip]);

  // Handle Book Now Click
  const handleBooking = () => {
    if (!trip) return;

    if (!selectedSlot) {
      alert("Please select a travel date to continue");
      return;
    }

    const slot = slots.find((item: any) => item._id === selectedSlot);
    if (!slot || slot.status === "Sold Out") {
      alert("This travel date is no longer available");
      return;
    }

    navigate("/booking", {
      state: {
        _id: trip._id,
        id: trip._id,
        title: trip.title,
        image: trip.image,
        location: trip.location,
        duration: trip.duration,
        price: trip.price,
        slotId: selectedSlot,
        selectedDate: slot.date,
        travellers,
        slots,
        pickupLocations: trip.pickupLocations,
      },
    });
  };

  // Moments gallery photos: combine trip.photos with FALLBACK_MOMENTS so we always have 9 photos across 3 slides
  const allMoments: string[] = useMemo(() => {
    const rawPhotos = Array.isArray(trip?.photos)
      ? trip.photos.filter((p: any) => typeof p === "string" && p.trim().length > 0)
      : [];
    const list: string[] = [...rawPhotos];
    for (const f of FALLBACK_MOMENTS) {
      if (!list.includes(f)) {
        list.push(f);
      }
    }
    while (list.length < 9) {
      list.push(...FALLBACK_MOMENTS);
    }
    return list.slice(0, 9);
  }, [trip?.photos]);

  const pages = useMemo(() => {
    return [
      allMoments.slice(0, 3),
      allMoments.slice(3, 6),
      allMoments.slice(6, 9),
    ];
  }, [allMoments]);

  // Clone page 0 at the end to create seamless forward infinite looping
  const displayPages = useMemo(() => {
    return [...pages, pages[0]];
  }, [pages]);

  // Auto-scroll to the right every 3.5 seconds
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      setIsTransitioning(true);
      setCarouselIndex((prev) => prev + 1);
    }, 3500);

    return () => clearInterval(timer);
  }, [isPaused]);

  // Reset seamless loop when clone page reaches the end
  const handleTransitionEnd = () => {
    if (carouselIndex >= pages.length) {
      setIsTransitioning(false);
      setCarouselIndex(0);
    }
  };

  const handlePrevSlide = () => {
    setIsTransitioning(true);
    setCarouselIndex((prev) => {
      if (prev <= 0) return pages.length - 1;
      return prev - 1;
    });
  };

  const handleNextSlide = () => {
    setIsTransitioning(true);
    setCarouselIndex((prev) => {
      if (prev >= pages.length) return 1;
      return prev + 1;
    });
  };

  const handleDotClick = (idx: number) => {
    setIsTransitioning(true);
    setCarouselIndex(idx);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        handleNextSlide();
      } else {
        handlePrevSlide();
      }
    }
    touchStartX.current = null;
  };

  const activeDot = carouselIndex % pages.length;

  // Dynamic SEO metadata based on actual MongoDB trip data (must run before early returns to satisfy Rules of Hooks)
  const tripTitle = (() => {
    if (!trip?.title) return "Trip Details | Traviska";
    const parts: string[] = [trip.title.trim()];
    if (trip.duration?.trim()) {
      parts.push(trip.duration.trim());
    } else if (
      trip.location?.trim() &&
      !trip.title.toLowerCase().includes(trip.location.toLowerCase())
    ) {
      parts.push(trip.location.trim());
    }
    return `${parts.join(" - ")} | Traviska`;
  })();

  const tripDescription = (() => {
    if (!trip) {
      return "Curated group trip with Traviska. Explore destinations, view itineraries, and book your journey.";
    }
    if (trip.description && trip.description.trim().length > 30) {
      const cleanDesc = trip.description.replace(/\s+/g, " ").trim();
      if (cleanDesc.length <= 155) return cleanDesc;
      return cleanDesc.slice(0, 152) + "...";
    }
    const durationText = trip.duration ? ` ${trip.duration} journey` : " trip";
    const locText = trip.location ? ` in ${trip.location}` : "";
    const priceText = trip.price ? ` starting from ₹${Number(trip.price).toLocaleString("en-IN")}` : "";
    return `Explore ${trip.title}, a curated${durationText}${locText} with Traviska${priceText}. View full itinerary, guidelines, and book your slot.`;
  })();

  const canonicalUrl = trip?._id ? `https://traviska.com/trip/${trip._id}` : undefined;
  const ogImage = trip?.image || (allMoments.length > 0 ? allMoments[0] : "https://traviska.com/favicon-512x512.png");

  const tripJsonLd = useMemo(() => {
    if (!trip || !trip._id) return undefined;
    const canUrl = `https://traviska.com/trip/${trip._id}`;
    const imgUrl = (trip.image && trip.image.startsWith("https://")) ? trip.image : "https://traviska.com/favicon-512x512.png";
    return [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": "https://traviska.com/"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Trips",
            "item": "https://traviska.com/trips"
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": trip.title || "Trip",
            "item": canUrl
          }
        ]
      },
      {
        "@context": "https://schema.org",
        "@type": "TouristTrip",
        "@id": `${canUrl}#trip`,
        "name": trip.title,
        "description": tripDescription,
        "url": canUrl,
        "image": imgUrl,
        "touristType": "Group Travel",
        "provider": {
          "@type": ["Organization", "TravelAgency"],
          "@id": "https://traviska.com/#organization",
          "name": "Traviska",
          "url": "https://traviska.com"
        },
        ...(trip.location ? {
          "contentLocation": {
            "@type": "Place",
            "name": trip.location
          }
        } : {}),
        ...(trip.price ? {
          "offers": {
            "@type": "Offer",
            "price": Number(trip.price),
            "priceCurrency": "INR",
            "url": canUrl
          }
        } : {})
      }
    ];
  }, [trip, tripDescription]);

  if (loading) {
    return (
      <div className="trip-loading-view">
        <SEO
          title="Loading Journey... | Traviska"
          description="Curated group trip with Traviska. View itinerary, inclusions, and book your journey."
          robots="noindex, follow"
        />
        <div className="trip-spinner" />
        <p>Loading journey details...</p>
      </div>
    );
  }

  if (loadError || !trip) {
    return (
      <div className="trip-error-view">
        <SEO
          title="Trip Not Found | Traviska"
          description="The requested trip package could not be found or is no longer available. Explore our upcoming weekend trips and getaways from Bangalore."
          robots="noindex, follow"
        />
        <h2>{loadError || "Trip not found"}</h2>
        <Link to="/trips" className="trip-back-btn" style={{ textDecoration: "none" }}>
          Back to Trips
        </Link>
      </div>
    );
  }

  // Calculate pricing
  const unitPrice = Number(trip.price || 0);
  const totalPrice = unitPrice * travellers;

  // Selected slot details
  const selectedSlotData = slots.find((s) => s._id === selectedSlot);

  return (
    <div className="trip-details-page-wrap">
      <SEO
        title={tripTitle}
        description={tripDescription}
        canonical={canonicalUrl}
        robots="index, follow"
        ogType="website"
        ogImage={ogImage}
        twitterCard="summary_large_image"
        jsonLd={tripJsonLd}
      />
      {/* ============================================================
          MAIN CONTENT (FULL-WIDTH HERO + EDITORIAL LEFT + STICKY RIGHT)
          ============================================================ */}
      <div className="trip-page-shell">
        {/* 1. FULL-WIDTH EDITORIAL HERO BANNER */}
        <section className="trip-hero-banner">
          <img
            src={trip.image || FALLBACK_MOMENTS[0]}
            alt={trip.title}
            className="trip-banner-bg"
          />
          <div className="trip-banner-overlay" />

          <div className="trip-banner-inner lx-hero-stagger-1">
            <div className="trip-banner-top-row">
              <Link to="/trips" className="trip-back-pill">
                <ArrowLeft size={15} />
                <span>Back to Trips</span>
              </Link>
              <span className="trip-banner-verified-pill">
                <ShieldCheck size={14} />
                <span>Captain-Led Expedition</span>
              </span>
            </div>

            <div className="trip-banner-header-row">
              <div className="lx-hero-stagger-2">
                <div className="trip-banner-location">
                  <MapPin size={15} className="banner-pin-icon" />
                  <span>{trip.location || "Scenic Expedition"}</span>
                </div>
                <h1 className="trip-banner-title">{trip.title}</h1>
                <div className="trip-banner-meta-strip">
                  <span>
                    <Calendar size={14} />
                    {trip.duration || "2 Days / 1 Night"}
                  </span>
                  <span>•</span>
                  <span>
                    <Users size={14} />
                    {selectedSlotData
                      ? `${selectedSlotData.totalSlots - selectedSlotData.bookedSlots} seats left`
                      : "12 seats"}
                  </span>
                  <span>•</span>
                  <span>
                    <Activity size={14} />
                    Moderate
                  </span>
                  <span>•</span>
                  <span>
                    <Leaf size={14} />
                    Nature &amp; Adventure
                  </span>
                </div>
              </div>

              <div className="trip-banner-starting-pill lx-hero-stagger-3">
                <span className="starting-pill-label">Starting from</span>
                <div className="starting-pill-row">
                  <span className="starting-pill-price">₹{unitPrice.toLocaleString("en-IN")}</span>
                  <span className="starting-pill-unit">/ person</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="trip-main-container">
          {/* LEFT COLUMN: COHESIVE EDITORIAL SURFACE */}
          <div className="trip-left-column">
            <div className="trip-editorial-surface">
              {/* SECTION 1: ABOUT THIS TRIP */}
              <section className="trip-editorial-section">
                <div className="trip-section-kicker">01 · THE EXPERIENCE</div>
                <h2 className="trip-section-heading">About This Trip</h2>

                <div className="trip-description-text">
                  {(() => {
                    const rawDesc = (
                      trip.description ||
                      "Experience the misty hills, lush forests, and serene landscapes, a perfect getaway for nature lovers and adventure seekers."
                    ).trim();
                    const explicitParas = rawDesc.split(/\n+/).map((p: string) => p.trim()).filter(Boolean);
                    const paras =
                      explicitParas.length > 1
                        ? explicitParas
                        : (() => {
                            const sentences = rawDesc.match(/[^.!?]+[.!?]+/g);
                            if (sentences && sentences.length >= 2) {
                              return [sentences[0].trim(), sentences.slice(1).join(" ").trim()];
                            }
                            return [rawDesc];
                          })();
                    return paras.map((p: string, idx: number) => (
                      <p key={idx} className={idx === 0 ? "trip-desc-lead" : "trip-desc-body"}>
                        {p}
                      </p>
                    ));
                  })()}
                </div>
              </section>

              {/* SECTION 2: SELECT TRAVEL DATE */}
              <section className="trip-editorial-section">
                <div className="trip-section-kicker">02 · UPCOMING DEPARTURES</div>
                <h2 className="trip-section-heading">Select Travel Date</h2>

                <div className="dates-selector-grid">
              {slots.length === 0 ? (
                <div className="no-dates-notice">
                  <p>Upcoming travel dates will be announced shortly.</p>
                </div>
              ) : (
                slots.map((slot: any) => {
                  const isSelected = selectedSlot === slot._id;
                  const isSoldOut = slot.status === "Sold Out";
                  const formattedDate = new Date(slot.date).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }
                  );

                  return (
                    <div
                      key={slot._id}
                      className={`date-option-card ${
                        isSelected ? "selected" : ""
                      } ${isSoldOut ? "sold-out" : ""}`}
                      onClick={() => !isSoldOut && setSelectedSlot(slot._id)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="date-option-info">
                        <span className="date-option-title">
                          {formattedDate}
                        </span>
                        <span
                          className={`date-option-status ${
                            isSoldOut ? "sold" : ""
                          }`}
                        >
                          {isSoldOut
                            ? "Sold Out"
                            : typeof slot.totalSlots === "number"
                            ? `Available • ${Math.max(0, Number(slot.totalSlots) - Number(slot.bookedSlots || 0))} seats left`
                            : "Available for booking"}
                        </span>
                      </div>

                      <div className="date-option-radio">
                        {isSelected && <div className="date-radio-dot" />}
                      </div>
                    </div>
                  );
                })
              )}
                </div>
              </section>

              {/* SECTION 3: TRIP HIGHLIGHTS */}
              <section className="trip-editorial-section">
                <div className="trip-section-kicker">03 · SIGNATURE EXPERIENCES</div>
                <h2 className="trip-section-heading">Trip Highlights</h2>

                <div className="highlights-pills-grid">
              {(() => {
                const parsedHighlights = trip.highlights?.trim()
                  ? trip.highlights
                      .split(/\n|•|,/)
                      .map((s: string) => s.trim())
                      .filter(Boolean)
                  : [
                      "Scenic viewpoints",
                      "Lush green trails",
                      "Waterfalls & nature spots",
                      "Campfire & group activities",
                    ];
                return parsedHighlights.map((hl: string, idx: number) => (
                  <div key={idx} className="highlight-pill">
                    <span className="highlight-index-num">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="highlight-pill-text">{hl}</span>
                  </div>
                ));
              })()}
                </div>
              </section>

              {/* SECTION 4: DETAILED GUIDE TABS */}
              <section className="trip-editorial-section trip-editorial-section-last">
                <div className="trip-section-kicker">04 · TRIP GUIDE</div>
                <div className="trip-tab-pills-row">
              <button
                type="button"
                className={`trip-tab-btn ${
                  activeTab === "overview" ? "active" : ""
                }`}
                onClick={() => setActiveTab("overview")}
              >
                Overview
              </button>
              <button
                type="button"
                className={`trip-tab-btn ${
                  activeTab === "itinerary" ? "active" : ""
                }`}
                onClick={() => setActiveTab("itinerary")}
              >
                Itinerary
              </button>
              <button
                type="button"
                className={`trip-tab-btn ${
                  activeTab === "inclusions" ? "active" : ""
                }`}
                onClick={() => setActiveTab("inclusions")}
              >
                Inclusions
              </button>
              <button
                type="button"
                className={`trip-tab-btn ${
                  activeTab === "exclusions" ? "active" : ""
                }`}
                onClick={() => setActiveTab("exclusions")}
              >
                Exclusions
              </button>
              <button
                type="button"
                className={`trip-tab-btn ${
                  activeTab === "other" ? "active" : ""
                }`}
                onClick={() => setActiveTab("other")}
              >
                Other Info
              </button>
            </div>

            <div className="trip-tab-content-panel">
              {activeTab === "overview" && (
                <div className="tab-pane" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <p style={{ margin: 0, color: "#1e293b", lineHeight: 1.65, fontSize: "14px" }}>
                    {trip.description?.trim() ||
                      `A refreshing ${trip.duration || "expedition"} to ${trip.title}, filled with nature, adventure, and unforgettable experiences with like-minded travellers.`}
                  </p>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "8px", paddingTop: "8px", borderTop: "1px solid #f1f5f9" }}>
                    {trip.duration && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "10px", background: "#f8faf8", border: "1px solid #e5ece5", fontSize: "12.5px", color: "#1e293b", fontWeight: 600 }}>
                        <Calendar size={15} color="#166534" />
                        <span>{trip.duration}</span>
                      </div>
                    )}
                    {trip.location && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "10px", background: "#f8faf8", border: "1px solid #e5ece5", fontSize: "12.5px", color: "#1e293b", fontWeight: 600 }}>
                        <MapPin size={15} color="#166534" />
                        <span>{trip.location}</span>
                      </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "10px", background: "#f8faf8", border: "1px solid #e5ece5", fontSize: "12.5px", color: "#1e293b", fontWeight: 600 }}>
                      <ShieldCheck size={15} color="#166534" />
                      <span>Captain-Led Group</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "itinerary" && (
                <div className="tab-pane">
                  {trip.itinerary?.trim() ? (
                    <div className="trip-itinerary-timeline">
                      {(() => {
                        const rawLines = trip.itinerary.split("\n").map((l: string) => l.trim());
                        const hasDayHeaders = rawLines.some((l: string) => /^day\s*\d+/i.test(l));
                        const entries: Array<{ title: string; details: string[] }> = [];

                        if (hasDayHeaders) {
                          for (const line of rawLines) {
                            if (!line) continue;
                            if (/^day\s*\d+/i.test(line)) {
                              entries.push({ title: line, details: [] });
                            } else if (entries.length > 0) {
                              entries[entries.length - 1].details.push(line);
                            } else {
                              entries.push({ title: line, details: [] });
                            }
                          }
                        } else {
                          const blocks = trip.itinerary
                            .split(/\n\s*\n/)
                            .map((b: string) => b.trim())
                            .filter(Boolean);
                          for (const block of blocks) {
                            const lines = block.split("\n").map((l: string) => l.trim()).filter(Boolean);
                            entries.push({ title: lines[0] || "", details: lines.slice(1) });
                          }
                        }

                        return entries.map((entry, idx) => (
                          <div key={idx} className="trip-timeline-item">
                            <div className="trip-timeline-dot" aria-hidden="true">
                              <Calendar size={13} />
                            </div>
                            <div className="trip-timeline-body">
                              <div style={{ fontWeight: 700, color: "#0e3820", marginBottom: entry.details.length ? "4px" : 0 }}>
                                {entry.title}
                              </div>
                              {entry.details.map((d, dIdx) => (
                                <div key={dIdx} style={{ color: "#334155", lineHeight: 1.55 }}>
                                  {d}
                                </div>
                              ))}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  ) : (
                    <p>Detailed day-by-day itinerary will be shared upon booking confirmation.</p>
                  )}
                </div>
              )}

              {activeTab === "inclusions" && (
                <div className="tab-pane">
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {(trip.inclusions?.trim()
                      ? trip.inclusions.split("\n").map((s: string) => s.trim()).filter(Boolean)
                      : [
                          "Accommodation in eco-lodges / nature campsites",
                          "Certified outdoor trip captain & local guides",
                          "Standard meals and refreshment stops as per itinerary",
                          "Entry permits and local toll fees",
                        ]
                    ).map((item: string, idx: number, arr: string[]) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "10px",
                          padding: "10px 2px",
                          borderBottom: idx === arr.length - 1 ? "none" : "1px solid #f1f5f9",
                          fontSize: "13.5px",
                          color: "#1e293b",
                          lineHeight: 1.5,
                        }}
                      >
                        <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: "3px" }} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "exclusions" && (
                <div className="tab-pane">
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {(trip.exclusions?.trim()
                      ? trip.exclusions.split("\n").map((s: string) => s.trim()).filter(Boolean)
                      : [
                          "Personal expenses, laundry, and tips",
                          "Any activity not explicitly mentioned in inclusions",
                          "Personal travel insurance",
                        ]
                    ).map((item: string, idx: number, arr: string[]) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "10px",
                          padding: "10px 2px",
                          borderBottom: idx === arr.length - 1 ? "none" : "1px solid #f1f5f9",
                          fontSize: "13.5px",
                          color: "#334155",
                          lineHeight: 1.5,
                        }}
                      >
                        <X size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: "3px" }} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "other" && (
                <div className="tab-pane">
                  <div style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", marginBottom: "6px" }}>
                    Things to Carry &amp; Guidelines
                  </div>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {(trip.thingsToCarry?.trim()
                      ? trip.thingsToCarry.split("\n").map((s: string) => s.trim()).filter(Boolean)
                      : [
                          "Carry a valid government-issued photo ID.",
                          "Wear comfortable trekking shoes with good grip.",
                          "Carry personal reusable water bottles and rain protection.",
                          "Follow all safety protocols and leader guidelines.",
                        ]
                    ).map((item: string, idx: number, arr: string[]) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "10px",
                          padding: "10px 2px",
                          borderBottom: idx === arr.length - 1 ? "none" : "1px solid #f1f5f9",
                          fontSize: "13.5px",
                          color: "#1e293b",
                          lineHeight: 1.5,
                        }}
                      >
                        <Info size={15} color="#166534" style={{ flexShrink: 0, marginTop: "3px" }} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
              </section>
            </div>
          </div>

        {/* RIGHT COLUMN: STICKY BOOKING WIDGET */}
        <div className="trip-right-column">
          <div className="booking-widget-card">
            <div className="booking-widget-price-head">
              <div className="widget-price-inline">
                <span className="widget-price-value">
                  ₹{unitPrice.toLocaleString("en-IN")}
                </span>
                <span className="widget-price-unit">/ person</span>
              </div>
              {selectedSlotData && (
                <span className="widget-seats-tag">
                  {selectedSlotData.totalSlots - selectedSlotData.bookedSlots} seats left
                </span>
              )}
            </div>

            <div className="booking-selector-box">
              {selectedSlotData && (
                <div className="booking-selector-row">
                  <div className="selector-row-meta">
                    <span className="selector-row-label">Departure</span>
                    <span className="selector-row-val">
                      {new Date(selectedSlotData.date).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <Calendar size={15} className="selector-row-icon" />
                </div>
              )}

              <div className="booking-selector-row">
                <div className="selector-row-meta">
                  <span className="selector-row-label">Travellers</span>
                  <span className="selector-row-val">
                    {travellers} {travellers === 1 ? "person" : "people"}
                  </span>
                </div>

                <div className="traveller-stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      setTravellers((prev) => Math.max(1, prev - 1))
                    }
                    disabled={travellers <= 1}
                    aria-label="Decrease travellers"
                  >
                    −
                  </button>
                  <span className="stepper-count">{travellers}</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setTravellers((prev) => prev + 1)}
                    aria-label="Increase travellers"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="booking-widget-breakdown">
              <span>
                ₹{unitPrice.toLocaleString("en-IN")} × {travellers}{" "}
                {travellers === 1 ? "traveller" : "travellers"}
              </span>
              <span>₹{totalPrice.toLocaleString("en-IN")}</span>
            </div>

            <div className="booking-widget-divider" />

            <div className="booking-widget-total-row">
              <span className="widget-total-label">Total</span>
              <span className="widget-total-value">
                ₹{totalPrice.toLocaleString("en-IN")}
              </span>
            </div>

            <button
              type="button"
              className="booking-submit-btn"
              onClick={handleBooking}
            >
              <span>Book Now</span>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="trip-enquire-btn"
              onClick={openEnquiryModal}
            >
              <MessageCircle size={15} />
              <span>Ask Questions / Custom Dates</span>
            </button>

            <div className="booking-widget-trust-note">
              <span>Instant confirmation</span>
              <span>·</span>
              <span>Verified trip captain</span>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* ============================================================
          3. TRAVEL POLICIES & GUIDELINES (ACCORDION STACK - IMAGE 1)
          ============================================================ */}
      {(() => {
        const hasSectionItems = (sec: any) =>
          Boolean(
            sec &&
              sec.enabled !== false &&
              Array.isArray(sec.items) &&
              sec.items.some((it: any) => String(it?.heading || it?.description || "").trim().length > 0)
          );
        const pickSection = (tripSec: any, globalSec: any) =>
          hasSectionItems(tripSec) ? tripSec : hasSectionItems(globalSec) ? globalSec : undefined;

        return (
          <TripDetailSections
            safetyInformation={pickSection(trip?.safetyInformation, globalSections?.safetyInformation)}
            whyChooseUs={pickSection(trip?.whyChooseUs, globalSections?.whyChooseUs)}
            cancellationPolicy={pickSection(trip?.cancellationPolicy, globalSections?.cancellationPolicy)}
            termsAndConditions={pickSection(trip?.termsAndConditions, globalSections?.termsAndConditions)}
            importantNotes={pickSection(trip?.importantNotes, globalSections?.importantNotes)}
          />
        );
      })()}

      {/* ============================================================
          4. MOMENTS FROM THE JOURNEY (CAROUSEL - IMAGE 3)
          ============================================================ */}
      <section className="moments-journey-section">
        <div className="moments-journey-header">
          <div className="moments-badge">
            <Camera size={14} className="moments-badge-icon" />
            <span>Moments From The Journey</span>
          </div>

          <h2 className="moments-title">Moments From The Journey</h2>
          <TitleBrush />
          <p className="moments-subtitle">
            Glimpses of real experiences, happy travellers, and unforgettable moments from our expeditions.
          </p>
        </div>

        <div
          className="moments-carousel-wrap"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            type="button"
            className="carousel-arrow prev"
            onClick={handlePrevSlide}
            aria-label="Previous photos"
          >
            ‹
          </button>

          <div className="moments-viewport">
            <div
              className="moments-track"
              onTransitionEnd={handleTransitionEnd}
              style={{
                transform: `translate3d(-${carouselIndex * 100}%, 0, 0)`,
                transition: isTransitioning
                  ? "transform 0.65s cubic-bezier(0.25, 1, 0.5, 1)"
                  : "none",
              }}
            >
              {displayPages.map((pagePhotos, pageIdx) => (
                <div key={pageIdx} className="moments-page">
                  {pagePhotos.map((photo: string, photoIdx: number) => (
                    <div key={photoIdx} className="moment-photo-card">
                      <img
                        src={photo}
                        alt={`${trip.title} moment ${pageIdx * 3 + photoIdx + 1}`}
                        loading="lazy"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="carousel-arrow next"
            onClick={handleNextSlide}
            aria-label="Next photos"
          >
            ›
          </button>
        </div>

        {/* 3 Pagination dots matching screenshot */}
        <div className="moments-dots">
          {pages.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`moment-dot ${activeDot === idx ? "active" : ""}`}
              onClick={() => handleDotClick(idx)}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* ============================================================
          CUSTOMER TRIP ENQUIRY MODAL (Direct to Sales Portal)
          ============================================================ */}
      {isEnquireModalOpen &&
        createPortal(
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
              backgroundColor: "rgba(0, 0, 0, 0.75)",
              backdropFilter: "blur(4px)",
              overflowY: "auto",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsEnquireModalOpen(false);
            }}
          >
          <div
            style={{
              width: "100%",
              maxWidth: "480px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#ffffff",
              border: "1px solid #d5e6cf",
              borderRadius: "20px",
              boxShadow: "0 24px 60px rgba(13, 43, 23, 0.22)",
              color: "#0d2b17",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: "20px 24px",
                background: "#e4f2dc",
                borderBottom: "1px solid #cce3bf",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#0d2b17" }}>
                  Enquire About {trip?.title}
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "#2f6a2b" }}>
                  Ask about custom group batches, departure dates, or itinerary details
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEnquireModalOpen(false)}
                style={{
                  background: "#d5ebd0",
                  border: "none",
                  borderRadius: "50%",
                  width: "32px",
                  height: "32px",
                  color: "#0d2b17",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "22px 24px 24px" }}>
              {enquirySuccessId ? (
                <div style={{ textAlign: "center", padding: "16px 0" }}>
                  <CheckCircle2 size={42} color="#2f6a2b" style={{ margin: "0 auto 12px" }} />
                  <h4 style={{ fontSize: "18px", fontWeight: "700", color: "#0d2b17", margin: "0 0 6px" }}>
                    Enquiry Submitted!
                  </h4>
                  <p style={{ fontSize: "13.5px", color: "#2d4a34", margin: "0 0 18px", lineHeight: 1.55 }}>
                    Reference ID: <strong style={{ color: "#16391d" }}>#{enquirySuccessId}</strong>. A Traviska travel consultant will reach out via WhatsApp / phone shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsEnquireModalOpen(false)}
                    style={{
                      background: "#a8e063",
                      border: "1px solid #8bc946",
                      color: "#0d2b17",
                      padding: "10px 26px",
                      borderRadius: "999px",
                      fontSize: "13.5px",
                      fontWeight: "700",
                      cursor: "pointer",
                    }}
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnquirySubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#1d4323", marginBottom: "5px" }}>
                      Your Full Name *
                    </label>
                    <input
                      ref={enquiryNameInputRef}
                      type="text"
                      required
                      value={enquireForm.name}
                      onChange={(e) => setEnquireForm({ ...enquireForm, name: e.target.value })}
                      placeholder="e.g. Ananya Sen"
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "#ffffff",
                        border: "1px solid #c5dfc0",
                        color: "#0d2b17",
                        fontSize: "13.5px",
                        boxSizing: "border-box",
                        outline: "none",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#1d4323", marginBottom: "5px" }}>
                        Phone / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        required
                        value={enquireForm.phone}
                        onChange={(e) => setEnquireForm({ ...enquireForm, phone: e.target.value })}
                        placeholder="Mobile number"
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          borderRadius: "10px",
                          background: "#ffffff",
                          border: "1px solid #c5dfc0",
                          color: "#0d2b17",
                          fontSize: "13.5px",
                          boxSizing: "border-box",
                          outline: "none",
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#1d4323", marginBottom: "5px" }}>
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={enquireForm.email}
                        onChange={(e) => setEnquireForm({ ...enquireForm, email: e.target.value })}
                        placeholder="Email"
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          borderRadius: "10px",
                          background: "#ffffff",
                          border: "1px solid #c5dfc0",
                          color: "#0d2b17",
                          fontSize: "13.5px",
                          boxSizing: "border-box",
                          outline: "none",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#1d4323", marginBottom: "5px" }}>
                      Preferred Travel Date (Calendar)
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      value={enquireForm.preferredDate}
                      onChange={(e) => setEnquireForm({ ...enquireForm, preferredDate: e.target.value })}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "#ffffff",
                        border: "1px solid #c5dfc0",
                        color: "#0d2b17",
                        fontSize: "13.5px",
                        boxSizing: "border-box",
                        outline: "none",
                        colorScheme: "light",
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#1d4323", marginBottom: "5px" }}>
                      Questions / Custom Requirements
                    </label>
                    <textarea
                      rows={3}
                      value={enquireForm.notes}
                      onChange={(e) => setEnquireForm({ ...enquireForm, notes: e.target.value })}
                      placeholder="e.g. Can we customize the pickup point? We have a group of 6..."
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "10px",
                        background: "#ffffff",
                        border: "1px solid #c5dfc0",
                        color: "#0d2b17",
                        fontSize: "13.5px",
                        boxSizing: "border-box",
                        outline: "none",
                        resize: "vertical",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1.8fr", gap: "10px", marginTop: "6px" }}>
                    <button
                      type="button"
                      onClick={() => setIsEnquireModalOpen(false)}
                      style={{
                        padding: "11px 16px",
                        borderRadius: "10px",
                        border: "1px solid #e2e8e0",
                        background: "#f4f6f3",
                        color: "#334155",
                        fontSize: "13.5px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingEnquiry}
                      style={{
                        padding: "11px 20px",
                        borderRadius: "10px",
                        border: "none",
                        background: "#16391d",
                        color: "#ffffff",
                        fontSize: "13.5px",
                        fontWeight: "600",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        cursor: isSubmittingEnquiry ? "not-allowed" : "pointer",
                        opacity: isSubmittingEnquiry ? 0.6 : 1,
                      }}
                    >
                      {isSubmittingEnquiry ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <span>Send Enquiry</span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Sticky Bottom Booking Bar */}
      <div className="trip-mobile-sticky-bar">
        <div className="trip-mobile-price-col">
          <span className="trip-mobile-price-label">
            ₹{unitPrice.toLocaleString("en-IN")} × {travellers} {travellers === 1 ? "person" : "people"}
          </span>
          <strong className="trip-mobile-price-total">
            ₹{totalPrice.toLocaleString("en-IN")}
          </strong>
        </div>
        <button
          type="button"
          className="trip-mobile-book-btn"
          onClick={handleBooking}
        >
          <span>Book Now</span>
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}

export default TripDetails;
