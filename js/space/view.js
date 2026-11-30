// THE SPACE BATTLE, DRAWN (GC 0.99, docs/SPACE.md). It reads a Battle (js/space/sim.js) each frame and draws it: the world
// below and its sun, the ships from their models with their turrets turning to aim, the craft, the shells, missiles and
// their trails, point-defence tracers, hits, shields flaring, ships breaking up. And what keeps full 3D readable: a grid at
// the height of the selected ships, a line from every ship down (or up) to it, range rings, and the move disc.
//
// Units: the battle is in metres; the scene is in tenths of that (K), so a 300 m cruiser is 30 units across.
// A model's frame (the exporter turns Blender's -Y bow and +Z up into +Z bow and +Y up): +Z forward, +Y up, -X right.
import * as THREE from '../vendor/three.js';
import { staticGeo, modelJSON } from '../model3d.js';
import { paintWorld, WORLDS, WORLD_TYPES } from '../orbit/planets.js';
import { RNG } from '../orbit/rng.js';
import { SHIPS, CRAFT, WEAPONS } from './config.js';

export const K = 0.1;
const SIDE_COL = { a: new THREE.Color('#59e6d8'), b: new THREE.Color('#ff7a3d') };
const SHOT_COL = { fed: new THREE.Color('#bff6ff'), foundry: new THREE.Color('#ffb36b') };
const GLOW_RE = /glow|light|lamp|emit|vent|engine|neon|window|run|beacon|furnace|thrust/i;
const v3 = (a) => new THREE.Vector3(a[0] * K, a[1] * K, a[2] * K);
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3(), TMPM = new THREE.Matrix4(), TMPQ = new THREE.Quaternion(), TMPQ2 = new THREE.Quaternion(), TMPQ3 = new THREE.Quaternion(), TMPE = new THREE.Euler(), TMPS = new THREE.Vector3(1, 1, 1);

// a ship's frame as a rotation: model X to -right (= up x fwd), Y to up, Z to fwd
function basis(fwd, up, out = new THREE.Matrix4()) {
  const f = TMP.set(fwd[0], fwd[1], fwd[2]).normalize(), u = TMP2.set(up[0], up[1], up[2]).normalize();
  const x = new THREE.Vector3().crossVectors(u, f).normalize(), uu = new THREE.Vector3().crossVectors(f, x);
  return out.makeBasis(x, uu, f);
}
// world position of a point given in a ship's frame as fractions of its half-size (config.js)
export function frameAt(s, f, r, u, out = new THREE.Vector3()) {
  const d = SHIPS[s.key], fw = s.fwd, up = s.up;
  const rx = fw[1] * up[2] - fw[2] * up[1], ry = fw[2] * up[0] - fw[0] * up[2], rz = fw[0] * up[1] - fw[1] * up[0];     // right = fwd x up
  const a = f * d.L / 2, b = r * d.W / 2, c = u * d.H / 2;
  return out.set((s.pos[0] + fw[0] * a + rx * b + up[0] * c) * K, (s.pos[1] + fw[1] * a + ry * b + up[1] * c) * K, (s.pos[2] + fw[2] * a + rz * b + up[2] * c) * K);
}

