// (Ramzies, 0.99.12: "enemies and allies don't seem to path around buildings, they just walk through them and walls and objects
// sometimes") Nobody walks through what stands on the ground, run with no screen: `node test/paths.mjs [quick]`
// 1. Whole missions with the bot, each enemy and each operation: after every step, every unit (the team, the troops, civilians,
//    each enemy; not a flier, a leaper in its jump or a boss, which go over things) is checked against what is solid (sim/
//    solids.js: buildings, rocks, posts, walls, ruins, pillars). A unit inside something solid and not getting out of it (no
//    shallower over half a second), or going deeper into it, fails the check. (A unit is inside for a moment coming out of the
//    spawner it was made in (its first 2 s), or when a thing is put up round it: it walks out. One posted to a place may stand in it.)
// 2. The team ordered to the far side of an enemy building goes round it: never inside, and there in good time.
const { Mission } = await import('../js/ground/sim/mission.js');
const { makeBot, botStep } = await import('../js/ground/sim/bot.js');
const { hbFilling, tapDemoCharge } = await import('../js/ground/sim/ops.js');
const { newKit, newWallet } = await import('../js/ground/data/kit.js');
const { solids, segD2 } = await import('../js/ground/sim/solids.js');
const quick = process.argv[2] === 'quick', bad = [], say = (...a) => console.log(...a);
const CELL = 16, key = (cx, cy) => cx * 4096 + cy;
// how far u is inside the hard solid it is deepest in (0: none), and that solid
function inside(m, u, heavy, own = null) {
  const G = solids(m), l = G.get(key((u.x / CELL) | 0, (u.y / CELL) | 0)); if (!l) return [0, null];
  let worst = 0, by = null;
  for (const o of l) {
    if (o.soft && heavy) continue;
    if (o.soft) continue;     // (a tree, a small boulder: walked round as it can, a heavy over it)
    if (u.inside && (o.ref === u.inside)) continue;     // in its own building, as it should be
    if (u.post && o.ref === u.post) continue;
    if (own && o.ref === own) continue;
    const deep = o.seg ? o.w / 2 - Math.sqrt(segD2(o, u.x, u.y)) : o.r - Math.hypot(u.x - o.x, u.y - o.y);
    if (deep > worst) { worst = deep; by = o; }
  }
  return [worst, by];
}
const TOL = 0.35, HOLD = 0.5, FRESH = 2;     // (FRESH: a unit's first seconds, coming out of the spawner or burrow it was made in)
function watch(m, tag, track) {
  const units = [];
  for (const a of m.alive) if (!a.dead && !a.mounted && !a.inside) units.push([a, a.type === 'H' ? 'vg' : 'trooper', false, a.post || (a.type === 'S' && a.sq >= 0 && m.infantry.squads[a.sq] && m.infantry.squads[a.sq].order.post) || null]);
  for (const c of m.civs) if (!c.dead && !c.safe) units.push([c, 'civilian', false]);
  for (const e of m.enemies) if (!e.dead && !e.fly && !e.air && !e.boss && !e.lp) units.push([e, 'enemy ' + e.kind, e.kind === 'H']);
  for (const [u, what, heavy, own] of units) {
    const [deep, by] = inside(m, u, heavy, own), T = track.get(u) || { since: -1, last: 0, best: Infinity, born: m.t };
    if (deep > TOL && m.t - T.born > FRESH) {
      if (T.since < 0 || deep < T.best - 0.05) { T.since = m.t; T.best = deep; }     // (getting out: the clock starts again)
      const deeper = deep > T.last + 0.05 && T.last > TOL;
      if ((m.t - T.since > HOLD || deeper) && !T.told) {
        T.told = true;
        bad.push(`${tag}: ${what} ${u.id} ${deeper ? 'went deeper into' : 'stayed inside'} ${by && by.ref ? (by.ref.what || by.ref.type || by.ref.kind || (by.ref.spawners ? 'base ' + (by.ref.id ?? '') + (by.ref.destroyed ? ' (destroyed)' : '') : 'a solid {' + Object.keys(by.ref).slice(0, 14).join(',') + '}')) : 'a solid'} r ${by ? by.r.toFixed(1) : '?'} (${deep.toFixed(2)} m in, ${(m.t - T.since).toFixed(1)} s) at t ${m.t.toFixed(1)}`);
      }
    } else { T.since = -1; T.told = false; T.best = Infinity; }
    T.last = deep; track.set(u, T);
  }
}
// 1. whole missions
const runs = quick ? [['bots', 'nuke'], ['bugs', 'fortress'], ['lizards', 'evac']]
  : ['bugs', 'bots', 'lizards'].flatMap((f) => ['fortress', 'nuke', 'evac', 'vip'].map((o) => [f, o]));
