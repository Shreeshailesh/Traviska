const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const {
  OFFICIAL_CANCELLATION_POLICY,
  POLICY_VERSION,
  DRAFT_POLICY_VERSION,
  getPolicyVersionConfig,
} = require("./cancellationPolicyService");

const pdfCache = new Map();

const TERMS_SECTIONS = [
  {
    title: "1. Eligibility to Use Our Website",
    paragraphs: [
      "The use of Traviska's website and booking services is available to individuals who are legally competent to enter into contracts under applicable Indian laws, including the Indian Contract Act, 1872.",
      "Individuals below the age of 18 years may participate in trips subject to applicable age restrictions and the consent of their parent or legal guardian. Bookings for minors must be made by a legally competent adult.",
      "Traviska reserves the right to restrict or deactivate accounts found to be in violation of these eligibility requirements.",
    ],
  },
  {
    title: "2. Membership",
    paragraphs: [
      "Creating an account is not mandatory to browse trips and explore information available on Traviska's website. However, certain features and booking services may require account registration.",
      "By registering with Traviska, you agree to provide true, accurate, current and complete information. You are responsible for maintaining the confidentiality of your account credentials.",
      "Traviska reserves the right to suspend or terminate accounts involved in fraudulent activities, misuse of services, security violations or breaches of these Terms & Conditions.",
    ],
  },
  {
    title: "3. Electronic Communications",
    paragraphs: [
      "When you use our website, make a booking, submit an enquiry or communicate with Traviska, you acknowledge that you are communicating with us electronically and agree to receive necessary service-related communications.",
      "Promotional and marketing communications shall be subject to applicable consent requirements. Customers may opt out of promotional communications.",
    ],
  },
  {
    title: "4. Reviews, Feedback & Submissions",
    paragraphs: [
      "By submitting reviews, feedback, or photographs, you grant Traviska a non-exclusive, royalty-free permission to use the submitted content for legitimate business and promotional purposes while retaining ownership of your original content.",
      "Submitted content must not violate third-party rights, contain defamatory/unlawful material, spam, malicious software, or impersonate another individual or organisation.",
    ],
  },
  {
    title: "5. Accuracy of Content & Travel Information",
    paragraphs: [
      "Traviska makes reasonable efforts to ensure trip details, itineraries, prices, and availability are accurate. In the event of a genuine pricing or information error affecting a confirmed booking, Traviska will notify the customer and provide appropriate options, including a refund where applicable.",
      "Trip itineraries, accommodation, transportation and activities may be subject to changes due to weather, operational requirements, government restrictions or safety considerations.",
    ],
  },
  {
    title: "6. Bookings & Payments",
    paragraphs: [
      "A booking shall be considered confirmed only after successful receipt of the required payment and issuance of an official booking confirmation by Traviska.",
      "All payments must be made through Traviska's official website, authorised payment gateway, official bank account, authorised UPI account or other officially approved payment channels.",
    ],
  },
  {
    title: "7. Refunds, Cancellations & Rescheduling",
    paragraphs: [
      "Refunds, cancellations and rescheduling requests shall be governed by Traviska's Cancellation, Refund & Rescheduling Policy and any booking-specific conditions communicated at the time of reservation.",
    ],
  },
  {
    title: "8. Intellectual Property Rights",
    paragraphs: [
      "All original content available on Traviska's website, including its logo, brand name, graphics, designs, photographs, videos, written content and website elements, is owned by or licensed to Traviska.",
    ],
  },
  {
    title: "9. Privacy & Personal Information",
    paragraphs: [
      "Personal information collected through Traviska's website and booking services shall be handled in accordance with Traviska's Privacy Policy and applicable data protection laws.",
    ],
  },
  {
    title: "10. Governing Law",
    paragraphs: [
      "These Terms & Conditions shall be governed by the applicable laws of India. Subject to applicable consumer protection laws, disputes may be referred to the competent courts in Bengaluru, Karnataka.",
    ],
  },
  {
    title: "11. Contact Us",
    paragraphs: [
      "For any questions, concerns or assistance regarding these Terms & Conditions, customers may contact Traviska at www.traviska.com.",
    ],
  },
];

