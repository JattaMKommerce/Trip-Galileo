export function formatPrice(amount: number, currency = 'INR'): string {
  const rounded = Math.round(amount);
  if (currency === 'INR' || currency === '₹') {
    return '₹' + rounded.toLocaleString('en-IN');
  }
  return currency + ' ' + rounded.toLocaleString('en-US');
}
