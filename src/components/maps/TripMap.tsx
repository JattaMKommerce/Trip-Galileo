import React, { useEffect, useRef, useState } from 'react';
import { loadMaps, type Gmaps, type Point } from '../../services/googleMaps';

/**
 * A Google map with the pickup (A), the drop (B), the route between them, and the driver while the
 * trip is on the road. Nothing is shown when maps are off (no key) or Google does not load.
 */
export const TripMap: React.FC<{ pickup?: Point | null; drop?: Point | null; driver?: Point | null; path?: Point[]; height?: number; label?: string }> = ({
  pickup, drop, driver, path, height = 260, label = 'Map of the trip'
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [g, setG] = useState<Gmaps | null>(null);
  const map = useRef<Gmaps | null>(null);
  const marks = useRef<{ a?: Gmaps; b?: Gmaps; d?: Gmaps; line?: Gmaps }>({});
  const fitted = useRef('');

  useEffect(() => {
    let gone = false;
    void loadMaps().then((m) => !gone && setG(m));
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (!g || !box.current) return;
    if (!map.current) {
      map.current = new g.Map(box.current, {
        center: pickup || drop || driver || { lat: 20.59, lng: 78.96 },
        zoom: pickup || drop || driver ? 13 : 4,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false
      });
    }
    const m = map.current;
    const put = (k: 'a' | 'b' | 'd', p: Point | null | undefined, opts: Record<string, unknown>) => {
      if (!p) {
        marks.current[k]?.setMap(null);
        marks.current[k] = undefined;
        return;
      }
      if (marks.current[k]) marks.current[k].setPosition(p);
      else marks.current[k] = new g.Marker({ map: m, position: p, ...opts });
    };
    put('a', pickup, { label: { text: 'A', color: '#fff', fontWeight: '700' }, title: 'Pickup' });
    put('b', drop, { label: { text: 'B', color: '#fff', fontWeight: '700' }, title: 'Drop' });
    put('d', driver, {
      title: 'Your driver',
      zIndex: 10,
      icon: { path: g.SymbolPath.CIRCLE, scale: 9, fillColor: '#5D5699', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 }
    });
    marks.current.line?.setMap(null);
    marks.current.line = path && path.length > 1 ? new g.Polyline({ map: m, path, strokeColor: '#5D5699', strokeOpacity: 0.85, strokeWeight: 5 }) : undefined;

    // fit the map when the places change (not every time the driver moves)
    const key = JSON.stringify([pickup, drop, !!driver, path?.length || 0]);
    if (key !== fitted.current) {
      fitted.current = key;
      const pts = [pickup, drop, driver, ...(path || [])].filter(Boolean) as Point[];
      if (pts.length > 1) {
        const b = new g.LatLngBounds();
        pts.forEach((p) => b.extend(p));
        m.fitBounds(b, 40);
      } else if (pts.length === 1) {
        m.setCenter(pts[0]);
        m.setZoom(14);
      }
    }
  }, [g, pickup, drop, driver, path]);

  if (!g) return null;
  return <div ref={box} className="trip-map" style={{ height }} role="region" aria-label={label} />;
};
