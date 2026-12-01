// The land (0.16). A base sits on a section of a planet: GRID x GRID parcels of PARCEL x PARCEL tiles. The Bureau never
// grants the ring of parcels round the edge, so 441 of the 529 can be held. The dropship lands on the section, the
// 3 x 3 parcels round the landing zone are yours, and more are bought one at a time next to what you hold, up to the
// charter's allowance.
import { C, B, LAND, SCRUB } from './config.js';
import { GROUND } from './site.js';

const P = LAND.PARCEL, G = LAND.GRID;
// the Command Post's footprint, turned
const postDims = (rot) => (rot % 2 ? [B.hq.d, B.hq.w] : [B.hq.w, B.hq.d]);

export const Land = {
  pIdx(px, pz) { return pz * G + px; },
  parcelAt(x, z) { return [Math.floor(x / P), Math.floor(z / P)]; },
  grantable(px, pz) { return px >= 1 && pz >= 1 && px < G - 1 && pz < G - 1; },
  owns(px, pz) { return px >= 0 && pz >= 0 && px < G && pz < G && this.own[pz * G + px] === 1; },
  // is a tile inside the ground the Bureau has granted?
  ownedTile(x, z) {
    if (x < 0 || z < 0 || x >= this.N || z >= this.N) return false;
    return this.own[Math.floor(z / P) * G + Math.floor(x / P)] === 1;
  },
  held() { let n = 0; for (const v of this.own) n += v; return n; },
  allowance() { return C.STAGES[this.stage || 0].parcels ?? 441; },
  // the square that holds every parcel you own, in tiles [x0, z0, x1, z1): for loops that only need to look there
  ownBounds() {
    let x0 = G, z0 = G, x1 = -1, z1 = -1;
    for (let pz = 0; pz < G; pz++) for (let px = 0; px < G; px++) if (this.own[pz * G + px]) { x0 = Math.min(x0, px); z0 = Math.min(z0, pz); x1 = Math.max(x1, px); z1 = Math.max(z1, pz); }
    if (x1 < 0) return [0, 0, 0, 0];
    return [x0 * P, z0 * P, (x1 + 1) * P, (z1 + 1) * P];
  },
  // the part of the map that matters to the simulation: everything you hold and a margin round it (arrivals walk in
  // across the margin). Loops that used to cover the whole map cover this
  win(m = 40) {
    const k = (this.ownV || 0) + ':' + m; if (this._winK === k) return this._win;
    const N = this.N, [x0, z0, x1, z1] = this.ownBounds();
    this._win = x1 > x0 ? [Math.max(0, x0 - m), Math.max(0, z0 - m), Math.min(N, x1 + m), Math.min(N, z1 + m)] : [0, 0, N, N]; this._winK = k;
    return this._win;
  },
  touches(px, pz) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.owns(px + dx, pz + dz)); },
  // what is on a parcel: tiles of each ground kind, scrub, and how much of it a base could use
  parcelInfo(px, pz) {
    const N = this.N, cnt = [0, 0, 0, 0, 0]; let scrub = 0;
    for (let z = pz * P; z < pz * P + P; z++) for (let x = px * P; x < px * P + P; x++) { const i = z * N + x; cnt[this.terr?.[i] || 0]++; if (this.scrub?.[i]) scrub++; }
    const open = cnt[0] + cnt[3] + cnt[4], a = LAND.TILE_M * LAND.TILE_M / 1e6;
    return { open, water: cnt[1], rock: cnt[2], seeps: cnt[3], ore: cnt[4], scrub, tiles: P * P, km2: +(P * P * a).toFixed(2), buildKm2: +(open * a).toFixed(2), frac: open / (P * P) };
  },
  parcelCost(px, pz) {
    const f = this.parcelInfo(px, pz), extra = Math.max(0, this.held() - LAND.START * LAND.START);
    const w = 0.45 + f.frac * 0.75 + (f.seeps ? 0.15 : 0) + (f.ore ? 0.15 : 0) + (f.water && f.water < f.tiles * 0.6 ? 0.08 : 0);
    return { sup: Math.round((LAND.sup + LAND.supStep * extra) * w / 10) * 10, cr: Math.round((LAND.cr + LAND.crStep * extra) * w / 5) * 5 };
  },
  // the state of a parcel for the LAND view: owned, buy (can be bought now), next (next to yours but the charter or the
  // purse says no), far (not touching your ground), edge (never granted)
  parcelState(px, pz) {
    if (!this.grantable(px, pz)) return 'edge';
    if (this.owns(px, pz)) return 'owned';
    if (!this.touches(px, pz)) return 'far';
    return this.canBuy(px, pz).ok ? 'buy' : 'next';
  },
  canBuy(px, pz) {
    if (this.callIn) return { ok: false, why: 'Set down the Command Post first' };
    if (!this.grantable(px, pz)) return { ok: false, why: 'The edge of the section: the Bureau does not grant it' };
    if (this.owns(px, pz)) return { ok: false, why: 'Already yours' };
    if (!this.touches(px, pz)) return { ok: false, why: 'Must touch ground you already hold' };
    const c = this.parcelCost(px, pz);
    if (this.held() >= this.allowance()) { const nx = C.STAGES[(this.stage || 0) + 1]; return { ok: false, why: `The ${C.STAGES[this.stage || 0].name} charter allows ${this.allowance()} parcels${nx ? `: the ${nx.name} charter allows ${nx.parcels}` : ''}`, ...c }; }
    if (this.credits < c.cr) return { ok: false, why: `Needs ${c.cr} credits`, ...c };
    if (this.supplies < c.sup) return { ok: false, why: `Needs ${c.sup} supplies for the survey and the stakes`, ...c };
    return { ok: true, ...c };
  },
  buyParcel(px, pz) {
    const c = this.canBuy(px, pz); if (!c.ok) return c;
    this.spend('land', c.sup, c.cr); this.own[pz * G + px] = 1; this.ownV = (this.ownV || 0) + 1; this.scrubParcel(px, pz); this.startSweep(px, pz);
    this.stats.parcels = (this.stats.parcels || 0) + 1;
    this.rebuildNet(); this.events.push({ t: 'land', px, pz });
    const f = this.parcelInfo(px, pz);
    this.say('bur', `Land grant ${String.fromCharCode(65 + px - 1)}${pz}: ${f.buildKm2} km² of buildable ground${f.seeps ? ', Biofuel under it' : ''}${f.ore ? ', ore to dig' : ''}. ${c.sup} supplies and a ${c.cr} credit filing fee, in triplicate.`);
    return { ok: true, ...c };
  },
  // a name for a parcel on the grid: columns lettered A.., rows numbered 1..
  parcelName(px, pz) { return `${String.fromCharCode(65 + px - 1)}${pz}`; },

  // ---------------------------------------------------------------- the landing (docs/vision/fob-commander.md, section 3a)
  // Ramzies, 1 December 2026: "You land with nothing but a few guys and some supplies and you make a base." The dropship
  // sets the landing party and its stock down on open ground, and leaves. Nothing else is there: no command post, no flag,
  // no pad. The 3 x 3 parcels round the landing zone are yours. The first thing the Commander does is choose where the
  // base begins: the Command Post, set down anywhere on that ground and turned any way. Until it stands the clock waits
  // (callIn === 'post'). It is never fixed: it can be moved to another spot whenever the base is not under attack.
  // the 3 x 3 parcels round a point, kept off the ungranted edge
  startParcels(x, z, w = 1, d = 1, side = C.STAGES[0].land || LAND.START) {
    const [cx, cz] = this.parcelAt(x + w / 2, z + d / 2), h = (side - 1) / 2;
    const px = Math.max(1 + h, Math.min(G - 2 - h, cx)), pz = Math.max(1 + h, Math.min(G - 2 - h, cz));
    const out = []; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) out.push([px + i, pz + j]);
    return out;
  },
  // can the dropship come down here? Open ground with room round it for the first buildings
  canLand(x, z) {
    const N = this.N;
    if (x < P + 6 || z < P + 6 || x + 6 > N - P || z + 6 > N - P) return { ok: false, why: 'Too close to the edge of the section' };
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const t = this.terr?.[(z + j) * N + x + i];
      if (t === GROUND.WATER || t === GROUND.ROCK) return { ok: false, why: t === GROUND.WATER ? 'Water too near' : 'Rock too near' };
    }
    return { ok: true, parcels: this.startParcels(x, z) };
  },
  // the landing zone: its ground is yours and clear, and the base waits for its Command Post
  land(x, z) {
    const N = this.N, ps = this.startParcels(x, z);
    this.own.fill(0); for (const [px, pz] of ps) this.own[pz * G + px] = 1; this.ownV = (this.ownV || 0) + 1;
    // the starting ground is always clear: scrub only grows on the land you take later
    if (this.scrub) for (const [px, pz] of ps) for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) this.scrub[(pz * P + j) * N + px * P + i] = 0;
    this.scrubV = (this.scrubV || 0) + 1;
    this.lzAt = [x, z]; this.callIn = 'post'; this.stakeDeposits();
    this.rebuildNet();
    return { ok: true };
  },
  // (piece 4, Ramzies: "Very star craft age of empires like") every landing has an ore field and a Biofuel seep within
  // reach: if the ground has none within 30 tiles of the landing zone, a patch of each is laid 14 to 24 tiles out, on open
  // ground, the same every time the base is loaded (genMap calls this again)
  stakeDeposits() {
    const T = this.terr, N = this.N; if (!T || !this.lzAt || this.flat) return;     // (not on the flat test map)
    const [x, z] = this.lzAt, at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? -1 : T[j * N + i]);
    const near = (k, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (at(x + i, z + j) === k) return true; return false; };
    let h = ((this.site?.seed || 1) ^ Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) >>> 0;
    const rnd = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (const k of [GROUND.ORE, GROUND.SEEP]) {
      if (near(k, 30)) continue;
      const r = k === GROUND.ORE ? 2.6 : 2.1, R = Math.ceil(r) + 1;
      for (let n = 0; n < 60; n++) {
        const a = rnd() * Math.PI * 2, d = 14 + rnd() * 10, cx = Math.round(x + Math.cos(a) * d), cz = Math.round(z + Math.sin(a) * d);
        let ok = true;
        for (let j = -R; j <= R && ok; j++) for (let i = -R; i <= R; i++) if (at(cx + i, cz + j) !== GROUND.OPEN) { ok = false; break; }
        if (!ok) continue;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= r * r) { T[(cz + j) * N + cx + i] = k; if (this.terr0) this.terr0[(cz + j) * N + cx + i] = k; }
        break;
      }
    }
  },
  // (no land to buy: Ramzies, 1 December 2026) the base's ground grows with its standing: the square of parcels round the
  // landing zone that the standing holds, kept off the ungranted edge. What is already held stays held
  growLand() {
    const [x, z] = this.lzAt || [this.N / 2 | 0, this.N / 2 | 0]; let n = 0;
    for (const [px, pz] of this.startParcels(x, z, 1, 1, C.STAGES[this.stage || 0].land || LAND.START)) if (!this.own[pz * G + px]) { this.own[pz * G + px] = 1; this.scrubParcel(px, pz); n++; }
    if (n) { this.ownV = (this.ownV || 0) + 1; this.rebuildNet(); this.events.push({ t: 'land' }); }
    return n;
  },
  // the Command Post, once it stands
  post() { return this.b.find(b => b.type === 'hq') || null; },
  // the middle of the base: the Command Post, or the landing zone before there is one
  heart() { const hq = this.post(); return hq ? [hq.x + hq.w / 2, hq.z + hq.d / 2] : this.lzAt ? [this.lzAt[0] + 0.5, this.lzAt[1] + 0.5] : [this.N / 2, this.N / 2]; },
  // what moving the Command Post costs: nothing while it stands alone, the move's labour once there is a base round it
  postMoveCost() { return this.b.some(b => b.type !== 'hq' && b.type !== 'slab') || this.net?.segs.length ? C.POSTMOVE : 0; },
  // can the Command Post go here, turned this way? The first time it is set down; after that it is moved
  canPost(x, z, rot = 0) {
    const hq = this.post();
    if (hq && (this.wave || this.raid?.live)) return { ok: false, why: 'Not while the base is under attack' };
    const f = this.fits('hq', x, z, rot, 0, hq ? hq.id : 0); if (!f.ok) return f;
    // (on bare ground too: the landing's own kit levels and rolls a patch of dirt under itself as it goes down)
    const cost = hq ? this.postMoveCost() : 0;
    if (cost > this.supplies) return { ok: false, why: `Moving the Command Post costs ${cost} supplies`, cost };
    return { ok: true, move: !!hq, cost };
  },
  setPost(x, z, rot = 0, opts = {}) {
    const c = opts.force ? { ok: true, cost: 0 } : this.canPost(x, z, rot); if (!c.ok) return null;
    let hq = this.post();
    if (hq) {     // moved: the same post, its stores and its people with it
      for (let j = 0; j < hq.d; j++) for (let i = 0; i < hq.w; i++) this.occ[(hq.z + j) * this.N + hq.x + i] = 0;
      if (c.cost) this.spend('build', c.cost);
      const [w, d] = postDims(rot); hq.x = x; hq.z = z; hq.rot = rot; hq.w = w; hq.d = d;
      for (const i of this.scrubUnder(x, z, w, d)) this.clearTile(i, false);
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) this.occ[(z + j) * this.N + x + i] = hq.id;
      this.levelFoot(x, z, w, d); this.postPatch(hq);
      this.events.push({ t: 'moved', id: hq.id }); this.say('base', 'The Command Post has been struck and set up again on its new ground.');
    } else {
      hq = this.place('hq', x, z, rot, true, { std: 0 });     // (a tent, on the dirt it brings: the form follows the ground)
      hq.stock = { ...B.hq.store }; for (const g in hq.stock) hq.stock[g] = this.storeCap(hq, g);
      this.callIn = false; this.hqSet = true; this.postPatch(hq);
      this.events.push({ t: 'placed', id: hq.id }, { t: 'built', id: hq.id });
      this.say('base', 'The Command Post is down: the base begins here. The clock is running, Commander.');
    }
    this.rebuildNet();
    return hq;
  },
  // the Command Post brings its own ground: wherever any of its footprint is bare, a patch of dirt is rolled under it and
  // a tile round it, there at once and free (a foundation carries power to what stands on it: the post is never without)
  postPatch(hq) {
    if (this.groundGrade(hq.x, hq.z, hq.w, hq.d) >= 0) return null;
    for (let m = 1; m >= 0; m--) { const x0 = hq.x - m, z0 = hq.z - m, x1 = hq.x + hq.w - 1 + m, z1 = hq.z + hq.d - 1 + m; let clear = true;
      for (let z = z0; z <= z1 && clear; z++) for (let x = x0; x <= x1; x++) { const i = z * this.N + x, o = this.occ[i]; if (!this.inside(x, z) || this.slabMap?.[i] || (o && o !== hq.id) || this.blocked(i)) { clear = false; break; } }
      if (!clear) continue;
      const sl = { id: this.nid++, type: 'slab', k: 'dirt', lv: 0, x: x0, z: z0, rot: 0, w: x1 - x0 + 1, d: z1 - z0 + 1, cond: 100, prog: 1, done: true, off: false, crew: 0, time: 1, cost: 0, stock: {}, h0: this.hv(hq.x, hq.z) };
      this.b.unshift(sl); this.slabsChanged(); return sl; }
    return null;
  },
  // for tests, the bot and the title demo: the Command Post on the nearest open ground beside the landing zone, and
  // (pad) a Landing Pad on the zone itself, where the first dropship came down
  autoPost(pad = false) {
    if (this.post()) return this.post();
    const [lx, lz] = this.lzAt || [this.N / 2 | 0, this.N / 2 | 0];
    const spot = (type, cx, cz, ok) => { for (let r = 0; r < 30; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && ok(cx + dx, cz + dz)) return [cx + dx, cz + dz]; return null; };
    const at = spot('hq', lx - 5, lz - 1, (x, z) => this.fits('hq', x, z, 0).ok) || [lx - 5, lz - 1];
    const hq = this.setPost(at[0], at[1], 0, { force: true });
    if (pad) { const p = spot('pad', hq.x + 5, hq.z, (x, z) => this.fits('pad', x, z, 0).ok && this.groundGrade(x, z, 3, 3) < 0 && !this.slabAt(x - 1, z) && !this.slabAt(x + 3, z)); if (p) { const sl = this.lay(p[0], p[1], p[0] + 2, p[1] + 2, 'gravel', true); if (sl) sl.cost = 0; this.place('pad', p[0], p[1], 0, true); this.rebuildNet(); } }
    return hq;
  },
  // somewhere sensible for the dropship to come down when nobody is choosing: the middle of the 3 x 3 parcels with the
  // most open ground, nearer the middle of the section on a tie
  autoSpot() {
    const N = this.N, m = N / 2; let best = null;
    const open = new Float32Array(G * G); for (let pz = 0; pz < G; pz++) for (let px = 0; px < G; px++) open[pz * G + px] = this.parcelInfo(px, pz).frac;
    for (let pz = 2; pz < G - 2; pz++) for (let px = 2; px < G - 2; px++) {
      let o = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) o += open[(pz + j) * G + px + i];
      const score = o / 9 - Math.hypot(px * P + P / 2 - m, pz * P + P / 2 - m) / N * 0.25;
      if (best && score <= best.score) continue;
      // as near the middle of that block as the ground allows
      const cx = px * P + P / 2 | 0, cz = pz * P + P / 2 | 0;
      for (let r = 0; r < P / 2; r++) { let hit = null; for (let dz = -r; dz <= r && !hit; dz++) for (let dx = -r; dx <= r && !hit; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && this.canLand(cx + dx, cz + dz).ok) hit = [cx + dx, cz + dz]; if (hit) { best = { score, at: hit }; break; } }
    }
    return best ? best.at : [m | 0, m | 0];
  },
  packOwn() { return [...this.own].join(''); },
  unpackOwn(s) { const o = new Uint8Array(G * G); if (!s) return o; for (let i = 0; i < s.length && i < o.length; i++) o[i] = +s[i]; return o; },
};
export { P as PARCEL, G as GRID };
