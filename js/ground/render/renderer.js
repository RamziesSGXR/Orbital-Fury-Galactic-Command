// Canvas renderer: thermal terrain, units, effects, reticle, post FX and minimap.
import { CONFIG as C } from '../config.js';
import { SUBTYPES } from '../data/data.js';
import { scorch, makeDecals, mark } from './terrain.js';
import { drawSceneryGround, drawSceneryHigh, stirScenery, updatePresence, drawPresence, ROCK } from './scenery.js';
import { setShowBlasts, drawZones, drawMarkers, drawObjectives, drawAssets, drawEnemyExtras, drawPois, drawUavs, drawPings, drawGunSky } from './world.js';
import { drawSquadOrders, drawInfantryMark, drawStroke, drawDropships, drawMiniInfantry, infantryTargets, squadsInUse, squadColor } from './squads.js';

import { slotStats } from '../sim/player.js';
import { drawAllyBody, drawEnemyBody, enemyR, drawBossBody, bossR, drawTurretArt, setRelief } from './units.js';
import { VIEW, TRUE, trueR, quietDashes, skyBolt, airBolt } from './view.js';
import { drawDamage } from './sideart.js';
import { inCover } from '../sim/cover.js';
import { chuteAt } from '../sim/infantry.js';
import { Ground3D } from './ground3d.js';
import { LAND } from '../../surface.js';     // (GC 0.90) the biome's own ground, close up
import { liftUnit, dropUnit, unitShadow, shadeHex, raise, raiseUnit, setFlat, isFlat, reliefFrame, reliefClear, setElev, elevK } from './relief.js';
import { Launch } from './launch.js';
import { drawAoEdge, drawSides, drawBeacons, drawRevealed, drawRadar, drawArty, drawCrates, drawMarks, crateStage } from './ops.js';
import { OPS } from '../data/data.js';
import { t as tr } from '../i18n.js';
import { beaconAt } from '../sim/sides.js';
import { drawBossArrival, arriving } from './bossin.js';
import { drawFlares, drawHoles, drawDrops, drawEvac, drawAcidPools, drawMotherGround, drawMotherSky, drawExtraction, drawExtractionDropship, drawMedevac, critText, drawSupply } from './reinf.js';
import { drawBaseArt, drawBaseRuin, drawCover, drawCitadelWalls, drawCannonArt, drawNodeArt } from './sites.js';
import { drawPosts, postArt, lzArt, cone, P3_POST } from './posts.js';
const lzArtGhost = (ctx, x, y, R, now, px, ok) => lzArt(ctx, x, y, R, now, px, ok);
import { foxReach, wireEnds, foxholeSlots, bastionWalls, wallShape, turns, onEnemy, buildFoot, lookoutReach, chains, chainPlan, planChain } from '../sim/posts.js';
import { buildStats, uavStats, infantryStats, buildLevel } from '../data/kit.js';
import { todAt, skyTint } from './sky.js';
import { Lighting, ambient, washKey, bakeWash } from './light.js';
import { propCols } from './terrain.js';
import { OWN, sideMark } from '../data/side.js';
import { ACT } from '../../core/sides.js';
import { CutIns } from './cutin.js';
import { strainTint } from '../sim/strain.js';

const SIZE = C.world.size;
export const MINI_Q = 0.9;      // the share of the round minimap's width the (round) area of operations fills
const TAU = Math.PI * 2;
// (0.60) the interface's line colour for what the renderer draws as chrome (the frame corners, the minimap's rim and grid)
const uiRgb = () => (typeof document !== 'undefined' && document.body.classList.contains('ui-scifi') ? '127,233,224' : '157,255,184');
// (0.58) the colours a hit throws off, by faction: the main colour, then the bright one
const FP_LIFE = 9, FP_MAX = 6000;     // (0.58) footprints: how long one lasts, how many at most
const BURST = { bugs: ['#a9d63a', '#f2ff9a'], bots: ['#ff9a3a', '#fff0c0'], lizards: ['#b26cff', '#dcc8ff'] };     // (item 7: the Talon's violet shield and beam, no more cyan crystal)
// (0.37) the ship's pass over the fight: how far the view swings either side of the middle (radians), and how steeply it looks down at the ends and in the middle (degrees)
const PASS = { swing: 0.66, low: 53, high: 62 };
// (GC 0.41) the field works that have a model of their own in 3D
const FIELD3 = { foxhole: 'prop_trench', bastion: 'prop_cover0', site: 'prop_worksite' };
// (GC 0.64) a work site's two buildings, by its kind: [warehouse, its size (metres a tile), hangar, its size], FOB Commander's
const WORKSITE = { refinery: ['fueldepot', 5, 'vbay', 3.6], salvage: ['depot', 5, 'vbay', 3.6], lab: ['depot', 5, 'lab', 3.6] };
// (GC 0.64) the capital's buildings are FOB Commander's too: each lot (sim/terrain.js _city) gets the one whose shape fits it best,
// turned if that fits better, at the size that fills it (metres a tile, kept between 5 and 14), picked the same every time
const CITY = [['block', 3, 3], ['mart', 3, 3], ['casino', 3, 3], ['vault', 3, 3], ['warroom', 4, 4], ['halls', 4, 3], ['factory', 4, 3], ['eob', 4, 3],
  ['lab', 3, 2], ['barracks', 3, 2], ['mess', 3, 2], ['medbay', 3, 2], ['lecture', 3, 2], ['club', 2, 2], ['hab', 2, 2]];     // (no towers: the fight is watched from above, and a tower hides the street)
function cityPick(b, i) {
  if (b._fob) return b._fob;
  const LW = b.x1 - b.x0, LH = b.y1 - b.y0, a = Math.log(LW / LH), fits = [];
  for (const [t, w, d] of CITY) for (const turn of w === d ? [0] : [0, 1]) { const bw = turn ? d : w, bd = turn ? w : d, off = Math.abs(a - Math.log(bw / bd)); if (off < 0.42) fits.push({ t, turn, bw, bd, off }); }
  const h = ((Math.floor(b.x0) * 73856093) ^ (Math.floor(b.y0) * 19349663) ^ (i * 83492791)) >>> 0, pick = fits.length ? fits[h % fits.length] : { t: 'block', turn: 0, bw: 3, bd: 3 };
  const s = Math.max(5, Math.min(14, Math.min(LW / pick.bw, LH / pick.bd) * 0.94)), back = (h >> 8) & 1;
  return (b._fob = { t: pick.t, s, hy: Math.min(s, 6), rot: (pick.turn ? Math.PI / 2 : 0) + (back ? Math.PI : 0) });     // (hy: never more than 6 m a storey-unit tall)
}
// (0.37) worn down: a unit or a building darkens and reddens as its health goes, so its state is read off the thing itself
const xplLife = (r, nuke) => (nuke ? 16 : Math.min(9, 2.4 + Math.max(1.2, r) * 0.32) + Math.min(1.8, 0.45 + r * 0.07));     // (GC 0.99.13) how long an explosion's smoke lasts
const WOUND = (o) => { const f = o.maxHp > 0 ? o.hp / o.maxHp : 1; return f > 0.8 ? null : f > 0.55 ? '#dcc4b6' : f > 0.3 ? '#bd8f7e' : '#9a5d4f'; };
const TASK_LABEL = { base: 'lab.base', radio: 'lab.radio', propaganda: 'lab.prop', rescue: 'lab.rescue', arty: 'lab.artySite', jammer: 'lab.jam', spore: 'lab.spore' };
const slotCd = (m, i) => { const st = slotStats(m, i); return st ? st.cd : 0; };

