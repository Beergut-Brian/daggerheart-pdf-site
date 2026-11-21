// The monsters on the battle map: one entry per mini (the Skeletal Harvester is the only one).
//   id, name      used by the attack and in the log
//   loader        (ctx) => THREE.Object3D, built at the origin facing +z, base on y = 0.
//   position      [x, z] on the table (the map's surface is at y = 0.03)
//   rotation      turn about the vertical, radians (+ is counter-clockwise from above)
//   scale         1 = as loaded
//   base          { r: radius, top: colour of the flocking }
//   role          'monster' here; the party's pieces (js/pieces.js, js/party.js) are the heroes. The one with target: true is what they attack
//   height, reach  the target's height and the half-width of its footprint (claws included), table units: size the attack's effects
//   difficulty    the target's Difficulty: an attack roll at or above it hits
import * as THREE from '../vendor/three.bundle.js';

export const MINIS = [
  // the big one: Coach's Skeletal Harvester (models/adv/skeletal_harvester.glb, loaded after the opening by loadAdversary in pieces.js).
  // Until then, and if the file fails, the target is an empty group (hidden) or a plain disc; `height`, `base.r` and `difficulty`
  // are the config values for that moment and are replaced by the file's measured box and glTF extras when it loads.
  // 3 ft round base = 0.457 m radius, 2.74 m tall; at 0.4 table units a metre (PIECES.scale) that is 0.183 and 1.10.
  { id: 'harvester', name: 'the Skeletal Harvester', loader: () => { const g = new THREE.Group(); g.visible = false; return g; }, position: [3.4, 0.2], rotation: -1.92, scale: 1,
    base: { r: 0.183, top: 0 }, attack: 'melee', role: 'monster', target: true, height: 1.1, reach: 0.33, dim: 1,
    difficulty: 18 },   // Difficulty 18 (the glb's extras say the same): what an attack roll must meet or beat
];
