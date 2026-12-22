// Things in the hands: the player's arms, what they hold, wear and carry
// (GAMEPLAY.md). The core says what is where (person.rs); this part moves the
// hands to it, takes, puts, drinks, wears, and draws every thing of the world.
//
// For the other parts:
//   R.hands.held() → {id, kind, group, data} | null — the thing in the hand
//   R.hands.busy — a movement plays now
//   R.hands.play(clip, {target, s, at, run, end, two}) — the hand goes to a
//     system point for real and comes back; clips: reach, take, put, press,
//     turn, pull, lever, insert, hold; `run` is called at the share `at`
//   R.hands.show(on) — off in a seat, at a turret, with locked hands
import * as THREE from 'three';
import {createRig} from './hands/rig.mjs';
import {goClip} from './hands/clips.mjs';
import {thingMesh, syncThing, levelWater} from './things.mjs';

export function createHands(R) {
  const {g, view, game} = R;
  const rig = createRig(view.scene);
  let shown = true, held = null;
  let yaw0 = 0, pitch0 = 0, force = null;
  const api = {
    rig, thingMesh,
    held: () => held,
    get busy() { return !!rig.cur; },
    play(clip, o = {}) { return rig.play(goClip(rig, clip, o)); },
    show(on) { shown = !!on; },
    /** For pictures: hold a thing that the core does not know. */
    force(d) { force = d; },
    step(dt) {
      rig.show = shown && !g.seated && !g.anim && !R.W.tool && !(R.devices.wrist?.open);
      const data = force ?? R.st.person?.hands ?? R.st.person?.hand ?? null;
      if ((data?.id ?? null) !== (held?.id ?? null)) {
        held?.group.removeFromParent();
        held = data ? {id: data.id, kind: data.kind, group: thingMesh(data.kind, data), data} : null;
        rig.take(held, false);
      } else if (held && held.data !== data) { held.data = data; syncThing(held.group, data); }
      const v = Math.hypot(g.body.vel[0], g.body.vel[2]);
      const turn = [(g.body.yaw - yaw0) / Math.max(dt, 1e-3), (g.body.pitch - pitch0) / Math.max(dt, 1e-3)];
      yaw0 = g.body.yaw; pitch0 = g.body.pitch;
      rig.step(dt, g.pose || g.seated ? 0 : v, [Math.max(-4, Math.min(4, turn[0])) / 4, Math.max(-4, Math.min(4, turn[1])) / 4]);
    },
    draw(eye, camQ, dt) {
      rig.place(eye, camQ, dt);
      if (held) { const q = held.group.getWorldQuaternion(new THREE.Quaternion()).invert(); const u = game.frameUp(g.frame); levelWater(held.group, new THREE.Vector3(u[0], u[1], u[2]).applyQuaternion(q)); }
    },
  };
  return api;
}
