import { ImageKey } from './images';

export const TESTIMONIALS: Array<{ author: string; trip: string; quote: string; image: ImageKey }> = [
  {
    author: 'Mohd. Dillnawaj',
    trip: 'Dubai Adventure & Desert Safari',
    quote: 'Dubai was planned perfectly. Hotel location, transfers and sightseeing were very well managed — our family felt completely safe throughout.',
    image: 'dubai'
  },
  {
    author: 'Najam Naqvi',
    trip: 'Kashmir Paradise Tour',
    quote: 'The houseboat and resort suggestion was excellent. Every voucher and gondola slot was shared on time, without a single delay.',
    image: 'kashmir'
  },
  {
    author: 'Mohit Singh',
    trip: 'Thailand Highlights',
    quote: 'Good hotels and a clear day-wise plan made our family trip effortless. The speedboat to Phi Phi Island was unforgettable.',
    image: 'thailand'
  },
  {
    author: 'Avanish Singh',
    trip: 'Vietnam Discovery & Halong Cruise',
    quote: 'A beautiful itinerary and quick support through the whole journey. The overnight Halong Bay cruise was luxury at its finest.',
    image: 'vietnam'
  },
  {
    author: 'Ratan Srivastava',
    trip: 'Shimla & Manali Family Escape',
    quote: 'Flights, hotels and our private driver were coordinated professionally. Our next international holiday is with TripGalileo.',
    image: 'manali'
  }
];

export const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'How does booking a customised holiday work?',
    a: 'Browse a journey or send an enquiry. Your travel specialist calls or WhatsApps you, understands your pace and budget, adjusts the day plan and hotels, and sends a clear, itemised quotation.'
  },
  {
    q: 'Are flights and visas included in the price?',
    a: 'Every quote lists inclusions clearly. Packages include hotels, transfers, breakfast and sightseeing. Flights and visa processing can be added into the same quote.'
  },
  {
    q: 'What is the cancellation and refund policy?',
    a: 'Hotels and flights follow their own supplier rules. Our packages refund or credit your booking when cancelled with enough notice — the exact schedule is shared before you pay any deposit.'
  },
  {
    q: 'Will someone help us during the trip?',
    a: 'Yes. Every booking has a dedicated trip manager on WhatsApp, and local drivers and partners are with you from airport arrival to departure.'
  },
  {
    q: 'Can I pay in instalments?',
    a: 'Yes. For trips more than 30 days away, a 25–40% deposit confirms the booking and the balance is paid in scheduled instalments before vouchers are issued.'
  }
];

/** Best months to visit (1–12), keyed by navbar destination slug. */
export const BEST_MONTHS: Record<string, number[]> = {
  kashmir: [3, 4, 5, 6, 9, 10, 12, 1, 2],
  ladak: [5, 6, 7, 8, 9],
  manali: [3, 4, 5, 6, 10, 12, 1, 2],
  shimla: [3, 4, 5, 6, 10, 12, 1],
  munnar: [9, 10, 11, 12, 1, 2, 3],
  kerala: [9, 10, 11, 12, 1, 2, 3],
  goa: [11, 12, 1, 2],
  andaman: [11, 12, 1, 2, 3, 4],
  rajasthan: [10, 11, 12, 1, 2, 3],
  delhi: [10, 11, 12, 1, 2, 3],
  uttarpradesh: [10, 11, 12, 1, 2, 3],
  uttarakhand: [3, 4, 5, 6, 9, 10, 11],
  karnataka: [10, 11, 12, 1, 2, 3, 4, 5],
  sikkim: [3, 4, 5, 10, 11, 12],
  westbengal: [3, 4, 5, 10, 11, 12],
  meghalaya: [10, 11, 12, 1, 2, 3, 4],
  assam: [11, 12, 1, 2, 3, 4],
  arunachal: [10, 11, 3, 4],
  thailand: [11, 12, 1, 2, 3, 4],
  dubai: [11, 12, 1, 2, 3],
  vietnam: [2, 3, 4, 5, 8, 9, 10],
  bali: [4, 5, 6, 7, 8, 9, 10],
  singapore: [2, 3, 4, 5, 6, 7, 8, 12],
  malaysia: [2, 3, 4, 5, 6, 7, 8],
  maldives: [11, 12, 1, 2, 3, 4],
  mauritius: [5, 6, 7, 8, 9, 10, 11, 12],
  srilanka: [12, 1, 2, 3, 4],
  nepal: [10, 11, 3, 4, 5],
  bhutan: [3, 4, 5, 9, 10, 11],
  batumi: [5, 6, 7, 8, 9, 10],
  turkey: [4, 5, 6, 9, 10],
  seoul: [3, 4, 5, 9, 10, 11],
  france: [5, 6, 7, 8, 9],
  switzerland: [5, 6, 7, 8, 9, 12]
};

export const MONTH_NOTES: string[] = [
  'January — snow in Gulmarg and Manali, winter sun in Goa, Kerala and the Maldives.',
  'February — clear skies across Rajasthan, Sri Lanka and Southeast Asia.',
  'March — spring blooms in Kashmir and the North East; Vietnam is at its best.',
  'April — tulips in Srinagar, cherry blossoms in Seoul, calm seas in the Andamans.',
  'May — high-altitude season opens: Ladakh, Sikkim and the Swiss Alps.',
  'June — Ladakh road trips, Bali\'s dry season and long European summer days.',
  'July — Ladakh, Bali and Mauritius; monsoon magic for Kerala lovers.',
  'August — Georgia, Bali and Ladakh before the passes close.',
  'September — Europe without the crowds; Vietnam and Bhutan come alive.',
  'October — the great travel month: Rajasthan, Nepal, Bhutan and Turkey.',
  'November — winter sun in Thailand and Dubai, the Andamans reopen.',
  'December — snow in Kashmir, Christmas in Europe, beaches in Goa and the Maldives.'
];
