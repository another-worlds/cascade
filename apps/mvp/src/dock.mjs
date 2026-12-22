// Berth Д1 of the main station: the showcase's one finished berth (stage 3,
// 22.12; Alex: «станцию надо доделать нормально», a «вау-фактор»; decided by
// the agent as in Star Citizen, Лёша не смотрел).
//
// Two parts:
//  - the dispatcher (ATC): within 3 km of the pad the right MFD shows
//    «Диспетчер Д1 · Посадка разрешена · площадка Д1» and the visor says it
//    once; the pad's lights and the approach corridor turn from amber to
//    green and chase toward the pad (as SC's ATC assigns a pad and lights
//    the way in). atcStep(game) runs from the devices' update.
//  - the look (buildDock): the approach corridor (bracket gates on the glide
//    path with lights that read from 5 km), the pad's chase lights, four
//    floodlight pylons with light cones and the number, the deck's paint,
//    the control tower with a lit cab and its controllers, the freight
//    lift's portal, a deck tug, the deck crew, the glass walkway, the gallery
//    window over the planet, the concourse door with its canopy and sign.
//    Every mass is a solid of the place data (tools/gen-places.mjs,
//    berthD1); here only its look. Clean surfaces: graphite, warm metal,
//    light panels, one accent; only lamps and screens glow.
//
// Draws: the berth adds about 40 draw calls (one per material; static boxes
// are instanced or merged).
import * as THREE from 'three';
import {C, std, glow, cached, canvasTexture, floorDecal, FONT} from './places.mjs';
import {MODE} from './game/frames.mjs';

// ---------------------------------------------------------------- the dispatcher

/** The dispatcher's state, shared by the devices (atcStep) and the look (buildDock). */
export const ATC = {cleared: false, landed: false, departing: false, green: 0, chase: 0, dist: Infinity, t: 0, landedT: -1, departT: -1, said: false};
const R_ON = 3000, R_OFF = 3600;

/** Forget the clearance (a debugger's jump): the next approach is called in again. */
export function resetAtc() {
  ATC.cleared = false; ATC.landed = false; ATC.departing = false; ATC.said = false; ATC.landedT = -1; ATC.departT = -1; ATC.dist = Infinity;
}

/**
 * One step of the dispatcher from the ship's pose. Returns what the devices
 * show: {hail} for the right MFD (while it speaks) and {toast} once, when the
 * pad is given.
 */
export function atcStep(game) {
  const g = game.g, S = game.ship;
  const f = g.frames?.station;
  const pad = f?.data?.pads?.find((p) => p.dock);
  if (!f || !pad) return {};
  const dt = Math.max(0, Math.min(0.25, g.t - ATC.t));
  ATC.t = g.t;
  const l = f.toLocal(S.pos);
  const c = pad.center;
  const d = Math.hypot(l[0] - c[0], l[1] - c[1], l[2] - c[2]);
  ATC.dist = d;
  const landedHere = S.mode === MODE.landed && S.landedPlace >= 0 && g.order?.[S.landedPlace] === 'station'
    && Math.abs(l[0] - c[0]) < pad.size[0] / 2 && Math.abs(l[2] - c[2]) < pad.size[1] / 2;
  const flying = S.mode === MODE.flight || S.mode === MODE.exit;
  const out = {};
  if (landedHere) {
    if (!ATC.landed) ATC.landedT = g.t;
    ATC.landed = true; ATC.cleared = true; ATC.departing = false;
  } else {
    // Off the pad again: the dispatcher lets the ship go and frees Д1.
    if (ATC.landed) { ATC.departing = true; ATC.departT = g.t; }
    ATC.landed = false;
    if (ATC.departing && (d > R_OFF || S.mode === MODE.travel)) { ATC.departing = false; ATC.cleared = false; ATC.said = false; }
    else if (ATC.departing) { /* leaving: no new clearance */ } else if (flying && d < R_ON && !ATC.cleared) {
      ATC.cleared = true;
      if (!ATC.said && g.seated) out.toast = ['Диспетчер Д1: посадка разрешена, площадка Д1', 'заход по зелёным огням'];
      ATC.said = true;
    } else if (ATC.cleared && (d > R_OFF || S.mode === MODE.travel)) { ATC.cleared = false; ATC.said = false; }
  }
  // The lights: amber and slow while the pad is free, green and chasing
  // toward the pad when it is given, steady green with the ship on it,
  // amber again once the ship has left (the pad is free).
  const k = 1 - Math.exp(-dt * 3);
  ATC.green += ((ATC.cleared && !ATC.departing ? 1 : 0) - ATC.green) * k;
  ATC.chase += ((ATC.cleared && !ATC.landed && !ATC.departing ? 1 : 0) - ATC.chase) * k;
  if (ATC.departing) {
    if (g.t - ATC.departT < 10) out.hail = {from: 'Диспетчер Д1', text: 'Вылет разрешён', state: 'Д1 СВОБОДНА', distance: d, line: 'счастливого пути', color: 'green'};
  } else if (ATC.cleared && !ATC.landed && flying) {
    out.hail = {from: 'Диспетчер Д1', text: 'Посадка разрешена', state: 'ПЛОЩАДКА Д1', distance: d, line: 'заход по зелёным огням', color: 'green'};
  } else if (ATC.landed && g.t - ATC.landedT < 12) {
    out.hail = {from: 'Диспетчер Д1', text: 'Посадка завершена', state: 'НА ПЛОЩАДКЕ', distance: null, line: 'вестибюль — по переходу', color: 'green'};
  }
  return out;
}

// ---------------------------------------------------------------- shaders

const LOGV = `
  #include <common>
  #include <logdepthbuf_pars_vertex>`;
const LOGF = `
  #include <common>
  #include <logdepthbuf_pars_fragment>`;

/** Emissive bars (gates, pad lights) that chase toward the pad: amber → green. */
function chaseMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: LOGV + `
      attribute float aSeq; attribute float aBright;
      uniform float uTime, uChase, uGreen;
      varying float vI;
      void main() {
        // A wave from far (seq 1) to the pad (seq 0) every 2.4 s when cleared;
        // a slow common breath while the pad is free.
        float wf = 1.2 - fract(uTime / 2.4) * 1.45;
        float pulse = exp(-pow((aSeq - wf) * 6.0, 2.0));
        float idle = 0.55 + 0.25 * sin(uTime * 1.6);
        vI = aBright * mix(idle, 0.32 + 1.5 * pulse, uChase);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOGF + `
      uniform float uGreen;
      varying float vI;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 amber = vec3(1.0, 0.48, 0.1), green = vec3(0.08, 1.0, 0.32);
        gl_FragColor = vec4(mix(amber, green, uGreen) * vI * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: true,
  });
}

