// Entry point: state machine (title -> armory -> briefing -> mission -> debrief -> armory ... -> final), fixed-step loop, wiring.
import '../surface.js';     // (GC 0.70) surface detail on every 3D model
import { preloadModels } from '../model3d.js';
preloadModels();     // (0.72) every model fetched as the fight's page opens: in by the time the squad drops (model3d.js)
import { CONFIG as C } from './config.js';
import { COMMS, typeOf } from './data/data.js';
import { Mission } from './sim/mission.js';
import { CALLIN_IDS } from './data/callin.js';
import { buy, equip, unequip, loadoutIds, tierFor, tierItems, TIER_MAX, shopItems, payToward, mixOpen } from './data/kit.js';
import { makeBot, botStep, botShop } from './sim/bot.js';
import { Renderer } from './render/renderer.js';
import { buildTerrain } from './render/terrain.js';
import { Input } from './input.js';
import { setKey, resetKeys, isDefault, onKeysChange, label as keyLabel, canBind, keyLabel as codeLabel, KEYSLOT, SLOTKEY, TROOP_KEY } from './keys.js';
import { Audio } from './audio.js';
import { soundSources, resetScape } from './soundscape.js';
import { Music } from './music.js';
import * as S from './session.js';
import { startTitleBg } from './render/titlebg.js';
import { RadioLog, VOICE, aarMission, aarSession, aarStand } from './campaign.js';
import { feedEnd, feedOn, feedFeedback, feedbackCan, FB_MAX } from './feed.js';
import { rollPerks, addPerk, perkRoom } from './data/perks.js';
import * as UI from './ui.js';
import { sunAt, todName, todClock } from './render/sky.js';
import { acceptSupply, declineSupply, fillSupply, launchSupply, supplyFilling } from './sim/supply.js';
import { hbFilling, tapDemoCharge } from './sim/ops.js';
import { note, remember } from '../core/career.js';
import { squad } from '../core/roster.js';
import { LETTERS, sergeants } from './data/names.js';
import { setOwn, FOE_SIDE, OWN } from './data/side.js';
import { DropFilm } from './render/drop.js';
import { applyFleet, SIZES as FLEET_SIZES, forLevel, fromShips, grown as growFleet, otherFire } from './data/fleet.js';
import { shapeSvg } from '../core/sides.js';
import { worldOf } from '../core/worlds.js';
// any world id from the war (the six types, or an older one: highlands, steppe, ash, Mars) as the ground that draws it
const groundOf = (id) => { if (BIOME_OK(id)) return id; const w = worldOf(id); return w.variant === 'red' ? 'mars' : w.type; };
const handsBusy = (m) => !!m && (supplyFilling(m) || hbFilling(m));     // the supply loader or the Demolition Charge is open
import { t, setLang, getLang, applyDom, startLang } from './i18n.js';
import { clampLevel, LEVELS, levelName, levelAt, TOP } from './difficulty.js';
import { answerTime } from './sim/planner.js';
import { spawnGroup } from './sim/director.js';
import { makePost, foxholeSlots, turns, wirePlan, chains, chainPlan, planChain } from './sim/posts.js';
import { addJammer } from './sim/sides.js';
import { squadCentres, FORMS, targetSquads } from './sim/infantry.js';
import { fireSlot, refreshAim } from './sim/player.js';
import { LAST_STAND } from './sim/laststand.js';
import { Tutorial, TRAIN } from './tutorial.js';
import { VIEW } from './render/view.js';
import { Cinema } from './render/cinema.js';

