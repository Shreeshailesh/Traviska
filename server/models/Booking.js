const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
    customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  name: String,
  email: String,
  phone: String,
  trip: {
  title: String,
  location: String,
  duration: String,
  price: String,
  image: String,
  description: String,
},

slotId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "TripSlot",
  required: true,
},

  date: String,
  pickupLocation: String,
  pickupLocationId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  pickupDetails: {
    name: { type: String, default: "" },
    address: { type: String, default: "" },
    landmark: { type: String, default: "" },
    pickupTime: { type: String, default: "" },
    googleMapsUrl: { type: String, default: "" },
  },
  bookingCode: String,
  travellers: Number,
  travellerDetails: [
    {
      name: String,
      phone: String,
      gender: String,
      age: String,
    },
  ],
  requests: String,
  total: Number,
  originalTotal: {
    type: Number,
    default: null,
  },
  couponCode: {
    type: String,
    trim: true,
    uppercase: true,
    default: null,
  },
  couponId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Coupon",
    default: null,
  },
  discountAmount: {
    type: Number,
    default: 0,
  },
  paymentId: String,

   bookingSource: {
  type: String,
  enum: ["Online", "Admin", "Sales", "Manual"],
  default: "Online",
},

isPrivateTrip: {
  type: Boolean,
  default: false,
},

enquiryId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Enquiry",
  default: null,
},

salesRepId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  default: null,
},

paymentMethod: {
  type: String,
  enum: ["Razorpay", "UPI", "Bank Transfer", "Cash", "ICICI Payment Link", "ICICI Dynamic QR"],
  default: "Razorpay",
},

paymentReference: {
  type: String,
  trim: true,
},

paymentReferenceKey: {
  type: String,
  unique: true,
  sparse: true,
},

 orderId: {
  type: String,
  unique: true,
  sparse: true,
},

  checkoutRequestId: {
    type: String,
    unique: true,
    sparse: true,
  },

  paymentStatus: {
  type: String,
  enum: ["Pending", "Paid", "Failed"],
  default: "Pending",
},

  paidAmount: {
    type: Number,
    default: 0,
  },

  outstandingAmount: {
    type: Number,
    default: null,
  },

  bookingPaymentState: {
    type: String,
    enum: ["Unpaid", "Partially Paid", "Fully Paid", "Refunded", "Partially Refunded"],
    default: "Unpaid",
  },

  paymentPlan: {
    type: String,
    enum: ["Full", "Partial"],
    default: "Full",
  },

  captainCollection: {
    collected: { type: Boolean, default: false },
    collectedByCaptainId: { type: mongoose.Schema.Types.ObjectId, ref: "Captain", default: null },
    collectedByCaptainName: { type: String, default: "" },
    collectedAmount: { type: Number, default: 0 },
    collectionMode: { type: String, enum: ["Cash", "Captain UPI", "Admin Cash", "Admin UPI", ""], default: "" },
    note: { type: String, default: "" },
    collectedAt: { type: Date, default: null },
    remittedToCompany: { type: Boolean, default: false },
    remittedAt: { type: Date, default: null },
    remittedReference: { type: String, default: "" },
    remittedByAdmin: { type: String, default: "" },
  },

  seatHoldExpiresAt: {
    type: Date,
    default: null,
  },
 
  status: {
    type: String,
    enum: ["Pending", "Confirmed", "Cancelled"],
    default: "Pending",
  },

  isRescheduled: {
    type: Boolean,
    default: false,
  },

  rescheduledAt: {
    type: Date,
  },

  rescheduledFrom: {
    type: String,
  },

  rescheduleReason: {
    type: String,
  },

  rescheduleHistory: [
    {
      previousSlotId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TripSlot",
      },
      previousDate: String,
      newSlotId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TripSlot",
      },
      newDate: String,
      reason: String,
      rescheduledAt: {
        type: Date,
        default: Date.now,
      },
      rescheduledBy: String,
    },
  ],

  cancelledAt: {
    type: Date,
  },

  cancelledBy: {
    type: String,
    default: "",
  },

  cancellationReason: {
    type: String,
  },

  cancellationNotes: {
    type: String,
  },

  refundStatus: {
    type: String,
    enum: ["None", "Pending", "Processed", "Rejected"],
    default: "None",
  },

  refundAmount: {
    type: Number,
    default: 0,
  },

  policyVersion: {
    type: String,
    default: "2026-11-v1",
  },

  termsAcceptedAt: {
    type: Date,
    default: null,
  },

  bookingState: {
    type: String,
    enum: [
      "Confirmed",
      "Cancellation Requested",
      "Cancelled",
      "Reschedule Requested",
      "Reschedule Proposed",
      "Awaiting Customer Response",
      "Rescheduled",
    ],
    default: "Confirmed",
  },

  cancellationSource: {
    type: String,
    enum: ["", "Customer", "Traviska"],
    default: "",
  },

  customerFacingReason: {
    type: String,
    default: "",
  },

  rescheduleCount: {
    type: Number,
    default: 0,
  },

  rescheduleFeeCharged: {
    type: Number,
    default: 0,
  },

  refundState: {
    type: String,
    enum: [
      "Not Applicable",
      "Pending Admin Approval",
      "Pending Initiation",
      "Approved — Pending Initiation",
      "Initiation In Progress",
      "Initiated",
      "Processing",
      "Completed",
      "Failed — Requires Action",
      "Failed / Requires Action",
      "Reconciliation Required",
    ],
    default: "Not Applicable",
  },

  refundReference: {
    type: String,
    default: "",
  },

  refundInitiatedAt: {
    type: Date,
    default: null,
  },

  refundCompletedAt: {
    type: Date,
    default: null,
  },

  whatsappOptIn: {
    type: Boolean,
    default: false,
  },

  whatsappOptInAt: {
    type: Date,
    default: null,
  },

  whatsappOptInSource: {
    type: String,
    default: "",
  },

  policyAcceptedAt: {
    type: Date,
    default: null,
  },

  acceptedPolicies: {
    type: Boolean,
    default: false,
  },

  tripCategory: {
    type: String,
    enum: ["weekend", "extended", "customised", ""],
    default: "",
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

bookingSchema.index({ slotId: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);