// THE VANGUARDS SCREEN (docs/CAMPAIGN.md step 4; Ramzies chose the look from the mock-ups, 30 November 2026): over the
// paused map, opened with V or the VANGUARDS readout on the top strip. TEAMS: a team's five, each a card (letter, figure,
// name, role, rank, gear, fit or in repair), and the one picked in full below (record, gear, scars); the team's name and
// each member's are yours to change. MEMORIAL WALL: those not brought out.
// (piece 2) A letter with nobody in it is a vacant card with RECRUIT on it; a recruit on the way shows when they arrive.
// (piece 3) Under the team's line, its orders: aboard another fleet in the same orbit, onto the ground, off in its own boat
// (then a world clicked on the map); and RAISE A TEAM when the fleet gives you room for one.
// (piece 4) ARMOURY: a member picked at the top; their five slots and what it all adds up to on the left; the shelf for the
// slot picked on the right (what each item does, its maker, the clearance and the price, FIT or BUY · FIT), the items that
// change the role saying so. Fitted only at a world of ours.
// Plain HTML strings from the war's state, as js/warmap/panels.js; the mode puts it on screen and takes the clicks.
import { VG, GEAR, ARMOURY } from './config.js';
import { LETTERS, SLOT_NAME, DEALS, roleName, roleOf, rankOf, gearOf, fitToFight, whereOf, teamSlots, nextSlotAt, vacant, issueRole, canRecruit, tripEta, canRaiseTeam, helpOf,
  shelfOf, canFit, canFitHere, inStores, roleWith, fxOf, rankWords } from './vanguards.js';
import { fxLines } from '../core/roster.js';
import { esc, days } from './panels.js';
import { warName } from '../core/front.js';     // (the war named by its enemies: the hub's, one wording for HOME and here)

const up = (s) => esc(String(s || '').toUpperCase());
const dayOf = (d) => Math.floor(d || 0) + 1;
// where a team is, in words: "Aboard the 1st Fleet at Solace", "With the 2nd Fleet, on the way to Kessa", "At Solace"
export function whereWords(g, t) {
  const W = whereOf(g, t);
  if (W.fleet) return W.world != null ? `Aboard the ${W.fleet.name} at ${g.W(W.world).name}` : `Aboard the ${W.fleet.name}, on the way to ${g.W(g.goal(W.fleet)).name}`;
  if (W.trip) return `In its own boat to ${g.W(W.trip.goal).name}, ${days(tripEta(g, t))}`;
  return W.world != null ? `On the ground at ${g.W(W.world).name}` : 'Nowhere';
}
const fitCount = (t) => t.members.filter(fitToFight).length;
const slotsOf = (t) => LETTERS.slice(0, VG.size).map((L) => t.members.find((m) => m.letter === L) || L);
const pips = (t) => `<span class="vg-pips">${slotsOf(t).map((m) => `<i class="${typeof m === 'string' ? 'v' : fitToFight(m) ? '' : 'w'}"></i>`).join('')}</span>`;
const dd = (d) => (d < 0.95 ? '<1' : Math.round(d));

function card(m, on, art) {
  const R = rankOf(m), fit = fitToFight(m), G = gearOf(m), w = G.find((x) => x.slot === 'weapon'), a = G.find((x) => x.slot === 'armour'), tl = G.find((x) => x.slot === 'tool' || x.slot === 'implant');
  const scars = m.scars.length ? `${m.scars.length} scar${m.scars.length > 1 ? 's' : ''}` : 'no scars';
  const st = fit ? 'FIT' : m.due > 0 ? `ARRIVES ${dd(m.due)}D` : `REPAIR ${dd(m.repair)}D`;
  return `<button class="vg-mem${on ? ' on' : ''}${fit ? '' : m.due > 0 ? ' due' : ' wnd'}" data-vg="pick" data-m="${m.id}"><span class="l">${m.letter}</span><span class="st${fit ? '' : ' w'}">${st}</span>
    <span class="fig">${art ? `<img src="${art}" alt="">` : ''}</span><b class="n">${up(m.name)}</b><em class="r">${up(roleName(m))}</em>
    <span class="rk">${up(R.name)}<i class="bar"><u style="width:${Math.round(R.prog * 100)}%"></u></i></span>
    <span class="g">${esc([w && w.name, a && a.name].filter(Boolean).join(' · '))}<br>${esc(tl ? tl.name : 'No implants')} · ${scars}</span></button>`;
}

