// THE SPACE BATTLE (GC 0.99, docs/SPACE.md): the fourth game. A fleet battle in real time, with pause, in orbit over a world.
// The rules are js/space/sim.js (a Battle, headless); the drawing js/space/view.js; this is the game round them: the HUD,
// the orders, mouse and keyboard, touch, and the end of the battle.
// (GC 0.99.1) The HUD as the vision guide drew it (docs/vision/space-battle.md, section 4 and img/space-battle/hud-layout.svg):
// the top strip with both sides' strength; your fleet down the left, named, with the captains' callouts under it; the
// target's schematic on the right, its parts as buttons; the selection card along the bottom in groups (orders, stance,
// formation) with the abilities as round buttons with a cooldown ring and their key. It opens paused, on a one-line briefing.
// The marks over the ships are framed in each side's shape (a shield for you, a block for the Foundry) and fade in with
// distance: ships close, icons far. Your side's colour is your livery's glow.
//
// Controls: left click selects (drag a box; shift adds; double click takes every ship of that kind), right click on an enemy
// attacks, on one of ours escorts, on empty space moves at the same height; M (or MOVE) puts down the move disc: point on it,
// hold shift and move the mouse for height, click to go. (GC 0.99.13, the controls every game shares, docs/FEEDBACK.md) W A S D
// or the arrows move the view, the wheel zooms, the right or middle button held turns it; F focuses on the selection and what
// it fights and follows it (a double click or Tab too) till the view is moved; 1 2 3 4 the abilities, ctrl and a number makes
// a group, shift and the number picks it (twice: focus); H hold, space pause, T the marks always on, Esc cancels, then clears
// the selection, then the menu. By touch: tap to select, tap an enemy to attack,
// one finger turns the camera, two pan and zoom, press and hold then drag to box select, MOVE then a tap on the disc, the
// height slider, GO. Nothing needs a hover.
import { SpaceView, K } from '../space/view.js';
import { SHIPS, CRAFT, WEAPONS, ABILITIES, BATTLE, FACTIONS } from '../space/config.js';
import { livery } from '../core/livery.js';
import { FleetSound } from '../space/sound.js';
import { LADDER, ladderArgs, markWon, firstArgs, markFirst } from '../space/ladder.js';
import { STATION_KEY, stationParts, standIn, stationDef, registerStation, enemyStationDef, enemyStationKey, PART_NAME, stationPlatforms, enemyDefences } from '../space/station.js';

let app, ui, audio, canvas, view = null, b = null, args = null, hud = null, sound = null;
let sel = new Set(), focusEnemy = null, tool = null, disc = null, groups = {}, held = new Set(), hudT = 0, tactical = false, overShown = false, overT = null, lastTap = { id: null, t: 0 };
let briefPending = false, dbf = { crippled: new Set(), crippledKills: 0, partsOut: 0 }, names = new Map(), v0 = { a: 1, b: 1 }, calls = [], shieldWas = new Map(), torpT = -99, own = '#7fe9e0', briefed = false;
let guide = null, firstShotT = null;     // (December 2026) the first fight's guide: its step; when the first shot of a battle was fired (b.t)
let told = new Set(), boardT = new Map(), quietT = 0, quietSaid = false;     // (GC 0.99.9) when anything last fired or hit, and whether the quiet has been called     // (GC 0.99.8) what the captains have told once a battle; when each ship's boarders were last called
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
const mine = () => (b ? b.ships.filter((s) => s.side === 'a' && !s.dead && !s.gone && s.cls !== 'platform') : []);     // (GC 0.99.9: the gun platforms are commanded with the station)
const platformsOf = (st) => (b ? b.ships.filter((s) => s.side === st.side && s.cls === 'platform') : []);
const ship = (id) => b && b.ships.find((s) => s.id === id);
const nameOf = (s) => (s ? names.get(s.id) || SHIPS[s.key].name : '');
const GLYPH = { corvette: '◆', frigate: '▲', destroyer: '⬥', cruiser: '⬢', battleship: '⬣', carrier: '▬', transport: '■', station: '✦', platform: '◇' };
const STPART = { gate: 'The jump gate', power: 'A power plant', artillery: 'A siege driver', turret: 'A gun', pd: 'Point defence', hangar: 'A hangar', dock: 'The dock', shieldgen: 'A shield crown', launcher: 'A spine launcher' };     // (GC 0.99.9: an enemy station's parts by what they are)
const PART = { gate: 'JUMP GATE', power: 'POWER', dock: 'DOCKS', engine: 'ENGINES', turret: 'TURRETS', artillery: 'SIEGE DRIVERS', launcher: 'MISSILE CELLS', tube: 'TORPEDO TUBE', spinal: 'SPINAL DRIVER', pd: 'POINT DEFENCE', hangar: 'HANGARS', reactor: 'REACTOR', shieldgen: 'SHIELD GENERATOR' };
const SHORT = { gate: 'GTE', power: 'PWR', dock: 'DCK', engine: 'ENG', turret: 'GUN', artillery: 'GUN', launcher: 'MSL', tube: 'TRP', spinal: 'GUN', pd: 'PD', hangar: 'HGR', reactor: 'RCT', shieldgen: 'SHD' };
const ABKEYS = ['1', '2', '3', '4'];     // (GC 0.99.13: no ability on W A S D, the view's keys in every game)
const tapped = new Set();     // (GC 0.99.13: a view key pressed and let go between two frames still moves it, on a slow machine)
const DIRS = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
const ABSHORT = { pdBoost: 'PD+', salvo: 'SALVO', torpSpread: 'SPREAD', flank: 'FLANK', strike: 'STRIKE', brace: 'BRACE', overcharge: 'CHARGE', swarm: 'SWARM', mainBattery: 'BATTERY' };
// the sides' colours and shapes (docs/vision/README.md, calls 1, 6 and 7)
const FOE_COL = { foundry: '#ff6a4d', molt: '#ff9a3d', talon: '#b58cff' };
const SHAPE = { fed: 'shield', foundry: 'block', molt: 'blob', talon: 'blade' };
const SHAPE_SVG = {
  shield: '<path d="M2 2 H20 V11 C20 17 11 21 11 21 C11 21 2 17 2 11 Z"/>',
  block: '<rect x="2" y="2" width="18" height="18"/>',
  blob: '<path d="M11 2 C18 2 21 7 20 12 C19 18 14 21 9 20 C4 19 1 14 2 9 C3 4 6 2 11 2 Z"/>',
  blade: '<path d="M11 1 L20 11 L11 21 L2 11 Z"/>',
};
// the names: ours plain words (the livery's command names them), theirs a machine's designation
const FED_NAMES = ['Resolute', 'Kite', 'Vigilant', 'Harrow', 'Lantern', 'Meridian', 'Tenacity', 'Halberd', 'Sentinel', 'Bulwark', 'Warden', 'Arbiter', 'Steadfast', 'Ardent', 'Relentless', 'Constant', 'Ironside', 'Beacon', 'Gallant', 'Rampart', 'Tempest', 'Patience', 'Forbearance', 'Undaunted', 'Clarion', 'Bastille', 'Lodestar', 'Partisan', 'Vantage', 'Endeavour'];
const WORLD_NAMES = ['Kessa', 'Varo', 'Halden', 'Merrow', 'Tessaly', 'Corran', 'Ostra', 'Vel', 'Brann', 'Ilium Reach', 'Sabe', 'Nadir', 'Thule', 'Arvin', 'Caddo', 'Perdue'];

function hueOf(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, bl = (n & 255) / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn; if (!d) return -1;
  const h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }
// your livery's glow, unless it would read as an enemy's colour: then the default cyan (the war map's rule)
function ownColour() {
  let g = '#7fe9e0'; try { g = (livery().colours.glow || g).toLowerCase(); } catch { /* no livery yet */ }
  const h = hueOf(g); if (h < 0) return g;
  for (const c of Object.values(FOE_COL).concat(['#f5d547'])) { const e = hueOf(c), dd = Math.min(Math.abs(h - e), 360 - Math.abs(h - e)); if (dd < 28) return '#7fe9e0'; }
  return g;
}

