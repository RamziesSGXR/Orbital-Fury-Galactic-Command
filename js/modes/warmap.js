// THE WAR MAP (docs/CAMPAIGN.md step 2; docs/vision/war-map.md): the new campaign, as a preview beside the old war room.
// The rules are js/warmap/sim.js (a War, headless); the board js/warmap/view.js; the panels js/warmap/panels.js; this is
// the game round them: the clock, input, the panels on screen, the battle panel's choices, the end, and the save.
// Time runs (a day every TIME.daySec seconds at 1x; 2x and 4x) and stops by itself only for a battle waiting; after a
// battle the map stays paused, the change shown on the board and written in the list (the hub's call 5).
//
// Controls: click a world to open its panel; click a fleet (its mark, or its card in the panel), then SEND (or M) and a
// world, or right click a world, to move it; drag on the board to slide it, drag with the right or middle button to turn
// it, the wheel to zoom; double click a world to swoop to it. Space pauses, 1 2 3 are 1x 2x 4x. In a world's panel: S
// raises the station, Q W E R T Y queue a corvette, frigate, transport, destroyer, cruiser, carrier, L lands. In the
// battle panel: R resolve, P pull back. Tab steps through your fleets, F swoops to the selected world. By touch: tap,
// one finger slides the board, two pinch and turn it. Nothing needs a hover. V opens the Vanguards (step 4), over the paused
// map; V or Escape closes it.
import { WarView } from '../warmap/view.js';
import { War, adjOf } from '../warmap/sim.js';
import * as P from '../warmap/panels.js';
import { TIME, SAVE_KEY, SIDE, TYPES, POSTS, CLEARANCE, stationDefOf, orbitOf } from '../warmap/config.js';
import { sfx as bankSfx, music as bankMusic } from '../core/soundbank.js';
import { livery } from '../core/livery.js';
import { vgHtml } from '../warmap/vgscreen.js';
import { rename as vgRename, recruit as vgRecruit, teamsAt, handOff, canSend as vgCanSend, send as vgSendTeam, board as vgBoard, disembark as vgDisembark, raiseNew as vgRaise, fit as vgFit, canFit as vgCanFit } from '../warmap/vanguards.js';
import { remember } from '../core/career.js';
import { artStill } from '../core/lineart.js';
import { guideNow, newGuide, firstTarget } from '../warmap/guide.js';     // (the guided opening of a first war)

let app, ui, audio, canvas, view = null, g = null, hud = null;
let sel = null, fleet = null, tool = null, pick = new Set(), slot = null, battleOpen = null, odds = null, overShown = false;
let pending = null;     // a battle being fought in another game: { id, est }
let clearOpen = false;     // (step 5) the clearance panel
let vg = null, vgPaused = false, vgArt = null, vgSend = null;     // (step 4) the Vanguards screen: { tab, team, pick }; whether opening it paused the map; the figures
let hudT = 0, tickT = 0, tickN = 0, saveT = 0, sigL = '', sigW = '', now = 0, lastTap = { w: null, t: 0 }, seenBattles = new Set(), told = false;
const $ = (id) => document.getElementById(id);
const els = new Map();     // the marks over the board, one element a key

function hueOf(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, gg = ((n >> 8) & 255) / 255, bl = (n & 255) / 255, mx = Math.max(r, gg, bl), mn = Math.min(r, gg, bl), d = mx - mn; if (!d) return -1;
  const h = mx === r ? ((gg - bl) / d) % 6 : mx === gg ? (bl - r) / d + 2 : (r - gg) / d + 4; return (h * 60 + 360) % 360; }
// your livery's glow, unless it would read as an enemy's colour (or "act now"): then the default cyan (hub call 1)
function ownColour() {
  let c = SIDE.fed.colour; try { c = (livery().colours.glow || c).toLowerCase(); } catch { /* no livery yet */ }
  const h = hueOf(c); if (h < 0) return c;
  for (const e of ['#ff6a4d', '#ff9a3d', '#b58cff', '#f5d547']) { const k = hueOf(e), d = Math.min(Math.abs(h - k), 360 - Math.abs(h - k)); if (d < 28) return SIDE.fed.colour; }
  return c;
}

function buildHud() {
  hud = document.createElement('div'); hud.id = 'wm-hud'; hud.className = 'hidden';
  hud.innerHTML = `<div id="wm-marks"></div><aside id="wm-list" class="plate"></aside><aside id="wm-world" class="plate hidden"></aside>
    <div id="wm-tip" class="hidden"></div><div id="wm-battle" class="hidden"></div><div id="wm-guide" class="hidden"></div><div id="wm-result" class="hidden"></div><button id="wm-alert" class="hidden" type="button"></button><div id="wm-vg" class="hidden"></div>
    <div id="wm-ticker"><b>NEWS</b><span id="wm-news"></span></div>`;
  $('th-stage').appendChild(hud);
  hud.addEventListener('click', onClick);
  $('wm-alert').addEventListener('click', (e) => { e.stopPropagation(); jumpAlert(); });
  $('wm-result').addEventListener('click', (e) => { e.stopPropagation(); hideResult(); });
  hud.addEventListener('change', (e) => { const c = e.target.closest('[data-pick]'); if (c) { const i = +c.dataset.pick; if (c.checked) pick.add(i); else pick.delete(i); drawPanels(true); } });
  // (step 4) a name changed on the Vanguards screen: kept as it is typed; Enter is done
  hud.addEventListener('input', (e) => { const c = e.target.closest('#wm-vg input[data-vg]'); if (c) vgName(c); });
  hud.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('#wm-vg input')) e.target.blur(); });
  // the marks are moved every frame: they are taken on the press, so a redraw between press and release cannot lose them
  $('wm-marks').addEventListener('pointerdown', (e) => { const m = e.target.closest('[data-world],[data-fleet],[data-team]'); if (!m) return; e.preventDefault(); e.stopPropagation(); onMark(m.dataset, e.button === 2); });
  $('wm-marks').addEventListener('contextmenu', (e) => e.preventDefault());
  $('wm-marks').addEventListener('dblclick', (e) => { const m = e.target.closest('[data-world]'); if (m) swoop(+m.dataset.world); });
}
function tip(t) { const el = $('wm-tip'); if (!el) return; el.textContent = t || ''; el.classList.toggle('hidden', !t); }
// the guided opening (js/warmap/guide.js): one prompt at a time over the map, what it points at glowing; SKIP THE GUIDE
// switches it off (for the next war too), GOT IT closes the last
const GUIDE_KEY = 'ofgc.warmap.guide';
let guideSig = '', guideHl = null;
function drawGuide() {
  const el = $('wm-guide'); if (!el || !g) return;
  const q = guideNow(g, { sel, fleet, battle: battleOpen, clear: clearOpen, vg: !!vg });
  guideHl = q && q.hl;
  const html = q ? `<i>${q.last ? 'THE GUIDE' : q.n ? `GUIDE ${q.n} OF ${q.of}` : 'GUIDE'}${opening() ? ' · HALF PACE' : ''}</i><p>${P.esc(q.text)}</p>${q.last ? '<button class="plate btn sm go" data-act="guide-ok">GOT IT</button>' : '<button class="plate btn sm" data-act="guide-off">SKIP THE GUIDE</button>'}` : '';
  if (html !== guideSig) { guideSig = html; el.innerHTML = html; }
  el.classList.toggle('hidden', !html || briefOpen);     // (the briefing says the first order itself)
  hud.classList.toggle('opening', briefOpen);     // (FEEDBACK.md: fewer things on screen at the start; I'LL GIVE THE ORDERS gives the whole board at once)
  for (const x of hud.querySelectorAll('.wm-hl')) if (!guideHl || !guideHl.sel || !x.matches(guideHl.sel)) x.classList.remove('wm-hl');
  if (guideHl && guideHl.sel) for (const x of document.querySelectorAll(guideHl.sel)) x.classList.add('wm-hl');
}
function guideOff(how) { if (!g || !g.guide) return; g.guide.on = false; try { localStorage.setItem(GUIDE_KEY, how); } catch { /* no storage */ } audio.click(); store(); drawGuide(); }

