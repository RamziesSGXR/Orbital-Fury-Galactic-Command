// The space battle's AI, for any side with ai: true. Every K.aiThink seconds it gives each of its ships and wings an
// order, the same orders a player gives: targets by what each class counters (big ships go for torpedo ships and
// carriers, missile ships for what has little point defence, corvettes screen the big ships against craft and
// missiles), focus fire, keep each class at its range, flank with the fast ships, aim at engines or the gun most
// dangerous to it when the target is worth crippling, use abilities, and pull back below the faction's retreatAt share of
// the fleet's value (the Foundry never does). It reacts a little late and not always the best way: a fair fight, not a
// perfect one. (GC 0.99.8) Each enemy its own way: the Talon break off when a ship's shield runs low and come back when it
// is up again (hit and run), and leave when they are losing; the Molt close to fight inside their smoke, breathe a burst of
// spores going in, and send their boarders at the ships best to take. Anything hidden in smoke is shot at last.
import { SHIPS, CRAFT, WEAPONS, FACTIONS, SMOKE, BATTLE } from './config.js';
import { rand, sub, norm, dist, dist2 } from './util.js';
import { K, info, partWorld, gunLive, bestStance, worth, wdps, isBomber, engineOK, hangars, shieldDef, shieldUp, shielded } from './ships.js';
import { strikeTarget, softest, pdNear } from './craft.js';
import { boardTarget } from './enemies.js';

// how much a class wants each class of target (its counters)
const PREF = {
  corvette:  { corvette: 1.3, frigate: 1.1, destroyer: 0.8, cruiser: 0.45, battleship: 0.35, carrier: 0.7, transport: 1.1, station: 0.45 },     // (GC 0.99.5) a station: the big ships lay siege to it
  frigate:   { corvette: 0.6, frigate: 1.0, destroyer: 1.15, cruiser: 1.1, battleship: 1.1, carrier: 1.3, transport: 1.2, station: 1.2 },
  destroyer: { corvette: 0.4, frigate: 0.8, destroyer: 1.0, cruiser: 1.35, battleship: 1.5, carrier: 1.45, transport: 1.2, station: 1.5 },
  cruiser:   { corvette: 0.6, frigate: 1.0, destroyer: 1.3, cruiser: 1.1, battleship: 1.2, carrier: 1.3, transport: 1.0, station: 1.7 },
  battleship: { corvette: 0.5, frigate: 0.9, destroyer: 1.2, cruiser: 1.4, battleship: 1.3, carrier: 1.35, transport: 1.0, station: 1.8 },     // (GC 0.99.13) its heavy guns for the big ships
  carrier:   { corvette: 1, frigate: 1, destroyer: 1, cruiser: 1, battleship: 1, carrier: 1, transport: 1 },
  transport: { corvette: 1, frigate: 1, destroyer: 1, cruiser: 1, battleship: 1, carrier: 1, transport: 1 },
};
const pdOf = (S) => { let n = 0; for (const g of S.guns) if (g.w === 'pd' && gunLive(S, g)) n++; return n; };
const centroid = (list) => { const c = [0, 0, 0]; for (const s of list) { c[0] += s.pos[0]; c[1] += s.pos[1]; c[2] += s.pos[2]; } return [c[0] / list.length, c[1] / list.length, c[2] / list.length]; };

