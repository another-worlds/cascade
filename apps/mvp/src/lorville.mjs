// The city of the showcase (Alex, 2026-12-22: «больше похожим на город из Star
// Citizen», Lorville): what the place data cannot say as boxes — the gate's
// name, steam over the masses (they and the rift: masses.mjs), the metro train, the traffic over the roofs, people on the street, the lit
// billboards, the spaceport hall and the apartment where the day starts with
// its glass lift down to the street.
//
// Everything is clean: painted panels, warm concrete, graphite, brass; only
// lamps, signs and screens glow (no dirty metal, Alex 2026-12-18). Repeated
// things are merged or instanced, so the city stays within its draw calls.
// Our own names and designs; decided by the agent as Star Citizen does it,
// Лёша не смотрел.
import * as THREE from 'three';
import {C, cached, std, glow, canvasTexture, FONT, icon, placeUniforms, hash1, wallDecal, floorDecal} from './places.mjs';
import {buildMasses, buildRift} from './masses.mjs';
import {airUniform, HAZE_GLSL} from './game/haze.mjs';
import {buildKit} from './kit.mjs';
import {buildHangars} from './hangars.mjs';
import {makePeople} from './people.mjs';
import {buildLine} from './tram.mjs';

const TAU = Math.PI * 2;

// ---------- merged boxes with UVs in metres ----------

/**
 * Boxes merged into one geometry: each box has a centre, a size (along its
 * own x, y, z) and a yaw; UVs are in metres (u along the face, v up), so a
 * tiling texture keeps its scale on every face. Optional vertex colours.
 */
export class Merged {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.colored = false; }
  box(c, s, yaw = 0, color = null) {
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    // Local x → (ca, 0, −sa), local z → (sa, 0, ca) (three.js rotation.y).
    const X = [ca, 0, -sa], Z = [sa, 0, ca], Yv = [0, 1, 0];
    const h = [s[0] / 2, s[1] / 2, s[2] / 2];
    const faces = [
      [X, [-Z[0], 0, -Z[2]], Yv, h[0], h[2], h[1]], [[-X[0], 0, -X[2]], Z, Yv, h[0], h[2], h[1]],
      [Z, X, Yv, h[2], h[0], h[1]], [[-Z[0], 0, -Z[2]], [-X[0], 0, -X[2]], Yv, h[2], h[0], h[1]],
      [Yv, X, [-Z[0], 0, -Z[2]], h[1], h[0], h[2]], [[0, -1, 0], X, Z, h[1], h[0], h[2]],
    ];
    const col = color ? new THREE.Color(color) : null;
    if (col) this.colored = true;
    for (const [N, U, V, dn, du, dv] of faces) {
      const base = this.p.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const P = [c[0] + N[0] * dn + U[0] * du * a + V[0] * dv * b, c[1] + N[1] * dn + U[1] * du * a + V[1] * dv * b, c[2] + N[2] * dn + U[2] * du * a + V[2] * dv * b];
        this.p.push(...P); this.n.push(...N);
        if (Math.abs(N[1]) > 0.5) this.uv.push(P[0], P[2]);
        else this.uv.push(P[0] * U[0] + P[2] * U[2], P[1]);
        this.c.push(...(col ? [col.r, col.g, col.b] : [1, 1, 1]));
      }
      this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  /** An axis-aligned box from min to max. */
  aabb(min, max, color = null) { this.box([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], [max[0] - min[0], max[1] - min[1], max[2] - min[2]], 0, color); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.colored) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat, name) {
    if (!this.p.length) return null;
    const m = new THREE.Mesh(this.geometry(), mat);
    m.name = name;
    return m;
  }
}

// ---------- the gate's name ----------

function emblem(g, x, y, s, color) {
  // Our own mark: three falling steps (a cascade) in a ring.
  g.save(); g.translate(x, y); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.08;
  g.beginPath(); g.arc(0, 0, s * 0.46, 0, TAU); g.stroke();
  for (let i = 0; i < 3; i++) g.fillRect(-s * 0.3 + i * s * 0.16, -s * 0.22 + i * s * 0.16, s * 0.36, s * 0.09);
  g.restore();
}

