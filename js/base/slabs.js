// Foundations (docs/vision/fob-commander.md, section 3a). Ramzies, 1 December 2026: "let's make the foundations 4 types, dirt,
// gravel, concrete, and let's say reinforced concrete, you build them out and then can place the right buildings on them, no
// need for the zone types"; "the foundations transfer power to whatever is on them".
//   - A foundation is a rectangle of one kind (SLABS: dirt, gravel, concrete, reinforced concrete), dragged out anywhere on
//     your ground. It levels the ground under it, and the engineers lay it like a building. They need not touch each other.
//   - Each building names the least kind it stands on (FOUND, as a grade 0 to 3); a better one always does. Walls, gates,
//     wire, field works and flags go on bare ground; a tower or a turret may stand on the wall itself.
//   - Buildings that come in three forms take the form from their ground: tents on dirt, prefab on gravel, permanent on
//     concrete and above (formOn).
//   - A foundation can be relaid as the next kind up where it lies, whatever stands on it (relay).
//   - Power needs no wiring: what stands on a foundation, or on the wall, draws on the base's one supply (sim.js recalc).
//   - A finished foundation is good going for people and vehicles. Every foundation lies at the ground: one height.
// Mixed into Sim (see the end of sim.js), so `this` is the simulation. Slabs are kept in this.b as type 'slab', so the
// engineers, saving, selecting and demolishing treat them like any building, but they never mark this.occ.
// (An old save's slabs had seven kinds of use and three heights: they load as concrete, at the ground. slabsMigrate.)
import { B, SLABS, SKEYS, SLAB_H, SLAB_MAX, FOUND, BARE } from './config.js';
import { GROUND } from './site.js';
import { dims } from './sim.js';

export const gradeOf = (k) => SLABS[k]?.g ?? 2;     // (an old save's kind: concrete)
export const kindOf = (g) => SKEYS[Math.max(0, Math.min(SKEYS.length - 1, g))];
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);     // a sentence's start, inside another sentence

