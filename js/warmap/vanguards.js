// THE VANGUARDS IN THE WAR (docs/CAMPAIGN.md step 4, "The Vanguards"): teams of five cyborg soldiers, each member the same
// standard frame; the loadout makes the role. Each team and each member has a name by default, yours to change. A team
// rides with a fleet, or waits at a world; it goes where its fleet goes, and when its fleet is gone it gets back to the
// capital. A member keeps their experience, their gear and their scars; downed and brought out, they are repaired (days and
// credits, VG.repair); not brought out, the war's memorial wall keeps their name. No DOM: the war (js/warmap/sim.js) keeps
// all of this in its save, and runs it headless.
//
//   g.teams  [{ id, n, name, members: [member x VG.size], fleet: fleetId|null, world: worldId|null, raised: day }]
//   member   { id, letter 'A'..'E', name, kit: { weapon, armour, tool|null, implants: [] }, xp, fights, kills, downs,
//              scars: [{ text, world, day }], repair: days left (0: fit), joined: day, deal: which contract line }
//              (piece 2) due: days until a recruit arrives (0: here). A letter with nobody is vacant, to recruit for.
//   g.wall   [{ name, team, role, rank, world, day, cause }]: those not brought out, oldest first
//   g.vg     { rs, n, m }: the names' own random stream (so the war's own is untouched), and the teams and members counted
// (piece 2) In a landing: the team at the world goes down with the troops (or holds it with the garrison), its fit members
// adding strength. Fought, the ground fight takes the team (handOff, agreed with the ground session) and gives back how each
// member came out of it; resolved, the map decides it (VG.resolve). Back: experience and kills; downed and brought out,
// repair (days and credits) and a scar; not brought out, the memorial wall. Recruits fill a vacant letter, in VG.recruit days.
import { rand } from '../space/util.js';
import { ROLES, merge } from '../core/roster.js';
import { VG } from './config.js';

export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

// the gear a member can carry (the armoury, piece 4, adds to it): a weapon, armour, and a tool that can make the role
export const GEAR = {
  rifle:     { name: 'Service rifle', slot: 'weapon', role: 'rifle' },
  mg:        { name: 'Machine gun', slot: 'weapon', role: 'gunner' },
  carbine:   { name: 'Carbine', slot: 'weapon' },
  longrifle: { name: 'Long rifle', slot: 'weapon', role: 'marksman' },
  field:     { name: 'Field plate', slot: 'armour' },
  heavy:     { name: 'Heavy plate', slot: 'armour' },
  light:     { name: 'Light plate', slot: 'armour' },
  trauma:    { name: 'Trauma kit', slot: 'tool', role: 'medic' },
  charges:   { name: 'Breaching charges', slot: 'tool', role: 'sapper' },
};
export const SLOT_NAME = { weapon: 'WEAPON', armour: 'ARMOUR', tool: 'TOOL', implant: 'IMPLANT' };
// the five roles, by the ground fight's ids (js/core/roster.js ROLES), as the campaign names them
export const ROLE_NAME = { rifle: 'Rifleman', gunner: 'Heavy weapons', medic: 'Medic', sapper: 'Engineer', marksman: 'Marksman' };
// what each letter is issued when a team is raised: a rifleman, heavy weapons, a medic, an engineer, a marksman
export const ISSUE = {
  A: { weapon: 'rifle', armour: 'field', tool: null },
  B: { weapon: 'mg', armour: 'heavy', tool: null },
  C: { weapon: 'carbine', armour: 'field', tool: 'trauma' },
  D: { weapon: 'carbine', armour: 'field', tool: 'charges' },
  E: { weapon: 'longrifle', armour: 'light', tool: null },
};

const GIVEN = ['Ana', 'Tomasz', 'Ifeoma', 'Kenji', 'Saoirse', 'Mateo', 'Priya', 'Dmitri', 'Amara', 'Lukas', 'Yusuf', 'Mei', 'Rafael', 'Ingrid', 'Kwame', 'Leila',
  'Oskar', 'Nadia', 'Tariq', 'Elena', 'Jonah', 'Sunita', 'Bao', 'Freya', 'Emeka', 'Lucia', 'Arjun', 'Hana', 'Viktor', 'Zainab', 'Callum', 'Rosa',
  'Teodor', 'Aiko', 'Malik', 'Signe', 'Ruben', 'Chiara', 'Desmond', 'Yara', 'Pavel', 'Imani', 'Niall', 'Soledad', 'Hamid', 'Astrid', 'Kofi', 'Mirela'];
