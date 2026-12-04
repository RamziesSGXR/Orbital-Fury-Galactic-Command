// ORBIT: the station over a system you hold. The rules and the 3D are Super Orbital Simulator's (js/orbit); this file
// is how the commander meets them inside Galactic Command: one station for each system, built from the shared tool bar,
// its people's requests on the shared desk, and its tier reported back to the map (a harder system to take, cheaper ships).
// (0.76) The standalone game's panels and cards are back (js/modes/orbit-panels.js): comms, the Commander's channel and the
// accounts, the upgrade path, a card for a part, a person or the station, fitting out rooms, the views, and the keys.
// BUILD MODE (0.53): choosing a part marks every free port (a green ring where it fits), shows the part on the port under the
// pointer before anything is built, and opens a card that says whether it fits there and, if not, why.
import { C } from '../orbit/config.js';
import { Station } from '../orbit/sim.js';
import { View } from '../orbit/view.js';
import { ensureLogo } from '../orbit/logo.js';
import { words } from '../core/words.js';
import { note, best } from '../core/career.js';
import { upgrade } from '../core/roster.js';
import { COLOR, NAMES, FACTIONS } from '../core/game.js';     // (step 6: the old war room's tables)
import { makeGuide, guideSeen } from './guide.js';
import { binds } from '../core/binds.js';
import { makePanels, ROLE, ROLE_ONE, READOUT } from './orbit-panels.js';
import { SLOTS } from '../orbit/parts.js';
import { stationDefOf } from '../warmap/config.js';     // (the station's guide: what it fights a resolved battle on the war map with)
import { paintHex } from '../core/livery.js';     // (GC 0.99.7) the station's hull paint
import { sfx as bankSfx } from '../core/soundbank.js';     // (December 2026) recorded sounds where assets/audio has them
// a sound from the bank (js/core/soundbank.js), the synth voice where it has no file yet
const snd = (id, synth) => { if (!(audio.ctx && bankSfx(audio.ctx, audio.sfxBus, id))) synth(); };
const KB = binds('orbit');     // (GC 0.73) the player's own keys

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const STEP = 1 / 30;
const partsOf = (g) => Object.keys(C.parts).filter((t) => C.parts[t].group === g && !C.parts[t].fixed);
const SHORT = { platform: 'FIRE SUPPORT', structure: 'STRUCTURE', habitation: 'HABITATION', docking: 'DOCKING', industry: 'INDUSTRY', power: 'POWER', defence: 'DEFENCE', comms: 'COMMS' };
// (the station's guide, section 9 item 8: the build bar FOB Commander's way; decided by the direction, the hub, 1 December 2026)
// SIX WORDS along the bottom, each opening its groups' parts as small cards above it; the same word again folds them away and
// the station has the screen. Tab steps through the groups in this order.
const WORDS = [['build', 'BUILD', ['structure', 'comms'], 'The frame: spines, junctions, trusses; and the comms masts and dishes.'], ['live', 'LIVE', ['habitation'], 'Where the crew live: habs, rings, drums and towers.'],
  ['dock', 'DOCK', ['docking'], 'Docking ports, pylons, hangars and the drydock.'], ['make', 'MAKE', ['industry'], 'Cargo, tanks and the refinery.'],
  ['power', 'POWER', ['power'], 'Reactors, solar wings and radiators.'], ['defend', 'DEFEND', ['defence', 'platform'], 'Guns, shields and bays; and the fire-support platform.']];
const GORDER = WORDS.flatMap((w) => w[2]), wordOf = (g) => WORDS.find((w) => w[2].includes(g)) || WORDS[0], lastIn = {};

let app, ui, audio, canvas, view = null, st = null, args = null;
// the guide: how a station is played (js/modes/guide.js)
let tut = null, tut0 = 0; const TUT_KEY = 'ofgc.guide.orbit';
const has = (g) => [...st.parts.values()].some((p) => C.parts[p.type] && C.parts[p.type].group === g && !C.parts[p.type].fixed);
const TUT = [
  { t: 'CHOOSE A PART', x: 'Under <b>BUILD</b>, pick a <b>Core Segment</b>.', done: () => !!tool || st.parts.size > tut0 },
  { t: 'BUILD IT ON A GREEN RING', x: 'Point at a <b>green ring</b> and click: it locks on. <b>TURN</b> turns it first.', done: () => st.parts.size > tut0 },
  { t: 'SOMEWHERE TO LIVE', x: 'Your people need beds: <b>LIVE</b>, then a <b>Hab Module</b> on a side port.', done: () => has('habitation') },
  { t: 'KEEP THE LIGHTS ON', x: 'Every part draws power: <b>POWER</b>, then a <b>Solar Array</b>.', done: () => has('power') },
  { t: 'CHECK ON A PART', x: 'With no part in hand, tap a part of the station to step inside it: its rooms and its people. <b>Esc</b> steps back out. <b>LENS</b> (or <b>L</b>) draws power, spin, traffic and more on the hull, or shows the blueprint and the life signs.', done: () => !!sel },
  { t: 'WHAT MATTERS', x: 'Keep the station in profit and its people housed and fed: that raises its tier, and a higher tier opens bigger parts. Drag to turn the view, wheel or pinch to zoom. <b>II</b> pauses and <b>1×</b> speeds time up. Requests land on your desk at the side.', last: true },
];
let autoTool = false;     // (the quick start: the part in hand was given, not picked)
let acc = 0, group = 'structure', tool = null, rot = 0, hot = null, hotFit = null, px = null, py = null, portsDirty = false, sel = null, vmode = 'hull', inside = false, cardSig = '';
let barSig = '', deskSig = '', saveT = 20, hudT = 0, thumbs = {};
let P = null, person = 0, follow = 0, edit = null, room = null, slot = null, cut = false, dots = true, viewsOpen = false, buildOpen = true, back = null;
const held = new Set(), FLY = new Set(['flyFwd', 'flyBack', 'flyLeft', 'flyRight', 'turnLeft', 'turnRight']);     // camera keys held down
const canEdit = (id) => { const p = st.parts.get(id); return !!p && !!SLOTS[p.type] && p.state === 'active'; };

