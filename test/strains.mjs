// (the ground fight's guide, item 7) The Molt's strains, run with no screen: `node test/strains.mjs`
// A Molt world blighted through (the war map's blight 1) breeds Molt with grown plates, acid in them and spitters among the lights,
// each a little apart; an unblighted one breeds none; in a battle of its own the difficulty sets it; the other enemies never; a
// spitter strikes from its range; a Molt with acid in it, killed, burns what of ours is close; past halfway some lights fly, over
// walls and water, frailer and faster.
const { Mission } = await import('../js/ground/sim/mission.js');
const { makeBot, botStep } = await import('../js/ground/sim/bot.js');
const { newKit, newWallet } = await import('../js/ground/data/kit.js');
const { CONFIG: C } = await import('../js/ground/config.js');
const { profileOf } = await import('../js/ground/sim/enemies.js');
const bad = [], say = (...a) => console.log(...a);
const run = (opts, sec = 240) => {
  const m = new Mission({ seed: 4242, biome: 'grass', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 6, objectives: ['nuke'], kit: newKit(), wallet: newWallet(), ...opts });
  m.guard = true; m.onFault = (part, err) => bad.push(`fault in ${part}: ${err && err.message}`);
  const bot = makeBot(), seen = new Map();
  for (let i = 0; i < 30 * sec && !m.over; i++) { botStep(m, bot); m.step(1 / 30); for (const ev of m.events) if (ev.type === 'notice' && /CHANGED/.test(ev.text)) (m._told ||= []).push(ev.text); m.events.length = 0; for (const e of m.enemies) seen.set(e.id, e); }
  const all = [...seen.values()].filter((e) => e.kind !== 'H' && !e.boss), n = all.length || 1;
  return { m, all, n, plated: all.filter((e) => e.plated).length / n, acid: all.filter((e) => e.acid).length / n, spit: all.filter((e) => e.spit).length / n,
    looks: new Set(all.filter((e) => e.look).map((e) => Math.round(e.look.s * 100))).size, fly: all.filter((e) => e.fly).length / n, fliers: all.filter((e) => e.fly) };
};
// 1. blighted through
const A = run({ faction: 'bugs', blight: 1 });
say('blight 1: strain', A.m.strain.toFixed(2), '| of', A.all.length, 'Molt: plated', A.plated.toFixed(2), 'acid', A.acid.toFixed(2), 'spitters', A.spit.toFixed(2), '| sizes', A.looks);
if (A.m.strain !== 1) bad.push('blight 1 did not give strain 1');
say('told:', A.m._told);
if (!A.m._told || A.m._told.length !== 1) bad.push('the team was not told once what the Molt here are');
if (A.all.length < 20) bad.push('too few Molt came to tell');
if (!(A.plated > 0.3)) bad.push('few plated at blight 1');
if (!(A.acid > 0.25 && A.acid < 0.75)) bad.push(`acid share ${A.acid} not near ${C.strain.acid.share}`);
if (!(A.spit > 0.05)) bad.push('no spitters at blight 1');
if (!(A.looks > 5)) bad.push('the bodies are all alike');
say('fliers at blight 1:', A.fly.toFixed(2));
if (!(A.fly > 0.05)) bad.push('no fliers at blight 1');
{ const f = A.fliers[0], base = new Mission({ seed: 4242, faction: 'bugs', biome: 'grass', sessionMinutes: 0, events: false, missionN: 1, difficulty: 6, kit: newKit(), wallet: newWallet() });
  if (f && profileOf('bugs', f).range !== C.strain.fly.atk.range) bad.push('a flier does not strike from its range'); }
