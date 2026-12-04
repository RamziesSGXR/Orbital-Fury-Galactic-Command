// (GC 0.81) FOB Commander's interface, brought back from the standalone game. The base's simulation and 3D came over from
// FOB Super Commander whole (js/base); its interface (main.js and style.css, some 2,000 lines) was replaced by a thin wrapper,
// so a player could build and answer the desk but could not see what the base earned, what it was short of, or what the
// Offices wanted. This is that interface again, in this game's look and words:
//   - the top bar: SUPPLIES, CREDITS and OWED with their change a watch; troops, morale, power, rations, fuel, ammo and READY;
//     BUY SUPPLIES; the day with the allocation bar and your rank. Hover any of them for where it comes from.
//   - the task board (ORDERS & DESK, top left): the next orders, and everything waiting: the Offices' calls, requests,
//     offers from the other bases, files to grade, and what needs fixing.
//   - the build bar: tabs by purpose with icons and their zone's colour, and a card for everything (a picture, what it is
//     for, what it costs and its upkeep); the zones with the base's demand; BUILD AS a standard.
//   - the building card (right): how it is doing in a line, upkeep and what it earns, standard, services, condition, crew,
//     stocks, what it is doing; REPAIR, SWITCH OFF, CREW FIRST, UPGRADE, DEMOLISH with the refund.
//   - the status bar: the clock (slower, pause, faster), the day, the time and what the base is doing at that hour, and
//     (GC 0.82) the dock: a button for each of the Offices' windows (base-offices.js), with how that Office is doing.
// Ministries are Offices here, votes are troops, the pelican a dropship.
import { C, B, GROUPS, GOODS, GKEYS, STD, TRAIN, TECH, VEHICLES, LOANS, CHAINS, SUPPLY_MODES, SUPPLY_CAPS, COMMIT, MARKET, TIER, CAMPAIGN, MIN, SLABS, SKEYS, SLAB_H, FOUND } from '../base/config.js';
import { gradeOf, kindOf } from '../base/slabs.js';     // foundations
import { isLine } from '../base/net.js';
import { MKEYS, rankOf } from '../base/sim.js';
import { REQUESTS, CALLS, GRADES, fileOf } from '../base/desk.js';
import { words } from '../core/words.js';
import { makeOffices, OTABS } from './base-offices.js';     // (GC 0.82) the Offices' windows

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const ORD = ['1ST', '2ND', '3RD', '4TH'];
export const OFFICE = { def: 'OPERATIONS OFFICE', pro: 'GROWTH OFFICE', tru: 'PUBLICITY OFFICE' };     // (GC 0.82: the Growth Office, as MIN names it)
export const OSHORT = { def: 'OPS', pro: 'GRO', tru: 'PUB' };     // (GC 0.88) our own names for the Offices
// time as the player reads it: one calendar day is C.WEEK simulation seconds, an hour C.WEEK / 24
const CAL_H = () => C.WEEK / 24;
export function dur(simS) { const h = simS / CAL_H(); if (h >= 36) { const d = Math.round(h / 24); return `${d} day${d === 1 ? '' : 's'}`; } if (h >= 1) return `${Math.round(h)} h`; return `${Math.max(1, Math.round(h * 60))} min`; }
export const calDay = (d) => Math.floor((d - 1) * C.DAY / C.WEEK) + 1;     // a shift number as the calendar day it falls in
const perWatch = (v) => Math.round(v / (C.WEEK / C.DAY) * 10) / 10;           // upkeep is set per day; shown per watch

// thin line icons, 24 x 24, in the current colour (the standalone game's)
export const ICON = {
  landscape: 'M2 20 8 11l4 5 3-4 7 8zM15 6a2 2 0 1 0 0.01 0',
  roads: 'M8 21 11 3M16 21 13 3M12 6v2M12 11v2M12 16v2', logistics: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  training: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 11.5v1', living: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5',
  income: 'M4 20h16M7 17v-4M12 17V9M17 17V5', industry: 'M3 21V11l6 4v-4l6 4V5h4v16zM7 21v-3M12 21v-3', power: 'M13 2 5 14h6l-1 8 8-12h-6z', defence: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  truth: 'M3 10v4h3l7 4V6l-7 4zM16 9c1.5 1.5 1.5 4.5 0 6M19 7c3 3 3 7 0 10', command: 'M12 21V9M8 21h8M5 7c4-4 10-4 14 0M8 10c2-2 6-2 8 0M12 9V3',
  zones: 'M3 3h8v8H3zM13 13h8v8h-8zM13 3h8v8M3 13h8v8', found: 'M2 16h20v4H2zM5 16V9h8v7M15 16v-4h5v4M2 18h20', beauty: 'M12 22v-7M12 15c-4 0-7-2.6-7-6s3-6 7-6 7 2.6 7 6-3 6-7 6zM8 22h8',     // (GC 0.84: a tree)
  // (GC 0.85) for the lenses, the status marks over buildings and the board
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5M16 4.5a3.2 3.2 0 0 1 0 6.2M18 14.8c2.4.7 4 2.9 4 6.2', smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4M9 9.5v1M15 9.5v1',
  drop: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z', potty: 'M7 3h10v7H7zM5 10h14l-2 6H7zM9 16l-1 5h8l-1-5', wrench: 'M15 4a5 5 0 0 0-5 6.5L3.5 17l3.5 3.5 6.5-6.5A5 5 0 0 0 20 9l-3 3-3-1-1-3z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', off: 'M12 3v8M6.4 6.6a8 8 0 1 0 11.2 0', person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7', noise: 'M3 10v4h3l7 4V6l-7 4zM16 9c1.5 1.5 1.5 4.5 0 6M19 7c3 3 3 7 0 10', box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 8.5h-3.5a1.75 1.75 0 0 0 0 3.5h2a1.75 1.75 0 0 1 0 3.5h-3.5M12 7v2M12 15v2', wire: 'M2 12c2-3 4 3 6 0s4 3 6 0 4 3 6 0 2 1 2 1M4 6v12M12 6v12M20 6v12',
  bags: 'M3 17c0-2 2-3 4.5-3S12 15 12 17M12 17c0-2 2-3 4.5-3S21 15 21 17M3 17h18M7.5 14c0-2 2-3 4.5-3s4.5 1 4.5 3', trench: 'M2 9h5l2 8h6l2-8h5M9 17h6',
  gate: 'M3 21V6h4v15M17 21V6h4v15M7 9h10M7 13l5 3 5-3M7 18h10',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k] || ''}"/></svg>`;

// what the base's troops feel, by cause (the morale breakdown)
const MOR = { spirit: 'spirit: bunks and comforts, the flag and the anthem, how the base looks', base: 'baseline', comfort: 'comfort (habs, vending, domes)', prop: 'propaganda', pride: 'medals and pride', food: 'hunger', noise: 'noise near the bunks', hazard: 'fuel or generators by the bunks', crowd: 'troops without bunks', latrine: 'latrine queues and filth', power: 'power cuts', grief: 'grief', worn: 'worn buildings', mood: 'desk decisions', beauty: 'how the base looks: trees, gardens, fountains, parks', wall: 'a closed, watched wall', unpaid: 'unpaid wages', water: 'water for the bunks', sewer: 'sewage from the bunks', smell: 'the lagoon smell', sick: 'sickness', commit: 'Publicity commitment' };
// where supplies and credits come from and go
export const CAT = { industry: 'Industry', calls: 'Calls answered', alloc: 'Daily allocation', deploy: 'Troopers shipped', ops: 'Operations and patrols', roster: 'Roster review', sales: 'Franchise sales', ledger: 'Desk decisions',
  deliveries: 'Morning deliveries', upkeep: 'Upkeep', build: 'Building and roads', refund: 'Demolition refunds', repair: 'Repairs', raid: 'Perimeter repairs', research: 'Research', wages: 'Colonist wages', loans: 'Loans and repayments', interest: 'Overdraft fees',
  bought: 'Bought', sold: 'Sold', fees: 'Fees', salvage: 'Salvage and clearing', market: 'Market trades', trade: 'Trades with other bases', commit: 'Office commitments', grant: 'Grants', nuke: 'Warheads shipped' };
// the roster review's grades: what each one means. A fair grade pays 8 supplies and 3 credits; a wild one is audited
const GTIP = { A: 'A: outstanding on the range, the course and in conduct. Missions and medals count for a lot. A fair grade pays 8 supplies and 3 credits.', B: 'B: solid.', C: 'C: gets by.', D: 'D: back to training.' };
const PHASE = { night: 'LIGHTS OUT', firstcall: 'FIRST CALL', reveille: 'REVEILLE', pt: 'PT', chow: 'CHOW', mess: 'MESS', work: 'DUTY', retreat: 'RETREAT', evening: 'FREE TIME' };
const SNAPS = ['grid', '45', 'free'], SNAPNAME = { grid: 'GRID', 45: '45°', free: 'FREE' };
// the line tools: the walls, a gate, the field works, and taking any of them down. pic: a picture the 3D view can draw
export const LINES = {
  fence: { name: 'Timber Barricade', k: 'fence', pic: 't_fence', why: 'Cheap; closes the base, holds little', desc: 'Drag to draw. Rough timber rails on braced posts, the same barricade as on the ground. It closes the base like any wall for a fraction of the cost, but a raid goes through it easily (worth 0.45 of a barrier wall).' },
  wall: { name: 'Barrier Wall', k: 'wall', pic: 't_wall', why: 'Close it round the base for a bonus', desc: 'Drag to draw. Draw it all the way round and the base is closed: better morale, and raiders have to break in. Put a GATE in it for your own people.' },
  cwall: { name: 'Concrete Wall', k: 'cwall', pic: 't_cwall', why: 'Concrete barriers, half again as strong', desc: 'Drag to draw. Precast concrete barriers with hazard-painted tops, the same as on the ground: taller than a barrier wall and worth half as much again against a raid. Needs a Concrete Batch Plant.' },
  rampart: { name: 'Fortified Wall', k: 'rampart', pic: 't_rampart', why: 'On concrete only: the strongest', desc: 'Drag to draw, along finished concrete or reinforced concrete: every tile of it must stand on it. A thick curtain wall with a battlemented walkway (the same as the enemy capitals\', in our concrete), more than twice a barrier wall against a raid. Needs a Concrete Batch Plant.' },
  gate: { name: 'Gate', k: 'gate', ic: 'gate', why: 'Click a wall: your people go through', desc: 'Click a stretch of wall and a gate opens in it, two or three tiles wide. Your people and vehicles go in and out through it, a trooper stands guard on it, and a raid has to break it like the wall. A closed wall needs at least one.' },
  wire: { name: 'Barbed Wire', k: 'wire', ic: 'wire', why: 'Slows raiders; runs along a wall\'s top', desc: 'Razor wire on steel stakes, the same as on the ground. Lay it outside the wall, or draw it along the wall itself and it runs along the top. Every tile adds to the strength the base puts against a raid (2 supplies a tile). Nobody walks through it; a gate leaves a gap in it.' },
  bags: { name: 'Sandbags', k: 'bags', ic: 'bags', why: 'Cover in front of the wall', desc: 'A chest-high line of sandbags, the ground fight\'s bastions. Lay them in front of a wall, not along it. The most raid strength a tile of any field work (3 supplies a tile). Field works add up to 20 between them.' },
  trench: { name: 'Trench', k: 'trench', ic: 'trench', why: 'Cheap, dug in', desc: 'A fighting trench between banks of sandbags, as on the ground. Dug in front of a wall, not under it. Cheap, and a little raid strength a tile (2 supplies a tile).' },
  unroad: { name: 'Take Down', k: null, pic: 't_unroad', why: 'Take out a wall, a gate or wire', desc: 'Tap a stretch of wall, a gate or field works to take it out. Half its cost comes back.' },
};
export const CONDITION = 'Condition: every building wears a little each day, and the upkeep you pay mends it (more than it wears, unless it is a tent). Upkeep unpaid for most of a day costs 22%. Below 70% it works at 85%, below 40% at half and it lowers morale. REPAIR puts it back to 100% at once.';

