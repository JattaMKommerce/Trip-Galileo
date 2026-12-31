import React, { useState } from 'react';
import { BadgePercent, CheckCircle2 } from 'lucide-react';
import { submitLead, validateLead } from '../../services/leads';

/**
 * Special fares (student, armed forces, senior citizen, doctors & nurses). They are the airlines' own fares and
 * our flight supplier does not return them, so nothing here touches the fare search or the booking: the traveller
 * picks a flight, and our team checks the special fare with the airline. No price or discount is ever promised.
 */
export type SpecialKind = 'student' | 'forces' | 'senior' | 'medical';
interface Kind { chip: string; fare: string; who: string; label: string; hint: string; org?: string; missing: string }
export const SPECIAL: Record<SpecialKind, Kind> = {
  student: { chip: 'Student', fare: 'student fare', who: 'I am 12 or older and a full-time student with a valid student ID.', org: 'School, college or university', label: 'Student ID number', hint: 'It is on your college ID card. It may be called Roll No., Enrolment No., Reg. No. or USN.', missing: 'Please enter your student ID number.' },
  forces: { chip: 'Armed forces', fare: 'armed forces fare', who: 'I am serving or retired armed forces or paramilitary personnel, or a dependant, with a valid ID or dependant card.', label: 'Service ID or dependant card number', hint: 'It is on your service ID, veteran card or dependant card.', missing: 'Please enter your service ID or dependant card number.' },
  senior: { chip: 'Senior citizen', fare: 'senior citizen fare', who: 'I will be 60 or older on the day I fly, and I have a photo ID with my date of birth.', label: 'Date of birth', hint: 'You must be 60 or older on the day you fly.', missing: 'Please enter your date of birth.' },
  medical: { chip: 'Doctors & nurses', fare: 'doctors and nurses fare', who: 'I am a doctor or nurse with a valid hospital ID or registration certificate.', org: 'Hospital or clinic', label: 'Registration or hospital ID number', hint: 'It is on your medical or nursing council certificate, or your hospital ID.', missing: 'Please enter your registration or hospital ID number.' }
};
export const specialFrom = (v: string | null): SpecialKind | '' => (v && Object.prototype.hasOwnProperty.call(SPECIAL, v) ? (v as SpecialKind) : '');

/** 60 or older on the day of the flight */
export function isSenior(dob: string, flyOn: string): boolean {
  const y = Number(flyOn.slice(0, 4)) - Number(dob.slice(0, 4)) - (flyOn.slice(5) < dob.slice(5) ? 1 : 0);
  return y >= 60 && y < 120;
}

/** the row of choices under the search panel */
export const SpecialFareRow: React.FC<{ value: SpecialKind | ''; onChange: (v: SpecialKind | '') => void }> = ({ value, onChange }) => (
  <div className="fl-sf-row" data-testid="fl-sf">
    <div className="ss-fares" role="group" aria-label="Special fares">
      <span>Special fares</span>
      <button type="button" aria-pressed={!value} className={value ? '' : 'is-on'} onClick={() => onChange('')}>Regular</button>
      {(Object.keys(SPECIAL) as SpecialKind[]).map((k) => <button key={k} type="button" aria-pressed={value === k} className={value === k ? 'is-on' : ''} onClick={() => onChange(k)}>{SPECIAL[k].chip}</button>)}
    </div>
    {value && <p className="fl-sf-note" role="status">Prices shown are regular fares. Some airlines offer a {SPECIAL[value].fare}: choose a flight, tap “Check {SPECIAL[value].fare}”, and our team will check it with the airline. Valid ID needed.</p>}
  </div>
);

export interface SpecialTrip { from: string; to: string; fromCode: string; toCode: string; date: string; ret: string; adults: number; children: number; infants: number; cabin: string; flight: string; shown: string }

