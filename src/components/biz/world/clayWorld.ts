import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import world from 'world-atlas/countries-110m.json';

/**
 * The business landing's hero world (three.js): a bright clay Earth in the style of the TripGalileo
 * brand film, with clay models of the world's best-loved places standing where they really are
 * (Mount Fuji and a torii gate, the Eiffel Tower, the Taj Mahal, Santorini, the Pyramids…), paper planes
 * flying routes between them, puffy clouds, and a gentle turn you can drag.
 *
 * Everything is made here from simple shapes (no model files to download); colours are bright and soft,
 * like modelling clay. The page asks it to face a place (focus) for the "live automation" story.
 */

const DEG = Math.PI / 180;
const R = 1;

export interface Landmark { key: string; name: string; country: string; lat: number; lon: number }
export const LANDMARKS: Landmark[] = [
  { key: 'fuji', name: 'Mount Fuji & Kyoto', country: 'Japan', lat: 35.36, lon: 138.73 },
  { key: 'eiffel', name: 'Eiffel Tower', country: 'Paris, France', lat: 48.86, lon: 2.29 },
  { key: 'taj', name: 'Taj Mahal', country: 'Agra, India', lat: 27.17, lon: 78.04 },
  { key: 'santorini', name: 'Santorini', country: 'Greece', lat: 36.39, lon: 25.46 },
  { key: 'pyramids', name: 'Pyramids of Giza', country: 'Egypt', lat: 29.98, lon: 31.13 },
  { key: 'burj', name: 'Burj Khalifa', country: 'Dubai, UAE', lat: 25.2, lon: 55.27 },
  { key: 'maldives', name: 'Maldives', country: 'Water villas', lat: 3.2, lon: 73.22 },
  { key: 'balloon', name: 'Cappadocia', country: 'Türkiye', lat: 38.64, lon: 34.83 },
  { key: 'opera', name: 'Sydney Opera House', country: 'Australia', lat: -33.86, lon: 151.21 },
  { key: 'liberty', name: 'Statue of Liberty', country: 'New York, USA', lat: 40.69, lon: -74.04 },
  { key: 'bali', name: 'Bali', country: 'Indonesia', lat: -8.4, lon: 115.19 },
  { key: 'rio', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.95, lon: -43.21 }
];

/** routes the paper planes fly (from → to), over and over */
const ROUTES: [string, string][] = [
  ['taj', 'fuji'], ['taj', 'santorini'], ['burj', 'eiffel'], ['taj', 'maldives'], ['eiffel', 'liberty'], ['fuji', 'opera'], ['burj', 'bali'], ['eiffel', 'rio']
];

// ---------------------------------------------------------------- clay
const clay = (color: string, rough = 0.62) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
const C = {
  white: clay('#FFFFFF'), cream: clay('#FFF4DC'), sand: clay('#F3C77A'), sandDark: clay('#E2A85A'),
  red: clay('#FF4D4D'), redDark: clay('#D93A3A'), black: clay('#3A3550'), pink: clay('#FFB3D1'), pinkHi: clay('#FF8CC0'),
  bronze: clay('#E39A4E'), gold: clay('#FFC94A', 0.45), blue: clay('#2F7BFF'), sky: clay('#7CC8FF'), teal: clay('#2FD5C5'),
  palm: clay('#3BCB7F'), trunk: clay('#B8794A'), glass: clay('#BFD9FF', 0.3), purple: clay('#7B6FE0'), lilac: clay('#B5A8FF'),
  orange: clay('#FF8A3D'), yellow: clay('#FFD84D'), snow: clay('#FFFFFF', 0.8), rock: clay('#9B8FB8'), green: clay('#5FD38A'),
  copper: clay('#6FD3B5')
};

const box = (w: number, h: number, d: number, m: THREE.Material, y = 0) => {
  const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  g.position.y = y + h / 2;
  return g;
};
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, y = 0, seg = 18) => {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  g.position.y = y + h / 2;
  return g;
};
const ball = (r: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 20) => {
  const g = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7)), m);
  g.position.set(x, y, z);
  return g;
};
const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
const group = (...items: THREE.Object3D[]) => { const g = new THREE.Group(); items.forEach((i) => g.add(i)); return g; };

