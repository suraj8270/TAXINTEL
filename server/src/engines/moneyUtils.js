/**
 * Converts Rupees (number/string) to integer Paise safely.
 */
export function toPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

/**
 * Converts integer Paise back to Rupees (2 decimal places).
 */
export function toRupees(paise) {
  return Math.round(Number(paise) || 0) / 100;
}

/**
 * Computes percentage of an integer paise amount using integer rounding.
 * @param {number} amountPaise
 * @param {number} ratePercent - e.g. 5 for 5%, 4 for 4%
 */
export function percentOfPaise(amountPaise, ratePercent) {
  if (amountPaise <= 0 || ratePercent <= 0) return 0;
  return Math.round((amountPaise * ratePercent) / 100);
}

/**
 * Rounds final tax payable to the nearest ₹10 (1000 paise) per statutory tax rounding rules.
 */
export function roundTaxToNearestTenRupees(paise) {
  if (paise <= 0) return 0;
  const rupees = Math.round(paise / 100);
  const roundedRupees = Math.round(rupees / 10) * 10;
  return roundedRupees * 100;
}