const $ = (id) => document.getElementById(id);
// ---------------- GALACTIC COMMAND ----------------
// Inside Galactic Command this is the ground theatre of the war, not a game of its own. The war room hands over the
// fight (`window.parent.gcGround`: which enemy, ground, mission and threat level, and the campaign's own armoury and
// credits) and takes back how it went. There is no title, no saved operation and no second mission: the armoury, the
// briefing, the mission and its debrief, then back to the map.
const GCX = (() => { try { return window.parent !== window ? window.parent.gcGround || null : null; } catch { return null; } })() || window.gcGroundSelf || null;     // (pixel test: selftest.js stands in for the war)
if (GCX) document.documentElement.classList.add('gc');
// (GC 0.39) ORBITAL FURY MODE: this game whole, opened from Galactic Command's main menu. Its own missions, difficulty, saves
// and never-ending play, with the new look: the land and everything on it in 3D, the pass overhead, the sight and height switches.
const FURY = GCX ? null : (() => { try { return window.parent !== window ? window.parent.gcFury || null : null; } catch { return null; } })();
if (FURY) document.documentElement.classList.add('fury');
const LOOK3 = GCX || FURY;
let gcOver = false;
function gcDone() { if (gcOver) return; gcOver = true; audio.humStop(); if (lastRes) GCX.onResult(lastRes); else GCX.onAbort(); }
// PHOTO MODE (GC 0.20): the fight stops, the interface goes away, and the camera is yours: drag to look round and up and
// down, right-drag to move over the ground, the wheel to come closer. F4 or DONE puts everything back as it was.
let photo = false, photoKeep = null, photoDrag = null;
function setPhoto(on) {
  on = !!on; if (on === photo) return;
  if (on) {
    if (state !== 'play' || !mission || mission.over || paused) return;
    photoKeep = { x: cam.x, y: cam.y, view: cam.view, follow: cam.follow, tilt: cam.tilt, yaw0: cam.yaw0 || 0 };
    photo = true; cam.photo = true; paused = true; firePending = false; mission.setFiring(false); setHideUi(true); document.body.classList.add('photo');
  } else {
    photo = false; cam.photo = false; document.body.classList.remove('photo', 'photo-clean'); setHideUi(false);
    if (photoKeep) { cam.x = photoKeep.x; cam.y = photoKeep.y; cam.view = photoKeep.view; cam.follow = photoKeep.follow; cam.tilt = photoKeep.tilt; cam.yaw0 = photoKeep.yaw0; }
    photoKeep = null; photoDrag = null; if (state === 'play') { paused = false; audio.unlock(); }
  }
}
// (0.37) THE SIGHT AND THE HEIGHT VIEW, as buttons by the mini-map (and still on T and H). The sight is plain colour or
// infrared (T goes round white-hot, black-hot and colour; the button goes between colour and the infrared last used). The
// height view colours the land by its height and draws contour lines on it. Both choices are kept for the next mission.
function keepView() { try { localStorage.setItem('ofgc.view', JSON.stringify({ sight: cam.sight, hot: cam.hot, topo: !!cam.topo })); } catch { /* no storage */ } }
function syncView() {
  const a = $('btn-sight'), b = $('btn-topo'); if (!a || !b) return;
  a.textContent = cam.sight === 'day' ? 'SIGHT: COLOUR' : cam.sight === 'bhot' ? 'SIGHT: THERMAL B' : 'SIGHT: THERMAL'; a.classList.toggle('on', cam.sight !== 'day'); a.title = a.textContent + ' (T)';
  b.textContent = 'HEIGHT'; b.classList.toggle('on', !!cam.topo);
  for (const s of document.querySelectorAll('.mm-btns .sgt')) s.classList.toggle('on', s.dataset.sight === cam.sight);     // (0.49: a desktop names the three sights, one button each)
  b.title = cam.topo ? 'The height of the land is showing' : 'Show the height of the land: colour by height and contour lines';
}
function wirePhoto() {
  $('btn-sight').onclick = () => { if (cam.sight === 'day') cam.sight = cam.hot || 'whot'; else { cam.hot = cam.sight; cam.sight = 'day'; } audio.click(); keepView(); syncView(); };
  $('btn-topo').onclick = () => { cam.topo = !cam.topo; audio.click(); keepView(); syncView(); };
  for (const s of document.querySelectorAll('.mm-btns .sgt')) s.onclick = () => { cam.sight = s.dataset.sight; if (cam.sight !== 'day') cam.hot = cam.sight; audio.click(); keepView(); syncView(); };
  $('btn-photo').onclick = () => setPhoto(true); $('photo-done').onclick = () => setPhoto(false);
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.closest && e.target.closest('input, textarea')) return;
    if (e.code === 'F4' && !e.repeat && (photo || state === 'play')) { e.preventDefault(); e.stopImmediatePropagation(); setPhoto(!photo); }
    else if (photo && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setPhoto(false); }
    else if (photo) { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'KeyH') document.body.classList.toggle('photo-clean'); }     // (nothing else is listening while the picture is being taken)
  }, true);
  window.addEventListener('pointerdown', (e) => { if (photo && e.target === canvas) photoDrag = { x: e.clientX, y: e.clientY, pan: e.button === 2 }; });
  window.addEventListener('pointerup', () => { photoDrag = null; });
  window.addEventListener('pointermove', (e) => {
    if (!photo || !photoDrag) return; const dx = e.clientX - photoDrag.x, dy = e.clientY - photoDrag.y; photoDrag.x = e.clientX; photoDrag.y = e.clientY;
    if (photoDrag.pan) { const k = cam.view / window.innerWidth, a = cam.yaw || 0, c = Math.cos(a), s = Math.sin(a); cam.x -= (dx * c + dy * s) * k; cam.y -= (-dx * s + dy * c) * k; cam.follow = false; }
    else { cam.yaw0 = (cam.yaw0 || 0) - dx * 0.006; cam.tilt = Math.max(30, Math.min(86, (cam.tilt || 56) + dy * 0.18)); }
  });
  canvas.addEventListener('wheel', (e) => { if (!photo) return; e.preventDefault(); cam.view = Math.max(C.world.zoomMin * 0.6, Math.min(C.world.zoomMax, cam.view * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); }, { passive: false });
}
// the new look, for a fight of the war and for Orbital Fury mode alike: src is what the game was opened with
function lookStart(src) {
  wirePhoto();
  { let k = {}; try { k = JSON.parse(localStorage.getItem('ofgc.view') || '{}') || {}; } catch { /* nothing kept */ } cam.sight = src.sight || k.sight || 'whot'; cam.hot = k.hot || 'whot'; cam.topo = !!k.topo; syncView(); }
  if (src.hints != null) settings.cards = src.hints ? (settings.cards === 'off' ? 'side' : settings.cards) : 'off';     // (GC 0.40) the hints switch on the main menu is the one switch: it turns the tip cards down here on and off too
  // (GC 0.51) TRUE SCALE is how the ground is drawn in 3D: everyone and everything at its own size beside a two-metre soldier
  // (render/view.js TRUE), not marks big enough to pick out from orbit, and the camera closer to the ground to suit.
  // The pixel look stays a test: only when the game is opened with it (F6 turns it off and on there).
  if (!src.flat) { cam.pixel = src.pixel === true ? 300 : src.pixel || 0; VIEW.ts = src.scale === 0 ? 0 : 1; if (VIEW.ts) { C.world.viewWidth = 170; C.world.zoomMin = 40; }
    window.addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'F6' && src.pixel) { e.preventDefault(); cam.pixel = cam.pixel ? 0 : (src.pixel === true ? 300 : src.pixel); } }, true); }
  cam.livery = src.livery || null; setOwn(src.livery && src.livery.livery && src.livery.livery.glow); UI.setDebriefLivery(src.livery);
  { const bm = $('brandmark'), nm = String((src.livery && src.livery.name) || '').replace(/[<>&"]/g, '').trim(); if (bm) bm.innerHTML = `${shapeSvg('fed')}<b>${nm || 'THE COMMAND'}</b>`; }     // (piece 5) the command's mark, in a corner of the console
  cam.orbit = src.orbit ?? 1; cam.g3d = src.flat ? false : true;     // the land in 3D under the circling view     // the circling view: slow, as from high up; a full turn takes about twenty-six minutes of mission time
}
function gcStart() {
  lookStart(GCX);
  // what the war sends down with you: reinforcements from a station or the fleet, a garrison from a base
  if (GCX.support) { if (GCX.support.garrison > 0) { C.infantry.defendChance = 1; C.infantry.defendN += GCX.support.garrison | 0; C.infantry.garrisonLz = true; } }
  session = S.newSession(GCX.callsign, GCX.level, GCX.op);
  session.kit = JSON.parse(JSON.stringify(GCX.kit)); session.wallet = GCX.wallet;     // (item 3: the fleet makes this fight's kit; the war's own is not touched) session.noSave = true; session.feed = 3; session.difficulty = clampLevel(GCX.level);
  session.next = { op: GCX.op, faction: GCX.faction, biome: groundOf(GCX.biome), seed: GCX.seed, obj: GCX.obj, bump: 0, side: GCX.side || null, place: GCX.place || '' };
  lastRes = null;
  goShop();
}
const qs = new URLSearchParams(location.search);
if (qs.has('music')) C.musicOn = true;     // (0.62.8) the score is off for now (config.musicOn); ?music brings it back, for its tests and for a listen
const DEBUG = qs.has('debug');
const FAST = Math.max(1, Math.min(20, Number(qs.get('fast')) || 1));
const BOT = qs.has('bot');
const SMIN = qs.has('smin') ? Math.max(0, Number(qs.get('smin')) || 0) : null;   // ?smin=80 starts as if 80 minutes into a session (testing)
const STEP = 1 / C.world.tickHz;

const canvas = $('view');
const renderer = new Renderer(canvas);
const audio = new Audio();
const music = new Music(audio);     // (0.29) the score: follows the fight in a mission, calm in the menus
// Browsers only let sound start from a click, a tap or a key: the first one anywhere unlocks it, so the title's music begins then.
for (const k of ['pointerdown', 'keydown']) window.addEventListener(k, () => audio.unlock(), { once: true, capture: true });
const hud = new UI.Hud();
const cam = { x: C.world.size / 2, y: C.world.size / 2, view: C.world.viewWidth, follow: true };
let settings = S.getSettings();
// (GC 0.75) inside Galactic Command, its OPTIONS are this game's too: the sound, the picture and the map's aids are taken from
// there (window.parent.gcOptions), and a change made on this game's own SETTINGS goes back there. While it is open the main
// menu's OPTIONS can change them too (gcApply, below).
const GCO = (() => { try { return window.parent !== window && window.parent.gcOptions ? window.parent.gcOptions : null; } catch { return null; } })();
if (GCO) try { Object.assign(settings, GCO.get()); } catch { /* the main menu's own, as they were */ }
settings.lang = startLang(settings.lang);
setLang(settings.lang);
applyDom(document);

let state = 'title';          // title | shop | brief | play | debrief | final
let paused = false;
let soft = false;             // a soft pause: the game is frozen (paused is true too) but the menu stays shut, so the player can look around
let startSnap = null;         // the session as it was at the drop, for RETRY MISSION (same map, credits as they were)
let retryArm = false;         // RETRY MISSION asks for a second tap
let coinMode = false;         // (0.44) the armory: the next thing picked is paid with a challenge coin
let endArmed = null, endT = 0;     // (0.44) END OPERATION asks for a second tap (the button's id)
let menuSoft = false;         // the HUD menu stopped the game (closing it, or a panel opened from it, plays on)
let speed = 1;                // game speed: 1, or 0.5 (half speed: everything still works, only slower)
let session = null, info = null, mission = null, bot = null, lastRes = null;
let firePending = false;
let lagFor = 0;
let acc = 0, lastT = 0, overAt = 0, endHandled = false;
let focusT = 0, focusTo = 0.5;
let terrainKey = '', briefCtl = null, settingsReturn = null, namesReturn = null, armNote, armBal = 0;
let placing = null; // desktop placement mode for orders: 'infantry' | 'pickup' | 'move' | 'protect' | 'attack' | 'build:<what>'
// (0.39) while a build is being placed: which way it faces (null: away from the Vanguards' landing, as before) and, for the
// bastions, ring or line. Q / E (or the turn button) turn it; R (or the shape button) switches ring and line.
let placeFace = null, placeShape = 'ring';
let sel = null;      // the selected post, turret or defence site (posts.js): a panel over it shows, and its reach on the map
let tac = false;     // the tactical screen (troops, builds, ship weapons, armory) is open; it runs in real time (0.18)
let armed = false;   // a weapon is armed: the reticle shows and a click calls it. Otherwise the cursor selects things.
let hideUi = false;  // F2: the HUD is hidden
let box = null;      // a selection box being dragged: { x0, y0, x1, y1 } in screen pixels
let boxArm = false;  // touch: the next drag draws a selection box
let drawing = false, stroke = null; // draw mode: drag on the map to draw a route, line or ring for the selected squad(s)
let ema = 16, slowFor = 0, fpsT = 0, fpsN = 0, fps = 0;
let wantAbort = false;
let lastFin = null;

// ---------------- settings ----------------
// (0.21) Three layouts for the HUD: phone, tablet and desktop. Settings > Layout picks one, or AUTO picks by the screen: a short side
// under 540 CSS pixels (after UI size) is a phone; a touch screen bigger than that is a tablet; anything else is a desktop.
// The body gets lay-phone, lay-tab or lay-desk, and lay-port or lay-land for which way the screen is held.
function pickLayout() {
  const z = Number(settings.uiScale) || 1, w = window.innerWidth / z, h = window.innerHeight / z, short = Math.min(w, h);
  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || !!(input && input.touch);
  const want = settings.layout;
  return want === 'phone' || want === 'tab' || want === 'desk' ? want : short < 540 ? 'phone' : coarse ? 'tab' : 'desk';
}
// (GC 0.49) A desktop with room lays the ground fight out as the war map is: status and the game's own buttons along the top, what
// you see by the minimap, orders along the bottom. Pause, speed, info and menu move up beside the clock (and back again for a
// tablet, a phone or a small window, whose layouts place them by the minimap). The body gets hud2 for the stylesheet.
function dockGame(on) {
  document.body.classList.toggle('console', on);     // (the ground fight's guide, piece 5) the gunner's console: a desktop with room
  { const nt = $('notices'), br = document.querySelector('#hud .hud-br'), mw = document.querySelector('#hud .mm-wrap'); if (nt && br && mw) { if (on && nt.parentNode !== $('hud')) $('hud').appendChild(nt); else if (!on && nt.parentNode !== br) br.insertBefore(nt, mw); } }     // (the radio as subtitles, low in the middle)
  const b = document.body, bar = $('gamebar'), box = document.querySelector('#hud .mm-btns'); if (!bar || !box) return;
  if (b.classList.contains('hud2') === on && (bar.childElementCount > 0) === on) return;
  b.classList.toggle('hud2', on);
  if (on) for (const id of ['btn-pause', 'btn-speed', 'btn-info', 'btn-menu']) bar.appendChild($(id));
  else { box.insertBefore($('btn-info'), $('btn-shop')); for (const id of ['btn-menu', 'btn-speed', 'btn-pause']) box.insertBefore($(id), $('btn-follow')); }
}
function applyLayout() {
  const b = document.body, lay = pickLayout(), port = window.innerHeight > window.innerWidth;
  for (const k of ['phone', 'tab', 'desk']) b.classList.toggle('lay-' + k, k === lay);
  // (0.42) the HUD is as tall as what the browser shows (its own toolbars kept out), and a phone's minimap is folded away until MAP
  document.documentElement.style.setProperty('--appH', `${Math.round((window.visualViewport ? window.visualViewport.height : window.innerHeight) || window.innerHeight)}px`);
  b.classList.toggle('mini-off', lay === 'phone' && !settings.miniOpen);
  { const mb = document.querySelector('#btn-mini .n'); if (mb) mb.textContent = settings.miniOpen ? '−' : t('hud.miniBtn'); }
  if (renderer.phone !== (lay === 'phone')) { renderer.phone = lay === 'phone'; renderer.resize(); }     // (0.42: the phone's resolution cap)
  if (typeof state !== 'undefined' && state === 'play' && mission && hud.radioOn !== radioWanted()) hud.radioShow(radioWanted());     // (0.42.1)
  b.classList.toggle('lay-port', port); b.classList.toggle('lay-land', !port);
  { const z = Number(settings.uiScale) || 1; dockGame(lay === 'desk' && window.innerWidth / z >= 1000 && window.innerHeight / z > 520); }
  if (lay !== applyLayout.last) { applyLayout.last = lay; if (state === 'play') hud.layout(true); if (mission && tac && hud.tcTab === 'armory') drawArmory(); }
  return lay;
}

function applySettings() {
  renderer.setSettings(settings);
  renderer.quality = settings.quality === 'low' ? 'low' : 'high'; renderer.qset = settings.quality;     // (0.42: AUTO caps a phone's resolution; HIGH does not)
  audio.set(settings.volume, settings.muted, settings.music, settings.sfx); audio.levels(settings); audio.background(document.hidden && !!settings.bgMute);
  music.setStyle(C.musicOn ? settings.musicStyle : 'off');     // (0.62.8) no score for now
  document.body.classList.toggle('lefty', !!settings.lefty);
  if (settings.cards !== 'off') settings.cards = 'side';     // (0.17.2: tips over the button, on or off)
  document.body.classList.toggle('cards-off', settings.cards === 'off');
  document.documentElement.style.setProperty('--ui', String(Number(settings.uiScale) || 1));
  document.documentElement.style.setProperty('--mm', String(Number(settings.mini) || 2));
  if (settings.cards === 'off') hud.tipHide();
  input.sens = settings.touchSens;
  applyLayout();
  S.save('settings', settings);
}

function terrainQuality() { return settings.quality === 'low' || renderer.perf.low ? 0.6 : 1; }
function buildFor(biome, seed, keepDecals = false) {
  terrainKey = `${biome}|${seed}`;
  const sun = info && info.tod !== undefined ? sunAt(info.tod) : null;   // lit from where the sun (or the moon) is at the hour of the drop
  renderer.setTerrain(buildTerrain(biome, seed, { polarity: settings.polarity, quality: terrainQuality(), relief: !!settings.relief, sun, land3: !!cam.g3d }), keepDecals);     // (GC 0.80: land3, the land is drawn in 3D)
}

function onSettingChange(key, fromGc = false) {
  applySettings();
  if (GCO && !fromGc) try { GCO.set(settings); } catch { /* the main menu keeps its own */ }
  if (key === 'sfx' || key === 'volume') { audio.unlock(); audio.ready(); }     // (0.29) a blip at the new level, so it can be heard
  if (key === 'lang') relang();
  if ((key === 'polarity' || key === 'relief') && info) buildFor(info.biome, info.seed, true);
  if (key === 'quality') { renderer.perf.low = false; renderer.perf.tier = 0; renderer.resize(); if (info) buildFor(info.biome, info.seed, true); }
}

// A new language: the static page, then whatever screen is up is drawn again in it.
function relang() {
  setLang(settings.lang);
  applyDom(document);
  hud.relang();
  UI.buildLangs(getLang(), pickLang);
  $('credits-ver').textContent = t('credits.ver', { v: C.share.version });
  UI.fillVersion();
  if (UI.isOn('s-settings')) UI.buildSettings(settings, onSettingChange);
  if (tac && mission) { hud.fillTactical(mission, sel); hud.setTacState(input.touch); }
  if (state === 'title') toTitle();

  if (UI.isOn('s-lock')) fillLockNow();
  else if (state === 'next') goNext();     // (0.51)
  else if (state === 'shop') { const n = session.missions.length + 1; $('shop-eyebrow').textContent = n === 1 ? t('arm.eyebrow1') : t('arm.eyebrowN', { n }); $('shop-go').textContent = t('arm.deploy', { n }); drawShop(); }
  else if (state === 'debrief' && lastRes) UI.fillDebrief(info, lastRes, session, aarMission(session, info, lastRes), startCredits());
  if (session && (state === 'shop' || state === 'brief' || state === 'debrief')) endLabels();     // (0.44)
  else if (state === 'glass' && lastRes) UI.fillGlass(lastRes, aarStand(lastRes, session && session.callsign));
  else if (state === 'final' && lastFin) UI.fillFinal(session, lastFin.fin, lastFin.block);
  if (UI.isOn('s-info') && mission) UI.fillMissionInfo(mission, info);
  if (tac && hud.tcTab === 'armory' && mission) drawArmory(armNote);
  if (UI.isOn('s-names')) UI.buildNames(session ? session.names : S.getNames());
  if (UI.isOn('s-manual')) UI.fillManual();
}
function pickLang(l) { audio.unlock(); audio.click(); settings.lang = l; onSettingChange('lang'); }
// The difficulty a new session starts at (a session keeps its own). ?difficulty=N sets it for one visit (testing).
function chosenDiff() { return clampLevel(qs.has('difficulty') ? qs.get('difficulty') : settings.difficulty ?? C.difficulty.start); }
function pickDiff(d) { audio.unlock(); audio.click(); settings.difficulty = clampLevel(d); qs.delete('difficulty'); S.save('settings', settings); drawDiff(); if (UI.isOn('s-lock')) fillLockNow(); }
const resumable = (s) => !!(s && s.missions && (s.missions.length || s.held));
function drawDiff() {
  UI.buildDiff(chosenDiff(), null, pickDiff);
  UI.buildEnemy(settings.enemy || 'random', pickEnemy);
  UI.buildFleet(settings.fleet || 'medium', pickFleet);
  drawPicks();
}
// (Dec 2026) the folded set-up says what is picked in one line: the level, the fleet, the enemy
function drawPicks() {
  const on = (id) => { const b = document.querySelector(`#${id} .on`); return b ? b.textContent.trim().toLowerCase().replace(/^./, (c) => c.toUpperCase()) : ''; };
  const n = chosenDiff(), el = $('lock-picks');
  if (el) el.textContent = t('lock.picks', { n, diff: t('diff.' + n), fleet: on('fleet-row'), enemy: on('enemy-row') });
}
// The enemy for the session's missions (0.18): random, or one faction. Changed in Settings later, it counts from the next mission.
function pickEnemy(e) { audio.unlock(); audio.click(); settings.enemy = e; S.save('settings', settings); UI.buildEnemy(e, pickEnemy); drawPicks(); }
function pickFleet(k) { audio.unlock(); audio.click(); settings.fleet = k; S.save('settings', settings); UI.buildFleet(k, pickFleet); drawPicks(); }     // (item 3)

// ---------------- input hooks ----------------
document.body.classList.add('rts');     // (0.20: the HUD as an RTS, css)
// (0.60) the sci-fi interface is the default; ?ui=classic goes back to the old green one (remembered in this browser), ?ui=scifi returns
{
  let ui = 'scifi';
  try {
    const q = new URLSearchParams(location.search).get('ui');
    if (q === 'scifi' || q === 'classic') localStorage.setItem('ofs.ui', q);
    if (localStorage.getItem('ofs.ui') === 'classic') ui = 'classic';
  } catch (e) { /* no storage: the default */ }
  if (ui === 'scifi') {
    document.body.classList.add('ui-scifi');
  }
  if (ui === 'scifi' && /^https?:$/.test(location.protocol)) {     // (the two web fonts: not from a file opened offline, which falls back to the system monospace)
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Share+Tech+Mono&display=swap';
    document.head.appendChild(l);
  }
}
const input = new Input(canvas, $('minimap'), cam, {
  weapon: (i) => { if (!act()) return; if (live() && hbFilling(mission)) { hbTap(i); return; } if (live() && supplyFilling(mission)) { supTap(i); return; } setDrawing(false); arm(KEYSLOT[i] ?? i); },     // (piece 5: the arsenal on 1 to 5)
  strikerRearm: () => strikerRearmNow(),
  cycle: (d) => {
    if (placeTurn(d * Math.PI / 12)) return;      // (0.39) placing a build: Q / E turn it
    if (!live() || handsBusy(mission)) return;
    const p = mission.player, n = p.slots.length;
    let i = armed ? p.weapon : d > 0 ? n - 1 : 0;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      const s = p.slots[i];
      if (s.type === 'empty' || (s.type === 'nuke' && !mission.nukeReady())) continue;   // the nuke only joins the rotation once it is armed
      arm(i); break;
    }
  },
  fire: (b) => {
    if (mission && handsBusy(mission)) { if (mission) mission.setFiring(false); return; }   // hands on the supply loader (or the Demolition Charge)
    if (b && !armed) { if (act() && input.touch) { audio.deny(); hud.toast(deny('noweapon'), 1600); } return; }   // nothing armed: CALL has nothing to call
    if (b && plan()) { planFire(); return; }                                                                         // (0.22) paused: the call joins the plan
    if (b && live()) { audio.unlock(); firePending = true; keepArmed = shiftHeld(); }      // (Shift at the click keeps it armed after the call)
    if (mission && !bot) mission.setFiring(b && live() && armed);   // the ship gun fires for as long as the trigger is held
  },
  armed: () => armed && act(),
  disarm: () => disarm(),
  click: (x, y) => clickAt(x, y),
  holdTarget: (x, y) => { const o = mission && pickAt(x, y); return o && o.type === 'S' ? o : null; },
  hold: (o) => holdOn(o),
  command: (x, y) => commandAt(x, y),
  escape: () => escapeKey(),
  hideUi: () => setHideUi(!hideUi),
  debug: () => { settings.debug = !settings.debug; S.save('settings', settings); audio.click(); },     // (0.62.3) F3
  order: (kind, viaKey) => order(kind, viaKey),
  placing: () => !!placing && act(),
  place: () => placeNow(),
  cancelPlace: () => setPlacing(null),
  pause: () => togglePause(),
  soft: () => softPause(),
  speed: () => toggleSpeed(),
  tap: (type, x, y) => tapAt(type, x, y),
  tac: () => act(),                                    // (0.20: the command panel is always up; a left drag boxes troopers; 0.22: paused too)
  ctx: (c) => { if (c === 'armory') { if (live() || UI.isOn('s-armory')) openArmory(); return; } if (!act()) return; audio.unlock(); hud.setTcTab(hud.tcTab === c ? 'units' : c); setTac(true); },
  boxing: () => boxArm && act(),     // (0.53.4: in the pause too)
  boxBegin: (x, y) => { if (act()) box = { x0: x, y0: y, x1: x, y1: y }; },
  boxMove: (x, y) => { if (box) { box.x1 = x; box.y1 = y; } },
  boxEnd: () => boxEnd(),
  selectAll: () => {     // (0.31) Ctrl+A: every trooper on the map
    if (!act()) return;
    const r = mission.selectAllTroops();
    if (r && r.ok) { audio.click(); setDrawing(false); deselect(); hud.toast(t(r.k > 1 ? 'sel.allSquads' : 'sel.allTroops', { n: r.n, k: r.k }), 1500); if (tac) hud.fillTactical(mission, sel); }
    else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  },
  boxCancel: () => { box = null; },
  armory: () => { if (live() || UI.isOn('s-armory') || UI.isOn('s-pause')) openArmory(); },
  polarity: () => { if (LOOK3 && cam.g3d) { cam.sight = cam.sight === 'whot' ? 'bhot' : cam.sight === 'bhot' ? 'day' : 'whot'; if (cam.sight !== 'day') cam.hot = cam.sight; keepView(); syncView(); return; }     // (GC 0.22) the sight: white-hot, black-hot, colour
    settings.polarity = settings.polarity === 'white' ? 'black' : 'white'; onSettingChange('polarity'); },
  relief: () => { if (LOOK3 && cam.g3d) { cam.topo = !cam.topo; keepView(); syncView(); return; }     // (0.37) in 3D the height view is put on by the graphics card: nothing is rebuilt
    settings.relief = !settings.relief; onSettingChange('relief'); if (mission) hud.notice(t(settings.relief ? 'set.reliefOn' : 'set.reliefOff'), 'info'); },
  info: () => openInfo(),
  radio: () => { if (state === 'play' && mission && hud.radioOn) hud.radioToggle(); },
  map: () => { if (state !== 'play' || !mission || (UI.anyOverlay() && !UI.isOn('s-map'))) return false; if (UI.isOn('s-map')) closeMap(); else openMap(); return true; },     // (0.20: Tab, M and L)
  follow: () => { if (live() && supplyFilling(mission)) { supTap(-1); return; } cam.follow = !cam.follow; },
  deployNow: () => hud.onDeployNow(),
  supplyTap: () => { if (live() && supplyFilling(mission)) { supTap(-1); return true; } return false; },
  tacToggle: () => { if (!live() && !(soft && state === 'play')) return; if (supplyFilling(mission)) { supTap(-1); return; } if (hbFilling(mission)) return; setTac(!tac); },
  toSquad: (i) => { if (!act()) return; audio.unlock(); const r = mission.toSquad(i); if (r && r.ok) audio.chirp(); else { audio.deny(); hud.toast(deny('tosquad'), 1400); } if (tac) hud.fillTactical(mission, sel); },
  supply: () => supplyCall('accept'),
  timeYes: () => supplyCall('time-yes'),
  look: () => lookLatest(),
  squad: (i) => selectSquad(i),
  squadCycle: (d) => cycleSquad(d),
  squadAct: (kind) => squadAct(kind, true),
  team: (kind, viaKey) => teamAct(kind, viaKey),
  drawing: () => drawing && live(),
  drawBegin: (x, y) => strokeBegin(x, y),
  drawMove: (x, y) => strokeMove(x, y),
  drawEnd: () => strokeEnd(),
  drawCancel: () => { stroke = null; },
  drawExit: () => setDrawing(false),
}, () => state === 'play' && (!paused || soft) && !UI.anyOverlay());
input.setTouch(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
applyLayout();
hud.onWeapon = (i) => {     // (0.25.1: in the pause too, so a weapon call can be planned from the bar)
  audio.unlock(); if (!act()) return;
  // (0.53.2) a Striker with no runs left: its button calls the Striker back to rearm (the others come back full with it)
  const s = mission.player.slots[i];
  if (s && s.eu !== undefined && s.eu <= 0 && mission.t >= mission.player.striker.rearmAt) { strikerRearmNow(); return; }
  arm(i);
};
// (0.53.2) STRIKER REARM (L, or the button of a Striker out of runs): the Striker flies back now and every Striker comes back full
function strikerRearmNow() {
  if (!act() || !mission) return;
  const r = mission.strikerRearm();
  if (r.ok) { audio.chirp(); hud.toast(t('hud.strikerBack', { s: Math.round(r.sec) }), 1800); }
}
hud.onTac = (on, tab) => { audio.unlock(); if (tab) hud.setTcTab(tab); setTac(on === undefined ? !tac : on); };
hud.onArmoryTab = () => { if (tac && mission) drawArmory(); };
hud.onTabChange = () => { if (tut) tut.poke(); };
hud.onHideUi = (on) => setHideUi(on);
hud.onOrder = (kind) => order(kind, false);
hud.onTeam = (kind) => teamAct(kind, false);
let sqPrev = null;      // what was selected before the last tap on a squad button (a double tap moves it into that squad)
hud.onSquad = (i) => { audio.unlock(); if (mission) sqPrev = { sel: mission.infantry.sel, pick: mission.infantry.pick && mission.infantry.pick.slice() }; selectSquad(i); };
hud.onSquadDbl = (i) => {
  if (!live() || !sqPrev || sqPrev.sel === i || sqPrev.sel === -1) return false;
  const sf = mission.infantry; sf.sel = sqPrev.sel; sf.pick = sqPrev.pick; sqPrev = null;
  const r = mission.toSquad(i);
  if (r && r.ok) { audio.chirp(); if (tac) hud.fillTactical(mission, sel); return true; }
  return false;
};
hud.onSquadAct = (kind) => { audio.unlock(); squadAct(kind, false); };
hud.onHd = () => { audio.unlock(); };
hud.onFocus = (kind, i) => focusTeam(kind, i);
hud.onFocusAt = (x, y) => { if (!mission) return; cam.follow = false; camPan = null; cam.x = x; cam.y = y; audio.click(); };     // (a double tap on a build in the tactical screen's list)
// A build picked on the tactical screen: the next click (or tap) on the map puts it there. The screen stays open.
hud.onBuild = (what) => {
  if (hud.tcTab !== 'build') hud.setTcTab('build');
  audio.unlock();
  if (!act()) return;
  if (!tac) setTac(true);
  audio.click(); setPlacing(placing === 'build:' + what ? null : 'build:' + what);
};
hud.onDeployNow = () => { audio.unlock(); if (live() && mission.deployNow().ok) audio.ready(); };
// (0.18) the tactical console's modes
hud.onArmory = () => { audio.unlock(); if (live() || (soft && state === 'play')) openArmory(); };
hud.onToSquad = (i) => input.h.toSquad(i);
hud.onPickOne = (id) => { if (!live()) return; const a = mission.infantryAlive.find((x) => x.id === id); if (!a) return; audio.click(); if (a.inside) { cam.follow = false; cam.x = a.x; cam.y = a.y; return; } deselect(); mission.pickInfantry([a]); hud.fillTactical(mission, sel); };
// The tactical build screen (O, or TACTICAL at the top left): what is selected, the builds and the formations, and a box dragged on
// the map picks troopers. The Vanguards and the Infantry squads fold away into two drop menus. It runs in real time (0.18): Space
// pauses, to look round without giving orders.
// (0.20) The command panel is always up in a mission: troops, build or armory, one at a time. "Shutting" it goes back to the troops.
function setTac(on) {
  if (!mission || state !== 'play') return;
  if (!on) { if (placing && placing.startsWith('build:')) setPlacing(null); if (hud.tcTab !== 'units') hud.setTcTab('units'); if (tut) tut.poke(); return; }
  tac = true; box = null;
  $('tactical').classList.remove('hidden');
  hud.fillTactical(mission, sel); hud.setTacState(input.touch); if (hud.tcTab === 'armory') drawArmory();
  hud.layout(true);
  if (tut) tut.poke();
}
const buildMenu = (on) => setTac(on);     // (older name, still used by tests)
// ---- the cursor: with no weapon armed it selects; a weapon key or the weapon bar arms one (the reticle), and after one call the
// cursor goes back to selecting (hold Shift to keep it armed). The ship gun stays armed until Esc or a right click.
const gunArmed = () => armed && mission && mission.player.slots[mission.player.weapon] && mission.player.slots[mission.player.weapon].type === 'gun';
function arm(i) {
  if (!act()) return;
  // (item 3) pressed again while armed: the class's other fire (the frigates' guided missile, the cruiser's walking fire,
  // the carrier's bomber), on the same reload
  if (armed && mission.player.weapon === i) { const s = mission.player.slots[i], alt = s && s.type === 'orb' ? otherFire(i, s.id) : null;
    if (alt) { s.id = alt; s.level = session.kit.owned[alt] || s.level; audio.click(); hud.weaponTip(i); return; } }
  // (0.62.4) the ship gun stays armed after it fires, and a touch screen has no Esc: its own card, tapped again, puts it away
  if (input.touch && gunArmed() && mission.player.weapon === i) { disarm(); audio.click(); return; }
  if (placing && placing.startsWith('build:')) setPlacing(null);
  mission.selectWeapon(i);
  if (mission.player.weapon !== i) return;      // (the nuke before it is armed, an empty slot)
  armed = true; hud.setArmed(true); setPlacing(null);
  hud.weaponTip(i);
}
function disarm() {
  if (!armed) return;
  armed = false; hud.setArmed(false); firePending = false;
  if (mission) { mission.setFiring(false); mission.player.queued = -1; }
}
// (0.62.4) and anything pressed in the troop panel (a squad, an order, a tab) puts the ship gun away first
{ const tc = $('tactical'); if (tc) tc.addEventListener('click', () => { if (gunArmed()) disarm(); }, true); }
const shiftHeld = () => input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
let keepArmed = false;
function afterCall(ev) { if (ev && ev.planned) return; if (armed && !keepArmed && !shiftHeld() && mission.player.slots[mission.player.weapon].type !== 'gun') disarm(); keepArmed = false; }
// Esc steps back one thing at a time: a play being drawn, a placement, the tactical screen, an armed weapon, then the menu.
function escapeKey() {
  if (UI.anyOverlay() || state !== 'play') { togglePause(); return; }
  if (drawing) { setDrawing(false); return; }
  if (placing) { setPlacing(null); return; }
  if (hud.tcTab !== 'units') { setTac(false); return; }     // (0.20: back from build or the armory to the troops)
  if (armed) { disarm(); return; }
  if (sel || mission.infantry.sel !== -1) { deselect(); mission.selectSquad(-1); if (tac) hud.fillTactical(mission, sel); return; }
  togglePause();
}
// F2: hide the HUD (SHOW UI, or F2 again, brings it back)
function setHideUi(on) {
  hideUi = !!on && state === 'play';
  document.body.classList.toggle('hide-ui', hideUi);
  if (hideUi && UI.isOn('s-settings')) {           // (HIDE UI is in Settings): close it, and play on
    const from = settingsReturn; UI.overlay('s-settings', false); settingsReturn = null;
    if (from === 'soft') afterPanel(); else if (paused && !soft) togglePause(false);
  } else if (hideUi && UI.isOn('s-pause')) togglePause(false);
}
function setForm(f) {
  if (!act() || !f) return;      // (0.47) in the pause too: a formation takes effect at once, nothing to plan
  const sq = mission.infantryTargets();
  if (!sq.length) { audio.deny(); hud.toast(deny('noinfantry')); return; }
  for (const q of sq) mission.setForm(q.i, f);
  audio.chirp(); hud.toast(t('hud.formSet', { f: t('form.' + f) }), 1200);
  if (tac) hud.fillTactical(mission, sel);
}
// ---- selecting (the cursor, with no weapon armed): what Infantry built, a turret or a walled defence site, or an Infantry trooper (which
// selects his squad). What is under (sx, sy), or null.
function pickAt(sx, sy) {
  if (!mission || mission.over) return null;
  const w = renderer.screenToWorld(sx, sy, canvas); if (!w) return null;
  const m = mission, r = Math.max(5, cam.view * 0.022);
  let best = null, bd = Infinity;
  const take = (o, d, lim) => { if (d <= lim && d < bd) { bd = d; best = o; } };
  for (const p of m.posts) {
    if (p.dead) continue;
    const trench = p.what === 'foxhole' && p.cap > 3 && p.slots;     // (0.28) a trench is picked anywhere along it
    take(p, trench ? Math.min(...p.slots.map((q) => Math.hypot(q.x - w.x, q.y - w.y))) : Math.hypot(p.x - w.x, p.y - w.y), p.what === 'bastion' ? Math.max(r, 5) : p.what === 'site' ? Math.max(r + 2, p.r) : r + 2);     // (0.52: the work site anywhere on its yard)
  }
  for (const s of m.assets) if (!s.dead && s.kind === 'turret') take(s, Math.hypot(s.x - w.x, s.y - w.y), r);
  for (const s of m.coverSites) if (s.kind !== 'built') take(s, Math.hypot(s.x - w.x, s.y - w.y), Math.max(r, s.R * 0.4));
  // (0.20) like an RTS, the trooper under the cursor wins over the building he stands by, unless the click is nearer the building's middle
  let man = null, md = Infinity;
  for (const a of m.infantryAlive) if ((a.sq >= 0 || a.sq === -3) && !a.inside) { const d = Math.hypot(a.x - w.x, a.y - w.y); if (d <= Math.max(3, r * 0.6) && d < md) { md = d; man = a; } }
  if (man && (!best || md < bd)) return man;
  if (best) return best;
  // (0.58) nothing of ours there: an enemy in sight under the cursor is picked, to see what it is (its armour, its health)
  let foe = null, fd = Infinity;
  for (const e of m.enemies) if (!e.dead && e.vis > 0) { const d = Math.hypot(e.x - w.x, e.y - w.y), lim = Math.max(3, r * 0.6) + (e.boss ? e.r * 1.4 : e.r || 1); if (d <= lim && d < fd) { fd = d; foe = e; } }
  return foe;
}
function select(o) { insp = null; sel = o; audio.click(); placeSel(true); if (tac) hud.fillTactical(mission, sel); }
function deselect() { if (insp) { insp = null; hud.selPop(mission, null); } if (!sel) return; sel = null; hud.selPop(mission, null); if (tac) hud.fillTactical(mission, null); }
// (0.58.1) An enemy tapped: only its popup (armour, health), never a selection. Selecting it made the troop panel take it for a
// defence site ("Work site") and lost the player's place; the selection and the panel are left as they were.
let insp = null;
const isFoe = (o) => o && o.g !== undefined && !o.type && (o.kind === 'L' || o.kind === 'M' || o.kind === 'H');
function placeInsp(force = false) {
  if (!insp || !mission) return;
  if (insp.dead || insp.vis <= 0) { insp = null; hud.selPop(mission, null); return; }
  const q = renderer.worldToScreen(insp.x, insp.y - (insp.boss ? insp.r * 1.5 : 3), canvas);
  hud.selPop(mission, insp, q ? { x: q.x, y: q.y - 10 } : null, force);
}
// A click (or a tap) that is not a command: a post, turret or site is selected; a trooper is picked alone; open ground clears it.
// (0.19.5) One click (or tap) picks just that trooper, so one man can be sent somewhere; a double click (or double tap) picks his
// whole squad; Shift+click (on a phone, a finger held on him) adds him to the troopers picked, or takes him out.
function clickAt(sx, sy) {
  if (!mission || mission.over || !(live() || soft)) return;
  const o = pickAt(sx, sy);
  if (!o) { deselect(); return; }
  if (isFoe(o)) { if (sel) { sel = null; if (tac) hud.fillTactical(mission, null); } insp = o; audio.click(); placeInsp(true); return; }
  if (o.type === 'S') {
    deselect(); audio.click();
    const now = performance.now(), again = clickAt.id === o.id && now - (clickAt.t || 0) < 450;
    clickAt.t = now; clickAt.id = o.id;
    if (again && o.sq >= 0) { mission.selectSquad(o.sq); if (drawing) hud.setDrawing(true, t('hud.p.forSquad', { n: o.sq + 1 })); clickAt.id = null; }   // (paused too)
    else if (shiftHeld()) addPick(o);
    else mission.pickInfantry([o]);
    if (tac) hud.fillTactical(mission, sel);
    return;
  }
  select(o);
}
// The troopers selected now (a pick, or a squad), with o added, or taken out if he was in already.
function addPick(o) {
  const sf = mission.infantry;
  const cur = sf.sel === -2 && sf.pick ? mission.infantryAlive.filter((a) => sf.pick.includes(a.id)) : sf.sel >= 0 ? mission.infantryAlive.filter((a) => a.sq === sf.sel && !a.inside) : [];
  const has = cur.includes(o), list = has ? cur.filter((a) => a !== o) : [...cur, o];
  if (list.length) mission.pickInfantry(list); else mission.selectSquad(-1);
  return !has;
}
// A finger held on a trooper (touch): he joins the troopers picked, or leaves them.
function holdOn(o) {
  if (!mission || mission.over || !(live() || soft) || placing || !o || o.dead || o.type !== 'S') return false;
  deselect(); addPick(o); audio.click();
  try { navigator.vibrate && navigator.vibrate(12); } catch { /* no vibration */ }
  if (tac) hud.fillTactical(mission, sel);
  return true;
}
// A right click (or, on the tactical screen, a tap) with an Infantry squad selected: an order where it lands. On a post or a defence site
// they man it, on an enemy, a burrow or a target they attack it, anywhere else they move there.
// A crate on the ground (or a foxhole being dug) at (x, y) in the world, or null.
function crateAt(x, y) {
  const r = Math.max(6, cam.view * 0.03);
  let best = null, bd = r;
  for (const c of mission.crates) { if (c.used || !c.landed) continue; const d = c.dig ? Math.min(...foxholeSlots(c.x, c.y, c.face || 0, c.size).map((q) => Math.hypot(q.x - x, q.y - y))) : Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
  return best;
}
function commandAt(sx, sy) {
  if (!act()) return;
  if (mission.infantry.sel === -1 && !(mission.infantry.multi && mission.infantry.multi.length)) { if (mission.infantryAlive.length) { audio.deny(); hud.toast(deny('picksquad'), 1600); } return; }
  const w = renderer.screenToWorld(sx, sy, canvas); if (!w) return;
  const m = mission, o = pickAt(sx, sy), r = Math.max(5, cam.view * 0.025), cr = crateAt(w.x, w.y);
  // (0.62.3) only a post or a defence site is somewhere to man. Since 0.58 an enemy in sight is picked too (to read its
  // armour), and a right-click on one sent the squad to "man" it: every step threw from then on and the game froze until
  // another order replaced that one. An enemy under the cursor is attacked, as it always should have been.
  const man = !cr && o && (o.kind === 'post' || m.coverSites.includes(o)) ? o : null;
  const e = !cr && !man ? m.eGrid.nearest(w.x, w.y, r) : null, p = snap(w.x, w.y), hit = !!e || p.x !== w.x || p.y !== w.y;
  const go = () => {
    if (cr) return m.infantryBuildCrate(cr);                                  // a crate (or a foxhole being dug): they go and build it
    if (man) return m.infantryMan(man);
    return hit ? m.infantryOrder('attack', e && !e.dead ? e.x : p.x, e && !e.dead ? e.y : p.y) : m.infantryOrder('move', w.x, w.y);
  };
  const kind = cr ? 'build' : man ? 'post' : hit ? 'attack' : 'move', at = man || cr || (e ? { x: e.x, y: e.y } : hit ? p : w);
  const res = plan() ? queuePlan(kind, at.x, at.y, go) : go();
  if (res && res.ok === false) { audio.deny(); hud.toast(deny(res.reason)); return; }
  if (!res || !res.queued) audio.chirp();
  if (res && res.canGarrison) doorPin(man, res.squad);      // (0.27.3: a small GO INSIDE over it, no question)
}
// (0.22) Nobody goes into a building unless told to: sent to one, the squad holds beside it. (0.27.3) No question any more: a
// small GO INSIDE button sits over the building for a few seconds (the selected building's door does the same any time).
function doorPin(post, squad) {
  if (!post || post.dead || bot) return;
  hud.doorPin(post, () => {
    if (!mission || post.dead) return;
    const sf = mission.infantry, k = { sel: sf.sel, multi: sf.multi };
    sf.sel = squad; sf.multi = null; const r = mission.garrisonGo(post); sf.sel = k.sel; sf.multi = k.multi;
    if (r && r.ok) audio.chirp(); else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  });
}
// The selected post's panel sits just above it on the map (and follows it as the camera moves).
function placeSel(force = false) {
  if (!sel || !mission) return;
  if (sel.dead) { deselect(); return; }
  const R = sel.kind === 'post' ? (sel.what === 'bastion' ? sel.r + 2 : sel.what === 'site' ? sel.r * 0.6 : 5) : sel.pieces ? (sel.R || 8) * 0.7 : 5;
  const q = renderer.worldToScreen(sel.x, sel.y - R, canvas);
  hud.selPop(mission, sel, q ? { x: q.x, y: q.y - 10 } : null, force);
}
// The door on the panel: in (the selected squad goes and garrisons it; on a defence site, mans its walls) or out (the garrison
// comes back to the selected squad).
hud.onSelAct = (k) => {
  audio.unlock();
  if (!sel || !mission) return;
  const r = k === 'man' ? mission.infantryMan(sel) : k === 'in' ? mission.garrisonGo(sel) : k === 'out' ? mission.ungarrison(sel) : k === 'demo' ? mission.demolishPost(sel) : null;     // (0.36: demo, blow it up)
  if (r && r.ok) audio.chirp(); else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
  placeSel(true);
};
function boxEnd() {
  const b = box; box = null; boxArm = false; hud.setBoxArm(false);
  if (!b || !act()) return;     // (0.53.4: a box picks troopers in the pause too, as a click does)
  if (Math.abs(b.x1 - b.x0) < 8 && Math.abs(b.y1 - b.y0) < 8) return;
  const p = renderer.screenToWorld(b.x0, b.y0, canvas), q = renderer.screenToWorld(b.x1, b.y1, canvas);
  if (!p || !q) return;
  const r = mission.infantryBox(p.x, p.y, q.x, q.y);
  if (r && r.ok) { audio.chirp(); setDrawing(false); deselect(); if (tac) hud.fillTactical(mission, sel); }
  else if (r) { audio.deny(); hud.toast(deny(r.reason)); }
}
hud.onCallout = (k) => { audio.unlock(); supplyCall(k); };
// MENU: the pause menu, straight away (it has the settings, the controls and the field manual).
hud.onMenu = () => { if (state === 'play' && mission && !mission.over) togglePause(true); };
// A tap on the map (touch; not a drag). With a build picked on the tactical screen it goes there. With the squad panel open the tap
// only closes it. Otherwise it selects what is there (a trooper selects his squad); on the tactical screen, with a squad selected,
// a tap on open ground (or an enemy) is an order for it.
function tapAt(type, x, y) {
  if (state !== 'play' || type === 'mouse' || x === undefined) return;
  if (placing && act()) {     // (0.22) the ghost goes where the tap was; PLACE puts it down
    const w = renderer.screenToWorld(x, y, canvas);
    if (w) { ghostAt = { x: w.x, y: w.y }; audio.click(); }
    return;
  }
  // (0.42) a call-in or weapon armed: the tap aims it (the map slides so the reticle sits on the spot). It never orders the
  // Infantry or picks anything: CALL is what throws it.
  // (0.62.4) the ship gun still armed and one of your own tapped (a trooper, a post, a work site): the gun is put away and the
  // tap selects it. Before, the tap slid the reticle onto the trooper, so nothing could be selected after the gun had been
  // used, and the next burst went into your own squad.
  if (gunArmed() && act()) { const own = pickAt(x, y); if (own && !isFoe(own)) { disarm(); clickAt(x, y); return; } }
  if (armed && act()) {
    const w = renderer.screenToWorld(x, y, canvas), a = aimWorld();
    if (w && a) { cam.x += w.x - a.x; cam.y += w.y - a.y; cam.follow = false; input._clamp(); audio.click(); }
    return;
  }
  if (!tac && $('hud').classList.contains('tray-open')) { hud.trayToggle(false); return; }
  const o = pickAt(x, y), w = renderer.screenToWorld(x, y, canvas);
  const none = mission.infantry.sel === -1 && !(mission.infantry.multi && mission.infantry.multi.length);
  if (tac && !none && w && crateAt(w.x, w.y)) { commandAt(x, y); return; }   // a crate: the selected squad builds it
  if (o || !tac || none) { clickAt(x, y); return; }
  commandAt(x, y);
}
// Half speed: the whole game runs at half speed; every control works as normal.
function toggleSpeed(force) {
  if (state !== 'play' || !mission) return;
  speed = force !== undefined ? force : speed === 1 ? 0.5 : 1;
  const b = $('btn-speed'); b.textContent = speed === 1 ? '1×' : '½×'; b.classList.toggle('on', speed !== 1);
  document.body.classList.toggle('halfspeed', speed !== 1);
  audio.click();
}
// Panels that open over whatever is showing (controls, the field manual): where they came from is where they go back to.
const panelFrom = {};
function openPanel(id, from, fill) {
  panelFrom[id] = from;
  if (fill) fill();
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'settings') UI.overlay('s-settings', false);     // (0.50.1) CHANGE KEYS from the settings
  UI.overlay(id, true);
}
function closePanel(id) {
  UI.overlay(id, false);
  const f = panelFrom[id]; panelFrom[id] = null;
  if (f === 'pause') UI.overlay('s-pause', true); else if (f === 'settings') UI.overlay('s-settings', true); else if (f === 'soft') afterPanel();
}
// Back from a panel opened while soft-paused: if the menu stopped the game, it plays on.
function afterPanel() { if (menuSoft) { menuSoft = false; if (soft) softPause(false); } }
function fillControls(tab) {
  const tch = tab ? tab === 'touch' : input.touch;
  $('controls-desktop').classList.toggle('hidden', tch); $('controls-touch').classList.toggle('hidden', !tch);
  $('ctl-tab-d').classList.toggle('on', !tch); $('ctl-tab-t').classList.toggle('on', tch);
  $('keys-bar').classList.toggle('hidden', tch);
  keysEditing(false);
}
// (0.50.1) CHANGE KEYS: the list of actions and their keys; pick one, then press its new key (ESC cancels)
let keysOpen = false, keysWait = null;
function keysEditing(on, note) {
  keysOpen = on; keysWait = null;
  $('keys-edit').classList.toggle('hidden', !on); $('controls-desktop').classList.toggle('hidden', on || !$('ctl-tab-d').classList.contains('on'));     // (the touch tab shows its own)
  $('keys-btn').textContent = t(on ? 'keys.done' : 'keys.change');
  $('keys-reset').classList.toggle('hidden', !on || isDefault());
  $('keys-note').textContent = note !== undefined ? note : isDefault() ? '' : t('keys.custom');
  if (on) drawKeys();
}
function drawKeys() { UI.renderKeys($('keys-edit'), { listening: keysWait, onPick: (a) => { audio.click(); keysWait = keysWait === a ? null : a; $('keys-note').textContent = keysWait ? t('keys.pressFor', { a: t('keys.a.' + keysWait) }) : ''; drawKeys(); } }); }
window.addEventListener('keydown', (e) => {
  if (!keysWait) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.repeat) return;
  const a = keysWait;
  if (e.code === 'Escape') { keysWait = null; $('keys-note').textContent = ''; drawKeys(); return; }
  if (!canBind(e.code)) { audio.deny(); $('keys-note').textContent = t('keys.cant', { k: codeLabel(e.code) }); return; }
  const r = setKey(a, e.code);
  keysWait = null; audio.ready();
  $('keys-note').textContent = r.swapped ? t('keys.swapped', { a: t('keys.a.' + a), k: keyLabel(a), b: t('keys.a.' + r.swapped), k2: keyLabel(r.swapped) }) : t('keys.set', { a: t('keys.a.' + a), k: keyLabel(a) });
  $('keys-reset').classList.toggle('hidden', isDefault());
  drawKeys();
}, true);
$('keys-btn').onclick = () => { audio.click(); keysEditing(!keysOpen); };
$('keys-reset').onclick = () => { audio.click(); resetKeys(); keysEditing(true, t('keys.wasReset')); };
// the keys shown on the HUD's buttons follow the player's own
function keyHints() {
  document.querySelectorAll('[data-k]').forEach((k) => { if (k.tagName === 'INPUT') return; const o = k.dataset.k; k.textContent = o === 'pickup' ? '⇧' + keyLabel('infantry') : TROOP_KEY[o] ? '⇧' + keyLabel(TROOP_KEY[o]) : keyLabel(o); });     // (item 2: the troops' orders on Shift and the team's keys)
  document.querySelectorAll('#tactical .tco[data-o] .k').forEach((k) => { k.textContent = UI.orderKey(k.parentElement.dataset.o); });
  document.querySelectorAll('#weapons .wbtn .k').forEach((k, i) => { k.textContent = keyLabel('w' + (SLOTKEY[i] + 1)); });
  const tw = document.querySelector('#tactical .tac-ship'); if (tw) tw._k = null;      // (the panel's weapon row is drawn again with them)
}
onKeysChange(keyHints);
keyHints();
hud.onSupTap = (i) => { audio.unlock(); supTap(i); };
hud.onSupLaunch = () => { if (live() && launchSupply(mission)) audio.click(); };
hud.onHbTap = (i) => { audio.unlock(); hbTap(i); };
function hbTap(i) { if (live() && i >= 0 && i < 4) tapDemoCharge(mission, i); }

// ---------------- supply requests, the loading game and pulling the camera to a callout ----------------
let camPan = null;     // { x, y, w (how much of the way from the squad), untilT (mission time), track() (a moving target) }
// (0.40) the nuke's landing: just before it hits the camera goes there (pulled back to take in the blast), holds a moment after,
// then goes back where it was
let nukeCue = null;
const CUE = { lead: 1.3, hold: 1.6, back: 1.0 };
function lookAt(x, y, sec = 3.5, w = 1, track = null) {
  if (!mission) return;
  // (0.53.4) in the soft pause the clock stands, so the camera goes straight there (as a double tap on a team does there): LOOK
  // on a warning did nothing in the pause
  if (soft) { cam.follow = false; cam.x = x; cam.y = y; camPan = null; return; }
  camPan = { x, y, w, untilT: mission.t + sec, track };
}
function supTap(i) { if (live() && fillSupply(mission, i)) { /* sounds come with the event */ } }
function supplyCall(k) {
  if (!mission || state !== 'play') return;
  if (paused && !(soft && k.startsWith('look'))) return;     // (0.53.4: LOOK works in the soft pause; the rest waits for RESUME)
  const S = mission.supply;
  if (k === 'accept') { if (acceptSupply(mission)) { hud.wake(); setPlacing(null); setDrawing(false); mission.setFiring(false); } else lookLatest(); }
  else if (k === 'decline') declineSupply(mission);
  else if (k === 'look-boss' && mission.boss && !mission.boss.dead) lookAt(mission.boss.x, mission.boss.y, 4, 1, () => (mission.boss && !mission.boss.dead ? mission.boss : null));
  else if (k === 'look-sup') { const d = S && (S.drop || S.last); if (d) lookAt(d.x, d.y, 3.5); }
  else if (k === 'time-yes' || k === 'time-no') { const r = answerTime(mission, k === 'time-yes'); if (r.ok) audio.click(); else audio.deny(); }
}
// A double tap on a team: the camera goes there and stays (it stops following the squad).
function focusTeam(kind, i) {
  if (!mission || !(live() || (soft && !mission.over))) return;
  let p = null;
  if (kind === 'vg') {
    const tm = mission.teams[i], a = tm && tm.vg && !tm.vg.dead ? tm.vg : null;
    const pod = !a && mission.pods.find((q) => q.type === 'H' && q.team === i);
    p = a || pod || null;
  } else {
    let x = 0, y = 0, n = 0;
    for (const a of mission.infantryAlive) if (i < 0 || a.sq === i) { x += a.x; y += a.y; n++; }
    if (n) p = { x: x / n, y: y / n };
  }
  if (!p) { audio.deny(); return; }
  cam.follow = false; audio.click();
  if (soft) { cam.x = p.x; cam.y = p.y; camPan = null; return; }
  lookAt(p.x, p.y, 1.4);
}
// J: look at whatever was called most recently (a falling or fresh supply pod, else whoever asked for one).
function lookLatest() {
  if (!mission || !act()) return;     // (0.53.4: J in the soft pause too)
  const S = mission.supply, d = S && (S.drop || (S.last && mission.t - S.last.at < 10 ? S.last : null));
  if (d) { lookAt(d.x, d.y, 3.5); return; }
  if (S && S.state === 'ask') { const a = mission.allies.find((x) => x.id === S.ask.by && !x.dead); if (a) lookAt(a.x, a.y, 3); }
}

const live = () => state === 'play' && !paused && mission && !mission.over;
// (0.22) Planning in the soft pause: orders, builds, Infantry drops and weapon calls given while it is paused wait in planQ and go out,
// in order, as soon as the game runs again. Picking (squads, troopers, posts) works as usual; the plan shows on the map.
const plan = () => state === 'play' && soft && !!mission && !mission.over;
const act = () => live() || plan();
let planQ = [];
function selNow() { const sf = mission.infantry; if (sf.sel === -2) targetSquads(mission); return { sel: sf.sel, multi: sf.multi ? sf.multi.slice() : null }; }
function queuePlan(kind, x, y, run, o = null) {
  if (planQ.length >= 24) { audio.deny(); hud.toast(t('plan.full'), 1400); return { ok: false, reason: 'planfull' }; }
  const s0 = selNow();
  planQ.push({ kind, x, y, sq: s0.sel >= 0 ? [s0.sel] : s0.multi || [], sel: s0, run, face: o ? o.face : undefined, shape: o ? o.shape : undefined, size: o ? o.size : undefined });
  audio.chirp(); hud.setPlanCount(planQ.length); if (tac) hud.fillTactical(mission, sel);
  return { ok: true, queued: true };
}
function runPlan() {
  if (!planQ.length || !live()) return;
  const q = planQ; planQ = []; hud.setPlanCount(0);
  const sf = mission.infantry, keep = { sel: sf.sel, pick: sf.pick, multi: sf.multi }, w0 = mission.player.weapon, e0 = mission.events.length;
  let bad = 0;
  for (const it of q) {
    sf.sel = it.sel.sel; sf.pick = null; sf.multi = it.sel.multi;
    let r = null; try { r = it.run(); } catch (e) { console.error(e); }
    if (!r || r.ok === false) bad++;
  }
  // (0.53.4) the calls the plan made are marked: they do not put down the weapon the player has in hand (a planned call-in going
  // out on RESUME emptied the cursor of the one picked after it; only the ship gun was spared)
  for (let k = e0; k < mission.events.length; k++) mission.events[k].planned = true;
  sf.sel = keep.sel; sf.pick = keep.pick; sf.multi = keep.multi;
  // (0.47) the weapons the plan called were picked to call them: the one in hand when the game ran again (the ship gun, say) is
  // put back, so it is not dropped for the last call-in called
  if (mission.player.weapon !== w0 && mission.player.slots[w0] && mission.player.slots[w0].type !== 'empty') { mission.player.weapon = w0; mission.player.swapUntil = mission.t; mission.player.queued = -1; }
  hud.toast(t(bad ? 'plan.ranSome' : 'plan.ran', { n: q.length - bad, all: q.length }), 1800);
  if (tac) hud.fillTactical(mission, sel);
}
function undoPlan() { if (!planQ.length) return; planQ.pop(); hud.setPlanCount(planQ.length); audio.click(); }
function clearPlan() { planQ = []; hud.setPlanCount(0); }
hud.onPlanUndo = () => undoPlan();
// A weapon called in the pause: where it was aimed joins the plan (the ship gun is held, not called, so it cannot wait).
function planFire() {
  const p = mission.player, i = p.weapon, s0 = p.slots[i];
  if (!s0 || s0.type === 'gun' || s0.type === 'empty') { audio.deny(); hud.toast(t('plan.noGun'), 1600); return; }
  const w = aimWorld(); if (!w) return;
  queuePlan('fire:' + i, w.x, w.y, () => { mission.selectWeapon(i); mission.setAim(w.x, w.y); return { ok: fireSlot(mission, i) }; });
  if (!shiftHeld()) disarm();
}
// (0.22) Shift+click (a finger held) on a squad's button: that squad as well; MERGE's popup: those squads become one.
hud.onSquadAdd = (i) => {
  if (!act()) return;
  const sf = mission.infantry, cur = sf.sel >= 0 ? [sf.sel] : sf.multi ? sf.multi.slice() : [];
  const L = cur.includes(i) ? cur.filter((k) => k !== i) : [...cur, i];
  deselect(); mission.selectSquads(L); audio.click();
  if (tac) hud.fillTactical(mission, sel);
};
hud.onMerge = (L) => {
  if (!act()) return;
  const r = mission.mergeSquads(L);
  if (r && r.ok) audio.ready(); else { audio.deny(); hud.toast(deny('merge'), 1600); }
  if (tac) hud.fillTactical(mission, sel);
};

// ---------------- orders: Infantry drop and Infantry orders ----------------
// Why a call or a purchase was refused: deny.<reason> in the language tables.
const DENY_KEYS = new Set(['nolift', 'onbase', 'artyrange', 'nocoverage', 'nearlz', 'cooldown', 'full', 'noinfantry', 'nohd', 'noallies', 'nomark', 'funds', 'between', 'maxed', 'locked', 'novisual', 'gundry',
  'short', 'water', 'jammed', 'nocrew', 'nogarrison', 'strikerfull', 'strikerempty', 'nostriker', 'boxnone', 'boxnosquad', 'noweapon', 'picksquad', 'postfull', 'nosight', 'nospan', 'merge', 'planfull', 'shielded', 'rearm', 'nodemo', 'jamsite', 'coin',
  'novg', 'extracting', 'nowounded', 'notransport']);     // (item 2: the team's orders)
const deny = (r) => (DENY_KEYS.has(r) ? t('deny.' + r) : '');
function setPlacing(kind) {
  if (kind) { setDrawing(false); disarm(); }
  if (kind !== placing) placeFace = null;           // (0.39) a new build starts facing the default way (the bastions keep their shape)
  placing = kind; hud.setPlacing(kind); document.body.classList.toggle('placing', !!kind);
  placeTools();
  ghostAt = kind && input.touch ? aimWorld() : null;
  hud.placeOk(kind && input.touch ? t('place.tapTo', { what: kind.startsWith('build:') ? t('build.' + kind.slice(6)) : t('hud.p.' + kind) }) : '');
  // (0.21) phones: the build drawer folds away once a build is picked, so the map is clear to place it
  if (kind && kind.startsWith('build:') && document.body.classList.contains('lay-phone') && hud.tcTab === 'build') hud.setTcTab('units');
}
function setDrawing(on) {
  if (on && !live()) on = false;
  if (on) { placing = null; hud.setPlacing(null); disarm(); }
  drawing = on; stroke = null;
  hud.setDrawing(on, mission && mission.infantry.sel >= 0 ? t('hud.p.forSquad', { n: mission.infantry.sel + 1 }) : t('hud.p.forAll'));
}
function selectSquad(i) {
  if (!act()) return;
  audio.click(); deselect(); mission.selectSquad(i);     // (0.53.1) a squad picked: the panel shows it, not the post selected before
  if (drawing) hud.setDrawing(true, i >= 0 ? t('hud.p.forSquad', { n: i + 1 }) : t('hud.p.forAll'));
}
function cycleSquad(d) {
  if (!act()) return;
  const n = mission.infantry.squads.length, cur = mission.infantry.sel;   // -1 is ALL
  let next = cur + d; if (next < -1) next = n - 1; if (next >= n) next = -1;
  selectSquad(next);
}
function squadAct(kind, viaKey) {
  // (0.39) placing a build: R is the bastions' ring, line or corner. (0.53.4) In the pause too, and SELECT (a box round troopers),
  // which only picks: both were shut out of the pause with everything else here.
  if (kind === 'draw' && viaKey && placing && placing.startsWith('build:')) { if (act()) placeShapeToggle(); return; }
  if (kind === 'box' ? !act() : !live()) return;
  audio.unlock();
  if (kind === 'draw') {
    if (!drawing && !mission.infantryAlive.length) { audio.deny(); hud.toast(deny('noinfantry')); return; }
    setDrawing(!drawing);
  } else if (kind === 'disband' && viaKey && sel && sel.kind === 'post' && !sel.dead) { const r = mission.demolishPost(sel); if (r && r.ok) audio.chirp(); else { audio.deny(); hud.toast(deny(r && r.reason), 1400); } if (tac) hud.fillTactical(mission, sel); }     // (0.36) Delete with a building selected: blow it up
  else if (kind === 'disband') { setDrawing(false); const r = mission.disbandInfantry(); if (r && r.ok) audio.ready(); else { audio.deny(); hud.toast(deny('disband'), 1400); } if (tac) hud.fillTactical(mission, sel); }
  else if (kind === 'box') {
    // SELECT: the next drag on the map draws a box round the troopers to pick (on a computer, Shift + drag does it any time)
    if (!mission.infantryAlive.length) { audio.deny(); hud.toast(deny('noinfantry')); return; }
    setDrawing(false); boxArm = !boxArm; hud.setBoxArm(boxArm);
    if (boxArm) hud.toast(t(input.touch ? 'hud.boxTouch' : 'hud.boxDesk'), 2200);
  }
}
// ---- draw mode: a finger or the mouse traces a play on the map ----
function strokePoint(sx, sy) { return renderer.screenToWorld(sx, sy, canvas); }
function strokeBegin(sx, sy) {
  if (!live() || !drawing) return;
  const w = strokePoint(sx, sy); if (!w) return;
  stroke = { pts: [{ x: w.x, y: w.y }] };
}
function strokeMove(sx, sy) {
  if (!stroke) return;
  const w = strokePoint(sx, sy); if (!w) return;
  const l = stroke.pts[stroke.pts.length - 1];
  if (Math.hypot(w.x - l.x, w.y - l.y) >= 2 && stroke.pts.length < 500) stroke.pts.push({ x: w.x, y: w.y });
}
function strokeEnd() {
  const st = stroke; stroke = null;
  if (!st || !live()) return;
  if (st.pts.length < 2) { audio.deny(); hud.toast(deny('short'), 1200); return; }
  const r = mission.infantryDraw(st.pts);
  if (r && r.ok) { audio.chirp(); hud.toast(t('hud.p.played', { kind: t('hud.p.kind.' + r.kind) }), 1100); }
}
function aimWorld() { const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas); return w; }
// Clicking on a breach or a point of interest sends Infantry straight at it.
function snap(x, y) {
  const m = mission, r2 = Math.max(24, cam.view * 0.06) ** 2;
  let best = null, bd = r2;
  for (const b of m.breaches) { if (b.dead) continue; const d = (b.x - x) ** 2 + (b.y - y) ** 2; if (d < bd) { bd = d; best = b; } }
  for (const p of m.pois) { if (p.done) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best ? { x: best.x, y: best.y } : { x, y };
}
function runOrder(kind, x, y) {
  const o = kind.startsWith('build:') ? buildOpts(kind.slice(6), x, y) : null;
  if (plan()) {
    // (0.47) wire and foxholes planned in the pause snap to each other (and to what is already there) as they are planned, and go
    // out exactly where the plan shows them (it used to snap only to what was built, so a paused fence went wrong after one section)
    const what = kind.startsWith('build:') ? kind.slice(6) : null;
    if (what && chains(what)) {
      const size = what === 'foxhole' ? mission.digPlan(x, y).size : undefined;
      const w = chainPlan(mission, what, x, y, o.face, { size, extra: planChain(planQ, what) });
      x = w.x; y = w.y; o.face = w.face; o.exact = true; o.size = size;
    }
    return queuePlan(kind, x, y, () => runOrderNow(kind, x, y, o), o);
  }
  return runOrderNow(kind, x, y, o);
}
// (0.39) how a build is put down: which way it faces and (bastions) its shape
function buildOpts(what, x, y) {
  return { face: Number.isFinite(placeFace) ? placeFace : Math.atan2(y - mission.hy, x - mission.hx), shape: what === 'bastion' ? placeShape : undefined };
}
function placeTurn(d) {
  if (!placing || !placing.startsWith('build:') || !act() || !turns(placing.slice(6))) return false;
  const g = ghostAt || aimWorld();
  const base = Number.isFinite(placeFace) ? placeFace : g ? Math.atan2(g.y - mission.hy, g.x - mission.hx) : 0;
  placeFace = base + d; audio.click(); placeTools();
  return true;
}
function placeShapeToggle() {
  if (!placing || placing !== 'build:bastion' || !act()) return false;
  placeShape = placeShape === 'ring' ? 'line' : placeShape === 'line' ? 'corner' : 'ring'; audio.click(); placeTools();     // (0.47: ring, line, corner)
  return true;
}
// the turn and shape buttons for what is being placed (and, on a computer, the keys for them)
function placeTools() {
  const what = placing && placing.startsWith('build:') ? placing.slice(6) : null;
  hud.placeTools(what && turns(what) ? { turn: true, shape: what === 'bastion' ? placeShape : null } : null);
}
function runOrderNow(kind, x, y, o = null) {
  const m = mission;
  if (kind === 'team:go') { const p = snap(x, y); return m.teamOrder('go', p.x, p.y); }     // (item 2) the team to the marked ground
  if (kind.startsWith('build:')) return m.infantryBuild(kind.slice(6), x, y, o || {});
  if (kind === 'infantry') return m.callInfantry(x, y);
  if (kind === 'pickup') return m.callPickup(x, y);      // (0.39) a pickup point
  if (kind === 'auto' || kind === 'escort') return m.infantryOrder(kind);
  const p = snap(x, y);
  return m.infantryOrder(kind, p.x, p.y);
}
// (the ground fight's guide, item 2) THE TEAM'S FOUR ORDERS (mission.teamOrder): go here, at the aim with its key, or where the map is
// clicked or tapped next from its button; hold here; fall back; get the wounded out; and carry on, back to the team's own plan.
function teamAct(kind, viaKey) {
  if (!act()) return;
  audio.unlock();
  let r;
  if (kind === 'go') {
    if (!viaKey || input.touch) { disarm(); setPlacing(placing === 'team:go' ? null : 'team:go'); return; }
    const w = aimWorld(); if (!w) return;
    r = runOrder('team:go', w.x, w.y);
  } else r = mission.teamOrder(kind);
  if (r && r.ok) { if (!r.queued) audio.chirp(); } else if (r && r.reason !== 'noorder') { audio.deny(); const d = deny(r.reason); if (d) hud.toast(d, 1400); }
}
// A key press or a touch button acts at the cursor / crosshair. A mouse click on a button starts placement mode.
function order(kind, viaKey) {
  if (!act()) return;
  audio.unlock();
  if (kind === 'auto' || kind === 'escort') { runOrder(kind); return; }
  if (kind === 'build') { hud.setTcTab(hud.tcTab === 'build' ? 'units' : 'build'); setTac(true); return; }
  if (!viaKey || input.touch) { disarm(); setPlacing(placing === kind ? null : kind); return; }     // (0.22: a button, or any touch: its ghost first)
  const w = aimWorld();
  if (w) runOrder(kind, w.x, w.y);
}
function placeNow() {
  if (!placing || !act()) return;
  const w = aimWorld(); if (!w) return;
  placeAt(w.x, w.y);
}
// Put what is being placed at (x, y): live it goes now (and placement ends); in the pause it joins the plan and placement stays,
// so a row of builds is a click (or PLACE) each.
function placeAt(x, y) {
  const r = runOrder(placing, x, y), planning = plan();
  if (r && r.ok === false) { if (r.reason !== 'nocoverage') { audio.deny(); hud.toast(deny(r.reason) || t('deny.generic'), 1400); } return; }
  if (!planning) setPlacing(null);
}
// (0.22) Touch: the ghost sits where the crosshair was when placement began; a tap on the map moves it; PLACE puts it there.
let ghostAt = null;
hud.onPlaceOk = () => { if (!placing || !ghostAt || !act()) return; audio.unlock(); placeAt(ghostAt.x, ghostAt.y); };
hud.onPlaceCancel = () => { setPlacing(null); audio.click(); };
hud.onPlaceTurn = () => { audio.unlock(); placeTurn(Math.PI / 4); };      // (0.39) the turn button: an eighth of a turn
hud.onPlaceShape = () => { audio.unlock(); placeShapeToggle(); };

// ---------------- screens and flow ----------------
function toTitle() {
  if (GCX) return gcDone();     // leaving the operation is leaving the theatre
  if (FURY && FURY.direct && furyBegan) return furyOut();
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  state = 'title'; paused = false; soft = false; mission = null; bot = null; clearPlan();
  hud.setSoft(false); setHideUi(false); audio.humStop(); hud.reset(); $('s-pause').classList.remove('out');
  UI.hideOverlays(); UI.milestone(null); UI.showScreen('s-title'); UI.setupBest(); startTitleBg();
  const saved = S.load('session', null);
  const rb = $('btn-resume');
  rb.classList.toggle('hidden', !resumable(saved));
  if (saved && saved.missions) rb.textContent = t('title.resume', { op: S.opOf(saved).replace(/^Operation\s+/i, '').toUpperCase(), n: saved.missions.length, score: S.fmtNum(saved.score), d: S.levelNow(saved) });
  drawLoadBtn();
  UI.buildLangs(getLang(), pickLang);
  drawDiff();
  // (GC 0.39.2: the tutorial's card is gone from the title)
  if (tut) { tut.close(); tut = null; }
  lsReset();
  if (!renderer.terrain) setTimeout(() => buildFor('ice', 4242), 30);
}

// (0.37) NEW OPERATION: QUICK PLAY asks for the callsign, squad names, the starting level and the enemy, and says how an operation
// works; START begins it, BACK goes back. The tutorial asks only the callsign.
let lockMode = 'quick', lockCtx = {};
function askLock(mode = 'quick', o = {}) {
  lockMode = mode; lockCtx = o;
  $('callsign').value = S.load('callsign', '');
  rollOpName();     // (0.45) QUICK PLAY: a name ready to keep, change or roll again
  $('s-lock').classList.add('simple');     // (Dec 2026: the choices start folded away)
  drawDiff(); fillLockNow();
  UI.overlay('s-lock', true);
  $('btn-lock').focus({ preventScroll: true });
}
function fillLockNow() {
  const replaces = lockMode === 'quick' ? resumable(S.load('session', null)) : false;
  UI.fillLock(lockMode, { ...lockCtx, level: chosenDiff(), replaces, open: !$('s-lock').classList.contains('simple') });
}
// (0.45) the operation's name on the lock-in (QUICK PLAY): a rolled one to start with; ROLL picks another, or type your own
function rollOpName() { $('op-name').value = S.makeNames().op.replace(/^Operation\s+/, ''); }
const typedCallsign = () => { const cs = $('callsign').value.trim().toUpperCase().replace(/[^\w \-.]/g, '').slice(0, 16); S.save('callsign', cs); return cs; };
// key: where a run is kept ('session')
function beginSession(resume, key = 'session') {
  audio.unlock(); audio.click();
  if (resume) session = S.fixSession(S.load(key, null));
  if (!session || !resume) {
    const cs = typedCallsign();
    session = S.newSession(cs, chosenDiff(), S.opName($('op-name').value));     // (0.45: the name typed, or a rolled one if blank)
    session.feed = 1;     // (0.43) a new operation: the community feed hears of it at its first drop
    session.opId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;     // (0.48.1) posted once per id
    session.fleet = (FLEET_SIZES[settings.fleet] || FLEET_SIZES.medium).slice();     // (item 3) the fleet overhead the set-up picked
  }
  goShop();
}

// (0.51) MISSION COMPLETE: a commendation (if there is room for one), then the next mission. Then the armory.
let nextAfter = null;
function goNext() {
  const p = session.pend;
  if (!p) { const a = nextAfter || {}; nextAfter = null; goShop(a.focus, a.note); return; }
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  state = 'next'; mission = null; paused = false; audio.humStop(); hud.reset(); setPlacing(null); setHideUi(false);
  UI.hideOverlays(); UI.showScreen('s-next');
  const done = session.missions.length, step = p.perks && p.perks.length ? 'perk' : 'offer';
  UI.renderNext({
    step, done, kit: session.kit, perks: p.perks || [], offers: p.offers || [], level: S.levelNow(session),
    // (0.62.8) the level of the mission just flown, its bump included: the cards say how much harder the next one is than that
    prev: (() => { const M = session.missions || [], l = M[M.length - 1]; return l ? levelAt(session.difficulty ?? LEVELS, M.length) + (l.bump || 0) : null; })(),
    onPick: (i) => {
      audio.ready();
      if (step === 'perk') { addPerk(session.kit, p.perks[i]); p.perks = []; }
      else { session.next = { ...p.offers[i] }; session.pend = null; session.held = null; }
      persist(); goNext();
    },
  });
}
// The armory: before every mission. Buy and equip orbitals, UAV, INFANTRY and squad upgrades with the session's credits.
// (item 3) the fleet this mission has overhead: the war map's ships at the landing, the operation's own alone, or one by the
// fight's level (the old war room); the kit's strike slots, levels, hangar and troop drops are made from it (data/fleet.js)
function fleetNow() {
  if (GCX) return GCX.fleet ? fromShips(GCX.fleet) : forLevel(GCX.level || 3);
  if (!session.fleet) session.fleet = FLEET_SIZES[settings.fleet || 'medium'].slice();
  return session.fleet;
}
function fleetKit() { applyFleet(session.kit, fleetNow()); }
function goShop(focus = false, note) {
  if (GCX && session && session.missions.length) return gcDone();     // one mission: after it, back to the war room
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  if (session && session.pend && !session.tutorial) { nextAfter = { focus, note }; goNext(); return; }     // (0.51) the choices come first
  // (the ground fight's guide, item 3) no armory between missions: the fleet overhead is the arsenal. The kit is made from it
  // and the operation goes straight on to its next drop (saving itself first, as the armory's DEPLOY did)
  if (!session.tutorial) {
    fleetKit();
    state = 'shop'; mission = null; paused = false; audio.humStop(); hud.reset(); setPlacing(null); setHideUi(false); $('s-pause').classList.remove('out');
    UI.hideOverlays();
    if (!autoSlot()) { openSaves('auto'); return; }
    persist(); goBrief(); return;
  }
  state = 'shop'; mission = null; paused = false; audio.humStop(); hud.reset(); setPlacing(null); setHideUi(false); $('s-pause').classList.remove('out');
  UI.hideOverlays(); UI.showScreen('s-shop');
  const n = session.missions.length + 1;
  $('shop-eyebrow').textContent = n === 1 ? t('arm.eyebrow1') : t('arm.eyebrowN', { n });
  $('shop-go').textContent = t('arm.deploy', { n });
  if (BOT) botShop(session.kit, session.wallet);
  coinMode = false; endLabels();
  drawShop(note, focus);
}
// (GC 0.77) one run is kept: QUICK PLAY's
const runKey = () => 'session';
// (0.41) What is kept of the run: between missions, the run as it is; during one, the run as it was at the drop (with that mission
// held, so it is the one that comes back after a reload), never credits half earned. A run with a save slot is saved there too,
// so it saves itself after every mission.
function keptRun() {
  if (state === 'play' && mission && !mission.over && startSnap) return JSON.parse(startSnap);
  return session;
}
// (0.46) Every operation saves itself: one with no slot takes the first free one before it drops (persist() then writes it after
// every mission). false: every slot is in use, so the player is asked (LOAD GAME's list, mode 'auto') which to overwrite, or to
// deploy without saving (session.noSave, so it isn't asked again).
function autoSlot() {
  if (!session || session.tutorial || BOT || session.slot || session.noSave) return true;
  const free = S.getSlots().findIndex((x) => !x);
  if (free < 0) return false;
  session.slot = free + 1;
  return true;
}
function persist() {
  if (GCX || !session || session.tutorial) return;     // (Galactic Command keeps the campaign, not this operation)
  const key = runKey(session), run = { ...keptRun(), slot: session.slot || undefined };
  S.save(key, run);
  if (session.slot) S.putSlot(session.slot, key, run);
}
// (0.24) Milestones: missions done this session (a failed one ends it, so it is every mission that carried on) and the
// milestone that makes. The tutorial has the whole armory.
// (GC 0.69) the Vanguards' roles and personalities from the STORE (core/roster.js); the tutorials keep the standard four
// (the war map's teams, CAMPAIGN.md step 4) a landing from the map brings its own team: one group for each member sent, in the
// order of their letters, up to the frame's slots; their loadout's role, and what their gear, implants and rank add up to (fx,
// roster.js's own language); their names. Played alone, the STORE's roster as before.
const teamRoster = (tm) => { const r = tm.members.slice().sort((a, b) => String(a.letter).localeCompare(String(b.letter))).slice(0, LETTERS.length).map((p) => ({ role: p.role || 'rifle', persona: 'none', tag: p.tag || '', ptag: '', fx: p.fx || {}, id: p.id, name: p.name || '', letter: p.letter, rank: p.rank })); r.fromTeam = true; return r; };
const mapTeam = () => (GCX && GCX.team && Array.isArray(GCX.team.members) && GCX.team.members.length ? GCX.team : null);
// (troops only) a landing the war map sends down with no Vanguard team (GCX.troopsOnly): a sergeant of the line leads each group in a
// Vanguard's place, in the Infantry's kit and no more: less to them, a trooper's gun, a stim and a grenade fewer; drawn as the
// Infantry, named as the Infantry's sergeants, and gone with no place on the memorial wall. The fight is played as ever.
const TROOPER = { hp: 0.7, gun: { dmg: 0.85, acc: 0.9 }, stims: -1, gren: -2 };
const troopsOnly = () => !!(GCX && GCX.troopsOnly && !mapTeam());
const trooperRoster = () => { const r = LETTERS.map((L) => ({ role: 'rifle', persona: 'none', tag: '', ptag: '', fx: TROOPER, letter: L, trooper: true })); r.troopers = true; return r; };
const rosterFor = () => (session && session.tutorial ? null : mapTeam() ? teamRoster(mapTeam()) : troopsOnly() ? trooperRoster() : squad());
const namesFor = () => (session && session.tutorial ? session.names : mapTeam() ? { ...session.names, vg: teamRoster(mapTeam()).map((p) => p.name) } : troopsOnly() ? { ...session.names, vg: sergeants(GCX.seed || 1, LETTERS.length) } : session.names);
const upsFor = () => null;     // (piece 4: the STORE has no upgrades for the ground left; Reserve contracts and Better policy went with the lives)
const doneN = (s) => (s && s.missions ? s.missions.filter((r) => S.carriesOn(r.outcome)).length : 0);
// (0.26) the tutorial is one mission: its ranks come with kills
const killsN = () => (mission && mission.stats ? mission.stats.kills.L + mission.stats.kills.M + mission.stats.kills.H : 0);
// (the viewers and their WATCHING meter, GC 0.47, went with publicity: the ground fight's guide, item 1. Nothing takes their place.)
function tierNow() { if (GCX) return GCX.tier; if (!session) return TIER_MAX; return session.tutorial ? 0 : tierFor(doneN(session)); }     // (0.53: the tutorial's armory is the standard one, at the first rank)
let armFocus = false;
function msShow(focus) { goShop(focus); }     // (the tutorial's session is never kept)
// (0.26) the rank, one line, for the armory in a mission: where you are and what the next one needs
function rankLine() {
  if (!session) return '';
  const tut = !!session.tutorial, k = tierNow(), at = tut ? C.ranks.tutKills : C.ranks.at, n = tut ? killsN() : doneN(session);
  return `${t('arm.rankN', { n: k })} ${t('rank.' + k)}` + (k < at.length && !(tut && at[k] - n <= 0) ? ` · ${t(tut ? 'arm.rankNextKills' : 'arm.rankNext', { n: k + 1, name: t('rank.' + (k + 1)), m: at[k], left: at[k] - n })}` : '');
}
// (0.61) the sound of credits going in while "+" is held: a click, no more often than eight a second
let payTickAt = 0;
function payTick() { const n = performance.now(); if (n - payTickAt > 120) { payTickAt = n; audio.click(); } }
function drawShop(note, focus = false) {
  UI.renderShop($('shop-root'), {
    kit: session.kit, wallet: session.wallet, live: false, note, tier: tierNow(), done: GCX ? undefined : doneN(session), fresh: session.fresh, focus,     // (GC 0.98.3) no bar to a rank by missions where the war sets the rank: it read "next rank at N missions"
    coins: session.tutorial || GCX ? 0 : S.getCoins(), coinVal: session.tutorial || GCX ? 0 : S.coinVals()[0] || 0, coinMode,     // (GC 0.98.1) challenge coins are the operation's, not the campaign's
    onCoin: () => { coinMode = !coinMode; audio.click(); drawShop(coinMode ? t('arm.coinPickNote', { v: S.fmtNum(S.coinVals()[0] || 0) }) : undefined); },     // (0.44) SPEND A COIN / CANCEL
    onBuy: (id) => {
      const nm = (r) => String(r.item.name).toUpperCase();
      if (coinMode && !session.tutorial && !GCX && S.getCoins() > 0) {      // (0.50) a challenge coin: its credits paid toward the item
        const r = payToward(session.kit, session.wallet, id, S.coinVals()[0], false, tierNow(), true);
        if (!r.ok) { audio.deny(); drawShop(deny(r.reason)); return; }
        S.spendCoin(); coinMode = false;
        if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
        audio.ready(); persist(); drawShop(t(r.bought ? 'arm.coinBought' : 'arm.coinPaid', { name: nm(r), n: S.fmtNum(r.paid) }));
        return;
      }
      const r = buy(session.kit, session.wallet, id, false, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);      // (bought: no longer new)
      if (r.ok) { audio.ready(); persist(); drawShop(t('arm.bought', { name: r.item.name.toUpperCase() }) + (r.gift ? ' · ' + t(r.equipped ? 'arm.gift' : 'arm.giftOwned', { name: String(r.giftName).toUpperCase() }) : '')); } else { audio.deny(); drawShop(deny(r.reason)); }
    },
    // (0.50) PAY IN: credits put toward it, kept on it. (0.61) a "+": a credit a tap, more and faster while it is held
    onPayStep: (id, n) => { const r = payToward(session.kit, session.wallet, id, n, false, tierNow()); if (r.ok) payTick(); return r; },
    onPayEnd: (id, total, r) => {
      if (!r || (!r.ok && !total)) { audio.deny(); drawShop(deny(r ? r.reason : 'unknown')); return; }
      if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      if (r.bought) audio.ready();
      persist();
      const it = shopItems(session.kit).find((x) => x.id === id), nm = String((r.item || it || {}).name || '').toUpperCase();
      drawShop(r.bought ? t('arm.bought', { name: nm }) : t('arm.paidIn', { n: S.fmtNum(total), name: nm, left: S.fmtNum(it ? it.due : 0) }));
    },
    // (0.50) the troop mix for the next drop
    onMix: (k) => { if (!mixOpen(session.kit, k)) { audio.deny(); return; } session.kit.mix = k; audio.click(); persist(); drawShop(t('arm.mixSet', { name: t('mix.' + k) })); },
    onEquip: (id) => { if (equip(session.kit, id)) { audio.click(); persist(); drawShop(); } else { audio.deny(); drawShop(t('arm.noSlot')); } },
    onUnequip: (slot) => { unequip(session.kit, slot); audio.click(); persist(); drawShop(); },
  });
}

// again: RETRY MISSION, the same mission (map, seed, enemy, hour) flown from the start.
function goBrief(again = false) {
  state = 'brief'; mission = null; paused = false; soft = false; hud.setSoft(false); audio.humStop(); hud.reset(); setPlacing(null);
  UI.hideOverlays(); UI.showScreen('s-brief');
  const prev = session.missions.length ? session.missions[session.missions.length - 1] : null;
  const keep = again && info ? info : null;
  const held = session.held;
  const back = !keep && held && held.n === session.missions.length + 1 ? held.info : null;     // CANCEL (or MAIN MENU) left this one waiting
  session.held = null;
  const nx = !keep && !back && session.next ? session.next : null;     // (0.51) the offer picked after the last mission
  info = keep ? { op: keep.op, faction: keep.faction, biome: keep.biome, seed: keep.seed, tod: keep.tod, obj: keep.obj, bump: keep.bump, side: keep.side || null, place: keep.place || '' } : back ? { ...back } : nx ? { op: nx.op, faction: nx.faction, biome: nx.biome, seed: nx.seed, obj: nx.obj, bump: nx.bump, side: nx.side || null, place: nx.place || '' } : S.rollMission(prev, Math.random, settings.enemy);   // (the enemy picked on the title screen or in Settings)
  if (nx && !GCX && FACTION_OK(settings.enemy)) info.faction = settings.enemy;     // (GC 0.98.3) the Enemy setting kicks in from the next mission, as it says (the offer kept the enemy it was rolled with)
  if (!keep && !back) info.op = S.opOf(session);     // (0.37) one operation a session: every mission flies under its name
  if (!keep && !back && session.missions.length === 0) { // URL overrides for testing: ?seed= ?faction= ?biome= (first mission only)
    if (qs.get('seed')) info.seed = Number(qs.get('seed')) >>> 0;
    if (FACTION_OK(qs.get('faction'))) info.faction = qs.get('faction');
    if (BIOME_OK(qs.get('biome'))) info.biome = qs.get('biome');
  }
  const n = session.missions.length + 1;
  // The groups and objective come from the mission seed, so the briefing can show them before the drop.
  // ?loadout=id,id,... and ?objective=nuke|vip|fortress force a loadout or objective for testing.
  const ovLoad = (qs.get('loadout') || '').split(',').filter((id) => CALLIN_IDS.includes(id)), ovObj = (qs.get('objective') || '').split(',').filter(Boolean);
  if (!ovObj.length && info.obj) ovObj.push(info.obj);     // (0.51) the offer's objective
  info.ovObj = ovObj;
  const pre = new Mission({ seed: info.seed, faction: info.faction, biome: info.biome, sessionMinutes: SMIN ?? S.sessionMinutes(session), events: false, missionN: n, opDone: n - 1, difficulty: levelFor(info), bump: (info && info.bump) | 0,
    loadout: ovLoad.length ? ovLoad : undefined, objectives: ovObj, kit: session.kit, wallet: session.wallet, names: namesFor(), roster: rosterFor(), ups: upsFor(), defenders: !qs.has('skipstart') });
  info.loadout = pre.loadout.slice();
  if (keep) { info.ovObj = keep.ovObj || []; info.loadout = keep.loadout.slice(); }
  else if (!back) info.tod = qs.has('tod') ? ((Number(qs.get('tod')) % 24) + 24) % 24 : pre.tod0;   // ?tod=14 forces the hour (testing)
  UI.setBriefHeader(n, session.score);
  if (briefCtl) briefCtl.cancel();
  const ctl = briefCtl = UI.runBriefing({
    info, mission: n, touch: input.touch, canEnd: session.missions.length > 0, again: !!keep,
    pre: { objectives: pre.objectives.map((o) => o.type), defenders: pre.defenders, teams: pre.teams, ao: Math.round(pre.ao.size), difficulty: pre.difficulty, start: session.difficulty, lives: pre.vg.max, opBonus: pre.opBonus, opDone: pre.opDone },
    onReveal: () => audio.chirp(),
    onContinue: () => { briefCtl = null; audio.click(); deploy(); },
    onEnd: (stop) => endTap('btn-end', () => { stop(); briefCtl = null; endSession(true); }),     // (0.44: a second tap; ending by choice pays a challenge coin)
    // CANCEL: back to the armory. The mission keeps its map, enemy and hour for when you deploy again.
    onCancel: () => { briefCtl = null; audio.click(); holdMission(); persist(); goShop(); },
    onMenu: () => { audio.unlock(); audio.click(); outMenu(true); },
  });
  endLabels();
  // (the ground fight's guide, item 5) the drop from orbit plays over the briefing while the mission is built; when it is over
  // (or skipped) and the map is ready, the team goes down at once: no briefing card to read, no countdown
  if (wantDrop()) {
    dropFilm = dropFilm || new DropFilm($('drop'));
    dropFilm.play({ fleet: fleetNow(), biome: info.biome, seed: info.seed, glow: OWN.col }).then(() => {
      const go = () => { if (briefCtl !== ctl || state !== 'brief') return; const b = $('b-continue'); if (b && !b.disabled) { dropLanding = true; b.click(); } else setTimeout(go, 120); };
      go();
    });
  }
  // Build the terrain while the loading bar runs. The bar always lasts at least C.ui.minLoadSec.
  setTimeout(() => { if (briefCtl !== ctl) return; buildFor(info.biome, info.seed); ctl.terrainReady(); }, 80);
}
// MENU on the armory and the briefing: the same menu as in a mission (settings, controls, the field manual, squad names, the main
// menu), without what only makes sense in one.
function outMenu(on) {
  $('s-pause').classList.toggle('out', !!on); saveBtn();
  $('home-confirm').classList.add('hidden'); wantHome = false;
  UI.overlay('s-pause', !!on);
}
// The mission rolled for this briefing waits on the session: CANCEL, the main menu or a reload bring the same one back.
function holdMission() {
  if (!info || !session) return;
  session.held = { n: session.missions.length + 1, info: { op: info.op, faction: info.faction, biome: info.biome, seed: info.seed, tod: info.tod, obj: info.obj, bump: info.bump, side: info.side || null, place: info.place || '' } };     // (0.51: and the offer's objective and bump)
}
// MAIN MENU (the pause menu, from anywhere). Out of a mission it just goes; the session is kept to resume (a new one that has not
// flown or rolled anything is simply dropped). In a mission it asks twice: the mission is not counted, the session goes back to how
// it was at the drop, and the same mission waits for RESUME (so it cannot be used to skip one).
let wantHome = false;
function goHome() {
  if (session && session.tutorial) {
    if (state === 'play' && mission && !mission.over && !wantHome) { wantHome = true; $('home-confirm').classList.remove('hidden'); audio.click(); return; }
    audio.click(); wantHome = false; if (training) { endTraining(); return; } quitTutorial(); toTitle(); return;
  }
  if (state === 'play' && mission && !mission.over) {
    if (!wantHome) { wantHome = true; $('home-confirm').classList.remove('hidden'); audio.click(); return; }
    // (GC 0.98.2) in a campaign fight, leaving after the drop is retiring the mission, as ABORT MISSION is: it had cost nothing
    if (GCX && startSnap) { wantHome = false; $('home-confirm').classList.add('hidden'); UI.overlay('s-pause', false); paused = false; mission.retire(); finishMission(); return; }
    if (startSnap) { const slot = session.slot; session = S.fixSession(JSON.parse(startSnap)); session.slot = slot; }     // (0.41: it stays in its slot)
    holdMission();
  } else if (state === 'brief') holdMission();
  audio.click(); wantHome = false;
  if (session && resumable(session)) persist();
  session = null; mission = null;
  toTitle();
}
const FACTION_OK = (f) => ['bugs', 'bots', 'lizards'].includes(f);
const BIOME_OK = (b) => ['ice', 'grass', 'desert', 'jungle', 'moon', 'mars', 'city'].includes(b);     // (the six world types; mars is the desert's red variant)

// (item 5) the drop plays where the new look does, never for the tutorials, the bot or a test that asks for none (?nodrop)
const wantDrop = () => !!LOOK3 && !BOT && !qs.has('nodrop') && !(session && session.tutorial) && !document.documentElement.dataset.test;
let dropFilm = null, dropLanding = false;
// the one line over the area as the team lands: where, who against, and the job
function landLine() {
  const el = $('landline'); if (!el || !mission) return;
  const o = mission.objectives[0], where = info.place || mission.biome.name;
  $('landline-a').textContent = t('land.a', { where: String(where).toUpperCase() });
  $('landline-b').textContent = `${mission.faction.name}. ${o ? o.text || '' : ''}`.trim();
  el.classList.remove('hidden'); el.classList.add('on'); clearTimeout(landLine.t);
  landLine.t = setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.classList.add('hidden'), 700); }, 5200);
}
function deploy() {
  if (dropFilm) dropFilm.stopNow();
  audio.unlock();
  holdMission();     // (0.41) the run is kept as it is now, with this mission waiting in it, until the mission is over
  // (0.48.1) every run has an id the community feed posts by, once each for its start and its end (feed.js); an old run without the flag
  // posts nothing more (0.46 gave it a start post, and loading old saves posted again)
  if (!session.opId) session.opId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
  if (session.feed === 1) session.feed = 2;     // (0.50.1: the start is no longer posted; one post an operation, at its end)
  startSnap = JSON.stringify(session);      // what RETRY MISSION puts back: credits, kit, score and time as they were at the drop
  persist();
  if (terrainKey !== `${info.biome}|${info.seed}`) buildFor(info.biome, info.seed);
  shots.length = 0; resetScape();
  mission = new Mission({ seed: info.seed, faction: info.faction, biome: info.biome, sessionMinutes: SMIN ?? S.sessionMinutes(session), events: true, missionN: session.missions.length + 1, opDone: session.missions.length, difficulty: levelFor(info), bump: (info && info.bump) | 0, blight: GCX && GCX.blight != null ? GCX.blight : null,
    loadout: info.loadout, keepOrder: true, objectives: info.ovObj, kit: session.kit, wallet: session.wallet, names: namesFor(), roster: rosterFor(), ups: upsFor(), tod: info.tod,
    countdown: qs.has('skipstart') || BOT ? 0 : C.vanguards.countdown, defenders: !qs.has('skipstart') });
  bot = BOT ? makeBot() : null;
  enterPlay();
}
// Into the mission just made: the camera on the landing zone, the HUD, and (0.18) the tactical screen open for the countdown.
function enterPlay() {
  cam.x = mission.lz.x; cam.y = mission.lz.y; cam.follow = false; cam.ao = mission.ao; nukeCue = null;   // the camera is the player's: it only follows the squad when locked on
  cam.view = window.innerWidth >= window.innerHeight ? C.world.viewWidth : 280;
  firePending = false; acc = 0; endHandled = false; overAt = 0; wantAbort = false;
  drawing = false; stroke = null; armed = false; tac = false; sel = null; box = null;
  document.body.classList.remove('tac-open', 'tac-vg', 'tac-sf', 'placing'); $('s-pause').classList.remove('out');
  hud.reset(); hud.setOp(info.op); hud.setMission(mission); UI.showScreen(null); UI.hideOverlays();
  state = 'play'; paused = false; soft = false; hud.setSoft(false); menuSoft = false; toggleSpeed(1); clearPlan();
  audio.humStart();
  radioLog.clear(); hud.radioShow(radioWanted());     // (0.42.1: first, so the opening lines go in a phone's radio tab too)
  hud.message(t('msg.start', { op: info.op.toUpperCase(), tod: todName(info.tod), clock: todClock(info.tod) }), 2600);
  hud.radio(COMMS.startDrop);
  if (input.touch && window.innerHeight > window.innerWidth) mission.notice(t('ui.rotate'), 'info');     // (0.19.1: in the feed, not over the map)
  // (0.19.1) the panels start shut: the drop countdown and DEPLOY NOW wait above the dock, and TACTICAL (Tab) opens the sheet.
  // ?skipstart (tests) drops straight in.
  if ((!qs.has('skipstart') && !BOT) || mission.ls) {
    if (mission.defenders) { const d = mission.defenders; mission.notice(t('n.defenders', { n: d.n, place: t('place.' + (d.type === 'nuke' ? 'launch' : d.type === 'vip' ? 'pickup' : d.type)) }), 'good'); }
    if (!mission.ls && !dropLanding) hud.notice(t('tac.startNote'), 'info');     // (item 5: after the drop from orbit there is no countdown to place troops in)     // (0.21: a line in the log, not a card over the squad; the tutorial teaches the rest)
  }
  hud.setTcTab('units'); setTac(true);     // (0.20: the command panel is up from the start, on the troops)
  // (item 5) straight out of the drop from orbit: the team goes down now, the camera on them, and one line over the area
  if (dropLanding) { dropLanding = false; if (mission.deployNow().ok) audio.ready(); cam.follow = true; landLine(); setTimeout(() => { if (mission && state === 'play') hud.radio(t('c.bootsDown')); }, 3200); }
}
// (0.28) the command radio: the tutorial's story and what is said in it, to read again (and a phone's feed)
const radioLog = new RadioLog();
radioLog.onAdd = (it) => { hud.radioAdd(radioLog, it); if (UI.isOn('s-radio')) UI.fillRadio(radioLog); };
// (0.42.1) a phone's feed (the notices and radio lines that went over the map) goes in the radio tab instead
hud.feed = (text, tone) => radioLog.add('mission', { tag: '', col: '', text, narr: true, tone });
const radioWanted = () => !BOT && !!mission && (!!mission.ls || applyLayout.last === 'phone');
let radioFrom = null;
function openRadioLog(from) {
  if (!radioLog.items.length && !hud.radioOn) return;
  radioFrom = from;
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'play') { if (state !== 'play' || !mission || mission.over) return; paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false); }
  UI.fillRadio(radioLog); UI.overlay('s-radio', true); hud.radioRead(radioLog);
}
function closeRadioLog() {
  UI.overlay('s-radio', false);
  if (radioFrom === 'pause') UI.overlay('s-pause', true); else if (radioFrom === 'play') { paused = false; audio.unlock(); }
  radioFrom = null;
}

