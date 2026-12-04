// THE BASE: the base on a system's key world. The rules and the 3D are FOB Super Commander's (js/base); this file is how
// the commander meets them inside Galactic Command: one base for each system, foundations, walls and buildings from the
// build bar, and its state reported back to the map.
import { C, B, GROUPS, GOODS, SUPPLY_MODES, SUPPLY_CAPS } from '../base/config.js';
import { makeGuide } from './guide.js';
import { Sim } from '../base/sim.js';
import { kindOf } from '../base/slabs.js';     // foundations
import { isLine } from '../base/net.js';
import { Life } from '../base/life.js';
import { makeSites, SITE_KINDS } from '../base/sites.js';     // (the war map) the world's sites, in a campaign
import { View } from '../base/view.js';
import { ensureLogo } from '../base/logo.js';
import { words } from '../core/words.js';
import { note } from '../core/career.js';
import { upgrade } from '../core/roster.js';
import { binds } from '../core/binds.js';
import { makeHud, LINES } from './base-hud.js';
import { makeWaveSound } from '../base/wavesound.js';     // (4 December 2026) the wave's sound and the base's music, through the sound bank     // (GC 0.81) the standalone game's interface
const KB = binds('base');     // (GC 0.73) the player's own keys

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const ROADS = LINES;     // the line tools: walls, a gate, field works and taking them down (base-hud.js). There are no roads
// (GC 0.88) who is talking on the feed, by our own names (the codes are the Offices': operations, growth, publicity)
const CH = { def: 'COMMAND', pro: 'COMMAND', tru: 'COMMAND', bur: 'COMMAND', log: 'LOGISTICS', riv: 'COMMAND', base: 'BASE' };     // (FOB Commander's guide, item 2: one voice, the base's command, in place of the Offices)
const isSlabT = (t) => !!t && t.startsWith('slab:'), isRoad = (t) => !!ROADS[t];     // (GC 0.87) laying a foundation (the zones were here)

let app, ui, audio, canvas, view = null, sim = null, life = null, args = null;
let acc = 0, tool = null, rot = 0, sel = 0, hudT = 0, saveT = 25;
let roadDrag = null, slabDrag = null, drag = null, pinch = null; const ptrs = new Map(), held = new Set();
let mapWave = null;     // (the war map) a Foundry landing on this world, fought here as its wave: { out, text } once it is over
let hover = null, tut = null, hud = null, snd = null;
const TUT_KEY = 'ofgc.guide.base';

const baseFaction = (sys) => ({ ...structuredClone(app.faction), base: `Fort ${sys.worlds[sys.key].name}`, diff: 'recruit' });
// (the war map) the map's world types as FOB Commander's ground (hub call 11: one list of world types)
const BIOME_FOR = { highlands: 'steppe', desert: 'desert', jungle: 'jungle', ice: 'ice', moon: 'ash', city: 'steppe' };
// (the war map) the map's ground slots and the base's buildings are one (Ramzies): a slot building is one of these, standing
// on a site; the map's slot kind for each
const SLOT_OF = { barracks: 'barracks', mine: 'mine', extractor: 'mine', turret: 'defences', shield: 'defences', vbay: 'factory', lab: 'lab' };     // (the lab: the war's research, in a campaign only)
const siteHolds = (q) => (q.held ? null : sim.b.find((b) => SLOT_OF[b.type] && Math.hypot(b.x + b.w / 2 - q.x - 0.5, b.z + b.d / 2 - q.z - 0.5) <= 5) || null);     // (a held site holds nothing of ours)
// (the war map: the world's situation) a world not yet pacified: some of its sites held by what is left of an enemy (the
// map's count, its farthest sites). Nothing of ours counts there; a strongpoint built in reach of one (a Lookout Tower, a
// Patrol Office, an Underground Bunker, a turret or a Shield Generator) takes it in half a day (HOLD), and it is free to build on;
// the base's propaganda takes them too, slower (at most half a strongpoint's pace, with the propaganda index full). What is still held goes back to the map, which is pacified when none is.
const HOLD = { reach: 14, take: C.WEEK / 2, prop: 0.5, types: ['lookout', 'patrol', 'shelter', 'turret', 'shield'] }, HELD_BY = { foundry: 'FOUNDRY', molt: 'MOLT', talon: 'TALON' };
const HELD_COL = { foundry: '#ff6a4d', molt: '#ff9a3d', talon: '#b58cff' };
const hqAt = () => sim.heart();     // (the Command Post, or the landing zone before it stands)
function holdSites(n, side) {
  const S = sim.sites || [], [cx, cz] = hqAt(), far = (q) => Math.hypot(q.x - cx, q.z - cz); let have = S.filter((q) => q.held);
  for (const q of have.sort((a, b) => far(a) - far(b)).slice(0, Math.max(0, have.length - n))) { q.held = null; q.take = 0; }
  have = S.filter((q) => q.held);
  for (const q of S.filter((x) => !x.held && !siteHolds(x)).sort((a, b) => far(b) - far(a))) { if (have.length >= n) break; q.held = side || 'foundry'; q.take = 0; have.push(q); }
}
const inReach = (q) => sim.b.some((b) => b.done && HOLD.types.includes(b.type) && Math.hypot(b.x + b.w / 2 - q.x - 0.5, b.z + b.d / 2 - q.z - 0.5) <= HOLD.reach);
const propPace = () => Math.max(0, Math.min(1, (sim.prop || 0) / 100)) * HOLD.prop;     // (propaganda pacifies: banners, loudspeakers, monuments)
let siteT = null;
// THE SITE MARKS (player feedback on 0.99.12: "these weird suggested locations for things when you start and it doesn't make
// visual sense and can't get rid of them"). A site is marked only while it matters: one an enemy's remnants hold is a thing
// to deal with, and stays marked until it is taken; a free one is marked, in a campaign only, while the LAND view is on (key
// 5) or a slot building is in hand, and put away again after. Played alone no free site is ever marked: there are no slots
// to fill, and the land's ore and seeps show as what they are.
let landOn = false;
function showSites() {
  if (!view || !sim) return;
  const free = !!(args && args.warmap) && (landOn || !!SLOT_OF[tool]);
  const list = sim.sites && sim.sites.length ? siteMarks().filter((m) => m.held || free) : [];
  view.showSites(list.length ? list : null);
}
function takeSites() {
  if (!sim || !sim.sites) return;     // (a campaign's sites, or a base alone that was set up)
  const t = sim.t; if (siteT == null) { siteT = t; return; } const d = t - siteT; siteT = t; if (!(d > 0)) return;
  let took = 0; const pr = propPace();
  for (const q of sim.sites) if (q.held) { const r = (inReach(q) ? 1 : 0) + pr; if (!r) { q.take = Math.max(0, (q.take || 0) - d * 0.25); continue; } if ((q.take = (q.take || 0) + d * r) >= HOLD.take) { q.held = null; q.take = 0; took++; } }
  if (took) { ui.feed(`OPERATIONS: ${took > 1 ? `${took} sites` : 'A site'} taken back from the remnants, free to build on.`, 'radio'); audio.ready(); showSites(); }
}
// what stands on each site, as the map's slot kinds (null: nothing)
const siteSlots = () => (sim.sites || []).map((q) => { const b = siteHolds(q); return b ? SLOT_OF[b.type] : null; });
// the sites as the view marks them: where, what kind, and what stands on each (js/base/sites.js)
const siteMarks = () => (sim.sites || []).map((q) => { if (q.held) return { ...q, col: HELD_COL[q.held] || '#ff6a4d', label: `HELD BY ${HELD_BY[q.held] || 'ENEMY'} REMNANTS`, built: inReach(q) || propPace() > 0.01 ? `being taken${inReach(q) ? '' : ' by propaganda'}: ${Math.round((q.take || 0) / HOLD.take * 100)}%` : 'a strongpoint in reach takes it: a Lookout Tower, a Patrol Office, a bunker; propaganda, slower' };
  const b = siteHolds(q); return { ...q, col: SITE_KINDS[q.kind].col, label: SITE_KINDS[q.kind].name.toUpperCase(), built: b ? `${B[b.type].name}${b.done ? '' : ' · being built'}` : null }; });
