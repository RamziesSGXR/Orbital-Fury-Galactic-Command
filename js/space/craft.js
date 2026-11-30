// The space battle's small craft: wings launched from carriers' hangars, flown as loose flocks. Fighters and drones hunt
// what their CRAFT `hunts` list names; bombers fly at a ship, drop their torpedoes and go home to rearm. Craft cannon are
// hitscan (reported as 'pd' events with `craft` set). A wing is made up again, slowly, while a hangar lives.
import { WEAPONS, CRAFT, BATTLE } from './config.js';
import { rand, gauss, sub, madd, dot, len, norm, dist2, copy, turnToward, DEG } from './util.js';
import { K, info, partWorld, hangars, rightOf, isBomber, shieldDef, shieldUp } from './ships.js';
import { damage, craftHit, shotDown, segHit } from './combat.js';
import { boardLand, boardTarget } from './enemies.js';

// a craft, docked in its carrier
export function mkCraft(b, w, car) {
  const CD = CRAFT[w.key], a = rand(b) * 6.283185307179586, z = rand(b) * 2 - 1, q = Math.sqrt(1 - z * z);
  return { id: b.nid++, side: w.side, key: w.key, wing: w.id, carrier: car.id, pos: copy(car.pos), vel: copy(car.vel), fwd: copy(car.fwd), hp: CD.hp,
    dead: false, state: 'docked', target: null, cd: rand(b) / WEAPONS[CD.gun].rof, torps: CD.torps || 0, rearm: 0, rt: 0, brk: 0, off: [q * Math.cos(a), z * 0.5, q * Math.sin(a)] };
}

const TMP = [];
// each step: the wings' choices (twice a second), launches, then every craft
export function craftStep(b, dt) {
  for (const w of b.wings) {
    if (b.t >= w.think) { w.think = b.t + 0.5; wingThink(b, w); }
    const car = b.get(w.carrier), CD = CRAFT[w.key];
    if (w.n < CD.n && car && !car.dead && !car.gone && hangars(car).length) {
      w.refill += dt;
      if (w.refill >= (CD.refill || K.refill)) { w.refill = 0; const c = mkCraft(b, w, car); c.rearm = K.refuel; b.craft.push(c); w.n++; b._wc.get(w.id)?.push(c); }
    } else w.refill = 0;
  }
  launches(b, dt);
  for (const c of b.craft) {
    if (c.dead) continue;
    if (c.state === 'docked') docked(b, c, dt); else fly(b, c, dt);
  }
}

function wingThink(b, w) {
  const CD = CRAFT[w.key], car = b.get(w.carrier), carOK = !!car && !car.dead && !car.gone, mates = b._wc.get(w.id) || [];
  let n = 0, cx = 0, cy = 0, cz = 0;
  for (const c of mates) if (!c.dead && c.state !== 'docked') { n++; cx += c.pos[0]; cy += c.pos[1]; cz += c.pos[2]; }
  w.ctr = n ? [cx / n, cy / n, cz / n] : carOK ? copy(car.pos) : w.ctr;
  const bomber = isBomber(w.key), small = CD.hunts.some((h) => h !== 'ship'), ships = CD.hunts.includes('ship');
  let want = 'out', anchor = null, tgt = null, huntR = 3000;
  const o = w.order;
  if (o && o.k === 'attack') { const T = b.get(o.target); if (T && T.parts && !T.dead && !T.gone && T.side !== w.side) { tgt = T.id; anchor = T.pos; } else w.order = null; }
  else if (o && o.k === 'escort') { const E = b.get(o.target); if (E && E.parts && !E.dead && !E.gone && E.side === w.side) { anchor = E.pos; huntR = 3000; } else w.order = null; }
  else if (o && o.k === 'move') { anchor = o.to; huntR = 2500; }
  else if (o && o.k === 'hold') want = 'home';
  if (!w.order) {
    // on its own: out while there is an enemy within reach of the carrier; bombers at the best ship to strike, fighters
    // round the carrier and the fleet, drones at what is near and then at what is softest
    const from = carOK ? car.pos : w.ctr;
    let any = false; for (const S of b.ships) if (!S.dead && !S.gone && S.side !== w.side && dist2(S.pos, from) < 14000 * 14000) { any = true; break; }
    if (!any) want = 'home';
    else if (bomber) { const T = strikeTarget(b, w.side, from); if (T) { tgt = T.id; anchor = T.pos; } }
    else { anchor = from; huntR = ships ? 3500 : 5000; }
  }
  w.cands.length = 0;
  if (want === 'out' && small && !bomber && !(o && o.k === 'attack')) {
    const near = b.threatG.near(anchor || w.ctr, huntR, TMP), at = anchor || w.ctr, sc = [];
    for (const x of near) {
      if (x.dead || x.side === w.side || x.state === 'docked') continue;
      const cat = x.kind ? x.kind : 'craft'; if (!CD.hunts.includes(cat)) continue;
      const p = x.kind === 'torpedo' ? 4 : x.kind === 'missile' ? 2 : isBomber(x.key) ? 3 : 1;
      sc.push([p * 4000 - Math.sqrt(dist2(x.pos, at)), x.id]);
    }
    sc.sort((p, q) => q[0] - p[0] || p[1] - q[1]);
    for (let i = 0; i < sc.length && i < 12; i++) w.cands.push(sc[i][1]);
  }
  if (want === 'out' && !tgt && ships && !w.cands.length && !bomber) {
    // drones with nothing small to chase go for the softest ship near; (GC 0.99.8) boarders for the ship best to take
    const T = CD.board ? boardTarget(b, w.side, anchor || w.ctr, pdNear) : softest(b, w.side, anchor || w.ctr); if (T && (!w.order || w.order.k !== 'escort')) { tgt = T.id; anchor = T.pos; }
  }
  w.tgt = tgt; w.anchor = anchor ? copy(anchor) : null;
  if (want === 'out' && w.st !== 'out') {
    w.st = 'out';
    if (carOK && hangars(car).length && mates.some((c) => !c.dead && c.state === 'docked')) b.events.push({ t: 'launch', wing: w.id });
  } else if (want === 'home') w.st = mates.some((c) => !c.dead && c.state !== 'docked') ? 'home' : 'docked';
}

