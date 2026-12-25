import { toPaise } from './moneyUtils.js';
import { getTaxConfig } from '../config/taxRules/taxYear2026_27.js';
import { computeRegimeTax } from './incomeTaxEngine.js';

export function calculateFreelancerTax(input = {}) {
  const taxYear = ['2024-25', '2025-26', '2026-27'].includes(input.taxYear)
    ? input.taxYear
    : '2026-27';
  const config = getTaxConfig(taxYear);
  const regime = input.regime === 'old' ? 'old' : 'new';
  const ageGroup = ['general', 'senior_60_79', 'super_senior_80_plus'].includes(input.ageGroup)
    ? input.ageGroup
    : 'general';
  const residentialStatus = input.residentialStatus === 'non_resident' ? 'non_resident' : 'resident';

  // Support both { digitalReceipts, cashReceipts } and { grossReceipts, digitalReceiptShare }
  const hasSplitReceipts =
    input.digitalReceipts !== undefined ||
    input.cashReceipts !== undefined ||
    input.digitalReceiptsPaise !== undefined ||
    input.cashReceiptsPaise !== undefined;

  let digitalReceiptsPaise = 0;
  let cashReceiptsPaise = 0;
  let grossReceiptsPaise = 0;
  let cashWithinFivePct = true;
  let digitalReceiptShare = 95;
  let cashSharePct = 0;

  if (hasSplitReceipts) {
    digitalReceiptsPaise =
      typeof input.digitalReceiptsPaise === 'number'
        ? Math.max(0, Math.round(input.digitalReceiptsPaise))
        : toPaise(input.digitalReceipts ?? 0);
    cashReceiptsPaise =
      typeof input.cashReceiptsPaise === 'number'
        ? Math.max(0, Math.round(input.cashReceiptsPaise))
        : toPaise(input.cashReceipts ?? 0);
    grossReceiptsPaise = digitalReceiptsPaise + cashReceiptsPaise;
    cashWithinFivePct =
      grossReceiptsPaise === 0 ? true : cashReceiptsPaise * 100 <= grossReceiptsPaise * 5;
    cashSharePct =
      grossReceiptsPaise > 0
        ? Number(((cashReceiptsPaise / grossReceiptsPaise) * 100).toFixed(2))
        : 0;
    digitalReceiptShare =
      grossReceiptsPaise > 0
        ? Number(((digitalReceiptsPaise / grossReceiptsPaise) * 100).toFixed(2))
        : 100;
  } else {
    grossReceiptsPaise =
      typeof input.grossReceiptsPaise === 'number'
        ? Math.max(0, Math.round(input.grossReceiptsPaise))
        : toPaise(input.grossReceipts ?? 0);
    const rawDigitalPct = Number(
      input.digitalReceiptShare ?? (input.isDigital === false ? 0 : 95)
    );
    digitalReceiptShare = Number.isFinite(rawDigitalPct)
      ? Math.min(100, Math.max(0, rawDigitalPct))
      : 95;
    cashSharePct = Number((100 - digitalReceiptShare).toFixed(2));
    cashWithinFivePct = digitalReceiptShare >= 95;
    digitalReceiptsPaise = Math.round((grossReceiptsPaise * digitalReceiptShare) / 100);
    cashReceiptsPaise = grossReceiptsPaise - digitalReceiptsPaise;
  }

  const actualExpensesPaise =
    typeof input.actualExpensesPaise === 'number'
      ? Math.max(0, Math.round(input.actualExpensesPaise))
      : toPaise(input.actualExpenses ?? 0);

  const otherIncomePaise =
    typeof input.otherIncomePaise === 'number'
      ? Math.max(0, Math.round(input.otherIncomePaise))
      : toPaise(input.otherIncome ?? 0);

  const limitRupees = cashWithinFivePct ? 7500000 : 5000000;
  const limitPaise = limitRupees * 100;
  const eligible44ADA = residentialStatus === 'resident' && grossReceiptsPaise <= limitPaise;

  const deemedProfitPaise = Math.round(grossReceiptsPaise * 0.5);
  const actualNetProfitPaise = Math.max(0, grossReceiptsPaise - actualExpensesPaise);
  const effectiveBusinessIncomePaise = eligible44ADA
    ? deemedProfitPaise
    : actualNetProfitPaise;

  const caps = config.oldRegime.deductionCapsPaise;
  const eligible80CPaise = Math.min(toPaise(input.section80C ?? 0), caps.section80C);
  const max80D = ageGroup === 'general' ? caps.section80DGeneral : caps.section80DSenior;
  const eligible80DPaise = Math.min(toPaise(input.section80D ?? 0), max80D);

  const presumptiveNew = computeRegimeTax({
    grossTotalIncomePaise: deemedProfitPaise + otherIncomePaise,
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
  });
  const presumptiveOld = computeRegimeTax({
    grossTotalIncomePaise: deemedProfitPaise + otherIncomePaise,
    regime: 'old',
    taxYear,
    ageGroup,
    residentialStatus,
    eligible80CPaise,
    eligible80DPaise,
  });

  const actualNew = computeRegimeTax({
    grossTotalIncomePaise: actualNetProfitPaise + otherIncomePaise,
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
  });
  const actualOld = computeRegimeTax({
    grossTotalIncomePaise: actualNetProfitPaise + otherIncomePaise,
    regime: 'old',
    taxYear,
    ageGroup,
    residentialStatus,
    eligible80CPaise,
    eligible80DPaise,
  });

  const presumptiveActive = regime === 'old' ? presumptiveOld : presumptiveNew;
  const actualActive = regime === 'old' ? actualOld : actualNew;

  const recommendedBasis =
    eligible44ADA && presumptiveActive.totalTaxPayablePaise <= actualActive.totalTaxPayablePaise
      ? 'presumptive_44ada'
      : 'actual_books';

  let reason = '';
  if (residentialStatus !== 'resident') {
    reason =
      'Non-residents are disqualified from presumptive taxation under Section 44ADA / Section 58; regular books apply.';
  } else if (eligible44ADA) {
    reason = `Gross receipts are within the ₹${(limitRupees / 100000).toFixed(0)}L Section 44ADA limit (${digitalReceiptShare}% digital, ${cashSharePct}% cash).`;
  } else {
    reason = `Gross receipts exceed the ₹${(limitRupees / 100000).toFixed(0)}L Section 44ADA threshold (${cashSharePct}% cash receipts); regular books and audit rules apply.`;
  }

  return {
    taxYear,
    assessmentYear: config.assessmentYear,
    regime,
    residentialStatus,
    recommendedBasis,
    eligibility: {
      eligible: eligible44ADA,
      isEligible: eligible44ADA,
      grossReceiptsPaise,
      digitalReceiptsPaise,
      cashReceiptsPaise,
      applicableLimitPaise: limitPaise,
      applicableTurnoverLimitPaise: limitPaise,
      digitalReceiptShare,
      cashSharePct,
      reason,
    },
    receiptsBreakdown: {
      grossReceiptsPaise,
      digitalReceiptsPaise,
      cashReceiptsPaise,
      minimumPresumptiveProfitPaise: deemedProfitPaise,
      actualNetProfitPaise,
      effectiveBusinessIncomePaise,
      methodApplied: eligible44ADA ? 'presumptive_44ada' : 'regular_books_mandatory',
    },
    taxComputation: {
      newRegime: eligible44ADA ? presumptiveNew : actualNew,
      oldRegime: eligible44ADA ? presumptiveOld : actualOld,
    },
    presumptive: {
      deemedProfitRate: 0.5,
      deemedProfitPaise,
      taxableIncomePaise: presumptiveActive.taxableIncomePaise,
      rawSlabTaxPaise: presumptiveActive.rawSlabTaxPaise,
      rebatePaise: presumptiveActive.rebatePaise,
      marginalReliefPaise: presumptiveActive.marginalReliefPaise,
      surchargePaise: presumptiveActive.surchargePaise,
      cessPaise: presumptiveActive.cessPaise,
      totalTaxPayablePaise: presumptiveActive.totalTaxPayablePaise,
    },
    actualBooks: {
      grossReceiptsPaise,
      actualExpensesPaise,
      netProfitPaise: actualNetProfitPaise,
      taxableIncomePaise: actualActive.taxableIncomePaise,
      rawSlabTaxPaise: actualActive.rawSlabTaxPaise,
      rebatePaise: actualActive.rebatePaise,
      marginalReliefPaise: actualActive.marginalReliefPaise,
      surchargePaise: actualActive.surchargePaise,
      cessPaise: actualActive.cessPaise,
      totalTaxPayablePaise: actualActive.totalTaxPayablePaise,
    },
  };
}

export default calculateFreelancerTax;