/** Lights as screen-space sprites (read from kilometres), chasing like the bars. */
function chaseSprites(list, U) {
  const n = list.length;
  const pos = new Float32Array(n * 3), seq = new Float32Array(n);
  list.forEach(([x, y, z, s], i) => { pos.set([x, y, z], i * 3); seq[i] = s; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeq', new THREE.BufferAttribute(seq, 1));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 20;
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: LOGV + `
      attribute float aSeq;
      uniform float uTime, uChase;
      varying float vI;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = length(mv.xyz);
        float wf = 1.2 - fract(uTime / 2.4) * 1.45;
        float pulse = exp(-pow((aSeq - wf) * 6.0, 2.0));
        float idle = 0.6 + 0.25 * sin(uTime * 1.6);
        vI = mix(idle, 0.35 + 1.2 * pulse, uChase);
        // Near: a small lamp; far: a dot of at least 5 px so the corridor reads at 5 km.
        gl_PointSize = clamp(6.0 + 9000.0 / max(d, 1.0), 7.0, 24.0) * (0.75 + 0.25 * min(vI, 1.0));
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOGF + `
      uniform float uGreen;
      varying float vI;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 30.0) * 4.0, halo = exp(-r2 * 5.0) * 0.7;
        vec3 col = mix(vec3(1.0, 0.48, 0.1), vec3(0.08, 1.0, 0.32), uGreen);
        gl_FragColor = vec4(col * (core + halo) * vI + vec3(core * 0.3 * vI), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.name = 'dock:corridor-lights';
  pts.renderOrder = 8;
  return pts;
}

/** Soft light cones under the floodlights (additive, fading along and at the rim). */
function coneMaterial() {
  return cached('dock:cone', () => new THREE.ShaderMaterial({
    vertexShader: LOGV + `
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        vT = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: LOGF + `
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <logdepthbuf_fragment>
        float rim = pow(abs(dot(vN, vV)), 1.6);
        float a = pow(vT, 1.7) * rim * 0.16;
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
}

// ---------------------------------------------------------------- geometry helpers


/** A box (centre, size) under a matrix, with per-vertex attributes; appended to lists. */
function pushBox(acc, m4, c, s, attrs = {}) {
  const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
  g.translate(c[0], c[1], c[2]);
  g.applyMatrix4(m4);
  const base = acc.pos.length / 3;
  acc.pos.push(...g.attributes.position.array);
  acc.nor.push(...g.attributes.normal.array);
  const n = g.attributes.position.count;
  for (const [k, v] of Object.entries(attrs)) { acc.a[k] ??= []; for (let i = 0; i < n; i++) acc.a[k].push(v); }
  for (const i of g.index.array) acc.idx.push(i + base);
  g.dispose();
}
function accGeometry(acc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
  for (const [k, v] of Object.entries(acc.a)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 1));
  g.setIndex(acc.idx);
  g.computeBoundingSphere();
  return g;
}
const newAcc = () => ({pos: [], nor: [], idx: [], a: {}});

/** A mesh of a box turned by yaw (about y) and pitch (about its own x), for merging. */
function turnedBox(mat, c, s, yaw = 0, pitch = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...s), mat);
  m.position.set(...c);
  m.rotation.order = 'YXZ';
  m.rotation.y = yaw; m.rotation.x = pitch;
  return m;
}

function text(g, str, x, y, size, color, weight = 700, align = 'center') {
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

/**
 * All the berth's signs on one canvas (one texture, one draw): each sign
 * a quad facing its way. add(draw, pxW, pxH, pos, facing, w, h): draw(g, W, H)
 * paints the sign in its own box.
 */
class SignSheet {
  constructor() { this.items = []; }
  add(draw, pw, ph, pos, facing, w, h) { this.items.push({draw, pw, ph, pos, facing, w, h}); }
  /** A lit sign: light letters on graphite, an accent bar at the left. */
  lit(str, pos, facing, w, h, {accent = '#e8752a', sub = null} = {}) {
    const pw = 1024, ph = Math.max(96, Math.round(1024 * h / w));
    this.add((g, W, H) => {
      g.fillStyle = '#1d2024'; g.fillRect(0, 0, W, H);
      g.fillStyle = accent; g.fillRect(0, 0, Math.max(8, H * 0.08), H);
      let size = H * (sub ? 0.5 : 0.62);
      g.font = `700 ${size}px ${FONT}`;
      while (g.measureText(str).width > W * 0.88 && size > 10) { size *= 0.94; g.font = `700 ${size}px ${FONT}`; }
      text(g, str, W / 2 + H * 0.04, H * (sub ? 0.37 : 0.53), size, '#f4f6f8');
      if (sub) text(g, sub, W / 2 + H * 0.04, H * 0.78, size * 0.52, '#c9d2da', 600);
    }, pw, ph, pos, facing, w, h);
  }
  /** The pad number as a lightbox face: white on the orange accent. */
  number(num, pos, facing, s) {
    this.add((g, W, H) => {
      g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1d2024'; g.fillRect(0, H * 0.84, W, H * 0.16);
      text(g, num, W / 2, H * 0.44, H * 0.58, '#f4f6f8', 800);
      text(g, 'ПРИЧАЛ', W / 2, H * 0.925, H * 0.11, '#f2c230', 700);
    }, 256, 256, pos, facing, s, s);
  }
  build(name) {
    // Shelf packing into a 2048-wide sheet.
    const SW = 2048;
    let x = 0, y = 0, row = 0;
    for (const it of this.items) {
      if (x + it.pw > SW) { x = 0; y += row + 4; row = 0; }
      it.px = x; it.py = y; x += it.pw + 4; row = Math.max(row, it.ph);
    }
    const SH = 2 ** Math.ceil(Math.log2(y + row + 4));
    const tex = canvasTexture(SW, SH, (g) => {
      g.clearRect(0, 0, SW, SH);
      for (const it of this.items) { g.save(); g.translate(it.px, it.py); g.beginPath(); g.rect(0, 0, it.pw, it.ph); g.clip(); it.draw(g, it.pw, it.ph); g.restore(); }
    });
    const pos = [], nor = [], uv = [], idx = [];
    for (const it of this.items) {
      const f = it.facing, side = [f[2], 0, -f[0]];
      const c = [it.pos[0] + f[0] * 0.03, it.pos[1], it.pos[2] + f[2] * 0.03];
      const u0 = it.px / SW, u1 = (it.px + it.pw) / SW, v1 = 1 - it.py / SH, v0 = 1 - (it.py + it.ph) / SH;
      const b = pos.length / 3;
      for (const [sx, sy, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
        pos.push(c[0] + side[0] * sx * it.w / 2, c[1] + sy * it.h / 2, c[2] + side[2] * sx * it.w / 2);
        nor.push(f[0], 0, f[2]);
        uv.push(u, v);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.5, metalness: 0, transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
    m.name = name;
    m.renderOrder = 2;
    return m;
  }
}

/** The deck's paint over Д1's platform (x −26…26, z −24…26): lanes, edges, keep-outs, words. */
function deckTexture(dock) {
  const X0 = -26, Z0 = -24, W = 52, D = 50, PX = 24; // px per metre
  return canvasTexture(W * PX, D * PX, (g) => {
    const X = (x) => (x - X0) * PX, Z = (z) => (z - Z0) * PX;
    g.clearRect(0, 0, W * PX, D * PX);
    // Panel seams every 4 m, faint.
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2;
    for (let x = X0 + 2; x < X0 + W; x += 4) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), D * PX); g.stroke(); }
    for (let z = Z0 + 2; z < Z0 + D; z += 4) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(W * PX, Z(z)); g.stroke(); }
    // Hazard band along the outer edges (open over space), 0.7 m.
    const band = (x0, z0, x1, z1) => {
      g.save(); g.beginPath(); g.rect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0)); g.clip();
      g.fillStyle = '#f2c230'; g.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
      g.fillStyle = '#1d2024';
      for (let s = -60; s < 60 * PX; s += 36) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 18, 0); g.lineTo(s + 18 - 60 * PX, 60 * PX); g.lineTo(s - 60 * PX, 60 * PX); g.closePath(); g.fill(); }
      g.restore();
    };
    band(-26, 25.2, 26, 26); band(-26, -24, -25.2, 26); band(25.2, -24, 26, 26);
    band(-26, -24, -3.4, -23.2); band(3.4, -24, 26, -23.2);
    // The walk lane from the ship's stair to the walkway: white dashed edges, chevrons, words.
    g.fillStyle = 'rgba(244,246,248,0.9)';
    for (let z = -23; z < -15.5; z += 1.4) { g.fillRect(X(-1.9), Z(z), 0.18 * PX, 0.8 * PX); g.fillRect(X(1.72), Z(z), 0.18 * PX, 0.8 * PX); }
    g.fillStyle = 'rgba(79,214,255,0.85)';
    for (const z of [-17.2, -19.4, -21.6]) {
      g.beginPath(); g.moveTo(X(0), Z(z - 0.7)); g.lineTo(X(1.1), Z(z + 0.35)); g.lineTo(X(0.7), Z(z + 0.35)); g.lineTo(X(0), Z(z - 0.3)); g.lineTo(X(-0.7), Z(z + 0.35)); g.lineTo(X(-1.1), Z(z + 0.35)); g.closePath(); g.fill();
    }
    // The cargo lane from the stern to the lift: yellow dashes.
    g.fillStyle = 'rgba(242,194,48,0.85)';
    for (let x = 6.5; x < 13.6; x += 1.4) { g.fillRect(X(x), Z(7.6), 0.8 * PX, 0.16 * PX); g.fillRect(X(x), Z(12.3), 0.8 * PX, 0.16 * PX); }
    text(g, 'ГРУЗ →', X(9.8), Z(10), 1.0 * PX, 'rgba(242,194,48,0.9)', 800);
    // Keep-out frames round the pylons and the tug's bay.
    g.strokeStyle = 'rgba(242,194,48,0.85)'; g.lineWidth = 0.18 * PX;
    for (const p of dock.pylons) g.strokeRect(X(p.pos[0] - 1.3), Z(p.pos[2] - 1.3), 2.6 * PX, 2.6 * PX);
    g.strokeStyle = 'rgba(244,246,248,0.6)'; g.lineWidth = 0.12 * PX;
    g.strokeRect(X(dock.cart.min[0] - 0.6), Z(dock.cart.min[2] - 0.6), (dock.cart.max[0] - dock.cart.min[0] + 1.2) * PX, (dock.cart.max[2] - dock.cart.min[2] + 1.2) * PX);
    // Words read from the stair, upright looking north (−z is the canvas top).
    text(g, 'ВЕСТИБЮЛЬ  ↑', X(0), Z(-15.9), 0.9 * PX, 'rgba(244,246,248,0.92)', 800);
    // Across the tail: the station and the berth, upright for the approach from the south.
    text(g, 'ГЛАВНАЯ СТАНЦИЯ · ПРИЧАЛ Д1', X(0), Z(22.4), 1.6 * PX, 'rgba(244,246,248,0.85)', 800);
  });
}