// (GC 0.99.9) cover: the far side of a big wreck (wrecks.js) from the enemy's middle, big enough to hide the ship, the nearest
// within reach; null if there is none
export function coverSpot(b, s, ec, within = 3500) {
  const L = b._cover; if (!L || !L.length) return null; const R = info(s.key).R; let best = null, bd = within;
  for (const o of L) {
    if (o.r < R * 0.6) continue;
    const away = norm(sub(o.c, ec), [0, 0, 1]), k = o.r + R + 80, spot = [o.c[0] + away[0] * k, o.c[1] + away[1] * k, o.c[2] + away[2] * k];
    const d = dist(spot, s.pos); if (d < bd) { bd = d; best = spot; }
  }
  return best;
}
function toCover(b, s, spot, ec) {
  const fresh = !s.order || s.order.k !== 'move' || dist(s.order.to, spot) > 300;
  if (fresh) { b.order([s.id], { k: 'move', to: spot, face: norm(sub(ec, spot), s.fwd) }); if (!s.inCover) b.events.push({ t: 'cover', ship: s.id, at: spot.slice() }); }
  s.inCover = true; s.stance = 'away';
}
export function aiStep(b, side) {
  const S = b.sides[side], mine = [], foes = [];
  for (const s of b.ships) if (!s.dead && !s.gone) (s.side === side ? mine : foes).push(s);
  if (!mine.length || !foes.length) return;
  // pull back when the fleet is worth less than its faction's retreatAt share of what it came with
  // (and only when it is losing: what the enemy has left is worth more)
  const value = mine.reduce((a, s) => a + worth(s), 0), theirs = foes.reduce((a, s) => a + worth(s), 0);
  if (S.retreatAt > 0 && S.jump == null && value < S.retreatAt * S.value0 && theirs > value) b.pullBack(side);
  // (GC 0.99.9) and when the fight has gone quiet: nothing of ours has landed a hit for BATTLE.quiet seconds since we first did
  // (a station we cannot hurt, an enemy that will not come out), we go; a side with a station of its own stays, and those who
  // never run (the Foundry, the Molt: retreatAt 0) do not
  if (S.retreatAt > 0 && S.jump == null && S.hitT != null && b.t - S.hitT > BATTLE.quiet && !mine.some((s) => s.cls === 'station')) b.pullBack(side);
  // (DIRECTION.md: battles stay two to six minutes, BATTLE.length) and with the battle's length run out (its jump done by
  // length.max), a side that can run and has not finished it goes home with what it has; a side with a station there stays, and
  // those who never run (the Foundry, the Molt) are pressing in (below) to finish it
  if (S.retreatAt > 0 && S.jump == null && b.t >= BATTLE.length.max - BATTLE.jump - K.aiThink && !mine.some((s) => s.cls === 'station')) b.pullBack(side);
  const jumping = S.jump != null;
  // (DIRECTION.md: battles stay two to six minutes, BATTLE.length) the end game: past BATTLE.length.press, or with the fight
  // decided (worth BATTLE.decided times the enemy), the line closes in to finish it; and a side that never runs (the Foundry,
  // the Molt), beaten so, closes for one last blow. The last of a fleet was being hunted at long range for minutes.
  const press = !jumping && (b.t > BATTLE.length.press || value > BATTLE.decided * theirs || (S.retreatAt === 0 && theirs > BATTLE.decided * value));
  // the line: armed ships other than carriers, transports and the corvettes that screen them; the rest keep behind it.
  // With no line left, the corvettes and carriers fight it out themselves.
  const armed = (s) => s.guns.some((g) => WEAPONS[g.w].kind !== 'pd' && gunLive(s, g));
  const front = mine.filter((s) => armed(s) && s.cls !== 'carrier' && s.cls !== 'transport' && s.cls !== 'corvette');
  const fc = centroid(front.length ? front : mine), ec = centroid(foes), toward = norm(sub(ec, fc), [0, 0, side === 'a' ? 1 : -1]);
  // what threatens each of ours: enemy craft near it, guided shots coming at it
  const threat = new Map(), craftNear = new Map();
  for (const c of b.craft) {
    if (c.dead || c.side === side || c.state === 'docked') continue;
    let best = null, bd = 3000 * 3000; for (const s of mine) { const d = dist2(s.pos, c.pos); if (d < bd) { bd = d; best = s; } }
    if (best) { threat.set(best.id, (threat.get(best.id) || 0) + (isBomber(c.key) ? 2 : 1)); craftNear.set(best.id, (craftNear.get(best.id) || 0) + 1); }
  }
  for (const sh of b.shots) if (!sh.dead && sh.side !== side && sh.kind !== 'shell' && sh.target != null) threat.set(sh.target, (threat.get(sh.target) || 0) + (sh.kind === 'torpedo' ? 3 : 1));
  const focus = new Map(), escorts = new Map();
  for (const s of mine) if (s.order && s.order.k === 'attack') focus.set(s.order.target, (focus.get(s.order.target) || 0) + 1);
  // the big ships the corvettes screen
  const bigs = mine.filter((s) => info(s.key).big || s.cls === 'transport');
  let k = 0;
  const runs = FACTIONS[S.faction]?.shields === 'strong';
  for (const s of mine) {
    const I = info(s.key), gun = armed(s);
    // (GC 0.99.8) the Talon: a ship whose shield is low breaks off, away from the enemy, until it is back
    if (runs && s.shieldMax > 0 && s.cls !== 'station') {
      const up = shieldUp(s);
      if (up && s.shield < 0.3 * s.shieldMax && s.hull > 0.12 * s.hullMax) s.run = true;
      if (s.run && (!up || s.shield > 0.85 * s.shieldMax)) s.run = false;
      if (s.run && !jumping) {
        const cv = coverSpot(b, s, ec); if (cv) { toCover(b, s, cv, ec); continue; }     // (GC 0.99.9) behind a wreck, if there is one near, to recharge
        const away = norm(sub(s.pos, ec), [0, 0, side === 'a' ? -1 : 1]), want = [s.pos[0] + away[0] * 3200, s.pos[1] + away[1] * 1200 + 300, s.pos[2] + away[2] * 3200];
        if (!s.order || s.order.k !== 'move' || dist(s.order.to, want) > 1200) b.order([s.id], { k: 'move', to: want });
        s.stance = 'away'; continue;
      }
    }
    // (GC 0.99.9) badly hurt and under fire: behind a wreck, if one is near (not those who never run: the Foundry, the Molt; not in the end game)
    if (S.retreatAt > 0 && !jumping && !press && s.cls !== 'platform' && s.hull < 0.35 * s.hullMax && s.hurt > 0.01 * s.hullMax) { const cv = coverSpot(b, s, ec, 2500); if (cv) { toCover(b, s, cv, ec); continue; } }
    s.inCover = false;
    if ((s.cls === 'carrier' || s.cls === 'transport' || !gun) && !front.length && (!gun || s.cls === 'transport')) {
      // nothing in front of it and nothing to fight with: it holds where it is
      if (!s.order || s.order.k !== 'hold') b.order([s.id], { k: 'hold' });
      ability(b, s, side, threat, foes);
      continue;
    }
    if ((s.cls === 'carrier' || s.cls === 'transport' || !gun) && front.length) {
      // keep back (carriers, transports, and ships whose guns are all down): behind the front line's middle, away from
      // the enemy, spread out a little. (A carrier with no front line left fights with its own guns, below.)
      const r = norm([toward[2], 0, -toward[0]], [1, 0, 0]), off = ((k++ % 3) - 1) * 700;
      const want = [fc[0] - toward[0] * 2600 + r[0] * off, fc[1] - toward[1] * 2600 + 200, fc[2] - toward[2] * 2600 + r[2] * off];
      if (!s.order || s.order.k !== 'move' || dist(s.order.to, want) > 900) b.order([s.id], { k: 'move', to: want, face: toward });
      s.stance = 'away';
      ability(b, s, side, threat, foes);
      continue;
    }
    // (GC 0.99.8) corvettes screen while there is anything near to screen against; with the enemy all far off, they go hunting
    const near = (B) => foes.some((F) => dist2(F.pos, B.pos) < 9000 * 9000) || (threat.get(B.id) || 0) > 0;
    if (s.cls === 'corvette' && bigs.length && front.length && bigs.some(near)) {
      // screen the big ship most threatened (or worth most), shared out among the corvettes
      let E = null, es = -Infinity;
      for (const B of bigs) { const sc = (1 + (threat.get(B.id) || 0)) * Math.sqrt(SHIPS[B.key].cost) / (1 + (escorts.get(B.id) || 0) * 1.5) / (1 + dist(B.pos, s.pos) / 6000); if (sc > es) { es = sc; E = B; } }
      escorts.set(E.id, (escorts.get(E.id) || 0) + 1);
      if (!s.order || s.order.k !== 'escort' || s.order.target !== E.id) b.order([s.id], { k: 'escort', target: E.id });
      s.stance = 'close';
      ability(b, s, side, threat, foes, E);
      continue;
    }
    // the rest: a target by what this class counters
    let T = null, ts = -Infinity; const cur = s.order && s.order.k === 'attack' ? s.order.target : null, missiles = I.byW.missile || 0;
    for (const F of foes) {
      const FI = info(F.key), d = dist(F.pos, s.pos);
      let sc = (PREF[s.cls]?.[F.cls] ?? 1) * Math.sqrt(FI.cost / 500) * (1.7 - 0.7 * F.hull / F.hullMax) / (1 + d / 4500);
      if (d > I.longest) sc /= 1 + (d - I.longest) / 1200;              // what it can reach soon first
      sc *= 1 + 0.22 * Math.min(3, focus.get(F.id) || 0);
      if (F.smoke && d > SMOKE.see) sc *= 0.35;                       // (hidden in smoke: what can be seen first)
      if (F.run) sc *= 1.15;                                          // (a Talon breaking off: pin it, keep its shield down)
      if (shielded(b, F)) sc *= 0.05;                                 // (GC 0.99.9) a pylon inside a shield that holds: last
      if (missiles > 0.5 * I.dps) sc /= 1 + 0.12 * pdOf(F);              // missiles: where the point defence is thin
      if (F.id === cur) sc *= 1.3;
      sc *= 0.88 + 0.24 * rand(b);
      if (sc > ts) { ts = sc; T = F; }
    }
    if (!T) continue;
    const fast = SHIPS[s.key].speed >= 1.3 * SHIPS[T.key].speed && (s.cls === 'destroyer' || s.cls === 'corvette') && engineOK(s);
    const flank = fast && !jumping && (info(T.key).big || SHIPS[T.key].armour.rating >= 0.45);
    const part = choosePart(b, s, T);
    if (!s.order || s.order.k !== 'attack' || s.order.target !== T.id || s.order.part !== part || !!s.order.flank !== flank) {
      if (cur !== T.id) { focus.set(T.id, (focus.get(T.id) || 0) + 1); if (cur != null) focus.set(cur, Math.max(0, (focus.get(cur) || 1) - 1)); }
      b.order([s.id], { k: 'attack', target: T.id, part: part ?? undefined, flank });
    }
    s.stance = jumping ? 'away' : flank || (press && s.cls !== 'carrier') ? 'close' : s.cls === 'carrier' ? 'range' : T.smoke && dist(T.pos, s.pos) > SMOKE.see * 0.9 ? 'close' : bestStance(s.key);     // (hidden in smoke: go in to fire into it)
    ability(b, s, side, threat, foes);
  }
  // the wings
  const wFoes = b.craft.filter((c) => !c.dead && c.side !== side && c.state !== 'docked');
  let dw = 0;
  for (const w of b.wings) {
    if (w.side !== side || !w.n) continue;
    if (jumping) { if (!w.order || w.order.k !== 'hold') b.order([w.id], { k: 'hold' }); continue; }
    const CD = CRAFT[w.key], car = b.get(w.carrier), from = car && !car.dead ? car.pos : w.ctr;
    if (CD.board) {     // (GC 0.99.8) boarders: at the ship best to take, and on it till it is taken or they are gone
      const cur = w.order && w.order.k === 'attack' ? b.get(w.order.target) : null;
      if (cur && !cur.dead && !cur.gone && rand(b) < 0.85) continue;
      const T = boardTarget(b, side, from, pdNear); if (T) b.order([w.id], { k: 'attack', target: T.id });
      continue;
    }
    if (isBomber(w.key)) {
      const cur = w.order && w.order.k === 'attack' ? b.get(w.order.target) : null;
      if (cur && !cur.dead && !cur.gone && rand(b) < 0.85) continue;          // stay on a strike once it is going
      const T = strikeTarget(b, side, from); if (T) b.order([w.id], { k: 'attack', target: T.id });
      continue;
    }
    // fighters and drones: guard the ship most threatened by craft (or the carrier); drones that are not needed for
    // that go for the softest ship
    let E = null, es = 0;
    for (const s of mine) { const t = craftNear.get(s.id) || 0, sc = t * Math.sqrt(SHIPS[s.key].cost); if (sc > es) { es = sc; E = s; } }
    // a hunter of ships goes for one its cannon can hurt (not behind a shield that stops them), every other wing, or all
    // of them when there is nothing of the enemy's flying
    const hunter = CD.hunts.includes('ship'), T = hunter ? softest(b, side, from, CD.gun) : null;
    if (T && worthStrafing(T, CD.gun) && (dw++ % 2 === 1 || !E || !wFoes.length)) {
      const cur = w.order && w.order.k === 'attack' ? b.get(w.order.target) : null;
      if (cur && !cur.dead && !cur.gone && worthStrafing(cur, CD.gun) && rand(b) < 0.8) continue;
      b.order([w.id], { k: 'attack', target: T.id });
      continue;
    }
    const G = E || (car && !car.dead ? car : bigs[0] || mine[0]);
    if (!w.order || w.order.k !== 'escort' || w.order.target !== G.id) b.order([w.id], { k: 'escort', target: G.id });
  }
}