// ---------------------------------------------------------------- (December 2026) the first minutes and a clear screen
// (FEEDBACK.md 3 December: "so information dense", "How to navigate get started and actually play"; docs/BEST-PRACTICES.md 1.9,
// 2.1, 2.9, 3.5): while the guide teaches the opening (up to the first fight) the war runs at half pace and the list shows only
// the first three things coming. Alerts come at the bottom, one line, with a ping: an enemy fleet heading for a world of ours
// (the enemy's next move, before it lands), a landing ready, a world won or lost, clearance; J (or a click) jumps to the last.
// A decision point stops the war: in a guided war, the first time an enemy heads for a world of ours; in any war, one heading
// for the capital.
const OPENING_PACE = 0.5, ALERT_SEC = 9;
let listAll = false, alerts = [], alertSeen = new Set(), alertSig = '';
const opening = () => !!(g && g.guide && g.guide.on && !g.over && !g.guide.done.includes('attack'));
function pushAlert(text, world, tone = 'foe', quiet = false) {
  alerts.push({ text, world, tone, t: now }); if (alerts.length > 12) alerts.shift();
  if (!quiet) snd('ui_alert', () => audio.ping());
}
function watchAlerts() {
  if (!g || g.over) return;
  const cap = g.capitalOf('fed');
  for (const t of g.threats()) {
    if (!t.mine) continue; const k = `t${t.fleet}>${t.to}`; if (alertSeen.has(k)) continue; alertSeen.add(k);
    const w = g.W(t.to), f = g.F(t.fleet); if (!w || !f) continue;
    pushAlert(`${adjOf(t.side)} fleet → ${w.name}, ${P.days(t.eta)}: ${f.ships.length} ship${f.ships.length === 1 ? '' : 's'}`, w.id);
    const first = !alertSeen.has('first'); alertSeen.add('first');
    if (!ui.paused && battleOpen == null && !briefOpen && ((g.guide && g.guide.on && first) || (cap && w.id === cap.id))) { $('th-pause').click(); tip(`${w.name} is next: send a fleet to meet them, or build up there. Space resumes.`); }
  }
  for (const w of g.worlds) if (w.owner && w.owner !== 'fed' && g.shipsAt('fed', w.id).length && g.canLand(w.id).ok) { const k = `l${w.id}`; if (!alertSeen.has(k)) { alertSeen.add(k); pushAlert(`Orbit over ${w.name} is ours: LAND (L)`, w.id, 'good'); } }
    else alertSeen.delete(`l${w.id}`);
}
function drawAlert() {
  const el = $('wm-alert'); if (!el) return;
  const a = alerts[alerts.length - 1], live = a && now - a.t < ALERT_SEC && !briefOpen && battleOpen == null && !vg, n = live ? alerts.filter((x) => now - x.t < ALERT_SEC).length - 1 : 0;
  const html = live ? `<b>${a.tone === 'good' ? '✓' : '!'}</b><span>${P.esc(a.text)}</span>${n > 0 ? `<small>+${n}</small>` : ''}<kbd>J</kbd>` : '';
  if (html !== alertSig) { alertSig = html; el.innerHTML = html; el.className = live ? `plate ${a.tone}` : 'hidden'; }
  hud.classList.toggle('alerting', !!live);
}
// J: to the last alert's world (the next J, the one before it)
let jumpI = -1, jumpT = 0;
function jumpAlert() {
  if (!alerts.length) return audio.deny();
  jumpI = now - jumpT < 4 && jumpI > 0 ? jumpI - 1 : alerts.length - 1; jumpT = now;
  const a = alerts[jumpI]; if (!a || a.world == null) return; audio.click(); swoop(a.world); selectWorld(a.world, false);
}

// ---------------------------------------------------------------- (December 2026) battles as events, results with consequences
// (FEEDBACK.md 3 December: "boring things feel and disconnected"; docs/BEST-PRACTICES.md 5.2, 5.11): a battle arriving slams its
// panel in with the camera on it; its result comes back as a card that says what it cost and what it changed: each fleet of
// ours by name (lost, left, its battle honours ★), the enemy's losses, the world taken, held or lost, the Vanguards, and how a
// fought battle did against the odds. The world keeps the battle in its history, the fleet its honours (js/warmap/sim.js).
let resultT = null;
function hideResult() { const el = $('wm-result'); if (el) { el.className = 'hidden'; el.innerHTML = ''; } clearTimeout(resultT); }
function showResult(out, vgw = '') {
  const el = $('wm-result'), w = g.W(out.world); if (!el || !w) return;
  const won = out.kind !== 'pull' && out.winner === 'fed', foe = out.foe || null;
  const head = out.kind === 'pull' ? 'PULLED BACK' : won ? 'VICTORY' : out.winner ? 'DEFEAT' : 'NO WINNER';
  const what = out.kind === 'land' ? (out.attacker === 'fed' ? `THE LANDING AT ${w.name}` : `THE DEFENCE OF ${w.name}`) : `THE BATTLE OF ${w.name}`;
  const L = [];
  for (const f of out.fleets || []) L.push(`<li class="${f.gone ? 'bad' : ''}">${P.shape('fed')}<b>${P.esc(f.name)}</b> ${f.gone ? 'lost with all hands' : `${f.lost ? `${f.lost} lost` : 'no losses'}, ${f.left} left`}${f.hon && won && !f.gone ? ` <span class="wm-hon">★${f.hon}</span>` : ''}</li>`);
  if (out.kind === 'space' && out.lost) L.push(`<li>${P.shape(foe)}${P.esc(foe ? `The ${adjOf(foe)}` : 'The enemy')} lost <b>${out.lost.foe.length}</b> ship${out.lost.foe.length === 1 ? '' : 's'}</li>`);
  if (out.kind === 'pull' && out.lost) L.push(`<li>${out.lost.length ? `${out.lost.length} lost on the way out` : 'every ship took a hit'}</li>`);
  if (out.kind === 'land') L.push(`<li class="${won ? 'good' : 'bad'}">${out.winner === 'fed' ? (out.attacker === 'fed' ? `${P.esc(w.name)} is ours` : `${P.esc(w.name)} holds`) : out.attacker === 'fed' ? 'thrown back: the troops are lost' : `${P.esc(w.name)} has fallen`}</li>`);
  if (vgw) L.push(`<li>${P.esc(vgw.trim())}</li>`);
  if (out.how === 'played' && out.est != null) L.push(`<li class="dim">${out.kind === 'space' ? `fought: the odds said about ${Math.round(out.est)} ship${Math.round(out.est) === 1 ? '' : 's'} lost` : `fought: the odds were ${Math.round(out.est * 100)} in 100`}</li>`);
  el.innerHTML = `<i>DAY ${Math.floor(g.day) + 1} · ${P.esc(what.toUpperCase())}</i><h3>${head}</h3><ul>${L.join('')}</ul>`;
  el.className = `plate ${out.kind === 'pull' ? 'pull' : won ? 'won' : 'lost'}`;
  clearTimeout(resultT); resultT = setTimeout(hideResult, 7000);
}
// the music follows the war (js/core/soundbank.js states): calm; tension with an enemy heading for us or in our orbit; combat
// while a battle waits on us; victory or defeat at the end. Silent until assets/audio has the tracks.
let musicSt = null;
function score(alert, thr) {
  if (!audio.ctx || !audio.musBus) return;
  const st = g.over ? (g.over.winner === 'fed' ? 'victory' : 'defeat') : battleOpen != null ? 'combat' : alert || (thr && thr.size) ? 'tension' : 'calm';
  if (st !== musicSt) { musicSt = st; bankMusic(audio.ctx, audio.musBus, st, { fade: st === 'combat' ? 1.2 : 3 }); }
}

// ---------------------------------------------------------------- choosing things
function openClearance() { clearOpen = true; audio.click(); drawPanels(true); }
function selectWorld(id, slide = true) {
  clearOpen = false;
  if (id == null) { sel = null; slot = null; drawPanels(true); return; }
  if (sel !== id) slot = null; sel = id;
  const f = fleet != null ? g.F(fleet) : null; if (f && f.at !== id && !tool) { fleet = null; pick = new Set(); }
  if (slide) keepClear(id); drawPanels(true);
}
function selectFleet(id) {
  const f = g.F(id); if (!f) return;
  fleet = id; pick = new Set(); tool = null; sel = f.at != null ? f.at : sel;
  if (f.guard != null) tip(`${f.name}: the station's own guard. It stays with the station.`); else if (f.side === 'fed') tip(`${f.name}: SEND (or M), then a world; or right click a world.`); else tip('');
  if (sel != null) keepClear(sel); drawPanels(true);
  { const c = $('wm-world').querySelector('.wm-fl.on'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); }     // (its orders in sight)
}
function send(to) {
  const f = g.F(fleet); if (!f || f.side !== 'fed') return false;
  if (f.guard != null) { tip(`${f.name} stays with the station: it cannot be sent.`); audio.deny(); return false; }
  if (g.move(f.id, to)) { audio.click(); tool = null; const e = g.eta(f); tip(to === f.at ? `${f.name} stays at ${g.W(to).name}.` : `${f.name} → ${g.W(to).name}: ${P.days(e)}.`); drawPanels(true); return true; }
  audio.deny(); return false;
}
function onMark(d, right) {
  if (d.battle != null) return openBattle(+d.battle);
  // (step 4, piece 3) a team's badge opens the Vanguards screen; sending a team, a world (or a fleet's mark) is where it goes
  if (tool === 'vgsend' && vgSend != null && (d.world != null || d.fleet != null)) { const f = d.fleet != null ? g.F(+d.fleet) : null; return vgSendTo(d.world != null ? +d.world : f && f.at); }
  if (d.team != null) return openVg(+d.team);
  if (d.fleet != null) { const f = g.F(+d.fleet); if (right && f && fleet != null && f.at != null) return send(f.at); if (f && f.side === 'fed' && tool === 'send' && f.at != null) return send(f.at); return selectFleet(+d.fleet); }
  if (d.world != null) {
    const id = +d.world, tnow = performance.now();
    if ((right || tool === 'send') && fleet != null) return send(id);
    if (lastTap.w === id && tnow - lastTap.t < 380) swoop(id); lastTap = { w: id, t: tnow };
    selectWorld(id);
  }
}
function swoop(id) { const w = g.W(id); view.focus(w.x, w.y, 3.2); }
// the map slides so the panel never covers the selected world
function keepClear(id) {
  const p = view.worldScreen(g, id), panel = $('wm-world'), list = $('wm-list');
  const right = view.w - (panel ? 372 : 0) - 30, left = (list ? list.getBoundingClientRect().width : 0) + 40;
  if (p.x > right) view.pan(-(p.x - right), 0); else if (p.x < left) view.pan(left - p.x, 0);
}

