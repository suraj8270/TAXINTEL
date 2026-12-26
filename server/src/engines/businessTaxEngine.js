import { toPaise } from './moneyUtils.js';
import { getTaxConfig } from '../config/taxRules/taxYear2026_27.js';
import { computeRegimeTax, normalizeResidentialStatus } from './incomeTaxEngine.js';

export function calculateBusinessPresumptiveTax(input = {}) {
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

  const digitalTurnoverPaise =
    typeof input.digitalTurnoverPaise === 'number'
      ? Math.max(0, Math.round(input.digitalTurnoverPaise))
      : toPaise(input.digitalTurnover ?? 0);

  const cashTurnoverPaise =
    typeof input.cashTurnoverPaise === 'number'
      ? Math.max(0, Math.round(input.cashTurnoverPaise))
      : toPaise(input.cashTurnover ?? 0);

  const totalTurnoverPaise = digitalTurnoverPaise + cashTurnoverPaise;

  // Exact integer comparison for 5% cash threshold (avoids rounding 5.4% down to 5%)
  const cashWithinFivePct =
    totalTurnoverPaise === 0 ? true : cashTurnoverPaise * 100 <= totalTurnoverPaise * 5;
  const cashSharePct =
    totalTurnoverPaise > 0
      ? Number(((cashTurnoverPaise / totalTurnoverPaise) * 100).toFixed(2))
      : 0;
  const digitalSharePct =
    totalTurnoverPaise > 0
      ? Number(((digitalTurnoverPaise / totalTurnoverPaise) * 100).toFixed(2))
      : 100;

  const limitRupees = cashWithinFivePct ? 30000000 : 20000000;
  const limitPaise = limitRupees * 100;
  const eligiblePresumptive = isResident && totalTurnoverPaise <= limitPaise;

  // 6% presumptive profit on digital turnover + 8% on cash turnover
  const digitalPresumptivePaise = Math.round(digitalTurnoverPaise * 0.06);
  const cashPresumptivePaise = Math.round(cashTurnoverPaise * 0.08);
  const presumptiveProfitPaise = digitalPresumptivePaise + cashPresumptivePaise;

  const actualNetProfitPaise =
    typeof input.actualNetProfitPaise === 'number'
      ? Math.max(0, Math.round(input.actualNetProfitPaise))
      : toPaise(input.actualNetProfit ?? 0);

  const otherIncomePaise =
    typeof input.otherIncomePaise === 'number'
      ? Math.max(0, Math.round(input.otherIncomePaise))
      : toPaise(input.otherIncome ?? 0);

  const caps = config.oldRegime.deductionCapsPaise;
  const eligible80CPaise = Math.min(toPaise(input.section80C ?? 0), caps.section80C);
  const max80D = ageGroup === 'general' ? caps.section80DGeneral : caps.section80DSenior;
  const eligible80DPaise = Math.min(toPaise(input.section80D ?? 0), max80D);
  const otherOldDeductionsPaise = Array.isArray(input.otherDeductions)
    ? input.otherDeductions.reduce((s, r) => s + toPaise(r?.amount ?? 0), 0)
    : 0;

  const presumptiveTaxResult = computeRegimeTax({
    grossTotalIncomePaise: presumptiveProfitPaise + otherIncomePaise,
    regime,
    taxYear,
    ageGroup,
    residentialStatus,
    eligible80CPaise,
    eligible80DPaise,
    otherOldDeductionsPaise,
  });

  const actualTaxResult = computeRegimeTax({
    grossTotalIncomePaise: actualNetProfitPaise + otherIncomePaise,
    regime,
    taxYear,
    ageGroup,
    residentialStatus,
    eligible80CPaise,
    eligible80DPaise,
    otherOldDeductionsPaise,
  });

  const recommendedBasis =
    eligiblePresumptive &&
    presumptiveTaxResult.totalTaxPayablePaise <= actualTaxResult.totalTaxPayablePaise
      ? 'presumptive_44ad'
      : 'actual_books';

  let reason = '';
  if (!isResident) {
    reason = 'Non-residents (NRI) are not eligible for presumptive taxation under Section 44AD / Section 58.';
  } else if (eligiblePresumptive) {
    reason = `Total turnover is within the ₹${(limitRupees / 10000000).toFixed(0)}Cr presumptive threshold (${digitalSharePct}% digital, ${cashSharePct}% cash).`;
  } else {
    reason = `Total turnover exceeds the ₹${(limitRupees / 10000000).toFixed(0)}Cr presumptive cap (${cashSharePct}% cash receipts); regular books and tax audit apply.`;
  }

  return {
    taxYear,
    financialYear: taxYear,
    assessmentYear: config.assessmentYear,
    residentialStatus,
    regime,
    recommendedBasis,
    eligibility: {
      eligible: eligiblePresumptive,
      isEligible: eligiblePresumptive,
      totalTurnoverPaise,
      digitalTurnoverPaise,
      cashTurnoverPaise,
      digitalSharePct,
      cashSharePct,
      cashWithinFivePct,
      applicableLimitPaise: limitPaise,
      applicableTurnoverLimitPaise: limitPaise,
      reason,
    },
    turnoverBreakdown: {
      digitalTurnoverPaise,
      cashTurnoverPaise,
      totalTurnoverPaise,
      digitalPresumptivePaise,
      cashPresumptivePaise,
      effectiveBusinessProfitPaise: presumptiveProfitPaise,
    },
    presumptive: {
      digitalRate: 0.06,
      cashRate: 0.08,
      digitalPresumptivePaise,
      cashPresumptivePaise,
      presumptiveProfitPaise,
      taxableIncomePaise: presumptiveTaxResult.taxableIncomePaise,
      rawSlabTaxPaise: presumptiveTaxResult.rawSlabTaxPaise,
      rebatePaise: presumptiveTaxResult.rebatePaise,
      marginalReliefPaise: presumptiveTaxResult.marginalReliefPaise,
      surchargePaise: presumptiveTaxResult.surchargePaise,
      cessPaise: presumptiveTaxResult.cessPaise,
      totalTaxPayablePaise: presumptiveTaxResult.totalTaxPayablePaise,
    },
    actualBooks: {
      netProfitPaise: actualNetProfitPaise,
      taxableIncomePaise: actualTaxResult.taxableIncomePaise,
      rawSlabTaxPaise: actualTaxResult.rawSlabTaxPaise,
      rebatePaise: actualTaxResult.rebatePaise,
      marginalReliefPaise: actualTaxResult.marginalReliefPaise,
      surchargePaise: actualTaxResult.surchargePaise,
      cessPaise: actualTaxResult.cessPaise,
      totalTaxPayablePaise: actualTaxResult.totalTaxPayablePaise,
    },
  };
}

export default calculateBusinessPresumptiveTax;
