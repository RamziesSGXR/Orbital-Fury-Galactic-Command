// (the ground fight's guide, item 7) The Foundry building forward, run with no screen: `node test/forward.mjs`
// A hunting party puts up a gun post with two walls before it (solid, not shot at); once two posts stand, a party puts up an
// assembler instead, which turns out a pair of lights at a time, hunting, no more than its limit alive; destroyed, it stops.
// (How they look and fire: test/forward.py.)
const { Mission } = await import('../js/ground/sim/mission.js');
const { newKit, newWallet } = await import('../js/ground/data/kit.js');
const { CONFIG: C } = await import('../js/ground/config.js');
const { alertGroup } = await import('../js/ground/sim/enemies.js');
const { hurtFwd, fwdNear } = await import('../js/ground/sim/forward.js');
const { solids, solidAt } = await import('../js/ground/sim/solids.js');
const bad = [], say = (...a) => console.log(...a), K = C.forward;
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);     // (placed the same every run)
const m = new Mission({ seed: 77, faction: 'bots', biome: 'grass', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 4, objectives: ['nuke'], kit: newKit(), wallet: newWallet() });
const step = (sec) => { for (let i = 0; i < 30 * sec; i++) { m.step(1 / 30); m.events.length = 0; } };
step(m.dropAt + 4);
const sq = m.squad, land = (x, y) => m.terrain.isLand(x, y) && !m.terrain.blocked(x, y);
// a party set hunting from about 150 m off, kept out of the fight (the team held where it is, the party standing still)
const party = (ang, size) => {
  const g = m.groups.filter((q) => q.members.filter((e) => !e.dead).length >= size && !q.usedForTest)[0]; if (!g) return null;
  for (let a = ang; a < ang + 6.28; a += 0.4) { const x = sq.ax + Math.cos(a) * 150, y = sq.ay + Math.sin(a) * 150; if (!land(x, y)) continue;
    g.usedForTest = true; g.cx = x; g.cy = y; for (const e of g.members) { e.x = x + rnd() * 4; e.y = y + rnd() * 4; } alertGroup(m, g); g.target = m.vgAlive[0]; g.buildAt = 0; g.engaged = false; return g; }
  return null;
};
for (const a of m.vgAlive) a.hp = a.maxHp * 100;
// 1. a gun post with its two walls
let g = party(0.3, 3); if (!g) bad.push('no party to build with');
for (let i = 0; i < 30 * 20 && !(m.fwd || []).some((p) => p.kind === 'gun'); i++) { g.state = 'hunt'; g.engaged = false; g.target = m.vgAlive[0]; m.step(1 / 30); m.events.length = 0; }
const gun = (m.fwd || []).find((p) => p.kind === 'gun'), walls = (m.fwd || []).filter((p) => p.kind === 'wall' && gun && p.of === gun.id);
say('a post:', !!gun, '| its walls:', walls.length, walls.map((w) => Math.round(Math.hypot(w.x - gun.x, w.y - gun.y)) + ' m'));
if (!gun) bad.push('no gun post went up'); else if (walls.length !== 2) bad.push('the post has not two walls before it');
if (walls.length) {
  solids(m); const w = walls[0], solid = w.pieces.every((q) => solidAt(m, q.x, q.y, 0.3)), near = fwdNear(m, w.x, w.y, 3);
  say('a wall: solid along it', solid, '| what ours would shoot by it:', near ? near.kind : 'nothing');
  if (!solid) bad.push('a wall is not solid');
  if (near && near.kind === 'wall') bad.push('ours would shoot at a wall');
}
// 2. a second post, then an assembler
let g2 = party(2.4, 3); for (let i = 0; i < 30 * 20 && (m.fwd || []).filter((p) => p.kind === 'gun').length < 2; i++) { if (g2) { g2.state = 'hunt'; g2.engaged = false; g2.target = m.vgAlive[0]; g2.buildAt = Math.min(g2.buildAt, m.t); } m.step(1 / 30); m.events.length = 0; }
// (the second may not find ground clear of the first: put it up by hand then)
if ((m.fwd || []).filter((p) => p.kind === 'gun').length < 2) { const p0 = gun; m.fwd.push({ ...p0, id: 'fwdT', x: p0.x + 80, y: p0.y, kind: 'gun', build: 1, dead: false, hp: K.hp }); }
const g3 = party(4.2, K.party + 1); if (!g3) bad.push('no party of four to put up an assembler');
let asm = null;
for (let i = 0; i < 30 * 30 && !asm; i++) { if (g3) { g3.state = 'hunt'; g3.engaged = false; g3.target = m.vgAlive[0]; g3.buildAt = Math.min(g3.buildAt, m.t); } m.step(1 / 30); m.events.length = 0; asm = (m.fwd || []).find((p) => p.kind === 'asm'); }
say('an assembler:', !!asm);
if (!asm) bad.push('no assembler went up with two posts standing');
else {
  const n0 = m.enemies.filter((e) => !e.dead).length;
  { const dx = m.vgAlive[0].x - asm.x, dy = m.vgAlive[0].y - asm.y, d = Math.hypot(dx, dy) || 1, k = 320 / d;     // (the team held well away while it works: close by, ours shoot it down, as they should)
    for (const a of m.vgAlive) { a.x = asm.x + dx * k; a.y = asm.y + dy * k; } m.squad.ax = asm.x + dx * k; m.squad.ay = asm.y + dy * k; m.order = { kind: 'hold', x: m.squad.ax, y: m.squad.ay, t: m.t }; }
  step(K.asm.buildSec + 3 + K.asm.everySec * 2 + 1);
  const made = asm.made.filter((e) => !e.dead).length, hunting = asm.made.filter((e) => !e.dead && e.g.state === 'hunt').length;
  say('it made', asm.n, 'in all (alive', made, ', hunting', hunting, ') | built', asm.build);
  if (!(asm.n >= K.asm.pair * 2)) bad.push('the assembler did not make its lights');
  if (made > K.asm.out) bad.push('the assembler made more than its limit');
  hurtFwd(m, asm, 1e6, 'player'); const c0 = asm.n; step(K.asm.everySec + 2);
  say('destroyed:', asm.dead, '| made after:', asm.n - c0);
  if (!asm.dead || asm.n !== c0) bad.push('a destroyed assembler went on making');
}
if (bad.length) { console.log('FORWARD: FAIL\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('FORWARD: OK');