// ---------------------------------------------------------------- (step 4) the Vanguards screen
function company() { try { return livery().name || 'The Command'; } catch { return 'The Command'; } }
function openVg(team = null, tab = 'teams') {
  if (!g || battleOpen != null || !g.teams || !g.teams.length) return audio.deny();
  const t = g.teams.find((x) => x.id === team) || (vg && g.teams.find((x) => x.id === vg.team)) || g.teams[0];
  vg = { tab, team: t.id, pick: vg && vg.team === t.id ? vg.pick : t.members[0] && t.members[0].id, slot: (vg && vg.slot) || 'weapon' };
  if (!ui.paused) { $('th-pause').click(); vgPaused = true; } else audio.click();
  hud.classList.add('dim'); $('th-stage').classList.add('vgopen'); tip(''); const msg = $('th-msg'); if (msg) msg.classList.remove('show'); drawVg();     // (the last message would show through)
  // the figures: the line drawing of the Vanguard, standing (fit) and sitting (in repair), drawn once
  if (!vgArt) { vgArt = {}; Promise.all([artStill({ model: 'vanguard', frame: 'stand' }, 150, 230, -0.5), artStill({ model: 'vanguard', frame: 'sit' }, 150, 230, -0.5)]).then(([fit, rep]) => { vgArt = { fit, rep: rep || fit }; if (vg) drawVg(); }).catch(() => {}); }
}
function closeVg() {
  if (!vg) return; const a = document.activeElement; if (a && a.closest && a.closest('#wm-vg')) a.blur();
  vg = null; $('wm-vg').classList.add('hidden'); $('wm-vg').innerHTML = ''; hud.classList.remove('dim'); $('th-stage').classList.remove('vgopen');
  if (vgPaused && ui.paused) $('th-pause').click(); else audio.click(); vgPaused = false; drawPanels(true);
}
function drawVg() { if (!vg || !g) return; $('wm-vg').innerHTML = vgHtml(g, vg, vgArt, company()); $('wm-vg').classList.remove('hidden'); }
function vgAct(el) {
  const d = el.dataset;
  switch (d.vg) {
    case 'close': return closeVg();
    case 'tab': vg.tab = d.k; audio.click(); return drawVg();
    case 'team': vg.team = +d.t; vg.pick = null; audio.click(); return drawVg();
    case 'pick': vg.pick = +d.m; audio.click(); return drawVg();
    case 'rename': { const i = $('wm-vg').querySelector('input[data-vg=tname]'); if (i) { i.focus(); i.select(); } return; }
    case 'recruit': if (vgRecruit(g, vg.team, +d.n || 1, d.l || null)) { audio.coin(); store(); } else audio.deny(); drawPanels(true); return drawVg();     // (piece 2)
    // (piece 3) on the map: aboard a fleet in the same orbit, onto the ground, off in its own boat (a world clicked next), a new team
    case 'board': if (vgBoard(g, vg.team, +d.f)) { audio.click(); store(); } else audio.deny(); drawPanels(true); return drawVg();
    case 'disembark': if (vgDisembark(g, vg.team)) { audio.click(); store(); } else audio.deny(); drawPanels(true); return drawVg();
    case 'send': { const t = g.teams.find((x) => x.id === vg.team); if (!t) return; vgSend = t.id; closeVg(); if (!ui.paused) $('th-pause').click(); tool = 'vgsend';
      tip(`Click the world to send Team ${t.n} ${t.name} to, in its own boat: a world of ours, or a fleet of ours to go aboard.`); return drawPanels(true); }
    case 'raise': { const t = vgRaise(g); if (t) { audio.coin(); vg.team = t.id; vg.pick = null; store(); } else audio.deny(); drawPanels(true); return drawVg(); }
    // (piece 4) the armoury: a slot (its shelf), and an item fitted to the member picked (bought, or out of the stores)
    case 'slot': vg.slot = d.s; audio.click(); return drawVg();
    case 'fit': { const t = g.teams.find((x) => x.id === vg.team), m = t && (t.members.find((x) => x.id === vg.pick) || t.members[0]), id = d.i || null, q = m && vgCanFit(g, t, m, id, d.s);
      if (q && q.ok && vgFit(g, t.id, m.id, id, d.s)) { audio[q.cost > 0 ? 'coin' : 'click'](); store(); } else audio.deny(); drawPanels(true); return drawVg(); }
  }
}
// (piece 3) the team chosen to send goes to world id in its own boat (or says why it cannot)
function vgSendTo(id) {
  const t = g.teams.find((x) => x.id === vgSend); tool = null; vgSend = null; if (!t || id == null) { tip(''); return drawPanels(true); }
  const q = vgCanSend(g, t, id);
  if (q.ok && vgSendTeam(g, t.id, id)) { audio.click(); tip(`Team ${t.n} ${t.name} → ${g.W(id).name}, in its own boat: ${P.days(q.days)}.`); store(); }
  else { audio.deny(); tip(`Team ${t.n} ${t.name} cannot go to ${g.W(id).name}: ${q.why || 'no way there.'}`); }
  return drawPanels(true);
}
function vgName(inp) {
  const d = inp.dataset, t = g.teams.find((x) => x.id === (d.t != null ? +d.t : vg.team)); if (!t) return;
  if (vgRename(g, t.id, d.vg === 'mname' ? +d.m : null, inp.value)) {
    // the card follows as the name is typed (the input itself is left alone)
    if (d.vg === 'mname') { const c = $('wm-vg').querySelector(`.vg-mem[data-m="${d.m}"] .n`), m = t.members.find((x) => x.id === +d.m); if (c && m) c.textContent = m.name.toUpperCase(); }
    store();
  }
}

// ---------------------------------------------------------------- the panels
function drawPanels(force = false) {
  if (!g || !hud) return;
  const lh = P.listHtml(g, sel, listAll ? 99 : opening() ? 3 : 6); if (force || lh !== sigL) { sigL = lh; $('wm-list').innerHTML = lh; }
  const uiS = { fleet, tool, pick, slot };
  let wh = '';
  if (clearOpen) wh = P.clearanceHtml(g);
  else if (sel != null) wh = P.worldHtml(g, sel, uiS);
  else if (fleet != null && g.F(fleet)) wh = P.fleetHtml(g, fleet, uiS);
  if (force || wh !== sigW) { sigW = wh; $('wm-world').innerHTML = wh; $('wm-world').classList.toggle('hidden', !wh); }
  ui.stats(P.stats(g));
}
function drawMarks() {
  const list = P.marks(g, view, { sel, fleet }), seen = new Set(), box = $('wm-marks');
  for (const m of list) {
    let el = els.get(m.key);
    if (!el || el.tagName.toLowerCase() !== m.tag) { if (el) el.remove(); el = document.createElement(m.tag); if (m.tag === 'button') el.type = 'button'; box.appendChild(el); els.set(m.key, el); }
    if (el._c !== m.cls) { el._c = m.cls; el.className = m.cls; }
    if (el._i !== m.inner) { el._i = m.inner; el.innerHTML = m.inner; }
    for (const k of ['world', 'fleet', 'battle', 'team']) { const v = m.data[k]; if (v == null) delete el.dataset[k]; else el.dataset[k] = v; }
    el.style.transform = `translate(${m.x | 0}px,${m.y | 0}px)`; seen.add(m.key);
    if (m.w) { el.style.width = `${m.w | 0}px`; el.style.height = `${m.h | 0}px`; }     // (the selection's frame)
  }
  for (const [k, el] of els) if (!seen.has(k)) { el.remove(); els.delete(k); }
}

