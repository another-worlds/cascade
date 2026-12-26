// The line of the mess in «Тишина»: for a meal the packs rise out of the
// counter; the one in the middle is the player's (region/prison/day.rs).
import * as THREE from 'three';
import {thingMesh} from '../things.mjs';

/** So deep the packs lie in the counter between the meals, and how far apart. */
const DEEP = 0.16, GAP = 0.5, SIDE = 2;

export function createMeal(R) {
  const D = R.data.prison.day;
  if (!D?.meal) return {step() {}};
  const root = new THREE.Group(); root.name = 'prison-meal'; root.userData.keep = true; root.userData.rooms = 'still'; root.visible = false;
  const [x, y, z] = D.meal.line, top = y - 0.07, packs = [];
  for (let i = -SIDE; i <= SIDE; i++) {
    const p = thingMesh(D.meal.thing);
    p.position.set(x, top - DEEP, z + i * GAP); p.rotation.y = Math.PI / 2 + 0.16 * Math.sin(i * 5.1);
    root.add(p); packs.push(p);
  }
  R.view.built.prison.group.add(root);
  let k = 0;
  return {
    root,
    step(dt, here) {
      const d = R.st.prison?.day, on = d?.now === 'meal';
      k = Math.max(0, Math.min(1, k + (on ? dt : -dt) / 1.4));
      root.visible = here && k > 0;
      if (!root.visible) return;
      packs.forEach((p, i) => { const q = Math.max(0, Math.min(1, k * 1.4 - Math.abs(i - SIDE) * 0.1)); p.position.y = top - DEEP * (1 - q * q * (3 - 2 * q)); });
      packs[SIDE].visible = !on || !!d.food;
    },
  };
}
