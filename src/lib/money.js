// Amounts are stored in rupees, rounded to two decimals; Razorpay works in paise.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const fromPaise = (paise) => round2(Number(paise) / 100);

export const formatINR = (n) => {
  const value = Number(n || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
};
