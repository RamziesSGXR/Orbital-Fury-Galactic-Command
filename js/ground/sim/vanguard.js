// The Vanguard's own kit, on top of the service rifle (see enemies.js): four stims, four grenades (for groups and for heavies),
// the Hand Cannon (a one-round launcher that kills almost anything it hits square; a supply pod reloads it), a dodge that comes
// round every so often (see combat.js), and the sense to pull back when badly hurt. A target worth a grenade or the Hand Cannon is
// marked on the map first, so the gunner sees it too. A Vanguard who is running calls call-ins as he goes (see callin.js).
// Every number is in CONFIG.vg.
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { uavBuff } from '../data/kit.js';
import { aoX, aoY, offEdge, aoClamp } from './ao.js';
import { fireShot, blocker } from './combat.js';
import { bark } from './chatter.js';
import { wakesBase } from './callin.js';

const K = C.vg, R = K.retreat;
const EH = C.enemies.hp;
// What a light, a medium and a heavy have now (the war toughens them as the session goes on).
const hpNow = (m) => ({ L: EH.light * m.hpMul, M: EH.medium * m.hpMul, H: EH.heavy * m.hpMul });

// A fresh Vanguard (a new drop, or a replacement pod) comes with a full kit.
export function initKit(m, a) {
  const t = m.t;
  Object.assign(a, {
    stims: K.stims, gren: K.grenades, ult: K.ult.uses, stimReady: 0, stimUntil: 0, heal: 0,
    grenAt: t + 3, ultAt: t + 4, dodgeAt: t + 4, ultAim: null, dv: null, diveAt: -9,
    retreat: false, retreatT: 0, calmT: 0, fleeAt: -9,
  });
}
// (GC 0.69) The roster (core/roster.js): the role and the personality the STORE gave this group's Vanguard, and what they do.
// The replacement for a group that lost its Vanguard comes with the same ones. m.roster: [{ role, persona, tag, fx }] by group.
export function applyRoster(m, a, ti) {
  const s = m.roster && m.roster[ti], fx = (s && s.fx) || {}, g = fx.gun;
  a.vr = s ? s.role : 'rifle'; a.vp = s ? s.persona : 'none'; a.vtag = s && s.role !== 'rifle' ? s.tag : '';
  a.trooper = !!(s && s.trooper);     // (troops only) a sergeant of the line in a Vanguard's place: drawn as the Infantry, and kept off the wall
  if (fx.hp) a.hp = a.maxHp = Math.round(a.maxHp * fx.hp);
  if (fx.armor) a.armorMul = (a.armorMul || 1) * fx.armor;
  a.stimMax = K.stims + (fx.stims || 0); a.grenMax = K.grenades + (fx.gren || 0); a.stims = a.stimMax; a.gren = a.grenMax;
  a.gun = g ? { dmg: g.dmg ?? 1, every: g.every ?? 1, range: g.range ?? 1, acc: g.acc ?? 1 } : null; a.gunP = null;
  a.spd = fx.speed || 1; a.sightMul = fx.sight || 1; a.bldMul = fx.bld || 1; a.grenMul = fx.grenDmg || 1; a.nerve = fx.nerve || 1;
  a.medic = fx.heal || 0; a.medicR = fx.healR || 0; a.cheer = fx.cheer || 0; a.cheerR = fx.cheerR || 0;
}
// A medic: every PULSE seconds, a shot of health to the worst hurt ally close by (heal a second, on average). Not one who is down:
// the Infantry's own medics see to them.
const PULSE = 1.2;
function medicTick(m, a) {
  if (m.t < (a.medicAt || 0)) return;
  const R2 = a.medicR * a.medicR; let best = null, bf = 0.97;
  for (const o of m.alive) {
    if (o === a || o.dead || o.down || o.inside || o.hp >= o.maxHp) continue;
    if ((o.x - a.x) ** 2 + (o.y - a.y) ** 2 > R2) continue;
    const f = o.hp / o.maxHp; if (f < bf) { bf = f; best = o; }
  }
  if (!best) { a.medicAt = m.t + 0.5; return; }
  a.medicAt = m.t + PULSE;
  const h = Math.min(best.maxHp - best.hp, a.medic * PULSE); best.hp += h;
  m.stats.medicHeal = (m.stats.medicHeal || 0) + h;
  m.emit('heal', { x: a.x, y: a.y, tx: best.x, ty: best.y, id: best.id });
}