// ---------------------------------------------------------------- the battle panel
function fightOk() { return { ok: true }; }
// the ground fight's ground for each of our world types (hub call 11: one list of world types)
const GROUND_OF = { highlands: 'grass', desert: 'desert', jungle: 'jungle', ice: 'ice', moon: 'moon', city: 'city' };
const LEVEL_ADJ = { easy: -1, normal: 0, hard: 1 };
// FIGHT IT: the fleet battle, with the two fleets as they stand (their damage too), over this world; the map waits, saved
function fight(b) {
  const w = g.W(b.world);
  if (b.kind === 'land') return fightGround(b, w);
  const S = g.sides(b), est = odds ? odds.lostFed : null;
  // (step 5) the Talon raiding a station of ours: the fleet battle's station raid (lost with the station); its guard is in
  // the fight as the ships of ours there (the station's guide: the guard it built itself, js/warmap/sim.js guardTick)
  const raid = !!(b.raid && w.owner === 'fed' && w.station > 0);
  pending = { id: b.id, est }; store(); closeBattle();
  // (step 3, hub call 12) the station over the world goes in with it: for the fleet battle to put in the fight as built
  const station = w.owner && w.station > 0 ? { side: w.owner === 'fed' ? 'a' : 'b', faction: w.owner, level: w.station, world: w.id, name: `${w.name} Station`, save: w.post && w.post.orbit ? `ofgc.warmap.site.orbit.${postId(w)}` : null } : null;
  const T = `${raid ? 'RAID' : 'BATTLE'} AT ${w.name.toUpperCase()}`;
  app.door('space', { system: { id: 9003, name: T }, skirmish: { campaign: true, seed: b.seed, title: T, world: TYPES[w.type].paint, level: g.level, station, raid,
    a: { faction: 'fed', ships: S.fed.map((s) => ({ key: s.key, hull: s.hull })) }, b: { faction: b.foe, ships: S.foe.map((s) => ({ key: s.key, hull: s.hull })) } } });     // (step 5: the enemy in it)
}
function openBattle(id) {
  const b = g.B(id); if (!b) return;
  battleOpen = id; odds = g.odds(b);
  if (!ui.paused) $('th-pause').click();
  swoop(b.world); selectWorld(b.world, false);
  const w0 = g.W(b.world), hold = b.kind === 'land' && b.attacker !== 'fed' && w0.post && w0.post.base;
  // (both sides' stations fight in the fleet battle)
  $('wm-battle').innerHTML = P.battleHtml(g, b, odds, { fight: { ...fightOk(b), label: hold ? 'HOLD THE BASE' : null } }); $('wm-battle').classList.remove('hidden'); hud.classList.add('dim');
  tip(''); hideResult();
  const st = $('th-stage'); st.classList.remove('wm-kick'); void st.offsetWidth; st.classList.add('wm-kick'); setTimeout(() => st.classList.remove('wm-kick'), 900);
}
function closeBattle() { battleOpen = null; odds = null; $('wm-battle').classList.add('hidden'); $('wm-battle').innerHTML = ''; hud.classList.remove('dim'); }
// after a fight: straight back to the paused map, the change shown, the result written plainly (and the next battle, if one waits)
function settled(out) {
  closeBattle(); drawPanels(true);
  if (out) {
    const w = g.W(out.world), good = out.kind === 'pull' ? null : out.winner === 'fed';
    const t = out.kind === 'pull' ? `Pulled back from ${w.name}.` : out.kind === 'land' ? `${w.name}: the landing ${out.winner === out.attacker ? (out.attacker === 'fed' ? 'took the world' : 'took the world from us') : 'was thrown back'}.` : `Battle at ${w.name}: ${good ? 'won' : out.winner ? 'lost' : 'no winner'}.`;
    // (piece 2) and the Vanguards in it, in a few words (the log has their names)
    const T = out.team, vgw = T && T.went ? ` Vanguards: ${[T.gone.length ? `${T.gone.length} not brought out` : '', T.wounded.length ? `${T.wounded.length} in repair` : ''].filter(Boolean).join(', ') || 'all back'}.` : '';
    showResult(out, vgw);     // (its sound and its mark on the board: impact, from the result's event)
    void t;
  }
  const nxt = g.waiting(); if (nxt) setTimeout(() => { if (g && g.waiting() === nxt && battleOpen == null) openBattle(nxt.id); }, 900);
}
function battleAct(a) {
  const b = g.B(battleOpen); if (!b) return closeBattle();
  if (a === 'resolve') { audio.click(); return settled(g.resolveBattle(b.id)); }
  if (a === 'pull' && b.kind === 'space') { const c = g.pullBackCost(b.id); if (!c || c.to == null) return audio.deny(); audio.click(); return settled(g.pullBack(b.id)); }
  if (a === 'calloff' && b.kind === 'land' && b.attacker === 'fed') { audio.click(); g.callOff(b.id); closeBattle(); drawPanels(true); return; }
  // (step 4, piece 2) the team going down: the next team here, or troops only, in turn
  if (a === 'team' && b.kind === 'land' && b.attacker === 'fed') {
    const ids = [...teamsAt(g, b.world).map((t) => t.id), null], i = ids.indexOf(g.landTeam(b) ? b.team : null);
    if (ids.length < 2) return audio.deny();
    g.setLandTeam(b.id, ids[(i + 1) % ids.length]); audio.click(); store(); return openBattle(b.id);
  }
  if (a === 'fight') { const f = fightOk(b); if (!f.ok) { audio.deny(); app.toast(f.why + '.'); } else { audio.click(); fight(b); } }
}

// ---------------------------------------------------------------- clicks on the panels
function onClick(e) {
  const el = e.target.closest('button,[data-world],[data-fleet]'); if (!el || !g || el.closest('#wm-marks')) return;
  const d = el.dataset;
  if (el.closest('#wm-battle')) { if (d.act) battleAct(d.act); return; }
  if (el.closest('#wm-vg')) { if (d.vg) vgAct(el); return; }
  if (d.battle != null) return openBattle(+d.battle);
  if (d.land != null) { const b = g.land(+d.land); if (b) { audio.click(); openBattle(b.id); } return; }
  if (d.act) return act(d.act, d, e);
  if (d.fleet != null && !e.target.closest('input,label')) return selectFleet(+d.fleet);
  if (d.world != null) { const id = +d.world; clearOpen = false; selectWorld(id); swoop(id); }
}
function act(a, d) {
  const f = fleet != null ? g.F(fleet) : null;
  switch (a) {
    case 'close': sel = null; fleet = null; tool = null; slot = null; tip(''); return drawPanels(true);
    case 'guide-off': return guideOff('off');
    case 'more': listAll = !listAll; audio.click(); return drawPanels(true);
    case 'guide-ok': return guideOff('done');
    case 'send': if (!f || f.side !== 'fed' || f.guard != null) return; tool = tool === 'send' ? null : 'send'; tip(tool ? `Click (or tap) the world to send ${f.name} to.` : ''); return drawPanels(true);
    case 'stop': if (f && f.lane) { g.move(f.id, f.lane.to); f.path = []; } else if (f) f.path = []; audio.click(); return drawPanels(true);
    case 'split': { if (!f) return; const n = g.split(f.id, [...pick]); if (n) { audio.click(); fleet = n.id; pick = new Set(); tip(`${n.name} split off. SEND it, or JOIN THE OTHERS.`); } return drawPanels(true); }
    case 'merge': { if (!f) return; const o = g.fleetsAt('fed', f.at).find((x) => x !== f && x.guard == null); if (o && g.merge(o.id, f.id)) audio.click(); pick = new Set(); return drawPanels(true); }
    case 'land': { const b = g.land(sel); if (b) { audio.click(); openBattle(b.id); } else audio.deny(); return; }
    case 'raise': if (g.raiseStation(sel, 'fed', d.type || null)) audio.coin(); else audio.deny(); return drawPanels(true);
    case 'refit': if (g.refitStation(sel, d.type)) audio.coin(); else audio.deny(); return drawPanels(true);     // (the station's guide: another type)
    case 'unraise': g.cancelStation(sel); audio.click(); return drawPanels(true);
    case 'queue': if (g.queueShip(sel, d.key)) audio.coin(); else audio.deny(); return drawPanels(true);
    case 'unqueue': g.cancelShip(sel, +d.i); audio.click(); return drawPanels(true);
    case 'slot': slot = slot === +d.i ? null : +d.i; audio.click(); return drawPanels(true);
    case 'ground': if (g.buildGround(sel, slot, d.kind)) { audio.coin(); slot = null; } else audio.deny(); return drawPanels(true);
    case 'unground': g.cancelGround(sel); audio.click(); return drawPanels(true);
    case 'post': return openPost(d.kind);
    case 'research': if (g.startResearch()) audio.coin(); else audio.deny(); return drawPanels(true);
    case 'unresearch': g.cancelResearch(); audio.click(); return drawPanels(true);
    case 'close-clear': clearOpen = false; audio.click(); return drawPanels(true);
    case 'vanguards': return openVg(d.t != null ? +d.t : null);
  }
}

