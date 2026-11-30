// RESOLVING A SPACE BATTLE WITHOUT PLAYING IT (docs/SPACE.md, "Resolving it"): the same numbers as the played battle,
// weighed side against side in steps of a few seconds. Each side's guns give their damage a second, times how much of the
// time a gun of that kind is firing (its ship's stance and role), how often it hits (its spread and flight time), what
// the enemy's armour and shields leave of it; missiles and torpedoes are thinned by the enemy's point defence and the
// craft that hunt them (a salvo of many saturates it, a lone torpedo does not); craft are worn down by point defence and
// by the enemy's fighters and drones; bombers come in sorties. Damage falls on the weakest ships first (a share of it is
// spread over the whole fleet), a little seeded luck moves each side's output, and a side that would pull back in play
// (its faction's retreatAt) pulls back here. Part targeting is ignored. Returns the shape of Battle.result().
// (GC 0.99.8) The Talon's and the Molt's ways: beams hit as they fire (no point defence stops them); a strong shield soaks
// everything until it is down and comes back as its ship breaks off to recharge (which costs that ship fire); spore smoke
// thins what is fired at the Molt (guided shots lose their lock, guns must close); boarders take ships, worn down on the way
// in by point defence like any craft.
import { WEAPONS, SHIPS, CRAFT, FACTIONS, SHIELDS, FACING, BATTLE } from './config.js';
import { gauss } from './util.js';
import { K, info, bestStance, wdps } from './ships.js';

// the weighing's own constants, fitted to AI-against-AI play (test/space.mjs checks the fit)
export const RES = {
  dt: 2,                 // s a step
  approach: 35,          // s before the fleets are in reach of each other
  focus: 0.2,            // the share of damage that goes on the weakest ship first (the rest spread by size)
  luck: 0.12,            // spread of each side's output, step by step
  luckBattle: 0.12,      // and over the whole battle
  armourLeft: 0.3,       // armour is soon worn: the share of it that, on average, a hit still meets
  facingMix: { front: 0.5, side: 0.27, top: 0.1, belly: 0.08, rear: 0.05 },
  shieldSoak: 0.25,      // what a light shield takes of the fire it stops (it recharges between hits)
  clump: 0.04,           // how much each more ship in a fleet adds to the point defence round any one of them...
  clumpMax: 1,           // ...up to this much more
  pdEngage: 0.85,        // the share of point defence free to fire on a given shot
  craftPd: 0.5,          // a craft that hunts missiles is worth this many point defence mounts against them
  pdOnCraft: 0.3,        // the share of point defence time spent on craft
  dogfight: 0.4,         // the share of a fighter's or drone's time it is shooting at craft
  exposure: { bomber: 0.5, strafer: 0.4, fighter: 0.12 },   // how much of their time craft spend under enemy point defence
  sortie: 75,            // s for a bomber's round trip and rearming
  strafe: 0.45,          // the share of a drone wing's time spent on ships
  uptime: { carrier: 0.05, corvette: 0.34, out: 0.02, guided: 0.7, long: 0.9, heavy: 0.62 },
  kite: { lo: 0.6, span: 0.8, min: 0.45 },   // a gun shorter than the range the enemy keeps fires less, unless its ship is fast enough to close
  backline: 0.3,         // carriers and transports are kept back: they draw this share of the fire a ship of their size would
  // (GC 0.99.8)
  shieldBack: 0.004,     // a strong shield comes back this share of its max a second (its ship breaking off to recharge)...
  shieldRun: 0.8,        // ...and a side whose shields come back so fires this share of the time
  smoke: { gun: 0.95, guided: 0.7, craft: 0.35, close: 0.7 },   // what of a gun's or a guided weapon's fire still tells against ships in spore smoke (a bomber's torpedo:
                         // craft); close: what
                         // of their own fire tells, as they close through the enemy's long guns to fight
  board: 0.07,           // hull a landed boarder takes a second, as a share of what it takes to take a ship (its crew), on average
  boardExposure: 0.6,    // boarders spend this much of their time under point defence (straight in, no breaking away)
};

