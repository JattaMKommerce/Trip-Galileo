import { ImageKey } from './images';

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  image: ImageKey;
  category: string;
  readMinutes: number;
  date: string; // ISO
  relatedDestination?: string; // navbar destination slug
  sections: Array<{ heading?: string; paragraphs: string[]; bullets?: string[] }>;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'best-time-to-visit-dubai',
    title: 'Best Time to Visit Dubai (Month-by-Month Guide)',
    excerpt: 'Weather, prices and festivals across the year — and when you can still get a good deal.',
    image: 'dubai',
    category: 'Destination Guide',
    readMinutes: 5,
    date: '2026-10-12',
    relatedDestination: 'dubai',
    sections: [
      {
        paragraphs: [
          'Dubai is a year-round destination, but the experience changes a lot with the season. Here is how to pick the right month for your trip and budget.'
        ]
      },
      {
        heading: 'November to March: peak season',
        paragraphs: [
          'Daytime temperatures sit between 24°C and 30°C, which is ideal for desert safaris, beach days and walking around the old souks. This is also when the Dubai Shopping Festival, Global Village and most outdoor events run.',
          'Hotel rates are at their highest, especially over Christmas, New Year and Diwali. Book 6–8 weeks ahead to lock in good rates.'
        ]
      },
      {
        heading: 'April, May and October: shoulder season',
        paragraphs: [
          'It is warmer (30°C–36°C) but still comfortable in the mornings and evenings. Hotels drop prices noticeably and attractions are less crowded.'
        ]
      },
      {
        heading: 'June to September: summer deals',
        paragraphs: [
          'Temperatures cross 40°C, so plan for indoor attractions: Burj Khalifa, Dubai Mall, Museum of the Future, IMG Worlds and Ski Dubai. Five-star hotels can cost 40–50% less than in winter, which makes it a good time for families on a budget.'
        ]
      },
      {
        heading: 'Our tips',
        paragraphs: [],
        bullets: [
          'Book Burj Khalifa sunset slots early — they sell out first.',
          'Desert safari is best in the cooler months; in summer choose the evening slot.',
          'Indian travellers holding a valid US visa or UK/EU residence may be eligible for visa on arrival — ask our visa desk.'
        ]
      }
    ]
  },
  {
    slug: 'maldives-honeymoon-planning-guide',
    title: 'Maldives Honeymoon: How to Plan It Without Overspending',
    excerpt: 'Beach villa or water villa, half board or all-inclusive, speedboat or seaplane — the choices that matter most.',
    image: 'maldives',
    category: 'Honeymoon',
    readMinutes: 6,
    date: '2026-09-28',
    relatedDestination: 'maldives',
    sections: [
      {
        paragraphs: [
          'The Maldives is the honeymoon most couples dream of, and it is easy to overspend. Three decisions drive most of the cost: the transfer type, the villa type and the meal plan.'
        ]
      },
      {
        heading: '1. Choose the transfer before the resort',
        paragraphs: [
          'Resorts within speedboat distance of Malé (30–60 minutes) save you ₹40,000–₹70,000 per couple compared with seaplane resorts, and you can arrive or leave at any time of day.'
        ]
      },
      {
        heading: '2. Split your stay between villas',
        paragraphs: [
          'A popular way to save is two nights in a beach villa and one or two nights in a water villa. You get the overwater experience and photos for a fraction of the cost.'
        ]
      },
      {
        heading: '3. Pick the meal plan carefully',
        paragraphs: [
          'Everything on a resort island is expensive. Half board (breakfast and dinner) is usually the sweet spot; all-inclusive makes sense if you drink or plan to spend most days at the resort.'
        ]
      },
      {
        heading: 'Best time to go',
        paragraphs: ['November to April is the dry season with calm seas. May to October brings showers but also the best prices and excellent manta-ray season.'],
        bullets: ['Visa: free 30-day visa on arrival.', 'Budget: from about ₹75,000 per person for 3 nights including transfers and half board.']
      }
    ]
  },
  {
    slug: 'choose-family-holiday-package',
    title: 'How to Choose the Right Family Holiday Package',
    excerpt: 'A checklist for travelling with kids or parents: pace, rooms, food, transfers and what to ask before you pay.',
    image: 'family',
    category: 'Travel Tips',
    readMinutes: 4,
    date: '2026-09-05',
    sections: [
      {
        paragraphs: ['Family trips go wrong for small reasons: a 7-hour drive on day one, rooms that don\'t fit everyone, or no vegetarian food. Use this checklist before you confirm a package.']
      },
      {
        heading: 'Check the pace',
        paragraphs: ['Look for a maximum of one long transfer every two days and at least one free half-day. Itineraries that change hotels every night are tiring for kids and seniors.']
      },
      {
        heading: 'Rooms and beds',
        paragraphs: ['Confirm how many people each room fits. Ask for interconnecting or family rooms, and check whether children above 5 are charged as extra-bed or no-bed.']
      },
      {
        heading: 'Questions to ask before paying',
        paragraphs: [],
        bullets: [
          'Is the vehicle private or shared (SIC)?',
          'Which meals are included, and is Indian / vegetarian food available?',
          'What is the cancellation schedule?',
          'Are monument tickets, guides and permits included?',
          'Who do we call on the ground if something goes wrong?'
        ]
      }
    ]
  },
  {
    slug: 'ladakh-first-timer-guide',
    title: 'Ladakh for First-Timers: Acclimatisation, Permits and Packing',
    excerpt: 'What to know before you go to 11,500 ft — the rest day, permits, roads and what to pack.',
    image: 'ladakh',
    category: 'Destination Guide',
    readMinutes: 5,
    date: '2026-08-20',
    relatedDestination: 'ladak',
    sections: [
      {
        paragraphs: ['Ladakh is one of the most rewarding trips in India, but altitude is real. A well-planned itinerary makes the difference between a great trip and a miserable one.']
      },
      {
        heading: 'Day one is a rest day',
        paragraphs: ['Leh sits at 11,500 ft. Spend the first 24 hours resting, drink plenty of water and avoid alcohol. Do not plan Khardung La or Pangong in the first two days.']
      },
      {
        heading: 'Permits',
        paragraphs: ['Indian nationals need an Inner Line Permit and environment fee for Nubra, Pangong and Tso Moriri. We arrange these for every Ladakh package.']
      },
      {
        heading: 'Packing list',
        paragraphs: [],
        bullets: ['Warm layers even in summer — nights can drop below 5°C', 'Sunscreen SPF 50, sunglasses and lip balm', 'Basic medicines; consult your doctor about altitude medication', 'Cash — ATMs outside Leh are unreliable']
      }
    ]
  }
];

export function getPost(slug: string) {
  return BLOG_POSTS.find((p) => p.slug === slug);
}
