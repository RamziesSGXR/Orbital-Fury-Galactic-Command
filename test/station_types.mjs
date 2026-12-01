// Every station is built for a job (docs/vision/station.md section 9, item 2; decided by the direction, the hub, 1 December
// 2026):     node test/station_types.mjs
//   - a Shipyard, a Fortress or a Harbour: another type's own parts cost more, the neutral ones the same
//   - built, a part keeps what was paid for it: cancelled it is all given back, taken down a share of it
//   - a Harbour's crates pay more
//   - a refit to another type: paid by the level, done in its days, refused while one is under way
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
say({ check: 'station types', prices, harbourCrate: of('harbour').crateFee(), refit: C.refit });
console.log(faults.length ? `${faults.length} fault(s)` : 'no faults found');
process.exit(faults.length ? 1 : 0);
