// THE SPACE BATTLE (GC 0.99, docs/SPACE.md): the fourth game. A fleet battle in real time, with pause, in orbit over a world.
// The rules are js/space/sim.js (a Battle, headless); the drawing js/space/view.js; this is the game round them: the HUD,
// the orders, mouse and keyboard, touch, and the end of the battle.
//
// Controls (docs/SPACE.md): left click selects (drag a box; shift adds; double click takes every ship of that kind), right
// click on an enemy attacks, on one of ours escorts, on empty space moves at the same height; M (or MOVE) puts down the move
// disc: point on it, hold shift and move the mouse for height, click to go. Drag with the right or middle button to turn the
// camera, WASD to pan, the wheel to zoom, F to focus, Tab to cycle, ctrl and a number to make a group, the number to pick it,
// Q the ability, H hold, space pause, T the tactical marks, Esc to cancel. By touch: tap to select, tap an enemy to attack, one
// finger turns the camera, two pan and zoom, press and hold then drag to box select, MOVE then a tap on the disc, the height
// slider, GO. Nothing needs a hover.
import { SpaceView, K } from '../space/view.js';
import { SHIPS, CRAFT, WEAPONS, ABILITIES, BATTLE, FACTIONS } from '../space/config.js';

let app, ui, audio, canvas, view = null, b = null, args = null, hud = null;
let sel = new Set(), focusEnemy = null, tool = null, disc = null, groups = {}, held = new Set(), hudT = 0, tactical = false, overShown = false, lastTap = { id: null, t: 0 };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
const mine = () => (b ? b.ships.filter((s) => s.side === 'a' && !s.dead && !s.gone) : []);
const ship = (id) => b && b.ships.find((s) => s.id === id);
const GLYPH = { corvette: '◆', frigate: '▲', destroyer: '⬥', cruiser: '⬢', carrier: '▬', transport: '■' };
const PART = { engine: 'ENGINES', turret: 'TURRET', artillery: 'SIEGE DRIVER', launcher: 'MISSILE CELLS', tube: 'TORPEDO TUBE', spinal: 'SPINAL DRIVER', pd: 'POINT DEFENCE', hangar: 'HANGAR', reactor: 'REACTOR', shieldgen: 'SHIELD GENERATOR' };

function buildHud() {
  hud = document.createElement('div'); hud.id = 'sp-hud'; hud.className = 'hidden';
  hud.innerHTML = `<div id="sp-fleet" class="plate"></div><div id="sp-marks"></div><div id="sp-box" class="hidden"></div>
    <div id="sp-target" class="plate hidden"></div>
    <div id="sp-height" class="plate hidden"><b>HEIGHT</b><input id="sp-hval" type="range" min="-3000" max="3000" step="50" value="0" orient="vertical"><span id="sp-hnum">0 m</span><button class="plate btn sm" data-sp="go">GO</button><button class="plate btn sm" data-sp="cancel">CANCEL</button></div>
    <div id="sp-orders" class="plate"></div>
    <div id="sp-tip"></div>`;
  $('th-stage').appendChild(hud);
  hud.addEventListener('click', onHudClick);
  hud.addEventListener('dblclick', (e) => { const r = e.target.closest('[data-ship]'); if (r) view.focus([+r.dataset.ship]); });
  $('sp-hval').addEventListener('input', () => { if (disc) { disc.height = disc.centre[1] + +$('sp-hval').value; $('sp-hnum').textContent = `${+$('sp-hval').value >= 0 ? '+' : ''}${$('sp-hval').value} m`; view.showMove(disc); } });
}

