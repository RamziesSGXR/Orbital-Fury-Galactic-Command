// THE UNITS IN 3D (GC 0.20, stage three of the move to 3D). Everyone on the field stands up on the land as a small model:
// your squad and your infantry are the base game's own soldier (so they wear your colours), your vehicles its vehicles,
// and each enemy a simple figure of its own kind until the real models are made: the Molt low and many-legged, the
// Foundry upright and boxy, the Talon tailed, their riders on a mount, their heavies as beasts and machines.
//
// One instanced mesh for each kind: any number of them is one draw. A model is baked to a single shape with its colours
// in its corners, standing on the ground at the origin, facing +z, sized so its widest or tallest measure is two units.
import * as THREE from '../../vendor/three.js';
import { VIEW, TRUE } from './view.js';
import { staticGeo, modelFrames, modelJSON } from '../../model3d.js';
export { staticGeo, modelFrames };
import { pbr } from '../../surface.js';
import { makeMats, makePerson, poseKit, makeLRV, makeTank, makeDropship, makeCrate } from '../../base/models.js';

const TMP = new THREE.Color(), Q2 = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1), SIDE = new THREE.Vector3(1, 0, 0);
const CAP = 700;     // of one kind on screen at once
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();

// one shape, coloured at its corners, from a group of plain meshes; `tint` overrides every colour (a faction's own)
export function bake(group, tint = null, raw = false) {
  group.updateMatrixWorld(true); const pos = [], nor = [], col = [];
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.normal) return;
    if (o.material.map && !tint) return;     // (a crest on an arm: too small to see from up here)
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld), c = tint ? COL.set(tint).multiplyScalar(0.55 + 0.45 * ((pos.length * 7919) % 5) / 5) : o.material.color;
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // stand it on the ground at the origin and size it to a footprint radius of one
  out.computeBoundingBox(); const b = out.boundingBox, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, b.max.y - b.min.y) / 2 || 1;     // (its widest or its tallest, whichever is more)
  if (raw) return out;     // (a prop is built to its own measure already)
  out.translate(-cx, -b.min.y, -cz); out.scale(1 / r, 1 / r, 1 / r); return out;
}
const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
const part = (g, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, 0, rz); g.add(o); return o; };
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(0.5, 10, 7), CONE = new THREE.ConeGeometry(0.5, 1, 8);

// THE MOLT: a low body, a head, six legs out to the sides
function molt(size) {
  const g = new THREE.Group(), shell = mat('#b4652a'), dark = mat('#5a3214'), hot = mat('#ffb060');
  part(g, BALL, shell, 0, 0.42, -0.15, 1.1, 0.6, 1.5); part(g, BALL, dark, 0, 0.4, 0.75, 0.7, 0.5, 0.7); part(g, BALL, hot, 0, 0.5, -0.35, 0.5, 0.3, 0.7);
  for (const sd of [-1, 1]) for (const z of [-0.55, 0, 0.5]) part(g, BOX, dark, sd * 0.75, 0.3, z, 0.7, 0.09, 0.1, 0, sd * -0.5);
  if (size > 1) { for (const sd of [-1, 1]) part(g, CONE, dark, sd * 0.3, 0.45, 1.2, 0.18, 0.7, 0.18, Math.PI / 2); }     // jaws on the bigger ones
  if (size > 2) part(g, BALL, shell, 0, 0.75, -0.3, 1.3, 0.7, 1.4);     // a hump of armour on the heavy
  return g;
}
// THE FOUNDRY: the soldier's own frame in iron, or a tracked machine for the heavy
function foundry(size, mats) {
  if (size > 2) return makeTank(mats);
  const g = new THREE.Group(), iron = mat('#6a2a24'), dark = mat('#2a1512'), eye = mat('#ff5a3a');
  part(g, BOX, iron, 0, 1.25, 0, 0.75, 0.9, 0.45); part(g, BOX, dark, 0, 1.95, 0, 0.42, 0.4, 0.42); part(g, BOX, eye, 0, 1.98, 0.22, 0.3, 0.08, 0.04);
  for (const sd of [-1, 1]) { part(g, BOX, dark, sd * 0.2, 0.4, 0, 0.22, 0.8, 0.24); part(g, BOX, iron, sd * 0.5, 1.3, 0.1, 0.18, 0.7, 0.2); }
  part(g, BOX, dark, 0.5, 1.15, 0.5, 0.1, 0.1, 0.9);     // its gun, levelled
  if (size > 1) { part(g, BOX, iron, 0, 1.75, -0.1, 1.1, 0.25, 0.5); }     // the medium's shoulders
  return g;
}
// THE TALON: tailed and crested on foot; a rider on a raptor; a horned beast
function talon(size) {
  const g = new THREE.Group(), hide = mat('#8a52c8'), dark = mat('#3a2060'), lit = mat('#c8ff6a'), bone = mat('#efe6cf');
  if (size === 1) {
    part(g, BALL, hide, 0, 0.9, 0, 0.55, 1.0, 0.5); part(g, BALL, hide, 0, 1.5, 0.2, 0.36, 0.34, 0.55); part(g, CONE, dark, 0, 0.6, -0.6, 0.25, 1.1, 0.25, -Math.PI / 2 - 0.2);
    for (const sd of [-1, 1]) part(g, BOX, dark, sd * 0.16, 0.3, 0, 0.14, 0.6, 0.16);
    part(g, BOX, dark, 0.4, 1.2, 0.3, 0.05, 0.05, 2.0); part(g, CONE, lit, 0.4, 1.2, 1.35, 0.12, 0.3, 0.12, Math.PI / 2);     // the spear
  } else if (size === 2) {
    part(g, BALL, hide, 0, 0.95, 0, 0.6, 0.6, 1.6); part(g, BALL, hide, 0, 1.35, 1.0, 0.35, 0.35, 0.8); part(g, CONE, dark, 0, 0.95, -1.4, 0.3, 1.5, 0.3, -Math.PI / 2);
    for (const sd of [-1, 1]) part(g, BOX, dark, sd * 0.28, 0.4, 0.1, 0.16, 0.8, 0.2);
    part(g, BALL, dark, 0, 1.55, -0.1, 0.35, 0.6, 0.35); part(g, BALL, hide, 0, 1.95, 0, 0.26, 0.26, 0.3);     // the rider
    part(g, BOX, dark, 0.35, 1.9, 0.5, 0.05, 0.05, 2.4); part(g, CONE, lit, 0.35, 1.9, 1.85, 0.14, 0.35, 0.14, Math.PI / 2);
  } else {
    part(g, BALL, hide, 0, 1.1, -0.1, 1.2, 1.1, 1.9); part(g, BALL, hide, 0, 1.0, 1.15, 0.6, 0.55, 0.8); part(g, BALL, bone, 0, 1.35, 0.8, 1.3, 1.0, 0.25);     // body, head, frill
    for (const sd of [-1, 1]) { part(g, CONE, bone, sd * 0.25, 1.15, 1.75, 0.12, 0.7, 0.12, Math.PI / 2); for (const z of [-0.7, 0.55]) part(g, BOX, dark, sd * 0.45, 0.4, z, 0.3, 0.8, 0.3); }
    part(g, CONE, dark, 0, 0.9, -1.5, 0.35, 1.3, 0.35, -Math.PI / 2); part(g, BOX, dark, 0, 1.85, -0.2, 0.7, 0.4, 0.8); part(g, BALL, lit, 0, 1.9, 0.25, 0.25, 0.25, 0.25);     // tail, howdah, the living cannon
  }
  return g;
}
// a mech suit: two legs, a cab, two arms of guns
function mech(mats) {
  const g = new THREE.Group(), body = mats.olive || mat('#5a6248'), dark = mats.oliveDark || mat('#2c302c');
  for (const sd of [-1, 1]) { part(g, BOX, dark, sd * 0.3, 0.5, 0, 0.25, 1.0, 0.35); part(g, BOX, dark, sd * 0.75, 1.4, 0.25, 0.22, 0.3, 0.9); }
  part(g, BOX, body, 0, 1.4, 0, 0.9, 0.8, 0.7); part(g, BOX, mats.glass || dark, 0, 1.55, 0.36, 0.5, 0.3, 0.05);
  return g;
}

