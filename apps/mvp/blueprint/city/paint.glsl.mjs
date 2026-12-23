// The paint of a street, read from what the plan gave it (ГОСТ Р 51256: solid
// edge, dashes 1:3 between lanes, solid near the line, stop line, crossing of
// stripes 0.4–0.6 m), the lamps' pools of light and the light in the stop line.
import {CYCLE} from './flow.mjs';

export const LAMP_STEP = 45;
export const LANE_GLSL = /* glsl */`
varying vec4 vRoad; flat varying vec4 vStreet, vPhase; flat varying vec2 vGrade; varying vec3 vCityP;
uniform float uCityT, uFlow, uNight;
float ctHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 24634.6345); }
float ctNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ctHash(i), ctHash(i + vec2(1, 0)), f.x), mix(ctHash(i + vec2(0, 1)), ctHash(i + vec2(1, 1)), f.x), f.y); }
/** A painted line r wide on each side of 0, at least a pixel, fainter when thinner than one. */
float ctBar(float x, float r) { float w = max(fwidth(x), 1e-4); return clamp((r + 0.5 * w - abs(x)) / w, 0.0, 1.0) * min(1.0, 2.0 * r / w + 0.12); }
float ctIn(float x, float a, float b) { float w = max(fwidth(x), 1e-4); return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }
vec3 ctGrade(float u) { return u < 0.55 ? mix(vec3(0.05, 0.42, 0.22), vec3(0.45, 0.55, 0.10), u / 0.55) : u < 0.85 ? mix(vec3(0.45, 0.55, 0.10), vec3(0.95, 0.50, 0.04), (u - 0.55) / 0.3) : mix(vec3(0.95, 0.50, 0.04), vec3(0.95, 0.06, 0.03), clamp((u - 0.85) / 0.15, 0.0, 1.0)); }
/** 0 red, 1 green, 2 yellow. */
float ctLight(float t0, float g) { float t = mod(uCityT - t0, ${CYCLE.toFixed(1)}); return t < g - 3.0 ? 1.0 : t < g ? 2.0 : 0.0; }
vec3 ctLamp(float k) { return k > 1.5 ? vec3(1.0, 0.55, 0.05) : k > 0.5 ? vec3(0.05, 0.95, 0.42) : vec3(1.0, 0.05, 0.02); }

vec3 streetPaint(inout vec3 glow, inout float rough) {
  float what = floor(vRoad.w + 0.5); vec3 white = vec3(0.62, 0.61, 0.57), concrete = vec3(0.20, 0.195, 0.185) * (0.86 + 0.28 * ctNoise(vCityP.xz * 0.35 + vCityP.y));
  if (what > 1.5 && what < 2.5) { concrete *= 0.8; return concrete; }
  vec3 asphalt = vec3(0.052, 0.053, 0.056) * (0.82 + 0.36 * ctNoise(vCityP.xz * 0.9)) * (0.88 + 0.24 * ctNoise(vCityP.xz * 0.07));
  if (what > 2.5) {
    // A junction: crossings on the sides that have a street, the corners are walkway.
    vec2 q = vRoad.xy; float r = vRoad.z, ax = abs(q.x), az = abs(q.y); bool alongX = ax > az; float half_ = alongX ? (q.x > 0.0 ? vStreet.x : vStreet.y) : (q.y > 0.0 ? vStreet.z : vStreet.w), u = alongX ? ax : az, v = alongX ? q.y : q.x;
    float hx = max(vStreet.x, vStreet.y), hz = max(vStreet.z, vStreet.w);
    float corner = step(hz, ax) * step(hx, az); if (half_ < 0.5) corner = max(corner, step(alongX ? hz : hx, u));
    float edge = ctBar(ax - hz, 0.12) * step(hx, az + 0.1) + ctBar(az - hx, 0.12) * step(hz, ax + 0.1);
    vec3 c = mix(asphalt * 1.05, concrete * 1.1, corner); c *= 1.0 - 0.35 * corner * max(ctBar((fract(q.x / 3.0) - 0.5) * 3.0, 0.02), ctBar((fract(q.y / 3.0) - 0.5) * 3.0, 0.02)); if (corner < 0.5 && half_ > 0.5) { float zebra = ctIn(u, r - 4.9, r - 1.0) * step(abs(v), half_ - 0.3) * ctIn(abs(fract(v) - 0.5), -1.0, 0.25); c = mix(c, white, zebra * 0.9); }
    c = mix(c, white, clamp(edge, 0.0, 1.0) * 0.5);
    float pool = exp(-pow(length(vec2(ax, az) - r + 2.0) / 9.0, 2.0)); glow += c * vec3(1.0, 0.70, 0.42) * uNight * (0.14 + 0.75 * pool); return c;
  }
  float s = vRoad.x, t = vRoad.y, L = vRoad.z, half_ = vStreet.x, mid = vStreet.y, n = vStreet.z, a = abs(t); bool right_ = t > 0.0;
  float to = right_ ? L - s : s, g = right_ ? vPhase.y : vPhase.w, t0 = right_ ? vPhase.x : vPhase.z, use = right_ ? vGrade.x : vGrade.y;
  float lamp = (fract(s / ${LAMP_STEP.toFixed(1)}) - 0.5) * ${LAMP_STEP.toFixed(1)}, side = half_ + 1.0 - a, pool = exp(-lamp * lamp / 150.0) * exp(-side * side / 90.0);
  vec3 light = vec3(1.0, 0.70, 0.42) * uNight * (0.10 + 2.0 * pool);
  if (what > 0.5) { vec3 c = concrete * 1.1; c = mix(c, vec3(0.62, 0.42, 0.05), ctBar(a - half_ - 0.35, 0.10) * 0.8); c *= 1.0 - 0.35 * ctBar((fract(s / 3.0) - 0.5) * 3.0, 0.02); glow += c * light; return c; }
  vec3 c = asphalt; float lane = (a - mid * 0.5) / 3.5, k = floor(lane + 0.5), solid = g > 0.0 ? 1.0 - smoothstep(34.0, 34.5, to) : 0.0;
  c *= 1.0 + 0.10 * smoothstep(0.3, 0.0, abs(abs(fract(lane) - 0.5) - 0.25));                       // the tracks of the wheels
  float dash = max(solid, ctIn(mod(s, 12.0), 0.0, 3.0)), lines = 0.0;
  if (k > 0.5 && k < n - 0.5) lines = ctBar((lane - k) * 3.5, 0.06) * dash;
  lines = max(lines, ctBar(lane * 3.5 - n * 3.5, 0.08)); lines = max(lines, ctBar(lane * 3.5, 0.08));
  float island = mid > 1.5 ? 1.0 - step(mid * 0.5, a) : 0.0; if (island > 0.5) { float slope = abs(fract((s + a) / 3.0) - 0.5) * 3.0; c = mix(asphalt, white * 0.8, ctIn(slope, -1.0, 0.45)); lines = 0.0; }
  float stop = g > 0.0 && island < 0.5 ? ctIn(to, 1.0, 1.4) : 0.0; lines = max(lines, stop * step(a, half_ - 0.5));
  c = mix(c, white, lines * 0.92); glow += c * light;
  // Paint says what is always so; light says what is so now: the line itself is red or green.
  if (g > 0.0 && island < 0.5 && a < half_ - 0.6) { float w = max(0.12, fwidth(to) * 0.8); glow += ctLamp(ctLight(t0, g)) * (5.0 * ctIn(to, 0.55 - w, 0.55 + w) + 0.05 * exp(-abs(to - 0.5) / 3.0)); }
  if (uFlow > 0.0 && island < 0.5) { float move_ = fract((right_ ? s : L - s) / 26.0 - uCityT * mix(0.55, 0.06, clamp(use, 0.0, 1.0)) + abs(fract(lane) - 0.5) * 0.35), mark = smoothstep(0.55, 0.95, move_) * step(move_, 0.985); vec3 q = ctGrade(use); c = mix(c, c * 0.4, uFlow * 0.8); glow = mix(glow, q * (0.9 + 2.2 * mark), uFlow * 0.9); }
  rough = 0.62; return c;
}
`;
