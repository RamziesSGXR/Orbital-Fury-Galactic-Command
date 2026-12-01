// FOB COMMANDER, PLAYED ALONE: THE SETUP (docs/vision/fob-commander.md section 9, items 4 and 5; decided by the direction, the
// hub, 1 December 2026). A new base alone is set up as a world: its ground (the biome), its size (how many sites it has, the
// places out on the land where the slot buildings stand), the enemy on it, and its situation, which is the difficulty:
//   PACIFIED       nobody holds a site and nobody raids it: a quiet world, to build
//   NOT PACIFIED   half its sites are held by the enemy's remnants (a strongpoint in reach takes one), and it raids
//   UNDER ATTACK   every site is ours to build on, and the enemy comes at the wall as it does today
// The last choices are remembered. go({ biome, size, foe, situation }) starts the base.
const KEY = 'ofgc.base.setup';
export const BIOMES = { steppe: 'Grass steppe', desert: 'Desert', jungle: 'Jungle', ice: 'Frozen glaciers', ash: 'Rocky ash' };
export const FOES = { foundry: 'THE FOUNDRY', molt: 'THE MOLT', talon: 'THE TALON', any: 'ANY OF THEM' };
export const SITUATIONS = {
  pacified: { name: 'PACIFIED', text: 'Nobody holds a site and nobody raids it: a quiet world, to build.' },
  unrest: { name: 'NOT PACIFIED', text: 'Half its sites are held by the enemy\'s remnants (a strongpoint in reach takes one back), and it raids.' },
  attack: { name: 'UNDER ATTACK', text: 'Every site is yours to build on, and the enemy comes at the wall, as it always has.' },
};
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* only a convenience */ } };

export function openSetup({ audio, modal }, go) {
  const was = read() || {};
  const S = { biome: BIOMES[was.biome] ? was.biome : 'steppe', size: [1, 2, 3, 4].includes(was.size) ? was.size : 3, foe: FOES[was.foe] ? was.foe : 'any', situation: SITUATIONS[was.situation] ? was.situation : 'attack' };
  const row = (g, list, cur) => `<div class="row wrap">${Object.entries(list).map(([k, n]) => `<button class="plate btn sm${String(cur) === String(k) ? ' on' : ''}" data-g="${g}" data-k="${k}">${typeof n === 'string' ? n.toUpperCase() : n.name}</button>`).join('')}</div>`;
  function draw() {
    modal.innerHTML = `<div class="plate mbox wm-setup fob-setup">
      <h2>FOB COMMANDER</h2>
      <p>A base on a world of its own: claim it, build it, hold it. The world decides how hard that is.</p>
      <h3>THE WORLD</h3>${row('biome', BIOMES, S.biome)}
      <h3>ITS SIZE</h3>${row('size', { 1: '1 SITE', 2: '2 SITES', 3: '3 SITES', 4: '4 SITES' }, S.size)}
      <p class="dim">Sites are places out on the land. On a world not yet pacified the enemy's remnants hold half of them, and each one held is marked until you take it.</p>
      <h3>THE ENEMY</h3>${row('foe', FOES, S.foe)}
      <h3>ITS SITUATION</h3>${row('situation', SITUATIONS, S.situation)}
      <p class="dim">${SITUATIONS[S.situation].text}</p>
      <div class="row"><button class="plate btn go" data-g="go">FOUND THE BASE</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; audio.click();
    const g = b.dataset.g;
    if (g === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (g === 'go') { modal.hidden = true; modal.onclick = null; write(S); return go({ ...S }); }
    S[g] = g === 'size' ? +b.dataset.k : b.dataset.k; write(S); draw();
  };
  draw();
}
