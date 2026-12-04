import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import world from 'world-atlas/countries-110m.json';
import { subsolar } from './sun';

/**
 * The /explore Earth (three.js, WebGL).
 *
 * A satellite Earth (NASA Blue Marble by day, Black Marble city lights by night, a cloud layer from a
 * recent VIIRS day) lit by the real Sun: the day/night line is where it is right now, worked out
 * from the clock. The surface is cut into tiles; each tile is placed twice in the vertex shader, on
 * the sphere and on a flat world map, and uMorph slides between the two. Tiles leave at slightly
 * different moments and fly outward on the way, so tapping the globe breaks it apart and the pieces
 * settle into the map, which keeps the same imagery and the same day and night.
 *
 *   globe: turns by itself, drag to spin, pinch / ctrl-wheel / buttons to zoom, tap → the map
 *   map:   drag to pan, wheel / pinch to zoom, tap a country → onPick(country)
 *
 * Country borders, the gold tour countries, the flight arc and the pins sit on top. The pins are
 * HTML buttons (crisp, tappable, reachable by keyboard) moved here every frame.
 */

type Ring = number[][];
type Mode = 'globe' | 'map' | 'moving';

/** weight: more tours = its label wins a crowded spot; labelW: about how wide its label is (px) */
export interface Pin { el: HTMLElement; country: string; lat: number; lon: number; weight: number; labelW: number }
export interface Layers { clouds: boolean; borders: boolean; night: boolean }
/** parts of the stage covered by panels (px), so the globe and the chosen place stay in the clear */
export interface Insets { left: number; right: number; bottom: number }

export interface SceneOptions {
  tourCountries: Set<string>;
  onPick: (country: string) => void;
  onMode: (mode: 'globe' | 'map') => void;
  onReady?: () => void;
  reducedMotion: boolean;
}

const MAP_HW = 2;                      // the flat map is 4 × 2 (lon -180..180 → x -2..2)
const SPREAD = 0.4;                    // tiles start leaving within the first 40% of the move
const PIECE = 1 - SPREAD;              // …and each takes the rest
const FOV = 35;
const DEG = Math.PI / 180;
const TILE = 15;                       // degrees per tile
const SUB = 6;                         // quads along each side of a tile
const CLOUD_LIFT = 0.007;
const OVER_LIFT = 0.012;               // borders, tour countries and the arc ride above the clouds
export const HOME = { lat: 28.61, lon: 77.21 };   // flights are drawn from New Delhi

const GOLD = new THREE.Color('#E2BC5B');
const GOLD_HI = new THREE.Color('#F4D98E');
const WHITE = new THREE.Color('#FFFFFF');

const sphereAt = (lat: number, lon: number, r = 1) =>
  new THREE.Vector3(r * Math.cos(lat * DEG) * Math.sin(lon * DEG), r * Math.sin(lat * DEG), r * Math.cos(lat * DEG) * Math.cos(lon * DEG));
const flatAt = (lat: number, lon: number) => new THREE.Vector3((lon / 180) * MAP_HW, (lat / 180) * MAP_HW, 0);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rand = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

/* ── tiles ───────────────────────────────────────────────────────────────────────────────── */

const TX = 360 / TILE, TY = 180 / TILE;
const tileOf = (lat: number, lon: number) => {
  const x = clamp(Math.floor((lon + 180) / TILE), 0, TX - 1), y = clamp(Math.floor((lat + 90) / TILE), 0, TY - 1);
  return { delay: rand(y * TX + x) * SPREAD, dir: sphereAt(-90 + (y + 0.5) * TILE, -180 + (x + 0.5) * TILE) };
};

