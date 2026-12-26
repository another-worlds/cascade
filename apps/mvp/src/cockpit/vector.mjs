// A vector display: lines and letters of light on a plane, one draw call,
// new every frame. Every stroke carries a soft dark edge, so it is read over
// a bright planet as well as over the night. Units are pixels of a plane
// that looks 1920 × 1080 from the seat; +y is up.
import * as THREE from 'three';

const CELL = [64, 84], COLS = 16, BASE = 56;
const CHARS = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя.,:;%/+-−±×°·→←↑↓▲▼◀▶—–()«»!?…№<>=|xyzkmhsg²\u2009';

let sheet = null;
/**
 * The letters once for every display: red — the stroke, green — its dark edge.
 * The edge is blurred for the whole sheet at once: a blur per letter is a blur
 * of the whole canvas each time, and 340 of them on the processor held the
 * start for 6 s, in silence, at the end of the task (measured 23.12).
 */
function letters() {
  if (sheet) return sheet;
  const list = [...new Set(CHARS)], rows = Math.ceil(list.length / COLS), map = new Map();
  const canvas = () => {
    const cv = document.createElement('canvas');
    cv.width = COLS * CELL[0]; cv.height = rows * CELL[1];
    const c = cv.getContext('2d', {willReadFrequently: true});
    c.font = `700 ${BASE}px Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif`;
    c.textBaseline = 'alphabetic';
    return [cv, c];
  };
  const write = (c, cv) => list.forEach((ch, i) => {
    const x = (i % COLS) * CELL[0], y = Math.floor(i / COLS) * CELL[1], w = c.measureText(ch).width;
    // Wide letters are squeezed into the cell.
    const k = Math.min(1, (CELL[0] - 10) / Math.max(1, w));
    c.save();
    c.translate(x + 5, y + 61); c.scale(k, 1); c.fillText(ch, 0, 0);
    c.restore();
    map.set(ch, {u: x / cv.width, v: y / cv.height, adv: w, k});
  });
  const [edge, e] = canvas(), [cv, c] = canvas();
  e.fillStyle = '#00ff00'; write(e, edge);
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'lighter';
  c.filter = 'blur(4px)'; c.drawImage(edge, 0, 0); c.drawImage(edge, 0, 0);
  c.filter = 'none'; c.fillStyle = '#ff0000'; write(c, cv);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  sheet = {t, map, du: CELL[0] / cv.width, dv: CELL[1] / cv.height};
  return sheet;
}