// a slot built on the map and not yet in the base arrives as a blueprint on the best free site for it (paid already: the
// base's crews build it; Ramzies). A mine goes on a deposit (an ore field takes an Ore Mine, a seep a Biofuel Extractor),
// defences on high ground, the rest on open flats.
const PREFER = { mine: ['ore', 'seep', 'flat', 'ridge'], defences: ['ridge', 'flat', 'ore', 'seep'], barracks: ['flat', 'ridge', 'ore', 'seep'], factory: ['flat', 'ridge', 'ore', 'seep'], lab: ['flat', 'ridge', 'ore', 'seep'] };
function deliverSlots(want) {
  const have = {}; for (const k of siteSlots()) if (k) have[k] = (have[k] || 0) + 1;
  const owed = []; for (const k of want) { if (have[k] > 0) have[k]--; else owed.push(k); }     // (the lab too: a slot building like the rest, campaign only)
  let n = 0;
  for (const k of owed) {
    const free = (sim.sites || []).filter((q) => !q.held && !siteHolds(q)), q = (PREFER[k] || ['flat']).map((kind) => free.find((x) => x.kind === kind)).find(Boolean); if (!q) continue;
    const type = k === 'mine' ? (q.kind === 'seep' ? 'extractor' : 'mine') : k === 'defences' ? 'turret' : k === 'factory' ? 'vbay' : k === 'lab' ? 'lab' : 'barracks';
    // the nearest spot round the site's middle that the building fits (on the deposit, for a mine)
    let best = null;
    for (let r = 0; r <= 4 && !best; r++) for (let dz = -r; dz <= r && !best; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = q.x + dx, z = q.z + dz; if (!sim.fits(type, x, z, 0).ok) continue;
      if (B[type].deposit && (q.kind === 'ore' || q.kind === 'seep')) { let on = 0; for (let j = 0; j < B[type].d; j++) for (let i = 0; i < B[type].w; i++) if (sim.terr?.[(z + j) * sim.N + x + i] === B[type].deposit) on++; if (on < 2) continue; }     // (on a world with no deposit near, a mine stands on a flat)
      best = [x, z]; break;
    }
    if (!best) continue;
    { const need = sim.slabNeed(type), w = B[type].w, d = B[type].d; let bare = true; for (let j = 0; j < d && bare; j++) for (let i = 0; i < w; i++) if (sim.slabAt(best[0] + i, best[1] + j)) { bare = false; break; }
      if (need != null && bare) sim.lay(best[0], best[1], best[0] + w - 1, best[1] + d - 1, kindOf(need), true); }
    const b = sim.place(type, best[0], best[1], 0, true); if (!b) continue;
    b.done = false; b.prog = 0; b.paid = true; sim.events.push({ t: 'placed', id: b.id }); n++;
  }
  return n;
}

