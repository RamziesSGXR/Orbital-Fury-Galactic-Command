// THE WAR MAP'S PANELS (docs/vision/war-map.md section 4 and img/war-map/layout.svg): what's coming on the left, one list
// in time order; the world panel on the right (ORBIT and GROUND); the battle panel in the middle over the paused map;
// the ticker along the bottom (the story: every fact in it is also somewhere plain). And the marks over the board: each
// world's name and owner in its side's shape, fleets with their counts, the enemies' countdowns, a battle waiting.
// (step 5) Any of the enemies: each in its own colour and shape (a block for the Foundry, a blob for the Molt, a blade for
// the Talon), named by its own words (SIDE in config.js).
// Plain HTML strings from the war's state; the mode (js/modes/warmap.js) puts them on screen and takes the clicks.
import { SHIPS } from '../space/config.js';
import { SIDE, NONE, TYPES, BONUS, STATION, CAP, BUILD_DAYS, GROUND, GROUND_LIST, CLASSES, TROOPS, CLEARANCE, MOLT, PACIFY, GUARD, STYPE } from './config.js';
import { countWords, shipName, theName, adjOf } from './sim.js';
import { teamsWith, fitToFight, teamsAt, fitOf, tripEta, helpOf } from './vanguards.js';
import { VG, radiusOf, orbitOf } from './config.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SHAPE_SVG = {
  shield: '<path d="M2 2 H20 V11 C20 17 11 21 11 21 C11 21 2 17 2 11 Z"/>',
  block: '<rect x="2" y="2" width="18" height="18"/>',
  blob: '<path d="M11 2 C18 2 21 7 20 12 C19 18 14 21 9 20 C4 19 1 14 2 9 C3 4 6 2 11 2 Z"/>',
  blade: '<path d="M11 1 L20 11 L11 21 L2 11 Z"/>',
  none: '<circle cx="11" cy="11" r="8"/>',
};
const Cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const keyOf = (w) => SIDE[w.keyOf || 'foundry'];
const STATION_SVG = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2.5 18.4 6.75 18.4 15.25 11 19.5 3.6 15.25 3.6 6.75Z"/><circle cx="11" cy="11" r="3"/></svg>';     // (a station on the board: a hexagon, its hub)
export const shape = (side, cls = '') => `<svg class="wm-sh ${side || 'none'} ${cls}" viewBox="0 0 22 22">${SHAPE_SVG[side ? SIDE[side].shape : 'none']}</svg>`;
export const days = (d) => (d < 0.95 ? 'under a day' : `${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'}`);
const dShort = (d) => (d < 0.95 ? '<1d' : `${Math.round(d)}d`);
const ownerName = (o) => (o ? SIDE[o].name : NONE.name);
const KEYS = { corvette: '1', frigate: '2', transport: '3', destroyer: '4', cruiser: '5', carrier: '6' };     // (FEEDBACK.md: the tools on 1 to 9, nothing on W A S D)
export const YARD_KEYS = Object.fromEntries(Object.entries(KEYS).map(([c, k]) => [k.toLowerCase(), c]));

// ---------------------------------------------------------------- the top strip's numbers
export function stats(g) {
  const inc = Math.round(g.income('fed')), used = g.used('fed'), cap = g.cap('fed');
  return [{ k: `CREDITS +${inc} A DAY`, v: Math.floor(g.credits.fed).toLocaleString('en-US'), tone: g.credits.fed < 0 ? 'r' : '' }, { k: 'FLEET CAP', v: `${used}/${cap}`, tone: used >= cap ? 'a' : '' },
    { k: 'CLEARANCE', v: `${g.clear.fed}${g.research ? ' ↑' : ''}`, act: 'clearance', title: 'Clearance: research, and what each level opens (C)' }, ...vgStat(g), { k: 'DAY', v: String(Math.floor(g.day) + 1) }];
}
// (step 4) the Vanguards: members fit of all of them (amber with any in repair); it opens their screen
function vgStat(g) {
  if (!g.teams || !g.teams.length) return [];
  const all = g.teams.flatMap((t) => t.members), fit = all.filter(fitToFight).length;
  return [{ k: 'VANGUARDS', v: `${fit}/${all.length}`, tone: fit < all.length ? 'a' : '', act: 'vanguards', title: 'Your Vanguard teams and the memorial wall (V)' }];
}
// (step 4) a team's line on its fleet's card, or at a world: its name and who is fit; it opens the Vanguards screen
const teamLine = (t, at = '') => { const n = t.members.filter(fitToFight).length; return `<button class="wm-vgl" data-act="vanguards" data-t="${t.id}"><b>V</b>Team ${t.n} ${esc(t.name)}${at} <small>${n} of ${t.members.length} fit</small></button>`; };

