import { TenantConfig } from '../types/travel';

export const DEMO_TENANTS: TenantConfig[] = [
  {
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
      accentHover: '#FFAE3D',
      background: '#070F1B'
    },
    socialLinks: {
      facebook: 'https://facebook.com',
      instagram: 'https://instagram.com',
      twitter: 'https://twitter.com',
      youtube: 'https://youtube.com'
    }
  },
  {
    id: 'tenant-wanderlust-002',
    subdomain: 'wanderlust',
    agencyName: 'Wanderlust Escapes',
    tagline: 'Eco-Luxury Journeys & Bespoke Experiential Holidays',
    logoText: 'Wanderlust',
    contactPhone: '+91 9988776655',
    contactEmail: 'hello@wanderlustescapes.com',
    whatsappNumber: '+919988776655',
    officeAddress: 'Level 4, Maker Maxity, Bandra Kurla Complex, Mumbai – 400051',
    brandColors: {
      primary: '#062C22',
      primaryLight: '#0E493A',
      accent: '#10B981',
      accentHover: '#34D399',
      background: '#031712'
    },
    socialLinks: {
      instagram: 'https://instagram.com'
    }
  },
  {
    id: 'tenant-aurora-003',
    subdomain: 'aurora',
    agencyName: 'Aurora Luxury Voyages',
    tagline: 'Ultra-Premium Vacations & VIP Travel Experiences',
    logoText: 'Aurora',
    contactPhone: '+91 9123456789',
    contactEmail: 'concierge@auroravoyages.com',
    whatsappNumber: '+919123456789',
    officeAddress: 'Signature Towers, South City 1, Sector 30, Gurugram – 122001',
    brandColors: {
      primary: '#1A0B2E',
      primaryLight: '#321657',
      accent: '#F43F5E',
      accentHover: '#FB7185',
      background: '#0D0517'
    },
    socialLinks: {
      instagram: 'https://instagram.com'
    }
  }
];