const sp = A.all.find((e) => e.spit); if (sp && profileOf('bugs', sp).range !== C.strain.spit.range) bad.push('a spitter does not strike from its range');
// 1b. a flier over water and through a building: where it flies it stays (the keep-out pass leaves it alone)
{ const m = run({ faction: 'bugs', blight: 1 }, 40).m, f = m.enemies.find((e) => e.fly && !e.dead);
  if (!f) bad.push('no live flier to test');
  else {
    let wx = null, wy = null; const A0 = m.ao;
    for (let x = A0.x0 + 10; x < A0.x1 - 10 && wx == null; x += 4) for (let y = A0.y0 + 10; y < A0.y1 - 10; y += 4) if (m.terrain.blocked(x, y)) { wx = x; wy = y; break; }
    const b = m.bases.find((q) => !q.destroyed);
    const spots = [...(wx != null ? [['water', wx, wy]] : []), ...(b ? [['a building', b.x, b.y]] : [])];
    for (const [what, x, y] of spots) { f.x = x; f.y = y; f.g.cx = x; f.g.cy = y; f.vx = f.vy = 0; f.tgt = null; f.g.state = 'patrol'; f.g.pt = { x, y }; m.step(1 / 30); m.step(1 / 30);
      const d = Math.hypot(f.x - x, f.y - y); say('a flier over', what, ': moved', d.toFixed(2), 'm in two ticks'); if (d > 1.5) bad.push(`a flier over ${what} was pushed off it`); }
    if (!spots.length) say('(no water or building on this map to fly over)');
  }
}
// 2. a fresh world: none
const B = run({ faction: 'bugs', blight: 0 }, 120);
say('blight 0: strain', B.m.strain, '| plated', B.plated, 'acid', B.acid, 'spit', B.spit, 'fly', B.fly);
if (B.fly) bad.push('fliers on a fresh world');
const H = run({ faction: 'bugs', blight: 0.45 }, 120); say('blight 0.45 (under halfway): fliers', H.fly); if (H.fly) bad.push('fliers under halfway');
if (B.m.strain !== 0 || B.plated || B.acid || B.spit) bad.push('a fresh world bred strains');
if (B.m._told) bad.push('a fresh world was told of strains');
// 3. a battle of its own: the difficulty's
const D1 = new Mission({ seed: 1, faction: 'bugs', biome: 'grass', sessionMinutes: 0, events: false, missionN: 1, difficulty: 1, kit: newKit(), wallet: newWallet() });
const D10 = new Mission({ seed: 1, faction: 'bugs', biome: 'grass', sessionMinutes: 0, events: false, missionN: 1, difficulty: 10, kit: newKit(), wallet: newWallet() });
say('alone: level 1', D1.strain, '| level 10', D10.strain.toFixed(2));
if (D1.strain !== 0 || Math.abs(D10.strain - C.strain.byLevel) > 1e-9) bad.push('the difficulty does not set the strain');
// 4. the others never
const F = new Mission({ seed: 1, faction: 'bots', biome: 'grass', sessionMinutes: 0, events: false, missionN: 1, difficulty: 10, blight: 1, kit: newKit(), wallet: newWallet() });
if (F.strain !== 0) bad.push('the Foundry got the Molt strains');
// 5. acid: a Molt with acid in it, killed beside a Vanguard, burns him
{ const m = A.m.over ? run({ faction: 'bugs', blight: 1 }, 20).m : A.m, a = m.vgAlive.find((q) => !q.dead && !q.down);
  if (!a) bad.push('no one to test the acid on');
  else { const hp0 = a.hp; let acid = 0, tries = 0;     // (several: a Vanguard may dodge a burst, as any hit)
    for (const e of m.enemies.filter((q) => !q.dead && q.kind !== 'H' && !q.boss).slice(0, 6)) {
      tries++; e.acid = true; e.x = a.x + 1; e.y = a.y; m.events.length = 0; e.hp = 0; m.killEnemy(e, 'squad');
      for (const ev of m.events) if (ev.type === 'acid') acid++;
      if (a.hp < hp0 || a.down) break;
    }
    say('acid: bursts', acid, 'of', tries, '| Vanguard health', hp0.toFixed(1), '->', a.hp.toFixed(1));
    if (acid !== tries) bad.push('a Molt with acid did not burst'); if (!(a.hp < hp0 || a.down)) bad.push('the acid did not burn the Vanguard beside it'); }
}
if (bad.length) { console.log('STRAINS: FAIL\n  ' + [...new Set(bad)].join('\n  ')); process.exit(1); }
console.log('STRAINS: OK');
