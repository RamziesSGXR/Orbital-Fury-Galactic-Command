// DEFENSIVE WAVES (GC 0.97, Ramzies' item 16: "watch and act: the enemy comes in from a side in 3D; turrets and troopers fight").
// A raid used to be settled on paper at its hour. Now, when it comes, it comes: the enemy walks in from the side the warning
// named, every one of them a body on the ground, and the base fights it where it stands.
//   - The enemy makes for the command post along the cheapest way in: round by an open gate if that is near, or straight at
//     the wall, which it batters down tile by tile. A wall's tile holds out by what it is made of (a fence little, concrete
//     more, fortified most) and half as long again on a foundation. A tile battered down is a breach until the wave is over.
//   - Defence Turrets fire on anything in reach, farther from the top of a wall. Every trooper fit to fight stands to at the
//     wall facing the attack: up on the walkway of a wall on a foundation (seeing farther, over the top) or behind it.
//   - At night the base hits what it can see: under its searchlights, floodlights and wall lamps. Outside them it fires blind.
//   - Whatever gets through goes for the buildings. The wave is over when the last of them is down or has done its damage
//     and gone. Then the engineers patch the breaches (for supplies) and the Office reports.
// (GC 0.98, Ramzies: "base shields, something that can prevent drop ships and attacks directly on top of the base") The enemy
// also comes from above: the Foundry and the Talon land troops inside the wall from dropships and shell the base from beyond
// the troopers' reach (the Rocketeer, the Bombardier); the Molt's Leapers vault the wall. A Shield Generator throws a dome
// over the base round it: a dropship coming at it is turned away to land outside, shells burst on it, a Leaper bounces off.
// Every hit drains it; it recharges from the base's power, and knocked down it is off for a few seconds and comes back weak.
// Time here is the game's own (real seconds at 1x, faster when sped up), not the slow base clock: the mode steps it each frame.
// Mixed into Sim like the raids (js/base/raids.js), `this` is the sim.
import { C, B } from './config.js';
import { WALLS, wallKindAt } from './net.js';

