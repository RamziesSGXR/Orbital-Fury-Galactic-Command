// THE GUIDED OPENING (the hub, 30 November 2026, decided by the direction: players' first complaint about the old campaign
// was "unclear what to do"). A first war leads a new player through its first minutes, one short prompt at a time on the
// map, each gone once the thing is done: a world's panel, a ship queued, the fleet sent, a world claimed, clearance; and,
// whenever they first come, a battle (fight it or resolve it) and a landing with the Vanguards. The war keeps running as
// ever (the first prompt says SPACE pauses it). SKIP THE GUIDE switches it off, for this war and the next; the war's setup
// can switch it on again. What a step points at glows (hl: a world, a fleet, or something in the panels).
// Pure: the steps read the war and what the map shows (ui); the mode draws the prompt and takes its two buttons.
//   g.guide = { on, done: [step ids], held: worlds of ours at the start, ships: ships of ours at the start, b: the battle a
//             prompt is about }
import { SIDE } from './config.js';

const listWords = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const shipsOf = (g) => g.fleets.filter((f) => f.side === 'fed' && f.guard == null).reduce((a, f) => a + f.ships.length, 0);
const landable = (g) => g.worlds.find((w) => w.owner && w.owner !== 'fed' && g.shipsAt('fed', w.id).length && g.canLand(w.id).ok);
const mainFleet = (g) => g.fleets.filter((f) => f.side === 'fed' && f.guard == null).sort((a, b) => g.value(b.ships) - g.value(a.ships))[0];
// where to meet the enemy first: a world it is claiming that we can see, else its nearest world to our capital
function target(g) {
  const cap = g.capitalOf('fed'), seen = g.worlds.filter((w) => g.visible(w.id) || w.seen), d = (w) => g.routeDays(cap.id, w.id);
  return seen.filter((w) => w.claim && w.claim.side !== 'fed').sort((a, b) => d(a) - d(b))[0] || g.worlds.filter((w) => w.owner && w.owner !== 'fed').sort((a, b) => d(a) - d(b))[0] || null;
}

