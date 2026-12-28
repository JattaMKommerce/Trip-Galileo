import { useEffect } from 'react';

/**
 * The looks a business can choose for its website: 120 of them. A theme is a first view (hero), a way to show the trips (cards),
 * a pair of fonts, corners, a background and its own colour. bizsite.css draws the parts, so a theme is one line here.
 * The names are also in TripGalileo_Platform src/b2b/themes.ts. Never rename or remove one: a business may be using it.
 */
export type Hero = 'cover' | 'split' | 'center' | 'panel' | 'frame' | 'block' | 'stack' | 'arch';
export type Cards = 'grid' | 'inset' | 'wide' | 'list' | 'plain';
export interface Theme { key: string; name: string; group: string; hero: Hero; cards: Cards; font: string; corners: string; paper: string; color: string; top: boolean; middle: boolean }

/** the colours a business can choose, each dark enough for white text; light: its partner for dark themes */
export const COLOR: Record<string, { hex: string; name: string; light: string }> = {
  navy: { hex: '#191E3B', name: 'Navy', light: '#E3C684' }, ocean: { hex: '#0B5A7A', name: 'Ocean', light: '#8CCBE3' }, forest: { hex: '#17614A', name: 'Forest', light: '#93D3B4' }, brick: { hex: '#8C3B2A', name: 'Brick', light: '#F0A893' },
  plum: { hex: '#7A2E5B', name: 'Plum', light: '#E6A3CB' }, violet: { hex: '#4B3A91', name: 'Violet', light: '#BFB1F2' }, amber: { hex: '#8A5A12', name: 'Amber', light: '#EBC27A' }, black: { hex: '#2C2C2C', name: 'Black', light: '#E9E4DA' },
  teal: { hex: '#0F6466', name: 'Teal', light: '#86D6D2' }, rust: { hex: '#9A3412', name: 'Rust', light: '#F7AE85' }, rose: { hex: '#9D174D', name: 'Rose', light: '#F5A6C4' }, blue: { hex: '#1D4ED8', name: 'Blue', light: '#A9C1FB' },
  olive: { hex: '#3F6212', name: 'Olive', light: '#C0D98A' }, coffee: { hex: '#6D4C2F', name: 'Coffee', light: '#DDBE9F' }, red: { hex: '#B42318', name: 'Red', light: '#F9AAA2' }, slate: { hex: '#334155', name: 'Slate', light: '#C3CEDC' }
};
const BY_HEX = Object.fromEntries(Object.values(COLOR).map((c) => [c.hex, c]));
export const colorName = (hex: string) => BY_HEX[hex]?.name || hex;

export const GROUPS: [string, string][] = [['modern', 'Modern'], ['elegant', 'Elegant'], ['dark', 'Dark'], ['nature', 'Nature'], ['coast', 'Coast'], ['warm', 'Warm'], ['bold', 'Bold'], ['simple', 'Simple']];

