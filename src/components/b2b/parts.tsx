import React from 'react';
import { ArrowLeft } from 'lucide-react';

/** Form pieces shared by the business sign-up, the portal and the website maker (styles/b2b.css). */
export const Err: React.FC<{ id?: string; text?: string }> = ({ id, text }) => (text ? <small className="b2b-err" id={id} role="alert">{text}</small> : null);
export const Star = () => <span className="b2b-star" aria-hidden="true"> *</span>;
export const Text: React.FC<{ name: string; label: string; value: string; on: (v: string) => void; err?: string; type?: string; hint?: string; auto?: string; mode?: 'tel' | 'email' | 'numeric' | 'url'; long?: boolean; max?: number; must?: boolean; place?: string }> = ({ name, label, value, on, err, type = 'text', hint, auto, mode, long, max = 600, must, place }) => {
  const p = { id: `b2b-${name}`, name, value, placeholder: place, 'aria-invalid': !!err, 'aria-required': must || undefined, 'aria-describedby': err ? `b2b-${name}-e` : undefined };
  return (
    <div className="b2b-f">
      <label htmlFor={p.id}>{label}{must && <Star />}{hint && <small>{hint}</small>}</label>
      {long ? <textarea {...p} rows={max > 600 ? 5 : 3} maxLength={max} onChange={(e) => on(e.target.value)} /> : <input {...p} type={type} autoComplete={auto} inputMode={mode} onChange={(e) => on(e.target.value)} />}
      <Err id={`b2b-${name}-e`} text={err} />
    </div>
  );
};
/** the bar at the bottom of every page: Back, what is in the cart, the main button */
export const Bar: React.FC<{ back: () => void; note?: React.ReactNode; children?: React.ReactNode }> = ({ back, note, children }) => (
  <div className="b2b-bar"><div className="b2b-wrap"><button type="button" className="b2b-btn is-line" onClick={back} data-testid="b2b-back"><ArrowLeft size={17} /> Back</button>{note && <span className="b2b-barnote">{note}</span>}{children}</div></div>
);
