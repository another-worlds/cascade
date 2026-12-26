// The scene's world matrices, only for what is seen. three.js walks the whole
// tree before every picture, hidden parts too: seven thousand objects in the
// district, and more than half of them are the insides of far places and cars.
// Here the walk stops at a hidden object and catches up when it is shown
// again. Objects with a walk of their own (cameras, the cars' rigs) keep it.
import * as THREE from 'three';

const own = THREE.Object3D.prototype.updateMatrixWorld;
/** Objects that the walk passed by while they were hidden. */
const behind = new WeakSet();
/** `lamps.take(root)`: called for each lamp the walk meets, and once for each new thing with a walk of its own, before the picture (view.mjs, lights.mjs). */
export const lamps = {take: null};
const known = new WeakSet();

export function placeSeen(o, force = false) {
  if (o.isPointLight || o.isSpotLight) lamps.take?.(o);
  if (o.updateMatrixWorld !== own) { if (!known.has(o)) { known.add(o); lamps.take?.(o); } o.updateMatrixWorld(force); return; }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate) {
      if (o.parent === null) o.matrixWorld.copy(o.matrix);
      else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    }
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (!c.visible) { if (!behind.has(c)) behind.add(c); continue; }
    placeSeen(c, behind.delete(c) || force);
  }
}