// name, title, group, hero, cards, font, corners, paper, colour, coloured top bar, titles in the middle
const TABLE = [
  'horizon Horizon modern cover grid jakarta round white navy 0 0',
  'dubai Dubai modern cover plain sora sharp snow blue 1 0',
  'singapore Singapore modern block plain manrope round sky ocean 0 0',
  'tokyo Tokyo modern panel inset inter soft stone teal 1 0',
  'seoul Seoul modern frame grid sora soft snow violet 0 0',
  'london London modern split plain outfit round snow navy 0 0',
  'sydney Sydney modern cover grid sora soft white ocean 0 0',
  'toronto Toronto modern block plain outfit soft sky slate 1 0',
  'berlin Berlin modern panel inset jakarta round stone violet 0 0',
  'helsinki Helsinki modern frame grid manrope soft stone navy 0 0',
  'bengaluru Bengaluru modern split plain inter soft snow black 0 0',
  'mumbai Mumbai modern cover grid manrope round white slate 1 0',
  'rotterdam Rotterdam modern block plain inter soft sky violet 0 0',
  'shanghai Shanghai modern panel inset sora soft sky blue 0 0',
  'oslo Oslo modern frame grid outfit round stone black 0 0',
  'paris Paris elegant stack plain cormorant sharp cream navy 0 1',
  'vienna Vienna elegant arch wide marcellus soft stone coffee 0 0',
  'florence Florence elegant frame inset lora sharp white black 0 1',
  'prague Prague elegant split grid playfair sharp sand amber 0 0',
  'udaipur Udaipur elegant center plain baskerville soft stone navy 0 1',
  'venice Venice elegant panel wide playfair sharp white coffee 0 0',
  'jaipur Jaipur elegant stack grid baskerville sharp sand brick 0 1',
  'verona Verona elegant arch plain cormorant soft blush amber 0 0',
  'lucerne Lucerne elegant frame wide marcellus sharp white navy 0 1',
  'granada Granada elegant split inset lora sharp sand forest 0 0',
  'edinburgh Edinburgh elegant center grid marcellus soft blush brick 0 1',
  'bruges Bruges elegant panel plain lora sharp cream amber 0 0',
  'salzburg Salzburg elegant stack inset playfair sharp sand plum 0 1',
  'mysore Mysore elegant arch grid baskerville soft blush forest 0 0',
  'lisbon Lisbon elegant frame plain cormorant sharp cream brick 0 1',
  'evening Evening dark center wide cormorant sharp night navy 0 1',
  'aurora Aurora dark center plain sora round deep teal 0 1',
  'reykjavik Reykjavik dark cover plain playfair soft deep brick 0 0',
  'petra Petra dark frame grid marcellus round night forest 0 0',
  'marrakesh Marrakesh dark block list cormorant soft deep navy 0 0',
  'cairo Cairo dark split plain bricolage sharp cocoa forest 0 0',
  'vegas Vegas dark stack grid sora round pine navy 0 1',
  'istanbul Istanbul dark center wide outfit sharp cocoa brick 0 1',
  'hampi Hampi dark cover plain bricolage soft wine forest 0 0',
  'bodrum Bodrum dark block list marcellus soft wine brick 0 0',
  'luxor Luxor dark panel wide cormorant round coal forest 0 0',
  'havana Havana dark split plain playfair soft deep navy 0 0',
  'tromso Tromso dark stack grid marcellus round night brick 0 1',
  'jaisalmer Jaisalmer dark cover plain outfit round night navy 0 0',
  'kyoto Kyoto dark frame grid bricolage sharp cocoa brick 0 0',
  'munnar Munnar nature cover grid lora round mint forest 0 0',
  'coorg Coorg nature split list manrope soft stone brick 0 0',
  'wayanad Wayanad nature stack inset jakarta round cream slate 0 1',
  'manali Manali nature panel plain bricolage round sand slate 0 0',
  'sikkim Sikkim nature arch grid fraunces soft stone coffee 0 0',
  'shillong Shillong nature frame list bricolage round cream teal 0 0',
  'banff Banff nature cover plain fraunces round sand teal 0 0',
  'queenstown Queenstown nature split grid lora soft white olive 0 0',
  'patagonia Patagonia nature stack list manrope round cream forest 0 1',
  'yosemite Yosemite nature arch plain manrope soft white brick 0 0',
  'kodaikanal Kodaikanal nature frame grid jakarta round mint slate 0 0',
  'ooty Ooty nature cover inset bricolage round sand slate 0 0',
  'bhutan Bhutan nature split plain fraunces soft white coffee 0 0',
  'tasmania Tasmania nature stack grid lora round mint teal 0 1',
  'amazon Amazon nature panel list fraunces round stone teal 0 0',
  'goa Goa coast split inset outfit round sky ocean 0 0',
  'maldives Maldives coast arch grid bricolage soft mint rose 0 0',
  'bali Bali coast stack list josefin round snow navy 1 1',
  'phuket Phuket coast frame inset poppins soft mint rust 0 0',
  'santorini Santorini coast block grid josefin round white blue 0 0',
  'seychelles Seychelles coast split list poppins round snow blue 0 0',
  'mauritius Mauritius coast arch inset outfit soft sand teal 1 0',
  'fiji Fiji coast cover grid bricolage round white ocean 0 0',
  'andaman Andaman coast stack plain jakarta round snow ocean 0 1',
  'varkala Varkala coast block inset jakarta round sky navy 0 0',
  'krabi Krabi coast split plain josefin round snow navy 1 0',
  'capri Capri coast arch list poppins soft sand rust 0 0',
  'zanzibar Zanzibar coast cover inset outfit round sky blue 0 0',
  'hawaii Hawaii coast stack grid poppins round mint blue 0 1',
  'boracay Boracay coast frame plain outfit soft sand teal 1 0',
  'postcard Postcard warm split inset bricolage round cream brick 0 0',
  'rajasthan Rajasthan warm arch inset fraunces round sand rust 0 0',
  'madurai Madurai warm block grid dmserif round blush rose 0 0',
  'pushkar Pushkar warm panel wide bricolage round cream amber 0 0',
  'seville Seville warm stack inset lora soft cream rust 0 1',
  'tuscany Tuscany warm arch wide lora round white red 0 0',
  'kutch Kutch warm split inset fraunces soft blush amber 0 0',
  'jodhpur Jodhpur warm block list poppins round blush rust 0 0',
  'cusco Cusco warm panel grid dmserif round cream plum 0 0',
  'hoian Hoi_An warm stack wide poppins soft sand red 0 1',
  'varanasi Varanasi warm cover inset dmserif round white amber 0 0',
  'orchha Orchha warm split wide lora soft blush plum 0 0',
  'oaxaca Oaxaca warm block inset fraunces round cream red 0 0',
  'siena Siena warm panel list lora round sand rose 0 0',
  'marbella Marbella warm stack grid fraunces soft sand brick 0 1',
  'rio Rio bold block grid bricolage sharp white red 0 0',
  'bangkok Bangkok bold cover wide dmserif round snow rust 0 0',
  'barcelona Barcelona bold stack plain outfit soft lilac rose 1 1',
  'miami Miami bold frame list sora round mint red 0 0',
  'ibiza Ibiza bold panel grid poppins soft snow rust 0 0',
  'osaka Osaka bold block plain sora sharp lilac rose 0 0',
  'cancun Cancun bold cover list poppins soft mint red 1 0',
  'lagos Lagos bold stack grid bricolage sharp sand rust 0 1',
  'mexico Mexico bold frame wide dmserif round lilac rose 0 0',
  'hongkong Hong_Kong bold panel plain outfit sharp mint red 0 0',
  'kolkata Kolkata bold cover wide outfit soft white rose 1 0',
  'austin Austin bold stack plain sora round mint red 0 1',
  'brooklyn Brooklyn bold frame list poppins soft sand rust 0 0',
  'saigon Saigon bold panel grid bricolage sharp white rose 0 0',
  'nairobi Nairobi bold block plain poppins soft snow red 1 0',
  'ladakh Ladakh simple stack plain inter sharp white black 0 1',
  'zurich Zurich simple split list josefin soft cream teal 0 0',
  'copenhagen Copenhagen simple panel grid lora sharp snow coffee 0 1',
  'stockholm Stockholm simple cover plain manrope sharp stone coffee 0 0',
  'geneva Geneva simple arch list jakarta soft stone forest 0 1',
  'pondicherry Pondicherry simple stack plain manrope sharp white navy 0 1',
  'spiti Spiti simple split list jakarta sharp cream navy 0 1',
  'ghent Ghent simple panel grid inter soft snow slate 0 0',
  'tallinn Tallinn simple cover plain josefin sharp snow black 0 1',
  'kasol Kasol simple arch list lora sharp stone black 0 0',
  'uppsala Uppsala simple stack plain josefin soft white teal 0 1',
  'bergen Bergen simple split list lora sharp cream coffee 0 0',
  'auroville Auroville simple panel grid manrope sharp cream coffee 0 1',
  'cotswolds Cotswolds simple cover plain jakarta soft snow forest 0 0',
  'delft Delft simple arch list inter sharp stone navy 0 1',
];
export const THEMES: Theme[] = TABLE.map((l) => { const [key, name, group, hero, cards, font, corners, paper, color, top, middle] = l.split(' ') as string[]; return { key: key!, name: name!.replace(/_/g, ' '), group: group!, hero: hero as Hero, cards: cards as Cards, font: font!, corners: corners!, paper: paper!, color: COLOR[color!]!.hex, top: top === '1', middle: middle === '1' }; });
const BY_KEY = Object.fromEntries(THEMES.map((t) => [t.key, t]));
export const themeOf = (key: string): Theme => BY_KEY[key] || THEMES[0]!;

