import { toPaise, percentOfPaise } from './moneyUtils.js';
import { getTaxConfig } from '../config/taxRules/taxYear2026_27.js';

/**
 * Computes progressive slab tax in integer paise using configured slab array.
 */
export function computeProgressiveSlabTaxPaise(taxableIncomePaise, slabs) {
  const income = Math.max(0, Math.round(taxableIncomePaise));
  let totalTaxPaise = 0;
  const breakdown = [];

  for (const slab of slabs) {
    const min = slab.minPaise;
    const max = slab.maxPaise === null ? Infinity : slab.maxPaise;
    if (income <= min) {
      breakdown.push({
        label: slab.label,
        ratePercent: slab.ratePercent,
        taxableInSlabPaise: 0,
        taxPaise: 0,
      });
      continue;
    }

    const taxableInSlab = Math.min(income, max) - min;
    const taxInSlab = percentOfPaise(taxableInSlab, slab.ratePercent);
    totalTaxPaise += taxInSlab;
    breakdown.push({
      label: slab.label,
      ratePercent: slab.ratePercent,
      taxableInSlabPaise: taxableInSlab,
      taxPaise: taxInSlab,
    });
  }

  return { baseTaxPaise: totalTaxPaise, slabBreakdown: breakdown };
}

/**
 * Computes applicable surcharge rate based on taxable income and regime cap.
 */
function getApplicableSurchargeRate(taxableIncomePaise, surchargeBrackets, maxSurchargePercent) {
  let rate = 0;
  for (const bracket of surchargeBrackets) {
    if (taxableIncomePaise > bracket.thresholdPaise) {
      rate = bracket.ratePercent;
    }
  }
  return Math.min(rate, maxSurchargePercent);
}

/**
 * Computes tax for a single regime with statutory slabs, Sec 87A/156 rebate,
 * rebate marginal relief, surcharge, surcharge marginal relief, and 4% H&E Cess.
 */
