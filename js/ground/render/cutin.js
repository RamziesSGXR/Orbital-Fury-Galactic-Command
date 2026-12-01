// (the ground fight's guide, item 5: "Brief cut-ins of a few seconds in a frame over a corner of the view, never taking control
// away: a Vanguard downed (their helmet camera), the demolition charge, the extraction") THE CUT-INS.
// Each is a second, small picture of the same 3D scene (Ground3D.inset), copied into the frame's own canvas at the top left;
// nothing in the game stops or waits for it, and the frame takes no clicks.
//   helmet  a Vanguard goes down: for a few seconds their helmet camera from where they lie, low on the ground, tipped on its
//           side, turned towards the nearest of the enemy. If they die while it plays the feed goes to static.
//   charge  the demolition charge's last seconds and its blast, through the helmet camera of the Vanguard nearest it, looking
//           back at it as they get clear: the fuse counting down, then the flash and the camera shaken.
//   door    the extraction: the dropship's door camera as it lifts off, the landing zone falling away under it.
// A bigger moment takes the frame from a smaller one (the door over the charge over a downed Vanguard), never the other way.
// Without the 3D view the frame shows the Vanguard's face (or only the feed's static) instead.
import { t as tr } from '../i18n.js';
import { vanguardFace } from './faces.js';

// (GC 0.99.13) the helmet's eye a body's length ahead of where they lie (it sat at their own shoulder, a dark shape filling one side)
// and kept above the highest of the land round it (on a slope or a crater's lip it went under the drawn ground)
export const CUT = { sec: 4.5, gap: 1.2, lostSec: 1.8, fov: 64, eye: 0.5, ahead: 1.3, roll: -0.3, seek: 180, fogNear: 28, fogFar: 360, maxW: 420, quick: 600,
  charge: { lead: 4, after: 1.8, eye: 1.62, fov: 48, shake: 0.06, far: 40 },     // lead: seconds before the blast it opens; after: it stays after
  door: { sec: 5, h0: 5, h1: 80, off: 6, fov: 72, turn: 0.5, fogNear: 70, fogFar: 900 } };     // h0 to h1 metres up over sec; off: the door from the ship's middle
const PRI = { helmet: 1, charge: 2, door: 3 };
const TAU = Math.PI * 2;
const clock = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const ease = (k) => k * k * (3 - 2 * k);

