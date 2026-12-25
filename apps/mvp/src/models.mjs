// The models of the showcase: the carbine with the hands, the gunman, the
// interceptor «Скат» (stage 5, models/make_models.py), the big masses of the
// places (stage 7, models/make_masses.py, make_station.py, make_works.py, make_town.py, make_rudny.py), the things you
// use from half a metre: terminals, the bench, crates, the multitool
// (make_items.py), the hull of the player's ship (make_ship.py). Made by script in Blender, bundled into main.js as bytes, parsed once before
// the first frame. A file's nodes are the parts the page moves.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {fileBytes} from './files.mjs';
import carbine from '../models/carbine.glb';
import gunman from '../models/gunman.glb';
import skat from '../models/skat.glb';
import city from '../models/city.glb';
import station from '../models/station.glb';
import works from '../models/works.glb';
import town from '../models/town.glb';
import rudny from '../models/rudny.glb';
import items from '../models/items.glb';
import ship from '../models/ship.glb';
import sil from '../models/sil.glb'; // samples of the city's silhouette, only for dev/look.html
import mount from '../models/mount.glb'; // the mountain by the cleft, a sample too
import grow from '../models/grow.glb'; // two silhouettes of the city, samples too
import net from '../models/net.glb'; // the silhouette that follows from the schemes, a sample too

const FILES = {carbine, gunman, skat, city, station, works, town, rudny, items, ship, sil, mount, grow, net};
const loaded = {};

export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(Object.entries(FILES).map(async ([name, url]) => {
    const bytes = await fileBytes(url);
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const parts = {};
    for (const o of [...gltf.scene.children]) { o.removeFromParent(); parts[o.name] = o; }
    loaded[name] = parts;
  }));
}

/**
 * Fresh copies of a model's parts by name, at their joints; geometry and
 * materials are shared, except the ones named in `own` (glows the page
 * changes one by one): {parts, mats: {name: material}}.
 */
export function model(name, own = {}) {
  const parts = {}, mats = {};
  for (const [key, node] of Object.entries(loaded[name])) {
    const copy = node.clone(true);
    copy.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.material.name;
      if (own[n]) o.material = mats[n] ??= own[n];
      else mats[n] = o.material;
    });
    parts[key] = copy;
  }
  return {parts, mats};
}

/** A glowing surface that tone mapping leaves alone. */
export const glowing = (r, g, b, k = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b).multiplyScalar(k), toneMapped: false});
