// The picture is as fine as the video card can carry: the page looks at how
// long its frames take and draws fewer or more lines. A laptop with two cards
// often gives the browser the weak one; the page says which one it got.
import * as THREE from 'three';

const STEPS = [
  // lines of the picture, samples at the edges, texels of the shadow maps: near, far
  {lines: 1080, samples: 4, near: 2048, far: 4096}, {lines: 900, samples: 4, near: 2048, far: 2048}, {lines: 760, samples: 2, near: 1024, far: 2048},
  {lines: 640, samples: 2, near: 1024, far: 1024}, {lines: 540, samples: 0, near: 1024, far: 1024}, {lines: 420, samples: 0, near: 512, far: 1024},
];
const SLOW = 36, FAST = 15;       // ms: slower than the first it goes a step down, faster than the second up

export function cardOf(renderer) {
  const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), s = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const name = (s.match(/ANGLE \([^,]*, ([^(]*?)(?: \(0x|,| Direct3D)/)?.[1] ?? s).trim();
  return {name, weak: /intel|iris|uhd|swiftshader|basic render|adreno|mali/i.test(s) && !/arc\(tm\) [ab]\d/i.test(s)};
}

/** @param fixed lines asked for by the address: nothing is changed then. */
export function createQuality({renderer, card, fixed = null, start = null, apply}) {
  let at = start ?? (card.weak ? 2 : 0), top = 0, wait = 45, list = [], falls = 0;
  const now = () => (fixed ? {...STEPS[0], lines: fixed} : STEPS[at]);
  const go = (to) => { at = to; list = []; wait = 40; apply(now()); };
  return {
    now, get step() { return at; },
    /** Each frame: `ms` since the last one. */
    frame(ms) {
      if (fixed || ms <= 0 || ms > 1500) return;       // the page was asleep
      if (wait-- > 0) return;
      list.push(ms); if (list.length < 40) return;
      const mid = list.sort((a, b) => a - b)[20]; list = [];
      if (mid > SLOW && at < STEPS.length - 1) { falls++; if (falls > 1) top = Math.min(at + 1, STEPS.length - 1); go(at + (mid > SLOW * 2 && at < STEPS.length - 2 ? 2 : 1)); }
      else if (mid < FAST && at > top) go(at - 1);
    },
  };
}

/** Lines, samples and shadow maps of one step. */
export function setQuality(q, {renderer, camera, air, shadows}) {
  if (air.target.samples !== q.samples) { air.target.dispose(); air.target.samples = q.samples; }
  shadows.resize(q.near, q.far);
  renderer.setPixelRatio(q.lines / innerHeight); renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); air.resize();
}

/** An even picture in the shape of a reflection: every program is compiled once, with a place for the real one. */
export function plainEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.background = new THREE.Color(0.16, 0.15, 0.14);
  const t = pm.fromScene(s, 0, 0.1, 10).texture; pm.dispose();
  return t;
}