export const WAVE = {
  // the enemy each faction sends, as the ground fight's models: L light, M medium, H heavy
  foes: ['bugs', 'bots', 'lizards'],
  model: { bugs: 'molt', bots: 'foundry', lizards: 'talon' },
  // hp; sp tiles a second; hit what it does a second to a wall or a building; shot what it does a second to a trooper in its
  // reach (rng tiles; the bugs only up close); m its size in metres (for the 3D)
  kinds: { L: { hp: 22, sp: 1.3, hit: 2.5, shot: 1.6, rng: 4, m: 1.3 }, M: { hp: 70, sp: 0.95, hit: 7, shot: 3.5, rng: 5, m: 2.0 }, H: { hp: 220, sp: 0.6, hit: 20, shot: 7, rng: 6, m: 3.2 },
    A: { hp: 55, sp: 0.8, hit: 3, shot: 0, rng: 0, m: 2.3 },     // (GC 0.98) artillery: stands off and shells (WAVE.art)
    J: { hp: 30, sp: 1.6, hit: 3, shot: 1.6, rng: 4, m: 1.7 } },     // (GC 0.98) the Molt's Leaper: vaults the wall (WAVE.leap)
  special: { A: { bots: 'foundry_rocketeer', lizards: 'talon_bombardier' }, J: { bugs: 'molt_leaper' } },     // their models
  craft: { bots: 'drop_foundry', lizards: 'drop_talon' },     // the dropships
  // (GC 0.98) the shield: r its dome's reach in tiles, max its charge, rate what it gets back a second at full power, down the
  // seconds it is off when knocked down (it comes back at a quarter)
  shield: { r: 10, max: 520, rate: 11, down: 7 },
  drop: { first: 9, every: 13, alt: 5.5, sp: 7, cargo: ['M', 'L', 'L', 'L', 'L'], drain: 140, out: 46 },     // a dropship: when, how high, how fast, who it carries, what it takes off a shield it hits
  art: { range: 9, every: 4.2, dmg: 26, splash: 1.3, flight: 2.3, spread: 1.1, ammo: 8 },     // (ammo: shells each carries; spent, it comes on with the rest)
  maxT: 180,        // seconds before whatever is left of a wave gives up and withdraws     // a shell: reach in tiles, every so many seconds, damage, its splash, its flight
  leap: { t: 0.8, over: 1.5, drain: 30, cd: 3.5 },     // a leap over the wall: how long, how far past it, what it takes off a shield it hits, the wait to try again
  melee: 1.3,       // the bugs' reach
  bounty: { L: 4, J: 6, M: 10, A: 12, H: 25 },     // (4 December 2026) supplies of salvage each kill drops where it falls
  early: 1.5,       // (the wave clock) supplies for every second a wave was called in early
  per: 6,           // light ones to a point of the raid's size (a medium counts three, a heavy six)
  thp: 30,          // a trooper's hit points before they are wounded and carried off
  cover: { open: 1, walk: 0.35, behind: 0.15, fence: 0.7 },     // what reaches a trooper: in the open, on a walkway behind the parapet, behind the wall
  wallHp: 120,      // a tile of wall's hit points for each point of its strength (a fence 0.45 ... fortified 2.2)
  slab: 1.5,        // on a foundation it holds this much longer
  turret: { r: 7, up: 2.5, dps: 14, ammo: 0.2 },     // reach in tiles (up: more from the top of a wall), damage a second, ammunition a second of fire (15 is 75 s)
  trooper: { r: 4.5, up: 2, dps: 3.5, ground: 0.6, turn: 9 },     // behind a wall too tall to see over (not on its walkway) a trooper hits this well
  night: 0.4,       // how well the base hits what it cannot see at night
  out: 22,          // how far beyond what the base has built they come from (tiles)
  margin: 34,       // the ground the enemy's way in is worked out over, round the base
  muster: 9,        // seconds for the troopers to run to their posts
  leave: 14,        // seconds a raider that got through spends wrecking before it makes off
  patch: 1.2,       // supplies a point of wall's hit points costs to patch afterwards
  // (FOB Commander's guide, section 9 item 8: the waves, the rest; decided by the direction, the hub, 1 December 2026)
  wire: { slow: 0.45, dps: 4 },     // barbed wire (the field works' WIRE): whoever crosses it goes at this share of their pace, and is cut
  steal: 25,        // supplies each raider that gets through and away carries off from the depots
  leapLate: 3,      // the Leapers wait to come down with the first of the rest at the wall, and this many seconds after
  ruin: 1,          // a breach is left a ruin: the engineers close this many a watch (C.DAY), each for its patch's supplies
  // (the waves, the rest) our own artillery: a Mortar Pit, crewed and stocked, shells the thickest knot of the enemy in its
  // reach (`min` to `range` tiles), every so often, a shell's `ammo` from its stock
  mortar: { range: 16, min: 4, every: 4.2, dmg: 24, splash: 1.6, flight: 2.2, spread: 1.0, ammo: 0.6 },
};
const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export const Waves = {
  foe() { return this.foeK ||= WAVE.foes[((this.site?.seed ?? this.seed ?? 7) >>> 0) % 3]; },
  // the raid's size in enemies: light ones, with mediums and (from the second charter) heavies as it grows
  waveRoster(r) {
    const pts = r.pts || r.size * WAVE.per, st = this.stage || 0, out = []; let left = pts;
    const heavy = st >= 1 ? Math.floor(r.size / 3) : 0; for (let i = 0; i < heavy && left >= 6; i++) { out.push('H'); left -= 6; }
    const med = Math.min(Math.floor(left / 3 / 2), Math.floor(r.size * 0.8)); for (let i = 0; i < med; i++) { out.push('M'); left -= 3; }
    while (left-- > 0) out.push('L');
    // (GC 0.98) from above: artillery with the machines and the lizards, Leapers with the bugs
    const foe = this.foe();
    if (foe !== 'bugs' && r.size >= 3) for (let i = 0; i < Math.floor(r.size / 2); i++) out.push('A');
    if (foe === 'bugs' && r.size >= 2) for (let i = 0; i < Math.floor(r.size * 0.8); i++) out.push('J');
    return out;
  },
  // how many dropships come (the machines and the lizards; from a raid of size 3)
  waveDrops(r) { return this.foe() === 'bugs' || r.size < 3 ? 0 : 1 + Math.floor((r.size - 3) / 2); },
  // ---------------------------------------------------------------- (GC 0.98) the shields
  // the shield up over a point, if any
  // (piece 5; Ramzies: "Turrets walls and towers are unclear how they're placed and work") what a defence reaches, as rings
  // on the ground round (x, z): [{ x, z, r, col, what }]. b: the building, when it stands (a turret on the wall reaches further)
  reachOf(type, x, z, b = null) {
    const out = [], R = (r, col, what) => out.push({ x, z, r, col, what });
    if (type === 'turret') { const up = b ? this.mounted?.(b) : this.mountAt?.(type, Math.floor(x), Math.floor(z)); R(WAVE.turret.r + (up ? WAVE.turret.up : 0), '#ff5a3a', up ? 'its reach, from the wall' : 'its reach (more from on the wall)'); }
    else if (type === 'mortar') { R(WAVE.mortar.range, '#ff8a3a', 'its reach'); R(WAVE.mortar.min, '#8a8a8a', 'too close to shell'); }
    else if (type === 'flood') R(9, '#ffe066', 'lit at night: the base hits what it can see');
    else if (type === 'shield') R(WAVE.shield.r, '#4fb4ff', 'the dome');
    else if (type === 'lookout') R(B.lookout.watch || 9, '#7cf07a', 'the wall it watches');
    return out;
  },
  // why a gun is not firing, or null. A wave or not: it says what it would be short of
  silentWhy(b) {
    const d = B[b.type]; if (!d || !['turret', 'mortar'].includes(b.type)) return null;
    if (!b.done) return 'not finished: the engineers are still building it';
    if (b.off) return 'switched off';
    if (!(b.stock?.ammo > 0)) return 'no ammunition: trucks bring it from the depots';
    if (d.crew && (b.crew || 0) < 1) return 'no crew';
    if (b.dark) return 'no power: it stands on bare ground';
    return null;
  },
  shieldAt(x, z) { for (const sh of this.wave?.shields || []) if (sh.ch > 0 && (x - sh.x) ** 2 + (z - sh.z) ** 2 <= sh.r * sh.r) return sh; return null; },
  hitShield(sh, dmg, x, z, k) {
    const w = this.wave; sh.ch -= dmg; sh.flash = w.t; w.absorbed += dmg; w.booms.push({ k, x, z, sh: sh.id });
    if (sh.ch <= 0) { sh.ch = 0; sh.down = WAVE.shield.down; this.events.push({ t: 'shieldDown', id: sh.id }); this.say('def', 'The shield is down! It is coming back up.'); }
  },
  // where a dropship would put its troops down: open ground inside the wall near the command post (or near it, with no wall)
  dropSpot() {
    const w = this.wave, N = this.N, [gx, gz] = w.goal, cand = [];
    for (let z = gz - 14; z <= gz + 14; z++) for (let x = gx - 14; x <= gx + 14; x++) {
      if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1) continue; const i = z * N + x, d = Math.hypot(x - gx, z - gz);
      if (this.walls[i] || this.occ[i] || this.roads[i] || this.terr?.[i] === 1 || this.terr?.[i] === 2) continue;
      if (this.open ? d >= 4 && d <= 11 : this.wallIn?.[i]) cand.push([x + 0.5, z + 0.5]);
    }
    return cand.length ? cand[this.rng.int(cand.length)] : [gx + 5.5, gz + 0.5];
  },
  // turned away by a shield: the nearest open ground along the way back that is out from under every shield and outside the wall
  dropAway(d, sh) {
    const N = this.N, ux = d.x - sh.x, uz = d.z - sh.z, L = Math.hypot(ux, uz) || 1;
    for (let r = sh.r + 1; r < sh.r + 30; r += 0.5) {
      const x = sh.x + ux / L * r, z = sh.z + uz / L * r, tx = Math.floor(x), tz = Math.floor(z), i = tz * N + tx;
      if (tx < 1 || tz < 1 || tx >= N - 1 || tz >= N - 1) break;
      if (this.shieldAt(x, z) || this.wallIn?.[i] || this.walls[i] || this.occ[i] || this.terr?.[i] === 1 || this.terr?.[i] === 2) continue;
      return [x, z];
    }
    return [d.sx, d.sz];
  },
  // a wall tile's hit points when whole
  wallMax(i) { const k = wallKindAt(this, i); if (!k) return 0; const x = i % this.N, z = (i - x) / this.N; return WALLS[k].str * WAVE.wallHp * (this.wallOnSlab?.(x, z) ? WAVE.slab : 1); },
  wallHpAt(i) { const w = this.wave; return w?.hp.has(i) ? w.hp.get(i) : this.wallMax(i); },
  // ---------------------------------------------------------------- it begins
  waveStart(r) {
    const N = this.N, W0 = this.win(), m = WAVE.margin, W = [Math.max(1, W0[0] - m), Math.max(1, W0[1] - m), Math.min(N - 1, W0[2] + m), Math.min(N - 1, W0[3] + m)];
    const hq = this.b.find(b => b.type === 'hq'), goal = hq ? [hq.x + Math.floor(hq.w / 2), hq.z + Math.floor(hq.d / 2)] : [N >> 1, N >> 1];
    // (a yaw is as the people's: atan2(dx, dz), a model facing +z)
    const w = this.wave = { r, W, goal, foes: [], hp: new Map(), breach: new Set(), t: 0, fieldT: 0, nid: 1, posts: new Map(), thp: new Map(), shots: [], dead: 0, through: 0, hits: 0, wallLost: 0, wounded: 0,
      shields: [], drops: [], shells: [], booms: [], absorbed: 0, turned: 0, landed: 0, wire: this.worksTiles ? this.worksTiles(['wire']) : new Set(), cut: 0 };     // (GC 0.98: booms are drained by the view; the wire's tiles)
    // (the waves, the rest) the breaches left from the last wave are open still
    for (const i of this.ruins || []) if (this.walls[i] === 1) { w.breach.add(i); w.hp.set(i, 0); }
    // (GC 0.98) the shields up when it comes: as charged as the power they get
    for (const b of this.b) if (b.type === 'shield' && b.done && !b.off) { const S = WAVE.shield, pw = Math.max(0, Math.min(1, this.work?.(b) ?? 1)); if (pw < 0.05) continue; w.shields.push({ id: b.id, x: b.x + b.w / 2, z: b.z + b.d / 2, r: S.r, max: S.max, ch: S.max * pw, pw, down: 0, flash: -9 }); }
    // where they come from: beyond what the base has built (its wall and its buildings), on the side named, in a few groups
    let x0 = goal[0], z0 = goal[1], x1 = goal[0] + 1, z1 = goal[1] + 1;
    const grow0 = (x, z, w2 = 1, d2 = 1) => { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + w2); z1 = Math.max(z1, z + d2); };
    for (const b of this.b) if (b.type !== 'slab') grow0(b.x, b.z, b.w, b.d);
    for (let z = W0[1]; z < W0[3]; z++) for (let x = W0[0], i = z * N + x; x < W0[2]; x++, i++) if (this.walls[i] === 1) grow0(x, z);
    const roster = this.waveRoster(r), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, side = r.dir;     // 0 north, 1 east, 2 south, 3 west
    const halfW = Math.max(6, Math.min(18, ((side % 2 ? z1 - z0 : x1 - x0) / 2) * 0.7)), groups = Math.max(1, Math.min(4, Math.ceil(roster.length / 7)));
    const gc = Array.from({ length: groups }, () => (this.rng.next() * 2 - 1) * halfW);
    roster.forEach((k, n) => {
      const g = n % groups, along = gc[g] + (this.rng.next() * 2 - 1) * 2.5, back = WAVE.out + this.rng.next() * 4 + g * 3;
      let x = side === 1 ? x1 + back : side === 3 ? x0 - back : cx + along, z = side === 0 ? z0 - back : side === 2 ? z1 + back : cz + along;
      x = Math.max(W[0] + 1, Math.min(W[2] - 2, x)); z = Math.max(W[1] + 1, Math.min(W[3] - 2, z));
      // (the waves, the rest) a Leaper, the fastest, holds back to come over the wall as the rest reach it, not ahead of them
      const K = WAVE.kinds[k], late = k === 'J' ? back * (1 / WAVE.kinds.L.sp - 1 / K.sp) + WAVE.leapLate : 0;
      w.foes.push({ id: w.nid++, k, x, z, hp: K.hp, max: K.hp, st: 'move', yaw: 0, at: null, cd: 0, wreck: 0, seed: this.rng.next() * 6.28, delay: g * 4 + this.rng.next() * 1.5 + late });
    });
    // (GC 0.98.2) a warhead in the Missile Silo meets the wave as it forms: its biggest group, before it moves
    { const silo = this.b.find(b => b.type === 'silo' && b.done && !b.off && b.nukes > 0);
      if (silo && w.foes.length) { silo.nukes--; this.stats.nukesFired = (this.stats.nukesFired || 0) + 1;
        const cnt = new Array(groups).fill(0); w.foes.forEach((f, n) => cnt[n % groups]++); const g = cnt.indexOf(Math.max(...cnt));
        let hit = 0, hx = 0, hz = 0; w.foes.forEach((f, n) => { if (n % groups !== g) return; f.st = 'dead'; f.hp = 0; f.deadT = 0; w.dead++; hit++; hx += f.x; hz += f.z; });
        if (hit) { w.booms.push({ k: 'nuke', x: hx / hit, z: hz / hit, sh: null }); w.nuked = hit; this.events.push({ t: 'siloFired', n: hit }); } } }
    // the ground the way in is worked out over: round the wall, the enemy and the command post, not the whole section
    { let bx0 = goal[0], bz0 = goal[1], bx1 = goal[0], bz1 = goal[1]; const grow = (x, z) => { bx0 = Math.min(bx0, x); bz0 = Math.min(bz0, z); bx1 = Math.max(bx1, x); bz1 = Math.max(bz1, z); };
      for (const f of w.foes) grow(Math.floor(f.x), Math.floor(f.z));
      for (let z = W[1]; z < W[3]; z++) for (let x = W[0], i = z * N + x; x < W[2]; x++, i++) if (this.walls[i] === 1) grow(x, z);
      const p = 14; w.W = [Math.max(W[0], bx0 - p), Math.max(W[1], bz0 - p), Math.min(W[2], bx1 + p + 1), Math.min(W[3], bz1 + p + 1)]; }
    // (GC 0.98) the dropships, each with its troops aboard (counted in the wave from the start, drawn once they are down)
    for (let i = 0, n = this.waveDrops(r); i < n; i++) {
      const along = (this.rng.next() * 2 - 1) * halfW, back = WAVE.drop.out;
      const sx = side === 1 ? x1 + back : side === 3 ? x0 - back : cx + along, sz = side === 0 ? z0 - back : side === 2 ? z1 + back : cz + along;
      const d = { id: i + 1, at: WAVE.drop.first + i * WAVE.drop.every, ph: 'wait', sx, sz, x: sx, z: sz, y: WAVE.drop.alt, tx: 0, tz: 0, yaw: 0, cargo: [], div: false, t: 0 };
      for (const k of WAVE.drop.cargo) { const K = WAVE.kinds[k], f = { id: w.nid++, k, x: sx, z: sz, hp: K.hp, max: K.hp, st: 'aboard', yaw: 0, at: null, cd: 0, wreck: 0, seed: this.rng.next() * 6.28, delay: 0, drop: d.id }; w.foes.push(f); d.cargo.push(f.id); }
      w.drops.push(d);
    }
    this.waveField();
    this.wavePosts();
    this.stats.waves = (this.stats.waves || 0) + 1;
    this.events.push({ t: 'waveStart', n: w.foes.length, dir: r.dir, foe: this.foe() });
    this.say('def', `Stand to! ${w.foes.length} ${this.foe() === 'bugs' ? 'bugs' : this.foe() === 'bots' ? 'war machines' : 'lizards'} from the ${['north', 'east', 'south', 'west'][r.dir]}${w.drops.length ? `, ${w.drops.length} dropship${w.drops.length > 1 ? 's' : ''} with them` : ''}.`);
  },
  // the cheapest way in to the command post from every tile round the base (a Dijkstra out from the goal): open ground costs
  // its length; a wall costs its hit points over what a raider does to it a second (the time to batter through); a building
  // or rock is a long way round; water cannot be crossed
  waveField() {
    const w = this.wave, N = this.N, [X0, Z0, X1, Z1] = w.W, WW = X1 - X0, H = Z1 - Z0, n = WW * H;
    const dist = w.dist = new Float64Array(n).fill(1e9);     // (64-bit: a 32-bit table rounds, settles a tile twice and the copies multiply)
    // what each tile costs to cross, worked out once (walls by their hit points left)
    const cost = w.cost ||= new Float32Array(n);
    for (let z = Z0, k = 0; z < Z1; z++) for (let x = X0, i = z * N + x; x < X1; x++, i++, k++) {
      let c = 1;
      if (this.walls[i] === 1 && !w.breach.has(i)) c = 1 + this.wallHpAt(i) / 12;
      else if (this.occ[i]) c = 14;
      else { const t = this.terr?.[i]; if (t === 1) c = 1e9; else if (t === 2) c = 30; }     // (water; rock; the drop off a raised foundation)
      cost[k] = c;
    }
    // a binary heap on typed arrays (grown as needed)
    let cap = 1 << 16, hd = new Float64Array(cap), hk = new Int32Array(cap), hn = 0;
    const push = (d, k) => {
      if (hn === cap) { cap *= 2; const d2 = new Float64Array(cap), k2 = new Int32Array(cap); d2.set(hd); k2.set(hk); hd = d2; hk = k2; }
      let j = hn++; while (j) { const p = (j - 1) >> 1; if (hd[p] <= d) break; hd[j] = hd[p]; hk[j] = hk[p]; j = p; } hd[j] = d; hk[j] = k;
    };
    const [gx, gz] = w.goal, g = (gz - Z0) * WW + gx - X0; if (g < 0 || g >= n) return; dist[g] = 0; push(0, g);
    while (hn) {
      const d = hd[0], k = hk[0], ld = hd[--hn], lk = hk[hn];
      { let j = 0; for (;;) { const l = 2 * j + 1; if (l >= hn) break; const m = l + 1 < hn && hd[l + 1] < hd[l] ? l + 1 : l; if (hd[m] >= ld) break; hd[j] = hd[m]; hk[j] = hk[m]; j = m; } hd[j] = ld; hk[j] = lk; }
      if (d > dist[k]) continue;
      const x = k % WW, z = (k - x) / WW;
      for (let e = 0; e < 8; e++) {
        const [dx, dz, L] = N8[e], nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= WW || nz >= H) continue;
        const nk = nz * WW + nx;
        if (dx && dz && (cost[z * WW + nx] > 2 || cost[nz * WW + x] > 2)) continue;     // (no squeezing between two wall tiles on the diagonal)
        const c = cost[nk]; if (c >= 1e9) continue;
        const nd = d + c * L; if (nd < dist[nk]) { dist[nk] = nd; push(nd, nk); }
      }
    }
  },
  distAt(x, z) { const w = this.wave, [X0, Z0, X1, Z1] = w.W; x = Math.floor(x); z = Math.floor(z); if (x < X0 || z < Z0 || x >= X1 || z >= Z1) return 1e9; return w.dist[(z - Z0) * (X1 - X0) + x - X0]; },
  // posts: every trooper fit to fight takes a place at the wall facing the attack, nearest first; on the walkway where the wall
  // stands on a foundation. With no wall they form a line before the command post.
  wavePosts() {
    const w = this.wave, N = this.N, fit = this.troops.filter(t => this.trained(t) && !(t.hurt > 0) && t.state !== 'patrol' && t.state !== 'sweep');
    w.posts.clear(); if (!fit.length) return;
    const ex = w.foes.reduce((a, f) => a + f.x, 0) / w.foes.length, ez = w.foes.reduce((a, f) => a + f.z, 0) / w.foes.length, [X0, Z0, X1, Z1] = w.W, cand = [];
    for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
      const i = z * N + x; if (this.walls[i] !== 1) continue;
      // the side of the tile away from the enemy, on open ground inside
      let best = null; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (z + dz) * N + x + dx; if (!this.wallIn?.[j] || this.walls[j] || this.occ[j]) continue; const away = Math.hypot(x + dx - ex, z + dz - ez) - Math.hypot(x - ex, z - ez); if (away > 0 && (!best || away > best.away)) best = { dx, dz, away }; }
      if (best) cand.push({ i, x, z, dx: best.dx, dz: best.dz, d: Math.hypot(x + 0.5 - ex, z + 0.5 - ez), up: !!this.wallOnSlab?.(x, z) && wallKindAt(this, i) !== 'fence' });     // (a fence has no walkway)
    }
    cand.sort((a, b) => a.d - b.d);
    const taken = [];
    for (const c of cand) { if (taken.length >= fit.length) break; if (taken.some(o => Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 2)) continue; taken.push(c); }     // (a trooper every other tile)
    if (!taken.length) {     // no wall facing them: a line before the command post
      const [gx, gz] = w.goal, a = Math.atan2(ez - gz, ex - gx);
      fit.forEach((t, n) => { const s = (n - (fit.length - 1) / 2) * 1.1; w.posts.set(t.id, { x: gx + 0.5 + Math.cos(a) * 4 - Math.sin(a) * s, z: gz + 0.5 + Math.sin(a) * 4 + Math.cos(a) * s, fx: ex, fz: ez, up: 0, wall: false, eta: WAVE.muster + n * 0.4 }); });
      return;
    }
    fit.forEach((t, n) => {
      const c = taken[n % taken.length], k = wallKindAt(this, c.i), D = WALLS[k].d * (c.up ? 1.15 : 1), H = WALLS[k].h * (c.up ? 1.3 : 1), off = c.up ? D / 2 + 0.22 : D / 2 + 0.35, extra = n >= taken.length ? 0.45 : 0;
      w.posts.set(t.id, { x: c.x + 0.5 + c.dx * (off + extra), z: c.z + 0.5 + c.dz * (off + extra), fx: c.x + 0.5 - c.dx * 6, fz: c.z + 0.5 - c.dz * 6, up: c.up && !extra ? Math.max(0.35, H - 0.42) : 0, wall: true, onWalk: c.up && !extra, eta: WAVE.muster + n * 0.4, fence: k === 'fence' });
    });
  },
  // what the base can see at night: within reach of a searchlight (the corner towers and the Floodlight Towers), a floodlight's
  // pool, or a wall lamp
  waveLit(x, z) {
    const h = this.time?.hour ?? 12; if (h >= 6 && h < 19.5) return true;
    const w = this.wave; if (!w.lights) {
      w.lights = [];
      for (const b of this.b) if (b.done && b.type === 'flood') w.lights.push([b.x + 0.5, b.z + 0.5, 9]);
      const N = this.N, [X0, Z0, X1, Z1] = w.W;
      for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) if (this.walls[z * N + x] === 1 && (x + z) % 4 === 0) w.lights.push([x + 0.5, z + 0.5, 2.2]);
      for (const n of this.net.nodes) { const segs = this.net.segs.filter(s => WALLS[s.k] && s.k !== 'fence' && (s.a === n.id || s.b === n.id)); if (segs.length && segs.length !== 2) w.lights.push([n.x, n.z, 9]); }     // (a tower stands where the wall turns or ends)
    }
    return w.lights.some(([lx, lz, r]) => (lx - x) ** 2 + (lz - z) ** 2 <= r * r);
  },
  // ---------------------------------------------------------------- each step of it
  waveStep(dt) {
    const w = this.wave; if (!w) return; w.t += dt; w.shots.length = 0; if (w.booms.length > 120) w.booms.splice(0, w.booms.length - 120);     // (the view drains booms; headless nobody does)
    const N = this.N, live = w.foes.filter(f => f.st !== 'dead' && f.st !== 'gone' && f.st !== 'aboard');
    if ((w.fieldT -= dt) <= 0) { w.fieldT = 6; this.waveField(); }     // (again at once when the wall is breached)
    // (GC 0.98) the shields get their charge back from the grid; one knocked down is off for a while, then comes back weak
    for (const sh of w.shields) {
      const sb = this.byId(sh.id), on = sb && sb.done && !sb.off;     // (GC 0.98.2)
      if (!on) { if (!sh.off) { sh.off = true; sh.ch = 0; sh.down = Infinity; this.events.push({ t: 'shieldDown', id: sh.id }); } continue; }
      if (sh.off) { sh.off = false; sh.down = WAVE.shield.down; }
      if (sh.down > 0) { sh.down -= dt; if (sh.down <= 0) { sh.down = 0; sh.ch = sh.max * 0.25; this.events.push({ t: 'shieldUp', id: sh.id }); } }
      else sh.ch = Math.min(sh.max, sh.ch + WAVE.shield.rate * sh.pw * dt);
    }
    this.waveDropsStep(dt);
    this.waveShells(dt);
    // the enemy
    for (const f of live) {
      if (f.delay > 0) { f.delay -= dt; continue; }
      const K = WAVE.kinds[f.k]; f.cd = Math.max(0, (f.cd || 0) - dt);
      // (the waves, the rest) on the wire: slowed, and cut
      const onWire = f.st !== 'leap' && f.st !== 'wreck' && w.wire.size && w.wire.has(Math.floor(f.z) * N + Math.floor(f.x)), sp = K.sp * (onWire ? WAVE.wire.slow : 1);
      if (onWire) { f.hp -= WAVE.wire.dps * dt; w.cut += WAVE.wire.dps * dt; if (f.hp <= 0) { f.st = 'dead'; f.deadT = w.t; w.dead++; continue; } }
      if (f.st === 'leap') {     // (GC 0.98) over the wall, in an arc
        const L = f.lp; L.t = Math.min(1, L.t + dt / WAVE.leap.t); f.x = L.x0 + (L.x1 - L.x0) * L.t; f.z = L.z0 + (L.z1 - L.z0) * L.t; f.air = Math.sin(Math.PI * L.t);
        if (L.t >= 1) { f.st = 'move'; f.air = 0; w.leapt = (w.leapt || 0) + 1; }
        continue;
      }
      if (f.k === 'A' && !f.in && (f.shells ?? 0) < WAVE.art.ammo) {     // (GC 0.98) artillery stands off and shells whatever it can reach
        const tg = this.artTarget(f);
        if (tg) {
          f.st = 'atk'; f.yaw = Math.atan2(tg[0] - f.x, tg[1] - f.z);
          if (f.cd <= 0) { const A = WAVE.art, sp = A.spread; f.cd = A.every * (0.8 + this.rng.next() * 0.4); f.shells = (f.shells || 0) + 1; w.shells.push({ x0: f.x, z0: f.z, x1: tg[0] + (this.rng.next() * 2 - 1) * sp, z1: tg[1] + (this.rng.next() * 2 - 1) * sp, t0: w.t, T: A.flight, src: f.id }); }
          continue;
        }
      }
      if (f.st === 'wreck') {     // through: at a building, tearing at it
        const b = this.byId(f.at); f.wreck -= dt;
        if (b && b.done) { b.cond = Math.max(5, b.cond - K.hit * dt * 0.12); w.hits += K.hit * dt; b.hit = true; }     // (hit: it smokes, and burns when badly hurt, js/base/wave3d.js)
        if (f.wreck <= 0 || !b) { f.st = 'gone'; w.through++; }
        continue;
      }
      // inside the wall (or by the command post): find a building to wreck
      const tx = Math.floor(f.x), tz = Math.floor(f.z), here = tz * N + tx;
      if (f.in || (this.wallIn?.[here] && !this.walls[here]) || Math.hypot(f.x - w.goal[0] - 0.5, f.z - w.goal[1] - 0.5) < 3.5) {
        f.in = true;     // (once in, it stays in: on a tile's edge it went back and forth)
        const b = this.b.filter(o => o.done && o.type !== 'slab' && !B[o.type].fixed).sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z))[0];
        if (b && Math.hypot(b.x + b.w / 2 - f.x, b.z + b.d / 2 - f.z) < Math.max(b.w, b.d) / 2 + 0.8) { f.st = 'wreck'; f.at = b.id; f.wreck = WAVE.leave; f.yaw = Math.atan2(b.x + b.w / 2 - f.x, b.z + b.d / 2 - f.z); continue; }
        if (b) { this.waveWalk(f, b.x + b.w / 2, b.z + b.d / 2, sp * dt); continue; }
        f.st = 'gone'; w.through++; continue;
      }
      // the way in: down the field to the cheapest neighbour
      let best = null, bd = this.distAt(f.x, f.z);
      for (const [dx, dz] of N8) { const d = this.distAt(tx + dx + 0.5, tz + dz + 0.5); if (d < bd) { bd = d; best = [tx + dx, tz + dz]; } }
      if (!best) { const [gx, gz] = w.goal; this.waveWalk(f, gx + 0.5, gz + 0.5, sp * dt); f.st = 'move'; continue; }     // (nowhere cheaper: straight for the goal)
      const j = best[1] * N + best[0];
      if (this.walls[j] === 1 && !w.breach.has(j)) {     // the wall: batter it
        const near = Math.hypot(best[0] + 0.5 - f.x, best[1] + 0.5 - f.z);
        if (near > 1.05) { this.waveWalk(f, best[0] + 0.5, best[1] + 0.5, sp * dt); continue; }
        f.st = 'atk'; f.at = j; f.yaw = Math.atan2(best[0] + 0.5 - f.x, best[1] + 0.5 - f.z);
        if (f.k === 'J' && f.cd <= 0) {     // (GC 0.98) a Leaper vaults it, unless a shield is over where it would come down
          const ux = best[0] + 0.5 - f.x, uz = best[1] + 0.5 - f.z, L = Math.hypot(ux, uz) || 1, lx = best[0] + 0.5 + ux / L * WAVE.leap.over, lz = best[1] + 0.5 + uz / L * WAVE.leap.over, li = Math.floor(lz) * N + Math.floor(lx);
          const sh = this.shieldAt(lx, lz);
          if (sh) { this.hitShield(sh, WAVE.leap.drain, lx, lz, 'leap'); f.hp -= 8; f.cd = WAVE.leap.cd; if (f.hp <= 0) { f.st = 'dead'; w.dead++; } continue; }
          if (!this.walls[li] && !this.occ[li] && this.terr?.[li] !== 1) { f.st = 'leap'; f.lp = { x0: f.x, z0: f.z, x1: lx, z1: lz, t: 0 }; f.yaw = Math.atan2(ux, uz); continue; }
          f.cd = WAVE.leap.cd;
        }
        const hp = this.wallHpAt(j) - K.hit * dt; w.hp.set(j, hp); w.wallLost += K.hit * dt;
        if (hp <= 0) { w.breach.add(j); w.hp.set(j, 0); w.fieldT = 0; this.events.push({ t: 'breach', i: j }); this.roadsV = (this.roadsV || 0) + 1; if (w.breach.size === 1) this.say('def', 'The wall is breached! They are coming through.'); }
        continue;
      }
      f.st = 'move'; f.at = null;
      this.waveWalk(f, best[0] + 0.5 + Math.sin(f.seed * 3.1) * 0.45, best[1] + 0.5 + Math.cos(f.seed * 2.3) * 0.45, sp * dt);
    }
    // they keep apart a little (a crowd, not a file): each is pushed off any other closer than its size
    for (let a = 0; a < live.length; a++) { const f = live[a]; if (f.delay > 0 || f.st === 'dead') continue; const ra = WAVE.kinds[f.k].m * 0.16;
      for (let b = a + 1; b < live.length; b++) { const g = live[b]; if (g.delay > 0 || g.st === 'dead') continue; const dx = g.x - f.x, dz = g.z - f.z, d = Math.hypot(dx, dz), R = ra + WAVE.kinds[g.k].m * 0.16;
        if (d < R && d > 1e-4 && f.st !== 'atk' && g.st !== 'atk') { const p = (R - d) * 0.5 * Math.min(1, dt * 8), ux = dx / d, uz = dz / d; f.x -= ux * p; f.z -= uz * p; g.x += ux * p; g.z += uz * p; } } }     // (not off one battering or firing: a walker behind it stuck there)
    // the enemy fights back: each hits the nearest trooper in its reach (the bugs only up close); the wall is cover
    for (const id of [...w.posts.keys()]) { const t = this.troop(id); if (!t || t.state === 'patrol') w.posts.delete(id); }     // (GC 0.98.3) shipped or sent on patrol mid-wave: off the wall (they kept firing, and were shot and counted wounded)
    const ranged = this.foe() !== 'bugs';
    for (const f of live) {
      if (f.delay > 0 || f.st === 'dead' || f.st === 'gone' || f.st === 'wreck' || f.st === 'leap' || f.k === 'A') continue;
      const K = WAVE.kinds[f.k], R = ranged ? K.rng : WAVE.melee; let best = null, bd = R * R;
      for (const [id, p] of w.posts) { if (w.t < p.eta * 0.6) continue; const d = (p.x - f.x) ** 2 + (p.z - f.z) ** 2; if (d < bd) { bd = d; best = id; } }
      if (best == null) continue;
      const p = w.posts.get(best), cov = !p.wall ? WAVE.cover.open : p.onWalk ? WAVE.cover.walk : p.fence ? WAVE.cover.fence : WAVE.cover.behind;
      const hp = (w.thp.get(best) ?? WAVE.thp) - K.shot * dt * cov; w.thp.set(best, hp); w.shots.push({ src: 'f' + f.id, sx: f.x, sz: f.z, tx: p.x, tz: p.z, foe: true });
      if (!ranged && f.st === 'move') f.yaw = Math.atan2(p.x - f.x, p.z - f.z);
      if (hp <= 0) {
        const t = this.troop(best); w.posts.delete(best); w.wounded++;
        if (t) { t.hurt = C.HEAL * (this.has('shelter') ? 0.5 : 1); t.state = 'hurt'; t.job = null; t.at = null; t.gate = null; this.events.push({ t: 'wounded', id: best }); this.say('def', `${t.name} is down and carried back to the aid post.`); }
      }
    }
    // the base fires
    const targets = live.filter(f => f.st !== 'gone' && f.st !== 'dead' && !(f.delay > 0) && !(f.st === 'leap' && f.air > 0.5));
    if (targets.length) {
      const inside = f => { const i = Math.floor(f.z) * N + Math.floor(f.x); return f.st === 'wreck' || (this.wallIn?.[i] && !this.walls[i]); };
      const fire = (sx, sz, r, dps, src, mul = 1, turn = 0) => {     // turn: the reach a trooper turns round to, for what is already inside
        let t = null, td = 1e9; for (const f of targets) { if (f.hp <= 0) continue; const d = (f.x - sx) ** 2 + (f.z - sz) ** 2, R = turn && inside(f) ? turn : r; if (d < R * R && d < td) { td = d; t = f; } }
        if (!t) return null;
        const hit = dps * dt * mul * (this.waveLit(t.x, t.z) ? 1 : WAVE.night);
        t.hp -= hit; w.shots.push({ src, sx, sz, f: t.id });
        if (t.hp <= 0) { t.st = 'dead'; t.deadT = w.t; w.dead++; }
        return t;
      };
      for (const b of this.b) {
        if (b.type !== 'turret' || !b.done || b.off) continue;
        if (!(b.stock?.ammo > 0)) continue;     // (GC 0.98.3) dry, a turret is a sculpture (it fired on no ammunition; dark, it still runs at 30% on its own cells)
        const up = this.mounted?.(b), T = WAVE.turret, f = fire(b.x + 0.5, b.z + 0.5, T.r + (up ? T.up : 0), T.dps * Math.max(0.3, Math.min(1, this.work?.(b) ?? 1)), 'b' + b.id);
        if (f) { b.aim = Math.atan2(f.x - b.x - 0.5, f.z - b.z - 0.5); b.stock.ammo = Math.max(0, b.stock.ammo - T.ammo * dt);
          if (b.stock.ammo <= 0 && !w.dry) { w.dry = true; this.say('def', 'A turret has run dry. It is now an expensive lamp post. Ammunition to the wall.'); } }
      }
      // (the waves, the rest) our own artillery: each Mortar Pit at the thickest knot of the enemy in its reach
      for (const b of this.b) {
        if (b.type !== 'mortar' || !b.done || b.off || !(b.stock?.ammo > 0) || ((b.cd = (b.cd || 0) - dt) > 0)) continue;
        const M = WAVE.mortar, bx = b.x + b.w / 2, bz = b.z + b.d / 2; let best = null, bn = 0;
        for (const f of targets) { if (f.hp <= 0) continue; const d = Math.hypot(f.x - bx, f.z - bz); if (d > M.range || d < M.min) continue; let n = 0; for (const g of targets) if (g.hp > 0 && Math.hypot(g.x - f.x, g.z - f.z) <= M.splash) n++; if (n > bn) { bn = n; best = f; } }
        if (!best) continue;
        b.cd = M.every * (0.85 + this.rng.next() * 0.3) / Math.max(0.3, Math.min(1, this.work?.(b) ?? 1)); b.stock.ammo = Math.max(0, b.stock.ammo - M.ammo);
        w.shells.push({ x0: bx, z0: bz, x1: best.x + (this.rng.next() * 2 - 1) * M.spread, z1: best.z + (this.rng.next() * 2 - 1) * M.spread, t0: w.t, T: M.flight, src: 'b' + b.id, ours: true });
        b.aim = Math.atan2(best.x - bx, best.z - bz);
      }
      // (piece 4) a staffed Armory: the troopers on the wall hit a quarter harder
      const arm = this.b.some(b => b.type === 'armory' && b.done && !b.off && (b.crew || 0) > 0) ? 1.25 : 1;
      for (const [id, p] of w.posts) {
        const t = this.troop(id); if (!t || t.hurt > 0 || w.t < p.eta) continue;     // (until they have run to their posts)
        const T = WAVE.trooper; fire(p.x, p.z, T.r + (p.onWalk ? T.up : 0), T.dps * arm, 't' + id, p.wall && !p.onWalk && !p.fence ? T.ground : 1, T.turn);     // (a fence is seen through)
      }
    }
    if (w.t > WAVE.maxT) for (const f of w.foes) if (f.st !== 'dead' && f.st !== 'gone' && f.st !== 'aboard') { f.st = 'gone'; w.fled = (w.fled || 0) + 1; }     // (what is left gives up)
    // (4 December 2026, quick to the fun) every kill pays a little salvage where it fell, Kingdom Rush style: holding the
    // wall is how a base grows, and the player sees it
    for (const f of w.foes) if (f.st === 'dead' && !f.paid) { f.paid = true; const sup = WAVE.bounty[f.k] || 2; this.earn('salvage', sup); w.bounty = (w.bounty || 0) + sup; this.events.push({ t: 'kill', x: f.x, z: f.z, k: f.k, sup }); }
    if (!w.foes.some(f => f.st !== 'dead' && f.st !== 'gone' && !(f.st === 'aboard' && w.t > WAVE.maxT))) this.waveEnd();
  },
  // (GC 0.98) what a gun out there can reach: a building, or a trooper at their post (now and then)
  artTarget(f) {
    const R = WAVE.art.range, R2 = R * R, w = this.wave; let best = null, bd = R2;
    for (const b of this.b) { if (!b.done || b.type === 'slab') continue; const x = b.x + b.w / 2, z = b.z + b.d / 2, d = (x - f.x) ** 2 + (z - f.z) ** 2; if (d < bd) { bd = d; best = [x, z]; } }
    if (this.rng.next() < 0.35 || !best) for (const p of w.posts.values()) { const d = (p.x - f.x) ** 2 + (p.z - f.z) ** 2; if (d < R2) return [p.x, p.z]; }
    return best;
  },
  // (GC 0.98) each shell lands at the end of its flight: on a shield over where it falls, or in the base, its splash hurting
  // buildings, the wall and troopers at their posts (less behind cover)
  waveShells() {
    const w = this.wave, A = WAVE.art, N = this.N;
    for (let k = w.shells.length - 1; k >= 0; k--) {
      const s = w.shells[k]; if (w.t < s.t0 + s.T) continue; w.shells.splice(k, 1);
      if (s.ours) {     // (a shell of ours: on the enemy, not on us)
        const M = WAVE.mortar; w.booms.push({ k: 'shell', x: s.x1, z: s.z1, sh: null }); w.mortared = (w.mortared || 0) + 1;
        for (const f of w.foes) { if (f.st === 'dead' || f.st === 'gone' || f.st === 'aboard' || f.delay > 0 || (f.st === 'leap' && f.air > 0.5)) continue; const d = Math.hypot(f.x - s.x1, f.z - s.z1); if (d > M.splash) continue;
          f.hp -= M.dmg * (1 - d / M.splash * 0.5); if (f.hp <= 0) { f.st = 'dead'; f.deadT = w.t; w.dead++; w.byMortar = (w.byMortar || 0) + 1; } }
        continue;
      }
      const sh = this.shieldAt(s.x1, s.z1); if (sh) { this.hitShield(sh, A.dmg, s.x1, s.z1, 'shell'); continue; }
      w.booms.push({ k: 'shell', x: s.x1, z: s.z1, sh: null }); w.shelled = (w.shelled || 0) + 1;
      for (const b of this.b) { if (!b.done || b.type === 'slab') continue; const dx = Math.max(b.x - s.x1, 0, s.x1 - b.x - b.w), dz = Math.max(b.z - s.z1, 0, s.z1 - b.z - b.d); if (dx * dx + dz * dz <= A.splash * A.splash) { b.cond = Math.max(5, b.cond - A.dmg * 0.12); w.hits += A.dmg; } }
      for (const [id, p] of w.posts) { const d = Math.hypot(p.x - s.x1, p.z - s.z1); if (d > A.splash) continue; const cov = !p.wall ? 1 : p.onWalk ? 0.7 : 0.45, hp = (w.thp.get(id) ?? WAVE.thp) - A.dmg * 0.7 * cov * (1 - d / A.splash * 0.5); w.thp.set(id, hp);
        if (hp <= 0) { const t = this.troop(id); w.posts.delete(id); w.wounded++; if (t) { t.hurt = C.HEAL * (this.has('shelter') ? 0.5 : 1); t.state = 'hurt'; t.job = null; t.at = null; t.gate = null; this.events.push({ t: 'wounded', id }); this.say('def', `${t.name} is hit by a shell and carried back to the aid post.`); } } }
      for (let z = Math.floor(s.z1 - A.splash); z <= s.z1 + A.splash; z++) for (let x = Math.floor(s.x1 - A.splash); x <= s.x1 + A.splash; x++) {
        const i = z * N + x; if (this.walls[i] !== 1 || w.breach.has(i) || Math.hypot(x + 0.5 - s.x1, z + 0.5 - s.z1) > A.splash) continue;
        const hp = this.wallHpAt(i) - A.dmg * 0.5; w.hp.set(i, hp); if (hp <= 0) { w.breach.add(i); w.hp.set(i, 0); w.fieldT = 0; this.events.push({ t: 'breach', i }); this.roadsV = (this.roadsV || 0) + 1; }
      }
    }
  },
  // (GC 0.98) the dropships: in from the side the wave came from, high, to a spot inside the wall; a shield over that spot turns
  // one away at its edge (and is drained), and it comes down outside instead; it lands, puts its troops out and leaves
  waveDropsStep(dt) {
    const w = this.wave, D = WAVE.drop;
    for (const d of w.drops) {
      if (d.ph === 'gone') continue; d.t += dt;
      if (d.ph === 'wait') { if (w.t >= d.at) { d.ph = 'in'; [d.tx, d.tz] = this.dropSpot(); } continue; }
      if (d.ph === 'in') {
        if (!d.div) { const sh = this.shieldAt(d.tx, d.tz); if (sh && Math.hypot(d.x - sh.x, d.z - sh.z) <= sh.r + 1.5) { this.hitShield(sh, D.drain, d.x, d.z, 'drop'); d.div = true; w.turned++; [d.tx, d.tz] = this.dropAway(d, sh); if (w.turned === 1) this.say('def', 'The shield turned a dropship away! It is coming down outside the wall.'); } }
        const dx = d.tx - d.x, dz = d.tz - d.z, L = Math.hypot(dx, dz); d.yaw = Math.atan2(dx, dz);
        if (L < 0.3) { d.ph = 'land'; continue; }
        const s = Math.min(L, D.sp * dt * Math.min(1, 0.35 + L / 8)); d.x += dx / L * s; d.z += dz / L * s;
        continue;
      }
      if (d.ph === 'land') { d.y = Math.max(0.15, d.y - dt * 3.2); if (d.y <= 0.15) { d.ph = 'unload'; d.u = 0; w.landed++; this.events.push({ t: 'dropLand', x: d.x, z: d.z, inside: !d.div }); if (!d.div) this.say('def', 'A dropship is down inside the wall!'); } continue; }
      if (d.ph === 'unload') {
        d.u += dt; const n = Math.min(d.cargo.length, Math.floor(d.u / 0.4) + 1);
        for (let i = 0; i < n; i++) { const f = w.foes.find(o => o.id === d.cargo[i]); if (f && f.st === 'aboard') { const a = i / d.cargo.length * Math.PI * 2 + d.yaw; f.st = 'move'; f.x = d.x + Math.sin(a) * 0.9; f.z = d.z + Math.cos(a) * 0.9; f.yaw = a; } }
        if (d.u > d.cargo.length * 0.4 + 1) d.ph = 'out';
        continue;
      }
      if (d.ph === 'out') { d.y += dt * 3; const dx = d.sx - d.x, dz = d.sz - d.z, L = Math.hypot(dx, dz); d.yaw = Math.atan2(dx, dz); if (d.y > D.alt * 0.6 && L > 0.5) { const s = Math.min(L, D.sp * dt); d.x += dx / L * s; d.z += dz / L * s; } if (L < 1 || d.y > D.alt * 3) d.ph = 'gone'; }
    }
  },
  waveWalk(f, tx, tz, step) {
    const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz); if (d < 1e-4) return;
    const s = Math.min(d, step); f.x += dx / d * s; f.z += dz / d * s; f.yaw = Math.atan2(dx, dz); f.st = f.st === 'atk' ? 'move' : f.st;
  },
  // (the waves, the rest) the engineers close the breaches a wave left, one a watch, for supplies; a breach whose wall was
  // taken down is no longer one
  ruinsStep(dt) {
    if (!this.ruins || !this.ruins.length || this.wave) return;
    this.ruins = this.ruins.filter((i) => this.walls[i] === 1); if (!this.ruins.length) return;
    if ((this.ruinT = (this.ruinT || 0) + dt) < C.DAY / WAVE.ruin) return;
    const i = this.ruins[0], cost = Math.round(this.wallMax(i) * WAVE.patch);
    if (this.supplies < cost) return;     // (it waits for supplies)
    this.ruinT = 0; this.ruins.shift(); this.spend('raid', cost); this.roadsV = (this.roadsV || 0) + 1;
    this.events.push({ t: 'ruinClosed', i, left: this.ruins.length });
    if (!this.ruins.length) this.say('def', 'The last breach in the wall is closed.');
  },
  // ---------------------------------------------------------------- it is over
  waveEnd() {
    const w = this.wave, r = w.r, total = w.foes.length; this.wave = null; this.raid = null;
    // the battered wall is patched by the engineers, for supplies; (the waves, the rest) a breach is left a ruin, closed later
    let lost = 0; for (const [i, hp] of w.hp) if (!w.breach.has(i)) lost += Math.max(0, this.wallMax(i) - hp);
    this.ruins = [...new Set([...(this.ruins || []), ...[...w.breach].filter((i) => this.walls[i] === 1)])];
    const patch = Math.round(lost * WAVE.patch); if (patch) this.spend('raid', Math.min(patch, Math.max(0, this.supplies)));
    const through = w.through, killed = w.dead;
    const early = r.early ? Math.round(r.early * WAVE.early) : 0; if (early) this.earn('salvage', early);     // (the wave clock: called in early)
    // (the waves, the rest) each that got through and away carried off what it could from the depots
    const stolen = through ? Math.round(Math.min(Math.max(0, this.supplies), through * WAVE.steal)) : 0; if (stolen) this.spend('raid', stolen);
    let out, text;
    const shelter = this.has('shelter');
    if (!through) {
      out = 'repelled'; const sal = r.size * 35; this.earn('salvage', sal); this.gain('def', 3); this.mood = Math.min(15, this.mood + 2); this.pride += 2; this.stats.raidsWon = (this.stats.raidsWon || 0) + 1;
      text = `The wave is broken: ${w.fled ? `${killed} of ${total}` : `all ${total}`} killed at the wall${w.breach.size ? `, though it was breached in ${w.breach.size} place${w.breach.size > 1 ? 's' : ''}` : ''}. ${sal} supplies of salvage recovered${patch ? `; ${patch} spent patching the wall` : ''}. Operations standing rises.`;
    } else if (through <= Math.ceil(total / 3)) {     // (GC 0.98: a third, not a quarter: dropships inside a good wall should not alone make it a rout)
      out = 'held'; this.gain('def', 1); this.stats.raidsWon = (this.stats.raidsWon || 0) + 1;
      text = `The wave is beaten off: ${killed} of ${total} killed, ${through} got in and wrecked what they could before they ran${patch ? `; ${patch} supplies spent patching the wall` : ''}. Damaged buildings need repair.`;
    } else {
      out = 'overrun'; this.mood = Math.max(-15, this.mood - 3); this.gain('def', -2);
      const fit = this.rng.shuffle(this.troops.filter(t => !(t.hurt > 0) && t.state !== 'patrol')), n = Math.min(fit.length, Math.round(through / 4 * (shelter ? 0.5 : 1)));
      for (const t of fit.slice(0, n)) { t.hurt = C.HEAL; t.state = 'hurt'; t.job = null; t.at = null; t.gate = null; }
      text = `The base was overrun: ${through} of ${total} got inside and tore into the buildings${n ? `; ${n} trooper${n > 1 ? 's' : ''} wounded` : ''}. A closed wall, turrets on it and troopers on its walkway hold them off (DEFENCE).`;
    }
    if (stolen) text += ` They carried off ${stolen} supplies from the depots.`;
    if (this.ruins.length) text += ` ${this.ruins.length} breach${this.ruins.length > 1 ? 'es are' : ' is'} left in the wall: the engineers close one a watch.`;
    if (w.cut >= 20) text += ' The wire cut them up on the way in.';
    if (w.byMortar) text += ` The mortars killed ${w.byMortar} before they reached the wall.`;
    if (w.wounded) text += ` ${w.wounded} trooper${w.wounded > 1 ? 's were' : ' was'} wounded at the wall.`;
    if (w.fled) text += ` ${w.fled} withdrew when the attack stalled.`;
    if (w.turned) text += ` The shield turned ${w.turned} dropship${w.turned > 1 ? 's' : ''} away.`;
    else if (w.landed && w.drops.some(d => !d.div)) text += ` Dropships landed inside the wall: a Shield Generator keeps them out.`;
    if (w.absorbed) text += ` It took ${Math.round(w.absorbed)} points of fire.`;
    this.lastRaid = { out, k: r.k, wn: r.n || 0, bounty: w.bounty || 0, early, week: this.week, n: total, killed, through, breaches: w.breach.size, patch, stolen, cut: Math.round(w.cut), mortared: w.mortared || 0, byMortar: w.byMortar || 0, wounded: w.wounded, drops: w.drops.length, turned: w.turned, absorbed: Math.round(w.absorbed), shelled: w.shelled || 0, leapt: w.leapt || 0 };
    { const short = out === 'repelled' ? `Wave broken: ${killed} of ${total} killed.` : out === 'held' ? `Wave beaten off: ${through} got in. Repair what they hit.` : `Overrun: ${through} got inside.`; this.say('def', short); }     // (4 December 2026: one line on the feed, the whole account in the report)
    this.events.push({ t: 'raid', out, text, wave: true }); this.events.push({ t: 'waveEnd', out, n: r.n || 0, killed, total, bounty: (w.bounty || 0) + early + (out === 'repelled' ? r.size * 35 : 0), x: w.goal[0], z: w.goal[1] }); this.roadsV = (this.roadsV || 0) + 1; this.recalc();
  },
};
