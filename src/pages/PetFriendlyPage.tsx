import React, { useEffect, useState } from 'react';
import { BedDouble, Car, Check, Dog, Leaf, Plane, Search, Sparkles, Utensils } from 'lucide-react';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { useTester } from '../services/tester';
import { PageLoader } from '../components/common/PageLoader';
import { PawForm, PawPapers } from '../components/paws/PawForm';
import { MARKETPLACE_LIVE } from '../services/marketplace';
import '../styles/pets.css';

/**
 * Travelling with a pet, all in one place: pet-friendly stays (hotels that list "Pets allowed"),
 * restaurants where pets are welcome (OpenStreetMap's dog=yes), rides in pet-friendly cars, flights with a
 * pet (a request our team makes to the airline), and holidays planned around a pet.
 * Nothing here is promised: hotels, airlines and restaurants have the last word, and our team checks.
 * The request form (PawForm, saved in the CRM under Paws) is for everyone; the rest is for testers only until the
 * owner turns pet-friendly travel on (services/tester.ts). #papers=… is the private link to add a pet's papers later.
 */

interface Eat { name: string; cuisine?: string; veg?: boolean; pets?: boolean; km?: number | null; url?: string }

const TIPS = [
  'Vaccination record and a vet health certificate (most airlines want it within 10 days of the flight)',
  'For other countries: a microchip and the import permit or pet passport they ask for',
  'A carrier or crate the pet already knows, a lead, and a familiar blanket',
  'Food and water for the journey, waste bags, and a towel for the car',
  'Ask the hotel about its pet fee, which rooms allow pets, and where to walk'
];

