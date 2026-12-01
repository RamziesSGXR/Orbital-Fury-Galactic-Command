// (GC 0.99) THE WAR, AS SOLD: the main menu's Federation adverts and its FRONT ticker, for the menu's new look ("the
// contractor's terminal", Ramzies' pick). docs/DIRECTION.md: Cyberpunk 2077's people and culture, holo-adverts and corporate
// branding, a war sold like a product; the satire is in the writing, dark and dry.
//   advert()    the HOME page's advert: every advert at once, stacked; the stylesheet turns from one to the next (.hadv)
//   ticker(war) the line along the foot of HOME: the campaign's own news first (the war map's log, read from its save),
//               then the Federation's. war: the campaign's save as stored (ofgc.warmap), or null
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

export const ADVERTS = [
  { brand: 'FEDERATION NAVAL PROCUREMENT', head: 'A CARRIER<br>IS FOREVER.*', body: 'Six bays. Eight hundred crew. A hull that outlives its warranty, and most of its crew.',
    fine: '*Forever is defined as the contract term. Hull losses are not covered. Crew losses are not covered. Ask your quartermaster about extended cover.' },
  { brand: 'FEDERATION RECRUITING OFFICE', head: 'SEE THE GALAXY.<br>MOSTLY FROM ORBIT.*', body: 'Five-year terms. Three meals a day. Dental included. Return travel included where applicable.',
    fine: '*Ground postings at the Federation’s discretion. The Federation’s discretion is final.' },
  { brand: 'FEDERATION WAR BONDS', head: 'OWN A PIECE<br>OF THE FRONT.', body: 'Every world taken pays a dividend. Every world lost is a strategic consolidation, and pays a smaller one.',
    fine: 'Past victories are no guarantee of future victories. Your capital is at risk. So is everyone else.' },
  { brand: 'VANGUARD ASSURANCE GROUP', head: 'THEY’RE<br>COVERED.*', body: 'Every Vanguard is insured like the asset they are. Premiums are taken at source. You will not notice them.',
    fine: '*Cover runs from the drop to the drop’s conclusion. Benefits are paid to the next of kin, or in their absence to the Federation.' },
];

export function advert() {
  return `<aside class="hadv" aria-label="Federation advertising"><div class="hads">${ADVERTS.map((a, i) => `<div class="ad" style="--i:${i}"><i>${a.brand}</i><b>${a.head}</b><p>${a.body}</p><small>${a.fine}</small></div>`).join('')}</div><span class="hglitch" aria-hidden="true"></span></aside>`;
}

// the Federation's own news, always running
const WIRE = [
  'The Foundry is reminded it is in breach of contract',
  'Defence shares up 4% on the casualty figures',
  'Recruiting: five-year terms, dental included',
  'Ration packs now 4% more ration',
  'Losses this quarter within forecast, says the Board',
  'Federation spokesperson: “The front is exactly where we want it”',
  'Outer lanes quiet. Quiet is billable',
  'Weather on the front: shelling, clearing by evening',
  'The Board thanks every Vanguard for their continued service and their continued premiums',
];
// a loss, as the Board puts it
const SPIN = ['The Board calls it a strategic consolidation', 'Procurement is pleased to announce replacement hulls', 'Shares steady'];

// (GC 0.99.10) the war by its enemies, for HOME's contract and the ticker: 'the Foundry war', 'the Molt and Talon war'
const ADJ = { foundry: 'Foundry', molt: 'Molt', talon: 'Talon' };
const foesOf = (war) => (war && Array.isArray(war.foes) ? war.foes : ['foundry']).map((s) => ADJ[s]).filter(Boolean);
const listed = (a) => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || 'Foundry';
export function warName(war) { return war && Array.isArray(war.worlds) ? `the ${listed(foesOf(war))} war` : 'the war for the lanes'; }

export function ticker(war) {
  const items = [], live = war && Array.isArray(war.worlds) && !war.over;
  if (live) {
    const held = war.worlds.filter((w) => w.owner === 'fed').length;
    const foes = foesOf(war);     // (the war map, step 5: its enemies)
    items.push(`Day ${Math.floor(war.day || 0) + 1} of the ${listed(foes)} contract: ${held} of ${war.worlds.length} worlds under Federation management`);
    // the war map's own log (js/warmap/sim.js note()): the last few things that mattered, newest first
    const log = (Array.isArray(war.log) ? war.log : []).filter((e) => e && e.text && e.kind !== 'built').slice(-4).reverse();
    log.forEach((e, i) => items.push(`Day ${Math.floor(e.day || 0) + 1}: ${String(e.text).replace(/\.$/, '')}${e.tone === 'bad' ? `. ${SPIN[i % SPIN.length]}` : ''}`));
  } else items.push('No contract signed. The war for the lanes is open for tender');
  items.push(...WIRE);
  const line = items.map((t) => `<span>${esc(t)}</span>`).join('<i aria-hidden="true">///</i>');
  const secs = Math.round(items.join('').length * 0.22) + 20;     // a steady reading pace, however long the line
  // the line twice over, side by side, sliding left by one length and starting again: it runs on without a seam
  return `<div class="htick" role="marquee" aria-label="The front"><b>FRONT</b><div class="hview"><div class="hline" style="--dur:${secs}s"><div class="hrun">${line}<i aria-hidden="true">///</i></div><div class="hrun" aria-hidden="true">${line}<i>///</i></div></div></div></div>`;
}
