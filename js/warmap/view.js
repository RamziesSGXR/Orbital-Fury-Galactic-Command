// THE WAR MAP'S BOARD (docs/vision/war-map.md section 4): the war room's table zoomed until it fills the screen. Tilted,
// from above (about 50 degrees, as the old map), turnable, zoomed from the whole small map down to one world. Worlds are
// lit spheres in their type's colours (the station's planets, js/orbit/planets.js), with their atmosphere's rim; lanes
// thin light; an owner's ring round each world, its orbit; fleets are the fleet battle's own ship models, on that ring; none of it to scale (FEEDBACK.md, 1 December 2026) (the fleet's biggest
// ship stands for it: docs/ASSETS.md); the enemies' fleets you can see heading somewhere are drawn ahead along their
// lanes. What is read (names, counts, countdowns, the battle waiting) is HTML over this, placed with proj() (warmap/panels.js).
// Map units: the rules' x and y are this scene's x and z; y is up.
import * as THREE from '../vendor/three.js';
import { modelJSON, staticGeo } from '../model3d.js';
import { paintWorld, WORLDS } from '../orbit/planets.js';
import { SHIPS } from '../space/config.js';
import { TYPES, NONE, SIDE, radiusOf, orbitOf } from './config.js';
import { livery } from '../core/livery.js';

const EL = 50 * Math.PI / 180, FOV = 38, RIM = 74;
const SHIP_LEN = { corvette: 1.15, frigate: 1.45, transport: 1.35, destroyer: 1.75, cruiser: 2.25, carrier: 2.35 };
const SHIP_K = 1.5;     // (FEEDBACK.md: not to scale) the fleets' models half as big again
const BOAT = 'fed_vanguard_boat', BOAT_LEN = 0.9;     // (a Vanguard team's own boat: the fleet session's model, smaller than a corvette)
export { radiusOf, orbitOf };     // (the board's sizes: config.js)
const rnd = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
// (FEEDBACK.md: the livery) the player's livery on our hulls, as the fleet battle and the menu's fleet put it on them
function ownPaint() {
  let L = null; try { L = livery().colours; } catch { /* no livery yet */ }
  return { sp_fed_livery: (L && L.secondary) || '#7fe9e0', sp_fed_livery_accent: (L && L.accent) || '#e8eef0', sp_fed_glow: (L && L.glow) || '#7fe9e0' };
}

