// The space battle's small helpers: the seeded random numbers, 3D vectors as [x, y, z] arrays, and a spatial grid.
// No DOM, no three.js. Everything random in the battle comes from rand(b), whose state is the battle's own `rs` (saved).

// mulberry32, stepped on b.rs (a 32-bit integer kept in the battle's state so a save continues the same sequence)
export function rand(b) {
  let t = (b.rs = (b.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function gauss(b) { const u = Math.max(1e-12, rand(b)), v = rand(b); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307179586 * v); }

export const DEG = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const madd = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const dist2 = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; };
export const dist = (a, b) => Math.sqrt(dist2(a, b));
export const copy = (a) => [a[0], a[1], a[2]];
export function norm(a, fallback) {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : (fallback ? copy(fallback) : [0, 0, 1]);
}
// any unit vector at right angles to the unit vector v
export function perp(v) { const q = Math.abs(v[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], c = dot(q, v); return norm([q[0] - v[0] * c, q[1] - v[1] * c, q[2] - v[2] * c]); }

// the unit vector v turned toward the unit vector t by at most `a` radians (in the plane of the two)
export function turnToward(v, t, a) {
  const c = dot(v, t);
  if (c >= Math.cos(a)) return norm(t);
  let px = t[0] - v[0] * c, py = t[1] - v[1] * c, pz = t[2] - v[2] * c, pl = Math.sqrt(px * px + py * py + pz * pz);
  if (pl < 1e-6) { const p = perp(v); px = p[0]; py = p[1]; pz = p[2]; pl = 1; }
  px /= pl; py /= pl; pz /= pl;
  const ca = Math.cos(a), sa = Math.sin(a);
  return norm([v[0] * ca + px * sa, v[1] * ca + py * sa, v[2] * ca + pz * sa]);
}

// a ship's right-hand axis: right = cross(fwd, up)
export const rightOf = (s) => cross(s.fwd, s.up);

// the time for a shot at speed `sp` (relative to the shooter) to meet a target at relative position p moving at relative
// velocity v; null if it never can
export function intercept(p, v, sp) {
  const a = dot(v, v) - sp * sp, b = 2 * dot(p, v), c = dot(p, p);
  if (Math.abs(a) < 1e-6) return b < 0 ? -c / b : null;
  const d = b * b - 4 * a * c; if (d < 0) return null;
  const r = Math.sqrt(d), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
  const t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
  return t > 0 ? t : null;
}

// A uniform grid of cubes `cell` metres on a side, rebuilt every step. add() puts an object in every cell its sphere
// touches; at() returns what is in a point's cell; near() what is in the cells round a sphere, each once. The visited
// stamp is kept on the objects as `_g` (a leading underscore: never saved), from one counter shared by every grid.
let STAMP = 0;
const EMPTY = [];
export class Grid {
  constructor(cell) { this.inv = 1 / cell; this.m = new Map(); this.used = []; }
  clear() { const u = this.used; for (let i = 0; i < u.length; i++) u[i].length = 0; u.length = 0; }
  static key(x, y, z) {
    x = x < -1000 ? -1000 : x > 1000 ? 1000 : x; y = y < -1000 ? -1000 : y > 1000 ? 1000 : y; z = z < -1000 ? -1000 : z > 1000 ? 1000 : z;
    return ((x + 1024) * 2048 + (y + 1024)) * 2048 + (z + 1024);
  }
  add(o, p, r) {
    const i = this.inv, x0 = Math.floor((p[0] - r) * i), x1 = Math.floor((p[0] + r) * i), y0 = Math.floor((p[1] - r) * i), y1 = Math.floor((p[1] + r) * i),
      z0 = Math.floor((p[2] - r) * i), z1 = Math.floor((p[2] + r) * i);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = Grid.key(x, y, z); let a = this.m.get(k);
      if (!a) { a = []; this.m.set(k, a); }
      if (!a.length) this.used.push(a);
      a.push(o);
    }
  }
  at(p) { const i = this.inv; return this.m.get(Grid.key(Math.floor(p[0] * i), Math.floor(p[1] * i), Math.floor(p[2] * i))) || EMPTY; }
  near(p, r, out) {
    out.length = 0; const st = ++STAMP, i = this.inv;
    const x0 = Math.floor((p[0] - r) * i), x1 = Math.floor((p[0] + r) * i), y0 = Math.floor((p[1] - r) * i), y1 = Math.floor((p[1] + r) * i),
      z0 = Math.floor((p[2] - r) * i), z1 = Math.floor((p[2] + r) * i);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const a = this.m.get(Grid.key(x, y, z)); if (!a) continue;
      for (let j = 0; j < a.length; j++) { const o = a[j]; if (o._g !== st) { o._g = st; out.push(o); } }
    }
    return out;
  }
}