function worthStrafing(S, gun) {
  const sd = shieldDef(S); return !(sd && WEAPONS[gun].pen < sd.stops && S.shield > 0.15 * S.shieldMax && shieldUp(S));
}

// the part to aim at, when the target is worth crippling: a carrier's hangar, a fast ship's engine, or the gun most
// dangerous to us; sticky per target, and not always
function choosePart(b, s, T) {
  if (!info(T.key).big || !T.parts.length) return null;
  if (s.aiPart && s.aiPart.t === T.id) { const p = s.aiPart.p; return p != null && T.parts[p] && T.parts[p].alive && T.hull / T.hullMax > 0.3 ? p : null; }
  let p = null;
  if (T.hull / T.hullMax > 0.4 && rand(b) < 0.7) {
    const hs = hangars(T);
    if (T.cls === 'carrier' && hs.length && b.wings.some((w) => w.carrier === T.id && w.n > 0)) {
      let bd = Infinity; for (const h of hs) { const d = dist2(partWorld(T, h), s.pos); if (d < bd) { bd = d; p = h; } }
    } else {
      const eng = T.parts.findIndex((x) => x.kind === 'engine' && x.alive);
      const fastT = SHIPS[T.key].speed > 0.9 * SHIPS[s.key].speed || T.cls === 'destroyer';
      // the gun part most dangerous to us: its damage a second, if we are in its reach
      let gp = null, gd = 0; const d = dist(T.pos, s.pos);
      for (const g of T.guns) {
        if (g.part < 0 || !T.parts[g.part].alive) continue; const W = WEAPONS[g.w]; if (W.kind === 'pd') continue;
        const x = wdps(g.w) * (W.pen + 0.3) * (d < W.range * 1.2 ? 1 : 0.3); if (x > gd) { gd = x; gp = g.part; }
      }
      p = fastT && eng >= 0 ? eng : gp != null ? gp : eng >= 0 ? eng : null;
    }
  }
  s.aiPart = { t: T.id, p };
  return p;
}