const VERT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec4 rgba; attribute float kind;
  varying vec2 vUv2; varying vec4 vCol; varying float vKind;
  void main() {
    vUv2 = uv; vCol = rgba; vKind = kind;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const FRAG = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D uMap; uniform float uK;
  varying vec2 vUv2; varying vec4 vCol; varying float vKind;
  void main() {
    #include <logdepthbuf_fragment>
    float core, edge;
    if (vKind < -1.5) { core = 1.0; edge = 1.0; }
    else if (vKind < -0.5) { vec2 t = texture2D(uMap, vUv2, -0.7).rg; core = smoothstep(0.18, 0.78, t.r); edge = t.g * 0.62; }
    else { float d = abs(vUv2.x); core = clamp(vKind + 0.5 - d, 0.0, 1.0); edge = 0.45 * (1.0 - smoothstep(vKind, vKind + 4.0, d)); }
    float a = max(core, edge) * vCol.a;
    if (a < 0.004) discard;
    // Its colours are the screen's: the shared chunk turns them into the light the last pass brings back (game/haze.mjs).
    gl_FragColor = vec4(pow(vCol.rgb * uK, vec3(2.2)), a);
    #include <tonemapping_fragment>
    gl_FragColor.rgb *= core * vCol.a;
  }`;

/** `px` — metres in one pixel of the plane. */
export function createVector(parent, {name = 'vector', max = 1500, px = 0.001, order = 7} = {}) {
  const L = letters(), F = 10;
  const data = new Float32Array(max * 4 * F);
  const buf = new THREE.InterleavedBuffer(data, F);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0));
  geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(buf, 2, 3));
  geo.setAttribute('rgba', new THREE.InterleavedBufferAttribute(buf, 4, 5));
  geo.setAttribute('kind', new THREE.InterleavedBufferAttribute(buf, 1, 9));
  const idx = new Uint16Array(max * 6);
  for (let i = 0; i < max; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const uK = {value: 1};
  const mat = new THREE.ShaderMaterial({
    uniforms: {uMap: {value: L.t}, uK}, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order;
  mesh.userData.noCast = true;
  parent.add(mesh);
  let n = 0, box = null;

  function vert(x, y, u, v, c, a, k) {
    const i = n * F;
    data[i] = x * px; data[i + 1] = y * px; data[i + 2] = 0; data[i + 3] = u; data[i + 4] = v;
    data[i + 5] = c[0]; data[i + 6] = c[1]; data[i + 7] = c[2]; data[i + 8] = a; data[i + 9] = k;
    n++;
  }
  const room = () => n + 4 <= max * 4;

  const api = {
    mesh, uK,
    begin() { n = 0; box = null; },
    end() {
      geo.setDrawRange(0, (n / 4) * 6);
      buf.clearUpdateRanges(); buf.addUpdateRange(0, n * F); buf.needsUpdate = true;
      mesh.visible = n > 0;
      api.quads = n / 4;
    },
    quads: 0,
    /** Strokes outside the box are cut; null — no box. */
    clip(b) { box = b; },
    line(x0, y0, x1, y1, w, c, a = 1) {
      if (box) {
        // Liang–Barsky.
        let t0 = 0, t1 = 1;
        const dx = x1 - x0, dy = y1 - y0;
        for (const [p, q] of [[-dx, x0 - box[0]], [dx, box[2] - x0], [-dy, y0 - box[1]], [dy, box[3] - y0]]) {
          if (p === 0) { if (q < 0) return; continue; }
          const r = q / p;
          if (p < 0) { if (r > t1) return; if (r > t0) t0 = r; } else { if (r < t0) return; if (r < t1) t1 = r; }
        }
        const ax = x0, ay = y0;
        x0 = ax + t0 * dx; y0 = ay + t0 * dy; x1 = ax + t1 * dx; y1 = ay + t1 * dy;
      }
      if (!room()) return;
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, h = w / 2, e = h + 4;
      const ux = dx / l, uy = dy / l, nx = -uy * e, ny = ux * e;
      vert(x0 + nx, y0 + ny, e, 0, c, a, h); vert(x0 - nx, y0 - ny, -e, 0, c, a, h);
      vert(x1 - nx, y1 - ny, -e, 1, c, a, h); vert(x1 + nx, y1 + ny, e, 1, c, a, h);
    },
    /** Points [x, y, x, y, …]. */
    path(p, closed, w, c, a = 1) {
      for (let i = 0; i + 3 < p.length; i += 2) api.line(p[i], p[i + 1], p[i + 2], p[i + 3], w, c, a);
      if (closed) api.line(p[p.length - 2], p[p.length - 1], p[0], p[1], w, c, a);
    },
    rect(x, y, w, h, lw, c, a = 1) { api.path([x, y, x + w, y, x + w, y + h, x, y + h], true, lw, c, a); },
    fill(x, y, w, h, c, a = 1) {
      if (!room() || w <= 0 || h <= 0) return;
      vert(x, y, 0, 0, c, a, -2); vert(x + w, y, 0, 0, c, a, -2); vert(x + w, y + h, 0, 0, c, a, -2); vert(x, y + h, 0, 0, c, a, -2);
    },
    /** A dark plate under letters. `a` is how much darker the eye sees it; of the light it takes more. */
    shade(x, y, w, h, a = 0.45) {
      if (!room()) return;
      a = 1 - (1 - a) ** 2.2;
      for (const [q, r] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) vert(q, r, 0, 0, [0, 0, 0], a, -2);
    },
    tri(x0, y0, x1, y1, x2, y2, c, a = 1) {
      if (!room()) return;
      vert(x0, y0, 0, 0, c, a, -2); vert(x1, y1, 0, 0, c, a, -2); vert(x2, y2, 0, 0, c, a, -2); vert(x2, y2, 0, 0, c, a, -2);
    },
    circle(x, y, r, w, c, a = 1, a0 = 0, a1 = Math.PI * 2, seg = 0) {
      const m = seg || Math.max(8, Math.min(40, Math.round((a1 - a0) * r / 5)));
      let px0 = x + r * Math.cos(a0), py0 = y + r * Math.sin(a0);
      for (let i = 1; i <= m; i++) {
        const t = a0 + (a1 - a0) * i / m, qx = x + r * Math.cos(t), qy = y + r * Math.sin(t);
        api.line(px0, py0, qx, qy, w, c, a);
        px0 = qx; py0 = qy;
      }
    },
    width(s, size) { let w = 0; for (const ch of s) w += (L.map.get(ch) ?? L.map.get(' ')).adv; return w * size / BASE; },
    /** Letters with their baseline at y; align −1 left, 0 middle, 1 right. */
    text(s, x, y, size, c, align = -1, a = 1) {
      s = String(s);
      const k = size / BASE;
      let q = x - (align === 0 ? api.width(s, size) / 2 : align === 1 ? api.width(s, size) : 0);
      if (box && (y + size * 0.7 > box[3] || y < box[1])) return;
      for (const ch of s) {
        const m = L.map.get(ch) ?? L.map.get('?');
        if (ch !== ' ' && room()) {
          const w = CELL[0] * k / m.k, x0 = q - 5 * k / m.k, y1 = y + 61 * k, y0 = y1 - CELL[1] * k;
          vert(x0, y1, m.u, m.v, c, a, -1); vert(x0, y0, m.u, m.v + L.dv, c, a, -1);
          vert(x0 + w, y0, m.u + L.du, m.v + L.dv, c, a, -1); vert(x0 + w, y1, m.u + L.du, m.v, c, a, -1);
        }
        q += m.adv * k;
      }
    },
  };
  return api;
}
