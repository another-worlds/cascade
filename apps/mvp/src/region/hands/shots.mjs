// Pictures of the things themselves for the screens: each kind drawn once, at
// the start, in a small lit scene of its own, onto a canvas with a clear
// ground. The vend's cards use them, and any other page may:
// R.hands.picture(kind) → a canvas 256 × 256 or null.
import * as THREE from 'three';
import {thingMesh, thingSize, thingBox, dropThing} from '../things.mjs';

/** `PX`: dots across a picture. */
export function createShots(renderer, PX = 256) {
  const got = new Map();
  let rig = null;
  function studio() {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
    // A white room with three bright walls, for the reflections of glass and metal.
    const room = new THREE.Scene(), wall = (c, s, p, k) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide}));
      m.material.defines = {TONE_MAPPING: ''}; // its colour is light already (game/haze.mjs)
      m.position.set(...p); room.add(m);
    };
    wall(0x55626c, [10, 10, 10], [0, 0, 0], 0.6); wall(0xffffff, [5, 0.1, 5], [0, 4.8, 0], 5); wall(0xd8ecff, [0.1, 5, 4], [-4.8, 0.5, 1], 3); wall(0xffe3c4, [0.1, 3, 3], [4.8, 0, 1.5], 2.2);
    const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(room, 0.03);
    scene.environment = env.texture;
    const key = new THREE.DirectionalLight(0xfff2e2, 2.6), side = new THREE.DirectionalLight(0xbfe2ff, 1.4);
    key.position.set(1.2, 2.2, 2.4); side.position.set(-2, 0.8, 0.4);
    scene.add(key, side, new THREE.HemisphereLight(0xdfeefc, 0x59636b, 0.9));
    const rt = new THREE.WebGLRenderTarget(PX, PX, {samples: 4});
    rt.isXRRenderTarget = true; rt.texture.internalFormat = 'RGBA8'; // its colours stay as they are: outside such a target every material is painted for the last pass (game/haze.mjs)
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    return {scene, cam, rt, gen, env, room, kept: []};
  }
  /**
   * Hand the programs of the pictures over to the card, so that take() finds
   * them ready (game/prepare.mjs). The things stay till done(): with the last
   * material that uses it a program goes away.
   */
  function order(kinds) {
    rig ??= studio();
    const {scene, cam, rt} = rig, was = renderer.getRenderTarget(), all = kinds.map(([kind, data]) => thingMesh(kind, {kind, ...data}));
    for (const o of all) { o.traverse((x) => { x.visible = true; }); scene.add(o); }
    renderer.setRenderTarget(rt); renderer.compile(scene, cam); renderer.setRenderTarget(was);
    for (const o of all) scene.remove(o);
    rig.kept.push(...all);
  }
  /** The picture of `o` that stands on y 0 in the middle, `w` × `h` × `d` metres, seen from `a` round it and `b` up. */
  function snap(o, [w, h, d], a, b) {
    rig ??= studio();
    const {scene, cam, rt} = rig, r = Math.hypot(w, h, d) / 2, away = r / Math.sin(12 * Math.PI / 180) * 1.02;
    scene.add(o);
    o.traverse((x) => { x.visible = true; x.frustumCulled = false; });
    cam.position.set(Math.sin(a) * Math.cos(b) * away, h / 2 + Math.sin(b) * away, Math.cos(a) * Math.cos(b) * away);
    cam.near = away - r * 1.2; cam.far = away + r * 1.2; cam.updateProjectionMatrix();
    cam.lookAt(0, h / 2, 0);
    const was = {rt: renderer.getRenderTarget(), c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), auto: renderer.shadowMap.autoUpdate};
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, cam);
    const buf = new Uint8Array(PX * PX * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, PX, PX, buf);
    renderer.setRenderTarget(was.rt); renderer.setClearColor(was.c, was.a); renderer.shadowMap.autoUpdate = was.auto;
    scene.remove(o);
    const cv = document.createElement('canvas'); cv.width = cv.height = PX;
    const c = cv.getContext('2d', {willReadFrequently: true}), im = c.createImageData(PX, PX);
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const i = ((PX - 1 - y) * PX + x) * 4, j = (y * PX + x) * 4, al = buf[i + 3];
      const k = al > 0 ? 255 / al : 0; // the edge was mixed with the clear ground
      im.data[j] = Math.min(255, buf[i] * k); im.data[j + 1] = Math.min(255, buf[i + 1] * k); im.data[j + 2] = Math.min(255, buf[i + 2] * k); im.data[j + 3] = al;
    }
    c.putImageData(im, 0, 0); cv.version = 1; // it never changes (ui/sheet.mjs)
    return cv;
  }
  function take(kind, data = {}) {
    if (got.has(kind)) return got.get(kind);
    got.set(kind, null);
    try {
      const o = thingMesh(kind, {kind, ...data}), [w, h, d] = thingSize(kind, data), mid = thingBox(kind, {kind, ...data})?.mid;
      if (mid) o.position.set(-mid[0], -mid[1], -mid[2]);
      got.set(kind, snap(o, [w, h, d], 0.55, h > Math.max(w, d) * 1.4 ? 0.16 : 0.42));
      dropThing(o);
    } catch (e) { console.warn('hands: no picture of', kind, e?.message ?? e); }
    return got.get(kind);
  }
  return {
    take, order, snap,
    get: (kind) => got.get(kind) ?? null,
    /** All pictures are taken: the small scene goes. */
    done() {
      if (!rig) return;
      for (const o of rig.kept) dropThing(o);
      rig.room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      rig.rt.dispose(); rig.env.dispose(); rig.gen.dispose(); rig = null;
    },
  };
}