// ---------------------------------------------------------------- what's coming: one list, in time order
export function listItems(g) {
  const out = [];
  for (const b of g.battles) {
    const w = g.W(b.world);
    out.push({ cls: 'act', world: w.id, battle: b.id, when: 'NOW', head: b.kind === 'land' ? (b.rise ? `The Molt rising at ${w.name}` : `Landing at ${w.name}`) : b.raid ? `Raid at ${w.name}` : `Battle at ${w.name}`, text: b.kind === 'land' ? (b.attacker === 'fed' ? 'Your troops are ready to go down.' : `${Cap(theName(b.foe))} ${b.rise ? 'is coming up out of the ground' : 'is landing'}. Defend it.`) : b.raid ? `${adjOf(b.foe)} raiders on the station: ${g.shipsAt(b.foe, w.id).length} ships.` : `Your ${g.shipsAt('fed', w.id).length} against ${theName(b.foe)}'s ${g.shipsAt(b.foe, w.id).length}.` });
  }
  for (const w of g.worlds) if (w.owner && w.owner !== 'fed' && g.shipsAt('fed', w.id).length && g.canLand(w.id).ok) out.push({ cls: 'act', world: w.id, land: w.id, when: 'READY', head: `Land at ${w.name}`, text: `Orbit is ours and ${g.troopsOf(g.shipsAt('fed', w.id)).toFixed(1)} companies are aboard.` });
  for (const t of g.threats()) {
    const w = g.W(t.to), f = g.F(t.fleet);
    out.push({ cls: `${t.mine ? 'foe' : 'foe dim'} ${t.side}`, world: t.to, fleet: t.fleet, when: dShort(t.eta), eta: t.eta, head: `${adjOf(t.side)} ${f.raid && f.raid.stage === 'out' ? 'raiders' : 'fleet'} → ${w.name}`, text: `${countWords(f.ships.map((s) => s.key))}${t.mine ? ` · arrives in ${days(t.eta)}` : ''}` });
  }
  // (step 5) the Molt's infestation on worlds of ours: when it rises, at the pace it is going
  for (const w of g.worlds) if (w.owner === 'fed' && w.blight > 0) { const e = g.blightEta(w); if (e < Infinity) out.push({ cls: 'foe molt', world: w.id, when: dShort(e), eta: e, head: `The Molt → ${w.name}`, text: `infested ${Math.round(w.blight * 100)}%: garrison it` }); }
  // (the world's situation) a site cleared on a world of ours not yet pacified
  for (const w of g.worlds) if (w.owner === 'fed' && w.held > 0) { const e = g.sweepEta(w); if (e < Infinity) out.push({ cls: 'build', world: w.id, when: dShort(e), eta: e, head: `A site cleared on ${w.name}`, text: `${w.held} held by ${theName(w.heldBy)}'s remnants` }); }
  for (const t of g.teams || []) if (t.trip) { const e = tripEta(g, t), w = g.W(t.trip.goal); out.push({ cls: 'own', world: w.id, when: dShort(e), eta: e, head: `Team ${t.n} ${t.name} → ${w.name}`, text: 'in its own boat' }); }     // (step 4, piece 3)
  for (const f of g.fleets) if (f.side === 'fed' && (f.lane || f.path.length)) { const w = g.W(g.goal(f)), e = g.eta(f); out.push({ cls: 'own', world: w.id, fleet: f.id, when: dShort(e), eta: e, head: `${f.name} → ${w.name}`, text: `${f.ships.length} ship${f.ships.length === 1 ? '' : 's'}` }); }
  for (const w of g.worlds) if (w.owner === 'fed') {
    if (w.claim) continue;
    if (w.yard.length) out.push({ cls: 'build', world: w.id, when: dShort(w.yard[0].left), eta: w.yard[0].left, head: `${shipName(w.yard[0].key)} at ${w.name}`, text: w.yard.length > 1 ? `then ${w.yard.length - 1} more` : 'in the yard' });
    if (w.sBuild) out.push({ cls: 'build', world: w.id, when: dShort(w.sBuild.left), eta: w.sBuild.left, head: `Station level ${w.sBuild.to} at ${w.name}`, text: 'being raised' });
    if (w.gBuild) out.push({ cls: 'build', world: w.id, when: dShort(w.gBuild.left), eta: w.gBuild.left, head: `${GROUND[w.gBuild.kind].name} at ${w.name}`, text: 'being built' });
  }
  if (g.research) { const r = g.labRate('fed'), e = r > 0 ? g.research.left / r : Infinity; out.push({ cls: 'build', world: g.capitalOf('fed').id, research: 1, when: r > 0 ? dShort(e) : '—', eta: r > 0 ? e : 999, head: `Clearance ${g.research.to}`, text: r > 0 ? `research at ${g.labs('fed')} lab${g.labs('fed') > 1 ? 's' : ''}` : 'stopped: no lab' }); }
  for (const w of g.worlds) if (w.claim && w.claim.side === 'fed') out.push({ cls: 'own', world: w.id, when: dShort(TROOPS.claim - w.claim.t), eta: TROOPS.claim - w.claim.t, head: `Claiming ${w.name}`, text: 'Troops are going down.' });
    else if (w.claim && g.visible(w.id)) out.push({ cls: `foe ${w.claim.side}`, world: w.id, when: dShort(TROOPS.claim - w.claim.t), eta: TROOPS.claim - w.claim.t, head: `${adjOf(w.claim.side)} claiming ${w.name}`, text: 'Get there first, and they must fight for it.' });
  const now = out.filter((x) => x.eta == null), later = out.filter((x) => x.eta != null).sort((a, b) => a.eta - b.eta);
  return [...now, ...later];
}
// (December 2026, a clear screen: docs/BEST-PRACTICES.md section 2) only the first few coming (lim) and the last four that happened;
// MORE opens the rest
export function listHtml(g, sel, lim = 99) {
  const all = listItems(g), items = all.slice(0, lim), more = all.length - items.length, log = g.log.slice(lim < 99 ? -4 : -7).reverse();
  return `<h3>WHAT'S COMING</h3>${items.length ? items.map((x) => `<button class="wm-li ${x.cls}${sel === x.world ? ' on' : ''}" data-world="${x.world}"${x.battle != null ? ` data-battle="${x.battle}"` : ''}${x.land != null ? ` data-land="${x.land}"` : ''}><i>${esc(x.when)}</i><b>${esc(x.head)}</b><span>${esc(x.text)}</span></button>`).join('') : '<p class="dim">Nothing on its way. Send a fleet, or queue a ship at a station.</p>'}${more > 0 ? `<button class="wm-more" data-act="more">+${more} MORE</button>` : lim >= 99 && all.length > 6 ? '<button class="wm-more" data-act="more">FEWER</button>' : ''}
    <h3 class="sub">WHAT HAPPENED</h3>${log.map((l) => `<button class="wm-lg ${l.tone}" ${l.world != null ? `data-world="${l.world}"` : ''}><i>DAY ${Math.floor(l.day) + 1}</i>${esc(l.text)}</button>`).join('')}`;
}

