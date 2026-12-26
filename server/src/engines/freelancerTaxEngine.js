import { toPaise } from './moneyUtils.js';
import { getTaxConfig } from '../config/taxRules/taxYear2026_27.js';
import { computeRegimeTax, normalizeResidentialStatus } from './incomeTaxEngine.js';

export function calculateFreelancerTax(input = {}) {
  const taxYear = ['2024-25', '2025-26', '2026-27'].includes(input.taxYear)
    ? input.taxYear
    : '2026-27';
  const config = getTaxConfig(taxYear);
  const regime = input.regime === 'old' ? 'old' : 'new';
  const ageGroup = ['general', 'senior_60_79', 'super_senior_80_plus'].includes(input.ageGroup)
    ? input.ageGroup
    : 'general';
  const residentialStatus = normalizeResidentialStatus(input.residentialStatus);
  const isResident = residentialStatus === 'resident' || residentialStatus === 'rnor';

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

  // Additional income heads (optional alongside PGBP receipts)
  const salaryIncomePaise = toPaise(input.salaryIncome ?? 0);
  const rawHouseProperty = Number(input.housePropertyIncome ?? 0);
  const housePropertyPaise = Number.isFinite(rawHouseProperty) ? Math.round(rawHouseProperty * 100) : 0;
  const capitalGainsPaise = toPaise(input.capitalGainsIncome ?? 0);
  const otherIncomePaise =
    typeof input.otherIncomePaise === 'number'
      ? Math.max(0, Math.round(input.otherIncomePaise))
      : toPaise(input.otherIncome ?? 0);

  const extraOldIncomePaise =
    salaryIncomePaise +
    Math.max(-toPaise(200000), housePropertyPaise) +
    capitalGainsPaise +
    otherIncomePaise;
  const extraNewIncomePaise =
    salaryIncomePaise + Math.max(0, housePropertyPaise) + capitalGainsPaise + otherIncomePaise;

  const limitRupees = cashWithinFivePct ? 7500000 : 5000000;
  const limitPaise = limitRupees * 100;
  const eligible44ADA = isResident && grossReceiptsPaise <= limitPaise;

  const deemedProfitPaise = Math.round(grossReceiptsPaise * 0.5);
  const actualNetProfitPaise = Math.max(0, grossReceiptsPaise - actualExpensesPaise);
  const effectiveBusinessIncomePaise = eligible44ADA
    ? deemedProfitPaise
    : actualNetProfitPaise;

  // Standard deduction u/s 16(ia) / Sec 19 applies ONLY against Salary income (capped at salary)
  const newStdDeductionPaise =
    salaryIncomePaise > 0
      ? Math.min(salaryIncomePaise, config.newRegime.standardDeductionSalariedPaise)
      : 0;
  const oldStdDeductionPaise =
    salaryIncomePaise > 0
      ? Math.min(salaryIncomePaise, config.oldRegime.standardDeductionSalariedPaise)
      : 0;

  const caps = config.oldRegime.deductionCapsPaise;
  const eligible80CPaise = Math.min(toPaise(input.section80C ?? 0), caps.section80C);
  const max80D = ageGroup === 'general' ? caps.section80DGeneral : caps.section80DSenior;
  const eligible80DPaise = Math.min(toPaise(input.section80D ?? 0), max80D);
  const eligible80CCD1BPaise = Math.min(toPaise(input.nps80CCD1B ?? 0), caps.section80CCD1B);
  const hpLossClaimedPaise = Math.max(0, -Math.max(-toPaise(200000), housePropertyPaise));
  const remaining24BCapPaise = Math.max(0, toPaise(200000) - hpLossClaimedPaise);
  const eligible24BPaise = Math.min(toPaise(input.homeLoanInterest24B ?? 0), remaining24BCapPaise);
  const otherOldDeductionsPaise = Array.isArray(input.otherDeductions)
    ? input.otherDeductions.reduce((s, r) => s + toPaise(r?.amount ?? 0), 0)
    : 0;

  const presumptiveNew = computeRegimeTax({
    grossTotalIncomePaise: Math.max(0, deemedProfitPaise + extraNewIncomePaise),
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: newStdDeductionPaise,
  });
  const presumptiveOld = computeRegimeTax({
    grossTotalIncomePaise: Math.max(0, deemedProfitPaise + extraOldIncomePaise),
    regime: 'old',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: oldStdDeductionPaise,
    eligible80CPaise,
    eligible80DPaise,
    eligible80CCD1BPaise,
    eligible24BPaise,
    otherOldDeductionsPaise,
  });

  const actualNew = computeRegimeTax({
    grossTotalIncomePaise: Math.max(0, actualNetProfitPaise + extraNewIncomePaise),
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: newStdDeductionPaise,
  });
  const actualOld = computeRegimeTax({
    grossTotalIncomePaise: Math.max(0, actualNetProfitPaise + extraOldIncomePaise),
    regime: 'old',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: oldStdDeductionPaise,
    eligible80CPaise,
    eligible80DPaise,
    eligible80CCD1BPaise,
    eligible24BPaise,
    otherOldDeductionsPaise,
  });

  const presumptiveActive = regime === 'old' ? presumptiveOld : presumptiveNew;
  const actualActive = regime === 'old' ? actualOld : actualNew;

  const recommendedBasis =
    eligible44ADA && presumptiveActive.totalTaxPayablePaise <= actualActive.totalTaxPayablePaise
      ? 'presumptive_44ada'
      : 'actual_books';

  let reason = '';
  if (!isResident) {
    reason =
      'Non-residents (NRI) are disqualified from presumptive taxation under Section 44ADA / Section 58; regular books apply.';
  } else if (eligible44ADA) {
    reason = `Gross receipts are within the ₹${(limitRupees / 100000).toFixed(0)}L Section 44ADA limit (${digitalReceiptShare}% digital, ${cashSharePct}% cash).`;
  } else {
    reason = `Gross receipts exceed the ₹${(limitRupees / 100000).toFixed(0)}L Section 44ADA threshold (${cashSharePct}% cash receipts); regular books and audit rules apply.`;
  }

  return {
    taxYear,
    financialYear: taxYear,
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
    headsBreakdown: {
      salaryIncomePaise,
      housePropertyPaise,
      businessPresumptivePaise: deemedProfitPaise,
      businessActualPaise: actualNetProfitPaise,
      capitalGainsPaise,
      otherIncomePaise,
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