// How fast a Vanguard moves relative to normal: a stim is a burst of speed.
export const underUav = (m, a) => a.uavAt !== undefined && m.t - a.uavAt < 0.25;
// (0.26) The UAV's lift helps allies get somewhere, not charge: it is off while they are in a fight (shot in the last few seconds,
// or an Infantry trooper engaging). Faster allies in a fight drew the enemy in and made it look as if the UAV sped the enemy up.
export const inFight = (m, a) => a.engaged || m.t - (a.shotAt ?? -99) < C.uav.liftCalm;
export const speedMul = (m, a) => (a.spd || 1) * (m.t < a.stimUntil ? K.stimSpeed : 1) * (m.supply && m.t < m.supply.boostUntil ? C.supply.boostSpeed : 1) * (underUav(m, a) && !inFight(m, a) ? 1 + uavBuff(m.kit).speed : 1);

export function useStim(m, a) {
  if (a.stims <= 0 || m.t < a.stimReady) return false;
  a.stims--; a.stimReady = m.t + K.stimCool;
  a.heal += a.maxHp * K.stimHeal;
  a.stimUntil = m.t + K.stimBoostSec;
  m.stats.stims = (m.stats.stims || 0) + 1;
  m.emit('stim', { id: a.id, x: a.x, y: a.y });
  bark(m, a, 'stim', '');
  return true;
}

// A supply pod restocks every Vanguard. stimFrac and grenFrac are how full those compartments were (1 = a full refill).
// Any pod that brings grenades reloads the Hand Cannon too.
export function restock(m, stimFrac = 1, grenFrac = 1) {
  for (const a of m.vgAlive) {
    a.stims = Math.min(a.stimMax || K.stims, a.stims + Math.round(K.stims * stimFrac));     // (0.69: a role or a personality can carry more)
    a.gren = Math.min(a.grenMax || K.grenades, a.gren + Math.round(K.grenades * grenFrac));
    if (grenFrac > 0) a.ult = K.ult.uses;
  }
}

// Mark a target on the map: the Vanguard's ping turns into a target mark the gunner can see (and hit) too.
function mark(m, a, e, kind) {
  a.ping = { x: e.x, y: e.y, kind, until: m.t + 3.5, e };
  m.emit('hd_mark', { x: e.x, y: e.y, kind, team: a.team, heavy: e.kind === 'H' });
}
// Is a friendly too close to (x, y) for a blast of radius r?
function friendNear(m, a, x, y, r) {
  for (const o of m.alive) if (o !== a && (o.x - x) ** 2 + (o.y - y) ** 2 < (r + 1.5) ** 2) return true;
  return false;
}
const aware = (m, e) => m.squad.free || e.g.state === 'hunt' || m.squad.state === 'assault';
// (0.40) Who has what on which target. A claim: another Vanguard's grenade (for a moment after the throw) or Hand Cannon (aimed, or
// in flight) on a target; the rest of the squad leaves anything within its blast to him, so they do not all spend theirs on one.
export function claim(m, a, e, kind, r, sec) {
  (m.vgClaims || (m.vgClaims = [])).push({ by: a, e, x: e.x, y: e.y, kind, r, until: m.t + sec });
}
export function claimedBy(m, a, x, y, pad = 0) {
  const L = m.vgClaims;
  if (!L || !L.length) return null;
  for (const c of L) {
    if (c.by === a || c.until <= m.t) continue;
    const cx = c.e && !c.e.dead ? c.e.x : c.x, cy = c.e && !c.e.dead ? c.e.y : c.y;
    if ((x - cx) ** 2 + (y - cy) ** 2 < (c.r + pad) ** 2) return c;
  }
  return null;
}