function dotTexture() {
  const n = 64, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(cv);
}
// the galaxy's own light under the board: a soft core and loose arms, painted once
function glowTexture() {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), R = rnd(7);
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(150,190,205,0.32)'); g.addColorStop(0.2, 'rgba(90,140,165,0.16)'); g.addColorStop(0.6, 'rgba(40,70,95,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, n, n); c.globalCompositeOperation = 'lighter';
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 700; i++) {
    const t = R(), a = arm * 2.094 + t * 4.2 + (R() - 0.5) * 0.5, r = (0.05 + t * 0.44) * n + (R() - 0.5) * 26, s = 2 + R() * 9;
    const x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, q = c.createRadialGradient(x, y, 0, x, y, s);
    q.addColorStop(0, `rgba(${120 + R() * 60 | 0},${170 + R() * 50 | 0},${200 + R() * 40 | 0},${0.035 + R() * 0.05})`); q.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = q; c.fillRect(x - s, y - s, s * 2, s * 2);
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
const ATMO = { vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(c * 0.8 + 0.2, pow(f, 3.0) * 0.7 * k); }' };

export class WarView {
  constructor(canvas) {
    this.canvas = canvas;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    R.setClearColor(0x040608, 1);
    const S = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 5000);
    S.add(new THREE.HemisphereLight(0x9fb8cc, 0x0c1014, 0.5));
    const sun = this.sun = new THREE.DirectionalLight(0xfff2dc, 2.6); sun.position.set(-40, 60, 30); S.add(sun);
    const Rn = rnd(11), dot = this.dot = dotTexture();
    // the far stars
    { const n = 1600, pos = new Float32Array(n * 3), cl = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const a = Rn() * 6.283, y = (Rn() - 0.35) * 1.6, r = 1400 + Rn() * 800, k = Math.sqrt(Math.max(0.05, 1 - Math.min(1, y * y))); pos.set([Math.cos(a) * r * k, y * r * 0.6 - 400, Math.sin(a) * r * k], i * 3); const b = 0.4 + Rn() * 0.5, w = Rn(); cl.set([b * (0.8 + 0.2 * w), b * 0.9, b * (1 - 0.2 * w)], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, map: dot, transparent: true, depthWrite: false })); S.add(this.stars); }
    // the galaxy's glow under the board, and the table's faint grid (the table: one group, scaled to the map's size: setWar)
    const T = this.table = new THREE.Group(); S.add(T); this.k = 1;
    { const m = new THREE.Mesh(new THREE.CircleGeometry(RIM, 96), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
      m.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = 0.5 + (v - 0.5) * RIM * 2 / 320; }); m.rotation.x = -Math.PI / 2; m.position.y = -6; T.add(m); }
    // the war room's table (docs/vision/war-map.md, 30 November: the room shows only when zoomed out): its lit rim, its dark
    // top beyond the hologram, and the dim room past it; red while a world of ours is under attack
    { const rim = new THREE.Mesh(new THREE.RingGeometry(RIM, RIM + 1.1, 192), new THREE.MeshBasicMaterial({ color: 0x7fe9e0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      rim.rotation.x = -Math.PI / 2; rim.position.y = -5.5; T.add(rim); this.rim = rim;
      const glow = new THREE.Mesh(new THREE.RingGeometry(RIM - 3, RIM + 4, 192), new THREE.MeshBasicMaterial({ color: 0x7fe9e0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = -5.6; T.add(glow); this.rimGlow = glow;
      const top = new THREE.Mesh(new THREE.RingGeometry(RIM + 1.1, RIM + 26, 192), new THREE.MeshStandardMaterial({ color: 0x15191b, roughness: 0.55, metalness: 0.6, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      top.rotation.x = -Math.PI / 2; top.position.y = -5.8; T.add(top); this.top = top; }
    { const pts = []; for (let r = 18; r <= 66; r += 16) for (let i = 0; i < 96; i++) { const a = i / 96 * 6.2832, b = (i + 1) / 96 * 6.2832; pts.push(Math.cos(a) * r, -0.6, Math.sin(a) * r * 0.72, Math.cos(b) * r, -0.6, Math.sin(b) * r * 0.72); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      T.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x7fe9e0, transparent: true, opacity: 0.05 }))); }
    this.board = new THREE.Group(); S.add(this.board);
    this.geos = new Map(); this.wanted = new Set(); this.worlds = []; this.fleets = new Map(); this.boats = new Map();
    this.col = { fed: new THREE.Color(SIDE.fed.colour), foundry: new THREE.Color(SIDE.foundry.colour), molt: new THREE.Color(SIDE.molt.colour), talon: new THREE.Color(SIDE.talon.colour), none: new THREE.Color(NONE.colour) };     // (step 5: each enemy its own)
    this.tx = 0; this.tz = 0; this.az = -Math.PI / 2; this.zoom = 1; this.d0 = 120; this.w = this.h = 1; this.fly = null;
    this.ray = new THREE.Raycaster();
  }
  setColours(own) { this.col.fed.set(own); this.sig = ''; }
  // a livery changed mid-war: our side's colour, and our hulls (and the Vanguards' boats) painted again
  restyle(own) {
    this.setColours(own);
    for (const k of [...this.geos.keys()]) if (k.startsWith('fed_')) { this.geos.delete(k); this.wanted.delete(k); }
    for (const o of this.boats.values()) if (o.mesh) { o.g.remove(o.mesh); o.mesh = null; }
    this.want([...new Set([...this.fleets.values()].map((o) => o.key).filter((k) => k && k.startsWith('fed_'))), ...(this.boats.size ? [BOAT] : [])]);
  }

  // ---------------------------------------------------------------- the camera
  resize() {
    const r = this.canvas.getBoundingClientRect(), w = Math.max(1, r.width | 0), h = Math.max(1, r.height | 0); this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // far enough that the whole small map is on screen at zoom 1, across and from front to back
    const tv = Math.tan(FOV * Math.PI / 360), th = tv * this.camera.aspect;
    this.d0 = Math.max(64 * this.k / th, 50 * this.k * Math.sin(EL) / tv); this.place();
  }
  get dist() { return this.d0 / this.zoom; }
  get ppu() { return this.h / 2 / Math.tan(FOV * Math.PI / 360) / this.dist; }
  place() {
    const lim = 60 * this.k, l = Math.hypot(this.tx, this.tz); if (l > lim) { this.tx *= lim / l; this.tz *= lim / l; }
    const fx = Math.cos(this.az), fz = Math.sin(this.az), d = this.dist, c = this.camera;
    c.position.set(this.tx - fx * d * Math.cos(EL), d * Math.sin(EL), this.tz - fz * d * Math.cos(EL)); c.lookAt(this.tx, 0, this.tz); c.updateMatrixWorld();
  }
  pan(dx, dy) { const fx = Math.cos(this.az), fz = Math.sin(this.az), k = 1 / this.ppu; this.tx += (fz * dx + fx * dy / Math.sin(EL)) * k; this.tz += (-fx * dx + fz * dy / Math.sin(EL)) * k; this.fly = null; this.place(); }
  turn(da) { this.az += da; this.fly = null; this.place(); }
  zoomAt(f, x, y) {
    const before = this.ground(x, y); this.zoom = Math.max(0.55, Math.min(7, this.zoom * f)); this.place();
    const after = this.ground(x, y); if (before && after) { this.tx += before[0] - after[0]; this.tz += before[1] - after[1]; this.place(); }
    this.fly = null;
  }
  // swoop to a world (double-click, the list, a battle waiting)
  focus(x, z, zoom = 3.2) { this.fly = { x, z, zoom, x0: this.tx, z0: this.tz, k0: this.zoom, t: 0 }; }
  home() { this.fit(this.left || 0, true); }
  // the whole small map in the room left of the list (left: its width in pixels), from front to back
  fit(left = 0, fly = false) {
    this.left = left; const z = Math.min(1, (this.w - left - 24) / this.w * 128 / 106);
    const was = [this.tx, this.tz, this.zoom]; this.tx = 0; this.tz = 2; this.zoom = z; this.place(); this.pan(left / 2, 0);
    if (fly) { const to = [this.tx, this.tz, this.zoom]; [this.tx, this.tz, this.zoom] = was; this.place(); this.focus(to[0], to[1], to[2]); }
  }
  // the screen point of a world point, and whether it is in front of the camera
  proj(x, y, z) { V.set(x, y, z).project(this.camera); return { x: (V.x + 1) / 2 * this.w, y: (1 - V.y) / 2 * this.h, in: V.z < 1 && V.x > -1.2 && V.x < 1.2 && V.y > -1.2 && V.y < 1.2 }; }
  ground(x, y) {
    V.set(x / this.w * 2 - 1, 1 - y / this.h * 2, 0.5).unproject(this.camera); const c = this.camera.position, dy = V.y - c.y;
    if (Math.abs(dy) < 1e-6) return null; const t = -c.y / dy; if (t <= 0) return null;
    return [c.x + (V.x - c.x) * t, c.z + (V.z - c.z) * t];
  }
  pick(x, y) {
    this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.camera);
    // (FEEDBACK.md: "hard to see what your selecting") a fleet before the world it is at: the fleets' marks first, then the worlds with their orbits
    const f = this.ray.intersectObjects([...this.fleets.values()].map((o) => o.hit), false); if (f.length) return f[0].object.userData.pick;
    const w = this.ray.intersectObjects(this.worlds.map((o) => o.hit), false); return w.length ? w[0].object.userData.pick : null;
  }

  // ---------------------------------------------------------------- a war to draw
  setWar(g) {
    if (this.of === g) return; this.of = g;
    // (step 5) a bigger map: the table, the camera's reach and the fit grow with it (the small map is the measure, k 1)
    this.k = Math.max(1, ...g.worlds.map((w) => Math.max(Math.abs(w.x) / 50, Math.abs(w.y) / 36))); this.table.scale.set(this.k, 1, this.k); this.resize();
    for (const o of this.worlds) this.board.remove(o.g); for (const o of this.fleets.values()) this.board.remove(o.g);
    this.worlds = []; this.fleets.clear(); for (const o of this.boats.values()) this.board.remove(o.g); this.boats.clear(); if (this.lanes) { this.board.remove(this.lanes); this.board.remove(this.paths); }
    for (const w of g.worlds) {
      const r = radiusOf(w), grp = new THREE.Group(); grp.position.set(w.x, 0, w.y);
      const paint = TYPES[w.type].paint, tex = paintWorld(paint, 1000 + w.id * 37 + g.seed % 997, 256);
      const mt = new THREE.CanvasTexture(tex.map); mt.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: mt, roughness: 0.95, metalness: 0 });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), mat); ball.rotation.set(0.25, w.id, 0.1); grp.add(ball);
      if (tex.clouds) { const ct = new THREE.CanvasTexture(tex.clouds); ct.colorSpace = THREE.SRGBColorSpace; ball.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.01, 40, 24), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false, roughness: 1 }))); }
      const atmoC = WORLDS[paint] && WORLDS[paint].atmo ? WORLDS[paint].atmo : 0x8090a0;
      const atmo = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 32, 20), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(atmoC) }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...ATMO }));
      grp.add(atmo);
      // the owner's ring, flat on the table: the world's orbit (FEEDBACK.md: the orbit, the world and the ships told apart), and the selection's
      const ro = orbitOf(w), ring = new THREE.Mesh(new THREE.RingGeometry(ro - 0.16, ro + 0.16, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = -0.05; grp.add(ring);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(r * 2.4, 48), new THREE.MeshBasicMaterial({ map: this.dot, color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = -0.3; grp.add(halo);
      const sel = new THREE.Mesh(new THREE.RingGeometry(ro + 0.9, ro + 1.5, 96), new THREE.MeshBasicMaterial({ color: 0xf5d547, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      sel.rotation.x = -Math.PI / 2; sel.visible = false; grp.add(sel);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(ro + 0.4, 12, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.pick = { kind: 'world', id: w.id }; grp.add(hit);
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r, 1)), new THREE.LineBasicMaterial({ color: 0x8b95a3, transparent: true, opacity: 0.32, depthWrite: false })); outline.visible = false; grp.add(outline);
      this.board.add(grp);
      this.worlds.push({ id: w.id, g: grp, ball, mat, atmo, ring, halo, sel, hit, outline, r, base: mat.color.clone() });
    }
    // the lanes: thin light, in the holder's colour where one side holds both ends
    const pos = new Float32Array(g.lanes.length * 6); g.lanes.forEach(([a, b], i) => { const p = g.worlds[a], q = g.worlds[b]; pos.set([p.x, -0.1, p.y, q.x, -0.1, q.y], i * 6); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.lanes.length * 6), 3));
    this.lanes = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false })); this.board.add(this.lanes);
    // what is drawn ahead of fleets: the enemies' on their way (and the selected fleet's way, in our colour)
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); pg.setDrawRange(0, 0);
    this.paths = new THREE.LineSegments(pg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })); this.paths.frustumCulled = false; this.board.add(this.paths);
    this.sig = ''; this.fly = null; this.fit(this.left || 0);
  }
  // the fleet battle's models, fetched once (a stand-in wedge until each comes)
  async want(keys) {
    for (const k of keys) {
      if (this.geos.has(k) || this.wanted.has(k)) continue; this.wanted.add(k);
      const d = await modelJSON(`assets/models/sp_${k}.json`);
      let geo; if (d) { geo = staticGeo(d, k.startsWith('fed_') ? ownPaint() : null); geo.computeBoundingBox(); } else { geo = new THREE.ConeGeometry(0.3, 1, 5); geo.rotateX(Math.PI / 2); }
      this.geos.set(k, geo);
      for (const o of this.fleets.values()) if (o.key === k) this._model(o);
    }
  }
  _model(o) {
    if (o.mesh) { o.g.remove(o.mesh); o.mesh = null; }
    const geo = this.geos.get(o.key); if (!geo) return;
    const D = SHIPS[o.key], L = (SHIP_LEN[D.cls] || 1.4) * SHIP_K, len = geo.boundingBox ? geo.boundingBox.max.z - geo.boundingBox.min.z : 1;
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 })); m.scale.setScalar(L / Math.max(1e-3, len));
    o.g.add(m); o.mesh = m;
  }
  _fleet(f) {
    let o = this.fleets.get(f.id); if (o) return o;
    const g = new THREE.Group(), hit = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.pick = { kind: 'fleet', id: f.id }; g.add(hit);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(3.4); glow.position.y = -0.35; g.add(glow);
    o = { id: f.id, g, hit, glow, key: null, mesh: null, pos: new THREE.Vector3(), seen: true }; this.fleets.set(f.id, o); this.board.add(g); return o;
  }
  // where a fleet is on the board: in orbit (ours to the west of the world, theirs to the east), or on its lane
  fleetPos(g, f, out = new THREE.Vector3()) {
    if (f.lane) { const a = g.worlds[f.lane.from], b = g.worlds[f.lane.to], t = Math.min(1, f.lane.t / f.lane.days), ra = orbitOf(a), rb = orbitOf(b), L = Math.hypot(b.x - a.x, b.y - a.y), u = ra / L + t * Math.max(0, 1 - (ra + rb) / L);
      return out.set(a.x + (b.x - a.x) * u, 1.2, a.y + (b.y - a.y) * u); }
    const w = g.worlds[f.at], guard = f.guard != null, same = g.fleetsAt(f.side, f.at).filter((x) => (x.guard != null) === guard), k = same.indexOf(f), n = same.length, r = orbitOf(w);
    // on the orbit's ring, about 5 apart: a station's guard on its top by the station (ours to its west), the rest on the sides
    const a = (guard ? -Math.PI / 2 + (f.side === 'fed' ? -0.55 : 0.55) : f.side === 'fed' ? Math.PI : 0) + (k - (n - 1) / 2) * Math.min(0.9, 5 / r);
    return out.set(w.x + Math.cos(a) * r, 0.8, w.y + Math.sin(a) * r);
  }
  // each frame: the board follows the war (ui: { sel: worldId, fleet: fleetId, threatened: Set, now })
  sync(g, ui, real) {
    const t = ui.now || 0;
    // the owner's colours, fog and selection
    for (const o of this.worlds) {
      const w = g.worlds[o.id], vis = g.visible(o.id), owner = vis ? w.owner : w.seen ? w.seen.owner : null, c = owner ? this.col[owner] : this.col.none;
      o.ring.material.color.copy(c); o.ring.material.opacity = vis ? (owner ? 0.95 : 0.45) : 0.22;
      o.halo.material.color.copy(c); o.halo.material.opacity = vis ? (owner ? 0.22 : 0.08) : 0.04;
      o.ball.visible = vis; o.atmo.visible = vis; o.outline.visible = !vis; if (!vis) o.outline.rotation.y += real * 0.05;
      o.sel.visible = ui.sel === o.id; if (o.sel.visible) o.sel.material.opacity = 0.75 + 0.25 * Math.sin(t * 4);
      const thr = ui.threatened && ui.threatened.has(o.id); o.ring.scale.setScalar(thr ? 1 + 0.06 * (0.5 + 0.5 * Math.sin(t * 5)) : 1);
      o.ball.rotation.y += real * 0.03;
    }
    // the lanes
    { const cl = this.lanes.geometry.attributes.color, sig = g.lanes.map(([a, b]) => (g.worlds[a].owner || '-') + (g.worlds[b].owner || '-')).join('') + this.col.fed.getHexString();
      if (sig !== this.sig) { this.sig = sig; g.lanes.forEach(([a, b], i) => { const A = g.worlds[a].owner, B = g.worlds[b].owner, c = A && A === B ? this.col[A] : this.col.none, k = A && A === B ? 0.55 : 0.32; for (const j of [0, 1]) cl.setXYZ(i * 2 + j, c.r * k, c.g * k, c.b * k); }); cl.needsUpdate = true; } }
    // the fleets
    const live = new Set();
    for (const f of g.fleets) {
      const seen = g.fleetSeen(f); if (!seen) continue; live.add(f.id);
      const o = this._fleet(f), lead = f.ships.reduce((a, s) => (!a || SHIPS[s.key].cost > SHIPS[a.key].cost ? s : a), null).key;
      if (o.key !== lead) { o.key = lead; this.want([lead]); this._model(o); }
      this.fleetPos(g, f, o.pos); o.g.position.lerp(o.pos, Math.min(1, real * 8 + (o.placed ? 0 : 1))); o.placed = true;
      // facing: along the lane, or toward the world's far side in orbit (ours east, theirs west)
      let yaw; if (f.lane) { const a = g.worlds[f.lane.from], b = g.worlds[f.lane.to]; yaw = Math.atan2(b.x - a.x, b.y - a.y); } else yaw = f.side === 'fed' ? Math.PI / 2 : -Math.PI / 2;
      o.g.rotation.y = yaw; o.glow.material.color.copy(this.col[f.side]); o.glow.material.opacity = ui.fleet === f.id ? 0.95 : 0.5;
      o.g.visible = true;
    }
    for (const [id, o] of this.fleets) if (!live.has(id)) { this.board.remove(o.g); this.fleets.delete(id); }
    // (step 4, piece 3) a Vanguard team alone in its own boat: the boat on its lane (the fleet session's model), under its badge
    const boats = new Set();
    for (const t of g.teams || []) {
      if (!t.trip) continue; boats.add(t.id); let o = this.boats.get(t.id);
      if (!o) { const grp = new THREE.Group(), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(1.5); grp.add(glow); o = { g: grp, glow, mesh: null }; this.boats.set(t.id, o); this.board.add(grp); this.want([BOAT]); }
      const geo = this.geos.get(BOAT);
      if (!o.mesh && geo) { const len = geo.boundingBox ? geo.boundingBox.max.z - geo.boundingBox.min.z : 1; o.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 })); o.mesh.scale.setScalar(BOAT_LEN / Math.max(1e-3, len)); o.g.add(o.mesh); }
      const a = g.worlds[t.trip.from], b = g.worlds[t.trip.to], k = Math.max(0, Math.min(1, t.trip.t / t.trip.days)), ra = orbitOf(a), rb = orbitOf(b), L = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = ra / L + Math.max(0, 1 - (ra + rb) / L) * k;
      o.g.position.set(a.x + (b.x - a.x) * u, 1.2, a.y + (b.y - a.y) * u); o.g.rotation.y = Math.atan2(b.x - a.x, b.y - a.y); o.glow.material.color.copy(this.col.fed);
    }
    for (const [id, o] of this.boats) if (!boats.has(id)) { this.board.remove(o.g); this.boats.delete(id); }
    // drawn ahead: the enemies' fleets you can see on their way (to the world they go for), each in its colour; the selected fleet's way
    const P = this.paths.geometry.attributes.position, C = this.paths.geometry.attributes.color; let n = 0;
    const seg = (x0, z0, x1, z1, c, dash) => { const L = Math.hypot(x1 - x0, z1 - z0), steps = dash ? Math.max(1, Math.floor(L / 1.2)) : 1;
      for (let i = 0; i < steps && n < 598; i += dash ? 2 : 1) { const u0 = i / steps, u1 = Math.min(1, (i + 1) / steps); P.setXYZ(n, x0 + (x1 - x0) * u0, 0.6, z0 + (z1 - z0) * u0); P.setXYZ(n + 1, x0 + (x1 - x0) * u1, 0.6, z0 + (z1 - z0) * u1); C.setXYZ(n, c.r, c.g, c.b); C.setXYZ(n + 1, c.r, c.g, c.b); n += 2; } };
    const way = (f, c, dash) => { const o = this.fleets.get(f.id); if (!o) return; let x = o.g.position.x, z = o.g.position.z; const pts = [...(f.lane ? [f.lane.to] : []), ...f.path];
      for (const id of pts) { const w = g.worlds[id]; seg(x, z, w.x, w.y, c, dash); x = w.x; z = w.y; } };
    // (step 5) each enemy's way of war, seen on the board (docs/vision/war-map.md section 9 item 7): the Molt's creep along the
    // lanes from their worlds into an infested one, as far as the infestation has got; the Talon's fleets streak as they go
    const twin = (x0, z0, x1, z1, c) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ox = -(z1 - z0) / L * 0.22, oz = (x1 - x0) / L * 0.22; seg(x0 + ox, z0 + oz, x1 + ox, z1 + oz, c, false); seg(x0 - ox, z0 - oz, x1 - ox, z1 - oz, c, false); };
    if (this.col.molt) for (const w of g.worlds) if (w.blight > 0.02 && w.owner !== 'molt' && g.visible(w.id)) for (const j of g.neighbours(w.id)) { const m = g.worlds[j]; if (m.owner === 'molt') twin(m.x, m.y, m.x + (w.x - m.x) * w.blight, m.y + (w.y - m.y) * w.blight, this.col.molt); }
    for (const f of g.fleets) if (f.side === 'talon' && f.lane && g.fleetSeen(f)) { const o = this.fleets.get(f.id), a = g.worlds[f.lane.from]; if (!o) continue; const x = o.g.position.x, z = o.g.position.z, d = Math.hypot(x - a.x, z - a.y), k = d > 0.01 ? Math.min(1, 9 / d) : 0; this.streak ||= this.col.talon.clone().lerp(new THREE.Color(1, 1, 1), 0.45); twin(x, z, x + (a.x - x) * k, z + (a.y - z) * k, this.streak); twin(x, z, x + (a.x - x) * k * 0.5, z + (a.y - z) * k * 0.5, this.streak); }
    for (const f of g.fleets) if (f.side !== 'fed' && g.fleetSeen(f) && (f.lane || f.path.length)) way(f, this.col[f.side] || this.col.foundry, true);
    const sf = ui.fleet != null ? g.F(ui.fleet) : null; if (sf && sf.side === 'fed') way(sf, this.col.fed, false);
    P.needsUpdate = true; C.needsUpdate = true; this.paths.geometry.setDrawRange(0, n);
    // the room: the table's rim and top come up as the view widens, the stars go down; red alert dims it all to red
    { const k = Math.max(0, Math.min(1, (1.02 - this.zoom) / 0.32)), red = ui.alert ? 0.6 + 0.4 * Math.sin(t * 2.4) : 0;
      this.rim.material.opacity = 0.25 + 0.65 * k; this.rimGlow.material.opacity = (0.06 + 0.16 * k) * (ui.alert ? 1.6 : 1); this.top.material.opacity = k;
      for (const m of [this.rim.material, this.rimGlow.material]) m.color.setRGB(0.5 + 0.5 * red, 0.91 * (1 - red) + 0.25 * red, 0.88 * (1 - red) + 0.2 * red);
      this.stars.material.opacity = 1 - 0.75 * k; }
    // the swoop
    if (this.fly) { const F = this.fly; F.t = Math.min(1, F.t + real * 1.6); const e = F.t * F.t * (3 - 2 * F.t);
      this.tx = F.x0 + (F.x - F.x0) * e; this.tz = F.z0 + (F.z - F.z0) * e; this.zoom = F.k0 + (F.zoom - F.k0) * e; this.place(); if (F.t >= 1) this.fly = null; }
    this._fxStep(real, t);
  }
  // ---------------------------------------------------------------- the map's impact (December 2026; docs/BEST-PRACTICES.md
  // section 4, FEEDBACK.md 3 December: "boring and disconnected", "effects"): what happens on the board lands with a flash, rings
  // washing out in the side's colour and, for what matters to us, a shake of the camera. Board-game readable: flat rings on the
  // table, a flash that is gone in a moment, nothing that stays.
  //   fx(x, z, { colour, rings: [{ r0, r1, dur, delay, w }], flash: size, up }) at a map point; shake(k): trauma 0..1
  fx(x, z, o = {}) {
    if (!this.fxG) { this.fxG = new THREE.Group(); this.board.add(this.fxG); this.fxL = []; this.ringGeo = new THREE.RingGeometry(0.955, 1, 72); }
    const c = new THREE.Color(o.colour || 0xffffff), dim = this.soft ? 0.55 : 1;
    for (const q of o.rings || []) {
      const m = new THREE.Mesh(q.w ? new THREE.RingGeometry(1 - q.w, 1, 72) : this.ringGeo, new THREE.MeshBasicMaterial({ color: q.colour ? new THREE.Color(q.colour) : c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.15 + (o.up || 0), z); m.visible = false; this.fxG.add(m);
      this.fxL.push({ m, own: !!q.w, t: -(q.delay || 0), dur: q.dur || 1.2, r0: q.r0 || 1, r1: q.r1 || 8, a: (q.a ?? 0.7) * dim, kind: 'ring' });
    }
    if (o.flash) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: c.clone().lerp(new THREE.Color(1, 1, 1), 0.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.set(x, 1.5 + (o.up || 0), z); this.fxG.add(s);
      this.fxL.push({ m: s, t: -(o.flashDelay || 0), dur: o.flashDur || 0.55, size: o.flash, a: 0.8 * dim, kind: 'flash' });
    }
  }
  shake(k) { this.trauma = Math.min(1, (this.trauma || 0) + k * (this.shakeK ?? 1)); }
  _fxStep(real, t) {
    if (this.fxL && this.fxL.length) {
      const minU = 26 / Math.max(1e-3, this.ppu);     // (a flash never smaller than about 26 pixels: it reads zoomed out)
      this.fxL = this.fxL.filter((e) => {
        e.t += real; if (e.t < 0) return true;
        const u = Math.min(1, e.t / e.dur);
        if (e.kind === 'ring') { const r = e.r0 + (e.r1 - e.r0) * (1 - (1 - u) * (1 - u)); e.m.visible = true; e.m.scale.setScalar(r); e.m.material.opacity = e.a * (1 - u) * Math.min(1, e.t * 12); }
        else { const s = Math.max(minU, e.size) * (u < 0.18 ? 0.4 + 0.6 * u / 0.18 : 1 + 0.35 * u); e.m.scale.setScalar(s); e.m.material.opacity = e.a * (u < 0.18 ? 1 : (1 - u) / 0.82); }
        if (u >= 1) { this.fxG.remove(e.m); e.m.material.dispose(); if (e.own) e.m.geometry.dispose(); return false; }
        return true;
      });
    }
    // the shake: trauma squared, smooth wobble on separate frequencies per axis, an offset by distance so it looks the same at every zoom
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - real * 0.9); const s = this.trauma * this.trauma, d = this.dist * 0.014 * s, c = this.camera, n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 1.7) * 0.4;
      this.place(); c.position.x += n(31, 1) * d; c.position.y += n(27, 4) * d * 0.6; c.position.z += n(35, 7) * d; c.rotateZ(n(23, 2) * 0.035 * s); c.updateMatrixWorld(); this._shook = true;
    } else if (this._shook) { this._shook = false; this.place(); }
  }
  render() { this.renderer.render(this.scene, this.camera); }
  worldScreen(g, id) { const w = g.worlds[id], o = this.worlds[id]; return this.proj(w.x, 0, w.y + (o ? 0 : 0)); }
  fleetScreen(id) { const o = this.fleets.get(id); if (!o) return null; V2.copy(o.g.position); return this.proj(V2.x, V2.y + 0.9, V2.z); }
  boatScreen(id) { const o = this.boats.get(id); if (!o) return null; V2.copy(o.g.position); return this.proj(V2.x, V2.y + 0.9, V2.z); }     // (a team's own boat: its badge rides above it)
}
