import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Calendar,
  Plane,
  Users,
  RefreshCw,
  IndianRupee,
  ShieldCheck,
  CloudRain,
  Info,
  Scale,
  UserCheck,
  Mail,
  Star,
  CreditCard,
  Copyright,
  Lock,
  Phone,
  Database,
  Settings,
  Share2,
  Globe,
  Cookie,
  Megaphone,
  Clock,
  Shield,
  Baby,
  Camera,
  ExternalLink,
  FileEdit,
  Headphones,
  ChevronDown,
  FileText,
} from "lucide-react";
import logo from "../assets/logo.jpg";
import {
  type PolicySectionData,
  type PolicyTabKey,
  TRAVISKA_POLICIES,
} from "../data/policies";
import "./PolicyModal.css";

interface PolicyModalProps {
  isOpen: boolean;
  activeTab: PolicyTabKey;
  policyVersion?: string;
  onSelectTab: (tab: PolicyTabKey) => void;
  onClose: () => void;
}

const TAB_ORDER: PolicyTabKey[] = ["cancellation", "terms", "privacy"];

function SectionIcon({ icon }: { icon: PolicySectionData["icon"] }) {
  const size = 17;
  switch (icon) {
    case "calendar":
      return <Calendar size={size} />;
    case "plane":
      return <Plane size={size} />;
    case "users":
      return <Users size={size} />;
    case "refresh":
      return <RefreshCw size={size} />;
    case "indianRupee":
      return <IndianRupee size={size} />;
    case "shield":
      return <ShieldCheck size={size} />;
    case "cloud":
      return <CloudRain size={size} />;
    case "scale":
      return <Scale size={size} />;
    case "userCheck":
      return <UserCheck size={size} />;
    case "mail":
      return <Mail size={size} />;
    case "star":
      return <Star size={size} />;
    case "creditCard":
      return <CreditCard size={size} />;
    case "copyright":
      return <Copyright size={size} />;
    case "lock":
      return <Lock size={size} />;
    case "phone":
      return <Phone size={size} />;
    case "database":
      return <Database size={size} />;
    case "settings":
      return <Settings size={size} />;
    case "share":
      return <Share2 size={size} />;
    case "google":
      return <Globe size={size} />;
    case "cookie":
      return <Cookie size={size} />;
    case "megaphone":
      return <Megaphone size={size} />;
    case "clock":
      return <Clock size={size} />;
    case "userShield":
      return <Shield size={size} />;
    case "baby":
      return <Baby size={size} />;
    case "camera":
      return <Camera size={size} />;
    case "link":
      return <ExternalLink size={size} />;
    case "fileEdit":
      return <FileEdit size={size} />;
    case "headphones":
      return <Headphones size={size} />;
    default:
      return <Info size={size} />;
  }
}

