// The space battle's guns, shots and damage: ships' guns firing within range and arc, shells in straight lines, guided
// missiles and torpedoes, point defence, and what a hit does (shields, armour by facing, parts, the hull).
import { WEAPONS, SHIPS, FACING, BATTLE, SMOKE } from './config.js';
import { rand, gauss, sub, madd, dot, len, norm, perp, cross, turnToward, intercept, dist2, copy } from './util.js';
import { K, info, rightOf, partWorld, gunWorld, gunLive, shieldDef, shieldUp, COSARC, isBomber, powerOf, crewK, shielded } from './ships.js';
import { breakUp, coverAt, coverOn, clearShot } from './wrecks.js';
const sees = (b, W, gp, T) => (W.kind !== 'shell' && W.kind !== 'beam') || clearShot(b, gp, T);     // (GC 0.99.9) a gun's fire control does not fire through a wreck

// ---------------------------------------------------------------- can a gun bear on a target
// in range of the gun's place, inside its arc off the bow, and (for a mount on a deck or a flank) not through the hull
export function canBear(s, g, W, T, gp) {
  const tx = T.pos[0] - gp[0], ty = T.pos[1] - gp[1], tz = T.pos[2] - gp[2], d = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
  const reach = W.range + (T.parts ? info(T.key).R * 0.5 : 0);
  if (d > reach) return false;
  if (T.parts && T.smoke && d > SMOKE.see) return false;     // (GC 0.99.8) guns fire into spore smoke only close up (docs/SPACE.md)
  const dx = tx / d, dy = ty / d, dz = tz / d;
  if (COSARC[g.w] > -1 && dx * s.fwd[0] + dy * s.fwd[1] + dz * s.fwd[2] < COSARC[g.w]) return false;
  if (g.part >= 0 && W.kind !== 'missile') {
    const P = s.parts[g.part];
    if (Math.abs(P.u) >= 0.8) { const k = Math.sign(P.u); if ((dx * s.up[0] + dy * s.up[1] + dz * s.up[2]) * k < -0.3) return false; }
    else if (Math.abs(P.r) >= 0.8) { const r = s._r || rightOf(s), k = Math.sign(P.r); if ((dx * r[0] + dy * r[1] + dz * r[2]) * k < -0.3) return false; }
  }
  return true;
}

// ---------------------------------------------------------------- the guns of every ship, each step
const TH = [];
export function gunsStep(b, dt) {
  for (const s of b.ships) if (!s.dead && !s.gone) shipGuns(b, s, dt);
}
function shipGuns(b, s, dt0) {
  const ab = s.ability, boost = ab.key === 'pdBoost' && ab.on > 0 ? 2 : 1, dt = dt0 * powerOf(s, 'guns') * crewK(s);     // (a station's power to its guns; a crew fighting boarders)
  let threats = null;
  for (let gi = 0; gi < s.guns.length; gi++) {
    const g = s.guns[gi], W = WEAPONS[g.w];
    if (!gunLive(s, g)) { g.aim = null; g.target = null; continue; }
    if (W.kind === 'pd') {
      g.cd -= dt; if (g.cd > 0) continue;
      if (!threats) threats = b.threatG.near(s.pos, W.range + info(s.key).R, TH);
      const mp = partWorld(s, g.part);
      let T = pdPick(b, s, g, W, mp, threats);
      if (!T) { g.cd = 0; g.target = null; g.aim = null; continue; }
      while (g.cd <= 0 && T) {
        g.cd += 1 / (W.rof * boost);
        pdRound(b, s, g, W, mp, T);
        if (T.dead) T = pdPick(b, s, g, W, mp, threats);
      }
      continue;
    }
    // a gun: keep turning on its target while it reloads; when ready, fire on the ship's target if it bears, else the
    // nearest that does
    let T = g.target != null ? b.get(g.target) : null;
    if (T && (T.dead || T.gone)) { T = null; g.target = null; }
    if (g.cd > 0) { g.cd -= dt; if (T) g.aim = norm(sub(T.pos, gunWorld(s, g)), g.aim); continue; }
    const gp = gunWorld(s, g);
    T = null;
    const pref = s.tgt != null ? b.get(s.tgt) : null;
    if (pref && !pref.dead && !pref.gone && pref.side !== s.side && canBear(s, g, W, pref, gp) && sees(b, W, gp, pref)) T = pref;
    else for (const id of s.cand) { const c = b.get(id); if (c && !c.dead && !c.gone && canBear(s, g, W, c, gp) && sees(b, W, gp, c) && !shielded(b, c)) { T = c; break; } }     // (GC 0.99.9: not a pylon its shield covers, unless ordered)
    if (!T) { g.target = null; g.aim = null; g.cd = 0; continue; }
    g.target = T.id;
    fireGun(b, s, gi, T, gp, 1);
    g.cd = W.reload * (SHIPS[s.key].reloadK || 1) * (0.94 + 0.12 * rand(b));     // (GC 0.99.13: a bastion's guns twice as often)
  }
}

