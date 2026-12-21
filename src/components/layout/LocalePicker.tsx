import React from 'react';
import { CURRENCIES, chosenCurrency, setDisplayCurrency, useCurrency } from '../../utils/currency';

/** "Show prices in": a compact currency picker for the navbar and the mobile menu. Payments stay in INR. */
export const CurrencyPicker: React.FC<{ className?: string; long?: boolean }> = ({ className = '', long = false }) => {
  useCurrency();
  const value = chosenCurrency();
  return (
    <label className={`tg-cur ${className}`} title="Show prices in (you pay in INR)">
      <span className="sr-only">Show prices in</span>
      <select value={value} onChange={(e) => setDisplayCurrency(e.target.value)} aria-label="Show prices in">
        {CURRENCIES.map(([c, n]) => <option key={c} value={c}>{long ? `${c} · ${n}` : c}</option>)}
      </select>
    </label>
  );
};
