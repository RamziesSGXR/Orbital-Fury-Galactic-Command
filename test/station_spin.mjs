// (GC 0.99.7, the realism checklist 6: only what spins has gravity) The station's ring, drum and disc turn for gravity: only hab and
// cargo modules and blisters may ride their rims (guns, docks, arrays and emitters go on the still spine); a part on a turning part's
// spine port is on its axis and does not ride it; the Docking Ring stays still and takes docks on its rim; the fleet battle's stand-in
// stations put nothing on a turning rim that may not ride it.     node test/station_spin.mjs
import { Station } from '../js/orbit/sim.js';
import { C } from '../js/orbit/config.js';
import { standIn } from '../js/space/station.js';
const faults = []; const fault = (m) => { faults.push(m); console.log('FAULT ' + m); };
const st = new Station(7, 'sandbox');
const add = (type, host, port) => {
  const h = st.parts.get(host); if (!h || h.used.has(port) || !st.def(h).ports[port]) return 0;
  const pl = st.placement(type, h, port, 0), p = st._make(type, h.id, port, 0, pl.pos, pl.quat); h.used.add(port); h.kids.push(p.id); p.state = 'active'; p.prog = 1; return p.id;
};
const c1 = add('core', 1, 1), lc = add('longcore', c1, 1), rg = add('ring', lc, 1), hb = add('hab', rg, 2), c3 = add('core', rg, 1), br = add('bigring', c3, 1);
const R = st.parts.get(rg), why = (t, h, p) => st.joinWhy(t, st.parts.get(h), p);
if (!C.joins.turn.includes('ring') || C.joins.turn.includes('bigring')) fault('the ring should turn and the docking ring stay still');
if (!/turns for gravity/.test(why('turret', rg, 3))) fault(`a turret on the ring's rim is allowed: "${why('turret', rg, 3)}"`);
if (!/turns for gravity/.test(why('dockport', rg, 4))) fault(`a dock on the ring's rim is allowed: "${why('dockport', rg, 4)}"`);
if (/turns for gravity/.test(why('hab', rg, 5))) fault('a hab module on the ring\'s rim is refused');
if (!st.turning(st.parts.get(hb), 1) || !/turns for gravity/.test(why('turret', hb, 1))) fault('a turret on a hab riding the ring is allowed');
if (st.turning(R, 1)) fault('a part on the ring\'s spine port is said to ride it');
if (/turns for gravity/.test(why('dockport', br, 3))) fault('a dock on the (still) docking ring\'s rim is refused');
const out = { check: 'turning rims', ring: why('turret', rg, 3).slice(0, 60), hab: why('hab', rg, 5) || 'allowed', dockOnDockingRing: why('dockport', br, 3) || 'allowed' };
console.log(JSON.stringify(out));
for (const lv of [1, 3, 5]) {
  const parts = await standIn(lv, 7); let bad = 0;     // by where they stand: in a turning part's plane, off its axis, within its rim
  for (const p of parts) { const near = parts.find((q) => q !== p && C.joins.turn.includes(q.type) && Math.hypot(p.pos[0] - q.pos[0], p.pos[2] - q.pos[2]) > 1 && Math.abs(p.pos[1] - q.pos[1]) < 1.5 && Math.hypot(p.pos[0] - q.pos[0], p.pos[2] - q.pos[2]) < (C.parts[q.type].r || 5) + 3); if (near && !C.joins.rim.includes(p.type) && !C.joins.round.includes(p.type)) bad++; }
  console.log(JSON.stringify({ check: 'stand-in', level: lv, parts: parts.length, onTurningRims: bad }));
  if (bad) fault(`the level ${lv} stand-in has ${bad} part(s) on a turning rim that may not ride it`);
}
// (the station's guide, section 9 item 3: zero g is the rule) rooms that need gravity go only in a part that turns or rides one
{
  const g = new Station(8, 'sandbox'), mk = (type, host, port) => { const r = g.build(type, host, port, 0); if (!r.ok) fault(`${type} could not be built: ${r.why}`); const p = g.parts.get(r.id); if (p) { p.state = 'active'; p.prog = 1; } return r.id; };
  const a1 = mk('core', 1, 1), still = mk('hab', a1, 2), l2 = mk('longcore', a1, 1), ring = mk('ring', l2, 1), riding = mk('hab', ring, 2);
  const S = g.parts.get(still), R = g.parts.get(ring), H = g.parts.get(riding);
  if (g.spins(S) || !g.spins(R) || !g.spins(H)) fault(`what spins: a hab on the spine ${g.spins(S)}, a ring ${g.spins(R)}, a hab on its rim ${g.spins(H)}`);
  if (S.rooms.some((r) => C.rooms[r].spin) || !S.rooms.includes('bunks')) fault(`a hab on the still spine has rooms that need gravity: ${S.rooms.join(' ')}`);
  if (!H.rooms.includes('quarters')) fault(`a hab riding the ring has no quarters: ${H.rooms.join(' ')}`);
  const no = g.canRoom(still, 0, 'mess'), yes = g.canRoom(riding, 0, 'mess'), ok2 = g.canRoom(still, 0, 'workshop');
  if (no.ok || !/gravity/.test(no.why) || !yes.ok || !ok2.ok) fault(`rooms: a mess on the spine ${no.ok} (${no.why}), on the rim ${yes.ok}, a workshop on the spine ${ok2.ok}`);
  console.log(JSON.stringify({ check: 'zero g', stillHab: S.rooms.join(' '), ridingHab: H.rooms.join(' '), messOnSpine: no.why }));
}
// (the station's guide, section 9 item 4) power, air and heat through the joins
{
  const g = new Station(9, 'sandbox'), mk = (type, host, port) => { const r = g.build(type, host, port, 0); if (!r.ok) { fault(`${type} on ${host}:${port}: ${r.why}`); return 0; } const p = g.parts.get(r.id); p.state = 'active'; p.prog = 1; return r.id; };
  const c1 = mk('core', 1, 1), tr = mk('truss', c1, 2), habT = mk('hab', tr, 1), habC = mk('hab', c1, 3); g._refresh();
  const P = (id) => g.parts.get(id);
  if (P(habC).dark || P(habT).dark !== 'air') fault(`air: a hab on a core ${P(habC).dark}, a hab on a truss ${P(habT).dark}`);
  const c2 = mk('core', c1, 1), hab2 = mk('hab', c2, 2); g._refresh(); if (P(hab2).dark) fault(`a hab beyond a second core: ${P(hab2).dark}`);
  P(c2).fault = true; g._refresh(); const cut = P(hab2).dark;
  if (cut !== 'power') fault(`a fault in the core between cuts what lies beyond: ${cut}`);
  if (g.works(P(hab2))) fault('a part cut off still works');
  P(c2).fault = false; const re = mk('reactor', c2, 3); g._refresh(); const hot = g.hot.has(re), s0 = g.supply;
  const rad = mk('radiator', re, 1) || mk('radiator', c2, 4); g._refresh(); const cool = !g.hot.has(re);
  if (!hot || !cool || !(g.supply > s0)) fault(`heat: hot without a radiator ${hot}, cool with one ${cool}, supply ${s0} → ${g.supply}`);
  console.log(JSON.stringify({ check: 'the joins', habOnTruss: P(habT).dark, beyondAFault: cut, reactorHot: hot, withRadiator: cool }));
}
console.log(faults.length ? `${faults.length} fault(s)` : 'no faults found');
process.exit(faults.length ? 1 : 0);
