// THE SPACE BATTLE'S RULES (GC 0.99, docs/SPACE.md; the numbers are config.js). No DOM, no three.js: runs headless in Node.
//
// Units: metres, seconds, metres a second; directions are unit vectors [x, y, z]. World: Y is up, X and Z the horizontal
// plane; the field box is centred on the origin, x and z from -BATTLE.field/2 to +BATTLE.field/2, y from -BATTLE.field/4
// to +BATTLE.field/4. Side 'a' starts at negative z facing +z, side 'b' at positive z facing -z, BATTLE.start apart.
// A ship's frame: fwd is its bow, up its deck normal (the two kept orthonormal), right = cross(fwd, up); a part is at
// pos + fwd*(f*L/2) + right*(r*W/2) + up*(u*H/2) (partWorld below).
//
//   import { Battle, resolve, partWorld } from './js/space/sim.js';
//   const b = new Battle({ seed, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_frigate', ...] }, b: { faction: 'foundry', ships: [...] }, ai: { a: false, b: true } });
//   (GC 0.99.8) raid: true in the options: a raid on side a's station (its guard round it): the battle is lost when the station falls;
//   (GC 0.99.9) and the raiders jump out when nothing of theirs has been able to fight for BATTLE.raidStall seconds, or at
//   BATTLE.raidTime (sides.b.late: true then)
//   b.step(dt)          // advance; internally fixed steps of BATTLE.dt (accumulated). Deterministic for a seed and the same orders.
//                       // (every step owed is run: the view should clamp a long frame's dt itself)
//   b.t                 // seconds of battle
//   b.ships             // [{ id, side: 'a'|'b', key: 'fed_cruiser', faction, cls, pos: [x,y,z], vel: [x,y,z], fwd: [x,y,z] unit, up: [x,y,z] unit,
//                       //    hull, hullMax, shield, shieldMax, armour: { front, side, top, belly, rear } each 0..1 left,
//                       //    parts: [{ kind, hp, hpMax, f, r, u, alive }], guns: [{ w: weapon key, part: index|-1, cd, aim: [x,y,z] unit world dir or null, target: id|null }],
//                       //    order: { k, ... } | null, stance, ability: { key, cd: s to ready, on: s left active (0 off) }, jump: null|seconds left, dead: false|true, sel: ignored }]
//                       //    A dead ship stays in the list (dead: true, a drifting wreck); a ship that jumps out leaves the list after its 'jumped' event.
//   b.craft             // [{ id, side, key: 'fed_fighter', wing: wing id, carrier: ship id, pos, vel, fwd, hp, dead, state: 'out'|'home'|'docked', target }]
//   b.shots             // [{ id, kind: 'shell'|'missile'|'torpedo', w: weapon key, side, pos, vel, target: id|null, dead }]
//                       //    (point defence and craft cannon are hitscan: reported as events, not shots). Dead craft and shots are dropped the step after.
//   b.wings             // [{ id: 'w12', side, key, carrier: ship id, n: craft alive, order, st: 'docked'|'out'|'home' }]
//                       //    (a gun's cd: seconds to reloaded, 0 ready; a point defence mount's: to its next round)
//   b.events            // array the view drains each frame (it sets b.events.length = 0):
//                       //   { t: 'fire', ship, gun, w, from:[x,y,z], dir:[x,y,z] }   (a bomber's torpedo: ship null, craft: id, gun -1)
//                       //   { t: 'pd', ship, from, to }                               (a craft's cannon: ship null, craft: id)
//                       //   { t: 'hit', ship, at:[x,y,z], face, dmg, shield: bool, part: index|-1, by: shooter id, w }
//                       //   { t: 'partDown', ship, part } | { t: 'kill', ship }
//                       //   { t: 'craftKill', craft } | { t: 'shotDown', shot } | { t: 'launch', wing } | { t: 'ability', ship, key }
//                       //   { t: 'jumpStart', side } | { t: 'jumped', ship } | { t: 'over', winner }
//                       //   (GC 0.99.8) { t: 'beam', ship, gun, w, from, to, hit } (a beam's light: its 'hit' comes with it)
//                       //   { t: 'board', ship, craft, at } (a tick aboard) | { t: 'repelled', ship } | { t: 'taken', ship } (its crew lost: dead, not blown up)
//                       //   (GC 0.99.9) { t: 'wreckHit', at, w, kind, ship } (a shot or a beam stopped by a wreck: ship is the wreck's; js/space/wrecks.js)
//                       //   { t: 'cover', ship, at } (an AI ship making for cover behind a wreck: a Talon breaking off, a ship badly hurt)
//                       //   a big ship killed carries s.wreck: { t: when it breaks, fwd, pcs: [{ zc, hl, dv, pos, vel }] } (its pieces, pos null till then)
//   b.clouds            // (GC 0.99.8) the Molt's spore smoke: [{ id, side, pos, vel, r0, r, age, from }] (js/space/enemies.js); a ship in one has smoke: true
//                       //   ships also carry crew, crewMax, boarders (a count) and, taken, taken: true; the Talon's run: true while they break off
//   b.order(ids, o)     // ids: ship ids (numbers) and/or wing ids ('w12', as in b.wings); o one of:
//                       //   (GC 0.99.13) { k: 'amove', to: [x,y,z] }: go there and fight what is met on the way and there; done, it ends
//                       //   { k: 'move', to: [x,y,z], face?: [x,y,z] direction } { k: 'attack', target: shipId, part?: index } { k: 'escort', target: shipId } { k: 'hold' }
//                       //   { k: 'stance', v: 'close'|'range'|'away' } { k: 'formation', v: 'wall'|'wedge'|'sphere'|'screen' } { k: 'ability' } (each ship's own ability)
//                       //   wings take move, attack, escort and hold (hold: home to the hangar and stay there); null clears an order.
//   b.pullBack(side)    // the jump count (BATTLE.jump seconds), then every ship of that side still alive leaves (craft out of their hangars are lost)
//   b.over              // null | { winner: 'a'|'b'|null, why: 'destroyed'|'jumped'|'time'|'crippled' } ('crippled', GC 0.99.9: the loser left only hulks, b.hulk(s))
//   b.result()          // { a: { lost: [keys], left: [{ key, hull: 0..1 }] }, b: { ... }, winner, t }
//                       //   (with a station: station: { side, hull, parts, lost, destroyed, platforms?: { n, left } } (GC 0.99.9: its gun platforms))
//   b.save() -> plain JSON; Battle.load(json) -> a Battle that continues exactly as the original would
//   resolve({ seed, a: {faction, ships}, b: {...} }) -> the same shape as result(), without playing it
//   partWorld(ship, partIndex) -> [x,y,z]
// Also: b.get(id) (a ship, craft, shot or wing by id), b.useAbility(ship) (what { k: 'ability' } does for one ship), and
// damage(b, ship, weaponKey, dir, at) (one hit, as a shot would land it; for tests).
// The objects carry more fields than these (the rules' own state, all saved). The view may set `sel` on a ship, or any
// field whose name starts with '_'; save() leaves those out. Anything else it puts on them is saved with the battle.
import { SPACE_VERSION, SHIPS, FACTIONS, CRAFT, BATTLE, ABILITIES, WEAPONS, SMOKE } from './config.js';
import { rand, sub, madd, dot, len, norm, dist, dist2, copy, turnToward, cross, perp, Grid, DEG } from './util.js';
import { K, info, rightOf, gunWorld, engineOK, hangars, shieldDef, shieldUp, gunLive, longestLive, stanceDist, bestStance, powerOf, crewOf, shielded } from './ships.js';
import { smokeStep, boardStep, burst } from './enemies.js';
import { gunsStep, shotsStep, fireGun, canBear } from './combat.js';
import { craftStep, mkCraft, strikeTarget } from './craft.js';
import { aiStep } from './ai.js';
import { coverStep } from './wrecks.js';
export { resolve } from './resolve.js';
export { partWorld } from './ships.js';
export { damage } from './combat.js';

