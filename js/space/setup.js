// THE FLEET BATTLE'S SETUP (GC 0.99): a skirmish from PLAY. The enemy, how big a battle, your fleet (a ready-made one or
// your own, ship by ship, within the budget), how hard, and the world over which it is fought. The enemy's fleet is built
// to the same budget, times the difficulty; and where in the orbit (the light: day side, terminator, the world's shadow). The last choices are kept in this browser.
import { SHIPS, FACTIONS, STATIONS } from './config.js';
import { WORLD_TYPES } from '../orbit/planets.js';

const KEY = 'ofgc.space.setup';
const SIZES = { small: { name: 'SMALL', budget: 3200, note: 'about 6 ships a side' }, medium: { name: 'MEDIUM', budget: 6500, note: 'about 10' }, large: { name: 'LARGE', budget: 13000, note: 'about 20' } };
const LEVELS = { easy: { name: 'EASY', k: 0.8 }, normal: { name: 'NORMAL', k: 1 }, hard: { name: 'HARD', k: 1.25 } };
const ENEMIES = { foundry: { name: 'THE FOUNDRY', ok: true }, molt: { name: 'THE MOLT', ok: true }, talon: { name: 'THE TALON', ok: true } };     // (GC 0.99.8) all three
const STATION_NAME = { none: 'NONE', small: 'A SMALL ONE OF YOURS', large: 'A LARGE ONE OF YOURS', yours: 'YOUR STATION', theirs: 'THEIRS: ATTACK IT' };     // (GC 0.99.5) a station over the battle (theirs: the enemy's own)
const ORBIT_NAME = { random: 'ANY', day: 'DAY SIDE', terminator: 'TERMINATOR', shadow: "THE WORLD'S SHADOW" };     // (GC 0.99.4) where in the orbit: the light
const WORLD_NAME = { mars: 'RED DESERT', ice: 'ICE', highlands: 'HIGHLANDS', desert: 'DUNES', jungle: 'JUNGLE', moon: 'BARE ROCK' };
// a ready-made fleet: the classes it buys, in turn, till the budget is spent
const MIXES = {
  balanced: { name: 'BALANCED', list: ['cruiser', 'frigate', 'corvette', 'destroyer', 'frigate', 'corvette', 'carrier', 'frigate', 'destroyer', 'corvette'] },
  line:     { name: 'BATTLE LINE', list: ['cruiser', 'frigate', 'frigate', 'corvette', 'cruiser', 'destroyer', 'frigate', 'corvette'] },
  carrier:  { name: 'CARRIER GROUP', list: ['carrier', 'corvette', 'frigate', 'corvette', 'destroyer', 'carrier', 'corvette', 'frigate'] },
  wolves:   { name: 'WOLF PACK', list: ['destroyer', 'corvette', 'destroyer', 'frigate', 'corvette', 'destroyer', 'corvette'] },
};
const CLASSES = ['corvette', 'frigate', 'destroyer', 'cruiser', 'carrier'];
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

