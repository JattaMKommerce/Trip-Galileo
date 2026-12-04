import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import world from 'world-atlas/countries-110m.json';
import { subsolar } from './sun';

/**
 * The /explore Earth (three.js, WebGL).
 *
 * A satellite Earth (NASA Blue Marble by day, city lights from Black Marble after dark, clouds from a
 * recent VIIRS day) lit by the real Sun, so day and night are where they are right now. The night
 * side is a soft dusk rather than black, to suit the light page.
 *
 * Globe → map is one continuous surface that unfolds: every point is placed in the vertex shader on
 * a sphere whose curvature eases to zero (radius 1 → ∞), while the scale eases from the globe's to
 * the map's. The globe first turns to face you, then opens out from the back and flattens towards
 * you as the camera tilts through it. Borders, pins and the flight line ride the same surface.
 *
 *   globe: turns by itself, drag to spin, pinch / ctrl-wheel / buttons to zoom, tap → the map
 *   map:   drag to pan, wheel / pinch to zoom, tap a country → onPick(country)
 */

type Ring = number[][];
type Mode = 'globe' | 'map' | 'moving';

/** weight: more tours = its label wins a crowded spot; labelW: about how wide its label is (px) */
export interface Pin { el: HTMLElement; country: string; lat: number; lon: number; weight: number; labelW: number }
export interface Layers { clouds: boolean; borders: boolean; night: boolean }
/** parts of the stage covered by panels (px), so the globe and the chosen place stay in the clear */
export interface Insets { left: number; right: number; top: number; bottom: number }

export interface SceneOptions {
  tourCountries: Set<string>;
  onPick: (country: string) => void;
  onMode: (mode: 'globe' | 'map') => void;
  onReady?: () => void;
  reducedMotion: boolean;
}

const MAP_HW = 2;                      // the flat map is 4 × 2 (lon -180..180 → x -2..2)
const MAP_L = 2 / Math.PI;             // map units per radian
const FOV = 35;
const DEG = Math.PI / 180;
const CLOUD_LIFT = 0.006;
const OVER_LIFT = 0.009;               // borders, tour countries and the flight line ride above the clouds
const ALIGN_MS = 700;                  // the globe turns to face you…
const UNFOLD_MS = 2100;                // …then unfolds
const SWING = 28 * DEG;                // how far the view tilts on the way
const MAP_S = -62, MAP_N = 78;            // the flat map is trimmed like a printed one
const MAP_CY = ((MAP_S + MAP_N) / 2) * DEG * MAP_L, MAP_HH = ((MAP_N - MAP_S) / 2) * DEG * MAP_L;
const START = { yaw: -78 * DEG, pitch: 18 * DEG };   // India faces you
export const HOME = { lat: 28.61, lon: 77.21 };   // flights are drawn from New Delhi

const GOLD = new THREE.Color('#E8C56A');
const GOLD_HI = new THREE.Color('#FFE3A1');
const WHITE = new THREE.Color('#FFFFFF');

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sphereAt = (lat: number, lon: number) =>
  new THREE.Vector3(Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG));
const flatAt = (lat: number, lon: number) => new THREE.Vector3(lon * DEG * MAP_L, lat * DEG * MAP_L, 0);

/** the same unfolding surface as the shader: e = 0 globe … 1 map (before the globe's turn) */
function surfaceAt(lat: number, lon: number, lift: number, e: number) {
  const L = lerp(1, MAP_L, e), k = Math.max(1 - e, 0.0005);
  const a = lon * DEG * L * k, b = lat * DEG * L * k;
  const n = new THREE.Vector3(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a));
  const p = new THREE.Vector3(n.x / k, n.y / k, (n.z - 1) / k + 1 - e);
  return { p: p.addScaledVector(n, lift * lerp(1, 0.7, e)), n };
}

/* ── shaders ─────────────────────────────────────────────────────────────────────────────── */

