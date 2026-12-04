// THE SPACE BATTLE, DRAWN (GC 0.99, docs/SPACE.md). It reads a Battle (js/space/sim.js) each frame and draws it: the world
// below and its sun, the ships from their models with their turrets turning to aim, the craft, the shells, missiles and
// their drive plumes, point-defence tracers, hits, shields flaring, damage and wrecks (GC 0.99.3: the effects, js/space/fx.js). And what keeps full 3D readable: a grid at
// the height of the selected ships, a line from every ship down (or up) to it, range rings, and the move disc.
//
// Units: the battle is in metres; the scene is in tenths of that (K), so a 300 m cruiser is 30 units across.
// A model's frame (the exporter turns Blender's -Y bow and +Z up into +Z bow and +Y up): +Z forward, +Y up, -X right.
import * as THREE from '../vendor/three.js';
import { staticGeo, modelJSON } from '../model3d.js';
import { paintWorld, WORLDS, WORLD_TYPES } from '../orbit/planets.js';
import { RNG } from '../orbit/rng.js';
import { SHIPS, CRAFT, WEAPONS, SMOKE } from './config.js';
import { buildPart, loadHulls, HULLS } from '../orbit/parts.js';
import { roleGeos } from '../model3d.js';
import { UNIT as ST_UNIT } from './station.js';
import { hullMaterial, hullTwin, shieldMaterial, Ribbons, Glows, Puffs, glowTex, puffTex, ringTex, shardGeo, MAXH, MAXD } from './fx.js';

export const K = 0.1;
const SIDE_COL = { a: new THREE.Color('#59e6d8'), b: new THREE.Color('#ff7a3d') };
const SHOT_COL = { fed: new THREE.Color('#bff6ff'), foundry: new THREE.Color('#ffb36b'), talon: new THREE.Color('#e4d6ff'), molt: new THREE.Color('#d8f08c') };     // (GC 0.99.8) the Talon's and the Molt's
// (GC 0.99.3) hits spark brighter on thin armour than on the bow; plumes and drive points in each side's light
const FACE_K = { front: 0.6, side: 1, top: 1, belly: 1.25, rear: 1.35 }, UNIT_Z = new THREE.Vector3(0, 0, 1), BLAST = 2.0, ARRIVE_M = 2200;     // (how far back a ship starts its arrival's burn, metres)
const HEAD_OWN = [0.85, 0.97, 1], HEAD_FOE = [1, 0.78, 0.5], PLUME_OWN = [0.62, 0.9, 1], PLUME_OWN_T = [0.9, 0.97, 1], PLUME_FOE = [1, 0.62, 0.32], PLUME_FOE_T = [1, 0.72, 0.42];
const CRAFT_OWN = [0.6, 0.95, 1], CRAFT_FOE = [1, 0.55, 0.22];
// (GC 0.99.8) each side's drive and craft light: ours cyan-white, the Foundry's furnace orange, the Talon's violet-white, the Molt's
// sickly green; the Talon's beams violet; the Molt's spore smoke murky green-grey, fresh clouds a little lit from inside
const DRIVE = { fed: CRAFT_OWN, foundry: CRAFT_FOE, talon: [0.86, 0.76, 1], molt: [0.72, 0.92, 0.3] };
const DRIVE_HEX = { fed: 0x8fefff, foundry: 0xff8a3a, talon: 0xd8c4ff, molt: 0xb8e84e };
const BEAM = [0.7, 0.5, 1], BEAM_CORE = [0.9, 0.82, 1], SPORE = [0.24, 0.245, 0.21], SPORE_NEW = [0.29, 0.31, 0.22], SPORE_LIT = [0.55, 0.8, 0.2];
// (GC 0.99.4) where in the orbit, and the sun by the world: its size, colour and strength
export const ORBITS = ['day', 'terminator', 'shadow'];
const SUN_BY_WORLD = { desert: { size: 1.45, col: 0xfffaf2, k: 1.15 }, mars: { size: 1.3, col: 0xfff8ee, k: 1.1 }, ice: { size: 0.6, col: 0xe8f0ff, k: 0.85 },
  highlands: { size: 1, col: 0xfff4e0, k: 1 }, jungle: { size: 1.05, col: 0xfff2dc, k: 1 }, moon: { size: 0.9, col: 0xfff6ea, k: 0.95 } };
