import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * A map of hotels (or of places with how many hotels each has), on OpenStreetMap data drawn by CARTO.
 * No key is needed. Each pin shows a price or a count; tapping it opens the hotel or the place.
 */

export interface MapPin { id: string; lat: number; lng: number; label: string; title: string; sub?: string; photo?: string; on?: boolean }

interface Props {
  pins: MapPin[];
  onOpen: (id: string) => void;
  /** pins are places (a count each), drawn as circles that grow with the count */
  counts?: Record<string, number>;
  height?: number;
  openText?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export const HotelMap: React.FC<Props> = ({ pins, onOpen, counts, height = 520, openText = 'See rooms' }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const open = useRef(onOpen);
  open.current = onOpen;

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { scrollWheelZoom: false, worldCopyJump: true }).setView([20, 78], 4);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // the box can change size (filters drawer, tabs): keep the tiles filling it
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const ok = pins.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat || p.lng));
    const most = counts ? Math.max(1, ...ok.map((p) => counts[p.id] || 1)) : 1;
    ok.forEach((p) => {
      const popup = `<div class="hm-pop">${p.photo ? `<img src="${esc(p.photo)}" alt="" referrerpolicy="no-referrer" />` : ''}<b>${esc(p.title)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ''}<button type="button" data-open="${esc(p.id)}">${esc(openText)}</button></div>`;
      let mark: L.Layer;
      if (counts) {
        const n = counts[p.id] || 1;
        const r = 7 + Math.sqrt(n / most) * 26;
        mark = L.circleMarker([p.lat, p.lng], { radius: r, color: '#F15B50', weight: 1.5, fillColor: '#F15B50', fillOpacity: 0.32 })
          .bindTooltip(`${p.title} · ${p.label}`, { direction: 'top' });
      } else {
        mark = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: `hm-pin${p.on ? ' is-on' : ''}`, html: `<span>${esc(p.label)}</span>`, iconSize: undefined as unknown as L.PointExpression, iconAnchor: [0, 0] }) });
      }
      (mark as L.Marker).bindPopup(popup, { minWidth: 200, maxWidth: 240 });
      mark.addTo(g);
    });
    if (ok.length === 1) m.setView([ok[0]!.lat, ok[0]!.lng], 14);
    else if (ok.length > 1) m.fitBounds(L.latLngBounds(ok.map((p) => [p.lat, p.lng] as [number, number])), { padding: [36, 36], maxZoom: 15 });
  }, [pins, counts]);

  // "See rooms" inside a popup
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const click = (e: MouseEvent) => {
      const id = (e.target as HTMLElement).closest('[data-open]')?.getAttribute('data-open');
      if (id) open.current(id);
    };
    el.addEventListener('click', click);
    return () => el.removeEventListener('click', click);
  }, []);

  return <div ref={box} className="hm-map" style={{ height }} data-testid="hotel-map" />;
};

export default HotelMap;