const FAMILY = ['Reyes', 'Wolak', 'Okafor', 'Arata', 'Doyle', 'Natarajan', 'Volkov', 'Haddad', 'Lindqvist', 'Mensah', 'Castillo', 'Novak', 'Brennan', 'Tanaka', 'Adeyemi', 'Kowalczyk',
  'Farouk', 'Moreau', 'Achterberg', 'Osei', 'Vance', 'Iyer', 'Petrov', 'Delacroix', 'Nakamura', 'Quist', 'Barros', 'Halloran', 'Szabo', 'Mbeki', 'Rasmussen', 'Calder',
  'Yilmaz', 'Ferreira', 'Kaur', 'Lindgren', 'Abara', 'Sato', 'Morrow', 'Dvorak', 'Achebe', 'Varga', 'Ortega', 'Hollis', 'Rahimi', 'Strand', 'Owusu', 'Kerr'];
const CALL = ['Cinder', 'Halberd', 'Kestrel', 'Lantern', 'Anvil', 'Bramble', 'Vesper', 'Copper', 'Magpie', 'Tally', 'Sable', 'Rook', 'Gannet', 'Thistle', 'Quarry', 'Flint'];
// the line under a member's name: the contract they signed (the war as it is sold: dry, never a joke at the soldier)
export const DEALS = ['Signed on for five years, dental included.', 'Signed on for the duration, or ten years, whichever the Federation prefers.',
  'Signed on for six years. The non-compete covers all known space.', 'Signed on for five years. Life cover payable to the Federation.',
  'Signed on for four years and a bonus, paid in war bonds.', 'Signed on for five years. The contract does not recognise overtime.'];

const pickOf = (g, list) => list[Math.floor(rand(g.vg) * list.length) % list.length];

// ---------------------------------------------------------------- who they are
export function roleOf(m) { const k = m.kit || {}; return (k.tool && GEAR[k.tool] && GEAR[k.tool].role) || (GEAR[k.weapon] && GEAR[k.weapon].role) || 'rifle'; }
export const roleName = (m) => ROLE_NAME[roleOf(m)] || 'Rifleman';
// a member's rank: its index, name, and how far to the next (0..1; 1 at the top)
export function rankOf(m) {
  const R = VG.ranks; let i = 0; while (i + 1 < R.length && (m.xp || 0) >= R[i + 1][1]) i++;
  const next = R[i + 1], prog = next ? ((m.xp || 0) - R[i][1]) / (next[1] - R[i][1]) : 1;
  return { i, name: R[i][0], next: next ? next[0] : null, prog: Math.max(0, Math.min(1, prog)) };
}
export const fitToFight = (m) => !(m.repair > 0) && !(m.due > 0);
// the letters with nobody in them; the role a letter is issued for
export const vacant = (t) => LETTERS.slice(0, VG.size).filter((L) => !t.members.some((m) => m.letter === L));
export const issueRole = (L) => ROLE_NAME[roleOf({ kit: ISSUE[L] || {} })] || 'Rifleman';
// the gear a member carries, in order: [{ id, name, slot }]
export function gearOf(m) {
  const k = m.kit || {}, out = [];
  for (const s of ['weapon', 'armour', 'tool']) if (k[s] && GEAR[k[s]]) out.push({ id: k[s], name: GEAR[k[s]].name, slot: s });
  for (const id of k.implants || []) out.push({ id, name: (GEAR[id] && GEAR[id].name) || id, slot: 'implant' });
  return out;
}