// ---------------------------------------------------------------- the world panel
const hullBar = (h) => `<i class="wm-hb"><u style="width:${Math.round(Math.max(0, Math.min(1, h)) * 100)}%" class="${h < 0.35 ? 'r' : h < 0.65 ? 'a' : ''}"></u></i>`;
function fleetCard(g, f, ui) {
  const mine = f.side === 'fed', on = ui.fleet === f.id, tr = g.troopsOf(f.ships);
  const where = f.lane ? `on the way to ${g.W(g.goal(f)).name}, ${days(g.eta(f))}` : f.path.length ? `leaving for ${g.W(g.goal(f)).name}` : 'in orbit';
  let h = `<div class="wm-fl${on ? ' on' : ''} ${f.side}" data-fleet="${f.id}"><div class="hd">${shape(f.side)}<b>${esc(mine ? f.name : `${adjOf(f.side)} ${f.name}`)}${mine && f.hon ? ` <span class="wm-hon" title="${esc(`${f.hon} battle${f.hon === 1 ? '' : 's'} won: ${(f.honours || []).join(', ')}`)}">★${f.hon}</span>` : ''}</b><small>${f.ships.length} ship${f.ships.length === 1 ? '' : 's'}${tr > 0.05 ? ` · ${tr.toFixed(1)} companies aboard` : ''} · ${esc(where)}</small></div>`;
  if (mine && g.teams) h += teamsWith(g, f.id).map((t) => teamLine(t, ' aboard')).join('');
  // (the station's guide) a station's guard: its own, built by itself; it stays with the station
  if (f.guard != null) return h + `<p class="dim sm">The station's own guard: it builds itself a ship every ${GUARD.every} days while the orbit is clear, and stays with the station.</p>${on ? `<div class="wm-ships">${f.ships.map((s) => `<label class="wm-sr"><span>${esc(shipName(s.key))}</span>${hullBar(s.hull)}</label>`).join('')}</div>` : ''}</div>`;
  if (mine && on) {     // (the orders first, then the ships: SEND was below the panel's fold)
    h += `<div class="row"><button class="plate btn sm${ui.tool === 'send' ? ' on' : ''}" data-act="send">SEND <kbd>M</kbd></button><button class="plate btn sm" data-act="split" ${ui.pick && ui.pick.size && ui.pick.size < f.ships.length && f.at != null ? '' : 'disabled'}>SPLIT OFF</button>${f.at != null && g.fleetsAt('fed', f.at).filter((x) => x.guard == null).length > 1 ? '<button class="plate btn sm" data-act="merge">JOIN THE OTHERS</button>' : ''}${f.lane || f.path.length ? '<button class="plate btn sm" data-act="stop">STOP</button>' : ''}</div>
      <div class="wm-ships">${f.ships.map((s, i) => `<label class="wm-sr"><input type="checkbox" data-pick="${i}" ${ui.pick && ui.pick.has(i) ? 'checked' : ''}><span>${esc(shipName(s.key))}</span>${hullBar(s.hull)}${TROOPS.carry[s.key] ? `<small>${(s.troops || 0).toFixed(1)}</small>` : ''}</label>`).join('')}</div>`;
  } else if (!mine) h += `<p class="dim sm">${esc(countWords(f.ships.map((s) => s.key)))}</p>`;
  return h + '</div>';
}
export function worldHtml(g, id, ui) {
  const w = g.W(id), vis = g.visible(id), owner = vis ? w.owner : w.seen ? w.seen.owner : null, mine = w.owner === 'fed', T = TYPES[w.type];
  const bonus = w.bonus ? `<span class="wm-bonus" title="${esc(BONUS[w.bonus].text)}">${esc(BONUS[w.bonus].name.toUpperCase())}</span>` : '';
  let h = `<button class="wm-x" data-act="close" aria-label="Close">×</button><div class="wm-wh">${shape(owner, 'big')}<div><h2>${esc(w.name)}</h2><p>${esc(w.capital === owner && owner ? (owner === 'fed' ? 'Your capital' : `${Cap(theName(owner))}'s capital`) : ownerName(owner))} · ${esc(T.name)} · size ${w.size} ${bonus}</p>
    <p class="dim">${w.owner && vis ? `${mine ? '+' : ''}${Math.round(g.incomeOf(w))} credits a day${mine ? '' : ' to them'} · ` : ''}garrison ${vis ? Math.round(g.garrison(w)) : '?'}</p></div></div>`;
  // (December 2026: worlds carry their history) its last battles, won or lost, under its name
  if (w.hist && w.hist.length) h += `<p class="wm-hist">${w.hist.slice(0, 3).map((x) => `<span class="${x.won ? 'won' : 'lost'}" title="${esc(`Day ${x.d}: ${x.won ? 'won' : 'lost'}, against ${theName(x.foe)}`)}">${x.won ? '✓' : '✗'} ${x.k === 'space' ? 'BATTLE' : x.k === 'rise' ? 'RISING' : x.us ? 'OUR LANDING' : 'LANDING'} · DAY ${x.d}</span>`).join('')}</p>`;
  if (w.key) h += `<p class="wm-forge">${w.keyTaken ? `A ${esc(keyOf(w).key)}: its secrets are ours.` : `A ${esc(keyOf(w).key)}: take it, and what it holds raises your clearance at once.`}</p>`;
  if (!vis) return h + `<p class="wm-fog">${w.seen ? `Last seen on day ${Math.floor(w.seen.day) + 1}: ${esc(ownerName(w.seen.owner).toLowerCase())}${w.seen.foe ? `, ${w.seen.foe} ${esc(adjOf(w.seen.foeSide || 'foundry'))} ship${w.seen.foe === 1 ? '' : 's'} in orbit` : ''}.` : 'Never seen.'} Send a ship to look.</p>`;
  // (step 5) the Molt's infestation: how far it has got, and what stops it
  if (w.blight > 0.005 && w.owner !== 'molt') { const e = g.blightEta(w), gar = w.owner && g.garrisoned(w);
    h += `<p class="wm-blight molt">Infested by the Molt: ${Math.round(w.blight * 100)}%${gar ? ' · garrisoned: burning it out' : e < Infinity ? ` · it rises in ${esc(days(e))}` : ' · fading'}.${mine && !gar ? ' Garrison it: a barracks or defences on the ground, troops in orbit, or a Vanguard team.' : ''}</p>`; }
  else if (mine && g.foes.includes('molt') && g.moltNear(w) && g.garrisoned(w)) h += '<p class="dim sm wm-blight">Next to the Molt, and garrisoned: their infestation cannot take hold here.</p>';
  if (w.claim) h += `<p class="wm-claim">${w.claim.side === 'fed' ? 'Claiming it' : `${esc(Cap(theName(w.claim.side)))} is claiming it`}: ${Math.round(w.claim.t / TROOPS.claim * 100)}%</p>`;
  const land = mine ? null : g.canLand(id);
  if (land && land.ok && g.shipsAt('fed', id).length) h += `<button class="plate btn go wm-landb" data-act="land">LAND AT ${esc(w.name.toUpperCase())} <kbd>L</kbd><small>${land.troops.toFixed(1)} companies aboard against a garrison of ${Math.round(g.garrison(w))}</small></button>`;
  // ORBIT
  h += `<section class="wm-half"><h4>ORBIT</h4><p>${w.station ? `Station level ${w.station}${w.owner === 'fed' && w.stype ? `, a ${STYPE.names[w.stype]}${w.station >= 5 ? ` with ${STYPE.great.names[w.stype]}` : ''}` : ''}` : 'No station'}${w.sBuild ? ` · rising to ${w.sBuild.to}: ${days(w.sBuild.left)}` : ''}${mine ? ` · <span class="dim">${w.station * CAP.perStation} fleet cap</span>` : ''}</p>`;
  if (mine) {
    const q = g.canRaise(id), blk = g.hostileAt('fed', id).length, O = w.post && w.post.orbit;
    // a station you have played is grown in the station game (Ramzies, step 3); until then the map raises it with credits
    if (w.station >= 1) h += `<button class="plate btn sm wm-wide wm-open" data-act="post" data-kind="orbit"><span>OPEN THE STATION <kbd>O</kbd></span><small>${O ? `${esc(O.tier || '')} · as you left it on day ${Math.floor(O.day) + 1}` : 'the station game, on this world: its credits are the war’s'}</small></button>`;
    // (the station's guide, section 9 item 2) a new station is built for a job: a Shipyard, a Fortress or a Harbour
    if (!O && !w.station && !w.sBuild) h += `<p class="dim sm">BUILD A STATION · ${q.cost} CR · ${q.days} DAYS, built for:</p><div class="wm-stypes">${Object.entries(STYPE.names).map(([k, n]) => `<button class="plate btn sm" data-act="raise" data-type="${k}" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? STYPE.text[k] : q.why || '')}"><b>${n.toUpperCase()}</b><small>${esc(STYPE.text[k])}</small></button>`).join('')}</div>`;
    else if (!O && w.station < 5 && !w.sBuild) h += `<button class="plate btn sm wm-wide" data-act="raise" ${q.ok ? '' : 'disabled'} title="${esc(q.why || '')}">RAISE TO LEVEL ${q.to} · ${q.cost} CR · ${q.days} DAYS <kbd>R</kbd></button>`;
    else if (w.sBuild) h += `<button class="plate btn sm wm-wide" data-act="unraise">CANCEL THE STATION ${w.sBuild.refit ? `REFIT TO A ${STYPE.names[w.sBuild.stype].toUpperCase()}` : 'WORK'} (REFUND)</button>`;
    if (w.station > 0 && !w.sBuild && w.stype) h += `<div class="wm-refit">${Object.entries(STYPE.names).filter(([k]) => k !== w.stype).map(([k, n]) => { const r = g.canRefit(id, k); return `<button class="plate btn sm" data-act="refit" data-type="${k}" ${r.ok ? '' : 'disabled'} title="${esc(r.ok ? STYPE.text[k] : r.why || '')}">REFIT AS A ${n.toUpperCase()} · ${r.cost || STYPE.refit.cost * w.station} CR</button>`; }).join('')}</div>`;
    if (blk) h += '<p class="wm-warn">The enemy is in orbit: the yard and the station wait.</p>';
    // (the station's guide) its guard, built by itself: how far along, and the next ship
    if (w.station > 0) { const gd = g.guardOf(w), want = g.guardWant(w).length, have = gd ? gd.ships.length : 0, nx = g.guardNext(w);
      h += `<p class="dim sm wm-guard">Its guard: ${have} of ${want} ship${want === 1 ? '' : 's'}${nx ? `${blk ? ', waiting for a clear orbit' : `, a ${esc(shipName(nx).toLowerCase())} in ${esc(days(g.guardEta(w)))}`}` : ', at full strength'}. Built by the station itself, free; it stays with it.</p>`; }
    if (w.yard.length) h += `<div class="wm-yard">${w.yard.map((y, i) => `<span>${esc(shipName(y.key))} <small>${i === 0 ? days(y.left) : 'queued'}</small><button data-act="unqueue" data-i="${i}" aria-label="Cancel">×</button></span>`).join('')}</div>`;
    if (w.station) h += `<div class="wm-build">${CLASSES.map((c) => { const key = `fed_${c}`, q2 = g.canQueue(id, key), D = SHIPS[key], cl = CLEARANCE.ships[c] > g.clear.fed, lock = w.station < STATION.needs[c], yard = STYPE.fleet.includes(c) && w.stype !== 'shipyard';
      return `<button class="plate btn sm" data-act="queue" data-key="${key}" ${q2.ok ? '' : 'disabled'} title="${esc(q2.ok ? `${D.role} ${BUILD_DAYS[c]} days, ${CAP.cls[c]} fleet cap.` : q2.why)}"><b>${esc(D.name.toUpperCase())}</b><small>${cl ? `CLEARANCE ${CLEARANCE.ships[c]}` : lock ? `STATION ${STATION.needs[c]}` : yard ? 'A SHIPYARD' : `${g.shipCost(w, key)} CR · ${BUILD_DAYS[c]}D · ${CAP.cls[c]} CAP`}</small><kbd>${KEYS[c]}</kbd></button>`; }).join('')}</div>`;
    else h += '<p class="dim sm">A station is needed to build ships here.</p>';
  }
  h += '</section>';
  // GROUND
  // (the world's situation) not pacified: what is held, what it costs, and what clears it
  const held = mine && w.held > 0;
  if (held) { const r = g.sweepRate(w), e = g.sweepEta(w);
    h += `<p class="wm-unrest">Not pacified: ${w.held} of its ${w.size} sites held by ${esc(theName(w.heldBy))}'s remnants, and it pays ${Math.round(PACIFY.pays * 100)}% of its income. A site cleared in ${esc(days(e))}${r <= PACIFY.base ? ': faster with a barracks here, a Vanguard team on the ground, or in the base a strongpoint in reach of one (a Lookout Tower will do) or propaganda' : ''}.</p>`; }
  h += `<section class="wm-half"><h4>GROUND</h4><div class="wm-slots">${w.slots.map((k, i) => {
    if (k) return `<span class="wm-slot on" title="${esc(GROUND[k].text)}">${esc(GROUND[k].short)}</span>`;
    if (held && i >= g.freeSlots(w)) return `<span class="wm-slot held ${w.heldBy || ''}" title="Held by ${esc(theName(w.heldBy))}'s remnants">⚑</span>`;
    if (w.gBuild && w.gBuild.slot === i) return `<span class="wm-slot up" title="${esc(GROUND[w.gBuild.kind].text)}">${esc(GROUND[w.gBuild.kind].short)}<small>${dShort(w.gBuild.left)}</small></span>`;
    return mine ? `<button class="wm-slot add${ui.slot === i ? ' on' : ''}" data-act="slot" data-i="${i}" ${w.gBuild ? 'disabled' : ''} aria-label="Build here">+</button>` : '<span class="wm-slot">·</span>';
  }).join('')}</div>`;
  if (mine && ui.slot != null && !w.slots[ui.slot] && !w.gBuild) h += `<div class="wm-gchoice">${GROUND_LIST.map((k) => { const G = GROUND[k], q = G.later ? { ok: false, why: 'Comes later.' } : g.canBuild(id, ui.slot, k);
    return `<button class="plate btn sm" data-act="ground" data-kind="${k}" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? G.text : q.why)}"><b>${esc(G.name.toUpperCase())}</b><small>${G.later ? 'LATER' : (CLEARANCE.ground[k] || 1) > g.clear.fed ? `CLEARANCE ${CLEARANCE.ground[k]}` : `${G.cost} CR · ${G.days}D`}</small></button>`; }).join('')}<p class="dim sm">${esc(GROUND.barracks.text)} ${esc(GROUND.mine.text)} ${esc(GROUND.defences.text)}</p></div>`;
  if (mine && w.gBuild) h += `<button class="plate btn sm wm-wide" data-act="unground">CANCEL ${esc(GROUND[w.gBuild.kind].name.toUpperCase())} (REFUND)</button>`;
  if (mine) { const Bp = w.post && w.post.base;
    h += `<button class="plate btn sm wm-wide wm-open" data-act="post" data-kind="base"><span>${Bp ? 'OPEN THE BASE' : 'FOUND A BASE'} <kbd>B</kbd></span><small>${Bp ? `Fort ${esc(w.name)} · ${esc(Bp.charter || '')} · defence ${Math.round(Bp.def)} · ${Bp.troops} troopers (day ${Math.floor(Bp.day) + 1})` : 'FOB Commander, on this world: walls, turrets and troopers to hold it'}</small></button>`; }
  h += '</section>';
  // HERE: the fleets in orbit, and those on their way
  const here = g.fleets.filter((f) => g.fleetSeen(f) && (f.at === id));
  const waiting = (g.teams || []).filter((t) => t.fleet == null && !t.trip && t.world === id);
  const help = mine && helpOf(g, id) > 1 ? `<p class="dim sm wm-vghelp">With a team here, the station and the ground build ${Math.round((VG.help.build - 1) * 100)}% faster, and the team holds the world with the garrison.</p>` : '';
  h += `<section class="wm-here"><h4>HERE</h4>${here.length ? here.map((f) => fleetCard(g, f, ui)).join('') : '<p class="dim sm">No fleets in orbit.</p>'}${waiting.map((t) => teamLine(t, ' on the ground')).join('')}${help}</section>`;
  return h;
}
export function fleetHtml(g, id, ui) {
  const f = g.F(id); if (!f) return '';
  return `<button class="wm-x" data-act="close" aria-label="Close">×</button><h4>FLEET</h4>${fleetCard(g, f, ui)}`;
}

