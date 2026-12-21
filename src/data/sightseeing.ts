import { ImageKey } from './images';

/** Sightseeing & activities. Prices are SAMPLE "from" prices per person (shown labelled); our team confirms the real price. */
export interface Activity {
  id: string;
  title: string;
  city: string;
  country: string;
  image: ImageKey;
  duration: string;
  from: number;
  blurb: string;
  kind: 'tour' | 'ticket' | 'cruise' | 'adventure' | 'culture';
}

export const SIGHTSEEING: Activity[] = [
  { id: 'dubai-desert-safari', title: 'Desert safari with BBQ dinner', city: 'Dubai', country: 'UAE', image: 'dubai', duration: '6 hrs', from: 3500, kind: 'adventure', blurb: 'Dune bashing, camel ride, henna, live shows and a barbecue dinner under the stars.' },
  { id: 'kashmir-shikara', title: 'Dal Lake shikara ride', city: 'Srinagar', country: 'India', image: 'kashmir', duration: '1 hr', from: 799, kind: 'cruise', blurb: 'Glide past floating gardens and houseboats at golden hour.' },
  { id: 'phuket-phi-phi', title: 'Phi Phi Islands speedboat tour', city: 'Phuket', country: 'Thailand', image: 'phuket', duration: 'Full day', from: 4499, kind: 'tour', blurb: 'Maya Bay, Pileh Lagoon and snorkelling, with lunch on the island.' },
  { id: 'agra-taj-sunrise', title: 'Taj Mahal sunrise tour', city: 'Agra', country: 'India', image: 'agra', duration: 'Half day', from: 1999, kind: 'culture', blurb: 'See the Taj at first light with a guide, then Agra Fort.' },
  { id: 'cappadocia-balloon', title: 'Hot-air balloon over Cappadocia', city: 'Cappadocia', country: 'Turkey', image: 'balloons', duration: '3 hrs', from: 18999, kind: 'adventure', blurb: 'Sunrise flight over fairy chimneys, with a celebration toast on landing.' },
  { id: 'bali-ubud', title: 'Ubud rice terraces & Bali swing', city: 'Bali', country: 'Indonesia', image: 'bali', duration: 'Full day', from: 3499, kind: 'tour', blurb: 'Tegallalang terraces, the jungle swing, Tirta Empul temple and a coffee farm.' },
  { id: 'kerala-houseboat-day', title: 'Alleppey houseboat day cruise', city: 'Alleppey', country: 'India', image: 'keralaHouseboat', duration: '6 hrs', from: 6999, kind: 'cruise', blurb: 'Private houseboat on the backwaters with a Kerala lunch on board.' },
  { id: 'singapore-gardens', title: 'Gardens by the Bay & Cloud Forest', city: 'Singapore', country: 'Singapore', image: 'singapore', duration: '3 hrs', from: 2999, kind: 'ticket', blurb: 'Flower Dome, Cloud Forest and the Supertree light show.' },
  { id: 'kenya-game-drive', title: 'Masai Mara game drive', city: 'Masai Mara', country: 'Kenya', image: 'kenya', duration: 'Full day', from: 14999, kind: 'adventure', blurb: 'Lions, elephants and the big five with an expert driver-guide.' },
  { id: 'varanasi-aarti', title: 'Ganga aarti & evening boat ride', city: 'Varanasi', country: 'India', image: 'varanasi', duration: '2 hrs', from: 999, kind: 'culture', blurb: 'Watch the aarti at Dashashwamedh Ghat from a boat on the river.' },
  { id: 'santorini-caldera', title: 'Santorini caldera sunset cruise', city: 'Santorini', country: 'Greece', image: 'greece', duration: '5 hrs', from: 9999, kind: 'cruise', blurb: 'Hot springs, Red Beach and the Oia sunset from the water, with dinner.' },
  { id: 'jaipur-amber', title: 'Amber Fort & Jaipur city tour', city: 'Jaipur', country: 'India', image: 'jaipur', duration: 'Full day', from: 2499, kind: 'culture', blurb: 'Amber Fort, City Palace, Hawa Mahal and Jantar Mantar with a guide.' },
  { id: 'dubai-burj', title: 'Burj Khalifa "At the Top"', city: 'Dubai', country: 'UAE', image: 'abudhabi', duration: '2 hrs', from: 3999, kind: 'ticket', blurb: 'Levels 124 and 125 of the world\'s tallest building.' },
  { id: 'dubai-dhow', title: 'Dhow cruise dinner, Dubai Marina', city: 'Dubai', country: 'UAE', image: 'cruise', duration: '2 hrs', from: 2999, kind: 'cruise', blurb: 'International buffet on a traditional dhow past the Marina skyline.' },
  { id: 'bangkok-temples', title: 'Bangkok temples & river tour', city: 'Bangkok', country: 'Thailand', image: 'bangkok', duration: 'Half day', from: 2499, kind: 'culture', blurb: 'Grand Palace, Wat Pho and Wat Arun with a long-tail boat ride.' },
  { id: 'maldives-dolphins', title: 'Sunset dolphin cruise', city: 'Maldives', country: 'Maldives', image: 'maldives', duration: '2 hrs', from: 4999, kind: 'cruise', blurb: 'Spot spinner dolphins as the sun sets over the Indian Ocean.' },
  { id: 'tokyo-fuji', title: 'Mount Fuji & Hakone day trip', city: 'Tokyo', country: 'Japan', image: 'japan', duration: 'Full day', from: 9999, kind: 'tour', blurb: 'Fuji fifth station, Lake Ashi cruise and the Hakone ropeway.' },
  { id: 'andaman-snorkel', title: 'Snorkelling at Elephant Beach', city: 'Havelock', country: 'India', image: 'andaman', duration: 'Half day', from: 2499, kind: 'adventure', blurb: 'Clear water and coral reefs, gear and guide included.' },
  { id: 'paris-eiffel', title: 'Eiffel Tower & Seine river cruise', city: 'Paris', country: 'France', image: 'paris', duration: '3 hrs', from: 5999, kind: 'ticket', blurb: 'Summit access by lift, then an hour on the Seine.' },
  { id: 'swiss-jungfrau', title: 'Jungfraujoch, Top of Europe', city: 'Interlaken', country: 'Switzerland', image: 'switzerland', duration: 'Full day', from: 19999, kind: 'tour', blurb: 'Cogwheel train to 3,454 m: Ice Palace, Sphinx terrace and glacier views.' },
  { id: 'gulmarg-gondola', title: 'Gulmarg gondola ride', city: 'Gulmarg', country: 'India', image: 'himalaya', duration: 'Half day', from: 1999, kind: 'adventure', blurb: 'One of the highest cable cars in the world, with snow all year at the top.' },
  { id: 'goa-north', title: 'North Goa beaches & forts', city: 'Goa', country: 'India', image: 'goa', duration: 'Full day', from: 1499, kind: 'tour', blurb: 'Fort Aguada, Calangute, Anjuna and sunset at Chapora Fort.' },
  { id: 'manali-solang', title: 'Solang Valley snow day', city: 'Manali', country: 'India', image: 'manali', duration: 'Full day', from: 1999, kind: 'adventure', blurb: 'Ropeway, snow activities and paragliding (in season).' },
  { id: 'amritsar-wagah', title: 'Golden Temple & Wagah border', city: 'Amritsar', country: 'India', image: 'amritsar', duration: 'Full day', from: 1499, kind: 'culture', blurb: 'Golden Temple, Jallianwala Bagh and the Beating Retreat ceremony.' }
];

export const ACTIVITY_KINDS: Array<[Activity['kind'] | 'all', string]> = [['all', 'All'], ['tour', 'Day tours'], ['ticket', 'Tickets'], ['cruise', 'Cruises'], ['adventure', 'Adventure'], ['culture', 'Culture']];