// the ship a bomber wing goes for on its own: big and valuable, little point defence near it, not too far
export function strikeTarget(b, side, from) {
  let best = null, bs = -Infinity;
  for (const S of b.ships) {
    if (S.dead || S.gone || S.side === side) continue;
    const I = info(S.key), d = Math.sqrt(dist2(S.pos, from)); if (d > 16000) continue;
    const pd = pdNear(b, S, 1300);
    const sc = I.cost * (I.big ? 1.4 : 0.6) * (1.5 - 0.5 * S.hull / S.hullMax) / (1 + pd * 0.25) / (1 + d / 7000);
    if (sc > bs) { bs = sc; best = S; }
  }
  return best;
}
// live point defence mounts on ships of S's side within r of it
export function pdNear(b, S, r) {
  let n = 0;
  for (const o of b.ships) {
    if (o.dead || o.gone || o.side !== S.side || (o !== S && dist2(o.pos, S.pos) > r * r)) continue;
    for (const g of o.guns) if (g.w === 'pd' && (g.part < 0 || o.parts[g.part].alive)) n++;
  }
  return n;
}
// the softest ship for craft cannon: least armour and point defence, nearest; a shield that stops the cannon (a light
// shield still up) makes a ship hardly worth it
export function softest(b, side, from, gun = 'gunCraft') {
  let best = null, bs = -Infinity; const pen = WEAPONS[gun].pen;
  for (const S of b.ships) {
    if (S.dead || S.gone || S.side === side) continue;
    const I = info(S.key), d = Math.sqrt(dist2(S.pos, from)); if (d > 12000) continue;
    const sd = shieldDef(S), stops = sd && pen < sd.stops && S.shield > 0.15 * S.shieldMax && shieldUp(S);
    const sc = (1.2 - I.d.armour.rating) * (stops ? 0.12 : 1) * (2 - S.hull / S.hullMax) / (1 + pdNear(b, S, 1200) * 0.3) / (1 + d / 3000);
    if (sc > bs) { bs = sc; best = S; }
  }
  return best;
}

// out of the hangars: each live hangar puts out one craft every K.launchGap seconds, of the wings that are out
function launches(b, dt) {
  for (const s of b.ships) {
    if (s.dead || s.gone || !s.hq) continue;
    for (let h = 0; h < s.parts.length; h++) {
      const P = s.parts[h]; if (P.kind !== 'hangar' || !P.alive) continue;
      s.hq[h] -= dt; if (s.hq[h] > 0) continue;
      let c = null;
      for (const x of b.craft) if (!x.dead && x.carrier === s.id && x.state === 'docked' && x.rearm <= 0 && b.get(x.wing)?.st === 'out') { c = x; break; }
      if (!c) { s.hq[h] = 0.25; continue; }
      s.hq[h] = K.launchGap;
      const r = rightOf(s), k = Math.sign(P.r) || 1, CD = CRAFT[c.key];
      c.state = 'out'; c.pos = partWorld(s, h);
      c.fwd = norm([s.fwd[0] * 0.6 + r[0] * k, s.fwd[1] * 0.6 + r[1] * k, s.fwd[2] * 0.6 + r[2] * k]);
      c.vel = madd(s.vel, c.fwd, CD.speed * 0.6); c.target = null; c.rt = 0; c.brk = 0.6;
    }
  }
}

