// The station's raids are fleet battles (docs/vision/station.md section 9, item 7; decided by the direction, the hub,
// 1 December 2026):     node test/station_raid.mjs
//   - a raid warns, then waits on arrival: nothing is settled until the commander fights it or resolves it (a save keeps it)
//   - what the station puts in: its guard of small ships, its gun platforms, its own defences weighed as ships
//   - RESOLVE: lost, the raiders hit parts (faults: repair tasks); won, nothing
//   - FIGHT IT: the fleet battle's result comes back as faults on the parts it shot away or left at under half
//   - the war map's fought battles: the parts it marked are faults when the station is next opened
//   - how hard: a stand-in station of each level drives off the first raids, resolved, and the raids grow
import { Station } from '../js/orbit/sim.js';
import { C } from '../js/orbit/config.js';
import { standIn, stationGuard, stationPlatforms } from '../js/space/station.js';
const faults = []; const fault = (m) => { faults.push(m); console.log('FAULT ' + m); };
const say = (o) => console.log(JSON.stringify(o));

// a station of a level, built as the fleet battle's stand-in
async function built(level, foe = 'talon') {
  const st = new Station(7, 'run'), parts = await standIn(level, 7);
  st.parts = new Map(parts.map((p) => [p.id, { ...p, state: 'active', fault: false, fixer: 0, rooms: [], kids: [], used: new Set(), marks: [] }]));
  st.tier = level - 1; st.foe = { id: foe, name: foe === 'talon' ? 'The Talon' : 'The Foundry', color: 0xff5a3a }; st._refresh();
  st.guard = stationGuard(level);     // (its guard, as a station that has been running has built it: the yard, item 6)
  return st;
}

// the raid warns, then waits
{
  const st = await built(3); st.events.length = 0; st.callRaid();
  const r = st.raid;
  if (!r || r.state !== 'warn' || r.faction !== 'talon' || r.level !== 3 || !r.ships.length || !r.ships.every((k) => k.startsWith('talon_'))) fault(`the raid as it starts: ${JSON.stringify(r)}`);
  for (let t = 0; t < C.raid.warnSec + 60; t += 0.5) st._raids(0.5);
  if (!st.raid || st.raid.state !== 'wait') fault(`the raid did not wait on arrival: ${st.raid && st.raid.state}`);
  if (!st.events.some((e) => e.type === 'raid' && e.state === 'arrived')) fault('no word that the raid has arrived');
  const back = Station.load(JSON.parse(JSON.stringify(st.save())));
  if (!back.raid || back.raid.state !== 'wait' || back.raid.ships.length !== st.raid.ships.length) fault('a save does not keep the raid waiting');
  const X = st.raidSides(), keys = X.a.ships.map((s) => s.key);
  const guard = stationGuard(3), plat = stationPlatforms(3).length;
  if (!guard.every((k) => keys.includes(k)) || keys.filter((k) => k === 'fed_platform').length !== plat || keys.length <= guard.length + plat) fault(`the station's side: ${keys.join(' ')}`);
  const odds = st.raidOdds(9);
  if (!(odds >= 0 && odds <= 1)) fault(`the odds: ${odds}`);
  const res = st.resolveRaid();
  if (st.raid || !res || !st.events.some((e) => e.type === 'raid' && e.state === 'over')) fault('resolved, the raid is still there');
  say({ check: 'raid waits', raiders: r.ships.join(' '), ours: keys.length, odds, resolved: res });
}

// RESOLVE, lost: the raiders hit parts, as faults; won: nothing
{
  const st = await built(2); st.tier = 1; st.stats.raidsWon = 99; st.callRaid(); st.raid.state = 'wait';
  st.raid.ships = Array(12).fill('talon_cruiser');     // (a raid nobody holds)
  const f0 = st.stats.faults, res = st.resolveRaid(), dark = [...st.parts.values()].filter((p) => p.fault).length;
  if (!res || res.won || !(dark > 0) || st.stats.faults - f0 !== dark || st.stats.raidsLost !== 1) fault(`a raid lost, resolved: ${JSON.stringify(res)}, ${dark} dark`);
  const s2 = await built(4); s2.callRaid(); s2.raid.state = 'wait'; s2.raid.ships = ['talon_corvette'];
  const r2 = s2.resolveRaid(); if (!r2 || !r2.won || [...s2.parts.values()].some((p) => p.fault)) fault(`a raid driven off, resolved: ${JSON.stringify(r2)}`);
  say({ check: 'resolved', lostHits: dark, won: r2 && r2.won });
}

