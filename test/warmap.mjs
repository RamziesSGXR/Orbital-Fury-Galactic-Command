// The war map's rules, headless (docs/CAMPAIGN.md step 2; js/warmap/sim.js): `node test/warmap.mjs`. One JSON line a
// check, then 'no faults found' or the FAULTS. A fault is anything thrown, a number that is not a number, a map that does
// not read (lanes crossing, worlds cut off, capitals too close), a fleet in two places or none, credits below nothing, a
// war that does not end, a Foundry that does not move or does not attack, a save that does not go on the same, a pull
// back that does not pull back, or a step too slow. (Step 4) A Vanguard team that is nowhere, aboard a fleet that is gone,
// or not five; a war that does not start with its team aboard at the capital; a team lost with its fleet.
import { War } from '../js/warmap/sim.js';
import { makeMap, hops } from '../js/warmap/map.js';
import { botThink } from '../js/warmap/bot.js';
import { TROOPS, CAP, VG, GEAR, ARMOURY, SIDE, PACIFY, MOLT, STATION, GUARD, STYPE, stationDefOf } from '../js/warmap/config.js';
import { stationGuard, standIn } from '../js/space/station.js';
import { ROLES, merge } from '../js/core/roster.js';
import * as V from '../js/warmap/vanguards.js';
import { guideNow, newGuide, firstTarget } from '../js/warmap/guide.js';
import { SHIPS } from '../js/space/config.js';

const bad = [];
const say = (o) => console.log(JSON.stringify(o));
const fault = (m) => { if (bad.length < 40) bad.push(m); };

// ---------------------------------------------------------------- the map
function crosses(p, q, r, s) { const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)); return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; }
{
  let minHop = 99, maxDeg = 0, lanes = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const m = makeMap(seed), W = m.worlds;
    if (W.length !== 12) fault(`map ${seed}: ${W.length} worlds`);
    if (new Set(W.map((w) => w.name)).size !== W.length) fault(`map ${seed}: two worlds share a name`);
    const d = hops(W, m.lanes, W.find((w) => w.capital === 'fed').id);
    if (W.some((w) => d[w.id] === Infinity)) fault(`map ${seed}: a world is cut off`);
    minHop = Math.min(minHop, d[W.find((w) => w.capital === 'foundry').id]);
    for (const [a, b, days] of m.lanes) if (!(days >= 1 && days <= 3)) fault(`map ${seed}: lane ${a}-${b} takes ${days} days`);
    for (let i = 0; i < m.lanes.length; i++) for (let j = i + 1; j < m.lanes.length; j++) { const [a, b] = m.lanes[i], [c, e] = m.lanes[j]; if (a !== c && a !== e && b !== c && b !== e && crosses(W[a], W[b], W[c], W[e])) fault(`map ${seed}: lanes ${a}-${b} and ${c}-${e} cross`); }
    const deg = W.map((w) => m.lanes.filter(([a, b]) => a === w.id || b === w.id).length); maxDeg = Math.max(maxDeg, ...deg); lanes += m.lanes.length;
    if (W.filter((w) => w.owner === 'fed').length !== 3 || W.filter((w) => w.owner === 'foundry').length !== 3) fault(`map ${seed}: not three worlds a side`);
    if (W.filter((w) => w.bonus).length !== 3) fault(`map ${seed}: ${W.filter((w) => w.bonus).length} bonuses`);
  }
  if (minHop < 3) fault(`a map has the capitals ${minHop} hops apart`);
  say({ check: 'maps', seeds: 40, capitalsAtLeast: minHop, maxLanesAWorld: maxDeg, lanesAMap: +(lanes / 40).toFixed(1) });
}

// ---------------------------------------------------------------- (FEEDBACK.md, 1 December 2026: "the goal is all 3") a small war against two or three
{
  let bad = 0; const caps = new Set(), sizes = new Set();
  for (let seed = 1; seed <= 20; seed++) for (const foes of [['foundry', 'molt', 'talon'], ['molt', 'talon']]) {
    const m = makeMap(seed, { size: 'small', foes }), W = m.worlds, want = 12 + 4 * (foes.length - 1); sizes.add(W.length);
    if (W.length !== want) { bad++; fault(`a small map against ${foes}: ${W.length} worlds, not ${want}`); continue; }
    if (foes.some((s) => !W.find((w) => w.capital === s)) || !W.find((w) => w.capital === 'fed')) fault(`a small map against ${foes} (${seed}) is missing a capital`);
    for (const s of foes) caps.add(W.find((w) => w.capital === s).name);
    const d = hops(W, m.lanes, W.find((w) => w.capital === 'fed').id); if (W.some((w) => d[w.id] === Infinity)) fault(`a small map against ${foes} (${seed}) has worlds cut off`);
    for (let i = 0; i < m.lanes.length; i++) for (let j = i + 1; j < m.lanes.length; j++) { const [a, b] = m.lanes[i], [c, e] = m.lanes[j]; if (a !== c && a !== e && b !== c && b !== e && crosses(W[a], W[b], W[c], W[e])) fault(`a small map against ${foes} (${seed}) has lanes crossing`); }
  }
  const g = new War({ seed: 11, size: 'small', foes: ['foundry', 'molt', 'talon'] });
  say({ smallAll3: { worlds: g.worlds.length, foes: g.foes, capitals: [...caps].sort(), sizes: [...sizes] } });
  if (g.foes.length !== 3) fault(`a small war against all three has ${g.foes}`);
  for (let i = 0; i < 4 * 60 * 4 && !g.over; i++) g.step(0.25);     // (four minutes of the war, to see it runs)
}

// ---------------------------------------------------------------- (FEEDBACK.md: "enemies somehow bypass allies in space") nothing passes through an enemy fleet
{

  for (const how of ['head-on', 'overtaking']) {
    const g = new War({ seed: 14 }); for (const s of g.foes) g.ai[s].t = 1e9; for (const f of [...g.fleets]) g.drop(f);
    const [A, B] = g.lanes.reduce((best, l) => (l[2] >= 2 && (!best || l[2] > best[2]) ? l : best), null);
    const us = g.mkFleet('fed', A, [{ key: 'fed_frigate', hull: 1, troops: 0 }]), them = g.mkFleet('foundry', how === 'head-on' ? B : A, [{ key: 'foundry_cruiser', hull: 1, troops: 0 }]);
    if (how === 'head-on') { g.move(us.id, B); g.move(them.id, A); } else { g.move(them.id, B); for (let i = 0; i < 2; i++) g.step(0.25); g.move(us.id, B); them.lane.days *= 4; }     // (it sets out first, slower, and is caught)
    let passed = false, metAt = null;
    for (let i = 0; i < 200 && metAt == null; i++) { g.step(0.25); if (us.at != null && them.at != null && us.at === them.at) metAt = us.at; if ((us.at === B && them.lane) || (them.at === A && us.lane)) passed = true; }
    say({ check: 'lanes', how, lane: [g.worlds[A].name, g.worlds[B].name], metAt: metAt == null ? null : g.worlds[metAt].name, passed, battle: g.battles.some((b) => b.world === metAt) });
    if (passed || metAt == null) fault(`fleets ${how} on one lane passed each other (met at ${metAt})`);
    else if (!g.battles.some((b) => b.world === metAt && b.kind === 'space')) fault(`fleets that met ${how} on a lane did not fight`);
  }
}

// ---------------------------------------------------------------- (step 5) medium and large maps
for (const size of ['medium', 'large']) {
  const want = { medium: 24, large: 40 }[size]; let minHop = 99, cut = 0, cross = 0, bad2 = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const m = makeMap(seed, { size }), W = m.worlds;
    if (W.length !== want) bad2++;
    const d = hops(W, m.lanes, W.find((w) => w.capital === 'fed').id); cut += W.filter((w) => d[w.id] === Infinity).length;
    minHop = Math.min(minHop, d[W.find((w) => w.capital === 'foundry').id]);
    for (let i = 0; i < m.lanes.length; i++) for (let j = i + 1; j < m.lanes.length; j++) { const [a, b] = m.lanes[i], [c, e] = m.lanes[j]; if (a !== c && a !== e && b !== c && b !== e && crosses(W[a], W[b], W[c], W[e])) cross++; }
    if (W.filter((w) => w.seat).length !== 2) fault(`${size} map ${seed}: ${W.filter((w) => w.seat).length} seats kept for the other enemies`);
    if (W.filter((w) => w.key).length !== { medium: 2, large: 3 }[size]) fault(`${size} map ${seed}: ${W.filter((w) => w.key).length} forges`);
    if (new Set(W.map((w) => w.name)).size !== W.length) fault(`${size} map ${seed}: two worlds share a name`);
    for (const [a, b, dd] of m.lanes) if (!(dd >= 1 && dd <= 3)) fault(`${size} map ${seed}: a lane of ${dd} days`);
  }
  if (bad2) fault(`${bad2} ${size} maps without ${want} worlds`); if (cut) fault(`${cut} worlds cut off on ${size} maps`); if (cross) fault(`${cross} lanes crossing on ${size} maps`);
  if (minHop < 4) fault(`a ${size} map has the capitals ${minHop} hops apart`);     // (FEEDBACK.md: more lanes a world bring them a hop nearer)
  const days = [], wins = [];
  for (const seed of [3, 27]) {
    const g = new War({ seed, size }), t0 = performance.now();
    for (let q = 0; q < 4 * 1500 && !g.over; q++) { g.step(0.25); while (g.waiting() && !g.over) g.resolveBattle(g.waiting().id); if (q % 2 === 0) botThink(g, 'fed'); if (q % 16 === 0) sound(g, `${size} war ${seed} day ${g.day.toFixed(1)}`); }
    if (!g.over) fault(`a ${size} war (seed ${seed}) did not end in 1500 days`);
    const per = (performance.now() - t0) / Math.max(1, g.day); if (per > 6) fault(`a ${size} day takes ${per.toFixed(2)} ms`);
    days.push(Math.round(g.day)); wins.push(g.over ? g.over.winner : 'none');
  }
  say({ check: 'maps', size, seeds: 20, worlds: want, capitalsAtLeast: minHop, wars: wins, days });
}