// ---------------------------------------------------------------- the places (1 unit ≈ the model's height)
function fuji() {
  const mount = cyl(0.06, 0.7, 0.75, C.lilac, 0, 24);
  const cap = cyl(0.06, 0.26, 0.28, C.snow, 0.47, 24);
  const torii = group(
    at(cyl(0.035, 0.04, 0.5, C.red), 0.32, 0, 0.55), at(cyl(0.035, 0.04, 0.5, C.red), 0.62, 0, 0.55),
    at(box(0.46, 0.05, 0.08, C.redDark), 0.47, 0.5, 0.55), at(box(0.4, 0.04, 0.06, C.red), 0.47, 0.4, 0.55)
  );
  const sakura = group(at(cyl(0.025, 0.035, 0.28, C.trunk), -0.55, 0, 0.45), ball(0.17, C.pink, -0.55, 0.36, 0.45, 14), ball(0.12, C.pinkHi, -0.45, 0.44, 0.52, 12), ball(0.11, C.pink, -0.66, 0.42, 0.38, 12));
  return group(mount, cap, torii, sakura);
}
function eiffel() {
  const g = new THREE.Group();
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.34, 0.5, 4, 1, true), C.bronze);
  legs.position.y = 0.25;
  legs.rotation.y = Math.PI / 4;
  const deck1 = box(0.34, 0.05, 0.34, C.sandDark, 0.32);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.45, 4), C.bronze);
  mid.position.y = 0.6; mid.rotation.y = Math.PI / 4;
  const deck2 = box(0.15, 0.04, 0.15, C.sandDark, 0.62);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.03, 0.3, 4), C.bronze);
  top.position.y = 0.95;
  // the arch between the legs
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 20, Math.PI), C.sandDark);
  arch.position.set(0, 0.02, 0.17);
  g.add(legs, deck1, mid, deck2, top, arch);
  return g;
}
function taj() {
  const base = box(0.9, 0.08, 0.9, C.cream);
  const body = box(0.5, 0.32, 0.5, C.white, 0.08);
  const drum = cyl(0.17, 0.17, 0.1, C.white, 0.4);
  const dome = ball(0.2, C.white, 0, 0.56, 0);
  const finial = cyl(0.008, 0.015, 0.14, C.gold, 0.74);
  const door = box(0.16, 0.2, 0.02, C.lilac, 0.1); door.position.z = 0.26;
  const g = group(base, body, drum, dome, finial, door);
  for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) {
    g.add(at(cyl(0.035, 0.04, 0.5, C.white), x, 0.08, z), ball(0.05, C.white, x, 0.62, z));
  }
  for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) g.add(ball(0.07, C.white, x, 0.45, z));
  return g;
}
function santorini() {
  const g = group(box(0.5, 0.3, 0.42, C.white), box(0.28, 0.22, 0.3, C.white, 0.3), ball(0.13, C.blue, 0.02, 0.52, 0));
  g.add(at(box(0.07, 0.11, 0.02, C.sky), -0.12, 0.08, 0.22), at(box(0.07, 0.11, 0.02, C.sky), 0.1, 0.08, 0.22));
  g.add(at(box(0.3, 0.2, 0.3, C.white), 0.42, -0.0, -0.18), ball(0.1, C.blue, 0.42, 0.22, -0.18), at(cyl(0.008, 0.008, 0.12, C.gold), 0.02, 0.62, 0));
  const pool = box(0.34, 0.03, 0.2, C.teal); pool.position.set(-0.34, 0, 0.3);
  g.add(pool);
  return g;
}
function pyramids() {
  const p = (s: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s * 0.72, s, 4), C.sand);
    m.position.set(x, s / 2, z); m.rotation.y = Math.PI / 4;
    return m;
  };
  return group(p(0.8, 0, 0), p(0.55, 0.55, 0.32), p(0.38, -0.5, 0.4), at(box(0.12, 0.16, 0.3, C.sandDark), 0.1, 0, 0.62));
}
function burj() {
  const g = new THREE.Group();
  const tiers = [[0.2, 0.45], [0.15, 0.4], [0.1, 0.35], [0.06, 0.3]];
  let y = 0;
  for (const [r, h] of tiers) { g.add(cyl(r * 0.85, r, h, C.glass, y, 6)); y += h; }
  g.add(cyl(0.004, 0.03, 0.3, C.white, y, 6));
  return g;
}
function maldives() {
  const water = cyl(0.55, 0.55, 0.02, C.teal, 0, 28);
  const sand = cyl(0.28, 0.32, 0.06, C.sand, 0.02, 20);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.55, 8), C.trunk);
  trunk.position.set(-0.05, 0.33, 0); trunk.rotation.z = 0.25;
  const leaves = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 6), C.palm);
    leaf.scale.set(1, 0.18, 0.4);
    leaf.position.set(Math.cos(i * 1.05) * 0.16, 0, Math.sin(i * 1.05) * 0.16);
    leaf.rotation.y = -i * 1.05;
    leaf.rotation.z = -0.35;
    leaves.add(leaf);
  }
  leaves.position.set(-0.13, 0.6, 0);
  const hut = group(box(0.22, 0.12, 0.2, C.cream, 0.1), at(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 4), C.orange), 0, 0.29, 0));
  (hut.children[1] as THREE.Mesh).rotation.y = Math.PI / 4;
  hut.position.set(0.32, 0, 0.18);
  for (const [x, z] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) hut.add(at(cyl(0.012, 0.012, 0.1, C.trunk), x, 0, z));
  return group(water, sand, trunk, leaves, hut);
}
function balloon() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), C.orange);
  top.scale.set(1, 1.15, 1); top.position.y = 0.95;
  const band = new THREE.Mesh(new THREE.SphereGeometry(0.305, 24, 4, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), C.yellow);
  band.scale.set(1, 1.15, 1); band.position.y = 0.95;
  const band2 = new THREE.Mesh(new THREE.SphereGeometry(0.306, 24, 4, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.12), C.red);
  band2.scale.set(1, 1.15, 1); band2.position.y = 0.95;
  const basket = box(0.12, 0.09, 0.12, C.trunk, 0.48);
  g.add(top, band, band2, basket);
  for (const [x, z] of [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2), C.black);
    rope.position.set(x * 1.6, 0.66, z * 1.6);
    g.add(rope);
  }
  // fairy-chimney rocks below
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 12), C.sand), -0.3, 0.17, 0.1), at(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 12), C.sandDark), 0.28, 0.13, 0.2));
  return g;
}
function bigben() {
  const g = group(box(0.22, 0.7, 0.22, C.sandDark), box(0.26, 0.2, 0.26, C.sand, 0.7));
  for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), C.white);
    face.position.set(Math.sin(r) * 0.132, 0.8, Math.cos(r) * 0.132);
    face.rotation.y = r;
    g.add(face);
  }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 4), C.copper);
  spire.position.y = 1.06; spire.rotation.y = Math.PI / 4;
  g.add(spire, at(box(0.5, 0.22, 0.3, C.sand), 0.34, 0, 0));
  return g;
}
function opera() {
  const g = group(box(0.9, 0.08, 0.5, C.sand));
  const shell = (s: number, x: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 12, 0, Math.PI, 0, Math.PI / 2), C.white);
    m.scale.set(0.55, 1.5, 1);
    m.rotation.y = -Math.PI / 2;
    m.position.set(x, 0.08, 0);
    return m;
  };
  g.add(shell(0.26, -0.28), shell(0.22, 0.02), shell(0.17, 0.27));
  g.add(at(cyl(0.6, 0.6, 0.02, C.sky, 0, 24), 0, -0.02, 0.1));
  g.children[g.children.length - 1].position.y = -0.02;
  return g;
}
function liberty() {
  const g = group(box(0.34, 0.22, 0.34, C.sand), box(0.24, 0.12, 0.24, C.sandDark, 0.22));
  g.add(cyl(0.07, 0.11, 0.42, C.copper, 0.34), ball(0.065, C.copper, 0, 0.82, 0));
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28), C.copper);
  arm.position.set(0.08, 0.86, 0); arm.rotation.z = -0.25;
  const flame = ball(0.05, C.yellow, 0.12, 1.02, 0);
  flame.scale.set(1, 1.4, 1);
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 6), C.copper);
    const a = (i / 4 - 0.5) * 1.6;
    spike.position.set(Math.sin(a) * 0.07, 0.88 + Math.cos(a) * 0.05, 0);
    spike.rotation.z = -a;
    g.add(spike);
  }
  g.add(arm, flame);
  return g;
}
function bali() {
  const gate = (x: number) => {
    const half = new THREE.Group();
    let y = 0;
    for (const w of [0.2, 0.17, 0.14, 0.11, 0.08, 0.05]) { half.add(box(w, 0.1, 0.16, C.orange, y)); y += 0.1; }
    half.position.x = x;
    return half;
  };
  const steps = group(box(0.5, 0.05, 0.3, C.sandDark), box(0.4, 0.05, 0.24, C.sand, 0.05));
  const g = group(steps, gate(-0.15), gate(0.15));
  g.children[1].position.y = 0.1; g.children[2].position.y = 0.1;
  g.add(at(cyl(0.02, 0.03, 0.4, C.trunk), 0.42, 0, 0.1), ball(0.16, C.palm, 0.42, 0.45, 0.1, 12));
  return g;
}
function alps() {
  const peak = (h: number, r: number, x: number, z: number) => group(at(new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), C.rock), x, h / 2, z), at(new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7), C.snow), x, h * 0.79, z));
  const chalet = group(box(0.16, 0.12, 0.14, C.trunk), at(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 4), C.red), 0, 0.17, 0));
  (chalet.children[1] as THREE.Mesh).rotation.y = Math.PI / 4;
  chalet.position.set(0.36, 0, 0.36);
  return group(peak(0.85, 0.36, 0, 0), peak(0.6, 0.28, -0.36, 0.22), peak(0.5, 0.24, 0.34, -0.2), chalet);
}
function rio() {
  const hill = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), C.green);
  hill.scale.set(1, 1.3, 1);
  const body = cyl(0.04, 0.06, 0.26, C.white, 0.46);
  const arms = box(0.36, 0.04, 0.05, C.white, 0.66);
  const head = ball(0.04, C.white, 0, 0.76, 0);
  return group(hill, body, arms, head);
}
const BUILD: Record<string, () => THREE.Group> = { fuji, eiffel, taj, santorini, pyramids, burj, maldives, balloon, bigben, opera, liberty, bali, alps, rio };

