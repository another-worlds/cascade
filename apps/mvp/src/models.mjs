// The hard-surface models of the showcase (stage 5): the carbine with the
// hands, the gunman, the interceptor «Скат». Made by script in Blender
// (models/make_models.py), bundled into main.js as bytes, parsed once before
// the first frame. A file's nodes are the parts the page moves.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import carbine from '../models/carbine.glb';
import gunman from '../models/gunman.glb';
import skat from '../models/skat.glb';

const FILES = {carbine, gunman, skat};
const loaded = {};

export async function loadModels() {
  const loader = new GLTFLoader();
  for (const [name, bytes] of Object.entries(FILES)) {
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const parts = {};
    for (const o of [...gltf.scene.children]) { o.removeFromParent(); parts[o.name] = o; }
    loaded[name] = parts;
  }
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
