export interface TenantConfig {
  id: string;
  subdomain: string;
  agencyName: string;
  tagline: string;
  logoText: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string;
  officeAddress: string;
  brandColors: {
    primary: string;
    primaryLight: string;
    accent: string;
    accentHover: string;
    background: string;
  };
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    youtube?: string;
  };
}

export interface Destination {
  id: string;
  name: string;
  slug: string;
  region: 'domestic' | 'international';
  category: string;
  packageCount: number;
  imageUrl: string;
  popular?: boolean;
}

export interface ItineraryDay {
  dayNumber: number;
  title: string;
  subtitle?: string;
  location: string;
  description: string;
  activities?: string[];
  meals?: string[];
  hotelRecommendation?: string;
}

export interface GITPriceOption {
  key: string;
  label: string;
  amount: number;
}

export interface GITSlot {
  id: string;
  startDate: string;
  endDate: string;
  startLabel: string;
  endLabel: string;
  totalSeats: number;
  remainingSeats: number;
  currency: string;
  prices: GITPriceOption[];
}

export interface HolidayPackage {
  id: string;
  slug: string;
  title: string;
  destinationId: string;
  destinationName: string;
  region: 'domestic' | 'international';
  durationDays: number;
  durationNights: number;
  startingPrice: number;
  currency: string;
  imageUrl: string;
  galleryImages?: string[];
  badges?: string[];
  overview: string;
  dayItinerary: ItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  policies: {
    payment: string[];
    cancellation: string[];
    notes: string[];
  };
  gitSlots?: GITSlot[];
  /** Theme keys (see THEMES in data/catalog.ts): honeymoon, family, adventure, beach, hills, spiritual, luxury */
  themes?: string[];
  /** Navbar destination slugs this package belongs to (e.g. ['kashmir'], ['singapore','malaysia']) */
  destinationSlugs?: string[];
  highlights?: string[];
  agencyId?: number;
  agencyName?: string;
}

export interface LeadFormData {
  name: string;
  mobile: string;
  email: string;
  destination: string;
  travelDate?: string;
  adults: number;
  children: number;
  notes?: string;
  packageId?: string;
  packageTitle?: string;
  slotId?: string;
  totalEstimatedAmount?: number;
}

export interface VisaCountryGuide {
  id: string;
  country: string;
  slug: string;
  flag: string;
  entryType: 'E-Visa' | 'Sticker Visa' | 'Visa on Arrival' | 'Visa Free';
  processingDays: string;
  feeStarting: number;
  /** Shown instead of the fee when no fixed price can be quoted yet. */
  feeNote?: string;
  currency: string;
  overview: string;
  mandatoryDocuments: string[];
  eligibilityNotes: string[];
}
