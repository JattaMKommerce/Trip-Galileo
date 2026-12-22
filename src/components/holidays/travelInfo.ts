/**
 * Plain reference facts for international holidays: each country's currency (ISO 4217) and the name the visa
 * form knows it by. No visa rules, fees or entry requirements: those change often and depend on the passport,
 * so the visa team confirms them.
 */
const SCHENGEN = 'Schengen (Europe)';
export const COUNTRY_FACTS: Record<string, { currency: string; currencyName: string; visa: string }> = {
  australia: { currency: 'AUD', currencyName: 'Australian dollar', visa: 'Australia' },
  austria: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  azerbaijan: { currency: 'AZN', currencyName: 'Azerbaijani manat', visa: 'Azerbaijan' },
  bhutan: { currency: 'BTN', currencyName: 'Bhutanese ngultrum', visa: 'Bhutan' },
  egypt: { currency: 'EGP', currencyName: 'Egyptian pound', visa: 'Egypt' },
  france: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  batumi: { currency: 'GEL', currencyName: 'Georgian lari', visa: 'Georgia' },
  germany: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  greece: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  hongkong: { currency: 'HKD', currencyName: 'Hong Kong dollar', visa: 'Hong Kong' },
  bali: { currency: 'IDR', currencyName: 'Indonesian rupiah', visa: 'Indonesia (Bali)' },
  italy: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  japan: { currency: 'JPY', currencyName: 'Japanese yen', visa: 'Japan' },
  kenya: { currency: 'KES', currencyName: 'Kenyan shilling', visa: 'Kenya' },
  malaysia: { currency: 'MYR', currencyName: 'Malaysian ringgit', visa: 'Malaysia' },
  maldives: { currency: 'MVR', currencyName: 'Maldivian rufiyaa (US dollars widely used)', visa: 'Maldives' },
  mauritius: { currency: 'MUR', currencyName: 'Mauritian rupee', visa: 'Mauritius' },
  nepal: { currency: 'NPR', currencyName: 'Nepalese rupee', visa: 'Nepal' },
  netherlands: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  newzealand: { currency: 'NZD', currencyName: 'New Zealand dollar', visa: 'New Zealand' },
  oman: { currency: 'OMR', currencyName: 'Omani rial', visa: 'Oman' },
  philippines: { currency: 'PHP', currencyName: 'Philippine peso', visa: 'Philippines' },
  saudi: { currency: 'SAR', currencyName: 'Saudi riyal', visa: 'Saudi Arabia' },
  seychelles: { currency: 'SCR', currencyName: 'Seychellois rupee', visa: 'Seychelles' },
  singapore: { currency: 'SGD', currencyName: 'Singapore dollar', visa: 'Singapore' },
  southafrica: { currency: 'ZAR', currencyName: 'South African rand', visa: 'South Africa' },
  seoul: { currency: 'KRW', currencyName: 'South Korean won', visa: 'South Korea' },
  spain: { currency: 'EUR', currencyName: 'Euro', visa: SCHENGEN },
  srilanka: { currency: 'LKR', currencyName: 'Sri Lankan rupee', visa: 'Sri Lanka' },
  switzerland: { currency: 'CHF', currencyName: 'Swiss franc', visa: SCHENGEN },
  thailand: { currency: 'THB', currencyName: 'Thai baht', visa: 'Thailand' },
  turkey: { currency: 'TRY', currencyName: 'Turkish lira', visa: 'Turkey' },
  dubai: { currency: 'AED', currencyName: 'UAE dirham', visa: 'UAE (Dubai)' },
  uk: { currency: 'GBP', currencyName: 'Pound sterling', visa: 'United Kingdom' },
  usa: { currency: 'USD', currencyName: 'US dollar', visa: 'United States' },
  vietnam: { currency: 'VND', currencyName: 'Vietnamese dong', visa: 'Vietnam' }
};
