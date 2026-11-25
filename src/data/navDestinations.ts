/** Destination menus shown in the navbar (28 states + 8 UTs, 36 countries). Shared by navbar, listing and destination pages. */

export interface DomesticDestinationItem {
  id: string;
  state: string;
  name: string;
  slug: string;
}

export const DOMESTIC_DESTINATIONS: DomesticDestinationItem[] = [
  { id: 'andaman', state: 'Andaman & Nicobar', name: 'Havelock Island', slug: 'andaman' },
  { id: 'andhra', state: 'Andhra Pradesh', name: 'Araku & Vizag', slug: 'andhra' },
  { id: 'arunachal', state: 'Arunachal Pradesh', name: 'Tawang', slug: 'arunachal' },
  { id: 'assam', state: 'Assam', name: 'Kaziranga', slug: 'assam' },
  { id: 'bihar', state: 'Bihar', name: 'Bodh Gaya', slug: 'bihar' },
  { id: 'chandigarh', state: 'Chandigarh', name: 'Rock Garden', slug: 'chandigarh' },
  { id: 'chhattisgarh', state: 'Chhattisgarh', name: 'Chitrakote Falls', slug: 'chhattisgarh' },
  { id: 'dadra-daman', state: 'Dadra & Daman', name: 'Diu Island', slug: 'daman-diu' },
  { id: 'delhi', state: 'Delhi NCR', name: 'New Delhi', slug: 'delhi' },
  { id: 'goa', state: 'Goa', name: 'Calangute & Panaji', slug: 'goa' },
  { id: 'gujarat', state: 'Gujarat', name: 'Rann of Kutch', slug: 'gujarat' },
  { id: 'haryana', state: 'Haryana', name: 'Kurukshetra', slug: 'haryana' },
  { id: 'himachal', state: 'Himachal Pradesh', name: 'Manali', slug: 'manali' },
  { id: 'jammu-kashmir', state: 'Jammu & Kashmir', name: 'Srinagar & Gulmarg', slug: 'kashmir' },
  { id: 'jharkhand', state: 'Jharkhand', name: 'Netarhat', slug: 'jharkhand' },
  { id: 'karnataka', state: 'Karnataka', name: 'Coorg', slug: 'karnataka' },
  { id: 'kerala', state: 'Kerala', name: 'Munnar', slug: 'munnar' },
  { id: 'ladakh', state: 'Ladakh', name: 'Leh & Pangong', slug: 'ladak' },
  { id: 'lakshadweep', state: 'Lakshadweep', name: 'Agatti Island', slug: 'lakshadweep' },
  { id: 'madhya-pradesh', state: 'Madhya Pradesh', name: 'Khajuraho', slug: 'madhyapradesh' },
  { id: 'maharashtra', state: 'Maharashtra', name: 'Mahabaleshwar', slug: 'maharashtra' },
  { id: 'manipur', state: 'Manipur', name: 'Loktak Lake', slug: 'manipur' },
  { id: 'meghalaya', state: 'Meghalaya', name: 'Shillong', slug: 'meghalaya' },
  { id: 'mizoram', state: 'Mizoram', name: 'Aizawl', slug: 'mizoram' },
  { id: 'nagaland', state: 'Nagaland', name: 'Dzukou Valley', slug: 'nagaland' },
  { id: 'odisha', state: 'Odisha', name: 'Puri', slug: 'odisha' },
  { id: 'puducherry', state: 'Puducherry', name: 'French Quarter', slug: 'puducherry' },
  { id: 'punjab', state: 'Punjab', name: 'Amritsar', slug: 'punjab' },
  { id: 'rajasthan', state: 'Rajasthan', name: 'Jaipur', slug: 'rajasthan' },
  { id: 'sikkim', state: 'Sikkim', name: 'Gangtok', slug: 'sikkim' },
  { id: 'tamil-nadu', state: 'Tamil Nadu', name: 'Ooty', slug: 'tamilnadu' },
  { id: 'telangana', state: 'Telangana', name: 'Hyderabad', slug: 'telangana' },
  { id: 'tripura', state: 'Tripura', name: 'Unakoti', slug: 'tripura' },
  { id: 'uttar-pradesh', state: 'Uttar Pradesh', name: 'Varanasi', slug: 'uttarpradesh' },
  { id: 'uttarakhand', state: 'Uttarakhand', name: 'Rishikesh', slug: 'uttarakhand' },
  { id: 'west-bengal', state: 'West Bengal', name: 'Darjeeling', slug: 'westbengal' }
];

