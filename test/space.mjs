// The space battle's rules, headless (docs/SPACE.md; js/space/sim.js): `node test/space.mjs`. One JSON line a check, then
// 'no faults found' or the FAULTS. A fault is anything thrown, a number that is not a number, a battle that does not end,
// a result that does not add up, a counter that does not counter, a save that does not continue the same, a resolve far
// from what play gives, or a step too slow.
import { Battle, resolve, damage, partWorld } from '../js/space/sim.js';
import { SHIPS, BATTLE } from '../js/space/config.js';
import { partDown } from '../js/space/combat.js';

const bad = [], DT = BATTLE.dt;
const say = (o) => console.log(JSON.stringify(o));
const fault = (m) => bad.push(m);
const cost = (l) => l.reduce((a, k) => a + SHIPS[k].cost, 0);
const F = (s) => s.split(',').flatMap((x) => { const [k, n] = x.split('*'); return Array(+(n || 1)).fill(k); });
// a fleet of n ships of a faction, the mix a player might bring (always a frigate; carriers from 6 ships up)
function fleet(f, n, seed) {
  let a = seed * 9301 + 49297; const r = () => (a = (a * 9301 + 49297) % 233280) / 233280;
  const mix = [['corvette', 0.22], ['frigate', 0.34], ['destroyer', 0.2], ['cruiser', 0.14], ['carrier', 0.1]], want = { corvette: 0, frigate: 1, destroyer: 0, cruiser: 0, carrier: 0 };
  for (let i = 1; i < n; i++) { let x = r(), c = 'frigate'; for (const [k, p] of mix) { if (x < p) { c = k; break; } x -= p; } if (c === 'carrier' && (n < 6 || want.carrier >= Math.ceil(n / 8))) c = 'cruiser'; want[c]++; }
  return Object.entries(want).flatMap(([c, k]) => Array(k).fill(f + '_' + c));
}
// every number in the battle's state is a number
function finite(b, where) {
  let n = 0;
  const walk = (o, p) => {
    if (typeof o === 'number') { if (!Number.isFinite(o) && n++ < 3) fault(`${where}: ${p} is ${o}`); return; }
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) o.forEach((v, i) => walk(v, p + '[' + i + ']'));
    else for (const k in o) walk(o[k], p + '.' + k);
  };
  walk({ t: b.t, ships: b.ships, craft: b.craft, shots: b.shots, wings: b.wings, sides: b.sides }, 'b');
  const H = [BATTLE.field / 2 + 1, BATTLE.field / 4 + 1, BATTLE.field / 2 + 1];
  for (const s of b.ships) if (s.pos.some((v, i) => Math.abs(v) > H[i]) && n++ < 3) fault(`${where}: ship ${s.id} outside the field at ${s.pos.map(Math.round)}`);
}
// a result adds up: every ship lost or left, hulls 0..1, the winner the side still on the field
function sane(b, A, B, where) {
  const r = b.result();
  for (const [k, list] of [['a', A], ['b', B]]) {
    if (r[k].lost.length + r[k].left.length !== list.length) fault(`${where}: side ${k} has ${r[k].lost.length} lost and ${r[k].left.length} left of ${list.length}`);
    for (const x of r[k].left) if (!(x.hull > 0 && x.hull <= 1)) fault(`${where}: a ship left with hull ${x.hull}`);
  }
  const on = (k) => b.ships.filter((s) => s.side === k && !s.dead && !s.gone).length;
  if (!b.over) fault(`${where}: not over after ${Math.round(b.t)} s`);
  else if (b.over.why === 'time') { if (b.over.winner !== null) fault(`${where}: a winner on time`); }
  else if (b.over.winner && (!on(b.over.winner) || on(b.over.winner === 'a' ? 'b' : 'a'))) fault(`${where}: winner ${b.over.winner} but ships on the field a ${on('a')} b ${on('b')}`);
  if (b.t > 1800 + 1) fault(`${where}: ran past the limit (${Math.round(b.t)} s)`);
  return r;
}
const run = (b, sec, each) => { const n = Math.round(sec / DT); for (let i = 0; i < n && !b.over; i++) { b.step(DT); if (each) for (const e of b.events) each(e); b.events.length = 0; } };
const lostShare = (r, k, list) => (r[k].lost.reduce((a, x) => a + SHIPS[x].cost, 0) + r[k].left.reduce((a, x) => a + SHIPS[x.key].cost * (1 - x.hull), 0)) / cost(list);

