// THE WAVE IN 3D (GC 0.97): what js/base/waves.js plays out, drawn on the base. The enemy are the ground fight's own models
// (the Molt, the Foundry, the Talon in three sizes), walking, battering, falling and lying where they fell for a while; the
// base's fire is tracers from the turrets' guns and the troopers' rifles, the enemy's back at them (the bugs bite: no tracer),
// sparks where a shot lands and a burst of dust where the wall gives way. The turrets' heads follow what they fire on.
import * as THREE from '../vendor/three.js';
import { Crowd3D } from '../model3d.js';
import { pbr } from '../surface.js';
import { WAVE } from './waves.js';
import { wallTop } from './net.js';

const TAU = Math.PI * 2, SHOT = { b: '#ffd36a', t: '#ffe9a8', bots: '#ff4a3a', lizards: '#9dff5a' };
const PER = 1.8 / 0.575;     // metres to a unit of the base (a 1.8 m person stands 0.575 units)

export class Wave3D {
  constructor(view) {
    this.v = view; this.foe = null; this.crowd = null; this.dead = new Map(); this.lastW = null; this.linger = 0;
    const cap = 320, geo = new THREE.BufferGeometry();
    this.tp = new THREE.BufferAttribute(new Float32Array(cap * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.tc = new THREE.BufferAttribute(new Float32Array(cap * 6), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.tp); geo.setAttribute('color', this.tc); geo.setDrawRange(0, 0); this.cap = cap;
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 4; this.lines.raycast = () => {}; view.world.add(this.lines);
    this.shooters = new Set(); this.col = new THREE.Color(); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.UP = new THREE.Vector3(0, 1, 0);
  }
  // the models for the faction coming
  load(foe) {
    if (this.foe === foe) return; this.foe = foe; this.crowd?.dispose();
    this.crowd = new Crowd3D(this.v.world, { cap: 24, mat: pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 })) });
    const m = WAVE.model[foe]; this.crowd.load({ L: { file: m + '_L' }, M: { file: m + '_M' }, H: { file: m + '_H' } });
  }
  update(dt, t) {
    const v = this.v, s = v.sim, w = s?.wave;
    if (w) { this.load(s.foe()); this.lastW = w; this.linger = 9; }
    else if (this.lastW && (this.linger -= dt) <= 0) { this.lastW = null; this.dead.clear(); }
    const W = w || this.lastW; this.shooters.clear();
    if (!W || !this.crowd) { if (this.crowd) this.crowd.clear(); this.lines.geometry.setDrawRange(0, 0); return; }
    // the enemy
    const C = this.crowd, M = this.M, Q = this.Q, P = this.P, S = this.S, far = v.zoom > 26;
    C.begin();
    for (const f of W.foes) {
      if (f.st === 'gone') continue;
      const k = f.k; if (!C.ready(k)) continue;
      let fr = 'stand', y = 0;
      if (f.st === 'dead') { fr = C.has(k, 'dead') ? 'dead' : 'stand'; if (!this.dead.has(f.id)) this.dead.set(f.id, t); }
      else if (f.delay > 0) fr = 'stand';
      else if (f.st === 'atk' || f.st === 'wreck') fr = Math.floor(t * 3 + f.seed) % 2 ? 'atk' : 'stand';
      else { const ph = t * WAVE.kinds[k].sp * 7 + f.seed; fr = 'w' + (Math.floor(((ph % TAU) + TAU) % TAU / TAU * 8) % 8); y = Math.abs(Math.sin(ph)) * 0.01; }
      if (f.st === 'dead' && t - this.dead.get(f.id) > 12) continue;
      const sc = WAVE.kinds[k].m / PER / C.unit(k), hurt = f.st === 'dead' ? 0.55 : 1 - 0.35 * (1 - Math.max(0, f.hp) / f.max);
      P.set(v.wx(f.x), y, v.wx(f.z)); Q.setFromAxisAngle(this.UP, f.yaw); S.setScalar(sc);
      C.put(k, fr, M.compose(P, Q, S), this.col.setRGB(hurt, hurt, hurt), far);     // (darker as it is hurt; the fallen darkest)
    }
    C.end();
    // the fire: a short bright streak somewhere along each shot, new every frame
    if (!w) { this.lines.geometry.setDrawRange(0, 0); return; }
    const pa = this.tp.array, ca = this.tc.array; let n = 0;
    const foeAt = new Map(w.foes.map(f => [f.id, f]));
    for (const sh of w.shots) {
      if (n >= this.cap) break;
      let sx, sy, sz, tx, ty, tz, col;
      if (sh.foe) { if (this.foe === 'bugs') continue; const f = foeAt.get(+sh.src.slice(1)); if (!f) continue; sx = f.x; sz = f.z; sy = WAVE.kinds[f.k].m / PER * 0.55; tx = sh.tx; tz = sh.tz; ty = 0.4; col = SHOT[this.foe]; }
      else {
        const f = foeAt.get(sh.f); if (!f) continue; tx = f.x; tz = f.z; ty = WAVE.kinds[f.k].m / PER * 0.45;
        if (sh.src[0] === 'b') { const b = s.byId(+sh.src.slice(1)); if (!b) continue; sx = b.x + 0.5; sz = b.z + 0.5; sy = (s.mounted?.(b) ? wallTop(s, b.x, b.z) : 0) + 0.45; col = SHOT.b; this.turn(b, f); }
        else { const id = +sh.src.slice(1), a = v.life?.actors.get(id); if (!a) continue; sx = a.x; sz = a.z; sy = (a.up || 0) + 0.42; col = SHOT.t; this.shooters.add(id); }
        if (Math.random() < 0.08) this.spark(tx, ty, tz);
      }
      const L = Math.hypot(tx - sx, tz - sz); if (L < 0.2) continue;
      const a = Math.random() * 0.7, b2 = Math.min(1, a + Math.min(0.6, 2.4 / L)), c = this.col.set(col);
      pa[n * 6] = v.wx(sx + (tx - sx) * a); pa[n * 6 + 1] = sy + (ty - sy) * a; pa[n * 6 + 2] = v.wx(sz + (tz - sz) * a);
      pa[n * 6 + 3] = v.wx(sx + (tx - sx) * b2); pa[n * 6 + 4] = sy + (ty - sy) * b2; pa[n * 6 + 5] = v.wx(sz + (tz - sz) * b2);
      for (let q = 0; q < 2; q++) { ca[n * 6 + q * 3] = c.r * 2; ca[n * 6 + q * 3 + 1] = c.g * 2; ca[n * 6 + q * 3 + 2] = c.b * 2; }
      n++;
    }
    this.tp.needsUpdate = this.tc.needsUpdate = true; this.lines.geometry.setDrawRange(0, n * 2);
  }
  // a turret's head follows what it fires on
  turn(b, f) {
    const g = this.v.bm.get(b.id), sp = g?.userData.model?.userData.spin; if (!sp) return;
    sp.rotation.y = Math.atan2(f.x - b.x - 0.5, f.z - b.z - 0.5) - b.rot * Math.PI / 2; sp.userData.held = 1.5;
  }
  spark(x, y, z) { const v = this.v; for (let i = 0; i < 4; i++) v.sparks?.emit(v.wx(x), y, v.wx(z), (Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.35 + Math.random() * 0.3); }
  // the wall gives way: a burst of dust and grit
  breach(i) {
    const v = this.v, N = v.sim.N, x = i % N + 0.5, z = Math.floor(i / N) + 0.5;
    for (let k = 0; k < 40; k++) v.sparks?.emit(v.wx(x + (Math.random() - 0.5) * 0.8), 0.3 + Math.random() * 0.8, v.wx(z + (Math.random() - 0.5) * 0.8), (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.5 + Math.random() * 0.7);
  }
  dispose() { this.crowd?.dispose(); this.v.world.remove(this.lines); this.lines.geometry.dispose(); }
}
