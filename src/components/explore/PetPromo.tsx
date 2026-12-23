/**
 * Home: pet-friendly travel card, right under "Loved by guests" (owner 2026-12-24: "very important, eye-catching").
 * Yellow like the "Asked often" cards: the owner's husky (Whisky) on the left, the beagle (Bugs) on the right,
 * the slogan and a button in between, soft paw prints behind. Pet-friendly booking is still tester-only,
 * so the button says "Launching soon" (it opens /pet-friendly, which shows "coming soon" to everyone else).
 */
import React from 'react';
import { ArrowRight, BedDouble, Car, PawPrint, Plane } from 'lucide-react';
import { navigate } from '../../router';

// where the faint paw prints sit (percent of the card), and how they turn
const PAWS: Array<[number, number, number, number]> = [
  [24, 14, -20, 26], [30, 70, 15, 20], [37, 30, -8, 16], [62, 18, 22, 18], [68, 74, -18, 24], [75, 40, 10, 16], [50, 88, 0, 14], [44, 8, 30, 14],
];

export const PetPromo: React.FC = () => (
  <section className="pp2" aria-labelledby="pp2-title" data-testid="pet-promo">
    <span className="pp2-paws" aria-hidden="true">
      {PAWS.map(([x, y, r, s], i) => <PawPrint key={i} size={s} style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)` }} />)}
    </span>
    <picture className="pp2-dog is-husky">
      <source srcSet="/images/home/husky.webp" type="image/webp" />
      <img src="/images/home/husky.png" alt="Whisky, a smiling Siberian husky" loading="lazy" width={351} height={560} />
    </picture>
    <div className="pp2-txt">
      <h2 id="pp2-title">Travel hassle-free with your <mark>paw partner</mark></h2>
      <p><PawPrint size={15} aria-hidden="true" className="pp2-paw" /> Stays, flights and rides that welcome pets. Only with TripGalileo.</p>
      <ul className="pp2-chips" aria-label="What is coming">
        <li><BedDouble size={15} aria-hidden="true" /> Pet-friendly stays</li>
        <li><Plane size={15} aria-hidden="true" /> Flights with pets</li>
        <li><Car size={15} aria-hidden="true" /> Rides that welcome pets</li>
      </ul>
      <button type="button" className="pp2-go" onClick={() => navigate('/pet-friendly')} data-testid="pet-promo-go">
        Launching soon <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
    <picture className="pp2-dog is-beagle">
      <source srcSet="/images/home/beagle.webp" type="image/webp" />
      <img src="/images/home/beagle.png" alt="Bugs, a happy beagle" loading="lazy" width={387} height={560} />
    </picture>
  </section>
);
