// The helmet's lamp (key L on foot): a spot from the forehead along the look.
// The core keeps whether it is on (`person_lamp`, region_state().person.lamp).
// The beam is one of the two spots of the pool (game/lights.mjs).
import * as THREE from 'three';

export function createLamp(R) {
  const {view, g} = R;
  const light = new THREE.SpotLight(0xf4f8ff, 0, 34, 0.62, 0.75, 1.35);
  light.name = 'helmet-lamp';
  view.scene.add(light, light.target);
  const f = new THREE.Vector3(), up = new THREE.Vector3();
  let k = 0;
  const on = () => !!R.st.person?.lamp && !g.seated && g.pose?.kind !== 'ride' && g.pose?.kind !== 'lie';
  return {
    get on() { return on(); },
    set(v, quiet = false) { if (!!R.st.person?.lamp === v) return; R.act('person_lamp', {on: v}, null, 9, {quiet: true}); if (!quiet) R.sfx('ui', {kind: 'select', gain: 0.35}); },
    press(code) {
      if (code !== 'KeyL' || g.seated || g.pose?.kind === 'ride') return false;
      this.set(!R.st.person?.lamp);
      return true;
    },
    draw(eye, camQ, dt) {
      k += ((on() ? 1 : 0) - k) * Math.min(1, dt * 14);
      light.intensity = k < 0.01 ? 0 : 95 * k;
      f.set(0, 0, -1).applyQuaternion(camQ); up.set(0, 1, 0).applyQuaternion(camQ);
      light.position.copy(up).multiplyScalar(0.11).addScaledVector(f, 0.05);
      light.target.position.copy(f).multiplyScalar(12);
      light.updateMatrixWorld(); light.target.updateMatrixWorld();
    },
  };
}