// ---------------------------------------------------------------- the board: mouse and touch
const ptrs = new Map(); let down = null, pinch = null;
function bindInput() {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (mode.off || battleOpen != null) return; canvas.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; down = null; return; }
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, b: e.button, touch: e.pointerType === 'touch', moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode.off) return; const p = ptrs.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], dd = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), r = canvas.getBoundingClientRect();
      view.zoomAt(dd / Math.max(1, pinch.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); view.turn(-(an - pinch.a)); pinch.d = dd; pinch.a = an; return; }
    if (!down) return;
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > (down.touch ? 9 : 5)) down.moved = true;
    if (!down.moved) return;
    if (down.b === 0) view.pan(dx, dy); else view.turn(dx * 0.006);
  });
  const up = (e) => {
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (mode.off || !down) return; const dd = down; down = null; if (dd.moved) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = view.pick(x, y);
    if (hit) return onMark(hit.kind === 'world' ? { world: hit.id } : { fleet: hit.id }, dd.b === 2);
    if (dd.b === 0) { if (tool) { tool = null; tip(''); drawPanels(true); } else if (!dd.touch) { sel = null; fleet = null; slot = null; tip(''); drawPanels(true); } }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = null; down = null; });
  canvas.addEventListener('wheel', (e) => { if (mode.off) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); view.zoomAt(Math.exp(-e.deltaY * 0.0013), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const r = canvas.getBoundingClientRect(), h = view.pick(e.clientX - r.left, e.clientY - r.top); if (h && h.kind === 'world') swoop(h.id); });
  window.addEventListener('keydown', onKey);
  // (step 4) Escape closes the Vanguards screen before it opens the menu (this runs first: it listens on the way down)
  window.addEventListener('keydown', (e) => { if (mode.off || !vg || e.key !== 'Escape' || !$('menu').hidden || !$('modal').hidden) return; e.preventDefault(); e.stopPropagation(); closeVg(); }, true);
  window.addEventListener('resize', () => { if (view && !mode.off) view.resize(); });
}
// (FEEDBACK.md, the controls the same in every game) W A S D and the arrows move the view while held: each its drag on the board
// (a drag moves the board with the hand, so the view goes the other way), at PAN_SPEED pixels a second
const PAN = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [1, 0], arrowleft: [1, 0], d: [-1, 0], arrowright: [-1, 0] }, PAN_SPEED = 900, held = new Set();
const TURN = { q: 1, e: -1 }, TURN_SPEED = 1.4;     // (Q and E turn it, as on the base and the station)
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
// Esc (main.js asks the game first): what is in hand (a tool, the clearance panel), then the selection; false: open the menu
function escape() {
  if (!g || mode.off) return false;
  if (tool) { tool = null; tip(''); drawPanels(true); return true; }
  if (clearOpen) { clearOpen = false; drawPanels(true); return true; }
  if (sel != null || fleet != null || pick.size) { sel = null; fleet = null; slot = null; pick = new Set(); tip(''); drawPanels(true); return true; }
  return false;
}
function setSpeed(s) { ui.speed = s; $('th-speed').textContent = s + '×'; if (ui.paused) $('th-pause').click(); else audio.click(); }
function onKey(e) {
  if (mode.off || !g) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (!$('modal').hidden || !$('menu').hidden) return;
  const k = e.key.toLowerCase();
  if (vg) { if (k === 'v') closeVg(); if (k === ' ' || k === 'tab') e.preventDefault(); return; }     // (step 4) the Vanguards screen: the map waits under it
  if (battleOpen != null) { if (k === 'v') return battleAct('team'); if (k === 'r') battleAct('resolve'); else if (k === 'p') battleAct(g.B(battleOpen) && g.B(battleOpen).kind === 'land' ? 'calloff' : 'pull'); else if (k === 'f') battleAct('fight'); if (k === ' ') e.preventDefault(); return; }
  if (k === ' ') { e.preventDefault(); $('th-pause').click(); return; }
  if (PAN[k] || TURN[k]) { e.preventDefault(); held.add(k); return; }     // (the view, moved in frame)
  if (k === '[' || k === ']') { const i = Math.max(0, TIME.speeds.indexOf(ui.speed)); return setSpeed(TIME.speeds[Math.max(0, Math.min(TIME.speeds.length - 1, i + (k === ']' ? 1 : -1)))]); }     // (the war's speed: [ slower, ] faster)
  if (k === 'j') return jumpAlert();
  if (k === 'm') return act('send', {});
  if (k === 'tab') { e.preventDefault(); const l = g.fleets.filter((f) => f.side === 'fed' && f.guard == null); if (!l.length) return; const i = l.findIndex((f) => f.id === fleet); const n = l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]; selectFleet(n.id); const p = view.fleetPos(g, n); view.focus(p.x, p.z, Math.max(view.zoom, 2)); return; }
  if (k === 'f' && sel != null) return swoop(sel);
  if (k === 'home') return view.home();
  if (k === 'c') { clearOpen = !clearOpen; audio.click(); return drawPanels(true); }
  if (clearOpen && k === 'r') return act('research', {});
  if (k === 'v') return openVg();
  if (sel == null) return;
  if (k === 'o') return openPost('orbit');
  if (k === 'b') return openPost('base');
  if (k === 'r') return act('raise', {});
  if (k === 'l') return act('land', {});
  if (P.YARD_KEYS[k] && g.W(sel).owner === 'fed') return act('queue', { key: 'fed_' + P.YARD_KEYS[k] });
}

// ---------------------------------------------------------------- the end
function showOver() {
  overShown = true; const won = g.over.winner === 'fed', w = g.W(g.over.world);
  try { localStorage.removeItem(SAVE_KEY); } catch { /* no storage */ }
  $('modal').innerHTML = `<div class="plate mbox wm-end"><h2>${won ? 'VICTORY' : 'DEFEAT'}</h2><p>${won ? `${P.esc(w.name)} is taken. ${g.foes.length > 1 ? 'The last of them is out of the war' : `${P.esc(SIDE[g.foes[0]].name)}'s war is over`}; the invoices are not.` : `${P.esc(w.name)} has fallen. The board has already found someone to blame.`}</p>
    <p class="dim">Day ${Math.floor(g.day) + 1}. You held ${g.holds('fed').length} of ${g.worlds.length} worlds.</p>
    <div class="row"><button class="plate btn go" data-x="again">NEW WAR</button><button class="plate btn" data-x="menu">MAIN MENU</button></div></div>`;
  $('modal').hidden = false;
  $('modal').querySelector('[data-x=again]').onclick = () => { $('modal').hidden = true; audio.click(); start({ mode: 'new', level: g.level, size: g.size, foes: g.foes, guide: false, capital: g.capitalOf('fed').name }); };
  $('modal').querySelector('[data-x=menu]').onclick = () => { $('modal').hidden = true; audio.click(); g = null; app.leavePost(); };
  audio[won ? 'win' : 'lose']();
}

