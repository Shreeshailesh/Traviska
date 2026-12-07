export type PolicyTabKey = "cancellation" | "terms" | "privacy";

export interface PolicyTableRow {
  period: string;
  charge: string;
}

export interface PolicySectionData {
  id: string;
  number: string;
  title: string;
  icon:
    | "calendar"
    | "plane"
    | "users"
    | "refresh"
    | "indianRupee"
    | "shield"
    | "cloud"
    | "info"
    | "scale"
    | "userCheck"
    | "mail"
    | "star"
    | "creditCard"
    | "copyright"
    | "lock"
    | "phone"
    | "database"
    | "settings"
    | "share"
    | "google"
    | "cookie"
    | "megaphone"
    | "clock"
    | "userShield"
    | "baby"
    | "camera"
    | "link"
    | "fileEdit"
    | "headphones";
  paragraphs?: string[];
  bullets?: string[];
  labeledBullets?: { label: string; text: string }[];
  subGroups?: { heading: string; bullets: string[] }[];
  table?: {
    headers: [string, string];
    rows: PolicyTableRow[];
  };
  callout?: string;
  afterBullets?: string[];
  linkToTab?: {
    label: string;
    tab: PolicyTabKey;
  };
}

export interface PolicyDocumentData {
  key: PolicyTabKey;
  tabLabel: string;
  title: string;
  subtitle: string;
  introHeading?: string;
  introParagraphs?: string[];
  introLabeledBullets?: { label: string; text: string }[];
  defaultExpandedIds: string[];
  sections: PolicySectionData[];
  footerNote?: string;
  companyBox?: {
    businessName: string;
    businessType: string;
    location: string;
    website: string;
    privacyEmail: string;
    contactNumber: string;
    grievanceOfficer: string;
    effectiveDate: string;
  };
}

