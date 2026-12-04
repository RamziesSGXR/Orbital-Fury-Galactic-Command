// THE WAVE IN 3D (GC 0.97): what js/base/waves.js plays out, drawn on the base. The enemy are the ground fight's own models
// (the Molt, the Foundry, the Talon in three sizes), walking, battering, falling and lying where they fell for a while; the
// base's fire is tracers from the turrets' guns and the troopers' rifles, the enemy's back at them (the bugs bite: no tracer),
// sparks where a shot lands and a burst of dust where the wall gives way. The turrets' heads follow what they fire on.
// (GC 0.98) From above: the dropships (the ground fight's own craft) coming in high, landing and putting their troops out;
// shells arcing in from the artillery and bursting; Leapers in the air over the wall. The shields: a dome of light over the
// base round each Shield Generator, a ripple where something strikes it, fainter as its charge runs down, gone while it is down.
import * as THREE from '../vendor/three.js';
import { Crowd3D } from '../model3d.js';
import { pbr } from '../surface.js';
import { WAVE } from './waves.js';
import { wallTop } from './net.js';

const TAU = Math.PI * 2, SHOT = { b: '#ffd36a', t: '#ffe9a8', bots: '#ff4a3a', lizards: '#9dff5a', shell: { bots: '#ff8a3a', lizards: '#c8ff6a' } };
const PER = 1.8 / 0.575;     // metres to a unit of the base (a 1.8 m person stands 0.575 units)
const CRAFT_M = 4.6;         // a dropship's size, metres as the base's models are fitted (about 4 tiles long)

const DOME_V = `varying vec3 vW; varying vec3 vN; varying vec3 vL;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vL = normalize(position); gl_Position = projectionMatrix * viewMatrix * w; }`;
const DOME_F = `uniform vec3 uCol; uniform float uA; uniform float uT; uniform vec3 uHit; uniform float uHitT; uniform float uR; varying vec3 vW; varying vec3 vN; varying vec3 vL;
  void main() {
    vec3 V = normalize(cameraPosition - vW); float fr = pow(1.0 - abs(dot(V, normalize(vN))), 2.2);
    vec2 uv = vec2(atan(vL.z, vL.x) * uR * 0.9, asin(clamp(vL.y, -1.0, 1.0)) * uR * 0.9);     // (a grid of cells over the dome, about a tile each)
    uv.x += step(1.0, mod(floor(uv.y), 2.0)) * 0.5;
    vec2 c = abs(fract(uv) - 0.5) * 2.0; float g = smoothstep(0.86, 1.0, max(c.x, c.y));
    float foot = smoothstep(0.12, 0.0, vL.y);     // (brighter where it meets the ground)
    float d = distance(vW, uHit), rr = uHitT * 7.0, rip = exp(-pow((d - rr) * 1.4, 2.0)) * exp(-uHitT * 2.2) + exp(-d * 1.6) * exp(-uHitT * 6.0);
    float shimmer = 0.6 + 0.4 * sin(uT * 2.0 + vL.y * 9.0 + vL.x * 5.0);
    float a = (0.03 + fr * 0.42 + g * 0.10 * shimmer + foot * 0.25 + rip * 0.9) * uA;
    gl_FragColor = vec4(uCol * (1.0 + rip * 2.5), a);
  }`;