// ---------------------------------------------------------------- a war
function store() { if (!g || g.over) return; try { g.savedAt = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(g.save())); } catch { /* full: the war goes on unsaved */ } }
function start(a) {
  closeBattle(); if (vg) { vg = null; vgPaused = false; $('wm-vg').classList.add('hidden'); hud.classList.remove('dim'); $('th-stage').classList.remove('vgopen'); } tool = null; vgSend = null; overShown = false; sel = null; fleet = null; tool = null; pick = new Set(); slot = null; seenBattles = new Set(); sigL = sigW = '';
  g = null;
  if (a.mode === 'continue') { try { g = War.load(localStorage.getItem(SAVE_KEY)); } catch (err) { console.error(err); app.toast('The saved war could not be read. A new one begins.', 5000); } }
  if (!g) {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('ofgc.warmap.site.')) localStorage.removeItem(k); } catch { /* no storage */ }     // the last war's posts
    const qSeed = Number(new URLSearchParams(location.search).get('warseed')) || 0;     // (?warseed=: a new war the same every time, for a browser check)
    g = new War({ seed: a.seed || qSeed || 1 + Math.floor(Math.random() * 99991), level: a.level || 'normal', capital: a.capital || 'Solace', size: a.size || 'small', foes: a.foes });     // (step 5: the enemies chosen)
  }
  for (const el of els.values()) el.remove(); els.clear();
  view.setWar(g); view.setColours(ownColour()); hud.style.setProperty('--wm-own', ownColour());
  $('th-where').textContent = `${g.capitalOf('fed').name} · THE WAR MAP`;
  view.fit(($('wm-list').getBoundingClientRect().width || 272) + 10);
  if (a.mode !== 'continue' || !g.guide) g.guide = g.guide || newGuide(g, a.mode !== 'continue' && !!a.guide);     // (a new war's guide: on if the setup asked)
  alerts = []; alertSeen = new Set(g.threats().filter((t) => t.mine).map((t) => `t${t.fleet}>${t.to}`)); listAll = false; guideSig = ''; told = false; tip(g.guide.on ? '' : 'The war is running. Click a world for its panel. Click your fleet, then SEND and a world. Space pauses.');
  if (a.mode === 'new') { if (!ui.paused) $('th-pause').click(); } else if (ui.paused) $('th-pause').click();     // (a new war waits under its briefing)
  drawPanels(true); $('wm-news').textContent = P.tickerLine(g, 0);
  store();
  if (a.mode === 'new') { const c = g.capitalOf('fed'); if (c) { view.tx = c.x; view.tz = c.y; view.zoom = 3.4; view.place(); setTimeout(() => { if (g && !mode.off) view.home(); }, 450);
    view.fx(c.x, c.y, { colour: ownColour(), rings: [{ r0: 1, r1: orbitOf(c) * 2.6, dur: 1.6, delay: 0.3 }, { r0: 1, r1: orbitOf(c) * 1.8, dur: 1.2, delay: 0.55 }] }); }
    openBrief(); }
}
// (FEEDBACK.md, 1 December 2026: "During initial campaign play it's unclear what is going on") THE OPENING'S BRIEFING: a new war
// waits, paused, under one card that says who you are, what you hold, who is against you and where, what wins, and the first
// order, with a button that gives it (the fleet sent to the nearest free world) and starts the clock. While it is up the side
// list and the ticker keep back: the map and the card. I'LL GIVE THE ORDERS closes it on the whole board, the clock running.
let briefOpen = false, briefWas = false;
// again: THE WAR, from the menu: the briefing as the war stands, the war paused under it as it was before
function openBrief(again = false) {
  const t = again ? null : firstTarget(g); let el = $('wm-brief');
  briefWas = again && !!ui.paused; if (again && !ui.paused) $('th-pause').click();
  if (!el) { el = document.createElement('div'); el.id = 'wm-brief'; el.className = 'plate mbox'; hud.appendChild(el); }
  el.innerHTML = P.brief(g, app.faction, t, again); el.hidden = false; briefOpen = true; hud.classList.add('opening');
  el.onclick = (e) => {
    const b = e.target.closest('[data-b]'); if (!b) return; audio.click();
    if (b.dataset.b === 'go' && t) { const f = g.fleets.filter((x) => x.side === 'fed' && x.guard == null).sort((x, y) => g.value(y.ships) - g.value(x.ships))[0]; if (f) { selectFleet(f.id); send(t.id); sel = null;
      const c = g.W(f.at != null ? f.at : g.capitalOf('fed').id); view.fx(c.x, c.y, { colour: ownColour(), rings: [{ r0: orbitOf(c), r1: orbitOf(c) * 2.4, dur: 1 }], flash: orbitOf(c) * 0.8 }); view.shake(0.2);
      snd('ui_confirm', () => audio.supLaunch(true)); view.focus(c.x + (t.x - c.x) * 0.55, c.y + (t.y - c.y) * 0.55, 1.7); } }     // (the fleet's way drawn; the capital's panel not opened for it: the guide sends the player there next)
    closeBrief();
  };
}
function closeBrief() { const el = $('wm-brief'); if (el) el.hidden = true; briefOpen = false; if (ui.paused && !briefWas) $('th-pause').click(); briefWas = false; drawGuide(); drawPanels(true); }

