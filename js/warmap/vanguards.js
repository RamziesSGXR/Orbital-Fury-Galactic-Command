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
//   g.wall   [{ name, team, role, rank, world, day, cause }]: those not brought out, oldest first
//   g.vg     { rs, n, m }: the names' own random stream (so the war's own is untouched), and the teams and members counted
import { rand } from '../space/util.js';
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
const ISSUE = {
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
export const fitToFight = (m) => !(m.repair > 0);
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
  for (const t of g.teams) for (const m of t.members) if (m.repair > 0 && (m.repair -= dt) <= 0) {
    m.repair = 0; g.note(`${m.name} (Team ${t.n} ${t.name}) is out of repair and fit to fight.`, { tone: 'good', kind: 'vanguard' });
  }
}

// ---------------------------------------------------------------- names, yours to change
const clean = (s, max) => String(s || '').replace(/[^\p{L}\p{N} \-.'#]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
export function rename(g, teamId, memberId, name) {
  const t = g.teams.find((x) => x.id === teamId); if (!t) return false;
  if (memberId == null) { const v = clean(name, 16); if (!v) return false; t.name = v; return true; }
  const m = t.members.find((x) => x.id === memberId); if (!m) return false;
  const v = clean(name, 22); if (!v) return false; m.name = v; return true;
}
