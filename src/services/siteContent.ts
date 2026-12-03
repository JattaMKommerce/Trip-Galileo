/**
 * Website content managed in the CRM (Website Settings): contact details, SEO, popup,
 * banners, destinations, testimonials, pages and FAQs.
 *
 * Loaded once per visit through the same /api/crm.php proxy as packages. Anything missing,
 * switched off, or with a broken image falls back to the website's built-in content.
 */
import { useEffect, useState } from 'react';
import { CRM_ENABLED, resolveCrmImage, sanitizeHtml, stripHtml, destinationSlugsFor } from './crm';
import { img, ImageKey } from '../data/images';

import { apiUrl } from './apiBase';
/**
 * Hero banners: CRM uploads have included wrong or broken photos (e.g. a "Maldives" banner with a plane wreck,
 * and images on the old vendor's dead server). When a banner title names a place we have a checked,
 * people-free photo for, that photo is used instead.
 */
const BANNER_PHOTOS: Array<[RegExp, ImageKey]> = [
  [/maldives/i, 'maldives2'], [/dubai|uae/i, 'dubai'], [/abu ?dhabi/i, 'abudhabi'], [/thailand|phuket|krabi/i, 'thailand'],
  [/bangkok/i, 'bangkok'], [/bali|indonesia/i, 'bali'], [/singapore/i, 'singapore'], [/malaysia|kuala/i, 'malaysia'],
  [/mauritius/i, 'mauritius'], [/vietnam/i, 'vietnam'], [/paris|france|europe/i, 'paris'], [/switzerland|swiss/i, 'switzerland'],
  [/greece|santorini/i, 'greece'], [/italy|rome/i, 'italy'], [/london|\buk\b/i, 'uk'], [/turkey|cappadocia/i, 'turkey'],
  [/istanbul/i, 'istanbul'], [/georgia/i, 'georgia'], [/sri ?lanka/i, 'srilanka'], [/nepal/i, 'nepal'], [/bhutan/i, 'bhutan'],
  [/australia|sydney/i, 'australia'], [/new zealand/i, 'newzealand'], [/kerala/i, 'keralaHouseboat'], [/goa/i, 'goa'],
  [/andaman/i, 'andaman'], [/agra|taj/i, 'agra'], [/rajasthan|udaipur/i, 'rajasthan'], [/shimla/i, 'shimla'],
  [/sikkim|gangtok/i, 'sikkim'], [/darjeeling/i, 'darjeeling'], [/himachal|himalaya/i, 'himalaya'], [/cruise/i, 'cruise'],
  [/flight|air ?ticket/i, 'planeTakeoff'], [/hotel/i, 'hotel']
];
function bannerPhoto(title: string, crmImage: string): string {
  const hit = BANNER_PHOTOS.find(([re]) => re.test(title));
  return hit ? img(hit[1], 2000) : crmImage;
}

type Row = Record<string, unknown>;

export interface CrmBanner {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  buttonText: string;
  url: string;
}

export interface CrmDestinationPick {
  id: string;
  title: string;
  slug: string; // our destination slug (e.g. "kashmir"), or the CRM slug if we don't know the place
  image: string; // '' when the CRM image is missing/broken
  order: number;
}

export interface CrmTestimonial {
  id: string;
  name: string;
  trip: string;
  quote: string;
  rating: number;
  image: string;
}

export interface CrmPage {
  slug: string;
  title: string;
  subtitle: string;
  html: string;
  image: string;
}

export interface CrmFaq {
  q: string;
  a: string;
}

export interface SiteContent {
  settings: Record<string, string>;
  banners: CrmBanner[];
  destinations: CrmDestinationPick[];
  testimonials: CrmTestimonial[];
  pages: Record<string, CrmPage>;
  faqs: CrmFaq[];
}

export const EMPTY_CONTENT: SiteContent = { settings: {}, banners: [], destinations: [], testimonials: [], pages: {}, faqs: [] };

const PROXY = apiUrl('/api/crm.php');