export class CutIns {
  constructor() { this.cur = null; this.wait = null; this.el = null; this.m = null; }
  _make() {
    if (this.el) return this.el;
    const el = document.createElement('div'); el.id = 'cutin'; el.className = 'cutin hidden'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<canvas class="ci-cv"></canvas><img class="ci-face" alt=""><i class="ci-scan"></i><i class="ci-snow"></i>'
      + '<b class="ci-tag"></b><span class="ci-rec">REC</span><span class="ci-sub"></span><span class="ci-lost"></span>';
    (document.getElementById('hud') || document.body).appendChild(el);
    this.el = el; this.cv = el.querySelector('.ci-cv'); this.cx = this.cv.getContext('2d', { alpha: false });
    this.face = el.querySelector('.ci-face'); this.tag = el.querySelector('.ci-tag'); this.sub = el.querySelector('.ci-sub'); this.lost = el.querySelector('.ci-lost');
    return el;
  }
  _begin(m, o, sec) {
    const c = this.cur; if (c && PRI[c.kind] > PRI[o.kind]) return null;     // (a bigger moment playing keeps the frame)
    this.cur = { ...o, at: m.t, until: m.t + sec, lostAt: 0, yaw: null, tgt: null, last: m.t, fc: 0 };
    return this.cur;
  }
  onEvent(ev, m) {
    if (this.m !== m) { this.m = m; this.cur = null; this.wait = null; }
    const t = m.t;
    switch (ev.type) {
      case 'vg_down': {     // another going down soon after does not flick it over (gap), later it does
        const c = this.cur; if (c && c.kind === 'helmet' && t - c.at < CUT.gap) return;
        this._begin(m, { kind: 'helmet', id: ev.id }, CUT.sec); return;
      }
      case 'democharge_armed': {     // opens lead seconds before it goes off (frame(), below)
        const sec = ev.sec ?? 10; this.wait = { x: ev.x, y: ev.y, boomAt: t + sec, openAt: t + Math.max(0, sec - CUT.charge.lead) }; return;
      }
      case 'democharge_off': this.wait = null; if (this.cur && this.cur.kind === 'charge') this.stop(); return;
      case 'democharge_boom': {
        this.wait = null;
        let c = this.cur;
        if (!c || c.kind !== 'charge') c = this._begin(m, { kind: 'charge', x: ev.x, y: ev.y, boomAt: t }, 0);
        if (c) { c.boomed = t; c.until = t + CUT.charge.after; }
        return;
      }
      case 'extract_away': this._begin(m, { kind: 'door', x: ev.x, y: ev.y, aboard: ev.n || 0, a0: Math.random() * TAU }, CUT.door.sec); return;
      default: return;
    }
  }
  stop() { if (this.cur) this.closedAt = performance.now(); this.cur = null; if (this.el) this.el.classList.add('hidden'); }
  // each frame, after the 3D picture has been copied to the screen (renderer.js)
  frame(g3, m, livery, calm = false) {     // calm: the player's reduce-flash setting (no white flash at the blast)
    const w = this.wait;
    if (w && this.m === m && m.t >= w.openAt) { this.wait = null; this._begin(m, { kind: 'charge', x: w.x, y: w.y, boomAt: w.boomAt }, w.boomAt - m.t + CUT.charge.after); }
    const c = this.cur;
    if (!c || this.m !== m || m.t > c.until || m.t < c.at) { if (c) this.stop(); return; }
    const el = this._make(), t = m.t, dt = Math.max(0, Math.min(0.1, t - c.last)); c.last = t;
    // who the feed is (helmet, charge): for the charge, the Vanguard nearest it, a new one if they fall
    let a = null;
    if (c.kind === 'helmet') a = m.allies.find((q) => q.id === c.id) || null;
    else if (c.kind === 'charge') {
      a = c.id != null ? m.vgAlive.find((q) => q.id === c.id && !q.dead && !q.down) : null;
      if (!a) { let bd = Infinity; for (const q of m.vgAlive) { if (q.dead || q.down || q.mounted) continue; const d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2; if (d < bd) { bd = d; a = q; } } c.id = a ? a.id : null; }
    }
    if (c.kind === 'helmet') {
      if ((!a || a.dead) && !c.lostAt) { c.lostAt = t; c.until = Math.min(c.until, t + CUT.lostSec); }
      if (a && !a.dead && !a.down && !c.lostAt) c.until = Math.min(c.until, t + 0.5);     // up again: the feed closes
    }
    if (el.classList.contains('hidden')) el.classList.toggle('noanim', performance.now() - (this.closedAt || -1e9) < CUT.quick);     // (GC 0.99.13: one feed straight after another: no opening flick)
    el.classList.remove('hidden'); el.classList.toggle('lost', !!c.lostAt); el.classList.toggle('boom', !calm && c.boomed != null && t - c.boomed < 0.7);
    if (a) c.who = m.tag(a);     // (kept: once they are gone the feed still says whose it was)
    this.tag.textContent = c.kind === 'door' ? tr('ci.door') : c.kind === 'charge' && !a ? tr('ci.charge') : tr('ci.helmet', { who: c.who || '?' });
    this.sub.textContent = c.kind === 'helmet' ? (a && a.down && !c.lostAt ? tr('ci.down', { s: clock(a.down.until - t) }) : '')
      : c.kind === 'charge' ? (c.boomed == null ? tr('ci.fuse', { s: clock(c.boomAt - t) }) : '') : tr('ci.aboard', { n: c.aboard });
    this.lost.textContent = c.lostAt ? tr('ci.lost') : '';
    // the frame's picture, at the screen's own sharpness
    const dpr = window.devicePixelRatio || 1, W = Math.round(Math.min(CUT.maxW, el.clientWidth * dpr)), H = Math.round(W * 9 / 16);
    if (W < 40) return;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    el.classList.toggle('flat', !g3); el.classList.toggle('noface', !g3 && !a);
    if (!g3) { if (a) { const url = vanguardFace(livery, 160, a.trooper ? 'troop' : 'vg'); if (url && this.face.getAttribute('src') !== url) this.face.src = url; } return; }
    if (c.lostAt || (c.kind === 'helmet' && !a)) return;     // (lost: the last picture stays under the static)
    if ((c.fc = c.fc + 1) % 2 === 0) return;     // a feed: drawn every other frame (half the cost of a second picture)
    const s = t - c.at, cam = c.kind === 'helmet' ? this._helmet(g3, m, c, a, s, dt) : c.kind === 'charge' ? this._charge(g3, c, a, s, t) : this._door(g3, c, s);
    const r = g3.inset({ ...cam, w: W, h: H });
    if (r) this.cx.drawImage(g3.cv, 0, g3.H - r.h, r.w, r.h, 0, 0, W, H);
  }
  // down: low on the ground, tipped on its side, towards the nearest of the enemy close by (followed as they move), else the way they faced
  _helmet(g3, m, c, a, s, dt) {
    if (!c.tgt || c.tgt.dead) {
      let best = null, bd = CUT.seek * CUT.seek;
      for (const e of m.enemies) { if (e.dead) continue; const d = (e.x - a.x) ** 2 + (e.y - a.y) ** 2; if (d < bd) { bd = d; best = e; } }
      c.tgt = best;
    }
    const want = c.tgt ? Math.atan2(c.tgt.y - a.y, c.tgt.x - a.x) : (a.face ?? 0);
    c.yaw = c.yaw == null ? want : c.yaw + turn(c.yaw, want) * Math.min(1, dt * 2.2);
    const sway = Math.sin(s * 1.7) * 0.025 + Math.sin(s * 4.3) * 0.008, ux = Math.cos(c.yaw + sway), uz = Math.sin(c.yaw + sway);
    const x = a.x + ux * CUT.ahead, z = a.y + uz * CUT.ahead, far = 12;
    const y = Math.max(g3.y(x, z), g3.y(x + ux, z + uz), g3.y(x + ux * 2.5, z + uz * 2.5), g3.y(x - uz * 0.6, z + ux * 0.6), g3.y(x + uz * 0.6, z - ux * 0.6)) + CUT.eye;
    const look = c.tgt ? Math.max(-0.12, Math.min(0.25, Math.atan2(g3.y(c.tgt.x, c.tgt.y) + 1.2 - y, Math.hypot(c.tgt.x - a.x, c.tgt.y - a.y) || 1))) : 0.05;
    return { x, y, z, tx: x + ux * far, ty: y + Math.tan(look + Math.sin(s * 1.3) * 0.02) * far, tz: z + uz * far, roll: CUT.roll + Math.sin(s * 0.9) * 0.03, fov: CUT.fov, fogNear: CUT.fogNear, fogFar: CUT.fogFar };
  }
  // the charge: from a Vanguard's head (or, with nobody left, a camera on the ground beside it), looking back at it; shaken by the blast
  _charge(g3, c, a, s, t) {
    const K = CUT.charge, gx = c.x, gz = c.y, gy = g3.y(gx, gz) + 0.8;
    let x, z;
    if (a) { const d = Math.hypot(gx - a.x, gz - a.y) || 1; x = a.x + (gx - a.x) / d * 0.35; z = a.y + (gz - a.y) / d * 0.35; }     // (a hand's breadth before the face, clear of their own helmet and rifle)
    else { c.fx ??= gx + 36; x = c.fx; z = gz + 14; }
    const y = g3.y(x, z) + K.eye + Math.abs(Math.sin(s * 7.5)) * 0.05;     // (a step's bob)
    const k = c.boomed == null ? 0 : Math.max(0, 1 - (t - c.boomed) / K.after), j = K.shake * k * 9;
    const jx = (Math.sin(t * 53) + Math.sin(t * 31)) * j, jy = (Math.sin(t * 47) + Math.cos(t * 29)) * j;
    return { x, y, z, tx: gx + jx, ty: gy + jy + (c.boomed == null ? 0 : 2.5 * (1 - k)), tz: gz - jx, roll: Math.sin(s * 1.1) * 0.02 + jx * 0.02, fov: K.fov, fogNear: K.far, fogFar: K.far * 10 };
  }
  // the extraction: out of the dropship's side door as it lifts, looking down at the landing zone falling away, the ship turning
  _door(g3, c, s) {
    const K = CUT.door, k = ease(Math.min(1, s / K.sec)), h = K.h0 + (K.h1 - K.h0) * k, an = c.a0 + K.turn * k;
    const ux = Math.cos(an), uz = Math.sin(an), gy = g3.y(c.x, c.y);
    const x = c.x + ux * K.off, z = c.y + uz * K.off, y = gy + h;
    return { x, y, z, tx: c.x + ux * (K.off * 1.6 + h * 0.35), ty: gy, tz: c.y + uz * (K.off * 1.6 + h * 0.35), roll: 0.06 + Math.sin(s * 1.4) * 0.02, fov: K.fov, fogNear: K.fogNear, fogFar: K.fogFar };
  }
}
