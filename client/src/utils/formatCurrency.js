export function formatINR(rupeesAmount, showDecimals = false) {
  const num = Number(rupeesAmount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(num);
}

export function paiseToINR(paiseAmount, showDecimals = false) {
  return formatINR((Number(paiseAmount) || 0) / 100, showDecimals);
}