// The best spot for a grenade: a group (lights count 1, mediums 2, heavies 4) or a heavy on its own, in throwing range and not
// on top of a friendly. A heavy is worth a grenade even alone: four of them bring one down.
// (0.26) avoid: a spot just hit (in a burst, the next one goes somewhere else if there is anywhere else worth it). Sets a.grenW
// to the weight round the spot chosen, and a.grenHeavy when a heavy is close.
function pickGrenade(m, a, avoid = null) {
  const G = K.gren;
  let best = null, bs = 0, heavy = false;
  m.eGrid.near(a.x, a.y, G.range, (e, d2) => {
    if (d2 < G.minRange * G.minRange || !aware(m, e)) return;
    if (e.kind === 'H' && d2 < G.heavyR * G.heavyR) heavy = true;
    if (avoid && (e.x - avoid.x) ** 2 + (e.y - avoid.y) ** 2 < G.splash * G.splash) return;
    if (claimedBy(m, a, e.x, e.y)) return;            // (0.40) someone else's target (a grenade just thrown there, a Hand Cannon on its way)
    let s = 0;
    m.eGrid.near(e.x, e.y, G.splash, (o) => { s += o.kind === 'L' ? 1 : o.kind === 'M' ? 2 : 4; });
    if (e.kind === 'H') s += 1;                       // the heavy itself is the point
    if (s <= bs || friendNear(m, a, e.x, e.y, G.splash) || wakesBase(m, e.x, e.y, G.splash)) return;
    bs = s; best = e;
  });
  a.grenW = bs; a.grenHeavy = heavy;
  return bs >= G.group ? best : null;
}
export function throwGrenade(m, a, e) {
  const G = K.gren, hp = hpNow(m), base = hp.L * G.light;
  // the same grenade hurts each kind in proportion to how tough it is now (a heavy that is the target: its own health)
  const heavy = e.kind === 'H' && !e.boss ? e.maxHp : hp.H;      // (a super heavy is not a heavy: it takes what a heavy would)
  const mult = { L: 1, M: (hp.M * G.med) / base, H: (heavy * G.heavy) / base, B: G.struct * (a.bldMul || 1) / base, boss: (hp.H * G.heavy * G.boss) / base };
  fireShot(m, a, e, { dmg: base * (a.dmgMul || 1) * (a.grenMul || 1), acc: G.acc, splash: G.splash, flight: G.flight, mult }, 'squad', 'a', 'grenade');
}

// The Hand Cannon: the toughest thing in range (a super heavy or a heavy first, a medium only when overrun), with a clear lane.
function pickHandCannon(m, a, crowded) {
  let best = null, bs = -Infinity;
  m.eGrid.near(a.x, a.y, K.ult.range, (e, d2) => {
    if (!aware(m, e)) return;
    if (e.kind === 'L' || (e.kind === 'M' && !crowded && !e.sub)) return;
    const s = (e.boss ? 200 : e.kind === 'H' ? 100 : e.sub === 'cmd' ? 90 : e.sub ? 60 : 30) + e.hp / 200 - Math.sqrt(d2);   // a jamming commander comes first after the heavies
    if (s <= bs || blocker(m, a, e.x, e.y)) return;
    if (!e.boss) { const c = claimedBy(m, a, e.x, e.y); if (c && (c.kind === 'ult' || e.kind !== 'H' || c.e === e)) return; }     // (0.40) not someone else's: a super heavy can take more than one
    bs = s; best = e;
  });
  return best;
}
// The round: a blast that kills every enemy in it (a super heavy loses a big piece).
export function fireHandCannon(m, a, e) {
  const U = K.ult, rng = m.rng, hit = rng.next() < U.acc, hp = hpNow(m);
  const dmg = e.boss ? e.maxHp * U.bossFrac : e.maxHp * U.kill;
  m.emit('tracer', { x: a.x, y: a.y, tx: e.x, ty: e.y, s: 'a', hit, big: true, fl: U.flight, snd: 'ult' });
  if (a.face !== undefined) { a.aimA = Math.atan2(e.y - a.y, e.x - a.x); a.aimUntil = m.t + 0.8; a.bigAt = m.t; }     // (bigAt: for the picture only)
  // (0.26) the round is a blast: every enemy in it dies, whatever its armour or shield (a super heavy loses a big piece). It lands
  // where the target was; a miss lands short or wide, and the blast still takes what is there.
  void hp;
  m.shells.push({ x: e.x, y: e.y, at: m.t + U.flight, born: m.t, land: m.t + U.flight, lock: hit ? e : null, by: 'squad', friendly: false, fx: a.x, fy: a.y,
    ultAoe: U.splash, bossDmg: e.boss ? dmg : 0, dmg: 0, splash: 0, miss: !hit, dmgMul: a.dmgMul || 1, who: a });
}

