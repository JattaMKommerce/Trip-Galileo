import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plane, Train, Bus, Calendar, Users, ArrowLeftRight, Clock, 
  ShieldCheck, CheckCircle2, RefreshCw, Zap, X, Search,
  Check, ArrowRight, Printer, ChevronRight, HelpCircle
} from 'lucide-react';

export type TransitMode = 'flight' | 'train' | 'bus';
export type TransitScope = 'domestic' | 'international';
export type TripType = 'oneway' | 'roundtrip';

export interface TransitItem {
  id: string;
  mode: TransitMode;
  scope: TransitScope;
  operator: string;
  operatorCode: string;
  vehicleNumber: string;
  logoText: string;
  logoBg: string;
  origin: string;
  originCode: string;
  destination: string;
  destinationCode: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: string;
  availableSeats: number;
  totalSeats: number;
  availabilityStatus: 'Available' | 'Fast Filling' | 'RAC' | 'Waitlist';
  confirmationChance?: string;
  basePrice: number;
  taxes: number;
  badge?: string;
  classType: string;
  amenities: string[];
  refundable: boolean;
}

export interface LocationOption {
  code: string;
  city: string;
  label: string;
  sub: string;
  country?: string;
}

// Hub lists for Dropdowns
const DOMESTIC_AIRPORTS: LocationOption[] = [
  { code: 'HBX', city: 'Hubli', label: 'HBX - Hubli', sub: 'Hubli Airport (Karnataka)' },
  { code: 'DEL', city: 'New Delhi', label: 'DEL - New Delhi', sub: 'Indira Gandhi Intl (T1/T2/T3)' },
  { code: 'BOM', city: 'Mumbai', label: 'BOM - Mumbai', sub: 'Chhatrapati Shivaji Maharaj Intl' },
  { code: 'BLR', city: 'Bengaluru', label: 'BLR - Bengaluru', sub: 'Kempegowda Intl Airport' },
  { code: 'GOX', city: 'Goa (Mopa)', label: 'GOX - Goa Mopa', sub: 'Manohar International Airport' },
  { code: 'GOI', city: 'Goa (Dabolim)', label: 'GOI - Goa Dabolim', sub: 'Dabolim Airport' },
  { code: 'SXR', city: 'Srinagar', label: 'SXR - Srinagar', sub: 'Sheikh ul-Alam Intl (Kashmir)' },
  { code: 'HYD', city: 'Hyderabad', label: 'HYD - Hyderabad', sub: 'Rajiv Gandhi International' },
  { code: 'CCU', city: 'Kolkata', label: 'CCU - Kolkata', sub: 'Netaji Subhas Chandra Bose Intl' },
  { code: 'MAA', city: 'Chennai', label: 'MAA - Chennai', sub: 'Chennai International Airport' },
  { code: 'AMD', city: 'Ahmedabad', label: 'AMD - Ahmedabad', sub: 'Sardar Vallabhbhai Patel Intl' },
  { code: 'COK', city: 'Kochi', label: 'COK - Kochi', sub: 'Cochin International Airport' },
  { code: 'IXC', city: 'Chandigarh', label: 'IXC - Chandigarh', sub: 'Shaheed Bhagat Singh Intl' },
  { code: 'JAI', city: 'Jaipur', label: 'JAI - Jaipur', sub: 'Jaipur International Airport' },
  { code: 'VNS', city: 'Varanasi', label: 'VNS - Varanasi', sub: 'Lal Bahadur Shastri Intl' },
  { code: 'IXL', city: 'Leh', label: 'IXL - Leh Ladakh', sub: 'Kushok Bakula Rimpochee' },
  { code: 'IXZ', city: 'Port Blair', label: 'IXZ - Port Blair', sub: 'Veer Savarkar Intl (Andaman)' },
  { code: 'GAU', city: 'Guwahati', label: 'GAU - Guwahati', sub: 'Lokpriya Gopinath Bordoloi' }
];

const INTERNATIONAL_AIRPORTS: LocationOption[] = [
  { code: 'DXB', city: 'Dubai', label: 'DXB - Dubai', sub: 'Dubai International (UAE)' },
  { code: 'LHR', city: 'London', label: 'LHR - London', sub: 'Heathrow Airport (United Kingdom)' },
  { code: 'SIN', city: 'Singapore', label: 'SIN - Singapore', sub: 'Singapore Changi Airport' },
  { code: 'BKK', city: 'Bangkok', label: 'BKK - Bangkok', sub: 'Suvarnabhumi Airport (Thailand)' },
  { code: 'DPS', city: 'Bali', label: 'DPS - Bali Denpasar', sub: 'Ngurah Rai International (Indonesia)' },
  { code: 'CDG', city: 'Paris', label: 'CDG - Paris', sub: 'Charles de Gaulle (France)' },
  { code: 'JFK', city: 'New York', label: 'JFK - New York', sub: 'John F. Kennedy Intl (USA)' },
  { code: 'KUL', city: 'Kuala Lumpur', label: 'KUL - Kuala Lumpur', sub: 'KLIA (Malaysia)' },
  { code: 'DOH', city: 'Doha', label: 'DOH - Doha', sub: 'Hamad International (Qatar)' },
  { code: 'MLE', city: 'Maldives', label: 'MLE - Malé', sub: 'Velana International (Maldives)' },
  { code: 'ZRH', city: 'Zurich', label: 'ZRH - Zurich', sub: 'Zurich Airport (Switzerland)' },
  { code: 'NRT', city: 'Tokyo', label: 'NRT - Tokyo Narita', sub: 'Narita International (Japan)' }
];

const TRAIN_STATIONS: LocationOption[] = [
  { code: 'NDLS', city: 'New Delhi', label: 'NDLS - New Delhi', sub: 'New Delhi Railway Station' },
  { code: 'CSMT', city: 'Mumbai', label: 'CSMT - Mumbai', sub: 'Chhatrapati Shivaji Maharaj Terminus' },
  { code: 'UBL', city: 'Hubli', label: 'UBL - Hubballi', sub: 'SSS Hubballi Junction (Karnataka)' },
  { code: 'BSB', city: 'Varanasi', label: 'BSB - Varanasi', sub: 'Varanasi Cantt Junction' },
  { code: 'SBC', city: 'Bengaluru', label: 'SBC - KSR Bengaluru', sub: 'Bangalore City Railway Station' },
  { code: 'HWH', city: 'Kolkata', label: 'HWH - Howrah', sub: 'Howrah Junction Railway Station' },
  { code: 'MAS', city: 'Chennai', label: 'MAS - Chennai Central', sub: 'Puratchi Thalaivar Dr. MGR Central' },
  { code: 'SVDK', city: 'Katra', label: 'SVDK - Vaishno Devi', sub: 'Shri Mata Vaishno Devi Katra' },
  { code: 'ADI', city: 'Ahmedabad', label: 'ADI - Ahmedabad', sub: 'Ahmedabad Junction (Kalupur)' },
  { code: 'JP', city: 'Jaipur', label: 'JP - Jaipur', sub: 'Jaipur Junction Railway Station' }
];

const BUS_HUBS: LocationOption[] = [
  { code: 'DEL-ISBT', city: 'New Delhi', label: 'DEL - Kashmere Gate', sub: 'Inter State Bus Terminal (ISBT)' },
  { code: 'DEL-MJT', city: 'New Delhi', label: 'DEL - Majnu Ka Tila', sub: 'Himachal & Punjab Volvo Boarding' },
  { code: 'BOM-BOR', city: 'Mumbai', label: 'BOM - Borivali / Dadar', sub: 'Western Express Highway Stand' },
  { code: 'BLR-MAJ', city: 'Bengaluru', label: 'BLR - Majestic / Madiwala', sub: 'KSRTC Central Bus Stand' },
  { code: 'HBX-OLD', city: 'Hubli', label: 'HBX - Hubli Old Stand', sub: 'Hubballi City Bus Stand' },
  { code: 'GOA-PAN', city: 'Goa', label: 'GOA - Panjim / Mapusa', sub: 'Kadamba Bus Terminal' },
  { code: 'MAN-PVT', city: 'Manali', label: 'MAN - Manali Private Stand', sub: 'Mall Road Volvo Stand' },
  { code: 'SHI-ISBT', city: 'Shimla', label: 'SHI - Shimla ISBT', sub: 'Tutikandi Volvo Terminal' },
  { code: 'RSH-NAT', city: 'Rishikesh', label: 'RSH - Rishikesh Natraj', sub: 'Natraj Chowk / Tapovan Stand' }
];