// ---------------------------------------------------------------- the shared frame: the readouts, the build bar, the desk and the
// building card are FOB Commander's own now (base-hud.js); the frame keeps the top bar's name, MENU and TO THE MAP
// (the form follows the ground: a building of three forms is not given one here; sim.canPlace says which it would take)
const specOf = (k) => (sim.designable(k) ? { design: 0, parts: [] } : null);
// (GC 0.82) the base report that was here (the charter, the standings, the layout, condition and defence) is the Offices'
// windows now: EXPANSION, STANDING, PUBLICITY and DEFENCE (base-offices.js)
// what a standing building is doing right now, as short labels: [text, tone] with tone 'g' good, 'r' trouble, '' plain
// (0.58) the standing supply order, on the command post's card: what each watch's dropship may buy, and the most it may spend
function supplyRow() {
  const P = sim.supplyPlan || { mode: 'needs', cap: 0.5 }, L = sim.bill;
  const bill = L ? (() => { const got = Object.keys(GOODS).filter((g) => L.order[g]).map((g) => `${L.order[g]} ${GOODS[g].short}`); return `<div class="kv"><span>LAST DELIVERY</span><b class="${L.capped ? 'warn' : ''}">day ${Math.floor((L.day - 1) * C.DAY / C.WEEK) + 1}, ${String(Math.floor(L.hour ?? 0)).padStart(2, '0')}:00 · ${got.length ? got.join(' · ') + ` · billed ${Math.round(L.cost)} SUP` : 'nothing bought'}${L.capped ? ' (capped)' : ''}</b></div>`; })() : '';
  return `<div class="so"><i>DROPSHIP BUYS</i>${Object.entries(SUPPLY_MODES).map(([k, m]) => `<button class="plate btn sm${P.mode === k ? ' on' : ''}" data-so="${k}" title="${esc(m.desc)}">${m.short}</button>`).join('')}</div>` +
    `<div class="so"><i>SPENDS AT MOST</i>${SUPPLY_CAPS.map((c) => `<button class="plate btn sm${P.cap === c ? ' on' : ''}" data-sc="${c}" title="${c >= 1 ? 'No cap: it may spend every supply the base has.' : `It never spends more than ${Math.round(c * 100)}% of the base's supplies in one morning.`}">${c >= 1 ? 'ALL' : Math.round(c * 100) + '%'}</button>`).join('')}</div>` + bill;
}
// (GC 0.64) the Missile Silo: its warheads, and shipping one to the front
function siloRow(b) {
  const S = C.SILO, n = b.nukes || 0;
  return `<div class="kv"><span>WARHEADS</span><b class="${n ? 'up' : ''}">${n} of ${S.max}${n < S.max ? ` · next ${Math.round((b.nukeT || 0) * 100)}%` : ''}</b></div><div class="so"><button class="plate btn sm" data-nk="${b.id}" ${n ? '' : 'disabled'} title="Credits and Operations standing; the warhead is no longer here for a raid.">SHIP ONE TO THE FRONT · +${S.cr} CR</button></div>`;
}
// (GC 0.97) a bar across the top while a wave is on: who is coming, how many are left, the breaches, the wounded
function waveBar() {
  let el = $('wavebar'); const w = sim && !mode.off ? sim.wave : null;
  if (!w) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('div'); el.id = 'wavebar'; el.style.cssText = 'position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:30;pointer-events:none;background:rgba(14,10,8,.88);border:1px solid #ff4a3a;box-shadow:0 0 12px rgba(255,74,58,.35);color:#ffd36a;font:600 13px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;padding:6px 16px;text-transform:uppercase;white-space:nowrap'; document.body.appendChild(el); }
  el.hidden = false;
  const left = w.foes.filter((f) => f.st !== 'dead' && f.st !== 'gone').length, who = { bugs: 'Molt bugs', bots: 'Foundry machines', lizards: 'Talon lizards' }[sim.foe()];
  const txt = `<b style="color:#ff6a5a">WAVE</b> · ${who} from the ${['north', 'east', 'south', 'west'][w.r.dir]} · ${left} of ${w.foes.length} left${w.breach.size ? ` · <b style="color:#ff6a5a">${w.breach.size} breach${w.breach.size > 1 ? 'es' : ''}</b>` : ''}${w.through ? ` · ${w.through} got in` : ''}${w.wounded ? ` · ${w.wounded} wounded` : ''}${w.shields?.length ? ' · ' + w.shields.map((sh) => sh.ch > 0 ? `<b style="color:#7fd4ff">SHIELD ${Math.round(sh.ch / sh.max * 100)}%</b>` : '<b style="color:#ff6a5a">SHIELD DOWN</b>').join(' ') : ''}${w.drops?.some((d) => d.ph === 'in') ? ' · <b style="color:#ff6a5a">DROPSHIP INBOUND</b>' : ''}`;
  if (el._t !== txt) { el._t = txt; el.innerHTML = txt; }
}
// ---------------------------------------------------------------- the guide: how a base is played (js/modes/guide.js)
// (4 December 2026, quick to the fun: three things at a time, each learned by doing it; the first wave inside two minutes)
const TUT = [
  { t: 'THE LANDING', x: 'The <b>Command Post</b> is in your hand. Click open ground to set it down (<b>R</b> turns it). The base begins there.', done: () => !sim.callIn },
  { t: 'A GUN FIRST', x: 'A wave is coming: the clock at the top says when, and from where. Press <b>5</b> (DEFEND), then <b>GUNS</b>, and put a <b>Defence Turret</b> on the dirt beside the Command Post.', done: () => sim.b.some((b) => b.type === 'turret') },
  { t: 'HOLD THEM', x: 'Your troopers stand to and the turret fires on its own. Every kill drops salvage. <b>CALL IT</b> brings the wave on early, for more.', done: () => (sim.stats.waves || 0) >= 1 && !sim.wave },
  { t: 'GROW BETWEEN WAVES', x: 'Lay <b>DIRT</b> (key 1, drag), then build on it: <b>Barracks</b> for more troopers, an <b>Ore Mine</b> for supplies, more guns and a <b>wall</b>. The <b>ORDERS</b> card says what next.', done: () => sim.slabs().some((x) => x.done && x.cost > 0) },
  { t: 'THE WAY UP', x: 'Tap the Command Post and <b>RAISE</b> it when it is ready: Outpost, Fortress, Planetary Defence. Each opens bigger guns. W A S D moves the view; Space pauses.', last: true },
];
// PHOTO MODE (Ramzies, 1 December 2026: "Photo mode is gone I'd like it back"), as in the ground fight: the base stops, the
// interface goes away, and the camera is yours: drag to go round and tilt down to the ground, right-drag to move over it,
// the wheel to come closer. F4, Esc or DONE puts everything back as it was. js/base/view.js setPhoto is the camera
let photo = false, photoWas = false;
function setPhoto(on) {
  on = !!on; if (on === photo || !sim || !view) return;
  if (on && sim.callIn) { app.toast('Set down the Command Post first.'); return; }
  photo = on;
  if (on) { photoWas = ui.paused; if (!ui.paused) $('th-pause').click(); if (tool) setTool(tool); clearSel(); }
  else if (!photoWas && ui.paused) $('th-pause').click();
  view.setPhoto(on);
  for (const id of ['fob', 'th-top', 'th-feed', 'th-msg']) { const el = $(id); if (el) el.style.visibility = on ? 'hidden' : ''; }
  let bar = $('fb-photo');
  if (on && !bar) { bar = document.createElement('div'); bar.id = 'fb-photo'; bar.innerHTML = '<span>PHOTO MODE · drag to go round and tilt · right-drag to move · wheel to come closer · H hides this</span><button class="plate btn sm">DONE · F4</button>'; bar.style.cssText = 'position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;padding:6px 10px;background:rgba(8,12,14,.72);border:1px solid rgba(255,255,255,.18);font:12px/1.2 var(--mono, monospace);letter-spacing:.08em;color:#e6eadc;z-index:30'; bar.querySelector('button').onclick = () => setPhoto(false); $('th-stage').appendChild(bar); }
  if (bar) bar.hidden = !on;
}
function setTool(t) {
  tool = tool === t ? null : t; sel = 0; view.select(null);
  view.setGhost(null); view.showLine(null); view.setSlabGhost(null);
  audio.click(); hud.buildBar(true); hud.selPanel(); hud.pointerTip(null); hud.slabCard(null); showSites();
  view.showResources(!!(tool && B[tool]?.deposit));     // (piece 4) a mine or an extractor in hand: the ore and the seeps marked on the ground
}
const clearSel = () => { sel = 0; view.select(null); hud.selPanel(); };
function demolish() { const b = sim.byId(sel), s0 = sim.supplies, r = sim.demolish(sel); if (r === false || (r && r.ok === false)) { audio.deny(); if (r && r.why) app.toast(r.why); } else { audio.baseDown(); if (b && sim.supplies > s0) hud.floatWorld(b.x + b.w / 2, b.z + b.d / 2, 1, `+${Math.round(sim.supplies - s0)} SUP`, 'up'); clearSel(); } }     // (GC 0.85: the refund rises off it)

