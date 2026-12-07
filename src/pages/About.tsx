import { Compass, Users, ShieldCheck, MapPin, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SEO } from "../components/SEO";
import { MagneticButton, ScrollReveal, TiltCard } from "../components/LuxuryMotion";
import aboutBg from "../assets/about.jpg";
import "./AboutContact.css";

function About() {
  return (
    <div className="tc-page tc-about-page">
      <SEO
        title="About Traviska | Group Travel Community in Bengaluru"
        description="Traviska is Bengaluru's community-first travel company creating immersive, unscripted group journeys. Learn about our story, travel approach, and ethos."
        canonical="https://traviska.com/about"
        robots="index, follow"
      />

      {/* Preserved Full-Bleed Cinematic Mountain Backdrop (about.jpg) */}
      <div className="tc-hero-backdrop" aria-hidden="true">
        <img
          src={aboutBg}
          alt=""
          className="tc-hero-bg-img"
        />
        <div className="tc-hero-overlay" />
        <svg
          className="tc-wave-svg"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
        >
          <path
            d="M0,160 C240,95 480,205 720,140 C960,75 1200,175 1440,120 L1440,220 L0,220 Z"
            fill="rgba(168, 224, 99, 0.08)"
          />
          <path
            d="M0,185 C320,120 620,210 960,150 C1180,115 1320,165 1440,145"
            fill="none"
            stroke="rgba(168, 224, 99, 0.25)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="tc-container tc-about-container">
        {/* 1. HERO HEADER OVER MOUNTAIN BACKDROP */}
        <ScrollReveal>
          <header className="tc-hero-header tc-about-hero-header">
            <div className="tc-eyebrow-pill tc-about-eyebrow-pill">
              <span className="tc-about-dot" />
              <span>OUR STORY · BENGALURU TRAVEL COMMUNITY</span>
            </div>

            <h1 className="tc-about-main-title">
              Stories Worth <span className="tc-about-accent">Living.</span>
            </h1>

            <p className="tc-about-hero-subtitle">
              Traviska was born from a simple belief: travel is more than ticking off destinations. It is about genuine human connections, unscripted adventures, and the raw joy of being out in nature with people who share your spirit.
            </p>

            <div className="tc-about-trust-row">
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Community First Tribe</span>
              </span>
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Solo &amp; Group Friendly</span>
              </span>
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Verified Trip Captains</span>
              </span>
            </div>
          </header>
        </ScrollReveal>

        {/* 2. THREE ARCHITECTURAL FEATURE CARDS (Skill B3 Nested Radius: 24px outer -> 8px inner) */}
        <ScrollReveal delayMs={80}>
          <section className="tc-about-features-grid" aria-label="What defines Traviska">
            {/* Card 1 */}
            <TiltCard className="tc-about-feature-card">
              <div className="tc-about-card-top-row">
                <div className="tc-about-icon-badge">
                  <Users size={20} />
                </div>
                <span className="tc-about-step-tag">01 · COMMUNITY</span>
              </div>
              <div className="tc-about-card-content">
                <h2 className="tc-about-card-title">A Community First Tribe</h2>
                <p className="tc-about-card-desc">
                  Most of our travellers join solo. Our group journeys bring like minded people together around campfires and trails, and many leave as lifelong friends.
                </p>
              </div>
              <div className="tc-about-card-specs">
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">TRAVELLERS</span>
                  <span className="tc-about-spec-value">Solo &amp; Friends</span>
                </div>
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">BATCH SIZE</span>
                  <span className="tc-about-spec-value">Small Groups</span>
                </div>
              </div>
            </TiltCard>

            {/* Card 2 */}
            <TiltCard className="tc-about-feature-card">
              <div className="tc-about-card-top-row">
                <div className="tc-about-icon-badge">
                  <Compass size={20} />
                </div>
                <span className="tc-about-step-tag">02 · CURATION</span>
              </div>
              <div className="tc-about-card-content">
                <h2 className="tc-about-card-title">Carefully Curated</h2>
                <p className="tc-about-card-desc">
                  From scenic trails and local stays to sunrise viewpoints and campfire evenings, every itinerary is thoughtfully planned for meaningful group experiences.
                </p>
              </div>
              <div className="tc-about-card-specs">
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">ROUTES</span>
                  <span className="tc-about-spec-value">Offbeat Trails</span>
                </div>
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">STAYS</span>
                  <span className="tc-about-spec-value">Vetted Camps</span>
                </div>
              </div>
            </TiltCard>

            {/* Card 3 */}
            <TiltCard className="tc-about-feature-card">
              <div className="tc-about-card-top-row">
                <div className="tc-about-icon-badge">
                  <ShieldCheck size={20} />
                </div>
                <span className="tc-about-step-tag">03 · TRUST</span>
              </div>
              <div className="tc-about-card-content">
                <h2 className="tc-about-card-title">Safety &amp; Responsibility</h2>
                <p className="tc-about-card-desc">
                  Your trust matters. Our group departures are supported by dedicated trip captains, coordinated transport, and responsible travel practices.
                </p>
              </div>
              <div className="tc-about-card-specs">
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">LEADERSHIP</span>
                  <span className="tc-about-spec-value">Verified Captains</span>
                </div>
                <div className="tc-about-spec-cell">
                  <span className="tc-about-spec-label">POLICIES</span>
                  <span className="tc-about-spec-value">Clear Terms</span>
                </div>
              </div>
            </TiltCard>
          </section>
        </ScrollReveal>

        {/* 3. WHY TRAVISKA EXISTS + 4-PILLAR MATRIX (Skill B3 Nested Radii: 24px outer -> 16px inner cards -> 8px icon badges) */}
        <ScrollReveal delayMs={120}>
          <section className="tc-about-story-band" aria-label="Why Traviska exists">
            <div className="tc-about-story-copy">
              <div>
                <div className="tc-about-section-eyebrow">WHY TRAVISKA EXISTS</div>
                <h2 className="tc-about-section-heading">
                  Travel Deeper, <span className="tc-about-accent">Together.</span>
                </h2>
              </div>
              <p className="tc-about-section-lead">
                Traviska brings together travellers who love exploring offbeat trails, local cultures, and scenic escapes that do not always make it to the top of a tourist checklist.
              </p>
              <p className="tc-about-section-text">
                From Bengaluru, we design group journeys that blend adventure, nature, and meaningful connections for travellers who want more from their time away.
              </p>
              <div className="tc-about-route-strip">
                <span>Bengaluru Hub</span>
                <span className="tc-about-route-arrow">→</span>
                <span>Western Ghats</span>
                <span className="tc-about-route-arrow">→</span>
                <span>Coastal Trails</span>
                <span className="tc-about-route-arrow">→</span>
                <span>Lifelong Tribe</span>
              </div>
            </div>

            <div className="tc-about-pillars-grid">
              <div className="tc-about-pillar-item">
                <div className="tc-about-pillar-header">
                  <div className="tc-about-pillar-icon">
                    <MapPin size={18} />
                  </div>
                  <h3 className="tc-about-pillar-title">Bengaluru Departures</h3>
                </div>
                <p className="tc-about-pillar-sub">
                  Weekend and extended escapes across South India with city pickup points.
                </p>
              </div>

              <div className="tc-about-pillar-item">
                <div className="tc-about-pillar-header">
                  <div className="tc-about-pillar-icon">
                    <Users size={18} />
                  </div>
                  <h3 className="tc-about-pillar-title">Solo &amp; Group Friendly</h3>
                </div>
                <p className="tc-about-pillar-sub">
                  Welcoming batches built around community so solo travellers feel at home.
                </p>
              </div>

              <div className="tc-about-pillar-item">
                <div className="tc-about-pillar-header">
                  <div className="tc-about-pillar-icon">
                    <Compass size={18} />
                  </div>
                  <h3 className="tc-about-pillar-title">Trip Captain Support</h3>
                </div>
                <p className="tc-about-pillar-sub">
                  Dedicated coordination throughout the journey from pickup to return.
                </p>
              </div>

              <div className="tc-about-pillar-item">
                <div className="tc-about-pillar-header">
                  <div className="tc-about-pillar-icon">
                    <ShieldCheck size={18} />
                  </div>
                  <h3 className="tc-about-pillar-title">Clear Policies</h3>
                </div>
                <p className="tc-about-pillar-sub">
                  Transparent booking, refund, and rescheduling terms in your dashboard.
                </p>
              </div>
            </div>
          </section>
        </ScrollReveal>

        {/* 4. PRIMARY CTA BANNER (Skill B2 8px x 16px button padding, B3 24px outer -> 8px inner button) */}
        <ScrollReveal delayMs={150}>
          <div className="tc-about-cta-banner">
            <div>
              <p className="tc-about-cta-eyebrow">READY FOR YOUR NEXT ESCAPE?</p>
              <h3 className="tc-about-cta-heading">Join Our Next Departure From Bengaluru</h3>
            </div>
            <MagneticButton>
              <Link to="/trips" className="tc-about-primary-cta">
                <span>Explore All Journeys</span>
                <ArrowRight size={18} />
              </Link>
            </MagneticButton>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}

export default About;