function docked(b, c, dt) {
  const car = b.get(c.carrier);
  if (!car || car.dead) return;
  c.pos = copy(car.pos); c.vel = copy(car.vel); c.fwd = copy(car.fwd);
  if (c.rearm > 0 && hangars(car).length) { c.rearm -= dt; if (c.rearm <= 0) { c.rearm = 0; c.torps = CRAFT[c.key].torps || 0; } }
}

function pick(b, c, w) {
  const CD = CRAFT[c.key];
  if (CD.torps) {
    if (c.torps > 0 || c.state === 'out') { const T = w.tgt != null ? b.get(w.tgt) : null; if (T && !T.dead && !T.gone) return T; }
  }
  let best = null, bd = Infinity;
  for (const id of w.cands) { const x = b.get(id); if (!x || x.dead || x.gone) continue; const d = dist2(x.pos, c.pos); if (d < bd) { bd = d; best = x; } }
  if (best) return best;
  if (w.tgt != null) { const T = b.get(w.tgt); if (T && !T.dead && !T.gone) return T; }
  return null;
}

function fly(b, c, dt) {
  const CD = CRAFT[c.key], w = b.get(c.wing), car = b.get(c.carrier);
  const hs = car && !car.dead && !car.gone ? hangars(car) : [];
  if (!w) { c.dead = true; return; }
  // home: to the nearest live hangar, and in
  if ((c.state === 'home' || w.st === 'home') && hs.length) {
    c.state = 'home';
    let hp = null, hd = Infinity; for (const h of hs) { const p = partWorld(car, h), d = dist2(p, c.pos); if (d < hd) { hd = d; hp = p; } }
    if (Math.sqrt(hd) < 45 + CD.speed * dt) {
      c.state = 'docked'; c.pos = copy(car.pos); c.vel = copy(car.vel); c.target = null;
      c.rearm = CD.torps && c.torps < CD.torps ? K.rearm : K.refuel;
      return;
    }
    steer(b, c, CD, madd(hp, car.vel, 0.5), dt, w);
    return;
  }
  if (c.state === 'home') c.state = 'out';
  c.rt -= dt;
  let T = c.target != null ? b.get(c.target) : null;
  if (T && (T.dead || T.gone || T.state === 'docked')) T = null;
  if (!T || c.rt <= 0) { c.rt = 0.4 + 0.2 * rand(b); T = pick(b, c, w); c.target = T ? T.id : null; }
  let goal, d = 0;
  if (T) {
    const rel = sub(T.pos, c.pos); d = len(rel);
    if (T.parts && CD.board) {
      // (GC 0.99.8) a boarder: straight in at a spot of its own on the hull, and aboard when it is there
      const R = info(T.key).R;
      if (d < R * 0.75 + 15) { boardLand(b, c, T); return; }
      goal = madd(T.pos, c.off, R * 0.3);
    } else if (T.parts) {
      // attack runs on a ship: in at a spot of its own on the hull, break away when close, come round again
      const R = info(T.key).R;
      if (c.brk > 0) { c.brk -= dt; goal = madd(c.pos, norm(madd(c.fwd, c.off, 0.6)), 600); }
      else if (d < R + 110) { c.brk = 1.4 + rand(b) * 0.6; goal = madd(c.pos, c.fwd, 600); }
      else goal = madd(T.pos, c.off, R * 0.6);
    } else goal = madd(T.pos, T.vel, Math.min(1.2, d / CD.speed));
  } else {
    // nothing to fight: circle the wing's anchor (or the carrier)
    const at = w.anchor || (car && !car.dead && !car.gone ? car.pos : w.ctr || c.pos), a = b.t * 0.3 + (c.id % 7), ca = Math.cos(a), sa = Math.sin(a), o = c.off;
    goal = [at[0] + (o[0] * ca - o[2] * sa) * 700, at[1] + o[1] * 500, at[2] + (o[0] * sa + o[2] * ca) * 700];
  }
  steer(b, c, CD, goal, dt, w);
  // the cannon, at what is in front of it
  c.cd = Math.max(0, c.cd - dt);
  if (T && c.cd <= 0 && !CD.board) {
    const G = WEAPONS[CD.gun], rel = sub(T.pos, c.pos), dd = len(rel), R = T.parts ? info(T.key).R : 0;
    if (dd < G.range + R && dot(c.fwd, rel) > K.craftCone * dd) {
      c.cd = 1 / G.rof;
      const p = T.parts ? K.craftHit.ship : T.kind ? K.craftHit[T.kind] : K.craftHit.craft, hit = rand(b) < p;
      let to;
      if (hit) {
        if (T.parts) { const t = segHit(c.pos, T.pos, T) ?? 1; to = [c.pos[0] + rel[0] * t, c.pos[1] + rel[1] * t, c.pos[2] + rel[2] * t]; damage(b, T, CD.gun, c.fwd, to, { by: c.id }); }
        else { to = copy(T.pos); if (T.kind) { T.hp -= 1; if (T.hp <= 0) shotDown(b, T, c.id); } else craftHit(b, T, G.dmg); }
      } else to = [T.pos[0] + gauss(b) * 10, T.pos[1] + gauss(b) * 10, T.pos[2] + gauss(b) * 10];
      b.events.push({ t: 'pd', ship: null, craft: c.id, from: copy(c.pos), to });
    }
  }
  // bombers: the torpedo, inside its range and arc
  if (CD.torps && c.torps > 0 && T && T.parts) {
    const W = WEAPONS[CD.torp], rel = sub(T.pos, c.pos), dd = len(rel);
    if (dd < W.range * 0.65 && dot(c.fwd, rel) > Math.cos(W.arc * DEG) * dd) {
      c.torps--;
      const o = w.order, part = o && o.k === 'attack' && o.target === T.id && o.part != null ? o.part : -1;
      const sh = { id: b.nid++, kind: 'torpedo', w: CD.torp, side: c.side, pos: madd(c.pos, c.fwd, 4), vel: madd(c.vel, c.fwd, W.speed * 0.2), target: T.id, dead: false,
        life: W.range * K.guidedLife / W.speed, hp: W.hp || 1, from: c.id, part, dmul: 1, rt: 0 };
      b.shots.push(sh); b.stats.fired[CD.torp] = (b.stats.fired[CD.torp] || 0) + 1;
      b.events.push({ t: 'fire', ship: null, craft: c.id, gun: -1, w: CD.torp, from: copy(sh.pos), dir: copy(c.fwd) });
      if (c.torps <= 0) { c.state = hs.length ? 'home' : 'out'; c.target = null; }
    }
  }
}

