/** where cruises sail from, and the sea regions people ask for: places only (no ships, sailings or prices) */
export const CRUISE_PLACES: Array<{ name: string; sub: string }> = [
  { name: 'Mumbai', sub: 'Port · India' },
  { name: 'Goa', sub: 'Mormugao port · India' },
  { name: 'Kochi', sub: 'Port · Kerala, India' },
  { name: 'Chennai', sub: 'Port · Tamil Nadu, India' },
  { name: 'Lakshadweep', sub: 'Islands · India' },
  { name: 'Singapore', sub: 'Port · Singapore' },
  { name: 'Dubai', sub: 'Port · United Arab Emirates' },
  { name: 'Abu Dhabi', sub: 'Port · United Arab Emirates' },
  { name: 'Barcelona', sub: 'Port · Spain' },
  { name: 'Rome (Civitavecchia)', sub: 'Port · Italy' },
  { name: 'Venice', sub: 'Port · Italy' },
  { name: 'Athens (Piraeus)', sub: 'Port · Greece' },
  { name: 'Southampton', sub: 'Port · United Kingdom' },
  { name: 'Miami', sub: 'Port · United States' },
  { name: 'Fort Lauderdale', sub: 'Port · United States' },
  { name: 'Vancouver', sub: 'Port · Canada' },
  { name: 'Seattle', sub: 'Port · United States' },
  { name: 'Sydney', sub: 'Port · Australia' },
  { name: 'Mediterranean', sub: 'Sea region' },
  { name: 'Caribbean', sub: 'Sea region' },
  { name: 'Alaska', sub: 'Sea region' },
  { name: 'Norwegian Fjords', sub: 'Sea region' },
  { name: 'Greek Isles', sub: 'Sea region' },
  { name: 'Southeast Asia', sub: 'Sea region' },
  { name: 'Arabian Gulf', sub: 'Sea region' },
  { name: 'Indian coast', sub: 'Sea region · Mumbai, Goa, Kochi, Lakshadweep' }
];

export const findCruisePlaces = (q: string) => {
  const s = q.trim().toLowerCase();
  if (!s) return CRUISE_PLACES.slice(0, 10);
  return CRUISE_PLACES.filter((p) => p.name.toLowerCase().includes(s) || p.sub.toLowerCase().includes(s)).slice(0, 10);
};