// a letter with nobody in it: the role it is issued for, and RECRUIT
function vacantCard(g, t, L) {
  const q = canRecruit(g, t, 1);
  return `<div class="vg-mem vac"><span class="l">${L}</span><span class="st v">VACANT</span><span class="fig"></span><b class="n">—</b><em class="r">${up(issueRole(L))}</em>
    <span class="g">Raw recruits, standard issue: ${VG.recruit.days} days to arrive.</span>
    <button class="plate btn sm" data-vg="recruit" data-l="${L}" ${q.ok ? '' : `disabled title="${esc(q.why)}"`}>RECRUIT · ${VG.recruit.cost} CR</button></div>`;
}

function detail(t, m) {
  if (!m) return `<div class="vg-det wiped"><p>Team ${t.n} ${esc(t.name)} has nobody left in it. Its name stands; recruits can fill it again.</p></div>`;
  const R = rankOf(m), G = gearOf(m);
  const rec = m.fights ? `${m.fights} fight${m.fights > 1 ? 's' : ''} · ${m.kills} kill${m.kills === 1 ? '' : 's'}` : 'no fights yet';
  const downs = m.downs === 1 ? 'Downed once, and brought out. ' : m.downs ? `Downed ${m.downs === 2 ? 'twice' : m.downs + ' times'}, brought out every time. ` : '';
  const repair = fitToFight(m) ? '' : m.due > 0 ? `<p class="vg-rep">A recruit on the way: ${esc(days(m.due))} until they arrive.</p>` : `<p class="vg-rep">In repair: ${esc(days(m.repair))} to go.</p>`;
  return `<div class="vg-det"><div><h4>${m.letter} · ${up(roleName(m))}</h4>
      <label class="vg-name"><input data-vg="mname" data-m="${m.id}" value="${esc(m.name)}" maxlength="22" spellcheck="false" aria-label="Member ${m.letter}'s name"><i>✎</i></label>
      <p class="vg-rec">${up(R.name)}${R.next ? ` · ${Math.round(R.prog * 100)}% TO ${up(R.next)}` : ''} · ${up(rec)}</p>
      <p>${esc(downs)}Signed on day ${dayOf(m.joined)}. ${esc(DEALS[m.deal % DEALS.length])}</p>${repair}</div>
    <div><h4>FITTED</h4><ul>${G.map((x) => `<li><b>${esc(x.name)}</b><i>${SLOT_NAME[x.slot]}</i></li>`).join('')}${G.some((x) => x.slot === 'implant') ? '' : '<li class="nil">No implants</li>'}</ul></div>
    <div><h4>SCARS</h4>${m.scars.length ? `<ul>${m.scars.map((s) => `<li><b>${esc(s.text)}</b><i>${up(s.world)} · DAY ${dayOf(s.day)}</i></li>`).join('')}</ul><p class="vg-q">Repaired at the Federation's expense. The Federation thanks you for your patience.</p>` : '<p class="nil">None yet. The frame is under warranty.</p>'}</div></div>`;
}

// (piece 3) the team's orders where it is
function orders(g, t) {
  const W = whereOf(g, t), here = W.world, busy = here != null && g.battles.some((b) => b.world === here), off = busy ? ' disabled title="A battle is waiting there."' : '';
  if (W.trip) return `<div class="vg-move"><i>ORDERS</i><span>In its own boat: ${esc(days(tripEta(g, t)))} to ${esc(g.W(W.trip.goal).name)}. It goes aboard a fleet of ours resting there, or stays on the ground of a world of ours.</span></div>`;
  if (here == null) return `<div class="vg-move"><i>ORDERS</i><span>Its fleet is between worlds.</span></div>`;
  const w = g.W(here), fleets = g.fleetsAt('fed', here).filter((f) => f.id !== t.fleet && f.guard == null);
  const b = [...fleets.map((f) => `<button class="plate btn sm" data-vg="board" data-f="${f.id}"${off}>${W.fleet ? 'TO' : 'BOARD'} THE ${up(f.name)}</button>`)];
  if (W.fleet && w.owner === 'fed') b.push(`<button class="plate btn sm" data-vg="disembark"${off}>ONTO THE GROUND AT ${up(w.name)}</button>`);
  if (t.members.length) b.push(`<button class="plate btn sm" data-vg="send"${off}>SEND IN ITS OWN BOAT ›</button>`);
  const help = !W.fleet && w.owner === 'fed' && helpOf(g, here) > 1 ? `<span>Helping here: building ${Math.round((VG.help.build - 1) * 100)}% faster; holding it with the garrison.</span>` : '';
  return `<div class="vg-move"><i>ORDERS</i>${b.join('')}${help}</div>`;
}

