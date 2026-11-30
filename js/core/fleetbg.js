// (GC 0.99) THE FLEET IN ORBIT: the main menu's backdrop (Ramzies: the menu's new look, "the contractor's terminal", with
// "the real fleet in 3D" behind it). It replaces the war room (0.72), which went with the old campaign.
// Our fleet holds station high over a world: the carrier in front, the line behind it, the world's curve across the bottom
// of the screen with its sun to one side, a wing of fighters going by now and then. Every ship is the space battle's own
// class, read through js/fleet3d.js (docs/ASSETS.md: one model for one thing), in the player's livery. The camera drifts
// slowly round the carrier. Metres throughout; the sky (stars, sun, the world) is a scene of its own, drawn first by a
// camera that turns with this one but never moves, as in the space battle (js/space/view.js).
// start(canvas) once; play(true/false) as the menu shows and hides (nothing is drawn while it is hidden); restyle() after the
// livery changes. If the graphics card cannot be had, the canvas stays empty and the still picture behind it shows.
import * as THREE from '../vendor/three.js';
import { fleetGeo, fleetMaterial } from '../fleet3d.js';
import { modelJSON } from '../model3d.js';
import { surfScale } from '../surface.js';
import { paintWorld, WORLDS } from '../orbit/planets.js';
import { SHIPS } from '../space/config.js';
import { livery } from './livery.js';

// where the camera stands: dist (metres from the carrier), az (degrees round it: 0 is dead ahead, + to its port side),
// el (degrees above it), fov, shift (how far right of the middle of the screen the carrier sits, as a fraction of the
// width, clear of the menu on the left), sway (degrees it drifts either way), sun ([degrees round from the camera, degrees up]),
// horizon (degrees under the level the world's edge is, ahead), world (the world type below; none: one at random)
// (window.__fleetShot, set before the page loads, changes any of them: for test/fleetbg.py)
export const SHOT = { dist: 600, az: 30, el: 10, fov: 34, shift: 0.2, lift: 0.14, sway: 9, sun: [140, 22], horizon: 24, world: null, ...(globalThis.__fleetShot || {}) };
// the fleet: each ship by class, where it holds station from the carrier (metres: x to port, y up, z ahead), all bows ahead;
// placed so that from the camera at rest the line stands to the right of the menu, the nearest largest
const LINE = [
  ['fed_carrier', 0, 0, 0],
  ['fed_cruiser', -140, 30, -770],
  ['fed_destroyer', 40, -60, -440],
  ['fed_destroyer', -660, 50, -650],
  ['fed_frigate', -720, 120, -1560],
  ['fed_frigate', -210, -180, -2120],
  ['fed_corvette', -150, -90, 20],
  ['fed_corvette', -620, -20, -250],
];
const WING = 3;          // fighters in a wing
let R = null, scene, bg, cam, bgCam, sky, planet, clouds, ships = [], wing = [], engines = [], navs = [], on = false, raf = 0, clock = 0, since = 1, t0 = 0;
let cap = 1 / 30, quality = 1, slow = 0, env = null, pmrem = null, glowT = null, sunDir = new THREE.Vector3(), sig = '', wingAt = 6, run = null, ready = false;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DEG = Math.PI / 180;

