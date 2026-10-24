import { Destination } from '../types/travel';

export const DESTINATIONS: Destination[] = [
  // Domestic Cities & Regions
  {
    id: 'kashmir',
    name: 'Kashmir & Gulmarg',
    slug: 'kashmir',
    region: 'domestic',
    category: 'Valleys & Snow',
    packageCount: 3,
    imageUrl: 'https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'shimla-manali',
    name: 'Shimla & Manali',
    slug: 'shimla-manali',
    region: 'domestic',
    category: 'Himachal Hill Stations',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'ladakh',
    name: 'Leh Ladakh',
    slug: 'ladakh',
    region: 'domestic',
    category: 'High Altitude Passes',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'alleppey-kerala',
    name: 'Kerala & Munnar',
    slug: 'alleppey',
    region: 'domestic',
    category: 'Backwaters & Tea Hills',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'goa',
    name: 'Goa Beaches',
    slug: 'goa',
    region: 'domestic',
    category: 'Sun, Sand & Nightlife',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan (Jaipur & Udaipur)',
    slug: 'rajasthan',
    region: 'domestic',
    category: 'Royal Palaces & Forts',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'andaman',
    name: 'Andaman & Havelock',
    slug: 'andaman',
    region: 'domestic',
    category: 'Island Coral Reefs',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'uttarakhand',
    name: 'Uttarakhand (Rishikesh & Nainital)',
    slug: 'uttarakhand',
    region: 'domestic',
    category: 'Rivers & Himalayan Lakes',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    popular: false
  },
  {
    id: 'sikkim',
    name: 'Sikkim & Darjeeling',
    slug: 'sikkim',
    region: 'domestic',
    category: 'Eastern Himalayas',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1622308644420-a68132b43b67?auto=format&fit=crop&w=800&q=80',
    popular: false
  },
  {
    id: 'meghalaya',
    name: 'Meghalaya & Shillong',
    slug: 'meghalaya',
    region: 'domestic',
    category: 'Living Root Bridges & Waterfalls',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?auto=format&fit=crop&w=800&q=80',
    popular: false
  },

  // International Cities & Countries
  {
    id: 'dubai',
    name: 'Dubai & Abu Dhabi',
    slug: 'dubai',
    region: 'international',
    category: 'Luxury, Safaris & Glamour',
    packageCount: 3,
    imageUrl: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'thailand',
    name: 'Thailand (Bangkok & Phuket)',
    slug: 'thailand',
    region: 'international',
    category: 'Tropical Islands & Night Markets',
    packageCount: 3,
    imageUrl: 'https://images.unsplash.com/photo-1506665531195-3566af2b4dfa?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'bali',
    name: 'Bali & Nusa Penida',
    slug: 'bali',
    region: 'international',
    category: 'Beaches, Waterfalls & Temples',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'vietnam',
    name: 'Vietnam (Hanoi & Halong)',
    slug: 'vietnam',
    region: 'international',
    category: 'Limestone Bays & Heritage',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'singapore',
    name: 'Singapore & Sentosa',
    slug: 'singapore',
    region: 'international',
    category: 'Futuristic City & Universal Studios',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1565967511849-76a60a516170?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'maldives',
    name: 'Maldives Private Atolls',
    slug: 'maldives',
    region: 'international',
    category: 'Overwater Villas & Turquoise Lagoons',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'europe',
    name: 'Europe (Swiss & Paris)',
    slug: 'europe',
    region: 'international',
    category: 'Alpine Peaks & Romantic Capitals',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'turkey',
    name: 'Turkey (Istanbul & Cappadocia)',
    slug: 'turkey',
    region: 'international',
    category: 'Hot Air Balloons & Bosphorus',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=800&q=80',
    popular: false
  },
  {
    id: 'malaysia',
    name: 'Malaysia (KL & Langkawi)',
    slug: 'malaysia',
    region: 'international',
    category: 'Twin Towers & Rainforest Cable Cars',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=800&q=80',
    popular: false
  },
  {
    id: 'srilanka',
    name: 'Sri Lanka (Bentota & Kandy)',
    slug: 'srilanka',
    region: 'international',
    category: 'Tea Country, Elephants & Coastal Stays',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1586861635167-e5223aadc9fe?auto=format&fit=crop&w=800&q=80',
    popular: false
  }
];