const PRIVACY_SECTIONS = [
  { title: "1. Privacy Guarantee", text: "Traviska does not sell or rent personal information to third parties. Access is restricted to authorised employees, trip captains and service providers." },
  { title: "2. Information We Collect", text: "Personal, Account, Travel, Payment (transaction references/status only, never full card/CVV/UPI PIN), and Technical information reasonably necessary to provide our services." },
  { title: "3. How We Use Your Information", text: "Account management, booking confirmations, payments/invoices/refunds, trip coordination, safety/emergency assistance, fraud prevention, and legal compliance." },
  { title: "4. Information Sharing & Disclosure", text: "Shared only as reasonably necessary with accommodation, transport, trip captains, activity operators, payment gateways, authentication, cloud hosting, and communication providers." },
  { title: "5. Account Registration & Google Sign-In", text: "Supports email authentication and Google Sign-In via Firebase Authentication. Traviska never receives your Google password." },
  { title: "6. Payment Security", text: "Payments are processed by independent payment gateway providers and banking partners. Traviska does not store card CVVs or UPI PINs." },
  { title: "7. Cookies & Tracking Technologies", text: "Used for login sessions, preferences, functionality, security, and analytics/advertising subject to applicable consent." },
  { title: "8. Marketing & Electronic Communications", text: "Service-related updates for active bookings; promotional messages only with consent and opt-out support." },
  { title: "9. Data Security", text: "Secure connections, protected authentication, role-based access, and breach notification procedures as required by law." },
  { title: "10. Data Retention", text: "Retained only as long as necessary for travel management, taxation/accounting, fraud prevention, and legal compliance." },
  { title: "11. Customer Privacy Rights", text: "Access, correction, update, deletion, withdrawal of consent, opt-out, and nomination rights subject to identity verification and legal retention." },
  { title: "12. Children's Privacy", text: "Bookings for minors under 18 must be made by a parent or legal guardian with verifiable consent where required." },
  { title: "13. Photographs, Videos & Customer Reviews", text: "Trip media and testimonials used with permission; travellers may opt out by informing Traviska or their trip captain." },
  { title: "14. Third-Party Websites & Services", text: "External links operate under their own privacy policies." },
  { title: "15. Changes to This Privacy Policy", text: "Updates published on www.traviska.com with revised effective date." },
  { title: "16. Contact & Grievance Resolution", text: "Business: Traviska (Partnership Firm), Bengaluru, Karnataka, India | Website: www.traviska.com | Privacy Email, Support Number & Grievance Officer: Pending confirmation." },
];

