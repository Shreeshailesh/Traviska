const mongoose = require("mongoose");

const paymentRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    bookingCode: {
      type: String,
      default: "",
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    customerSnapshot: {
      name: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
    },
    tripTitle: {
      type: String,
      default: "",
    },
    provider: {
      type: String,
      enum: ["razorpay", "icici", "simulator", "manual"],
      default: "razorpay",
      index: true,
    },
    merchantAccountRef: {
      type: String,
      default: "",
    },
    requestType: {
      type: String,
      enum: ["PaymentLink", "DynamicQR"],
      required: true,
    },
    requestedAmountPaise: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      default: "INR",
    },
    // Separate request lifecycle vs actual transaction lifecycle
    requestStatus: {
      type: String,
      enum: ["Pending", "Expired", "Cancelled"],
      default: "Pending",
      index: true,
    },
    transactionStatus: {
      type: String,
      enum: ["Pending", "Processing", "Succeeded", "Failed", "Reconciliation Required"],
      default: "Pending",
      index: true,
    },
    providerRequestId: {
      type: String,
      default: "",
      index: true,
    },
    providerOrderId: {
      type: String,
      default: "",
      index: true,
    },
    providerPaymentId: {
      type: String,
      default: "",
      index: true,
    },
    bankUtr: {
      type: String,
      default: "",
      index: true,
    },
    paymentMethod: {
      type: String,
      default: "",
    },
    receivedAmountPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    gatewayVerified: {
      type: Boolean,
      default: false,
    },
    settlementStatus: {
      type: String,
      default: "",
    },
    settlementReference: {
      type: String,
      default: "",
    },
    paymentAttempts: [
      {
        eventId: { type: String, default: "" },
        providerPaymentId: { type: String, default: "" },
        providerOrderId: { type: String, default: "" },
        bankUtr: { type: String, default: "" },
        paymentMethod: { type: String, default: "" },
        amountPaise: { type: Number, default: 0 },
        status: { type: String, default: "pending" },
        verified: { type: Boolean, default: false },
        settlementStatus: { type: String, default: "" },
        settlementReference: { type: String, default: "" },
        occurredAt: { type: Date, default: Date.now },
      },
    ],
    paymentUrl: {
      type: String,
      default: "",
    },
    qrData: {
      type: String,
      default: "",
    },
    publicAccessTokenHash: {
      type: String,
      default: "",
    },
    isPreviewMode: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    expiredAt: {
      type: Date,
      default: null,
    },
    deliveryMethod: {
      type: String,
      enum: ["whatsapp", "email", "both", "generate_only"],
      default: "both",
    },
    notificationSummary: {
      emailStatus: { type: String, default: "Not Sent" },
      emailLastError: { type: String, default: "" },
      whatsappStatus: { type: String, default: "Not Sent" },
      whatsappLastError: { type: String, default: "" },
      lastSentAt: { type: Date, default: null },
    },
    regeneratedFromRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PaymentRequest",
      default: null,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    createdBy: {
      type: String,
      default: "",
    },
    auditHistory: [
      {
        action: { type: String, required: true },
        actor: { type: String, default: "System" },
        note: { type: String, default: "" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

paymentRequestSchema.index({ bookingId: 1, createdAt: -1 });
paymentRequestSchema.index({ requestStatus: 1, expiresAt: 1 });

module.exports = mongoose.model("PaymentRequest", paymentRequestSchema);