// a Striker: a nose, swept wings, twin tails, a hot exhaust; flying toward +z
function jet() {
  const g = new THREE.Group(), skin = mat('#c9d2d8'), dark = mat('#39444c'), glass = mat('#46586a'), hot = mat('#ffaa3c');
  part(g, BOX, skin, 0, 0, 0, 0.5, 0.32, 3.4); part(g, CONE, skin, 0, 0, 2.2, 0.5, 1.0, 0.32, Math.PI / 2); part(g, BOX, glass, 0, 0.2, 1.0, 0.3, 0.16, 0.8);
  for (const sd of [-1, 1]) { const w = part(g, BOX, skin, sd * 1.0, 0, -0.5, 1.8, 0.06, 1.1); w.rotation.y = sd * 0.5; const f = part(g, BOX, dark, sd * 0.3, 0.35, -1.5, 0.05, 0.6, 0.6); f.rotation.z = sd * -0.3; part(g, BOX, skin, sd * 0.55, 0, -1.6, 0.7, 0.05, 0.5); }
  part(g, BOX, hot, 0, 0, -1.75, 0.3, 0.2, 0.1); return g;
}

// A PERSON'S FRAMES (GC 0.27). The game's one figure (base/models.js makePerson), posed and baked once for each moment it can be
// seen in: standing with the rifle ready, aiming, and eight steps of a walk both ways. A unit shows the frame its moment calls
// for, so legs stride, knees bend and the rifle comes up to fire. A citizen has no rifle: they stand, and walk with arms swinging.
export const STEPS = 8;
const BLEND = {};     // (0.72) the blend between two frames of a cycle, handed to setMorphAt, one for each length of cycle
function personFrames(make, armed) {
  const out = {}; let fit = null;
  const shot = (name, pose) => {
    const g = make(); pose(g); const geo = bake(g, null, true);
    if (!fit) { geo.computeBoundingBox(); const b = geo.boundingBox; fit = { x: -(b.min.x + b.max.x) / 2, y: -b.min.y, z: 0, k: 2 / ((b.max.y - b.min.y) || 1) }; }     // every frame sized and stood the same way: two units tall, feet on the ground
    geo.translate(fit.x, fit.y, fit.z); geo.scale(fit.k, fit.k, fit.k); out[name] = geo;
  };
  const legs = (g, ph) => { const p = g.userData.parts; p.legL.rotation.x = Math.sin(ph) * 0.62; p.legR.rotation.x = -Math.sin(ph) * 0.62; };
  const arms = (g, ph) => { const p = g.userData.parts; p.armL.rotation.x = -Math.sin(ph) * 0.5; p.armR.rotation.x = Math.sin(ph) * 0.5; p.armL.userData.elbow.rotation.x = p.armR.userData.elbow.rotation.x = -0.35; };
  shot('stand', (g) => poseKit(g, armed ? 'ready' : 'stand'));
  if (armed) shot('aim', (g) => poseKit(g, 'aim'));
  for (let i = 0; i < STEPS; i++) { const ph = i / STEPS * Math.PI * 2;
    shot('w' + i, (g) => { legs(g, ph); if (!armed) arms(g, ph); poseKit(g, armed ? 'ready' : 'walk', ph, 'walk'); });
    if (armed) shot('a' + i, (g) => { legs(g, ph); poseKit(g, 'aim', ph, 'walk'); }); }
  return { frames: out };
}