// ---------------------------------------------------------------- pointing: roads, zones, buildings, the camera
const tileOf = (e) => { const p = view.pick(e.clientX, e.clientY); return [Math.floor(p.x), Math.floor(p.z)]; };
function tileAt(e) {
  const p = view.pick(e.clientX, e.clientY);
  if (!tool) return p;
  // (free placement: Ramzies, 1 December 2026) centred on the pointer, turned the way it was turned by hand (R), on any
  // foundation good enough for it. Nothing snaps it to a plot, and nothing turns it for you
  const d = B[tool], w = rot % 2 ? d.d : d.w, dd = rot % 2 ? d.w : d.d;
  return { ...p, tx: Math.round(p.x - w / 2), tz: Math.round(p.z - dd / 2), rot };
}
// the blueprint of the building in hand, where the pointer is: drawn, and labelled with whether it can go there
let lastPt = null;
function showGhost(x, y) {
  lastPt = { x, y }; const e = { clientX: x, clientY: y }, t = tileAt(e), sp = specOf(tool), c = sim.canPlace(tool, t.tx, t.tz, t.rot, sp);
  view.setGhost(tool, t.tx, t.tz, t.rot, c.ok, ghostSpec(t, c, sp)); hud.placeCard(tool, c, x, y, { x: t.tx, z: t.tz, rot: t.rot });
}
// (player feedback on 0.99.12: "We lost the manual ability to rotate buildings") a quarter turn, by the key (R) or the TURN
// button on the build bar: the blueprint turns where it is
function turn() { rot = (rot + 1) % 4; audio.click(); if (tool && !isRoad(tool) && !isSlabT(tool)) { if (lastPt) showGhost(lastPt.x, lastPt.y); hud.buildBar(true); } }
// what the blueprint is drawn as: a building of three forms in the form the ground under the pointer gives it
const ghostSpec = (t, c, sp) => (sim.hasStd(tool) ? { std: c.std ?? sim.formAt(tool, t.tx, t.tz, t.rot) } : sp);
// things put up several at a time: the tool stays in hand after each (Shift keeps any tool in hand)
const KEEP = new Set(['flag', 'banner', 'hdbanner', 'tree', 'planter', 'lookout', 'turret', 'flood', 'solar', 'speaker', 'vend']);
const lineEnd = (e) => { const p = view.pick(e.clientX, e.clientY); return sim.snapLine({ x: p.x, z: p.z }, e.shiftKey ? 'free' : hud.snap(), ROADS[tool].k || 'wall', roadDrag); };   // SNAP on the WALLS tab (G); Shift draws free
// (GC 0.87) laying a foundation: from where the drag began (or the tile under the pointer) to the tile under it now
const slabNow = (e) => { const t = tileOf(e), a = slabDrag || t, k = tool.slice(5); return { k, c: sim.layCheck(a[0], a[1], t[0], t[1], k) }; };
function slabHover(e) { const { k, c } = slabNow(e); view.setSlabGhost(c, k, c.ok); hud.slabCard(c, k, e.clientX, e.clientY); }
// (a gate is put into a wall with a click) where it would open, and whether it can
function gateHover(e) { const p = view.pick(e.clientX, e.clientY), c = sim.checkGate(p.x, p.z); if (c.a) view.showLine(c.a, c.b, 1, c.ok, false); else view.showLine(null); hud.pointerTip(c.ok ? `A gate here · ${c.cost} supplies` : c.why, e.clientX, e.clientY); }
// (GC 0.78) a graphics driver can drop the 3D view, most often while the browser tab is in the background: the HUD keeps
// working over a black screen. The browser is asked for the view back; if it has not given it back in a few seconds, the
// view is built again on a fresh canvas, where it was looking. Coming back to the tab, the view is sized and checked again.
let lostT = 0;
function watchView() {
  view.onLost = (lost) => {
    clearTimeout(lostT);
    if (!lost) { view.resize(); view.r.shadowMap.needsUpdate = true; return; }
    if (!mode.off) ui.message('THE 3D VIEW DROPPED OUT · BRINGING IT BACK', 2600);
    lostT = setTimeout(() => { if (view.lost) rebuildView(); }, 3000);
  };
}
function rebuildView() {
  const old = view, fresh = canvas.cloneNode(false);     // the same id and classes; no context yet
  canvas.replaceWith(fresh); canvas = fresh;
  view = new View(canvas); bind(true); watchView();
  view.setQuality(app.settings.quality || 'auto');
  if (sim) { view.attach(sim, life); view.target.copy(old.target); view.zoom = view.zoomT = old.zoomT; view.yaw = view.yawT = old.yawT; view.resize(); }
  try { old.r.dispose(); } catch { /* the old context is gone already */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !view || mode.off) return;
  const gl = view.r.getContext();
  if (gl && gl.isContextLost && gl.isContextLost() && !view.lost) { view.lost = true; view.onLost(true); }     // a loss the page was not told about
  else if (!view.lost) { view.resize(); view.r.shadowMap.needsUpdate = true; }
});
function bind(canvasOnly = false) {     // (GC 0.78: canvasOnly, for a view built again on a fresh canvas)
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (mode.off) return;
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; drag = null; roadDrag = null; slabDrag = null; view.showLine(null); return; }
    if (isSlabT(tool) && e.button === 0) { slabDrag = tileOf(e); drag = null; slabHover(e); return; }
    if (isRoad(tool) && e.button === 0) { roadDrag = tool === 'unroad' || tool === 'gate' ? { bull: true } : lineEnd(e); drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, btn: e.button, moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode.off) return;
    const p0 = ptrs.get(e.pointerId);
    if (p0) {
      const dx = e.clientX - p0.x, dy = e.clientY - p0.y; p0.x = e.clientX; p0.y = e.clientY;
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x); view.zoomBy(pinch.d / Math.max(1, d)); view.spin(-(ang - pinch.ang)); pinch.d = d; pinch.ang = ang; return; }
      if (drag) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true; if (drag.moved) { if (photo) { if (drag.btn === 2 || drag.btn === 1) view.pan(dx, dy); else { view.spin(-dx * 0.008); view.tiltBy(dy * 0.006); } } else if (drag.btn === 2 || drag.btn === 1) view.spin(-dx * 0.008); else view.pan(dx, dy); } }
    }
    if (photo) return;
    if (isSlabT(tool) && !drag?.moved) { slabHover(e); return; }
    if (roadDrag && !roadDrag.bull) { const end = lineEnd(e), c = sim.checkLine(roadDrag, end, ROADS[tool].k); view.showLine(roadDrag, end, 1, c.ok, isLine(ROADS[tool].k)); hud.pointerTip(!c.ok && c.why && c.why !== 'Too short' ? c.why : null, e.clientX, e.clientY); return; }
    if (tool === 'gate' && !drag?.moved) { gateHover(e); return; }
    if (tool && !isRoad(tool) && !isSlabT(tool)) showGhost(e.clientX, e.clientY);     // (GC 0.84) and why not, at the pointer; (GC 0.86) on a blueprint's label
    else hud.pointerTip(null);
  });
  const up = (e) => {
    if (mode.off) return;
    ptrs.delete(e.pointerId);
    if (photo) { drag = null; pinch = null; return; }
    if (slabDrag) {     // (GC 0.87) lay it
      const { k, c } = slabNow(e); slabDrag = null;
      if (!c.ok) { audio.deny(); app.toast(c.why || 'It cannot go there.'); slabHover(e); return; }
      const sl = sim.lay(c.x, c.z, c.x + c.w - 1, c.z + c.d - 1, k); snd.cue('build_place', 'podLand'); hud.buildBar();
      if (sl) hud.floatWorld(sl.x + sl.w / 2, sl.z + sl.d / 2, 0.5, `−${sl.cost} SUP`, 'down');
      slabHover(e); return;
    }
    if (roadDrag) {
      let ok;
      if (tool === 'unroad') { const p = view.pick(e.clientX, e.clientY); ok = sim.removeLine(p.x, p.z); if (!ok && sim.why) { app.toast(sim.why); sim.why = null; } }
      else if (tool === 'gate') { const p = view.pick(e.clientX, e.clientY), c = sim.checkGate(p.x, p.z); ok = c.ok && !!sim.openGate(p.x, p.z); if (!ok && c.why) app.toast(c.why); }
      else { const end = lineEnd(e), c = sim.checkLine(roadDrag, end, ROADS[tool].k); ok = c.ok && sim.drawLine(roadDrag, end, ROADS[tool].k); if (!ok && c.why && c.why !== 'Too short') app.toast(c.why); }
      roadDrag = null; view.showLine(null); if (ok) snd.cue('build_place', 'podLand'); else audio.deny(); hud.buildBar(); return;
    }
    if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; return; }
    const d = drag; drag = null; if (!d || d.moved) return;
    if (d.btn === 2) { if (tool) setTool(tool); else clearSel(); return; }
    if (tool) {
      const t = tileAt(e), sp = specOf(tool), ok = sim.canPlace(tool, t.tx, t.tz, t.rot, sp);
      if (!ok.ok) { audio.deny(); app.toast(ok.why || 'It cannot go there.'); return; }
      const s0 = sim.supplies, first = !!sim.callIn, nb = sim.place(tool, t.tx, t.tz, t.rot, false, sp); snd.cue('build_place', 'podLand'); hud.buildBar();
      if (nb && sim.supplies < s0) hud.floatWorld(nb.x + nb.w / 2, nb.z + nb.d / 2, 1, `−${Math.round(s0 - sim.supplies)} SUP`, 'down');     // (GC 0.85) what it cost, where it went
      if (!KEEP.has(tool) && !e.shiftKey) setTool(tool);
      if (first && !sim.callIn && sim.clockOn()) hud.openGroup('guns');     // (4 December 2026) the post down: the guns, open, for the first wave
      return;
    }
    const p = view.pick(e.clientX, e.clientY); sel = p.bid || 0; view.select(sel ? sim.byId(sel) : null);
    if (sel) audio.click(); hud.selPanel();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointerleave', () => { if (hud) { hud.pointerTip(null); hud.slabCard(null); } if (view && !slabDrag) view.setSlabGhost(null); });     // (GC 0.84)
  canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); drag = null; pinch = null; roadDrag = null; slabDrag = null; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (photo) view.dolly(Math.exp(e.deltaY * 0.0012)); else view.zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  if (canvasOnly) return;
  window.addEventListener('keydown', (e) => {
    if (mode.off || e.target.tagName === 'INPUT') return;
    if (e.code === 'F4' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); setPhoto(!photo); return; }
    if (photo) { e.stopImmediatePropagation(); if (e.code === 'Escape') { e.preventDefault(); setPhoto(false); } else if (e.code === 'KeyH') { const b = $('fb-photo'); if (b) b.style.visibility = b.style.visibility === 'hidden' ? '' : 'hidden'; } else if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'].includes(e.code)) return; else held.add(e.code); if (e.code === 'KeyQ') view.spin(-0.3); else if (e.code === 'KeyE') view.spin(0.3); return; }
    held.add(e.code); const a = KB.actionOf(e.code);     // (GC 0.73) the player's own keys (js/core/binds.js)
    if (a === 'rotate') turn(); else if (a === 'turnLeft') view.spin(-0.3); else if (a === 'turnRight') view.spin(0.3);
    else if (e.code === 'Escape' && hud && hud.offices() && hud.offices().isOpen()) { e.stopImmediatePropagation(); hud.offices().close(); }     // (GC 0.82)
    else if (e.code === 'Escape' && tool) { e.stopImmediatePropagation(); setTool(tool); } else if (e.code === 'Escape' && sel) { e.stopImmediatePropagation(); clearSel(); } else if (a === 'pause') { e.preventDefault(); $('th-pause').click(); }
    else if (a && a.startsWith('build') && !e.repeat) hud.word(+a.slice(5) - 1); else if (a === 'land') hud.lensKey('lens5'); else if (a === 'snap') hud.cycleSnap(); else if (a === 'slower' || a === 'faster') { const b = document.querySelector(`#fob [data-fb="${a === 'slower' ? 'slow' : 'fast'}"]`); if (b) b.click(); }     // (GC 0.81)
  }, true);
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  new ResizeObserver(() => { if (!mode.off && view) view.resize(); }).observe($('th-stage'));
}

