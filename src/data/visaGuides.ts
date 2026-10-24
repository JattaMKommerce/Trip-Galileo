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
  }
];
