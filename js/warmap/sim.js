// THE WAR MAP'S RULES (docs/CAMPAIGN.md step 2; docs/vision/war-map.md). No DOM, no three.js: runs headless in Node.
// A small map in real time with pause: worlds on lanes, credits a day, stations and their yards, the ground's slots,
// fleets moving on lanes, the enemies (js/warmap/ai.js). Every battle of ours waits for the player: fought (the fleet
// battle, the ground fight) or resolved (js/space/resolve.js; the landing's odds here). Won by taking the enemies'
// capitals, lost with your own. The numbers are config.js.
// (step 5) The enemies: the Foundry, the Molt, the Talon, one to three of them (g.foes; a small map has one), each with its
// own capital, AI, clearance and way of war. Where two enemies' fleets meet they fight it out at once, resolved, never
// played (and an enemy landing on another's world is resolved too). An enemy whose capital falls, to you or to another
// enemy, is out of the war (g.out): its fleets are gone and its worlds anyone's to claim. The last one out, the war is won.
//
//   import { War } from './js/warmap/sim.js';
//   const g = new War({ seed, level: 'normal', capital: 'Solace' });
//   g.step(days)        // advance (fixed steps of TIME.step days, accumulated). Nothing moves while a battle waits.
//   g.day, g.credits.fed, g.worlds, g.lanes, g.fleets, g.battles, g.log, g.over
//   g.waiting()         // the first battle waiting, or null
//   g.move(fleetId, worldId) · g.split(fleetId, shipIndexes) · g.merge(fleetId, intoId)
//   g.queueShip(worldId, key) · g.cancelShip(worldId, i) · g.raiseStation(worldId) · g.buildGround(worldId, slot, kind) · g.cancelGround(worldId)
//   g.land(worldId)     // start a landing where you hold orbit with troops aboard
//   g.resolveBattle(id) · g.pullBack(id) · g.callOff(id) · g.applySpace(id, result) · g.applyLand(id, won)
//   g.save() -> plain JSON; War.load(json) -> a War that goes on exactly as the original would
//   g.events            // [{ t: 'arrive'|'battle'|'owner'|'built'|'lost'|'over', ... }]: the view drains it (events.length = 0)
//   g.teams, g.wall     // (step 4) the Vanguard teams and the memorial wall: js/warmap/vanguards.js
//   g.foes, g.out       // (step 5) the enemies in this war; those out of it { side: { day, by } }
// Worlds: { id, name, x, y, type, size, bonus, owner: 'fed'|an enemy|null, capital: side|null, station: 0..5,
//   sBuild: { to, left }|null, yard: [{ key, left }], slots: [kind|null] (size of them), gBuild: { slot, kind, left }|null,
//   hurt (garrison lost, mending), claim: { side, t }|null, landT, seen: what you last saw there { day, owner, station, foe },
//   blight: (step 5) the Molt's infestation, 0 to 1 (MOLT), held: sites (the last of its slots) held by what is left of an
//   enemy, heldBy: whose, sweep: days of clearing the next (PACIFY; a world of ours with none held is pacified),
//   post: { base, orbit }: what FOB Commander and the station game reported when last left (null: never opened) }
// Fleets: { id, side, name, ships: [{ key, hull: 0..1, troops }], at: worldId|null, lane: { from, to, t, days }|null,
//   path: [worldIds still to go], from: the world it last left, raid: (step 5, the Talon's) { to, stage: 'out'|'home' } }
// Battles: { id, kind: 'space'|'land', world, attacker: side, foe: the enemy in it, def: (a landing) the side holding the
//   world, rise: (step 5, the Molt's tide coming up out of the ground) its strength, raid: (the Talon's on a station of ours)
//   true, day, seed }
import { rand } from '../space/util.js';
import { SHIPS } from '../space/config.js';
import { resolve as spaceResolve } from '../space/resolve.js';
import { stationGuard } from '../space/station.js';
import { defShips } from '../orbit/defence.js';
import { WM_VERSION, TIME, SIDE, ENEMIES, WORLD, BONUS, STATION, CAP, BUILD_DAYS, GROUND, TROOPS, SPEED, PULLBACK, LEVELS, START, AI, CLEARANCE, MAPS, MOLT, RAID, PACIFY, GUARD, STYPE } from './config.js';
import { makeMap } from './map.js';
import { think } from './ai.js';
import * as VGR from './vanguards.js';

const clsOf = (key) => SHIPS[key].cls;
// a side in a sentence: "the Foundry", "the Molt"; and its own word: "Foundry", "Molt"
export const theName = (s) => (SIDE[s] ? SIDE[s].name.replace(/^The /, 'the ') : 'nobody');
export const adjOf = (s) => (SIDE[s] ? SIDE[s].adj : '');
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const listWords = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
// the enemies a war is against: valid, in order, at least one; any map takes all three (FEEDBACK.md: "the goal is all 3")
export function foesFor(list, size = 'small') {     // eslint-disable-line no-unused-vars
  const f = ENEMIES.filter((s) => (Array.isArray(list) ? list : ['foundry']).includes(s));
  return (f.length ? f : ['foundry']).slice(0, 3);
}
const ORD = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
export const shipName = (key) => SHIPS[key] ? SHIPS[key].name : key;
// "2 frigates, 1 cruiser": a list of ship keys in plain words
export function countWords(keys) {
  const c = {}; for (const k of keys) { const n = shipName(k).toLowerCase(); c[n] = (c[n] || 0) + 1; }
  const out = Object.entries(c).map(([n, k]) => `${k} ${n}${k > 1 ? 's' : ''}`);
  return out.length ? out.join(', ') : 'nothing';
}
export const shipValue = (s) => SHIPS[s.key].cost * Math.max(0, s.hull);
export const isWarship = (key) => clsOf(key) !== 'transport';

export class War {
  constructor(opt = {}) {
    if (opt.__load) return;
    this.v = WM_VERSION; this.seed = (opt.seed ?? 1) >>> 0; this.rs = (this.seed ^ 0x9e3779b9) | 0;
    this.level = LEVELS[opt.level] ? opt.level : 'normal';
    this.size = MAPS[opt.size] ? opt.size : 'small';     // (step 5) small, medium or large
    this.foes = foesFor(opt.foes, this.size); this.out = {};     // (step 5) the enemies, and those out of the war
    this.day = 0; this.acc = 0; this.nid = 1; this.over = null; this.n = { fed: 0 }; for (const s of this.foes) this.n[s] = 0;
    const m = makeMap(this.seed, { capital: opt.capital || 'Solace', size: this.size, foes: this.foes });
    this.worlds = m.worlds.map((w) => ({ ...w, station: 0, sBuild: null, yard: [], slots: Array(w.size).fill(null), gBuild: null, hurt: 0, claim: null, landT: 0, seen: null, post: { base: null, orbit: null } }));
    this.lanes = m.lanes;
    this.credits = { fed: START.credits.fed }; for (const s of this.foes) this.credits[s] = START.credits[s] ?? START.credits.fed;
    this.fleets = []; this.battles = []; this.log = []; this.events = [];
    this.ai = {}; for (const s of this.foes) this.ai[s] = { t: AI.firstMove, mix: 0 };     // (step 5) each enemy's own
    this.clear = { fed: 1 }; for (const s of this.foes) this.clear[s] = 1; this.research = null;     // (step 5) clearance, and our research under way: { to, left (days at one lab), paid }
    for (const side of ['fed', ...this.foes]) {
      const S = START[side];
      for (const w of this.worlds.filter((x) => x.owner === side)) {
        const o = w.capital ? S.capital : S.colony; w.station = o.station; if (side === 'fed' && w.station > 0) w.stype = w.capital ? 'shipyard' : 'fortress'; o.slots.forEach((k, i) => { if (i < w.size) w.slots[i] = k; });
      }
      const cap = this.worlds.find((w) => w.capital === side), cols = this.worlds.filter((w) => w.owner === side && !w.capital);
      S.fleets.forEach((keys, i) => this.mkFleet(side, i === 0 ? cap.id : cols[i % cols.length].id, keys.map((key) => ({ key, hull: 1, troops: TROOPS.carry[key] || 0 }))));
      // (step 5) on a bigger map each enemy sends more columns out to claim
      // (and so do we: a transport with a corvette to see it there)
      for (let i = 0; i < (MAPS[this.size].columns || 0); i++) this.mkFleet(side, cols[(i + 1) % cols.length].id, S.column.map((key) => ({ key, hull: 1, troops: TROOPS.carry[key] || 0 })));
    }
    for (const w of this.worlds) if (w.owner === 'fed' && w.station > 0) this.mkGuard(w, stationGuard(w.station));     // (a station's guard, built before the war)
    this._init();
    const caps = this.foes.map((s) => this.capitalOf(s));
    this.note(caps.length === 1 ? `The war begins. Take ${caps[0].name}, ${theName(this.foes[0])}'s capital; hold ${this.capitalOf('fed').name}.`
      : `The war begins, against ${listWords(this.foes.map(theName))}. Take their capitals, ${listWords(caps.map((w) => w.name))}; hold ${this.capitalOf('fed').name}.`, { tone: 'cmd' });
  }
  static load(json) {
    const o = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
    if (!o || o.v !== WM_VERSION) throw new Error('warmap: not a war map save');
    const g = Object.assign(new War({ __load: true }), o); g.events = []; g._init(); return g;
  }
  save() { const o = {}; for (const k of Object.keys(this)) if (!k.startsWith('_') && k !== 'events') o[k] = this[k]; return JSON.parse(JSON.stringify(o)); }
  _init() {
    for (const w of this.worlds) w.post ||= { base: null, orbit: null };     // (a save from before step 3)
    this.clear ||= { fed: 1, foundry: 1 }; if (this.research === undefined) this.research = null; this.size ||= 'small';     // (a save from before step 5)
    // (a save from before the Molt and the Talon: a war against the Foundry, its AI and its clearance clock its own)
    this.foes ||= ['foundry']; this.out ||= {};
    if (!this.ai || this.ai.t !== undefined) this.ai = { foundry: this.ai || { t: AI.firstMove, mix: 0 } };
    for (const s of this.foes) { this.ai[s] ||= { t: AI.firstMove, mix: 0 }; this.clear[s] ??= 1; this.credits[s] ??= 0; this.n[s] ??= 0; }
    for (const w of this.worlds) if (w.key && !w.keyOf) w.keyOf = 'foundry';
    for (const w of this.worlds) if (w.owner === 'fed' && w.station > 0 && !w.stype) w.stype = w.capital === 'fed' ? 'shipyard' : 'fortress';     // (a save from before the types)
    for (const b of this.battles) { b.foe ||= b.attacker !== 'fed' ? b.attacker : this.worlds[b.world].owner || this.foes[0]; if (b.kind === 'land') b.def ||= b.attacker === 'fed' ? b.foe : 'fed'; }
    this._adj = this.worlds.map(() => []);
    for (const [a, b, d] of this.lanes) { this._adj[a].push([b, d]); this._adj[b].push([a, d]); }
    this._vis = new Set(); this.see();
    VGR.setUp(this);     // (step 4) the Vanguards: a new war's first team, aboard the fleet at the capital (and a save from before step 4 gets one)
  }