// fire one gun at T now (its salvo): shells with lead and spread, missiles and torpedoes from their cells and tubes
export function fireGun(b, s, gi, T, gp, dmul, fan) {
  const g = s.guns[gi], W = WEAPONS[g.w];
  gp = gp || gunWorld(s, g);
  const part = s.order && s.order.k === 'attack' && s.order.target === T.id && s.order.part != null ? s.order.part : -1;
  if (W.kind === 'beam') {     // (GC 0.99.8) the Talon's: it strikes as it fires; held on the target (W.hit of the time) or wide
    const dir = norm(sub(T.pos, gp), s.fwd); let hit = rand(b) < (W.hit ?? 0.9);
    let to;
    if (hit) { const t = segHit(gp, T.pos, T) ?? 1; to = [gp[0] + (T.pos[0] - gp[0]) * t, gp[1] + (T.pos[1] - gp[1]) * t, gp[2] + (T.pos[2] - gp[2]) * t]; }
    else { const R = info(T.key).R; to = [T.pos[0] + gauss(b) * R * 0.8, T.pos[1] + gauss(b) * R * 0.8, T.pos[2] + gauss(b) * R * 0.8]; }
    const cv = coverOn(b, gp, to);     // (GC 0.99.9) a wreck in the way: the beam ends on it
    if (cv) { to = [gp[0] + (to[0] - gp[0]) * cv.t, gp[1] + (to[1] - gp[1]) * cv.t, gp[2] + (to[2] - gp[2]) * cv.t]; hit = false; b.events.push({ t: 'wreckHit', at: copy(to), w: g.w, kind: 'beam', ship: cv.o.s.id }); }
    g.aim = dir; b.stats.fired[g.w] = (b.stats.fired[g.w] || 0) + 1;
    b.events.push({ t: 'fire', ship: s.id, gun: gi, w: g.w, from: copy(gp), dir: copy(dir) });
    b.events.push({ t: 'beam', ship: s.id, gun: gi, w: g.w, from: copy(gp), to: copy(to), hit });
    if (hit) damage(b, T, g.w, dir, to, { part, dmul: dmul || 1, by: s.id });
    return;
  }
  if (W.kind === 'shell') {
    const rp = sub(T.pos, gp), rv = sub(T.vel, s.vel);
    const tt = intercept(rp, rv, W.speed) ?? len(rp) / W.speed;
    let dir = norm(madd(rp, rv, tt), s.fwd);
    const p1 = perp(dir), p2 = cross(dir, p1), e1 = gauss(b) * W.spread, e2 = gauss(b) * W.spread;
    dir = norm([dir[0] + p1[0] * e1 + p2[0] * e2, dir[1] + p1[1] * e1 + p2[1] * e2, dir[2] + p1[2] * e1 + p2[2] * e2]);
    g.aim = dir;
    const sh = { id: b.nid++, kind: 'shell', w: g.w, side: s.side, pos: copy(gp), vel: madd(s.vel, dir, W.speed), target: T.id, dead: false,
      life: W.range * K.shellLife / W.speed, from: s.id, part, dmul };
    b.shots.push(sh); b.stats.fired[g.w] = (b.stats.fired[g.w] || 0) + 1;
    b.events.push({ t: 'fire', ship: s.id, gun: gi, w: g.w, from: copy(gp), dir: copy(dir) });
    return;
  }
  // guided: missiles climb out of their cells; torpedoes leave the tube along the bow
  const n = fan ? fan.length : (W.salvo || 1), to = norm(sub(T.pos, gp), s.fwd);
  g.aim = to;
  for (let k = 0; k < n; k++) {
    let dir;
    if (W.kind === 'missile') dir = norm([s.up[0] * 0.8 + to[0] * 0.6 + gauss(b) * 0.15, s.up[1] * 0.8 + to[1] * 0.6 + gauss(b) * 0.15, s.up[2] * 0.8 + to[2] * 0.6 + gauss(b) * 0.15]);
    else { const r = rightOf(s), a = fan ? fan[k] : 0; dir = norm([s.fwd[0] + r[0] * a, s.fwd[1] + r[1] * a, s.fwd[2] + r[2] * a]); }
    const p = madd(gp, dir, 6 + k * 3);
    const sh = { id: b.nid++, kind: W.kind, w: g.w, side: s.side, pos: p, vel: madd(s.vel, dir, W.speed * 0.45), target: T.id, dead: false,
      life: W.range * K.guidedLife / W.speed, hp: W.hp || 1, from: s.id, part, dmul, rt: 0 };
    b.shots.push(sh); b.stats.fired[g.w] = (b.stats.fired[g.w] || 0) + 1;
    b.events.push({ t: 'fire', ship: s.id, gun: gi, w: g.w, from: copy(p), dir: copy(dir) });
  }
}