const BOX = [BATTLE.field / 2, BATTLE.field / 4, BATTLE.field / 2];
const ROW = { corvette: 700, frigate: 350, destroyer: 0, cruiser: -350, battleship: -600, carrier: -950, transport: -1250, station: -2400, platform: -2400 };     // (a station behind its fleet; its gun platforms round it)
const FIXED = (s) => s.cls === 'station' || s.cls === 'platform';     // (GC 0.99.9) what cannot jump: a station and its gun platforms
const TMP = [];
const clampBox = (p, m = K.margin) => [Math.max(-BOX[0] + m, Math.min(BOX[0] - m, p[0])), Math.max(-BOX[1] + m, Math.min(BOX[1] - m, p[1])), Math.max(-BOX[2] + m, Math.min(BOX[2] - m, p[2]))];
const isVec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

export class Battle {
  constructor(opt = {}) {
    if (opt.__load) return;
    for (const k of ['a', 'b']) {
      const f = opt[k]; if (!f || !FACTIONS[f.faction] || !Array.isArray(f.ships)) throw new Error(`space: side ${k} needs { faction, ships }`);
      for (const k of f.ships) { const key = typeof k === 'string' ? k : k && k.key; if (!SHIPS[key]) throw new Error('space: no such ship ' + key); }     // (the war map) a ship may come damaged: { key, hull: 0..1 }
    }
    this.v = SPACE_VERSION; this.seed = (opt.seed ?? 1) >>> 0; this.rs = (this.seed ^ 0x2545f491) | 0;
    this.t = 0; this.acc = 0; this.nid = 1; this.n = 0; this.over = null; this.raid = !!opt.raid;
    const ai = opt.ai || { a: false, b: true };
    this.sides = {};
    for (const k of ['a', 'b']) this.sides[k] = { faction: opt[k].faction, ai: !!ai[k], jump: null, jumped: false, lost: [], left: [], value0: 0, aiT: k === 'a' ? 0.3 : 0.9, retreatAt: FACTIONS[opt[k].faction].retreatAt || 0 };
    this.ships = []; this.craft = []; this.shots = []; this.wings = []; this.events = []; this.clouds = [];
    this.stats = { fired: {}, down: {}, pd: 0, craftLost: { a: 0, b: 0 }, shield: { a: 0, b: 0 }, dealt: { a: 0, b: 0 }, boarded: { a: 0, b: 0 }, taken: { a: 0, b: 0 } };
    this.gap = opt.start > 0 ? opt.start : BATTLE.start;     // (December 2026: the first fight jumps in closer, shooting within seconds)
    this.deploy('a', opt.a.ships); this.deploy('b', opt.b.ships);
    this._init();
  }