/** The port's name over the opening of the megadock, on the side of the street. */
function buildGateName(d, group) {
  const tex = cached('tex:gate-name', () => canvasTexture(2048, 384, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    emblem(g, 200, H / 2, 300, '#ffe3b8');
    g.fillStyle = '#ffe3b8'; g.font = `800 260px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('КАСКАД', 440, H / 2 + 12);
  }));
  const mat = cached('mat:gate-name', () => new THREE.MeshBasicMaterial({map: tex, transparent: true, color: new THREE.Color(1.5, 1.25, 0.95), depthWrite: false}));
  const [x, y, z] = d.name, m = new THREE.Mesh(new THREE.PlaneGeometry(420, 420 * 384 / 2048), mat);
  m.position.set(x, y, z);
  m.rotation.y = -Math.PI / 2;
  m.name = 'city:gate-name';
  group.add(m);
}

// ---------- steam ----------

function buildSteam(list, group) {
  const K = 14;
  const n = list.length * K;
  if (!n) return;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const a0 = new Float32Array(n * 4), a1 = new Float32Array(n * 2);
  list.forEach(([x, y, z, s, type], i) => {
    for (let k = 0; k < K; k++) {
      const j = i * K + k;
      a0.set([x, y, z, s], j * 4);
      a1.set([type, (k + hash1(i * 13 + k) * 0.6) / K], j * 2);
    }
  });
  geo.setAttribute('aE', new THREE.InstancedBufferAttribute(a0, 4));
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(a1, 2));
  geo.instanceCount = n;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(800, 100, 0), 6000);
  const mat = new THREE.ShaderMaterial({
    uniforms: {uTime: placeUniforms.uTime, uDusk: placeUniforms.uDusk, uAir: airUniform},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aE; attribute vec2 aT;
      uniform float uTime;
      varying vec2 vQ; varying float vA; varying vec3 vP; varying vec3 vN; varying vec2 vT;
      void main() {
        float type = aT.x;
        float rate = type < 0.5 ? 0.09 : type < 1.5 ? 0.017 : 0.25;
        float rise = type < 0.5 ? 60.0 : type < 1.5 ? 210.0 : 5.0;
        float t = fract(uTime * rate + aT.y);
        float s = aE.w * (type < 1.5 ? (1.4 + 3.2 * t) : (1.0 + 1.6 * t));
        vec3 c = aE.xyz + vec3(0.0, rise * t, 0.0) + vec3(14.0, 0.0, 6.0) * t * t * (type < 0.5 ? 1.0 : type < 1.5 ? 9.0 : 0.1);
        c.x += sin(aT.y * 40.0 + uTime * 0.3) * aE.w * 0.4 * t;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float ang = aT.y * 6.2831 + uTime * 0.05;
        vec2 p = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * position.xy;
        mv.xy += p * s;
        vQ = position.xy * 2.0;
        vA = smoothstep(0.0, 0.06, t) * (1.0 - t) * (type < 1.5 ? 0.75 : 0.4);
        vT = vec2(t + aT.y * 17.0, type < 1.5 ? exp(-t * 9.0) : 0.0);
        // The puff's own round shape in the axes of the system, for the light on it.
        vN = (vec4(p * 2.0, 0.0, 0.0) * viewMatrix).xyz;
        vP = (vec4(mv.xyz, 0.0) * viewMatrix).xyz;
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${HAZE_GLSL}
      uniform float uDusk;
      varying vec2 vQ; varying float vA; varying vec3 vP; varying vec3 vN; varying vec2 vT;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 24634.63); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        #include <logdepthbuf_fragment>
        float r = dot(vQ, vQ);
        vec2 q = vQ * 1.7 + vT.x * vec2(3.0, 7.0);
        float n = 0.6 * n2(q) + 0.4 * n2(q * 2.7 + 5.0);
        float a = smoothstep(0.0, 0.5, exp(-r * 2.2) - 0.55 * (1.0 - n)) * vA;
        if (a < 0.004) discard;
        vec3 v = normalize(vP), nrm = normalize(vN - v * sqrt(max(1.0 - r, 0.02)) + 1e-4);
        float c = max(dot(v, uAir[1].xyz), 0.0);
        // The sun on its side and through its edge, the sky, the fire at its foot.
        vec3 col = vec3(0.115, 0.100, 0.088) * mix(1.0, 0.35, uDusk) * (0.75 + 0.5 * n)
          + vec3(0.55, 0.34, 0.17) * mix(1.0, 0.1, uDusk) * (0.55 * max(dot(nrm, uAir[1].xyz) * 0.6 + 0.4, 0.0) + 0.9 * pow(c, 6.0) * (1.0 - a))
          + vec3(1.0, 0.36, 0.09) * vT.y * 0.8;
        vec4 hz = airHaze(vP);
        gl_FragColor = vec4(col * hz.a + hz.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.name = 'city:steam';
  group.add(mesh);
}

// ---------- the metro train ----------

function buildMetro(d, group, animated) {
  const cars = 3, L = 16, gap = 1.2;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(L, 3.6, 3.4), std('train', 0xc9bba2, 0.45, 0.35), cars);
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(L - 2, 1.0, 3.5), glow('train-win', 0xffe0b0, 1.8), cars);
  const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(L - 0.6, 0.5, 2.8), std('train-roof', 0x2e3135, 0.5, 0.4), cars);
  const stripe = new THREE.InstancedMesh(new THREE.BoxGeometry(L + 0.02, 0.3, 3.45), glow('train-stripe', C.orange, 1.4), cars);
  for (const m of [body, win, roof, stripe]) { m.frustumCulled = false; m.name = 'city:train'; group.add(m); }
  const xA = d.stations[0][0] + 6 + (cars * (L + gap)) / 2, xB = d.stations[1][1] - 6 - (cars * (L + gap)) / 2;
  const span = xB - xA, v = 24, acc = 1.4, dwell = 12;
  const tAcc = v / acc, dAcc = v * v / (2 * acc);
  const tRun = 2 * tAcc + (span - 2 * dAcc) / v;
  const period = 2 * (tRun + dwell);
  const along = (t) => { // distance from the start of a run
    if (t < tAcc) return 0.5 * acc * t * t;
    if (t < tRun - tAcc) return dAcc + v * (t - tAcc);
    const r = tRun - t;
    return span - 0.5 * acc * r * r;
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  // The train for the sound (sound.mjs): its middle car in the city frame and its speed.
  const live = (group.userData.sound ??= {});
  live.train = {x: xA, y: d.y + 2.1, z: d.z, v: 0};
  let lastX = xA, lastT = 0;
  animated.push((t) => {
    const ph = (t + 7) % period;
    let x;
    if (ph < dwell) x = xA;
    else if (ph < dwell + tRun) x = xA + along(ph - dwell);
    else if (ph < 2 * dwell + tRun) x = xB;
    else x = xB - along(ph - 2 * dwell - tRun);
    if (t > lastT) live.train.v = (x - lastX) / (t - lastT);
    live.train.x = x; lastX = x; lastT = t;
    for (let i = 0; i < cars; i++) {
      const cxp = x + (i - (cars - 1) / 2) * (L + gap);
      p.set(cxp, d.y + 2.1, d.z); m4.compose(p, q, s1); body.setMatrixAt(i, m4);
      p.set(cxp, d.y + 2.5, d.z); m4.compose(p, q, s1); win.setMatrixAt(i, m4);
      p.set(cxp, d.y + 4.1, d.z); m4.compose(p, q, s1); roof.setMatrixAt(i, m4);
      p.set(cxp, d.y + 0.9, d.z); m4.compose(p, q, s1); stripe.setMatrixAt(i, m4);
    }
    for (const m of [body, win, roof, stripe]) m.instanceMatrix.needsUpdate = true;
  });
  // Station lights and rails on top of the beam.
  const rails = new Merged();
  for (const o of [-0.75, 0.75]) rails.aabb([d.x0, d.y, d.z + o - 0.08], [d.x1, d.y + 0.18, d.z + o + 0.08]);
  group.add(rails.mesh(std('rail-steel', 0x6d6a66, 0.35, 0.8), 'city:metro-rails'));
  const lights = new Merged();
  for (const [a, b] of d.stations) for (let x = a + 3; x < b; x += 6) lights.aabb([x - 1.2, d.y + 5.0, d.z - 6], [x + 1.2, d.y + 5.15, d.z - 5.4]);
  for (let x = d.x0 + 30; x < d.x1; x += 60) lights.aabb([x - 0.3, d.y - 1.6, d.z - 2.5], [x + 0.3, d.y - 1.45, d.z + 2.5]);
  group.add(lights.mesh(glow('metro-light', 0xffe6c0, 2.2), 'city:metro-lights'));
}

// ---------- traffic over the roofs ----------

function buildTraffic(d, group, animated) {
  const all = [];
  for (const ln of d.lanes) for (let i = 0; i < ln.n; i++) all.push({ln, a0: i / ln.n * TAU + hash1(i * 3 + ln.y) * 0.3, dy: (hash1(i + ln.r[0]) - 0.5) * 16, k: i});
  const n = all.length;
  const hull = new Merged();
  hull.box([0, 0, 0], [3.2, 1.3, 8.5], 0, 0xffffff);
  hull.box([0, 0.7, -0.8], [2.2, 0.8, 3.2], 0, 0x9aa4ad);
  hull.box([0, -0.2, 3.9], [3.6, 0.6, 1.2], 0, 0x333333);
  const body = new THREE.InstancedMesh(hull.geometry(), cached('mat:craft', () => new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.4})), n);
  const lg = new Merged();
  lg.box([0, -0.1, 4.45], [2.6, 0.35, 0.15], 0, 0xff3a2a);
  lg.box([0, -0.1, -4.3], [2.2, 0.3, 0.15], 0, 0xfff2d8);
  const lights = new THREE.InstancedMesh(lg.geometry(), cached('mat:craft-lights', () => new THREE.MeshBasicMaterial({color: new THREE.Color(7, 7, 7), vertexColors: true})), n);
  const pal = [0xd8d2c6, 0x3c4046, 0xb98a5e, 0xe8752a, 0x8d969e, 0xc9b28a];
  all.forEach((c, i) => body.setColorAt(i, new THREE.Color(pal[i % pal.length])));
  body.instanceColor.needsUpdate = true;
  for (const m of [body, lights]) { m.frustumCulled = false; m.name = 'city:traffic'; group.add(m); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
  // The cars' positions in the city frame for the sound (sound.mjs).
  const pos = new Float32Array(n * 3);
  (group.userData.sound ??= {}).traffic = {pos};
  animated.push((t) => {
    all.forEach((c, i) => {
      const {ln} = c;
      const rAvg = (ln.r[0] + ln.r[1]) / 2;
      const a = c.a0 + ln.v / rAvg * t;
      const x = ln.c[0] + ln.r[0] * Math.cos(a), z = ln.c[1] + ln.r[1] * Math.sin(a);
      const tx = -ln.r[0] * Math.sin(a) * Math.sign(ln.v), tz = ln.r[1] * Math.cos(a) * Math.sign(ln.v);
      p.set(x, ln.y + c.dy + Math.sin(t * 0.7 + c.k) * 1.5, z);
      e.set(0, Math.atan2(-tx, -tz), Math.sin(t * 0.5 + c.k) * 0.06);
      q.setFromEuler(e);
      m4.compose(p, q, s1);
      body.setMatrixAt(i, m4);
      lights.setMatrixAt(i, m4);
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    });
    body.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
  });
}

// ---------- people (clean low-poly silhouettes) ----------

// ---------- billboards (one atlas, one draw) ----------

/** Fill text at the largest size up to `size` px that fits `maxW`. */
function fit(g, text, x, y, maxW, size, weight = 800) {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  while (g.measureText(text).width > maxW && s > 8) { s *= 0.94; g.font = `${weight} ${s}px ${FONT}`; }
  g.fillText(text, x, y);
}

const BOARDS = {
  hab7: (g, W, H) => {
    g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, H - 12, W, 12);
    g.fillStyle = '#f4efe6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, 'ЖИЛОЙ БЛОК 7', W / 2, H * 0.47, W * 0.9, H * 0.55);
  },
  rings: (g, W, H) => {
    g.fillStyle = '#0f1a22'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4fb6e8'; g.beginPath(); g.ellipse(W * 0.12, H * 0.5, H * 0.34, H * 0.14, -0.3, 0, TAU); g.lineWidth = 12; g.strokeStyle = '#4fb6e8'; g.stroke();
    g.fillStyle = '#eaf6ff'; g.font = `800 ${H * 0.36}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('ЛЁД ПОЯСА', W * 0.25, H * 0.36);
    g.font = `600 ${H * 0.2}px ${FONT}`; g.fillStyle = '#9fd4ee'; g.fillText('чистая вода в каждый дом', W * 0.25, H * 0.72);
  },
  water: (g, W, H) => {
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b1d20'; g.font = `800 ${H * 0.2}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('ГРАНИТ', W * 0.08, H * 0.22);
    g.font = `800 ${H * 0.16}px ${FONT}`; g.fillText('ТЯЖМАШ', W * 0.08, H * 0.42);
    g.font = `600 ${H * 0.1}px ${FONT}`; g.fillText('краны · фермы · корпуса', W * 0.08, H * 0.64);
    g.fillRect(W * 0.08, H * 0.8, W * 0.6, H * 0.04);
  },
  cascade: (g, W, H) => {
    g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H);
    emblem(g, H * 0.55, H * 0.5, H * 0.75, '#ffd9a0');
    g.fillStyle = '#ffe9c8'; g.font = `800 ${H * 0.34}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('КАСКАД', H * 1.1, H * 0.38);
    g.font = `600 ${H * 0.17}px ${FONT}`; g.fillStyle = '#d9b98a'; g.fillText('мы строим этот город', H * 1.1, H * 0.74);
  },
  teasa: (g, W, H) => {
    g.fillStyle = '#121416'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f2b03c'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.fillStyle = '#ffd27a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, 'КОСМОПОРТ КАСКАД · ТЕРМИНАЛ 1', W / 2, H * 0.53, W * 0.9, H * 0.42);
  },
  vector: (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#1c2a33'); gr.addColorStop(1, '#0d1317');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7fe0ff'; g.beginPath(); g.moveTo(W * 0.05, H * 0.75); g.lineTo(W * 0.16, H * 0.25); g.lineTo(W * 0.19, H * 0.25); g.lineTo(W * 0.1, H * 0.75); g.fill();
    g.fillStyle = '#eaf6ff'; g.font = `800 ${H * 0.34}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('ВЕКТОР', W * 0.24, H * 0.38);
    g.font = `600 ${H * 0.16}px ${FONT}`; g.fillStyle = '#9fd4ee'; g.fillText('квантовые приводы · гарантия 5 лет', W * 0.24, H * 0.72);
  },
  granit: (g, W, H) => {
    g.fillStyle = '#efe6d6'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, W * 0.06, H);
    g.fillStyle = '#1b1d20'; g.font = `800 ${H * 0.3}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('СМЕНА 3 · 06:00', W * 0.1, H * 0.34);
    g.font = `600 ${H * 0.17}px ${FONT}`; g.fillText('заводы «Гранит» набирают сварщиков', W * 0.1, H * 0.7);
  },
  shift: (g, W, H) => {
    g.fillStyle = '#20252a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2c230'; g.font = `800 ${H * 0.28}px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('ГЛАВНАЯ СТАНЦИЯ', W * 0.06, H * 0.3);
    g.fillStyle = '#eaf6ff'; g.font = `600 ${H * 0.2}px ${FONT}`;
    g.fillText('405 км над вами · квант 30 с', W * 0.06, H * 0.62);
    g.fillStyle = '#9aa8b2'; g.font = `500 ${H * 0.14}px ${FONT}`; g.fillText('рейсы с Площадки 1', W * 0.06, H * 0.84);
  },
  pad: (g, W, H) => {
    g.fillStyle = '#121416'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2c230'; g.fillRect(0, H - 10, W, 10);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, 'ПЛОЩАДКА 1 · ВЫХОД К СУДАМ', W / 2, H * 0.48, W * 0.92, H * 0.5);
  },
  gate3: (g, W, H) => {
    g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, H - 18, W, 18);
    g.fillStyle = '#f4efe6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, 'ВОРОТА 3 · ПОРТ', W / 2, H * 0.47, W * 0.9, H * 0.55);
  },
};