function buildHud() {
  // (GC 0.99.9, played by touch at 1366 x 768 and 1920 x 1080) on a touch screen every control is a finger's size: buttons, the
  // fleet's lines, the height slider, the top bar's buttons, the target panel's close (they were 34 to 36 px)
  if (!document.getElementById('sp-touch-style')) { const st = document.createElement('style'); st.id = 'sp-touch-style';
    st.textContent = '@media (any-pointer: coarse) { #sp-hud .btn.sm, #sp-brief .btn, #sp-hud .btn { min-height: 44px; } #sp-hud .sp-row { min-height: 44px; } #sp-hval { width: 44px; } #sp-hud .sp-x { min-width: 44px; min-height: 44px; } body:has(#th-stage.sp) .thb .btn { min-height: 44px; min-width: 44px; } }';
    document.head.appendChild(st); }
  // (December 2026) the first fight's guide: one line at the top, under the strip, what to do now; the control it means pulses
  if (!document.getElementById('sp-guide-style')) { const st = document.createElement('style'); st.id = 'sp-guide-style';
    st.textContent = '#sp-guide { position: absolute; left: 50%; top: 58px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-color: var(--amber-l, #ffc861); max-width: min(720px, calc(100% - 40px)); z-index: 4; pointer-events: none; } #sp-guide em { font: 700 12px var(--head, sans-serif); letter-spacing: 2px; color: var(--amber, #ffb340); font-style: normal; white-space: nowrap; } #sp-guide span { font-size: 14px; } #sp-guide span b { color: var(--amber, #ffb340); } #sp-guide.done { border-color: #7fe9a0; } #sp-guide.done em { color: #7fe9a0; } #sp-guide i { display: flex; gap: 6px; } #sp-guide i u { width: 8px; height: 8px; border: 1px solid var(--amber, #ffb340); transform: rotate(45deg); } #sp-guide i u.on { background: var(--amber, #ffb340); } @keyframes spPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,179,64,0); } 50% { box-shadow: 0 0 0 4px rgba(255,179,64,0.75); } } #sp-hud .sp-pulse { animation: spPulse 1s ease-in-out infinite; border-color: var(--amber, #ffb340) !important; }';
    document.head.appendChild(st); }
  hud = document.createElement('div'); hud.id = 'sp-hud'; hud.className = 'hidden';
  hud.innerHTML = `<div id="sp-marks"></div><div id="sp-left"><div id="sp-fleet" class="plate"></div><div id="sp-calls"></div></div><div id="sp-box" class="hidden"></div>
    <div id="sp-target" class="plate hidden"></div>
    <div id="sp-height" class="plate hidden"><b>HEIGHT</b><input id="sp-hval" type="range" min="-3000" max="3000" step="50" value="0"><span id="sp-hnum">0 m</span><button class="plate btn sm" data-sp="go">GO</button><button class="plate btn sm" data-sp="cancel">CANCEL</button></div>
    <div id="sp-orders" class="plate"></div>
    <div id="sp-brief" class="plate hidden"></div>
    <div id="sp-guide" class="plate hidden"></div>
    <div id="sp-tip"></div>`;
  $('th-stage').appendChild(hud);
  hud.addEventListener('click', onHudClick);
  hud.addEventListener('dblclick', (e) => { const r = e.target.closest('[data-ship]'); if (r) view.focus([+r.dataset.ship], false, false, true); });
  $('sp-hval').addEventListener('input', () => { if (disc) { disc.height = disc.centre[1] + +$('sp-hval').value; $('sp-hnum').textContent = `${+$('sp-hval').value >= 0 ? '+' : ''}${$('sp-hval').value} m`; view.showMove(disc); } });
}

// ---------------------------------------------------------------- selection and orders
function select(ids, add = false) { if (!add) sel.clear(); for (let id of ids) { let s = ship(id); if (s && s.cls === 'platform') { s = b.ships.find((x) => x.side === s.side && x.cls === 'station' && !x.dead); id = s ? s.id : null; }     // (GC 0.99.9: a platform picks its station)
    if (s && s.side === 'a' && !s.dead) sel.has(id) && add && ids.length === 1 ? sel.delete(id) : sel.add(id); } view.sel = sel; drawHud(true);
  // (GC 0.99.13, feedback: "Can't seem to send ships to attack a place") the first time ships are picked, how to send them in
  if (sel.size && !view.arriving) { let seen = true; try { seen = !!localStorage.getItem('ofgc.space.tipAttack'); if (!seen) localStorage.setItem('ofgc.space.tipAttack', '1'); } catch { seen = told.has('tipAttack'); } told.add('tipAttack');
    if (!seen) call('Right click an enemy to attack it. ATTACK, then a place, to go and fight what is there.', 'cmd'); } }
function orderSel(o, ids = [...sel]) { if (!ids.length) return false; b.order(ids, o); audio.click(); drawHud(true); return true; }
function centreOf(ids) { const l = ids.map(ship).filter((s) => s && !s.dead); const c = [0, 0, 0]; for (const s of l) for (let k = 0; k < 3; k++) c[k] += s.pos[k] / l.length; return c; }
function startMove() {
  if (!sel.size) return; const c = centreOf([...sel]);
  disc = { centre: c, point: [c[0], c[1], c[2] + 1], height: c[1] }; tool = 'move'; $('sp-hval').value = 0; $('sp-hnum').textContent = '0 m';
  $('sp-height').classList.remove('hidden'); tip('Point where to go on the disc; hold shift and move the mouse (or use the slider) for height; click (or GO) to go.'); drawHud(true);
}
function endTool() { tool = null; disc = null; if (view) view.showMove(null); const h = $('sp-height'); if (h) h.classList.add('hidden'); tip(''); drawHud(true); }
function goMove() { if (!disc) return; orderSel({ k: 'move', to: [disc.point[0], disc.height, disc.point[2]] }); endTool(); }
function attack(target, part) { const t = ship(target); if (!t) return; if (orderSel(part == null ? { k: 'attack', target } : { k: 'attack', target, part })) { focusEnemy = target; call(`Attack the ${nameOf(t)}${part != null ? ': ' + (PART[SHIPS[t.key].parts[part].kind] || 'part').toLowerCase() : ''}`, 'cmd'); } }
function useAbility(i) { const ab = abilitiesOf([...sel].map(ship).filter(Boolean)); const k = ab[i]; if (!k) return; orderSel({ k: 'ability' }, [...sel].filter((id) => SHIPS[ship(id).key].ability === k)); }
function abilitiesOf(S) { return [...new Set(S.map((s) => SHIPS[s.key].ability).filter(Boolean))]; }
function tip(t) { const el = $('sp-tip'); if (el) { el.textContent = t; el.classList.toggle('hidden', !t); } }
// (GC 0.99.2) a callout is written in the feed and, if it is a captain's (not your own order), spoken: `said` is the line
// as a captain says it, `who` the ship whose captain says it (the flagship's voice when null), `pri` which goes first
function call(text, tone = '', said = null, who = null, pri = 1) { if (calls[0] && calls[0].text === text && performance.now() - calls[0].t < 6000) { calls[0].t = performance.now(); drawCalls(); return; }     // (GC 0.99.9: the same line again is not a second line)
  calls.unshift({ text, tone, t: performance.now() }); calls.length = Math.min(calls.length, 5); drawCalls(); if (said && tone !== 'cmd' && sound) sound.say(said, who, pri); }
// (GC 0.99.9) the same kind of news close together is one line ("The Picket 3-45, the Lancer 2-17 and 2 more are breaking up"),
// so a big battle's feed reads instead of scrolling past (it could run to 14 lines in 14 seconds); said aloud once
function theList(names, cap = true) { const l = names.slice(-3).map((n) => 'the ' + n); if (names.length > 3) l.push(`${names.length - 3} more`); const s = l.length < 2 ? l[0] : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; return cap ? s[0].toUpperCase() + s.slice(1) : s; }     // (the latest three, then how many before them)
function callMany(key, name, one, many, tone, said, who, pri) {
  const c = b && calls.find((x) => x.key === key && b.t - x.bt < 6 && b.t - x.bt0 < 10);     // (a line gathers for ten seconds at most, then a new one starts)
  if (!c) { call(one(name), tone, said, who, pri); Object.assign(calls[0], { key, names: [name], bt: b ? b.t : 0, bt0: b ? b.t : 0 }); return; }
  if (!c.names.includes(name)) c.names.push(name);
  c.text = many(c.names); c.t = performance.now(); c.bt = b.t; calls.splice(calls.indexOf(c), 1); calls.unshift(c); drawCalls();
}
function drawCalls() { const el = $('sp-calls'); if (!el) return; const now = performance.now(); el.innerHTML = calls.filter((c) => now - c.t < 14000).map((c, i) => `<div class="${c.tone}" style="opacity:${Math.max(0.35, 1 - i * 0.16)}">${esc(c.text)}</div>`).join(''); }