// abilities, when they are worth their cooldown
function ability(b, s, side, threat, foes, guard) {
  const a = s.ability; if (!a.key || a.cd > 0 || rand(b) < 0.25) return;      // (it is not always on the ball)
  const T = b.abilityTarget(s);
  switch (a.key) {
    case 'pdBoost': { const t = (threat.get(s.id) || 0) + (guard ? threat.get(guard.id) || 0 : 0); if (t >= 4) b.useAbility(s); break; }
    case 'salvo': if (T) b.useAbility(s, T); break;
    case 'torpSpread': if (T && info(T.key).big) b.useAbility(s, T); break;
    case 'overcharge': if (T) b.useAbility(s, T); break;
    case 'mainBattery': if (T && info(T.key).big) b.useAbility(s, T); break;     // (the main battery for a big ship)
    case 'flank': { const o = s.order; if (o && o.k === 'attack') { const A = b.get(o.target); if (A && dist(A.pos, s.pos) > 4500) b.useAbility(s); } else if (b.sides[side].jump != null) b.useAbility(s); break; }
    case 'brace': if (s.hurt > 0.05 * s.hullMax || (threat.get(s.id) || 0) >= 4) b.useAbility(s); break;
    case 'spores': { if (s.hurt > 0.03 * s.hullMax || (!s.smoke && T && dist(T.pos, s.pos) < 5500)) b.useAbility(s); break; }     // (the Molt: going in, or hurt)
    case 'strike': case 'swarm': {
      const out = b.wings.filter((w) => w.carrier === s.id && w.n > 0 && w.st === 'out').length;
      if (out >= 2) { const X = a.key === 'swarm' ? softest(b, side, s.pos) : strikeTarget(b, side, s.pos); if (X) b.useAbility(s, X); }
      break;
    }
  }
}