// ---------------------------------------------------------------- the state stays sound
function sound(g, where) {
  let n = 0; const f1 = (m) => { if (n++ < 3) fault(`${where}: ${m}`); };
  const walk = (o, p) => { if (typeof o === 'number') { if (!Number.isFinite(o)) f1(`${p} is ${o}`); return; } if (!o || typeof o !== 'object') return; if (Array.isArray(o)) o.forEach((v, i) => walk(v, p + '[' + i + ']')); else for (const k in o) walk(o[k], p + '.' + k); };
  walk(g.save(), 'g');
  for (const s of ['fed', ...g.foes]) if (g.credits[s] < -1e-6) f1(`${s} credits ${g.credits[s]}`);
  for (const f of g.fleets) {
    if (!f.ships.length) f1(`fleet ${f.id} is empty`);
    if ((f.at == null) === (f.lane == null)) f1(`fleet ${f.id} is ${f.at == null ? 'nowhere' : 'in two places'}`);
    if (f.lane && g.laneDays(f.lane.from, f.lane.to) == null) f1(`fleet ${f.id} on a lane that is not there`);
    for (const s of f.ships) { if (!(s.hull > 0 && s.hull <= 1)) f1(`a ship with hull ${s.hull}`); if (s.troops < -1e-9 || s.troops > (TROOPS.carry[s.key] || 0) + 1e-9) f1(`a ${s.key} with ${s.troops} troops`); if (SHIPS[s.key].faction !== f.side) f1(`a ${s.key} in a ${f.side} fleet`); }
  }
  for (const t of g.teams || []) {     // (step 4) every team is somewhere: aboard a fleet of ours, or at a world
    if (t.members.length > VG.size || new Set(t.members.map((m) => m.letter)).size !== t.members.length) f1(`team ${t.n} has ${t.members.length} members, letters ${t.members.map((m) => m.letter)}`);
    for (const m of t.members) if (m.repair < 0 || m.due < 0 || m.xp < 0 || m.kills < 0) f1(`${m.name}: repair ${m.repair}, due ${m.due}, xp ${m.xp}, kills ${m.kills}`);
    if (t.fleet != null) { const f = g.F(t.fleet); if (!f || f.side !== 'fed') f1(`team ${t.n} is aboard fleet ${t.fleet}, which is ${f ? 'not ours' : 'gone'}`); }
    else if (t.trip) { if (g.laneDays(t.trip.from, t.trip.to) == null || !(t.trip.t >= 0) || !(t.trip.days > 0)) f1(`team ${t.n} in its boat on a lane that is not there: ${JSON.stringify(t.trip)}`); }
    else if (!g.W(t.world)) f1(`team ${t.n} is nowhere`);
  }
  for (const b of g.battles) { if (!g.W(b.world)) f1('a battle at no world'); else if (b.kind === 'space' && (!(g.shipsAt('fed', b.world).length || (b.raid && g.W(b.world).owner === 'fed' && g.W(b.world).station > 0)) || !g.shipsAt(b.foe, b.world).length)) f1(`a battle at ${g.W(b.world).name} with a side that has no ships`); }
  for (const w of g.worlds) if (w.owner && !(w.owner === 'fed' || g.foes.includes(w.owner))) f1(`${w.name} is held by ${w.owner}, not in the war`);
  if (!g.over) for (const s of Object.keys(g.out || {})) if (g.holds(s).length > (g.capitalOf(s).owner === s ? 1 : 0) || g.fleets.some((f) => f.side === s)) f1(`${s} is out of the war and still has worlds or fleets`);
}

// ---------------------------------------------------------------- a war played to the end: our side by the bot, every battle resolved
function play(seed, level, o = {}) {
  const g = new War({ seed, level, foes: o.foes, size: o.size }); let battles = 0, space = 0, landings = 0, moved = null, ourLanding = 0;
  const f0 = new Map(g.fleets.filter((f) => f.side !== 'fed').map((f) => [f.id, f.at]));
  for (let q = 0; q < (o.days || 900) * 4 && !g.over; q++) {
    g.step(0.25);
    if (g.waiting() && q % 3 === 0) { botThink(g, 'fed', o); sound(g, `war ${seed} ${level} day ${g.day.toFixed(1)}, a battle waiting`); }     // orders given while it waits change nothing in it
    while (g.waiting() && !g.over) { const b = g.waiting(); battles++; if (b.kind === 'space') space++; else { landings++; if (b.attacker === 'fed') ourLanding++; } g.resolveBattle(b.id); }
    if (moved == null && g.fleets.some((f) => f.side !== 'fed' && (f.at == null || f.at !== f0.get(f.id)))) moved = +g.day.toFixed(2);
    if (q % 2 === 0) botThink(g, 'fed', o);
    if (q % 8 === 0) sound(g, `war ${seed} ${level} day ${g.day.toFixed(1)}`);
  }
  return { g, battles, space, landings, ourLanding, moved };
}
const T0 = Date.now(), tally = { fed: 0, foundry: 0, none: 0 }, days = [];
for (const level of ['easy', 'normal', 'hard']) for (const seed of [3, 11, 27, 40]) {
  let r; try { r = play(seed, level); } catch (e) { fault(`war ${seed} ${level} threw: ${e.stack}`); continue; }
  const g = r.g, w = g.over ? g.over.winner : 'none'; tally[w]++; if (g.over) days.push(g.day);
  if (r.moved == null || r.moved > 10) fault(`war ${seed} ${level}: the Foundry did not move in its first ten days (${r.moved})`);
  say({ check: 'war', seed, level, winner: w, day: Math.round(g.day), battles: r.battles, space: r.space, landings: r.landings, ours: r.ourLanding, foundryMoved: r.moved, worlds: { fed: g.holds('fed').length, foundry: g.holds('foundry').length }, vanguards: { fights: g.teams.reduce((a, t) => a + t.members.reduce((b, m) => b + m.fights, 0), 0), onWall: g.wall.length, left: g.teams[0].members.length } });
}
if (tally.none > 4) fault(`${tally.none} of 12 wars did not end in 900 days`);
if (!tally.fed) fault('the bot never won a war, even on easy');
if (!tally.foundry) fault('the Foundry never won a war, even on hard');
say({ check: 'wars', ...tally, medianDay: days.length ? Math.round(days.sort((a, b) => a - b)[days.length >> 1]) : null, ms: Date.now() - T0 });

// ---------------------------------------------------------------- the Foundry attacks a player who sits still
{
  let won = 0; const at = [];
  for (const seed of [5, 9, 21]) { const r = play(seed, 'normal', { passive: true, days: 500 }); if (r.g.over && r.g.over.winner === 'foundry') { won++; at.push(Math.round(r.g.day)); } else fault(`passive ${seed}: the Foundry did not take our capital in 500 days (it holds ${r.g.holds('foundry').length} worlds)`); }
  say({ check: 'passive', foundryWon: won, of: 3, days: at });
}

// ---------------------------------------------------------------- a save goes on exactly the same
{
  const r = play(17, 'normal', { days: 40 }), g = r.g, h = War.load(JSON.stringify(g.save()));
  const run = (x) => { for (let q = 0; q < 200 && !x.over; q++) { x.step(0.25); while (x.waiting() && !x.over) x.resolveBattle(x.waiting().id); if (q % 2 === 0) botThink(x, 'fed'); } };
  run(g); run(h);
  const a = JSON.stringify(g.save()), b = JSON.stringify(h.save());
  if (a !== b) fault(`a loaded save went its own way (day ${g.day.toFixed(2)} against ${h.day.toFixed(2)})`);
  say({ check: 'save', day: +g.day.toFixed(2), same: a === b, bytes: a.length });
}

// ---------------------------------------------------------------- the battle panel's choices
{
  // run a war till our fleet meets theirs in orbit, then try each choice on a copy
  let g = null;
  for (const seed of [2, 4, 6, 8, 10, 12, 14]) {
    const x = new War({ seed, level: 'hard' });
    for (let q = 0; q < 2400 && !x.over; q++) { x.step(0.25); const b = x.waiting(); if (b && b.kind === 'space') { g = x; break; } while (x.waiting()) x.resolveBattle(x.waiting().id); if (q % 2 === 0) botThink(x, 'fed'); }
    if (g) break;
  }
  if (!g) fault('no space battle came in seven wars');
  else {
    const b = g.waiting(), save = JSON.stringify(g.save()), od = g.odds(b);
    if (!(od.win >= 0 && od.win <= 1)) fault(`odds ${od.win}`);
    const cost = g.pullBackCost(b.id);
    // pull back: every ship of ours there leaves on a lane, hurt
    const p = War.load(save), pb = p.waiting(), before = p.shipsAt('fed', pb.world).map((s) => s.hull);
    const fl = p.fleetsAt('fed', pb.world).map((f) => f.id);
    p.pullBack(pb.id);
    if (p.battles.length) fault('a battle still waits after pulling back');
    if (p.fleetsAt('fed', pb.world).length) fault('a fleet of ours is still there after pulling back');
    const after = fl.map((id) => p.F(id)).filter(Boolean);
    if (after.some((f) => !f.lane)) fault('a fleet that pulled back is not on a lane');
    if (after.some((f) => f.ships.some((s) => s.hull > Math.max(...before) - 0.1))) fault('a ship pulled back without a hit');
    // resolve: the battle is gone and the loser has left
    const r = War.load(save), rb = r.waiting(), res = r.resolveBattle(rb.id);
    if (r.battles.length) fault('a battle still waits after resolving');
    if (res.winner && r.shipsAt(res.winner === 'fed' ? 'foundry' : 'fed', rb.world).length) fault('the loser is still in orbit after the resolve');
    p.step(5); r.step(5);
    say({ check: 'battle panel', world: g.W(b.world).name, attacker: b.attacker, odds: +od.win.toFixed(2), lostIfResolved: +od.lostFed.toFixed(1), pullBackLoses: cost.lost.length, resolved: res.winner });
  }
}

// ---------------------------------------------------------------- landings: more troops, better odds; a landing taken changes the world
{
  const g = new War({ seed: 31 }), w = g.worlds.find((x) => x.owner === 'foundry' && !x.capital);
  for (const f of g.fleets.filter((x) => x.at === w.id && x.side === 'foundry')) g.drop(f);
  const f = g.fleets.find((x) => x.side === 'fed'); f.at = w.id; f.lane = null; f.path = [];
  const ps = [];
  for (const n of [1, 2, 4, 8]) { f.ships = f.ships.filter((s) => s.key !== 'fed_transport'); for (let i = 0; i < n; i++) f.ships.push({ key: 'fed_transport', hull: 1, troops: 1 }); const b = g.land(w.id); ps.push(+g.landing(b).p.toFixed(2)); g.callOff(b.id); }
  for (let i = 1; i < ps.length; i++) if (ps[i] < ps[i - 1]) fault(`landing odds fell with more troops: ${ps}`);
  const b = g.land(w.id); g.applyLand(b.id, true);
  if (w.owner !== 'fed') fault('a landing won did not take the world');
  if (g.troopsOf(f.ships) > 0) fault('the troops are still aboard after landing');
  say({ check: 'landing', odds: ps, taken: w.owner === 'fed' });
}