  // ---------------------------------------------------------------- what is where
  W(id) { return this.worlds[id]; }
  F(id) { return this.fleets.find((f) => f.id === id) || null; }
  capitalOf(side) { return this.worlds.find((w) => w.capital === side); }
  neighbours(id) { return this._adj[id].map(([j]) => j); }
  laneDays(a, b) { const e = this._adj[a].find(([j]) => j === b); return e ? e[1] : null; }
  fleetsAt(side, w) { return this.fleets.filter((f) => f.side === side && f.at === w); }
  shipsAt(side, w) { return this.fleetsAt(side, w).flatMap((f) => f.ships); }
  troopsOf(ships) { return ships.reduce((a, s) => a + (s.troops || 0), 0); }
  value(ships) { return ships.reduce((a, s) => a + shipValue(s), 0); }
  speedOf(f) { return Math.min(...f.ships.map((s) => SPEED.cls[clsOf(s.key)] || 1)) * (SPEED.faction[f.side] || 1); }
  holds(side) { return this.worlds.filter((w) => w.owner === side); }
  // (step 5) the sides: still in the war; hostile to a side (everyone else); their ships at a world; who is in an orbit
  alive(side) { return side === 'fed' || (this.foes.includes(side) && !this.out[side]); }
  foesOf(side) { return side === 'fed' ? this.foes.filter((s) => !this.out[s]) : ['fed', ...this.foes.filter((s) => s !== side && !this.out[s])]; }
  hostileAt(side, w) { return this.fleets.filter((f) => f.side !== side && f.at === w).flatMap((f) => f.ships); }
  sidesAt(w) { const s = []; for (const f of this.fleets) if (f.at === w && f.ships.length && !s.includes(f.side)) s.push(f.side); return s; }
  // a world's income a day, to its owner
  incomeOf(w) {
    if (!w.owner) return 0;
    let v = WORLD.income.base + WORLD.income.perSize * w.size + (w.capital === w.owner ? WORLD.income.capital : 0);
    for (const k of w.slots) if (k && GROUND[k].income) v += GROUND[k].income;
    if (w.bonus && BONUS[w.bonus].income) v *= BONUS[w.bonus].income;
    if (w.owner !== 'fed') v *= LEVELS[this.level].income * Math.pow(AI.many, this.foes.length - 1);     // (step 5: several enemies earn less each)
    else if (w.held > 0) v *= PACIFY.pays;     // (not pacified: it pays less)
    if (w.owner === 'fed' && w.stype === 'harbour' && w.station > 0) v *= STYPE.income;     // (a Harbour's trade)
    return v;
  }
  income(side) { return this.holds(side).reduce((a, w) => a + this.incomeOf(w), 0); }
  // the ground's strength: the world itself, its barracks and defences, the Foundry's fortresses (and the Talon's thin hold)
  garrison(w) {
    let v = WORLD.garrison.base + WORLD.garrison.perSize * w.size + (w.capital && w.capital === w.owner ? WORLD.garrison.capital : 0);
    for (const k of w.slots) if (k && GROUND[k].garrison) v += GROUND[k].garrison;
    if (w.post && w.post.base && w.owner === 'fed') v += w.post.base.def * WORLD.baseDef;     // the base you built there: its walls, turrets and troopers
    if (w.owner && w.owner !== 'fed') v *= WORLD.garrison.by[w.owner] || 1;
    if (w.bonus && BONUS[w.bonus].garrison) v *= BONUS[w.bonus].garrison;
    return Math.max(1, v - w.hurt);
  }
  // the fleet cap: command points from the capital and every station
  cap(side) { return (this.capitalOf(side).owner === side ? CAP.capital : 0) + this.holds(side).reduce((a, w) => a + w.station * CAP.perStation, 0); }
  used(side) {
    let n = 0; for (const f of this.fleets) if (f.side === side && f.guard == null) for (const s of f.ships) n += CAP.cls[clsOf(s.key)] || 0;     // (a station's guard is its own)
    for (const w of this.worlds) if (w.owner === side) for (const q of w.yard) n += CAP.cls[clsOf(q.key)] || 0;
    return n;
  }
  shipCost(w, key) { return Math.round(SHIPS[key].cost * (w.bonus && BONUS[w.bonus].ship ? BONUS[w.bonus].ship : 1)); }
  // the shortest way by days on the lanes: [worlds after `a`, ..., b] or null
  route(a, b) {
    if (a === b) return [];
    const d = this.worlds.map(() => Infinity), prev = this.worlds.map(() => -1), done = new Set(); d[a] = 0;
    for (;;) {
      let u = -1; for (let i = 0; i < d.length; i++) if (!done.has(i) && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
      if (u < 0 || u === b) break; done.add(u);
      for (const [v, w] of this._adj[u]) if (d[u] + w < d[v]) { d[v] = d[u] + w; prev[v] = u; }
    }
    if (d[b] === Infinity) return null;
    const out = []; for (let v = b; v !== a; v = prev[v]) out.unshift(v); return out;
  }
  routeDays(a, b) { const r = this.route(a, b); if (!r) return Infinity; let n = 0, p = a; for (const q of r) { n += this.laneDays(p, q); p = q; } return n; }
  // days until a fleet is where it is going (its last world), at its pace
  eta(f) {
    if (f.at != null && !f.path.length) return 0;
    const sp = this.speedOf(f); let n = 0, p;
    if (f.lane) { n += f.lane.days - f.lane.t; p = f.lane.to; } else p = f.at;
    for (const q of f.path) { n += this.laneDays(p, q) / sp; p = q; }
    return n;
  }
  goal(f) { return f.path.length ? f.path[f.path.length - 1] : f.lane ? f.lane.to : f.at; }

  // ---------------------------------------------------------------- fog: what you can see
  // your worlds, the worlds next to them, and wherever your fleets are (both ends of a lane they are on)
  see() {
    const v = new Set();
    for (const w of this.worlds) if (w.owner === 'fed') { v.add(w.id); for (const j of this.neighbours(w.id)) v.add(j); }
    for (const f of this.fleets) if (f.side === 'fed') { if (f.at != null) v.add(f.at); if (f.lane) { v.add(f.lane.from); v.add(f.lane.to); } }
    this._vis = v;
    for (const id of v) { const w = this.worlds[id], foe = this.hostileAt('fed', id); w.seen = { day: this.day, owner: w.owner, station: w.station, foe: foe.length, ...(foe.length ? { foeSide: SHIPS[foe[0].key].faction } : {}) }; }
    return v;
  }
  visible(id) { return this._vis.has(id); }
  fleetSeen(f) { return f.side === 'fed' || (f.at != null ? this._vis.has(f.at) : this._vis.has(f.lane.from) || this._vis.has(f.lane.to)); }
  // the enemies' fleets you can see heading for a world of yours, soonest first
  threats() {
    const out = [];
    for (const f of this.fleets) {
      if (f.side === 'fed' || !this.fleetSeen(f) || (f.at != null && !f.path.length)) continue;
      const to = this.goal(f), w = this.worlds[to];
      out.push({ fleet: f.id, side: f.side, to, eta: this.eta(f), mine: w.owner === 'fed', ships: f.ships.map((s) => s.key) });
    }
    return out.sort((a, b) => b.mine - a.mine || a.eta - b.eta);
  }

  // ---------------------------------------------------------------- the log: what happened, in plain words
  note(text, o = {}) { this.log.push({ day: this.day, text, world: o.world ?? null, tone: o.tone || '', kind: o.kind || '' }); if (this.log.length > 80) this.log.splice(0, this.log.length - 80); }

  // ---------------------------------------------------------------- time
  // the first battle waiting (one that has lost a side since it began is dropped: there is no one left to fight it)
  waiting() {
    this.battles = this.battles.filter((b) => (b.kind === 'space' ? (this.shipsAt('fed', b.world).length || (b.raid && this.worlds[b.world].owner === 'fed' && this.worlds[b.world].station > 0)) && this.shipsAt(b.foe, b.world).length : (b.rise > 0 || this.troopsOf(this.shipsAt(b.attacker, b.world)) > 0.05) && this.worlds[b.world].owner === b.def));
    return this.battles[0] || null;
  }
  // a fleet in orbit where a battle waits is held there until it is settled
  held(f) { return f.at != null && this.battles.some((b) => b.world === f.at); }
  step(days) {
    if (this.over || !(days > 0)) return;
    this.acc += days;
    while (this.acc >= TIME.step - 1e-9) {
      if (this.waiting()) { this.acc = 0; return; }     // a battle waits: nothing moves until it is settled
      this.acc -= TIME.step; this.tick(TIME.step);
      if (this.over) return;
    }
  }
  tick(dt) {
    this.day += dt;
    for (const side of ['fed', ...this.foes]) if (this.alive(side)) this.credits[side] += this.income(side) * dt;
    // building: stations, yards, the ground
    for (const w of this.worlds) {
      if (!w.owner) continue;
      const blockaded = this.hostileAt(w.owner, w.id).length > 0;     // an enemy in orbit: the station and its yard wait
      const hf = w.owner === 'fed' && this.teams ? VGR.helpOf(this, w.id) : 1;     // (step 4, piece 3) a Vanguard team waiting here helps
      if (w.sBuild && !blockaded && (w.sBuild.left -= dt * hf) <= 0) { w.station = w.sBuild.to; if (w.sBuild.stype) w.stype = w.sBuild.stype; w.sBuild = null; this.events.push({ t: 'built', world: w.id, what: 'station' }); if (w.owner === 'fed') this.note(`The station at ${w.name} is level ${w.station}.`, { world: w.id, kind: 'built' }); }
      if (w.yard.length && !blockaded && (w.yard[0].left -= dt) <= 0) this.shipDone(w, w.yard.shift());
      if (w.owner === 'fed' || w.guardT) this.guardTick(w, dt, blockaded);     // (the station's guard, built by itself)
      if (w.gBuild && (w.gBuild.left -= dt * hf) <= 0) { w.slots[w.gBuild.slot] = w.gBuild.kind; this.events.push({ t: 'built', world: w.id, what: w.gBuild.kind }); if (w.owner === 'fed') this.note(`${GROUND[w.gBuild.kind].name} built at ${w.name}.`, { world: w.id, kind: 'built' }); w.gBuild = null; }
      if (w.hurt > 0) w.hurt = Math.max(0, w.hurt - WORLD.heal * dt);
    }
    // troops come aboard: a transport at a world of ours with a barracks; an enemy's troop hulls at any world of its own
    for (const f of this.fleets) {
      if (f.at == null) continue; const w = this.worlds[f.at]; if (w.owner !== f.side) continue;
      if (f.side === 'fed' && !w.slots.includes('barracks')) continue;
      for (const s of f.ships) { const c = TROOPS.carry[s.key] || 0; if (c && s.troops < c) s.troops = Math.min(c, s.troops + TROOPS.refill * dt); }
    }
    // (the station's guide: the drydock) fleets mend in the orbit of a station of their side's, while it is quiet; fastest at
    // a Harbour of ours
    for (const f of this.fleets) {
      if (f.at == null || f.lane) continue; const w = this.worlds[f.at];
      if (w.owner !== f.side || !(w.station > 0) || this.battles.some((b) => b.world === w.id) || this.hostileAt(f.side, w.id).length) continue;
      const r = (f.side === 'fed' && w.stype === 'harbour' ? STYPE.mend.harbour : STYPE.mend.station) * dt;
      for (const s of f.ships) if (s.hull < 1) s.hull = Math.min(1, s.hull + r);
    }
    // moving
    for (const f of this.fleets) if (f.lane) f.lane.t += dt;
    this.meetOnLanes();     // (FEEDBACK.md: nothing passes through an enemy fleet)
    for (const f of [...this.fleets]) if (f.lane && f.lane.t >= f.lane.days) this.arrive(f);
    if (this.foes.includes('molt') && !this.out.molt) this.spread(dt);     // (step 5) the Molt's way
    this.pacify(dt);     // (the world's situation: worlds of ours not yet pacified are cleared, a site at a time)
    // taking unclaimed worlds; the enemies' landings
    for (const w of this.worlds) {
      // (step 5) enemies meeting in one orbit fight it out at once, resolved (never played), until one is left
      let at = this.sidesAt(w.id);
      for (let k = 0; k < 4 && at.filter((s) => s !== 'fed').length > 1; k++) { this.clash(w, at.filter((s) => s !== 'fed')); at = this.sidesAt(w.id); }
      // us and an enemy in one orbit is always a battle (whoever does not hold the world is the attacker)
      if (at.length > 1) { const foe = at.find((s) => s !== 'fed'); if (!this.battles.some((b) => b.world === w.id && b.kind === 'space')) this.startBattle('space', w.id, w.owner === foe ? 'fed' : foe, foe); continue; }
      const y = at[0], troops = y ? this.troopsOf(this.shipsAt(y, w.id)) > 0.05 : false;
      if (!w.owner) {
        if (troops) { w.claim = w.claim && w.claim.side === y ? { side: y, t: w.claim.t + dt } : { side: y, t: dt }; if (w.claim.t >= TROOPS.claim) this.take(w, y, 'claim'); }
        else w.claim = null;
      } else if (y && y !== 'fed' && y !== w.owner && troops && !this.battles.some((b) => b.world === w.id)) {
        // an enemy over a world not its own, troops aboard: on ours, a landing that waits for you; on another enemy's, resolved
        if ((w.landT += dt) >= TROOPS.aiLand) { w.landT = 0; if (w.owner === 'fed') this.startBattle('land', w.id, y); else this.clashLand(w, y); }
      } else w.landT = 0;
    }
    // (step 5) research at our labs; the Foundry's clearance on its own clock
    if (this.research) { const r = this.labRate('fed'); if (r > 0 && (this.research.left -= r * dt) <= 0) { this.clear.fed = this.research.to; this.research = null; this.events.push({ t: 'clearance', side: 'fed', level: this.clear.fed }); this.note(`Clearance ${this.clear.fed} granted: ${this.opensWords(this.clear.fed)}.`, { tone: 'good', kind: 'clearance' }); } }
    for (const s of this.foes) {     // (each enemy on the same clock)
      const F = CLEARANCE.foe, n = this.clear[s] + 1; if (this.out[s] || n > CLEARANCE.max || this.day < F.at[n] * (F.level[this.level] || 1)) continue;
      this.clear[s] = n; this.events.push({ t: 'clearance', side: s, level: n });
      const fresh = Object.entries(CLEARANCE.ships).filter(([, v]) => v === n).map(([c]) => SHIPS[`${s}_${c}`]).filter(Boolean).map((D) => D.name + 's');
      this.note(`Intelligence: ${theName(s)} has reached clearance ${n}${fresh.length ? `: ${listWords(fresh)} in its yards` : ''}.`, { tone: 'warn', kind: 'clearance' });
    }
    VGR.tick(this, dt);     // (step 4) the Vanguards in repair
    for (const s of this.foes) { const A = this.ai[s]; if (!this.out[s] && (A.t -= dt) <= 0) { A.t = AI.think; think(this, s); } }
    this.see();
  }

  // ---------------------------------------------------------------- (step 5) the Molt's way: they spread
  // a world the infestation cannot take hold on: a capital, a barracks or defences, its owner's troops in orbit, a team of ours
  garrisoned(w) {
    return !!w.owner && (!!w.capital || w.slots.includes('barracks') || w.slots.includes('defences') || this.troopsOf(this.shipsAt(w.owner, w.id)) > 0.05 || (w.owner === 'fed' && !!this.teams && VGR.waitingAt(this, w.id).length > 0));
  }
  // how many of the Molt's worlds touch it (counting MOLT.most at most), and the days until it rises at that pace
  moltNear(w) { return Math.min(MOLT.most, this.neighbours(w.id).filter((j) => this.worlds[j].owner === 'molt').length); }
  blightEta(w) { const n = this.moltNear(w); return n && !(w.owner && this.garrisoned(w)) && w.owner !== 'molt' ? Math.max(0, 1 - (w.blight || 0)) / (MOLT.spread * n) : Infinity; }
  spread(dt) {
    for (const w of this.worlds) {
      if (w.owner === 'molt') { w.blight = 0; continue; }
      const n = this.moltNear(w), b0 = w.blight || 0;
      if (!n) { if (b0) w.blight = Math.max(0, b0 - MOLT.fade * dt); continue; }
      if (w.owner && this.garrisoned(w)) { if (b0) w.blight = Math.max(0, b0 - MOLT.cleanse * dt); continue; }
      w.blight = Math.min(1, b0 + MOLT.spread * n * dt);
      if (w.blight >= 1 && !this.battles.some((b) => b.world === w.id)) this.rise(w);
    }
  }
  // full: an unclaimed world is the Molt's; on ours the tide rises (a landing for you); on another enemy's it is resolved
  rise(w) {
    w.blight = 0;
    if (!w.owner) return this.take(w, 'molt', 'spread');
    if (w.owner === 'fed') { const b = this.startBattle('land', w.id, 'molt', 'molt'); if (b) b.rise = MOLT.rise; this.note(`The Molt is rising on ${w.name}: the infestation has hatched under it.`, { world: w.id, tone: 'bad', kind: 'land' }); return; }
    const L = this.landingOf('molt', [], w, 0, 0, MOLT.rise);
    if (rand(this) < L.p) this.take(w, 'molt', 'spread');
    else { w.hurt = Math.min(this.garrison(w) - 1, w.hurt + L.A * 0.5); if (this._vis.has(w.id)) this.note(`The Molt rose on ${w.name}, ${theName(w.owner)}'s, and was put down.`, { world: w.id, tone: 'warn', kind: 'clash' }); }
  }

  // ---------------------------------------------------------------- the world's situation: pacified, or sites held by remnants
  // how fast a world of ours is being cleared: its garrison slowly, a barracks there and a Vanguard team on the ground faster
  sweepRate(w) { return w.owner === 'fed' && w.held > 0 ? PACIFY.base + (w.slots.includes('barracks') ? 1 : 0) + (this.teams && VGR.waitingAt(this, w.id).length ? 1 : 0) : 0; }
  sweepEta(w) { const r = this.sweepRate(w); return r ? Math.max(0, PACIFY.days - (w.sweep || 0)) / r : Infinity; }
  // the first slot a held site takes (they are the last of its slots)
  freeSlots(w) { return w.size - (w.owner === 'fed' ? (w.held || 0) : 0); }
  pacify(dt) {
    for (const w of this.worlds) {
      if (!(w.held > 0)) continue;
      if (w.owner !== 'fed') { w.held = 0; w.sweep = 0; continue; }
      const r = this.sweepRate(w); if (!r) continue;
      if ((w.sweep = (w.sweep || 0) + r * dt) >= PACIFY.days) { w.sweep = 0; this.clearSite(w, 'map'); }
    }
  }
  // a held site taken back (by the sweep on the map, or in the base): one fewer; none left, the world is pacified
  clearSite(w, how = 'map') {
    if (!(w.held > 0)) return;
    w.held--; const by = theName(w.heldBy || this.foes[0]);
    if (w.held > 0) this.note(`A site on ${w.name} is cleared of ${by}'s remnants${how === 'base' ? ' by the base' : ''}: ${w.held} still held.`, { world: w.id, tone: 'good', kind: 'built' });
    else { w.heldBy = null; this.note(`${w.name} is pacified: the last of ${by}'s remnants are gone, and it pays in full.`, { world: w.id, tone: 'good', kind: 'taken' }); }
  }
  // remnants on a world of ours: n sites held by side (the last of its slots: what stood there is lost)
  unrest(w, n, side) {
    const k = Math.max(0, Math.min(w.size, Math.max(w.held || 0, n))); if (!k) return;
    w.held = k; w.heldBy = side; w.sweep = 0;
    for (let i = w.size - k; i < w.size; i++) w.slots[i] = null;
    if (w.gBuild && w.gBuild.slot >= w.size - k) { this.credits.fed += w.gBuild.paid || 0; w.gBuild = null; }
  }

  // ---------------------------------------------------------------- (step 5) the Talon's way: they raid
  // a raid fleet at its target: a station of ours is a raid that waits for you; another enemy's station is resolved at once;
  // a world with none is looted. Then they make for home.
  raidAt(f, w) {
    const own = w.owner;
    if (!own || own === f.side) return this.raidHome(f);
    if (own === 'fed' && w.station > 0) { const b = this.startBattle('space', w.id, f.side, f.side); if (b) b.raid = true; return; }
    if (w.station > 0) {
      const V = this.stationGuns(w), S = this.listAt(f.side, w.id);
      const r = spaceResolve({ seed: 1 + Math.floor(rand(this) * 999983), a: { faction: own, ships: V.map((key) => ({ key, hull: 1 })) }, b: { faction: f.side, ships: S.map((s) => ({ key: s.key, hull: s.hull })) } });
      this.losses(w.id, f.side, r.b, [], S);
      if (r.winner === 'b') { w.station = Math.max(0, w.station - 1); this.loot(w, f.side); }
      if (this.F(f.id)) this.raidHome(f);
      return;
    }
    this.loot(w, f.side); this.raidHome(f);
  }
  // what a raid takes: credits (as far as the owner has them) and people (the garrison down a while)
  loot(w, side, fought = false) {
    const own = w.owner, take = Math.max(0, Math.floor(Math.min(this.credits[own] || 0, RAID.take.base + this.incomeOf(w) * RAID.take.days)));
    this.credits[own] -= take; this.credits[side] = (this.credits[side] || 0) + take;
    const hurt = Math.max(0, Math.min(this.garrison(w) - 1, RAID.hurt)); w.hurt += hurt;
    this.events.push({ t: 'raid', world: w.id, side, from: own, take });
    if (own === 'fed') this.note(`${cap1(adjOf(side))} raiders ${fought ? `broke through at ${w.name}` : `hit ${w.name} and were gone before anyone came`}: ${take} credits taken, and some of its people (the garrison is down ${Math.round(hurt)}).`, { world: w.id, tone: 'bad', kind: 'raid' });
    else if (this._vis.has(w.id)) this.note(`${cap1(adjOf(side))} raiders hit ${w.name}, ${theName(own)}'s.`, { world: w.id, tone: 'warn', kind: 'clash' });
    return take;
  }
  // the raiders make for the nearest world of their own (they join what rests there)
  raidHome(f) {
    if (!f.raid) f.raid = { to: null, stage: 'home' }; f.raid.stage = 'home';
    const from = f.at != null ? f.at : f.lane ? f.lane.to : null; if (from == null) return;
    let best = null, bd = Infinity; for (const w of this.holds(f.side)) { const d = w.id === from ? 0 : this.routeDays(from, w.id); if (d < bd) { bd = d; best = w.id; } }
    if (best != null && best !== from) this.move(f.id, best);
  }

  // ---------------------------------------------------------------- fleets
  mkFleet(side, at, ships) {
    this.n[side] = (this.n[side] || 0) + 1;
    const f = { id: this.nid++, side, name: side === 'fed' ? `${ORD(this.n[side])} Fleet` : `${SIDE[side].fleet || 'Column'} ${this.n[side] * 3 + 1}`, ships, at, lane: null, path: [], from: at };
    this.fleets.push(f); return f;
  }
  // (the station's guide, section 9 item 6) a station's guard: its own small ships, in its orbit for good (config.js GUARD)
  guardOf(w) { return this.fleets.find((f) => f.guard === w.id) || null; }
  // (the station's guide, section 9 item 9) a station of ours at level 5 is its type's great work
  greatOf(w) { return w && w.owner === 'fed' && w.station >= 5 && w.stype ? w.stype : null; }
  guardWant(w) { return w.owner === 'fed' && w.station > 0 ? stationGuard(Math.min(5, w.station + (w.stype === 'fortress' ? 1 : 0))) : []; }     // (a Fortress's guard is a level up)
  // the next ship the guard is short of (its level's list, against what it has), or null
  guardNext(w) {
    const f = this.guardOf(w), have = f ? f.ships.map((s) => s.key) : [];
    for (const k of this.guardWant(w)) { const i = have.indexOf(k); if (i < 0) return k; have.splice(i, 1); }
    return null;
  }
  guardEta(w) { return this.guardNext(w) ? Math.max(0, GUARD.every - (w.guardT || 0)) : Infinity; }
  mkGuard(w, keys) {
    const f = { id: this.nid++, side: 'fed', name: `${w.name} Guard`, ships: keys.map((key) => ({ key, hull: 1, troops: 0 })), at: w.id, lane: null, path: [], from: w.id, guard: w.id };
    this.fleets.push(f); return f;
  }
  guardTick(w, dt, blockaded) {
    const f = this.guardOf(w);
    if (!(w.owner === 'fed' && w.station > 0)) { if (f) this.drop(f); w.guardT = 0; return; }     // (the station gone, or the world lost: its guard with it)
    if (blockaded) return;
    const k = this.guardNext(w); if (!k) { w.guardT = 0; return; }
    if ((w.guardT = (w.guardT || 0) + dt) < GUARD.every - 1e-9) return;
    w.guardT = 0; if (f) f.ships.push({ key: k, hull: 1, troops: 0 }); else this.mkGuard(w, [k]);
    this.events.push({ t: 'built', world: w.id, what: k, guard: true });
  }
  // (the station's guide, item 6) ships launched from a played station's slip: a fleet of ours at its world
  launched(wid, keys) {
    const w = this.worlds[wid], ships = keys.filter((k) => SHIPS[k]).map((key) => ({ key, hull: 1, troops: 0 })); if (!w || !ships.length) return null;
    const rest = this.fleetsAt('fed', wid).find((f) => !f.path.length && !f.lane && f.guard == null);
    if (rest) rest.ships.push(...ships); const f = rest || this.mkFleet('fed', wid, ships);
    this.note(`Launched from the slip at ${w.name}: ${countWords(keys)}.`, { world: wid, tone: 'good', kind: 'built' });
    return f;
  }
  // a fleet goes: joined to `heir`, or lost (its Vanguard teams go with the heir, or get back on their own: js/warmap/vanguards.js)
  drop(f, heir = null) { if (f.side === 'fed' && this.teams) VGR.fleetGone(this, f, heir); this.fleets = this.fleets.filter((x) => x !== f); }
  // send a fleet to a world; on a lane, it finishes the hop it is on (or turns back, if the way is back)
  move(fid, to) {
    const f = this.F(fid); if (!f || this.over || to == null || !this.worlds[to] || this.held(f) || f.guard != null) return false;     // (a station's guard stays with it)
    if (f.lane) {
      const a = this.route(f.lane.to, to), b = this.route(f.lane.from, to);
      const da = a ? f.lane.days - f.lane.t + this.routeDaysOf(f.lane.to, a) : Infinity, db = b ? f.lane.t + this.routeDaysOf(f.lane.from, b) : Infinity;
      if (db < da) { f.lane = { from: f.lane.to, to: f.lane.from, t: f.lane.days - f.lane.t, days: f.lane.days }; f.path = b; } else f.path = a || [];
      return true;
    }
    if (f.at === to) { f.path = []; return true; }
    const r = this.route(f.at, to); if (!r) return false;
    f.path = r; this.hop(f); return true;
  }
  routeDaysOf(a, r) { let n = 0, p = a; for (const q of r) { n += this.laneDays(p, q); p = q; } return n; }
  hop(f) {
    if (!f.path.length || f.at == null) return;
    const to = f.path.shift(), d = this.laneDays(f.at, to), gate = f.side === 'fed' && (this.greatOf(this.worlds[f.at]) === 'harbour' || this.greatOf(this.worlds[to]) === 'harbour') ? STYPE.great.gate : 1;     // (a jump gate of ours at either end)
    f.from = f.at; f.lane = { from: f.at, to, t: 0, days: d * gate / this.speedOf(f) }; f.at = null;
  }
  // (FEEDBACK.md, 1 December 2026: "enemies somehow bypass allies in space, if they're moving along the same supply line that
  // shouldn't happen") NOTHING PASSES THROUGH AN ENEMY FLEET. Two fleets of sides at war on one lane meet, coming at each other
  // or one catching the other up: both stop at the nearer end of the lane and fight it out in that orbit (a battle when we are
  // one of them, a clash between enemies), as if they had arrived there together.
  meetOnLanes() {
    const lp = this._lp || (this._lp = new Map()), pos = (f) => Math.min(1, f.lane.t / f.lane.days), by = new Map();
    for (const f of this.fleets) if (f.lane && f.ships.length) { const k = Math.min(f.lane.from, f.lane.to) * 4096 + Math.max(f.lane.from, f.lane.to); if (!by.has(k)) by.set(k, []); by.get(k).push(f); }     // (only fleets on one lane can meet)
    for (const on of by.values()) if (on.length > 1 && new Set(on.map((f) => f.side)).size > 1) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j]; if (!a.lane || !b.lane || a.side === b.side) continue;     // (either may have met another this step)
      const same = a.lane.from === b.lane.from && a.lane.to === b.lane.to, rev = a.lane.from === b.lane.to && a.lane.to === b.lane.from; if (!same && !rev) continue;
      const pa = pos(a), pb = rev ? 1 - pos(b) : pos(b);     // (both measured from a's start)
      const was = lp.get(a.id), wbs = lp.get(b.id), qa = was && was.l === `${a.lane.from}>${a.lane.to}` ? was.p : null, qb0 = wbs && wbs.l === `${b.lane.from}>${b.lane.to}` ? wbs.p : null, qb = qb0 == null ? null : rev ? 1 - qb0 : qb0;
      const met = rev ? pa >= pb : Math.abs(pa - pb) < 0.01 || (qa != null && qb != null && Math.sign(qa - qb) !== Math.sign(pa - pb));
      if (!met) continue;
      const near = (pa + pb) / 2 < 0.5 ? a.lane.from : a.lane.to, from = a.lane.from === near ? a.lane.to : a.lane.from;
      for (const f of [a, b]) { f.from = f.lane.from; f.at = near; f.lane = null; f.path = []; lp.delete(f.id); this.events.push({ t: 'arrive', fleet: f.id, world: near, side: f.side }); }
      if (a.side === 'fed' || b.side === 'fed') { const [us, them] = a.side === 'fed' ? [a, b] : [b, a]; this.note(`${us.name} met ${them.name} on the lane from ${this.worlds[from].name}: neither passes the other. They fight it out over ${this.worlds[near].name}.`, { world: near, tone: 'bad' }); }
    }
    for (const f of this.fleets) if (f.lane) lp.set(f.id, { l: `${f.lane.from}>${f.lane.to}`, p: pos(f) }); else lp.delete(f.id);
  }
  arrive(f) {
    const w = f.lane.to; f.from = f.lane.from; f.at = w; f.lane = null;
    this.events.push({ t: 'arrive', fleet: f.id, world: w, side: f.side });
    if (this.hostileAt(f.side, w).length) {
      f.path = []; for (const o of this.fleetsAt(f.side, w)) o.path = [];
      // us and an enemy: a battle now; enemies only: they fight it out in the tick (clash)
      const S = this.sidesAt(w); if (S.includes('fed')) { const foe = f.side === 'fed' ? S.find((s) => s !== 'fed') : f.side, b = this.startBattle('space', w, f.side, foe); if (b && f.raid && f.raid.to === w && this.worlds[w].owner === 'fed' && this.worlds[w].station > 0) b.raid = true; }
      return;
    }
    if (f.path.length) { this.hop(f); return; }
    if (f.raid && f.raid.stage === 'out' && f.raid.to === w) { this.raidAt(f, this.worlds[w]); return; }     // (step 5) the Talon's raid, there
    // come to rest: join a fleet of ours already resting here
    const rest = this.fleetsAt(f.side, w).find((o) => o !== f && !o.path.length && o.guard == null);
    if (rest) { rest.ships.push(...f.ships); this.drop(f, rest); }
  }
  split(fid, idx) {
    const f = this.F(fid); if (!f || f.at == null || this.held(f) || f.guard != null || !idx.length || idx.length >= f.ships.length) return null;
    const take = new Set(idx), ships = f.ships.filter((_, i) => take.has(i)); f.ships = f.ships.filter((_, i) => !take.has(i));
    return this.mkFleet(f.side, f.at, ships);
  }
  merge(fid, into) { const f = this.F(fid), g = this.F(into); if (!f || !g || f === g || f.at == null || f.at !== g.at || f.side !== g.side || f.guard != null || g.guard != null) return false; g.ships.push(...f.ships); this.drop(f, g); return true; }

  // ---------------------------------------------------------------- building
  canQueue(wid, key, side = 'fed') {
    const w = this.worlds[wid], D = SHIPS[key]; if (!w || !D || w.owner !== side || D.faction !== SIDE[side].faction) return { ok: false, why: 'Not here.' };
    const c = clsOf(key), cost = this.shipCost(w, key);
    if ((CLEARANCE.ships[c] || 9) > this.clear[side]) return { ok: false, why: `Needs clearance ${CLEARANCE.ships[c]}.`, cost, clearance: CLEARANCE.ships[c] };
    if (w.station < (STATION.needs[c] || 9)) return { ok: false, why: `Needs a level ${STATION.needs[c]} station.`, cost };
    if (side === 'fed' && STYPE.fleet.includes(c) && w.stype !== 'shipyard') return { ok: false, why: 'Fleet ships are built at a Shipyard.', cost, shipyard: true };     // (the station's guide: the slip)
    if (c === 'transport' && !w.slots.includes('barracks')) return { ok: false, why: 'Needs a barracks on the ground.', cost };
    if (w.yard.length >= 4) return { ok: false, why: 'The yard\'s queue is full.', cost };
    if (this.used(side) + (CAP.cls[c] || 0) > this.cap(side)) return { ok: false, why: 'Over the fleet cap.', cost };
    if (this.credits[side] < cost) return { ok: false, why: 'Not enough credits.', cost };
    return { ok: true, cost, days: BUILD_DAYS[c] };
  }
  queueShip(wid, key, side = 'fed') {
    const q = this.canQueue(wid, key, side); if (!q.ok) return false;
    const w = this.worlds[wid], c = clsOf(key), slip = this.greatOf(w) === 'shipyard' && STYPE.fleet.includes(c) ? STYPE.great.slip : 1;     // (the great slip)
    this.credits[side] -= q.cost; w.yard.push({ key, left: BUILD_DAYS[c] * slip, paid: q.cost }); return true;
  }
  cancelShip(wid, i, side = 'fed') { const w = this.worlds[wid]; if (!w || w.owner !== side || !w.yard[i]) return false; this.credits[side] += w.yard[i].paid || 0; w.yard.splice(i, 1); return true; }
  shipDone(w, q) {
    const side = w.owner, s = { key: q.key, hull: 1, troops: 0 };
    if (TROOPS.carry[q.key] && (side !== 'fed' || w.slots.includes('barracks'))) s.troops = TROOPS.carry[q.key];
    const rest = this.fleetsAt(side, w.id).find((f) => !f.path.length && !f.lane && f.guard == null);
    if (rest) rest.ships.push(s); else this.mkFleet(side, w.id, [s]);
    this.events.push({ t: 'built', world: w.id, what: q.key });
    if (side === 'fed') this.note(`A ${shipName(q.key).toLowerCase()} is ready at ${w.name}.`, { world: w.id, kind: 'built' });
  }
  canRaise(wid, side = 'fed') {
    const w = this.worlds[wid]; if (!w || w.owner !== side) return { ok: false, why: 'Not yours.' };
    if (w.post && w.post.orbit) return { ok: false, why: 'Grown in the station game: open the station.' };     // (Ramzies: a station you have played follows the station game)
    if (w.station >= 5) return { ok: false, why: 'The station is at its highest level.' };
    if (w.sBuild) return { ok: false, why: 'Already being raised.' };
    const to = w.station + 1, cost = STATION.cost[to];
    if (to > this.clear[side] + CLEARANCE.stationOver) return { ok: false, why: `Needs clearance ${to - CLEARANCE.stationOver}.`, cost, to, days: STATION.days[to] };
    if (this.credits[side] < cost) return { ok: false, why: 'Not enough credits.', cost, to, days: STATION.days[to] };
    return { ok: true, cost, to, days: STATION.days[to] };
  }
  // (the station's guide) a new station of ours is built for a job: `stype` (a Fortress if none is said)
  raiseStation(wid, side = 'fed', stype = null) { const q = this.canRaise(wid, side); if (!q.ok) return false; const w = this.worlds[wid]; this.credits[side] -= q.cost; w.sBuild = { to: q.to, left: q.days, paid: q.cost, ...(side === 'fed' && w.station === 0 ? { stype: STYPE.names[stype] ? stype : 'fortress' } : {}) }; return true; }
  // a refit of a station of ours to another type: credits by its level, days; the station keeps working meanwhile
  canRefit(wid, stype) {
    const w = this.worlds[wid]; if (!w || w.owner !== 'fed' || !(w.station > 0)) return { ok: false, why: 'No station of ours.' };
    if (!STYPE.names[stype] || stype === w.stype) return { ok: false, why: '' };
    if (w.sBuild) return { ok: false, why: 'The station is already at work.' };
    const cost = STYPE.refit.cost * w.station, days = STYPE.refit.days;
    if (this.credits.fed < cost) return { ok: false, why: 'Not enough credits.', cost, days };
    return { ok: true, cost, days };
  }
  refitStation(wid, stype) { const q = this.canRefit(wid, stype); if (!q.ok) return false; const w = this.worlds[wid]; this.credits.fed -= q.cost; w.sBuild = { to: w.station, left: q.days, paid: q.cost, stype, refit: true }; return true; }
  canBuild(wid, slot, kind, side = 'fed') {
    const w = this.worlds[wid], G = GROUND[kind]; if (!w || !G || w.owner !== side) return { ok: false, why: 'Not yours.' };
    if (G.later) return { ok: false, why: 'Comes later.' };
    if ((CLEARANCE.ground[kind] || 1) > this.clear[side]) return { ok: false, why: `Needs clearance ${CLEARANCE.ground[kind]}.`, cost: G.cost, days: G.days };
    if (!(slot >= 0 && slot < w.size) || w.slots[slot]) return { ok: false, why: 'That slot is taken.' };
    if (slot >= this.freeSlots(w)) return { ok: false, why: `Held by ${theName(w.heldBy)}'s remnants: clear it first.` };
    if (w.gBuild) return { ok: false, why: 'Something is already being built here.' };
    if (kind === 'barracks' && w.slots.includes('barracks')) return { ok: false, why: 'One barracks a world.' };
    if (this.credits[side] < G.cost) return { ok: false, why: 'Not enough credits.', cost: G.cost, days: G.days };
    return { ok: true, cost: G.cost, days: G.days };
  }
  buildGround(wid, slot, kind, side = 'fed') { const q = this.canBuild(wid, slot, kind, side); if (!q.ok) return false; this.credits[side] -= q.cost; this.worlds[wid].gBuild = { slot, kind, left: q.days, paid: q.cost }; return true; }
  cancelGround(wid, side = 'fed') { const w = this.worlds[wid]; if (!w || w.owner !== side || !w.gBuild) return false; this.credits[side] += w.gBuild.paid || 0; w.gBuild = null; return true; }
  cancelStation(wid, side = 'fed') { const w = this.worlds[wid]; if (!w || w.owner !== side || !w.sBuild) return false; this.credits[side] += w.sBuild.paid || 0; w.sBuild = null; return true; }

  // ---------------------------------------------------------------- worlds changing hands
  take(w, side, how) {
    const was = w.owner, posts = w.post ? { base: !!w.post.base, orbit: !!w.post.orbit } : null; w.owner = side; w.claim = null; w.landT = 0; w.hurt = 0; w.stype = null;
    const gd = this.guardOf(w); if (gd) this.drop(gd); w.guardT = 0;     // (its station's guard is lost with it)
    w.yard = []; w.sBuild = null; w.gBuild = null; w.post = { base: null, orbit: null };     // its base and station are lost with it
    if (was) { w.station = Math.max(0, w.station - 1); w.slots = w.slots.map((k) => (k === 'defences' ? null : k)); }
    if (side === 'fed' && w.station > 0) w.stype = 'fortress';     // (a station taken: a Fortress until refitted)
    this.events.push({ t: 'owner', world: w.id, side, was, posts });
    w.held = 0; w.heldBy = null; w.sweep = 0;
    if (side === 'fed' && was && how !== 'claim') this.unrest(w, Math.ceil(w.size * PACIFY.share), was);     // (taken in a landing: not pacified yet)
    if (side === 'fed') this.note(how === 'claim' ? `${w.name} is ours: claimed.` : `${w.name} is ours: taken from ${theName(was)}${w.held ? `; ${w.held} of its site${w.held > 1 ? 's are' : ' is'} still held by their remnants` : ''}.`, { world: w.id, tone: 'good', kind: 'taken' });
    else if (was === 'fed') { this.note(`${w.name} has fallen to ${theName(side)}.`, { world: w.id, tone: 'bad', kind: 'lost' }); if (this.teams) VGR.worldLost(this, w); }
    else if (this._vis.has(w.id)) this.note(how === 'spread' ? `${cap1(theName(side))} ${was ? `rose on ${w.name}, ${theName(was)}'s, and took it` : `has spread to ${w.name}`}.` : was ? `${cap1(theName(side))} has taken ${w.name} from ${theName(was)}.` : `${cap1(theName(side))} has claimed ${w.name}.`, { world: w.id, tone: 'warn', kind: 'claim' });
    w.blight = 0;
    // (step 5) a Foundry forge taken: its plans raise our clearance at once (once a forge)
    if (w.key && side === 'fed' && !w.keyTaken) {
      w.keyTaken = true;
      if (this.clear.fed < CLEARANCE.max) {
        this.clear.fed++; if (this.research && this.research.to <= this.clear.fed) { this.credits.fed += this.research.paid || 0; this.research = null; }
        this.events.push({ t: 'clearance', side: 'fed', level: this.clear.fed });
        this.note(`The forge at ${w.name} is ours, and its plans with it: clearance ${this.clear.fed}, ${this.opensWords(this.clear.fed)}.`, { world: w.id, tone: 'good', kind: 'clearance' });
      }
    }
    if (w.capital && w.capital !== side) { if (w.capital === 'fed') this.end(side, w); else this.knockOut(w.capital, side, w); }
  }
  // (step 5) an enemy's capital has fallen (to us, or to another enemy): it is out of the war. Its fleets are gone, its
  // worlds anyone's to claim; the last one out, the war is won
  knockOut(s, by, w) {
    if (this.out[s] || !this.foes.includes(s)) return;
    if (this.foes.every((x) => x === s || this.out[x])) { this.out[s] = { day: this.day, by }; return this.end('fed', w, s); }
    this.out[s] = { day: this.day, by };
    for (const f of this.fleets.filter((x) => x.side === s)) this.drop(f);
    this.battles = this.battles.filter((b) => b.foe !== s && b.attacker !== s);
    for (const x of this.worlds) if (x.owner === s && x !== w) { const posts = { base: !!(x.post && x.post.base), orbit: !!(x.post && x.post.orbit) }; Object.assign(x, { owner: null, claim: null, landT: 0, yard: [], sBuild: null, gBuild: null, hurt: 0 }); x.station = Math.max(0, x.station - 1); this.events.push({ t: 'owner', world: x.id, side: null, was: s, posts }); }
    this.events.push({ t: 'out', side: s, by });
    this.note(`${w.name} has fallen to ${by === 'fed' ? 'us' : theName(by)}: ${theName(s)} is out of the war. Its worlds are anyone's to claim.`, { world: w.id, tone: by === 'fed' ? 'good' : 'warn', kind: 'over' });
  }
  end(winner, w, last = null) {
    if (this.over) return;
    this.over = { winner, day: this.day, world: w ? w.id : null };
    this.battles = [];
    this.events.push({ t: 'over', winner });
    const them = last || this.foes[0];
    this.note(winner === 'fed' ? `${w.name} is taken. ${cap1(theName(them))}'s war is over.` : `${w.name} has fallen. The war is lost.`, { world: w && w.id, tone: winner === 'fed' ? 'good' : 'bad', kind: 'over' });
  }

  // ---------------------------------------------------------------- battles
  startBattle(kind, world, attacker, foe = null) {
    if (this.battles.some((b) => b.world === world && b.kind === kind)) return null;
    const own = this.worlds[world].owner;
    const b = { id: this.nid++, kind, world, attacker, foe: foe || (attacker !== 'fed' ? attacker : own), day: this.day, seed: 1 + Math.floor(rand(this) * 999983) };
    if (kind === 'land') b.def = own;
    if (kind === 'land' && this.teams) { const w = this.worlds[world], ts = attacker === 'fed' || !(w.post && w.post.base) ? VGR.teamsAt(this, world) : []; b.team = ts.length ? ts[0].id : null; }     // (piece 2)
    this.battles.push(b); this.events.push({ t: 'battle', battle: b.id, world, kind });
    return b;
  }
  B(id) { return this.battles.find((b) => b.id === id) || null; }
  // who is in it: for a space battle, every ship of ours and of the enemy in it at the world
  sides(b) { return { fed: this.listAt('fed', b.world), foe: this.listAt(b.foe, b.world) }; }
  listAt(side, w) { return this.fleetsAt(side, w).flatMap((f) => f.ships.map((s, i) => ({ fleet: f.id, i, key: s.key, hull: s.hull }))); }
  // (step 3) the station over a world fights for its owner: its guns, as its side's ships, for the resolve
  stationGuns(w) {
    if (!(w.owner && w.station > 0)) return [];
    const O = w.owner === 'fed' && w.post && w.post.orbit, up = w.owner === 'fed' && w.stype === 'fortress' ? 1 : 0;     // (a Fortress: a level up)
    let list = O && O.def ? this.gunsOf(O.def, O.hurt || 0) : STATION.guns[Math.min(5, w.station + up)] || [];
    if (this.greatOf(w) === 'fortress') list = [...list, ...list];     // (the bastion: its guns twice over)
    return list.map((c) => `${w.owner}_${c}`).filter((k) => SHIPS[k]);
  }
  // (the station's guide, section 9) a station played in the station game: its own defences (config.js STATION.part), as ships
  gunsOf(def, hurt = 0) { return defShips(def, hurt); }     // (js/orbit/defence.js: the station game's raids weigh it the same way)
  // what the resolve weighs: each side's ships at the world, then its station's guns
  fighters(b) {
    const S = this.sides(b), w = this.worlds[b.world], V = { fed: [], foe: [] };
    if (w.owner === 'fed') V.fed = this.stationGuns(w); else if (w.owner && w.owner === b.foe) V.foe = this.stationGuns(w);
    const list = (k) => [...S[k].map((s) => ({ key: s.key, hull: s.hull })), ...V[k].map((key) => ({ key, hull: 1 }))];
    return { a: { faction: 'fed', ships: list('fed') }, b: { faction: b.foe, ships: list('foe') }, V };
  }
  // the landing's strengths: the troops going down and the fleet overhead's guns against the garrison
  // (step 4, piece 2) and the Vanguard team in it: going down with our troops, or holding the world with its garrison
  // (step 5) and the Molt's tide, rising out of the ground (b.rise)
  landing(b) { const v = VGR.landStrength(this.landTeam(b)); return this.landingOf(b.attacker, this.shipsAt(b.attacker, b.world), this.worlds[b.world], b.attacker === 'fed' ? v : 0, b.attacker === 'fed' ? 0 : v, b.rise || 0); }
  // what these ships would bring down on world w (also how the Foundry and the test bot weigh a landing before they go);
  // vgA, vgD: a Vanguard team's strength on either side; rise: (step 5) the Molt's tide coming up out of the ground
  landingOf(att, ships, w, vgA = 0, vgD = 0, rise = 0) {
    const troops = this.troopsOf(ships), warships = this.value(ships.filter((s) => isWarship(s.key) && !(TROOPS.carry[s.key] && att === 'fed')));
    const t = troops * TROOPS.company, support = Math.min(warships / TROOPS.support.per, TROOPS.support.max * t);
    const A = t + support + vgA + rise, D = this.garrison(w) + vgD;
    return { troops, A, D, support, rise, vg: vgA || vgD, p: A > 0 ? 1 / (1 + Math.pow(D / A, TROOPS.odds)) : 0 };
  }
  // (piece 2) a landing's Vanguard team: chosen when it begins (ours going down; ours holding a world without a base, where
  // the base's own wave is the fight), changed in the landing panel; null: troops only
  landTeam(b) { const t = b && b.team != null && this.teams ? this.teams.find((x) => x.id === b.team) : null; return t && VGR.fitOf(t).length ? t : null; }
  setLandTeam(bid, teamId) {
    const b = this.B(bid); if (!b || b.kind !== 'land' || b.attacker !== 'fed') return false;
    if (teamId == null) { b.team = null; return true; }
    if (!VGR.teamsAt(this, b.world).some((t) => t.id === teamId)) return false;
    b.team = teamId; return true;
  }
  // the odds of a space battle, from the resolve run on other seeds than the one that will decide it
  odds(b, n = 9) {
    if (b.kind === 'land') { const L = this.landing(b), p = b.attacker === 'fed' ? L.p : 1 - L.p; return { win: p, n: 1 }; }
    const X = this.fighters(b); let win = 0, lostA = 0, lostB = 0;
    for (let i = 0; i < n; i++) {
      const r = spaceResolve({ seed: b.seed * 31 + 7 * i + 1, a: X.a, b: X.b });
      if (r.winner === 'a') win++; else if (r.winner == null) win += 0.5;
      lostA += Math.max(0, r.a.lost.length - X.V.fed.length); lostB += Math.max(0, r.b.lost.length - X.V.foe.length);     // (the station's guns soak losses first)
    }
    return { win: win / n, lostFed: lostA / n, lostFoe: lostB / n, n };
  }
  // (left: a landing fought part-way in another game and left, the share of the attack still standing; FOB Commander's wave)
  resolveBattle(id, left = 1) {
    const b = this.B(id); if (!b) return null;
    if (b.kind === 'land') { const L = this.landing(b), A = L.A * Math.max(0, Math.min(1, left)), p = left >= 1 ? L.p : A > 0 ? 1 / (1 + Math.pow(L.D / A, TROOPS.odds)) : 0; return this.applyLand(id, rand(this) < p); }
    const X = this.fighters(b), r = spaceResolve({ seed: b.seed, a: X.a, b: X.b });
    return this.applySpace(id, r, 'resolved', null, X.V);
  }
  // a space battle's result (the resolve's, or the fleet battle's own b.result()), side a ours: what is left of each
  // fleet goes back to the map; the loser's survivors pull back
  // (V: the station's guns the resolve counted, by side: they took the first losses of their kind, and are not ships)
  applySpace(id, r, how = 'resolved', est = null, V = null) {
    const b = this.B(id); if (!b) return null;
    const w = this.worlds[b.world], S = this.sides(b), was = this.fleetsAt('fed', w.id).map((f) => ({ id: f.id, name: f.name, n: f.ships.length })), lost = { fed: this.losses(w.id, 'fed', r.a, (V && V.fed) || [], S.fed), foe: this.losses(w.id, b.foe, r.b, (V && V.foe) || [], S.foe) };
    this.battles = this.battles.filter((x) => x !== b);
    const winner = r.winner === 'a' ? 'fed' : r.winner === 'b' ? b.foe : null, loser = winner ? (winner === 'fed' ? b.foe : 'fed') : b.attacker;
    if (this.shipsAt(loser, w.id).length) this.retreat(loser, w.id, false, !!b.raid);     // (a raid's raiders go home, win or lose: the station's guard stays)
    // (step 5) a raid the raiders won: they take what they came for, and go
    if (b.raid && winner === b.foe && w.owner === 'fed') { this.loot(w, b.foe, true); for (const f of this.fleetsAt(b.foe, w.id)) this.raidHome(f); }
    // the station over the world, on the side that lost: crippled, a level down (one played in the station game keeps the
    // damage, for when it is next opened)
    // (a fought battle with the station in it says what became of it itself, in r.station: the mode writes that back)
    if ((w.owner === 'fed' || w.owner === b.foe) && w.station > 0 && !r.station && winner && winner !== w.owner && !b.raid) {     // (raiders take, and go: the station stands)
      if (w.post && w.post.orbit) w.post.orbit.hurt = (w.post.orbit.hurt || 0) + 1; else w.station = Math.max(0, w.station - 1);
      if (w.owner === 'fed' || this._vis.has(w.id)) this.note(`The station at ${w.name} is crippled${w.post && w.post.orbit ? ': open it to mend it' : `: level ${w.station} now`}.`, { world: w.id, tone: w.owner === 'fed' ? 'bad' : 'good', kind: 'battle' });
    }
    const out = { kind: 'space', world: w.id, foe: b.foe, winner, lost, how, est, fleets: this.chronicle(w, 'space', winner === 'fed', b.foe, was) };
    this.events.push({ t: 'result', ...out });
    // fought, it says how it went against the resolve (docs/vision/war-map.md section 5: feedback for good play)
    const vs = how === 'played' && est != null ? ` Resolved, it would have cost about ${Math.round(est)} ship${Math.round(est) === 1 ? '' : 's'}; you lost ${lost.fed.length}.` : '';
    this.note(`Battle at ${w.name}: ${winner === 'fed' ? 'won' : winner ? 'lost' : 'no winner'}${how === 'resolved' ? ' (resolved)' : ' (fought)'}. We lost ${countWords(lost.fed)}; ${theName(b.foe)} lost ${countWords(lost.foe)}.${vs}`, { world: w.id, tone: winner === 'fed' ? 'good' : 'bad', kind: 'battle' });
    return out;
  }
  // what a side lost in a battle at world wid, by the resolve's (or the fleet battle's) result for it (res: { left, lost });
  // v: the station's guns it counted (they take the first losses of their kind, and are not ships); list: its ships there
  // as listAt gives them. Its ships' hulls are set to what is left; the lost come off their fleets. Returns the lost keys.
  losses(wid, side, res, v, list) {
    const n = (arr, key) => arr.reduce((a, x) => a + ((x && x.key) === key || x === key ? 1 : 0), 0), lost = [];
    const left = [...(res && res.left ? res.left : [])], gone = (res && res.lost) || [], dead = new Set();
    for (const key of new Set([...list.map((e) => e.key), ...v])) {
      const vk = n(v, key), lk = n(gone, key), vLost = Math.min(vk, lk); let vLeft = vk - vLost;
      for (let i = left.length - 1; i >= 0 && vLeft > 0; i--) if (left[i].key === key) { left.splice(i, 1); vLeft--; }     // the station's guns still standing
      const reals = list.filter((e) => e.key === key).map((e) => this.F(e.fleet).ships[e.i]).sort((p, q) => p.hull - q.hull), rest = left.filter((x) => x.key === key);
      reals.forEach((s, j) => { if (j < lk - vLost) { dead.add(s); lost.push(key); } else { const L = rest[j - (lk - vLost)]; if (L) s.hull = Math.max(0.01, Math.min(1, L.hull)); } });
    }
    for (const f of this.fleetsAt(side, wid)) { f.ships = f.ships.filter((s) => !dead.has(s)); if (!f.ships.length) this.drop(f); }
    return lost;
  }
  // (step 5) two enemies in one orbit (the world's owner, if it is one of them, and another): resolved at once, never
  // played; the loser pulls back, the world's station is crippled if its side lost. Said in the log if we can see it.
  clash(w, list) {
    const a = list.includes(w.owner) ? w.owner : list[0], b = list.find((s) => s !== a);
    const SA = this.listAt(a, w.id), SB = this.listAt(b, w.id), VA = w.owner === a ? this.stationGuns(w) : [];
    const r = spaceResolve({ seed: 1 + Math.floor(rand(this) * 999983), a: { faction: a, ships: [...SA.map((s) => ({ key: s.key, hull: s.hull })), ...VA.map((key) => ({ key, hull: 1 }))] }, b: { faction: b, ships: SB.map((s) => ({ key: s.key, hull: s.hull })) } });
    const lostA = this.losses(w.id, a, r.a, VA, SA), lostB = this.losses(w.id, b, r.b, [], SB);
    const winner = r.winner === 'a' ? a : r.winner === 'b' ? b : null, loser = winner === a ? b : a;
    if (this.shipsAt(loser, w.id).length) this.retreat(loser, w.id, false);
    if (!winner && this.shipsAt(b, w.id).length) this.retreat(b, w.id, false);     // (no winner: the newcomer goes)
    if (w.owner === a && winner === b && w.station > 0) w.station = Math.max(0, w.station - 1);
    this.events.push({ t: 'clash', world: w.id, a, b, winner });
    if (this._vis.has(w.id) && lostA.length + lostB.length >= 2) this.note(`${cap1(theName(a))} and ${theName(b)} fought over ${w.name}: ${winner ? `${theName(winner)} won` : 'neither won'}. ${cap1(theName(a))} lost ${countWords(lostA)}; ${theName(b)} lost ${countWords(lostB)}.`, { world: w.id, tone: 'warn', kind: 'clash' });
    return { winner, lostA, lostB };
  }
  // (step 5) an enemy's troops going down on another enemy's world: resolved at once by the landing's odds
  clashLand(w, y) {
    const L = this.landingOf(y, this.shipsAt(y, w.id), w);
    for (const s of this.shipsAt(y, w.id)) if (s.troops) s.troops = 0;
    if (rand(this) < L.p) this.take(w, y, 'landing');
    else { w.hurt = Math.min(this.garrison(w) - 1, w.hurt + L.A * 0.5); if (this._vis.has(w.id)) this.note(`${cap1(theName(y))} landed on ${w.name}, ${theName(w.owner)}'s, and was thrown back.`, { world: w.id, tone: 'warn', kind: 'clash' }); }
  }
  // (piece 2) team: how each member of the landing's Vanguard team came out of a fought landing (the ground fight's res.team)
  // (December 2026, FEEDBACK.md 3 December "disconnected"; docs/BEST-PRACTICES.md 5.2: results written back) a world keeps its
  // last battles (w.hist: { d: day, k: space|land|rise, won: ours, foe, us: we attacked }), a fleet of ours its battles (f.fought)
  // and its victories (f.hon, and the last three worlds in f.honours). was: our fleets there before, { id, name, n }; returns
  // each one's fate { name, lost, left, hon, gone }
  chronicle(w, k, won, foe, was, us = false) {
    (w.hist ||= []).unshift({ d: Math.floor(this.day) + 1, k, won, foe, us }); if (w.hist.length > 4) w.hist.length = 4;
    return was.map((x) => { const f = this.F(x.id), left = f ? f.ships.length : 0;
      if (f) { f.fought = (f.fought || 0) + 1; if (won) { f.hon = (f.hon || 0) + 1; (f.honours ||= []).push(w.name); if (f.honours.length > 3) f.honours.shift(); } }
      return { name: x.name, lost: Math.max(0, x.n - left), left, hon: f ? f.hon || 0 : 0, gone: !f }; });
  }
  applyLand(id, won, how = 'resolved', est = null, team = null) {
    const b = this.B(id); if (!b) return null;
    const w = this.worlds[b.world], att = b.attacker, L = this.landing(b), vt = this.landTeam(b);
    for (const s of this.shipsAt(att, w.id)) if (s.troops) s.troops = 0;     // the troops went down: they hold the world now, or they are lost
    this.battles = this.battles.filter((x) => x !== b);
    const out = { kind: 'land', world: w.id, winner: won ? att : b.def || w.owner, attacker: att, foe: b.foe, how, est };
    out.fleets = this.chronicle(w, b.rise ? 'rise' : 'land', out.winner === 'fed', b.foe, this.fleetsAt('fed', w.id).map((f) => ({ id: f.id, name: f.name, n: f.ships.length })), att === 'fed');
    this.events.push({ t: 'result', ...out });
    // fought, it says what the odds were if it had been resolved
    const fought = how === 'played' || how === 'wave', vs = fought && est != null ? ` Resolved, the odds were ${Math.round(est * 100)} in 100.` : '', at = how === 'wave' ? `The wave at Fort ${w.name}` : `The ground fight at ${w.name}`;
    if (b.rise) { w.blight = 0; if (!won && w.owner === 'fed') this.unrest(w, 1, 'molt'); }     // (the tide is spent; put down, it leaves a nest)
    if (won) { this.take(w, att, b.rise ? 'spread' : 'landing'); if (fought) this.note(`${at}: ${att === 'fed' ? 'won' : how === 'wave' ? 'the base was overrun' : 'lost'}.${vs}`, { world: w.id, tone: att === 'fed' ? 'good' : 'bad', kind: 'land' }); }
    else if (fought) { w.hurt = Math.min(this.garrison(w) - 1, w.hurt + L.A * 0.5); this.note(`${at}: ${att === 'fed' ? 'the landing was thrown back; the troops are lost' : 'held; their landing was thrown back'}.${vs}`, { world: w.id, tone: att === 'fed' ? 'bad' : 'good', kind: 'land' }); }
    else {
      w.hurt = Math.min(this.garrison(w) - 1, w.hurt + L.A * 0.5);
      this.note(att === 'fed' ? `The landing at ${w.name} was thrown back${how === 'resolved' ? ' (resolved)' : ''}. The troops are lost.` : b.rise ? `The Molt's rising on ${w.name} was put down${how === 'resolved' ? ' (resolved)' : ''}.` : `${cap1(theName(att))}'s landing at ${w.name} was thrown back${how === 'resolved' ? ' (resolved)' : ''}.`, { world: w.id, tone: att === 'fed' ? 'bad' : 'good', kind: 'land' });
    }
    // (piece 2) the Vanguard team: as the ground fight gave it back, or resolved on the map (a fight left without a list:
    // nobody went down with it, nothing changes); ours won if we took the world, or held it
    if (vt && how !== 'wave') { const ours = att === 'fed' ? won : !won; out.team = how === 'played' ? (Array.isArray(team) ? VGR.afterLanding(this, vt, team, { world: w.id, won: ours, how, foe: b.foe }) : null) : VGR.resolveTeam(this, vt, ours, w.id, b.foe); }
    return out;
  }
  // where a side's fleets at a world go when they pull back: where they came from, or a world of theirs next to it, or
  // anywhere next to it without the enemy in orbit
  retreatTo(side, w, f) {
    const ok = (j) => !this.hostileAt(side, j).length;
    if (f && f.from != null && f.from !== w && this.laneDays(w, f.from) != null && ok(f.from)) return f.from;
    const n = this.neighbours(w);
    return n.find((j) => this.worlds[j].owner === side && ok(j)) ?? n.find(ok) ?? null;
  }
  pullBackCost(id) {
    const b = this.B(id); if (!b || b.kind !== 'space') return null;
    const fs = this.fleetsAt('fed', b.world), lost = [];
    for (const f of fs) for (const s of f.ships) if (f.guard != null || s.hull - PULLBACK.hit < PULLBACK.lostBelow) lost.push(s.key);     // (a station's guard covers it)
    const go = fs.find((f) => f.guard == null), to = go ? this.retreatTo('fed', b.world, go) : null;
    return { lost, to };
  }
  retreat(side, w, hit, guardStays = false) {
    const lost = [];
    for (const f of this.fleetsAt(side, w)) {
      if (f.guard != null) { if (!guardStays) { lost.push(...f.ships); this.drop(f); } continue; }     // (a station's guard does not leave it: it is lost covering the others)
      if (f.raid) f.raid.stage = 'home';     // (a raid caught and beaten goes home)
      if (hit) { for (const s of f.ships) { s.hull -= PULLBACK.hit; if (s.hull < PULLBACK.lostBelow) lost.push(s); } f.ships = f.ships.filter((s) => !lost.includes(s)); }
      const to = this.retreatTo(side, w, f);
      if (!f.ships.length || to == null) { for (const s of f.ships) lost.push(s); this.drop(f); continue; }
      f.path = [to]; this.hop(f);
    }
    return lost.map((s) => s.key);
  }
  pullBack(id) {
    const b = this.B(id); if (!b || b.kind !== 'space') return null;
    const w = this.worlds[b.world]; this.battles = this.battles.filter((x) => x !== b);
    const lost = this.retreat('fed', b.world, true);
    this.events.push({ t: 'result', kind: 'pull', world: w.id, lost });
    this.note(`Pulled back from ${w.name}${lost.length ? `; lost ${countWords(lost)} on the way out` : ', every ship took a hit'}.`, { world: w.id, tone: 'warn', kind: 'battle' });
    return { kind: 'pull', world: w.id, lost };
  }
  // a landing of ours called off before it went down (nothing is lost)
  callOff(id) { const b = this.B(id); if (!b || b.kind !== 'land' || b.attacker !== 'fed') return false; this.battles = this.battles.filter((x) => x !== b); return true; }
  // a landing: where we hold orbit over an enemy's world with troops aboard
  canLand(wid, side = 'fed') {
    const w = this.worlds[wid]; if (!w || !w.owner || w.owner === side) return { ok: false, why: 'Not an enemy world.' };
    if (this.hostileAt(side, wid).length) return { ok: false, why: 'Win the orbit first.' };
    const t = this.troopsOf(this.shipsAt(side, wid)); if (t < 0.05) return { ok: false, why: side === 'fed' ? 'No troops aboard: bring a transport.' : 'No troops.' };
    if (this.battles.some((b) => b.world === wid)) return { ok: false, why: 'A battle is waiting there.' };
    return { ok: true, troops: t };
  }
  land(wid, side = 'fed') { if (!this.canLand(wid, side).ok) return null; return this.startBattle('land', wid, side); }

  // (step 3, both sides' stations now in the fleet battle) what a fought battle did to the station over a world, on the map:
  // destroyed, it falls off the world; a Foundry station (no station-game save) drops its level by the hull it has left.
  // Ours keeps its level: its damage goes into its save (the mode writes it). Returns what changed, or null.
  stationResult(wid, R) {
    const w = this.worlds[wid]; if (!R || !w || !w.owner || !(w.station > 0)) return null;
    if (R.destroyed) { w.station = 0; if (w.post) w.post.orbit = null; this.note(`The station at ${w.name} is destroyed.`, { world: w.id, tone: w.owner === 'fed' ? 'bad' : 'good', kind: 'battle' }); return { destroyed: true }; }
    if (w.owner !== 'fed') { const was = w.station; w.station = Math.max(1, Math.ceil(was * Math.max(0, Math.min(1, R.hull ?? 1)) - 1e-9)); if (w.station < was) this.note(`${cap1(theName(w.owner))}'s station at ${w.name} is battered: level ${w.station} now.`, { world: w.id, tone: 'good', kind: 'battle' }); return { level: w.station, was }; }
    return null;
  }

  // ---------------------------------------------------------------- (step 5) clearance
  labs(side) { return this.holds(side).reduce((a, w) => a + w.slots.filter((k) => k === 'lab').length, 0); }
  labRate(side) { const n = this.labs(side); return CLEARANCE.labs[Math.min(n, CLEARANCE.labs.length - 1)] || 0; }
  canResearch(side = 'fed') {
    const to = this.clear[side] + 1; if (to > CLEARANCE.max) return { ok: false, why: 'Clearance 5: the top of the ladder.' };
    const cost = CLEARANCE.cost[to], days = CLEARANCE.days[to], rate = this.labRate(side);
    if (this.research) return { ok: false, why: 'Research is under way.', to, cost, days };
    if (!this.labs(side)) return { ok: false, why: 'Build a research lab on one of your worlds first.', to, cost, days };
    if (this.credits[side] < cost) return { ok: false, why: 'Not enough credits.', to, cost, days, eta: days / rate };
    return { ok: true, to, cost, days, eta: days / rate };
  }
  startResearch(side = 'fed') { const q = this.canResearch(side); if (!q.ok) return false; this.credits[side] -= q.cost; this.research = { to: q.to, left: q.days, paid: q.cost }; return true; }
  cancelResearch() { if (!this.research) return false; this.credits.fed += this.research.paid || 0; this.research = null; return true; }
  // what a level opens, in plain words
  opensWords(n) {
    const ships = Object.entries(CLEARANCE.ships).filter(([, v]) => v === n).map(([c]) => c + 's'), ground = Object.entries(CLEARANCE.ground).filter(([, v]) => v === n).map(([k]) => GROUND[k].name.toLowerCase());
    return [...ships, ...ground, `stations to level ${Math.min(5, n + CLEARANCE.stationOver)}`, 'better gear in the armoury'].join(', ');
  }
}
