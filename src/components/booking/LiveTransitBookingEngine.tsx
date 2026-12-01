import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plane, Train, Bus, Calendar, ArrowLeftRight,
  ShieldCheck, CheckCircle2, X, Search,
  Check, ArrowRight, Printer, ChevronRight, HelpCircle
} from 'lucide-react';
import { searchAirports, AirportLocation } from '../../data/airportsData';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';
import { submitLead } from '../../services/leads';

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
  availabilityStatus: 'Available' | 'Fast Filling';
  basePrice: number;
  taxes: number;
  badge?: string;
  classType: string;
  amenities: string[];
  refundable: boolean;
}

export interface TransitStation {
  code: string;
  city: string;
  name: string;
  sub: string;
  aliases: string[];
}

const TRAIN_STATIONS: TransitStation[] = [
  { code: 'UBL', city: 'Hubli', name: 'SSS Hubballi Junction', sub: 'Karnataka Central Hub', aliases: ['hubli', 'hubballi', 'ubl', 'dharwad'] },
  { code: 'SBC', city: 'Bengaluru', name: 'KSR Bengaluru City', sub: 'Bangalore Central', aliases: ['bangalore', 'banglore', 'bengaluru', 'sbc', 'ban'] },
  { code: 'PUNE', city: 'Pune', name: 'Pune Junction', sub: 'Maharashtra Division', aliases: ['pune', 'pun', 'poona', 'maharashtra'] },
  { code: 'NDLS', city: 'New Delhi', name: 'New Delhi Railway Station', sub: 'Northern Railway', aliases: ['delhi', 'new delhi', 'ndls', 'del'] },
  { code: 'CSMT', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj Terminus', sub: 'Central Railway', aliases: ['mumbai', 'bombay', 'csmt', 'bom'] },
  { code: 'BSB', city: 'Varanasi', name: 'Varanasi Junction (Cantt)', sub: 'Uttar Pradesh', aliases: ['varanasi', 'kashi', 'banaras', 'bsb', 'vns'] },
  { code: 'HWH', city: 'Kolkata', name: 'Howrah Junction', sub: 'Eastern Railway', aliases: ['kolkata', 'howrah', 'hwh', 'calcutta'] },
  { code: 'MAS', city: 'Chennai', name: 'MGR Chennai Central', sub: 'Southern Railway', aliases: ['chennai', 'madras', 'mas', 'maa'] },
  { code: 'SVDK', city: 'Katra', name: 'Shri Mata Vaishno Devi Katra', sub: 'Northern Railway', aliases: ['katra', 'vaishno devi', 'svdk', 'jammu'] },
  { code: 'ADI', city: 'Ahmedabad', name: 'Ahmedabad Junction (Kalupur)', sub: 'Western Railway', aliases: ['ahmedabad', 'adi', 'gujarat'] },
  { code: 'JP', city: 'Jaipur', name: 'Jaipur Junction', sub: 'North Western Railway', aliases: ['jaipur', 'jp', 'rajasthan'] },
  { code: 'MAQ', city: 'Mangalore', name: 'Mangaluru Central', sub: 'Southern Railway', aliases: ['mangalore', 'mangaluru', 'maq'] },
  { code: 'MYS', city: 'Mysore', name: 'Mysuru Junction', sub: 'South Western Railway', aliases: ['mysore', 'mysuru', 'mys'] },
  { code: 'BGM', city: 'Belgaum', name: 'Belagavi Railway Station', sub: 'South Western Railway', aliases: ['belgaum', 'belagavi', 'bgm'] }
];

const BUS_STOPS: TransitStation[] = [
  { code: 'HBX', city: 'Hubli', name: 'Hubli Old Bus Stand', sub: 'NWKRTC & Private Stand', aliases: ['hubli', 'hubballi', 'hbx'] },
  { code: 'BLR', city: 'Bengaluru', name: 'Majestic / Madiwala Stand', sub: 'KSRTC Central', aliases: ['bangalore', 'banglore', 'bengaluru', 'blr', 'ban'] },
  { code: 'PUN', city: 'Pune', name: 'Swargate / Wakad', sub: 'Pune Highway Stand', aliases: ['pune', 'poona', 'pun'] },
  { code: 'BOM', city: 'Mumbai', name: 'Borivali / Dadar', sub: 'Western Express Stand', aliases: ['mumbai', 'bombay', 'bom'] },
  { code: 'DEL', city: 'New Delhi', name: 'Kashmere Gate ISBT', sub: 'Inter State Bus Terminal', aliases: ['delhi', 'new delhi', 'del', 'isbt'] },
  { code: 'DEL-M', city: 'New Delhi', name: 'Majnu Ka Tila', sub: 'Himachal Volvo Boarding', aliases: ['delhi', 'majnu ka tila', 'manali volvo'] },
  { code: 'GOA', city: 'Goa', name: 'Panjim / Mapusa Stand', sub: 'Kadamba Bus Terminal', aliases: ['goa', 'panjim', 'mapusa'] },
  { code: 'MAN', city: 'Manali', name: 'Manali Private Volvo Stand', sub: 'Mall Road Stand', aliases: ['manali', 'kullu', 'himachal'] },
  { code: 'SHI', city: 'Shimla', name: 'Shimla ISBT (Tutikandi)', sub: 'New Bus Stand', aliases: ['shimla', 'himachal'] },
  { code: 'RSH', city: 'Rishikesh', name: 'Natraj Chowk / Tapovan', sub: 'Uttarakhand Stand', aliases: ['rishikesh', 'haridwar', 'uttarakhand'] }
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

  // Search values matching Screenshot 2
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

  // Dropdown States
  const [isFromDropdownOpen, setIsFromDropdownOpen] = useState(false);
  const [isToDropdownOpen, setIsToDropdownOpen] = useState(false);
  const [isDepartureDropdownOpen, setIsDepartureDropdownOpen] = useState(false);
  const [isReturnDropdownOpen, setIsReturnDropdownOpen] = useState(false);
  const [isTravellerDropdownOpen, setIsTravellerDropdownOpen] = useState(false);

  // Search queries for dropdowns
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

  const { tenant, client, openSignIn } = useSite();

  // Passenger form inputs
  const [passengerName, setPassengerName] = useState(() => (client ? clientDisplayName(client) : ''));
  const [passengerEmail, setPassengerEmail] = useState(() => String(client?.email || ''));
  const [passengerPhone, setPassengerPhone] = useState(() => String(client?.mobile || ''));

  useEffect(() => {
    if (!client) return;
    setPassengerName((prev) => prev || clientDisplayName(client));
    setPassengerEmail((prev) => prev || String(client.email || ''));
    setPassengerPhone((prev) => prev || String(client.mobile || ''));
  }, [client?.id]);

  // Popular routes tab toggle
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

  // Format date helper: "Tue, 27 Oct"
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

  // Swap From / To
  const handleSwap = () => {
    const temp = fromCode;
    setFromCode(toCode);
    setToCode(temp);
  };

  // Filtered Airports/Stations for From
  const filteredFromAirports = useMemo(() => {
    if (activeMode === 'flight') {
      return searchAirports(fromSearchQuery);
    }
    if (activeMode === 'train') {
      if (!fromSearchQuery.trim()) return TRAIN_STATIONS;
      const q = fromSearchQuery.toLowerCase();
      return TRAIN_STATIONS.filter(s => s.city.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.aliases.some(a => a.includes(q)));
    }
    // bus
    if (!fromSearchQuery.trim()) return BUS_STOPS;
    const q = fromSearchQuery.toLowerCase();
    return BUS_STOPS.filter(s => s.city.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.aliases.some(a => a.includes(q)));
  }, [activeMode, fromSearchQuery]);

  // Filtered Airports/Stations for To
  const filteredToAirports = useMemo(() => {
    if (activeMode === 'flight') {
      return searchAirports(toSearchQuery);
    }
    if (activeMode === 'train') {
      if (!toSearchQuery.trim()) return TRAIN_STATIONS;
      const q = toSearchQuery.toLowerCase();
      return TRAIN_STATIONS.filter(s => s.city.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.aliases.some(a => a.includes(q)));
    }
    // bus
    if (!toSearchQuery.trim()) return BUS_STOPS;
    const q = toSearchQuery.toLowerCase();
    return BUS_STOPS.filter(s => s.city.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.aliases.some(a => a.includes(q)));
  }, [activeMode, toSearchQuery]);

  // Popular routes list
  const popularDomesticRoutes = useMemo(() => [
    { from: 'HBX - Hubli', to: 'BOM - Mumbai', label: 'HBX ⇄ BOM (Hubli - Mumbai)' },
    { from: 'DEL - New Delhi', to: 'BOM - Mumbai', label: 'DEL ⇄ BOM' },
    { from: 'DEL - New Delhi', to: 'GOX - Goa (Mopa)', label: 'DEL ⇄ Goa' },
    { from: 'BOM - Mumbai', to: 'BLR - Bengaluru (Bangalore)', label: 'BOM ⇄ BLR' },
    { from: 'DEL - New Delhi', to: 'SXR - Srinagar', label: 'DEL ⇄ Kashmir' },
    { from: 'BLR - Bengaluru (Bangalore)', to: 'DEL - New Delhi', label: 'BLR ⇄ DEL' },
    { from: 'BOM - Mumbai', to: 'CCU - Kolkata', label: 'BOM ⇄ CCU' },
    { from: 'HBX - Hubli', to: 'BLR - Bengaluru (Bangalore)', label: 'HBX ⇄ BLR' },
    { from: 'PNQ - Pune', to: 'DEL - New Delhi', label: 'PNQ ⇄ DEL' },
    { from: 'BLR - Bengaluru (Bangalore)', to: 'GOX - Goa (Mopa)', label: 'BLR ⇄ Goa' }
  ], []);

  const popularInternationalRoutes = useMemo(() => [
    { from: 'DEL - New Delhi', to: 'DXB - Dubai', label: 'Delhi ⇄ Dubai' },
    { from: 'BOM - Mumbai', to: 'LHR - London', label: 'Mumbai ⇄ London' },
    { from: 'DEL - New Delhi', to: 'SIN - Singapore', label: 'Delhi ⇄ Singapore' },
    { from: 'DEL - New Delhi', to: 'BKK - Bangkok (Thailand)', label: 'Delhi ⇄ Thailand (Bangkok)' },
    { from: 'DEL - New Delhi', to: 'CDG - Paris', label: 'Delhi ⇄ Paris' },
    { from: 'DEL - New Delhi', to: 'DPS - Bali (Denpasar)', label: 'Delhi ⇄ Bali' },
    { from: 'BOM - Mumbai', to: 'JFK - New York (JFK)', label: 'Mumbai ⇄ New York' },
    { from: 'DEL - New Delhi', to: 'KUL - Kuala Lumpur', label: 'Delhi ⇄ Malaysia' },
    { from: 'BLR - Bengaluru (Bangalore)', to: 'BKK - Bangkok (Thailand)', label: 'Bangalore ⇄ Thailand' },
    { from: 'BOM - Mumbai', to: 'DXB - Dubai', label: 'Mumbai ⇄ Dubai' }
  ], []);

  // Handle Airport Selection
  const handleSelectAirport = (airport: AirportLocation, isFrom: boolean) => {
    const formatted = `${airport.code} - ${airport.city}`;
    if (isFrom) {
      setFromCode(formatted);
      setIsFromDropdownOpen(false);
      setFromSearchQuery('');
    } else {
      setToCode(formatted);
      setIsToDropdownOpen(false);
      setToSearchQuery('');
    }

    if (airport.country !== 'India') {
      setActiveScope('international');
    }
  };

  // Handle Station Selection (Train/Bus)
  const handleSelectStation = (station: TransitStation, isFrom: boolean) => {
    const formatted = `${station.code} - ${station.city}`;
    if (isFrom) {
      setFromCode(formatted);
      setIsFromDropdownOpen(false);
      setFromSearchQuery('');
    } else {
      setToCode(formatted);
      setIsToDropdownOpen(false);
      setToSearchQuery('');
    }
  };

  // Click on a popular route chip
  const handleSelectPopularRoute = (from: string, to: string, scope: TransitScope) => {
    setActiveMode('flight');
    setActiveScope(scope);
    setFromCode(from);
    setToCode(to);
    setIsResultsModalOpen(true);
  };

  // Generate realistic flight/transit options dynamically for any selected city pair
  const generatedResults: TransitItem[] = useMemo(() => {
    const fromCity = fromCode.split(' - ')[1] || fromCode;
    const toCity = toCode.split(' - ')[1] || toCode;
    const fromIata = fromCode.split(' - ')[0] || 'DEP';
    const toIata = toCode.split(' - ')[0] || 'ARR';

    if (activeMode === 'flight') {
      const isIntl = activeScope === 'international' || toCity.includes('Thailand') || toCity.includes('Dubai') || toCity.includes('London') || toCity.includes('Paris') || toCity.includes('Singapore') || toCity.includes('Bali') || toCity.includes('New York');

      if (isIntl) {
        return [
          {
            id: 'gen-fl-1',
            mode: 'flight',
            scope: 'international',
            operator: toCity.includes('Thailand') ? 'Thai Airways' : toCity.includes('Dubai') ? 'Emirates' : toCity.includes('Singapore') ? 'Singapore Airlines' : 'Air India International',
            operatorCode: toCity.includes('Thailand') ? 'TG' : toCity.includes('Dubai') ? 'EK' : 'AI',
            vehicleNumber: toCity.includes('Thailand') ? 'TG-316' : toCity.includes('Dubai') ? 'EK-513' : 'AI-102',
            logoText: toCity.includes('Thailand') ? 'TG' : toCity.includes('Dubai') ? 'EK' : 'AI',
            logoBg: toCity.includes('Thailand') ? '#454073' : toCity.includes('Dubai') ? '#D71921' : '#D91C24',
            origin: fromCity,
            originCode: fromIata,
            destination: toCity,
            destinationCode: toIata,
            departureTime: '06:15',
            arrivalTime: '11:45',
            duration: '4h 30m',
            stops: 'Non-stop Direct',
            availableSeats: 5,
            totalSeats: 298,
            availabilityStatus: 'Fast Filling',
            basePrice: 16800,
            taxes: 2450,
            badge: 'Fastest Direct Departure',
            classType: selectedClass || 'Economy Saver',
            amenities: ['30kg Baggage', 'Complimentary Meal', 'In-flight TV & Wi-Fi'],
            refundable: true
          },
          {
            id: 'gen-fl-2',
            mode: 'flight',
            scope: 'international',
            operator: 'IndiGo International',
            operatorCode: '6E',
            vehicleNumber: '6E-1082',
            logoText: '6E',
            logoBg: '#3B3762',
            origin: fromCity,
            originCode: fromIata,
            destination: toCity,
            destinationCode: toIata,
            departureTime: '10:30',
            arrivalTime: '16:15',
            duration: '4h 45m',
            stops: 'Non-stop Direct',
            availableSeats: 12,
            totalSeats: 186,
            availabilityStatus: 'Available',
            basePrice: 14200,
            taxes: 2100,
            badge: 'Best Value Fare',
            classType: selectedClass || 'Economy Flex',
            amenities: ['20kg Checked Bag', '7kg Cabin', 'USB Charging Port'],
            refundable: true
          },
          {
            id: 'gen-fl-3',
            mode: 'flight',
            scope: 'international',
            operator: 'Singapore Airlines / Partner',
            operatorCode: 'SQ',
            vehicleNumber: 'SQ-403',
            logoText: 'SQ',
            logoBg: '#1E1B2F',
            origin: fromCity,
            originCode: fromIata,
            destination: toCity,
            destinationCode: toIata,
            departureTime: '19:20',
            arrivalTime: '01:50',
            duration: '5h 30m',
            stops: 'Non-stop Direct',
            availableSeats: 7,
            totalSeats: 300,
            availabilityStatus: 'Fast Filling',
            basePrice: 21900,
            taxes: 2850,
            badge: '5-Star Full Service Airline',
            classType: selectedClass || 'Premium Economy',
            amenities: ['2x 23kg Luggage', 'Gourmet Dining', 'Complimentary Drinks'],
            refundable: true
          }
        ];
      }

      // Domestic flights
      return [
        {
          id: 'dom-fl-1',
          mode: 'flight',
          scope: 'domestic',
          operator: fromIata === 'HBX' ? 'Star Air & IndiGo' : 'IndiGo Airlines',
          operatorCode: '6E',
          vehicleNumber: fromIata === 'HBX' ? 'S5-114' : '6E-2051',
          logoText: fromIata === 'HBX' ? 'S5' : '6E',
          logoBg: fromIata === 'HBX' ? '#413C6C' : '#3B3762',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '06:30',
          arrivalTime: '08:45',
          duration: '1h 45m',
          stops: 'Non-stop',
          availableSeats: 4,
          totalSeats: 180,
          availabilityStatus: 'Fast Filling',
          basePrice: 4290,
          taxes: 520,
          badge: 'Early Morning Express',
          classType: selectedClass || 'Economy Saver',
          amenities: ['15kg Check-in', '7kg Cabin', 'On-time Guarantee'],
          refundable: true
        },
        {
          id: 'dom-fl-2',
          mode: 'flight',
          scope: 'domestic',
          operator: 'Air India',
          operatorCode: 'AI',
          vehicleNumber: 'AI-805',
          logoText: 'AI',
          logoBg: '#D91C24',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '11:15',
          arrivalTime: '13:30',
          duration: '2h 15m',
          stops: 'Non-stop',
          availableSeats: 14,
          totalSeats: 180,
          availabilityStatus: 'Available',
          basePrice: 4890,
          taxes: 580,
          badge: 'Complimentary Hot Meal',
          classType: selectedClass || 'Economy Flex',
          amenities: ['Free Hot Meal', '25kg Check-in', '7kg Cabin'],
          refundable: true
        },
        {
          id: 'dom-fl-3',
          mode: 'flight',
          scope: 'domestic',
          operator: 'Vistara',
          operatorCode: 'UK',
          vehicleNumber: 'UK-995',
          logoText: 'UK',
          logoBg: '#2C2946',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '16:40',
          arrivalTime: '19:00',
          duration: '2h 20m',
          stops: 'Non-stop',
          availableSeats: 6,
          totalSeats: 164,
          availabilityStatus: 'Fast Filling',
          basePrice: 5350,
          taxes: 620,
          badge: 'Premium Comfort Cabin',
          classType: selectedClass || 'Premium Economy',
          amenities: ['Starbucks Coffee', 'Gourmet Dining', '20kg Baggage'],
          refundable: true
        }
      ];
    } else if (activeMode === 'train') {
      return [
        {
          id: 'tr-1',
          mode: 'train',
          scope: 'domestic',
          operator: 'Indian Railways (IRCTC)',
          operatorCode: 'IRCTC',
          vehicleNumber: '22436 Vande Bharat Express',
          logoText: 'VB',
          logoBg: '#3D3965',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '06:00',
          arrivalTime: '14:00',
          duration: '8h 00m',
          stops: 'Direct Semi-High Speed',
          availableSeats: 32,
          totalSeats: 1128,
          availabilityStatus: 'Available',
          basePrice: 1750,
          taxes: 120,
          badge: '160 km/h Superfast AC',
          classType: selectedClass || 'AC Chair Car (CC)',
          amenities: ['Breakfast & Lunch Included', 'Rotating Seats', 'Large Windows'],
          refundable: true
        },
        {
          id: 'tr-2',
          mode: 'train',
          scope: 'domestic',
          operator: 'Indian Railways (IRCTC)',
          operatorCode: 'IRCTC',
          vehicleNumber: '12952 Rajdhani Superfast',
          logoText: 'RAJ',
          logoBg: '#991B1B',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '16:55',
          arrivalTime: '08:35',
          duration: '15h 40m',
          stops: 'Overnight Express',
          availableSeats: 7,
          totalSeats: 820,
          availabilityStatus: 'Fast Filling',
          basePrice: 2890,
          taxes: 180,
          badge: 'Premium Overnight Sleeper',
          classType: selectedClass || 'AC 2-Tier (2A)',
          amenities: ['Fresh Bedding Linen', 'Dinner & Soup', 'Curtains for Privacy'],
          refundable: true
        }
      ];
    } else {
      // bus
      return [
        {
          id: 'bs-1',
          mode: 'bus',
          scope: 'domestic',
          operator: 'IntrCity / VRL Luxury Volvo',
          operatorCode: 'VRL',
          vehicleNumber: 'KA-25-AA-5566',
          logoText: 'VRL',
          logoBg: '#047857',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '20:30',
          arrivalTime: '06:45',
          duration: '10h 15m',
          stops: '1 Dinner Break',
          availableSeats: 6,
          totalSeats: 32,
          availabilityStatus: 'Fast Filling',
          basePrice: 1250,
          taxes: 80,
          badge: 'Multi-Axle Volvo 9600 Luxury Sleeper',
          classType: selectedClass || 'AC Sleeper Pod',
          amenities: ['Private Single Pod', 'Android TV', 'Sanitised Blanket', 'Live Bus GPS'],
          refundable: true
        },
        {
          id: 'bs-2',
          mode: 'bus',
          scope: 'domestic',
          operator: 'Zingbus Electric Coach',
          operatorCode: 'ZING',
          vehicleNumber: 'DL-01-EQ-4421',
          logoText: 'ZB',
          logoBg: '#5D5699',
          origin: fromCity,
          originCode: fromIata,
          destination: toCity,
          destinationCode: toIata,
          departureTime: '22:00',
          arrivalTime: '07:15',
          duration: '9h 15m',
          stops: 'Direct Express',
          availableSeats: 14,
          totalSeats: 40,
          availabilityStatus: 'Available',
          basePrice: 950,
          taxes: 65,
          badge: 'Silent AC Semi-Sleeper',
          classType: selectedClass || 'Semi-Sleeper AC',
          amenities: ['220V Charging', 'Bottle of Water', 'Verified Crew'],
          refundable: true
        }
      ];
    }
  }, [activeMode, activeScope, fromCode, toCode, selectedClass]);

  // Open booking screen
  const handleOpenBooking = (item: TransitItem) => {
    if (!client) {
      openSignIn(() => setSelectedItemForBooking(item));
      return;
    }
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
    const modeLabel = selectedItemForBooking.mode === 'train' ? 'Railway' : selectedItemForBooking.mode === 'bus' ? 'Bus' : 'Flight';
    const finalName = passengerName.trim() || (client ? clientDisplayName(client) : 'Website Traveller');
    const finalPhone = passengerPhone.trim() || String(client?.mobile || '');
    const finalEmail = passengerEmail.trim() || String(client?.email || '');

    if (finalPhone) {
      submitLead(
        {
          source: 'transit',
          name: finalName,
          mobile: finalPhone,
          email: finalEmail || undefined,
          fromDestination: selectedItemForBooking.origin || fromCode,
          destination: selectedItemForBooking.destination || toCode,
          packageTitle: `${modeLabel}: ${selectedItemForBooking.operator} (${selectedItemForBooking.vehicleNumber}) — ${selectedItemForBooking.origin || fromCode} to ${selectedItemForBooking.destination || toCode}`,
          travelDate: departureDate,
          adults: travellersCount,
          estimatedAmount: total,
          notes: `${modeLabel} Booking (${randomPnr}) — ${selectedItemForBooking.operator} ${selectedItemForBooking.vehicleNumber} | ${selectedItemForBooking.departureTime} → ${selectedItemForBooking.arrivalTime} | Seat: ${randomSeat}`
        },
        tenant.subdomain
      ).catch(() => undefined);
    }

    setBookingConfirmedDetails({
      pnr: randomPnr,
      item: selectedItemForBooking,
      passengerName: finalName,
      seatNumber: randomSeat,
      totalAmount: total
    });
  };

  return (
    <section
      id="live-transit-engine"
      style={{
        position: 'relative',
        zIndex: 50,
        paddingTop: '32px',
        paddingBottom: '24px',
        fontFamily: 'var(--font-ios)',
        overflow: 'visible'
      }}
    >
      <div className="container" style={{ maxWidth: '1240px', padding: '0 20px', position: 'relative', overflow: 'visible' }}>

        {/* Main Clean Floating Surface */}
        <div style={{
          background: '#FFFFFF',
          borderRadius: '24px',
          boxShadow: '0 16px 48px rgba(0, 0, 0, 0.06), 0 2px 10px rgba(0, 0, 0, 0.02)',
          border: '1px solid rgba(228, 226, 240, 0.9)',
          overflow: 'visible',
          position: 'relative',
          zIndex: 30,
          transition: 'all 0.3s ease'
        }}>

          {/* 1. MODE TABS & SCOPE (Directly at top without any "Real Time Booking" technical text) */}
          <div className="tbe-top" style={{
            padding: '18px 24px 14px 24px',
            borderBottom: '1px solid #F2F1F9',
            borderTopLeftRadius: '24px',
            borderTopRightRadius: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px'
          }}>

            {/* Mode Tabs: Flights, Trains, Buses */}
            <div className="tbe-modes" style={{
              display: 'flex',
              alignItems: 'center',
              background: '#F2F1F9',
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
                  color: activeMode === 'flight' ? '#27243B' : '#6F6C83',
                  fontWeight: activeMode === 'flight' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'flight' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Plane size={16} style={{ color: activeMode === 'flight' ? '#4E4881' : '#6F6C83' }} />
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
                  color: activeMode === 'train' ? '#27243B' : '#6F6C83',
                  fontWeight: activeMode === 'train' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'train' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Train size={16} style={{ color: activeMode === 'train' ? '#5D5699' : '#6F6C83' }} />
                <span>Trains</span>
                <span style={{
                  fontSize: '0.66rem',
                  background: '#E4E2F2',
                  color: '#504A84',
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
                  color: activeMode === 'bus' ? '#27243B' : '#6F6C83',
                  fontWeight: activeMode === 'bus' ? 600 : 500,
                  fontSize: '0.92rem',
                  boxShadow: activeMode === 'bus' ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <Bus size={16} style={{ color: activeMode === 'bus' ? '#16A34A' : '#6F6C83' }} />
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
            <div className="tbe-scope" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                background: '#F9F8FC',
                border: '1px solid #E4E2F0',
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
                    background: activeScope === 'domestic' ? '#28253D' : 'transparent',
                    color: activeScope === 'domestic' ? '#FFFFFF' : '#514E62',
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
                    background: activeScope === 'international' ? '#28253D' : 'transparent',
                    color: activeScope === 'international' ? '#FFFFFF' : '#514E62',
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
              <div className="tbe-trip" style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setTripType('oneway')}
                  style={{
                    background: tripType === 'oneway' ? '#F2F1F9' : 'transparent',
                    border: tripType === 'oneway' ? '1px solid #D1CFDD' : '1px solid transparent',
                    color: tripType === 'oneway' ? '#27243B' : '#6F6C83',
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
                    background: tripType === 'roundtrip' ? '#F2F1F9' : 'transparent',
                    border: tripType === 'roundtrip' ? '1px solid #D1CFDD' : '1px solid transparent',
                    color: tripType === 'roundtrip' ? '#27243B' : '#6F6C83',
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

          {/* 2. UNIFIED CONTINUOUS SEARCH BAR (Screenshot 2 Match) */}
          <div style={{ padding: '20px 24px', position: 'relative', zIndex: 40, overflow: 'visible' }}>

            <div className="tbe-search" style={{
              display: 'flex',
              alignItems: 'stretch',
              background: '#F9F8FC',
              border: '1px solid #E4E2F0',
              borderRadius: '16px',
              boxShadow: '0 4px 18px rgba(0, 0, 0, 0.04)',
              position: 'relative',
              flexWrap: 'wrap',
              overflow: 'visible'
            }}>

              {/* Segment 1: From */}
              <div className="tbe-seg"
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
                  borderRight: '1px solid #E4E2F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isFromDropdownOpen ? '#FFFFFF' : 'transparent',
                  borderTopLeftRadius: '15px',
                  borderBottomLeftRadius: '15px',
                  zIndex: isFromDropdownOpen ? 120 : 1,
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 500, marginBottom: '3px' }}>
                  From
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#27243B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {fromCode}
                </span>

                {/* Dropdown for From with Universal City & Airport Search */}
                {isFromDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      left: 0,
                      width: '420px',
                      maxWidth: 'min(420px, calc(100vw - 48px))',
                      background: '#FFFFFF',
                      borderRadius: '18px',
                      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.08)',
                      border: '1px solid #D1CFDD',
                      zIndex: 1500,
                      padding: '14px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ position: 'relative', marginBottom: '10px' }}>
                      <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: '#9E9BB1' }} />
                      <input
                        type="text"
                        autoFocus
                        value={fromSearchQuery}
                        onChange={(e) => setFromSearchQuery(e.target.value)}
                        placeholder="Search city, airport or country (e.g. Bangalore, Pune, Thailand)..."
                        style={{
                          width: '100%',
                          padding: '9px 34px 9px 36px',
                          border: '1.5px solid #D1CFDD',
                          borderRadius: '10px',
                          fontSize: '0.86rem',
                          outline: 'none',
                          fontFamily: 'var(--font-ios)'
                        }}
                      />
                      {fromSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setFromSearchQuery('')}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '10px',
                            background: 'none',
                            border: 'none',
                            color: '#9E9BB1',
                            cursor: 'pointer',
                            padding: '2px'
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                      {activeMode === 'flight' ? (
                        (filteredFromAirports as AirportLocation[]).length > 0 ? (
                          (filteredFromAirports as AirportLocation[]).map((airport) => (
                            <div
                              key={airport.code}
                              onClick={() => handleSelectAirport(airport, true)}
                              style={{
                                padding: '9px 12px',
                                borderRadius: '10px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                transition: 'background 0.15s ease',
                                marginBottom: '2px'
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#F2F1F9'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                            >
                              <div style={{ maxWidth: '280px' }}>
                                <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#27243B' }}>
                                  {airport.city}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#6F6C83', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {airport.airportName} • {airport.country}
                                </div>
                              </div>
                              <span style={{
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                color: '#4E4881',
                                background: '#EAE9F5',
                                padding: '3px 8px',
                                borderRadius: '6px'
                              }}>
                                {airport.code}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div style={{ padding: '20px', textAlign: 'center', color: '#6F6C83', fontSize: '0.84rem' }}>
                            No airports found for "{fromSearchQuery}". Try typing city or country name.
                          </div>
                        )
                      ) : (
                        (filteredFromAirports as TransitStation[]).map((st) => (
                          <div
                            key={st.code}
                            onClick={() => handleSelectStation(st, true)}
                            style={{
                              padding: '9px 12px',
                              borderRadius: '10px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              transition: 'background 0.15s ease'
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = '#F2F1F9'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                          >
                            <div>
                              <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#27243B' }}>
                                {st.city} - {st.name}
                              </div>
                              <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>{st.sub}</div>
                            </div>
                            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#4E4881', background: '#EAE9F5', padding: '3px 8px', borderRadius: '6px' }}>
                              {st.code}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Floating Circular Swap Button ⇄ on the divider */}
              <div className="tbe-swap" style={{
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
                    border: '1px solid #D1CFDD',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#27243B',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.1) rotate(180deg)';
                    e.currentTarget.style.borderColor = '#28253D';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1) rotate(0deg)';
                    e.currentTarget.style.borderColor = '#D1CFDD';
                  }}
                >
                  <ArrowLeftRight size={14} />
                </button>
              </div>

              {/* Segment 2: To */}
              <div className="tbe-seg"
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
                  borderRight: '1px solid #E4E2F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isToDropdownOpen ? '#FFFFFF' : 'transparent',
                  zIndex: isToDropdownOpen ? 120 : 1,
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 500, marginBottom: '3px' }}>
                  To
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#27243B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {toCode}
                </span>

                {/* Dropdown for To with Universal City & Airport Search */}
                {isToDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      left: 0,
                      width: '420px',
                      maxWidth: 'min(420px, calc(100vw - 48px))',
                      background: '#FFFFFF',
                      borderRadius: '18px',
                      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.08)',
                      border: '1px solid #D1CFDD',
                      zIndex: 1500,
                      padding: '14px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ position: 'relative', marginBottom: '10px' }}>
                      <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: '#9E9BB1' }} />
                      <input
                        type="text"
                        autoFocus
                        value={toSearchQuery}
                        onChange={(e) => setToSearchQuery(e.target.value)}
                        placeholder="Search destination city, country (e.g. Thailand, London, Dubai)..."
                        style={{
                          width: '100%',
                          padding: '9px 34px 9px 36px',
                          border: '1.5px solid #D1CFDD',
                          borderRadius: '10px',
                          fontSize: '0.86rem',
                          outline: 'none',
                          fontFamily: 'var(--font-ios)'
                        }}
                      />
                      {toSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setToSearchQuery('')}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '10px',
                            background: 'none',
                            border: 'none',
                            color: '#9E9BB1',
                            cursor: 'pointer',
                            padding: '2px'
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                      {activeMode === 'flight' ? (
                        (filteredToAirports as AirportLocation[]).length > 0 ? (
                          (filteredToAirports as AirportLocation[]).map((airport) => (
                            <div
                              key={airport.code}
                              onClick={() => handleSelectAirport(airport, false)}
                              style={{
                                padding: '9px 12px',
                                borderRadius: '10px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                transition: 'background 0.15s ease',
                                marginBottom: '2px'
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#F2F1F9'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                            >
                              <div style={{ maxWidth: '280px' }}>
                                <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#27243B' }}>
                                  {airport.city}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#6F6C83', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {airport.airportName} • {airport.country}
                                </div>
                              </div>
                              <span style={{
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                color: '#059669',
                                background: '#D1FAE5',
                                padding: '3px 8px',
                                borderRadius: '6px'
                              }}>
                                {airport.code}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div style={{ padding: '20px', textAlign: 'center', color: '#6F6C83', fontSize: '0.84rem' }}>
                            No destinations found for "{toSearchQuery}". Try another city.
                          </div>
                        )
                      ) : (
                        (filteredToAirports as TransitStation[]).map((st) => (
                          <div
                            key={st.code}
                            onClick={() => handleSelectStation(st, false)}
                            style={{
                              padding: '9px 12px',
                              borderRadius: '10px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              transition: 'background 0.15s ease'
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = '#F2F1F9'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                          >
                            <div>
                              <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#27243B' }}>
                                {st.city} - {st.name}
                              </div>
                              <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>{st.sub}</div>
                            </div>
                            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#059669', background: '#D1FAE5', padding: '3px 8px', borderRadius: '6px' }}>
                              {st.code}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Segment 3: Departure */}
              <div className="tbe-seg"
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
                  borderRight: '1px solid #E4E2F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isDepartureDropdownOpen ? '#FFFFFF' : 'transparent',
                  zIndex: isDepartureDropdownOpen ? 120 : 1,
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 500, marginBottom: '3px' }}>
                  Departure
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#27243B' }}>
                  {formatDisplayDate(departureDate)}
                </span>

                {/* Dropdown for Departure */}
                {isDepartureDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      left: 0,
                      width: '280px',
                      maxWidth: 'min(280px, calc(100vw - 48px))',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.08)',
                      border: '1px solid #D1CFDD',
                      zIndex: 1500,
                      padding: '16px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#3D3A4E', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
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
                        border: '1px solid #D1CFDD',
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
                          background: '#F2F1F9',
                          border: '1px solid #D1CFDD',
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
                          background: '#F2F1F9',
                          border: '1px solid #D1CFDD',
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
              <div className="tbe-seg"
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
                  borderRight: '1px solid #E4E2F0',
                  minHeight: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  background: isReturnDropdownOpen ? '#FFFFFF' : 'transparent',
                  zIndex: isReturnDropdownOpen ? 120 : 1,
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 500, marginBottom: '3px' }}>
                  Return
                </span>
                <span style={{
                  fontSize: tripType === 'roundtrip' ? '1rem' : '0.92rem',
                  fontWeight: tripType === 'roundtrip' ? 600 : 500,
                  color: tripType === 'roundtrip' ? '#27243B' : '#9E9BB1'
                }}>
                  {tripType === 'roundtrip' ? formatDisplayDate(returnDate) : '+ Add Return'}
                </span>

                {/* Dropdown for Return */}
                {isReturnDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      left: 0,
                      width: '280px',
                      maxWidth: 'min(280px, calc(100vw - 48px))',
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.08)',
                      border: '1px solid #D1CFDD',
                      zIndex: 1500,
                      padding: '16px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#3D3A4E', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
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
                        border: '1px solid #D1CFDD',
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
                          background: '#F2F1F9',
                          border: '1px solid #D1CFDD',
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
                          background: '#F2F1F9',
                          border: '1px solid #D1CFDD',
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
              <div className="tbe-seg"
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
                  zIndex: isTravellerDropdownOpen ? 120 : 1,
                  transition: 'background 0.15s ease'
                }}
              >
                <span style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 500, marginBottom: '3px' }}>
                  Travellers & Class
                </span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: '#27243B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {travellersCount} {travellersCount === 1 ? 'Traveller' : 'Travellers'}, {selectedClass}
                </span>

                {/* Dropdown for Travellers & Class */}
                {isTravellerDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      width: '320px',
                      maxWidth: 'min(320px, calc(100vw - 48px))',
                      background: '#FFFFFF',
                      borderRadius: '18px',
                      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.08)',
                      border: '1px solid #D1CFDD',
                      zIndex: 1500,
                      padding: '18px',
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    <div style={{ marginBottom: '14px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#6F6C83', display: 'block', marginBottom: '8px' }}>
                        PASSENGERS
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#27243B' }}>Adults (12+ yrs)</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <button
                            type="button"
                            disabled={travellersCount <= 1}
                            onClick={() => setTravellersCount(Math.max(1, travellersCount - 1))}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              border: '1px solid #D1CFDD',
                              background: '#FFFFFF',
                              cursor: travellersCount <= 1 ? 'not-allowed' : 'pointer',
                              fontWeight: 700,
                              color: '#27243B'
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
                              border: '1px solid #D1CFDD',
                              background: '#FFFFFF',
                              cursor: 'pointer',
                              fontWeight: 700,
                              color: '#27243B'
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #F2F1F9', paddingTop: '12px', marginBottom: '14px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#6F6C83', display: 'block', marginBottom: '8px' }}>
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
                              borderColor: selectedClass === cls ? '#28253D' : '#E4E2F0',
                              background: selectedClass === cls ? '#F0FDFA' : '#FFFFFF',
                              color: selectedClass === cls ? '#28253D' : '#514E62',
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
                        background: '#28253D',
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

              {/* Segment 6: EXACT ORANGE SEARCH BUTTON (Screenshot 2 Match) */}
              <button className="tbe-search-btn"
                type="button"
                id="btn-transit-live-search"
                onClick={() => setIsResultsModalOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, #5D5699 0%, #5D5699 100%)',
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
                  boxShadow: '0 4px 14px rgba(93, 86, 153, 0.35)',
                  transition: 'all 0.2s ease',
                  minHeight: '68px',
                  flex: '0 0 auto'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.filter = 'brightness(1.08)';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(93, 86, 153, 0.45)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.filter = 'none';
                  e.currentTarget.style.boxShadow = '0 4px 14px rgba(93, 86, 153, 0.35)';
                }}
              >
                <span>Search</span>
                <ChevronRight size={18} strokeWidth={2.6} />
              </button>

            </div>

            {/* 3. POPULAR FLIGHT ROUTES: Domestic & International ("also add popular flight routes, for international and domestic both") */}
            <div style={{
              marginTop: '16px',
              paddingTop: '12px',
              borderTop: '1px solid #F2F1F9',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#3D3A4E' }}>
                    Popular Flight Routes:
                  </span>
                  <div style={{ display: 'inline-flex', background: '#F2F1F9', padding: '2px', borderRadius: '8px', gap: '2px' }}>
                    <button
                      type="button"
                      onClick={() => setPopularTab('domestic')}
                      style={{
                        border: 'none',
                        background: popularTab === 'domestic' ? '#FFFFFF' : 'transparent',
                        color: popularTab === 'domestic' ? '#27243B' : '#6F6C83',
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
                        color: popularTab === 'international' ? '#27243B' : '#6F6C83',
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

                <span style={{ fontSize: '0.74rem', color: '#9E9BB1' }}>
                  Click any route to check instant options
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
                      background: '#F9F8FC',
                      border: '1px solid #E4E2F0',
                      borderRadius: '9999px',
                      padding: '4px 12px',
                      fontSize: '0.78rem',
                      color: '#3D3A4E',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#28253D';
                      e.currentTarget.style.color = '#FFFFFF';
                      e.currentTarget.style.borderColor = '#28253D';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#F9F8FC';
                      e.currentTarget.style.color = '#3D3A4E';
                      e.currentTarget.style.borderColor = '#E4E2F0';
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
          4. LIVE BOOKING MODAL & ENGINE ("make that flight booking inside")
         ========================================================================= */}
      {isResultsModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(38, 35, 58, 0.75)',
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
            border: '1px solid #E4E2F0',
            animation: 'fadeIn 0.2s ease'
          }}>

            {/* Modal Header */}
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #E4E2F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#F9F8FC',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: '#4E4881',
                    background: '#EAE9F5',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    textTransform: 'uppercase'
                  }}>
                    {activeMode.toUpperCase()} OPTIONS
                  </span>
                  <span style={{ fontSize: '0.74rem', color: '#6F6C83' }}>
                    {formatDisplayDate(departureDate)} • {travellersCount} {travellersCount === 1 ? 'Traveller' : 'Travellers'} • {selectedClass}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.24rem', fontWeight: 800, color: '#27243B', margin: '4px 0 0 0' }}>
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
                  {generatedResults.length} Available Options
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsResultsModalOpen(false);
                    setSelectedItemForBooking(null);
                    setBookingConfirmedDetails(null);
                  }}
                  style={{
                    background: '#EEEDF7',
                    border: 'none',
                    borderRadius: '50%',
                    width: '34px',
                    height: '34px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#6F6C83'
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body: Scrollable Results or Checkout */}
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

                  <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#27243B', margin: '10px 0 4px 0' }}>
                    {bookingConfirmedDetails.item.operator}
                  </h2>
                  <p style={{ fontSize: '0.86rem', color: '#6F6C83', margin: 0 }}>
                    Confirmed ticket reference generated for your journey.
                  </p>

                  {/* Digital Ticket Pass */}
                  <div style={{
                    background: '#F9F8FC',
                    border: '2px dashed #D1CFDD',
                    borderRadius: '18px',
                    padding: '20px',
                    margin: '20px 0',
                    textAlign: 'left'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #E4E2F0', paddingBottom: '12px', marginBottom: '12px' }}>
                      <div>
                        <span style={{ fontSize: '0.7rem', color: '#6F6C83', textTransform: 'uppercase', fontWeight: 600 }}>PNR / TICKET REF</span>
                        <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#28253D', letterSpacing: '0.04em' }}>
                          {bookingConfirmedDetails.pnr}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.7rem', color: '#6F6C83', textTransform: 'uppercase', fontWeight: 600 }}>CONFIRMED SEAT</span>
                        <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#059669' }}>
                          {bookingConfirmedDetails.seatNumber}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', fontSize: '0.84rem' }}>
                      <div>
                        <span style={{ color: '#6F6C83', fontSize: '0.74rem' }}>Passenger Name</span>
                        <div style={{ fontWeight: 700, color: '#27243B' }}>{bookingConfirmedDetails.passengerName}</div>
                      </div>
                      <div>
                        <span style={{ color: '#6F6C83', fontSize: '0.74rem' }}>Class & Carrier</span>
                        <div style={{ fontWeight: 700, color: '#27243B' }}>{bookingConfirmedDetails.item.classType} • {bookingConfirmedDetails.item.vehicleNumber}</div>
                      </div>
                      <div>
                        <span style={{ color: '#6F6C83', fontSize: '0.74rem' }}>Departure</span>
                        <div style={{ fontWeight: 700, color: '#27243B' }}>{bookingConfirmedDetails.item.departureTime} • {bookingConfirmedDetails.item.originCode}</div>
                      </div>
                      <div>
                        <span style={{ color: '#6F6C83', fontSize: '0.74rem' }}>Arrival</span>
                        <div style={{ fontWeight: 700, color: '#27243B' }}>{bookingConfirmedDetails.item.arrivalTime} • {bookingConfirmedDetails.item.destinationCode}</div>
                      </div>
                    </div>

                    <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E4E2F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', color: '#6F6C83' }}>Total Amount Paid (Taxes incl.)</span>
                      <span style={{ fontSize: '1.18rem', fontWeight: 800, color: '#28253D' }}>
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
                        background: '#F2F1F9',
                        border: '1px solid #D1CFDD',
                        padding: '10px 18px',
                        borderRadius: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        color: '#27243B',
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
                        background: '#28253D',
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
                    background: '#F9F8FC',
                    border: '1px solid #E4E2F0',
                    borderRadius: '16px',
                    padding: '16px',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: '#27243B' }}>
                        {selectedItemForBooking.originCode} ➔ {selectedItemForBooking.destinationCode}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#6F6C83', marginTop: '2px' }}>
                        {selectedItemForBooking.operator} • {selectedItemForBooking.vehicleNumber} ({selectedItemForBooking.classType})
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.24rem', fontWeight: 800, color: '#28253D' }}>
                        ₹{((selectedItemForBooking.basePrice + selectedItemForBooking.taxes) * travellersCount).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>
                        Fare Locked
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                    <div>
                      <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#3D3A4E', display: 'block', marginBottom: '4px' }}>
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
                          border: '1px solid #D1CFDD',
                          fontSize: '0.94rem',
                          fontFamily: 'var(--font-ios)',
                          outline: 'none'
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#3D3A4E', display: 'block', marginBottom: '4px' }}>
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
                            border: '1px solid #D1CFDD',
                            fontSize: '0.94rem',
                            fontFamily: 'var(--font-ios)',
                            outline: 'none'
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#3D3A4E', display: 'block', marginBottom: '4px' }}>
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
                            border: '1px solid #D1CFDD',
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
                    background: '#F2F1F9',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    marginBottom: '20px',
                    fontSize: '0.82rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#514E62' }}>
                      <span>Base Fare x {travellersCount}</span>
                      <span>₹{(selectedItemForBooking.basePrice * travellersCount).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#514E62' }}>
                      <span>Taxes & Fees</span>
                      <span>₹{(selectedItemForBooking.taxes * travellersCount).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '0.94rem', color: '#27243B', borderTop: '1px solid #D1CFDD', paddingTop: '8px' }}>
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
                        background: '#F2F1F9',
                        color: '#514E62',
                        border: '1px solid #D1CFDD',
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
                        background: '#28253D',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '14px',
                        padding: '12px',
                        fontSize: '0.96rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: '0 8px 24px rgba(40, 37, 61, 0.25)'
                      }}
                    >
                      Confirm Reservation & Lock Seat
                    </button>
                  </div>
                </form>
              ) : (
                /* LIST OF AVAILABLE FLIGHTS / TRAINS / BUSES INSIDE MODAL */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {generatedResults.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        background: '#FFFFFF',
                        border: '1px solid #E4E2F0',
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
                        e.currentTarget.style.borderColor = '#28253D';
                        e.currentTarget.style.boxShadow = '0 6px 18px rgba(0,0,0,0.06)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#E4E2F0';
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
                          <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#27243B' }}>
                            {item.operator}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>
                            {item.vehicleNumber} • {item.classType}
                          </div>
                          {item.badge && (
                            <span style={{
                              fontSize: '0.68rem',
                              color: '#57508F',
                              background: '#FBF0D0',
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
                          <div style={{ fontSize: '1.14rem', fontWeight: 800, color: '#27243B' }}>
                            {item.departureTime}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>
                            {item.originCode}
                          </div>
                        </div>

                        <div style={{ minWidth: '80px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#6F6C83' }}>{item.duration}</span>
                          <div style={{ height: '2px', background: '#E4E2F0', position: 'relative', margin: '4px 0' }}>
                            <div style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: '#4E4881',
                              position: 'absolute',
                              left: '50%',
                              top: '-2px',
                              transform: 'translateX(-50%)'
                            }} />
                          </div>
                          <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: 600 }}>{item.stops}</span>
                        </div>

                        <div>
                          <div style={{ fontSize: '1.14rem', fontWeight: 800, color: '#27243B' }}>
                            {item.arrivalTime}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>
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
                        <div style={{ fontSize: '0.7rem', color: '#6F6C83', marginTop: '4px' }}>
                          {item.refundable ? 'Fully Refundable' : 'Standard'}
                        </div>
                      </div>

                      {/* Fare & Book CTA */}
                      <div style={{ textAlign: 'right', minWidth: '130px' }}>
                        <div style={{ fontSize: '1.24rem', fontWeight: 800, color: '#28253D' }}>
                          ₹{item.basePrice.toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#6F6C83', marginBottom: '6px' }}>
                          + ₹{item.taxes} taxes
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenBooking(item)}
                          style={{
                            background: '#28253D',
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
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#3B3762'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#28253D'; }}
                        >
                          <span>Book Now</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </div>

            {/* Modal Footer: Trust badge & Concierge help */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid #E4E2F0',
              background: '#F9F8FC',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
              color: '#6F6C83',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ShieldCheck size={14} style={{ color: '#059669' }} />
                  <span>100% Verified Fares</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CheckCircle2 size={14} style={{ color: '#4E4881' }} />
                  <span>Instant PNR Issuance</span>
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
                    color: '#4E4881',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.78rem'
                  }}
                >
                  <HelpCircle size={13} />
                  <span>Need Custom Group Fare or Charter?</span>
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </section>
  );
};