export function start(canvas) {
  if (R) return true;
  try { R = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' }); } catch { R = null; return false; }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.autoClear = false;
  // a backdrop needs no more than 30 frames a second; with no graphics card (drawing in software) a few, and smaller
  try { const gl = R.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) { cap = 1 / 6; quality = 0.6; R.setPixelRatio(0.6); } } catch { /* unknown: as a card */ }
  scene = new THREE.Scene(); bg = new THREE.Scene(); bg.background = new THREE.Color('#020306');
  cam = new THREE.PerspectiveCamera(SHOT.fov, 16 / 9, 1, 40000); bgCam = new THREE.PerspectiveCamera(SHOT.fov, 16 / 9, 50, 900000);
  glowT = glowTex(); build(); resize(); addEventListener('resize', resize);
  return true;
}
function resize() {
  if (!R) return; const w = innerWidth, h = innerHeight; R.setSize(w, h, false); since = 1;
  for (const c of [cam, bgCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
}
export function play(yes) {
  if (!R || yes === on) return; on = yes;
  if (on) { clock = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
}
export const running = () => on;

// ---------------------------------------------------------------- the sky: stars, the sun, the world below
function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(0.18, mid); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function build() {
  // the sun: behind the line, up and to the right: the ships are lit along their tops and flanks with their bows in shadow,
  // and the world below is in day (its cities show where the night is)
  const az = (SHOT.az + SHOT.sun[0]) * DEG, el = SHOT.sun[1] * DEG; sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
  sky = new THREE.Group(); bg.add(sky);
  const N = 3600, RS = 200000, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, c = Math.sqrt(1 - u * u); sp[i * 3] = c * Math.cos(a) * RS; sp[i * 3 + 1] = u * RS; sp[i * 3 + 2] = c * Math.sin(a) * RS; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sky.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfeee6, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false })));
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,250,235,1)', 'rgba(255,190,110,0.5)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff4e0 }));
  sun.position.copy(sunDir).multiplyScalar(180000); sun.scale.setScalar(30000); sky.add(sun);
  const type = SHOT.world && WORLDS[SHOT.world] ? SHOT.world : ['highlands', 'jungle', 'ice', 'desert', 'mars'][Math.floor(Math.random() * 5)], W = WORLDS[type];
  const bgSun = new THREE.DirectionalLight(0xfff1dc, 2.1); bgSun.position.copy(sunDir); bg.add(bgSun, new THREE.AmbientLight(0x8fa4c0, 0.04));
  // the light on the ships: the sun, a little from the world below in its own colour, and an environment for the metal
  const key = new THREE.DirectionalLight(0xfff1dc, 3.2); key.position.copy(sunDir).multiplyScalar(1000); scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x22324a, new THREE.Color(W.atmo || '#3a3224').multiplyScalar(0.6), 0.45), new THREE.AmbientLight(0x9fb4c8, 0.05));
  pmrem = new THREE.PMREMGenerator(R);
  const es = new THREE.Scene(), eg = new THREE.SphereGeometry(10, 32, 16), cols = new Float32Array(eg.attributes.position.count * 3), wc = new THREE.Color(W.atmo || '#506070');
  for (let i = 0; i < eg.attributes.position.count; i++) { V.fromBufferAttribute(eg.attributes.position, i).normalize(); const sd = Math.max(0, V.dot(sunDir)), dn = Math.max(0, -V.y);
    cols[i * 3] = 0.01 + Math.pow(sd, 24) * 6 + dn * wc.r * 0.5; cols[i * 3 + 1] = 0.012 + Math.pow(sd, 24) * 5.6 + dn * wc.g * 0.5; cols[i * 3 + 2] = 0.02 + Math.pow(sd, 24) * 5 + dn * wc.b * 0.5; }
  eg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); es.add(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  env = pmrem.fromScene(es, 0.02).texture;
  scene.userData.world = type;
  // the world is painted and the ships read a moment later, clear of the menu's first frame; nothing is drawn until both are
  // there (the still picture shows till then), so nothing pops in
  setTimeout(() => { try { world(type); } catch { /* no world: the stars alone */ } fleet().catch(() => {}).then(() => { ready = true; }); }, 30);
}
// the world: its curve across the bottom of the view, ahead of the camera and below it (high orbit, as in the space battle)
function world(type) {
  const W = WORLDS[type], tex = paintWorld(type, Math.floor(Math.random() * 9999), 1024);
  const mapT = new THREE.CanvasTexture(tex.map); mapT.colorSpace = THREE.SRGBColorSpace; mapT.anisotropy = 4;
  const PR = 90000, look = (SHOT.az + 180) * DEG, drop = (50 + SHOT.horizon) * DEG, D = PR / Math.sin(50 * DEG);     // the world's disc 100 degrees across, its edge ahead SHOT.horizon degrees under the level
  planet = new THREE.Mesh(new THREE.SphereGeometry(PR, 160, 80), new THREE.MeshStandardMaterial({ map: mapT, roughness: 1, metalness: 0 }));
  planet.position.set(Math.sin(look) * Math.cos(drop) * D, -Math.sin(drop) * D, Math.cos(look) * Math.cos(drop) * D); planet.rotation.set(0.3, Math.random() * 6.28, 0.15);
  if (tex.clouds) { const ct = new THREE.CanvasTexture(tex.clouds); ct.colorSpace = THREE.SRGBColorSpace; clouds = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.004, 160, 80), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false, roughness: 1 })); planet.add(clouds); }
  if (W.atmo) planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.012, 128, 64), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(W.atmo) }, sun: { value: sunDir } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vNw; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vNw = normalize(mat3(modelMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform vec3 sun; varying vec3 vN; varying vec3 vV; varying vec3 vNw; void main() { float f = 1.0 - abs(dot(vN, vV)); float day = smoothstep(-0.25, 0.3, dot(vNw, sun)); gl_FragColor = vec4(c * 0.8 + 0.2, pow(f, 4.0) * 0.75 * (0.15 + 0.85 * day)); }' })));
  // the cities on its night side: the world is lived on (and contracted for)
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024);
    for (let k = 0; k < 110; k++) { const cx = Math.random() * 2048, cy = 180 + Math.random() * 664, n = 20 + Math.floor(Math.random() * 80), rad = 6 + Math.random() * 40;
      for (let j = 0; j < n; j++) { const a = Math.random() * 6.283, d = Math.pow(Math.random(), 1.6) * rad; x.fillStyle = `rgba(255,${190 + Math.floor(Math.random() * 50)},${110 + Math.floor(Math.random() * 70)},${0.4 + Math.random() * 0.6})`; x.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 1.6, 1.6); } }
    const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace;
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.0015, 160, 80), new THREE.ShaderMaterial({ uniforms: { map: { value: lt }, sun: { value: sunDir } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vNw; void main() { vUv = uv; vNw = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vNw; void main() { float night = smoothstep(0.05, -0.25, dot(vNw, sun)); gl_FragColor = vec4(texture2D(map, vUv).rgb * night * 1.4, 1.0); }' }))); }
  sky.add(planet);
}
// the player's livery on our hulls, as the space battle puts it on them (js/modes/space.js)
function remap() {
  let L = null; try { L = livery().colours; } catch { /* no livery yet */ }
  return { sp_fed_livery: (L && L.secondary) || '#7fe9e0', sp_fed_livery_accent: (L && L.accent) || '#e8eef0', sp_fed_glow: (L && L.glow) || '#7fe9e0' };
}

// ---------------------------------------------------------------- the fleet
// The ships are made in full before any is shown, then put in place of the last (a new livery: the old hulls stay until the
// new ones are there; a livery changed again meanwhile drops these)
async function fleet() {
  const map = remap(), my = JSON.stringify(map); sig = my;
  const parts = (await modelJSON('assets/models/sp_parts.json')) || {}, glowCol = new THREE.Color(map.sp_fed_glow), made = { ships: [], wing: [], engines: [], navs: [] };
  for (const [key, x, y, z] of LINE) {
    const g = await fleetGeo(key, undefined, map); if (!g) continue;
    const grp = new THREE.Group(), hull = new THREE.Mesh(g, fleetMaterial({ glow: 2.4, roughness: 0.5, metalness: 0.5, envMap: env }));
    grp.add(hull); grp.position.set(x, y, z); grp.userData = { key, home: new THREE.Vector3(x, y, z), ph: Math.random() * 6.28 }; made.ships.push(grp);
    lights(grp, key, parts, glowCol, made);
  }
  // the wing: three fighters going by now and then, low and fast past the carrier
  const fg = await fleetGeo('fed_fighter', undefined, map);
  if (fg) for (let i = 0; i < WING; i++) {
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(fg, fleetMaterial({ glow: 3, roughness: 0.45, metalness: 0.55, envMap: env })));
    const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: glowCol, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); e.position.z = -8; e.scale.setScalar(9); grp.add(e);
    grp.visible = false; made.wing.push(grp);
  }
  if (sig !== my) return;
  for (const o of [...ships, ...wing]) scene.remove(o);
  ({ ships, wing, engines, navs } = made); run = null; wingAt = Math.max(wingAt, 4);
  for (const o of [...ships, ...wing]) scene.add(o);
  surfScale(scene, 1);
}
// each ship's drive glowing at its stern, and its running lights: red to port, green to starboard, a white strobe on top
function lights(grp, key, parts, glowCol, made) {
  const D = SHIPS[key], at = parts[key] || [], box = new THREE.Box3().setFromObject(grp.children[0]);
  (D && D.parts || []).forEach((p, i) => {
    if (p.kind !== 'engine') return; const a = at[i]; if (!a) return;
    const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: glowCol, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    e.position.set(a[0], a[1], a[2] - D.L * 0.03); e.scale.setScalar(D.W * 1.1); e.userData.k = D.W * 1.1; grp.add(e); made.engines.push(e);
  });
  const nav = (col, x, y, z, strobe = false) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.position.set(x, y, z); s.scale.setScalar(strobe ? 9 : 6); s.userData = { strobe, ph: Math.random() * 3 }; grp.add(s); made.navs.push(s); };
  const mz = (box.min.z + box.max.z) / 2;
  nav(0xff3a2a, box.max.x, 0, mz); nav(0x2aff6a, box.min.x, 0, mz); nav(0xffffff, 0, box.max.y, box.min.z * 0.6, true);
}
export function restyle() { if (R && JSON.stringify(remap()) !== sig) fleet(); }