// ---------------------------------------------------------------- selection and orders
function select(ids, add = false) { if (!add) sel.clear(); for (const id of ids) { const s = ship(id); if (s && s.side === 'a' && !s.dead) sel.has(id) && add && ids.length === 1 ? sel.delete(id) : sel.add(id); } view.sel = sel; drawHud(true); }
function orderSel(o, ids = [...sel]) { if (!ids.length) return false; b.order(ids, o); audio.click(); drawHud(true); return true; }
function centreOf(ids) { const l = ids.map(ship).filter((s) => s && !s.dead); const c = [0, 0, 0]; for (const s of l) for (let k = 0; k < 3; k++) c[k] += s.pos[k] / l.length; return c; }
function startMove() {
  if (!sel.size) return; const c = centreOf([...sel]);
  disc = { centre: c, point: [c[0], c[1], c[2] + 1], height: c[1] }; tool = 'move'; $('sp-hval').value = 0; $('sp-hnum').textContent = '0 m';
  $('sp-height').classList.remove('hidden'); tip('Point where to go on the disc; hold shift and move the mouse (or use the slider) for height; click (or GO) to go.'); drawHud(true);
}
function endTool() { tool = null; disc = null; view.showMove(null); $('sp-height').classList.add('hidden'); tip(''); drawHud(true); }
function goMove() { if (!disc) return; orderSel({ k: 'move', to: [disc.point[0], disc.height, disc.point[2]] }); endTool(); }
function attack(target, part) { if (orderSel(part == null ? { k: 'attack', target } : { k: 'attack', target, part })) { focusEnemy = target; ui.feed(`Attack: ${SHIPS[ship(target).key].name}${part != null ? ', ' + (PART[SHIPS[ship(target).key].parts[part].kind] || 'part') : ''}`); } }
function tip(t) { const el = $('sp-tip'); if (el) { el.textContent = t; el.classList.toggle('hidden', !t); } }

// ---------------------------------------------------------------- pointer: mouse and touch
let down = null;
function bindInput() {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (mode.off) return;
    down = { x: e.clientX, y: e.clientY, b: e.button, t: performance.now(), touch: e.pointerType === 'touch', moved: false, box: false, id: e.pointerId };
    if (down.touch) { down.hold = setTimeout(() => { if (down && !down.moved) { down.box = true; view.controls.enabled = false; } }, 380); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode.off) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (tool === 'move' && disc && e.pointerType !== 'touch') {
      if (e.shiftKey) disc.height -= e.movementY * Math.max(4, view.camera.position.distanceTo(view.controls.target) / K * 0.004);
      else { const p = view.planeHit(x, y, disc.centre[1]); if (p) disc.point = p; }
      view.showMove(disc);
    }
    if (!down) { if (e.pointerType !== 'touch') view.hover = view.pick(x, y); return; }
    const d = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (d > (down.touch ? 10 : 5)) down.moved = true;
    if ((down.b === 0 && !down.touch && down.moved && tool !== 'move') || down.box) { down.box = true; const bx = $('sp-box'); bx.classList.remove('hidden'); const a = Math.min(down.x, e.clientX) - r.left, c = Math.min(down.y, e.clientY) - r.top; Object.assign(bx.style, { left: a + 'px', top: c + 'px', width: Math.abs(e.clientX - down.x) + 'px', height: Math.abs(e.clientY - down.y) + 'px' }); }
  });
  const up = (e) => {
    if (mode.off || !down) return; clearTimeout(down.hold); const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dd = down; down = null;
    view.controls.enabled = true; $('sp-box').classList.add('hidden');
    if (dd.box) { const ids = view.boxPick(dd.x - r.left, dd.y - r.top, x, y, (s) => s.side === 'a'); if (ids.length || !e.shiftKey) select(ids, e.shiftKey); return; }
    if (dd.moved) return;      // a drag: the camera turned
    if (dd.b === 2) return rightClick(x, y);
    if (dd.b === 0) return leftClick(x, y, e.shiftKey, dd.touch);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { if (down) clearTimeout(down.hold); down = null; view.controls.enabled = true; $('sp-box').classList.add('hidden'); });
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('resize', () => { if (view && !mode.off) view.resize(); });
}
function leftClick(x, y, shift, touch) {
  if (tool === 'move') {
    if (touch) { const p = view.planeHit(x, y, disc.centre[1]); if (p) { disc.point = p; view.showMove(disc); } return; }
    return goMove();
  }
  const id = view.pick(x, y), s = id != null ? ship(id) : null;
  if (tool === 'attack') { if (s && s.side !== 'a') { attack(id); } endTool(); return; }
  if (!s) { if (!touch && !shift) select([]); return; }
  if (s.side === 'a') {
    const now = performance.now(), dbl = lastTap.id === id && now - lastTap.t < 350; lastTap = { id, t: now };
    if (dbl) select(mine().filter((q) => q.key === s.key && view.project(q.pos).in).map((q) => q.id), shift); else select([id], shift);
    return;
  }
  // an enemy: by touch, with ships picked, it is the attack; otherwise it is what the target panel shows
  if (touch && sel.size) return attack(id);
  focusEnemy = id; drawHud(true);
}
function rightClick(x, y) {
  if (tool) return endTool();
  if (!sel.size) return; const id = view.pick(x, y), s = id != null ? ship(id) : null;
  if (s && s.side !== 'a') return attack(id);
  if (s && s.side === 'a' && !sel.has(id)) { orderSel({ k: 'escort', target: id }); ui.feed(`Escort: ${SHIPS[s.key].name}`); return; }
  const c = centreOf([...sel]), p = view.planeHit(x, y, c[1]); if (p) orderSel({ k: 'move', to: p });
}
function onKey(e) {
  if (mode.off || !b) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (!$('modal').hidden || !$('menu').hidden) return;
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { held.add(k); e.preventDefault(); return; }
  if (/^[0-9]$/.test(k)) { if (e.ctrlKey || e.metaKey) { groups[k] = [...sel]; ui.feed(`Group ${k}: ${sel.size} ship${sel.size === 1 ? '' : 's'}`); e.preventDefault(); } else if (groups[k]) { const g = groups[k].filter((id) => { const s = ship(id); return s && !s.dead; }); if (g.length) { const again = [...sel].join() === g.join(); select(g); if (again) view.focus(g); } } drawHud(true); return; }
  if (k === ' ') { $('th-pause').click(); e.preventDefault(); return; }
  if (k === 'escape') { if (tool) endTool(); else select([]); return; }
  if (k === 'm') return startMove();
  if (k === 'h') return orderSel({ k: 'hold' });
  if (k === 'q') return orderSel({ k: 'ability' });
  if (k === 'f') return view.focus(sel.size ? [...sel] : mine().map((s) => s.id));
  if (k === 't') { tactical = !tactical; return; }
  if (k === 'tab') { e.preventDefault(); const l = mine(); if (!l.length) return; const i = l.findIndex((s) => sel.has(s.id)); const n = l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]; select([n.id]); view.focus([n.id]); return; }
}