const facingAvg = () => { let s = 0; for (const f in RES.facingMix) s += RES.facingMix[f] * FACING[f]; return s; };
const strong = (key) => { const sh = SHIELDS[FACTIONS[SHIPS[key].faction].shields]; return !!sh && sh.stops > 1 && SHIPS[key].shield > 0; };
// how much of a hit of weapon w gets through ship key's armour (and a light shield, if it stops the weapon; a strong shield
// is its own pool, below); boarders go through everything
function through(w, key) {
  if (w === 'board') return 1;
  const W = WEAPONS[w], D = SHIPS[key], sh = SHIELDS[FACTIONS[D.faction].shields];
  let f = 1 - D.armour.rating * facingAvg() * RES.armourLeft * (1 - W.pen);
  if (sh && D.shield > 0 && W.pen < sh.stops && !strong(key)) f *= 1 - RES.shieldSoak;
  return Math.max(0.02, f);
}
// a hit on a ship: a strong shield takes it first, whole; what is left goes through the armour to the hull
function hurt(s, w, raw) {
  if (s.sh > 0 && w !== 'board') { const a = Math.min(s.sh, raw); s.sh -= a; raw -= a; if (raw <= 0) return; }
  s.hp -= raw * through(w, s.key);
}
// how much of the time a gun of this kind on this class is firing
function uptime(key, w) {
  const D = SHIPS[key], W = WEAPONS[w], I = info(key), U = RES.uptime;
  if (D.cls === 'carrier' || D.cls === 'transport') return U.carrier;
  if (D.cls === 'corvette') return U.corvette;
  if (W.range < BATTLE.stances[bestStance(key)] * I.longest) return U.out;
  if (W.kind !== 'shell') return U.guided * (W.kind === 'torpedo' && D.ability === 'torpSpread' ? 1.3 : 1) * (W.kind === 'missile' && D.ability === 'salvo' ? 1.1 : 1);
  return W.range >= 6000 ? U.long * (D.ability === 'overcharge' ? 1.15 : 1) : U.heavy;
}
// how often a shell hits: worse with its spread and with the time it flies (the target moves)
function hitShell(W) {
  if (W.splash) return 0.85 * 0.65;
  const tof = 0.75 * W.range / W.speed;
  return Math.max(0.1, 1 - 0.07 * tof - 30 * W.spread);
}
// the share of guided shots that get through: point defence (and hunting craft) round the target, against shots that
// come `conc` at a time with `hp` each, in its reach for range / speed seconds
function leak(W, pdLocal, conc) {
  const pd = WEAPONS.pd, e = pdLocal * RES.pdEngage * pd.rof * pd.kill * (pd.range / W.speed) / ((W.hp || 1) * conc);
  return Math.exp(-e);
}

function mkSide(f) {
  if (!f || !FACTIONS[f.faction] || !Array.isArray(f.ships)) throw new Error('space: resolve needs { faction, ships } for each side');
  // (the war map) a ship may come damaged from the map: { key, hull: 0..1 } as well as a plain key
  const ships = f.ships.map((k) => { const key = typeof k === 'string' ? k : k && k.key, D = SHIPS[key]; if (!D) throw new Error('space: no such ship ' + key); const h = typeof k === 'object' && k.hull > 0 ? Math.min(1, k.hull) : 1; return { key, hp: D.hull * h, max: D.hull, dead: false, sh: strong(key) ? D.shield : 0, shMax: strong(key) ? D.shield : 0 }; });
  const wings = [];
  ships.forEach((s, i) => { const D = SHIPS[s.key]; if (D.wings) for (const [ck, nw] of D.wings) for (let k = 0; k < nw; k++) wings.push({ key: ck, n: CRAFT[ck].n, max: CRAFT[ck].n, car: i, refill: 0 }); });
  return { faction: f.faction, ships, wings, runs: ships.some((s) => s.shMax > 0), smoke: !!FACTIONS[f.faction].smoke, v0: ships.reduce((a, s) => a + SHIPS[s.key].cost * s.hp / s.max, 0), retreatAt: FACTIONS[f.faction].retreatAt || 0, jump: null, gone: false, left: [], lost: [] };
}
const alive = (S) => S.ships.filter((s) => !s.dead);
const value = (S) => S.gone ? 0 : S.ships.reduce((a, s) => a + (s.dead ? 0 : SHIPS[s.key].cost * s.hp / s.max), 0);
const carrierAlive = (S, w) => !S.ships[w.car].dead && !S.gone;