const DARK: Record<string, string> = { night: '#12141C', pine: '#0F1B17', wine: '#1C1016', deep: '#0B1A24', cocoa: '#1B1512', coal: '#141414' };
const PAPER: Record<string, string> = { white: '#FFFFFF', snow: '#F7F9FC', cream: '#FBF8F3', sand: '#F7F1E7', blush: '#FCF5F3', mint: '#F3F8F4', sky: '#F1F7FB', lilac: '#F6F4FB', stone: '#F4F4F1' };
const CORNERS: Record<string, [card: string, button: string]> = { sharp: ['4px', '4px'], soft: ['14px', '10px'], round: ['24px', '999px'] };
/** titles, text, how heavy the titles are, how much bigger (thin letters need it), and what Google Fonts calls it ('' : already on every page) */
const FONT: Record<string, [head: string, body: string, weight: number, scale: number, load: string]> = {
  jakarta: ['Plus Jakarta Sans', 'Plus Jakarta Sans', 700, 1, ''], inter: ['Inter', 'Inter', 700, 1, ''], outfit: ['Outfit', 'Plus Jakarta Sans', 600, 1.05, ''], bricolage: ['Bricolage Grotesque', 'Plus Jakarta Sans', 700, 1.02, ''], cormorant: ['Cormorant Garamond', 'Plus Jakarta Sans', 600, 1.24, ''],
  sora: ['Sora', 'Inter', 700, 0.95, 'Sora:wght@700'], manrope: ['Manrope', 'Manrope', 800, 1, 'Manrope:wght@500;600;700;800'], poppins: ['Poppins', 'Poppins', 600, 0.97, 'Poppins:wght@500;600;700'], josefin: ['Josefin Sans', 'Plus Jakarta Sans', 600, 1.1, 'Josefin+Sans:wght@600'],
  playfair: ['Playfair Display', 'Plus Jakarta Sans', 600, 1.03, 'Playfair+Display:wght@600'], marcellus: ['Marcellus', 'Plus Jakarta Sans', 400, 1.06, 'Marcellus'], baskerville: ['Libre Baskerville', 'Inter', 700, 0.9, 'Libre+Baskerville:wght@700'], lora: ['Lora', 'Plus Jakarta Sans', 600, 1.02, 'Lora:wght@600'],
  fraunces: ['Fraunces', 'Plus Jakarta Sans', 600, 1.02, 'Fraunces:wght@600'], dmserif: ['DM Serif Display', 'Plus Jakarta Sans', 400, 1.08, 'DM+Serif+Display']
};