function paperPlane() {
  const shape = new THREE.BufferGeometry();
  // a folded paper plane: two wings meeting at the keel
  const v = new Float32Array([0, 0, 0.5, -0.32, 0.05, -0.3, 0, -0.06, -0.24, 0, 0, 0.5, 0, -0.06, -0.24, 0.32, 0.05, -0.3]);
  shape.setAttribute('position', new THREE.BufferAttribute(v, 3));
  shape.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.55, side: THREE.DoubleSide });
  const plane = new THREE.Mesh(shape, m);
  const keel = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, 0, -0.06, -0.24, 0, -0.14, -0.2]), 3)), new THREE.MeshStandardMaterial({ color: '#E7E3FF', roughness: 0.6, side: THREE.DoubleSide }));
  keel.geometry.computeVertexNormals();
  return group(plane, keel);
}
function cloud() {
  const m = C.white;
  return group(ball(0.22, m, 0, 0, 0, 14), ball(0.17, m, 0.24, -0.04, 0.02, 14), ball(0.15, m, -0.23, -0.05, 0, 14), ball(0.13, m, 0.1, 0.1, -0.06, 12));
}

// ---------------------------------------------------------------- the Earth
const vec = (lat: number, lon: number, r = R) => {
  const phi = (90 - lat) * DEG, th = (lon + 180) * DEG;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
};

