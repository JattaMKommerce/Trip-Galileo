/**
 * Prints what the CRM Website API actually returns, so the mappers in src/services/crm.ts can be checked.
 * Usage: npm run crm:inspect      (reads CRM_API_KEY / CRM_BASE_URL from .env.local)
 * The key is only sent to the CRM; it is never printed.
 */
import fs from 'node:fs';

const env = Object.fromEntries(
  (fs.existsSync('.env.local') ? fs.readFileSync('.env.local', 'utf8') : '')
    .split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()])
);
const KEY = process.env.CRM_API_KEY || env.CRM_API_KEY;
const BASE = process.env.CRM_BASE_URL || env.CRM_BASE_URL || 'https://tripgalileo.com/crm/api/';
if (!KEY) { console.error('CRM_API_KEY missing — add it to .env.local'); process.exit(1); }

const get = async (q) => {
  const r = await fetch(`${BASE}?${new URLSearchParams(q)}`, { headers: { 'X-CRM-API-Key': KEY } });
  return r.json();
};
const shape = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : v && typeof v === 'object' ? 'object' : typeof v === 'string' ? v.slice(0, 60) : v])) : o);

const list = await get({ endpoint: 'packages', limit: 3 });
console.log('PACKAGES status:', list.status, '| total:', list.total);
console.log('first package fields:', shape(list.data?.[0]));
const id = list.data?.[0]?.id;
if (id) {
  const d = await get({ endpoint: 'package', id });
  const data = d.data || d;
  console.log('\nPACKAGE DETAIL top-level keys:', Object.keys(data));
  for (const k of Object.keys(data)) {
    const v = data[k];
    if (Array.isArray(v) && v.length) console.log(`  ${k}[0]:`, shape(v[0]));
    else if (v && typeof v === 'object') console.log(`  ${k}:`, shape(v));
  }
}
const blogs = await get({ endpoint: 'select', table: 'website_content', item_type: 'blog', limit: 1 });
console.log('\nBLOG fields:', shape(blogs.data?.[0]));
const themes = await get({ endpoint: 'select', table: 'travel_themes', limit: 3 });
console.log('THEMES:', (themes.data || []).map((t) => shape(t)));