// a post, opened from its world's panel: FOB Commander (the base) or the station game, on this world, with its own save;
// the war's credits are its credits while you are there (one purse); the map waits, paused, and shows what changed after
const postId = (w) => (g.seed % 100000) * 100 + w.id;
// the days a post you have played runs to catch up, when it is opened again: half the days you were away, at most POSTS.maxDays
const catchUp = (w, kind) => { const p = w.post && w.post[kind]; return p && p.day != null ? Math.min(POSTS.maxDays, Math.max(0, g.day - p.day) * POSTS.away) : 0; };
function openPost(kind) {
  const w = sel != null ? g.W(sel) : null; if (!w || w.owner !== 'fed' || battleOpen != null) return audio.deny();
  if (kind === 'orbit' && w.station < 1) { app.toast('Build a station here first.'); return audio.deny(); }
  audio.click(); pending = { post: kind, world: w.id }; store();
  app.door(kind, { system: { id: postId(w), name: w.name, worlds: [{ name: w.name, type: w.type, size: w.size }], key: 0, kind: w.capital ? 'capital' : 'colony' }, warmap: { credits: Math.floor(g.credits.fed), world: w.id, level: w.station, stype: w.stype || null, next: nextLandingAt(w), catchUp: catchUp(w, kind), slots: w.slots.filter(Boolean), held: w.held || 0, heldBy: w.heldBy || null } });
}
// (FOB Commander's guide, item 3: the slim top bar's clock) the nearest enemy fleet the map sees coming at this world
function nextLandingAt(w) { const t = g.threats().filter((x) => x.to === w.id).sort((a, b) => a.eta - b.eta)[0]; return t ? { eta: t.eta, who: (SIDE[t.side] ? SIDE[t.side].short : 'THE ENEMY').toUpperCase() } : { eta: null }; }
// (step 3, agreed with the fleet battle through the hub) what the fight did to a station of ours goes back into its save:
// result.station = { hull, parts: [{ id, hp }], lost: [part ids], destroyed }. A destroyed station falls off the world.
function stationBack(w, R) {
  if (!R || !w || !w.owner || !(w.station > 0)) return;
  if (R.destroyed && w.post && w.post.orbit) app.siteDrop('orbit', postId(w));
  if (R.destroyed || w.owner !== 'fed') { g.stationResult(w.id, R); return; }     // (the Foundry's: its level on paper, from its hull)
  if (!(w.post && w.post.orbit)) return;     // a station of ours on paper keeps its level
  const data = app.siteLoad('orbit', postId(w)), M = data && data.parts && data.parts.__m; if (!M) return;
  const hp = new Map((R.parts || []).map((q) => [q.id, q.hp])), gone = new Set(R.lost || []);
  // (hp: a share, 0..1, of each targetable part's hit points, as the fleet battle gives it; the station game opens on it)
  for (const [id, part] of M) { if (hp.has(id)) part.hp = Math.max(0, Math.min(1, hp.get(id))); if (gone.has(id)) { part.hp = 0; part.lost = true; } }
  app.siteSave('orbit', postId(w), data); w.post.orbit.hull = R.hull;
  // (the station's guide: what it fights a resolved battle with is what is left of it; the parts shot away fight no more)
  if (w.post.orbit.def) w.post.orbit.def = stationDefOf(M.map((e) => e[1])); else w.post.orbit.hurt = (w.post.orbit.hurt || 0) + (gone.size ? 1 : 0);
}
// a landing, fought: the ground fight (Orbital Fury), attacking with our troops under the fleet's guns, or defending the
// world against the Foundry's. How hard it is follows the garrison it has to beat (or that holds) and the war's difficulty;
// the fleet overhead gives our Vanguards more lives, the defences more troopers at the landing zone.
function fightGround(b, w) {
  const L = g.landing(b), atk = b.attacker === 'fed', est = odds ? odds.win : null;
  if (!atk && w.post && w.post.base) return fightBase(b, w, L, est);
  const level = Math.max(1, Math.min(10, Math.round((atk ? L.D : L.A) / 8) + 1 + (LEVEL_ADJ[g.level] || 0)));
  const support = atk ? { lives: Math.min(6, Math.round(L.support / 4)), garrison: 0 } : { lives: 0, garrison: w.slots.filter((k) => k === 'defences').length * 2 };
  // one purse (hub call 3): the ground fight's armoury spends the war's credits, and its kit is kept with the war
  const camp = app.camp; if (g.kit) camp.kit = g.kit; else g.kit = camp.kit; camp.wallet.bal = Math.floor(g.credits.fed);
  // (step 4, piece 2) the landing's Vanguard team, as agreed with the ground session: those fit to fight; null, troops only
  const vt = g.landTeam(b), team = vt ? handOff(vt) : null;
  pending = { id: b.id, est, land: true, team: vt ? vt.id : null }; store(); closeBattle();
  const tier = CLEARANCE.armoury[g.clear.fed] || 0;     // (step 5) the armoury's gear opens with clearance
  // (the ground fight's item 3) the fleet overhead is the gunner's arsenal: our ships in orbit over the world, by key
  // ('fed_frigate'...); none there, and the gunner has only the flagship's own gun and scan (js/ground/data/fleet.js)
  const fleet = g.shipsAt('fed', w.id).map((s) => s.key);
  app.door('ground', { system: { id: 9005, name: `LANDING AT ${w.name.toUpperCase()}` }, warmap: { side: atk ? 'atk' : 'def', faction: b.foe || 'foundry', biome: GROUND_OF[w.type] || 'grass', place: w.name, seed: b.seed, blight: b.foe === 'molt' ? (w.blight || 0) : null, level, support, tier, fleet, team, troopsOnly: !team } });     // (troopsOnly: no team going down, so the ground fight sends sergeants of the line in the Vanguards' place)
}
// (step 3) an enemy landing on a world with a base of ours: FOB Commander's wave (docs/vision/fob-commander.md section 6):
// the base opens with the wave coming from a side after a short countdown, its size the landing's; HELD throws the landing
// back, LOST and the world's ground falls with the base
const WAVE_PER = 7, WAVE_COUNTDOWN = 75;
function fightBase(b, w, L, est) {
  const size = Math.max(1, Math.min(6, Math.round(L.A / WAVE_PER)));
  pending = { post: 'base', world: w.id, wave: true, id: b.id, est }; store(); closeBattle();
  app.door('base', { system: { id: postId(w), name: w.name, worlds: [{ name: w.name, type: w.type, size: w.size }], key: 0, kind: w.capital ? 'capital' : 'colony' },
    warmap: { credits: Math.floor(g.credits.fed), world: w.id, level: w.station, catchUp: catchUp(w, 'base'), slots: w.slots.filter(Boolean), held: w.held || 0, heldBy: w.heldBy || null, wave: { size, dir: b.seed % 4, countdown: WAVE_COUNTDOWN, faction: b.attacker } } });
}
// back from a fight in another game: its debrief has been read; the map, still paused, shows what changed and says it plainly
function back(out) {
  $('th-where').textContent = `${g.capitalOf('fed').name} · THE WAR MAP`;
  if (!ui.paused) $('th-pause').click();
  const p = pending; pending = null; let res = null;
  if (p && p.post) {
    const w = g.W(p.world);
    if (w.owner === 'fed') {
      if (out.credits != null && Number.isFinite(out.credits)) g.credits.fed = out.credits;     // one purse: what the post spent, upkeep and wages too, even past nothing
      // the map's ground slots are what stands on the base's sites now (one thing, both ways; a slot being built on the map keeps its place)
      // (a lab stays where it is: the base has no lab building yet)
      if (p.post === 'base' && typeof out.held === 'number') while (w.held > out.held) g.clearSite(w, 'base');     // (the world's situation: sites taken in the base)
      if (p.post === 'base' && Array.isArray(out.slots)) { const keep = w.gBuild ? w.gBuild.slot : -1, list = out.slots.filter(Boolean); w.slots = w.slots.map((k, i) => (i === keep ? null : list.length ? list.shift() : null)); }     // (the lab too: the base builds it on a site now)
      if (p.post === 'base') { w.post.base = { level: out.level || 1, charter: out.charter || '', def: out.def || 0, troops: out.troops || 0, day: g.day }; if (!p.wave) ui.message(`FORT ${w.name.toUpperCase()}: DEFENCE ${Math.round(out.def || 0)}`, 3600); }
      else { if (w.sBuild) g.cancelStation(w.id); w.station = Math.max(1, out.level || 1); w.post.orbit = { level: w.station, tier: out.tier || '', day: g.day, def: out.def || null }; if (out.stype && out.stype !== w.stype) w.stype = out.stype; if (Array.isArray(out.built) && out.built.length) g.launched(w.id, out.built); ui.message(`${w.name.toUpperCase()} STATION: ${String(out.tier || '').toUpperCase()}`, 3600); }
    }
    // the landing's wave: held, the landing is thrown back; overrun, the world falls; left before the end, it is resolved on the map
    if (p.wave && g.B(p.id)) {
      if (out.wave === 'repelled' || out.wave === 'held') res = g.applyLand(p.id, false, 'wave', p.est);
      else if (out.wave === 'overrun') res = g.applyLand(p.id, true, 'wave', p.est);
      else { const left = typeof out.waveLeft === 'number' ? Math.max(0, Math.min(1, out.waveLeft)) : 1; res = g.resolveBattle(p.id, left); g.note(`The wave at ${w.name} was left before it ended, ${Math.round(left * 100)}% of it still standing: settled on the map from there.`, { world: w.id, tone: 'warn', kind: 'land' }); }     // (FOB Commander's guide: from where it stands)
    }
    swoop(w.id); selectWorld(w.id, false); drawPanels(true); store();
    if (res) settled(res); else if (g.waiting()) openBattle(g.waiting().id);
    return;
  }
  if (p && g.B(p.id) && out.space && out.result) { const wB = g.W(g.B(p.id).world); stationBack(wB, out.result.station); res = g.applySpace(p.id, out.result, 'played', p.est); }
  else if (p && g.B(p.id) && out.ground && !out.abandon) { const b = g.B(p.id); res = g.applyLand(p.id, b.attacker === 'fed' ? !!out.win : !out.win, 'played', p.est, out.team); }     // (piece 2: out.team, how each member came out of it)
  // what the ground fight spent comes off the war's credits; what it earned comes in at a quarter (GC.link.creditShare, as the old war room)
  if (p && p.land && out.ground && out.credits) g.credits.fed = Math.max(0, g.credits.fed + (out.credits > 0 ? out.credits * 0.25 : out.credits));
  if (p) { const w = g.W(g.B(p.id) ? g.B(p.id).world : (res ? res.world : null) ?? 0); if (w) { swoop(w.id); selectWorld(w.id, false); } }
  drawPanels(true); store();
  if (res) settled(res); else if (g.waiting()) openBattle(g.waiting().id);
}