// ---------------------------------------------------------------- figures

/** A deck crew member (or a controller): graphite overalls, the orange vest, a white helmet. */
function figure(parent, mats, pos, facing, pose) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.y = Math.atan2(facing[0], facing[2]);
  const b = (mat, c, s, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), mat); m.position.set(...c); m.rotation.x = rx; m.rotation.z = rz; g.add(m); return m; };
  b(mats.suit, [-0.11, 0.44, 0], [0.15, 0.88, 0.18]);
  b(mats.suit, [0.11, 0.44, 0], [0.15, 0.88, 0.18]);
  b(mats.boot, [-0.11, 0.05, 0.04], [0.16, 0.1, 0.27]);
  b(mats.boot, [0.11, 0.05, 0.04], [0.16, 0.1, 0.27]);
  b(mats.suit, [0, 1.17, 0], [0.42, 0.6, 0.23]);
  b(mats.vest, [0, 1.2, 0], [0.44, 0.42, 0.25]);
  b(mats.band, [0, 1.12, 0], [0.45, 0.05, 0.26]);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), mats.skin);
  head.position.set(0, 1.61, 0); g.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.helmet);
  helm.position.set(0, 1.63, 0); g.add(helm);
  b(mats.visor, [0, 1.6, 0.1], [0.2, 0.06, 0.04]);
  if (pose === 'wands') {
    // Arms out and up, a lit wand in each hand: the marshal brings the ship in.
    for (const s of [-1, 1]) {
      b(mats.suit, [s * 0.36, 1.48, 0.02], [0.11, 0.55, 0.12], 0, s * 0.95);
      b(mats.wand, [s * 0.62, 1.78, 0.04], [0.05, 0.42, 0.05], 0, s * 0.3);
    }
  } else if (pose === 'tablet') {
    b(mats.suit, [-0.25, 1.08, 0.1], [0.1, 0.5, 0.12], -0.7);
    b(mats.suit, [0.25, 1.08, 0.1], [0.1, 0.5, 0.12], -0.7);
    b(mats.screen, [0, 1.02, 0.3], [0.26, 0.02, 0.18], -0.5);
  } else {
    b(mats.suit, [-0.28, 1.12, 0], [0.1, 0.56, 0.12], 0, 0.08);
    b(mats.suit, [0.28, 1.12, 0], [0.1, 0.56, 0.12], 0, -0.08);
  }
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------- the look

