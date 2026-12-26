export const FINANCIAL_YEAR_OPTIONS = [
  { value: '2026-27', label: 'FY 2026–27 (AY 2027–28)', short: 'FY 2026–27' },
  { value: '2025-26', label: 'FY 2025–26 (AY 2026–27)', short: 'FY 2025–26' },
  { value: '2024-25', label: 'FY 2024–25 (AY 2025–26)', short: 'FY 2024–25' },
];

export const RESIDENTIAL_STATUS_OPTIONS = [
  { value: 'resident', label: 'Resident & Ordinarily Resident (ROR)' },
  { value: 'rnor', label: 'Resident but Not Ordinarily Resident (RNOR)' },
  { value: 'non_resident', label: 'Non-Resident Indian (NRI)' },
];

export const AGE_GROUP_OPTIONS = [
  { value: 'general', label: 'Below 60 Years (General)' },
  { value: 'senior_60_79', label: '60 – 79 Years (Senior Citizen)' },
  { value: 'super_senior_80_plus', label: '80+ Years (Super Senior Citizen)' },
];

/**
 * HRA cities under Rule 2A of Income-tax Rules, 1962.
 * Statutory 50% Metro cities: Mumbai, Delhi, Kolkata, Chennai.
 * All other Indian cities currently fall under the 40% cap.
 */
export const HRA_CITY_OPTIONS = [
  { value: 'mumbai', label: 'Mumbai (50% Metro)', isMetro: true, ratePct: 50, group: 'Metro (50%)' },
  { value: 'delhi', label: 'Delhi / New Delhi (50% Metro)', isMetro: true, ratePct: 50, group: 'Metro (50%)' },
  { value: 'kolkata', label: 'Kolkata (50% Metro)', isMetro: true, ratePct: 50, group: 'Metro (50%)' },
  { value: 'chennai', label: 'Chennai (50% Metro)', isMetro: true, ratePct: 50, group: 'Metro (50%)' },
  { value: 'bengaluru', label: 'Bengaluru (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'hyderabad', label: 'Hyderabad (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'pune', label: 'Pune (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'ahmedabad', label: 'Ahmedabad (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'noida', label: 'Noida (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'gurugram', label: 'Gurugram (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'jaipur', label: 'Jaipur (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'surat', label: 'Surat (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'lucknow', label: 'Lucknow (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'chandigarh', label: 'Chandigarh (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'kochi', label: 'Kochi (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'indore', label: 'Indore (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
  { value: 'other', label: 'Other City / Town (40% Non-Metro)', isMetro: false, ratePct: 40, group: 'Major Cities (40%)' },
];

export const COMMON_OTHER_SECTIONS = [
  '80E (Education Loan Interest)',
  '80G (Donations)',
  '80TTA (Savings Interest ≤ ₹10k)',
  '80TTB (Senior Interest ≤ ₹50k)',
  '80GG (Rent Paid, No HRA)',
  '80DD (Disabled Dependent)',
  '80DDB (Specified Medical Treatment)',
  '80U (Self Disability)',
  '80EE / 80EEA (Home Loan Addl.)',
  '80CCD(2) (Employer NPS)',
];

export function computeClientHraBreakdown({ basicSalary = 0, hraReceived = 0, rentPaid = 0, hraCity = 'bengaluru' }) {
  const basic = Math.max(0, Number(basicSalary) || 0);
  const hra = Math.max(0, Number(hraReceived) || 0);
  const rent = Math.max(0, Number(rentPaid) || 0);
  const city = HRA_CITY_OPTIONS.find((c) => c.value === hraCity) || HRA_CITY_OPTIONS[HRA_CITY_OPTIONS.length - 1];
  const ratePct = city.ratePct;
  const rentMinus10Pct = Math.max(0, rent - basic * 0.1);
  const salaryCap = basic * (ratePct / 100);
  const exemptAmount = basic > 0 && hra > 0 && rent > 0 ? Math.min(hra, rentMinus10Pct, salaryCap) : 0;
  const taxableHra = Math.max(0, hra - exemptAmount);
  return {
    city,
    ratePct,
    actualHra: hra,
    rentMinus10Pct,
    salaryCap,
    exemptAmount,
    taxableHra,
  };
}