function buildEarthGeometry() {
  const per = (SUB + 1) * (SUB + 1);
  const n = TX * TY * per;
  const pos = new Float32Array(n * 3), flat = new Float32Array(n * 3), dir = new Float32Array(n * 3), delay = new Float32Array(n), uv = new Float32Array(n * 2);
  const index: number[] = [];
  let v = 0;
  for (let ty = 0; ty < TY; ty++) for (let tx = 0; tx < TX; tx++) {
    const { delay: d, dir: dv } = tileOf(-90 + (ty + 0.5) * TILE, -180 + (tx + 0.5) * TILE);
    const base = v;
    for (let j = 0; j <= SUB; j++) for (let i = 0; i <= SUB; i++) {
      const lat = -90 + (ty + j / SUB) * TILE, lon = -180 + (tx + i / SUB) * TILE;
      const s = sphereAt(lat, lon), f = flatAt(lat, lon);
      pos.set([s.x, s.y, s.z], v * 3); flat.set([f.x, f.y, 0], v * 3); dir.set([dv.x, dv.y, dv.z], v * 3);
      delay[v] = d; uv.set([(lon + 180) / 360, (lat + 90) / 180], v * 2);
      v++;
    }
    for (let j = 0; j < SUB; j++) for (let i = 0; i < SUB; i++) {
      const a = base + j * (SUB + 1) + i, b = a + 1, c = a + SUB + 1, e = c + 1;
      index.push(a, b, e, a, e, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aFlat', new THREE.BufferAttribute(flat, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/* ── shaders ─────────────────────────────────────────────────────────────────────────────── */

const MORPH = /* glsl */ `
  uniform float uMorph;
  uniform float uBurst;
  uniform mat4 uRot;
  uniform float uLift;
  attribute vec3 aFlat;
  attribute vec3 aDir;
  attribute float aDelay;
  float easeIO(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  vec3 morphed(out float e, out vec3 sphere) {
    float k = clamp((uMorph - aDelay) / ${PIECE.toFixed(2)}, 0.0, 1.0);
    e = easeIO(k);
    sphere = (uRot * vec4(position * (1.0 + uLift), 1.0)).xyz;
    vec3 d = (uRot * vec4(aDir, 0.0)).xyz;
    float arc = sin(k * 3.14159265);
    vec3 f = aFlat + vec3(0.0, 0.0, uLift * 0.6);
    return mix(sphere, f, e) + (d * 0.5 + vec3(0.0, 0.0, 0.45)) * arc * uBurst;
  }`;

const EARTH_VERT = /* glsl */ `
  ${MORPH}
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWN;
  varying vec3 vWP;
  varying float vE;
  void main() {
    float e; vec3 s;
    vec3 p = morphed(e, s);
    vUv = uv; vN = position; vWN = normalize(s); vWP = p; vE = e;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const LIGHT = /* glsl */ `
  uniform vec3 uSun;          // toward the Sun, Earth's own frame
  uniform float uNightOn;
  // 0 = night, 1 = day, with a soft twilight band
  float daylight(float d) { return mix(1.0, smoothstep(-0.1, 0.06, d), uNightOn); }`;

const EARTH_FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uCloud;
  uniform vec3 uSunW;         // toward the Sun, as the globe is turned now
  uniform float uReady;
  ${LIGHT}
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWN;
  varying vec3 vWP;
  varying float vE;
  void main() {
    float d = dot(normalize(vN), uSun);
    float lit = daylight(d);
    vec3 day = pow(texture2D(uDay, vUv).rgb, vec3(0.92)) * 1.1;
    float water = texture2D(uCloud, vUv).g;
    // the globe is shaded like a ball; the map stays flat and bright
    float shade = mix(mix(0.62, 1.06, smoothstep(-0.05, 0.55, d)), 1.0, max(vE, 1.0 - uNightOn));
    day *= shade;
    vec3 night = texture2D(uNight, vUv).rgb;
    night = night * 1.25 + vec3(0.006, 0.008, 0.02);
    vec3 col = mix(night, day, lit);
    // a warm band along the day/night line
    col += vec3(1.0, 0.42, 0.16) * 0.16 * exp(-pow(d / 0.07, 2.0)) * uNightOn;
    // sun glint on the oceans and a blue rim of air, on the globe only
    vec3 V = normalize(cameraPosition - vWP);
    vec3 N = normalize(vWN);
    float spec = pow(max(dot(N, normalize(normalize(uSunW) + V)), 0.0), 140.0) * water * lit * (1.0 - vE);
    col += vec3(1.0, 0.94, 0.82) * spec * 0.22;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * (1.0 - vE);
    col += vec3(0.32, 0.58, 1.0) * rim * (0.12 + 0.55 * lit);
    col = mix(vec3(0.05, 0.08, 0.19) + vec3(0.3, 0.5, 1.0) * rim * 0.6, col, uReady);
    gl_FragColor = vec4(col, 1.0);
  }`;

const CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uCloud;
  uniform float uShift;
  uniform float uAlpha;
  ${LIGHT}
  varying vec2 vUv;
  varying vec3 vN;
  varying float vE;
  void main() {
    float c = texture2D(uCloud, vUv + vec2(uShift, 0.0)).r;
    float d = dot(normalize(vN), uSun);
    float lit = daylight(d);
    float shade = mix(mix(0.6, 1.0, smoothstep(-0.05, 0.5, d)), 1.0, max(vE, 1.0 - uNightOn));
    vec3 col = mix(vec3(0.05, 0.06, 0.1), vec3(0.97) * shade, lit);
    gl_FragColor = vec4(col, c * mix(0.35, 0.9, lit) * uAlpha);
  }`;

const GLOW_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vVN;
  void main() {
    vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    vVN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const GLOW_FRAG = /* glsl */ `
  uniform vec3 uSunW;
  uniform float uAlpha;
  uniform float uNightOn;
  varying vec3 vN;
  varying vec3 vVN;
  void main() {
    float i = pow(max(0.64 - dot(vVN, vec3(0.0, 0.0, 1.0)), 0.0), 2.3);
    float day = mix(1.0, smoothstep(-0.35, 0.45, dot(vN, normalize(uSunW))), uNightOn);
    vec3 c = mix(vec3(0.12, 0.2, 0.5) * 0.5, vec3(0.38, 0.64, 1.0), day);
    gl_FragColor = vec4(c * i * 1.25 * uAlpha, 1.0);
  }`;

// borders, tour countries and the flight arc: on the sphere or on the map (they hide while it moves)
const OVER_VERT = /* glsl */ `
  uniform float uMorph;
  uniform mat4 uRot;
  uniform float uLift;
  attribute vec3 aFlat;
  attribute float aT;
  varying float vT;
  void main() {
    vec3 s = (uRot * vec4(position * (1.0 + uLift), 1.0)).xyz;
    vec3 p = mix(s, aFlat + vec3(0.0, 0.0, uLift * 0.6), uMorph);
    vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const OVER_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uDash;        // > 0: moving dashes (the flight arc)
  uniform float uTime;
  varying float vT;
  void main() {
    float a = uAlpha;
    if (uDash > 0.0) a *= 0.35 + 0.65 * smoothstep(0.45, 0.55, fract(vT * uDash - uTime * 0.9));
    gl_FragColor = vec4(uColor, a);
  }`;

/* ── countries ───────────────────────────────────────────────────────────────────────────── */

interface Country {
  name: string;
  rings: Ring[][];            // polygons (outer ring + holes) in lon/lat, for picking
  center: { lat: number; lon: number };
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  line: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
}

/** split a lon/lat triangle until no edge is longer than max degrees, so it follows the sphere */
function subdivide(a: number[], b: number[], c: number[], max: number, out: number[][]) {
  const d = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (Math.max(d(a, b), d(b, c), d(c, a)) <= max) { out.push(a, b, c); return; }
  const m = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const ab = m(a, b), bc = m(b, c), ca = m(c, a);
  subdivide(a, ab, ca, max, out); subdivide(ab, b, bc, max, out); subdivide(ca, bc, c, max, out); subdivide(ab, bc, ca, max, out);
}

/** a ring that jumps across the date line would smear across the whole map: leave it out */
const crossesDateLine = (ring: Ring) => ring.some((p, i) => i > 0 && Math.abs(p[0] - ring[i - 1][0]) > 180);

function overGeometry(list: number[][], t?: number[]) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(list.length * 3), fl = new Float32Array(list.length * 3), at = new Float32Array(list.length);
  list.forEach(([lon, lat, h = 0], i) => {
    const s = sphereAt(lat, lon, 1 + h), f = flatAt(lat, lon);
    pos.set([s.x, s.y, s.z], i * 3); fl.set([f.x, f.y, h * 0.8], i * 3); at[i] = t ? t[i] : 0;
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aFlat', new THREE.BufferAttribute(fl, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
  return g;
}

function overMaterial(uniforms: Record<string, THREE.IUniform>, color: THREE.Color, alpha: number, lift: number) {
  return new THREE.ShaderMaterial({
    vertexShader: OVER_VERT, fragmentShader: OVER_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...uniforms, uLift: { value: lift }, uColor: { value: color.clone() }, uAlpha: { value: alpha }, uDash: { value: 0 }, uTime: { value: 0 } }
  });
}

function buildCountry(name: string, polys: Ring[][], uniforms: Record<string, THREE.IUniform>): Country {
  const pts: number[][] = [];
  const edges: number[][] = [];
  const kept: Ring[][] = [];
  let best = 0, center = { lat: 0, lon: 0 };
  for (const poly of polys) {
    if (!poly.length || crossesDateLine(poly[0])) continue;
    kept.push(poly);
    const rings = poly.map((r) => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r));
    const contour = rings[0].map(([x, y]) => new THREE.Vector2(x, y));
    const holes = rings.slice(1).map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
    const flat = [...rings[0], ...rings.slice(1).flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) subdivide(flat[i], flat[j], flat[k], 3, pts);
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const steps = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2));
        for (let s = 0; s < steps; s++) {
          edges.push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps], [a[0] + ((b[0] - a[0]) * (s + 1)) / steps, a[1] + ((b[1] - a[1]) * (s + 1)) / steps]);
        }
      }
    }
    // the middle of its biggest piece, for search and weather
    const area = Math.abs(THREE.ShapeUtils.area(contour));
    if (area > best) {
      best = area;
      const c = new THREE.Vector3();
      for (const [lon, lat] of rings[0]) c.add(sphereAt(lat, lon));
      c.normalize();
      center = { lat: Math.asin(c.y) / DEG, lon: Math.atan2(c.x, c.z) / DEG };
    }
  }
  const fill = new THREE.Mesh(overGeometry(pts), overMaterial(uniforms, GOLD, 0, OVER_LIFT - 0.001));
  const line = new THREE.LineSegments(overGeometry(edges), overMaterial(uniforms, WHITE, 0.3, OVER_LIFT));
  fill.frustumCulled = line.frustumCulled = false;   // the shader moves them; three's culling can't know where
  fill.renderOrder = 2; line.renderOrder = 3;
  return { name, rings: kept, center, fill, line };
}

function inRing(lon: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inCountry = (lon: number, lat: number, c: Country) => c.rings.some((p) => inRing(lon, lat, p[0]) && !p.slice(1).some((h) => inRing(lon, lat, h)));

/** points along the great circle from a to b, with a lift that peaks halfway (lon, lat, height) */
function greatCircle(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n = 96) {
  const va = sphereAt(a.lat, a.lon), vb = sphereAt(b.lat, b.lon);
  const ang = va.angleTo(vb);
  const h = clamp(ang * 0.12, 0.02, 0.16);
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const v = va.clone().multiplyScalar(Math.sin((1 - t) * ang) / Math.sin(ang)).add(vb.clone().multiplyScalar(Math.sin(t * ang) / Math.sin(ang)));
    out.push([Math.atan2(v.x, v.z) / DEG, Math.asin(clamp(v.y, -1, 1)) / DEG, h * Math.sin(Math.PI * t)]);
  }
  return out;
}

/* ── the scene ───────────────────────────────────────────────────────────────────────────── */

export class GlobeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 100);
  private shared = { uMorph: { value: 0 }, uBurst: { value: 1 }, uRot: { value: new THREE.Matrix4() } };
  private overMorph = { value: 0 };     // borders & co. jump between 0 and 1 while hidden
  private light = { uSun: { value: new THREE.Vector3(0, 0, 1) }, uSunW: { value: new THREE.Vector3(0, 0, 1) }, uNightOn: { value: 1 } };
  private earth: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private clouds: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private glow: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private textures: THREE.Texture[] = [];
  private countries: Country[] = [];
  private arc: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private pins: Pin[] = [];
  private mode: Mode = 'globe';
  private layers: Layers = { clouds: true, borders: true, night: true };
  private insets: Insets = { left: 0, right: 0, bottom: 0 };
  private yaw = -78 * DEG;              // India faces you first
  private pitch = 18 * DEG;
  private turnTo: { yaw: number; pitch: number } | null = null;   // gliding to a chosen place
  private hold = false;                 // a place is chosen: stop turning by itself
  private spin = 0;                     // drag momentum
  private morph = { from: 0, to: 0, start: 0, ms: 2200 };
  private cam = { x: 0, y: 0, z: 5 };   // where the camera is going
  private globeZoom = 1;
  private overAlpha = 1;
  private timeOffset = 0;               // hours ahead of now, from the time slider
  private sunAt = 0;
  private hover: Country | null = null;
  private picked: Country | null = null;
  private focusAt: { lat: number; lon: number } | null = null;   // the chosen place
  private raf = 0;
  private visible = true;
  private dirty = true;
  private last = performance.now();
  private width = 1;
  private height = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private down: { x: number; y: number; t: number; moved: boolean; pinch: number } | null = null;
  private io: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(private host: HTMLElement, private opts: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const phone = window.innerWidth < 760;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2));
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    if (opts.reducedMotion) { this.morph.ms = 500; this.shared.uBurst.value = 0; }

    // imagery: 4096 px wide on big screens, 2048 on phones (a quarter of the download)
    const big = !phone && this.renderer.capabilities.maxTextureSize >= 4096 && Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) >= 1600;
    const loader = new THREE.TextureLoader();
    const ready = { value: 0 };
    let waiting = 3;
    const tex = (url: string) => {
      const t = loader.load(url, () => {
        this.dirty = true;
        if (--waiting === 0) { ready.value = 1; opts.onReady?.(); }
      });
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      t.wrapS = THREE.RepeatWrapping;
      this.textures.push(t);
      return t;
    };
    const day = tex(`/earth/day${big ? '' : '-2k'}.jpg`);
    const night = tex(`/earth/night${big ? '' : '-2k'}.jpg`);
    const cloud = tex('/earth/clouds-2k.jpg');

    const geo = buildEarthGeometry();
    this.earth = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG,
      uniforms: { ...this.shared, ...this.light, uLift: { value: 0 }, uDay: { value: day }, uNight: { value: night }, uCloud: { value: cloud }, uReady: ready }
    }));
    this.clouds = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
      uniforms: { ...this.shared, ...this.light, uLift: { value: CLOUD_LIFT }, uCloud: { value: cloud }, uShift: { value: 0 }, uAlpha: ready }
    }));
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(1.15, 64, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { ...this.light, uAlpha: { value: 1 } }, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG
    }));
    this.earth.frustumCulled = this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 1;
    this.scene.add(this.glow, this.earth, this.clouds);

    // the countries
    const over = { uMorph: this.overMorph, uRot: this.shared.uRot };
    const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
    const fc = feature(topo, topo.objects.countries);
    for (const f of fc.features as Feature<Polygon | MultiPolygon, { name: string }>[]) {
      const name = f.properties?.name;
      if (!f.geometry || !name || name === 'Antarctica') continue;
      const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
      // France's overseas regions (French Guiana…) would light up South America in gold
      const home = name === 'France' ? polys.filter((p) => p[0].every(([lon, lat]) => lon > -20 && lat > 30)) : polys;
      const c = buildCountry(name, home, over);
      if (!c.rings.length) continue;
      this.countries.push(c);
      this.scene.add(c.fill, c.line);
    }
    this.paint();
    this.updateSun(true);

    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('pointerleave', this.onLeave);
    el.addEventListener('wheel', this.onWheel, { passive: false });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); }, { threshold: 0.01 });
    this.io.observe(host);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
    this.camera.position.set(this.cam.x, this.cam.y, this.cam.z);
    this.loop();
  }

  /* ── public ── */

  setPins(pins: Pin[]) { this.pins = pins; this.dirty = true; }

  setTourCountries(set: Set<string>) { this.opts.tourCountries = set; this.paint(); }

  setLayers(l: Partial<Layers>) {
    this.layers = { ...this.layers, ...l };
    this.light.uNightOn.value = this.layers.night ? 1 : 0;
    this.clouds.visible = this.layers.clouds;
    this.paint();
  }

  /** hours ahead of (or behind) now for the day/night line; 0 = live */
  setTimeOffset(hours: number) { this.timeOffset = hours; this.updateSun(true); }

  setInsets(i: Insets) {
    if (i.left === this.insets.left && i.right === this.insets.right && i.bottom === this.insets.bottom) return;
    this.insets = i;
    if (this.mode === 'globe') this.aimGlobe();
    if (this.mode === 'map' && this.focusAt) this.centerOn(this.focusAt, this.cam.z);
    this.dirty = true;
  }

  /** every country on the map, for the search box */
  countryNames() { return this.countries.map((c) => c.name); }

  /** the middle of a country (its biggest piece) */
  centerOf(name: string) { return this.countries.find((c) => c.name === name)?.center || null; }

  /** which country a point is in, if any */
  countryAtPoint(lat: number, lon: number) { return this.countries.find((c) => inCountry(lon, lat, c))?.name || null; }

  toMap() {
    if (this.mode !== 'globe') return;
    this.spin = 0;
    this.turnTo = null;
    this.go(1);
    const phone = this.width < 700;
    // phones start on Asia & Europe, where most tours are; bigger screens see the whole world
    const z = phone ? this.mapDistance() * 0.36 : this.mapDistance();
    this.cam = phone ? { x: flatAt(28, 62).x, y: flatAt(28, 62).y, z } : { x: 0, y: 0.1, z };
    this.clampCam();
  }

  toGlobe() {
    if (this.mode !== 'map') return;
    this.select(null);
    this.go(0);
    this.globeZoom = 1;
    this.aimGlobe();
  }

  /**
   * Highlight a country, draw the flight from New Delhi and bring it into view.
   * at: where to point (a pin or a city); defaults to the middle of the country.
   */
  select(country: string | null, at?: { lat: number; lon: number }) {
    this.picked = country ? this.countries.find((c) => c.name === country) || null : null;
    this.hold = !!country;
    this.paint();
    const to = country ? at || this.picked?.center || null : null;
    this.focusAt = to;
    this.setArc(to);
    if (to && this.mode === 'map') this.centerOn(to, Math.min(this.cam.z, this.mapDistance() * (this.width < 700 ? 0.42 : 0.6)));
    if (to && this.mode === 'globe') {
      // turn the globe the short way round until the place faces you
      let yaw = -to.lon * DEG;
      while (yaw - this.yaw > Math.PI) yaw -= 2 * Math.PI;
      while (this.yaw - yaw > Math.PI) yaw += 2 * Math.PI;
      this.turnTo = { yaw, pitch: clamp(to.lat, -60, 60) * DEG };
      this.spin = 0;
    }
    if (!country && this.mode === 'globe') this.turnTo = null;
    this.dirty = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.io.disconnect();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
    });
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ── internals ── */

  private updateSun(force = false) {
    const now = Date.now();
    if (!force && now - this.sunAt < 20000) return;
    this.sunAt = now;
    const s = subsolar(new Date(now + this.timeOffset * 3600e3));
    this.light.uSun.value.copy(sphereAt(s.lat, s.lon));
    this.dirty = true;
  }

  private setArc(to: { lat: number; lon: number } | null) {
    if (this.arc) { this.scene.remove(this.arc); this.arc.geometry.dispose(); this.arc.material.dispose(); this.arc = null; }
    if (!to || Math.hypot(to.lat - HOME.lat, to.lon - HOME.lon) < 2) return;
    const pts = greatCircle(HOME, to);
    // on the flat map a route over the date line would cross the whole map: stop it at the edge
    const list: number[][] = [], t: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      if (Math.abs(pts[i][0] - pts[i - 1][0]) > 180) continue;
      list.push(pts[i - 1], pts[i]); t.push((i - 1) / (pts.length - 1), i / (pts.length - 1));
    }
    const mat = overMaterial({ uMorph: this.overMorph, uRot: this.shared.uRot }, GOLD_HI, 0.95, OVER_LIFT);
    mat.uniforms.uDash.value = 14;
    this.arc = new THREE.LineSegments(overGeometry(list, t), mat);
    this.arc.frustumCulled = false;
    this.arc.renderOrder = 4;
    this.applyOverAlpha();
    this.scene.add(this.arc);
  }

  private go(to: 0 | 1) {
    const now = this.morphValue(performance.now());
    this.morph = { ...this.morph, from: now, to, start: performance.now() };
    this.mode = 'moving';
    this.dirty = true;
  }

  private morphValue(t: number) {
    const { from, to, start, ms } = this.morph;
    const k = clamp((t - start) / (ms * Math.abs(to - from) || 1), 0, 1);
    return from + (to - from) * k;
  }

  /** on the map: put a place in the middle of what the panels leave free */
  private centerOn(to: { lat: number; lon: number }, z: number) {
    const f = flatAt(to.lat, to.lon);
    const per = (2 * z * Math.tan((FOV / 2) * DEG)) / this.height;
    this.cam = { x: f.x - ((this.insets.left - this.insets.right) / 2) * per, y: f.y - (this.insets.bottom / 2) * per, z };
    this.clampCam();
  }

  /** how far back the camera sits so the globe fills the clear part of the stage */
  private globeDistance() {
    const t = Math.tan((FOV / 2) * DEG);
    const h = Math.max(160, this.height - this.insets.bottom), w = Math.max(200, this.width - this.insets.left - this.insets.right);
    // the globe fills ~72% of the clear height, at most ~88% of the clear width
    return Math.max(this.height / (0.72 * h * t), this.height / (0.88 * w * t)) / this.globeZoom;
  }

  /** centre the globe in the part of the stage the panels leave free */
  private aimGlobe() {
    const z = this.globeDistance();
    const per = (2 * z * Math.tan((FOV / 2) * DEG)) / this.height;
    this.cam = { x: -((this.insets.left - this.insets.right) / 2) * per, y: -(this.insets.bottom / 2) * per, z };
  }

  private mapDistance() {
    const t = Math.tan((FOV / 2) * DEG);
    return Math.max((MAP_HW * 2) / (0.96 * 2 * t * this.camera.aspect), MAP_HW / (0.86 * 2 * t));
  }

  private clampCam() {
    const max = this.mapDistance();
    this.cam.z = clamp(this.cam.z, max * 0.14, max);
    const t = Math.tan((FOV / 2) * DEG);
    const halfH = this.cam.z * t, halfW = halfH * this.camera.aspect;
    const mx = Math.max(0, MAP_HW - halfW + 0.1), my = Math.max(0, MAP_HW / 2 - halfH + 0.1);
    this.cam.x = clamp(this.cam.x, -mx, mx);
    this.cam.y = clamp(this.cam.y, -my, my);
  }

  private paint() {
    for (const c of this.countries) {
      const tour = this.opts.tourCountries.has(c.name);
      c.fill.material.uniforms.uColor.value.copy(tour ? GOLD : WHITE);
      c.line.material.uniforms.uColor.value.copy(tour || c === this.picked ? GOLD_HI : WHITE);
      c.fill.userData.alpha = c === this.picked ? (tour ? 0.42 : 0.22) : c === this.hover ? (tour ? 0.32 : 0.12) : tour ? 0.14 : 0;
      c.line.userData.alpha = c === this.picked ? 1 : tour ? 0.8 : this.layers.borders ? 0.26 : 0;
      c.fill.visible = c.fill.userData.alpha > 0;
      c.line.visible = c.line.userData.alpha > 0;
    }
    this.applyOverAlpha();
    this.dirty = true;
  }

  /** borders & co. fade out while the globe breaks up, and back in when it has landed */
  private applyOverAlpha() {
    for (const c of this.countries) {
      c.fill.material.uniforms.uAlpha.value = (c.fill.userData.alpha ?? 0) * this.overAlpha;
      c.line.material.uniforms.uAlpha.value = (c.line.userData.alpha ?? 0) * this.overAlpha;
    }
    if (this.arc) this.arc.material.uniforms.uAlpha.value = 0.95 * this.overAlpha;
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'globe') this.aimGlobe();
    else this.clampCam();
    this.dirty = true;
  }

  private onVisibility = () => { if (!document.hidden) { this.last = performance.now(); this.loop(); } };

  private loop = () => {
    cancelAnimationFrame(this.raf);
    if (!this.visible || document.hidden) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.updateSun();

    // the break-up
    const m = this.morphValue(now);
    this.shared.uMorph.value = m;
    if (this.mode === 'moving' && m === this.morph.to) {
      this.mode = m === 1 ? 'map' : 'globe';
      this.overMorph.value = m;
      this.opts.onMode(this.mode);
    }
    const target = this.mode === 'moving' ? 0 : 1;
    if (this.overAlpha !== target) {
      this.overAlpha = target === 0 ? Math.max(0, this.overAlpha - dt * 8) : Math.min(1, this.overAlpha + dt * 3);
      this.applyOverAlpha();
      this.dirty = true;
    }
    const globeAlpha = 1 - clamp(m / 0.3, 0, 1);
    this.glow.material.uniforms.uAlpha.value = globeAlpha;
    this.glow.visible = globeAlpha > 0;

    // the globe turns by itself until someone grabs it or picks a place
    if (this.mode === 'globe' && !this.down) {
      if (this.turnTo) {
        const k = this.opts.reducedMotion ? 1 : 1 - Math.pow(0.002, dt);
        this.yaw += (this.turnTo.yaw - this.yaw) * k;
        this.pitch += (this.turnTo.pitch - this.pitch) * k;
        if (Math.abs(this.turnTo.yaw - this.yaw) + Math.abs(this.turnTo.pitch - this.pitch) < 0.0005) this.turnTo = null;
      } else if (Math.abs(this.spin) > 0.0001) { this.yaw += this.spin; this.spin *= 0.94; }
      else if (!this.opts.reducedMotion && !this.hold) this.yaw += dt * 0.07;
      this.dirty = true;
    }
    const rot = this.shared.uRot.value.makeRotationX(this.pitch).multiply(new THREE.Matrix4().makeRotationY(this.yaw));
    this.light.uSunW.value.copy(this.light.uSun.value).transformDirection(rot);

    // the clouds drift slowly
    if (this.layers.clouds && !this.opts.reducedMotion) {
      const u = this.clouds.material.uniforms.uShift;
      u.value = (u.value - dt * 0.0012) % 1;
      if (this.mode === 'map') this.dirty = true;
    }
    if (this.arc) {
      this.arc.material.uniforms.uTime.value = this.opts.reducedMotion ? 0 : now / 1000;
      this.dirty = true;
    }

    // the camera glides to where it is going
    const p = this.camera.position;
    const k = this.mode === 'moving' ? 0.06 : 0.16;
    if (Math.abs(p.x - this.cam.x) + Math.abs(p.y - this.cam.y) + Math.abs(p.z - this.cam.z) > 0.0005) {
      p.x += (this.cam.x - p.x) * k; p.y += (this.cam.y - p.y) * k; p.z += (this.cam.z - p.z) * k;
      this.dirty = true;
    }
    this.camera.lookAt(p.x, p.y, 0);

    if (this.mode === 'moving') this.dirty = true;
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this.placePins(m);
  };

  /** the pins follow their tile through the same move as the shader */
  private placePins(m: number) {
    const rot = this.shared.uRot.value;
    const burst = this.shared.uBurst.value;
    const v = new THREE.Vector3();
    const cam = this.camera.position.clone().normalize();
    const placed: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }> = [];
    for (const pin of this.pins) {
      const tile = tileOf(pin.lat, pin.lon);
      const prog = clamp((m - tile.delay) / PIECE, 0, 1), e = ease(prog), arc = Math.sin(prog * Math.PI);
      const s = sphereAt(pin.lat, pin.lon, 1 + OVER_LIFT).applyMatrix4(rot);
      const d = tile.dir.clone().transformDirection(rot);
      const f = flatAt(pin.lat, pin.lon).setZ(OVER_LIFT * 0.6);
      v.copy(s).lerp(f, e).addScaledVector(d, 0.5 * arc * burst).add(new THREE.Vector3(0, 0, 0.45 * arc * burst));
      const facing = e > 0.5 || s.clone().normalize().dot(cam) > 0.2;     // on the globe, only the side you can see
      v.project(this.camera);
      const x = (v.x * 0.5 + 0.5) * this.width, y = (-v.y * 0.5 + 0.5) * this.height;
      const show = facing && v.z < 1 && x > -40 && x < this.width + 40 && y > -40 && y < this.height + 40;
      pin.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      pin.el.style.visibility = show ? 'visible' : 'hidden';
      pin.el.dataset.mode = e > 0.98 ? 'map' : 'globe';
      placed.push({ pin, x, y, show, map: e > 0.98 });
    }
    this.placeLabels(placed);
  }

  /**
   * On the map, a label goes to the right of its dot, or else to the left, above or below, but never
   * over another dot or label, nor under a panel: the chosen country first, then the countries with
   * the most tours. The rest show their name on hover, or when you zoom in.
   */
  private placeLabels(list: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }>) {
    const taken: number[][] = list.filter((p) => p.show).map((p) => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]);
    const free = (r: number[], self: number[]) => taken.every((t) => t === self || r[2] < t[0] || r[0] > t[2] || r[3] < t[1] || r[1] > t[3]);
    const order = list.filter((p) => p.show && p.map).sort((a, b) =>
      Number(b.pin.el.classList.contains('is-on')) - Number(a.pin.el.classList.contains('is-on')) || b.pin.weight - a.pin.weight);
    for (const p of list) if (!p.show || !p.map) p.pin.el.dataset.label = 'off';
    const L = this.insets.left, R = this.width - this.insets.right, B = this.height - this.insets.bottom;
    for (const p of order) {
      const self = taken.find((t) => t[0] === p.x - 7 && t[1] === p.y - 7) || [];
      const h = 18, w = p.pin.labelW;
      const right = [p.x + 12, p.y - h, p.x + 14 + w, p.y + h];
      const left = [p.x - 14 - w, p.y - h, p.x - 12, p.y + h];
      const top = [p.x - w / 2, p.y - 9 - 2 * h, p.x + w / 2, p.y - 9];
      const bottom = [p.x - w / 2, p.y + 9, p.x + w / 2, p.y + 9 + 2 * h];
      const fits = (r: number[]) => free(r, self) && r[0] > L && r[2] < R && r[1] > 0 && r[3] < B;
      const spots: Array<[string, number[]]> = [['right', right], ['left', left], ['top', top], ['bottom', bottom]];
      const spot = spots.find(([, r]) => fits(r));
      p.pin.el.dataset.label = spot ? 'on' : 'off';
      p.pin.el.dataset.side = spot ? spot[0] : 'right';
      if (spot) taken.push(spot[1]);
    }
    this.screen = new Map(list.map((p) => [p.pin.country, { x: p.x, y: p.y, show: p.show }]));
  }

  private screen = new Map<string, { x: number; y: number; show: boolean }>();

  /** another pin is so close to this one that a finger could hit either */
  crowded(country: string) {
    const me = this.screen.get(country);
    if (!me || this.mode !== 'map') return false;
    return [...this.screen].some(([c, o]) => c !== country && o.show && Math.hypot(o.x - me.x, o.y - me.y) < 26);
  }

  /** zoom in on a crowded spot so its pins come apart */
  focus(country: string) {
    const at = this.pins.find((p) => p.country === country);
    if (!at || this.mode !== 'map') return;
    const f = flatAt(at.lat, at.lon);
    this.cam = { x: f.x, y: f.y, z: this.cam.z * 0.45 };
    this.clampCam();
    this.dirty = true;
  }

  /** the + / − buttons */
  zoom(by: number) {
    if (this.mode === 'map') { this.cam.z *= by; this.clampCam(); }
    else if (this.mode === 'globe') { this.globeZoom = clamp(this.globeZoom / by, 0.8, 2.4); this.aimGlobe(); }
    this.dirty = true;
  }

  /* ── pointer ── */

  private onDown = (e: PointerEvent) => {
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, pinch: 0 };
    else if (this.down) { this.down.moved = true; this.down.pinch = this.pinchGap(); }
  };

  private pinchGap() {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private onMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) { this.hoverAt(e); return; }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!this.down) return;
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) this.down.moved = true;
    if (this.pointers.size === 2) {
      const gap = this.pinchGap();
      if (this.down.pinch && gap) {
        if (this.mode === 'map') { this.cam.z *= this.down.pinch / gap; this.clampCam(); }
        else if (this.mode === 'globe') { this.globeZoom = clamp(this.globeZoom * (gap / this.down.pinch), 0.8, 2.4); this.aimGlobe(); }
      }
      this.down.pinch = gap;
      this.dirty = true;
      return;
    }
    if (this.mode === 'globe') {
      const r = 2.4 / Math.max(240, Math.min(this.width, this.height)) / this.globeZoom;
      this.turnTo = null;
      this.yaw += dx * r; this.pitch = clamp(this.pitch + dy * r, -1.1, 1.1);
      this.spin = dx * r * 0.6;
    } else if (this.mode === 'map') {
      const per = (2 * this.camera.position.z * Math.tan((FOV / 2) * DEG)) / this.height;
      this.cam.x -= dx * per; this.cam.y += dy * per;
      this.camera.position.x = this.cam.x; this.camera.position.y = this.cam.y;
      this.clampCam();
    }
    this.dirty = true;
  };

  private onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    const d = this.down;
    if (this.pointers.size) return;
    this.down = null;
    if (!d || d.moved || performance.now() - d.t > 600) return;
    if (this.mode === 'globe') { this.toMap(); return; }
    if (this.mode === 'map') {
      const hit = this.countryAt(e);
      if (hit) this.opts.onPick(hit.name);
    }
  };

  private onLeave = () => { if (this.hover) { this.hover = null; this.paint(); } this.renderer.domElement.style.cursor = ''; };

  private onWheel = (e: WheelEvent) => {
    // on the globe the wheel scrolls the page; a trackpad pinch (ctrl + wheel) still zooms
    if (this.mode === 'globe' && e.ctrlKey) {
      e.preventDefault();
      this.globeZoom = clamp(this.globeZoom * Math.exp(-e.deltaY * 0.01), 0.8, 2.4);
      this.aimGlobe();
      this.dirty = true;
      return;
    }
    if (this.mode !== 'map') return;
    e.preventDefault();
    this.cam.z *= Math.exp(e.deltaY * 0.0015);
    this.clampCam();
    this.dirty = true;
  };

  private hoverAt(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const el = this.renderer.domElement;
    if (this.mode === 'globe') { el.style.cursor = 'pointer'; return; }
    if (this.mode !== 'map') return;
    const hit = this.countryAt(e);
    if (hit !== this.hover) { this.hover = hit; this.paint(); }
    el.style.cursor = hit ? 'pointer' : 'grab';
  }

  /** the country under the pointer, on the flat map */
  private countryAt(e: PointerEvent): Country | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const at = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), at)) return null;
    const lon = (at.x / MAP_HW) * 180, lat = (at.y / MAP_HW) * 180;
    if (Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;
    return this.countries.find((c) => inCountry(lon, lat, c)) || null;
  }
}
