// The fine drawing on the city's big surfaces (city stage 1, ADR 0090).
//
// ПВ-050 measured it: beside Lorville our walls have 42 % empty tiles against
// 15 %, and half of its finest detail. Not dirt (Alex, 22.12: clean surfaces
// or none) but what a built thing has: seams between plates, a lighter edge,
// inset frames, bolts, slots, a label. Everything is drawn in the shader from
// two numbers of a vertex, where it is on its face and how big the face is,
// so the file gets no bigger and there is no texture to load.
//
//   faceOf(a, h, k, cu, cv)   the numbers of a box's vertex (kit.mjs)
//   drawSurface(sh, id)       puts the drawing into the kit's shader
//
// A line keeps its true width: thinner than a pixel it gets fainter, not
// thicker, and farther it is gone by itself. Nothing crawls.

/** What a vertex says of its place: 0 nothing to draw (a tube, a cloth), 1 a face, 2 a long cut edge. */
export const FACE = 1, EDGE = 2;

/** [along, up, half along, half up] in millimetres for the corner (cu, cv) of the box's face across axis a; null: too big to count. */
export function faceOf(a, h, k, cu, cv) {
  // Up is the part's own y wherever the face has it: labels and slots lie level.
  const [u, v, U, V] = a === 0 ? [cv, cu, h[2], h[1]] : a === 1 ? [cv, cu, h[0], h[2]] : [cu, cv, h[0], h[1]];
  if (Math.max(U, V) > 32) return null;
  return [u * (U - k) * 1000, v * (V - k) * 1000, U * 1000, V * 1000];
}

const DECL = /* glsl */`
varying vec2 vKu; flat varying vec4 vKh;
/** How much of a pixel px wide is covered by a line w wide whose middle is d away. */
float cLine(float d, float w, float px) { return clamp((0.5 * w - d) / px + 0.5, 0.0, 1.0) - clamp((-0.5 * w - d) / px + 0.5, 0.0, 1.0); }
float cBolt(vec2 d, float r, float px) { return clamp((r - length(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 4.0 * r * r / (px * px)); }
float cHash(float n) { return fract(sin(n * 91.3458 + 17.13) * 43758.5453); }
`;