// ---------------------------------------------------------------- (step 3) a station fights for its owner, and is crippled when its side loses
{
  const g = new War({ seed: 33 }), w = g.capitalOf('fed');
  g.mkFleet('foundry', w.id, ['foundry_frigate', 'foundry_frigate', 'foundry_destroyer', 'foundry_cruiser'].map((key) => ({ key, hull: 1, troops: 0 })));
  const b = g.startBattle('space', w.id, 'foundry'), lv = w.station;
  const withS = g.odds(b, 15).win; w.station = 0; const without = g.odds(b, 15).win; w.station = lv;
  if (withS < without) fault(`a station of ours made the odds worse (${withS} against ${without} without it)`);
  const S = g.sides(b), h = War.load(JSON.stringify(g.save())), hb = h.waiting();
  h.applySpace(hb.id, { a: { lost: S.fed.map((s) => s.key), left: [] }, b: { lost: [], left: S.foe.map((s) => ({ key: s.key, hull: 0.8 })) }, winner: 'b' }, 'played');
  if (h.W(w.id).station !== lv - 1) fault(`a station whose side lost is still level ${h.W(w.id).station} (was ${lv})`);
  if (h.fleetsAt('fed', w.id).length) fault('our ships are still there after losing');
  // the resolve: the station's guns never come back as ships
  const r = War.load(JSON.stringify(g.save())), n0 = r.fleets.filter((f) => f.side === 'fed').reduce((a, f) => a + f.ships.length, 0); r.resolveBattle(r.waiting().id);
  const n1 = r.fleets.filter((f) => f.side === 'fed').reduce((a, f) => a + f.ships.length, 0);
  if (n1 > n0) fault(`the resolve gave us ships (${n0} -> ${n1}): the station's guns came back as ships`);
  // a fought battle's station result: a Foundry station drops its level by the hull it has left; destroyed, it is gone
  const fw = g.worlds.find((x) => x.owner === 'foundry' && x.station >= 3) || Object.assign(g.capitalOf('foundry'), { station: 3 });
  g.stationResult(fw.id, { side: 'b', hull: 0.5, parts: [], lost: [], destroyed: false }); const half = fw.station;
  if (half !== 2) fault(`a level 3 Foundry station at half its hull is level ${half}`);
  g.stationResult(fw.id, { side: 'b', hull: 0.2, parts: [], lost: [], destroyed: true }); if (fw.station !== 0) fault('a destroyed Foundry station is still there');
  say({ check: 'station', level: lv, oddsWith: +withS.toFixed(2), oddsWithout: +without.toFixed(2), afterLoss: h.W(w.id).station, shipsBefore: n0, shipsAfter: n1, foundryHalfHull: half });
}

// ---------------------------------------------------------------- (step 5) clearance: what it locks, research at labs, a forge taken, the Foundry's clock
{
  const g = new War({ seed: 21 }), cap = g.capitalOf('fed'); g.credits.fed = 20000;
  if (g.clear.fed !== 1 || g.clear.foundry !== 1) fault(`a war starts at clearance ${g.clear.fed} and ${g.clear.foundry}`);
  if (g.canQueue(cap.id, 'fed_destroyer').ok) fault('a destroyer can be built at clearance 1');
  if (g.canRaise(cap.id).ok) fault(`the capital's station rises to ${cap.station + 1} at clearance 1`);
  if (g.canBuild(cap.id, cap.slots.indexOf(null), 'defences').ok) fault('defences can be built at clearance 1');
  if (g.canResearch().ok) fault('research starts with no lab');
  cap.slots[cap.slots.indexOf(null)] = 'lab';
  const q = g.canResearch(); if (!q.ok) fault(`research cannot start with a lab: ${q.why}`);
  const c0 = g.credits.fed; g.startResearch(); if (Math.round(c0 - g.credits.fed) !== q.cost) fault('research did not cost what it said');
  let d = 0; while (g.clear.fed < 2 && d < 40) { g.tick(0.05); d += 0.05; }
  if (g.clear.fed !== 2 || Math.abs(d - q.days) > 1) fault(`clearance 2 came on day ${d.toFixed(1)} (${q.days} days were said)`);
  if (!g.canQueue(cap.id, 'fed_destroyer').ok) fault(`a destroyer cannot be built at clearance 2: ${g.canQueue(cap.id, 'fed_destroyer').why}`);
  const w2 = g.holds('fed').find((w) => !w.capital); w2.slots[0] = 'lab'; const two = g.labRate('fed');
  if (!(two > 1 && two < 2)) fault(`two labs research at ${two} the speed of one`);
  const forge = g.worlds.find((w) => w.key); if (!forge) fault('no forge on the map');
  else { const before = g.clear.fed; g.take(forge, 'fed', 'landing'); if (g.clear.fed !== before + 1) fault('taking the forge did not raise our clearance'); g.take(forge, 'foundry', 'landing'); g.take(forge, 'fed', 'landing'); if (g.clear.fed !== before + 1) fault('a forge raised our clearance twice'); }
  const h = new War({ seed: 21 }); while (h.day < 26) { h.tick(0.25); while (h.waiting()) h.resolveBattle(h.waiting().id); }
  if (h.clear.foundry < 2) fault(`the Foundry is still at clearance ${h.clear.foundry} on day ${Math.round(h.day)}`);
  say({ check: 'clearance', researchDays: +d.toFixed(1), twoLabs: two, afterForge: g.clear.fed, foundryDay26: h.clear.foundry });
}

// ---------------------------------------------------------------- (step 4) the Vanguards: a team of five to start, aboard at the capital; where it goes
{
  const names = new Set(); let wars = 0;
  for (const size of ['small', 'medium', 'large']) for (let seed = 1; seed <= 8; seed++) {
    const g = new War({ seed, size }), t = g.teams[0], cap = g.capitalOf('fed'); wars++;
    if (g.teams.length !== 1 || t.members.length !== 5) fault(`war ${seed} ${size}: ${g.teams.length} teams, the first of ${t && t.members.length}`);
    const f = g.F(t.fleet); if (!f || f.at !== cap.id) fault(`war ${seed} ${size}: the first team is not aboard a fleet at the capital`);
    const roles = new Set(t.members.map(V.roleOf)); if (roles.size !== 5) fault(`war ${seed} ${size}: the team's roles are ${[...roles]}`);
    if (new Set(t.members.map((m) => m.name)).size !== 5) fault(`war ${seed} ${size}: two members share a name`);
    if (new Set(t.members.map((m) => m.name.split(' ')[1])).size !== 5) fault(`war ${seed} ${size}: two members share a family name`);
    if (t.members.some((m) => V.rankOf(m).name !== 'Private')) fault(`war ${seed} ${size}: the first team are not privates`);
    names.add(t.members.map((m) => m.name).join());
    if (V.teamSlots(g) !== Math.max(VG.teams.min, Math.floor(g.used('fed') / VG.teams.perCap))) fault(`war ${seed} ${size}: team slots ${V.teamSlots(g)} for ${g.used('fed')} points`);
  }
  if (names.size < 8) fault(`the first teams' names repeat: ${names.size} different in 8 seeds`);     // (a seed's names are the same on any size of map)
  // a war's own random stream is untouched by the names: the same seed plays the same with the teams as without them
  const g = new War({ seed: 4 }), f = g.F(g.teams[0].fleet), t = g.teams[0], cap = g.capitalOf('fed');
  // split, and joined back: the team goes with the fleet that is kept
  const n = g.split(f.id, [0, 1]); g.merge(f.id, n.id); if (t.fleet !== n.id) fault(`a team did not go with its fleet when it joined another (${t.fleet}, not ${n.id})`);
  // its fleet sent off and arriving where another of ours rests: it joins that fleet, and the team with it
  const away = g.split(n.id, [0]); const there = g.neighbours(cap.id)[0]; g.move(away.id, there); g.move(n.id, there);
  for (let q = 0; q < 60 && g.F(n.id) && g.F(away.id); q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); }
  const host = g.fleetsAt('fed', there)[0]; if (!host || t.fleet !== host.id) fault(`a team aboard a fleet that joined another at ${g.W(there).name} is aboard ${t.fleet}, not ${host && host.id}`);
  // its fleet lost: the team stays on the ground of a world of ours there, or (piece 3) makes for one in its own boat, and says so
  g.drop(g.F(t.fleet));
  if (t.fleet != null || !(t.trip ? g.W(t.trip.goal).owner === 'fed' : t.world != null && g.W(t.world).owner === 'fed')) fault(`a team whose fleet was lost is at ${t.world} aboard ${t.fleet}, in its boat ${JSON.stringify(t.trip)}`);
  if (t.trip && !/making for/.test(g.log[g.log.length - 1].text)) fault('a team getting back from a lost fleet is not in the log');
  // repair counts down, and is said when it is done
  t.members[2].repair = 1.2; for (let q = 0; q < 8; q++) g.step(0.25); if (t.members[2].repair !== 0) fault(`repair did not count down: ${t.members[2].repair}`);
  if (!g.log.some((l) => /out of repair/.test(l.text))) fault('a member out of repair is not in the log');
  // names: yours, cleaned; kept in the save
  V.rename(g, t.id, null, '  Night<b>shade  '); V.rename(g, t.id, t.members[0].id, 'Ana  Reyes-Okoro');
  const h = War.load(JSON.stringify(g.save()));
  if (h.teams[0].name !== 'Nightbshade' || h.teams[0].members[0].name !== 'Ana Reyes-Okoro') fault(`names after a save: ${h.teams[0].name}, ${h.teams[0].members[0].name}`);
  // more teams with a bigger fleet
  const k = new War({ seed: 5 }), s0 = V.teamSlots(k); for (const w of k.worlds) if (w.owner === 'fed') w.station = 5;
  const kc = k.capitalOf('fed'); for (let i = 0; i < 4; i++) k.shipDone(kc, { key: 'fed_cruiser' });
  if (!(V.teamSlots(k) > s0)) fault(`team slots did not grow with the fleet: ${s0} at ${10} points, ${V.teamSlots(k)} at ${k.used('fed')}`);
  // a save from before step 4 is given its first team when loaded
  const old = new War({ seed: 6 }).save(); delete old.teams; delete old.wall; delete old.vg; const o2 = War.load(JSON.stringify(old));
  if (!o2.teams || o2.teams.length !== 1 || !o2.F(o2.teams[0].fleet)) fault('a save from before the Vanguards was not given its first team');
  say({ check: 'vanguards', wars, teamNames: names.size, slots: [s0, V.teamSlots(k)], points: [10, k.used('fed')], team: t.members.map((m) => `${m.letter} ${m.name} (${V.roleName(m)})`).join(', ') });
}