// The orders: what to do next, in the order a base is built. Each is done when its test passes.
// (GC 0.85) [a short line for the board, the whole of it for its tip, the test]
const ORDERS = [
  ['Set down the Command Post', 'Choose where the base begins: the Command Post is in your hand. Click open ground to set it down; R turns it. It can be moved later from its card (MOVE)', (s) => !s.callIn],
  // (4 December 2026, quick to the fun: the first defence in the first seconds, then the first wave, then the economy)
  ['A turret by the Command Post', 'DEFEND (key 5), then GUNS: put a Defence Turret on the dirt round the Command Post. It comes loaded. The first wave is coming (the clock at the top)', (s) => s.b.some((b) => b.type === 'turret')],
  ['Hold the first wave', 'Your troopers and the turret fight it off. Every kill drops salvage: supplies to build with', (s) => !s.clockOn() || ((s.stats.waves || 0) >= 1 && !s.wave)],
  ['Lay a patch of dirt', 'Lay a foundation (GROUND, key 1: pick DIRT and drag on the ground). Everything is built on a foundation, and it carries power to what stands on it', (s) => s.slabs().some((x) => x.done && x.cost > 0)],     // (the Command Post's own patch cost nothing, and does not count)
  ['Bunks and stores: Barracks and a Supply Depot', 'Put up Barracks (HOUSE) and a Supply Depot (GATHER), tents on dirt: bunks for more people, room for what you gather', (s) => s.has('barracks') && s.has('depot')],
  ['Mine the ore', 'Put an Ore Mine on the ore field (GATHER): supplies out of the ground, every watch', (s) => s.has('mine')],
  ['Power the base', 'A Solar Array (BUILD). No wiring: whatever stands on a foundation draws on it', (s) => s.b.some((b) => b.done && B[b.type].pw > 0 && b.type !== 'hq')],
  ['Wall the base in, with a gate and a Lookout', 'Wall the base in (DEFEND), put a GATE in the wall for your own people, and put up a Lookout Tower: inside a closed wall everything produces 5% more and morale is +3; with a tower, 10% and +6', (s) => s.wallBonus().tower],
  ['Raise the base to an Outpost', 'Tap the Command Post and RAISE it: Barracks, a Supply Depot and an Ore Mine standing, and the supplies. An Outpost opens gravel, the first guns and the Landing Pad', (s) => s.stage >= 1],
  ['Build a Landing Pad', 'A Landing Pad on gravel (GATHER): the supply flight comes in on it every day, with recruits for the empty bunks', (s) => s.has('pad')],
  ['Raise the base to a Fortress', 'A Firing Range, a Concrete Batch Plant and a turret standing, and the supplies: concrete, mortars, the bunker and the shield dome', (s) => s.stage >= 2],
  ['Raise the base to a Planetary Defence', 'A Shield Generator, a Mortar Pit and a Comms Tower standing, and the supplies: reinforced concrete and the silo', (s) => s.stage >= 3],
];

// a panel under the pointer keeps still: redrawing it would pull the button out from under a click (the numbers catch up a moment later)
const held = (el) => !!el.querySelector('button:hover, select:focus, input:focus');