// MODELS MADE IN BLENDER (GC 0.31). tools/blender builds a creature from joints and parts, poses it for each frame and writes
// assets/models/<name>.json: its triangles and their colours once, and the place of every vertex for each frame (stand, w0..w7, atk).
// Here that becomes one flat-shaded geometry for each frame, stood on the ground and sized like every other unit.
// Every kind the ground rules have: three sizes for each faction, a second kind of light or medium (the Leaper, the Rocketeer, the
// Bombardier), a special (the Shellback, the Foreman, the Herd Beast) and a boss (the Elder Husk, the Siege Walker, the Thunder Lizard).
const MODELS = {
  'bugs:L': 'molt_L', 'bugs:M': 'molt_M', 'bugs:H': 'molt_H', 'bugs:leap': 'molt_leaper', 'bugs:guard': 'molt_shellback', 'bugs:boss': 'molt_elder',
  'bugs:fly': 'molt_flier',     // (item 7, the Molt's strains: the fleet battle session builds it; until it is listed in index.json the light's shape flies)
  'bots:L': 'foundry_L', 'bots:M': 'foundry_M', 'bots:H': 'foundry_H', 'bots:rkt': 'foundry_rocketeer', 'bots:cmd': 'foundry_foreman', 'bots:boss': 'foundry_siege',
  'lizards:L': 'talon_L', 'lizards:M': 'talon_M', 'lizards:H': 'talon_H', 'lizards:mort': 'talon_bombardier', 'lizards:soak': 'talon_herd', 'lizards:boss': 'talon_thunder',
  van: 'vanguard', inf: 'soldier', civ0: 'citizen_a', civ1: 'citizen_b', civ2: 'citizen_c',
  // (GC 0.41) vehicles and aircraft, made in Blender (tools/blender/vehicles.py) and dressed in the fleet's colours as the people are
  dship: 'veh_dropship', lrv: 'veh_lrv', mech: 'veh_mech', shuttle: 'veh_shuttle', drone: 'veh_drone', uav: 'veh_uav',
  // (GC 0.50) the enemy's own craft (tools/blender/craft.py): the Foundry's dropship and the Talon's war barge, each under way (`stand`) and over its drop (`hover`)
  'edrop:ship': 'drop_foundry', 'edrop:warp': 'drop_talon',
  // (GC 0.99.1, Ramzies: one model for one thing) the Striker's runs are flown by the carrier's wings, the space battle's fighter and
  // bomber (tools/blender/space.py), in their own grey (the fleet's colours are not laid on them); veh_striker is retired
  jetF: 'sp_fed_fighter', jetB: 'sp_fed_bomber',
  // (the ground fight's guide; ASSETS.md "one design") the Talon mothership is one of their own ships, the space battle's carrier
  // (the Eyrie, direction C, "the crescent": twin hulls riding a crescent blade), hanging over the map or the defence gun at its true size
  mom: 'sp_talon_carrier',
};
const PEOPLE = new Set(['van', 'inf', 'civ0', 'civ1', 'civ2']), GROUND_POSES = /^(stand|down|aim|kneel|hit|fire|kfire|duck|peek|sit|throw\d|[warn]\d)$/;     // (GC 0.42: the people's files also hold the base's and the station's poses; GC 0.50: running, firing, down behind cover and looking about are shown on the ground too)
export class Units3D {
  constructor(scene, livery) {
    this.scene = scene; this.kinds = new Map(); this.used = new Map(); this.all = [];
    let mats = null; try { mats = makeMats(livery || { primary: '#2f8f9c', secondary: '#f2efe4', logo: { shape: 'shield', bg: '#2f8f9c', sym: 'star', fg: '#f2efe4' } }); } catch (err) { console.warn('livery for the 3D troops unavailable', err); }
    this.mats = mats || {};
    const vanMats = mats ? { ...mats, prim: new THREE.MeshLambertMaterial({ color: 0xffffff }) } : null;     // (a Vanguard's trim is left white in the model: each one's team colour is laid on it)
    const person = (k) => (mats ? makePerson(mats, k) : (() => { const g = new THREE.Group(); part(g, BOX, mat('#8fb0cc'), 0, 0.9, 0, 0.5, 1.2, 0.3); part(g, BALL, mat('#2c5a94'), 0, 1.7, 0, 0.4, 0.4, 0.4); return g; })());
    // how tall each stands for a footprint radius of one is whatever its model is; `k` scales the footprint asked for
    this.def = {
      dship: () => bake(mats ? makeDropship(mats) : jet()), jetF: () => bake(jet()), jetB: () => bake(jet()), crate: () => bake(mats ? makeCrate(mats) : (() => { const g = new THREE.Group(); part(g, BOX, mat('#ffd678'), 0, 0.5, 0, 1, 1, 1); return g; })()),
      van: () => (mats ? personFrames(() => makePerson(vanMats, 'vg'), true) : bake(person('troop'))), inf: () => (mats ? personFrames(() => makePerson(mats, 'troop'), true) : bake(person('troop'))),
      civ0: () => (mats ? personFrames(() => makePerson(mats, 'civ0'), false) : bake(person('troop'))), civ1: () => (mats ? personFrames(() => makePerson(mats, 'civ1'), false) : bake(person('troop'))), civ2: () => (mats ? personFrames(() => makePerson(mats, 'civ2'), false) : bake(person('troop'))), lrv: () => bake(mats ? makeLRV(mats) : mech({})), mech: () => bake(mech(this.mats)),
      'bugs:L': () => bake(molt(1)), 'bugs:M': () => bake(molt(2)), 'bugs:H': () => bake(molt(3)),
      'bots:L': () => bake(foundry(1, mats)), 'bots:M': () => bake(foundry(2, mats)), 'bots:H': () => (mats ? bake(foundry(3, mats), '#7a3028') : bake(foundry(2, mats))),
      'lizards:L': () => bake(talon(1)), 'lizards:M': () => bake(talon(2)), 'lizards:H': () => bake(talon(3)),
    };
    // (GC 0.93) a Standard material, so the real sky's light (js/sky.js) reaches them: each triangle as rough and metallic as what it is made of (js/surface.js pbr)
    this.mat = pbr(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0 }));
    this.hot = new THREE.Color(0, 0, 0);
    // the Blender models come in a moment after the fight opens; until one has, its kind is drawn as the simple shape above
    this.loaded = {};
    if (typeof fetch === 'function') modelJSON('assets/models/index.json').then((ix) => {     // (the list says which are made, so nothing missing is asked for)
      for (const [k, file] of Object.entries(MODELS)) if (ix && ix.models && ix.models.includes(file))
        modelJSON(`assets/models/${file}.json`).then((d) => { if (!d || !d.frames) return; if (file.startsWith('sp_') && d.size) TRUE.air[k] = Math.max(...d.size) / 2;     /* (GC 0.99.1) the fleet's craft are made in metres: their true size is their own */ const made = modelFrames(d, this.dress(k), PEOPLE.has(k) ? GROUND_POSES : null); this.def[k] = () => made; this._drop(k); this.loaded[k] = d.nt; VIEW.m3.add(file); }).catch(() => {});
    }).catch(() => {});
  }
  // The fleet's own colours for the parts of a character model that are named for them (the enemy wears its own).
  dress(k) {
    const m = this.mats; if (!m || !m.uniform || k.includes(':')) return null;
    const dark = (c, f) => c.clone().multiplyScalar(f);
    const o = { uniform: m.uniform.color, uniform_dark: dark(m.uniform.color, 0.78), kit: dark(m.uniform.color, 0.62), helmet: m.helmet.color, armband: m.armband.color };
    if (k === 'van') o.trim = new THREE.Color(1, 1, 1);     // (left white: each Vanguard's team colour is laid on it)
    else o.trim = m.prim.color;
    return o;
  }
  // (the Talon mothership) its own material, so it can fade back while the fight under it is to be seen (alpha on its entry)
  _momMat() { return this.momMat || (this.momMat = pbr(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0 }))); }
  // a kind's meshes taken off the scene, so it is built again from what it is made of now
  _drop(k) {
    const m = this.kinds.get(k); if (m === undefined) return; this.kinds.delete(k); if (!m) return;
    for (const im of m.frames ? [...Object.values(m.frames), ...(m.lod ? Object.values(m.lod.frames) : [])] : [m]) { this.scene.remove(im); const i = this.all.indexOf(im); if (i >= 0) this.all.splice(i, 1); im.dispose(); }
  }
  _kind(k) {
    let m = this.kinds.get(k); if (m !== undefined) return m;
    const make = this.def[k]; if (!make) { this.kinds.set(k, null); return null; }
    const inst = (geo, cap) => { const im = new THREE.InstancedMesh(geo, k === 'mom' ? this._momMat() : this.mat, cap); if (geo.userData.cycle) { const z = { morphTargetInfluences: new Array(geo.userData.cycle).fill(0) }; z.morphTargetInfluences[0] = 1; for (let i = 0; i < cap; i++) im.setMorphAt(i, z); } im.count = 0;     /* (0.72: a cycle's table of blends is made the size of the whole mesh, before it is cut to what is drawn) */ im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(im); this.all.push(im); return im; };
    const made = make();
    if (made.frames) { m = { frames: {} }; for (const f in made.frames) m.frames[f] = inst(made.frames[f], k.includes(':') ? 320 : 160); if (made.lod) { m.lod = { frames: {} }; for (const f in made.lod.frames) m.lod.frames[f] = inst(made.lod.frames[f], 600); } }     // (one mesh for each frame of a person)
    else m = inst(made, CAP);
    this.kinds.set(k, m); return m;
  }
  // list: [{ k (kind), x, y (the map's), r (footprint, metres), face (radians on the map), tint (a colour or null), dim (0 to 1), walk (the step's phase in radians while it moves, else null),
  //          pose (a frame asked for by name: shown if the model has it, else the frame walk and aim would give) }]; ground(x, y): metres up
  // hot: through an infrared sight a body is warm and shows bright whatever it wears
  frame(list, ground, hot = false) {
    this.mat.emissive.setScalar(hot ? 0.62 : 0); if (this.momMat) this.momMat.emissive.setScalar(hot ? 0.62 : 0);
    this.used.clear(); let momA = 1;
    for (const u of list) {
      if (u.k === 'mom' && u.alpha != null) momA = Math.min(momA, u.alpha);
      const K = this._kind(u.k) || (u.alt ? this._kind(u.alt) : null); if (!K) continue; let m = K, posed = false, mph = -1;
      if (K.frames) {
        const F = u.lod && K.lod ? K.lod.frames : K.frames, st = u.walk != null ? Math.floor((((u.walk % 6.2832) + 6.2832) % 6.2832) / 6.2832 * STEPS) % STEPS : -1;
        posed = !!(u.pose && F[u.pose]);
        m = (u.pose && F[u.pose]) || (u.jump && F.jump) || (u.atk && F.atk) || (u.aim && (st < 0 ? F.aim : F['a' + st])) || (st < 0 ? F.stand : F['w' + st] || F['w' + (st & 6)]) || F.stand;
        // (0.72) on the move: the cycle, shown between the two frames the step is between
        if (u.walk != null) { const p = u.pose ? (posed && (/^([war])\d$/.exec(u.pose) || [])[1]) : !(u.jump && F.jump) && !(u.atk && F.atk) ? (u.aim ? 'a' : 'w') : null, c = p && F['~' + p]; if (c) { m = c; mph = (((u.walk % 6.2832) + 6.2832) % 6.2832) / 6.2832; } }
      }
      const n = this.used.get(m) || 0; if (n >= m.instanceMatrix.count) continue;
      Q.setFromAxisAngle(UP, Math.PI / 2 - (u.face || 0)); P.set(u.x, ground(u.x, u.y) + (u.up || 0), u.y); S.setScalar(u.r);
      if (u.pitch) Q.multiply(Q2.setFromAxisAngle(SIDE, u.pitch)); if (u.roll) Q.multiply(Q2.setFromAxisAngle(FWD, u.roll));     // (GC 0.50) a craft nosing over and rolling as it falls
      if (posed) P.y -= (u.sink || 0) * 0.3 * u.r;     // (it lies as its own model has it lie: only the sinking away is left to do)
      else if (u.tumble != null) { Q.multiply(Q2.setFromAxisAngle(SIDE, -u.tumble)); P.y += Math.abs(Math.sin(u.tumble)) * 0.16 * u.r - (u.sink || 0) * 0.6 * u.r; }     // (GC 0.29) a body: turned over backwards about its feet, lying on the ground, sinking away as it fades
      else if (u.walk != null && K.frames) P.y += Math.abs(Math.sin(u.walk)) * 0.04 * u.r;     // (a person's legs do the walking: only the rise of each step)
      else if (u.walk != null) { const s = Math.sin(u.walk); P.y += Math.abs(s) * 0.1 * u.r; Q.multiply(Q2.setFromAxisAngle(FWD, s * 0.11)); }     // (GC 0.26) on the move: a step's rise and a sway from foot to foot, until the models are given legs that walk
      if (mph >= 0) { const N = m.geometry.userData.cycle, q = mph * N, i = Math.floor(q) % N, f = q - Math.floor(q), I = BLEND[N] || (BLEND[N] = { morphTargetInfluences: new Array(N).fill(0) }); I.morphTargetInfluences.fill(0); I.morphTargetInfluences[i] = 1 - f; I.morphTargetInfluences[(i + 1) % N] += f; m.setMorphAt(n, I); }
      m.setMatrixAt(n, M4.compose(P, Q, S)); COL.set(u.tint || '#ffffff'); if (u.dim != null && u.dim < 1) COL.multiplyScalar(u.dim); if (u.flash) COL.multiplyScalar(2.6); m.setColorAt(n, COL);     // (flash: just hit, far brighter than it could be lit)
      this.used.set(m, n + 1);
    }
    if (this.momMat) { const see = momA < 0.99; if (this.momMat.transparent !== see) { this.momMat.transparent = see; this.momMat.depthWrite = !see; this.momMat.needsUpdate = true; } this.momMat.opacity = momA; }
    let total = 0;
    for (const m of this.all) { m.count = this.used.get(m) || 0; total += m.count; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (m.morphTexture) m.morphTexture.needsUpdate = true; } }
    this.n = total;
  }
}