async function get(params: Record<string, string | number>): Promise<Row> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${PROXY}?${qs}`, { headers: { Accept: 'application/json' } });
  const json = await res.json().catch(() => ({ status: 'error' }));
  if (!res.ok || json.status === 'error') throw new Error(json.message || `CRM error ${res.status}`);
  return json as Row;
}

const s = (r: Row, k: string) => (r[k] === undefined || r[k] === null ? '' : String(r[k]).trim());
const active = (r: Row) => s(r, 'status') === '1' && !s(r, 'deleted_at').replace(/^0000-00-00.*/, '');
const byOrder = (a: Row, b: Row) => Number(s(a, 'display_order') || 0) - Number(s(b, 'display_order') || 0);

/** CRM text that still carries the previous vendor's branding must never reach the public site. */
const FOREIGN_BRAND = /travbizz/i;
const isClean = (...parts: string[]) => !parts.some((p) => FOREIGN_BRAND.test(p));

function mapContent(settingsRaw: Row, rows: Row[]): SiteContent {
  const settings: Record<string, string> = {};
  Object.entries(settingsRaw || {}).forEach(([k, v]) => {
    if (k.startsWith('website_') && v !== null && v !== undefined) settings[k.replace(/^website_/, '')] = String(v);
  });

  const live = rows.filter(active).sort(byOrder);
  const of = (type: string) => live.filter((r) => s(r, 'item_type') === type);

  const banners = of('banner')
    .map((r) => ({
      id: s(r, 'id'),
      title: s(r, 'title'),
      subtitle: s(r, 'subtitle') || s(r, 'short_description'),
      image: bannerPhoto(s(r, 'title'), resolveCrmImage(s(r, 'image_url'), '')),
      buttonText: s(r, 'button_text') || 'Explore',
      url: s(r, 'button_url')
    }))
    .filter((b) => b.image && b.title && isClean(b.title, b.subtitle));

  const destinations = of('website_destination').map((r, i) => {
    const title = s(r, 'title');
    return {
      id: s(r, 'id'),
      title,
      slug: destinationSlugsFor([title])[0] || s(r, 'slug'),
      image: resolveCrmImage(s(r, 'image_url'), ''),
      order: Number(s(r, 'display_order')) || i
    };
  });

  const testimonials = of('testimonial')
    .map((r) => ({
      id: s(r, 'id'),
      name: s(r, 'author_name') || s(r, 'title'),
      trip: s(r, 'author_role') || s(r, 'subtitle'),
      quote: stripHtml(s(r, 'short_description') || s(r, 'content')),
      rating: Math.min(5, Math.max(0, Number(s(r, 'rating')) || 0)),
      image: resolveCrmImage(s(r, 'image_url'), '')
    }))
    .filter((t) => t.name && t.quote && isClean(t.quote, t.name));

  const pages: Record<string, CrmPage> = {};
  const faqs: CrmFaq[] = [];
  of('page').forEach((r) => {
    const html = s(r, 'content');
    if (!isClean(html, s(r, 'title'), s(r, 'subtitle'))) return;
    if (s(r, 'item_subtype') === 'faq') {
      const a = stripHtml(html || s(r, 'short_description'));
      if (a) faqs.push({ q: s(r, 'title'), a });
      return;
    }
    pages[s(r, 'slug')] = {
      slug: s(r, 'slug'),
      title: s(r, 'title'),
      subtitle: s(r, 'subtitle'),
      html: sanitizeHtml(html),
      image: resolveCrmImage(s(r, 'image_url'), '')
    };
  });

  return { settings, banners, destinations, testimonials, pages, faqs };
}

let cache: SiteContent | null = null;
let inflight: Promise<SiteContent> | null = null;

export function loadSiteContent(): Promise<SiteContent> {
  if (!CRM_ENABLED) return Promise.resolve(EMPTY_CONTENT);
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = Promise.allSettled([get({ endpoint: 'website.settings' }), get({ endpoint: 'select', table: 'website_content', limit: 300 })])
      .then(([st, ct]) => {
        const settingsRaw = st.status === 'fulfilled' ? ((st.value.settings as Row) || ((st.value.data as Row)?.settings as Row) || {}) : {};
        const rows = ct.status === 'fulfilled' ? ((ct.value.data as Row[]) || []) : [];
        return mapContent(settingsRaw, rows);
      })
      .catch(() => EMPTY_CONTENT)
      .then((c) => (cache = c));
  }
  return inflight;
}

/** CRM website content; starts empty and fills in once loaded (components fall back meanwhile). */
export function useSiteContent(): SiteContent {
  const [content, setContent] = useState<SiteContent>(cache || EMPTY_CONTENT);
  useEffect(() => {
    if (cache || !CRM_ENABLED) return;
    let alive = true;
    loadSiteContent().then((c) => alive && setContent(c));
    return () => {
      alive = false;
    };
  }, []);
  return content;
}
