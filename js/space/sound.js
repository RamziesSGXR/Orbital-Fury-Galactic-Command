// THE FLEET BATTLE'S SOUND (GC 0.99.2; docs/vision/space-battle.md, section 5: "through the hull"). Space is silent, so
// what you hear is what the flagship feels and what its sensors report: a low hum under everything; our guns as a deep
// thud through the hull, felt more than heard; point defence as a fast buzz; hull hits as dull metal clangs; a reactor
// going as a long low boom with crackle; and from the sensors, a rising hiss for a shell passing close, a lock tone and a
// warning chirp for torpedoes coming. A ship dying far off is a sensor report, not a roar. The captains' callouts are
// short bursts of the ground fight's radio voice (js/core/voice.js: the sound of someone talking, not words; Ramzies, 30
// November 2026), each captain their own pitch, the line itself on screen. Music, low and percussive, rises as the lines meet and falls away after. In the tactical view
// (zoomed far out, or T) the guns fade and the sensor room's quiet takes over.
//
// Everything is made in the browser, on the game's one sound engine (js/ground/audio.js) and its buses, so the AUDIO
// options (effects, ambience, voices, music, the master and mute) apply here as everywhere.
//
//   const snd = new FleetSound(audio); snd.start(); ... each frame: snd.update(battle, events, view, real, { paused, tactical });
//   snd.say('Torpedoes away', shipId)   a captain's callout, on the radio;   snd.stop() on leaving;   snd.info() for the tests
import { SHIPS, WEAPONS } from './config.js';
import { K } from './view.js';
import { radio } from '../core/voice.js';
import { sfx, music, preload } from '../core/soundbank.js';

const R2 = 700 * 700;                 // how far (m) a sound carries before it halves, with the camera's distance added in
const HEAVY = { mdHeavy: 1, mdBattery: 1.3, spinal: 1.5, artillery: 1.3 }, GUIDED = { missile: 1, torpedo: 1, torpCraft: 1 };
const STEP = 60 / 80 / 4;             // the score: 80 beats a minute, in sixteenths
// (December 2026; docs/FEEDBACK.md 3 December: "more realistic audio than just computer generated chirps and some more Grand style
// music"; js/core/soundbank.js) the biggest sounds from the sound bank when it has them (assets/audio/README.md's shared ids), the
// synth voice below when it has not: the guns and hits through the hull as before, the blasts and launches clean on the effects.
// The bank caps how many copies play at once; the gaps below (GAP) still keep one a kind a moment.
const BANK = { heavy: { id: 'cannon_ship', hull: true, v: 1 }, clang: { id: 'impact_metal', hull: true, v: 0.9 }, impact: { id: 'impact_metal', hull: true, v: 0.5 },
  blow: { id: 'explosion_big', hull: true, v: 0.9 }, small: { id: 'explosion_big', v: 0.8 }, reactor: { id: 'explosion_huge', v: 1 },
  missile: { id: 'missile_launch', v: 0.7 }, torpOut: { id: 'missile_launch', v: 0.9, rate: 0.75 }, lock: { id: 'ui_alert', v: 0.6 } };

export class FleetSound {
  constructor(audio) {
    this.A = audio; this.on = false; this.n = {}; this.said = 0; this.q = []; this.busy = 0;
    this.ear = { x: 0, y: 0, z: 0, h: 800 }; this.far = 0; this.pd = 0; this.heat = 0; this.met = false; this.chirpT = 0; this.last = {}; this.torpCall = -99;
    this.score = new Score(this);
  }
  get ctx() { return this.A && this.A.ctx; }
  _ready() { const c = this.ctx; return !!(c && c.state === 'running' && this.A.noiseBuf); }