/** The drawing: reads kc (paint), kRough; writes both and cGloss (how much a floor plate mirrors). */
const draw = (id) => /* glsl */`
  float cGloss = 1.0;
  if (vKh.z > 0.5 && uKitPar[mk].z <= 0.0 && !(${id('grate', 'hazard', 'rubber', 'cloth', 'black', 'soot', 'ink', 'leaf')})) {
    vec2 px = max(fwidth(vKu), vec2(1e-5));
    // A cut edge: the paint is lighter there, as on every edge that hands and boxes touch.
    float slope = length(px) / max(length(fwidth(vKp)), 1e-6);
    bool cut = vKh.z > 1.5 || slope > 2.2 || slope < 0.3;
    if (cut) { kc = kc * 1.55 + 0.012; }
    else {
      vec2 H = vKh.xy, q = H - abs(vKu);
      float e = min(q.x, q.y), pe = q.x < q.y ? px.x : px.y, m = min(H.x, H.y), L = max(H.x, H.y), seed = vKh.w;
      float dark = 0.0, lip = 0.0, tone = 1.0, sheen = 0.0;
      bool flr = ${id('plate')} && abs(kn.y) > 0.9;
      if (flr) {
        // A floor plate: a second seam inside its edge, then one of four faces.
        float r = cHash(seed), r2 = cHash(seed + 0.37);
        tone = 0.86 + 0.30 * r2; cGloss = 0.35 + 0.65 * cHash(seed + 0.71); sheen = 0.14 * (r2 - 0.5);
        if (m > 0.22) {
          dark = cLine(e - 0.055, 0.010, pe) * 0.75; lip = cLine(e - 0.064, 0.007, pe) * 0.5;
          vec2 c = abs(vKu) - (H - 0.105);
          float bolt = cBolt(c, 0.014, max(px.x, px.y));
          lip = max(lip, bolt * 0.9);
          if (r < 0.34 && m > 0.45) {
            // An inlaid line, stronger at the corners.
            float i = e - 0.19, far = max(q.x, q.y);
            lip = max(lip, cLine(i, far < 0.5 ? 0.020 : 0.008, pe) * step(-0.012, i) * (far < 0.5 ? 1.0 : 0.6));
          } else if (r < 0.60) {
            // Tread: rows of short bars that lie crosswise; far off a slightly lighter sheet.
            vec2 g = vKu / 0.062, w = px / 0.062, n = floor(g), f = fract(g) - 0.5;
            float a = mod(n.x + n.y, 2.0) < 0.5 ? 0.7854 : -0.7854, ca = cos(a), sa = sin(a);
            vec2 b = abs(vec2(f.x * ca + f.y * sa, -f.x * sa + f.y * ca));
            float bar = (1.0 - smoothstep(0.30, 0.38 + w.x, b.x)) * (1.0 - smoothstep(0.06, 0.12 + w.x, b.y));
            lip = max(lip, step(0.13, e) * mix(bar * 0.75, 0.12, smoothstep(0.25, 0.8, max(w.x, w.y))));
            dark = max(dark, cLine(e - 0.13, 0.008, pe) * 0.7);
          } else if (r < 0.80) {
            float s = H.x > H.y ? vKu.x : vKu.y, ps = H.x > H.y ? px.x : px.y;
            dark = max(dark, cLine(s, 0.012, ps) * 0.8); lip = max(lip, cLine(s - 0.012, 0.008, ps) * 0.5);
          }
        }
      } else if (m < 0.16 || (L > 5.0 * m && m < 0.4)) {
        // A beam, a post, a rail: its edge, a joint every couple of metres with its bolts.
        lip = cLine(e - 0.006, 0.010, pe) * 0.55;
        if (m > 0.07 && L > 0.9) {
          bool ax = H.x > H.y;
          float s = ax ? vKu.x : vKu.y, t = ax ? vKu.y : vKu.x, ps = ax ? px.x : px.y, step_ = 1.7 + 0.9 * cHash(seed);
          float d = mod(s + step_ * cHash(seed + 0.5), step_) - 0.5 * step_;
          dark = cLine(d, 0.014, ps); lip = max(lip, cLine(d - 0.014, 0.008, ps) * 0.6);
          lip = max(lip, cBolt(vec2(abs(d) - 0.075, abs(t) - m * 0.5), 0.013, max(px.x, px.y)) * 0.8);
        }
      } else {
        // A plate: an edge line, then it is cut in two again and again; every piece has a face of its own.
        lip = cLine(e - 0.007, 0.011, pe) * 0.7;
        vec2 lo = -H, hi = H;
        float n = seed, big = L > 1.3 ? 0.017 : 0.010;
        for (int i = 0; i < 4; i++) {
          vec2 s = hi - lo;
          float r = cHash(n);
          bool ax = s.x > s.y * (0.75 + 0.6 * cHash(n + 0.23));
          float l = ax ? s.x : s.y;
          if (l < 1.25) break;
          float at = (ax ? lo.x : lo.y) + l * (r < 0.38 ? 0.5 : r < 0.6 ? 0.28 : r < 0.82 ? 0.72 : 0.62);
          float d = (ax ? vKu.x : vKu.y) - at, pd = ax ? px.x : px.y;
          dark = max(dark, cLine(d, big, pd)); lip = max(lip, cLine(d + big * 0.95, big * 0.55, pd) * 0.75);
          if (d > 0.0) { if (ax) lo.x = at; else lo.y = at; n = fract(n * 1.618 + 0.137); }
          else { if (ax) hi.x = at; else hi.y = at; n = fract(n * 2.618 + 0.571); }
        }
        vec2 h = 0.5 * (hi - lo), p = vKu - 0.5 * (lo + hi), g = h - abs(p);
        float w = min(g.x, g.y), pw = g.x < g.y ? px.x : px.y, pm = max(px.x, px.y), r = cHash(n + 0.11), r2 = cHash(n + 0.47);
        tone = 0.92 + 0.16 * r2; sheen = 0.10 * (r2 - 0.5);
        if (min(h.x, h.y) > 0.2) {
          float in_ = 0.07 + 0.05 * r2;
          if (r < 0.42) {
            // An inset sheet with bolts at its corners.
            dark = max(dark, cLine(w - in_, 0.010, pw) * 0.85); lip = max(lip, cLine(w - in_ - 0.010, 0.007, pw) * 0.6);
            tone *= w > in_ ? 0.93 : 1.0;
            lip = max(lip, cBolt(abs(p) - (h - in_ - 0.05), 0.011, pm) * 0.9);
          } else if (r < 0.58) {
            // Slots for the air.
            vec2 c = p - vec2((r2 - 0.5) * h.x, h.y - 0.19);
            float W = min(0.26, h.x * 0.6), k = c.y / 0.045, d = (fract(k) - 0.5) * 0.045;
            float in2 = clamp((W - abs(c.x)) / px.x + 0.5, 0.0, 1.0) * step(abs(c.y), 0.1125);
            dark = max(dark, cLine(d, 0.018, px.y) * in2 * 0.95); lip = max(lip, cLine(d + 0.013, 0.006, px.y) * in2 * 0.6);
          } else if (r < 0.74) {
            // A label: a pale plate with two lines of small type and a yellow mark.
            vec2 c = p - vec2((r2 < 0.5 ? -1.0 : 1.0) * (h.x - 0.20), -h.y + 0.13);
            if (abs(c.x) < 0.11 && abs(c.y) < 0.045) {
              float t = step(fract(c.x / 0.013 + floor(c.y / 0.03) * 0.37), 0.62) * cLine(abs(c.y) - 0.016, 0.014, px.y) * step(-0.055, c.x);
              kc = mix(vec3(0.42, 0.40, 0.35), vec3(0.03), t * (1.0 - smoothstep(0.004, 0.012, px.x)));
              if (c.x < -0.065) kc = vec3(0.44, 0.245, 0.036);
              dark = lip = 0.0; tone = 1.0;
            }
            lip = max(lip, cBolt(abs(p) - (h - 0.055), 0.010, pm) * 0.8);
          } else if (r < 0.88) {
            lip = max(lip, cBolt(abs(p) - (h - 0.055), 0.012, pm) * 0.9);
            // A line of rivets under the upper seam.
            float k = fract(p.x / 0.16) - 0.5;
            lip = max(lip, cBolt(vec2(k * 0.16, g.y - 0.05), 0.006, pm) * step(0.0, p.y) * 0.8);
          }
        }
      }
      kc *= tone;
      kc = mix(kc, kc * 1.75 + 0.014, clamp(lip, 0.0, 1.0));
      kc *= 1.0 - 0.80 * clamp(dark, 0.0, 1.0);
      kRough = clamp(kRough + sheen - 0.10 * lip, 0.3, 1.0);
    }
  }
  diffuseColor.rgb = kc;`;

