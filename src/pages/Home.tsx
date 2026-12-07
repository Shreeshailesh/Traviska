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
  Sparkles,
  ArrowRight,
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
  TaglineReveal,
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
  const { openPolicyModal } = usePolicyModal();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroOffers, setHeroOffers] = useState<HeroCouponOffer[]>([]);
  const [copiedCouponCode, setCopiedCouponCode] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const navigate = useNavigate();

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
            <span className="hero-highlight">Living.</span>
          </h1>

          <p className="description lx-hero-stagger-3">
            Weekend getaways, road trips, backpacking adventures, and unforgettable experiences
            with like-minded travellers.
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
          B11: WORD-BY-WORD SCROLL TAGLINE REVEAL (Directly After Hero)
          ============================================================ */}
      <TaglineReveal
        eyebrow="Travel Deeper"
        text="Travel deeper with people who share your spirit and curiosity"
        accentWords={["deeper", "spirit"]}
      />

      {/* Clear Frosted Glass Scrolling Coupon Offers (Style 2) */}
      {heroOffers.length > 0 && (
        <div className="hero-offers-marquee-wrap" aria-label="Available coupon offers">
          <div className="hero-offers-glass">
            <div className="hero-offers-viewport">
              <div className="hero-offers-track">
                {heroOffers.map((offer) => {
                  const isCopied = copiedCouponCode === offer.code;
                  const label =
                    offer.shortDescription ||
                    (offer.discountType === "flat"
                      ? `Save ₹${offer.value}`
                      : `${offer.value}% Off`);
                  const meta =
                    offer.minBookingAmount && offer.minBookingAmount > 0
                      ? `Min ₹${offer.minBookingAmount.toLocaleString("en-IN")}`
                      : offer.applicableTrips || "All Trips";
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      className="hero-offer-pill"
                      onClick={() => handleCopyHeroCoupon(offer.code)}
                      title={`Click to copy coupon ${offer.code}`}
                    >
                      <span className="hero-offer-label">{label}</span>
                      <span className="hero-offer-code">
                        {isCopied ? "COPIED!" : offer.code}
                      </span>
                      <span className="hero-offer-meta">{meta}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          SECTION 1: POPULAR EXPERIENCES (Exact Match to Design)
          ============================================================ */}
      <section className="nature-section popular-section">
        <ScrollReveal>
          <div className="nature-header">
            <div className="nature-badge">
              <Sparkles size={14} className="badge-icon" />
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
                    {/* CARD IMAGE CONTAINER (Matches Trips Page B3 Nested Radius: 24px outer -> 16px inner) */}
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

                      <span className="home-arch-batch-pill">Open Batch &bull; Bengaluru</span>

                      <div className="home-arch-duration-pill">
                        <Clock size={12} />
                        <span>{durationText}</span>
                      </div>
                    </div>

                    {/* ROUTE PROGRESSION BAR */}
                    <div className="home-arch-route-bar" aria-hidden="true">
                      <span>Bengaluru</span>
                      <span>&rarr;</span>
                      <span>{(trip.location || "Trail").split(",")[0]}</span>
                      <span>&rarr;</span>
                      <span>Base Camp</span>
                    </div>

                    {/* CARD BODY */}
                    <div className="trip-card-content home-arch-content">
                      <div className="trip-card-location home-arch-location">
                        <MapPin size={13} className="location-pin" />
                        <span>{trip.location || "Scenic Trail"}</span>
                      </div>

                      <h3 className="trip-card-heading home-arch-title">{trip.title}</h3>

                      <div className="home-arch-spec-grid">
                        <div className="home-arch-spec-cell">
                          <span className="home-arch-spec-label">PICKUP</span>
                          <span className="home-arch-spec-val">Bengaluru</span>
                        </div>
                        <div className="home-arch-spec-cell">
                          <span className="home-arch-spec-label">GROUP</span>
                          <span className="home-arch-spec-val">Solo &amp; Friends</span>
                        </div>
                        <div className="home-arch-spec-cell">
                          <span className="home-arch-spec-label">STAY</span>
                          <span className="home-arch-spec-val">Curated Camp</span>
                        </div>
                      </div>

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
                          <span>View Trail</span>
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
          {/* CARD 1: Hidden & Curated Trails */}
          <TiltCard className="why-feature-card">
            <div className="why-card-icon-box">
              <MapPin size={22} color="#ffffff" />
            </div>
            <h3 className="why-card-title">Hidden &amp; Curated Trails</h3>
            <p className="why-card-desc">
              Discover untouched waterfalls, secret camping ridges, and offbeat trails far away from crowded tourist circuits.
            </p>
            <MountainRidgesBg />
          </TiltCard>

          {/* CARD 2: Solo & Tribe Community */}
          <TiltCard className="why-feature-card">
            <div className="why-card-icon-box">
              <Users size={22} color="#ffffff" />
            </div>
            <h3 className="why-card-title">Solo &amp; Tribe Community</h3>
            <p className="why-card-desc">
              Join solo or with your friends. Bond around campfires and leave with a lifelong family of fellow storytellers.
            </p>
            <CampingTentBg />
          </TiltCard>

          {/* CARD 3: Intimate Small Groups */}
          <TiltCard className="why-feature-card">
            <div className="why-card-icon-box">
              <Tent size={22} color="#ffffff" />
            </div>
            <h3 className="why-card-title">Intimate Small Groups</h3>
            <p className="why-card-desc">
              Strictly capped group numbers ensure safe, personal, high-energy, and environmentally conscious journeys.
            </p>
            <PineForestBg />
          </TiltCard>

          {/* CARD 4: Experienced Trip Captains */}
          <TiltCard className="why-feature-card">
            <div className="why-card-icon-box">
              <Award size={22} color="#ffffff" />
            </div>
            <h3 className="why-card-title">Experienced Trip Captains</h3>
            <p className="why-card-desc">
              Guided by certified outdoor captains who know every turn of the terrain and prioritize your safety above all else.
            </p>
            <HikerPeakBg />
          </TiltCard>
        </div>
      </section>

      {/* ============================================================
          SECTION: HOMEPAGE MEDIA GALLERY (Moments With Traviska)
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
            <MessageSquare size={13} className="badge-icon" />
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
          5. HOW TRAVISKA WORKS (3-STEP FLOW)
          ============================================================ */}
      <section className="lx-steps-band" aria-labelledby="how-traviska-works-heading">
        <div className="lx-band-container">
          <ScrollReveal>
            <p className="lx-band-eyebrow">SIMPLE PROCESS</p>
            <h2 id="how-traviska-works-heading" className="lx-band-heading">
              How Traviska Works
            </h2>
            <p className="lx-band-sub">
              From picking an itinerary to meeting your group at the departure point, every step stays transparent.
            </p>
          </ScrollReveal>

          <div className="lx-steps-grid">
            <ScrollReveal delayMs={0}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">01</span>
                <h3 className="lx-step-title">Choose Your Expedition</h3>
                <p className="lx-step-desc">
                  Explore weekend getaways and longer group departures with clear day by day itineraries, inclusions, and starting prices.
                </p>
              </TiltCard>
            </ScrollReveal>

            <ScrollReveal delayMs={90}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">02</span>
                <h3 className="lx-step-title">Pick Date &amp; Pickup Point</h3>
                <p className="lx-step-desc">
                  Select an available batch, add traveller details, choose your city pickup stop, and reserve seats seamlessly online.
                </p>
              </TiltCard>
            </ScrollReveal>

            <ScrollReveal delayMs={180}>
              <TiltCard className="lx-step-card">
                <span className="lx-step-num" aria-hidden="true">03</span>
                <h3 className="lx-step-title">Travel With Verified Captains</h3>
                <p className="lx-step-desc">
                  Meet fellow travellers at pickup and experience the journey with vetted captains, curated stays, and local support.
                </p>
              </TiltCard>
            </ScrollReveal>
          </div>
        </div>
      </section>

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
