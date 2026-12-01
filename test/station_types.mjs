// Every station is built for a job (docs/vision/station.md section 9, item 2; decided by the direction, the hub, 1 December
// 2026):     node test/station_types.mjs
//   - a Shipyard, a Fortress or a Harbour: another type's own parts cost more, the neutral ones the same
//   - built, a part keeps what was paid for it: cancelled it is all given back, taken down a share of it
//   - a Harbour's crates pay more
//   - a refit to another type: paid by the level, done in its days, refused while one is under way
//   - the great work (section 9, item 9): its type's, at CITADEL; done, the station is level 5
//   - the yard (item 6): the guard built a ship a day; a Shipyard's slip; the station's own ships in its raids
import { Station } from '../js/orbit/sim.js';
import { C } from '../js/orbit/config.js';
const faults = []; const fault = (m) => { faults.push(m); console.log('FAULT ' + m); };
const say = (o) => console.log(JSON.stringify(o));

const of = (type) => { const st = new Station(77, 'run'); st.type = type; st.credits = 1e5; return st; };
const prices = {};
for (const t of Object.keys(C.types)) { const st = of(t); prices[t] = { gun: st.priceOf('gunmount'), dock: st.priceOf('dockport'), drydock: st.priceOf('drydock'), hab: st.priceOf('hab') }; }
if (prices.fortress.gun !== C.parts.gunmount.cost || prices.harbour.gun !== Math.round(C.parts.gunmount.cost * C.typeOff)) fault(`a gun: ${JSON.stringify(prices)}`);
if (prices.harbour.dock !== C.parts.dockport.cost || prices.fortress.dock <= prices.harbour.dock) fault('a dock is not a Harbour\'s own');
if (prices.shipyard.drydock !== C.parts.drydock.cost || prices.harbour.drydock !== C.parts.drydock.cost || prices.fortress.drydock <= C.parts.drydock.cost) fault('the drydock is not the Shipyard\'s and the Harbour\'s');
if (new Set(Object.values(prices).map((p) => p.hab)).size !== 1) fault('a Hab Module costs differently by type');
// what a part cost is what comes back
{
  const st = of('harbour'), c0 = st.credits, r = st.build('gunmount', 1, 0, 0), paid = c0 - st.credits;
  if (!r.ok || paid !== prices.harbour.gun || st.parts.get(r.id).paid !== paid) fault(`a gun built at a Harbour: ${JSON.stringify(r)}, paid ${paid}`);
  st.demolish(r.id); if (st.credits !== c0) fault(`cancelled while building, ${c0 - st.credits} was not given back`);
}
// a Harbour's crates
{ const h = of('harbour'), f = of('fortress'); if (!(Math.abs(h.crateFee() / f.crateFee() - C.types.harbour.trade) < 0.05)) fault(`a Harbour's crate ${h.crateFee()}, a Fortress's ${f.crateFee()}`); }
// a refit
{
  const st = of('harbour'), c0 = st.credits, q = st.startRefit('fortress');
  if (!q.ok || c0 - st.credits !== C.refit.cost * (st.tier + 1) || st.canRefit('shipyard').ok) fault(`the refit: ${JSON.stringify(q)}`);
  for (let t = 0; t < C.refit.days * C.time.daySec + 2; t += 0.5) st.step(0.5);
  if (st.type !== 'fortress' || st.refit || !st.events.some((e) => e.type === 'refit') && st.typeOf() !== 'fortress') fault(`after the refit: ${st.type}`);
  const back = Station.load(JSON.parse(JSON.stringify(st.save()))); if (back.typeOf() !== 'fortress') fault('the type is not in the save');
}
// the great work: only at CITADEL; paid, done in its days; level 5, the game won, play carrying on
const great = {};
for (const t of Object.keys(C.types)) {
  const st = of(t); if (st.canGreat().ok) fault(`a ${t} at OUTPOST can begin its great work`);
  st.tier = C.tiers.length - 1; const c0 = st.credits, q = st.startGreat();
  if (!q.ok || c0 - st.credits !== C.great[t].cost || st.level() !== 4) fault(`the ${t}'s great work begun: ${JSON.stringify(q)}`);
  for (let s = 0; s < C.great[t].days * C.time.daySec * 2.2 && !st.great; s += 1) st.step(1);
  if (st.great !== t || st.level() !== 5 || !st.events.some((e) => e.type === 'great') && st.great !== t) fault(`the ${t}'s great work: ${st.great}, level ${st.level()}`);
  great[t] = st.great ? Math.round(st.t / C.time.daySec) : null;
}
// (item 6) the yard: the guard built a ship a day; the slip a Shipyard's, a ship laid down at a time; the station's own ships fight
// its raids, and what a raid costs comes off them; in the save
const yard = {};
{
  const st = of('shipyard'); st.tier = 2;
  for (let s = 0; s < 2.5 * C.time.daySec; s += 1) st.step(1);
  yard.guard = st.guard.length; if (st.guard.length < 2) fault(`the guard after two and a half days: ${st.guard.join(' ')}`);
  if (of('harbour').canLay('destroyer').ok) fault('a Harbour has a slip');
  st.crewN = () => 30; const q = st.layDown('destroyer'); if (!q.ok || st.canLay('destroyer').ok) fault(`laying down a destroyer: ${JSON.stringify(q)}`);
  for (let s = 0; s < 14 * C.time.daySec && st.slip; s += 1) st.step(1);
  yard.fleet = st.fleet.join(' '); if (!st.fleet.includes('fed_destroyer')) fault('the destroyer was not launched');
  st.callRaid(); st.raid.state = 'wait'; const keys = st.raidSides().a.ships.map((x) => x.key);
  if (!keys.includes('fed_destroyer') || keys.filter((k) => k === 'fed_corvette').length < 1) fault(`a raid's side of ours: ${keys.join(' ')}`);
  const g0 = st.guard.length; st.raidFought({ winner: 'a', a: { lost: ['fed_corvette', 'fed_destroyer'] }, station: { parts: [], lost: [] } });
  if (st.guard.length !== g0 - 1 || st.fleet.length) fault(`after a raid's losses: guard ${st.guard.length} (was ${g0}), fleet ${st.fleet.join(' ')}`);
  const b = Station.load(JSON.parse(JSON.stringify(st.save()))); if (b.guard.length !== st.guard.length) fault('the guard is not in the save');
}
// (item 5) the three watches: three to a place, one on watch at a time; new hands after the start come by the next ship
const watch = {};
{
  const st = new Station(4242, 'run'); for (const [t, h, p] of [['core', 1, 1], ['dockport', 1, 2], ['cargo', 1, 4], ['hab', 1, 3], ['solar', 1, 5]]) st.build(t, h, p, 0);
  for (let i = 0; i < 30 * 60 * 4; i++) { st.step(1 / 30); st.events.length = 0; }
  const crew = st.agents.filter((a) => a.role !== 'resident'), by = [0, 0, 0]; for (const a of crew) by[a.watch]++;
  watch.places = st.crewN(); watch.aboard = st.aboard(); watch.byWatch = by.join('/');
  if (st.aboard() !== st.crewN() * C.watches || Math.max(...by) - Math.min(...by) > Object.keys(st.staff).length) fault(`the watches: ${st.aboard()} aboard for ${st.crewN()} places, ${by.join('/')}`);
  const offNow = crew.filter((a) => a.watch !== st.watchNow() && !a.path.length && a.task && ['off', 'asleep'].includes(a.task)).length; watch.offNow = offNow;
  // a new place after the start: its hands come by the next ship to dock
  const n0 = st.aboard(); st.build('cargo', 1, 0, 0); for (const p of st.parts.values()) if (p.state === 'building') { p.state = 'active'; p.prog = 1; } st._refresh(); st._staff();
  const due = Object.values(st.newHands).reduce((a, b) => a + b, 0), right = st.aboard() === n0;
  st.newHandsAboard([...st.parts.values()].find((p) => p.type === 'dockport')); watch.newHands = due;
  if (!(due > 0) || !right || st.aboard() !== n0 + due) fault(`new hands: ${due} due, aboard at once ${!right}, after a ship ${st.aboard() - n0}`);
}
say({ check: 'station types', watch, yard, prices, harbourCrate: of('harbour').crateFee(), refit: C.refit, greatDays: great });
console.log(faults.length ? `${faults.length} fault(s)` : 'no faults found');
process.exit(faults.length ? 1 : 0);