/** the land drawn on an equirectangular canvas: bright clay sand on a turquoise sea, soft at the edges */
function earthTextures() {
  const W = 2048, H = 1024;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const x = cv.getContext('2d')!, b = bump.getContext('2d')!;
  const sea = x.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#9FE3FF'); sea.addColorStop(0.5, '#38B6FF'); sea.addColorStop(1, '#9FE3FF');
  x.fillStyle = sea; x.fillRect(0, 0, W, H);
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
  const fc = feature(topo, topo.objects.countries) as unknown as { features: Feature<Polygon | MultiPolygon>[] };
  const px = (lon: number, lat: number): [number, number] => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    for (const f of fc.features) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      for (const poly of polys) for (const ring of poly) {
        let prev: number | null = null;
        ring.forEach(([lon, lat], i) => {
          // a ring crossing the date line would smear across the map: break it there
          if (prev !== null && Math.abs(lon - prev) > 180) { ctx.moveTo(...px(lon, lat)); prev = lon; return; }
          const [a, c] = px(lon, lat);
          if (i === 0) ctx.moveTo(a, c); else ctx.lineTo(a, c);
          prev = lon;
        });
      }
    }
  };
  // shallow water around the coasts, then the land
  x.save(); x.filter = 'blur(10px)'; x.fillStyle = 'rgba(160, 245, 255, 0.85)'; draw(x); x.fill('evenodd'); x.lineWidth = 16; x.strokeStyle = 'rgba(160,245,255,0.7)'; x.stroke(); x.restore();
  const land = x.createLinearGradient(0, 0, 0, H);
  land.addColorStop(0, '#FFFFFF'); land.addColorStop(0.12, '#EAF7E8'); land.addColorStop(0.28, '#B9F0A8'); land.addColorStop(0.42, '#FFE6A3');
  land.addColorStop(0.55, '#8FE3A0'); land.addColorStop(0.7, '#FFD98A'); land.addColorStop(0.86, '#EAF7E8'); land.addColorStop(1, '#FFFFFF');
  x.fillStyle = land; draw(x); x.fill('evenodd');
  x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,0.55)'; draw(x); x.stroke();
  b.save(); b.filter = 'blur(6px)'; b.fillStyle = '#fff'; draw(b); b.fill('evenodd'); b.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const bt = new THREE.CanvasTexture(bump);
  return { map: t, bump: bt };
}

/** the Earth's turn (about its axis) that brings this longitude to the front */
const yawFacing = (lon: number) => {
  const p = vec(0, lon);
  return -Math.atan2(p.x, p.z);
};

export interface ClayWorldOptions { reducedMotion: boolean; onHover?: (l: Landmark | null, x: number, y: number) => void }

