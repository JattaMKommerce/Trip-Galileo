import { VisaCountryGuide } from '../types/travel';

export const VISA_GUIDES: VisaCountryGuide[] = [
  {
    id: 'visa-dubai',
    country: 'United Arab Emirates (Dubai)',
    slug: 'dubai-visa',
    flag: '🇦🇪',
    entryType: 'E-Visa',
    processingDays: '2 - 4 Working Days',
    feeStarting: 6499,
    currency: 'INR',
    overview: 'TripGalileo provides fast-track 30-day and 60-day single/multiple entry tourist E-Visas for UAE with mandatory COVID-covered medical insurance.',
    mandatoryDocuments: [
      'Colored clear scan of Passport first & last page (valid 6+ months)',
      'Passport size photograph with white background (3.5 x 4.5 cm)',
      'Confirmed return flight tickets',
      'PAN card copy of primary traveller'
    ],
    eligibilityNotes: [
      'OK TO BOARD assistance included if required by airline.',
      'Express 24-hour visa processing available on request.'
    ]
  },
  {
    id: 'visa-thailand',
    country: 'Thailand',
    slug: 'thailand-visa',
    flag: '🇹🇭',
    entryType: 'Visa Free',
    processingDays: 'Instant (Visa Free Entry)',
    feeStarting: 0,
    currency: 'INR',
    overview: 'Indian passport holders currently enjoy Visa-Free entry into Thailand for tourism stays up to 60 days. Our team assists with TM6 digital arrivals and documentation checks.',
    mandatoryDocuments: [
      'Original passport valid for minimum 6 months from arrival date',
      'Confirmed return or onward air tickets within 60 days',
      'Hotel voucher / proof of accommodation',
      'Proof of adequate finances (min 10,000 THB per person / 20,000 THB per family in cash/card)'
    ],
    eligibilityNotes: [
      'No consulate or embassy submission required.',
      'Our team prepares your complete entry documentation pack.'
    ]
  },
  {
    id: 'visa-vietnam',
    country: 'Vietnam',
    slug: 'vietnam-visa',
    flag: '🇻🇳',
    entryType: 'E-Visa',
    processingDays: '4 - 6 Working Days',
    feeStarting: 2850,
    currency: 'INR',
    overview: 'Direct official 90-day single or multiple entry E-Visa for Indian tourists traveling to Hanoi, Da Nang, Ho Chi Minh City, and Phu Quoc.',
    mandatoryDocuments: [
      'Scanned copy of bio page of passport (JPG/PDF)',
      'Clear portrait photo (no glasses, white background)',
      'Entry and exit port selection (e.g. Noi Bai Hanoi, Da Nang, Tan Son Nhat)'
    ],
    eligibilityNotes: [
      '100% online application with no physical passport submission needed.',
      'Phu Quoc island direct international arrivals enjoy 30-day visa exemption.'
    ]
  },
  {
    id: 'visa-singapore',
    country: 'Singapore',
    slug: 'singapore-visa',
    flag: '🇸🇬',
    entryType: 'E-Visa',
    processingDays: '3 - 5 Working Days',
    feeStarting: 2450,
    currency: 'INR',
    overview: 'Singapore tourist e-Visa submitted through authorized visa agents. Typically issued as a multi-entry visa valid for up to 2 years.',
    mandatoryDocuments: [
      'Original passport with at least 6 months validity from departure date',
      'Form 14A duly signed by applicant',
      'Two recent passport photos (semi-matte finish, white background, 80% face coverage)',
      'Covering letter explaining trip purpose',
      'Last 3 months bank statements showing healthy balance (signed & stamped by bank)'
    ],
    eligibilityNotes: [
      'Singapore Arrival Card (SGAC) with health declaration must be submitted 3 days before departure.',
      'Our team provides complete document vetting and slot tracking.'
    ]
  },
  {
    id: 'visa-schengen',
    country: 'Schengen Europe (France, Switzerland, Italy)',
    slug: 'schengen-visa',
    flag: '🇪🇺',
    entryType: 'Sticker Visa',
    processingDays: '15 - 20 Working Days',
    feeStarting: 11500,
    currency: 'INR',
    overview: 'Comprehensive Schengen Visa assistance for Europe. We handle VFS slot booking, flight itineraries, travel insurance (EUR 30,000 cover), and cover letter drafting.',
    mandatoryDocuments: [
      'Valid passport issued within last 10 years with 2 blank pages',
      'Last 3 years Income Tax Returns (ITR-V)',
      'Last 6 months original bank statements stamped by branch',
      'Salary slips for last 3 months & employer leave NOC letter',
      'Confirmed day-by-day travel itinerary with hotel bookings',
      'Overseas medical travel insurance with minimum €30,000 coverage'
    ],
    eligibilityNotes: [
      'In-person biometrics appointment required at VFS Global / TLS Contact center.',
      'We recommend initiating Europe visa processing 6 to 8 weeks before planned travel.'
    ]
  },
  {
    id: 'visa-indonesia',
    country: 'Indonesia (Bali)',
    slug: 'indonesia-visa',
    flag: '🇮🇩',
    entryType: 'Visa on Arrival',
    processingDays: 'On arrival / e-VOA in 1–2 days',
    feeStarting: 3299,
    currency: 'INR',
    overview: 'Indian passport holders can get a 30-day Visa on Arrival or apply for an e-VOA before flying to skip the queue.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay'
    ],
    eligibilityNotes: [
      'We can apply for the e-VOA online so you skip the airport counter.',
      'Fee shown includes our service charge; government fee is paid in IDR.'
    ]
  },
  {
    id: 'visa-malaysia',
    country: 'Malaysia',
    slug: 'malaysia-visa',
    flag: '🇲🇾',
    entryType: 'Visa Free',
    processingDays: 'Digital Arrival Card only',
    feeStarting: 0,
    currency: 'INR',
    overview: 'Visa-free entry for Indian nationals for short tourist stays under the current exemption; a Malaysia Digital Arrival Card (MDAC) must be filed before arrival.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Malaysia Digital Arrival Card (MDAC)'
    ],
    eligibilityNotes: [
      'Exemption periods are reviewed by the government — we confirm the latest rule before you book.'
    ]
  },
  {
    id: 'visa-srilanka',
    country: 'Sri Lanka',
    slug: 'srilanka-visa',
    flag: '🇱🇰',
    entryType: 'E-Visa',
    processingDays: '1–2 Working Days',
    feeStarting: 2499,
    currency: 'INR',
    overview: 'Online ETA for tourist visits up to 30 days, approved electronically and linked to your passport.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay'
    ],
    eligibilityNotes: [
      'Keep a printout of the ETA approval for immigration.'
    ]
  },
  {
    id: 'visa-maldives',
    country: 'Maldives',
    slug: 'maldives-visa',
    flag: '🇲🇻',
    entryType: 'Visa on Arrival',
    processingDays: 'Free on arrival (30 days)',
    feeStarting: 0,
    currency: 'INR',
    overview: 'Free 30-day tourist visa on arrival for all nationalities with a confirmed resort booking. The IMUGA traveller declaration must be filed within 96 hours of travel.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Confirmed return flight tickets',
      'Confirmed resort booking',
      'IMUGA traveller declaration'
    ],
    eligibilityNotes: [
      'We file the IMUGA form for every Maldives package.'
    ]
  },
  {
    id: 'visa-mauritius',
    country: 'Mauritius',
    slug: 'mauritius-visa',
    flag: '🇲🇺',
    entryType: 'Visa Free',
    processingDays: 'On arrival',
    feeStarting: 0,
    currency: 'INR',
    overview: 'Indian passport holders receive a free entry permit on arrival for tourist stays up to 90 days.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Proof of funds (bank statement or credit card)'
    ],
    eligibilityNotes: [
      'Carry a printout of your hotel vouchers for immigration.'
    ]
  },
  {
    id: 'visa-nepal',
    country: 'Nepal',
    slug: 'nepal-visa',
    flag: '🇳🇵',
    entryType: 'Visa Free',
    processingDays: 'No visa required',
    feeStarting: 0,
    currency: 'INR',
    overview: 'Indian citizens do not need a visa for Nepal. Carry a valid passport or Voter ID; Aadhaar is not accepted for entry.',
    mandatoryDocuments: [
      'Valid Indian passport or Voter ID card',
      'Children under 15: birth certificate or school ID'
    ],
    eligibilityNotes: [
      'Flights to Nepal require passport or Voter ID at check-in.'
    ]
  },
  {
    id: 'visa-bhutan',
    country: 'Bhutan',
    slug: 'bhutan-visa',
    flag: '🇧🇹',
    entryType: 'Visa Free',
    processingDays: 'Entry permit on arrival',
    feeStarting: 1200,
    currency: 'INR',
    overview: 'Indians need no visa but require an entry permit (issued at Paro or Phuentsholing) and pay a Sustainable Development Fee per night.',
    mandatoryDocuments: [
      'Valid Indian passport or Voter ID card',
      'Recent photo with white background',
      'Hotel booking for the full stay'
    ],
    eligibilityNotes: [
      'SDF for Indian nationals is charged per person per night and is included in our Bhutan packages.'
    ]
  },
  {
    id: 'visa-georgia',
    country: 'Georgia',
    slug: 'georgia-visa',
    flag: '🇬🇪',
    entryType: 'E-Visa',
    processingDays: '5–10 Working Days',
    feeStarting: 5499,
    currency: 'INR',
    overview: 'Single-entry tourist e-visa for up to 30 days, applied fully online.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Last 3–6 months bank statement',
      'Travel medical insurance'
    ],
    eligibilityNotes: [
      'Holders of valid US / UK / Schengen visas may enter visa-free — ask us to check.'
    ]
  },
  {
    id: 'visa-turkey',
    country: 'Turkey',
    slug: 'turkey-visa',
    flag: '🇹🇷',
    entryType: 'Sticker Visa',
    processingDays: '10–15 Working Days',
    feeStarting: 8999,
    currency: 'INR',
    overview: 'Tourist sticker visa through the VFS centre. Travellers holding a valid US, UK, Schengen or Ireland visa may be eligible for an e-visa instead.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Covering letter and leave letter from employer'
    ],
    eligibilityNotes: [
      'We book the VFS appointment and prepare the file for you.'
    ]
  },
  {
    id: 'visa-japan',
    country: 'Japan',
    slug: 'japan-visa',
    flag: '🇯🇵',
    entryType: 'E-Visa',
    processingDays: '5–7 Working Days',
    feeStarting: 3499,
    currency: 'INR',
    overview: 'Single-entry short-term tourist eVISA applied through an accredited agency, valid for stays up to 90 days.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Day-by-day itinerary'
    ],
    eligibilityNotes: [
      'Japan only accepts applications through registered agencies — we handle the submission.'
    ]
  },
  {
    id: 'visa-korea',
    country: 'South Korea',
    slug: 'korea-visa',
    flag: '🇰🇷',
    entryType: 'Sticker Visa',
    processingDays: '7–10 Working Days',
    feeStarting: 5999,
    currency: 'INR',
    overview: 'Short-term tourist (C-3-9) visa through the Korea Visa Application Centre.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Employment proof and leave letter'
    ],
    eligibilityNotes: [
      'Bank balance of about ₹1.5–2 lakh per traveller is recommended.'
    ]
  },
  {
    id: 'visa-uk',
    country: 'United Kingdom',
    slug: 'uk-visa',
    flag: '🇬🇧',
    entryType: 'Sticker Visa',
    processingDays: '15–21 Working Days',
    feeStarting: 14999,
    currency: 'INR',
    overview: 'Standard Visitor visa (6 months) with biometrics at VFS. Priority processing available at extra cost.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Confirmed return flight tickets',
      'Hotel booking for the full stay',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Employment proof and leave letter',
      'Previous passports (if any)'
    ],
    eligibilityNotes: [
      'Apply at least 6–8 weeks before travel in peak season.'
    ]
  },
  {
    id: 'visa-usa',
    country: 'United States',
    slug: 'usa-visa',
    flag: '🇺🇸',
    entryType: 'Sticker Visa',
    processingDays: 'Interview wait time varies',
    feeStarting: 16999,
    currency: 'INR',
    overview: 'B1/B2 visitor visa with DS-160 form, biometrics (OFC) and consular interview.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'DS-160 confirmation',
      'Visa fee receipt',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Employment proof'
    ],
    eligibilityNotes: [
      'Interview wait times vary by city — we help with the earliest available slot and interview preparation.'
    ]
  },
  {
    id: 'visa-australia',
    country: 'Australia',
    slug: 'australia-visa',
    flag: '🇦🇺',
    entryType: 'E-Visa',
    processingDays: '15–30 Working Days',
    feeStarting: 13999,
    currency: 'INR',
    overview: 'Visitor visa (subclass 600) applied online with biometrics where required.',
    mandatoryDocuments: [
      'Passport valid for 6+ months with 2 blank pages',
      'Recent photo with white background',
      'Last 3–6 months bank statement',
      'Last 2–3 years ITR / Form 16',
      'Employment proof and leave letter',
      'Day-by-day itinerary'
    ],
    eligibilityNotes: [
      'Health examination may be requested for longer stays.'
    ]
  }
];
