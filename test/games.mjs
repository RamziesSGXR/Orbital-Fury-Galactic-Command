// Each game's rules run on their own, with no screen, looking for faults: `node test/games.mjs [ground|station|base]`
// A fault is anything thrown, a number that is not a number, a value outside its range, or a save that does not load
// back to the same game.
const which = process.argv[2] || 'all', bad = [];
const fin = (name, v) => { if (!Number.isFinite(v)) bad.push(`${name} is ${v}`); };

if (which === 'all' || which === 'ground') {
  const { Mission } = await import('../js/ground/sim/mission.js');
  const { makeBot, botStep } = await import('../js/ground/sim/bot.js');
  const { hbFilling, tapDemoCharge } = await import('../js/ground/sim/ops.js');
  const { newKit, newWallet } = await import('../js/ground/data/kit.js');
  const { squad, ROLES, PERSONAS } = await import('../js/core/roster.js');
  const out = {}, RO = Object.keys(ROLES), PE = Object.keys(PERSONAS); let run = 0;
  for (const faction of ['bugs', 'bots', 'lizards']) for (const obj of ['fortress', 'nuke', 'evac', 'vip']) {
    const kit = newKit(), wallet = newWallet(), b0 = wallet.bal; let faults = 0;
    // (GC 0.69) every role and personality in the STORE's roster takes a turn, and the ground's upgrades are on in every other fight
    const roster = squad({ slots: [0, 1, 2, 3].map((k) => ({ role: RO[(run + k) % RO.length], persona: PE[(run * 2 + k) % PE.length] })) }), ups = run % 2 ? { lives: 2, policy: 0.3, network: 0.05 } : null; run++;
    const m = new Mission({ seed: 100 + faction.length * 7 + obj.length, faction, biome: 'desert', sessionMinutes: 0, events: true, missionN: 1, opDone: 0, difficulty: 3, objectives: [obj], kit, wallet, countdown: 0, defenders: true, roster, ups });
    m.guard = true; m.onFault = (part, err) => { faults++; if (faults === 1) bad.push(`ground ${faction}/${obj}: fault in ${part}: ${err && err.message}`); };
    const bot = makeBot(); let i = 0;
    try { for (; i < 30 * 2400 && !m.over; i++) { botStep(m, bot); if (hbFilling(m) && i % 8 === 0) tapDemoCharge(m, -1); m.step(1 / 30); m.events.length = 0; } }
    catch (err) { bad.push(`ground ${faction}/${obj}: threw at ${Math.round(m.t)} s: ${err.message}`); }
    if (!m.over) bad.push(`ground ${faction}/${obj}: not over after ${Math.round(m.t)} s`);
    for (const a of m.alive) { fin(`ground ${faction}/${obj} unit x`, a.x); fin(`ground ${faction}/${obj} unit y`, a.y); }
    fin(`ground ${faction}/${obj} wallet`, wallet.bal); if (wallet.bal < 0) bad.push(`ground ${faction}/${obj}: credits below zero`);
    const r = m.over ? m.result() : {}; fin(`ground ${faction}/${obj} score`, r.score ?? 0);
    out[`${faction}/${obj}`] = `${m.outcome || 'running'} ${Math.round(m.t)}s +${Math.round(wallet.bal - b0)}cr`;
  }
  console.log('GROUND', JSON.stringify(out));
}

if (which === 'all' || which === 'station') {
  const { Station } = await import('../js/orbit/sim.js');
  const { C } = await import('../js/orbit/config.js');
  const st = new Station(4242, 'run');
  try {
    for (const [t, h, p] of [['core', 1, 1], ['gunmount', 1, 0], ['dockport', 1, 2], ['cargo', 1, 4], ['hab', 1, 3], ['solar', 1, 5]]) { const r = st.build(t, h, p, 0); if (!r.ok) console.log('  station: could not build', t, r.why); }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 30 * 60 * 40; i++) {
      st.step(1 / 30); st.events.length = 0;
      if (i % 300 === 0) { for (const r of [...st.requests]) st.answer(r.id, 0); lo = Math.min(lo, st.credits); hi = Math.max(hi, st.credits); fin('station credits', st.credits); fin('station morale', st.morale); if (st.morale < 0 || st.morale > 100) bad.push(`station morale ${st.morale}`); }
    }
    const data = JSON.parse(JSON.stringify(st.save())), st2 = Station.load(data);
    for (let i = 0; i < 900; i++) { st.step(1 / 30); st2.step(1 / 30); }
    if (Math.abs(st.credits - st2.credits) > 1e-6 || st.parts.size !== st2.parts.size) bad.push(`station: a loaded save ran differently (${st.credits} against ${st2.credits})`);
    console.log('STATION', JSON.stringify({ tier: C.tiers[st.tier].name, week: st.week(), credits: Math.round(st.credits), low: Math.round(lo), high: Math.round(hi), people: st.residents(), parts: st.parts.size, capability: st.capability(), save: JSON.stringify(data).length }));
  } catch (err) { bad.push('station threw: ' + err.message + ' ' + String(err.stack).split('\n')[1]); }
}