function teamsTab(g, ui, art) {
  const t = g.teams.find((x) => x.id === ui.team) || g.teams[0]; if (!t) return '<p class="nil">No teams.</p>';
  const m = t.members.find((x) => x.id === ui.pick) || t.members[0], n = fitCount(t), rep = t.members.filter((x) => x.repair > 0).length, due = t.members.filter((x) => x.due > 0).length, vac = vacant(t), all = canRecruit(g, t, vac.length);
  const rq = canRaiseTeam(g), raise = g.teams.length < teamSlots(g) ? `<button class="plate btn sm vg-raise" data-vg="raise" ${rq.ok ? '' : `disabled title="${esc(rq.why)}"`}>RAISE TEAM ${g.teams.length + 1} · ${rq.cost} CR</button>` : '';
  const many = g.teams.length > 1 || raise ? `<div class="vg-tsel">${g.teams.length > 1 ? g.teams.map((x) => `<button class="${x === t ? 'on' : ''}" data-vg="team" data-t="${x.id}">${x.n} ${up(x.name)}${pips(x)}</button>`).join('') : ''}${raise}</div>` : '';
  const slots = teamSlots(g), used = g.used('fed');
  const rule = `One team for every ${VG.teams.perCap} points of ships in service (${used} now)${slots <= g.teams.length ? `: another at ${nextSlotAt(g)}` : `: room for ${slots - g.teams.length} more`}.`;
  return `${many}<div class="vg-team">${pips(t)}<b>TEAM ${t.n}</b><label class="vg-tname"><input data-vg="tname" data-t="${t.id}" value="${esc(t.name)}" maxlength="16" spellcheck="false" aria-label="Team ${t.n}'s name"><i>✎</i></label>
      <span class="vg-where">${esc(whereWords(g, t))} · ${n} fit${rep ? ` · ${rep} in repair` : ''}${due ? ` · ${due} on the way` : ''}${vac.length ? ` · ${vac.length} vacant` : ''}</span>
      ${vac.length > 1 ? `<button class="plate btn sm" data-vg="recruit" data-n="${vac.length}" ${all.ok ? '' : `disabled title="${esc(all.why)}"`}>RECRUIT ${vac.length} · ${vac.length * VG.recruit.cost} CR</button>` : ''}<button class="plate btn sm" data-vg="rename">RENAME</button></div>
    ${orders(g, t)}
    <div class="vg-row">${slotsOf(t).map((x) => (typeof x === 'string' ? vacantCard(g, t, x) : card(x, x === m, art && art[x.repair > 0 ? 'rep' : 'fit']))).join('')}</div>
    ${detail(t, m)}
    <div class="vg-foot"><span>${esc(rule)} Downed and brought out: ${VG.repair.days} days in repair and ${VG.repair.cost} CR, at least. Not brought out: the memorial wall.</span><span>V OPENS AND CLOSES THIS</span></div>`;
}