// ---------------- (0.19) the tutorial: the last stand on Mars ----------------
// A mission of its own, outside any session: a throwaway session holds its kit and credits (never saved), and a saved session is
// left as it was. A cinematic opens it (render/cinema.js); then the card (tutorial.js) walks through the controls. Once the base
// falls the Talon host glasses the plain while the camera pulls back, and a second cinematic shows Mars burning (finishLastStand).
let tut = null, glassCam = null, lsEnding = false;
const cinema = new Cinema(audio);
const lsLines = (kind, res) => (kind === 'intro' ? [1, 2, 3, 4, 5].map((k) => t('cine.in.' + k))
  : [t('cine.out.1'), t('cine.out.2', { saved: res ? res.civSaved || 0 : 0 }), t('cine.out.3'), t('cine.out.4')]);
function lsReset() {
  glassCam = null; lsEnding = false; cinema.stop(); armFocus = false;
  document.body.classList.remove('ls-warn', 'ls-glass'); $('glassfx').classList.remove('on', 'white', 'soft');
}
// (0.53) The tutorial is MISSION COMPLETE: the game stops and the player picks: fight on to the end (the stand goes on until the
// last Vanguard falls), or move on (a new operation of your own, or the main menu). There is no extraction.
function lsComplete(saved) {
  S.save('tutDone', true);
  if (!soft) softPause(true);
  hud.ask(t('tut.done', { saved }), [
    { label: t('tut.fightOn'), primary: true, fn: () => { audio.click(); if (soft) softPause(false); } },
    { label: t('tut.toOperation'), fn: () => leaveTutorial(true) },
    { label: t('tut.toMenu'), fn: () => leaveTutorial(false) },
  ], 1e9);
}
function leaveTutorial(play) {
  audio.click(); endHandled = true;
  setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  if (tut) { tut.close(); tut = null; }
  lsReset(); session = null; info = null;
  toTitle();
  if (play) noticeFirst(() => askLock('quick'));     // (GC 0.77: an operation of your own; the story campaign is gone)
}
function startLastStand() {
  lsReset();
  audio.unlock(); audio.click();
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  const L = LAST_STAND;
  session = S.newSession(S.load('callsign', ''), L.level); session.tutorial = true;
  info = { seed: L.seed, faction: L.faction, biome: L.biome, op: t('ls.op'), tod: L.tod, ovObj: [], loadout: null };
  buildFor(info.biome, info.seed);
  startSnap = null;
  shots.length = 0; resetScape();
  mission = new Mission({ seed: L.seed, faction: L.faction, biome: L.biome, sessionMinutes: 0, events: true, missionN: 2, difficulty: L.level, kit: session.kit, wallet: session.wallet,
    names: session.names, tod: L.tod, countdown: C.lastStand.countdown, lastStand: true, defenders: false, boss: false });
  info.loadout = mission.loadout.slice();
  bot = BOT ? makeBot() : null;
  enterPlay();
  if (tut) tut.close();
  tut = new Tutorial({
    get mission() { return mission; }, get touch() { return input.touch; }, get tac() { return tac; }, get tab() { return hud.tcTab; }, get soft() { return soft; }, cam,
    look: (g) => { if (!g || !mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x + (g.cx - o.x) * 0.65; cam.y = o.y + (g.cy - o.y) * 0.65; },     // (the group, and the base at the edge of the view)
    lookAt: (x, y) => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = (o.x + x) / 2; cam.y = (o.y + y) / 2; },     // (0.37: a spot and the base)
    lookBase: () => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x; cam.y = o.y; },
    onStep: () => { audio.chirp(); },     // (0.42.1: no HOLD THARSIS toast; the objective line says it)
    log: (h, b) => radioLog.add('mission', { tag: '', col: '', text: `${h}. ${b}`, narr: true }),     // (0.42.1) a card in the hold, kept in the radio tab
  });
  S.save('tutSeen', true);
  // the story first (the game waits under it), then the lessons
  const tu = tut;
  radioLog.addLines('brief', lsLines('intro'));
  cinema.play('intro', lsLines('intro'), () => { if (tut === tu && mission) { tut.start(); audio.humStart(); } });
}
// (GC 0.56) THE TRAINING GROUND: the tutorial with no story. The same practice base and the same lessons (tutorial.js, TRAIN),
// with no film before it, nobody on the radio and no evacuation after: the last card ends it. Nothing is kept from it.
let training = false;
// (GC 0.60) opened from Galactic Command's PLAY tab (FURY.direct): this game shows no title of its own. It starts on the
// operation saved, or on a new one's setup, and wherever it would go back to its title it goes back to that menu instead.
let furyBegan = false;
const furyOut = () => { audio.humStop(); FURY.onExit(); };
function startTraining() {
  lsReset();
  audio.unlock(); audio.click();
  if (briefCtl) { briefCtl.cancel(); briefCtl = null; }
  const L = LAST_STAND;
  training = true;
  session = S.newSession(S.load('callsign', ''), L.level); session.tutorial = true;
  info = { seed: L.seed, faction: L.faction, biome: L.biome, op: t('trn.op'), tod: L.tod, ovObj: [], loadout: null };
  buildFor(info.biome, info.seed);
  startSnap = null;
  shots.length = 0; resetScape();
  mission = new Mission({ seed: L.seed, faction: L.faction, biome: L.biome, sessionMinutes: 0, events: true, missionN: 2, difficulty: L.level, kit: session.kit, wallet: session.wallet,
    names: session.names, tod: L.tod, countdown: C.lastStand.countdown, lastStand: true, defenders: false, boss: false });
  info.loadout = mission.loadout.slice();
  bot = BOT ? makeBot() : null;
  enterPlay();
  if (tut) tut.close();
  tut = new Tutorial({
    plain: true, steps: TRAIN, finish: () => endTraining(),
    get mission() { return mission; }, get touch() { return input.touch; }, get tac() { return tac; }, get tab() { return hud.tcTab; }, get soft() { return soft; }, cam,
    look: (g) => { if (!g || !mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x + (g.cx - o.x) * 0.65; cam.y = o.y + (g.cy - o.y) * 0.65; },
    lookAt: (x, y) => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = (o.x + x) / 2; cam.y = (o.y + y) / 2; },
    lookBase: () => { if (!mission) return; const o = mission.objectives[0]; cam.follow = false; cam.x = o.x; cam.y = o.y; },
    onStep: () => { audio.chirp(); },
  });
  tut.start(); audio.humStart();
}
// it is over (the last card, the pause menu, or the squad lost): back to where it was opened from
function endTraining() {
  endHandled = true; setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  soft = false; hud.setSoft(false); audio.humStop();
  quitTutorial(); training = false;
  if (FURY && FURY.training) { FURY.onExit(); return; }
  toTitle();
}
function quitTutorial() {
  if (tut) { tut.close(); tut = null; }
  lsReset();
  session = null; mission = null;
}
// The base has fallen: the plain burns, the camera pulls back over the whole map, the HUD steps aside.
function lsGlass(now) {
  setPlacing(null); setDrawing(false); setTac(false); disarm(); deselect();
  if (soft) softPause(false);
  glassCam = { t0: now, view0: cam.view, x0: cam.x, y0: cam.y };
  document.body.classList.add('ls-glass', 'ls-warn');
}
function finishLastStand() {
  if (training) return endTraining();     // (the training ground has no ending of its own)
  endHandled = true; setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  soft = false; hud.setSoft(false);
  const res = lastRes = mission.result();
  if (tut) { tut.close(); tut = null; }
  S.save('tutDone', true);
  UI.fillGlass(res, aarStand(res, session && session.callsign));
  UI.radioBtn('btn-radio-g', radioLog.items.length > 0);
  state = 'glass'; audio.humStop(); lsEnding = true;      // (the map keeps drawing under the white-out)
  const end = () => { lsReset(); hud.reset(); UI.showScreen('s-glass'); };
  if (res.outcome !== 'glassed') { end(); return; }        // (left early: straight to the end screen)
  // a white-out, then Mars burning from space, then the end screen
  const fx = $('glassfx'); fx.classList.toggle('soft', !!settings.reduceFlash); fx.classList.add('white');
  audio.cineHit();
  radioLog.addLines('debrief', lsLines('outro', res));
  setTimeout(() => { if (state === 'glass') cinema.play('outro', lsLines('outro', res), () => { if (state === 'glass') end(); }); }, 1400);
}

