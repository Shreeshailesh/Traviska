const crypto = require("crypto");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const TripSlot = require("../models/TripSlot");
const PaymentRequest = require("../models/PaymentRequest");
const PaymentEvent = require("../models/PaymentEvent");
const {
  getGatewayAdapter,
  isIciciGatewayConfigured,
} = require("./paymentGatewayAdapter");
const {
  queueAndSendEmail,
  queueAndSendWhatsApp,
  sendStaffAlertEmail,
} = require("./notificationOutboxService");
const { renderCustomerEmail } = require("./emailTemplateService");
const { issueInvoiceAndNotifyForBooking } = require("./bookingInvoiceHook");
const { rupeesToPaise } = require("./invoiceService");

function formatPayReqCode() {
  return `PAYREQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function formatINRFromPaise(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatISTDateTime(dt) {
  if (!dt) return "—";
  return new Date(dt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }) + " IST";
}

function hashAccessToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken || "")).digest("hex");
}

/**
 * Server-authoritative booking financial summary using verified PaymentEvents.
 */
async function computeBookingFinancials(booking) {
  const totalRupees = Number(booking.total || 0);
  const totalPaise = rupeesToPaise(totalRupees);

  const succeededEvents = await PaymentEvent.find({
    bookingId: booking._id,
    status: "succeeded",
    verified: true,
    paymentType: { $in: ["Full", "Advance", "Balance"] },
  }).lean();

  let capturedPaise = succeededEvents.reduce((sum, ev) => sum + Number(ev.amountPaise || 0), 0);

  // Fallback for legacy manual/online bookings marked Paid before PaymentEvent tracking
  if (capturedPaise === 0 && booking.paymentStatus === "Paid" && totalPaise > 0) {
    capturedPaise = totalPaise;
  } else if (capturedPaise === 0 && Number(booking.paidAmount || 0) > 0) {
    capturedPaise = rupeesToPaise(booking.paidAmount);
  }

  const refundedEvents = await PaymentEvent.find({
    bookingId: booking._id,
    status: { $in: ["refunded", "partially_refunded"] },
    verified: true,
  }).lean();
  const refundedPaise = refundedEvents.reduce((sum, ev) => sum + Number(ev.amountPaise || 0), 0);

  const outstandingPaise = Math.max(0, totalPaise - capturedPaise);

  let bookingPaymentState = "Unpaid";
  if (refundedPaise > 0) {
    bookingPaymentState = refundedPaise >= capturedPaise ? "Refunded" : "Partially Refunded";
  } else if (capturedPaise >= totalPaise && totalPaise > 0) {
    bookingPaymentState = "Fully Paid";
  } else if (capturedPaise > 0) {
    bookingPaymentState = "Partially Paid";
  }

  return {
    totalRupees,
    totalPaise,
    paidRupees: Math.round(capturedPaise) / 100,
    paidPaise: capturedPaise,
    outstandingRupees: Math.round(outstandingPaise) / 100,
    outstandingPaise,
    refundedPaise,
    bookingPaymentState,
    capturedEvents: succeededEvents,
  };
}

function buildPaymentEmail({ kind, booking, paymentRequest, outstandingPaise }) {
  const baseUrl = (process.env.PUBLIC_WEBSITE_URL || "https://traviska.com").replace(/\/+$/, "");
  const payUrl = paymentRequest.paymentUrl || `${baseUrl}/customer/dashboard`;
  const amountFormatted = formatINRFromPaise(
    kind === "expired" ? outstandingPaise : paymentRequest.requestedAmountPaise
  );
  const expiryFormatted = formatISTDateTime(paymentRequest.expiresAt);
  const bookingCode = booking.bookingCode || String(booking._id);
  const tripTitle = booking.trip?.title || "Traviska Trip";

  if (kind === "expired") {
    return renderCustomerEmail({
      eyebrow: "PAYMENT LINK EXPIRED",
      statusLabel: "Request Expired",
      statusTone: "warning",
      title: "Payment Request Expired",
      customerName: booking.name || "Traveller",
      introParagraphs: [
        `Your payment request (${paymentRequest.requestCode}) for ${tripTitle} (${bookingCode}) has expired.`,
        "No payment has been charged for this expired request. You can request a fresh payment link from My Trips or contact our team.",
      ],
      details: [
        { label: "Booking ID", value: bookingCode },
        { label: "Trip", value: tripTitle },
        { label: "Request Code", value: paymentRequest.requestCode },
        { label: "Outstanding Balance", value: amountFormatted, highlight: true },
      ],
      nextStepsBody:
        "If you still wish to complete this booking, please request a new payment link from My Trips or reply to this email.",
      ctaLabel: "View My Trips",
      ctaUrl: `${baseUrl}/customer/dashboard`,
    });
  }

  const isReminder = kind === "reminder";
  return renderCustomerEmail({
    eyebrow: isReminder ? "PAYMENT REMINDER" : "PAYMENT REQUEST",
    statusLabel: paymentRequest.isPreviewMode ? "Preview Mode" : "Payment Pending",
    statusTone: "warning",
    title: isReminder ? "Payment Reminder for Your Trip" : "Complete Your Booking Payment",
    customerName: booking.name || "Traveller",
    introParagraphs: [
      isReminder
        ? `This is a friendly reminder to complete the pending payment for ${tripTitle} (${bookingCode}).`
        : `A secure ${paymentRequest.requestType === "DynamicQR" ? "Dynamic UPI QR" : "payment link"} has been generated for ${tripTitle} (${bookingCode}).`,
    ],
    details: [
      { label: "Booking ID", value: bookingCode },
      { label: "Trip", value: tripTitle },
      { label: "Payment Method", value: paymentRequest.requestType === "DynamicQR" ? "Dynamic UPI QR" : "Payment Link" },
      { label: "Amount Due", value: amountFormatted, highlight: true },
      { label: "Expires At", value: expiryFormatted },
    ],
    nextStepsBody:
      "Click the Pay Securely button below before the expiry time to complete your payment. Once verified, you will receive your official invoice and booking confirmation.",
    ctaLabel: "Pay Securely",
    ctaUrl: payUrl,
  });
}

async function dispatchPaymentRequestNotifications({
  booking,
  paymentRequest,
  kind = "request", // "request" | "reminder" | "expired"
  deliveryMethod,
  outstandingPaise = 0,
}) {
  const effectiveDelivery = deliveryMethod || paymentRequest.deliveryMethod || "both";
  if (effectiveDelivery === "generate_only") {
    return { emailStatus: "Skipped (Generate Only)", whatsappStatus: "Skipped (Generate Only)" };
  }

  const baseUrl = (process.env.PUBLIC_WEBSITE_URL || "https://traviska.com").replace(/\/+$/, "");
  const bookingCode = booking.bookingCode || String(booking._id);
  const tripTitle = booking.trip?.title || "Traviska Trip";
  const amountDueStr = formatINRFromPaise(paymentRequest.requestedAmountPaise);
  const outstandingStr = formatINRFromPaise(outstandingPaise || paymentRequest.requestedAmountPaise);
  const expiryStr = formatISTDateTime(paymentRequest.expiresAt);
  const payUrl = paymentRequest.paymentUrl || `${baseUrl}/customer/dashboard`;

  let emailStatus = paymentRequest.notificationSummary?.emailStatus || "Not Sent";
  let emailLastError = "";
  let whatsappStatus = paymentRequest.notificationSummary?.whatsappStatus || "Not Sent";
  let whatsappLastError = "";

  const suffix = kind === "reminder" ? `rem:${Date.now()}` : kind;

  if (effectiveDelivery === "email" || effectiveDelivery === "both") {
    const rendered = buildPaymentEmail({ kind, booking, paymentRequest, outstandingPaise });
    const subjectMap = {
      request: `Traviska — Payment Request (${bookingCode})`,
      reminder: `Traviska — Payment Reminder (${bookingCode})`,
      expired: `Traviska — Payment Request Expired (${bookingCode})`,
    };
    const eventMap = {
      request: "PaymentRequestCreated",
      reminder: "PaymentRequestReminder",
      expired: "PaymentRequestExpired",
    };
    const recipientEmail = (booking.email || "").trim();
    if (!recipientEmail) {
      emailStatus = "Failed";
      emailLastError = "Customer email address is missing on this booking.";
    } else {
      const emailOutbox = await queueAndSendEmail({
        audience: "customer",
        eventType: eventMap[kind] || "PaymentRequestCreated",
        bookingId: booking._id,
        recipient: recipientEmail,
        subject: subjectMap[kind] || subjectMap.request,
        textBody: rendered.text,
        htmlBody: rendered.html,
        idempotencyKey: `payreq-email:${paymentRequest._id}:${suffix}`,
      });
      emailStatus = emailOutbox?.status || "Failed";
      emailLastError = emailOutbox?.lastError || "";
    }
  }

  if (effectiveDelivery === "whatsapp" || effectiveDelivery === "both") {
    let templateName = process.env.WHATSAPP_PAYMENT_REQUEST_TEMPLATE_NAME || "traviska_payment_request_v1";
    let templateParams = [
      booking.name || "Traveller",
      bookingCode,
      tripTitle,
      amountDueStr,
      expiryStr,
      payUrl,
    ];
    let eventType = "PaymentRequestCreated";

    if (kind === "reminder") {
      templateName = process.env.WHATSAPP_PAYMENT_REMINDER_TEMPLATE_NAME || "traviska_payment_reminder_v1";
      eventType = "PaymentRequestReminder";
      templateParams = [
        booking.name || "Traveller",
        bookingCode,
        tripTitle,
        outstandingStr,
        expiryStr,
        payUrl,
      ];
    } else if (kind === "expired") {
      templateName = process.env.WHATSAPP_PAYMENT_EXPIRED_TEMPLATE_NAME || "traviska_payment_request_expired_v1";
      eventType = "PaymentRequestExpired";
      templateParams = [
        booking.name || "Traveller",
        bookingCode,
        tripTitle,
        outstandingStr,
        `${baseUrl}/customer/dashboard`,
      ];
    }

    if (!booking.phone || !String(booking.phone).trim()) {
      whatsappStatus = "Failed";
      whatsappLastError = "Customer phone number is missing on this booking.";
    } else {
      const waOutbox = await queueAndSendWhatsApp({
        booking,
        eventType,
        templateName,
        templateParams,
        idempotencyKey: `payreq-wa:${paymentRequest._id}:${suffix}`,
        forceIfPhonePresent: true,
      });
      whatsappStatus = waOutbox?.status || "Blocked";
      whatsappLastError = waOutbox?.lastError || waOutbox?.reason || "";
    }
  }

  paymentRequest.notificationSummary = {
    emailStatus,
    emailLastError,
    whatsappStatus,
    whatsappLastError,
    lastSentAt: new Date(),
  };
  await paymentRequest.save();

  return { emailStatus, emailLastError, whatsappStatus, whatsappLastError };
}

/**
 * Create a PaymentRequest (PaymentLink or DynamicQR) for an existing booking.
 */
async function createPaymentRequestForBooking({
  bookingId,
  requestType = "PaymentLink",
  requestedAmountRupees,
  expiryMinutes = 60,
  deliveryMethod = "both",
  previewMode = false,
  provider = "icici",
  actorEmail = "Admin",
  baseUrl = "",
  regeneratedFromRequestId = null,
  idempotencyKey = "",
}) {
  if (idempotencyKey) {
    const existing = await PaymentRequest.findOne({ idempotencyKey: String(idempotencyKey) });
    if (existing) return { duplicatePrevented: true, paymentRequest: existing };
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    const err = new Error("Booking not found");
    err.statusCode = 404;
    throw err;
  }
  if (booking.status === "Cancelled" || booking.bookingState === "Cancelled") {
    const err = new Error("Cannot create payment request for a cancelled booking.");
    err.statusCode = 400;
    throw err;
  }

  const financials = await computeBookingFinancials(booking);
  if (financials.outstandingPaise <= 0) {
    const err = new Error("Booking has no outstanding balance remaining.");
    err.statusCode = 400;
    throw err;
  }

  const amountRupees =
    requestedAmountRupees !== undefined && requestedAmountRupees !== null && requestedAmountRupees !== ""
      ? Number(requestedAmountRupees)
      : financials.outstandingRupees;
  const requestedAmountPaise = rupeesToPaise(amountRupees);

  if (!Number.isFinite(requestedAmountPaise) || requestedAmountPaise < 100) {
    const err = new Error("Payment request amount must be at least ₹1.");
    err.statusCode = 400;
    throw err;
  }
  if (requestedAmountPaise > financials.outstandingPaise) {
    const err = new Error(
      `Requested amount (₹${amountRupees}) exceeds outstanding balance (₹${financials.outstandingRupees}).`
    );
    err.statusCode = 400;
    throw err;
  }

  const normalizedType = requestType === "DynamicQR" ? "DynamicQR" : "PaymentLink";
  const effectiveProvider = previewMode ? "simulator" : provider;

  if (effectiveProvider === "icici" && !isIciciGatewayConfigured()) {
    // Throws structured PROVIDER_NOT_CONFIGURED (503) — never fabricates ICICI links/QR
    getGatewayAdapter("icici").assertConfigured(
      normalizedType === "DynamicQR" ? "createDynamicQR" : "createPaymentRequest"
    );
  }

  const adapter = getGatewayAdapter(effectiveProvider);
  const requestCode = formatPayReqCode();
  const rawToken = crypto.randomBytes(16).toString("hex");
  const minExpiryMinutes = effectiveProvider === "razorpay" ? 16 : 5;
  const expiresAt = new Date(Date.now() + Math.max(minExpiryMinutes, Number(expiryMinutes) || 60) * 60 * 1000);

  const gatewayRes =
    normalizedType === "DynamicQR"
      ? await adapter.createDynamicQR({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        requestCode,
        amountPaise: requestedAmountPaise,
        expiresAt,
        baseUrl,
        customer: { name: booking.name, email: booking.email, phone: booking.phone },
      })
      : await adapter.createPaymentRequest({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        requestCode,
        amountPaise: requestedAmountPaise,
        expiresAt,
        baseUrl,
        customer: { name: booking.name, email: booking.email, phone: booking.phone },
      });

  const paymentUrlWithToken = gatewayRes.paymentUrl
    ? `${gatewayRes.paymentUrl}${gatewayRes.paymentUrl.includes("?") ? "&" : "?"}token=${rawToken}`
    : "";

  const paymentRequest = await PaymentRequest.create({
    requestCode,
    bookingId: booking._id,
    bookingCode: booking.bookingCode || "",
    customerId: booking.customerId || null,
    customerSnapshot: {
      name: booking.name || "",
      email: booking.email || "",
      phone: booking.phone || "",
    },
    tripTitle: booking.trip?.title || "",
    provider: effectiveProvider,
    merchantAccountRef: process.env.ICICI_MERCHANT_ID || (previewMode ? "PREVIEW_MERCHANT" : ""),
    requestType: normalizedType,
    requestedAmountPaise,
    currency: "INR",
    requestStatus: "Pending",
    transactionStatus: "Pending",
    providerRequestId: gatewayRes.providerRequestId || "",
    providerOrderId: gatewayRes.providerOrderId || "",
    paymentUrl: paymentUrlWithToken,
    qrData: gatewayRes.qrData || "",
    publicAccessTokenHash: hashAccessToken(rawToken),
    isPreviewMode: Boolean(gatewayRes.isPreviewMode),
    expiresAt,
    deliveryMethod,
    regeneratedFromRequestId: regeneratedFromRequestId || null,
    idempotencyKey: idempotencyKey || undefined,
    createdBy: actorEmail,
    auditHistory: [
      {
        action: previewMode ? "Preview Payment Request Created" : "Payment Request Created",
        actor: actorEmail,
        note: `${normalizedType} for ${formatINRFromPaise(requestedAmountPaise)} (${effectiveProvider}).`,
      },
    ],
  });

  // Update booking financial tracking without holding seats indefinitely
  booking.paidAmount = financials.paidRupees;
  booking.outstandingAmount = financials.outstandingRupees;
  booking.bookingPaymentState = financials.bookingPaymentState;
  if (booking.status === "Pending" && !booking.seatHoldExpiresAt) {
    booking.seatHoldExpiresAt = expiresAt;
  }
  await booking.save();

  const notificationSummary = await dispatchPaymentRequestNotifications({
    booking,
    paymentRequest,
    kind: "request",
    deliveryMethod,
    outstandingPaise: financials.outstandingPaise,
  });

  return {
    duplicatePrevented: false,
    paymentRequest,
    booking,
    financials,
    notificationSummary,
  };
}

/**
 * Mark an expired PaymentRequest as Expired (never Failed transaction).
 */
async function markPaymentRequestExpired(paymentRequest, actor = "System", notify = true) {
  if (!paymentRequest || paymentRequest.requestStatus !== "Pending") {
    return paymentRequest;
  }

  if (paymentRequest.provider === "razorpay" && paymentRequest.providerRequestId && !paymentRequest.isPreviewMode) {
    await getGatewayAdapter("razorpay").cancelPaymentRequest({
      providerRequestId: paymentRequest.providerRequestId,
    });
  }

  paymentRequest.requestStatus = "Expired";
  paymentRequest.expiredAt = new Date();
  paymentRequest.auditHistory.push({
    action: "Payment Request Expired",
    actor,
    note: "Expired without marking transaction as Failed; transaction/notification history preserved.",
  });
  await paymentRequest.save();

  if (notify) {
    const booking = await Booking.findById(paymentRequest.bookingId);
    if (booking) {
      const financials = await computeBookingFinancials(booking);
      await dispatchPaymentRequestNotifications({
        booking,
        paymentRequest,
        kind: "expired",
        deliveryMethod: paymentRequest.deliveryMethod === "generate_only" ? "email" : paymentRequest.deliveryMethod,
        outstandingPaise: financials.outstandingPaise,
      });
    }
  }
  return paymentRequest;
}

/**
 * Process a verified payment callback / status update idempotently & atomically.
 * Never trusts frontend success flags — requires verified callback or server adapter check.
 */
async function processVerifiedPaymentCallback({
  provider = "icici",
  eventId,
  requestCode,
  providerRequestId,
  providerPaymentId,
  providerOrderId = "",
  bankUtr = "",
  amountPaise,
  status = "succeeded", // "succeeded" | "failed" | "processing"
  paymentMethod = "UPI",
  merchantAccountRef = "",
  settlementStatus = "",
  settlementReference = "",
  paidAt = null,
  rawPayload = {},
  verified = false,
}) {
  if (!verified) {
    const err = new Error("Unverified payment callback rejected.");
    err.statusCode = 401;
    throw err;
  }

  if (eventId) {
    const existingEvent = await PaymentEvent.findOne({ eventId: String(eventId) });
    if (existingEvent) {
      const existingReq = existingEvent.paymentRequestId
        ? await PaymentRequest.findById(existingEvent.paymentRequestId)
        : null;
      const existingBooking = existingEvent.bookingId
        ? await Booking.findById(existingEvent.bookingId)
        : null;
      return {
        duplicatePrevented: true,
        paymentEvent: existingEvent,
        paymentRequest: existingReq,
        booking: existingBooking,
      };
    }
  }

  const query = requestCode
    ? { requestCode }
    : providerRequestId
      ? { providerRequestId }
      : null;
  if (!query) {
    const err = new Error("Missing requestCode or providerRequestId in payment callback.");
    err.statusCode = 400;
    throw err;
  }

  const paymentRequest = await PaymentRequest.findOne(query);
  if (!paymentRequest) {
    const err = new Error("Matching PaymentRequest not found.");
    err.statusCode = 404;
    throw err;
  }

  const booking = await Booking.findById(paymentRequest.bookingId);
  if (!booking) {
    const err = new Error("Associated Booking not found.");
    err.statusCode = 404;
    throw err;
  }

  const effectiveAmountPaise = Number(amountPaise || paymentRequest.requestedAmountPaise);
  const env = process.env.NODE_ENV === "production" ? "live" : "test";
  const attemptTimestamp = paidAt ? new Date(paidAt) : new Date();
  const attemptRecord = {
    eventId: eventId || "",
    providerPaymentId: providerPaymentId || "",
    providerOrderId: providerOrderId || paymentRequest.providerOrderId || "",
    bankUtr: bankUtr || "",
    paymentMethod: paymentMethod || "",
    amountPaise: effectiveAmountPaise,
    status,
    verified: Boolean(verified),
    settlementStatus: settlementStatus || "",
    settlementReference: settlementReference || "",
    occurredAt: attemptTimestamp,
  };

  if (status === "failed") {
    paymentRequest.transactionStatus = "Failed";
    if (!Array.isArray(paymentRequest.paymentAttempts)) paymentRequest.paymentAttempts = [];
    paymentRequest.paymentAttempts.push(attemptRecord);
    paymentRequest.auditHistory.push({
      action: "Payment Transaction Failed",
      actor: provider,
      note: `Event ${eventId || "N/A"} failed (Ref: ${providerPaymentId || "N/A"})`,
    });
    await paymentRequest.save();

    const failedEvent = await PaymentEvent.create({
      eventId: eventId || `EVT_FAIL_${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
      environment: env,
      isSimulated: provider === "simulator",
      bookingId: booking._id,
      bookingCode: booking.bookingCode || "",
      paymentRequestId: paymentRequest._id,
      provider,
      merchantAccountRef: merchantAccountRef || paymentRequest.merchantAccountRef || "",
      providerRequestId: paymentRequest.providerRequestId || "",
      providerOrderId: providerOrderId || paymentRequest.providerOrderId || "",
      providerPaymentId: providerPaymentId || "",
      bankUtr: bankUtr || "",
      paymentType: "Balance",
      paymentMethod,
      amountPaise: effectiveAmountPaise,
      currency: "INR",
      status: "failed",
      verified: true,
      rawPayload,
    });
    return { duplicatePrevented: false, paymentEvent: failedEvent, paymentRequest, booking };
  }

  if (status === "processing") {
    paymentRequest.transactionStatus = "Processing";
    if (!Array.isArray(paymentRequest.paymentAttempts)) paymentRequest.paymentAttempts = [];
    paymentRequest.paymentAttempts.push(attemptRecord);
    paymentRequest.auditHistory.push({
      action: "Payment Processing",
      actor: provider,
      note: `Awaiting final settlement confirmation (${eventId || "N/A"}).`,
    });
    await paymentRequest.save();
    return { duplicatePrevented: false, paymentEvent: null, paymentRequest, booking };
  }

  // Atomic lock on PaymentRequest so two simultaneous callbacks cannot double-credit
  const lockedReq = await PaymentRequest.findOneAndUpdate(
    { _id: paymentRequest._id, transactionStatus: { $ne: "Succeeded" } },
    {
      $set: {
        transactionStatus: "Succeeded",
        providerPaymentId: providerPaymentId || "",
        providerOrderId: providerOrderId || paymentRequest.providerOrderId || "",
        bankUtr: bankUtr || "",
        paymentMethod: paymentMethod || "",
        receivedAmountPaise: effectiveAmountPaise,
        paidAt: attemptTimestamp,
        gatewayVerified: true,
        settlementStatus: settlementStatus || "",
        settlementReference: settlementReference || "",
      },
      $push: {
        paymentAttempts: attemptRecord,
        auditHistory: {
          action: "Payment Verified & Captured",
          actor: provider,
          note: `Captured ${formatINRFromPaise(effectiveAmountPaise)} (Ref: ${providerPaymentId || eventId}${bankUtr ? `, UTR: ${bankUtr}` : ""})`,
        },
      },
    },
    { new: true }
  );

  if (!lockedReq) {
    return { duplicatePrevented: true, paymentEvent: null, paymentRequest, booking };
  }

  const financialsBefore = await computeBookingFinancials(booking);
  const paymentType =
    financialsBefore.paidPaise === 0 && effectiveAmountPaise >= financialsBefore.totalPaise
      ? "Full"
      : financialsBefore.paidPaise === 0
        ? "Advance"
        : "Balance";

  const paymentEvent = await PaymentEvent.create({
    eventId: eventId || `EVT_PAY_${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
    environment: env,
    isSimulated: provider === "simulator",
    bookingId: booking._id,
    bookingCode: booking.bookingCode || "",
    paymentRequestId: lockedReq._id,
    provider,
    merchantAccountRef: merchantAccountRef || lockedReq.merchantAccountRef || "",
    providerRequestId: lockedReq.providerRequestId || "",
    providerOrderId: providerOrderId || lockedReq.providerOrderId || "",
    providerPaymentId: providerPaymentId || "",
    bankUtr: bankUtr || "",
    settlementStatus: settlementStatus || "",
    settlementReference: settlementReference || "",
    paymentType,
    paymentMethod,
    amountPaise: effectiveAmountPaise,
    currency: "INR",
    status: "succeeded",
    verified: true,
    occurredAt: attemptTimestamp,
    refundEligibility: {
      supportsFullRefund: provider === "simulator",
      supportsPartialRefund: provider === "simulator",
      supportsOriginalSourceRefund: provider === "simulator",
      sourcePaymentType: lockedReq.requestType,
    },
    rawPayload,
  });

  const financialsAfter = await computeBookingFinancials(booking);
  booking.paidAmount = financialsAfter.paidRupees;
  booking.outstandingAmount = financialsAfter.outstandingRupees;
  booking.bookingPaymentState = financialsAfter.bookingPaymentState;
  booking.paymentReference = providerPaymentId || booking.paymentReference || "";
  booking.paymentId = providerPaymentId || booking.paymentId || "";

  let inventoryConflict = false;
  if (financialsAfter.bookingPaymentState === "Fully Paid") {
    // Only confirm booking if seats are already reserved OR atomic slot reservation succeeds
    if (booking.status !== "Confirmed") {
      const pax = Number(booking.travellers) || 1;
      const reservedSlot = await TripSlot.findOneAndUpdate(
        {
          _id: booking.slotId,
          isClosed: false,
          $expr: {
            $gte: [{ $subtract: ["$totalSlots", "$bookedSlots"] }, pax],
          },
        },
        { $inc: { bookedSlots: pax } },
        { new: true }
      );

      if (!reservedSlot) {
        inventoryConflict = true;
        lockedReq.transactionStatus = "Reconciliation Required";
        lockedReq.auditHistory.push({
          action: "Inventory Conflict on Late Payment",
          actor: "System",
          note: "Payment captured but slot has insufficient seats or is closed. Flagged for Admin resolution without overselling.",
        });
        await lockedReq.save();

        booking.refundState = "Pending Admin Approval";
        await booking.save();

        await sendStaffAlertEmail({
          eventType: "Payment Reconciliation Required (Slot Full)",
          booking,
          summaryText: `Payment ${providerPaymentId || eventId} (${formatINRFromPaise(effectiveAmountPaise)}) captured, but departure slot is full/closed. Manual Admin resolution required.`,
          idempotencyKeyPrefix: `payreq-inv-conflict:${lockedReq._id}`,
        });

        return {
          duplicatePrevented: false,
          inventoryConflict: true,
          paymentEvent,
          paymentRequest: lockedReq,
          booking,
          financials: financialsAfter,
        };
      }
    }

    booking.paymentStatus = "Paid";
    booking.status = "Confirmed";
    booking.bookingState = "Confirmed";
    await booking.save();

    await issueInvoiceAndNotifyForBooking({
      booking,
      paymentEvent,
      origin: process.env.PUBLIC_WEBSITE_URL || "",
    });
  } else {
    await booking.save();
  }

  return {
    duplicatePrevented: false,
    inventoryConflict,
    paymentEvent,
    paymentRequest: lockedReq,
    booking,
    financials: financialsAfter,
  };
}

/**
 * Allocates an approved refund across the exact original verified PaymentEvents
 * (supporting multiple partial payments and original-source linkage).
 */
async function allocateRefundAcrossOriginalPayments({ bookingId, refundAmountPaise }) {
  if (!bookingId || Number(refundAmountPaise || 0) <= 0) return [];
  let captured = [];
  try {
    captured = await PaymentEvent.find({
      bookingId,
      status: "succeeded",
      verified: true,
      paymentType: { $in: ["Full", "Advance", "Balance"] },
    })
      .sort({ occurredAt: 1, createdAt: 1 })
      .lean();
  } catch {
    return [];
  }

  let remaining = Number(refundAmountPaise);
  const allocations = [];
  for (const ev of captured) {
    if (remaining <= 0) break;
    const available = Math.max(0, Number(ev.amountPaise || 0) - Number(ev.refundedAmountPaise || 0));
    if (available <= 0) continue;
    const take = Math.min(available, remaining);
    allocations.push({
      paymentEventId: ev._id,
      provider: ev.provider,
      merchantAccountRef: ev.merchantAccountRef || "",
      providerPaymentId: ev.providerPaymentId || "",
      bankUtr: ev.bankUtr || "",
      providerRequestId: ev.providerRequestId || "",
      providerOrderId: ev.providerOrderId || "",
      paymentMethod: ev.paymentMethod || "",
      sourcePaymentType: ev.refundEligibility?.sourcePaymentType || ev.paymentType,
      allocatedPaise: take,
      fullTransactionRefund: take >= available,
    });
    remaining -= take;
  }
  return allocations;
}

module.exports = {
  computeBookingFinancials,
  createPaymentRequestForBooking,
  dispatchPaymentRequestNotifications,
  markPaymentRequestExpired,
  processVerifiedPaymentCallback,
  allocateRefundAcrossOriginalPayments,
  hashAccessToken,
  formatINRFromPaise,
  formatISTDateTime,
};