// ---------------------------------------------------------------- (step 4, piece 2) the Vanguards in landings: the team goes down, and back
{
  // a world of the Foundry's with our fleet over it, its own ships gone: a landing with the team
  const over = (seed) => { const g = new War({ seed }), t = g.teams[0], f = g.F(t.fleet), w = g.worlds.find((x) => x.owner === 'foundry' && !x.capital);
    for (const o of g.fleetsAt('foundry', w.id)) g.drop(o); f.at = w.id; f.lane = null; f.path = []; g.see(); return { g, t, f, w }; };
  const { g, t, w } = over(9), b = g.land(w.id);
  if (!b || b.team !== t.id) fault(`a landing did not take the team at the world (${b && b.team})`);
  const withT = g.landing(b); g.setLandTeam(b.id, null); const without = g.landing(b); g.setLandTeam(b.id, t.id);
  if (Math.abs(withT.A - without.A - VG.land.per * 5) > 1e-6 || withT.vg !== VG.land.per * 5) fault(`the team adds ${withT.A - without.A} to the landing, not ${VG.land.per * 5}`);
  // the hand-off, as agreed with the ground session: the fit members, by letter, each with id, letter, name, role, tag, fx, rank
  t.members[1].repair = 2; const h = V.handOff(t); t.members[1].repair = 0;
  if (h.id !== t.id || h.members.length !== 4 || h.members.some((m) => !(m.id && m.letter && m.name && m.role && m.tag && m.fx && typeof m.rank === 'number')) || h.members.map((m) => m.letter).join('') !== 'ACDE') fault(`the hand-off: ${JSON.stringify(h).slice(0, 200)}`);
  // the ground fight's answer: A gone, B downed twice and brought out, C back with kills, D back; E not in it (stayed aboard)
  const ids = t.members.map((m) => m.id), cr0 = g.credits.fed, eXp = t.members[4].xp;
  const out = g.applyLand(b.id, true, 'played', 0.9, [{ id: ids[0], letter: 'A', name: '?', state: 'gone', downs: 1, cause: 'LEFT BEHIND', kills: 2, code: 'A1' }, { id: ids[1], letter: 'B', state: 'wounded', downs: 2, cause: null, kills: 1 }, { id: ids[2], letter: 'C', state: 'back', downs: 0, cause: null, kills: 7 }, { id: ids[3], letter: 'D', state: 'back', downs: 0, kills: 0 }]);
  const B = t.members.find((m) => m.id === ids[1]), C = t.members.find((m) => m.id === ids[2]), E = t.members.find((m) => m.id === ids[4]);
  if (w.owner !== 'fed') fault('the landing fought and won did not take the world');
  if (t.members.length !== 4 || t.members.some((m) => m.id === ids[0])) fault('a member not brought out is still in the team');
  const e = g.wall[g.wall.length - 1]; if (!e || e.team !== 1 || e.world !== w.name || e.cause !== 'Left behind' || !e.role || !e.rank) fault(`the wall: ${JSON.stringify(e)}`);
  if (B.repair !== VG.repair.days + VG.repair.perDown || B.scars.length !== 1 || B.downs !== 2 || Math.round(cr0 - g.credits.fed) !== VG.repair.cost) fault(`downed twice and brought out: repair ${B.repair}, scars ${B.scars.length}, downs ${B.downs}, paid ${cr0 - g.credits.fed}`);
  if (C.kills !== 7 || C.fights !== 1 || !(C.xp > VG.firstXp) || C.repair) fault(`back with kills: ${C.kills} kills, ${C.fights} fights, ${C.xp} xp`);
  if (E.xp !== eXp || E.fights) fault('a member not in the answer (aboard) changed');
  if (!out.team || out.team.went !== 4 || out.team.gone.length !== 1 || out.team.wounded.length !== 1) fault(`the landing's result for the team: ${JSON.stringify(out.team && { went: out.team.went })}`);
  if (!g.log.some((l) => l.kind === 'vanguard' && /not brought out/.test(l.text) && /in repair/.test(l.text))) fault('the log does not say what became of the team');
  if (!g.events.some((x) => x.t === 'vgLost' && x.how === 'played')) fault('no vgLost event for the career');
  // repair: unfit, so not in the next hand-off; fit again after the days
  if (V.handOff(t).members.some((m) => m.id === ids[1])) fault('a member in repair is handed to the next fight');
  for (let q = 0; q < 40; q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); }
  if (B.repair !== 0) fault(`still in repair after 10 days: ${B.repair}`);
  // recruits: a vacant letter filled, raw, after their days; paid for
  g.credits.fed = Math.max(g.credits.fed, 1000); const cr1 = g.credits.fed;
  if (!V.recruit(g, t.id, 1, 'A')) fault('could not recruit for a vacant A');
  const A = t.members.find((m) => m.letter === 'A');
  if (!A || A.due !== VG.recruit.days || V.fitToFight(A) || V.rankOf(A).name !== 'Recruit' || Math.round(cr1 - g.credits.fed) !== VG.recruit.cost || t.members[0] !== A) fault(`a recruit: ${JSON.stringify(A)}`);
  for (let q = 0; q < 4 * VG.recruit.days + 2; q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); }
  if (A && !V.fitToFight(A)) fault('the recruit did not arrive');
  if (!g.log.some((l) => /joined Team 1/.test(l.text))) fault('the arrival of a recruit is not in the log');
  // resolved: over many landings, won and lost, the map decides the team's fate, and the lost ones are worse
  const tally = { won: { down: 0, gone: 0, n: 0 }, lost: { down: 0, gone: 0, n: 0 } };
  for (let seed = 1; seed <= 60; seed++) for (const won of [true, false]) {
    const o = over(seed), r = V.resolveTeam(o.g, o.t, won, o.w.id), k = won ? 'won' : 'lost';
    tally[k].n += r.went; tally[k].down += r.wounded.length + r.gone.length; tally[k].gone += r.gone.length;
    if (r.went !== 5 || o.t.members.length + o.g.wall.length !== 5) fault(`resolved ${seed} ${k}: ${r.went} went, ${o.t.members.length} left, ${o.g.wall.length} on the wall`);
  }
  const rate = (k, f) => +(tally[k][f] / tally[k].n).toFixed(2);
  if (!(rate('lost', 'down') > rate('won', 'down') && rate('lost', 'gone') > rate('won', 'gone'))) fault(`a lost landing is not worse for the team: ${JSON.stringify(tally)}`);
  // a wiped team: nobody fit, nobody handed off; recruits rebuild it
  const z = over(3); z.t.members = []; z.g.credits.fed = 5000;
  if (V.teamsAt(z.g, z.w.id).length || z.g.land(z.w.id).team != null) fault('a wiped team goes into a landing');
  if (!V.recruit(z.g, z.t.id, 5) || z.t.members.length !== 5 || z.t.members.map((m) => m.letter).join('') !== 'ABCDE') fault('a wiped team was not rebuilt from recruits');
  // a world of ours lost with a team waiting there: it gets out to the capital
  const y = over(2), cap = y.g.capitalOf('fed'), col = y.g.worlds.find((x) => x.owner === 'fed' && !x.capital);
  y.t.fleet = null; y.t.world = col.id; y.g.take(col, 'foundry', 'landing'); if (!y.t.trip || y.t.trip.goal === col.id || y.g.W(y.t.trip.goal).owner !== 'fed') fault('a team at a world that fell did not get out');
  say({ check: 'vanguards landing', addsStrength: +(withT.A - without.A).toFixed(1), resolved: { won: { down: rate('won', 'down'), gone: rate('won', 'gone') }, lost: { down: rate('lost', 'down'), gone: rate('lost', 'gone') } } });
}

// ---------------------------------------------------------------- (step 4, piece 3) the teams on the map: their own boat, boarding, helping, more teams
{
  const g = new War({ seed: 9 }), t = g.teams[0], cap = g.capitalOf('fed'), f1 = g.F(t.fleet);
  const own = g.worlds.filter((w) => w.owner === 'fed' && !w.capital), col = own.sort((a, b) => g.routeDays(cap.id, a.id) - g.routeDays(cap.id, b.id))[0];
  for (const f of g.fleets.filter((x) => x.side === 'foundry')) g.drop(f); g.ai.foundry.t = 1e9;     // (the Foundry kept out of it)
  const run = (x, days) => { for (let q = 0; q < days * 4; q++) { x.step(0.25); while (x.waiting()) x.resolveBattle(x.waiting().id); } };
  // aboard: off onto the ground of a world of ours, and back aboard
  if (!V.disembark(g, t.id) || t.fleet != null || t.world !== cap.id) fault('a team did not go onto the ground at the capital');
  if (!V.board(g, t.id, f1.id) || t.fleet !== f1.id) fault('a team on the ground did not board the fleet there');
  // where it can be sent: a world of ours or a fleet of ours; not where it is; not an empty enemy world
  const foe = g.worlds.find((w) => w.owner === 'foundry' && !g.fleetsAt('fed', w.id).length);
  if (V.canSend(g, t, foe.id).ok || V.canSend(g, t, cap.id).ok || !V.canSend(g, t, col.id).ok) fault(`where a team can be sent: foe ${V.canSend(g, t, foe.id).ok}, here ${V.canSend(g, t, cap.id).ok}, a colony ${V.canSend(g, t, col.id).ok}`);
  // its own boat: faster than its fleet would go; a save on the way goes on the same; on the ground at the colony; it helps there
  const q = V.canSend(g, t, col.id), byFleet = g.routeDays(cap.id, col.id) / g.speedOf(f1);
  if (!(q.days < byFleet)) fault(`the boat (${q.days} days) is not faster than the fleet (${byFleet})`);
  V.send(g, t.id, col.id); if (t.fleet != null || !t.trip) fault('a team sent off is not in its boat');
  run(g, q.days * 0.5); const h = War.load(JSON.stringify(g.save())); run(g, q.days * 0.5 + 0.5); run(h, q.days * 0.5 + 0.5);
  if (JSON.stringify(g.teams) !== JSON.stringify(h.teams)) fault('a team in its boat went its own way after a save');
  if (t.trip || t.world !== col.id || t.fleet != null) fault(`the team did not arrive on the ground at ${col.name}: ${JSON.stringify({ trip: t.trip, world: t.world })}`);
  if (V.helpOf(g, col.id) !== VG.help.build || V.helpOf(g, cap.id) !== 1) fault('the team does not help where it waits (or helps elsewhere)');
  g.credits.fed = 1e5; const sl = col.slots.indexOf(null); g.buildGround(col.id, sl, 'mine'); const d0 = g.day; while (col.gBuild && g.day - d0 < 20) run(g, 0.25);
  const took = g.day - d0; if (!(took < 6 / VG.help.build + 0.4)) fault(`a mine with the team there took ${took.toFixed(2)} days (${(5 / VG.help.build).toFixed(2)} expected)`);
  // the Foundry in an orbit on the way: the boat turns back
  const far = g.worlds.find((w) => w.owner === 'fed' && w.id !== col.id && g.route(col.id, w.id) && g.route(col.id, w.id).length >= 2);
  if (far) {
    const r = g.route(col.id, far.id), mid = r[0];
    g.mkFleet('foundry', mid, [{ key: 'foundry_frigate', hull: 1, troops: 0 }]);
    const ok = V.send(g, t.id, far.id); run(g, 6);
    if (!ok || t.world !== col.id || !g.log.some((l) => /turned back/.test(l.text))) fault(`a boat did not turn back from an orbit the Foundry holds (at ${t.world}, ${t.trip && t.trip.to})`);
    for (const f of g.fleetsAt('foundry', mid)) g.drop(f);
  }
  // sent to the capital where its fleet rests: aboard it
  V.send(g, t.id, cap.id); run(g, 5); if (t.fleet !== f1.id) fault(`sent to a fleet of ours resting at the capital, the team is not aboard (${t.fleet}, ${t.world})`);
  // its fleet lost far from home: off in its own boat to the nearest world of ours
  const enemy = g.worlds.find((w) => w.owner === 'foundry' && !w.capital); f1.at = enemy.id; f1.lane = null; f1.path = []; g.drop(f1);
  if (!t.trip || g.W(t.trip.goal).owner !== 'fed' || !g.log.some((l) => /wrecks in their own boat, making for/.test(l.text))) fault(`a team whose fleet was lost did not set off home: ${JSON.stringify(t.trip)}`);
  run(g, 8); if (t.trip || g.W(t.world).owner !== 'fed') fault('the team from the lost fleet did not get home');
  // a world of ours lost with the team on the ground: off in its boat to the nearest world of ours
  const lost = g.W(t.world).capital ? col : g.W(t.world); if (t.world !== lost.id) { V.send(g, t.id, lost.id); run(g, 6); }
  g.take(lost, 'foundry', 'landing'); if (!t.trip && t.world === lost.id) fault('a team at a world that fell is still there');
  // more teams: room for one with a bigger fleet; raised at the capital, five recruits on their way
  const k = new War({ seed: 5 }), kc = k.capitalOf('fed'); k.credits.fed = 5000;
  if (V.canRaiseTeam(k).ok) fault('a second team could be raised with a fleet of 10 points');
  kc.station = 5; for (let i = 0; i < 2; i++) k.shipDone(kc, { key: 'fed_cruiser' });
  const t2 = V.raiseNew(k);
  if (!t2 || k.teams.length !== 2 || t2.world !== kc.id || t2.members.some((m) => m.due !== VG.recruit.days || V.rankOf(m).name !== 'Recruit') || k.credits.fed !== 5000 - VG.size * VG.recruit.cost) fault(`raising a second team: ${JSON.stringify(t2 && { world: t2.world, due: t2.members.map((m) => m.due) })}, credits ${k.credits.fed}`);
  if (V.raiseNew(k)) fault('a third team was raised with room for two');
  if (new Set(k.teams.flatMap((x) => x.members.map((m) => m.name))).size !== 10 || t2.name === k.teams[0].name) fault('the second team shares a name');
  say({ check: 'vanguards on the map', boatDays: +q.days.toFixed(2), fleetDays: +byFleet.toFixed(2), mineWithTeam: +took.toFixed(2), teams: k.teams.map((x) => `${x.n} ${x.name}`) });
}