// ---------------------------------------------------------------- pointer: mouse and touch
let down = null;
function bindCanvas() {      // (the canvas's own: bound again when the view is made anew, GC 0.99.12)
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (mode.off) return;
    down = { x: e.clientX, y: e.clientY, b: e.button, t: performance.now(), touch: e.pointerType === 'touch', moved: false, box: false, id: e.pointerId };
    if (down.touch) { down.hold = setTimeout(() => { if (down && !down.moved) { down.box = true; view.controls.enabled = false; } }, 380); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode.off) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (tool === 'move' && disc && e.pointerType !== 'touch') {
      if (e.shiftKey) disc.height -= e.movementY * Math.max(4, view.camera.position.distanceTo(view.controls.target) / K * 0.004);
      else { const p = view.planeHit(x, y, disc.centre[1]); if (p) disc.point = p; }
      view.showMove(disc);
    }
    if (!down) { if (e.pointerType !== 'touch') { view.hover = view.pick(x, y); const h = view.hover != null ? ship(view.hover) : null; canvas.style.cursor = (tool === 'attack' || (sel.size && h && h.side !== 'a')) ? 'crosshair' : h ? 'pointer' : ''; } return; }     // (GC 0.99.13: the cursor says what a right click will do)
    const d = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (d > (down.touch ? 10 : 5)) down.moved = true;
    if ((down.b === 0 && !down.touch && down.moved && tool !== 'move') || down.box) { down.box = true; const bx = $('sp-box'); bx.classList.remove('hidden'); const a = Math.min(down.x, e.clientX) - r.left, c = Math.min(down.y, e.clientY) - r.top; Object.assign(bx.style, { left: a + 'px', top: c + 'px', width: Math.abs(e.clientX - down.x) + 'px', height: Math.abs(e.clientY - down.y) + 'px' }); }
  });
  const up = (e) => {
    if (mode.off || !down) return; clearTimeout(down.hold); const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dd = down; down = null;
    view.controls.enabled = true; $('sp-box').classList.add('hidden');
    if (dd.box) { const ids = view.boxPick(dd.x - r.left, dd.y - r.top, x, y, (s) => s.side === 'a'); if (ids.length || !e.shiftKey) select(ids, e.shiftKey); return; }
    if (dd.moved) return;      // a drag: the camera turned
    if (dd.b === 2) return rightClick(x, y);
    if (dd.b === 0) return leftClick(x, y, e.shiftKey, dd.touch);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { if (down) clearTimeout(down.hold); down = null; view.controls.enabled = true; $('sp-box').classList.add('hidden'); });
}
function bindInput() {
  bindCanvas();
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', (e) => held.delete(DIRS[e.key.toLowerCase()]));
  window.addEventListener('blur', () => held.clear());     // (a key let go while the window was not ours: the view stops)
  // (GC 0.99.9, found playing it through) Escape first cancels an order being given, then clears the selection, and only with
  // nothing to cancel opens the menu (it opened the menu, pausing the battle, every time a player cleared a selection)
  window.addEventListener('keydown', (e) => { if (mode.off || !b || e.key !== 'Escape' || !$('menu').hidden || !$('modal').hidden || !(tool || sel.size)) return; e.preventDefault(); e.stopPropagation(); if (tool) endTool(); else select([]); }, true);
  window.addEventListener('resize', () => { if (view && !mode.off) view.resize(); });
}
function leftClick(x, y, shift, touch) {
  if (tool === 'move') {
    if (touch) { const p = view.planeHit(x, y, disc.centre[1]); if (p) { disc.point = p; view.showMove(disc); } return; }
    return goMove();
  }
  const id = view.pick(x, y), s = id != null ? ship(id) : null;
  if (tool === 'attack') { if (s && s.side !== 'a') attack(id); else if (!s) attackMove(x, y); endTool(); return; }
  if (tool === 'escort') { if (s && s.side === 'a' && !sel.has(id)) { orderSel({ k: 'escort', target: id }); call(`Escort the ${nameOf(s)}`, 'cmd'); } endTool(); return; }
  if (!s) { if (!touch && !shift) select([]); return; }
  if (s.side === 'a') {
    const now = performance.now(), dbl = lastTap.id === id && now - lastTap.t < 350; lastTap = { id, t: now };
    if (dbl) select(mine().filter((q) => q.key === s.key && view.project(q.pos).in).map((q) => q.id), shift); else select([id], shift);
    return;
  }
  // an enemy: by touch, with ships picked, it is the attack; otherwise it is what the target panel shows
  if (touch && sel.size) return attack(id);
  focusEnemy = id; drawHud(true);
}
// (GC 0.99.13, feedback: "Can't seem to send ships to attack a place") go to a place and fight what is met there and on the way
function attackMove(x, y) {
  if (!sel.size) return; const c = centreOf([...sel]), p = view.planeHit(x, y, c[1]); if (!p) return;
  orderSel({ k: 'amove', to: p }); call(sel.size === 1 ? `The ${nameOf(ship([...sel][0]))} goes to fight what is there` : 'Attack-moving: fighting what we meet', 'cmd');
}
function rightClick(x, y) {
  if (tool === 'attack') { const id0 = view.pick(x, y), s0 = id0 != null ? ship(id0) : null; if (s0 && s0.side !== 'a') attack(id0); else if (!s0) attackMove(x, y); return endTool(); }
  if (tool) return endTool();
  if (!sel.size) return; const id = view.pick(x, y), s = id != null ? ship(id) : null;
  if (s && s.side !== 'a') return attack(id);
  if (s && s.side === 'a' && !sel.has(id)) { orderSel({ k: 'escort', target: id }); call(`Escort the ${nameOf(s)}`, 'cmd'); return; }
  const c = centreOf([...sel]), p = view.planeHit(x, y, c[1]); if (p) orderSel({ k: 'move', to: p });
}
function onKey(e) {
  if (mode.off || !b) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (!$('modal').hidden || !$('menu').hidden) return;
  const k = e.key.toLowerCase();
  if (DIRS[k] && !e.ctrlKey && !e.metaKey && !e.altKey) { held.add(DIRS[k]); tapped.add(DIRS[k]); e.preventDefault(); return; }
  const dg = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
  if (dg && !e.ctrlKey && !e.metaKey && !e.shiftKey) { const n = +dg[1]; if (n >= 1 && n <= ABKEYS.length) useAbility(n - 1); e.preventDefault(); return; }
  if (dg) { const k = dg[1]; e.preventDefault(); if (e.ctrlKey || e.metaKey) { groups[k] = [...sel]; call(`Group ${k}: ${sel.size} ship${sel.size === 1 ? '' : 's'}`, 'cmd'); } else if (groups[k]) { const g = groups[k].filter((id) => { const s = ship(id); return s && !s.dead; }); if (g.length) { const again = [...sel].join() === g.join(); select(g); if (again) view.focus(g, false, false, true); } } drawHud(true); return; }
  if (k === ' ') { $('th-pause').click(); e.preventDefault(); return; }
  if (k === 'escape') { if (tool) endTool(); else select([]); return; }
  if (k === 'm') return startMove();
  if (k === 'h') return orderSel({ k: 'hold' });
  if (k === 'f') return view.focus(sel.size ? [...sel] : mine().map((s) => s.id), false, true, true);     // (GC 0.99.9: and what they are fighting; GC 0.99.13: and follows them)
  if (k === 't') { tactical = !tactical; return; }
  if (k === 'tab') { e.preventDefault(); const l = mine(); if (!l.length) return; const i = l.findIndex((s) => sel.has(s.id)); const n = l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]; select([n.id]); view.focus([n.id], false, false, true); return; }
}