export const TRAVISKA_POLICIES: Record<PolicyTabKey, PolicyDocumentData> = {
  cancellation: {
    key: "cancellation",
    tabLabel: "Cancellation Policy",
    title: "Cancellation, Refund & Rescheduling Policy",
    subtitle: "Please review the applicable policy before booking or requesting changes.",
    defaultExpandedIds: ["cancel-1"],
    sections: [
      {
        id: "cancel-1",
        number: "1",
        title: "Weekend & Long Weekend Trips",
        icon: "calendar",
        paragraphs: [
          "The initial booking amount is non-refundable in the event of voluntary cancellation by the traveller.",
        ],
        table: {
          headers: ["Cancellation period before departure", "Cancellation charges"],
          rows: [
            { period: "More than 7 days", charge: "Initial booking amount" },
            { period: "More than 72 hours and up to 7 days", charge: "50% of total trip cost" },
            { period: "24–72 hours", charge: "75% of total trip cost" },
            { period: "Less than 24 hours", charge: "100% of total trip cost" },
            { period: "No-show", charge: "100% of total trip cost" },
          ],
        },
        callout:
          "The initial booking amount shall be adjusted against the applicable cancellation charges and shall not be deducted twice.",
      },
      {
        id: "cancel-2",
        number: "2",
        title: "Extended Domestic Trips",
        icon: "plane",
        paragraphs: [
          "For extended domestic tours, the following cancellation charges shall apply:",
        ],
        table: {
          headers: ["Cancellation period before departure", "Cancellation charges"],
          rows: [
            { period: "30 days or more", charge: "50% of total trip cost" },
            { period: "Less than 30 days", charge: "100% of total trip cost" },
            { period: "No-show", charge: "100% of total trip cost" },
          ],
        },
        afterBullets: [
          "The initial booking amount is non-refundable for voluntary cancellations.",
          "Full payment must be completed at least seven days before departure, unless otherwise specified.",
          "Failure to complete payment within the prescribed deadline may result in cancellation after appropriate notification.",
          "Applicable cancellation charges shall be deducted from the amount received.",
        ],
      },
      {
        id: "cancel-3",
        number: "3",
        title: "Corporate, College & Customised Trips",
        icon: "users",
        paragraphs: [
          "Corporate outings, college trips, private group tours, customised holidays and special departures may have separate cancellation, payment and rescheduling policies.",
          "The applicable booking-specific conditions shall be communicated before booking confirmation.",
        ],
      },
      {
        id: "cancel-4",
        number: "4",
        title: "Rescheduling Policy",
        icon: "refresh",
        bullets: [
          "Rescheduling is subject to availability and operational feasibility.",
          "Applicable rescheduling charges shall be communicated before confirmation.",
          "Any difference in the revised trip price must be paid by the traveller.",
          "Rescheduling requests made within 72 hours of departure may not be accepted.",
          "Rescheduling is confirmed only after written approval from Traviska.",
        ],
      },
      {
        id: "cancel-5",
        number: "5",
        title: "Refund Policy",
        icon: "indianRupee",
        bullets: [
          "Refunds shall be calculated after deducting applicable cancellation charges.",
          "Approved refunds shall generally be initiated within 7–10 business days.",
          "Refunds shall ordinarily be issued to the original payment method.",
          "The initial booking amount shall not be deducted twice.",
          "Refund eligibility remains subject to applicable consumer protection laws.",
        ],
      },
      {
        id: "cancel-6",
        number: "6",
        title: "Cancellation by Traviska",
        icon: "shield",
        paragraphs: [
          "If Traviska cancels a trip for operational reasons, travellers shall be offered:",
        ],
        bullets: [
          "A full refund of the amount paid for the cancelled trip; or",
          "Transfer to an alternative departure; or",
          "Travel credit, subject to the traveller’s voluntary acceptance.",
        ],
      },
      {
        id: "cancel-7",
        number: "7",
        title: "Unforeseen Circumstances",
        icon: "cloud",
        paragraphs: [
          "In the event of adverse weather conditions, natural disasters, road closures, government restrictions or other circumstances beyond reasonable control, Traviska may modify, postpone or cancel certain activities or trips.",
          "Traviska will make reasonable efforts to provide suitable alternative arrangements. Refund eligibility shall depend on the nature of the cancellation, recoverable expenses and applicable law.",
          "The safety of travellers shall always take priority.",
        ],
      },
      {
        id: "cancel-8",
        number: "8",
        title: "Applicability",
        icon: "info",
        paragraphs: [
          "This policy applies to domestic travel experiences organised by Traviska within India, unless separate booking-specific conditions have been communicated and accepted.",
          "Nothing in this policy restricts the traveller’s statutory rights under applicable Indian law.",
        ],
      },
    ],
    footerNote: "Nothing in this policy restricts the traveller’s statutory rights under applicable Indian law.",
  },

  terms: {
    key: "terms",
    tabLabel: "Terms & Conditions",
    title: "Terms & Conditions",
    subtitle: "Please read these terms carefully before using our services.",
    introHeading: "Terms & Conditions",
    introParagraphs: [
      "Thank you for choosing Traviska for your upcoming travel experiences.",
      "This website and its associated digital services are owned and operated by Traviska. By accessing our website, creating an account or booking a trip, you agree to the applicable Terms & Conditions.",
      "Traviska reserves the right to update or revise these Terms & Conditions from time to time. Continued use of our website following the publication of revised terms constitutes acceptance of the updated website usage terms. Confirmed bookings shall remain subject to the terms accepted at the time of booking, unless otherwise agreed or required by law.",
      "At Traviska, we strive to provide a safe, secure and convenient platform where travellers can discover, explore and book their preferred travel experiences.",
      "All trips, packages, prices and information displayed on our website constitute an invitation to offer. A booking is confirmed only upon acceptance by Traviska and issuance of an official booking confirmation.",
    ],
    defaultExpandedIds: ["terms-1"],
    sections: [
      {
        id: "terms-1",
        number: "1",
        title: "Eligibility to Use Our Website",
        icon: "userCheck",
        paragraphs: [
          "The use of Traviska’s website and booking services is available to individuals who are legally competent to enter into contracts under applicable Indian laws, including the Indian Contract Act, 1872.",
          "Individuals below the age of 18 years may participate in trips subject to applicable age restrictions and the consent of their parent or legal guardian. Bookings for minors must be made by a legally competent adult.",
          "Traviska reserves the right to restrict or deactivate accounts found to be in violation of these eligibility requirements.",
        ],
      },
      {
        id: "terms-2",
        number: "2",
        title: "Membership",
        icon: "users",
        paragraphs: [
          "Creating an account is not mandatory to browse trips and explore information available on Traviska’s website. However, certain features and booking services may require account registration.",
          "By registering with Traviska, you agree to provide true, accurate, current and complete information.",
          "You are responsible for maintaining the confidentiality of your account credentials and for activities carried out through your account.",
          "Traviska reserves the right to suspend or terminate accounts involved in fraudulent activities, misuse of services, security violations or breaches of these Terms & Conditions.",
        ],
      },
      {
        id: "terms-3",
        number: "3",
        title: "Electronic Communications",
        icon: "mail",
        paragraphs: [
          "When you use our website, make a booking, submit an enquiry or communicate with Traviska, you acknowledge that you are communicating with us electronically.",
          "You agree to receive necessary service-related communications through email, SMS, WhatsApp, telephone calls or other authorised communication channels.",
          "Such communications may include booking confirmations, payment updates, trip information, pickup details, itinerary changes, cancellation updates and customer support notifications.",
          "Promotional and marketing communications shall be subject to applicable consent requirements. Customers may opt out of promotional communications.",
        ],
      },
      {
        id: "terms-4",
        number: "4",
        title: "Reviews, Feedback & Submissions",
        icon: "star",
        paragraphs: [
          "Traviska welcomes reviews, comments, feedback, suggestions, photographs and other submissions from its customers.",
          "By submitting such content, you grant Traviska a non-exclusive, royalty-free permission to reproduce, display, publish and use the submitted content for legitimate business and promotional purposes, subject to applicable privacy requirements.",
          "You retain ownership of your original content.",
          "Traviska shall not be obligated to provide compensation for voluntarily submitted reviews, feedback or suggestions.",
          "You agree that any content submitted by you shall not:",
        ],
        bullets: [
          "Violate the copyright, trademark, privacy or other rights of any third party.",
          "Contain false, misleading or defamatory information.",
          "Contain unlawful, threatening, abusive, discriminatory or obscene material.",
          "Contain malicious software, spam or unauthorised commercial advertisements.",
          "Impersonate another individual or organisation.",
        ],
        afterBullets: [
          "Traviska reserves the right to monitor, moderate or remove content that violates these Terms & Conditions or applicable laws.",
          "You remain responsible for the content submitted by you. Traviska shall not be responsible for third-party submissions except to the extent required by applicable law.",
        ],
      },
      {
        id: "terms-5",
        number: "5",
        title: "Accuracy of Content & Travel Information",
        icon: "info",
        paragraphs: [
          "Traviska makes reasonable efforts to ensure that all trip details, itineraries, prices, photographs, inclusions, exclusions and other information displayed on its website are accurate and up to date.",
          "However, occasional typographical errors, pricing errors or inaccuracies may occur.",
          "Traviska reserves the right to correct such errors and update trip information, pricing or availability.",
          "In the event of a genuine pricing or information error affecting a confirmed booking, Traviska will notify the customer and provide appropriate options, including a refund where applicable.",
          "Trip itineraries, accommodation, transportation and activities may be subject to changes due to weather conditions, availability, operational requirements, government restrictions or safety considerations.",
        ],
      },
      {
        id: "terms-6",
        number: "6",
        title: "Bookings & Payments",
        icon: "creditCard",
        paragraphs: [
          "A booking shall be considered confirmed only after successful receipt of the required payment and issuance of an official booking confirmation by Traviska.",
          "Customers are responsible for providing accurate traveller information and completing payments within the specified deadlines.",
          "All payments must be made through Traviska’s official website, authorised payment gateway, official bank account, authorised UPI account or other officially approved payment channels.",
          "Traviska shall not be responsible for payments made to unauthorised individuals, personal accounts or fraudulent payment links not issued or approved by Traviska.",
        ],
      },
      {
        id: "terms-7",
        number: "7",
        title: "Refunds, Cancellations & Rescheduling",
        icon: "refresh",
        paragraphs: [
          "Refunds, cancellations and rescheduling requests shall be governed by Traviska’s Cancellation, Refund & Rescheduling Policy and any booking-specific conditions communicated at the time of reservation.",
          "Customers are advised to review the applicable cancellation policy before confirming their booking.",
          "All eligible refunds shall be processed through authorised payment channels in accordance with the applicable policy.",
        ],
        linkToTab: {
          label: "Read Cancellation, Refund & Rescheduling Policy →",
          tab: "cancellation",
        },
      },
      {
        id: "terms-8",
        number: "8",
        title: "Intellectual Property Rights",
        icon: "copyright",
        paragraphs: [
          "All original content available on Traviska’s website, including its logo, brand name, graphics, designs, photographs, videos, written content and website elements, is owned by or licensed to Traviska.",
          "Unauthorised reproduction, modification, distribution or commercial use of such content is prohibited without prior written permission from Traviska.",
        ],
      },
      {
        id: "terms-9",
        number: "9",
        title: "Privacy & Personal Information",
        icon: "lock",
        paragraphs: [
          "Personal information collected through Traviska’s website and booking services shall be handled in accordance with Traviska’s Privacy Policy and applicable data protection laws.",
          "By using our services, you acknowledge the collection and processing of information necessary to manage bookings, payments, travel arrangements and customer support.",
        ],
        linkToTab: {
          label: "Read Privacy Policy →",
          tab: "privacy",
        },
      },
      {
        id: "terms-10",
        number: "10",
        title: "Governing Law",
        icon: "scale",
        paragraphs: [
          "These Terms & Conditions shall be governed by the applicable laws of India.",
          "Subject to applicable consumer protection laws and statutory jurisdiction requirements, disputes may be referred to the competent courts in Bengaluru, Karnataka.",
          "Nothing in these Terms & Conditions shall restrict any statutory rights or remedies available to customers.",
        ],
      },
      {
        id: "terms-11",
        number: "11",
        title: "Contact Us",
        icon: "phone",
        paragraphs: [
          "For any questions, concerns or assistance regarding these Terms & Conditions, customers may contact Traviska through the official contact details available on our website.",
          "Website: www.traviska.com",
        ],
      },
    ],
    footerNote: "TRAVISKA — Travel. Explore. Experience.",
  },

  privacy: {
    key: "privacy",
    tabLabel: "Privacy Policy",
    title: "Privacy Policy",
    subtitle: "Your privacy is important to us. Learn how we collect, use and protect your personal information.",
    introParagraphs: [
      "At Traviska, we respect your privacy and are committed to protecting your personal information. We believe that your personal data should be handled responsibly, securely and transparently.",
      "This Privacy Policy applies to all services available through Traviska’s website, www.traviska.com, its associated subdomains, booking platforms and official communication channels.",
      "This policy explains the information we collect, how we use it, how we protect it and the choices available to you regarding your personal information.",
      "By accessing our website or using our services, you acknowledge this Privacy Policy. Where consent is required for processing personal information, Traviska will obtain it separately in accordance with applicable laws.",
    ],
    defaultExpandedIds: ["privacy-1"],
    sections: [
      {
        id: "privacy-1",
        number: "1",
        title: "Privacy Guarantee",
        icon: "shield",
        paragraphs: [
          "Traviska is committed to maintaining the privacy and confidentiality of customer information.",
          "We do not sell or rent your personal information to third parties for their independent marketing purposes.",
          "We may share aggregated and anonymised statistical information, such as the number of travellers, popular destinations, completed trips and customer preferences, without revealing personally identifiable information.",
          "Access to personal information is restricted to authorised employees, trip captains and service providers who require such information to perform their respective duties.",
          "Unauthorised access, disclosure or misuse of customer information may result in disciplinary action and appropriate legal proceedings.",
        ],
      },
      {
        id: "privacy-2",
        number: "2",
        title: "Information We Collect",
        icon: "database",
        paragraphs: [
          "We may collect the following information when you visit our website, create an account, submit an enquiry, make a booking or participate in a trip.",
        ],
        subGroups: [
          {
            heading: "Personal Information",
            bullets: [
              "Full name.",
              "Email address.",
              "Mobile number.",
              "Age or date of birth.",
              "Gender.",
              "Address, where required.",
              "Emergency contact details.",
              "Government-issued identification details, where necessary.",
            ],
          },
          {
            heading: "Account Information",
            bullets: [
              "Account registration details.",
              "Authentication information.",
              "Google account name, email address and profile picture, where authorised.",
              "Account preferences and booking history.",
            ],
          },
          {
            heading: "Travel Information",
            bullets: [
              "Selected destinations and travel dates.",
              "Number of travellers.",
              "Pickup and drop-off locations.",
              "Accommodation preferences.",
              "Dietary requirements.",
              "Traveller attendance information.",
              "Medical conditions or allergies voluntarily disclosed for travel safety.",
            ],
          },
          {
            heading: "Payment Information",
            bullets: [
              "Booking amount and total trip cost.",
              "Payment transaction reference number.",
              "Payment status.",
              "Payment method.",
              "Invoice and refund information.",
            ],
          },
          {
            heading: "Technical Information",
            bullets: [
              "IP address.",
              "Browser type.",
              "Device information.",
              "Website usage information.",
              "Cookies and session information.",
              "Website interaction and analytics data.",
            ],
          },
        ],
        afterBullets: [
          "We aim to collect only the information reasonably necessary to provide our services.",
        ],
      },
      {
        id: "privacy-3",
        number: "3",
        title: "How We Use Your Information",
        icon: "settings",
        paragraphs: [
          "Traviska may use your personal information for the following purposes:",
        ],
        bullets: [
          "Creating and managing your customer account.",
          "Processing and confirming trip bookings.",
          "Managing payments, invoices, cancellations and refunds.",
          "Responding to travel enquiries and customer requests.",
          "Coordinating transportation, accommodation and travel activities.",
          "Managing traveller attendance and pickup arrangements.",
          "Providing booking confirmations and trip-related updates.",
          "Communicating with travellers before, during and after trips.",
          "Providing emergency assistance and supporting traveller safety.",
          "Improving our website and customer experience.",
          "Preventing fraud, unauthorised access and misuse of our services.",
          "Providing promotional offers and travel recommendations where permitted.",
          "Complying with applicable legal and regulatory obligations.",
        ],
        afterBullets: [
          "Personal information shall be processed for legitimate and specified purposes, with consent where required by applicable law.",
        ],
      },
      {
        id: "privacy-4",
        number: "4",
        title: "Information Sharing & Disclosure",
        icon: "share",
        paragraphs: [
          "Traviska may share relevant personal information with authorised third parties when necessary to provide our services.",
          "These may include:",
        ],
        bullets: [
          "Hotels, resorts and accommodation providers.",
          "Transportation operators and drivers.",
          "Trip captains and authorised travel representatives.",
          "Adventure activity operators and local guides.",
          "Payment gateway providers and banking partners.",
          "Authentication and technology service providers.",
          "Customer relationship management service providers.",
          "Cloud hosting and database service providers.",
          "Communication, email, SMS and WhatsApp service providers.",
          "Government authorities or law enforcement agencies, where legally required.",
        ],
        afterBullets: [
          "Only information reasonably necessary for the relevant service shall be shared.",
          "For example, a trip captain may receive traveller names, contact numbers, pickup locations and attendance details to coordinate a trip.",
          "Traviska may require its service providers to maintain appropriate confidentiality and data protection safeguards.",
        ],
      },
      {
        id: "privacy-5",
        number: "5",
        title: "Account Registration & Google Sign-In",
        icon: "google",
        paragraphs: [
          "Traviska provides account registration and login services through supported authentication methods, including email-based authentication and Google Sign-In.",
          "When you choose to sign in using your Google account, Traviska may receive basic profile information, such as your name, email address and profile picture, depending on the permissions granted by you.",
          "Traviska does not receive or have access to your Google account password.",
          "Authentication services may be provided through Firebase Authentication or other authorised authentication providers.",
          "You are responsible for maintaining the security of your account credentials and notifying Traviska of any suspected unauthorised account activity.",
        ],
      },
      {
        id: "privacy-6",
        number: "6",
        title: "Payment Security",
        icon: "creditCard",
        paragraphs: [
          "Payments made through Traviska’s website or authorised payment links may be processed by independent payment gateway providers and banking partners.",
          "Traviska does not directly collect or store your complete debit card or credit card details, CVV, UPI PIN, banking passwords or payment authentication credentials.",
          "We may retain payment-related information, including transaction reference numbers, payment amounts, payment status and refund records, for booking management, accounting, verification and customer support.",
          "Customers are advised to make payments only through Traviska’s officially authorised payment channels.",
          "Payment gateway providers may process personal and financial information in accordance with their respective privacy policies and applicable laws.",
        ],
      },
      {
        id: "privacy-7",
        number: "7",
        title: "Cookies & Tracking Technologies",
        icon: "cookie",
        paragraphs: [
          "Traviska may use cookies and similar tracking technologies to improve website functionality, security and customer experience.",
          "Cookies are small files stored on your device that help websites remember information about your visit.",
          "We may use cookies for:",
        ],
        bullets: [
          "Maintaining login sessions.",
          "Remembering customer preferences.",
          "Improving website functionality.",
          "Analysing website traffic and performance.",
          "Preventing fraudulent activities.",
          "Measuring advertising effectiveness.",
          "Providing relevant travel recommendations.",
        ],
        afterBullets: [
          "Traviska may use third-party analytics and advertising tools, including Google and Meta services, where applicable.",
          "Non-essential analytics and advertising technologies will be used in accordance with applicable consent requirements.",
          "Customers may manage or disable cookies through their browser settings or available website privacy controls. Disabling certain cookies may affect website functionality.",
        ],
      },
      {
        id: "privacy-8",
        number: "8",
        title: "Marketing & Electronic Communications",
        icon: "megaphone",
        paragraphs: [
          "Traviska may communicate with customers through email, SMS, WhatsApp, telephone calls and other authorised communication channels.",
          "Service-related communications may include:",
        ],
        bullets: [
          "Booking confirmations.",
          "Payment confirmations.",
          "Trip reminders.",
          "Pickup and departure information.",
          "Itinerary changes.",
          "Cancellation and refund updates.",
          "Customer support notifications.",
        ],
        afterBullets: [
          "With appropriate consent, Traviska may also send information regarding upcoming trips, exclusive offers, discounts, promotional campaigns and travel recommendations.",
          "Customers may opt out of promotional communications at any time through available unsubscribe options or by contacting Traviska.",
          "Essential service-related communications may continue where necessary to fulfil an active booking or comply with legal obligations.",
        ],
      },
      {
        id: "privacy-9",
        number: "9",
        title: "Data Security",
        icon: "lock",
        paragraphs: [
          "Traviska is committed to protecting personal information against unauthorised access, misuse, alteration, disclosure or loss.",
          "We aim to maintain reasonable administrative, physical and technical security measures, including:",
        ],
        bullets: [
          "Secure website connections.",
          "Protected authentication systems.",
          "Restricted access to customer information.",
          "Role-based access for authorised employees.",
          "Secure data storage and transmission.",
          "Appropriate monitoring and security procedures.",
        ],
        afterBullets: [
          "Although we take reasonable precautions to protect customer information, no electronic storage or internet transmission system can be guaranteed to be completely secure.",
          "In the event of a personal data breach, Traviska will take appropriate corrective measures and notify affected individuals and relevant authorities as required by applicable law.",
        ],
      },
      {
        id: "privacy-10",
        number: "10",
        title: "Data Retention",
        icon: "clock",
        paragraphs: [
          "Traviska retains personal information only for as long as reasonably necessary to fulfil the purposes for which it was collected.",
          "Certain information may be retained for:",
        ],
        bullets: [
          "Booking and travel management.",
          "Accounting and taxation requirements.",
          "Payment and refund verification.",
          "Fraud prevention.",
          "Customer support and dispute resolution.",
          "Compliance with applicable legal obligations.",
        ],
        afterBullets: [
          "Personal information that is no longer required shall be securely deleted or anonymised, subject to applicable retention requirements.",
          "Medical information shall be retained only for as long as necessary for traveller safety, emergency assistance, incident management or legal obligations.",
        ],
      },
      {
        id: "privacy-11",
        number: "11",
        title: "Customer Privacy Rights",
        icon: "userShield",
        paragraphs: [
          "Subject to applicable laws, customers may request to:",
        ],
        bullets: [
          "Access information regarding their personal data.",
          "Correct inaccurate or incomplete personal information.",
          "Update their account and contact details.",
          "Request deletion of personal information.",
          "Withdraw consent where processing is based on consent.",
          "Opt out of promotional communications.",
          "Raise concerns regarding the handling of personal information.",
          "Nominate another individual to exercise applicable privacy rights in legally recognised circumstances.",
        ],
        afterBullets: [
          "Requests may be submitted through Traviska’s official privacy or customer support channels.",
          "Traviska may verify the identity of the individual before processing a request.",
          "Withdrawal of consent or deletion of information necessary to fulfil an active booking may affect Traviska’s ability to continue providing certain services.",
          "Certain records may be retained where required by applicable laws.",
        ],
      },
      {
        id: "privacy-12",
        number: "12",
        title: "Children’s Privacy",
        icon: "baby",
        paragraphs: [
          "Traviska’s account registration and independent booking services are intended for individuals who are legally competent to enter into contracts.",
          "Individuals below the age of 18 years may participate in eligible trips where bookings are made by a parent or legal guardian and applicable participation requirements are satisfied.",
          "Personal information relating to minors shall be collected only where necessary for booking, identification, travel arrangements and safety, with verifiable parental or legal guardian consent where required.",
          "Traviska shall not knowingly use children’s personal information for targeted advertising or prohibited behavioural monitoring.",
        ],
      },
      {
        id: "privacy-13",
        number: "13",
        title: "Photographs, Videos & Customer Reviews",
        icon: "camera",
        paragraphs: [
          "During Traviska trips, photographs and videos may be captured for travel documentation and experience sharing.",
          "Traviska may request permission to use identifiable photographs, videos, testimonials and customer reviews on its website, social media platforms and promotional materials.",
          "Customers retain ownership of their original submitted content while granting Traviska permission to use it for the agreed purposes.",
          "Travellers who do not wish to appear in promotional content may communicate their preference to Traviska or their assigned trip captain.",
          "Traviska will obtain appropriate permission before using identifiable photographs or videos of minors for promotional purposes.",
        ],
      },
      {
        id: "privacy-14",
        number: "14",
        title: "Third-Party Websites & Services",
        icon: "link",
        paragraphs: [
          "Traviska’s website may contain links to external websites, payment portals, social media platforms and third-party services.",
          "These websites and services may operate under their own privacy policies and terms and conditions.",
          "Traviska is not responsible for the independent privacy practices of external websites or services outside its reasonable control.",
          "Customers are advised to review the applicable privacy policies before voluntarily submitting personal information to such third parties.",
          "This does not limit Traviska’s responsibilities regarding service providers processing personal information on its behalf.",
        ],
      },
      {
        id: "privacy-15",
        number: "15",
        title: "Changes to This Privacy Policy",
        icon: "fileEdit",
        paragraphs: [
          "Traviska reserves the right to update or revise this Privacy Policy from time to time to reflect changes in our services, business operations, technology or applicable legal requirements.",
          "The updated Privacy Policy shall be published on our official website along with the revised effective date.",
          "Where material changes affect the processing of personal information, Traviska will provide appropriate notification and obtain additional consent where required.",
        ],
      },
      {
        id: "privacy-16",
        number: "16",
        title: "Contact & Grievance Resolution",
        icon: "headphones",
        paragraphs: [
          "If you have any questions, concerns, complaints or requests regarding this Privacy Policy or the handling of your personal information, you may contact Traviska through its official communication channels.",
          "Traviska will make reasonable efforts to address privacy-related requests and grievances within the applicable statutory timelines.",
          "Customers may also approach the appropriate regulatory or statutory authority in accordance with applicable laws.",
          "This Privacy Policy shall be governed by the applicable laws of India.",
        ],
      },
    ],
    companyBox: {
      businessName: "Traviska",
      businessType: "Partnership Firm",
      location: "Bengaluru, Karnataka, India",
      website: "www.traviska.com",
      privacyEmail: "Pending confirmation (Official privacy email address)",
      contactNumber: "Pending confirmation (Official customer support number)",
      grievanceOfficer: "Pending confirmation (Name & designation of authorised representative)",
      effectiveDate: "Pending publication approval",
    },
    footerNote: "TRAVISKA — Travel. Explore. Experience. Your next escape starts here.",
  },
};