// FIGHT IT: the fleet battle's result
{
  const st = await built(3); st.callRaid(); st.raid.state = 'wait';
  const guns = [...st.parts.values()].filter((p) => p.type === 'gunmount' || p.type === 'turret'), [g1, g2, g3] = guns;
  const result = { winner: 'a', station: { side: 'a', hull: 0.7, parts: [{ id: g1.id, hp: 0.2 }, { id: g2.id, hp: 0.9 }, { id: g3.id, hp: 0 }], lost: [g3.id], destroyed: false } };
  const res = st.raidFought(result);
  if (!res || !res.won || !g1.fault || g2.fault || !g3.fault || st.raid) fault(`fought and won, hit: ${JSON.stringify(res)} ${g1.fault} ${g2.fault} ${g3.fault}`);
  const s2 = await built(3); s2.callRaid(); s2.raid.state = 'wait';
  const r2 = s2.raidFought({ winner: 'b', station: { side: 'a', hull: 0, parts: [], lost: [], destroyed: true } }), dark = [...s2.parts.values()].filter((p) => p.fault).length;
  if (!r2 || r2.won || dark < C.raid.maxHits) fault(`the station shot to pieces: ${JSON.stringify(r2)}, ${dark} dark`);
  say({ check: 'fought', won: res && res.won, hit: res && res.hits, destroyedDark: dark });
}

// (item 5) the crew in the way: a raid that gets through wounds one for each part hit; shot to pieces, some killed and named;
// the wounded mend, faster in a Medbay with a medic on duty
{
  const st = await built(3); for (let i = 0; i < 200; i++) st.step(0.25);     // (its crew aboard)
  const crew0 = st.agents.filter((a) => a.role !== 'resident').length;
  st.callRaid(); st.raid.state = 'wait'; st.raidFought({ winner: 'b', station: { side: 'a', hull: 0, parts: [], lost: [], destroyed: true } });
  const hurt = st.wounded(), dead = (st.fallen || []).length;
  if (!(hurt >= 1) || dead !== Math.min(C.wounds.killed, crew0) || !st.fallen.every((f) => f.name && f.how)) fault(`casualties: ${hurt} wounded, ${dead} dead of ${crew0}`);
  for (let t = 0; t < C.wounds.days * C.time.daySec + 5; t += 0.5) st.step(0.5);
  if (st.wounded()) fault(`the wounded did not mend in ${C.wounds.days} days: ${st.wounded()} still hurt`);
  say({ check: 'casualties', crew: crew0, wounded: hurt, dead, fallen: st.fallen.map((f) => f.name).join(', ') });
}
// the war map's fought battle over a station: its marks are faults when it is opened
{
  const st = await built(3), ps = [...st.parts.values()].filter((p) => p.type === 'gunmount'), save = JSON.parse(JSON.stringify(st.save()));
  for (const [id, p] of save.parts.__m) { if (id === ps[0].id) p.hp = 0.3; if (ps[1] && id === ps[1].id) { p.hp = 0; p.lost = true; } }
  const back = Station.load(save), n = back.takeDamage(), p0 = back.parts.get(ps[0].id);
  if (n !== Math.min(2, ps.length) || !p0.fault || p0.hp != null) fault(`the map's damage: ${n} parts dark`);
  say({ check: 'the map\'s damage', dark: n });
}

// how hard: the first raids are driven off by a stand-in of each level, resolved; they grow as they are driven off
{
  const out = {};
  for (const foe of ['foundry', 'talon']) for (let L = 2; L <= 5; L++) {
    const st = await built(L, foe), odds = [];
    for (const won of [0, 99]) { st.stats.raidsWon = won; let w = 0; for (let i = 0; i < 4; i++) { st.raid = null; st.callRaid(); w += st.raidOdds(7); } odds.push(+(w / 4).toFixed(2)); }
    out[`${foe} ${L}`] = odds.join(' → ');
    if (odds[0] < 0.75) fault(`a level ${L} stand-in against the ${foe}'s first raids: ${odds[0]}`);
    if (odds[1] > odds[0]) fault(`the ${foe}'s raids did not grow at level ${L}`);
  }
  say({ check: 'how hard', odds: out, k: [C.raid.k, C.raid.kMax] });
}

console.log(faults.length ? `${faults.length} fault(s)` : 'no faults found');
process.exit(faults.length ? 1 : 0);