// ---------------------------------------------------------------- the HUD
function bar(v, cls = '') { return `<i class="spb ${cls}"><u style="width:${pct(v)}"></u></i>`; }
const valueOf = (side) => b.ships.filter((s) => s.side === side && !s.dead && !s.gone).reduce((a, s) => a + SHIPS[s.key].cost * (s.hullMax ? Math.max(0, s.hull) / s.hullMax : 1), 0);
function topStrip() {
  // (GC 0.99.9) in a raid the clock counts down to our patrols coming, when the raiders must go
  const late = b.raid ? Math.max(0, BATTLE.raidTime - b.t) : null, tt = late ?? b.t;
  const ya = valueOf('a') / v0.a, yb = valueOf('b') / v0.b, mm = Math.floor(tt / 60), ss = Math.floor(tt % 60);
  const h = `<div class="sp-str own"><span>YOURS</span><i><u style="width:${pct(ya)}"></u></i></div><div class="sp-str foe"><span>THEIRS</span><i><u style="width:${pct(yb)}"></u></i></div><div class="sp-clock"${late != null ? ' title="Our patrols come in this long: the raiders must be gone by then"' : ''}>${late != null ? '<small style="font-size:10px;opacity:0.7;margin-right:6px;letter-spacing:0.08em">PATROLS IN</small>' : ''}${mm}:${String(ss).padStart(2, '0')}</div>`;
  const el = $('th-stats'); if (el.innerHTML !== h) el.innerHTML = h;
}
function shipLine(s) {
  const D = SHIPS[s.key], hf = s.hull / s.hullMax, down = [...new Set((s.parts || []).filter((p) => !p.alive).map((p) => SHORT[p.kind] || p.kind))], g = Object.keys(groups).find((k) => groups[k].includes(s.id));
  return `<div class="sp-row${sel.has(s.id) ? ' on' : ''}" data-ship="${s.id}"><span class="gl">${GLYPH[D.cls] || '•'}</span><b>${s.cls === 'station' ? '' : esc(D.name) + ' '}${esc(nameOf(s))}${g ? ` <em>${g}</em>` : ''}${D.flagship ? ' <em>FLAGSHIP</em>' : ''}</b>${s.cls === 'station' && platformsOf(s).length ? `<small class="up" title="its gun platforms, standing">${GLYPH.platform} ${platformsOf(s).filter((p) => !p.dead).length}/${platformsOf(s).length}</small>` : ''}${down.length ? `<small>${esc(down.join(' '))}</small>` : ''}${s.jump != null ? `<small>JUMP ${Math.ceil(s.jump)}</small>` : ''}${s.boarders > 0 ? `<small>BOARDED ${Math.ceil(s.boarders)}</small>` : ''}${bar(hf, hf < 0.3 ? 'r' : hf < 0.6 ? 'a' : '')}${s.shieldMax ? bar(s.shield / s.shieldMax, 'c') : ''}${s.crewMax && s.crew < s.crewMax - 0.5 ? bar(s.crew / s.crewMax, 'a') : ''}</div>`;
}
// a ship from the side, stern to the left: its hull, and each part where it is, lit by how much is left of it
function schematic(T) {
  const D = SHIPS[T.key], W = 236, H = 78, x = (f) => 14 + (f + 1) / 2 * (W - 40), y = (u) => H / 2 - u * (H / 2 - 12), hx = x(-1), bx = x(1), ht = H / 2 - 14, hb = H / 2 + 14;
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="sp-schem"><path class="hull" d="M${hx} ${ht} H${bx - 14} L${bx + 8} ${H / 2 - 6} V${H / 2 + 6} L${bx - 14} ${hb} H${hx} Z"/>`;
  (T.parts || D.parts).forEach((p, i) => { const P = D.parts[i], alive = p.alive !== false, k = alive ? Math.max(0.25, (p.hp ?? 1) / (p.hpMax || 1)) : 0, cx = x(P.f), cy = y(P.u), r = P.kind === 'engine' || P.kind === 'reactor' ? 6 : P.kind === 'pd' ? 3 : 4.5;
    svg += P.kind === 'engine' ? `<rect class="pt${alive ? '' : ' off'}" data-part="${i}" x="${cx - 6}" y="${H / 2 - 10}" width="10" height="20" style="opacity:${0.35 + 0.65 * k}"/>` : `<circle class="pt${alive ? '' : ' off'}" data-part="${i}" cx="${cx}" cy="${cy}" r="${r}" style="opacity:${0.35 + 0.65 * k}"/>`; });
  return svg + '</svg>';
}
let sigF = '', sigO = '', sigT = '';
function drawHud(force = false) {
  if (!b || !hud) return;
  topStrip();
  const la = mine().sort((p, q) => (SHIPS[q.key].flagship ? 1 : 0) - (SHIPS[p.key].flagship ? 1 : 0));     // (GC 0.99.13: the flagship first)
  // the fleet, down the left
  const f = la.map(shipLine).join('') + (b.wings || []).filter((w) => w.side === 'a' && w.n > 0).map((w) => `<div class="sp-row wing"><span class="gl">✕</span><b>${esc(CRAFT[w.key].name)}</b><small class="up">${w.n} UP</small></div>`).join('');
  if (force || f !== sigF) { sigF = f; $('sp-fleet').innerHTML = `<h3>YOUR FLEET</h3>${f || '<p class="dim">Nothing left.</p>'}<p class="hint">click: select · double click: focus</p>`; }
  drawCalls();
  // the selection card, along the bottom
  for (const id of [...sel]) { const s = ship(id); if (!s || s.dead || s.gone) sel.delete(id); }
  const S = [...sel].map(ship).filter(Boolean);
  let o;
  if (S.length === 1 && S[0].cls === 'station') o = stationCard(S[0]);
  else if (!S.length) o = `<div class="sp-sum"><b>NO SHIPS SELECTED</b><span>Click a ship, or drag a box round several. By touch: tap, or hold and drag.</span></div><div class="sp-grp"><h4>FLEET</h4><div><button class="plate btn sm" data-sp="all">ALL SHIPS</button><button class="plate btn sm${tactical ? ' on' : ''}" data-sp="tac">MARKS <kbd>T</kbd></button><button class="plate btn sm warn" data-sp="pull">PULL BACK</button></div></div>`;
  else {
    const kinds = {}; for (const s of S) kinds[SHIPS[s.key].name.toLowerCase()] = (kinds[SHIPS[s.key].name.toLowerCase()] || 0) + 1;
    const st = S[0].stance || 'range', ab = abilitiesOf(S);
    const ord = S[0].order ? { move: 'moving', attack: 'attacking', escort: 'escorting', hold: 'holding' }[S[0].order.k] || '' : 'fighting on its own';
    const kind = Object.entries(kinds).map(([k, n]) => (n > 1 ? `${n} ${k}s` : k)).join(' · ');
    const ring = (k, i) => { const list = S.filter((s) => SHIPS[s.key].ability === k), cd = Math.min(...list.map((s) => (s.ability && s.ability.cd) || 0)), on = list.some((s) => s.ability && s.ability.on > 0), A = ABILITIES[k], frac = A.cool ? Math.max(0, Math.min(1, cd / A.cool)) : 0, C = 2 * Math.PI * 21;
      return `<button class="sp-ab${cd > 0 ? ' cd' : ''}${on ? ' on' : ''}" data-ab="${k}" ${cd > 0 ? 'disabled' : ''} title="${esc(A.desc)}"><svg viewBox="0 0 48 48"><circle class="tr" cx="24" cy="24" r="21"/><circle class="fg" cx="24" cy="24" r="21" style="stroke-dasharray:${C};stroke-dashoffset:${C * frac}"/></svg><b>${esc(ABSHORT[k] || A.name.split(' ').slice(-1)[0].toUpperCase())}</b><kbd>${ABKEYS[i] ? ABKEYS[i].toUpperCase() : ''}</kbd>${cd > 0 ? `<small>${Math.ceil(cd)}s</small>` : ''}</button>`; };
    o = `<div class="sp-sum"><b>${S.length} SELECTED</b><span>${esc(kind)} · ${ord}${st === 'close' ? ' · closing in' : st === 'away' ? ' · keeping away' : ' · at best range'}</span></div>
      <div class="sp-grp"><h4>ORDERS</h4><div><button class="plate btn sm${tool === 'move' ? ' on' : ''}" data-sp="move">MOVE <kbd>M</kbd></button><button class="plate btn sm${tool === 'attack' ? ' on' : ''}" data-sp="attack">ATTACK</button><button class="plate btn sm" data-sp="hold">HOLD <kbd>H</kbd></button><button class="plate btn sm${tool === 'escort' ? ' on' : ''}" data-sp="escort">ESCORT</button></div></div>
      <div class="sp-grp"><h4>STANCE</h4><div>${['close', 'range', 'away'].map((v) => `<button class="plate btn sm${st === v ? ' on' : ''}" data-st="${v}">${v.toUpperCase()}</button>`).join('')}</div></div>
      ${S.length > 1 ? `<div class="sp-grp"><h4>FORMATION</h4><div>${BATTLE.formations.map((v) => `<button class="plate btn sm" data-fm="${v}">${v.toUpperCase()}</button>`).join('')}</div></div>` : ''}
      ${ab.length ? `<div class="sp-grp ab"><h4>ABILITIES</h4><div>${ab.map(ring).join('')}</div></div>` : ''}
      <div class="sp-grp end"><h4>&nbsp;</h4><div><button class="plate btn sm${tactical ? ' on' : ''}" data-sp="tac">MARKS <kbd>T</kbd></button><button class="plate btn sm warn" data-sp="pull">PULL BACK</button></div></div>`;
  }
  if (force || o !== sigO) { sigO = o; $('sp-orders').innerHTML = o; }
  // the target: its schematic, and its parts by kind to aim at
  const T = focusEnemy != null ? ship(focusEnemy) : null;
  let t = '';
  if (T && !T.dead && !T.gone) {
    const D = SHIPS[T.key], kinds = []; (T.parts || []).forEach((p, i) => { const k = D.parts[i].kind; let g = kinds.find((q) => q.k === k); if (!g) kinds.push(g = { k, i: [], up: 0 }); g.i.push(i); if (p.alive !== false) g.up++; });
    t = `<h3 class="tt">TARGET: ${esc(nameOf(T).toUpperCase())}</h3><p class="dim">${esc(D.name)} · ${esc(D.role)}</p>${schematic(T)}
      <div class="sp-kv"><span>HULL</span>${bar(T.hull / T.hullMax, 'r')}</div>${T.shieldMax ? `<div class="sp-kv"><span>SHIELD</span>${bar(T.shield / T.shieldMax, 'c')}</div>` : ''}
      <div class="sp-parts">${kinds.map((g) => `<button class="plate btn sm${g.up ? '' : ' dead'}" data-kind="${g.k}" ${g.up && sel.size ? '' : 'disabled'}>${esc(PART[g.k] || g.k)}${g.i.length > 1 ? ` <small>${g.up}/${g.i.length}</small>` : ''}</button>`).join('')}</div>
      <p class="dim">${sel.size ? 'Each part a button: aim at it. Or click a part on the drawing.' : 'Select ships of yours to give them this target.'}</p>${sel.size ? `<button class="plate btn sm" data-sp="hit">ATTACK THE SHIP</button>` : ''}`;
  }
  if (force || t !== sigT) { sigT = t; $('sp-target').innerHTML = t + (t ? '<button class="sp-x" data-sp="untarget" aria-label="Close">×</button>' : ''); $('sp-target').classList.toggle('hidden', !t); }
  // (GC 0.99.9, played through: in a large battle the orders wrap to two rows and the callouts ran under them) the fleet and
  // the callouts keep above the orders as they are now: the fleet list gives up the room (it scrolls)
  const L = $('sp-left'), O = $('sp-orders');
  if (L && O && !O.classList.contains('hidden')) { const mh = Math.max(160, Math.floor(O.getBoundingClientRect().top - L.getBoundingClientRect().top - 8)) + 'px'; if (L.style.maxHeight !== mh) L.style.maxHeight = mh; }
  // (GC 0.99.9, played by touch at 1366 x 768) the move tool's height and GO stand above the orders too: they sat under them there
  const Hh = $('sp-height'); if (Hh && O && hud) { const bt = Math.ceil(hud.getBoundingClientRect().bottom - O.getBoundingClientRect().top + 10) + 'px'; if (Hh.style.bottom !== bt) Hh.style.bottom = bt; const T = $('sp-target'), rt = T && !T.classList.contains('hidden') ? Math.ceil(T.getBoundingClientRect().width + 20) + 'px' : '10px'; if (Hh.style.right !== rt) Hh.style.right = rt; }     // (and beside the target panel when it is open)
}
// (GC 0.99.5) the station's card: you command its guns (a target, or a part of one, as any ship's), its power between guns
// and shields, its squadron (out to its target, or home), and you see what is left of its parts
const POWERS = [[0.15, 'SHIELDS'], [0.5, 'EVEN'], [0.85, 'GUNS']];
function stationCard(s) {
  const D = SHIPS[s.key], wings = (b.wings || []).filter((w) => w.carrier === s.id), out = wings.filter((w) => w.st !== 'docked').length, ab = abilitiesOf([s]);
  const kinds = {}; (s.parts || []).forEach((p) => { const k = SHORT[p.kind] || p.kind, g = kinds[k] || (kinds[k] = { up: 0, n: 0 }); g.n++; if (p.alive !== false) g.up++; });     // (by what they are: every gun one tally)
  const T = s.order && s.order.k === 'attack' ? ship(s.order.target) : null, pw = s.power ?? 0.5;
  const ring = (k, i) => { const cd = (s.ability && s.ability.cd) || 0, A = ABILITIES[k], frac = A.cool ? Math.max(0, Math.min(1, cd / A.cool)) : 0, C = 2 * Math.PI * 21;
    return `<button class="sp-ab${cd > 0 ? ' cd' : ''}" data-ab="${k}" ${cd > 0 ? 'disabled' : ''} title="${esc(A.desc)}"><svg viewBox="0 0 48 48"><circle class="tr" cx="24" cy="24" r="21"/><circle class="fg" cx="24" cy="24" r="21" style="stroke-dasharray:${C};stroke-dashoffset:${C * frac}"/></svg><b>${esc(ABSHORT[k] || A.name)}</b><kbd>${ABKEYS[i] ? ABKEYS[i].toUpperCase() : ''}</kbd>${cd > 0 ? `<small>${Math.ceil(cd)}s</small>` : ''}</button>`; };
  const pf = platformsOf(s); if (pf.length) kinds.platforms = { up: pf.filter((p) => !p.dead).length, n: pf.length };     // (GC 0.99.9) its gun platforms fire with its guns
  return `<div class="sp-sum"><b>${esc(nameOf(s).toUpperCase())}</b><span>${T ? `guns on the ${esc(nameOf(T))}` : 'guns at will'} · ${Object.entries(kinds).map(([k, g]) => `${k.toUpperCase()} ${g.up}/${g.n}`).join(' · ')}</span></div>
    <div class="sp-grp"><h4>GUNS</h4><div><button class="plate btn sm${tool === 'attack' ? ' on' : ''}" data-sp="attack">ATTACK</button><button class="plate btn sm" data-sq="free">AT WILL</button></div></div>
    <div class="sp-grp"><h4>POWER</h4><div>${POWERS.map(([v, n]) => `<button class="plate btn sm${Math.abs(pw - v) < 0.05 ? ' on' : ''}" data-pw="${v}">${n}</button>`).join('')}<i class="spb c" title="to the guns"><u style="width:${pct(pw)}"></u></i></div></div>
    ${wings.length ? `<div class="sp-grp"><h4>SQUADRON · ${wings.length} WING${wings.length > 1 ? 'S' : ''}${out ? `, ${out} OUT` : ''}</h4><div><button class="plate btn sm" data-sq="launch">LAUNCH</button><button class="plate btn sm" data-sq="home">RECALL</button></div></div>` : ''}
    ${ab.length ? `<div class="sp-grp ab"><h4>ABILITY</h4><div>${ab.map(ring).join('')}</div></div>` : ''}
    <div class="sp-grp end"><h4>&nbsp;</h4><div><button class="plate btn sm${tactical ? ' on' : ''}" data-sp="tac">MARKS <kbd>T</kbd></button></div></div>`;
}
function stationOrder(kind) {
  const s = [...sel].map(ship).find((x) => x && x.cls === 'station'); if (!s) return;
  const wings = (b.wings || []).filter((w) => w.carrier === s.id).map((w) => w.id);
  if (kind === 'free') { b.order([s.id], null); call('The station\'s guns at will', 'cmd'); }
  else if (kind === 'home') { if (wings.length) b.order(wings, { k: 'hold' }); call('Squadron, home', 'cmd'); }
  else if (kind === 'launch') { const tg = s.order && s.order.k === 'attack' ? s.order.target : (focusEnemy != null ? focusEnemy : (b.ships.filter((x) => x.side !== 'a' && !x.dead && !x.gone).sort((p, q) => Math.hypot(p.pos[0] - s.pos[0], p.pos[2] - s.pos[2]) - Math.hypot(q.pos[0] - s.pos[0], q.pos[2] - s.pos[2]))[0] || {}).id);
    if (tg != null && wings.length) { b.order(wings, { k: 'attack', target: tg }); call(`Squadron out: the ${nameOf(ship(tg))}`, 'cmd'); } }
  audio.click(); drawHud(true);
}
function onHudClick(e) {
  const el = e.target.closest('button,[data-ship],[data-part]'); if (!el || !b) return;
  const d = el.dataset;
  if (d.ship != null && !el.matches('button')) { select([+d.ship], e.shiftKey); return; }
  if (d.part != null) { if (sel.size && focusEnemy != null) attack(focusEnemy, +d.part); return; }
  if (d.pw != null) { const s = [...sel].map(ship).find((x) => x && x.cls === 'station'); if (s) { b.order([s.id], { k: 'power', v: +d.pw }); call(`Power to the ${+d.pw > 0.6 ? 'guns' : +d.pw < 0.4 ? 'shields' : 'guns and shields evenly'}`, 'cmd'); audio.click(); drawHud(true); } return; }
  if (d.sq) return stationOrder(d.sq);
  if (d.st) return orderSel({ k: 'stance', v: d.st });
  if (d.fm) return orderSel({ k: 'formation', v: d.fm });
  if (d.ab) return orderSel({ k: 'ability' }, [...sel].filter((id) => SHIPS[ship(id).key].ability === d.ab));
  if (d.kind) { const T = ship(focusEnemy); if (!T) return; const i = (T.parts || []).findIndex((p, j) => SHIPS[T.key].parts[j].kind === d.kind && p.alive !== false); if (i >= 0) attack(focusEnemy, i); return; }
  switch (d.sp) {
    case 'move': return tool === 'move' ? endTool() : startMove();
    case 'go': return goMove();
    case 'cancel': return endTool();
    case 'attack': tool = tool === 'attack' ? null : 'attack'; tip(tool ? 'Click (or tap) an enemy ship to attack it, or a place to go there and fight what is there.' : ''); return drawHud(true);
    case 'escort': tool = tool === 'escort' ? null : 'escort'; tip(tool ? 'Click (or tap) the ship of yours to escort.' : ''); return drawHud(true);
    case 'hold': return orderSel({ k: 'hold' });
    case 'all': return select(mine().map((s) => s.id));
    case 'tac': tactical = !tactical; return drawHud(true);
    case 'hit': return attack(focusEnemy);
    case 'untarget': focusEnemy = null; return drawHud(true);
    case 'pull': return askPull();
    case 'begin': if (ui.paused) $('th-pause').click(); return;
  }
}
function askPull() {
  if (b.ships.some((s) => s.side === 'a' && s.jump != null)) return app.toast('The jump drives are already spinning up.');
  const st = b.ships.some((s) => s.side === 'a' && s.cls === 'station' && !s.dead);     // (GC 0.99.8) a station cannot jump: it stays and fights on alone
  app.confirm ? app.confirm('Pull back?', `Every ship of yours spins up its jump drive and leaves in ${BATTLE.jump} seconds. Whatever is still alive then gets away; ${st ? 'the station cannot jump: it stays and fights on alone.' : 'the battle is lost.'}`, 'PULL BACK', () => { b.pullBack('a'); call('Jump drives spinning up', 'warn', 'Jump drives spinning up', null, 3); })
    : (b.pullBack('a'), call('Jump drives spinning up', 'warn', 'Jump drives spinning up', null, 3));
}

// the captains' callouts: what happened that matters, from the battle's events
function hear(events) {
  if (events.some((e) => e.t === 'fire' || e.t === 'hit' || e.t === 'beam')) { quietT = b.t; quietSaid = false; if (firstShotT == null) firstShotT = b.t; }
  // (GC 0.99.9, played through: with no orders given, a battle at their station sat for twenty minutes with nothing in reach)
  // a fight gone quiet for half a minute: what is left of them, where, and what to do about it; once a quiet spell
  if (!quietSaid && !b.over && b.t - quietT > 30) {
    const ours = mine(), theirs = b.ships.filter((s) => s.side === 'b' && !s.dead && !s.gone);
    if (ours.length && theirs.length) {
      quietSaid = true; const c = centreOf(ours.map((s) => s.id)), near = theirs.slice().sort((x, y) => Math.hypot(...x.pos.map((q, i) => q - c[i])) - Math.hypot(...y.pos.map((q, i) => q - c[i])))[0], km = (Math.hypot(...near.pos.map((q, i) => q - c[i])) / 1000).toFixed(1);
      if (theirs.every((s) => s.cls === 'station' || s.cls === 'platform')) call(`Their station is all that is left of them, ${km} km off: select your ships, ATTACK, and click it`, 'warn', 'Nothing in reach', null, 2);
      else call(`Nothing of theirs in reach: the nearest, the ${nameOf(near)}, is ${km} km off. Select your ships and attack it`, 'warn', 'Nothing in reach', null, 2);
    }
  }
  for (const e of events) {
    if (e.t === 'partDown') { const s = ship(e.ship); if (!s) continue; const k = SHIPS[s.key].parts[e.part] && SHIPS[s.key].parts[e.part].kind, mineS = s.side === 'a'; if (!mineS) { dbf.partsOut++; dbf.crippled.add(s.id); }
      const what = { engine: 'Engines down', reactor: 'Reactor hit', shieldgen: 'Shield generator out', hangar: 'Hangar out', spinal: 'Spinal driver out', tube: 'Torpedo tube out' }[k];
      const theirs = { engine: 'Their engines are down', reactor: 'Their reactor is hit', shieldgen: 'Their shields are out', hangar: 'Their hangar is out', spinal: 'Their spinal gun is out', tube: 'Their torpedo tube is out' }[k];
      if (s.cls === 'station') { const id = (SHIPS[s.key].partIds || [])[e.part], lp = (SHIPS[s.key].layout || []).find((q) => q.id === id); call(`${lp ? PART_NAME(lp.type) : STPART[k] || 'A part'} knocked out on the ${nameOf(s)}`, mineS ? 'bad' : 'good', 'Station, part down', null, 2); continue; }
      // (GC 0.99.9) theirs only on a ship that matters now: the one you are after, or a big one (the rest are in the debrief)
      const after = !mineS && (s.id === focusEnemy || /^(destroyer|cruiser|carrier)$/.test(s.cls) || mine().some((x) => x.order && x.order.k === 'attack' && x.order.target === s.id));
      if (what && (mineS || after)) callMany(`part:${k}:${s.side}`, nameOf(s), (n) => `${what} on the ${n}`, (ns) => `${what} on ${theList(ns, false)}`, mineS ? 'bad' : 'good', mineS ? `${nameOf(s)}, ${what.toLowerCase()}` : theirs, mineS ? s.id : null, mineS ? 2 : 1); }
    else if (e.t === 'kill') { const s = ship(e.ship); if (s && s.side !== 'a' && dbf.crippled.has(s.id)) dbf.crippledKills++; if (s) { const ours = s.side === 'a'; callMany(`kill:${s.side}`, nameOf(s), (n) => (ours ? `The ${n} is lost` : `The ${n} is breaking up`), (ns) => `${theList(ns)} ${ours ? 'are lost' : 'are breaking up'}`, ours ? 'bad' : 'good', ours ? `We've lost the ${nameOf(s)}` : 'Target destroyed', null, ours ? 3 : 2); } }
    else if (e.t === 'fire' && e.w === 'torpedo') { const s = ship(e.ship); if (s && s.side === 'a' && b.t - torpT > 8) { torpT = b.t; call('Torpedoes away', '', 'Torpedoes away', s.id); } }
    else if (e.t === 'jumpStart' && e.side === 'b') call(b.sides.b.late ? 'Our patrols are coming: the raiders are spinning up their jump drives' : 'They are spinning up their jump drives', 'good', 'They are running', null, 2);
    // (GC 0.99.8) the Molt's boarders and the Talon's beams and shields, called as they come
    else if (e.t === 'board') { const s = ship(e.ship); if (s && s.side === 'a' && !(b.t - (boardT.get(s.id) ?? -99) < 15)) { boardT.set(s.id, b.t); callMany('board', nameOf(s), (n) => `Boarders on the ${n}: the crew is fighting them`, (ns) => `Boarders on ${theList(ns, false)}: their crews are fighting them`, 'warn', `${nameOf(s)}, we have boarders`, s.id, 2); } }
    else if (e.t === 'repelled') { const s = ship(e.ship); if (s && s.side === 'a') call(`Boarders thrown off the ${nameOf(s)}`, 'good', null, null, 1); }
    else if (e.t === 'cover') { const s = ship(e.ship); if (s && s.side === 'b' && !told.has('cover')) { told.add('cover'); call(`The ${nameOf(s)} is taking cover behind a wreck: come round it, or keep at the ones in the open`, '', 'They are hiding behind the wreck', null, 1); } }     // (GC 0.99.9)
    else if (e.t === 'taken') { const s = ship(e.ship); if (s && s.side === 'a') call(`The ${nameOf(s)} is taken: its crew is gone`, 'bad', `We've lost the ${nameOf(s)} to boarders`, null, 3); }
    else if (e.t === 'hit' && e.shield && !told.has('strong')) { const s = ship(e.ship); if (s && s.side === 'b' && s.faction === 'talon') { told.add('strong'); call('Their shields take everything until they drop: keep every gun on one of them until it does', '', 'Their shields are holding', null, 1); } }     // (GC 0.99.9: aiming at the generator does nothing till the shield is down)
  }
  if (!told.has('smoke') && b.clouds && b.clouds.some((c) => c.side === 'b')) { told.add('smoke'); call('Spore smoke: our guns fire into it only close up, and missiles lose their lock in it', 'warn', 'Spore smoke ahead', null, 2); }
  if (!told.has('run')) { const r = b.ships.find((s) => s.side === 'b' && s.run && !s.dead); if (r) { told.add('run'); call(`The ${nameOf(r)} is breaking off to bring its shield back: let it go, and keep at the ones still fighting`, '', 'One of them is running', null, 1); } }
  for (const s of mine()) { const was = shieldWas.get(s.id); if (s.shieldMax && was > 0 && s.shield <= 0) call(`Shields down on the ${nameOf(s)}`, 'bad', `${nameOf(s)}, shields down`, s.id); shieldWas.set(s.id, s.shield); }
}