// ---------------------------------------------------------------- the battle panel
// High Command: the Federation's brass you report to (docs/vision/war-map.md, layered). The voice is a war run and sold like a
// product by a corporation, dark and dry (Ramzies, call 14: "Cyberpunk 2077 meets the Expanse")
const HC = {
  space: ['"{w} is a quarterly target, Commander. Hit it." High Command', '"{Foe} is parked over {w}. That is unlicensed use of our orbit." High Command', '"Losses at {w} are pre-approved. Results are not." High Command'],
  landFed: ['"Boots on {w}. The board wants a flag in the next report." High Command', '"Orbit is ours. The ground is a separate line item. Take it." High Command'],
  landFoe: ['"{w} is a company asset. Assets do not fall." High Command', '"{Foe} is landing on {w}. Hold it, or file the loss yourself." High Command'],
  rise: ['"Something is hatching under {w}. Pest control is now a military matter." High Command', '"The Molt are coming up through the floor at {w}. The lease does not cover this." High Command'],
  raid: ['"Raiders over {w}. The station\'s insurance has a raid clause. Nobody has read it." High Command', '"{Foe} wants what is in the vault at {w}. So do we, Commander." High Command'],
};
const pickLine = (list, n) => list[n % list.length];
function sideList(keys, side) {
  const c = {}; for (const k of keys) c[k] = (c[k] || 0) + 1;
  return Object.entries(c).sort((a, b) => SHIPS[b[0]].cost - SHIPS[a[0]].cost).map(([k, n]) => `<li>${shape(side)}<b>${n}</b> ${esc(shipName(k).toLowerCase())}${n > 1 ? 's' : ''}</li>`).join('') || '<li class="dim">nothing</li>';
}
function oddsWords(p, lost) {
  const w = p >= 0.8 ? 'Likely win' : p >= 0.55 ? 'Leaning our way' : p >= 0.45 ? 'Could go either way' : p >= 0.2 ? 'Likely loss' : 'Almost certain loss';
  return lost == null ? w : `${w}, ${lost < 0.6 ? 'light losses' : lost < 2.5 ? `losses of about ${Math.max(1, Math.round(lost))} ship${Math.round(lost) > 1 ? 's' : ''}` : `heavy losses (about ${Math.round(lost)} ships)`}`;
}
export function battleHtml(g, b, odds, o = {}) {
  const w = g.W(b.world), land = b.kind === 'land', ours = land && b.attacker === 'fed';
  const line = pickLine(land ? (ours ? HC.landFed : b.rise ? HC.rise : HC.landFoe) : b.raid ? HC.raid : HC.space, b.id).replace('{w}', w.name).replace('{Foe}', Cap(theName(b.foe)));
  let h = `<div class="plate wm-bp"><p class="wm-hc">${esc(line)}</p><h2>${land ? (b.rise ? 'THE MOLT RISING' : 'LANDING') : b.raid ? 'RAID' : 'BATTLE'} AT ${esc(w.name.toUpperCase())}</h2>`;
  if (!land) {
    const S = g.sides(b), st = (side) => (w.owner === side && w.station > 0 ? `<li class="wm-stn">${shape(side)}<b>S${w.station}</b> ${side === 'fed' ? 'our' : 'their'} station, level ${w.station}</li>` : '');
    // (the station's guide) the station's own guard, named apart from the fleets
    const gd = S.fed.filter((s) => g.F(s.fleet) && g.F(s.fleet).guard != null), fl = S.fed.filter((s) => !gd.includes(s));
    h += `<div class="wm-sides"><div><h4 class="own">YOURS</h4><ul>${fl.length ? sideList(fl.map((s) => s.key), 'fed') : ''}${st('fed')}${gd.length ? `<li class="wm-stn">${shape('fed')}the station's guard: ${esc(countWords(gd.map((s) => s.key)))}</li>` : ''}</ul><p class="dim sm">${S.fed.length ? `hulls ${Math.round(S.fed.reduce((a, s) => a + s.hull, 0) / Math.max(1, S.fed.length) * 100)}%` : 'no fleet of ours here: the station holds alone'}</p></div>
      <div class="${b.foe}"><h4 class="foe">${esc(SIDE[b.foe].short)}</h4><ul>${sideList(S.foe.map((s) => s.key), b.foe)}${st(b.foe)}</ul></div></div>`;
  } else {
    const L = g.landing(b), att = b.attacker;
    // (step 4, piece 2) the Vanguard team in it: who goes down (or holds), and, landing, the choice of a team or none
    const vt = g.landTeam(b), can = att === 'fed' && g.teams ? teamsAt(g, b.world) : [], fit = fitOf(vt);
    const vgLi = vt ? `<li class="wm-vgli">${shape('fed')}<span><b>${fit.length}</b> Vanguards: Team ${vt.n} ${esc(vt.name)} <i>+${Math.round(L.vg)}</i><small>${esc(fit.map((m) => m.name).join(', '))}</small>${can.length ? '<button class="plate btn sm" data-act="team">CHANGE <kbd>V</kbd></button>' : ''}</span></li>`
      : can.length ? `<li class="wm-vgli dim">${shape('fed')}<span>No Vanguards: troops only<button class="plate btn sm" data-act="team">SEND A TEAM <kbd>V</kbd></button></span></li>` : '';
    const going = b.rise ? `<li>${shape(att)}the Molt's tide, out of the infested ground: <b>+${Math.round(L.rise)}</b></li>` : '';
    h += `<div class="wm-sides"><div class="${att}"><h4 class="${att === 'fed' ? 'own' : 'foe'}">${b.rise ? 'RISING' : 'GOING DOWN'}</h4><ul>${going}${L.troops > 0.05 || !b.rise ? `<li>${shape(att)}<b>${L.troops.toFixed(1)}</b> companies of ${att === 'fed' ? 'troops' : `${esc(adjOf(att))} troops`}</li><li>${shape(att)}the fleet overhead's guns: <b>+${Math.round(L.support)}</b></li>` : ''}${att === 'fed' ? vgLi : ''}</ul><p class="dim sm">strength ${Math.round(L.A)}</p></div>
      <div><h4 class="${att === 'fed' ? 'foe' : 'own'}">HOLDING ${esc(w.name.toUpperCase())}</h4><ul><li>${shape(w.owner)}garrison <b>${Math.round(L.D - (att === 'fed' ? 0 : L.vg))}</b></li>${att === 'fed' ? '' : vgLi}${w.slots.includes('defences') ? `<li>${shape(w.owner)}defences: ${w.slots.filter((k) => k === 'defences').length}</li>` : ''}${w.post && w.post.base && w.owner === 'fed' ? `<li>${shape(w.owner)}Fort ${esc(w.name)}: defence <b>${Math.round(w.post.base.def)}</b></li>` : ''}</ul><p class="dim sm">strength ${Math.round(L.D)}</p></div></div>`;
  }
  const p = odds ? odds.win : 0.5;
  h += `<div class="wm-odds"><span>ODDS IF RESOLVED</span><i><u style="width:${Math.round(p * 100)}%"></u></i><p>${esc(oddsWords(p, land ? null : odds && odds.lostFed))}</p></div>`;
  const fight = o.fight || {};
  h += `<div class="wm-bb"><button class="plate btn go" data-act="fight" ${fight.ok ? '' : 'disabled'} title="${esc(fight.why || fight.note || '')}">${esc(fight.label || 'FIGHT IT')} <kbd>F</kbd>${fight.ok ? (fight.note ? `<small>${esc(fight.note)}</small>` : '') : `<small>${esc(fight.why || '')}</small>`}</button><button class="plate btn" data-act="resolve">RESOLVE <kbd>R</kbd></button>`;
  if (!land) { const c = g.pullBackCost(b.id); h += `<button class="plate btn" data-act="pull" ${c && c.to != null ? '' : 'disabled'}>PULL BACK <kbd>P</kbd><small>${c && c.to != null ? `to ${esc(g.W(c.to).name)} · every ship hit${c.lost.length ? ` · ${c.lost.length} lost` : ''}` : 'nowhere to go'}</small></button>`; }
  else if (ours) h += '<button class="plate btn" data-act="calloff">CALL IT OFF <kbd>P</kbd><small>the troops stay aboard</small></button>';
  return h + '</div></div>';
}

// ---------------------------------------------------------------- (step 5) clearance: one small panel, no tech tree
export function clearanceHtml(g) {
  const L = g.clear.fed, q = g.canResearch(), r = g.labRate('fed'), labs = g.labs('fed');
  const rows = [1, 2, 3, 4, 5].map((n) => { const ships = Object.entries(CLEARANCE.ships).filter(([, v]) => v === n).map(([c]) => SHIPS['fed_' + c].name.toLowerCase() + 's'), ground = Object.entries(CLEARANCE.ground).filter(([, v]) => v === n).map(([k]) => GROUND[k].name.toLowerCase());
    return `<div class="wm-cl${n <= L ? ' on' : ''}${n === L + 1 ? ' next' : ''}"><i>${n}</i><span>${esc([...ships, ...ground, `stations to level ${Math.min(5, n + CLEARANCE.stationOver)}`].join(', '))}<small>armoury rank ${CLEARANCE.armoury[n]}${n === 5 ? ' (all of it)' : ''}</small></span></div>`; }).join('');
  let act;
  if (g.research) { const e = r > 0 ? g.research.left / r : null; act = `<p class="wm-rs">Researching clearance ${g.research.to}: ${e != null ? `${days(e)} left at ${labs} lab${labs > 1 ? 's' : ''}` : 'stopped: you hold no lab'}.</p><button class="plate btn sm wm-wide" data-act="unresearch">CANCEL THE RESEARCH (REFUND)</button>`; }
  else if (L >= CLEARANCE.max) act = '<p class="wm-rs">Clearance 5: everything there is, for now.</p>';
  else act = `<button class="plate btn go" data-act="research" ${q.ok ? '' : 'disabled'}>RESEARCH CLEARANCE ${q.to} <kbd>R</kbd><small>${q.cost.toLocaleString('en-US')} CR · ${q.days} days at one lab${labs > 1 && q.eta ? ` (${Math.round(q.eta)} at your ${labs})` : ''}${q.ok ? '' : ` · ${esc(q.why)}`}</small></button>`;
  const forges = g.worlds.filter((w) => w.key && !w.keyTaken && (g.visible(w.id) || w.seen)), kinds = [...new Set(g.foes.map((s) => SIDE[s]))];
  return `<button class="wm-x" data-act="close-clear" aria-label="Close">×</button><h4>CLEARANCE ${L} OF 5</h4><div class="wm-pips">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= L ? 'on' : ''}"></i>`).join('')}</div>
    ${act}<div class="wm-cls">${rows}</div>
    <p class="dim sm">Take a ${esc(kinds.map((S) => `${S.key} (◆ ${S.keyShort} on the map)`).join(' or a '))}${forges.length ? `: ${esc(forges.map((w) => w.name).join(', '))}` : ''}, and what it holds raises your clearance a level at once. More labs research faster.</p>
    ${g.foes.map((s) => `<p class="wm-foe ${s}">Intelligence: ${esc(theName(s))} ${g.out && g.out[s] ? 'is out of the war' : `is at clearance ${g.clear[s]}`}.</p>`).join('')}`;
}

// ---------------------------------------------------------------- the ticker: the story (the plain fact is always in the list too)
const SPIN = {
  taken: ['{w} acquired. Shareholders welcome a new market.', 'NOW UNDER FEDERATION MANAGEMENT: {w}. Terms and conditions apply.'],
  lost: ['{w} "strategically divested", says a spokesperson.', 'Service at {w} temporarily discontinued. We apologise for any inconvenience.'],
  claim: ['{Adj} expansion to {w} "unsustainable", say analysts we pay.', 'Hostiles move on {w}. Your premium protection plan is unaffected.'],
  clash: ['Enemy infighting over {w}. Analysts call it "free market correction".', 'Two enemies, one orbit: {w}. Popcorn sales up across the colonies.'],
  battleWon: ['Decisive result over {w}. Enlistment bonuses extended through the quarter.', 'Fleet delivers over {w}. Defence stocks up four points.'],
  battleLost: ['Action at {w} "within acceptable loss parameters".', 'Fleet repositions after {w}. Remember: every hull is insured.'],
  built: ['Yards at {w} roll out another hull. Financing available.', 'New tonnage at {w}. On spec, on budget, mostly.'],
  clearance: ['New hardware cleared for the front. Financing available.', 'R&D delivers ahead of schedule, says R&D.'],
  foeClearance: ['{Adj} upgrades "cosmetic", say analysts we pay.', 'The enemy is learning. So is our legal department.'],
  idle: ['Enlist today. Die tomorrow, fully covered.', 'The war is going well, confirms the department that sells it.', 'The enemy feels no fear. Our troops are trained not to mention it.', 'Record quarter for defence contractors. The front sends its regards.', 'Reminder: desertion voids your pension.'],
};
export function tickerLine(g, n) {
  const kindOf = (l) => (l.kind === 'battle' ? (l.tone === 'good' ? 'battleWon' : 'battleLost') : l.kind === 'clearance' ? (l.tone === 'warn' ? 'foeClearance' : 'clearance') : l.kind);
  const ev = g.log.slice(-6).reverse().find((l) => l.kind && SPIN[kindOf(l)]);
  if (ev && n % 3 !== 2) { const k = kindOf(ev), who = ev.world != null && g.W(ev.world).owner && g.W(ev.world).owner !== 'fed' ? g.W(ev.world).owner : g.foes[0]; return SPIN[k][n % SPIN[k].length].replace('{w}', ev.world != null ? g.W(ev.world).name : 'the front').replace('{Adj}', adjOf(who)); }
  return SPIN.idle[n % SPIN.idle.length];
}

// ---------------------------------------------------------------- (FEEDBACK.md, 1 December 2026: "During initial campaign play it's unclear what is
// going on") THE OPENING'S BRIEFING, once, before the war's clock runs: who you are, what you hold, who is against you and
// where, what wins the war, and the first order, with a button that gives it
const COMPASS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
const dirOf = (a, b) => COMPASS[Math.round(((Math.atan2(a.y - b.y, b.x - a.x) / (Math.PI / 4)) % 8 + 8) % 8) % 8];     // (map y grows to the south)
const words = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
export function brief(g, me, t, again = false) {     // (again: THE WAR on the menu, the briefing as the war stands)
  const cap = g.capitalOf('fed'), mine = g.worlds.filter((w) => w.owner === 'fed' && w.id !== cap.id).map((w) => w.name), fl = g.fleets.filter((f) => f.side === 'fed' && f.guard == null);
  const ships = fl.reduce((n, f) => n + f.ships.length, 0), caps = g.foes.map((s) => g.capitalOf(s)).filter(Boolean);
  const n = fl.length;
  // (December 2026, PLAY NOW: FEEDBACK.md 3 December "difficult to get into") a guided first war opens on the short briefing: the
  // goal in one line, the first order, one big button; the rest is on the map and in the guide
  if (!again && t && g.guide && g.guide.on) return `<i>YOUR FIRST WAR</i><h2 class="wm-bq">Take ${esc(words(caps.map((c) => c.name)))}. Hold ${esc(cap.name)}.</h2>
    <div class="wm-bk goal"><h4>TO WIN</h4><ul>${g.foes.map((s) => { const c = g.capitalOf(s); return `<li class="${s}">${shape(s)}<b>${esc(SIDE[s].name)}</b>${c ? ` hold ${esc(c.name)}, to the ${dirOf(cap, c)}` : ''}.</li>`; }).join('')}<li>${shape('fed')}Lose <b class="own">${esc(cap.name)}</b> and the war is lost.</li></ul></div>
    <div class="wm-bk first"><h4>YOUR FIRST ORDER</h4><p>Claim <b>${esc(t.name)}</b> with your ${ships}-ship fleet. Worlds you hold pay you every day.</p></div>
    <div class="row"><button class="plate btn go wm-bgo" data-b="go">SEND THE FLEET TO ${esc(t.name.toUpperCase())}</button><button class="plate btn sm" data-b="own">I'LL GIVE THE ORDERS</button></div>`;
  return `<i>THE WAR · DAY ${Math.floor(g.day) + 1}</i><h2>${esc(me && me.name ? me.name : 'Your command')}, for the Federation</h2>
    <p class="wm-bw">You command the Federation's war in this sector: its fleets, its stations, its ground.</p>
    <div class="wm-bk"><h4>YOU HOLD</h4><p>${shape('fed')}<b class="own">${esc(cap.name)}</b>, your capital${mine.length ? `, and ${esc(words(mine))}` : ''}: the worlds in your colour. ${again ? `${n} fleet${n === 1 ? '' : 's'}, ${ships} ship${ships === 1 ? '' : 's'}.` : `Your fleet waits at ${esc(cap.name)}, ${ships} ship${ships === 1 ? '' : 's'} with troops aboard.`}</p></div>
    <div class="wm-bk"><h4>AGAINST YOU</h4><ul>${g.foes.map((s) => { const c = g.capitalOf(s); return `<li class="${s}">${shape(s)}<b>${esc(SIDE[s].name)}</b>${c ? `, from ${esc(c.name)} to the ${dirOf(cap, c)}` : ''}. ${esc(SIDE[s].way)}</li>`; }).join('')}</ul></div>
    <div class="wm-bk goal"><h4>TO WIN</h4><p>Take ${esc(words(caps.map((c) => c.name)))}. Lose ${esc(cap.name)} and the war is lost.</p></div>
    ${t ? `<div class="wm-bk first"><h4>YOUR FIRST ORDER</h4><p>Claim <b>${esc(t.name)}</b>, the nearest free world: send the fleet, and its troops take it a day after they arrive.</p></div>` : ''}
    <div class="row">${t ? `<button class="plate btn go" data-b="go">SEND THE FLEET TO ${esc(t.name.toUpperCase())}</button>` : ''}<button class="plate btn${t ? '' : ' go'}" data-b="own">${t ? 'I\'LL GIVE THE ORDERS' : again ? 'BACK TO THE WAR' : 'BEGIN'}</button></div>
    <p class="dim">The war runs in real time once you begin. SPACE pauses it, whenever you need to think.</p>`;
}