export const Slabs = {
  isSlab(b) { return !!b && b.type === 'slab'; },
  slabs() { return this.b.filter(b => b.type === 'slab'); },
  slabAt(x, z) { if (!this.slabMap || x < 0 || z < 0 || x >= this.N || z >= this.N) return null; const id = this.slabMap[z * this.N + x]; return id ? this.byId(id) : null; },
  // the least foundation a building stands on, as a grade (0 dirt to 3 reinforced); null: bare ground will do
  slabNeed(type) { return BARE.has(type) || B[type]?.slab ? null : FOUND[type] ?? 1; },
  // the grade of the ground under a footprint: the least of its tiles' foundations; -1 where any of it is bare
  groundGrade(x, z, w, d) { let g = 9; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const s = this.slabAt(x + i, z + j); if (!s) return -1; g = Math.min(g, gradeOf(s.k)); } return g; },
  // the form a building of three forms takes on ground of a grade: a tent on dirt (or none), a prefab on gravel, permanent above
  formOn(g) { return Math.max(0, Math.min(2, g)); },
  // may this kind be laid yet? null, or what opens it
  slabLock(k) {
    const S = SLABS[k]; if (!S) return 'Unknown';
    if (this.equipFree) return null;
    const n = [];
    if (S.stage && (this.stage || 0) < S.stage) n.push(this.stageSay(S.stage));
    if (S.equip && !this.has(S.equip)) n.push(`a ${B[S.equip].name}`);
    return n.length ? `Needs ${n.join(' and ')}` : null;
  },
  // the top of a slab in world units, over the levelled ground under it
  slabTop(sl) { return (sl.h0 ?? 0) + SLAB_H; },

  // ---------------------------------------------------------------- the maps: which slab is where, and the surface people move on
  slabSync() {
    const N = this.N, all = this.b ? this.slabs() : [];
    if (!this.slabMap || this.slabMap.length !== N * N) { this.slabMap = new Int32Array(N * N); this.surf = new Uint8Array(N * N); this._slabT = []; }
    const map = this.slabMap, surf = this.surf, T = [];
    for (const k of this._slabT) { map[k] = 0; surf[k] = 0; }   // only what the last pass set (the map is big)
    for (const sl of all) for (let j = 0; j < sl.d; j++) for (let i = 0; i < sl.w; i++) { const k = (sl.z + j) * N + sl.x + i; map[k] = sl.id; T.push(k); }
    // the surface people and vehicles move on: a gate is a track (1), a finished foundation good going (2)
    for (const g of this.gates || []) for (const k of g.tiles) { surf[k] = 1; T.push(k); }
    for (const sl of all) if (sl.done) for (let j = 0; j < sl.d; j++) for (let i = 0; i < sl.w; i++) surf[(sl.z + j) * N + sl.x + i] = 2;
    this._slabT = T;
    this.slabV = (this.slabV || 0) + 1;
  },
  // a slab laid, finished, relaid or taken up: the maps, the decks (what stands on a slab is lifted onto it) and the routes
  slabsChanged() { this.slabSync(); this.buildDecks(); this.roadsV = (this.roadsV || 0) + 1; this.events?.push({ t: 'roads' }); },
  // every corner of a finished slab is lifted to its top (buildDecks): the shader stands whatever is drawn there on it
  slabDecks(deck) {
    const M = this.N + 1;
    for (const sl of this.slabs()) {
      if (!sl.done) continue;
      const top = this.slabTop(sl);
      for (let j = sl.z; j <= sl.z + sl.d; j++) for (let i = sl.x; i <= sl.x + sl.w; i++) { const k = j * M + i; deck.set(k, Math.max(deck.get(k) ?? -1e9, top)); }
    }
  },

  // ---------------------------------------------------------------- laying one
  slabRect(x0, z0, x1, z1) { const x = Math.min(x0, x1), z = Math.min(z0, z1); return { x, z, w: Math.abs(x1 - x0) + 1, d: Math.abs(z1 - z0) + 1 }; },
  slabCost(w, d, k) { return Math.ceil(w * d * (SLABS[k]?.cost ?? SLABS.concrete.cost)); },
  layCheck(x0, z0, x1, z1, k) {
    const { x, z, w, d } = this.slabRect(x0, z0, x1, z1), N = this.N, cost = this.slabCost(w, d, k), out = { x, z, w, d, cost, ok: false };
    if (!SLABS[k]) return { ...out, why: 'Pick a kind of foundation' };
    if (this.callIn) return { ...out, why: 'Set down the Command Post first: the base begins there' };
    { const lk = this.slabLock(k); if (lk) return { ...out, why: `${SLABS[k].name}: ${low(lk)}` }; }
    if (w > SLAB_MAX || d > SLAB_MAX) return { ...out, why: `${SLAB_MAX} tiles a side at most: lay another beside it` };
    if (this.supplies < cost) return { ...out, why: `Not enough supplies (${cost})` };
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const tx = x + i, tz = z + j, t = tz * N + tx;
      if (!this.inside(tx, tz)) return { ...out, why: !this.ownedTile(tx, tz) ? 'Outside your ground' : this.walls[t] ? 'A wall is in the way' : 'Off the map' };
      if (this.slabMap?.[t]) return { ...out, why: 'There is a foundation here already: lay the new one beside it, or RELAY that one from its card' };
      if (this.occ[t]) return { ...out, why: `The ${B[this.byId(this.occ[t])?.type]?.name || 'building'} is in the way` };
      if (this.sweeping(tx, tz)) return { ...out, why: 'This ground is still being swept' };
      const tr = this.terr?.[t]; if (tr === GROUND.WATER) return { ...out, why: 'That is water' }; if (tr === GROUND.ROCK) return { ...out, why: 'Solid rock' };
    }
    if (this.hgt && this.gradeOf(x, z, w, d) > 0.9) return { ...out, why: `Too steep (${Math.round(this.gradeOf(x, z, w, d) * 8)} m of rise): pick flatter ground` };
    return { ...out, ok: true, why: '' };
  },
  lay(x0, z0, x1, z1, k, free = false) {
    const c = this.layCheck(x0, z0, x1, z1, k); if (!c.ok && !free) return null;
    if (!free) this.spend('build', c.cost);
    const sl = { id: this.nid++, type: 'slab', k, lv: 0, x: c.x, z: c.z, rot: 0, w: c.w, d: c.d, cond: 100, prog: free ? 1 : 0, done: !!free, off: false, crew: 0, time: 2 + c.w * c.d * (SLABS[k]?.time ?? 0.1), cost: c.cost, stock: {} };
    if (!free) { sl.clr = this.scrubUnder(c.x, c.z, c.w, c.d); if (!sl.clr.length) delete sl.clr; }
    this.levelFoot(c.x, c.z, c.w, c.d); sl.h0 = this.hv(c.x, c.z);
    this.b.push(sl); this.slabsChanged();
    if (!free) this.events.push({ t: 'placed', id: sl.id });
    return sl;
  },
  // a foundation made better where it lies, whatever stands on it: the next kind up, for the difference a tile
  relayInfo(sl) {
    if (!sl || sl.type !== 'slab') return { ok: false, why: 'Not a foundation' };
    const g = gradeOf(sl.k); if (g >= SKEYS.length - 1) return { ok: false, why: 'Already reinforced concrete' };
    const to = kindOf(g + 1), cost = Math.ceil(sl.w * sl.d * (SLABS[to].cost - (SLABS[sl.k]?.cost ?? SLABS.concrete.cost))), info = { to, cost, time: 2 + sl.w * sl.d * SLABS[to].time };
    if (!sl.done) return { ...info, ok: false, why: 'Finish laying it first' };
    if (sl.upg) return { ...info, ok: false, why: `Being relaid as ${SLABS[sl.upg.to].name.toLowerCase()}` };
    const lk = this.slabLock(to); if (lk) return { ...info, ok: false, why: `${SLABS[to].name}: ${low(lk)}` };
    if (this.wave || this.raid?.live) return { ...info, ok: false, why: 'Not while the base is under attack' };
    if (this.supplies < cost) return { ...info, ok: false, why: `Not enough supplies (${cost})` };
    return { ...info, ok: true };
  },
  relay(id) {
    const sl = this.byId(id), u = this.relayInfo(sl); if (!u.ok) return u;
    this.spend('build', u.cost); sl.cost = (sl.cost || 0) + u.cost; sl.upg = { to: u.to, prog: 0, time: u.time };
    this.events.push({ t: 'placed', id: sl.id });
    return u;
  },
  // what stands on a slab (a building or part of one)
  onSlab(sl) { const N = this.N, out = new Set(); for (let j = 0; j < sl.d; j++) for (let i = 0; i < sl.w; i++) { const o = this.occ[(sl.z + j) * N + sl.x + i]; if (o) out.add(o); } return [...out].map(id => this.byId(id)).filter(Boolean); },

  // ---------------------------------------------------------------- standing a building on one
  // { ok, why, lv, grade }: grade (and lv) is -1 on bare ground
  slabFit(type, x, z, rot, dz = 0) {
    const [w, d] = dims(type, rot, dz), need = this.slabNeed(type), name = B[type].name;
    let on = 0, grade = 9;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const s = this.slabAt(x + i, z + j); if (s) { on++; grade = Math.min(grade, gradeOf(s.k)); } }
    if (!on) return need == null ? { ok: true, lv: -1, grade: -1 } : { ok: false, why: `Needs ${SLABS[kindOf(need)].name.toLowerCase()}${need < SKEYS.length - 1 ? ' or better' : ''} under it: lay it first (GROUND)` };
    if (on < w * d) return { ok: false, why: 'Half on a foundation and half off it' };
    if (need != null && grade < need) return { ok: false, why: `A ${name} needs ${SLABS[kindOf(need)].name.toLowerCase()}${need < SKEYS.length - 1 ? ' or better' : ''}: this is ${SLABS[kindOf(grade)].name.toLowerCase()}` };
    return { ok: true, lv: 0, grade };
  },

  // ---------------------------------------------------------------- an old save
  // its slabs had kinds of use (living, logistics and the rest) and heights: they are concrete now, at the ground. And
  // whatever needs a foundation and stands on none (a tent by a road, the command post) gets one under it, laid and paid
  // for: of its least kind, or the kind its form asks for (a prefab on gravel, a permanent building on concrete)
  slabsMigrate() {
    let n = 0;
    for (const b of this.b) if (b.type === 'slab') { if (!SLABS[b.k]) { b.k = 'concrete'; n++; } if (b.lv) { b.lv = 0; n++; } }
    this.slabSync();
    for (const b of [...this.b]) {
      if (b.type === 'slab' || !B[b.type]) continue;
      const need = this.slabNeed(b.type); if (need == null || this.mounted?.(b)) continue;
      const k = kindOf(Math.max(need, this.hasStd(b.type) ? (b.std ?? 2) : need)), N = this.N;
      // the bare tiles of its footprint, row by row, in strips (the whole of it in one where none of it has a slab)
      let bare = 0; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) if (!this.slabMap[(b.z + j) * N + b.x + i]) bare++;
      const strips = bare === b.w * b.d ? [[b.x, b.z, b.w, b.d]] : [];
      if (bare && !strips.length) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w;) { if (this.slabMap[(b.z + j) * N + b.x + i]) { i++; continue; } let e = i; while (e < b.w && !this.slabMap[(b.z + j) * N + b.x + e]) e++; strips.push([b.x + i, b.z + j, e - i, 1]); i = e; }
      for (const [x, z, w, d] of strips) {
        const sl = { id: this.nid++, type: 'slab', k, lv: 0, x, z, rot: 0, w, d, cond: 100, prog: 1, done: true, off: false, crew: 0, time: 1, cost: this.slabCost(w, d, k), stock: {}, h0: this.hv(b.x, b.z) };
        this.b.unshift(sl); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const t = (z + j) * N + x + i; this.slabMap[t] = sl.id; this._slabT.push(t); } n++;
      }
    }
    if (n) this.slabsChanged();
    return n;
  },
};
export { SKEYS };