export function makeHud(o) {
  const { audio } = o, sim = () => o.sim(), view = () => o.view();
  let root = null, group = 'found', buildOpen = true, snapMode = 'grid', thumbs = {}, flashT = 0, itemsSig = '', groupsSig = '', boardSig = '', selSig = '', ivT = 0;
  let lastWarn = [], offices = null;     // lastWarn: what needs fixing, { t, why }, for the board, INTELLIGENCE and the dock

  // ---------------------------------------------------------------- the DOM
  function mount() {
    if (root) return;
    root = document.createElement('div'); root.id = 'fob';
    root.innerHTML = `<div id="fb-marks"></div><div id="fb-floats"></div><aside id="fb-orders" class="fpan"><div class="fph"><span>ORDERS</span><b id="fb-n"></b><button class="fx" data-fb="fold" title="Fold away" aria-label="Fold away">–</button></div><div id="fb-body"></div></aside>
      <div id="fb-selp" class="fpan" hidden></div>
      <div id="fb-build"><div id="fb-items"></div><div id="fb-groups" role="toolbar" aria-label="Build"></div></div>
      <div id="fb-status"><div id="fb-clock"><button class="plate btn sm" data-fb="slow" title="Slower ( [ )">◀</button><button class="plate btn sm" data-fb="pause" title="Pause (Space)" id="fb-pause">II</button><button class="plate btn sm" data-fb="fast" title="Faster ( ] )">▶</button><b id="fb-speed">1×</b>
        <span class="ck"><b id="fb-day">DAY 1</b> <b id="fb-time">06:00</b> <span id="fb-phase"></span></span></div>
        <div id="fb-dock"><span id="fb-next"></span><button class="plate btn sm" data-fb="photo" title="Photo mode: the base stops and the camera is yours (F4)">PHOTO</button></div></div>
      <div id="fb-mins" class="fpan" hidden><div class="fph"><span id="fb-mi-name"></span><div id="fb-mi-tabs" role="tablist"></div><button class="fx" data-fb="mclose" title="Close (Esc)" aria-label="Close">×</button></div><div id="fb-mi-body"></div></div>
      <div id="fb-tip" hidden></div>`;
    $('th-stage').appendChild(root);
    offices = makeOffices(o, { fmt, esc, dur, calDay, OFFICE, CAT, MOR, CONDITION, warns: () => lastWarn, flash, refresh: () => { boardSig = ''; board(); readouts(); }, icon, thumb, lens: setLens, floatAt });
    root.addEventListener('click', onClick);
    $('fb-items').addEventListener('pointermove', itemTip);
    $('fb-items').addEventListener('pointerleave', hideTip);
    // the readouts at the top: a breakdown on hover
    document.addEventListener('pointermove', (e) => {
      if (!root || root.hidden) return;
      const el = e.target.closest && e.target.closest('#s-theatre.fob [data-info]'); if (!el) return;
      const h = infoHtml(el.dataset.info); if (!h) return;
      const r = el.getBoundingClientRect(); tip(h, r.left + r.width / 2, r.top < innerHeight / 2 ? r.bottom + 6 : r.top - 6, r.top >= innerHeight / 2);
    });
    document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest('[data-info]') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-info]')) && flashT <= 0) hideTip(); });
    $('th-stats').addEventListener('click', (e) => { if (!root || root.hidden) return; const b = e.target.closest('[data-fb],[data-info]'); if (b) onClick(e); });
  }
  function show(on) { if (root) root.hidden = !on; $('s-theatre').classList.toggle('fob', on); if (!on) { hideTip(); setLens(null); for (const [, el] of markEls) el.remove(); markEls.clear(); for (const f of floats) f.el.remove(); floats.length = 0; } }
  function reset() {
    group = 'found'; buildOpen = true; thumbs = {}; itemsSig = ''; groupsSig = ''; boardSig = ''; selSig = ''; lastWarn = [];
    $('fb-orders').classList.remove('min'); offices.reset();
    topBar(); buildBar(true); board(); selPanel(); tick();
  }

  // ---------------------------------------------------------------- the top bar: three big numbers, the readouts, the day
  // the next landing: in the war, what the map saw coming at this world when the base was opened; alone, what Intelligence knows
  function nextLanding(s) {
    if (s.wave) return { text: s.wave.r?.clock ? `WAVE ${s.wave.r.n} · NOW` : 'NOW', tone: 'bad' };
    // (the wave clock) the next wave's number, its countdown and its side, from the moment it is set
    if (s.raid?.clock) { const t = Math.ceil(s.waveIn() || 0); return { text: `WAVE ${s.raid.n} · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · ${['N', 'E', 'S', 'W'][s.raid.dir]}`, tone: t <= 25 ? 'bad' : 'warn', call: true }; }
    if (s.mapNext) return s.mapNext.eta != null ? { text: `${s.mapNext.who} · ~${Math.max(1, Math.round(s.mapNext.eta))} DAY${Math.round(s.mapNext.eta) > 1 ? 'S' : ''} OUT`, tone: s.mapNext.eta < 2 ? 'bad' : 'warn' } : { text: 'NONE SEEN', tone: '' };
    if (s.noRaids) return { text: 'QUIET', tone: '' };
    const I = s.raidInfo ? s.raidInfo() : null;
    if (I && I.known) return { text: String(I.when || '').toUpperCase(), tone: 'bad' };
    return { text: `THREAT ${I ? I.threat : 0}%`, tone: I && I.threat > 60 ? 'warn' : '' };
  }
  // (FOB Commander's guide, section 9 item 3) the lenses on keys, one at a time: the people, supply, services, defence, the land
  const LENS_KEYS = { lens1: 'hap', lens2: 'bud', lens3: 'eff', lens4: 'ops', lens5: 'land' }, LENS_NAMES = { hap: 'THE PEOPLE', bud: 'SUPPLY', eff: 'SERVICES', ops: 'DEFENCE', land: 'THE LAND' };
  function lensKeyed(a) {
    const k = LENS_KEYS[a]; if (!k) return;
    if (k === 'land') { if (offices.isOpen()) offices.close(); setLens(lensKey === 'land' ? null : 'land'); audio.click(); }
    else offices.toggle(k);
    if (lensKey) o.ui.message(`LENS: ${LENS_NAMES[lensKey] || ''}`, 1200);
  }
  function topBar() {
    $('th-stats').innerHTML = `<div class="fb-top">
      <div class="fbig sup" data-info="sup"><b id="fr-sup">0</b><span>SUPPLIES</span><i id="fr-sup-d"></i></div>
      <div class="fbig cr" data-info="cr"><b id="fr-cr">0</b><span>CREDITS</span><i id="fr-cr-d"></i></div>
      <span class="fbig debt" hidden><b id="fr-debt">0</b><i id="fr-debt-d"></i></span>
      <div class="fres">${[['troops', 'PEOPLE', 'trp'], ['morale', 'MORALE', 'mrl'], ['power', 'POWER', 'pw']].map(([k, n, id]) => `<span class="ri" data-info="${k}"><i>${n}</i><b id="fr-${id}"></b></span>`).join('')}</div>
      <div class="fnext" id="fr-nextb" title="The next wave: when, and the side it comes from (marked on the ground)"><span>NEXT WAVE</span><b id="fr-next">—</b></div><button class="plate btn sm" id="fr-call" data-fb="callwave" title="Bring the wave on now: salvage for every second early" hidden>CALL IT</button>
      <button class="plate btn sm" id="fr-buy" data-fb="buy" title="Buy 100 supplies with the war's credits">BUY SUPPLIES</button>
      <div class="fweek" data-info="week"><b id="fw-title">DAY 1</b><span class="wbar"><span id="fw-fill"></span></span><span id="fw-rank"></span></div></div>`;
  }
  function readouts() {
    const s = sim(), r = s.rates(), sg = (v) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v)), set = (id, v) => { const el = $(id); if (el && el.textContent !== String(v)) el.textContent = v; };
    if (!$('fr-sup')) topBar();
    set('fr-sup', fmt(s.supplies)); set('fr-sup-d', `${sg(r.supNet)}/watch`); $('fr-sup-d').className = r.supNet < 0 ? 'down' : 'up';
    set('fr-cr', fmt(s.credits)); set('fr-cr-d', `${sg(r.crNet)}/watch`); $('fr-cr-d').className = r.crNet < 0 ? 'down' : 'up';
    $('fr-cr').parentElement.classList.toggle('bad', s.credits < 0);
    $('fr-cr').parentElement.style.display = s.campaign ? '' : 'none'; $('fr-buy').style.display = s.campaign ? '' : 'none';     // (piece 4: alone, nothing is paid in credits)
    const debt = s.debt(), pay = s.loans.reduce((a, l) => a + Math.min(l.bal, LOANS[l.k].pay), 0);
    $('fr-debt').parentElement.style.display = 'none';     // (piece 7: no loans)
    set('fr-debt', fmt(debt)); set('fr-debt-d', pay ? `−${fmt(pay)}/day` : debt ? 'overdraft' : 'clear'); $('fr-debt').parentElement.classList.toggle('clear', debt <= 0);
    const home = s.troops.filter((t) => t.state !== 'patrol').length, use = s.usage();
    set('fr-trp', `${home}/${s.troops.length}/${s.beds}`); $('fr-trp').parentElement.classList.toggle('bad', s.troops.length > s.beds);
    set('fr-mrl', Math.round(s.morale) + (s.moraleTarget > s.morale + 1 ? '↑' : s.moraleTarget < s.morale - 1 ? '↓' : '')); $('fr-mrl').parentElement.classList.toggle('bad', s.morale < 40);
    set('fr-pw', `${s.power.made}/${s.power.used}`); $('fr-pw').parentElement.classList.toggle('bad', s.power.ratio < 1);
    for (const g of GKEYS) { const n = Math.floor(s.amount(g)), el = $('fr-' + g); if (!el) continue; set('fr-' + g, n); el.parentElement.classList.toggle('bad', use[g] > 0 && n < use[g] * 0.5); }
    // (FOB Commander's guide, section 9 item 3: a slim top bar, with the next landing's clock; the goods and the ready troops are the lenses' now)
    { const nx = nextLanding(s); set('fr-next', nx.text); $('fr-nextb').className = `fnext ${nx.tone}`; const cb = $('fr-call'); if (cb) cb.hidden = !nx.call; }
    set('fw-title', `DAY ${s.time.cday || 1}`); $('fw-fill').style.width = (s.wt / C.WEEK * 100) + '%';
    set('fw-rank', s.campaign ? `${C.STAGES[s.stage || 0].name.toUpperCase()} · WAR CREDITS` : `${C.STAGES[s.stage || 0].name.toUpperCase()}${s.flightOf() ? ` · SUPPLY FLIGHT IN ${dur(C.WEEK - s.wt).toUpperCase()}` : ''}`);
    // the clock
    const hh = Math.floor(s.time.hour), mm = Math.floor((s.time.hour - hh) * 60);
    set('fb-day', `DAY ${s.time.cday || 1}`); set('fb-time', `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`); set('fb-phase', PHASE[s.time.phase] || '');
    set('fb-pause', o.ui.paused ? '▶' : 'II'); $('fb-pause').classList.toggle('on', o.ui.paused); set('fb-speed', o.ui.speed + '×');
    // the dock (the Offices' buttons are base-offices.js's); beside it, the next standing
    const nx = C.STAGES[(s.stage || 0) + 1], ck = nx ? s.stageCheck() : null;
    let nt = '';
    if (nx && ck) { const met = ck.filter((c) => c.ok).length; nt = `NEXT · ${(nx.short || nx.name).toUpperCase()}: ${met === ck.length ? 'ready: RAISE it from the Command Post' : 'needs ' + ck.find((c) => !c.ok).text.replace(/ \(.*\)$/, '')}`; }
    set('fb-next', nt);
  }
  // a readout's breakdown, on hover
  function infoHtml(k) {
    const s = sim(), r = s.rates(), sg = (v) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v)), row = (n, v, cls) => `<tr><td>${esc(n)}</td><td class="${cls ?? (v < 0 ? 'down' : 'up')}">${typeof v === 'number' ? sg(v) : v}</td></tr>`;
    const flows = (ob) => Object.entries(ob).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => b[1] - a[1]).map(([c, v]) => row(CAT[c] || c, Math.round(v))).join('');
    const t = (title, body, foot) => `<b>${title}</b><table class="tipt">${body}</table>${foot ? `<span class="fine">${foot}</span>` : ''}`;
    if (k === 'sup') return t(`SUPPLIES ${fmt(s.supplies)} · ${sg(Math.round(r.supNet))} A WATCH`, flows(r.sup), 'Averaged over the last watches. A day is six watches.');
    if (k === 'cr') return t(`CREDITS ${fmt(s.credits)} · ${sg(Math.round(r.crNet))} A WATCH`, flows(r.cr), 'Colonist wages and the market are paid in credits.');
    if (k === 'debt') return t(`OWED ${fmt(s.debt())}`, s.loans.map((l) => row(LOANS[l.k].name, `${fmt(l.bal)} · −${Math.min(l.bal, LOANS[l.k].pay)}/day`, '')).join('') + (s.credits < 0 ? row('Overdraft', fmt(-s.credits), 'down') : ''), 'The Bureau takes a little back every day.');
    if (k === 'troops') {
      const home = s.troops.filter((x) => x.state !== 'patrol').length, out = s.troops.length - home, by = {};
      for (const b of s.b) if (b.done && B[b.type].beds) by[B[b.type].name] = (by[B[b.type].name] || 0) + s.cap(b, 'beds');
      return t(`TROOPS ${home} HOME · ${s.troops.length} IN ALL · ${s.beds} BUNKS`, Object.entries(by).map(([n, v]) => row(n, v + ' bunks', '')).join('') + row('Out on patrol', out, '') + row('Engineers (at their yard)', s.engineers(), ''), 'Recruits fill empty bunks each morning: more bunks, more recruits.');
    }
    if (k === 'morale') return t(`MORALE ${Math.round(s.morale)} → ${Math.round(s.moraleTarget)}`, Object.entries(s.mor).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([n, v]) => row(MOR[n] || n, v)).join(''), 'One mood: what the base does for spirits, the wall, losses and crowding. It moves slowly toward the target; under 40 everyone works and fights worse.');
    if (k === 'power') {
      const src = {}; for (const b of s.b) if (b.done && !b.off && B[b.type].pw > 0) src[B[b.type].name] = (src[B[b.type].name] || 0) + 1;
      return t(`POWER ${s.power.made} MADE · ${s.power.used} USED`, Object.entries(src).map(([n, c]) => row(n, '×' + c, '')).join('') + (s.power.dark ? row('On bare ground, without power', s.power.dark, 'down') : ''), 'No wiring: whatever stands on a foundation, or on the wall, draws on the base\'s power.');
    }
    if (GOODS[k]) {
      const use = s.usage()[k] || 0, have = s.amount(k);
      return t(`${GOODS[k].name.toUpperCase()} ${Math.floor(have)}`, row('In storage', Math.floor(s.stored(k)), '') + row('Room in storage', Math.floor(s.storage(k)), '') + row('Waiting on the pads', Math.floor(s.onPad(k)), '') + row('At the buildings using it', Math.floor(s.inUse(k)), '') + row('On trucks and forklifts', Math.floor(s.carried(k)), '') + row('Used a watch', Math.round(use), '') + row('Lasts', use ? dur(have / use * C.DAY) : 'as long as it likes', use && have < use ? 'down' : ''), 'The morning dropship tops it up: tap the command post to say what it buys.');
    }
    if (k === 'ready') {
      const ready = s.troops.filter((x) => x.train >= 100 && x.state !== 'patrol').length, rec = s.troops.filter((x) => x.train < 100), od = s.orders[0];
      return t(`READY ${ready} · IN TRAINING ${rec.length}`, row('Training places', s.b.filter((b) => b.done && B[b.type].train).reduce((a, b) => a + s.cap(b, 'slots'), 0), '') + row('Average progress', rec.length ? Math.round(rec.reduce((a, x) => a + x.train, 0) / rec.length) + '%' : '—', '') + (od ? row('Deployment order', `${od.sent} of ${od.n}, by day ${calDay(od.due)}`, od.sent < od.n && od.due - s.time.day <= 1 ? 'down' : '') : ''), 'At 100 points a recruit is a trooper. Transports leave the pad at 16:00.');
    }
    if (k === 'week') return t(`DAY ${s.time.cday || 1}`, (s.campaign ? row('Credits', 'the war\'s', '') : row('The supply flight', s.flightOf() ? `${fmt(s.flightOf())} SUP a day` : 'none: no Landing Pad', '')) + row('Standing', C.STAGES[s.stage || 0].name, ''), 'The supply flight lands on a Landing Pad once a day; a higher standing, a bigger load.');
    return '';
  }

  // ---------------------------------------------------------------- the task board
  function board() {
    const s = sim(), items = [], done = ORDERS.map((q) => { try { return !!q[2](s); } catch { return false; } }), nd = done.filter(Boolean).length, next = done.indexOf(false);
    let h = '';
    if (next >= 0) h += `<div class="tb-next" title="${esc(words(ORDERS[next][1]))}"><i>${nd + 1}/${ORDERS.length}</i><b>${esc(ORDERS[next][0])}</b><span class="tb-prog"><u style="width:${nd / ORDERS.length * 100}%"></u></span></div>`;
    // (the landing) nothing is running yet: the board says the one thing to do, and nothing else
    if (s.callIn) { lastWarn = []; $('fb-n').textContent = ''; const el = $('fb-body'); if (h !== boardSig && !held(el)) { boardSig = h; el.innerHTML = h; } const pn = $('fb-orders'); if (pn) pn.classList.toggle('empty', !h); return; }
    // what needs fixing: an icon and a few words; the why in the tip; a click opens the lens that shows it on the map
    lastWarn = [];
    const fixes = [];
    const warn = (title, why, ic = 'star', lens = 'eff') => { lastWarn.push({ t: title, why }); fixes.push(`<button class="tb-w" data-lens="${lens}" title="${esc(words(why))}">${icon(ic)}<span>${esc(title)}</span></button>`); };
    { const ri = s.raidInfo(); if (ri.known && !s.raid?.clock) warn(ri.alarm ? 'RAID AT THE WIRE' : 'Raid coming', `${ri.what}${ri.dir ? ' from the ' + ri.dir : ''}, ${ri.when}.`, 'defence', 'ops'); }
    const use = s.usage();
    for (const g of GKEYS) if (use[g] > 0 && s.amount(g) < use[g] * 0.5) warn(`${GOODS[g].short} low`, `${Math.floor(s.amount(g))} left, ${Math.round(use[g])} used a watch. More storage brings bigger deliveries; or buy some (BUDGET, TRADE).`, 'box', 'bud');
    for (const m of MKEYS) if ((s.commit?.[m] || 0) && (s.commitLast?.[m] ?? 1) < 0.6) warn(`${MIN[m].short} commitment short`, `Only ${Math.round(s.commitLast[m] * 100)}% paid last watch: the stores ran short.`, 'coin', 'bud');
    if (s.power.dark) warn(`${s.power.dark} without power`, `${s.power.dark} building${s.power.dark > 1 ? 's stand' : ' stands'} on bare ground: a foundation carries power to what stands on it.`, 'power');
    if (s.power.ratio < 1) warn('Power short', `${s.power.made} made, ${s.power.used} wanted: buildings run slow. A Generator or a Solar Array (POWER).`, 'power');
    if (s.troops.length > s.beds) warn('Bunks short', `${s.troops.length} troops, ${s.beds} bunks. Put up more barracks.`, 'living', 'pop');
    if (s.campaign && s.credits < -s.OD) warn('Overdrawn', 'The war\'s credits are spent: sell supplies.', 'coin', 'bud');
    if (s.nextStage() && s.stageCheck().every((c) => c.ok)) warn(`Ready: ${s.nextStage().short}`, `Everything ${s.stageSay((s.stage || 0) + 1)} asks for is there: tap the Command Post and RAISE it.`, 'star', 'pop');
    if (fixes.length) h += `<div class="tb-fix">${fixes.join('')}</div>`;
    if (items.length) h += items.join('');
    $('fb-n').textContent = items.length || '';
    const el = $('fb-body');
    if (h !== boardSig && !held(el)) { boardSig = h; el.innerHTML = h; }
    { const pn = $('fb-orders'); if (pn) pn.classList.toggle('empty', !h); }     // (FOB Commander's guide, item 3: the task board only when something is waiting)
  }

  // ---------------------------------------------------------------- the build bar
  const thumb = (k) => { if (!(k in thumbs)) { try { thumbs[k] = view().thumb(k, sim().hasStd(k) ? Math.max(0, Math.min(2, FOUND[k] ?? 1)) : 2) || ''; } catch { thumbs[k] = ''; } } return thumbs[k]; };
  // the least form a building of three forms is built in: the one its least foundation gives it
  const formMin = (k) => Math.max(0, Math.min(2, FOUND[k] ?? 1));
  const pic = (k, ic) => { const u = k ? thumb(k) : ''; return u ? `<span class="th"><img src="${u}" alt=""></span>` : `<span class="th ic-th">${icon(ic || 'roads')}</span>`; };
  // what a building is for, in a few words, from what it does
  function whyOf(k) {
    const s = sim(), d = B[k], m = [], cf = s.hasStd(k) ? STD[formMin(k)].cap : 1, cp = (v) => Math.max(1, Math.round(v * cf));
    if (d.pad) m.push('supplies and recruits in, troopers out');
    if (C.SALES[k] || d.sales) m.push(`+${C.SALES[k] || d.sales} CR a watch`);
    if (d.make) m.push(`+${d.make} supplies a watch`);
    if (d.pump) m.push(`+${d.pump} fuel a watch`);
    if (d.slots) m.push(`trains ${cp(d.slots)} recruits`);
    if (d.beds) m.push(`houses ${cp(d.beds)}`);
    if (d.eat) m.push(`feeds ${cp(d.eat)}`);
    if (d.pw > 0) m.push(`+${d.pw} power`);
    if (d.store) m.push(`stores ${Math.floor(Object.values(d.store).reduce((a, b) => a + b, 0) * cf)} goods`);
    if (d.trucks) m.push(`${d.trucks} supply trucks`);
    if (d.ward) m.push(`${cp(d.ward)} beds for the wounded`);
    if (d.watch) m.push(`watches ${d.watch} tiles of wall`);
    if (d.guns) m.push(`arms ${d.guns} tiles of wall`);
    if (d.squads) m.push('sends standing patrols');
    if (d.weekly) { const w = Object.entries(d.weekly).filter(([st]) => st !== 'tru'); if (w.length) m.push(w.map(([st, v]) => `${v > 0 ? '+' : ''}${v} ${{ def: 'Operations', pro: 'Growth' }[st]} a day`).join(', ')); }     // (publicity out: no Publicity standing)
    const sk = s.hasStd(k) ? STD[formMin(k)] : null;
    { const lift = (d.mor || 0) * (sk?.mor ?? 1) + (d.prop || 0) * (sk?.prop ?? 1) * 0.5 + (d.look || 0) * 0.6; if (lift >= 0.5) m.push(`+${Math.round(lift)} morale`); }     // (piece 6: one mood)
    return m.slice(0, 2).join(' · ') || String(d.desc || '').split('. ')[0];
  }
  const TABS = GROUPS;
  // (FOB Commander's guide, item 3: a leaner interface) a few build words, not thirteen tabs: each opens its groups, as small
  // chips over the cards (the guide's first cut: BUILD, LIVE, MAKE, POWER, DEFEND, PACIFY)
  const WORDS = [['ground', 'GROUND', ['found'], 'Foundations: the ground the base stands on, and what carries power to it.'], ['gather', 'GATHER', ['gather'], 'Supplies out of the ground, fuel out of a seep, the stores, and the pad the supply flight lands on.'],
    ['works', 'BUILD', ['works'], 'Engineers, concrete and power.'], ['house', 'HOUSE', ['house'], 'Bunks, training, the wounded, and what keeps spirits up.'],
    ['defend', 'DEFEND', ['walls', 'defence', 'guns'], 'The wall and its gates, wire and field works, towers, and the guns.']];
  const WIC = { ground: 'zones', gather: 'drop', works: 'income', house: 'people', defend: 'gate' };
  const wordOf = (g) => WORDS.find((w) => w[2].includes(g)) || WORDS[0], lastIn = {};
  // a building in hand can be turned: R, or this button (the way it faces is drawn on the blueprint)
  const turnBtn = () => (B[o.tool()] ? `<button class="plate btn sm go2 bi-turn" data-fb="turn" title="Turn the building in hand a quarter turn (R)">&#x27F3; TURN &middot; R</button>` : '');
  // (piece 5) while DEFEND is open, every defence standing shows how far it reaches
  let reachSig = '';
  function reachAll(on) {
    const s = sim(), list = on ? s.b.filter((b) => b.type !== 'slab').flatMap((b) => s.reachOf(b.type, b.x + b.w / 2, b.z + b.d / 2, b)) : [];
    const sig = list.map((r) => `${r.x},${r.z},${r.r}`).join(';'); if (sig === reachSig) return; reachSig = sig;
    view().setReach(list, 'reachAll');
  }
  function buildBar(force) {
    const s = sim(), tool = o.tool();
    const cw = wordOf(group)[0]; lastIn[cw] = group;
    const gh = WORDS.map(([k, n, gs, desc]) => `<button class="bg${k === cw ? ' on' : ''}${k === cw && buildOpen ? ' open' : ''}" data-w="${k}" title="${esc(desc)}">${icon(WIC[k] || gs[0])}<span>${n}</span></button>`).join('');
    if (force || gh !== groupsSig) { groupsSig = gh; $('fb-groups').innerHTML = gh; }
    $('fb-groups').classList.toggle('landing', !!s.callIn);
    if (s.callIn) {     // (the landing) nothing is offered but the Command Post, until it stands
      $('fb-items').hidden = false;
      const html = `<div class="bi-head"><b>THE LANDING</b><span class="bi-crews">${s.heads()} PEOPLE · ${fmt(s.supplies)} SUPPLIES · NOTHING BUILT</span>${turnBtn()}<em>Choose where the base begins. The clock waits until the Command Post is down.</em></div><div class="bi-row"><button class="bi found${tool === 'hq' ? ' on' : ''}" data-b="hq">${pic('hq')}<b>${esc(B.hq.name)}</b><span class="why">The heart of the base: set it down anywhere, turn it with R</span><span class="cost">FREE · CAN BE MOVED</span></button></div>`;
      if (force || (html !== itemsSig && !held($('fb-items')))) { itemsSig = html; $('fb-items').innerHTML = html; }
      return;
    }
    $('fb-items').hidden = !buildOpen;
    reachAll(buildOpen && cw === 'defend');
    if (!buildOpen) return;
    const G = TABS.find((x) => x[0] === group) || TABS[0];
    let html;
    if (group === 'found') html = foundBar(G);
    else {
      // (piece 4, the unlock order) everything of the group, open or greyed with what opens it; in a campaign the war map's slot buildings join their group
      const items = [...G[3], ...(s.campaign ? Object.keys(CAMPAIGN).filter((k) => CAMPAIGN[k] === group) : [])].filter((k) => B[k] && !B[k].fixed).sort((x, y) => (TIER[x] ?? 9) - (TIER[y] ?? 9));
      const stdRow = items.some((k) => s.hasStd(k)) ? '<span class="bi-crews" title="A building that comes in three forms takes the form from its ground: a tent on dirt, a prefab on gravel, permanent on concrete or better. Relay its foundation, then UPGRADE it.">TENT ON DIRT · PREFAB ON GRAVEL · PERMANENT ON CONCRETE</span>' : '';
      const utilLine = group === 'works' ? `<span class="bi-crews">POWER ${s.power.made}/${s.power.used}${s.power.dark ? ` · ${s.power.dark} ON BARE GROUND` : ''}</span>` : '';
      const cs = s.crews || [], busy = cs.filter((c) => c.job != null && !c.wait).length, q = s.jobQueue().length;
      const crews = `<span class="bi-crews${q > cs.length + 2 ? ' bad' : ''}" title="Engineer crews do every building job, one each. An Engineer Yard (MAKE, then INDUSTRY) trains another.">CREWS ${busy}/${cs.length} AT WORK · ${q} JOB${q === 1 ? '' : 'S'} OPEN${!s.secure() ? ' · SWEEP UNDER WAY' : ''}</span>`;
      const head = `<div class="bi-head"><b>${G[1]}</b><span class="bi-desc"></span>${turnBtn()}${utilLine}${crews}${stdRow}</div>`;
      let cards = '';
      if (group === 'walls' || group === 'defence') {
        const lines = group === 'walls' ? ['wall', 'cwall', 'rampart', 'gate', 'unroad'] : ['wire', 'bags', 'trench'];     // (piece 4: the timber barricade is not offered: the barrier wall is the first wall)
        if (group === 'walls') cards += `<button class="bi road" data-snap="1">${pic('t_snap')}<b>SNAP</b><span class="why">${SNAPNAME[snapMode]}${matchMedia('(pointer: fine)').matches ? ' · Shift draws free' : ''}</span><span class="cost">G TO SWITCH</span></button>`;
        cards += lines.map((k) => { const L = LINES[k], lk = L.k ? s.lineLock(L.k) : null; return `<button class="bi road${tool === k ? ' on' : ''}${lk ? ' lock' : ''}" data-b="${k}">${pic(L.pic, L.ic)}<b>${L.name}</b><span class="why">${esc(lk || L.why)}</span><span class="cost">${k === 'gate' ? s.linePrice('gate') + ' SUP' : L.k ? Math.round(s.linePrice(L.k) * 10) / 10 + ' SUP / TILE' : 'HALF BACK'}</span></button>`; }).join('');
      }
      cards += items.map((k) => {
        const d = B[k], lk = s.locked(k), spec = o.specOf(k), cost = s.costOf(k, spec), c = typeof cost === 'object' ? cost.sup ?? cost.cost ?? 0 : cost, poor = s.supplies < c, fnd = false;
        const up = d.up ? ` · <i>−${perWatch(d.up * (s.hasStd(k) ? STD[formMin(k)].up : 1))}/watch</i>` : '', pw = d.pw < 0 ? ` · <i>${d.pw}⚡</i>` : '';
        const need = s.slabNeed(k), noSlab = need != null && !s.slabs().some((x) => gradeOf(x.k) >= need);     // nowhere for it yet: no foundation good enough
        return `<button class="bi${lk ? ' lock' : ''}${poor ? ' poor' : ''}${tool === k ? ' on' : ''}${fnd ? ' found' : ''}" data-b="${k}">${pic(k)}<b>${esc(d.name)}</b><span class="why${noSlab && !lk ? ' warn' : ''}">${esc(lk ? 'Needs ' + lk.join(' and ') : noSlab ? `Needs ${SLABS[kindOf(need)].name.toLowerCase()}${need < 3 ? ' or better' : ''}: lay it first` : whyOf(k))}</span><span class="cost">${s.designable(k) || s.hasStd(k) ? 'FROM ' : ''}${Math.round(c)} SUP${up}${pw}${need != null ? ` · <i>${SLABS[kindOf(need)].short}</i>` : ''}</span></button>`;
      }).join('');
      if (!cards) cards = '<span class="fine">Nothing to place by hand here yet.</span>';
      const nc = (cards.match(/class="bi[ "]/g) || []).length;
      html = head + `<div class="bi-row${nc > 9 ? ' dense' : ''}${nc > 11 ? ' denser' : ''}">${cards}</div>`;     // (GC 0.89) a full tab gets narrower cards, so none fall off the end (GC 0.98: narrower still past eleven)     // (GC 0.89) a full tab gets narrower cards, so none fall off the end
    }
    { const W = wordOf(group); if (W[2].length > 1) html = `<div class="bi-chips">${W[2].map((g) => { const T = TABS.find((x) => x[0] === g); return `<button class="plate btn sm${g === group ? ' on' : ''}" data-g="${g}" title="${esc(T ? T[2] : '')}">${T ? T[1] : g}</button>`; }).join('')}</div>` + html; }     // (the word's groups)
    if (force || (html !== itemsSig && !held($('fb-items')))) { itemsSig = html; $('fb-items').innerHTML = html; }
  }
  // GROUND: a card for each of the four foundations. Drag on the ground to lay one. A kind not open yet is greyed, with what opens it
  function foundBar(G) {
    const s = sim(), tool = o.tool(), sl = s.slabs();
    const head = `<div class="bi-head"><b>${G[1]}</b><span class="bi-crews">${sl.length ? `${sl.reduce((a, x) => a + x.w * x.d, 0)} TILES LAID` : 'NONE LAID'} · PICK ONE, DRAG ON THE GROUND · IT CARRIES POWER TO WHAT STANDS ON IT</span></div>`;
    const card = (k) => {
      const S = SLABS[k], have = sl.filter((x) => x.k === k).reduce((a, x) => a + x.w * x.d, 0), lk = s.slabLock(k);
      return `<button class="bi zone${tool === 'slab:' + k ? ' on' : ''}${lk ? ' lock' : ''}" data-b="slab:${k}">${pic('t_slab_' + k)}<b>${esc(S.name)}</b><span class="why">${esc(lk || S.what)}</span><span class="cost">${S.cost} SUP / TILE${have ? ` · ${have} LAID` : ''}</span></button>`;
    };
    return head + `<div class="bi-row">${SKEYS.map(card).join('')}</div>`;
  }
  // laying one: a label at the pointer (what, how big, what it costs, whether it can go here) and its sizes along the
  // blueprint's edges, in metres
  function slabCard(c, k, x, y) {
    if (!c) { pointerTip(null); slabDims(null); return; }
    const S = SLABS[k];
    const ok = c.ok ? '<span class="pc-ok">✓ CAN LAY HERE</span>' : `<span class="pc-no">✕ ${esc(words(c.why || 'Not here'))}</span>`;
    tip(`<div class="pc"><b>${esc(S.name.toUpperCase())}</b><span class="pc-c${sim().supplies < c.cost ? ' poor' : ''}">${c.cost} SUP · ${c.w} × ${c.d} tiles</span><span class="pc-r">${icon('found')}${esc(S.what)}</span>${ok}</div>`, x + 130, y + 4, false);
    $('fb-tip').classList.add('pcard'); curTip = true; slabDims(c);
  }
  function slabDims(c) {
    let el = $('fb-dims');
    if (!c) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'fb-dims'; el.innerHTML = '<span></span><span></span>'; $('th-stage').appendChild(el); }
    const v = view(), h = SLAB_H, host = $('th-stage').getBoundingClientRect(), [a, b2] = el.children;
    const put = (e, p, t) => { if (!p) { e.hidden = true; return; } e.hidden = false; e.textContent = t; e.style.left = (p[0] - host.left) + 'px'; e.style.top = (p[1] - host.top) + 'px'; };
    put(a, v.toScreen(c.x + c.w / 2, c.z + c.d, h), `${c.w * 8} m`); put(b2, v.toScreen(c.x + c.w, c.z + c.d / 2, h), `${c.d * 8} m`);
    el.hidden = false;
  }
  // with a mouse, what a card is before it is picked
  function itemTip(e) {
    const b = e.target.closest('[data-b],[data-snap]'); if (!b) return hideTip();
    const s = sim(), at = (h) => tip(h, e.clientX, e.clientY - 12, true);
    if (b.dataset.snap) return at('<b>Snapping</b><br>GRID: ends on tile centres. 45°: straight lines at 45-degree steps. FREE: anywhere. Ends always join existing walls. G switches; Shift draws free.');
    const k = b.dataset.b;
    if (k.startsWith('slab:')) { const S = SLABS[k.slice(5)], lk = s.slabLock(k.slice(5)); return at(`<b>${esc(S.name)}</b><br>${esc(words(S.desc))}<br><span class="fine">Drag on the ground to lay it, anywhere on your ground. A better foundation carries everything a lesser one does.</span>` + (lk ? `<br><span class="warn">${esc(lk)}</span>` : '')); }
    if (LINES[k]) return at(`<b>${LINES[k].name}</b><br>${esc(words(LINES[k].desc))}`);
    const d = B[k]; if (!d) return hideTip();
    const lk = s.locked(k), cf = s.hasStd(k) ? STD[formMin(k)].cap : 1, cp = (v) => Math.max(1, Math.round(v * cf));
    const bits = [d.pw > 0 ? `+${d.pw} power` : d.pw < 0 ? `${d.pw} power` : '', d.crew ? `crew ${d.crew}` : '', d.beds ? `houses ${cp(d.beds)} troops` : '', d.eat ? `feeds ${cp(d.eat)}` : '', d.slots ? `trains ${cp(d.slots)} at ${TRAIN[d.train]}/h` : '', d.store ? 'stores ' + Object.entries(d.store).map(([g, n]) => `${n} ${GOODS[g].name.toLowerCase()}`).join(', ') : '', d.need ? 'uses ' + Object.keys(d.need).map((g) => GOODS[g].name.toLowerCase()).join(', ') : '', d.up ? `upkeep ${perWatch(d.up)} supplies a watch` : ''].filter(Boolean);
    at(`<b>${esc(d.name)}</b><br>${esc(d.desc || '')}<br><span class="fine">${bits.join(' · ')}</span>` + (lk ? `<br><span class="warn">Needs ${esc(lk.join(' and '))}</span>` : ''));
  }

  // ---------------------------------------------------------------- the building card
  const days = (simS) => dur(simS);
  function buildState(b) {
    const s = sim();
    if (!s.secure()) return 'waiting: the landing zone is being swept';
    const c = s.crewOn(b.id);
    if (!c) { const n = s.waitingAhead(b.id); return `waiting for a free engineer crew${n > 0 ? ` (${n} job${n > 1 ? 's' : ''} ahead)` : ''}`; }
    if (b.clr?.length) return `${c.name} clearing ${s.scrubName()}, ${b.clr.length} tile${b.clr.length > 1 ? 's' : ''} to go`;
    return `${c.name} at work, ${Math.round((b.done ? b.upg.prog : b.prog) * 100)}%`;
  }
  function moneyOf(b) {     // a building's direct money a watch, in supplies: earnings less upkeep, wages and the goods it burns
    const s = sim(), d = B[b.type], crp = 1 / Math.max(0.2, s.price('sup'));
    if (!b.done) return 0;
    const w = s.work(b);
    let v = -s.upkeepOf(b) / (C.WEEK / C.DAY) - (d.staff || 0) * C.WAGE * crp;
    v += ((C.SALES[b.type] || 0) * s.capF(b) + s.stat(b, 'sales')) * crp * (b.off ? 0 : 1);
    v += s.stat(b, 'make') * w + (d.pump || 0) * w * GOODS.fuel.cost;
    if (d.burn) for (const g in d.burn) v -= d.burn[g] * GOODS[g].cost;
    if (d.pad) { const r = s.rates(); v += ((r.sup.deploy || 0) + (r.cr.deploy || 0) * crp) / Math.max(1, s.count('pad')); }
    return v;
  }
  const GOLD = { beauty: '#7cc96a', roads: '#9aa3a0', logistics: '#e6eadc', training: '#f5d547', living: '#7fe9e0', income: '#59ff8a', power: '#ffb03a', defence: '#ff6a4d', guns: '#ff6a4d', truth: '#c98bff', command: '#6aa8ff', industry: '#c8705a' };
  const roleOf = (k) => (GROUPS.find((g) => g[3].includes(k)) || ['command', 'COMMAND'])[0];
  function selPanel() {
    const s = sim(), p = $('fb-selp'), id = o.sel(), b = id && s.byId(id);
    let html = '';
    if (b) html = b.type === 'slab' ? foundCard(b) : buildingCard(b);
    p.hidden = !html;
    if (html !== selSig && (!html || !held(p) || !selSig)) { selSig = html; p.innerHTML = html; }
  }
  // a foundation's card: its kind and size, what stands on it, and RELAY to make it the next kind up where it lies
  function foundCard(b) {
    const s = sim(), S = SLABS[b.k] || SLABS.concrete, on = s.onSlab(b), kv = (k, v, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
    const st = !b.done ? ['warn', `Being laid: ${buildState(b)}`] : b.upg ? ['warn', `Being relaid as ${SLABS[b.upg.to].name.toLowerCase()}: ${buildState(b)}`] : ['ok', on.length ? `${on.length} building${on.length > 1 ? 's' : ''} on it` : 'Ready to build on'];
    const names = [...new Set(on.map((x) => B[x.type].name))].slice(0, 4).join(', ');
    const bits = [kv('KIND', esc(S.name)), kv('SIZE', `${b.w} × ${b.d} tiles · ${b.w * 8} × ${b.d * 8} m`), kv('CARRIES', esc(S.what)), names ? kv('ON IT', esc(names)) : ''].join('');
    const u = s.relayInfo(b), up = u.to ? `<button class="plate btn sm${u.ok ? ' go2' : ''}" data-fb="relay" title="${esc(u.ok ? `Relay it as ${SLABS[u.to].name.toLowerCase()} where it lies: what stands on it stays. ${SLABS[u.to].desc}` : u.why)}" ${u.ok ? '' : 'disabled'}>RELAY AS ${SLABS[u.to].short} · ${u.cost}</button>` : '';
    const btn = `<button class="plate btn sm danger" data-fb="del" ${on.length ? 'disabled title="Clear what stands on it first"' : ''}>${b.done ? 'TAKE UP +' + Math.round(b.cost * C.REFUND) : 'CANCEL +' + b.cost}</button>`;
    return `<div class="fph"><span>${esc(S.name.toUpperCase())}</span><button class="fx" data-fb="close" aria-label="Close">×</button></div><div class="sp-status ${st[0]}">${esc(st[1])}</div><div class="sp-body">${bits}<p>${esc(words(S.desc))}</p></div><div class="sp-btns">${up}${btn}</div>`;
  }
  function buildingCard(b) {
    const s = sim(), d = B[b.type], bits = [], kv = (k, v, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`, meter = (pc, col) => `<div class="meter"><i style="width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;
    if (s.hasStd(b.type)) { const k = s.stdOf(b); bits.push(kv('FORM', `${STD[k].name} <small>(${['on dirt', 'on gravel', 'on concrete'][k]})</small>`)); }
    if (!b.done || b.upg) { const pr = b.done ? b.upg.prog : b.prog; bits.push(kv(b.done ? 'UPGRADE TO ' + STD[b.upg.to].name.toUpperCase() : 'CONSTRUCTION', Math.round(pr * 100) + '%') + meter(pr * 100, 'var(--amber)') + kv('ENGINEERS', esc(buildState(b)))); }
    if (b.done && d.pw < 0) bits.push(kv('POWER', b.dark ? '<span class="down">none: it stands on bare ground</span>' : `${d.pw} · from its foundation`));
    if (b.type === 'yard') { const cs = s.crews.filter((c) => c.yard === b.id); bits.push(kv('CREW', cs.length ? cs.map((c) => `${esc(c.name)}: ${c.wait > 0 ? 'in training' : c.job == null ? 'free' : 'at work'}`).join('; ') : b.done ? 'waiting for 3 recruits' : 'none yet')); }
    if (b.done) {
      bits.push(`<div class="kv" title="${esc(CONDITION)}"><span>CONDITION</span><b class="${b.cond < 40 ? 'down' : ''}">${Math.round(b.cond)}%${b.cond < 40 ? ' · works at half' : b.cond < 70 ? ' · works at 85%' : ''}</b></div>` + meter(b.cond, b.cond < 40 ? 'var(--red)' : b.cond < 70 ? 'var(--amber)' : 'var(--text)'));
      if (d.crew) bits.push(kv('CREW', `${b.crew} / ${d.crew}${b.first ? ' · first' : ''}`, b.crew < d.crew ? 'warn' : ''));
      if (d.crew && b.crew < d.crew && !b.off && !s.freeHands) bits.push('<p class="warn">Every trooper is busy: more recruits, CREW FIRST here, or switch something off.</p>');
      if (d.pw > 0) bits.push(kv('POWER', `+${b.type === 'gen' ? Math.round(d.pw * s.crewFrac(b) * (b.stock.fuel > 0 ? 1 : 0)) : d.pw} · to the whole base`));
      const bar = (g, n, cap, label) => kv(label || GOODS[g].name.toUpperCase(), `${Math.floor(n)} / ${cap}`, n < cap * 0.15 ? 'down' : '') + meter(n / cap * 100, GOODS[g].color);
      if (d.store) for (const g in d.store) if (g !== 'rations') bits.push(bar(g, b.stock[g] || 0, s.storeCap(b, g)));     // (no rations)
      if (d.need) for (const g in d.need) bits.push(bar(g, b.stock[g] || 0, d.need[g], 'NEEDS ' + GOODS[g].name.toUpperCase()));
      if (d.pad) { const n = GKEYS.reduce((a, g) => a + (b.stock[g] || 0), 0); bits.push(kv('WAITING TO BE MOVED', Math.floor(n))); }
      if (d.eat) bits.push(kv('FEEDS', `${s.cap(b, 'eat')} troops a watch`));
      if (d.slots) { const n = s.troops.filter((t) => t.at === b.id).length; bits.push(kv('TRAINING NOW', `${n} / ${s.cap(b, 'slots')}`)); }
      if (d.trucks || d.lifts) { const vs = s.veh.filter((v) => v.home === b.id); bits.push(kv(d.trucks ? 'TRUCKS' : 'FORKLIFT', `${vs.filter((v) => v.job).length} of ${vs.length} on a run`)); }
      if (d.ward) { const w = s.troops.filter((t) => t.hurt > 0); bits.push(kv('PATIENTS', `${Math.min(w.length, d.ward)} of ${d.ward} beds`) + w.slice(0, 5).map((t) => kv(esc(t.name), days(t.hurt))).join('')); }
      if (d.watch) bits.push(kv('WATCHES', b.crew > 0 ? d.watch + ' tiles of wall' : 'nothing: no crew'));
      if (d.look && false) bits.push(kv('BEAUTY', b.seen ? `+${d.look} · seen from the bunks` : `+${Math.round(d.look / 2)} · <span class="warn">half: over ten tiles from the bunks</span>`));     // (GC 0.84)
      if (d.armour) for (const k of ['lrv', 'tank']) { const v = s.veh.find((x) => x.home === b.id && x.kind === k), w = b.wreck?.[k]; if (v || w) bits.push(kv(VEHICLES[k].name.toUpperCase(), v ? (v.mission ? 'on an operation' : 'ready') : `replacement in ${days(w)}`)); }
      if (d.squads) { const out = s.patrols.filter((q) => q.office === b.id).length; bits.push(`<div class="kv"><span>SQUADS KEPT OUT</span><b><button class="plate btn sm ic" data-fb="sq:-1">−</button> ${b.squads} <button class="plate btn sm ic" data-fb="sq:1">+</button></b></div>` + kv('IN THE FIELD NOW', out)); }
      if (d.beds) bits.push(kv('TROOPS HOUSED', s.cap(b, 'beds')));
      if (d.potty) bits.push(kv('CLEANLINESS', Math.round(b.clean ?? 100) + '%', (b.clean ?? 100) < 25 ? 'down' : '') + meter(b.clean ?? 100, (b.clean ?? 100) < 25 ? 'var(--red)' : 'var(--cyan)'));
      if (b.type === 'memorial') bits.push(kv('NAMES ON THE WALL', s.fallen.length));
      if (b.type === 'hq') bits.push(o.supplyRow());
      if (b.type === 'silo') bits.push(o.siloRow(b));
      // (piece 4) the standing, and what the next one asks for: RAISE below
      if (b.type === 'hq') { const n = s.nextStage(); bits.push(kv('STANDING', esc(C.STAGES[s.stage || 0].name)) + (n ? `<div class="kv"><span>TO ${esc(n.short)}</span><b>${s.stageCheck().map((c) => `<span class="${c.ok ? 'up' : 'down'}">${c.ok ? '✓' : '✕'} ${esc(c.text)}</span>`).join('<br>')}</b></div>` : '')); }
    }
    const crew = s.troops.filter((t) => t.job === b.id).slice(0, 6).map((t) => `${rankOf(t.missions)} ${esc(t.name)}`).join(', ');
    const out = d.need && Object.keys(d.need).find((g) => (b.stock[g] || 0) < 0.5);
    const quiet = b.done && s.silentWhy(b);
    const st = quiet && !b.off ? ['bad', `Silent: ${quiet}`] : !b.done ? ['warn', `Under construction: ${buildState(b)}`] : b.upg ? ['warn', `Upgrading, half pace: ${buildState(b)}`] : b.off ? ['warn', 'Switched off: its crew and power go elsewhere'] : out ? ['bad', `Out of ${GOODS[out].name.toLowerCase()}`]
      : b.dark ? ['bad', 'No power: it stands on bare ground. A foundation carries power to what stands on it'] : d.crew && b.crew < 1 ? ['bad', 'No crew'] : d.pw < 0 && s.power.ratio < 1 ? ['bad', 'Short of power'] : d.crew && b.crew < d.crew ? ['warn', `Short of crew, ${b.crew} of ${d.crew}`]
        : b.cond < 40 ? ['bad', 'Falling apart: repair it'] : ['ok', d.store ? 'Stocked and running' : 'Running'];
    const mv = b.done ? moneyOf(b) : 0, role = roleOf(b.type);
    const top = `<div class="sp-status ${st[0]}">${esc(st[1])}</div><div class="sp-money"><span>UPKEEP <b class="down">−${fmt(perWatch(s.upkeepOf(b)))}</b>/watch</span><span>NET <b class="${mv < 0 ? 'down' : 'up'}">${mv >= 0 ? '+' : '−'}${fmt(Math.abs(mv))}</b> SUP/watch</span><span class="role" style="color:${GOLD[role] || 'var(--dim)'}">${(GROUPS.find((g) => g[0] === role) || [0, 'COMMAND'])[1]}</span></div>`;
    const upg = (() => { if (!s.hasStd(b.type) || s.stdOf(b) >= 2 || b.upg || !b.done) return ''; const u = s.upgradeInfo(b); if (!u || u.to == null) return ''; return `<button class="plate btn sm${u.ok ? ' go2' : ''}" data-fb="upg" title="${esc(u.ok ? STD[u.to].desc : u.why)}" ${u.ok ? '' : 'disabled'}>UPGRADE TO ${STD[u.to].name.toUpperCase()} · ${u.cost}</button>`; })();
    const btns = [b.done && b.cond < 100 ? `<button class="plate btn sm" data-fb="rep" title="${esc(CONDITION)}" ${s.supplies < s.repairCost(b) ? 'disabled' : ''}>REPAIR · ${s.repairCost(b)}</button>` : '',
      b.done && d.crew ? `<button class="plate btn sm${b.first ? ' on' : ''}" data-fb="first" title="Crew this before anything else, taking hands from the least needed if nobody is free">CREW FIRST</button>` : '',
      b.done && (d.crew || d.pw < 0) ? `<button class="plate btn sm${b.off ? ' on' : ''}" data-fb="off">${b.off ? 'SWITCH ON' : 'SWITCH OFF'}</button>` : '', upg,
      b.type === 'hq' && b.done && s.nextStage() ? (() => { const ck = s.stageCheck(), ok = ck.every((c) => c.ok), n = s.nextStage(); return `<button class="plate btn sm${ok ? ' go2' : ''}" data-fb="raise" title="${esc(`Raise the base to ${s.stageSay((s.stage || 0) + 1)}: ${n.what} ` + ck.map((c) => (c.ok ? '✓ ' : '✕ ') + c.text).join('; '))}" ${ok ? '' : 'disabled'}>RAISE TO ${n.short} · ${fmt(n.sup || 0)}</button>`; })() : '',
      b.type === 'hq' ? `<button class="plate btn sm" data-b="hq" title="Strike the Command Post and set it up somewhere else: pick the new spot on the ground (R turns it). ${s.postMoveCost() ? s.postMoveCost() + ' supplies.' : 'Free while it stands alone.'} Not while the base is under attack.">MOVE${s.postMoveCost() ? ' · ' + s.postMoveCost() : ''}</button>` : d.fixed ? '' : `<button class="plate btn sm danger" data-fb="del">${b.done ? 'DEMOLISH +' + Math.round((b.cost ?? d.cost) * C.REFUND) : 'CANCEL +' + (b.cost ?? d.cost)}</button>`].filter(Boolean).join('');
    return `<div class="fph"><span>${esc(d.name.toUpperCase())}</span><button class="fx" data-fb="close" aria-label="Close">×</button></div>${top}<div class="sp-body">${bits.join('')}<p>${esc(d.desc || '')}</p>${crew ? `<p>On duty: ${crew}</p>` : ''}</div><div class="sp-btns">${btns}</div>`;
  }

  // ---------------------------------------------------------------- clicks
  function onClick(e) {
    const s = sim();
    if (offices.click(e)) return;     // (GC 0.82) the Offices' window and the dock
    { const mk = e.target.closest('[data-mk]'); if (mk) { o.select(+mk.dataset.mk); return; } }     // (GC 0.85) a mark over a building: its card
    { const ln = e.target.closest('[data-lens]'); if (ln) { flash(ln.title || ''); return; } }     // (piece 7: no Offices window; the warning says it all)
    const wd = e.target.closest('[data-w]'); if (wd && root.contains(wd)) { if (s.callIn) { flash('Set down the Command Post first: the base begins there.'); audio.deny(); return; } const W = WORDS.find((x) => x[0] === wd.dataset.w); if (W) { if (wordOf(group)[0] === W[0]) buildOpen = !buildOpen; else { buildOpen = true; group = lastIn[W[0]] || W[2][0]; } if (o.tool()) o.setTool(o.tool()); audio.click(); buildBar(true); } return; }     // (a build word)
    const g = e.target.closest('[data-g]'); if (g && root.contains(g)) { const k = g.dataset.g; buildOpen = k === group && !g.closest('#fb-items') ? !buildOpen : true; group = k; if (o.tool()) o.setTool(o.tool()); audio.click(); buildBar(true); return; }
    if (e.target.closest('[data-snap]')) { snapMode = SNAPS[(SNAPS.indexOf(snapMode) + 1) % SNAPS.length]; audio.click(); buildBar(true); return; }
    const bi = e.target.closest('[data-b]'); if (bi) { const k = bi.dataset.b; if (LINES[k] && LINES[k].k) { const lk = s.equipLock(LINES[k].k); if (lk) { flash(`${LINES[k].name}: ${lk.toLowerCase()} (MAKE, then INDUSTRY).`); audio.deny(); return; } } if (k.startsWith('slab:') && s.slabLock(k.slice(5))) { flash(`${SLABS[k.slice(5)].name}: ${s.slabLock(k.slice(5)).replace(/^N/, 'n')}.`); audio.deny(); return; } if (B[k] && s.locked(k)) { flash(`${B[k].name} needs ${s.locked(k).join(' and ')} first.`); audio.deny(); return; } o.setTool(k); buildBar(true); return; }
    const call = e.target.closest('[data-call]'); if (call) { const [id, y] = call.dataset.call.split(':').map(Number); s.answer(id, !!y); audio.click(); boardSig = ''; board(); offices.render(true); return; }
    const dec = e.target.closest('[data-dec]'); if (dec) { const [id, i] = dec.dataset.dec.split(':').map(Number); if (s.decide(id, i)) audio.click(); else audio.deny(); boardSig = ''; board(); offices.render(true); return; }
    const gr = e.target.closest('[data-grade]'); if (gr && !gr.closest('#fb-mins')) { const [id, g] = gr.dataset.grade.split(':'); const r = s.gradeTroop(+id, g); if (r) { flash(r.text, r.off > 1 ? 'down' : r.off ? 'warn' : 'up'); if (r.off > 1) audio.deny(); else audio.click(); } boardSig = ''; board(); readouts(); return; }     // (GC 0.83)
    const of = e.target.closest('[data-offer]'); if (of) { const r = s.takeOffer(+of.dataset.offer); if (!r.ok) { flash(r.why || 'Not now.'); audio.deny(); } else audio.click(); boardSig = ''; board(); offices.render(true); return; }
    const so = e.target.closest('[data-so],[data-sc]'); if (so) { if (s.setSupplyPlan(so.dataset.so ? 'mode' : 'cap', so.dataset.so || +so.dataset.sc)) audio.click(); selSig = ''; selPanel(); return; }
    const nk = e.target.closest('[data-nk]'); if (nk) { if (s.shipNuke(+nk.dataset.nk)) audio.click(); else audio.deny(); selSig = ''; selPanel(); return; }
    const f = e.target.closest('[data-fb]'); if (!f) return;
    const a = f.dataset.fb, b = o.sel() && s.byId(o.sel());
    if (a === 'fold') { const or = $('fb-orders'); or.classList.toggle('min'); f.textContent = or.classList.contains('min') ? '+' : '–'; return; }
    if (a === 'slow' || a === 'fast') { const sp = o.ui.speeds, i = Math.max(0, Math.min(sp.length - 1, sp.indexOf(o.ui.speed) + (a === 'fast' ? 1 : -1))); o.ui.speed = sp[i]; $('th-speed').textContent = o.ui.speed + '×'; if (o.ui.paused) $('th-pause').click(); else audio.click(); readouts(); return; }
    if (a === 'pause') { $('th-pause').click(); readouts(); return; }
    if (a.startsWith('o:')) { const [, t, sub] = a.split(':'); if (offices.isOpen() && offices.tab() === t && !sub) offices.close(); else offices.open(t, sub); audio.click(); return; }     // (GC 0.82)
    if (a === 'callwave') { if (s.waveNow()) { audio.click(); readouts(); } else audio.deny(); return; }
    if (a === 'buy') { if (s.buySupplies()) { audio.click(); readouts(); } else { audio.deny(); flash('Not enough credits for 100 supplies.'); } return; }
    if (a === 'close') { o.clearSel(); return; }
    if (a === 'turn') { o.turn(); return; }
    if (a === 'photo') { o.photo(true); return; }
    if (!b) return;
    if (a === 'rep') { if (s.repair(b.id)) { audio.click(); o.toast('Repaired: back to 100%'); } else audio.deny(); }
    else if (a === 'first') { if (s.crewFirst(b.id)) audio.click(); }
    else if (a === 'off') { s.toggle(b.id); audio.click(); }
    else if (a === 'relay') { const u = s.relay(b.id); if (!u || u.ok === false) { flash((u && u.why) || 'Not now.'); audio.deny(); } else { audio.click(); buildBar(true); } }
    else if (a === 'raise') { const u = s.raise(); if (!u.ok) { flash(u.why || 'Not now.'); audio.deny(); } else { audio.coin ? audio.coin() : audio.click(); buildBar(true); boardSig = ''; } }
    else if (a === 'upg') { const u = s.upgrade(b.id); if (!u || u.ok === false) { flash((u && u.why) || 'Not now.'); audio.deny(); } else audio.click(); }
    else if (a.startsWith('sq:')) { s.setSquads(b.id, b.squads + +a.slice(3)); audio.click(); }
    else if (a === 'del') { o.demolish(); return; }
    selSig = ''; selPanel(); readouts();
  }

  // ---------------------------------------------------------------- (GC 0.85) SHOW, DON'T TELL
  // THE LENS: an Offices page colours the base for what it is about, and draws on the ground what explains it
  let lensKey = null, lensT = 0;
  const mixc = (a, b, t) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), A = p(a), Bc = p(b), k = Math.max(0, Math.min(1, t)); return '#' + A.map((v, i) => Math.round(v + (Bc[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const GREY = '#59605c';
  function lensColor(s, b, k) {
    const d = B[b.type];
    if (k === 'pop') { if (d.beds) return '#4fb4ff'; if (d.slots) return '#f5d547'; if (d.crew && b.done) return b.off ? GREY : b.crew >= d.crew ? '#3fe07a' : b.crew > 0 ? '#ffb648' : '#ff4d3a'; return GREY; }
    if (k === 'bud') { if (!b.done) return GREY; const v = moneyOf(b); return v >= 0 ? mixc(GREY, '#3fe07a', 0.25 + v / 25) : mixc(GREY, '#ff4d3a', 0.25 - v / 25); }
    if (k === 'eff') { if (!b.done) return GREY; if (b.dark) return '#ff4d3a'; if (d.crew && b.crew < d.crew && !b.off) return '#ffb648'; if (d.pw > 0) return '#ffffff'; return d.pw < 0 || d.crew ? '#3fe07a' : GREY; }
    if (k === 'hap') { if (d.look) return b.seen ? '#7cf07a' : '#d8e07a'; if (d.beds) return '#4fb4ff'; if (d.prop || d.mor) return '#c98bff'; return GREY; }
    if (k === 'ops') { if (d.watch || d.guns || d.squads) return '#ff6a4d'; if (d.slots || d.pad) return '#f5d547'; return GREY; }
    if (k === 'land') { if (['lookout', 'patrol', 'shelter', 'turret', 'shield'].includes(b.type)) return '#ff6a4d'; if (s.sites && s.sites.some((q) => q.b === b.id || (b.x <= q.x && q.x < b.x + b.w && b.z <= q.z && q.z < b.z + b.d))) return '#f5d547'; return GREY; }     // (the strongpoints that take held sites; what stands on a site)
    return GREY;
  }
  function reachList(s) { return s.b.filter((b) => b.done && B[b.type].beds).map((b) => ({ x: b.x + b.w / 2, z: b.z + b.d / 2, r: 10 + b.w / 2, col: '#7cf07a' })); }     // where beauty counts in full
  function routesNow(s) {     // the routes goods take: pad to storage, storage to the buildings that use them, and the runs on now
    const done = s.b.filter((b) => b.done), mid = (b) => [b.x + b.w / 2, b.z + b.d / 2], out = new Map();
    const nearest = (b, list) => list.filter((x) => x !== b).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0];
    const add = (a, b, g, live) => { const k = `${a.id}>${b.id}:${g}`, r = out.get(k); if (r) { r.live ||= live; return; } out.set(k, { a: mid(a), b: mid(b), col: GOODS[g].color, live, g }); };
    const pads = done.filter((b) => B[b.type].pad);
    for (const g of GKEYS) {
      const stores = done.filter((b) => s.storeCap(b, g) && !B[b.type].pump);
      for (const p of pads) { const d = nearest(p, stores); if (d) add(p, d, g); }
      for (const b of done) if (s.needCap(b, g)) { const src = nearest(b, stores.length ? stores : pads); if (src) add(src, b, g); }
    }
    for (const v of s.veh) if (v.job && v.job.g) { const a = s.byId(v.job.src), b = s.byId(v.job.dst); if (a && b) add(a, b, v.job.g, true); }
    return [...out.values()];
  }
  function applyLens() {
    const v = view(), s = sim(); if (!v || !s) return; const k = lensKey;
    try {
      if (!k) { v.setInfo(null); v.setCover(null); v.setRoutes(null); return; }
      v.setInfo(new Map(s.b.filter((b) => b.type !== 'slab').map((b) => [b.id, lensColor(s, b, k)])), false);     // (GC 0.87: not the foundations)
      v.setCover(k === 'hap' ? reachList(s) : null);
      v.setRoutes(k === 'eff' ? routesNow(s) : null);
    } catch (err) { console.error(err); }
  }
  let foldedFor = null;     // the build bar's cards fold while a lens is open, so the base can be seen; they come back after
  function setLens(k) {
    lensKey = k || null; lensT = 0; applyLens(); $('s-theatre').classList.toggle('lens', !!lensKey); if (o.onLens) o.onLens(lensKey);
    if (lensKey && foldedFor == null && !o.tool()) { foldedFor = buildOpen; buildOpen = false; buildBar(true); }
    else if (!lensKey && foldedFor != null) { buildOpen = foldedFor; foldedFor = null; buildBar(true); }
  }
  // THE MARKS: what is wrong with a building, as an icon over it. A click opens its card
  const MK = { silent: ['star', 'r', 'Silent: '], dark: ['power', 'r', 'No power: it stands on bare ground. A foundation carries power to what stands on it.'], crew0: ['person', 'r', 'No crew'], crew: ['person', 'a', 'Short of crew'], stock: ['box', 'r', 'Out of '], dry: ['drop', 'a', 'No water'], foul: ['potty', 'a', 'No sewage'], worn: ['wrench', 'r', 'Falling apart: tap it and REPAIR'], noise: ['noise', 'a', 'Noise or fuel next to the bunks'], off: ['off', 'g', 'Switched off'] };
  const markEls = new Map();
  function markOf(s, b) {
    const d = B[b.type]; if (!b.done) return null;
    if (b.off) return ['off'];
    { const q = s.silentWhy(b); if (q && q !== 'switched off') return ['silent', q]; }     // (piece 5: a gun says why it is silent)
    if (b.dark) return ['dark'];
    if (d.crew && b.crew < 1) return ['crew0'];
    const out = d.need && Object.keys(d.need).find((g) => (b.stock[g] || 0) < 0.5); if (out) return ['stock', GOODS[out].name.toLowerCase()];
    if (b.cond < 40 && b.type !== 'hq') return ['worn'];
    if (d.crew && b.crew < d.crew) return ['crew'];
    return null;
  }
  function marks() {
    const s = sim(), box = $('fb-marks'); if (!s || !box) return;
    const want = new Map(); for (const b of s.b) { const m = markOf(s, b); if (m) want.set(b.id, m); }
    for (const [id, el] of markEls) if (!want.has(id)) { el.remove(); markEls.delete(id); }
    for (const [id, [k, x]] of want) {
      let el = markEls.get(id); if (!el) { el = document.createElement('button'); el.dataset.mk = id; box.appendChild(el); markEls.set(id, el); }
      const sig = k + (x || ''); if (el._sig !== sig) { el._sig = sig; el.className = 'mk ' + MK[k][1]; el.innerHTML = icon(MK[k][0]); el.title = MK[k][2] + (x || ''); }
    }
  }
  function placeMarks() {
    const v = view(), s = sim(); if (!v || !s || !markEls.size) return;
    const st = $('th-stage').getBoundingClientRect(), far = v.zoom > 80;
    for (const [id, el] of markEls) {
      const b = s.byId(id), g = v.bm && v.bm.get(id), p = b && !far ? v.toScreen(b.x + b.w / 2, b.z + b.d / 2, (g?.userData.top || 1) + 0.5) : null;
      if (!p) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
      el.style.display = ''; el.style.transform = `translate(${Math.round(p[0] - st.left)}px, ${Math.round(p[1] - st.top)}px)`;
    }
  }
  // THE FLOATS: money made or spent rises off where it happened, and fades
  const floats = [];
  function addFloat(text, cls, at) {
    const box = $('fb-floats'); if (!box || !text) return;
    const el = document.createElement('div'); el.className = 'fl ' + (cls || ''); el.textContent = text; box.appendChild(el);
    floats.push({ el, t: 0, ...at }); while (floats.length > 30) floats.shift().el.remove();
  }
  function floatWorld(x, z, y, text, cls) { addFloat(text, cls, { x, z, y }); }
  function floatAt(target, text, cls) { const r = target.getBoundingClientRect(), st = $('th-stage').getBoundingClientRect(); addFloat(text, cls, { sx: r.left + r.width / 2 - st.left, sy: r.top - st.top }); }
  function cash(ev) {
    const s = sim(), b = s.byId(ev.id); if (!b) return;
    const parts = []; if (ev.sup) parts.push(`${ev.sup > 0 ? '+' : '−'}${fmt(Math.abs(ev.sup))} SUP`); if (ev.cr) parts.push(`${ev.cr > 0 ? '+' : '−'}${fmt(Math.abs(ev.cr))} CR`);
    const g = view()?.bm?.get(b.id); floatWorld(b.x + b.w / 2, b.z + b.d / 2, (g?.userData.top || 1) + 0.8, parts.join('  '), (ev.sup || 0) + (ev.cr || 0) >= 0 ? 'up' : 'down');
  }
  function placeFloats(dt) {
    if (!floats.length) return;
    const v = view(), st = $('th-stage').getBoundingClientRect(), LIFE = 2.4;
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.t += dt;
      if (f.t > LIFE) { f.el.remove(); floats.splice(i, 1); continue; }
      let px, py;
      if (f.sx != null) { px = f.sx; py = f.sy; } else { const p = v && v.toScreen(f.x, f.z, f.y); if (!p) { f.el.style.opacity = 0; continue; } px = p[0] - st.left; py = p[1] - st.top; }
      f.el.style.transform = `translate(${Math.round(px)}px, ${Math.round(py - f.t * 26)}px) translate(-50%, -100%)`; f.el.style.opacity = Math.min(1, (LIFE - f.t) / 0.6);
    }
  }

  // ---------------------------------------------------------------- the tip and the flash
  function tip(html, x, y, above) {
    const t = $('fb-tip'); t.innerHTML = html; t.hidden = false; t.classList.remove('pcard');
    const r = t.getBoundingClientRect(), host = $('th-stage').getBoundingClientRect();
    t.style.left = Math.min(host.width - r.width - 6, Math.max(6, x - host.left - r.width / 2)) + 'px';
    t.style.top = Math.max(4, (above ? y - host.top - r.height - 4 : y - host.top + 14)) + 'px';
  }
  function hideTip() { const t = $('fb-tip'); if (t) { t.hidden = true; t.classList.remove('pcard'); } curTip = false; }
  // (GC 0.84) while placing: why it cannot go where the pointer is, beside the pointer
  let curTip = false;
  function pointerTip(text, x, y) { if (text) { tip(`<span class="warn">${esc(words(text))}</span>`, x, y - 16, true); curTip = true; } else if (curTip && flashT <= 0) hideTip(); }
  // (GC 0.86) while placing a building: a blueprint's label at the pointer. What it is, what it costs, what it would reach from
  // here and how many it would serve, and whether it can go here (and if not, why not)
  function placeCard(k, c, x, y, at) {
    if (!k) { pointerTip(null); return; }
    const s = sim(), d = B[k], spec = o.specOf(k), cost = s.costOf(k, spec), sup = k === 'hq' ? (s.post() ? s.postMoveCost() : 0) : c && c.cost != null ? c.cost : Math.round(typeof cost === 'object' ? cost.sup ?? cost.cost ?? 0 : cost);
    const up = d.up ? ` · −${perWatch(d.up * (s.hasStd(k) ? STD[c && c.std != null ? c.std : formMin(k)].up : 1))}/watch` : '', pw = d.pw < 0 ? ` · ${d.pw}⚡` : '';
    let reach = '';
    if (s.hasStd(k) && c && c.std != null) reach += `<span class="pc-r">${icon('found')}as a ${STD[c.std].name.toLowerCase()} here</span>`;
    { const lift = (d.mor || 0) + (d.prop || 0) * 0.5 + (d.look || 0) * 0.6; if (lift >= 0.5) reach += `<span class="pc-r">${icon('star')}Morale +${Math.round(lift)}</span>`; }     // (piece 6: one mood)
    const ok = c.ok ? `<span class="pc-ok">✓ ${k === 'hq' ? (s.post() ? 'MOVE IT HERE' : 'THE BASE BEGINS HERE') + ' · R TURNS IT' : 'CAN BUILD HERE'}</span>` : `<span class="pc-no">✕ ${esc(words(c.why || 'Not here'))}</span>`;
    tip(`<div class="pc"><b>${esc(d.name.toUpperCase())}</b><span class="pc-c${s.supplies < sup ? ' poor' : ''}">${k === 'hq' && !sup ? 'FREE' : sup + ' SUP'}${up}${pw}</span>${reach}${ok}</div>`, x + 130, y + 4, false);
    $('fb-tip').classList.add('pcard'); curTip = true;
  }
  function flash(text, cls = 'warn') { const top = $('fb-build').getBoundingClientRect().top || innerHeight - 200; tip(`<span class="${cls}">${esc(words(text))}</span>`, innerWidth / 2, top - 8, true); flashT = cls === 'warn' ? 2.4 : 4; }

  // ---------------------------------------------------------------- layout: keep the panels out of each other's way
  // (4 December 2026, a clear screen) the next wave's side, off screen: a red pointer at the edge of the view toward it,
  // with its countdown; a click on it swings the view there
  function threatPin() {
    let el = $('fb-threat'); const v = view(), sp = v?.wave3d?.threatAt, st = $('th-stage').getBoundingClientRect();
    if (!sp) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('button'); el.id = 'fb-threat'; el.type = 'button'; el.title = 'The next wave forms up there: click to look'; root.appendChild(el); el.onclick = () => { const p = v.wave3d?.threatAt; if (p) { v.lookAt(p.x + p.ax * 0.45, p.z + p.az * 0.45); audio.click(); } }; }
    const p = v.toScreenAny(sp.x, sp.z, 1), x = p[0] - st.left, y = p[1] - st.top;
    const m = 46, W = st.width, H = st.height - 150, on = !p[2] && x > m && x < W - m && y > 70 && y < H;
    const s = sim(), n = s.raid?.n, t = Math.ceil(s.waveIn?.() ?? 0), txt = `${n ? `WAVE ${n}` : 'WAVE'}${s.raid?.clock ? ` · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : ''}`;
    if (on) { el.hidden = true; return; }
    const cx = W / 2, cy = (70 + H) / 2; let dx = x - cx, dy = y - cy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const k = Math.min((W / 2 - m) / Math.max(1e-3, Math.abs(dx)), ((H - 70) / 2 - 10) / Math.max(1e-3, Math.abs(dy)));
    el.hidden = false; if (el.textContent !== txt) el.innerHTML = `<i style="transform:rotate(${Math.atan2(dy, dx)}rad)">➤</i><b>${txt}</b>`; else el.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    el.style.transform = `translate(${Math.round(cx + dx * k)}px, ${Math.round(cy + dy * k)}px) translate(-50%, -50%)`;
  }
  function layout(dt) {
    if (!root || root.hidden) return;
    if (flashT > 0 && (flashT -= dt) <= 0) hideTip();
    placeMarks(); placeFloats(dt); threatPin();
    const st = $('th-stage').getBoundingClientRect(), bar = $('fb-build').getBoundingClientRect(), barTop = bar.top - st.top;
    $('th-stage').style.setProperty('--fb-bottom', (st.height - barTop + 8) + 'px');     // the guide sits on the build bar
    const co = $('th-coach'), coTop = co && !co.hidden ? co.getBoundingClientRect().top - st.top : barTop;
    const or = $('fb-orders'); or.style.maxHeight = Math.max(60, Math.min(barTop, coTop) - 16) + 'px';     // the task board stops above them
    const sp = $('fb-selp'); if (!sp.hidden) sp.style.maxHeight = Math.max(140, barTop - 16) + 'px';
    const mi = $('fb-mins'); if (mi && !mi.hidden) mi.style.maxHeight = Math.max(200, barTop - 16) + 'px';     // (GC 0.85) the lens panel stops above the build bar
  }

  // every 0.3 s
  function tick() {
    if (!root || root.hidden) return;
    readouts(); board(); selPanel(); offices.render(); marks();
    if (lensKey && (lensT += 1) % 5 === 0) applyLens();
    if (group === 'found' && (ivT = (ivT + 1) % 10) === 0) buildBar();
    else buildBar();
    view().zoneStrong = false;
  }

  // (piece 7) keys 1 to 5: a build word, opened (or folded, pressed again)
  function word(i) {
    const W = WORDS[i]; if (!W) return; const s = sim();
    if (s.callIn) { flash('Set down the Command Post first: the base begins there.'); audio.deny(); return; }
    const b = $('fb-groups').querySelector(`[data-w=${W[0]}]`); if (b) b.click();
  }
  return { openGroup: (k) => { group = k; buildOpen = true; buildBar(true); }, word, lensKey: lensKeyed, mount, show, reset, tick, layout, buildBar, selPanel, board, flash, pointerTip, placeCard, slabCard, cash, floatWorld, offices: () => offices, snap: () => snapMode, cycleSnap: () => { snapMode = SNAPS[(SNAPS.indexOf(snapMode) + 1) % SNAPS.length]; buildBar(true); }, group: () => group };
}