// ---------------------------------------------------------------- (step 4, piece 4) the armoury: gear fitted at a world of ours, the loadout makes the role, ranks
{
  const g = new War({ seed: 11 }), t = g.teams[0], [A, B, C, D, E] = t.members, cap = g.capitalOf('fed');
  const same = (a, b) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort()) && JSON.stringify(a.gun || {}) === JSON.stringify(b.gun || {});
  // standard issue fights as the ground fight's roles always have (the first team are privates: rank adds nothing)
  const h = V.handOff(t), fx = (L) => h.members.find((m) => m.letter === L).fx;
  if (!same(fx('A'), merge(ROLES.rifle.fx)) || !same(fx('B'), merge(ROLES.gunner.fx)) || h.members.map((m) => m.role).join() !== 'rifle,gunner,medic,sapper,marksman') fault(`standard issue in the hand-off: ${JSON.stringify(h.members.map((m) => [m.role, m.fx]))}`);
  if (fx('C').heal !== ROLES.medic.fx.heal || fx('D').bld !== ROLES.sapper.fx.bld || fx('E').gun.dmg !== ROLES.marksman.fx.gun.dmg) fault('the issue tools and long rifle do not carry their roles');
  // fitted at a world of ours, aboard the fleet at the capital: an implant bought, for good; clearance locks the rest
  const cr0 = g.credits.fed;
  if (!V.canFitHere(g, t).ok || !V.fit(g, t.id, A.id, 'reflex') || A.kit.implants.join() !== 'reflex' || cr0 - g.credits.fed !== GEAR.reflex.cost) fault(`an implant bought: ${JSON.stringify(A.kit)}, paid ${cr0 - g.credits.fed}`);
  if (V.fit(g, t.id, A.id, 'reflex')) fault('the same implant fitted twice');
  if (V.fit(g, t.id, A.id, 'm9') || !V.canFit(g, t, A, 'm9').locked) fault('an item above our clearance was fitted');
  g.clear.fed = 5; g.credits.fed = 5000;
  V.fit(g, t.id, A.id, 'mesh'); if (V.fit(g, t.id, A.id, 'neural') || A.kit.implants.length !== ARMOURY.implants) fault(`more implants than slots: ${A.kit.implants}`);
  // bought, taken off into the stores, fitted again for nothing; standard issue goes back to the Arsenal
  const cr1 = g.credits.fed; V.fit(g, t.id, A.id, 'm9'); V.fit(g, t.id, A.id, 'rifle');
  if (A.kit.weapon !== 'rifle' || V.inStores(g, 'm9') !== 1 || cr1 - g.credits.fed !== GEAR.m9.cost) fault(`taken off, the M9 is not in the stores: ${JSON.stringify(g.stores)}`);
  const cr2 = g.credits.fed; V.fit(g, t.id, B.id, 'm9');
  if (B.kit.weapon !== 'm9' || V.inStores(g, 'm9') !== 0 || g.credits.fed !== cr2 || V.inStores(g, 'mg')) fault(`out of the stores: ${B.kit.weapon}, stores ${JSON.stringify(g.stores)}, paid ${cr2 - g.credits.fed}`);
  // the loadout makes the role: B with the M9 is a rifleman; a tool's role before a weapon's; the tool taken off
  if (V.roleOf(B) !== 'rifle') fault(`B with an M9 is ${V.roleOf(B)}`);
  V.fit(g, t.id, B.id, 'rotary'); if (V.roleOf(B) !== 'gunner') fault('a rotary gun does not make heavy weapons');
  V.fit(g, t.id, B.id, 'surgical'); if (V.roleOf(B) !== 'medic' || !(V.fxOf(B).heal > 0 && V.fxOf(B).gun.every < 1)) fault('a surgical rig with a rotary gun is not a medic who fires fast');
  V.fit(g, t.id, B.id, null, 'tool'); if (V.roleOf(B) !== 'gunner' || B.kit.tool !== null || V.inStores(g, 'surgical') !== 1) fault('the tool taken off');
  if (V.fit(g, t.id, B.id, null, 'weapon')) fault('a member was left without a weapon');
  // not at a world of ours: in its own boat, or on the ground of the Foundry's; a recruit on the way; not enough credits
  for (const f of g.fleets.filter((x) => x.side === 'foundry')) g.drop(f);
  const col = g.worlds.find((w) => w.owner === 'fed' && !w.capital); V.send(g, t.id, col.id);
  if (V.canFitHere(g, t).ok || V.fit(g, t.id, C.id, 'stimkit')) fault('a team in its own boat was fitted');
  t.trip = null; t.fleet = null; t.world = g.worlds.find((w) => w.owner === 'foundry').id;
  if (V.canFitHere(g, t).ok) fault('a team on a world not ours can be fitted');
  t.world = cap.id; C.due = 3; if (V.fit(g, t.id, C.id, 'stimkit')) fault('a recruit on the way was fitted'); C.due = 0;
  g.credits.fed = 10; if (V.fit(g, t.id, C.id, 'stimkit') || V.canFit(g, t, C, 'stimkit').why !== 'Not enough credits.') fault('fitted without the credits');
  g.credits.fed = 5000;
  // ranks: a recruit a little worse, from corporal better, a lieutenant lifts the Infantry close by
  const r0 = V.rankFx(0), r2 = V.rankFx(2), r5 = V.rankFx(5);
  if (!(r0.gun.acc < 1) || Object.keys(V.rankFx(1)).length || !(r2.gun.acc > 1 && r2.hp > 1) || !(r5.cheer > 1 && r5.hp > r2.hp) || r2.cheer) fault(`ranks: ${JSON.stringify([r0, r2, r5])}`);
  D.xp = VG.ranks[5][1]; const hd = V.handOff(t).members.find((m) => m.id === D.id);
  if (hd.rank !== 5 || !(hd.fx.cheer > 1) || hd.fx.bld !== GEAR.charges.fx.bld) fault(`a lieutenant engineer in the hand-off: ${JSON.stringify(hd.fx)}`);
  // a landing counts bought gear and rank; a save keeps the kit and the stores; a save from before the armoury has empty stores
  const k = new War({ seed: 11 }), plain = V.landStrength(k.teams[0]);
  if (!(V.landStrength(t) > plain) || plain !== VG.land.per * VG.size) fault(`gear and rank in a landing: ${V.landStrength(t)} against ${plain}`);
  const sv = War.load(JSON.stringify(g.save()));
  if (JSON.stringify(sv.teams) !== JSON.stringify(g.teams) || JSON.stringify(sv.stores) !== JSON.stringify(g.stores)) fault('a save lost the kit or the stores');
  const old = g.save(); delete old.stores; const ol = War.load(JSON.stringify(old)); if (!ol.stores || Object.keys(ol.stores).length) fault('a save from before the armoury has no stores');
  // a member not brought out is lost with what they carried
  const st = JSON.stringify(g.stores); V.afterLanding(g, t, [{ id: A.id, state: 'gone', downs: 1, cause: 'LEFT BEHIND', kills: 0 }], { world: cap.id, won: false, how: 'played' });
  if (t.members.includes(A) || JSON.stringify(g.stores) !== st) fault('gear came back from a member not brought out');
  say({ check: 'vanguards armoury', items: Object.keys(GEAR).length, byClearance: [1, 2, 3, 4, 5].map((c) => Object.values(GEAR).filter((x) => x.cost > 0 && x.clear === c).length), plain, geared: +V.landStrength(t).toFixed(2), stores: g.stores });
}

