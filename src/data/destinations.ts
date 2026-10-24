import { Destination } from '../types/travel';

export const DESTINATIONS: Destination[] = [
  // Domestic
  {
    id: 'kashmir',
    name: 'Kashmir',
    slug: 'kashmir',
    region: 'domestic',
    category: 'Valleys & Snow',
    packageCount: 3,
    imageUrl: 'https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'ladakh',
    name: 'Leh Ladakh',
    slug: 'ladakh',
    region: 'domestic',
    category: 'Adventure & Mountains',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'shimla-manali',
    name: 'Shimla Manali',
    slug: 'shimla-manali',
    region: 'domestic',
    category: 'Hill Stations',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'alleppey-kerala',
    name: 'Kerala & Alleppey',
    slug: 'alleppey',
    region: 'domestic',
    category: 'Backwaters & Nature',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=800&q=80',
    popular: true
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
    name: 'Meghalaya & Assam',
    slug: 'meghalaya',
    region: 'domestic',
    category: 'Waterfalls & Caves',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?auto=format&fit=crop&w=800&q=80',
    popular: false
  },

  // International
  {
    id: 'thailand',
    name: 'Thailand (Bangkok & Phuket)',
    slug: 'thailand',
    region: 'international',
    category: 'Tropical & Island Escapes',
    packageCount: 3,
    imageUrl: 'https://images.unsplash.com/photo-1506665531195-3566af2b4dfa?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'dubai',
    name: 'Dubai & Abu Dhabi',
    slug: 'dubai',
    region: 'international',
    category: 'Luxury & Skyscrapers',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'vietnam',
    name: 'Vietnam & Phu Quoc',
    slug: 'vietnam',
    region: 'international',
    category: 'Culture & Scenic Bays',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'singapore',
    name: 'Singapore & Malaysia',
    slug: 'singapore',
    region: 'international',
    category: 'Modern Metropolis & Cruises',
    packageCount: 2,
    imageUrl: 'https://images.unsplash.com/photo-1565967511849-76a60a516170?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'maldives',
    name: 'Maldives',
    slug: 'maldives',
    region: 'international',
    category: 'Overwater Luxury & Honeymoon',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=800&q=80',
    popular: true
  },
  {
    id: 'bali',
    name: 'Bali (Indonesia)',
    slug: 'bali',
    region: 'international',
    category: 'Beaches & Temples',
    packageCount: 1,
    imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80',
    popular: true
  }
];
