// THE FLEET BATTLE'S SETUP (GC 0.99): a skirmish from PLAY. The enemy, how big a battle, your fleet (a ready-made one or
// your own, ship by ship, within the budget), how hard, and the world over which it is fought. The enemy's fleet is built
// to the same budget, times the difficulty; and where in the orbit (the light: day side, terminator, the world's shadow). The last choices are kept in this browser.
// (GC 0.99.8) Or A RAID ON YOUR STATION (docs/vision/space-battle.md section 6, "a station raid"): no fleet, your station (a small
// one, a large one, or yours) with its guard of small ships and its squadron, against a raid of their escorts sized to it
// (js/space/station.js stationGuard, raidBudget, raidFleet).
// (GC 0.99.9) Or the SET BATTLES (js/space/ladder.js): four battles in order, each teaching one enemy with one plain line; the first
// thing a newcomer sees, a step opening when the one before it is won.
import { SHIPS, FACTIONS, STATIONS } from './config.js';
import { stationGuard, raidBudget, raidFleet, stationPlatforms } from './station.js';
import { WORLD_TYPES } from '../orbit/planets.js';
import { LADDER, ladderWon, stepOpen, nextStep, ladderArgs, firstDone, firstArgs } from './ladder.js';

const KEY = 'ofgc.space.setup';
const SIZES = { small: { name: 'SMALL', budget: 3200, note: 'about 6 ships a side' }, medium: { name: 'MEDIUM', budget: 6500, note: 'about 10' }, large: { name: 'LARGE', budget: 13000, note: 'about 20' } };
const LEVELS = { easy: { name: 'EASY', k: 0.8 }, normal: { name: 'NORMAL', k: 1 }, hard: { name: 'HARD', k: 1.25 } };
const ENEMIES = { foundry: { name: 'THE FOUNDRY', ok: true }, molt: { name: 'THE MOLT', ok: true }, talon: { name: 'THE TALON', ok: true } };     // (GC 0.99.8) all three
const STATION_NAME = { none: 'NONE', small: 'A SMALL ONE OF YOURS', large: 'A LARGE ONE OF YOURS', yours: 'YOUR STATION', theirs: 'THEIRS: ATTACK IT' };     // (GC 0.99.5) a station over the battle (theirs: the enemy's own)
const KIND_NAME = { ladder: 'SET BATTLES', fleet: 'FLEET AGAINST FLEET', raid: 'A RAID ON YOUR STATION' };     // (GC 0.99.8; 0.99.9 the set battles, first)
const RAID_STATION = { small: { name: 'A SMALL ONE', level: 2 }, large: { name: 'A LARGE ONE', level: 4 }, yours: { name: 'YOUR STATION', level: 3 } };
const ORBIT_NAME = { random: 'ANY', day: 'DAY SIDE', terminator: 'TERMINATOR', shadow: "THE WORLD'S SHADOW" };     // (GC 0.99.4) where in the orbit: the light
const WORLD_NAME = { mars: 'RED DESERT', ice: 'ICE', highlands: 'HIGHLANDS', desert: 'DUNES', jungle: 'JUNGLE', moon: 'BARE ROCK' };
// a ready-made fleet: the classes it buys, in turn, till the budget is spent
const MIXES = {
  balanced: { name: 'BALANCED', list: ['cruiser', 'frigate', 'corvette', 'destroyer', 'frigate', 'corvette', 'carrier', 'frigate', 'destroyer', 'corvette'] },
  line:     { name: 'BATTLE LINE', list: ['cruiser', 'frigate', 'frigate', 'corvette', 'cruiser', 'destroyer', 'frigate', 'corvette'] },
  carrier:  { name: 'CARRIER GROUP', list: ['carrier', 'corvette', 'frigate', 'corvette', 'destroyer', 'carrier', 'corvette', 'frigate'] },
  wolves:   { name: 'WOLF PACK', list: ['destroyer', 'corvette', 'destroyer', 'frigate', 'corvette', 'destroyer', 'corvette'] },
};
const CLASSES = ['corvette', 'frigate', 'destroyer', 'cruiser', 'carrier', 'battleship'];     // (GC 0.99.13: the battleship, one at most)
const MAXOF = { battleship: 1 };
const keyOf = (faction, cls) => `${faction}_${cls}`;
export function buildFleet(faction, budget, mix = 'balanced') {
  const list = (MIXES[mix] || MIXES.balanced).list, out = []; let left = budget, i = 0, miss = 0;
  while (miss < list.length) { const k = keyOf(faction, list[i % list.length]); i++; const D = SHIPS[k]; if (D && D.cost <= left) { out.push(k); left -= D.cost; miss = 0; } else miss++; }
  if (!out.length) out.push(keyOf(faction, 'corvette'));
  return out;
}
const cost = (ships) => ships.reduce((a, k) => a + (SHIPS[k] ? SHIPS[k].cost : 0), 0);
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* no storage: it is only a convenience */ } };