function buildBillboards(list, group) {
  const W = 1024;
  const rows = list.map((b) => ({b, h: Math.round(W * b.h / b.w)}));
  const total = rows.reduce((s, r) => s + r.h + 8, 0);
  let y = 0;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = total;
  const g = cv.getContext('2d');
  // Every line of a board fits its width (shrunk if it would not).
  const fill = g.fillText.bind(g);
  g.fillText = (t, x, yy) => {
    const lim = g.textAlign === 'center' ? W * 0.94 : W - x - 24;
    const w = g.measureText(t).width;
    if (w > lim) { const m = g.font.match(/([\d.]+)px/); if (m) g.font = g.font.replace(m[0], `${(parseFloat(m[1]) * lim / w).toFixed(1)}px`); }
    fill(t, x, yy);
  };
  for (const r of rows) {
    g.save(); g.translate(0, y); g.beginPath(); g.rect(0, 0, W, r.h); g.clip();
    (BOARDS[r.b.id] ?? BOARDS.cascade)(g, W, r.h);
    g.restore();
    r.v0 = y; y += r.h + 8;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pos = [], uv = [], idx = [];
  const frame = new Merged();
  for (const r of rows) {
    const {pos: c, facing: f, w, h} = r.b;
    const right = [f[2], 0, -f[0]];
    const base = pos.length / 3;
    const o = [c[0] + f[0] * 0.05, c[1], c[2] + f[2] * 0.05];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(o[0] + right[0] * a * w / 2, o[1] + b * h / 2, o[2] + right[2] * a * w / 2);
    const v0 = 1 - r.v0 / total, v1 = 1 - (r.v0 + r.h) / total;
    uv.push(0, v1, 1, v1, 1, v0, 0, v0);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    frame.box([c[0] - f[0] * 0.25, c[1], c[2] - f[2] * 0.25], [Math.abs(right[0]) * (w + 0.6) + Math.abs(f[0]) * 0.5, h + 0.6, Math.abs(right[2]) * (w + 0.6) + Math.abs(f[2]) * 0.5]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(1.25, 1.25, 1.25), side: THREE.DoubleSide}));
  mesh.name = 'city:billboards';
  group.add(mesh);
  group.add(frame.mesh(std('graphite', C.graphite, 0.45, 0.4), 'city:billboard-frames'));
}