// ---------------------------------------------------------------- the HUD
function bar(v, cls = '') { return `<i class="spb ${cls}"><u style="width:${pct(v)}"></u></i>`; }
function shipLine(s) {
  const D = SHIPS[s.key], hf = s.hull / s.hullMax, down = (s.parts || []).filter((p) => !p.alive).map((p) => PART[p.kind] || p.kind), g = Object.keys(groups).find((k) => groups[k].includes(s.id));
  return `<div class="sp-row${sel.has(s.id) ? ' on' : ''}" data-ship="${s.id}"><span class="gl">${GLYPH[D.cls] || '•'}</span><b>${esc(D.name.toUpperCase())}${g ? ` <em>${g}</em>` : ''}</b>${bar(hf, hf < 0.3 ? 'r' : hf < 0.6 ? 'a' : '')}${s.shieldMax ? bar(s.shield / s.shieldMax, 'c') : ''}${down.length ? `<small>${esc([...new Set(down)].join(', '))} DOWN</small>` : ''}${s.jump != null ? `<small>JUMP ${Math.ceil(s.jump)}</small>` : ''}</div>`;
}
let sigF = '', sigO = '', sigT = '';
function drawHud(force = false) {
  if (!b || !hud) return;
  const A = b.ships.filter((s) => s.side === 'a'), B = b.ships.filter((s) => s.side === 'b'), la = A.filter((s) => !s.dead && !s.gone), lb = B.filter((s) => !s.dead && !s.gone);
  const mm = Math.floor(b.t / 60), ss = Math.floor(b.t % 60);
  ui.stats([{ k: 'YOUR FLEET', v: `${la.length}/${A.length}` }, { k: 'ENEMY', v: `${lb.length}/${B.length}`, tone: 'r' }, { k: 'TIME', v: `${mm}:${String(ss).padStart(2, '0')}`, tone: 'a' }]);
  // the fleet, down the left
  const f = la.map(shipLine).join('') + (b.wings || []).filter((w) => w.side === 'a' && w.n > 0).map((w) => `<div class="sp-row wing"><span class="gl">✕</span><b>${esc(CRAFT[w.key].name.toUpperCase())}</b><small>${w.n} UP</small></div>`).join('');
  if (force || f !== sigF) { sigF = f; $('sp-fleet').innerHTML = `<h3>YOUR FLEET</h3>${f || '<p class="dim">Nothing left.</p>'}`; }
  // the orders, along the bottom
  const S = [...sel].map(ship).filter((s) => s && !s.dead && !s.gone); for (const id of [...sel]) { const s = ship(id); if (!s || s.dead || s.gone) sel.delete(id); }
  let o;
  if (!S.length) o = `<div class="sp-sum"><b>NO SHIPS SELECTED</b><span>Click a ship, or drag a box round several. By touch: tap, or hold and drag.</span></div><div class="sp-btns"><button class="plate btn sm" data-sp="all">ALL SHIPS</button><button class="plate btn sm${tactical ? ' on' : ''}" data-sp="tac">MARKS</button><button class="plate btn sm amber" data-sp="pull">PULL BACK</button></div>`;
  else {
    const kinds = {}; for (const s of S) kinds[SHIPS[s.key].name] = (kinds[SHIPS[s.key].name] || 0) + 1;
    const st = S[0].stance || 'range', ab = [...new Set(S.map((s) => SHIPS[s.key].ability).filter(Boolean))], ready = (key) => S.some((s) => SHIPS[s.key].ability === key && !(s.ability && s.ability.cd > 0)), cd = (key) => Math.min(...S.filter((s) => SHIPS[s.key].ability === key).map((s) => (s.ability && s.ability.cd) || 0));
    const ord = S[0].order ? { move: 'MOVING', attack: 'ATTACKING', escort: 'ESCORTING', hold: 'HOLDING' }[S[0].order.k] || '' : 'FIGHTING ON ITS OWN';
    o = `<div class="sp-sum"><b>${S.length} SELECTED</b><span>${esc(Object.entries(kinds).map(([k, n]) => `${n} ${k.toUpperCase()}`).join(' · '))} · ${ord}</span></div>
      <div class="sp-btns"><button class="plate btn sm${tool === 'move' ? ' on' : ''}" data-sp="move">MOVE</button><button class="plate btn sm${tool === 'attack' ? ' on' : ''}" data-sp="attack">ATTACK</button><button class="plate btn sm" data-sp="hold">HOLD</button><button class="plate btn sm" data-sp="focus">FOCUS</button>
      <span class="sp-gap"></span>${['close', 'range', 'away'].map((v) => `<button class="plate btn sm${st === v ? ' on' : ''}" data-st="${v}">${v === 'close' ? 'CLOSE IN' : v === 'range' ? 'BEST RANGE' : 'KEEP AWAY'}</button>`).join('')}
      <span class="sp-gap"></span>${S.length > 1 ? BATTLE.formations.map((v) => `<button class="plate btn sm" data-fm="${v}">${v.toUpperCase()}</button>`).join('') : ''}
      <span class="sp-gap"></span>${ab.map((k) => `<button class="plate btn sm amber" data-ab="${k}" ${ready(k) ? '' : 'disabled'} title="${esc(ABILITIES[k].desc)}">${esc(ABILITIES[k].name.toUpperCase())}${ready(k) ? '' : ` ${Math.ceil(cd(k))}s`}</button>`).join('')}
      <button class="plate btn sm${tactical ? ' on' : ''}" data-sp="tac">MARKS</button><button class="plate btn sm amber" data-sp="pull">PULL BACK</button></div>`;
  }
  if (force || o !== sigO) { sigO = o; $('sp-orders').innerHTML = o; }
  // the target: the enemy picked, its armour and its parts to aim at
  const T = focusEnemy != null ? ship(focusEnemy) : null;
  let t = '';
  if (T && !T.dead && !T.gone) {
    const D = SHIPS[T.key], ar = T.armour || {};
    t = `<h3>TARGET</h3><b class="tn">${esc(D.name.toUpperCase())}</b><p class="dim">${esc(FACTIONS[D.faction] ? FACTIONS[D.faction].name : '')} · ${esc(D.role)}</p>
      <div class="sp-kv"><span>HULL</span>${bar(T.hull / T.hullMax, 'r')}</div>${T.shieldMax ? `<div class="sp-kv"><span>SHIELD</span>${bar(T.shield / T.shieldMax, 'c')}</div>` : ''}
      <div class="sp-arm">${['front', 'side', 'top', 'belly', 'rear'].map((k) => `<div><span>${k.toUpperCase()}</span>${bar(ar[k] ?? 1, 'a')}</div>`).join('')}</div>
      <h3>AIM AT</h3><div class="sp-parts">${(T.parts || []).map((p, i) => `<button class="plate btn sm${p.alive === false ? ' dead' : ''}" data-part="${i}" ${p.alive === false || !sel.size ? 'disabled' : ''}>${esc(PART[p.kind] || p.kind)}${bar(p.hp / p.hpMax, 'r')}</button>`).join('') || '<p class="dim">Too small to aim at its parts.</p>'}</div>
      ${sel.size ? `<button class="plate btn sm" data-sp="hit">ATTACK THE SHIP</button>` : '<p class="dim">Select ships of yours to give them this target.</p>'}`;
  }
  if (force || t !== sigT) { sigT = t; $('sp-target').innerHTML = t + (t ? '<button class="sp-x" data-sp="untarget">×</button>' : ''); $('sp-target').classList.toggle('hidden', !t); }
}
function onHudClick(e) {
  const el = e.target.closest('button,[data-ship]'); if (!el || !b) return;
  const d = el.dataset;
  if (d.ship != null && !el.matches('button')) { const id = +d.ship; select([id], e.shiftKey); return; }
  if (d.st) return orderSel({ k: 'stance', v: d.st });
  if (d.fm) return orderSel({ k: 'formation', v: d.fm });
  if (d.ab) return orderSel({ k: 'ability' }, [...sel].filter((id) => SHIPS[ship(id).key].ability === d.ab));
  if (d.part != null) return attack(focusEnemy, +d.part);
  switch (d.sp) {
    case 'move': return tool === 'move' ? endTool() : startMove();
    case 'go': return goMove();
    case 'cancel': return endTool();
    case 'attack': tool = tool === 'attack' ? null : 'attack'; tip(tool ? 'Click (or tap) the enemy ship to attack.' : ''); return drawHud(true);
    case 'hold': return orderSel({ k: 'hold' });
    case 'focus': return view.focus([...sel]);
    case 'all': return select(mine().map((s) => s.id));
    case 'tac': tactical = !tactical; return drawHud(true);
    case 'hit': return attack(focusEnemy);
    case 'untarget': focusEnemy = null; return drawHud(true);
    case 'pull': return askPull();
  }
}
function askPull() {
  if (b.ships.some((s) => s.side === 'a' && s.jump != null)) return app.toast('The jump drives are already spinning up.');
  app.confirm ? app.confirm('Pull back?', `Every ship of yours spins up its jump drive and leaves in ${BATTLE.jump} seconds. Whatever is still alive then gets away; the battle is lost.`, 'PULL BACK', () => { b.pullBack('a'); ui.message('JUMP DRIVES SPINNING UP', 2400); })
    : (b.pullBack('a'), ui.message('JUMP DRIVES SPINNING UP', 2400));
}

