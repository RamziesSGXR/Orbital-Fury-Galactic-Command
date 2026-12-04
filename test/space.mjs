// The space battle's rules, headless (docs/SPACE.md; js/space/sim.js): `node test/space.mjs`. One JSON line a check, then
// 'no faults found' or the FAULTS. A fault is anything thrown, a number that is not a number, a battle that does not end,
// a result that does not add up, a counter that does not counter, a save that does not continue the same, a resolve far
// from what play gives, or a step too slow.
import { Battle, resolve, damage, partWorld } from '../js/space/sim.js';
import { SHIPS, BATTLE, SMOKE, WEAPONS } from '../js/space/config.js';
import { partDown, canBear } from '../js/space/combat.js';
import { gunWorld } from '../js/space/ships.js';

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
// (DIRECTION.md: battles stay two to six minutes) none past BATTLE.length.max
try {
  for (const [n, seed] of [[5, 11], [8, 23], [12, 37], [16, 41], [20, 53], [25, 67]]) {
    const A = fleet('fed', n, seed), B = fleet('foundry', n, seed + 1), where = `battle ${n}v${n} seed ${seed}`;
    const b = new Battle({ seed, a: { faction: 'fed', ships: A }, b: { faction: 'foundry', ships: B }, ai: { a: true, b: true } });
    const ev = {}; let i = 0;
    while (!b.over && b.t < 1900) { b.step(DT); for (const e of b.events) ev[e.t] = (ev[e.t] || 0) + 1; b.events.length = 0; if (++i % 900 === 0) finite(b, where); }
    finite(b, where);
    const r = sane(b, A, B, where);
    if (!ev.fire || !ev.hit || !ev.kill) fault(`${where}: a battle with no ${!ev.fire ? 'fire' : !ev.hit ? 'hits' : 'kills'}`);
    if (r.t > BATTLE.length.max) fault(`${where}: it took ${Math.round(r.t)} s (battles stay two to six minutes: BATTLE.length)`);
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
    // (GC 0.99.8) the Talon (strong shields, beams, hit and run) and the Molt (smoke, boarders)
    ['talon even', fleet('fed', 8, 11), fleet('talon', 8, 12)],
    ['talon bigger', fleet('fed', 6, 7), fleet('talon', 10, 8)],
    ['fed bigger than the talon', fleet('fed', 12, 31), fleet('talon', 8, 32)],
    ['missiles into strong shields', F('fed_frigate*6,fed_cruiser'), F('talon_frigate*3,talon_cruiser,talon_destroyer')],
    ['molt even', fleet('fed', 8, 11), fleet('molt', 8, 12)],
    ['molt bigger', fleet('fed', 6, 7), fleet('molt', 10, 8)],
    ['fed bigger than the molt', fleet('fed', 12, 31), fleet('molt', 8, 32)],
    ['carriers against the swarm', F('fed_carrier*2,fed_corvette*2,fed_cruiser'), F('molt_carrier,molt_frigate*3,molt_cruiser,molt_corvette*3')],
  ];
  let agree = 0;
  for (const [name, A, B] of pairs) {
    const P = [], Q = [], fb = SHIPS[B[0]].faction;
    for (let s = 1; s <= 4; s++) { const b = new Battle({ seed: 500 + s * 17, a: { faction: 'fed', ships: A }, b: { faction: fb, ships: B }, ai: { a: true, b: true } }); while (!b.over) { b.step(DT); b.events.length = 0; } const r = sane(b, A, B, 'resolve play ' + name); P.push({ w: r.winner, la: lostShare(r, 'a', A), lb: lostShare(r, 'b', B), t: r.t }); }
    for (let s = 1; s <= 16; s++) {
      const r = resolve({ seed: s, a: { faction: 'fed', ships: A }, b: { faction: fb, ships: B } });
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

// ---------------------------------------------------------------- (GC 0.99.9) the enemy stations' defences, each its own way
// as many as the level says, ringed in front of their station, never moving; a Talon pylon is untouched while the spire's
// shield takes the hit and hurt once it is down; the Molt's pods breed boarders and sit in their own smoke; the Foundry's
// blocks shell with their siege drivers; and attacking a Talon spire ends (an AI that can hurt nothing pulls back)
try {
  const { enemyStationDef, enemyStationKey, registerStation, enemyDefences } = await import('../js/space/station.js');
  const { damage: hit } = await import('../js/space/combat.js');
  const want = { foundry: [1, 2, 2, 3, 3], talon: [2, 3, 4, 5, 6], molt: [1, 2, 3, 4, 5] }, kind = { foundry: 'foundry_gunblock', talon: 'talon_pylon', molt: 'molt_pod' };
  for (const E in want) {
    const n = [1, 2, 3, 4, 5].map((lv) => enemyDefences(E, lv).length).join(',');
    if (n !== want[E].join(',') || enemyDefences(E, 3).some((k) => k !== kind[E] || !SHIPS[k] || SHIPS[k].cls !== 'platform')) fault(`enemy defences: ${E} by level ${n}`);
    const key = enemyStationKey(E); registerStation(enemyStationDef(E, 3, null), key);
    const b = new Battle({ seed: 3, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_frigate'] }, b: { faction: E, ships: [E + '_corvette', key, ...enemyDefences(E, 3)] }, ai: { a: false, b: true } });
    const st = b.ships.find((x) => x.cls === 'station'), P = b.ships.filter((x) => x.cls === 'platform'), p0 = P.map((x) => x.pos.slice());
    for (const x of b.ships) if (x.side === 'a') { x.pos = [x.pos[0], st.pos[1], st.pos[2] - 5200]; x.order = { k: 'hold' }; }     // (ours in their guns' reach)
    if (P.some((x) => x.side !== 'b' || x.pos[2] > st.pos[2])) fault(`enemy defences: ${E}'s are not in front of their station`);
    let fired = 0, launch = 0; run(b, 40, (e) => { if (e.t === 'fire' && P.some((x) => x.id === e.ship)) fired++; if (e.t === 'launch') { const w = b.get(e.wing); if (w && P.some((x) => x.id === w.carrier)) launch++; } });
    const moved = Math.max(...P.map((x, i) => Math.hypot(x.pos[0] - p0[i][0], x.pos[1] - p0[i][1], x.pos[2] - p0[i][2])));
    const r = { E, n: P.length, moved: +moved.toFixed(2), fired, launch, smoke: P.filter((x) => x.smoke).length };
    if (E === 'talon') {
      const T = P[0], h0 = T.hull, s0 = st.shield; hit(b, T, 'mdHeavy', [0, 0, -1], T.pos, {}); r.covered = [h0 - T.hull, Math.round(s0 - st.shield)];
      st.shield = 0; hit(b, T, 'mdHeavy', [0, 0, -1], T.pos, {}); r.bare = Math.round(h0 - T.hull);
      if (r.covered[0] !== 0 || !(r.covered[1] > 0) || !(r.bare > 0)) fault(`enemy defences: a Talon pylon behind its shield ${JSON.stringify(r)}`);
    }
    say({ check: 'enemy defences', ...r });
    if (moved > 0.5) fault(`enemy defences: ${E}'s moved ${moved}`);
    if (E === 'molt' && (launch < 1 || r.smoke < 1)) fault(`enemy defences: the Molt's pods launched ${launch} and ${r.smoke} are in smoke`);
    if (E === 'foundry' && fired < 1) fault('enemy defences: the Foundry gun blocks never fired');
  }
  // attacking a Talon spire with its pylons ends, AI against AI, well inside the safety limit
  const key = enemyStationKey('talon'); registerStation(enemyStationDef('talon', 3, null), key); const ts = [];
  for (const seed of [3, 8]) {
    const b = new Battle({ seed, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette', 'fed_carrier'] }, b: { faction: 'talon', ships: ['talon_cruiser', 'talon_frigate', 'talon_corvette', 'talon_corvette', key, ...enemyDefences('talon', 3)] }, ai: { a: true, b: true } });
    while (!b.over && b.t < 1800) { b.step(DT); b.events.length = 0; }
    ts.push(Math.round(b.t)); if (!b.over || b.t > 900) fault(`enemy defences: attacking a Talon spire (seed ${seed}) ran ${Math.round(b.t)} s, ${JSON.stringify(b.over)}`);
  }
  say({ check: 'attacking a Talon spire ends', t: ts });
} catch (e) { fault('enemy defences check threw: ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10))[1]); }

// ---------------------------------------------------------------- (GC 0.99.9) hulks are out of the fight
// a ship with its engines out and no working gun (and no hangar making craft) does not hold a battle open: a side left with only
// hulks has lost ('crippled'), its hulks drift on and count as lost; one still able to fire keeps it going
try {
  const h = new Battle({ seed: 3, a: { faction: 'fed', ships: ['fed_cruiser'] }, b: { faction: 'foundry', ships: ['foundry_frigate', 'foundry_corvette'] }, ai: { a: false, b: true } });
  const ff = h.ships.find((s) => s.key === 'foundry_frigate'), fc = h.ships.find((s) => s.key === 'foundry_corvette');
  const strip = (s, guns) => s.parts.forEach((p, i) => { const k = SHIPS[s.key].parts[i].kind; if (k === 'engine' || (guns && k !== 'pd')) { p.alive = false; p.hp = 0; } });
  strip(ff, true); fc.hull = 0; fc.dead = true; run(h, 1);
  const r = h.result();
  say({ check: 'hulks out of the fight', over: h.over, lost: r.b.lost, left: r.b.left.map((x) => x.key) });
  if (!h.over || h.over.winner !== 'a' || h.over.why !== 'crippled' || !r.b.lost.includes('foundry_frigate') || r.b.left.length) fault(`hulks: a side left with a hulk ${JSON.stringify(h.over)}, lost ${r.b.lost}`);
  const g = new Battle({ seed: 3, a: { faction: 'fed', ships: ['fed_cruiser'] }, b: { faction: 'foundry', ships: ['foundry_frigate', 'foundry_corvette'] }, ai: { a: false, b: true } });
  const gf = g.ships.find((s) => s.key === 'foundry_frigate'), gc = g.ships.find((s) => s.key === 'foundry_corvette'); strip(gf, false); gc.hull = 0; gc.dead = true; run(g, 1);
  if (g.over) fault(`hulks: a ship with its engines out but its gun working ended the battle: ${JSON.stringify(g.over)}`);
} catch (e) { fault('hulks check threw: ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10))[1]); }

// ---------------------------------------------------------------- (GC 0.99.9) enemy ships use wrecks as cover
// a Talon breaking off with a big wreck near goes behind it (the wreck between it and our fleet), and says so; a Foundry ship,
// badly hurt, does not (they never run)
try {
  const { killShip } = await import('../js/space/combat.js');
  const c = new Battle({ seed: 5, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_cruiser', 'fed_frigate'] }, b: { faction: 'talon', ships: ['talon_cruiser', 'talon_frigate', 'molt_corvette'.replace('molt', 'talon')] }, ai: { a: false, b: true } });
  for (const s of c.ships) s.order = { k: 'hold' };
  const ours = c.ships.filter((s) => s.side === 'a'), tc = ours[1], tf = c.ships.find((s) => s.key === 'talon_frigate');     // (the wreck one of ours: theirs lost would send them home)
  const C = [0, 1, 2].map((i) => ours.reduce((a, s) => a + s.pos[i], 0) / ours.length);
  tc.pos = [C[0] + 400, C[1], C[2] + 3000]; tc.vel = [0, 0, 0]; killShip(c, tc);     // (a big wreck between us and them)
  tf.pos = [C[0] - 300, C[1], C[2] + 3600]; tf.vel = [0, 0, 0]; tf.shield = 0.2 * tf.shieldMax;     // (low: it breaks off)
  let said = 0; run(c, 25, (e) => { if (e.t === 'cover' && e.ship === tf.id) said++; });
  const P = tc.wreck.pcs.filter((q) => q.pos), behind = P.some((q) => { const toW = q.pos.map((v, i) => v - C[i]), toS = tf.pos.map((v, i) => v - C[i]), dw = Math.hypot(...toW), ds = Math.hypot(...toS); return ds > dw && (toW[0] * toS[0] + toW[1] * toS[1] + toW[2] * toS[2]) / (dw * ds) > 0.97; });
  say({ check: 'cover: a Talon breaking off', said, behind, d: Math.round(Math.hypot(...tf.pos.map((v, i) => v - C[i]))) });
  if (!said || !behind) fault(`cover: a Talon breaking off did not go behind the wreck (said ${said}, behind ${behind})`);
  const f = new Battle({ seed: 5, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_cruiser'] }, b: { faction: 'foundry', ships: ['foundry_cruiser', 'foundry_frigate'] }, ai: { a: false, b: true } });
  const fc = f.ships.find((s) => s.key === 'foundry_cruiser'), ff = f.ships.find((s) => s.key === 'foundry_frigate'); killShip(f, fc); ff.hull = 0.2 * ff.hullMax;
  let fsaid = 0; run(f, 20, (e) => { if (e.t === 'cover') fsaid++; ff.hurt = ff.hullMax * 0.05; });
  if (fsaid) fault('cover: a Foundry ship took cover (they never run)');
} catch (e) { fault('cover check threw: ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10))[1]); }

// ---------------------------------------------------------------- (GC 0.99.9) the set battles
// four steps in order (the Foundry, the Talon, the Molt, a raid), each with one plain line; a step opens when the one before is
// won; each is a battle the rules take; and on each one's own seed, an admiral who gives no orders loses (doing what its line
// says wins it: fitted with a script of each lesson, AI against AI, in the session's notes)
try {
  const { LADDER, ladderArgs, stepOpen, nextStep } = await import('../js/space/ladder.js');
  const { standIn, stationDef, registerStation, STATION_KEY, stationPlatforms } = await import('../js/space/station.js');
  const ids = LADDER.map((s) => s.id).join(',');
  if (ids !== 'foundry,talon,molt,raid') fault(`set battles: the steps are ${ids}`);
  for (const s of LADDER) if (!s.lesson || /\n/.test(s.lesson) || s.lesson.length > 220) fault(`set battles: ${s.id}'s lesson is not one plain line (${(s.lesson || '').length} characters)`);
  if (!stepOpen(0, []) || stepOpen(1, []) || !stepOpen(1, ['foundry']) || stepOpen(2, ['foundry']) || nextStep([]) !== 0 || nextStep(['foundry', 'talon']) !== 2 || nextStep(['foundry', 'talon', 'molt', 'raid']) !== 3) fault('set battles: a step opens out of turn');
  const out = [];
  for (let i = 0; i < LADDER.length; i++) {
    const A = ladderArgs(i);
    if (A.raid) registerStation(stationDef(await standIn(A.station.level, A.seed + 11), { level: A.station.level }));
    const a = A.raid ? { ...A.a, ships: [...A.a.ships, STATION_KEY, ...stationPlatforms(A.station.level)] } : A.a;
    const b = new Battle({ seed: A.seed, a, b: A.b, ai: { a: false, b: true }, raid: !!A.raid }); b.sides.a.retreatAt = 0;
    while (!b.over && b.t < 1500) { b.step(DT); b.events.length = 0; }
    out.push(`${A.ladder.id}:${b.over && b.over.winner}:${Math.round(b.t)}`);
    if (!b.over || b.over.winner === 'a') fault(`set battle ${i + 1} (${A.ladder.id}): an admiral who gives no orders ${b.over ? 'wins it' : 'does not finish it'} on its own seed`);
  }
  say({ check: 'set battles, no orders given', out });
  // (GC 0.99.9, the hub: won reliably by a player who follows the line) each step's own battle, played by its line at eight paces
  // (orders every 6, 9, 12 and 15 s, the first at 0 or 4 s, as a player clicks: the nearest of theirs, the Foundry's engines, the Molt close,
  // each ability as it comes ready,
  // the raid's guns, squadron and guard on the raider nearest the station): won at six paces of eight or better (a set battle is
  // fixed, and swings on a player's timing: over thirty paces each step's line wins five in six or more)
  const d2l = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, paced = [];
  for (let i = 0; i < LADDER.length; i++) {
    const A = ladderArgs(i), id = A.ladder.id; let won = 0;
    if (A.raid) registerStation(stationDef(await standIn(A.station.level, A.seed + 11), { level: A.station.level }));
    const a = A.raid ? { ...A.a, ships: [...A.a.ships, STATION_KEY, ...stationPlatforms(A.station.level)] } : A.a;
    for (const [every, first] of [[6, 0], [9, 0], [12, 0], [15, 0], [6, 4], [9, 4], [12, 4], [15, 4]]) {
      const b = new Battle({ seed: A.seed, a, b: A.b, ai: { a: false, b: true }, raid: !!A.raid }); let next = first;
      while (!b.over && b.t < 1500) {
        if (b.t >= next) { next = b.t + every;
          const mine = b.ships.filter((s) => s.side === 'a' && !s.dead && !s.gone && s.cls !== 'platform'), foes = b.ships.filter((s) => s.side === 'b' && !s.dead && !s.gone);
          if (mine.length && foes.length) {
            const st = mine.find((s) => s.cls === 'station'), c = st ? st.pos : [0, 1, 2].map((k) => mine.reduce((x, s) => x + s.pos[k], 0) / mine.length);
            const T = foes.slice().sort((x, y) => d2l(x.pos, c) - d2l(y.pos, c))[0], part = id === 'foundry' ? T.parts.findIndex((p, j) => p.alive && SHIPS[T.key].parts[j].kind === 'engine') : null;
            if (id === 'molt') b.order(mine.map((s) => s.id), { k: 'stance', v: 'close' });
            for (const s of mine) if (s.ability.key && s.ability.cd <= 0 && !(s.ability.on > 0)) b.useAbility(s);     // (the round buttons, as they come ready)
            b.order(mine.map((s) => s.id), part != null && part >= 0 ? { k: 'attack', target: T.id, part } : { k: 'attack', target: T.id });
            if (st) { const wings = b.wings.filter((w) => w.side === 'a').map((w) => w.id); if (wings.length) b.order(wings, { k: 'attack', target: T.id }); }
          } }
        b.step(DT); b.events.length = 0;
      }
      if (b.over && b.over.winner === 'a') won++;
    }
    paced.push(`${id}:${won}/8`);
    if (won < 6) fault(`set battle ${i + 1} (${id}): its line, played at eight paces, won only ${won}`);
  }
  say({ check: 'set battles, their line at eight paces', paced });
} catch (e) { fault('set battles check threw: ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10))[1]); }

// ---------------------------------------------------------------- (GC 0.99.9) wrecks as cover
// a big ship killed breaks into great pieces (three from 250 m, two below; a corvette none) that drift apart; a shell fired
// through a piece stops on it and the ship behind is not hit; a gun's fire control holds fire on a ship hidden behind a wreck
// and fires on it in the clear; a save keeps the pieces where they are and going the way they go
try {
  const { killShip, fireGun } = await import('../js/space/combat.js');
  const w = new Battle({ seed: 3, a: { faction: 'fed', ships: ['fed_cruiser', 'fed_destroyer', 'fed_corvette', 'fed_frigate'] }, b: { faction: 'foundry', ships: ['foundry_frigate'] }, ai: { a: false, b: false } });
  for (const s of w.ships) { s.order = { k: 'hold' }; s.guns.forEach((g) => (g.cd = 999)); if (s.side === 'a' && s.cls !== 'frigate') killShip(w, s); }     // (a frigate kept alive, and nobody firing, so the battle goes on)
  run(w, 2);
  const pc = (k) => { const s = w.ships.find((x) => x.key === k); return s.wreck ? s.wreck.pcs.filter((q) => q.pos).length : 0; };
  const cr = w.ships.find((x) => x.key === 'fed_cruiser'), d0 = Math.hypot(...[0, 1, 2].map((i) => cr.wreck.pcs[0].pos[i] - cr.wreck.pcs[2].pos[i]));
  const w2 = Battle.load(w.save()); run(w, 20); run(w2, 20);
  const cr2 = w2.ships.find((x) => x.key === 'fed_cruiser'), d1 = Math.hypot(...[0, 1, 2].map((i) => cr.wreck.pcs[0].pos[i] - cr.wreck.pcs[2].pos[i]));
  const same = cr.wreck.pcs.every((q, i) => Math.hypot(...[0, 1, 2].map((k) => q.pos[k] - cr2.wreck.pcs[i].pos[k])) < 0.01);
  say({ check: 'wrecks break', cruiser: pc('fed_cruiser'), destroyer: pc('fed_destroyer'), corvette: pc('fed_corvette'), apart: [Math.round(d0), Math.round(d1)], saved: same });
  if (pc('fed_cruiser') !== 3 || pc('fed_destroyer') !== 2 || pc('fed_corvette') !== 0 || !(d1 > d0 + 60) || !same) fault(`wrecks: pieces ${pc('fed_cruiser')}/${pc('fed_destroyer')}/${pc('fed_corvette')}, apart ${Math.round(d0)} -> ${Math.round(d1)}, kept through a save ${same}`);
  // a wreck between our cruiser and theirs
  const c = new Battle({ seed: 4, a: { faction: 'fed', ships: ['fed_cruiser'] }, b: { faction: 'foundry', ships: ['foundry_cruiser', 'foundry_destroyer'] }, ai: { a: false, b: false } });
  const S = c.ships.find((x) => x.side === 'a'), T = c.ships.find((x) => x.key === 'foundry_cruiser'), X = c.ships.find((x) => x.key === 'foundry_destroyer');
  for (const s of c.ships) { s.order = { k: 'hold' }; s.vel = [0, 0, 0]; }
  S.pos = [0, 0, 0]; S.fwd = [0, 0, 1]; S.up = [0, 1, 0]; X.pos = [0, 0, 1600]; X.vel = [0, 0, 0]; T.pos = [0, 0, 3400]; T.fwd = [0, 0, -1];
  killShip(c, X); run(c, 2);
  const P = X.wreck.pcs.reduce((a, q) => (Math.abs(q.pos[0]) + Math.abs(q.pos[1]) < Math.abs(a.pos[0]) + Math.abs(a.pos[1]) ? q : a));
  const gi = S.guns.findIndex((g) => g.w === 'mdHeavy'), gp = gunWorld(S, S.guns[gi]);
  T.pos = [gp[0] + (P.pos[0] - gp[0]) * 2.1, gp[1] + (P.pos[1] - gp[1]) * 2.1, gp[2] + (P.pos[2] - gp[2]) * 2.1]; T.vel = [0, 0, 0];
  let stop = 0, onT = 0; const hp0 = T.hull; fireGun(c, S, gi, T, gp, 1); c.ships.forEach((s) => { s.guns.forEach((g) => (g.cd = 99)); });
  run(c, 5, (e) => { if (e.t === 'wreckHit' && e.ship === X.id) stop++; if (e.t === 'hit' && e.ship === T.id) onT++; });
  // fire control: hidden, its shell guns hold fire; out in the clear, they fire
  c.ships.forEach((s) => s.guns.forEach((g) => (g.cd = 0))); S.tgt = T.id; S.order = { k: 'attack', target: T.id };
  let hidden = 0; run(c, 4, (e) => { if (e.t === 'fire' && e.ship === S.id && /^(mdHeavy|spinal)$/.test(e.w)) hidden++; });
  T.pos = [T.pos[0] + 900, T.pos[1], T.pos[2]]; let clear = 0; run(c, 6, (e) => { if (e.t === 'fire' && e.ship === S.id && /^(mdHeavy|spinal)$/.test(e.w)) clear++; });
  say({ check: 'wrecks as cover', stopped: stop, hitBehind: onT, hull: Math.round(hp0 - T.hull), firedHidden: hidden, firedClear: clear });
  if (stop < 1 || onT > 0 || hidden > 0 || clear < 1) fault(`wrecks as cover: ${stop} stopped, ${onT} hits on the ship behind, fired ${hidden} hidden and ${clear} in the clear`);
} catch (e) { fault('wrecks check threw: ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10))[1]); }

// ---------------------------------------------------------------- (GC 0.99.9) the keel guns fire only where the bow points
// the corvette's, the frigate's and the cruiser's keel gun is a spinal part at the bow, its gun's arc a few degrees: it bears on a
// ship dead ahead and not on one 30 degrees off the bow; in an AI battle the escorts' keel guns still fire, and hit
try {
  for (const key of ['fed_corvette', 'fed_frigate', 'fed_cruiser']) {
    const b = new Battle({ seed: 2, a: { faction: 'fed', ships: [key] }, b: { faction: 'foundry', ships: ['foundry_frigate'] }, ai: { a: false, b: false } });
    const s = b.ships.find((x) => x.side === 'a'), T = b.ships.find((x) => x.side === 'b'), gi = s.guns.findIndex((g) => g.part >= 0 && SHIPS[key].parts[g.part].kind === 'spinal'), g = s.guns[gi];
    if (gi < 0 || SHIPS[key].parts[g.part].f < 0.95) { fault(`keel gun: ${key} has no spinal part at its bow`); continue; }
    const W = WEAPONS[g.w], gp = gunWorld(s, g), at = (deg) => { const a = deg * Math.PI / 180, d = Math.min(1500, W.range * 0.6); T.pos = [gp[0] + (s.fwd[0] * Math.cos(a) + s.fwd[2] * Math.sin(a)) * d, gp[1], gp[2] + (s.fwd[2] * Math.cos(a) - s.fwd[0] * Math.sin(a)) * d]; return canBear(s, g, W, T, gp); };
    say({ check: 'keel gun', key, w: g.w, arc: W.arc, ahead: at(0), off30: at(30), off90: at(90) });
    if (!(W.arc <= 12) || !at(0) || at(30) || at(90)) fault(`keel gun: ${key}'s ${g.w} (arc ${W.arc}) bears ahead ${at(0)}, 30 off ${at(30)}, 90 off ${at(90)}`);
  }
  const b = new Battle({ seed: 4, a: { faction: 'fed', ships: ['fed_corvette', 'fed_corvette', 'fed_frigate', 'fed_frigate', 'fed_destroyer'] }, b: { faction: 'foundry', ships: ['foundry_corvette', 'foundry_frigate', 'foundry_frigate', 'foundry_destroyer'] }, ai: { a: true, b: true } });
  const esc = new Set(b.ships.filter((x) => x.side === 'a' && /corvette|frigate/.test(x.cls)).map((x) => x.id)); let fired = 0, hits = 0;
  run(b, 120, (e) => { if (e.t === 'fire' && esc.has(e.ship) && e.w === 'spinalLight') fired++; if (e.t === 'hit' && esc.has(e.by) && e.w === 'spinalLight') hits++; });
  say({ check: 'keel gun in play', fired, hits });
  if (fired < 20 || hits < fired * 0.3) fault(`keel gun in play: the escorts' keel guns fired ${fired} and hit ${hits} in two minutes`);
} catch (e) { fault('keel gun check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- (GC 0.99.8) a raid on our station, played alone
// the station with its guard of small ships by its level and its squadron, against a raid of escorts sized to it: the guard and
// the raid are what they say; a raid ends in a few minutes and can go either way; the station never moves; pulled back, the
// guard leaves and the station stays and fights on
try {
  const { standIn, stationDef, registerStation, STATION_KEY, STATION_GUARD, stationGuard, raidBudget, raidFleet, stationPlatforms } = await import('../js/space/station.js');
  for (let lv = 1; lv <= 5; lv++) {
    const g = stationGuard(lv), want = STATION_GUARD[lv].reduce((a, [, n]) => a + n, 0);
    if (g.length !== want || g.some((k) => !/^fed_(corvette|frigate)$/.test(k))) fault(`raid level ${lv}: the guard is ${g.join(',')}`);
    if (lv > 1 && !(raidBudget(lv) > raidBudget(lv - 1))) fault(`raid level ${lv}: the raid ${raidBudget(lv)} is not bigger than level ${lv - 1}'s`);
    for (const E of ['foundry', 'talon', 'molt']) for (const seed of [1, 2]) {
      const B = raidFleet(E, raidBudget(lv), seed), spent = cost(B);
      if (!B.length || spent > raidBudget(lv) || B.some((k) => !k.startsWith(E + '_') || /cruiser|carrier|station/.test(k))) fault(`raid level ${lv} ${E}: ${B.join(',')} (${spent} CR of ${raidBudget(lv)})`);
    }
  }
  let held = 0, n = 0; const ts = [];
  for (const lv of [2, 4]) {
    registerStation(stationDef(await standIn(lv, 7), { level: lv }));
    for (const E of ['foundry', 'talon', 'molt']) for (const seed of [3, 8]) {
      const b = new Battle({ seed, a: { faction: 'fed', ships: [...stationGuard(lv), STATION_KEY, ...stationPlatforms(lv)] }, b: { faction: E, ships: raidFleet(E, raidBudget(lv), seed) }, ai: { a: true, b: true }, raid: true });
      b.sides.a.retreatAt = 0;     // (an admiral who stays with the station)
      const st = b.ships.find((s) => s.cls === 'station'), p0 = st.pos.slice(), where = `raid level ${lv} ${E} ${seed}`;
      const pl = b.ships.filter((s) => s.cls === 'platform'), pl0 = pl.map((s) => s.pos.slice());
      if (pl.length !== lv || pl.some((q) => { const d = Math.hypot(q.pos[0] - st.pos[0], q.pos[1] - st.pos[1], q.pos[2] - st.pos[2]); return d < 250 || d > 1400; })) fault(`${where}: ${pl.length} platforms, not ${lv} in a ring round the station`);
      while (!b.over && b.t < 1500) { b.step(DT); b.events.length = 0; }
      finite(b, where); n++; ts.push(Math.round(b.t)); if (b.over && b.over.winner === 'a') held++;
      if (!b.over) fault(`${where}: not over in ${Math.round(b.t)} s`);
      if (b.t > BATTLE.raidTime + BATTLE.jump + 1) fault(`${where}: ran ${Math.round(b.t)} s, past the patrols' ${BATTLE.raidTime} s and the jump`);
      if (Math.hypot(st.pos[0] - p0[0], st.pos[1] - p0[1], st.pos[2] - p0[2]) > 0.5) fault(`${where}: the station moved`);
      if (pl.some((q, i) => Math.hypot(q.pos[0] - pl0[i][0], q.pos[1] - pl0[i][1], q.pos[2] - pl0[i][2]) > 0.5)) fault(`${where}: a gun platform moved`);
      if (b.over && (b.over.winner === 'a') === !!st.dead) fault(`${where}: won by ${b.over.winner} with the station ${st.dead ? 'lost' : 'standing'}`);
    }
  }
  ts.sort((x, y) => x - y);
  say({ check: 'raid', held: `${held}/${n}`, t: ts });
  if (held < 2 || held > n - 2) fault(`raid: the station held ${held} of ${n}: a raid should go either way`);
  if (ts[ts.length >> 1] < 100 || ts[ts.length >> 1] > 420) fault(`raid: half the raids are over by ${ts[ts.length >> 1]} s`);
  // pulled back: the guard jumps, the station stays and the raid goes on
  registerStation(stationDef(await standIn(3, 7), { level: 3 }));
  const b = new Battle({ seed: 5, a: { faction: 'fed', ships: [...stationGuard(3), STATION_KEY, ...stationPlatforms(3)] }, b: { faction: 'foundry', ships: raidFleet('foundry', raidBudget(3), 5) }, ai: { a: false, b: true }, raid: true });
  run(b, 20); b.pullBack('a'); run(b, 25);
  const left = b.ships.filter((s) => s.side === 'a' && !s.dead);
  say({ check: 'raid pulled back', ours: left.map((s) => s.cls), over: b.over });
  if (left.filter((s) => s.cls === 'station').length !== 1 || left.some((s) => s.cls !== 'station' && s.cls !== 'platform') || !left.some((s) => s.cls === 'platform') || b.over) fault(`raid pulled back: ours ${left.map((s) => s.cls).join(',')}, over ${JSON.stringify(b.over)}`);
  // the station falls with its guard still there: the raid is lost; a save keeps the rule
  const c = new Battle({ seed: 6, a: { faction: 'fed', ships: [...stationGuard(3), STATION_KEY] }, b: { faction: 'foundry', ships: ['foundry_corvette'] }, ai: { a: false, b: true }, raid: true });
  run(c, 2); const c2 = Battle.load(c.save()), cs = c2.ships.find((s) => s.cls === 'station'); cs.hull = 0; cs.dead = true; run(c2, 1);
  say({ check: 'raid lost with the station', over: c2.over, guard: c2.ships.filter((s) => s.side === 'a' && !s.dead).length });
  if (!c2.raid || !c2.over || c2.over.winner !== 'b') fault(`raid lost with the station: over ${JSON.stringify(c2.over)}, raid ${c2.raid}`);
  // (GC 0.99.9) raiders that can no longer fight (engines out, nothing of ours in their reach) do not hold a raid open: after
  // BATTLE.raidStall they jump out, and the raid is held; one that can still fight keeps it going. A save keeps the count.
  const d = new Battle({ seed: 7, a: { faction: 'fed', ships: [...stationGuard(3), STATION_KEY] }, b: { faction: 'foundry', ships: ['foundry_frigate', 'foundry_destroyer'] }, ai: { a: false, b: true }, raid: true });
  run(d, 1);
  const cripple = (bt, i) => { const s = bt.ships.filter((x) => x.side === 'b')[i]; s.parts.forEach((p) => { if (p.kind === 'engine') { p.hp = 0; p.alive = false; } }); s.pos = [s.pos[0] + 2500 * (i ? 1 : -1), s.pos[1], 15000]; s.vel = [0, 0, 0]; return s; };
  cripple(d, 0); cripple(d, 1); for (const s of d.ships) if (s.side === 'a') s.order = { k: 'hold' };
  run(d, BATTLE.raidStall / 2); const d2 = Battle.load(d.save()); const halfway = d2.sides.b.stall;
  run(d2, BATTLE.raidStall / 2 + BATTLE.jump + 2);
  say({ check: 'raid: raiders that cannot fight', stall: +halfway.toFixed(1), over: d2.over, t: Math.round(d2.t) });
  if (!(halfway > BATTLE.raidStall / 2 - 1.5) || !d2.over || d2.over.winner !== 'a' || d2.over.why !== 'jumped' || d2.sides.b.late) fault(`raid: crippled raiders out of reach did not jump (stall ${halfway}, over ${JSON.stringify(d2.over)})`);
  const e = new Battle({ seed: 7, a: { faction: 'fed', ships: [...stationGuard(3), STATION_KEY] }, b: { faction: 'foundry', ships: ['foundry_frigate', 'foundry_destroyer'] }, ai: { a: false, b: true }, raid: true });
  run(e, 1); cripple(e, 0); for (const s of e.ships) if (s.side === 'a') s.order = { k: 'hold' };
  run(e, BATTLE.raidStall + 5);
  if (e.sides.b.jump != null || e.sides.b.stall > 0) fault(`raid: a raider that can still fight did not keep the raid going (jump ${e.sides.b.jump}, stall ${e.sides.b.stall})`);
  // and a raid is a quick strike: at BATTLE.raidTime they jump out whatever they have done (late), and the raid is held
  const f = Battle.load(e.save()); f.t = BATTLE.raidTime - 1; run(f, 1 + BATTLE.jump + 2);
  say({ check: 'raid: the patrols come', over: f.over, late: f.sides.b.late, t: Math.round(f.t) });
  if (!f.over || f.over.winner !== 'a' || f.over.why !== 'jumped' || !f.sides.b.late) fault(`raid: at ${BATTLE.raidTime} s the raiders did not jump out (over ${JSON.stringify(f.over)}, late ${f.sides.b.late})`);
  // (GC 0.99.9) the gun platforms: they fire with the station's guns (its target and part, while in their reach), they hit and
  // can be shot down, they do not jump, and they alone do not hold a battle open
  const g = new Battle({ seed: 9, a: { faction: 'fed', ships: [STATION_KEY, ...stationPlatforms(3)] }, b: { faction: 'foundry', ships: ['foundry_frigate', 'foundry_frigate'] }, ai: { a: false, b: false }, raid: true });
  const gst = g.ships.find((s) => s.cls === 'station'), gp = g.ships.filter((s) => s.cls === 'platform'), gT = g.ships.filter((s) => s.side === 'b');
  gT.forEach((T, i) => { T.pos = [gst.pos[0] + (i ? 900 : -900), gst.pos[1], gst.pos[2] + 2600]; T.order = { k: 'hold' }; });
  g.order([gst.id], { k: 'attack', target: gT[1].id, part: 0 });
  let gHits = 0; run(g, 12, (e) => { if (e.t === 'hit' && gp.some((p) => p.id === e.by)) gHits++; });
  const onIt = gp.filter((p) => p.order && p.order.k === 'attack' && p.order.target === gT[1].id && p.order.part === 0).length;
  say({ check: 'gun platforms', n: gp.length, onTheStationsTarget: onIt, hits: gHits });
  if (gp.length !== 3 || onIt !== 3 || gHits < 3) fault(`gun platforms: ${onIt} of ${gp.length} on the station's target, ${gHits} hits`);
  { const r0 = g.result().station; if (!r0 || !r0.platforms || r0.platforms.n !== 3 || r0.platforms.left !== 3) fault(`gun platforms: the result says ${JSON.stringify(r0 && r0.platforms)}`); }
  g.order([gst.id], null); run(g, 1); if (gp.some((p) => p.order)) fault('gun platforms: the station at will, a platform kept an order');
  for (const p of gp.slice(1)) { p.hull = 0; p.dead = true; } gst.hull = 0; gst.dead = true; const g2 = Battle.load(g.save()); g2.raid = false; run(g2, 1);
  say({ check: 'gun platforms alone', over: g2.over, left: g2.ships.filter((s) => s.side === 'a' && !s.dead).map((s) => s.cls) });
  if (!g2.over || g2.over.winner !== 'b') fault(`gun platforms alone held the battle open: ${JSON.stringify(g2.over)}`);
} catch (e) { fault('raid check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

// ---------------------------------------------------------------- (GC 0.99.8) the Talon and the Molt
// each fights its own way: AI against AI it ends, in a few minutes, with hits and kills (and beams, boarders); a strong
// shield soaks a heavy shell whole and is gone with its generator; a beam strikes as it fires; a Talon whose shield is low
// breaks off; a ship in spore smoke cannot be fired at from far, only close, and a missile loses its lock on it; a Molt
// ship whose siphon is out breathes no more smoke; boarders take a frigate and are thrown off a cruiser; their stations fight
try {
  for (const [E, n, seed] of [['talon', 8, 23], ['talon', 16, 41], ['molt', 8, 23], ['molt', 16, 41]]) {
    const A = fleet('fed', n, seed), B = fleet(E, n, seed + 1), where = `${E} battle ${n}v${n} seed ${seed}`;
    const b = new Battle({ seed, a: { faction: 'fed', ships: A }, b: { faction: E, ships: B }, ai: { a: true, b: true } });
    const ev = {}; let i = 0, clouds = 0;
    while (!b.over && b.t < 1900) { b.step(DT); for (const e of b.events) ev[e.t] = (ev[e.t] || 0) + 1; b.events.length = 0; clouds = Math.max(clouds, b.clouds.length); if (++i % 900 === 0) finite(b, where); }
    finite(b, where); const r = sane(b, A, B, where);
    say({ check: E + ' battle', n, seed, winner: r.winner, why: b.over && b.over.why, t: Math.round(r.t), lost: [r.a.lost.length, r.b.lost.length], shieldSoaked: Math.round(b.stats.shield.b), clouds, boarded: b.stats.boarded.a, taken: b.stats.taken.a, beams: ev.beam || 0 });
    if (!ev.fire || !ev.hit || !ev.kill) fault(`${where}: a battle with no ${!ev.fire ? 'fire' : !ev.hit ? 'hits' : 'kills'}`);
    if (r.t > BATTLE.length.max) fault(`${where}: it took ${Math.round(r.t)} s (battles stay two to six minutes: BATTLE.length)`);
    if (E === 'talon' && (!ev.beam || !(b.stats.shield.b > 0))) fault(`${where}: no beams fired or nothing soaked by their shields`);
    if (E === 'molt' && (!clouds || !ev.board)) fault(`${where}: no smoke or no boarders`);
  }
  // a strong shield soaks a heavy shell whole; with its generator down the shell is on the hull
  {
    const b = new Battle({ seed: 3, a: { faction: 'fed', ships: ['fed_cruiser'] }, b: { faction: 'talon', ships: ['talon_cruiser'] }, ai: { a: false, b: false } });
    const T = b.ships[1], h0 = T.hull, s0 = T.shield; damage(b, T, 'mdHeavy', T.fwd.map((v) => -v), T.pos);
    const soaked = T.hull === h0 && T.shield < s0;
    partDown(b, T, T.parts.findIndex((p) => p.kind === 'shieldgen')); const h1 = T.hull; damage(b, T, 'mdHeavy', T.fwd.map((v) => -v), T.pos);
    say({ check: 'strong shield', soaked, shieldAfterGen: T.shield, hullHit: Math.round(h1 - T.hull) });
    if (!soaked || T.shield !== 0 || !(T.hull < h1)) fault('strong shield: it did not soak a heavy shell, or did not drop with its generator');
  }
  // a beam strikes as it fires: its hit in the same step, and no shot in flight
  {
    const b = new Battle({ seed: 4, a: { faction: 'talon', ships: ['talon_frigate'] }, b: { faction: 'fed', ships: ['fed_destroyer'] }, ai: { a: false, b: false } });
    const s = b.ships[0], T = b.ships[1]; T.pos = [s.pos[0], s.pos[1], s.pos[2] + 2400]; s.fwd = [0, 0, 1]; T.vel = [0, 0, 0]; s.vel = [0, 0, 0];
    let same = null;
    for (let i = 0; i < 400 && same === null; i++) { b.step(DT); const bm = b.events.find((e) => e.t === 'beam' && e.hit); if (bm) same = b.events.some((e) => e.t === 'hit' && e.ship === T.id); b.events.length = 0; }
    say({ check: 'beam', hitSameStep: same, beamShots: b.shots.filter((x) => x.w === 'beam' || x.w === 'lance').length });
    if (!same || b.shots.some((x) => x.w === 'beam' || x.w === 'lance')) fault('beam: it did not strike as it fired');
  }
  // a Talon ship whose shield is low breaks off, away from the enemy
  {
    const b = new Battle({ seed: 5, a: { faction: 'fed', ships: F('fed_cruiser*2') }, b: { faction: 'talon', ships: ['talon_destroyer'] }, ai: { a: false, b: true } });
    run(b, 4); const T = b.ships.find((s) => s.side === 'b'); for (const s of b.ships) if (s.side === 'a') { s.pos = [T.pos[0] + (s.id % 2 ? 900 : -900), T.pos[1], T.pos[2] + 2200]; s.order = { k: 'hold', at: s.pos.slice() }; } T.shield = 0.2 * T.shieldMax; T.shT = 0; run(b, 2);
    const gap = () => Math.min(...b.ships.filter((s) => s.side === 'a' && !s.dead).map((s) => Math.hypot(s.pos[0] - T.pos[0], s.pos[1] - T.pos[1], s.pos[2] - T.pos[2])));
    const d0 = gap(); run(b, 12); const d1 = gap();
    say({ check: 'talon breaks off', run: !!T.run, from: Math.round(d0), to: Math.round(d1) });
    if (T.dead || !T.run || !(d1 > d0 + 500)) fault(`talon breaks off: dead ${T.dead}, run ${T.run}, from ${Math.round(d0)} to ${Math.round(d1)} m`);
  }
  // spore smoke: a ship hidden in it cannot be fired at from far, only close; a missile loses its lock; no siphon, no smoke
  {
    const b = new Battle({ seed: 6, a: { faction: 'fed', ships: ['fed_cruiser'] }, b: { faction: 'molt', ships: ['molt_frigate'] }, ai: { a: false, b: false } });
    const s = b.ships[0], T = b.ships[1]; T.order = { k: 'hold', at: T.pos.slice() };
    run(b, 8); const g = s.guns.find((x) => x.w === 'mdHeavy');
    const at = (d) => { s.pos = [T.pos[0], T.pos[1] + 30, T.pos[2] - d]; s.fwd = [0, 0, 1]; s.up = [0, 1, 0]; s._r = null; return canBear(s, g, { range: 4200, arc: 160, kind: 'shell' }, T, gunWorld(s, g)); };
    const far = at(3000), near = at(SMOKE.see * 0.6);
    const m = { id: 99999, kind: 'missile', w: 'missile', side: 'a', pos: [T.pos[0], T.pos[1], T.pos[2] - 3500], vel: [0, 0, 300], target: T.id, dead: false, life: 20, hp: 1, from: s.id, part: -1, dmul: 1, rt: 0 };
    s.pos = [T.pos[0] + 6000, T.pos[1], T.pos[2]]; b.shots.push(m); b.index(); b.step(DT); const lost = m.target === null;
    partDown(b, T, T.parts.findIndex((p) => p.kind === 'engine')); run(b, 15); const fresh = b.clouds.filter((c) => c.from === T.id && c.age < 14).length;
    say({ check: 'spore smoke', inSmoke: T.smoke, fromFar: far, fromClose: near, missileLost: lost, newCloudsAfterSiphon: fresh });
    if (far || !near || !lost || fresh > 0) fault(`spore smoke: fired from far ${far}, from close ${near}, missile lost ${lost}, clouds after its siphon ${fresh}`);
  }
  // boarders: eight take a frigate; four are thrown off a cruiser, its crew still there
  {
    const b = new Battle({ seed: 7, a: { faction: 'fed', ships: ['fed_frigate', 'fed_cruiser'] }, b: { faction: 'molt', ships: ['molt_corvette'] }, ai: { a: false, b: false } });
    const [fr, cr] = b.ships; fr.boarders = 8; cr.boarders = 4; let taken = false; run(b, 40, (e) => { if (e.t === 'taken' && e.ship === fr.id) taken = true; });
    say({ check: 'boarders', frigateTaken: taken, frigateDead: fr.dead, cruiserCrew: Math.round(cr.crew), cruiserBoarders: +cr.boarders.toFixed(2) });
    if (!taken || !fr.dead || cr.dead || cr.boarders > 0 || !(cr.crew > 0.5 * cr.crewMax)) fault(`boarders: frigate taken ${taken}, cruiser crew ${cr.crew.toFixed(0)} boarders ${cr.boarders.toFixed(2)}`);
    if (!b.result().a.lost.includes('fed_frigate')) fault('boarders: the taken frigate is not among the lost');
  }
  // their stations, attacked: they fight, never move, and come back in the result as the Foundry's does
  const { enemyStationDef, enemyStationKey, registerStation } = await import('../js/space/station.js');
  for (const [fac, lv] of [['talon', 1], ['talon', 5], ['molt', 1], ['molt', 5]]) {
    const key = enemyStationKey(fac); registerStation(enemyStationDef(fac, lv), key);
    const b = new Battle({ seed: 40 + lv, a: { faction: 'fed', ships: F('fed_cruiser*2,fed_destroyer*2,fed_frigate*2,fed_carrier') }, b: { faction: fac, ships: [fac + '_destroyer', fac + '_frigate', key] }, ai: { a: true, b: true } });
    const st = b.ships.find((s) => s.cls === 'station'), p0 = st.pos.slice(), where = `${fac} station level ${lv}`; let hit = 0;
    while (!b.over && b.t < 1900) { b.step(DT); for (const e of b.events) if (e.t === 'hit' && e.by === st.id) hit++; b.events.length = 0; }
    finite(b, where); const r = b.result(), moved = Math.hypot(st.pos[0] - p0[0], st.pos[1] - p0[1], st.pos[2] - p0[2]);
    say({ check: fac + ' station', level: lv, hull: st.hullMax, shield: st.shieldMax, over: b.over, t: Math.round(b.t), itsHits: hit, station: r.station && { side: r.station.side, hull: +r.station.hull.toFixed(2), lost: r.station.lost.length, destroyed: r.station.destroyed } });
    if (moved > 0.5) fault(`${where}: it moved ${moved.toFixed(1)} m`);
    if (!hit) fault(`${where}: it never hit anything`);
    if (!r.station || r.station.side !== 'b' || r.station.parts.length !== st.parts.length || r.station.parts.some((q, i) => q.id !== 'p' + i)) fault(`${where}: the result's station is wrong`);
  }
  // a Molt battle saved and loaded goes on the same (its clouds, boarders and crews are saved with it), as does a Talon one
  for (const E of ['molt', 'talon']) {
    const A = fleet('fed', 10, 71), B = fleet(E, 10, 72), b = new Battle({ seed: 73, a: { faction: 'fed', ships: A }, b: { faction: E, ships: B }, ai: { a: true, b: true } });
    run(b, 70); const c = Battle.load(b.save()); run(b, 40); run(c, 40);
    const key = (x) => JSON.stringify(x.save().ships.map((s) => [s.id, s.hull, s.crew, s.boarders, s.shield, s.smoke])) + JSON.stringify(x.save().clouds);
    say({ check: E + ' save and load', clouds: b.clouds.length, same: key(b) === key(c) });
    if (key(b) !== key(c)) fault(`${E} save and load: the loaded battle went another way`);
  }
  // speed with the smoke: 25 Molt and their clouds against 25 of ours
  {
    const A = F('fed_carrier*3,fed_corvette*6,fed_frigate*8,fed_destroyer*5,fed_cruiser*3'), B = F('molt_carrier*3,molt_corvette*6,molt_frigate*8,molt_destroyer*5,molt_cruiser*3');
    const b = new Battle({ seed: 78, a: { faction: 'fed', ships: A }, b: { faction: 'molt', ships: B }, ai: { a: true, b: true } }); run(b, 25);
    let sum = 0, n = 0; for (let i = 0; i < 450 && !b.over; i++) { const t0 = performance.now(); b.step(DT); sum += performance.now() - t0; n++; b.events.length = 0; }
    say({ check: 'speed with smoke', ships: 50, clouds: b.clouds.length, msPerStep: +(sum / n).toFixed(3) });
    if (!(sum / n < 3)) fault(`speed with smoke: ${(sum / n).toFixed(2)} ms a step`);
  }
} catch (e) { fault('talon and molt check threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }

console.log(bad.length ? 'FAULTS:\n  ' + bad.join('\n  ') : 'no faults found');
process.exit(bad.length ? 1 : 0);