export const PolicyModal: React.FC<PolicyModalProps> = ({
  isOpen,
  activeTab,
  policyVersion,
  onSelectTab,
  onClose,
}) => {
  const doc = TRAVISKA_POLICIES[activeTab];
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(false);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Reset expanded sections & scroll position whenever tab or open state changes
  useEffect(() => {
    if (!isOpen) return;
    const defaults: Record<string, boolean> = {};
    for (const id of doc.defaultExpandedIds) {
      defaults[id] = true;
    }
    setExpandedIds(defaults);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [isOpen, activeTab, doc.defaultExpandedIds]);

  // Lock background scroll and move focus into modal
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleSection = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSelectTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSelectTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  };

  return createPortal(
    <div
      className="tp-overlay"
      style={{ zIndex: 99999 }}
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onMouseUp={(e) => {
        if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
          onClose();
        }
        mouseDownOnBackdropRef.current = false;
      }}
    >
      <div
        ref={dialogRef}
        className="tp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tp-modal-title"
        tabIndex={-1}
      >
        {/* BRANDED DARK FOREST HEADER */}
        <header className="tp-header">
          <div className="tp-header-left">
            <div className="tp-brand-lockup">
              <img src={logo} alt="Traviska" className="tp-brand-logo" />
              <span className="tp-brand-name">TRAVISKA</span>
            </div>
            <div className="tp-title-block">
              <div className="tp-title-row">
                <h2 id="tp-modal-title" className="tp-title">
                  {doc.title}
                </h2>
                {policyVersion && (
                  <span className="tp-version-pill">Version: {policyVersion}</span>
                )}
              </div>
              <p className="tp-subtitle">{doc.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            className="tp-close-btn"
            onClick={onClose}
            aria-label="Close policy dialog"
          >
            <X size={20} />
          </button>
        </header>

        {/* THREE ACCESSIBLE TABS */}
        <div className="tp-tabs" role="tablist" aria-label="Traviska legal policies">
          {TAB_ORDER.map((tabKey, idx) => {
            const tabDoc = TRAVISKA_POLICIES[tabKey];
            const isSelected = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                id={`tp-tab-${tabKey}`}
                aria-selected={isSelected}
                aria-controls={`tp-tabpanel-${tabKey}`}
                tabIndex={isSelected ? 0 : -1}
                className={`tp-tab ${isSelected ? "active" : ""}`}
                onClick={() => onSelectTab(tabKey)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tabKey === "cancellation" && <Calendar size={16} />}
                {tabKey === "terms" && <FileText size={16} />}
                {tabKey === "privacy" && <ShieldCheck size={16} />}
                <span>{tabDoc.tabLabel}</span>
              </button>
            );
          })}
        </div>

        {/* SCROLLABLE POLICY CONTENT */}
        <div
          ref={bodyRef}
          className="tp-body"
          role="tabpanel"
          id={`tp-tabpanel-${activeTab}`}
          aria-labelledby={`tp-tab-${activeTab}`}
        >
          {(doc.introHeading || (doc.introParagraphs && doc.introParagraphs.length > 0)) && (
            <div className="tp-intro-card">
              {doc.introHeading && <h3 className="tp-intro-heading">{doc.introHeading}</h3>}
              {doc.introParagraphs?.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}

          {doc.sections.map((section) => {
            const isExpanded = Boolean(expandedIds[section.id]);
            return (
              <section
                key={section.id}
                className={`tp-section ${isExpanded ? "is-expanded" : ""}`}
              >
                <button
                  type="button"
                  className="tp-section-trigger"
                  aria-expanded={isExpanded}
                  aria-controls={`tp-sec-body-${section.id}`}
                  onClick={() => toggleSection(section.id)}
                >
                  <div className="tp-section-trigger-left">
                    <span className="tp-section-icon">
                      <SectionIcon icon={section.icon} />
                    </span>
                    <h3 className="tp-section-title">
                      {section.number}. {section.title}
                    </h3>
                  </div>
                  <ChevronDown
                    size={18}
                    className={`tp-chevron ${isExpanded ? "open" : ""}`}
                  />
                </button>

                {isExpanded && (
                  <div id={`tp-sec-body-${section.id}`} className="tp-section-panel">
                    {section.paragraphs?.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}

                    {section.table && (
                      <div className="tp-table-wrap">
                        <table className="tp-table">
                          <thead>
                            <tr>
                              <th scope="col">{section.table.headers[0]}</th>
                              <th scope="col">{section.table.headers[1]}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {section.table.rows.map((row, idx) => (
                              <tr key={idx}>
                                <td data-label={section.table!.headers[0]}>{row.period}</td>
                                <td data-label={section.table!.headers[1]}>{row.charge}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {section.bullets && (
                      <ul className="tp-bullets">
                        {section.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}

                    {section.subGroups?.map((grp, gIdx) => (
                      <div key={gIdx} className="tp-subgroup">
                        <h4 className="tp-subgroup-title">{grp.heading}</h4>
                        <ul className="tp-bullets">
                          {grp.bullets.map((b, bIdx) => (
                            <li key={bIdx}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {section.callout && (
                      <div className="tp-callout">
                        <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                        <span>{section.callout}</span>
                      </div>
                    )}

                    {section.afterBullets?.map((p, i) => (
                      <p key={`after-${i}`} style={{ marginTop: i === 0 ? "8px" : undefined }}>
                        {p}
                      </p>
                    ))}

                    {section.linkToTab && (
                      <button
                        type="button"
                        className="tp-inline-tab-btn"
                        onClick={() => onSelectTab(section.linkToTab!.tab)}
                      >
                        {section.linkToTab.label}
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {doc.companyBox && (
            <div className="tp-company-box">
              <div className="tp-company-row">
                <strong>Business Name:</strong> {doc.companyBox.businessName}
              </div>
              <div className="tp-company-row">
                <strong>Website:</strong> {doc.companyBox.website}
              </div>
              <div className="tp-company-row">
                <strong>Business Type:</strong> {doc.companyBox.businessType}
              </div>
              <div className="tp-company-row">
                <strong>Privacy &amp; Grievance Email:</strong>{" "}
                <span className="tp-pending-badge">{doc.companyBox.privacyEmail}</span>
              </div>
              <div className="tp-company-row">
                <strong>Location:</strong> {doc.companyBox.location}
              </div>
              <div className="tp-company-row">
                <strong>Contact Number:</strong>{" "}
                <span className="tp-pending-badge">{doc.companyBox.contactNumber}</span>
              </div>
              <div className="tp-company-row">
                <strong>Grievance Officer:</strong>{" "}
                <span className="tp-pending-badge">{doc.companyBox.grievanceOfficer}</span>
              </div>
              <div className="tp-company-row">
                <strong>Effective Date:</strong>{" "}
                <span className="tp-pending-badge">{doc.companyBox.effectiveDate}</span>
              </div>
            </div>
          )}
        </div>

        {doc.footerNote && (
          <footer className="tp-modal-footer">
            <Scale size={15} />
            <span>{doc.footerNote}</span>
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
};