// (December 2026; docs/FEEDBACK.md 3 December, "difficult to get into"; docs/BEST-PRACTICES.md 1.3 and 1.6) THE FIRST FIGHT'S GUIDE:
// three things, each taught by doing it, one at a time: attack, aim at a part, an ability. A step is done by what the ships are
// doing, however the order was given (mouse, touch, keys, the HUD); a step done early is passed over. Then: finish them.
const touchy = () => { try { return matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; } };
const GUIDE = [
  { say: () => (touchy() ? 'Your fleet is selected. <b>Tap an enemy ship</b> to attack it.' : 'Your fleet is selected. <b>Right click an enemy ship</b> to attack it.'),
    done: (S) => S.some((s) => s.order && (s.order.k === 'attack' || s.order.k === 'amove')) },
  { say: () => 'Now aim: on the target panel, click <b>ENGINES</b>. A ship that cannot move is a ship you can kill.',
    done: (S) => S.some((s) => s.order && s.order.k === 'attack' && s.order.part != null), pulse: '#sp-target [data-kind=engine]' },
  { say: () => (touchy() ? 'Fire an ability: tap a <b>round button</b> at the bottom.' : 'Fire an ability: press <b>1</b>, or click a <b>round button</b> at the bottom.'),
    done: (S) => S.some((s) => s.ability && ((s.ability.cd || 0) > 0 || (s.ability.on || 0) > 0)), pulse: '#sp-orders .sp-ab' },
];
function drawGuide() {
  const el = $('sp-guide'); if (!el) return;
  if (!guide || !b) { el.classList.add('hidden'); if (hud) for (const p of hud.querySelectorAll('.sp-pulse')) p.classList.remove('sp-pulse'); return; }
  const S = mine();
  while (guide.i < GUIDE.length && GUIDE[guide.i].done(S)) { guide.i++; guide.t = performance.now(); }
  const fin = guide.i >= GUIDE.length;
  if (fin && performance.now() - guide.t > 9000) { guide = null; return drawGuide(); }
  const h = fin ? '<em>GOOD</em><span>That is the fight. <b>Finish them.</b> SPACE pauses whenever you need to think.</span>'
    : `<em>FIRST FIGHT</em><span>${GUIDE[guide.i].say()}</span><i>${GUIDE.map((_, k) => `<u class="${k < guide.i ? 'on' : ''}"></u>`).join('')}</i>`;
  if (el.innerHTML !== h) el.innerHTML = h; el.classList.toggle('done', fin); el.classList.remove('hidden');
  for (const p of hud.querySelectorAll('.sp-pulse')) p.classList.remove('sp-pulse');
  const want = !fin && GUIDE[guide.i].pulse; if (want) for (const p of hud.querySelectorAll(want)) p.classList.add('sp-pulse');
}