// ---------------------------------------------------------------- (step 5) the Molt and the Talon: sides of their own; enemies fight each other
{
  // each enemy alone on a small map: its own capital and ships; it moves; the war ends
  const alone = {};
  for (const foe of ['molt', 'talon']) for (const seed of [3, 11]) {
    let r; try { r = play(seed, 'normal', { foes: [foe] }); } catch (e) { fault(`a war against ${foe} threw: ${e.stack}`); continue; }
    const g = r.g;
    if (g.foes.join() !== foe || g.capitalOf(foe).name !== SIDE[foe].capital || g.capitalOf('foundry')) fault(`a war against ${foe} alone: ${g.foes}, capital ${g.capitalOf(foe) && g.capitalOf(foe).name}`);
    if (r.moved == null || r.moved > 10) fault(`${foe} did not move in its first ten days (${r.moved})`);
    if (!g.events.some((e) => e.t === 'built' && SHIPS[e.what] && e.what.startsWith(foe + '_'))) fault(`${foe} never built a ship`);     // (by the ship's own side: a world it built at may be ours by the end)
    alone[`${foe} ${seed}`] = g.over ? `${g.over.winner} day ${Math.round(g.day)}` : `none (${g.holds('fed').length}/${g.holds(foe).length})`;
  }
  // several on a bigger map: they fight each other where they meet (resolved, never waiting for us); wars still end
  const multi = [];
  for (const [size, foes, seed] of [['medium', ['foundry', 'molt', 'talon'], 5], ['medium', ['foundry', 'molt', 'talon'], 8], ['large', ['molt', 'talon'], 4], ['medium', ['foundry', 'talon'], 13]]) {
    let r; try { r = play(seed, 'normal', { foes, size }); } catch (e) { fault(`a war against ${foes} threw: ${e.stack}`); continue; }
    const g = r.g, clashes = g.events.filter((e) => e.t === 'clash').length, outs = g.events.filter((e) => e.t === 'out').map((e) => `${e.side} by ${e.by}`);
    if (g.foes.join() !== foes.join() || foes.some((s) => !g.capitalOf(s))) fault(`a war against ${foes}: ${g.foes}`);
    multi.push({ size, foes: foes.join('+'), seed, winner: g.over ? g.over.winner : 'none', day: Math.round(g.day), clashes, outs });
  }
  if (!multi.some((m) => m.clashes > 0)) fault('the enemies never fought each other');
  // knocked out: an enemy's capital taken (by us, or by another enemy) puts it out of the war; the last one out, we win
  const k = new War({ seed: 6, size: 'medium', foes: ['foundry', 'molt', 'talon'] }), molt = k.capitalOf('molt'), tal = k.capitalOf('talon');
  k.take(molt, 'fed', 'landing');
  if (!k.out.molt || k.over || k.fleets.some((f) => f.side === 'molt') || k.holds('molt').length) fault(`the Molt's capital taken: out ${JSON.stringify(k.out)}, fleets ${k.fleets.filter((f) => f.side === 'molt').length}, worlds ${k.holds('molt').length}`);
  k.take(tal, 'foundry', 'landing'); if (!k.out.talon || k.over) fault('the Talon\'s capital taken by the Foundry did not put it out');
  for (let q = 0; q < 8; q++) k.step(0.25);
  if (k.fleets.some((f) => f.side !== 'fed' && f.side !== 'foundry')) fault('an enemy out of the war still has fleets');
  k.take(k.capitalOf('foundry'), 'fed', 'landing'); if (!k.over || k.over.winner !== 'fed') fault('the last enemy out, the war is not won');
  // two enemies in one orbit: they fight it out at once, and one is left
  const c = new War({ seed: 9, size: 'medium', foes: ['foundry', 'molt'] }), cw = c.worlds.find((w) => !w.owner && !w.seat);
  for (const s of c.foes) c.ai[s].t = 1e9;
  c.mkFleet('foundry', cw.id, [{ key: 'foundry_destroyer', hull: 1, troops: 0 }, { key: 'foundry_frigate', hull: 1, troops: 0 }]); c.mkFleet('molt', cw.id, [{ key: 'molt_corvette', hull: 1, troops: 0 }]);
  c.step(0.1);
  if (c.sidesAt(cw.id).length > 1 || !c.events.some((e) => e.t === 'clash' && e.world === cw.id) || c.waiting()) fault(`two enemies in one orbit: ${c.sidesAt(cw.id)}, waiting ${!!c.waiting()}`);
  // a war against several goes on the same after a save; a save from before them is a war against the Foundry
  const s = new War({ seed: 21, size: 'medium', foes: ['foundry', 'molt', 'talon'] }), run = (x) => { for (let q = 0; q < 240 && !x.over; q++) { x.step(0.25); while (x.waiting() && !x.over) x.resolveBattle(x.waiting().id); if (q % 2 === 0) botThink(x, 'fed'); } };
  run(s); const h = War.load(JSON.stringify(s.save())); run(s); run(h);
  if (JSON.stringify(s.save()) !== JSON.stringify(h.save())) fault('a war against three went its own way after a save');
  const o = new War({ seed: 2 }).save(); delete o.foes; delete o.out; o.ai = o.ai.foundry; for (const w of o.worlds) delete w.keyOf;
  const ol = War.load(JSON.stringify(o)); if (ol.foes.join() !== 'foundry' || ol.ai.foundry.t == null || !ol.worlds.some((w) => w.keyOf === 'foundry')) fault('a save from before the Molt and the Talon');
  say({ check: 'enemies', alone, multi });
}

// ---------------------------------------------------------------- (step 5) the Molt's way: they spread, unless a world is garrisoned
{
  const g = new War({ seed: 4, foes: ['molt'] }); g.ai.molt.t = 1e9; for (const f of g.fleets.filter((x) => x.side === 'molt')) g.drop(f);
  const run = (days) => { for (let q = 0; q < days * 4; q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); } };
  // an unclaimed world next to theirs: infested, then theirs
  const free = g.worlds.find((w) => !w.owner && g.neighbours(w.id).some((j) => g.W(j).owner === 'molt'));
  const eta = g.blightEta(free); run(Math.min(eta, 30) * 0.5);
  if (!(free.blight > 0.2 && free.blight < 1) || free.owner) fault(`an unclaimed world next to the Molt: blight ${free.blight}, owner ${free.owner}`);
  run(eta * 0.5 + 1); if (free.owner !== 'molt') fault(`the Molt did not spread to ${free.name} in ${eta.toFixed(1)} days`);
  // a world of ours next to theirs, not garrisoned: infested; full, the tide rises (a landing of theirs that waits for us)
  const mine = g.worlds.find((w) => w.owner === 'fed' && !w.capital);
  const near = g.worlds.find((w) => w.owner === 'molt' && !w.capital); g.lanes.push([mine.id, near.id, 1]); g._init();     // (a lane to it, so it is next to them)
  mine.slots = mine.slots.map(() => null); for (const f of g.fleetsAt('fed', mine.id)) for (const s of f.ships) s.troops = 0;
  for (const t of g.teams) { t.fleet = null; t.world = g.capitalOf('fed').id; t.trip = null; }
  mine.blight = 0.95; const b0 = g.battles.length; g.step(0.05 / (MOLT.spread * g.moltNear(mine)) + 0.06);
  const rb = g.battles.find((b) => b.world === mine.id && b.rise > 0);
  if (!rb || rb.attacker !== 'molt' || mine.blight !== 0) fault(`the Molt did not rise on a world of ours: ${JSON.stringify(g.battles.slice(b0))}, blight ${mine.blight}`);
  if (rb && !g.waiting()) fault('the rising is not waiting for us');
  if (rb && !(g.landing(rb).rise > 0 && g.landing(rb).A >= g.landing(rb).rise)) fault('the rising has no strength');
  if (rb) g.resolveBattle(rb.id);
  // garrisoned (a barracks), it burns out; a Vanguard team on the ground garrisons too
  const kept = mine.owner === 'fed'; if (!kept) g.take(mine, 'fed', 'landing');     // (taken back, to garrison it)
  { mine.blight = 0.5; mine.slots[0] = 'barracks'; run(1); if (!(mine.blight < 0.45)) fault(`a garrisoned world did not burn the infestation out: ${mine.blight}`);
    mine.slots[0] = null; const t = g.teams[0]; t.world = mine.id; if (!g.garrisoned(mine)) fault('a Vanguard team on the ground does not garrison a world'); }
  // a save keeps it going the same
  const h = War.load(JSON.stringify(g.save())); run(3); for (let q = 0; q < 12; q++) { h.step(0.25); while (h.waiting()) h.resolveBattle(h.waiting().id); }
  if (JSON.stringify(h.worlds.map((w) => w.blight || 0)) !== JSON.stringify(g.worlds.map((w) => w.blight || 0))) fault('the infestation went its own way after a save');
  say({ check: 'molt spread', spreadDays: +eta.toFixed(1), rose: !!rb, held: kept, molt: g.holds('molt').length });
}

// ---------------------------------------------------------------- (step 5) the Talon's way: they raid, take, and are gone
{
  // left to themselves, the Talon send raids out (split off their strike fleet, marked, and home again)
  const w0 = new War({ seed: 3, foes: ['talon'] }); let sent = 0, home = 0;
  for (let q = 0; q < 4 * 60; q++) { w0.step(0.25); while (w0.waiting()) w0.resolveBattle(w0.waiting().id); if (q % 2 === 0) botThink(w0, 'fed', { passive: true }); for (const f of w0.fleets) if (f.raid && !f.seen) { f.seen = 1; sent++; } }
  home = w0.events.filter((e) => e.t === 'raid').length;
  if (!sent) fault('the Talon sent no raids in 60 days');
  // a world with no station and no fleet: looted at once (credits, people), and the raiders make for home
  const g = new War({ seed: 5, foes: ['talon'] }); g.ai.talon.t = 1e9; for (const f of g.fleets.filter((x) => x.side === 'talon')) g.drop(f);
  const col = g.worlds.find((w) => w.owner === 'fed' && !w.capital); col.station = 0; for (const f of g.fleetsAt('fed', col.id)) g.drop(f);
  const nb = g.neighbours(col.id)[0]; g.credits.fed = 2000; const cr = g.credits.fed, ct = g.credits.talon, h0 = col.hurt;
  const r = g.mkFleet('talon', nb, [{ key: 'talon_corvette', hull: 1, troops: 0 }, { key: 'talon_frigate', hull: 1, troops: 0 }]); r.raid = { to: col.id, stage: 'out' }; g.move(r.id, col.id);
  for (let q = 0; q < 16 && r.raid.stage === 'out'; q++) g.step(0.25);
  const ev = g.events.find((e) => e.t === 'raid' && e.world === col.id), took = ev ? ev.take : 0;     // (both sides earn as the days go too)
  if (!(took > 100) || !(g.credits.talon - ct >= took) || !(cr - g.credits.fed > took - 200) || !(col.hurt > h0) || r.raid.stage !== 'home' || !(r.path.length || r.lane) || col.owner !== 'fed') fault(`a raid on a world without a station: took ${took}, talon +${g.credits.talon - ct}, hurt ${col.hurt}, stage ${r.raid.stage}, owner ${col.owner}`);
  if (!g.log.some((l) => l.kind === 'raid' && /raiders hit/.test(l.text))) fault('the raid is not in the log');
  // a station of ours: a raid that waits for us, the station's guard in it (its own ships); won by them, they take and go,
  // the station stands, and what is left of its guard stays with it
  const st = g.capitalOf('fed'); st.station = 1; for (const f of g.fleetsAt('fed', st.id)) if (f.guard == null) g.drop(f);
  (g.guardOf(st) || g.mkGuard(st, [])).ships = stationGuard(1).map((key) => ({ key, hull: 1, troops: 0 }));
  const r2 = g.mkFleet('talon', st.id, ['talon_destroyer', 'talon_frigate', 'talon_frigate', 'talon_corvette', 'talon_corvette', 'talon_corvette'].map((key) => ({ key, hull: 1, troops: 0 }))); r2.raid = { to: st.id, stage: 'out' }; g.raidAt(r2, st);
  const rb = g.waiting();
  if (!rb || !rb.raid || rb.foe !== 'talon' || !g.sides(rb).fed.some((s) => g.F(s.fleet).guard === st.id) || g.fighters(rb).V.fed.length !== g.stationGuns(st).length) fault(`a station raid: ${JSON.stringify(rb)}, ${rb && g.fighters(rb).V.fed}`);
  const c1 = g.credits.fed, o = rb ? g.resolveBattle(rb.id) : null;
  if (o && o.winner === 'talon' && (st.station !== 1 || !(g.credits.fed < c1) || !g.fleets.some((f) => f.side === 'talon' && f.raid && f.raid.stage === 'home'))) fault(`a station raid they won: station ${st.station}, credits ${c1} → ${g.credits.fed}`);
  // another enemy's station: resolved at once
  const k = new War({ seed: 6, size: 'medium', foes: ['foundry', 'talon'] }); for (const s of k.foes) k.ai[s].t = 1e9;
  const fw = k.worlds.find((w) => w.owner === 'foundry' && !w.capital && w.station > 0), r3 = k.mkFleet('talon', fw.id, ['talon_cruiser', 'talon_destroyer', 'talon_frigate', 'talon_frigate'].map((key) => ({ key, hull: 1, troops: 0 }))); r3.raid = { to: fw.id, stage: 'out' };
  k.raidAt(r3, fw); if (k.waiting() || (k.F(r3.id) && k.F(r3.id).raid.stage !== 'home')) fault('a raid on another enemy\'s station waited, or the raiders stayed');
  say({ check: 'talon raids', sent, looted: home, took: Math.round(took), stationRaid: o && o.winner });
}

