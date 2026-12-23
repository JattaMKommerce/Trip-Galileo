/**
 * The small black mood tag on holiday cards (owner 2026-12-23): a short feel of the trip,
 * like "Peaceful beach" or "Timeless heritage", read from the package's own title, places and themes.
 */
interface VibeSource { title?: string; destinationName?: string; themes?: string[]; destinationSlugs?: string[] }

const RULES: Array<[RegExp, string]> = [
  [/honeymoon|romantic|couple/i, 'Romantic escape'],
  [/maldives|andaman|beach|goa|bali|phuket|krabi|mauritius|seychelles|lakshadweep|pattaya|island/i, 'Peaceful beach'],
  [/kerala|backwater|alleppey|munnar|houseboat|kumarakom/i, 'Calm backwaters'],
  [/ladakh|leh|spiti|adventure|trek|rafting|safari|wildlife|jim corbett|ranthambore/i, 'Wild adventure'],
  [/kashmir|gulmarg|manali|shimla|himachal|switzerland|swiss|snow|sikkim|gangtok|darjeeling|nepal|bhutan|kedarnath|auli|mountain|hill/i, 'Misty mountains'],
  [/rishikesh|haridwar|varanasi|pilgrim|char dham|tirupati|spiritual|temple|amritsar|golden temple|vaishno/i, 'Soulful retreat'],
  [/rajasthan|jaipur|udaipur|jodhpur|jaisalmer|agra|taj|heritage|hampi|mysore|hyderabad|nizam|fort|palace|haryana|kurukshetra|delhi|khajuraho/i, 'Timeless heritage'],
  [/dubai|singapore|london|paris|new york|hong kong|bangkok|kuala lumpur|city|tokyo/i, 'City lights'],
  [/europe|italy|france|greece|turkey|georgia|vietnam|japan|sri lanka|thailand|malaysia|australia|new zealand/i, 'Scenic discovery'],
  [/family|kids/i, 'Easy family time'],
];

export function vibeOf(p: VibeSource): string {
  const text = [p.title, p.destinationName, ...(p.themes || []), ...(p.destinationSlugs || [])].filter(Boolean).join(' ');
  for (const [re, label] of RULES) if (re.test(text)) return label;
  return 'Easy getaway';
}