// ---------------------------------------------------------------- the map's impact (December 2026; FEEDBACK.md 3 December:
// "boring things feel and disconnected", "effects and audio"; docs/BEST-PRACTICES.md sections 4 and 6). What happens on the
// board lands: fleets clashing flash and ring in both colours, a world changing hands washes out in its new owner's colour,
// an invasion comes down with a ring closing on the world; what is ours shakes the camera. Sounds go through the sound bank
// (js/core/soundbank.js: recorded where assets/audio has the file, the synth voice where not), at most three new a frame.
let sndN = 0;
function snd(id, synth, at = null, vol = 1) {
  if (sndN >= 3) return; sndN++;
  let pan = 0; if (at != null && view && g) { const p = view.worldScreen(g, at); pan = Math.max(-0.8, Math.min(0.8, (p.x / Math.max(1, view.w) - 0.5) * 1.4)); }
  if (!(audio.ctx && bankSfx(audio.ctx, audio.sfxBus, id, { vol, pan })) && synth) synth(pan);
}
const sideCol = (s) => (s === 'fed' ? ownColour() : s && SIDE[s] ? SIDE[s].colour : '#9aa6b0');
function impact(e) {
  if (!g || !view) return;
  const w = e.world != null ? g.W(e.world) : null; if (w == null && e.t !== 'out') return;
  const seen = w && (w.owner === 'fed' || g.visible(w.id)), ours = w && (w.owner === 'fed' || g.shipsAt('fed', w.id).length > 0), ro = w ? orbitOf(w) : 0;
  switch (e.t) {
    case 'battle': {
      const b = g.B(e.battle), foe = b ? b.foe : null;
      if (e.kind === 'land') {
        // an invasion landing: a ring closing on the world in the lander's colour, a flash on the ground, the dropship's roar
        const att = b ? b.attacker : foe;
        view.fx(w.x, w.y, { colour: sideCol(att), rings: [{ r0: ro * 2.2, r1: ro * 0.7, dur: 1.1 }, { r0: ro * 1.8, r1: ro * 0.6, dur: 1.1, delay: 0.25 }], flash: ro * 1.1, flashDelay: 0.9 });
        if (ours) view.shake(0.25); snd('dropship', (p) => audio.dropDown(0.9, p), w.id);
      } else {
        // fleets meet: both colours, a hard flash, the alarm; the camera kicks when it is our fight
        view.fx(w.x, w.y, { colour: sideCol(foe), rings: [{ r0: ro, r1: ro * 2.4, dur: 1.1 }, { r0: ro, r1: ro * 1.8, dur: 0.9, delay: 0.12, colour: sideCol('fed') }], flash: ro * 1.3 });
        view.shake(ours ? 0.35 : 0.12); snd('ui_alert', () => audio.alarm(), w.id); snd('cannon_ship', (p) => audio.boom(30, 0.7, p), w.id, 0.8);
      }
      break; }
    case 'result': {
      if (e.kind === 'pull') { view.fx(w.x, w.y, { colour: '#c8d2da', rings: [{ r0: ro, r1: ro * 2, dur: 0.8 }] }); break; }
      const won = e.winner === 'fed', big = e.kind === 'space' ? (e.lost ? e.lost.fed.length + e.lost.foe.length : 2) : 3;
      // the result: the winner's colour washes out over the world; ships lost, a bigger flash and a deeper blast
      view.fx(w.x, w.y, { colour: sideCol(e.winner), rings: [{ r0: ro * 0.8, r1: ro * (2.2 + Math.min(1, big * 0.15)), dur: 1.5, w: 0.12, a: 0.5 }, { r0: ro, r1: ro * 1.9, dur: 1.1, delay: 0.2 }], flash: ro * (1.1 + Math.min(0.9, big * 0.12)) });
      view.shake(won ? 0.25 : 0.5);
      snd(big >= 4 ? 'explosion_huge' : 'explosion_big', (p) => audio.boom(big >= 4 ? 80 : 50, 0.9, p), w.id);
      snd(won ? 'ui_confirm' : 'ui_alert', () => (won ? audio.objective() : audio.sideLost()));
      break; }
    case 'owner': {
      if (!seen) break;
      // a world changing hands: its new owner's colour washes out round it, wide and slow
      view.fx(w.x, w.y, { colour: sideCol(e.side), rings: [{ r0: ro, r1: ro * 2.8, dur: 2, w: 0.14, a: 0.45 }, { r0: ro, r1: ro * 2.2, dur: 1.5, delay: 0.35 }, { r0: ro, r1: ro * 1.6, dur: 1.1, delay: 0.7 }], flash: ro });
      if (e.side === 'fed') { snd('ui_confirm', () => audio.sideDone(), w.id); view.shake(0.15); }
      else if (e.was === 'fed') { snd('explosion_big', () => audio.baseDown(), w.id); view.shake(0.6); }
      break; }
    case 'clash': if (seen) { view.fx(w.x, w.y, { colour: sideCol(e.a), rings: [{ r0: ro, r1: ro * 2, dur: 1 }, { r0: ro, r1: ro * 1.6, dur: 0.9, delay: 0.1, colour: sideCol(e.b) }], flash: ro }); snd('explosion_small', (p) => audio.boom(20, 0.5, p), w.id, 0.6); } break;
    case 'arrive': if (seen && e.side) view.fx(w.x, w.y, { colour: sideCol(e.side), rings: [{ r0: ro * 0.9, r1: ro * 1.6, dur: 0.7, a: 0.6 }] }); break;
    case 'built': if (w.owner === 'fed') { view.fx(w.x, w.y, { colour: sideCol('fed'), rings: [{ r0: ro * 0.5, r1: ro * 1.5, dur: 0.8, a: 0.7 }] }); snd('build_done', () => audio.ready(), w.id, 0.7); } break;
    case 'raid': if (seen) { view.fx(w.x, w.y, { colour: sideCol(e.side), rings: [{ r0: ro * 2, r1: ro, dur: 0.8 }], flash: ro }); if (w.owner === 'fed') { view.shake(0.3); snd('ui_alert', () => audio.alarm(), w.id); } } break;
    case 'out': { const c = g.worlds.find((x) => x.capital === e.side); if (c) view.fx(c.x, c.y, { colour: sideCol('fed'), rings: [{ r0: 2, r1: 26, dur: 3, w: 0.08, a: 0.5 }, { r0: 2, r1: 18, dur: 2.4, delay: 0.4 }], flash: 8 }); view.shake(0.5); snd('explosion_huge', () => audio.cineHit()); break; }
  }
}

const mode = {
  off: true,
  init(a, frame) { app = a; ui = frame; audio = a.audio; canvas = $('v-warmap'); buildHud(); view = new WarView(canvas); bindInput();
    $('th-stats').addEventListener('click', (e) => { if (mode.off) return; const el = e.target.closest('[data-act=clearance]'); if (el) openClearance(); if (e.target.closest('[data-act=vanguards]')) openVg(); }); },
  settings() {},
  enter(a) {
    mode.off = false; hud.classList.remove('hidden'); ui.speeds = TIME.speeds; $('th-stage').classList.add('wm');
    $('th-kind').textContent = 'GALACTIC CAMPAIGN';
    view.resize();
    const w = a.warmap || { mode: 'new' };
    if (w.mode === 'back' && g) return back(w.out || {});
    start(w);
  },
  askLeave() { store(); app.leavePost(); },
  restyle() { if (!view || !hud) return; const c = ownColour(); view.restyle(c); hud.style.setProperty('--wm-own', c); },     // (a livery changed from the menu: js/main.js)
  menuPage: () => (g && !g.over && !mode.off ? { label: 'THE WAR', open: () => openBrief(true) } : null),     // (the menu's own page for the war map: js/main.js)
  escape,
  report() { return { warmap: true }; },
  store,
  leave() { store(); if (musicSt && audio.ctx) bankMusic(audio.ctx, audio.musBus, null); musicSt = null; hideResult(); if (vg) { vg = null; vgPaused = false; $('wm-vg').classList.add('hidden'); $('wm-vg').innerHTML = ''; } mode.off = true; hud.classList.add('hidden'); $('th-stage').classList.remove('wm', 'paused', 'alert', 'vgopen'); closeBattle(); $('modal').hidden = true; tool = null; },
  frame(dt, t, real) {
    if (!g) return; now += real; sndN = 0;
    if (view) { view.shakeK = app.settings ? Math.max(0, Math.min(1, app.settings.shake ?? 1)) : 1; view.soft = !!(app.settings && app.settings.reduceFlash); }
    if (held.size && battleOpen == null && !vg && $('menu').hidden) { let x = 0, y = 0, r = 0; for (const k of held) { if (PAN[k]) { x += PAN[k][0]; y += PAN[k][1]; } else if (TURN[k]) r += TURN[k]; } if (x || y) view.pan(x * PAN_SPEED * real, y * PAN_SPEED * real); if (r) view.turn(r * TURN_SPEED * real); }
    if (dt > 0 && !g.over) { g.step(dt * (opening() ? OPENING_PACE : 1) / TIME.daySec); if (!told && g.day > 6) { told = true; tip(''); } }
    // what happened: a sound for each thing that matters, and its mark on the board (impact)
    for (const e of g.events) {
      impact(e);
      if (e.t === 'battle' && !seenBattles.has(e.battle)) { seenBattles.add(e.battle); }
      // (piece 2) a Vanguard not brought out of a landing resolved on the map: the career's wall too (a fought one, the ground fight writes)
      else if (e.t === 'vgLost' && e.how !== 'played') remember(e.list);
      else if (e.t === 'clearance' && e.side === 'fed') pushAlert(`Clearance ${e.level}: new ships and gear open`, g.capitalOf('fed').id, 'good', true);
      else if (e.t === 'owner') { const w = g.W(e.world); if (e.was === 'fed') pushAlert(`${w.name} has fallen to ${SIDE[e.side] ? SIDE[e.side].name : 'the enemy'}`, w.id, 'bad'); else if (e.side === 'fed') pushAlert(`${w.name} is ours`, w.id, 'good', true);
        if (e.posts) for (const k of ['base', 'orbit']) if (e.posts[k]) app.siteDrop(k, postId(g.W(e.world))); }
    }
    g.events.length = 0;
    // a battle waiting: the map stops, the camera goes to it, the panel opens
    const b = g.waiting(); if (b && battleOpen == null && !g.over) openBattle(b.id);
    const thr = new Set(g.threats().filter((x) => x.mine).map((x) => x.to));
    // red alert: a world of ours with an enemy in its orbit (docs/vision/war-map.md, agreed 30 November)
    const alert = g.worlds.some((w) => w.owner === 'fed' && g.hostileAt('fed', w.id).length);
    $('th-stage').classList.toggle('alert', alert);
    view.sync(g, { sel, fleet, threatened: thr, now, alert }, real); view.render(); drawMarks();
    if (guideHl && (guideHl.world != null || guideHl.fleet != null)) for (const [k, el] of els) el.classList.toggle('wm-hl', k === `w${guideHl.world}` || k === `f${guideHl.fleet}`);
    else if (guideSig) for (const el of els.values()) el.classList.remove('wm-hl');
    $('th-stage').classList.toggle('paused', !!ui.paused);
    if ((hudT -= real) <= 0) { hudT = 0.25; if (fleet != null && !g.F(fleet)) { fleet = null; tool = null; } watchAlerts(); score(alert, thr); drawPanels(); drawGuide(); drawAlert(); }
    if ((tickT -= real) <= 0) { tickT = 9; $('wm-news').textContent = P.tickerLine(g, tickN++); }
    if ((saveT -= real) <= 0) { saveT = 10; store(); }
    if (g.over && !overShown) { overShown = true; setTimeout(showOver, 1200); }
  },
  get war() { return g; }, get view() { return view; }, get vg() { return vg; },
};
export default mode;