// fly toward a point: turn at the craft's rate, keep clear of wingmates, always at full speed; kept inside the field
const BOX = [BATTLE.field / 2, BATTLE.field / 4, BATTLE.field / 2];
function steer(b, c, CD, goal, dt, w) {
  let dx = goal[0] - c.pos[0], dy = goal[1] - c.pos[1], dz = goal[2] - c.pos[2];
  const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= dl; dy /= dl; dz /= dl;
  const mates = b._wc.get(c.wing);
  if (mates) for (const m of mates) {
    if (m === c || m.dead || m.state === 'docked') continue;
    const ox = c.pos[0] - m.pos[0], oy = c.pos[1] - m.pos[1], oz = c.pos[2] - m.pos[2], o2 = ox * ox + oy * oy + oz * oz;
    if (o2 < 1600 && o2 > 1e-6) { const o = Math.sqrt(o2), k = (40 - o) / 40 * 0.8 / o; dx += ox * k; dy += oy * k; dz += oz * k; }
  }
  for (let i = 0; i < 3; i++) { const p = c.pos[i], lim = BOX[i] - 200; if (p > lim) (i === 0 ? dx -= 1 : i === 1 ? dy -= 1 : dz -= 1); else if (p < -lim) (i === 0 ? dx += 1 : i === 1 ? dy += 1 : dz += 1); }
  c.fwd = turnToward(c.fwd, norm([dx, dy, dz], c.fwd), CD.turn * DEG * dt);
  c.vel = [c.fwd[0] * CD.speed, c.fwd[1] * CD.speed, c.fwd[2] * CD.speed];
  c.pos = [c.pos[0] + c.vel[0] * dt, c.pos[1] + c.vel[1] * dt, c.pos[2] + c.vel[2] * dt];
  for (let i = 0; i < 3; i++) { if (c.pos[i] > BOX[i]) c.pos[i] = BOX[i]; else if (c.pos[i] < -BOX[i]) c.pos[i] = -BOX[i]; }
}
