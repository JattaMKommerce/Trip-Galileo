export interface AirportLocation {
  code: string;
  city: string;
  airportName: string;
  country: string;
  state?: string;
  isPopular?: boolean;
  aliases: string[];
}

export const ALL_AIRPORTS: AirportLocation[] = [
  // --- INDIA: MAJOR METROS & POPULAR HUBS ---
  {
    code: 'BLR',
    city: 'Bengaluru (Bangalore)',
    airportName: 'Kempegowda International Airport',
    country: 'India',
    state: 'Karnataka',
    isPopular: true,
    aliases: ['bangalore', 'banglore', 'bengaluru', 'blr', 'karnataka', 'ban']
  },
  {
    code: 'HBX',
    city: 'Hubli',
    airportName: 'Hubli Airport (Dharwad)',
    country: 'India',
    state: 'Karnataka',
    isPopular: true,
    aliases: ['hubli', 'hubballi', 'hbx', 'dharwad', 'karnataka', 'hub']
  },
  {
    code: 'PNQ',
    city: 'Pune',
    airportName: 'Pune International Airport',
    country: 'India',
    state: 'Maharashtra',
    isPopular: true,
    aliases: ['pune', 'poona', 'pun', 'pnq', 'maharashtra']
  },
  {
    code: 'DEL',
    city: 'New Delhi',
    airportName: 'Indira Gandhi International Airport (T1/T2/T3)',
    country: 'India',
    state: 'Delhi NCR',
    isPopular: true,
    aliases: ['delhi', 'new delhi', 'del', 'igi', 'ncr', 'capital']
  },
  {
    code: 'BOM',
    city: 'Mumbai',
    airportName: 'Chhatrapati Shivaji Maharaj International',
    country: 'India',
    state: 'Maharashtra',
    isPopular: true,
    aliases: ['mumbai', 'bombay', 'bom', 'maharashtra', 'mum']
  },
  {
    code: 'GOX',
    city: 'Goa (Mopa)',
    airportName: 'Manohar International Airport',
    country: 'India',
    state: 'Goa',
    isPopular: true,
    aliases: ['goa', 'mopa', 'gox', 'north goa', 'panaji']
  },
  {
    code: 'GOI',
    city: 'Goa (Dabolim)',
    airportName: 'Dabolim Airport',
    country: 'India',
    state: 'Goa',
    isPopular: true,
    aliases: ['goa', 'dabolim', 'goi', 'south goa', 'vasco']
  },
  {
    code: 'SXR',
    city: 'Srinagar',
    airportName: 'Sheikh ul-Alam International Airport',
    country: 'India',
    state: 'Jammu & Kashmir',
    isPopular: true,
    aliases: ['srinagar', 'kashmir', 'sxr', 'gulmarg', 'pahalgam', 'dal lake']
  },
  {
    code: 'HYD',
    city: 'Hyderabad',
    airportName: 'Rajiv Gandhi International Airport',
    country: 'India',
    state: 'Telangana',
    isPopular: true,
    aliases: ['hyderabad', 'hyd', 'secunderabad', 'telangana']
  },
  {
    code: 'MAA',
    city: 'Chennai',
    airportName: 'Chennai International Airport',
    country: 'India',
    state: 'Tamil Nadu',
    isPopular: true,
    aliases: ['chennai', 'madras', 'maa', 'tamil nadu']
  },
  {
    code: 'CCU',
    city: 'Kolkata',
    airportName: 'Netaji Subhash Chandra Bose International',
    country: 'India',
    state: 'West Bengal',
    isPopular: true,
    aliases: ['kolkata', 'calcutta', 'ccu', 'west bengal', 'howrah']
  },
  {
    code: 'AMD',
    city: 'Ahmedabad',
    airportName: 'Sardar Vallabhbhai Patel International',
    country: 'India',
    state: 'Gujarat',
    isPopular: true,
    aliases: ['ahmedabad', 'amd', 'gujarat', 'gandhinagar']
  },
  {
    code: 'COK',
    city: 'Kochi (Cochin)',
    airportName: 'Cochin International Airport',
    country: 'India',
    state: 'Kerala',
    isPopular: true,
    aliases: ['kochi', 'cochin', 'cok', 'kerala', 'ernakulam']
  },
  {
    code: 'JAI',
    city: 'Jaipur',
    airportName: 'Jaipur International Airport',
    country: 'India',
    state: 'Rajasthan',
    isPopular: true,
    aliases: ['jaipur', 'jai', 'rajasthan', 'pink city']
  },
  {
    code: 'IXC',
    city: 'Chandigarh',
    airportName: 'Shaheed Bhagat Singh International',
    country: 'India',
    state: 'Punjab / Haryana',
    isPopular: true,
    aliases: ['chandigarh', 'ixc', 'punjab', 'haryana', 'mohali']
  },
  {
    code: 'ATQ',
    city: 'Amritsar',
    airportName: 'Sri Guru Ram Dass Jee International',
    country: 'India',
    state: 'Punjab',
    isPopular: true,
    aliases: ['amritsar', 'punjab', 'pun', 'atq', 'golden temple']
  },
  {
    code: 'VNS',
    city: 'Varanasi',
    airportName: 'Lal Bahadur Shastri International',
    country: 'India',
    state: 'Uttar Pradesh',
    isPopular: true,
    aliases: ['varanasi', 'banaras', 'kashi', 'vns', 'uttar pradesh', 'ghats']
  },
  {
    code: 'LKO',
    city: 'Lucknow',
    airportName: 'Chaudhary Charan Singh International',
    country: 'India',
    state: 'Uttar Pradesh',
    isPopular: true,
    aliases: ['lucknow', 'lko', 'uttar pradesh', 'nawabs']
  },
  {
    code: 'IXL',
    city: 'Leh Ladakh',
    airportName: 'Kushok Bakula Rimpochee Airport',
    country: 'India',
    state: 'Ladakh',
    isPopular: true,
    aliases: ['leh', 'ladakh', 'ixl', 'nubra', 'pangong']
  },
  {
    code: 'IXZ',
    city: 'Port Blair',
    airportName: 'Veer Savarkar International Airport',
    country: 'India',
    state: 'Andaman & Nicobar',
    isPopular: true,
    aliases: ['port blair', 'andaman', 'ixz', 'havelock', 'neil island']
  },
  {
    code: 'GAU',
    city: 'Guwahati',
    airportName: 'Lokpriya Gopinath Bordoloi International',
    country: 'India',
    state: 'Assam',
    isPopular: true,
    aliases: ['guwahati', 'assam', 'gau', 'kamakhya', 'northeast']
  },
  {
    code: 'IXB',
    city: 'Bagdogra (Darjeeling)',
    airportName: 'Bagdogra Airport',
    country: 'India',
    state: 'West Bengal',
    isPopular: true,
    aliases: ['bagdogra', 'darjeeling', 'siliguri', 'ixb', 'sikkim', 'gangtok']
  },
  {
    code: 'UDR',
    city: 'Udaipur',
    airportName: 'Maharana Pratap Airport',
    country: 'India',
    state: 'Rajasthan',
    aliases: ['udaipur', 'udr', 'rajasthan', 'city of lakes']
  },
  {
    code: 'JDH',
    city: 'Jodhpur',
    airportName: 'Jodhpur Airport',
    country: 'India',
    state: 'Rajasthan',
    aliases: ['jodhpur', 'jdh', 'rajasthan', 'blue city']
  },
  {
    code: 'JSA',
    city: 'Jaisalmer',
    airportName: 'Jaisalmer Airport',
    country: 'India',
    state: 'Rajasthan',
    aliases: ['jaisalmer', 'jsa', 'rajasthan', 'thar desert', 'golden city']
  },
  {
    code: 'DED',
    city: 'Dehradun (Rishikesh)',
    airportName: 'Jolly Grant Airport',
    country: 'India',
    state: 'Uttarakhand',
    aliases: ['dehradun', 'rishikesh', 'mussoorie', 'ded', 'uttarakhand', 'haridwar']
  },
  {
    code: 'DHM',
    city: 'Dharamshala (Kangra)',
    airportName: 'Gaggal Airport',
    country: 'India',
    state: 'Himachal Pradesh',
    aliases: ['dharamshala', 'mcleodganj', 'kangra', 'dhm', 'himachal']
  },
  {
    code: 'KUU',
    city: 'Kullu Manali',
    airportName: 'Bhuntar Airport',
    country: 'India',
    state: 'Himachal Pradesh',
    aliases: ['kullu', 'manali', 'bhuntar', 'kuu', 'himachal']
  },
  {
    code: 'SLV',
    city: 'Shimla',
    airportName: 'Shimla Airport Jubbarhatti',
    country: 'India',
    state: 'Himachal Pradesh',
    aliases: ['shimla', 'slv', 'himachal pradesh']
  },
  {
    code: 'IXJ',
    city: 'Jammu',
    airportName: 'Jammu Civil Enclave',
    country: 'India',
    state: 'Jammu & Kashmir',
    aliases: ['jammu', 'ixj', 'katra', 'vaishno devi']
  },
  {
    code: 'AYJ',
    city: 'Ayodhya',
    airportName: 'Maharishi Valmiki International Airport',
    country: 'India',
    state: 'Uttar Pradesh',
    aliases: ['ayodhya', 'ram mandir', 'ayj', 'uttar pradesh', 'faizabad']
  },
  {
    code: 'AGR',
    city: 'Agra',
    airportName: 'Agra Airport (Kheria)',
    country: 'India',
    state: 'Uttar Pradesh',
    aliases: ['agra', 'taj mahal', 'agr', 'uttar pradesh']
  },
  {
    code: 'IDR',
    city: 'Indore',
    airportName: 'Devi Ahilyabai Holkar International',
    country: 'India',
    state: 'Madhya Pradesh',
    aliases: ['indore', 'idr', 'madhya pradesh', 'ujjain']
  },
  {
    code: 'BPL',
    city: 'Bhopal',
    airportName: 'Raja Bhoj Airport',
    country: 'India',
    state: 'Madhya Pradesh',
    aliases: ['bhopal', 'bpl', 'madhya pradesh']
  },
  {
    code: 'NAG',
    city: 'Nagpur',
    airportName: 'Dr. Babasaheb Ambedkar International',
    country: 'India',
    state: 'Maharashtra',
    aliases: ['nagpur', 'nag', 'maharashtra', 'orange city']
  },
  {
    code: 'PAT',
    city: 'Patna',
    airportName: 'Jay Prakash Narayan Airport',
    country: 'India',
    state: 'Bihar',
    aliases: ['patna', 'pat', 'bihar', 'bodh gaya']
  },
  {
    code: 'BBI',
    city: 'Bhubaneswar',
    airportName: 'Biju Patnaik International Airport',
    country: 'India',
    state: 'Odisha',
    aliases: ['bhubaneswar', 'bbi', 'odisha', 'puri', 'konark']
  },
  {
    code: 'IXR',
    city: 'Ranchi',
    airportName: 'Birsa Munda Airport',
    country: 'India',
    state: 'Jharkhand',
    aliases: ['ranchi', 'ixr', 'jharkhand']
  },
  {
    code: 'RPR',
    city: 'Raipur',
    airportName: 'Swami Vivekananda Airport',
    country: 'India',
    state: 'Chhattisgarh',
    aliases: ['raipur', 'rpr', 'chhattisgarh']
  },
  {
    code: 'VTZ',
    city: 'Visakhapatnam (Vizag)',
    airportName: 'Visakhapatnam International Airport',
    country: 'India',
    state: 'Andhra Pradesh',
    aliases: ['vizag', 'visakhapatnam', 'vtz', 'andhra pradesh']
  },
  {
    code: 'VGA',
    city: 'Vijayawada',
    airportName: 'Vijayawada International Airport',
    country: 'India',
    state: 'Andhra Pradesh',
    aliases: ['vijayawada', 'vga', 'andhra pradesh', 'amaravati']
  },
  {
    code: 'TIR',
    city: 'Tirupati',
    airportName: 'Tirupati International Airport',
    country: 'India',
    state: 'Andhra Pradesh',
    aliases: ['tirupati', 'tir', 'andhra pradesh', 'balaji']
  },
  {
    code: 'TRV',
    city: 'Thiruvananthapuram (Trivandrum)',
    airportName: 'Thiruvananthapuram International',
    country: 'India',
    state: 'Kerala',
    aliases: ['trivandrum', 'thiruvananthapuram', 'trv', 'kerala', 'kovalam']
  },
  {
    code: 'CJB',
    city: 'Coimbatore',
    airportName: 'Coimbatore International Airport',
    country: 'India',
    state: 'Tamil Nadu',
    aliases: ['coimbatore', 'cjb', 'tamil nadu', 'ooty', 'isha']
  },
  {
    code: 'IXM',
    city: 'Madurai',
    airportName: 'Madurai International Airport',
    country: 'India',
    state: 'Tamil Nadu',
    aliases: ['madurai', 'ixm', 'tamil nadu', 'meenakshi']
  },
  {
    code: 'IXE',
    city: 'Mangalore (Mangaluru)',
    airportName: 'Mangaluru International Airport',
    country: 'India',
    state: 'Karnataka',
    aliases: ['mangalore', 'mangaluru', 'ixe', 'karnataka', 'udupi']
  },
  {
    code: 'MYQ',
    city: 'Mysore (Mysuru)',
    airportName: 'Mysore Airport',
    country: 'India',
    state: 'Karnataka',
    aliases: ['mysore', 'mysuru', 'myq', 'karnataka', 'coorg']
  },
  {
    code: 'IXG',
    city: 'Belgaum (Belagavi)',
    airportName: 'Belagavi Airport',
    country: 'India',
    state: 'Karnataka',
    aliases: ['belgaum', 'belagavi', 'ixg', 'karnataka']
  },
  {
    code: 'BDQ',
    city: 'Vadodara',
    airportName: 'Vadodara International Airport',
    country: 'India',
    state: 'Gujarat',
    aliases: ['vadodara', 'baroda', 'bdq', 'gujarat', 'statue of unity']
  },
  {
    code: 'STV',
    city: 'Surat',
    airportName: 'Surat International Airport',
    country: 'India',
    state: 'Gujarat',
    aliases: ['surat', 'stv', 'gujarat', 'diamond city']
  },
  {
    code: 'RAJ',
    city: 'Rajkot',
    airportName: 'Rajkot International Airport',
    country: 'India',
    state: 'Gujarat',
    aliases: ['rajkot', 'raj', 'gujarat']
  },
  {
    code: 'IMF',
    city: 'Imphal',
    airportName: 'Bir Tikendrajit International',
    country: 'India',
    state: 'Manipur',
    aliases: ['imphal', 'imf', 'manipur']
  },
  {
    code: 'SHL',
    city: 'Shillong',
    airportName: 'Umroi Airport',
    country: 'India',
    state: 'Meghalaya',
    aliases: ['shillong', 'shl', 'meghalaya', 'cherrapunji']
  },
  {
    code: 'AJL',
    city: 'Aizawl',
    airportName: 'Lengpui Airport',
    country: 'India',
    state: 'Mizoram',
    aliases: ['aizawl', 'ajl', 'mizoram']
  },
  {
    code: 'DMU',
    city: 'Dimapur',
    airportName: 'Dimapur Airport',
    country: 'India',
    state: 'Nagaland',
    aliases: ['dimapur', 'dmu', 'nagaland', 'kohima']
  },
  {
    code: 'IXA',
    city: 'Agartala',
    airportName: 'Maharaja Bir Bikram Airport',
    country: 'India',
    state: 'Tripura',
    aliases: ['agartala', 'ixa', 'tripura']
  },

  // --- THAILAND (Requested specifically by user: "thai thailand") ---
  {
    code: 'BKK',
    city: 'Bangkok (Thailand)',
    airportName: 'Suvarnabhumi International Airport',
    country: 'Thailand',
    isPopular: true,
    aliases: ['bangkok', 'bkk', 'thai', 'thailand', 'siam', 'suvarnabhumi', 'ban']
  },
  {
    code: 'HKT',
    city: 'Phuket (Thailand)',
    airportName: 'Phuket International Airport',
    country: 'Thailand',
    isPopular: true,
    aliases: ['phuket', 'hkt', 'thai', 'thailand', 'patong', 'kata']
  },
  {
    code: 'USM',
    city: 'Koh Samui (Thailand)',
    airportName: 'Samui International Airport',
    country: 'Thailand',
    isPopular: true,
    aliases: ['samui', 'koh samui', 'usm', 'thai', 'thailand', 'chaweng']
  },
  {
    code: 'CNX',
    city: 'Chiang Mai (Thailand)',
    airportName: 'Chiang Mai International Airport',
    country: 'Thailand',
    aliases: ['chiang mai', 'cnx', 'thai', 'thailand']
  },
  {
    code: 'KBV',
    city: 'Krabi (Thailand)',
    airportName: 'Krabi International Airport',
    country: 'Thailand',
    isPopular: true,
    aliases: ['krabi', 'kbv', 'thai', 'thailand', 'phi phi', 'ao nang']
  },

  // --- MIDDLE EAST & ASIA ---
  {
    code: 'DXB',
    city: 'Dubai',
    airportName: 'Dubai International Airport',
    country: 'United Arab Emirates',
    isPopular: true,
    aliases: ['dubai', 'dxb', 'uae', 'emirates', 'burj khalifa', 'dub']
  },
  {
    code: 'AUH',
    city: 'Abu Dhabi',
    airportName: 'Zayed International Airport',
    country: 'United Arab Emirates',
    isPopular: true,
    aliases: ['abu dhabi', 'auh', 'uae', 'etihad', 'yas island']
  },
  {
    code: 'SHJ',
    city: 'Sharjah',
    airportName: 'Sharjah International Airport',
    country: 'United Arab Emirates',
    aliases: ['sharjah', 'shj', 'uae', 'air arabia']
  },
  {
    code: 'SIN',
    city: 'Singapore',
    airportName: 'Singapore Changi International',
    country: 'Singapore',
    isPopular: true,
    aliases: ['singapore', 'sin', 'changi', 'sentosa', 'marina bay', 'sin']
  },
  {
    code: 'KUL',
    city: 'Kuala Lumpur',
    airportName: 'Kuala Lumpur International (KLIA)',
    country: 'Malaysia',
    isPopular: true,
    aliases: ['kuala lumpur', 'kul', 'malaysia', 'klia', 'petronas', 'mal']
  },
  {
    code: 'LGK',
    city: 'Langkawi',
    airportName: 'Langkawi International Airport',
    country: 'Malaysia',
    aliases: ['langkawi', 'lgk', 'malaysia', 'pantai cenang']
  },
  {
    code: 'PEN',
    city: 'Penang',
    airportName: 'Penang International Airport',
    country: 'Malaysia',
    aliases: ['penang', 'pen', 'malaysia', 'george town']
  },
  {
    code: 'DPS',
    city: 'Bali (Denpasar)',
    airportName: 'Ngurah Rai International Airport',
    country: 'Indonesia',
    isPopular: true,
    aliases: ['bali', 'dps', 'denpasar', 'indonesia', 'ubud', 'kuta', 'seminyak', 'bal']
  },
  {
    code: 'CGK',
    city: 'Jakarta',
    airportName: 'Soekarno-Hatta International',
    country: 'Indonesia',
    aliases: ['jakarta', 'cgk', 'indonesia']
  },
  {
    code: 'MLE',
    city: 'Malé (Maldives)',
    airportName: 'Velana International Airport',
    country: 'Maldives',
    isPopular: true,
    aliases: ['male', 'maldives', 'mle', 'overwater', 'atoll', 'mal']
  },
  {
    code: 'CMB',
    city: 'Colombo',
    airportName: 'Bandaranaike International',
    country: 'Sri Lanka',
    aliases: ['colombo', 'cmb', 'sri lanka', 'kandy', 'galle']
  },
  {
    code: 'KTM',
    city: 'Kathmandu',
    airportName: 'Tribhuvan International Airport',
    country: 'Nepal',
    aliases: ['kathmandu', 'ktm', 'nepal', 'pokhara', 'everest']
  },
  {
    code: 'PBH',
    city: 'Paro (Bhutan)',
    airportName: 'Paro International Airport',
    country: 'Bhutan',
    aliases: ['paro', 'pbh', 'bhutan', 'thimphu', 'tigers nest']
  },
  {
    code: 'DOH',
    city: 'Doha',
    airportName: 'Hamad International Airport',
    country: 'Qatar',
    isPopular: true,
    aliases: ['doha', 'doh', 'qatar', 'qatar airways']
  },
  {
    code: 'MCT',
    city: 'Muscat',
    airportName: 'Muscat International Airport',
    country: 'Oman',
    aliases: ['muscat', 'mct', 'oman', 'salalah']
  },
  {
    code: 'RUH',
    city: 'Riyadh',
    airportName: 'King Khalid International',
    country: 'Saudi Arabia',
    aliases: ['riyadh', 'ruh', 'saudi arabia']
  },
  {
    code: 'JED',
    city: 'Jeddah',
    airportName: 'King Abdulaziz International',
    country: 'Saudi Arabia',
    aliases: ['jeddah', 'jed', 'saudi arabia', 'mecca', 'umrah']
  },
  {
    code: 'NRT',
    city: 'Tokyo (Narita)',
    airportName: 'Narita International Airport',
    country: 'Japan',
    isPopular: true,
    aliases: ['tokyo', 'nrt', 'japan', 'narita', 'shinjuku', 'tok']
  },
  {
    code: 'HND',
    city: 'Tokyo (Haneda)',
    airportName: 'Tokyo Haneda International',
    country: 'Japan',
    aliases: ['tokyo', 'hnd', 'japan', 'haneda', 'tok']
  },
  {
    code: 'KIX',
    city: 'Osaka',
    airportName: 'Kansai International Airport',
    country: 'Japan',
    aliases: ['osaka', 'kix', 'japan', 'kyoto']
  },
  {
    code: 'ICN',
    city: 'Seoul',
    airportName: 'Incheon International Airport',
    country: 'South Korea',
    aliases: ['seoul', 'icn', 'south korea', 'korea', 'k-pop']
  },
  {
    code: 'HKG',
    city: 'Hong Kong',
    airportName: 'Hong Kong International Airport',
    country: 'Hong Kong',
    aliases: ['hong kong', 'hkg', 'kowloon', 'victoria peak']
  },

  // --- EUROPE ---
  {
    code: 'LHR',
    city: 'London (Heathrow)',
    airportName: 'Heathrow International Airport',
    country: 'United Kingdom',
    isPopular: true,
    aliases: ['london', 'lhr', 'heathrow', 'uk', 'england', 'britain', 'lon']
  },
  {
    code: 'LGW',
    city: 'London (Gatwick)',
    airportName: 'Gatwick Airport',
    country: 'United Kingdom',
    aliases: ['london', 'lgw', 'gatwick', 'uk', 'england', 'lon']
  },
  {
    code: 'CDG',
    city: 'Paris',
    airportName: 'Charles de Gaulle Airport',
    country: 'France',
    isPopular: true,
    aliases: ['paris', 'cdg', 'france', 'eiffel', 'orly', 'par']
  },
  {
    code: 'NCE',
    city: 'Nice (French Riviera)',
    airportName: 'Nice Côte d\'Azur Airport',
    country: 'France',
    aliases: ['nice', 'nce', 'france', 'riviera', 'monaco', 'cannes']
  },
  {
    code: 'FCO',
    city: 'Rome',
    airportName: 'Leonardo da Vinci–Fiumicino',
    country: 'Italy',
    isPopular: true,
    aliases: ['rome', 'fco', 'italy', 'roma', 'colosseum', 'vatican']
  },
  {
    code: 'MXP',
    city: 'Milan',
    airportName: 'Milan Malpensa Airport',
    country: 'Italy',
    aliases: ['milan', 'mxp', 'italy', 'milano', 'fashion']
  },
  {
    code: 'VCE',
    city: 'Venice',
    airportName: 'Venice Marco Polo Airport',
    country: 'Italy',
    aliases: ['venice', 'vce', 'italy', 'venezia', 'canals', 'gondola']
  },
  {
    code: 'ZRH',
    city: 'Zurich',
    airportName: 'Zurich International Airport',
    country: 'Switzerland',
    isPopular: true,
    aliases: ['zurich', 'zrh', 'switzerland', 'swiss', 'alps', 'zur']
  },
  {
    code: 'GVA',
    city: 'Geneva',
    airportName: 'Geneva Airport',
    country: 'Switzerland',
    aliases: ['geneva', 'gva', 'switzerland', 'lake geneva']
  },
  {
    code: 'AMS',
    city: 'Amsterdam',
    airportName: 'Amsterdam Schiphol Airport',
    country: 'Netherlands',
    isPopular: true,
    aliases: ['amsterdam', 'ams', 'netherlands', 'holland', 'canals']
  },
  {
    code: 'FRA',
    city: 'Frankfurt',
    airportName: 'Frankfurt Airport',
    country: 'Germany',
    isPopular: true,
    aliases: ['frankfurt', 'fra', 'germany', 'lufthansa']
  },
  {
    code: 'MUC',
    city: 'Munich',
    airportName: 'Munich Airport',
    country: 'Germany',
    aliases: ['munich', 'muc', 'germany', 'bavaria']
  },
  {
    code: 'BCN',
    city: 'Barcelona',
    airportName: 'Josep Tarradellas Barcelona-El Prat',
    country: 'Spain',
    isPopular: true,
    aliases: ['barcelona', 'bcn', 'spain', 'sagrada', 'catalonia']
  },
  {
    code: 'MAD',
    city: 'Madrid',
    airportName: 'Adolfo Suárez Madrid–Barajas',
    country: 'Spain',
    aliases: ['madrid', 'mad', 'spain']
  },
  {
    code: 'VIE',
    city: 'Vienna',
    airportName: 'Vienna International Airport',
    country: 'Austria',
    aliases: ['vienna', 'vie', 'austria', 'wien']
  },
  {
    code: 'ATH',
    city: 'Athens',
    airportName: 'Athens International Airport',
    country: 'Greece',
    aliases: ['athens', 'ath', 'greece', 'acropolis']
  },
  {
    code: 'JTR',
    city: 'Santorini',
    airportName: 'Santorini (Thira) Airport',
    country: 'Greece',
    isPopular: true,
    aliases: ['santorini', 'jtr', 'greece', 'thira', 'oia']
  },
  {
    code: 'IST',
    city: 'Istanbul',
    airportName: 'Istanbul Airport',
    country: 'Turkey',
    isPopular: true,
    aliases: ['istanbul', 'ist', 'turkey', 'turkiye', 'bosphorus', 'hagia sophia']
  },
  {
    code: 'NAV',
    city: 'Cappadocia (Nevşehir)',
    airportName: 'Nevşehir Kapadokya Airport',
    country: 'Turkey',
    aliases: ['cappadocia', 'nav', 'turkey', 'balloons', 'goreme']
  },
  {
    code: 'TBS',
    city: 'Tbilisi',
    airportName: 'Shota Rustaveli Tbilisi International',
    country: 'Georgia',
    aliases: ['tbilisi', 'tbs', 'georgia', 'caucasus']
  },
  {
    code: 'GYD',
    city: 'Baku',
    airportName: 'Heydar Aliyev International',
    country: 'Azerbaijan',
    aliases: ['baku', 'gyd', 'azerbaijan', 'caspian sea', 'flame towers']
  },

  // --- AMERICAS, OCEANIA & AFRICA ---
  {
    code: 'JFK',
    city: 'New York (JFK)',
    airportName: 'John F. Kennedy International',
    country: 'United States',
    isPopular: true,
    aliases: ['new york', 'jfk', 'usa', 'nyc', 'manhattan', 'america']
  },
  {
    code: 'EWR',
    city: 'New York (Newark)',
    airportName: 'Newark Liberty International',
    country: 'United States',
    aliases: ['new york', 'ewr', 'newark', 'new jersey', 'usa']
  },
  {
    code: 'SFO',
    city: 'San Francisco',
    airportName: 'San Francisco International',
    country: 'United States',
    aliases: ['san francisco', 'sfo', 'usa', 'california', 'silicon valley']
  },
  {
    code: 'LAX',
    city: 'Los Angeles',
    airportName: 'Los Angeles International Airport',
    country: 'United States',
    aliases: ['los angeles', 'lax', 'usa', 'california', 'hollywood']
  },
  {
    code: 'YYZ',
    city: 'Toronto',
    airportName: 'Toronto Pearson International',
    country: 'Canada',
    aliases: ['toronto', 'yyz', 'canada', 'ontario']
  },
  {
    code: 'SYD',
    city: 'Sydney',
    airportName: 'Sydney Kingsford Smith Airport',
    country: 'Australia',
    isPopular: true,
    aliases: ['sydney', 'syd', 'australia', 'opera house', 'bondi']
  },
  {
    code: 'MEL',
    city: 'Melbourne',
    airportName: 'Melbourne Airport (Tullamarine)',
    country: 'Australia',
    aliases: ['melbourne', 'mel', 'australia', 'victoria']
  },
  {
    code: 'AKL',
    city: 'Auckland',
    airportName: 'Auckland International Airport',
    country: 'New Zealand',
    aliases: ['auckland', 'akl', 'new zealand', 'kiwi']
  },
  {
    code: 'CAI',
    city: 'Cairo',
    airportName: 'Cairo International Airport',
    country: 'Egypt',
    aliases: ['cairo', 'cai', 'egypt', 'pyramids', 'nile']
  },
  {
    code: 'NBO',
    city: 'Nairobi',
    airportName: 'Jomo Kenyatta International',
    country: 'Kenya',
    aliases: ['nairobi', 'nbo', 'kenya', 'safari', 'masai mara']
  },
  {
    code: 'CPT',
    city: 'Cape Town',
    airportName: 'Cape Town International Airport',
    country: 'South Africa',
    aliases: ['cape town', 'cpt', 'south africa', 'table mountain']
  },
  {
    code: 'MRU',
    city: 'Mauritius',
    airportName: 'Sir Seewoosagur Ramgoolam International',
    country: 'Mauritius',
    isPopular: true,
    aliases: ['mauritius', 'mru', 'indian ocean', 'beach', 'mal']
  },
  {
    code: 'SEZ',
    city: 'Seychelles (Mahé)',
    airportName: 'Seychelles International Airport',
    country: 'Seychelles',
    aliases: ['seychelles', 'sez', 'mahe', 'praslin', 'la digue']
  }
];