// marks over the ships, framed in each side's shape: they fade in as ships grow small (ships close, icons far); at close
// range only the selected and the targeted keep a small one. Wings of craft: one mark, with a count.
const marks = new Map();
function mark(id, cls, shape, glyph) { let m = marks.get(id); if (!m) { m = document.createElement('div'); m.className = 'sp-mk ' + cls; m.innerHTML = `<svg viewBox="0 0 22 22">${SHAPE_SVG[shape] || SHAPE_SVG.block}</svg><span>${glyph}</span><i><u></u></i>`; $('sp-marks').appendChild(m); marks.set(id, m); } return m; }
function drawMarks() {
  if (!$('sp-marks')) return; const seen = new Set();
  if (view.arriving) { for (const m of marks.values()) m.remove(); marks.clear(); return; }
  for (const s of b.ships) {
    if (s.dead || s.gone) continue; const D = SHIPS[s.key], p = view.project(s.pos); if (!p.in) continue;
    const px = view.pxSize(s.pos, D.L), key = s.id === focusEnemy || sel.has(s.id), a = tactical ? 1 : Math.max(key ? 0.75 : 0, Math.min(1, (70 - px) / 40));
    if (a <= 0.02) continue;
    const m = mark('s' + s.id, s.side === 'a' ? 'own' : 'foe', SHAPE[s.faction] || 'block', GLYPH[D.cls] || '•'); seen.add('s' + s.id);
    m.style.transform = `translate(${p.x | 0}px, ${(p.y - Math.max(10, px * 0.35)) | 0}px)`; m.style.opacity = (a * (s.smoke && s.side !== 'a' ? 0.45 : 1)).toFixed(2);     // (GC 0.99.8: hidden in smoke, dim) m.classList.toggle('on', key); m.lastChild.firstChild.style.width = pct(s.hull / s.hullMax);
  }
  const byWing = new Map(); for (const c of b.craft) { if (c.dead || c.state === 'docked') continue; let w = byWing.get(c.wing); if (!w) byWing.set(c.wing, w = { n: 0, p: [0, 0, 0], side: c.side, key: c.key }); w.n++; for (let k = 0; k < 3; k++) w.p[k] += c.pos[k]; }
  for (const [id, w] of byWing) { const pos = w.p.map((v) => v / w.n), p = view.project(pos); if (!p.in) continue; const fac = CRAFT[w.key].faction;
    const m = mark('w' + id, (w.side === 'a' ? 'own' : 'foe') + ' wing', SHAPE[fac] || 'block', '✕'); seen.add('w' + id); m.style.transform = `translate(${p.x | 0}px, ${p.y | 0}px)`; m.style.opacity = '0.85'; m.lastChild.firstChild.style.width = '100%'; m.dataset.n = w.n; }
  for (const [id, m] of marks) if (!seen.has(id)) { m.remove(); marks.delete(id); }
}