const SURFACE = /* glsl */ `
  uniform float uE;           // 0 globe … 1 map
  uniform mat4 uRot;          // how the globe is turned (none on the map)
  uniform float uLift;
  attribute vec2 aLL;         // lon, lat in radians
  attribute float aH;         // extra height (the flight line's arc)
  vec3 surfaceAt(out vec3 nrm, out vec3 earthN) {
    float L = mix(1.0, ${MAP_L.toFixed(6)}, uE);
    float k = max(1.0 - uE, 0.0005);
    float a = aLL.x * L * k, b = aLL.y * L * k;
    nrm = vec3(cos(b) * sin(a), sin(b), cos(b) * cos(a));
    vec3 p = vec3(nrm.x, nrm.y, nrm.z - 1.0) / k + vec3(0.0, 0.0, 1.0 - uE);
    p += nrm * (uLift + aH) * mix(1.0, 0.7, uE);
    earthN = vec3(cos(aLL.y) * sin(aLL.x), sin(aLL.y), cos(aLL.y) * cos(aLL.x));
    nrm = normalize((uRot * vec4(nrm, 0.0)).xyz);
    return (uRot * vec4(p, 1.0)).xyz;
  }`;

const EARTH_VERT = /* glsl */ `
  ${SURFACE}
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWN;
  varying vec3 vWP;
  void main() {
    vec3 n, en;
    vec3 p = surfaceAt(n, en);
    vUv = uv; vN = en; vWN = n; vWP = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const LIGHT = /* glsl */ `
  uniform vec3 uSun;          // toward the Sun, Earth's own frame
  uniform float uNightOn;
  uniform float uE;
  float daylight(float d) { return mix(1.0, smoothstep(-0.1, 0.07, d), uNightOn); }`;

// the map loses the far south and north as it lands, like a printed map
const TRIM = /* glsl */ `
  bool trimmed(float lat) {
    float c = smoothstep(0.55, 1.0, uE);
    return lat < mix(-91.0, ${MAP_S.toFixed(1)}, c) || lat > mix(91.0, ${MAP_N.toFixed(1)}, c);
  }`;

const EARTH_FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uCloud;
  uniform vec3 uSunW;         // toward the Sun, as the globe is turned now
  uniform float uReady;
  ${LIGHT}
  ${TRIM}
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWN;
  varying vec3 vWP;
  void main() {
    if (trimmed(vUv.y * 180.0 - 90.0)) discard;
    float d = dot(normalize(vN), uSun);
    float lit = daylight(d);
    float water = texture2D(uCloud, vUv).g;
    vec3 day = pow(texture2D(uDay, vUv).rgb, vec3(0.9)) * 1.08;
    day += vec3(0.02, 0.06, 0.13) * water;                       // a clearer blue for the seas
    float ball = 1.0 - uE;
    day *= mix(1.0, mix(0.8, 1.04, smoothstep(-0.05, 0.5, d)), ball * uNightOn);
    // after dark: a soft dusk with the cities lit, never black
    float glow = dot(texture2D(uNight, vUv).rgb, vec3(0.3, 0.55, 0.15));
    vec3 lights = vec3(1.0, 0.82, 0.52) * smoothstep(0.22, 0.75, glow) * 0.85;
    vec3 dusk = day * vec3(0.38, 0.42, 0.58) + lights;
    vec3 col = mix(dusk, day, lit);
    col += vec3(1.0, 0.56, 0.3) * 0.06 * exp(-pow(d / 0.08, 2.0)) * uNightOn;
    // on the globe: a little sun on the water and a pale rim of air
    vec3 V = normalize(cameraPosition - vWP);
    vec3 N = normalize(vWN);
    float spec = pow(max(dot(N, normalize(normalize(uSunW) + V)), 0.0), 120.0) * water * lit * ball;
    col += vec3(1.0, 0.95, 0.85) * spec * 0.18;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6) * ball;
    col = mix(col, vec3(0.8, 0.89, 1.0), rim * 0.55);
    col = mix(vec3(0.86, 0.9, 0.96), col, uReady);
    gl_FragColor = vec4(col, 1.0);
  }`;

const CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uCloud;
  uniform float uShift;
  uniform float uAlpha;
  ${LIGHT}
  ${TRIM}
  varying vec2 vUv;
  varying vec3 vN;
  void main() {
    if (trimmed(vUv.y * 180.0 - 90.0)) discard;
    float c = texture2D(uCloud, vUv + vec2(uShift, 0.0)).r * mix(1.0, 0.6, uE);
    float lit = daylight(dot(normalize(vN), uSun));
    vec3 col = mix(vec3(0.6, 0.65, 0.78), vec3(1.0), lit);
    gl_FragColor = vec4(col, c * mix(0.4, 0.82, lit) * uAlpha);
  }`;

// a pale sky-blue halo round the globe (normal blending: it has to show on a light page)
const HALO_VERT = /* glsl */ `
  varying vec3 vVN;
  void main() { vVN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HALO_FRAG = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vVN;
  void main() {
    float t = clamp(-vVN.z / 0.47, 0.0, 1.0);
    gl_FragColor = vec4(0.64, 0.8, 0.98, pow(t, 2.4) * 0.7 * uAlpha);
  }`;

// a soft shadow under the flat map, so it sits on the page like a print
const SHADOW_FRAG = /* glsl */ `
  uniform float uAlpha;
  varying vec2 vP;
  void main() {
    vec2 q = max(abs(vP) - vec2(${MAP_HW.toFixed(1)}, ${MAP_HH.toFixed(4)}), 0.0);
    float a = 1.0 - smoothstep(0.0, 0.16, length(q));
    gl_FragColor = vec4(0.12, 0.14, 0.24, a * 0.2 * uAlpha);
  }`;

const OVER_VERT = /* glsl */ `
  ${SURFACE}
  attribute float aT;
  varying float vT;
  varying float vLat;
  void main() {
    vec3 n, en;
    vec3 p = surfaceAt(n, en);
    vT = aT; vLat = aLL.y * ${(180 / Math.PI).toFixed(5)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const OVER_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uDash;        // > 0: moving dashes (the flight line)
  uniform float uTime;
  uniform float uE;
  ${TRIM}
  varying float vT;
  varying float vLat;
  void main() {
    if (trimmed(vLat)) discard;
    float a = uAlpha;
    if (uDash > 0.0) a *= 0.4 + 0.6 * smoothstep(0.42, 0.58, fract(vT * uDash - uTime * 0.8));
    gl_FragColor = vec4(uColor, a);
  }`;

/* ── geometry ────────────────────────────────────────────────────────────────────────────── */

/** the Earth: a lon/lat grid, its seam at ±180° (where it opens) */
function earthGeometry(nx = 192, ny = 96) {
  const ll = new Float32Array((nx + 1) * (ny + 1) * 2), uv = new Float32Array((nx + 1) * (ny + 1) * 2), h = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0, v = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, v++) {
    ll[v * 2] = (-Math.PI + (2 * Math.PI * i) / nx); ll[v * 2 + 1] = -Math.PI / 2 + (Math.PI * j) / ny;
    uv[v * 2] = i / nx; uv[v * 2 + 1] = j / ny;
  }
  const index: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    index.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aLL', new THREE.BufferAttribute(ll, 2));
  g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((nx + 1) * (ny + 1) * 3), 3));   // three wants one
  g.setIndex(index);
  return g;
}

/** borders, fills and the flight line: [lon, lat, height?] in degrees */
function overGeometry(list: number[][], t?: number[]) {
  const g = new THREE.BufferGeometry();
  const ll = new Float32Array(list.length * 2), h = new Float32Array(list.length), at = new Float32Array(list.length);
  list.forEach(([lon, lat, height = 0], i) => { ll[i * 2] = lon * DEG; ll[i * 2 + 1] = lat * DEG; h[i] = height; at[i] = t ? t[i] : 0; });
  g.setAttribute('aLL', new THREE.BufferAttribute(ll, 2));
  g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
  g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 3), 3));
  return g;
}

function overMaterial(uniforms: Record<string, THREE.IUniform>, color: THREE.Color, alpha: number, lift: number) {
  return new THREE.ShaderMaterial({
    vertexShader: OVER_VERT, fragmentShader: OVER_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...uniforms, uLift: { value: lift }, uColor: { value: color.clone() }, uAlpha: { value: alpha }, uDash: { value: 0 }, uTime: { value: 0 } }
  });
}

/* ── countries ───────────────────────────────────────────────────────────────────────────── */

interface Country {
  name: string;
  rings: Ring[][];            // polygons (outer ring + holes) in lon/lat, for picking
  center: { lat: number; lon: number };
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  line: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
}

/** split a lon/lat triangle until no edge is longer than max degrees, so it follows the curve */
function subdivide(a: number[], b: number[], c: number[], max: number, out: number[][]) {
  const d = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (Math.max(d(a, b), d(b, c), d(c, a)) <= max) { out.push(a, b, c); return; }
  const m = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const ab = m(a, b), bc = m(b, c), ca = m(c, a);
  subdivide(a, ab, ca, max, out); subdivide(ab, b, bc, max, out); subdivide(ca, bc, c, max, out); subdivide(ab, bc, ca, max, out);
}

/** a ring that jumps across the date line would smear across the whole map: leave it out */
const crossesDateLine = (ring: Ring) => ring.some((p, i) => i > 0 && Math.abs(p[0] - ring[i - 1][0]) > 180);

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
  fill.frustumCulled = line.frustumCulled = false;   // the shader places them; three's culling can't know where
  fill.renderOrder = 3; line.renderOrder = 4;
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

/** points along the great circle from a to b, lifted most halfway (lon, lat, height) */
function greatCircle(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n = 96) {
  const va = sphereAt(a.lat, a.lon), vb = sphereAt(b.lat, b.lon);
  const ang = va.angleTo(vb);
  const h = clamp(ang * 0.1, 0.015, 0.13);
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const v = va.clone().multiplyScalar(Math.sin((1 - t) * ang) / Math.sin(ang)).add(vb.clone().multiplyScalar(Math.sin(t * ang) / Math.sin(ang)));
    out.push([Math.atan2(v.x, v.z) / DEG, Math.asin(clamp(v.y, -1, 1)) / DEG, h * Math.sin(Math.PI * t)]);
  }
  return out;
}

/* ── the scene ───────────────────────────────────────────────────────────────────────────── */

interface View { x: number; y: number; d: number; tilt: number }   // looking at (x, y) from d away, tilted back

export class GlobeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 100);
  private shared = { uE: { value: 0 }, uRot: { value: new THREE.Matrix4() } };
  private light = { uSun: { value: new THREE.Vector3(0, 0, 1) }, uSunW: { value: new THREE.Vector3(0, 0, 1) }, uNightOn: { value: 1 } };
  private earth: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private clouds: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private halo: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private textures: THREE.Texture[] = [];
  private countries: Country[] = [];
  private arc: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private pins: Pin[] = [];
  private mode: Mode = 'globe';
  private layers: Layers = { clouds: true, borders: true, night: true };
  private insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private yaw = START.yaw;
  private pitch = START.pitch;
  private turnTo: { yaw: number; pitch: number } | null = null;   // gliding to a chosen place
  private hold = false;                 // a place is chosen: stop turning by itself
  private spin = 0;                     // drag momentum
  private trans: { to: 0 | 1; start: number; yaw0: number; pitch0: number; yaw1: number; from: View; dest: View } | null = null;
  private view: View = { x: 0, y: 0, d: 5, tilt: 0 };      // where the camera is going
  private now: View = { x: 0, y: 0, d: 5, tilt: 0 };       // where it is
  private globeZoom = 1;
  private timeOffset = 0;               // hours ahead of now, from "watch a day"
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
  private screen = new Map<string, { x: number; y: number; show: boolean }>();
  private io: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(private host: HTMLElement, private opts: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const phone = window.innerWidth < 760;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2));
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');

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

    const geo = earthGeometry();
    this.earth = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG,
      uniforms: { ...this.shared, ...this.light, uLift: { value: 0 }, uDay: { value: day }, uNight: { value: night }, uCloud: { value: cloud }, uReady: ready }
    }));
    this.clouds = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
      uniforms: { ...this.shared, ...this.light, uLift: { value: CLOUD_LIFT }, uCloud: { value: cloud }, uShift: { value: 0 }, uAlpha: ready }
    }));
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false, uniforms: { uAlpha: { value: 1 } }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG
    }));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(MAP_HW * 2 + 0.5, MAP_HH * 2 + 0.5), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uAlpha: { value: 0 } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SHADOW_FRAG
    }));
    this.shadow.position.set(0.02, MAP_CY - 0.05, -0.03);
    this.earth.frustumCulled = this.clouds.frustumCulled = false;
    this.shadow.renderOrder = -1;
    this.clouds.renderOrder = 2;
    this.scene.add(this.shadow, this.halo, this.earth, this.clouds);

    // the countries
    const over = { ...this.shared };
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
    this.now = { ...this.view };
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

  /** hours ahead of now for the day/night line; 0 = live */
  setTimeOffset(hours: number) { this.timeOffset = hours; this.updateSun(true); }

  setInsets(i: Insets) {
    if (i.left === this.insets.left && i.right === this.insets.right && i.top === this.insets.top && i.bottom === this.insets.bottom) return;
    this.insets = i;
    if (this.mode === 'globe') this.view = this.globeView();
    if (this.mode === 'map' && this.focusAt) this.centerOn(this.focusAt, this.view.d);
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
    const yaw1 = Math.round(this.yaw / (2 * Math.PI)) * 2 * Math.PI;
    this.trans = { to: 1, start: performance.now(), yaw0: this.yaw, pitch0: this.pitch, yaw1, from: { ...this.now }, dest: this.mapView() };
    this.mode = 'moving';
    this.dirty = true;
  }

  toGlobe() {
    if (this.mode !== 'map') return;
    this.select(null);
    this.globeZoom = 1;
    this.trans = { to: 0, start: performance.now(), yaw0: this.yaw, pitch0: this.pitch, yaw1: this.yaw, from: { ...this.now }, dest: this.globeView() };
    this.mode = 'moving';
    this.dirty = true;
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
    if (to && this.mode === 'map') this.centerOn(to, Math.min(this.view.d * (this.width < 700 ? 0.85 : 1), this.mapDistance() * 0.6));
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
    this.view = { ...this.view, x: f.x, y: f.y, d: this.view.d * 0.45 };
    this.clampView();
    this.dirty = true;
  }

  /** the + / − buttons */
  zoom(by: number) {
    if (this.mode === 'map') { this.view.d *= by; this.clampView(); }
    else if (this.mode === 'globe') { this.globeZoom = clamp(this.globeZoom / by, 0.8, 2.4); this.view = this.globeView(); }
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

  /* ── views ── */

  private get tan() { return Math.tan((FOV / 2) * DEG); }

  /** the globe, filling the part of the stage the panels leave free */
  private globeView(): View {
    const { left, right, top, bottom } = this.insets;
    const h = Math.max(160, this.height - top - bottom), w = Math.max(200, this.width - left - right);
    // ~82% of the clear height, at most ~84% of the clear width
    const d = Math.max(this.height / (0.82 * h * this.tan), this.height / (0.84 * w * this.tan)) / this.globeZoom;
    const per = (2 * d * this.tan) / this.height;
    return { x: -((left - right) / 2) * per, y: ((top - bottom) / 2) * per, d, tilt: 0 };
  }

  /** the whole map; phones start closer in, on Europe to East Asia, where most tours are */
  private mapView(): View {
    if (this.width >= 700) return this.clampView({ x: 0, y: MAP_CY, d: this.mapDistance(), tilt: this.mapTilt() });
    // phones are tall: the map fills the free height and pans sideways, starting on Europe to Asia
    // (the heading above the globe fades out on the map, so only the site's header counts)
    const top = Math.min(this.insets.top, 76);
    const h = Math.max(200, this.height - top - this.insets.bottom);
    const d = (MAP_HH * 2 * this.height) / (0.98 * h * 2 * this.tan);
    const per = (2 * d * this.tan) / this.height;
    return this.clampView({ x: flatAt(0, 58).x, y: MAP_CY + ((top - this.insets.bottom) / 2) * per, d, tilt: 0 });
  }

  /** a gentle tilt keeps the map feeling like a thing on the page, not a picture (none on phones) */
  private mapTilt() { return this.width < 700 ? 0 : 10 * DEG; }

  private mapDistance() {
    const h = Math.max(200, this.height - this.insets.top - this.insets.bottom);
    return Math.max((MAP_HW * 2) / (0.92 * 2 * this.tan * this.camera.aspect), (MAP_HH * 2 * this.height) / (0.92 * h * 2 * this.tan));
  }

  private clampView(v: View = this.view) {
    const max = this.mapDistance();
    v.d = clamp(v.d, max * 0.14, max);
    const halfH = v.d * this.tan, halfW = halfH * this.camera.aspect;
    // panels cover part of the view: allow that much more travel so a place can sit beside them
    const sx = ((this.insets.left + this.insets.right) / this.width) * halfW * 2, sy = ((this.insets.top + this.insets.bottom) / this.height) * halfH * 2;
    const mx = Math.max(0, MAP_HW - halfW + 0.1) + sx, my = Math.max(0, MAP_HH - halfH + 0.1) + sy;
    v.x = clamp(v.x, -mx, mx);
    v.y = clamp(v.y, MAP_CY - my, MAP_CY + my);
    return v;
  }

  /** on the map: put a place in the middle of what the panels leave free */
  private centerOn(to: { lat: number; lon: number }, d: number) {
    const f = flatAt(to.lat, to.lon);
    const per = (2 * d * this.tan) / this.height;
    this.view = { x: f.x - ((this.insets.left - this.insets.right) / 2) * per, y: f.y + ((this.insets.top - this.insets.bottom) / 2) * per, d, tilt: this.mapTilt() };
    this.clampView();
  }

  private placeCamera(v: View) {
    this.camera.position.set(v.x, v.y - v.d * Math.sin(v.tilt), v.d * Math.cos(v.tilt));
    this.camera.lookAt(v.x, v.y, 0);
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
    // a route over the date line would cross the whole map: stop it at the edge
    const list: number[][] = [], t: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      if (Math.abs(pts[i][0] - pts[i - 1][0]) > 180) continue;
      list.push(pts[i - 1], pts[i]); t.push((i - 1) / (pts.length - 1), i / (pts.length - 1));
    }
    const mat = overMaterial({ ...this.shared }, GOLD_HI, 0.95, OVER_LIFT);
    mat.uniforms.uDash.value = 14;
    this.arc = new THREE.LineSegments(overGeometry(list, t), mat);
    this.arc.frustumCulled = false;
    this.arc.renderOrder = 5;
    this.scene.add(this.arc);
  }

  private paint() {
    for (const c of this.countries) {
      const tour = this.opts.tourCountries.has(c.name);
      const fill = c.fill.material.uniforms, line = c.line.material.uniforms;
      fill.uColor.value.copy(tour ? GOLD : WHITE);
      line.uColor.value.copy(tour || c === this.picked ? GOLD_HI : WHITE);
      fill.uAlpha.value = c === this.picked ? (tour ? 0.34 : 0.2) : c === this.hover ? (tour ? 0.24 : 0.12) : 0;
      line.uAlpha.value = c === this.picked ? 1 : tour ? 0.85 : this.layers.borders ? 0.22 : 0;
      c.fill.visible = fill.uAlpha.value > 0;
      c.line.visible = line.uAlpha.value > 0;
    }
    this.dirty = true;
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'globe') this.view = this.globeView();
    else if (this.mode === 'map') this.clampView();
    this.dirty = true;
  }

  private onVisibility = () => { if (!document.hidden) { this.last = performance.now(); this.loop(); } };

  private loop = () => {
    cancelAnimationFrame(this.raf);
    if (!this.visible || document.hidden) return;
    this.raf = requestAnimationFrame(this.loop);
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.updateSun();
    const reduced = this.opts.reducedMotion;

    if (this.trans) this.stepTransition(t, reduced);
    else if (this.mode === 'globe' && !this.down) {
      // the globe turns by itself until someone grabs it or picks a place
      if (this.turnTo) {
        const k = reduced ? 1 : 1 - Math.pow(0.003, dt);
        this.yaw += (this.turnTo.yaw - this.yaw) * k;
        this.pitch += (this.turnTo.pitch - this.pitch) * k;
        if (Math.abs(this.turnTo.yaw - this.yaw) + Math.abs(this.turnTo.pitch - this.pitch) < 0.0005) this.turnTo = null;
      } else if (Math.abs(this.spin) > 0.0001) { this.yaw += this.spin; this.spin *= 0.94; }
      else if (!reduced && !this.hold) this.yaw += dt * 0.06;
      this.dirty = true;
    }
    const rot = this.shared.uRot.value.makeRotationX(this.pitch).multiply(new THREE.Matrix4().makeRotationY(this.yaw));
    this.light.uSunW.value.copy(this.light.uSun.value).transformDirection(rot);

    // the clouds drift slowly
    if (this.layers.clouds && !reduced) {
      const u = this.clouds.material.uniforms.uShift;
      u.value = (u.value - dt * 0.001) % 1;
      if (this.mode === 'map') this.dirty = true;
    }
    if (this.arc) {
      this.arc.material.uniforms.uTime.value = reduced ? 0 : t / 1000;
      this.dirty = true;
    }

    // the camera glides to where it is going (during the unfold it is placed directly)
    if (!this.trans) {
      const k = 1 - Math.pow(0.0004, dt);
      const n = this.now, v = this.view;
      if (Math.abs(n.x - v.x) + Math.abs(n.y - v.y) + Math.abs(n.d - v.d) + Math.abs(n.tilt - v.tilt) > 0.0004) {
        n.x += (v.x - n.x) * k; n.y += (v.y - n.y) * k; n.d += (v.d - n.d) * k; n.tilt += (v.tilt - n.tilt) * k;
        this.dirty = true;
      }
    }
    const e = this.shared.uE.value;
    this.halo.material.uniforms.uAlpha.value = 1 - clamp(e / 0.35, 0, 1);
    this.halo.visible = e < 0.35;
    this.shadow.material.uniforms.uAlpha.value = clamp((e - 0.7) / 0.3, 0, 1);
    this.shadow.visible = e > 0.7;
    this.placeCamera(this.now);

    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this.placePins();
  };

  /** globe → map: turn to face you, then unfold while the view tilts through; map → globe: fold back */
  private stepTransition(t: number, reduced: boolean) {
    const tr = this.trans!;
    const align = reduced ? 0 : ALIGN_MS, ms = reduced ? 450 : UNFOLD_MS;
    const el = t - tr.start;
    let p: number;
    if (tr.to === 1) {
      const a = align ? ease(clamp(el / align, 0, 1)) : 1;
      this.yaw = lerp(tr.yaw0, tr.yaw1, a);
      this.pitch = lerp(tr.pitch0, 0, a);
      p = clamp((el - align) / ms, 0, 1);
    } else p = clamp(el / ms, 0, 1);
    const k = ease(p);
    const e = tr.to === 1 ? k : 1 - k;
    this.shared.uE.value = e;
    const swing = reduced ? 0 : Math.sin(Math.PI * k) * SWING;
    this.now = {
      x: lerp(tr.from.x, tr.dest.x, k), y: lerp(tr.from.y, tr.dest.y, k),
      d: lerp(tr.from.d, tr.dest.d, k) * (1 + 0.12 * Math.sin(Math.PI * k)), tilt: lerp(tr.from.tilt, tr.dest.tilt, k) + swing
    };
    this.dirty = true;
    if (p < 1) return;
    this.trans = null;
    this.mode = tr.to === 1 ? 'map' : 'globe';
    this.view = { ...tr.dest };
    this.now = { ...tr.dest };
    if (this.mode === 'globe') {
      // ease back round to India
      this.turnTo = { yaw: this.yaw + (((START.yaw - this.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI, pitch: START.pitch };
    }
    this.opts.onMode(this.mode);
  }

  /** the pins follow the surface through the same unfold as the shader */
  private placePins() {
    const rot = this.shared.uRot.value;
    const e = this.shared.uE.value;
    const cam = this.camera.position;
    const placed: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }> = [];
    for (const pin of this.pins) {
      const { p, n } = surfaceAt(pin.lat, pin.lon, OVER_LIFT, e);
      p.applyMatrix4(rot); n.transformDirection(rot);
      const facing = n.dot(cam.clone().sub(p).normalize()) > 0.18;     // only the side you can see
      const v = p.clone().project(this.camera);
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
   * On the map, a label goes to the right of its dot, or else left, above or below, but never over
   * another dot or label, nor under a panel: the chosen country first, then those with the most
   * tours. The rest show their name on hover, or when you zoom in.
   */
  private placeLabels(list: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }>) {
    const taken: number[][] = list.filter((p) => p.show).map((p) => [p.x - 6, p.y - 6, p.x + 6, p.y + 6]);
    const free = (r: number[], self: number[]) => taken.every((t) => t === self || r[2] < t[0] || r[0] > t[2] || r[3] < t[1] || r[1] > t[3]);
    const order = list.filter((p) => p.show && p.map).sort((a, b) =>
      Number(b.pin.el.classList.contains('is-on')) - Number(a.pin.el.classList.contains('is-on')) || b.pin.weight - a.pin.weight);
    for (const p of list) if (!p.show || !p.map) p.pin.el.dataset.label = 'off';
    const L = this.insets.left, R = this.width - this.insets.right, B = this.height - this.insets.bottom;
    for (const p of order) {
      const self = taken.find((t) => t[0] === p.x - 6 && t[1] === p.y - 6) || [];
      const h = 14, w = p.pin.labelW;
      const right = [p.x + 10, p.y - h, p.x + 12 + w, p.y + h];
      const left = [p.x - 12 - w, p.y - h, p.x - 10, p.y + h];
      const top = [p.x - w / 2, p.y - 8 - 2 * h, p.x + w / 2, p.y - 8];
      const bottom = [p.x - w / 2, p.y + 8, p.x + w / 2, p.y + 8 + 2 * h];
      const fits = (r: number[]) => free(r, self) && r[0] > L && r[2] < R && r[1] > 0 && r[3] < B;
      const spots: Array<[string, number[]]> = [['right', right], ['left', left], ['top', top], ['bottom', bottom]];
      const spot = spots.find(([, r]) => fits(r));
      p.pin.el.dataset.label = spot ? 'on' : 'off';
      p.pin.el.dataset.side = spot ? spot[0] : 'right';
      if (spot) taken.push(spot[1]);
    }
    this.screen = new Map(list.map((p) => [p.pin.country, { x: p.x, y: p.y, show: p.show }]));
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
        if (this.mode === 'map') { this.view.d *= this.down.pinch / gap; this.clampView(); }
        else if (this.mode === 'globe') { this.globeZoom = clamp(this.globeZoom * (gap / this.down.pinch), 0.8, 2.4); this.view = this.globeView(); }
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
      const per = (2 * this.now.d * this.tan) / this.height;
      this.view.x -= dx * per; this.view.y += dy * per;
      this.clampView();
      this.now.x = this.view.x; this.now.y = this.view.y;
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
      this.view = this.globeView();
      this.dirty = true;
      return;
    }
    if (this.mode !== 'map') return;
    e.preventDefault();
    this.view.d *= Math.exp(e.deltaY * 0.0015);
    this.clampView();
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
    const lon = (at.x / MAP_L) / DEG, lat = (at.y / MAP_L) / DEG;
    if (Math.abs(lon) > 180 || lat < MAP_S || lat > MAP_N) return null;
    return this.countries.find((c) => inCountry(lon, lat, c)) || null;
  }
}
