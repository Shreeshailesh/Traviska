const crypto = require("crypto");

/**
 * Provider-Independent Payment Gateway Adapter Interface
 *
 * Supports:
 * - "icici": ICICI Bank merchant adapter placeholder (strictly disabled until
 *   verified ICICI merchant API documentation & credentials are provided).
 * - "simulator": Development-only local preview/test adapter (strictly blocked
 *   in production).
 */

class BasePaymentGatewayAdapter {
  constructor(providerName) {
    this.providerName = providerName;
  }

  isConfigured() {
    return false;
  }

  async createPaymentOrder(_params) {
    throw new Error(`${this.providerName}: createPaymentOrder() not implemented`);
  }

  async verifyPayment(_params) {
    throw new Error(`${this.providerName}: verifyPayment() not implemented`);
  }

  async createPaymentRequest(_params) {
    throw new Error(`${this.providerName}: createPaymentRequest() not implemented`);
  }

  async createDynamicQR(_params) {
    throw new Error(`${this.providerName}: createDynamicQR() not implemented`);
  }

  async getPaymentStatus(_params) {
    throw new Error(`${this.providerName}: getPaymentStatus() not implemented`);
  }

  async expirePaymentRequest(_params) {
    throw new Error(`${this.providerName}: expirePaymentRequest() not implemented`);
  }

  async reconcilePayment(_params) {
    throw new Error(`${this.providerName}: reconcilePayment() not implemented`);
  }

  async initiateRefund(_params) {
    throw new Error(`${this.providerName}: initiateRefund() not implemented`);
  }

  async getRefundStatus(_params) {
    throw new Error(`${this.providerName}: getRefundStatus() not implemented`);
  }

  async verifyWebhookSignature(_req) {
    throw new Error(`${this.providerName}: verifyWebhookSignature() not implemented`);
  }

  async verifyWebhook(req) {
    return this.verifyWebhookSignature(req);
  }

  getPaymentReference(normalizedEvent) {
    return (
      normalizedEvent?.providerPaymentId ||
      normalizedEvent?.providerOrderId ||
      normalizedEvent?.eventId ||
      ""
    );
  }

  async processRefundEvent(params) {
    return this.initiateRefund(params);
  }

  async cancelPaymentRequest() {
    return { cancelled: false };
  }
}

/**
 * ICICI Bank Gateway Adapter Placeholder
 *
 * IMPORTANT: Intentionally unconfigured. No ICICI endpoints, request payloads,
 * signature algorithms, or webhook schemas are invented here.
 * Remains strictly disabled until verified ICICI merchant API docs & credentials
 * are provided and ICICI_ENABLED=true is explicitly activated.
 */
class IciciGatewayAdapter extends BasePaymentGatewayAdapter {
  constructor() {
    super("icici");
  }

  getMissingConfig() {
    const required = [
      "ICICI_ENABLED",
      "ICICI_MERCHANT_ID",
      "ICICI_API_KEY",
      "ICICI_WEBHOOK_SECRET",
      "ICICI_API_BASE_URL",
    ];
    const missing = required.filter((k) => {
      const val = String(process.env[k] || "").trim();
      if (k === "ICICI_ENABLED") return val !== "true";
      return !val;
    });
    return missing;
  }

  isConfigured() {
    return this.getMissingConfig().length === 0;
  }

  assertConfigured(operation) {
    const missing = this.getMissingConfig();
    const err = new Error(
      `ICICI Bank gateway is not connected yet (${operation} disabled). Missing configuration: ${missing.join(", ") || "verified ICICI API spec"}.`
    );
    err.code = "PROVIDER_NOT_CONFIGURED";
    err.statusCode = 503;
    err.missingConfig = missing;
    throw err;
  }

  async createPaymentRequest() {
    this.assertConfigured("createPaymentRequest");
  }

  async createDynamicQR() {
    this.assertConfigured("createDynamicQR");
  }

  async getPaymentStatus() {
    this.assertConfigured("getPaymentStatus");
  }

  async expirePaymentRequest() {
    this.assertConfigured("expirePaymentRequest");
  }

  async reconcilePayment() {
    this.assertConfigured("reconcilePayment");
  }

  async initiateRefund() {
    this.assertConfigured("initiateRefund");
  }