// ---------------------------------------------------------------- point defence
// the threat to fire on: torpedoes first, then missiles, bombers, other craft; the nearest of the most urgent kind
const PRIO = { torpedo: 4, missile: 3 };
function prio(o) { return o.kind ? PRIO[o.kind] || 0 : isBomber(o.key) ? 2 : 1; }
function pdPick(b, s, g, W, mp, threats) {
  let best = null, bp = 0, bd = W.range * W.range;
  for (let i = 0; i < threats.length; i++) {
    const o = threats[i]; if (o.dead || o.side === s.side || o.state === 'docked') continue;
    const p = prio(o); if (p < bp) continue;
    const d = dist2(o.pos, mp); if (d > W.range * W.range || (p === bp && d >= bd)) continue;
    if (!canBear(s, g, W, o, mp)) continue;
    best = o; bp = p; bd = d;
  }
  return best;
}
function pdRound(b, s, g, W, mp, T) {
  let hit = false;
  if (T.kind) { if (rand(b) < W.kill) { hit = true; T.hp -= 1; if (T.hp <= 0) shotDown(b, T, s.id); } }
  else if (rand(b) < W.kill * K.pdCraft) { hit = true; craftHit(b, T, W.dmg); }
  g.target = T.id; g.aim = norm(sub(T.pos, mp), g.aim);
  const to = hit ? copy(T.pos) : [T.pos[0] + gauss(b) * 8, T.pos[1] + gauss(b) * 8, T.pos[2] + gauss(b) * 8];
  b.events.push({ t: 'pd', ship: s.id, from: mp, to });
  b.stats.pd++;
}
export function shotDown(b, sh, by) {
  if (sh.dead) return; sh.dead = true; b.stats.down[sh.kind] = (b.stats.down[sh.kind] || 0) + 1;
  b.events.push({ t: 'shotDown', shot: sh.id });
}
export function craftHit(b, c, dmg) {
  if (c.dead) return; c.hp -= dmg;
  if (c.hp <= 0) { c.hp = 0; c.dead = true; b.stats.craftLost[c.side]++; b.events.push({ t: 'craftKill', craft: c.id }); }
}

