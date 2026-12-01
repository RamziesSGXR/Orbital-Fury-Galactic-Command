// (the ground fight's guide, item 7) The Molt's strains, run with no screen: `node test/strains.mjs`
// A Molt world blighted through (the war map's blight 1) breeds Molt with grown plates, acid in them and spitters among the lights,
// each a little apart; an unblighted one breeds none; in a battle of its own the difficulty sets it; the other enemies never; a
// spitter strikes from its range; a Molt with acid in it, killed, burns what of ours is close.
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
    looks: new Set(all.filter((e) => e.look).map((e) => Math.round(e.look.s * 100))).size };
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
const sp = A.all.find((e) => e.spit); if (sp && profileOf('bugs', sp).range !== C.strain.spit.range) bad.push('a spitter does not strike from its range');
// 2. a fresh world: none
const B = run({ faction: 'bugs', blight: 0 }, 120);
say('blight 0: strain', B.m.strain, '| plated', B.plated, 'acid', B.acid, 'spit', B.spit);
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
  const e = m.enemies.find((q) => !q.dead && q.kind !== 'H' && !q.boss) || null;
  if (!a || !e) bad.push('no one to test the acid on');
  else { e.acid = true; e.x = a.x + 1; e.y = a.y; const hp0 = a.hp + (a.down ? 0 : 0); let acid = 0; m.events.length = 0;
    e.hp = 0; m.killEnemy(e, 'squad'); for (const ev of m.events) if (ev.type === 'acid') acid++;
    say('acid: burst events', acid, '| Vanguard health', hp0, '->', a.hp);
    if (acid !== 1) bad.push('no acid burst'); if (!(a.hp < hp0 || a.down)) bad.push('the acid did not burn the Vanguard beside it'); }
}
if (bad.length) { console.log('STRAINS: FAIL\n  ' + [...new Set(bad)].join('\n  ')); process.exit(1); }
console.log('STRAINS: OK');