export class ClayWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private spin = new THREE.Group();     // turns with the Earth
  private planes: { obj: THREE.Group; curve: THREE.QuadraticBezierCurve3; t: number; speed: number; trail: THREE.Line }[] = [];
  private clouds: { obj: THREE.Group; lat: number; lon: number; speed: number }[] = [];
  private marks: { l: Landmark; obj: THREE.Group; base: number }[] = [];
  private pulse: THREE.Mesh;
  private raf = 0;
  private running = false;
  private yaw = yawFacing(78); private pitch = 16 * DEG;
  private vYaw = 0; private targetYaw: number | null = null; private targetPitch = 16 * DEG;
  private drag: { x: number; y: number; yaw: number; pitch: number } | null = null;
  private last = performance.now();
  private hovered: Landmark | null = null;
  private ray = new THREE.Raycaster();
  private focusKey = '';

  constructor(private host: HTMLElement, private opts: ClayWorldOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    host.appendChild(this.renderer.domElement);
    this.camera.position.set(0, 0, 5.2);

    // soft studio light, like the clay film
    this.scene.add(new THREE.HemisphereLight('#FFFFFF', '#B9AEFF', 1.55));
    const key = new THREE.DirectionalLight('#FFF3DE', 2.1); key.position.set(-3, 4, 5); this.scene.add(key);
    const rim = new THREE.DirectionalLight('#9FD8FF', 1.1); rim.position.set(4, -1, -3); this.scene.add(rim);

    const { map, bump } = earthTextures();
    const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.78, metalness: 0 }));
    this.spin.add(earth);

    // the halo
    const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 64, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false,
      uniforms: { c: { value: new THREE.Color('#8FD3FF') } },
      vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 c; varying vec3 n; void main(){ float i = pow(0.72 - dot(n, vec3(0.0,0.0,1.0)), 2.6); gl_FragColor = vec4(c, clamp(i,0.0,1.0)*0.9); }'
    }));
    this.scene.add(halo);

    // the places, standing up from the ground (toy-world scale)
    for (const l of LANDMARKS) {
      const model = BUILD[l.key]();
      model.scale.setScalar(0.19);
      const holder = new THREE.Group();
      holder.add(model);
      const p = vec(l.lat, l.lon, R * 0.995);
      holder.position.copy(p);
      holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
      model.rotation.y = Math.random() * Math.PI * 2;
      holder.userData.landmark = l;
      this.spin.add(holder);
      this.marks.push({ l, obj: holder, base: 0.19 });
    }

    // the "new enquiry" ring that pulses where the page points
    this.pulse = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.075, 40), new THREE.MeshBasicMaterial({ color: '#FFD84D', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.pulse.visible = false;
    this.spin.add(this.pulse);

    // paper planes on their routes
    const byKey = Object.fromEntries(LANDMARKS.map((l) => [l.key, l]));
    ROUTES.forEach(([a, b], i) => {
      const A = vec(byKey[a].lat, byKey[a].lon, R * 1.02), B = vec(byKey[b].lat, byKey[b].lon, R * 1.02);
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const lift = 1 + 0.35 + A.distanceTo(B) * 0.18;
      mid.normalize().multiplyScalar(R * lift);
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      const pts = curve.getPoints(80);
      const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: ['#FF8A3D', '#7B6FE0', '#FF4D9A', '#2FB8FF'][i % 4], dashSize: 0.03, gapSize: 0.025, transparent: true, opacity: 0.9 }));
      trail.computeLineDistances();
      trail.geometry.setDrawRange(0, 0);
      this.spin.add(trail);
      const obj = paperPlane();
      obj.scale.setScalar(0.085);
      this.spin.add(obj);
      this.planes.push({ obj, curve, t: (i * 0.37) % 1, speed: 0.07 + (i % 3) * 0.015, trail });
    });

    // puffy clouds drifting around
    for (let i = 0; i < 9; i++) {
      const obj = cloud();
      obj.scale.setScalar(0.12 + (i % 3) * 0.03);
      this.spin.add(obj);
      this.clouds.push({ obj, lat: -50 + ((i * 37) % 100), lon: (i * 71) % 360 - 180, speed: 2 + (i % 4) });
    }

    this.scene.add(this.spin);
    this.resize();
    this.bind();
  }

  private bind() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', this.down);
    window.addEventListener('pointermove', this.move);
    window.addEventListener('pointerup', this.up);
    el.addEventListener('pointerleave', () => this.setHover(null, 0, 0));
    window.addEventListener('resize', this.resize);
  }
  private down = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return; // phones scroll the page; the world turns by itself
    this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
    this.targetYaw = null;
  };
  private move = (e: PointerEvent) => {
    if (this.drag) {
      const nyaw = this.drag.yaw + (e.clientX - this.drag.x) * 0.006;
      this.vYaw = (nyaw - this.yaw) * 0.5;
      this.yaw = nyaw;
      this.targetPitch = this.pitch = Math.max(-0.95, Math.min(0.7, this.drag.pitch + (e.clientY - this.drag.y) * 0.004));
      return;
    }
    const r = this.renderer.domElement.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.intersectObjects(this.marks.map((m) => m.obj), true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.landmark) o = o.parent;
    this.setHover(o ? (o.userData.landmark as Landmark) : null, e.clientX - r.left, e.clientY - r.top);
  };
  private up = () => { this.drag = null; };
  private setHover(l: Landmark | null, x: number, y: number) {
    if (l === this.hovered && !l) return;
    this.hovered = l;
    this.renderer.domElement.style.cursor = l ? 'pointer' : this.drag ? 'grabbing' : 'grab';
    this.opts.onHover?.(l, x, y);
  }

  resize = () => {
    const w = this.host.clientWidth || 600, h = this.host.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    // keep the whole world (and its planes) in view on narrow screens
    this.camera.position.z = w / h < 0.9 ? 6.4 : 5.2;
    this.camera.updateProjectionMatrix();
  };

  /** turn the world to face a place and pulse there (the hero's "new enquiry") */
  focus(key: string) {
    const l = LANDMARKS.find((x) => x.key === key);
    if (!l) return;
    this.focusKey = key;
    // the Earth's yaw that brings this longitude to the front
    let t = yawFacing(l.lon);
    while (t - this.yaw > Math.PI) t -= Math.PI * 2;
    while (t - this.yaw < -Math.PI) t += Math.PI * 2;
    this.targetYaw = t;
    // and tip it so the place stands near the top of the Earth: its model is seen from the side, not from above
    this.targetPitch = Math.max(-0.95, Math.min(0.5, (l.lat - 46) * DEG));
    const p = vec(l.lat, l.lon, R * 1.004);
    this.pulse.position.copy(p);
    this.pulse.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize());
    this.pulse.visible = true;
  }

  /** where a place is on screen (px in the host), or null when it is behind the Earth */
  screenOf(key: string): { x: number; y: number } | null {
    const m = this.marks.find((x) => x.l.key === key);
    if (!m) return null;
    const p = m.obj.getWorldPosition(new THREE.Vector3());
    if (p.clone().normalize().dot(this.camera.position.clone().sub(p).normalize()) < 0.15) return null;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt, now / 1000);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private step(dt: number, t: number) {
    const slow = this.opts.reducedMotion ? 0.25 : 1;
    if (!this.drag) {
      if (this.targetYaw !== null) {
        this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 1.6);
        if (Math.abs(this.targetYaw - this.yaw) < 0.002) this.targetYaw = null;
      } else {
        this.yaw += 0.06 * slow * dt + this.vYaw;
        this.vYaw *= 0.94;
        if (Math.abs(this.vYaw) < 0.0005) this.vYaw = 0;
      }
      this.pitch += (this.targetPitch - this.pitch) * Math.min(1, dt * (this.targetYaw !== null ? 1.6 : 0.4));
    }
    this.spin.rotation.set(this.pitch, this.yaw, 0, 'XYZ');

    // the places bob gently; the one in focus grows a little
    this.marks.forEach((m, i) => {
      const s = m.l.key === this.focusKey ? 0.27 : this.hovered?.key === m.l.key ? 0.24 : m.base;
      const cur = m.obj.children[0].scale.x;
      m.obj.children[0].scale.setScalar(cur + (s - cur) * Math.min(1, dt * 6));
      m.obj.children[0].position.y = Math.sin(t * 1.4 + i) * 0.006 * slow;
    });
    if (this.pulse.visible) {
      const k = (t * 0.8) % 1;
      this.pulse.scale.setScalar(1 + k * 2.4);
      (this.pulse.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    for (const p of this.planes) {
      p.t += p.speed * dt * slow;
      if (p.t > 1.25) p.t = 0;
      const u = Math.min(1, p.t);
      const pos = p.curve.getPoint(u);
      const ahead = p.curve.getPoint(Math.min(1, u + 0.01));
      p.obj.position.copy(pos);
      p.obj.up.copy(pos.clone().normalize());
      p.obj.lookAt(this.spin.localToWorld(ahead.clone()));
      p.obj.visible = p.t < 1;
      const n = 81;
      // the trail draws behind the plane, then fades out after it lands
      p.trail.geometry.setDrawRange(0, Math.floor(u * n));
      (p.trail.material as THREE.LineDashedMaterial).opacity = p.t < 1 ? 0.9 : Math.max(0, 0.9 - (p.t - 1) * 3.6);
    }
    for (const c of this.clouds) {
      c.lon += c.speed * dt * slow;
      const p = vec(c.lat, c.lon, R * 1.14);
      c.obj.position.copy(p);
      c.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
    window.removeEventListener('resize', this.resize);
    this.renderer.domElement.remove();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
  }
}

// ---------------------------------------------------------------------------------------------------
// The little planet: the same clay Earth rising at the bottom of the hero like a tiny planet, the
// world's favourite places standing on its edge (seen from the side, like a skyline) as it rolls by,
// clay trees between them, paper planes hopping from place to place, and clouds drifting over.

/** a small clay tree */
function tree(tint: string) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 10), clay('#C9925E'));
  trunk.position.y = 0.2;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), clay(tint));
  top.position.y = 0.62; top.scale.set(1, 1.2, 1);
  g.add(trunk, top);
  return g;
}