const PHOTOS: Record<string, string[]> = { modern: ['city', 'road', 'beach'], elegant: ['stay', 'city', 'boats'], dark: ['city', 'mountains', 'stay'], nature: ['mountains', 'road', 'boats'], coast: ['beach', 'boats', 'stay'], warm: ['road', 'stay', 'beach'], bold: ['boats', 'beach', 'city'], simple: ['mountains', 'stay', 'road'] };
/** the photo of ours a theme comes with; a business's own photo always stays */
export const photoOf = (t: Theme) => PHOTOS[t.group]![THEMES.filter((x) => x.group === t.group).indexOf(t) % 3]!;

/** the class names and colours bizsite.css draws a theme with */
export function lookOf(t: Theme, color: string): { cls: string; style: React.CSSProperties } {
  const dark = DARK[t.paper], page = dark || PAPER[t.paper] || '#FFFFFF', [r, br] = CORNERS[t.corners] || CORNERS.round!, [head, body, weight, scale] = FONT[t.font] || FONT.jakarta!;
  const light = BY_HEX[color]?.light || '#E9E4DA';
  return {
    cls: `h-${t.hero} c-${t.cards}${dark ? ' is-dark' : ''}${t.top ? ' t-color' : ''}${t.middle ? ' is-middle' : ''}`,
    style: { '--bs': color, '--strong': dark ? light : color, '--on': dark ? page : '#fff', '--page': page, '--ink': dark ? '#F4F1EA' : '#1B1E2B', '--soft': dark ? '#B9BAC2' : '#565B6B', '--r': r, '--br': br, '--head': `'${head}', 'Plus Jakarta Sans', sans-serif`, '--body': `'${body}', system-ui, sans-serif`, '--hw': weight, '--hs': scale } as React.CSSProperties
  };
}
/** a theme's own fonts are only fetched where that theme is shown */
export function useThemeFonts(fonts: string[]) {
  const want = [...new Set(fonts.map((f) => FONT[f]?.[4]).filter(Boolean))].sort().join('&family=');
  useEffect(() => {
    if (!want) return;
    const href = `https://fonts.googleapis.com/css2?family=${want}&display=swap`;
    if (document.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  }, [want]);
}
