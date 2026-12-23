// What the ship is doing, and what the marks mean while it does: paint says
// what is always true, light says what is true now. The red line of the pad is
// one thing with two faces: while the ship moves its lamps burn and nobody
// steps over it; while it stands they are dark and the line is only paint.
import * as THREE from 'three';
import {RED, SHIP} from './hangar.mjs';
import {N} from './norms.mjs';

const WHERE = `габарит корабля и ${N.red.v} м вокруг`;
export const STATES = {stand: 'Стоит', warm: 'Прогрев', start: 'Взлёт'};
const JET = 9;                                    // m behind the nozzle where warm engines still push a person (our own assumption)

export function createState({world, ship}) {
  let now = 'stand', heat = 0;
  // Lamps in the red line, a step apart, so the line itself says «now».
  const spots = []; { const step = 1.5, x0 = RED.x0 + 0.05, x1 = RED.x1 - 0.05, z0 = RED.z0 + 0.05, z1 = RED.z1 - 0.05, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step); for (let i = 0; i <= nx; i++) for (const z of [z0, z1]) spots.push([x0 + (x1 - x0) * i / nx, z]); for (let j = 1; j < nz; j++) for (const x of [x0, x1]) spots.push([x, z0 + (z1 - z0) * j / nz]); }
  const lampMat = new THREE.MeshBasicMaterial({color: 0x1a0503}), lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.02, 12), lampMat, spots.length), M = new THREE.Matrix4();
  spots.forEach(([x, z], i) => lamps.setMatrixAt(i, M.makeTranslation(x, 0.01, z))); lamps.name = 'state:line'; lamps.userData.noCast = true; world.add(lamps);
  // The rim of a hot nozzle glows until the metal is cold; the fans' rims burn while they may start.
  const glow = (geo) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: 0x000000})); m.userData.noCast = true; m.visible = false; ship.group.add(m); return m; };
  const rims = [-1, 1].map((s) => { const m = glow(new THREE.TorusGeometry(0.565, 0.012, 6, 48)); m.position.set(s * 3.6, -0.4, 9.0); return m; });
  const fans = [-1, 1].flatMap((s) => [-3.4, 3.2].flatMap((z) => [0.735].map((y) => { const m = glow(new THREE.TorusGeometry(0.69, 0.014, 6, 48).rotateX(Math.PI / 2)); m.position.set(s * 3.6, y, z); return m; })));
  const base = {stair: 1, cargoDoor: 1, bayDoor: 1, gear: 1, landingLights: 0, interiorLights: 1, thrust: {main: 0, vtol: 0}};
  const want = {stand: {}, warm: {stair: 0, cargoDoor: 0, landingLights: 1}, start: {stair: 0, cargoDoor: 0, landingLights: 1, thrust: {main: 0.2, vtol: 1}}};
  return {
    get now() { return now; },
    set(s) { now = s; },
    /** `dt` 0 with `still`: jump to the state at once. */
    update(dt, t, still = false) {
      ship.set({...base, ...want[now]}, still ? undefined : dt);
      const hot = now === 'stand' ? 0 : now === 'warm' ? 0.6 : 1; heat += (hot - heat) * (still ? 1 : 1 - Math.exp(-dt / (hot > heat ? 2.5 : 14)));
      for (const m of rims) { m.visible = heat > 0.03; m.material.color.setRGB(5 * heat, 1.1 * heat * heat, 0.12 * heat * heat); }
      const beat = t % 1 < 0.55 ? 1 : 0.12, on = now === 'start' ? beat : now === 'warm' ? 1 : 0;
      lampMat.color.setRGB(...(now === 'stand' ? [0.10, 0.02, 0.012] : now === 'warm' ? [4.2, 1.7, 0.12] : [6 * on, 0.35 * on, 0.15 * on]));
      for (const m of fans) { m.visible = now !== 'stand'; m.material.color.setRGB(...(now === 'warm' ? [2.4, 1.0, 0.08] : [4 * on, 0.3 * on, 0.1 * on])); }
    },
    /** What the state does to a person: where they may not step, what pushes them. Returns the words of the rule, or null. */
    act(eye, was, dt) {
      if (now === 'stand' || eye.y > 6) return null;
      const inside = (x, z) => x > RED.x0 && x < RED.x1 && z > RED.z0 && z < RED.z1, inShip = eye.y > 2.2;
      if (inShip) return null;
      if (inside(eye.x, eye.z)) {
        if (!inside(was.x, was.z)) { eye.x = was.x; eye.z = was.z; return {say: 'Красная линия', rule: 'Корабль готовится двигаться: за линию не пускают', from: WHERE}; }
        // Whoever is caught inside is led out by the nearest side.
        const d = [[eye.x - RED.x0, -1, 0], [RED.x1 - eye.x, 1, 0], [RED.z1 - eye.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; eye.x += d[1] * dt * 1.6; eye.z += d[2] * dt * 1.6;
        return {say: 'Красная линия', rule: 'Корабль готовится двигаться: выйди за линию', from: WHERE};
      }
      for (const [x, z] of SHIP.engines) if (Math.abs(eye.x - x) < 1.3 && eye.z < z && eye.z > z - JET) { eye.z -= dt * 3.2 * (1 - (z - eye.z) / JET); return {say: 'Струя', rule: 'Двигатель работает: струя толкает назад', from: 'сопло двигателя'}; }
      return null;
    },
  };
}