/** One text replaced by another, once: a silent miss would leave the walls blank. */
const swap = (text, from, to) => { if (text.split(from).length !== 2) throw new Error(`surface: the kit's shader changed: ${from.slice(0, 60)}`); return text.replace(from, () => to); };

/** @param id (...names) → the test for these materials in the shader's text (kit.mjs) */
export function drawSurface(sh, id) {
  sh.vertexShader = swap(sh.vertexShader, 'attribute vec2 aLuv; attribute vec4 aMat;', 'attribute vec2 aLuv; attribute vec4 aMat; attribute vec4 aFace;\nvarying vec2 vKu; flat varying vec4 vKh;');
  sh.vertexShader = swap(sh.vertexShader, 'vKm = aMat.x;', 'vKm = aMat.x; vKu = aFace.xy * 0.001; vKh = vec4(aFace.zw * 0.001, aMat.z, aMat.w / 255.0);');
  sh.fragmentShader = swap(sh.fragmentShader, 'uniform sampler2D uKitLight; uniform sampler2D uKitNoise;', `uniform sampler2D uKitLight; uniform sampler2D uKitNoise;\n${DECL}`);
  sh.fragmentShader = swap(sh.fragmentShader, '  diffuseColor.rgb = kc;', draw(id));
  // The mirror differs from plate to plate (game/air.mjs reads it from the alpha).
  sh.fragmentShader = swap(sh.fragmentShader, 'gl_FragColor.a = 1.0 - uKitGloss *', 'gl_FragColor.a = 1.0 - uKitGloss * cGloss *');
}