export class Wave3D {
  constructor(view) {
    this.v = view; this.foe = null; this.crowd = null; this.craft = null; this.dead = new Map(); this.lastW = null; this.linger = 0; this.domes = new Map();
    const cap = 400, geo = new THREE.BufferGeometry();
    this.tp = new THREE.BufferAttribute(new Float32Array(cap * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.tc = new THREE.BufferAttribute(new Float32Array(cap * 6), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.tp); geo.setAttribute('color', this.tc); geo.setDrawRange(0, 0); this.cap = cap;
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 4; this.lines.raycast = () => {}; view.world.add(this.lines);
    this.shooters = new Set(); this.col = new THREE.Color(); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.UP = new THREE.Vector3(0, 1, 0);
  }
  // the models for the faction coming: its three sizes, its specials and its dropship
  load(foe) {
    if (this.foe === foe) return; this.foe = foe; this.crowd?.dispose(); this.craft?.dispose();
    this.crowd = new Crowd3D(this.v.world, { cap: 24, mat: pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 })) });
    const m = WAVE.model[foe], K = { L: { file: m + '_L' }, M: { file: m + '_M' }, H: { file: m + '_H' } };
    for (const [k, by] of Object.entries(WAVE.special)) if (by[foe]) K[k] = { file: by[foe] };
    this.crowd.load(K);
    if (WAVE.craft[foe]) { this.craft = new Crowd3D(this.v.world, { cap: 4, mat: pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 })) }); this.craft.load({ ship: { file: WAVE.craft[foe] } }); } else this.craft = null;
  }
  update(dt, t) {
    const v = this.v, s = v.sim, w = s?.wave;
    if (w) { this.load(s.foe()); this.lastW = w; this.linger = 9; }
    else if (this.lastW && (this.linger -= dt) <= 0) { this.lastW = null; this.dead.clear(); }
    const W = w || this.lastW; this.shooters.clear();
    this.domesUpdate(dt, t, w);
    this.threat(dt, t);
    this.fxUpdate(dt, t);
    if (!W || !this.crowd) { if (this.crowd) this.crowd.clear(); if (this.craft) this.craft.clear(); this.lines.geometry.setDrawRange(0, 0); return; }
    // the enemy
    const C = this.crowd, M = this.M, Q = this.Q, P = this.P, S = this.S, far = v.zoom > 26;
    C.begin();
    for (const f of W.foes) {
      if (f.st === 'gone' || f.st === 'aboard') continue;
      const k = f.k; if (!C.ready(k)) continue;
      let fr = 'stand', y = 0;
      if (f.st === 'dead') { fr = C.has(k, 'dead') ? 'dead' : 'stand'; if (!this.dead.has(f.id)) { this.dead.set(f.id, t); this.die(f); } }
      else if (f.delay > 0) fr = 'stand';
      else if (f.st === 'leap') { fr = C.has(k, 'jump') ? 'jump' : 'w2'; y = (f.air || 0) * 1.5; }
      else if (f.st === 'atk' || f.st === 'wreck') fr = Math.floor(t * 3 + f.seed) % 2 ? 'atk' : 'stand';
      else { const ph = t * WAVE.kinds[k].sp * 7 + f.seed; fr = 'w' + (Math.floor(((ph % TAU) + TAU) % TAU / TAU * 8) % 8); y = Math.abs(Math.sin(ph)) * 0.01; }
      if (f.st === 'dead' && t - this.dead.get(f.id) > 12) continue;
      const sc = WAVE.kinds[k].m / PER / C.unit(k), hurt = f.st === 'dead' ? 0.55 : 1 - 0.35 * (1 - Math.max(0, f.hp) / f.max);
      P.set(v.wx(f.x), y, v.wx(f.z)); Q.setFromAxisAngle(this.UP, f.yaw); S.setScalar(sc);
      C.put(k, fr, M.compose(P, Q, S), this.col.setRGB(hurt, hurt, hurt), far);     // (darker as it is hurt; the fallen darkest)
    }
    C.end();
    // (GC 0.98) the dropships: hovering in and out, standing while their troops get out
    if (this.craft) {
      const F = this.craft; F.begin();
      if (w && F.ready('ship')) for (const d of w.drops) {
        if (d.ph === 'wait' || d.ph === 'gone') continue;
        const sc = CRAFT_M / PER / F.unit('ship'), bob = d.ph === 'in' || d.ph === 'out' ? Math.sin(t * 1.7 + d.id) * 0.08 : 0;
        P.set(v.wx(d.x), d.y + bob, v.wx(d.z)); Q.setFromAxisAngle(this.UP, d.yaw); S.setScalar(sc);
        F.put('ship', d.y > 0.4 && F.has('ship', 'hover') ? 'hover' : 'stand', M.compose(P, Q, S), null, far);
        if (d.ph === 'land' || d.ph === 'unload') for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, r = 1 + Math.random() * 1.5; v.sparks?.emit(v.wx(d.x + Math.cos(a) * r), 0.08, v.wx(d.z + Math.sin(a) * r), Math.cos(a) * 2, 0.4, Math.sin(a) * 2, 0.4); }     // (its downwash kicks up grit)
      }
      F.end();
    }
    // the fire: a short bright streak somewhere along each shot, new every frame
    if (!w) { this.lines.geometry.setDrawRange(0, 0); return; }
    const pa = this.tp.array, ca = this.tc.array; let n = 0;
    const line = (x1, y1, z1, x2, y2, z2, col, k = 2) => { if (n >= this.cap) return; const c = this.col.set(col); pa[n * 6] = v.wx(x1); pa[n * 6 + 1] = y1; pa[n * 6 + 2] = v.wx(z1); pa[n * 6 + 3] = v.wx(x2); pa[n * 6 + 4] = y2; pa[n * 6 + 5] = v.wx(z2); for (let q = 0; q < 2; q++) { ca[n * 6 + q * 3] = c.r * k; ca[n * 6 + q * 3 + 1] = c.g * k; ca[n * 6 + q * 3 + 2] = c.b * k; } n++; };
    const foeAt = new Map(w.foes.map(f => [f.id, f]));
    for (const sh of w.shots) {
      let sx, sy, sz, tx, ty, tz, col;
      if (sh.foe) { if (this.foe === 'bugs') continue; const f = foeAt.get(+sh.src.slice(1)); if (!f) continue; sx = f.x; sz = f.z; sy = WAVE.kinds[f.k].m / PER * 0.55; tx = sh.tx; tz = sh.tz; ty = 0.4; col = SHOT[this.foe]; }
      else {
        const f = foeAt.get(sh.f); if (!f) continue; tx = f.x; tz = f.z; ty = WAVE.kinds[f.k].m / PER * 0.45 + (f.air || 0) * 1.5;
        if (sh.src[0] === 'b') { const b = s.byId(+sh.src.slice(1)); if (!b) continue; sx = b.x + 0.5; sz = b.z + 0.5; sy = (s.mounted?.(b) ? wallTop(s, b.x, b.z) : 0) + 0.45; col = SHOT.b; this.turn(b, f);
          if (Math.random() < 0.55) { const L0 = Math.hypot(f.x - sx, f.z - sz) || 1; this.glow(sx + (f.x - sx) / L0 * 0.35, sy + 0.05, sz + (f.z - sz) / L0 * 0.35, 0.55 + Math.random() * 0.3, '#ffd88a', 0.06); } }     // (4 December 2026) a muzzle flash: the turret's weight
        else { const id = +sh.src.slice(1), a = v.life?.actors.get(id); if (!a) continue; sx = a.x; sz = a.z; sy = (a.up || 0) + 0.42; col = SHOT.t; this.shooters.add(id); }
        if (Math.random() < 0.08) this.spark(tx, ty, tz);
      }
      const L = Math.hypot(tx - sx, tz - sz); if (L < 0.2) continue;
      const a = Math.random() * 0.7, b2 = Math.min(1, a + Math.min(0.6, 2.4 / L));
      line(sx + (tx - sx) * a, sy + (ty - sy) * a, sz + (tz - sz) * a, sx + (tx - sx) * b2, sy + (ty - sy) * b2, sz + (tz - sz) * b2, col);
    }
    // (GC 0.98) shells in flight: a glowing streak along each arc
    const scol = SHOT.shell[this.foe] || '#ffaa55';
    for (const sh of w.shells) {
      const p = Math.min(1, (w.t - sh.t0) / sh.T), q = Math.max(0, p - 0.07), L = Math.hypot(sh.x1 - sh.x0, sh.z1 - sh.z0), H = 2.5 + L * 0.3;
      const at = u => [sh.x0 + (sh.x1 - sh.x0) * u, 0.6 + 4 * H * u * (1 - u), sh.z0 + (sh.z1 - sh.z0) * u], A = at(q), B = at(p);
      line(A[0], A[1], A[2], B[0], B[1], B[2], scol, 3);
    }
    this.tp.needsUpdate = this.tc.needsUpdate = true; this.lines.geometry.setDrawRange(0, n * 2);
    // (GC 0.98) what struck home: shells bursting on the ground or on a shield, a dropship striking one, a Leaper bounced
    for (const bm of w.booms.splice(0)) {
      const d = bm.sh ? this.domes.get(bm.sh) : null;
      if (d) {     // on the dome, above where it would have fallen
        const sh = w.shields.find(o => o.id === bm.sh); if (!sh) continue;
        const dd = Math.hypot(bm.x - sh.x, bm.z - sh.z), y = bm.k === 'drop' ? Math.min(WAVE.drop.alt, sh.r * 0.9) : Math.sqrt(Math.max(0, sh.r * sh.r - dd * dd));
        d.material.uniforms.uHit.value.set(v.wx(bm.x), d.position.y + y, v.wx(bm.z)); d.material.uniforms.uHitT.value = 0;
        this.burst(bm.x, d.position.y + y, bm.z, bm.k === 'drop' ? 40 : 18);
      } else if (bm.k === 'shell') { this.burst(bm.x, 0.2, bm.z, 30, true); this.blast(bm.x, bm.z, 1.4, '#ffb060', 0.12); }
      else if (bm.k === 'nuke') { this.burst(bm.x, 0.2, bm.z, 120, true); this.burst(bm.x, 1.5, bm.z, 80, true); this.blast(bm.x, bm.z, 6, '#fff1c8', 1); }     // (GC 0.98.2) the silo's warhead
    }
  }
  // (GC 0.98) a dome over each shield up; it fades as it is drained and blinks out while it is down
  domesUpdate(dt, t, w) {
    const v = this.v, seen = new Set();
    for (const sh of w?.shields || []) {
      seen.add(sh.id); let d = this.domes.get(sh.id);
      if (!d) {
        const geo = new THREE.SphereGeometry(sh.r, 64, 24, 0, TAU, 0, Math.PI / 2);
        const mat = new THREE.ShaderMaterial({ vertexShader: DOME_V, fragmentShader: DOME_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: { uCol: { value: new THREE.Color('#5fc8ff') }, uA: { value: 0 }, uT: { value: 0 }, uHit: { value: new THREE.Vector3(0, -99, 0) }, uHitT: { value: 9 }, uR: { value: sh.r } } });
        d = new THREE.Mesh(geo, mat); d.frustumCulled = false; d.renderOrder = 5; d.raycast = () => {}; d.userData.a = 0;
        d.position.set(v.wx(sh.x), v.sim.hAt ? v.sim.surfAt(sh.x, sh.z) : 0, v.wx(sh.z)); v.world.add(d); this.domes.set(sh.id, d);
      }
      const u = d.material.uniforms, want = sh.ch > 0 ? 0.35 + 0.65 * sh.ch / sh.max : 0;
      d.userData.a += (want - d.userData.a) * Math.min(1, dt * 6); u.uA.value = d.userData.a * (sh.ch > 0 && sh.ch < sh.max * 0.2 ? 0.6 + 0.4 * Math.sin(t * 30) : 1);
      u.uT.value = t; u.uHitT.value += dt; d.visible = d.userData.a > 0.01;
    }
    for (const [id, d] of this.domes) if (!seen.has(id)) { d.userData.a -= dt * 0.8; d.material.uniforms.uA.value = Math.max(0, d.userData.a); d.material.uniforms.uT.value = t; if (d.userData.a <= 0) { v.world.remove(d); d.geometry.dispose(); d.material.dispose(); this.domes.delete(id); } }
  }
  // (4 December 2026, a clear screen: "where the next wave comes from shown before it arrives") a marker on the ground on the
  // side the next wave will come from, out where it forms up: three red chevrons sliding in toward the base and a beam of
  // light a long way up, beating faster as it nears. Shown from the moment the side is known; gone when the wave comes.
  threatSpot() {
    const s = this.v.sim, r = s?.raid; if (!r || r.live || s.wave || !(r.clock || r.map || r.alarm)) return null;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const b of s.b) if (b.type !== 'slab') { x0 = Math.min(x0, b.x); z0 = Math.min(z0, b.z); x1 = Math.max(x1, b.x + b.w); z1 = Math.max(z1, b.z + b.d); }
    if (x0 > x1) { const [hx, hz] = s.heart(); x0 = hx - 2; x1 = hx + 2; z0 = hz - 2; z1 = hz + 2; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, back = WAVE.out * 0.75, d = r.dir;
    const x = d === 1 ? x1 + back : d === 3 ? x0 - back : cx, z = d === 0 ? z0 - back : d === 2 ? z1 + back : cz;
    return { x, z, ax: cx - x, az: cz - z, near: s.waveIn ? s.waveIn() : null };
  }
  threat(dt, t) {
    const v = this.v, sp = this.threatSpot(); this.threatAt = sp;
    if (!this.tg) {
      const g = this.tg = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: '#ff3b2e', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const sh = new THREE.Shape(); sh.moveTo(-1.6, 0); sh.lineTo(0, 1.3); sh.lineTo(1.6, 0); sh.lineTo(1.6, 0.65); sh.lineTo(0, 1.95); sh.lineTo(-1.6, 0.65); sh.closePath();
      const cg = new THREE.ShapeGeometry(sh); cg.rotateX(Math.PI / 2);
      g.userData.ch = [0, 1, 2].map(() => { const m = new THREE.Mesh(cg, red.clone()); m.renderOrder = 6; m.raycast = () => {}; g.add(m); return m; });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 20; beam.renderOrder = 6; beam.raycast = () => {}; g.add(beam); g.userData.beam = beam;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 40), red.clone()); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.raycast = () => {}; g.add(ring); g.userData.ring = ring;
      g.visible = false; v.world.add(g);
    }
    const g = this.tg; g.visible = !!sp; if (!sp) return;
    const y = v.sim.hAt ? v.sim.surfAt(sp.x, sp.z) : 0, near = sp.near == null ? 60 : sp.near, beat = near < 25 ? 3.2 : near < 60 ? 1.8 : 1;
    g.position.set(v.wx(sp.x), y, v.wx(sp.z)); g.rotation.y = Math.atan2(sp.ax, sp.az);
    const ph = (t * 0.6 * beat) % 1;
    g.userData.ch.forEach((m, i) => { const u = (ph + i / 3) % 1; m.position.set(0, 0.08, -2 + u * 7); m.material.opacity = Math.sin(u * Math.PI) * 0.85; });
    const pulse = 0.5 + 0.5 * Math.sin(t * TAU * beat * 0.5);
    g.userData.beam.material.opacity = 0.12 + 0.18 * pulse; g.userData.ring.material.opacity = 0.35 + 0.45 * pulse; g.userData.ring.scale.setScalar(1 + 0.15 * pulse);
  }
  // ---------------------------------------------------------------- (4 December 2026) IMPACT (docs/BEST-PRACTICES.md section 4;
  // FEEDBACK.md 3 December: "depth that needs to be added in the sense of effects"): every kill bursts, big ones with a
  // shockwave and a kick of the camera; turrets flash at the muzzle; shells and breaches blast; the wall throws grit where it
  // is battered; a building hurt in a wave smokes, and burns when it is badly hurt, until it is repaired. Glows are additive
  // sprites from a small pool (no lights: three.js pays per light); FLASHING in OPTIONS (reduceFlash) dims them
  glowTex() { if (this._gt) return this._gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (this._gt = new THREE.CanvasTexture(c)); }
  glow(x, y, z, size, col, life, grow = 1) {
    const P = this.glows ||= []; let g = P.find(q => !q.visible);
    if (!g) { if (P.length >= 64) return; g = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.renderOrder = 7; g.raycast = () => {}; this.v.world.add(g); P.push(g); }
    const dim = this.v.reduceFlash ? 0.45 : 1, v = this.v, h = v.sim?.hAt ? v.sim.surfAt(x, z) : 0;
    g.visible = true; g.position.set(v.wx(x), h + y, v.wx(z)); g.material.color.set(col); g.userData = { age: 0, life, size: size * (v.reduceFlash ? 0.7 : 1), grow, a: dim };
    g.scale.setScalar(g.userData.size); g.material.opacity = dim;
  }
  ring(x, z, r, col, life = 0.55) {
    const P = this.rings ||= []; let m = P.find(q => !q.visible);
    if (!m) { if (P.length >= 12) return; m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 7; m.raycast = () => {}; this.v.world.add(m); P.push(m); }
    const v = this.v; m.visible = true; m.position.set(v.wx(x), (v.sim?.hAt ? v.sim.surfAt(x, z) : 0) + 0.08, v.wx(z)); m.material.color.set(col); m.userData = { age: 0, life, r };
  }
  // a blast on the ground: a flash, a shockwave ring, grit, and a kick of the camera by its size (0 to 1)
  blast(x, z, size, col, kick = 0) { this.glow(x, 0.5, z, size * 2.2, col, 0.22, 1.6); this.ring(x, z, size * 2.4, col); this.burst(x, 0.3, z, Math.round(10 + size * 8), true); if (kick) this.v.kick?.(kick); }
  // a kill: each side dies its own way. The Molt burst in ichor, the Foundry's machines blow apart, the Talon flare violet
  die(f) {
    const v = this.v, m = WAVE.kinds[f.k].m, y = m / PER * 0.45, col = this.foe === 'bugs' ? '#cfff4a' : this.foe === 'bots' ? '#ffb04a' : '#c49aff';
    this.glow(f.x, y, f.z, 0.6 + m * 0.55, col, 0.18, 1.8);
    const n = Math.round(6 + m * 7); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 1 + Math.random() * 2.5 * m * 0.6; v.sparks?.emit(v.wx(f.x), y, v.wx(f.z), Math.cos(a) * sp, 1.2 + Math.random() * 2.5, Math.sin(a) * sp, 0.3 + Math.random() * 0.4); }
    if (this.foe === 'bots' || m >= 2) v.puff?.(new THREE.Vector3(v.wx(f.x), y + 0.2, v.wx(f.z)));
    if (m >= 2) { this.ring(f.x, f.z, m * 0.9, col, 0.45); v.kick?.(f.k === 'H' ? 0.28 : 0.09); }
  }
  fxUpdate(dt, t) {
    const v = this.v, s = v.sim;
    for (const g of this.glows || []) if (g.visible) { const u = g.userData; u.age += dt; const k = u.age / u.life; if (k >= 1) { g.visible = false; continue; } g.scale.setScalar(u.size * (1 + (u.grow - 1) * k)); g.material.opacity = u.a * (1 - k) * (1 - k); }
    for (const m of this.rings || []) if (m.visible) { const u = m.userData; u.age += dt; const k = u.age / u.life; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(0.3 + u.r * Math.sqrt(k)); m.material.opacity = 0.9 * (1 - k); }
    if (!s) return;
    // the wall, battered: grit off the tiles under attack
    const w = s.wave; if (w && Math.random() < dt * 6) { const at = w.foes.filter(f => f.st === 'atk' && f.at != null); const f = at[(Math.random() * at.length) | 0]; if (f) { const N = s.N, x = f.at % N + 0.5, z = Math.floor(f.at / N) + 0.5; this.spark(x, 0.6, z); if (Math.random() < 0.35) v.puff?.(new THREE.Vector3(v.wx(x), 0.5, v.wx(z))); } }
    // a building hurt in a wave smokes; badly hurt, it burns
    if ((this.dmgT = (this.dmgT || 0) - dt) > 0) return; this.dmgT = 0.12;
    for (const b of s.b) {
      if (!b.done || b.type === 'slab' || !(b.cond < 60) || !b.hit) continue;
      const g = v.bm.get(b.id), top = (g?.userData.top || 1) * 0.9, x = b.x + b.w / 2 + (Math.random() - 0.5) * b.w * 0.5, z = b.z + b.d / 2 + (Math.random() - 0.5) * b.d * 0.5;
      if (Math.random() < 0.7) v.puff?.(new THREE.Vector3(v.wx(x), (s.hAt ? s.surfAt(x, z) : 0) + top, v.wx(z)));
      if (b.cond < 35) { this.glow(x, top * 0.8, z, 0.7 + Math.random() * 0.5, Math.random() < 0.5 ? '#ff7a2a' : '#ffb347', 0.35, 1.3); for (let i = 0; i < 2; i++) v.sparks?.emit(v.wx(x), top, v.wx(z), (Math.random() - 0.5) * 0.6, 2 + Math.random() * 2, (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4); }
    }
  }
  // a turret's head follows what it fires on
  turn(b, f) {
    const g = this.v.bm.get(b.id), sp = g?.userData.model?.userData.spin; if (!sp) return;
    sp.rotation.y = Math.atan2(f.x - b.x - 0.5, f.z - b.z - 0.5) - b.rot * Math.PI / 2; sp.userData.held = 1.5;
  }
  spark(x, y, z) { const v = this.v; for (let i = 0; i < 4; i++) v.sparks?.emit(v.wx(x), y, v.wx(z), (Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.35 + Math.random() * 0.3); }
  burst(x, y, z, n, ground = false) { const v = this.v; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 1.5 + Math.random() * 3; v.sparks?.emit(v.wx(x), y, v.wx(z), Math.cos(a) * sp, (ground ? 2 : 0.5) + Math.random() * 3, Math.sin(a) * sp, 0.4 + Math.random() * 0.6); } }
  // the wall gives way: a burst of dust and grit
  breach(i) {
    const v = this.v, N = v.sim.N, x = i % N + 0.5, z = Math.floor(i / N) + 0.5;
    this.blast(x, z, 1.8, '#ffcf8a', 0.35); for (let k = 0; k < 4; k++) v.puff?.(new THREE.Vector3(v.wx(x + (Math.random() - 0.5)), 0.4 + Math.random() * 0.5, v.wx(z + (Math.random() - 0.5))));
    for (let k = 0; k < 40; k++) v.sparks?.emit(v.wx(x + (Math.random() - 0.5) * 0.8), 0.3 + Math.random() * 0.8, v.wx(z + (Math.random() - 0.5) * 0.8), (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.5 + Math.random() * 0.7);
  }
  dispose() { this.crowd?.dispose(); this.craft?.dispose(); this.v.world.remove(this.lines); this.lines.geometry.dispose(); for (const d of this.domes.values()) { this.v.world.remove(d); d.geometry.dispose(); d.material.dispose(); } this.domes.clear(); }
}