/** the button on a flight, and its short form */
export const SpecialFareCheck: React.FC<{ kind: SpecialKind; trip: SpecialTrip }> = ({ kind, trip }) => {
  const k = SPECIAL[kind];
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: '', mobile: '', org: '', id: '' });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const uid = React.useId();
  const set = (f: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [f]: e.target.value });

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const bad = validateLead({ name: v.name, mobile: v.mobile })
      || (k.org && v.org.trim().length < 2 ? `Please enter your ${k.org.toLowerCase()}.` : '')
      || (v.id.trim().length < 2 ? k.missing : '')
      || (kind === 'senior' && !isSenior(v.id, trip.date) ? 'This fare is for travellers who are 60 or older on the day they fly.' : '')
      || (!agree ? 'Please tick the box to accept the special fare terms.' : '');
    if (bad) { setErr(bad); return; }
    setBusy(true); setErr('');
    try {
      await submitLead({
        source: 'transit', name: v.name.trim(), mobile: v.mobile.trim(),
        fromDestination: `${trip.from} (${trip.fromCode})`, destination: `${trip.to} (${trip.toCode})`, travelDate: trip.date, adults: trip.adults, children: trip.children,
        packageTitle: `${k.chip} fare check: ${trip.fromCode} → ${trip.toCode}`,
        notes: [`SPECIAL FARE REQUEST: ${k.chip}`, trip.flight, trip.ret ? `Round trip, return ${trip.ret}` : 'One way', `Adults ${trip.adults}, Children ${trip.children}, Infants ${trip.infants}`, `Class: ${trip.cabin}`, `Regular fare shown (all travellers): ${trip.shown}`, 'Accepted the special fare terms', 'Not booked, nothing paid. Check with the airline and reply on WhatsApp'].join(' | '),
        // sent to the CRM only, never kept in the visitor's browser
        privateNotes: [k.org ? `${k.org}: ${v.org.trim()}` : '', `${k.label}: ${v.id.trim()}`].filter(Boolean).join(' | ')
      });
      setV({ name: v.name, mobile: '', org: '', id: '' });
      setSent(true);
    } catch (x) { setErr((x as Error).message || 'Could not send. Please try again.'); }
    setBusy(false);
  };

  if (sent) return <div className="fl-sf-sent" role="status" data-testid="fl-sf-sent"><CheckCircle2 size={18} /><span><b>Request sent. This is not a booking and nothing was charged.</b> Our team will check the {k.fare} with the airline and reply on WhatsApp. Regular fares can change while you wait.</span></div>;
  if (!open) return <button type="button" className="fl-sf-open" onClick={() => setOpen(true)} data-testid="fl-sf-open"><BadgePercent size={15} /> Check {k.fare}</button>;
  return (
    <form className="fl-sf-form" onSubmit={send} noValidate data-testid="fl-sf-form">
      <b className="fl-sf-title">Check {k.fare}</b>
      <div className="form-grid-2">
        <div className="form-group"><label className="form-label" htmlFor={`${uid}n`}>Name, as on your ID *</label><input id={`${uid}n`} className="form-control" value={v.name} onChange={set('name')} autoComplete="name" maxLength={80} /></div>
        <div className="form-group"><label className="form-label" htmlFor={`${uid}m`}>Mobile (WhatsApp) *</label><input id={`${uid}m`} type="tel" inputMode="tel" className="form-control" value={v.mobile} onChange={set('mobile')} autoComplete="tel" maxLength={18} /></div>
        {k.org && <div className="form-group"><label className="form-label" htmlFor={`${uid}o`}>{k.org} *</label><input id={`${uid}o`} className="form-control" value={v.org} onChange={set('org')} autoComplete="organization" maxLength={120} /></div>}
        <div className="form-group"><label className="form-label" htmlFor={`${uid}i`}>{k.label} *</label><input id={`${uid}i`} type={kind === 'senior' ? 'date' : 'text'} className="form-control" value={v.id} onChange={set('id')} autoComplete="off" maxLength={40} aria-describedby={`${uid}h`} /><small id={`${uid}h`} className="fl-sf-hint">{k.hint}</small></div>
      </div>
      <label className="world-agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="fl-sf-agree" />
        <span>{k.who} Every traveller on this fare will carry their own valid ID to the airport; without it, the airline may charge the fare difference or refuse boarding. I accept the <a href="/terms#special-fares" target="_blank" rel="noopener">special fare terms</a>.</span></label>
      {err && <div className="form-error" role="alert">{err}</div>}
      <div className="fl-sf-acts"><button type="submit" className="btn btn-primary btn-sm" disabled={busy} data-testid="fl-sf-send">{busy ? 'Sending…' : 'Send request'}</button><button type="button" className="btn btn-link" onClick={() => { setOpen(false); setErr(''); }}>Cancel</button></div>
    </form>
  );
};