// ---------------------------------------------------------------- each frame
function frame() {
  raf = requestAnimationFrame(frame); if (!ready) return;
  const now = performance.now(); since += (now - clock) / 1000; clock = now; if (since < cap) return;
  const dt = Math.min(0.25, since), t = (t0 += dt); since = 0;
  // the camera drifts round the carrier, slowly, and a little up and down
  const az = (SHOT.az + Math.sin(t * 0.035) * SHOT.sway) * DEG, el = (SHOT.el + Math.sin(t * 0.05 + 1) * 2.5) * DEG, d = SHOT.dist * (1 + Math.sin(t * 0.027) * 0.05);
  cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, 20, -60);
  const w = innerWidth, h = innerHeight;
  for (const c of [cam, bgCam]) { c.fov = SHOT.fov; c.setViewOffset(w, h, -w * SHOT.shift, h * SHOT.lift, w, h); c.updateProjectionMatrix(); }
  bgCam.quaternion.copy(cam.quaternion);
  // the world turns below; its clouds a little faster
  if (planet) planet.rotation.y += dt * 0.004; if (clouds) clouds.rotation.y += dt * 0.0015;
  // each ship holds station, but not perfectly: a slow heave, roll and yaw of its own
  for (const s of ships) { const u = s.userData, p = u.ph; s.position.set(u.home.x + Math.sin(t * 0.07 + p) * 6, u.home.y + Math.sin(t * 0.11 + p) * 4, u.home.z + Math.sin(t * 0.05 + p * 2) * 8);
    s.rotation.set(Math.sin(t * 0.09 + p) * 0.012, Math.sin(t * 0.06 + p) * 0.02, Math.sin(t * 0.08 + p * 3) * 0.03); }
  for (const e of engines) e.scale.setScalar(e.userData.k * (0.92 + Math.sin(t * 13 + e.id) * 0.04 + Math.random() * 0.04));
  for (const n of navs) { const u = n.userData; n.material.opacity = u.strobe ? ((t + u.ph) % 1.6 < 0.08 ? 1 : 0) : 0.55 + 0.45 * Math.max(0, Math.sin((t + u.ph) * 2.2)); }
  // the wing: every so often, three fighters in a vee come in past the camera's shoulder, low on the right, and run on
  // across the carrier's bow into the distance (where they start and end is fixed as they set off: the camera's drift
  // does not drag them)
  if (wing.length) {
    if (!run && (wingAt -= dt) < 0) { const a = along(0.96, 1.1, 70), b = along(0.5, 0.2, 2600); run = { a, b, t: 0, side: V2.subVectors(b, a).normalize().cross(UP).normalize().clone() }; }
    if (run && (run.t += dt / 9) >= 1) { run = null; wingAt = 12 + Math.random() * 12; }
    const k = run ? 1 - Math.pow(1 - run.t, 1.5) : 0;
    wing.forEach((f, i) => {
      f.visible = !!run; if (!run) return;
      const back = i ? 14 : 0, out = [0, -24, 24][i % 3];     // a vee: the lead, its wingmen a little behind on either side
      f.position.lerpVectors(run.a, run.b, k).addScaledVector(run.side, out); V.subVectors(run.b, run.a).normalize(); f.position.addScaledVector(V, -back);
      f.lookAt(V.multiplyScalar(100).add(f.position));
    });
  }
  const ms = performance.now(); R.clear(); R.render(bg, bgCam); R.clearDepth(); R.render(scene, cam); watch(performance.now() - ms);
}
// a point r metres from the camera, seen at (sx, sy) on the screen (fractions of its width and height)
function along(sx, sy, r) { return new THREE.Vector3(sx * 2 - 1, 1 - sy * 2, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(r).add(cam.position); }
// a slow card: draw fewer pixels rather than slow the menu
function watch(ms) {
  slow = slow * 0.95 + ms * 0.05;
  if (slow > 22 && quality > 0.6) { quality = Math.max(0.6, quality - 0.2); R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * quality); slow = 0; }
}
export const _debug = () => ({ cam, bgCam, scene, bg, THREE, ships, wing, planet, R, world: scene && scene.userData.world });   // for test/fleetbg.py