// ---------------------------------------------------------------- raising them
// (no two in the war with one name, and no two in a team with one family name or one given name)
function member(g, letter, xp, team) {
  const used = new Set(g.teams.flatMap((t) => t.members.map((x) => x.name)).concat(g.wall.map((x) => x.name)));
  const mine = new Set(team.members.flatMap((x) => x.name.split(' ')));
  let name = ''; for (let i = 0; i < 60 && (!name || used.has(name) || name.split(' ').some((p) => mine.has(p))); i++) name = `${pickOf(g, GIVEN)} ${pickOf(g, FAMILY)}`;
  return { id: ++g.vg.m, letter, name, kit: { ...ISSUE[letter], implants: [] }, xp, fights: 0, kills: 0, downs: 0, scars: [], repair: 0, joined: g.day, deal: Math.floor(rand(g.vg) * DEALS.length) % DEALS.length };
}
// a new team of five: aboard a fleet of ours, or waiting at a world
export function raiseTeam(g, { fleet = null, world = null, xp = 0 } = {}) {
  const n = ++g.vg.n, taken = new Set(g.teams.map((t) => t.name));
  const name = CALL.find((c, i) => i >= (n - 1) % CALL.length && !taken.has(c)) || CALL.find((c) => !taken.has(c)) || `Team ${n}`;
  const t = { id: n, n, name, members: [], fleet, world: fleet != null ? null : world, raised: g.day };
  g.teams.push(t);
  for (const L of LETTERS.slice(0, VG.size)) t.members.push(member(g, L, xp, t));
  return t;
}
// the war's start (or a save from before step 4): the names' stream, and the first team, aboard the fleet at the capital
export function setUp(g) {
  if (g.teams) return;
  g.vg = { rs: (g.seed ^ 0x5bd1e995) | 0, n: 0, m: 0 }; g.teams = []; g.wall = [];
  const cap = g.capitalOf('fed'), f = cap && g.fleets.find((x) => x.side === 'fed' && x.at === cap.id);
  raiseTeam(g, { fleet: f ? f.id : null, world: cap ? cap.id : 0, xp: VG.firstXp });
}
// how many teams the war gives you: one for every VG.teams.perCap command points of ships in service, never fewer than min
export function teamSlots(g) { return Math.max(VG.teams.min, Math.floor(g.used('fed') / VG.teams.perCap)); }
// the fleet size the next team needs (the command points)
export const nextSlotAt = (g) => (teamSlots(g) + 1) * VG.teams.perCap;

// ---------------------------------------------------------------- where they are
// { fleet, world (null on a lane), lane: { from, to } | null }
export function whereOf(g, t) {
  const f = t.fleet != null ? g.F(t.fleet) : null;
  if (f) return { fleet: f, world: f.at, lane: f.lane ? { from: f.lane.from, to: f.lane.to } : null };
  return { fleet: null, world: t.world, lane: null };
}
export const teamsWith = (g, fid) => g.teams.filter((t) => t.fleet === fid);
// a fleet of ours is about to go (joined to another, or lost): its teams go with `heir`, or to another fleet of ours in the
// same orbit, or back to the capital in their own boats
export function fleetGone(g, f, heir = null) {
  const list = teamsWith(g, f.id); if (!list.length) return;
  const to = heir || (f.at != null ? g.fleets.find((o) => o !== f && o.side === 'fed' && o.at === f.at && o.ships.length) : null);
  for (const t of list) {
    if (to) { t.fleet = to.id; t.world = null; continue; }
    const cap = g.capitalOf('fed'); t.fleet = null; t.world = cap ? cap.id : null;
    if (!heir) g.note(`Team ${t.n} ${t.name} got off the ${f.name}'s wrecks in their own boats and is back at ${cap ? cap.name : 'the capital'}.`, { world: cap ? cap.id : null, tone: 'warn', kind: 'vanguard' });
  }
}

// ---------------------------------------------------------------- time
export function tick(g, dt) {
  for (const t of g.teams) {
    const came = [];
    for (const m of t.members) {
      if (m.repair > 0 && (m.repair -= dt) <= 0) { m.repair = 0; g.note(`${m.name} (Team ${t.n} ${t.name}) is out of repair and fit to fight.`, { tone: 'good', kind: 'vanguard' }); }
      if (m.due > 0 && (m.due -= dt) <= 0) { m.due = 0; came.push(m.name); }
    }
    if (came.length) g.note(`${words(came)} ${came.length > 1 ? 'have' : 'has'} joined Team ${t.n} ${t.name}, fresh from training.`, { tone: 'good', kind: 'vanguard' });
  }
}
const words = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

// (piece 2) a world of ours lost: a team waiting there gets out to the capital
export function worldLost(g, w) {
  const cap = g.capitalOf('fed');
  for (const t of g.teams) if (t.fleet == null && t.world === w.id && cap && cap.id !== w.id) {
    t.world = cap.id; g.note(`Team ${t.n} ${t.name} got out of ${w.name} before it fell, and is back at ${cap.name}.`, { world: cap.id, tone: 'warn', kind: 'vanguard' });
  }
}