// ---------------------------------------------------------------- the world's situation: a world taken is not pacified until its held sites are cleared
{
  const g = new War({ seed: 6 }); g.ai.foundry.t = 1e9; for (const f of g.fleets.filter((x) => x.side === 'foundry')) g.drop(f);
  const w = g.worlds.find((x) => x.owner === 'foundry' && !x.capital); w.size = 4; w.slots = ['mine', 'mine', 'defences', null];
  g.take(w, 'fed', 'landing');
  if (w.held !== 2 || w.heldBy !== 'foundry' || w.slots[2] || w.slots[3] || g.freeSlots(w) !== 2) fault(`a world taken in a landing: held ${w.held}, slots ${w.slots}`);
  const full = (() => { const h = w.held; w.held = 0; const v = g.incomeOf(w); w.held = h; return v; })();
  if (Math.abs(g.incomeOf(w) - full * PACIFY.pays) > 1e-9) fault('a world not pacified pays in full');
  if (g.canBuild(w.id, 3, 'barracks').ok || !g.canBuild(w.id, 0, 'barracks').why) fault('a held site takes a building');
  const run = (days) => { for (let q = 0; q < days * 4; q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); } };
  const slow = g.sweepEta(w); w.slots[0] = 'barracks'; const quick = g.sweepEta(w);
  const t = g.teams[0]; t.fleet = null; t.trip = null; t.world = w.id; const quicker = g.sweepEta(w);
  if (!(slow > quick && quick > quicker && Math.abs(slow - PACIFY.days / PACIFY.base) < 1e-6)) fault(`the sweep: ${slow}, with a barracks ${quick}, and a team ${quicker}`);
  const h = War.load(JSON.stringify(g.save())); run(quicker + 0.5); for (let q = 0; q < (quicker + 0.5) * 4; q++) { h.step(0.25); while (h.waiting()) h.resolveBattle(h.waiting().id); }
  if (w.held !== 1 || !g.log.some((l) => /cleared of the Foundry's remnants/.test(l.text))) fault(`a site not cleared in ${quicker.toFixed(1)} days: held ${w.held}`);
  if (h.W(w.id).held !== w.held) fault('the sweep went its own way after a save');
  run(g.sweepEta(w) + 0.5); if (w.held !== 0 || !g.log.some((l) => /is pacified/.test(l.text)) || !g.canBuild(w.id, 3, 'mine').ok) fault(`not pacified at the end: held ${w.held}`);
  // claimed, a world is pacified; a Molt rising put down leaves a nest
  const m = new War({ seed: 4, foes: ['molt'] }), mw = m.worlds.find((x) => x.owner === 'fed' && !x.capital); m.ai.molt.t = 1e9;
  const b = m.startBattle('land', mw.id, 'molt', 'molt'); b.rise = 1; m.applyLand(b.id, false);
  if (mw.held !== 1 || mw.heldBy !== 'molt') fault(`a Molt rising put down left no nest: held ${mw.held}`);
  say({ check: 'pacify', held: 2, sweepDays: [+slow.toFixed(1), +quick.toFixed(1), +quicker.toFixed(1)], pays: PACIFY.pays });
}

// ---------------------------------------------------------------- a landing fought part-way and left (FOB Commander's wave): settled from where it stands
{
  let held = 0, taken = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const left of [0, 1]) {
      const g = new War({ seed }), cap = g.capitalOf('fed'); g.ai.foundry.t = 1e9; for (const f of g.fleetsAt('fed', cap.id)) g.drop(f);
      g.mkFleet('foundry', cap.id, Array(6).fill(0).map(() => ({ key: 'foundry_cruiser', hull: 1, troops: 1 })));
      const b = g.startBattle('land', cap.id, 'foundry'); g.resolveBattle(b.id, left);
      if (left === 0 && cap.owner === 'fed') held++; if (left === 1 && cap.owner !== 'fed') taken++;
    }
  }
  if (held !== 12 || taken < 9) fault(`a wave left with nothing standing still took the world (${12 - held} of 12), or a whole one did not (${taken} of 12)`);
  say({ check: 'wave left', heldWithNothingLeft: held, takenWhole: taken });
}

// ---------------------------------------------------------------- the guided opening: one prompt at a time, each gone once done
{
  const g = new War({ seed: 8 }); g.guide = newGuide(g, true); g.ai.foundry.t = 1e9;
  const cap = g.capitalOf('fed'), ui = { sel: null, fleet: null, battle: null, clear: false }, seen = [];
  const now = () => { const q = guideNow(g, ui); if (q && seen[seen.length - 1] !== q.id) seen.push(q.id); return q; };
  // (FEEDBACK.md: "unclear what is going on") the first order first, led by the hand: the fleet and the nearest free world lit
  let q = now(); const t0 = firstTarget(g); if (!q || q.id !== 'send' || !/first order/i.test(q.text) || !q.hl || q.hl.fleet == null || !t0 || q.hl.world !== t0.id) fault(`the guide's first prompt: ${JSON.stringify(q)}`);
  g.move(g.fleets.filter((f) => f.side === 'fed' && f.guard == null).sort((a, b) => g.value(b.ships) - g.value(a.ships))[0].id, t0.id); q = now(); if (!q || q.id !== 'claim') fault(`after the first order: ${q && q.id}`);
  for (let i = 0; i < 40 && g.holds('fed').length <= g.guide.held; i++) g.step(0.25);
  q = now(); if (!q || q.id !== 'panel' || !q.hl || q.hl.world !== cap.id) fault(`after the claim, home: ${q && q.id}`);
  ui.sel = cap.id; q = now(); if (!q || q.id !== 'ship') fault(`after the capital's panel: ${q && q.id}`);
  g.queueShip(cap.id, 'fed_corvette'); q = now(); if (!q || q.id !== 'attack' || q.hl == null || q.hl.world == null) fault(`after a ship queued, the enemy: ${q && q.id}`);
  { const foeW = g.worlds.filter((w) => w.owner === 'foundry').sort((a, b) => g.routeDays(cap.id, a.id) - g.routeDays(cap.id, b.id))[0]; g.move(g.fleets.find((f) => f.side === 'fed' && f.ships.length > 2).id, foeW.id); }
  while (g.day < 6.1) g.step(0.25); q = now(); if (!q || q.id !== 'clearance') fault(`on day 7, the fleet sent at the enemy: ${q && q.id}`);
  // a battle comes first whenever it comes, and goes once it is settled
  const foe = g.worlds.find((w) => w.owner === 'foundry'); g.mkFleet('foundry', cap.id, [{ key: 'foundry_corvette', hull: 1, troops: 0 }]); const b = g.startBattle('space', cap.id, 'foundry', 'foundry');
  ui.battle = b.id; q = now(); if (!q || q.id !== 'battle' || !/FIGHT IT/.test(q.text)) fault(`a battle open: ${q && q.id}`);
  g.resolveBattle(b.id); ui.battle = null; q = now(); if (q && q.id === 'battle') fault('the battle prompt stayed after the battle');
  ui.clear = true; q = now(); if (!q || !q.last || !/guide is done/.test(q.text)) fault(`the guide's end: ${q && q.id}`);
  // a landing ready: it comes first
  const g2 = new War({ seed: 8 }); g2.guide = newGuide(g2, true); const w2 = g2.worlds.find((w) => w.owner === 'foundry' && !w.capital); for (const f of g2.fleetsAt('foundry', w2.id)) g2.drop(f);
  const f2 = g2.fleets.find((f) => f.side === 'fed'); f2.at = w2.id; f2.lane = null; f2.path = [];
  const q2 = guideNow(g2, { sel: null, fleet: null, battle: null, clear: false }); if (!q2 || q2.id !== 'land' || !/LAND/.test(q2.text)) fault(`a landing ready: ${q2 && q2.id}`);
  // off: nothing; a war without a guide (an old save) has none
  g2.guide.on = false; if (guideNow(g2, {})) fault('a guide switched off still prompts');
  const o = new War({ seed: 2 }); if (guideNow(o, {})) fault('a war with no guide prompts');
  say({ check: 'guide', prompts: seen });
}

