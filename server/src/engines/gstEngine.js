import { toPaise, percentOfPaise } from './moneyUtils.js';

export const INDIAN_STATE_CODES = [
  { code: '01', name: 'Jammu and Kashmir', isUtWithoutLegislature: false },
  { code: '02', name: 'Himachal Pradesh', isUtWithoutLegislature: false },
  { code: '03', name: 'Punjab', isUtWithoutLegislature: false },
  { code: '04', name: 'Chandigarh', isUtWithoutLegislature: true },
  { code: '05', name: 'Uttarakhand', isUtWithoutLegislature: false },
  { code: '06', name: 'Haryana', isUtWithoutLegislature: false },
  { code: '07', name: 'Delhi', isUtWithoutLegislature: false },
  { code: '08', name: 'Rajasthan', isUtWithoutLegislature: false },
  { code: '09', name: 'Uttar Pradesh', isUtWithoutLegislature: false },
  { code: '10', name: 'Bihar', isUtWithoutLegislature: false },
  { code: '11', name: 'Sikkim', isUtWithoutLegislature: false },
  { code: '12', name: 'Arunachal Pradesh', isUtWithoutLegislature: false },
  { code: '13', name: 'Nagaland', isUtWithoutLegislature: false },
  { code: '14', name: 'Manipur', isUtWithoutLegislature: false },
  { code: '15', name: 'Mizoram', isUtWithoutLegislature: false },
  { code: '16', name: 'Tripura', isUtWithoutLegislature: false },
  { code: '17', name: 'Meghalaya', isUtWithoutLegislature: false },
  { code: '18', name: 'Assam', isUtWithoutLegislature: false },
  { code: '19', name: 'West Bengal', isUtWithoutLegislature: false },
  { code: '20', name: 'Jharkhand', isUtWithoutLegislature: false },
  { code: '21', name: 'Odisha', isUtWithoutLegislature: false },
  { code: '22', name: 'Chhattisgarh', isUtWithoutLegislature: false },
  { code: '23', name: 'Madhya Pradesh', isUtWithoutLegislature: false },
  { code: '24', name: 'Gujarat', isUtWithoutLegislature: false },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu', isUtWithoutLegislature: true },
  { code: '27', name: 'Maharashtra', isUtWithoutLegislature: false },
  { code: '29', name: 'Karnataka', isUtWithoutLegislature: false },
  { code: '30', name: 'Goa', isUtWithoutLegislature: false },
  { code: '31', name: 'Lakshadweep', isUtWithoutLegislature: true },
  { code: '32', name: 'Kerala', isUtWithoutLegislature: false },
  { code: '33', name: 'Tamil Nadu', isUtWithoutLegislature: false },
  { code: '34', name: 'Puducherry', isUtWithoutLegislature: false },
  { code: '35', name: 'Andaman and Nicobar Islands', isUtWithoutLegislature: true },
  { code: '36', name: 'Telangana', isUtWithoutLegislature: false },
  { code: '37', name: 'Andhra Pradesh', isUtWithoutLegislature: false },
  { code: '38', name: 'Ladakh', isUtWithoutLegislature: true },
];

export const VALID_GST_RATES = [0, 5, 12, 18, 28];

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function computeGstinCheckChar(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const codePoint = GSTIN_CHARS.indexOf(first14[i]);
    if (codePoint < 0) return null;
    const factor = i % 2 === 0 ? 1 : 2;
    const product = codePoint * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

export function validateGstin(gstin, expectedStateCode = null) {
  if (!gstin || gstin.trim() === '') {
    return { valid: true, normalized: '', error: null };
  }
  const normalized = gstin.trim().toUpperCase();
  if (!GSTIN_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Invalid 15-character GSTIN format (expected e.g. 29ABCDE1234F1Z5).',
    };
  }
  const stateCode = normalized.slice(0, 2);
  if (!INDIAN_STATE_CODES.some((s) => s.code === stateCode)) {
    return {
      valid: false,
      normalized,
      error: `GSTIN state code (${stateCode}) is not a valid Indian GST state/UT code.`,
    };
  }
  if (expectedStateCode && stateCode !== expectedStateCode) {
    return {
      valid: false,
      normalized,
      error: `GSTIN state prefix (${stateCode}) does not match selected state code (${expectedStateCode}).`,
    };
  }
  const expectedCheckChar = computeGstinCheckChar(normalized.slice(0, 14));
  if (expectedCheckChar && normalized[14] !== expectedCheckChar) {
    return {
      valid: false,
      normalized,
      checksumValid: false,
      expectedCheckChar,
      error: `Invalid GSTIN checksum: last character is "${normalized[14]}", expected "${expectedCheckChar}".`,
    };
  }
  return { valid: true, checksumValid: true, normalized, error: null };
}

