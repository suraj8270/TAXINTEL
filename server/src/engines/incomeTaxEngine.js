import { toPaise, percentOfPaise } from './moneyUtils.js';
import { getTaxConfig } from '../config/taxRules/taxYear2026_27.js';

export const METRO_HRA_CITIES = new Set(['mumbai', 'delhi', 'kolkata', 'chennai']);

export function normalizeResidentialStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'non_resident' || s === 'nri') return 'non_resident';
  if (s === 'rnor') return 'rnor';
  return 'resident';
}

export function isMetroCityHra(hraCity, isMetroFlag = false) {
  if (hraCity !== undefined && hraCity !== null && String(hraCity).trim() !== '') {
    return METRO_HRA_CITIES.has(String(hraCity).trim().toLowerCase());
  }
  return Boolean(isMetroFlag);
}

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
 * Computes tax for a single regime with statutory slabs, optional special-rate capital gains,
 * Sec 87A/156 rebate (residents & RNOR), rebate marginal relief, surcharge,
 * surcharge marginal relief, and 4% H&E Cess.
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
  stcg111APaise = 0,
  ltcg112APaise = 0,
}) {
  const config = getTaxConfig(taxYear);
  const normStatus = normalizeResidentialStatus(residentialStatus);
  // Both ROR and RNOR are resident individuals eligible for Sec 87A / 156 rebate
  const isResidentForRebate = normStatus === 'resident' || normStatus === 'rnor';
  const regimeConfig = regime === 'old' ? config.oldRegime : config.newRegime;
  const slabs =
    regime === 'old'
      ? config.oldRegime.slabsByAgeGroup[ageGroup] || config.oldRegime.slabsByAgeGroup.general
      : config.newRegime.slabs;

  const gross = Math.max(0, Math.round(grossTotalIncomePaise));
  const safeStcg111A = Math.max(0, Math.round(stcg111APaise));
  const safeLtcg112A = Math.max(0, Math.round(ltcg112APaise));
  const specialCapGainsPaise = safeStcg111A + safeLtcg112A;
  const normalGrossPaise = Math.max(0, gross - specialCapGainsPaise);

  // Deductions only reduce normal-slab income (not special-rate capital gains u/s 111A/112A)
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
  const deductionsAppliedPaise = Math.min(normalGrossPaise, maxAllowedDeduction);
  const normalTaxableIncomePaise = Math.max(0, normalGrossPaise - deductionsAppliedPaise);
  const taxableIncomePaise = normalTaxableIncomePaise + specialCapGainsPaise;

  // 1. Progressive slab tax on normal income
  const { baseTaxPaise: rawSlabTaxPaise, slabBreakdown } = computeProgressiveSlabTaxPaise(
    normalTaxableIncomePaise,
    slabs
  );

  // 1b. Special-rate Capital Gains tax (STCG 111A @ 20%, LTCG 112A @ 12.5% above ₹1.25L post-Budget 2024)
  const stcg111ARate = 20;
  const ltcg112AExemptionPaise = toPaise(125000);
  const taxableLtcg112APaise = Math.max(0, safeLtcg112A - ltcg112AExemptionPaise);
  const stcg111ATaxPaise = percentOfPaise(safeStcg111A, stcg111ARate);
  const ltcg112ATaxPaise = percentOfPaise(taxableLtcg112APaise, 12.5);
  const specialCapGainsTaxPaise = stcg111ATaxPaise + ltcg112ATaxPaise;

  // 2. Section 87A (FY 2024-25, 2025-26) / Section 156 (FY 2026-27) Rebate & Marginal Relief
  // Rebate applies strictly to normal-slab income for resident & RNOR individuals
  let rebatePaise = 0;
  let rebateMarginalReliefPaise = 0;
  const rebateRule = regimeConfig.rebate;

  if (!rebateRule.residentOnly || isResidentForRebate) {
    if (normalTaxableIncomePaise <= rebateRule.maxTaxableIncomePaise) {
      rebatePaise = Math.min(rawSlabTaxPaise, rebateRule.maxRebatePaise);
    } else if (rebateRule.marginalReliefApplicable) {
      const excessOverThreshold = normalTaxableIncomePaise - rebateRule.maxTaxableIncomePaise;
      if (rawSlabTaxPaise > excessOverThreshold) {
        rebateMarginalReliefPaise = rawSlabTaxPaise - excessOverThreshold;
      }
    }
  }

  const normalTaxAfterRebatePaise = Math.max(
    0,
    rawSlabTaxPaise - rebatePaise - rebateMarginalReliefPaise
  );
  const taxAfterRebatePaise = normalTaxAfterRebatePaise + specialCapGainsTaxPaise;

  // 3. Surcharge & Surcharge Marginal Relief
  const surchargeRatePercent = getApplicableSurchargeRate(
    taxableIncomePaise,
    config.surchargeBrackets,
    regimeConfig.maxSurchargePercent
  );

  // Surcharge on STCG 111A / LTCG 112A is capped at 15% under Indian tax law
  const capGainsSurchargeRate = Math.min(surchargeRatePercent, 15);
  let rawSurchargePaise =
    percentOfPaise(normalTaxAfterRebatePaise, surchargeRatePercent) +
    percentOfPaise(specialCapGainsTaxPaise, capGainsSurchargeRate);
  let surchargeMarginalReliefPaise = 0;

  if (surchargeRatePercent > 0) {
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

    // Approximate income split at threshold: preserve special-rate CG first up to threshold (15% surcharge cap)
    const cgAtThreshold = Math.min(specialCapGainsPaise, crossedThresholdPaise);
    const normalAtThreshold = Math.max(0, crossedThresholdPaise - cgAtThreshold);
    const { baseTaxPaise: normalTaxAtThreshold } = computeProgressiveSlabTaxPaise(
      normalAtThreshold,
      slabs
    );
    const cgTaxAtThreshold =
      specialCapGainsPaise > 0
        ? Math.round((specialCapGainsTaxPaise * cgAtThreshold) / specialCapGainsPaise)
        : 0;
    const prevCgSurchargeRate = Math.min(prevBracketRate, 15);
    const surchargeAtThreshold =
      percentOfPaise(normalTaxAtThreshold, prevBracketRate) +
      percentOfPaise(cgTaxAtThreshold, prevCgSurchargeRate);
    const maxTotalBeforeCess =
      normalTaxAtThreshold +
      cgTaxAtThreshold +
      surchargeAtThreshold +
      (taxableIncomePaise - crossedThresholdPaise);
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
    standardDeductionPaise: Math.min(normalGrossPaise, standardDeductionPaise),
    hraExemptionPaise: regime === 'old' ? hraExemptionPaise : 0,
    eligible80CPaise: regime === 'old' ? eligible80CPaise : 0,
    eligible80DPaise: regime === 'old' ? eligible80DPaise : 0,
    eligible80CCD1BPaise: regime === 'old' ? eligible80CCD1BPaise : 0,
    eligible24BPaise: regime === 'old' ? eligible24BPaise : 0,
    otherOldDeductionsPaise: regime === 'old' ? otherOldDeductionsPaise : 0,
    deductionsAppliedPaise,
    normalTaxableIncomePaise,
    taxableIncomePaise,
    rawSlabTaxPaise,
    specialCapGainsTaxPaise,
    stcg111ATaxPaise,
    ltcg112ATaxPaise,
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
 * Computes detailed HRA exemption under Section 10(13A) / Rule 2A (Old Regime only).
 */
export function calculateHraExemptionBreakdown({
  basicSalaryPaise = 0,
  hraReceivedPaise = 0,
  rentPaidPaise = 0,
  isMetro = false,
  hraCity = '',
}) {
  const metro = isMetroCityHra(hraCity, isMetro);
  const percentApplied = metro ? 50 : 40;
  if (basicSalaryPaise <= 0 || hraReceivedPaise <= 0 || rentPaidPaise <= 0) {
    return {
      isMetro: metro,
      hraCity: hraCity || (metro ? 'metro' : 'non_metro'),
      percentApplied,
      actualHraPaise: Math.max(0, hraReceivedPaise),
      rentMinusTenPctBasicPaise: 0,
      salaryPercentCapPaise: 0,
      exemptAmountPaise: 0,
    };
  }
  const rentExcessOverTenPct = Math.max(0, rentPaidPaise - Math.round(basicSalaryPaise * 0.1));
  const salaryCap = Math.round(basicSalaryPaise * (metro ? 0.5 : 0.4));
  const exemptAmountPaise = Math.max(0, Math.min(hraReceivedPaise, rentExcessOverTenPct, salaryCap));
  return {
    isMetro: metro,
    hraCity: hraCity || (metro ? 'metro' : 'non_metro'),
    percentApplied,
    actualHraPaise: hraReceivedPaise,
    rentMinusTenPctBasicPaise: rentExcessOverTenPct,
    salaryPercentCapPaise: salaryCap,
    exemptAmountPaise,
  };
}

export function calculateHraExemptionPaise(params = {}) {
  return calculateHraExemptionBreakdown(params).exemptAmountPaise;
}

function toSignedPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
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
  const residentialStatus = normalizeResidentialStatus(input.residentialStatus);
  const employmentCategory = input.employmentCategory || 'salaried';

  // === ALL 5 HEADS OF INCOME ===
  // 1. Salaries
  const salaryPaise =
    typeof input.salaryIncomePaise === 'number'
      ? Math.max(0, Math.round(input.salaryIncomePaise))
      : toPaise(input.salaryIncome ?? 0);

  // 2. Income from House Property (supports negative loss up to ₹2L set-off in Old Regime only)
  const rawHousePropertyPaise =
    typeof input.housePropertyIncomePaise === 'number'
      ? Math.round(input.housePropertyIncomePaise)
      : toSignedPaise(input.housePropertyIncome ?? 0);
  const housePropertyOldPaise = Math.max(-toPaise(200000), rawHousePropertyPaise);
  const housePropertyNewPaise = Math.max(0, rawHousePropertyPaise);

  // 3. Profits and Gains from Business or Profession (PGBP)
  const businessIncomePaise =
    typeof input.businessIncomePaise === 'number'
      ? Math.max(0, Math.round(input.businessIncomePaise))
      : toPaise(input.businessIncome ?? 0);

  // 4. Capital Gains (supports split STCG 111A, LTCG 112A, Other CG, or simple capitalGainsIncome)
  const stcg111APaise = toPaise(input.stcg111A ?? 0);
  const ltcg112APaise = toPaise(input.ltcg112A ?? 0);
  const otherCapGainsPaise = toPaise(
    input.otherCapitalGains ?? (stcg111APaise === 0 && ltcg112APaise === 0 ? input.capitalGainsIncome ?? 0 : 0)
  );
  const capitalGainsTotalPaise = stcg111APaise + ltcg112APaise + otherCapGainsPaise;

  // 5. Income from Other Sources
  const otherIncomePaise =
    typeof input.otherIncomePaise === 'number'
      ? Math.max(0, Math.round(input.otherIncomePaise))
      : toPaise(input.otherIncome ?? 0);

  const grossOldTotalIncomePaise = Math.max(
    0,
    salaryPaise + housePropertyOldPaise + businessIncomePaise + capitalGainsTotalPaise + otherIncomePaise
  );
  const grossNewTotalIncomePaise = Math.max(
    0,
    salaryPaise + housePropertyNewPaise + businessIncomePaise + capitalGainsTotalPaise + otherIncomePaise
  );
  // Keep backward-compatible grossTotalIncomePaise based on preferred/new head total
  const grossTotalIncomePaise =
    preferredRegime === 'old' ? grossOldTotalIncomePaise : grossNewTotalIncomePaise;

  // Standard deduction u/s 16(ia) / Sec 19 applies ONLY against Salary income (cannot exceed salary)
  const isSalaried = salaryPaise > 0 && employmentCategory !== 'business';
  const newStdDeductionPaise = isSalaried
    ? Math.min(salaryPaise, config.newRegime.standardDeductionSalariedPaise)
    : 0;
  const oldStdDeductionPaise = isSalaried
    ? Math.min(salaryPaise, config.oldRegime.standardDeductionSalariedPaise)
    : 0;

  // Old Regime HRA Exemption (City dropdown -> Rule 2A 50%/40%)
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
  const hraBreakdown = calculateHraExemptionBreakdown({
    basicSalaryPaise,
    hraReceivedPaise,
    rentPaidPaise,
    isMetro: Boolean(input.isMetro),
    hraCity: input.hraCity || '',
  });
  const hraExemptionPaise = hraBreakdown.exemptAmountPaise;

  // Old Regime Chapter VI-A caps from config
  const caps = config.oldRegime.deductionCapsPaise;
  const eligible80CPaise = Math.min(toPaise(input.section80C ?? 0), caps.section80C);
  const max80D =
    ageGroup === 'general' ? caps.section80DGeneral : caps.section80DSenior;
  const eligible80DPaise = Math.min(toPaise(input.section80D ?? 0), max80D);
  const eligible80CCD1BPaise = Math.min(toPaise(input.nps80CCD1B ?? 0), caps.section80CCD1B);
  // Prevent double-counting: negative House Property loss and Sec 24(b) self-occupied interest share one combined ₹2L Old Regime cap
  const hpLossAlreadyClaimedPaise = Math.max(0, -housePropertyOldPaise);
  const remaining24BCapPaise = Math.max(0, toPaise(200000) - hpLossAlreadyClaimedPaise);
  const eligible24BPaise = Math.min(toPaise(input.homeLoanInterest24B ?? 0), remaining24BCapPaise);

  // Custom "Other Deductions" array: [{ section: '80E', amount: 20000 }, ...]
  const customDeductions = Array.isArray(input.otherDeductions)
    ? input.otherDeductions
        .map((row) => ({
          section: String(row?.section || '').trim().slice(0, 32) || 'Other',
          amountPaise: toPaise(row?.amount ?? 0),
        }))
        .filter((row) => row.amountPaise > 0)
    : [];
  const otherOldDeductionsPaise = customDeductions.reduce((s, r) => s + r.amountPaise, 0);

  const newRegime = computeRegimeTax({
    grossTotalIncomePaise: grossNewTotalIncomePaise,
    regime: 'new',
    taxYear,
    ageGroup,
    residentialStatus,
    standardDeductionPaise: newStdDeductionPaise,
    stcg111APaise,
    ltcg112APaise,
  });

  const oldRegime = computeRegimeTax({
    grossTotalIncomePaise: grossOldTotalIncomePaise,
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
    otherOldDeductionsPaise,
    stcg111APaise,
    ltcg112APaise,
  });

  const recommendedRegime =
    newRegime.totalTaxPayablePaise <= oldRegime.totalTaxPayablePaise ? 'new' : 'old';
  const savingsPaise = Math.abs(
    newRegime.totalTaxPayablePaise - oldRegime.totalTaxPayablePaise
  );

  return {
    taxYear,
    financialYear: taxYear,
    assessmentYear: config.assessmentYear,
    legislation: config.legislation,
    sectionMapping: config.sectionMapping,
    ageGroup,
    residentialStatus,
    headsBreakdown: {
      salaryPaise,
      housePropertyPaise: rawHousePropertyPaise,
      housePropertyOldPaise,
      housePropertyNewPaise,
      businessIncomePaise,
      stcg111APaise,
      ltcg112APaise,
      otherCapGainsPaise,
      capitalGainsTotalPaise,
      otherIncomePaise,
      grossOldTotalIncomePaise,
      grossNewTotalIncomePaise,
    },
    customDeductions,
    hraBreakdown,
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