// THE ENEMY OVER THIS STATION: raids come from the war's own enemies, not nameless raiders. A system on a front is raided by
// that front's enemy; the capital, by one of the three. An enemy the war has destroyed raids no more (another takes its place),
// and once all three are gone the raiders are nameless again.
function foeOf(sys) {
  const f = FACTIONS[(sys.id >>> 0) % FACTIONS.length];     // (step 6) alone, one of the three by the station's world; from the war map, the Foundry
  return { id: f, name: NAMES.factions[f], color: COLOR[f] };
}
const stationFaction = (sys) => ({ ...structuredClone(C.founding.def), ...structuredClone(app.faction), station: /\bstation$/i.test(sys.name) ? sys.name : `${sys.name} Station` });   // (0.76) not "Kestrel Station Station"
// (0.66) the livery every game wears: the hull and trim, the accent, the finish and the lights (a soft wash of the glow colour)
const soft = (c) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.substr(i, 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, '0')).join('');
const livery = (f) => ({ ...C.livery.def, hull: paintHex(f.livery && f.livery.paint), trim: f.secondary,     /* (GC 0.99.7) a real paint, your colours on the bands */ ...(f.livery ? { accent: f.livery.accent, plating: f.livery.finish, ...(/^#[0-9a-f]{6}$/i.test(f.livery.glow || '') ? { lights: soft(f.livery.glow) } : {}) } : {}) });

// ---------------------------------------------------------------- (the station's guide, section 9 item 7) a raid, arrived
// The fight waits for you. FIGHT IT opens the fleet battle with the station as built, its gun platforms and its guard of
// small ships against the raiders, and comes back here with what they hit; RESOLVE weighs the same fight. The station waits
// (paused) until it is settled; a raid still waiting when the station is opened again asks again.
const RAID_LINES = [
  'The insurers ask whether this counts as an act of war. Security says yes. Accounts says not yet.',
  'Station rules: no shooting in the bar. Outside the bar is another matter.',
  'The freighter in berth two wants to know about refunds. The guard is scrambling anyway.',
];
const canFight = () => !app.tutorial && !!(app.camp && app.camp.solo) && !(args && args.warmap) && !!app.siteKeyOf;
function raidCard() {
  const r = st && st.raid; if (!r || r.state !== 'wait' || mode.off) return;
  if (!ui.paused) $('th-pause').click();
  const O = st.raidOurs(), p = st.raidOdds(9), say = p >= 0.8 ? 'Likely win' : p >= 0.55 ? 'Leaning our way' : p >= 0.45 ? 'Could go either way' : p >= 0.2 ? 'Likely loss' : 'Almost certain loss';
  const defs = Object.entries(O.def).map(([k, n]) => `${n} ${(C.parts[k] ? C.parts[k].name : k).toLowerCase()}${n > 1 ? 's' : ''}`).join(', ');
  const foe = st.foe ? st.foe.name : 'Raiders', fight = canFight(), m = $('modal');
  m.innerHTML = `<div class="plate mbox wm-setup or-raid"><p class="dim">"${esc(RAID_LINES[Math.floor(r.seed * RAID_LINES.length) % RAID_LINES.length])}" Security</p>
    <h2>RAID ON ${esc(st.faction.station.toUpperCase())}</h2>
    <div class="or-sides"><div><h3>YOURS</h3><ul><li>The station, level ${r.level}: ${defs ? esc(defs) : 'no guns built'}</li><li>${O.platforms} gun platform${O.platforms === 1 ? '' : 's'}</li><li>Its guard: ${O.guard.length ? esc(st.raidWords(O.guard)) : 'none built yet'}</li>${O.fleet.length ? `<li>Its own fleet: ${esc(st.raidWords(O.fleet))}</li>` : ''}</ul></div>
    <div><h3>${esc(foe.toUpperCase())}</h3><ul><li>${esc(st.raidWords())}</li></ul></div></div>
    <p>Resolved: <b>${esc(say)}</b>.${fight ? ' Fought, it is yours to win: you command the station\'s guns, its power and its squadron, and the guard.' : ''}</p>
    <div class="row">${fight ? '<button class="plate btn go" data-r="fight">FIGHT IT</button>' : ''}<button class="plate btn${fight ? '' : ' go'}" data-r="resolve">RESOLVE</button></div></div>`;
  m.hidden = false;
  m.onclick = (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return; audio.click(); m.hidden = true; m.onclick = null;
    if (b.dataset.r === 'fight' && fight) return fightRaid();
    st.resolveRaid(); if (ui.paused) $('th-pause').click();
  };
}
function fightRaid() {
  const r = st.raid, O = st.raidOurs(), name = st.faction.station, T = `RAID ON ${name.toUpperCase()}`;
  mode.store();
  app.door('space', { system: { id: 9003, name: T }, skirmish: { campaign: true, home: 'STATION', seed: 1 + Math.floor(r.seed * 99991), title: T, level: 'normal', raid: true,
    station: { side: 'a', faction: 'fed', level: r.level, world: null, name, save: app.siteKeyOf('orbit', args.system.id) },
    a: { faction: 'fed', ships: [...O.guard, ...O.fleet] }, b: { faction: r.faction, ships: r.ships } } });     // (the yard: the guard as built, the station's own fleet)
}

// ---------------------------------------------------------------- (the station's guide, section 9 item 8) LENSES on the hull
// L steps through them, one at a time: what the joins carry (power, air, heat), what turns, the defences, the traffic. Each
// paints the parts on the station itself, with a small legend; the rest go grey. Redrawn every second while on.
const LENSES = {
  joins: { name: 'THE JOINS', short: 'JOINS', key: [['#3fe07a', 'power and air'], ['#ff4d3a', 'no power'], ['#4fb4ff', 'no air'], ['#ffb648', 'running hot'], ['#7a2a24', 'a fault']],
    of: (p) => (p.state !== 'active' ? null : p.fault ? '#7a2a24' : p.dark === 'power' ? '#ff4d3a' : p.dark === 'air' ? '#4fb4ff' : st.hot && st.hot.has(p.id) ? '#ffb648' : '#3fe07a') },
  spin: { name: 'SPIN', key: [['#9fd3ff', 'turns for gravity'], ['#d8ecff', 'rides a turning rim'], ['#5b6168', 'still: zero g']],
    of: (p) => (C.joins.turn.includes(p.type) ? '#9fd3ff' : st.spins(p) ? '#d8ecff' : '#5b6168') },
  defence: { name: 'DEFENCE', key: [['#ff6a4d', 'guns'], ['#5ad6e8', 'shields'], ['#f5d547', 'hangars and bays'], ['#c8ccc6', 'the guard\'s and the slip\'s docks']],
    of: (p) => { const F = { gunmount: 1, battery: 1, lance: 1, turret: 1, relay: 1 }[p.type] ? '#ff6a4d' : p.type === 'shield' ? '#5ad6e8' : ['hangar', 'dronebay', 'strikerhangar', 'dshipbay', 'barracks'].includes(p.type) ? '#f5d547' : p.type === 'drydock' ? '#c8ccc6' : null; return F; } },
  wants: { name: 'THE DEPARTMENTS\' WANTS', short: 'WANTS', key: C.deptOrder.map((d) => [C.depts[d].col, `${C.depts[d].name.toLowerCase()}: where it is worst served`]),
    of: (p) => { const W = wantsMap(); return W.get(p.id) || null; } },
  traffic: { name: 'TRAFFIC', key: [['#ffb648', 'a berth in use'], ['#3fe07a', 'a berth free'], ['#e6eadc', 'cargo stores']],
    of: (p) => { const d = st.def(p); if (d.berth) return st.ships.some((s) => s.dock === p.id && s.state !== 'depart') ? '#ffb648' : '#3fe07a'; return st.cargoIds && st.cargoIds.has(p.id) ? '#e6eadc' : null; } },
  // (the station's guide, section 4: the station-wide BLUEPRINT, LIFE SIGNS and cutaway views fold into lenses, one at a time)
  blueprint: { name: 'BLUEPRINT', say: 'The station as its plan, on the grid: the world and the sky put away.', mode: 'blueprint' },
  life: { name: 'LIFE SIGNS', say: 'Everyone aboard, lit where they are, through the hull.', mode: 'life' },
  cutaway: { name: 'CUTAWAY', say: 'The station cut open along its length: decks, rooms and the people in them.', cut: true },
};
let lens = null, lensT = 0, wantsCache = null, wantsT = -1;
// each department's divisions' worst-served part (story.js _needPoint), in its colour
function wantsMap() {
  if (wantsCache && wantsT === Math.floor(st.t)) return wantsCache;
  const W = new Map(); for (const d of C.deptOrder) for (const k of C.depts[d].divs) { if (!C.factions[k]) continue; let w = null; try { w = st._needPoint(k); } catch { w = null; } if (w && w.part && !W.has(w.part)) W.set(w.part, C.depts[d].col); }
  wantsCache = W; wantsT = Math.floor(st.t); return W;
}
function nextLens() {
  const keys = Object.keys(LENSES), i = lens ? keys.indexOf(lens) : -1; lens = i + 1 < keys.length ? keys[i + 1] : null; audio.click();
  drawLens(); tabs(); if (lens) ui.message(`LENS: ${LENSES[lens].name}`, 1200);
}
// (the station's guide, section 9 item 8) THE TASK BOARD, top left: three short goals, from the station's type and its next tier
let taskSig = '';
function taskBoard() {
  let el = $('or-tasks'); if (!el) { el = document.createElement('div'); el.id = 'or-tasks'; el.className = 'plate'; $('th-stage').appendChild(el); }
  if (mode.off || app.tutorial) { el.hidden = true; return; }
  const g = st.goals(), sig = g.map((x) => x.text).join('|'); if (sig === taskSig && !el.hidden) return; taskSig = sig;
  el.hidden = !g.length;
  el.innerHTML = `<b>${esc(C.types[st.typeOf()].name.toUpperCase())} · TASKS</b>${g.map((x) => `<span class="${x.kind}">${esc(x.text)}</span>`).join('')}`;
}
function drawLens() {
  let el = $('or-lens'); if (!el) { el = document.createElement('div'); el.id = 'or-lens'; el.className = 'plate'; $('th-stage').appendChild(el); }
  const L = lens && !mode.off ? LENSES[lens] : null;
  // the view under it: the hull, or one of the views that were apart (the blueprint, the life signs, the station cut open)
  const vm = (L && L.mode) || 'hull', ct = !!(L && L.cut);
  if (vm !== vmode) { vmode = vm; view.setMode(vm); if (vm !== 'hull' && inside) { inside = false; view.setOpen(false); } }
  if (ct !== cut) { cut = ct; view.setCutaway(ct); }
  if (!L) { el.hidden = true; view.setLens(null); return; }
  const map = new Map(); if (L.of) for (const p of st.parts.values()) { const c = L.of(p); if (c) map.set(p.id, c); }
  view.setLens(L.of ? map : null); el.hidden = false;
  el.innerHTML = `<b>LENS · ${L.name}</b>${L.key ? L.key.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('') : `<span class="say">${esc(L.say)}</span>`}<small>L: the next lens</small>`;
}

// ---------------------------------------------------------------- the shared frame
function tabs() {
  const cw = wordOf(group)[0];
  $('th-tabs').innerHTML = WORDS.map(([k, n, , about]) => `<button data-ow="${k}" class="${k === cw ? (buildOpen ? 'on' : 'on shut') : ''}" title="${esc(about)}">${n}</button>`).join('') +
    `<button data-ov="view" class="lensb${viewsOpen ? ' on' : ''}" title="The lenses on the hull, one at a time (L)">LENS: ${lens ? LENSES[lens].name : 'OFF'}${inside ? ' · INSIDE' : ''}</button>`;
  if (edit) $('th-tabs').innerHTML = `<button class="on">INSIDE · ${esc(st.name(st.parts.get(edit)).toUpperCase())}</button><button data-oe="done">BACK TO THE HULL (Esc)</button>`;
  views();
}
// (0.76) the views: hull, blueprint or life signs; and over any of them the hull taken away (INSIDE), cut open (CUTAWAY), the ports' dots
function views() {
  let el = $('op-views');
  if (!el) { el = document.createElement('div'); el.id = 'op-views'; el.className = 'plate'; $('op').appendChild(el); }
  el.hidden = !viewsOpen || mode.off;
  el.innerHTML = `<b>LENSES</b>` + Object.entries(LENSES).map(([k, L]) => `<button class="plate btn sm${lens === k ? ' on' : ''}" data-vw="${k}">${L.short || L.name}</button>`).join('')
    + `<button class="plate btn sm${lens ? '' : ' on'}" data-vw="off">OFF</button><span class="sep"></span><button class="plate btn sm${inside ? ' on' : ''}" data-vw="inside" title="T">INSIDE</button><button class="plate btn sm${dots ? ' on' : ''}" data-vw="dots" title="J">PORT DOTS</button>`;
}
function setView(k) {
  if (k === 'inside') { inside = !inside; view.setOpen(inside); if (inside && vmode !== 'hull') { lens = null; drawLens(); } }
  else if (k === 'dots') { dots = !dots; view.portMode = dots ? 'near' : 'off'; portsDirty = true; if (!tool) view.showPorts(null); }
  else { lens = k === 'cut' ? (lens === 'cutaway' ? null : 'cutaway') : LENSES[k] ? k : null; drawLens(); }     // (a view is a lens now: 'hull' or 'off' takes it off)
  audio.click(); tabs();
}
function thumb(t) { if (!(t in thumbs)) { try { thumbs[t] = view.thumb(t) || ''; } catch { thumbs[t] = ''; } } return thumbs[t]; }
function bar(force) {
  const el = $('th-bar');
  if (edit) { el.hidden = false; palette(force); return; }
  el.hidden = !buildOpen; if (!buildOpen) { barSig = ''; return; }     // (folded away: the station has the screen)
  const W = wordOf(group); lastIn[W[0]] = group;
  const chips = W[2].length > 1 ? `<span class="bw-g">${W[2].map((g) => `<button class="plate btn sm${g === group ? ' on' : ''}" data-og="${g}">${SHORT[g]}</button>`).join('')}</span>` : '';
  const html = chips + partsOf(group).map((t) => {
    const d = C.parts[t], open = st.partOpen(t), price = st.priceOf(t), poor = st.credits < price, pic = thumb(t), off = st.offType(t);     // (another type's own part costs more here)
    return `<button class="plate btn tool pic${tool === t ? ' on' : ''}" data-op="${t}" ${open ? '' : 'disabled'}${off ? ` title="${esc(`Not a ${C.types[st.typeOf()].name}'s own part: ${Math.round((C.typeOff - 1) * 100)}% dearer here`)}"` : ''}>${pic ? `<img src="${pic}" alt="">` : ''}<div><b>${esc(d.name)}</b><span${poor && open ? ' class="rd2"' : ''}>${open ? price + ' CR' + (off ? '<i class="off">+</i>' : '') : C.tiers[d.tier].name}</span></div></button>`;
  }).join('');
  if (force || html !== barSig) { barSig = html; $('th-bar').innerHTML = html; }
}
// (0.76) FITTING OUT A PART, room by room: the rooms in the tool bar; pick one, then a room inside the part (or its number)
function palette(force) {
  const p = st.parts.get(edit); if (!p) { endEdit(); return; }
  const html = C.roomOrder.map((r) => {
    const R = C.rooms[r], locked = !st.roomOpen(r), na = !!R.bay && !C.parts[p.type].bay, poor = !locked && !na && st.credits < R.cost;
    return `<button class="plate btn tool rb${room === r ? ' on' : ''}" data-or="${r}" ${locked || na ? 'disabled' : ''} title="${esc(R.name + (R.about ? ' · ' + R.about : ''))}"><i style="background:${R.col}"></i><div><b>${esc(R.short || 'EMPTY')}</b><span${poor ? ' class="rd2"' : ''}>${locked ? C.tiers[R.tier].name : na ? 'BAYS ONLY' : R.cost ? R.cost + ' CR' : 'free'}</span></div></button>`;
  }).join('');
  if (force || html !== barSig) { barSig = html; $('th-bar').innerHTML = html; }
}
function startEdit(id) {
  if (!canEdit(id)) return;
  if (tool) setTool(tool);
  if (!edit) back = { p: view.camera.position.clone(), t: view.controls.target.clone() };     // (to step back out to)
  edit = id; room = null; slot = null; sel = id; person = 0; view.select(id); view.editPart(id); audio.click(); tabs(); bar(true); selBar();
}
function endEdit() {
  if (!edit) return;
  edit = null; room = null; slot = null; view.editPart(null); view.setSlotHot(null); view.select(sel); tabs(); bar(true); selBar();
  if (back) { view.camera.position.copy(back.p); view.controls.target.copy(back.t); back = null; }     // (back out to the hull, where you were)
}
function paint(id, s) {
  const r = st.setRoom(id, s, room);
  if (r.ok) audio.podLand();
  else if (r.why === 'Already that room') { if (st.refit(id, s).ok) audio.click(); }     // the same room again: rearrange it
  else if (r.why) { audio.deny(); app.toast(r.why); }
  selBar(true);
}
function editClick(x, y) {
  const hit = view.pickSlot(x, y);
  if (hit) { if (room && !(view.touch && slot !== hit.slot)) paint(hit.part, hit.slot); slot = hit.slot; view.setSlotHot(hit); audio.click(); selBar(true); return; }
  const id = view.pickPart(x, y);
  if (id && id !== edit && canEdit(id)) { startEdit(id); return; }
  slot = null; view.setSlotHot(null); selBar(true);
}
function stats() {
  const n = st.next(), mo = Math.round(st.morale);
  const mt = Object.values(st.moraleParts()).reduce((s, x) => s + x, 0), acc = (k) => ({ act: 'acc-' + READOUT[k], title: 'Where it comes from and goes: click for the accounts' });
  // (the station's guide, section 9 item 8: a slim top bar) credits, crew, power, air, supplies, morale, the level
  const noAir = [...st.parts.values()].filter((p) => p.dark === 'air').length, days = Object.keys(C.supplies).map((t) => { const w = st.weeklyNeed(t); return w > 0 ? (st.stock[t] || 0) / (w / C.time.week) : Infinity; }), low = Math.min(...days);
  ui.stats([{ k: 'CREDITS', v: Math.round(st.credits).toLocaleString('en-US'), tone: st.credits < 0 ? 'r' : 'a', ...acc('CREDITS') },
    { k: 'CREW', v: `${st.aboard()}${st.residents() ? ` +${st.residents()}` : ''}`, ...acc('CREW') }, { k: 'POWER', v: `${st.demand}/${st.supply}`, tone: st.eff < 1 ? 'r' : '', ...acc('POWER') },
    { k: 'AIR', v: noAir ? `${noAir} CUT OFF` : 'GOOD', tone: noAir ? 'r' : '', ...acc('AIR') }, { k: 'SUPPLIES', v: low === Infinity ? '—' : low < 1 ? 'OUT' : `${Math.floor(low)} DAYS`, tone: low < 2 ? 'r' : '', ...acc('SUPPLIES') },
    { k: 'MORALE', v: `${mo}${mt > st.morale + 2 ? ' ▲' : mt < st.morale - 2 ? ' ▼' : ''}`, tone: mo < 35 ? 'r' : '', ...acc('MORALE') },
    { k: `LEVEL ${st.level()}`, v: C.tiers[st.tier].name, act: 'upg', title: `The upgrade path (U). Week ${st.week()}, day ${st.dow()}.` }]);
  let tip = '';
  if (tool) tip = hot ? '' : words(`${C.parts[tool].name}: tap a green ring to place it.`);
  else if (edit) tip = '';
  else if (n) tip = `NEXT · ${n.name}: ` + n.items.map((i) => `${i.label} ${Math.min(i.have, i.need)}/${i.need}${i.ok ? ' ✓' : ''}`).join(' · ') + ' · TIER for the full path';
  ui.tip(tip);
}
// (0.76) THE CARD above the tool bar: the part in hand (build mode), the room being fitted, a person, a part, or the station
const stat = (label, value, cls = '') => `<span class="sv ${cls}"><i>${label}</i>${value}</span>`;
const pw = (d) => (d.pw < 0 ? `+${-d.pw}` : `−${d.pw}`);
function roomSums(rooms) {
  const s = { beds: 0, leisure: 0, income: 0, homes: {} };
  for (const r of rooms) { const R = C.rooms[r]; s.beds += R.beds || 0; s.leisure += R.leisure || 0; s.income += R.income || 0; for (const [k, v] of Object.entries(R.homes || {})) s.homes[k] = (s.homes[k] || 0) + v; }
  return s;
}
const sumStats = (s) => (s.beds ? stat('BEDS', s.beds) : '') + (s.leisure ? stat('MORALE', `${s.leisure > 0 ? '+' : ''}${s.leisure}`) : '') + (s.income ? stat('INCOME', `+${s.income}/min`) : '') + Object.entries(s.homes).map(([k, v]) => stat(ROLE[k].toUpperCase(), v)).join('');
let selSig = '';
function setCard(html, cls = '') {
  const el = $('th-sel'); el.classList.remove('hidden', 'build'); el.classList.add('ocard'); el.dataset.k = cls;
  if (html !== selSig) { selSig = html; el.innerHTML = html; }
}
function selBar(force) {
  if (tool) { card(true); return; }
  if (force) selSig = '';
  cardSig = '';
  if (edit) { editCard(); return; }
  if (person) { const a = st.agents.find((x) => x.id === person); if (a) { personCard(a); return; } person = 0; follow = 0; }
  const p = sel && st.parts.get(sel);
  if (p) { partCard(p); return; }
  overCard();
}
function partCard(p) {
  const d = C.parts[p.type];
  const state = p.state === 'building' ? `<span class="warn">Building ${Math.round(p.prog * 100)}%</span>` : p.state === 'demolish' ? '<span class="bad">Coming down</span>'
    : p.fault ? `<span class="warn">Fault: ${st.agents.some((a) => a.eva && a.at === p.id) ? 'engineers on EVA' : st.staff.engineer ? 'engineers on the way' : 'no engineers'}</span>`
      : p.dark === 'power' ? '<span class="bad">Dark: no power reaches it through its joins</span>' : p.dark === 'air' ? '<span class="bad">No air: not joined to Station Command or a hydroponics bay through sealed parts (a truss carries power, not air)</span>'
      : st.hot && st.hot.has(p.id) ? '<span class="warn">Running hot: no radiator on its network, half output</span>' : '<span class="ok">Running</span>';     // (the station's guide, item 4: the joins)
  let extra = '';
  const s = roomSums(p.rooms), housed = st.agents.filter((a) => a.home === p.id);
  const ashore = housed.filter((a) => a.role === 'resident').length; if (ashore) extra += stat('ASHORE', ashore);
  const staff = housed.filter((a) => a.role !== 'resident').length; if (staff) extra += stat('STAFF', staff);
  if (d.berth) { const b = st.berthStatus(p); extra += stat('BERTH', ['open', 'busy'].includes(b.k) ? esc(b.why) : `<span class="bad">${esc(b.why)}</span>`); }
  const counts = {}; for (const r of p.rooms) counts[r] = (counts[r] || 0) + 1;
  const chips = Object.entries(counts).map(([r, k]) => `<span class="chip" style="--c:${C.rooms[r].col}">${esc(C.rooms[r].short || 'EMPTY')}${k > 1 ? ` ×${k}` : ''}</span>`).join('');
  const cd = st.canDemolish(p.id), ed = SLOTS[p.type];
  setCard(`<div class="ch"><b>${esc(st.name(p).toUpperCase())}</b>${chips ? `<span class="chips">${chips}</span>` : `<span class="dim">${esc(d.about || '')}</span>`}</div>`
    + `<div class="stl">${stat('STATUS', state)}${stat('POWER', pw(d))}${stat('UPKEEP', `${d.up}/min`)}${extra}</div>`
    + `<div class="acts"><button class="plate btn sm" data-oc="focus">FOCUS <small>F</small></button>${ed ? `<button class="plate btn sm hl" data-oc="edit" ${p.state === 'active' ? '' : 'disabled'}>STEP INSIDE <small>I</small></button>` : ''}`
    + `${d.fixed ? '' : `<button class="plate btn sm" data-od="1" ${cd.ok ? '' : 'disabled'} title="${esc(cd.why || '')}">DEMOLISH <small>X</small>${cd.ok ? ` +${Math.round((p.paid ?? d.cost) * C.demolish.refund)} CR` : ''}</button>`}<button class="plate btn sm" data-ox="1" aria-label="Close">×</button></div>`, 'part');
}
function personCard(a) {
  const k = C.divOrder.find((d) => C.div[d].staff === a.role), home = st.parts.get(a.home), at = st.parts.get(a.at), F = k && C.factions[k];
  setCard(`<div class="ch"><b>${esc(a.name.toUpperCase())}</b><span class="dim">${ROLE_ONE[a.role] || 'Resident'}${F ? `, ${esc(F.who)}. ${esc(F.who)} is ${st.sat[k] >= 65 ? 'in good spirits' : st.sat[k] >= C.faction.low ? 'getting by' : 'unhappy'}.` : '.'}</span></div>`
    + `<div class="stl">${stat('DOING', esc(st.doing(a)))}${stat('IN', at ? esc(st.name(at)) : '—')}${stat(a.role === 'resident' ? 'CAME IN AT' : 'POSTED', home ? esc(st.name(home)) : '—')}${stat('ABOARD', `${Math.max(1, Math.round((st.t - a.since) / C.time.daySec))} days`)}</div>`
    + (a.story && a.story.length ? `<ul class="story">${a.story.slice(-2).reverse().map((x) => `<li><i>${esc(x.d)}</i>${esc(x.text)}</li>`).join('')}</ul>` : '')
    + `<div class="acts"><button class="plate btn sm${follow === a.id ? ' on' : ''}" data-oc="follow">${follow === a.id ? 'FOLLOWING' : 'FOLLOW'} <small>F</small></button><button class="plate btn sm" data-ox="1" aria-label="Close">×</button></div>`, 'person');
}
function editCard() {
  const p = st.parts.get(edit); if (!p) { endEdit(); return; }
  const R = room && C.rooms[room], s = roomSums(p.rooms);
  const chips = p.rooms.map((x, i) => `<button type="button" class="chip${slot === i ? ' on' : ''}" data-os="${i}" style="--c:${C.rooms[x].col}">${i + 1} ${esc(C.rooms[x].short || '—')}</button>`).join('');
  const how = R ? `<b>${esc(R.name)}</b>${R.cost ? ` · ${R.cost} CR` : ''}${R.up ? ` · upkeep ${R.up}/min` : ''}. ${esc(R.about || 'Clears the room.')} ${words('Tap a room inside the part, or its number, to make it one.')}`
    : `${slot != null ? `Room ${slot + 1} is a <b>${esc(C.rooms[p.rooms[slot]].name)}</b>. ` : ''}${words('Pick a room below, then tap a room inside the part (or its number). The divisions also change rooms to suit themselves.')}`;
  setCard(`<div class="ch"><b>INSIDE · ${esc(st.name(p).toUpperCase())}</b><span class="dim">${how}</span></div><div class="stl"><span class="chips">${chips}</span>${sumStats(s) || stat('ROOMS', 'all empty')}</div>`
    + `<div class="acts"><button class="plate btn sm" data-oc="focus">FOCUS <small>F</small></button><button class="plate btn sm hl" data-oe="done">BACK TO THE HULL <small>Esc</small></button></div>`, 'edit');
}
// with nothing chosen: the station at a glance, and the one thing most asked of the commander
function overCard() {
  const a = st.asks()[0], low = Object.keys(C.factions).filter((k) => st.roomOpen(C.factions[k].room));
  setCard(`<div class="ch"><b>STATION OVERVIEW · ${esc(C.tiers[st.tier].name.toUpperCase())}</b><span class="${a && a.urgent ? 'warn' : ''}">${st.requests.length ? `<b>${st.requests.length} on your desk.</b> ` : ''}${a ? `<b>${esc(a.text)}</b> <span class="dim">${esc(a.why)}</span>` : words('Open a word below, pick a part and tap a green ring to build it. Tap a part to step inside it and fit out its rooms. The departments do the rest.')}</span></div>`
    + `<div class="stl moods">${C.deptOrder.map((d) => { const m = st.deptMood(d); return m == null ? '' : stat(C.depts[d].name, Math.round(m), m < C.faction.low ? 'bad' : m >= 65 ? 'ok' : 'warn'); }).join('')}</div>`     /* (the station's guide: four departments) */
    + `<div class="acts"><button class="plate btn sm" data-oc="acc">ACCOUNTS</button><button class="plate btn sm" data-oc="cmdr">ORDERS <small>O</small></button></div>`, 'over');
}
// ---------------------------------------------------------------- BUILD MODE: the card for the part in hand
// It says where the part fits (the green rings), and, for the port pointed at or tapped, whether it fits there and why not.
// TURN tries the next way round that fits; BUILD builds at the chosen port (on a touch screen, tapping the ring again does too).
function card(force) {
  const el = $('th-sel'), d = C.parts[tool];
  let say, tone = '';
  if (hot && hotFit) {
    if (hotFit.ok) { say = view.touch ? 'Fits here. Press BUILD, or tap the ring again.' : 'Fits here. Click to build.'; tone = 'ok'; }
    else { say = `${hotFit.why}.`; tone = 'no'; }
  } else if (view.portFits == null) say = 'Finding where it fits…';
  else if (view.portFits) say = `Fits on ${view.portFits} of ${view.portKnown} free ports: the green rings.`;
  else { say = whyNowhere(); tone = 'no'; }
  const sig = `${tool}|${say}|${hot ? 1 : 0}|${hotFit && hotFit.ok}`;
  if (!force && sig === cardSig) return; cardSig = sig;
  el.classList.remove('hidden', 'ocard'); el.classList.add('build'); selSig = '';
  el.innerHTML = `<b>BUILD · ${esc(d.name)}</b><span class="cost">${st.priceOf(tool)} CR</span><span class="grow say ${tone}">${esc(say)}</span>` +
    `<button class="plate btn sm" data-ob="turn" title="R">TURN</button><button class="plate btn sm bgo" data-ob="go" ${hot && hotFit && hotFit.ok ? '' : 'disabled'}>BUILD</button><button class="plate btn sm" data-ob="x" title="Cancel (Esc)" aria-label="Cancel">×</button>`;
}
// Why the part fits nowhere: the reason most of the free ports give.
function whyNowhere() {
  const n = new Map();
  for (const fp of view.portList || []) if (fp.fit && !fp.fit.ok) { const w = fp.fit.why.replace(/It would run into .*/, 'It would run into another part'); n.set(w, (n.get(w) || 0) + 1); }
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top ? `Nowhere fits it yet. ${top[0]}.` : 'There is no free port to build on.';
}
function setHot(p) {
  if ((p && p.part) === (hot && hot.part) && (p && p.i) === (hot && hot.i)) return;
  hot = p || null; hotFit = hot ? view.setGhost(tool, hot, rot) : (view.setGhost(null, null, 0), null);
  portsDirty = true; card();
}
function turn() {
  if (!tool) return;
  const was = hot && hotFit ? where(hotFit.rot) : '';
  rot = ((hotFit ? hotFit.rot : rot) + 1) % 8;
  if (hot) hotFit = view.setGhost(tool, hot, rot);
  if (was && hotFit.ok && where(hotFit.rot) === was) app.toast('It only goes one way round here.');
  portsDirty = true; audio.click(); card(true);
}
// where the part in hand would sit on the hot port, turned so (to tell whether a turn changed anything)
function where(r) { const pl = st.placement(tool, st.parts.get(hot.part), hot.i, r); return pl.pos.map((x) => x.toFixed(2)) + '|' + pl.quat.map((x) => x.toFixed(3)); }
function buildHot() {
  if (!tool || !hot) return;
  const f = view.fitAt(tool, hot, rot), r = f.ok ? st.build(tool, hot.part, hot.i, f.rot) : f;
  if (r.ok) { view.snap(r.id); view.shakeK = app.settings.shake ?? 1; snd('build_place', () => { audio.podLand(); audio.boom(9, 0.55); }); hot = null; hotFit = null; view.setGhost(null, null, 0); portsDirty = true; card(true); }
  else { audio.deny(); app.toast(r.why || 'It will not fit there.'); }
}
function desk() {
  const n = 1, sig = st.requests.map((r) => r.id).join(',') + ':' + n;     // (the station's guide, item 8: the desk, one matter at a time)
  if (sig === deskSig) return; deskSig = sig;
  const all = [...st.requests].sort((a, b) => (b.kind === 'dilemma') - (a.kind === 'dilemma')), more = all.length - n;     // a matter of people first: it is answered only here (on a phone it hid behind a request)
  $('th-desk').innerHTML = all.slice(0, n).map((r) => { const d = C.div[r.k] || { short: 'STATION' };
    return `<div class="plate amber req" data-id="${r.id}"><b>${esc(d.short || r.k)} · ${r.kind === 'dilemma' ? 'A MATTER OF PEOPLE' : r.kind === 'allot' ? 'ALLOTMENT' : 'REQUEST'}</b>${esc(r.text)}<div class="row">${r.options.map((o, i) => `<button class="plate btn sm" data-oa="${i}">${esc(o)}</button>`).join('')}</div></div>`; }).join('')
    + (more > 0 ? `<div class="plate req more"><b>+${more} MORE ON THE DESK</b>Answer one and the next comes up.</div>` : '');
}
function drain() {
  for (const e of st.events) {
    switch (e.type) {
      case 'built': case 'auto': if (e.type === 'built' && e.part) { view.done(e.part.id); snd('build_done', () => audio.sideDone()); } else audio.podLand(); if (e.part && e.type === 'built') note(app.tutorial ? {} : { parts: 1 }, [['part', e.part.type]]); break;
      case 'crate': break;
      case 'comms': case 'order': {     // (0.76) into the comms log; while it is shut, the corner shows the line too
        const shown = P.radio(e.from, e.text, e.type === 'comms' ? e : {});
        if (!shown) { const d = C.div[e.from]; ui.feed(`${(d && d.short) || (e.from === 'office' ? 'HEAD OFFICE' : String(e.from || 'STATION').toUpperCase())}: ${e.text}`, e.warn ? 'warn' : 'radio'); }
        if (e.warn) audio.deny(); break;
      }
      case 'request': P.settled(e); deskSig = ''; desk(); break;
      case 'week': audio.objective(); if (!app.tutorial) note({ stationWeeks: 1 }); break;
      case 'raid':
        if (e.state === 'warn') { audio.siren(); ui.message(`${st.foe ? st.foe.name.toUpperCase() : 'RAIDERS'} INBOUND`, 4000); }
        else if (e.state === 'arrived') raidCard();     // (the station's guide, item 7: the fight waits for you)
        else if (e.state === 'over') { if (!e.won) { audio.baseDown(); ui.message(`${st.foe ? st.foe.name.toUpperCase() : 'THE RAIDERS'} GOT THROUGH`, 4000); } else { audio.win(); ui.message('RAID DRIVEN OFF', 4000); } }
        break;
      case 'fire': try { view.fire(e); } catch { /* a shot not drawn */ } break;
      case 'great': { audio.win(); if (!app.tutorial) best({ stationTier: 5 }); const G = C.great[e.what]; ui.message(`${G.name.toUpperCase()}: DONE`, 5000);
        if (!args.warmap) { const m = $('modal'); m.innerHTML = `<div class="plate mbox wm-setup or-great"><h2>${esc(G.name.toUpperCase())}</h2><p>${esc(G.done)}</p><p class="dim">The station is level 5, and the game is won. It is still yours: carry on as long as you like.</p><div class="row"><button class="plate btn go" data-g="ok">CARRY ON</button></div></div>`; m.hidden = false; m.onclick = (ev) => { if (ev.target.closest('[data-g=ok]')) { audio.click(); m.hidden = true; m.onclick = null; } }; }
        break; }
      case 'refit': audio.win(); ui.message(`A ${C.types[e.to].name.toUpperCase()} NOW`, 4000); $('th-where').textContent = `${st.faction.station} · ${C.types[e.to].name.toUpperCase()}`; thumbs = {}; bar(true); break;
      case 'tier': { audio.win(); if (!app.tutorial) best({ stationTier: e.tier + 1 }); ui.message(`${C.tiers[e.tier].name} STATUS GRANTED`, 5000); thumbs = {}; bar(true);
        const T = C.tiers[e.tier], u = st.unlocksOf(e.tier), nw = [...u.parts, ...u.rooms]; P.radio('office', `${T.name} status granted. The build zone grows to ${T.radius}.${nw.length ? ` New: ${nw.join(', ')}.` : ''}`, { gold: true }); break; }
      default:
    }
  }
  st.events.length = 0;
}
function setTool(t) {
  if (t && !st.partOpen(t)) { audio.deny(); return; }
  if (edit) endEdit();
  tool = tool === t && !autoTool ? null : t; autoTool = false; hot = null;     // (the part the quick start handed you stays in hand when its card is clicked) hotFit = null; sel = null; person = 0; follow = 0; view.select(null);
  view.setGhost(null, null, 0);
  if (tool) portsDirty = true; else view.showPorts(null);
  selBar(); audio.click(); bar(true); stats();
}
// x, y: where on the page (client coordinates, as the view's picking takes them)
function click(x, y) {
  if (tool) {
    const p = view.pickPort(x, y, view.touch ? 64 : 56);
    if (!p) { if (view.touch) setHot(null); return; }
    // a touch screen has no pointer to hover with: the first tap chooses the port and shows the part there, the second builds
    if (view.touch && !(hot && hot.part === p.part && hot.i === p.i)) { setHot(p); return; }
    setHot(p); buildHot();
    return;
  }
  if (edit) { editClick(x, y); return; }
  // a person first (they are small), then a part; tapping the same person again follows them
  const who = view.pickAgent(x, y);
  if (who) { if (person === who && follow !== who) setFollow(who); else { person = who; follow = 0; sel = null; view.select(null); audio.click(); } P.hideTip(); selBar(); return; }
  const id = view.pickPart(x, y);
  if (id && canEdit(id)) { startEdit(id); return; }     // (the station's guide, section 4: pick a part and step inside it; Esc steps back out)
  sel = id || null; person = 0; follow = 0; view.select(sel); if (sel) audio.click(); selBar();
}
function setFollow(id) {
  audio.click(); follow = id; if (!id) { selBar(); return; }
  person = id; sel = null; view.select(null);
  if (vmode === 'hull' && !inside && !cut) { inside = true; view.setOpen(true); tabs(); }      // so they can be seen
  const a = st.agents.find((x) => x.id === id); if (a) { view.lookAtAgent(a); view.closeIn(1.8); }
  selBar();
}
function pickPerson(id) { person = id; follow = 0; sel = null; view.select(null); selBar(); }
// with a mouse and nothing in hand: who or what is under the pointer; fitting out: which room
function hover(x, y) {
  if (edit) {
    const hit = view.pickSlot(x, y);
    view.setSlotHot(hit || (slot != null ? { part: edit, slot } : null));
    if (!hit) { P.hideTip(); return; }
    const p = st.parts.get(hit.part), R = C.rooms[p.rooms[hit.slot] || 'empty'];
    let line = 'Pick a room below to build here';
    if (room) { const chk = st.canRoom(hit.part, hit.slot, room); line = chk.ok ? `Click: make it a ${esc(C.rooms[room].name)} · ${C.rooms[room].cost} CR` : `<span class="bad">${esc(chk.why)}</span>`; }
    P.tipAt(x, y, `<b>Room ${hit.slot + 1} · ${esc(R.name)}</b><br>${line}`); return;
  }
  const who = view.pickAgent(x, y), pa = who && st.agents.find((a) => a.id === who);
  if (pa) { P.tipAt(x, y, `<b>${esc(pa.name)}</b> · ${ROLE_ONE[pa.role] || 'Resident'}<br>${esc(st.doing(pa))}`); return; }
  const id = view.pickPart(x, y);
  if (id) { const p = st.parts.get(id); P.tipAt(x, y, `<b>${esc(st.name(p))}</b>${p.state === 'building' ? ' · building' : p.state === 'demolish' ? ' · coming down' : p.fault ? ' · <span class="bad">fault</span>' : ''}`); }
  else P.hideTip();
}
function demolish() {
  const p = sel && st.parts.get(sel); if (!p || C.parts[p.type].fixed) return;
  const r = st.demolish(sel); if (r && r.ok === false) { audio.deny(); app.toast(r.why || 'Something is still attached to it.'); } else { audio.baseDown(); sel = null; view.select(null); selBar(); }
}
// (0.76) the dock, the cards and the views shift so nothing lies on top of anything
function layout() {
  const el = $('op'); if (!el) return;
  el.classList.toggle('float', P.floatOpen); el.classList.toggle('comms', P.commsOn);
  $('th-desk').classList.toggle('op-comms', P.commsOn);
}
function bind() {
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { view.touch = e.pointerType === 'touch'; down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => { if (!down || mode.off) return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (d < 7 && e.button === 0) click(e.clientX, e.clientY); });
  // with a mouse, the port nearest the pointer is the one in hand: the part shows there before anything is built
  canvas.addEventListener('pointermove', (e) => { if (mode.off || e.pointerType === 'touch') return; view.touch = false; px = e.clientX; py = e.clientY; if (tool && !down) setHot(view.pickPort(px, py)); else if (!tool && !e.buttons) hover(px, py); });
  canvas.addEventListener('pointerleave', (e) => { if (mode.off || e.pointerType === 'touch') return; px = py = null; if (tool) setHot(null); P.hideTip(); });
  // (0.76) the readouts on the top bar: hover for where it comes from, click for the accounts; TIER opens the upgrade path
  $('th-stats').addEventListener('pointermove', (e) => { if (mode.off || e.pointerType === 'touch') return; const t = e.target.closest('[data-act^="acc-"]'); if (t) P.readoutTip(t.dataset.act.slice(4), e.clientX, 60); else P.hideTip(); });
  $('th-stats').addEventListener('pointerleave', () => { if (!mode.off) P.hideTip(); });
  $('th-stats').addEventListener('click', (e) => { if (mode.off) return; const t = e.target.closest('[data-act]'); if (!t) return; if (t.dataset.act === 'upg') P.upg(); else if (t.dataset.act.startsWith('acc-')) P.openLedger(t.dataset.act.slice(4)); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  $('s-theatre').addEventListener('click', (e) => {
    if (mode.off) return;
    const t = e.target.closest('[data-ow],[data-og],[data-op],[data-oa],[data-od],[data-ox],[data-ov],[data-ob],[data-or],[data-oe],[data-os],[data-oc],[data-vw]'); if (!t) return;
    const d = t.dataset;
    if (d.vw) { setView(d.vw); return; }
    if (d.ow) { if (wordOf(group)[0] === d.ow) buildOpen = !buildOpen; else { group = lastIn[d.ow] || WORDS.find((w) => w[0] === d.ow)[2][0]; buildOpen = true; } audio.click(); tabs(); bar(true); return; }     // (a word: open its cards, or fold them away)
    if (d.or) { room = room === d.or && slot == null ? null : d.or; if (slot != null && room) paint(edit, slot); else audio.click(); bar(true); selBar(true); return; }
    if (d.oe) { audio.click(); endEdit(); return; }
    if (d.os != null) { const i = +d.os; slot = slot === i ? null : i; if (slot != null && room) paint(edit, slot); view.setSlotHot(slot != null ? { part: edit, slot } : null); audio.click(); selBar(true); return; }
    if (d.oc) { if (d.oc === 'focus') { if (edit) view.focus(edit, true); else if (sel) view.focus(sel); } else if (d.oc === 'edit') startEdit(sel); else if (d.oc === 'follow') setFollow(follow === person ? 0 : person); else if (d.oc === 'acc') P.openLedger('asks'); else if (d.oc === 'cmdr') P.cmdr(); return; }
    if (d.ob) { if (d.ob === 'turn') turn(); else if (d.ob === 'go') buildHot(); else if (tool) setTool(tool); }
    else if (d.og) { group = d.og; audio.click(); tabs(); bar(true); }
    else if (d.op) setTool(d.op);
    else if (d.oa != null) { const id = +t.closest('.req').dataset.id, r = st.answer(id, +d.oa); if (r && r.ok === false) { audio.deny(); if (r.why) app.toast(r.why); } else audio.click(); deskSig = ''; desk(); }
    else if (d.od) demolish();
    else if (d.ox) { sel = null; person = 0; follow = 0; view.select(null); selBar(); }
    else if (d.ov) { viewsOpen = !viewsOpen; audio.click(); tabs(); }
  });
  window.addEventListener('keydown', (e) => { if (mode.off || e.target.tagName === 'INPUT') return; const a = KB.actionOf(e.code);     /* (GC 0.73) the player's own keys (js/core/binds.js) */
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('#menu:not([hidden]), #modal:not([hidden])')) return;
    // Esc steps back one thing at a time: the views, a panel, the room in hand, fitting out, the part in hand, a choice; then the menu
    if (e.code === 'Escape') {
      const did = viewsOpen ? (viewsOpen = false, tabs(), 1) : P.floatOpen ? (P.closeFloat(), 1) : edit ? (room ? (room = null, bar(true), selBar(true)) : endEdit(), 1) : tool ? (setTool(tool), 1) : (sel || person) ? (sel = null, person = 0, follow = 0, view.select(null), selBar(), 1) : 0;
      if (did) { e.stopImmediatePropagation(); e.preventDefault(); } return;
    }
    if (e.code === 'Tab') { e.preventDefault(); if (edit) return; const i = GORDER.indexOf(group), k = GORDER.length; group = GORDER[(i + (e.shiftKey ? k - 1 : 1)) % k]; buildOpen = true; audio.click(); tabs(); bar(true); return; }
    const dn = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (dn && !edit) { const list = partsOf(group), t = list[+dn[2] - 1]; if (t) { if (!buildOpen) { buildOpen = true; tabs(); bar(true); } setTool(t); } return; }
    if (FLY.has(a)) { held.add(a); e.preventDefault(); return; }
    if (a === 'rotate') turn(); else if (a === 'build' && tool && hot) { e.preventDefault(); buildHot(); } else if (a === 'pause') { e.preventDefault(); $('th-pause').click(); }
    else if (a === 'lens') nextLens();
    else if (a === 'commander') P.cmdr(); else if (a === 'upgrades') P.upg(); else if (a === 'comms') P.comms(!P.commsOn);
    else if (a === 'fitout') { if (edit) endEdit(); else if (sel) startEdit(sel); }
    else if (a === 'demolish') demolish();
    else if (a === 'focus') { if (sel) view.focus(sel); else if (person) setFollow(follow === person ? 0 : person); }
    else if (a === 'view') setView({ hull: 'blueprint', blueprint: 'life', life: 'hull' }[vmode]);
    else if (a === 'inside') setView('inside'); else if (a === 'cutaway') setView('cut'); else if (a === 'dots') setView('dots');
    else if (a === 'slower' || a === 'faster') { const S = ui.speeds, i = S.indexOf(ui.speed); ui.speed = S[Math.max(0, Math.min(S.length - 1, i + (a === 'faster' ? 1 : -1)))]; $('th-speed').textContent = `${ui.speed === 0.5 ? '½' : ui.speed}×`; audio.click(); }
  }, true);
  window.addEventListener('keyup', (e) => { const a = KB.actionOf(e.code); if (a) held.delete(a); });
  window.addEventListener('blur', () => held.clear());
  new ResizeObserver(() => { if (!mode.off && view) view.resize(); }).observe($('th-stage'));
}

// ---------------------------------------------------------------- the mode
const mode = {
  off: true,
  init(a, frame) {
    app = a; ui = frame; audio = a.audio; canvas = $('v-orbit');
    P = makePanels({ audio, toast: (t) => app.toast(t), st: () => st, view: () => view, pickPerson, layout: () => layout(), changed: () => { deskSig = ''; desk(); selBar(); } });
    P.mount($('th-stage')); P.show(false);
  },
  settings(s) { if (view) view.setQuality(s.quality || 'auto'); },     // (GC 0.75) OPTIONS changed while the post is open
  async enter(a) {
    args = a; mode.off = false;
    const sys = a.system, saved = app.siteLoad('orbit', sys.id);
    let loaded = null; try { loaded = saved ? Station.load(saved) : null; } catch (err) { console.error(err); }
    if (saved && !loaded && app.siteBad) app.siteBad('orbit', sys.id, saved);     // (GC 0.98.2) set aside, not written over
    st = loaded || new Station(1000 + sys.id * 37 + ((app.camp.war && app.camp.war.seed) || app.camp.soloSeed || 0) % 1000, 'run');
    if (!loaded && !app.tutorial && !a.warmap) st.credits += upgrade('grant');     // (GC 0.69) the STORE's docking grant (not in a campaign: one purse)
    if (!loaded && a.alone && C.types[a.alone.type]) st.type = a.alone.type;     // (the station's guide: built for a job, chosen on its setup)
    if (a.warmap && C.types[a.warmap.stype]) st.type = a.warmap.stype;     // (in the war: the map's)
    st.faction = stationFaction(sys); st._noAdvice = !app.settings.hints || app.tutorial; st.foe = foeOf(sys);     // (0.76) the divisions' advice, on the comms, follows HINTS
    // (the war map) opened from the new map: its credits are the war's (one purse), its enemy the Foundry, and its attacks come
    // from the map as space battles (hub call 12), not from its own raid timer
    if (a.warmap) { st.credits = a.warmap.credits; st.foe = { id: 'foundry', name: NAMES.factions.foundry, color: COLOR.foundry }; st.noRaids = true; st.raid = null;
      // a station first opened from the map keeps the level it was raised to there (its permit; what was built is the station game's)
      if (!loaded && a.warmap.level > 1) { st.tier = Math.min(C.tiers.length - 1, a.warmap.level - 1); st.radius = C.tiers[st.tier].radius; }
      // a station you have played kept working while you were away, at its slower pace: those days run now
      if (loaded && a.warmap.catchUp > 0) { const T = a.warmap.catchUp * C.time.daySec; for (let t = 0; t < T; t += 1) { st.step(1); st.events.length = 0; } st._away = a.warmap.catchUp; } }
    await ensureLogo(st.faction.logo);
    if (!view) { view = new View(canvas, st); bind(); }
    view.setQuality(app.settings.quality || 'auto');     // (GC 0.75) GRAPHICS, in OPTIONS
    view.setStation(st); view.setFoe(st.foe);
    st.livery = { ...C.livery.def, ...(st.livery || {}), ...livery(st.faction) };
    try { view.setFaction(st.faction); view.setLivery(st.livery); } catch (err) { console.error(err); }
    view.newSky(st.seed); view.controls.autoRotate = false;
    inside = false; vmode = 'hull'; view.setOpen(false); view.setMode('hull'); view.resize(); view.frame();
    acc = 0; tool = null; hot = null; hotFit = null; rot = 0; sel = null; barSig = ''; deskSig = ''; cardSig = ''; thumbs = {}; saveT = 20; group = 'structure'; buildOpen = true; back = null; lens = null; vmode = 'hull'; cut = false;
    person = 0; follow = 0; edit = null; room = null; slot = null; cut = false; dots = true; viewsOpen = false; selSig = ''; held.clear();
    view.setCutaway(false); view.portMode = 'near'; view.editPart(null);
    ui.speeds = [0.5, 1, 2, 4, 8];     // (0.76) half speed to watch people work, up to 8× to get on
    P.reset(); P.show(true); layout();
    view.showPorts(null); view.setGhost(null, null, 0);
    $('th-where').textContent = `${st.faction.station} · ${C.types[st.typeOf()].name.toUpperCase()}`;     // (the station's guide: built for a job)
    tabs(); bar(true); stats(); desk(); selBar();
    tut0 = st.parts.size; tut = app.tutorial || (!loaded && app.settings.hints && !guideSeen(TUT_KEY)) ? makeGuide(TUT, { key: TUT_KEY, tutorial: app.tutorial, words, audio, exit: () => app.leavePost() }) : null; if (tut) tut.tick(); else { const co = $('th-coach'); if (co) co.hidden = true; }
    // (December 2026, FEEDBACK.md 3 December: a quicker way into the fun) a first station opens with a Core Segment in hand and the
    // green rings showing: the first click builds
    if (tut && !app.tutorial && !loaded && st.partOpen('core')) setTimeout(() => { if (!mode.off && st && !tool) { group = 'structure'; buildOpen = true; tabs(); setTool('core'); autoTool = true; } }, 700);
    if (!loaded) { ui.message('A NEW STATION', 2600); P.radio('office', `Welcome aboard, Commander. ${st.faction.station} is yours, with an Outpost permit and ${Math.round(st.credits).toLocaleString('en-US')} CR. Start with a gun from FIRE SUPPORT, a Docking Port, and somewhere to put the cargo.`); P.radio('office', 'Lay the station out, then let your people at it. They will change it to suit themselves, and only trouble will reach your desk. The accounts are under COMMANDER.', { dim: true }); }
    else P.radio('office', `Welcome back, Commander. Week ${st.week()}, day ${st.dow()}.${st._away >= 0.5 ? ` The station kept working while you were away: ${Math.round(st._away)} day${Math.round(st._away) === 1 ? '' : 's'} of it, at half pace.` : ''}`); st._away = 0;
    if (loaded) st.takeDamage();     // (the war map: what a fought battle over it shot away is repair work now)
    // (the station's guide, item 7) back from a raid fought in the fleet battle: what they hit; a raid still waiting asks again
    if (a.back && st.raid && st.raid.state === 'wait') { if (a.back.space && a.back.result) st.raidFought(a.back.result); else st.resolveRaid(); }
    else if (st.raid && st.raid.state === 'wait') setTimeout(raidCard, 600);
    a.back = null;
  },
  store() { if (st && args) app.siteSave('orbit', args.system.id, st.save()); },
  report() { let net = 0; try { net = st.ledger().credits.net; } catch { /* no accounts yet */ } return { ...(args && args.warmap ? { credits: st.credits } : {}), profit: (st.t || 0) >= 60 ? net > 0.05 : null, net, level: st.level(), tier: C.tiers[st.tier].name, cap: st.capability(), def: stationDefOf([...st.parts.values()]), stype: st.typeOf(), built: args && args.warmap ? [...(st.fleet || [])] : [] }; },     // (built: the slip's ships, to the war)
  leave() {
    if (args && args.warmap && st) st.fleet = [];     // (the slip's ships have gone to the war: report() handed them over)
    lens = null; { const el = $('or-lens'); if (el) el.hidden = true; } if (view) view.setLens(null); { const el = $('or-tasks'); if (el) el.hidden = true; } taskSig = '';
    mode.store(); mode.off = true; if (tut) tut.hide(); tut = null;
    { const m = $('modal'); if (m.querySelector('.or-raid')) { m.hidden = true; m.onclick = null; m.innerHTML = ''; } }     // (a raid left waiting asks again next time)
    tool = null; hot = null; hotFit = null; view.showPorts(null); view.setGhost(null, null, 0); $('th-bar').hidden = false;     // (the shared bar left open for the next game)
    if (edit) { view.editPart(null); edit = null; } person = 0; follow = 0; held.clear(); P.show(false); ui.speeds = [1, 2, 4]; $('th-sel').classList.remove('ocard'); $('th-desk').classList.remove('op-comms');
  },
  frame(dt, now, real) {
    if (!st) return;
    if (dt > 0) {
      acc += dt; let n = 0;
      try { while (acc >= STEP && n++ < 24) { st.step(STEP); acc -= STEP; } } catch (err) { console.error(err); acc = 0; }
      if (n >= 24) acc = 0;
    }
    drain();
    if ((lensT += real) > 1) { lensT = 0; if (lens) drawLens(); taskBoard(); }     // (a lens on: redrawn every second; the task board)
    view.sync(now, real);
    // (0.76) the camera: flown by the keys, or kept on the person being followed (a camera key lets go of them)
    if (held.size) { const h = (k) => (held.has(k) ? 1 : 0); view.fly(h('flyFwd') - h('flyBack'), h('flyRight') - h('flyLeft'), 0, h('turnRight') - h('turnLeft'), real); if (follow && ['flyFwd', 'flyBack', 'flyLeft', 'flyRight'].some((k) => held.has(k))) { follow = 0; selBar(); } }
    if (follow) { const a = st.agents.find((x) => x.id === follow); if (!a || !view.follow(a, real)) { follow = 0; selBar(); } }
    P.tick(real, now);
    if (tool) {
      if (portsDirty) {      // the marks are redrawn when something changed; fits still to be worked out carry on next frame
        portsDirty = view.showPorts(tool, rot, hot);
        if (hot) { if (!st.parts.has(hot.part) || st.parts.get(hot.part).used.has(hot.i)) setHot(null); else hotFit = view.setGhost(tool, hot, rot); }
        card();
      }
      view.facePorts();
    }
    view.render(now);
    if ((hudT -= real) <= 0) { hudT = 0.3; bar(); stats(); desk(); if (tool) portsDirty = true; else selBar(); P.hud(); if (tut) tut.tick(); }
    if ((saveT -= real) <= 0) { saveT = 20; mode.store(); }
  },
  get station() { return st; }, get view() { return view; },
};
export default mode;