export function updateVanguards(m, dt) {
  const t = m.t, bm = m.biome.speed;
  if (m.vgClaims && m.vgClaims.length) m.vgClaims = m.vgClaims.filter((c) => c.until > t && !c.by.dead);     // (Infantry's claims are in the same list: enemies.js)
  for (const a of m.vgAlive) {
    // heal over time, from a stim
    if (a.heal > 0) {
      const h = Math.min(a.heal, (a.maxHp * K.stimHeal / K.stimSec) * dt);
      a.hp = Math.min(a.maxHp, a.hp + h); a.heal -= h;
      if (a.hp >= a.maxHp) a.heal = 0;
    }
    // the sidestep of a dodge
    if (a.dv) {
      if (t < a.dv.until) { const nx = aoX(m, a.x + a.dv.vx * dt, 4), ny = aoY(m, a.y + a.dv.vy * dt, 4); if (!m.terrain.blocked(nx, ny)) { a.x = nx; a.y = ny; } } else a.dv = null;
    }
    // (0.69) the roster: a medic patches up whoever is worst hurt close by; a comedian keeps the Infantry round them going
    if (a.medic && !a.mounted) medicTick(m, a);
    if (a.cheer) { const R2 = a.cheerR * a.cheerR; for (const o of m.infantryAlive) if ((o.x - a.x) ** 2 + (o.y - a.y) ** 2 <= R2) { o.cheerUntil = t + 0.5; o.cheerBy = a.cheer; } }
    if (a.mounted || (a.mech && a.mech.hp > 0) || (m.phase === 'extract' && m.extraction.state === 'boarding')) { a.retreat = false; continue; }

    // who is close, and which way is away from them
    const frac = a.hp / a.maxHp;
    let thr = 0, rx = 0, ry = 0, crowd = 0;
    m.eGrid.near(a.x, a.y, R.enemyR, (e, d2) => {
      thr++;
      const d = Math.sqrt(d2) || 1;
      if (d < 9) crowd++;
      const w = (e.kind === 'H' ? 3 : e.kind === 'M' ? 1.6 : 1) / (d + 5);
      rx += ((a.x - e.x) / d) * w; ry += ((a.y - e.y) / d) * w;
    });

    // stims
    if (a.stims > 0 && t >= a.stimReady && ((thr && frac < K.stimAt) || (a.retreat && frac < K.stimRunAt))) useStim(m, a);

    // pull back when badly hurt, come back once healed or once it is quiet
    if (!a.retreat) {
      if (thr && frac < R.at * (a.nerve || 1) && t >= (a.noRetreatUntil || 0)) {
        a.retreat = true; a.retreatT = t; a.calmT = 0;
        m.stats.retreats = (m.stats.retreats || 0) + 1;
        bark(m, a, 'retreat', '', true);
        m.radio(tr('c.fallingBack', { who: m.tag(a) }), 'retreat' + a.id, 12);
      }
    } else {
      a.calmT = thr ? 0 : a.calmT + dt;
      // back to the fight once healed or once it is quiet; and never for long: a Vanguard who has run out of room turns and fights
      if (frac >= R.resume || (a.calmT >= R.calmSec && t - a.retreatT >= R.minSec) || t - a.retreatT >= R.maxSec) { a.retreat = false; a.noRetreatUntil = t + R.cool; }
    }
    if (a.retreat) {
      let dx = rx, dy = ry, L = Math.hypot(dx, dy);
      let ax = 0, ay = 0, n = 0;
      for (const o of m.alive) if (o !== a && !o.retreat && !o.dead) { ax += o.x; ay += o.y; n++; }
      if (n) {
        ax = ax / n - a.x; ay = ay / n - a.y;
        const AL = Math.hypot(ax, ay) || 1; ax /= AL; ay /= AL;
        if (L > 1e-6) { dx /= L; dy /= L; if (dx * ax + dy * ay > -0.2) { dx = dx * 0.7 + ax * 0.3; dy = dy * 0.7 + ay * 0.3; } }
        else { dx = ax; dy = ay; }
        L = Math.hypot(dx, dy) || 1;
      }
      // (0.40) never into the edge of the map: along it, and back in, the way with fewer enemies
      if (L > 1e-6) {
        const A = m.ao, tx = -(a.y - A.cy), ty = a.x - A.cx;
        let lw = 0; m.eGrid.near(a.x, a.y, R.enemyR * 1.6, (e) => { lw += Math.sign((e.x - a.x) * tx + (e.y - a.y) * ty); });
        const o = offEdge(m, a.x, a.y, dx, dy, 55, lw > 0 ? -1 : 1); dx = o.x; dy = o.y; L = Math.hypot(dx, dy) || 1;
      }
      if (L > 1e-6) {
        const sp = C.squad.chaseSpeed * bm * R.speed * speedMul(m, a) * dt;
        // inside the area of operations and on dry ground (slide along water rather than wade into it)
        const c = aoClamp(m.ao, a.x + (dx / L) * sp, a.y + (dy / L) * sp, 8), nx = c.x, ny = c.y, tr0 = m.terrain;
        if (!tr0.blocked(nx, ny)) { a.x = nx; a.y = ny; }
        else if (!tr0.blocked(nx, a.y)) a.x = nx;
        else if (!tr0.blocked(a.x, ny)) a.y = ny;
      }
    }

    // the Hand Cannon: mark the target, then fire the one round (a supply pod reloads it)
    if (a.ultAim) {
      const e = a.ultAim.e;
      if (e.dead || (e.x - a.x) ** 2 + (e.y - a.y) ** 2 > (K.ult.range + 6) ** 2) a.ultAim = null;
      else if (t >= a.ultAim.at) {
        a.ultAim = null; a.ult--;
        m.stats.ults = (m.stats.ults || 0) + 1;
        fireHandCannon(m, a, e);
        bark(m, a, 'ult', '');
      }
    } else if (a.ult > 0 && t >= a.ultAt && thr && t >= (m.ultGapUntil || 0)) {      // (0.40: the squad's Hand Cannons go one at a time)
      const e = pickHandCannon(m, a, (a.retreat || frac < 0.5) && crowd >= 3);
      if (e) {
        a.ultAim = { e, at: t + K.ult.markSec }; a.ultAt = t + 3; mark(m, a, e, 'ult');
        claim(m, a, e, 'ult', K.ult.splash + 2, K.ult.markSec + K.ult.flight + 0.6);
        m.ultGapUntil = t + K.stagger.ultGap;
      }
    }
    // grenades: groups, and heavies (several to a heavy). (0.26) When it gets bad (a big crowd on one spot, a heavy close, or
    // falling back with enemies round him) he empties his pouch: every grenade, a quarter second apart.
    if (a.gren > 0 && t >= a.grenAt && thr && !a.ultAim) {
      const G = K.gren, burst = a.grenBurst > 0;
      let e = pickGrenade(m, a, burst ? a.grenLast : null);
      if (!e && burst) e = pickGrenade(m, a);
      if (e) {
        const dumping = m.vgAlive.some((o) => o !== a && o.grenBurst > 0);      // (0.40: one empties his pouch at a time)
        if (!burst && !dumping && (a.grenW >= G.dump || a.grenHeavy || (a.retreat && a.grenW >= G.group + 1)) && a.gren > 1) {
          a.grenBurst = a.gren; m.stats.grenBursts = (m.stats.grenBursts || 0) + 1;
          bark(m, a, 'grenAll', '');
        } else if (!burst) bark(m, a, 'gren', '');
        a.gren--;
        if (a.grenBurst > 0) a.grenBurst--;
        a.grenAt = t + (a.grenBurst > 0 ? G.gap : G.every);
        a.grenLast = { x: e.x, y: e.y };
        m.stats.grenades = (m.stats.grenades || 0) + 1;
        if (e.kind === 'H') mark(m, a, e, 'gren');
        claim(m, a, e, 'gren', G.splash, K.stagger.claimSec);
        throwGrenade(m, a, e);
      } else if (burst) { a.grenBurst = 0; a.grenAt = t + G.every; }      // (nothing left worth one: the rest stay in the pouch)
    }
  }
}