export interface PlanetMark { l: Landmark; x: number; y: number }

export class ClayPlanet {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  private wheel = new THREE.Group();   // the planet, rolling about the axis that points at you
  private sky = new THREE.Group();     // planes and clouds (they keep their own pace)
  private marks: { l: Landmark; obj: THREE.Group; angle: number }[] = [];
  private planes: { obj: THREE.Group; curve: THREE.QuadraticBezierCurve3; t: number; speed: number; trail: THREE.Line }[] = [];
  private clouds: { obj: THREE.Group; a: number; r: number; z: number; speed: number }[] = [];
  private roll = 0; private vRoll = 0;
  private drag: { x: number; roll: number } | null = null;
  private raf = 0; private running = false; private last = performance.now();
  private hovered: Landmark | null = null;
  private ray = new THREE.Raycaster();
  private static TILT = 18 * DEG; // the ring of places leans a little towards you, so their feet show

  constructor(private host: HTMLElement, private opts: ClayWorldOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    host.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight('#FFFFFF', '#C9BEFF', 1.6));
    const sun = new THREE.DirectionalLight('#FFE7C2', 2.3); sun.position.set(-4, 5, 4); this.scene.add(sun);
    const rim = new THREE.DirectionalLight('#9FD8FF', 1.2); rim.position.set(5, 1, -2); this.scene.add(rim);