export function computeRegimeTax({
  grossTotalIncomePaise,
  regime,
  taxYear = '2026-27',
  ageGroup = 'general',
  residentialStatus = 'resident',
  standardDeductionPaise = 0,
  hraExemptionPaise = 0,
  eligible80CPaise = 0,
  eligible80DPaise = 0,
  eligible80CCD1BPaise = 0,
  eligible24BPaise = 0,
  otherOldDeductionsPaise = 0,
}) {
  const config = getTaxConfig(taxYear);
  const isResident = residentialStatus === 'resident';
  const regimeConfig = regime === 'old' ? config.oldRegime : config.newRegime;
  const slabs =
    regime === 'old'
      ? config.oldRegime.slabsByAgeGroup[ageGroup] || config.oldRegime.slabsByAgeGroup.general
      : config.newRegime.slabs;

  const gross = Math.max(0, Math.round(grossTotalIncomePaise));

  // Total deductions allowed per regime
  const chapterVIADeductionsPaise =
    regime === 'old'
      ? hraExemptionPaise +
        eligible80CPaise +
        eligible80DPaise +
        eligible80CCD1BPaise +
        eligible24BPaise +
        otherOldDeductionsPaise
      : 0;

  const maxAllowedDeduction = standardDeductionPaise + chapterVIADeductionsPaise;
  const deductionsAppliedPaise = Math.min(gross, maxAllowedDeduction);
  const taxableIncomePaise = Math.max(0, gross - deductionsAppliedPaise);

  // 1. Slab tax before rebate
  const { baseTaxPaise: rawSlabTaxPaise, slabBreakdown } = computeProgressiveSlabTaxPaise(
    taxableIncomePaise,
    slabs
  );

  // 2. Section 87A (FY 2024-25, 2025-26) / Section 156 (TY 2026-27) Rebate & Marginal Relief
  let rebatePaise = 0;
  let rebateMarginalReliefPaise = 0;
  const rebateRule = regimeConfig.rebate;

  if (!rebateRule.residentOnly || isResident) {
    if (taxableIncomePaise <= rebateRule.maxTaxableIncomePaise) {
      rebatePaise = Math.min(rawSlabTaxPaise, rebateRule.maxRebatePaise);
    } else if (rebateRule.marginalReliefApplicable) {
      const excessOverThreshold = taxableIncomePaise - rebateRule.maxTaxableIncomePaise;
      if (rawSlabTaxPaise > excessOverThreshold) {
        rebateMarginalReliefPaise = rawSlabTaxPaise - excessOverThreshold;
      }
    }
  }

  const taxAfterRebatePaise = Math.max(
    0,
    rawSlabTaxPaise - rebatePaise - rebateMarginalReliefPaise
  );

  // 3. Surcharge & Surcharge Marginal Relief
  const surchargeRatePercent = getApplicableSurchargeRate(
    taxableIncomePaise,
    config.surchargeBrackets,
    regimeConfig.maxSurchargePercent
  );

  let rawSurchargePaise = percentOfPaise(taxAfterRebatePaise, surchargeRatePercent);
  let surchargeMarginalReliefPaise = 0;

  if (surchargeRatePercent > 0) {
    // Find the highest crossed threshold
    let crossedThresholdPaise = 0;
    let prevBracketRate = 0;
    for (const bracket of config.surchargeBrackets) {
      if (taxableIncomePaise > bracket.thresholdPaise) {
        crossedThresholdPaise = bracket.thresholdPaise;
      } else {
        break;
      }
    }
    for (const bracket of config.surchargeBrackets) {
      if (bracket.thresholdPaise < crossedThresholdPaise) {
        prevBracketRate = Math.min(bracket.ratePercent, regimeConfig.maxSurchargePercent);
      }
    }

    const { baseTaxPaise: taxAtThreshold } = computeProgressiveSlabTaxPaise(
      crossedThresholdPaise,
      slabs
    );
    const surchargeAtThreshold = percentOfPaise(taxAtThreshold, prevBracketRate);
    const maxTotalBeforeCess =
      taxAtThreshold + surchargeAtThreshold + (taxableIncomePaise - crossedThresholdPaise);
    const actualTotalBeforeCess = taxAfterRebatePaise + rawSurchargePaise;

    if (actualTotalBeforeCess > maxTotalBeforeCess) {
      surchargeMarginalReliefPaise = actualTotalBeforeCess - maxTotalBeforeCess;
      rawSurchargePaise = Math.max(0, rawSurchargePaise - surchargeMarginalReliefPaise);
    }
  }

  const totalMarginalReliefPaise = rebateMarginalReliefPaise + surchargeMarginalReliefPaise;
  const taxBeforeCessPaise = taxAfterRebatePaise + rawSurchargePaise;

  // 4. Health & Education Cess (4%)
  const cessPaise = percentOfPaise(taxBeforeCessPaise, config.healthAndEducationCessPercent);
  const totalTaxPayablePaise = taxBeforeCessPaise + cessPaise;

  return {
    regime,
    grossIncomePaise: gross,
    standardDeductionPaise: Math.min(gross, standardDeductionPaise),
    hraExemptionPaise: regime === 'old' ? hraExemptionPaise : 0,
    eligible80CPaise: regime === 'old' ? eligible80CPaise : 0,
    eligible80DPaise: regime === 'old' ? eligible80DPaise : 0,
    eligible80CCD1BPaise: regime === 'old' ? eligible80CCD1BPaise : 0,
    eligible24BPaise: regime === 'old' ? eligible24BPaise : 0,
    deductionsAppliedPaise,
    taxableIncomePaise,
    rawSlabTaxPaise,
    slabBreakdown,
    rebatePaise,
    rebateMarginalReliefPaise,
    surchargeMarginalReliefPaise,
    marginalReliefPaise: totalMarginalReliefPaise,
    baseTaxPaise: taxAfterRebatePaise,
    surchargeRatePercent,
    surchargePaise: rawSurchargePaise,
    taxBeforeCessPaise,
    cessPaise,
    totalTaxPayablePaise,
    effectiveTaxRatePercent:
      gross > 0 ? Number(((totalTaxPayablePaise / gross) * 100).toFixed(2)) : 0,
  };
}

/**
 * Computes HRA exemption under Section 10(13A) / Rule 2A (Old Regime only).
 */
export function calculateHraExemptionPaise({
  basicSalaryPaise = 0,
  hraReceivedPaise = 0,
  rentPaidPaise = 0,
  isMetro = false,
}) {
  if (basicSalaryPaise <= 0 || hraReceivedPaise <= 0 || rentPaidPaise <= 0) {
    return 0;
  }
  const rentExcessOverTenPct = Math.max(0, rentPaidPaise - Math.round(basicSalaryPaise * 0.1));
  const salaryCap = Math.round(basicSalaryPaise * (isMetro ? 0.5 : 0.4));
  return Math.max(0, Math.min(hraReceivedPaise, rentExcessOverTenPct, salaryCap));
}

