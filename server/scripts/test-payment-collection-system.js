const assert = require("assert");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const TripSlot = require("../models/TripSlot");
const PaymentRequest = require("../models/PaymentRequest");
const PaymentEvent = require("../models/PaymentEvent");
const NotificationOutbox = require("../models/NotificationOutbox");
const { getGatewayAdapter, isIciciGatewayConfigured } = require("../services/paymentGatewayAdapter");
const { isWhatsAppTemplateApproved } = require("../services/notificationOutboxService");
const {
  computeBookingFinancials,
  createPaymentRequestForBooking,
  markPaymentRequestExpired,
  processVerifiedPaymentCallback,
  allocateRefundAcrossOriginalPayments,
} = require("../services/paymentCollectionService");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`✅ ${name}`);
}

async function run() {
  // Ensure ICICI is disabled
  delete process.env.ICICI_ENABLED;
  delete process.env.ICICI_MERCHANT_ID;
  delete process.env.ICICI_API_KEY;
  delete process.env.ICICI_WEBHOOK_SECRET;
  delete process.env.ICICI_API_BASE_URL;

  const bookings = [];
  const slots = [];
  const payReqs = [];
  const payEvents = [];
  const outbox = [];

  const orig = {
    bFindById: Booking.findById,
    sFindOneAndUpdate: TripSlot.findOneAndUpdate,
    prCreate: PaymentRequest.create,
    prFindOne: PaymentRequest.findOne,
    prFindOneAndUpdate: PaymentRequest.findOneAndUpdate,
    prFindById: PaymentRequest.findById,
    peCreate: PaymentEvent.create,
    peFindOne: PaymentEvent.findOne,
    peFind: PaymentEvent.find,
    outCreate: NotificationOutbox.create,
    outFindOne: NotificationOutbox.findOne,
  };

  try {
    Booking.findById = async (id) => bookings.find((b) => String(b._id) === String(id)) || null;
    TripSlot.findOneAndUpdate = async (filter, update) => {
      const s = slots.find((x) => String(x._id) === String(filter._id));
      if (!s || s.isClosed) return null;
      const pax = update?.$inc?.bookedSlots || 0;
      if (s.totalSlots - s.bookedSlots < pax) return null;
      s.bookedSlots += pax;
      return s;
    };
    PaymentRequest.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        createdAt: new Date(),
        auditHistory: [],
        ...data,
        save: async function () { return this; },
      };
      payReqs.push(doc);
      return doc;
    };
    PaymentRequest.findOne = async (q) => {
      return (
        payReqs.find((r) => {
          if (q.idempotencyKey && r.idempotencyKey === q.idempotencyKey) return true;
          if (q.requestCode && r.requestCode === q.requestCode) return true;
          if (q.providerRequestId && r.providerRequestId === q.providerRequestId) return true;
          return false;
        }) || null
      );
    };
    PaymentRequest.findById = async (id) => payReqs.find((r) => String(r._id) === String(id)) || null;
    PaymentRequest.findOneAndUpdate = async (filter, update) => {
      const r = payReqs.find(
        (x) =>
          String(x._id) === String(filter._id) &&
          (!filter.transactionStatus?.$ne || x.transactionStatus !== filter.transactionStatus.$ne)
      );
      if (!r) return null;
      if (update.$set) Object.assign(r, update.$set);
      if (update.$push?.auditHistory) r.auditHistory.push(update.$push.auditHistory);
      if (update.$push?.paymentAttempts) {
        if (!Array.isArray(r.paymentAttempts)) r.paymentAttempts = [];
        r.paymentAttempts.push(update.$push.paymentAttempts);
      }
      return r;
    };
    PaymentEvent.create = async (data) => {
      const doc = { _id: new mongoose.Types.ObjectId(), occurredAt: new Date(), createdAt: new Date(), ...data, save: async function () { return this; } };
      payEvents.push(doc);
      return doc;
    };
    PaymentEvent.findOne = async (q) => payEvents.find((e) => e.eventId === q.eventId) || null;
    PaymentEvent.find = (q) => {
      const rows = payEvents.filter((e) => {
        if (q.bookingId && String(e.bookingId) !== String(q.bookingId)) return false;
        if (q.status && typeof q.status === "string" && e.status !== q.status) return false;
        if (q.status?.$in && !q.status.$in.includes(e.status)) return false;
        if (q.verified !== undefined && e.verified !== q.verified) return false;
        if (q.paymentType?.$in && !q.paymentType.$in.includes(e.paymentType)) return false;
        return true;
      });
      return {
        sort: () => ({ lean: async () => rows }),
        lean: async () => rows,
      };
    };
    NotificationOutbox.create = async (d) => {
      const doc = { _id: new mongoose.Types.ObjectId(), ...d, save: async function () { return this; } };
      outbox.push(doc);
      return doc;
    };
    NotificationOutbox.findOne = async (q) => outbox.find((o) => o.idempotencyKey === q.idempotencyKey) || null;

    await test("1. ICICI adapter stays disabled & blocks live calls until verified docs/credentials", async () => {
      assert.strictEqual(isIciciGatewayConfigured(), false);
      const icici = getGatewayAdapter("icici");
      await assert.rejects(() => icici.createPaymentRequest({}), (err) => err.code === "PROVIDER_NOT_CONFIGURED" && err.statusCode === 503);
      await assert.rejects(() => icici.createDynamicQR({}), (err) => err.code === "PROVIDER_NOT_CONFIGURED");
      await assert.rejects(() => icici.verifyWebhookSignature({}), (err) => err.code === "PROVIDER_NOT_CONFIGURED");
    });

    await test("2. Approved WhatsApp payment templates are allowed and unapproved blocked", async () => {
      assert.strictEqual(isWhatsAppTemplateApproved("traviska_payment_request_v1"), true);
      assert.strictEqual(isWhatsAppTemplateApproved("traviska_payment_reminder_v1"), true);
      assert.strictEqual(isWhatsAppTemplateApproved("traviska_payment_request_expired_v1"), true);
      assert.strictEqual(isWhatsAppTemplateApproved("unapproved_payment_template"), false);
    });

    const slot1 = { _id: new mongoose.Types.ObjectId(), totalSlots: 5, bookedSlots: 0, isClosed: false };
    slots.push(slot1);
    const booking1 = {
      _id: new mongoose.Types.ObjectId(),
      bookingCode: "TVK5001",
      name: "Aarav",
      email: "aarav@example.com",
      phone: "+919876543210",
      trip: { title: "Coorg Weekend Trip", price: "5000" },
      slotId: slot1._id,
      travellers: 1,
      total: 5000,
      paidAmount: 0,
      outstandingAmount: 5000,
      paymentStatus: "Pending",
      status: "Pending",
      bookingState: "Confirmed",
      bookingPaymentState: "Unpaid",
      whatsappOptIn: true,
      save: async function () { return this; },
    };
    bookings.push(booking1);

    let req1;
    await test("3. Manual booking payment request (DynamicQR preview) & notification outbox", async () => {
      const res = await createPaymentRequestForBooking({
        bookingId: booking1._id,
        requestType: "DynamicQR",
        requestedAmountRupees: 2000,
        expiryMinutes: 60,
        deliveryMethod: "both",
        previewMode: true,
        actorEmail: "admin@traviska.com",
      });
      req1 = res.paymentRequest;
      assert.strictEqual(req1.isPreviewMode, true);
      assert.strictEqual(req1.requestStatus, "Pending");
      assert.strictEqual(req1.transactionStatus, "Pending");
      assert.ok(req1.qrData.includes("upi://pay"));
      assert.ok(outbox.some((o) => o.eventType === "PaymentRequestCreated" && o.channel === "email"));
      const waOut = outbox.find((o) => o.eventType === "PaymentRequestCreated" && o.channel === "whatsapp");
      assert.strictEqual(waOut.status, "Failed"); // Blocked until Meta approval
    });

    await test("4. Partial payment + Duplicate webhook + Simultaneous callbacks", async () => {
      const [c1, c2] = await Promise.all([
        processVerifiedPaymentCallback({
          provider: "simulator",
          eventId: "EVT_PART_1",
          requestCode: req1.requestCode,
          providerPaymentId: "PAY_PART_1",
          amountPaise: 200000,
          status: "succeeded",
          verified: true,
        }),
        processVerifiedPaymentCallback({
          provider: "simulator",
          eventId: "EVT_PART_1_DUP",
          requestCode: req1.requestCode,
          providerPaymentId: "PAY_PART_1",
          amountPaise: 200000,
          status: "succeeded",
          verified: true,
        }),
      ]);
      assert.strictEqual(c1.duplicatePrevented || c2.duplicatePrevented, true);
      assert.strictEqual(booking1.bookingPaymentState, "Partially Paid");
      assert.strictEqual(booking1.paidAmount, 2000);
      assert.strictEqual(booking1.outstandingAmount, 3000);
      assert.strictEqual(slot1.bookedSlots, 0); // Not confirmed until fully paid
    });

    await test("5. Second payment completes balance -> Fully Paid, Confirmed & atomic seat reserve", async () => {
      const res2 = await createPaymentRequestForBooking({
        bookingId: booking1._id,
        requestType: "PaymentLink",
        requestedAmountRupees: 3000,
        deliveryMethod: "generate_only",
        previewMode: true,
      });
      const cb2 = await processVerifiedPaymentCallback({
        provider: "simulator",
        eventId: "EVT_BAL_2",
        requestCode: res2.paymentRequest.requestCode,
        providerPaymentId: "PAY_BAL_2",
        bankUtr: "UTR202611240099",
        settlementStatus: "Settled",
        settlementReference: "SETL_9988",
        amountPaise: 300000,
        status: "succeeded",
        verified: true,
      });
      assert.strictEqual(cb2.booking.bookingPaymentState, "Fully Paid");
      assert.strictEqual(cb2.booking.status, "Confirmed");
      assert.strictEqual(slot1.bookedSlots, 1);
      assert.strictEqual(cb2.paymentRequest.bankUtr, "UTR202611240099");
      assert.strictEqual(cb2.paymentRequest.gatewayVerified, true);
      assert.strictEqual(cb2.paymentRequest.receivedAmountPaise, 300000);
      assert.strictEqual(cb2.paymentRequest.settlementStatus, "Settled");
      assert.strictEqual(cb2.paymentRequest.settlementReference, "SETL_9988");
      assert.strictEqual(cb2.paymentRequest.paymentAttempts.length, 1);
    });

    await test("6. Original-source refund allocation across multiple partial payments", async () => {
      const allocs = await allocateRefundAcrossOriginalPayments({
        bookingId: booking1._id,
        refundAmountPaise: 450000, // 90% refund = ₹4,500
      });
      assert.strictEqual(allocs.length, 2);
      assert.strictEqual(allocs[0].providerPaymentId, "PAY_PART_1");
      assert.strictEqual(allocs[0].allocatedPaise, 200000);
      assert.strictEqual(allocs[1].providerPaymentId, "PAY_BAL_2");
      assert.strictEqual(allocs[1].allocatedPaise, 250000);
      assert.strictEqual(allocs[1].fullTransactionRefund, false);
    });

    await test("7. Expiry preserves transactionStatus (never Failed) & late payment when slot full flags Reconciliation Required", async () => {
      const fullSlot = { _id: new mongoose.Types.ObjectId(), totalSlots: 1, bookedSlots: 1, isClosed: false };
      slots.push(fullSlot);
      const bLate = {
        _id: new mongoose.Types.ObjectId(),
        bookingCode: "TVK5002",
        name: "Diya",
        email: "diya@example.com",
        phone: "+919876543211",
        trip: { title: "Wayanad Trip", price: "4000" },
        slotId: fullSlot._id,
        travellers: 1,
        total: 4000,
        paidAmount: 0,
        outstandingAmount: 4000,
        paymentStatus: "Pending",
        status: "Pending",
        bookingState: "Confirmed",
        save: async function () { return this; },
      };
      bookings.push(bLate);
      const rLate = await createPaymentRequestForBooking({
        bookingId: bLate._id,
        requestType: "PaymentLink",
        requestedAmountRupees: 4000,
        deliveryMethod: "generate_only",
        previewMode: true,
      });
      await markPaymentRequestExpired(rLate.paymentRequest, "ExpirySweep", false);
      assert.strictEqual(rLate.paymentRequest.requestStatus, "Expired");
      assert.strictEqual(rLate.paymentRequest.transactionStatus, "Pending");

      const lateCb = await processVerifiedPaymentCallback({
        provider: "simulator",
        eventId: "EVT_LATE_FULL",
        requestCode: rLate.paymentRequest.requestCode,
        providerPaymentId: "PAY_LATE_FULL",
        amountPaise: 400000,
        status: "succeeded",
        verified: true,
      });
      assert.strictEqual(lateCb.inventoryConflict, true);
      assert.strictEqual(rLate.paymentRequest.transactionStatus, "Reconciliation Required");
      assert.strictEqual(fullSlot.bookedSlots, 1); // Zero overselling!
    });

    await test("8. Failed payment marks transaction Failed without confirming booking", async () => {
      const bFail = {
        _id: new mongoose.Types.ObjectId(),
        bookingCode: "TVK5003",
        name: "Kabir",
        email: "kabir@example.com",
        phone: "+919876543212",
        trip: { title: "Gokarna Trip", price: "3000" },
        slotId: slot1._id,
        travellers: 1,
        total: 3000,
        paidAmount: 0,
        outstandingAmount: 3000,
        paymentStatus: "Pending",
        status: "Pending",
        save: async function () { return this; },
      };
      bookings.push(bFail);
      const rFail = await createPaymentRequestForBooking({
        bookingId: bFail._id,
        requestType: "PaymentLink",
        requestedAmountRupees: 3000,
        deliveryMethod: "generate_only",
        previewMode: true,
      });
      await processVerifiedPaymentCallback({
        provider: "simulator",
        eventId: "EVT_FAIL_1",
        requestCode: rFail.paymentRequest.requestCode,
        providerPaymentId: "PAY_FAIL_1",
        amountPaise: 300000,
        status: "failed",
        verified: true,
      });
      assert.strictEqual(rFail.paymentRequest.transactionStatus, "Failed");
      assert.strictEqual(bFail.status, "Pending");
      const fin = await computeBookingFinancials(bFail);
      assert.strictEqual(fin.outstandingRupees, 3000);
    });

    console.log(`\n🎉 PAYMENT COLLECTION & ICICI ADAPTER SUITE PASSED (${passed}/8 groups).`);
  } finally {
    Booking.findById = orig.bFindById;
    TripSlot.findOneAndUpdate = orig.sFindOneAndUpdate;
    PaymentRequest.create = orig.prCreate;
    PaymentRequest.findOne = orig.prFindOne;
    PaymentRequest.findOneAndUpdate = orig.prFindOneAndUpdate;
    PaymentRequest.findById = orig.prFindById;
    PaymentEvent.create = orig.peCreate;
    PaymentEvent.findOne = orig.peFindOne;
    PaymentEvent.find = orig.peFind;
    NotificationOutbox.create = orig.outCreate;
    NotificationOutbox.findOne = orig.outFindOne;
  }
}

run().catch((err) => {
  console.error("❌ PAYMENT COLLECTION TEST FAILED:", err);
  process.exit(1);
});