const GLOW_RE = /glow|light|lamp|emit|vent|engine|neon|window|run|beacon|furnace|thrust/i;
const v3 = (a) => new THREE.Vector3(a[0] * K, a[1] * K, a[2] * K);
const TMP4 = new THREE.Vector3(), TMP5 = new THREE.Vector3(), TMPQ4 = new THREE.Quaternion(), M2 = new THREE.Matrix4(), DEG = Math.PI / 180;
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3(), TMP3 = new THREE.Vector3(), TMPM = new THREE.Matrix4(), TMPQ = new THREE.Quaternion(), TMPQ2 = new THREE.Quaternion(), TMPQ3 = new THREE.Quaternion(), TMPE = new THREE.Euler(), TMPS = new THREE.Vector3(1, 1, 1);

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
function shipGeo(d, remap = null) {
  const g = staticGeo(d, remap);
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
// (GC 0.99.12) GRAPHICS AUTO's level on this machine: read, or (given one) kept
function autoLevel(q) { try { if (q == null) return Math.min(3, Math.max(0, +localStorage.getItem('ofgc.space.autoq') || 0)); localStorage.setItem('ofgc.space.autoq', String(q)); } catch { /* (no storage: AUTO starts at full each battle) */ } return q ?? 0; }
const ST_LOOK = new Set(['alu', 'foil', 'foil2', 'solar', 'radiator', 'truss', 'hazard', 'seam', 'window', 'light', 'light2', 'flood', 'gate']);     // (GC 0.99.12) the station's look's roles
// (GC 0.99.12) the station's look by its texture coordinates (the model's own, tools/blender/station.py): the hazard paint a yellow and a
// black stripe a repeat, slanted; a solar cell a repeat, dark blue with its silver grid
function stTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  if (kind === 'hazard') { x.fillStyle = '#e8b923'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#1d1f22'; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 64); x.lineTo(o + 32, 64); x.lineTo(o + 64, 0); x.lineTo(o + 32, 0); x.fill(); } }
  else { x.fillStyle = '#b9bcbf'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#1b2433'; x.fillRect(3, 3, 58, 58); x.fillStyle = 'rgba(90, 120, 170, 0.25)'; x.fillRect(3, 3, 58, 2); x.fillRect(31, 3, 2, 58); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class SpaceView {
  // (GC 0.99.12) opts.aa false: the edges not smoothed (GRAPHICS LOW; see wantsAA below)
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.aa = opts.aa !== false;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.aa, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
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
    this.geos = new Map(); this.mats = new Map(); this.turretGeos = new Map(); this.parts = null; this.missing = new Set();
    this.ships = new Map();       // id -> { g (group), hull, mat, turrets: [mesh], engines: [sprite], shield, dead }
    this.sel = new Set(); this.hover = null; this.own = 'a';
    this._buildBuffers();
    this._buildAids();
    this._buildFx();
    this.newSky(7);
    this.resize();
  }

  // ---------------------------------------------------------------- the sky: stars, the sun, the world below, its moons
  // (GC 0.99.4) the light is where in the orbit the fleets meet (docs/vision/space-battle.md, "Light"): over the day side, the
  // sun high and the world lit below; at the terminator, the sun low and hard, the world half lit; in the world's shadow, no sun
  // on the hulls at all, the world's night face below with its cities, the ships lit by their own lights, drives and fire. One
  // hard sun, sized by the world (big and white over a hot desert, small and cold over ice); stars faint when it is up.
  newSky(seed, type = null, orbit = null) {
    const r = new RNG((seed * 9301 + 49297) % 233280 || 7); this.sky.clear();
    const ORB = this.orbit = ORBITS.includes(orbit) ? orbit : ORBITS[((seed * 7) >>> 0) % 3];
    const sp = [], N = 3200, RS = 200000;
    for (let i = 0; i < N; i++) { const u = r.next() * 2 - 1, a = r.next() * Math.PI * 2; sp.push(Math.sqrt(1 - u * u) * Math.cos(a) * RS, u * RS, Math.sqrt(1 - u * u) * Math.sin(a) * RS); }
    const sz = new Float32Array(N); for (let i = 0; i < N; i++) sz[i] = r.next() < 0.06 ? 2.4 : r.next() < 0.3 ? 1.6 : 1.1;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.sky.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfeee6, size: 1.5, sizeAttenuation: false, transparent: true, opacity: ORB === 'shadow' ? 0.95 : ORB === 'terminator' ? 0.7 : 0.45, depthWrite: false })));
    // the world fills the bottom of the view, as from orbit; the sun to one side, lighting it
    const pa = r.range(0, Math.PI * 2), sa = pa + (r.chance(0.5) ? 1 : -1) * r.range(0.9, 1.9);
    const se = ORB === 'day' ? r.range(0.55, 0.95) : ORB === 'terminator' ? r.range(0.03, 0.12) : r.range(-0.55, -0.3);     // the sun's height over the world's horizon
    this.sunDir = new THREE.Vector3(Math.cos(sa) * Math.cos(se), Math.sin(se), Math.sin(sa) * Math.cos(se)).normalize();
    this.worldType = type && WORLDS[type] ? type : WORLD_TYPES[r.int(WORLD_TYPES.length)];
    const SW = SUN_BY_WORLD[this.worldType] || SUN_BY_WORLD.highlands;
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: SW.col }));
    sun.position.copy(this.sunDir).multiplyScalar(180000); sun.scale.setScalar(30000 * SW.size); sun.visible = ORB !== 'shadow'; this.sky.add(sun);
    this.sun.position.copy(this.sunDir).multiplyScalar(1000); this.sun.target.position.set(0, 0, 0); this.bgSun.position.copy(this.sunDir);
    this.sun.color.set(SW.col); this.sun.intensity = ORB === 'shadow' ? 0 : 3.2 * SW.k; this.bgSun.intensity = 2.1 * SW.k;
    this.fill.intensity = ORB === 'day' ? 0.4 : ORB === 'terminator' ? 0.24 : 0.12; this.gasLight = ORB === 'shadow' ? 0.3 : ORB === 'terminator' ? 0.75 : 1;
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
    // the cities on its night face (a world that is lived on), seen where the sun is not
    if (this.worldType !== 'moon') {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024);
      for (let k = 0; k < 90; k++) { const cx = r.range(0, 2048), cy = r.range(180, 844), n = 20 + r.int(70), rad = r.range(6, 40);
        for (let j = 0; j < n; j++) { const a = r.range(0, 6.283), d = Math.pow(r.next(), 1.6) * rad; x.fillStyle = `rgba(255,${190 + r.int(50)},${110 + r.int(70)},${r.range(0.4, 1)})`; x.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 1.6, 1.6); } }
      const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace;
      planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.0015, 160, 80), new THREE.ShaderMaterial({ uniforms: { map: { value: lt }, sun: { value: this.sunDir.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; varying vec3 vNw; void main() { vUv = uv; vNw = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vNw; void main() { float night = smoothstep(0.05, -0.25, dot(vNw, sun)); gl_FragColor = vec4(texture2D(map, vUv).rgb * night * 1.3, 1.0); }' })));
    }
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
    const sunK = ORB === 'shadow' ? 0 : 1, glowK = ORB === 'day' ? 1 : ORB === 'terminator' ? 0.6 : 0.2;
    for (let i = 0; i < eg.attributes.position.count; i++) { TMP.fromBufferAttribute(eg.attributes.position, i).normalize(); const sd = Math.max(0, TMP.dot(this.sunDir)) * sunK, dn = Math.max(0, -TMP.y) * glowK;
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
      if (this.geos.has(k) && !(SHIPS[k] && SHIPS[k].station && SHIPS[k].layout)) return;
      const D0 = SHIPS[k]; if (D0 && D0.station && D0.layout) { await new Promise((res) => { loadHulls(res); setTimeout(res, 2500); }); return; }     // (a station: the station game's own parts, its hulls)
      const d = await modelJSON(`assets/models/sp_${k}.json`), D = SHIPS[k] || CRAFT[k];
      if (d) this.geos.set(k, shipGeo(d, this.remap));     // (GC 0.99.13) not read: no stand-in is kept, so the next battle asks again (the ship is drawn as a wedge till then)
    }));
    for (const t of ['fed_turret', 'fed_turret_light', 'foundry_turret', 'foundry_artillery', 'pd', 'talon_turret', 'talon_pd']) if (!this.turretGeos.has(t)) { const d = await modelJSON(`assets/models/sp_${t}.json`); if (d) this.turretGeos.set(t, shipGeo(d, this.remap)); }
  }
  // (GC 0.99.3) the player's livery on our hulls: the bands and the emblem (sp_fed_livery, sp_fed_livery_accent) and the running
  // lights (sp_fed_glow); models made before a change of livery are made again
  setLivery(m) {
    const sig = JSON.stringify(m); if (sig === this.liverySig) return;
    this.liverySig = sig; this.remap = m;
    for (const k of [...this.geos.keys()]) if (/^fed_/.test(k)) this.geos.delete(k);
    this.turretGeos.clear(); for (const m2 of this.craftMesh.values()) { this.fx.remove(m2); } this.craftMesh.clear(); this.surf.clear();
  }
  _mat(faction) { let m = this.mats.get(faction); if (!m) { m = hullMaterial(this.env); this.mats.set(faction, m); } return m; }
  _turretFor(faction, kind) {     // (GC 0.99.8) the Talon's own turrets and nodes; the Molt's guns are grown in the hull: no turret
    if (faction === 'molt') return null; if (faction === 'talon') return kind === 'pd' ? 'talon_pd' : 'talon_turret';
    return kind === 'pd' ? 'pd' : kind === 'artillery' ? 'foundry_artillery' : faction === 'foundry' ? 'foundry_turret' : 'fed_turret';
  }

  // ---------------------------------------------------------------- a battle to draw
  setBattle(b, { own = 'a', seed = 7, world = null, orbit = null } = {}) {
    this.b = b; this.own = own; this.sel.clear(); this.hover = null; this._warmed = false;
    for (const v of this.ships.values()) this.world.remove(v.g); this.ships.clear();
    this.newSky(seed, world, orbit); this._scenery(seed);
    this.trails.clear(); this.flashes.length = 0; this.tracers.length = 0; this.debris.length = 0;
    for (const pc of this.pieces) this.world.remove(pc.g); this.pieces.length = 0; this.sparks.list.length = 0; this.vapour.list.length = 0; this.craftTrails.clear(); this.blast.userData.k = 0;
    // the camera behind our line and above it, close enough to see our biggest ship as a ship, the enemy as shapes against
    // the world (docs/vision/space-battle.md: the opening frames ships, not icons)
    const mine = b.ships.filter((s) => s.side === own), c = this._centre(mine), lead = mine.reduce((a, s) => (!a || SHIPS[s.key].L > SHIPS[a.key].L ? s : a), null);
    const dir = c.z < 0 ? 1 : -1, L = lead ? SHIPS[lead.key].L : 200, at = lead ? new THREE.Vector3(lead.pos[0] * K, lead.pos[1] * K, lead.pos[2] * K) : c;
    this.controls.target.set(at.x, at.y, at.z + dir * 1400 * K);
    this.camera.position.set(at.x + L * 0.9 * K, at.y + L * 0.75 * K, at.z - dir * L * 2.2 * K);
    this.controls.update();
  }
  // the field: orbit is mostly empty; a few satellites of a world that is lived on, and a navigation beacon blinking
  _scenery(seed) {
    if (this.scen) this.world.remove(this.scen);
    const g = this.scen = new THREE.Group(), r = new RNG(seed * 31 + 7); this.world.add(g); this.sats = [];
    const foil = new THREE.MeshStandardMaterial({ color: 0xb9a26a, roughness: 0.35, metalness: 0.85, envMap: this.env }), panel = new THREE.MeshStandardMaterial({ color: 0x1a2840, roughness: 0.3, metalness: 0.6, envMap: this.env }), frame = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.5, metalness: 0.6, envMap: this.env });
    for (let i = 0, n = 3 + r.int(3); i < n; i++) {
      const sat = new THREE.Group(), sc = r.range(0.7, 1.4);
      sat.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.6), foil));
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.02, 0.5), panel); p.position.x = sx * 1.05; sat.add(p); const a = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), frame); a.position.x = sx * 0.3; sat.add(a); }
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.05, 0.12, 12), frame); d.rotation.x = Math.PI / 2; d.position.z = 0.4; sat.add(d);
      sat.position.set(r.range(-600, 600), r.range(-160, 160), r.range(-650, 650)); sat.scale.setScalar(sc); sat.rotation.set(r.range(0, 6), r.range(0, 6), r.range(0, 6));
      sat.userData.spin = new THREE.Vector3(r.range(-0.04, 0.04), r.range(-0.06, 0.06), r.range(-0.04, 0.04)); g.add(sat); this.sats.push(sat);
    }
    const bc = new THREE.Group(); bc.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3, 8), frame)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 6, 24), foil); ring.rotation.x = Math.PI / 2; bc.add(ring);
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color: 0xff5a4a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.beacon.position.y = 1.7; this.beacon.scale.setScalar(4); bc.add(this.beacon);
    bc.position.set(r.chance(0.5) ? r.range(250, 550) : r.range(-550, -250), r.range(-60, 60), r.range(-200, 200)); g.add(bc);
  }
  _centre(list) { const c = new THREE.Vector3(); if (!list.length) return c; for (const s of list) c.add(TMP.set(s.pos[0], s.pos[1], s.pos[2])); return c.multiplyScalar(K / list.length); }
  _shipObj(s) {
    let v = this.ships.get(s.id); if (v) return v;
    if (SHIPS[s.key] && SHIPS[s.key].station && SHIPS[s.key].layout) return this._stationObj(s);     // (ours: from the station game's parts; the Foundry's has a model)
    const D = SHIPS[s.key], g = new THREE.Group(), mat = hullMaterial(this.q >= 2 ? null : this.env), tmat = hullMaterial(this.q >= 2 ? null : this.env, mat);     // (GC 0.99.12: no reflections from GRAPHICS level 2)     // its own: its damage is drawn on it (the turrets share it)
    const hull = new THREE.Mesh(this.geos.get(s.key) || standIn(D.L, D.W, D.H), mat); hull.scale.setScalar(K); g.add(hull);
    // turrets on the parts that carry them, turned to aim each frame
    // (sp_parts.json, from tools/blender/space.py: each part's place in the model's frame, and for a gun its mount model and
    // the way its deck faces: a belly turret hangs under the keel, a casemate or a point-defence mount looks out sideways)
    const turrets = [], P = (this.parts && this.parts[s.key]) || null, PI = (this.parts && this.parts._parts && this.parts._parts[s.key]) || [];
    D.parts.forEach((p, i) => {
      if (!/^(turret|artillery|pd)$/.test(p.kind)) return;
      const info = PI[i] || {}, mount = info.mount ? info.mount.replace(/^sp_/, '') : this._turretFor(D.faction, p.kind), tg = mount && this.turretGeos.get(mount); if (!tg) return;
      const m = new THREE.Mesh(tg, tmat); m.scale.setScalar(K); m.userData.part = i;     // built at true size for its barbette
      const at = P && P[i] ? P[i] : null;      // the model's own place for it, in its frame (metres), or config's
      if (at) m.position.set(at[0] * K, at[1] * K, at[2] * K); else m.position.set(-p.r * D.W / 2 * K, p.u * D.H / 2 * K, p.f * D.L / 2 * K);
      const up = info.up ? new THREE.Vector3(info.up[0], info.up[1], info.up[2]).normalize() : new THREE.Vector3(0, 1, 0);
      m.userData.base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      // at rest it looks along the deck toward the bow (or outboard, for a mount whose deck is the bow)
      m.userData.yaw = 0; m.userData.pitch = 0; m.quaternion.copy(m.userData.base);
      m.userData.p0 = m.position.clone(); m.userData.kick = 0; m.userData.rec = (p.kind === 'pd' ? 0.25 : p.kind === 'artillery' ? 2.2 : /light/.test(mount) ? 0.7 : 1.4) * K;     // (how far it kicks back)
      g.add(m); turrets.push(m);
    });
    // engine light: a glow at each engine, brighter under thrust
    const engines = [];
    D.parts.forEach((p, i) => { if (p.kind !== 'engine') return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color: DRIVE_HEX[D.faction] || 0x8fefff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const at = P && P[i]; if (at) sp.position.set(at[0] * K, at[1] * K, (at[2] - D.L * 0.03) * K); else sp.position.set(-p.r * D.W / 2 * K, p.u * D.H / 2 * K, (p.f * D.L / 2 - D.L * 0.03) * K);
      sp.scale.setScalar(D.W * K * 0.9); g.add(sp); engines.push(sp); });
    // a shield (ours): a clear pale skin seen only where it is hit, and all over as it drops; (GC 0.99.8) the Talon's: a full violet
    // bubble, always faintly there while it holds, rippling, thinning as it drains, flaring where it is hit
    let shield = null;
    if (D.shield) { const tal = D.faction === 'talon'; shield = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), shieldMaterial(tal ? '#b58cff' : undefined, tal)); if (tal) shield.scale.set(D.W * 0.58 * K, Math.max(D.H * 1.3, D.W * 0.14) * K, D.L * 0.62 * K); else shield.scale.set(D.W * 0.62 * K, D.H * 0.75 * K, D.L * 0.58 * K); shield.visible = false; g.add(shield);
      // (GC 0.99.9) a Talon spire with its ward pylons: one great bubble round them all (they are inside it; sim.js rings them close)
      if (D.station && this.b && this.b.ships.some((x) => x.side === s.side && SHIPS[x.key] && SHIPS[x.key].underShield)) shield.scale.setScalar((Math.max(D.L, D.W, D.H) * 0.42 + 290) * K); }
    v = { g, hull, mat, tmat, turrets, engines, shield, key: s.key, holes: [], darks: [], vents: [], drop: 0, shWas: s.shield, kick: 0, flick: 1, flickT: 0, death: null, broken: false, spin: null };
    // (GC 0.99.13, Ramzies: "Models don't load") a hull or a turret whose model has not come is drawn as its stand-in for now: the
    // model is asked for again every few seconds (_retryModels) and the ship made anew when it comes
    if (!this.geos.get(s.key)) { v.standin = true; this.missing.add(s.key); }
    D.parts.forEach((p, i) => { if (!/^(turret|artillery|pd)$/.test(p.kind)) return; const info = PI[i] || {}, mount = info.mount ? info.mount.replace(/^sp_/, '') : this._turretFor(D.faction, p.kind); if (mount && !this.turretGeos.get(mount)) { v.standin = true; this.missing.add('turret:' + mount); } });
    this.world.add(g); if (this.q >= 3) this._liteHulls(true, g); this.ships.set(s.id, v); return v;
  }

  // (GC 0.99.5) the station: the station game's own parts (js/orbit/parts.js), placed as its save has them, in plain realistic
  // materials by their roles (the insides left out); its rings and drums turning on their bearings; each target part kept by its
  // id, to go dark when it is knocked out
  _stMats() {
    if (this.stM) return this.stM;
    const S = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.45, envMap: this.env, envMapIntensity: 0.55, ...o });
    const M = this.stM = { hull: S({ color: 0xa4abb0 }), trim: S({ color: 0x6c7379 }), dark: S({ color: 0x2b3035 }), pod: S({ color: 0x9a7a45, metalness: 0.2 }), model: S({ color: 0x8e969c }),
      panel: S({ color: 0x1a2944, roughness: 0.3, metalness: 0.65 }), glass: S({ color: 0x5aa7c2, roughness: 0.1, transparent: true, opacity: 0.5 }),
      glow: new THREE.MeshBasicMaterial({ color: 0xffe3b4, toneMapped: false }), blue: new THREE.MeshBasicMaterial({ color: 0x6fd4ff, toneMapped: false }), screen: new THREE.MeshBasicMaterial({ color: 0x7fe0ff, toneMapped: false }),
      wire: new THREE.LineBasicMaterial({ color: 0x7b848b }), dead: S({ color: 0x34383c, roughness: 0.85 }),
      // (GC 0.99.12) the station's look (tools/blender/station.py; docs/vision/station.md section 4's palette): bare aluminium, gold and
      // silver foil, solar cells, radiators, girders, hazard paint and its black, seams; windows lit warm, running lights red and green
      alu: S({ color: 0xa7abad, metalness: 0.85, roughness: 0.35 }), foil: S({ color: 0xc8a24a, metalness: 0.9, roughness: 0.3 }), foil2: S({ color: 0xb9bcbf, metalness: 0.9, roughness: 0.32 }),
      solar: S({ map: stTex('solar'), metalness: 0.5, roughness: 0.22 }), radiator: S({ color: 0xe4e6e2, metalness: 0.1, roughness: 0.55 }), truss: S({ color: 0x4a4f55, metalness: 0.7, roughness: 0.6 }),
      hazard: S({ map: stTex('hazard'), metalness: 0.05, roughness: 0.6 }), seam: S({ color: 0x3a3f45, roughness: 0.7, metalness: 0.3 }),
      window: new THREE.MeshBasicMaterial({ color: 0xffcf8a, toneMapped: false }), light: new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }), light2: new THREE.MeshBasicMaterial({ color: 0x34c759, toneMapped: false }), flood: new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false }), gate: new THREE.MeshBasicMaterial({ color: 0x5ad6e8, toneMapped: false }) };
    return M;
  }
  // (GC 0.99.12) what only the station's model has (the look's own surfaces: the station game's parts.js draws only the roles its code
  // builds), as geometries in the part's own frame, made once a part
  // (GC 0.99.13) bare: a part the station game has no code shapes for (the gun deck, the great slip, the jump gate): its hull and
  // trim come from the model too
  _stLook(type, bare = false) {
    const L = this._stL || (this._stL = new Map()), key = type + (bare ? '|bare' : ''); if (L.has(key)) return L.get(key);
    const d = HULLS.data.get(type); let out = [];
    if (d) { try { const G = roleGeos(d); out = Object.keys(G).filter((k) => ST_LOOK.has(k.slice(2)) || (bare && ['hull', 'trim', 'dark', 'pod'].includes(k.slice(2)))).map((k) => ({ role: k.slice(2), geo: G[k] })); } catch { out = []; } }
    if (HULLS.data.size) L.set(key, out);
    return out;
  }
  _stationObj(s) {
    const D = SHIPS[s.key], g = new THREE.Group(), U = ST_UNIT * K, c = D.centre, M = this._stMats(), parts = new Map(), spins = [];
    const HIDE = new Set(['line', 'innerLine', 'inner', 'lane', 'decal', 'mark', 'tile', 'tileLine', 'crate', 'spark', 'alarm', 'cross', 'awning', 'hall', 'wall']);
    for (const p of D.layout) {
      let pg; try { pg = buildPart(p.type); } catch { continue; }
      const pivot = new THREE.Group(); pivot.position.set((p.pos[0] - c[0]) * U, (p.pos[1] - c[1]) * U, (p.pos[2] - c[2]) * U); pivot.quaternion.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]); pivot.scale.setScalar(U);
      pg.traverse((x) => { const r = x.userData.role; if (!r) return; if (HIDE.has(r)) { x.visible = false; return; } x.material = M[r] || (x.isLineSegments ? M.wire : M.hull); });
      let built = false; pg.traverse((x) => { if (x.isMesh && x.userData.role && !HIDE.has(x.userData.role)) built = true; });
      for (const x of this._stLook(p.type, !built)) { const m = new THREE.Mesh(x.geo, M[x.role]); m.userData.role = x.role; pg.add(m); }     // (GC 0.99.12: the look)
      pivot.add(pg); g.add(pivot); parts.set(p.id, pg);
      if (/^(ring|drum|disc)$/.test(p.type)) spins.push(pg);     // (GC 0.99.7, as the station game: the docking ring stays still)
    }
    let shield = null;
    if (D.shield) { shield = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), shieldMaterial()); shield.scale.set(D.W * 0.62 * K, D.H * 0.62 * K, D.L * 0.62 * K); shield.visible = false; g.add(shield); }
    const mat = hullMaterial(this.env);     // (not drawn: it keeps the damage bookkeeping the same as a ship's)
    const v = { g, hull: null, mat, tmat: mat, turrets: [], engines: [], shield, key: s.key, holes: [], darks: [], vents: [], drop: 0, shWas: s.shield, kick: 0, flick: 1, flickT: 0, death: null, broken: false, spin: new THREE.Vector3(), station: true, parts, spins };
    for (const i of D.faults || []) this._stationDark(v, D.partIds[i]);
    this.world.add(g); if (this.q >= 3) this._liteHulls(true, g); this.ships.set(s.id, v); return v;
  }
  _stationDark(v, id) {
    const pg = v.parts.get(id); if (!pg || pg.userData.dark) return; pg.userData.dark = true; const M = this._stMats();
    pg.traverse((x) => { const r = x.userData.role; if (!r || !x.visible) return; if (r === 'glow' || r === 'blue' || r === 'screen' || r === 'window' || r === 'light' || r === 'light2' || r === 'flood' || r === 'gate') x.visible = false; else if (x.isMesh && r !== 'glass') x.material = M.dead; });
  }

  // ---------------------------------------------------------------- buffers for the many small things
  _buildBuffers() {
    const add = (o) => { o.frustumCulled = false; this.fx.add(o); return o; };
    // shells: thin bright streaks along their flight
    const sg = new THREE.BoxGeometry(0.12, 0.12, 1); this.shellMesh = add(new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 1200));
    this.shellMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1200 * 3), 3);
    // missiles and torpedoes: a small body; their trails are lines
    const mg = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6); mg.rotateX(Math.PI / 2); this.missMesh = add(new THREE.InstancedMesh(mg, new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.5, metalness: 0.6, emissive: 0x332211 }), 600));
    this.trails = new Map();     // (their plumes are ribbons: _buildFx)
    // point-defence tracers: short-lived lines
    this.tracers = []; this.tracGeo = new THREE.BufferGeometry(); this.tracPos = new Float32Array(2000 * 6); this.tracCol = new Float32Array(2000 * 6);
    this.tracGeo.setAttribute('position', new THREE.BufferAttribute(this.tracPos, 3)); this.tracGeo.setAttribute('color', new THREE.BufferAttribute(this.tracCol, 3));
    add(new THREE.LineSegments(this.tracGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    // flashes (muzzles, hits, blasts): sprites from a pool
    this.flashes = []; this.flashPool = []; this.ringPool = []; this.ringT = ringTex();
    // debris: tumbling bits of a ship that broke up
    this.debris = []; this.debMesh = add(new THREE.InstancedMesh(shardGeo(), new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.75, metalness: 0.55, side: THREE.DoubleSide }), 1500));
    // the craft, an instanced mesh for each kind, made when its geometry is in
    this.craftMesh = new Map();
  }
  // (GC 0.99.3) the effects' buffers: plumes and trails, points of light, gas, the wrecks' pieces, the torpedo warning rings, the
  // light a big blast throws on the hulls near it
  _buildFx() {
    this.ribbons = new Ribbons(this.fx, 16000); this.glows = new Glows(this.fx, this.glowT, 6000); this.gas = new Glows(this.fx, puffTex(), 3000, THREE.NormalBlending);
    this.sparks = new Puffs(2500); this.vapour = new Puffs(2500); this.gasLight = 1;
    this.craftTrails = new Map(); this.pieces = []; this.warn = []; this.surf = new Map();
    const pts = []; for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 0.55) / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a0), Math.sin(a0), 0), new THREE.Vector3(Math.cos(a1), Math.sin(a1), 0)); }
    this.warnGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.blast = new THREE.PointLight(0xffd6a8, 0, 1, 1.2); this.blast.userData.k = 0; this.scene.add(this.blast);
  }
  // (GC 0.99.13) what is drawn as a stand-in, asked for again; what comes is put in place in the same battle: a ship made anew
  // (the damage drawn on it kept), a wing's craft given its hull
  _retryModels() {
    const now = performance.now(); if (!this.missing.size || this._retrying || now < (this._retryAt || 0)) return;
    this._retrying = true; const want = [...this.missing];
    Promise.all(want.map(async (k) => {
      const t = k.startsWith('turret:') ? k.slice(7) : null, d = await modelJSON(`assets/models/sp_${t || k}.json`); if (!d) return null;
      if (t) this.turretGeos.set(t, shipGeo(d, this.remap)); else this.geos.set(k, shipGeo(d, this.remap));
      this.missing.delete(k); return k;
    })).then((got) => {
      if (!got.some(Boolean) || !this.b) return;
      for (const [key, m] of this.craftMesh) { const g = this.geos.get(key); if (g && m.geometry !== g) m.geometry = g; }
      for (const [id, v] of [...this.ships]) {
        if (!v.standin || v.station || v.death || v.broken) continue;
        const s = this.b.get(id); if (!s || s.dead) continue;
        this.world.remove(v.g); this.ships.delete(id); const n = this._shipObj(s);
        for (const k of ['holes', 'darks', 'vents', 'flick', 'flickT', 'kick', 'shWas', 'drop']) n[k] = v[k];
      }
    }).finally(() => { this._retrying = false; this._retryAt = performance.now() + 3000; });
  }
  _craftMesh(key) {
    let m = this.craftMesh.get(key); if (m) return m;
    const D = CRAFT[key], g = this.geos.get(key) || standIn(D.L, D.L * 0.8, D.L * 0.25); if (!this.geos.get(key)) this.missing.add(key);
    m = new THREE.InstancedMesh(g, this._mat(D.faction), 500); m.frustumCulled = false; m.count = 0; this.fx.add(m); if (this.q >= 3) this._liteHulls(true, m); this.craftMesh.set(key, m); return m;
  }
  _flash(pos, size, col = 0xffffff, life = 0.25, ring = false, grow = 0.8) {
    const pool = ring ? this.ringPool : this.flashPool;
    const sp = pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: ring ? this.ringT : this.flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sp.material.color.set(col); sp.position.copy(pos); sp.scale.setScalar(size); sp.material.opacity = 1; this.fx.add(sp);
    if (this.reduceFlash && size > 8) { size *= 0.7; life *= 1.25; }
    this.flashes.push({ sp, t: 0, life, size, ring, grow, a: this.reduceFlash ? 0.55 : 1 });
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
    // (GC 0.99.13, feedback: "Can't seem to send ships to attack a place") the selected ships' orders, a line from each: red to
    // what it attacks, amber to where it attack-moves (and to what it fights on the way), teal to where it moves
    this.ordGeo = new THREE.BufferGeometry(); this.ordPos = new Float32Array(160 * 6); this.ordCol = new Float32Array(160 * 6);
    this.ordGeo.setAttribute('position', new THREE.BufferAttribute(this.ordPos, 3)); this.ordGeo.setAttribute('color', new THREE.BufferAttribute(this.ordCol, 3));
    this.ords = new THREE.LineSegments(this.ordGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false })); this.ords.frustumCulled = false; this.scene.add(this.ords);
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
  // (GC 0.99.12) GRAPHICS, in OPTIONS (the hub: hold 30 frames a second on a weaker laptop), as the base's: 0 full; 1 lower
  // resolution, fewer effects; 2 lower still, half the effects, no reflections on the hulls; 3 the least: 0.6
  // resolution, a third of the effects (sparks, vapour and the wrecks' vents), the marks every other frame (js/modes/space.js),
  // the hulls lit plainly (no shine) and no light from the blasts: measured on
  // Windows' software renderer (a weak laptop's floor), a large battle's busiest picture went from 19 to 32 frames a second
  // 'auto' steps down when frames run slow (an average over 30 ms for two and a half seconds)
  // AUTO starts each battle at the level it last settled at on this machine (kept in localStorage), and lets it back up a level
  // for the next battle after twenty seconds of fast frames. The edges' smoothing (antialiasing: on Windows' software renderer, a
  // weak laptop's floor, it was over half the busiest frame's cost) is set when the drawing context is made: off for LOW, and for
  // AUTO once it has settled at the lowest level; js/modes/space.js makes the view anew between battles when that changes
  static wantsAA(mode) { return mode === 'low' ? false : mode === 'auto' ? autoLevel() < 3 : true; }
  setQuality(mode) { this.qMode = mode; this.qT = 0; this.qN = 0; this.qFast = 0; this.applyQ(mode === 'auto' ? autoLevel() : mode === 'high' ? 0 : mode === 'low' ? 3 : 1); }
  applyQ(q) {
    const was = this.q, dpr = window.devicePixelRatio || 1; this.q = q;
    this.renderer.setPixelRatio([Math.min(2, dpr), Math.min(1.5, dpr), Math.min(1, dpr), Math.min(1, dpr) * 0.6][q]);
    this.fxK = [1, 0.75, 0.5, 0.35][q];
    const refl = q < 2; if (was == null || refl !== was < 2) for (const v of this.ships.values()) for (const m of [v.mat, v.tmat]) if (m) { m.envMap = refl ? this.env : null; m.needsUpdate = true; }
    const lite = q >= 3; if (lite !== (was >= 3)) this._liteHulls(lite);
    this.blast.visible = !lite;     // (the light a big blast throws on the hulls: a cost on every hull's every pixel)
    this.resize();
  }
  // the hulls lit plainly (GRAPHICS level 3) or as they were: every hull in the battle, or the one object just made
  _liteHulls(on, root) {
    const tw = this._twins || (this._twins = new WeakMap()), env = this.q >= 2 ? null : this.env;
    const swap = (o) => { const m = o.material; if (!o.isMesh || !m || !m.userData || !m.userData.holes || !!m.isMeshLambertMaterial === on) return; let t = tw.get(m); if (!t) { t = hullTwin(m, env); tw.set(m, t); tw.set(t, m); } o.material = t; };
    for (const r of root ? [root] : [this.world, this.fx]) r.traverse(swap);
  }
  autoQuality() {
    const now = performance.now(), d = now - (this.qLast || now); this.qLast = now;
    if (this.qMode !== 'auto' || d > 500 || document.hidden) return;     // (a long gap is a pause or a tab switch, not a slow frame)
    this.qT += d; this.qN++;
    if (this.qT < 2500) return;
    const avg = this.qT / this.qN; this.qT = 0; this.qN = 0;
    if (avg > 30 && this.q < 3) { this.applyQ(this.q + 1); autoLevel(this.q); }
    this.qFast = avg < 12 && this.q > 0 ? this.qFast + 1 : 0;
    if (this.qFast === 8 && autoLevel() === this.q) autoLevel(this.q - 1);     // (the next battle tries a level up)
  }
  // a view made anew (the edges' smoothing changed): this one's drawing context let go
  dispose() { this.controls.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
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
  // the arrival: seconds of ships coming in on their burns before the battle opens (any order or the battle's start ends it)
  arrive(T = 5) { this.arriving = { t: 0, T }; }
  // fit (GC 0.99.9, found playing it through: F brought our ships back but not the enemy they were fighting): the ships and
  // what they are fighting, the camera pulled out (never in) till all of it is on screen
  // (GC 0.99.13, Ramzies: "Moving my view around doesn't seem to work well") the camera eases from where it was to the focus
  // (it had eased from where it had got to, so it crept and then snapped: a lurch), and with follow it keeps them in view as
  // they move (F, a double click, Tab), till the view is moved by the keys
  focus(ids, snap = false, fit = false, follow = false) {
    const list = this.b.ships.filter((s) => ids.includes(s.id) && !s.dead); if (!list.length) return;
    let all = list;
    if (fit) { const foes = new Set(); for (const s of list) { const t = s.order && s.order.k === 'attack' ? s.order.target : s.tgt; if (t != null) foes.add(t); } all = list.concat(this.b.ships.filter((s) => foes.has(s.id) && !s.dead && !s.gone)); }
    const c = this._centre(all), off = c.clone().sub(this.controls.target);
    let dist = null;
    if (fit) { let r = 0; for (const s of all) r = Math.max(r, Math.hypot(s.pos[0] * K - c.x, s.pos[1] * K - c.y, s.pos[2] * K - c.z)); const want = (r + 40) / Math.tan(this.camera.fov * Math.PI / 360) * 1.15, now = this.camera.position.distanceTo(this.controls.target); if (want > now) dist = Math.min(this.controls.maxDistance, want); }
    this.focusTo = { to: c, from: this.controls.target.clone(), off, t: snap ? 1 : 0, dist, d0: this.camera.position.distanceTo(this.controls.target) };
    this.follow = follow ? all.map((s) => s.id) : null; this.followC = null; this.followN = 0;     // (what it framed: ours and what they fight)
  }
  // (GC 0.99.13) the camera's own clock: the time really gone since it last moved (the main loop hands the frames at most 0.1 s,
  // for the battle's sake, so on a slow machine a held key covered a third of the way: the hub on the software renderer)
  _camDt(key) { const now = performance.now(), last = this[key] || now; this[key] = now; return Math.min(1, Math.max(0, (now - last) / 1000)); }
  pan(dx, dz) {     // the keys: along the ground under the camera, as fast as the view is far (GC 0.99.13: easing in and out)
    const real = this._camDt('_panT');
    const p = this.pv || (this.pv = { x: 0, z: 0 }), e = Math.min(1, real * 9); p.x += (dx - p.x) * e; p.z += (dz - p.z) * e;
    if (dx || dz) { this.follow = null; this.focusTo = null; }      // (the view moved by hand: it no longer follows)
    if (Math.abs(p.x) < 0.004 && Math.abs(p.z) < 0.004) { p.x = p.z = 0; return; }
    const f = new THREE.Vector3().subVectors(this.controls.target, this.camera.position); f.y = 0; if (f.lengthSq() < 1e-6) return; f.normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x), k = this.camera.position.distanceTo(this.controls.target) * 0.9 * real;
    const m = f.multiplyScalar(p.z * k).add(r.multiplyScalar(p.x * k)); this.controls.target.add(m); this.camera.position.add(m);
  }

  // ---------------------------------------------------------------- what happened, drawn (GC 0.99.3: the effects, js/space/fx.js;
  // docs/vision/space-battle.md section 4, "Effects": restraint, a short flash then wreckage)
  drain(events) {
    const b = this.b;
    for (const e of events) {
      switch (e.t) {
        case 'pd': { const src = e.ship != null ? b.get(e.ship) : b.get(e.craft), fac = src ? src.faction || (CRAFT[src.key] && CRAFT[src.key].faction) : 'fed'; this.tracers.push({ a: v3(e.from), b: v3(e.to), t: 0, life: 0.14, c: SHOT_COL[fac] || SHOT_COL.fed }); break; }
        case 'fire': this._fire(e); break;
        case 'hit': this._hit(e); break;
        case 'partDown': this._partDown(e); break;
        case 'kill': this._die(e.ship); break;
        case 'beam': this._beam(e); break;     // (GC 0.99.8) the Talon's beams
        case 'wreckHit': { const p = v3(e.at), s = b.get(e.ship), big = e.kind === 'torpedo' || e.kind === 'missile'; this._flash(p, big ? 6 : 2.6, 0xffd2a0, big ? 0.3 : 0.14); this._spray(p, s ? s.vel : [0, 0, 0], big ? 14 : 6, 1); break; }     // (GC 0.99.9) stopped by a wreck
        case 'taken': { const s = b.get(e.ship), v = s && this.ships.get(s.id); if (v) { v.taken = true; this._flash(v3(s.pos), SHIPS[s.key].L * K * 0.5, 0xb8e84e, 0.8); } break; }
        case 'board': { const s = b.get(e.ship); if (s) this._flash(v3(e.at), 3, 0xc8f07a, 0.3); break; }
        case 'craftKill': { const c = b.get(e.craft) || b.craft.find((x) => x.id === e.craft); if (c) { const p = v3(c.pos); this._flash(p, 5, 0xffc080, 0.25); this._spray(p, c.vel, 10, 1.1); } break; }
        case 'shotDown': { const sh = b.get(e.shot) || b.shots.find((x) => x.id === e.shot); if (sh) { const p = v3(sh.pos); this._flash(p, sh.kind === 'torpedo' ? 7 : 3.5, 0xfff0c0, 0.16); this._spray(p, sh.vel, sh.kind === 'torpedo' ? 12 : 5, 0.9); } break; }
        case 'jumped': { const s = b.ships.find((x) => x.id === e.ship) || b.get(e.ship); if (s) { this._flash(v3(s.pos), SHIPS[s.key].L * K * 1.6, 0xcfe8ff, 0.6); const v = this.ships.get(s.id); if (v) v.g.visible = false; } break; }
      }
    }
  }
  // a gun fires: its flash and a puff of hot gas out of the muzzle; the turret kicks back along its barrels, a spinal gun the ship
  _fire(e) {
    const b = this.b, W = WEAPONS[e.w]; if (!W) return;
    const s = e.ship != null ? b.get(e.ship) : null, cr = !s && e.craft != null ? b.get(e.craft) : null, fac = s ? s.faction : cr ? CRAFT[cr.key].faction : 'fed';
    const p = v3(e.from), d = TMP.set(e.dir[0], e.dir[1], e.dir[2]).normalize(), guided = W.kind !== 'shell', heavy = W.dmg > 60;
    const sz = W.kind === 'torpedo' ? 4 : guided ? 1.8 : e.w === 'spinal' ? 7 : e.w === 'artillery' || e.w === 'mdBattery' ? 6 : heavy ? 4.5 : 2.2;
    this._flash(p, sz * 0.45, 0xffffff, 0.05); this._flash(p, sz * 1.2, guided ? 0xfff2dc : SHOT_COL[fac] || 0xffffff, guided ? 0.16 : 0.1);
    const vel = s ? s.vel : cr ? cr.vel : [0, 0, 0], n = guided ? 3 : heavy ? 5 : 2, k = guided ? 1.2 : 3.2;
    for (let i = 0; i < n; i++) { const q = k * (0.5 + Math.random()); this.sparks.spawn(p.x, p.y, p.z, d.x * q + (Math.random() - 0.5) * 1.2 + vel[0] * K, d.y * q + (Math.random() - 0.5) * 1.2 + vel[1] * K, d.z * q + (Math.random() - 0.5) * 1.2 + vel[2] * K, guided ? 0.5 : 0.22, sz * 0.12, sz * 0.4, [1, 0.88, 0.66], [0.5, 0.3, 0.12], 0.15); }
    if (s) { const v = this.ships.get(s.id), g = s.guns[e.gun]; if (v && g) { if (g.part >= 0) { const m = v.turrets.find((t) => t.userData.part === g.part); if (m) m.userData.kick = 1; } if (e.w === 'spinal') v.kick = 1; } }
  }
  // (GC 0.99.8) a beam: a violet line of light from the emitter to where it holds, there for its weapon's `dur`, a flash at both
  // ends (the hit's own effects come with its 'hit')
  _beam(e) {
    const W = WEAPONS[e.w] || {}, a = v3(e.from), z = v3(e.to), big = e.w === 'lance';
    (this.beams = this.beams || []).push({ a, b: z, t: 0, life: W.dur || 0.3, w: big ? 2.2 : 1.1 });
    this._flash(a, big ? 9 : 4.5, 0xc9a8ff, 0.25); if (e.hit) this._flash(z, big ? 10 : 5, 0xe8dcff, 0.2);
  }
  // a hit: on a shield, the skin flares where it was hit; on armour, a flash and sparks (brighter on thin armour: the flanks,
  // the rear, the belly), and a hole in the plating, glowing at its edges while it is hot; a breach vents
  _hit(e) {
    const b = this.b, s = b.get(e.ship); if (!s || !s.parts) return; const v = this.ships.get(s.id), p = v3(e.at);
    if (e.shield) { if (v && v.shield) this._shieldHit(v, p); this._flash(p, 2.2, 0xbfeeff, 0.12); return; }
    const fk = FACE_K[e.face] || 1, heavy = e.dmg > 60;
    this._flash(p, Math.min(9, 1.4 + e.dmg * 0.045) * fk, 0xffffff, 0.06);      // (GC 0.99.4, punchier: the white core, gone at once)
    this._flash(p, Math.min(20, 2.6 + e.dmg * 0.1) * fk, fk > 1.1 ? 0xfff2dc : fk < 0.8 ? 0xff9a50 : 0xffc68a, 0.16 + Math.min(0.2, e.dmg / 700));
    this._spray(p, s.vel, Math.min(30, Math.round((2 + e.dmg / 9) * fk)), fk * 1.15);
    if (/torp/.test(e.w || '')) { this.kick(0.14, s.pos); this._light(p, SHIPS[s.key].L * K * 3, 0.7); this._flash(p, SHIPS[s.key].W * K * 2.2, 0xffd8a8, 0.3, true, 1.4); }
    else if (heavy) this._light(p, SHIPS[s.key].L * K * 1.6, 0.3);
    if (!v || v.broken || e.dmg < 6) return;
    if (v.station) { if ((e.dmg >= 60 || Math.random() < 0.08) && v.vents.length < 6) { const l = this._local(v, p); this._vent(v.vents, l, l.clone().normalize(), 3 + Math.random() * 4, 14, 200); } return; }
    const h = this._hole(s, v, p, e);
    if (h && (e.dmg >= 40 || (s.armour && s.armour[e.face] < 0.35)) && v.vents.length < 3) this._vent(v.vents, h.l, h.n, 3 + Math.random() * 4, 12, SHIPS[s.key].L);
  }
  _partDown(e) {
    const s = this.b.get(e.ship); if (!s || !s.parts) return; const v = this.ships.get(s.id), D = SHIPS[s.key], P = D.parts[e.part]; if (!v || !P) return;
    const l = this._partLocal(s, e.part), w = l.clone().applyQuaternion(v.g.quaternion).add(v.g.position);
    this._flash(w, Math.max(6, D.L * K * 0.12), 0xffb070, 0.4); this._spray(w, s.vel, 18, 1.3);
    const r = (P.kind === 'engine' ? Math.max(D.W, D.H) * 0.5 : P.kind === 'reactor' ? D.L * 0.12 : D.L * 0.04 + D.W * 0.12) * K;      // the part and round it go dark
    if (v.station) this._stationDark(v, D.partIds && D.partIds[e.part]);
    if (v.darks.length >= MAXD) { v.darks.sort((a, q) => q.r - a.r); v.darks.pop(); }
    v.darks.push({ l, r });
    if (v.vents.length < 4) this._vent(v.vents, l, l.clone().normalize(), 5, 16, D.L);
  }
  _partLocal(s, i) {
    const D = SHIPS[s.key], p = D.parts[i], P = this.parts && this.parts[s.key] && this.parts[s.key][i];
    return P ? new THREE.Vector3(P[0] * K, P[1] * K, P[2] * K) : new THREE.Vector3(-p.r * D.W / 2 * K, p.u * D.H / 2 * K, p.f * D.L / 2 * K);
  }
  // the shield: a skin seen only where it was hit, and all over as it drops
  _shieldSync(v, s, ft) {
    if (!v.shield) return; const U = v.shield.material.uniforms, H = U.hits.value; let any = false;
    for (const h of H) if (h.w > 0) { h.w = Math.max(0, h.w - ft * 1.5); any = any || h.w > 0; }
    if (v.shWas > 0 && s.shield <= 0) v.drop = 1; v.shWas = s.shield; v.drop = Math.max(0, v.drop - ft * 1.4);
    U.charge.value = s.shieldMax ? s.shield / s.shieldMax : 0; U.drop.value = v.drop; U.t.value = performance.now() / 1000;
    v.shield.visible = any || v.drop > 0.01 || (U.bubble.value > 0 && s.shield > 0 && !s.dead);
  }
  _local(v, w) { return w.clone().sub(v.g.position).applyQuaternion(TMPQ.copy(v.g.quaternion).invert()); }
  // where a hit lands on the plating: the hit is on the ellipsoid that stands for the hull, so the hole goes on the model's
  // nearest face that looks toward the shot (a grid of its triangles' middles, made once a model)
  _snap(key, lm, dir) {
    let S = this.surf.get(key);
    if (!S) {
      const g = this.geos.get(key); if (!g || !g.attributes.position) return null;
      const P = g.attributes.position.array, nt = Math.floor(P.length / 9), c = new Float32Array(nt * 3), n = new Float32Array(nt * 3), D = SHIPS[key] || CRAFT[key], cs = Math.max(2, (D ? D.L : 100) / 14), grid = new Map();
      for (let t = 0; t < nt; t++) {
        const o = t * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], wx = P[o + 6] - P[o], wy = P[o + 7] - P[o + 1], wz = P[o + 8] - P[o + 2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        c[t * 3] = (P[o] + P[o + 3] + P[o + 6]) / 3; c[t * 3 + 1] = (P[o + 1] + P[o + 4] + P[o + 7]) / 3; c[t * 3 + 2] = (P[o + 2] + P[o + 5] + P[o + 8]) / 3; n[t * 3] = nx; n[t * 3 + 1] = ny; n[t * 3 + 2] = nz;
        const k = ((Math.floor(c[t * 3] / cs) + 512) * 1024 + (Math.floor(c[t * 3 + 1] / cs) + 512)) * 1024 + (Math.floor(c[t * 3 + 2] / cs) + 512);
        let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(t);
      }
      S = { c, n, grid, cs }; this.surf.set(key, S);
    }
    const { c, n, grid, cs } = S, ix = Math.floor(lm.x / cs), iy = Math.floor(lm.y / cs), iz = Math.floor(lm.z / cs); let best = -1, bd = 1e18;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
      const a = grid.get(((ix + dx + 512) * 1024 + (iy + dy + 512)) * 1024 + (iz + dz + 512)); if (!a) continue;
      for (const t of a) { const fx = c[t * 3] - lm.x, fy = c[t * 3 + 1] - lm.y, fz = c[t * 3 + 2] - lm.z; let d = fx * fx + fy * fy + fz * fz; if (n[t * 3] * dir.x + n[t * 3 + 1] * dir.y + n[t * 3 + 2] * dir.z > 0.1) d *= 4; if (d < bd) { bd = d; best = t; } }
    }
    return best < 0 ? null : { p: new THREE.Vector3(c[best * 3], c[best * 3 + 1], c[best * 3 + 2]), n: new THREE.Vector3(n[best * 3], n[best * 3 + 1], n[best * 3 + 2]) };
  }
  _hole(s, v, p, e) {
    const D = SHIPS[s.key], l = this._local(v, p), by = e.by != null ? this.b.get(e.by) : null, inv = TMPQ2.copy(v.g.quaternion).invert();
    const dir = by && by.pos ? new THREE.Vector3(s.pos[0] - by.pos[0], s.pos[1] - by.pos[1], s.pos[2] - by.pos[2]).applyQuaternion(inv).normalize() : l.clone().negate().normalize();
    const sn = this._snap(s.key, l.clone().divideScalar(K), dir), r = Math.min(D.L * 0.07, Math.max(1.6, Math.min(10, 1.4 + Math.sqrt(e.dmg) * 0.42))) * K;
    const at = sn ? sn.p.multiplyScalar(K) : l, n = sn ? sn.n : l.clone().normalize();
    for (const h of v.holes) if (h.l.distanceTo(at) < Math.max(h.r, r) * 0.8) { h.r = Math.min(D.L * 0.1 * K, Math.max(h.r, r) * 1.05); h.heat = 1; return h; }
    const h = { l: at, n, r, heat: 1 };
    if (v.holes.length < MAXH) v.holes.push(h); else { let i0 = 0, b0 = 1e9; v.holes.forEach((q, i) => { const sc = q.r * (0.6 + q.heat); if (sc < b0) { b0 = sc; i0 = i; } }); v.holes[i0] = h; }
    return h;
  }
  _shieldHit(v, p) {
    const l = this._local(v, p).divide(v.shield.scale).normalize(), H = v.shield.material.uniforms.hits.value; let i0 = 0;
    for (let i = 1; i < 4; i++) if (H[i].w < H[i0].w) i0 = i;
    H[i0].set(l.x, l.y, l.z, 1);
  }
  _vent(list, l, n, life, rate, L) { list.push({ l: l.clone(), n: n.clone().normalize(), t: 0, life, rate, acc: 0, s: Math.max(0.4, Math.min(1.6, L / 200)) }); }
  // a breach venting: white jets out of the hole, freezing and fading (in the ship's frame, so they leave with it)
  _emit(list, g, off, vel, ft) {
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; e.t += ft; if (e.t >= e.life) { list.splice(i, 1); continue; }
      e.acc += e.rate * (this.fxK ?? 1) * (1 - e.t / e.life) * ft;
      while (e.acc >= 1) {
        e.acc -= 1; TMP.copy(e.l); if (off) TMP.sub(off); TMP.applyQuaternion(g.quaternion).add(g.position);
        TMP2.copy(e.n).applyQuaternion(g.quaternion); const sp = (1.2 + Math.random() * 1.8) * e.s, j = 0.35 * sp;
        this.vapour.spawn(TMP.x, TMP.y, TMP.z, TMP2.x * sp + (Math.random() - 0.5) * j + vel.x, TMP2.y * sp + (Math.random() - 0.5) * j + vel.y, TMP2.z * sp + (Math.random() - 0.5) * j + vel.z, 0.9 + Math.random() * 0.8, 0.25 * e.s, 1.5 * e.s, [0.92, 0.95, 1], [0.75, 0.8, 0.86], 0.55);
      }
    }
  }
  // the holes and the dark parts, where they are now, for the hull's shader
  _holesTo(mat, holes, darks, g, off) {
    const U = mat.userData, H = U.holes.value, T = U.heat.value, Dk = U.dark.value;
    for (let i = 0; i < MAXH; i++) { const h = holes[i]; if (!h) { H[i].w = 0; continue; } TMP.copy(h.l); if (off) TMP.sub(off); TMP.applyQuaternion(g.quaternion).add(g.position); H[i].set(TMP.x, TMP.y, TMP.z, h.r); T[i] = h.heat; }
    for (let i = 0; i < MAXD; i++) { const d = darks[i]; if (!d) { Dk[i].w = 0; continue; } TMP.copy(d.l); if (off) TMP.sub(off); TMP.applyQuaternion(g.quaternion).add(g.position); Dk[i].set(TMP.x, TMP.y, TMP.z, d.r); }
  }
  _spray(p, vel, n, k = 1) {
    n = Math.max(1, Math.round(n * (this.fxK ?? 1)));     // (GC 0.99.12: fewer at the lower GRAPHICS levels)
    const vx = vel ? vel[0] * K : 0, vy = vel ? vel[1] * K : 0, vz = vel ? vel[2] * K : 0;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), sp = (1.5 + Math.random() * 5) * k;
      this.sparks.spawn(p.x, p.y, p.z, vx + r * Math.cos(a) * sp, vy + u * sp, vz + r * Math.sin(a) * sp, 0.3 + Math.random() * 0.7, 0.14 * k, 0.05, [1, 0.86, 0.6], [0.9, 0.35, 0.06], 0.92);
    }
  }
  // small dark shards of plating, spreading slowly and fading (not boxes)
  _shards(s, p, n) {
    n = Math.max(1, Math.round(n * (this.fxK ?? 1)));
    const D = SHIPS[s.key], vx = s.vel[0] * K, vy = s.vel[1] * K, vz = s.vel[2] * K;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      this.debris.push({ p: p.clone().addScaledVector(d, D.L * K * 0.15 * Math.random()), v: d.multiplyScalar(0.5 + Math.random() * 2.5).add(new THREE.Vector3(vx, vy, vz)), q: new THREE.Quaternion().random(), w: new THREE.Vector3(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5), s: (0.3 + Math.random()) * D.L * K / 40, t: 0, life: 18 + Math.random() * 16 });
    }
  }
  // (December 2026; docs/BEST-PRACTICES.md section 4, docs/FEEDBACK.md 3 December, "effects and audio", the rule of cool) the feel of a
  // hit: trauma (0..1) that shakes the view as its square, decaying in under a second and a half, by smooth noise, as a nudge on top
  // of the camera (render); scaled by how near the camera the blast is, and by SCREEN SHAKE. A capital ship's death slows the
  // battle for a moment (timeScale, read by js/modes/space.js). FLASHING reduced: the big flashes softer and smaller.
  setFeel(s = {}) { this.shakeK = Number.isFinite(+s.shake) ? Math.max(0, Math.min(1, +s.shake)) : 1; this.reduceFlash = !!s.reduceFlash; }
  kick(amount, posM = null) {
    if (this.shakeK === 0 || this.arriving) return;
    let k = 1; if (posM) { const kv = this._kv || (this._kv = new THREE.Vector3()), dc = this.camera.position.distanceTo(this.controls.target) || 1, dp = this.camera.position.distanceTo(kv.set(posM[0] * K, posM[1] * K, posM[2] * K)); k = Math.max(0.2, Math.min(1, 1.6 - 0.6 * dp / dc)); }
    this.trauma = Math.min(1, (this.trauma || 0) + amount * k * (this.shakeK ?? 1));
  }
  slowMo(T) { if (!this.arriving) this.slowT = Math.max(this.slowT || 0, T); }
  timeScale() { return this.slowT > 0 ? 0.3 : 1; }
  _light(p, range, power) { if (this.reduceFlash) power *= 0.5; this.blast.position.copy(p); this.blast.distance = range; this.blast.userData.k = Math.max(this.blast.userData.k, power); }
  // a ship killed: a small one flashes and scatters; a big one dies in stages (blasts along the hull, a short white flash at the
  // reactor) and then breaks along its seams into great pieces that keep the way they were going
  _die(id) {
    const s = this.b.get(id) || this.b.ships.find((x) => x.id === id); if (!s) return; const v = this._shipObj(s); if (v.death) return;
    const D = SHIPS[s.key], big = D.L >= 150, r = new RNG(id * 7919 + 13);
    v.death = { t: 0, big, r, blasts: big ? [0.05, 0.32, 0.58, 0.86].map((x) => x + r.range(0, 0.1)) : [], bi: 0, reactorAt: 1.2, breakAt: v.station ? Infinity : big ? 1.32 : 0.06, flashed: false };
    if (v.station) v.death.blasts = [0.05, 0.3, 0.55, 0.8, 1.05, 1.4, 1.8, 2.3].map((x) => x + r.range(0, 0.15));     // (a station: blasts all through it; it does not break and drift)
    v.spin = v.station ? new THREE.Vector3() : new THREE.Vector3(r.range(-0.05, 0.05), r.range(-0.05, 0.05), r.range(-0.07, 0.07));
    if (!big) { const p = v.g.position.clone(); this._flash(p, D.L * K * 1.5, 0xfff6e8, 0.22); this._flash(p, D.L * K * 1.4, 0xffe2c0, 0.4, true, 1.5); this._flash(p, D.L * K * 0.8, 0xffa050, 0.45); this._spray(p, s.vel, 36, 1.6); this._shards(s, p, 8); this._light(p, D.L * K * 8, 0.8); this.kick(D.L >= 100 ? 0.3 : 0.18, s.pos); }
  }
  _breakPieces(s, v) {
    v.broken = true; v.g.visible = false;
    // (GC 0.99.9) a big wreck's pieces are the rules' (s.wreck, js/space/wrecks.js: they are cover): cut where they say, drawn where they are
    const D = SHIPS[s.key], L = D.L, big = L >= 150, r = v.death.r, WP = s.wreck && s.wreck.pcs, n = WP ? WP.length : L >= 250 ? 3 : 2;
    const cuts = WP ? [-1e5, ...WP.slice(0, -1).map((q) => q.zc + q.hl), 1e5] : n === 3 ? [-1e5, r.range(-0.3, -0.12) * L, r.range(0.08, 0.26) * L, 1e5] : [-1e5, r.range(-0.12, 0.15) * L, 1e5];
    const vel = new THREE.Vector3(s.vel[0], s.vel[1], s.vel[2]).multiplyScalar(K);
    for (let i = 0; i < n; i++) {
      const z0 = cuts[i], z1 = cuts[i + 1], zc = (Math.max(z0, -L / 2) + Math.min(z1, L / 2)) / 2, off = new THREE.Vector3(0, 0, zc * K);
      const mat = hullMaterial(this.q >= 2 ? null : this.env); mat.side = THREE.DoubleSide; mat.userData.clip.value.set(z0, z1, L * 0.025, 1); mat.userData.seam.value = 1; mat.userData.burn.value = 0.6;
      const tmat = hullMaterial(this.q >= 2 ? null : this.env, mat), g = new THREE.Group();
      g.quaternion.copy(v.g.quaternion); g.position.copy(off).applyQuaternion(v.g.quaternion).add(v.g.position);
      const hull = new THREE.Mesh(v.hull.geometry, mat); hull.scale.setScalar(K); hull.position.copy(off).negate(); g.add(hull);
      for (const m of [...v.turrets]) { const mz = m.userData.p0.z / K; if (mz >= z0 && mz < z1) { g.add(m); m.position.copy(m.userData.p0).sub(off); m.userData.p0 = m.position.clone(); m.material = tmat; } }
      const dir = zc >= 0 ? 1 : -1, sep = (big ? r.range(2.5, 6) : r.range(8, 16)) * K;
      const pv = vel.clone().add(new THREE.Vector3(r.range(-0.3, 0.3), r.range(-0.3, 0.3), dir).normalize().applyQuaternion(g.quaternion).multiplyScalar(sep));
      const w = new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(big ? r.range(0.03, 0.11) : r.range(0.2, 0.5));
      const pc = { g, mat, tmat, off, vel: pv, w, t: 0, vents: [], holes: v.holes, darks: v.darks, s: WP ? s : null, si: i };
      for (const zz of [z0, z1]) if (Math.abs(zz) < L) for (let k = 0; k < (big ? 2 : 1); k++) this._vent(pc.vents, new THREE.Vector3(r.range(-0.3, 0.3) * D.W * K, r.range(-0.3, 0.3) * D.H * K, zz * K), new THREE.Vector3(r.range(-0.3, 0.3), r.range(-0.3, 0.3), zz > zc ? 1 : -1), big ? r.range(8, 16) : 4, big ? 18 : 10, L);
      this.world.add(g); if (this.q >= 3) this._liteHulls(true, g); this.pieces.push(pc);
    }
    this._shards(s, v.g.position, big ? 18 : 8); this._spray(v.g.position, s.vel, big ? 30 : 16, 1.4);
    if (v.shield) v.shield.visible = false; for (const e of v.engines) e.visible = false;
  }
  // a trail's points (scene units), tail first: a new point every `step`, the head kept on the shot, no longer than maxLen
  _trailPush(pts, p, step, maxLen, maxN) {
    const n = pts.length;
    if (n >= 2 && pts[n - 2].distanceTo(p) < step) pts[n - 1].copy(p); else pts.push(p.clone());
    while (pts.length > maxN) pts.shift();
    let L = 0; for (let i = pts.length - 1; i > 0; i--) { L += pts[i].distanceTo(pts[i - 1]); if (L > maxLen) { pts.splice(0, i - 1); break; } }
  }

  // ---------------------------------------------------------------- each frame. real: seconds of the screen; dt: seconds of the
  // battle (0 while it is paused: then the effects stand still too)
  sync(real, dt = real) {
    const b = this.b; if (!b) return; this._retryModels(); const ft = Math.min(0.25, Math.max(0, dt)); const rcam = this._camDt('_syncT');     // (the camera's own clock)
    const A = this.arriving; if (A) { A.t += rcam; if (A.t >= A.T) this.arriving = null; }
    if (this.slowT > 0) this.slowT = Math.max(0, this.slowT - rcam);
    // the camera eases to a focus asked for
    if (this.focusTo) { const f = this.focusTo; f.t = Math.min(1, f.t + rcam * 2.5); const k = f.t * f.t * (3 - 2 * f.t), at = (f.from || this.controls.target).clone().lerp(f.to, k), d = at.clone().sub(this.controls.target); this.controls.target.copy(at); this.camera.position.add(d);
      if (f.dist) { const dir = this.camera.position.clone().sub(at).normalize(); this.camera.position.copy(at).addScaledVector(dir, f.d0 + (f.dist - f.d0) * k); }
      if (f.t >= 1) this.focusTo = null; }
    else if (this.follow) {      // following: the view drifts with the ships it was asked to keep (what is left of them)
      const live = this.b.ships.filter((s) => this.follow.includes(s.id) && !s.dead && !s.gone);
      if (!live.length) this.follow = null;
      else {      // (by as much as they moved since the last frame: no pull to a new middle when one is lost, just a fresh start)
        const c = this._centre(live);
        if (this.followC && this.followN === live.length) { const d = c.clone().sub(this.followC); this.controls.target.add(d); this.camera.position.add(d); }
        this.followC = c; this.followN = live.length;
      }
    }
    this.controls.update();
    this.ribbons.begin(this.camera, this.h); this.glows.begin(this.camera, this.h); this.gas.begin(this.camera, this.h); this._frame = (this._frame || 0) + 1;
    // the ships
    const M = new THREE.Matrix4(), seen = new Set();
    for (const s of b.ships) {
      const v = this._shipObj(s); seen.add(s.id); const D = SHIPS[s.key], vel = TMP3.set(s.vel[0] * K, s.vel[1] * K, s.vel[2] * K);
      if (s.taken || v.taken) {     // (GC 0.99.8) taken by boarders: whole, dark, drifting, a sick green light moving inside now and then
        v.taken = true; v.g.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K);
        if (!v.spin) v.spin = new THREE.Vector3((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.03);
        v.g.quaternion.multiply(TMPQ.setFromEuler(TMPE.set(v.spin.x * ft, v.spin.y * ft, v.spin.z * ft)));
        v.mat.userData.flick.value = 0.06; v.mat.userData.glow.value = 0; v.mat.userData.burn.value = 0.4; for (const e of v.engines) e.visible = false; if (v.shield) v.shield.visible = false;
        if (Math.random() < 0.04) { const l = new THREE.Vector3((Math.random() - 0.5) * D.W * 0.6, (Math.random() - 0.5) * D.H * 0.6, (Math.random() - 0.5) * D.L * 0.7).multiplyScalar(K).applyQuaternion(v.g.quaternion).add(v.g.position); this.glows.add(l.x, l.y, l.z, SPORE_LIT[0], SPORE_LIT[1], SPORE_LIT[2], D.W * K * 0.25, 2, 0.8); }
        this._holesTo(v.mat, v.holes, v.darks, v.g, null); this._emit(v.vents, v.g, null, vel, ft); continue;
      }
      if (s.dead && !v.death) { this._die(s.id); if (v.death) v.death.t = v.death.breakAt; }       // (dead before it was drawn: straight to its wreck)
      if (v.broken) { for (const h of v.holes) h.heat = Math.max(0, h.heat - ft / 8); continue; }
      if (v.death) {       // dying in stages: the hull drifts as the battle has it, starting to tumble, blasts along it
        const dd = v.death; dd.t += ft;
        v.g.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K); v.g.quaternion.multiply(TMPQ.setFromEuler(TMPE.set(v.spin.x * ft, v.spin.y * ft, v.spin.z * ft)));
        while (dd.bi < dd.blasts.length && dd.t >= dd.blasts[dd.bi]) {
          dd.bi++; const l = new THREE.Vector3(dd.r.range(-0.4, 0.4) * D.W, dd.r.range(-0.4, 0.4) * D.H, dd.r.range(-0.42, 0.42) * D.L).multiplyScalar(K), w = l.clone().applyQuaternion(v.g.quaternion).add(v.g.position);
          this._flash(w, D.L * K * 0.22, 0xffb070, 0.4); this._spray(w, s.vel, 16, 1.4); this._light(w, D.L * K * 4, 0.6);
          const h = v.station ? null : this._hole(s, v, w, { dmg: 220, by: null }); if (h && v.vents.length < 6) this._vent(v.vents, h.l, h.n, 3, 18, D.L);
          if (v.station && v.vents.length < 10) { const ll = w.clone().sub(v.g.position).applyQuaternion(TMPQ2.copy(v.g.quaternion).invert()); this._vent(v.vents, ll, ll.clone().normalize(), 8, 18, D.L); }
        }
        if (dd.big && !dd.flashed && dd.t >= dd.reactorAt) {
          dd.flashed = true; if (v.station) for (const id of v.parts.keys()) this._stationDark(v, id);
          const ri = D.parts.findIndex((p) => p.kind === 'reactor' || (v.station && p.kind === 'power')), w = (ri >= 0 ? this._partLocal(s, ri) : new THREE.Vector3()).applyQuaternion(v.g.quaternion).add(v.g.position);
          this._flash(w, D.L * K * 1.0, 0xffffff, 0.28); this._flash(w, D.L * K * 0.55, 0xffd8a0, 0.6); this._flash(w, D.L * K * 1.6, 0xfff0dc, 0.5, true, 1.6); this._light(w, D.L * K * 10, 1.6); this._spray(w, s.vel, 40, 1.8); this._shards(s, w, 14);
          this._flash(w, D.L * K * 3.4, 0xffe2c0, 1.5, true, 2.4); this._flash(w, D.L * K * 0.9, 0xffa050, 1.1); this._spray(w, s.vel, 30, 3.2);     // (December 2026: the reactor goes big: a slow shockwave and a fireball's glow; the view shakes and the battle slows a moment)
          this.kick(Math.min(1, 0.5 + D.L / 900), s.pos); if (D.L >= 250 || v.station) this.slowMo(0.55);
        }
        v.mat.userData.glow.value = dd.t < 1.2 ? 2.4 * (Math.random() < 0.35 ? 0.15 : 0.8) : 0.2; v.mat.userData.burn.value = 0.6;
        for (const e of v.engines) e.visible = false; if (v.shield) v.shield.visible = false;
        this._holesTo(v.mat, v.holes, v.darks, v.g, null); this._emit(v.vents, v.g, null, vel, ft);
        if (dd.t >= dd.breakAt) this._breakPieces(s, v);
        continue;
      }
      basis(s.fwd, s.up, M); v.g.quaternion.setFromRotationMatrix(M); v.g.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K);
      if (v.station) {     // (GC 0.99.5) the station: fixed; its rings and drums turn on their bearings (what spins has gravity)
        for (const r of v.spins) r.rotation.y += ft * 0.12;
        this._shieldSync(v, s, ft); v.g.visible = !s.gone; this._emit(v.vents, v.g, null, vel, ft); continue;
      }
      // (GC 0.99.4) a light touch of thrust, drawn only (the rules are unchanged): braking at the end of a move it flips and burns,
      // its drive pointed along its way, and swings back when it has slowed; its thrusters puff as it turns; its drive flares as it
      // pushes. (It drifts after a hard turn already: the rules' side thrusters are weaker than its turn.)
      if (!v.pv) { v.pv = new THREE.Vector3(s.vel[0], s.vel[1], s.vel[2]); v.pf = new THREE.Vector3(s.fwd[0], s.fwd[1], s.fwd[2]); v.flip = 0; v.thr = 0; v.pt = b.t; v.brake = false; v.along = 0; }
      const spd = Math.hypot(s.vel[0], s.vel[1], s.vel[2]), dts = b.t - v.pt;
      if (dts > 0.02) {     // (measured over the battle's own steps: a frame between two steps sees no change)
        const ax = (s.vel[0] - v.pv.x) / dts, ay = (s.vel[1] - v.pv.y) / dts, az = (s.vel[2] - v.pv.z) / dts;
        v.along = (ax * s.fwd[0] + ay * s.fwd[1] + az * s.fwd[2]) / Math.max(1e-6, D.accel); const dec = spd > 1 ? -(ax * s.vel[0] + ay * s.vel[1] + az * s.vel[2]) / spd / Math.max(1e-6, D.accel) : 0;     // (a station: no accel)
        v.brake = !!(s.order && s.order.k === 'move') && spd > D.speed * 0.25 && dec > 0.1 && !(s.parts || []).some((p) => p.kind === 'engine' && !p.alive);
      }
      if (ft > 0) {
        const brake = v.brake, along = v.along;
        v.flip = Math.max(0, Math.min(1, v.flip + (brake ? 1 : -1) * ft * Math.max(0.15, D.turn * 3 / 180)));
        v.thr += (Math.max(Math.min(1, Math.max(0, along) * 1.5), brake && v.flip > 0.7 ? 1 : 0) - v.thr) * Math.min(1, ft * 4);
        // thruster puffs: the bow swings toward the new heading, the thrusters at the bow firing against the swing, at the stern with it
        const cx = v.pf.y * s.fwd[2] - v.pf.z * s.fwd[1], cy = v.pf.z * s.fwd[0] - v.pf.x * s.fwd[2], cz = v.pf.x * s.fwd[1] - v.pf.y * s.fwd[0], w = dts > 0.02 ? Math.asin(Math.min(1, Math.hypot(cx, cy, cz))) / dts : 0;
        if (w > D.turn * DEG * 0.2 && Math.random() < Math.min(1, w / (D.turn * DEG) * ft * 10)) {
          const sw = TMP5.set(s.fwd[0] - v.pf.x, s.fwd[1] - v.pf.y, s.fwd[2] - v.pf.z).normalize(), vx = s.vel[0] * K, vy = s.vel[1] * K, vz = s.vel[2] * K, sz = D.W * K;
          for (const [f, sg] of [[0.42, -1], [-0.38, 1]]) {
            const px = (s.pos[0] + s.fwd[0] * D.L * f) * K + sw.x * sg * sz * 0.45, py = (s.pos[1] + s.fwd[1] * D.L * f) * K + sw.y * sg * sz * 0.45, pz = (s.pos[2] + s.fwd[2] * D.L * f) * K + sw.z * sg * sz * 0.45;
            for (let q = 0; q < 3; q++) { const k = sz * (0.2 + Math.random() * 0.15); this.vapour.spawn(px, py, pz, vx + sw.x * sg * k + (Math.random() - 0.5) * k * 0.4, vy + sw.y * sg * k + (Math.random() - 0.5) * k * 0.4, vz + sw.z * sg * k + (Math.random() - 0.5) * k * 0.4, 0.45 + Math.random() * 0.3, sz * 0.04, sz * 0.16, [0.95, 0.97, 1], [0.8, 0.84, 0.9], 0.4); }
          }
        }
      }
      if (dts > 0.02 || dts < 0) { v.pv.set(s.vel[0], s.vel[1], s.vel[2]); v.pf.set(s.fwd[0], s.fwd[1], s.fwd[2]); v.pt = b.t; }
      if (s.jump != null && s.side === this.own) v.thr += (1 - v.thr) * Math.min(1, real * 3);     // pulling back: burning hard while the jump drives spin up
      // (GC 0.99.4) the arrival: every ship comes in flipped on a hard burn, its drive pointed at the enemy, slowing into its place,
      // and swings round to face it in the last second and a half (drawn only: the battle has not begun)
      if (A && D.speed && !(b.raid && s.side === this.own)) {     // (a station does not arrive: it is there; GC 0.99.8, nor does its guard in a raid)
        const left = Math.max(0, A.T - A.t), off = 0.5 * (2 * ARRIVE_M / (A.T * A.T)) * left * left;
        v.g.position.addScaledVector(TMP.set(s.fwd[0], s.fwd[1], s.fwd[2]), -off * K);
        const e = Math.max(0, Math.min(1, (A.T - 0.3 - A.t) / 1.4)), q = e * e * (3 - 2 * e);
        basis([-s.fwd[0], -s.fwd[1], -s.fwd[2]], s.up, M2); v.g.quaternion.slerp(TMPQ4.setFromRotationMatrix(M2), q); v.thr = Math.max(v.thr * 0.9, q); v.arr = q;
      } else v.arr = 0;
      if (v.flip > 0.001 && spd > 1) {     // the flip: its stern toward its way, the drive along it
        const e = v.flip * v.flip * (3 - 2 * v.flip);
        basis([-s.vel[0] / spd, -s.vel[1] / spd, -s.vel[2] / spd], s.up, M2); v.g.quaternion.slerp(TMPQ4.setFromRotationMatrix(M2), e);
      }
      if (v.kick > 0.002) { v.kick *= Math.exp(-ft * 6); v.g.position.addScaledVector(TMP.set(s.fwd[0], s.fwd[1], s.fwd[2]), -v.kick * D.L * K * 0.012); }
      const hf = s.hullMax ? s.hull / s.hullMax : 1; v.mat.userData.burn.value = Math.max(0, 0.75 - hf) * 0.6;
      // lights flicker on a ship badly hurt
      if (hf < 0.35) { if ((v.flickT -= ft) <= 0) { v.flickT = 0.04 + Math.random() * 0.25; v.flick = Math.random() < 0.25 ? 0.1 + Math.random() * 0.3 : 0.75 + Math.random() * 0.25; } } else v.flick = 1;
      v.mat.userData.flick.value = v.flick;
      // (December 2026, the rule of cool: "capital ships that smoke, burn") a big ship badly hurt burns at its worst holes: fire
      // licking out of them and dark smoke trailing behind, more the worse it is
      if (D.L >= 150 && hf < 0.6) { const heat = (0.6 - hf) / 0.6, p0 = (6 + 30 * heat) * (this.fxK ?? 1) * ft / 3, sz = D.W * K;
        const spots = v.holes.length >= 2 ? v.holes : (v.burn || (v.burn = [0, 1, 2].map((i) => { const r = new RNG(s.id * 131 + i * 17), n = new THREE.Vector3(r.range(-1, 1), r.range(-0.6, 0.8), r.range(-0.5, 0.5)).normalize(); return { l: new THREE.Vector3(n.x * D.W * 0.45, n.y * D.H * 0.45, r.range(-0.4, 0.35) * D.L).multiplyScalar(K), n }; })));     // (hurt before it was drawn, a battle from the war map: fires of its own)
        for (let q = 0; q < Math.min(3, spots.length); q++) { if (Math.random() > p0) continue; const h = spots[q];
          TMP.copy(h.l).applyQuaternion(v.g.quaternion).add(v.g.position); TMP2.copy(h.n).applyQuaternion(v.g.quaternion);
          this.sparks.spawn(TMP.x, TMP.y, TMP.z, vel.x + TMP2.x * sz * 0.35, vel.y + TMP2.y * sz * 0.35, vel.z + TMP2.z * sz * 0.35, 0.4 + Math.random() * 0.4, sz * (0.22 + 0.16 * heat), sz * 0.05, [1, 0.8, 0.45], [0.95, 0.32, 0.06], 0.85);
          this.vapour.spawn(TMP.x, TMP.y, TMP.z, vel.x + TMP2.x * sz * 0.12 + (Math.random() - 0.5) * sz * 0.08, vel.y + TMP2.y * sz * 0.12 + (Math.random() - 0.5) * sz * 0.08, vel.z + TMP2.z * sz * 0.12 + (Math.random() - 0.5) * sz * 0.08, 3 + Math.random() * 3, sz * 0.2, sz * (1 + 0.8 * heat), [0.58, 0.5, 0.42], [0.2, 0.2, 0.22], 0.75); } }
      for (const h of v.holes) h.heat = Math.max(0, h.heat - ft / 8);
      // engines: brighter the faster it goes, out when the engine part is down
      const sp = Math.hypot(s.vel[0], s.vel[1], s.vel[2]) / Math.max(1, D.speed); let ei = 0;
      const fl = Math.max(Math.min(1, sp) * 0.45, v.thr), back = TMP5.set(0, 0, -1).applyQuaternion(v.g.quaternion), pc = DRIVE[D.faction] || CRAFT_OWN;
      D.parts.forEach((p, i) => { if (p.kind !== 'engine') return; const e = v.engines[ei++]; if (!e) return; const on = !s.parts || !s.parts[i] || s.parts[i].alive !== false; e.visible = on;
        e.material.opacity = 0.25 + 0.6 * fl; e.scale.setScalar(D.W * K * (0.35 + 0.55 * fl));
        if (on && fl > 0.12) {     // the drive flaring: a short plume out of the bell as it pushes
          const pl = e.userData.pl || (e.userData.pl = [new THREE.Vector3(), new THREE.Vector3()]); pl[1].copy(e.position).applyQuaternion(v.g.quaternion).add(v.g.position); pl[0].copy(pl[1]).addScaledVector(back, D.L * K * (0.35 + 1.4 * (v.arr || 0)) * fl);     // (long on the arrival's burn)
          this.ribbons.strip(pl, D.W * K * 0.28, D.W * K * 0.08, pc[0], pc[1], pc[2], 0.9 * fl, 2.0, 1.2); } });
      // turrets turn to aim: the gun's aim (world) into the ship's frame, then into the mount's own (its deck up), as a turn about
      // the mount (yaw) and a lift of the barrels (pitch); a turret whose part is down stops, its barrels sagging; a gun that fired
      // kicks back along its barrels
      if (v.turrets.length && s.guns) { const inv = TMPQ.copy(v.g.quaternion).invert();
        for (const m of v.turrets) { const gun = s.guns.find((g) => g.part === m.userData.part), part = s.parts && s.parts[m.userData.part], k = Math.min(1, real * 3);
          if (part && part.alive === false) { m.userData.pitch += (-0.12 - m.userData.pitch) * k * 0.3; }
          else if (gun && gun.aim) {
            TMP.set(gun.aim[0], gun.aim[1], gun.aim[2]).applyQuaternion(inv).applyQuaternion(TMPQ2.copy(m.userData.base).invert()).normalize();
            const yaw = Math.atan2(TMP.x, TMP.z), pitch = Math.max(-0.12, Math.min(1.4, Math.atan2(TMP.y, Math.hypot(TMP.x, TMP.z))));
            let dy = yaw - m.userData.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.userData.yaw += dy * k; m.userData.pitch += (pitch - m.userData.pitch) * k;
          }
          m.quaternion.copy(m.userData.base).multiply(TMPQ3.setFromEuler(TMPE.set(-m.userData.pitch, m.userData.yaw, 0, 'YXZ')));
          if (m.userData.kick > 0.002) { m.userData.kick *= Math.exp(-ft * 9); m.position.copy(m.userData.p0).addScaledVector(TMP2.set(0, 0, -1).applyQuaternion(m.quaternion), m.userData.rec * m.userData.kick); }
          else if (m.userData.kick) { m.userData.kick = 0; m.position.copy(m.userData.p0); } } }
      this._shieldSync(v, s, ft);
      v.g.visible = !s.gone;
      // (GC 0.99.8) boarders aboard: sick green lights crawling on the hull where they are in, one for each; the ship's own lights
      // stutter as its crew fights them
      if (s.boarders > 0) { const n = Math.min(12, Math.ceil(s.boarders)), now = b.t;
        for (let i = 0; i < n; i++) { const h1 = Math.sin(s.id * 12.9898 + i * 78.233) * 43758.5453, h2 = Math.sin(s.id * 39.346 + i * 11.135) * 24634.6345, h3 = Math.sin(s.id * 73.156 + i * 52.235) * 17357.2341;
          const fx = h1 - Math.floor(h1) - 0.5, fy = h2 - Math.floor(h2) - 0.5, fz = h3 - Math.floor(h3) - 0.5, d = Math.hypot(fx, fy, fz) || 1;
          const l = TMP.set(fx / d * D.W * 0.45, fy / d * D.H * 0.45, fz / d * D.L * 0.45 + Math.sin(now * 0.7 + i) * D.L * 0.04).multiplyScalar(K).applyQuaternion(v.g.quaternion).add(v.g.position);
          this.glows.add(l.x, l.y, l.z, SPORE_LIT[0], SPORE_LIT[1], SPORE_LIT[2], Math.max(1.6, D.W * K * 0.16), 5, 0.6 + 0.4 * Math.abs(Math.sin(now * 5 + i * 1.7))); }
        if (Math.random() < ft * 6) v.mat.userData.flick.value = 0.3 + Math.random() * 0.5; }
      this._holesTo(v.mat, v.holes, v.darks, v.g, null); this._emit(v.vents, v.g, null, vel, ft);
    }
    for (const [id, v] of this.ships) if (!seen.has(id) && !v.broken) { this.world.remove(v.g); this.ships.delete(id); }
    if (!this._warmed) this._warm();
    // the wrecks' pieces: they keep the way they were going, tumbling slowly, venting from their seams; they stay
    for (const pc of this.pieces) {
      const sp = pc.s && pc.s.wreck && pc.s.wreck.pcs[pc.si];
      if (sp && sp.pos) { pc.t += ft; pc.g.position.set(sp.pos[0] * K, sp.pos[1] * K, sp.pos[2] * K); pc.vel.set(sp.vel[0] * K, sp.vel[1] * K, sp.vel[2] * K); }     // (GC 0.99.9: where the rules have it)
      else { pc.t += ft; pc.vel.multiplyScalar(Math.pow(0.975, ft)); pc.g.position.addScaledVector(pc.vel, ft); }
      const wl = pc.w.length(); if (wl > 0) pc.g.quaternion.premultiply(TMPQ.setFromAxisAngle(TMP.copy(pc.w).divideScalar(wl), wl * ft));
      pc.mat.userData.seam.value = Math.max(0, 1 - pc.t / 20); pc.mat.userData.glow.value = pc.t < 2.5 ? 2.4 * (1 - pc.t / 2.5) * (Math.random() < 0.3 ? 0.2 : 1) : 0;
      this._holesTo(pc.mat, pc.holes, pc.darks, pc.g, pc.off); this._emit(pc.vents, pc.g, pc.off, pc.vel, ft);
    }
    // craft: the instanced models, each a drive point and a short trail
    for (const m of this.craftMesh.values()) m.count = 0;
    for (const c of b.craft) { if (c.dead || c.state === 'docked') continue; const m = this._craftMesh(c.key); if (m.count >= 500) continue;
      basis(c.fwd, [0, 1, 0], M); TMPQ.setFromRotationMatrix(M); TMPM.compose(TMP.set(c.pos[0] * K, c.pos[1] * K, c.pos[2] * K), TMPQ, TMPS.setScalar(K)); m.setMatrixAt(m.count++, TMPM);
      const CD = CRAFT[c.key], col = DRIVE[CD.faction] || CRAFT_OWN, x = (c.pos[0] - c.fwd[0] * CD.L * 0.5) * K, y = (c.pos[1] - c.fwd[1] * CD.L * 0.5) * K, z = (c.pos[2] - c.fwd[2] * CD.L * 0.5) * K;
      this.glows.add(x, y, z, col[0], col[1], col[2], 0.5, 1.6, 0.9);
      let tr = this.craftTrails.get(c.id); if (!tr) this.craftTrails.set(c.id, tr = { pts: [], col }); tr.seen = this._frame; this._trailPush(tr.pts, TMP.set(x, y, z), 0.4, 6, 14); }
    for (const m of this.craftMesh.values()) m.instanceMatrix.needsUpdate = true;
    for (const [id, tr] of this.craftTrails) { if (tr.seen !== this._frame) { if (ft > 0) tr.pts.shift(); if (tr.pts.length < 2) { this.craftTrails.delete(id); continue; } } this.ribbons.strip(tr.pts, 0.08, 0.3, tr.col[0], tr.col[1], tr.col[2], 0.45, 1.0); }
    // shells, and guided shots on their drive plumes (missiles long and thin, torpedoes bigger, brighter and slower), a hot point
    // at each head
    let ns = 0, nm = 0; const live = new Set();
    for (const sh of b.shots) {
      if (sh.dead) continue; const p = TMP.set(sh.pos[0] * K, sh.pos[1] * K, sh.pos[2] * K), vel = TMP2.set(sh.vel[0], sh.vel[1], sh.vel[2]), spd = vel.length();
      if (sh.kind === 'shell') { if (ns >= 1200) continue; const len = Math.max(2.4, spd * K * 0.045); TMPQ.setFromUnitVectors(UNIT_Z, vel.normalize()); const sc = WEAPONS[sh.w] && WEAPONS[sh.w].dmg > 60 ? 2.8 : 1.5;
        TMPM.compose(p, TMPQ, TMPS.set(sc, sc, len)); this.shellMesh.setMatrixAt(ns, TMPM); this.shellMesh.setColorAt(ns, SHOT_COL[this._fac(sh.side)] || SHOT_COL.fed); ns++; continue; }
      if (nm >= 600) continue; live.add(sh.id);
      TMPQ.setFromUnitVectors(UNIT_Z, vel.normalize()); const torp = sh.kind === 'torpedo'; TMPM.compose(p, TMPQ, TMPS.setScalar(torp ? 1.0 : 0.45)); this.missMesh.setMatrixAt(nm++, TMPM);     // (a missile about 6 m long, a torpedo 14 m)
      let tr = this.trails.get(sh.id); if (!tr) { tr = { pts: [], torp, fac: this._fac(sh.side), dead: 0 }; this.trails.set(sh.id, tr); }
      this._trailPush(tr.pts, p, torp ? 0.8 : 0.6, torp ? 60 : 32, torp ? 60 : 40);
      const hc = tr.fac === 'foundry' ? HEAD_FOE : HEAD_OWN; this.glows.add(p.x, p.y, p.z, hc[0], hc[1], hc[2], torp ? 1.8 : 0.9, torp ? 5 : 3, 1);
    }
    this.shellMesh.count = ns; this.shellMesh.instanceMatrix.needsUpdate = true; if (this.shellMesh.instanceColor) this.shellMesh.instanceColor.needsUpdate = true;
    this.missMesh.count = nm; this.missMesh.instanceMatrix.needsUpdate = true;
    for (const [id, tr] of this.trails) {
      if (!live.has(id)) { tr.dead += ft; if (ft > 0) tr.pts.shift(); if (tr.pts.length < 2 || tr.dead > 0.8) { this.trails.delete(id); continue; } }
      const c = tr.fac === 'foundry' ? (tr.torp ? PLUME_FOE_T : PLUME_FOE) : (tr.torp ? PLUME_OWN_T : PLUME_OWN), f = 1 - tr.dead / 0.8;
      this.ribbons.strip(tr.pts, tr.torp ? 0.25 : 0.1, tr.torp ? 1.3 : 0.5, c[0], c[1], c[2], (tr.torp ? 1.3 : 0.9) * f, tr.torp ? 2.0 : 1.2);
    }
    // the torpedo warning: a ring on each ship torpedoes are coming at (ours in the interface's warning yellow, pulsing faster as
    // they near; theirs, our torpedoes' target, dim in our colour)
    const aimed = new Map();
    for (const sh of b.shots) { if (sh.dead || sh.kind !== 'torpedo') continue; const T = b.get(sh.target); if (!T || !T.parts || T.dead || T.side === sh.side) continue;
      const d = Math.hypot(T.pos[0] - sh.pos[0], T.pos[1] - sh.pos[1], T.pos[2] - sh.pos[2]) / Math.max(60, Math.hypot(sh.vel[0], sh.vel[1], sh.vel[2])); if (!(aimed.get(T.id) <= d)) aimed.set(T.id, d); }
    let wi = 0; const now = performance.now() / 1000;
    for (const [id, tti] of aimed) { const T = b.get(id); let r = this.warn[wi]; if (!r) { r = new THREE.LineSegments(this.warnGeo, new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, depthTest: false })); r.renderOrder = 6; this.scene.add(r); this.warn[wi] = r; } wi++;
      const ours = T.side === this.own, rate = Math.max(2, 9 - tti * 0.4);
      r.visible = true; r.position.set(T.pos[0] * K, T.pos[1] * K, T.pos[2] * K); r.quaternion.copy(this.camera.quaternion); r.rotateZ(now * (ours ? 0.8 : 0.4));
      r.scale.setScalar(SHIPS[T.key].L * K * (0.78 + (ours ? 0.04 * Math.sin(now * rate) : 0))); r.material.color.set(ours ? 0xf5d547 : SIDE_COL.a); r.material.opacity = ours ? 0.55 + 0.45 * Math.abs(Math.sin(now * rate)) : 0.35; }
    for (let i = wi; i < this.warn.length; i++) this.warn[i].visible = false;
    // point-defence tracers: short dashes running out to what they fire at
    let nv = 0; const P = this.tracPos, Cc = this.tracCol;
    for (let i = this.tracers.length - 1; i >= 0; i--) { const t = this.tracers[i]; t.t += ft; if (t.t > t.life || nv >= 1999) { this.tracers.splice(i, 1); continue; }
      const q = t.t / t.life, k0 = Math.max(0, q * 1.3 - 0.35), k1 = Math.min(1, q * 1.3), a = TMP.copy(t.a).lerp(t.b, k0), e = TMP2.copy(t.a).lerp(t.b, k1), f = 1 - q * 0.5;
      P.set([a.x, a.y, a.z, e.x, e.y, e.z], nv * 6); Cc.set([t.c.r * f * 0.6, t.c.g * f * 0.6, t.c.b * f * 0.6, t.c.r * f, t.c.g * f, t.c.b * f], nv * 6); nv++; }
    this.tracGeo.setDrawRange(0, nv * 2); this.tracGeo.attributes.position.needsUpdate = true; this.tracGeo.attributes.color.needsUpdate = true;
    // flashes, and the light a big one throws on the hulls near it
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t += ft; const k = f.t / f.life; if (k >= 1) { this.fx.remove(f.sp); (f.ring ? this.ringPool : this.flashPool).push(f.sp); this.flashes.splice(i, 1); continue; } f.sp.material.opacity = (f.ring ? (1 - k) * (1 - k) : 1 - k) * (f.a ?? 1); f.sp.scale.setScalar(f.size * (f.ring ? 0.25 + k * f.grow : 0.6 + k * 0.8)); }
    const bl = this.blast; bl.userData.k = Math.max(0, bl.userData.k - ft * 3); bl.intensity = bl.userData.k * bl.userData.k * BLAST * (bl.distance || 1) * (bl.distance || 1);
    // debris: small dark shards tumbling away and fading
    let nd = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.t += ft; if (d.t > d.life || nd >= 1500) { this.debris.splice(i, 1); continue; } d.p.addScaledVector(d.v, ft);
      TMPQ.setFromEuler(TMPE.set(d.w.x * d.t, d.w.y * d.t, d.w.z * d.t, 'XYZ')).multiply(d.q); TMPM.compose(d.p, TMPQ, TMPS.setScalar(d.s * Math.min(1, (d.life - d.t) / 3))); this.debMesh.setMatrixAt(nd++, TMPM); }
    this.debMesh.count = nd; this.debMesh.instanceMatrix.needsUpdate = true;
    // the field: satellites turning slowly, the beacon's blink
    if (this.sats) for (const sat of this.sats) { sat.rotation.x += sat.userData.spin.x * ft; sat.rotation.y += sat.userData.spin.y * ft; sat.rotation.z += sat.userData.spin.z * ft; }
    if (this.beacon) { const ph = (performance.now() / 1000) % 1.6; this.beacon.material.opacity = ph < 0.12 ? 1 : ph < 0.3 ? 0.25 : 0.05; }
    // (GC 0.99.8) the Talon's beams: a violet line, its white core, fading over the beam's time
    if (this.beams) for (let i = this.beams.length - 1; i >= 0; i--) { const bm = this.beams[i]; bm.t += ft; if (bm.t >= bm.life) { this.beams.splice(i, 1); continue; }
      const f = 1 - bm.t / bm.life, pts = [bm.a, bm.b]; this.ribbons.strip(pts, bm.w * K * 1.6, bm.w * K * 1.6, BEAM[0], BEAM[1], BEAM[2], 0.9 * f, 3, 1); this.ribbons.strip(pts, bm.w * K * 0.5, bm.w * K * 0.5, BEAM_CORE[0], BEAM_CORE[1], BEAM_CORE[2], f, 1.5, 1); }
    // (GC 0.99.8) the Molt's spore smoke: each cloud a cluster of soft murky puffs, spreading as it ages, fading in and out; a fresh
    // one lit a little from inside (the spores are alive)
    if (b.clouds && b.clouds.length) for (const c of b.clouds) {
      const k = c.age / SMOKE.life, a = Math.min(1, c.age / 1.2) * (k > 0.7 ? (1 - k) / 0.3 : 1), r = c.r * K, n = 7, cx = c.pos[0] * K, cy = c.pos[1] * K, cz = c.pos[2] * K;
      const col = k < 0.25 ? SPORE_NEW : SPORE, gl = this.gasLight;
      for (let i = 0; i < n; i++) { const h1 = Math.sin(c.id * 12.9898 + i * 78.233) * 43758.5453, h2 = Math.sin(c.id * 39.346 + i * 11.135) * 24634.6345, h3 = Math.sin(c.id * 73.156 + i * 52.235) * 17357.2341;
        const ox = (h1 - Math.floor(h1) - 0.5) * 1.1, oy = (h2 - Math.floor(h2) - 0.5) * 0.8, oz = (h3 - Math.floor(h3) - 0.5) * 1.1, sw = Math.sin(b.t * 0.15 + i) * 0.08;
        this.gas.add(cx + (ox + sw) * r, cy + oy * r, cz + (oz - sw) * r, col[0] * gl, col[1] * gl, col[2] * gl, r * (i === 0 ? 1.7 : 1.15), 3, a * (i === 0 ? 0.5 : 0.62)); }
      if (k < 0.3) this.glows.add(cx, cy, cz, SPORE_LIT[0], SPORE_LIT[1], SPORE_LIT[2], r * 0.5, 2, 0.07 * (1 - k / 0.3));
    }
    // sparks and gas
    this.sparks.step(ft); this.vapour.step(ft); this.sparks.draw(this.glows); this.vapour.draw(this.gas, this.gasLight);
    this.ribbons.end(); this.glows.end(); this.gas.end();
    this._syncAids();
  }
  // (GC 0.99.1) the sides' colours: yours your livery's glow, theirs the side's own (docs/vision/README.md, calls 1 and 6)
  setColours(own, foe) { SIDE_COL.a.set(own); SIDE_COL.b.set(foe); }
  _fac(side) { const s = this.b && this.b.ships.find((x) => x.side === side); return s ? s.faction : side === 'a' ? 'fed' : 'foundry'; }

  _syncAids() {
    const b = this.b, sel = b.ships.filter((s) => this.sel.has(s.id) && !s.dead), shown = !this.arriving;
    this.grid.visible = this.drops.visible = this.ranges.visible = this.ords.visible = shown;
    if (!shown) { for (const r of this.rings) r.visible = false; return; }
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
    let on = 0; const OP = this.ordPos, OC = this.ordCol;
    const seg = (a, z, c) => { if (on >= 160) return; OP.set([a[0] * K, a[1] * K, a[2] * K, z[0] * K, z[1] * K, z[2] * K], on * 6); OC.set([c[0], c[1], c[2], c[0], c[1], c[2]], on * 6); on++; };
    for (const s of sel) {
      if (s.side !== this.own) continue; const o = s.order; if (!o) continue;
      if (o.k === 'attack') { const T = b.get(o.target); if (T && !T.dead) seg(s.pos, T.pos, [1.0, 0.36, 0.2]); }
      else if (o.k === 'amove') { seg(s.pos, o.to, [1.0, 0.7, 0.25]); const E = s.engage != null ? b.get(s.engage) : null; if (E && !E.dead) seg(s.pos, E.pos, [1.0, 0.36, 0.2]); }
      else if (o.k === 'move') seg(s.pos, o.to, [0.37, 0.72, 0.69]);
    }
    // (December 2026; docs/BEST-PRACTICES.md 2.7: enemy intent shown before it acts) what each of theirs is going for: a dim line in
    // their colour from it to the ship of ours it has picked, brighter when that ship is one you have selected
    if (shown) for (const s of b.ships) {
      if (s.side === this.own || s.dead || s.gone || s.cls === 'platform') continue;
      const id = s.order && s.order.k === 'attack' ? s.order.target : s.tgt, T = id != null ? b.get(id) : null; if (!T || T.dead || T.gone || T.side !== this.own) continue;
      const k = this.sel.has(T.id) ? 0.8 : 0.35, c = SIDE_COL.b; seg(s.pos, T.pos, [c.r * k, c.g * k, c.b * k]);
    }
    this.ordGeo.setDrawRange(0, on * 2); this.ordGeo.attributes.position.needsUpdate = true; this.ordGeo.attributes.color.needsUpdate = true;
    // selection rings
    let ri = 0;
    for (const s of b.ships) { if (s.dead || !(this.sel.has(s.id) || this.hover === s.id)) continue;
      let r = this.rings[ri]; if (!r) { r = new THREE.Line(this.ringGeo, new THREE.LineBasicMaterial({ color: 0x9ff3ea, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); r.renderOrder = 5; this.scene.add(r); this.rings[ri] = r; }
      r.visible = true; r.position.set(s.pos[0] * K, s.pos[1] * K, s.pos[2] * K); r.quaternion.copy(this.camera.quaternion); r.scale.setScalar(SHIPS[s.key].L * K * 0.62);
      r.material.color.set(s.side === this.own ? (this.sel.has(s.id) ? 0x9ff3ea : 0x5fb8b0) : 0xff7a3d); ri++; }
    for (let i = ri; i < this.rings.length; i++) this.rings[i].visible = false;
  }
  // (GC 0.99.9) the first frame of a battle, with every ship's object made: what a wreck's pieces are drawn with (a hull material
  // seen from both sides) is compiled now, so the first ship to break up does not stall a frame for it (it cost 300 ms, measured
  // in a 45-ship battle); the material is kept, so its program is too
  _warm() {
    this._warmed = true; if (!this.renderer || !this.renderer.compile) return;
    if (!this._warmMat || this._warmK !== (this.q >= 2)) { this._warmK = this.q >= 2; this._warmMat = hullMaterial(this._warmK ? null : this.env); this._warmMat.side = THREE.DoubleSide; this._warmMat.userData.seam.value = 1; }
    const g = this.geos && [...this.geos.values()][0], m = new THREE.Mesh(g || new THREE.BoxGeometry(1, 1, 1), this._warmMat);
    m.position.copy(this.controls.target); this.world.add(m); if (this.q >= 3) this._liteHulls(true, m);
    try { this.renderer.compile(this.scene, this.camera); } catch { /* a renderer that cannot: the first break-up compiles it, as before */ }
    this.world.remove(m);
  }
  render() {
    const R = this.renderer, rt = this._camDt('_shkT'); let saved = null;
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - Math.min(0.1, rt) * 0.85);     // (a slow frame does not swallow the whole shake)
    if (this.trauma > 0.002) {     // (the shake: a nudge and a roll for this frame's picture only; the camera itself is put back after)
      const s = this.trauma * this.trauma, t = performance.now() / 1000, n = (a, c) => Math.sin(t * a + c) * 0.6 + Math.sin(t * a * 1.93 + c * 2.1) * 0.4, off = 0.011 * s * this.camera.position.distanceTo(this.controls.target);
      saved = [this.camera.position.clone(), this.camera.quaternion.clone()];
      this.camera.translateX(n(37, 0.3) * off); this.camera.translateY(n(41, 1.7) * off); this.camera.rotateZ(n(29, 4.1) * s * 0.05);
    }
    this.bgCam.quaternion.copy(this.camera.quaternion);
    R.clear(); R.render(this.bg, this.bgCam); R.clearDepth(); R.render(this.scene, this.camera);
    if (saved) { this.camera.position.copy(saved[0]); this.camera.quaternion.copy(saved[1]); }
    this.autoQuality();
  }
}
