/**
 * Where each airport in airportsData.ts is (degrees), for "nearest airport to you".
 * Source: OurAirports (public domain), https://ourairports.com/data/
 */
export const AIRPORT_AT: Record<string, [number, number]> = {
  BLR: [13.1979, 77.7063],   // Kempegowda International Airport Bengaluru
  HBX: [15.3611, 75.0821],   // Hubballi Airport
  PNQ: [18.5821, 73.9197],   // Pune International Airport
  DEL: [28.5556, 77.0952],   // Indira Gandhi International Airport
  BOM: [19.0887, 72.8679],   // Chhatrapati Shivaji Maharaj International Airport
  GOX: [15.7443, 73.8606],   // Manohar International Airport
  GOI: [15.3801, 73.8333],   // Goa Dabolim International Airport
  SXR: [33.9871, 74.7742],   // Srinagar International Airport
  HYD: [17.2313, 78.4299],   // Rajiv Gandhi International Airport
  MAA: [12.9900, 80.1693],   // Chennai International Airport
  CCU: [22.6540, 88.4476],   // Netaji Subhash Chandra Bose International Airport
  AMD: [23.0772, 72.6347],   // Sardar Vallabh Patel International Airport
  COK: [10.1510, 76.4008],   // Cochin International Airport
  JAI: [26.8242, 75.8122],   // Jaipur International Airport
  IXC: [30.6735, 76.7885],   // Shaheed Bhagat Singh International Airport
  ATQ: [31.7096, 74.7973],   // Sri Guru Ram Das Ji International Airport
  VNS: [25.4522, 82.8625],   // Lal Bahadur Shastri International Airport
  LKO: [26.7606, 80.8893],   // Chaudhary Charan Singh International Airport
  IXL: [34.1359, 77.5465],   // Leh Kushok Bakula Rimpochee Airport
  IXZ: [11.6402, 92.7290],   // Veer Savarkar International Airport / INS Utkrosh
  GAU: [26.1067, 91.5852],   // Lokpriya Gopinath Bordoloi International Airport
  IXB: [26.6812, 88.3286],   // Bagdogra Airport
  UDR: [24.6177, 73.8961],   // Maharana Pratap Airport
  JDH: [26.2511, 73.0489],   // Jodhpur Airport
  JSA: [26.8887, 70.8650],   // Jaisalmer Airport
  DED: [30.1892, 78.1767],   // Dehradun Jolly Grant Airport
  DHM: [32.1649, 76.2630],   // Kangra Airport
  KUU: [31.8767, 77.1544],   // Kullu Manali Airport
  SLV: [31.0818, 77.0680],   // Shimla Airport
  IXJ: [32.6888, 74.8382],   // Jammu Airport
  AYJ: [26.7477, 82.1637],   // Maharshi Valmiki International Airport
  AGR: [27.1580, 77.9610],   // Agra Airport / Agra Air Force Station
  IDR: [22.7214, 75.8005],   // Devi Ahilya Bai Holkar International Airport
  BPL: [44.8955, 82.3001],   // Bole Alashankou Airport
  NAG: [21.0922, 79.0472],   // Dr. Babasaheb Ambedkar International Airport
  PAT: [25.5913, 85.0880],   // Jay Prakash Narayan Airport
  BBI: [20.2510, 85.8147],   // Biju Patnaik International Airport
  IXR: [23.3143, 85.3217],   // Birsa Munda Airport
  RPR: [21.1804, 81.7388],   // Swami Vivekananda Airport
  VTZ: [17.9715, 83.5036],   // Alluri Sitarama Raju International Airport (Vizag)
  VGA: [16.5300, 80.8049],   // Vijayawada International Airport
  TIR: [13.6320, 79.5399],   // Tirupati International Airport
  TRV: [8.4819, 76.9200],   // Thiruvananthapuram International Airport
  CJB: [11.0300, 77.0434],   // Coimbatore International Airport
  IXM: [9.8345, 78.0934],   // Madurai Airport
  IXE: [12.9547, 74.8868],   // Mangaluru International Airport
  MYQ: [12.2298, 76.6537],   // Mysore Airport
  IXG: [15.8593, 74.6183],   // Belagavi Airport
  BDQ: [22.3362, 73.2263],   // Vadodara International Airport
  STV: [21.1155, 72.7433],   // Surat International Airport
  RAJ: [22.3092, 70.7795],   // Rajkot Airport
  IMF: [24.7600, 93.8967],   // Bir Tikendrajit International Airport
  SHL: [25.7036, 91.9787],   // Shillong Airport
  AJL: [23.8406, 92.6197],   // Lengpui Airport
  DMU: [25.8839, 93.7711],   // Dimapur Airport
  IXA: [23.8870, 91.2404],   // Agartala - Maharaja Bir Bikram Airport
  BKK: [13.6811, 100.7470],   // Suvarnabhumi Airport
  HKT: [8.1133, 98.3174],   // Phuket International Airport
  USM: [9.5478, 100.0620],   // Samui International Airport
  CNX: [18.7668, 98.9626],   // Chiang Mai International Airport
  KBV: [8.0956, 98.9890],   // Krabi International Airport
  DXB: [25.2498, 55.3710],   // Dubai International Airport
  AUH: [24.4410, 54.6492],   // Zayed International Airport
  SHJ: [25.3286, 55.5172],   // Sharjah International Airport
  SIN: [1.3502, 103.9940],   // Singapore Changi Airport
  KUL: [2.7456, 101.7100],   // Kuala Lumpur International Airport
  LGK: [6.3297, 99.7287],   // Langkawi International Airport
  PEN: [5.2963, 100.2762],   // Penang International Airport
  DPS: [-8.7484, 115.1671],   // Denpasar I Gusti Ngurah Rai International Airport
  CGK: [-6.1256, 106.6560],   // Soekarno-Hatta International Airport
  MLE: [4.1918, 73.5291],   // Velana International Airport
  CMB: [7.1808, 79.8841],   // Bandaranaike International Colombo Airport
  KTM: [27.6966, 85.3591],   // Tribhuvan International Airport
  PBH: [27.4032, 89.4246],   // Paro International Airport
  DOH: [25.2731, 51.6081],   // Hamad International Airport
  MCT: [23.6002, 58.2853],   // Muscat International Airport
  RUH: [24.9576, 46.6988],   // King Khalid International Airport
  JED: [21.6802, 39.1574],   // King Abdulaziz International Airport
  NRT: [35.7686, 140.3887],   // Narita International Airport
  HND: [35.5497, 139.7870],   // Tokyo Haneda International Airport
  KIX: [34.4273, 135.2440],   // Kansai International Airport
  ICN: [37.4691, 126.4510],   // Incheon International Airport
  HKG: [22.3118, 113.9149],   // Hong Kong International Airport
  LHR: [51.4707, -0.4599],   // London Heathrow Airport
  LGW: [51.1487, -0.1857],   // London Gatwick Airport
  CDG: [49.0090, 2.5541],   // Charles de Gaulle International Airport
  NCE: [43.6584, 7.2159],   // Nice-Côte d'Azur Airport
  FCO: [41.8045, 12.2520],   // Rome–Fiumicino Leonardo da Vinci International Airport
  MXP: [45.6306, 8.7281],   // Milan Malpensa International Airport
  VCE: [45.5053, 12.3519],   // Venice Marco Polo Airport
  ZRH: [47.4581, 8.5481],   // Zürich Airport
  GVA: [46.2381, 6.1090],   // Geneva International Airport
  AMS: [52.3086, 4.7639],   // Amsterdam Airport Schiphol
  FRA: [50.0267, 8.5584],   // Frankfurt Main Airport
  MUC: [48.3538, 11.7861],   // Munich Airport
  BCN: [41.2971, 2.0785],   // Josep Tarradellas Barcelona-El Prat Airport
  MAD: [40.4934, -3.5722],   // Adolfo Suárez Madrid–Barajas Airport
  VIE: [48.1103, 16.5697],   // Vienna International Airport
  ATH: [37.9364, 23.9445],   // Athens Eleftherios Venizelos International Airport
  JTR: [36.4000, 25.4786],   // Santorini International Airport
  IST: [41.2749, 28.7321],   // İstanbul Airport
  NAV: [38.7719, 34.5345],   // Nevşehir Kapadokya Airport
  TBS: [41.6692, 44.9547],   // Tbilisi International Airport
  GYD: [40.4728, 50.0509],   // Heydar Aliyev International Airport
  JFK: [40.6394, -73.7793],   // John F. Kennedy International Airport
  EWR: [40.6894, -74.1705],   // Newark Liberty International Airport
  SFO: [37.6198, -122.3748],   // San Francisco International Airport
  LAX: [33.9425, -118.4080],   // Los Angeles International Airport
  YYZ: [43.6759, -79.6294],   // Toronto Pearson International Airport
  SYD: [-33.9461, 151.1770],   // Sydney Kingsford Smith International Airport
  MEL: [-37.6707, 144.8379],   // Melbourne Airport
  AKL: [-37.0120, 174.7863],   // Auckland International Airport
  CAI: [30.1115, 31.3967],   // Cairo International Airport
  NBO: [-1.3189, 36.9282],   // Jomo Kenyatta International Airport
  CPT: [-33.9740, 18.6043],   // Cape Town International Airport
  MRU: [-20.4302, 57.6836],   // Sir Seewoosagur Ramgoolam International Airport
  SEZ: [-4.6743, 55.5218],   // Seychelles International Airport
};
