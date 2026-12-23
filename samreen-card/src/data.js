export const person = {
  name: 'Samreen M D',
  first: 'Samreen',
  last: 'M D',
  role: 'Tour Manager',
  phone: '8884700008',
  phoneDisplay: '+91 88847 00008',
  phoneIntl: '+918884700008',
  email: 'samreen.md@tripgalileo.com',
  website: 'www.tripgalileo.com',
  websiteUrl: 'https://www.tripgalileo.com',
}

export const vcard = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'N:D;Samreen M;;;',
  'FN:Samreen M D',
  'ORG:TripGalileo',
  'TITLE:Tour Manager',
  `TEL;TYPE=CELL:${person.phoneIntl}`,
  `EMAIL;TYPE=WORK:${person.email}`,
  `URL:${person.websiteUrl}`,
  'END:VCARD',
].join('\n')

export const company = {
  name: 'Jatta M Kommerce Pvt. Ltd.',
  short: 'Jatta M Kommerce',
  url: 'https://jattamkommerce.com',
  headline: 'Building the Future of AI-Powered Businesses.',
  about:
    'A diversified AI technology company building intelligent SaaS platforms across automation, fintech, lending, trading and travel. Founded in 2021 with an AI SaaS vision, we build and scale platforms that automate, simplify and transform businesses across multiple industries.',
  mission: 'One mission: to simplify, automate, and scale businesses with AI.',
  stats: [
    { value: 2021, label: 'Year founded', plain: true },
    { value: 6, label: 'Live SaaS platforms' },
    { value: 8, label: 'Industries served' },
    { value: 4, label: 'Step transformation framework' },
  ],
  principles: ['Innovation', 'Customer Success', 'Transparency', 'Speed', 'Reliability', 'Excellence'],
  timeline: [
    { year: '2021', text: 'Founded with an AI SaaS vision' },
    { year: '2022', text: 'NeoMoneyPay development begins' },
    { year: '2023', text: 'KratuChat.ai launched' },
    { year: '2024', text: 'HandLoan.ai & IAMKratu.ai' },
    { year: '2025', text: 'TripGalileo & VirtualBees.ai' },
  ],
  office: {
    label: 'Bangalore Office',
    lines: [
      'Regus, Unit No. 2201A, 22nd Floor',
      'World Trade Center, Brigade Gateway Campus',
      'Malleswaram (W), Bangalore 560055',
      'Karnataka, India',
    ],
  },
}

export const products = [
  {
    name: 'TripGalileo',
    domain: 'tripgalileo.com',
    url: 'https://www.tripgalileo.com',
    tag: 'Travel Technology',
    desc: 'Curated holidays, B2B agent portals, flight & hotel inventory and an AI-powered travel CRM.',
    icon: 'plane',
    parent: true,
  },
  {
    name: 'KratuChat.ai',
    domain: 'kratuchat.ai',
    url: 'https://kratuchat.ai',
    tag: 'WhatsApp Automation',
    desc: 'Missed-call capture, revenue recovery, chatbot workflows and a shared team inbox.',
    icon: 'chat',
  },
  {
    name: 'IAMKratu.ai',
    domain: 'iamkratu.ai',
    url: 'https://iamkratu.ai',
    tag: 'Business Automation',
    desc: 'AI agents for lead generation and customer engagement, working around the clock.',
    icon: 'spark',
  },
  {
    name: 'NeoMoneyPay',
    domain: 'neomoneypay.com',
    url: 'https://neomoneypay.com',
    tag: 'Fintech & Payments',
    desc: 'Fiat and crypto bridging, global payouts, merchant gateway and developer APIs.',
    icon: 'coin',
  },
  {
    name: 'HandLoan.ai',
    domain: 'handloan.ai',
    url: 'https://handloan.ai',
    tag: 'AI Lending',
    desc: 'Instant credit decisions with alternate-data scoring and automated collections.',
    icon: 'shield',
  },
  {
    name: 'VirtualBees.ai',
    domain: 'virtualbees.ai',
    url: 'https://virtualbees.ai',
    tag: 'Trading Intelligence',
    desc: 'Predictive analytics, algorithmic execution and automated risk management.',
    icon: 'chart',
  },
]

export const tripgalileo = {
  tagline: 'Curated Holidays, Flawless Itineraries & Transparent Pricing',
  intro:
    'Handpicked domestic and international holiday packages with verified hotels, custom itineraries and seamless travel planning, from the first enquiry to the journey home.',
  offerings: [
    { title: 'Curated Holidays', text: 'Handpicked domestic and international packages with transparent pricing.', icon: 'globe' },
    { title: 'Custom Itineraries', text: 'Day-by-day plans with hotels and sightseeing, tailored to you.', icon: 'route' },
    { title: 'Visa Assistance', text: 'Documentation support for e-visas, Schengen and more.', icon: 'passport' },
    { title: 'Corporate Travel', text: 'A dedicated desk for teams, offsites and business trips.', icon: 'briefcase' },
  ],
  destinations: [
    'Kashmir', 'Dubai', 'Bali', 'Vietnam', 'Thailand', 'Ladakh', 'Georgia', 'Turkey',
    'Paris', 'Sri Lanka', 'Bhutan', 'Kerala', 'Sikkim', 'Andaman', 'Rajasthan', 'Malaysia',
  ],
}
