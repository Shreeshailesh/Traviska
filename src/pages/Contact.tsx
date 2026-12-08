import { useRef, useState } from "react";
import {
  Phone,
  Mail,
  MessageCircle,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../api";
import { SEO } from "../components/SEO";
import { ScrollReveal } from "../components/LuxuryMotion";
import aboutBg from "../assets/about.jpg";
import "./AboutContact.css";

function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    tripTitle: "",
    departureDate: "",
    numTravelers: 2,
    notes: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEnquiryId, setSubmittedEnquiryId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const enquiryRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const scrollToEnquiry = () => {
    enquiryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => nameInputRef.current?.focus(), 420);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.name.trim() || !formData.phone.trim() || !formData.email.trim()) {
      setErrorMsg("Please fill in your name, phone number, and email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/enquiries`, {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        tripTitle: formData.tripTitle.trim() || "General Trip / Custom Group Enquiry",
        departureDate: formData.departureDate.trim() || "Flexible",
        numTravelers: Number(formData.numTravelers) || 1,
        notes: formData.notes.trim(),
        source: "contact_page",
      });

      if (res.data?.success) {
        setSubmittedEnquiryId(res.data.enquiryId || "NEW");
        setFormData({
          name: "",
          phone: "",
          email: "",
          tripTitle: "",
          departureDate: "",
          numTravelers: 2,
          notes: "",
        });
      } else {
        setErrorMsg(res.data?.message || "Failed to submit enquiry. Please try again.");
      }
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message ||
          "Could not submit your enquiry right now. Please reach us directly on WhatsApp."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="tc-page">
      <SEO
        title="Contact Traviska | Bengaluru Group Trips & Custom Bookings"
        description="Reach the Traviska team in Bengaluru for upcoming trips, custom group bookings, corporate outings, or travel assistance via WhatsApp, phone, or email."
        canonical="https://traviska.com/contact"
        robots="index, follow"
      />

      {/* Top Atmospheric Hero */}
      <header className="ed-hero ed-hero-compact">
        <img src={aboutBg} alt="" className="ed-hero-img" />
        <div className="ed-hero-scrim" />
        <div className="ed-hero-inner">
          <p className="ed-kicker">BENGALURU EXPEDITION DESK</p>
          <h1 className="ed-hero-title">
            Connect with <span className="ed-hero-highlight">Traviska.</span>
          </h1>
          <p className="ed-hero-sub">
            Questions about an upcoming departure, custom private batch, or group booking?
            Reach our Bengaluru coordinators directly.
          </p>
          <button
            type="button"
            onClick={scrollToEnquiry}
            className="ed-hero-outline-btn"
          >
            <span>Fill Enquiry Form</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      <div className="ed-body-sheet">
      <main className="ed-main">
        {/* 2-Column Editorial Desk: Left Open Directory + Right Clean Form */}
        <ScrollReveal>
          <section className="ed-contact-split">
            {/* Left: Open Directory (No Boxes) */}
            <div className="ed-contact-directory">
              <div className="ed-directory-head">
                <p className="ed-section-kicker">DIRECT CHANNELS</p>
                <h2 className="ed-directory-title">Talk to our team.</h2>
                <p className="ed-directory-sub">
                  Real trip coordinators in Bengaluru — no automated bots.
                </p>
              </div>

              <div className="ed-channel-list">
                <a
                  href="https://wa.me/919902742004?text=Hi%20Traviska!%20I%20would%20like%20to%20enquire%20about%20a%20trip."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ed-channel-row"
                >
                  <div className="ed-channel-row-left">
                    <span className="ed-channel-icon">
                      <MessageCircle size={17} />
                    </span>
                    <div>
                      <div className="ed-channel-name">WhatsApp</div>
                      <div className="ed-channel-detail">
                        <span className="ed-channel-main">+91 99027 42004</span>
                        <span className="ed-channel-sep"> &middot; </span>
                        <span className="ed-channel-sub">Fastest response</span>
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={16} className="ed-channel-ext" />
                </a>

                <a href="tel:+919902742004" className="ed-channel-row">
                  <div className="ed-channel-row-left">
                    <span className="ed-channel-icon">
                      <Phone size={17} />
                    </span>
                    <div>
                      <div className="ed-channel-name">Direct Call</div>
                      <div className="ed-channel-detail">
                        <span className="ed-channel-main">+91 99027 42004</span>
                        <span className="ed-channel-sep"> &middot; </span>
                        <span className="ed-channel-sub">9 AM – 8 PM IST</span>
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={16} className="ed-channel-ext" />
                </a>

                <a href="mailto:travelwithtraviska@gmail.com" className="ed-channel-row">
                  <div className="ed-channel-row-left">
                    <span className="ed-channel-icon">
                      <Mail size={17} />
                    </span>
                    <div>
                      <div className="ed-channel-name">Email</div>
                      <div className="ed-channel-detail">
                        <span className="ed-channel-main">travelwithtraviska@gmail.com</span>
                        <span className="ed-channel-sep"> &middot; </span>
                        <span className="ed-channel-sub">24h desk support</span>
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={16} className="ed-channel-ext" />
                </a>

                <a
                  href="https://www.instagram.com/travelwithtraviska?mdxt=MWJyaXU5MXM4OHY3aQ%3D%3D&utm_source=qr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ed-channel-row"
                >
                  <div className="ed-channel-row-left">
                    <span className="ed-channel-icon">
                      <ArrowUpRight size={17} />
                    </span>
                    <div>
                      <div className="ed-channel-name">Instagram</div>
                      <div className="ed-channel-detail">
                        <span className="ed-channel-main">@travelwithtraviska</span>
                        <span className="ed-channel-sep"> &middot; </span>
                        <span className="ed-channel-sub">Batch reels &amp; stories</span>
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={16} className="ed-channel-ext" />
                </a>
              </div>

              <div className="ed-directory-links">
                <Link to="/trips" className="ed-text-link">
                  Browse Upcoming Trips <ArrowRight size={14} />
                </Link>
                <Link to="/customer/login" className="ed-text-link">
                  Manage Existing Booking <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* Right: Clean Single Enquiry Sheet */}
            <div ref={enquiryRef} className="ed-enquiry-sheet">
              <div className="ed-sheet-head">
                <p className="ed-section-kicker">CUSTOM OR GROUP ENQUIRY</p>
                <h2 className="ed-sheet-title">Send an Enquiry</h2>
                <p className="ed-sheet-sub">
                  Planning a custom group batch, corporate retreat, or have a question about a departure?
                </p>
              </div>

              {submittedEnquiryId ? (
                <div className="ed-enquiry-success">
                  <CheckCircle2 size={32} color="#166534" />
                  <h3>Enquiry Received</h3>
                  <p>
                    Reference ID <strong>#{submittedEnquiryId}</strong>. Our Bengaluru team will reach
                    out shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedEnquiryId(null)}
                    className="ed-submit-btn"
                  >
                    Send another enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="ed-form">
                  {errorMsg && (
                    <div className="ed-form-error" role="alert">
                      <AlertCircle size={15} />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="ed-form-row-2">
                    <div className="ed-field">
                      <label htmlFor="enq-name">Your Name *</label>
                      <input
                        id="enq-name"
                        ref={nameInputRef}
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Full name"
                      />
                    </div>

                    <div className="ed-field">
                      <label htmlFor="enq-phone">Phone / WhatsApp *</label>
                      <input
                        id="enq-phone"
                        type="tel"
                        required
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="10-digit mobile"
                      />
                    </div>
                  </div>

                  <div className="ed-form-row-2">
                    <div className="ed-field">
                      <label htmlFor="enq-email">Email Address *</label>
                      <input
                        id="enq-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="name@example.com"
                      />
                    </div>

                    <div className="ed-field">
                      <label htmlFor="enq-trip">Destination / Trip</label>
                      <input
                        id="enq-trip"
                        type="text"
                        value={formData.tripTitle}
                        onChange={(e) => setFormData({ ...formData, tripTitle: e.target.value })}
                        placeholder="e.g. Coorg, Gokarna, Wayanad"
                      />
                    </div>
                  </div>

                  <div className="ed-form-row-2 ed-form-row-pair">
                    <div className="ed-field">
                      <label htmlFor="enq-date">Preferred Date</label>
                      <input
                        id="enq-date"
                        type="date"
                        min={new Date().toISOString().split("T")[0]}
                        value={formData.departureDate}
                        onChange={(e) => setFormData({ ...formData, departureDate: e.target.value })}
                      />
                    </div>

                    <div className="ed-field">
                      <label htmlFor="enq-travelers">Number of Travellers</label>
                      <input
                        id="enq-travelers"
                        type="number"
                        min="1"
                        value={formData.numTravelers}
                        onChange={(e) =>
                          setFormData({ ...formData, numTravelers: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>

                  <div className="ed-field">
                    <label htmlFor="enq-notes">Message / Questions</label>
                    <textarea
                      id="enq-notes"
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Tell us about your group, preferred dates, or questions..."
                    />
                  </div>

                  <div className="ed-form-footer">
                    <span className="ed-form-note">
                      Replies typically within 2 hours during desk hours.
                    </span>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="ed-submit-btn"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <span>Submit Enquiry</span>
                          <Send size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </ScrollReveal>
      </main>
      </div>
    </div>
  );
}

export default Contact;