/**
 * Build the berth's look into the station's group. ctx: {group, detail,
 * batch, detailBatch, colliders, animated, uTime}.
 */
export function buildDock(place, dock, ctx) {
  const {group, detail, batch, animated} = ctx;
  const pad = place.pads.find((p) => p.id === dock.pad);
  const U = {uTime: ctx.uTime, uChase: {value: 0}, uGreen: {value: 0}};
  const graphite = std('graphite', C.graphite, 0.45, 0.4);
  const dark = std('dock:dark', 0x23272c, 0.5, 0.35);
  const warm = std('warm', C.warm, 0.35, 0.8);
  const panel = std('dock:panel', 0xd4d9de, 0.5, 0.15);
  const lampCold = glow('dock:lamp', C.lampCold, 2.4);
  const lampWarm = glow('dock:lampwarm', 0xffe2b8, 2.2);
  const yellowLamp = glow('dock:yellow', C.yellow, 1.6);
  const glassMat = cached('dock:glass', () => new THREE.MeshStandardMaterial({color: 0x9cc6e0, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6}));
  const glassFloor = cached('dock:glassfloor', () => new THREE.MeshStandardMaterial({color: 0x8fb8d4, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.2}));
  const towerGlass = cached('dock:towerglass', () => new THREE.MeshStandardMaterial({color: 0x1d2c38, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.35}));
  const signs = new SignSheet();

  // --- the approach corridor: bracket gates on the glide path, lights at their corners
  const cr = dock.corridor;
  const u = new THREE.Vector3(0, cr.slope, 1).normalize();
  const up2 = new THREE.Vector3(0, 1, -cr.slope).normalize();
  const right = new THREE.Vector3(1, 0, 0);
  const acc = newAcc();
  const sprites = [];
  for (let i = 0; i < cr.n; i++) {
    const z = cr.z0 + i * cr.step;
    const c = [cr.from[0], cr.from[1] + cr.slope * z, z];
    const seq = 0.16 + 0.84 * i / (cr.n - 1);
    const m4 = new THREE.Matrix4().makeBasis(right, up2, u).setPosition(...c);
    const hw = cr.w / 2, hh = cr.h / 2, t = 1.0, L = 8, Lv = 5.5;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      pushBox(acc, m4, [sx * (hw - L / 2), sy * hh, 0], [L, t, t], {aSeq: seq, aBright: 1.7});
      pushBox(acc, m4, [sx * hw, sy * (hh - Lv / 2), 0], [t, Lv, t], {aSeq: seq, aBright: 1.7});
      // Lights at the corner and along both arms: the gate reads as a dotted frame from kilometres.
      for (const [px, py] of [[sx * hw, sy * hh], [sx * (hw - L * 0.5), sy * hh], [sx * (hw - L), sy * hh], [sx * hw, sy * (hh - Lv * 0.5)], [sx * hw, sy * (hh - Lv)]]) {
        const p = new THREE.Vector3(px, py, 0).applyMatrix4(m4);
        sprites.push([p.x, p.y, p.z, seq]);
      }
    }
    // A faint full frame and a chevron under the gate's middle pointing in.
    for (const sy of [-1, 1]) pushBox(acc, m4, [0, sy * hh, 0], [cr.w - 2 * L, 0.2, 0.2], {aSeq: seq, aBright: 0.3});
    for (const sx of [-1, 1]) pushBox(acc, m4, [sx * hw, 0, 0], [0.2, cr.h - 2 * Lv, 0.2], {aSeq: seq, aBright: 0.3});
    for (const sx of [-1, 1]) {
      const cm = new THREE.Matrix4().makeRotationZ(sx * 0.6).premultiply(new THREE.Matrix4().makeTranslation(sx * 1.6, -hh - 1.6, 0)).premultiply(m4);
      pushBox(acc, cm, [0, 0, 0], [4, 0.6, 0.6], {aSeq: seq, aBright: 1.5});
    }
    const p = new THREE.Vector3(0, -hh - 2.6, 0).applyMatrix4(m4);
    sprites.push([p.x, p.y, p.z, seq]);
  }
  // The pad: inset lights every 2 m round its edge, two rows of guide lights
  // on the deck's tail, the touchdown cross.
  const hx = pad.size[0] / 2 + 0.6, hz = pad.size[1] / 2 + 0.6;
  const padSeq = (z) => 0.14 * (z + hz) / (2 * hz);
  const I = new THREE.Matrix4();
  const lampAt = (x, z, s = 0.3) => pushBox(acc, I, [pad.center[0] + x, pad.center[1] + 0.03, pad.center[2] + z], [s, 0.06, s], {aSeq: padSeq(z), aBright: 0.9});
  for (let x = -hx; x <= hx + 0.01; x += (2 * hx) / 11) { lampAt(x, -hz); lampAt(x, hz); }
  for (let z = -hz + 2; z < hz - 0.5; z += 2) { lampAt(-hx, z); lampAt(hx, z); }
  for (let z = hz + 1.5; z < 25; z += 1.6) { lampAt(-4, z, 0.26); lampAt(4, z, 0.26); }
  for (const [w, d] of [[3, 0.16], [0.16, 3]]) pushBox(acc, I, [pad.center[0], pad.center[1] + 0.04, pad.center[2] + 4], [w, 0.05, d], {aSeq: 0.02, aBright: 0.6});
  const chase = new THREE.Mesh(accGeometry(acc), chaseMaterial(U));
  chase.name = 'dock:chase';
  chase.frustumCulled = false;
  group.add(chase);
  group.add(chaseSprites(sprites, U));

  // --- the deck: a dark plate and its paint (the pad's own plate and number lie on top)
  batch.box('dock:deckplate', dark, [-26, -0.03, -24], [26, 0.012, 26]);
  const deck = floorDecal(deckTexture(dock), 0, 0.018, 1, 52, 50, {roughness: 0.6});
  deck.renderOrder = 1;
  group.add(deck);

  // --- pylons: graphite masts, warm collars, a floodlight head aimed at the pad, a cone of light
  const coneAcc = [];
  for (const p of dock.pylons) {
    const [x, , z] = p.pos;
    batch.box('dock:pylon', graphite, [x - 0.45, 0, z - 0.45], [x + 0.45, p.h, z + 0.45]);
    for (const y of [3, 9, 15]) batch.box('dock:collar', warm, [x - 0.55, y, z - 0.55], [x + 0.55, y + 0.4, z + 0.55]);
    batch.box('dock:redlamp', glow('dock:red', 0xff3b2e, 3), [x - 0.2, p.h, z - 0.2], [x + 0.2, p.h + 0.3, z + 0.2]);
    const tx = pad.center[0] + x * 0.18, tz = pad.center[2] + z * 0.18;
    const ax = x - Math.sign(x) * 1.0, az = z - Math.sign(z) * 0.9;
    const head = [ax, p.h - 1.6, az];
    const dir = new THREE.Vector3(tx - ax, -head[1], tz - az).normalize();
    const yaw = Math.atan2(dir.x, dir.z), pitch = -Math.asin(dir.y);
    batch.box('dock:pylon', graphite, [Math.min(x, ax) - 0.15, p.h - 1.4, Math.min(z, az) - 0.15], [Math.max(x, ax) + 0.15, p.h - 1.1, Math.max(z, az) + 0.15]);
    detail.add(turnedBox(warm, head, [1.9, 0.9, 0.7], yaw, pitch));
    const face = turnedBox(glow('dock:flood', 0xfff4e2, 4), [0, 0, 0], [1.6, 0.7, 0.06], yaw, pitch);
    face.position.set(head[0] + dir.x * 0.36, head[1] + dir.y * 0.36, head[2] + dir.z * 0.36);
    detail.add(face);
    const L = head[1] / Math.max(0.2, -dir.y);
    const cone = new THREE.CylinderGeometry(0.6, 5.5, L, 24, 1, true);
    cone.translate(0, -L / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    cone.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...head).addScaledVector(dir, 0.4), q, new THREE.Vector3(1, 1, 1)));
    coneAcc.push(cone);
    // The number on the tail pair, facing the approach and the deck.
    if (z > 0) {
      for (const f of [[0, 0, 1], [0, 0, -1]]) signs.number(dock.number, [x, 12.2, z + f[2] * 0.43], f, 3.4);
      batch.box('dock:pylon', graphite, [x - 1.8, 10.4, z - 0.4], [x + 1.8, 14.0, z + 0.4]);
    }
  }
  const cones = new THREE.Mesh(mergeList(coneAcc), coneMaterial());
  cones.name = 'dock:cones';
  cones.renderOrder = 6;
  detail.add(cones);

  // --- the control tower: a stem, a glazed cab with a lit core, controllers at the consoles
  const T = dock.tower;
  const [cy0, cy1] = T.cab;
  const hw = T.w / 2, hd = T.d / 2;
  batch.box('dock:towerstem', std('dock:stem', 0x3a4048, 0.5, 0.35), [T.x - 2, T.y0, T.z - 2], [T.x + 2, cy0, T.z + 2]);
  for (let y = T.y0 + 4; y < cy0 - 1; y += 6) batch.box('dock:collar', warm, [T.x - 2.1, y, T.z - 2.1], [T.x + 2.1, y + 0.5, T.z + 2.1]);
  for (let y = T.y0 + 7; y < cy0 - 3; y += 6) batch.box('dock:stemlamp', lampCold, [T.x + 2.0, y, T.z - 0.5], [T.x + 2.06, y + 2.6, T.z + 0.5]);
  batch.box('dock:towerslab', warm, [T.x - hw, cy0, T.z - hd], [T.x + hw, cy0 + 0.6, T.z + hd]);
  batch.box('dock:towerslab', warm, [T.x - hw - 0.4, cy1 - 0.6, T.z - hd - 0.4], [T.x + hw + 0.4, cy1, T.z + hd + 0.4]);
  batch.box('dock:towerunder', graphite, [T.x - hw + 1.5, cy0 - 1.6, T.z - hd + 1.5], [T.x + hw - 1.5, cy0, T.z + hd - 1.5]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) batch.box('dock:mullion', graphite, [T.x + sx * hw - 0.2, cy0 + 0.6, T.z + sz * hd - 0.2], [T.x + sx * hw + 0.2, cy1 - 0.6, T.z + sz * hd + 0.2]);
  const gy0 = cy0 + 0.6, gy1 = cy1 - 0.6;
  for (const [a, b] of [[[T.x - hw, gy0, T.z + hd - 0.05], [T.x + hw, gy1, T.z + hd]], [[T.x - hw, gy0, T.z - hd], [T.x + hw, gy1, T.z - hd + 0.05]], [[T.x + hw - 0.05, gy0, T.z - hd], [T.x + hw, gy1, T.z + hd]], [[T.x - hw, gy0, T.z - hd], [T.x - hw + 0.05, gy1, T.z + hd]]]) batch.box('dock:towerglass', towerGlass, a, b);
  for (let k = -hw + 3.5; k < hw - 1; k += 3.5) {
    batch.box('dock:mullion', graphite, [T.x + k - 0.06, gy0, T.z + hd - 0.12], [T.x + k + 0.06, gy1, T.z + hd + 0.02]);
    batch.box('dock:mullion', graphite, [T.x + k - 0.06, gy0, T.z - hd - 0.02], [T.x + k + 0.06, gy1, T.z - hd + 0.12]);
    batch.box('dock:mullion', graphite, [T.x + hw - 0.12, gy0, T.z + k - 0.06], [T.x + hw + 0.02, gy1, T.z + k + 0.06]);
  }
  // The lit core (stair and lift) and the ceiling: warm light behind the controllers.
  batch.box('dock:towercore', lampWarm, [T.x - 2.2, gy0, T.z - 2.2], [T.x + 2.2, gy1, T.z + 2.2]);
  batch.box('dock:towerceil', glow('dock:ceil', 0xfff1dc, 1.2), [T.x - hw + 1, gy1 - 0.08, T.z - hd + 1], [T.x + hw - 1, gy1, T.z + hd - 1]);
  batch.box('dock:towerfloor', std('dock:towerfloor', 0x8b8f94, 0.6, 0.1), [T.x - hw + 0.1, gy0 - 0.02, T.z - hd + 0.1], [T.x + hw - 0.1, gy0, T.z + hd - 0.1]);
  // Consoles along the east and south windows, their screens lit.
  batch.box('dock:console', dark, [T.x + hw - 2.2, gy0, T.z - hd + 1.2], [T.x + hw - 1.0, gy0 + 1.0, T.z + hd - 1.2]);
  batch.box('dock:console', dark, [T.x - hw + 1.2, gy0, T.z + hd - 2.2], [T.x + hw - 2.4, gy0 + 1.0, T.z + hd - 1.0]);
  const scr = glow('dock:screen', 0x7fe0ff, 1.6);
  for (let k = -hd + 2; k < hd - 1.5; k += 2.2) batch.box('dock:screen', scr, [T.x + hw - 1.9, gy0 + 1.0, T.z + k], [T.x + hw - 1.75, gy0 + 1.6, T.z + k + 1.6]);
  for (let k = -hw + 2; k < hw - 3; k += 2.2) batch.box('dock:screen', scr, [T.x + k, gy0 + 1.0, T.z + hd - 1.9], [T.x + k + 1.6, gy0 + 1.6, T.z + hd - 1.75]);
  batch.box('dock:mast', std('dock:mastsilver', 0x8a9098, 0.4, 0.6), [T.x - 0.3, cy1, T.z - 0.3], [T.x + 0.3, cy1 + 9, T.z + 0.3]);
  batch.box('dock:redlamp', glow('dock:red', 0xff3b2e, 3), [T.x - 0.3, cy1 + 9, T.z - 0.3], [T.x + 0.3, cy1 + 9.4, T.z + 0.3]);
  batch.box('dock:towerstem', std('dock:stem', 0x3a4048, 0.5, 0.35), [-32, -0.5, -17.2], [-26, 0, -14.8]);
  signs.lit(dock.names.tower, [T.x + 2.5, cy1 + 0.6, T.z + hd + 0.42], [0, 0, 1], 7, 0.9, {accent: '#4fd6ff'});
  signs.lit(dock.names.tower, [T.x + hw + 0.42, cy1 + 0.6, T.z], [1, 0, 0], 7, 0.9, {accent: '#4fd6ff'});
  for (const [a, b] of [[[T.x - 1, cy1 + 0.15, T.z + hd + 0.3], [T.x + 6, cy1 + 1.05, T.z + hd + 0.42]], [[T.x + hw + 0.3, cy1 + 0.15, T.z - 3.5], [T.x + hw + 0.42, cy1 + 1.05, T.z + 3.5]]]) batch.box('dock:signboard', graphite, a, b);

  // --- crew: the deck crew and the controllers in the cab
  const mats = {
    suit: std('dock:suit', 0x3a4048, 0.7, 0.1), boot: std('dock:boot', 0x1d2024, 0.6, 0.1),
    vest: std('dock:vest', C.orange, 0.55, 0.05), band: std('dock:band', 0xe6ecef, 0.3, 0.3),
    skin: std('dock:skin', 0x9a7a62, 0.8, 0), helmet: std('dock:helmet', 0xf0f2f4, 0.35, 0.1),
    visor: std('dock:visorm', 0x15191d, 0.2, 0.6), wand: glow('dock:wand', 0xff8a2a, 3), screen: glow('dock:screen', 0x7fe0ff, 1.6),
  };
  for (const c of dock.crew) figure(detail, mats, c.pos, c.facing, c.pose);
  const ctl = {...mats, vest: std('dock:ctlvest', 0x2b3036, 0.6, 0.1), helmet: std('dock:hair', 0x2a2420, 0.9, 0)};
  figure(detail, ctl, [T.x + hw - 3.0, gy0, T.z - 1.8], [1, 0, 0.1], 'stand');
  figure(detail, ctl, [T.x + hw - 3.1, gy0, T.z + 2.6], [0.9, 0, 0.3], 'tablet');
  figure(detail, ctl, [T.x - 1.5, gy0, T.z + hd - 3.0], [0.1, 0, 1], 'stand');

  // --- the freight lift's portal: posts, a lit header with the name, a light back wall
  const Lf = dock.lift;
  for (const z of [Lf.z0, Lf.z1 - 0.6]) {
    batch.box('dock:liftpost', graphite, [Lf.x - 0.3, 0, z], [Lf.x + 0.3, Lf.h, z + 0.6]);
    batch.box('dock:liftstripe', yellowLamp, [Lf.x - 0.32, 0.3, z + 0.05], [Lf.x - 0.3, Lf.h - 1.2, z + 0.12]);
  }
  batch.box('dock:liftpost', graphite, [Lf.x - 0.4, Lf.h - 0.8, Lf.z0 + 0.6], [Lf.x + 0.4, Lf.h, Lf.z1 - 0.6]);
  batch.box('dock:liftlamp', yellowLamp, [Lf.x - 0.42, Lf.h - 0.9, Lf.z0 + 0.8], [Lf.x - 0.4, Lf.h - 0.82, Lf.z1 - 0.8]);
  batch.box('dock:liftwall', panel, [Lf.x + 0.05, 0, Lf.z0 + 0.6], [Lf.x + 0.25, Lf.h - 0.8, Lf.z1 - 0.6]);
  signs.lit(dock.names.lift, [Lf.x - 0.42, Lf.h - 0.4, (Lf.z0 + Lf.z1) / 2], [-1, 0, 0], 6.2, 0.62, {accent: '#f2c230'});
  detail.add(floorDecal(hazardStripes(), Lf.x - 0.6, 0.03, (Lf.z0 + Lf.z1) / 2, 0.5, Lf.z1 - Lf.z0 - 1.2));

  // --- the deck tug: chassis, wheels, seat, an amber beacon, two crates
  const cm = dock.cart;
  const [x0, , z0] = cm.min, [x1, , z1] = cm.max;
  batch.box('dock:tug', std('dock:tugbody', 0xd4d9de, 0.45, 0.2), [x0, 0.35, z0 + 0.1], [x1, 0.75, z1 - 0.1]);
  batch.box('dock:tugaccent', std('dock:tugorange', C.orange, 0.5, 0.1), [x0 - 0.02, 0.5, z0 + 0.08], [x1 + 0.02, 0.62, z1 - 0.08]);
  batch.box('dock:tugseat', dark, [x1 - 1.3, 0.75, z0 + 0.3], [x1 - 0.4, 1.25, z1 - 0.3]);
  batch.box('dock:tugseat', dark, [x1 - 0.5, 0.75, z0 + 0.3], [x1 - 0.3, 1.7, z1 - 0.3]);
  batch.box('dock:redlamp', glow('dock:amber', 0xffa030, 3), [x1 - 0.45, 1.7, (z0 + z1) / 2 - 0.12], [x1 - 0.25, 1.85, (z0 + z1) / 2 + 0.12]);
  for (const wx of [x0 + 0.6, x1 - 0.6]) for (const wz of [z0 + 0.05, z1 - 0.05]) batch.add('dock:wheel', unitCylZ(), std('dock:tyre', 0x15181b, 0.85, 0), [wx, 0.35, wz], [0.7, 0.7, 0.3]);
  batch.box('dock:crate', std('dock:crateA', 0x2c6fa8, 0.55, 0.1), [x0 + 0.25, 0.75, z0 + 0.3], [x0 + 1.5, 1.6, z1 - 0.3]);
  batch.box('dock:crate', std('dock:crateA', 0x2c6fa8, 0.55, 0.1), [x0 + 1.6, 0.75, z0 + 0.4], [x0 + 2.5, 1.35, z1 - 0.4]);

  // --- the glass walkway: slim graphite frames every 2 m, glass walls floor to
  // ceiling, a light ceiling with a lamp line, a dark lane over a glass floor
  const Wk = dock.walkway;
  const H = Wk.h;
  for (let z = Wk.z0; z <= Wk.z1 + 0.01; z += 2) {
    for (const sx of [-1, 1]) batch.box('dock:mullion', graphite, [sx * 3 - 0.06, -0.3, z - 0.06], [sx * 3 + 0.06, H, z + 0.06]);
    batch.box('dock:underrib', graphite, [-3, -0.18, z - 0.05], [3, -0.06, z + 0.05]);
  }
  for (const sx of [-1, 1]) {
    batch.box('dock:edgebeam', graphite, [sx * 3 - 0.12, -0.5, Wk.z0], [sx * 3 + 0.12, -0.04, Wk.z1]);
    batch.box('dock:trim', warm, [sx * 3 - 0.13, -0.04, Wk.z0], [sx * 3 + 0.13, 0.12, Wk.z1]);
    batch.box('dock:glass', glassMat, [sx * 3 - 0.015, 0.12, Wk.z0], [sx * 3 + 0.015, H, Wk.z1]);
    batch.box('dock:glassfloor', glassFloor, [sx > 0 ? 1.15 : -2.88, -0.05, Wk.z0], [sx > 0 ? 2.88 : -1.15, -0.02, Wk.z1]);
    batch.box('dock:lanelamp', lampCold, [sx * 1.15 - 0.03, -0.02, Wk.z0], [sx * 1.15 + 0.03, 0.015, Wk.z1]);
    batch.box('dock:lanelamp', lampCold, [sx * 2.82 - 0.03, 0.12, Wk.z0], [sx * 2.82 + 0.03, 0.17, Wk.z1]);
    // A slim handrail on the glass, posts every 2 m.
    batch.box('dock:rail', warm, [sx * 2.82 - 0.03, 0.97, Wk.z0], [sx * 2.82 + 0.03, 1.03, Wk.z1]);
    for (let z = Wk.z0 + 1; z < Wk.z1; z += 2) batch.box('dock:rail', warm, [sx * 2.9 - 0.02, 0.98, z - 0.02], [sx * 2.82 + 0.02, 1.02, z + 0.02]);
    // The ceiling's edge: a graphite fascia over the glass.
    batch.box('dock:fascia', graphite, [sx * 3 - 0.14, H, Wk.z0], [sx * 3 + 0.14, H + 0.35, Wk.z1]);
  }
  batch.box('dock:lane', dark, [-1.15, -0.1, Wk.z0], [1.15, 0.0, Wk.z1]);
  batch.box('dock:ceiling', panel, [-3, H, Wk.z0], [3, H + 0.3, Wk.z1]);
  batch.box('dock:roofstrip', lampWarm, [-0.3, H - 0.03, Wk.z0 + 0.4], [0.3, H, Wk.z1 - 0.4]);

  // --- the gallery: a glass bay over the planet, glass floor on a fine grid,
  // a light ceiling, a handrail at the window, a bench
  const G = dock.gallery;
  const gh = G.h;
  for (let x = G.x0; x <= G.x1 + 0.01; x += 2) {
    batch.box('dock:mullion', graphite, [x - 0.05, 0, G.z1 - 0.12], [x + 0.05, gh, G.z1]);
    batch.box('dock:underrib', graphite, [x - 0.03, -0.12, G.z0], [x + 0.03, -0.03, G.z1]);
  }
  for (let z = G.z0; z <= G.z1 + 0.01; z += 2) {
    for (const xx of [G.x0, G.x1]) batch.box('dock:mullion', graphite, [xx - 0.06, 0, z - 0.05], [xx + 0.06, gh, z + 0.05]);
    batch.box('dock:underrib', graphite, [G.x0, -0.12, z - 0.03], [G.x1, -0.03, z + 0.03]);
  }
  batch.box('dock:edgebeam', graphite, [G.x0 - 0.15, -0.7, G.z1 - 0.15], [G.x1 + 0.15, -0.04, G.z1 + 0.05]);
  for (const xx of [G.x0, G.x1]) batch.box('dock:edgebeam', graphite, [xx - 0.15, -0.7, G.z0], [xx + 0.15, -0.04, G.z1]);
  batch.box('dock:trim', warm, [G.x0, -0.04, G.z1 - 0.14], [G.x1, 0.1, G.z1]);
  batch.box('dock:trim', warm, [G.x1 - 0.14, -0.04, G.z0], [G.x1, 0.1, G.z1]);
  batch.box('dock:trim', warm, [G.x0, -0.04, G.z0], [G.x0 + 0.14, 0.1, G.z1]);
  batch.box('dock:glassfloor', glassFloor, [G.x0, -0.05, G.z0 + 2.4], [G.x1, -0.02, G.z1]);
  batch.box('dock:glass', glassMat, [G.x0, 0.1, G.z1 - 0.05], [G.x1, gh, G.z1 - 0.02]);
  batch.box('dock:glass', glassMat, [G.x1 - 0.05, 0.1, G.z0], [G.x1 - 0.02, gh, G.z1]);
  batch.box('dock:glass', glassMat, [G.x0 + 0.02, 0.1, G.z0], [G.x0 + 0.05, gh, G.z1]);
  // A handrail along the window.
  batch.box('dock:rail', warm, [G.x0 + 0.2, 1.0, G.z1 - 0.45], [G.x1 - 0.2, 1.06, G.z1 - 0.39]);
  batch.box('dock:rail', warm, [G.x1 - 0.45, 1.0, G.z0 + 0.2], [G.x1 - 0.39, 1.06, G.z1 - 0.2]);
  for (let x = G.x0 + 1; x < G.x1; x += 2) batch.box('dock:rail', warm, [x - 0.02, 0.1, G.z1 - 0.44], [x + 0.02, 1.0, G.z1 - 0.4]);
  // Ceiling with lamp lines; a solid strip of deck from the apron.
  batch.box('dock:ceiling', panel, [G.x0, gh, G.z0], [G.x1, gh + 0.3, G.z1]);
  batch.box('dock:fascia', graphite, [G.x0 - 0.1, gh, G.z1 - 0.1], [G.x1 + 0.1, gh + 0.45, G.z1 + 0.05]);
  batch.box('dock:fascia', graphite, [G.x1 - 0.1, gh, G.z0], [G.x1 + 0.05, gh + 0.45, G.z1]);
  for (const z of [G.z0 + 2.5, G.z0 + 6.5]) batch.box('dock:roofstrip', lampWarm, [G.x0 + 1, gh - 0.03, z - 0.2], [G.x1 - 1, gh, z + 0.2]);
  batch.box('dock:lane', dark, [G.x0 + 0.1, -0.08, G.z0], [G.x1 - 0.1, 0.0, G.z0 + 2.4]);
  batch.box('dock:lanelamp', lampCold, [G.x0 + 0.1, -0.02, G.z0 + 2.36], [G.x1 - 0.1, 0.015, G.z0 + 2.42]);
  // The bench (the solid station_d1_gallery_bench): a graphite seat on warm legs.
  batch.box('dock:benchseat', dark, [11, 0.38, -36.2], [17, 0.45, -35.4]);
  for (const bx of [11.4, 14, 16.6]) batch.box('dock:benchleg', warm, [bx - 0.1, 0, -36.0], [bx + 0.1, 0.38, -35.6]);
  signs.lit(dock.names.gallery, [(G.x0 + G.x1) / 2, gh + 0.75, G.z0 - 0.06], [0, 0, -1], 5.2, 1.0, {accent: '#4fd6ff', sub: 'вид на планету'});
  batch.box('dock:signboard', graphite, [(G.x0 + G.x1) / 2 - 2.7, gh + 0.2, G.z0 - 0.05], [(G.x0 + G.x1) / 2 + 2.7, gh + 1.3, G.z0 + 0.05]);

  // --- the concourse door: a warm portal, two lit fins, a glass canopy with
  // downlights, the name over it; the hall behind lit through its glass
  const Cn = dock.canopy;
  batch.box('dock:portal', warm, [-3.3, 0, -60.05], [-2.7, 4.2, -59.3]);
  batch.box('dock:portal', warm, [2.7, 0, -60.05], [3.3, 4.2, -59.3]);
  batch.box('dock:portal', warm, [-3.3, 3.6, -60.05], [3.3, 4.2, -59.3]);
  batch.box('dock:roofstrip', lampWarm, [-2.6, 3.52, -59.95], [2.6, 3.6, -59.4]);
  for (const sx of [-1, 1]) {
    batch.box('dock:fin', graphite, [sx * 9 - 0.4, 0, -60], [sx * 9 + 0.4, 10, -59.2]);
    batch.box('dock:finlamp', lampWarm, [sx * 9 - 0.12, 0.4, -59.22], [sx * 9 + 0.12, 9.6, -59.12]);
  }
  batch.box('dock:fascia', graphite, [Cn.x0, Cn.y, Cn.z1 - 0.3], [Cn.x1, Cn.y + 0.4, Cn.z1]);
  for (let x = Cn.x0; x <= Cn.x1 + 0.01; x += 4) batch.box('dock:mullion', graphite, [x - 0.08, Cn.y, Cn.z0], [x + 0.08, Cn.y + 0.3, Cn.z1]);
  batch.box('dock:glass', glassMat, [Cn.x0, Cn.y + 0.12, Cn.z0], [Cn.x1, Cn.y + 0.16, Cn.z1]);
  for (const x of [-6, -2, 2, 6]) batch.box('dock:downlight', lampWarm, [x - 0.5, Cn.y - 0.02, -56.5], [x + 0.5, Cn.y, -55.5]);
  batch.box('dock:signboard', graphite, [-5.2, Cn.y + 0.4, Cn.z1 - 0.15], [5.2, Cn.y + 1.7, Cn.z1 + 0.05]);
  signs.lit(dock.names.concourse, [0, Cn.y + 1.05, Cn.z1 + 0.06], [0, 0, 1], 10, 1.2, {sub: 'общий зал · контракты · магазин'});
  // The hall's ceiling lamps, seen through its glass front.
  for (let z = -86; z <= -64; z += 5.5) batch.box('dock:hallstrip', lampWarm, [-18, 3.92, z - 0.25], [18, 3.99, z + 0.25]);
  // The berth's number, big on the district's face over the canopy.
  signs.add((g, W, Hh) => { g.clearRect(0, 0, W, Hh); text(g, dock.number, W / 2, Hh * 0.56, Hh * 0.82, '#f4f6f8', 800); }, 512, 384, [0, 14.2, -59.35], [0, 0, 1], 12, 9);
  detail.add(signs.build('dock:signs'));

  // --- the update: the dispatcher's state into the lights
  animated.push(() => {
    U.uGreen.value = ATC.green;
    U.uChase.value = ATC.chase;
  });
  return {pad};
}

// ---------------------------------------------------------------- small shared shapes

let cylZ = null;
function unitCylZ() {
  return (cylZ ??= new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1).rotateX(Math.PI / 2));
}
function hazardStripes() {
  return cached('dock:hazard', () => canvasTexture(256, 32, (g) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#1d2024';
    for (let x = -32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.closePath(); g.fill(); }
  }));
}
function mergeList(list) {
  const acc = newAcc();
  const uv = [];
  for (const g of list) {
    const base = acc.pos.length / 3;
    acc.pos.push(...g.attributes.position.array);
    acc.nor.push(...g.attributes.normal.array);
    uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) acc.idx.push(i + base);
    g.dispose();
  }
  const g = accGeometry(acc);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
