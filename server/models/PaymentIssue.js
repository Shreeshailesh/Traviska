const mongoose = require("mongoose");

const paymentIssueSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    paymentId: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["NeedsReview", "Captured", "Completed", "Cancelled", "Timeout", "Failed", "Refunded", "Resolved"],
      default: "NeedsReview",
    },
    category: {
      type: String,
      enum: ["Captured", "Completed", "Cancelled", "Timeout", "Failed", "Refunded"],
      default: "Failed",
    },
    isSeen: {
      type: Boolean,
      default: false,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PaymentIssue", paymentIssueSchema);