const POLICY_VERSION = "2026-11-v2";
const DRAFT_POLICY_VERSION = "2026-11-v3-draft";

const POLICY_VERSIONS = {
  "2026-11-v1": {
    version: "2026-11-v1",
    legalApprovalStatus: "ARCHIVED",
    enabledForProduction: false,
    description: "Legacy tiered refund schedule (15+ days: 90%, 7–14 days: 50%, 72h–7 days: 25%, <72h: 0%)",
  },
  "2026-11-v2": {
    version: "2026-11-v2",
    legalApprovalStatus: "APPROVED",
    enabledForProduction: true,
    description: "Active Traviska Cancellation, Refund & Rescheduling Policy",
  },
  "2026-11-v3-draft": {
    version: "2026-11-v3-draft",
    legalApprovalStatus: "PENDING_LEGAL_REVIEW",
    enabledForProduction: false,
    description: "Draft policy framework (Weekend / Extended / Customised + no fixed reschedule fee; disabled until approved)",
  },
};

function getPolicyVersionConfig(version = POLICY_VERSION) {
  return POLICY_VERSIONS[version] || POLICY_VERSIONS[POLICY_VERSION];
}

/**
 * Parses a trip departure date into an exact IST timestamp (default 21:00 IST if time-of-day omitted,
 * matching standard Bangalore overnight departures, or exact ISO timestamp if provided).
 */