// (0.62) the career, kept across every game: what this fight met (its enemies, world and objectives) and what it cost.
// A tutorial counts for what was met, not for the totals; the bot's test runs do not count at all.
function noteCareer(res) {
  if (BOT || !info) return;
  const st = res.stats || {}, cr = res.credits || {}, f = info.faction, won = S.carriesOn(res.outcome), tut = !!(session && session.tutorial);
  const met = [['world', typeOf(info.biome)], ...Object.entries(st.met || {}).map(([k, n]) => ['foe', f + '.' + k, n]), ...(res.objectives || []).map((o) => ['obj', o.type])];
  if (st.bosses) met.push(['foe', f + '.boss', st.bossKills || 0]);
  if (!Object.keys(st.met || {}).length) met.push(['foe', f + '.L', 0]);      // (met, even with nothing killed)
  note(tut ? {} : { missions: 1, won: won ? 1 : 0, kills: res.kills || 0, objectives: (res.objectives || []).filter((o) => o.done).length, starsLost: st.lostH || 0, troopsLost: st.lostS || 0,
    downsH: st.downsH || 0, upsH: st.upsH || 0, skill: cr.skill || 0, groundCr: cr.total || 0, groundSec: Math.round(res.t || 0) }, met);
  // (piece 4) the memorial wall: who is gone for good, by name, where and how
  if (!tut) remember((res.team || []).filter((q) => q.state === 'gone' && !q.trooper).map((q) => ({ name: q.name || q.code, where: info.place || t('biome.' + info.biome), foe: f, cause: q.cause })));
}