for (const [faction, obj] of runs) {
  const m = new Mission({ seed: 500 + faction.length * 7 + obj.length, faction, biome: 'grass', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 4, objectives: [obj], kit: newKit(), wallet: newWallet() });
  const bot = makeBot(), track = new Map(), n0 = bad.length; let i = 0;
  for (; i < 30 * 1500 && !m.over; i++) { botStep(m, bot); if (hbFilling(m) && i % 8 === 0) tapDemoCharge(m, -1); m.step(1 / 30); m.events.length = 0; if (i % 2 === 0) watch(m, `${faction}/${obj}`, track); }
  say(`${faction}/${obj}: ${m.outcome || 'running'} at ${Math.round(m.t)} s, ${bad.length - n0} inside`);
}
// 2. across an enemy building
{
  const m = new Mission({ seed: 77, faction: 'bots', biome: 'grass', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 3, objectives: ['nuke'], kit: newKit(), wallet: newWallet() });
  for (let i = 0; i < 30 * (m.dropAt + 3); i++) { m.step(1 / 30); m.events.length = 0; }
  const G = solids(m); let big = null;
  for (const l of G.values()) for (const o of l) if (!o.soft && o.r >= 5 && (!big || o.r > big.r)) big = o;
  if (!big) say('(no big building on this map to walk round)');
  else {
    for (const e of m.enemies) { e.dead = true; e.hp = 0; }     // (an empty field: only the walk)
    const dir = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([dx, dy]) => m.terrain.isLand(big.x + dx * (big.r + 10), big.y + dy * (big.r + 10)) && m.terrain.isLand(big.x - dx * (big.r + 10), big.y - dy * (big.r + 10)));
    if (!dir) say('(the building has no open ground both sides)');
    else {
      const [dx, dy] = dir, from = { x: big.x - dx * (big.r + 8), y: big.y - dy * (big.r + 8) }, to = { x: big.x + dx * (big.r + 8), y: big.y + dy * (big.r + 8) };
      for (const a of m.vgAlive) { a.x = from.x + (Math.random() - 0.5) * 3; a.y = from.y + (Math.random() - 0.5) * 3; a.nv = null; a.nvc = null; }
      m.squad.ax = from.x; m.squad.ay = from.y; const r = m.teamOrder('go', to.x, to.y); if (!r || !r.ok) bad.push('the go-here order was refused: ' + (r && r.reason));
      const track = new Map(), n0 = bad.length; let t0 = m.t, there = -1;
      let thru = 0;     // (the team's anchor, where it leads them: it goes round, never through; the members spread round it as their jobs say)
      for (let i = 0; i < 30 * 90 && there < 0; i++) { m.step(1 / 30); m.events.length = 0; watch(m, 'across a building', track); const sq = m.squad; if (Math.hypot(sq.ax - big.x, sq.ay - big.y) < big.r - 0.5) thru++; if (Math.hypot(sq.ax - to.x, sq.ay - to.y) < 10) there = m.t - t0; }
      say(`across a building r ${big.r.toFixed(1)} m: the team there in ${there < 0 ? 'never' : there.toFixed(1) + ' s'}, its lead through the building ${thru} ticks, ${bad.length - n0} inside`);
      if (thru) bad.push('the team was led through the building');
      if (there < 0) bad.push('the team ordered across a building never got there');
    }
  }
}
if (bad.length) { console.log('PATHS: FAIL (' + bad.length + ')\n  ' + bad.slice(0, 25).join('\n  ')); process.exit(1); }
console.log('PATHS: OK');
