import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '../../services/openMap';
import { carIconHtml } from './VehicleArt';

/**
 * The ride map (OpenStreetMap tiles, free, no key): pickup, stops and drop, the road route, the free cars
 * nearby, and the driver once a ride is taken. With pickOn set, a tap on the map chooses that place.
 */

export interface MapCar extends LatLng { heading: number | null; wheels: number }

interface Props {
  pickup: LatLng | null;
  stops: LatLng[];
  drop: LatLng | null;
  path?: LatLng[];
  cars?: MapCar[];
  driver?: (LatLng & { heading?: number | null; wheels?: number }) | null;
  /** a pulse around the pickup while looking for a driver */
  searching?: boolean;
  /** what a tap on the map sets, or nothing */
  pickOn?: string | null;
  onPick?: (p: LatLng) => void;
  /** where to look before there is any point (the visitor's area) */
  centre?: LatLng | null;
}

const pin = (cls: string, text = '') => L.divIcon({ className: '', html: `<div class="rd-pin ${cls}">${text}</div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

export const RideMap: React.FC<Props> = ({ pickup, stops, drop, path, cars, driver, searching, pickOn, onPick, centre }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marks = useRef<L.LayerGroup | null>(null);
  const fleet = useRef<L.LayerGroup | null>(null);
  const me = useRef<L.Marker | null>(null);
  const picker = useRef(onPick);
  picker.current = onPick;
  const pickRef = useRef(pickOn);
  pickRef.current = pickOn;
  const framed = useRef('');

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: false, worldCopyJump: true, attributionControl: true }).setView([20.6, 78.9], 4);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(m);
    fleet.current = L.layerGroup().addTo(m);
    marks.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => {
      if (pickRef.current) picker.current?.({ lat: Math.round(e.latlng.lat * 1e6) / 1e6, lng: Math.round(e.latlng.lng * 1e6) / 1e6 });
    });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
  }, []);

  // the visitor's area, before any place is chosen
  useEffect(() => {
    const m = map.current;
    if (m && centre && !pickup && !drop) m.setView([centre.lat, centre.lng], 14);
  }, [centre, pickup, drop]);

  // pickup, stops, drop and the route; the map frames them when they change
  useEffect(() => {
    const m = map.current, g = marks.current;
    if (!m || !g) return;
    g.clearLayers();
    if (path && path.length > 1) {
      L.polyline(path.map((p) => [p.lat, p.lng] as [number, number]), { color: '#1668E3', weight: 9, opacity: 0.16 }).addTo(g);
      L.polyline(path.map((p) => [p.lat, p.lng] as [number, number]), { color: '#1668E3', weight: 4.5, opacity: 0.9 }).addTo(g);
    }
    if (pickup) {
      L.marker([pickup.lat, pickup.lng], { icon: pin('is-pickup'), keyboard: false }).addTo(g);
      if (searching) L.marker([pickup.lat, pickup.lng], { icon: L.divIcon({ className: '', html: '<div class="rd-radar"></div>', iconSize: [200, 200], iconAnchor: [100, 100] }), interactive: false }).addTo(g);
    }
    stops.forEach((s, i) => L.marker([s.lat, s.lng], { icon: pin('is-stop', String(i + 1)), keyboard: false }).addTo(g));
    if (drop) L.marker([drop.lat, drop.lng], { icon: pin('is-drop'), keyboard: false }).addTo(g);
    const pts = [pickup, ...stops, drop].filter(Boolean) as LatLng[];
    const key = JSON.stringify(pts) + (path?.length || 0);
    if (pts.length && key !== framed.current) {
      framed.current = key;
      if (pts.length === 1) m.setView([pts[0]!.lat, pts[0]!.lng], 15, { animate: true });
      else m.fitBounds(L.latLngBounds((path && path.length > 1 ? path : pts).map((p) => [p.lat, p.lng] as [number, number])), { padding: [48, 48], maxZoom: 16, animate: true });
    }
  }, [pickup, stops, drop, path, searching]);

  // the free cars nearby
  useEffect(() => {
    const g = fleet.current;
    if (!g) return;
    g.clearLayers();
    if (driver) return;
    (cars || []).forEach((c) => L.marker([c.lat, c.lng], { icon: L.divIcon({ className: '', html: carIconHtml(c.wheels, c.heading), iconSize: [28, 28], iconAnchor: [14, 14] }), interactive: false, keyboard: false }).addTo(g));
  }, [cars, driver]);

  // the driver on the way (moves smoothly to each new place)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!driver) { me.current?.remove(); me.current = null; return; }
    const icon = L.divIcon({ className: 'rd-driver-mk', html: carIconHtml(driver.wheels ?? 4, driver.heading ?? 0, true), iconSize: [28, 28], iconAnchor: [14, 14] });
    if (!me.current) me.current = L.marker([driver.lat, driver.lng], { icon, zIndexOffset: 1000, interactive: false }).addTo(m);
    else { me.current.setIcon(icon); me.current.setLatLng([driver.lat, driver.lng]); }
  }, [driver]);

  return <div ref={box} className={`rd-map${pickOn ? ' is-picking' : ''}`} data-testid="ride-map" />;
};