// (0.47) the bastions' walls of a line or a corner, as strokes (each wall across the way it faces)
function wallsArt(ctx, walls) {
  const L = C.build.bastion.lineLen;
  for (const q of walls) { const ux = -Math.sin(q.ang), uy = Math.cos(q.ang); ctx.beginPath(); ctx.moveTo(q.x - ux * L / 2, q.y - uy * L / 2); ctx.lineTo(q.x + ux * L / 2, q.y + uy * L / 2); ctx.stroke(); }
}
const RAISE_B = { steps: 22, wall: 0.58, shadow: 0.3 };
// HOW ONE OF YOURS STANDS, THIS MOMENT (GC 0.50). The rules say where he is, how fast he is going (sim/gait.js), when he last
// fired and whether he is behind something; this picks the frame of his model that shows it.
//   on the move   walking; running when he is going fast and not shooting; walking with the rifle up when he is
//   in a fight    rifle up, and it kicks with every shot. Behind a wall, a rock or in a post he kneels to it; so does anyone
//                 just hit in the open, and two troopers in three (as before). Vanguards stand to shoot unless they have cover.
//   between shots, behind cover   down low with his head in, coming up for a look now and then
//   nothing doing  standing easy, looking about
// His stride comes from the ground he has covered, so a foot stays where it was put down; the figure is drawn far larger than
// life, so the step is as long as that figure's would be.
const UPKIT = ['bags', 'plates', 'kit', 'flag'];     // (0.72) a post's dressing from level 2 to level 5 (tools/blender/world.py up_*)
const EARTH = { grass: '#6a5440', jungle: '#54442f', ice: '#a4b0ba', desert: '#a8845a', mars: '#86452c', moon: '#76767a', city: '#66615a' };     // (0.72) the earth a crater throws up, by ground
const HAZE = [150, 164, 182];     // (0.72) the haze over the unseen by day (sRGB)
const RUN_AT = 4.6;     // metres a second: faster than this and not shooting, he runs
// (0.72, Ramzies: "enemy animations can flicker or jitter fast ... when things are too close to each other") A crowd pushes
// itself about: each one's heading and speed swing from frame to frame, so it was drawn turning back and forth and flipping
// between its walking and standing frames. What is drawn now follows them smoothly: its turn eases toward the way it faces,
// and it starts walking only once it is clearly moving and stops only once it has clearly stopped.
function easeFace(o, to) {
  if (to == null || !Number.isFinite(to)) return to;
  let f = o._rf; if (f == null || !Number.isFinite(f)) return (o._rf = to);
  let d = to - f; d -= Math.round(d / 6.283185) * 6.283185;
  return (o._rf = Math.abs(d) > 2.6 ? to : f + d * 0.22);     // (a turn of more than half round is taken at once: it has turned to face something)
}
function walking(o, sp2) { const s = (o._ms = (o._ms ?? sp2) * 0.8 + sp2 * 0.2); return (o._mov = o._mov ? s > 0.05 : s > 0.2); }
// (0.72, Ramzies: "Vanguard doesn't seem to ride in the car when they call it") Riders sit in the recon vehicle: the gunner
// stands in the bed at the gun ring, two sit in the seats, the fourth sits on the back of the bed looking out to the side.
// Places are on the model (tools/blender/vehicles.py lrv: x across, y back, z up), which is drawn 3.04 of its units long.
const LRV_SEATS = [[0, 0.62, 0.97, 0], [0.3, 0.05, 1.1, 0], [-0.3, 0.05, 1.1, 0], [0.4, 0.95, 0.97, Math.PI / 2]];
function riderFig(a, v, t, R0, tint, lod, H_) {
  const i = Math.max(0, v.seats.indexOf(a)), S = LRV_SEATS[i % 4], K = 2 / 3.04 * trueR('lrv', 8.5), f = v.face || 0, c = Math.cos(f), sn = Math.sin(f);
  const fw = (0.04 - S[1]) * K, sd = S[0] * K, gun = i === 0, aim = gun && v.aimUntil > t;
  const pose = gun ? (aim ? (t - (v.shotAt ?? -9) < 0.09 ? 'fire' : 'aim') : 'stand') : 'sit';
  return { k: H_ && !a.trooper ? 'van' : 'inf', x: v.x + fw * c + sd * sn, y: v.y + fw * sn - sd * c, r: R0, face: easeFace(a, aim ? v.aimA : f + S[3]), tint, lod, pose, up: S[2] * K - (gun ? 0 : 0.47 * R0) };
}
function allyFig(m, a, t, R0, tint, lod) {
  if (a.mounted && a.mounted.seats && !a.mounted.wreck && !a.mounted.dead) return riderFig(a, a.mounted, t, R0, tint, lod, a.type === 'H');
  const H_ = a.type === 'H', mv = a.mv || 0, moving = !a.down && mv > 0.5, shot = t - (a.shotAt ?? -99), hurt = t - (a.hurtAt ?? -99);
  const aiming = !a.down && a.aimUntil > t, fight = aiming || (!a.down && shot < 2.2), run = moving && !fight && mv > RUN_AT;
  const cyc = R0 * (run ? 2.3 : 1.35), ph = (a.gait || 0) / cyc * TAU + a.id * 1.7, st = Math.floor((((ph % TAU) + TAU) % TAU) / TAU * 8) % 8;
  let pose = null; const thr = t - (a.throwAt ?? -99);
  if (a.down) pose = 'down';
  else if (thr < 0.55) pose = thr < 0.26 ? 'throw0' : 'throw1';     // (0.72) throwing a call-in's beacon at its mark
  else if (hurt < 0.18) pose = 'hit';
  else if (moving) pose = (fight ? 'a' : run ? 'r' : 'w') + st;
  else {
    const crew = !!(a.post && C.crewCover && C.crewCover[a.post.what]);     /* (0.59) a crew at their gun stand to it: they do not duck out of sight */
    const cover = !crew && (!!a.post || inCover(m, a.x, a.y)), kick = shot < 0.09 || t - (a.bigAt ?? -99) < 0.22;
    if (fight) { const low = cover || hurt < 2.5 || (!H_ && a.id % 3 !== 0); pose = low ? (kick ? 'kfire' : 'kneel') : (kick ? 'fire' : 'aim'); }
    else if (cover && (shot < 12 || hurt < 12 || a.engaged)) pose = ((t * 0.21 + a.id * 0.37) % 1) < 0.22 ? 'peek' : 'duck';
    else { const q = (t * 0.11 + a.id * 0.61) % 1; pose = q < 0.3 ? 'n' + Math.floor(q / 0.1) : 'stand'; }
  }
  // he faces what he is shooting at for as long as he is in the fight (he used to turn away between bursts)
  const face = easeFace(a, thr < 0.55 && a.throwA != null ? a.throwA : aiming || (fight && !moving && a.aimA !== undefined) ? a.aimA : a.face);
  return { k: H_ && !a.trooper ? 'van' : 'inf', x: a.x, y: a.y, r: R0, face, tint, lod, aim: fight, pose, up: a.high || 0, tumble: a.down ? Math.PI / 2 : undefined, walk: moving ? ph : null };
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.W = 0; this.H = 0; this.dpr = 1;
    this.terrain = null; this.decal = null;
    this.fx = []; this.shake = 0; this.trauma = 0; this.hitStop = 0; this.craters = []; this.prints = []; this._fp = new Map();     // (0.58) craters, footprints
    this.launch = new Launch(this);   // bodies thrown by blasts (launch.js)
    this.cut = new CutIns();     // (the ground fight's guide, item 5) the brief cut-ins: a downed Vanguard's helmet camera (cutin.js)
    this.ov = document.createElement('canvas');
    // The screen overlay (scanlines, grain, vignette, frame corners) never changes during play, so it is its own layer over the
    // view, composited by the browser, instead of a full-screen draw every frame.
    this.ov.className = 'ovfx';
    if (canvas.parentNode) canvas.parentNode.insertBefore(this.ov, canvas.nextSibling);
    this.fog = document.createElement('canvas'); // half-resolution mask that dims the map outside what the squad can see
    this.light = new Lighting();                 // (0.38) the hour's light: the night on the ground, lights, the day's wash (light.js)
    this.labels = [];
    this.noise = null; this.noisePat = null;
    this.quality = 'high';
    this.settings = { polarity: 'white', colorblind: false, reduceFlash: false, bubbles: true };
    this.perf = { slow: 0, low: false, tier: 0 };     // (0.61.4) tier: 1 the units' true sides and the heat shimmer are off, 2 the 3D look is off
  }

  setSettings(s) { this.settings = s; }

  resize() {
    const low = this.quality === 'low' || this.perf.low;
    // (0.42) a phone draws at 1.5x its CSS pixels at most (a phone screen is 2.5-3x): far fewer pixels to fill every frame, and
    // little to see between them on a small screen
    this.dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : this.phone && this.qset !== 'high' ? 1.5 : 2);
    const w = Math.max(320, Math.round(window.innerWidth * this.dpr)), h = Math.max(240, Math.round(window.innerHeight * this.dpr));
    this.cv.width = this.W = w; this.cv.height = this.H = h;
    this._cr = null;
    if (!this.noise) {
      const n = document.createElement('canvas'); n.width = n.height = 128;
      const c = n.getContext('2d'), id = c.createImageData(128, 128);
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 255; }
      c.putImageData(id, 0, 0);
      this.noise = n;
    }
    this._buildOverlay();
  }

  // The ground as drawn: the terrain with the scorch marks on it and the hour's tint multiplied in. Kept as one canvas so a frame
  // draws the ground once instead of three full-screen passes; rebuilt only when the terrain, the decals or the tint change.
  // (0.38) wash: the hour's light baked in with it (light.js washKey): its colour in soft light, and the sun's side warmer when it
  // is low, so the day's light costs nothing a frame
  _ground(tint, wash = null) {
    const T = this.terrain;
    if (!T) return null;
    const n = T.width;
    if (!this.groundCv || this.groundCv.width !== n) { this.groundCv = document.createElement('canvas'); this.groundCv.width = this.groundCv.height = n; this.groundKey = null; }
    const key = (tint || '') + '|' + (wash ? wash.key : '');
    if (this.groundKey !== key || this.groundTerrain !== T || this.groundDecal !== this.decal) {
      const g = this.groundCv.getContext('2d');
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.drawImage(T, 0, 0);
      if (this.decal) g.drawImage(this.decal, 0, 0, n, n);
      if (tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over'; }
      if (wash) bakeWash(g, n, wash);
      this.groundKey = key; this.groundTerrain = T; this.groundDecal = this.decal; this.groundRev = (this.groundRev || 0) + 1;
    }
    return this.groundCv;
  }
  _scorch(x, y, r, black) { scorch(this.decal, x, y, r, black); if (this.groundCv && this.groundDecal === this.decal) { scorch(this.groundCv, x, y, r, black); this.groundRev = (this.groundRev || 0) + 1; } }
  _mark(x, y, r, black) { mark(this.decal, x, y, r, black); if (this.groundCv && this.groundDecal === this.decal) { mark(this.groundCv, x, y, r, black); this.groundRev = (this.groundRev || 0) + 1; } }

  _buildOverlay() {
    const { W, H, dpr } = this, ov = this.ov;
    ov.width = W; ov.height = H;
    this.fog.width = Math.ceil(W / 4); this.fog.height = Math.ceil(H / 4);
    const c = ov.getContext('2d');
    c.clearRect(0, 0, W, H);
    // (0.59) No scanlines or film grain any more: they cut through the small things on the ground (footprints, sparks, ricochets).
    // A clean modern feed: only a light darkening toward the corners.
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.55, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // Frame corners
    c.strokeStyle = `rgba(${uiRgb()},0.5)`; c.lineWidth = Math.max(1, dpr * 1.5);
    const m = 8 * dpr, l = 26 * dpr;
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      c.beginPath(); c.moveTo(x, y + l * sy); c.lineTo(x, y); c.lineTo(x + l * sx, y); c.stroke();
    }
  }

  setTerrain(cv, keepDecals = false) {
    this.terrain = cv; reliefClear();     // (0.61.2: a new map: the buildings' kept pictures go)
    if (!keepDecals || !this.decal) this.decal = makeDecals();
    if (!keepDecals) { this.fx.length = 0; this.shake = 0; this.trauma = 0; this.hitStop = 0; this.launch.clear(); this.craters.length = 0; this.prints.length = 0; this._fp.clear(); }
  }

  // (0.53.9) The effects' clock: it runs with the mission (its own seconds), so a shell in flight, an explosion or a tracer stops
  // when the game is paused and slows with it, and lands when the sim says it lands. (They ran on the wall clock: players saw a
  // mortar round fly on through a pause and vanish, then go off later.) Map animations that are no part of the fight (the radio
  // tower's waves, the ghosts, pulses) keep the wall clock.
  fxNow(m) {
    if (!m) return this._gclock || 0;
    if (m !== this._gm) { this._gm = m; this._gmt = m.t; this._gclock = this._gclock || 0; }
    const d = m.t - this._gmt;
    if (d > 0 && d < 5) this._gclock += d;
    this._gmt = m.t;
    return this._gclock;
  }
  // (Dec 2026, impact) add trauma (0 to 1) for a moment the player cares about; stop: a hit-stop, real seconds the fight
  // holds still (BEST-PRACTICES 4.7: short, for rare big moments; the longest wins when two overlap; none with SCREEN SHAKE off)
  kick(tr, stop = 0) {
    this.trauma = Math.min(1, (this.trauma || 0) + tr);
    if (stop && (this.settings.shake ?? 1) > 0) this.hitStop = Math.min(C.feel.stopMax, Math.max(this.hitStop || 0, stop));
  }
  handle(ev, wall, m) {
    const now = this.fxNow(m);
    this.launch.onEvent(ev, now);
    this.cut.onEvent(ev, m);
    const fx = this.fx;
    // (0.62.5) a full list turns effects away, but never the player's own gun or strikes: in a big fight (the list sat at 321)
    // every round of the ship gun was dropped here, so it hit and showed nothing. Those get through up to a higher ceiling.
    if (fx.length > 320 && !((ev.type === 'gun' || (ev.type === 'boom' && ev.by === 'player')) && fx.length < 520)) return;
    const flash = this.settings.reduceFlash ? 0.5 : 1;
    switch (ev.type) {
      case 'boom': {
        const black = this.settings.polarity === 'black', ecol = ev.acid ? '#b8ff6a' : ev.by === 'enemy' ? this.enemyColor(m) : ev.pod ? '#ffe600' : undefined;
        if (ev.stomp) this.shake = Math.min(8, this.shake + 3);
        const x3 = !!(VIEW.p3 && this._g3 && this._g3.fx), sd = (Math.random() * 1e6) | 0;     // (GC 0.99.13, Ramzies: "Would love more realistic explosions")
        if (x3 && ev.r >= 1.2) fx.push({ k: 'xpl', x: ev.x, y: ev.y, r: ev.r, t0: now, life: xplLife(ev.r, ev.nuke), nuke: !!ev.nuke, big: !!ev.big, seed: sd, dust: this._dustCol || '#8a7c66', a: flash });
        if (ev.nuke) {
          if (!x3) fx.push({ k: 'nuke', x: ev.x, y: ev.y, r: ev.r, t0: now, life: 2.6, a: flash });
          this.shake = Math.min(26, this.shake + 22);
          this._scorch(ev.x, ev.y, ev.r * 0.9, black); this._scorch(ev.x, ev.y, ev.r * 0.5, black);
          break;
        }
        if (ev.r >= 1.5) fx.push({ k: 'flash', x: ev.x, y: ev.y, r: Math.max(2, ev.r), t0: now, life: 0.22 + ev.r * 0.012, a: flash * (x3 ? 0.55 : 1), col: ecol, x3 });     // (in 3D: only the light it throws on the ground; the fire is the explosion's)
        if (!x3 && ev.by === 'player' && ev.r >= 3 && fx.length < 260) {
          // an orbital shell: a shockwave, debris thrown out and a slow column of smoke
          fx.push({ k: 'shock', x: ev.x, y: ev.y, r: ev.r * 2.2, t0: now, life: 0.35, a: flash });
          const n = Math.min(10, 4 + Math.round(ev.r / 2));
          for (let i = 0; i < n; i++) { const ang = Math.random() * TAU, sp = ev.r * (1.2 + Math.random() * 1.6); fx.push({ k: 'debris', x: ev.x, y: ev.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t0: now, life: 0.5 + Math.random() * 0.4 }); }
          fx.push({ k: 'smoke', x: ev.x, y: ev.y, r: ev.r * 1.3, t0: now + 0.1, life: ev.big ? 4 : 2.6, drift: (Math.random() - 0.5) * 3 });
        }
        if (ev.r >= 3.5 && !x3) fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r * 1.4, t0: now, life: 0.55, a: flash, col: ecol });
        if (ev.r >= 2.5) this._scorch(ev.x, ev.y, ev.r * (ev.r >= 6 ? 1 : 0.7), black);
        // (0.58) a crater. (0.62.10) It stays for the mission, as damage to the ground (the oldest go when there are more than craters.max); never in water
        // (GC 0.80, Ramzies: "craters ... pile needlessly up") a blast in an old crater deepens that one (a little wider, up to the
        // largest) rather than putting a new rim on top of it: a barrage leaves a few craters, not a heap of rings
        if (ev.r >= ((C.elev && C.elev.craters.minR) || 4) && !ev.acid && !(m && m.terrain && m.terrain.blocked(ev.x, ev.y))) {
          const cr = this.craters, mx = (C.elev && C.elev.craters.max) || 220, r = Math.min(14, ev.r * 0.5);
          let old = null; for (let i = cr.length - 1; i >= 0; i--) { const c = cr[i]; if ((c.x - ev.x) ** 2 + (c.y - ev.y) ** 2 < (Math.max(c.r, r) * 0.95) ** 2) { old = c; break; } }
          if (old) old.r = Math.min(14, Math.max(old.r, r) * 1.04, Math.max(old.r, r) + 0.6);
          else { cr.push({ x: ev.x, y: ev.y, r, t0: now }); if (cr.length > mx) cr.splice(0, cr.length - mx); }
        }
        if (ev.r >= 10) this.shake = Math.min(12, this.shake + ev.r * 0.35);
        if (ev.sid || ev.mine) this._strikeFx(ev, now, flash);     // (0.23) each call-in looks like what it is
        break;
      }
      case 'tracer': this._tracer(ev, now, m); break;
      case 'rock_break': if (fx.length < 330) { fx.push({ k: 'smoke', x: ev.x, y: ev.y, r: ev.r * 2.2, t0: now, life: 3, drift: 1 }); fx.push({ k: 'shock', x: ev.x, y: ev.y, r: ev.r * 2.5, t0: now, life: 0.3, a: 0.5 }); } this.shake = Math.min(10, this.shake + 2); break;     // (0.59) a big rock breaks up
      case 'ricochet': if (fx.length < 340) fx.push({ k: 'ric', x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, t0: now, life: 0.34 }); break;     // (0.58; 0.59: a little longer)
      case 'gunhit': if (fx.length < 300) { const P = BURST[ev.fac] || BURST.bots, a = Math.random() * TAU; fx.push({ k: 'burst', x: ev.x, y: ev.y, ux: Math.cos(a), uy: Math.sin(a), c1: P[0], c2: P[1], n: ev.kind === 'H' || ev.boss ? 8 : 5, r: 1.6, t0: now, life: 0.4, seed: Math.random() * 100 }); } break;     // (0.59) a ship gun round into an enemy
      case 'boss_land': this.shake = Math.min(26, this.shake + (ev.kind === 'lizards' ? 8 : 18)); break;     // (0.55.1)
      case 'beam': {
        fx.push({ k: 'beam', x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, w: ev.w, t0: now, life: 0.45, col: this.enemyColor(m) });
        const dx = ev.tx - ev.x, dy = ev.ty - ev.y, L = Math.hypot(dx, dy) || 1, black = this.settings.polarity === 'black';
        for (let d = 8; d < L; d += 9) this._scorch(ev.x + (dx / L) * d, ev.y + (dy / L) * d, 1.6, black);
        this.shake = Math.min(12, this.shake + 3);
        break;
      }
      case 'glassbeam': {      // (0.19) the Talon host glasses the plain: a beam from high above, and the ground left burnt glass
        fx.push({ k: 'gbeam', x: ev.x, y: ev.y, r: ev.r, t0: now, life: 1.1, lean: 0.2 + Math.random() * 0.15 });
        const black = this.settings.polarity === 'black';
        this._scorch(ev.x, ev.y, ev.r * 1.15, black); this._scorch(ev.x, ev.y, ev.r * 0.6, black);
        this.shake = Math.min(14, this.shake + 1.2);
        break;
      }
      case 'flyby': fx.push({ k: 'fly', x: ev.x1, y: ev.y1, x2: ev.x2, y2: ev.y2, t0: now + Math.max(0, ev.at - m.t), life: ev.dur, craft: ev.craft }); break;
      case 'callin_call': {     // (0.72) the beacon leaves his hand as he lets go, arcs over, and lands on the mark
        const tc = ev.team >= 0 && m.teams[ev.team] ? m.teams[ev.team].color : OWN.col, fly = 0.45 + Math.hypot(ev.x - ev.cx, ev.y - ev.cy) / 90;
        if (ev.cx != null && !ev.mark) fx.push({ k: 'toss', x: ev.x, y: ev.y, x0: ev.cx, y0: ev.cy, t0: now + 0.26, life: fly, col: tc });     /* (0.72: a strike too big to throw is marked with a laser instead: drawn with the Vanguard) */
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 26, t0: now + (ev.cx != null && !ev.mark ? 0.26 + fly : 0.3), life: 0.8, a: 1, col: '#ffe600' }); break;
      }
      case 'strike_call':
        // the ship paints the target: a targeting laser from the sky, brackets closing in, and a ring
        fx.push({ k: 'paint', x: ev.x, y: ev.y, t0: now, life: 1.1, a: flash });
        fx.push({ k: 'lock', x: ev.x, y: ev.y, r: 14, t0: now, life: 0.9 });
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 26, t0: now, life: 0.8, a: 1, col: '#ffe600' });
        break;
      case 'asset_new': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 14, t0: now, life: 0.7, a: 1, col: this.allyColor() }); fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 7, t0: now, life: 0.35, a: flash }); break;
      case 'asset_down':
        if (ev.why === 'killed') fx.push({ k: 'x', x: ev.x, y: ev.y, r: 7, t0: now, life: 1.4, col: '#ff4a4a' });
        else fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 10, t0: now, life: 0.6, a: 0.8, col: this.allyColor() });
        break;
      case 'mount': case 'dismount': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 24, t0: now, life: 0.8, a: 1, col: this.allyColor() }); break;
      case 'objective_done':
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 90, t0: now, life: 1.6, a: 1, col: '#7dff9b' }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 55, t0: now, life: 1.2, a: 1, col: '#ffe600' });
        break;
      case 'acid': if (fx.length < 330) { fx.push({ k: 'smoke', x: ev.x, y: ev.y, r: ev.r * 1.4, t0: now, life: 1.4, drift: 0.4 }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, t0: now, life: 0.5, a: 0.9 * flash, col: '#b6ff4a' }); } break;     // (item 7) a Molt strain bursts in acid
      case 'raid_take': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 9, t0: now, life: 0.8, a: 0.9, col: '#b48cff' }); break;     // (item 7) the Talon took something of ours
      case 'leap_land': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 4, t0: now, life: 0.3, a: 0.5 * flash, col: '#fff3d0' }); break;
      case 'kill': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: SUBTYPES[ev.kind].r * 2.2, t0: now, life: 0.3, a: 0.7, col: this.enemyColor(m) });
        // (Dec 2026, impact) the feedback ladder: a heavy down jolts the view and holds a beat; a boss down throws it
        if (ev.boss) this.kick(C.feel.boss, C.feel.stopBoss); else if (ev.kind === 'H') this.kick(C.feel.heavy, C.feel.stopHeavy);
        break;
      case 'ally_fire': fx.push({ k: 'line', x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, t0: now, life: 0.1, col: '#bfe4ff' }); break;
      case 'enemy_fire': fx.push({ k: 'line', x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, t0: now, life: 0.1, col: this.enemyColor(m) }); break;
      case 'ally_down': fx.push({ k: 'x', x: ev.x, y: ev.y, r: 7, t0: now, life: 1.6, col: '#ff4a4a' });
        if (ev.type === 'H') { this.kick(C.feel.vgDown); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 16, t0: now, life: 0.9, a: flash, col: '#ff4a4a' }); }     // (Dec 2026) one of ours: a red ring and a jolt, not an enemy's
        break;
      case 'pod_land': {
        const col = ev.type === 'H' ? '#ffe600' : this.allyColor();
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.type === 'H' ? 34 : 26, t0: now, life: 0.8, a: flash, col });
        if (ev.type === 'H') fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 18, t0: now, life: 0.5, a: flash, col: '#fff' });
        this.kick(ev.type === 'H' ? C.feel.podH : C.feel.pod);     // (Dec 2026) a pod slamming in is felt
        break;
      }
      case 'uav': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, t0: now, life: 0.9, a: 1, col: '#9dffb8' }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r * 0.6, t0: now, life: 0.7, a: 0.8, col: '#9dffb8' }); break;
      case 'infantry_order': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 36, t0: now, life: 0.9, a: 1, col: this.allyColor() }); break;
      case 'gun': {
        // The ship gun: rounds fall from above onto the aim point.
        const black = this.settings.polarity === 'black';
        for (const [gx, gy] of ev.pts) {
          // (0.61.4) more to see: each round a long bright streak down out of the sky (leaning as the shells do), and two more
          // tracers beside it that strike the ground round the mark (for show: the hit is the round's)
          const h0 = 150 + Math.random() * 70;
          fx.push({ k: 'trc', kind: 'streak', sky: true, x: gx + h0 * 0.18 + (Math.random() - 0.5) * 6, y: gy - h0, x2: gx, y2: gy, t0: now, fl: 0.09, life: 0.26, col: '#ffe9a8', w: 2.2, len: 46, hit: true, big: false, side: 'p', imp: false, d: h0 });
          if (fx.length < 420) for (let j = 0; j < 2; j++) {
            const ox = (Math.random() - 0.5) * 7, oy = (Math.random() - 0.5) * 7, h1 = 140 + Math.random() * 90, dl = 0.02 + Math.random() * 0.05;
            fx.push({ k: 'trc', kind: 'streak', sky: true, x: gx + ox + h1 * 0.18 + (Math.random() - 0.5) * 8, y: gy + oy - h1, x2: gx + ox, y2: gy + oy, t0: now + dl, fl: 0.09, life: 0.24, col: '#ffd27a', w: 1.4, len: 38, hit: false, big: false, side: 'p', imp: false, d: h1 });
          }
          if (Math.random() < 0.18) this._mark(gx, gy, 0.5, black);
        }
        break;
      }
      case 'util_land': {
        const col = ev.util === 'med' ? '#7dff9b' : ev.util === 'smoke' ? '#c8d2cc' : '#7fd8ff';
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: Math.max(8, ev.r || 8), t0: now, life: 0.9, a: 1, col });
        fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 6, t0: now, life: 0.3, a: flash, col });
        break;
      }
      case 'heal': fx.push({ k: 'line', x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, t0: now, life: 0.28, col: '#7dff9b' }); fx.push({ k: 'ring', x: ev.tx, y: ev.ty, r: 8, t0: now, life: 0.5, a: 0.9, col: '#7dff9b' }); break;
      case 'dship_arrive': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 40, t0: now, life: 0.9, a: 0.8, col: this.allyColor() }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 24, t0: now, life: 0.6, a: 0.7, col: '#cfe9ff' }); break;
      case 'dship_drop': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 10, t0: now, life: 0.5, a: 0.9, col: ev.role === 'medic' ? '#ff6a62' : ev.role === 'leader' ? '#ffd24a' : '#cfe9ff' }); break;
      case 'breach_open':
        fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 28, t0: now, life: 0.7, a: flash, col: this.enemyColor(m) }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 60, t0: now, life: 1.2, a: 1, col: this.enemyColor(m) });
        this.shake = Math.min(12, this.shake + 4); break;
      case 'breach_close':
        if (ev.destroyed) { fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 26, t0: now, life: 0.7, a: flash }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 50, t0: now, life: 0.9, a: flash }); this._scorch(ev.x, ev.y, 14, this.settings.polarity === 'black'); this.shake = Math.min(14, this.shake + 7); }
        else fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 30, t0: now, life: 0.8, a: 0.6, col: this.enemyColor(m) });
        break;
      case 'poi_down':
        fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 30, t0: now, life: 0.9, a: flash }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 55, t0: now, life: 1.0, a: flash, col: '#ffb020' });
        this.shake = Math.min(14, this.shake + 9); this._scorch(ev.x, ev.y, 18, this.settings.polarity === 'black'); break;
      case 'credit': fx.push({ k: 'text', x: ev.x, y: ev.y, text: `+${ev.amt}`, col: '#ffe27a', t0: now, life: 1.3 }); break;
      case 'crit':
        // the ship's critical hits, and any hit on a heavy's back; a few at a time, so a barrage does not bury the map in text
        if (now - (this._critAt || 0) > 0.12 && (ev.by === 'player' || (ev.f & 1))) { this._critAt = now; fx.push({ k: 'text', x: ev.x + (Math.random() - 0.5) * 3, y: ev.y - 2, text: critText(ev.f), col: ev.f & 1 ? '#ff9a4a' : ev.f & 2 ? '#fff3a0' : '#a8b4ae', t0: now, life: 0.8, small: true }); }
        break;
      case 'flare': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 22, t0: now, life: 0.7, a: 1, col: '#ff5a3a' }); break;
      case 'flare_out': fx.push({ k: 'text', x: ev.x, y: ev.y - 4, text: tr('lab.flareStopped'), col: '#7dff9b', t0: now, life: 1.4 }); break;
      case 'reinf': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 40, t0: now, life: 1.0, a: 1, col: this.enemyColor(m) }); break;
      case 'reinf_spawn': fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 8, t0: now, life: 0.4, a: flash * 0.8, col: this.enemyColor(m) }); if (ev.src === 'warp') fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 14, t0: now, life: 0.5, a: 1, col: '#e6c8ff' }); break;
      case 'drop_down': fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 24, t0: now, life: 0.6, a: flash }); fx.push({ k: 'text', x: ev.x, y: ev.y - 8, text: tr(ev.kind === 'ship' ? 'lab.dropshipDown' : 'lab.warpDown'), col: '#7dff9b', t0: now, life: 1.8 }); this.shake = Math.min(14, this.shake + 6); break;
      case 'board': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 7, t0: now, life: 0.5, a: 1, col: '#7dff9b' }); break;
      case 'infantry_pickup': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 8, t0: now, life: 0.5, a: 1, col: '#8fe0ff' }); break;     // (0.39)
      case 'wire_torn': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 8, t0: now, life: 0.6, a: 0.8, col: '#c4ccd2' }); break;
      case 'civ_down': fx.push({ k: 'x', x: ev.x, y: ev.y, r: 3, t0: now, life: 1.2, col: '#ff8080' }); break;
      case 'shuttle': fx.push({ k: 'shuttle', x: ev.x, y: ev.y, ang: ev.ang, t0: now, life: 4 }); break;
      case 'extract_landing': case 'extract_down': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 30, t0: now, life: 1, a: 1, col: '#ffe600' }); break;
      case 'base_down': fx.push({ k: 'flash', x: ev.x, y: ev.y, r: 34, t0: now, life: 0.9, a: flash }); fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 60, t0: now, life: 1.1, a: flash }); this.kick(C.feel.base, C.feel.stopBase); this._scorch(ev.x, ev.y, 30); this._scorch(ev.x, ev.y, 18); break;
      default:
    }
  }

  // One shot: a streak that flies from the shooter to the target, then a spark on a hit or a pit in the ground on a miss.
  _tracer(ev, now, m) {
    const d = Math.hypot(ev.tx - ev.x, ev.ty - ev.y) || 1;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    let kind = 'streak', col, w, flight, len = 7;
    if (ev.s === 'e') {
      col = this.enemyColor(m);
      if (ev.mortar) { kind = 'shell'; flight = ev.fl; w = 2.4; len = 10; }     // (0.54) a bombardier's shell: lobbed, it arcs up and comes down
      else if (ev.rocket) { kind = 'shell'; flight = ev.fl; w = 1.6; len = 8; col = '#ffb070'; }     // (0.54) a rocketeer's rocket: a hot dot with a smoke line
      else if (ev.melee) { kind = 'slash'; flight = 0.001; w = ev.k === 'H' ? 2.6 : 1.4; }
      else if (ev.f === 'bugs') { kind = 'glob'; w = 2; flight = cl(d / 40, 0.12, 0.6); }
      else if (ev.f === 'bots') { w = ev.k === 'H' ? 3 : ev.k === 'M' ? 1.5 : 1; flight = cl(d / 120, 0.08, 0.45); len = ev.k === 'H' ? 11 : 6; if (ev.k === 'H') kind = 'shell'; }
      else if (ev.k === 'M') { w = 1.3; flight = cl(d / 130, 0.07, 0.4); len = 6; }     // (0.40) a lizard warchief's rifle: gunfire, not a bolt
      else { kind = 'bolt'; w = 1.3; flight = cl(d / 90, 0.1, 0.5); }
    } else {
      col = ev.s === 't' ? '#a8f0ff' : '#cfe9ff';
      w = ev.big ? 2.6 : ev.s === 't' ? 1.5 : 1.1; len = ev.big ? 11 : 7;
      flight = cl(d / 170, 0.05, 0.35);
      if (ev.zap) { kind = 'zap'; flight = 0.001; w = 1.6; col = '#d6ecff'; }
      else if (ev.fl > 0) { kind = 'shell'; flight = ev.fl; }
    }
    this.fx.push({ k: 'trc', kind, x: ev.x, y: ev.y, x2: ev.tx, y2: ev.ty, t0: now, fl: flight, life: flight + 0.14, col, w, len, hit: ev.hit, big: ev.big, side: ev.s, imp: false, d, fac: m.faction.id, tall: !!ev.tall });
  }

  enemyColor(m) { return m.faction.color; }     // (the side's own: the Molt, the Foundry or the Talon; the shapes tell them apart for colour-blind eyes, and yellow is for acting now, never a side)
  allyColor() { return OWN.col; }     // (the ground fight's guide, piece 2: our side's colour, the livery's glow; calls 1 and 6)

  // ---------- main draw ----------
  // Camera transform (without screen shake). Main calls this before converting the mouse to a world position.
  updateView(cam, now) {
    const R0 = this._real, scale = (R0 ? R0.W : this.W) / cam.view;     // (GC 0.16) while the world is drawn turned, onto its own bigger sheet, the scale is still the screen's
    const camX = cam.x, camY = cam.y;     // (0.37) the view holds still: the sway that went round and round is gone (and with it, the picture moving while paused)
    // (0.19.1) the camera's point sits in the middle of the room left above the sheet (focusY: a fraction of the height)
    // tx, ty place the world on the sheet being drawn on. px, py are where the camera's point is on the SCREEN and yaw how far the
    // view is turned about it: what the pointer and the labels go by.
    this.view = { scale, tx: this.W / 2 - camX * scale, ty: this.H * (this.focusY || 0.5) - camY * scale, camX, camY, yaw: cam.yaw || 0,
      px: (R0 ? R0.W : this.W) / 2, py: R0 ? R0.H * (R0.focusY || 0.5) : this.H * (this.focusY || 0.5) };
    return this.view;
  }
  screenToWorld(cssX, cssY, cv) {
    const v = this.view; if (!v) return null;
    const now = performance.now();   // the canvas does not move between resizes: read its box at most a few times a second
    if (!this._cr || this._crCv !== cv || now - this._crT > 400) { this._cr = cv.getBoundingClientRect(); this._crCv = cv; this._crT = now; }
    const r = this._cr, k = this.W / r.width;
    if (this._g3on && this._g3) { const w = this._g3.toWorld((cssX - r.left) * k, (cssY - r.top) * k); if (w) return w; }
    const dx = (cssX - r.left) * k - v.px, dy = (cssY - r.top) * k - v.py, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    return { x: v.camX + (dx * c + dy * s) / v.scale, y: v.camY + (-dx * s + dy * c) / v.scale };
  }

  worldToScreen(x, y, cv) {
    const v = this.view; if (!v) return null;
    const r = cv.getBoundingClientRect(), k = this.W / r.width;
    if (this._g3on && this._g3) { const p = this._g3.toScreen(x, y); return { x: p[0] / k + r.left, y: p[1] / k + r.top }; }
    const dx = (x - v.camX) * v.scale, dy = (y - v.camY) * v.scale, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    return { x: (v.px + dx * c - dy * s) / k + r.left, y: (v.py + dx * s + dy * c) / k + r.top };
  }

  // (GC 0.16) THE CIRCLING VIEW. With cam.orbit set (radians a second of mission time) the view turns slowly about the camera's
  // point, as from a gunship circling the fight. The world is drawn as it always was, upright, onto a square sheet big
  // enough to cover the screen at any angle; the sheet is then laid on the screen turned; and everything read (labels, tags,
  // arrows, the reticle) is drawn after it, upright, at its turned place. Text drawn in the world is turned back upright.
  _sheet(real, cap = 0) {
    const fy = real.focusY || 0.5, S = Math.min(this._g3 ? 3072 : 4096, Math.ceil(Math.max(2 * Math.hypot(real.W / 2, real.H * Math.max(fy, 1 - fy)) + 4, this._g3 ? real.H * 2.5 : 0, this._g3 ? real.W * 1.5 : 0)));     // (through the tilted lens the far ground is further off: the sheet reaches further)
    // (0.37) the sheet is see-through (in 3D the ground's own picture lies under it) and, in 3D, smaller than it is drawn:
    // everything is drawn as if the sheet were S pixels square, onto a canvas of S * q (no more than `cap` across). The
    // drawing code knows nothing of it: the sheet's own setTransform puts the q in.
    const q = cap && S > cap ? cap / S : 1; this._wq = q;
    if (!this._wc) {
      this._wc = document.createElement('canvas'); const x = this._wc.getContext('2d'), ft = x.fillText.bind(x), st = x.strokeText.bind(x), sT = x.setTransform.bind(x);
      const up = (fn) => (text, px, py) => { const a = this.yaw || 0; if (!a) return fn(text, px, py); x.save(); x.translate(px, py); x.rotate(-a); fn(text, 0, 0); x.restore(); };
      x.fillText = up(ft); x.strokeText = up(st); this._wx = x;
      x.setTransform = (a, b, c, d, e, f) => { const k = this._wq || 1; return sT(a * k, b * k, c * k, d * k, e * k, f * k); }; x.resetTransform = () => x.setTransform(1, 0, 0, 1, 0, 0);
      // (GC 0.41) RINGS OFF THE GROUND. In 3D a circle (or an arc of one) drawn as a line on the land is not painted on the sheet:
      // it is taken here, as it is stroked, and drawn as a line of light standing just off the ground (Fx3D rings), sharp at any
      // zoom and hidden by whatever stands in front of it. Zones, ranges, hold rings and selection rings all come this way,
      // with their own colour, width and dashes. A circle that is filled is still a tint on the ground.
      { const R3 = { n: 0, pure: true, a: null }, bp = x.beginPath.bind(x), ar = x.arc.bind(x), sk = x.stroke.bind(x);
        for (const nm of ['moveTo', 'lineTo', 'rect', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'closePath', 'roundRect']) if (x[nm]) { const fn = x[nm].bind(x); x[nm] = (...a) => { R3.pure = false; return fn(...a); }; }
        x.beginPath = () => { R3.n = 0; R3.pure = true; return bp(); };
        x.arc = (cx, cy, r, a0, a1, ccw) => { R3.n++; R3.a = [cx, cy, r, a0, a1, !!ccw]; return ar(cx, cy, r, a0, a1, ccw); };
        x.stroke = (p) => { if (p) return sk(p); if (this._rings && R3.pure && R3.n === 1 && this._ringTake(x, R3.a)) return undefined; return sk(); }; }
    }
    const B = Math.round(S * q); if (this._wc.width !== B) { this._wc.width = B; this._wc.height = B; }
    return S;
  }
  // (GC 0.19) What stands up off the land, for the 3D ground: everything solid within `half` metres of the camera's point.
  // r: how wide (to what is drawn), h: how tall, n: sides.
  _blocks(m, cx, cy, half) {
    const out = [], near = (o) => Math.abs(o.x - cx) < half && Math.abs(o.y - cy) < half, add = (o, r, h, n) => { if (r > 0.4 && near(o)) out.push({ x: o.x, y: o.y, r, h, n }); };
    const sc = m.scenery, p3 = VIEW.p3;
    if (sc && !p3) {
      for (const q of sc.rocks || []) if (!q.broken && q.r >= 1.5) add(q, q.r * 0.8, Math.min(9, q.r * 0.75), 6);
      for (const t of sc.trees || []) if (!t.down) add(t, Math.max(1.2, t.r * 0.7), 3.5 + Math.min(6, t.r * 0.9), 7);
    }
    for (const p of m.posts || []) if (!p.dead && !p.ghost && p.what !== 'wire' && p.what !== 'mine' && p.what !== 'lz' && p.what !== 'bridge' && !(p3 && P3_POST[p.what]) && !(p3 && FIELD3[p.what] && VIEW.m3.has(FIELD3[p.what]))) add(p, 2.6, 2.4, 4);
    for (const b of p3 ? [] : m.bases || []) {
      if (b.destroyed) continue;
      if (b.spawners && b.spawners.length) { for (const s of b.spawners) if (!s.dead) add(s, (s.r || 6) * 0.85, Math.min(8, (s.r || 6) * 0.6), 6); }
      else add(b, (b.r || 8) * 0.7, Math.min(9, (b.r || 8) * 0.5), 6);
      if (b.turrets) for (const t of b.turrets) if (!t.dead) add(t, Math.max(1.4, (t.r || 2) * 0.9), 3, 6);
    }
    if (!p3) for (const p of m.pois || []) if (!p.done) add(p, (p.r || 12) * 0.5, Math.min(7, (p.r || 12) * 0.35), 4);
    if (!p3) for (const a of m.assets || []) if (a.kind === 'turret' && !a.dead) add(a, 1.6, 2.6, 6);
    if (out.length > 400) { out.sort((a, b) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - (b.x - cx) ** 2 - (b.y - cy) ** 2); out.length = 400; }
    return out;
  }
  // (GC 0.23) What stands on the land as a model: trees, rocks, the enemy's buildings and guns, your guns and towers, banners.
  // (GC 0.92.6) the circles of sight (as _fog cuts them: x, y, radius, where the soft edge starts) that reach the last few
  // hundredths of the sheet or past it, for the land past the sheet: the fog there is worked out on the land itself
  _eyes(m, cx, cy, L) {
    const out = this._eyl || (this._eyl = []); out.length = 0; const lo = L / 2 - L * 0.05;
    const add = (x, y, r, soft) => { if (out.length >= 64 || !(r > 0)) return; if (x - r < cx - lo || x + r > cx + lo || y - r < cy - lo || y + r > cy + lo) out.push(x, y, r, soft); };
    for (const a of m.alive) add(a.x, a.y, a.vision, 0.8);
    for (const u of m.uavs) add(u.x, u.y, u.r, 0.9);
    for (const u of m.relays || []) add(u.x, u.y, u.r, 0.85);
    return out;
  }
  _props(m, cx, cy, half, pal) {
    const out = this._p3l || (this._p3l = []); out.length = 0; const t = m.t, near = (o) => Math.abs(o.x - cx) < half && Math.abs(o.y - cy) < half;
    const sc = m.scenery, bio = m.biome.id, RC = (ROCK[bio] || ROCK.grass)[1], snow = bio === 'ice', face = (f) => Math.PI / 2 - (f || 0);
    if (sc) {
      for (const q of sc.rocks) if (!q.broken && near(q)) out.push({ k: q.spire ? 'rock:spire' : q.id % 2 ? 'rock' : 'rock:b', x: q.x, y: q.y, s: q.r * (q.spire ? 0.9 : 1), h: q.spire ? q.h : q.h * 1.15, rot: q.a, tint: RC, sink: q.r * 0.08 });
      for (const tr2 of sc.trees) if (near(tr2)) { const k = tr2.kind === 'broad' ? 'tree:leaf' : 'tree:' + tr2.kind, v = 0.82 + 0.18 * ((tr2.seed % 7) / 7); out.push({ k, x: tr2.x, y: tr2.y, s: tr2.r, rot: tr2.a, tint: snow && tr2.kind === 'pine' ? '#dfe8ee' : null, dim: v }); }
      for (const o of sc.marks) { if (!near(o)) continue; const dn = !!(o.own && (o.own.destroyed || o.own.done || o.own.dead));
        if (o.kind === 'pillar') out.push({ k: 'pillar', x: o.x, y: o.y, s: 0.6 * o.s, h: (o.broken ? 0.45 : 1) * o.h * o.s, rot: o.a, tint: RC });
        else if ((o.kind === 'banner' || o.kind === 'flag') && !dn) out.push({ k: o.kind, x: o.x, y: o.y, s: o.s, rot: o.a, tint: pal.enemy });
        else if (o.kind === 'shrooms' && VIEW.m3.has('prop_shroom')) for (const c of o.caps) out.push({ k: c.glow ? 'shroom:glow' : 'shroom', x: o.x + c.x * o.s, y: o.y + c.y * o.s, s: c.r * o.s, rot: o.a + c.x, dim: c.glow ? 1 : 0.85 + 0.15 * ((o.seed + c.x * 7) % 1) });     /* (0.72) the bugs' mushrooms stand up */
        else if (o.kind === 'ruin' && VIEW.m3.has(m.faction.id === 'lizards' ? 'prop_ruin_lizards' : 'prop_ruin_bugs')) {     /* (0.72) and the ruins: each length of wall its own block, end to end */
          let x = o.x, y = o.y; for (const g of o.segs) { const L = g.l * o.s, x2 = x + Math.cos(g.a) * L, y2 = y + Math.sin(g.a) * L; out.push({ k: m.faction.id === 'lizards' ? 'ruin:lizards' : 'ruin:bugs', x: (x + x2) / 2, y: (y + y2) / 2, s: 1.6 * o.s, l: L / 2, h: g.h * o.s * 1.4, rot: -g.a }); x = x2; y = y2; } } }
    }
    const fk = { bugs: 'hive', bots: 'fab', lizards: 'camp' }[m.faction.id] || 'fab', hit = (o) => WOUND(o), fl = (o) => t - (o.hurtAt ?? -99) < 0.1;
    // (GC 0.67) each enemy its own turret (tools/blender/enemy.py), and what it builds falls in when destroyed and lies there:
    // fall(o, dead) is how far it has fallen (0 to 1, over FALL seconds, gathering speed), or null while it stands. Whatever is
    // first seen already destroyed (a save, a strike out of sight) is seen fallen.
    const tk = VIEW.m3.has('prop_turret_' + m.faction.id) ? 'turret:' + m.faction.id : 'turret', P3 = this._g3 && this._g3.props;
    const fell = this._fell || (this._fell = new WeakMap()), up = this._up || (this._up = new WeakSet()), FALL = 1.4;
    const fall = (o, dead, k) => {
      if (!dead) { up.add(o); return null; }
      if (!P3 || !P3.hasRuin(k)) return undefined;
      let t0 = fell.get(o); if (t0 == null) { t0 = up.has(o) ? t : -99; fell.set(o, t0); }
      const f = Math.min(1, Math.max(0, (t - t0) / FALL)); return f * f;
    };
    const RUIN = '#8f8880';
    for (const p of m.fwd || []) { if (!near(p)) continue;
      if (p.kind === 'wall') { if (VIEW.m3.has('prop_fortwall')) { const b = p.build < 1 ? p.build : 1; out.push({ k: 'fortwall', x: p.x, y: p.y, l: p.r * (0.3 + 0.7 * b), s: p.pr * 1.4, h: p.dead ? 0.5 : 1.7 * (0.4 + 0.6 * b), rot: -p.rot, tint: '#4a423c', dim: p.dead ? 0.6 : 1 }); } continue; }     // (the walls before a post: the Foundry's black slab, low)
      const kk = p.kind === 'asm' ? fk : tk, f = fall(p, p.dead, kk); if (f === undefined) continue;
      if (p.kind === 'asm') { out.push({ k: kk, x: p.x, y: p.y, s: Math.max(2.2, p.r * 1.1) * (p.build < 1 ? 0.45 + 0.55 * p.build : 1), rot: face(p.face), tint: f != null ? RUIN : hit(p), flash: f == null && fl(p), fall: f }); continue; }     // (an assembler: the Foundry's fabricator, smaller)
      out.push({ k: tk, x: p.x, y: p.y, s: Math.max(1.3, p.r * 1.1) * (p.build < 1 ? 0.55 + 0.45 * p.build : 1), rot: face(p.face), tint: f != null ? RUIN : hit(p) || (tk === 'turret' ? pal.enemy : null), flash: f == null && fl(p), fall: f }); }     // (item 7) the Foundry's forward posts
    for (const b of m.bases || []) {
      if (!near(b)) continue;
      if (b.spawners) {
        if (!b.seen) continue;     // (still under its smoke)
        for (const sp of b.spawners) { const f = fall(sp, sp.dead, fk); if (f === undefined) continue; out.push({ k: fk, x: sp.x, y: sp.y, s: Math.max(2.2, sp.r * 1.35), rot: (b.id * 1.7 + sp.x) % 6.28, tint: f != null ? RUIN : hit(sp), flash: f == null && fl(sp), fall: f }); }
        for (const T of b.turrets || []) { const f = fall(T, T.dead, tk); if (f === undefined) continue; out.push({ k: tk, x: T.x, y: T.y, s: Math.max(1.3, T.r * 1.1), rot: face(T.face), tint: f != null ? RUIN : hit(T) || (tk === 'turret' ? pal.enemy : null), flash: f == null && fl(T), fall: f }); }
      } else { const k = b.cannon ? 'cannon' : b.node ? 'node' : fk, f = fall(b, b.destroyed, k); if (f === undefined) continue; out.push({ k, x: b.x, y: b.y, s: Math.max(2.2, (b.r || 8) * (b.cannon ? 0.8 : b.node ? 0.6 : 0.85)), rot: b.cannon ? face(b.face) : (b.id * 1.7) % 6.28, tint: f != null ? RUIN : hit(b, b.lastHit), fall: f }); }
    }
    // (GC 0.38) THE OBJECTIVES AND SIDE SITES, as the models made for them (tools/blender/sites.py); each only once its file has come
    { const M3 = VIEW.m3, turn = (o) => (((o.id || 1) * 2.3 + o.x * 0.01) % 6.28), put = (k, x, y, s2, rot, o) => { if (M3.has(k) && Math.abs(x - cx) < half && Math.abs(y - cy) < half) out.push({ k, x, y, s: s2, rot, tint: o ? hit(o) : null, flash: o ? fl(o) : false }); };
      if (this._g3 && this._g3.props) this._g3.props.setAccent(pal.enemy);
      for (const o of m.objectives || []) {
        if (o.type === 'nuke') put('site_silo', o.x, o.y, 14, turn(o));     // (0.52) the launch site at its true size: an apron 28 m across, not four fifths of the ground to be held (72 m, with a missile 17 m thick that hid whoever held it)
        else if (o.type === 'vip') { if (!o.picked) put('site_crash', o.x, o.y, 7.5, ((o.x * 7 + o.y) | 0) % 6.28); put('site_uplink', o.dx, o.dy, 11, Math.atan2(o.x - o.dx, o.y - o.dy)); }     // (0.52: the wreck is the size of the shuttle that flies, 16 m) (GC 0.80: the intel's uplink tower, 22 m to the top of its aerial, its terminal toward the wreck)
        else if (o.type === 'evac' && o.hx != null) {     // (GC 0.64) the shelter and the hangar are FOB Commander's own: the Emergency Operations Bunker, its door to the hangar, and a Vehicle Bay open toward it
          const a = Math.atan2(o.hy - o.sy, o.hx - o.sx), ux = Math.cos(a), uy = Math.sin(a);
          if (Math.abs(o.sx - cx) < half + 30 && Math.abs(o.sy - cy) < half + 30) out.push({ k: 'bld:eob', key: 'evac-s', x: o.sx, y: o.sy, s: 4.2, rot: Math.PI / 2 - a });
          if (Math.abs(o.hx - cx) < half + 30 && Math.abs(o.hy - cy) < half + 30) out.push({ k: 'bld:vbay', key: 'evac-h', x: o.hx + ux * 12.5, y: o.hy + uy * 12.5, s: 8.4, rot: -Math.PI / 2 - a });
        }
        else if (o.type === 'heart') {     // (item 7) the hive's heart: the brood heart grown huge; burned through, it falls in (world.js draws its fire and the creep)
          const f = fall(o, o.done, 'poi_battery_bugs');
          if (f !== undefined && M3.has('poi_battery_bugs') && Math.abs(o.x - cx) < half + 30 && Math.abs(o.y - cy) < half + 30) out.push({ k: 'poi_battery_bugs', x: o.x, y: o.y, s: o.r * 0.95, rot: turn(o), tint: f != null ? RUIN : hit(o), flash: f == null && fl(o), fall: f });
        }
        else if (o.type === 'oil') {     // (0.52) the rig is what is solid (C.solids.oil), so whoever holds the site stands outside it. (GC 0.66) It is FOB Commander's Biofuel Extractor, the same footprint as the old derrick; the derrick stands in until the base's buildings have come
          const s2 = Math.max(8, (o.r || 12) * 0.45);
          if (Math.abs(o.x - cx) < half + 30 && Math.abs(o.y - cy) < half + 30) out.push({ k: 'bld:extractor', key: 'oil' + (o.id ?? 0), x: o.x, y: o.y, s: s2, rot: turn(o) });
          if (!M3.has('bld')) put('site_derrick', o.x, o.y, s2, turn(o));
        }
      }
      { const hb = m.democharge; if (hb && (hb.state === 'landed' || hb.state === 'armed')) put('site_charge', hb.x, hb.y, 2.2, 0.6); }
      { const TB = m.terrain && m.terrain.buildings; if (TB) for (let i = 0; i < TB.length; i++) { const b = TB[i], x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; if (Math.abs(x - cx) > half + 40 || Math.abs(y - cy) > half + 40) continue; const c = cityPick(b, i); out.push({ k: 'bld:' + c.t, key: 'city' + i, x, y, s: c.s, hy: c.hy, rot: c.rot }); } }
      for (const q of m.loot || []) if (q.kind === 'wreck') put('site_wreck', q.x, q.y, Math.max(3, (q.r || 4) * 0.5), turn(q));     // (0.52) no bigger than its solid part: whoever searches it stands beside it, not inside it
      for (const sd of m.sides || []) {
        if (sd.done || sd.failed || sd.hidden) { if (sd.kind === 'radio' && sd.done) { const s2 = Math.max(5, sd.r * 0.7); if (near(sd)) out.push({ k: 'bld:comms', key: 'radio' + (sd.id ?? 0), x: sd.x, y: sd.y, s: s2 * 0.55, rot: turn(sd) }); if (!M3.has('bld')) put('side_radio', sd.x, sd.y, s2, turn(sd)); } else if (sd.kind === 'rescue' && sd.done && !sd.hidden) put('side_redoubt', sd.x, sd.y, 8, turn(sd)); continue; }
        if (sd.kind === 'radio') { const s2 = Math.max(5, sd.r * 0.7); if (near(sd)) out.push({ k: 'bld:comms', key: 'radio' + (sd.id ?? 0), x: sd.x, y: sd.y, s: s2 * 0.55, rot: turn(sd) }); if (!M3.has('bld')) put('side_radio', sd.x, sd.y, s2, turn(sd)); }     // (GC 0.64) the radio mast is FOB Commander's Comms Tower
        else if (sd.kind === 'arty') put('prop_post_arty', sd.x, sd.y, 4.4, Math.PI / 2 - (sd.face || 0));     // (GC 0.64: the abandoned field gun is the Artillery Cannon's own model)
        else if (sd.kind === 'jammer') put('side_jam_' + sd.fac, sd.x, sd.y, Math.max(4, sd.r * 0.6), turn(sd));
        else if (sd.kind === 'rescue') put('side_redoubt', sd.x, sd.y, 8, turn(sd));     // (0.52) true size: a ring of sandbags chest high, 13 m across
      }
    }
    { const pk = { bugs: ['spire', 'hive'], bots: ['node', 'fab'], lizards: ['totem', 'camp'] }[m.faction.id] || ['node', 'fab'];     // the enemy's side sites
      const PK = { spore: 'poi_spore', propaganda: 'poi_broadcast', relay: 'poi_relay', cache: 'poi_cache', battery: 'poi_battery' }, fac = m.faction.id;
      // (GC 0.67) each enemy's own: poi_relay_bugs, poi_broadcast_lizards and so on, where it has one
      const kOf = (p) => { const b = PK[p.kind]; return b && VIEW.m3.has(b + '_' + fac) ? b + '_' + fac : b && VIEW.m3.has(b) ? b : pk[(p.id || 0) % 2]; };
      for (const p of m.pois || []) { if (!near(p)) continue; const k = kOf(p), f = fall(p, p.done, k); if (f === undefined) continue; out.push({ k, x: p.x, y: p.y, s: Math.max(2.4, (p.r || 12) * 0.42), rot: ((p.id || 1) * 2.3) % 6.28, tint: f != null ? RUIN : hit(p), flash: f == null && fl(p), dim: m.visLevel(p.x, p.y) > 0 ? 1 : 0.7, fall: f }); } }
    // (GC 0.41) FIELD WORKS, as models: wire, foxholes, walls of sandbags, timber or concrete, the light bridge, the landing
    // zone's lights, a work site, mines and the shield generator. Things laid along a line are stretched to their length (l).
    { const M3 = VIEW.m3;
      for (const p of m.posts || []) {
        if (p.dead || p.ghost) continue;
        if (p.what === 'wire' && M3.has('prop_wire')) { const E = p.ends || wireEnds(p.x, p.y, p.face0 ?? p.face ?? 0), L = Math.hypot(E[1].x - E[0].x, E[1].y - E[0].y), x = (E[0].x + E[1].x) / 2, y = (E[0].y + E[1].y) / 2; if (Math.abs(x - cx) < half && Math.abs(y - cy) < half) out.push({ k: 'wire', x, y, l: L / 2, s: 2.6, h: 3.2 * (0.35 + 0.65 * (p.wireMax ? Math.max(0, p.wireHp) / p.wireMax : 1)), rot: -Math.atan2(E[1].y - E[0].y, E[1].x - E[0].x) }); }
        else if (p.what === 'foxhole' && M3.has('prop_trench')) { const S2 = p.slots || foxholeSlots(p.x, p.y, p.face0 ?? p.face ?? 0, p.cap), a = S2[0], b = S2[S2.length - 1], L = Math.hypot(b.x - a.x, b.y - a.y) + 2.4, f = p.face0 ?? p.face ?? 0; if (near(p)) out.push({ k: 'trench', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: L / 2, s: 2.0, h: 3.2, rot: S2.length > 1 ? -Math.atan2(b.y - a.y, b.x - a.x) : -(f + Math.PI / 2), tint: hit(p), flash: fl(p) }); }
        else if (p.what === 'lz' && M3.has('prop_lz') && near(p)) out.push({ k: 'lz', x: p.x, y: p.y, s: p.r || 9, h: 5 });
        else if (p.what === 'site' && near(p)) {     // (GC 0.64) the work site's warehouse and hangar are FOB Commander's own, dressed for its kind, doors to the yard between them
          const W = WORKSITE[p.siteKind] || WORKSITE.salvage, f = p.face || 0;
          if (!p.fallen) for (const [k, at, s2, rot] of [[W[0], p.wh, W[1], Math.PI / 2 - f], [W[2], p.hg, W[3], -Math.PI / 2 - f]]) if (at) out.push({ k: 'bld:' + k, key: `site${p.id}${k}`, x: at.x, y: at.y, s: s2, rot });
          if ((p.fallen || !M3.has('bld')) && M3.has('prop_worksite')) out.push({ k: 'worksite', x: p.x, y: p.y, s: Math.max(3.4, (p.r || 5) * 0.8), rot: ((p.id || 1) * 1.3) % 6.28 });
        }
        else if (p.what === 'bridge' && M3.has('prop_bridge')) { const sp = p.span || { x1: p.x - 20, y1: p.y, x2: p.x + 20, y2: p.y }, L = Math.hypot(sp.x2 - sp.x1, sp.y2 - sp.y1), x = (sp.x1 + sp.x2) / 2, y = (sp.y1 + sp.y2) / 2; if (Math.abs(x - cx) < half + L / 2 && Math.abs(y - cy) < half + L / 2) out.push({ k: 'bridge', x, y, l: L / 2, s: p.w || 20, h: 5, rot: -Math.atan2(sp.y2 - sp.y1, sp.x2 - sp.x1), up: 0.3 }); }
      }
      for (const c of m.cover || []) { if (c.post && c.post.what !== 'bastion') continue; const k = 'cover' + (c.style || 0); if (M3.has('prop_' + k) && near(c)) out.push({ k, x: c.x, y: c.y, l: c.len / 2, s: 2.4, h: 3.4, rot: -(c.ang + Math.PI / 2) }); }     // (as tall as cover has to be for troopers drawn this large)
      for (const a of m.assets || []) {
        if (a.dead) continue;
        if (a.kind === 'mines' && M3.has('prop_mine')) { for (const mn of a.mines || []) if (!mn.dead && near(mn)) out.push({ k: 'mine', x: mn.x, y: mn.y, s: 1.2 }); }
        else if (a.kind === 'shield' && M3.has('prop_shieldgen') && near(a)) out.push({ k: 'shieldgen', x: a.x, y: a.y, s: 3.8, tint: hit(a), flash: fl(a) });
      }
    }
    for (const q of m.loot || []) if (!q.done && q.kind !== 'wreck' && near(q)) out.push({ k: 'crate', x: q.x, y: q.y, s: Math.max(1.3, (q.r || 3) * 0.55), rot: ((q.id || 1) * 1.9) % 6.28 });     // what can be picked up
    for (const p of m.posts || []) { const d = P3_POST[p.what]; if (d && !p.dead && !p.ghost && near(p)) { const k = d[0] === 'post:lookout' && !VIEW.m3.has('prop_post_lookout') ? 'post:tower' : d[0], split = p.what === 'mg' && VIEW.m3.has('prop_post_mggun'); out.push({ k, x: p.x, y: p.y, s: d[1], rot: face(split ? p.face0 ?? p.face : p.face), tint: hit(p), flash: fl(p) }); if (split) out.push({ k: 'post:mggun', x: p.x, y: p.y, s: d[1], rot: face(p.face), tint: hit(p), flash: fl(p) });
      for (let i = 0; i < Math.min(4, (p.lvl || 1) - 1); i++) { const uk = UPKIT[i]; if (VIEW.m3.has('prop_up_' + uk)) out.push({ k: 'up:' + uk, as: k, x: p.x, y: p.y, s: d[1], rot: face(p.face0 ?? p.face), tint: hit(p) }); } } }     /* (0.59) the nest's bags stay as they were built; its gun turns. (0.72) What it was upgraded with lies round it, more at each level */
    for (const a of m.assets || []) if (a.kind === 'turret' && !a.dead && near(a)) out.push({ k: 'aturret', x: a.x, y: a.y, s: 1.5, rot: face(a.face), tint: hit(a), flash: fl(a) });
    // (0.72) a burrow heaving up out of the ground and open, and the earth thrown up round every crater: models, not paint
    if (VIEW.m3.has('prop_bughole')) for (const b of m.breaches) if (!b.dead && b.kind === 'hole' && near(b)) { const w = t < b.warnUntil ? Math.max(0, 1 - (b.warnUntil - t) / C.reinf.bugs.warnSec) : 1; out.push({ k: 'bughole', x: b.x, y: b.y, s: b.r * (0.35 + 0.65 * w), h: b.r * 0.9 * w + 0.05, rot: (b.id || 1) * 1.7, tint: hit(b), flash: fl(b) }); }
    // (GC 0.80) no rim models for craters any more: a crater is dug into the land itself (ground3d.js y(), from _dents) and its
    // scorched bowl and lit lip are painted on the sheet over it, so it lies on the slope where it is
    // (0.72) the enemy capital's curtain walls, keep to each outer base (they were lines painted on the ground): in two lengths
    // with a gap in the middle to go through, standing while both ends do and thrown down to a low heap once either falls
    if (VIEW.m3.has('prop_fortwall')) {
      const wt = { bugs: '#4a4a2c', bots: '#4a423c', lizards: RC }[m.faction.id] || RC;     // (item 7: the Molt's walls grown of old pale chitin, the Foundry's of black slab, the Talon's of the world's own worn stone)
      for (const o of m.objectives || []) {
        if (o.type !== 'fortress' || !o.parts) continue;
        const k = o.base;
        for (const b of o.parts) {
          if (b === k || b.seen === false) continue;
          const L = Math.hypot(b.x - k.x, b.y - k.y), ux = (b.x - k.x) / L, uy = (b.y - k.y) / L, a0 = (k.r || 24) * 0.8, a1 = L - (b.r || 14) * 0.7, run = a1 - a0;
          if (run < 8 || Math.abs((k.x + b.x) / 2 - cx) > half + L / 2 || Math.abs((k.y + b.y) / 2 - cy) > half + L / 2) continue;
          const up = !b.destroyed && !k.destroyed, gap = 4, seg = (run - gap) / 2, rot = -Math.atan2(uy, ux);
          for (let i = 0; i < 2; i++) { const d = a0 + i * (seg + gap) + seg / 2; out.push({ k: 'fortwall', x: k.x + ux * d, y: k.y + uy * d, l: seg / 2, s: 4.2, h: up ? 3.8 : 1.0, rot, tint: wt, dim: up ? 1 : 0.6 }); }
        }
      }
    }
    // (0.72) a crate called in for a build is a crate on the ground (the cargo dropship lowered it), opened, then the post going up
    // beside it: the post's own model, rising as it is put together
    if (VIEW.m3.has('prop_crate')) for (const c of m.crates || []) {
      if (!c.landed || c.used || c.dig || c.lay || !near(c)) continue;
      const { f, stage } = crateStage(m, c), d = P3_POST[c.what], r = ((c.id || 1) * 1.9) % 6.28;
      if (stage <= 1 || !d) {
        out.push({ k: 'crate', x: c.x, y: c.y, s: 1.6, rot: r });
        if (stage >= 1) out.push({ k: 'crate', x: c.x + 2.4, y: c.y + 0.9, s: 1.5, h: 0.12, rot: r + 0.35 });     // its lid, off to one side
      } else {
        out.push({ k: 'crate', x: c.x + 3.4, y: c.y + 1.6, s: 1.4, h: 0.7, rot: r });     // the emptied crate, set aside
        const g = Math.min(1, (f - 0.35) / 0.6), pk = d[0] === 'post:lookout' && !VIEW.m3.has('prop_post_lookout') ? 'post:tower' : d[0];
        out.push({ k: pk, x: c.x, y: c.y, s: d[1], h: d[1] * (0.25 + 0.75 * g), rot: face(c.face), dim: 0.7 + 0.3 * g });
      }
    }
    if (VIEW.ts) for (const u of out) { const fw = TRUE.field[u.k]; if (fw) { u.s = fw[0]; u.h = fw[1] * (u.k === 'wire' ? u.h / 3.2 : 1); continue; } const q = TRUE.prop[u.as || u.k]; if (!q) continue; const k = q[0] ? q[0] : q[1] / (u.s || 1); u.s *= k; if (u.h) u.h *= k; if (u.sink) u.sink *= k; }     // (scale test) at their own size
    return out;
  }
  // A circle being stroked on the sheet, taken for the 3D picture instead: true if it was (so the stroke is left out).
  _ringTake(x, a) {
    const st = x.strokeStyle, V = this._ringV; if (typeof st !== 'string' || !V || this._rings.length >= 420) return false;
    const M = x.getTransform(), q = this._wq || 1, k = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) / (q * V.scale), r = a[2] * k;
    if (!(r >= 2.5) || !(x.globalAlpha > 0.02) || x.lineWidth * k > 1.2) return false;     // (a dot or a small mark stays where it is; so does a broad soft band)
    const sx = M.a * a[0] + M.c * a[1] + M.e, sy = M.b * a[0] + M.d * a[1] + M.f, rot = Math.atan2(M.b, M.a), d = x.getLineDash();
    let a0 = a[3] + rot, a1 = a[4] + rot; if (a[5]) { const t = a0; a0 = a1; a1 = t; }
    let span = a1 - a0; if (Math.abs(a[4] - a[3]) >= Math.PI * 2 - 1e-3) span = Math.PI * 2; else { span %= Math.PI * 2; if (span < 0) span += Math.PI * 2; }
    this._rings.push({ x: (sx / q - V.tx) / V.scale, y: (sy / q - V.ty) / V.scale, r, a0, span, w: Math.max(0.05, x.lineWidth * k), col: st, al: x.globalAlpha, on: d.length ? d[0] * k : 0, gap: d.length ? (d[1] ?? d[0]) * k : 0, off: (x.lineDashOffset || 0) * k });
    return true;
  }
  pass(m, cam) {
    const u = cam.orbit ? Math.max(0, Math.min(1, m.t / (m.limitSec || 1800))) * 2 - 1 : 0;
    cam.yaw = (cam.yaw0 || 0) + (cam.orbit ? u * PASS.swing : 0);     /* (0.72: the player's own turn, whether or not the ship passes over) */ cam.passTilt = cam.orbit ? PASS.low + (PASS.high - PASS.low) * (1 - u * u) : 0; this.yaw = cam.yaw;
  }
  draw(m, cam, ui) {
    if (this._real) { const r = this._real; this.ctx = r.ctx; this.W = r.W; this.H = r.H; this.focusY = r.focusY; this._real = null; }     // (a frame that threw half way: put the screen back)
    // (0.37) ONE PASS. The ship is in low orbit and crosses over the fight once in the mission's time: it comes up on one
    // side, is nearest overhead half way through, and goes down the other. So the view swings slowly and steadily one way
    // (never round in a circle) and looks most steeply down in the middle. It runs on the mission's clock: paused, it is still.
    this.pass(m, cam);
    // (GC 0.18) the land in 3D, when the camera asks for it and the machine can do it; without it, the turned sheet of 0.16
    if (cam.g3d && this._g3 === undefined) { try { this._g3 = new Ground3D(cam.livery); } catch (err) { console.warn('3D ground unavailable', err); this._g3 = null; } }
    const g3 = cam.g3d ? this._g3 : null; this._g3on = false; VIEW.p3 = !!(g3 && g3.props); { const RL = this._rl || (this._rl = []); RL.length = 0; this._rings = g3 && g3.fx ? RL : null; } VIEW.sh = !!(g3 && g3.units);     // (0.52) in 3D the sun's own shadows, always: at low quality their map is smaller, but the old drawn shadows never come back beside models     // (GC 0.38) sh: the sun throws real shadows this frame
    if (g3 && g3.gun && g3.at) { const dx = g3.gun.x - g3.at.camX, dy = g3.gun.z - g3.at.camY, l = Math.hypot(dx, dy); if (l > 1) { VIEW.sky.x = dx / l; VIEW.sky.y = dy / l; } }     // (GC 0.80) which way the ship hangs, for what comes down from it
    const U3 = this._u3 || (this._u3 = []); U3.length = 0; const u3 = g3 && g3.units ? U3 : null;
    const D3 = this._d3 || (this._d3 = []), S3 = this._s3l || (this._s3l = []), B3 = this._b3 || (this._b3 = []); D3.length = S3.length = B3.length = 0; { const F3 = this._f3l || (this._f3l = []), FB = this._fbl || (this._fbl = []), CH = this._chl || (this._chl = []); F3.length = FB.length = CH.length = 0; const on = g3 && g3.fx; this._f3 = on ? F3 : null; this._fb3 = on ? FB : null; this._ch3 = on ? CH : null; }     /* (GC 0.99.13) the flames, an explosion's fire and what it throws */ this._s3 = u3 ? S3 : null; const X3 = this._x3l || (this._x3l = []); X3.length = 0; this._x3 = u3 && g3.fx ? X3 : null; VIEW.air = u3; VIEW.drops = u3 ? D3 : null; const T3 = this._t3l || (this._t3l = []), O3 = this._o3l || (this._o3l = []), DM3 = this._dm3l || (this._dm3l = []); T3.length = O3.length = DM3.length = 0; this._t3 = this._x3 ? T3 : null; this._o3 = this._x3 ? O3 : null; this._dm3 = this._x3 ? DM3 : null; const SM3 = this._sm3l || (this._sm3l = []); SM3.length = 0; this._sm3 = this._x3 ? SM3 : null; VIEW.fx3 = this._x3 ? { orbs: O3, bolts: T3, puffs: SM3 } : null;     // (GC 0.25) the troops' fire, what is lobbed, the shields     // (GC 0.22) what falls, the ship's shells, the strobes     // (GC 0.20) who stands up in 3D this frame, and is not drawn on the sheet
    let real = null;
    if (cam.yaw || g3) { real = { ctx: this.ctx, W: this.W, H: this.H, focusY: this.focusY }; const S = this._sheet(real, g3 ? (this.quality === 'low' || this.perf.low ? 1536 : 2048) : 0); this._real = real; this.ctx = this._wx; this.W = S; this.H = S; this.focusY = 0.5; }
    let ctx = this.ctx, W = this.W, H = this.H;
    const now = ui.now, t = m.t;
    // (0.62.10) how big things are drawn by the height of their ground (relief.js elevK): elev.size either way of the middle
    { const T = m.terrain, K = C.elev ? C.elev.size : 0; setElev(T && K ? (x, y) => 1 + K * (T.height(x, y) - 0.5) * 2 : null); }
    let v = this.updateView(cam, now);
    const scale = v.scale;
    let ox = 0, oy = 0;
    // (Dec 2026, impact; BEST-PRACTICES 4.1 to 4.3) trauma shake: trauma runs 0 to 1 and fades by C.feel.decay a second; the
    // shake is its square (a small hit barely moves the view, a base going up throws it), from smooth noise, as a share of
    // the ground on screen so it looks the same at every zoom. It moves the 3D camera itself (the old shake moved only the
    // 2D marks), with a twitch of its turn. Older calls still add to this.shake: it is read here as trauma. SCREEN SHAKE scales it.
    this._roll = 0;
    { const F = C.feel, rt = performance.now() / 1000, dtR = Math.min(0.1, Math.max(0, rt - (this._shT ?? rt))); this._shT = rt;
      if (this.shake > 0) { this.trauma = Math.min(1, (this.trauma || 0) + this.shake / F.legacy); this.shake = 0; }
      this.trauma = Math.max(0, (this.trauma || 0) - dtR * F.decay);
      const sk = (this.settings.shake ?? 1) * this.trauma * this.trauma;
      if (sk > 0.001) {
        const n = (a, b) => Math.sin(rt * a + b) * 0.6 + Math.sin(rt * a * 2.13 + b * 1.7) * 0.4;
        if (cam.g3d && this._g3) { const span = this.W / Math.max(1e-6, scale); v = { ...v, camX: v.camX + n(31, 1.3) * sk * span * F.move, camY: v.camY + n(29, 4.1) * sk * span * F.move }; this._roll = n(23, 7.7) * sk * F.roll; }
        else { ox = n(37, 2.2) * sk * F.px * this.dpr; oy = n(33, 5.4) * sk * F.px * this.dpr; }
      } }
    const tx = v.tx + ox, ty = v.ty + oy;
    this._dtx = tx; this._dty = ty; this._ringV = { scale, tx, ty };
    // where a world point is on the SCREEN (turned with the view). Both take the point's x and y.
    const yc = Math.cos(cam.yaw), ys = Math.sin(cam.yaw), ppx = v.px + ox, ppy = v.py + oy;
    const g3p = (x, y) => (g3p.x === x && g3p.y === y ? g3p.s : (g3p.x = x, g3p.y = y, g3p.s = g3.toScreen(x, y)));     // (asked for x then y of the same point: worked out once)
    const w2sx = g3 ? (x, y) => g3p(x, y)[0] : (x, y) => ppx + (x - v.camX) * scale * yc - (y - v.camY) * scale * ys, w2sy = g3 ? (x, y) => g3p(x, y)[1] : (x, y) => ppy + (x - v.camX) * scale * ys + (y - v.camY) * scale * yc;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (g3) ctx.clearRect(0, 0, W, H); else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }     // (0.37) in 3D the sheet is see-through: the ground's own picture lies under it
    ctx.setTransform(scale, 0, 0, scale, tx, ty);
    // (0.38) the hour's light (light.js): its wash baked into the ground, the lights in view, and the night on the ground with them
    // carved out of it (only the ground: every unit, building and label is drawn over it, so nothing is harder to see)
    const lit = this.settings.lighting !== false, lowFx = this.quality === 'low' || this.perf.low, hq = Math.round(todAt(m) * 4) / 4;
    let amb = lit ? ambient(todAt(m)) : null; this._dark = amb ? amb.dark || 0 : 0;
    this._sun = amb && amb.sun ? { lx: amb.sun.lx, ly: amb.sun.ly, k: Math.max(0.25, 1 - amb.dark * 1.7) } : null;     // (0.62.10) for what is lit on the ground afterwards (craters)
    // (0.55) IN 3D THE HOUR'S DARK IS ALL IN ONE PLACE. The ground's picture used to be dyed with the hour's tint (dark blue at night)
    // and then the night's mask laid over it: a torch could cut the mask away but not the dye, so its beam lit nothing that
    // could be seen, and the models (never dyed) stood out bright. Now the tint's colour goes on the 3D sun and sky (so the land
    // and the models wear the same hue), and its darkness goes into the mask, which the land and the models both read: where no
    // light falls the picture is as dark as it was; where one does, the ground and whoever stands in it show in full.
    let tintCol = skyTint(hq).col; this._hue = null;
    if (g3 && tintCol) { const mm = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(tintCol);
      if (mm) { const r = +mm[1], g = +mm[2], b = +mm[3], lum = Math.max(r, g, b, 1) / 255; this._hue = [r / 255 / lum, g / 255 / lum, b / 255 / lum]; tintCol = null;
        if (amb && lum < 0.999) { const d1 = 1 - lum * (1 - amb.dark), kk = amb.dark / Math.max(0.001, d1); amb = { ...amb, dark: d1, col: amb.col.map((c) => c * kk) }; this._dark = d1; } } }
    this._ambN = amb && amb.dark > 0.005 ? [amb.col[0], amb.col[1], amb.col[2], amb.dark] : null;     // (GC 0.92.6) the night's dark, for the land past the sheet
    this._layers(ctx, scale, W, H, tx, ty, tintCol, lit ? washKey(hq) : null, !!g3);   // the tint (and the wash) move in quarter-hour steps
    if (amb) this.light.collect(m, this.fx, this.fxNow(m), { x0: -tx / scale, y0: -ty / scale, x1: (W - tx) / scale, y1: (H - ty) / scale }, this.settings, amb);

    // Everything the squad cannot see is dimmed, so what they can see reads as a bright pool around them. (0.38) At night the fog's
    // mask goes into the night's, and the two are laid on together.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._fog(ctx, m, scale, tx, ty, amb && amb.dark > 0.005 ? (fog) => this.light.shade(ctx, W, H, scale, tx, ty, amb, fog) : null);
    ctx.setTransform(scale, 0, 0, scale, tx, ty);

    const px = (n) => n / scale; // pixels -> meters
    // (0.56) what is on screen, in metres, with a margin: units and effects outside it are not drawn
    const vb = this._vb = { x0: -tx / scale - 30, y0: -ty / scale - 30, x1: (W - tx) / scale + 30, y1: (H - ty) / scale + 30 };
    const onScr = (x, y, r = 0) => x + r >= vb.x0 && x - r <= vb.x1 && y + r >= vb.y0 && y - r <= vb.y1;
    const pal = { ally: this.allyColor(), enemy: this.enemyColor(m) };
    drawAoEdge(ctx, m, px, -tx / scale, -ty / scale, (W - tx) / scale, (H - ty) / scale);
    const labels = this.labels; labels.length = 0;
    const hideUi = document.body.classList.contains('hide-ui');     // (0.54) Hide UI: no outlines, rings or health bars either
    quietDashes(ctx, hideUi ? 1 : (C.rings && C.rings.dash != null ? C.rings.dash : 0)); VIEW.loud = !!ui.placing;     // (0.52, from Orbital Fury 0.62.24/25) a dashed line is the player's own mark or a red warning, or it is not drawn
    const nm = (i0) => { for (let i = i0; i < labels.length; i++) labels[i].nm = true; };     // (0.54) names of buildings and enemies: hidden unless Settings > Show names, or selected / under the aim
    const aim = ui.aim;
    VIEW.quiet = !!ui.placing; VIEW.squad = !!(m.infantry && (m.infantry.sel >= 0 || m.infantry.sel === -2 || (m.infantry.multi && m.infantry.multi.length)));     // (0.61.5)
    this._namesFor = [ui.sel, aim].filter((o) => o && Number.isFinite(o.x) && Number.isFinite(o.y));
    ctx.lineJoin = 'round';

    // Fire, gas, Stun and smoke on the ground, then the UAV circles
    drawZones(ctx, m, now, px);
    drawAcidPools(ctx, m, now, px);     // (0.55) the elder husk's spray
    drawUavs(ctx, m, now, px, labels, scale);

    // The extraction pad and its dropship
    drawExtraction(ctx, m, now, px, labels, scale);

    // Cover at the sites the squad holds, and the citadel's walls
    { const r3 = this.settings.relief3d; setFlat((cam.g3d && !!this._g3) || r3 === 'off' || this.quality === 'low' || this.perf.low || (r3 !== 'on' && (this.perf.tier >= 2 || (this.phone && this.qset !== 'high')))); } reliefFrame(now); this.flat3d = isFlat();     // (0.61) the slight 3D look (render/relief.js)
    drawCover(ctx, m, px);
    if (!(VIEW.p3 && VIEW.m3.has('prop_fortwall'))) drawCitadelWalls(ctx, m, pal.enemy, px);
    // Bases: always known from orbit.
    const sqBase = m.squad.base, tgBs = infantryTargets(m), nm0 = labels.length;
    for (const T of m.fwd || []) {     // (item 7) the Foundry's forward posts: a base's turret, put up where a war party stopped (flat; in 3D a model)
      const R = Math.max(T.r, px(5));
      if (T.kind === 'wall') { if (!VIEW.p3) { const c = Math.cos(T.rot) * T.r, s = Math.sin(T.rot) * T.r; ctx.strokeStyle = T.dead ? 'rgba(40,40,40,0.6)' : '#4a423c'; ctx.lineWidth = Math.max(px(3), T.pr * 2); ctx.beginPath(); ctx.moveTo(T.x - c, T.y - s); ctx.lineTo(T.x + c, T.y + s); ctx.stroke(); } continue; }     // (the walls before a post)
      if (T.dead) { ctx.fillStyle = 'rgba(30,30,30,0.7)'; ctx.beginPath(); ctx.arc(T.x, T.y, R, 0, TAU); ctx.fill(); continue; }
      if (T.kind === 'asm') { if (!VIEW.p3) { ctx.fillStyle = pal.enemy; ctx.globalAlpha = 0.85; ctx.fillRect(T.x - R * 0.8, T.y - R * 0.8, R * 1.6, R * 1.6); ctx.globalAlpha = 1; } }     // (an assembler, flat: a block)
      else if (!VIEW.p3) raise(ctx, T, T.x, T.y, R * 2.6, R * 0.7, (c) => drawTurretArt(c, T.x, T.y, T.face || 0, R * (T.build < 1 ? 0.55 + 0.45 * T.build : 1), pal.enemy, px, t - (T.hurtAt ?? -99) < 0.1, t - (T.firedAt ?? -9)), { ...RAISE_B, live: true, sig: Math.round((T.face || 0) * 12) * 4 + (t - (T.hurtAt ?? -99) < 0.1 ? 1 : 0) + (t - (T.firedAt ?? -9) < 0.12 ? 2 : 0) + Math.round(T.build * 8) * 64 });
      if (T.build < 1 && !hideUi) { ctx.strokeStyle = 'rgba(255,120,80,0.8)'; ctx.lineWidth = px(2.4); ctx.beginPath(); ctx.arc(T.x, T.y, R * 1.6, -Math.PI / 2, -Math.PI / 2 + TAU * T.build); ctx.stroke(); }     // going up
    }
    for (const b of m.bases) {
      const r = Math.max(b.r || C.bases.radius, px(9));
      if (b.destroyed) { drawBaseRuin(ctx, b, now, px); continue; }
      const inZ = m.inZone(b.x, b.y, 0);
      // (0.49) a cluster: under smoke until it is seen (its place is known, not its layout), then each spawner on its own
      if (b.spawners) {
        if (!b.seen) {
          for (let k = 0; k < 5; k++) {
            const a = b.id * 1.7 + k * 1.26 + now * 0.08, rr = r * (0.45 + 0.12 * k), sx = b.x + Math.cos(a) * r * 0.45, sy = b.y + Math.sin(a * 1.3) * r * 0.4;
            ctx.fillStyle = `rgba(120,124,118,${0.16 + 0.04 * Math.sin(now * 0.7 + k)})`; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, TAU); ctx.fill();
          }
          // (0.52: no dashed ring round a base)
          labels.push({ x: b.x, y: b.y, dy: -r * scale * 1.3 - 4, text: tr('lab.hidden'), col: 'rgba(255,150,130,0.75)' });
        } else {
          for (const sp of b.spawners) {
            const sb = { ...b, x: sp.x, y: sp.y, r: Math.max(sp.r * 1.5, px(6)), hp: sp.hp, maxHp: sp.maxHp, spawners: undefined };
            if (sp.dead) { drawBaseRuin(ctx, sb, now, px); continue; }
            if (!VIEW.p3) raise(ctx, sp, sb.x, sb.y, sb.r * 1.7, sb.r * 0.42, (c) => drawBaseArt(c, sb, m.faction.id, pal.enemy, inZ, now, px), { ...RAISE_B, live: true, sig: inZ ? 1 : 0 });
            if (!VIEW.p3) drawDamage(ctx, sp.x, sp.y, sb.r, sp.hp / sp.maxHp, (b.id || 1) * 7 + b.spawners.indexOf(sp), now, px);     // (0.52) its damage shows on it: no bar (in 3D the model darkens, smokes and burns)
            if (t - (sp.hurtAt ?? -99) < 0.12) { ctx.strokeStyle = '#fff'; ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(sp.x, sp.y, sb.r * 1.1, 0, TAU); ctx.stroke(); }
            if (sp.maxShield && sp.shield > 0) {      // (0.55) the lizards' light shield: a bubble that flares when hit
              const f = sp.shield / sp.maxShield, hit = t - (sp.shieldAt ?? -9) < 0.15, R = sb.r * 1.55;
              if (this._dm3) this._dm3.push({ x: sp.x, y: sp.y, r: R * 1.05, k: (hit ? 0.9 : 0.25) + 0.3 * f }); else {
              ctx.fillStyle = `rgba(150,200,255,${(hit ? 0.2 : 0.05) + 0.06 * f})`; ctx.beginPath(); ctx.arc(sp.x, sp.y, R, 0, TAU); ctx.fill();
              ctx.strokeStyle = `rgba(190,225,255,${hit ? 0.95 : 0.3 + 0.4 * f})`; ctx.lineWidth = px(hit ? 2 : 1.2); ctx.beginPath(); ctx.arc(sp.x, sp.y, R, 0, TAU); ctx.stroke(); }
              // (0.52: no bar for the shield either; the bubble fades as it weakens)
            }
          }
          for (const T of b.turrets || []) {      // (0.55) a bot base's turrets
            const R = Math.max(T.r, px(5));
            if (T.dead) { ctx.fillStyle = 'rgba(30,30,30,0.7)'; ctx.beginPath(); ctx.arc(T.x, T.y, R, 0, TAU); ctx.fill(); continue; }
            if (!VIEW.p3) raise(ctx, T, T.x, T.y, R * 2.6, R * 0.7, (c) => drawTurretArt(c, T.x, T.y, T.face || 0, R, pal.enemy, px, t - (T.hurtAt ?? -99) < 0.1, t - (T.firedAt ?? -9)), { ...RAISE_B, live: true, sig: Math.round((T.face || 0) * 12) * 4 + (t - (T.hurtAt ?? -99) < 0.1 ? 1 : 0) + (t - (T.firedAt ?? -9) < 0.12 ? 2 : 0) });
            if (!VIEW.p3) drawDamage(ctx, T.x, T.y, R * 1.2, T.hp / T.maxHp, (b.id || 1) * 13 + (Number(T.id) || 0), now, px);
          }
        }
        if (tgBs.has(b) && !hideUi) this._bracket(ctx, b.x, b.y, r * 1.5, px(1.8), pal.ally);
        if (b === sqBase && !b.fortress) labels.push({ x: b.x, y: b.y, dy: -r * scale * 1.3 - 16, text: tr('lab.base'), col: 'rgba(215,230,220,0.9)' });
        continue;
      }
      if (VIEW.p3) { /* (GC 0.23) the building stands up as a model */ }
      else if (b.cannon) raise(ctx, b, b.x, b.y, b.r * 2.4, b.r * 0.5, (c) => drawCannonArt(c, b, pal.enemy, now, px, t), { ...RAISE_B, live: true });
      else if (b.node) raise(ctx, b, b.x, b.y, b.r * 1.8, b.r * 0.5, (c) => drawNodeArt(c, b, pal.enemy, now, px), { ...RAISE_B, live: true });
      else raise(ctx, b, b.x, b.y, b.r * 1.7, b.r * 0.42, (c) => drawBaseArt(c, b, m.faction.id, pal.enemy, inZ, now, px), { ...RAISE_B, live: true, sig: inZ ? 1 : 0 });
      if (t - (b.lastHit ?? -99) < 0.12) { ctx.strokeStyle = '#fff'; ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(b.x, b.y, r * 1.1, 0, TAU); ctx.stroke(); }
      if (tgBs.has(b) && !hideUi) this._bracket(ctx, b.x, b.y, r * 1.5, px(1.8), pal.ally);
      if (b.cannon && !b.destroyed) labels.push({ x: b.x, y: b.y, dy: -r * scale * 1.3 - 18, text: tr('lab.cannon'), col: pal.enemy, pri: 2 });
      if (b === sqBase && !b.fortress && !b.cannon) labels.push({ x: b.x, y: b.y, dy: -r * scale * 1.3 - 4, text: tr('lab.base'), col: 'rgba(215,230,220,0.9)' });
      if (!VIEW.p3 && b.maxHp > 0) drawDamage(ctx, b.x, b.y, r, b.hp / b.maxHp, b.id || 1, now, px);     // (0.52) a base, cannon or node shows its damage on itself: no bar
    }

    nm(nm0);
    const nm1 = labels.length;
    drawPois(ctx, m, now, px, labels, scale, pal);
    drawSides(ctx, m, now, px, labels, scale);
    drawArty(ctx, m, now, px, labels, scale);
    drawPosts(ctx, m, now, px, labels, scale, ui.sel || null);
    nm(nm1);
    drawCrates(ctx, m, now, px, labels);
    drawMarks(ctx, m, now, px, labels, scale);
    drawBeacons(ctx, m, now, px, labels, scale, ui.placing === 'infantry');
    drawHoles(ctx, m, now, px, labels, scale, pal);
    drawObjectives(ctx, m, now, px, labels, scale, pal);
    drawEvac(ctx, m, now, px, labels, scale);
    { const l0 = VIEW.loud; VIEW.loud = true; drawSquadOrders(ctx, m, now, px, labels, scale, pal); VIEW.loud = l0; }     // (orders are what the player asked to see)

    // Inbound strikes, drops and warnings, and laser beams
    const outl = !!(this.settings && this.settings.showBlasts); setShowBlasts(outl);
    { const l0 = VIEW.loud; VIEW.loud = true; drawMarkers(ctx, m, now, px, labels, scale, outl); VIEW.loud = l0; }     // (the player's own strikes and pods coming down)
    for (const bm of m.beams) {
      if (t < bm.start) continue;
      if (skyBolt(bm.cx, bm.cy, 700, bm.width * 0.9, '#ffb040', 0.7)) { skyBolt(bm.cx, bm.cy, 700, Math.max(0.4, bm.width * 0.25), '#ffffff', 1); VIEW.fx3.orbs.push({ x: bm.cx, y: bm.cy, up: 0.4, r: bm.width * 0.6, col: '#fff0a0', k: 0.9 }); }     // (GC 0.80) in 3D the ship's beam stands up into the sky
      const r = Math.max(bm.width / 2, px(5));
      const g = ctx.createRadialGradient(bm.cx, bm.cy, 0, bm.cx, bm.cy, r * 3);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,240,150,0.7)'); g.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bm.cx, bm.cy, r * 3, 0, TAU); ctx.fill();
      if (!VIEW.fx3) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = px(2); ctx.beginPath(); ctx.moveTo(bm.cx, bm.cy); ctx.lineTo(bm.cx, bm.cy - px(H)); ctx.stroke(); }
    }

    // Enemies: what the squad can see (full) or the player can see a little beyond that (fainter). A dark halo keeps
    // them readable on any biome.
    const fid = m.faction.id;
    stirScenery(m, now, vb, this.fx);     // (0.59) grass pushed aside, ripples where anyone wades
    this.groundSize = SIZE; updatePresence(this, m, now);
    drawSceneryGround(ctx, m, now, px, scale, vb);     // (0.59) rocks, grass, the enemy's marks on the ground
    drawPresence(ctx, this, m, now, px, vb, true);      // (0.59) the bugs' scent
    this._prints(ctx, m, now, px, onScr);     // (0.58) craters and footprints, under everyone
    drawRadar(ctx, m, now, px, pal.enemy);
    // (0.56) level of detail: an ordinary enemy can be drawn as a dot with a halo, all of them in four paths (seen and half-seen,
    // halo and body) instead of its full body; the hurt flash still shows. (0.58.2) Only when a crowd is on screen: at the normal
    // zoom every enemy is at its least size, so the old size test turned all of them into dots. Lights go to dots past a few
    // hundred on screen, mediums past twice that (half those when the frame rate has dropped).
    let nOn = 0;
    for (const e of m.enemies) if (!e.dead && e.vis > 0 && !e.boss && !e.sub && onScr(e.x, e.y, 8)) nOn++;
    const flat = isFlat(), wallE = shadeHex(pal.enemy, 0.34), wallA = shadeHex(pal.ally, 0.36);
    setRelief(!flat);
    let nAll = nOn; for (const a of m.alive) if (!a.dead && !a.inside && onScr(a.x, a.y, 6)) nAll++;
    const fine = !flat && nAll <= 60 && !(this.perf.tier >= 1);
    if (fine) setRelief(2);
    const crowd = this.perf.low ? 150 : 300, dotKinds = u3 ? '' : nOn > crowd * 2 ? 'LM' : nOn > crowd ? 'L' : '', lod0 = [], lod1 = [], hot = [];
    // (GC 0.33) in 3D: which sizes are drawn as their lighter models, by how small they are on the screen and how crowded the field is
    const KU = VIEW.ts ? TRUE.foe : 1, pxU = VIEW.ts ? () => 0 : px;     // (pixel test) at true scale nothing is held to a size in pixels
    const farLv = (k) => (scale < 4 * k || nOn > 400 / k ? 3 : scale < 7.5 * k || nOn > 160 / k ? 2 : scale < 9.5 * k || nOn > 90 / k ? 1 : 0);
    { const L0 = this._farL ?? farLv(1), up = farLv(0.9), down = farLv(1.1); this._farL = up > L0 ? up : down < L0 ? down : L0; }     // (0.72) a margin each way: no swapping models to and fro at the line
    const far3 = !u3 ? '' : ['', 'L', 'LM', 'LMH'][this._farL];
    for (const e of m.enemies) {
      if (e.dead || e.vis <= 0) continue;
      if (!onScr(e.x, e.y, e.boss ? e.r * 4 : 8)) continue;
      if (!e.boss && !e.sub) {
        const er = enemyR(e, SUBTYPES[e.kind], px);
        if (!u3 && dotKinds && dotKinds.includes(e.kind)) { (e.vis >= 2 ? lod1 : lod0).push(e, er); if (t - e.hurtAt < 0.06) hot.push(e, er); continue; }
      }
      ctx.globalAlpha = e.vis >= 2 ? 1 : 0.6;
      // (0.61) a slight 3D: its shadow as long as it is tall, a dark side under it, the body drawn a little up from its feet
      let up = 0;
      if (!e.boss && !flat) {
        const sr = enemyR(e, SUBTYPES[e.kind], px), eh = sr * (e.kind === 'H' ? 0.62 : e.kind === 'M' ? 0.5 : 0.4);
        if (fine) {     // few enough on screen: true sides, whatever its shape
          unitShadow(ctx, e.x, e.y, sr, eh, e.vis >= 2 ? 1 : 0.6);
          raiseUnit(ctx, eh, wallE, (c) => drawEnemyBody(c, e, fid, sr, pal.enemy, now, px, t - e.hurtAt < 0.06));
          ctx.globalAlpha = 1; continue;
        }
        up = liftUnit(ctx, e.x, e.y, sr, eh, wallE, e.vis >= 2 ? 1 : 0.6);
      }
      else if (VIEW.sh) { /* (GC 0.38) in 3D with the sun's own shadows: no drawn one */ }
      else if (!e.boss) { const sr = enemyR(e, SUBTYPES[e.kind], px); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(e.x + sr * 0.4, e.y + sr * 0.5, sr * 0.7, sr * 0.38, 0, 0, TAU); ctx.fill(); }     // (0.59) its shadow (0.58.2: a flat one under its feet, not a disc behind it)
      else { const sr = e.r * 1.5; ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(e.x + sr * 0.5, e.y + sr * 0.4, sr * 1.1, sr * 0.8, 0, 0, TAU); ctx.fill(); }
      if (e.boss) {
        const br = bossR(e, px), body = (q) => drawBossBody(ctx, q, fid, br, pal.enemy, now, px, t - e.hurtAt < 0.06, t);
        if (u3) {     // (GC 0.35) in 3D it arrives as itself: the Molt's and the Talon's climb out of the ground, the Foundry's comes down onto it; the cracks and dust stay on the land
          const arr = arriving(e, t), k = arr && e.arriveUntil > e.arriveAt ? Math.max(0, Math.min(1, (t - e.arriveAt) / (e.arriveUntil - e.arriveAt))) : 1, rise = k < 1 ? (fid === 'bots' ? (1 - k) ** 2 * 90 : -(1 - k) * br * 2.4) : 0;
          if (arr) drawBossArrival(ctx, e, fid, br, pal.enemy, now, px, t, () => {});
          u3.push({ k: fid + ':boss', alt: fid + ':H', atk: e.aimUntil > t, x: e.x, y: e.y, r: (VIEW.ts ? e.r * 1.5 * KU : br) * 1.15, face: e.face, tint: WOUND(e), flash: t - e.hurtAt < 0.1, dim: e.vis >= 2 ? 1 : 0.6, walk: (e.vx || 0) ** 2 + (e.vy || 0) ** 2 > 0.1 ? t * 5 + e.id : null , up: rise });
        }
        else if (arriving(e, t)) drawBossArrival(ctx, e, fid, br, pal.enemy, now, px, t, body);     // (0.55.1) its arrival
        else if (flat) body(e);
        else raiseUnit(ctx, br * 0.34, wallE, (c) => drawBossBody(c, e, fid, br, pal.enemy, now, px, t - e.hurtAt < 0.06, t));
      }
      else if (u3) { if ((e.atk || 0) > (e._pa ?? 0) + 0.15) e._at = t; e._pa = e.atk || 0;     // (GC 0.31) its attack timer has just been wound again: it has just struck
        u3.push({ k: fid + ':' + (e.fly ? 'fly' : e.sub || e.v || e.kind), alt: fid + ':' + e.kind, lod: far3.includes(e.kind), jump: !!e.air, atk: t - (e._at ?? -9) < 0.3, x: e.x, y: e.y, r: enemyR(e, SUBTYPES[e.kind], pxU) * 1.25 * KU * (e.look ? e.look.s : 1), face: easeFace(e, e.face), tint: WOUND(e) || strainTint(e), flash: t - e.hurtAt < 0.1, dim: e.vis >= 2 ? 1 : 0.6, up: e.air ? e.air * 4 : e.fly ? C.strain.fly.up + Math.sin(t * 2.3 + e.id) * C.strain.fly.bob : 0, walk: e.fly || (!e.air && walking(e, (e.vx || 0) ** 2 + (e.vy || 0) ** 2)) ? t * (fid === 'bugs' ? 15 : 10) + e.id : null }); }     // (item 7: a flier up in the air, its wings always beating)
      else drawEnemyBody(ctx, e, fid, enemyR(e, SUBTYPES[e.kind], px), pal.enemy, now, px, t - e.hurtAt < 0.06);
      if (up) dropUnit(ctx, up);
      ctx.globalAlpha = 1;
    }
    for (const [L, al] of [[lod0, 0.6], [lod1, 1]]) {
      if (!L.length) continue;
      ctx.globalAlpha = al;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath();
      for (let i = 0; i < L.length; i += 2) { const e = L[i], r = L[i + 1] * 1.25; ctx.moveTo(e.x + r, e.y); ctx.arc(e.x, e.y, r, 0, TAU); }
      ctx.fill();
      ctx.fillStyle = pal.enemy; ctx.beginPath();
      for (let i = 0; i < L.length; i += 2) { const e = L[i], r = L[i + 1] * (e.kind === 'H' ? 0.85 : 0.7); ctx.moveTo(e.x + r, e.y); ctx.arc(e.x, e.y, r, 0, TAU); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (hot.length) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let i = 0; i < hot.length; i += 2) { const e = hot[i], r = hot[i + 1] * 0.7; ctx.moveTo(e.x + r, e.y); ctx.arc(e.x, e.y, r, 0, TAU); } ctx.fill(); }
    const nm2 = labels.length;
    if (!hideUi) drawEnemyExtras(ctx, m, now, px, labels, scale, pal, vb);
    nm(nm2);
    // (0.54) rockets and mortar shells in the air: a ring where each will land, filling as it comes down
    for (const s of m.bossShells || []) {
      if ((!s.mortar && !s.rocket) || !(this.settings && this.settings.showBlasts)) continue;     // (0.58: only with Show blast areas)
      const f = Math.max(0, Math.min(1, 1 - (s.at - m.t) / (s.mortar ? C.variants.lizards.flight : C.variants.bots.flight)));
      ctx.fillStyle = `rgba(255,120,60,${0.05 + 0.18 * f})`; ctx.strokeStyle = `rgba(255,150,70,${0.45 + 0.4 * f})`; ctx.lineWidth = px(s.mortar ? 1.5 : 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.splash, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // (0.58) a grenade on the ground, blinking faster as its fuse runs out, with the ring it will clear
    for (const s of m.shells) {
      if (!s.gren || t < s.land || !onScr(s.x, s.y, 8)) continue;
      const left = Math.max(0, s.at - t), f = 1 - Math.min(1, left / Math.max(0.1, s.at - s.land)), blink = Math.sin(now * (8 + 22 * f)) > 0;
      if (this.settings && this.settings.showBlasts) { ctx.strokeStyle = `rgba(255,170,60,${0.25 + 0.45 * f})`; ctx.lineWidth = px(1.2); ctx.setLineDash([px(3), px(3)]); ctx.beginPath(); ctx.arc(s.x, s.y, s.splash, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = '#2f3a2c'; ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.45, px(2.6)), 0, TAU); ctx.fill();
      if (blink) { ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.2, px(1.3)), 0, TAU); ctx.fill(); }
    }
    drawRevealed(ctx, m, now, px, pal.enemy);
    drawFlares(ctx, m, now, px, labels, scale, pal);

    // (GC 0.80, Ramzies: "Seaf units just appear, they should parachute down") Infantry coming down under their canopies: in 3D each
    // hangs from his risers under an open canopy; flat, a canopy seen from above with him a dot under it
    for (const c of m.chutes || []) {
      if (t < c.t0) continue; const q = chuteAt(c, t); if (!onScr(q.x, q.y, 12)) continue;
      if (u3) { const r3 = VIEW.ts ? TRUE.man : Math.max(1.9, px(5)) * 1.1; u3.push({ k: 'inf', x: q.x, y: q.y, r: r3, face: c.face + Math.sin(t * 0.9 + c.face) * 0.4, tint: null, lod: false, pose: 'hang', up: q.h }); if (VIEW.drops) VIEW.drops.push({ x: q.x, y: q.y, man: true, h: q.h, open: q.open, tint: '#c9c3ad' }); continue; }
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(q.x + q.h * 0.2, q.y + q.h * 0.15, 1.2 + 2 * q.open, 0, TAU); ctx.fill();
      if (q.open > 0) { ctx.fillStyle = 'rgba(214,208,186,0.92)'; ctx.beginPath(); ctx.arc(q.x, q.y - q.h * 0.3, Math.max(px(4), 3.2) * q.open, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(60,60,52,0.8)'; ctx.lineWidth = px(1); ctx.stroke(); }
      ctx.fillStyle = pal.ally; ctx.beginPath(); ctx.arc(q.x, q.y - q.h * 0.3 + px(5), Math.max(px(2.2), 0.9), 0, TAU); ctx.fill();
    }
    // Allies: blue infrared strobes. Vanguards wear a ring in their group's color; Infantry wear their squad's color and a role mark.
    const infantryMulti = squadsInUse(m) > 1 || m.infantry.sel >= 0;
    for (const a of m.alive) {
      if (a.dead || a.inside) continue;               // (inside a building: hidden; selecting it shows them)
      if (!onScr(a.x, a.y, 6)) continue;              // (0.56)
      const H_ = a.type === 'H', tm = H_ ? m.teams[a.team] : null;
      const phase = this.settings.reduceFlash ? ((now + a.id * 0.13) % 2) / 2 : ((now + (a.id % 5) * 0.07) % 1);
      const on = this.settings.reduceFlash ? phase < 0.15 : phase < 0.18;
      const r = Math.max(H_ ? 2.6 : 1.9, px(H_ ? 7 : 5)) * elevK(a.x, a.y);     // (0.62.10) sized by the ground he stands on
      const r3 = VIEW.ts ? TRUE.man : r;     // (pixel test) his size as a model: his own, when things are at true scale
      if (on && !hideUi && u3) B3.push({ x: a.x, y: a.y, h: r3 * (VIEW.ts ? 1.6 : H_ ? 1.95 : 1.7) + (a.high || 0), r: (H_ ? 0.34 : 0.28) * (VIEW.ts ? 0.6 : 1) });     // (in 3D the strobe is a point of light on his back, not a ring on the ground)
      else if (on && !hideUi) {   // the IR strobe on the backpack flashes a ring
        ctx.strokeStyle = pal.ally; ctx.lineWidth = px(1.2); ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.arc(a.x, a.y, r * 2.1, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      let up = 0;
      if (fine) {     // (0.61)
        unitShadow(ctx, a.x, a.y, r, r * (H_ ? 0.5 : 0.42));
        raiseUnit(ctx, r * (H_ ? 0.5 : 0.42), wallA, (c) => drawAllyBody(c, a, r, pal.ally, tm ? tm.color : null, on, now, px, t));
      }
      else if (!flat) up = liftUnit(ctx, a.x, a.y, r, r * (H_ ? 0.5 : 0.42), wallA);
      else if (!VIEW.sh) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(a.x + r * 0.45, a.y + r * 0.35, r * 0.95, r * 0.7, 0, 0, TAU); ctx.fill(); }     // (0.59) its shadow
      if (!fine && u3 && a.mech && a.mech.hp > 0 && VIEW.m3.has('veh_mech')) { const mr = trueR('mech', r3 * 1.9), mv = (a.mv || 0) > 0.5; u3.push({ k: 'mech', x: a.x, y: a.y, r: mr, face: easeFace(a, a.aimUntil > t ? a.aimA : a.face), flash: t - (a.hurtAt ?? -9) < 0.1, walk: mv ? (a.gait || 0) / (mr * 1.2) * TAU : null, atk: !mv && t - (a.shotAt ?? -9) < 0.07 }); }     /* (0.72) the walker's stride is its own: a foot stays where it is put down (a cycle carries it 1.2 of its size); its guns run back as they fire */     // (GC 0.41) in a mech suit: the suit is what is seen
      else if (!fine) { if (u3) u3.push(allyFig(m, a, t, VIEW.ts ? r3 : r3 * (H_ ? 1.25 : 1.1), null, far3 !== ''));     /* (piece 2: the model wears the livery, never a side colour) */ else drawAllyBody(ctx, a, r, pal.ally, tm ? tm.color : null, on, now, px, t); }
      if (t - (a.markAt ?? -9) < 2.2 && a.markX != null) {     // (0.72) marking a strike too big to throw: his laser on the ground, flickering, held while the ship lines up (callSec)
        const fk = 0.6 + 0.4 * Math.sin(now * 40 + a.id);
        if (this._t3) this._t3.push({ x: a.x, y: a.y, x2: a.markX, y2: a.markY, w: Math.max(px(1.8), 0.07) * (0.8 + 0.3 * fk), col: '#ff3a2a', up: VIEW.ts ? 1.35 : 3.4, up2: 0.15 });
        else { ctx.strokeStyle = `rgba(255,58,42,${0.5 + 0.4 * fk})`; ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.markX, a.markY); ctx.stroke(); }
        if (this._o3) this._o3.push({ x: a.markX, y: a.markY, up: 0.15, r: Math.max(px(3), 0.2) * (0.8 + 0.3 * fk), col: '#ff3a2a' });
      }
      if (up) dropUnit(ctx, up);
      if (t - a.hurtAt < 0.1 && !hideUi) { ctx.strokeStyle = '#ff6a6a'; ctx.lineWidth = px(1.5); ctx.beginPath(); ctx.arc(a.x, a.y, r * 1.3, 0, TAU); ctx.stroke(); }
      if (H_ && !hideUi && u3) { /* in 3D he wears his team's colour himself: no ring */ }
      else if (H_ && !hideUi) { ctx.strokeStyle = tm ? tm.color : '#e8f6ff'; ctx.globalAlpha = 0.8; ctx.lineWidth = px(1.3); ctx.beginPath(); ctx.arc(a.x, a.y, r * 1.55, 0, TAU); ctx.stroke(); }
      else if (!hideUi) drawInfantryMark(ctx, m, a, r * 0.8, px, infantryMulti, on);
      ctx.globalAlpha = 1;
    }

    drawSceneryHigh(ctx, m, now, px, scale, vb);     // (0.59) canopies, banners and pillars over the units
    drawPresence(ctx, this, m, now, px, vb, false);   // (0.59) the lizards' heat haze, the bots' smoke
    this.launch.draw(ctx, m, this.fxNow(m), px, pal, fid);   // bodies in the air: above every unit on the ground (0.53.9: on the mission clock, so they stop in a pause)
    drawAssets(ctx, m, now, px, labels, scale, pal);
    drawPings(ctx, m, now, px, labels, scale);

    // Drop pods on their way down: Vanguards in yellow, Infantry in blue.
    for (const p of m.pods) {
      const left = Math.max(0, p.landAt - t);
      const total = p.start ? C.vanguards.initialDropSec : p.type === 'H' ? C.vanguards.dropDelaySec : C.infantry.dropDelaySec;
      const f = Math.min(1, left / total), col = pal.ally;
      if (u3) {     // in 3D it comes down under a parachute; only its countdown is written
        const tm = p.type === 'H' ? m.teams[p.team] : null; D3.push({ x: p.x, y: p.y, f, tint: null, big: p.type !== 'H' });
        labels.push({ x: p.x, y: p.y, dy: 42, text: `${p.type === 'H' ? (tm ? m.slotTag(tm) : tr('lab.vanguard')) : `Infantry x${p.n}`} ${Math.ceil(left)}S`, col: tm ? tm.color : col, pri: 1 });
        continue;
      }
      ctx.strokeStyle = col;
      if (p.type === 'H') {     // (0.61.5) a Vanguard's pod: a beacon where it will land, no zones (it is theirs, not the player's)
        const bl = 0.5 + 0.5 * Math.sin(now * 8 + p.x);
        ctx.fillStyle = col; ctx.globalAlpha = 0.35 + 0.5 * bl; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(px(3), 0.7), 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.25 * (1 - bl); ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(px(3), 0.7) * (1.5 + 2 * bl), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (!VIEW.quiet) {     // the player's own Infantry drop: one small ring
        ctx.lineWidth = px(1.6); ctx.setLineDash([px(5), px(5)]); ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      ctx.lineWidth = px(2.5); ctx.beginPath(); ctx.moveTo(p.x, p.y - 160 * f); ctx.lineTo(p.x, p.y - 8); ctx.stroke();
      const tm = p.type === 'H' ? m.teams[p.team] : null;
      labels.push({ x: p.x, y: p.y, dy: 42, text: `${p.type === 'H' ? (tm ? m.slotTag(tm) : tr('lab.vanguard')) : `Infantry x${p.n}`} ${Math.ceil(left)}S`, col: tm ? tm.color : col , pri: 1 });
    }

    drawDropships(ctx, m, now, px, labels, scale, pal);
    drawExtractionDropship(ctx, m, now, px);     // (0.53.5: over the pad's walls)
    drawMedevac(ctx, m, now, px, labels);     // (item 2) where the team's order has it going, and the transport's dropship for the wounded
    drawMotherGround(ctx, m, now, labels, scale);
    drawDrops(ctx, m, now, px, labels, scale, pal);
    drawSupply(ctx, m, now, px, labels, scale, (team) => (m.teams[team] ? m.teams[team].color : '#9dffb8'));
    VIEW.loud = true;     // (0.52) from here on it is the player's own marks: a line being drawn, the aim
    if (ui.draw) drawStroke(ctx, m, now, px, labels, scale, ui.draw);

    // (0.22) The plan made in the pause: each order, build, drop and call where it will go, numbered in the order they go out
    if (ui.plan && ui.plan.length) this._plan(ctx, m, ui.plan, now, px, labels, scale, pal);
    // Placement ghost (0.22: what will be there, before it is placed): a building drawn see-through, a light bridge's span, an Infantry
    // drop's size and the squad it joins, who will build it; red where it cannot go. ui.ghost: where it is (the cursor, or on a
    // touch screen where it was put); the aim otherwise.
    const gp = ui.placing ? ui.ghost || ui.aim : null;
    if (gp) this._ghost(ctx, m, ui.placing, gp, now, px, labels, scale, pal, ui.snap, ui);

    // Effects, and the player's orbital shells coming down (0.40: and the nuke on its way from the launch site)
    this._icbm(ctx, m, now, px);
    this._incoming(ctx, m, now, px);
    this._effects(ctx, this.fxNow(m), px);     // (0.53.9: on the mission's clock)
    drawMotherSky(ctx, m, now, px, labels, scale);
    drawGunSky(ctx, m, now, px);     // (0.53.5) the mothership over the defence gun, over everything on the ground
    // (0.38) the lights' colour over everything, then the hour's wash
    // (0.37) WHAT THE AIM IS ON, AND WHAT IS PICKED: its name and its health, under the name. This is where a unit's health is
    // read now (there are no bars beside units): point at a thing, or pick it. A building that is badly hit smokes.
    if (!hideUi) for (const at of this._namesFor) {
      let best = null, bd = 2.5, kind = '', br = 2;
      const see = (o, r, k) => { const d = Math.hypot(o.x - at.x, o.y - at.y) - r; if (d < bd) { bd = d; best = o; kind = k; br = r; } };
      for (const e of m.enemies) if (!e.dead && !e.boss && e.vis >= 1) see(e, e.r || 1.5, 'e');
      for (const a of m.alive) if (!a.dead) see(a, a.r || 1.2, 'a');
      for (const a of m.infantryAlive || []) if (!a.dead) see(a, a.r || 1.2, 'a');
      for (const b of m.bases || []) if (!b.destroyed) { for (const sp of b.spawners || []) if (!sp.dead) see(sp, sp.r || 5, 's'); for (const T of b.turrets || []) if (!T.dead) see(T, T.r || 2, 's'); }
      for (const p of m.posts || []) if (!p.dead && !p.ghost) see(p, p.r || 2.5, 'p');
      if (!best || !(best.maxHp > 0)) continue;
      const f = Math.max(0, Math.min(1, best.hp / best.maxHp)), foe = kind === 'e' || kind === 's', col = foe ? pal.enemy : pal.ally, bar = { f, col: foe ? '#ff4a4a' : f > 0.35 ? '#7dff9b' : '#ff4a4a', h: 3 };
      const has = labels.find((l) => Math.abs(l.x - best.x) < 1.5 && Math.abs(l.y - best.y) < 1.5 && (l.nm || l.bars));
      if (has) { if (!has.bars) has.bars = [bar]; continue; }
      const name = kind === 'e' ? tr(`kind.${m.faction.id}.${best.sub || best.v || best.kind}`) : kind === 'a' ? String(best.name || best.code || '').toUpperCase() : '';
      labels.push({ x: best.x, y: best.y, dy: -br * scale * 1.5 - 8, text: name || `${Math.round(f * 100)}%`, col, pri: 3, bars: [bar] });
    }
    if (this._sm3) {
      // (0.55) top: how tall the model stands, so the smoke and the fire come off its roof and are not lost inside it
      const smoke = (o, r, top = r) => { if (!(o.maxHp > 0) || o.hp > o.maxHp * 0.55 || m.visLevel(o.x, o.y) <= 0) return;     /* (GC 0.99.13: not over what the squad cannot see) */ const bad = o.hp < o.maxHp * 0.3, n = bad ? 3 : 2;     // (0.52) under about half it smokes; under a third the smoke is black and it burns
        const id = Number.isFinite(Number(o.id)) ? Number(o.id) : o.x * 0.61 + o.y * 0.37;     // (0.49.1) a base turret's id is text ('3.t0'): as a number it was NaN, the puff had no age, and the 3D frame died on it
        for (let k = 0; k < n; k++) { const q = ((t * (bad ? 0.5 : 0.36) + k / n + id * 0.37) % 1 + 1) % 1; this._sm3.push({ x: o.x + Math.sin(id * 3.1 + k * 2.4) * r * 0.3 + q * 1.5, y: o.y + Math.cos(id * 1.7 + k) * r * 0.3, r: r * (0.35 + 0.7 * q), up: top * 0.85 + q * (bad ? 11 : 8), p: 0.15 + q * 0.85, col: bad ? '#2c2c2c' : '#4a4e4a', seed: Math.round(id * 7 + k) }); }
        if (bad && this._f3) for (let k = 0; k < 2; k++) { const a = id * 2.3 + k * 3.1, d = r * (0.15 + 0.25 * k); this._f3.push({ x: o.x + Math.sin(a) * d, y: o.y + Math.cos(a) * d, up: top * 0.72, r: Math.min(3.2, Math.max(0.9, r * 0.4)) * (k ? 0.75 : 1), k: 1, seed: id + k * 5 }); } };     // (GC 0.99.13) it burns: tongues of fire on its roof (they were glowing balls)
      const hx = W / scale / 2, nearC = (o) => Math.abs(o.x - v.camX) < hx && Math.abs(o.y - v.camY) < hx;
      for (const b of m.bases || []) if (!b.destroyed) { for (const sp of b.spawners || []) if (!sp.dead && nearC(sp)) smoke(sp, sp.r || 5, (sp.r || 5) * 1.5); for (const T of b.turrets || []) if (!T.dead && nearC(T)) smoke(T, (T.r || 2) * 1.2, (T.r || 2) * 1.3); }
      for (const p of m.posts || []) if (!p.dead && !p.ghost && nearC(p)) smoke(p, 2.4, 2.6);
      for (const b of m.bases || []) if (!b.destroyed && !b.spawners && nearC(b)) smoke(b, (b.r || 8) * 0.5, (b.r || 8) * 0.6);     // (0.52) a cannon, a node or a single base
      for (const q of m.pois || []) if (!q.done && nearC(q)) smoke(q, (q.r || 12) * 0.3, (q.r || 12) * 0.5);     // and the enemy's side sites
    }
    if (amb) this.light.glow(ctx, amb, lowFx);

    // ---- screen space ----
    if (real) {     // lay the turned world on the screen
      const wc = this._wc, S = this.W; this.ctx = real.ctx; this.W = real.W; this.H = real.H; this.focusY = real.focusY; this._real = null; ctx = this.ctx; W = this.W; H = this.H;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      if (g3) { const t0 = performance.now(); g3.frame({ sheet: wc, S, scale, camX: v.camX, camY: v.camY, yaw: cam.yaw + (this._roll || 0), tilt: cam.tilt || cam.passTilt, W, H, fy: this.focusY || 0.5, sun: this._sun, hue: this._hue, height: (x, y) => m.terrain.height(x, y), terrain: m.terrain, blocks: this._blocks(m, v.camX, v.camY, S / scale / 2), props: VIEW.p3 ? this._props(m, v.camX, v.camY, S / scale / 2, pal) : null, lit: 1, dark: this._dark > 0.005 ? this.light.mask : this.fog, haze: null, outN: this._ambN, ao: [m.ao.cx, m.ao.cy, m.ao.R || m.ao.size / 2], eyes: this._eyes(m, v.camX, v.camY, S / scale),     /* (0.92.4, Ramzies: "move the fog of war back to dark fog") */ /* (0.52) the models take the night from the same mask as the ground, light by light: not one dimmer for all of them */ dents: this._dents(v.camX, v.camY, S / scale / 2 + 20), units: U3, drops: D3, shells: S3, strobes: B3, blasts: X3, bolts: T3, orbs: O3, domes: DM3, puffs: SM3, fires: this._f3, fireballs: this._fb3, chunks: this._ch3, hot: cam.sight === 'whot' || cam.sight === 'bhot', pixel: cam.pixel || 0, gunUp: VIEW.ts ? 1.4 : 3.6, rings: this._rings, sight: cam.sight, topo: !!cam.topo, det: ({ ice: 0.45, city: 0.6, desert: 0.8, moon: 0.85 })[m.biome.id] ?? 1, land: LAND[m.biome.id] ?? 8, biome: m.biome.id, ter: m.terrain, scans: !(this.quality === 'low' || this.perf.low), ground: this.groundCv, groundRev: this.groundRev || 0, size: SIZE, post: !(this.quality === 'low' || this.perf.low), ssao: !(this.quality === 'low' || this.perf.low), shadows: VIEW.sh, shadowRes: this.quality === 'low' || this.perf.low ? 1024 : (this.perf.tier || 0) >= 1 ? 2048 : 4096 });
        if (!g3.sighted) ctx.filter = cam.sight === 'whot' ? 'grayscale(1) brightness(1.3) contrast(1.15)' : cam.sight === 'bhot' ? 'grayscale(1) brightness(1.3) invert(1) contrast(1.12)' : 'none';     // (only where the graphics card could not put the sight on itself)
        const tc = performance.now(); ctx.drawImage(g3.cv, 0, 0); ctx.filter = 'none'; this._g3on = true; const t1 = performance.now(); this.t3 = (this.t3 || 0) + (t1 - t0 - (this.t3 || 0)) * 0.08; this.t3c = (this.t3c || 0) + (t1 - tc - (this.t3c || 0)) * 0.08; }     // (GC 0.80.1) t3c: the finished 3D picture copied onto the screen's canvas     // (the sight: infrared white-hot, black-hot, or plain colour)
      else { ctx.translate(v.px, v.py); ctx.rotate(cam.yaw); ctx.drawImage(wc, -S / 2, -S / 2); }
    }
    try { this.cut.frame(this._g3on ? g3 : null, m, cam.livery, !!this.settings.reduceFlash); } catch (err) { this.cut.stop(); console.warn('cut-in', err); }     // (item 5) after the copy: the helmet camera's picture goes into its own frame
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._drawLabels(ctx, w2sx, w2sy);
    // a selection box being dragged round Infantry troopers
    if (ui.box) {
      const b = ui.box, d = this.dpr, x = Math.min(b.x0, b.x1) * d, y = Math.min(b.y0, b.y1) * d, w = Math.abs(b.x1 - b.x0) * d, h = Math.abs(b.y1 - b.y0) * d;
      ctx.fillStyle = 'rgba(255,230,0,0.08)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 1.5 * d; ctx.setLineDash([6 * d, 4 * d]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    }
    this._tags(ctx, m, w2sx, w2sy, scale, now);
    this._edgeArrows(ctx, m, w2sx, w2sy, scale, { cam });
    if (aim && ui.armed) this._reticle(ctx, m, aim, w2sx(aim.x, aim.y), w2sy(aim.x, aim.y), scale, now, ui);     // (only with a weapon armed: otherwise the cursor selects)
    this._post(ctx);
  }

  // (0.22) The squad a build or a drop goes to: the one picked, the nearest of those picked, or the nearest of all.
  _builder(m, x, y) {
    const sf = m.infantry;
    let L = sf.sel >= 0 ? [sf.squads[sf.sel]] : sf.multi && sf.multi.length ? sf.multi.map((i) => sf.squads[i]) : sf.sel === -2 ? [] : sf.squads;
    L = L.filter((q) => q && q.n > 0);
    let b = null, bd = Infinity;
    for (const q of L) { const d = Math.hypot(q.cx - x, q.cy - y); if (d < bd) { bd = d; b = q; } }
    return b ? { q: b, d: bd } : null;
  }
  _ghost(ctx, m, k, at, now, px, labels, scale, pal, snapFn, ui = {}) {
    const bc = k === 'infantry' || k === 'pickup' ? beaconAt(m, at.x, at.y) : null;     // over a lit drop beacon: it snaps there
    const sp = (bc && !bc.post ? bc : null) || (snapFn && k !== 'infantry' && k !== 'pickup' && !k.startsWith('build:') ? snapFn(at.x, at.y) : at);
    let ax = sp.x, ay = sp.y;
    const bk = k.startsWith('build:') ? k.slice(6) : null;
    let ok = true, why = '', text = '', gr = 0;
    const pulse = 0.55 + 0.45 * Math.sin(now * 6);
    if (bk) {
      const lvl = Math.max(1, buildLevel(m.kit, bk)), st = buildStats(bk, lvl), cost = m.buildPrice(bk, lvl);     // (the price now: 10% more for each one, 0.62.13)
      if (!buildLevel(m.kit, bk)) { ok = false; why = tr('deny.locked'); }
      else if (m.wallet.bal < cost) { ok = false; why = tr('deny.funds'); }
      if (bk === 'bridge') {
        // the span across the water at the spot (worked out again only when the ghost moves a few metres)
        const key = `${Math.round(ax / 3)},${Math.round(ay / 3)}`;
        if (this._gSpanKey !== key) { this._gSpanKey = key; const near = this._builder(m, ax, ay); this._gSpan = m.terrain.findSpan(ax, ay, st.span, near ? near.q.cx : m.hx, near ? near.q.cy : m.hy); }
        const span = this._gSpan;
        if (ok && !m.inSight(ax, ay)) { ok = false; why = tr('deny.nosight'); }
        if (ok && !span) { ok = false; why = tr('deny.nospan'); }
        if (span) {
          ctx.save(); ctx.globalAlpha = ok ? 0.55 : 0.35;
          postArt(ctx, { what: 'bridge', x: (span.x1 + span.x2) / 2, y: (span.y1 + span.y2) / 2, span, w: st.w, face: Math.atan2(span.y2 - span.y1, span.x2 - span.x1), hurtAt: -99, r: 4 }, now, px, m.t);
          ctx.restore();
        }
        text = ok ? tr('lab.ghost.bridge', { s: C.build.bridge.dropSec, cr: cost }) : why;
      } else {
        if (ok && (!m.terrain.isLand(ax, ay) || m.terrain.blocked(ax, ay))) { ok = false; why = tr('deny.water'); }
        // (0.39) which way it faces (turned, or away from the landing), wire carried on from a free end near the cursor, and the
        // bastions' ring or line
        let face = Number.isFinite(ui.pface) ? ui.pface : Math.atan2(ay - m.hy, ax - m.hx), snapAt = null;
        const dig = bk === 'foxhole' ? m.digPlan(ax, ay) : null;     // (0.28: a foxhole the size of the squads that dig it)
        // (0.47) wire and foxholes carry on from a free end near the cursor, sections planned in the pause included
        if (chains(bk)) { const w = chainPlan(m, bk, ax, ay, face, { size: dig ? dig.size : undefined, extra: planChain(ui.plan, bk) }); ax = w.x; ay = w.y; face = w.face; snapAt = w.snap; }
        const shp = bk === 'bastion' ? wallShape(ui.pshape) : undefined, line = !!shp;     // (0.47: a line or a corner)
        if (ok && onEnemy(m, ax, ay, buildFoot(bk, lvl, shp))) { ok = false; why = tr('deny.onbase'); }     // (0.40)
        const R = bk === 'bastion' ? buildStats('bastion', lvl).R : C.build.r;
        const reach = bk === 'sam' || bk === 'tower' ? uavStats(m.kit.uav).r : bk === 'mg' ? 46 : 0;
        if (reach) { ctx.strokeStyle = 'rgba(255,230,0,0.4)'; ctx.lineWidth = px(1.2); ctx.setLineDash([px(4), px(6)]); ctx.beginPath(); ctx.arc(ax, ay, reach, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
        if (bk === 'lookout') { ctx.strokeStyle = 'rgba(255,230,0,0.45)'; ctx.lineWidth = px(1.2); ctx.setLineDash([px(4), px(6)]); cone(ctx, ax, ay, lookoutReach(m, { lvl }), face); ctx.stroke(); ctx.setLineDash([]); }     // (0.47) what it will see
        ctx.save(); ctx.globalAlpha = ok ? 0.5 + 0.15 * pulse : 0.3;
        if (line) {
          ctx.strokeStyle = ok ? '#d8e4dc' : '#ff4a4a'; ctx.lineWidth = Math.max(px(3), 1.1); ctx.lineCap = 'butt';
          wallsArt(ctx, bastionWalls(ax, ay, face, buildStats('bastion', lvl).n, shp));
        } else if (bk === 'bastion') { ctx.strokeStyle = ok ? '#d8e4dc' : '#ff4a4a'; ctx.lineWidth = px(3); ctx.setLineDash([px(7), px(4)]); ctx.beginPath(); ctx.arc(ax, ay, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
        postArt(ctx, { what: bk, x: ax, y: ay, face, face0: face, hurtAt: -99, r: 3.5, lvl, manned: false, crew: 0, cap: dig ? dig.size : st.cap || 0, ends: bk === 'wire' ? wireEnds(ax, ay, face) : undefined, ghost: true }, now, px, m.t);
        ctx.restore();
        // the way it faces (the front), and what it joins: the wire's end it carries on from, the foxholes it is trenched to
        if ((turns(bk) && bk !== 'wire' && bk !== 'bastion') || line) {
          const fl = (bk === 'bastion' && !line ? R : 6) + px(10), fx = Math.cos(face), fy = Math.sin(face), tx = ax + fx * fl, ty = ay + fy * fl, hw = px(5);
          ctx.strokeStyle = ok ? 'rgba(61,224,255,0.85)' : 'rgba(255,74,74,0.8)'; ctx.lineWidth = px(1.8);
          ctx.beginPath(); ctx.moveTo(ax + fx * (fl - px(14)), ay + fy * (fl - px(14))); ctx.lineTo(tx, ty); ctx.moveTo(tx - fx * hw - fy * hw, ty - fy * hw + fx * hw); ctx.lineTo(tx, ty); ctx.lineTo(tx - fx * hw + fy * hw, ty - fy * hw - fx * hw); ctx.stroke();
        }
        if (snapAt) { ctx.fillStyle = 'rgba(61,224,255,0.9)'; ctx.beginPath(); ctx.arc(snapAt.x, snapAt.y, Math.max(px(4), 1), 0, TAU); ctx.fill(); }
        const b = ok ? this._builder(m, ax, ay) : null;
        if (dig) gr = foxReach(dig.size) + 2;
        text = !ok ? why : dig && dig.sq.length ? tr('lab.ghost.dig', { what: tr('build.' + bk), n: dig.size, sq: dig.sq.slice().sort((p, q) => p.i - q.i).map((q) => 'S' + (q.i + 1)).join('+'), m: Math.round(Math.hypot(dig.sq[0].cx - ax, dig.sq[0].cy - ay)) })
          : b ? tr(cost ? 'lab.ghost.build' : 'lab.ghost.buildFree', { what: tr('build.' + bk), sq: 'S' + (b.q.i + 1), m: Math.round(b.d), cr: cost }) : tr('lab.place.build', { what: tr('build.' + bk) });
      }
      ctx.strokeStyle = ok ? 'rgba(61,224,255,0.9)' : 'rgba(255,74,74,0.9)'; ctx.lineWidth = px(1.6); ctx.setLineDash([px(5), px(4)]); ctx.lineDashOffset = -now * px(10);
      ctx.beginPath(); ctx.arc(ax, ay, Math.max(px(12), bk === 'bastion' && !wallShape(ui.pshape) ? buildStats('bastion', Math.max(1, buildLevel(m.kit, 'bastion'))).R + 3 : bk === 'wire' ? C.build.wire.len / 2 + 1 : gr || 7), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    } else if (k === 'pickup') {
      // (0.39) a pickup point: where it goes and who is in it already
      ok = !!bc || m.inZone(ax, ay, -5);
      if (ok && (!m.terrain.isLand(ax, ay) || m.terrain.blocked(ax, ay))) { ok = false; why = tr('deny.water'); }
      const R = C.dship.pickR;
      let n = 0; for (const a of m.infantryAlive) if (!a.down && !a.inside && (a.x - ax) ** 2 + (a.y - ay) ** 2 <= R * R) n++;
      ctx.save(); ctx.globalAlpha = ok ? 0.6 + 0.3 * pulse : 0.35; lzArtGhost(ctx, ax, ay, R, now, px, ok); ctx.restore();
      text = !ok ? (why || tr('ret.noCover')) : tr(n ? 'lab.ghost.lzIn' : 'lab.ghost.lz', { n });
    } else if (k === 'infantry') {
      // an Infantry drop: where the dropship puts them down, how many, and the squad they join
      ok = !!bc || m.inZone(ax, ay, -5) || m.earlyLz(ax, ay);
      const st = infantryStats(m.kit), room = Math.max(0, st.max - m.countAlly('S') - m.pendingPods('S')), n = Math.min(st.drop, room);
      if (ok && !n) { ok = false; why = tr('deny.full'); }
      // (0.53.6) before the Vanguards are down: the ring round the landing zone a drop can go in (nobody on the ground yet)
      if (m.earlyDrop()) {
        if (!ok && !m.alive.length) why = tr('deny.nearlz');
        ctx.save(); ctx.strokeStyle = `rgba(${OWN.rgb},0.5)`; ctx.lineWidth = px(1.5); ctx.setLineDash([px(8), px(7)]);
        ctx.beginPath(); ctx.arc(m.lz.x, m.lz.y, C.infantry.startR, 0, TAU); ctx.stroke(); ctx.restore();
      }
      const col = ok ? OWN.rgb : '255,74,74';
      ctx.strokeStyle = `rgba(${col},${0.6 + 0.35 * pulse})`; ctx.fillStyle = `rgba(${col},0.10)`; ctx.lineWidth = px(2); ctx.setLineDash([px(6), px(5)]); ctx.lineDashOffset = -now * px(10);
      ctx.beginPath(); ctx.arc(ax, ay, 14, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n)) * TAU - Math.PI / 2; ctx.fillStyle = `rgba(${col},0.85)`; ctx.beginPath(); ctx.arc(ax + Math.cos(a) * 7, ay + Math.sin(a) * 7, Math.max(px(2.4), 1.4), 0, TAU); ctx.fill(); }
      text = !ok ? (why || tr('ret.noCover')) : tr(bc ? 'lab.ghost.dropBeacon' : 'lab.ghost.drop', { n });
    } else {
      // an order: where the squad (or squads) will go
      const R = k === 'protect' ? C.infantry.protectR : k === 'move' ? C.infantry.patrolRadius : k === 'attack' ? 24 : 22;
      ctx.strokeStyle = pal.ally; ctx.lineWidth = px(1.6); ctx.setLineDash([px(6), px(5)]); ctx.lineDashOffset = -now * px(10);
      ctx.beginPath(); ctx.arc(ax, ay, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      text = tr('lab.place.' + k);
    }
    ctx.fillStyle = ok ? pal.ally : '#ff4a4a'; this._diamond(ctx, ax, ay, Math.max(px(5), 3));
    labels.push({ x: ax, y: ay, dy: 34, text, col: ok ? '#9dffb8' : '#ff6a5a', pri: 3 });
  }
  _plan(ctx, m, plan, now, px, labels, scale, pal) {
    plan.forEach((it, n) => {
      if (it.x === undefined || it.y === undefined) return;
      const x = it.x, y = it.y, k = it.kind, fire = k.startsWith('fire:'), bk = k.startsWith('build:') ? k.slice(6) : null;
      const col = fire ? '255,210,74' : bk ? '61,224,255' : k === 'infantry' ? OWN.rgb : '157,255,184';
      if (bk && bk !== 'bridge') {
        const f = Number.isFinite(it.face) ? it.face : Math.atan2(y - m.hy, x - m.hx);
        ctx.save(); ctx.globalAlpha = 0.4; postArt(ctx, { what: bk, x, y, face: f, face0: f, hurtAt: -99, r: 3.5, lvl: 1, cap: it.size || 3, ends: bk === 'wire' ? wireEnds(x, y, f) : undefined }, now, px, m.t);
        if (bk === 'bastion' && wallShape(it.shape)) { ctx.strokeStyle = '#d8e4dc'; ctx.lineWidth = px(3); wallsArt(ctx, bastionWalls(x, y, f, buildStats('bastion', Math.max(1, buildLevel(m.kit, 'bastion'))).n, it.shape)); }
        ctx.restore();
      }
      ctx.strokeStyle = `rgba(${col},0.85)`; ctx.lineWidth = px(1.6); ctx.setLineDash([px(3), px(4)]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(px(11), fire ? 10 : 6), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      // a line from the squad that will do it
      for (const i of it.sq || []) { const q = m.infantry.squads[i]; if (!q || !q.n || fire) continue; ctx.strokeStyle = `rgba(${col},0.35)`; ctx.lineWidth = px(1); ctx.setLineDash([px(2), px(5)]); ctx.beginPath(); ctx.moveTo(q.cx, q.cy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); }
      const what = fire ? (slotStats(m, Number(k.slice(5)))?.name || '').toUpperCase() : bk ? tr('build.' + bk).toUpperCase() : k === 'infantry' ? tr('hud.infantryDrop') : tr('lab.place.' + k);
      labels.push({ x, y, dy: -16, text: `${n + 1} · ${what}`, col: `rgb(${col})`, pri: 3 });
    });
  }
  // Dims the map outside what the squad (and any UAV) can see, and outlines the strike zone: the ring in which strikes can be called.
  // under: (0.38) given, it lays the mask on instead (the night's light, with the fog in it)
  _fog(ctx, m, scale, tx, ty, under = null) {
    // A quarter-size mask: soft by nature, so a small canvas scaled up looks the same and costs a sixteenth of the pixels.
    // (GC 0.49.1) The mask takes the shape of what is being drawn on. It was sized for the screen alone, but in 3D (and in the
    // turned view) the world is drawn on a square sheet: the screen-shaped mask was stretched over the square, so what the squad
    // could see was lit as a long patch off to one side of them, more so the wider the window ("a spotlight").
    { const mw = Math.ceil(this.W / 4), mh = Math.ceil(this.H / 4); if (this.fog.width !== mw || this.fog.height !== mh) { this.fog.width = mw; this.fog.height = mh; } }
    const fc = this.fog.getContext('2d'), fw = this.fog.width, fh = this.fog.height, h = fw / this.W;
    fc.globalCompositeOperation = 'source-over';
    fc.clearRect(0, 0, fw, fh);
    // (0.72, Ramzies: "the fog of war should be shown differently during the day, right now it just looks like shadow") by day
    // the unseen is a pale haze that dulls the colour out of things; only by night is it dark
    fc.fillStyle = 'rgba(2,5,9,0.72)'; fc.fillRect(0, 0, fw, fh);     // (0.92.4, Ramzies: "move the fog of war back to dark fog": dark by day too)
    fc.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, wr, soft) => {
      const x = (wx * scale + tx) * h, y = (wy * scale + ty) * h, r = wr * scale * h;
      if (x + r < 0 || y + r < 0 || x - r > fw || y - r > fh) return;
      const g = fc.createRadialGradient(x, y, r * soft, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      fc.fillStyle = g; fc.beginPath(); fc.arc(x, y, r, 0, TAU); fc.fill();
    };
    for (const a of m.alive) hole(a.x, a.y, a.vision, 0.8);
    for (const u of m.uavs) hole(u.x, u.y, u.r, 0.9);
    for (const u of m.relays || []) hole(u.x, u.y, u.r, 0.85);
    fc.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
    if (under) under(this.fog); else ctx.drawImage(this.fog, 0, 0, this.W, this.H);

    // The strike zone outline: the outer edge of the union of every ally's (and UAV's) circle, stroked as arcs. For each circle,
    // the parts of its rim that lie inside another circle are left out.
    const cs = this._zc || (this._zc = []); cs.length = 0;
    for (const a of m.alive) cs.push(a.x * scale + tx, a.y * scale + ty, a.zone * scale);
    for (const u of m.uavs) cs.push(u.x * scale + tx, u.y * scale + ty, u.r * scale);
    for (const u of m.relays || []) cs.push(u.x * scale + tx, u.y * scale + ty, u.r * scale);
    const n = cs.length / 3, W = this.W, H = this.H, lw = Math.max(1.2, 1.5 * this.dpr);
    ctx.strokeStyle = 'rgba(157,255,184,0.55)'; ctx.lineWidth = lw;
    ctx.beginPath();
    const iv = this._ziv || (this._ziv = []);
    for (let i = 0; i < n; i++) {
      const x = cs[i * 3], y = cs[i * 3 + 1], r = cs[i * 3 + 2];
      if (x + r < 0 || y + r < 0 || x - r > W || y - r > H || r < 1) continue;
      iv.length = 0; let inside = false;
      for (let j = 0; j < n && !inside; j++) {
        if (j === i) continue;
        const xj = cs[j * 3], yj = cs[j * 3 + 1], rj = cs[j * 3 + 2], dx = xj - x, dy = yj - y, d = Math.hypot(dx, dy);
        if (d + r <= rj + 0.01) { inside = j < i || d + r < rj - 0.01; continue; }   // wholly inside another (equal twins: keep one)
        if (d >= r + rj || d + rj <= r) continue;                                  // apart, or the other is inside this one
        const c = Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - rj * rj) / (2 * r * d)))), mid = Math.atan2(dy, dx);
        iv.push(mid - c, mid + c);
      }
      if (inside) continue;
      const R = r + lw / 2;
      if (!iv.length) { ctx.moveTo(x + R, y); ctx.arc(x, y, R, 0, TAU); continue; }
      // merge the covered intervals (angles normalised to start at the first one's start), then stroke the gaps between them
      const base = iv[0], segs = [];
      for (let k = 0; k < iv.length; k += 2) { let s0 = iv[k] - base; s0 = ((s0 % TAU) + TAU) % TAU; segs.push([s0, s0 + (iv[k + 1] - iv[k])]); }
      segs.sort((p, q) => p[0] - q[0]);
      let cur = segs[0][1];
      for (let k = 1; k < segs.length; k++) {
        if (segs[k][0] > cur) { ctx.moveTo(x + R * Math.cos(base + cur), y + R * Math.sin(base + cur)); ctx.arc(x, y, R, base + cur, base + segs[k][0]); }
        cur = Math.max(cur, segs[k][1]);
      }
      if (cur < TAU) { ctx.moveTo(x + R * Math.cos(base + cur), y + R * Math.sin(base + cur)); ctx.arc(x, y, R, base + cur, base + TAU); }
    }
    ctx.stroke();
  }

  // (0.53.5) the map's labels, health bars and name tags follow Settings > UI size too
  _ui() { return Math.max(0.8, Math.min(1.3, Number(this.settings && this.settings.uiScale) || 1)); }
  _drawLabels(ctx, w2sx, w2sy) {
    const d = this.dpr * this._ui();
    ctx.font = `${Math.round(10 * d)}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    const small = document.body.classList.contains('touch');
    // (0.54) Hide UI (F2) takes every map label with it; otherwise the names of buildings and enemies show only with Settings > Show
    // names, or for what is selected or under the aim (within 12 m of it)
    if (document.body.classList.contains('hide-ui')) return;
    const keep = this._namesFor || [], showAll = !!(this.settings && this.settings.showNames);
    // (0.61.5) and so with every other label that is not urgent (pri 3) or the player's own strike: the map stays clear, and a name
    // shows when the thing is selected or the aim is on it (within 20 m)
    const quietL = (l) => l.nm || ((l.pri ?? 1) < 3 && !l.own);
    let list = this.labels.filter((l) => !quietL(l) || showAll || keep.some((k) => (k.x - l.x) ** 2 + (k.y - l.y) ** 2 < (l.nm ? 144 : 400))).map((l) => ({ l, x: w2sx(l.x, l.y), y: w2sy(l.x, l.y) + l.dy * d }));
    // (0.53.5) health bars that go with a label (a heavy's, a special's): drawn in screen space, right under its name, at the
    // labels' size, so they never slip behind the name when zoomed out (they used to be drawn on the map, under the label's box)
    const barsH = (l) => (l.bars ? l.bars.length * 5 * d + 2 * d : 0), withBars = list.filter((o) => o.l.bars);
    if (small) {
      // Phones: strategic labels first, then whatever is nearest the middle of the screen. Local detail (turret and heavy names,
      // ally intents) only close to the middle, never two labels on top of each other, and no more than six in all.
      const cx = this.W / 2, cy = this.H / 2, near = 0.34 * Math.min(this.W, this.H);
      for (const o of list) o.k = Math.hypot(o.x - cx, o.y - cy);
      list = list.filter((o) => (o.l.pri ?? 1) >= 2 || o.k < (o.l.pri === 0 ? near : near * 2.2))
        .sort((a, b) => (b.l.pri ?? 1) - (a.l.pri ?? 1) || a.k - b.k);
      const placed = []; let n = 0; const out = [];
      for (const o of list) {
        const w = ctx.measureText(o.l.text).width + 8 * d, r = { l: o.x - w / 2, r: o.x + w / 2, t: o.y - 10 * d, b: o.y + 4 * d + barsH(o.l) };
        if ((o.l.pri ?? 1) < 3 && (n >= 6 || placed.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t))) continue;
        placed.push(r); n++; out.push(o);
      }
      list = out;
    } else {
      // Computers: every label, none on top of another. One that would land on a placed one moves a line up (or down); a minor one
      // with no free line near its spot is left out. (Calls coming down together no longer print over each other.)
      list.sort((a, b) => (b.l.pri ?? 1) - (a.l.pri ?? 1));
      const placed = [], out = [], lh = 15 * d;
      for (const o of list) {
        if (o.x < -60 || o.y < -20 || o.x > this.W + 60 || o.y > this.H + 20) continue;
        const w = ctx.measureText(o.l.text).width + 8 * d;
        let ok = false;
        for (const dy of [0, -lh, lh, -2 * lh, 2 * lh, -3 * lh]) {
          const r = { l: o.x - w / 2, r: o.x + w / 2, t: o.y + dy - 10 * d, b: o.y + dy + 4 * d + barsH(o.l) };
          if (placed.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t)) continue;
          o.y += dy; placed.push(r); ok = true; break;
        }
        if (ok || (o.l.pri ?? 1) >= 3) out.push(o);
      }
      list = out;
    }
    this._lblR = [];
    for (const o of list) {
      const { l, y } = o; let x = o.x;
      if (x < -60 || y < -20 || x > this.W + 60 || y > this.H + 20) continue;
      const w = ctx.measureText(l.text).width + 8 * d;
      if (small && (l.pri ?? 1) >= 2) x = Math.max(w / 2 + 4 * d, Math.min(this.W - w / 2 - 4 * d, x));   // phones: keep the important ones readable at the screen edge
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - w / 2, y - 10 * d, w, 14 * d);
      ctx.fillStyle = l.col; ctx.fillText(l.text, x, y);
      if (l.bars) { this._bars(ctx, l.bars, x, y + 5 * d, d); o.drawn = true; }
      this._lblR.push({ l: x - w / 2, r: x + w / 2, t: y - 10 * d, b: y + 4 * d + barsH(l) });
    }
    // a name left out (crowded, or a phone keeping its labels few): its bars still show, where the name would be
    for (const o of withBars) if (!o.drawn && o.x > -60 && o.y > -20 && o.x < this.W + 60 && o.y < this.H + 20) this._bars(ctx, o.l.bars, o.x, o.y, d);
    ctx.textAlign = 'left';
  }
  // Health bars under a label: { f (0 to 1), col, h (pixels, before the device ratio) }, stacked, 40 px wide.
  _bars(ctx, bars, x, y, d) {
    const w = 40 * d;
    for (const b of bars) {
      const h = (b.h || 3) * d;
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(x - w / 2 - d, y - d, w + 2 * d, h + 2 * d);
      ctx.fillStyle = b.col; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, b.f)), h);
      y += h + 2 * d;
    }
  }

  // Name tags under every ally and speech bubbles over them. Vanguards first, so Infantry tags are the ones skipped when crowded.
  _tags(ctx, m, w2sx, w2sy, scale, now) {
    const d = this.dpr * this._ui(), W = this.W, H = this.H, t = m.t, placed = (this._lblR || []).slice();     // (name tags keep off the map labels)
    const hit = (r) => { for (const q of placed) if (r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t) return true; return false; };
    const mono = (px) => `${Math.round(px * d)}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    const spot = (a) => {
      let x = w2sx(a.x, a.y), y = w2sy(a.x, a.y);
      if (a.mounted) x += (a.team - 1.5) * 26 * d;      // riders share a vehicle: fan their tags out
      return { x, y };
    };
    // ---- tags ----
    for (const a of m.vgAlive.length && m.vgDown.length ? [...m.vgAlive, ...m.vgDown] : m.vgDown.length ? m.vgDown : m.vgAlive) {     // (piece 4: the downed too, with how long they have)
      const { x, y } = spot(a);
      if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      const tm = m.teams[a.team], text = a.down ? `${m.tag(a)} ${tr('lab.down')} ${a.carriedBy ? '⇡' : Math.max(0, Math.ceil(a.down.until - t)) + 'S'}` : m.tag(a), ty = y + Math.max(15 * d, (VIEW.ts ? 0.9 : 4.5) * scale + 11 * d);     // (0.55) at true scale the tag sits just under his feet, however close the view (it hung 4.5 m below him)
      ctx.font = `bold ${mono(11)}`;
      const w = ctx.measureText(text).width + 8 * d;
      let off = 0, r = { l: x - w / 2, r: x + w / 2, t: ty - 11 * d, b: ty + 4 * d };
      for (let k = 0; k < 5 && hit(r); k++) { off += 16 * d; r = { l: r.l, r: r.r, t: r.t + 16 * d, b: r.b + 16 * d }; }   // a crowded squad: stack the tags downward
      placed.push(r);
      ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(r.l, r.t, w, r.b - r.t);
      ctx.fillStyle = a.down ? ACT : tm ? tm.color : OWN.col; ctx.fillText(text, x, ty + off);
    }
    if (scale / d >= 1.35 && !document.body.classList.contains('touch')) {   // phones: squad labels stand in for the individual Infantry name tags
      ctx.font = mono(8.5);
      for (const a of m.infantryAlive) {
        if (a.inside) continue;
        const { x, y } = spot(a);
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        const text = m.tag(a), ty = y + (VIEW.ts ? 0.8 : 3.2) * scale + 10 * d, w = ctx.measureText(text).width + 6 * d;
        const r = { l: x - w / 2, r: x + w / 2, t: ty - 8 * d, b: ty + 3 * d };
        if (hit(r)) continue;
        placed.push(r);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(r.l, r.t, w, r.b - r.t);
        ctx.fillStyle = 'rgba(160,215,255,0.95)'; ctx.fillText(text, x, ty);
      }
    }
    // ---- speech bubbles ----
    if (this.settings.bubbles !== false) {
      const list = [];
      for (const a of m.alive) if (a.say && t < a.say.until) list.push(a);
      list.sort((p, q) => (p.type === 'H' ? 0 : 1) - (q.type === 'H' ? 0 : 1) || q.say.until - p.say.until);   // the newest first
      let infantryShown = 0, shown = 0;
      const small = document.body.classList.contains('touch');   // phones: fewer, smaller bubbles so the action stays visible
      for (const a of list) {
        const H_ = a.type === 'H';
        // at most two Vanguards and two Infantry talking at once (phones: one Vanguard), so the fighting stays in view
        if (small) { if (!H_ || ++shown > 1) continue; } else if (H_ ? ++shown > 2 : ++infantryShown > 2) continue;
        const { x, y } = spot(a);
        if (x < -80 || y < -40 || x > W + 80 || y > H + 40) continue;
        const fs = small ? (H_ ? 9.5 : 7.5) : (H_ ? 11.5 : 8.5), maxW = (small ? (H_ ? 140 : 100) : (H_ ? 190 : 120)) * d, pad = (H_ ? 6 : 4) * d, lh = (fs + 3) * d;
        ctx.font = mono(fs);
        // word wrap
        const words = a.say.text.split(' '), lines = []; let cur = '';
        for (const wd of words) { const tt = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tt; }
        if (cur) lines.push(cur);
        let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
        bw += pad * 2; const bh = lines.length * lh + pad * 2 - 2 * d;
        const baseY = y - (H_ ? 9 : 6) * d - Math.max(2.5 * scale, 4 * d);
        let r = { l: x - bw / 2, r: x + bw / 2, t: baseY - bh, b: baseY };
        for (let k = 0; k < 6 && hit(r); k++) { const dy = bh + 3 * d; r = { l: r.l, r: r.r, t: r.t - dy, b: r.b - dy }; }
        placed.push(r);
        const fade = Math.max(0, Math.min(1, (a.say.until - t) / 0.45, (t - (a.say.until - (H_ ? C.chatter.vgSec : C.chatter.infantrySec)) + 0.15) / 0.15));
        const tm = H_ ? m.teams[a.team] : null, edge = H_ ? (tm ? tm.color : OWN.col) : `rgba(${OWN.rgb},0.8)`;
        ctx.globalAlpha = fade * (H_ ? 1 : 0.88);
        ctx.fillStyle = 'rgba(2,12,6,0.82)'; ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, (H_ ? 1.4 : 1) * d);
        const rr = 5 * d;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(r.l, r.t, bw, bh, rr); else ctx.rect(r.l, r.t, bw, bh);
        ctx.fill(); ctx.stroke();
        // pointer toward the speaker
        const px0 = Math.max(r.l + rr, Math.min(r.r - rr, x));
        ctx.beginPath(); ctx.moveTo(px0 - 4 * d, r.b); ctx.lineTo(px0, r.b + 5 * d); ctx.lineTo(px0 + 4 * d, r.b); ctx.closePath(); ctx.fillStyle = 'rgba(2,12,6,0.82)'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = H_ ? '#eafff0' : '#cfe9ff';
        ctx.textAlign = 'left';
        lines.forEach((l, i) => ctx.fillText(l, r.l + pad, r.t + pad + (i + 0.78) * lh - 2 * d));
        ctx.textAlign = 'center';
        ctx.globalAlpha = 1;
      }
    }
    ctx.textAlign = 'left';
  }

  _layers(ctx, scale, W, H, tx, ty, tint = null, wash = null, under = false) {
    // Visible world rect, clipped to the map.
    const x0 = Math.max(0, -tx / scale), y0 = Math.max(0, -ty / scale);
    const x1 = Math.min(SIZE, (W - tx) / scale), y1 = Math.min(SIZE, (H - ty) / scale);
    if (x1 <= x0 || y1 <= y0) return;
    const img = this._ground(tint, wash);
    if (img && !under) { const k = img.width / SIZE; ctx.globalAlpha = 1; ctx.drawImage(img, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, x0, y0, x1 - x0, y1 - y0); }     // (under: in 3D the ground is its own picture on the land, not drawn here)
    ctx.globalAlpha = 1;
    // Map edge
    ctx.strokeStyle = 'rgba(255,60,60,0.5)'; ctx.lineWidth = 2 / scale; ctx.strokeRect(0, 0, SIZE, SIZE);
  }

  // (0.23) The callins' explosions; true when f was one of them.
  _fx23(ctx, f, p, now, px) {
    switch (f.k) {
      case 'fireball': {
        // a ball of fire that swells fast, white-hot at the heart, going red and smoky as it cools
        const g0 = 1 - (1 - Math.min(1, p * 2.4)) ** 2, R = f.r * (0.45 + 0.75 * g0), a = (f.a ?? 1) * (p < 0.45 ? 1 : (1 - p) / 0.55), h = f.hot || 1;
        const g = ctx.createRadialGradient(f.x, f.y - R * 0.12 * p, 0, f.x, f.y, R);
        g.addColorStop(0, `rgba(255,${Math.round(250 - 80 * p)},${Math.round(220 - 200 * p)},${0.95 * a})`);
        g.addColorStop(0.35, `rgba(255,${Math.round(150 * h - 70 * p)},30,${0.85 * a})`);
        g.addColorStop(0.75, `rgba(${Math.round(190 - 120 * p)},40,15,${0.55 * a})`);
        g.addColorStop(1, 'rgba(40,20,10,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.fill();
        if (p > 0.35) { ctx.fillStyle = `rgba(30,26,22,${0.35 * (1 - p)})`; ctx.beginPath(); ctx.arc(f.x, f.y - f.r * 0.5 * p, R * 0.8, 0, TAU); ctx.fill(); }
        return true;
      }
      case 'flame': {
        // a tongue of fire rising and flickering out
        const tt = now - f.t0, y = f.y + f.vy * tt, R = f.r * (1 - 0.6 * p) * (0.85 + 0.15 * Math.sin(now * 30 + f.x)), a = 1 - p;
        const g = ctx.createRadialGradient(f.x, y, 0, f.x, y, R);
        g.addColorStop(0, `rgba(255,240,160,${0.9 * a})`); g.addColorStop(0.5, `rgba(255,${Math.round(140 - 90 * p)},20,${0.75 * a})`); g.addColorStop(1, 'rgba(120,20,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, y, Math.max(R, px(1.5)), 0, TAU); ctx.fill();
        return true;
      }
      case 'cloud': {
        // a cloud that billows out and thins (gas)
        const R = f.r * (0.55 + 0.6 * Math.min(1, p * 1.8)), a = (f.a ?? 0.5) * (p < 0.6 ? 1 : (1 - p) / 0.4);
        for (let k = 0; k < 3; k++) {
          const ox = Math.cos(k * 2.1 + f.x) * R * 0.3, oy = Math.sin(k * 2.1 + f.y) * R * 0.3;
          const g = ctx.createRadialGradient(f.x + ox, f.y + oy, 0, f.x + ox, f.y + oy, R * 0.8);
          g.addColorStop(0, `rgba(${f.col},${0.45 * a})`); g.addColorStop(1, `rgba(${f.col},0)`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x + ox, f.y + oy, R * 0.8, 0, TAU); ctx.fill();
        }
        return true;
      }
      case 'zap': {
        // an electric ring, and arcs that jump about inside it (Stun)
        const R = f.r * (0.3 + 0.9 * p), a = (f.a ?? 1) * (1 - p);
        ctx.strokeStyle = `rgba(120,200,255,${0.85 * a})`; ctx.lineWidth = px(2.2); ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(220,240,255,${0.9 * a})`; ctx.lineWidth = px(1.3);
        for (let k = 0; k < 6; k++) {
          const ang = Math.random() * TAU; let x = f.x, y = f.y; ctx.beginPath(); ctx.moveTo(x, y);
          for (let j = 1; j <= 4; j++) { const d = (R * j) / 4; x = f.x + Math.cos(ang + (Math.random() - 0.5) * 0.7) * d; y = f.y + Math.sin(ang + (Math.random() - 0.5) * 0.7) * d; ctx.lineTo(x, y); }
          ctx.stroke();
        }
        return true;
      }
      case 'column': {
        // a column of smoke climbing out of a big blast
        const a = p < 0.2 ? p / 0.2 : (1 - p), lift = f.r * 4 * p;
        if (this._sm3) { for (let k = 0; k < 4; k++) this._sm3.push({ x: f.x, y: f.y, r: f.r * (0.7 + 0.5 * p + 0.25 * k) * 0.8, up: lift * (k / 3), p: Math.min(0.98, 0.25 + p * 0.75), col: '#302a26' }); return true; }     // (GC 0.80) in 3D: smoke that climbs, not a smear to the north
        for (let k = 0; k < 4; k++) {
          const yk = f.y - lift * (k / 3), R = f.r * (0.7 + 0.5 * p + 0.25 * k);
          const g = ctx.createRadialGradient(f.x, yk, 0, f.x, yk, R);
          g.addColorStop(0, `rgba(48,42,38,${0.35 * a})`); g.addColorStop(1, 'rgba(48,42,38,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, yk, R, 0, TAU); ctx.fill();
        }
        return true;
      }
      case 'skybeam': {
        // a streak from high above onto the spot (a lance round, a precision shell)
        const top = 700, x0 = f.x + top * 0.18, y0 = f.y - top, a = (f.a ?? 1) * (1 - p), w = Math.max(f.r, px(2));
        if (skyBolt(f.x, f.y, top, Math.min(4, f.r * 1.1), `rgb(${f.col})`, 0.6 * a)) { skyBolt(f.x, f.y, top, Math.min(1.2, f.r * 0.3), '#ffffff', a); return true; }     // (GC 0.80) in 3D: down out of the sky, not along the ground
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${f.col},${0.35 * a})`; ctx.lineWidth = w * 2.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.95 * a})`; ctx.lineWidth = w * 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.lineCap = 'butt';
        return true;
      }
      case 'flak': {
        // a burst above the ground: a flash, then a dark puff that hangs
        const a = f.a ?? 1;
        if (VIEW.fx3) { const up = 7 + f.r * 0.9; if (p < 0.25) VIEW.fx3.orbs.push({ x: f.x, y: f.y + f.r * 0.6, up, r: f.r * 0.45 * (1 - p * 2), col: '#ffe8b0', k: a }); if (this._sm3) this._sm3.push({ x: f.x, y: f.y + f.r * 0.6, r: f.r * (0.6 + 0.6 * p) * 0.7, up: up - f.r * 0.3, p: Math.min(0.98, 0.2 + p * 0.8), col: '#2a2624' }); return true; }     // (GC 0.80) in 3D: in the air over the spot (y was moved up the screen to look high)
        if (p < 0.25) { const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); g.addColorStop(0, `rgba(255,240,200,${0.95 * a})`); g.addColorStop(1, 'rgba(255,150,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
        const R = f.r * (0.6 + 0.6 * p); ctx.fillStyle = `rgba(40,36,34,${0.5 * (1 - p)})`; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.fill();
        return true;
      }
      case 'dust': {
        // dirt kicked up: a brown puff spreading out low
        const R = f.r * (0.4 + 0.8 * p), g = ctx.createRadialGradient(f.x, f.y, R * 0.2, f.x, f.y, R);
        g.addColorStop(0, `rgba(120,96,64,${0.45 * (1 - p)})`); g.addColorStop(1, 'rgba(120,96,64,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.fill();
        return true;
      }
      default: return false;
    }
  }
  // (0.23) An explosion drawn after the call-in that made it: incendiary burns, gas billows green, Stun crackles blue, the heavy bomb and
  // the main battery throw up a fireball and a column of smoke, the lance and the aimed shot come down as a streak from the sky,
  // the airburst bursts above the ground, strafing kicks up dirt.
  _strikeFx(ev, now, flash) {
    if (this.fx.length > 300) return;
    const fx = this.fx, id = ev.sid || '', r = Math.max(2, ev.r), x = ev.x, y = ev.y, rnd = Math.random;
    const kind = /napalm|mine_inc/.test(id) ? 'fire' : /gas/.test(id) ? 'gas' : /ems/.test(id) ? 'ems' : /500|380|storm|squad|final/.test(id) ? 'big' : /rail/.test(id) ? 'rail'
      : /precision/.test(id) ? 'prec' : /airburst/.test(id) ? 'air' : /cluster/.test(id) ? 'cluster' : /strafe/.test(id) ? 'strafe' : /rocket/.test(id) ? 'rocket' : ev.mine ? 'mine' : 'he';
    switch (kind) {
      case 'fire':
        fx.push({ k: 'fireball', x, y, r: r * 1.3, t0: now, life: 0.9, a: flash, hot: 1 });
        for (let i = 0; i < 6; i++) fx.push({ k: 'flame', x: x + (rnd() - 0.5) * r * 1.4, y: y + (rnd() - 0.5) * r * 1.4, r: r * (0.25 + rnd() * 0.25), t0: now + i * 0.06, life: 1.1 + rnd() * 0.9, vy: -(1.5 + rnd() * 3) });
        break;
      case 'gas': fx.push({ k: 'cloud', x, y, r: r * 2, t0: now, life: 3.4, col: '222,255,70', a: 1 }); fx.push({ k: 'cloud', x, y, r: r * 1.3, t0: now + 0.15, life: 3, col: '120,150,20', a: 0.8 }); break;
      case 'ems': fx.push({ k: 'zap', x, y, r: r * 1.8, t0: now, life: 0.9, a: flash }); break;
      case 'big':
        fx.push({ k: 'fireball', x, y, r: r * 1.5, t0: now, life: 1.5, a: flash, hot: 1.2 });
        fx.push({ k: 'shock', x, y, r: r * 3.4, t0: now, life: 0.6, a: flash });
        fx.push({ k: 'column', x, y, r: r * 0.8, t0: now + 0.25, life: 4.5 });
        break;
      case 'rail': fx.push({ k: 'skybeam', x, y, r: Math.max(3, r * 0.45), t0: now, life: 0.55, col: '191,233,255', a: flash }); fx.push({ k: 'fireball', x, y, r: r * 0.9, t0: now + 0.05, life: 0.6, a: flash, hot: 0.8 }); break;
      case 'prec': fx.push({ k: 'skybeam', x, y, r: Math.max(2, r * 0.25), t0: now, life: 0.3, col: '255,233,176', a: flash }); fx.push({ k: 'fireball', x, y, r: r * 1.15, t0: now, life: 0.8, a: flash, hot: 1 }); break;
      case 'air': for (let i = 0; i < 3; i++) fx.push({ k: 'flak', x: x + (rnd() - 0.5) * r, y: y + (rnd() - 0.5) * r - r * 0.6, r: r * 0.55, t0: now + i * 0.05, life: 0.9, a: flash }); break;
      case 'cluster': for (let i = 0; i < 3; i++) fx.push({ k: 'spark', x: x + (rnd() - 0.5) * r * 1.6, y: y + (rnd() - 0.5) * r * 1.6, r: r * 0.35, t0: now + rnd() * 0.15, life: 0.35, col: '#ffb040' }); break;
      case 'strafe': fx.push({ k: 'dust', x, y, r: r * 1.6, t0: now, life: 0.7 }); break;
      case 'rocket': fx.push({ k: 'fireball', x, y, r: r * 1.05, t0: now, life: 0.6, a: flash, hot: 0.9 }); fx.push({ k: 'dust', x, y, r: r * 1.8, t0: now + 0.05, life: 1 }); break;
      case 'mine': fx.push({ k: 'dust', x, y, r: r * 1.7, t0: now, life: 0.9 }); fx.push({ k: 'fireball', x, y, r: r * 0.8, t0: now, life: 0.45, a: flash, hot: 0.7 }); break;
      default: fx.push({ k: 'fireball', x, y, r: r * 1.1, t0: now, life: 0.75, a: flash, hot: 1 });
    }
  }
  // (0.58) What is left on the ground: a crater where each big blast landed (a dark bowl, its rim lit on one side), fading over
  // its life; and footprints where anyone in sight walks, a print every stride, fading in FP_LIFE seconds. Bugs leave rows of
  // little claw dots, bots square treads, lizards three-toed prints, ours boot prints.
  // (GC 0.80) the craters near the view, for the land to be dug: [x, y, radius, depth] in a row, each growing to its depth as it is made
  _dents(cx, cy, half) {
    const out = this._dl || (this._dl = []); out.length = 0; const now = this._now ?? 0;
    for (let i = this.craters.length - 1; i >= 0 && out.length < 200; i--) { const c = this.craters[i]; if (Math.abs(c.x - cx) > half + c.r * 1.6 || Math.abs(c.y - cy) > half + c.r * 1.6) continue; out.push(c.x, c.y, c.r, c.r * 0.17 * Math.min(1, Math.max(0.2, (now - c.t0) * 4))); }
    return out;
  }
  _prints(ctx, m, now, px, onScr) {
    // (0.62.10) Craters are lit the way the ground is: by the hour's sun, in the biome's own light and dark. A bowl: its wall
    // on the sun's side is in shade and the far wall catches the light; the lip thrown up round it is the other way about,
    // and throws a little shadow beyond. Laid over the ground see-through, so the hour's tint shows in them too.
    const cr = this.craters; this._now = now;
    if (cr.length) {
      const K = (C.elev && C.elev.craters) || { rim: 0.5, depth: 0.55 }, S = this._sun || { lx: -0.55, ly: -0.4, k: 1 };
      const th = Math.atan2(S.ly, S.lx), ux = Math.cos(th), uy = Math.sin(th), pc = propCols(m.biome.id);
      const dk = `${pc.dark[0]},${pc.dark[1]},${pc.dark[2]}`, lt = `${pc.light[0]},${pc.light[1]},${pc.light[2]}`;
      for (let i = 0; i < cr.length; i++) {
        const c = cr[i];
        if (!onScr(c.x, c.y, c.r * 1.5)) continue;
        const a = Math.min(1, (now - c.t0) * 2.5 + 0.2), r = c.r, d = K.depth * a, l = K.rim * a * S.k;
        const g = ctx.createRadialGradient(c.x + ux * r * 0.22, c.y + uy * r * 0.22, 0, c.x, c.y, r);
        g.addColorStop(0, `rgba(${dk},${0.8 * d})`); g.addColorStop(0.65, `rgba(${dk},${0.5 * d})`); g.addColorStop(1, `rgba(${dk},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill();
        if (r < px(3)) continue;     // too small on screen for more than the bowl (GC 0.80: in 3D too: the bowl and its lip lie on the dug ground)
        // the wall: one ring, shaded on the sun's side and lit on the far side; the lip: a thinner ring the other way about
        const wx = ux * r, wy = uy * r;
        let lg = ctx.createLinearGradient(c.x + wx, c.y + wy, c.x - wx, c.y - wy);
        lg.addColorStop(0, `rgba(${dk},${0.55 * d})`); lg.addColorStop(0.45, `rgba(${dk},0)`); lg.addColorStop(0.6, `rgba(${lt},0)`); lg.addColorStop(1, `rgba(${lt},${0.34 * l})`);
        ctx.strokeStyle = lg; ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.62, 0, TAU); ctx.stroke();
        lg = ctx.createLinearGradient(c.x + wx, c.y + wy, c.x - wx, c.y - wy);
        lg.addColorStop(0, `rgba(${lt},${0.4 * l})`); lg.addColorStop(0.45, `rgba(${lt},0)`); lg.addColorStop(0.6, `rgba(${dk},0)`); lg.addColorStop(1, `rgba(${dk},${0.4 * d})`);
        ctx.strokeStyle = lg; ctx.lineWidth = Math.max(px(1), r * 0.13); ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.98, 0, TAU); ctx.stroke();
      }
    }
    // new prints: anyone in sight on screen who has gone a stride since the last one
    // (0.59) what each leaves: its own kind of print, or (no feet, or huge ones) its own mark
    const markOf = (o) => {
      if (o.type) return 'boot';
      if (o.boss) return fac === 'bugs' ? 'claw' : fac === 'bots' ? 'bigfoot' : 'pad';
      if (fac === 'bugs') return o.kind === 'H' || o.sub === 'guard' ? 'claw' : 'bugs';
      if (fac === 'bots') return o.kind === 'H' ? 'tread' : 'bots';
      return o.sub === 'soak' ? 'drag' : o.kind === 'H' ? 'pad' : 'lizards';
    };
    const P = this.prints, fp = this._fp, step = (o) => (o.type ? 1.1 : o.boss ? o.r * 0.9 : o.kind === 'H' ? 2.2 : o.kind === 'M' ? 1.5 : 1.1);
    const fac = m.faction.id, add = (o) => {
      if (o.dead || o.mounted || o.inside || o.lp || !onScr(o.x, o.y, 4)) return;
      const q = fp.get(o.id);
      if (!q) { fp.set(o.id, { x: o.x, y: o.y, n: 0 }); return; }
      const dx = o.x - q.x, dy = o.y - q.y, d2 = dx * dx + dy * dy, st = step(o);
      if (d2 < st * st) return;
      const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, side = (q.n++ & 1) ? 1 : -1, w = o.type ? 0.35 : o.kind === 'H' ? 0.9 : 0.45;
      const mk = markOf(o), wide = mk === 'tread' || mk === 'drag' ? 0 : w * (o.boss ? 3 : 1);
      P.push({ x: o.x - uy * wide * side, y: o.y + ux * wide * side, ux, uy, k: mk, s: o.boss ? o.r * 0.35 : o.kind === 'H' ? 1.6 : 1, t: now });
      q.x = o.x; q.y = o.y;
    };
    if (P.length < FP_MAX) {
      for (const a of m.alive) add(a);
      for (const e of m.enemies) if (e.vis > 0) add(e);
    }
    if (fp.size > 4000) fp.clear();
    // draw them in four bands of age (four alphas), one path a band and kind, built in one pass
    let cut = 0; while (cut < P.length && now - P[cut].t > FP_LIFE) cut++;
    if (cut) P.splice(0, cut);
    if (!P.length) return;
    // (0.59) prints are a few pixels at least: at the normal zoom a boot print is under a pixel, so they grow as the map zooms out
    // (far enough out, a line of them reads as a trail)
    // (0.61.5) prints are their true size and faint, a left and a right, and are not drawn at all once the map is zoomed out so far
    // that one would be under a pixel: no more smoke-like trails behind everyone
    const Z = 1, tiny = px(1) > 0.34;
    const KINDS = ['boot', 'bugs', 'bots', 'lizards', 'claw', 'tread', 'pad', 'drag', 'bigfoot'], NK = KINDS.length;
    const col = ['40,34,26', '58,52,30', '30,30,34', '48,34,58', '52,44,26', '26,26,28', '44,30,56', '70,40,60', '24,24,26'], paths = [], used = [];
    for (let i = 0; i < 4 * NK; i++) { paths.push(new Path2D()); used.push(false); }
    const p3c = (() => { const d = propCols(m.biome.id).dark; return `${d[0]},${d[1]},${d[2]}`; })();
    for (const f of P) {
      if (!onScr(f.x, f.y, 1)) continue;
      const band = Math.min(3, Math.floor(((now - f.t) / FP_LIFE) * 4)), ki = KINDS.indexOf(f.k), pa = paths[band * NK + ki], s = f.s * Z;
      if (ki < 0 || (tiny && f.s < 2.5)) continue;
      if (VIEW.p3 && ki >= 1 && ki <= 3) continue;     // (0.72, "bug tracks look weird to the new models") in 3D the small ones leave none: the dots did not fit their feet
      used[band * NK + ki] = true;
      if (ki >= 4) {
        const an = Math.atan2(f.uy, f.ux), c = Math.cos(an), sn = Math.sin(an);
        if (ki === 4) { for (const o of [-0.5, 0, 0.5]) { const x = f.x + (c * 0.5 - sn * o) * s, y = f.y + (sn * 0.5 + c * o) * s; pa.moveTo(x - c * 0.6 * s, y - sn * 0.6 * s); pa.lineTo(x + c * 0.1 * s - sn * 0.12 * s, y + sn * 0.1 * s + c * 0.12 * s); pa.lineTo(x + c * 0.1 * s + sn * 0.12 * s, y + sn * 0.1 * s - c * 0.12 * s); pa.closePath(); } }
        else if (ki === 5) { for (const o of [-1.1, 1.1]) { const x = f.x - sn * o, y = f.y + c * o; for (let j = 0; j < 3; j++) { const xx = x + c * (j - 1) * 0.55, yy = y + sn * (j - 1) * 0.55; pa.rect(xx - 0.22, yy - 0.22, 0.44, 0.44); } } }
        else if (ki === 6) { pa.moveTo(f.x + 0.55 * s, f.y); pa.ellipse(f.x, f.y, 0.55 * s, 0.45 * s, an, 0, TAU); }
        else if (ki === 7) { pa.moveTo(f.x + c * 1.2 * Z, f.y + sn * 1.2 * Z); pa.ellipse(f.x, f.y, 1.2 * Z, 0.6 * Z, an, 0, TAU); }
        else { const r = 0.6 * s; pa.moveTo(f.x + c * r - sn * r * 0.7, f.y + sn * r + c * r * 0.7); pa.lineTo(f.x + c * r + sn * r * 0.7, f.y + sn * r - c * r * 0.7); pa.lineTo(f.x - c * r + sn * r * 0.7, f.y - sn * r - c * r * 0.7); pa.lineTo(f.x - c * r - sn * r * 0.7, f.y - sn * r + c * r * 0.7); pa.closePath(); }
        continue;
      }
      if (ki === 2) { const r = 0.35 * s; pa.rect(f.x - r, f.y - r, r * 2, r * 2); }
      else if (ki === 1) { for (const o of [-0.35, 0, 0.35]) { const x = f.x - f.uy * o * s, y = f.y + f.ux * o * s; pa.moveTo(x + 0.13 * s, y); pa.arc(x, y, 0.13 * s, 0, TAU); } }
      else if (ki === 3) { for (const o of [-0.5, 0, 0.5]) { const x = f.x + (f.ux * 0.35 - f.uy * o * 0.5) * s, y = f.y + (f.uy * 0.35 + f.ux * o * 0.5) * s; pa.moveTo(x + 0.12 * s, y); pa.arc(x, y, 0.12 * s, 0, TAU); } }
      else {     // a boot: the sole, and the heel behind it
        const an = Math.atan2(f.uy, f.ux), c = Math.cos(an), sn = Math.sin(an), b = VIEW.ts ? 0.6 : 1;     // (0.72: at true size a boot is a boot's length, not half a metre)
        pa.moveTo(f.x + c * 0.36 * b, f.y + sn * 0.36 * b); pa.ellipse(f.x + c * 0.12 * b, f.y + sn * 0.12 * b, 0.24 * b, 0.11 * b, an, 0, TAU);
        pa.moveTo(f.x - c * 0.14 * b, f.y - sn * 0.14 * b); pa.ellipse(f.x - c * 0.25 * b, f.y - sn * 0.25 * b, 0.1 * b, 0.1 * b, an, 0, TAU);
      }
    }
    for (let band = 0; band < 4; band++) for (let ki = 0; ki < NK; ki++) {
      if (!used[band * NK + ki]) continue;
      ctx.fillStyle = VIEW.p3 ? `rgba(${p3c},${0.16 * (1 - band / 4)})` : `rgba(${col[ki]},${0.3 * (1 - band / 4)})`; ctx.fill(paths[band * NK + ki]);     // (0.72: in 3D, faint and in the ground's own shade)
    }
  }
  _effects(ctx, now, px) {
    const fx = this.fx, vb = this._vb;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i], p = (now - f.t0) / f.life;
      if (p >= 1) { fx.splice(i, 1); continue; }
      if (p < 0) continue;
      if (vb && f.x != null && !(f.r >= 10)) {       // (0.56) off screen (big blasts and columns of light always drawn): not drawn (a tracer by the box round its two ends; big blasts get room)
        const R = (f.r || 0) * 3 + 60, xa = f.x2 != null ? Math.min(f.x, f.x2) : f.x, xb = f.x2 != null ? Math.max(f.x, f.x2) : f.x, ya = f.y2 != null ? Math.min(f.y, f.y2) : f.y, yb = f.y2 != null ? Math.max(f.y, f.y2) : f.y;
        if (xb + R < vb.x0 || xa - R > vb.x1 || yb + R < vb.y0 || ya - R > vb.y1) continue;
      }
      const a = (1 - p) * (f.a ?? 1);
      if (f.k === 'trc') { this._drawTracer(ctx, f, now, px); continue; }
      if (f.k === 'toss') {     // (0.72) a thrown beacon: in 3D a small light in the air on its arc, else a dot lifted off the ground
        const x = f.x0 + (f.x - f.x0) * p, y = f.y0 + (f.y - f.y0) * p, up = 1.7 * (1 - p) + Math.sin(Math.PI * p) * (2.5 + Math.hypot(f.x - f.x0, f.y - f.y0) * 0.12);
        if (VIEW.fx3) { VIEW.fx3.orbs.push({ x, y, up, r: 0.16, col: f.col }); continue; }
        ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(x, y - up, Math.max(px(2.2), 0.25), 0, TAU); ctx.fill(); continue;
      }
      if (f.k === 'burst') {      // (0.58) droplets and sparks thrown on along the shot, fading
        for (let i = 0; i < f.n; i++) {
          const h1 = Math.sin(f.seed + i * 12.9898) * 43758.5453, rnd = h1 - Math.floor(h1), h2 = Math.sin(f.seed + i * 78.233) * 12543.21, rnd2 = h2 - Math.floor(h2);
          const R0 = Math.max(f.r, px(f.n > 6 ? 11 : 7)), ang = Math.atan2(f.uy, f.ux) + (rnd - 0.5) * 2.2, dist = R0 * (0.4 + 1.6 * rnd2) * Math.sqrt(p);     // (0.59: never under a few pixels)
          ctx.fillStyle = i % 3 === 0 ? f.c2 : f.c1; ctx.globalAlpha = (1 - p) * 0.95;
          ctx.beginPath(); ctx.arc(f.x + Math.cos(ang) * dist, f.y + Math.sin(ang) * dist, Math.max(px(1.8), f.r * 0.14 * (1 - p * 0.5)), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1; continue;
      }
      if (f.k === 'ripple') {     // (0.59) a ring spreading on the water
        ctx.strokeStyle = `rgba(200,230,255,${0.5 * (1 - p)})`; ctx.lineWidth = Math.max(px(1), 0.15);
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.6 + 1.6 * p), f.r * (0.45 + 1.2 * p), 0, 0, TAU); ctx.stroke();
        continue;
      }
      if (f.k === 'ric') {        // (0.58) a ricochet: a bright streak skipping off, and a spark where it struck
        const L0 = Math.max(1, px(30) / Math.hypot(f.x2 - f.x, f.y2 - f.y)), x2 = f.x + (f.x2 - f.x) * L0, y2 = f.y + (f.y2 - f.y) * L0;     // (0.59: at least 30 pixels long)
        const q = Math.min(1, p * 1.6), hx = f.x + (x2 - f.x) * q, hy = f.y + (y2 - f.y) * q, tx = f.x + (x2 - f.x) * Math.max(0, q - 0.35), ty = f.y + (y2 - f.y) * Math.max(0, q - 0.35);
        ctx.strokeStyle = `rgba(255,245,210,${1 - p})`; ctx.lineWidth = px(2); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
        if (p < 0.4) { ctx.fillStyle = `rgba(255,255,255,${1 - p / 0.4})`; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(px(3.2), 0.6), 0, TAU); ctx.fill(); }
        continue;
      }
      if (f.k === 'xpl') { this._xpl(f, now); continue; }     // (GC 0.99.13) an explosion, in 3D
      if (this._x3 && f.r >= 2.5 && !f.x3 && (f.k === 'fireball' || f.k === 'flash')) this._x3.push({ x: f.x, y: f.y, r: f.k === 'flash' ? f.r * 0.6 : f.r * 0.8, p, col: f.col || null });     // (GC 0.24) a blast is a ball of fire in the air, over its glow on the ground
      if (this._fx23(ctx, f, p, now, px)) continue;     // (0.23) the callins' own explosions
      if (f.k === 'flash') {
        const r = f.r * (0.6 + 0.6 * p);
        // (0.61.2) a blast has height: its glow stays on the ground, squashed, and the fireball climbs off it as it swells
        const up = isFlat() || f.r < 3 ? 0 : r * 0.42 * p, fy = f.y - up;
        if (up) { ctx.fillStyle = f.col ? this._rgba(f.col, 0.22 * a) : `rgba(255,220,150,${0.22 * a})`; ctx.beginPath(); ctx.ellipse(f.x + up * 0.5, f.y + up * 0.3, r * 0.9, r * 0.55, 0, 0, TAU); ctx.fill(); }
        const g = ctx.createRadialGradient(f.x, fy, 0, f.x, fy, r);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * a})`); g.addColorStop(0.5, f.col ? this._rgba(f.col, 0.55 * a) : `rgba(255,245,200,${0.55 * a})`); g.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, fy, r, 0, TAU); ctx.fill();
      } else if (f.k === 'spark') {
        const r = f.r * (0.5 + p);
        ctx.fillStyle = this._rgba(f.col || '#ffffff', 0.95 * (1 - p)); ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(r, px(2)), 0, TAU); ctx.fill();
      } else if (f.k === 'puff') {
        ctx.strokeStyle = `rgba(215,225,218,${0.5 * (1 - p)})`; ctx.lineWidth = px(1.2);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + p), 0, TAU); ctx.stroke();
      } else if (f.k === 'beam') {
        // (GC 0.80, Ramzies: "war beast weapons appears only in 2d") in 3D the beam goes from the crystal on its back, over the ground, to
        // where it struck: a coloured glow round a white core
        if (VIEW.fx3) { const hi = VIEW.ts ? 2.6 : 7, lo = VIEW.ts ? 1.1 : 3; airBolt(f.x, f.y, hi, f.x2, f.y2, lo, f.w * (0.6 - p * 0.3), f.col, 0.9 * (1 - p)); airBolt(f.x, f.y, hi, f.x2, f.y2, lo, f.w * 0.18 * (1 - p * 0.6), '#ffffff', 1 - p); VIEW.fx3.orbs.push({ x: f.x2, y: f.y2, up: lo, r: f.w * 0.4 * (1 - p), col: f.col, k: 1 - p }); continue; }
        const wd = Math.max(f.w * (1 - p * 0.6), px(2));
        ctx.lineCap = 'round';
        ctx.strokeStyle = this._rgba(f.col, 0.35 * (1 - p)); ctx.lineWidth = wd * 2.2; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.95 * (1 - p)})`; ctx.lineWidth = wd * 0.7; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (f.k === 'gbeam') {
        // a column of light out of the sky (leaning, as from a ship far off), white at the core, the host's violet round it; a hot
        // orange disc where it lands, fading to a glow
        const on = p < 0.55 ? 1 : (1 - p) / 0.45, top = 900, x0 = f.x + top * f.lean, y0 = f.y - top, w = f.r * (0.55 + 0.2 * Math.sin(now * 40));
        if (!(skyBolt(f.x, f.y, top, w * 1.6, '#b478ff', 0.7 * on) && skyBolt(f.x, f.y, top, w * 0.5, '#fff8ff', on))) {     // (GC 0.80) in 3D: down out of the sky
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(180,120,255,${0.32 * on})`; ctx.lineWidth = w * 2.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255,248,255,${0.9 * on})`; ctx.lineWidth = w * 0.7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.lineCap = 'butt';
        }
        const R = f.r * (1.2 + 1.3 * p), g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
        g.addColorStop(0, `rgba(255,250,230,${0.95 * on})`); g.addColorStop(0.4, `rgba(255,170,70,${0.75 * (1 - p)})`); g.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.fill();
      } else if (f.k === 'fly') {
        // (0.25.1) a Striker passing over: a swept-wing jet with its shadow on the ground below and a hot exhaust (it was a plain
        // white triangle that looked like a glitch, and a big one close in)
        const x = f.x + (f.x2 - f.x) * p, y = f.y + (f.y2 - f.y) * p, ang = Math.atan2(f.y2 - f.y, f.x2 - f.x), s = Math.max(5, px(13));
        const jet = (fill, line) => {
          ctx.beginPath();
          ctx.moveTo(s, 0); ctx.lineTo(s * 0.55, -s * 0.09); ctx.lineTo(s * 0.12, -s * 0.12);
          ctx.lineTo(-s * 0.32, -s * 0.82); ctx.lineTo(-s * 0.5, -s * 0.82); ctx.lineTo(-s * 0.3, -s * 0.12);
          ctx.lineTo(-s * 0.68, -s * 0.13); ctx.lineTo(-s * 0.86, -s * 0.38); ctx.lineTo(-s * 0.96, -s * 0.38); ctx.lineTo(-s * 0.9, -s * 0.08); ctx.lineTo(-s * 0.94, 0);
          ctx.lineTo(-s * 0.9, s * 0.08); ctx.lineTo(-s * 0.96, s * 0.38); ctx.lineTo(-s * 0.86, s * 0.38); ctx.lineTo(-s * 0.68, s * 0.13);
          ctx.lineTo(-s * 0.3, s * 0.12); ctx.lineTo(-s * 0.5, s * 0.82); ctx.lineTo(-s * 0.32, s * 0.82); ctx.lineTo(s * 0.12, s * 0.12); ctx.lineTo(s * 0.55, s * 0.09);
          ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = px(1); ctx.stroke(); }
        };
        if (!VIEW.air) { ctx.save(); ctx.translate(x + s * 1.05, y + s * 0.76); ctx.rotate(ang); jet('rgba(0,0,0,0.22)'); ctx.restore(); }     // its shadow (0.61.3: down and to the right, as every other; 0.52: in 3D the sun's own)
        if (VIEW.air) { const jk = f.craft === 'fighter' ? 'jetF' : 'jetB'; VIEW.air.push({ k: jk, x, y, r: trueR(jk, jk === 'jetF' ? 8 : 10), face: ang, up: 38 }); continue; }     // (GC 0.24) in 3D the Striker is a jet in the air over its shadow (GC 0.99.1: the carrier's fighter or bomber, by the call)
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.moveTo(-s * 0.95, 0); ctx.lineTo(-s * 4.5, 0); ctx.stroke();     // the trail
        jet('rgba(214,222,228,0.95)', 'rgba(30,40,48,0.7)');
        ctx.fillStyle = 'rgba(70,90,110,0.9)'; ctx.beginPath(); ctx.ellipse(s * 0.45, 0, s * 0.14, s * 0.05, 0, 0, TAU); ctx.fill();     // the canopy
        ctx.fillStyle = 'rgba(255,170,60,0.9)'; ctx.beginPath(); ctx.arc(-s * 0.98, 0, s * 0.07, 0, TAU); ctx.fill();     // the exhaust
        ctx.restore();
      } else if (f.k === 'nuke') {
        const r = f.r * (0.15 + 0.95 * Math.min(1, p * 2.2));
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,240,190,${0.7 * a})`); g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - p)})`; ctx.lineWidth = px(3); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.2 + 0.9 * p), 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(255,170,80,${0.6 * (1 - p)})`; ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.1 + 0.6 * p), 0, TAU); ctx.stroke();
      } else if (f.k === 'paint') {
        // the targeting laser: a flickering line from high above down onto the mark, and a hot dot where it lands
        const on = p < 0.75 ? 1 : (1 - p) / 0.25, fl = 0.7 + 0.3 * Math.sin(now * 60), top = 240;
        if (skyBolt(f.x, f.y, top, 0.14, '#ff4630', 0.9 * on * fl * (f.a ?? 1))) { VIEW.fx3.orbs.push({ x: f.x, y: f.y, up: 0.15, r: 0.35, col: '#ff5a46', k: on * fl }); continue; }     // (GC 0.80) in 3D: the laser comes down from the ship
        const g = ctx.createLinearGradient(f.x, f.y - top, f.x, f.y);
        g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(1, `rgba(255,70,50,${0.85 * on * fl * (f.a ?? 1)})`);
        ctx.strokeStyle = g; ctx.lineWidth = px(2.2); ctx.beginPath(); ctx.moveTo(f.x + top * 0.18, f.y - top); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.fillStyle = `rgba(255,90,70,${0.9 * on * fl})`; ctx.beginPath(); ctx.arc(f.x, f.y, px(3.2), 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,120,90,${0.6 * on})`; ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.arc(f.x, f.y, px(6 + 6 * ((now * 3) % 1)), 0, TAU); ctx.stroke();
      } else if (f.k === 'lock') {
        // four brackets closing in and turning as the target is locked
        const q = Math.min(1, p * 1.6), r = f.r * (1.8 - 0.8 * q), rot = (1 - q) * 0.8, l = r * 0.45;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(rot);
        ctx.strokeStyle = `rgba(255,230,0,${0.95 * (1 - Math.max(0, p - 0.7) / 0.3)})`; ctx.lineWidth = px(2);
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(sx * r, sy * (r - l)); ctx.lineTo(sx * r, sy * r); ctx.lineTo(sx * (r - l), sy * r); }
        ctx.stroke(); ctx.restore();
      } else if (f.k === 'shock') {
        ctx.strokeStyle = `rgba(255,250,235,${0.75 * a})`; ctx.lineWidth = px(3) * (1 - p) + px(0.5);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.25 + 0.75 * Math.sqrt(p)), 0, TAU); ctx.stroke();
      } else if (f.k === 'debris') {
        const e = 1 - (1 - p) * (1 - p), flatFx = isFlat(), hgt = Math.sin(Math.PI * p) * (flatFx ? 3 : 3 + Math.hypot(f.vx, f.vy) * 0.3), x = f.x + f.vx * e, y = f.y + f.vy * e - hgt;
        if (!flatFx) { ctx.fillStyle = `rgba(0,0,0,${0.28 * (1 - p)})`; ctx.beginPath(); ctx.arc(x + hgt * 0.55, y + hgt * 1.4, Math.max(px(1.1), 0.25), 0, TAU); ctx.fill(); }     // (0.61.2) its shadow on the ground
        ctx.strokeStyle = `rgba(255,${180 + Math.round(60 * (1 - p))},120,${0.9 * (1 - p)})`; ctx.lineWidth = Math.max(px(1.4), 0.3);
        ctx.beginPath(); ctx.moveTo(x - f.vx * 0.12, y - f.vy * 0.12); ctx.lineTo(x, y); ctx.stroke();
      } else if (f.k === 'smoke') {
        const flatFx = isFlat(), rise = flatFx ? p * 6 : p * (6 + f.r * 0.9), r = f.r * (0.6 + 0.9 * p), y = f.y - rise, x = f.x + f.drift * p;
        if (!flatFx && r > 3) { ctx.fillStyle = `rgba(0,0,0,${0.1 * (1 - p)})`; ctx.beginPath(); ctx.ellipse(f.x + f.drift * p + rise * 0.55, f.y + rise * 0.4, r * 0.8, r * 0.5, 0.63, 0, TAU); ctx.fill(); }     // (0.61.2) the column's shadow
        if (this._sm3) { this._sm3.push({ x, y: f.y, r: r * 0.9, up: rise * 0.9, p }); continue; }     // (GC 0.30) in 3D: a puff in the air over its shadow
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(60,64,60,${0.35 * (1 - p)})`); g.addColorStop(1, 'rgba(60,64,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      } else if (f.k === 'ring') {
        ctx.strokeStyle = this._rgba(f.col || '#ffffff', 0.8 * a); ctx.lineWidth = px(1.8);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + 0.7 * p), 0, TAU); ctx.stroke();
      } else if (f.k === 'line') {
        ctx.strokeStyle = this._rgba(f.col, 0.9 * (1 - p)); ctx.lineWidth = px(1.2);
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke();
      } else if (f.k === 'shuttle') {
        // a shuttle full of civilians lifting out of the hangar
        const k = p, x = f.x + Math.cos(f.ang) * (6 + k * k * 260), y = f.y + Math.sin(f.ang) * (6 + k * k * 260) - k * 30, s = 7 * (1 + k * 0.6);
        if (VIEW.air && VIEW.m3.has('veh_shuttle')) { VIEW.air.push({ k: 'shuttle', x: f.x + Math.cos(f.ang) * (6 + k * k * 260), y: f.y + Math.sin(f.ang) * (6 + k * k * 260), r: trueR('shuttle', 9), face: f.ang, up: 1 + k * k * 90 }); continue; }     // (GC 0.41) in 3D: the shuttle itself, climbing away
        ctx.save(); ctx.translate(x, y); ctx.rotate(f.ang);
        ctx.fillStyle = `rgba(235,240,245,${1 - k * 0.5})`; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.55); ctx.lineTo(-s * 0.45, 0); ctx.lineTo(-s * 0.7, s * 0.55); ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(255,200,140,${0.8 * (1 - k)})`; ctx.beginPath(); ctx.arc(-s * 0.6, 0, s * 0.25, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (f.k === 'text') {
        ctx.font = `bold ${px(f.small ? 9.5 : 12)}px ui-monospace, Menlo, Consolas, monospace`; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(f.text, f.x + px(1), f.y - p * px(30) + px(1));
        ctx.fillStyle = this._rgba(f.col, Math.min(1, 1.6 * (1 - p))); ctx.fillText(f.text, f.x, f.y - p * px(30)); ctx.textAlign = 'left';
      } else if (f.k === 'x') {
        const r = Math.max(f.r, px(6));
        ctx.strokeStyle = this._rgba(f.col, a); ctx.lineWidth = px(2);
        ctx.beginPath(); ctx.moveTo(f.x - r, f.y - r); ctx.lineTo(f.x + r, f.y + r); ctx.moveTo(f.x + r, f.y - r); ctx.lineTo(f.x - r, f.y + r); ctx.stroke();
      }
    }
  }

  // (0.40) The nuke in flight: it climbs off the launch site on a pillar of fire, arcs over (screen-up is the sky, as for the
  // shells) and dives onto the mark, with a long smoke trail behind it. Its place comes from mission time, so it lands with the
  // blast whatever the game speed.
  _icbm(ctx, m, now, px) {
    const t = m.t;
    for (const sh of m.shells) {
      if (!sh.nuke || sh.sx === undefined) continue;
      const T = sh.at - sh.t0, u = Math.max(0, Math.min(1, (t - sh.t0) / T));
      if (u >= 1) continue;
      const dx = sh.x - sh.sx, dy = sh.y - sh.sy, d = Math.hypot(dx, dy), H = Math.max(240, d * 0.55);
      if (VIEW.fx3) {     // (GC 0.80) in 3D: the missile up in the air on its arc, its trail of smoke hanging behind it
        const pt = (v) => { const g = v * v * (1.6 - 0.6 * v); return { x: sh.sx + dx * g, y: sh.sy + dy * g, h: H * Math.sin(Math.PI * Math.min(1, v)) }; }, P0 = pt(u), fl = 0.8 + 0.2 * Math.sin(now * 40);
        VIEW.fx3.orbs.push({ x: P0.x, y: P0.y, up: P0.h + 1, r: 1.6, col: '#fff6e0' }, { x: P0.x, y: P0.y, up: P0.h + 1, r: 4 * fl, col: '#ff9a40', k: 0.55 });
        if (this._sm3) for (let i = 0; i < 16; i++) { const v = Math.max(0, u - 0.45 + (0.45 * i) / 16), q = pt(v), age = 1 - i / 16; this._sm3.push({ x: q.x, y: q.y, r: 3 + 7 * age, up: q.h, p: Math.min(0.95, 0.15 + 0.75 * age), col: '#d8d4cc' }); }
        continue;
      }
      // along the ground it starts slow and ends fast (boost, then the dive); up, a high arc
      const at = (v) => { const g = v * v * (1.6 - 0.6 * v), h = H * Math.sin(Math.PI * Math.min(1, v)); return { x: sh.sx + dx * g + h * 0.18, y: sh.sy + dy * g - h, h }; };
      // the launch: smoke round the pad, thinning out over the flight
      const pad = Math.max(0, 1 - u * 1.6);
      if (pad > 0) {
        const g = ctx.createRadialGradient(sh.sx, sh.sy, 0, sh.sx, sh.sy, 26 + 30 * u);
        g.addColorStop(0, `rgba(235,230,220,${0.55 * pad})`); g.addColorStop(1, 'rgba(200,200,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sh.sx, sh.sy, 26 + 30 * u, 0, TAU); ctx.fill();
      }
      // the trail: the last part of the path, oldest faintest and widest
      const tail = Math.max(0, u - 0.5), N = 28;
      ctx.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const v0 = tail + ((u - tail) * i) / N, v1 = tail + ((u - tail) * (i + 1)) / N, p0 = at(v0), p1 = at(v1), age = 1 - i / N;
        ctx.strokeStyle = `rgba(228,225,218,${0.6 * (1 - age) + 0.08})`; ctx.lineWidth = Math.max(px(3.5 + 10 * age), 1.5 + 5 * age);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        if (age < 0.3) { ctx.strokeStyle = `rgba(255,214,150,${0.8 * (1 - age / 0.3)})`; ctx.lineWidth = px(1.6); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }     // (the hot end of it)
      }
      // the missile, pointing the way it goes, its exhaust flaring behind it
      const p = at(u), q = at(Math.min(1, u + 0.01)), ang = Math.atan2(q.y - p.y, q.x - p.x), L = px(18), fl = 0.8 + 0.2 * Math.sin(now * 40);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, px(18));
      g.addColorStop(0, `rgba(255,255,240,${0.95 * fl})`); g.addColorStop(0.35, `rgba(255,190,90,${0.7 * fl})`); g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x - Math.cos(ang) * L * 0.6, p.y - Math.sin(ang) * L * 0.6, px(18), 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
      ctx.fillStyle = '#eef0f2'; ctx.strokeStyle = 'rgba(30,34,40,0.9)'; ctx.lineWidth = px(1);
      ctx.beginPath(); ctx.moveTo(L * 0.55, 0); ctx.lineTo(L * 0.25, -L * 0.13); ctx.lineTo(-L * 0.5, -L * 0.13); ctx.lineTo(-L * 0.62, -L * 0.24); ctx.lineTo(-L * 0.62, L * 0.24); ctx.lineTo(-L * 0.5, L * 0.13); ctx.lineTo(L * 0.25, L * 0.13); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe600'; ctx.fillRect(-L * 0.1, -L * 0.13, L * 0.12, L * 0.26);     // a Head Office band
      ctx.restore();
      ctx.lineCap = 'butt';
    }
  }

  // The last moments of every orbital shell: a glowing round streaking down out of the sky (screen-up is the sky) with its trail,
  // and a shrinking ring on the ground where it will hit.
  _incoming(ctx, m, now, px) {
    const t = m.t, fall = 0.75;
    for (const sh of m.shells) {
      if (sh.quiet || sh.by !== 'player' || sh.sx !== undefined) continue;     // (the nuke has its own flight: _icbm)
      const left = sh.at - t;
      if (left <= 0 || left > fall) continue;
      const q = 1 - left / fall, h = (sh.nuke ? 260 : sh.big ? 170 : 120) * (1 - q), x = sh.x + h * 0.18, y = sh.y - h;
      if (this._s3) { this._s3.push({ x: sh.x, y: sh.y, q, big: !!sh.big }); continue; }     // (in 3D it comes from the ship's gun)
      if (!isFlat()) {     // (0.61.2) its shadow on the ground, down and to the right of the mark, closing in and darkening as it comes down
        const sr = Math.max(px(sh.big ? 5 : 3.5), sh.big ? 2.2 : 1.4) * (1 + 1.2 * (1 - q));
        ctx.fillStyle = `rgba(0,0,0,${0.08 + 0.3 * q})`; ctx.beginPath(); ctx.ellipse(sh.x + h * 0.2, sh.y + h * 0.145, sr * 1.3, sr * 0.8, 0.63, 0, TAU); ctx.fill();
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255,190,110,${0.25 + 0.3 * q})`; ctx.lineWidth = px(sh.big ? 6 : 4);
      ctx.beginPath(); ctx.moveTo(x + 9, y - 50); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,230,0.95)'; ctx.lineWidth = px(sh.big ? 2.4 : 1.6);
      ctx.beginPath(); ctx.moveTo(x + 3, y - 16); ctx.lineTo(x, y); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#fffdf0'; ctx.beginPath(); ctx.arc(x, y, px(sh.big ? 3.4 : 2.4), 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,120,60,${0.35 + 0.5 * q})`; ctx.lineWidth = px(1.4);
      ctx.beginPath(); ctx.arc(sh.x, sh.y, Math.max(px(3), (sh.splash || 3) * (1.4 - q)), 0, TAU); ctx.stroke();
    }
  }

  // (GC 0.99.13, Ramzies: "Would love more realistic explosions") AN EXPLOSION, IN 3D, sized by what blew up (r: the blast's reach):
  // the flash; a fireball of several lobes that rise and swell, white-hot to orange to a dull red, then gone into smoke; the smoke,
  // dark and lit, climbing and spreading for seconds; the dust thrown out along the ground in a ring; chunks flung up on their
  // arcs, falling and lying where they land. The light it throws on the ground is the flash's (above). The demolition charge
  // (nuke) is the same, much bigger, its fire and smoke going up in a column. Worked out from its seed and its age alone.
  _xpl(f, now) {
    const T = now - f.t0, R = Math.max(1.2, f.r), nk = f.nuke, sd = f.seed || 1, H = (i) => { const v = Math.sin(sd * 0.0137 + i * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const FB = this._fb3, SM = this._sm3, CH = this._ch3;
    const fireDur = nk ? 3.2 : Math.min(1.8, 0.45 + R * 0.07), smokeDur = nk ? 16 : Math.min(9, 2.4 + R * 0.32), n = nk ? 11 : Math.min(9, 3 + Math.round(R / 2.5));
    // the flash: white, for an instant
    if (FB && T < 0.16) FB.push({ x: f.x, y: f.y, up: R * 0.35, r: R * (0.45 + T * 3) * (nk ? 1.4 : 1), heat: 1, a: (1 - T / 0.16) * 1.6 * (f.a ?? 1), seed: sd + 7 });
    for (let i = 0; i < n; i++) {
      const ang = H(i) * 6.283, out = R * (0.15 + 0.45 * H(i + 31)) * (nk ? 0.7 : 1), rise = R * (nk ? 2.6 : 0.55 + 0.5 * H(i + 7)), lr = R * (0.28 + 0.22 * H(i + 13)) * (nk ? 1.3 : 1);
      const ox = Math.cos(ang) * out, oy = Math.sin(ang) * out;
      // the fire: lobe i swells and climbs, cooling as it goes
      const q = T / fireDur;
      if (FB && q < 1) { const e = 1 - (1 - q) * (1 - q); FB.push({ x: f.x + ox * e, y: f.y + oy * e, up: R * 0.25 + rise * e * (nk ? 1 : 0.8), r: lr * (0.5 + 0.9 * Math.sqrt(q)), heat: 1 - q * 1.15, a: (1 - q) ** 1.4 * 1.2 * (f.a ?? 1), seed: sd + i * 31 }); }
      // the smoke: from where the lobe's fire ended, dark at first, climbing on and spreading, greying as it thins
      const s = T - fireDur * 0.45;
      if (SM && s > 0 && s < smokeDur) { const u = s / smokeDur, g = Math.round(42 + 60 * u), cl = '#' + [g, g - 3, g - 6].map((v) => Math.max(0, v).toString(16).padStart(2, '0')).join('');
        SM.push({ x: f.x + ox * (1 + u * 0.6) + u * R * 0.5, y: f.y + oy * (1 + u * 0.6), up: R * 0.25 + rise * 0.8 + s * (nk ? 3.4 : 1 + R * 0.06), r: lr * (1.1 + 1.6 * Math.sqrt(u)) * (nk ? 1.2 : 1), p: Math.min(0.97, 0.12 + u * 0.88), col: cl, seed: sd + i * 101 }); }
    }
    // the dust: a ring of it thrown out along the ground
    const qd = T / (nk ? 2.2 : 0.9);
    if (SM && qd < 1 && R >= 2) { const m = nk ? 18 : Math.min(14, 6 + Math.round(R)), rr = R * (0.5 + (nk ? 2.4 : 1.6) * Math.sqrt(qd));
      for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + H(i + 50) * 0.4; SM.push({ x: f.x + Math.cos(a) * rr, y: f.y + Math.sin(a) * rr, up: 0.1, r: R * (0.22 + 0.25 * qd) * (nk ? 1.6 : 1), p: 0.3 + qd * 0.68, col: f.dust, seed: sd + 900 + i }); } }
    // the chunks: flung up and out, falling on their arcs, lying where they land (hot ones glow a moment)
    if (CH && R >= 1.8) { const m = nk ? 40 : Math.min(18, 3 + Math.round(R * 1.2)), G = 19;
      for (let i = 0; i < m; i++) {
        const a = H(i + 200) * 6.283, vh = R * (1.1 + 1.8 * H(i + 300)) * (nk ? 1.4 : 1), vz = 5 + R * (0.5 + 0.9 * H(i + 400)) * (nk ? 1.3 : 1), tl = (2 * vz) / G, tt = Math.min(T, tl);
        const up = Math.max(0, vz * tt - 0.5 * G * tt * tt), sp = (H(i + 500) - 0.5) * 14, fade = T > tl ? Math.max(0, 1 - (T - tl) / (smokeDur * 0.7)) : 1; if (fade <= 0) continue;
        const sz = (0.18 + R * 0.05 * H(i + 600)) * (nk ? 1.6 : 1) * (0.4 + 0.6 * fade), hot = T < 0.5 && H(i + 700) < 0.35;
        CH.push({ x: f.x + Math.cos(a) * vh * tt, y: f.y + Math.sin(a) * vh * tt, up, s: sz, ax: sp * tt, ay: H(i + 800) * 6, az: sp * 0.7 * tt, col: hot ? '#ff8a3a' : H(i + 900) < 0.5 ? '#3a332c' : '#5a5148' });
      } }
  }
  _drawTracer(ctx, f, now, px) {
    const tt = now - f.t0, hp = Math.min(1, tt / Math.max(0.001, f.fl)), black = this.settings.polarity === 'black';
    const dx = f.x2 - f.x, dy = f.y2 - f.y, d = f.d, sky = f.sky && this._s3;     // (GC 0.80) sky: a ship gun round, in 3D falling from the ship
    // (0.38) the muzzle flash: a star at the gun for a few frames, pointing where it fired (a bug's spit has none)
    if (tt < 0.06 && !sky && f.kind !== 'slash' && f.kind !== 'glob' && f.kind !== 'zap') {
      const q = 1 - tt / 0.06, s = Math.max(f.big ? 4.2 : 2.4, px(f.big ? 9 : 5)) * (0.7 + 0.3 * q), ang = Math.atan2(dy, dx);
      const core = f.side === 'e' ? f.col : '#ffe9b0';
      if (this._o3) { const fd = f.tall ? 2.8 : VIEW.ts ? 0.75 : 1.6; this._o3.push({ x: f.x + dx / (d || 1) * fd, y: f.y + dy / (d || 1) * fd, up: f.tall ? (VIEW.ts ? 3.2 : 7) : VIEW.ts ? 1.32 : 4.6, r: (f.big || f.tall ? 0.2 : 0.09) * (0.5 + 0.5 * q) * (VIEW.ts ? 1 : 2.4), col: f.side === 'e' ? core : '#ffc070' }); }     /* (0.72: at the muzzle, small and brief and warm; it was a white ball the size of the man's head in front of his face) */     // (GC 0.27) in 3D the flash is at the muzzle, not on the ground. (0.72) A flash, not a glowing ball a metre across
      else {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(ang);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * q})`); g.addColorStop(0.45, this._rgba(core, 0.75 * q)); g.addColorStop(1, this._rgba(core, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,250,225,${0.85 * q})`; ctx.beginPath();
      ctx.moveTo(s * 2.2, 0); ctx.lineTo(s * 0.3, s * 0.34); ctx.lineTo(s * 0.3, -s * 0.34); ctx.closePath();      // the long spike, down the barrel
      ctx.moveTo(s * 0.9, s * 0.95); ctx.lineTo(s * 0.15, s * 0.2); ctx.lineTo(s * 0.35, 0); ctx.closePath();        // and two short ones to the sides
      ctx.moveTo(s * 0.9, -s * 0.95); ctx.lineTo(s * 0.15, -s * 0.2); ctx.lineTo(s * 0.35, 0); ctx.closePath();
      ctx.fill(); ctx.restore();
      }
    }
    // arrival: a spark when it hits, a puff and a pit in the ground when it misses
    if (!f.imp && hp >= 1) {
      f.imp = true;
      if (f.kind === 'zap') { /* the strike itself is shown by the line */ }
      else if (f.hit) {
        this.fx.push({ k: 'spark', x: f.x2, y: f.y2, r: f.big ? 3 : 1.4, t0: now, life: 0.16, col: f.side === 'e' ? f.col : '#ffffff' });
        // (0.58) what a hit throws off: ichor from a bug, sparks and bits from a bot, glowing goo from a lizard; blood and armour
        // sparks from one of ours
        if (this.fx.length < 340 && f.kind !== 'shell') {
          const P = f.side === 'e' ? ['#c8322a', '#ffd0a0'] : BURST[f.fac] || BURST.bots;
          this.fx.push({ k: 'burst', x: f.x2, y: f.y2, ux: (f.x2 - f.x) / (f.d || 1), uy: (f.y2 - f.y) / (f.d || 1), c1: P[0], c2: P[1], n: f.big ? 9 : 5, r: f.big ? 2.6 : 1.5, t0: now, life: 0.38, seed: Math.random() * 100 });
        }
      }
      else { this.fx.push({ k: 'puff', x: f.x2, y: f.y2, r: f.big ? 5 : 2.4, t0: now, life: 0.3 }); this._mark(f.x2, f.y2, f.big ? 1.1 : 0.55, black); }
    }
    if (sky) { const after = tt - f.fl; if (after < 0.1) this._s3.push({ x: f.x2, y: f.y2, q: Math.min(1, hp), gun: true, col: f.col, tl: 110 * (after > 0 ? 1 - after / 0.1 : 1) }); return; }     // (GC 0.80) down from the ship, as the shells come: a long streak that runs into the ground
    if (f.kind === 'slash') {
      const q = Math.min(1, tt / 0.2), r = Math.max(3, px(7));
      ctx.strokeStyle = this._rgba(f.col, 0.95 * (1 - q)); ctx.lineWidth = px(f.w);
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) { ctx.moveTo(f.x2 - r + k * r * 0.5, f.y2 - r); ctx.lineTo(f.x2 + r + k * r * 0.5, f.y2 + r); }
      ctx.stroke();
      return;
    }
    if (f.kind === 'zap') {
      const q = Math.min(1, tt / 0.14);
      ctx.strokeStyle = `rgba(214,236,255,${0.95 * (1 - q)})`; ctx.lineWidth = px(1.6);
      ctx.beginPath(); ctx.moveTo(f.x, f.y);
      const nx = -dy / d, ny = dx / d, seg = Math.max(3, Math.floor(d / 5));
      for (let k = 1; k < seg; k++) { const u = k / seg, j = ((Math.sin(f.x * 13 + k * 91 + Math.floor(now * 30)) * 43758) % 1) * 3; ctx.lineTo(f.x + dx * u + nx * j, f.y + dy * u + ny * j); }
      ctx.lineTo(f.x2, f.y2); ctx.stroke();
      return;
    }
    if (hp >= 1 && tt > f.fl + 0.1) return;
    const hx = f.x + dx * hp, hy = f.y + dy * hp;
    let lift = 0;
    if (f.kind === 'shell' && f.fl >= 1) lift = Math.sin(Math.PI * hp) * Math.min(26, d * 0.3);   // lobbed shells arc up and come down
    if (this._o3 && (f.kind === 'glob' || f.kind === 'shell')) {     // (GC 0.25) in 3D: a ball of light through the air, a lobbed one high over the ground
      this._o3.push({ x: hx, y: hy, up: (VIEW.ts ? 1.4 : 3.6) + lift * 1.6, r: Math.min(0.45, Math.max(f.kind === 'shell' ? 0.2 : 0.25, px(1.6))), col: f.kind === 'shell' ? '#ffe6b0' : f.col });     // (0.72: a round in flight is a spark, not a ball a metre and a half across)
      if (f.kind === 'shell' && lift === 0) { const tp = Math.max(0, hp - f.len / d); this._t3.push({ x: f.x + dx * tp, y: f.y + dy * tp, x2: hx, y2: hy, w: Math.min(0.22, Math.max(px(f.w * 0.6), 0.1)), col: f.col }); }
      return;
    }
    if (f.kind === 'glob') {
      ctx.fillStyle = this._rgba(f.col, 0.28); ctx.beginPath(); ctx.arc(hx, hy - lift, Math.max(2.2, px(5)), 0, TAU); ctx.fill();     // (0.38: it glows)
      ctx.fillStyle = this._rgba(f.col, 0.95); ctx.beginPath(); ctx.arc(hx, hy - lift, Math.max(1.1, px(2.4)), 0, TAU); ctx.fill();
      return;
    }
    if (f.kind === 'shell') {
      ctx.fillStyle = this._rgba(f.col, 0.35); ctx.beginPath(); ctx.arc(hx, hy - lift, Math.max(2.4, px(5)), 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy - lift, Math.max(1.1, px(2.2)), 0, TAU); ctx.fill();
      if (lift === 0) { const tp = Math.max(0, hp - f.len / d); ctx.strokeStyle = this._rgba(f.col, 0.8); ctx.lineWidth = px(f.w); ctx.beginPath(); ctx.moveTo(f.x + dx * tp, f.y + dy * tp); ctx.lineTo(hx, hy); ctx.stroke(); }
      return;
    }
    const tp = tt > f.fl ? Math.min(1, Math.max(0, hp - f.len / d) + ((tt - f.fl) / 0.1) * (1 - Math.max(0, hp - f.len / d))) : Math.max(0, hp - f.len / d);
    const tx = f.x + dx * tp, ty = f.y + dy * tp;
    // (0.72, Ramzies: "bullet lines are thick and look 2d") a tracer is a few centimetres across (a pixel at the least), and runs
    // from the gun down to where it struck: a body's middle, or the ground when it missed (it was a bar level at gun height)
    if (this._t3) { const gu = f.tall ? (VIEW.ts ? 3.2 : 7) : VIEW.ts ? 1.4 : 3.6, end = f.hit ? (f.side === 'e' ? gu * 0.75 : gu * 0.5) : 0.05; this._t3.push({ x: tx, y: ty, x2: hx, y2: hy, w: Math.min(f.kind === 'bolt' ? 0.26 : 0.16, Math.max(px(f.kind === 'bolt' ? 1.2 : 0.8), f.kind === 'bolt' ? 0.1 : 0.05)), col: f.col, up: gu + (end - gu) * Math.min(1, Math.max(0, (Math.hypot(tx - f.x, ty - f.y)) / (f.d || 1))), up2: gu + (end - gu) * Math.min(1, Math.hypot(hx - f.x, hy - f.y) / (f.d || 1)) }); return; }     // (GC 0.25) in 3D: a streak of light at gun height, not a line on the ground
    ctx.lineCap = 'round';
    if (f.kind === 'bolt') { ctx.strokeStyle = this._rgba(f.col, 0.28); ctx.lineWidth = px(f.w * 3.2); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke(); }
    else { ctx.strokeStyle = this._rgba(f.col, 0.18); ctx.lineWidth = Math.max(px(f.w * 2.6), 1.2); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke(); }     // (0.38: a faint glow round every tracer)
    ctx.strokeStyle = this._rgba(f.col, 0.95); ctx.lineWidth = Math.max(px(f.w), 0.5); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(px(f.w * 0.4), 0.3); ctx.beginPath(); ctx.moveTo(tx + (hx - tx) * 0.5, ty + (hy - ty) * 0.5); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Screen-space rectangles (canvas px) of the DOM HUD panels, refreshed a few times a second.
  _hudRects() {
    const now = performance.now();
    if (this._hr && now - this._hrT < 400) return this._hr;
    const out = [];
    try {
      const cv = this.cv || document.getElementById('view');
      const cr = cv.getBoundingClientRect(), k = this.W / cr.width;
      for (const sel of ['#topbar', '.hud-tr', '#hdpanel', '#selpanel', '#tactical', '#weapons', '.hud-br', '#minimap', '#notices', '#btn-menu', '#btn-pause', '#btn-speed', '#btn-follow', '#fire-btn', '#dropcd', '#center-msg']) {     // (0.21: on a phone the minimap's column is not a box)
        const el = document.querySelector(sel);
        if (!el || el.offsetParent === null) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        out.push({ l: (r.left - cr.left) * k, r: (r.right - cr.left) * k, t: (r.top - cr.top) * k, b: (r.bottom - cr.top) * k });
      }
    } catch (e) { /* no DOM (headless) */ }
    this._hr = out; this._hrT = now;
    return out;
  }

  _edgeArrows(ctx, m, w2sx, w2sy, scale, ui) {
    if (document.body.classList.contains('hide-ui')) return;     // (0.54) Hide UI: the arrows to off-screen objectives and their names too
    const W = this.W, H = this.H, pad = 34 * this.dpr, d = this.dpr;
    const items = [];
    // every team: each Vanguard in its group colour, and each Infantry squad in its squad colour
    // (Vanguards standing together share one arrow, with a dot in each one's colour, so the edge does not fill up)
    const hg = [];
    for (const a of m.vgAlive) {
      const tm = m.teams[a.team], col = tm ? tm.color : this.allyColor();
      const g = hg.find((q) => Math.hypot(q.x - a.x, q.y - a.y) < 40);
      if (g) { g.tags.push(m.tag(a)); g.cols.push(col); } else hg.push({ x: a.x, y: a.y, tags: [m.tag(a)], cols: [col] });
    }
    for (const g of hg) items.push({ x: g.x, y: g.y, col: g.cols[0], label: g.tags.join(' '), team: true, shape: 'shield' });
    // (piece 4) a downed Vanguard off screen: the act-now yellow, and how long they have
    for (const a of m.vgDown) if (!a.dead && a.down) items.push({ x: a.x, y: a.y, col: ACT, label: `${m.tag(a)} ${tr('lab.down')} ${Math.max(0, Math.ceil(a.down.until - m.t))}S`, team: true, shape: 'shield', obj: true });
    const sq = new Map();
    for (const a of m.infantryAlive) { const q = sq.get(a.sq) || { x: 0, y: 0, n: 0 }; q.x += a.x; q.y += a.y; q.n++; sq.set(a.sq, q); }
    const many = sq.size > 1 || m.infantry.sel >= 0;
    for (const [i, q] of sq) items.push({ x: q.x / q.n, y: q.y / q.n, col: many ? squadColor(i) : this.allyColor(), label: many ? `S${i + 1}` : 'Infantry', team: true, shape: 'shield' });
    const ao = m.objectives.find((o) => !o.done), task = m.plan && m.plan.task;
    if (task && task.kind !== 'main') items.push({ x: task.x, y: task.y, col: task.kind === 'base' ? '#c8d2cc' : '#7fd8ff', label: tr(TASK_LABEL[task.kind] || 'lab.base') });
    if (m.phase === 'objective' && ao) {
      const g = ao.type === 'vip' ? (ao.state === 'carry' || ao.state === 'deliver' ? { x: ao.dx, y: ao.dy } : { x: ao.vip.x, y: ao.vip.y }) : { x: ao.x, y: ao.y };
      items.push({ x: g.x, y: g.y, col: '#ffe600', obj: true, label: tr(ao.type === 'nuke' ? 'lab.launch' : ao.type === 'vip' ? (ao.state === 'carry' || ao.state === 'deliver' ? 'lab.pickup' : 'lab.vip') : ao.type === 'evac' ? 'lab.evac' : ao.type === 'oil' ? 'lab.oil' : ao.type === 'cannon' ? 'lab.cannon' : ao.type === 'dome' ? 'lab.dome' : ao.type === 'gun' ? 'lab.gun' : 'lab.citadel') });
    }
    if (m.extraction.revealed && m.phase === 'extract') items.push({ x: m.extraction.x, y: m.extraction.y, col: '#ffe600', obj: true, label: tr('lab.extract') });   // (an arrow only once it is live)
    for (const p of m.pods) if (p.type === 'H' && !p.start) items.push({ x: p.x, y: p.y, col: '#ffe600', label: tr('lab.drop') });
    const esh = m.faction.shape || 'blob';
    for (const b of m.breaches) if (!b.dead && !b.kind) items.push({ x: b.x, y: b.y, col: this.enemyColor(m), label: tr('lab.breach'), shape: esh });
    for (const b of m.breaches) if (!b.dead && b.kind === 'hole') items.push({ x: b.x, y: b.y, col: this.enemyColor(m), label: tr('lab.bugHole'), shape: esh });
    for (const dr of m.drops || []) if (dr.state === 'hover' || dr.state === 'in') items.push({ x: dr.tx ?? dr.x, y: dr.ty ?? dr.y, col: this.enemyColor(m), label: tr(dr.mom ? 'lab.mother' : dr.kind === 'ship' ? 'n.dropship' : 'n.warpship'), shape: esh });
    if (m.boss && !m.boss.dead) items.push({ x: m.boss.x, y: m.boss.y, col: '#ff6a4a', label: m.boss.name, far: true });
    const SU = m.supply;
    if (SU && SU.state === 'inbound' && SU.drop) items.push({ x: SU.drop.x, y: SU.drop.y, col: '#9dffb8', obj: true, label: tr('lab.supply') });
    if (SU && SU.state === 'ask') { const a = m.allies.find((x) => x.id === SU.ask.by && !x.dead); if (a) items.push({ x: a.x, y: a.y, col: '#9dffb8', label: tr('hud.co.supAsk', { who: SU.ask.tag }) }); }
    for (const p of m.dships) if (p.state !== 'out') items.push({ x: p.x, y: p.y, col: this.allyColor(), label: tr(p.evac ? 'lab.evacShip' : 'lab.dship') });
    ctx.font = `${Math.round(10 * d)}px ui-monospace, Menlo, Consolas, monospace`;
    const obs = this._hudRects(), placed = [], Hv = Math.max(H * 0.4, H - (this.insetB || 0) * d);
    for (const it of items) {
      const sx = w2sx(it.x, it.y), sy = w2sy(it.x, it.y);
      if (sx > pad && sx < W - pad && sy > pad && sy < Hv - pad) continue;
      const cx = W / 2, cy = Hv / 2, dx = sx - cx, dy = sy - cy;
      const k = Math.min((W / 2 - pad) / Math.abs(dx || 1e-6), (Hv / 2 - pad) / Math.abs(dy || 1e-6));
      let ax = cx + dx * k, ay = cy + dy * k;
      const ang = Math.atan2(dy, dx);
      // Slide the marker along the screen edge until it clears the HUD panels.
      for (let pass = 0; pass < 3; pass++) {
        for (const r of obs) {
          if (ax > r.l - 70 * d && ax < r.r + 70 * d && ay > r.t - 14 * d && ay < r.b + 14 * d) {
            if (ay > Hv / 2) ay = r.t - 18 * d; else ay = r.b + 18 * d;
          }
        }
      }
      // and away from the arrows already placed, so labels pointing the same way stack instead of overprinting
      for (let pass = 0; pass < 8; pass++) {
        let hit = null;
        for (const q of placed) if (Math.abs(ax - q.x) < 150 * d && Math.abs(ay - q.y) < 15 * d) { hit = q; break; }
        if (!hit) break;
        ay = hit.y + (ay > Hv / 2 ? -16 * d : 16 * d);
      }
      ay = Math.max(pad * 0.6, Math.min(Hv - pad * 0.6, ay));
      placed.push({ x: ax, y: ay });
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = it.col; ctx.globalAlpha = 0.9;
      const z = it.team ? 1.35 : 1;   // teams get a bigger arrow with a dark edge, so they read over any ground
      if (it.shape) { ctx.beginPath(); ctx.moveTo(13 * d, 0); ctx.lineTo(6 * d, -5 * d); ctx.lineTo(6 * d, 5 * d); ctx.closePath(); ctx.fill(); }     // (piece 2, call 7) a side's own: a small tip, and its shape under it
      else { ctx.beginPath(); ctx.moveTo(10 * d * z, 0); ctx.lineTo(-6 * d * z, -7 * d * z); ctx.lineTo(-6 * d * z, 7 * d * z); ctx.closePath(); ctx.fill(); }
      if (it.team && !it.shape) { ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 1.5 * d; ctx.stroke(); }
      ctx.restore();
      if (it.shape) { ctx.globalAlpha = 0.95; sideMark(ctx, it.shape, ax, ay, 6 * d, it.col, 'rgba(0,0,0,0.8)', 1.5 * d); }
      const dist = Math.round(Math.hypot(it.x - ui.cam.x, it.y - ui.cam.y));
      const text = document.body.classList.contains('touch') && !it.obj && !it.far ? it.label : `${it.label} ${dist}M`;   // phones: a distance only for the objective
      if (it.team) { ctx.font = `bold ${Math.round(11 * d)}px ui-monospace, Menlo, Consolas, monospace`; ctx.lineWidth = 3 * d; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; }
      ctx.globalAlpha = 0.9; ctx.fillStyle = it.col;
      ctx.textAlign = ax > W / 2 ? 'right' : 'left';
      const tx2 = ax + (ax > W / 2 ? -14 * d : 14 * d), ty2 = Math.max(14 * d, Math.min(H - 8 * d, ay + 4 * d));
      if (it.team) ctx.strokeText(text, tx2, ty2);
      ctx.fillText(text, tx2, ty2);
      ctx.font = `${Math.round(10 * d)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.globalAlpha = 1;
    }
  }

  _reticle(ctx, m, aim, x, y, scale, now, ui) {
    const d = this.dpr, p = m.player, s = p.slots[p.weapon], info = p.aim, t = m.t, place = ui.placing;
    const isNuke = s.type === 'nuke', isUav = s.type === 'uav', isGun = s.type === 'gun';
    let status = '', bad = false;
    if (isGun) {
      const g = info.gun || { ammo: 0, max: 1, dry: true };
      if (!info.inZone) { status = tr('ret.gunNoVis'); bad = true; }
      else if (g.dry || g.ammo < 1) { status = tr('ret.gunDry'); bad = true; }
      else status = tr(info.lock ? 'ret.locked' : p.gun && p.gun.firing ? 'ret.firing' : 'ret.freeFire');
    } else if (isNuke) { if (!info.ready) { status = tr(s.uses <= 0 ? 'hud.w.launched' : 'ret.notArmed'); bad = true; } else status = tr('ret.armed'); }
    else if (s.type === 'empty') { status = tr('ret.empty'); bad = true; }
    else if (s.type === 'arty' && t >= s.readyAt && !info.inZone) { status = tr(info.artyWhy === 'range' ? 'ret.artyRange' : 'ret.gunNoVis'); bad = true; }
    else if (t < s.readyAt) { status = tr('ret.cooldown', { n: Math.ceil(s.readyAt - t) }); bad = true; }
    else if (s.uses <= 0) { status = tr('ret.noUses'); bad = true; }
    else if (!info.inZone) { status = tr('ret.noCover'); bad = true; }
    else status = tr(isUav ? 'ret.scanReady' : info.lock ? 'ret.locked' : 'ret.ready');
    if (info.jammed) { status = tr(info.jamSite ? 'ret.jamSite' : 'ret.jammed'); bad = true; }     // a commander's jammer covers the aim point
    const danger = info.danger && !isUav && !isGun;
    if (danger && !bad) status = tr('ret.danger');
    const col = danger ? '#ff4040' : bad ? '#ffb020' : isUav ? '#9dffb8' : '#7dff9b';
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.2, 1.4 * d);
    const gap = 9 * d, len = 20 * d;
    ctx.beginPath();
    ctx.moveTo(-gap - len, 0); ctx.lineTo(-gap, 0); ctx.moveTo(gap, 0); ctx.lineTo(gap + len, 0);
    ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap); ctx.moveTo(0, gap); ctx.lineTo(0, gap + len);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 1.6 * d, 0, TAU); ctx.fill();

    // Footprint: the blast radius, the area the shells spread over, and a pulsing danger-close ring
    if (!place) {
      ctx.setLineDash([4 * d, 4 * d]); ctx.globalAlpha = 0.85;
      const splash = info.splash * scale;
      if (splash > 2) { ctx.beginPath(); ctx.arc(0, 0, Math.max(7 * d, splash), 0, TAU); ctx.stroke(); }
      if (info.spread > 0) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(0, 0, info.spread * scale, 0, TAU); ctx.stroke(); }
      if (danger) { ctx.setLineDash([]); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now * 14); ctx.beginPath(); ctx.arc(0, 0, Math.max(12 * d, info.dangerR * scale), 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // the ship gun's magazine as an arc around the reticle
      if (isGun && info.gun) {
        const f = Math.max(0, Math.min(1, info.gun.ammo / info.gun.max));
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4 * d; ctx.beginPath(); ctx.arc(0, 0, 26 * d, 0, TAU); ctx.stroke();
        ctx.strokeStyle = info.gun.dry ? '#ff4a4a' : f < 0.25 ? '#ffb020' : '#ffd24a'; ctx.lineWidth = 3 * d;
        ctx.beginPath(); ctx.arc(0, 0, 26 * d, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();
      }
      // cooldown arc
      if (!isGun && t < s.readyAt && s.readyAt - t < 60 && s.type !== 'nuke') {
        const cd = (slotCd(m, p.weapon) || 30), f = 1 - (s.readyAt - t) / cd;
        ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.arc(0, 0, 26 * d, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, f))); ctx.stroke();
      }
      const small = document.body.classList.contains('touch');   // phones: the weapon bar already names the weapon, so only say what is wrong
      ctx.font = `${Math.round((small ? 9.5 : 11) * d)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center'; ctx.fillStyle = col;
      if (small) { if (status && (bad || danger)) ctx.fillText(status, 0, gap + len + 13 * d); }
      else { ctx.fillText(info.name, 0, gap + len + 16 * d); if (status) ctx.fillText(status, 0, gap + len + 30 * d); }
      if (info.delay > 0) {
        ctx.fillStyle = 'rgba(157,255,184,0.8)';
        if (small) ctx.fillText(`${info.delay.toFixed(1)}S`, 0, -(gap + len + 6 * d));
        else { ctx.textAlign = 'left'; ctx.fillText(tr('ret.impact', { n: info.delay.toFixed(1) }), gap + len + 8 * d, 4 * d); }
      }
    }
    ctx.textAlign = 'left';
    ctx.restore();
  }

  _post(ctx) {
    ctx.globalAlpha = 1;
    if (!this.ov.parentNode) ctx.drawImage(this.ov, 0, 0);   // only when the overlay could not be layered over the view
  }

  // Slow-drifting terrain for the title and briefing screens.
  drawAttract(now) {
    if (!this.terrain) return;
    const ctx = this.ctx, W = this.W, H = this.H, view = 420, scale = W / view;
    const cx = SIZE / 2 + Math.cos(now * 0.05) * 420, cy = SIZE / 2 + Math.sin(now * 0.037) * 420;
    const tx = W / 2 - cx * scale, ty = H / 2 - cy * scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(scale, 0, 0, scale, tx, ty);
    this._layers(ctx, scale, W, H, tx, ty);
    // A few drifting squad strobes for atmosphere.
    const blink = (now % 1) < 0.18;
    for (let i = 0; i < 7; i++) {
      const x = cx - 40 + i * 14 + Math.sin(now * 0.4 + i) * 6, y = cy + 20 + Math.cos(now * 0.3 + i * 2) * 14;
      ctx.fillStyle = OWN.col; ctx.globalAlpha = blink ? 1 : 0.45;
      ctx.beginPath(); ctx.arc(x, y, i < 2 ? 4.5 : 3, 0, TAU); ctx.fill();
      if (blink) { ctx.strokeStyle = OWN.col; ctx.lineWidth = 1.2 / scale; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._post(ctx);
  }

  // ---------- minimap ----------
  // ---------- minimap and the tactical map ----------
  // The map picture for a map canvas of size S, scaled down from the terrain once.
  // Only the mission's area of operations (ao) is shown.
  _mapBg(S, key, ao) {
    const cache = this._mapBgs || (this._mapBgs = {});
    let b = cache[key];
    if (!b || b.width !== S || b._t !== this.terrain || b._ao !== ao) {
      b = cache[key] = document.createElement('canvas'); b.width = b.height = S; b._t = this.terrain; b._ao = ao;
      const bc = b.getContext('2d');
      bc.fillStyle = '#020a05'; bc.fillRect(0, 0, S, S);
      if (this.terrain) {
        const k = this.terrain.width / SIZE;
        bc.globalAlpha = 0.45; bc.imageSmoothingQuality = 'high';
        bc.drawImage(this.terrain, ao.x0 * k, ao.y0 * k, ao.size * k, ao.size * k, 0, 0, S, S); bc.globalAlpha = 1;
      }
    }
    return b;
  }
  // Compass letters at the middle of each edge. fs is the letter size in canvas units.
  _compass(c, S, fs) {
    c.font = `bold ${Math.round(fs)}px ui-monospace, Menlo, Consolas, monospace`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const pad = fs * 0.75;
    for (const [k, x, y] of [['n', S / 2, pad], ['s', S / 2, S - pad], ['w', pad, S / 2], ['e', S - pad, S / 2]]) {
      const L = tr('rose.' + k);
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - fs * 0.55, y - fs * 0.6, fs * 1.1, fs * 1.2);
      c.fillStyle = k === 'n' ? '#ffe600' : 'rgba(215,255,228,0.9)'; c.fillText(L, x, y + fs * 0.05);
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
  // The minimap is round: the whole area of operations sits inside the circle (MINI_Q of its width; input.js maps clicks the same way).
  drawMinimap(cv, m, cam) {
    const a = m.ao, c = cv.getContext('2d'), S = cv.width, R = S / 2, q = MINI_Q, o = (S * (1 - q)) / 2, k = (S * q) / a.size, t = m.t, ac = this.allyColor(), ec = this.enemyColor(m);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, S, S);
    c.save(); c.beginPath(); c.arc(R, R, R - 1, 0, TAU); c.clip();
    c.fillStyle = 'rgba(2,10,5,0.92)'; c.fillRect(0, 0, S, S);
    c.save(); c.beginPath(); c.arc(R, R, (S * q) / 2, 0, TAU); c.clip();                              // the round area of operations
    c.drawImage(this._mapBg(S, 'mini', a), o, o, S * q, S * q); c.restore();
    c.strokeStyle = 'rgba(255,200,40,0.45)'; c.lineWidth = 1.2; c.beginPath(); c.arc(R, R, (S * q) / 2, 0, TAU); c.stroke();
    c.setTransform(1, 0, 0, 1, o - a.x0 * k, o - a.y0 * k);
    this._mapMarks(c, m, k, t, ac, ec);
    // Camera view rectangle
    const vw = cam.view, vh = cam.view * (this.H / this.W);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5;
    c.strokeRect((cam.x - vw / 2) * k, (cam.y - vh / 2) * k, vw * k, vh * k);
    c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    // N E S W, about eight screen pixels tall whatever size the minimap is shown at
    const shown = cv.clientWidth || S;
    this._compass(c, S, Math.max(9, Math.min(S * 0.16, 8.5 * (S / shown))));
    c.strokeStyle = `rgba(${uiRgb()},0.55)`; c.lineWidth = 2; c.beginPath(); c.arc(R, R, R - 1.5, 0, TAU); c.stroke();
  }
  // The tactical map: the minimap's picture, big, with a grid, labels and a compass rose.
  drawBigMap(cv, m, cam) {
    const a = m.ao, c = cv.getContext('2d'), S = cv.width, t = m.t, ac = this.allyColor(), ec = this.enemyColor(m);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#020a05'; c.fillRect(0, 0, S, S);
    c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, TAU); c.clip(); c.drawImage(this._mapBg(S, 'big', a), 0, 0); c.restore();   // (round)
    c.strokeStyle = 'rgba(255,200,40,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, TAU); c.stroke();
    // a 100 m grid with sector letters (columns) and numbers (rows)
    const cells = Math.max(4, Math.round(a.size / 100)), cw = S / cells, fs = Math.max(12, S / 44);
    c.strokeStyle = `rgba(${uiRgb()},0.16)`; c.lineWidth = 1; c.beginPath();
    for (let i = 1; i < cells; i++) { c.moveTo(i * cw, 0); c.lineTo(i * cw, S); c.moveTo(0, i * cw); c.lineTo(S, i * cw); }
    c.stroke();
    c.font = `${Math.round(fs * 0.8)}px ui-monospace, Menlo, Consolas, monospace`; c.fillStyle = 'rgba(157,255,184,0.45)';
    for (let i = 0; i < cells; i++) { c.fillText(String.fromCharCode(65 + i), i * cw + 5, fs * 1.9); c.fillText(String(i + 1), 5, i * cw + fs * 3.1); }
    // the same marks as the minimap, drawn larger
    const u = S / 300, kk = (S / u) / a.size;
    c.setTransform(u, 0, 0, u, -a.x0 * kk * u, -a.y0 * kk * u);
    this._mapMarks(c, m, kk, t, ac, ec, true);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const k = S / a.size;
    // labels for what matters
    const lab = (x, y, text, col, dy = -1.6) => {
      c.font = `bold ${Math.round(fs)}px ui-monospace, Menlo, Consolas, monospace`; c.textAlign = 'center';
      const w = c.measureText(text).width + 8, X = Math.max(w / 2 + 2, Math.min(S - w / 2 - 2, (x - a.x0) * k)), Y = (y - a.y0) * k + dy * fs;
      c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(X - w / 2, Y - fs * 0.85, w, fs * 1.2);
      c.fillStyle = col; c.fillText(text, X, Y); c.textAlign = 'left';
    };
    for (const o of m.objectives) {
      if (o.done) continue;
      if (o.type === 'vip') { lab(o.vip.x, o.vip.y, tr('lab.vip'), '#ffe600'); lab(o.dx, o.dy, tr('lab.pickup'), '#ffe600'); }
      else if (o.type === 'evac') lab(o.x, o.y, tr('lab.evac'), '#ffe600');
      else if (o.type === 'nuke') lab(o.x, o.y, tr('lab.launchSite'), '#ffe600');
      else if (o.type === 'oil' || o.type === 'heart' || o.type === 'cannon' || o.type === 'dome' || o.type === 'gun') lab(o.x, o.y, tr('lab.' + o.type), '#ffe600');
      else lab(o.x, o.y, tr('lab.citadel'), '#ffe600');
    }
    if (m.extraction.revealed) lab(m.extraction.x, m.extraction.y, tr(m.extraction.state === 'open' ? 'lab.extract' : 'lab.extractCalled'), '#ffe600');
    for (const q of m.sides || []) if (!q.done && !q.failed && !q.hidden) lab(q.x, q.y, q.kind === 'radio' ? OPS.radio : q.kind === 'rescue' ? OPS.rescue : q.kind === 'arty' ? OPS.artySite : q.name, q.kind === 'propaganda' || q.kind === 'jammer' || q.kind === 'spore' ? '#ffb020' : '#7fd8ff');
    if (m.workSite && !m.workSite.dead) lab(m.workSite.x, m.workSite.y, m.workSite.name.toUpperCase(), m.workSite.fallen ? '#ff6a4a' : '#ffd24a');     // (0.52)
    for (const bc of m.beacons || []) if (bc.relit || t < C.beacons.darkSec) lab(bc.x, bc.y, OPS.beacon, '#6fc0ff', 2.2);
    if (m.supply && m.supply.drop) lab(m.supply.drop.x, m.supply.drop.y, tr('lab.supply'), '#9dffb8');
    if (m.vgAlive.length) lab(m.hx, m.hy, tr('lab.squad'), '#e8f6ff', 2.4);
    // camera view and the rose
    const vw = cam.view, vh = cam.view * (this.H / this.W);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
    c.strokeRect((cam.x - vw / 2 - a.x0) * k, (cam.y - vh / 2 - a.y0) * k, vw * k, vh * k);
    this._compass(c, S, fs * 1.3);
    const rx = S - fs * 4.2, ry = fs * 5.2, rr = fs * 2.4;
    c.strokeStyle = 'rgba(215,255,228,0.7)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(rx, ry, rr, 0, TAU); c.stroke();
    c.fillStyle = '#ffe600'; c.beginPath(); c.moveTo(rx, ry - rr * 1.15); c.lineTo(rx + rr * 0.28, ry); c.lineTo(rx - rr * 0.28, ry); c.closePath(); c.fill();
    c.fillStyle = 'rgba(215,255,228,0.75)'; c.beginPath(); c.moveTo(rx, ry + rr * 1.15); c.lineTo(rx + rr * 0.28, ry); c.lineTo(rx - rr * 0.28, ry); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(rx - rr, ry); c.lineTo(rx + rr, ry); c.stroke();
    c.strokeStyle = `rgba(${uiRgb()},0.5)`; c.lineWidth = 1; c.strokeRect(0.5, 0.5, S - 1, S - 1);
  }
  // Everything both maps show, at k canvas units per metre.
  _mapMarks(c, m, k, t, ac, ec, big = false) {
    // What the squad can see and where strikes can land
    c.fillStyle = 'rgba(125,255,155,0.13)';
    for (const a of m.alive) { c.beginPath(); c.arc(a.x * k, a.y * k, a.vision * k, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(157,255,184,0.9)'; c.lineWidth = 1.5; c.fillStyle = 'rgba(125,255,155,0.12)';
    for (const u of m.uavs) { c.beginPath(); c.arc(u.x * k, u.y * k, u.r * k, 0, TAU); c.fill(); c.stroke(); }
    c.fillStyle = 'rgba(127,216,255,0.1)'; c.strokeStyle = 'rgba(127,216,255,0.55)'; c.lineWidth = 1;
    for (const u of m.relays || []) { c.beginPath(); c.arc(u.x * k, u.y * k, u.r * k, 0, TAU); c.fill(); c.stroke(); }
    // Bases are always known
    for (const b of m.bases) {
      c.lineWidth = 2;
      if (b.destroyed) {
        c.strokeStyle = 'rgba(160,170,165,0.5)'; c.beginPath(); c.moveTo(b.x * k - 4, b.y * k - 4); c.lineTo(b.x * k + 4, b.y * k + 4); c.moveTo(b.x * k + 4, b.y * k - 4); c.lineTo(b.x * k - 4, b.y * k + 4); c.stroke();
        continue;
      }
      c.strokeStyle = '#c8d2cc';
      c.beginPath(); c.arc(b.x * k, b.y * k, b.fortress ? 8 : 5, 0, TAU); c.stroke();
      if (b === m.squad.base) { c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(b.x * k, b.y * k, 8, 0, TAU); c.stroke(); }
    }
    // Points of interest and enemy breaches
    c.lineWidth = 1.5;
    for (const p of m.pois) {
      if (p.done) continue;
      c.strokeStyle = '#ffb020'; c.strokeRect(p.x * k - 3.5, p.y * k - 3.5, 7, 7);
    }
    c.fillStyle = '#d9e8b0';
    for (const q of m.loot || []) if (!q.done) { c.beginPath(); c.moveTo(q.x * k, q.y * k - 3); c.lineTo(q.x * k + 3, q.y * k); c.lineTo(q.x * k, q.y * k + 3); c.lineTo(q.x * k - 3, q.y * k); c.closePath(); c.fill(); }
    for (const b of m.breaches) {
      if (b.dead) continue;
      c.strokeStyle = ec; c.fillStyle = ec; c.lineWidth = 2; c.beginPath(); c.arc(b.x * k, b.y * k, 5, 0, TAU); c.stroke();
      c.beginPath(); c.arc(b.x * k, b.y * k, 2, 0, TAU); c.fill();
    }
    if (m.extraction.revealed) {
      const ex = m.extraction, on = ex.state === 'called' || ex.state === 'landing' || ex.state === 'boarding' || ex.state === 'beacon';
      c.fillStyle = '#ffe600'; this._diamond(c, ex.x * k, ex.y * k, 7);
      if (on) { c.strokeStyle = '#ffe600'; c.lineWidth = 1.5; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); c.beginPath(); c.arc(ex.x * k, ex.y * k, 11, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    }
    // The free-fire zone, enemy flares and the ships bringing reinforcements
    const SU = m.supply, sd = SU && SU.state === 'inbound' ? SU.drop : null;
    if (sd) { c.fillStyle = '#9dffb8'; c.fillRect(sd.x * k - 3, sd.y * k - 3, 6, 6); c.strokeStyle = '#9dffb8'; c.lineWidth = 1.5; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 8); c.beginPath(); c.arc(sd.x * k, sd.y * k, 8, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    for (const dr of m.drops || []) {
      if (dr.state === 'down' || dr.dead) continue;
      c.fillStyle = ec; c.save(); c.translate(dr.x * k, dr.y * k); c.rotate(Math.atan2(dr.dy || 0, dr.dx || 1));
      c.beginPath(); c.moveTo(5, 0); c.lineTo(-4, -3.5); c.lineTo(-2, 0); c.lineTo(-4, 3.5); c.closePath(); c.fill(); c.restore();
    }
    // Objectives
    for (const o of m.objectives) {
      if (o.done) continue;
      c.strokeStyle = '#ffe600'; c.fillStyle = '#ffe600'; c.lineWidth = 2;
      if (o.type === 'nuke') { c.beginPath(); c.arc(o.x * k, o.y * k, 6, 0, TAU); c.stroke(); c.beginPath(); c.arc(o.x * k, o.y * k, 2.5, 0, TAU); c.fill(); }
      if (o.type === 'nuke') for (const sh of m.shells) {     // (0.40) the nuke on its way, a white dot over the map
        if (!sh.nuke || sh.sx === undefined) continue;
        const u = Math.max(0, Math.min(1, (t - sh.t0) / (sh.at - sh.t0))), g = u * u * (1.6 - 0.6 * u);
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc((sh.sx + (sh.x - sh.sx) * g) * k, (sh.sy + (sh.y - sh.sy) * g) * k, 2.5, 0, TAU); c.fill(); c.fillStyle = '#ffe600';
      }
      else if (o.type === 'oil') { c.beginPath(); c.arc(o.x * k, o.y * k, 5, 0, TAU); c.stroke(); c.fillRect(o.x * k - 1, o.y * k - 5, 2, 5); }
      else if (o.type === 'heart') { c.beginPath(); c.arc(o.x * k, o.y * k, 5, 0, TAU); c.stroke(); c.beginPath(); c.arc(o.x * k, o.y * k, 2.2, 0, TAU); c.fill(); }     // (item 7)
      else if (o.type === 'gun') { c.fillStyle = '#ffe600'; c.beginPath(); c.moveTo(o.x * k, o.y * k - 6); c.lineTo(o.x * k + 4, o.y * k + 4); c.lineTo(o.x * k - 4, o.y * k + 4); c.closePath(); c.fill(); }     // (0.53) the defence gun
      else if (o.type === 'dome') { if (o.dome.up) { c.strokeStyle = 'rgba(170,225,255,0.9)'; c.beginPath(); c.arc(o.x * k, o.y * k, Math.max(6, o.dome.r * k), 0, TAU); c.stroke(); } }
      else if (o.type === 'cannon') { c.beginPath(); c.arc(o.x * k, o.y * k, 7, 0, TAU); c.stroke(); }
      else if (o.type === 'evac') {
        c.strokeRect(o.sx * k - 3.5, o.sy * k - 3.5, 7, 7);
        c.beginPath(); c.moveTo(o.hx * k - 5, o.hy * k + 3); c.lineTo(o.hx * k - 5, o.hy * k - 1); c.lineTo(o.hx * k, o.hy * k - 4); c.lineTo(o.hx * k + 5, o.hy * k - 1); c.lineTo(o.hx * k + 5, o.hy * k + 3); c.closePath(); c.stroke();
        c.setLineDash([2, 2]); c.lineWidth = 1; c.beginPath(); c.moveTo(o.sx * k, o.sy * k); c.lineTo(o.hx * k, o.hy * k); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#e8f4ff'; for (const v of m.civs || []) if (!v.dead) c.fillRect(v.x * k - 0.75, v.y * k - 0.75, 1.5, 1.5);
      }
      else if (o.type === 'vip') {
        this._diamond(c, o.vip.x * k, o.vip.y * k, 5);
        c.beginPath(); c.moveTo(o.dx * k - 5, o.dy * k + 4); c.lineTo(o.dx * k + 5, o.dy * k + 4); c.lineTo(o.dx * k, o.dy * k - 5); c.closePath(); c.stroke();
      }
    }
    // Placed assets
    c.fillStyle = ac;
    for (const s of m.assets) if (!s.dead && (s.kind === 'turret' || s.kind === 'vehicle')) c.fillRect(s.x * k - 1.5, s.y * k - 1.5, 3, 3);
    // (0.52) the work site: a gold square (dim while idle, red when it has fallen)
    if (m.workSite && !m.workSite.dead) { const w = m.workSite, x = w.x * k, y = w.y * k; c.strokeStyle = w.fallen ? '#ff6a4a' : w.workers ? '#ffd24a' : 'rgba(255,210,74,0.6)'; c.lineWidth = 1.6; c.strokeRect(x - 4, y - 3, 8, 6); if (w.workers && !w.fallen) { c.fillStyle = '#ffd24a'; c.fillRect(x - 2, y - 1, 4, 2); } }
    // Side missions: radio towers (a mast), Infantry under fire (a ring); and the Infantry drop beacons (blue while lit)
    for (const q of m.sides || []) {
      if (q.kind === 'propaganda' || q.failed) continue;
      if (q.kind === 'spore') { if (!q.done) { const x = q.x * k, y = q.y * k; c.strokeStyle = 'rgba(190,230,110,0.8)'; c.lineWidth = 1.2; c.setLineDash([2, 3]); c.beginPath(); c.arc(x, y, q.R * k, 0, TAU); c.stroke(); c.setLineDash([]); } continue; }     // (0.40: its cloud)
      const x = q.x * k, y = q.y * k;
      if (q.kind === 'radio') { c.strokeStyle = q.done ? 'rgba(127,216,255,0.6)' : '#7fd8ff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x - 4, y + 4); c.moveTo(x, y - 5); c.lineTo(x + 4, y + 4); c.moveTo(x - 2.5, y + 1); c.lineTo(x + 2.5, y + 1); c.stroke(); }
      else if (q.kind === 'arty') { if (!q.done) { c.strokeStyle = '#7fd8ff'; c.lineWidth = 1.5; c.strokeRect(x - 3.5, y - 3.5, 7, 7); } }
      else if (q.kind === 'jammer') { if (!q.done) { c.strokeStyle = '#ff6a4a'; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); c.arc(x, y, q.R * k, 0, TAU); c.stroke(); c.setLineDash([]); c.fillStyle = '#ff6a4a'; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4.5, y + 4); c.lineTo(x - 4.5, y + 4); c.closePath(); c.fill(); } }
      else if (!q.done) { c.strokeStyle = q.state === 'siege' ? '#ff8a6a' : '#9dd0ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.stroke(); }
    }
    for (const g of m.posts || []) { if (g.dead) continue; c.fillStyle = OWN.col; const s = g.what === 'arty' ? 3 : 2; c.fillRect(g.x * k - s, g.y * k - s, s * 2, s * 2); }     // what Infantry built
    for (const bc of m.beacons || []) {
      const lit = bc.relit || t < C.beacons.darkSec;
      c.strokeStyle = lit ? OWN.col : 'rgba(140,150,150,0.5)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(bc.x * k, bc.y * k - 5); c.lineTo(bc.x * k, bc.y * k + 4); c.moveTo(bc.x * k - 3.5, bc.y * k + 4); c.lineTo(bc.x * k + 3.5, bc.y * k + 4); c.stroke();
    }
    // The radar's last sweep (faint), enemies in view, enemies that gave themselves away, and a super heavy wherever it is
    const RD = m.radar;
    if (RD && RD.blips.length) {
      const f = Math.max(0.2, 1 - (t - RD.at) / Math.max(1, RD.nextAt - RD.at));
      c.fillStyle = ec; c.globalAlpha = 0.35 + 0.45 * f;
      for (const b of RD.blips) { const r = b.k === 'H' || b.boss ? 1.6 : 1.1; c.fillRect(b.x * k - r, b.y * k - r, r * 2, r * 2); }
      c.globalAlpha = 1;
      if (t - RD.at < 1.2 && m.vgAlive.length) { c.strokeStyle = `rgba(157,255,184,${0.6 * (1 - (t - RD.at) / 1.2)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(m.hx * k, m.hy * k, (40 + (t - RD.at) * 500) * k, 0, TAU); c.stroke(); }
    }
    // (piece 2, call 7) each side by its shape as well as its colour: the enemy in theirs (the Molt a blob, the Foundry a block,
    // the Talon a blade), ours a shield
    const esh = m.faction.shape || 'blob', er = big ? 1.9 : 1.6;
    for (const e of m.enemies) if (!e.dead && (e.vis > 0 || e.revealUntil > t)) { const hv = e.kind === 'H' || e.boss; sideMark(c, esh, e.x * k, e.y * k, hv ? er * 1.5 : er, ec, 'rgba(0,0,0,0.7)', 0.8); }
    const B = m.boss && !m.boss.dead ? m.boss : null;
    if (B) {
      const bx = B.x * k, by = B.y * k, s = big ? 9 : 6;
      c.strokeStyle = '#ff6a4a'; c.lineWidth = 2;
      c.beginPath(); c.arc(bx, by, s, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(bx - s * 0.6, by - s * 0.6); c.lineTo(bx + s * 0.6, by + s * 0.6); c.moveTo(bx + s * 0.6, by - s * 0.6); c.lineTo(bx - s * 0.6, by + s * 0.6); c.stroke();
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5); c.beginPath(); c.arc(bx, by, s + 5, 0, TAU); c.stroke(); c.globalAlpha = 1;
      if (big) { c.fillStyle = '#ff8a6a'; c.font = 'bold 13px ui-monospace, Menlo, Consolas, monospace'; c.textAlign = 'center'; c.fillText(B.name, bx, by - s - 9); }
    }
    // Vanguard pods, Infantry squads with their orders, and dropships
    for (const p of m.pods) { c.strokeStyle = ac; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x * k, p.y * k, 4, 0, TAU); c.stroke(); }
    drawMiniInfantry(c, m, k, ac);
    // Vanguards, with each one's ping in its group color
    c.fillStyle = ac;
    // (big and outlined so they stand out on the minimap; the tactical map adds each one's letter)
    for (const a of m.vgAlive) {
      const tm = m.teams[a.team], col = tm ? tm.color : ac, x = a.x * k, y = a.y * k, r = big ? 5 : 6;
      if (a.ping) { c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.arc(a.ping.x * k, a.ping.y * k, 3.5, 0, TAU); c.stroke(); }
      sideMark(c, 'shield', x, y, r + 1.2, col, 'rgba(0,0,0,0.9)', 2.4);     // (piece 2: ours, a shield)
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y - r * 0.15, r * 0.32, 0, TAU); c.fill();
      if (big && tm) { c.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(tm.letter, x, y - r - 5); c.fillStyle = col; c.fillText(tm.letter, x, y - r - 5); c.textAlign = 'left'; }
    }
    // (piece 4) the downed: a shield flashing the act-now yellow, with a cross, until someone gets them up
    for (const a of m.vgDown) {
      if (a.dead || !a.down) continue;
      const x = a.x * k, y = a.y * k, r = big ? 5 : 6, on = (t * 2) % 1 < 0.6;
      sideMark(c, 'shield', x, y, r + 1.2, on ? ACT : 'rgba(40,40,40,0.9)', ACT, 1.6);
      c.strokeStyle = on ? '#14171a' : ACT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - r * 0.45, y - r * 0.1); c.lineTo(x + r * 0.45, y - r * 0.1); c.moveTo(x, y - r * 0.55); c.lineTo(x, y + r * 0.35); c.stroke();
    }
  }

  // ---------- helpers ----------
  _diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }
  _bracket(ctx, x, y, r, lw, col) {
    const l = r * 0.55;
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(x + sx * r, y + sy * (r - l)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - l), y + sy * r); }
    ctx.stroke();
  }
  _rgba(hex, a) {
    if (hex.startsWith('rgb')) return hex;
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
}
