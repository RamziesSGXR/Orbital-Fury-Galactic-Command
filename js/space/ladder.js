// THE SET BATTLES (GC 0.99.9; docs/SPACE.md "Alone, from PLAY": a run of set battles; the hub, decided by the direction): a short
// ladder that gives the fleet battle alone a reason to go on and teaches each enemy in turn: the Foundry, then the Talon, then
// the Molt, then a raid on your station. Each step is one set battle (its fleets, world, light and seed fixed: the same battle
// every time, at NORMAL) with one plain line of what is new in it and how to beat it, said in the setup, the briefing, the
// first callout and, lost, the debrief ("unclear what to do" was the old campaign's first complaint). A step opens when the
// one before it is won; what is won is kept in this browser (ofgc.space.ladder).
//   LADDER                 the steps: { id, name, enemy, lesson, seed, world, orbit, a: [keys], b: [keys] } (a raid: raid, level)
//   ladderWon() -> [ids]   markWon(id)   stepOpen(i)   nextStep() -> the first step not yet won (or the last)
//   ladderArgs(i)          what the fleet battle starts with (as the setup's go: its args carry ladder: { i, id, lesson })
import { stationGuard, raidBudget, raidFleet } from './station.js';

export const LADDER = [
  { id: 'foundry', name: 'FIRST CONTACT', enemy: 'foundry', seed: 1103, world: 'highlands', orbit: 'day',
    lesson: 'The Foundry are all armour and never run: put every gun on the nearest of them and knock out its engines first (click ENGINES on the target), then the next.',
    a: ['fed_cruiser', 'fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette', 'fed_corvette'],     /* (a corvette more: the first battle kinder to a player still learning the screen) */
    b: ['foundry_cruiser', 'foundry_cruiser', 'foundry_destroyer'] },     /* (two Bastions and a Breaker: few and tough, where putting every gun on one tells; won by its line at any pace) */
  { id: 'talon', name: 'SHIELDS', enemy: 'talon', seed: 2204, world: 'ice', orbit: 'terminator',
    lesson: 'The Talon hide behind shields that stop everything until they drop, then break off to recharge: keep your fleet together, put every gun on the nearest of them, and let the ones that run go.',
    a: ['fed_cruiser', 'fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette'],
    b: ['talon_cruiser', 'talon_cruiser', 'talon_frigate', 'talon_frigate', 'talon_corvette'] },     /* (refit with their ships hiding behind wrecks; a Sickle fewer, so its line wins at any pace) */
  { id: 'molt', name: 'INTO THE SMOKE', enemy: 'molt', seed: 3307, world: 'jungle', orbit: 'shadow',
    lesson: 'The Molt hide in spore smoke and board your ships: guns only reach into the smoke close up, so close in with destroyers and corvettes, and turn point defence up (PD+) when the swarms come.',
    a: ['fed_destroyer', 'fed_destroyer', 'fed_destroyer', 'fed_frigate', 'fed_corvette', 'fed_corvette', 'fed_corvette', 'fed_corvette'],
    b: ['molt_carrier', 'molt_cruiser', 'molt_destroyer', 'molt_frigate', 'molt_corvette', 'molt_corvette', 'molt_corvette'] },     /* (a Thorn fewer: its line wins at any pace) */
  { id: 'raid', name: 'HOLD THE STATION', enemy: 'foundry', seed: 4403, world: 'mars', orbit: 'day', raid: true, level: 3, k: 1.4,     /* (Foundry raiders: played through the screen, sending the guard after Talon raiders lost to them; the Foundry teach the station plainly) */
    lesson: 'Your station cannot move or jump: put its guns, its squadron and its guard on the raider nearest it, one at a time, and hold until the patrols come.' },
];

const KEY = 'ofgc.space.ladder';
export function ladderWon() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(v && v.won) ? v.won.filter((id) => LADDER.some((s) => s.id === id)) : []; } catch { return []; } }
export function markWon(id) { try { const won = ladderWon(); if (!won.includes(id)) won.push(id); localStorage.setItem(KEY, JSON.stringify({ won })); } catch { /* no storage: the ladder starts over */ } }
export const stepOpen = (i, won = ladderWon()) => i === 0 || (i > 0 && i < LADDER.length && won.includes(LADDER[i - 1].id));
export function nextStep(won = ladderWon()) { const i = LADDER.findIndex((s) => !won.includes(s.id)); return i < 0 ? LADDER.length - 1 : i; }

// what the fleet battle starts with for step i: its own fleets (a raid: the station of its level, its guard and a raid sized to it)
export function ladderArgs(i) {
  const S = LADDER[i]; if (!S) return null;
  const base = { seed: S.seed, title: `SET BATTLE ${i + 1}: ${S.name}`, world: S.world, orbit: S.orbit, level: 'normal', ladder: { i, id: S.id, lesson: S.lesson } };
  if (S.raid) return { ...base, raid: true, station: { side: 'a', faction: 'fed', level: S.level, world: null, name: 'Station', save: null },
    a: { faction: 'fed', ships: stationGuard(S.level) }, b: { faction: S.enemy, ships: raidFleet(S.enemy, Math.round(raidBudget(S.level) * (S.k || 1)), S.seed) } };
  return { ...base, station: null, a: { faction: 'fed', ships: S.a.slice() }, b: { faction: S.enemy, ships: S.b.slice() } };
}

// THE FIRST FIGHT (December 2026; docs/FEEDBACK.md, 3 December: "rather difficult to get into", "How to navigate get started and
// actually play and have fun"; docs/BEST-PRACTICES.md 1.1 to 1.6): a newcomer opening the fleet battle is put straight into a
// small fight, no setup, the fleets jumping in close enough to shoot within seconds, with three things taught by doing them
// (attack, aim at a part, an ability; js/modes/space.js, the guide). Then the set battles. Seen once, kept in this browser.
const FIRST_KEY = 'ofgc.space.first';
export function firstDone() { try { return !!localStorage.getItem(FIRST_KEY) || ladderWon().length > 0 || !!localStorage.getItem('ofgc.space.setup'); } catch { return true; } }
export function markFirst() { try { localStorage.setItem(FIRST_KEY, '1'); } catch { /* no storage: shown again next time */ } }
export function firstArgs() {
  return { seed: 501, title: 'FIRST FIGHT', world: 'highlands', orbit: 'day', level: 'easy', station: null, tutorial: true, start: 5200,
    a: { faction: 'fed', ships: ['fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette'] },
    b: { faction: 'foundry', ships: ['foundry_destroyer', 'foundry_corvette', 'foundry_corvette'] } };
}
