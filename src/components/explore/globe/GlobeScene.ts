import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import world from 'world-atlas/countries-110m.json';

/**
 * The /explore globe (three.js, WebGL).
 *
 * Every country is a real shape from the world map. Each one is drawn twice over in the vertex shader:
 * once on the sphere and once on a flat world map; uMorph slides between the two. Countries leave at
 * slightly different moments and fly outward on the way, so tapping the globe "breaks" it and the
 * pieces settle into the map.
 *
 *   globe: auto-rotates, drag to spin, tap → the map
 *   map:   drag to pan, wheel / pinch to zoom, tap a country → onPick(country)
 *
 * The pins (HTML buttons, so they are crisp, tappable and reachable by keyboard) are moved here every
 * frame to follow their country.
 */

type Ring = number[][];
type Mode = 'globe' | 'map' | 'moving';

/** weight: more tours = its label wins a crowded spot; labelW: about how wide its label is (px) */
export interface Pin { el: HTMLElement; country: string; lat: number; lon: number; weight: number; labelW: number }

export interface SceneOptions {
  tourCountries: Set<string>;
  onPick: (country: string) => void;
  onMode: (mode: 'globe' | 'map') => void;
  reducedMotion: boolean;
}

const MAP_HW = 2;                      // the flat map is 4 × 2 (lon -180..180 → x -2..2)
const SPREAD = 0.4;                    // countries start leaving within the first 40% of the move
const PIECE = 1 - SPREAD;              // …and each takes the rest
const FOV = 35;
const DEG = Math.PI / 180;

const C = {
  land: new THREE.Color('#3B3864'),
  tour: new THREE.Color('#E2BC5B'),
  hover: new THREE.Color('#F4D98E'),
  picked: new THREE.Color('#FFF1C4'),
  border: new THREE.Color('#5E5A8C')
};

const sphereAt = (lat: number, lon: number, r = 1) =>
  new THREE.Vector3(r * Math.cos(lat * DEG) * Math.sin(lon * DEG), r * Math.sin(lat * DEG), r * Math.cos(lat * DEG) * Math.cos(lon * DEG));
const flatAt = (lat: number, lon: number) => new THREE.Vector3((lon / 180) * MAP_HW, (lat / 180) * MAP_HW, 0);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const VERT = /* glsl */ `
  uniform float uMorph;
  uniform float uBurst;
  uniform mat4 uRot;
  uniform float uLift;
  attribute vec3 aFlat;
  attribute vec3 aDir;
  attribute float aDelay;
  varying float vLight;
  float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  void main() {
    float p = clamp((uMorph - aDelay) / ${PIECE.toFixed(2)}, 0.0, 1.0);
    float e = ease(p);
    vec3 s = (uRot * vec4(position * (1.0 + uLift), 1.0)).xyz;
    vec3 d = (uRot * vec4(aDir, 0.0)).xyz;
    float arc = sin(p * 3.14159265);
    vec3 f = aFlat + vec3(0.0, 0.0, uLift * 3.0);
    vec3 pos = mix(s, f, e) + (d * 0.55 + vec3(0.0, 0.0, 0.5)) * arc * uBurst;
    float sun = max(dot(normalize(s), normalize(vec3(-0.35, 0.45, 1.0))), 0.0);
    vLight = mix(0.55 + 0.55 * sun, 1.3, e);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying float vLight;
  void main() { gl_FragColor = vec4(uColor * vLight, uAlpha); }`;

interface CountryMesh {
  name: string;
  rings: Ring[][];            // polygons (outer ring + holes) in lon/lat, for picking
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  line: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  delay: number;
  dir: THREE.Vector3;
}

/* ── geometry ─────────────────────────────────────────────────────────────────────────────── */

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