function parseDepartureIST(dateInput) {
  if (!dateInput) return null;
  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
    return dateInput;
  }
  const str = String(dateInput).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T21:00:00.000+05:30`);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getHoursBeforeDeparture(departureDate, now = new Date()) {
  const dep = parseDepartureIST(departureDate);
  if (!dep) return null;
  return (dep.getTime() - now.getTime()) / (1000 * 60 * 60);
}

/**
 * Customer-initiated cancellation refund calculation (IST boundary-safe):
 *
 * 1. Weekend & Long Weekend Trips (default):
 *    - > 168 hours (> 7 days): Initial booking amount (adjusted, never deducted twice)
 *    - > 72 hours and <= 168 hours (> 72h up to 7 days): 50% of total trip cost
 *    - 24 to 72 hours: 75% of total trip cost
 *    - < 24 hours / No-show: 100% of total trip cost (0% refund)
 *
 * 2. Extended Domestic Trips (tripCategory === "extended"):
 *    - >= 720 hours (30 days or more): 50% of total trip cost
 *    - < 720 hours (< 30 days) / No-show: 100% of total trip cost (0% refund)
 *
 * 3. Cancellation by Traviska (source === "Traviska"):
 *    - 100% full refund of amount paid (₹0 cancellation charge).
 */
function calculateCancellationRefund({
  amountPaidRupees,
  totalTripCostRupees = null,
  initialBookingAmountRupees = null,
  tripCategory = "weekend",
  departureDate,
  source = "Customer",
  isPartialPayment = false,
  policyVersion = POLICY_VERSION,
  now = new Date(),
}) {
  const paid = Math.max(0, Math.round(Number(amountPaidRupees) || 0));
  const tripTotal =
    totalTripCostRupees !== null && totalTripCostRupees !== undefined
      ? Math.max(paid, Math.round(Number(totalTripCostRupees) || 0))
      : paid;
  const hasRecordedInitialAmount =
    initialBookingAmountRupees !== null && initialBookingAmountRupees !== undefined;
  const initialBookingAmount = hasRecordedInitialAmount
    ? Math.max(0, Math.round(Number(initialBookingAmountRupees) || 0))
    : 0;
  const hoursBefore = getHoursBeforeDeparture(departureDate, now);

  if (source === "Traviska") {
    return {
      policyVersion,
      source: "Traviska",
      tripCategory,
      hoursBeforeDeparture: hoursBefore,
      tierLabel: "Cancellation by Traviska (100% full refund)",
      refundPercentage: 100,
      cancellationFeeRupees: 0,
      eligibleRefundRupees: paid,
      amountPaidRupees: paid,
      requiresReview: false,
      balanceReviewRequired: false,
      deductionExplanation:
        "Full refund of the amount paid for Traviska-initiated operational cancellations (or voluntary transfer / travel credit).",
    };
  }

  if (isPartialPayment) {
    return {
      policyVersion,
      source: "Customer",
      tripCategory,
      hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
      tierLabel: "Partial Payment Booking — Non-Refundable (0% refund)",
      chargePercentage: 100,
      refundPercentage: 0,
      cancellationFeeRupees: paid,
      eligibleRefundRupees: 0,
      amountPaidRupees: paid,
      isPartialPayment: true,
      requiresReview: false,
      balanceReviewRequired: false,
      deductionExplanation:
        "Partial payment / advance bookings are non-refundable upon customer cancellation.",
    };
  }

  // Legacy 2026-11-v1 preservation for historical bookings
  if (policyVersion === "2026-11-v1") {
    let refundPct = 0;
    let tierLabel = "Less than 72 hours before departure (0% refund)";
    if (hoursBefore !== null) {
      if (hoursBefore >= 360) {
        refundPct = 90;
        tierLabel = "15+ days before departure (90% refund)";
      } else if (hoursBefore >= 168) {
        refundPct = 50;
        tierLabel = "7–14 days before departure (50% refund)";
      } else if (hoursBefore >= 72) {
        refundPct = 25;
        tierLabel = "72 hours–7 days before departure (25% refund)";
      }
    }
    const eligibleRefundRupees = Math.round(paid * (refundPct / 100));
    const cancellationFeeRupees = Math.max(0, paid - eligibleRefundRupees);
    return {
      policyVersion,
      source: "Customer",
      tripCategory,
      hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
      tierLabel,
      chargePercentage: 100 - refundPct,
      refundPercentage: refundPct,
      cancellationFeeRupees,
      eligibleRefundRupees,
      amountPaidRupees: paid,
      requiresReview: false,
      balanceReviewRequired: false,
      deductionExplanation: `Legacy policy ${policyVersion}: ${refundPct}% refund applied.`,
    };
  }

  // Draft v3 strict classification & missing-data review guards
  if (policyVersion === DRAFT_POLICY_VERSION && (!tripCategory || tripCategory === "customised")) {
    return {
      policyVersion,
      source: "Customer",
      tripCategory: tripCategory || "ambiguous",
      hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
      tierLabel:
        tripCategory === "customised"
          ? "Corporate / College / Customised Trip — Booking-specific terms apply"
          : "Trip category unclassified — Requires Admin review",
      chargePercentage: null,
      refundPercentage: null,
      cancellationFeeRupees: 0,
      eligibleRefundRupees: 0,
      amountPaidRupees: paid,
      requiresReview: true,
      reviewReason:
        tripCategory === "customised"
          ? "Customised / corporate / college bookings follow booking-specific communicated conditions."
          : "Trip category (weekend / extended / customised) is not set; blocked from automatic calculation.",
      balanceReviewRequired: false,
      deductionExplanation: "Blocked for authorised Admin/legal review before calculating refund.",
    };
  }

  let chargePercent = 100;
  let tierLabel = "Less than 24 hours before departure / No-show (100% cancellation charge)";
  let tierChargeRupees = tripTotal;
  let requiresReview = false;
  let reviewReason = "";

  if (tripCategory === "extended") {
    if (hoursBefore !== null && hoursBefore >= 720) {
      chargePercent = 50;
      tierLabel = "Extended Domestic Trip — 30 days or more before departure (50% cancellation charge)";
      tierChargeRupees = Math.round(tripTotal * 0.5);
    } else {
      chargePercent = 100;
      tierLabel = "Extended Domestic Trip — Less than 30 days before departure / No-show (100% cancellation charge)";
      tierChargeRupees = tripTotal;
    }
  } else {
    // Weekend & Long Weekend Trips
    if (hoursBefore !== null) {
      if (hoursBefore > 168) {
        if (policyVersion === DRAFT_POLICY_VERSION && !hasRecordedInitialAmount) {
          requiresReview = true;
          reviewReason = "Recorded initial booking amount is missing; requires review before refund calculation.";
        }
        chargePercent = initialBookingAmount > 0 && tripTotal > 0
          ? Math.round((initialBookingAmount / tripTotal) * 100)
          : 0;
        tierLabel =
          initialBookingAmount > 0
            ? "More than 7 days before departure (Initial booking amount non-refundable)"
            : "More than 7 days before departure (0% cancellation charge)";
        tierChargeRupees = initialBookingAmount;
      } else if (hoursBefore > 72) {
        chargePercent = 50;
        tierLabel = "More than 72 hours and up to 7 days before departure (50% cancellation charge)";
        tierChargeRupees = Math.round(tripTotal * 0.5);
      } else if (hoursBefore >= 24) {
        chargePercent = 75;
        tierLabel = "24–72 hours before departure (75% cancellation charge)";
        tierChargeRupees = Math.round(tripTotal * 0.75);
      }
    }
  }

  // Initial booking amount is adjusted against applicable cancellation charges and never deducted twice
  const adjustedCharge = Math.max(tierChargeRupees, Math.min(paid, initialBookingAmount));
  const balanceReviewRequired = adjustedCharge > paid;
  const cancellationFeeRupees = Math.min(paid, adjustedCharge);
  const eligibleRefundRupees = Math.max(0, paid - cancellationFeeRupees);
  const refundPercentage = paid > 0 ? Math.round((eligibleRefundRupees / paid) * 100) : 0;

  return {
    policyVersion,
    source: "Customer",
    tripCategory,
    hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
    tierLabel,
    chargePercentage: chargePercent,
    refundPercentage,
    cancellationFeeRupees,
    eligibleRefundRupees,
    amountPaidRupees: paid,
    requiresReview,
    reviewReason,
    balanceReviewRequired,
    deductionExplanation:
      cancellationFeeRupees > 0
        ? `₹${cancellationFeeRupees.toLocaleString("en-IN")} cancellation charge deducted from ₹${paid.toLocaleString("en-IN")} received (initial booking amount adjusted and not deducted twice).`
        : "Full eligible refund with no deduction.",
  };
}

/**
 * Rescheduling Policy:
 * - Subject to availability and operational feasibility.
 * - Applicable rescheduling charges communicated before confirmation.
 * - Price difference must be paid by the traveller.
 * - Requests within 72 hours of departure may not be accepted (requires Admin review).
 * - Confirmed only after written approval from Traviska.
 */
function calculateRescheduleBreakdown({
  departureDate,
  travellers = 1,
  priorRescheduleCount = 0,
  oldUnitPrice = 0,
  newUnitPrice = 0,
  isCompanyInitiated = false,
  policyVersion = POLICY_VERSION,
  communicatedFeeRupees = null,
  now = new Date(),
}) {
  const pax = Math.max(1, Number(travellers) || 1);
  const hoursBefore = getHoursBeforeDeparture(departureDate, now);

  if (isCompanyInitiated) {
    return {
      policyVersion,
      eligible: true,
      requiresAdminApproval: false,
      hoursBeforeDeparture: hoursBefore,
      rescheduleFeePerTraveller: 0,
      rescheduleFeeTotal: 0,
      priceDifferenceTotal: 0,
      netPayableExtra: 0,
      netRefundDue: 0,
      ruleSummary: "Traviska-initiated transfer: ₹0 rescheduling fee.",
    };
  }

  const isUnder72h = hoursBefore === null || hoursBefore < 72;
  const priceDifferenceTotal = Math.round((Number(newUnitPrice) - Number(oldUnitPrice)) * pax);

  // Under the draft v3 policy, there is no fixed ₹499 fee or automatic free-first-reschedule;
  // charges are communicated before confirmation and require written Admin approval.
  if (policyVersion === DRAFT_POLICY_VERSION) {
    const hasCommunicatedFee = communicatedFeeRupees !== null && communicatedFeeRupees !== undefined;
    const rescheduleFeeTotal = hasCommunicatedFee ? Math.max(0, Math.round(Number(communicatedFeeRupees) || 0)) : 0;
    const netDelta = rescheduleFeeTotal + priceDifferenceTotal;
    return {
      policyVersion,
      eligible: !isUnder72h,
      requiresAdminApproval: true,
      hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
      rescheduleFeePerTraveller: Math.round(rescheduleFeeTotal / pax),
      rescheduleFeeTotal,
      priceDifferenceTotal,
      netPayableExtra: netDelta > 0 ? netDelta : 0,
      netRefundDue: netDelta < 0 ? Math.abs(netDelta) : 0,
      ruleSummary: isUnder72h
        ? "Rescheduling requests made within 72 hours of departure may not be accepted. Requires Admin review and written approval."
        : hasCommunicatedFee
        ? "Subject to availability, communicated rescheduling charges, and written approval from Traviska. Any price difference must be paid by the traveller."
        : "Subject to availability and Admin review. Applicable rescheduling charges shall be communicated before written confirmation.",
    };
  }

  const isFirstReschedule = Number(priorRescheduleCount || 0) === 0;
  const isFreeTier = isFirstReschedule && hoursBefore !== null && hoursBefore >= 168;

  const rescheduleFeePerTraveller = isFreeTier ? 0 : 499;
  const rescheduleFeeTotal = rescheduleFeePerTraveller * pax;
  const netDelta = rescheduleFeeTotal + priceDifferenceTotal;

  return {
    policyVersion,
    eligible: !isUnder72h,
    requiresAdminApproval: isUnder72h,
    hoursBeforeDeparture: hoursBefore !== null ? Math.round(hoursBefore * 10) / 10 : null,
    rescheduleFeePerTraveller,
    rescheduleFeeTotal,
    priceDifferenceTotal,
    netPayableExtra: netDelta > 0 ? netDelta : 0,
    netRefundDue: netDelta < 0 ? Math.abs(netDelta) : 0,
    ruleSummary: isUnder72h
      ? "Rescheduling requests within 72 hours of departure may not be accepted; requires written approval from Traviska."
      : isFreeTier
      ? "Subject to availability and written approval from Traviska. Any difference in revised trip price must be paid by the traveller."
      : "₹499 per traveller rescheduling charge applies plus any difference in revised trip price. Confirmed only after written approval.",
  };
}

const OFFICIAL_CANCELLATION_POLICY = {
  version: POLICY_VERSION,
  legalApprovalStatus: "APPROVED",
  effectiveDate: "November 2026",
  weekendCancellationTiers: [
    { window: "More than 7 days before departure", charge: "Initial booking amount" },
    { window: "More than 72 hours and up to 7 days", charge: "50% of total trip cost" },
    { window: "24–72 hours before departure", charge: "75% of total trip cost" },
    { window: "Less than 24 hours before departure", charge: "100% of total trip cost" },
    { window: "No-show", charge: "100% of total trip cost" },
  ],
  weekendNote:
    "The initial booking amount is non-refundable in the event of voluntary cancellation by the traveller, and shall be adjusted against the applicable cancellation charges and not deducted twice.",
  extendedCancellationTiers: [
    { window: "30 days or more before departure", charge: "50% of total trip cost" },
    { window: "Less than 30 days before departure", charge: "100% of total trip cost" },
    { window: "No-show", charge: "100% of total trip cost" },
  ],
  extendedNotes: [
    "The initial booking amount is non-refundable for voluntary cancellations.",
    "Full payment must be completed at least seven days before departure, unless otherwise specified.",
    "Failure to complete payment within the prescribed deadline may result in cancellation after appropriate notification.",
    "Applicable cancellation charges shall be deducted from the amount received.",
  ],
  corporateCustomRule:
    "Corporate outings, college trips, private group tours, customised holidays and special departures may have separate cancellation, payment and rescheduling policies. The applicable booking-specific conditions shall be communicated before booking confirmation.",
  reschedulingRules: [
    "Rescheduling is subject to availability and operational feasibility.",
    "Applicable rescheduling charges shall be communicated before confirmation.",
    "Any difference in the revised trip price must be paid by the traveller.",
    "Rescheduling requests made within 72 hours of departure may not be accepted.",
    "Rescheduling is confirmed only after written approval from Traviska.",
  ],
  refundRules: [
    "Refunds shall be calculated after deducting applicable cancellation charges.",
    "Approved refunds shall generally be initiated within 7–10 business days.",
    "Refunds shall ordinarily be issued to the original payment method.",
    "The initial booking amount shall not be deducted twice.",
    "Refund eligibility remains subject to applicable consumer protection laws.",
  ],
  companyCancellationRules: [
    "A full refund of the amount paid for the cancelled trip; or",
    "Transfer to an alternative departure; or",
    "Travel credit, subject to the traveller's voluntary acceptance.",
  ],
  unforeseenCircumstances:
    "In the event of adverse weather conditions, natural disasters, road closures, government restrictions or other circumstances beyond reasonable control, Traviska may modify, postpone or cancel certain activities or trips. Traviska will make reasonable efforts to provide suitable alternative arrangements. Refund eligibility shall depend on the nature of the cancellation, recoverable expenses and applicable law. The safety of travellers shall always take priority.",
  applicability:
    "This policy applies to domestic travel experiences organised by Traviska within India, unless separate booking-specific conditions have been communicated and accepted. Nothing in this policy restricts the traveller's statutory rights under applicable Indian law.",
  // Backward-compatible aliases
  customerCancellationTiers: [
    { window: "More than 7 days before departure (Weekend)", refundPercent: 100, feePercent: 0 },
    { window: "More than 72 hours and up to 7 days (Weekend)", refundPercent: 50, feePercent: 50 },
    { window: "24–72 hours before departure (Weekend)", refundPercent: 25, feePercent: 75 },
    { window: "Less than 24 hours / No-show (Weekend)", refundPercent: 0, feePercent: 100 },
  ],
  companyCancellationRule:
    "If Traviska cancels a trip for operational reasons, travellers shall be offered a full refund of the amount paid, transfer to an alternative departure, or travel credit (subject to voluntary acceptance).",
  customerRescheduleRules: [
    "Rescheduling is subject to availability and operational feasibility.",
    "Applicable rescheduling charges and any price difference shall be communicated before confirmation.",
    "Rescheduling requests made within 72 hours of departure may not be accepted.",
    "Confirmed only after written approval from Traviska.",
  ],
  companyRescheduleRules: [
    "Full refund of the amount paid; or",
    "Transfer to an alternative departure; or",
    "Travel credit, subject to the traveller's voluntary acceptance.",
  ],
};

function isPartialPaymentBooking(booking) {
  if (!booking) return false;
  if (booking.paymentStatus === "Paid") return false;
  if (booking.paymentStatus === "Partially Paid") return true;
  if (booking.isPartialPayment) return true;
  const paid = Number(booking.paidAmount || 0);
  const total = Number(booking.total || 0);
  const balance = Number(booking.balanceAmount || 0);
  if (paid > 0 && balance > 0) return true;
  if (paid > 0 && total > 0 && paid < total) return true;
  return false;
}

module.exports = {
  POLICY_VERSION,
  DRAFT_POLICY_VERSION,
  POLICY_VERSIONS,
  getPolicyVersionConfig,
  parseDepartureIST,
  getHoursBeforeDeparture,
  isPartialPaymentBooking,
  calculateCancellationRefund,
  calculateRescheduleBreakdown,
  OFFICIAL_CANCELLATION_POLICY,
};
