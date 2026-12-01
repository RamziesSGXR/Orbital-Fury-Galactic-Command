// (the ground fight's guide, item 7: "The Molt spread, and mutate. ... The longer they hold a world, the more its strains have
// changed (grown plates, acid, spitters, fliers), and the bodies show it: chitin half-grown over old wounds, no two quite alike")
// THE MOLT'S STRAINS. How far they have changed, 0 to 1 (m.strain): on the war map, how far the world is blighted (its blight);
// in a battle of its own, the difficulty's. Each light and medium Molt gets it as it comes (director.js): grown plates, acid in
// it, a spitter's mouth, its body a little apart from the next one's. The numbers are CONFIG.strain.
import { CONFIG as C } from '../config.js';
import { hurtAlly } from './combat.js';
import { t as tr } from '../i18n.js';

// opts: the mission's (faction, difficulty, blight: the war map's, null in a battle of its own)
export function strainOf(o) {
  if (o.faction !== 'bugs') return 0;
  if (o.blight != null) return Math.max(0, Math.min(1, +o.blight || 0));
  return Math.max(0, Math.min(1, ((o.difficulty ?? 10) - 1) / 9)) * C.strain.byLevel;
}
// one Molt (a light or a medium, the special too) as its strain has made it; its own stream (m.mrng), so nothing else changes
export function strainKit(m, e) {
  const S = C.strain, k = m.strain, r = m.mrng;
  const pl = 1 + S.plates * k * (0.4 + r.next() * 0.6);
  e.hp = e.maxHp = Math.round(e.maxHp * pl); if (pl > 1.15) e.plated = true;
  if (r.next() < S.acid.share * k) e.acid = true;
  const F = S.fly, lone = e.kind === 'L' && !e.v && !e.sub;     // (a plain light: the leapers, the shellbacks and the mediums keep their ways)
  if (lone && k > F.from && r.next() < F.share * (k - F.from) / (1 - F.from)) { e.fly = true; e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * F.hp)); e.speed *= F.speed; }
  else if (lone && r.next() < S.spit.share * k) e.spit = true;
  e.look = { s: 1 + (r.next() * 2 - 1) * S.look.size * k, c: (r.next() * 2 - 1) * S.look.tint * k };
}
// each tick (mission.js STAGES): once the team is down on a world whose Molt have changed markedly (tell or more), it is told
// what they will meet, once
export function updateStrain(m) {
  if (m.strainTold || !(m.strain >= C.strain.tell) || m.t < m.dropAt + 3) return;
  m.strainTold = true;
  const S = C.strain, k = m.strain, what = [tr('strain.plates')];
  if (S.acid.share * k >= 0.15) what.push(tr('strain.acid'));
  if (S.spit.share * k >= 0.1) what.push(tr('strain.spit'));
  if (k > S.fly.from) what.push(tr('strain.fly'));
  m.notice(tr('n.strain', { what: what.join(', ') }), 'warn');
}
// a Molt with acid in it, killed: it bursts, and what of ours is close takes it
export function acidBurst(m, e) {
  const A = C.strain.acid;
  m.aGrid.near(e.x, e.y, A.r, (a) => { if (!a.dead) hurtAlly(m, a, A.dmg, 'enemy', false, 'enemy', e.x, e.y); });
  m.emit('acid', { x: e.x, y: e.y, r: A.r });
}
// its body's cast, for the picture (a tint only darkens): one way sicklier (greener, the red and blue taken down), the other
// darker; a plated one browner on top (old chitin grown over)
export function strainTint(e) {
  const L = e.look; if (!L || !L.c) return null;
  const k = L.c, p = e.plated ? 0.14 : 0;
  const r = k >= 0 ? 1 - k * 0.3 : 1 + k, g = k >= 0 ? 1 : 1 + k * 0.9, b = k >= 0 ? 1 - k * 0.8 : 1 + k * 0.8;
  const ch = (v) => Math.round(255 * Math.max(0, Math.min(1, v))).toString(16).padStart(2, '0');
  return '#' + ch(r - p * 0.4) + ch(g - p) + ch(b - p * 1.4);
}