// ---------------------------------------------------------------- (piece 2) landings
export const fitOf = (t) => (t ? t.members.filter(fitToFight).sort((a, b) => a.letter.localeCompare(b.letter)) : []);
// the teams that can go down at (or hold) a world: aboard a fleet of ours in its orbit, or waiting there, someone fit
export function teamsAt(g, wid) { return g.teams.filter((t) => whereOf(g, t).world === wid && fitOf(t).length); }
// what a team adds to a landing's strength (the troops' own measure)
export const landStrength = (t) => fitOf(t).length * VG.land.per;
// the team as the ground fight takes it (agreed with the ground session): only those fit to fight, by letter; each one's
// role, what it adds (roster.js's fx), their rank and their scars
export function handOff(t) {
  return { id: t.id, name: t.name, members: fitOf(t).map((m) => { const role = roleOf(m), R = ROLES[role] || ROLES.rifle;
    return { id: m.id, letter: m.letter, name: m.name, role, tag: R.tag, fx: merge(R.fx), rank: rankOf(m).i, scars: m.scars.map((s) => s.text) }; }) };
}
// what a downed member keeps of it, once repaired (dry and physical: a frame mended, not a person made new)
const SCARS = ['Shrapnel, left side', 'Burns down the right arm', 'A new left hand, standard issue', 'Plating fused to the collarbone', 'A replacement eye, the colour slightly off',
  'A rebuilt knee that clicks on stairs', 'A spine brace, for good', 'Two ribs of composite', 'A rewired jaw', 'Half the hearing on one side', 'Filtered lungs; still coughs', 'A plate under the scalp'];