// a model file to a geometry in metres in the model's frame, with aGlow on the triangles that give light
function shipGeo(d) {
  const g = staticGeo(d);
  const nt = d.nt, glow = new Float32Array(nt * 3);
  if (d.pal && d.mi) {
    const b = atob(d.mi), lit = d.pal.map((n) => GLOW_RE.test(n));
    for (let t = 0; t < nt; t++) if (lit[b.charCodeAt(t)]) glow[t * 3] = glow[t * 3 + 1] = glow[t * 3 + 2] = 1;
  }
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  g.computeBoundingSphere();
  return g;
}
// a stand-in when a model is not there: a wedge of the ship's size
function standIn(L, W, H) {
  const g = new THREE.CylinderGeometry(0.0, 1, 1, 6, 1); g.rotateX(Math.PI / 2); g.scale(W / 2, H / 2, L);
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const c = new Float32Array(g.attributes.position.count * 3).fill(0.42); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function hullMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.5, envMap: env, envMapIntensity: 0.55 });
  m.userData.glow = { value: 2.4 }; m.userData.burn = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = m.userData.glow; sh.uniforms.uBurn = m.userData.burn;
    sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = 'uniform float uGlow;\nuniform float uBurn;\nvarying float vGlow;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.62 * uBurn * (1.0 - vGlow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlow;');
  };
  return m;
}
// a soft round glow, for engines, flashes and the sun
function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class SpaceView {
  constructor(canvas) {
    this.canvas = canvas;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    const s = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 30000);
    // the sky is a scene of its own, drawn first by a camera that turns with this one but never moves: stars, the sun, the
    // world below and its moons are always where they are, and nothing in them fights the battle for depth
    this.bg = new THREE.Scene(); this.bg.background = new THREE.Color('#020306'); this.bgCam = new THREE.PerspectiveCamera(48, 1, 50, 900000);
    this.bgSun = new THREE.DirectionalLight(0xfff1dc, 2.1); this.bg.add(this.bgSun); this.bg.add(new THREE.AmbientLight(0x8fa4c0, 0.04));
    R.autoClear = false;
    this.camera.position.set(0, 420, -1300);
    this.controls = new THREE.OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 12, maxDistance: 3200, zoomSpeed: 1.1, rotateSpeed: 0.55, panSpeed: 0.9, screenSpacePanning: false, zoomToCursor: true });
    this.controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.target.set(0, 0, -300);
    // the light: the sun, a little fill from the world below, and an environment for the metal to reflect
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.2); s.add(this.sun); s.add(this.sun.target);
    this.fill = new THREE.HemisphereLight(0x22324a, 0x3a3224, 0.32); s.add(this.fill);
    s.add(new THREE.AmbientLight(0x9fb4c8, 0.05));
    this.sky = new THREE.Group(); this.bg.add(this.sky);
    this.world = new THREE.Group(); s.add(this.world);       // everything in the battle
    this.fx = new THREE.Group(); s.add(this.fx);
    this.glowT = glowTex(); this.flashT = glowTex('rgba(255,250,235,1)', 'rgba(255,190,110,0.5)');
    this.geos = new Map(); this.mats = new Map(); this.turretGeos = new Map(); this.parts = null;
    this.ships = new Map();       // id -> { g (group), hull, mat, turrets: [mesh], engines: [sprite], shield, dead }
    this.sel = new Set(); this.hover = null; this.own = 'a';
    this._buildBuffers();
    this._buildAids();
    this.newSky(7);
    this.resize();
  }

  // ---------------------------------------------------------------- the sky: stars, the sun, the world below, its moons
  newSky(seed, type = null) {
    const r = new RNG((seed * 9301 + 49297) % 233280 || 7); this.sky.clear();
    const sp = [], N = 3200, RS = 200000;
    for (let i = 0; i < N; i++) { const u = r.next() * 2 - 1, a = r.next() * Math.PI * 2; sp.push(Math.sqrt(1 - u * u) * Math.cos(a) * RS, u * RS, Math.sqrt(1 - u * u) * Math.sin(a) * RS); }
    const sz = new Float32Array(N); for (let i = 0; i < N; i++) sz[i] = r.next() < 0.06 ? 2.4 : r.next() < 0.3 ? 1.6 : 1.1;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.sky.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfeee6, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false })));
    // the world fills the bottom of the view, as from orbit; the sun to one side, lighting it
    const pa = r.range(0, Math.PI * 2), sa = pa + (r.chance(0.5) ? 1 : -1) * r.range(0.9, 1.9), se = r.range(0.55, 0.95);     // high enough to light the world's face below
    this.sunDir = new THREE.Vector3(Math.cos(sa) * Math.cos(se), Math.sin(se), Math.sin(sa) * Math.cos(se)).normalize();
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff4e0 }));
    sun.position.copy(this.sunDir).multiplyScalar(180000); sun.scale.setScalar(30000); this.sky.add(sun);
    this.sun.position.copy(this.sunDir).multiplyScalar(1000); this.sun.target.position.set(0, 0, 0); this.bgSun.position.copy(this.sunDir);
    this.worldType = type && WORLDS[type] ? type : WORLD_TYPES[r.int(WORLD_TYPES.length)];
    const W = WORLDS[this.worldType], tex = paintWorld(this.worldType, Math.floor(r.next() * 9999), 1024);
    const mapT = new THREE.CanvasTexture(tex.map); mapT.colorSpace = THREE.SRGBColorSpace; mapT.anisotropy = 4;
    // the world far below (the skybox moves with the camera, so it never slides): its day side turned up to the sun and to us
    const PR = 90000, planet = new THREE.Mesh(new THREE.SphereGeometry(PR, 160, 80), new THREE.MeshStandardMaterial({ map: mapT, roughness: 1, metalness: 0 }));
    planet.position.set(Math.cos(pa) * 12000, -PR - 14000, Math.sin(pa) * 12000);     // high orbit: the world is the lower part of the view, not all of it planet.rotation.set(r.range(-0.4, 0.4), r.range(0, 6.28), r.range(-0.3, 0.3));
    if (tex.clouds) { const ct = new THREE.CanvasTexture(tex.clouds); ct.colorSpace = THREE.SRGBColorSpace; planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.004, 160, 80), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false, roughness: 1 }))); }
    if (W.atmo) planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.008, 128, 64), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(W.atmo) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(c * 0.8 + 0.2, pow(f, 5.0) * 0.55); }' })));
    this.sky.add(planet); this.planet = planet;
    this.fill.groundColor.set(W.atmo || '#3a3224').multiplyScalar(0.6);
    for (let i = 0, nm = 1 + r.int(2); i < nm; i++) {
      const t = r.chance(0.6) ? 'moon' : r.pick(['ice', 'mars', 'desert']), mt = new THREE.CanvasTexture(paintWorld(t, Math.floor(r.next() * 9999), 256).map); mt.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r.range(2500, 6000), 48, 24), new THREE.MeshStandardMaterial({ map: mt, roughness: 1 }));
      const a = pa + (i ? -1 : 1) * r.range(0.7, 1.3), e = r.range(0.05, 0.35); m.position.set(Math.cos(a) * Math.cos(e) * 150000, Math.sin(e) * 150000, Math.sin(a) * Math.cos(e) * 150000); this.sky.add(m);
    }
    // an environment for reflections: dark space, the sun's patch and the world's glow below
    if (!this.pmrem) this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const es = new THREE.Scene(), eg = new THREE.SphereGeometry(10, 32, 16), cols = new Float32Array(eg.attributes.position.count * 3), wc = new THREE.Color(W.atmo || '#506070');
    for (let i = 0; i < eg.attributes.position.count; i++) { TMP.fromBufferAttribute(eg.attributes.position, i).normalize(); const sd = Math.max(0, TMP.dot(this.sunDir)), dn = Math.max(0, -TMP.y);
      cols[i * 3] = 0.01 + Math.pow(sd, 24) * 6 + dn * wc.r * 0.5; cols[i * 3 + 1] = 0.012 + Math.pow(sd, 24) * 5.6 + dn * wc.g * 0.5; cols[i * 3 + 2] = 0.02 + Math.pow(sd, 24) * 5 + dn * wc.b * 0.5; }
    eg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); es.add(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    if (this.env) this.env.dispose(); this.env = this.pmrem.fromScene(es, 0.02).texture;
    for (const m of this.mats.values()) { m.envMap = this.env; m.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- the models
  async loadModels(keys) {
    const want = [...new Set(keys)];
    if (!this.parts) this.parts = (await modelJSON('assets/models/sp_parts.json')) || {};
    await Promise.all(want.map(async (k) => {
      if (this.geos.has(k)) return;
      const d = await modelJSON(`assets/models/sp_${k}.json`), D = SHIPS[k] || CRAFT[k];
      this.geos.set(k, d ? shipGeo(d) : D ? standIn(D.L, D.W || D.L * 0.5, D.H || D.L * 0.25) : standIn(10, 5, 3));
    }));
    for (const t of ['fed_turret', 'fed_turret_light', 'foundry_turret', 'foundry_artillery', 'pd']) if (!this.turretGeos.has(t)) { const d = await modelJSON(`assets/models/sp_${t}.json`); this.turretGeos.set(t, d ? shipGeo(d) : null); }
  }
  _mat(faction) { let m = this.mats.get(faction); if (!m) { m = hullMaterial(this.env); m.customProgramCacheKey = () => 'sphull'; this.mats.set(faction, m); } return m; }
  _turretFor(faction, kind) { return kind === 'pd' ? 'pd' : kind === 'artillery' ? 'foundry_artillery' : faction === 'foundry' ? 'foundry_turret' : 'fed_turret'; }

  // ---------------------------------------------------------------- a battle to draw
  setBattle(b, { own = 'a', seed = 7, world = null } = {}) {
    this.b = b; this.own = own; this.sel.clear(); this.hover = null;
    for (const v of this.ships.values()) this.world.remove(v.g); this.ships.clear();
    this.newSky(seed, world);
    for (const t of this.trails.values()) t.n = 0; this.trails.clear(); this.flashes.length = 0; this.tracers.length = 0; this.debris.length = 0;
    // the camera behind our line and above it, close enough to see our biggest ship as a ship, the enemy as shapes against
    // the world (docs/vision/space-battle.md: the opening frames ships, not icons)
    const mine = b.ships.filter((s) => s.side === own), c = this._centre(mine), lead = mine.reduce((a, s) => (!a || SHIPS[s.key].L > SHIPS[a.key].L ? s : a), null);
    const dir = c.z < 0 ? 1 : -1, L = lead ? SHIPS[lead.key].L : 200, at = lead ? new THREE.Vector3(lead.pos[0] * K, lead.pos[1] * K, lead.pos[2] * K) : c;
    this.controls.target.set(at.x, at.y, at.z + dir * 1400 * K);
    this.camera.position.set(at.x + L * 0.9 * K, at.y + L * 0.75 * K, at.z - dir * L * 2.2 * K);
    this.controls.update();
  }
  _centre(list) { const c = new THREE.Vector3(); if (!list.length) return c; for (const s of list) c.add(TMP.set(s.pos[0], s.pos[1], s.pos[2])); return c.multiplyScalar(K / list.length); }
  _shipObj(s) {
    let v = this.ships.get(s.id); if (v) return v;
    const D = SHIPS[s.key], g = new THREE.Group(), mat = hullMaterial(this.env);     // its own (it darkens as it is hurt), one shader for all
    mat.customProgramCacheKey = () => 'sphull';
    const hull = new THREE.Mesh(this.geos.get(s.key) || standIn(D.L, D.W, D.H), mat); hull.scale.setScalar(K); g.add(hull);
    // turrets on the parts that carry them, turned to aim each frame
    // (sp_parts.json, from tools/blender/space.py: each part's place in the model's frame, and for a gun its mount model and
    // the way its deck faces: a belly turret hangs under the keel, a casemate or a point-defence mount looks out sideways)
    const turrets = [], P = (this.parts && this.parts[s.key]) || null, PI = (this.parts && this.parts._parts && this.parts._parts[s.key]) || [];
    D.parts.forEach((p, i) => {
      if (!/^(turret|artillery|pd)$/.test(p.kind)) return;
      const info = PI[i] || {}, mount = info.mount ? info.mount.replace(/^sp_/, '') : this._turretFor(D.faction, p.kind), tg = this.turretGeos.get(mount); if (!tg) return;
      const m = new THREE.Mesh(tg, mat); m.scale.setScalar(K); m.userData.part = i;     // built at true size for its barbette
      const at = P && P[i] ? P[i] : null;      // the model's own place for it, in its frame (metres), or config's
      if (at) m.position.set(at[0] * K, at[1] * K, at[2] * K); else m.position.set(-p.r * D.W / 2 * K, p.u * D.H / 2 * K, p.f * D.L / 2 * K);
      const up = info.up ? new THREE.Vector3(info.up[0], info.up[1], info.up[2]).normalize() : new THREE.Vector3(0, 1, 0);
      m.userData.base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      // at rest it looks along the deck toward the bow (or outboard, for a mount whose deck is the bow)
      m.userData.yaw = 0; m.userData.pitch = 0; m.quaternion.copy(m.userData.base);
      g.add(m); turrets.push(m);
    });
    // engine light: a glow at each engine, brighter under thrust
    const engines = [];
    D.parts.forEach((p, i) => { if (p.kind !== 'engine') return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color: D.faction === 'foundry' ? 0xff8a3a : 0x8fefff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const at = P && P[i]; if (at) sp.position.set(at[0] * K, at[1] * K, (at[2] - D.L * 0.03) * K); else sp.position.set(-p.r * D.W / 2 * K, p.u * D.H / 2 * K, (p.f * D.L / 2 - D.L * 0.03) * K);
      sp.scale.setScalar(D.W * K * 0.9); g.add(sp); engines.push(sp); });
    // a shield, seen only when it is hit (a soft blue skin round the hull)
    let shield = null;
    if (D.shield) { shield = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: { a: { value: 0 }, c: { value: new THREE.Color('#7fd8ff') } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float a; uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(c, (0.08 + pow(f, 2.2)) * a); }' }));
      shield.scale.set(D.W * 0.62 * K, D.H * 0.75 * K, D.L * 0.58 * K); g.add(shield); }
    v = { g, hull, mat, turrets, engines, shield, flare: 0, deadT: -1, spin: null, key: s.key };
    this.world.add(g); this.ships.set(s.id, v); return v;
  }

  // ---------------------------------------------------------------- buffers for the many small things
  _buildBuffers() {
    const add = (o) => { o.frustumCulled = false; this.fx.add(o); return o; };
    // shells: thin bright streaks along their flight
    const sg = new THREE.BoxGeometry(0.12, 0.12, 1); this.shellMesh = add(new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 1200));
    this.shellMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1200 * 3), 3);
    // missiles and torpedoes: a small body; their trails are lines
    const mg = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6); mg.rotateX(Math.PI / 2); this.missMesh = add(new THREE.InstancedMesh(mg, new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.5, metalness: 0.6, emissive: 0x332211 }), 600));
    this.trails = new Map();
    this.trailGeo = new THREE.BufferGeometry(); this.trailPos = new Float32Array(600 * 24 * 6); this.trailCol = new Float32Array(600 * 24 * 6);
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3)); this.trailGeo.setAttribute('color', new THREE.BufferAttribute(this.trailCol, 3));
    add(new THREE.LineSegments(this.trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    // point-defence tracers: short-lived lines
    this.tracers = []; this.tracGeo = new THREE.BufferGeometry(); this.tracPos = new Float32Array(2000 * 6); this.tracCol = new Float32Array(2000 * 6);
    this.tracGeo.setAttribute('position', new THREE.BufferAttribute(this.tracPos, 3)); this.tracGeo.setAttribute('color', new THREE.BufferAttribute(this.tracCol, 3));
    add(new THREE.LineSegments(this.tracGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    // flashes (muzzles, hits, blasts): sprites from a pool
    this.flashes = []; this.flashPool = [];
    // debris: tumbling bits of a ship that broke up
    this.debris = []; this.debMesh = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 1.6), new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.8, metalness: 0.4 }), 1500));
    // the craft, an instanced mesh for each kind, made when its geometry is in
    this.craftMesh = new Map();
  }
  _craftMesh(key) {
    let m = this.craftMesh.get(key); if (m) return m;
    const D = CRAFT[key], g = this.geos.get(key) || standIn(D.L, D.L * 0.8, D.L * 0.25);
    m = new THREE.InstancedMesh(g, this._mat(D.faction), 500); m.frustumCulled = false; m.count = 0; this.fx.add(m); this.craftMesh.set(key, m); return m;
  }
  _flash(pos, size, col = 0xffffff, life = 0.25) {
    const sp = this.flashPool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sp.material.color.set(col); sp.position.copy(pos); sp.scale.setScalar(size); sp.material.opacity = 1; this.fx.add(sp);
    this.flashes.push({ sp, t: 0, life, size });
  }

  // ---------------------------------------------------------------- what keeps 3D readable
  _buildAids() {
    const lm = (c, o = 0.5) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
    // the grid: rings and spokes, at the height of the selected ships (or the camera's focus)
    const pts = [];
    for (let r = 1; r <= 8; r++) { const R = r * 1000 * K; for (let i = 0; i < 96; i++) { const a0 = i / 96 * Math.PI * 2, a1 = (i + 1) / 96 * Math.PI * 2; pts.push(Math.cos(a0) * R, 0, Math.sin(a0) * R, Math.cos(a1) * R, 0, Math.sin(a1) * R); } }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pts.push(Math.cos(a) * 1000 * K, 0, Math.sin(a) * 1000 * K, Math.cos(a) * 8000 * K, 0, Math.sin(a) * 8000 * K); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(gg, lm(0x4f8f8a, 0.09)); this.grid.frustumCulled = false; this.scene.add(this.grid);
    // drop lines from every ship to the grid, with a tick at the foot
    this.dropGeo = new THREE.BufferGeometry(); this.dropPos = new Float32Array(400 * 18); this.dropCol = new Float32Array(400 * 18);
    this.dropGeo.setAttribute('position', new THREE.BufferAttribute(this.dropPos, 3)); this.dropGeo.setAttribute('color', new THREE.BufferAttribute(this.dropCol, 3));
    this.drops = new THREE.LineSegments(this.dropGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })); this.drops.frustumCulled = false; this.scene.add(this.drops);
    // range rings of the selected ships, on the grid
    this.rangeGeo = new THREE.BufferGeometry(); this.rangePos = new Float32Array(24 * 64 * 6); this.rangeGeo.setAttribute('position', new THREE.BufferAttribute(this.rangePos, 3));
    this.ranges = new THREE.LineSegments(this.rangeGeo, lm(0x9ff3ea, 0.28)); this.ranges.frustumCulled = false; this.scene.add(this.ranges);
    // selection brackets: a ring round each selected ship, turned to the camera
    this.rings = []; this.ringGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos(i / 48 * Math.PI * 2), Math.sin(i / 48 * Math.PI * 2), 0)));
    // the move disc: a ring at the ships' height out to the point, the point, and the stem up or down to where they go
    this.disc = new THREE.Group(); this.disc.visible = false; this.scene.add(this.disc);
    this.discRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos(i / 96 * Math.PI * 2), 0, Math.sin(i / 96 * Math.PI * 2)))), lm(0x9ff3ea, 0.7)); this.disc.add(this.discRing);
    this.discFill = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x59e6d8, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide })); this.disc.add(this.discFill);
    this.discStem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lm(0xffffff, 0.9)); this.disc.add(this.discStem);
    this.discFoot = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lm(0x9ff3ea, 0.7)); this.disc.add(this.discFoot);
    this.discMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT || glowTex(), color: 0xbffcf4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.disc.add(this.discMark);
    this.gridY = 0;
  }
  // the move disc: centre (metres), the point on its plane, and the height wanted (metres); null hides it
  showMove(m) {
    if (!m) { this.disc.visible = false; return; }
    const c = v3(m.centre), p = v3(m.point), R = Math.max(1, Math.hypot(p.x - c.x, p.z - c.z));
    this.disc.visible = true; this.discRing.position.copy(c); this.discRing.scale.set(R, 1, R); this.discFill.position.copy(c); this.discFill.scale.set(R, 1, R);
    const top = new THREE.Vector3(p.x, m.height * K, p.z);
    this.discStem.geometry.setFromPoints([new THREE.Vector3(p.x, c.y, p.z), top]); this.discFoot.geometry.setFromPoints([c, new THREE.Vector3(p.x, c.y, p.z)]);
    this.discMark.position.copy(top); this.discMark.scale.setScalar(Math.max(4, this.camera.position.distanceTo(top) * 0.03));
  }

  // ---------------------------------------------------------------- screen and world
  resize() {
    const w = this.canvas.clientWidth || this.canvas.parentElement?.clientWidth || 800, h = this.canvas.clientHeight || this.canvas.parentElement?.clientHeight || 600;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.bgCam.aspect = w / h; this.bgCam.updateProjectionMatrix(); this.w = w; this.h = h;
  }
  project(posM) { TMP.set(posM[0] * K, posM[1] * K, posM[2] * K).project(this.camera); return { x: (TMP.x + 1) / 2 * this.w, y: (1 - TMP.y) / 2 * this.h, in: TMP.z < 1 && TMP.z > -1 }; }
  // how big a ship of this length looks on screen, in pixels
  pxSize(posM, L) { const d = this.camera.position.distanceTo(TMP.set(posM[0] * K, posM[1] * K, posM[2] * K)); return L * K / d * (this.h / 2) / Math.tan(this.camera.fov * Math.PI / 360); }
  pick(x, y, filter = null) {
    if (!this.b) return null; let best = null, bd = 1e9;
    for (const s of this.b.ships) { if (s.dead || (filter && !filter(s))) continue; const p = this.project(s.pos); if (!p.in) continue; const r = Math.max(16, this.pxSize(s.pos, SHIPS[s.key].L) * 0.6), d = Math.hypot(p.x - x, p.y - y); if (d < r && d < bd) { bd = d; best = s.id; } }
    return best;
  }
  boxPick(x0, y0, x1, y1, filter = null) {
    const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1), out = [];
    for (const s of this.b.ships) { if (s.dead || (filter && !filter(s))) continue; const p = this.project(s.pos); if (p.in && p.x >= a && p.x <= b && p.y >= c && p.y <= d) out.push(s.id); }
    return out;
  }
  // where a screen point meets the level plane at a height (metres); null if it never does
  planeHit(x, y, heightM) {
    const ndc = new THREE.Vector2(x / this.w * 2 - 1, -(y / this.h) * 2 + 1), ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -heightM * K), hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(pl, hit)) return null;
    return [hit.x / K, hit.y / K, hit.z / K];
  }
  focus(ids, snap = false) {
    const list = this.b.ships.filter((s) => ids.includes(s.id) && !s.dead); if (!list.length) return;
    const c = this._centre(list), off = c.clone().sub(this.controls.target);
    this.focusTo = { to: c, off, t: snap ? 1 : 0 };
  }
  pan(dx, dz, real) {     // the keys: along the ground under the camera
    const f = new THREE.Vector3().subVectors(this.controls.target, this.camera.position); f.y = 0; if (f.lengthSq() < 1e-6) return; f.normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x), k = this.camera.position.distanceTo(this.controls.target) * 0.9 * real;
    const m = f.multiplyScalar(dz * k).add(r.multiplyScalar(dx * k)); this.controls.target.add(m); this.camera.position.add(m);
  }

  // ---------------------------------------------------------------- each frame
  drain(events) {
    for (const e of events) {
      if (e.t === 'pd') { this.tracers.push({ a: v3(e.from), b: v3(e.to), t: 0, life: 0.09, c: SIDE_COL.a }); }
      else if (e.t === 'fire') { const s = this.b.ships.find((x) => x.id === e.ship); const W = WEAPONS[e.w]; if (s) this._flash(v3(e.from), W && W.dmg > 60 ? 9 : 4.5, SHOT_COL[s.faction] || 0xffffff, 0.12); }
      else if (e.t === 'hit') { const p = v3(e.at); if (e.shield) { const v = this.ships.get(e.ship); if (v && v.shield) v.flare = Math.min(1.4, v.flare + 0.5); this._flash(p, 5, 0x8fdcff, 0.16); } else this._flash(p, Math.min(22, 4 + e.dmg * 0.12), 0xffc68a, 0.22); }
      else if (e.t === 'partDown') { const s = this.b.ships.find((x) => x.id === e.ship); if (s) { const P = SHIPS[s.key].parts[e.part]; if (P) this._flash(frameAt(s, P.f, P.r, P.u), 18, 0xffb070, 0.5); } }
      else if (e.t === 'kill') { this._breakUp(e.ship); }
      else if (e.t === 'craftKill') { const c = this.b.craft.find((x) => x.id === e.craft); if (c) this._flash(v3(c.pos), 6, 0xffb070, 0.3); }
      else if (e.t === 'shotDown') { const sh = this.b.shots.find((x) => x.id === e.shot); if (sh) this._flash(v3(sh.pos), 4, 0xfff0c0, 0.18); }
      else if (e.t === 'jumped') { const s = this.b.ships.find((x) => x.id === e.ship); if (s) { this._flash(v3(s.pos), SHIPS[s.key].L * K * 1.6, 0xcfe8ff, 0.6); const v = this.ships.get(s.id); if (v) v.g.visible = false; } }
    }
  }
  _breakUp(id) {
    const s = this.b.ships.find((x) => x.id === id); if (!s) return; const D = SHIPS[s.key], v = this._shipObj(s), p = v3(s.pos), r = new RNG(id * 7919 + 13);
    this._flash(p, D.L * K * 2.2, 0xfff2d8, 0.45); this._flash(p, D.L * K * 1.2, 0xff9a4a, 1.1);
    for (let i = 0; i < 4; i++) { const q = frameAt(s, r.range(-0.8, 0.8), r.range(-0.6, 0.6), r.range(-0.5, 0.5)); setTimeout(() => this._flash(q, D.L * K * 0.5, 0xffb070, 0.4), 120 + i * 180); }
    v.deadT = 0; v.spin = new THREE.Vector3(r.range(-0.3, 0.3), r.range(-0.3, 0.3), r.range(-0.4, 0.4));
    const n = Math.min(40, 8 + Math.round(D.L / 12));
    for (let i = 0; i < n; i++) this.debris.push({ p: p.clone().add(new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(D.L * K * 0.3)), v: new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(r.range(1, 6)), q: new THREE.Quaternion().random(), w: new THREE.Vector3(r.range(-2, 2), r.range(-2, 2), r.range(-2, 2)), s: r.range(0.3, 1.2) * D.L * K / 30, t: 0, life: r.range(5, 9) });
  }

  sync(real) {
    const b = this.b; if (!b) return;
    // the camera eases to a focus asked for
    if (this.focusTo) { const f = this.focusTo; f.t = Math.min(1, f.t + real * 2.5); const k = f.t * f.t * (3 - 2 * f.t), at = this.controls.target.clone().lerp(f.to, k), d = at.clone().sub(this.controls.target); this.controls.target.copy(at); this.camera.position.add(d); if (f.t >= 1) this.focusTo = null; }
    this.controls.update();
    // the ships
    const M = new THREE.Matrix4(), seen = new Set();
    for (const s of b.ships) {
      const v = this._shipObj(s); seen.add(s.id); if (!v.g.visible && !s.jump && s.dead !== 'jumped') { /* jumped out */ }
      if (s.dead && v.deadT < 0) { v.deadT = 0; v.spin = v.spin || new THREE.Vector3(0.1, 0.05, 0.2); }
      if (v.deadT >= 0) {      // a wreck drifts and tumbles, darkening, then is gone
        v.deadT += real; v.mat.userData.burn.value = Math.min(1, 0.4 + v.deadT * 0.3); v.mat.userData.glow.value = Math.max(0, 2.4 - v.deadT * 2);
        v.g.rotation.x += v.spin.x * real; v.g.rotation.y += v.spin.y * real; v.g.rotation.z += v.spin.z * real;
        v.g.position.addScaledVector(TMP.set(s.vel[0], s.vel[1], s.vel[2]).multiplyScalar(K * 0.4), real);
        for (const e of v.engines) e.visible = false; if (v.shield) v.shield.visible = false;
        if (v.deadT > 14) v.g.visible = false;
        continue;
      }
      basis(s.fwd, s.up, M); v.g.quaternion.setFromRotationMatrix(M); v.g.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K);
      const hf = s.hullMax ? s.hull / s.hullMax : 1; v.mat.userData.burn.value = Math.max(0, 0.75 - hf) * 0.9;
      // engines: brighter the faster it goes, out when the engine part is down
      const D = SHIPS[s.key], sp = Math.hypot(s.vel[0], s.vel[1], s.vel[2]) / D.speed; let ei = 0;
      D.parts.forEach((p, i) => { if (p.kind !== 'engine') return; const e = v.engines[ei++]; if (!e) return; const on = !s.parts || !s.parts[i] || s.parts[i].alive !== false; e.visible = on; e.material.opacity = 0.25 + 0.4 * Math.min(1, sp); e.scale.setScalar(D.W * K * (0.35 + 0.35 * Math.min(1, sp))); });
      // turrets turn to aim (their part's gun's aim, in world space, brought into the ship's frame)
      // turrets turn to aim: the gun's aim (world) into the ship's frame, then into the mount's own (its deck up), as a turn
      // about the mount (yaw) and a lift of the barrels (pitch, from a little below its deck to near straight up)
      if (v.turrets.length && s.guns) { const inv = TMPQ.copy(v.g.quaternion).invert();
        for (const m of v.turrets) { const gun = s.guns.find((g) => g.part === m.userData.part); const part = s.parts && s.parts[m.userData.part]; m.visible = !part || part.alive !== false;
          if (!gun || !gun.aim || !m.visible) continue;
          TMP.set(gun.aim[0], gun.aim[1], gun.aim[2]).applyQuaternion(inv).applyQuaternion(TMPQ2.copy(m.userData.base).invert()).normalize();
          const yaw = Math.atan2(TMP.x, TMP.z), pitch = Math.max(-0.12, Math.min(1.4, Math.atan2(TMP.y, Math.hypot(TMP.x, TMP.z)))), k = Math.min(1, real * 3);
          let dy = yaw - m.userData.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.userData.yaw += dy * k; m.userData.pitch += (pitch - m.userData.pitch) * k;
          m.quaternion.copy(m.userData.base).multiply(TMPQ3.setFromEuler(TMPE.set(-m.userData.pitch, m.userData.yaw, 0, 'YXZ'))); } }
      if (v.shield) { v.flare = Math.max(0, v.flare - real * 1.8); v.shield.material.uniforms.a.value = v.flare * (s.shieldMax ? 0.3 + 0.7 * s.shield / s.shieldMax : 0); v.shield.visible = v.flare > 0.01; }
      v.g.visible = !s.gone;
    }
    for (const [id, v] of this.ships) if (!seen.has(id)) { this.world.remove(v.g); this.ships.delete(id); }
    // craft
    for (const m of this.craftMesh.values()) m.count = 0;
    for (const c of b.craft) { if (c.dead || c.state === 'docked') continue; const m = this._craftMesh(c.key); if (m.count >= 500) continue;
      basis(c.fwd, [0, 1, 0], M); TMPQ.setFromRotationMatrix(M); TMPM.compose(TMP.set(c.pos[0] * K, c.pos[1] * K, c.pos[2] * K), TMPQ, TMPS.setScalar(K)); m.setMatrixAt(m.count++, TMPM); }
    for (const m of this.craftMesh.values()) m.instanceMatrix.needsUpdate = true;
    // shells and guided shots
    let ns = 0, nm = 0; const up = new THREE.Vector3(0, 1, 0);
    const live = new Set();
    for (const sh of b.shots) {
      if (sh.dead) continue; const p = TMP.set(sh.pos[0] * K, sh.pos[1] * K, sh.pos[2] * K), vel = TMP2.set(sh.vel[0], sh.vel[1], sh.vel[2]), spd = vel.length();
      if (sh.kind === 'shell') { if (ns >= 1200) continue; const len = Math.max(2, spd * K * 0.035); TMPQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vel.normalize()); const sc = WEAPONS[sh.w] && WEAPONS[sh.w].dmg > 60 ? 2.2 : 1.2;
        TMPM.compose(p, TMPQ, TMPS.set(sc, sc, len)); this.shellMesh.setMatrixAt(ns, TMPM); this.shellMesh.setColorAt(ns, SHOT_COL[sh.side === 'a' ? this._fac('a') : this._fac('b')] || SHOT_COL.fed); ns++; continue; }
      if (nm >= 600) continue; live.add(sh.id);
      TMPQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vel.normalize()); const sc = sh.kind === 'torpedo' ? 3.2 : 1.4; TMPM.compose(p, TMPQ, TMPS.setScalar(sc)); this.missMesh.setMatrixAt(nm++, TMPM);
      let tr = this.trails.get(sh.id); if (!tr) { tr = { pts: [], torp: sh.kind === 'torpedo' }; this.trails.set(sh.id, tr); }
      tr.pts.push(p.clone()); if (tr.pts.length > 24) tr.pts.shift(); tr.seen = true;
    }
    this.shellMesh.count = ns; this.shellMesh.instanceMatrix.needsUpdate = true; if (this.shellMesh.instanceColor) this.shellMesh.instanceColor.needsUpdate = true;
    this.missMesh.count = nm; this.missMesh.instanceMatrix.needsUpdate = true;
    // trails: each a fading line; a trail whose shot is gone fades out from its tail
    let tv = 0; const tp = this.trailPos, tc = this.trailCol;
    for (const [id, tr] of this.trails) {
      if (!live.has(id)) { tr.pts.shift(); if (!tr.pts.length) { this.trails.delete(id); continue; } }
      for (let i = 1; i < tr.pts.length && tv < tp.length / 3 - 2; i++) { const a = tr.pts[i - 1], c = tr.pts[i], k0 = (i - 1) / tr.pts.length, k1 = i / tr.pts.length, w = tr.torp ? [1, 0.75, 0.45] : [0.85, 0.9, 1];
        tp.set([a.x, a.y, a.z, c.x, c.y, c.z], tv * 3); tc.set([w[0] * k0, w[1] * k0, w[2] * k0, w[0] * k1, w[1] * k1, w[2] * k1], tv * 3); tv += 2; }
    }
    this.trailGeo.setDrawRange(0, tv); this.trailGeo.attributes.position.needsUpdate = true; this.trailGeo.attributes.color.needsUpdate = true;
    // tracers
    let nv = 0; const P = this.tracPos, Cc = this.tracCol;
    for (let i = this.tracers.length - 1; i >= 0; i--) { const t = this.tracers[i]; t.t += real; if (t.t > t.life || nv >= 1999) { this.tracers.splice(i, 1); continue; }
      const k = 1 - t.t / t.life, a = t.a.clone().lerp(t.b, Math.min(1, t.t / t.life * 1.5)); P.set([a.x, a.y, a.z, t.b.x, t.b.y, t.b.z], nv * 6); Cc.set([1 * k, 0.9 * k, 0.6 * k, 1 * k, 0.8 * k, 0.5 * k], nv * 6); nv++; }
    this.tracGeo.setDrawRange(0, nv * 2); this.tracGeo.attributes.position.needsUpdate = true; this.tracGeo.attributes.color.needsUpdate = true;
    // flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t += real; const k = f.t / f.life; if (k >= 1) { this.fx.remove(f.sp); this.flashPool.push(f.sp); this.flashes.splice(i, 1); continue; } f.sp.material.opacity = 1 - k; f.sp.scale.setScalar(f.size * (0.6 + k * 0.8)); }
    // debris
    let nd = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.t += real; if (d.t > d.life || nd >= 1500) { this.debris.splice(i, 1); continue; } d.p.addScaledVector(d.v, real);
      TMPQ.setFromEuler(new THREE.Euler(d.w.x * d.t, d.w.y * d.t, d.w.z * d.t)).multiply(d.q); TMPM.compose(d.p, TMPQ, TMPS.setScalar(d.s * Math.min(1, (d.life - d.t) / 1.5))); this.debMesh.setMatrixAt(nd++, TMPM); }
    this.debMesh.count = nd; this.debMesh.instanceMatrix.needsUpdate = true;
    this._syncAids();
  }
  // (GC 0.99.1) the sides' colours: yours your livery's glow, theirs the side's own (docs/vision/README.md, calls 1 and 6)
  setColours(own, foe) { SIDE_COL.a.set(own); SIDE_COL.b.set(foe); }
  _fac(side) { const s = this.b && this.b.ships.find((x) => x.side === side); return s ? s.faction : side === 'a' ? 'fed' : 'foundry'; }

  _syncAids() {
    const b = this.b, sel = b.ships.filter((s) => this.sel.has(s.id) && !s.dead);
    // the grid sits at the selected ships' height, or at the height the camera looks at
    const gy = sel.length ? sel.reduce((a, s) => a + s.pos[1], 0) / sel.length * K : this.controls.target.y;
    const gc = sel.length ? this._centre(sel) : this.controls.target;
    this.gridY += (gy - this.gridY) * 0.2; this.grid.position.set(gc.x, this.gridY, gc.z);
    let n = 0; const P = this.dropPos, C = this.dropCol;
    for (const s of b.ships) {
      if (s.dead || s.gone || n >= 399) continue; const x = s.pos[0] * K, y = s.pos[1] * K, z = s.pos[2] * K, c = SIDE_COL[s.side === this.own ? 'a' : 'b'], k = this.sel.has(s.id) ? 1 : 0.55, t = Math.max(1.2, SHIPS[s.key].L * K * 0.12);
      P.set([x, y, z, x, this.gridY, z, x - t, this.gridY, z, x + t, this.gridY, z, x, this.gridY, z - t, x, this.gridY, z + t], n * 18);
      for (let q = 0; q < 6; q++) C.set([c.r * k, c.g * k, c.b * k], n * 18 + q * 3);
      n++;
    }
    this.dropGeo.setDrawRange(0, n * 6); this.dropGeo.attributes.position.needsUpdate = true; this.dropGeo.attributes.color.needsUpdate = true;
    // range rings: the longest gun of each selected ship (up to 24)
    let rv = 0; const R = this.rangePos;
    for (const s of sel.length <= 2 ? sel : []) { const D = SHIPS[s.key],     /* (GC 0.99.1) rings for one or two ships: a whole fleet's are clutter */ rg = Math.max(...D.guns.map(([w]) => (WEAPONS[w] ? WEAPONS[w].range : 0))) * K, x = s.pos[0] * K, z = s.pos[2] * K;
      for (let i = 0; i < 64; i++) { const a0 = i / 64 * Math.PI * 2, a1 = (i + 1) / 64 * Math.PI * 2; R.set([x + Math.cos(a0) * rg, this.gridY, z + Math.sin(a0) * rg, x + Math.cos(a1) * rg, this.gridY, z + Math.sin(a1) * rg], rv * 3); rv += 2; } }
    this.rangeGeo.setDrawRange(0, rv); this.rangeGeo.attributes.position.needsUpdate = true;
    // selection rings
    let ri = 0;
    for (const s of b.ships) { if (s.dead || !(this.sel.has(s.id) || this.hover === s.id)) continue;
      let r = this.rings[ri]; if (!r) { r = new THREE.Line(this.ringGeo, new THREE.LineBasicMaterial({ color: 0x9ff3ea, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); r.renderOrder = 5; this.scene.add(r); this.rings[ri] = r; }
      r.visible = true; r.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K); r.quaternion.copy(this.camera.quaternion); r.scale.setScalar(SHIPS[s.key].L * K * 0.62);
      r.material.color.set(s.side === this.own ? (this.sel.has(s.id) ? 0x9ff3ea : 0x5fb8b0) : 0xff7a3d); ri++; }
    for (let i = ri; i < this.rings.length; i++) this.rings[i].visible = false;
  }
  render() {
    const R = this.renderer; this.bgCam.quaternion.copy(this.camera.quaternion);
    R.clear(); R.render(this.bg, this.bgCam); R.clearDepth(); R.render(this.scene, this.camera);
  }
}