// (piece 4) the armoury
const MAKES = { rifle: 'MAKES A RIFLEMAN', gunner: 'MAKES HEAVY WEAPONS', medic: 'MAKES A MEDIC', sapper: 'MAKES AN ENGINEER', marksman: 'MAKES A MARKSMAN' };
const CATS = [['weapon', 'WEAPONS'], ['armour', 'ARMOUR'], ['tool', 'TOOLS'], ['implant', 'IMPLANTS']];
const fxWords = (fx, n = 4) => fxLines(fx || {}).slice(0, n).map(([s]) => s).join(' · ');
const cr = (n) => Math.floor(n).toLocaleString('en-US');
function chip(m, on) {
  const st = m.due > 0 ? `ARRIVES ${dd(m.due)}D` : m.repair > 0 ? `${up(roleName(m))} · REPAIR` : up(roleName(m));
  return `<button class="${on ? 'on' : ''}${m.due > 0 ? ' due' : ''}" data-vg="pick" data-m="${m.id}"><i>${m.letter}</i><span><b>${up(m.name)}</b><small>${st}</small></span></button>`;
}
function slotRow(slot, id, on, ix = 0) {
  const G = id && GEAR[id], kind = !G ? '' : slot === 'implant' ? 'FOR GOOD' : G.cost > 0 ? esc(G.maker.toUpperCase()) : 'ISSUE';
  return `<button class="am-slot${on ? ' on' : ''}${G ? '' : ' nil'}" data-vg="slot" data-s="${slot}"${slot === 'implant' ? ` data-x="${ix}"` : ''}><i>${SLOT_NAME[slot]}</i><b>${G ? esc(G.name) : slot === 'implant' ? 'Empty' : 'None'}</b><small>${kind}</small></button>`;
}
function shelfRow(g, t, m, id, slot) {
  const G = id ? GEAR[id] : null, k = m.kit, q = canFit(g, t, m, id, slot), now = roleOf(m), after = roleWith(m, id, slot);
  const fitted = slot === 'implant' ? (k.implants || []).includes(id) : (k[slot] || null) === (id || null), locked = !!G && G.clear > g.clear.fed, n = G ? inStores(g, id) : 0;
  const tag = after !== now ? `<span class="tag chg">${MAKES[after]}</span>` : G && G.role && G.role !== 'rifle' ? `<span class="tag">${MAKES[G.role]}</span>` : '';
  const price = !G ? 'TAKE IT OFF<b>—</b>' : G.cost === 0 ? 'ISSUE<b>FREE</b>' : n > 0 ? `IN THE STORES ×${n}<b>FREE</b>` : `CLEARANCE ${G.clear}<b>${cr(G.cost)} CR</b>`;
  const act = fitted ? '<span class="act">FITTED</span>' : locked ? '<span class="act">LOCKED</span>'
    : `<button class="act${q.ok && q.cost > 0 ? ' go' : ''}" data-vg="fit" data-i="${id || ''}" data-s="${slot}" ${q.ok ? '' : `disabled title="${esc(q.why)}"`}>${G && G.cost > 0 && !n ? 'BUY · FIT' : 'FIT'}</button>`;
  const line = G ? fxWords(G.fx) || G.line : 'Hands free: the loadout decides the role from the weapon.';
  return `<div class="am-item${fitted ? ' fitted' : ''}${locked ? ' lock' : ''}"${G ? ` title="${esc(`${G.line} (${G.maker})`)}"` : ''}><div><b>${G ? esc(G.name) : 'No tool'}${G ? `<em>${esc(G.maker.toUpperCase())}</em>` : ''}</b>${tag}<div class="fx">${esc(line)}</div></div><div class="price">${price}</div>${act}</div>`;
}
function armouryTab(g, ui, art) {
  const t = g.teams.find((x) => x.id === ui.team) || g.teams[0]; if (!t) return '<p class="nil">No teams.</p>';
  const m = t.members.find((x) => x.id === ui.pick) || t.members[0], here = canFitHere(g, t), slot = CATS.some(([s]) => s === ui.slot) ? ui.slot : 'weapon';
  const many = g.teams.length > 1 ? `<div class="vg-tsel">${g.teams.map((x) => `<button class="${x === t ? 'on' : ''}" data-vg="team" data-t="${x.id}">${x.n} ${up(x.name)}${pips(x)}</button>`).join('')}</div>` : '';
  const ctx = `<div class="am-ctx"><b class="t">TEAM ${t.n} · ${up(t.name)}</b><span>${esc(whereWords(g, t))} · <span class="${here.ok ? 'ok' : 'no'}">${here.ok ? 'a world of ours: fitting here' : esc(here.why)}</span></span>
    <div class="cr"><span>CLEARANCE<b>${g.clear.fed}</b></span><span>THE WAR'S CREDITS<b>${cr(g.credits.fed)}</b></span></div></div>`;
  const chips = `<div class="am-mem">${slotsOf(t).map((x) => (typeof x === 'string' ? `<div class="vac"><i>${x}</i><span><b>VACANT</b><small>RECRUIT ON TEAMS</small></span></div>` : chip(x, x === m))).join('')}</div>`;
  if (!m) return `${many}${ctx}${chips}<div class="vg-det wiped"><p>Team ${t.n} ${esc(t.name)} has nobody left to fit. Recruits can fill it again: TEAMS.</p></div>`;
  const R = rankOf(m), k = m.kit, imp = k.implants || [], adds = fxLines(fxOf(m));
  const who = `<div class="am-who">${art && art.fit ? `<img src="${m.repair > 0 && art.rep ? art.rep : art.fit}" alt="">` : '<span class="img"></span>'}
      <div class="nm">${up(m.name)}</div><div class="role">${up(roleName(m))} <i>by the loadout</i></div>
      <div class="rank"><b>${up(R.name)}</b>${R.next ? ` · ${Math.round(R.prog * 100)}% to ${esc(R.next.toLowerCase())}` : ''}<br>${esc(rankWords(R.i))}</div>
      <div class="am-slots">${slotRow('weapon', k.weapon, slot === 'weapon')}${slotRow('armour', k.armour, slot === 'armour')}${slotRow('tool', k.tool, slot === 'tool')}${Array.from({ length: ARMOURY.implants }, (_, i) => slotRow('implant', imp[i], slot === 'implant' && i === (imp.length < ARMOURY.implants ? imp.length : ARMOURY.implants - 1), i)).join('')}</div>
      <div class="am-adds"><h4>WHAT IT ADDS UP TO</h4>${adds.length ? `<ul>${adds.map(([s, good]) => `<li class="${good ? '' : 'dn'}">${esc(s)}</li>`).join('')}</ul>` : '<p>The standard frame, as issued: nothing added.</p>'}</div></div>`;
  const ids = shelfOf(slot), rows = [...(slot === 'tool' ? [null] : []), ...ids].map((id) => shelfRow(g, t, m, id, slot)).join('');
  const shelf = `<div class="am-shelf"><div class="am-cats">${CATS.map(([s, n]) => `<button class="${s === slot ? 'on' : ''}" data-vg="slot" data-s="${s}">${n}</button>`).join('')}</div>
      ${slot === 'implant' ? `<p class="am-note">${imp.length >= ARMOURY.implants ? 'Both implant slots are taken, for good.' : `Fitted for good: ${ARMOURY.implants - imp.length} slot${ARMOURY.implants - imp.length > 1 ? 's' : ''} left.`}</p>` : ''}${rows}</div>`;
  return `${many}${ctx}${chips}<div class="am-main">${who}${shelf}</div>
    <div class="am-foot"><span>Bought with the war's credits, fitted at a world of ours. The loadout makes the role. Taken off, it goes into the stores; implants stay for good. A member not brought out is lost with what they carried.</span><span>All items carry the maker's warranty. The warranty does not cover combat.</span></div>`;
}