export function openSetup({ app, audio, modal, first = false }, go) {
  // (December 2026, docs/BEST-PRACTICES.md 1.1: no setup before the first play) a newcomer, or TUTORIAL on the card: the first fight
  if (first || !firstDone()) { modal.hidden = true; return go(firstArgs()); }
  // (GC 0.99.9, played by touch at 1366 x 768: the setup is taller than the screen and FIGHT was below it) FIGHT and BACK stay at
  // the bottom of the setup as it scrolls; on a touch screen its choices are a finger's size
  if (!document.getElementById('sp-setup-style')) { const st = document.createElement('style'); st.id = 'sp-setup-style';
    st.textContent = '.sp-setup .sp-gorow { position: sticky; bottom: -10px; z-index: 2; background: var(--plate); padding: 8px 0 6px; margin-top: 8px; } @media (any-pointer: coarse) { .sp-setup .btn.sm { min-height: 44px; } .sp-setup .btn { min-height: 44px; } }';
    document.head.appendChild(st); }
  const was = read() || {};
  const S = { enemy: ENEMIES[was.enemy] && ENEMIES[was.enemy].ok ? was.enemy : 'foundry', size: SIZES[was.size] ? was.size : 'medium', level: LEVELS[was.level] ? was.level : 'normal', mix: MIXES[was.mix] || was.mix === 'custom' ? was.mix : 'balanced', world: was.world || 'random', orbit: ORBIT_NAME[was.orbit] ? was.orbit : 'random', station: STATION_NAME[was.station] ? was.station : 'none', counts: was.counts || null,
    kind: KIND_NAME[was.kind] ? was.kind : 'ladder', step: null, rstation: RAID_STATION[was.rstation] ? was.rstation : 'small' };
  let mine = null; try { mine = localStorage.getItem('ofgc.solo.orbit') ? 'ofgc.solo.orbit' : null; } catch { /* no storage */ }
  // (GC 0.99.9, played through: a small or medium fleet never broke a Foundry station or a Molt hive, a large one did) attacking
  // their station takes a large fleet; their fleet there is half ours, the station and its defences the other half
  const siege = () => S.station === 'theirs', size = () => (siege() ? 'large' : S.size);
  const budget = () => SIZES[size()].budget;
  const fleet = () => S.mix === 'custom' ? CLASSES.flatMap((c) => Array(Math.max(0, (S.counts && S.counts[c]) || 0)).fill(keyOf('fed', c))) : buildFleet('fed', budget(), S.mix);
  // (GC 0.99.8) the raid: which station (yours only if one is saved), its level, its guard, and the raid sized to it
  const rst = () => (!RAID_STATION[S.rstation] || (S.rstation === 'yours' && !mine) ? 'small' : S.rstation), rlevel = () => RAID_STATION[rst()].level;
  const guardText = () => { const c = {}; for (const k of stationGuard(rlevel())) c[SHIPS[k].name] = (c[SHIPS[k].name] || 0) + 1; return Object.entries(c).map(([n, k]) => `${k} ${n.toLowerCase()}${k > 1 ? 's' : ''}`).join(' and '); };
  const remember = () => write({ enemy: S.enemy, size: S.size, level: S.level, mix: S.mix, world: S.world, orbit: S.orbit, station: S.station, counts: S.counts, kind: S.kind, rstation: S.rstation });
  // (GC 0.99.9) the set battles: each step, whether it is won, open or still shut; the one picked (the first not yet won)
  const won = ladderWon(), step = () => (S.step != null && stepOpen(S.step, won) ? S.step : nextStep(won));
  const ENAME = { foundry: 'THE FOUNDRY', talon: 'THE TALON', molt: 'THE MOLT' };
  const chip = (group, k, label, on, ok = true) => `<button class="plate btn sm${on ? ' on' : ''}" data-g="${group}" data-k="${k}" ${ok ? '' : 'disabled'}>${label}</button>`;
  function draw() {
    const f = fleet(), spent = cost(f), over = spent > budget(), counts = {}, raid = S.kind === 'raid'; for (const k of f) counts[SHIPS[k].cls] = (counts[SHIPS[k].cls] || 0) + 1;
    const fleetPart = `
      <h3>HOW BIG</h3><div class="row wrap">${Object.entries(SIZES).map(([k, z]) => chip('size', k, `${z.name} <small>${z.budget.toLocaleString('en-US')} CR · ${z.note}</small>`, size() === k, !siege() || k === 'large')).join('')}</div>${siege() ? '<p class="dim">A station is a fortress: attacking one takes a large fleet. Their own fleet there is half yours; the station and its defences are the rest.</p>' : ''}
      <h3>YOUR FLEET</h3><div class="row wrap">${Object.entries(MIXES).map(([k, m]) => chip('mix', k, m.name, S.mix === k)).join('')}${chip('mix', 'custom', 'YOUR OWN', S.mix === 'custom')}</div>
      <div class="sp-build">${CLASSES.map((c) => { const D = SHIPS[keyOf('fed', c)], n = counts[c] || 0; return `<div class="sp-cls"><b>${D.name.toUpperCase()}</b><small>${D.cost} CR · ${D.role}</small><span class="row"><button class="plate btn sm" data-g="dec" data-k="${c}">−</button><i>${n}</i><button class="plate btn sm" data-g="inc" data-k="${c}" ${spent + D.cost > budget() || n >= (MAXOF[c] ?? 99) ? 'disabled' : ''}>+</button></span></div>`; }).join('')}</div>
      <p class="${over ? 'warn' : 'dim'}">${spent.toLocaleString('en-US')} of ${budget().toLocaleString('en-US')} CR · ${f.length} ship${f.length === 1 ? '' : 's'}${over ? ' · over the budget' : ''}</p>`;
    const raidPart = `
      <h3>YOUR STATION</h3><div class="row wrap">${Object.entries(RAID_STATION).map(([k, r]) => chip('rstation', k, `${r.name} <small>LEVEL ${r.level}${k === 'yours' && !mine ? ' · NONE SAVED' : ''}</small>`, rst() === k, k !== 'yours' || !!mine)).join('')}</div>
      <p class="dim">No fleet of yours: the station fights with its own defence, its ${stationPlatforms(rlevel()).length} gun platform${stationPlatforms(rlevel()).length > 1 ? 's' : ''}, its guard of ${guardText()} and the squadron from its hangars. Their raid: about ${Math.round(raidBudget(rlevel()) * LEVELS[S.level].k).toLocaleString('en-US')} CR of escorts.</p>`;
    const L = S.kind === 'ladder', st = step(), cur = LADDER[st];
    const ladderPart = `
      <h3>THE SET BATTLES</h3><p class="dim">Four battles in order, each one teaching an enemy. Win one to open the next.</p>
      <div class="row wrap">${LADDER.map((s, i) => chip('step', i, `${i + 1}. ${s.name} <small>${ENAME[s.enemy]}${s.raid ? ' · A RAID' : ''} · ${won.includes(s.id) ? 'WON' : stepOpen(i, won) ? 'OPEN' : 'SHUT'}</small>`, st === i, stepOpen(i, won))).join('')}</div>
      <p class="sp-lesson"><b>${st + 1}. ${cur.name}:</b> ${cur.lesson}</p>
      <p class="dim">New to it? <button class="plate btn sm" data-g="first">FIRST FIGHT <small>2 MINUTES · THE BASICS</small></button></p>
      ${LADDER.every((s) => won.includes(s.id)) ? '<p class="dim">All four won. FLEET AGAINST FLEET and A RAID ON YOUR STATION are yours to play as you like.</p>' : ''}`;
    if (L) {
      modal.innerHTML = `<div class="plate mbox sp-setup">
      <h2>FLEET BATTLE</h2><p class="dim">A battle in orbit, in full 3D. Pick your fleet and fight it, or watch it fight on its own.</p>
      <h3>THE BATTLE</h3><div class="row wrap">${Object.entries(KIND_NAME).map(([k, n]) => chip('kind', k, n, S.kind === k)).join('')}</div>
      ${ladderPart}
      <div class="row sp-gorow"><button class="plate btn go" data-g="go">FIGHT</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
      modal.hidden = false; return;
    }
    modal.innerHTML = `<div class="plate mbox sp-setup">
      <h2>FLEET BATTLE</h2><p class="dim">A battle in orbit, in full 3D. Pick your fleet and fight it, or watch it fight on its own.</p>
      <h3>THE BATTLE</h3><div class="row wrap">${Object.entries(KIND_NAME).map(([k, n]) => chip('kind', k, n, S.kind === k)).join('')}</div>
      <h3>THE ENEMY</h3><div class="row wrap">${Object.entries(ENEMIES).map(([k, e]) => chip('enemy', k, e.name + (e.ok ? '' : ' · LATER'), S.enemy === k, e.ok)).join('')}</div>
      ${raid ? raidPart : fleetPart}
      <h3>HOW HARD</h3><div class="row wrap">${Object.entries(LEVELS).map(([k, l]) => chip('level', k, `${l.name} <small>${raid ? `the raid ${Math.round(l.k * 100)}%` : `their fleet ${Math.round(l.k * 100)}% of yours`}</small>`, S.level === k)).join('')}</div>
      <h3>THE WORLD BELOW</h3><div class="row wrap">${chip('world', 'random', 'ANY', S.world === 'random')}${WORLD_TYPES.map((w) => chip('world', w, WORLD_NAME[w] || w.toUpperCase(), S.world === w)).join('')}</div>
      ${raid ? '' : `<h3>A STATION OVER IT</h3><div class="row wrap">${Object.entries(STATION_NAME).map(([k, n]) => chip('station', k, n + (k === 'yours' && !mine ? ' · NONE SAVED' : ''), S.station === k, k !== 'yours' || !!mine)).join('')}</div>`}
      <h3>WHERE IN THE ORBIT</h3><div class="row wrap">${Object.entries(ORBIT_NAME).map(([k, n]) => chip('orbit', k, n, S.orbit === k)).join('')}</div>
      <div class="row sp-gorow"><button class="plate btn go" data-g="go" ${!raid && (over || !f.length) ? 'disabled' : ''}>FIGHT</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const g = b.dataset.g, k = b.dataset.k; audio.click();
    if (g === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (g === 'first') { modal.hidden = true; modal.onclick = null; return go(firstArgs()); }
    if (g === 'go') {
      const seed = 1 + Math.floor(Math.random() * 99991);
      remember();
      if (S.kind === 'ladder') { modal.hidden = true; modal.onclick = null; return go(ladderArgs(step())); }     // (GC 0.99.9) the set battle picked
      if (S.kind === 'raid') {     // (GC 0.99.8) the station, its guard and squadron, against a raid sized to it
        const lv = rlevel(), k = rst(), name = k === 'yours' ? 'Your Station' : 'Station';
        modal.hidden = true; modal.onclick = null;
        return go({ seed, title: 'FLEET BATTLE', raid: true, world: S.world === 'random' ? null : S.world, orbit: S.orbit === 'random' ? null : S.orbit, level: S.level,
          station: { side: 'a', faction: 'fed', level: lv, world: null, name, save: k === 'yours' ? mine : null },
          a: { faction: 'fed', ships: stationGuard(lv) }, b: { faction: S.enemy, ships: raidFleet(S.enemy, Math.round(raidBudget(lv) * LEVELS[S.level].k), seed) } });
      }
      const a = fleet(), enemyBudget = Math.round(cost(a) * LEVELS[S.level].k * (siege() ? 0.5 : 1));     // (GC 0.99.9: at their station, half)
      const station = S.station === 'none' || (S.station === 'yours' && !mine) ? null : S.station === 'theirs' ? { side: 'b', faction: S.enemy, level: 3, world: null, name: (STATIONS[S.enemy + '_station'] || STATIONS.foundry_station).name, save: null } : { side: 'a', faction: 'fed', level: S.station === 'small' ? 2 : S.station === 'large' ? 4 : 3, world: null, name: S.station === 'yours' ? 'Your Station' : 'Station', save: S.station === 'yours' ? mine : null };
      modal.hidden = true; modal.onclick = null;
      return go({ seed, title: 'FLEET BATTLE', world: S.world === 'random' ? null : S.world, orbit: S.orbit === 'random' ? null : S.orbit, station, level: S.level,
        a: { faction: 'fed', ships: a }, b: { faction: S.enemy, ships: buildFleet(S.enemy, enemyBudget, ['balanced', 'line', 'carrier'][seed % 3]) } });
    }
    if (g === 'inc' || g === 'dec') {
      if (S.mix !== 'custom') { const c = {}; for (const key of fleet()) c[SHIPS[key].cls] = (c[SHIPS[key].cls] || 0) + 1; S.counts = c; S.mix = 'custom'; }
      S.counts = S.counts || {}; S.counts[k] = Math.min(MAXOF[k] ?? 99, Math.max(0, (S.counts[k] || 0) + (g === 'inc' ? 1 : -1)));
    } else if (g === 'step') S.step = +k;
    else S[g] = k;
    draw();
  };
  draw();
}