export function getFinancialYearFromDate(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    return '2026-27';
  }
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

/**
 * Computes GST breakdown using statutory Place-of-Supply rules (IGST Act Sec 10/12 & CGST Act Sec 9).
 */
export function calculateGstLine({
  taxableValue,
  gstRate,
  supplierStateCode,
  placeOfSupplyStateCode,
  isSezSupply = false,
  isReverseCharge = false,
}) {
  const rate = Number(gstRate);
  if (!VALID_GST_RATES.includes(rate)) {
    throw new Error(`Invalid GST rate: ${gstRate}%. Allowed slabs are 0%, 5%, 12%, 18%, 28%.`);
  }

  const supplierState = INDIAN_STATE_CODES.find((s) => s.code === supplierStateCode);
  const posState = INDIAN_STATE_CODES.find((s) => s.code === placeOfSupplyStateCode);

  if (!supplierState) {
    throw new Error(`Invalid supplier state code: ${supplierStateCode}`);
  }
  if (!posState) {
    throw new Error(`Invalid place of supply state code: ${placeOfSupplyStateCode}`);
  }

  const numTaxable = Number(taxableValue);
  if (!Number.isFinite(numTaxable) || numTaxable < 0) {
    throw new Error(`Invalid taxable value: ${taxableValue}. Must be a non-negative number.`);
  }
  const taxableValuePaise = toPaise(numTaxable);
  const totalGstPaise = percentOfPaise(taxableValuePaise, rate);

  // Under IGST Act Sec 7(5), supplies to or by an SEZ developer/unit are always Inter-State
  const isInterState = isSezSupply || supplierStateCode !== placeOfSupplyStateCode;

  let supplyType = 'intra_state';
  let localTaxLabel = 'SGST';
  let cgstPaise = 0;
  let sgstOrUtgstPaise = 0;
  let igstPaise = 0;
  let legalRuleExplanation = '';

  if (isInterState) {
    supplyType = 'inter_state';
    igstPaise = totalGstPaise;
    legalRuleExplanation = isSezSupply
      ? 'Supply to/from an SEZ unit is treated as Inter-State supply under Section 7(5) of the IGST Act, attracting 100% IGST.'
      : `Supplier state (${supplierState.name} - ${supplierStateCode}) differs from Place of Supply (${posState.name} - ${placeOfSupplyStateCode}), attracting 100% IGST under Section 7 of the IGST Act.`;
  } else {
    supplyType = posState.isUtWithoutLegislature ? 'intra_ut' : 'intra_state';
    localTaxLabel = posState.isUtWithoutLegislature ? 'UTGST' : 'SGST';
    cgstPaise = Math.floor(totalGstPaise / 2);
    sgstOrUtgstPaise = totalGstPaise - cgstPaise;
    legalRuleExplanation = `Supplier and Place of Supply are both within ${posState.name} (${placeOfSupplyStateCode}). Tax splits equally into ${
      rate / 2
    }% CGST + ${rate / 2}% ${localTaxLabel} under Section 9 of the CGST Act.`;
  }

  const totalInvoiceValuePaise = taxableValuePaise + totalGstPaise;

  return {
    taxableValuePaise,
    gstRate: rate,
    supplierStateCode,
    supplierStateName: supplierState.name,
    placeOfSupplyStateCode,
    placeOfSupplyStateName: posState.name,
    isSezSupply: Boolean(isSezSupply),
    isReverseCharge: Boolean(isReverseCharge),
    supplyType,
    localTaxLabel,
    cgstPaise,
    sgstOrUtgstPaise,
    igstPaise,
    totalGstPaise,
    totalInvoiceValuePaise,
    legalRuleExplanation,
  };
}