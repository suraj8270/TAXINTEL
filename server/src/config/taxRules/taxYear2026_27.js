import { toPaise } from '../../engines/moneyUtils.js';

const SHARED_OLD_REGIME = {
  standardDeductionSalariedPaise: toPaise(50000),
  deductionCapsPaise: {
    section80C: toPaise(150000),
    section80DGeneral: toPaise(25000),
    section80DSenior: toPaise(50000),
    section80CCD1B: toPaise(50000),
  },
  slabsByAgeGroup: {
    general: [
      { minPaise: 0, maxPaise: toPaise(250000), ratePercent: 0, label: 'Up to ₹2,50,000' },
      { minPaise: toPaise(250000), maxPaise: toPaise(500000), ratePercent: 5, label: '₹2,50,001 – ₹5,00,000' },
      { minPaise: toPaise(500000), maxPaise: toPaise(1000000), ratePercent: 20, label: '₹5,00,001 – ₹10,00,000' },
      { minPaise: toPaise(1000000), maxPaise: null, ratePercent: 30, label: 'Above ₹10,00,000' },
    ],
    senior_60_79: [
      { minPaise: 0, maxPaise: toPaise(300000), ratePercent: 0, label: 'Up to ₹3,00,000' },
      { minPaise: toPaise(300000), maxPaise: toPaise(500000), ratePercent: 5, label: '₹3,00,001 – ₹5,00,000' },
      { minPaise: toPaise(500000), maxPaise: toPaise(1000000), ratePercent: 20, label: '₹5,00,001 – ₹10,00,000' },
      { minPaise: toPaise(1000000), maxPaise: null, ratePercent: 30, label: 'Above ₹10,00,000' },
    ],
    super_senior_80_plus: [
      { minPaise: 0, maxPaise: toPaise(500000), ratePercent: 0, label: 'Up to ₹5,00,000' },
      { minPaise: toPaise(500000), maxPaise: toPaise(1000000), ratePercent: 20, label: '₹5,00,001 – ₹10,00,000' },
      { minPaise: toPaise(1000000), maxPaise: null, ratePercent: 30, label: 'Above ₹10,00,000' },
    ],
  },
  rebate: {
    residentOnly: true,
    maxTaxableIncomePaise: toPaise(500000),
    maxRebatePaise: toPaise(12500),
    marginalReliefApplicable: false,
  },
  maxSurchargePercent: 37,
};

const SHARED_PRESUMPTIVE_PROFESSION = {
  standardLimitPaise: toPaise(5000000),
  enhancedLimitPaise: toPaise(7500000),
  maxCashReceiptPercentForEnhancedLimit: 5,
  minPresumptiveProfitPercent: 50,
  eligibleProfessions: [
    { code: 'it_software', label: 'Information Technology / Software Engineering' },
    { code: 'technical_consultancy', label: 'Technical Consultancy / Engineering' },
    { code: 'design_ux', label: 'UI/UX, Product & Interior Design' },
    { code: 'legal', label: 'Legal Profession' },
    { code: 'medical', label: 'Medical & Healthcare Profession' },
    { code: 'accountancy', label: 'Accountancy & Financial Advisory' },
    { code: 'architecture', label: 'Architecture' },
    { code: 'film_media', label: 'Film Artist / Media Production' },
  ],
};

const SHARED_SURCHARGE_BRACKETS = [
  { thresholdPaise: toPaise(5000000), ratePercent: 10 },
  { thresholdPaise: toPaise(10000000), ratePercent: 15 },
  { thresholdPaise: toPaise(20000000), ratePercent: 25 },
  { thresholdPaise: toPaise(50000000), ratePercent: 37 },
];

export const TAX_CONFIG_2024_25 = {
  taxYear: '2024-25',
  assessmentYear: '2025-26',
  legislation: 'Income-tax Act, 1961 (Finance (No. 2) Act, 2024)',
  version: '2024.2.0',
  effectiveDate: '2024-04-01',
  sourceUrl: 'https://incometaxindia.gov.in',
  lastVerifiedDate: '2025-03-31',
  sectionMapping: {
    newRegime: 'Section 115BAC(1A), Income-tax Act, 1961',
    standardDeduction: 'Section 16(ia), Income-tax Act, 1961',
    rebateResident: 'Section 87A, Income-tax Act, 1961 (₹25,000 up to ₹7L)',
    presumptiveProfession: 'Section 44ADA, Income-tax Act, 1961',
  },
  presumptiveProfession: SHARED_PRESUMPTIVE_PROFESSION,
  newRegime: {
    standardDeductionSalariedPaise: toPaise(75000),
    slabs: [
      { minPaise: 0, maxPaise: toPaise(300000), ratePercent: 0, label: 'Up to ₹3,00,000' },
      { minPaise: toPaise(300000), maxPaise: toPaise(700000), ratePercent: 5, label: '₹3,00,001 – ₹7,00,000' },
      { minPaise: toPaise(700000), maxPaise: toPaise(1000000), ratePercent: 10, label: '₹7,00,001 – ₹10,00,000' },
      { minPaise: toPaise(1000000), maxPaise: toPaise(1200000), ratePercent: 15, label: '₹10,00,001 – ₹12,00,000' },
      { minPaise: toPaise(1200000), maxPaise: toPaise(1500000), ratePercent: 20, label: '₹12,00,001 – ₹15,00,000' },
      { minPaise: toPaise(1500000), maxPaise: null, ratePercent: 30, label: 'Above ₹15,00,000' },
    ],
    rebate: {
      residentOnly: true,
      maxTaxableIncomePaise: toPaise(700000),
      maxRebatePaise: toPaise(25000),
      marginalReliefApplicable: true,
    },
    maxSurchargePercent: 25,
  },
  oldRegime: SHARED_OLD_REGIME,
  surchargeBrackets: SHARED_SURCHARGE_BRACKETS,
  healthAndEducationCessPercent: 4,
};

