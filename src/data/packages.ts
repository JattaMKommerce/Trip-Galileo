import { HolidayPackage } from '../types/travel';

export const HOLIDAY_PACKAGES: HolidayPackage[] = [
  {
    id: 'pkg-thailand-01',
    slug: 'thailand-bangkok-pattaya-phuket',
    title: 'Thailand Highlights: Bangkok, Pattaya & Phuket Island',
    destinationId: 'thailand',
    destinationName: 'Thailand',
    region: 'international',
    durationDays: 7,
    durationNights: 6,
    startingPrice: 38999,
    currency: 'INR',
    imageUrl: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=1000&q=80',
    badges: ['Bestseller', 'Fixed Departure Available', 'Free Visa on Arrival'],
    overview: 'Explore the vibrant cities, glittering Buddhist temples, and breathtaking Andaman beaches of Thailand. Includes private transfers, premium 4-star stays, Coral Island speedboat tour, and Bangkok city safari.',
    dayItinerary: [
      {
        dayNumber: 1,
        title: 'Arrival in Bangkok & Transfer to Pattaya',
        location: 'Bangkok / Pattaya',
        description: 'Touchdown at Suvarnabhumi Airport (BKK). Meet our private representative and transfer via luxury air-conditioned coach to the coastal retreat of Pattaya. Evening at leisure to stroll Pattaya Beach Road or experience the Alcazar Cabaret show.',
        meals: ['Dinner'],
        hotelRecommendation: 'Centara Azure Hotel Pattaya (4 Star)'
      },
      {
        dayNumber: 2,
        title: 'Coral Island Speedboat Tour with Indian Lunch',
        location: 'Koh Larn (Coral Island)',
        description: 'Board a high-speed catamaran to Koh Larn. Soak in the sun on white sand beaches, with optional parasailing, sea-walking, and jet-skiing. Return to Pattaya for an authentic Indian buffet lunch.',
        meals: ['Breakfast', 'Lunch'],
        activities: ['Speedboat ride', 'Coral reef viewing', 'Parasailing (optional)'],
        hotelRecommendation: 'Centara Azure Hotel Pattaya (4 Star)'
      },
      {
        dayNumber: 3,
        title: 'Pattaya to Bangkok via Temple Tour & Gems Gallery',
        location: 'Pattaya / Bangkok',
        description: 'Post breakfast, scenic transfer back to Bangkok. En route, visit Wat Traimit (Golden Buddha) and Wat Benchamabophit (Marble Temple). Check in to your central Sukhumvit hotel.',
        meals: ['Breakfast'],
        activities: ['Wat Traimit', 'Marble Temple', 'Gems Gallery Tour'],
        hotelRecommendation: 'Holiday Inn Express Sukhumvit 11 (4 Star)'
      },
      {
        dayNumber: 4,
        title: 'Flight to Phuket & Sunset at Promthep Cape',
        location: 'Phuket',
        description: 'Early morning domestic flight from Bangkok to Phuket. Check in to your Patong resort. Later in the afternoon, panoramic drive through Patong, Karon viewpoint, and Promthep Cape for iconic sunset vistas.',
        meals: ['Breakfast'],
        hotelRecommendation: 'The Nature Phuket Resort & Spa (5 Star)'
      },
      {
        dayNumber: 5,
        title: 'Phi Phi Islands Big Boat Cruise & Maya Bay',
        location: 'Phi Phi Islands',
        description: 'Full-day cruise exploring Maya Bay (featured in "The Beach"), Viking Cave, and Monkey Beach. Snorkel in crystal emerald waters with complimentary snorkeling gear and buffet lunch on Phi Phi Don.',
        meals: ['Breakfast', 'Buffet Lunch'],
        activities: ['Maya Bay cruise', 'Snorkeling', 'Viking Cave'],
        hotelRecommendation: 'The Nature Phuket Resort & Spa (5 Star)'
      },
      {
        dayNumber: 6,
        title: 'Leisure Day / Optional James Bond Island Tour',
        location: 'Phuket',
        description: 'Day at your own pace. Relax by the infinity pool, visit the Big Buddha of Phuket, or indulge in a traditional Thai massage. Evening shopping at Jungceylon or Central Phuket.',
        meals: ['Breakfast'],
        hotelRecommendation: 'The Nature Phuket Resort & Spa (5 Star)'
      },
      {
        dayNumber: 7,
        title: 'Departure from Phuket with Fond Memories',
        location: 'Phuket Airport',
        description: 'Enjoy a leisurely breakfast before check-out. Private transfer to Phuket International Airport (HKT) for your homeward flight with lifetime memories.',
        meals: ['Breakfast']
      }
    ],
    inclusions: [
      '2 Nights in Pattaya (4-Star hotel) with daily breakfast',
      '2 Nights in Bangkok (4-Star hotel) with daily breakfast',
      '2 Nights in Phuket (5-Star resort) with daily breakfast',
      'Speedboat tour to Coral Island with Indian buffet lunch',
      'Full-day Phi Phi Islands tour by cruise with lunch & national park fee',
      'Bangkok City & Temple Tour (Golden Buddha & Marble Temple)',
      'All airport, inter-city and hotel transfers on private/seat-in-coach basis',
      'English/Hindi speaking professional tour guide'
    ],
    exclusions: [
      'International and domestic airfare unless requested',
      'Thailand visa fee (Free/VoA as per current government exemption)',
      'Water sports activities at Coral Island',
      'Personal expenses (laundry, room telephone, minibar, tips)'
    ],
    policies: {
      payment: [
        '30% advance deposit required at the time of booking confirmation.',
        '50% payment 21 days prior to travel date.',
        'Remaining 20% balance required 7 days prior to travel or voucher issuance.'
      ],
      cancellation: [
        '30+ days prior to departure: 10% administrative cancellation fee.',
        '15 to 29 days prior: 50% cancellation fee applies.',
        'Less than 14 days or No-Show: 100% non-refundable.'
      ],
      notes: [
        'Standard hotel check-in is 14:00 hrs and check-out is 11:00 hrs.',
        'Passport must be valid for at least 6 months from the date of return.',
        'Itinerary order may vary depending on weather and flight schedules.'
      ]
    },
    gitSlots: [
      {
        id: 'slot-thai-nov-01',
        startDate: '2026-11-15',
        endDate: '2026-11-21',
        startLabel: '15 Nov 2026',
        endLabel: '21 Nov 2026',
        totalSeats: 25,
        remainingSeats: 8,
        currency: 'INR',
        prices: [
          { key: 'twin_adult', label: 'Adult (Twin Sharing)', amount: 38999 },
          { key: 'single_adult', label: 'Adult (Single Occupancy)', amount: 48999 },
          { key: 'child_with_bed', label: 'Child (With Extra Bed)', amount: 26999 },
          { key: 'child_no_bed', label: 'Child (Without Bed)', amount: 18999 }
        ]
      },
      {
        id: 'slot-thai-dec-01',
        startDate: '2026-12-10',
        endDate: '2026-12-16',
        startLabel: '10 Dec 2026',
        endLabel: '16 Dec 2026',
        totalSeats: 30,
        remainingSeats: 14,
        currency: 'INR',
        prices: [
          { key: 'twin_adult', label: 'Adult (Twin Sharing)', amount: 42999 },
          { key: 'single_adult', label: 'Adult (Single Occupancy)', amount: 53999 },
          { key: 'child_with_bed', label: 'Child (With Extra Bed)', amount: 29999 },
          { key: 'child_no_bed', label: 'Child (Without Bed)', amount: 21999 }
        ]
      }
    ]
  },
  {
    id: 'pkg-kashmir-01',
    slug: 'paradise-kashmir-srinagar-gulmarg-pahalgam',
    title: 'Majestic Kashmir: Srinagar, Gulmarg & Pahalgam Valley',
    destinationId: 'kashmir',
    destinationName: 'Kashmir',
    region: 'domestic',
    durationDays: 6,
    durationNights: 5,
    startingPrice: 24500,
    currency: 'INR',
    imageUrl: 'https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&w=1000&q=80',
    badges: ['Family Favorite', 'Houseboat Stay', 'Gondola Ride Assist'],
    overview: 'Experience the crown of India. Enjoy a romantic Shikara ride on Dal Lake, stay in a heritage handcrafted Houseboat, ride the Asia-highest Gondola in Gulmarg, and walk through Betaab Valley in Pahalgam.',
    dayItinerary: [
      {
        dayNumber: 1,
        title: 'Arrival in Srinagar & Dal Lake Shikara Ride',
        location: 'Srinagar',
        description: 'Arrive at Srinagar Sheikh ul-Alam Airport. Traditional Kashmiri Kahwa welcome. Check in to an authentic wooden heritage houseboat on Dal Lake. In the late afternoon, enjoy a 1-hour sunset Shikara ride across floating vegetable gardens and char chinar.',
        meals: ['Dinner'],
        activities: ['Dal Lake Shikara ride', 'Char Chinar view'],
        hotelRecommendation: 'Royal Heritage Luxury Houseboat, Dal Lake'
      },
      {
        dayNumber: 2,
        title: 'Srinagar Mughal Gardens & Shankaracharya Temple',
        location: 'Srinagar',
        description: 'Visit the world-renowned Mughal Gardens: Nishat Bagh (Garden of Pleasure) and Shalimar Bagh (Abode of Love) built by Emperor Jahangir. Visit the ancient hilltop Shankaracharya Temple offering panoramic vistas of the Srinagar valley.',
        meals: ['Breakfast', 'Dinner'],
        activities: ['Nishat Bagh', 'Shalimar Bagh', 'Shankaracharya Temple'],
        hotelRecommendation: 'Hotel Pine Spring / The Grand Mamta (4 Star)'
      },
      {
        dayNumber: 3,
        title: 'Day Excursion to Meadow of Flowers, Gulmarg',
        location: 'Gulmarg',
        description: 'Scenic drive to Gulmarg (2,730m). Take the world-famous Gulmarg Gondola (Phase 1 to Kongdoori & Phase 2 to Apharwat Peak at 13,780 ft). Enjoy snow activities and panoramic views of Nanga Parbat.',
        meals: ['Breakfast', 'Dinner'],
        activities: ['Gulmarg Gondola Ride', 'Snow play / ATV ride'],
        hotelRecommendation: 'Hotel Pine Spring / The Grand Mamta (4 Star)'
      },
      {
        dayNumber: 4,
        title: 'Srinagar to Valley of Shepherds, Pahalgam',
        location: 'Pahalgam',
        description: 'Drive along the saffron fields of Pampore and pine forests to Pahalgam (2,130m). Check in to riverfront hotel by the Lidder River. Visit the local market and enjoy the fresh mountain air.',
        meals: ['Breakfast', 'Dinner'],
        hotelRecommendation: 'Hotel Heevan / Pine N Peak Pahalgam'
      },
      {
        dayNumber: 5,
        title: 'Betaab Valley, Aru Valley & Chandanwari Tour',
        location: 'Pahalgam',
        description: 'Excursion by local union cab to Betaab Valley (named after the Bollywood movie), Aru Valley (pristine alpine village), and Chandanwari (starting point of Amarnath Yatra). Return to Srinagar in evening.',
        meals: ['Breakfast', 'Dinner'],
        activities: ['Betaab Valley', 'Aru Valley', 'Lidder river walk'],
        hotelRecommendation: 'Hotel Pine Spring Srinagar (4 Star)'
      },
      {
        dayNumber: 6,
        title: 'Departure from Srinagar',
        location: 'Srinagar Airport',
        description: 'After breakfast, transfer to Srinagar Airport for your onward journey with warmth and sweet memories of Paradise on Earth.',
        meals: ['Breakfast']
      }
    ],
    inclusions: [
      '1 Night in Deluxe Heritage Houseboat on Dal Lake',
      '3 Nights in Srinagar 4-Star Hotel',
      '1 Night in Pahalgam Riverfront Resort',
      'Daily Kashmiri / Indian Breakfast and Dinner (MAP Plan)',
      '1 Hour Complimentary Shikara Ride on Dal Lake',
      'All sightseeing and transfers in private dedicated Sedan / Innova',
      'Toll taxes, driver allowances, parking & fuel charges'
    ],
    exclusions: [
      'Flight tickets to/from Srinagar',
      'Gulmarg Gondola tickets (recommended to book online in advance)',
      'Local Union taxi in Pahalgam (Aru/Betaab/Chandanwari)',
      'Pony rides or personal winter gear rental'
    ],
    policies: {
      payment: [
        '25% deposit required upon booking confirmation.',
        'Balance payment due 10 days before arrival in Srinagar.'
      ],
      cancellation: [
        'Cancellations made 20+ days prior to departure: 15% cancellation fee.',
        '10 to 19 days: 50% fee.',
        'Under 10 days: 100% non-refundable.'
      ],
      notes: [
        'Postpaid mobile connections (Airtel/Jio/BSNL) work in Jammu & Kashmir. Prepaid SIMs from other states do not work due to telecom regulations.',
        'Gulmarg Gondola tickets should be reserved well in advance.'
      ]
    },
    gitSlots: [
      {
        id: 'slot-kash-nov-01',
        startDate: '2026-11-20',
        endDate: '2026-11-25',
        startLabel: '20 Nov 2026',
        endLabel: '25 Nov 2026',
        totalSeats: 20,
        remainingSeats: 6,
        currency: 'INR',
        prices: [
          { key: 'twin_adult', label: 'Per Person (Twin Sharing)', amount: 24500 },
          { key: 'triple_adult', label: 'Per Person (Triple Sharing)', amount: 22000 },
          { key: 'child_with_bed', label: 'Child (With Extra Bed)', amount: 15500 }
        ]
      }
    ]
  },
  {
    id: 'pkg-dubai-01',
    slug: 'glamorous-dubai-burj-desert-safari',
    title: 'Dazzling Dubai: Burj Khalifa, Desert Safari & Marina Dhow Cruise',
    destinationId: 'dubai',
    destinationName: 'Dubai & Abu Dhabi',
    region: 'international',
    durationDays: 5,
    durationNights: 4,
    startingPrice: 46999,
    currency: 'INR',
    imageUrl: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1000&q=80',
    badges: ['Top Seller', 'Visa Included', 'Luxury Experience'],
    overview: 'Experience the city of superlatives. Ascend the 124th floor of Burj Khalifa, dune-bash across golden Arabian dunes on a 4x4 desert safari with BBQ dinner, and sail the illuminated Dubai Marina on a luxury glass Dhow cruise.',
    dayItinerary: [
      {
        dayNumber: 1,
        title: 'Arrival in Dubai & Marina Dhow Cruise with Dinner',
        location: 'Dubai Marina',
        description: 'Arrive at Dubai International Airport (DXB). Private transfer to hotel. In the evening, board a luxury 5-star Dhow Cruise along the illuminated Dubai Marina with international buffet dinner and live Tanoura dance show.',
        meals: ['Dinner'],
        activities: ['Marina Dhow Cruise', 'Tanoura Dance Show'],
        hotelRecommendation: 'Hyatt Place Dubai Jumeirah (4 Star Deluxe)'
      },
      {
        dayNumber: 2,
        title: 'Dubai City Tour & Burj Khalifa (124th Floor)',
        location: 'Downtown Dubai',
        description: 'Half-day city tour covering Dubai Frame, Palm Jumeirah, and Burj Al Arab photo stop. In the afternoon, explore Dubai Mall, watch the Dubai Fountain show, and take the high-speed elevator to the Burj Khalifa 124th floor observation deck.',
        meals: ['Breakfast'],
        activities: ['Burj Khalifa 124th Floor', 'Dubai Mall & Fountains', 'Palm Jumeirah'],
        hotelRecommendation: 'Hyatt Place Dubai Jumeirah (4 Star Deluxe)'
      },
      {
        dayNumber: 3,
        title: 'Morning Leisure & 4x4 Desert Safari with BBQ Dinner',
        location: 'Lahbab Desert',
        description: 'Morning free for shopping at the Gold and Spice Souks. At 15:00 hrs, board a Land Cruiser for exhilarating dune bashing in the red dunes. Arrive at desert camp for camel riding, henna painting, belly dance, fire show, and a lavish BBQ dinner under the stars.',
        meals: ['Breakfast', 'BBQ Dinner'],
        activities: ['4x4 Dune Bashing', 'Camel ride', 'Belly dance & Fire show'],
        hotelRecommendation: 'Hyatt Place Dubai Jumeirah (4 Star Deluxe)'
      },
      {
        dayNumber: 4,
        title: 'Abu Dhabi City Tour & Grand Mosque',
        location: 'Abu Dhabi',
        description: 'Full-day excursion to Abu Dhabi, the capital of UAE. Marvel at the architectural masterpiece Sheikh Zayed Grand Mosque, drive along the Corniche, view Emirates Palace, and visit Dates Market.',
        meals: ['Breakfast'],
        activities: ['Sheikh Zayed Grand Mosque', 'Abu Dhabi Corniche'],
        hotelRecommendation: 'Hyatt Place Dubai Jumeirah (4 Star Deluxe)'
      },
      {
        dayNumber: 5,
        title: 'Departure from Dubai',
        location: 'Dubai Airport',
        description: 'Breakfast at hotel. Last-minute duty free shopping. Check out and private transfer to DXB Airport for your return flight.',
        meals: ['Breakfast']
      }
    ],
    inclusions: [
      '4 Nights in 4-Star Deluxe Hotel in Dubai with daily breakfast',
      'Dubai Tourist Visa (30 Days) with mandatory travel insurance',
      'Burj Khalifa entry tickets (124th Floor off-peak hours)',
      'Desert Safari in 4x4 Land Cruiser with BBQ Dinner & shows',
      'Dubai Marina Dhow Cruise with 5-star international buffet dinner',
      'Half-day guided Dubai City Tour on sharing basis',
      'Full-day Abu Dhabi City Tour with Grand Mosque visit',
      'Round-trip airport transfers on private basis'
    ],
    exclusions: [
      'International flights',
      'Tourism Dirham Fee (payable directly at hotel check-in: AED 15/room/night)',
      'Any meals not specified in the itinerary',
      'Personal expenses, tips and porterage'
    ],
    policies: {
      payment: [
        '50% deposit required at the time of booking along with passport scans for visa processing.',
        'Remaining 50% due 10 days before flight departure.'
      ],
      cancellation: [
        'Visa fee once applied is 100% non-refundable.',
        'Hotel & tour cancellation 15+ days prior: 20% deduction.',
        'Under 14 days: 100% non-refundable.'
      ],
      notes: [
        'Appropriate modest dress code is mandatory for Sheikh Zayed Grand Mosque (arms and legs fully covered, women must cover head).',
        'Valid passport copies with minimum 6 months validity required.'
      ]
    }
  },
  {
    id: 'pkg-vietnam-01',
    slug: 'vietnam-adventure-hanoi-halong-bay-danang',
    title: 'Vietnam Discovery: Hanoi, Halong Bay Overnight Cruise & Da Nang',
    destinationId: 'vietnam',
    destinationName: 'Vietnam & Phu Quoc',
    region: 'international',
    durationDays: 8,
    durationNights: 7,
    startingPrice: 54999,
    currency: 'INR',
    imageUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=80',
    badges: ['Trending Destination', 'E-Visa Assistance', 'Luxury Cruise Included'],
    overview: 'Discover the charm of Vietnam. Walk the French colonial streets of Hanoi, spend a magical night aboard a 5-star cruise on Halong Bay, ride the cable car to the iconic Golden Hand Bridge in Ba Na Hills, and unwind in lantern-lit Hoi An.',
    dayItinerary: [
      {
        dayNumber: 1,
        title: 'Arrival in Hanoi & Old Quarter Walking Tour',
        location: 'Hanoi',
        description: 'Welcome to Hanoi, the cultural heart of Vietnam. Private transfer to hotel. In the evening, take a guided cyclo ride or walking tour through the 36 Old Quarter streets and visit the serene Hoan Kiem Lake.',
        meals: ['Dinner'],
        hotelRecommendation: 'Silk Path Boutique Hotel Hanoi (4 Star)'
      },
      {
        dayNumber: 2,
        title: 'Hanoi to Halong Bay 5-Star Cruise Check-in',
        location: 'Halong Bay',
        description: 'Morning drive to Tuan Chau Marina. Board a luxury boutique cruise ship. Savor fresh seafood lunch as the cruise glides past towering limestone karsts. Afternoon kayaking in hidden lagoons and visiting Sung Sot (Surprise) Cave.',
        meals: ['Breakfast', 'Lunch', 'Dinner'],
        activities: ['Halong Bay overnight cruise', 'Kayaking', 'Cooking demonstration'],
        hotelRecommendation: 'Pelican Luxury Halong Bay Cruise (5 Star Cabin)'
      },
      {
        dayNumber: 3,
        title: 'Halong Bay Sunrise, Tai Chi & Flight to Da Nang',
        location: 'Halong Bay / Da Nang',
        description: 'Greet the sunrise with a peaceful Tai Chi session on the sundeck. Visit Titop Island for panoramic bay photos. Disembark at midday and transfer to Hanoi Airport for your flight to Da Nang. Check in to beachfront resort.',
        meals: ['Breakfast', 'Brunch'],
        hotelRecommendation: 'TMS Hotel Da Nang Beach (5 Star)'
      },
      {
        dayNumber: 4,
        title: 'Ba Na Hills & Golden Bridge (Giant Stone Hands)',
        location: 'Ba Na Hills',
        description: 'Take the Guinness record-holding cable car up Ba Na Hills. Walk across the world-famous Golden Bridge held aloft by colossal stone hands. Explore the French Village and Fantasy Park.',
        meals: ['Breakfast', 'Buffet Lunch'],
        activities: ['Golden Bridge', 'Ba Na Hills Cable Car'],
        hotelRecommendation: 'TMS Hotel Da Nang Beach (5 Star)'
      },
      {
        dayNumber: 5,
        title: 'Hoi An Ancient Lantern Town & Coconut Boat Ride',
        location: 'Hoi An',
        description: 'Experience an exhilarating spin in a round bamboo basket boat through the Bay Mau coconut water-forest. Afterwards, immerse yourself in the UNESCO World Heritage town of Hoi An, with its historic Japanese Bridge, tailor shops, and glowing night lanterns on the river.',
        meals: ['Breakfast'],
        activities: ['Coconut basket boat ride', 'Hoi An Ancient Town'],
        hotelRecommendation: 'TMS Hotel Da Nang Beach (5 Star)'
      },
      {
        dayNumber: 6,
        title: 'Flight to Ho Chi Minh City & Cu Chi Tunnels',
        location: 'Ho Chi Minh City',
        description: 'Short morning flight to Ho Chi Minh City (Saigon). Afternoon excursion to the historic Cu Chi Tunnels—the legendary underground network used during the Vietnam War.',
        meals: ['Breakfast'],
        activities: ['Cu Chi Tunnels tour'],
        hotelRecommendation: 'Liberty Central Saigon Centre (4 Star)'
      },
      {
        dayNumber: 7,
        title: 'Mekong Delta River Safari with Rowing Boat',
        location: 'Mekong Delta',
        description: 'Full-day journey to the lush waterways of My Tho in the Mekong Delta. Cruise the river, sample tropical honey tea, ride hand-rowed sampans through shaded canals, and enjoy folk music.',
        meals: ['Breakfast', 'Local Lunch'],
        activities: ['Mekong Delta sampan ride', 'Fruit orchards'],
        hotelRecommendation: 'Liberty Central Saigon Centre (4 Star)'
      },
      {
        dayNumber: 8,
        title: 'Departure from Ho Chi Minh City',
        location: 'Tan Son Nhat Airport',
        description: 'Breakfast and time for coffee at a street cafe. Transfer to Tan Son Nhat Airport for your return journey home.',
        meals: ['Breakfast']
      }
    ],
    inclusions: [
      '2 Nights in Hanoi 4-Star Hotel',
      '1 Night on Halong Bay 5-Star Luxury Cruise with all meals on board',
      '2 Nights in Da Nang 5-Star Beach Hotel',
      '2 Nights in Ho Chi Minh City 4-Star Hotel',
      'Ba Na Hills cable car and Golden Bridge admission tickets with buffet lunch',
      'Mekong Delta tour with traditional hand-rowed boat',
      'Cu Chi Tunnels guided excursion',
      'All airport and sightseeing transfers in private air-conditioned vehicle',
      'Vietnam E-Visa approval letter service'
    ],
    exclusions: [
      'International flights to Hanoi and from Ho Chi Minh City',
      'Internal domestic flights (Hanoi-Da Nang, Da Nang-Saigon)',
      'Vietnam single entry stamping / government e-visa fee ($25 USD)',
      'Personal expenses and beverages'
    ],
    policies: {
      payment: [
        '35% advance deposit upon confirmation.',
        'Balance payment required 15 days prior to arrival in Vietnam.'
      ],
      cancellation: [
        '30+ days: 15% cancellation fee.',
        '15-29 days: 40% cancellation fee.',
        'Under 14 days: 100% non-refundable.'
      ],
      notes: [
        'Vietnam E-Visa takes 4 to 6 working days to process. Passports must have at least 2 blank pages.'
      ]
    }
  }
];
