// Raids: something out there probes the wire. Threat builds each day; when a raid forms, the Intelligence Office warns as
// well as the base can listen (nothing, a lookout, a comms array), and at its hour (GC 0.97) it comes as a wave, fought in
// 3D at the wall (js/base/waves.js). raidResolve below settles one on paper: a save made in the middle of a wave, or noWaves.
import { C, B } from './config.js';

export const RAID = {
  grace: 6,          // no raids before this day
  kinds: [
    { k: 'scouts', name: 'A scouting party', size: [1, 2], stage: 0 },
    { k: 'raiders', name: 'A raiding party', size: [2, 3], stage: 0 },
    { k: 'swarm', name: 'A swarm', size: [3, 4], stage: 1 },
    { k: 'assault', name: 'A full assault', size: [4, 6], stage: 2 },
  ],
  DIRS: ['north', 'east', 'south', 'west'],
  // THE WAVE CLOCK (4 December 2026; docs/FEEDBACK.md, 3 December: "rather difficult to get into", "boring"; Ramzies: "it's a
  // wave as enemies try to push in"). A base played alone and not pacified is attacked on a clock the player can see, not
  // by a threat meter rolled once a day (whose first raid waited six days: hours of play). In real seconds at 1x: the first
  // wave `first` after the Command Post is down, small and easy; then one `gap` after each wave ends, a little shorter each
  // time down to `least`. `warn`: the siren this long before. `pts`: the first waves' size in light enemies; after them a
  // wave grows a size every two. Where it comes from is known from the moment it is set (the screen shows it).
  clock: { first: 75, gap: 150, step: 8, least: 95, warn: 25, pts: [4, 6, 9] },

};
const kindOf = k => RAID.kinds.find(q => q.k === k);