export const TAX_CONFIG_2025_26 = {
  taxYear: '2025-26',
  assessmentYear: '2026-27',
  legislation: 'Income-tax Act, 1961 (Finance Act, 2025)',
  version: '2025.1.0',
  effectiveDate: '2025-04-01',
  sourceUrl: 'https://incometaxindia.gov.in',
  lastVerifiedDate: '2026-03-31',
  sectionMapping: {
    newRegime: 'Section 115BAC(1A), Income-tax Act, 1961',
    standardDeduction: 'Section 16(ia), Income-tax Act, 1961',
    rebateResident: 'Section 87A, Income-tax Act, 1961 (₹60,000 up to ₹12L)',
    presumptiveProfession: 'Section 44ADA, Income-tax Act, 1961',
  },
  presumptiveProfession: SHARED_PRESUMPTIVE_PROFESSION,
  newRegime: {
    standardDeductionSalariedPaise: toPaise(75000),
    slabs: [
      { minPaise: 0, maxPaise: toPaise(400000), ratePercent: 0, label: 'Up to ₹4,00,000' },
      { minPaise: toPaise(400000), maxPaise: toPaise(800000), ratePercent: 5, label: '₹4,00,001 – ₹8,00,000' },
      { minPaise: toPaise(800000), maxPaise: toPaise(1200000), ratePercent: 10, label: '₹8,00,001 – ₹12,00,000' },
      { minPaise: toPaise(1200000), maxPaise: toPaise(1600000), ratePercent: 15, label: '₹12,00,001 – ₹16,00,000' },
      { minPaise: toPaise(1600000), maxPaise: toPaise(2000000), ratePercent: 20, label: '₹16,00,001 – ₹20,00,000' },
      { minPaise: toPaise(2000000), maxPaise: toPaise(2400000), ratePercent: 25, label: '₹20,00,001 – ₹24,00,000' },
      { minPaise: toPaise(2400000), maxPaise: null, ratePercent: 30, label: 'Above ₹24,00,000' },
    ],
    rebate: {
      residentOnly: true,
      maxTaxableIncomePaise: toPaise(1200000),
      maxRebatePaise: toPaise(60000),
      marginalReliefApplicable: true,
    },
    maxSurchargePercent: 25,
  },
  oldRegime: SHARED_OLD_REGIME,
  surchargeBrackets: SHARED_SURCHARGE_BRACKETS,
  healthAndEducationCessPercent: 4,
};

export const TAX_CONFIG_2026_27 = {
  taxYear: '2026-27',
  assessmentYear: '2027-28',
  legislation: 'Income-tax Act, 2025 (Effective 1 April 2026)',
  version: '2026.1.0',
  effectiveDate: '2026-04-01',
  sourceUrl: 'https://incometaxindia.gov.in',
  lastVerifiedDate: '2026-04-01',
  sectionMapping: {
    newRegime: 'Section 202, Income-tax Act, 2025 (Corresponding to legacy Sec 115BAC)',
    standardDeduction: 'Section 19, Income-tax Act, 2025 (Corresponding to legacy Sec 16(ia))',
    rebateResident: 'Section 156, Income-tax Act, 2025 (Corresponding to legacy Sec 87A)',
    presumptiveProfession: 'Section 58, Income-tax Act, 2025 (Corresponding to legacy Sec 44ADA)',
  },
  presumptiveProfession: SHARED_PRESUMPTIVE_PROFESSION,
  newRegime: {
    standardDeductionSalariedPaise: toPaise(75000),
    slabs: [
      { minPaise: 0, maxPaise: toPaise(400000), ratePercent: 0, label: 'Up to ₹4,00,000' },
      { minPaise: toPaise(400000), maxPaise: toPaise(800000), ratePercent: 5, label: '₹4,00,001 – ₹8,00,000' },
      { minPaise: toPaise(800000), maxPaise: toPaise(1200000), ratePercent: 10, label: '₹8,00,001 – ₹12,00,000' },
      { minPaise: toPaise(1200000), maxPaise: toPaise(1600000), ratePercent: 15, label: '₹12,00,001 – ₹16,00,000' },
      { minPaise: toPaise(1600000), maxPaise: toPaise(2000000), ratePercent: 20, label: '₹16,00,001 – ₹20,00,000' },
      { minPaise: toPaise(2000000), maxPaise: toPaise(2400000), ratePercent: 25, label: '₹20,00,001 – ₹24,00,000' },
      { minPaise: toPaise(2400000), maxPaise: null, ratePercent: 30, label: 'Above ₹24,00,000' },
    ],
    rebate: {
      residentOnly: true,
      maxTaxableIncomePaise: toPaise(1200000),
      maxRebatePaise: toPaise(60000),
      marginalReliefApplicable: true,
    },
    maxSurchargePercent: 25,
  },
  oldRegime: SHARED_OLD_REGIME,
  surchargeBrackets: SHARED_SURCHARGE_BRACKETS,
  healthAndEducationCessPercent: 4,
};

export function getTaxConfig(taxYear = '2026-27') {
  if (taxYear === '2026-27') return TAX_CONFIG_2026_27;
  if (taxYear === '2025-26') return TAX_CONFIG_2025_26;
  if (taxYear === '2024-25') return TAX_CONFIG_2024_25;
  throw new Error(`Unsupported tax year configuration: ${taxYear}`);
}