function finishMission() {
  endHandled = true; setPlacing(null); setDrawing(false); setTac(false); disarm(); setHideUi(false); deselect();
  soft = false; hud.setSoft(false);
  const res = lastRes = mission.result();
  endMood = S.carriesOn(res.outcome) ? 'win' : 'lose';     // (0.30) the debrief's music: VICTORY or FALLEN
  const t0 = tierNow();
  S.recordMission(session, info, res);
  noteCareer(res);
  // (0.24) a milestone reached: the level bonus, and what it opens in the armory (marked NEW there until bought)
  const t1 = tierNow();
  let ms = null;
  if (t1 > t0 && S.carriesOn(res.outcome)) {
    let bonus = 0; const fresh = [];
    for (let k = t0 + 1; k <= t1; k++) { bonus += C.ranks.bonus[k - 1] || 0; fresh.push(...tierItems(session.kit, k)); }
    session.wallet.bal += bonus; session.score += bonus; session.fresh = fresh;     // (0.51: credits earned, so score)
    const names = fresh.map((id) => shopItems(session.kit).find((it) => it.id === id)).filter(Boolean).map((it) => ({ n: it.orb ? UI.shortName(it.orb) : it.name, k: t('kit.tag.' + it.section) }));
    ms = { k: t1, of: TIER_MAX, done: doneN(session), bonus, names, next: C.ranks.at[t1] || 0, level: S.levelNow(session) };     // (0.31: and the next mission's level)
  }
  // Extracted, or the primary objective done: the session goes on. A failed mission ends it, unless the player retries it.
  // (0.46) A failed mission ends the operation: its slot is cleared too, so an ended operation can't be loaded again. RETRY
  // MISSION saves it back (the run keeps its slot number), so a retried mission is still kept.
  // (0.51) what comes next: a commendation to pick (while there is room for one) and the next mission's offers, kept with the run
  // so a reload asks the same; the bot takes the first of each
  if (S.carriesOn(res.outcome) && !session.tutorial && !GCX && session.fleet) session.fleet = growFleet(session.fleet);     // (item 3) a ship more for each mission won
  if (S.carriesOn(res.outcome) && !session.tutorial && !GCX) {     // (GC 0.98.1) a campaign fight is one mission: no commendation or offers to roll
    session.pend = { perks: perkRoom(session.kit) ? rollPerks() : [], offers: S.rollOffers(session, Math.random, settings.enemy) };
    if (BOT) { if (session.pend.perks.length) addPerk(session.kit, session.pend.perks[0]); session.next = session.pend.offers[0]; session.pend = null; }
  }
  if (S.carriesOn(res.outcome)) persist(); else if (!GCX) { S.drop(runKey(session)); if (session.slot) S.clearSlot(session.slot); }     // (GC 0.98.2) a campaign fight lost deleted the operation played alone

  retryArm = false;
  UI.fillDebrief(info, res, session, aarMission(session, info, res), startCredits());
  endArmed = null; endLabels();
  state = 'debrief'; audio.humStop(); hud.reset();
  const show = () => {
    if (state !== 'debrief') return;
    UI.showScreen('s-debrief');
    if (ms) UI.milestone(ms, { onShow: () => { audio.click(); UI.milestone(null); msShow(true); }, onLater: () => { audio.click(); UI.milestone(null); } });
  };
  show();
  UI.radioBtn('btn-radio-d', false);
}
// (0.51) the level a mission flies at: the operation's climb, and the offer's bump on top for that mission only
function levelFor(i) { return Math.min(TOP, S.levelNow(session) + ((i && i.bump) | 0)); }
function startCredits() { try { return JSON.parse(startSnap).wallet.bal; } catch { return null; } }
// RETRY MISSION: the session goes back to how it was at the drop (credits, kit, score, time) and the same mission loads again.
// The result just flown is dropped.
function retryMission() {
  if (GCX || !startSnap || !info) return;     // (no second try at a battle of the war)
  if (!retryArm) { retryArm = true; audio.click(); UI.armRetry(true); return; }
  audio.click(); retryArm = false;
  { const slot = session.slot; session = S.fixSession(JSON.parse(startSnap)); session.slot = slot; }     // (0.41: it stays in its slot)
  lastRes = null;
  persist();
  goBrief(true);
}

// (0.44) END OPERATION: in the armory, the briefing (from the second mission) and the debrief after a mission that carried on. It
// takes a second tap, and ending by choice pays a challenge coin (session.js earnCoin) for a later operation's armory.
function coinNow() { const last = session && session.missions[session.missions.length - 1]; return !session || session.tutorial || !last || !S.carriesOn(last.outcome) ? null : S.coinPreview(session); }
function endLabels() {
  if (!session) return;
  const cn = coinNow(), sub = cn ? t('end.' + cn, { n: S.COIN_MAX, v: S.fmtNum(S.coinWorth(session)) }) : '';
  for (const id of ['shop-end', 'btn-end', 'btn-end-d']) UI.endBtn($(id), endArmed === id, sub);
  $('shop-end').classList.toggle('hidden', !session.missions.length || !!session.tutorial);
}
function endTap(id, go) {
  if (endArmed !== id) {
    endArmed = id; audio.click(); endLabels(); clearTimeout(endT);
    endT = setTimeout(() => { if (endArmed === id) { endArmed = null; endLabels(); } }, 5000);
    return;
  }
  clearTimeout(endT); endArmed = null; audio.click(); go();
}
function endSession(byChoice = false) {
  if (GCX) return gcDone();
  state = 'final'; audio.humStop(); endArmed = null; coinMode = false;
  const coin = byChoice && coinNow() ? S.earnCoin(session) : null;      // (0.44) a challenge coin for ending it by choice
  const fin = S.finalise(session);
  const block = aarSession(session, fin);      // (0.27: the after action report, ready for Discord)
  if (session.feed !== 3 && !BOT) { session.feed = 3; feedEnd(session, fin, settings); }     // (0.43) the community feed: the score, and how far it got
  lastFin = { fin, block };
  UI.fillFinal(session, fin, block, coin);
  // (0.50.1) said on the final screen: this operation's result went to the community Discord (Settings > community feed)
  const shared = !session.tutorial && session.missions.length > 0 && feedOn(settings) && !BOT;
  $('f-feed').classList.toggle('hidden', !shared); if (shared) $('f-feed').textContent = t('fin.posted');
  S.drop(runKey(session));
  if (session.slot) { S.clearSlot(session.slot); drawLoadBtn(); }     // (0.46) an ended operation leaves its slot empty
  UI.showScreen('s-final');
}