function buildCountry(name: string, polys: Ring[][], uniforms: Record<string, THREE.IUniform>, alpha: THREE.IUniform): CountryMesh {
  const pts: number[][] = [];
  const edges: number[][] = [];
  const kept: Ring[][] = [];
  let cx = 0, cy = 0, cz = 0, n = 0;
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
      for (const [lon, lat] of r) { const v = sphereAt(lat, lon); cx += v.x; cy += v.y; cz += v.z; n++; }
    }
  }
  const dir = new THREE.Vector3(cx, cy, cz).normalize();
  const delay = Math.random() * SPREAD;

  const geo = (list: number[][], lift: number) => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(list.length * 3), fl = new Float32Array(list.length * 3), di = new Float32Array(list.length * 3), de = new Float32Array(list.length);
    list.forEach(([lon, lat], i) => {
      const s = sphereAt(lat, lon, 1 + lift), f = flatAt(lat, lon);
      pos.set([s.x, s.y, s.z], i * 3); fl.set([f.x, f.y, lift * 2], i * 3); di.set([dir.x, dir.y, dir.z], i * 3); de[i] = delay;
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aFlat', new THREE.BufferAttribute(fl, 3));
    g.setAttribute('aDir', new THREE.BufferAttribute(di, 3));
    g.setAttribute('aDelay', new THREE.BufferAttribute(de, 1));
    g.computeBoundingSphere();
    return g;
  };
  const mat = (color: THREE.Color, a: THREE.IUniform) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide,
    uniforms: { ...uniforms, uLift: { value: 0 }, uColor: { value: color.clone() }, uAlpha: a }
  });
  const fill = new THREE.Mesh(geo(pts, 0), mat(C.land, alpha));
  const line = new THREE.LineSegments(geo(edges, 0.002), mat(C.border, { value: 0.55 }));
  fill.frustumCulled = line.frustumCulled = false;   // the shader moves them; three's culling can't know where
  return { name, rings: kept, fill, line, delay, dir };
}

/* ── picking ──────────────────────────────────────────────────────────────────────────────── */