export interface InternationalDestinationItem {
  id: string;
  country: string;
  name: string;
  slug: string;
}

export const INTERNATIONAL_DESTINATIONS: InternationalDestinationItem[] = [
  { id: 'australia', country: 'Australia', name: 'Sydney & Melbourne', slug: 'australia' },
  { id: 'austria', country: 'Austria', name: 'Vienna & Salzburg', slug: 'austria' },
  { id: 'azerbaijan', country: 'Azerbaijan', name: 'Baku & Caspian', slug: 'azerbaijan' },
  { id: 'bhutan', country: 'Bhutan', name: 'Paro & Thimphu', slug: 'bhutan' },
  { id: 'egypt', country: 'Egypt', name: 'Cairo & Nile', slug: 'egypt' },
  { id: 'france', country: 'France', name: 'Paris & Riviera', slug: 'france' },
  { id: 'georgia', country: 'Georgia', name: 'Tbilisi & Batumi', slug: 'batumi' },
  { id: 'germany', country: 'Germany', name: 'Munich & Bavaria', slug: 'germany' },
  { id: 'greece', country: 'Greece', name: 'Santorini & Athens', slug: 'greece' },
  { id: 'hong-kong', country: 'Hong Kong', name: 'Victoria Peak', slug: 'hongkong' },
  { id: 'indonesia', country: 'Indonesia', name: 'Bali & Ubud', slug: 'bali' },
  { id: 'italy', country: 'Italy', name: 'Rome & Venice', slug: 'italy' },
  { id: 'japan', country: 'Japan', name: 'Tokyo & Kyoto', slug: 'japan' },
  { id: 'kenya', country: 'Kenya', name: 'Masai Mara Safari', slug: 'kenya' },
  { id: 'malaysia', country: 'Malaysia', name: 'Kuala Lumpur', slug: 'malaysia' },
  { id: 'maldives', country: 'Maldives', name: 'Overwater Villas', slug: 'maldives' },
  { id: 'mauritius', country: 'Mauritius', name: 'Belle Mare & Coast', slug: 'mauritius' },
  { id: 'nepal', country: 'Nepal', name: 'Kathmandu & Pokhara', slug: 'nepal' },
  { id: 'netherlands', country: 'Netherlands', name: 'Amsterdam & Canals', slug: 'netherlands' },
  { id: 'new-zealand', country: 'New Zealand', name: 'Queenstown', slug: 'newzealand' },
  { id: 'oman', country: 'Oman', name: 'Muscat & Wahiba', slug: 'oman' },
  { id: 'philippines', country: 'Philippines', name: 'Boracay & Palawan', slug: 'philippines' },
  { id: 'saudi-arabia', country: 'Saudi Arabia', name: 'Riyadh & AlUla', slug: 'saudi' },
  { id: 'seychelles', country: 'Seychelles', name: 'Mahe Island', slug: 'seychelles' },
  { id: 'singapore', country: 'Singapore', name: 'Marina Bay & Sentosa', slug: 'singapore' },
  { id: 'south-africa', country: 'South Africa', name: 'Cape Town & Kruger', slug: 'southafrica' },
  { id: 'south-korea', country: 'South Korea', name: 'Seoul & Busan', slug: 'seoul' },
  { id: 'spain', country: 'Spain', name: 'Barcelona & Madrid', slug: 'spain' },
  { id: 'sri-lanka', country: 'Sri Lanka', name: 'Colombo & Bentota', slug: 'srilanka' },
  { id: 'switzerland', country: 'Switzerland', name: 'Zurich & Interlaken', slug: 'switzerland' },
  { id: 'thailand', country: 'Thailand', name: 'Bangkok & Phuket', slug: 'thailand' },
  { id: 'turkey', country: 'Turkey', name: 'Istanbul & Cappadocia', slug: 'turkey' },
  { id: 'uae', country: 'UAE', name: 'Dubai & Abu Dhabi', slug: 'dubai' },
  { id: 'united-kingdom', country: 'United Kingdom', name: 'London & Edinburgh', slug: 'uk' },
  { id: 'united-states', country: 'United States', name: 'New York & California', slug: 'usa' },
  { id: 'vietnam', country: 'Vietnam', name: 'Da Nang & Halong', slug: 'vietnam' }
];