// ---------------------------------------------------------------- AI against AI, to the end
try {
  for (const [n, seed] of [[5, 11], [8, 23], [12, 37], [16, 41], [20, 53], [25, 67]]) {
    const A = fleet('fed', n, seed), B = fleet('foundry', n, seed + 1), where = `battle ${n}v${n} seed ${seed}`;
    const b = new Battle({ seed, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } });
    const ev = {}; let i = 0;
    while (!b.over && b.t < 1900) { b.step(DT); for (const e of b.events) ev[e.t] = (ev[e.t] || 0) + 1; b.events.length = 0; if (++i % 900 === 0) finite(b, where); }
    finite(b, where);
    const r = sane(b, A, B, where);
    if (!ev.fire || !ev.hit || !ev.kill) fault(`${where}: a battle with no ${!ev.fire ? 'fire' : !ev.hit ? 'hits' : 'kills'}`);
    say({ check: 'battle', n, seed, winner: r.winner, why: b.over && b.over.why, t: Math.round(r.t), lost: [r.a.lost.length, r.b.lost.length], value: [cost(A), cost(B)], craftLost: b.stats.craftLost, events: ev });
  }
} catch (e) { fault('AI battles threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- counters
// point defence: a salvo at a tight group of pickets (two mounts each) is mostly shot down; at the same group with its
// point defence gone, it is not
try {
  // the first salvo's missiles: those fired in the first half second
  const count = (pd) => {
    const b = new Battle({ seed: 5, a: { faction: 'fed', ships: F('fed_frigate*2') }, b: { faction: 'foundry', ships: F('foundry_corvette*5') }, ai: { a: false, b: false } });
    const [f1, f2, ...pk] = b.ships;
    f1.pos = [-100, 0, -5000]; f2.pos = [100, 0, -5000];
    pk.forEach((s, i) => { s.pos = [(i - 2) * 140, (i % 2) * 60, 0]; if (!pd) s.parts.forEach((p, j) => { if (p.kind === 'pd') partDown(b, s, j); }); });
    b.events.length = 0;
    b.order(pk.map((s) => s.id), { k: 'hold' }); b.order([f1.id, f2.id], { k: 'hold' });
    for (const g of [...f1.guns, ...f2.guns]) g.cd = g.w === 'missile' ? 0 : 999;
    let t0 = null; const ids = new Set(), down = new Set(), seen = new Map();
    for (let i = 0; i < 30 * 40 && !b.over; i++) {
      b.step(DT);
      for (const sh of b.shots) if (sh.kind === 'missile' && !seen.has(sh.id)) { t0 ??= b.t; if (b.t - t0 < 0.5) ids.add(sh.id); seen.set(sh.id, sh); }
      for (const e of b.events) if (e.t === 'shotDown' && ids.has(e.shot)) down.add(e.shot);
      b.events.length = 0;
      for (const g of [...f1.guns, ...f2.guns]) if (g.w === 'missile' && t0 !== null) g.cd = 999;      // one salvo only
    }
    const reached = [...ids].filter((id) => !down.has(id) && seen.get(id).life > 0).length;
    return { fired: ids.size, down: down.size, reached };
  };
  const withPd = count(true), noPd = count(false);
  say({ check: 'pd against a salvo', withPd, noPd });
  if (withPd.fired < 8) fault(`pd: the salvo was only ${withPd.fired} missiles`);
  if (!(withPd.down > 0.5 * withPd.fired)) fault(`pd: ten mounts downed only ${withPd.down} of ${withPd.fired} missiles`);
  if (noPd.down > 0 || noPd.reached < 0.8 * noPd.fired) fault(`pd: with no point defence ${noPd.down} were downed and ${noPd.reached} of ${noPd.fired} reached`);
} catch (e) { fault('pd check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// flanking: corvettes firing on a Foundry cruiser from behind do clearly more per hit than from in front
try {
  const perHit = (z) => {
    const b = new Battle({ seed: 9, a: { faction: 'fed', ships: F('fed_corvette*3') }, b: { faction: 'foundry', ships: F('foundry_cruiser') }, ai: { a: false, b: false } });
    const C = b.ships.find((s) => s.side === 'b'), cs = b.ships.filter((s) => s.side === 'a');
    C.pos = [0, 0, 0]; C.fwd = [0, 0, 1]; C.order = { k: 'move', to: [0, 0, 0], face: [0, 0, 1] };
    for (const g of C.guns) g.part >= 0 && partDown(b, C, g.part);           // it cannot shoot back: only the armour is measured
    cs.forEach((s, i) => { s.pos = [(i - 1) * 120, 0, z]; s.fwd = [0, 0, -Math.sign(z)]; });
    b.order(cs.map((s) => s.id), { k: 'hold' });
    let sum = 0, n = 0; const faces = {};
    run(b, 40, (e) => { if (e.t === 'hit' && e.ship === C.id && !e.shield && n < 40) { sum += e.dmg; n++; faces[e.face] = (faces[e.face] || 0) + 1; } });
    return { perHit: n ? +(sum / n).toFixed(2) : 0, hits: n, faces };
  };
  const rear = perHit(-1500), front = perHit(1500);
  say({ check: 'flanking', rear, front, ratio: +(rear.perHit / front.perHit).toFixed(2) });
  if (rear.hits < 20 || front.hits < 20) fault(`flanking: too few hits to measure (${rear.hits}, ${front.hits})`);
  if (!(rear.perHit > 1.3 * front.perHit)) fault(`flanking: from behind ${rear.perHit} a hit against ${front.perHit} from in front`);
  if (!((rear.faces.rear || 0) > rear.hits * 0.8) || !((front.faces.front || 0) > front.hits * 0.8)) fault(`flanking: hits not on the facing they came from ${JSON.stringify([rear.faces, front.faces])}`);
} catch (e) { fault('flanking check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// an engine shot down: the ship no longer accelerates (it drifts on, turning slowly); one with its engine does
try {
  const b = new Battle({ seed: 13, a: { faction: 'fed', ships: F('fed_destroyer*2,fed_cruiser') }, b: { faction: 'foundry', ships: F('foundry_destroyer*2') }, ai: { a: false, b: false } });
  const [T, U] = b.ships.filter((s) => s.side === 'b'), fed = b.ships.filter((s) => s.side === 'a');
  for (const s of [T, U]) for (const g of s.guns) g.cd = 1e6;                 // the targets hold their fire
  U.pos = [5000, 0, 6000]; U.order = { k: 'hold', at: [5000, 0, 6000] };     // the one that keeps its engine, out of reach
  b.order([T.id], { k: 'move', to: [-3000, 1000, 2000] });
  b.order(fed.map((s) => s.id), { k: 'attack', target: T.id, part: 0 });
  // fire on the engine until it goes down, then cease fire
  let down = null;
  for (let i = 0; i < 30 * 240 && down === null && !T.dead; i++) { b.step(DT); for (const e of b.events) if (e.t === 'partDown' && e.ship === T.id && e.part === 0) down = b.t; b.events.length = 0; }
  b.order(fed.map((s) => s.id), { k: 'hold' }); for (const s of fed) for (const g of s.guns) g.cd = 1e6;
  b.shots.forEach((sh) => { sh.dead = true; });
  // then each is told to go somewhere new: for ten seconds, how much does its velocity change?
  const dv = (S) => {
    b.order([S.id], { k: 'move', to: [S.pos[0] + 3000, S.pos[1] - 500, S.pos[2] - 3000] });
    const v0 = [...S.vel], f0 = [...S.fwd]; run(b, 10);
    return { dv: +Math.hypot(S.vel[0] - v0[0], S.vel[1] - v0[1], S.vel[2] - v0[2]).toFixed(3), speed: +Math.hypot(...S.vel).toFixed(2), turned: +(Math.acos(Math.min(1, f0[0] * S.fwd[0] + f0[1] * S.fwd[1] + f0[2] * S.fwd[2])) * 180 / Math.PI).toFixed(1) };
  };
  const dead = down !== null && !T.dead ? dv(T) : null, live = !U.dead ? dv(U) : null;
  say({ check: 'engine down', downAt: down && Math.round(down), dead, live });
  if (down === null || T.dead) fault(`engine: the engine was ${down === null ? 'never shot down' : 'down but the ship died'}`);
  else if (!(dead.dv < 0.01)) fault(`engine: a ship with its engine down changed speed by ${dead.dv} m/s`);
  if (!live || !(live.dv > 5)) fault(`engine: a ship with its engine changed speed by only ${live && live.dv} m/s`);
} catch (e) { fault('engine check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// the Federation's light shield: point defence rounds and craft cannon stop at it; heavy shells and torpedoes go through
try {
  const b = new Battle({ seed: 17, a: { faction: 'fed', ships: F('fed_cruiser') }, b: { faction: 'foundry', ships: F('foundry_cruiser') }, ai: { a: false, b: false } });
  const S = b.ships[0], at = partWorld(S, 1), dir = [0, 0, -1], out = {};
  for (const w of ['pd', 'gunCraft', 'mdLight', 'mdHeavy', 'torpedo']) {
    const h0 = S.hull, s0 = S.shield; damage(b, S, w, dir, at);
    out[w] = { hull: +(h0 - S.hull).toFixed(2), shield: +(s0 - S.shield).toFixed(2) };
  }
  say({ check: 'light shield', shield: S.shieldMax, ...out });
  // (GC 0.99) the light shield stops only the small fast stuff (point defence, craft cannon); a light mass driver gets through
  for (const w of ['pd', 'gunCraft']) if (out[w].hull !== 0 || !(out[w].shield > 0)) fault(`shield: a ${w} hit took ${out[w].hull} off the hull and ${out[w].shield} off the shield`);
  for (const w of ['mdLight', 'mdHeavy', 'torpedo']) if (!(out[w].hull > 0) || out[w].shield !== 0) fault(`shield: a ${w} hit took ${out[w].hull} off the hull and ${out[w].shield} off the shield`);
  // and the Foundry has none: a point defence round on its armour does a little
  const T = b.ships[1], h0 = T.hull; damage(b, T, 'pd', [0, 0, 1], T.pos);
  if (!(T.hull < h0)) fault('shield: the Foundry stopped a round with a shield it does not have');
} catch (e) { fault('shield check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// a dead hangar launches nothing; a live one does
try {
  const b = new Battle({ seed: 19, a: { faction: 'fed', ships: F('fed_carrier*2,fed_cruiser') }, b: { faction: 'foundry', ships: F('foundry_cruiser*2') }, ai: { a: false, b: true } });
  const [C1, C2] = b.ships.filter((s) => s.key === 'fed_carrier');
  C1.parts.forEach((p, i) => { if (p.kind === 'hangar') partDown(b, C1, i); });
  const wl = new Set(b.wings.filter((w) => w.carrier === C1.id).map((w) => w.id)), launches = { dead: 0, live: 0 };
  run(b, 60, (e) => { if (e.t === 'launch') launches[wl.has(e.wing) ? 'dead' : 'live']++; });
  const out1 = b.craft.filter((c) => c.carrier === C1.id && c.state !== 'docked').length, out2 = b.craft.filter((c) => c.carrier === C2.id && c.state !== 'docked').length;
  say({ check: 'dead hangar', launches, craftOut: { deadHangar: out1, liveHangar: out2 } });
  if (launches.dead || out1) fault(`hangar: a carrier with its hangars down launched (${launches.dead} wings, ${out1} craft out)`);
  if (!launches.live || !out2) fault('hangar: a carrier with its hangars launched nothing');
} catch (e) { fault('hangar check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- a save in the middle continues the same
try {
  const A = fleet('fed', 10, 71), B = fleet('foundry', 10, 72);
  const b = new Battle({ seed: 73, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } });
  run(b, 75);
  const json = JSON.stringify(b.save()), c = Battle.load(JSON.parse(json));
  if (JSON.stringify(c.save()) !== json) fault('save: a loaded battle saves differently');
  let same = true, at = null;
  for (let i = 0; i < 30 * 1800 && !(b.over && c.over); i++) {
    b.step(DT); c.step(DT); b.events.length = 0; c.events.length = 0;
    if (i % 600 === 0 && same && JSON.stringify(b.save()) !== JSON.stringify(c.save())) { same = false; at = Math.round(b.t); }
  }
  const rb = JSON.stringify(b.result()), rc = JSON.stringify(c.result());
  say({ check: 'save and load', saved: Math.round(JSON.parse(json).t), bytes: json.length, end: Math.round(b.t), same: same && rb === rc, winner: b.result().winner });
  if (!same) fault(`save: the loaded battle went another way from ${at} s`);
  if (rb !== rc) fault('save: the loaded battle ended differently');
  sane(b, A, B, 'save');
} catch (e) { fault('save check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- resolve against the average of play
try {
  const pairs = [
    ['even', fleet('fed', 8, 11), fleet('foundry', 8, 12)],
    ['fed bigger', fleet('fed', 12, 31), fleet('foundry', 8, 32)],
    ['foundry bigger', fleet('fed', 6, 7), fleet('foundry', 10, 8)],
    ['missiles into point defence', F('fed_frigate*6,fed_cruiser'), F('foundry_corvette*4,foundry_cruiser,foundry_destroyer')],
    ['carriers against the line', F('fed_carrier*2,fed_corvette*2,fed_cruiser'), F('foundry_frigate*4,foundry_destroyer*2,foundry_cruiser')],
  ];
  let agree = 0;
  for (const [name, A, B] of pairs) {
    const P = [], Q = [];
    for (let s = 1; s <= 4; s++) { const b = new Battle({ seed: 500 + s * 17, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } }); while (!b.over) { b.step(DT); b.events.length = 0; } const r = sane(b, A, B, 'resolve play ' + name); P.push({ w: r.winner, la: lostShare(r, 'a', A), lb: lostShare(r, 'b', B), t: r.t }); }
    for (let s = 1; s <= 16; s++) {
      const r = resolve({ seed: s, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B } });
      for (const k of ['a', 'b']) if (r[k].lost.length + r[k].left.length !== (k === 'a' ? A : B).length || r[k].left.some((x) => !(x.hull > 0 && x.hull <= 1))) fault(`resolve ${name}: side ${k} does not add up`);
      if (!Number.isFinite(r.t)) fault(`resolve ${name}: t is ${r.t}`);
      Q.push({ w: r.winner, la: lostShare(r, 'a', A), lb: lostShare(r, 'b', B), t: r.t });
    }
    const avg = (L, k) => +(L.reduce((a, x) => a + x[k], 0) / L.length).toFixed(2), wins = (L) => ({ a: L.filter((x) => x.w === 'a').length, b: L.filter((x) => x.w === 'b').length });
    // the margin: a quarter of the fleet's value, and the spread of play's own average (a close fight swings)
    const se = (L, k) => { const m = L.reduce((a, x) => a + x[k], 0) / L.length; return Math.sqrt(L.reduce((a, x) => a + (x[k] - m) ** 2, 0) / (L.length - 1) / L.length); };
    const margin = +(0.25 + Math.max(se(P, 'la'), se(P, 'lb'))).toFixed(2);
    const pw = wins(P), qw = wins(Q), pm = pw.a > pw.b ? 'a' : pw.b > pw.a ? 'b' : null, qm = qw.a > qw.b ? 'a' : qw.b > qw.a ? 'b' : null;
    const ok = pm === null || pm === qm; if (ok) agree++;
    const la = [avg(P, 'la'), avg(Q, 'la')], lb = [avg(P, 'lb'), avg(Q, 'lb')];
    say({ check: 'resolve', pair: name, ships: [A.length, B.length], played: { wins: pw, lost: [la[0], lb[0]], t: Math.round(avg(P, 't')) }, resolved: { wins: qw, lost: [la[1], lb[1]], t: Math.round(avg(Q, 't')) }, margin });
    if (Math.abs(la[0] - la[1]) > margin || Math.abs(lb[0] - lb[1]) > margin) fault(`resolve ${name}: losses ${la[1]}/${lb[1]} against ${la[0]}/${lb[0]} in play (margin ${margin})`);
  }
  if (agree < pairs.length - 1) fault(`resolve: the same winner as play in only ${agree} of ${pairs.length}`);
  // the same seed resolves the same
  const A = fleet('fed', 9, 3), B = fleet('foundry', 9, 4);
  if (JSON.stringify(resolve({ seed: 4, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B } })) !== JSON.stringify(resolve({ seed: 4, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B } }))) fault('resolve: the same seed resolved differently');
} catch (e) { fault('resolve check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- speed: 50 ships and their craft
try {
  const A = F('fed_carrier*3,fed_corvette*6,fed_frigate*8,fed_destroyer*5,fed_cruiser*3'), B = F('foundry_carrier*3,foundry_corvette*6,foundry_frigate*8,foundry_destroyer*5,foundry_cruiser*3');
  const b = new Battle({ seed: 77, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } });
  run(b, 25);
  let sum = 0, worst = 0, n = 0, shots = 0, craft = 0;
  for (let i = 0; i < 600 && !b.over; i++) {
    const t0 = performance.now(); b.step(DT); const d = performance.now() - t0; b.events.length = 0;
    sum += d; n++; if (d > worst) worst = d; shots = Math.max(shots, b.shots.length); craft = Math.max(craft, b.craft.filter((c) => c.state !== 'docked').length);
  }
  const ms = sum / n;
  say({ check: 'speed', ships: A.length + B.length, craftOut: craft, shots, msPerStep: +ms.toFixed(3), worst: +worst.toFixed(2), from: 25, to: Math.round(b.t) });
  if (!(ms < 3)) fault(`speed: ${ms.toFixed(2)} ms a step with ${A.length + B.length} ships`);
  if (craft < 120) fault(`speed: only ${craft} craft were out to measure with`);
} catch (e) { fault('speed check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- (GC 0.99.5) a station of ours in the fight
// built from the station game's own parts (a stand-in of each level): it has guns, point defence, targets and a squadron; it
// never moves and never jumps; its power to the guns makes them fire faster than its power to the shields; the result carries
// it for the war map (its hull, each part by the station game's id, the parts lost, destroyed or not)
try {
  const { standIn, stationDef, registerStation, STATION_KEY } = await import('../js/space/station.js');
  for (const lv of [1, 3, 5]) {
    const def = stationDef(await standIn(lv, 7), { level: lv }); registerStation(def);
    const ids = new Set(def.partIds), where = `station level ${lv}`;
    if (!def.guns.length || !def.parts.length || ids.size !== def.parts.length) fault(`${where}: guns ${def.guns.length}, targets ${def.parts.length}, ids ${ids.size}`);
    if (lv >= 3 && !def.wings.length) fault(`${where}: no squadron`);
    const A = ['fed_cruiser', 'fed_frigate', 'fed_frigate', 'fed_corvette', STATION_KEY], B = fleet('foundry', 7, lv);
    const b = new Battle({ seed: 31 + lv, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } });
    const st = b.ships.find((s) => s.cls === 'station'), p0 = st.pos.slice();
    while (!b.over && b.t < 1900) { b.step(DT); b.events.length = 0; }
    finite(b, where);
    const r = b.result(), moved = Math.hypot(st.pos[0] - p0[0], st.pos[1] - p0[1], st.pos[2] - p0[2]);
    say({ check: 'station', level: lv, size: [def.L, def.W, def.H], hull: def.hull, guns: def.guns.length, targets: def.parts.length, wings: def.wings, over: b.over, t: Math.round(b.t), station: r.station && { hull: +r.station.hull.toFixed(2), lost: r.station.lost.length, destroyed: r.station.destroyed } });
    if (moved > 0.5 || st.gone) fault(`${where}: the station moved ${moved.toFixed(1)} m or left`);
    if (!r.station || r.station.parts.length !== def.parts.length || r.station.parts.some((p) => !ids.has(p.id) || !(p.hp >= 0 && p.hp <= 1))) fault(`${where}: the result's station is wrong: ${JSON.stringify(r.station).slice(0, 160)}`);
    if (r.station && r.station.destroyed !== !!st.dead) fault(`${where}: destroyed ${r.station.destroyed} but dead ${st.dead}`);
  }
  // power: the same fight for a minute and a half, all to the guns against all to the shields
  const shotsAt = (pw) => { const b = new Battle({ seed: 9, a: { faction: 'fed', ships: ['fed_frigate', STATION_KEY] }, b: { faction: 'foundry', ships: F('foundry_cruiser,foundry_destroyer') }, ai: { a: false, b: true } });
    const st = b.ships.find((s) => s.cls === 'station'); b.order([st.id], { k: 'power', v: pw }); let n = 0; run(b, 90, (e) => { if (e.t === 'fire' && e.ship === st.id) n++; }); return n; };
  const hi = shotsAt(1), lo = shotsAt(0);
  say({ check: 'station power', gunsFirst: hi, shieldsFirst: lo });
  if (!(hi > lo)) fault(`station power: all to the guns fired ${hi}, all to the shields ${lo}`);
  // (GC 0.99.6) the Foundry's station, attacked: its own model's parts, never moving, its result named by its side
  const { foundryStationDef, FOUNDRY_STATION } = await import('../js/space/station.js');
  for (const lv of [1, 5]) {
    registerStation(foundryStationDef(lv), FOUNDRY_STATION);
    const b = new Battle({ seed: 40 + lv, a: { faction: 'fed', ships: F('fed_cruiser*2,fed_destroyer*2,fed_frigate*2,fed_carrier') }, b: { faction: 'foundry', ships: ['foundry_destroyer', 'foundry_frigate', FOUNDRY_STATION] }, ai: { a: true, b: true } });
    const st = b.ships.find((s) => s.cls === 'station'), p0 = st.pos.slice(), where = `foundry station level ${lv}`;
    while (!b.over && b.t < 1900) { b.step(DT); b.events.length = 0; }
    finite(b, where);
    const r = b.result(), moved = Math.hypot(st.pos[0] - p0[0], st.pos[1] - p0[1], st.pos[2] - p0[2]);
    say({ check: 'foundry station', level: lv, hull: st.hullMax, over: b.over, t: Math.round(b.t), station: r.station && { side: r.station.side, hull: +r.station.hull.toFixed(2), lost: r.station.lost.length, destroyed: r.station.destroyed } });
    if (moved > 0.5) fault(`${where}: it moved ${moved.toFixed(1)} m`);
    if (!r.station || r.station.side !== 'b' || r.station.parts.length !== st.parts.length || r.station.parts.some((q, i) => q.id !== 'p' + i)) fault(`${where}: the result's station is wrong`);
  }
} catch (e) { fault('station check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

console.log(bad.length ? 'FAULTS:\n  ' + bad.join('\n  ') : 'no faults found');
process.exit(bad.length ? 1 : 0);
