import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  MapPin,
  Clock3,
  Compass,
  ArrowRight,
  X,
  Search,
} from "lucide-react";
import { SEO } from "../components/SEO";
import { useTrips } from "../lib/tripsStore";
import { getOptimizedMediaUrl } from "../lib/mediaUrl";
import {
  MagneticButton,
  ScrollReveal,
  TaglineReveal,
  TiltCard,
} from "../components/LuxuryMotion";
import aboutBg from "../assets/about.jpg";
import "./Trips.css";

function isWeekendDuration(duration?: string): boolean {
  if (!duration) return true;
  const match = duration.match(/(\d+)\s*day/i);
  if (!match) return true;
  return Number(match[1]) <= 3;
}

function getRouteStops(location?: string): string[] {
  const loc = location?.trim();
  if (!loc) {
    return ["Bengaluru", "Highland Base", "Guided Trail", "Return"];
  }
  const primary = loc.split(",")[0].trim();
  return ["Bengaluru", primary, "Guided Trails & Stay", "Bengaluru"];
}

function Trips() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("search") || "";
  const [durationFilter, setDurationFilter] = useState<
    "all" | "weekend" | "extended"
  >("all");
  const [inlineQuery, setInlineQuery] = useState(searchQuery);

  const { trips, loading, error, retry } = useTrips();

  // Keep inline search synced when Navbar ?search= changes
  useEffect(() => {
    setInlineQuery(searchQuery);
  }, [searchQuery]);

  // Auto-scroll to catalog results when arriving via Navbar ?search=
  useEffect(() => {
    if (searchQuery.trim() && !loading) {
      const el = document.getElementById("trips-catalog-grid");
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      }
    }
  }, [searchQuery, loading]);

  const activeQuery = inlineQuery.toLowerCase().trim();

  const filteredTrips = trips.filter((trip) => {
    const matchesDuration =
      durationFilter === "all"
        ? true
        : durationFilter === "weekend"
          ? isWeekendDuration(trip.duration)
          : !isWeekendDuration(trip.duration);

    if (!matchesDuration) return false;
    if (!activeQuery) return true;
    return (
      trip.title?.toLowerCase().includes(activeQuery) ||
      trip.location?.toLowerCase().includes(activeQuery) ||
      trip.description?.toLowerCase().includes(activeQuery) ||
      trip.duration?.toLowerCase().includes(activeQuery) ||
      trip.highlights?.toLowerCase().includes(activeQuery) ||
      trip.itinerary?.toLowerCase().includes(activeQuery)
    );
  });

  const clearSearch = () => {
    setInlineQuery("");
    setDurationFilter("all");
    setSearchParams({});
  };

  const scrollToCatalog = () => {
    const el = document.getElementById("trips-catalog-grid");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const baseDeckTrips =
    trips.length > 0
      ? trips
      : [
        {
          _id: "",
          title: "Curated Highland & Trail Escape",
          location: "Western Ghats",
          duration: "3 Days / 2 Nights",
          price: 0,
          image: aboutBg,
        },
      ];

  // Build at least 3 cards in the deck so the 3D round card-shuffle arc always has front, middle, and back cards
  const deckTrips =
    baseDeckTrips.length >= 3
      ? baseDeckTrips
      : baseDeckTrips.length === 2
        ? [
          baseDeckTrips[0],
          baseDeckTrips[1],
          {
            ...baseDeckTrips[0],
            _id: `${baseDeckTrips[0]._id}-alt`,
            image: aboutBg,
          },
        ]
        : [
          baseDeckTrips[0],
          {
            ...baseDeckTrips[0],
            _id: "fallback-2",
            title: "Western Ghats Highland Trail",
            location: "Western Ghats",
            image: aboutBg,
          },
          baseDeckTrips[0],
        ];

  const [activeDeckIdx, setActiveDeckIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveDeckIdx((prev) => (prev + 1) % deckTrips.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [deckTrips.length]);

  const safeActiveIdx = activeDeckIdx % deckTrips.length;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://traviska.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Trips",
        item: "https://traviska.com/trips",
      },
    ],
  };

  return (
    <div className="trips-page">
      <SEO
        title="Weekend Trips & Group Travel Packages from Bangalore | Traviska"
        description="Explore upcoming weekend trips, road journeys, and trekking expeditions from Bangalore. Verified itineraries, transparent pricing, and unforgettable community travel."
        canonical="https://traviska.com/trips"
        robots="index, follow"
        jsonLd={breadcrumbSchema}
      />

      {/* ============================================================
          SECTION 1: SPLIT ARCHITECTURAL HERO + 3D STACKED DECK + COMMAND DOCK
          ============================================================ */}
      <header className="trips-hero-stage">
        <div className="trips-container">
          <div className="trips-hero-grid">
            <div className="trips-hero-copy">
              <div className="trips-eyebrow-pill lx-hero-stagger-1">
                <span className="trips-eyebrow-dot" aria-hidden="true" />
                <span>CURATED GROUP EXPEDITIONS FROM BENGALURU</span>
              </div>

              <h1 className="trips-hero-h1 lx-hero-stagger-2">
                Weekend &amp; Backpacking
                <br />
                <span className="trips-hero-h1-accent">
                  Trips From Bengaluru.
                </span>
              </h1>

              <p className="trips-hero-sub lx-hero-stagger-3">
                Every Traviska departure includes verified city pickup stops
                across Bengaluru, handpicked stays, and certified outdoor trip
                captains.
              </p>

              <div
                className="trips-trust-bar lx-hero-stagger-4"
                aria-label="Traviska guarantees"
              >
                <span className="trips-trust-pill">
                  <span className="trips-eyebrow-dot" aria-hidden="true" />
                  <span>Verified Trip Captains</span>
                </span>
                <span className="trips-trust-pill">
                  <span className="trips-eyebrow-dot" aria-hidden="true" />
                  <span>Solo Traveller Friendly</span>
                </span>
                <span className="trips-trust-pill">
                  <span className="trips-eyebrow-dot" aria-hidden="true" />
                  <span>Transparent Per Person Pricing</span>
                </span>
              </div>
            </div>

            {/* Right 3D Layered Stack: All card shades visible at back, front goes back & second comes to front */}
            <div className="trips-hero-visual-stack">
              {deckTrips.map((deckTrip, idx) => {
                const total = deckTrips.length;
                const rel = (idx - safeActiveIdx + total) % total;
                const isGoingToBack = rel === total - 1;
                const layerClass =
                  rel === 0
                    ? "stack-layer-front"
                    : rel === 1
                      ? "stack-layer-second"
                      : isGoingToBack
                        ? "stack-layer-going-back"
                        : "stack-layer-third";

                const cleanId = String(deckTrip._id || "").replace(/-alt$/, "");

                return (
                  <div
                    key={`${deckTrip._id || "deck"}-${idx}`}
                    className={`trips-deck-card ${layerClass}`}
                    onClick={() => {
                      if (rel !== 0) {
                        setActiveDeckIdx(idx);
                      } else if (cleanId && !cleanId.startsWith("fallback")) {
                        navigate(`/trip/${cleanId}`);
                      } else {
                        scrollToCatalog();
                      }
                    }}
                  >
                    <div className="trips-card-back-shade" aria-hidden="true" />
                    <div className="trips-stack-front-media">
                      <img
                        src={
                          deckTrip.image?.trim()
                            ? getOptimizedMediaUrl(deckTrip.image, 720)
                            : aboutBg
                        }
                        alt={deckTrip.title || "Featured Traviska Expedition"}
                      />
                      <div className="trips-stack-overlay">
                        <div className="trips-stack-badges">
                          <span className="trips-glass-tag">
                            0{idx + 1} · Verified Batch
                          </span>
                          <span className="trips-glass-tag trips-glass-tag-white">
                            {deckTrip.duration?.trim() || "2 Days / 1 Night"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="trips-stack-front-foot">
                      <div>
                        <div className="trips-stack-eyebrow">
                          FEATURED ROUTE ·{" "}
                          {(
                            deckTrip.location || "WESTERN GHATS"
                          ).toUpperCase()}
                        </div>
                        <div className="trips-stack-title">
                          {deckTrip.title ||
                            "Curated Highland & Trail Escape"}
                        </div>
                      </div>
                      {deckTrip.price ? (
                        <span className="trips-stack-price">
                          ₹{Number(deckTrip.price).toLocaleString("en-IN")}
                        </span>
                      ) : (
                        <span className="trips-stack-price">Explore →</span>
                      )}
                    </div>
                  </div>
                );
              })}

              <div
                className="trips-deck-dots"
                role="tablist"
                aria-label="Featured trips deck"
              >
                {deckTrips.map((t, idx) => (
                  <button
                    key={`${t._id || "dot"}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeActiveIdx}
                    aria-label={`Show card ${idx + 1}`}
                    className={`trips-deck-dot ${idx === safeActiveIdx ? "active" : ""
                      }`}
                    onClick={() => setActiveDeckIdx(idx)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* B3 Nested-Radius 3D Expedition Command Dock (24px outer, 8px gap -> 16px inner) */}
          <div
            className="trips-command-console lx-hero-stagger-5"
            role="region"
            aria-label="Filter expeditions"
          >
            <div className="trips-console-search">
              <Search size={16} color="#a8e063" aria-hidden="true" />
              <input
                type="search"
                value={inlineQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setInlineQuery(val);
                  if (!val.trim() && searchQuery) {
                    setSearchParams({});
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    scrollToCatalog();
                  }
                }}
                placeholder="Search destination, trail, or duration..."
                aria-label="Search destination, trail, or duration"
              />
              {(inlineQuery || searchQuery) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="trips-search-clear-icon"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div
              className="trips-console-filters"
              role="group"
              aria-label="Duration filter"
            >
              {(
                [
                  {
                    key: "all",
                    label: `All Expeditions${trips.length ? ` (${trips.length})` : ""
                      }`,
                  },
                  { key: "weekend", label: "Weekend (2 to 3 Days)" },
                  { key: "extended", label: "Extended (4+ Days)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`trips-console-pill ${durationFilter === tab.key ? "active" : ""
                    }`}
                  onClick={() => setDurationFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <MagneticButton>
              <button
                type="button"
                className="trips-console-cta"
                onClick={scrollToCatalog}
              >
                <span>Filter Batches</span>
                <ArrowRight size={15} />
              </button>
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* ============================================================
          SECTION 2: ASYMMETRIC BENTO EXPEDITION SHOWCASE ON WARM IVORY
          ============================================================ */}
      <section id="trips-catalog-grid" className="trips-bento-section">
        <div className="trips-container">
          <div className="trips-section-head">
            <div>
              <p className="trips-loc-eyebrow">
                SIGNATURE &amp; UPCOMING DEPARTURES
              </p>
              <h2 className="trips-section-title">
                Choose Your Next Expedition
              </h2>
            </div>
            <div className="trips-meta-right">
              <span className="trips-catalog-count">
                {loading
                  ? "Loading verified batches..."
                  : `${filteredTrips.length} verified batch${filteredTrips.length === 1 ? "" : "es"
                  } departing from Bengaluru`}
              </span>
              {(searchQuery || inlineQuery || durationFilter !== "all") && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="trips-reset-inline-btn"
                >
                  <X size={13} />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div
              className="trip-grid"
              aria-busy="true"
              aria-label="Loading expeditions"
            >
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  className="trip-box trip-skeleton-card"
                  key={`sk-${i}`}
                  aria-hidden="true"
                >
                  <div className="trip-box-img-wrap trip-skeleton-media skeleton-shimmer" />
                  <div className="trip-info">
                    <div
                      className="skeleton-line skeleton-shimmer"
                      style={{ width: "45%" }}
                    />
                    <div
                      className="skeleton-line skeleton-line-lg skeleton-shimmer"
                      style={{ width: "80%" }}
                    />
                    <div className="trip-card-divider" />
                    <div
                      className="skeleton-line skeleton-shimmer"
                      style={{ width: "35%" }}
                    />
                    <div className="skeleton-btn skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="trips-state-msg">
              <Compass
                size={44}
                color="#2d5a1e"
                style={{ margin: "0 auto 16px" }}
              />
              <h3>Could not load expeditions</h3>
              <p>Please check your connection and try again.</p>
              <button
                type="button"
                onClick={retry}
                className="reset-filter-btn"
              >
                Try Again
              </button>
            </div>
          ) : filteredTrips.length === 0 ? (
            <div className="trips-state-msg">
              <Compass
                size={44}
                color="#2d5a1e"
                style={{ margin: "0 auto 16px" }}
              />
              <h3>No expeditions match your filter</h3>
              <p>
                Try clearing your destination search or switching duration
                filters.
              </p>
              <button
                type="button"
                onClick={clearSearch}
                className="reset-filter-btn"
              >
                View All Expeditions
              </button>
            </div>
          ) : (
            <div className="trip-grid">
              {filteredTrips.map((trip, index) => {
                const durationLabel =
                  trip.duration?.trim() || "2 Days / 1 Night";
                const shortDesc = trip.description?.trim()
                  ? trip.description.trim().slice(0, 105) +
                  (trip.description.trim().length > 105 ? "..." : "")
                  : "Curated group departure from Bengaluru with handpicked stays, scenic trails, and verified trip captain support.";
                const stops = getRouteStops(trip.location);

                return (
                  <ScrollReveal key={trip._id} delayMs={(index % 3) * 70}>
                    <TiltCard
                      className="trip-box"
                      onClick={() => navigate(`/trip/${trip._id}`)}
                    >
                      <div className="trip-box-img-wrap">
                        {trip.image?.trim() ? (
                          <img
                            src={getOptimizedMediaUrl(trip.image, 640)}
                            alt={trip.title}
                            loading={index < 3 ? "eager" : "lazy"}
                            fetchPriority={index < 3 ? "high" : "auto"}
                            decoding="async"
                          />
                        ) : (
                          <div className="trip-box-placeholder">
                            <Compass size={40} color="#a8e063" />
                          </div>
                        )}

                        <span className="trip-box-batch-pill">
                          Open Batch · Bengaluru
                        </span>

                        <span className="trip-box-duration">
                          <Clock3 size={12} />
                          <span>{durationLabel}</span>
                        </span>
                      </div>

                      {/* Route Progression Bar */}
                      <div
                        className="trip-route-bar"
                        aria-label="Route progression"
                      >
                        <span>{stops[0]}</span>
                        <span>→</span>
                        <span>{stops[1]}</span>
                        <span>→</span>
                        <span>{stops[2]}</span>
                      </div>

                      <div className="trip-info">
                        {trip.location && (
                          <div className="trip-info-location">
                            <MapPin size={13} className="location-icon" />
                            <span>{trip.location}</span>
                          </div>
                        )}

                        <h3 className="trip-info-title">{trip.title}</h3>

                        <p className="trip-info-desc">{shortDesc}</p>

                        {/* 3-Cell Spec Matrix */}
                        <div className="trip-spec-grid">
                          <div className="trip-spec-cell">
                            <span className="trip-spec-label">PICKUP</span>
                            <span className="trip-spec-val">City Stops</span>
                          </div>
                          <div className="trip-spec-cell">
                            <span className="trip-spec-label">GROUP</span>
                            <span className="trip-spec-val">Small Batch</span>
                          </div>
                          <div className="trip-spec-cell">
                            <span className="trip-spec-label">STAY</span>
                            <span className="trip-spec-val">
                              Curated Camp
                            </span>
                          </div>
                        </div>

                        <div className="trip-info-footer">
                          <div className="trip-info-price">
                            <span className="price-tag">STARTING FROM</span>
                            <div className="price-amount-row">
                              <span className="price-value">
                                ₹
                                {Number(trip.price || 0).toLocaleString(
                                  "en-IN"
                                )}
                              </span>
                              <span className="price-unit">/ person</span>
                            </div>
                          </div>

                          <Link
                            to={`/trip/${trip._id}`}
                            className="trip-info-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <span>View Trail</span>
                            <ArrowRight size={14} />
                          </Link>
                        </div>
                      </div>
                    </TiltCard>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================
          SECTION 3: B11 MANDATORY TAGLINE REVEAL SECTION
          ============================================================ */}
      <TaglineReveal
        eyebrow="Travel Deeper"
        text="Travel deeper with people who share your spirit and curiosity"
        accentWords={["deeper", "spirit"]}
      />

      {/* ============================================================
          SECTION 4: 3-STEP BOOKING ARCHITECTURE (A2 / B3)
          ============================================================ */}
      <section
        className="lx-steps-band"
        aria-labelledby="trips-booking-steps-heading"
      >
        <div className="lx-band-container">
          <ScrollReveal>
            <p className="lx-band-eyebrow">HOW BOOKING WORKS</p>
            <h2 id="trips-booking-steps-heading" className="lx-band-heading">
              Reserve Your Seat in Three Simple Steps
            </h2>
            <p className="lx-band-sub">
              Every departure includes verified city pickup stops, transparent
              inclusions, and instant invoice access in your Traveller
              Dashboard.
            </p>
          </ScrollReveal>

          <div className="lx-steps-grid">
            <ScrollReveal delayMs={0}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">
                  01
                </span>
                <h3 className="lx-step-title">Pick Your Trail &amp; Batch</h3>
                <p className="lx-step-desc">
                  Compare day by day route stops, inclusions, and verified
                  weekend departure dates.
                </p>
              </TiltCard>
            </ScrollReveal>

            <ScrollReveal delayMs={90}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">
                  02
                </span>
                <h3 className="lx-step-title">Select Your Bengaluru Pickup</h3>
                <p className="lx-step-desc">
                  Choose your nearest boarding stop and reserve seats for solo
                  or group travellers online.
                </p>
              </TiltCard>
            </ScrollReveal>

            <ScrollReveal delayMs={180}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">
                  03
                </span>
                <h3 className="lx-step-title">Travel With Verified Captains</h3>
                <p className="lx-step-desc">
                  Access your instant invoice and manage reschedules or refunds
                  from your Traveller Dashboard.
                </p>
              </TiltCard>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Trips;