// the ground fight's cause of death (its words, in capitals) as the wall says it
const CAUSES = { 'LEFT BEHIND': 'Left behind', 'NOBODY REACHED THEM': 'Nobody reached them', 'FRIENDLY FIRE': 'Friendly fire', 'FRIENDLY FIRE (YOUR STRIKE)': 'Friendly fire, from orbit', UNKNOWN: 'Lost' };
export function causeWords(c) {
  if (!c) return 'Lost'; const k = String(c).trim().toUpperCase(); if (CAUSES[k]) return CAUSES[k];
  const s = k.toLowerCase().replace(/\b(foundry|molt|talon|federation)\b/g, (x) => x[0].toUpperCase() + x.slice(1));
  return `Killed by ${/^(a|an|the) /.test(s) ? '' : 'a '}${s}`;
}
// what a landing did to a team. list: how each member sent came out of it, as the ground fight gives it back
// ([{ id, state: 'back'|'wounded'|'gone', downs, cause, kills }]; anyone sent but not in it is unchanged); ctx: { world, won
// (our side), how: 'played'|'resolved' }. Experience and kills for all who went; repair, its cost and a scar for the downed
// and brought out; the wall for those not brought out. Said in the log; returns { went, wounded, gone, cost, up }.
export function afterLanding(g, t, list, ctx) {
  const w = g.W(ctx.world), out = { went: 0, wounded: [], gone: [], cost: 0, up: [] }, lost = [];
  for (const r of Array.isArray(list) ? list : []) {
    const m = r && t.members.find((x) => x.id === r.id); if (!m) continue;
    const was = rankOf(m).i, kills = Math.max(0, r.kills | 0); out.went++;
    m.fights++; m.kills += kills; m.xp = (m.xp || 0) + VG.xp.fight + (ctx.won ? VG.xp.won : 0) + VG.xp.kill * kills;
    if (r.state === 'gone') {
      t.members = t.members.filter((x) => x !== m);
      const e = { name: m.name, team: t.n, role: roleName(m), rank: rankOf(m).name, world: w.name, day: g.day, cause: causeWords(r.cause) };
      g.wall.push(e); out.gone.push(m); lost.push(e); continue;
    }
    if (r.state === 'wounded' || (r.downs | 0) > 0) {
      const downs = Math.max(1, r.downs | 0), pay = Math.min(VG.repair.cost, Math.max(0, g.credits.fed));
      m.downs += downs; m.repair = VG.repair.days + VG.repair.perDown * (downs - 1); g.credits.fed -= pay; out.cost += pay;
      m.scars.push({ text: pickOf(g, SCARS), world: w.name, day: g.day }); out.wounded.push(m);
    }
    if (rankOf(m).i > was) out.up.push(m);
  }
  if (!out.went) return out;
  const parts = [];
  if (!out.wounded.length && !out.gone.length) parts.push(out.went > 1 ? 'all of them came back' : 'came back');
  if (out.wounded.length) parts.push(`${words(out.wounded.map((m) => m.name))} in repair (${out.wounded.map((m) => Math.round(m.repair)).sort((a, b) => a - b).filter((v, i, a) => a.indexOf(v) === i).join(' and ')} days; ${out.cost} CR for the parts)`);
  if (out.gone.length) parts.push(`${words(out.gone.map((m) => m.name))} not brought out: ${out.gone.length > 1 ? 'their names are' : 'the name is'} on the wall`);
  for (const m of out.up) parts.push(`${m.name} is a ${rankOf(m).name.toLowerCase()} now`);
  g.note(`Team ${t.n} ${t.name} at ${w.name}${ctx.how === 'resolved' ? ' (resolved)' : ''}: ${parts.join('; ')}.`, { world: w.id, tone: out.gone.length ? 'bad' : out.wounded.length ? 'warn' : 'good', kind: 'vanguard' });
  if (!t.members.length) g.note(`Team ${t.n} ${t.name} is wiped out. Recruits can rebuild it: the Vanguards screen (V).`, { world: w.id, tone: 'bad', kind: 'vanguard' });
  if (out.gone.length) g.events.push({ t: 'vgLost', how: ctx.how, list: lost.map((e) => ({ name: e.name, where: e.world, foe: 'foundry', cause: e.cause })) });
  return out;
}
// a landing resolved on the map: how each fit member came out of it, by the outcome (VG.resolve), then as above
export function resolveTeam(g, t, won, wid) {
  const R = VG.resolve, k = won ? 0 : 1;
  const list = fitOf(t).map((m) => {
    const kills = R.kills[k][0] + Math.floor(rand(g.vg) * (R.kills[k][1] - R.kills[k][0] + 1));
    if (rand(g.vg) >= R.down[k]) return { id: m.id, state: 'back', downs: 0, cause: null, kills };
    const downs = rand(g.vg) < 0.25 ? 2 : 1;
    return rand(g.vg) < R.gone[k] ? { id: m.id, state: 'gone', downs, cause: won ? 'NOBODY REACHED THEM' : 'LEFT BEHIND', kills } : { id: m.id, state: 'wounded', downs, cause: null, kills };
  });
  return afterLanding(g, t, list, { world: wid, won, how: 'resolved' });
}

// ---------------------------------------------------------------- (piece 2) recruits: a vacant letter filled, raw
export function canRecruit(g, t, n = 1) {
  const v = t ? vacant(t).length : 0; if (!v) return { ok: false, why: 'The team is full.' };
  n = Math.max(1, Math.min(n, v)); const cost = n * VG.recruit.cost;
  if (g.credits.fed < cost) return { ok: false, why: 'Not enough credits.', cost, n, days: VG.recruit.days };
  return { ok: true, cost, n, days: VG.recruit.days };
}
// n recruits for the first vacant letters, or one for `letter`
export function recruit(g, teamId, n = 1, letter = null) {
  const t = g.teams.find((x) => x.id === teamId); if (!t || (letter && !vacant(t).includes(letter))) return false;
  const q = canRecruit(g, t, letter ? 1 : n); if (!q.ok) return false;
  g.credits.fed -= q.cost;
  for (const L of letter ? [letter] : vacant(t).slice(0, q.n)) { const m = member(g, L, 0, t); m.due = VG.recruit.days; t.members.push(m); }
  t.members.sort((a, b) => a.letter.localeCompare(b.letter));
  return true;
}

// ---------------------------------------------------------------- names, yours to change
const clean = (s, max) => String(s || '').replace(/[^\p{L}\p{N} \-.'#]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
export function rename(g, teamId, memberId, name) {
  const t = g.teams.find((x) => x.id === teamId); if (!t) return false;
  if (memberId == null) { const v = clean(name, 16); if (!v) return false; t.name = v; return true; }
  const m = t.members.find((x) => x.id === memberId); if (!m) return false;
  const v = clean(name, 22); if (!v) return false; m.name = v; return true;
}