const MOCK_TRANSIT_DATA: TransitItem[] = [
  // --- DOMESTIC FLIGHTS ---
  {
    id: 'df-hbx-1',
    mode: 'flight',
    scope: 'domestic',
    operator: 'Star Air & IndiGo',
    operatorCode: 'S5',
    vehicleNumber: 'S5-114',
    logoText: 'S5',
    logoBg: '#1E3A8A',
    origin: 'HBX - Hubli',
    originCode: 'HBX',
    destination: 'BOM - Mumbai',
    destinationCode: 'BOM',
    departureTime: '09:20',
    arrivalTime: '10:35',
    duration: '1h 15m',
    stops: 'Non-stop',
    availableSeats: 6,
    totalSeats: 50,
    availabilityStatus: 'Fast Filling',
    basePrice: 3850,
    taxes: 420,
    badge: 'Popular Hubli Direct Flight',
    classType: 'Economy Saver',
    amenities: ['7kg Cabin', '15kg Check-in', 'Leather Seating', 'Free Water & Snack'],
    refundable: true
  },
  {
    id: 'df-hbx-2',
    mode: 'flight',
    scope: 'domestic',
    operator: 'IndiGo Airlines',
    operatorCode: '6E',
    vehicleNumber: '6E-7922',
    logoText: '6E',
    logoBg: '#001B94',
    origin: 'HBX - Hubli',
    originCode: 'HBX',
    destination: 'BLR - Bengaluru',
    destinationCode: 'BLR',
    departureTime: '13:40',
    arrivalTime: '14:45',
    duration: '1h 05m',
    stops: 'Non-stop',
    availableSeats: 11,
    totalSeats: 78,
    availabilityStatus: 'Available',
    basePrice: 2890,
    taxes: 350,
    badge: 'Fast ATR Turbo-prop Service',
    classType: 'Economy Saver',
    amenities: ['7kg Cabin', '15kg Check-in', 'On-time Guarantee'],
    refundable: true
  },
  {
    id: 'df-1',
    mode: 'flight',
    scope: 'domestic',
    operator: 'IndiGo Airlines',
    operatorCode: '6E',
    vehicleNumber: '6E-2051',
    logoText: '6E',
    logoBg: '#001B94',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'BOM - Mumbai',
    destinationCode: 'BOM',
    departureTime: '06:15',
    arrivalTime: '08:30',
    duration: '2h 15m',
    stops: 'Non-stop',
    availableSeats: 4,
    totalSeats: 186,
    availabilityStatus: 'Fast Filling',
    basePrice: 4299,
    taxes: 549,
    badge: 'Fastest Morning Flight',
    classType: 'Economy Saver',
    amenities: ['7kg Cabin', '15kg Check-in', 'USB Charging', 'On-time Guarantee'],
    refundable: true
  },
  {
    id: 'df-2',
    mode: 'flight',
    scope: 'domestic',
    operator: 'Air India',
    operatorCode: 'AI',
    vehicleNumber: 'AI-805',
    logoText: 'AI',
    logoBg: '#D91C24',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'BOM - Mumbai',
    destinationCode: 'BOM',
    departureTime: '08:00',
    arrivalTime: '10:20',
    duration: '2h 20m',
    stops: 'Non-stop',
    availableSeats: 19,
    totalSeats: 180,
    availabilityStatus: 'Available',
    basePrice: 4890,
    taxes: 580,
    badge: 'Complimentary Hot Meal',
    classType: 'Economy Flex',
    amenities: ['Hot Meal Included', '25kg Check-in', '7kg Cabin', 'Extra Legroom'],
    refundable: true
  },
  {
    id: 'df-3',
    mode: 'flight',
    scope: 'domestic',
    operator: 'Vistara',
    operatorCode: 'UK',
    vehicleNumber: 'UK-995',
    logoText: 'UK',
    logoBg: '#511E39',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'GOX - Goa Mopa',
    destinationCode: 'GOX',
    departureTime: '11:30',
    arrivalTime: '14:05',
    duration: '2h 35m',
    stops: 'Non-stop',
    availableSeats: 6,
    totalSeats: 164,
    availabilityStatus: 'Fast Filling',
    basePrice: 5450,
    taxes: 620,
    badge: 'Premium Cabin Stays',
    classType: 'Premium Economy',
    amenities: ['Gourmet Meal', 'Priority Baggage', '20kg Check-in', 'Reclining Comfort'],
    refundable: true
  },
  {
    id: 'df-4',
    mode: 'flight',
    scope: 'domestic',
    operator: 'IndiGo Airlines',
    operatorCode: '6E',
    vehicleNumber: '6E-5032',
    logoText: '6E',
    logoBg: '#001B94',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'SXR - Srinagar',
    destinationCode: 'SXR',
    departureTime: '09:05',
    arrivalTime: '10:35',
    duration: '1h 30m',
    stops: 'Non-stop',
    availableSeats: 3,
    totalSeats: 180,
    availabilityStatus: 'Fast Filling',
    basePrice: 6200,
    taxes: 680,
    badge: 'Scenic Himalayas Approach',
    classType: 'Economy Standard',
    amenities: ['7kg Cabin', '15kg Check-in', 'Window Seat Option'],
    refundable: true
  },
  {
    id: 'df-5',
    mode: 'flight',
    scope: 'domestic',
    operator: 'Akasa Air',
    operatorCode: 'QP',
    vehicleNumber: 'QP-1311',
    logoText: 'QP',
    logoBg: '#F97316',
    origin: 'BOM - Mumbai',
    originCode: 'BOM',
    destination: 'BLR - Bengaluru',
    destinationCode: 'BLR',
    departureTime: '15:20',
    arrivalTime: '17:05',
    duration: '1h 45m',
    stops: 'Non-stop',
    availableSeats: 22,
    totalSeats: 189,
    availabilityStatus: 'Available',
    basePrice: 3499,
    taxes: 490,
    badge: 'Modern Boeing 737-MAX8',
    classType: 'Economy Saver',
    amenities: ['Cafe Akasa Pre-book', 'USB Type-C', '15kg Check-in'],
    refundable: false
  },
  {
    id: 'df-6',
    mode: 'flight',
    scope: 'domestic',
    operator: 'Air India',
    operatorCode: 'AI',
    vehicleNumber: 'AI-512',
    logoText: 'AI',
    logoBg: '#D91C24',
    origin: 'BLR - Bengaluru',
    originCode: 'BLR',
    destination: 'DEL - New Delhi',
    destinationCode: 'DEL',
    departureTime: '18:10',
    arrivalTime: '20:55',
    duration: '2h 45m',
    stops: 'Non-stop',
    availableSeats: 14,
    totalSeats: 180,
    availabilityStatus: 'Available',
    basePrice: 4950,
    taxes: 560,
    badge: 'Evening Executive Express',
    classType: 'Economy Standard',
    amenities: ['Complimentary Meal', '25kg Check-in', 'Free Entertainment'],
    refundable: true
  },
  {
    id: 'df-7',
    mode: 'flight',
    scope: 'domestic',
    operator: 'IndiGo Airlines',
    operatorCode: '6E',
    vehicleNumber: '6E-409',
    logoText: '6E',
    logoBg: '#001B94',
    origin: 'BOM - Mumbai',
    originCode: 'BOM',
    destination: 'CCU - Kolkata',
    destinationCode: 'CCU',
    departureTime: '07:45',
    arrivalTime: '10:25',
    duration: '2h 40m',
    stops: 'Non-stop',
    availableSeats: 8,
    totalSeats: 180,
    availabilityStatus: 'Available',
    basePrice: 5120,
    taxes: 590,
    badge: 'Direct Metro Link',
    classType: 'Economy Standard',
    amenities: ['7kg Cabin', '15kg Check-in'],
    refundable: true
  },

  // --- INTERNATIONAL FLIGHTS ---
  {
    id: 'int-1',
    mode: 'flight',
    scope: 'international',
    operator: 'Emirates',
    operatorCode: 'EK',
    vehicleNumber: 'EK-513',
    logoText: 'EK',
    logoBg: '#D71921',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'DXB - Dubai',
    destinationCode: 'DXB',
    departureTime: '04:10',
    arrivalTime: '06:45',
    duration: '4h 05m',
    stops: 'Non-stop',
    availableSeats: 9,
    totalSeats: 354,
    availabilityStatus: 'Available',
    basePrice: 19850,
    taxes: 2840,
    badge: 'World-Class In-flight ice TV',
    classType: 'Economy Prime',
    amenities: ['30kg Check-in', 'Multi-course Meal', 'Wi-Fi Onboard', 'Free Rebook'],
    refundable: true
  },
  {
    id: 'int-2',
    mode: 'flight',
    scope: 'international',
    operator: 'Singapore Airlines',
    operatorCode: 'SQ',
    vehicleNumber: 'SQ-403',
    logoText: 'SQ',
    logoBg: '#0A2540',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'SIN - Singapore',
    destinationCode: 'SIN',
    departureTime: '09:55',
    arrivalTime: '18:15',
    duration: '5h 50m',
    stops: 'Non-stop',
    availableSeats: 5,
    totalSeats: 303,
    availabilityStatus: 'Fast Filling',
    basePrice: 22400,
    taxes: 3100,
    badge: '5-Star Airline Experience',
    classType: 'Economy Standard',
    amenities: ['KrisWorld 1,800+ Movies', 'Singapore Sling', '30kg Checked Bag'],
    refundable: true
  },
  {
    id: 'int-3',
    mode: 'flight',
    scope: 'international',
    operator: 'British Airways',
    operatorCode: 'BA',
    vehicleNumber: 'BA-138',
    logoText: 'BA',
    logoBg: '#075AAA',
    origin: 'BOM - Mumbai',
    originCode: 'BOM',
    destination: 'LHR - London',
    destinationCode: 'LHR',
    departureTime: '02:30',
    arrivalTime: '07:35',
    duration: '9h 35m',
    stops: 'Non-stop',
    availableSeats: 8,
    totalSeats: 272,
    availabilityStatus: 'Available',
    basePrice: 46500,
    taxes: 6200,
    badge: 'Direct Boeing 787 Dreamliner',
    classType: 'World Traveller Plus',
    amenities: ['2x 23kg Luggage', 'British Gourmet Dinners', 'Quiet Twin-Engine'],
    refundable: true
  },
  {
    id: 'int-4',
    mode: 'flight',
    scope: 'international',
    operator: 'Thai Airways',
    operatorCode: 'TG',
    vehicleNumber: 'TG-316',
    logoText: 'TG',
    logoBg: '#592D86',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'BKK - Bangkok',
    destinationCode: 'BKK',
    departureTime: '23:30',
    arrivalTime: '05:25',
    duration: '4h 25m',
    stops: 'Non-stop',
    availableSeats: 12,
    totalSeats: 298,
    availabilityStatus: 'Available',
    basePrice: 17200,
    taxes: 2450,
    badge: 'Smooth as Silk Hospitality',
    classType: 'Economy Flex',
    amenities: ['Authentic Thai Curry', '30kg Baggage', 'Complimentary Wine'],
    refundable: true
  },
  {
    id: 'int-5',
    mode: 'flight',
    scope: 'international',
    operator: 'Air France',
    operatorCode: 'AF',
    vehicleNumber: 'AF-225',
    logoText: 'AF',
    logoBg: '#002157',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'CDG - Paris',
    destinationCode: 'CDG',
    departureTime: '01:05',
    arrivalTime: '06:40',
    duration: '9h 05m',
    stops: 'Non-stop',
    availableSeats: 6,
    totalSeats: 280,
    availabilityStatus: 'Fast Filling',
    basePrice: 48900,
    taxes: 6800,
    badge: 'French Culinary Experience',
    classType: 'Economy Standard',
    amenities: ['Champagne in Economy', '23kg Checked Bag', 'USB Power'],
    refundable: true
  },
  {
    id: 'int-6',
    mode: 'flight',
    scope: 'international',
    operator: 'Garuda Indonesia',
    operatorCode: 'GA',
    vehicleNumber: 'GA-882',
    logoText: 'GA',
    logoBg: '#05627E',
    origin: 'DEL - New Delhi',
    originCode: 'DEL',
    destination: 'DPS - Bali Denpasar',
    destinationCode: 'DPS',
    departureTime: '08:15',
    arrivalTime: '18:40',
    duration: '8h 55m',
    stops: '1 Stop (CGK)',
    availableSeats: 9,
    totalSeats: 260,
    availabilityStatus: 'Available',
    basePrice: 24800,
    taxes: 3400,
    badge: 'Island Paradise Connection',
    classType: 'Economy Standard',
    amenities: ['Warm Meal', '30kg Luggage', 'Comfort Kit'],
    refundable: true
  },

  // --- TRAINS (IRCTC LIVE) ---
  {
    id: 'tr-1',
    mode: 'train',
    scope: 'domestic',
    operator: 'Indian Railways (IRCTC)',
    operatorCode: 'IRCTC',
    vehicleNumber: '22436 Vande Bharat',
    logoText: 'VB',
    logoBg: '#0E7490',
    origin: 'NDLS - New Delhi',
    originCode: 'NDLS',
    destination: 'BSB - Varanasi',
    destinationCode: 'BSB',
    departureTime: '06:00',
    arrivalTime: '14:00',
    duration: '8h 00m',
    stops: '4 Stops (CNB, PRYJ)',
    availableSeats: 32,
    totalSeats: 1128,
    availabilityStatus: 'Available',
    confirmationChance: '99% Instant Seat Confirmation',
    basePrice: 1750,
    taxes: 120,
    badge: 'Semi High Speed 160 km/h',
    classType: 'AC Chair Car (CC)',
    amenities: ['Hot Breakfast & Lunch', 'Rotating Seats', '180° Panoramic Windows', 'Bio-Vacuum Toilets'],
    refundable: true
  },
  {
    id: 'tr-2',
    mode: 'train',
    scope: 'domestic',
    operator: 'Indian Railways (IRCTC)',
    operatorCode: 'IRCTC',
    vehicleNumber: '12952 Mumbai Rajdhani',
    logoText: 'RAJ',
    logoBg: '#991B1B',
    origin: 'NDLS - New Delhi',
    originCode: 'NDLS',
    destination: 'CSMT - Mumbai',
    destinationCode: 'CSMT',
    departureTime: '16:55',
    arrivalTime: '08:35',
    duration: '15h 40m',
    stops: '6 Stops',
    availableSeats: 7,
    totalSeats: 820,
    availabilityStatus: 'Fast Filling',
    confirmationChance: 'Instant Berthing',
    basePrice: 2890,
    taxes: 180,
    badge: 'Flagship Premium Overnight',
    classType: 'AC 2-Tier (2A)',
    amenities: ['Bedrolls & Fresh Linen', 'Soup & Dinner Included', 'Curtains for Privacy'],
    refundable: true
  },
  {
    id: 'tr-3',
    mode: 'train',
    scope: 'domestic',
    operator: 'Indian Railways (IRCTC)',
    operatorCode: 'IRCTC',
    vehicleNumber: '12079 Jan Shatabdi',
    logoText: 'JS',
    logoBg: '#0E7490',
    origin: 'UBL - Hubballi',
    originCode: 'UBL',
    destination: 'SBC - KSR Bengaluru',
    destinationCode: 'SBC',
    departureTime: '05:00',
    arrivalTime: '12:30',
    duration: '7h 30m',
    stops: '9 Stops',
    availableSeats: 48,
    totalSeats: 720,
    availabilityStatus: 'Available',
    confirmationChance: '100% Guaranteed',
    basePrice: 510,
    taxes: 45,
    badge: 'Direct Karnataka Corridor',
    classType: 'AC Chair Car (CC)',
    amenities: ['Reserved Seating', 'Catering Available', 'Large Windows'],
    refundable: true
  },

  // --- BUSES (VOLVO AC) ---
  {
    id: 'bs-1',
    mode: 'bus',
    scope: 'domestic',
    operator: 'IntrCity SmartBus',
    operatorCode: 'INTR',
    vehicleNumber: 'HR-38-AF-8900',
    logoText: 'IC',
    logoBg: '#047857',
    origin: 'DEL - Kashmere Gate',
    originCode: 'DEL',
    destination: 'MAN - Manali Private Stand',
    destinationCode: 'MAN',
    departureTime: '19:30',
    arrivalTime: '08:45',
    duration: '13h 15m',
    stops: '2 Dinner Halts (Murthal, Mandi)',
    availableSeats: 4,
    totalSeats: 32,
    availabilityStatus: 'Fast Filling',
    basePrice: 1450,
    taxes: 95,
    badge: 'Volvo 9600 Multi-Axle Luxury Sleeper',
    classType: 'Upper & Lower Sanitised Pod',
    amenities: ['Private Single Pod', 'Individual 14" Android TV', 'Fresh Fleece Blanket', 'Live Bus GPS Tracking'],
    refundable: true
  },
  {
    id: 'bs-2',
    mode: 'bus',
    scope: 'domestic',
    operator: 'Zingbus Electric Lounge',
    operatorCode: 'ZING',
    vehicleNumber: 'DL-01-EQ-4421',
    logoText: 'ZB',
    logoBg: '#2563EB',
    origin: 'DEL - Majnu Ka Tila',
    originCode: 'DEL',
    destination: 'RSH - Rishikesh Natraj',
    destinationCode: 'RSH',
    departureTime: '06:00',
    arrivalTime: '11:45',
    duration: '5h 45m',
    stops: '1 Breakfast Break',
    availableSeats: 16,
    totalSeats: 44,
    availabilityStatus: 'Available',
    basePrice: 650,
    taxes: 50,
    badge: 'Quiet Pure EV Coach',
    classType: 'Semi-Sleeper AC 2+2',
    amenities: ['Zero Emissions', 'Free Water Bottle', '220V Charging', 'Female Friendly Verified Crew'],
    refundable: true
  },
  {
    id: 'bs-3',
    mode: 'bus',
    scope: 'domestic',
    operator: 'VRL Travels Luxury Multi-Axle',
    operatorCode: 'VRL',
    vehicleNumber: 'KA-25-AA-5566',
    logoText: 'VRL',
    logoBg: '#B45309',
    origin: 'HBX - Hubli Old Stand',
    originCode: 'HBX',
    destination: 'BLR - Majestic / Madiwala',
    destinationCode: 'BLR',
    departureTime: '22:30',
    arrivalTime: '05:45',
    duration: '7h 15m',
    stops: '1 Refreshment Stop',
    availableSeats: 8,
    totalSeats: 36,
    availabilityStatus: 'Available',
    basePrice: 850,
    taxes: 60,
    badge: 'Karnataka Pioneer Coach',
    classType: 'I-Shift Volvo Multi-Axle Sleeper',
    amenities: ['Individual Air Vent', 'Clean Bedding', 'Emergency Alert System'],
    refundable: true
  }
];