  // the fleets jump in BATTLE.start apart, facing each other, in rows by class: corvettes ahead, carriers at the back
  deploy(side, list) {
    const keys = list.map((k) => (typeof k === 'string' ? k : k.key)), hull = list.map((k) => (typeof k === 'object' && k.hull > 0 ? Math.min(1, k.hull) : 1));
    const sg = side === 'a' ? 1 : -1, z0 = -sg * (this.gap || BATTLE.start) / 2, groups = {};
    keys.forEach((key, i) => { const c = SHIPS[key].cls; (groups[c] = groups[c] || []).push(i); });
    const made = [];
    for (const cls in groups) {
      const idx = groups[cls], n = idx.length, L = Math.max(...idx.map((i) => SHIPS[keys[i]].L)), sp = Math.max(260, L * 2.3), per = Math.min(n, 8);
      idx.forEach((ki, j) => {
        const row = Math.floor(j / per), col = j % per, inRow = Math.min(per, n - row * per);
        const x = (col - (inRow - 1) / 2) * sp + (row % 2) * sp * 0.5 + (rand(this) - 0.5) * 60;
        const y = ((col % 3) - 1) * Math.min(160, sp * 0.4) + (rand(this) - 0.5) * 60;
        const z = z0 + sg * ((ROW[cls] ?? 0) - row * Math.max(220, L * 1.6)) + (rand(this) - 0.5) * 60;
        made[ki] = this.mkShip(side, keys[ki], [x, y, z], [0, 0, sg]); made[ki].hull = made[ki].hullMax * hull[ki];
      });
    }
    // (GC 0.99.9) the gun platforms: a ring round the side's station, across the way the enemy comes, a little ahead of it
    if (groups.platform) {
      const st = made.find((s) => s && s.cls === 'station'), C = st ? st.pos : [0, 0, z0 + sg * ROW.station], n = groups.platform.length;
      const r = (st ? info(st.key).R : 100) + (SHIPS[keys[groups.platform[0]]].underShield ? 200 : 520);     // (GC 0.99.9: the Talon's pylons close, inside its shield)
      groups.platform.forEach((ki, j) => { const a = Math.PI / 2 + (j + 0.5) / n * 2 * Math.PI; made[ki].pos = clampBox([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r * 0.6, C[2] + sg * 220]); });
    }
    for (const s of made) {
      this.ships.push(s); this.sides[side].value0 += SHIPS[s.key].cost * s.hull / s.hullMax;
      const d = SHIPS[s.key];
      if (d.wings) for (const [ck, nw] of d.wings) for (let i = 0; i < nw; i++) {
        const w = { id: 'w' + this.nid++, side, key: ck, carrier: s.id, n: CRAFT[ck].n, order: null, st: 'docked', tgt: null, anchor: null, cands: [], ctr: copy(s.pos), refill: 0, think: 0.2 + 0.05 * i };
        this.wings.push(w);
        for (let k = 0; k < CRAFT[ck].n; k++) this.craft.push(mkCraft(this, w, s));
      }
    }
  }
  mkShip(side, key, pos, fwd) {
    const d = SHIPS[key], id = this.nid++;
    return { id, side, key, faction: d.faction, cls: d.cls, pos, vel: [0, 0, 0], fwd: norm(fwd), up: [0, 1, 0],
      hull: d.hull, hullMax: d.hull, shield: d.shield || 0, shieldMax: d.shield || 0,
      armour: { front: 1, side: 1, top: 1, belly: 1, rear: 1 },
      parts: d.parts.map((p) => ({ kind: p.kind, hp: p.hp, hpMax: p.hp, f: p.f, r: p.r, u: p.u, alive: true })),
      guns: d.guns.map(([w, part]) => ({ w, part, cd: rand(this) * (WEAPONS[w].reload || 0.5) * 0.5, aim: null, target: null })),
      order: null, stance: bestStance(key), ability: { key: d.ability || null, cd: 0, on: 0 }, jump: null, dead: false, ...(d.station ? { power: 0.5 } : {}),
      crew: crewOf(d.cls), crewMax: crewOf(d.cls), boarders: 0, smoke: false, ...(FACTIONS[d.faction]?.smoke ? { smT: rand(this) * SMOKE.every } : {}),
      // the rules' own (saved): shield's time since a hit; what it fights and what is in reach; next think; formation;
      // recent damage (for the AI); hangar launch timers; the AI's chosen part
      shT: 99, tgt: null, cand: [], tk: (id % 18) * BATTLE.dt, form: null, hurt: 0, hq: d.wings ? d.parts.map(() => 0) : null, aiPart: null };
  }

  _init() {
    this.clouds = this.clouds || []; this.stats.boarded = this.stats.boarded || { a: 0, b: 0 }; this.stats.taken = this.stats.taken || { a: 0, b: 0 };
    this.byId = new Map(); this._wc = new Map();
    this.shipG = new Grid(600); this.threatG = new Grid(1000);
    this.index();
  }
  index() {
    const m = this.byId; m.clear();
    for (const s of this.ships) m.set(s.id, s);
    for (const c of this.craft) m.set(c.id, c);
    for (const s of this.shots) m.set(s.id, s);
    for (const w of this.wings) m.set(w.id, w);
    const wc = this._wc; wc.clear();
    for (const w of this.wings) wc.set(w.id, []);
    for (const c of this.craft) wc.get(c.wing)?.push(c);
  }
  get(id) { return id == null ? null : this.byId.get(id) || null; }