// what side X puts out against side Y in one step: damage to ships by weapon, and kills of Y's craft
function output(X, Y, dt, luck) {
  const ys = alive(Y), pool = [];
  if (!ys.length) return { pool, pdDps: 0, huntDps: 0 };
  let pd = 0; for (const s of ys) pd += info(s.key).pd;
  let hunters = 0; for (const w of Y.wings) if (CRAFT[w.key].hunts.includes('missile')) hunters += w.n;
  const pdLocal = (pd + hunters * RES.craftPd) / ys.length * (1 + Math.min(RES.clumpMax, (ys.length - 1) * RES.clump));
  // the range Y keeps (each ship's stance distance, weighted by its damage) and how fast it can keep it
  let kd = 0, kv = 0, kw = 0;
  for (const s of ys) { const I = info(s.key); if (!I.dps || I.d.cls === 'carrier' || I.d.cls === 'transport') continue; kd += I.dps * BATTLE.stances[bestStance(s.key)] * I.longest; kv += I.dps * I.d.speed; kw += I.dps; }
  const keep = kw ? kd / kw : 0, keepV = kw ? kv / kw : 1;
  const run = X.runs ? RES.shieldRun : X.smoke ? RES.smoke.close : 1;
  for (const s of alive(X)) for (const [w] of SHIPS[s.key].guns) {
    const W = WEAPONS[w]; if (W.kind === 'pd') continue;
    let raw = wdps(w) * uptime(s.key, w) * dt * luck * run;
    if (W.range < keep * 0.97) raw *= Math.max(RES.kite.min, Math.min(1, (SHIPS[s.key].speed / keepV - RES.kite.lo) / RES.kite.span));
    if (W.kind === 'shell') raw *= hitShell(W);
    else if (W.kind === 'beam') raw *= W.hit ?? 0.9;
    else raw *= leak(W, pdLocal, W.kind === 'missile' ? (W.salvo || 1) : 1.5);
    if (Y.smoke) raw *= W.kind === 'shell' || W.kind === 'beam' ? RES.smoke.gun : RES.smoke.guided;
    pool.push([w, raw]);
  }
  // craft at ships: bombers' torpedoes in sorties, drones strafing what their cannon can hurt
  for (const w of X.wings) {
    const CD = CRAFT[w.key]; if (w.n <= 0) continue;
    if (CD.torps) { const T = WEAPONS[CD.torp]; pool.push([CD.torp, w.n * CD.torps * T.dmg / RES.sortie * (carrierAlive(X, w) ? 1 : 0.2) * leak(T, pdLocal, CD.n) * dt * luck * (Y.smoke ? RES.smoke.craft : 1)]); }
    else if (CD.board) { const avg = ys.reduce((a, s) => a + s.max, 0) / ys.length; pool.push(['board', w.n * RES.board * avg / 100 * dt * luck]); }     // (a ship's worth of hull per its crew's worth of boarders)
    else if (CD.hunts.includes('ship')) { const G = WEAPONS[CD.gun]; pool.push([CD.gun, w.n * G.rof * G.dmg * K.craftHit.ship * RES.strafe * dt * luck]); }
  }
  // X's point defence and its hunting craft against Y's craft
  let myPd = 0; for (const s of alive(X)) myPd += info(s.key).pd;
  const P = WEAPONS.pd; let hunt = 0;
  for (const w of X.wings) if (CRAFT[w.key].hunts.includes('craft')) { const G = WEAPONS[CRAFT[w.key].gun]; hunt += w.n * G.rof * G.dmg * K.craftHit.craft * RES.dogfight; }
  const pdDps = myPd * P.rof * P.kill * K.pdCraft * P.dmg * RES.pdOnCraft;
  return { pool, pdDps: pdDps * luck, huntDps: hunt * luck };
}