function findLogoPath() {
  const candidates = [
    path.join(__dirname, "../../src/assets/logo.jpg"),
    path.join(__dirname, "../../public/logo.jpg"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

/**
 * Generates a branded A4 Cancellation, Refund & Rescheduling Policy PDF buffer.
 * Uses margin: 0 + explicit height checks + bufferPages: true so PDFKit never
 * inserts unintended blank overflow pages and every page receives a clean footer.
 */
function generatePolicyPdfBuffer({ policyVersion = POLICY_VERSION, docType = "cancellation" } = {}) {
  const versionCfg = getPolicyVersionConfig(policyVersion);
  const isPendingLegal =
    versionCfg.legalApprovalStatus === "PENDING_LEGAL_REVIEW" ||
    policyVersion === DRAFT_POLICY_VERSION ||
    docType === "privacy";
  const cacheKey = `${docType}:${policyVersion}:${isPendingLegal ? "draft" : "final"}:v2`;
  if (pdfCache.has(cacheKey)) {
    return Promise.resolve(pdfCache.get(cacheKey));
  }

  const docTitleMap = {
    cancellation: "Cancellation, Refund & Rescheduling Policy",
    terms: "Terms & Conditions",
    privacy: "Privacy Policy",
  };
  const documentTitle = docTitleMap[docType] || docTitleMap.cancellation;

  return new Promise((resolve, reject) => {
    const PAGE_WIDTH = 595.28;
    const PAGE_HEIGHT = 841.89;
    const MARGIN_X = 40;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 515.28
    const CONTENT_BOTTOM = PAGE_HEIGHT - 56; // 785.89 (safe space above footer)

    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true,
    });

    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => {
      const buf = Buffer.concat(chunks);
      pdfCache.set(cacheKey, buf);
      resolve(buf);
    });
    doc.on("error", reject);

    const drawHeaderPageOne = () => {
      // Deep forest header band
      doc.rect(0, 0, PAGE_WIDTH, 84).fill("#0b1f12");
      // Subtle lime accent strip at bottom of header
      doc.rect(0, 81, PAGE_WIDTH, 3).fill("#a8e063");

      const logoPath = findLogoPath();
      if (logoPath) {
        try {
          doc.save();
          doc.circle(MARGIN_X + 22, 41, 22).clip();
          doc.image(logoPath, MARGIN_X, 19, { width: 44, height: 44 });
          doc.restore();
        } catch {
          // Ignore image failure
        }
      }

      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(17)
        .text("TRAVISKA", MARGIN_X + 56, 24, { lineBreak: false })
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#a8e063")
        .text("TRAVEL  •  EXPLORE  •  EXPERIENCE", MARGIN_X + 56, 46, { lineBreak: false });

      // Right-aligned document badge
      doc
        .roundedRect(PAGE_WIDTH - MARGIN_X - 156, 26, 156, 28, 6)
        .fillColor("#143620")
        .fill()
        .strokeColor("#254730")
        .lineWidth(1)
        .stroke();

      doc
        .fillColor("#d9f9a5")
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("OFFICIAL POLICY DOCUMENT", PAGE_WIDTH - MARGIN_X - 156, 36, {
          width: 156,
          align: "center",
          lineBreak: false,
        });
    };

    const drawContinuationHeader = () => {
      doc.rect(0, 0, PAGE_WIDTH, 42).fill("#0b1f12");
      doc.rect(0, 40, PAGE_WIDTH, 2).fill("#a8e063");
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(10.5)
        .text("TRAVISKA", MARGIN_X, 14, { lineBreak: false })
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#b8c9bc")
        .text(documentTitle, MARGIN_X, 15, {
          width: CONTENT_WIDTH,
          align: "right",
          lineBreak: false,
        });
    };

    drawHeaderPageOne();

    let y = 104;

    const nextPage = () => {
      doc.addPage({ size: "A4", margin: 0 });
      drawContinuationHeader();
      y = 62;
    };

    const ensureSpace = (neededHeight) => {
      if (y + neededHeight > CONTENT_BOTTOM) {
        nextPage();
      }
    };

    if (isPendingLegal) {
      doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, 24, 5).fill("#fef2f2").stroke("#dc2626");
      doc
        .fillColor("#991b1b")
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text("DRAFT — NOT FOR CUSTOMER DISTRIBUTION (PENDING LEGAL REVIEW)", MARGIN_X + 12, y + 8, {
          lineBreak: false,
        });
      y += 34;
    }

    // Document Title + Metadata Box
    doc
      .fillColor("#0b1f12")
      .font("Helvetica-Bold")
      .fontSize(17)
      .text(documentTitle, MARGIN_X, y, { width: CONTENT_WIDTH });
    y = doc.y + 8;

    const effectiveStr = isPendingLegal
      ? "Pending Approval"
      : OFFICIAL_CANCELLATION_POLICY.effectiveDate || "November 2026";

    doc
      .roundedRect(MARGIN_X, y, CONTENT_WIDTH, 26, 6)
      .fillColor("#f3f6f3")
      .fill()
      .strokeColor("#dce6de")
      .lineWidth(0.75)
      .stroke();

    doc
      .fillColor("#334155")
      .font("Helvetica-Bold")
      .fontSize(8.2)
      .text(`Version: ${policyVersion}`, MARGIN_X + 12, y + 8.5, { lineBreak: false })
      .font("Helvetica")
      .fillColor("#64748b")
      .text("|", MARGIN_X + 116, y + 8.5, { lineBreak: false })
      .font("Helvetica-Bold")
      .fillColor("#334155")
      .text(`Effective: ${effectiveStr}`, MARGIN_X + 132, y + 8.5, { lineBreak: false })
      .font("Helvetica")
      .fillColor("#64748b")
      .text("|", MARGIN_X + 266, y + 8.5, { lineBreak: false })
      .fillColor("#14532d")
      .font("Helvetica-Bold")
      .text("https://traviska.com", MARGIN_X + 282, y + 8.5, { lineBreak: false });

    y += 40;

    // Typography Helpers with strict height measurement
    const addSectionHeading = (title, numBadge = null) => {
      ensureSpace(34);
      if (numBadge) {
        doc
          .roundedRect(MARGIN_X, y, 22, 16, 4)
          .fillColor("#114224")
          .fill();
        doc
          .fillColor("#a8e063")
          .font("Helvetica-Bold")
          .fontSize(8)
          .text(numBadge, MARGIN_X, y + 4.5, { width: 22, align: "center", lineBreak: false });
        doc
          .fillColor("#0b1f12")
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(title, MARGIN_X + 30, y + 2, { width: CONTENT_WIDTH - 30 });
      } else {
        doc
          .fillColor("#0b1f12")
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(title, MARGIN_X, y, { width: CONTENT_WIDTH });
      }
      y = Math.max(doc.y + 6, y + 22);
    };

    const addParagraph = (text, options = {}) => {
      const fontSize = options.fontSize || 9.2;
      const color = options.color || "#334155";
      const lineGap = options.lineGap ?? 2.5;
      doc.font("Helvetica").fontSize(fontSize);
      const h = doc.heightOfString(text, { width: CONTENT_WIDTH, lineGap });
      ensureSpace(h + 8);
      doc
        .font("Helvetica")
        .fontSize(fontSize)
        .fillColor(color)
        .text(text, MARGIN_X, y, { width: CONTENT_WIDTH, lineGap });
      y = doc.y + (options.after ?? 7);
    };

    const addBullet = (text) => {
      const fontSize = 9.2;
      const lineGap = 2.2;
      const textWidth = CONTENT_WIDTH - 20;
      doc.font("Helvetica").fontSize(fontSize);
      const h = doc.heightOfString(text, { width: textWidth, lineGap });
      ensureSpace(h + 6);

      // Crisp green bullet dot
      doc.circle(MARGIN_X + 7, y + 5.2, 2.1).fillColor("#14532d").fill();
      doc
        .font("Helvetica")
        .fontSize(fontSize)
        .fillColor("#334155")
        .text(text, MARGIN_X + 18, y, { width: textWidth, lineGap });
      y = doc.y + 4.5;
    };

    const addTierTable = (rows) => {
      const col1W = 305;
      const col2W = CONTENT_WIDTH - col1W;
      const headerH = 22;

      ensureSpace(headerH + rows.length * 22 + 8);

      // Table Header
      doc
        .roundedRect(MARGIN_X, y, CONTENT_WIDTH, headerH, 4)
        .fillColor("#eaf5ec")
        .fill()
        .strokeColor("#cde4d2")
        .lineWidth(0.75)
        .stroke();

      doc
        .fillColor("#14532d")
        .font("Helvetica-Bold")
        .fontSize(8.2)
        .text("CANCELLATION WINDOW", MARGIN_X + 10, y + 7, { width: col1W - 14, lineBreak: false })
        .text("APPLICABLE CHARGE", MARGIN_X + col1W + 10, y + 7, { width: col2W - 14, lineBreak: false });

      y += headerH;

      rows.forEach((row, idx) => {
        doc.font("Helvetica").fontSize(8.8);
        const h1 = doc.heightOfString(row.window, { width: col1W - 16 });
        const h2 = doc.heightOfString(row.charge, { width: col2W - 16 });
        const rowH = Math.max(21, Math.max(h1, h2) + 10);

        if (y + rowH > CONTENT_BOTTOM) {
          nextPage();
        }

        doc
          .rect(MARGIN_X, y, CONTENT_WIDTH, rowH)
          .fillColor(idx % 2 === 0 ? "#ffffff" : "#f8faf8")
          .fill()
          .strokeColor("#e2e8e4")
          .lineWidth(0.6)
          .stroke();

        doc
          .moveTo(MARGIN_X + col1W, y)
          .lineTo(MARGIN_X + col1W, y + rowH)
          .strokeColor("#e2e8e4")
          .lineWidth(0.6)
          .stroke();

        doc
          .fillColor("#1e293b")
          .font("Helvetica")
          .fontSize(8.8)
          .text(row.window, MARGIN_X + 10, y + 5.5, { width: col1W - 16 });

        doc
          .fillColor("#0f172a")
          .font("Helvetica-Bold")
          .fontSize(8.8)
          .text(row.charge, MARGIN_X + col1W + 10, y + 5.5, { width: col2W - 16 });

        y += rowH;
      });

      y += 10;
    };

    const addCalloutBox = (text) => {
      const boxPadX = 12;
      const boxPadY = 9;
      doc.font("Helvetica").fontSize(8.7);
      const h = doc.heightOfString(text, { width: CONTENT_WIDTH - boxPadX * 2, lineGap: 2.2 });
      const totalH = h + boxPadY * 2;
      ensureSpace(totalH + 8);

      doc
        .roundedRect(MARGIN_X, y, CONTENT_WIDTH, totalH, 6)
        .fillColor("#f7f9f7")
        .fill()
        .strokeColor("#dce6de")
        .lineWidth(0.75)
        .stroke();

      doc
        .fillColor("#334155")
        .font("Helvetica")
        .fontSize(8.7)
        .text(text, MARGIN_X + boxPadX, y + boxPadY, {
          width: CONTENT_WIDTH - boxPadX * 2,
          lineGap: 2.2,
        });
      y += totalH + 10;
    };

    if (docType === "terms") {
      TERMS_SECTIONS.forEach((sec, idx) => {
        const cleanTitle = sec.title.replace(/^\d+\.\s*/, "");
        addSectionHeading(cleanTitle, String(idx + 1).padStart(2, "0"));
        for (const p of sec.paragraphs) addParagraph(p);
        y += 4;
      });
    } else if (docType === "privacy") {
      PRIVACY_SECTIONS.forEach((sec, idx) => {
        const cleanTitle = sec.title.replace(/^\d+\.\s*/, "");
        addSectionHeading(cleanTitle, String(idx + 1).padStart(2, "0"));
        addParagraph(sec.text);
        y += 4;
      });
    } else {
      addSectionHeading("Weekend & Long Weekend Trips", "01");
      addCalloutBox(OFFICIAL_CANCELLATION_POLICY.weekendNote);
      addTierTable(OFFICIAL_CANCELLATION_POLICY.weekendCancellationTiers);

      addSectionHeading("Extended Domestic Trips", "02");
      addTierTable(OFFICIAL_CANCELLATION_POLICY.extendedCancellationTiers);
      for (const n of OFFICIAL_CANCELLATION_POLICY.extendedNotes) {
        addBullet(n);
      }
      y += 8;

      addSectionHeading("Corporate, College & Customised Trips", "03");
      addParagraph(OFFICIAL_CANCELLATION_POLICY.corporateCustomRule);
      y += 2;

      addSectionHeading("Rescheduling Policy", "04");
      for (const r of OFFICIAL_CANCELLATION_POLICY.reschedulingRules) {
        addBullet(r);
      }
      y += 8;

      addSectionHeading("Refund Policy", "05");
      for (const r of OFFICIAL_CANCELLATION_POLICY.refundRules) {
        addBullet(r);
      }
      y += 8;

      addSectionHeading("Cancellation by Traviska", "06");
      addParagraph("If Traviska cancels a trip for operational reasons, travellers shall be offered:", {
        after: 5,
      });
      for (const r of OFFICIAL_CANCELLATION_POLICY.companyCancellationRules) {
        addBullet(r);
      }
      y += 8;

      addSectionHeading("Unforeseen Circumstances", "07");
      addParagraph(OFFICIAL_CANCELLATION_POLICY.unforeseenCircumstances);
      y += 2;

      addSectionHeading("Applicability", "08");
      addCalloutBox(OFFICIAL_CANCELLATION_POLICY.applicability);
    }

    // Stamp clean footers across all generated pages (never creates extra pages)
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const footerY = PAGE_HEIGHT - 36;
      doc
        .moveTo(MARGIN_X, footerY - 8)
        .lineTo(PAGE_WIDTH - MARGIN_X, footerY - 8)
        .strokeColor("#e2e8e4")
        .lineWidth(0.75)
        .stroke();

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748b")
        .text("Traviska  •  Travel • Explore • Experience  •  https://traviska.com", MARGIN_X, footerY, {
          lineBreak: false,
        })
        .font("Helvetica-Bold")
        .fillColor("#334155")
        .text(`Page ${i - range.start + 1} of ${totalPages}`, MARGIN_X, footerY, {
          width: CONTENT_WIDTH,
          align: "right",
          lineBreak: false,
        });
    }

    doc.end();
  });
}

function getPolicyAttachmentFilename(policyVersion = POLICY_VERSION, docType = "cancellation") {
  const versionCfg = getPolicyVersionConfig(policyVersion);
  const isDraft =
    versionCfg.legalApprovalStatus === "PENDING_LEGAL_REVIEW" ||
    policyVersion === DRAFT_POLICY_VERSION ||
    docType === "privacy";
  const prefix =
    docType === "terms"
      ? "Traviska-Terms-Conditions"
      : docType === "privacy"
      ? "Traviska-Privacy-Policy"
      : "Traviska-Cancellation-Refund-Policy";
  return isDraft ? `${prefix}-${policyVersion}-DRAFT.pdf` : `${prefix}-${policyVersion}.pdf`;
}

module.exports = {
  generatePolicyPdfBuffer,
  getPolicyAttachmentFilename,
};