  static load(json) {
    const st = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
    if (!st || st.v !== SPACE_VERSION) throw new Error('space: not a battle save of version ' + SPACE_VERSION);
    const b = new Battle({ __load: true });
    Object.assign(b, st); b.events = []; b._init();
    return b;
  }
  save() {
    const st = { v: this.v, seed: this.seed, rs: this.rs, t: this.t, acc: this.acc, nid: this.nid, n: this.n, over: this.over, sides: this.sides,
      ships: this.ships, craft: this.craft, shots: this.shots, wings: this.wings, stats: this.stats, clouds: this.clouds, raid: !!this.raid };
    return JSON.parse(JSON.stringify(st, (k, v) => (k[0] === '_' || k === 'sel' ? undefined : v)));
  }

  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over || !(dt > 0)) return;
    this.acc += dt;
    while (this.acc >= BATTLE.dt - 1e-9 && !this.over) { this.acc -= BATTLE.dt; this.tick(); }
    if (this.over) this.acc = 0;
  }
  tick() {
    const dt = BATTLE.dt;
    this.t += dt; this.n++;
    if (this.events.length > 20000) this.events.splice(0, this.events.length - 10000);
    this.sweep();
    // the grids: ships by their hit radius (and a step of the fastest shell), threats (missiles, torpedoes, craft out) as points
    this.shipG.clear(); this.threatG.clear();
    for (const s of this.ships) if (!s.dead && !s.gone) this.shipG.add(s, s.pos, info(s.key).R + 150);
    for (const sh of this.shots) if (!sh.dead && sh.kind !== 'shell') this.threatG.add(sh, sh.pos, 0);
    for (const c of this.craft) if (!c.dead && c.state !== 'docked') this.threatG.add(c, c.pos, 0);
    for (const k of ['a', 'b']) if (this.sides[k].ai && this.t >= this.sides[k].aiT) { this.sides[k].aiT = this.t + K.aiThink; aiStep(this, k); }
    for (const s of this.ships) {
      if (s.dead) { this.drift(s, dt); continue; }
      if (this.t >= s.tk) { s.tk = this.t + K.think; this.think(s); }
      this.move(s, dt);
    }
    smokeStep(this, dt);
    coverStep(this, dt);     // (GC 0.99.9) the wrecks' pieces, and what of them is cover
    craftStep(this, dt);
    gunsStep(this, dt);
    shotsStep(this, dt);
    boardStep(this, dt);
    for (const s of this.ships) if (!s.dead) this.timers(s, dt);
    this.jumps(dt);
    if (this.raid) this.raidStall(dt);
    this.checkOver();
  }
  // (GC 0.99.9) a raid is not held open by raiders that can no longer reach or hurt us: a raider fights while it has a working
  // gun and either its engines or one of ours in that gun's reach, or a hangar with a wing to make up, or craft out. With none
  // fighting for BATTLE.raidStall seconds, the raiders that are left spin up and jump out (the raid is held). A raid is a
  // quick strike: at BATTLE.raidTime they go whatever they have done, before the system's patrols are on them.
  raidStall(dt) {
    const S = this.sides.b; if (S.jump != null) return;
    if (this.t >= BATTLE.raidTime) { S.late = true; this.pullBack('b'); return; }
    const ours = this.ships.filter((s) => s.side === 'a' && !s.dead && !s.gone);
    const fights = this.craft.some((c) => c.side === 'b' && !c.dead && c.state !== 'docked') || this.ships.some((s) => {
      if (s.side !== 'b' || s.dead || s.gone) return false;
      if (hangars(s).length && this.wings.some((w) => w.carrier === s.id)) return true;
      if (!s.guns.some((g) => WEAPONS[g.w].kind !== 'pd' && gunLive(s, g))) return false;
      if (engineOK(s)) return true;
      const r = longestLive(s) + info(s.key).R;
      return ours.some((o) => dist2(o.pos, s.pos) < (r + info(o.key).R) ** 2);
    });
    S.stall = fights ? 0 : (S.stall || 0) + dt;
    if (S.stall >= BATTLE.raidStall) this.pullBack('b');
  }
  // dead shots and craft go, and ships that jumped out; wings with nothing left and no hangar to make them up go too
  sweep() {
    if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
    if (this.craft.some((c) => c.dead || c.gone)) this.craft = this.craft.filter((c) => !c.dead && !c.gone);
    if (this.ships.some((s) => s.gone)) this.ships = this.ships.filter((s) => !s.gone);
    const n = new Map(); for (const c of this.craft) n.set(c.wing, (n.get(c.wing) || 0) + 1);
    for (const w of this.wings) w.n = n.get(w.id) || 0;
    if (this.wings.some((w) => !w.n)) this.wings = this.wings.filter((w) => { if (w.n) return true; const car = this.ships.find((s) => s.id === w.carrier); return car && !car.dead && !car.gone && hangars(car).length > 0; });
    this.index();
  }
  timers(s, dt) {
    const a = s.ability;
    if (a.cd > 0) a.cd = Math.max(0, a.cd - dt);
    if (a.on > 0) a.on = Math.max(0, a.on - dt);
    if (s.shieldMax > 0) {
      if (shieldUp(s)) { s.shT += dt; const sd = shieldDef(s); if (s.shT >= sd.delay && s.shield < s.shieldMax) s.shield = Math.min(s.shieldMax, s.shield + sd.rate * s.shieldMax * dt * powerOf(s, 'shield')); }
      else s.shield = 0;
    }
    s.hurt *= 1 - 0.25 * dt;
  }

  // ---------------------------------------------------------------- choosing what to shoot
  // every K.think seconds: the enemies in reach of its guns (nearest first), and the target its guns prefer: the order's,
  // or (no attack order) the best in reach. A ship of an AI side gets its attack orders from the AI.
  think(s) {
    // (GC 0.99.9) a gun platform fires with its station's guns: on their target (and part) while it is in the platform's reach,
    // otherwise at will; it takes no orders of its own
    if (s.cls === 'platform') {
      const st = this.ships.find((x) => x.side === s.side && x.cls === 'station' && !x.dead && !x.gone), so = st && st.order && st.order.k === 'attack' ? st.order : null, T = so ? this.get(so.target) : null;
      s.order = T && !T.dead && !T.gone && T.parts && dist(T.pos, s.pos) < longestLive(s) + info(T.key).R ? { ...so } : null;
    }
    const I = info(s.key), o = s.order;
    if (o && (o.k === 'attack' || o.k === 'escort')) {
      const T = this.get(o.target);
      if (!T || !T.parts || T.dead || T.gone || (o.k === 'attack' ? T.side === s.side : T.side !== s.side || T === s)) s.order = null;
    }
    const reachC = longestLive(s) + 900, cand = [];
    for (const T of this.ships) {
      if (T.dead || T.gone || T.side === s.side) continue;
      const d = dist2(T.pos, s.pos); if (d < reachC * reachC) cand.push([d, T.id]);
    }
    cand.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    s.cand = cand.slice(0, 8).map((c) => c[1]);
    if (s.order && s.order.k === 'attack') { s.tgt = s.order.target; return; }
    const amove = !!(s.order && s.order.k === 'amove'), free = !s.order || amove, reach = free ? (this.sides[s.side].ai && !amove ? 1e9 : Math.max(K.reach, 1.5 * I.longest)) : longestLive(s) + 300;
    let best = null, bs = Infinity;
    for (const T of this.ships) {
      if (T.dead || T.gone || T.side === s.side) continue;
      const d = Math.sqrt(dist2(T.pos, s.pos)); if (d > reach) continue;
      const sc = d - (T.id === s.tgt ? 600 : 0) - (d < longestLive(s) ? 1500 : 0) + (T.smoke && d > SMOKE.see ? 2500 : 0) + (shielded(this, T) ? 9000 : 0);     // (hidden in smoke: what can be seen first; GC 0.99.9: a pylon inside a shield that holds, last)
      if (sc < bs) { bs = sc; best = T; }
    }
    s.tgt = best ? best.id : null;
    if (amove) s.engage = s.tgt;      // (attack-moving: what it met, it fights, till it is gone; then on)
  }

  // ---------------------------------------------------------------- moving
  // where the ship wants to be and to point: { goal: [x,y,z] | null (stop), face: unit | null (along its way), cap: speed }
  intent(s) {
    const o = s.order;
    let T = s.tgt != null ? this.get(s.tgt) : null; if (T && (T.dead || T.gone)) T = null;
    const faceT = T ? norm(sub(T.pos, s.pos)) : null;
    if (!o) return T ? this.keepAt(s, T, this.keepFrom(s, T, stanceDist(s)), false) : { goal: null, face: null, cap: null };
    if (o.k === 'amove') {
      const E = s.engage != null ? this.get(s.engage) : null;
      if (E && !E.dead && !E.gone) return this.keepAt(s, E, this.keepFrom(s, E, stanceDist(s)), false);
      const d = dist(o.to, s.pos);
      if (d < 150) { s.order = null; return { goal: o.to, face: faceT, cap: o.spd, arrived: true }; }     // (there, and nothing to fight: free again)
      return { goal: o.to, face: null, cap: o.spd };
    }
    if (o.k === 'move') {
      const d = dist(o.to, s.pos);
      if (d < 150) return { goal: o.to, face: o.face || (T && dist(T.pos, s.pos) < longestLive(s) ? faceT : null), cap: o.spd, arrived: true };
      return { goal: o.to, face: d < 1000 && o.face ? o.face : null, cap: o.spd };
    }
    if (o.k === 'attack') { const A = this.get(o.target); if (A && !A.dead && !A.gone) return this.keepAt(s, A, this.keepFrom(s, A, stanceDist(s, o.flank ? 'close' : null)), !!o.flank); return { goal: null, face: faceT, cap: null }; }
    if (o.k === 'escort') {
      const E = this.get(o.target); if (!E || E.dead || E.gone) return { goal: null, face: faceT, cap: null };
      const r = rightOf(E), f = o.off || [0, 1, 0], k = info(E.key).R + info(s.key).R + 260;
      const goal = clampBox([E.pos[0] + (E.fwd[0] * f[0] + r[0] * f[1] + E.up[0] * f[2]) * k, E.pos[1] + (E.fwd[1] * f[0] + r[1] * f[1] + E.up[1] * f[2]) * k, E.pos[2] + (E.fwd[2] * f[0] + r[2] * f[1] + E.up[2] * f[2]) * k]);
      return { goal, face: faceT || (dist(goal, s.pos) < 400 ? E.fwd : null), cap: null, follow: E };
    }
    if (o.k === 'hold') return { goal: o.at || null, face: faceT, cap: null };
    return { goal: null, face: faceT, cap: null };
  }
  // (GC 0.99.8) the distance kept from a target hidden in spore smoke: near enough to fire into it
  keepFrom(s, T, keep) { return T.smoke ? Math.min(keep, SMOKE.see * 0.7) : keep; }
  // keep `keep` metres from T: on the line from it to us, or (flanking) off its stern quarter, below and to our side
  keepAt(s, T, keep, flank) {
    let dir;
    if (flank) { const r = rightOf(T), k = dot(sub(s.pos, T.pos), r) >= 0 ? 1 : -1; dir = norm([-T.fwd[0] * 0.8 + r[0] * k * 0.55 - T.up[0] * 0.3, -T.fwd[1] * 0.8 + r[1] * k * 0.55 - T.up[1] * 0.3, -T.fwd[2] * 0.8 + r[2] * k * 0.55 - T.up[2] * 0.3]); }
    else dir = norm(sub(s.pos, T.pos), [0, 0, s.side === 'a' ? -1 : 1]);
    const goal = clampBox(madd(T.pos, dir, keep)), faceT = norm(sub(T.pos, s.pos), s.fwd), dg = dist(goal, s.pos);
    // facing the target (its guns and its bow armour on it), unless it is out of reach and the way there is elsewhere
    const face = dg > 1500 && dot(norm(sub(goal, s.pos)), faceT) < 0.5 && dist(T.pos, s.pos) > longestLive(s) ? null : faceT;
    return { goal, face, cap: null, follow: T };
  }
  move(s, dt) {
    const d = SHIPS[s.key], I = info(s.key), ab = s.ability, fl = ab.key === 'flank' && ab.on > 0 ? 1.5 : 1, eng = engineOK(s);
    const maxV = d.speed * fl, acc = eng ? d.accel * fl : 0, turn = d.turn * DEG * fl * (eng ? 1 : K.driftTurn);
    const it = this.intent(s);
    let vx = 0, vy = 0, vz = 0;
    if (it.goal) {
      const tx = it.goal[0] - s.pos[0], ty = it.goal[1] - s.pos[1], tz = it.goal[2] - s.pos[2], dd = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (dd > 12) {
        const brake = Math.sqrt(2 * Math.max(1, d.accel * K.lat) * Math.max(0, dd - 10));
        const vm = Math.min(maxV, brake, it.cap || Infinity);
        vx = tx / dd * vm; vy = ty / dd * vm; vz = tz / dd * vm;
      }
      // following something that moves: near the station, add its velocity so the station is kept
      if (it.follow && !it.follow.dead && dd < 1500) { const k = 1 - dd / 1500; vx += it.follow.vel[0] * k; vy += it.follow.vel[1] * k; vz += it.follow.vel[2] * k; }
    }
    // keep clear of other ships
    for (const o of this.shipG.near(s.pos, I.R + 300, TMP)) {
      if (o === s || o.dead || o.gone) continue;
      const m = (I.R + info(o.key).R) * 1.15 + 40, ox = s.pos[0] - o.pos[0], oy = s.pos[1] - o.pos[1], oz = s.pos[2] - o.pos[2], o2 = ox * ox + oy * oy + oz * oz;
      if (o2 < m * m && o2 > 1e-6) { const od = Math.sqrt(o2), k = (m - od) / m * 30 / od; vx += ox * k; vy += oy * k; vz += oz * k; }
    }
    const vl = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (vl > maxV) { vx *= maxV / vl; vy *= maxV / vl; vz *= maxV / vl; }
    // point: where it was told, or along its way
    const face = it.face || (vl > 8 ? [vx / vl, vy / vl, vz / vl] : null);
    if (face) s.fwd = turnToward(s.fwd, face, turn * dt);
    // and roll back toward level, keeping up at right angles to fwd
    let up = s.up; const f = s.fwd, py = 1 - f[1] * f[1];
    if (py > 0.02) { const lv = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]); up = turnToward(up, lv, 0.6 * dt); }
    const c = dot(up, f); up = [up[0] - f[0] * c, up[1] - f[1] * c, up[2] - f[2] * c];
    s.up = len(up) > 1e-6 ? norm(up) : perp(f);
    // thrust: the main engine forward, the manoeuvring thrusters (K.lat of it) any other way
    if (acc > 0) {
      let ax = (vx - s.vel[0]) * 1.5, ay = (vy - s.vel[1]) * 1.5, az = (vz - s.vel[2]) * 1.5;
      let af = ax * f[0] + ay * f[1] + az * f[2];
      let lx = ax - f[0] * af, ly = ay - f[1] * af, lz = az - f[2] * af;
      af = Math.max(-acc * K.lat, Math.min(acc, af));
      const ll = Math.sqrt(lx * lx + ly * ly + lz * lz), lm = acc * K.lat; if (ll > lm) { lx *= lm / ll; ly *= lm / ll; lz *= lm / ll; }
      s.vel = [s.vel[0] + (f[0] * af + lx) * dt, s.vel[1] + (f[1] * af + ly) * dt, s.vel[2] + (f[2] * af + lz) * dt];
      const sp = len(s.vel); if (sp > maxV) { const k = Math.max(maxV, sp - d.accel * dt) / sp; s.vel = [s.vel[0] * k, s.vel[1] * k, s.vel[2] * k]; }
    }
    s.pos = [s.pos[0] + s.vel[0] * dt, s.pos[1] + s.vel[1] * dt, s.pos[2] + s.vel[2] * dt];
    this.box(s);
    s._r = rightOf(s);
  }
  drift(s, dt) {
    if (s.vel[0] === 0 && s.vel[1] === 0 && s.vel[2] === 0) return;
    const k = 1 - 0.05 * dt; s.vel = [s.vel[0] * k, s.vel[1] * k, s.vel[2] * k];
    s.pos = [s.pos[0] + s.vel[0] * dt, s.pos[1] + s.vel[1] * dt, s.pos[2] + s.vel[2] * dt];
    this.box(s);
    if (Math.abs(s.vel[0]) + Math.abs(s.vel[1]) + Math.abs(s.vel[2]) < 0.05) s.vel = [0, 0, 0];
  }
  box(s) {
    for (let i = 0; i < 3; i++) {
      if (s.pos[i] > BOX[i]) { s.pos[i] = BOX[i]; if (s.vel[i] > 0) s.vel[i] = 0; }
      else if (s.pos[i] < -BOX[i]) { s.pos[i] = -BOX[i]; if (s.vel[i] < 0) s.vel[i] = 0; }
    }
  }

  // ---------------------------------------------------------------- orders
  order(ids, o) {
    if (this.over) return;
    ids = Array.isArray(ids) ? ids : [ids];
    const ships = [], wings = [];
    for (const id of ids) {
      if (typeof id === 'string' && id[0] === 'w') { const w = this.get(id); if (w && w.carrier != null) wings.push(w); }
      else { const s = this.get(typeof id === 'string' ? +id : id); if (s && s.parts && !s.dead && !s.gone) ships.push(s); }
    }
    if (o == null) { for (const s of ships) s.order = null; for (const w of wings) w.order = null; return; }
    for (const w of wings) this.wingOrder(w, o);
    if (!ships.length) return;
    switch (o.k) {
      case 'move': case 'amove': {
        if (!isVec(o.to)) return;
        const to = clampBox(o.to), face = isVec(o.face) && len(o.face) > 1e-6 ? norm(o.face) : null, k = o.k;
        if (ships.length === 1) { const s = ships[0]; s.order = { k, to, face, spd: null }; s.engage = null; s.tk = this.t; return; }
        const slots = this.slots(ships, to, face);
        const spd = Math.min(...ships.map((s) => SHIPS[s.key].speed * (engineOK(s) ? 1 : 0) || 1e9));
        ships.forEach((s, i) => { s.order = { k, to: clampBox(slots[i]), face, spd: spd < 1e9 ? spd : null }; s.engage = null; s.tk = this.t; });
        return;
      }
      case 'attack': {
        const T = this.get(o.target); if (!T || !T.parts || T.dead || T.gone) return;
        for (const s of ships) {
          if (T.side === s.side) continue;
          const part = Number.isInteger(o.part) && o.part >= 0 && o.part < T.parts.length ? o.part : null;
          s.order = { k: 'attack', target: T.id, part, flank: !!o.flank }; s.tgt = T.id; s.tk = this.t;
        }
        return;
      }
      case 'escort': {
        const E = this.get(o.target); if (!E || !E.parts || E.dead || E.gone) return;
        const es = ships.filter((s) => s !== E && s.side === E.side);
        es.forEach((s, i) => { s.order = { k: 'escort', target: E.id, off: escortSlot(i, es.length) }; s.tk = this.t; });
        return;
      }
      case 'hold': for (const s of ships) { s.order = { k: 'hold', at: copy(s.pos) }; s.tk = this.t; } return;
      case 'stance': if (BATTLE.stances[o.v] != null) for (const s of ships) s.stance = o.v; return;
      case 'formation': {
        if (!BATTLE.formations.includes(o.v)) return;
        for (const s of ships) s.form = o.v;
        // re-form round where the group is now, facing the way it faces, unless it is busy fighting
        const idle = ships.filter((s) => !s.order || s.order.k === 'move' || s.order.k === 'hold');
        if (idle.length > 1) {
          const c = centroid(idle), f = norm(idle.reduce((a, s) => [a[0] + s.fwd[0], a[1] + s.fwd[1], a[2] + s.fwd[2]], [0, 0, 0]));
          const slots = this.slots(idle, c, f, true), spd = Math.min(...idle.map((s) => SHIPS[s.key].speed));
          idle.forEach((s, i) => { s.order = { k: 'move', to: clampBox(slots[i]), face: f, spd }; });
        }
        return;
      }
      case 'ability': for (const s of ships) this.useAbility(s); return;
      case 'power': for (const s of ships) if (s.cls === 'station' && Number.isFinite(+o.v)) s.power = Math.max(0, Math.min(1, +o.v)); return;     // (a station: its power, 0 all to shields, 1 all to guns)
    }
  }
  wingOrder(w, o) {
    if ((o.k === 'move' || o.k === 'amove') && isVec(o.to)) w.order = { k: 'move', to: clampBox(o.to) };
    else if (o.k === 'attack') { const T = this.get(o.target); if (T && T.parts && !T.dead && !T.gone && T.side !== w.side) w.order = { k: 'attack', target: T.id, part: Number.isInteger(o.part) ? o.part : null }; else return; }
    else if (o.k === 'escort') { const E = this.get(o.target); if (E && E.parts && !E.dead && !E.gone && E.side === w.side) w.order = { k: 'escort', target: E.id }; else return; }
    else if (o.k === 'hold') w.order = { k: 'hold' };
    else return;
    w.think = this.t;
  }
  // a group's places round a point, in its formation (or, with none, as they are now, drawn in a little)
  slots(ships, to, face, regroup) {
    const c = centroid(ships), n = ships.length, kind = ships[0].form && ships.every((s) => s.form === ships[0].form) ? ships[0].form : null;
    let f = face || norm(sub(to, c), ships[0].fwd); if (regroup && !face) f = ships[0].fwd;
    let r = cross(f, [0, 1, 0]); if (len(r) < 0.1) r = perp(f); r = norm(r); const u = norm(cross(r, f));
    const big = Math.max(...ships.map((s) => SHIPS[s.key].L)), sp = Math.max(240, big * 1.8);
    const at = (a, b2, c2) => [to[0] + f[0] * a + r[0] * b2 + u[0] * c2, to[1] + f[1] * a + r[1] * b2 + u[1] * c2, to[2] + f[2] * a + r[2] * b2 + u[2] * c2];
    // biggest first, so the heavy ships take the middle
    const order = ships.map((s, i) => i).sort((p, q) => SHIPS[ships[q].key].L - SHIPS[ships[p].key].L || p - q), out = [];
    if (!kind) {
      for (const s of ships) { let o = sub(s.pos, c); const l = len(o); if (l > 1500) o = madd([0, 0, 0], o, 1500 / l); out.push(add3(to, o)); }
      return out;
    }
    order.forEach((i, j) => {
      if (kind === 'wall') { const cols = Math.ceil(Math.sqrt(n * 2)), rows = Math.ceil(n / cols), col = j % cols, row = Math.floor(j / cols); out[i] = at(0, (col - (cols - 1) / 2) * sp, ((rows - 1) / 2 - row) * sp * 0.7); }
      else if (kind === 'wedge') { const k = Math.ceil(j / 2), sd = j % 2 ? 1 : -1; out[i] = at(-k * sp * 0.8, sd * k * sp * 0.8, 0); }
      else if (kind === 'sphere') {
        if (j === 0) out[i] = at(0, 0, 0);
        else { const m = n - 1, y = 1 - 2 * (j - 0.5) / m, q = Math.sqrt(Math.max(0, 1 - y * y)), a = j * 2.399963229728653, R = sp * (1.2 + n / 10); out[i] = at(Math.cos(a) * q * R, Math.sin(a) * q * R, y * R); }
      } else { // screen: the small ships in a plane ahead, the big ones in a line behind
        const small = ships.filter((s) => ['corvette', 'frigate'].includes(s.cls)).length, isSmall = ['corvette', 'frigate'].includes(ships[i].cls);
        const pos = order.filter((x) => ['corvette', 'frigate'].includes(ships[x].cls) === isSmall).indexOf(i), m = isSmall ? small : n - small, cols = Math.max(1, Math.ceil(Math.sqrt(m * 2)));
        const col = pos % cols, row = Math.floor(pos / cols);
        out[i] = isSmall ? at(sp * 2.5, (col - (Math.min(cols, m) - 1) / 2) * sp, (row - 0.5) * sp * 0.7) : at(0, (pos - (m - 1) / 2) * sp * 1.2, 0);
      }
    });
    return out;
  }

  // ---------------------------------------------------------------- abilities
  abilityTarget(s) {
    const o = s.order; let T = o && o.k === 'attack' ? this.get(o.target) : null;
    if (!T || T.dead || T.gone) T = this.get(s.tgt);
    return T && !T.dead && !T.gone && T.side !== s.side ? T : null;
  }
  useAbility(s, T) {
    const a = s.ability; if (!a.key || a.cd > 0 || s.dead || s.gone || this.over) return false;
    const A = ABILITIES[a.key]; T = T || this.abilityTarget(s);
    let ok = false;
    // fire every live gun of a weapon (or kind) that bears on T, now, whatever its reload
    const fire = (which, dmul, fan) => {
      if (!T) return false; let any = false;
      s.guns.forEach((g, gi) => {
        const W = WEAPONS[g.w]; if ((g.w !== which && W.kind !== which) || !gunLive(s, g)) return;
        const gp = gunWorld(s, g); if (!canBear(s, g, W, T, gp)) return;
        fireGun(this, s, gi, T, gp, dmul, fan); g.cd = W.reload; g.target = T.id; any = true;
      });
      return any;
    };
    switch (a.key) {
      case 'pdBoost': case 'flank': case 'brace': a.on = A.for; ok = true; break;
      case 'spores': burst(this, s); ok = true; break;
      case 'salvo': ok = fire('missile', 1); break;
      case 'torpSpread': ok = fire('torpedo', 1, [-0.13, 0, 0.13]); break;
      case 'overcharge': ok = fire('spinal', 2); break;
      case 'mainBattery': ok = fire('shell', 1); break;     // (GC 0.99.13) the battleship's: every gun that fires shells
      case 'strike': case 'swarm': {
        if (!T) T = strikeTarget(this, s.side, s.pos); if (!T) break;
        for (const w of this.wings) if (w.carrier === s.id && w.n > 0) { w.order = { k: 'attack', target: T.id, part: null }; w.think = this.t; ok = true; }
        break;
      }
    }
    if (!ok) return false;
    a.cd = A.cool;
    this.events.push({ t: 'ability', ship: s.id, key: a.key });
    return true;
  }

  // ---------------------------------------------------------------- pulling back
  pullBack(side) {
    const S = this.sides[side]; if (!S || S.jump != null || this.over) return false;
    S.jump = BATTLE.jump;
    for (const s of this.ships) if (s.side === side && !s.dead && !s.gone && !FIXED(s)) s.jump = BATTLE.jump;     // (a station cannot jump: it stays, and its platforms)
    for (const w of this.wings) if (w.side === side) { w.order = { k: 'hold' }; w.think = this.t; }
    this.events.push({ t: 'jumpStart', side });
    return true;
  }
  jumps(dt) {
    for (const side of ['a', 'b']) {
      const S = this.sides[side]; if (S.jump == null || S.jumped) continue;
      S.jump = Math.max(0, S.jump - dt);
      for (const s of this.ships) if (s.side === side && !s.dead && !s.gone && !FIXED(s)) s.jump = S.jump;
      if (S.jump > 0) continue;
      S.jumped = true;
      const out = new Set();
      for (const s of this.ships) if (s.side === side && !s.dead && !s.gone && !FIXED(s)) {
        s.gone = true; s.jump = 0; out.add(s.id); S.left.push({ key: s.key, hull: Math.max(0, s.hull) / s.hullMax });
        this.events.push({ t: 'jumped', ship: s.id });
      }
      // docked craft leave with their carrier; craft still out are left behind, and lost
      for (const c of this.craft) if (c.side === side && !c.dead) { if (c.state === 'docked' && out.has(c.carrier)) c.gone = true; else { c.dead = true; c.hp = 0; this.stats.craftLost[side]++; } }
      // and they leave the lists now (the 'jumped' events name them)
      this.ships = this.ships.filter((s) => !s.gone); this.craft = this.craft.filter((c) => !c.gone);
    }
  }
  checkOver() {
    if (this.over) return;
    // (GC 0.99.8) a raid is lost with the station, whatever of its guard is left
    if (this.raid && !this.ships.some((s) => s.side === 'a' && s.cls === 'station' && !s.dead)) { this.end('b', 'destroyed'); return; }
    let na = 0, nb = 0;
    for (const s of this.ships) if (!s.dead && !s.gone && s.cls !== 'platform' && !this.hulk(s)) { if (s.side === 'a') na++; else nb++; }     // (GC 0.99.9: gun platforms and hulks alone do not hold a battle open)
    if (na && nb) { if (this.t >= K.limit) this.end(null, 'time'); return; }
    const winner = na ? 'a' : nb ? 'b' : null, loser = winner === 'a' ? 'b' : winner === 'b' ? 'a' : null;
    const why = (loser ? this.sides[loser].jumped : this.sides.a.jumped || this.sides.b.jumped) ? 'jumped' : loser && this.ships.some((s) => s.side === loser && !s.dead && !s.gone && this.hulk(s)) ? 'crippled' : 'destroyed';
    this.end(winner, why);
  }
  // (GC 0.99.9, found playing it through: the last of a fleet hunted down for minutes, drifting kilometres apart) a hulk: its
  // engines out, no working gun, no hangar still making craft: it can neither move nor fight, and is out of the fight. A side
  // left with only hulks (and platforms) has lost ('crippled'); its hulks drift on, and count as lost (result).
  hulk(s) { return s.cls !== 'station' && s.cls !== 'platform' && !engineOK(s) && !s.guns.some((g) => WEAPONS[g.w].kind !== 'pd' && gunLive(s, g)) && !(hangars(s).length && this.wings.some((w) => w.carrier === s.id)); }
  end(winner, why) { this.over = { winner, why }; this.events.push({ t: 'over', winner }); }

  result() {
    const lostHulks = (k) => this.over && this.over.why === 'crippled' && this.over.winner && this.over.winner !== k;     // (GC 0.99.9: the beaten side's hulks are lost)
    const side = (k) => { const alive = this.ships.filter((s) => s.side === k && !s.dead && !s.gone), hk = lostHulks(k) ? alive.filter((s) => this.hulk(s)) : [];
      return { lost: [...this.sides[k].lost, ...hk.map((s) => s.key)], left: [...this.sides[k].left, ...alive.filter((s) => !hk.includes(s)).map((s) => ({ key: s.key, hull: Math.max(0, s.hull) / s.hullMax }))] }; };
    const out = { a: side('a'), b: side('b'), winner: this.over ? this.over.winner : null, t: this.t };
    // (GC 0.99.5) the station, for the map to write back into its save: its hull, each targetable part's hit points (0..1) by the
    // station game's part id, the parts destroyed, and whether it was destroyed
    const st = this.ships.find((s) => s.cls === 'station');
    if (st) { const ids = SHIPS[st.key].partIds || []; out.station = { side: st.side, hull: Math.max(0, st.hull) / st.hullMax, parts: st.parts.map((p, i) => ({ id: ids[i], hp: p.alive ? +(p.hp / p.hpMax).toFixed(3) : 0 })),
      lost: st.parts.map((p, i) => (p.alive ? null : ids[i])).filter((x) => x != null), destroyed: !!st.dead };
      // (GC 0.99.9) its gun platforms: how many it had and how many are left (for the map to make up)
      const pl = this.ships.filter((s) => s.cls === 'platform' && s.side === st.side); if (pl.length) out.station.platforms = { n: pl.length, left: pl.filter((s) => !s.dead).length }; }
    return out;
  }
}

function centroid(list) { const c = [0, 0, 0]; for (const s of list) { c[0] += s.pos[0]; c[1] += s.pos[1]; c[2] += s.pos[2]; } return [c[0] / list.length, c[1] / list.length, c[2] / list.length]; }
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
// escorts spread round what they guard: in its frame (fwd, right, up), ahead and to the flanks first
function escortSlot(i, n) {
  const S = [[1, 0, 0.2], [0.3, 1, 0], [0.3, -1, 0], [0, 0, -1], [0, 0, 1], [-0.6, 0.8, 0], [-0.6, -0.8, 0], [-1, 0, 0]];
  return norm(S[i % S.length]);
}
