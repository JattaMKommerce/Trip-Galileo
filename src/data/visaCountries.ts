/**
 * Countries offered as suggestions in the visa form. Only names and flags:
 * the site gives no visa rules, fees or processing times (they change too
 * often); the visa team confirms everything when they call back.
 * Visitors can still type any other country.
 */
export interface VisaCountry {
  slug: string;
  country: string;
  flag: string;
}

export const VISA_COUNTRIES: VisaCountry[] = [
  { slug: 'dubai', country: 'UAE (Dubai)', flag: '🇦🇪' },
  { slug: 'thailand', country: 'Thailand', flag: '🇹🇭' },
  { slug: 'singapore', country: 'Singapore', flag: '🇸🇬' },
  { slug: 'vietnam', country: 'Vietnam', flag: '🇻🇳' },
  { slug: 'schengen', country: 'Schengen (Europe)', flag: '🇪🇺' },
  { slug: 'uk', country: 'United Kingdom', flag: '🇬🇧' },
  { slug: 'usa', country: 'United States', flag: '🇺🇸' },
  { slug: 'canada', country: 'Canada', flag: '🇨🇦' },
  { slug: 'australia', country: 'Australia', flag: '🇦🇺' },
  { slug: 'new-zealand', country: 'New Zealand', flag: '🇳🇿' },
  { slug: 'japan', country: 'Japan', flag: '🇯🇵' },
  { slug: 'korea', country: 'South Korea', flag: '🇰🇷' },
  { slug: 'malaysia', country: 'Malaysia', flag: '🇲🇾' },
  { slug: 'indonesia', country: 'Indonesia (Bali)', flag: '🇮🇩' },
  { slug: 'srilanka', country: 'Sri Lanka', flag: '🇱🇰' },
  { slug: 'maldives', country: 'Maldives', flag: '🇲🇻' },
  { slug: 'mauritius', country: 'Mauritius', flag: '🇲🇺' },
  { slug: 'turkey', country: 'Turkey', flag: '🇹🇷' },
  { slug: 'georgia', country: 'Georgia', flag: '🇬🇪' },
  { slug: 'azerbaijan', country: 'Azerbaijan', flag: '🇦🇿' },
  { slug: 'egypt', country: 'Egypt', flag: '🇪🇬' },
  { slug: 'saudi-arabia', country: 'Saudi Arabia', flag: '🇸🇦' },
  { slug: 'oman', country: 'Oman', flag: '🇴🇲' },
  { slug: 'qatar', country: 'Qatar', flag: '🇶🇦' },
  { slug: 'hong-kong', country: 'Hong Kong', flag: '🇭🇰' },
  { slug: 'china', country: 'China', flag: '🇨🇳' },
  { slug: 'philippines', country: 'Philippines', flag: '🇵🇭' },
  { slug: 'kenya', country: 'Kenya', flag: '🇰🇪' },
  { slug: 'south-africa', country: 'South Africa', flag: '🇿🇦' },
  { slug: 'russia', country: 'Russia', flag: '🇷🇺' },
  { slug: 'kazakhstan', country: 'Kazakhstan', flag: '🇰🇿' },
  { slug: 'uzbekistan', country: 'Uzbekistan', flag: '🇺🇿' }
];

/** Old guide links looked like /visa/dubai-visa: find the country they meant. */
export const visaCountryFromSlug = (slug?: string): VisaCountry | undefined => {
  if (!slug) return undefined;
  const s = slug.toLowerCase().replace(/-visa$/, '');
  return VISA_COUNTRIES.find((c) => c.slug === s);
};