    const { map, bump } = earthTextures();
    const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.78, metalness: 0 }));
    earth.rotation.set(0.5, -1.6, 0); // show Asia, Africa and Europe on the face
    this.wheel.add(earth);

    // the planet's glow
    const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 96, 64), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false,
      uniforms: { c: { value: new THREE.Color('#9AD8FF') } },
      vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 c; varying vec3 n; void main(){ float i = pow(0.75 - dot(n, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(c, clamp(i,0.0,1.0)*0.85); }'
    }));
    this.scene.add(halo);

    const ring = (a: number, r = R) => new THREE.Vector3(Math.sin(a) * Math.cos(ClayPlanet.TILT) * r, Math.cos(a) * Math.cos(ClayPlanet.TILT) * r, Math.sin(ClayPlanet.TILT) * r);
    const stand = (obj: THREE.Object3D, a: number, r = R * 0.995) => {
      const p = ring(a, r);
      obj.position.copy(p);
      obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    };

    // the places, evenly round the ring, each turned to show its best side
    LANDMARKS.forEach((l, i) => {
      const a = (i / LANDMARKS.length) * Math.PI * 2;
      const model = BUILD[l.key]();
      model.scale.setScalar(0.2);
      model.rotation.y = 0.5;
      const holder = new THREE.Group();
      holder.add(model);
      holder.userData.landmark = l;
      stand(holder, a);
      this.wheel.add(holder);
      this.marks.push({ l, obj: holder, angle: a });
    });
    // clay trees between them
    const tints = ['#7FD88A', '#A6E77A', '#5CC98E', '#FFB3D1', '#9BE3C2'];
    for (let i = 0; i < 48; i++) {
      const a = ((i + 0.5) / 48) * Math.PI * 2 + Math.sin(i * 7.3) * 0.03;
      if (i % 4 === 1) continue; // leave room round each place
      const t = tree(tints[i % tints.length]);
      t.scale.setScalar(0.045 + ((i * 13) % 5) * 0.006);
      stand(t, a);
      t.position.z += (i % 2 ? 0.03 : -0.03);
      this.wheel.add(t);
    }

    // paper planes hop to the place three stops along
    LANDMARKS.forEach((_, i) => {
      if (i % 2) return;
      const a0 = (i / LANDMARKS.length) * Math.PI * 2, a1 = ((i + 3) / LANDMARKS.length) * Math.PI * 2;
      const A = ring(a0, R * 1.05), B = ring(a1, R * 1.05);
      const mid = ring((a0 + a1) / 2, R * 1.42);
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), new THREE.LineDashedMaterial({ color: ['#FF8A3D', '#7B6FE0', '#FF4D9A', '#2FB8FF'][(i / 2) % 4], dashSize: 0.025, gapSize: 0.02, transparent: true, opacity: 0.9 }));
      trail.computeLineDistances();
      trail.geometry.setDrawRange(0, 0);
      this.wheel.add(trail);
      const obj = paperPlane();
      obj.scale.setScalar(0.07);
      this.wheel.add(obj);
      this.planes.push({ obj, curve, trail, t: (i * 0.29) % 1.3, speed: 0.12 + (i % 3) * 0.02 });
    });

    // clouds over the horizon
    for (let i = 0; i < 9; i++) {
      const obj = cloud();
      obj.scale.setScalar(0.08 + (i % 3) * 0.025);
      this.sky.add(obj);
      this.clouds.push({ obj, a: (i / 9) * Math.PI * 2, r: R * (1.2 + (i % 3) * 0.08), z: 0.15 + (i % 4) * 0.12, speed: 0.025 + (i % 3) * 0.012 });
    }

    this.scene.add(this.wheel, this.sky);
    this.resize();
    const el = this.renderer.domElement;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointerleave', () => this.setHover(null, 0, 0));
    window.addEventListener('pointermove', this.move);
    window.addEventListener('pointerup', this.up);
    window.addEventListener('resize', this.resize);
  }

  private down = (e: PointerEvent) => { if (e.pointerType !== 'touch') this.drag = { x: e.clientX, roll: this.roll }; };
  private up = () => { this.drag = null; };
  private move = (e: PointerEvent) => {
    if (this.drag) {
      const n = this.drag.roll - (e.clientX - this.drag.x) * 0.004;
      this.vRoll = (n - this.roll) * 0.5;
      this.roll = n;
      return;
    }
    const r = this.renderer.domElement.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.marks.map((m) => m.obj), true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.landmark) o = o.parent;
    this.setHover(o ? (o.userData.landmark as Landmark) : null, e.clientX - r.left, e.clientY - r.top);
  };
  private setHover(l: Landmark | null, x: number, y: number) {
    if (l === this.hovered && !l) return;
    this.hovered = l;
    this.renderer.domElement.style.cursor = l ? 'pointer' : 'grab';
    this.opts.onHover?.(l, x, y);
  }

  resize = () => {
    const w = this.host.clientWidth || 1200, h = this.host.clientHeight || 360;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    const d = 3.2, top = R + 0.36;
    // a wide screen shows a long, gentle horizon; a phone a rounder one
    const half = Math.min(0.62, Math.max(0.3, 1.25 / (w / h)));
    this.camera.aspect = w / h;
    this.camera.fov = (2 * Math.atan(half / d)) / DEG;
    this.camera.position.set(0, top - half, d + Math.sin(ClayPlanet.TILT));
    this.camera.lookAt(0, top - half, 0);
    this.camera.updateProjectionMatrix();
  };

  /** the places near the top of the planet right now, where they are on screen */
  onTop(): PlanetMark[] {
    const out: PlanetMark[] = [];
    for (const m of this.marks) {
      const a = Math.atan2(Math.sin(m.angle + this.roll), Math.cos(m.angle + this.roll));
      if (Math.abs(a) > 0.32) continue;
      const p = m.obj.localToWorld(new THREE.Vector3(0, 0.2, 0)).project(this.camera);
      out.push({ l: m.l, x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight });
    }
    return out;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt, now / 1000);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private step(dt: number, t: number) {
    const slow = this.opts.reducedMotion ? 0.2 : 1;
    if (!this.drag) {
      this.roll += 0.075 * slow * dt + this.vRoll;
      this.vRoll *= 0.94;
      if (Math.abs(this.vRoll) < 0.0003) this.vRoll = 0;
    }
    this.wheel.rotation.z = -this.roll;
    this.marks.forEach((m, i) => {
      const k = this.hovered?.key === m.l.key ? 1.25 : 1;
      const c = m.obj.children[0];
      const s = c.scale.x + (0.2 * k - c.scale.x) * Math.min(1, dt * 6);
      c.scale.setScalar(s);
      c.position.y = Math.abs(Math.sin(t * 1.6 + i)) * 0.012 * slow; // a little hop
    });
    for (const p of this.planes) {
      p.t += p.speed * dt * slow;
      if (p.t > 1.3) p.t = 0;
      const u = Math.min(1, p.t);
      const pos = p.curve.getPoint(u);
      p.obj.position.copy(pos);
      p.obj.up.copy(pos.clone().normalize());
      p.obj.lookAt(this.wheel.localToWorld(p.curve.getPoint(Math.min(1, u + 0.01))));
      p.obj.visible = p.t < 1;
      p.trail.geometry.setDrawRange(0, Math.floor(u * 81));
      (p.trail.material as THREE.LineDashedMaterial).opacity = p.t < 1 ? 0.9 : Math.max(0, 0.9 - (p.t - 1) * 3);
    }
    for (const c of this.clouds) {
      c.a += c.speed * dt * slow;
      c.obj.position.set(Math.sin(c.a) * c.r, Math.cos(c.a) * c.r, c.z);
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
    window.removeEventListener('resize', this.resize);
    this.renderer.domElement.remove();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
  }
}