  // ---------------------------------------------------------------- the chain: the hull (thuds and clangs, heard through
  // metal: low-passed and ringing), the sensors (clean electronic), the ambience, the music, the voices
  _build() {
    if (this.bus || !this._ready()) return !!this.bus;
    const c = this.ctx, A = this.A, g = (to, v = 1) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const fx = g(A.sfxBus, 0), amb = g(A.ambBus || A.sfxBus, 0), mus = g(A.musBus, 0), voice = g(A.voiceBus || A.sfxBus, 0);
    // the hull: what is felt through the plates comes in dull, and the hull rings with it
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.8;
    const ring = c.createConvolver(); ring.buffer = hullRing(c); const wet = g(fx, 0.55); lp.connect(fx); lp.connect(ring); ring.connect(wet);
    const hull = c.createGain(); hull.gain.value = 2.2; hull.connect(lp);      // (felt, not heard: loud enough to feel)
    const sensor = g(fx, 0.8);
    this.bus = { fx, amb, mus, voice, hull, sensor, all: [fx, amb, mus, voice] };
    return true;
  }
  start() {
    this.on = true; this.n = {}; this.said = 0; this.q = []; this.heat = 0; this.met = false; this.pd = 0; this.last = {}; this.torpCall = -99; this.spin = null; this.n0 = null; this.busy = 0;
    if (!this._build()) return;      // (no sound yet: it starts on the first frame after the browser lets it)
    this._startLoops();
  }
  _startLoops() {
    if (this.loops || !this.bus) return;
    const c = this.ctx, t = c.currentTime, B = this.bus;
    for (const n of B.all) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(1, t + 2.5); }
    const L = this.loops = { nodes: [] }, keep = (n) => { L.nodes.push(n); return n; };
    const osc = (type, f, to, v, lpf) => { const o = keep(c.createOscillator()); o.type = type; o.frequency.value = f; const gn = c.createGain(); gn.gain.value = v; if (lpf) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lpf; o.connect(fl); fl.connect(gn); } else o.connect(gn); gn.connect(to); o.start(); return { o, g: gn }; };
    const hiss = (f, to, v, q = 0.7, type = 'lowpass') => { const s = keep(c.createBufferSource()); s.buffer = this.A.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = v; s.connect(fl); fl.connect(gn); gn.connect(to); s.start(0, Math.random()); return { s, f: fl, g: gn }; };
    const lfo = (param, rate, depth) => { const l = keep(c.createOscillator()), lg = c.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg); lg.connect(param); l.start(); };
    // the hum: the flagship's own machinery, two low notes a shade apart so it breathes, and air moving in the hull
    const hum = c.createGain(); hum.gain.value = 0.9; hum.connect(B.amb);
    osc('sine', 41.2, hum, 0.05); osc('sine', 41.55, hum, 0.045); osc('triangle', 82.6, hum, 0.012, 300);
    const air = hiss(140, hum, 0.05, 0.5); lfo(air.g.gain, 0.05, 0.02); lfo(air.f.frequency, 0.08, 40);
    // the drive: a deeper rumble that swells when our ships near the camera burn hard
    L.drive = hiss(75, hum, 0.0, 0.9);
    // the sensor room: a low, quiet bed (louder as the guns fade, zoomed out). (GC 0.99.13, Ramzies: "There is some high pitched
    // audio hum that is incredibly annoying": it was this room's two steady tones, 620 and 931 Hz, and a hiss at 3200 Hz, always
    // on and loudest zoomed out; measured on the game's master, they stood 20 to 30 dB over everything else above 400 Hz.) Now:
    // air through the vents, low-passed, and a soft deep note under it; nothing steady above a few hundred hertz
    const room = c.createGain(); room.gain.value = 0; room.connect(B.amb); L.room = room;
    osc('sine', 55, room, 0.006); const vent = hiss(260, room, 0.012, 0.5); lfo(vent.g.gain, 0.07, 0.004);
    // point defence: a fast buzz, rounds in a stream (a saw chopped by a square at its rate)
    const pdg = c.createGain(); pdg.gain.value = 0; pdg.connect(B.hull); L.pd = pdg;
    const buzz = c.createGain(); buzz.gain.value = 0.5; buzz.connect(pdg);
    const bo = osc('triangle', 96, buzz, 0.7, 600); const ch = keep(c.createOscillator()); ch.type = 'square'; ch.frequency.value = 21; const chg = c.createGain(); chg.gain.value = 0.5; ch.connect(chg); chg.connect(buzz.gain); ch.start(); L.pdOsc = bo.o;     // (GC 0.99.13: a triangle low-passed, and its hiss below: a thud of rounds, not a whine)
    hiss(700, pdg, 0.25, 0.9, 'bandpass');
    this.score.start();
    try { preload(c, [...new Set(Object.values(BANK).map((x) => x.id))]); } catch { /* the bank is optional */ }
  }
  stop() {
    this.on = false; this.q = [];
    this.score.stop(); if (this.ctx && this.bus) music(this.ctx, this.bus.mus, null); this.mus = null;
    const c = this.ctx; if (!c || !this.bus) { this.loops = null; return; }
    const t = c.currentTime, L = this.loops; this.loops = null;
    for (const n of this.bus.all) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + 0.6); }
    if (L) setTimeout(() => { for (const n of L.nodes) try { n.stop(); } catch { /* stopped */ } }, 800);
    if (this.spin) { try { this.spin.o.stop(t + 0.7); } catch { /* stopped */ } this.spin = null; }
  }

  // ---------------------------------------------------------------- each frame
  update(b, events, view, real, o = {}) {
    if (!this.on || !b) return;
    if (!this.bus) { if (!this._build()) return; this._startLoops(); }
    if (!this.loops) this._startLoops();
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, L = this.loops;
    // where we listen from: the point the camera looks at, as far off as the camera is (zoom out and it all goes quiet)
    const tg = view.controls.target, h = view.camera.position.distanceTo(tg) / K;
    this.ear = { x: tg.x / K, y: tg.y / K, z: tg.z / K, h }; this.view = view;
    const farT = o.tactical ? 1 : Math.max(0, Math.min(1, (h - 2600) / 4000));
    this.far += (farT - this.far) * Math.min(1, real * 3);
    const near = 1 - 0.85 * this.far;
    L.room.gain.setTargetAtTime(0.25 + 1.6 * this.far, t, 0.4);
    // what happened this frame, heard: each kind once a frame at most, the loudest of it
    const hit = {};
    const take = (k, v, pan, extra) => { if (v > (hit[k] ? hit[k].v : 0)) hit[k] = { v, pan, ...extra }; };
    let pdNow = 0;
    for (const e of events) {
      switch (e.t) {
        case 'fire': {
          if (e.ship == null) break; const s = b.get(e.ship); if (!s || s.side !== 'a') break;      // only our guns are felt
          const W = WEAPONS[e.w]; if (!W) break; const H = this._heard(e.from);
          if (GUIDED[e.w]) take(W.kind === 'missile' ? 'missile' : 'torpOut', H.g, H.pan);
          else if (HEAVY[e.w]) take('heavy', H.g * HEAVY[e.w], H.pan, { n: (hit.heavy ? hit.heavy.n : 0) + 1 });
          else take('light', H.g, H.pan);
          break;
        }
        case 'pd': { if (e.ship == null) break; const s = b.get(e.ship); if (!s || s.side !== 'a') break; pdNow += this._g(e.from); break; }
        case 'hit': {
          const s = b.get(e.ship); if (!s) break; const H = this._heard(e.at);
          if (/torp/i.test(e.w || '') && !e.shield) { take('blow', s.side === 'a' ? 0.45 + 0.55 * H.g : 0.3 + 0.6 * H.g, H.pan); break; }     // a torpedo through: a deep blow you feel
          if (s.side !== 'a') { take(e.shield && s.faction === 'talon' ? 'fizz' : 'impact', H.g * Math.min(1.2, 0.4 + e.dmg / 80), H.pan); break; }
          if (e.shield) take('fizz', H.g, H.pan); else if (/^(beam|lance)$/.test(e.w || '')) take('sear', H.g * Math.min(1.4, 0.5 + e.dmg / 80), H.pan);     // (GC 0.99.8) a beam on our plating: it burns
          else take('clang', H.g * Math.min(1.4, 0.5 + e.dmg / 60), H.pan, { big: e.dmg > 50 });
          break;
        }
        case 'partDown': { const s = b.get(e.ship); if (!s) break; const H = this._heard(s.pos); take(s.side === 'a' ? 'partOurs' : 'partTheirs', 0.35 + 0.65 * H.g, H.pan); break; }
        case 'kill': { const s = b.get(e.ship); if (!s) break; const H = this._heard(s.pos), big = SHIPS[s.key].L >= 150; take(big ? 'reactor' : 'small', H.g, H.pan, { ours: s.side === 'a' }); this.heat += 1.2; break; }
        case 'launch': { const w = b.get(e.wing), car = w && b.get(w.carrier); if (car && car.side === 'a') { const H = this._heard(car.pos); take('hangar', H.g, H.pan); } break; }
        case 'ability': { const s = b.get(e.ship); if (s && s.side === 'a') take('ability', 1, 0); break; }
        case 'board': { const s = b.get(e.ship); if (s && s.side === 'a') { const H = this._heard(e.at); take('latch', Math.max(0.3, H.g), H.pan); } break; }     // (GC 0.99.8)
        case 'taken': { const s = b.get(e.ship); if (s && s.side === 'a') take('lost', 1, 0); break; }
        case 'jumpStart': if (e.side === 'a') this._spinUp(); else take('theirJump', 1, 0); break;
        case 'jumped': { const s = b.get(e.ship); const H = s ? this._heard(s.pos) : { g: 0.3, pan: 0 }; take('jumped', Math.max(0.25, H.g), H.pan); break; }
      }
      if (e.t === 'fire') this.heat += 0.025; else if (e.t === 'hit') this.heat += 0.04; else if (e.t === 'partDown') this.heat += 0.3;
    }
    // the guns and the hull, near, fade as the view goes far out; sensor reports keep their floor
    for (const k in hit) { const x = hit[k]; this._play(k, x.v * (/^(heavy|light|missile|torpOut|clang|fizz|hangar|impact|sear|latch)$/.test(k) ? near : 1), x.pan, x); }
    // point defence: a held buzz as loud as our mounts firing near the camera
    this.pd = this.pd * Math.exp(-real * 7) + pdNow * 0.12;
    L.pd.gain.setTargetAtTime(Math.min(0.32, this.pd) * near, t, 0.05); L.pdOsc.frequency.setTargetAtTime(92 + Math.min(30, this.pd * 40), t, 0.1);
    // the drive under the hum: our ships near the camera under thrust
    let drv = 0, nd = 0; for (const s of b.ships) { if (s.side !== 'a' || s.dead || s.gone || !SHIPS[s.key].speed) continue;     /* (a station has no drive) */ const g = this._g(s.pos); if (g < 0.08) continue; drv += g * Math.min(1, Math.hypot(s.vel[0], s.vel[1], s.vel[2]) / SHIPS[s.key].speed); nd++; }
    L.drive.g.gain.setTargetAtTime(Math.min(0.09, 0.012 + drv * 0.05) * near, t, 0.6);
    if (!o.paused && !b.over) this._sensors(b, real);
    // the score: how close the lines are, and how hot the fighting
    this.heat *= Math.exp(-(o.paused ? 0 : real) / 9);
    let gap = 1e9; const A_ = [], B_ = []; for (const s of b.ships) if (!s.dead && !s.gone) (s.side === 'a' ? A_ : B_).push(s);
    for (const a of A_) for (const q of B_) { const d = Math.hypot(a.pos[0] - q.pos[0], a.pos[1] - q.pos[1], a.pos[2] - q.pos[2]); if (d < gap) gap = d; }
    if (!this.n0) this.n0 = { a: Math.max(1, A_.length), b: Math.max(1, B_.length) };
    // and the break: when one side is nearly gone the drums ease off, though the fight goes on
    const close = Math.max(0, Math.min(1, (8200 - gap) / 4200)), hot = Math.tanh(this.heat / 7), left = Math.min(A_.length / this.n0.a, B_.length / this.n0.b);
    let I = b.over ? 0 : Math.min(1, 0.08 + 0.45 * close + 0.55 * hot) * (left < 0.4 ? 0.6 + left : 1);
    if (o.paused && !b.over) I *= 0.6;
    if (!this.met && !b.over && (close > 0.55 || hot > 0.5)) { this.met = true; this.score.rise(); }      // the lines meet
    this.score.update(I, real, !!b.over);
    // (December 2026) recorded music by the battle's state: tension on the approach, combat once the lines meet and it is hot (held a
    // while after it cools, docs/BEST-PRACTICES.md 6.6), victory or defeat at the end; while a track plays the synth score is silent
    { const M = this.mus || (this.mus = { state: null, coolT: 0 }); let st;
      if (b.over) st = b.over.winner === 'a' ? 'victory' : b.over.winner === 'b' ? 'defeat' : 'calm';
      else if (!this.met) st = 'tension';
      else { if (I > 0.4) M.coolT = 0; else M.coolT += o.paused ? 0 : real; st = I > 0.4 || (M.state === 'combat' && M.coolT < 14) ? 'combat' : 'tension'; }
      M.state = st; M.rec = music(c, this.bus.mus, st); this.score.duck(M.rec); }
    this._pump();
  }
  // how loud a thing at pos (metres) is to the ear, and where it is left to right on the screen
  _g(pos) { const E = this.ear, dx = pos[0] - E.x, dy = pos[1] - E.y, dz = pos[2] - E.z; return R2 / (R2 + dx * dx + dy * dy + dz * dz + E.h * E.h * 0.6); }
  _heard(pos) {
    const g = this._g(pos);
    let pan = 0; if (this.view && this.view.w) { const p = this.view.project(pos); if (p.in) pan = Math.max(-1, Math.min(1, (p.x / this.view.w) * 2 - 1)) * 0.75; }
    return { g, pan };
  }
  // the sensors: shells passing close, torpedoes locked on us
  _sensors(b, real) {
    const E = this.ear, rr = Math.max(220, E.h * 0.3), near = 1 - 0.85 * this.far; let tti = 1e9, lock = null, pass = null;
    for (const sh of b.shots) {
      if (sh.dead || sh.side === 'a') continue;
      if (sh.kind === 'shell') {
        if (sh._hs || this.far > 0.7) continue; const dx = sh.pos[0] - E.x, dy = sh.pos[1] - E.y, dz = sh.pos[2] - E.z;
        if (dx * dx + dy * dy + dz * dz < rr * rr) { sh._hs = 1; if (!pass || HEAVY[sh.w]) pass = sh; }
        continue;
      }
      const T = b.get(sh.target); if (!T || T.side !== 'a' || T.dead || sh.kind !== 'torpedo') continue;
      if (!sh._lk) { sh._lk = 1; lock = T; }
      const d = Math.hypot(T.pos[0] - sh.pos[0], T.pos[1] - sh.pos[1], T.pos[2] - sh.pos[2]), sp = Math.max(60, Math.hypot(sh.vel[0], sh.vel[1], sh.vel[2]));
      tti = Math.min(tti, d / sp);
    }
    if (pass) { const H = this._heard(pass.pos); this._play('pass', 0.5 + 0.5 * near, H.pan, { heavy: !!HEAVY[pass.w] }); }
    if (lock) { this._play('lock', 1, 0); if (b.t - this.torpCall > 12) { this.torpCall = b.t; this.onTorp && this.onTorp(lock); } }
    if (tti < 1e9) { this.chirpT -= real; if (this.chirpT <= 0) { this.chirpT = Math.max(0.2, Math.min(1.1, tti / 9)); this._play('chirp', tti < 6 ? 1 : 0.7, 0); } }
  }
  // the fleet arriving on its burn: the flagship's drive felt through the hull, a long low rumble that eases as it slows into place
  arrive(sec = 5) {
    if (!this._ready() || !this.bus) return; const c = this.ctx, t = c.currentTime + 0.05, o = this._out(this.bus.hull, 0.7, 0);
    this._nz(o, t, sec, 0.5, 260, 70, 'lowpass', 0.9, 0.4); this._t(o, t, 44, 30, sec, 0.45, 'sine', 0.5); this._t(o, t + sec - 1.2, 90, 40, 1.2, 0.25, 'triangle', 0.05);
  }
  // the jump drives spinning up: a whine that climbs for the count
  _spinUp() {
    const c = this.ctx; if (!c || this.spin || !this.bus) return; const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(900, t + 15);
    f.type = 'bandpass'; f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(1200, t + 15);     // (GC 0.99.13: its whine stops at 1.2 kHz, not 2.4) f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 3); g.gain.linearRampToValueAtTime(0.09, t + 14.5); g.gain.linearRampToValueAtTime(0, t + 15.4);
    o.connect(f); f.connect(g); g.connect(this.bus.hull); o.start(t); o.stop(t + 15.5); this.spin = { o }; o.onended = () => { this.spin = null; };
  }

  // ---------------------------------------------------------------- one-shots
  _gap(k, s) { const c = this.ctx, now = c.currentTime; if (now - (this.last[k] || -9) < s) return false; this.last[k] = now; return true; }
  _out(bus, v, pan) {
    const c = this.ctx, g = c.createGain(); g.gain.value = v;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
    setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 6000);
    return g;
  }
  _t(dest, t, f0, f1, dur, vol, type = 'sine', att = 0.006) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  _nz(dest, t, dur, vol, f0, f1 = f0, type = 'lowpass', q = 0.8, att = 0.004) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.A.noiseBuf; s.loop = true;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  _play(k, v, pan = 0, x = {}) {
    if (!this.bus || v < 0.03) return;
    const GAP = { heavy: 0.09, light: 0.16, impact: 0.11, missile: 0.25, torpOut: 0.4, clang: 0.2, fizz: 0.15, blow: 0.35, partOurs: 0.3, partTheirs: 0.3, reactor: 0.5, small: 0.2, hangar: 0.6, ability: 0.3, theirJump: 3, jumped: 0.3, pass: 0.3, lock: 1.2, chirp: 0.15 };
    if (!this._gap(k, GAP[k] || 0.1)) return;
    this.n[k] = (this.n[k] || 0) + 1;
    const c = this.ctx, t = c.currentTime + 0.01, B = this.bus, r = () => 0.92 + Math.random() * 0.16;
    const bk = BANK[k]; if (bk && sfx(c, bk.hull ? B.hull : B.fx, bk.id, { vol: Math.min(1, v) * bk.v, pan, rate: bk.rate || 1 })) { this.banked = (this.banked || 0) + 1; return; }     // (recorded, when the bank has it)
    switch (k) {
      case 'heavy': {     // our heavy guns: a deep thud through the hull, felt more than heard; a salvo heavier
        const o = this._out(B.hull, Math.min(1, v * (1 + 0.15 * Math.min(4, (x.n || 1) - 1))), pan), w = r();
        this._t(o, t, 92 * w, 34, 0.42, 0.55); this._t(o, t, 46 * w, 28, 0.6, 0.35); this._nz(o, t, 0.25, 0.4, 420, 90); this._nz(o, t + 0.02, 0.5, 0.12, 900, 200, 'bandpass', 1.5);
        break;
      }
      case 'light': { const o = this._out(B.hull, v * 0.7, pan), w = r(); this._t(o, t, 150 * w, 60, 0.14, 0.35); this._nz(o, t, 0.1, 0.25, 900, 200); break; }
      case 'missile': { const o = this._out(B.hull, v * 0.8, pan); this._nz(o, t, 0.08, 0.3, 500, 200); for (let i = 0; i < 4; i++) this._nz(o, t + i * 0.07, 0.7, 0.12, 300, 1100, 'bandpass', 1.2, 0.05); break; }
      case 'torpOut': { const o = this._out(B.hull, v, pan); this._t(o, t, 70, 30, 0.7, 0.5); this._nz(o, t, 0.15, 0.4, 600, 120); this._nz(o, t + 0.05, 1.6, 0.18, 200, 700, 'bandpass', 1, 0.2); break; }
      case 'clang': {     // a hit on our plating: a dull metal clang, a few out-of-tune partials that die fast
        const o = this._out(B.hull, Math.min(1, v), pan), w = r(), base = x.big ? 130 : 190;
        for (const [m, a, d] of [[1, 0.25, 0.5], [1.47, 0.16, 0.35], [2.09, 0.1, 0.25], [2.76, 0.07, 0.18]]) this._t(o, t, base * m * w, base * m * w * 0.97, d * (x.big ? 1.4 : 1), a, 'triangle', 0.002);
        this._nz(o, t, 0.12, 0.35, 2400, 500, 'bandpass', 0.9, 0.001); if (x.big) this._t(o, t, 80, 40, 0.4, 0.4);
        break;
      }
      case 'impact': { const o = this._out(B.hull, Math.min(0.8, v) * 0.6, pan); this._t(o, t, 120 * r(), 48, 0.22, 0.4); this._nz(o, t, 0.16, 0.3, 700, 140); break; }     // (theirs hit, felt far off)
      case 'sear': { const o = this._out(B.hull, Math.min(0.9, v) * 0.7, pan); this._nz(o, t, 0.5, 0.3, 3200, 900, 'bandpass', 1.4, 0.01); this._t(o, t, 180, 90, 0.4, 0.22, 'sawtooth', 0.02); break; }     // (GC 0.99.8) a beam burning into our plating
      case 'latch': { const o = this._out(B.hull, Math.min(0.8, v) * 0.7, pan); for (let i = 0; i < 3; i++) this._t(o, t + i * 0.09 + r() * 0.04, 260 + 140 * r(), 90, 0.08, 0.3, 'square', 0.002); this._nz(o, t + 0.25, 0.6, 0.2, 400, 1800, 'bandpass', 3, 0.05); break; }     // boarders clamping on, then cutting
      case 'lost': { const s = this._out(B.sensor, 0.6, 0); for (let i = 0; i < 3; i++) this._t(s, t + i * 0.18, 660 - i * 150, 640 - i * 150, 0.16, 0.12, 'triangle'); break; }     // a ship of ours taken
      case 'fizz': { const o = this._out(B.sensor, v * 0.5, pan); this._nz(o, t, 0.22, 0.18, 2600, 4200, 'bandpass', 2, 0.002); this._t(o, t, 980, 620, 0.16, 0.05); break; }
      case 'blow': { const o = this._out(B.hull, Math.min(0.8, v) * 0.8, pan); this._t(o, t, 58, 22, 1.4, 0.75); this._t(o, t, 110, 40, 0.5, 0.3); this._nz(o, t, 1.2, 0.45, 600, 50); break; }
      case 'partTheirs': {    // a part of theirs knocked out: a distinct clunk, and the sensors' confirmation
        const o = this._out(B.hull, v, pan); this._t(o, t, 140, 70, 0.18, 0.4, 'square'); this._nz(o, t, 0.14, 0.4, 700, 150);
        const s = this._out(B.sensor, 0.6, 0); this._t(s, t + 0.16, 660, 660, 0.09, 0.07, 'triangle'); this._t(s, t + 0.27, 990, 990, 0.14, 0.07, 'triangle');
        break;
      }
      case 'partOurs': {
        const o = this._out(B.hull, v, pan); this._t(o, t, 120, 55, 0.3, 0.45, 'square'); this._nz(o, t, 0.25, 0.4, 600, 100);
        const s = this._out(B.sensor, 0.6, 0); this._t(s, t + 0.2, 740, 740, 0.12, 0.07, 'square'); this._t(s, t + 0.36, 520, 520, 0.18, 0.07, 'square');
        break;
      }
      case 'reactor': {   // a reactor going: a long low boom with crackle; far off, the sensors' report and a muffled thump
        const g = Math.min(1, v * 1.4), o = this._out(B.hull, 0.14 + 0.6 * g, pan), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 250 + 1600 * g; lp.connect(o);
        this._t(lp, t, 52, 19, 2.8, 0.8); this._t(lp, t + 0.05, 95, 30, 1.6, 0.35, 'triangle'); this._nz(lp, t, 3.2, 0.55, 900, 40, 'lowpass', 0.7, 0.02);
        for (let i = 0; i < 26; i++) this._nz(lp, t + 0.15 + Math.random() * 2.2, 0.03 + Math.random() * 0.05, 0.25 * Math.random() * (0.3 + g), 1800 + Math.random() * 2400, 900, 'bandpass', 2, 0.002);
        const s = this._out(B.sensor, 0.55, 0); this._t(s, t + 0.1, x.ours ? 520 : 880, x.ours ? 330 : 1320, 0.5, 0.06, 'triangle');
        break;
      }
      case 'small': { const g = Math.min(1, v * 1.4), o = this._out(B.hull, 0.15 + 0.85 * g, pan); this._t(o, t, 80, 30, 0.9, 0.5); this._nz(o, t, 1.1, 0.4, 1200 * (0.3 + g), 60); break; }
      case 'hangar': { const o = this._out(B.hull, v, pan); this._t(o, t, 210, 180, 0.3, 0.2, 'square'); this._nz(o, t + 0.1, 0.9, 0.15, 250, 900, 'bandpass', 1, 0.2); break; }
      case 'ability': { const s = this._out(B.sensor, 0.5, 0); this._t(s, t, 520, 520, 0.08, 0.08, 'triangle'); this._t(s, t + 0.09, 780, 780, 0.12, 0.08, 'triangle'); break; }
      case 'theirJump': { const s = this._out(B.sensor, 0.5, 0); this._t(s, t, 400, 1600, 0.6, 0.05, 'sine', 0.05); break; }
      case 'jumped': { const o = this._out(B.hull, v, pan); this._t(o, t, 300, 40, 0.5, 0.4); this._nz(o, t, 0.5, 0.3, 3000, 200, 'bandpass', 0.8, 0.002); break; }
      case 'pass': {      // a shell passing close: the sensor's rising hiss, then gone
        const o = this._out(B.sensor, v * (x.heavy ? 0.45 : 0.3), pan), d = x.heavy ? 0.5 : 0.32;
        this._nz(o, t, d, 0.5, 700, 4200, 'bandpass', 3, d * 0.85);
        break;
      }
      case 'lock': { const s = this._out(B.sensor, 0.7, 0); for (let i = 0; i < 3; i++) this._t(s, t + i * 0.11, 1250, 1250, 0.07, 0.08, 'square', 0.002); break; }
      case 'chirp': { const s = this._out(B.sensor, 0.45 * v, 0); this._t(s, t, 1900, 2600, 0.06, 0.06, 'square', 0.002); break; }
    }
  }

  // ---------------------------------------------------------------- the captains: short callouts on the radio
  // Not words: the sound of a captain talking, a click either side, the line itself in the feed. Each captain keeps their
  // own pitch (by the ship); the flagship's for what the whole fleet sees. One at a time, and only while still fresh.
  say(text, who = null, pri = 1) {
    if (!this.on || !text) return;
    const now = performance.now();
    this.q = this.q.filter((x) => now - x.at < 3500 && x.text !== text);
    this.q.push({ text, who, pri, at: now }); this.q.sort((a, b) => b.pri - a.pri || a.at - b.at); if (this.q.length > 3) this.q.length = 3;
    this._pump();
  }
  _pump() {
    if (!this.q.length || !this._ready() || !this.bus) return;
    const now = performance.now(); if (now < this.busy) return;
    this.q = this.q.filter((x) => now - x.at < 3500); const x = this.q.shift(); if (!x) return;
    const c = this.ctx, id = x.who == null ? 0 : x.who, pitch = x.who == null ? 112 : 92 + ((id * 37) % 74), syll = 3 + Math.min(6, (x.text.length / 6) | 0);
    const t = c.currentTime + 0.02, end = radio(c, this.A.noiseBuf, this._out(this.bus.voice, 1, 0), t, { syll, pitch, vol: 0.2 });
    this.busy = now + (end - t) * 1000 + 300; this.said++;
  }

  info() { return { on: this.on, built: !!this.bus, loops: !!this.loops, played: { ...this.n }, said: this.said, far: +this.far.toFixed(2), heat: +this.heat.toFixed(2), music: this.score.info(), state: this.mus ? this.mus.state : null, recorded: { music: !!(this.mus && this.mus.rec), sfx: this.banked || 0 } }; }
}