// damage on the weakest first (RES.focus of it), the rest spread over the fleet by size
function apply(Y, pool, trace) {
  if (trace) for (const [w, raw] of pool) { const ys = alive(Y); if (ys.length) trace[w] = (trace[w] || 0) + raw * ys.reduce((a, s) => a + through(w, s.key), 0) / ys.length; }
  const ys = alive(Y); if (!ys.length) return;
  const back = (s) => ['carrier', 'transport'].includes(SHIPS[s.key].cls), size = (s) => s.max * (back(s) ? RES.backline : 1);
  const totalMax = ys.reduce((a, s) => a + size(s), 0), chain = [];
  for (const [w, raw] of pool) {
    if (raw <= 0) continue;
    for (const s of ys) hurt(s, w, raw * (1 - RES.focus) * (size(s) / totalMax));
    chain.push([w, raw * RES.focus]);
  }
  // the weakest first; the ships kept back last, while there is anything in front of them
  const order = ys.filter((s) => s.hp > 0).sort((p, q) => back(p) - back(q) || p.hp - q.hp || SHIPS[p.key].cost - SHIPS[q.key].cost);
  let i = 0;
  for (const c of chain) {
    while (c[1] > 1e-9 && i < order.length) {
      const s = order[i];
      if (s.sh > 0 && c[0] !== 'board') { const a = Math.min(s.sh, c[1]); s.sh -= a; c[1] -= a; if (c[1] <= 1e-9) break; }
      const f = through(c[0], s.key), d = c[1] * f;
      if (d < s.hp) { s.hp -= d; c[1] = 0; }
      else { c[1] -= s.hp / f; s.hp = 0; i++; }
    }
  }
  for (const s of ys) if (s.hp <= 0 && !s.dead) { s.dead = true; s.hp = 0; Y.lost.push(s.key); }
}
// craft lost to point defence and to the enemy's fighters and drones, by how exposed each kind is
function attrition(Y, pdDps, huntDps, dt) {
  const ws = Y.wings.filter((w) => w.n > 0); if (!ws.length) return;
  const exp = (w) => { const CD = CRAFT[w.key]; return CD.board ? RES.boardExposure : CD.torps ? RES.exposure.bomber : CD.hunts.includes('ship') ? RES.exposure.strafer : RES.exposure.fighter; };
  const wPd = ws.reduce((a, w) => a + w.n * exp(w), 0), wAll = ws.reduce((a, w) => a + w.n, 0);
  for (const w of ws) {
    const hp = CRAFT[w.key].hp, dmg = (wPd ? pdDps * w.n * exp(w) / wPd : 0) + (wAll ? huntDps * w.n / wAll : 0);
    w.n = Math.max(0, w.n - dmg * dt / hp);
  }
}

export function resolve(opt = {}) {
  const r = { rs: ((opt.seed ?? 1) ^ 0x51ed27) | 0 };
  const S = { a: mkSide(opt.a), b: mkSide(opt.b) };
  const bl = { a: 1 + RES.luckBattle * gauss(r), b: 1 + RES.luckBattle * gauss(r) };
  let t = RES.approach;
  const on = (k) => !S[k].gone && alive(S[k]).length > 0;
  while (on('a') && on('b') && t < K.limit) {
    const dt = RES.dt;
    const la = Math.max(0.3, bl.a * (1 + RES.luck * gauss(r))), lb = Math.max(0.3, bl.b * (1 + RES.luck * gauss(r)));
    const oa = output(S.a, S.b, dt, la), ob = output(S.b, S.a, dt, lb);
    apply(S.b, oa.pool, opt.trace && (opt.trace.a ||= {})); apply(S.a, ob.pool, opt.trace && (opt.trace.b ||= {}));
    attrition(S.b, oa.pdDps, oa.huntDps, dt); attrition(S.a, ob.pdDps, ob.huntDps, dt);
    for (const k of ['a', 'b']) for (const s of alive(S[k])) if (s.shMax > 0 && s.sh < s.shMax) s.sh = Math.min(s.shMax, s.sh + RES.shieldBack * s.shMax * dt);     // (GC 0.99.8) strong shields come back
    for (const k of ['a', 'b']) {
      const X = S[k], Y = S[k === 'a' ? 'b' : 'a'];
      for (const w of X.wings) { if (w.n < w.max && carrierAlive(X, w) && w.n > -1) { w.refill += dt; if (w.refill >= K.refill) { w.refill = 0; w.n = Math.min(w.max, w.n + 1); } } }
      if (X.retreatAt > 0 && X.jump == null && value(X) < X.retreatAt * X.v0 && value(Y) > value(X)) X.jump = BATTLE.jump;
    }
    t += dt;
    for (const k of ['a', 'b']) {
      const X = S[k]; if (X.jump == null || X.gone) continue;
      X.jump -= dt;
      if (X.jump <= 0) { X.gone = true; for (const s of alive(X)) X.left.push({ key: s.key, hull: s.hp / s.max }); }
    }
  }
  const out = (k) => ({ lost: [...S[k].lost], left: S[k].gone ? [...S[k].left] : alive(S[k]).map((s) => ({ key: s.key, hull: s.hp / s.max })) });
  const ra = on('a'), rb = on('b');
  return { a: out('a'), b: out('b'), winner: ra && !rb ? 'a' : rb && !ra ? 'b' : null, t };
}
