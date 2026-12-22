/**
 * Verified Unsplash photo IDs (each checked to load and to show the right place).
 * Place photos only: friends, family, trek, conference, balloons and azerbaijan show people — keep them off the homepage.
 * Replace with your own photos later by swapping the ID or returning a local /images/... path.
 */
const IDS = {
  dubai: '1512453979798-5ea266f8880c',
  abudhabi: '1512632578888-169bbbc64f33',
  bali: '1537996194471-e657df975ab4',
  maldives: '1514282401047-d79a71a590e8',
  maldives2: '1573843981267-be1999ff37cd',
  mauritius: '1544550581-5f7ceaf7f992',
  thailand: '1552465011-b4e21bf6e79a',
  bangkok: '1528181304800-259b08848526',
  phuket: '1589394815804-964ed0be2eb5',
  vietnam: '1528127269322-539801943592',
  singapore: '1525625293386-3f8f99389edd',
  singaporeJewel: '1555217851-6141535bd771',
  malaysia: '1596422846543-75c6fc197f07',
  paris: '1502602898657-3e91760cbb34',
  greece: '1570077188670-e3a8d69ac5ff',
  greece2: '1533105079780-92b9be482077',
  switzerland: '1530122037265-a5f1f91d3b99',
  italy: '1552832230-c0197dd311b5',
  uk: '1513635269975-59663e0ac1ad',
  netherlands: '1534351590666-13e3e96b5017',
  spain: '1583422409516-2895a77efded',
  turkey: '1641128324972-af3212f0f6bd',
  istanbul: '1524231757912-21f4fe3a7200',
  georgia: '1565008576549-57569a49371d',
  azerbaijan: '1596306499317-8490232098fa',
  egypt: '1503177119275-0aa32b3a9368',
  japan: '1490806843957-31f4c9a91c65',
  korea: '1538669715315-155098f0fb1d',
  busan: '1578037571214-25e07ed4a487',
  hongkong: '1536599018102-9f803c140fc1',
  srilanka: '1566296314736-6eaac1ca0cb9',
  srilanka2: '1580889240912-c39ecefd3d95',
  nepal: '1544735716-392fe2489ffa',
  bhutan: '1578556881786-851d4b79cb73',
  australia: '1506973035872-a4ec16b8e8d9',
  newzealand: '1507699622108-4be3abd695ad',
  usa: '1485738422979-f5c462d49f74',
  southafrica: '1580060839134-75a5edca2e99',
  kenya: '1516426122078-c23e76319801',
  oman: '1578895101408-1a36b834405b',
  saudi: '1586724237569-f3d0c1dee8c6',
  cruise: '1548574505-5e239809ee19',

  kashmir: '1595815771614-ade9d652a65d',
  ladakh: '1464822759023-fed622ff2c3b',
  manali: '1593181629936-11c609b8db9b',
  shimla: '1597074866923-dc0589150358',
  kerala: '1602216056096-3b40cc0c9944',
  keralaHouseboat: '1593693397690-362cb9666fc2',
  goa: '1512343879784-a960bf40e7f2',
  goa2: '1587922546307-776227941871',
  andaman: '1586500036706-41963de24d8b',
  agra: '1564507592333-c60657eea523',
  jaipur: '1603262110263-fb0112e7cc33',
  rajasthan: '1599661046827-dacff0c0f09a',
  varanasi: '1571536802807-30451e3955d8',
  amritsar: '1514222134-b57cbb8ce073',
  karnataka: '1590766940554-634a7ed41450',
  delhi: '1592639296346-560c37a0f711',
  sikkim: '1605649487212-47bdab064df7',
  darjeeling: '1544634076-a90160ddf44c',
  meghalaya: '1609920658906-8223bd289001',
  himalaya: '1464822759023-fed622ff2c3b',

  friends: '1539635278303-d4002c07eae3',
  family: '1511895426328-dc8714191300',
  honeymoon: '1505852679233-d9fd70aff56d',
  trek: '1551632811-561732d1e306',
  conference: '1540575467063-178a50c2df87',
  mice: '1511578314322-379afb476865',
  plane: '1436491865332-7a61a109cc05',
  planeTakeoff: '1544016768-982d1554f0b9',
  hotel: '1566073771259-6a8506099945',
  car: '1533473359331-0135ef1b58bf', // white SUV on an open road (cab / transfer)
  planning: '1488646953014-85cb44e25828',
  balloons: '1530789253388-582c481c54b0'
} as const;

export type ImageKey = keyof typeof IDS;

export function img(key: ImageKey, width = 1000): string {
  return `https://images.unsplash.com/photo-${IDS[key]}?auto=format&fit=crop&w=${width}&q=75`;
}

/** Destination slug (as used in the navbar menus) → photo. */
const DEST_IMAGE: Record<string, ImageKey> = {
  // Domestic
  andaman: 'andaman', andhra: 'kerala', arunachal: 'sikkim', assam: 'meghalaya', bihar: 'varanasi',
  chandigarh: 'delhi', chhattisgarh: 'meghalaya', 'daman-diu': 'goa2', delhi: 'delhi', goa: 'goa',
  gujarat: 'rajasthan', haryana: 'delhi', manali: 'manali', kashmir: 'kashmir', jharkhand: 'meghalaya',
  karnataka: 'karnataka', munnar: 'kerala', ladak: 'ladakh', lakshadweep: 'andaman',
  madhyapradesh: 'agra', maharashtra: 'rajasthan', manipur: 'meghalaya', meghalaya: 'meghalaya',
  mizoram: 'darjeeling', nagaland: 'darjeeling', odisha: 'varanasi', puducherry: 'goa2', punjab: 'amritsar',
  rajasthan: 'jaipur', sikkim: 'sikkim', tamilnadu: 'kerala', telangana: 'karnataka', tripura: 'meghalaya',
  uttarpradesh: 'agra', uttarakhand: 'himalaya', westbengal: 'darjeeling', shimla: 'shimla',
  kerala: 'keralaHouseboat',
  // International
  australia: 'australia', austria: 'switzerland', azerbaijan: 'azerbaijan', bhutan: 'bhutan', egypt: 'egypt',
  france: 'paris', batumi: 'georgia', georgia: 'georgia', germany: 'switzerland', greece: 'greece',
  hongkong: 'hongkong', bali: 'bali', italy: 'italy', japan: 'japan', kenya: 'kenya', malaysia: 'malaysia',
  maldives: 'maldives', mauritius: 'mauritius', nepal: 'nepal', netherlands: 'netherlands',
  newzealand: 'newzealand', oman: 'oman', philippines: 'phuket', saudi: 'saudi', seychelles: 'maldives2',
  singapore: 'singapore', southafrica: 'southafrica', seoul: 'korea', spain: 'spain', srilanka: 'srilanka',
  switzerland: 'switzerland', thailand: 'thailand', turkey: 'turkey', dubai: 'dubai', uk: 'uk', usa: 'usa',
  vietnam: 'vietnam'
};

export function destinationImage(slug: string, width = 1000): string {
  return img(DEST_IMAGE[slug] || 'plane', width);
}

/** Photo for a trip named after a known place ("Shimla Manali …" → Shimla), or null when the title names none. */
export function placeImageFromTitle(title: string, width = 1000): string | null {
  const t = title.toLowerCase();
  const key = Object.keys(DEST_IMAGE).find((k) => k.length > 3 && t.includes(k));
  return key ? img(DEST_IMAGE[key], width) : null;
}
