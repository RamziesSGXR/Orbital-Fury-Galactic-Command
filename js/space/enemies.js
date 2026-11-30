// (GC 0.99.8) The Molt's ways in the space battle (docs/SPACE.md "Each side protects itself its own way", "The enemies"):
// spore smoke and boarding. The Talon's shields and beams need nothing here: their shields are the rules' strong shields
// (config.js SHIELDS), their beams a kind of gun (combat.js fireGun), their running the AI's (ai.js).
//
// Smoke (config.js SMOKE): every Molt ship breathes out a cloud every few seconds (through its siphon, the engine part:
// knock that out and it breathes no more), which drifts on with what is left of the
// ship's way, spreads and fades. A ship whose middle is inside a cloud is in smoke (s.smoke): nothing fires at it from past
// SMOKE.see (combat.js canBear; it may fire out), and a missile or torpedo loses its lock on it (combat.js guide).
//   b.clouds   [{ id, side, pos, vel, r0, r, age, from }]   (saved with the battle)
// Boarding (config.js BOARD): a Molt tick that reaches a hull leaves its wing and is aboard (s.boarders, a count that may be
// fractional as they die); boarders and crew (s.crew) fight it out each step; a ship whose crew is gone is taken: lost to its
// side, dark and drifting ('taken' event; s.taken). Boarders die with the ship they are on.
import { SMOKE, BOARD, FACTIONS } from './config.js';
import { rand, madd, dist2, copy } from './util.js';
import { info, engineOK } from './ships.js';
import { killShip } from './combat.js';

// a cloud from a ship (k: its size, 1 the ship's breath, more for its ability)
export function puff(b, s, k = 1, off = null) {
  const r0 = (SMOKE.r[s.cls] || 400) * k, pos = off ? madd(s.pos, off, 1) : copy(s.pos);
  b.clouds.push({ id: b.nid++, side: s.side, pos, vel: [s.vel[0] * SMOKE.drift, s.vel[1] * SMOKE.drift, s.vel[2] * SMOKE.drift], r0, r: r0, age: 0, from: s.id });
}
// the spore burst (the Molt's ability): a great cloud round the ship and a ring of smaller ones about it
export function burst(b, s) {
  puff(b, s, 1.7);
  const R = (SMOKE.r[s.cls] || 400) * 0.9;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + rand(b); puff(b, s, 0.9, [Math.cos(a) * R, (rand(b) - 0.5) * R * 0.6, Math.sin(a) * R]); }
}

export function smokeStep(b, dt) {
  for (const s of b.ships) {
    if (s.dead || s.gone || !FACTIONS[s.faction]?.smoke || (s.cls !== 'station' && !engineOK(s))) continue;     // (its siphon breathes it: knocked out, no more smoke)
    s.smT = (s.smT ?? 0) - dt; if (s.smT > 0) continue;
    s.smT = SMOKE.every * (0.85 + 0.3 * rand(b)); puff(b, s, 1);
  }
  let old = false;
  for (const c of b.clouds) {
    c.age += dt; if (c.age >= SMOKE.life) { old = true; continue; }
    c.pos = madd(c.pos, c.vel, dt); const k = 1 - 0.3 * dt; c.vel = [c.vel[0] * k, c.vel[1] * k, c.vel[2] * k];
    c.r = c.r0 * (1 + SMOKE.grow * c.age / SMOKE.life);
  }
  if (old) b.clouds = b.clouds.filter((c) => c.age < SMOKE.life);
  for (const s of b.ships) {
    if (s.dead || s.gone || !b.clouds.length) { s.smoke = false; continue; }
    let inS = false;
    for (const c of b.clouds) if (dist2(s.pos, c.pos) < c.r * c.r) { inS = true; break; }
    s.smoke = inS;
  }
}

// a tick reaches a hull: it is aboard
export function boardLand(b, c, T) {
  c.gone = true; T.boarders = (T.boarders || 0) + 1;
  b.stats.boarded[T.side] = (b.stats.boarded[T.side] || 0) + 1;
  b.events.push({ t: 'board', ship: T.id, craft: c.id, at: copy(c.pos) });
}
export function boardStep(b, dt) {
  for (const s of b.ships) {
    if (s.dead || s.gone || !(s.boarders > 0)) continue;
    const bite = BOARD.bite * s.boarders * dt, repel = BOARD.repel * s.crew * dt;
    s.crew = Math.max(0, s.crew - bite); s.boarders = Math.max(0, s.boarders - repel);
    if (s.crew <= 0) { s.taken = true; b.stats.taken[s.side] = (b.stats.taken[s.side] || 0) + 1; killShip(b, s, 'taken'); }
    else if (s.boarders < 0.05) { s.boarders = 0; b.events.push({ t: 'repelled', ship: s.id }); }
  }
}
// the ship a boarding swarm goes for: worth taking (cost), its crew already thin or fighting boarders, little point defence
// near it, not too far; a ship being boarded draws more
export function boardTarget(b, side, from, pdNear) {
  let best = null, bs = -Infinity;
  for (const S of b.ships) {
    if (S.dead || S.gone || S.side === side || !(S.crew > 0)) continue;
    const d = Math.sqrt(dist2(S.pos, from)); if (d > 15000) continue;
    const I = info(S.key), thin = 1.6 - 0.8 * S.crew / (S.crewMax || 1);
    const sc = Math.sqrt(I.cost) * thin * (S.boarders > 0 ? 1.5 : 1) / (1 + pdNear(b, S, 1200) * 0.22) / (1 + d / 6000);
    if (sc > bs) { bs = sc; best = S; }
  }
  return best;
}