// (the war map) the landing's wave is over: one card, HELD or LOST, then TO THE MAP (docs/vision/fob-commander.md section 6)
const WHO = { foundry: 'The Foundry', molt: 'The Molt', talon: 'The Talon' };
function mapResult() {
  if (mode.off || !mapWave || !mapWave.out) return;
  const held = mapWave.out !== 'overrun', w = args.system.name, who = WHO[mapWave.faction] || 'The enemy';
  $('modal').innerHTML = `<div class="plate mbox"><h2>${held ? 'HELD' : 'LOST'}</h2><p>${held ? `${who}'s landing at ${w} is thrown back.` : `${who} has taken the ground at ${w}, and the base with it.`}</p><p class="dim">${String(mapWave.text || '').replace(/[&<>"]/g, '')}</p><button class="plate btn go" data-x="map">TO THE MAP</button></div>`;
  $('modal').hidden = false; audio[held ? 'win' : 'lose']();
  $('modal').querySelector('[data-x=map]').onclick = () => { $('modal').hidden = true; audio.click(); app.leavePost(); };
}

// (the war map; FOB Commander's guide, section 6) the landing's briefing, one card over the base when it opens: who, how many,
// from which side, and how long to make ready; the base waits under it until READY
function mapBrief(W) {
  const who = WHO[W.faction] || 'The enemy', k = W.size <= 2 ? 'a raiding party' : W.size <= 4 ? 'a swarm' : 'a full assault', side = ['north', 'east', 'south', 'west'][W.dir % 4];
  const mins = Math.round(W.countdown / (C.WEEK / 24) * 60);
  if (!ui.paused) $('th-pause')?.click();
  $('modal').innerHTML = `<div class="plate mbox"><h2>LANDING AT ${String(args.system.name).toUpperCase()}</h2><p>${who} is coming down on ${args.system.name}: ${k}, from the ${side}. About ${mins >= 90 ? `${Math.round(mins / 60)} hours` : `${mins} minutes`} of the base's time to make ready: close the wall, man the turrets, switch the power.</p><p class="dim">Hold the base and the landing is thrown back. Lose the command post and the ground falls with it. Leave before it ends and the map settles it from where the wave stands.</p><button class="plate btn go" data-x="ready">READY</button></div>`;
  $('modal').hidden = false;
  $('modal').querySelector('[data-x=ready]').onclick = () => { $('modal').hidden = true; audio.click(); if (ui.paused) $('th-pause')?.click(); };
}
// how much of the wave still stands (1 before it comes, 0 when it is broken): the map settles a wave left part-way from it
const waveLeft = () => { const w = sim && sim.wave; if (!w || !w.foes.length) return mapWave && mapWave.out ? 0 : 1; return w.foes.filter((f) => f.st !== 'dead' && f.st !== 'gone').length / w.foes.length; };

