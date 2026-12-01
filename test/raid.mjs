// (the ground fight's guide, item 7) The Talon raid's take, run with no screen: `node test/raid.mjs`
// As a raiding party pulls back it takes what it came for within reach: a supply crate of ours on the ground first, else a
// civilian (carried off: counted lost as one killed, nothing left where they stood); nothing in reach, nothing taken.
// (Who a party goes for and the pull-back: test/raid.py.)
const { Mission } = await import('../js/ground/sim/mission.js');
const { newKit, newWallet } = await import('../js/ground/data/kit.js');
const { CONFIG: C } = await import('../js/ground/config.js');
const { raidTake } = await import('../js/ground/sim/enemies.js');
const bad = [], say = (...a) => console.log(...a), R = C.enemies.tactics.raid;
const m = new Mission({ seed: 91, faction: 'lizards', biome: 'grass', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 4, objectives: ['evac'], kit: newKit(), wallet: newWallet() });
for (let i = 0; i < 30 * (m.dropAt + 3); i++) { m.step(1 / 30); m.events.length = 0; }
const g = m.groups.find((q) => q.members.some((e) => !e.dead)); const x = g.cx, y = g.cy;
// nothing near: nothing taken
const civ = (dx) => { const c = { civ: true, id: m.nextId++, x: x + dx, y, hp: 10, maxHp: 10, dead: false, safe: false, hurtAt: -9 }; m.civs.push(c); return c; };
const far = civ(R.takeR + 15); say('nothing in reach:', raidTake(m, g)); if (far.dead) bad.push('took a civilian out of reach');
// a crate and a civilian in reach: the crate first
const crate = { id: m.nextId++, what: 'mg', x: x + 6, y, landed: true, used: false }; m.crates.push(crate);
const near = civ(4); const lost0 = m.stats.civLost || 0, o = m.objectives.find((q) => q.type === 'evac'), ol0 = o ? o.lost : 0;
const w1 = raidTake(m, g); say('first take:', w1, '| crate gone:', !m.crates.includes(crate), '| civilian still there:', !near.dead);
if (w1 !== 'crate' || m.crates.includes(crate) || near.dead) bad.push('the crate was not taken first');
// then the civilian
m.events.length = 0; const w2 = raidTake(m, g), ev = m.events.find((e) => e.type === 'raid_take');
say('second take:', w2, '| carried off:', near.taken, '| lost', (m.stats.civLost || 0) - lost0, '| evac lost', o ? o.lost - ol0 : 'no evac', '| event', !!ev);
if (w2 !== 'civ' || !near.dead || !near.taken) bad.push('the civilian was not carried off');
if ((m.stats.civLost || 0) - lost0 !== 1) bad.push('a civilian carried off is not counted lost');
if (o && o.lost - ol0 !== 1) bad.push('the evacuation does not count the one carried off');
if (!ev) bad.push('no raid_take event');
if (m.stats.raidTaken !== 2) bad.push('raidTaken is not 2');
if (bad.length) { console.log('RAID TAKE: FAIL\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('RAID TAKE: OK');
