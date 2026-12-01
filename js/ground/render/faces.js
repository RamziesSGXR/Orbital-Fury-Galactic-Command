// (the ground fight's guide, item 5) A Vanguard's face for the debrief: until the people pass makes portraits (Ramzies, 30
// November 2026: "their figure, close"), the game's own Vanguard figure (base/models.js, as units3d.js draws it in a fight) in
// the livery, head and shoulders, rendered once into a picture and kept. kind 'troop': an Infantry trooper's (a troops-only landing's
// sergeants of the line).
import * as THREE from '../../vendor/three.js';
import { makeMats, makePerson, poseKit } from '../../base/models.js';

const CACHE = new Map();
const PLAIN = { primary: '#2f8f9c', secondary: '#f2efe4', logo: { shape: 'shield', bg: '#2f8f9c', sym: 'star', fg: '#f2efe4' } };
export function vanguardFace(livery = null, size = 160, kind = 'vg') {
  const L = livery || PLAIN, key = `${L.primary}|${L.secondary}|${size}|${kind}`;
  if (CACHE.has(key)) return CACHE.get(key);
  let url = '';
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#dfe6ee', '#2a2620', 1.3));
    const key1 = new THREE.DirectionalLight('#fff4e4', 2.4); key1.position.set(1.2, 2, 2.2); sc.add(key1);
    const rim = new THREE.DirectionalLight('#9fd8ff', 1.2); rim.position.set(-2, 1, -1.5); sc.add(rim);
    const mats = makeMats(L), g = makePerson({ ...mats, prim: new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.6, metalness: 0.3 }) }, kind === 'troop' ? 'troop' : 'vg');
    poseKit(g, 'stand'); g.rotation.y = 0.35; sc.add(g); g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g), h = box.max.y - box.min.y, top = box.max.y, cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
    const cam = new THREE.PerspectiveCamera(26, 1, 0.001, 100);
    cam.position.set(cx + h * 0.12, top - h * 0.16, cz + h * 0.95); cam.lookAt(cx, top - h * 0.2, cz);
    R.render(sc, cam); url = cv.toDataURL('image/png');
    R.dispose(); try { R.forceContextLoss(); } catch { /* gone */ }
  } catch { url = ''; }
  CACHE.set(key, url);
  return url;
}