// (4 December 2026, impact: "a satisfying moment when a wave breaks") the last of them down: the word across the screen with
// the wave's number, a ring of light out from the Command Post, the camera kicked, the salvage rising off the post, a
// victory sting; overrun, the same weight the other way
function waveBroken(ev) {
  const won = ev.out !== 'overrun', n = ev.n ? `WAVE ${ev.n} ` : '';
  ui.message(ev.out === 'repelled' ? `${n}BROKEN` : ev.out === 'held' ? `${n}BEATEN OFF` : 'OVERRUN', 3600);
  const [hx, hz] = sim.heart(), W3 = view.wave3d;
  if (W3) { W3.ring(hx, hz, won ? 16 : 9, won ? '#5ad6e8' : '#ff4a3a', 1.3); W3.glow(hx, 1.2, hz, won ? 6 : 4, won ? '#bff4ff' : '#ff6a4a', 0.5, 1.8); }
  view.kick(won ? 0.3 : 0.6);
  if (won && ev.bounty) hud.floatWorld(hx, hz, 2.6, `+${ev.bounty} SALVAGE`, 'up big');
}

// ---------------------------------------------------------------- the mode
const mode = {
  off: true,
  init(a, frame) { app = a; ui = frame; audio = a.audio; canvas = $('v-base'); snd = makeWaveSound(audio); },
  settings(s) { if (view) { view.setQuality(s.quality || 'auto'); view.shakeMul = s.shake ?? 1; view.reduceFlash = !!s.reduceFlash; } },     // (and SCREEN SHAKE, FLASHING: the wave's impact)     // (GC 0.75) OPTIONS changed while the post is open
  async enter(a) {
    args = a; mode.off = false;
    const sys = a.system, saved = app.siteLoad('base', sys.id), f = baseFaction(sys), W0 = sys.worlds[sys.key];
    if (a.warmap) f.planet = W0.name;     // (the war map) the base stands on the map's own world
    let loaded = null; try { if (saved) loaded = new Sim({ state: saved }); } catch (err) { console.error(err); }
    if (saved && !loaded && app.siteBad) app.siteBad('base', sys.id, saved);     // (GC 0.98.2) set aside, not written over
    sim = loaded || new Sim({ faction: f, diff: 'recruit', seed: 5000 + sys.id * 101 + (((app.camp.war && app.camp.war.seed) || app.camp.soloSeed || 0) % 997), biome: a.warmap ? BIOME_FOR[W0.type] : a.alone ? a.alone.biome : undefined });
    if (!loaded && !app.tutorial && !a.warmap) { const n = upgrade('seed'); sim.credits += n * 200; sim.supplies += n * 600; }     // (GC 0.69) the STORE's seed money (not in a campaign: one purse)
    // (the war map) opened from the new map: its credits are the war's (one purse, hub call 3), and its attacks come from the
    // map (a Foundry landing is its wave), not from its own threat meter
    sim.loans = []; sim.marketInit?.();     // (FOB Commander's guide, publicity out: no loans and no market, campaign or alone; a loan in an old save is written off)
    // (FOB Commander's guide, items 4 and 5) played alone and set up (js/base/setup.js): the world's sites; its enemy; its
    // situation, the difficulty (pacified: no raids; not pacified: half its sites held by the enemy's remnants, and raids;
    // under attack: raids, as before). Kept in the base's save (sim.alone); a base from before has no setup and no sites
    if (!loaded && !a.warmap && a.alone) { const A = a.alone; sim.alone = { ...A }; sim.sites = makeSites(sim, Math.max(1, Math.min(4, A.size | 0 || 3)));
      if (A.foe && A.foe !== 'any') sim.foeK = { molt: 'bugs', foundry: 'bots', talon: 'lizards' }[A.foe];
      if (A.situation === 'unrest') holdSites(Math.ceil(sim.sites.length / 2), A.foe && A.foe !== 'any' ? A.foe : ({ bots: 'foundry', bugs: 'molt', lizards: 'talon' }[sim.foe()] || 'foundry')); }
    if (!a.warmap && sim.alone) { sim.noRaids = sim.alone.situation === 'pacified'; if (sim.noRaids && sim.raid && !sim.raid.map) sim.raid = null; }
    if (a.warmap) { sim.credits = a.warmap.credits; sim.noRaids = true; if (sim.raid && !sim.raid.map) sim.raid = null;
      // one purse: no Founding Charter loan (one taken before is written off), no market, no rival bases (sim.campaign)
      sim.campaign = true; sim.loans = []; sim.marketInit?.(); if (sim.market) { sim.market.offers = []; sim.market.shocks = []; }
      // the world's ground slots are sites on the land, one for each point of its size, placed once (js/base/sites.js)
      if (!sim.sites || !sim.sites.length) sim.sites = makeSites(sim, Math.max(1, W0.size || 2));
      holdSites(a.warmap.held | 0, a.warmap.heldBy); }     // (a world not yet pacified: its held sites, as the map has them)
    sim.mapNext = a.warmap ? (a.warmap.next || { eta: null }) : null;     // (the slim top bar: the next landing the map saw coming at this world)
    // what the map built while the base was shut comes in as blueprints on its sites
    let delivered = 0; if (a.warmap && Array.isArray(a.warmap.slots)) delivered = deliverSlots(a.warmap.slots);
    // (the war map) a base you have played kept working while you were away, at its slower pace: those days run now
    siteT = sim.t;     // (the held sites are taken in the base's own time, the days it ran away too)
    // (a base still in its landing has not begun: nothing ran while away)
    let away = 0; if (a.warmap && loaded && a.warmap.catchUp > 0 && !sim.callIn) { const T = a.warmap.catchUp * C.WEEK; for (let t = 0; t < T; t += 1) { sim.step(1); sim.drain(); } away = a.warmap.catchUp; }
    if (a.warmap) takeSites();
    // (the war map) an enemy is landing here (the Foundry, the Molt or the Talon, W.faction): its wave, from the side the map names, after a short countdown
    mapWave = null;
    if (a.warmap && a.warmap.wave) { const W = a.warmap.wave, k = W.size <= 2 ? 'raiders' : W.size <= 4 ? 'swarm' : 'assault';
      sim.foeK = { molt: 'bugs', foundry: 'bots', talon: 'lizards' }[W.faction] || 'bots'; sim.lastRaid = null; sim.raid = { k, size: W.size, week: sim.week, wt: sim.wt + W.countdown, dir: W.dir % 4, map: true }; mapWave = { out: null, faction: W.faction }; }
    sim.faction = { ...sim.faction, ...f };
    await ensureLogo(sim.faction.logo);
    if (!view) { view = new View(canvas); bind(); watchView(); }
    view.setQuality(app.settings.quality || 'auto');     // (GC 0.75) GRAPHICS, in OPTIONS
    view.shakeMul = app.settings.shake ?? 1; view.reduceFlash = !!app.settings.reduceFlash;     // (4 December 2026) SCREEN SHAKE and FLASHING
    life = new Life(sim); view.attach(sim, life); landOn = false; showSites();
    if (delivered) ui.message(`${delivered} BUILDING${delivered > 1 ? 'S' : ''} FROM THE MAP`, 3000);
    view.lookAt(...sim.heart());
    view.zoomT = view.zoom = sim.callIn ? 11 : 16;
    view.resize();
    acc = 0; tool = null; sel = 0; hover = null; saveT = 25; ui.speeds = [1, 2, 4];
    if (!hud) { hud = makeHud({ app, ui, audio, sim: () => sim, view: () => view, tool: () => tool, setTool, sel: () => sel, clearSel, demolish, specOf, supplyRow, siloRow, turn, photo: (on) => setPhoto(on), rot: () => rot, onLens: (k) => { landOn = k === 'land'; showSites(); }, select: (id) => { sel = id; view.select(sim.byId(id)); audio.click(); hud.selPanel(); }, toast: (t) => app.toast(t) }); hud.mount(); }
    hud.show(true);
    if (a.warmap && a.warmap.wave && mapWave && !mapWave.out) setTimeout(() => { if (!mode.off && mapWave && !mapWave.out) mapBrief(a.warmap.wave); }, 700);     // (the landing's briefing card)
    tut = app.tutorial ? makeGuide(TUT, { key: TUT_KEY, tutorial: app.tutorial, words, audio, exit: () => app.leavePost() }) : null;     // (GC 0.81) outside the tutorial, the task board's ORDERS teach the base
    $('th-where').textContent = sim.faction.base;
    hud.reset(); if (tut) tut.tick(); else { const co = $('th-coach'); if (co) co.hidden = true; }
    // (the landing) nothing stands: the Command Post is in hand from the first moment, to be set down where the Commander chooses
    if (sim.callIn) { tool = 'hq'; hud.buildBar(true); }
    if (!loaded) ui.message('THE LANDING', 2600);
    if (sim.callIn) ui.feed('BASE: You are down, Commander. Choose where the base begins: set down the Command Post (R turns it). Nothing else is placed for you.', 'radio');
    else ui.feed(`BASE: Welcome back, Commander. Day ${(sim.time && sim.time.cday) || 1}.${away >= 0.5 ? ` The base kept working while you were away: ${Math.round(away)} day${Math.round(away) === 1 ? '' : 's'} of it, at half pace.` : ''}`, 'radio');     // (GC 0.79: the day the top bar shows)
  },
  store() { if (sim && args) { try { app.siteSave('base', args.system.id, sim.save()); } catch (err) { console.error(err); } } },
  report() { const s = sim.stage || 0, r = sim.rates(), net = r.crNet + r.supNet; return { ...(args && args.warmap ? { credits: sim.credits, def: sim.raidStrength(), troops: sim.troops.length, wave: mapWave ? mapWave.out || 'unfinished' : null, waveLeft: mapWave && !mapWave.out ? waveLeft() : null, slots: siteSlots(), held: (sim.sites || []).filter((q) => q.held).length } : {}), profit: sim.flow.days.length > 0 ? net > 0 : null, net,     /* (GC 0.98.1) null: no day closed yet, too soon to say */ level: Math.min(4, s + 1), charter: C.STAGES[s].name, troops: sim.troops.length }; },
  leave() { setPhoto(false); mode.store(); mode.off = true; snd.stop(); held.clear(); if ($('wavebar')) $('wavebar').hidden = true; if (hud) hud.show(false); if (tut) tut.hide(); tut = null; if (view) { view.setGhost(null); view.showLine(null); view.setSlabGhost(null); } },
  frame(dt, now, real) {
    if (!sim) return;
    const fx = (KB.held('panRight', held) ? 1 : 0) - (KB.held('panLeft', held) ? 1 : 0), fz = (KB.held('panUp', held) ? 1 : 0) - (KB.held('panDown', held) ? 1 : 0);
    if (fx || fz) view.move(fx, fz, real);
    takeSites();     // (the war map) held sites taken by the strongpoints in reach, in the base's own time
    if (dt > 0) {
      acc += dt * Sim.rate(); let n = 0;
      try { while (acc >= 0.1 && n++ < 40) { sim.step(0.1); acc -= 0.1; } } catch (err) { console.error(err); acc = 0; }
      if (n >= 40) acc = 0;
      if (sim.wave) { let left = Math.min(dt, 0.25); while (left > 1e-6) { const h = Math.min(0.05, left); sim.waveStep(h); left -= h; } }     // (GC 0.97) a wave runs in the game's own time, not the slow base clock
      for (const ev of sim.drain()) {
        life.event(ev); snd.event(ev, sim, view);
        if (ev.t === 'say') ui.feed(`${CH[ev.ch] || String(ev.ch || 'base').toUpperCase()}: ${ev.text}`, 'radio');
        else if (ev.t === 'built') { showSites(); snd.cue('build_done', 'ready', 0.6); hud.buildBar(); const b = sim.b.find((o) => o.id === ev.id); if (b && !ev.refit) note(app.tutorial ? {} : { built: 1 }, [['building', b.type]]); }
        else if (ev.t === 'week') { audio.objective(); hud.buildBar(); if (!app.tutorial) note({ baseDays: 1, baseFirst: ev.rank === 0 ? 1 : 0, baseReview: ev.review || 0 }); }
        else if (ev.t === 'desk') audio.chirp();
        else if (ev.t === 'cash') hud.cash(ev);
        else if (ev.t === 'kill') hud.floatWorld(ev.x, ev.z, 1.6, `+${ev.sup}`, 'up kill');     // (4 December 2026) a kill pays where it fell     // (GC 0.85) money made, rising off where it was made
        else if (ev.t === 'milestone') { audio.objective(); ui.message('MILESTONE', 2400); hud.buildBar(true); }     // (GC 0.84)
        else if (ev.t === 'raidAlarm') { snd.siren(); ui.message(sim.raid && sim.raid.clock ? `WAVE ${sim.raid.n} INBOUND · ${['NORTH', 'EAST', 'SOUTH', 'WEST'][sim.raid.dir]}` : 'MOVEMENT AT THE WIRE', 3000); }
        else if (ev.t === 'waveStart') {     // (GC 0.97) the wave comes: the siren, and the view turns to the side it comes from
          snd.siren(); ui.message('STAND TO', 3200); view.kick(0.18);
          const w = sim.wave; if (w) { const fx = w.foes.reduce((q, f) => q + f.x, 0) / w.foes.length, fz = w.foes.reduce((q, f) => q + f.z, 0) / w.foes.length, [gx, gz] = w.goal; view.target.set(view.wx(gx + (fx - gx) * 0.55), 0, view.wx(gz + (fz - gz) * 0.55)); view.zoomT = Math.max(view.zoomT, 14); }
        }
        else if (ev.t === 'breach') { view.wave3d?.breach(ev.i); ui.message('THE WALL IS BREACHED', 2400); }
        else if (ev.t === 'siloFired') { ui.message('WARHEAD AWAY', 2400); ui.feed(`DEFENCE: The Missile Silo met them as they formed up. ${ev.n} of them will not be coming.`, 'radio'); }     // (GC 0.98.2)
        else if (ev.t === 'shieldDown') { snd.siren(); ui.message('SHIELD DOWN', 2200); view.kick(0.3); }
        else if (ev.t === 'dropLand') { view.kick(ev.inside ? 0.35 : 0.15); view.wave3d?.blast(ev.x, ev.z, 2.2, '#ffcf8a'); if (ev.inside) ui.message('DROPSHIP INSIDE THE WALL', 2400); }
        else if (ev.t === 'waveEnd') waveBroken(ev);
        else if (ev.t === 'raid' && ev.wave && mapWave && !mapWave.out) { mapWave.out = ev.out; mapWave.text = ev.text; setTimeout(mapResult, 2200); }     // (the war map) the landing's wave is over
      }
      life.update(dt);
    }
    if (sim.time) view.setTime(sim.time.hour);
    waveBar();
    snd.frame(sim, view, dt);     // (before the view drains the wave's blasts)
    if (!view.lost) view.frame(real);
    hud.layout(real);
    if ((hudT -= real) <= 0) { hudT = 0.3; hud.tick(); if (tut) tut.tick(); }
    if ((saveT -= real) <= 0) { saveT = 25; mode.store(); }
  },
  // for the browser checks: put down the start of a base and run a few days
  // for the browser checks: the landing done for them (the Command Post, and a Landing Pad on the landing zone, as a
  // base had them before the landing), with nothing in hand
  settle(clock = false) { if (!sim || !sim.callIn) return false; if (!clock) sim.clockOff = true; sim.autoPost(true); if (tool === 'hq') setTool('hq'); hud.buildBar(true); view.lookAt(...sim.heart()); return true; },
  fast() {
    mode.settle();
    const hq = sim.post(); let laid = null;
    for (const [ox, oz] of [[hq.w + 2, 0], [-9, 0], [0, hq.d + 2], [0, -7]]) { const x = hq.x + ox, z = hq.z + oz; if (sim.layCheck(x, z, x + 6, z + 4, 'dirt').ok) { laid = sim.lay(x, z, x + 6, z + 4, 'dirt', true); break; } }
    for (let i = 0; i < 4000; i++) sim.step(0.1);
    sim.drain();
    return { laid: !!laid, at: laid ? [laid.x, laid.z, laid.w, laid.d] : null, buildings: sim.b.length, day: sim.time && sim.time.day };
  },
  // the tests: a building's card opened as a click on it would
  photo(on) { setPhoto(on); return photo; },
  select(id) { sel = id || 0; view.select(sel ? sim.byId(sel) : null); hud.selPanel(); },
  get sim() { return sim; }, get view() { return view; }, get snd() { return snd; },
};
export default mode;
