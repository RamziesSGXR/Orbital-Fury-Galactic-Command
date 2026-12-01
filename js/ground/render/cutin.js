// (the ground fight's guide, item 5: "Brief cut-ins of a few seconds in a frame over a corner of the view, never taking control
// away: a Vanguard downed (their helmet camera), the demolition charge, the extraction") THE CUT-INS.
// The first: a Vanguard goes down, and for a few seconds a frame at the top left shows what their helmet camera sees from where
// they lie: low on the ground, tipped on its side, turned towards the nearest of the enemy. It is a second, small picture of the
// same 3D scene (Ground3D.inset), copied into the frame's own canvas; nothing in the game stops or waits for it, and the frame
// takes no clicks. If they die while it plays, the feed goes to static. Without the 3D view the frame shows their face and the
// feed's static instead.
import { t as tr } from '../i18n.js';
import { vanguardFace } from './faces.js';

export const CUT = { sec: 4.5, gap: 1.2, lostSec: 1.8, fov: 64, eye: 0.42, ahead: 0.55, roll: -0.34, seek: 180, fogNear: 28, fogFar: 360, maxW: 420 };
const TAU = Math.PI * 2;
const clock = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class CutIns {
  constructor() { this.cur = null; this.el = null; this.m = null; }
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
  // a Vanguard down: their feed; another going down soon after does not flick it over (gap), later it does
  onEvent(ev, m) {
    if (ev.type !== 'vg_down') return;
    if (this.m !== m) { this.m = m; this.cur = null; }
    const c = this.cur; if (c && m.t - c.at < CUT.gap) return;
    this.cur = { kind: 'helmet', id: ev.id, at: m.t, until: m.t + CUT.sec, lostAt: 0, yaw: null, tgt: null, last: m.t };
  }
  stop() { this.cur = null; if (this.el) this.el.classList.add('hidden'); }
  // each frame, after the 3D picture has been copied to the screen (renderer.js)
  frame(g3, m, livery) {
    const c = this.cur;
    if (!c || this.m !== m || m.t > c.until || m.t < c.at) { if (c) this.stop(); return; }
    const el = this._make(), a = m.allies.find((q) => q.id === c.id) || null, t = m.t, dt = Math.max(0, Math.min(0.1, t - c.last)); c.last = t;
    if ((!a || a.dead) && !c.lostAt) { c.lostAt = t; c.until = Math.min(c.until, t + CUT.lostSec); }
    if (a && !a.dead && !a.down && !c.lostAt) c.until = Math.min(c.until, t + 0.5);     // up again: the feed closes
    el.classList.remove('hidden'); el.classList.toggle('lost', !!c.lostAt);
    if (a) c.who = m.tag(a);     // (kept: once they are gone the feed still says whose it was)
    this.tag.textContent = tr('ci.helmet', { who: c.who || '?' });
    this.sub.textContent = a && a.down && !c.lostAt ? tr('ci.down', { s: clock(a.down.until - t) }) : '';
    this.lost.textContent = c.lostAt ? tr('ci.lost') : '';
    // the frame's picture, at the screen's own sharpness
    const dpr = window.devicePixelRatio || 1, W = Math.round(Math.min(CUT.maxW, el.clientWidth * dpr)), H = Math.round(W * 9 / 16);
    if (W < 40) return;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    const live = g3 && a && !c.lostAt;
    el.classList.toggle('flat', !g3);
    if (!g3) { const url = vanguardFace(livery, 160, a && a.trooper ? 'troop' : 'vg'); if (url && this.face.getAttribute('src') !== url) this.face.src = url; return; }
    if (!live) return;     // (lost: the last picture stays under the static)
    if ((c.n = (c.n || 0) + 1) % 2 === 0) return;     // a feed: drawn every other frame (half the cost of a second picture)
    // where the helmet looks: towards the nearest of the enemy close by (followed as they move), else the way they faced
    if (!c.tgt || c.tgt.dead) {
      let best = null, bd = CUT.seek * CUT.seek;
      for (const e of m.enemies) { if (e.dead) continue; const d = (e.x - a.x) ** 2 + (e.y - a.y) ** 2; if (d < bd) { bd = d; best = e; } }
      c.tgt = best;
    }
    const want = c.tgt ? Math.atan2(c.tgt.y - a.y, c.tgt.x - a.x) : (a.face ?? 0);
    c.yaw = c.yaw == null ? want : c.yaw + turn(c.yaw, want) * Math.min(1, dt * 2.2);
    const s = t - c.at, sway = Math.sin(s * 1.7) * 0.025 + Math.sin(s * 4.3) * 0.008, ux = Math.cos(c.yaw + sway), uz = Math.sin(c.yaw + sway);
    const x = a.x + ux * CUT.ahead, z = a.y + uz * CUT.ahead, y = g3.y(x, z) + CUT.eye, far = 12;
    const look = c.tgt ? Math.max(-0.12, Math.min(0.25, Math.atan2(g3.y(c.tgt.x, c.tgt.y) + 1.2 - y, Math.hypot(c.tgt.x - a.x, c.tgt.y - a.y) || 1))) : 0.05;
    const r = g3.inset({ x, y, z, tx: x + ux * far, ty: y + Math.tan(look + Math.sin(s * 1.3) * 0.02) * far, tz: z + uz * far, roll: CUT.roll + Math.sin(s * 0.9) * 0.03, fov: CUT.fov, w: W, h: H, fogNear: CUT.fogNear, fogFar: CUT.fogFar });
    if (r) this.cx.drawImage(g3.cv, 0, g3.H - r.h, r.w, r.h, 0, 0, W, H);
  }
}