interface LiveTransitBookingEngineProps {
  onOpenLeadModal?: () => void;
}

export const LiveTransitBookingEngine: React.FC<LiveTransitBookingEngineProps> = ({
  onOpenLeadModal
}) => {
  const [activeMode, setActiveMode] = useState<TransitMode>('flight');
  const [activeScope, setActiveScope] = useState<TransitScope>('domestic');
  const [tripType, setTripType] = useState<TripType>('oneway');
  
  // Search state matching Screenshot 2
  const [fromCode, setFromCode] = useState('HBX - Hubli');
  const [toCode, setToCode] = useState('BOM - Mumbai');
  const [departureDate, setDepartureDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [travellersCount, setTravellersCount] = useState(1);
  const [selectedClass, setSelectedClass] = useState('Economy');

  // Dropdown Open States
  const [isFromDropdownOpen, setIsFromDropdownOpen] = useState(false);
  const [isToDropdownOpen, setIsToDropdownOpen] = useState(false);
  const [isDepartureDropdownOpen, setIsDepartureDropdownOpen] = useState(false);
  const [isReturnDropdownOpen, setIsReturnDropdownOpen] = useState(false);
  const [isTravellerDropdownOpen, setIsTravellerDropdownOpen] = useState(false);

  // Search filter inside dropdowns
  const [fromSearchQuery, setFromSearchQuery] = useState('');
  const [toSearchQuery, setToSearchQuery] = useState('');

  // Results Modal State ("make that flight booking inside")
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);
  const [selectedItemForBooking, setSelectedItemForBooking] = useState<TransitItem | null>(null);
  const [bookingConfirmedDetails, setBookingConfirmedDetails] = useState<{
    pnr: string;
    item: TransitItem;
    passengerName: string;
    seatNumber: string;
    totalAmount: number;
  } | null>(null);

  // Passenger form inputs
  const [passengerName, setPassengerName] = useState('Aarav Sharma');
  const [passengerEmail, setPassengerEmail] = useState('aarav.sharma@traveler.com');
  const [passengerPhone, setPassengerPhone] = useState('+91 98765 43210');

  // Live heartbeats
  const [lastRefreshedSec, setLastRefreshedSec] = useState(3);
  const [liveTickerIndex, setLiveTickerIndex] = useState(0);

  // Popular routes tab toggle for easy browsing
  const [popularTab, setPopularTab] = useState<'domestic' | 'international'>('domestic');

  // Refs for click outside
  const fromRef = useRef<HTMLDivElement>(null);
  const toRef = useRef<HTMLDivElement>(null);
  const depRef = useRef<HTMLDivElement>(null);
  const retRef = useRef<HTMLDivElement>(null);
  const travRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (fromRef.current && !fromRef.current.contains(target)) setIsFromDropdownOpen(false);
      if (toRef.current && !toRef.current.contains(target)) setIsToDropdownOpen(false);
      if (depRef.current && !depRef.current.contains(target)) setIsDepartureDropdownOpen(false);
      if (retRef.current && !retRef.current.contains(target)) setIsReturnDropdownOpen(false);
      if (travRef.current && !travRef.current.contains(target)) setIsTravellerDropdownOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const liveTickerItems = useMemo(() => [
    '🟢 GDS Live Feed Active: Real-time seat inventory synced across 450+ carriers & IRCTC',
    '⚡ Alert: 2 seats just booked on Hubli → Mumbai (Only 6 seats remaining)',
    '🚆 Vande Bharat 22436 to Varanasi confirmation probability updated to 99%',
    '✈️ Emirates EK-513 Dubai: ₹1,400 seasonal fare discount unlocked for this week',
    '🚌 IntrCity Manali Luxury Sleeper: New sanitised single pods opened for Friday departures'
  ], []);

  // Heartbeat ticker
  useEffect(() => {
    const secTimer = setInterval(() => {
      setLastRefreshedSec((prev) => (prev >= 15 ? 1 : prev + 1));
    }, 1000);

    const tickerTimer = setInterval(() => {
      setLiveTickerIndex((prev) => (prev + 1) % liveTickerItems.length);
    }, 4500);

    return () => {
      clearInterval(secTimer);
      clearInterval(tickerTimer);
    };
  }, [liveTickerItems.length]);

  // Adjust default choices when mode or scope changes
  useEffect(() => {
    if (activeMode === 'flight') {
      if (activeScope === 'domestic') {
        setFromCode('HBX - Hubli');
        setToCode('BOM - Mumbai');
        setSelectedClass('Economy');
      } else {
        setFromCode('DEL - New Delhi');
        setToCode('DXB - Dubai');
        setSelectedClass('Economy');
      }
    } else if (activeMode === 'train') {
      setFromCode('UBL - Hubballi');
      setToCode('SBC - KSR Bengaluru');
      setSelectedClass('AC Chair Car (CC)');
    } else {
      setFromCode('DEL - Kashmere Gate');
      setToCode('MAN - Manali Private Stand');
      setSelectedClass('AC Sleeper');
    }
  }, [activeMode, activeScope]);

  // Swap From / To
  const handleSwap = () => {
    const temp = fromCode;
    setFromCode(toCode);
    setToCode(temp);
  };

  // Format date helper: "Sun, 25 Oct"
  const formatDisplayDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
      }
    } catch {
      // fallback
    }
    return dateStr;
  };

  // Get active location lists for dropdowns
  const availableLocations = useMemo(() => {
    if (activeMode === 'flight') {
      return activeScope === 'domestic' ? DOMESTIC_AIRPORTS : INTERNATIONAL_AIRPORTS;
    }
    if (activeMode === 'train') return TRAIN_STATIONS;
    return BUS_HUBS;
  }, [activeMode, activeScope]);

  // Filtered dropdown lists
  const filteredFromLocations = useMemo(() => {
    if (!fromSearchQuery.trim()) return availableLocations;
    const q = fromSearchQuery.toLowerCase();
    return availableLocations.filter(loc => 
      loc.label.toLowerCase().includes(q) || 
      loc.sub.toLowerCase().includes(q) || 
      loc.code.toLowerCase().includes(q)
    );
  }, [availableLocations, fromSearchQuery]);

  const filteredToLocations = useMemo(() => {
    if (!toSearchQuery.trim()) return availableLocations;
    const q = toSearchQuery.toLowerCase();
    return availableLocations.filter(loc => 
      loc.label.toLowerCase().includes(q) || 
      loc.sub.toLowerCase().includes(q) || 
      loc.code.toLowerCase().includes(q)
    );
  }, [availableLocations, toSearchQuery]);

  // Popular routes list
  const popularDomesticRoutes = useMemo(() => [
    { from: 'HBX - Hubli', to: 'BOM - Mumbai', label: 'HBX ⇄ BOM (Hubli - Mumbai)' },
    { from: 'DEL - New Delhi', to: 'BOM - Mumbai', label: 'DEL ⇄ BOM' },
    { from: 'DEL - New Delhi', to: 'GOX - Goa Mopa', label: 'DEL ⇄ Goa' },
    { from: 'BOM - Mumbai', to: 'BLR - Bengaluru', label: 'BOM ⇄ BLR' },
    { from: 'DEL - New Delhi', to: 'SXR - Srinagar', label: 'DEL ⇄ Kashmir' },
    { from: 'BLR - Bengaluru', to: 'DEL - New Delhi', label: 'BLR ⇄ DEL' },
    { from: 'BOM - Mumbai', to: 'CCU - Kolkata', label: 'BOM ⇄ CCU' },
    { from: 'HBX - Hubli', to: 'BLR - Bengaluru', label: 'HBX ⇄ BLR' }
  ], []);

  const popularInternationalRoutes = useMemo(() => [
    { from: 'DEL - New Delhi', to: 'DXB - Dubai', label: 'Delhi ⇄ Dubai' },
    { from: 'BOM - Mumbai', to: 'LHR - London', label: 'Mumbai ⇄ London' },
    { from: 'DEL - New Delhi', to: 'SIN - Singapore', label: 'Delhi ⇄ Singapore' },
    { from: 'DEL - New Delhi', to: 'BKK - Bangkok', label: 'Delhi ⇄ Bangkok' },
    { from: 'DEL - New Delhi', to: 'CDG - Paris', label: 'Delhi ⇄ Paris' },
    { from: 'DEL - New Delhi', to: 'DPS - Bali Denpasar', label: 'Delhi ⇄ Bali' },
    { from: 'BOM - Mumbai', to: 'JFK - New York', label: 'Mumbai ⇄ New York' },
    { from: 'DEL - New Delhi', to: 'KUL - Kuala Lumpur', label: 'Delhi ⇄ Malaysia' }
  ], []);

  // Filtered Results for the Modal
  const modalResults = useMemo(() => {
    return MOCK_TRANSIT_DATA.filter((item) => {
      if (item.mode !== activeMode) return false;
      if (item.scope !== activeScope) return false;

      // Extract IATA / short codes for matching
      const fromIata = fromCode.split(' - ')[0].trim().toLowerCase();
      const toIata = toCode.split(' - ')[0].trim().toLowerCase();

      const originMatch = item.origin.toLowerCase().includes(fromIata) || item.originCode.toLowerCase() === fromIata;
      const destMatch = item.destination.toLowerCase().includes(toIata) || item.destinationCode.toLowerCase() === toIata;

      // If user selected explicit pair, prefer exact matches, else show all within scope
      if (originMatch && destMatch) return true;
      return true; // show all matching mode and scope
    });
  }, [activeMode, activeScope, fromCode, toCode]);

  // Click on a popular route chip
  const handleSelectPopularRoute = (from: string, to: string, scope: TransitScope) => {
    setActiveMode('flight');
    setActiveScope(scope);
    setFromCode(from);
    setToCode(to);
    setIsResultsModalOpen(true);
  };

  // Open booking screen for a chosen option
  const handleOpenBooking = (item: TransitItem) => {
    setSelectedItemForBooking(item);
  };

  // Confirm booking
  const handleConfirmReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForBooking) return;

    const prefix = selectedItemForBooking.mode === 'flight' ? 'TG-FL' : selectedItemForBooking.mode === 'train' ? 'IRCTC' : 'BUS-TG';
    const randomPnr = `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
    const randomSeat = selectedItemForBooking.mode === 'flight' ? `${Math.floor(12 + Math.random() * 18)}A` : selectedItemForBooking.mode === 'train' ? `B2-${Math.floor(1 + Math.random() * 64)}` : `U${Math.floor(1 + Math.random() * 15)}`;
    const total = (selectedItemForBooking.basePrice + selectedItemForBooking.taxes) * travellersCount;

    setBookingConfirmedDetails({
      pnr: randomPnr,
      item: selectedItemForBooking,
      passengerName: passengerName || 'Aarav Sharma',
      seatNumber: randomSeat,
      totalAmount: total
    });
  };

  return (
    <section 
      id="live-transit-engine" 
      style={{
        position: 'relative',
        zIndex: 25,
        marginTop: '-35px',
        marginBottom: '40px',
        fontFamily: 'var(--font-ios)'
      }}
    >
      <div className="container" style={{ maxWidth: '1240px', padding: '0 20px' }}>
        
        {/* Main Floating Glass Surface */}
        <div style={{
          background: '#FFFFFF',
          borderRadius: '24px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.08), 0 4px 18px rgba(0, 0, 0, 0.03)',
          border: '1px solid rgba(226, 232, 240, 0.85)',
          overflow: 'hidden',
          transition: 'all 0.3s ease'
        }}>

          {/* 1. TOP LIVE STATUS BAR: Frosted Glassmorphism ("make that blue thing glass morphism") */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.72)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            borderBottom: '1px solid rgba(226, 232, 240, 0.85)',
            padding: '12px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            color: '#1E293B'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#059669',
                fontSize: '0.74rem',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: '9999px',
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}>
                <span style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#10B981',
                  boxShadow: '0 0 8px #10B981',
                  display: 'inline-block'
                }} />
                Real-Time Booking
              </span>
              <span style={{ fontSize: '0.84rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Zap size={14} style={{ color: '#F59E0B' }} />
                <span>{liveTickerItems[liveTickerIndex]}</span>
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.78rem', color: '#64748B' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <RefreshCw size={12} style={{ color: '#0284C7' }} />
                <span>Sync {lastRefreshedSec}s ago</span>
              </span>
              <span style={{ color: '#CBD5E1' }}>|</span>
              <span style={{ color: '#0D2E37', fontWeight: 600 }}>Live Seat Confirmation</span>
            </div>
          </div>

          {/* 2. MODE & SCOPE TABS */}
          <div style={{
            padding: '18px 24px 14px 24px',
            borderBottom: '1px solid #F1F5F9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px'
          }}>
            
            {/* Mode Tabs: Flights, Trains, Buses */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              background: '#F1F5F9',
              padding: '4px',
              borderRadius: '16px',
              gap: '4px'
            }}>
              <button
                type="button"
                id="tab-mode-flight"
                onClick={() => setActiveMode('flight')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 18px',
                  borderRadius: '12px',
                  border: 'none',
                  background: activeMode === 'flight' ? '#FFFFFF' : 'transparent',
                  color: activeMode === 'flight' ? '#0F172A' : '#64748B',
                  fontWeight: activeMode === 'flight' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'flight' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Plane size={16} style={{ color: activeMode === 'flight' ? '#0284C7' : '#64748B' }} />
                <span>Flights</span>
              </button>

              <button
                type="button"
                id="tab-mode-train"
                onClick={() => setActiveMode('train')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 18px',
                  borderRadius: '12px',
                  border: 'none',
                  background: activeMode === 'train' ? '#FFFFFF' : 'transparent',
                  color: activeMode === 'train' ? '#0F172A' : '#64748B',
                  fontWeight: activeMode === 'train' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'train' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Train size={16} style={{ color: activeMode === 'train' ? '#EA580C' : '#64748B' }} />
                <span>Trains</span>
                <span style={{
                  fontSize: '0.66rem',
                  background: '#FFEDD5',
                  color: '#C2410C',
                  padding: '2px 5px',
                  borderRadius: '6px',
                  fontWeight: 700
                }}>IRCTC</span>
              </button>

              <button
                type="button"
                id="tab-mode-bus"
                onClick={() => setActiveMode('bus')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 18px',
                  borderRadius: '12px',
                  border: 'none',
                  background: activeMode === 'bus' ? '#FFFFFF' : 'transparent',
                  color: activeMode === 'bus' ? '#0F172A' : '#64748B',
                  fontWeight: activeMode === 'bus' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'bus' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Bus size={16} style={{ color: activeMode === 'bus' ? '#16A34A' : '#64748B' }} />
                <span>Buses</span>
                <span style={{
                  fontSize: '0.66rem',
                  background: '#DCFCE7',
                  color: '#15803D',
                  padding: '2px 5px',
                  borderRadius: '6px',
                  fontWeight: 700
                }}>Volvo AC</span>
              </button>
            </div>

            {/* Scope: Domestic vs International */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '3px'
              }}>
                <button
                  type="button"
                  id="tab-scope-domestic"
                  onClick={() => setActiveScope('domestic')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '11px',
                    border: 'none',
                    background: activeScope === 'domestic' ? '#0D2E37' : 'transparent',
                    color: activeScope === 'domestic' ? '#FFFFFF' : '#475569',
                    fontSize: '0.84rem',
                    fontWeight: activeScope === 'domestic' ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  🇮🇳 Domestic Routes
                </button>

                <button
                  type="button"
                  id="tab-scope-international"
                  onClick={() => setActiveScope('international')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '11px',
                    border: 'none',
                    background: activeScope === 'international' ? '#0D2E37' : 'transparent',
                    color: activeScope === 'international' ? '#FFFFFF' : '#475569',
                    fontSize: '0.84rem',
                    fontWeight: activeScope === 'international' ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  🌐 International (Global)
                </button>
              </div>

              {/* Trip Type: One Way / Round Trip */}
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setTripType('oneway')}
                  style={{
                    background: tripType === 'oneway' ? '#F1F5F9' : 'transparent',
                    border: tripType === 'oneway' ? '1px solid #CBD5E1' : '1px solid transparent',
                    color: tripType === 'oneway' ? '#0F172A' : '#64748B',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  One Way
                </button>
                <button
                  type="button"
                  onClick={() => setTripType('roundtrip')}
                  style={{
                    background: tripType === 'roundtrip' ? '#F1F5F9' : 'transparent',
                    border: tripType === 'roundtrip' ? '1px solid #CBD5E1' : '1px solid transparent',
                    color: tripType === 'roundtrip' ? '#0F172A' : '#64748B',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  Round Trip
                </button>
              </div>
            </div>

          </div>

          {/* 3. SCREENSHOT 2 EXACT MATCH: UNIFIED CONTINUOUS SEARCH BAR WITH VERTICAL DIVIDERS */}
          <div style={{ padding: '20px 24px' }}>
            
            <div style={{
              display: 'flex',
              alignItems: 'stretch',
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '16px',
              boxShadow: '0 4px 18px rgba(0, 0, 0, 0.04)',
              position: 'relative',
              flexWrap: 'wrap'
            }}>

              {/* Segment 1: From */}
              <div 
                ref={fromRef}
                onClick={() => {
                  setIsFromDropdownOpen(!isFromDropdownOpen);
                  setIsToDropdownOpen(false);
                  setIsDepartureDropdownOpen(false);
                  setIsReturnDropdownOpen(false);
                  setIsTravellerDropdownOpen(false);
                }}
                style={{
                  flex: '1 1 180px',
                  padding: '10px 18px',
                  position: 'relative',
                  cursor: 'pointer',
                  borderRight: '1px solid #E2E8F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isFromDropdownOpen ? '#FFFFFF' : 'transparent',
                  borderTopLeftRadius: '15px',
                  borderBottomLeftRadius: '15px',
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginBottom: '3px' }}>
                  From
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {fromCode}
                </span>

                {/* Dropdown for From */}
                {isFromDropdownOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      width: '320px',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.15)',
                      border: '1px solid #E2E8F0',
                      zIndex: 100,
                      padding: '12px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ position: 'relative', marginBottom: '8px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94A3B8' }} />
                      <input
                        type="text"
                        autoFocus
                        value={fromSearchQuery}
                        onChange={(e) => setFromSearchQuery(e.target.value)}
                        placeholder="Search city or airport code..."
                        style={{
                          width: '100%',
                          padding: '8px 12px 8px 32px',
                          border: '1px solid #CBD5E1',
                          borderRadius: '8px',
                          fontSize: '0.84rem',
                          outline: 'none',
                          fontFamily: 'var(--font-ios)'
                        }}
                      />
                    </div>
                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                      {filteredFromLocations.map((loc) => (
                        <div
                          key={loc.code}
                          onClick={() => {
                            setFromCode(loc.label);
                            setIsFromDropdownOpen(false);
                            setFromSearchQuery('');
                          }}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            transition: 'background 0.15s ease'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#F1F5F9'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          <div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0F172A' }}>{loc.label}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{loc.sub}</div>
                          </div>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0284C7', background: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>
                            {loc.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Floating Circular Swap Button ⇄ on the divider */}
              <div style={{
                position: 'relative',
                width: '0px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10
              }}>
                <button
                  type="button"
                  title="Swap Origin and Destination"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSwap();
                  }}
                  style={{
                    position: 'absolute',
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#0F172A',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.1) rotate(180deg)';
                    e.currentTarget.style.borderColor = '#0D2E37';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1) rotate(0deg)';
                    e.currentTarget.style.borderColor = '#CBD5E1';
                  }}
                >
                  <ArrowLeftRight size={14} />
                </button>
              </div>

              {/* Segment 2: To */}
              <div 
                ref={toRef}
                onClick={() => {
                  setIsToDropdownOpen(!isToDropdownOpen);
                  setIsFromDropdownOpen(false);
                  setIsDepartureDropdownOpen(false);
                  setIsReturnDropdownOpen(false);
                  setIsTravellerDropdownOpen(false);
                }}
                style={{
                  flex: '1 1 180px',
                  padding: '10px 18px 10px 24px',
                  position: 'relative',
                  cursor: 'pointer',
                  borderRight: '1px solid #E2E8F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isToDropdownOpen ? '#FFFFFF' : 'transparent',
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginBottom: '3px' }}>
                  To
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {toCode}
                </span>

                {/* Dropdown for To */}
                {isToDropdownOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      width: '320px',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.15)',
                      border: '1px solid #E2E8F0',
                      zIndex: 100,
                      padding: '12px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ position: 'relative', marginBottom: '8px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94A3B8' }} />
                      <input
                        type="text"
                        autoFocus
                        value={toSearchQuery}
                        onChange={(e) => setToSearchQuery(e.target.value)}
                        placeholder="Search destination..."
                        style={{
                          width: '100%',
                          padding: '8px 12px 8px 32px',
                          border: '1px solid #CBD5E1',
                          borderRadius: '8px',
                          fontSize: '0.84rem',
                          outline: 'none',
                          fontFamily: 'var(--font-ios)'
                        }}
                      />
                    </div>
                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                      {filteredToLocations.map((loc) => (
                        <div
                          key={loc.code}
                          onClick={() => {
                            setToCode(loc.label);
                            setIsToDropdownOpen(false);
                            setToSearchQuery('');
                          }}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            transition: 'background 0.15s ease'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#F1F5F9'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          <div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0F172A' }}>{loc.label}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{loc.sub}</div>
                          </div>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', background: '#D1FAE5', padding: '2px 6px', borderRadius: '4px' }}>
                            {loc.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Segment 3: Departure */}
              <div 
                ref={depRef}
                onClick={() => {
                  setIsDepartureDropdownOpen(!isDepartureDropdownOpen);
                  setIsFromDropdownOpen(false);
                  setIsToDropdownOpen(false);
                  setIsReturnDropdownOpen(false);
                  setIsTravellerDropdownOpen(false);
                }}
                style={{
                  flex: '1 1 150px',
                  padding: '10px 18px',
                  position: 'relative',
                  cursor: 'pointer',
                  borderRight: '1px solid #E2E8F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isDepartureDropdownOpen ? '#FFFFFF' : 'transparent',
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginBottom: '3px' }}>
                  Departure
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#0F172A' }}>
                  {formatDisplayDate(departureDate)}
                </span>

                {/* Dropdown for Departure */}
                {isDepartureDropdownOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      width: '260px',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.15)',
                      border: '1px solid #E2E8F0',
                      zIndex: 100,
                      padding: '14px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
                      <Calendar size={13} />
                      <span>Select Departure Date</span>
                    </label>
                    <input
                      type="date"
                      value={departureDate}
                      onChange={(e) => {
                        setDepartureDate(e.target.value);
                        setIsDepartureDropdownOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '0.88rem',
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    />
                    <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const t = new Date();
                          t.setDate(t.getDate() + 1);
                          setDepartureDate(t.toISOString().split('T')[0]);
                          setIsDepartureDropdownOpen(false);
                        }}
                        style={{
                          flex: 1,
                          padding: '5px',
                          fontSize: '0.74rem',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        Tomorrow
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const t = new Date();
                          t.setDate(t.getDate() + 3);
                          setDepartureDate(t.toISOString().split('T')[0]);
                          setIsDepartureDropdownOpen(false);
                        }}
                        style={{
                          flex: 1,
                          padding: '5px',
                          fontSize: '0.74rem',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        +3 Days
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Segment 4: Return */}
              <div 
                ref={retRef}
                onClick={() => {
                  if (tripType !== 'roundtrip') {
                    setTripType('roundtrip');
                  }
                  setIsReturnDropdownOpen(!isReturnDropdownOpen);
                  setIsFromDropdownOpen(false);
                  setIsToDropdownOpen(false);
                  setIsDepartureDropdownOpen(false);
                  setIsTravellerDropdownOpen(false);
                }}
                style={{
                  flex: '1 1 140px',
                  padding: '10px 18px',
                  position: 'relative',
                  cursor: 'pointer',
                  borderRight: '1px solid #E2E8F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isReturnDropdownOpen ? '#FFFFFF' : 'transparent',
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginBottom: '3px' }}>
                  Return
                </span>
                <span style={{ 
                  fontSize: tripType === 'roundtrip' ? '1rem' : '0.92rem', 
                  fontWeight: tripType === 'roundtrip' ? 600 : 500, 
                  color: tripType === 'roundtrip' ? '#0F172A' : '#94A3B8' 
                }}>
                  {tripType === 'roundtrip' ? formatDisplayDate(returnDate) : '+ Add Return'}
                </span>

                {/* Dropdown for Return */}
                {isReturnDropdownOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      width: '260px',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.15)',
                      border: '1px solid #E2E8F0',
                      zIndex: 100,
                      padding: '14px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
                      <Calendar size={13} />
                      <span>Select Return Date</span>
                    </label>
                    <input
                      type="date"
                      value={returnDate}
                      onChange={(e) => {
                        setReturnDate(e.target.value);
                        setTripType('roundtrip');
                        setIsReturnDropdownOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '0.88rem',
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    />
                    <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const t = new Date();
                          t.setDate(t.getDate() + 5);
                          setReturnDate(t.toISOString().split('T')[0]);
                          setTripType('roundtrip');
                          setIsReturnDropdownOpen(false);
                        }}
                        style={{
                          flex: 1,
                          padding: '5px',
                          fontSize: '0.74rem',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        +5 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const t = new Date();
                          t.setDate(t.getDate() + 7);
                          setReturnDate(t.toISOString().split('T')[0]);
                          setTripType('roundtrip');
                          setIsReturnDropdownOpen(false);
                        }}
                        style={{
                          flex: 1,
                          padding: '5px',
                          fontSize: '0.74rem',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        +1 Week
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Segment 5: Travellers & Class */}
              <div 
                ref={travRef}
                onClick={() => {
                  setIsTravellerDropdownOpen(!isTravellerDropdownOpen);
                  setIsFromDropdownOpen(false);
                  setIsToDropdownOpen(false);
                  setIsDepartureDropdownOpen(false);
                  setIsReturnDropdownOpen(false);
                }}
                style={{
                  flex: '1 1 180px',
                  padding: '10px 18px',
                  position: 'relative',
                  cursor: 'pointer',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isTravellerDropdownOpen ? '#FFFFFF' : 'transparent',
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginBottom: '3px' }}>
                  Travellers & Class
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {travellersCount} {travellersCount === 1 ? 'Traveller' : 'Travellers'}, {selectedClass}
                </span>

                {/* Dropdown for Travellers & Class */}
                {isTravellerDropdownOpen && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: 0,
                      width: '280px',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.15)',
                      border: '1px solid #E2E8F0',
                      zIndex: 100,
                      padding: '16px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ marginBottom: '14px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B', display: 'block', marginBottom: '8px' }}>
                        PASSENGERS
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0F172A' }}>Adults (12+ yrs)</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <button
                            type="button"
                            disabled={travellersCount <= 1}
                            onClick={() => setTravellersCount(Math.max(1, travellersCount - 1))}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              cursor: travellersCount <= 1 ? 'not-allowed' : 'pointer',
                              fontWeight: 700,
                              color: '#0F172A'
                            }}
                          >
                            -
                          </button>
                          <span style={{ fontWeight: 700, fontSize: '0.94rem', minWidth: '16px', textAlign: 'center' }}>
                            {travellersCount}
                          </span>
                          <button
                            type="button"
                            disabled={travellersCount >= 9}
                            onClick={() => setTravellersCount(Math.min(9, travellersCount + 1))}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              cursor: 'pointer',
                              fontWeight: 700,
                              color: '#0F172A'
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '12px', marginBottom: '14px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B', display: 'block', marginBottom: '8px' }}>
                        CABIN CLASS
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {(activeMode === 'flight' 
                          ? ['Economy', 'Premium Economy', 'Business Class'] 
                          : activeMode === 'train'
                          ? ['AC Chair Car (CC)', 'Executive EC', 'AC 2-Tier (2A)', 'AC 3-Tier (3A)']
                          : ['AC Sleeper', 'Volvo Semi-Sleeper', 'Single Private Pod']
                        ).map((cls) => (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => setSelectedClass(cls)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid',
                              borderColor: selectedClass === cls ? '#0D2E37' : '#E2E8F0',
                              background: selectedClass === cls ? '#F0FDFA' : '#FFFFFF',
                              color: selectedClass === cls ? '#0D2E37' : '#475569',
                              fontSize: '0.82rem',
                              fontWeight: selectedClass === cls ? 600 : 400,
                              textAlign: 'left',
                              cursor: 'pointer'
                            }}
                          >
                            {cls}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsTravellerDropdownOpen(false)}
                      style={{
                        width: '100%',
                        background: '#0D2E37',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>

              {/* Segment 6: EXACT ORANGE SEARCH BUTTON (From Screenshot 2) */}
              <button
                type="button"
                id="btn-transit-live-search"
                onClick={() => setIsResultsModalOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, #FF6600 0%, #FF5000 100%)',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '0 32px',
                  fontSize: '1.08rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  borderTopRightRadius: '15px',
                  borderBottomRightRadius: '15px',
                  boxShadow: '0 4px 14px rgba(255, 102, 0, 0.35)',
                  transition: 'all 0.2s ease',
                  minHeight: '68px',
                  flex: '0 0 auto'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.filter = 'brightness(1.08)';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(255, 102, 0, 0.45)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.filter = 'none';
                  e.currentTarget.style.boxShadow = '0 4px 14px rgba(255, 102, 0, 0.35)';
                }}
              >
                <span>Search</span>
                <ChevronRight size={18} strokeWidth={2.6} />
              </button>

            </div>

            {/* 4. POPULAR FLIGHT ROUTES: Domestic & International ("also add popular flight routes, for international and domestic both") */}
            <div style={{
              marginTop: '16px',
              paddingTop: '12px',
              borderTop: '1px solid #F1F5F9',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                    Popular Flight Routes:
                  </span>
                  <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '2px', borderRadius: '8px', gap: '2px' }}>
                    <button
                      type="button"
                      onClick={() => setPopularTab('domestic')}
                      style={{
                        border: 'none',
                        background: popularTab === 'domestic' ? '#FFFFFF' : 'transparent',
                        color: popularTab === 'domestic' ? '#0F172A' : '#64748B',
                        fontSize: '0.74rem',
                        fontWeight: popularTab === 'domestic' ? 600 : 500,
                        padding: '3px 8px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        boxShadow: popularTab === 'domestic' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
                      }}
                    >
                      🇮🇳 Domestic
                    </button>
                    <button
                      type="button"
                      onClick={() => setPopularTab('international')}
                      style={{
                        border: 'none',
                        background: popularTab === 'international' ? '#FFFFFF' : 'transparent',
                        color: popularTab === 'international' ? '#0F172A' : '#64748B',
                        fontSize: '0.74rem',
                        fontWeight: popularTab === 'international' ? 600 : 500,
                        padding: '3px 8px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        boxShadow: popularTab === 'international' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
                      }}
                    >
                      🌐 International
                    </button>
                  </div>
                </div>

                <span style={{ fontSize: '0.74rem', color: '#94A3B8' }}>
                  Click any route to check instant live seats
                </span>
              </div>

              {/* Chips row */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                {(popularTab === 'domestic' ? popularDomesticRoutes : popularInternationalRoutes).map((route, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSelectPopularRoute(route.from, route.to, popularTab)}
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '9999px',
                      padding: '4px 12px',
                      fontSize: '0.78rem',
                      color: '#334155',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#0D2E37';
                      e.currentTarget.style.color = '#FFFFFF';
                      e.currentTarget.style.borderColor = '#0D2E37';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#F8FAFC';
                      e.currentTarget.style.color = '#334155';
                      e.currentTarget.style.borderColor = '#E2E8F0';
                    }}
                  >
                    {route.label}
                  </button>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* =========================================================================
          5. LIVE BOOKING MODAL & ENGINE ("make that flight booking inside")
         ========================================================================= */}
      {isResultsModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(8, 20, 38, 0.75)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            background: '#FFFFFF',
            borderRadius: '24px',
            maxWidth: '880px',
            width: '100%',
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 70px rgba(0, 0, 0, 0.25)',
            border: '1px solid #E2E8F0',
            animation: 'fadeIn 0.2s ease'
          }}>
            
            {/* Modal Header */}
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#F8FAFC',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: '#0284C7',
                    background: '#E0F2FE',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    textTransform: 'uppercase'
                  }}>
                    {activeMode.toUpperCase()} LIVE FEED
                  </span>
                  <span style={{ fontSize: '0.74rem', color: '#64748B' }}>
                    {formatDisplayDate(departureDate)} • {travellersCount} {travellersCount === 1 ? 'Traveller' : 'Travellers'} • {selectedClass}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.24rem', fontWeight: 800, color: '#0F172A', margin: '4px 0 0 0' }}>
                  {fromCode} ➔ {toCode}
                </h3>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  background: '#ECFDF5',
                  color: '#059669',
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  border: '1px solid rgba(16, 185, 129, 0.25)'
                }}>
                  {modalResults.length} Real-Time Options Found
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsResultsModalOpen(false);
                    setSelectedItemForBooking(null);
                    setBookingConfirmedDetails(null);
                  }}
                  style={{
                    background: '#EDF2F7',
                    border: 'none',
                    borderRadius: '50%',
                    width: '34px',
                    height: '34px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#64748B'
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body: Scrollable Results or Booking/Ticket Flow */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
              
              {/* IF TICKET IS CONFIRMED */}
              {bookingConfirmedDetails ? (
                <div style={{ textAlign: 'center', padding: '16px 0' }}>
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: '#DCFCE7',
                    color: '#16A34A',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '16px'
                  }}>
                    <Check size={36} />
                  </div>

                  <span style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    background: '#ECFDF5',
                    color: '#059669',
                    padding: '4px 12px',
                    borderRadius: '9999px'
                  }}>
                    BOOKING CONFIRMED & SEAT RESERVED
                  </span>

                  <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0F172A', margin: '10px 0 4px 0' }}>
                    {bookingConfirmedDetails.item.operator}
                  </h2>
                  <p style={{ fontSize: '0.86rem', color: '#64748B', margin: 0 }}>
                    Confirmed booking reference generated from live GDS reservation system.
                  </p>

                  {/* Digital Ticket Pass */}
                  <div style={{
                    background: '#F8FAFC',
                    border: '2px dashed #CBD5E1',
                    borderRadius: '18px',
                    padding: '20px',
                    margin: '20px 0',
                    textAlign: 'left'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #E2E8F0', paddingBottom: '12px', marginBottom: '12px' }}>
                      <div>
                        <span style={{ fontSize: '0.7rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>PNR / TICKET REF</span>
                        <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#0D2E37', letterSpacing: '0.04em' }}>
                          {bookingConfirmedDetails.pnr}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.7rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>CONFIRMED SEAT</span>
                        <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#059669' }}>
                          {bookingConfirmedDetails.seatNumber}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', fontSize: '0.84rem' }}>
                      <div>
                        <span style={{ color: '#64748B', fontSize: '0.74rem' }}>Passenger Name</span>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{bookingConfirmedDetails.passengerName}</div>
                      </div>
                      <div>
                        <span style={{ color: '#64748B', fontSize: '0.74rem' }}>Class & Carrier</span>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{bookingConfirmedDetails.item.classType} • {bookingConfirmedDetails.item.vehicleNumber}</div>
                      </div>
                      <div>
                        <span style={{ color: '#64748B', fontSize: '0.74rem' }}>Departure</span>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{bookingConfirmedDetails.item.departureTime} • {bookingConfirmedDetails.item.originCode}</div>
                      </div>
                      <div>
                        <span style={{ color: '#64748B', fontSize: '0.74rem' }}>Arrival</span>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{bookingConfirmedDetails.item.arrivalTime} • {bookingConfirmedDetails.item.destinationCode}</div>
                      </div>
                    </div>

                    <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', color: '#64748B' }}>Total Amount Paid (Taxes incl.)</span>
                      <span style={{ fontSize: '1.18rem', fontWeight: 800, color: '#0D2E37' }}>
                        ₹{bookingConfirmedDetails.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: '#F1F5F9',
                        border: '1px solid #CBD5E1',
                        padding: '10px 18px',
                        borderRadius: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        color: '#0F172A',
                        cursor: 'pointer'
                      }}
                    >
                      <Printer size={16} />
                      <span>Print Ticket</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBookingConfirmedDetails(null);
                        setSelectedItemForBooking(null);
                        setIsResultsModalOpen(false);
                      }}
                      style={{
                        background: '#0D2E37',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '10px 24px',
                        borderRadius: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Done & Return
                    </button>
                  </div>
                </div>
              ) : selectedItemForBooking ? (
                /* PASSENGER CHECKOUT FORM */
                <form onSubmit={handleConfirmReservation} style={{ padding: '8px 0' }}>
                  
                  <div style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '16px',
                    padding: '16px',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0F172A' }}>
                        {selectedItemForBooking.originCode} ➔ {selectedItemForBooking.destinationCode}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                        {selectedItemForBooking.operator} • {selectedItemForBooking.vehicleNumber} ({selectedItemForBooking.classType})
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.24rem', fontWeight: 800, color: '#0D2E37' }}>
                        ₹{((selectedItemForBooking.basePrice + selectedItemForBooking.taxes) * travellersCount).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>
                        Live Fare Locked
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                    <div>
                      <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                        Primary Passenger Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={passengerName}
                        onChange={(e) => setPassengerName(e.target.value)}
                        placeholder="e.g. Aarav Sharma (as on ID proof)"
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '10px',
                          border: '1px solid #CBD5E1',
                          fontSize: '0.94rem',
                          fontFamily: 'var(--font-ios)',
                          outline: 'none'
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Email for Ticket & PNR
                        </label>
                        <input
                          type="email"
                          required
                          value={passengerEmail}
                          onChange={(e) => setPassengerEmail(e.target.value)}
                          placeholder="yourname@gmail.com"
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: '1px solid #CBD5E1',
                            fontSize: '0.94rem',
                            fontFamily: 'var(--font-ios)',
                            outline: 'none'
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Mobile Number
                        </label>
                        <input
                          type="tel"
                          required
                          value={passengerPhone}
                          onChange={(e) => setPassengerPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: '1px solid #CBD5E1',
                            fontSize: '0.94rem',
                            fontFamily: 'var(--font-ios)',
                            outline: 'none'
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Fare breakdown */}
                  <div style={{
                    background: '#F1F5F9',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    marginBottom: '20px',
                    fontSize: '0.82rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#475569' }}>
                      <span>Base Fare x {travellersCount}</span>
                      <span>₹{(selectedItemForBooking.basePrice * travellersCount).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#475569' }}>
                      <span>Taxes & Airport/Railway Fees</span>
                      <span>₹{(selectedItemForBooking.taxes * travellersCount).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '0.94rem', color: '#0F172A', borderTop: '1px solid #CBD5E1', paddingTop: '8px' }}>
                      <span>Total Payable</span>
                      <span>₹{((selectedItemForBooking.basePrice + selectedItemForBooking.taxes) * travellersCount).toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedItemForBooking(null)}
                      style={{
                        flex: '0 0 120px',
                        background: '#F1F5F9',
                        color: '#475569',
                        border: '1px solid #CBD5E1',
                        borderRadius: '14px',
                        padding: '12px',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      style={{
                        flex: 1,
                        background: '#0D2E37',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '14px',
                        padding: '12px',
                        fontSize: '0.96rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: '0 8px 24px rgba(13, 46, 55, 0.25)'
                      }}
                    >
                      Confirm Reservation & Lock Seat
                    </button>
                  </div>
                </form>
              ) : (
                /* LIST OF AVAILABLE FLIGHTS / TRAINS / BUSES INSIDE MODAL */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {modalResults.length > 0 ? (
                    modalResults.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          background: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                          borderRadius: '16px',
                          padding: '18px 20px',
                          boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '16px',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#0D2E37';
                          e.currentTarget.style.boxShadow = '0 6px 18px rgba(0,0,0,0.06)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = '#E2E8F0';
                          e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.03)';
                        }}
                      >
                        {/* Operator / Airline Logo */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '170px' }}>
                          <div style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '10px',
                            background: item.logoBg,
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.94rem'
                          }}>
                            {item.logoText}
                          </div>
                          <div>
                            <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#0F172A' }}>
                              {item.operator}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                              {item.vehicleNumber} • {item.classType}
                            </div>
                            {item.badge && (
                              <span style={{
                                fontSize: '0.68rem',
                                color: '#D97706',
                                background: '#FEF3C7',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                fontWeight: 600,
                                display: 'inline-block',
                                marginTop: '2px'
                              }}>
                                {item.badge}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Timings & Duration */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', textAlign: 'center' }}>
                          <div>
                            <div style={{ fontSize: '1.14rem', fontWeight: 800, color: '#0F172A' }}>
                              {item.departureTime}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                              {item.originCode}
                            </div>
                          </div>

                          <div style={{ minWidth: '80px' }}>
                            <span style={{ fontSize: '0.72rem', color: '#64748B' }}>{item.duration}</span>
                            <div style={{ height: '2px', background: '#E2E8F0', position: 'relative', margin: '4px 0' }}>
                              <div style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                background: '#0284C7',
                                position: 'absolute',
                                left: '50%',
                                top: '-2px',
                                transform: 'translateX(-50%)'
                              }} />
                            </div>
                            <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: 600 }}>{item.stops}</span>
                          </div>

                          <div>
                            <div style={{ fontSize: '1.14rem', fontWeight: 800, color: '#0F172A' }}>
                              {item.arrivalTime}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                              {item.destinationCode}
                            </div>
                          </div>
                        </div>

                        {/* Live Seat Status */}
                        <div style={{ textAlign: 'center', minWidth: '120px' }}>
                          <span style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: item.availabilityStatus === 'Fast Filling' ? '#FEE2E2' : '#DCFCE7',
                            color: item.availabilityStatus === 'Fast Filling' ? '#DC2626' : '#15803D'
                          }}>
                            {item.availableSeats} Seats Left
                          </span>
                          <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '4px' }}>
                            {item.refundable ? 'Fully Refundable' : 'Standard'}
                          </div>
                        </div>

                        {/* Fare & Book CTA */}
                        <div style={{ textAlign: 'right', minWidth: '130px' }}>
                          <div style={{ fontSize: '1.24rem', fontWeight: 800, color: '#0D2E37' }}>
                            ₹{item.basePrice.toLocaleString('en-IN')}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748B', marginBottom: '6px' }}>
                            + ₹{item.taxes} taxes
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenBooking(item)}
                            style={{
                              background: '#0D2E37',
                              color: '#FFFFFF',
                              border: 'none',
                              padding: '7px 16px',
                              borderRadius: '8px',
                              fontSize: '0.84rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = '#164E63'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = '#0D2E37'; }}
                          >
                            <span>Book Now</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748B' }}>
                      <p style={{ fontSize: '0.94rem', margin: 0 }}>No direct carriers found for this specific date.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setFromCode('DEL - New Delhi');
                          setToCode('BOM - Mumbai');
                        }}
                        style={{
                          marginTop: '10px',
                          background: '#0D2E37',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: '8px',
                          fontSize: '0.82rem',
                          cursor: 'pointer'
                        }}
                      >
                        Reset to Popular Hubs
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* Modal Footer: Trust badge & Concierge help */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid #E2E8F0',
              background: '#F8FAFC',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
              color: '#64748B',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ShieldCheck size={14} style={{ color: '#059669' }} />
                  <span>100% Verified GDS & IRCTC Booking</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CheckCircle2 size={14} style={{ color: '#0284C7' }} />
                  <span>Instant PNR Generation</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={14} style={{ color: '#EA580C' }} />
                  <span>Free Flight Status SMS</span>
                </span>
              </div>

              {onOpenLeadModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsResultsModalOpen(false);
                    onOpenLeadModal();
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#0284C7',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.78rem'
                  }}
                >
                  <HelpCircle size={13} />
                  <span>Need Group Fares / Charter Assist?</span>
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </section>
  );
};