export function calculateIncomeTax(input = {}) {
  const taxYear = ['2024-25', '2025-26', '2026-27'].includes(input.taxYear)
    ? input.taxYear
    : '2026-27';
  const config = getTaxConfig(taxYear);
  const preferredRegime = input.regime === 'old' ? 'old' : 'new';
  const ageGroup = ['general', 'senior_60_79', 'super_senior_80_plus'].includes(input.ageGroup)
    ? input.ageGroup
    : 'general';
  const residentialStatus = input.residentialStatus === 'non_resident' ? 'non_resident' : 'resident';
  const employmentCategory = input.employmentCategory || 'salaried';

  const salaryPaise =
    typeof input.salaryIncomePaise === 'number'
      ? Math.max(0, Math.round(input.salaryIncomePaise))
      : toPaise(input.salaryIncome ?? 0);

  const otherIncomePaise =
    typeof input.otherIncomePaise === 'number'
      ? Math.max(0, Math.round(input.otherIncomePaise))
      : toPaise(input.otherIncome ?? 0);

  const grossTotalIncomePaise = salaryPaise + otherIncomePaise;

  const isSalaried = salaryPaise > 0 && employmentCategory !== 'business';
  const newStdDeductionPaise = isSalaried ? config.newRegime.standardDeductionSalariedPaise : 0;
  const oldStdDeductionPaise = isSalaried ? config.oldRegime.standardDeductionSalariedPaise : 0;

  // Old Regime HRA Exemption
  const basicSalaryPaise =
    typeof input.basicSalaryPaise === 'number'
      ? Math.max(0, Math.round(input.basicSalaryPaise))
      : toPaise(input.basicSalary ?? 0);
  const hraReceivedPaise =
    typeof input.hraReceivedPaise === 'number'
      ? Math.max(0, Math.round(input.hraReceivedPaise))
      : toPaise(input.hraReceived ?? 0);
  const rentPaidPaise =
    typeof input.rentPaidPaise === 'number'
      ? Math.max(0, Math.round(input.rentPaidPaise))
      : toPaise(input.rentPaid ?? 0);
  const hraExemptionPaise = calculateHraExemptionPaise({
    basicSalaryPaise,
    hraReceivedPaise,
    rentPaidPaise,
    isMetro: Boolean(input.isMetro),
  });

  // Old Regime Chapter VI-A caps from config
  const caps = config.oldRegime.deductionCapsPaise;
  const eligible80CPaise = Math.min(toPaise(input.section80C ?? 0), caps.section80C);
  const max80D =
    ageGroup === 'general' ? caps.section80DGeneral : caps.section80DSenior;
  const eligible80DPaise = Math.min(toPaise(input.section80D ?? 0), max80D);
  const eligible80CCD1BPaise = Math.min(toPaise(input.nps80CCD1B ?? 0), caps.section80CCD1B);
  const eligible24BPaise = Math.min(toPaise(input.homeLoanInterest24B ?? 0), toPaise(200000));

  const newRegime = computeRegimeTax({
    grossTotalIncomePaise,
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: newStdDeductionPaise,
  });

  const oldRegime = computeRegimeTax({
    grossTotalIncomePaise,
    regime: 'old',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: oldStdDeductionPaise,
    hraExemptionPaise,
    eligible80CPaise,
    eligible80DPaise,
    eligible80CCD1BPaise,
    eligible24BPaise,
  });

  const recommendedRegime =
    newRegime.totalTaxPayablePaise <= oldRegime.totalTaxPayablePaise ? 'new' : 'old';
  const savingsPaise = Math.abs(
    newRegime.totalTaxPayablePaise - oldRegime.totalTaxPayablePaise
  );

  return {
    taxYear,
    assessmentYear: config.assessmentYear,
    legislation: config.legislation,
    sectionMapping: config.sectionMapping,
    ageGroup,
    residentialStatus,
    grossTotalIncomePaise,
    preferredRegime,
    recommendedRegime,
    savingsPaise,
    comparison: {
      recommendedRegime,
      savingsPaise,
    },
    newRegime,
    oldRegime,
  };
}

export default calculateIncomeTax;