// ---------------------------------------------------------------- the end
function showOver() {
  overShown = true; const r = b.result(), won = r.winner === 'a', fled = b.over && b.over.why === 'jumped';
  const lost = (side) => { const c = {}; for (const k of r[side].lost) c[SHIPS[k].name] = (c[SHIPS[k].name] || 0) + 1; return Object.entries(c).map(([n, k]) => `${k} ${n}`).join(', ') || 'nothing'; };
  const raid = !!args.raid, title = won ? 'VICTORY' : r.winner === 'b' ? (fled && !raid ? 'WITHDRAWN' : 'DEFEAT') : 'NO WINNER';     // (GC 0.99.8: in a raid the station stays, so a loss is the station lost)
  // (GC 0.99.4) the debrief: our ships hurt and what is down on them; what you did well
  const SHORTP = { engine: 'engines', turret: 'a gun', launcher: 'missile cells', tube: 'the torpedo tube', pd: 'point defence', hangar: 'a hangar', reactor: 'the reactor', shieldgen: 'the shield' };
  const hurt = b.ships.filter((s) => s.side === 'a' && !s.dead && s.hull < s.hullMax * 0.97).map((s) => { const dn = [...new Set((s.parts || []).filter((p) => !p.alive).map((p) => SHORTP[p.kind] || p.kind))]; return `the ${nameOf(s)} ${Math.round(s.hull / s.hullMax * 100)}%${dn.length ? ` (${dn.join(', ')} down)` : ''}`; }).join('; ');
  const well = [], stR = r.station, stS = b.ships.find((s) => s.cls === 'station');
  const stLine = stR && stS ? (stR.destroyed ? `the ${nameOf(stS)} ${stS.side === 'a' ? 'lost' : 'destroyed'}` : `the ${nameOf(stS)} ${Math.round(stR.hull * 100)}%${stR.lost.length ? `, ${stR.lost.length} part${stR.lost.length > 1 ? 's' : ''} knocked out` : ''}`) : '';
  if (stR && stS && stS.side === 'a' && !stR.destroyed && won) well.push('The station held.');
  if (stR && stS && stS.side === 'b' && stR.destroyed) well.push('Their station broken.');
  if (dbf.crippledKills) well.push(`You crippled ${dbf.crippledKills} ship${dbf.crippledKills > 1 ? 's' : ''} before killing ${dbf.crippledKills > 1 ? 'them' : 'it'}.`);
  if (dbf.partsOut) well.push(`${dbf.partsOut} of their parts knocked out.`);
  if (won && !r.a.lost.length) well.push('Not a ship lost.');
  const line = raid ? (won ? (fled ? (b.sides.b.late ? 'The raiders ran out of time and jumped out before our patrols could reach them. The station is still yours.' : 'The raiders broke off and jumped out. The station is still yours.') : 'The raid is broken and the station still stands. The news will not mention it, which is how the station likes it.') : r.winner === 'b' ? 'The station is lost. The news will call it a regrettable incident in orbit.' : 'The raiders are still out there, and so is the station.')
    : won && b.over.why === 'crippled' ? 'What is left of them drifts dead in space, no engines and no guns. The news will call it decisive, which for once it was.'
    : !won && r.winner === 'b' && b.over.why === 'crippled' ? 'What is left of the fleet drifts dead in space. The news will call it a sacrifice, which is a word for it.'
    : won ? 'The enemy fleet is gone. The news will call it decisive, which for once it was.' : r.winner === 'b' ? (fled ? 'The fleet jumped out. The news will call it a repositioning.' : 'The fleet is lost. The news will call it a sacrifice, which is a word for it.') : 'Neither side could finish it.';
  // (GC 0.99.9) a set battle: won, it is marked and the next opens; lost, its lesson again; NEXT or TRY AGAIN
  const tut = !!args.tutorial, lad = args.ladder, nx = lad && won ? LADDER[lad.i + 1] : tut && won ? LADDER[0] : null, ENAME = { foundry: 'the Foundry', talon: 'the Talon', molt: 'the Molt' };
  if (lad && won) markWon(lad.id);
  const ladLine = tut ? (won ? `First fight won. Next, the set battles: four battles, each teaching one enemy. First: ${LADDER[0].name}, against the Foundry.` : 'Not this time. Keep every gun on one ship at a time, and knock its engines out first.') : !lad ? '' : won ? `Set battle ${lad.i + 1} of ${LADDER.length} won.${nx ? ` Next: ${nx.name}, against ${ENAME[nx.enemy]}${nx.raid ? ', a raid on your station' : ''}.` : ' All the set battles are won: FLEET AGAINST FLEET and A RAID ON YOUR STATION are yours to play as you like.'}` : `Not this time. ${lad.lesson}`;
  const btns = args.campaign ? `<button class="plate btn go" data-x="map">BACK TO THE ${args.home || 'MAP'}</button>`     // (home: 'STATION', a raid on the station played alone)
    : (lad || tut) && !won ? '<button class="plate btn go" data-x="retry">TRY AGAIN</button><button class="plate btn" data-x="menu">MAIN MENU</button>'
    : nx ? `<button class="plate btn go" data-x="next">NEXT: ${esc(nx.name)}</button><button class="plate btn" data-x="menu">MAIN MENU</button>`
    : '<button class="plate btn go" data-x="again">FIGHT AGAIN</button><button class="plate btn" data-x="menu">MAIN MENU</button>';
  $('modal').innerHTML = `<div class="plate mbox sp-end"><h2>${title}</h2>${ladLine ? `<p class="sp-lesson">${esc(ladLine)}</p>` : ''}<p>${esc(line)}</p><p class="dim">${esc(args.title || 'The battle')} · ${Math.floor(r.t / 60)} min ${Math.floor(r.t % 60)} s.</p>
    <table class="sp-res"><tr><td>YOU LOST</td><td>${esc(lost('a'))}</td></tr><tr><td>THEY LOST</td><td>${esc(lost('b'))}</td></tr>${hurt ? `<tr><td>HURT</td><td>${esc(hurt)}</td></tr>` : ''}${stLine ? `<tr><td>${stS.side === 'a' ? 'THE STATION' : 'THEIR STATION'}</td><td>${esc(stLine)}</td></tr>` : ''}</table>
    ${well.length ? `<p class="sp-well">${well.map(esc).join(' ')}</p>` : ''}
    <div class="row">${btns}</div></div>`;
  $('modal').hidden = false;
  // (the war map) a battle fought from the map goes back to it, still paused, with what is left of each fleet
  if (args.campaign) { $('modal').querySelector('[data-x=map]').onclick = () => { $('modal').hidden = true; audio.click(); app.leavePost(); }; audio[won ? 'win' : 'lose'] ? audio[won ? 'win' : 'lose']() : audio.click(); return; }
  const on = (x, f) => { const el = $('modal').querySelector(`[data-x=${x}]`); if (el) el.onclick = () => { $('modal').hidden = true; audio.click(); f(); }; };
  on('again', () => start(lad ? ladderArgs(lad.i) : { ...args, seed: (args.seed || 1) + 1 }));     // (a set battle is the same battle every time)
  on('retry', () => start(tut ? firstArgs() : ladderArgs(lad.i))); on('next', () => start(ladderArgs(tut ? 0 : lad.i + 1)));
  $('modal').querySelector('[data-x=menu]').onclick = () => { $('modal').hidden = true; audio.click(); app.leavePost(); };
  audio[won ? 'win' : 'lose'] ? audio[won ? 'win' : 'lose']() : audio.click();
}