// WHAT COMES DOWN, IN 3D (GC 0.22): the things that fall into the fight, drawn in the air they fall through.
//   drops    whatever is landing (the squad, infantry, supplies) under a parachute, sinking to its mark
//   tracers  the ship's own shells, from the gun slung under the gunship down to where they will hit
//   strobes  the infrared strobe each of yours wears: a point of light that blinks, the way friends are told from foes
// a canvas colour ('#rrggbb', '#rgb', 'rgb(...)', 'rgba(...)') as [r, g, b, a], each 0 to 1; kept, since the same few come every frame
const RING_C = new Map();
function ringCol(s) {
  let c = RING_C.get(s); if (c !== undefined) return c;
  const m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); c = p.length >= 3 ? [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1] : null; }
  else if (/^#[0-9a-f]{6}$/i.test(s)) c = [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255, 1];
  else if (/^#[0-9a-f]{3}$/i.test(s)) c = [parseInt(s[1] + s[1], 16) / 255, parseInt(s[2] + s[2], 16) / 255, parseInt(s[3] + s[3], 16) / 255, 1];
  else c = null;
  if (RING_C.size > 4000) RING_C.clear(); RING_C.set(s, c); return c;
}
// (GC 0.99.13, Ramzies: "Ground fight still has lots of 2d effects like smoke with the bots that look odd") SMOKE AND FIRE THAT
// STAND IN THE WORLD. A puff was a soft grey disc turned to the eye, unlit, the same disc every time: from above it read as a
// sticker. Now each is a ball of smoke: shaded by the sun as a ball is (lit on its sunny side, dark under), ragged at its edge (a
// cloud picture, four of them, each puff turned its own way), darkened by the night and the unseen as the ground is (the same
// mask), and thinning as it climbs. Flames, where something burns, are tongues of light that flicker, drawn with depth.
function cloudAtlas() {     // four clouds in a 2 x 2 picture: soft noise, thick in the middle, ragged at the edge
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N * 2; const c2 = cv.getContext('2d'), img = c2.createImageData(N * 2, N * 2), D = img.data;
  let sd = 1337; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let v = 0; v < 4; v++) {
    const G = 9, g = []; for (let i = 0; i < G * G; i++) g.push(rnd());
    const vn = (x, y) => { const xi = Math.floor(x) % G, yi = Math.floor(y) % G, xf = x - Math.floor(x), yf = y - Math.floor(y), s = (t) => t * t * (3 - 2 * t), a = g[yi * G + xi], b = g[yi * G + (xi + 1) % G], c = g[((yi + 1) % G) * G + xi], d = g[((yi + 1) % G) * G + (xi + 1) % G]; return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf); };
    const ox = (v % 2) * N, oy = (v >> 1) * N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N * 2 - 1, w = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, w);
      let n = 0, amp = 0.5, f = 2.2; for (let o = 0; o < 4; o++) { n += vn((u + 1) * f + v * 3.1, (w + 1) * f + v * 1.7) * amp; amp *= 0.5; f *= 2; }
      const a = Math.max(0, Math.min(1, (1 - r * r) * 1.35 - (1 - n) * 0.75 + 0.05));
      const k = ((oy + y) * N * 2 + ox + x) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = Math.round(a * 255);
    }
  }
  c2.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(cv); t.needsUpdate = true; return t;
}
function flameTex() {     // a tongue of fire: round and white-hot low down, gold, then orange-red licking up into a soft tip
  const W = 64, H = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c2 = cv.getContext('2d'), img = c2.createImageData(W, H), D = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W * 2 - 1, h = 1 - (y + 0.5) / H, wid = 0.95 * Math.pow(Math.max(0, 1 - h), 0.55) * (h < 0.25 ? Math.sqrt(h / 0.25) : 1), e = Math.abs(u) / Math.max(0.04, wid);
    const a = Math.max(0, 1 - e * e) * Math.min(1, (1 - h) * 2.2), core = Math.max(0, 1 - Math.hypot(u * 1.6, (h - 0.25) * 2.4));
    const k = (y * W + x) * 4; D[k] = 255; D[k + 1] = Math.round(255 * Math.min(1, 0.32 + 0.45 * (1 - h) + 0.5 * core)); D[k + 2] = Math.round(255 * Math.min(1, 0.06 + 0.8 * core * core)); D[k + 3] = Math.round(Math.min(1, a) * 255);
  }
  c2.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(cv); t.needsUpdate = true; return t;
}
export class Fx3D {
  constructor(scene, light = null) {     // light: the 3D ground's (ground3d.js), for the night's mask on the smoke
    const lit = (c) => new THREE.MeshLambertMaterial({ color: c }), glow = (c) => new THREE.MeshBasicMaterial({ color: c });
    const inst = (geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.count = 0; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
    const dome = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);     // a canopy: the top half of a ball
    this.canopy = inst(dome, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 64);
    this.load = inst(new THREE.BoxGeometry(1, 1, 1), lit('#4a4f44'), 64);
    this.cord = inst(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), lit('#1a1c18'), 256);
    this.shell = inst(new THREE.BoxGeometry(1, 1, 1), glow('#ffffff'), 256);     // (GC 0.80) each its own colour: an orbital shell, or a round of the ship gun
    this.strobe = inst(new THREE.SphereGeometry(1, 8, 6), glow('#ffffff'), 256);
    // a blast: a ball of fire that swells and climbs, white at first, then orange, then gone (it adds its light to the picture, so as it darkens it fades)
    // the troops' own fire: a streak of light from tail to head at gun height; a glowing ball for what is lobbed or spat; a shield as a dome of light
    const add = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    // (0.72, Ramzies: "bullet lines are thick and look 2d") a streak is bright at its head and fades to nothing along its tail, and
    // narrows to it: a tracer, not a stick of one colour from end to end
    const boltGeo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 4); { const P2 = boltGeo.attributes.position, cl = new Float32Array(P2.count * 3); for (let i = 0; i < P2.count; i++) { const u = P2.getZ(i) + 0.5, k = u * u; cl[i * 3] = cl[i * 3 + 1] = cl[i * 3 + 2] = 0.04 + 0.96 * k; P2.setX(i, P2.getX(i) * (0.35 + 0.65 * u)); P2.setY(i, P2.getY(i) * (0.35 + 0.65 * u)); } boltGeo.setAttribute('color', new THREE.BufferAttribute(cl, 3)); }
    const boltMat = add(); boltMat.vertexColors = true;
    this.bolt = inst(boltGeo, boltMat, 600); this.orb = inst(new THREE.IcosahedronGeometry(1, 1), add(), 160);
    this.dome = inst(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide }), 48);
    // (0.72) a shield is light at its rim and all but clear across its face (it was a flat white disc that hid the camp under it:
    // both its sides added up, as bright in the middle as at the edge)
    this.dome.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRim;').replace('#include <project_vertex>', '#include <project_vertex>\n  { vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vec3 vd = normalize(-mvPosition.xyz); vRim = 1.0 - abs(dot(n, vd)); }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim;').replace('#include <opaque_fragment>', '  outgoingLight *= 0.18 + 1.6 * pow(vRim, 2.5);\n#include <opaque_fragment>');
    };
    this.dome.material.customProgramCacheKey = () => 'gcrim';
    this.bolt.renderOrder = this.orb.renderOrder = 4; this.dome.renderOrder = 6;
    // smoke (GC 0.99.13): balls of smoke, lit (above); one mesh, each puff its own thinness, turn and cloud (aFx)
    { const quad = new THREE.PlaneGeometry(2, 2), N = 420; this.fxA = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.fxA.setUsage(THREE.DynamicDrawUsage); quad.setAttribute('aFx', this.fxA);
      const U = this.smokeU = { tCloud: { value: cloudAtlas() }, uSunV: { value: new THREE.Vector3(0.3, 0.6, 0.7) }, uSunK: { value: 0.8 }, uAmb: { value: 0.45 },
        tDark: light ? light.uDark : { value: null }, uDkOn: light ? light.uDkOn : { value: 0 }, uDkO: light ? light.uDkO : { value: new THREE.Vector3() } };
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFx; varying vec3 vFx; varying vec2 vQ; varying vec2 vDk; uniform vec3 uDkO;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = aFx; vQ = position.xy; { vec4 wc = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vDk = vec2((wc.x - uDkO.x) * uDkO.z, 1.0 - (wc.z - uDkO.y) * uDkO.z); }');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFx; varying vec2 vQ; varying vec2 vDk; uniform sampler2D tCloud; uniform vec3 uSunV; uniform float uSunK; uniform float uAmb; uniform sampler2D tDark; uniform float uDkOn;')
          .replace('#include <color_fragment>', `#include <color_fragment>
  { float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
    float cr = cos(vFx.y), sr = sin(vFx.y); vec2 rq = vec2(cr * vQ.x - sr * vQ.y, sr * vQ.x + cr * vQ.y);
    vec2 tuv = (rq * 0.5 + 0.5) * 0.5 + vec2(mod(vFx.z, 2.0), floor(vFx.z / 2.0)) * 0.5;
    float a = texture2D(tCloud, tuv).a;
    vec3 n = vec3(vQ, sqrt(max(0.0, 1.0 - r2)));
    float sl = dot(n, uSunV) * 0.5 + 0.5, L = uAmb + uSunK * sl;
    float dk = uDkOn > 0.0 ? texture2D(tDark, vDk).a * uDkOn : 0.0;
    diffuseColor.rgb = (diffuseColor.rgb * L * 1.35 + vec3(0.30, 0.30, 0.31) * uSunK * sl * sl) * (1.0 - 0.85 * dk);     // (lit tops: the sun on smoke is pale)
    diffuseColor.a *= a * vFx.x; }`);
      };
      m.customProgramCacheKey = () => 'gcpuff';
      this.puff = inst(quad, m, N); this.puff.renderOrder = 3; }
    // fire clouds (GC 0.99.13): an explosion's fire as soft glowing clouds (the smoke's clouds, added to the light), not hard balls
    { const quad = new THREE.PlaneGeometry(2, 2), N = 260; this.fbA = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.fbA.setUsage(THREE.DynamicDrawUsage); quad.setAttribute('aFx', this.fbA);
      const tC = this.smokeU.tCloud, m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.tCloud = tC;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFx; varying vec3 vFx; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = aFx; vQ = position.xy;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFx; varying vec2 vQ; uniform sampler2D tCloud;')
          .replace('#include <color_fragment>', `#include <color_fragment>
  { float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
    float cr = cos(vFx.y), sr = sin(vFx.y); vec2 rq = vec2(cr * vQ.x - sr * vQ.y, sr * vQ.x + cr * vQ.y);
    float a = texture2D(tCloud, (rq * 0.5 + 0.5) * 0.5 + vec2(mod(vFx.z, 2.0), floor(vFx.z / 2.0)) * 0.5).a;
    float core = 1.0 - sqrt(r2);
    diffuseColor.rgb *= a * (0.55 + 0.9 * core) * vFx.x; }`);
      };
      m.customProgramCacheKey = () => 'gcfirepuff';
      this.firePuff = inst(quad, m, N); this.firePuff.renderOrder = 5; }
    // flames (GC 0.99.13): tongues of fire, turned to the eye, flickering; added light, drawn with depth
    { const fl = new THREE.PlaneGeometry(1, 2); fl.translate(0, 1, 0);
      this.flame = inst(fl, new THREE.MeshBasicMaterial({ color: 0xffffff, map: flameTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 120); this.flame.renderOrder = 4; }
    this.blast = inst(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 240); this.blast.renderOrder = 5;
    // (GC 0.99.13) what a blast throws: chunks of earth, stone and metal, lit, turning as they fly
    this.chunk = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 400);
    this.dir = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.z = new THREE.Vector3(0, 0, 1); this.yv = new THREE.Vector3(0, 1, 0); this.qInv = new THREE.Quaternion();
    // (GC 0.41) rings: zones, ranges and selections as lines of light just off the ground. Each ring is a run of thin bars that
    // follow the land; a bar has its own colour and its own strength (an attribute, since an instance's colour has no alpha).
    { const N = 5000, geo = new THREE.BoxGeometry(1, 1, 1); this.ringA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); this.ringA.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('ringA', this.ringA);
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
      m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ringA; varying float vRingA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRingA = ringA;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRingA;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vRingA;'); };
      this.ring = inst(geo, m, N); this.ring.renderOrder = 7; this.xv = new THREE.Vector3(1, 0, 0); }
  }
  // drops: [{ x, y, f (1 high up, 0 landed), tint, big }]   shells: [{ x, y, q (0 fired, 1 hit), big }]   strobes: [{ x, y, h }]
  // gun: where the ship's gun is (a point in the world); ground(x, y): metres up
  frame(o, ground) {
    let n = 0, c = 0;
    for (const d of o.drops || []) {
      if (n >= 64) break;
      if (d.man) {     // (GC 0.80) a trooper's canopy: over his head, opening as he falls; four lines down to his shoulders, no load
        const gy = ground(d.x, d.y), op = d.open ?? 1, R = 2.5 * (0.25 + 0.75 * op), top = gy + d.h + 2.2 + 3.4 * op, sh = gy + d.h + 1.6;
        Q.identity(); P.set(d.x, top, d.y); S.set(R, R * (0.45 + 0.15 * op), R); this.canopy.setMatrixAt(n, M4.compose(P, Q, S)); COL.set(d.tint || '#c9c3ad'); this.canopy.setColorAt(n, COL);
        S.set(0, 0, 0); this.load.setMatrixAt(n, M4.compose(P, Q, S));
        for (let i = 0; i < 4 && c < 256; i++) {
          const a = i * 1.5708 + 0.785; this.a.set(d.x + Math.cos(a) * R * 0.9, top, d.y + Math.sin(a) * R * 0.9); this.b.set(d.x + Math.cos(a) * 0.22, sh, d.y + Math.sin(a) * 0.22);
          this.dir.subVectors(this.b, this.a); const len = this.dir.length(); Q.setFromUnitVectors(this.yv, this.dir.normalize()); P.addVectors(this.a, this.b).multiplyScalar(0.5); S.set(0.6, len, 0.6); this.cord.setMatrixAt(c++, M4.compose(P, Q, S));
        }
        n++; continue;
      }
      const gy = ground(d.x, d.y), h = d.f * d.f * 150 + (d.f > 0 ? 2 : 0), sway = Math.sin(d.x * 0.7 + d.f * 9) * 3 * d.f, x = d.x + sway + d.f * 18, z = d.y + d.f * 10, R = d.big ? 5.5 : 4, top = gy + h + 9;
      Q.identity(); P.set(x, top, z); S.set(R, R * 0.6, R); this.canopy.setMatrixAt(n, M4.compose(P, Q, S)); COL.set(d.tint || '#d8d2c0'); this.canopy.setColorAt(n, COL);
      const L = d.big ? 2.6 : 1.8; P.set(x, gy + h + L / 2, z); S.set(L, L, L); this.load.setMatrixAt(n, M4.compose(P, Q, S));
      for (let i = 0; i < 4 && c < 256; i++) {     // four cords from the rim of the canopy to the load
        const a = i * 1.5708 + 0.785; this.a.set(x + Math.cos(a) * R * 0.95, top, z + Math.sin(a) * R * 0.95); this.b.set(x, gy + h + L, z);
        this.dir.subVectors(this.b, this.a); const len = this.dir.length(); Q.setFromUnitVectors(this.yv, this.dir.normalize()); P.addVectors(this.a, this.b).multiplyScalar(0.5); S.set(1, len, 1); this.cord.setMatrixAt(c++, M4.compose(P, Q, S));
      }
      n++;
    }
    this.canopy.count = this.load.count = n; this.cord.count = c;
    if (n) { this.canopy.instanceMatrix.needsUpdate = this.load.instanceMatrix.needsUpdate = this.cord.instanceMatrix.needsUpdate = true; if (this.canopy.instanceColor) this.canopy.instanceColor.needsUpdate = true; }
    let k = 0;
    if (o.gun) for (const s of o.shells || []) {
      // (0.72, Ramzies: "allied orbitals seem to shoot in over a 2d plane") a shell falls from the ship high overhead, 700 m up and
      // off toward the side the gunship hangs (where the camera has it), steeply onto its mark; it was fired from beside the camera
      if (k >= 256) break; this.b.set(s.x, ground(s.x, s.y), s.y);
      this.a.set(o.gun.x - s.x, 0, o.gun.z - s.y); const hl = this.a.length() || 1; this.a.multiplyScalar(250 / hl); this.a.y = 700; this.a.add(this.b);
      this.dir.subVectors(this.b, this.a); const len = this.dir.length(); this.dir.normalize();
      // (GC 0.80, Ramzies: "orbitals and ship gun can still go back to shooting as if it's a 2d plane") the ship gun's rounds come
      // the same way, thinner and shorter: they were tracers laid flat along the ground from a point off to the north
      const head = s.q * len, tail = Math.max(0, head - (s.tl ?? (s.gun ? 26 : s.big ? 60 : 40))), w = s.gun ? 0.2 : s.big ? 0.6 : 0.36;
      Q.setFromUnitVectors(this.z, this.dir); P.copy(this.a).addScaledVector(this.dir, (head + tail) / 2); S.set(w, w, Math.max(1, head - tail)); this.shell.setMatrixAt(k, M4.compose(P, Q, S)); COL.set(s.col || '#fff2d0'); this.shell.setColorAt(k++, COL);
    }
    this.shell.count = k; if (k) { this.shell.instanceMatrix.needsUpdate = true; if (this.shell.instanceColor) this.shell.instanceColor.needsUpdate = true; }
    let j = 0;
    for (const s of o.strobes || []) { if (j >= 256) break; Q.identity(); P.set(s.x, ground(s.x, s.y) + s.h, s.y); S.setScalar(s.r || 0.7); this.strobe.setMatrixAt(j++, M4.compose(P, Q, S)); }
    this.strobe.count = j; if (j) this.strobe.instanceMatrix.needsUpdate = true;
    // (GC 0.99.13) fire as glowing clouds, turned to the eye: the old blasts [{ x, y, r, p, col }] and an explosion's fireballs
    // [{ x, y, up, r, heat (1 white-hot to 0 a dull red), a (0 to 1), seed }]
    let w = 0; const FA = this.fbA.array;
    const put = (x, y3, z, r, h, a, sd, col) => {
      if (w >= 259 || !o.eye || !(r > 0) || !(a > 0.004)) return; const hv = Math.sin(sd * 12.9898 + 78.233) * 43758.5453, hh = hv - Math.floor(hv);
      P.set(x, y3, z); S.set(r, r, r); this.firePuff.setMatrixAt(w, M4.compose(P, o.eye, S));
      COL.setRGB(0.55 + 0.45 * h, 0.12 + 0.78 * h * h, 0.02 + 0.6 * h * h * h); if (col) COL.lerp(TMP.set(col), 0.35); this.firePuff.setColorAt(w, COL);
      FA[w * 3] = Math.min(1.6, a); FA[w * 3 + 1] = hh * 6.283; FA[w * 3 + 2] = Math.floor(hh * 4) % 4; w++;
    };
    for (const s of o.blasts || []) {
      const p = s.p, g0 = 1 - (1 - Math.min(1, p * 2.4)) ** 2, R = s.r * (0.4 + 0.7 * g0), fade = p < 0.4 ? 1 : Math.max(0, (1 - p) / 0.6), gy = ground(s.x, s.y) + R * 0.5 + s.r * 0.9 * p;
      put(s.x, gy, s.y, R * 1.3, 1 - p * 1.3, fade, s.x * 0.37 + s.y * 0.11, s.col || null);
      const hf = Math.max(0, 1 - p * 2.2); if (hf > 0) put(s.x, gy - R * 0.1, s.y, R * (0.45 + 0.3 * hf), 1, hf, s.x * 0.21 + 3, null);
    }
    for (const s of o.fireballs || []) put(s.x, ground(s.x, s.y) + s.up, s.y, s.r * 1.35, Math.max(0, Math.min(1, s.heat)), Math.max(0, s.a), s.seed ?? (s.x * 0.37 + s.y * 0.11), null);
    this.firePuff.count = w; if (w) { this.firePuff.instanceMatrix.needsUpdate = true; if (this.firePuff.instanceColor) this.firePuff.instanceColor.needsUpdate = true; this.fbA.needsUpdate = true; }
    this.blast.count = 0;
    // chunks: [{ x, y, up, s, ax, ay, az, col }]
    let cn = 0;
    for (const s of o.chunks || []) {
      if (cn >= 400) break; this.e3 = this.e3 || new THREE.Euler(); this.e3.set(s.ax, s.ay, s.az); Q.setFromEuler(this.e3);
      P.set(s.x, ground(s.x, s.y) + s.up + s.s * 0.5, s.y); S.set(s.s, s.s * 0.7, s.s * 0.85); this.chunk.setMatrixAt(cn, M4.compose(P, Q, S)); COL.set(s.col || '#3a342e'); this.chunk.setColorAt(cn++, COL);
    }
    this.chunk.count = cn; if (cn) { this.chunk.instanceMatrix.needsUpdate = true; if (this.chunk.instanceColor) this.chunk.instanceColor.needsUpdate = true; }
    // bolts: [{ x, y, x2, y2 (tail to head, on the map), w (metres), col, up, up2 }]   orbs: [{ x, y, up, r, col }]   domes: [{ x, y, r, k (0 to 1, how bright) }]
    let bn = 0;
    for (const s of o.bolts || []) {
      if (bn >= 600) break; const gu = o.gunUp ?? 3.6; this.a.set(s.x, ground(s.x, s.y) + (s.up ?? gu), s.y); this.b.set(s.x2, ground(s.x2, s.y2) + (s.up2 ?? s.up ?? gu), s.y2);     // (figures are drawn large to be seen from the air: their guns are about this high)
      this.dir.subVectors(this.b, this.a); const len = this.dir.length(); if (len < 0.05) continue; Q.setFromUnitVectors(this.z, this.dir.normalize());
      P.addVectors(this.a, this.b).multiplyScalar(0.5); S.set(s.w, s.w, len); this.bolt.setMatrixAt(bn, M4.compose(P, Q, S)); COL.set(s.col || '#ffe9b0'); if (s.k != null) COL.multiplyScalar(Math.max(0, s.k)); this.bolt.setColorAt(bn++, COL);     // (GC 0.80) k: how bright, as a beam fades
    }
    this.bolt.count = bn; if (bn) { this.bolt.instanceMatrix.needsUpdate = true; if (this.bolt.instanceColor) this.bolt.instanceColor.needsUpdate = true; }
    let on = 0;
    for (const s of o.orbs || []) { if (on >= 160) break; Q.identity(); P.set(s.x, ground(s.x, s.y) + (s.up ?? 3.6), s.y); S.setScalar(s.r); this.orb.setMatrixAt(on, M4.compose(P, Q, S)); COL.set(s.col || '#ffffff'); if (s.k != null) COL.multiplyScalar(Math.max(0, s.k)); this.orb.setColorAt(on++, COL); }
    this.orb.count = on; if (on) { this.orb.instanceMatrix.needsUpdate = true; if (this.orb.instanceColor) this.orb.instanceColor.needsUpdate = true; }
    let dn = 0;
    for (const s of o.domes || []) { if (dn >= 48) break; Q.identity(); P.set(s.x, ground(s.x, s.y) - 0.5, s.y); S.setScalar(s.r); this.dome.setMatrixAt(dn, M4.compose(P, Q, S)); COL.setRGB(0.3 * s.k, 0.42 * s.k, 0.55 * s.k); this.dome.setColorAt(dn++, COL); }
    this.dome.count = dn; if (dn) { this.dome.instanceMatrix.needsUpdate = true; if (this.dome.instanceColor) this.dome.instanceColor.needsUpdate = true; }
    // puffs: [{ x, y, r, up, p (0 new to 1 gone), col, seed }]; o.eye: the camera's turn, so each puff faces it (GC 0.99.13: lit as a
    // ball, by the sun the 3D ground gives (o.sun: towards it, k, amb); each its own cloud and turn, from its seed or its place)
    let pn = 0;
    if (o.eye) {
      const U = this.smokeU, Sn = o.sun;
      if (Sn) { this.a.set(Sn.x, Sn.y, Sn.z).normalize().applyQuaternion(this.qInv.copy(o.eye).invert()); U.uSunV.value.copy(this.a); U.uSunK.value = Sn.k; U.uAmb.value = Sn.amb; }
      const A = this.fxA.array;
      for (const s of o.puffs || []) {
        if (!(s.p >= 0) || !Number.isFinite(s.r)) continue;     // (0.49.1) a puff with no age or size is left out
        if (pn >= 420) break;
        const sd = s.seed ?? (Math.floor(s.x * 0.2) * 7.31 + Math.floor(s.y * 0.2) * 3.17 + Math.round(s.r * 2) * 1.93), hv = Math.sin(sd * 12.9898 + 78.233) * 43758.5453, h = hv - Math.floor(hv);
        P.set(s.x, ground(s.x, s.y) + (s.up || 0) + s.r * 0.45, s.y); S.set(s.r, s.r * 0.9, s.r); this.puff.setMatrixAt(pn, M4.compose(P, o.eye, S)); COL.set(s.col || '#4a4e4a'); this.puff.setColorAt(pn, COL);
        A[pn * 3] = 0.62 * Math.pow(1 - Math.min(0.99, s.p), 1.2) + 0.05; A[pn * 3 + 1] = h * 6.283 + (s.p || 0) * (h > 0.5 ? 1.2 : -1.2); A[pn * 3 + 2] = Math.floor(h * 4) % 4; pn++;
      }
    }
    this.puff.count = pn; if (pn) { this.puff.instanceMatrix.needsUpdate = true; if (this.puff.instanceColor) this.puff.instanceColor.needsUpdate = true; this.fxA.needsUpdate = true; }
    // flames: [{ x, y, up, r, k (0 to 1: how much it burns), seed }]: two or three tongues each, flickering, turned to the eye (upright)
    let fn = 0;
    if (o.eye) {
      const t = performance.now() / 1000; this.b.set(1, 0, 0).applyQuaternion(o.eye);     // (across the picture)
      for (const s of o.fires || []) {
        const n = s.k > 0.6 ? 3 : 2, sd = s.seed ?? (s.x * 13.7 + s.y * 7.3);
        for (let i = 0; i < n && fn < 120; i++) {
          const ph = sd + i * 2.1, fk = 0.72 + 0.28 * Math.sin(t * 9 + ph) * Math.sin(t * 5.3 + ph * 1.7), off = (i - (n - 1) / 2) * s.r * 0.45, big = i === (n >> 1) ? 1.2 : 0.85;
          P.set(s.x + this.b.x * off, ground(s.x, s.y) + (s.up || 0), s.y + this.b.z * off); S.set(s.r * (0.95 + 0.15 * fk) * big, s.r * (0.85 + 0.45 * fk) * big, 1);
          this.flame.setMatrixAt(fn, M4.compose(P, o.eye, S)); COL.setRGB(fk * s.k, fk * s.k * 0.9, fk * s.k * 0.85); this.flame.setColorAt(fn++, COL);
        }
      }
    }
    this.flame.count = fn; if (fn) { this.flame.instanceMatrix.needsUpdate = true; if (this.flame.instanceColor) this.flame.instanceColor.needsUpdate = true; }
    // rings: [{ x, y, r, a0, span, w, col, al, on, gap, off }] (metres and radians; on/gap: the dashes; off: how far they have crawled)
    let rn = 0;
    for (const g of o.rings || []) {
      const L = g.r * g.span, per = g.on + g.gap, seg = g.on ? Math.max(0.35, Math.min(g.on / 2, 3)) : Math.max(0.9, g.r * 0.1), N = Math.max(6, Math.min(220, Math.ceil(L / seg))), da = g.span / N, c = ringCol(g.col);
      if (!c) continue; const al = Math.min(1, c[3] * g.al * 1.15), wd = Math.max(g.w, 0.07);
      for (let i = 0; i < N && rn < 5000; i++) {
        if (per > 0) { let d = ((i + 0.5) * L / N + g.off) % per; if (d < 0) d += per; if (d > g.on) continue; }
        const t0 = g.a0 + i * da, t1 = t0 + da, x0 = g.x + Math.cos(t0) * g.r, z0 = g.y + Math.sin(t0) * g.r, x1 = g.x + Math.cos(t1) * g.r, z1 = g.y + Math.sin(t1) * g.r;
        this.a.set(x0, ground(x0, z0) + 0.3 + wd, z0); this.b.set(x1, ground(x1, z1) + 0.3 + wd, z1); this.dir.subVectors(this.b, this.a); const len = this.dir.length() || 1e-3; this.dir.multiplyScalar(1 / len);
        Q.setFromUnitVectors(this.xv, this.dir); P.addVectors(this.a, this.b).multiplyScalar(0.5); S.set(len * 1.04, wd * 0.5, wd);
        this.ring.setMatrixAt(rn, M4.compose(P, Q, S)); COL.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); this.ring.setColorAt(rn, COL); this.ringA.array[rn] = al; rn++;
      }
    }
    this.ring.count = rn; if (rn) { this.ring.instanceMatrix.needsUpdate = true; this.ringA.needsUpdate = true; if (this.ring.instanceColor) this.ring.instanceColor.needsUpdate = true; }
    this.n = { drops: n, shells: k, strobes: j, blasts: w, bolts: bn, orbs: on, domes: dn, puffs: pn, flames: fn, chunks: this.chunk.count, rings: rn };
  }
}
