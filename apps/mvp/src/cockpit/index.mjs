// The cockpit's half of the page (gameplay, 2026-12-23): instruments,
// controls and the ship's answers. The world is the core's (ADR 0001); every
// interface here is a device in the ship (BODY-3). The hull and the
// cockpit's shape are ship.mjs.
//
//   atc.mjs      the dispatcher: calls, the berth's lights
//   traffic.mjs  the shuttles beside the corridor, the berth's turrets
//   geo.mjs      painted pieces gathered into one mesh
//   impacts.mjs  what shots do to the world (particles, marks, drone, noises)
import {createTraffic} from './traffic.mjs';
import {createImpacts} from './impacts.mjs';

export function createCockpit({core, game, view, devices, work}) {
  const g = game.g, W = work.W;
  const traffic = createTraffic({core, game, view, work});
  const impacts = createImpacts({core, game, view, work});

  /** Keys in the seat; true when one was taken. */
  function press(code) {
    if (code === 'KeyT') return askDispatcher();
    return false;
  }

  /** T: ask the dispatcher for the pad, or give it back. */
  function askDispatcher() {
    const a = W.st.atc;
    if (!a) return true;
    const held = a.phase === 'cleared' || a.phase === 'corridor';
    const r = W.act(held ? 'atc_cancel' : 'atc_request', {}, null, 0, 'ship');
    if (!r.ok) { W.toast('Диспетчер Д1: отказ', r.reason, 4); W.sfx?.('ui', {kind: 'deny', gain: 0.7}); }
    return true;
  }

  function step() {}
  function draw(eye, camQ, dt) { traffic.draw(eye, dt); impacts.draw(eye, dt); }
  void g; void devices;
  return {press, step, draw, traffic, impacts};
}
