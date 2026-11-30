// The world types: one list for the war map, the ground fight and the base (docs/vision/README.md, call 11; the ground
// fight's guide, section 4). Six, fewer and stronger: the near ones folded together. The moon is a campaign world; Mars is
// not a world of its own (the desert's red variant); burnt ground is not a world (scorch and ash are what the fight leaves).
// Ids are the ground fight's. The war map (js/warmap/config.js TYPES, "highlands" for the grass) and FOB Commander
// (js/base/site.js BIOMES, with its steppe and ashlands) take this list up in their own work; worldOf() reads their ids.

export const WORLDS = {
  grass:  { name: 'Grass highlands', the: 'the grass highlands',
    look: 'Green and gold, tall grass, broadleaf trees, rivers; dry plains on its edges.',
    does: 'Cover in the grass and shorter sight. Fire spreads in dry grass.' },
  desert: { name: 'Desert', the: 'the desert', variants: { red: { name: 'Red desert', the: 'the red desert' } },
    look: 'Ochre to rust sand, stony flats, quiver trees, oases; a red variant for the Mars look.',
    does: 'Open ground and long sight. Heat haze and sandstorms.' },
  jungle: { name: 'Jungle', the: 'the jungle',
    look: 'Deep greens, murky water, crowns overhead.',
    does: 'Short sight; the thermal sight shows through the canopy.' },
  ice:    { name: 'Frozen glaciers', the: 'the frozen glaciers',
    look: 'White and blue-grey, ice over rivers, pines, blown snow.',
    does: 'Slower going. Tracks and craters show dark; ice breaks.' },
  moon:   { name: 'Rocky moon', the: 'the rocky moon',
    look: 'Grey dust, black sky, hard light, pits.',
    does: 'The airless world: low gravity, faster, bigger blasts, no weather.' },
  city:   { name: 'City outskirts', the: 'the city outskirts',
    look: 'Asphalt, concrete, hab blocks, lit at night.',
    does: 'Streets channel the fight; strikes wreck buildings.' },
};
export const WORLD_LIST = Object.keys(WORLDS);

// Older ids, folded in: the war map's highlands and FOB Commander's steppe are the grass; its ashlands were burnt ground,
// which is not a world, so they read as the grass they burned; its tundra is the ice; Mars is the desert's red variant.
const FOLD = { highlands: ['grass'], steppe: ['grass'], ash: ['grass'], tundra: ['ice'], mars: ['desert', 'red'] };
// { type, variant } for any world id, old or new (unknown ids read as the grass)
export function worldOf(id) {
  if (WORLDS[id]) return { type: id, variant: null };
  const f = FOLD[id]; return f ? { type: f[0], variant: f[1] || null } : { type: 'grass', variant: null };
}
// a world's name (its variant's, if it has one): "Grass highlands", "Red desert"
export function worldName(id, the = false) {
  const w = worldOf(id), W = WORLDS[w.type], v = w.variant && W.variants && W.variants[w.variant];
  return (v || W)[the ? 'the' : 'name'];
}
