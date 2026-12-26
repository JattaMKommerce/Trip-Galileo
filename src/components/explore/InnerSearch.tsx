/**
 * The home page's search panel, for inner pages (owner 2026-12-24: same size, same design, everywhere).
 * Same parts as the home panel (Field, PlaceField, RangeField, Counter from SuperSearch) and the same styles:
 * summer.css styles `.ss-inner` exactly like the home panel. Each page keeps its own search logic.
 */
import React from 'react';
import '../../styles/search-glass.css';
import { RangeField } from './SuperSearch';

export const InnerSearch: React.FC<{
  kind: 'flights' | 'hotels' | 'trips' | 'cruises' | 'things';
  onSearch: () => void;
  busy?: boolean;
  addon?: React.ReactNode;
  children: React.ReactNode;
  testId?: string;
}> = ({ kind, onSearch, busy, addon, children, testId }) => (
  <div className="ss-inner" data-testid={testId}>
    <div className="ss is-inner">
      <div className={`ss-body is-${kind} is-inner`}>
        <div className={`ss-row ss-row-ex is-${kind}`}>{children}</div>
        <button type="button" className="ss-go" onClick={onSearch} disabled={busy} data-testid="inner-go">{busy ? 'Searching…' : 'Search'}</button>
      </div>
      {addon}
    </div>
  </div>
);

/** a pill segment holding a page's own control (an input with its own suggestions, a guests picker) */
export const InnerSlot: React.FC<{ icon: React.ReactNode; className?: string; children: React.ReactNode }> = ({ icon, className = '', children }) => (
  <div className={`ss-field has-ico ss-slot ${className}`}>
    <span className="ss-slot-in">
      <span className="ss-ico" aria-hidden="true">{icon}</span>
      {children}
    </span>
  </div>
);

/** the "Smart Bundle & Save" tick box under the panel, as on the home page */
export const InnerAddon: React.FC<{ on: boolean; onChange: (v: boolean) => void; text: string; note: string; testId?: string }> = ({ on, onChange, text, note, testId }) => (
  <div className="ss-addon">
    <label className={`ss-check${on ? ' is-on' : ''}`} data-testid={testId}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="ss-box" aria-hidden="true" />
      <span>{text} <small className="ss-save">{note}</small></span>
    </label>
  </div>
);

/** one date in a form, in the home page's style: a field that opens the calendar (one month) */
export const DateBox: React.FC<{ value: string; min: string; onChange: (v: string) => void; placeholder?: string; testId?: string; label?: string; right?: boolean }> = ({ value, min, onChange, placeholder = 'Choose a date', testId, label = 'Travel date', right }) => (
  <div className="ss-inner pd-solo">
    <div className="ss is-inner"><div className="ss-body is-solo is-inner"><div className="ss-row ss-row-ex is-solo">
      <RangeField single oneMonth start={value} end="" min={min} label={label} placeholder={placeholder} testId={testId} className={right ? 'is-right' : ''} onChange={(d) => onChange(d)} />
    </div></div></div>
  </div>
);
