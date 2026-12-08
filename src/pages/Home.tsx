import { Link, useNavigate } from "react-router-dom";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import axios from "axios";
import { SEO } from "../components/SEO";
import { usePolicyModal } from "../context/PolicyModalContext";
import { API_BASE_URL } from "../api";
import {
  ChevronRight,
  ChevronDown,
  MapPin,
  Clock,
  Users,
  Tent,
  Award,
  Star,
  MessageSquare,
  ArrowRight,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { useTrips } from "../lib/tripsStore";
import {
  TitleBrush,
  MountainRidgesBg,
  CampingTentBg,
  PineForestBg,
  HikerPeakBg,
  FlightTrailDecoration,
  MountainSketchDecoration,
} from "../components/HomeIllustrations";
import { getOptimizedMediaUrl } from "../lib/mediaUrl";
import {
  MagneticButton,
  ScrollReveal,
  TiltCard,
} from "../components/LuxuryMotion";
import "./Home.css";

const HomepageMediaGallery = lazy(() =>
  import("../components/HomepageMediaGallery").then((m) => ({
    default: m.HomepageMediaGallery,
  }))
);

// Same-origin 1080p Full HD (q_auto:best, 1920x1080, H.264 fast-start, audio stripped) for 0ms instant playback + CDN fallback
const HERO_VIDEO_LOCAL_1080P = "/hero-1080p.mp4";
const HERO_VIDEO_CDN_1080P =
  "https://res.cloudinary.com/clpacmp1/video/upload/ac_none,q_auto:best,f_mp4,vc_h264,w_1920/traviska_hero_video.mp4";
const HERO_POSTER_URL = "/hero-poster-1080p.jpg";

const HOME_FAQS = [
  {
    q: "How do I book a trip with Traviska?",
    a: "Browse our curated expeditions on the Trips page, pick your preferred departure batch and number of travellers, choose a pickup point, and complete your reservation online.",
  },
  {
    q: "Can I join a group trip as a solo traveller?",
    a: "Yes. Many Traviska travellers book solo and connect with like-minded explorers in small curated batches led by verified trip captains.",
  },
  {
    q: "How do pickup points and departure timings work?",
    a: "Each trip lists available city pickup points and timings during booking. You can select the most convenient stop before confirming your seat.",
  },
  {
    q: "What is Traviska's cancellation and reschedule policy?",
    a: "Cancellation and reschedule terms depend on how many days before departure you submit your request. You can review the full policy anytime from the policy modal or your Traveller Dashboard.",
  },
  {
    q: "Where can I manage my booking or download my receipt?",
    a: "Sign in to your Traveller Dashboard to view upcoming trips, check payment status, request cancellations or reschedules, and track refund progress.",
  },
  {
    q: "Are there any hidden charges after booking?",
    a: "No. Every trip page lists transparent inclusions, exclusions, and per-person pricing before you proceed to checkout.",
  },
];

interface HeroCouponOffer {
  id: string;
  code: string;
  discountType: "flat" | "percentage";
  value: number;
  minBookingAmount?: number;
  applicableTrips?: string;
  shortDescription?: string;
}

function Home() {
  const { trips, loading, error, retry } = useTrips();
  const [activeHowStep, setActiveHowStep] = useState<1 | 2 | 3>(1);
  const howStepRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [howLitSteps, setHowLitSteps] = useState<boolean[]>([false, false, false]);

  useEffect(() => {
    let rafId: number | null = null;
    const checkHowSteps = () => {
      rafId = null;
      const vh = Math.min(
        window.innerHeight || 800,
        document.documentElement?.clientHeight || 800
      );
      const els = howStepRefs.current;
      setHowLitSteps((prev) => {
        const next = [false, false, false];
        els.forEach((el, idx) => {
          if (!el) return;
          const rect = el.getBoundingClientRect();
          next[idx] = rect.top <= vh * 0.85;
        });
        if (next[0] === prev[0] && next[1] === prev[1] && next[2] === prev[2]) {
          return prev;
        }
        return next;
      });
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(checkHowSteps);
      }
    };

    checkHowSteps();
    const timer = window.setTimeout(checkHowSteps, 200);
    const rootEl = document.getElementById("root");
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, true);
    rootEl?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchmove", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(onScroll, {
        threshold: [0, 0.25, 0.5, 0.75, 1],
      });
      howStepRefs.current.forEach((el) => {
        if (el) observer?.observe(el);
      });
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, true);
      rootEl?.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchmove", onScroll);
      window.removeEventListener("resize", onScroll);
      observer?.disconnect();
    };
  }, []);
  const [previewBatchIdx, setPreviewBatchIdx] = useState(0);
  const [previewPickupIdx, setPreviewPickupIdx] = useState(0);
  const { openPolicyModal } = usePolicyModal();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroOffers, setHeroOffers] = useState<HeroCouponOffer[]>([]);
  const [copiedCouponCode, setCopiedCouponCode] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const travelDeeperRef = useRef<HTMLElement>(null);
  const [tdLitCount, setTdLitCount] = useState(4);
  const [tdDeckOffset, setTdDeckOffset] = useState(0);
  const [mobileTdIdx, setMobileTdIdx] = useState(0);
  const [mobileTdPauseUntil, setMobileTdPauseUntil] = useState(0);
  const tdPointerStartX = useRef<number | null>(null);
  const tdDidDrag = useRef(false);
  const navigate = useNavigate();

  const tripsWithImages = trips.filter(
    (t: any) => typeof t?.image === "string" && t.image.trim().length > 0
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (Date.now() < mobileTdPauseUntil) return;
      setMobileTdIdx((prev) => (prev + 1) % 3);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [mobileTdPauseUntil]);

  useEffect(() => {
    if (tripsWithImages.length <= 3) {
      setTdDeckOffset(0);
      return;
    }
    const timer = window.setInterval(() => {
      setTdDeckOffset((prev) => (prev + 1) % tripsWithImages.length);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [tripsWithImages.length]);

  const TD_WORDS = [
    "Travel",
    "deeper",
    "with",
    "people",
    "who",
    "share",
    "your",
    "spirit",
    "and",
    "curiosity",
  ];

  useEffect(() => {
    let rafId: number | null = null;
    const updateScroll = () => {
      rafId = null;
      const el = travelDeeperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = Math.min(
        1,
        Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.6 + rect.height * 0.35))
      );
      const count = Math.max(2, Math.round(progress * TD_WORDS.length));
      setTdLitCount(count);
    };
    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    let active = true;
    axios
      .get(`${API_BASE_URL}/coupons/available`)
      .then((res) => {
        if (!active) return;
        if (res.data?.success && Array.isArray(res.data.offers)) {
          setHeroOffers(res.data.offers);
        }
      })
      .catch(() => {
        // Silently omit offer marquee if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyHeroCoupon = (code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCouponCode(code);
    window.setTimeout(() => {
      setCopiedCouponCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  // Enforce autoplay on mobile & desktop browsers (iOS Safari, Android Chrome, Mac Safari)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // React does not always serialize the HTML `muted` / `playsinline` attributes
    // on initial render; iOS Safari checks the attributes for autoplay eligibility.
    video.defaultMuted = true;
    video.muted = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "true");

    const playVideo = () => {
      if (!video.paused) return;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Fallback if autoplay is restricted (e.g. Low Power Mode) until first touch
          const handleFirstInteraction = () => {
            video.play().catch(() => {});
          };
          window.addEventListener("touchstart", handleFirstInteraction, {
            once: true,
            passive: true,
          });
          window.addEventListener("click", handleFirstInteraction, {
            once: true,
          });
        });
      }
    };

    playVideo();
    video.addEventListener("loadeddata", playVideo);
    video.addEventListener("canplay", playVideo);

    // Pause 1080p video decoder when hero is scrolled completely out of view so scroll animations never lag
    let isHeroInView = true;
    const heroObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isHeroInView = entry.isIntersecting;
              if (isHeroInView) {
                playVideo();
              } else if (!video.paused) {
                video.pause();
              }
            },
            { threshold: 0.05 }
          )
        : null;

    if (heroObserver) {
      heroObserver.observe(video);
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isHeroInView) {
        playVideo();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      heroObserver?.disconnect();
      video.removeEventListener("loadeddata", playVideo);
      video.removeEventListener("canplay", playVideo);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const scrollToContent = () => {
    window.scrollTo({
      top: window.innerHeight - 70,
      behavior: "smooth",
    });
  };

  return (
    <div className="home-page-container">
      <SEO
        title="Group Trips & Weekend Getaways from Bangalore | Traviska"
        description="Discover curated group trips, weekend getaways, and trekking expeditions departing from Bangalore with Traviska. Join a verified community of explorers and solo travellers."
        canonical="https://traviska.com/"
        robots="index, follow"
      />
      {/* ============================================================
          HERO SECTION
          ============================================================ */}
      <section className="hero">
        <video
          ref={videoRef}
          className="hero-video"
          src={HERO_VIDEO_LOCAL_1080P}
          autoPlay
          muted
          loop
          playsInline
          controls={false}
          disablePictureInPicture
          disableRemotePlayback
          preload="auto"
          poster={HERO_POSTER_URL}
        >
          <source src={HERO_VIDEO_LOCAL_1080P} type="video/mp4" />
          <source src={HERO_VIDEO_CDN_1080P} type="video/mp4" />
          Your browser does not support the video tag.
        </video>

        <div className="overlay"></div>

        <div className="hero-content">
          <p className="tagline lx-hero-stagger-1">
            TRAVEL &nbsp;•&nbsp; EXPLORE &nbsp;•&nbsp; EXPERIENCE
          </p>

          <h1 className="lx-hero-stagger-2">
            Stories Worth{" "}
            <span className="hero-highlight">Living</span>
          </h1>

          <p className="description lx-hero-stagger-3">
            <span className="description-categories">
              Weekend getaways &middot; Road trips &middot; Backpacking adventures
            </span>
            <span className="description-sub">
              Unforgettable experiences with like-minded travellers.
            </span>
          </p>

          <Link to="/trips" className="lx-hero-stagger-4" style={{ display: "inline-block" }}>
            <button type="button" className="hero-cta lx-tactile-btn">
              Explore Trips <ChevronRight size={20} />
            </button>
          </Link>
        </div>

        {/* Scroll indicator */}
        <button
          type="button"
          className="scroll-indicator"
          onClick={scrollToContent}
          aria-label="Scroll down"
        >
          <ChevronDown size={22} />
        </button>
      </section>

      {/* ============================================================
          B11: TRAVEL DEEPER SPLIT SECTION (Matching Approved Mockup)
          ============================================================ */}
      {(() => {
        const fallbackCards = [
          {
            id: "",
            title: "Highland Trail",
            badge: "Highland Trail",
            image:
              "https://images.unsplash.com/photo-1501555088652-021faa106b9b?w=700&auto=format&fit=crop&q=80",
          },
          {
            id: "",
            title: "Campfire Escape",
            badge: "Campfire Escape",
            image:
              "https://images.unsplash.com/photo-1517824806704-9040b037703b?w=700&auto=format&fit=crop&q=80",
          },
          {
            id: "",
            title: "Summit Ridge",
            badge: "Summit Ridge",
            image:
              "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=700&auto=format&fit=crop&q=80",
          },
        ];

        const tdDeck = [0, 1, 2].map((slot) => {
          const trip =
            tripsWithImages.length > slot
              ? tripsWithImages[(tdDeckOffset + slot) % tripsWithImages.length]
              : null;
          if (!trip) return fallbackCards[slot];
          const title = trip.title || fallbackCards[slot].title;
          return {
            id: trip._id || "",
            title,
            badge: title,
            image: getOptimizedMediaUrl(trip.image, 700, "image"),
          };
        });

        return (
          <section ref={travelDeeperRef} className="travel-deeper-band" aria-label="Travel Deeper">
            <div className="travel-deeper-inner">
              <div className="travel-deeper-left">
                <p className="travel-deeper-eyebrow">TRAVEL DEEPER</p>
                <h2 className="travel-deeper-heading">
                  {TD_WORDS.map((word, idx) => {
                    const clean = word.toLowerCase();
                    const isLit = idx < tdLitCount;
                    const isAccent = clean === "deeper" || clean === "spirit";
                    return (
                      <span
                        key={`${word}-${idx}`}
                        className={`td-word ${isLit ? "lit" : ""} ${isAccent ? "accent" : ""}`.trim()}
                      >
                        {word}
                      </span>
                    );
                  })}
                </h2>
                <p className="travel-deeper-sub">
                  Curated expedition journeys, backcountry retreats, and wild encounters for curious souls.
                </p>
                <div className="travel-deeper-actions">
                  <Link to="/trips" className="td-btn-primary">
                    Find your next journey
                  </Link>
                  <Link to="/trips" className="td-btn-secondary">
                    View group trips
                  </Link>
                </div>
              </div>

              <div
                className="travel-deeper-orbit-stage"
                onPointerDown={(e) => {
                  tdPointerStartX.current = e.clientX;
                  tdDidDrag.current = false;
                }}
                onPointerUp={(e) => {
                  if (tdPointerStartX.current === null) return;
                  const dx = e.clientX - tdPointerStartX.current;
                  tdPointerStartX.current = null;
                  if (Math.abs(dx) > 20) {
                    tdDidDrag.current = true;
                    setMobileTdPauseUntil(Date.now() + 5000);
                    setMobileTdIdx((prev) => (dx < 0 ? (prev + 1) % 3 : (prev + 2) % 3));
                  }
                }}
                onPointerCancel={() => {
                  tdPointerStartX.current = null;
                }}
              >
                {tdDeck.map((item, idx) => {
                  const mobilePos = (idx - mobileTdIdx + 3) % 3;
                  const mobilePosClass =
                    mobilePos === 0 ? "td-m-front" : mobilePos === 1 ? "td-m-right" : "td-m-left";
                  return (
                    <Link
                      key={idx}
                      to={item.id ? `/trip/${item.id}` : "/trips"}
                      draggable={false}
                      className={`td-orbit-card td-orbit-slot-${idx} ${mobilePosClass}`}
                      onClick={(e) => {
                        if (tdDidDrag.current) {
                          e.preventDefault();
                          tdDidDrag.current = false;
                          return;
                        }
                        if (window.innerWidth <= 900 && mobilePos !== 0) {
                          e.preventDefault();
                          setMobileTdPauseUntil(Date.now() + 5000);
                          setMobileTdIdx(idx);
                        }
                      }}
                    >
                      <img src={item.image} alt={item.title} loading="lazy" draggable={false} />
                      <span className="td-card-pill td-pill-bottom">{item.badge}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Full-Width Lime Offer Ticker Ribbon */}
      {heroOffers.length > 0 && (() => {
        const repeatCount = Math.max(4, Math.ceil(6 / heroOffers.length));
        const ribbonItems = Array.from({ length: repeatCount }, () => heroOffers).flat();
        const renderGroup = (groupKey: string) =>
          ribbonItems.map((offer, idx) => {
            const isCopied = copiedCouponCode === offer.code;
            const label =
              offer.shortDescription ||
              (offer.discountType === "flat"
                ? `₹${offer.value} FLAT OFF`
                : `${offer.value}% OFF`);
            const meta =
              offer.minBookingAmount && offer.minBookingAmount > 0
                ? `MIN ₹${offer.minBookingAmount.toLocaleString("en-IN")}`
                : (offer.applicableTrips || "ALL TRIPS").toUpperCase();
            return (
              <button
                key={`${groupKey}-${offer.id}-${idx}`}
                type="button"
                className="hero-offer-pill"
                onClick={() => handleCopyHeroCoupon(offer.code)}
                title={`Click to copy coupon ${offer.code}`}
              >
                <span className="hero-offer-star" aria-hidden="true">✦</span>
                <span className="hero-offer-label">{label}</span>
                <span className="hero-offer-sep">—</span>
                <span className="hero-offer-code">
                  {isCopied ? "COPIED!" : `CODE: ${offer.code}`}
                </span>
                <span className="hero-offer-meta">({meta})</span>
                <span className="hero-offer-tap">
                  {isCopied ? "✓ READY AT CHECKOUT" : "• TAP TO COPY"}
                </span>
              </button>
            );
          });

        return (
          <div className="hero-offers-marquee-wrap" aria-label="Available coupon offers">
            <div className="hero-offers-glass">
              <div className="hero-offers-viewport">
                <div className="hero-offers-track">
                  <div className="hero-offers-group">{renderGroup("a")}</div>
                  <div className="hero-offers-group" aria-hidden="true">{renderGroup("b")}</div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============================================================
          SECTION 1: POPULAR EXPERIENCES (Exact Match to Design)
          ============================================================ */}
      <section className="nature-section popular-section">
        <ScrollReveal>
          <div className="nature-header">
            <div className="nature-badge">
              <span>FEATURED EXPEDITIONS</span>
            </div>
            <h2 className="nature-title">Popular Experiences</h2>
            <TitleBrush />
            <p className="nature-subtitle">
              Handpicked journeys crafted for thrill, serenity, and lifelong memories.
            </p>
          </div>
        </ScrollReveal>

        {loading ? (
          <div
            className="popular-cards-grid"
            aria-busy="true"
            aria-label="Loading handpicked journeys"
          >
            {[0, 1, 2].map((i) => (
              <div className="nature-trip-card trip-skeleton-card" key={`sk-${i}`} aria-hidden="true">
                <div className="trip-card-media trip-skeleton-media skeleton-shimmer" />
                <div className="trip-card-content">
                  <div className="skeleton-line skeleton-shimmer" style={{ width: "45%" }} />
                  <div className="skeleton-line skeleton-line-lg skeleton-shimmer" style={{ width: "80%" }} />
                  <div className="trip-card-divider"></div>
                  <div className="skeleton-line skeleton-shimmer" style={{ width: "35%" }} />
                  <div className="skeleton-btn skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="nature-loading">
            <p>We couldn't load our journeys right now.</p>
            <button type="button" className="popular-view-all-btn" onClick={retry}>
              <span>Try Again</span>
              <ArrowRight size={16} />
            </button>
          </div>
        ) : trips.length === 0 ? (
          <div className="nature-loading">
            <p>Exciting new journeys are being curated right now. Check back soon!</p>
          </div>
        ) : (
          <>
            <div className="popular-cards-grid">
              {trips.slice(0, 6).map((trip: any, index: number) => {
                const durationText =
                  trip.duration?.trim() ||
                  (index % 3 === 0
                    ? "3 Days / 2 Nights"
                    : index % 3 === 1
                    ? "2 Days / 1 Night"
                    : "4 Days / 3 Nights");

                return (
                  <ScrollReveal key={trip._id} delayMs={(index % 3) * 80}>
                    <TiltCard
                      className="nature-trip-card home-arch-card"
                      onClick={() => navigate(`/trip/${trip._id}`)}
                    >
                    {/* CARD IMAGE CONTAINER */}
                    <div className="home-arch-media">
                      {trip.image?.trim() ? (
                        <img
                          src={getOptimizedMediaUrl(trip.image, 640)}
                          alt={trip.title}
                          className="trip-card-img"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="trip-card-no-img">
                          <span>Traviska Expedition</span>
                        </div>
                      )}

                      <div className="home-arch-duration-pill">
                        <Clock size={12} />
                        <span>{durationText}</span>
                      </div>
                    </div>

                    {/* CARD BODY */}
                    <div className="trip-card-content home-arch-content">
                      <div className="trip-card-location home-arch-location">
                        <MapPin size={13} className="location-pin" />
                        <span>{trip.location || "Scenic Trail"}</span>
                      </div>

                      <h3 className="trip-card-heading home-arch-title">{trip.title}</h3>

                      <p className="home-arch-meta-line">
                        Bengaluru pickup &middot; Solo &amp; friends &middot; Curated stay
                      </p>

                      <div className="home-arch-footer">
                        <div className="pricing-col">
                          <span className="pricing-label">STARTING FROM</span>
                          <div className="home-arch-price-row">
                            <span className="pricing-val home-arch-price">
                              ₹{Number(trip.price || 0).toLocaleString("en-IN")}
                            </span>
                            <span className="home-arch-price-unit">/ person</span>
                          </div>
                        </div>

                        <Link
                          to={`/trip/${trip._id}`}
                          className="home-arch-btn"
                          style={{ textDecoration: "none" }}
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          <span>View Trip</span>
                          <ArrowRight size={15} />
                        </Link>
                      </div>
                    </div>
                    </TiltCard>
                  </ScrollReveal>
                );
              })}
            </div>

            {/* VIEW ALL TRIPS BUTTON */}
            <div className="popular-view-all-wrap">
              <MagneticButton>
                <Link
                  to="/trips"
                  className="popular-view-all-btn"
                  style={{ textDecoration: "none" }}
                >
                  <span>View All Trips</span>
                  <ArrowRight size={16} />
                </Link>
              </MagneticButton>
            </div>
          </>
        )}
      </section>

      {/* ============================================================
          SECTION 2: WHY TRAVEL WITH TRAVISKA? (Exact Match to Design)
          ============================================================ */}
      <section className="nature-section why-travel-section">
        <ScrollReveal>
          <div className="nature-header">
            <div className="nature-badge">
              <span>THE TRAVISKA DIFFERENCE</span>
            </div>
            <h2 className="nature-title">Why Travel With Traviska?</h2>
            <TitleBrush />
            <p className="nature-subtitle">
              More than ordinary sightseeing — we craft raw adventures, deep connections, and stories that stay with you forever.
            </p>
          </div>
        </ScrollReveal>

        <div className="why-cards-grid">
          {[
            {
              num: "01",
              icon: <MapPin size={20} strokeWidth={1.8} />,
              title: "Hidden & Curated Trails",
              desc: "Discover untouched waterfalls, secret camping ridges, and offbeat trails far away from crowded tourist circuits.",
              bg: <MountainRidgesBg />,
            },
            {
              num: "02",
              icon: <Users size={20} strokeWidth={1.8} />,
              title: "Solo & Tribe Community",
              desc: "Join solo or with your friends. Bond around campfires and leave with a lifelong family of fellow storytellers.",
              bg: <CampingTentBg />,
            },
            {
              num: "03",
              icon: <Tent size={20} strokeWidth={1.8} />,
              title: "Intimate Small Groups",
              desc: "Strictly capped group numbers ensure safe, personal, high-energy, and environmentally conscious journeys.",
              bg: <PineForestBg />,
            },
            {
              num: "04",
              icon: <Award size={20} strokeWidth={1.8} />,
              title: "Experienced Trip Captains",
              desc: "Guided by certified outdoor captains who know every turn of the terrain and prioritize your safety above all else.",
              bg: <HikerPeakBg />,
            },
          ].map((item) => (
            <div key={item.num} className="why-feature-card">
              <div className="why-card-top-row">
                <span className="why-card-num">{item.num}</span>
                <span className="why-card-icon-plain" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <h3 className="why-card-title">{item.title}</h3>
              <p className="why-card-desc">{item.desc}</p>
              {item.bg}
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION: HOMEPAGE MEDIA GALLERY (The Journey, In Frames.)
          Continuous Dual-Row Cinematic Marquee
          ============================================================ */}
      <Suspense fallback={<div style={{ minHeight: 360 }} aria-hidden="true" />}>
        <HomepageMediaGallery />
      </Suspense>

      {/* ============================================================
          SECTION 3: TRAVELLER STORIES (Exact Match to Design)
          ============================================================ */}
      <section className="nature-section stories-section">
        {/* Background decorations: sketch on left, airplane trail on right */}
        <MountainSketchDecoration />
        <FlightTrailDecoration />

        <div className="nature-header">
          <div className="nature-badge">
            <span>TRAVELLER STORIES</span>
          </div>
          <h2 className="nature-title">Traveller Stories</h2>
          <TitleBrush />
          <p className="nature-subtitle">
            Unfiltered memories, friendships, and reviews shared by our travellers.
          </p>
        </div>

        <ScrollReveal delayMs={80}>
          <div className="stories-cards-grid">
          {/* STORY 1: Rahul Sharma */}
          <TiltCard className="nature-story-card">
            <div className="story-speech-bubble">
              <span>❝</span>
            </div>

            <div className="story-stars-row">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} fill="#f59e0b" color="#f59e0b" />
              ))}
            </div>

            <p className="story-body-quote">
              "Traviska gave me so much more than a weekend getaway. Travelling solo for the first time felt welcoming. I found an incredible circle of friends and memories I still smile about every day."
            </p>

            <div className="story-card-separator"></div>

            <div className="story-profile-row">
              <div className="story-avatar-circle">R</div>
              <div className="story-profile-info">
                <h3 className="story-name">Rahul Sharma</h3>
                <span className="story-trip-name">Wayanad Expedition</span>
              </div>
            </div>
          </TiltCard>

          {/* STORY 2: Ananya Hegde */}
          <TiltCard className="nature-story-card">
            <div className="story-speech-bubble">
              <span>❝</span>
            </div>

            <div className="story-stars-row">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} fill="#f59e0b" color="#f59e0b" />
              ))}
            </div>

            <p className="story-body-quote">
              "The experience was planned to absolute perfection. Hidden sunrise spots, zero hassle, and the trip captain made everyone feel completely at home. You can tell they genuinely care about travel."
            </p>

            <div className="story-card-separator"></div>

            <div className="story-profile-row">
              <div className="story-avatar-circle">A</div>
              <div className="story-profile-info">
                <h3 className="story-name">Ananya Hegde</h3>
                <span className="story-trip-name">Ooty &amp; Coonoor Trail</span>
              </div>
            </div>
          </TiltCard>

          {/* STORY 3: Arjun Nair */}
          <TiltCard className="nature-story-card">
            <div className="story-speech-bubble">
              <span>❝</span>
            </div>

            <div className="story-stars-row">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} fill="#f59e0b" color="#f59e0b" />
              ))}
            </div>

            <p className="story-body-quote">
              "From strangers sitting quietly in a bus to singing campfire songs together under starry skies. That transformation is what Traviska creates. Unforgettable!"
            </p>

            <div className="story-card-separator"></div>

            <div className="story-profile-row">
              <div className="story-avatar-circle">A</div>
              <div className="story-profile-info">
                <h3 className="story-name">Arjun Nair</h3>
                <span className="story-trip-name">Gokarna Beach Trek</span>
              </div>
            </div>
          </TiltCard>
        </div>
        </ScrollReveal>

        {/* 3 Pagination dots matching screenshot */}
        <div className="stories-pagination-dots">
          <span className="dot"></span>
          <span className="dot active"></span>
          <span className="dot"></span>
        </div>
      </section>

      {/* ============================================================
          5. HOW TRAVISKA WORKS (INTERACTIVE STEP SHOWCASE)
          ============================================================ */}
      {(() => {
        const previewTrip: any = trips[0] || null;
        const previewId = previewTrip?._id || "";
        const previewTitle = previewTrip?.title || "Coorg Weekend Expedition";
        const previewDuration = previewTrip?.duration || "3 Days / 2 Nights";
        const previewPrice = Number(previewTrip?.price || 4999);
        const previewImg = previewTrip?.image
          ? getOptimizedMediaUrl(previewTrip.image, 900, "image")
          : "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=900&auto=format&fit=crop&q=80";

        const realBatches = Array.isArray(previewTrip?.departures) && previewTrip.departures.length > 0
          ? previewTrip.departures.slice(0, 3).map((d: any) => ({
              label: d.formattedDate || new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
              slotsLeft: Math.max(0, Number(d.totalSlots || 12) - Number(d.bookedSlots || 0)),
            }))
          : [
              { label: "14 Dec", slotsLeft: 4 },
              { label: "21 Dec", slotsLeft: 8 },
              { label: "28 Dec", slotsLeft: 10 },
            ];

        const pickupStops = [
          { name: "Silk Board", time: "10:00 PM" },
          { name: "Majestic", time: "10:30 PM" },
          { name: "Yeshwanthpur", time: "11:00 PM" },
        ];

        const safeBatch = realBatches[previewBatchIdx] || realBatches[0];
        const safePickup = pickupStops[previewPickupIdx] || pickupStops[0];

        const steps = [
          {
            id: 1 as const,
            num: "01",
            title: "Choose Your Expedition",
            desc: "Explore weekend getaways and longer group departures with clear day-by-day itineraries, inclusions, and starting prices.",
          },
          {
            id: 2 as const,
            num: "02",
            title: "Pick Date & Pickup Point",
            desc: "Select an available batch, add traveller details, choose your city pickup stop, and reserve seats seamlessly online.",
          },
          {
            id: 3 as const,
            num: "03",
            title: "Travel With Verified Captains",
            desc: "Meet fellow travellers at pickup and experience the journey with vetted captains, curated stays, and local support.",
          },
        ];

        const previewCardEl = (
          <div className="how-preview-card">
            {activeHowStep === 1 && (
              <>
                <div className="how-preview-img-wrap">
                  <img src={previewImg} alt={previewTitle} className="how-preview-img" loading="lazy" />
                  <span className="how-preview-duration-pill">{previewDuration}</span>
                </div>
                <div className="how-preview-body">
                  <h3 className="how-preview-title">{previewTitle}</h3>
                  <div className="how-preview-meta-pill">
                    <Calendar size={14} />
                    <span>{safeBatch.label} • {safePickup.name} Pickup</span>
                  </div>
                  <div className="how-preview-captain-row">
                    <span className="how-preview-captain-avatar">CA</span>
                    <div className="how-preview-captain-text">
                      <strong>Capt. Arjun</strong>
                      <span>Verified Wilderness Lead</span>
                    </div>
                    <span className="how-preview-verified-dot">Verified</span>
                  </div>
                  <div className="how-preview-footer">
                    <div className="how-preview-price">
                      <strong>₹{previewPrice.toLocaleString("en-IN")}</strong>
                      <span>/ person</span>
                    </div>
                    <Link
                      to={previewId ? `/trip/${previewId}` : "/trips"}
                      className="how-preview-cta"
                    >
                      <span>Reserve Seat</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              </>
            )}

            {activeHowStep === 2 && (
              <div className="how-preview-body how-preview-body-padded">
                <div className="how-preview-step-head">
                  <div>
                    <span className="how-preview-kicker">BOOKING PREVIEW</span>
                    <h3 className="how-preview-title" style={{ marginBottom: 0 }}>{previewTitle}</h3>
                  </div>
                  <span className="how-preview-step-badge">Step 2 of 3</span>
                </div>

                <div className="how-preview-block">
                  <div className="how-preview-label">Select Departure Batch</div>
                  <div className="how-preview-batch-row">
                    {realBatches.map((b: any, idx: number) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewBatchIdx(idx)}
                        className={`how-batch-pill ${previewBatchIdx === idx ? "active" : ""}`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="how-preview-block">
                  <div className="how-preview-label">Choose Pickup Stop</div>
                  <div className="how-preview-pickup-list">
                    {pickupStops.map((stop, idx) => (
                      <button
                        key={stop.name}
                        type="button"
                        onClick={() => setPreviewPickupIdx(idx)}
                        className={`how-pickup-row ${previewPickupIdx === idx ? "active" : ""}`}
                      >
                        <span className="how-pickup-radio" />
                        <span className="how-pickup-name">{stop.name}</span>
                        <span className="how-pickup-time">{stop.time}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="how-preview-footer">
                  <div className="how-preview-lock-note">
                    <ShieldCheck size={15} color="#166534" />
                    <span>Instant Seat Lock</span>
                  </div>
                  <Link
                    to={previewId ? `/trip/${previewId}` : "/trips"}
                    className="how-preview-cta"
                  >
                    <span>Lock Your Seat</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            )}

            {activeHowStep === 3 && (
              <div className="how-preview-body how-preview-body-padded">
                <div className="how-preview-step-head">
                  <div>
                    <span className="how-preview-kicker">ON-TRIP EXPERIENCE</span>
                    <h3 className="how-preview-title" style={{ marginBottom: 0 }}>{previewTitle}</h3>
                  </div>
                  <span className="how-preview-step-badge">Step 3 of 3</span>
                </div>

                <div className="how-captain-feature-box">
                  <span className="how-preview-captain-avatar lg">CA</span>
                  <div className="how-preview-captain-text">
                    <strong>Capt. Arjun • 4.9 ★</strong>
                    <span>Certified Outdoor Lead • First-Aid Trained</span>
                  </div>
                </div>

                <div className="how-preview-perks">
                  <div className="how-perk-row">
                    <MessageSquare size={15} color="#166534" />
                    <span>Traveller WhatsApp Group link shared before departure</span>
                  </div>
                  <div className="how-perk-row">
                    <ShieldCheck size={15} color="#166534" />
                    <span>Verified stays, transport &amp; 24/7 captain support</span>
                  </div>
                </div>

                <div className="how-preview-footer">
                  <div className="how-preview-lock-note">
                    <Star size={15} color="#166534" fill="#166534" />
                    <span>100% Captain-Led</span>
                  </div>
                  <Link to="/trips" className="how-preview-cta">
                    <span>Explore Trips</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        );

        return (
          <section className="how-works-section" aria-labelledby="how-traviska-works-heading">
            <div className="how-works-container">
              <div className="how-works-left">
                <p className="how-works-eyebrow">SIMPLE PROCESS</p>
                <h2 id="how-traviska-works-heading" className="how-works-heading">
                  How Traviska Works
                </h2>
                <p className="how-works-sub">
                  From picking an itinerary to meeting your group at the departure point, every step stays transparent.
                </p>

                <div className="how-works-preview-mobile">
                  {previewCardEl}
                </div>

                <div className="how-works-steps" role="tablist" aria-label="How Traviska Works Steps">
                  {steps.map((s, idx) => {
                    const isActive = activeHowStep === s.id;
                    const isLit = howLitSteps[idx];
                    return (
                      <button
                        key={s.id}
                        ref={(el) => {
                          howStepRefs.current[idx] = el;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveHowStep(s.id)}
                        className={`how-step-row ${isActive ? "active" : ""} ${isLit ? "is-lit" : ""}`.trim()}
                      >
                        <div className="how-step-header">
                          <span className="how-step-num">{s.num}</span>
                          <h3 className="how-step-title">{s.title}</h3>
                        </div>
                        <p className="how-step-desc">{s.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="how-works-mobile-cta-wrap">
                  <Link to="/trips" className="how-works-mobile-cta">
                    <span>Explore Upcoming Trips</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>

              <div className="how-works-right">
                {previewCardEl}
              </div>
            </div>
          </section>
        );
      })()}

      {/* ============================================================
          6. FREQUENTLY ASKED QUESTIONS
          ============================================================ */}
      <section className="lx-faq-band" aria-labelledby="home-faq-heading">
        <div className="lx-band-container">
          <ScrollReveal>
            <p className="lx-band-eyebrow" style={{ color: "#2d5a1e" }}>
              GOOD TO KNOW
            </p>
            <h2
              id="home-faq-heading"
              className="lx-band-heading"
              style={{ color: "#102a17" }}
            >
              Frequently Asked Questions
            </h2>
            <p className="lx-band-sub" style={{ color: "#46604d" }}>
              Clear answers on bookings, solo travel, pickup points, and{" "}
              <button
                type="button"
                onClick={() => openPolicyModal("cancellation")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#1b4b24",
                  fontWeight: 700,
                  textDecoration: "underline",
                  cursor: "pointer",
                  font: "inherit",
                }}
              >
                cancellation &amp; refund policies
              </button>
              .
            </p>
          </ScrollReveal>

          <div className="lx-faq-list">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className={`lx-faq-item ${isOpen ? "open" : ""}`}
                >
                  <button
                    type="button"
                    className="lx-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      style={{
                        flexShrink: 0,
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    />
                  </button>
                  {isOpen && <p className="lx-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