function inRing(lon: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inCountry = (lon: number, lat: number, c: CountryMesh) => c.rings.some((p) => inRing(lon, lat, p[0]) && !p.slice(1).some((h) => inRing(lon, lat, h)));

/* ── the scene ────────────────────────────────────────────────────────────────────────────── */

export class GlobeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 100);
  private shared = { uMorph: { value: 0 }, uBurst: { value: 1 }, uRot: { value: new THREE.Matrix4() } };
  private countries: CountryMesh[] = [];
  private ocean: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private glow: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private sea: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private pins: Pin[] = [];
  private mode: Mode = 'globe';
  private yaw = -78 * DEG;              // India faces you first
  private pitch = 18 * DEG;
  private spin = 0;                     // drag momentum
  private morph = { from: 0, to: 0, start: 0, ms: 2200 };
  private cam = { x: 0, y: 0, z: 5 };   // where the camera is going
  private hover: CountryMesh | null = null;
  private picked: CountryMesh | null = null;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.75 : 2));
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    if (opts.reducedMotion) { this.morph.ms = 500; this.shared.uBurst.value = 0; }

    // the sea: a sphere with a soft rim for the globe, a plane for the map
    const oceanAlpha = { value: 1 };
    this.ocean = new THREE.Mesh(new THREE.SphereGeometry(0.995, 96, 64), new THREE.ShaderMaterial({
      transparent: true, uniforms: { uAlpha: oceanAlpha },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uAlpha; varying vec3 vN; varying vec3 vV; void main(){ float r = pow(1.0 - max(dot(vN, vV), 0.0), 2.2); vec3 c = mix(vec3(0.09,0.08,0.21), vec3(0.42,0.38,0.78), r); gl_FragColor = vec4(c, uAlpha); }`
    }));
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uAlpha: { value: 1 } },
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uAlpha; varying vec3 vN; void main(){ float i = pow(max(0.62 - dot(vN, vec3(0.0,0.0,1.0)), 0.0), 2.4); gl_FragColor = vec4(0.55,0.5,1.0,1.0) * i * 1.6 * uAlpha; }`
    }));
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(MAP_HW * 2 + 0.2, MAP_HW + 0.2), new THREE.MeshBasicMaterial({ color: '#17153A', transparent: true, opacity: 0 }));
    this.sea.position.z = -0.02;
    this.scene.add(this.glow, this.ocean, this.sea);

    // the countries
    const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
    const fc = feature(topo, topo.objects.countries);
    for (const f of fc.features as Feature<Polygon | MultiPolygon, { name: string }>[]) {
      const name = f.properties?.name;
      if (!f.geometry || !name || name === 'Antarctica') continue;
      const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
      // France's overseas regions (French Guiana…) would light up South America in gold
      const home = name === 'France' ? polys.filter((p) => p[0].every(([lon, lat]) => lon > -20 && lat > 30)) : polys;
      const c = buildCountry(name, home, this.shared, { value: 1 });
      if (!c.rings.length) continue;
      this.countries.push(c);
      this.scene.add(c.fill, c.line);
    }
    this.paint();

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
    this.cam = { x: 0, y: 0, z: this.globeDistance() };
    this.camera.position.set(0, 0, this.cam.z);
    this.loop();
  }

  /* ── public ── */

  setPins(pins: Pin[]) { this.pins = pins; this.dirty = true; }

  setTourCountries(set: Set<string>) { this.opts.tourCountries = set; this.paint(); }

  toMap() {
    if (this.mode !== 'globe') return;
    this.spin = 0;
    this.go(1);
    const phone = this.width < 700;
    // phones start on Asia & Europe, where most tours are; bigger screens see the whole world
    const z = phone ? this.mapDistance() * 0.52 : this.mapDistance();
    this.cam = phone ? { x: flatAt(24, 72).x, y: flatAt(24, 72).y, z } : { x: 0, y: 0.1, z };
    this.clampCam();
  }

  toGlobe() {
    if (this.mode !== 'map') return;
    this.select(null);
    this.go(0);
    this.cam = { x: 0, y: 0, z: this.globeDistance() };
  }

  /** highlight a country (from a pin or the list) and bring it into view */
  select(country: string | null) {
    this.picked = country ? this.countries.find((c) => c.name === country) || null : null;
    this.paint();
    if (country && this.mode === 'map') {
      const at = this.pins.find((p) => p.country === country);
      if (at) {
        const f = flatAt(at.lat, at.lon);
        const phone = this.width < 700;
        const z = Math.min(this.cam.z, this.mapDistance() * (phone ? 0.42 : 0.6));
        // keep it clear of the tours panel: to the left on wide screens, above the sheet on phones
        const span = 2 * z * Math.tan((FOV / 2) * DEG);
        this.cam = phone ? { x: f.x, y: f.y - span * 0.2, z } : { x: f.x + span * this.camera.aspect * 0.2, y: f.y, z };
        this.clampCam();
      }
    }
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
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ── internals ── */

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

  private globeDistance() {
    const t = Math.tan((FOV / 2) * DEG);
    const a = this.camera.aspect;
    return Math.max(1 / (0.36 * 2 * t), 1 / (0.44 * 2 * t * a));    // the globe fills ~72% of the height, ~88% of a narrow width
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
      const color = c === this.picked ? C.picked : c === this.hover && tour ? C.hover : tour ? C.tour : C.land;
      c.fill.material.uniforms.uColor.value.copy(color);
      c.fill.material.uniforms.uLift.value = c === this.picked ? 0.018 : c === this.hover && tour ? 0.01 : tour ? 0.004 : 0;
      c.line.material.uniforms.uLift.value = c.fill.material.uniforms.uLift.value;
    }
    this.dirty = true;
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'globe') this.cam.z = this.globeDistance();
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

    // the morph
    const m = this.morphValue(now);
    this.shared.uMorph.value = m;
    if (this.mode === 'moving' && m === this.morph.to) {
      this.mode = m === 1 ? 'map' : 'globe';
      this.opts.onMode(this.mode);
    }
    const globeAlpha = 1 - clamp(m / 0.3, 0, 1);
    this.ocean.material.uniforms.uAlpha.value = globeAlpha;
    this.glow.material.uniforms.uAlpha.value = globeAlpha;
    this.ocean.visible = this.glow.visible = globeAlpha > 0;
    this.sea.material.opacity = clamp((m - 0.65) / 0.35, 0, 1);

    // the globe turns by itself until someone grabs it
    if (this.mode === 'globe' && !this.down) {
      if (Math.abs(this.spin) > 0.0001) { this.yaw += this.spin; this.spin *= 0.94; }
      else if (!this.opts.reducedMotion) this.yaw += dt * 0.09;
      this.dirty = true;
    }
    this.shared.uRot.value.makeRotationX(this.pitch).multiply(new THREE.Matrix4().makeRotationY(this.yaw));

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

  /** the pins follow their country through the same move as the shader */
  private placePins(m: number) {
    const rot = this.shared.uRot.value;
    const burst = this.shared.uBurst.value;
    const v = new THREE.Vector3();
    const placed: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }> = [];
    for (const pin of this.pins) {
      const c = this.countries.find((x) => x.name === pin.country);
      const delay = c ? c.delay : SPREAD / 2;
      const prog = clamp((m - delay) / PIECE, 0, 1), e = ease(prog), arc = Math.sin(prog * Math.PI);
      const s = sphereAt(pin.lat, pin.lon, 1.01).applyMatrix4(rot);
      const d = (c ? c.dir.clone() : sphereAt(pin.lat, pin.lon)).transformDirection(rot);
      const f = flatAt(pin.lat, pin.lon).setZ(0.02);
      v.copy(s).lerp(f, e).addScaledVector(d, 0.55 * arc * burst).add(new THREE.Vector3(0, 0, 0.5 * arc * burst));
      const facing = e > 0.5 || s.z > 0.12;          // on the globe, only the side you can see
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
   * On the map, a label goes to the right of its dot, or else to the left, but never over another
   * dot or label: the chosen country first, then the countries with the most tours. The rest show
   * their name on hover, or when you zoom in.
   */
  private placeLabels(list: Array<{ pin: Pin; x: number; y: number; show: boolean; map: boolean }>) {
    const taken: number[][] = list.filter((p) => p.show).map((p) => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]);
    const free = (r: number[], self: number[]) => taken.every((t) => t === self || r[2] < t[0] || r[0] > t[2] || r[3] < t[1] || r[1] > t[3]);
    const order = list.filter((p) => p.show && p.map).sort((a, b) =>
      Number(b.pin.el.classList.contains('is-on')) - Number(a.pin.el.classList.contains('is-on')) || b.pin.weight - a.pin.weight);
    for (const p of list) if (!p.show || !p.map) p.pin.el.dataset.label = 'off';
    for (const p of order) {
      const self = taken.find((t) => t[0] === p.x - 7 && t[1] === p.y - 7) || [];
      const h = 18, w = p.pin.labelW;
      const right = [p.x + 12, p.y - h, p.x + 14 + w, p.y + h];
      const left = [p.x - 14 - w, p.y - h, p.x - 12, p.y + h];
      const top = [p.x - w / 2, p.y - 9 - 2 * h, p.x + w / 2, p.y - 9];
      const bottom = [p.x - w / 2, p.y + 9, p.x + w / 2, p.y + 9 + 2 * h];
      const fits = (r: number[]) => free(r, self) && r[0] > 0 && r[2] < this.width && r[1] > 0 && r[3] < this.height;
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

  /** the + / − buttons on the map */
  zoom(by: number) {
    if (this.mode !== 'map') return;
    this.cam.z *= by;
    this.clampCam();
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
    if (this.pointers.size === 2 && this.mode === 'map') {
      const gap = this.pinchGap();
      if (this.down.pinch && gap) { this.cam.z *= this.down.pinch / gap; this.clampCam(); }
      this.down.pinch = gap;
      return;
    }
    if (this.mode === 'globe') {
      const r = 2.4 / Math.max(240, Math.min(this.width, this.height));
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
    el.style.cursor = hit && this.opts.tourCountries.has(hit.name) ? 'pointer' : hit ? 'help' : 'grab';
  }

  /** the country under the pointer, on the flat map */
  private countryAt(e: PointerEvent): CountryMesh | null {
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