function wallTab(g, company) {
  const list = g.wall;     // in the order they were lost, as names are cut
  const names = list.length ? list.map((x) => `<div class="nm"><b>${up(x.name)}</b><span>Team ${x.team} · ${esc(x.role || 'Vanguard')} · ${esc(x.rank)}</span><span>${esc(x.cause || 'Lost')} at <i>${esc(x.world)}</i> · day ${dayOf(x.day)}</span></div>`).join('')
    : '<p class="vg-none">No names yet. Bring them all out, and keep it that way.</p>';
  return `<div class="vg-wall"><h3>THEY WERE NOT BROUGHT OUT</h3><div class="sub">${up(warName(g))} · ${up(company)}, FOR THE FEDERATION</div><div class="names">${names}</div>
    <div class="plaque">Their contracts are concluded. Benefits have been paid to the next of kin or, in their absence, to the Federation.</div></div>`;
}

// the screen: ui = { tab: 'teams'|'wall', team, pick }; art = { fit, rep } the figures' pictures (data URLs), if drawn
export function vgHtml(g, ui, art, company = 'The Command') {
  const tab = ['wall', 'armoury'].includes(ui.tab) ? ui.tab : 'teams', stores = Object.values(g.stores || {}).reduce((s, n) => s + n, 0);
  return `<div class="plate vg-pan"><div class="vg-head"><h2>VANGUARDS</h2><nav class="vg-tabs">
      <button class="${tab === 'teams' ? 'on' : ''}" data-vg="tab" data-k="teams">TEAMS <small>${g.teams.length} / ${Math.max(g.teams.length, teamSlots(g))}</small></button>
      <button class="${tab === 'armoury' ? 'on' : ''}" data-vg="tab" data-k="armoury" title="Weapons, armour, tools and implants, bought with the war's credits and fitted at a world of ours">ARMOURY${stores ? ` <small>${stores} IN THE STORES</small>` : ''}</button>
      <button class="${tab === 'wall' ? 'on' : ''}" data-vg="tab" data-k="wall">MEMORIAL WALL <small>${g.wall.length}</small></button></nav>
      <button class="wm-x" data-vg="close" aria-label="Close">×</button></div>
    ${tab === 'wall' ? wallTab(g, company) : tab === 'armoury' ? armouryTab(g, ui, art) : teamsTab(g, ui, art)}</div>`;
}