export const Raids = {
  // how well the base hears it coming: 0 nothing, 1 a day's notice (lookout or patrol hut), 2 the hour, size and side (comms)
  raidIntel() { return this.has('comms') ? 2 : this.has('lookout') || this.has('patrol') ? 1 : 0; },
  // each day close: threat climbs with the charter, and sometimes turns into a raid a day or two out
  raidPlan() {
    if (this.raid || this.callIn || this.week < RAID.grace || this.noRaids || this.clockOn()) return;
    this.threat = Math.min(100, (this.threat || 0) + 5 + (this.stage || 0) * 3 + this.rng.int(8));
    if (!this.rng.chance(this.threat / 320)) return;
    const pool = RAID.kinds.filter(q => q.stage <= (this.stage || 0)), q = pool[Math.min(pool.length - 1, this.rng.int(pool.length + 1))];
    const size = q.size[0] + this.rng.int(q.size[1] - q.size[0] + 1);
    this.raid = { k: q.k, size, week: this.week + 1 + (this.rng.chance(0.5) ? 1 : 0), wt: C.WEEK * this.rng.range(0.12, 0.9), dir: this.rng.int(4) };
    this.threat *= 0.3;
    const i = this.raidIntel();
    if (i === 2) this.say('def', `Intelligence: ${q.name.toLowerCase()} is forming to the ${RAID.DIRS[this.raid.dir]}. Expected ${this.raidWhen()}. See INTELLIGENCE.`);
    else if (i === 1) this.say('def', `Intelligence: the lookouts report movement beyond the wire. Something is coming on day ${this.raid.week}.`);
    if (i) this.events.push({ t: 'raidWarn' });
  },
  raidHour(r = this.raid) { return Math.floor(((r.wt / C.WEEK + 0.25) % 1) * 24); },
  raidWhen(r = this.raid) { return `day ${r.week} at ${String(this.raidHour(r)).padStart(2, '0')}:00`; },
  // what the Intelligence tab may say about it
  raidInfo() {
    const r = this.raid, i = this.raidIntel(), base = { threat: Math.round(this.threat || 0), intel: i, strength: this.raidStrength() };
    if (!r || (!i && !r.alarm)) return base;
    const q = kindOf(r.k);
    return { ...base, known: true, day: r.week, when: i === 2 || r.alarm ? this.raidWhen(r) : `day ${r.week}`, what: i === 2 || r.alarm ? q.name : 'Movement beyond the wire', dir: i === 2 || r.alarm ? RAID.DIRS[r.dir] : null, attack: i === 2 ? this.raidAttack(r) : null, alarm: !!r.alarm };
  },
  raidAttack(r) { return 22 + r.size * 12; },
  // what the base can put against it: the wall as scored for defensibility, fighters fit for duty, and its guns
  raidStrength() {
    const f = this.fortify(), fit = this.troops.filter(t => this.trained(t) && !(t.hurt > 0) && t.state !== 'patrol').length;
    return Math.round(f.score * 0.55 + Math.min(45, fit * 1.3) + f.armed * 20 + (this.has('armory') ? 6 : 0) + Math.min(C.WORKS_MAX, f.works));     // (GC 0.64: and the field works)
  },
  // the wave clock (RAID.clock): on for a base alone that is not pacified and not in a campaign (the map sends its own)
  clockOn() { return !this.noRaids && !this.campaign && !this.callIn && !this.clockOff; },
  // real seconds at 1x as the base's own time
  realS(s) { return s * C.WEEK / 24 / C.REAL_HOUR; },
  waveClock() {
    if (this.raid || this.wave || !this.clockOn()) return;
    const K = RAID.clock, n = (this.waveN || 0) + 1, first = n === 1;
    const delay = first ? K.first : Math.max(K.least, K.gap - K.step * (n - 2));
    const pts = K.pts[n - 1], size = pts ? 1 : 1 + Math.floor((n - K.pts.length + 1) / 2);
    const k = size <= 1 ? 'scouts' : size <= 3 ? 'raiders' : size <= 4 ? 'swarm' : 'assault';
    const at = this.wt + this.realS(delay), week = this.week + Math.floor(at / C.WEEK);
    this.raid = { k, size, pts: pts || null, n, week, wt: at % C.WEEK, dir: this.rng.int(4), clock: true, set: this.t, alarm: false };
    this.events.push({ t: 'waveSet', n, dir: this.raid.dir });
  },
  // how long until the clock's wave comes, in real seconds at 1x (null: none set)
  waveIn() { const r = this.raid; if (!r || r.live) return null; return Math.max(0, ((r.week - this.week) * C.WEEK + r.wt - this.wt) / this.realS(1)); },
  // bring the clock's wave on now (the CALL IT button): a little salvage for the nerve
  waveNow() { const r = this.raid; if (!r || r.live || !r.clock) return false; const left = this.waveIn(); r.week = this.week; r.wt = this.wt; r.early = Math.round(left); return true; },
  raidStep() {
    this.waveClock();
    const r = this.raid; if (!r || r.live) return;
    const left = (r.week - this.week) * C.WEEK + r.wt - this.wt;
    if (left > 0) {
      if (!r.alarm && left < (r.clock ? this.realS(RAID.clock.warn) : C.WEEK / 12)) { r.alarm = true; const q = kindOf(r.k); this.say('def', `Intelligence: ${q.name.toLowerCase()} is near the wire to the ${RAID.DIRS[r.dir]}.`); this.events.push({ t: 'raidAlarm' }); }
      return;
    }
    if (r.clock) this.waveN = r.n;
    if (this.noWaves || !this.waveStart) this.raidResolve();     // (GC 0.97) it comes: a wave, fought in 3D (js/base/waves.js)
    else if (!r.live) { r.live = true; this.waveStart(r); }
  },
  raidResolve() {
    const r = this.raid, q = kindOf(r.k); this.raid = null;
    const silo = this.b.find(b => b.type === 'silo' && b.done && !b.off && b.nukes > 0);     // (GC 0.64) a warhead in the silo goes up first
    if (silo) silo.nukes--;
    const str = this.raidStrength() + (silo ? C.SILO.raid : 0), atk = this.raidAttack(r), margin = str - atk + this.rng.int(21) - 10, shelter = this.has('shelter');
    const fit = this.rng.shuffle(this.troops.filter(t => !(t.hurt > 0) && t.state !== 'patrol'));
    const wound = n => { const w = fit.splice(0, Math.max(0, Math.round(n * (shelter ? 0.5 : 1)))); for (const t of w) { t.hurt = C.HEAL; t.state = 'hurt'; t.job = null; t.at = null; t.gate = null; } return w.length; };
    const damage = (n, by) => { const hit = this.rng.shuffle(this.b.filter(b => b.done && !B[b.type].fixed && b.type !== 'hq')).slice(0, n); for (const b of hit) b.cond = Math.max(5, b.cond - by - this.rng.int(10)); return hit.length; };
    this.stats.raids = (this.stats.raids || 0) + 1; let out, text;
    // a relaxed builder: a raid is weather, not a siege. A good perimeter is rewarded; a poor one costs a scare, a few
    // supplies of wire and sandbags and a night's sleep. Nobody is hurt and nothing is knocked down.
    void fit; void wound; void damage;
    if (margin >= 12) {
      out = 'repelled'; const sal = r.size * 35 * (silo ? C.SILO.salvage : 1); this.earn('salvage', sal); if (silo) this.stats.nukesFired = (this.stats.nukesFired || 0) + 1; this.gain('def', 3); this.mood = Math.min(15, this.mood + 2); this.pride += 2; this.stats.raidsWon = (this.stats.raidsWon || 0) + 1;
      text = silo ? `A warhead from the Missile Silo met ${q.name.toLowerCase()} before it reached the wire. ${sal} supplies of salvage recovered. Operations standing rises.` : `${q.name} turned back at the sight of the wall. ${sal} supplies of salvage recovered. Operations standing rises.`;
    } else if (margin >= -6) {
      out = 'held'; this.gain('def', 1); this.stats.raidsWon = (this.stats.raidsWon || 0) + 1;
      text = `${q.name} tested the perimeter and left. No harm done; a watched, closed wall would have earned a commendation.`;
    } else {
      out = 'scare'; const cost = Math.round(Math.min(Math.max(0, this.supplies) * 0.03, r.size * 25)); this.spend('raid', cost); this.mood = Math.max(-15, this.mood - 1);
      const h = this.raidHour(r), when = h < 6 || h >= 21 ? 'in the night' : h < 12 ? 'in the morning' : h < 18 ? 'in broad daylight' : 'at dusk';
      text = `${q.name} wandered through the base ${when} and unsettled everyone. ${cost} supplies spent on wire and sandbags. Nobody was hurt. A closed, watched wall keeps them out (DEFENCE).`;
    }
    this.lastRaid = { out, k: r.k, week: this.week, str, atk };
    this.say('def', text); this.events.push({ t: 'raid', out, text }); this.recalc();
  },
};