function togglePause(force) {
  if (UI.isOn('s-saves')) { closeSaves(); return; }
  if (UI.isOn('s-controls')) { closePanel('s-controls'); return; }
  if (UI.isOn('s-manual')) { closePanel('s-manual'); return; }
  if (UI.isOn('s-map')) { closeMap(); return; }
  if (UI.isOn('s-info')) { closeInfo(); return; }
  if (UI.isOn('s-armory')) { closeArmory(); return; }
  if (UI.isOn('s-feedback')) { closeFeedback(); return; }
  if (UI.isOn('s-credits')) { closeCredits(); return; }
  if (UI.isOn('s-radio')) { closeRadioLog(); return; }
  if (UI.isOn('s-names')) { closeNames(false); return; }
  if (UI.isOn('s-settings')) { if (settingsReturn) closeSettings(); return; }     // (GC 0.99.13, the one menu: Esc goes back from SETTINGS to the list)
  if (state === 'brief' || state === 'shop' || state === 'next') { outMenu(force !== undefined ? force : !UI.isOn('s-pause')); return; }
  if (state !== 'play' || !mission || mission.over) return;
  if (soft) { soft = false; hud.setSoft(false); paused = false; force = true; }   // a soft pause opens into the full menu
  paused = force !== undefined ? force : !paused;
  firePending = false; setPlacing(null); setDrawing(false); disarm(); setTac(false); if (mission) mission.setFiring(false);
  $('s-pause').classList.remove('out'); saveBtn();
  UI.overlay('s-pause', paused);
  $('abort-confirm').classList.add('hidden'); wantAbort = false; $('home-confirm').classList.add('hidden'); wantHome = false;
  if (paused) audio.humStop(); else { audio.unlock(); audio.humStart(); }
}

// The soft pause (the pause button, or P): the game stops, nothing opens. Pan, zoom, look at the map and the squads, then go on.
function softPause(force) {
  if (UI.isOn('s-pause') && !soft) { togglePause(false); return; }   // P with the menu open resumes, as it did before
  if (UI.anyOverlay()) { togglePause(); return; }                      // with a panel open, it closes the panel first
  if (state !== 'play' || !mission || mission.over) return;
  const on = force !== undefined ? !!force : !soft;
  if (on === soft) return;
  if (!on) menuSoft = false;
  soft = on; paused = on;
  // (0.22: in the pause, orders, builds and calls are planned: they go out on RESUME) (0.53.4: a build picked stays picked across
  // the pause and RESUME, so it can be put down either way)
  firePending = false; if (!(placing && placing.startsWith('build:'))) setPlacing(null); setDrawing(false); mission.setFiring(false); camPan = null;
  hud.setSoft(on);
  if (on) { audio.humStop(); audio.click(); } else { audio.unlock(); audio.humStart(); audio.click(); }
}

function openSettings(from) {
  settingsReturn = from;
  UI.buildSettings(settings, onSettingChange);
  $('btn-hideui-m').classList.toggle('hidden', state !== 'play');
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'notice') UI.overlay('s-notice', false);
  UI.overlay('s-settings', true);
}
function closeSettings() {
  UI.overlay('s-settings', false);
  if (settingsReturn === 'pause') UI.overlay('s-pause', true);
  if (settingsReturn === 'notice') UI.overlay('s-notice', true);
  if (settingsReturn === 'soft') afterPanel();
  settingsReturn = null;
}

// ---------------- squad names ----------------
function openNames(from) {
  namesReturn = from;
  UI.buildNames(session ? session.names : S.getNames());
  if (from === 'pause') UI.overlay('s-pause', false);
  if (from === 'settings') UI.overlay('s-settings', false);
  if (from === 'lock') UI.overlay('s-lock', false);
  UI.overlay('s-names', true);
}
function closeNames(saveIt) {
  if (saveIt) {
    const n = UI.readNames(S.cleanName);
    S.saveNames(n);
    if (session) { session.names = n; if (state !== 'title') persist(); }
    if (mission) mission.setNames(n);
    if (mission) hud.notice(t('names.updated'), 'info');
  }
  UI.overlay('s-names', false);
  if (namesReturn === 'pause') UI.overlay('s-pause', true);
  if (namesReturn === 'settings') UI.overlay('s-settings', true);
  if (namesReturn === 'lock') UI.overlay('s-lock', true);
  namesReturn = null;
}

// ---------------- the armory during a mission ----------------
function drawArmory(note) {
  armNote = note; armBal = mission ? mission.wallet.bal : 0;
  UI.renderLiveArmory($('tc-arm'), {
    kit: session.kit, wallet: mission ? mission.wallet : session.wallet, note, tier: tierNow(), any: false, fresh: session.fresh, focus: armFocus,
    rank: rankLine(),
    onBuy: (id) => {
      armFocus = false;
      const r = mission.spend(id, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      const out = r.swapped ? shopItems(session.kit).find((it) => it.orb === r.swapped || it.id === 'own:' + r.swapped) : null;
      const msg = r.slot >= 0 && r.slot !== undefined ? t(out ? 'arm.swapped' : 'arm.slotted', { name: r.item.name.toUpperCase(), n: r.slot + 2, old: out ? out.name.toUpperCase() : '' }) : t('arm.bought', { name: r.item.name.toUpperCase() });
      if (r.ok) { audio.ready(); persist(); hud.toast(msg, 2200); drawArmory(); } else { audio.deny(); drawArmory(deny(r.reason)); }
    },
    // (0.47) the tutorial: put a call-in back in the bar (one a new purchase took the slot of)
    onEquip: session.tutorial ? (sid) => {
      const r = mission.equipLive(sid);
      if (!r.ok) { audio.deny(); drawArmory(); return; }
      const nm = (k) => (shopItems(session.kit).find((it) => it.orb === k) || {}).name || k;
      audio.ready(); hud.toast(t(r.swapped ? 'arm.eqSwap' : 'arm.eqIn', { name: String(nm(sid)).toUpperCase(), n: r.slot + 2, old: r.swapped ? String(nm(r.swapped)).toUpperCase() : '' }), 2200); drawArmory();
    } : null,
    onPoor: () => { audio.deny(); hud.toast(deny('funds'), 1400); },
    onTip: (b, it, ms) => hud.tip(b, () => `<b>${it.orb ? it.orb.toUpperCase() : it.name.toUpperCase()}</b> ${it.blurb}`, null, ms),
    onTipLeave: () => hud.tipLeave(),
  });
}
// (0.61) ARMORY in a mission (the command panel's tab, Y, the pause menu's) opens the armory as a window, like the one before
// each mission, and the mission waits while it is open. What can be bought in the field is bought (or paid toward with "+")
// and works at once; the rest says BETWEEN MISSIONS. The tutorial has no between-missions: everything open can be bought.
let armFrom = null;
function drawArm(note) {
  const tutM = !!session.tutorial;
  $('arm-eyebrow').textContent = t('arm.liveEye');
  UI.renderShop($('arm-root'), {
    kit: session.kit, wallet: mission.wallet, live: true, any: tutM, liveEquip: tutM, note, tier: tierNow(), fresh: session.fresh, focus: armFocus,
    onBuy: (id) => {
      armFocus = false;
      const r = mission.spend(id, tierNow());
      if (r.ok && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      const out = r.swapped ? shopItems(session.kit).find((it) => it.orb === r.swapped || it.id === 'own:' + r.swapped) : null;
      const msg = r.ok && r.slot >= 0 && r.slot !== undefined ? t(out ? 'arm.swapped' : 'arm.slotted', { name: r.item.name.toUpperCase(), n: r.slot + 2, old: out ? out.name.toUpperCase() : '' }) : r.ok ? t('arm.bought', { name: r.item.name.toUpperCase() }) : '';
      if (r.ok) { audio.ready(); persist(); drawArm(msg); } else { audio.deny(); drawArm(deny(r.reason)); }
    },
    onPayStep: (id, n) => { const r = mission.payIn(id, n, tierNow()); if (r.ok) payTick(); return r; },
    onPayEnd: (id, total, r) => {
      armFocus = false;
      if (!r || (!r.ok && !total)) { audio.deny(); drawArm(deny(r ? r.reason : 'unknown')); return; }
      if (r.bought && session.fresh) session.fresh = session.fresh.filter((f) => f !== id);
      if (r.bought) audio.ready();
      persist();
      const it = shopItems(session.kit).find((x) => x.id === id), nm = String((r.item || it || {}).name || '').toUpperCase();
      drawArm(r.bought ? t('arm.bought', { name: nm }) : t('arm.paidIn', { n: S.fmtNum(total), name: nm, left: S.fmtNum(it ? it.due : 0) }));
    },
    // (0.47) the tutorial: put a call-in back in the bar (one a new purchase took the slot of)
    onEquip: tutM ? (sid) => {
      const r = mission.equipLive(sid);
      if (!r.ok) { audio.deny(); drawArm(); return; }
      const nm = (k) => (shopItems(session.kit).find((it) => it.orb === k) || {}).name || k;
      audio.ready(); drawArm(t(r.swapped ? 'arm.eqSwap' : 'arm.eqIn', { name: String(nm(sid)).toUpperCase(), n: r.slot + 2, old: r.swapped ? String(nm(r.swapped)).toUpperCase() : '' }));
    } : null,
    onUnequip: () => {},
  });
}
function openArmory(from) {
  if (state !== 'play' || !mission || mission.over) return;
  if (!session.tutorial) { hud.toast && hud.toast(t('fleet.noArmory')); return; }     // (item 3) no armory: the fleet overhead is the arsenal
  if (UI.isOn('s-armory')) { closeArmory(); return; }
  if (UI.anyOverlay() && !UI.isOn('s-pause')) return;
  armFrom = from === 'pause' || UI.isOn('s-pause') ? 'pause' : soft ? 'soft' : paused ? 'pause' : 'play';
  paused = true; firePending = false; setPlacing(null); setDrawing(false); disarm(); mission.setFiring(false);
  UI.overlay('s-pause', false);
  drawArm(); armFocus = false;
  UI.overlay('s-armory', true);
  audio.click();
}
function closeArmory() {
  if (!UI.isOn('s-armory')) return;
  UI.overlay('s-armory', false);
  if (mission && tac) hud.fillTactical(mission, sel);      // (what was bought shows in the panel)
  if (armFrom === 'pause') UI.overlay('s-pause', true); else if (armFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  armFrom = null;
}

// ---------------- mission info and the project page ----------------
// MISSION INFO: what this mission is and how to finish it, step by step, with the current step lit. The game waits while it is open.
let infoFrom = null, creditsFrom = null;
function openInfo(from) {
  if (state !== 'play' || !mission || UI.isOn('s-info')) return;
  infoFrom = from || (soft ? 'soft' : paused ? 'pause' : 'play');
  paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false);
  UI.fillMissionInfo(mission, info);
  $('btn-armory-m').classList.toggle('hidden', !(session && session.tutorial)); $('btn-radio-m').classList.toggle('hidden', !(radioLog.items.length || hud.radioOn));
  UI.overlay('s-pause', false); UI.overlay('s-info', true);
}
function closeInfo() {
  UI.overlay('s-info', false);
  if (infoFrom === 'pause') UI.overlay('s-pause', true); else if (infoFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  infoFrom = null;
}
// ---------------- the tactical map ----------------
let mapFrom = null;
function openMap() {
  if (state !== 'play' || !mission || UI.isOn('s-map')) return;
  mapFrom = soft ? 'soft' : paused ? 'pause' : 'play';
  paused = true; firePending = false; setPlacing(null); setDrawing(false); mission.setFiring(false);
  UI.overlay('s-pause', false); UI.overlay('s-map', true);
  { const k = document.querySelectorAll('.map-key .k-sh'); if (k.length > 1) { k[0].innerHTML = shapeSvg('fed'); k[1].innerHTML = shapeSvg(FOE_SIDE[mission.faction.id]); } $('s-map').style.setProperty('--foe', mission.faction.color); }     // (piece 2) the key in the sides' shapes and colours
  renderer.drawBigMap($('bigmap'), mission, cam);
  audio.click();
}
function closeMap() {
  UI.overlay('s-map', false);
  if (mapFrom === 'pause') UI.overlay('s-pause', true); else if (mapFrom === 'soft') afterPanel(); else { paused = false; audio.unlock(); }
  mapFrom = null;
}
{
  const bm = $('bigmap');
  bm.addEventListener('pointerdown', (e) => {
    if (!mission) return;
    const r = bm.getBoundingClientRect();
    const a = mission.ao;
    cam.x = Math.max(a.x0, Math.min(a.x1, a.x0 + ((e.clientX - r.left) / r.width) * a.size));
    cam.y = Math.max(a.y0, Math.min(a.y1, a.y0 + ((e.clientY - r.top) / r.height) * a.size));
    cam.follow = false;
    closeMap();
  });
  $('map-follow').onclick = () => { cam.follow = true; closeMap(); };
  $('map-close').onclick = () => closeMap();
}

// ---------------- (0.41) SAVE GAME and LOAD GAME: three slots on this browser ----------------
// SAVE GAME (the menu, in an operation): the run as it stands between missions, or during one as it was at the drop. Saved to a
// slot, the run keeps saving itself there after every mission. LOAD GAME (the title): a slot's run carries on from the armory.
let svMode = 'load', svArm = null, svNote = '';
const saveBtn = () => $('btn-save-m').classList.toggle('hidden', !session || !!session.tutorial);
function slotInfo(s, n) {
  if (!s) return null;
  const r = s.run;
  return { n, at: s.at, op: S.opOf(r), cs: r.callsign || '',
    done: doneN(r), next: r.missions.length + 1, level: S.levelNow(r), rank: tierFor(doneN(r)), cr: (r.wallet && r.wallet.bal) || 0, cur: !!(session && session.slot === n) };
}
function drawSaves() {
  const slots = S.getSlots(), mid = svMode === 'save' && state === 'play' && mission && !mission.over;
  const live = (k) => S.load(k, null);
  UI.fillSaves(svMode, slots.map((s, i) => slotInfo(s, i + 1)), {
    arm: svArm, note: svNote, mid,
    replaces: (n) => { const s = slots[n - 1], cur = s && live(s.key); return !!(cur && resumable(cur) && cur.slot !== n) ? 'quick' : null; },
    onSave: (n) => {
      if (slots[n - 1] && svArm !== `save${n}`) { svArm = `save${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null;
      if (svMode === 'auto') { session.slot = n; UI.overlay('s-saves', false); audio.click(); persist(); goBrief(); return; }     // (0.46) on to the drop
      const ok = S.putSlot(n, runKey(session), keptRun());
      if (ok) { session.slot = n; persist(); audio.ready(); svNote = t('sv.saved', { n }); } else { audio.deny(); svNote = t('sv.fail'); }
      drawSaves();
    },
    onLoad: (n) => {
      const s = slots[n - 1]; if (!s) return;
      const rep = live(s.key);
      if (rep && resumable(rep) && rep.slot !== n && svArm !== `load${n}`) { svArm = `load${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null;
      S.save(s.key, s.run);
      UI.overlay('s-saves', false);
      beginSession(true, s.key);
    },
    onCode: async (n) => {
      const s = slots[n - 1]; if (!s) return;
      audio.click(); svCodeArm = false; codeArmBtn();
      $('sv-code-ta').value = await S.runToCode(s.key, s.run);
      await copyCode(t('sv.slotCoded', { n }));
    },
    onSkip: () => { session.noSave = true; UI.overlay('s-saves', false); audio.click(); persist(); goBrief(); },     // (0.46) deploy without saving
    onDelete: (n) => {
      if (svArm !== `del${n}`) { svArm = `del${n}`; svNote = ''; audio.click(); drawSaves(); return; }
      svArm = null; S.clearSlot(n);
      if (session && session.slot === n) { session.slot = null; persist(); }
      audio.click(); svNote = t('sv.deleted', { n }); drawSaves(); drawLoadBtn();
    },
  });
}
// (0.53.12) SAVE CODE, under the slots: in SAVE GAME, this operation as a code to copy; in LOAD GAME, a box to paste one into
// (or a slot's, from its CODE button). A code loads as LOAD does: the run carries on from the armory, and takes a free slot.
let svCodeArm = false;
const codeArmBtn = () => { $('sv-code-load').textContent = t(svCodeArm ? 'sv.loadArm' : 'sv.loadCode'); $('sv-code-load').classList.toggle('danger', svCodeArm); };
async function copyCode(pre = '') {
  const ta = $('sv-code-ta'), msg = $('sv-code-msg'), ro = ta.readOnly;
  let ok = false;
  try { await navigator.clipboard.writeText(ta.value); ok = true; }
  catch { ta.readOnly = false; ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } ta.readOnly = ro; }
  if (!ok) { ta.focus(); ta.select(); }
  msg.textContent = [pre, t(ok ? 'sv.codeCopied' : 'sv.codeHand')].filter(Boolean).join(' ');
}
async function fillCode() {
  const save = svMode === 'save', ta = $('sv-code-ta');
  $('sv-code').classList.toggle('hidden', !!(svMode === 'auto' || (save && (!session || session.tutorial))));
  $('sv-code-load').classList.toggle('hidden', save);
  $('sv-code-copy').classList.toggle('hidden', !save);
  ta.readOnly = save; ta.value = ''; $('sv-code-msg').textContent = ''; svCodeArm = false; codeArmBtn();
  const mid = save && state === 'play' && mission && !mission.over;
  $('sv-code-p').textContent = save ? t('sv.codeSave') + (mid ? ' ' + t('sv.codeMid') : '') : t('sv.codeLoad');
  ta.placeholder = save ? '' : 'OFS1-…';
  if (save && session && !session.tutorial) ta.value = await S.runToCode(runKey(session), keptRun());
}
$('sv-code-copy').onclick = () => { audio.click(); copyCode(); };
$('sv-code-ta').oninput = () => { if (svCodeArm) { svCodeArm = false; codeArmBtn(); } $('sv-code-msg').textContent = ''; };
$('sv-code-load').onclick = async () => {
  const r = await S.codeToRun($('sv-code-ta').value), msg = $('sv-code-msg');
  if (r.err) { audio.deny(); svCodeArm = false; codeArmBtn(); msg.textContent = t('sv.code.' + r.err); return; }
  const rep = S.load(r.key, null);
  if (rep && resumable(rep) && !svCodeArm) { svCodeArm = true; codeArmBtn(); audio.click(); msg.textContent = t('sv.replaceQuick'); return; }
  svCodeArm = false; codeArmBtn();
  S.save(r.key, r.run);
  UI.overlay('s-saves', false);
  beginSession(true, r.key);
};
function openSaves(mode) {
  audio.unlock(); audio.click();
  svMode = mode; svArm = null; svNote = '';
  if (mode === 'save') UI.overlay('s-pause', false);
  drawSaves(); fillCode();
  $('sv-skip').classList.toggle('hidden', mode !== 'auto');
  UI.overlay('s-saves', true);
}
function closeSaves() {
  UI.overlay('s-saves', false); audio.click();
  if (svMode === 'save') UI.overlay('s-pause', true); else drawLoadBtn();
}
// the title's LOAD GAME: how many of the slots hold an operation
function drawLoadBtn() { const n = S.getSlots().filter(Boolean).length; $('tt-load-sub').textContent = n ? t('title.loadSub', { n, of: S.SLOTS }) : t('title.loadNone'); }
$('btn-save-m').onclick = () => openSaves('save');
$('btn-load-t').onclick = () => openSaves('load');
$('sv-back').onclick = closeSaves; $('sv-x').onclick = closeSaves;

function openCredits(from) {
  creditsFrom = from;
  if (from === 'pause') UI.overlay('s-pause', false);
  UI.overlay('s-credits', true);
}
function closeCredits() {
  UI.overlay('s-credits', false);
  if (creditsFrom === 'pause') UI.overlay('s-pause', true);
  creditsFrom = null;
}
hud.onInfo = () => openInfo();
for (const a of document.querySelectorAll('a.fb')) a.href = C.share.feedbackUrl;
// (0.62.8) FEEDBACK opens a form in the game: what is typed goes to the community Discord through the feed (feed.js feedFeedback),
// with the debug report if the box is ticked. The links keep the Discord's address, for a middle click and for copies of the
// game that cannot send; the form has OPEN THE DISCORD too.
let fbUnder = null;
function fbDevice() {
  const ua = navigator.userAgent, touch = document.body.classList.contains('touch');
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return `${touch ? (Math.min(innerWidth, innerHeight) < 600 ? 'phone' : 'tablet') : 'computer'} (${[os, br].filter(Boolean).join(' ')}, ${innerWidth}x${innerHeight})`;
}
function fbCount() { $('fb-count').textContent = t('fb.count', { n: $('fb-text').value.length, max: FB_MAX }); }
function openFeedback() {
  fbUnder = ['s-pause', 's-credits'].find((id) => UI.isOn(id)) || null;
  if (fbUnder) UI.overlay(fbUnder, false);
  const can = feedbackCan() === 'ok';
  $('fb-msg').className = 'fine fb-msg'; $('fb-msg').textContent = can ? '' : t('fb.offline');
  $('fb-send').disabled = !can; $('fb-discord').href = C.share.feedbackUrl;
  fbCount(); UI.overlay('s-feedback', true);
  if (!document.body.classList.contains('touch')) setTimeout(() => $('fb-text').focus(), 30);
}
function closeFeedback() { UI.overlay('s-feedback', false); if (fbUnder) UI.overlay(fbUnder, true); fbUnder = null; }
for (const a of document.querySelectorAll('a.fb')) a.addEventListener('click', (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openFeedback(); });
// (0.62.9) Folds: on a phone the long reading on the way into a mission (how an operation works, the situation, the squad's
// call-ins) is shut behind its heading, so the screen fits without scrolling; a tap on the heading opens it.
for (const h of document.querySelectorAll('[data-fold]')) {
  const flip = () => { const box = $(h.dataset.fold); if (box) { box.classList.toggle('open'); h.setAttribute('aria-expanded', box.classList.contains('open')); audio.click(); } };
  h.addEventListener('click', flip); h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
}
$('fb-text').addEventListener('input', fbCount);
for (const k of ['keydown', 'keyup', 'keypress']) $('fb-text').addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Escape') closeFeedback(); });     // typing is not the game's keys; Escape shuts the form
$('fb-x').onclick = closeFeedback; $('fb-cancel').onclick = closeFeedback;
$('fb-send').onclick = () => {
  const m = mission, where = state === 'play' && m ? `mission ${m.missionN}, ${m.faction.id}, level ${m.difficulty}` : state;
  const r = feedFeedback($('fb-text').value, { callsign: (session && session.callsign) || S.load('callsign', ''), version: C.share.version, device: fbDevice(), where,
    report: $('fb-report').checked ? debugReport() : '' });
  const el = $('fb-msg'); el.className = 'fine fb-msg' + (r === 'sent' ? ' ok' : ''); el.textContent = t('fb.' + r);
  if (r === 'sent') { $('fb-text').value = ''; fbCount(); audio.click(); setTimeout(() => { if (UI.isOn('s-feedback')) closeFeedback(); }, 1400); }
};
for (const a of document.querySelectorAll('a.sp')) { a.href = C.share.sponsorUrl; a.classList.toggle('hidden', !C.share.sponsorUrl); }     // (0.37) GitHub Sponsors
$('lnk-proj').href = C.share.projectUrl;
$('credits-ver').textContent = t('credits.ver', { v: C.share.version });
$('btn-info').onclick = () => openInfo();
$('btn-info-m').onclick = () => openInfo('pause');
$('info-close').onclick = closeInfo;
$('arm-close').onclick = closeArmory;
$('btn-credits-t').onclick = () => { audio.unlock(); openCredits('title'); };
$('btn-credits-m').onclick = () => openCredits('pause');
// (GC 0.99.13, the one menu) ARMORY and RADIO LOG are MISSION INFO's: from there, and back to where it was opened from
function fromInfo(open) { const f = infoFrom || 'play'; UI.overlay('s-info', false); infoFrom = null; if (f === 'pause') UI.overlay('s-pause', true); else if (f === 'play') paused = false; open(f); }
$('btn-radio-m').onclick = () => fromInfo(openRadioLog);
$('btn-radio-d').onclick = () => openRadioLog('end');
$('btn-radio-g').onclick = () => openRadioLog('end');
$('radio-close').onclick = closeRadioLog;
hud.onRadioFull = () => openRadioLog('play');
$('credits-close').onclick = closeCredits;
// Every panel's close (X) button does what that panel's own back button does.
const CLOSE = {
  's-pause': () => togglePause(false), 's-names': () => closeNames(false), 's-settings': () => closeSettings(),
  's-notice': () => $('btn-notice').click(), 's-lock': () => closeLock(),
  's-controls': () => closePanel('s-controls'), 's-manual': () => closePanel('s-manual'), 's-info': () => closeInfo(), 's-armory': () => closeArmory(), 's-credits': () => closeCredits(), 's-map': () => closeMap(), 's-radio': () => closeRadioLog(),
};
for (const b of document.querySelectorAll('.x-close[data-close]')) { const f = CLOSE[b.dataset.close]; if (f) b.addEventListener('click', f); }

// ---------------- buttons ----------------
// (0.37) the flashing-lights notice comes once, before the first thing played; then what was asked for
let afterNotice = null;
function noticeFirst(go) { if (!S.load('notice', false)) { afterNotice = go; UI.overlay('s-notice', true); return; } go(); }
$('btn-play').onclick = () => { audio.unlock(); audio.click(); noticeFirst(() => askLock('quick')); };
$('btn-notice').onclick = () => { S.save('notice', true); UI.overlay('s-notice', false); const go = afterNotice; afterNotice = null; if (go) go(); else askLock('quick'); };
function closeLock() { UI.overlay('s-lock', false); audio.click(); if (FURY && FURY.direct) furyOut(); }
$('btn-lock').onclick = () => { UI.overlay('s-lock', false); if (lockMode === 'tut') { typedCallsign(); startLastStand(); } else beginSession(false); };
$('btn-train').onclick = () => startTraining();
$('btn-lock-change').onclick = () => closeLock();
$('btn-notice-set').onclick = () => openSettings('notice');
$('btn-resume').onclick = () => beginSession(true);
$('btn-settings').onclick = () => { audio.unlock(); openSettings('title'); };
$('btn-settings-m').onclick = () => openSettings('pause');
{ const lv = (() => { try { return window.parent !== window && typeof window.parent.gcLivery === 'function' ? window.parent.gcLivery : null; } catch { return null; } })();     // (GC 0.99.13, the one menu)
  $('btn-livery-m').classList.toggle('hidden', !lv); $('btn-livery-m').onclick = () => { audio.click(); if (lv) lv(); }; }
$('btn-settings-close').onclick = closeSettings;
$('btn-names-t').onclick = () => { audio.click(); openNames('lock'); };
$('btn-op-roll').onclick = () => { audio.click(); rollOpName(); };     // (0.45)
$('btn-lock-more').onclick = () => { audio.click(); UI.lockFold(!$('s-lock').classList.contains('simple')); };     // (Dec 2026) OPTIONS opens the set-up's choices, and shuts them
$('shop-menu').onclick = () => { audio.unlock(); audio.click(); outMenu(true); };
$('shop-back').onclick = () => { audio.unlock(); goHome(); };
$('btn-home-m').onclick = () => goHome();
$('btn-names-m').onclick = () => openNames('settings');
$('btn-keys-m').onclick = () => { audio.click(); openPanel('s-controls', 'settings', () => { fillControls('desk'); keysEditing(true); }); };     // (0.50.1)
$('names-save').onclick = () => closeNames(true);
$('names-cancel').onclick = () => closeNames(false);
$('names-clear').onclick = () => UI.clearNames();
$('shop-go').onclick = () => {
  audio.unlock();
  if (!loadoutIds(session.kit).length) { audio.deny(); drawShop(t('arm.needOrb')); return; }
  if (!autoSlot()) { audio.click(); openSaves('auto'); return; }      // (0.46) every slot in use: ask which to overwrite
  audio.click(); persist(); goBrief();
};
$('btn-resume-m').onclick = () => togglePause(false);
$('btn-hideui-m').onclick = () => { audio.click(); setHideUi(true); };
$('btn-speed').onclick = () => toggleSpeed();
// Controls and the field manual: from the briefing, the armory, the pause menu (and the HUD menu, above)
const where = () => (UI.isOn('s-pause') ? 'pause' : state === 'play' ? (soft ? 'soft' : 'pause') : state);
// FIELD MANUAL is on the controls panel (HELP): it takes the controls' place, and BACK goes where the controls would have
$('btn-man-m').onclick = () => { audio.click(); const f = panelFrom['s-controls']; UI.overlay('s-controls', false); panelFrom['s-controls'] = null; openPanel('s-manual', f, () => UI.fillManual()); };
for (const [b, id, fill] of [['btn-ctl-m', 's-controls', fillControls]]) {
  $(b).onclick = () => { audio.unlock(); audio.click(); openPanel(id, where(), fill); };
}
$('ctl-close').onclick = () => closePanel('s-controls');
$('man-close').onclick = () => closePanel('s-manual');
$('ctl-tab-d').onclick = () => fillControls('desk');
$('ctl-tab-t').onclick = () => fillControls('touch');
$('sp-resume').onclick = () => softPause(false);
$('sp-menu').onclick = () => togglePause();
$('btn-armory-m').onclick = () => fromInfo(openArmory);
$('btn-abort').onclick = () => {
  if (!wantAbort) { wantAbort = true; $('abort-confirm').classList.remove('hidden'); return; }
  UI.overlay('s-pause', false); paused = false;
  mission.retire();
  if (mission.ls) finishLastStand(); else finishMission();
};
$('btn-continue').onclick = () => { audio.click(); if (lastRes && S.carriesOn(lastRes.outcome)) goShop(false, session.slot ? t('sv.autoSaved', { n: session.slot }) : undefined); else endSession(); };
$('btn-retry').onclick = () => retryMission();
$('btn-end-d').onclick = () => endTap('btn-end-d', () => endSession(true));
$('shop-end').onclick = () => { audio.unlock(); endTap('shop-end', () => endSession(true)); };     // (0.44)
$('btn-again').onclick = () => { audio.click(); session = null; toTitle(); };
// (GC 0.39.2) the old tutorial (a last stand told in another game's story) is gone from the game: nothing opens it.
$('glass-title').onclick = () => { audio.click(); session = null; toTitle(); };
$('glass-again').onclick = () => startLastStand();
$('glass-play').onclick = () => { audio.click(); session = null; toTitle(); $('btn-play').click(); };
// Copy a report: the session's at the end (f-text), or the mission's after each one (d-text).
async function copyScore(box = 'f-text', out = 'f-msg') {
  const ta = $(box), text = ta.value, msg = $(out);
  try { await navigator.clipboard.writeText(text); msg.textContent = t('fin.copied'); }
  catch {
    ta.removeAttribute('readonly'); ta.focus(); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.setAttribute('readonly', ''); window.getSelection()?.removeAllRanges();
    msg.textContent = t(ok ? 'fin.copied' : 'fin.copyHand');
  }
}
$('btn-copy').onclick = () => copyScore();
$('btn-copy-d').onclick = () => { audio.click(); copyScore('d-text', 'd-msg'); };
$('btn-copy-g').onclick = () => { audio.click(); copyScore('g-text', 'g-msg'); };
$('btn-post').onclick = async () => { await copyScore(); window.open(C.share.channelUrl, '_blank', 'noopener'); };
$('btn-share').onclick = async () => { try { await navigator.share({ text: $('f-text').value }); } catch { /* user cancelled */ } };
$('callsign').value = S.load('callsign', '');
if (!GCX) S.dropStory();     // (GC 0.77) the story campaign's saves: progress dropped, a run of it kept as an operation
document.addEventListener('visibilitychange', () => { if (document.hidden && live()) togglePause(true); audio.background(document.hidden && !!settings.bgMute); });
// (GC 0.75) the main menu's OPTIONS, changed while this game is open (its menu over the fight): taken at once
window.gcApply = (o) => { const q = o.quality !== settings.quality; Object.assign(settings, o); onSettingChange(q ? 'quality' : 'gc', true); if (UI.isOn('s-settings')) UI.buildSettings(settings, onSettingChange); };
// (0.46) A failed mission ends the operation unless it is retried. If the page is closed on that debrief, before CONTINUE, the
// community feed still hears it ended (fetch keepalive outlives the page). (0.48.1: only when the page is closed, not when it is just
// put away for a moment)
function failedOut() {
  if (state !== 'debrief' || !session || BOT || !lastRes || S.carriesOn(lastRes.outcome) || session.feed === 3) return;
  session.feed = 3; feedEnd(session, null, settings);
}
window.addEventListener('pagehide', failedOut);
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => applyLayout());     // (0.42: the browser's toolbars come and go)
// (0.42) MAP on a phone: the minimap opens, or folds away again (kept in the settings)
$('btn-mini').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); settings.miniOpen = !settings.miniOpen; S.save('settings', settings); applyLayout(); if (state === 'play') { hud.layout(true); hud.layout(true); } if (tut) tut.poke(); });
window.addEventListener('resize', () => { applyLayout(); renderer.resize(); if (soft) hud.placeSoft(); if (state === 'play') { hud.layout(true); hud.layout(true); } if (mission && tac && hud.tcTab === 'armory') drawArmory(); if (tut) tut.poke(); });
window.addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 200));