// markers over the ships: when they are small on the screen, or always with MARKS on
const marks = new Map();
function drawMarks() {
  const box = $('sp-marks'); if (!box) return; const seen = new Set();
  for (const s of b.ships) {
    if (s.dead || s.gone) continue; const D = SHIPS[s.key], p = view.project(s.pos), small = view.pxSize(s.pos, D.L) < 26;
    if (!p.in || !(tactical || small || sel.has(s.id) || focusEnemy === s.id)) continue;
    let m = marks.get(s.id); if (!m) { m = document.createElement('div'); m.className = 'sp-mk ' + (s.side === 'a' ? 'own' : 'foe'); m.innerHTML = `<span>${GLYPH[D.cls] || '•'}</span><i><u></u></i>`; box.appendChild(m); marks.set(s.id, m); }
    seen.add(s.id); m.style.transform = `translate(${p.x | 0}px, ${p.y | 0}px)`; m.classList.toggle('on', sel.has(s.id) || focusEnemy === s.id); m.lastChild.firstChild.style.width = pct(s.hull / s.hullMax);
  }
  for (const [id, m] of marks) if (!seen.has(id)) { m.remove(); marks.delete(id); }
}

// ---------------------------------------------------------------- the end
function showOver() {
  overShown = true; const r = b.result(), won = r.winner === 'a', fled = b.over && b.over.why === 'jumped';
  const lost = (side) => { const c = {}; for (const k of r[side].lost) c[SHIPS[k].name] = (c[SHIPS[k].name] || 0) + 1; return Object.entries(c).map(([n, k]) => `${k} ${n}`).join(', ') || 'nothing'; };
  const title = won ? 'VICTORY' : r.winner === 'b' ? (fled ? 'WITHDRAWN' : 'DEFEAT') : 'NO WINNER';
  const line = won ? 'The enemy fleet is gone. The news will call it decisive, which for once it was.' : r.winner === 'b' ? (fled ? 'The fleet jumped out. The news will call it a repositioning.' : 'The fleet is lost. The news will call it a sacrifice, which is a word for it.') : 'Neither side could finish it.';
  $('modal').innerHTML = `<div class="plate mbox sp-end"><h2>${title}</h2><p>${esc(line)}</p><p class="dim">${Math.floor(r.t / 60)} min ${Math.floor(r.t % 60)} s.</p>
    <table class="sp-res"><tr><td>YOU LOST</td><td>${esc(lost('a'))}</td></tr><tr><td>THEY LOST</td><td>${esc(lost('b'))}</td></tr></table>
    <div class="row"><button class="plate btn go" data-x="again">FIGHT AGAIN</button><button class="plate btn" data-x="menu">MAIN MENU</button></div></div>`;
  $('modal').hidden = false;
  $('modal').querySelector('[data-x=again]').onclick = () => { $('modal').hidden = true; audio.click(); start({ ...args, seed: (args.seed || 1) + 1 }); };
  $('modal').querySelector('[data-x=menu]').onclick = () => { $('modal').hidden = true; audio.click(); app.leavePost(); };
  audio[won ? 'win' : 'lose'] ? audio[won ? 'win' : 'lose']() : audio.click();
}

