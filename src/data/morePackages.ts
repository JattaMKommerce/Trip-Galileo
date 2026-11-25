import { HolidayPackage, GITSlot, ItineraryDay } from '../types/travel';
import { img, ImageKey } from './images';

/**
 * Additional catalogue packages. Prices are INDICATIVE "starting from" per-person twin-sharing
 * figures — replace with your contracted rates before going live (later these come from the CRM).
 */

type DayTuple = [title: string, location: string, description: string, activities?: string[]];

interface PackageSeed {
  slug: string;
  title: string;
  destinationName: string;
  destinationSlugs: string[];
  region: 'domestic' | 'international';
  nights: number;
  price: number;
  image: ImageKey;
  gallery?: ImageKey[];
  badges?: string[];
  themes: string[];
  overview: string;
  highlights: string[];
  days: DayTuple[];
  hotels: string[];
  inclusions: string[];
  exclusions?: string[];
  slots?: Array<[start: string, seats: number, remaining: number, twinPrice?: number]>;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function label(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function buildSlots(seed: PackageSeed): GITSlot[] | undefined {
  if (!seed.slots) return undefined;
  return seed.slots.map(([start, seats, remaining, twin], i) => {
    const base = twin ?? seed.price;
    const end = addDays(start, seed.nights);
    return {
      id: `slot-${seed.slug}-${i + 1}`,
      startDate: start,
      endDate: end,
      startLabel: label(start),
      endLabel: label(end),
      totalSeats: seats,
      remainingSeats: remaining,
      currency: 'INR',
      prices: [
        { key: 'twin_adult', label: 'Adult (Twin Sharing)', amount: base },
        { key: 'single_adult', label: 'Adult (Single Occupancy)', amount: Math.round(base * 1.28 / 100) * 100 },
        { key: 'child_with_bed', label: 'Child (With Extra Bed)', amount: Math.round(base * 0.72 / 100) * 100 },
        { key: 'child_no_bed', label: 'Child (Without Bed)', amount: Math.round(base * 0.5 / 100) * 100 }
      ]
    };
  });
}

const DOMESTIC_EXCLUSIONS = [
  'Flights / train tickets to the starting point (can be added on request)',
  'Monument entry tickets, camera fees and guide charges unless stated',
  'Adventure activities, pony / jeep rides and personal expenses',
  'GST 5% on the package value'
];

const INTL_EXCLUSIONS = [
  'International airfare (we can quote the best fares on request)',
  'Visa fee and travel insurance unless stated in inclusions',
  'Optional tours, tips and personal expenses',
  'GST 5% and TCS as applicable on international packages'
];

const POLICIES: HolidayPackage['policies'] = {
  payment: [
    '25% advance to confirm the booking and block hotels.',
    'Balance payment 15 days before the travel date.',
    'Vouchers and final itinerary are shared after full payment.'
  ],
  cancellation: [
    '30+ days before travel: 10% of package cost.',
    '15–29 days before travel: 50% of package cost.',
    'Less than 15 days / no-show: non-refundable.',
    'Airline and peak-season hotel charges are as per supplier policy.'
  ],
  notes: [
    'Hotel check-in 14:00, check-out 11:00 (early check-in subject to availability).',
    'Itinerary order may change because of weather, road or flight conditions.',
    'Rates are per person on twin sharing and may change until the booking is confirmed.'
  ]
};

function build(seed: PackageSeed): HolidayPackage {
  const dayItinerary: ItineraryDay[] = seed.days.map(([title, location, description, activities], i) => ({
    dayNumber: i + 1,
    title,
    location,
    description,
    activities,
    meals: i === 0 ? ['Dinner'] : i === seed.days.length - 1 ? ['Breakfast'] : ['Breakfast', 'Dinner'],
    hotelRecommendation: i < seed.hotels.length ? seed.hotels[i] : undefined
  }));
  return {
    id: `pkg-${seed.slug}`,
    slug: seed.slug,
    title: seed.title,
    destinationId: seed.destinationSlugs[0],
    destinationName: seed.destinationName,
    destinationSlugs: seed.destinationSlugs,
    region: seed.region,
    durationDays: seed.nights + 1,
    durationNights: seed.nights,
    startingPrice: seed.price,
    currency: 'INR',
    imageUrl: img(seed.image),
    galleryImages: (seed.gallery || []).map((k) => img(k)),
    badges: seed.badges,
    themes: seed.themes,
    overview: seed.overview,
    highlights: seed.highlights,
    dayItinerary,
    inclusions: seed.inclusions,
    exclusions: seed.exclusions || (seed.region === 'domestic' ? DOMESTIC_EXCLUSIONS : INTL_EXCLUSIONS),
    policies: POLICIES,
    gitSlots: buildSlots(seed)
  };
}

const SEEDS: PackageSeed[] = [
  // ───────────────────────── DOMESTIC ─────────────────────────
  {
    slug: 'sikkim-gangtok-pelling-darjeeling',
    title: 'Sikkim & Darjeeling: Gangtok, Tsomgo Lake & Pelling',
    destinationName: 'Sikkim & Darjeeling',
    destinationSlugs: ['sikkim', 'westbengal'],
    region: 'domestic',
    nights: 6,
    price: 23999,
    image: 'sikkim',
    gallery: ['darjeeling', 'himalaya'],
    badges: ['Bestseller', 'Kanchenjunga Views'],
    themes: ['hills', 'family', 'honeymoon'],
    overview: 'Monasteries, mountain lakes and toy-train country. Watch sunrise over Kanchenjunga from Tiger Hill, walk MG Marg in Gangtok and stand at 12,300 ft beside frozen Tsomgo Lake.',
    highlights: ['Tsomgo Lake & Baba Mandir', 'Pelling Skywalk & Rabdentse ruins', 'Tiger Hill sunrise', 'Darjeeling Himalayan Railway joy ride'],
    days: [
      ['Arrive Bagdogra / NJP – Drive to Gangtok', 'Gangtok', 'Pick-up from Bagdogra airport or NJP station and a scenic 4-hour drive along the Teesta river to Gangtok. Evening free on MG Marg.'],
      ['Tsomgo Lake & Baba Mandir Excursion', 'Tsomgo Lake', 'Full-day excursion to the glacial Tsomgo Lake (12,310 ft) and Baba Harbhajan Singh Mandir. Nathula Pass on permit availability (extra).', ['Tsomgo Lake', 'Baba Mandir']],
      ['Gangtok Local Sightseeing', 'Gangtok', 'Enchey Monastery, Namgyal Institute of Tibetology, Do Drul Chorten, Ganesh Tok and Tashi viewpoint.', ['Enchey Monastery', 'Ganesh Tok', 'Tashi Viewpoint']],
      ['Gangtok to Pelling', 'Pelling', 'Drive to Pelling in West Sikkim with stops at Rabdentse ruins. Evening views of Kanchenjunga from your hotel.'],
      ['Pelling Sightseeing – Skywalk & Khecheopalri Lake', 'Pelling', 'Pelling Skywalk, Chenrezig statue, Pemayangtse Monastery, Khecheopalri Lake and Kanchenjunga Falls.', ['Skywalk', 'Khecheopalri Lake', 'Kanchenjunga Falls']],
      ['Pelling to Darjeeling', 'Darjeeling', 'Drive through tea estates to Darjeeling. Evening at the Mall Road and Chowrasta.'],
      ['Tiger Hill Sunrise & Departure', 'Bagdogra', 'Early morning Tiger Hill sunrise and Batasia Loop, then transfer to Bagdogra / NJP for your onward journey.', ['Tiger Hill', 'Batasia Loop']]
    ],
    hotels: ['Hotel Sonam Delek or similar (3★)', 'Hotel Sonam Delek or similar (3★)', 'Hotel Sonam Delek or similar (3★)', 'Norbugang Resort or similar (3★)', 'Norbugang Resort or similar (3★)', 'Hotel Seven Seventeen or similar (3★)'],
    inclusions: ['6 nights in 3★ hotels with breakfast & dinner', 'Private Innova / Xylo for all transfers and sightseeing', 'Tsomgo Lake permit', 'Driver allowance, tolls and parking', 'Airport / station pick-up and drop'],
    slots: [['2027-03-14', 20, 9], ['2027-04-18', 20, 14, 25499]]
  },
  {
    slug: 'meghalaya-assam-arunachal-tawang',
    title: 'North East Explorer: Meghalaya, Kaziranga & Tawang',
    destinationName: 'Meghalaya, Assam & Arunachal',
    destinationSlugs: ['meghalaya', 'assam', 'arunachal'],
    region: 'domestic',
    nights: 9,
    price: 41999,
    image: 'meghalaya',
    gallery: ['darjeeling', 'sikkim'],
    badges: ['Offbeat', 'Living Root Bridges'],
    themes: ['adventure', 'hills'],
    overview: 'Three states in ten days: the waterfalls and root bridges of Meghalaya, one-horned rhinos at Kaziranga and the high-altitude monastery town of Tawang via Sela Pass.',
    highlights: ['Double-decker root bridge, Nongriat', 'Dawki crystal river', 'Kaziranga jeep safari', 'Sela Pass & Tawang Monastery'],
    days: [
      ['Arrive Guwahati – Drive to Shillong', 'Shillong', 'Visit Umiam Lake en route and check in at Shillong.'],
      ['Cherrapunji Day Trip', 'Cherrapunji', 'Seven Sisters Falls, Nohkalikai Falls, Mawsmai Cave and Eco Park.', ['Nohkalikai Falls', 'Mawsmai Cave']],
      ['Dawki & Mawlynnong', 'Dawki', 'Boat ride on the clear Umngot river at Dawki and Asia\'s cleanest village, Mawlynnong.', ['Umngot boat ride', 'Living root bridge, Riwai']],
      ['Shillong to Kaziranga', 'Kaziranga', 'Drive to Kaziranga National Park. Evening at the orchid park.'],
      ['Kaziranga Jeep Safari – Drive to Bhalukpong', 'Bhalukpong', 'Morning jeep safari in the central range, then drive to Bhalukpong on the Kameng river.', ['Jeep safari']],
      ['Bhalukpong to Dirang', 'Dirang', 'Drive into Arunachal via Bomdila monastery to the apple-orchard valley of Dirang.'],
      ['Dirang to Tawang via Sela Pass', 'Tawang', 'Cross the 13,700 ft Sela Pass and lake, Jaswant Garh war memorial, arrive Tawang.', ['Sela Pass', 'Jaswant Garh']],
      ['Tawang Sightseeing', 'Tawang', 'Tawang Monastery, war memorial and Madhuri (Sangetsar) lake on permit.', ['Tawang Monastery']],
      ['Tawang to Bomdila', 'Bomdila', 'Return drive to Bomdila with views of the eastern Himalaya.'],
      ['Drive to Guwahati – Departure', 'Guwahati', 'Drive to Guwahati airport for your flight home.']
    ],
    hotels: ['Hotel Pegasus Crown or similar', 'Hotel Pegasus Crown or similar', 'Hotel Pegasus Crown or similar', 'Iora Retreat or similar', 'Prashanti Lodge or similar', 'Dirang Boutique Cottages or similar', 'Hotel Tawang Heights or similar', 'Hotel Tawang Heights or similar', 'Hotel Siphiyang Phong or similar'],
    inclusions: ['9 nights accommodation with breakfast & dinner', 'Private vehicle for the full tour', 'Arunachal Inner Line Permit assistance', 'Kaziranga jeep safari', 'Driver allowance, tolls and parking']
  },
  {
    slug: 'leh-ladakh-nubra-pangong',
    title: 'Leh Ladakh: Nubra Valley, Khardung La & Pangong Lake',
    destinationName: 'Leh Ladakh',
    destinationSlugs: ['ladak'],
    region: 'domestic',
    nights: 6,
    price: 28999,
    image: 'ladakh',
    gallery: ['himalaya', 'trek'],
    badges: ['Group Departures', 'High Passes'],
    themes: ['adventure', 'hills'],
    overview: 'The classic Ladakh circuit with proper acclimatisation: monasteries around Leh, the world\'s highest motorable passes, Bactrian camels in Nubra and the blue of Pangong Tso.',
    highlights: ['Khardung La (17,982 ft)', 'Hunder sand dunes & camel safari', 'Overnight camp at Pangong', 'Thiksey & Hemis monasteries'],
    days: [
      ['Arrive Leh – Rest & Acclimatise', 'Leh', 'Arrive at Leh airport (11,500 ft). Complete rest for acclimatisation; evening walk to Shanti Stupa.'],
      ['Leh Sightseeing', 'Leh', 'Hall of Fame, Magnetic Hill, Gurudwara Pathar Sahib and the Indus–Zanskar confluence at Sangam.', ['Magnetic Hill', 'Sangam']],
      ['Leh to Nubra via Khardung La', 'Nubra', 'Cross Khardung La to Nubra Valley. Diskit Monastery and camel ride on the Hunder dunes.', ['Khardung La', 'Camel safari']],
      ['Nubra to Pangong via Shyok', 'Pangong', 'Drive along the Shyok river to Pangong Tso. Overnight in lakeside camps.'],
      ['Pangong to Leh via Chang La', 'Leh', 'Sunrise at the lake, drive back via Chang La; visit Thiksey and Shey palace.', ['Thiksey Monastery']],
      ['Leisure / Optional Rafting', 'Leh', 'Free day for shopping at Leh market or optional Zanskar river rafting.'],
      ['Departure from Leh', 'Leh', 'Transfer to Leh airport for your flight home.']
    ],
    hotels: ['Hotel Grand Dragon or similar', 'Hotel Grand Dragon or similar', 'Nubra Organic Retreat or similar', 'Pangong Sarai Camps or similar', 'Hotel Grand Dragon or similar', 'Hotel Grand Dragon or similar'],
    inclusions: ['6 nights accommodation (hotels + 1 night camp) with breakfast & dinner', 'Private Innova / Xylo from Leh airport to airport', 'Inner Line Permits and environment fees', 'Oxygen cylinder in vehicle', 'Camel safari in Hunder'],
    slots: [['2027-05-16', 24, 11], ['2027-06-06', 24, 17, 30999], ['2027-07-04', 24, 20, 30999]]
  },
  {
    slug: 'shimla-manali-solang-volvo',
    title: 'Shimla Manali: Kufri, Solang Valley & Atal Tunnel',
    destinationName: 'Shimla & Manali',
    destinationSlugs: ['manali', 'shimla'],
    region: 'domestic',
    nights: 5,
    price: 15999,
    image: 'manali',
    gallery: ['shimla', 'himalaya'],
    badges: ['Family Favourite', 'Snow Activities'],
    themes: ['hills', 'family', 'honeymoon'],
    overview: 'Himachal\'s two favourite hill towns in one easy loop: colonial Shimla, apple orchards of Kullu and snow at Solang and Atal Tunnel–Sissu.',
    highlights: ['Kufri & Mall Road, Shimla', 'Kullu river rafting stop', 'Solang Valley snow point', 'Atal Tunnel to Sissu'],
    days: [
      ['Delhi / Chandigarh to Shimla', 'Shimla', 'Pick-up from Chandigarh and drive to Shimla. Evening on the Mall Road and The Ridge.'],
      ['Kufri Excursion', 'Shimla', 'Half-day trip to Kufri and Green Valley; afternoon Jakhoo temple.', ['Kufri', 'Jakhoo Temple']],
      ['Shimla to Manali', 'Manali', 'Scenic drive via Kullu with a stop at Pandoh dam and shawl factories.'],
      ['Solang Valley & Atal Tunnel', 'Manali', 'Full day at Solang Valley and through Atal Tunnel to Sissu for snow (subject to road status).', ['Solang Valley', 'Atal Tunnel']],
      ['Manali Local', 'Manali', 'Hadimba temple, Vashisht hot springs, Club House and Old Manali cafés.', ['Hadimba Temple', 'Vashisht']],
      ['Manali to Chandigarh – Departure', 'Chandigarh', 'Drive back to Chandigarh for your onward journey.']
    ],
    hotels: ['Hotel Willow Banks or similar', 'Hotel Willow Banks or similar', 'Sterling Manali or similar', 'Sterling Manali or similar', 'Sterling Manali or similar'],
    inclusions: ['5 nights in 3★ hotels with breakfast & dinner', 'Private Dzire / Innova for transfers & sightseeing', 'Chandigarh pick-up & drop', 'Driver allowance, tolls and parking'],
    slots: [['2026-12-20', 30, 6, 17999], ['2027-01-10', 30, 19], ['2027-05-23', 30, 24, 16999]]
  },
  {
    slug: 'kerala-munnar-thekkady-alleppey',
    title: 'Kerala Backwaters: Munnar, Thekkady & Alleppey Houseboat',
    destinationName: 'Kerala',
    destinationSlugs: ['munnar', 'kerala'],
    region: 'domestic',
    nights: 5,
    price: 18499,
    image: 'keralaHouseboat',
    gallery: ['kerala'],
    badges: ['Houseboat Stay', 'Honeymoon Pick'],
    themes: ['honeymoon', 'family', 'hills'],
    overview: 'Tea hills, spice gardens and a night on a private houseboat — God\'s Own Country at an easy pace.',
    highlights: ['Munnar tea gardens & Eravikulam', 'Periyar spice plantation walk', 'Overnight private houseboat', 'Kathakali show'],
    days: [
      ['Arrive Kochi – Drive to Munnar', 'Munnar', 'Pick-up at Kochi and drive to Munnar via Cheeyappara and Valara waterfalls.'],
      ['Munnar Sightseeing', 'Munnar', 'Eravikulam National Park, Mattupetty dam, Echo Point and the tea museum.', ['Eravikulam', 'Tea Museum']],
      ['Munnar to Thekkady', 'Thekkady', 'Drive to Thekkady. Spice plantation walk and optional Periyar boat ride.', ['Spice plantation']],
      ['Thekkady to Alleppey Houseboat', 'Alleppey', 'Board a private houseboat and cruise the backwaters with all meals on board.', ['Houseboat cruise']],
      ['Alleppey to Kochi', 'Kochi', 'Disembark and drive to Kochi: Fort Kochi, Chinese fishing nets and Jew Town.', ['Fort Kochi']],
      ['Departure from Kochi', 'Kochi', 'Transfer to Kochi airport.']
    ],
    hotels: ['Munnar Tea Country Resort or similar', 'Munnar Tea Country Resort or similar', 'Spice Village or similar', 'Private deluxe houseboat', 'Fort Kochi Boutique Hotel or similar'],
    inclusions: ['5 nights accommodation incl. 1 night private houseboat', 'Breakfast daily; all meals on the houseboat', 'Private AC vehicle for transfers and sightseeing', 'Driver allowance, tolls and parking']
  },
  {
    slug: 'goa-beach-getaway',
    title: 'Goa Beach Getaway: North & South Goa',
    destinationName: 'Goa',
    destinationSlugs: ['goa'],
    region: 'domestic',
    nights: 3,
    price: 11999,
    image: 'goa',
    gallery: ['goa2'],
    badges: ['Weekend Escape'],
    themes: ['beach', 'honeymoon'],
    overview: 'Beaches, forts and Portuguese lanes — a short break that covers North and South Goa without rushing.',
    highlights: ['Fort Aguada & Calangute', 'Old Goa churches', 'Mandovi river sunset cruise', 'Palolem / Colva beaches'],
    days: [
      ['Arrive Goa – Beach Evening', 'North Goa', 'Pick-up from Goa airport (GOI/GOX) and check in. Evening at Baga or Calangute.'],
      ['North Goa Sightseeing', 'North Goa', 'Fort Aguada, Anjuna, Vagator and Chapora fort; evening Mandovi river cruise.', ['Fort Aguada', 'River cruise']],
      ['South Goa Sightseeing', 'South Goa', 'Old Goa churches, Mangueshi temple, Miramar and Colva beach.', ['Basilica of Bom Jesus']],
      ['Departure', 'Goa', 'Transfer to the airport.']
    ],
    hotels: ['Novotel Goa Resort or similar (4★)', 'Novotel Goa Resort or similar (4★)', 'Novotel Goa Resort or similar (4★)'],
    inclusions: ['3 nights in a 4★ resort with breakfast', 'Airport transfers in private AC car', 'North & South Goa sightseeing', 'Mandovi river cruise tickets']
  },
  {
    slug: 'andaman-port-blair-havelock-neil',
    title: 'Andaman Islands: Port Blair, Havelock & Neil',
    destinationName: 'Andaman',
    destinationSlugs: ['andaman'],
    region: 'domestic',
    nights: 5,
    price: 27999,
    image: 'andaman',
    gallery: ['goa2', 'maldives2'],
    badges: ['Radhanagar Beach', 'Ferry Included'],
    themes: ['beach', 'honeymoon', 'family'],
    overview: 'White-sand beaches and coral reefs without a passport: Cellular Jail, Radhanagar beach at sunset and snorkelling at Neil island.',
    highlights: ['Cellular Jail light & sound show', 'Radhanagar beach (Asia\'s best)', 'Elephant beach snorkelling', 'Natural Bridge, Neil island'],
    days: [
      ['Arrive Port Blair – Cellular Jail', 'Port Blair', 'Arrive Port Blair, Corbyn\'s Cove beach and the Cellular Jail light & sound show.', ['Cellular Jail']],
      ['Port Blair to Havelock', 'Havelock', 'Private ferry to Havelock. Sunset at Radhanagar beach.', ['Radhanagar Beach']],
      ['Elephant Beach', 'Havelock', 'Boat to Elephant beach for snorkelling and optional sea walk.', ['Snorkelling']],
      ['Havelock to Neil Island', 'Neil', 'Ferry to Neil. Natural Bridge, Laxmanpur and Bharatpur beaches.', ['Natural Bridge']],
      ['Neil to Port Blair', 'Port Blair', 'Ferry back to Port Blair; shopping at Aberdeen Bazaar.'],
      ['Departure', 'Port Blair', 'Transfer to Veer Savarkar airport.']
    ],
    hotels: ['Sea Shell Port Blair or similar', 'Symphony Palms Havelock or similar', 'Symphony Palms Havelock or similar', 'Summer Sands Neil or similar', 'Sea Shell Port Blair or similar'],
    inclusions: ['5 nights accommodation with breakfast', 'Private ferry tickets (Makruzz / Green Ocean)', 'All transfers and sightseeing in AC vehicle', 'Entry permits and Cellular Jail show tickets']
  },
  {
    slug: 'royal-rajasthan-jaipur-jodhpur-udaipur',
    title: 'Royal Rajasthan: Jaipur, Jodhpur & Udaipur',
    destinationName: 'Rajasthan',
    destinationSlugs: ['rajasthan'],
    region: 'domestic',
    nights: 6,
    price: 24999,
    image: 'jaipur',
    gallery: ['rajasthan'],
    badges: ['Heritage Stays'],
    themes: ['family', 'luxury'],
    overview: 'Forts, palaces and lake sunsets across the three great cities of Rajputana, staying in heritage hotels.',
    highlights: ['Amber Fort & Hawa Mahal', 'Mehrangarh Fort, Jodhpur', 'Lake Pichola boat ride', 'Ranakpur Jain temple'],
    days: [
      ['Arrive Jaipur', 'Jaipur', 'Pick-up from Jaipur and check in. Evening at Chokhi Dhani village.'],
      ['Jaipur Sightseeing', 'Jaipur', 'Amber Fort, Jal Mahal, City Palace, Jantar Mantar and Hawa Mahal.', ['Amber Fort', 'City Palace']],
      ['Jaipur to Jodhpur', 'Jodhpur', 'Drive to the Blue City. Evening at the clock tower market.'],
      ['Jodhpur Sightseeing', 'Jodhpur', 'Mehrangarh Fort, Jaswant Thada and Umaid Bhawan museum.', ['Mehrangarh Fort']],
      ['Jodhpur to Udaipur via Ranakpur', 'Udaipur', 'Stop at the marble Ranakpur Jain temple, arrive Udaipur.', ['Ranakpur Temple']],
      ['Udaipur Sightseeing', 'Udaipur', 'City Palace, Saheliyon ki Bari and a sunset boat ride on Lake Pichola.', ['Lake Pichola boat ride']],
      ['Departure from Udaipur', 'Udaipur', 'Transfer to Udaipur airport.']
    ],
    hotels: ['Shahpura House or similar (heritage)', 'Shahpura House or similar (heritage)', 'Ratan Vilas or similar (heritage)', 'Ratan Vilas or similar (heritage)', 'Hotel Udai Kothi or similar', 'Hotel Udai Kothi or similar'],
    inclusions: ['6 nights in heritage hotels with breakfast', 'Private AC car with driver for the tour', 'Lake Pichola boat ride', 'Driver allowance, tolls and parking']
  },
  {
    slug: 'golden-triangle-delhi-agra-jaipur',
    title: 'Golden Triangle: Delhi, Agra & Jaipur',
    destinationName: 'Delhi, Agra & Jaipur',
    destinationSlugs: ['delhi', 'uttarpradesh', 'rajasthan'],
    region: 'domestic',
    nights: 4,
    price: 14999,
    image: 'agra',
    gallery: ['delhi', 'jaipur'],
    badges: ['Taj Mahal Sunrise'],
    themes: ['family'],
    overview: 'India\'s most popular first trip: Mughal Delhi, the Taj Mahal at sunrise and the pink city of Jaipur.',
    highlights: ['Taj Mahal at sunrise', 'Agra Fort & Fatehpur Sikri', 'Qutub Minar & India Gate', 'Amber Fort'],
    days: [
      ['Arrive Delhi – City Tour', 'Delhi', 'Qutub Minar, India Gate, Humayun\'s Tomb and Lotus Temple.', ['Qutub Minar', 'Humayun\'s Tomb']],
      ['Delhi to Agra', 'Agra', 'Expressway drive to Agra. Agra Fort and Mehtab Bagh at sunset.', ['Agra Fort']],
      ['Taj Mahal Sunrise – Drive to Jaipur', 'Jaipur', 'Sunrise at the Taj Mahal, then drive to Jaipur via Fatehpur Sikri.', ['Taj Mahal', 'Fatehpur Sikri']],
      ['Jaipur Sightseeing', 'Jaipur', 'Amber Fort, City Palace, Hawa Mahal and Johari bazaar.', ['Amber Fort']],
      ['Jaipur to Delhi – Departure', 'Delhi', 'Drive back to Delhi airport.']
    ],
    hotels: ['Holiday Inn Mayur Vihar or similar', 'Crystal Sarovar Premiere or similar', 'Hotel Clarks Amer or similar', 'Hotel Clarks Amer or similar'],
    inclusions: ['4 nights in 4★ hotels with breakfast', 'Private AC car for the full tour', 'English-speaking local guides in each city', 'Driver allowance, tolls and parking']
  },
  {
    slug: 'kashi-ayodhya-prayagraj-spiritual',
    title: 'Spiritual Uttar Pradesh: Varanasi, Ayodhya & Prayagraj',
    destinationName: 'Varanasi & Ayodhya',
    destinationSlugs: ['uttarpradesh', 'bihar'],
    region: 'domestic',
    nights: 4,
    price: 13999,
    image: 'varanasi',
    badges: ['Ganga Aarti', 'Senior Friendly'],
    themes: ['spiritual', 'family'],
    overview: 'Kashi Vishwanath, the Ganga Aarti at Dashashwamedh ghat, Ram Janmabhoomi in Ayodhya and a holy dip at the Triveni Sangam.',
    highlights: ['Evening Ganga Aarti', 'Sunrise boat ride on the ghats', 'Ram Mandir, Ayodhya', 'Triveni Sangam, Prayagraj'],
    days: [
      ['Arrive Varanasi – Ganga Aarti', 'Varanasi', 'Check in and attend the evening Ganga Aarti at Dashashwamedh ghat.', ['Ganga Aarti']],
      ['Varanasi Temples & Sarnath', 'Varanasi', 'Sunrise boat ride, Kashi Vishwanath corridor, then Sarnath in the afternoon.', ['Boat ride', 'Kashi Vishwanath', 'Sarnath']],
      ['Varanasi to Ayodhya', 'Ayodhya', 'Drive to Ayodhya. Ram Mandir, Hanuman Garhi and Saryu Aarti.', ['Ram Mandir', 'Saryu Aarti']],
      ['Ayodhya to Prayagraj', 'Prayagraj', 'Drive to Prayagraj for the Triveni Sangam and Anand Bhawan.', ['Triveni Sangam']],
      ['Departure', 'Varanasi', 'Drive back to Varanasi airport / station.']
    ],
    hotels: ['Hotel Rivatas or similar', 'Hotel Rivatas or similar', 'Ramayana Hotel or similar', 'Hotel Kanha Shyam or similar'],
    inclusions: ['4 nights in 3★/4★ hotels with breakfast', 'Private AC car for the tour', 'Sunrise boat ride in Varanasi', 'Assistance for darshan (VIP passes extra)']
  },
  {
    slug: 'rishikesh-haridwar-mussoorie',
    title: 'Uttarakhand: Rishikesh, Haridwar & Mussoorie',
    destinationName: 'Uttarakhand',
    destinationSlugs: ['uttarakhand'],
    region: 'domestic',
    nights: 4,
    price: 13499,
    image: 'himalaya',
    gallery: ['trek'],
    badges: ['River Rafting'],
    themes: ['spiritual', 'adventure', 'hills'],
    overview: 'Yoga capital, the Har Ki Pauri aarti and the Queen of Hills — with optional white-water rafting on the Ganga.',
    highlights: ['Har Ki Pauri aarti', 'Lakshman & Ram Jhula', 'Ganga rafting (16 km)', 'Kempty Falls & Mall Road'],
    days: [
      ['Delhi to Haridwar', 'Haridwar', 'Drive to Haridwar for the Har Ki Pauri evening aarti.', ['Har Ki Pauri']],
      ['Haridwar to Rishikesh', 'Rishikesh', 'Lakshman Jhula, Beatles Ashram, Triveni Ghat aarti.', ['Beatles Ashram']],
      ['Rishikesh – Rafting Day', 'Rishikesh', 'Optional 16 km white-water rafting from Shivpuri; afternoon cafés and yoga.', ['Rafting']],
      ['Rishikesh to Mussoorie', 'Mussoorie', 'Drive up to Mussoorie: Kempty Falls, Gun Hill and Mall Road.', ['Kempty Falls']],
      ['Mussoorie to Delhi', 'Delhi', 'Drive back to Delhi via Dehradun.']
    ],
    hotels: ['Ganga Lahari or similar', 'Aloha on the Ganges or similar', 'Aloha on the Ganges or similar', 'Fortune Resort Grace or similar'],
    inclusions: ['4 nights accommodation with breakfast & dinner', 'Private AC car ex-Delhi', 'Driver allowance, tolls and parking']
  },
  {
    slug: 'coorg-mysore-weekend',
    title: 'Coorg & Mysore: Coffee Hills and Palaces',
    destinationName: 'Coorg & Mysore',
    destinationSlugs: ['karnataka'],
    region: 'domestic',
    nights: 3,
    price: 12499,
    image: 'karnataka',
    badges: ['From Bangalore'],
    themes: ['family', 'hills'],
    overview: 'A short break from Bangalore: Mysore Palace lit up at night, the Golden Temple at Bylakuppe and misty coffee estates of Coorg.',
    highlights: ['Mysore Palace illumination', 'Abbey Falls', 'Bylakuppe Golden Temple', 'Coffee plantation walk'],
    days: [
      ['Bangalore to Mysore', 'Mysore', 'Drive to Mysore. Chamundi Hills, Mysore Palace and Brindavan Gardens.', ['Mysore Palace']],
      ['Mysore to Coorg', 'Coorg', 'Bylakuppe Golden Temple and Dubare elephant camp en route to Coorg.', ['Golden Temple']],
      ['Coorg Sightseeing', 'Coorg', 'Abbey Falls, Raja\'s Seat and a coffee plantation walk.', ['Abbey Falls']],
      ['Coorg to Bangalore', 'Bangalore', 'Drive back to Bangalore.']
    ],
    hotels: ['Royal Orchid Metropole or similar', 'Coorg Cliff Resort or similar', 'Coorg Cliff Resort or similar'],
    inclusions: ['3 nights accommodation with breakfast', 'Private AC car ex-Bangalore', 'Coffee plantation walk']
  },

  // ───────────────────────── INTERNATIONAL ─────────────────────────
  {
    slug: 'bali-ubud-kintamani-seminyak',
    title: 'Bali Bliss: Ubud, Kintamani & Seminyak',
    destinationName: 'Bali',
    destinationSlugs: ['bali'],
    region: 'international',
    nights: 5,
    price: 39999,
    image: 'bali',
    badges: ['Honeymoon Pick', 'Visa on Arrival'],
    themes: ['honeymoon', 'beach'],
    overview: 'Rice terraces, jungle swings, volcano views and beach clubs — Bali split between the hills of Ubud and the coast of Seminyak.',
    highlights: ['Tegallalang rice terraces & Bali swing', 'Kintamani volcano view', 'Tanah Lot sunset temple', 'Nusa Penida day trip (optional)'],
    days: [
      ['Arrive Bali – Transfer to Ubud', 'Ubud', 'Meet at Denpasar airport and transfer to your Ubud villa.'],
      ['Kintamani & Ubud Tour', 'Ubud', 'Tegallalang terraces, Bali swing, coffee plantation and Kintamani volcano.', ['Bali Swing', 'Kintamani']],
      ['Ubud to Seminyak', 'Seminyak', 'Ubud monkey forest and art market, then move to Seminyak.', ['Monkey Forest']],
      ['Nusa Penida or Water Sports', 'Seminyak', 'Choose a Nusa Penida island tour or Tanjung Benoa water sports.'],
      ['Tanah Lot Sunset', 'Seminyak', 'Free day; evening at Tanah Lot temple for sunset.', ['Tanah Lot']],
      ['Departure', 'Denpasar', 'Transfer to the airport.']
    ],
    hotels: ['Alaya Resort Ubud or similar (pool villa)', 'Alaya Resort Ubud or similar (pool villa)', 'The Haven Seminyak or similar', 'The Haven Seminyak or similar', 'The Haven Seminyak or similar'],
    inclusions: ['5 nights (2 Ubud villa + 3 Seminyak) with breakfast', 'Private transfers and tours with English-speaking driver', 'Kintamani & Ubud tour', 'Tanah Lot sunset tour']
  },
  {
    slug: 'singapore-malaysia-family',
    title: 'Singapore & Malaysia: Sentosa, Genting & Kuala Lumpur',
    destinationName: 'Singapore & Malaysia',
    destinationSlugs: ['singapore', 'malaysia'],
    region: 'international',
    nights: 6,
    price: 62999,
    image: 'singapore',
    gallery: ['singaporeJewel', 'malaysia'],
    badges: ['Family Favourite', 'Group Departures'],
    themes: ['family'],
    overview: 'Two countries in a week: Universal Studios and Sentosa in Singapore, then the Petronas Towers and Genting Highlands in Malaysia.',
    highlights: ['Universal Studios Singapore', 'Gardens by the Bay', 'Petronas Twin Towers', 'Genting Highlands cable car'],
    days: [
      ['Arrive Singapore – Night Safari', 'Singapore', 'Arrive Changi, check in; evening Night Safari.', ['Night Safari']],
      ['Singapore City Tour & Gardens by the Bay', 'Singapore', 'Merlion Park, Marina Bay and Gardens by the Bay Flower Dome.', ['Gardens by the Bay']],
      ['Universal Studios', 'Sentosa', 'Full day at Universal Studios on Sentosa; Wings of Time show.', ['Universal Studios']],
      ['Coach to Kuala Lumpur', 'Kuala Lumpur', 'Coach transfer to Kuala Lumpur and evening at Bukit Bintang.'],
      ['Genting Highlands', 'Genting', 'Cable car to Genting Highlands with Batu Caves en route.', ['Batu Caves', 'Genting cable car']],
      ['KL City Tour', 'Kuala Lumpur', 'Petronas Towers photo stop, KL Tower, King\'s Palace.', ['Petronas Towers']],
      ['Departure from Kuala Lumpur', 'Kuala Lumpur', 'Transfer to KLIA for your flight home.']
    ],
    hotels: ['Hotel Boss or similar (3★)', 'Hotel Boss or similar (3★)', 'Hotel Boss or similar (3★)', 'Ibis Styles KL or similar', 'Ibis Styles KL or similar', 'Ibis Styles KL or similar'],
    inclusions: ['6 nights with breakfast', 'Singapore & Malaysia tourist visa assistance', 'Universal Studios, Night Safari & Gardens by the Bay tickets', 'Singapore–KL coach', 'All transfers on SIC basis', 'Indian dinners'],
    slots: [['2027-04-11', 30, 12], ['2027-05-09', 30, 22, 64999]]
  },
  {
    slug: 'maldives-overwater-villa',
    title: 'Maldives: Water Villa Escape',
    destinationName: 'Maldives',
    destinationSlugs: ['maldives'],
    region: 'international',
    nights: 3,
    price: 74999,
    image: 'maldives',
    gallery: ['maldives2'],
    badges: ['Honeymoon Pick', 'All Meals'],
    themes: ['honeymoon', 'beach', 'luxury'],
    overview: 'Three nights between a beach villa and an overwater villa with speedboat transfers and half-board meals.',
    highlights: ['Overwater villa night', 'House-reef snorkelling', 'Sunset dolphin cruise', 'Candle-lit dinner on the beach'],
    days: [
      ['Arrive Malé – Speedboat to Resort', 'Maldives', 'Speedboat transfer from Velana airport to your island resort.'],
      ['Snorkelling & Dolphin Cruise', 'Maldives', 'House-reef snorkelling and an evening sunset dolphin cruise.', ['Snorkelling', 'Dolphin cruise']],
      ['Overwater Villa Day', 'Maldives', 'Move to your water villa; spa or water sports at leisure.'],
      ['Departure', 'Malé', 'Speedboat back to the airport.']
    ],
    hotels: ['Adaaran Prestige Vadoo or similar (beach villa)', 'Adaaran Prestige Vadoo or similar (beach villa)', 'Adaaran Prestige Vadoo or similar (water villa)'],
    inclusions: ['3 nights with half board (breakfast & dinner)', 'Return speedboat transfers', 'Sunset dolphin cruise', 'Green tax'],
    exclusions: ['International airfare', 'Lunch and beverages unless upgraded to all-inclusive', 'Water sports and spa', 'GST 5% and TCS as applicable']
  },
  {
    slug: 'mauritius-island-holiday',
    title: 'Mauritius: North Coast, Île aux Cerfs & Chamarel',
    destinationName: 'Mauritius',
    destinationSlugs: ['mauritius'],
    region: 'international',
    nights: 5,
    price: 67999,
    image: 'mauritius',
    badges: ['Visa Free', 'Honeymoon Pick'],
    themes: ['honeymoon', 'beach'],
    overview: 'Lagoons, the seven-coloured earth of Chamarel and a catamaran day to Île aux Cerfs — visa-free for Indian passport holders.',
    highlights: ['Île aux Cerfs catamaran', 'Seven Coloured Earth', 'Grand Bassin temple', 'Port Louis waterfront'],
    days: [
      ['Arrive Mauritius', 'Mauritius', 'Airport pick-up and transfer to your beach resort.'],
      ['North Island Tour', 'Mauritius', 'Port Louis, Caudan waterfront, Fort Adelaide and Pamplemousses garden.', ['Port Louis']],
      ['Île aux Cerfs Catamaran', 'Mauritius', 'Full-day catamaran cruise with BBQ lunch.', ['Catamaran cruise']],
      ['South Tour – Chamarel', 'Mauritius', 'Grand Bassin, Trou aux Cerfs crater and Chamarel seven-coloured earth.', ['Chamarel']],
      ['Leisure Day', 'Mauritius', 'Free day on the beach or optional underwater sea walk.'],
      ['Departure', 'Mauritius', 'Transfer to the airport.']
    ],
    hotels: ['Sugar Beach Resort or similar', 'Sugar Beach Resort or similar', 'Sugar Beach Resort or similar', 'Sugar Beach Resort or similar', 'Sugar Beach Resort or similar'],
    inclusions: ['5 nights with half board', 'All transfers and tours on private basis', 'Île aux Cerfs catamaran with lunch', 'North & South island tours']
  },
  {
    slug: 'sri-lanka-kandy-ella-bentota',
    title: 'Sri Lanka: Kandy, Nuwara Eliya, Ella & Bentota',
    destinationName: 'Sri Lanka',
    destinationSlugs: ['srilanka'],
    region: 'international',
    nights: 5,
    price: 34999,
    image: 'srilanka',
    gallery: ['srilanka2'],
    badges: ['Scenic Train Ride'],
    themes: ['family', 'hills', 'beach'],
    overview: 'Temple of the Tooth, tea country by the famous blue train, the Nine Arch Bridge and a beach finish at Bentota.',
    highlights: ['Temple of the Tooth, Kandy', 'Kandy–Ella scenic train', 'Nine Arch Bridge', 'Bentota river safari'],
    days: [
      ['Arrive Colombo – Drive to Kandy', 'Kandy', 'Pinnawala elephant orphanage en route; evening Kandy cultural show.', ['Pinnawala']],
      ['Kandy to Nuwara Eliya', 'Nuwara Eliya', 'Temple of the Tooth, then tea factory visit on the way to Nuwara Eliya.', ['Temple of the Tooth', 'Tea factory']],
      ['Scenic Train to Ella', 'Ella', 'Take the famous hill-country train to Ella; Nine Arch Bridge and Little Adam\'s Peak.', ['Scenic train', 'Nine Arch Bridge']],
      ['Ella to Bentota', 'Bentota', 'Drive down to the south-west coast.'],
      ['Bentota Leisure & River Safari', 'Bentota', 'Madu river safari and turtle hatchery.', ['River safari']],
      ['Departure from Colombo', 'Colombo', 'Colombo city tour and airport drop.']
    ],
    hotels: ['Earl\'s Regency or similar', 'Araliya Green Hills or similar', '98 Acres Resort or similar', 'Centara Ceysands or similar', 'Centara Ceysands or similar'],
    inclusions: ['5 nights with breakfast & dinner', 'Private AC car with English-speaking chauffeur-guide', 'Kandy–Ella train tickets', 'Sri Lanka ETA assistance']
  },
  {
    slug: 'nepal-kathmandu-pokhara',
    title: 'Nepal: Kathmandu, Pokhara & Nagarkot',
    destinationName: 'Nepal',
    destinationSlugs: ['nepal'],
    region: 'international',
    nights: 5,
    price: 27999,
    image: 'nepal',
    badges: ['No Visa Needed', 'Everest Flight Option'],
    themes: ['family', 'spiritual', 'adventure'],
    overview: 'Pashupatinath and the old durbar squares, sunrise over the Annapurnas from Sarangkot and a Himalayan sunrise at Nagarkot.',
    highlights: ['Pashupatinath & Boudhanath', 'Sarangkot sunrise', 'Phewa Lake boating', 'Optional Everest mountain flight'],
    days: [
      ['Arrive Kathmandu', 'Kathmandu', 'Pick-up and evening at Thamel.'],
      ['Kathmandu Sightseeing', 'Kathmandu', 'Pashupatinath, Boudhanath stupa, Swayambhunath and Kathmandu Durbar Square.', ['Pashupatinath', 'Boudhanath']],
      ['Kathmandu to Pokhara', 'Pokhara', 'Scenic drive (or flight) to Pokhara; evening Phewa Lake.', ['Phewa Lake']],
      ['Pokhara Sightseeing', 'Pokhara', 'Sarangkot sunrise, Davis Falls, Gupteshwor cave, optional paragliding.', ['Sarangkot', 'Paragliding (optional)']],
      ['Pokhara to Nagarkot', 'Nagarkot', 'Drive to Nagarkot via Bhaktapur Durbar Square.', ['Bhaktapur']],
      ['Departure', 'Kathmandu', 'Himalayan sunrise, then transfer to Kathmandu airport.']
    ],
    hotels: ['Hotel Shanker or similar', 'Hotel Shanker or similar', 'Temple Tree Resort or similar', 'Temple Tree Resort or similar', 'Club Himalaya or similar'],
    inclusions: ['5 nights with breakfast', 'Private AC vehicle for transfers and sightseeing', 'Phewa Lake boating', 'Monument entry fees']
  },
  {
    slug: 'bhutan-paro-thimphu-punakha',
    title: 'Bhutan: Thimphu, Punakha & Tiger\'s Nest',
    destinationName: 'Bhutan',
    destinationSlugs: ['bhutan'],
    region: 'international',
    nights: 5,
    price: 47999,
    image: 'bhutan',
    badges: ['SDF Included', 'Tiger\'s Nest Hike'],
    themes: ['adventure', 'spiritual', 'hills'],
    overview: 'The Land of the Thunder Dragon: dzongs, prayer flags over Dochula pass and the cliff-side Tiger\'s Nest monastery.',
    highlights: ['Tiger\'s Nest (Taktsang) hike', 'Punakha Dzong', 'Dochula pass 108 chortens', 'Buddha Dordenma, Thimphu'],
    days: [
      ['Arrive Paro – Drive to Thimphu', 'Thimphu', 'Arrive Paro (or enter via Phuentsholing) and drive to Thimphu.'],
      ['Thimphu Sightseeing', 'Thimphu', 'Buddha Dordenma, Memorial Chorten, Tashichho Dzong and the Takin preserve.', ['Buddha Dordenma']],
      ['Thimphu to Punakha via Dochula', 'Punakha', 'Dochula pass, then Punakha Dzong and the suspension bridge.', ['Dochula', 'Punakha Dzong']],
      ['Punakha to Paro', 'Paro', 'Drive to Paro; National Museum and Rinpung Dzong.'],
      ['Tiger\'s Nest Hike', 'Paro', 'Hike to Taktsang monastery (4–5 hours round trip).', ['Tiger\'s Nest']],
      ['Departure', 'Paro', 'Transfer to Paro airport.']
    ],
    hotels: ['Hotel Norbuling or similar', 'Hotel Norbuling or similar', 'Lobesa Resort or similar', 'Tashi Namgay Resort or similar', 'Tashi Namgay Resort or similar'],
    inclusions: ['5 nights with all meals', 'Sustainable Development Fee (SDF) for Indian nationals', 'Licensed Bhutanese guide', 'Private vehicle', 'Entry permits']
  },
  {
    slug: 'georgia-tbilisi-kazbegi-batumi',
    title: 'Gorgeous Georgia: Tbilisi, Kazbegi & Batumi',
    destinationName: 'Georgia',
    destinationSlugs: ['batumi', 'georgia'],
    region: 'international',
    nights: 6,
    price: 59999,
    image: 'georgia',
    badges: ['E-Visa', 'Trending'],
    themes: ['adventure', 'honeymoon', 'hills'],
    overview: 'Old Tbilisi\'s sulphur baths, the Caucasus at Kazbegi and the Black Sea boulevard of Batumi — Europe-feel at a friendlier price.',
    highlights: ['Old Tbilisi & cable car', 'Gergeti Trinity church, Kazbegi', 'Ananuri fortress', 'Batumi boulevard & Ali-Nino'],
    days: [
      ['Arrive Tbilisi', 'Tbilisi', 'Airport pick-up and evening walk in Old Tbilisi.'],
      ['Tbilisi City Tour', 'Tbilisi', 'Narikala fortress by cable car, sulphur baths, Peace Bridge and Mtatsminda.', ['Narikala', 'Cable car']],
      ['Kazbegi Excursion', 'Kazbegi', 'Georgian Military Road, Ananuri, Gudauri viewpoint and Gergeti Trinity church.', ['Ananuri', 'Gergeti Trinity']],
      ['Tbilisi to Batumi', 'Batumi', 'Transfer to Batumi via Kutaisi.'],
      ['Batumi City Tour', 'Batumi', 'Batumi boulevard, Ali & Nino statue, botanical garden.', ['Botanical garden']],
      ['Leisure in Batumi', 'Batumi', 'Free day at the Black Sea.'],
      ['Departure', 'Batumi', 'Transfer to Batumi airport.']
    ],
    hotels: ['Hotel Astoria Tbilisi or similar', 'Hotel Astoria Tbilisi or similar', 'Hotel Astoria Tbilisi or similar', 'Wyndham Batumi or similar', 'Wyndham Batumi or similar', 'Wyndham Batumi or similar'],
    inclusions: ['6 nights with breakfast', 'Georgia e-visa assistance', 'Private transfers and tours with driver', 'Kazbegi day tour', 'Tbilisi cable car tickets']
  },
  {
    slug: 'turkey-istanbul-cappadocia',
    title: 'Turkey: Istanbul & Cappadocia Balloon Experience',
    destinationName: 'Turkey',
    destinationSlugs: ['turkey'],
    region: 'international',
    nights: 7,
    price: 94999,
    image: 'turkey',
    gallery: ['istanbul'],
    badges: ['Hot-Air Balloon', 'Group Departures'],
    themes: ['honeymoon', 'luxury', 'adventure'],
    overview: 'Two continents in Istanbul, then the fairy chimneys of Cappadocia from a sunrise hot-air balloon and a night in a cave hotel.',
    highlights: ['Hagia Sophia & Blue Mosque', 'Bosphorus cruise', 'Sunrise balloon flight', 'Cave hotel stay'],
    days: [
      ['Arrive Istanbul', 'Istanbul', 'Airport pick-up and evening at Taksim / Istiklal street.'],
      ['Istanbul Old City', 'Istanbul', 'Hagia Sophia, Blue Mosque, Basilica Cistern and the Grand Bazaar.', ['Hagia Sophia', 'Grand Bazaar']],
      ['Bosphorus Cruise', 'Istanbul', 'Bosphorus cruise and Dolmabahçe palace.', ['Bosphorus cruise']],
      ['Fly to Cappadocia', 'Cappadocia', 'Domestic flight to Kayseri / Nevşehir; check in to a cave hotel.'],
      ['Balloon Flight & Red Tour', 'Cappadocia', 'Sunrise hot-air balloon, then Göreme open-air museum and Uçhisar castle.', ['Hot-air balloon', 'Göreme']],
      ['Green Tour', 'Cappadocia', 'Derinkuyu underground city and Ihlara valley walk.', ['Underground city']],
      ['Return to Istanbul', 'Istanbul', 'Fly back to Istanbul; evening free.'],
      ['Departure', 'Istanbul', 'Transfer to Istanbul airport.']
    ],
    hotels: ['Hotel Golden Horn or similar', 'Hotel Golden Horn or similar', 'Hotel Golden Horn or similar', 'Cappadocia Cave Suites or similar', 'Cappadocia Cave Suites or similar', 'Cappadocia Cave Suites or similar', 'Hotel Golden Horn or similar'],
    inclusions: ['7 nights with breakfast (incl. 3 nights cave hotel)', 'Sunrise hot-air balloon ride', 'Istanbul–Cappadocia return flights', 'Guided tours with entrance fees', 'Turkey e-visa assistance'],
    slots: [['2027-04-24', 20, 7], ['2027-09-18', 20, 16, 99999]]
  },
  {
    slug: 'south-korea-seoul-nami-busan',
    title: 'South Korea: Seoul, Nami Island & Busan',
    destinationName: 'South Korea',
    destinationSlugs: ['seoul'],
    region: 'international',
    nights: 6,
    price: 104999,
    image: 'korea',
    gallery: ['busan'],
    badges: ['K-Culture', 'Bullet Train'],
    themes: ['family', 'adventure'],
    overview: 'Palaces and K-pop streets in Seoul, the tree-lined Nami Island, and the beaches and colourful hillside village of Busan by KTX bullet train.',
    highlights: ['Gyeongbokgung palace in hanbok', 'Nami Island & Petite France', 'KTX bullet train', 'Gamcheon culture village'],
    days: [
      ['Arrive Seoul', 'Seoul', 'Airport pick-up from Incheon; evening at Myeongdong.'],
      ['Seoul City Tour', 'Seoul', 'Gyeongbokgung palace (hanbok experience), Bukchon hanok village and N Seoul Tower.', ['Gyeongbokgung', 'N Seoul Tower']],
      ['Nami Island Day Trip', 'Nami Island', 'Nami Island, Petite France and the Garden of Morning Calm.', ['Nami Island']],
      ['Lotte World / Leisure', 'Seoul', 'Lotte World theme park or shopping at Hongdae and Gangnam.'],
      ['KTX to Busan', 'Busan', 'Bullet train to Busan; Haeundae beach and Busan X the Sky.', ['KTX train']],
      ['Busan Sightseeing', 'Busan', 'Gamcheon culture village, Jagalchi fish market and Haedong Yonggungsa temple.', ['Gamcheon village']],
      ['Departure', 'Busan', 'Transfer to Gimhae airport.']
    ],
    hotels: ['Lotte City Hotel Myeongdong or similar', 'Lotte City Hotel Myeongdong or similar', 'Lotte City Hotel Myeongdong or similar', 'Lotte City Hotel Myeongdong or similar', 'Shilla Stay Haeundae or similar', 'Shilla Stay Haeundae or similar'],
    inclusions: ['6 nights with breakfast', 'Seoul–Busan KTX ticket', 'Guided tours with entrance fees', 'Korea visa / K-ETA assistance', 'Airport transfers']
  },
  {
    slug: 'europe-paris-switzerland',
    title: 'Europe: Paris & Swiss Alps with Mt Titlis',
    destinationName: 'France & Switzerland',
    destinationSlugs: ['france', 'switzerland'],
    region: 'international',
    nights: 8,
    price: 184999,
    image: 'switzerland',
    gallery: ['paris'],
    badges: ['Schengen Visa Help', 'Group Departures'],
    themes: ['honeymoon', 'luxury', 'family'],
    overview: 'The Eiffel Tower and Seine cruise in Paris, then the Swiss Alps — Mt Titlis, Lucerne, Interlaken and the Jungfraujoch "Top of Europe".',
    highlights: ['Eiffel Tower 2nd level', 'Seine river cruise', 'Mt Titlis rotair', 'Jungfraujoch (optional)'],
    days: [
      ['Arrive Paris', 'Paris', 'Airport transfer and evening at leisure.'],
      ['Paris City Tour & Eiffel Tower', 'Paris', 'Arc de Triomphe, Champs-Élysées, Eiffel Tower 2nd level and Seine cruise.', ['Eiffel Tower', 'Seine cruise']],
      ['Disneyland or Louvre', 'Paris', 'Choose Disneyland Paris or the Louvre and Montmartre.'],
      ['TGV to Switzerland', 'Zurich', 'High-speed train to Zurich and drive to your Swiss hotel.'],
      ['Mt Titlis & Lucerne', 'Lucerne', 'Mt Titlis with the rotating cable car and Lucerne old town.', ['Mt Titlis']],
      ['Interlaken & Jungfraujoch', 'Interlaken', 'Optional Jungfraujoch excursion or Interlaken and Lake Brienz.'],
      ['Rhine Falls & Zurich', 'Zurich', 'Rhine Falls and Zurich old town.', ['Rhine Falls']],
      ['Leisure Day', 'Switzerland', 'Free day to explore with your Swiss Travel Pass.'],
      ['Departure', 'Zurich', 'Transfer to Zurich airport.']
    ],
    hotels: ['Novotel Paris Est or similar', 'Novotel Paris Est or similar', 'Novotel Paris Est or similar', 'Hotel Krone Unterstrass or similar', 'Hotel Krone Unterstrass or similar', 'Hotel Krone Unterstrass or similar', 'Hotel Krone Unterstrass or similar', 'Hotel Krone Unterstrass or similar'],
    inclusions: ['8 nights with breakfast', 'Paris–Zurich TGV ticket', 'Mt Titlis excursion', 'Eiffel Tower & Seine cruise tickets', 'Schengen visa documentation support', 'Indian dinners'],
    slots: [['2027-05-02', 25, 10], ['2027-06-13', 25, 18, 194999]]
  }
];

export const EXTRA_PACKAGES: HolidayPackage[] = SEEDS.map(build);