// ---------------- events from the sim ----------------
// How loud a sound at (x, y) is: full near the middle of the screen, quieter toward and beyond the edge.
function loudness(x, y) {
  const d = Math.hypot(x - cam.x, y - cam.y);
  return Math.max(0.12, Math.min(1, 1.15 - d / (cam.view * 0.9)));
}
// Left or right of where the camera looks (-1 .. 1), for stereo.
function pan(x) { return Math.max(-1, Math.min(1, (x - cam.x) / (cam.view * 0.55))); }
// Now and then an enemy on screen makes the noise its kind makes (a chitter, servos, a whisper), and civilians call out.
let idleT = 0, scapeT = 0;
const shots = [];     // (0.62.10) where shots were fired lately: a fight is heard from where it is
function ambient(m, dt) {
  // (0.62.10) the field's own sound: packs, squads, fights and buildings, each from where it is
  scapeT -= dt;
  if (scapeT <= 0) {
    scapeT = C.scape.everySec;
    while (shots.length && (shots[0].t < m.t - 4 || shots[0].t > m.t)) shots.shift();
    audio.listen(cam.x, cam.y, cam.view);
    audio.emitters(soundSources(m, shots), input.touch ? C.scape.voicesTouch : C.scape.voices);
  }
  idleT -= dt;
  if (idleT > 0) return;
  idleT = 0.3;
  const half = cam.view * 0.55, fac = m.faction.id;
  const near = m.enemies.filter((e) => !e.dead && e.vis > 0 && Math.abs(e.x - cam.x) < half && Math.abs(e.y - cam.y) < half);
  for (let i = 0; i < Math.min(2, near.length); i++) { const e = near[Math.floor(Math.random() * near.length)]; audio.snd(`idle_${fac}${e.kind}`, loudness(e.x, e.y) * 0.9, pan(e.x)); }
  const civ = m.civs.find((c) => !c.dead && !c.safe && Math.abs(c.x - cam.x) < half && Math.abs(c.y - cam.y) < half);
  if (civ && Math.random() < 0.3) audio.snd('civ', loudness(civ.x, civ.y), pan(civ.x));
}
// (0.29, 0.30) What the music is playing under: the menus, the briefing (the loading screen), a mission (or its pause), a
// cinematic, or the end of one (from the moment a mission is won or lost, through its debrief).
let endMood = 'lose';
// (0.53) the boss fight: from the moment the squad sets up the defence gun until the mothership comes down, the score is LAST LIGHT
const gunFight = () => !!mission && mission.objectives.some((o) => o.type === 'gun' && o.state !== 'travel' && !o.doneAt && !o.lost);
function musicScene() {
  if (cinema.on) return 'cine';
  if (state === 'brief') return 'loading';
  if (state === 'play') return mission && mission.over ? 'end' : paused ? 'pause' : 'play';
  return state === 'debrief' || state === 'next' || state === 'final' || state === 'glass' ? 'end' : 'menu';     // (0.51: MISSION COMPLETE keeps the debrief's music)
}
// How hot the fight is, 0..1, for the music: the enemy close to the squad (a heavy counts for more), a super heavy on the field,
// and a kick from things going wrong (a Vanguard down, an alarm) that fades over a few seconds. Counted every 0.3 s.
// (0.30) And how crowded the screen is, for the swarm music: the enemy in the camera's view that can be seen (weighted the same
// way), scaled back when the view is zoomed out wider than the usual 400 m (so zooming out doesn't fill it on its own).
let heatT = 0, heatV = 0, heatKick = 0, crowdV = 0, hypeT = 0;
// (0.55) a super heavy or a mothership in the camera's view: the boss theme (LAST LIGHT) at full tilt, held 6 s after it leaves
const hype = () => state === 'play' && mission && !mission.over && hypeT > 0;
function musicHeat(dt) {
  heatKick = Math.max(0, heatKick - dt * 0.05);
  if (!mission || state !== 'play') { heatV = 0; crowdV = 0; return 0; }
  heatT -= dt;
  if (heatT <= 0) {
    heatT = 0.3;
    const hs = mission.vgAlive || [];
    const vw = cam.view, vh = cam.view * ((renderer.H || 9) / (renderer.W || 16)), hw = vw / 2, hh = vh / 2;
    let w = 0, c = 0, boss = false, seen = false;
    const inView = (x, y, pad = 0) => Math.abs(x - cam.x) < hw + pad && Math.abs(y - cam.y) < hh + pad;
    for (const d of mission.drops || []) if (d.mom && !d.dead && d.state !== 'down' && inView(d.x, d.y, 60)) seen = true;
    for (const e of mission.enemies) {
      if (e.dead) continue;
      if (e.boss) { boss = true; if (e.vis > 0 && inView(e.x, e.y, 10)) seen = true; }
      const k = e.kind === 'H' ? 3 : e.kind === 'M' ? 1.6 : 1;
      for (const a of hs) { const dx = e.x - a.x, dy = e.y - a.y; if (dx * dx + dy * dy < 90 * 90) { w += k; break; } }
      if (Math.abs(e.x - cam.x) < hw && Math.abs(e.y - cam.y) < hh && mission.visLevel(e.x, e.y) > 0) c += k;
    }
    if (seen) hypeT = 6; else hypeT = Math.max(0, hypeT - 0.3);
    heatV = Math.min(1, w / 30);
    if (boss) heatV = Math.max(heatV, 0.7);
    crowdV = c / Math.max(1, vw / 400);     // (zoomed out past the usual view, the count is scaled back; a tall phone screen counts as it is)
  }
  // (0.48) the alert level sets a floor under the score: each star brings more of it in (battle level 1 at one star, 2 at three,
  // 3 at five), and a star going up kicks it (onEvent 'alert'), landing on the bar like any level change
  const st = mission.alert ? mission.alert.stars : 0, floor = [0, 0.12, 0.2, 0.36, 0.48, 0.62][Math.min(5, st)];
  if (hype()) return 1;
  return Math.min(1, Math.max(heatV, floor) + heatKick);
}

function onEvent(ev, now) {
  renderer.handle(ev, now, mission);
  if (tut) tut.onEvent(ev);

  if (ev.type === 'ls_stage' && ev.stage === 'breaking') { document.body.classList.add('ls-warn'); audio.siren(); }
  if (ev.type === 'ls_stage' && ev.stage === 'glass') { lsGlass(now); audio.nukeBlast(); }
  if (ev.type === 'ls_stage' && ev.stage === 'complete' && !BOT) lsComplete(ev.saved);     // (0.53) the tutorial won
  if (ev.type === 'ls_stage' && ev.stage === 'truth') { const c = VOICE.tharsis; radioLog.add('mission', { tag: c.tag, col: c.col, unit: t(c.unit), text: t('tut.truth.b', { saved: ev.saved }) }); audio.cineSwell(6); }     // (0.40)
  const L = ev.x !== undefined ? loudness(ev.x, ev.y) : 1, P = ev.x !== undefined ? pan(ev.x) : 0;
  if (ev.type === 'glassbeam') audio.glassBeam(Math.max(0.35, L), P);
  if (ev.type === 'alert' && ev.up) heatKick = Math.min(0.35, heatKick + 0.15);     // (0.48) the spike is audible
  if (ev.type === 'ls_level') { hud.toast(t('ls.levelUp', { n: ev.level, name: t(...levelName(ev.level)).toUpperCase() }), 1800); audio.chirp(); }
  switch (ev.type) {
    case 'boom':
      if (ev.nuke) audio.nukeBlast(); else audio.boom(ev.r, L, P);
      if (ev.r >= 10 && input.touch && !settings.reduceFlash && navigator.vibrate) navigator.vibrate(ev.nuke ? 80 : 12);
      break;
    case 'tracer': if (shots.length < 600) shots.push({ x: ev.x, y: ev.y, t: mission.t }); if (mission.visLevel(ev.x, ev.y) > 0 || mission.visLevel(ev.tx, ev.ty) > 0) audio.snd(ev.snd || ev.s, L, P); break;
    // (0.62.10) a line said has a voice: each Vanguard their own, Infantry over the handset
    case 'bark': { const a = mission.alive.find((q) => q.id === ev.id); if (a) audio.say(a.x, a.y, { pitch: ev.h ? 100 + (a.id * 37) % 90 : 120 + (a.id * 53) % 100, radio: !ev.h, syll: 5 + Math.min(8, ((a.say && a.say.text.length) || 20) / 9 | 0), vol: ev.h ? 0.17 : 0.11 }); break; }
    case 'beam': case 'beam_walk': audio.beam(); break;
    case 'gun': audio.snd('shipgat', L, P); break;
    case 'heal': audio.snd('heal', L, P); break;
    case 'util_call': audio.callinCall(); afterCall(ev); break;
    case 'util_land': if (ev.util === 'med') audio.supFull(2); else audio.podLand(); break;
    case 'stim': audio.snd('stim', L, P); break;
    case 'dodge': audio.snd('dodge', L, P); break;
    case 'crit': if ((ev.by === 'player' && (ev.f & 3)) || (ev.f & 1)) audio.crit(ev.f & 1, L, P); break;
    case 'flare': audio.flare(L, P); break;
    case 'flare_out': audio.ready(); break;
    case 'reinf': audio.reinf(mission.faction.id, Math.max(0.5, L), P); break;
    case 'reinf_spawn': audio.arrive(ev.src === 'hole' ? 'bugs' : ev.src, L, P); break;
    case 'drop_down': audio.dropDown(Math.max(0.6, L), P); break;
    case 'boss':
      audio.siren(); music.hit('boss'); hud.message(t('msg.boss', { name: ev.name }), 3200);
      break;
    case 'boss_down': audio.baseDown(); audio.objective(); hud.message(t('msg.bossDown', { name: ev.name }), 3000); break;
    case 'boss_block': audio.deny(); break;
    case 'boss_land': if (ev.kind === 'lizards') audio.beam(); audio.boom(14, 1, P); break;     // (0.55.1) a super heavy's arrival lands
    case 'boss_leave': audio.ready(); hud.message(t('msg.bossLeft', { name: ev.name }), 2600); break;
    case 'supply_ask': audio.supAsk(); hud.wake(6000); break;
    case 'supply_fill': audio.slowIn(); break;
    case 'supply_tap': audio.supTap(ev.i); if (ev.full) audio.supFull(ev.i); break;
    case 'democharge_tap': audio.supTap(ev.i % 3); break;
    case 'democharge_wrong': audio.deny(); break;
    case 'democharge_fill': audio.chirp(); break;
    case 'democharge_armed': audio.chirp(); break;
    case 'cannon_fire': renderer.shake = Math.min(10, renderer.shake + 2.5); audio.chirp(); break;
    case 'supply_launch': audio.slowOut(); audio.supLaunch(ev.fast); break;
    case 'supply_down': audio.supDown(L, P); break;
    case 'supply_no': audio.deny(); break;
    case 'board': case 'infantry_pickup': audio.board(); break;     // (0.39: a trooper going up into a pickup dropship too)
    case 'shuttle': audio.shuttle(Math.max(0.5, L), P); break;
    case 'civ_down': audio.civDown(L, P); break;
    case 'extract_call': audio.alarm(); hud.message(t('msg.exCall'), 2400); break;
    case 'extract_landing': audio.rotor(); break;
    case 'extract_down': audio.chirp(); hud.message(t('msg.exDown'), 2200); break;
    case 'dship_arrive': audio.rotor(); break;
    case 'dship_drop': audio.snd('thud', L, P); break;
    case 'radar': break;
    // (0.25.1) a squad has just built something with room inside (a turret nest, a lookout, a tower, the cannon): ask, as when
    // they are sent to one. Nobody goes in unless told to.
    case 'built': break;      // (0.27.3: no question when a building goes up; its door, or a right click on it, sends troops in)     // (0.22: the radar sweep is silent; its ping every few seconds all mission long was too much)
    case 'time_ask': audio.supAsk(); hud.wake(6000); break;
    case 'time_yes': audio.ready(); break;
    case 'side_done': audio.sideDone(); break;
    case 'side_failed': audio.sideLost(); break;
    case 'side_state': if (ev.state === 'siege') audio.alarm(); else audio.ready(); break;
    case 'beacons_lit': audio.beacons(); break;
    case 'rally': if (mission.visLevel(ev.x, ev.y) > 0) audio.siren(); break;
    case 'full_clear': audio.objective(); hud.message(t('msg.fullClear'), 2600); break;
    case 'area_clear': audio.win(); hud.message(t('msg.areaClear'), 2600); break;
    case 'callin_call': audio.callinCall(); break;
    case 'strike_call': audio.strikeCall(ev.id); afterCall(ev); break;
    case 'uav': audio.uav(); afterCall(ev); break;
    case 'nuke_call': audio.siren(); audio.nukeLaunch(); hud.message(t('msg.nukeCall'), 2400); afterCall(ev); if (!BOT) nukeCue = { x: ev.x, y: ev.y, r: ev.r || 230, at: mission.t + ev.delay, on: false }; break;     // (0.40)
    case 'obj_state':
      if (ev.type === 'nuke' && ev.state === 'armed') {
        audio.siren(); hud.message(t('msg.nukeArmed'), 3200);
        if (live()) mission.selectWeapon(6);
      } else if (ev.type === 'vip' || ev.type === 'evac') audio.chirp();
      break;
    case 'objective_done': audio.objective(); hud.message(t('msg.objDone'), 3000); break;
    case 'extract_live': audio.alarm(); hud.message(t('msg.exLive'), 2600); break;
    case 'asset_new': case 'mount': audio.ready(); break;
    case 'asset_down': if (ev.why === 'killed') audio.allyDown(); break;
    case 'deny': audio.deny(); if (deny(ev.reason)) hud.toast(deny(ev.reason), 1600); break;
    case 'radio': audio.chirp(); hud.radio(ev.text, ev.key); break;
    case 'notice': hud.notice(ev.text, ev.tone); break;
    case 'credit': audio.coin(); break;
    case 'pod_call': case 'infantry_order': audio.chirp(); break;
    case 'pod_land': audio.podLand(); break;
    case 'breach_open': audio.reinf('bugs', Math.max(0.5, L), P); break;
    case 'breach_close': if (ev.destroyed) audio.baseDown(); break;
    case 'poi_down': audio.baseDown(); break;
    case 'ally_down': audio.allyDown(); heatKick = Math.min(0.35, heatKick + 0.15); break;
    case 'base_down':
      audio.baseDown();
      if (ev.fortress) hud.message(t('msg.citadel'), 2400); else hud.notice(t('msg.baseDown'), 'good');
      break;
    case 'arty_fire': afterCall(ev); break;
    case 'end':
      if (ev.outcome === 'victory' || ev.outcome === 'complete') { audio.win(); endMood = 'win'; } else { audio.lose(); endMood = 'lose'; }
      hud.message(t(ev.outcome === 'victory' ? (mission.extracted ? 'msg.end.extracted' : 'msg.end.victory') : 'msg.end.' + ev.outcome), 4000);
      break;
    default:
  }
}

