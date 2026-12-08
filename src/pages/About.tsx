import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SEO } from "../components/SEO";
import { ScrollReveal } from "../components/LuxuryMotion";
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

      {/* Top Atmospheric Hero */}
      <header className="ed-hero">
        <img src={aboutBg} alt="" className="ed-hero-img" />
        <div className="ed-hero-scrim" />
        <div className="ed-hero-inner">
          <p className="ed-kicker">OUR STORY &middot; BENGALURU</p>
          <h1 className="ed-hero-title">
            Stories Worth <span className="ed-hero-highlight">Living.</span>
          </h1>
          <p className="ed-hero-sub">
            Traviska was born from a simple belief: travel is more than ticking off destinations.
            It is about genuine human connections, unscripted adventures, and being out in nature
            with people who share your spirit.
          </p>
          <div className="ed-hero-meta">
            <span>Community First</span>
            <span>&middot;</span>
            <span>Solo &amp; Group Friendly</span>
            <span>&middot;</span>
            <span>Verified Trip Captains</span>
          </div>
        </div>
      </header>

      <div className="ed-body-sheet">
        <div className="ed-manifesto-band">
          <main className="ed-main">
            {/* Manifesto / Story Split */}
            <ScrollReveal>
              <section className="ed-manifesto" aria-label="Why Traviska exists">
                <div className="ed-manifesto-left">
                  <p className="ed-section-kicker">WHY TRAVISKA EXISTS</p>
                  <h2 className="ed-manifesto-title">Travel Deeper, Together.</h2>
                </div>
                <div className="ed-manifesto-right">
                  <p className="ed-lead-copy">
                    From Bengaluru, we bring together solo and group travellers to explore offbeat
                    trails, local cultures, and scenic escapes built for genuine connection.
                  </p>
                  <div className="ed-route-line">
                    <span>Bengaluru Hub</span>
                    <span>&rarr;</span>
                    <span>Western Ghats</span>
                    <span>&rarr;</span>
                    <span>Coastal Trails</span>
                    <span>&rarr;</span>
                    <span>Lifelong Tribe</span>
                  </div>
                </div>
              </section>
            </ScrollReveal>
          </main>
        </div>

        {/* Deep Forest Signature Band: 3 Core Principles */}
        <section className="ed-forest-band" aria-label="What defines Traviska">
          <div className="ed-forest-inner">
            <ScrollReveal>
              <p className="ed-forest-kicker">WHAT DEFINES US</p>
              <h2 className="ed-forest-heading">Three Pillars Behind Every Departure</h2>
            </ScrollReveal>
            <div className="ed-ledger-grid">
              <article className="ed-ledger-col">
                <span className="ed-ledger-num">01</span>
                <h2 className="ed-ledger-title">A Community First Tribe</h2>
                <p className="ed-ledger-desc">
                  Most of our travellers join solo. Our group journeys bring like-minded people
                  together around campfires and trails, and many leave as lifelong friends.
                </p>
                <span className="ed-ledger-meta">Solo &amp; Friends &middot; Small Groups</span>
              </article>

              <article className="ed-ledger-col">
                <span className="ed-ledger-num">02</span>
                <h2 className="ed-ledger-title">Carefully Curated</h2>
                <p className="ed-ledger-desc">
                  From scenic trails and local stays to sunrise viewpoints and campfire evenings,
                  every itinerary is thoughtfully planned for meaningful group experiences.
                </p>
                <span className="ed-ledger-meta">Offbeat Trails &middot; Vetted Camps</span>
              </article>

              <article className="ed-ledger-col">
                <span className="ed-ledger-num">03</span>
                <h2 className="ed-ledger-title">Safety &amp; Responsibility</h2>
                <p className="ed-ledger-desc">
                  Your trust matters. Our group departures are supported by dedicated trip captains,
                  coordinated transport, and responsible travel practices.
                </p>
                <span className="ed-ledger-meta">Verified Captains &middot; Clear Terms</span>
              </article>
            </div>
          </div>
        </section>

        <main className="ed-main">
          {/* 4 Standards (Clean White Cards matching TripDetails / Trips) */}
          <ScrollReveal delayMs={100}>
            <section className="ed-standards-section" aria-label="Our standards">
              <div className="ed-standards-head">
                <p className="ed-section-kicker">HOW WE OPERATE</p>
                <h2 className="ed-standards-heading">Built for clarity from pickup to return.</h2>
              </div>

              <div className="ed-standards-grid">
                <div className="ed-standard-item">
                  <h3 className="ed-standard-title">Bengaluru Departures</h3>
                  <p className="ed-standard-desc">
                    Weekend and extended escapes across South India with verified city pickup points.
                  </p>
                </div>
                <div className="ed-standard-item">
                  <h3 className="ed-standard-title">Solo &amp; Group Friendly</h3>
                  <p className="ed-standard-desc">
                    Welcoming batches built around community so solo travellers feel at home from day one.
                  </p>
                </div>
                <div className="ed-standard-item">
                  <h3 className="ed-standard-title">Trip Captain Support</h3>
                  <p className="ed-standard-desc">
                    Dedicated coordination throughout the journey from boarding to drop-off.
                  </p>
                </div>
                <div className="ed-standard-item">
                  <h3 className="ed-standard-title">Clear Policies</h3>
                  <p className="ed-standard-desc">
                    Transparent booking, refund, and rescheduling terms accessible in your dashboard.
                  </p>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* Quiet Editorial CTA */}
          <ScrollReveal delayMs={120}>
            <section className="ed-cta-band">
              <div>
                <p className="ed-cta-kicker">READY FOR YOUR NEXT ESCAPE?</p>
                <h3 className="ed-cta-title">Join Our Next Departure From Bengaluru</h3>
              </div>
              <Link to="/trips" className="ed-cta-btn">
                <span>Explore All Journeys</span>
                <ArrowRight size={16} />
              </Link>
            </section>
          </ScrollReveal>
        </main>
      </div>
    </div>
  );
}

export default About;