  async getRefundStatus() {
    this.assertConfigured("getRefundStatus");
  }

  async verifyWebhookSignature() {
    this.assertConfigured("verifyWebhookSignature");
  }
}

/**
 * Development-only Localhost Simulator Adapter.
 * Strictly blocked in production environments.
 */
class LocalTestSimulatorAdapter extends BasePaymentGatewayAdapter {
  constructor() {
    super("simulator");
  }

  isConfigured() {
    return process.env.NODE_ENV !== "production";
  }

  assertTestEnvironment() {
    if (process.env.NODE_ENV === "production") {
      const err = new Error("Payment simulator is strictly disabled in production.");
      err.statusCode = 403;
      throw err;
    }
  }

  async createPaymentOrder({ bookingId, amountPaise, currency = "INR" }) {
    this.assertTestEnvironment();
    const orderId = `SIM_ORD_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    return {
      provider: "simulator",
      providerOrderId: orderId,
      bookingId: String(bookingId || ""),
      amountPaise,
      currency,
      status: "created",
    };
  }

  async createPaymentRequest({ bookingId, requestCode, amountPaise, expiresAt, baseUrl = "" }) {
    this.assertTestEnvironment();
    const reqId = `SIM_LINK_${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const origin = (baseUrl || "http://localhost:5173").replace(/\/+$/, "");
    return {
      provider: "simulator",
      isPreviewMode: true,
      providerRequestId: reqId,
      providerOrderId: `SIM_ORD_${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      paymentUrl: `${origin}/pay/${requestCode}`,
      qrData: "",
      expiresAt,
      status: "Pending",
    };
  }

  async createDynamicQR({ bookingId, requestCode, amountPaise, expiresAt, baseUrl = "" }) {
    this.assertTestEnvironment();
    const reqId = `SIM_QR_${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const origin = (baseUrl || "http://localhost:5173").replace(/\/+$/, "");
    const amountRupees = (Number(amountPaise || 0) / 100).toFixed(2);
    return {
      provider: "simulator",
      isPreviewMode: true,
      providerRequestId: reqId,
      providerOrderId: `SIM_ORD_${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      paymentUrl: `${origin}/pay/${requestCode}`,
      qrData: `upi://pay?pa=preview-disabled@icici&pn=Traviska%20Preview&tr=${requestCode}&am=${amountRupees}&cu=INR`,
      expiresAt,
      status: "Pending",
    };
  }

  async verifyPayment({ bookingId, amountPaise, paymentType = "Full", simulateOutcome = "succeeded" }) {
    this.assertTestEnvironment();
    const suffix = crypto.randomBytes(5).toString("hex").toUpperCase();
    const isSuccess = simulateOutcome === "succeeded";
    return {
      eventId: `SIM_EVT_${suffix}`,
      provider: "simulator",
      providerOrderId: `SIM_ORD_${suffix}`,
      providerPaymentId: `SIM_PAY_${suffix}`,
      providerRefundId: "",
      bookingId: String(bookingId || ""),
      paymentType,
      paymentMethod: "Online Payment (Test)",
      amountPaise,
      currency: "INR",
      status: isSuccess ? "succeeded" : "failed",
      verified: isSuccess,
      occurredAt: new Date(),
      rawPayload: { simulated: true, simulateOutcome },
    };
  }

  async getPaymentStatus({ providerRequestId }) {
    this.assertTestEnvironment();
    return {
      provider: "simulator",
      providerRequestId: providerRequestId || "",
      transactionStatus: "Pending",
      verified: false,
    };
  }

  async expirePaymentRequest({ providerRequestId }) {
    this.assertTestEnvironment();
    return {
      provider: "simulator",
      providerRequestId: providerRequestId || "",
      requestStatus: "Expired",
    };
  }

  async reconcilePayment({ providerRequestId }) {
    this.assertTestEnvironment();
    return {
      provider: "simulator",
      providerRequestId: providerRequestId || "",
      transactionStatus: "Pending",
      reconciledAt: new Date(),
    };
  }

  async initiateRefund({ bookingId, amountPaise, fullRefund = false }) {
    this.assertTestEnvironment();
    const suffix = crypto.randomBytes(5).toString("hex").toUpperCase();
    return {
      eventId: `SIM_REF_EVT_${suffix}`,
      provider: "simulator",
      providerOrderId: "",
      providerPaymentId: "",
      providerRefundId: `SIM_REF_${suffix}`,
      bookingId: String(bookingId || ""),
      paymentType: "Refund",
      paymentMethod: "Refund (Test)",
      amountPaise,
      currency: "INR",
      status: fullRefund ? "refunded" : "partially_refunded",
      verified: true,
      occurredAt: new Date(),
      rawPayload: { simulated: true, fullRefund },
    };
  }

  async getRefundStatus({ providerRefundId }) {
    this.assertTestEnvironment();
    return {
      provider: "simulator",
      providerRefundId: providerRefundId || "",
      status: "refunded",
    };
  }

  async verifyWebhookSignature(req) {
    this.assertTestEnvironment();
    const secret = process.env.SIMULATOR_WEBHOOK_SECRET || "local-dev-simulator-secret";
    const sig = String(req?.headers?.["x-simulator-signature"] || "");
    const raw = typeof req?.rawBody === "string" ? req.rawBody : JSON.stringify(req?.body || {});
    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      const err = new Error("Invalid simulator webhook signature.");
      err.statusCode = 401;
      throw err;
    }
    return { verified: true, payload: req.body || {} };
  }
}

function isIciciGatewayConfigured() {
  return new IciciGatewayAdapter().isConfigured();
}

class RazorpayGatewayAdapter extends BasePaymentGatewayAdapter {
  constructor() {
    super("razorpay");
  }

  getMissingConfig() {
    const missing = [];
    if (!String(process.env.RAZORPAY_KEY_ID || "").trim()) missing.push("RAZORPAY_KEY_ID");
    if (!String(process.env.RAZORPAY_KEY_SECRET || "").trim()) missing.push("RAZORPAY_KEY_SECRET");
    return missing;
  }

  isConfigured() {
    return this.getMissingConfig().length === 0;
  }

  assertConfigured(operation) {
    const missing = this.getMissingConfig();
    if (missing.length > 0) {
      const err = new Error(
        `Razorpay gateway is not configured (${operation} disabled). Missing: ${missing.join(", ")}.`
      );
      err.code = "PROVIDER_NOT_CONFIGURED";
      err.statusCode = 503;
      err.missingConfig = missing;
      throw err;
    }
  }

  getClient() {
    this.assertConfigured("razorpay");
    const Razorpay = require("razorpay");
    return new Razorpay({
      key_id: String(process.env.RAZORPAY_KEY_ID).trim(),
      key_secret: String(process.env.RAZORPAY_KEY_SECRET).trim(),
    });
  }

  async createPaymentOrder({ amountPaise, currency = "INR", receipt, notes = {} }) {
    const client = this.getClient();
    return client.orders.create({
      amount: Number(amountPaise),
      currency,
      receipt: receipt || `tvk_${Date.now()}`,
      notes,
    });
  }

  async verifyPayment({ orderId, paymentId, signature }) {
    this.assertConfigured("verifyPayment");
    const expected = crypto
      .createHmac("sha256", String(process.env.RAZORPAY_KEY_SECRET).trim())
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const expectedBuf = Buffer.from(expected, "hex");
    const receivedBuf = Buffer.from(String(signature || ""), "hex");
    if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
      const err = new Error("Razorpay signature verification failed.");
      err.statusCode = 400;
      throw err;
    }
    return { verified: true, orderId, paymentId };
  }

  async createPaymentRequest({ bookingId, bookingCode, requestCode, amountPaise, expiresAt, baseUrl, customer }) {
    const client = this.getClient();
    const nowSec = Math.floor(Date.now() / 1000);
    const minExpireBySec = nowSec + 960; // Razorpay requires >= 15 min (900s); +960s adds 1-min safety buffer
    const maxExpireBySec = nowSec + 365 * 24 * 60 * 60;
    const requestedExpireBySec = Math.floor(new Date(expiresAt || Date.now() + 3600000).getTime() / 1000);
    const expireBySec = Math.min(maxExpireBySec, Math.max(minExpireBySec, requestedExpireBySec));
    const digitsPhone = String(customer?.phone || "").replace(/\D/g, "");
    const e164Phone = digitsPhone.length === 10 ? `+91${digitsPhone}` : digitsPhone.length > 10 ? `+${digitsPhone}` : undefined;

    const payload = {
      amount: Number(amountPaise),
      currency: "INR",
      accept_partial: false,
      expire_by: expireBySec,
      reference_id: String(requestCode || `TVK_${Date.now()}`),
      description: `Traviska Booking ${bookingCode || bookingId || ""}`.trim(),
      customer: {
        name: customer?.name || "Traveller",
        ...(customer?.email ? { email: String(customer.email).trim() } : {}),
        ...(e164Phone ? { contact: e164Phone } : {}),
      },
      notify: { sms: false, email: false },
      ...(baseUrl ? { callback_url: `${String(baseUrl).replace(/\/+$/, "")}/payment-request/${requestCode}`, callback_method: "get" } : {}),
      notes: {
        bookingId: String(bookingId || ""),
        bookingCode: String(bookingCode || ""),
        requestCode: String(requestCode || ""),
      },
    };

    try {
      const pl = await client.paymentLink.create(payload);
      return {
        providerRequestId: pl.id || "",
        providerOrderId: "",
        paymentUrl: pl.short_url || "",
        qrData: pl.short_url || "",
        isPreviewMode: false,
      };
    } catch (err) {
      const msg = err?.error?.description || err?.message || "Razorpay payment link creation failed";
      const wrapped = new Error(msg);
      wrapped.statusCode = err?.statusCode || 400;
      throw wrapped;
    }
  }

  async createDynamicQR(params) {
    return this.createPaymentRequest(params);
  }

  async cancelPaymentRequest({ providerRequestId }) {
    if (!providerRequestId) return { cancelled: false };
    const client = this.getClient();
    try {
      const pl = await client.paymentLink.cancel(providerRequestId);
      return { cancelled: true, status: pl?.status || "cancelled" };
    } catch (err) {
      const desc = String(err?.error?.description || err?.message || "");
      // If already expired or cancelled on Razorpay, allow local expiry to proceed
      if (/already\s+(expired|cancelled)/i.test(desc)) {
        return { cancelled: true, status: "already_expired_or_cancelled" };
      }
      const wrapped = new Error(desc || "Failed to cancel Razorpay payment link");
      wrapped.statusCode = err?.statusCode || 400;
      throw wrapped;
    }
  }

  async reconcilePayment({ providerRequestId }) {
    const client = this.getClient();
    if (!providerRequestId) {
      return { status: "Pending", amountPaidPaise: 0 };
    }
    const pl = await client.paymentLink.fetch(providerRequestId);
    return {
      status:
        pl.status === "paid"
          ? "Succeeded"
          : pl.status === "expired" || pl.status === "cancelled"
            ? "Expired"
            : "Pending",
      amountPaidPaise: Number(pl.amount_paid || 0),
      raw: pl,
    };
  }

  async initiateRefund({ bookingId, amountPaise, allocations }) {
    const client = this.getClient();
    const validAllocations = Array.isArray(allocations)
      ? allocations.filter((a) => String(a?.providerPaymentId || "").trim().startsWith("pay_") && Number(a?.amountPaise || 0) > 0)
      : [];

    if (validAllocations.length > 0) {
      const refunds = [];
      let totalRefundedPaise = 0;
      for (const alloc of validAllocations) {
        const pid = String(alloc.providerPaymentId).trim();
        const partPaise = Number(alloc.amountPaise);
        try {
          const rf = await client.payments.refund(pid, {
            amount: partPaise,
            speed: "normal",
            notes: { bookingId: String(bookingId || "") },
          });
          refunds.push(rf);
          totalRefundedPaise += Number(rf.amount || partPaise);
        } catch (err) {
          const msg = err?.error?.description || err?.message || "Razorpay refund failed";
          const wrapped = new Error(msg);
          wrapped.statusCode = err?.statusCode || 400;
          throw wrapped;
        }
      }
      const primary = refunds[0] || {};
      return {
        eventId: primary.id || "",
        provider: "razorpay",
        eventType: "RefundInitiated",
        status: "Initiated",
        amountPaise: totalRefundedPaise || Number(amountPaise),
        providerPaymentId: String(validAllocations[0].providerPaymentId).trim(),
        providerRefundId: refunds.map((r) => r.id).filter(Boolean).join(", "),
        rawPayload: refunds.length === 1 ? primary : refunds,
      };
    }

    let paymentId = String(allocations?.[0]?.providerPaymentId || "").trim();

    if (!paymentId && bookingId) {
      const PaymentEvent = require("../models/PaymentEvent");
      const PaymentRequest = require("../models/PaymentRequest");
      const Booking = require("../models/Booking");
      const evt = await PaymentEvent.findOne({
        bookingId,
        status: { $in: ["succeeded", "Succeeded"] },
        providerPaymentId: { $regex: /^pay_/ },
      }).sort({ createdAt: -1 });
      if (evt?.providerPaymentId) {
        paymentId = evt.providerPaymentId;
      } else {
        const pr = await PaymentRequest.findOne({
          bookingId,
          transactionStatus: "Succeeded",
          providerPaymentId: { $regex: /^pay_/ },
        }).sort({ createdAt: -1 });
        if (pr?.providerPaymentId) {
          paymentId = pr.providerPaymentId;
        } else {
          const bk = await Booking.findById(bookingId).select("paymentId");
          if (bk?.paymentId && String(bk.paymentId).startsWith("pay_")) {
            paymentId = String(bk.paymentId);
          }
        }
      }
    }

    if (!paymentId || !paymentId.startsWith("pay_")) {
      const err = new Error(
        "No live Razorpay payment ID (pay_...) found for this booking to initiate an automatic gateway refund."
      );
      err.statusCode = 400;
      throw err;
    }

    try {
      const refund = await client.payments.refund(paymentId, {
        amount: Number(amountPaise),
        speed: "normal",
        notes: { bookingId: String(bookingId || "") },
      });

      return {
        eventId: refund.id,
        provider: "razorpay",
        eventType: "RefundInitiated",
        status: "Initiated",
        amountPaise: Number(refund.amount || amountPaise),
        providerPaymentId: paymentId,
        providerRefundId: refund.id,
        rawPayload: refund,
      };
    } catch (err) {
      const msg = err?.error?.description || err?.message || "Razorpay refund failed";
      const wrapped = new Error(msg);
      wrapped.statusCode = err?.statusCode || 400;
      throw wrapped;
    }
  }

  async verifyWebhookSignature(req) {
    const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
    if (!secret) {
      const err = new Error("RAZORPAY_WEBHOOK_SECRET is not configured.");
      err.statusCode = 503;
      throw err;
    }
    const sig = String(req.headers["x-razorpay-signature"] || "").trim();
    const raw = req.rawBody
      ? Buffer.isBuffer(req.rawBody)
        ? req.rawBody
        : Buffer.from(String(req.rawBody))
      : Buffer.from(JSON.stringify(req.body || {}));
    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const expectedBuf = Buffer.from(expected, "hex");
    const sigBuf = Buffer.from(sig, "hex");
    if (!sig || expectedBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expectedBuf, sigBuf)) {
      const err = new Error("Invalid Razorpay webhook signature.");
      err.statusCode = 401;
      throw err;
    }
    return { verified: true, payload: req.body || {} };
  }
}

function isRazorpayGatewayConfigured() {
  return new RazorpayGatewayAdapter().isConfigured();
}

function getGatewayAdapter(provider = (process.env.PAYMENT_GATEWAY_PROVIDER || "razorpay").trim() || "icici") {
  if (provider === "razorpay") {
    return new RazorpayGatewayAdapter();
  }
  if (provider === "icici") {
    return new IciciGatewayAdapter();
  }
  if (provider === "simulator") {
    if (process.env.NODE_ENV === "production") {
      const err = new Error("Payment simulator is strictly disabled in production.");
      err.statusCode = 403;
      throw err;
    }
    return new LocalTestSimulatorAdapter();
  }
  throw new Error(
    `Payment gateway provider "${provider}" is not activated yet. Configure and register an approved adapter first.`
  );
}

module.exports = {
  BasePaymentGatewayAdapter,
  IciciGatewayAdapter,
  RazorpayGatewayAdapter,
  LocalTestSimulatorAdapter,
  isIciciGatewayConfigured,
  isRazorpayGatewayConfigured,
  getGatewayAdapter,
};
