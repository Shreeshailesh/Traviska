const Booking = require("../models/Booking");
const Invoice = require("../models/Invoice");
const PaymentEvent = require("../models/PaymentEvent");
const PaymentRequest = require("../models/PaymentRequest");

/**
 * Settles part or all of a booking's remaining balance from Customer Online,
 * Captain Boarding Collection, or Admin Manual Collection, keeping Booking,
 * Invoice, PaymentEvent, and PaymentRequest in sync.
 */
async function settleBookingBalance({
  booking,
  amountRupees,
  paymentMethod = "Cash",
  paymentReference = "",
  source = "admin", // "customer_online" | "captain" | "admin"
  captain = null,
  note = "",
  providerOrderId = "",
  providerPaymentId = "",
  createdBy = null,
}) {
  const totalBooking = Number(booking.total || 0);
  const currentPaid = Number(booking.paidAmount || (booking.paymentStatus === "Paid" ? totalBooking : 0));
  const currentOutstanding =
    booking.outstandingAmount != null
      ? Number(booking.outstandingAmount)
      : Math.max(0, totalBooking - currentPaid);

  const settleAmount = Math.max(0, Math.min(Number(amountRupees || currentOutstanding), currentOutstanding || totalBooking));
  if (settleAmount <= 0) {
    throw new Error("No outstanding balance remaining on this booking.");
  }

  const newPaid = currentPaid + settleAmount;
  const newOutstanding = Math.max(0, totalBooking - newPaid);
  const isFullyCleared = newOutstanding <= 0;

  booking.paidAmount = newPaid;
  booking.outstandingAmount = newOutstanding;
  booking.bookingPaymentState = isFullyCleared ? "Fully Paid" : "Partially Paid";
  booking.paymentStatus = isFullyCleared ? "Paid" : "Pending";

  if (source === "captain" || source === "admin") {
    booking.captainCollection = {
      collected: true,
      collectedByCaptainId: captain?._id || null,
      collectedByCaptainName: captain?.name || (source === "admin" ? "Admin Desk" : ""),
      collectedAmount: Number(booking.captainCollection?.collectedAmount || 0) + settleAmount,
      collectionMode:
        source === "captain"
          ? paymentMethod === "Captain UPI"
            ? "Captain UPI"
            : "Cash"
          : paymentMethod === "UPI"
            ? "Admin UPI"
            : "Admin Cash",
      note: note || booking.captainCollection?.note || "",
      collectedAt: new Date(),
    };
  }

  await booking.save();

  // Record PaymentEvent
  const evtId = `BAL_${source.toUpperCase()}_${booking._id}_${Date.now()}`;
  const isProd = process.env.NODE_ENV === "production";
  await PaymentEvent.create({
    eventId: evtId,
    environment: isProd ? "live" : "test",
    isSimulated: !isProd && source === "customer_online" ? false : source !== "customer_online",
    bookingId: booking._id,
    bookingCode: booking.bookingCode || "",
    provider: source === "customer_online" ? "razorpay" : source === "captain" ? "captain_desk" : "manual",
    providerOrderId: providerOrderId || "",
    providerPaymentId: providerPaymentId || paymentReference || evtId,
    paymentType: "Balance",
    paymentMethod: paymentMethod || "Cash",
    amountPaise: Math.round(settleAmount * 100),
    currency: "INR",
    status: "succeeded",
    verified: true,
    notes:
      note ||
      (source === "captain"
        ? `Collected at boarding by Captain ${captain?.name || ""}`
        : source === "admin"
          ? "Balance collected by Admin"
          : "Customer online balance payment"),
    occurredAt: new Date(),
    createdBy: createdBy || captain?._id || null,
  });

  // Sync linked Invoice(s) + regenerate PDF + send Balance Cleared Email & WhatsApp
  const { ensureInvoicePdfFile } = require("./pdfService");
  const { sendInvoiceEmail } = require("./emailService");
  const { sendPartialOrBalanceWhatsApp } = require("./whatsappService");

  const invoices = await Invoice.find({ bookingId: booking._id });
  for (const inv of invoices) {
    const invTotal = Number(inv.pricing?.totalPayablePaise || Math.round(totalBooking * 100));
    const newPaidPaise = Math.min(invTotal, Math.round(newPaid * 100));
    const newDuePaise = Math.max(0, invTotal - newPaidPaise);
    inv.pricing.amountPaidPaise = newPaidPaise;
    inv.pricing.netPaidPaise = Math.max(0, newPaidPaise - Number(inv.pricing?.refundedAmountPaise || 0));
    inv.pricing.balanceDuePaise = newDuePaise;
    inv.paymentStatus = newDuePaise <= 0 ? "Paid" : "Partially Paid";
    if (!inv.paymentSummary) inv.paymentSummary = {};
    inv.paymentSummary.mode = paymentMethod || inv.paymentSummary.mode;
    if (paymentReference || providerPaymentId) {
      inv.paymentSummary.reference = paymentReference || providerPaymentId;
    }
    inv.paymentSummary.paidAt = new Date();
    inv.paymentSummary.paymentType = "Balance";
    await inv.save();

    if (isFullyCleared) {
      try {
        const pdf = await ensureInvoicePdfFile(inv);
        await sendInvoiceEmail({
          invoice: inv,
          pdfBuffer: pdf.buffer,
          pdfFileName: pdf.fileName,
          stage: "balance_cleared",
        });
        await sendPartialOrBalanceWhatsApp({
          invoice: inv,
          pdfBuffer: pdf.buffer,
          pdfFileName: pdf.fileName,
          stage: "balance_cleared",
          balanceClearedPaise: Math.round(settleAmount * 100),
        });
      } catch (notifyErr) {
        console.warn("Balance cleared notification warning:", notifyErr.message);
      }
    }
  }

  // Close open pending PaymentRequests for this booking if cleared
  if (isFullyCleared) {
    await PaymentRequest.updateMany(
      { bookingId: booking._id, requestStatus: "Pending" },
      {
        $set: {
          requestStatus: "Cancelled",
          transactionStatus: "Succeeded",
          paidAt: new Date(),
        },
      }
    );
  }

  return booking;
}

module.exports = { settleBookingBalance };
