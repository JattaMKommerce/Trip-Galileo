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
    primary: '#0B192C',
    primaryLight: '#1E3E62',
    accent: '#FF9F1C',
    accentHover: '#E08A12',
    background: '#070F1B'
  },
  socialLinks: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    twitter: 'https://twitter.com',
    youtube: 'https://youtube.com'
  }
};
