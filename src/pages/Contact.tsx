import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../api";
import {
  Mail,
  Phone,
  MessageCircle,
  Compass,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
  ArrowRight,
} from "lucide-react";
import { SEO } from "../components/SEO";
import { MagneticButton, ScrollReveal, TiltCard } from "../components/LuxuryMotion";
import aboutBg from "../assets/about.jpg";
import "./AboutContact.css";

const InstagramIcon = ({ size = 20 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

function Contact() {
  const location = useLocation();
  const enquirySectionRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const scrollToEnquiry = () => {
    enquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  };

  useEffect(() => {
    const hash = (location.hash || "").toLowerCase();
    const params = new URLSearchParams(location.search);
    if (hash === "#enquiry-form" || hash === "#enquiry" || params.get("enquiry") === "1" || params.get("enquiry") === "true") {
      window.setTimeout(scrollToEnquiry, 120);
    }
  }, [location.hash, location.search]);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    tripTitle: "",
    departureDate: "",
    numTravelers: 1,
    budget: 0,
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEnquiryId, setSubmittedEnquiryId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim()) {
      setErrorMsg("Please fill in your name, email, and phone number.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);
      const res = await axios.post(`${API_BASE_URL}/api/enquiries/public`, {
        ...formData,
        source: "Website",
      });

      if (res.data.success) {
        setSubmittedEnquiryId(res.data.enquiryId || "TRV-ENQ");
        setFormData({
          name: "",
          email: "",
          phone: "",
          tripTitle: "",
          departureDate: "",
          numTravelers: 1,
          budget: 0,
          notes: "",
        });
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to submit enquiry. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="tc-page tc-about-page tc-contact-page">
      <SEO
        title="Contact Traviska | Trip Enquiries & Group Bookings"
        description="Connect with Traviska for upcoming trip queries, custom private groups, and corporate getaways. Call or WhatsApp our Bengaluru team at +91 99027 42004."
        canonical="https://traviska.com/contact"
        robots="index, follow"
      />

      {/* Preserved Full-Bleed Cinematic Mountain Backdrop (about.jpg) */}
      <div className="tc-hero-backdrop" aria-hidden="true">
        <img
          src={aboutBg}
          alt="Western Ghats mountain ridge at sunrise"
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
              <span>GET IN TOUCH &middot; BENGALURU EXPEDITION DESK</span>
            </div>

            <h1 className="tc-about-main-title">
              Connect with <span className="tc-about-accent">Traviska.</span>
            </h1>

            <p className="tc-about-hero-subtitle">
              Have questions about an upcoming trip, custom group booking, or need assistance with your travel plans? Reach out to our Bengaluru team.
            </p>

            <div className="tc-about-trust-row">
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Instant WhatsApp Support</span>
              </span>
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Custom Private Batches</span>
              </span>
              <span className="tc-about-trust-chip">
                <span className="tc-about-dot" />
                <span>Direct Trip Coordinators</span>
              </span>
            </div>

            <div style={{ marginTop: "20px", display: "flex", justifyContent: "center" }}>
              <button
                type="button"
                onClick={scrollToEnquiry}
                className="tc-about-primary-cta"
                style={{ cursor: "pointer", border: "none" }}
              >
                <span>Fill Enquiry Form</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </header>
        </ScrollReveal>

        {/* 2. FOUR ARCHITECTURAL CONTACT CHANNEL CARDS (2x2 Grid, Skill B3 Nested Radius: 24px -> 8px) */}
        <ScrollReveal delayMs={80}>
          <section className="tc-contact-grid-v2" aria-label="Traviska contact channels">
            {/* Card 1: WhatsApp Us */}
            <TiltCard className="tc-contact-card-v2">
              <a
                href="https://wa.me/919902742004?text=Hi%20Traviska!%20I%20would%20like%20to%20enquire%20about%20a%20trip."
                target="_blank"
                rel="noopener noreferrer"
                className="tc-contact-card-link-wrap"
              >
                <div className="tc-channel-top">
                  <div className="tc-channel-left">
                    <div className="tc-about-icon-badge">
                      <MessageCircle size={20} />
                    </div>
                    <div>
                      <h2 className="tc-channel-title">WhatsApp Us</h2>
                      <span className="tc-channel-sub">Fastest Response &middot; Online</span>
                    </div>
                  </div>
                  <span className="tc-about-step-tag">01 &middot; CHAT</span>
                </div>
                <p className="tc-channel-desc">
                  Trip enquiries, live slot availability, pickup coordinates, and itinerary assistance directly on WhatsApp.
                </p>
                <div className="tc-channel-well">
                  <div>
                    <div className="tc-channel-well-label">DIRECT WHATSAPP</div>
                    <div className="tc-channel-handle">+91 99027 42004</div>
                  </div>
                  <span className="tc-channel-arrow" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            </TiltCard>

            {/* Card 2: Direct Call */}
            <TiltCard className="tc-contact-card-v2">
              <a href="tel:+919902742004" className="tc-contact-card-link-wrap">
                <div className="tc-channel-top">
                  <div className="tc-channel-left">
                    <div className="tc-about-icon-badge">
                      <Phone size={20} />
                    </div>
                    <div>
                      <h2 className="tc-channel-title">Direct Call</h2>
                      <span className="tc-channel-sub">Bengaluru Coordinator Desk</span>
                    </div>
                  </div>
                  <span className="tc-about-step-tag">02 &middot; VOICE</span>
                </div>
                <p className="tc-channel-desc">
                  Speak with a trip coordinator directly for urgent departure questions, solo traveller guidance, or group bookings.
                </p>
                <div className="tc-channel-well">
                  <div>
                    <div className="tc-channel-well-label">SUPPORT HOTLINE</div>
                    <div className="tc-channel-handle">+91 99027 42004</div>
                  </div>
                  <span className="tc-channel-arrow" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            </TiltCard>

            {/* Card 3: Instagram */}
            <TiltCard className="tc-contact-card-v2">
              <a
                href="https://www.instagram.com/travelwithtraviska?mdxt=MWJyaXU5MXM4OHY3aQ%3D%3D&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                className="tc-contact-card-link-wrap"
              >
                <div className="tc-channel-top">
                  <div className="tc-channel-left">
                    <div className="tc-about-icon-badge">
                      <InstagramIcon size={20} />
                    </div>
                    <div>
                      <h2 className="tc-channel-title">Instagram</h2>
                      <span className="tc-channel-sub">Community Stories &amp; Reels</span>
                    </div>
                  </div>
                  <span className="tc-about-step-tag">03 &middot; TRIBE</span>
                </div>
                <p className="tc-channel-desc">
                  Follow our latest weekend expedition stories, real batch reels, and upcoming trail announcements.
                </p>
                <div className="tc-channel-well">
                  <div>
                    <div className="tc-channel-well-label">OFFICIAL HANDLE</div>
                    <div className="tc-channel-handle">@travelwithtraviska</div>
                  </div>
                  <span className="tc-channel-arrow" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            </TiltCard>

            {/* Card 4: Email Us */}
            <TiltCard className="tc-contact-card-v2">
              <a href="mailto:travelwithtraviska@gmail.com" className="tc-contact-card-link-wrap">
                <div className="tc-channel-top">
                  <div className="tc-channel-left">
                    <div className="tc-about-icon-badge">
                      <Mail size={20} />
                    </div>
                    <div>
                      <h2 className="tc-channel-title">Email Us</h2>
                      <span className="tc-channel-sub">Corporate &amp; Custom Groups</span>
                    </div>
                  </div>
                  <span className="tc-about-step-tag">04 &middot; MAIL</span>
                </div>
                <p className="tc-channel-desc">
                  For custom private group requests, corporate retreats, brand partnerships, and detailed itinerary proposals.
                </p>
                <div className="tc-channel-well">
                  <div>
                    <div className="tc-channel-well-label">DIRECT INBOX</div>
                    <div className="tc-channel-handle">travelwithtraviska@gmail.com</div>
                  </div>
                  <span className="tc-channel-arrow" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            </TiltCard>
          </section>
        </ScrollReveal>

        {/* 3. LOWER TWO-CARD BENTO SECTION (Why Reach Out + Contact Guidance) */}
        <ScrollReveal delayMs={120}>
          <section className="tc-contact-lower-v2" aria-label="How we can help">
            <article className="tc-lower-panel-v2">
              <div className="tc-lower-header-v2">
                <div className="tc-channel-left">
                  <div className="tc-about-icon-badge">
                    <Users size={20} />
                  </div>
                  <h2 className="tc-channel-title">Why reach out</h2>
                </div>
                <span className="tc-about-step-tag">SUPPORT</span>
              </div>
              <p className="tc-channel-desc">
                Get personalised trip recommendations, group booking details, departure availability, and dedicated support from our Bengaluru travel team.
              </p>
              <div className="tc-why-specs">
                <div className="tc-why-cell">
                  <span className="tc-channel-well-label">DEPARTURE HUB</span>
                  <span className="tc-why-cell-val">Bengaluru City Pickups</span>
                </div>
                <div className="tc-why-cell">
                  <span className="tc-channel-well-label">GROUP TYPES</span>
                  <span className="tc-why-cell-val">Solo, Friends &amp; Corporate</span>
                </div>
              </div>
            </article>

            <article className="tc-lower-panel-v2">
              <div className="tc-lower-header-v2">
                <div className="tc-channel-left">
                  <div className="tc-about-icon-badge">
                    <Compass size={20} />
                  </div>
                  <h2 className="tc-channel-title">Contact guidance</h2>
                </div>
                <span className="tc-about-step-tag">CHANNELS</span>
              </div>
              <div className="tc-guidance-stack">
                <div className="tc-guidance-well">
                  <div className="tc-guidance-left">
                    <span className="tc-about-dot" />
                    <span className="tc-guidance-text">WhatsApp for trip planning &amp; booking enquiries</span>
                  </div>
                  <span className="tc-guidance-tag">Instant</span>
                </div>
                <div className="tc-guidance-well">
                  <div className="tc-guidance-left">
                    <span className="tc-about-dot" />
                    <span className="tc-guidance-text">Direct call for urgent travel support</span>
                  </div>
                  <span className="tc-guidance-tag">Direct</span>
                </div>
                <div className="tc-guidance-well">
                  <div className="tc-guidance-left">
                    <span className="tc-about-dot" />
                    <span className="tc-guidance-text">Email for custom requests &amp; partnerships</span>
                  </div>
                  <span className="tc-guidance-tag">Detailed</span>
                </div>
              </div>
            </article>
          </section>
        </ScrollReveal>

        {/* 4. PLAN YOUR NEXT JOURNEY BANNER */}
        <ScrollReveal delayMs={140}>
          <div className="tc-about-cta-banner tc-contact-cta-banner">
            <div>
              <p className="tc-about-cta-eyebrow">READY TO HIT THE TRAIL?</p>
              <h3 className="tc-about-cta-heading">Explore upcoming weekend &amp; backpacking escapes</h3>
            </div>
            <MagneticButton>
              <Link to="/trips" className="tc-about-primary-cta">
                <span>Plan your next journey</span>
                <ArrowRight size={18} />
              </Link>
            </MagneticButton>
          </div>
        </ScrollReveal>

        {/* 5. FUNCTIONAL SEND A TRAVEL ENQUIRY CONSOLE */}
        <ScrollReveal delayMs={160}>
          <section
            id="enquiry-form"
            ref={enquirySectionRef}
            style={{ scrollMarginTop: "96px" }}
            className="tc-enquiry-console"
            aria-label="Send a travel enquiry"
          >
            <div className="tc-enquiry-top">
              <div>
                <p className="tc-about-cta-eyebrow">CUSTOM &amp; GROUP REQUESTS</p>
                <h2 className="tc-about-section-heading">Send a travel enquiry</h2>
              </div>
              <p className="tc-enquiry-sub">
                Looking for a group booking, corporate outing, or have questions about a departure? Drop your details below.
              </p>
            </div>

            <div className="tc-enquiry-inner-well">
              {submittedEnquiryId ? (
                <div className="tc-enquiry-success">
                  <CheckCircle2 size={36} color="#a8e063" style={{ margin: "0 auto 12px" }} />
                  <h3 className="tc-enquiry-success-title">Enquiry Received</h3>
                  <p className="tc-enquiry-success-desc">
                    Your reference ID is <strong>#{submittedEnquiryId}</strong>. A Traviska travel specialist will reach out to you shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedEnquiryId(null)}
                    className="tc-about-primary-cta"
                  >
                    <span>Send another enquiry</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="tc-enquiry-form">
                  {errorMsg && (
                    <div className="tc-enquiry-error" role="alert">
                      <AlertCircle size={16} />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="tc-form-grid-3">
                    <div>
                      <label htmlFor="enq-name" className="tc-field-label">
                        YOUR NAME *
                      </label>
                      <input
                        id="enq-name"
                        ref={nameInputRef}
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Full name"
                        className="tc-field-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="enq-phone" className="tc-field-label">
                        PHONE NUMBER (WHATSAPP) *
                      </label>
                      <input
                        id="enq-phone"
                        type="tel"
                        required
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="10 digit mobile number"
                        className="tc-field-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="enq-email" className="tc-field-label">
                        EMAIL ADDRESS *
                      </label>
                      <input
                        id="enq-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="name@example.com"
                        className="tc-field-input"
                      />
                    </div>
                  </div>

                  <div className="tc-form-grid-3">
                    <div>
                      <label htmlFor="enq-trip" className="tc-field-label">
                        DESTINATION / TRIP PACKAGE
                      </label>
                      <input
                        id="enq-trip"
                        type="text"
                        value={formData.tripTitle}
                        onChange={(e) => setFormData({ ...formData, tripTitle: e.target.value })}
                        placeholder="e.g. Coorg, Gokarna, Wayanad"
                        className="tc-field-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="enq-date" className="tc-field-label">
                        PREFERRED DATE
                      </label>
                      <input
                        id="enq-date"
                        type="date"
                        min={new Date().toISOString().split("T")[0]}
                        value={formData.departureDate}
                        onChange={(e) => setFormData({ ...formData, departureDate: e.target.value })}
                        className="tc-field-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="enq-travelers" className="tc-field-label">
                        NUMBER OF TRAVELERS
                      </label>
                      <input
                        id="enq-travelers"
                        type="number"
                        min="1"
                        value={formData.numTravelers}
                        onChange={(e) => setFormData({ ...formData, numTravelers: Number(e.target.value) })}
                        className="tc-field-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="enq-notes" className="tc-field-label">
                      MESSAGE / SPECIAL REQUESTS
                    </label>
                    <textarea
                      id="enq-notes"
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Tell us about your group, preferred activities, or any specific questions..."
                      className="tc-field-input tc-field-textarea"
                    />
                  </div>

                  <div className="tc-enquiry-footer">
                    <span className="tc-enquiry-footnote">
                      Your enquiry goes directly to the Traviska Bengaluru expedition desk.
                    </span>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="tc-about-primary-cta"
                      style={{
                        opacity: isSubmitting ? 0.65 : 1,
                        cursor: isSubmitting ? "not-allowed" : "pointer",
                      }}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Submitting enquiry...</span>
                        </>
                      ) : (
                        <>
                          <span>Submit enquiry</span>
                          <Send size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </ScrollReveal>
      </div>
    </div>
  );
}

export default Contact;
