import { TenantConfig } from '../types/travel';

export const DEFAULT_TENANT: TenantConfig = {
  id: 'tenant-tripgalileo-001',
  subdomain: 'tripgalileo',
  agencyName: 'TripGalileo',
  tagline: 'Curated Holidays, Flawless Itineraries & Transparent Pricing',
  logoText: 'TripGalileo',
  contactPhone: '+91 8884700008',
  contactEmail: 'ops.tripgalileo@gmail.com',
  whatsappNumber: '+918884700008',
  officeAddress: 'REGUS, Unit No 2201A, 22nd Floor, World Trade Center Brigade Gateway Campus, Malleswaram (W), Bangalore – 560055',
  brandColors: {
    primary: '#2B2840',
    primaryLight: '#3E3A5C',
    accent: '#5D5699',
    accentHover: '#4C4685',
    background: '#252238'
  },
  socialLinks: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    twitter: 'https://twitter.com',
    youtube: 'https://youtube.com'
  }
};