// ---------------------------------------------------------------- the score: low and percussive, in layers
// A drone always; a low pulse as the fleets close; drums and ticking metal as they meet; a bass figure when it is thick.
// One measure of intensity (0..1) brings the layers in and takes them out; a swell when the lines first meet.
class Score {
  constructor(S) { this.S = S; this.I = 0; this.step = 0; this.next = 0; this.nodes = null; this.n = 0; }
  get ctx() { return this.S.ctx; }
  start() {
    const c = this.ctx, B = this.S.bus; if (!c || !B || this.nodes) return;
    const out = c.createGain(); out.gain.value = 0.26; out.connect(B.mus);      // (low: under the guns)
    const dg = c.createGain(); dg.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 2; lp.connect(dg); dg.connect(out);
    const os = [[36.71, 'sawtooth', 0.5], [36.9, 'sawtooth', 0.4], [55.0, 'sawtooth', 0.3], [73.4, 'triangle', 0.2]].map(([f, ty, v]) => { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(lp); o.start(); return o; });
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.06; lg.gain.value = 60; l.connect(lg); lg.connect(lp.frequency); l.start(); os.push(l);
    this.nodes = { out, dg, lp, os }; this.next = c.currentTime + 0.2; this.step = 0; this.I = 0.05;
  }
  duck(on) { const c = this.ctx, N = this.nodes; if (!c || !N || !!on === !!this.ducked) return; this.ducked = !!on; N.out.gain.setTargetAtTime(on ? 0 : 0.26, c.currentTime, 0.8); }     // (a recorded track playing: the synth score falls silent, and comes back when there is none)
  stop() { const c = this.ctx, N = this.nodes; this.nodes = null; this.ducked = false; if (!c || !N) return; const t = c.currentTime; N.out.gain.setTargetAtTime(0, t, 0.3); for (const o of N.os) try { o.stop(t + 1.5); } catch { /* stopped */ } }
  rise() {     // the lines meet: a swell, a long rising breath and a low chord opening
    const c = this.ctx, N = this.nodes; if (!c || !N) return; const t = c.currentTime + 0.05, S = this.S;
    S._nz(N.out, t, 3.6, 0.09, 300, 2400, 'bandpass', 1.2, 3.2);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 3.4); lp.connect(N.out);
    for (const f of [73.4, 110, 146.8, 174.6]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 3.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5); o.connect(g); g.connect(lp); o.start(t); o.stop(t + 5.6); }
    this.S._t(N.out, t + 3.4, 70, 30, 1.6, 0.4);
    this.risen = (this.risen || 0) + 1;
  }
  update(I, real, over) {
    const c = this.ctx, N = this.nodes; if (!c || !N) return;
    this.I += (I - this.I) * Math.min(1, real / (I > this.I ? 2.5 : 6));      // rises quicker than it falls away
    const t = c.currentTime, k = this.I;
    N.dg.gain.setTargetAtTime(over ? 0 : 0.05 + 0.06 * k, t, over ? 4 : 0.5); N.lp.frequency.setTargetAtTime(140 + 650 * k, t, 0.8);
    if (this.next < t - 0.5) this.next = t + 0.05;      // (after a stall, start again from now)
    while (this.next < t + 0.3) { this._beat(this.step, this.next, k); this.step = (this.step + 1) % 32; this.next += STEP; }
  }
  _beat(i, t, k) {
    const S = this.S, o = this.nodes.out, j = i % 16;
    const lay = (a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
    // the pulse: a low drum on the bar, more as it thickens
    const p = lay(0.15, 0.35); if (p > 0 && (j === 0 || (k > 0.55 && j === 10) || (k > 0.8 && (j === 6 || i === 28)))) { S._t(o, t, 96, 36, 0.55, 0.42 * p); S._nz(o, t, 0.05, 0.12 * p, 1200, 300); this.n++; }
    // drums: low toms, the figure across two bars
    const d = lay(0.4, 0.7); if (d > 0 && [4, 7, 12, 20, 23, 26, 30].includes(i)) { const f = [82, 66, 74, 82, 58, 66, 74][[4, 7, 12, 20, 23, 26, 30].indexOf(i)]; S._t(o, t, f * 1.4, f, 0.35, 0.3 * d * (j === 4 || j === 12 ? 1 : 0.75)); S._nz(o, t, 0.12, 0.08 * d, 500, 120); }
    // metal ticking: eighths, then sixteenths
    const m = lay(0.3, 0.6); if (m > 0 && (i % 2 === 0 || k > 0.72)) S._nz(o, t, 0.035, (i % 4 === 0 ? 0.05 : 0.022) * m, 7500, 7000, 'highpass', 0.7, 0.001);
    // the bass figure
    const b = lay(0.6, 0.85); if (b > 0) { const at = [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30], fs = [73.4, 73.4, 87.3, 73.4, 73.4, 65.4, 73.4, 73.4, 55, 65.4, 65.4, 73.4], x = at.indexOf(i);
      if (x >= 0) { const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(o); S._t(lp, t, fs[x], fs[x], 0.17, 0.11 * b, 'sawtooth', 0.004); setTimeout(() => { try { lp.disconnect(); } catch { /* gone */ } }, 1500); } }
  }
  info() { return { I: +this.I.toFixed(2), on: !!this.nodes, beats: this.n, risen: this.risen || 0 }; }
}

// the hull's ring: a short impulse of a big metal box, a few low modes and a dull decay of noise
function hullRing(c) {
  const sr = c.sampleRate, n = Math.floor(sr * 0.9), buf = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    const modes = [[61, 0.5], [97, 0.35], [143, 0.25], [211, 0.18], [287, 0.1]].map(([f, a]) => [f * (1 + (ch ? 0.013 : -0.009)), a]);
    for (let i = 0; i < n; i++) {
      const t = i / sr, e = Math.exp(-t * 6.5); lp += 0.08 * ((Math.random() * 2 - 1) - lp);
      let s = lp * 0.9 * Math.exp(-t * 9);
      for (const [f, a] of modes) s += Math.sin(2 * Math.PI * f * t) * a * e * 0.35;
      d[i] = s * 0.5;
    }
  }
  return buf;
}