// ---------------- main loop ----------------
// (0.42) The frame rate cap (Settings > Frame rate): AUTO is 30 a second on a phone and 60 elsewhere, so a 90 or 120 Hz screen does
// not draw the game twice as often as it needs, and a phone does not run hot. A frame that comes too soon is skipped whole.
let frameAt = 0;
// (0.61.4) AUTO on a computer: as fast as the screen, up to 144 (it was 60); 30 on a phone. 144 is a choice too.
function fpsCap() { const f = settings.fps; return f === 'max' ? 0 : f === '30' ? 30 : f === '60' ? 60 : f === '144' ? 144 : applyLayout.last === 'phone' ? 30 : 144; }
// (0.62.2) The soft-lock guard. The game waits under a cinematic and under a tutorial card: it keeps drawing, so animations
// play on, but nothing moves. That is right while there is something on screen to let go of, and a freeze when there is not —
// a card hidden behind another panel, or a cinematic that never ended. So each hold gets a ceiling, and a hold with no card
// showing is let go after a moment. The player's only way out used to be to stumble on whatever the card was waiting for.
// (0.62.2) Anything thrown by a step or by the smoothing: logged the first few times, then counted. The frame goes on.
// (0.62.3) They are also kept: the last few, each with where it was thrown and what the game was doing, in the debug readout
// (F3, or Settings) and in the browser's storage, so a player can copy a report after the fact — even after a reload.
let simFails = 0;
const ERRLOG_KEY = 'ofs.errlog', ERRLOG_MAX = 12;
let errLog = [];
try { errLog = JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]') || []; } catch { errLog = []; }
let debugBroke = false;     // something went wrong this visit: the readout opens by itself, with a line saying so
function gameLine() {
  const m = mission;
  if (!m) return `state ${state}`;
  return `state ${state}  t ${m.t.toFixed(1)}  seed ${m.seed}  ${m.faction && m.faction.id}/${m.biome && m.biome.id}  L${m.difficulty} #${m.missionN}` +
    `  obj ${(m.objectives || []).map((o) => o.type + (o.done ? '+' : '-')).join(',')}` + (m.ls ? '  last-stand' : '') + (tut ? `  tutorial ${tut.stage}:${tut.i}` : '');
}
// (0.72) how long ago something was logged: the log is kept between visits and the version on it never changes, so an old fault
// was read as a new one
function ago(at) { const s = (Date.now() - Date.parse(at || '')) / 1000; if (!(s >= 0)) return 'when unknown'; return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; }
function logError(err, where) {
  const msg = String((err && err.message) || err), stack = String((err && err.stack) || '').split('\n').slice(0, 9).join('\n');
  const last = errLog[errLog.length - 1];
  if (last && last.msg === msg && last.where === where && last.v === C.share.version) { last.n = (last.n || 1) + 1; last.at = new Date().toISOString(); }
  else { errLog.push({ at: new Date().toISOString(), v: C.share.version, where, msg, stack, game: (() => { try { return gameLine(); } catch { return '?'; } })(), n: 1 }); if (errLog.length > ERRLOG_MAX) errLog.shift(); }
  debugBroke = true;
  if (!logError.saveAt || performance.now() - logError.saveAt > 2000) { logError.saveAt = performance.now(); try { localStorage.setItem(ERRLOG_KEY, JSON.stringify(errLog)); } catch { /* storage full or off: the log stays in memory */ } }
}
function simBroke(err, part = 'step') { simFails++; if (simFails <= 5) console.error('[sim] ' + part + ' failed (' + simFails + ')', err); logError(err, 'sim:' + part); }
// (0.62.3) and a frame that throws while drawing: logged, and the canvas is put back as it was before the frame (a throw part
// way through leaves its saves and transforms behind), so the next frame has a fair go and the HUD and the readout stay up.
function drawBroke(err) {
  logError(err, 'draw');
  try { const c = canvas.getContext('2d'); if (c && c.reset) { c.reset(); renderer.resize(); } } catch { /* nothing more to do here */ }
}
window.addEventListener('error', (e) => { logError(e.error || e.message, 'page'); });
window.addEventListener('unhandledrejection', (e) => { logError(e.reason, 'promise'); });
// The report a player sends: nothing personal in it. The version, the browser, the settings that change how the game runs,
// what the mission was, what was holding the game if anything, and the errors.
function debugReport() {
  const m = mission, L = [];
  L.push(`Orbital Fury ${C.share.version}  ${new Date().toISOString()}`);
  L.push(navigator.userAgent);
  L.push(`screen ${innerWidth}x${innerHeight} @${devicePixelRatio}  layout ${applyLayout.last || '?'}  lang ${settings.lang}`);
  L.push(`settings quality ${settings.quality} fps ${settings.fps || 'auto'} 3d ${settings.relief3d} smooth ${settings.smooth !== false}`);
  L.push(`fps ${fps.toFixed(0)} (cap ${fpsCap() || 'none'})  ${gameLine()}`);
  try { L.push(perfLine()); } catch { /* no readout */ }
  L.push(`hold: paused ${paused} soft ${soft} cinema ${!!cinema.on} card ${!!(tut && tut.held)} tac ${tac} speed ${speed}  step faults ${simFails}`);
  if (m) L.push(`enemies ${m.enemies.length} groups ${m.groups.length} allies ${m.alive.length} infantry ${m.infantryAlive.length} squads ${m.infantry.squads.length} posts ${(m.posts || []).length} shells ${m.shells.length} over ${m.over}`);
  L.push('');
  if (!errLog.length) L.push('no errors logged');
  for (const e of errLog.slice().reverse()) { L.push(`[${e.at}] v${e.v} ${e.where} x${e.n || 1}: ${e.msg}`); L.push(`  ${e.game}`); if (e.stack) L.push(e.stack.split('\n').map((s) => '  ' + s.trim().replace(/\(?file:\/\/[^)\s]*\/|\(?https?:\/\/[^)\s]*\//g, '(')).join('\n')); }
  return L.join('\n');
}
// (0.37) where a frame's time goes, for the readout and the report: the game's own working-out, and the drawing (of which
// the 3D part), each smoothed over a second or so; and what the picture is drawn at
const perfT = { sim: 0, draw: 0 };
function perfLine() {
  const g = renderer._g3; let gpu = '';
  try { if (g && !perfLine.gpu) { const gl = g.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); perfLine.gpu = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 70); } gpu = perfLine.gpu || ''; } catch { /* not told */ }
  // (GC 0.80.1) the 3D part told in its parts (building the frame, sending the pictures to the graphics card, drawing, copying
  // the picture onto the screen), the card's own time where the browser will say it, and the draw calls over the whole frame
  const M = g && g.tm, f1 = (v) => (v || 0).toFixed(1);
  const parts = M ? `: build ${f1(M.build)} send ${f1(M.send)} draw ${f1(M.draw)} copy ${f1(renderer.t3c)}` : '';
  const card = !g ? '' : M && M.gpu >= 0 ? `  card ${f1(M.gpu)} ms` : g._tq === null ? '  card time n/a' : '';
  return `time: game ${f1(perfT.sim)} ms  drawing ${f1(perfT.draw)} ms (3D ${f1(renderer.t3)}${parts})${card}` +
    `\npicture ${renderer.W}x${renderer.H}  sheet ${renderer._wc ? renderer._wc.width : 0}` + (g ? `  calls ${g.r.info.render.calls}  tris ${Math.round(g.r.info.render.triangles / 1000)}k  post ${g.post ? 'on' : 'off'}` : '  3D off') + (gpu ? `\ngpu: ${gpu}` : '');
}
function debugPaint(now) {
  const on = DEBUG || settings.debug || debugBroke, d = $('debug');
  d.classList.toggle('hidden', !on);
  if (!on || now - (debugPaint.at || 0) < 0.25) return;
  debugPaint.at = now;
  const m = mission, last = errLog[errLog.length - 1];
  $('debug-warn').classList.toggle('hidden', !debugBroke);
  if (debugBroke) $('debug-warn').textContent = t('dbg.broke');
  $('debug-t').textContent = `v${C.share.version}  fps ${fps.toFixed(0)} (cap ${fpsCap() || 'none'})  ${gameLine()}` +     // (GC 0.80.1) the cap beside it: under the cap, the screen is what holds it
    `\nhold: ${paused ? (soft ? 'soft pause' : 'pause') : cinema.on ? 'cinematic' : tut && tut.held ? 'tutorial card' : 'none'}  speed ${speed}  faults ${simFails}` +
    '\n' + perfLine() +
    (m ? `\nenemies ${m.enemies.length}  allies ${m.alive.length}  infantry ${m.infantryAlive.length}  posts ${(m.posts || []).length}  P ${m.pressure.toFixed(2)}  fx ${renderer.fx.length}  cr ${m.wallet.bal}` : '') +
    (last ? `\nlast error (${errLog.length} kept): ${last.where} x${last.n || 1}, ${ago(last.at)}: ${last.msg}` : '');
}
$('debug-copy').onclick = async () => {
  const txt = debugReport(), b = $('debug-copy');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* no clipboard here: show the text to select */ }
  if (!ok) { $('debug-t').textContent = txt; debugPaint.at = Infinity; $('debug').classList.add('sel'); }
  b.textContent = t(ok ? 'dbg.copied' : 'dbg.copyFail');
  setTimeout(() => { b.textContent = t('dbg.copy'); if (!ok) return; debugPaint.at = 0; }, 2200);
};

let holdKind = null, holdAt = 0;
function unstick(now) {
  const kind = paused ? 'pause' : cinema.on ? 'cine' : (tut && tut.held) ? 'tut' : null;
  if (kind !== holdKind) { holdKind = kind; holdAt = now; return; }
  if (!kind || kind === 'pause') return;
  const held = now - holdAt;
  if (kind === 'tut') {
    const el = tut && tut.el, shown = el && !el.classList.contains('hidden') && el.offsetParent !== null;
    if ((!shown && held > 1) || held > 45) tut.release();
  } else if (held > 240) cinema.stop();
}

function frame(ts) {
  requestAnimationFrame(frame);
  const cap = paused && !soft && state === 'play' ? 12 : fpsCap();     // (the pause menu over a still game: no need to redraw it often; 0.53.4: not the soft pause, where the map is panned and planned on)
  if (cap && ts - frameAt < 1000 / cap - 4) return;
  frameAt = ts; frame.n = (frame.n || 0) + 1;
  const now = ts / 1000;
  const dt = Math.min(0.25, Math.max(0, now - lastT)); lastT = now;
  { const sc = musicScene(); music.update(dt, sc, musicHeat(dt), { run: state === 'play' ? mission : null, crowd: crowdV, mood: state === 'final' || state === 'glass' ? 'lose' : state === 'play' && mission && mission.over ? (mission.outcome === 'victory' || mission.outcome === 'complete' ? 'win' : 'lose') : endMood, faction: mission && mission.faction ? (gunFight() || hype() ? 'gun' : mission.faction.id) : null }); }
  if (!renderer.W) return;

  // Frame-time watchdog for the auto quality setting.
  ema = ema * 0.95 + dt * 1000 * 0.05;
  if (settings.quality === 'auto' && state === 'play' && !paused && !renderer.perf.low) {
    slowFor = ema > (cap ? Math.max(30, 1800 / cap) : 30) ? slowFor + dt : 0;     // (0.42: slow for the cap, not for 60)
    if (slowFor > 4) { renderer.perf.low = true; renderer.resize(); }
    // (0.61.4) before that: under 50 frames a second for two seconds on a computer, and the extras go, one step at a time (the
    // units' true sides and the heat shimmer, then the whole 3D look), so the game holds 60 where it can
    if ((!cap || cap >= 60) && (renderer.perf.tier || 0) < 2) {
      lagFor = ema > 20 ? lagFor + dt : 0;
      if (lagFor > 2) { renderer.perf.tier = (renderer.perf.tier || 0) + 1; lagFor = 0; }
    }
  }
  fpsT += dt; fpsN++; if (fpsT >= 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }

  if ((state === 'play' || lsEnding) && mission) {
    input.update(dt);
    // (the story first: the game waits under the cinematic, and under a tutorial card until GOT IT)
    if (planQ.length && live()) runPlan();     // (0.22) the plan made in the pause goes out as the game runs again
    // (0.53: the tutorial's ranks no longer come with kills: its armory is the standard one)
    hud.doorsPlace((p) => { const R = p.what === 'bastion' ? p.r + 2 : p.what === 'site' ? p.r * 0.6 : 5; return renderer.worldToScreen(p.x, p.y - R, canvas); });
    if (hud.askAnchor) { const an = hud.askAnchor; if (an.dead) hud.askEnd(); else { const p = renderer.worldToScreen(an.x, an.y, canvas); if (p) hud.askPlace(p.x, p.y); } }
    if (plan() && !bot) { const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas); if (w) mission.setAim(w.x, w.y); refreshAim(mission); squadCentres(mission); }     // (the reticle follows in the pause too; 0.47: and shows the weapon picked in it)
    unstick(now);     // (0.62.2) nothing may hold the game with nothing on screen to let go of
    if (!paused && !cinema.on && !(tut && tut.held) && state === 'play') {
      // (0.62.2) a step that throws used to take the whole frame down with it: the picture stopped, and since the pause skips
      // the step the game looked alive again the moment it was paused and froze again on resume. Now the step is caught and
      // the frame carries on drawing, so the player keeps the map, the pause and the menu whatever happens in here.
      const _s0 = performance.now();
      try { simulate(dt, now); ambient(mission, dt); } catch (err) { simBroke(err); }
      perfT.sim += (performance.now() - _s0 - perfT.sim) * 0.08;
    }
    else if (tut && tut.held && mission.events.length) { for (const ev of mission.events) onEvent(ev, now); mission.events.length = 0; }   // (an order given with a card up counts)
    // The camera is the player's. It follows the squad only when locked on, and moves to a callout only when the player asks to
    // look (J, a callout button, a double tap on a team). The map holds still under a play being drawn.
    let cp = camPan && mission.t < camPan.untilT ? camPan : null;
    if (cp && cp.track) { const z = cp.track(); if (z) { cp.x = z.x; cp.y = z.y; } else { camPan = cp = null; } }
    if (!cp) camPan = null;
    const followNow = cam.follow && mission.alive.length;
    if ((followNow || cp) && !stroke) {
      let fx = followNow ? mission.cx : cam.x, fy = followNow ? mission.cy : cam.y;
      if (cp) { fx += (cp.x - fx) * cp.w; fy += (cp.y - fy) * cp.w; }
      const k = 1 - Math.exp(-3 * dt);
      cam.x += (fx - cam.x) * k; cam.y += (fy - cam.y) * k;
    }
    if (nukeCue && mission) {
      const c = nukeCue, mt = mission.t;
      if (!c.on && mt >= c.at - CUE.lead) { c.on = true; c.x0 = cam.x; c.y0 = cam.y; c.view0 = cam.view; c.follow = cam.follow; cam.follow = false; camPan = { x: c.x, y: c.y, w: 1, untilT: c.at + CUE.hold }; }
      if (c.on) {
        const need = Math.min(C.world.zoomMax * 1.4, c.r * 2.6), kz = 1 - Math.exp(-3 * dt);
        if (mt < c.at + CUE.hold) { if (cam.view < need) cam.view += (need - cam.view) * kz; }
        else if (mt < c.at + CUE.hold + CUE.back) { cam.view += (c.view0 - cam.view) * kz; if (c.follow) cam.follow = true; else camPan = { x: c.x0, y: c.y0, w: 1, untilT: c.at + CUE.hold + CUE.back }; }
        else { cam.view = c.view0; cam.follow = c.follow; nukeCue = null; }
      }
    }
    if (glassCam && mission.ls) {     // (0.19) the glassing: the camera pulls back over the whole plain, onto the base
      const o = mission.objectives[0], u = Math.min(1, (now - glassCam.t0) / 8), k = u * u * (3 - 2 * u), to = (mission.ao.size || 900) * 1.3;
      cam.follow = false; camPan = null;
      cam.view = glassCam.view0 + (to - glassCam.view0) * k; cam.x = glassCam.x0 + (o.x - glassCam.x0) * k; cam.y = glassCam.y0 + (o.y - glassCam.y0) * k;
    }
    // (0.19.1) with the sheet open, the camera's point moves up to the middle of the room above it
    if (now - focusT > 0.2) { focusT = now; focusTo = hud.focusY(); renderer.insetB = hud.insetB; }
    renderer.focusY = (renderer.focusY || 0.5) + (focusTo - (renderer.focusY || 0.5)) * (1 - Math.exp(-9 * dt));
    if (Math.abs(renderer.focusY - focusTo) < 0.002) renderer.focusY = focusTo;
    input.focusY = renderer.focusY;
    renderer.updateView(cam, now);
    const p = mission.player;
    if (sel && (sel.dead || (sel.kind !== 'post' && sel.kind && !mission.assets.includes(sel)))) deselect();
    const ga = placing ? ghostAt || (input.touch ? null : aimWorld()) : null;     // (0.22: the ghost of what is being placed)
    const tw = !paused && state === 'play' && !mission.over && !cinema.on && !(tut && tut.held);
    if (tw) { try { tween(mission, acc / STEP); } catch (err) { simBroke(err); } }
    const _d0 = performance.now();
    try { renderer.draw(mission, cam, { now, aim: drawing || box ? null : { x: p.aimX, y: p.aimY }, armed, placing, ghost: ga, plan: planQ, draw: stroke, snap: (x, y) => snap(x, y), sel, box, pface: placeFace, pshape: placeShape }); } catch (err) { drawBroke(err); } finally { if (tw) untween(mission); }
    perfT.draw += (performance.now() - _d0 - perfT.draw) * 0.08;
    if (sel) placeSel(); else if (insp) placeInsp();
    sizeMini();
    // (0.42) the minimap at 10 a second, and not at all while it is folded away
    if (!document.body.classList.contains('mini-off') && now - (frame.miniAt || 0) > 0.1) { frame.miniAt = now; renderer.drawMinimap($('minimap'), mission, cam); }
    hover(now);
    if (UI.isOn('s-map')) renderer.drawBigMap($('bigmap'), mission, cam);
    hud.update(mission, cam, session);
    if (tac && hud.tcTab === 'armory' && mission.wallet.bal !== armBal) drawArmory(armNote);     // (live: what can be afforded)
    if (tut) tut.update(now);
    if (mission.over && !endHandled) {
      if (!overAt) overAt = now;
      if (now - overAt > (mission.ls ? 1.2 : 3.2)) { if (mission.ls) finishLastStand(); else finishMission(); }
    }
  } else {
    renderer.drawAttract(now);
  }

  debugPaint(now);     // (0.62.3) the debug readout: ?debug, F3, Settings, or by itself once something has gone wrong
}

// The minimap's canvas matches the size it is shown at (Settings > Minimap size), so it stays sharp.
function sizeMini() {
  const cv = $('minimap'), w = cv.clientWidth;
  if (!w) return;
  const n = Math.max(120, Math.min(720, Math.round(w * Math.min(2, window.devicePixelRatio || 1))));
  if (Math.abs(cv.width - n) > 2) { cv.width = n; cv.height = n; }
}
// With nothing armed, the cursor shows a hand over anything it can select.
let hoverT = 0;
function hover(now) {
  if (input.touch || now - hoverT < 0.12) return;
  hoverT = now;
  const on = !armed && !placing && !drawing && live() && !!pickAt(input.mx, input.my);
  document.body.classList.toggle('canpick', on);
}

// (0.61.4) The mission runs 30 steps a second; the picture is drawn as often as the screen allows. So that movement is smooth at
// 60 or 144 frames a second (it used to move 30 times a second whatever the frame rate), everything that walks or flies is drawn
// part-way between where it stood a step ago and where it stands now. keepPrev notes where everyone stands before each step;
// tween moves them to the in-between place for the drawing, and untween puts them back. A jump (a drop, a warp) is not tweened.
const TWEEN = (m) => [m.alive, m.enemies, m.dships, m.civs, m.drops];
function keepPrev(m) { for (const L of TWEEN(m)) if (L) for (const o of L) { o._px = o.x; o._py = o.y; } }
let tweened = false;
function tween(m, k) {
  if (!(k >= 0 && k < 0.98) || settings.smooth === false) return;
  tweened = true;
  for (const L of TWEEN(m)) if (L) for (const o of L) {
    if (o._px === undefined) { o._tx = undefined; continue; }
    const dx = o.x - o._px, dy = o.y - o._py;
    if (dx * dx + dy * dy > 36 || (dx === 0 && dy === 0)) { o._tx = undefined; continue; }
    o._tx = o.x; o._ty = o.y; o.x = o._px + dx * k; o.y = o._py + dy * k;
  }
}
function untween(m) {
  if (!tweened) return; tweened = false;
  for (const L of TWEEN(m)) if (L) for (const o of L) if (o._tx !== undefined) { o.x = o._tx; o.y = o._ty; o._tx = undefined; }
}
function simulate(dt, now) {
  const m = mission;
  if (!m.guard) { m.guard = true; m.onFault = (part, err) => simBroke(err, part); }     // (0.62.3) a broken part of a step is reported, and the rest goes on
  if (!m.over) {
    // Place the reticle in the world (touch uses the fixed center reticle).
    renderer.updateView(cam, now);
    const sa = input.screenAim(), w = renderer.screenToWorld(sa.x, sa.y, canvas);
    if (w && !bot) m.setAim(w.x, w.y);
    if (!bot && firePending) { m.fire(); firePending = false; }
  }
  // half speed if picked; slow motion while the supply pod or the Demolition Charge is loaded (the tactical screen runs in real time)
  let slow = hbFilling(m) ? C.objective.democharge.slowmo : supplyFilling(m) ? C.supply.slowmo : 1;
  if (renderer.hitStop > 0) { renderer.hitStop -= dt; slow = Math.min(slow, C.feel.stopScale); }     // (Dec 2026, impact) a hit-stop: the fight all but holds for a beat
  acc += dt * FAST * speed * slow;
  let n = 0;
  const cap = 6 * FAST + 2;
  while (acc >= STEP && n < cap) {
    if (bot) botStep(m, bot);
    keepPrev(m);
    try { m.step(STEP); } finally { acc -= STEP; n++; }     // (0.62.3: the clock moves on even when a step throws)
  }
  if (acc > STEP * cap) acc = 0;
  if (m.events.length) {
    for (const ev of m.events) onEvent(ev, now);
    m.events.length = 0;
  }
}

// ---------------- boot ----------------
UI.fillVersion();
applySettings();
renderer.resize();
// (0.53) operations saved before then are cleared, once; the title says so
const wipedOld = GCX ? false : S.resetOldSaves();
// (GC 0.39.1) the name over the title is the player's own command (the fleet is its own brand), not a house name
function brand() { const n = FURY && FURY.livery && String(FURY.livery.name || '').replace(/[<>&]/g, '').trim(); if (!n) return; const el = $('tt-brand'); if (el) { el.removeAttribute('data-t'); el.textContent = n + ' · Fire Support'; } }
if (GCX) gcStart(); else { if (FURY) { lookStart(FURY); brand(); $('btn-gc-exit').onclick = () => { audio.click(); audio.humStop(); FURY.onExit(); }; } toTitle(); if (FURY && FURY.training) setTimeout(startTraining, 400);
  else if (FURY && FURY.direct) { $('s-title').style.visibility = 'hidden'; setTimeout(() => { furyBegan = true; (resumable(S.load('session', null)) ? $('btn-resume') : $('btn-play')).click(); }, 60);
    // however a box over the (hidden) title is closed, an empty title means the player is done here: back to the menu
    setInterval(() => { if (furyBegan && state === 'title' && ![...document.querySelectorAll('[id^="s-"]')].some((e) => e.id !== 's-title' && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden')) furyOut(); }, 500); } }
if (wipedOld) { $('tt-wiped').textContent = t('title.wiped'); $('tt-wiped').classList.remove('hidden'); }
requestAnimationFrame((t) => { lastT = t / 1000; frame(t); });

// Test hooks (used by the Playwright checks; harmless in production).
window.__game = { hud, audio, music, get tut() { return tut; }, get frames() { return frame.n || 0; },
  get state() { return state; }, get mission() { return mission; }, get session() { return session; }, get info() { return info; },
  get paused() { return paused; }, get soft() { return soft; }, get speed() { return speed; }, softPause, togglePause, retryMission, toggleSpeed,
  cam, input, renderer, settings, order, get placing() { return placing; }, get drawing() { return drawing; }, squadAct, selectSquad, focusTeam, strokeBegin, strokeMove, strokeEnd, goShop, openArmory, closeArmory,
  setSetting: (k, v) => { settings[k] = v; onSettingChange(k); },
  makePost: (w, x, y, o) => (mission ? makePost(mission, w, x, y, o) : null), spawnGroup: (x, y, o) => (mission ? spawnGroup(mission, x, y, 'hunt', o) : null), addJammer: (x, y) => (mission ? addJammer(mission, x, y) : null), select: (o) => select(o), get sel() { return sel; }, buildMenu, setTac, get tac() { return tac; },
  radioLog,
  wirePlan: (x, y, f) => (mission ? wirePlan(mission, x, y, f) : null), placeTurn: (d) => placeTurn(d), placeShapeToggle: () => placeShapeToggle(), get placeFace() { return placeFace; }, get placeShape() { return placeShape; },
  arm, disarm, get armed() { return armed; }, get cinema() { return cinema; }, clickAt, commandAt, get plan() { return planQ.length; }, get planItems() { return planQ; }, runOrder: (k, x, y) => runOrder(k, x, y), planFire: () => planFire(), setForm: (f) => setForm(f), get ghost() { return ghostAt; }, get placing2() { return placing; }, setPlacing, deselect, setHideUi, get hideUi() { return hideUi; }, get held() { return session && session.held; }, goHome,
};