export const PetFriendlyPage: React.FC = () => {
  const { tenant } = useSite();
  usePageTitle(`Pet-friendly travel: stays, food, rides and flights | ${tenant.agencyName}`, 'Travel with your pet: pet-friendly hotels, restaurants where pets are welcome, pet-friendly cabs and flights with a pet.');
  const tester = useTester();
  const [papers] = useState(() => /^#papers=([a-f0-9]{48})$/.exec(window.location.hash)?.[1] || '');
  const [city, setCity] = useState(() => (new URLSearchParams(window.location.search).get('city') || '').slice(0, 60));
  const [asked, setAsked] = useState(city);
  const [food, setFood] = useState<{ place: string; list: Eat[] } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const c = asked.trim();
    if (c.length < 2) { setFood(null); return; }
    let gone = false;
    setLoading(true);
    fetch(`/api/places.php?${new URLSearchParams({ kind: 'food', places: c })}`)
      .then((r) => (r.ok ? r.json() : { place: c, restaurants: [] }))
      .then((r: { place: string; restaurants: Eat[] }) => {
        if (gone) return;
        const list = [...(r.restaurants || [])].sort((a, b) => Number(!!b.pets) - Number(!!a.pets));
        setFood({ place: r.place || c, list });
      })
      .catch(() => { if (!gone) setFood({ place: c, list: [] }); })
      .finally(() => { if (!gone) setLoading(false); });
    return () => { gone = true; };
  }, [asked]);

  if (tester === null && MARKETPLACE_LIVE) return <PageLoader path="/pet-friendly" />;
  const form = papers ? <PawPapers token={papers} /> : <PawForm />;
  if (!tester)
    return <div className="site-content-white"><h1 className="sr-only">Travel with your pet</h1><section className="section-wrapper pf-wrap"><div className="container">{form}</div></section></div>;

  const place = asked.trim();
  const go = (to: string) => navigate(to);
  const petsHere = food?.list.filter((r) => r.pets) || [];
  return (
    <div className="site-content-white">
      <section className="section-wrapper pf-wrap">
        <div className="container">
          <h1 className="sr-only">Travel with your pet</h1>
          <div className="pf-first">{form}</div>
          <form className="pf-search" onSubmit={(e) => { e.preventDefault(); setAsked(city); }} data-testid="pf-search">
            <span className="pf-search-ico"><Dog size={22} /></span>
            <div className="pf-search-main">
              <label htmlFor="pf-city">Where are you going with your pet?</label>
              <input id="pf-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City or area, e.g. Goa, Manali, Bangkok" maxLength={60} autoComplete="off" />
            </div>
            <button type="submit" className="btn btn-primary"><Search size={16} /> Find</button>
          </form>

          <div className="pf-grid">
            <article className="pf-card" data-testid="pf-stays">
              <span className="pf-ico is-stay"><BedDouble size={20} /></span>
              <h3>Pet-friendly stays</h3>
              <p>Hotels and apartments that list <b>Pets allowed</b>, worldwide. Tick "Travelling with a pet" at checkout and we tell the hotel and confirm any pet fee before you pay.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => go(`/hotels?${new URLSearchParams({ all: '1', cc: 'ALL', ...(place ? { area: place } : {}), amen: 'Pets allowed' })}`)}>
                {place ? `Pet-friendly stays in ${place}` : 'See pet-friendly stays'}
              </button>
            </article>
            <article className="pf-card" data-testid="pf-rides">
              <span className="pf-ico is-ride"><Car size={20} /></span>
              <h3>Rides with your pet</h3>
              <p>Only cars whose partner welcomes pets (no bikes or autos). A small cleaning fee for the driver is in the price you see.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => go('/cabs?pet=1')}>Book a pet-friendly ride</button>
            </article>
            <article className="pf-card" data-testid="pf-flights">
              <span className="pf-ico is-fly"><Plane size={20} /></span>
              <h3>Flying with a pet</h3>
              <p>Small pets in a carrier in the cabin, bigger ones in the hold. Tell us at booking: our team asks the airline, which decides and charges its own pet fee.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => go('/flights?pet=1')}>Search flights</button>
            </article>
            <article className="pf-card" data-testid="pf-holidays">
              <span className="pf-ico is-hol"><Sparkles size={20} /></span>
              <h3>Holidays with your pet</h3>
              <p>Choose a holiday, then tick "Travelling with a pet" in its day-by-day plan: we pick pet-friendly hotels, cars and restaurants and confirm each one.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => go('/packages')}>Browse holidays</button>
            </article>
          </div>

          <section className="pf-food" data-testid="pf-food">
            <div className="pf-food-head">
              <span className="pf-ico is-food"><Utensils size={20} /></span>
              <div>
                <h3>Where to eat with your pet{food?.place ? ` in ${food.place}` : ''}</h3>
                <p>From OpenStreetMap: places marked as welcoming dogs come first. Always call ahead: rules change, and many places allow pets only outside.</p>
              </div>
            </div>
            {!place && <p className="pf-muted">Search a city above to see restaurants there.</p>}
            {place && loading && <div className="pf-food-list"><span className="ib-skel" /><span className="ib-skel" /><span className="ib-skel" /></div>}
            {place && !loading && food && (
              <>
                {petsHere.length === 0 && food.list.length > 0 && <p className="pf-note">No restaurant here is marked as pet-friendly on the map yet. These are well-listed places nearby: ask them before you go.</p>}
                {food.list.length === 0 && <p className="pf-note">We could not find restaurants for this place. Try a town or neighbourhood name.</p>}
                <div className="pf-food-list">
                  {food.list.slice(0, 12).map((r) => (
                    <a key={r.name} className={`pf-rest${r.pets ? ' is-pet' : ''}`} href={r.url} target="_blank" rel="noopener noreferrer">
                      <b>{r.name}</b>
                      <small>{[r.cuisine || 'Restaurant', r.km ? `${r.km} km` : ''].filter(Boolean).join(' · ')}</small>
                      <span className="pf-rest-tags">
                        {r.pets && <span className="pet-chip"><Dog size={11} /> Pets welcome</span>}
                        {r.veg && <span className="pf-veg"><Leaf size={11} /> Veg options</span>}
                      </span>
                    </a>
                  ))}
                </div>
                <p className="pf-credit">Restaurant data © OpenStreetMap contributors</p>
              </>
            )}
          </section>

          <section className="pf-tips">
            <h3>Before you travel with your pet</h3>
            <ul>{TIPS.map((t) => <li key={t}><Check size={15} /> {t}</li>)}</ul>
          </section>
        </div>
      </section>
    </div>
  );
};