// ---------------------------------------------------------------- shots in flight
// a segment p0 -> p1 against a ship's ellipsoid (BATTLE.hitR of L, W, H along fwd, right, up): the fraction along it of
// the first touch, or null
export function segHit(p0, p1, S, grow = 0) {
  const a0 = info(S.key).ax, ax = grow ? [a0[0] + grow, a0[1] + grow, a0[2] + grow] : a0, r = S._r || rightOf(S), f = S.fwd, u = S.up;
  const qx = p0[0] - S.pos[0], qy = p0[1] - S.pos[1], qz = p0[2] - S.pos[2], dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const l0 = (qx * f[0] + qy * f[1] + qz * f[2]) / ax[0], l1 = (qx * r[0] + qy * r[1] + qz * r[2]) / ax[1], l2 = (qx * u[0] + qy * u[1] + qz * u[2]) / ax[2];
  const d0 = (dx * f[0] + dy * f[1] + dz * f[2]) / ax[0], d1 = (dx * r[0] + dy * r[1] + dz * r[2]) / ax[1], d2 = (dx * u[0] + dy * u[1] + dz * u[2]) / ax[2];
  const C = l0 * l0 + l1 * l1 + l2 * l2 - 1; if (C <= 0) return 0;
  const A = d0 * d0 + d1 * d1 + d2 * d2; if (A < 1e-12) return null;
  const B = 2 * (l0 * d0 + l1 * d1 + l2 * d2), D = B * B - 4 * A * C; if (D < 0) return null;
  const t = (-B - Math.sqrt(D)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}
export function shotsStep(b, dt) {
  for (const sh of b.shots) {
    if (sh.dead) continue;
    sh.life -= dt; if (sh.life <= 0) { sh.dead = true; continue; }
    if (sh.kind !== 'shell') guide(b, sh, dt);
    const p0 = sh.pos, p1 = madd(p0, sh.vel, dt); sh.pos = p1;
    // splash weapons have a proximity fuse: a shell passing within `splash` of a hull bursts there (half damage), unless
    // it is about to strike it
    const W = WEAPONS[sh.w], grow = W.splash || 0;
    const cell = b.shipG.at(p1); let best = null, bt = 2;
    for (let i = 0; i < cell.length; i++) {
      const S = cell[i]; if (S.side === sh.side || S.dead || S.gone) continue;
      const t = segHit(p0, p1, S, grow); if (t !== null && t < bt) { bt = t; best = S; }
    }
    // (GC 0.99.9) a wreck before any hull: it stops there, doing nothing
    const cv = coverAt(b, p0, p1);
    if (cv && cv.t < bt) { const at = [p0[0] + (p1[0] - p0[0]) * cv.t, p0[1] + (p1[1] - p0[1]) * cv.t, p0[2] + (p1[2] - p0[2]) * cv.t]; sh.dead = true; sh.pos = at; b.events.push({ t: 'wreckHit', at: copy(at), w: sh.w, kind: sh.kind, ship: cv.o.s.id }); continue; }
    if (!best) continue;
    let at = [p0[0] + (p1[0] - p0[0]) * bt, p0[1] + (p1[1] - p0[1]) * bt, p0[2] + (p1[2] - p0[2]) * bt], dmul = sh.dmul || 1;
    if (grow) {
      const ahead = madd(at, norm(sh.vel), grow * 2.5), t = segHit(at, ahead, best);
      if (t !== null) at = [at[0] + (ahead[0] - at[0]) * t, at[1] + (ahead[1] - at[1]) * t, at[2] + (ahead[2] - at[2]) * t];
      else dmul *= 0.5;
    }
    sh.dead = true; sh.pos = at;
    damage(b, best, sh.w, norm(sh.vel), at, { part: best.id === sh.target ? sh.part : -1, dmul, by: sh.from });
    if (W.splash) splash(b, sh, at, W);
  }
}
const SP = [];
function splash(b, sh, at, W) {
  for (const o of b.threatG.near(at, W.splash, SP)) {
    if (o.dead || o.side === sh.side || o.state === 'docked' || dist2(o.pos, at) > W.splash * W.splash) continue;
    if (o.kind) shotDown(b, o, sh.from); else craftHit(b, o, W.dmg * 0.5);
  }
}
// missiles and torpedoes steer for where their target will be, at their turn rate; a lost target is replaced by the
// nearest enemy ship ahead of them
function guide(b, sh, dt) {
  const W = WEAPONS[sh.w];
  let T = sh.target != null ? b.get(sh.target) : null;
  if (T && T.smoke && dist2(T.pos, sh.pos) > SMOKE.see * SMOKE.see) { T = null; sh.target = null; sh.rt = 0.5; }     // (GC 0.99.8) lost in the smoke
  if (!T || T.dead || T.gone || !T.parts) {
    T = null; sh.rt -= dt;
    if (sh.rt <= 0) {
      sh.rt = 0.5; let bd = 3500 * 3500; const v = norm(sh.vel);
      for (const S of b.ships) { if (S.dead || S.gone || S.side === sh.side || (S.smoke && dist2(S.pos, sh.pos) > SMOKE.see * SMOKE.see)) continue; const d = dist2(S.pos, sh.pos); if (d < bd && dot(sub(S.pos, sh.pos), v) > 0) { bd = d; T = S; } }
      sh.target = T ? T.id : null;
    }
  }
  let spd = len(sh.vel); const v = spd > 1e-6 ? [sh.vel[0] / spd, sh.vel[1] / spd, sh.vel[2] / spd] : [0, 0, 1];
  spd = Math.min(W.speed, spd + W.speed * 0.8 * dt);
  let dir = v;
  if (T) {
    const rp = sub(T.pos, sh.pos), tt = intercept(rp, T.vel, spd) ?? len(rp) / spd;
    dir = turnToward(v, norm(madd(rp, T.vel, Math.min(tt, 30)), v), W.turn * dt);
  }
  sh.vel = [dir[0] * spd, dir[1] * spd, dir[2] * spd];
}

// ---------------------------------------------------------------- what a hit does
// the facing a hit comes from, in the ship's frame, from the shot's direction of travel
export function faceOf(S, dir) {
  const r = S._r || rightOf(S), lf = -dot(dir, S.fwd), lr = -dot(dir, r), lu = -dot(dir, S.up), af = Math.abs(lf), ar = Math.abs(lr), au = Math.abs(lu);
  if (af >= ar && af >= au) return lf > 0 ? 'front' : 'rear';
  if (ar >= au) return 'side';
  return lu > 0 ? 'top' : 'belly';
}
// a hit of weapon w on ship S, travelling along dir, touching at `at`: shields first (a light shield stops what has
// less than its `stops` pen), then armour by facing, worn where it is hit; a part near where it lands (or the aimed
// part, BATTLE.partShare of the time) takes the same as the hull
export function damage(b, S, w, dir, at, o = {}) {
  if (S.dead || S.gone) return 0;
  // (GC 0.99.9) a Talon pylon is inside its station's shield: while that can take the hit, the hit falls on it
  if (SHIPS[S.key].underShield) { const st = b.ships.find((x) => x.side === S.side && x.cls === 'station' && !x.dead && !x.gone), sd = st && shieldDef(st);
    if (sd && shieldUp(st) && WEAPONS[w].pen < sd.stops && st.shield >= WEAPONS[w].dmg * (o.dmul || 1)) return damage(b, st, w, dir, at, { ...o, part: null }); }
  const W = WEAPONS[w], D = SHIPS[S.key], face = faceOf(S, dir);
  let dmg = W.dmg * (o.dmul || 1);
  const sh = shieldDef(S);
  if (sh && S.shield > 0 && W.pen < sh.stops && shieldUp(S)) {
    const a = Math.min(S.shield, dmg); S.shield -= a; dmg -= a; S.shT = 0;
    b.events.push({ t: 'hit', ship: S.id, at: copy(at), face, dmg: a, shield: true, part: -1, by: o.by ?? null, w });
    b.stats.shield[S.side] += a;
    if (dmg <= 1e-9) return 0;
  }
  const left = S.armour[face], hd = dmg * (1 - D.armour.rating * FACING[face] * left * (1 - W.pen));
  const brace = S.ability.key === 'brace' && S.ability.on > 0 ? 0.5 : 1;
  S.armour[face] = Math.max(0, left - dmg / D.armour.wear * brace);
  const pi = pickPart(b, S, at, face, o.part);
  b.events.push({ t: 'hit', ship: S.id, at: copy(at), face, dmg: hd, shield: false, part: pi, by: o.by ?? null, w });
  b.stats.dealt[S.side === 'a' ? 'b' : 'a'] += hd;
  if (hd > 0) b.sides[S.side === 'a' ? 'b' : 'a'].hitT = b.t;     // (GC 0.99.9) when each side last hurt a hull (ai.js: a fight gone quiet; a shield that soaks it all is no progress)
  S.hull -= hd; S.hurt += hd;
  if (pi >= 0) { const P = S.parts[pi]; P.hp -= hd; if (P.hp <= 0 && P.alive) partDown(b, S, pi); }
  if (S.hull <= 0 && !S.dead) killShip(b, S);
  return hd;
}
function pickPart(b, S, at, face, pref) {
  if (pref != null && pref >= 0 && S.parts[pref] && S.parts[pref].alive && rand(b) < BATTLE.partShare) return pref;
  const D = SHIPS[S.key], r = S._r || rightOf(S), q = sub(at, S.pos);
  const qf = dot(q, S.fwd) / (D.L / 2), qr = dot(q, r) / (D.W / 2), qu = dot(q, S.up) / (D.H / 2);
  const deep = S.armour[face] < 0.5;
  let best = -1, bd = Infinity;
  for (let i = 0; i < S.parts.length; i++) {
    const P = S.parts[i]; if (!P.alive) continue;
    const inner = Math.max(Math.abs(P.f), Math.abs(P.r), Math.abs(P.u)) < 0.7, lim = inner ? (deep ? K.partDeep : 0) : K.partNear;
    const d = (P.f - qf) ** 2 + (P.r - qr) ** 2 + (P.u - qu) ** 2;
    if (d < lim * lim && d < bd) { bd = d; best = i; }
  }
  return best;
}
// a part at 0 hp goes down: engine (drift), guns on it (silent), pd (that mount), hangar (no launches, no rearming),
// shieldgen (no shield), reactor (hull damage and a chance to blow the ship)
export function partDown(b, S, i) {
  const P = S.parts[i]; if (!P.alive) return;
  P.alive = false; P.hp = 0;
  b.events.push({ t: 'partDown', ship: S.id, part: i });
  if (P.kind === 'shieldgen') S.shield = 0;
  for (const g of S.guns) if (g.part === i) { g.aim = null; g.target = null; }
  if (P.kind === 'reactor' && !S.dead) {
    S.hull -= K.reactorDmg * S.hullMax;
    if (rand(b) < K.reactorBlow || S.hull <= 0) killShip(b, S);
  }
}
export function killShip(b, S, how = 'kill') {     // (GC 0.99.8) how: 'kill', or 'taken' (its crew lost to boarders: it goes dark, whole)
  if (S.dead) return;
  S.dead = true; S.hull = how === 'taken' ? Math.max(1, S.hull) : 0; S.shield = 0; S.jump = null; S.order = null; S.boarders = 0;
  for (const g of S.guns) { g.aim = null; g.target = null; }
  b.sides[S.side].lost.push(S.key);
  b.events.push({ t: how === 'taken' ? 'taken' : 'kill', ship: S.id });
  if (how !== 'taken') breakUp(b, S);     // (GC 0.99.9) a big one breaks into great pieces: cover (js/space/wrecks.js)
  for (const c of b.craft) if (c.carrier === S.id && c.state === 'docked' && !c.dead) { c.dead = true; c.hp = 0; b.stats.craftLost[c.side]++; }
}