// ---------------------------------------------------------------- the station's guide: its defence is what is built
// (the hub, 1 December 2026) a station of ours builds its own guard, a ship every few days while its orbit is clear, free;
// it stays with the station (no SEND, no split, no join), is not in the fleet cap, is lost covering a retreat and with the
// world; a station played in the station game fights a resolved battle with the defences built on it
{
  const g = new War({ seed: 12 }), cap = g.capitalOf('fed'), gd = g.guardOf(cap), want = stationGuard(cap.station);
  if (!gd || gd.ships.length !== want.length) fault(`the capital's station has no guard at the start: ${gd && gd.ships.length} of ${want.length}`);
  const u0 = g.used('fed'); gd.ships.push({ key: 'fed_frigate', hull: 1, troops: 0 }); if (g.used('fed') !== u0) fault('the guard counts toward the fleet cap'); gd.ships.pop();
  const other = g.fleetsAt('fed', cap.id).find((f) => f.guard == null), nb = g.neighbours(cap.id)[0];
  if (g.move(gd.id, nb) || g.split(gd.id, [0]) || (other && (g.merge(gd.id, other.id) || g.merge(other.id, gd.id)))) fault('the guard was sent, split or joined');
  if (other) { g.move(other.id, nb); for (let i = 0; i < 40 && other.at !== nb; i++) g.tick(0.1); g.move(other.id, cap.id); for (let i = 0; i < 40 && other.at !== cap.id; i++) g.tick(0.1); if (g.F(gd.id) !== gd || gd.ships.length !== want.length) fault('a fleet coming to rest joined the guard'); }
  // lost: built again a ship at a time, while the orbit is clear
  g.drop(gd); let d = 0; for (const f of g.fleets) if (f.side !== 'fed') f.at = f.at === cap.id ? null : f.at;
  while (d < 40 && (!g.guardOf(cap) || g.guardOf(cap).ships.length < want.length)) { g.tick(0.25); d += 0.25; }
  const n1 = g.guardOf(cap) ? g.guardOf(cap).ships.length : 0;
  if (n1 !== want.length || Math.abs(d - want.length * GUARD.every) > 1) fault(`the guard was built again with ${n1} of ${want.length} ships in ${d} days`);
  // blockaded: it waits
  g.guardOf(cap).ships.pop(); const foe = g.mkFleet(g.foes[0], cap.id, [{ key: `${g.foes[0]}_corvette`, hull: 1, troops: 0 }]), n2 = g.guardOf(cap).ships.length;
  g.battles = []; for (let i = 0; i < 4 * GUARD.every; i++) { g.guardTick(cap, 0.25, true); } if (g.guardOf(cap).ships.length !== n2) fault('the guard was built under a blockade');
  g.drop(foe);
  // a lost battle over the station: the guard is lost covering the retreat, the station crippled
  const lv = cap.station; g.mkFleet(g.foes[0], cap.id, ['foundry_cruiser', 'foundry_cruiser', 'foundry_destroyer'].map((key) => ({ key, hull: 1, troops: 0 })));
  const b = g.startBattle('space', cap.id, g.foes[0], g.foes[0]), S = g.sides(b);
  if (!S.fed.some((s) => g.F(s.fleet).guard === cap.id)) fault('the guard is not in the battle over its station');
  const pb = g.pullBackCost(b.id); if (!g.guardOf(cap).ships.every((s) => pb.lost.includes(s.key))) fault('pulling back does not say the guard is lost');
  g.applySpace(b.id, { a: { lost: S.fed.map((s) => s.key), left: [] }, b: { lost: [], left: S.foe.map((s) => ({ key: s.key, hull: 0.8 })) }, winner: 'b' }, 'resolved');
  if (g.guardOf(cap) || cap.station !== lv - 1) fault(`after a lost battle: guard ${!!g.guardOf(cap)}, station ${cap.station} (was ${lv})`);
  // the world taken: no guard
  const k = new War({ seed: 12 }), kc = k.worlds.find((w) => w.owner === 'fed' && !w.capital && w.station > 0) || Object.assign(k.worlds.find((w) => w.owner === 'fed' && !w.capital), { station: 1 });
  if (!k.guardOf(kc)) k.mkGuard(kc, stationGuard(kc.station));
  k.take(kc, k.foes[0], 'land'); if (k.guardOf(kc)) fault('a world taken kept its guard');
  // the station game's defences: the stand-in of each level comes to about the level's guns; a bigger station fights harder
  const val = (list) => list.reduce((a, c) => a + SHIPS[`fed_${c}`].cost, 0), lv5 = [];
  for (let L = 1; L <= 5; L++) { const def = stationDefOf(await standIn(L, 7)), mine = val(k.gunsOf(def)), table = val(STATION.guns[L]); lv5.push(`${L}:${mine}/${table}`); if (mine < table * 0.6 || mine > table * 1.6) fault(`the level ${L} stand-in fights as ${mine} credits of ships, the table ${table}`); }
  const big = val(k.gunsOf({ gunmount: 8, battery: 3, lance: 1, turret: 10, shield: 4, hangar: 2 })), hurt = val(k.gunsOf({ gunmount: 8, battery: 3, lance: 1, turret: 10, shield: 4, hangar: 2 }, 2));
  if (!(big > val(STATION.guns[5])) || !(hurt < big)) fault(`a big station fights as ${big}, crippled twice ${hurt}`);
  // the map keeps what was built: a played station's resolve uses it
  const pw = k.capitalOf('fed'); pw.post.orbit = { level: pw.station, tier: '', day: 0, def: { gunmount: 8, battery: 3, lance: 1 } };
  if (val(k.stationGuns(pw).map((x) => x.slice(4))) !== val(k.gunsOf(pw.post.orbit.def))) fault('a played station does not fight with what was built on it');
  const json = JSON.stringify(k.save()), back = War.load(json); if (!back.guardOf(back.capitalOf('fed'))) fault('the guard is not in the save');
  say({ check: 'station guard', start: gd.ships.length, rebuiltDays: d, standIns: lv5.join(' '), big, crippledTwice: hurt });
}

// ---------------------------------------------------------------- the station's guide, item 2: every station built for a job
// the capital a Shipyard, a colony a Fortress; fleet ships only at a Shipyard; a new station built for the job chosen; a refit;
// a Fortress's guard and guns a level up; a Harbour's world pays more and mends fleets fastest
{
  const g = new War({ seed: 21 }), cap = g.capitalOf('fed'); g.credits.fed = 1e5; g.clear.fed = 5;
  const col = g.worlds.find((w) => w.owner === 'fed' && !w.capital && w.station > 0) || Object.assign(g.worlds.find((w) => w.owner === 'fed' && !w.capital), { station: 2, stype: 'fortress' });
  if (cap.stype !== 'shipyard' || col.stype !== 'fortress') fault(`the start's types: capital ${cap.stype}, colony ${col.stype}`);
  cap.station = col.station = 3;
  const atCap = g.canQueue(cap.id, 'fed_destroyer'), atCol = g.canQueue(col.id, 'fed_destroyer'), small = g.canQueue(col.id, 'fed_frigate');
  if (!atCap.ok || atCol.ok || !atCol.shipyard || !small.ok) fault(`fleet ships: at the Shipyard ${atCap.ok}, at the Fortress ${atCol.ok} (${atCol.why}), a frigate at the Fortress ${small.ok}`);
  // a new station, built for the job chosen
  const empty = g.worlds.find((w) => w.owner === 'fed' && !w.station) || Object.assign(g.worlds.find((w) => w.owner === 'fed' && w !== cap && w !== col), { station: 0, stype: null });
  empty.station = 0; empty.sBuild = null; g.raiseStation(empty.id, 'fed', 'harbour'); for (let d = 0; d < 12 && empty.sBuild; d += 0.25) g.tick(0.25);
  if (empty.station !== 1 || empty.stype !== 'harbour') fault(`a new station built as a Harbour: level ${empty.station}, ${empty.stype}`);
  // the Harbour's world pays more; a refit makes it a Shipyard in its days
  const inc = g.incomeOf(empty); empty.stype = 'fortress'; const inc2 = g.incomeOf(empty); empty.stype = 'harbour';
  if (!(Math.abs(inc / inc2 - STYPE.income) < 0.01)) fault(`a Harbour's world pays ${inc}, a Fortress's ${inc2}`);
  const c0 = g.credits.fed; if (!g.refitStation(empty.id, 'shipyard') || g.credits.fed !== c0 - STYPE.refit.cost * empty.station) fault('the refit was not paid for');
  for (let d = 0; d < STYPE.refit.days + 1 && empty.sBuild; d += 0.25) g.tick(0.25);
  if (empty.stype !== 'shipyard' || empty.station !== 1) fault(`after the refit: ${empty.stype}, level ${empty.station}`);
  // a Fortress: its guard and its guns a level up
  const f3 = g.guardWant(col).length, gun3 = g.stationGuns(col).length; col.stype = 'harbour'; const h3 = g.guardWant(col).length, hun3 = g.stationGuns(col).length; col.stype = 'fortress';
  if (!(f3 > h3) || !(gun3 >= hun3)) fault(`a Fortress's guard ${f3} (a Harbour's ${h3}), guns ${gun3} (${hun3})`);
  // mending: a hurt ship in a quiet orbit of a station of ours mends; fastest at a Harbour
  const k = new War({ seed: 21 }); for (const s of k.foes) k.ai[s].t = 1e9;
  const kc = k.capitalOf('fed'), kf = k.fleetsAt('fed', kc.id).find((f) => f.guard == null), s0 = kf.ships[0]; s0.hull = 0.4; k.tick(1);
  const slow = s0.hull - 0.4; kc.stype = 'harbour'; s0.hull = 0.4; k.tick(1); const fast = s0.hull - 0.4;
  if (!(slow > 0.01) || !(fast > slow * 2)) fault(`mending a day: ${slow.toFixed(3)} at a Shipyard, ${fast.toFixed(3)} at a Harbour`);
  // (item 9) a station of ours at level 5 is its type's great work: the slip faster, the bastion's guns twice over, the gate's lanes short
  const z = new War({ seed: 21 }), zc = z.capitalOf('fed'); z.credits.fed = 1e5; z.clear.fed = 5; for (const s of z.foes) z.ai[s].t = 1e9;
  zc.station = 4; z.queueShip(zc.id, 'fed_destroyer'); const d4 = zc.yard[zc.yard.length - 1].left; zc.yard = [];
  zc.station = 5; z.queueShip(zc.id, 'fed_destroyer'); const d5 = zc.yard[zc.yard.length - 1].left; zc.yard = [];
  const g4 = (zc.stype = 'fortress', zc.station = 4, z.stationGuns(zc).length), g5 = (zc.station = 5, z.stationGuns(zc).length);
  const zf = z.fleetsAt('fed', zc.id).find((f) => f.guard == null), nb = z.neighbours(zc.id)[0];
  zc.stype = 'shipyard'; z.move(zf.id, nb); const lslow = zf.lane.days; z.move(zf.id, zc.id); for (let i = 0; i < 80 && zf.at !== zc.id; i++) z.tick(0.1);
  zc.stype = 'harbour'; z.move(zf.id, nb); const lquick = zf.lane ? zf.lane.days : 0;
  if (!(d5 < d4) || !(g5 >= 2 * 3) || !(lquick < lslow * 0.6)) fault(`the great works: a destroyer ${d4} → ${d5} days, the bastion's guns ${g4} → ${g5}, a lane ${lslow.toFixed(2)} → ${lquick.toFixed(2)}`);
  // (item 6) ships launched from a played station's slip: a fleet of ours at its world
  const lf = z.launched(zc.id, ['fed_destroyer', 'fed_cruiser']); if (!lf || !lf.ships.some((s) => s.key === 'fed_cruiser') || lf.guard != null) fault('the slip’s ships did not come to the map');
  say({ check: 'great works', slipDays: [d4, +d5.toFixed(1)], bastionGuns: [g4, g5], laneDays: [+lslow.toFixed(2), +lquick.toFixed(2)] });
  say({ check: 'station types', capital: cap.stype, colony: col.stype, fortressGuard: [f3, h3], harbourPays: +(inc / inc2).toFixed(2), mendADay: [+slow.toFixed(3), +fast.toFixed(3)], refit: empty.stype });
}

// ---------------------------------------------------------------- the fleet cap holds at the yard
{
  const g = new War({ seed: 8 }), cap = g.capitalOf('fed'); g.credits.fed = 1e6; cap.station = 5;
  let n = 0; for (let i = 0; i < 60; i++) { for (const k of ['fed_cruiser', 'fed_frigate', 'fed_corvette']) if (g.queueShip(cap.id, k)) n++; for (const w of g.worlds) while (w.yard.length) g.shipDone(w, w.yard.shift()); }
  if (g.used('fed') > g.cap('fed')) fault(`over the fleet cap: ${g.used('fed')} of ${g.cap('fed')}`);
  say({ check: 'cap', built: n, used: g.used('fed'), cap: g.cap('fed'), cruiserPoints: CAP.cls.cruiser });
}

// ---------------------------------------------------------------- speed
{
  const g = new War({ seed: 12 }), t0 = performance.now(); let q = 0;
  for (; q < 4 * 300 && !g.over; q++) { g.step(0.25); while (g.waiting()) g.resolveBattle(g.waiting().id); if (q % 2 === 0) botThink(g, 'fed'); }
  const ms = performance.now() - t0, per = ms / Math.max(1, g.day);
  if (per > 4) fault(`a day takes ${per.toFixed(2)} ms to run (with its battles resolved)`);
  say({ check: 'speed', days: Math.round(g.day), msADay: +per.toFixed(3) });
}

if (bad.length) { console.log('FAULTS'); for (const b of bad) console.log(' - ' + b); process.exit(1); }
console.log('no faults found');