// ---------- the words on the walls of the walk ----------

const SIGN = {
  // background, letters, the smaller line, a frame
  box: ['#14181b', '#f4f6f8', '#f2b03c', '#e8752a'],
  shop: ['#15110d', '#ffd49a', '#c99c68', '#e8752a'], food: ['#d9541c', '#fff3df', '#ffe0bd', null], place: ['#111417', '#f4f6f8', '#f2b03c', '#f2b03c'],
  house: ['#16191c', '#f4efe6', '#f2b03c', '#e8752a'], door: ['#1c4f55', '#f1f6f5', '#bfe0dd', null], warn: ['#f2b929', '#17130a', '#3a2f10', '#17130a'],
  cross: ['#0f3d2e', '#d9fff0', '#8fe0c0', '#5fd3a0'], number: [null, '#eee6d8', '#eee6d8', null], wall: [null, '#e6ddcc', '#e6ddcc', null],
};

/** Words of light (stage 11): the colour of the letters. */
const NEON = {npink: '#ff5c9e', ncyan: '#6fe4ff', namber: '#ffb060', ngreen: '#7dffb0', nblue: '#8ea2ff'};
for (const [k, c] of Object.entries(NEON)) SIGN[k] = ['#07080d', c, '#f4f6f8', null, c];

/** Every sign of the walk on one picture: the lit plates in one mesh, the painted letters in another, neon in a third. */
function buildSigns(list, y0, group) {
  const W = 2048, PX = 170, at = [];
  let x = 0, y = 0, row = 0;
  for (const s of [...list].sort((a, b) => b.h / b.w - a.h / a.w)) {
    const k = Math.min(PX, 1000 / s.w, 1000 / s.h), w = Math.round(s.w * k), h = Math.round(s.h * k);
    if (x + w > W) { x = 0; y += row + 4; row = 0; }
    at.push({s, x, y, w, h});
    x += w + 4; row = Math.max(row, h);
  }
  const H = y + row;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  for (const {s, x, y, w, h} of at) {
    const [bg, ink, small, frame, neon] = SIGN[s.style] ?? SIGN.shop;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (frame) { g.fillStyle = frame; g.fillRect(0, h * 0.94, w, h * 0.06); g.fillRect(0, 0, Math.max(3, h * 0.05), h); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = (t, size, yy, color, weight) => {
      g.fillStyle = color;
      g.font = `${weight} ${size}px ${FONT}`;
      const m = g.measureText(t).width;
      if (m > w * 0.92) g.font = `${weight} ${size * w * 0.92 / m}px ${FONT}`;
      if (neon && color === ink) { g.shadowColor = neon; g.shadowBlur = size * 0.32; g.fillText(t, w / 2, yy); g.shadowBlur = size * 0.12; g.fillText(t, w / 2, yy); g.shadowBlur = 0; g.globalAlpha = 0.55; g.fillStyle = '#ffffff'; }
      g.fillText(t, w / 2, yy); g.globalAlpha = 1;
    };
    if (neon) { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0a0c14'); f.addColorStop(1, `${neon}2c`); g.fillStyle = f; g.fillRect(0, 0, w, h); }
    if (s.tall) {
      const n = s.text.length, step = Math.min(w * 1.06, h * 0.94 / n);
      [...s.text].forEach((q, i) => text(q, step * 0.94, h / 2 + (i - (n - 1) / 2) * step, ink, 800));
      g.strokeStyle = neon ?? ink; g.lineWidth = Math.max(2, w * 0.03); g.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
      g.restore();
      continue;
    }
    text(s.text, h * (s.sub ? 0.46 : 0.62), h * (s.sub ? 0.36 : 0.5), ink, 800);
    if (s.sub) text(s.sub, h * 0.24, h * 0.76, small, 600);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = (some, mat, name) => {
    const pos = [], uv = [], idx = [];
    for (const {s, x, y, w, h} of at.filter(({s}) => some(SIGN[s.style] ?? SIGN.shop))) {
      const f = s.facing, r = [f[2], 0, -f[0]], b = pos.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(s.pos[0] + f[0] * 0.012 + r[0] * i * s.w / 2, y0 + s.pos[1] + j * s.h / 2, s.pos[2] + f[2] * 0.012 + r[2] * i * s.w / 2);
      const u0 = x / W, u1 = (x + w) / W, v1 = 1 - y / H, v0 = 1 - (y + h) / H;
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = name; m.userData.keep = true;
    group.add(m);
  };
  mesh(([bg, , , , neon]) => bg && !neon, new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(1.15, 1.15, 1.15)}), 'city:signs');
  mesh(([, , , , neon]) => neon, new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.3, 2.3, 2.3)}), 'city:neon');
  mesh(([bg]) => !bg, new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), 'city:letters');
}