if (which === 'all' || which === 'base') {
  const { Sim } = await import('../js/base/sim.js');
  const { C } = await import('../js/base/config.js');
  const sim = new Sim({ seed: 9090, diff: 'recruit', post: 'pad' });     // (the landing done: the Command Post and a pad set down)
  try {
    const hq = sim.b.find(b => b.type === 'hq'), [dx, dz] = sim.door(hq);
    // (no roads, no zones, no grid) foundations laid as a player would, anywhere on the ground, and something built on each once
    // it is down: tents on dirt, prefab on gravel (the form follows the ground). A wall with a gate put into it
    let laid = 0; const want = [['dirt', 'barracks'], ['dirt', 'depot'], ['gravel', 'gen'], ['gravel', 'range']], slabs = [];
    for (const [k] of want) for (let t = 0; t < 900; t++) { const x = dx - 20 + (t % 30) * 1.5 | 0, z = dz - 20 + Math.floor(t / 30) * 1.5 | 0; if (sim.layCheck(x, z, x + 5, z + 4, k).ok) { const sl = sim.lay(x, z, x + 5, z + 4, k); if (sl) { laid++; slabs.push([sl, k]); break; } } }
    for (let i = 0; i < 3000; i++) { sim.step(0.1); sim.drain(); }
    let built = 0; const forms = [];
    for (const [sl, k] of slabs) { const t = want[slabs.findIndex((q) => q[0] === sl)][1]; if (!sl.done) continue; for (let r = 0; r < 4; r++) { const c = sim.canPlace(t, sl.x + 1, sl.z + 1, r); if (c.ok) { const b = sim.place(t, sl.x + 1, sl.z + 1, r); if (b) { built++; if (b.std != null) forms.push(`${t}:${k}:${b.std}`); break; } } } }
    if (forms.some((f) => !['barracks:dirt:0', 'depot:dirt:0', 'range:gravel:1'].includes(f))) bad.push('base: a building did not take its form from its ground: ' + forms.join(' '));
    if (sim.canPlace('barracks', dx + 40, dz + 40, 0).ok) bad.push('base: a building may stand on bare ground');
    if (sim.canPlace('range', slabs[0][0].x + 1, slabs[0][0].z + 1, 0).ok && sim.has('barracks')) bad.push('base: a Firing Range may stand on dirt (it needs gravel)');
    if (!sim.slabLock('concrete')) bad.push('base: concrete can be poured with no Concrete Batch Plant');
    let gates = 0; { const z = dz + 30.5, a0 = sim.snapLine({ x: dx - 12.5, z }, 'grid', 'wall'), b0 = sim.snapLine({ x: dx + 12.5, z }, 'grid', 'wall', a0);
      if (sim.checkLine(a0, b0, 'wall').ok && sim.drawLine(a0, b0, 'wall')) { if (sim.gates.length) bad.push('base: a wall has a gate nobody put in it'); if (sim.checkGate(dx, dz + 12).ok) bad.push('base: a gate may be opened where there is no wall'); if (sim.openGate(dx + 0.5, z)) gates = sim.gates.length; if (gates !== 1) bad.push('base: no gate opened in the wall'); } else bad.push('base: no wall could be drawn'); }
    if (sim.b.some((b) => b.done && b.dark)) bad.push('base: a building on a foundation is without power');
    let lo = Infinity;
    for (let i = 0; i < 30000; i++) {
      sim.step(0.1); sim.drain();
      if (i % 500 === 0) { for (const r of [...sim.desk]) for (let k = 0; k < 3; k++) if (sim.decide(r.id, k)) break; lo = Math.min(lo, sim.supplies); fin('base supplies', sim.supplies); fin('base credits', sim.credits); fin('base morale', sim.morale); if (sim.morale < 0 || sim.morale > 100) bad.push(`base morale ${sim.morale}`); }
    }
    // (GC 0.97) a raid comes as a wave: it starts, is fought out in the game's own time, and ends with a report; a save in the
    // middle of one settles it as a raid was
    { const r = { k: 'raiders', size: 3, week: sim.week, wt: sim.wt, dir: 1 }; sim.raid = r; sim.raidStep();
      if (!sim.wave || !sim.wave.foes.length) bad.push('base: a raid did not come as a wave');
      else {
        const mid = new Sim({ state: JSON.parse(JSON.stringify(sim.save())) }); if (mid.raid || mid.wave) bad.push('base: a save in the middle of a wave did not settle it');
        let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; }
        if (sim.wave) bad.push('base: a wave never ended'); else if (!sim.lastRaid || !['repelled', 'held', 'overrun'].includes(sim.lastRaid.out)) bad.push('base: a wave ended without a report');
        console.log('WAVE', JSON.stringify({ secs: Math.round(t), ...sim.lastRaid }));
      } }
    // (GC 0.98) from above: the machines' dropships; under a shield over the whole base every one is turned away to land outside
    { const keep = sim.foeK; sim.foeK = 'bots'; sim.raid = { k: 'raiders', size: 5, week: sim.week, wt: sim.wt, dir: 0 }; sim.raidStep(); const w = sim.wave;
      if (!w || !w.drops.length) bad.push('base: a big raid of machines brought no dropships');
      else {
        // (GC 0.98.2) a generator standing for the dome: a dome whose generator is gone or switched off now drops
        const gen = { id: 1e6, type: 'shield', x: w.goal[0], z: w.goal[1], w: 2, d: 2, done: true, prog: 1, cond: 100, stock: {} }; sim.b.push(gen);
        w.shields = [{ id: gen.id, x: w.goal[0] + 0.5, z: w.goal[1] + 0.5, r: 60, max: 1e6, ch: 1e6, pw: 1, down: 0, flash: -9 }];
        let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; }
        sim.b = sim.b.filter(b => b !== gen);
        if (sim.wave) bad.push('base: a wave with dropships never ended');
        else if (!(sim.lastRaid.turned === w.drops.length && w.drops.every(d => d.div))) bad.push('base: a dropship landed under a shield');
        console.log('DROPS', JSON.stringify({ drops: w.drops.length, turned: sim.lastRaid.turned, absorbed: sim.lastRaid.absorbed, shelled: sim.lastRaid.shelled, out: sim.lastRaid.out }));
      }
      sim.foeK = keep; }
    // (GC 0.98.3) a turret fires on its ammunition: two at the goal of a wave, one dry, one stocked; the dry one never fires
    { sim.raid = { k: 'raiders', size: 3, week: sim.week, wt: sim.wt, dir: 2 }; sim.raidStep(); const w = sim.wave;
      if (w) { const g = w.goal, mk = (id, ammo) => ({ id, type: 'turret', x: g[0], z: g[1], w: 1, d: 1, done: true, prog: 1, cond: 100, crew: 9, stock: { ammo } }), dry = mk(1e6 + 1, 0), wet = mk(1e6 + 2, 15); sim.b.push(dry, wet);
        let t = 0, dryShots = 0, wetShots = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; for (const s of w.shots || []) { if (s.src === 'b' + dry.id) dryShots++; if (s.src === 'b' + wet.id) wetShots++; } w.shots = []; }
        sim.b = sim.b.filter(b => b !== dry && b !== wet);
        if (dryShots) bad.push('base: a turret with no ammunition fired');
        if (wetShots && !(wet.stock.ammo < 15)) bad.push('base: a turret fired and spent no ammunition');
        console.log('TURRETS', JSON.stringify({ dryShots, wetShots, left: +wet.stock.ammo.toFixed(1) })); } }
    // (FOB Commander's guide, item 8: the waves, the rest) the Leapers come over the wall with the rest, not ahead of them; the
    // wire slows and cuts whoever crosses it; raiders that get through carry off supplies
    { const keep = sim.foeK; sim.foeK = 'bugs'; sim.raid = { k: 'raiders', size: 4, week: sim.week, wt: sim.wt, dir: 3 }; sim.raidStep(); const w = sim.wave;
      if (w) {
        const J = w.foes.filter((f) => f.k === 'J'), L = w.foes.filter((f) => f.k === 'L'), avg = (a) => a.reduce((x, f) => x + f.delay, 0) / Math.max(1, a.length);
        const late = +(avg(J) - avg(L)).toFixed(1); if (J.length && !(avg(J) > avg(L) + 2)) bad.push(`base: the Leapers set off ${avg(J).toFixed(1)} s in, the rest ${avg(L).toFixed(1)} s: ahead of the fight`);
        w.wire = new Set(Array.from({ length: sim.N * sim.N }, (_, i) => i));     // (wire everywhere)
        let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; }
        if (!(sim.lastRaid && sim.lastRaid.cut > 10)) bad.push(`base: the wire cut nobody (${sim.lastRaid && sim.lastRaid.cut})`);
        console.log('WIRE', JSON.stringify({ leapersAfter: late, cut: sim.lastRaid.cut, killed: sim.lastRaid.killed, of: sim.lastRaid.n })); }
      sim.foeK = keep; }
    { sim.raid = { k: 'raiders', size: 6, week: sim.week, wt: sim.wt, dir: 0 }; sim.raidStep(); const w = sim.wave;
      if (w) { const keepT = sim.troops; sim.troops = []; const sup0 = sim.supplies = Math.max(sim.supplies, 2000); let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; } sim.troops = keepT;
        const R = sim.lastRaid; if (R.through && !(R.stolen > 0 && R.stolen <= R.through * 25 && sim.supplies < sup0)) bad.push(`base: ${R.through} got through and stole ${R.stolen}`);
        console.log('STOLEN', JSON.stringify({ through: R.through, stolen: R.stolen, out: R.out })); } }
    // (the waves, the rest) our own artillery: a Mortar Pit, crewed and stocked, shells the enemy in its reach
    { sim.raid = { k: 'raiders', size: 4, week: sim.week, wt: sim.wt, dir: 2 }; sim.raidStep(); const w = sim.wave;
      if (w) { const g = w.goal, mo = { id: 1e6 + 7, type: 'mortar', x: g[0] - 1, z: g[1] - 1, w: 2, d: 2, done: true, prog: 1, cond: 100, crew: 2, stock: { ammo: 20 } }; sim.b.push(mo);
        let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; } sim.b = sim.b.filter((b) => b !== mo);
        if (!(sim.lastRaid.mortared > 0) || !(mo.stock.ammo < 20)) bad.push(`base: the mortar did not fire (${sim.lastRaid.mortared} shells, ammo ${mo.stock.ammo})`);
        console.log('MORTAR', JSON.stringify({ shells: sim.lastRaid.mortared, killed: sim.lastRaid.byMortar, ammoLeft: +mo.stock.ammo.toFixed(1), of: sim.lastRaid.n })); } }
    // a breach is left a ruin after the wave, open in the next, until the engineers close it (one a watch, for supplies)
    { const hq = sim.b.find((b) => b.type === 'hq'); if (hq) for (const k of ['wall', 'fence']) { const a0 = sim.snapLine({ x: hq.x - 6.5, z: hq.z - 8.5 }, 'free', k), b0 = sim.snapLine({ x: hq.x + 6.5, z: hq.z - 8.5 }, 'free', k, a0); if (sim.checkLine(a0, b0, k).ok && sim.drawLine(a0, b0, k)) break; }
      const wall = []; for (let i = 0; i < sim.N * sim.N && wall.length < 3; i++) if (sim.walls[i] === 1) wall.push(i);
      if (wall.length) { sim.raid = { k: 'raiders', size: 2, week: sim.week, wt: sim.wt, dir: 1 }; sim.raidStep(); const w = sim.wave;
        for (const i of wall) { w.breach.add(i); w.hp.set(i, 0); } let t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; }
        const after = (sim.ruins || []).filter((i) => wall.includes(i)).length;
        sim.raid = { k: 'raiders', size: 1, week: sim.week, wt: sim.wt, dir: 1 }; sim.raidStep(); const open = wall.filter((i) => sim.wave && sim.wave.breach.has(i)).length; t = 0; while (sim.wave && t < 400) { sim.waveStep(0.05); t += 0.05; }
        sim.supplies = Math.max(sim.supplies, 5000); for (let i = 0; i < 40 * 60; i++) { sim.step(0.1); sim.drain(); }
        const left = (sim.ruins || []).filter((i) => wall.includes(i)).length;
        if (after !== wall.length || open !== wall.length || left >= after) bad.push(`base: ruins: ${after} left after the wave, ${open} open in the next, ${left} after the engineers`);
        console.log('RUINS', JSON.stringify({ breached: wall.length, after, openNext: open, afterTwoWatches: left })); } }
    const data = JSON.parse(JSON.stringify(sim.save())), s2 = new Sim({ state: data });
    if (s2.b.length !== sim.b.length || Math.abs(s2.supplies - sim.supplies) > 1e-6 || s2.troops.length !== sim.troops.length) bad.push('base: a loaded save is not the same base');
    if (laid < 4) bad.push(`base: only ${laid} of 4 foundations could be laid`);
    if (built < 3) bad.push(`base: only ${built} buildings went up on the foundations`);
    console.log('BASE', JSON.stringify({ gates, laid, built, day: Math.floor(sim.time.day), charter: C.STAGES[sim.stage || 0].name, buildings: sim.b.length, troops: sim.troops.length, supplies: Math.round(sim.supplies), lowest: Math.round(lo), credits: Math.round(sim.credits), morale: Math.round(sim.morale), save: JSON.stringify(data).length }));
  } catch (err) { bad.push('base threw: ' + err.message + ' ' + String(err.stack).split('\n')[1]); }
}
console.log(bad.length ? 'FAULTS:\n  ' + bad.join('\n  ') : 'no faults found');
process.exit(bad.length ? 1 : 0);