// the first order (FEEDBACK.md, 1 December 2026: "During initial campaign play it's unclear what is going on"): the nearest free
// world to our capital, for the opening's briefing and its first prompt
export function firstTarget(g) {
  const cap = g.capitalOf('fed'); if (!cap) return null;
  return g.worlds.filter((w) => !w.owner && !w.seat && w.id !== cap.id).sort((a, b) => g.routeDays(cap.id, a.id) - g.routeDays(cap.id, b.id))[0] || null;
}
// in order; urgent ones come first whenever they apply (when), the rest one after another. (FEEDBACK.md: the first order first,
// led by the hand: the briefing's button gives it; the prompt points at the fleet and the world if it was not)
export const STEPS = [
  { id: 'send', text: (c) => { const t = firstTarget(c.g); return `Your first order: claim ${t ? t.name : 'a grey world'}. Click your fleet (the shield by ${c.cap.name}), then SEND (M), then ${t ? t.name : 'the world'}.`; },
    hl: (c) => { const f = mainFleet(c.g), t = firstTarget(c.g); return f ? { fleet: f.id, ...(t ? { world: t.id } : {}), sel: '#wm-world [data-act="send"]' } : null; }, done: (c) => c.g.fleets.some((f) => f.side === 'fed' && (f.lane || f.path.length)) },
  { id: 'claim', text: () => 'The fleet is on its way. Grey worlds are nobody\'s: once it is in orbit its troops claim the world in a day. Every world you hold pays credits a day.',
    done: (c) => c.g.holds('fed').length > c.G.held || c.g.worlds.some((w) => w.claim && w.claim.side === 'fed') },
  { id: 'panel', text: (c) => `Now home: click ${c.cap.name}, your capital. Its panel shows what it can build.`,
    hl: (c) => ({ world: c.cap.id }), done: (c) => c.ui.sel === c.cap.id },
  { id: 'ship', text: () => 'This is a world\'s panel. ORBIT: its station builds ships. GROUND: buildings on its slots. Queue a corvette here: CORVETTE, or Q.',
    hl: () => ({ sel: '#wm-world [data-key="fed_corvette"]' }), done: (c) => c.g.worlds.some((w) => w.owner === 'fed' && w.yard.length) || shipsOf(c.g) > c.G.ships },
  // (the play-through: after the opening there was nothing that pointed at the enemy) the first fight: meet them where they
  // are claiming, or at one of their worlds; done once a battle has come (or a fleet of ours is on its way to them)
  { id: 'attack', text: (c) => { const t = target(c.g); return t ? `Now the enemy. ${t.claim && t.claim.side !== 'fed' ? `${SIDE[t.claim.side].name} is claiming ${t.name}: send your fleet there, and they must fight for it.` : `${t.name} is theirs: send your fleet at it.`} Where fleets meet, the map stops for a battle.` : 'Now the enemy: send your fleet at one of their worlds. Where fleets meet, the map stops for a battle.'; },
    hl: (c) => { const t = target(c.g), f = mainFleet(c.g); return t ? { world: t.id, ...(f ? { fleet: f.id } : {}) } : null; },
    done: (c) => c.g.battles.length > 0 || c.g.fleets.some((f) => f.side === 'fed' && (f.lane || f.path.length) && (c.g.W(c.g.goal(f)).owner && c.g.W(c.g.goal(f)).owner !== 'fed' || (c.g.W(c.g.goal(f)).claim && c.g.W(c.g.goal(f)).claim.side !== 'fed'))) },
  { id: 'clearance', when: (c) => c.g.day >= 6, text: () => 'CLEARANCE, on the top strip (C): research it at a lab for bigger ships, new buildings and the Vanguards\' gear. Taking an enemy\'s key world (◆) raises it at once.',
    hl: () => ({ sel: '#th-stats [data-act="clearance"]' }), done: (c) => c.ui.clear || !!c.g.research || c.g.clear.fed > 1 },
  // urgent: they come when they come
  { id: 'battle', urgent: true, when: (c) => { const b = c.ui.battle != null && c.g.B(c.ui.battle); return !!b && !(b.kind === 'land' && b.attacker === 'fed'); },
    text: (c) => { const b = c.g.B(c.ui.battle), w = c.g.W(b.world);
      return b.kind === 'space' ? `A battle stops the map. FIGHT IT plays it in the fleet battle; RESOLVE settles it here, by the odds shown${b.raid ? '' : '; PULL BACK saves the fleet, at a price'}.`
        : `${SIDE[b.foe] ? SIDE[b.foe].name : 'The enemy'} ${b.rise ? 'is coming up out of the ground at' : 'is landing on'} ${w.name}. FIGHT IT to hold it in the ground fight, or RESOLVE it by the odds.`; },
    hl: () => ({ sel: '#wm-battle [data-act="fight"]' }), seen: (c) => { c.G.b = c.ui.battle; }, done: (c) => c.G.b != null && !c.g.B(c.G.b) },
  { id: 'land', urgent: true, when: (c) => !!landable(c.g) || (c.ui.battle != null && !!c.g.B(c.ui.battle) && c.g.B(c.ui.battle).kind === 'land' && c.g.B(c.ui.battle).attacker === 'fed'),
    text: (c) => { const b = c.ui.battle != null && c.g.B(c.ui.battle);
      if (b && b.kind === 'land') return 'The landing: your troops and your Vanguard team against the garrison. FIGHT IT plays it in the ground fight; RESOLVE settles it by the odds. Either way, the team keeps its scars.';
      return `Orbit is ours over ${landable(c.g).name} and troops are aboard: LAND (L), from the list or its panel. Your Vanguard team goes down with them; V opens their screen.`; },
    hl: (c) => { const b = c.ui.battle != null && c.g.B(c.ui.battle); if (b) return { sel: '#wm-battle [data-act="fight"]' }; const w = landable(c.g); return w ? { world: w.id, sel: '#wm-list [data-land]' } : null; },
    seen: (c) => { const b = c.ui.battle != null && c.g.B(c.ui.battle); if (b && b.kind === 'land') c.G.lb = b.id; }, done: (c) => c.G.lb != null && !c.g.B(c.G.lb) },
  { id: 'end', last: true, when: (c) => ['panel', 'ship', 'send', 'claim', 'attack', 'clearance'].every((k) => c.G.done.includes(k)),
    text: (c) => { const caps = c.g.foes.map((s) => c.g.capitalOf(s).name); return `That is the war: hold ${c.cap.name}, take ${caps.length > 1 ? `their capitals, ${listWords(caps)}` : caps[0]}. The guide is done.`; } },
];
const ORDER = STEPS.filter((s) => !s.urgent && !s.last);

// a new war's guide: on or off, and what it starts from
export function newGuide(g, on) { return { on: !!on, done: [], held: g.holds('fed').length, ships: shipsOf(g), b: null, lb: null }; }
// the prompt to show now, if any: { id, n (of the steps in order, or null), of, text, hl, last }; marks steps done as it goes
export function guideNow(g, ui) {
  const G = g.guide; if (!G || !G.on || g.over) return null;
  const c = { g, ui, G, cap: g.capitalOf('fed') };
  for (const s of STEPS) if (!s.last && !G.done.includes(s.id) && (s.urgent ? s.done(c) : s.done(c))) G.done.push(s.id);
  const urgent = STEPS.find((s) => s.urgent && !G.done.includes(s.id) && s.when(c));
  const next = urgent || ORDER.find((s) => !G.done.includes(s.id) && (!s.when || s.when(c)) && ORDER.slice(0, ORDER.indexOf(s)).every((p) => G.done.includes(p.id)));
  const end = STEPS.find((s) => s.last);
  const s = next || (end.when(c) ? end : null); if (!s) return null;
  if (s.seen) s.seen(c);
  const n = ORDER.indexOf(s);
  return { id: s.id, n: n >= 0 ? n + 1 : null, of: ORDER.length, text: s.text(c), hl: s.hl ? s.hl(c) : null, last: !!s.last };
}