// ---------- the apartment, the corridor, the lobby, the lift ----------

function screenNews() {
  return canvasTexture(1280, 720, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#13202a'); gr.addColorStop(1, '#0a1117');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, 8);
    emblem(g, 70, 64, 76, '#ffd9a0');
    g.fillStyle = '#ffe9c8'; g.font = `800 46px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('КАСКАД · ВЕСТИ', 128, 62);
    g.fillStyle = '#9fb7c4'; g.font = `600 40px ${FONT}`; g.textAlign = 'right'; g.fillText('07:40 · смена 3', W - 40, 62); g.textAlign = 'left';
    const news = ['Ледовозы пояса: в город +4 % воды', 'Квантовый коридор к станции открыт', 'Заводы «Гранит» идут на полную смену', 'Ветер с карьера, видимость 6 км'];
    news.forEach((t, i) => { g.fillStyle = '#eaf6ff'; g.font = `500 40px ${FONT}`; g.fillText('•  ' + t, 48, 170 + i * 66); });
    g.fillStyle = 'rgba(232,117,42,0.16)'; g.fillRect(40, 452, W - 80, 228);
    g.strokeStyle = '#e8752a'; g.lineWidth = 4; g.strokeRect(40, 452, W - 80, 228);
    icon(g, 'contracts', 112, 566, 96, '#ffd9a0');
    g.fillStyle = '#ffd9a0'; g.font = `700 38px ${FONT}`; g.fillText('КОНТРАКТ ДНЯ', 190, 500);
    g.fillStyle = '#ffffff'; g.font = `700 48px ${FONT}`; g.fillText('Доставка на Главную станцию', 190, 562);
    g.fillStyle = '#cfe2ec'; g.font = `500 38px ${FONT}`; g.fillText('Терминал 1 · Площадка 1 · лифт вниз', 190, 628);
  });
}

/**
 * The flat, its corridor and the lift: rooms of models/home.json lit in
 * Blender (kit.mjs). Here are the things that move or are drawn by the page:
 * the doors, the car, the cup, the lights that change, the screens.
 */
function buildApartment(h, group, detail, anchors) {
  const FY = h.fy, L = h.lift, Y = L.floors[0], [cx0, cz0, cx1, cz1] = L.car;
  const kit = buildKit('home', group, {at: [0, FY, 0]});
  const part = (name) => kit.rooms.find((r) => r.name === name);
  /** A part of the kit that moves with `parent`: its geometry stays in the flat's metres. */
  const take = (name, parent) => {
    const r = part(name);
    r.moved = true;
    r.mesh.visible = true;
    r.mesh.userData.keep = true;
    parent.add(r.mesh);
    return r.mesh;
  };
  const upper = new THREE.Group();
  upper.name = 'home-upper';
  upper.userData.keep = true;
  detail.add(upper);
  buildSigns(kit.signs, FY, upper);
  const glow = (r, g, b, w, hh, d, p, to = upper) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b)}));
    m.position.set(...p);
    m.userData.keep = true;
    to.add(m);
    return m;
  };
  // The coffee machine's light and the cup (shown once the coffee is made).
  const coffeeLight = glow(2.2, 0.9, 0.25, 0.05, 0.03, 0.01, [h.coffee[0] + 0.09, h.coffee[1] + 0.33, h.coffee[2] + 0.222]);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.09, 24), std('apt-cup', 0xf4efe6, 0.3, 0));
  cup.position.set(h.cup[0], h.cup[1] + 0.045, h.cup[2]);
  cup.visible = false; cup.userData.keep = true;
  upper.add(cup);
  // The screen over the desk: the day's news and the contract of the day. The picture by the window.
  const scr = h.screen;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scr.w, scr.h), new THREE.MeshBasicMaterial({map: screenNews(), toneMapped: false}));
  screen.position.set(...scr.pos);
  screen.rotation.y = Math.PI;
  screen.userData.keep = true;
  upper.add(screen);
  const pic = cached('tex:apt-pic', () => canvasTexture(768, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e9a35a'); gr.addColorStop(0.55, '#c8693a'); gr.addColorStop(1, '#3b2a22');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f6e2c0'; g.beginPath(); g.arc(W * 0.7, H * 0.3, 52, 0, TAU); g.fill();
    for (const [c, k, y] of [['#9a5636', 0.6, 0.6], ['#5b3626', 0.8, 0.7], ['#2b1d18', 1, 0.84]]) {
      g.fillStyle = c;
      for (let n = 0; n < 16; n++) { const w = 26 + ((n * 53) % 40) * k, x = ((n * 131) % 100) / 100 * W, hh = (50 + ((n * 71) % 120)) * k; g.fillRect(x, H * y - hh, w, H); }
    }
    g.fillStyle = '#2b1d18'; g.fillRect(W * 0.44, H * 0.18, 54, H);
    g.fillStyle = '#f3dcb6'; g.font = `800 54px ${FONT}`; g.textAlign = 'center'; g.fillText('КАСКАД', W / 2, H - 28);
  }));
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.78), new THREE.MeshBasicMaterial({map: pic, color: new THREE.Color(0.5, 0.48, 0.45)}));
  picture.position.set(64.35, FY + 1.71, scr.pos[2] + 0.112);
  picture.rotation.y = Math.PI;
  picture.userData.keep = true;
  upper.add(picture);
  // The door: its leaf slides into the wall. The place's x of its middle is 0 in its group.
  const dr = h.door, aptDoor = new THREE.Group(), mid = (dr.min[0] + dr.max[0]) / 2;
  aptDoor.position.set(mid, FY, 0);
  take('door', aptDoor).position.set(-mid, 0, 0);
  upper.add(aptDoor);
  const panelLight = glow(0.4, 2.0, 1.0, 0.1, 0.1, 0.012, [dr.panel[0], dr.panel[1] + 0.06, dr.panel[2] + 0.004]);
  glow(0.25, 0.5, 0.6, 0.14, 0.09, 0.01, [dr.panel[0], dr.panel[1] - 0.09, dr.panel[2] + 0.004]);

  // --- the lift: guide rails up the tower's face, the car with its glass ---
  const top = L.floors[1] + 6;
  const rails = new Merged();
  for (const z of [L.rails[1], L.rails[3] - 0.4]) {
    rails.aabb([L.rails[0], Y - 0.5, z], [L.rails[2], top, z + 0.12]);
    rails.aabb([L.rails[0], Y - 0.5, z + 0.28], [L.rails[2], top, z + 0.4]);
    rails.aabb([L.rails[0] + 0.3, Y - 0.5, z + 0.12], [L.rails[0] + 0.5, top, z + 0.28]);
    for (let y = Y + 10; y < top; y += 5) rails.aabb([L.pass[2], y, z + 0.05], [L.rails[0], y + 0.3, z + 0.35]);
  }
  rails.aabb([L.pass[2], top, L.rails[1]], [cx1 + 0.3, top + 1.2, L.rails[3]]);
  for (const z of [cz0 + 1.05, cz1 - 1.05]) for (const x of [cx0 + 1.32, cx0 + 1.88]) rails.aabb([x - 0.015, L.floors[1] + 3.2, z - 0.015], [x + 0.015, top, z + 0.015]);
  detail.add(rails.mesh(std('lift-rail', 0x3a3c40, 0.4, 0.6), 'city:lift-rails'));
  const car = new THREE.Group();
  car.name = 'city:lift-car';
  take('car', car);
  const cw = cx1 - cx0, cd = cz1 - cz0, glassM = new Merged();
  glassM.aabb([cw - 0.04, 0.5, 0.12], [cw - 0.02, 2.5, cd - 0.12]);
  glassM.aabb([0.12, 0.5, 0.02], [cw - 0.12, 2.5, 0.04]);
  glassM.aabb([0.12, 0.5, cd - 0.04], [cw - 0.12, 2.5, cd - 0.02]);
  const glassMesh = glassM.mesh(cached('mat:liftglass', () => new THREE.MeshStandardMaterial({color: 0xb9d4e4, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false})), 'city:lift-glass');
  glassMesh.position.set(cx0, 0, cz0);
  glassMesh.renderOrder = 3;
  // The car's panel: where it goes, on its post by the north side.
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 192;
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const pmesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshBasicMaterial({map: ptex, toneMapped: false}));
  pmesh.position.set(cx0 + 0.6, 1.4, cz0 + 0.118);
  car.add(glassMesh, pmesh);
  // Its lamp rides with it.
  const lamp = kit.lights.find((l) => l.position.x > L.pass[2]);
  if (lamp) car.add(lamp);
  group.add(car);
  // The leaves: two of the car, two of the shaft at each floor. The kit made them where they stand open.
  const leafOf = (name, parent, s, way, y = 0) => {
    const m = take(name, parent);
    m.position.set(0, y, 0);
    Object.assign(m.userData, {s, way, z0: -s * way});
    return m;
  };
  const carDoors = [['n', -1], ['s', 1]].flatMap(([n, s]) => [leafOf(`car-leaf-${n}`, car, s, 0.84), leafOf(`car-far-leaf-${n}`, car, s, 0.2)]);
  const shaftDoors = L.floors.map((fy, i) => ['n', 's'].map((n, k) => {
    if (i === 1) return leafOf(`shaft-leaf-${n}`, detail, k ? 1 : -1, 1.24, fy);
    const m = new THREE.Mesh(part(`shaft-leaf-${n}`).mesh.geometry, kit.material);
    m.position.y = fy;
    m.userData = {s: k ? 1 : -1, way: 1.24, z0: k ? -1.24 : 1.24, keep: true, noCast: true};
    detail.add(m);
    return m;
  }));
  // A call panel beside each shaft door.
  for (const fy of L.floors) {
    glow(0.02, 0.022, 0.024, 0.05, 0.34, 0.2, [L.pass[0] - 0.03, fy + 1.25, L.pass[1] - 0.25], detail);
    glow(2.0, 1.4, 0.5, 0.02, 0.09, 0.09, [L.pass[0] - 0.06, fy + 1.3, L.pass[1] - 0.25], detail);
  }
  anchors.kits.push(kit);
  anchors.home = {
    car, carDoors, shaftDoors, aptDoor, cup, coffeeLight, panelLight,
    liftPanel: {canvas: pc, tex: ptex},
    upper, upperAt: [60, FY, -72],
  };
}

// ---------- the street: lamps, vents ----------

export function lvLamp(batch, x, y, z, h, side = 1) {
  batch.box('lvpole', std('lvpole', 0x34373b, 0.4, 0.6), [x - 0.09, y, z - 0.09], [x + 0.09, y + h, z + 0.09]);
  batch.box('lvpole', std('lvpole', 0x34373b, 0.4, 0.6), [x - 0.06, y + h - 0.1, z - 0.06 + Math.min(0, side * 1.4)], [x + 0.06, y + h, z + 0.06 + Math.max(0, side * 1.4)]);
  batch.box('lvhead', glow('lvhead', 0xffb866, 2.8), [x - 0.32, y + h - 0.26, z + side * 1.4 - 0.22], [x + 0.32, y + h - 0.1, z + side * 1.4 + 0.22]);
  batch.box('lvbase', std('warm', C.warm, 0.35, 0.8), [x - 0.18, y, z - 0.18], [x + 0.18, y + 0.5, z + 0.18]);
}

// ---------- a place's walk: its kit, the words on its walls, its people ----------

/** The decor entries «kit» and «people» of a place; `anchors.kits` collects the kits (the kit first: the people take its light). */
export function buildWalk(d, group, detail, animated, anchors) {
  anchors.kits ??= [];
  // What stands in the station's ring is drawn only from inside it (view.mjs).
  if (d.ring === 'in') { const g = new THREE.Group(); g.name = `ring:${d.kind}`; g.userData = {keep: true, ring: 'in'}; g.visible = false; group.add(g); group = detail = g; }
  if (d.kind === 'line' && d.ring) anchors.line = buildLine(d, group, anchors.kits.filter((k) => k.name === 'halt'), anchors.ring);
  if (d.kind === 'kit') {
    const at = d.at ?? [0, d.y, 0];
    const kit = buildKit(d.name, group, {at, rooms: d.name === 'quarter' ? 0.5 : 1, hole: d.hole ?? null});
    anchors.kits.push(kit);
    // A kit that stands in many places: what this one goes without, and its own words.
    for (const r of kit.rooms) if (d.hide?.includes(r.name)) { r.moved = true; r.mesh.visible = false; }
    const say = (t) => t?.replace(/\{(\w+)\}/g, (_, k) => d.words?.[k] ?? '');
    buildSigns(kit.signs.map((s) => ({...s, text: say(s.text), sub: say(s.sub), pos: [s.pos[0] + at[0], s.pos[1], s.pos[2] + at[2]]})), at[1], detail);
  }
  if (d.kind === 'people') {
    const people = makePeople(d, group, {y: d.y, light: d.at ? anchors.kits.find((k) => d.at.every((v, i) => v === k.root.position.getComponent(i)))?.light : anchors.kits.find((k) => k.name === d.kit)?.light});
    animated.push((t, eye) => people.update(t, eye));
  }
}

// ---------- the city's extras ----------

/** Everything of the Lorville look that is not a box of the place data. */
export function buildLorville(place, group, batch, detailBatch, colliders, detail, animated, anchors) {
  anchors.kits = [];
  const shafts = place.holes ?? [];
  for (let d of place.decor ?? []) {
    // A bay over a lift goes without the middle of its floor, the technical passage without a piece of its wall (hangars.mjs).
    if (d.kind === 'kit' && shafts.length && (d.name === 'bay' || d.name === 'hub')) d = {...d, hole: floorHole(d, shafts)};
    if (d.kind === 'gate') buildGateName(d, group);
    if (d.kind === 'rift') buildRift(place, d, group);
    if (d.kind === 'masses') buildMasses(d, group, {curved: true, depth: true});
    if (d.kind === 'steam') buildSteam(d.list, group);
    if (d.kind === 'metro') buildMetro(d, group, animated);
    if (d.kind === 'line') anchors.line = buildLine(d, group, anchors.kits.filter((k) => k.name === 'stop'));
    if (d.kind === 'traffic') buildTraffic(d, group, animated);
    if (d.kind === 'billboards') buildBillboards(d.list, group);
    buildWalk(d, group, detail, animated, anchors);
    if (d.kind === 'apartment') buildApartment(d, group, detail, anchors);
  }
  if (shafts.length) buildHangars(place, group, anchors, buildSigns);
}

/** What a kit goes without for the lifts of the hangars, in its own metres. */
function floorHole(d, shafts) {
  const at = d.at ?? [0, d.y, 0];
  if (d.name === 'hub') { const w = shafts.at(-1); return [[w[0] + 0.3, 0.012, w[1] - 1.9], [w[2] - 0.3, 2.62, w[1] + 0.3]]; }
  const h = shafts.find((q) => Math.abs((q[0] + q[2]) / 2 - at[0]) < 1 && q[2] - q[0] > 10);
  return h ? [[h[0] - at[0], -1.5, h[1] - at[2]], [h[2] - at[0], 0.35, h[3] - at[2]]] : null;
}