// ---------------------------------------------------------------- a battle
let Sim = null;
async function start(a) {
  args = a; overShown = false; sel = new Set(); focusEnemy = null; groups = {}; tool = null; disc = null; endTool();
  if (!Sim) Sim = await import('../space/sim.js');
  b = new Sim.Battle({ seed: a.seed || 1, a: a.a, b: a.b, ai: { a: false, b: true } });
  await view.loadModels([...a.a.ships, ...a.b.ships, ...Object.keys(CRAFT)]);
  view.setBattle(b, { own: 'a', seed: a.seed || 1, world: a.world || null }); view.sel = sel;
  for (const m of marks.values()) m.remove(); marks.clear();
  $('th-where').textContent = `AGAINST ${(FACTIONS[a.b.faction] ? FACTIONS[a.b.faction].name : 'THE ENEMY').toUpperCase().replace(/^THE /, 'THE ')}`;
  ui.message(a.b.faction === 'foundry' ? 'FOUNDRY FLEET AHEAD' : 'ENEMY FLEET AHEAD', 2600);
  ui.feed('Contact. Select your ships and give them orders, or let them fight on their own.');
  select(mine().map((s) => s.id)); drawHud(true);
}

const mode = {
  off: true,
  init(a, frame) {
    app = a; ui = frame; audio = a.audio; canvas = $('v-space');
    buildHud(); view = new SpaceView(canvas); bindInput();
  },
  settings() {},
  async enter(a) {
    mode.off = false; hud.classList.remove('hidden'); $('th-stage').classList.add('sp'); ui.speeds = [0.5, 1, 2, 4];
    view.resize(); await start(a.skirmish || a);
  },
  askLeave() {
    if (!b || b.over) return app.leavePost();
    const go = () => app.leavePost();
    if (app.confirm) app.confirm('Leave the battle?', 'The battle ends here and counts as lost.', 'LEAVE', go); else go();
  },
  report() { return { space: true, result: b ? b.result() : null }; },
  leave() { mode.off = true; hud.classList.add('hidden'); $('th-stage').classList.remove('sp'); endTool(); held.clear(); $('modal').hidden = true; b = null; },
  frame(dt, now, real) {
    if (!b) return;
    if (dt > 0 && !b.over) { try { b.step(Math.min(dt, 0.25)); } catch (err) { console.error(err); } }     // (the battle runs every step owed: a long frame is clamped here)
    view.drain(b.events); b.events.length = 0;
    if (held.size) { const h = (k) => (held.has(k) ? 1 : 0); view.pan(h('d') + h('arrowright') - h('a') - h('arrowleft'), h('w') + h('arrowup') - h('s') - h('arrowdown'), real); }
    view.sync(real); view.render();
    drawMarks();
    if ((hudT -= real) <= 0) { hudT = 0.2; drawHud(); }
    if (b.over && !overShown) setTimeout(() => { if (b && !overShown) showOver(); }, 1600);
  },
  get battle() { return b; }, get view() { return view; },
};
export default mode;