// ---------------------------------------------------------------- a battle
let Sim = null;
async function start(a) {
  args = a; overShown = false; clearTimeout(overT); overT = null; sel = new Set(); focusEnemy = null; groups = {}; tool = null; disc = null; calls = []; shieldWas = new Map(); torpT = -99; told = new Set(); boardT = new Map(); quietT = 0; quietSaid = false; guide = null; firstShotT = null; endTool();
  if (!Sim) Sim = await import('../space/sim.js');
  // (GC 0.99.5) over a station of ours (the war map's hand-off: a.station = { side, faction, level, world, name, save }): the station
  // game's own, from its save, or a stand-in of its level; a Foundry station is left out of a fought battle until it has a model
  let sideA = a.a, stDef = null;
  if (a.station && a.station.side !== 'b') {
    let parts = [], great = a.station.great || null; try { const raw = a.station.save ? localStorage.getItem(a.station.save) : null; const sv = raw ? JSON.parse(raw) : null; parts = sv ? stationParts(sv) : []; great = great || (sv && sv.great) || null; } catch { parts = []; }     // (GC 0.99.13: and its great work)
    if (parts.length < 3) parts = await standIn(a.station.level || 3, (a.seed || 1) + 11);
    stDef = stationDef(parts, { level: a.station.level || 3, name: a.station.name || 'Station', great }); registerStation(stDef);
    sideA = { ...a.a, ships: [...a.a.ships, STATION_KEY, ...stationPlatforms(a.station.level || 3)] };     // (GC 0.99.9) and its gun platforms round it
  }
  // (GC 0.99.6) over an enemy's station (we attack it): its own model, its hull by its level, behind their line (GC 0.99.8: the
  // Foundry's, the Talon's or the Molt's, by the station's faction, or the enemy's)
  let sideB = a.b;
  if (a.station && a.station.side === 'b') { const fac = a.station.faction || a.b.faction, key = enemyStationKey(fac); registerStation(enemyStationDef(fac, a.station.level || 3, a.station.name || null), key); sideB = { ...a.b, ships: [...a.b.ships, key, ...enemyDefences(fac, a.station.level || 3)] }; }     // (GC 0.99.9: and its defences, its side's own way)
  b = new Sim.Battle({ seed: a.seed || 1, a: sideA, b: sideB, ai: { a: false, b: true }, raid: !!(a.raid && stDef), start: a.start || 0 });     // (GC 0.99.8: a raid is lost with the station)
  if (stDef) { const st = b.ships.find((s) => s.cls === 'station'); if (st) for (const i of stDef.faults) { st.parts[i].alive = false; st.parts[i].hp = 0; } }     // (its dark parts do not work)
  // names: ours from the list, theirs a designation; the battle is named for the world
  names = new Map(); let ni = (a.seed || 1) % FED_NAMES.length;
  const pn = { a: 0, b: 0 }; for (const s of b.ships) if (s.cls === 'platform') names.set(s.id, `${s.side === 'a' ? 'Platform' : SHIPS[s.key].name} ${'ABCDEFGH'[pn[s.side]++ % 8]}`);     // (GC 0.99.9: theirs by what they are)
  for (const s of b.ships) if (s.cls !== 'station' && s.cls !== 'platform') names.set(s.id, s.side === 'a' ? FED_NAMES[ni++ % FED_NAMES.length] : `${SHIPS[s.key].name} ${1 + ((s.id * 7 + (a.seed || 1)) % 9)}-${10 + ((s.id * 37 + (a.seed || 1) * 3) % 89)}`);
  for (const s of b.ships) if (s.cls === 'station') names.set(s.id, (a.station && a.station.name) || (s.side === 'a' ? 'Station' : SHIPS[s.key].name));
  a.title = a.title && a.title !== 'FLEET BATTLE' ? a.title : `${a.raid ? 'RAID' : 'BATTLE'} AT ${WORLD_NAMES[(a.seed || 1) % WORLD_NAMES.length].toUpperCase()}`;     // (GC 0.99.8: a raid on our station)
  v0 = { a: Math.max(1, valueOf('a')), b: Math.max(1, valueOf('b')) };
  own = ownColour(); view.setColours(own, FOE_COL[a.b.faction] || '#ff6a4d'); hud.style.setProperty('--sp-own', own); hud.style.setProperty('--sp-foe', FOE_COL[a.b.faction] || '#ff6a4d');
  // (GC 0.99.3) our hulls in your livery: its trim colour on the bands, its accent on the emblem, your glow on the running lights
  { let L = null; try { L = livery().colours; } catch { /* no livery yet */ } view.setLivery({ sp_fed_livery: (L && L.secondary) || '#7fe9e0', sp_fed_livery_accent: (L && L.accent) || '#e8eef0', sp_fed_glow: own }); }
  await view.loadModels([...sideA.ships, ...sideB.ships].map((k) => (typeof k === 'string' ? k : k.key)).concat(Object.keys(CRAFT)));
  view.setBattle(b, { own: 'a', seed: a.seed || 1, world: a.world || null, orbit: a.orbit || null }); view.sel = sel;
  view.setQuality((app.settings && app.settings.quality) || 'auto');     // (GC 0.99.12) GRAPHICS, in OPTIONS
  view.setFeel(app.settings || {});     // (December 2026) SCREEN SHAKE and FLASHING, in OPTIONS
  for (const m of marks.values()) m.remove(); marks.clear();
  $('th-where').textContent = a.title;
  // it opens paused, on a one-line briefing
  const theirs = {}; for (const s of b.ships.filter((x) => x.side === 'b')) theirs[SHIPS[s.key].name] = (theirs[SHIPS[s.key].name] || 0) + 1;
  const foeName = FACTIONS[a.b.faction] ? FACTIONS[a.b.faction].name : 'The enemy';
  $('sp-brief').innerHTML = `<b>${esc(a.title)}</b><span>${esc(foeName)}${a.raid ? ' raiders' : ''}: ${esc(Object.entries(theirs).map(([n, k]) => `${k} ${n}${k > 1 ? 's' : ''}`).join(', '))}. ${a.ladder ? `${esc(a.ladder.lesson)} ` : a.raid ? `Hold the station till they break, or till our patrols come in ${Math.round(BATTLE.raidTime / 60)} minutes. ` : ''}Give your orders, then begin.</span><button class="plate btn sm go2" data-sp="begin">BEGIN <kbd>SPACE</kbd></button>`;
  briefed = false; briefPending = true; dbf = { crippled: new Set(), crippledKills: 0, partsOut: 0 };
  if (!ui.paused) $('th-pause').click();
  // (GC 0.99.4) the fleets arrive on a hard burn (five seconds; a click or space ends it), then the paused briefing
  const arr = a.tutorial ? 2.5 : 5; $('sp-brief').classList.add('hidden'); view.arrive(arr); sound.arrive && setTimeout(() => sound.arrive(arr), 50);
  if (a.tutorial) markFirst();     // (December 2026: the first fight is seen once; TUTORIAL on the card or FIRST FIGHT in the setup again)
  select(mine().map((s) => s.id)); drawHud(true);
  // (GC 0.99.2) the sound: the hull's hum, the score, the sensors; a torpedo locked on one of ours is called out
  sound.start(); sound.onTorp = (T) => call(`Torpedoes inbound on the ${nameOf(T)}`, 'warn', 'Torpedoes inbound', T.id, 2);
}

const mode = {
  off: true,
  init(a, frame) {
    app = a; ui = frame; audio = a.audio; canvas = $('v-space');
    buildHud(); view = new SpaceView(canvas, { aa: SpaceView.wantsAA((a.settings && a.settings.quality) || 'auto') }); bindInput(); sound = new FleetSound(audio);
  },
  settings(s) { if (view && s) view.setFeel(s); if (view && b && s && (s.quality || 'auto') !== view.qMode) view.setQuality(s.quality || 'auto'); },     // (GC 0.99.12: GRAPHICS changed in a battle, at once; its edges' smoothing from the next)
  async enter(a) {
    mode.off = false; hud.classList.remove('hidden'); $('th-stage').classList.add('sp'); ui.speeds = [1, 2, 4];
    $('th-kind').textContent = 'FLEET BATTLE';
    if ((a.skirmish || a).campaign) { const home = (a.skirmish || a).home; $('th-kind').textContent = `FLEET BATTLE · THE ${home || 'WAR MAP'}`; $('th-leave').textContent = `TO THE ${home || 'MAP'}`; }
    // (GC 0.99.12) GRAPHICS LOW draws the edges unsmoothed, which only a new drawing context can do: the view made anew
    const aa = SpaceView.wantsAA((app.settings && app.settings.quality) || 'auto');
    if (view.aa !== aa) { view.dispose(); const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; view = new SpaceView(canvas, { aa }); bindCanvas(); }
    view.resize(); await start(a.skirmish || a);
  },
  askLeave() {
    if (!b || b.over) return app.leavePost();
    if (args && args.campaign) return app.confirm(args.home ? `Back to the ${args.home.toLowerCase()}?` : 'Pull back to the map?', args.home ? 'The guard jumps out now and the station is left to the raiders: the raid counts as lost.' : 'The fleet jumps out now: the ships still alive go back to the map, and the battle counts as lost.', 'PULL BACK', () => app.leavePost());
    const go = () => app.leavePost();
    if (app.confirm) app.confirm('Leave the battle?', 'The battle ends here and counts as lost.', 'LEAVE', go); else go();
  },
  // (the war map) left before the end: what is still alive got away, and the battle is lost
  report() { const r = b ? b.result() : null; if (r && args && args.campaign && !b.over) r.winner = 'b'; return { space: true, campaign: !!(args && args.campaign), result: r }; },
  leave() { guide = null; drawGuide(); mode.off = true; if (sound) sound.stop(); hud.classList.add('hidden'); $('th-stage').classList.remove('sp', 'paused'); clearTimeout(overT); overT = null; endTool(); held.clear(); $('modal').hidden = true; b = null; },
  frame(dt, now, real) {
    if (!b) return;
    dt *= view.timeScale ? view.timeScale() : 1;     // (December 2026: a capital ship's death slows the battle a moment)
    if (dt > 0 && !b.over) { try { b.step(Math.min(dt, 0.25)); } catch (err) { console.error(err); } }     // (the battle runs every step owed: a long frame is clamped here)
    hear(b.events); sound.update(b, b.events, view, real, { paused: !!ui.paused, tactical }); view.drain(b.events); b.events.length = 0;
    { const h = (k) => (held.has(k) || tapped.has(k) ? 1 : 0); view.pan(h('right') - h('left'), h('up') - h('down')); tapped.clear(); }     // (GC 0.99.13: every frame: it eases in and out)
    view.sync(real, dt); view.render();
    if (!(view.q >= 3) || (mode._mk = !mode._mk)) drawMarks();     // (GC 0.99.12: at the lowest GRAPHICS level the marks every other frame)
    // paused: the frame says so (tinted, the clock blinking); the briefing goes once the battle begins
    $('th-stage').classList.toggle('paused', !!ui.paused);
    if (view.arriving && !ui.paused) view.arriving = null;      // (begun before the fleets were in: the arrival ends)
    if (!view.arriving && briefPending && args && args.tutorial) { briefPending = false; briefed = true; guide = { i: 0, t: performance.now() }; if (ui.paused) $('th-pause').click(); }     // (December 2026: the first fight needs no briefing: it begins, and the guide says what to do)
    if (!view.arriving && briefPending) { briefPending = false; if (ui.paused && !briefed) { $('sp-brief').classList.remove('hidden'); b._briefed = true; } }
    if (!ui.paused && !briefed) { briefed = true; $('sp-brief').classList.add('hidden'); }
    if (!ui.paused && b._briefed && args && args.ladder) { b._briefed = false; call(args.ladder.lesson, 'cmd'); }     // (GC 0.99.9: a set battle's lesson, said again as it begins, once)
    if ((hudT -= real) <= 0) { hudT = 0.2; drawHud(); drawGuide(); }
    if (b.over && !overShown && !overT) overT = setTimeout(() => { overT = null; if (b && !overShown) showOver(); }, 4200);     // (the camera holds on the field a few seconds first)
  },
  get battle() { return b; }, get guide() { return guide && { step: guide.i, of: GUIDE.length }; }, get firstShot() { return firstShotT; }, get view() { return view; }, get sound() { return sound; },
};
export default mode;