export const searchAirports = (query: string): AirportLocation[] => {
  if (!query || !query.trim()) {
    const popularCodes = ['HBX', 'BLR', 'PNQ', 'DEL', 'BOM', 'GOX', 'GOI', 'BKK', 'HKT', 'DXB', 'SIN', 'SXR', 'HYD', 'MAA', 'CCU', 'AMD', 'JAI', 'LHR', 'CDG', 'DPS', 'JFK'];
    const popularItems: AirportLocation[] = [];
    const otherItems: AirportLocation[] = [];
    
    popularCodes.forEach(code => {
      const match = ALL_AIRPORTS.find(a => a.code === code);
      if (match) popularItems.push(match);
    });

    ALL_AIRPORTS.forEach(a => {
      if (!popularCodes.includes(a.code)) {
        otherItems.push(a);
      }
    });

    return [...popularItems, ...otherItems];
  }
  
  const q = query.trim().toLowerCase();
  
  return ALL_AIRPORTS.filter((item) => {
    if (item.code.toLowerCase().includes(q)) return true;
    if (item.city.toLowerCase().includes(q)) return true;
    if (item.country.toLowerCase().includes(q)) return true;
    if (item.airportName.toLowerCase().includes(q)) return true;
    if (item.state && item.state.toLowerCase().includes(q)) return true;
    if (item.aliases && item.aliases.some((alias) => alias.toLowerCase().includes(q))) return true;
    return false;
  }).sort((a, b) => {
    // Exact or prefix matches on code or city rank first
    const aCityMatch = a.city.toLowerCase().startsWith(q) || a.code.toLowerCase().startsWith(q) || a.aliases.some(al => al.startsWith(q));
    const bCityMatch = b.city.toLowerCase().startsWith(q) || b.code.toLowerCase().startsWith(q) || b.aliases.some(al => al.startsWith(q));
    if (aCityMatch && !bCityMatch) return -1;
    if (!aCityMatch && bCityMatch) return 1;
    return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
  });
};