// ---------------------------------------------------------------- marks over the board
// a list of { key, tag, cls, inner, x, y, data }: the mode keeps one element per key and moves it each frame
export function marks(g, view, ui) {
  const out = [], busy = new Map(g.battles.map((b) => [b.world, b.id])), thr = new Map();
  for (const t of g.threats()) if (t.mine) thr.set(t.to, Math.min(thr.get(t.to) ?? 99, t.eta));
  for (const w of g.worlds) {
    const p = view.worldScreen(g, w.id); if (!p.in) continue;
    const vis = g.visible(w.id), owner = vis ? w.owner : w.seen ? w.seen.owner : w.capital && w.capital !== 'fed' ? w.capital : null, r = view.ppu * radiusOf(w), ro = view.ppu * orbitOf(w);     // (FEEDBACK.md: the enemies' capitals are known from the start)
    const pips = vis && w.owner ? `${w.slots.some(Boolean) ? `<em title="Built on the ground">${w.slots.filter(Boolean).length}/${w.size}</em>` : ''}` : '';
    out.push({ key: 'w' + w.id, tag: 'button', cls: `wm-wl ${owner || 'none'}${vis ? '' : ' fog'}${ui.sel === w.id ? ' on' : ''}`, inner: `${shape(owner)}<b>${esc(w.name)}</b>${w.key && !w.keyTaken ? `<em class="forge" title="A ${esc(keyOf(w).key)}: take it for a clearance level">◆ ${keyOf(w).keyShort}</em>` : ''}${pips}${w.claim && vis ? `<em class="cl ${w.claim.side}" title="${esc(w.claim.side === 'fed' ? 'Claiming it' : `${Cap(theName(w.claim.side))} is claiming it`)}">${Math.round(w.claim.t / TROOPS.claim * 100)}%</em>` : ''}${vis && w.blight > 0.02 && w.owner !== 'molt' ? `<em class="bl" title="The Molt's infestation">◍ ${Math.round(w.blight * 100)}%</em>` : ''}${w.owner === 'fed' && w.held > 0 ? `<em class="hd" title="Not pacified: sites held by remnants">⚑${w.held}</em>` : ''}`, x: p.x, y: p.y + ro * 0.8 + 5, data: { world: w.id } });     // (below its orbit)
    // (FEEDBACK.md: "hard to see what your selecting for orbits or planet or ship") the station, its own mark on the orbit's top
    if (vis && w.owner && w.station) { const gd = g.fleets.find((f) => f.guard != null && f.at === w.id && f.side === w.owner), n = gd ? gd.ships.length : 0;     // (its guard in the same mark: it stays with it)
      out.push({ key: 's' + w.id, tag: 'button', cls: `wm-st ${w.owner}${ui.sel === w.id ? ' on' : ''}`, inner: `${STATION_SVG}<b>${w.station}</b>${n ? `<i>${shape(w.owner)}${n}</i>` : ''}<span class="tip">Station level ${w.station}${n ? `, its guard ${n} ship${n === 1 ? '' : 's'}` : ''}</span>`, x: p.x, y: p.y - ro * 0.78, data: { world: w.id } }); }
    if (thr.has(w.id)) out.push({ key: 'c' + w.id, tag: 'span', cls: 'wm-cd', inner: dShort(thr.get(w.id)), x: p.x + ro + 10, y: p.y - ro * 0.5, data: {} });
    if (busy.has(w.id)) out.push({ key: 'b' + w.id, tag: 'button', cls: 'wm-bt', inner: '✕', x: p.x, y: p.y - ro * 0.78 - 30, data: { world: w.id, battle: busy.get(w.id) } });     // (above the station)
  }
  for (const f of g.fleets) {
    if (!g.fleetSeen(f)) continue; const p = view.fleetScreen(f.id); if (!p || !p.in) continue;
    if (f.guard != null && g.W(f.at).station && g.visible(f.at)) continue;     // (B5: a station's guard is counted on the station's mark)
    const tr = g.troopsOf(f.ships);
    const vgs = f.side === 'fed' && g.teams ? teamsWith(g, f.id).length : 0;     // (a team aboard: a V on its fleet's mark)
    const orb = f.lane ? '' : f.guard != null ? '' : f.side === 'fed' ? ' orb w' : ' orb e';     // (B5: in orbit, its chip beside it, out from the world)
    out.push({ key: 'f' + f.id, tag: 'button', cls: `wm-fc ${f.side}${f.guard != null ? ' guard' : ''}${orb}${ui.fleet === f.id ? ' on' : ''}`, inner: `${shape(f.side)}<b>${f.ships.length}</b>${tr > 0.05 ? '<i title="Troops aboard">▾</i>' : ''}${vgs ? `<em title="Vanguards aboard">V${vgs > 1 ? vgs : ''}</em>` : ''}`, x: p.x, y: p.y, data: { fleet: f.id } });
  }
  // (step 4, piece 3) a team not aboard a fleet: its badge (V, its five pips, its name), on the ground by its world or in its
  // own boat along the lane; it opens the Vanguards screen
  for (const t of g.teams || []) {
    if (t.fleet != null) continue;
    let x, y;
    if (t.trip) { const s = view.boatScreen && view.boatScreen(t.id);     // (above its boat, once the board draws it)
      if (s && s.in) { x = s.x; y = s.y - 16; } else { const a = view.worldScreen(g, t.trip.from), b = view.worldScreen(g, t.trip.to), k = Math.max(0, Math.min(1, t.trip.t / t.trip.days)); if (!a.in && !b.in) continue; x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; } }
    else { if (t.world == null) continue; const w = g.W(t.world), p = view.worldScreen(g, w.id); if (!p.in) continue; const ro = view.ppu * orbitOf(w); x = p.x - ro * 0.72; y = p.y + ro * 0.55; }     // (on the ground: under its world's fleets, over its name)
    const pips = ['A', 'B', 'C', 'D', 'E'].slice(0, VG.size).map((L) => { const m = t.members.find((q) => q.letter === L); return `<i class="${!m ? 'v' : fitToFight(m) ? '' : 'w'}"></i>`; }).join('');
    out.push({ key: 't' + t.id, tag: 'button', cls: `wm-tm${t.trip ? ' boat' : ''}`, inner: `<em>V</em><span class="vg-pips">${pips}</span><b>${esc(t.name)}</b>`, x, y, data: { team: t.id } });
  }
  // (FEEDBACK.md: "hard to see what your selecting") the selection, framed in amber so it cannot be missed: the fleet's mark, or the
  // world with its orbit (w, h: the frame's size)
  const sf = ui.fleet != null && g.F(ui.fleet), fp = sf && g.fleetSeen(sf) && view.fleetScreen(sf.id);
  if (fp && fp.in) { const side = sf.lane || sf.guard != null ? 0 : sf.side === 'fed' ? -1 : 1;     // (round the chip beside it in orbit, or above it on a lane)
    out.push({ key: 'sel', tag: 'span', cls: 'wm-sel fleet', inner: '', x: fp.x + side * 38, y: side ? fp.y : fp.y - 14, w: side ? 108 : 100, h: side ? 50 : 74, data: {} }); }
  else if (ui.sel != null && g.W(ui.sel)) { const w = g.W(ui.sel), p = view.worldScreen(g, w.id), ro = view.ppu * orbitOf(w);
    if (p.in) out.push({ key: 'sel', tag: 'span', cls: 'wm-sel', inner: '', x: p.x, y: p.y, w: ro * 2 + 30, h: ro * 1.6 + 30, data: {} }); }
  return out;
}
