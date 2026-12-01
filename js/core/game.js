// THE GAME'S OWN CONSTANTS, used across its parts (step 6: they lived in the old war room's config, js/galaxy, now retired).
// The version (the hub raises it at each merge), the sides' colours (the hub's call 6), the default names, and how the war's
// enemies and its landings read in the ground fight.
export const VERSION = '0.99.10';
export const COLOR = { fed: '#7fe9e0', molt: '#ff9a3d', foundry: '#ff6a4d', talon: '#b58cff', amber: '#f5d547' };
export const NAMES = {
  capital: 'Aurelia',     // the default; the player names their own headquarters when founding the command
  capitals: ['Aurelia', 'Highmark', 'Port Meridian', 'Castellan', 'Ardent', 'Kestrel Station', 'Longwatch', 'Solace'],
  factions: { molt: 'The Molt', foundry: 'The Foundry', talon: 'The Talon' },
};
export const FACTIONS = ['molt', 'foundry', 'talon'];
// the ground fight's name for each enemy, and its objectives attacking and defending
export const GROUND_FOE = { molt: 'bugs', foundry: 'bots', talon: 'lizards' };
export const GROUND_OBJ = { atk: ['fortress', 'nuke'], def: ['evac', 'vip'] };