export function openSetup({ app, audio, modal }, go) {
  const was = read() || {};
  const S = { enemy: ENEMIES[was.enemy] && ENEMIES[was.enemy].ok ? was.enemy : 'foundry', size: SIZES[was.size] ? was.size : 'medium', level: LEVELS[was.level] ? was.level : 'normal', mix: MIXES[was.mix] || was.mix === 'custom' ? was.mix : 'balanced', world: was.world || 'random', orbit: ORBIT_NAME[was.orbit] ? was.orbit : 'random', station: STATION_NAME[was.station] ? was.station : 'none', counts: was.counts || null };
  let mine = null; try { mine = localStorage.getItem('ofgc.solo.orbit') ? 'ofgc.solo.orbit' : null; } catch { /* no storage */ }
  const budget = () => SIZES[S.size].budget;
  const fleet = () => S.mix === 'custom' ? CLASSES.flatMap((c) => Array(Math.max(0, (S.counts && S.counts[c]) || 0)).fill(keyOf('fed', c))) : buildFleet('fed', budget(), S.mix);
  const chip = (group, k, label, on, ok = true) => `<button class="plate btn sm${on ? ' on' : ''}" data-g="${group}" data-k="${k}" ${ok ? '' : 'disabled'}>${label}</button>`;
  function draw() {
    const f = fleet(), spent = cost(f), over = spent > budget(), counts = {}; for (const k of f) counts[SHIPS[k].cls] = (counts[SHIPS[k].cls] || 0) + 1;
    modal.innerHTML = `<div class="plate mbox sp-setup">
      <h2>FLEET BATTLE</h2><p class="dim">A battle in orbit, in full 3D. Pick your fleet and fight it, or watch it fight on its own.</p>
      <h3>THE ENEMY</h3><div class="row wrap">${Object.entries(ENEMIES).map(([k, e]) => chip('enemy', k, e.name + (e.ok ? '' : ' · LATER'), S.enemy === k, e.ok)).join('')}</div>
      <h3>HOW BIG</h3><div class="row wrap">${Object.entries(SIZES).map(([k, z]) => chip('size', k, `${z.name} <small>${z.budget.toLocaleString('en-US')} CR · ${z.note}</small>`, S.size === k)).join('')}</div>
      <h3>YOUR FLEET</h3><div class="row wrap">${Object.entries(MIXES).map(([k, m]) => chip('mix', k, m.name, S.mix === k)).join('')}${chip('mix', 'custom', 'YOUR OWN', S.mix === 'custom')}</div>
      <div class="sp-build">${CLASSES.map((c) => { const D = SHIPS[keyOf('fed', c)], n = counts[c] || 0; return `<div class="sp-cls"><b>${D.name.toUpperCase()}</b><small>${D.cost} CR · ${D.role}</small><span class="row"><button class="plate btn sm" data-g="dec" data-k="${c}">−</button><i>${n}</i><button class="plate btn sm" data-g="inc" data-k="${c}" ${spent + D.cost > budget() ? 'disabled' : ''}>+</button></span></div>`; }).join('')}</div>
      <p class="${over ? 'warn' : 'dim'}">${spent.toLocaleString('en-US')} of ${budget().toLocaleString('en-US')} CR · ${f.length} ship${f.length === 1 ? '' : 's'}${over ? ' · over the budget' : ''}</p>
      <h3>HOW HARD</h3><div class="row wrap">${Object.entries(LEVELS).map(([k, l]) => chip('level', k, `${l.name} <small>their fleet ${Math.round(l.k * 100)}% of yours</small>`, S.level === k)).join('')}</div>
      <h3>THE WORLD BELOW</h3><div class="row wrap">${chip('world', 'random', 'ANY', S.world === 'random')}${WORLD_TYPES.map((w) => chip('world', w, WORLD_NAME[w] || w.toUpperCase(), S.world === w)).join('')}</div>
      <h3>A STATION OVER IT</h3><div class="row wrap">${Object.entries(STATION_NAME).map(([k, n]) => chip('station', k, n + (k === 'yours' && !mine ? ' · NONE SAVED' : ''), S.station === k, k !== 'yours' || !!mine)).join('')}</div>
      <h3>WHERE IN THE ORBIT</h3><div class="row wrap">${Object.entries(ORBIT_NAME).map(([k, n]) => chip('orbit', k, n, S.orbit === k)).join('')}</div>
      <div class="row"><button class="plate btn go" data-g="go" ${over || !f.length ? 'disabled' : ''}>FIGHT</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const g = b.dataset.g, k = b.dataset.k; audio.click();
    if (g === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (g === 'go') {
      const seed = 1 + Math.floor(Math.random() * 99991), a = fleet(), enemyBudget = Math.round(cost(a) * LEVELS[S.level].k);
      write({ enemy: S.enemy, size: S.size, level: S.level, mix: S.mix, world: S.world, orbit: S.orbit, station: S.station, counts: S.counts });
      const station = S.station === 'none' || (S.station === 'yours' && !mine) ? null : S.station === 'theirs' ? { side: 'b', faction: S.enemy, level: 3, world: null, name: (STATIONS[S.enemy + '_station'] || STATIONS.foundry_station).name, save: null } : { side: 'a', faction: 'fed', level: S.station === 'small' ? 2 : S.station === 'large' ? 4 : 3, world: null, name: S.station === 'yours' ? 'Your Station' : 'Station', save: S.station === 'yours' ? mine : null };
      modal.hidden = true; modal.onclick = null;
      return go({ seed, title: 'FLEET BATTLE', world: S.world === 'random' ? null : S.world, orbit: S.orbit === 'random' ? null : S.orbit, station, level: S.level,
        a: { faction: 'fed', ships: a }, b: { faction: S.enemy, ships: buildFleet(S.enemy, enemyBudget, ['balanced', 'line', 'carrier'][seed % 3]) } });
    }
    if (g === 'inc' || g === 'dec') {
      if (S.mix !== 'custom') { const c = {}; for (const key of fleet()) c[SHIPS[key].cls] = (c[SHIPS[key].cls] || 0) + 1; S.counts = c; S.mix = 'custom'; }
      S.counts = S.counts || {}; S.counts[k] = Math.max(0, (S.counts[k] || 0) + (g === 'inc' ? 1 : -1));
    } else S[g] = k;
    draw();
  };
  draw();
}
