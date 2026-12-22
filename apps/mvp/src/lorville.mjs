// The city of the showcase (Alex, 2026-12-22: «больше похожим на город из Star
// Citizen», Lorville): what the place data cannot say as boxes — the wall
// round the city, the giant tower's lights and name, steam over the plants,
// the metro train, the traffic over the roofs, people on the street, the lit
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

/** A tiling texture of clean concrete panels: `size` metres per repeat. */
function panelTexture(key, {size = 24, base = '#8f8371', seamU = 12, seamV = 6, band = null, tone = 0.06}) {
  return cached('tex:panel:' + key, () => {
    const t = canvasTexture(512, 512, (g, W, H) => {
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      const px = W / size;
      // Per-panel tone (a few per cent), so big masses read as built, not flat.
      for (let y = 0; y < size; y += seamV) for (let x = 0; x < size; x += seamU) {
        const k = hash1(x * 3.1 + y * 7.7 + size) - 0.5;
        g.fillStyle = k > 0 ? `rgba(255,248,235,${tone * k * 2})` : `rgba(20,16,12,${-tone * k * 2})`;
        g.fillRect(x * px, y * px, seamU * px, seamV * px);
      }
      g.fillStyle = 'rgba(30,26,22,0.55)';
      for (let x = 0; x <= size; x += seamU) g.fillRect(x * px - 1, 0, 2, H);
      for (let y = 0; y <= size; y += seamV) g.fillRect(0, y * px - 1, W, 2);
      if (band) { g.fillStyle = band.color; g.fillRect(0, (size - band.at - band.h) * px, W, band.h * px); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / size, 1 / size);
    return t;
  });
}

/** A light cone (a floodlight's beam): additive, brightest at the lamp. */
function beamMaterial(color = 0xffe2b0, k = 0.12) {
  return cached('mat:beam:' + color + ':' + k, () => new THREE.ShaderMaterial({
    uniforms: {uColor: {value: new THREE.Color(color)}, uK: {value: k}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        vT = 1.0 - uv.y;
        vec4 mv = modelViewMatrix * (instanceMatrix * vec4(position, 1.0));
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor; uniform float uK;
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <logdepthbuf_fragment>
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float a = uK * edge * (1.0 - vT) * (1.0 - vT);
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  }));
}

/** Instanced beams: list of {from: [x,y,z], dir: [x,y,z] unit, len, r}. */
function beams(list, color, k) {
  if (!list.length) return null;
  const geo = new THREE.ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, beamMaterial(color, k), list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, -1, 0);
  list.forEach((b, i) => {
    q.setFromUnitVectors(up, new THREE.Vector3(...b.dir).normalize());
    m4.compose(new THREE.Vector3(...b.from), q, new THREE.Vector3(b.r, b.len, b.r));
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.renderOrder = 6;
  mesh.name = 'city:beams';
  return mesh;
}

// ---------- the wall ----------

function buildWall(d, group, navOut) {
  const conc = new Merged(), cap = new Merged(), lit = new Merged(), lamp = new Merged();
  const cx = d.cx ?? 1250, cz = d.cz ?? 0;
  const Y = d.y;
  const beamList = [];
  for (const [x0, z0, x1, z1, y0, y1, land] of d.segs) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    const yaw = -Math.atan2(dz, dx);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    // Inward: the side of the centre line the city is on.
    let nx = -dz / L, nz = dx / L;
    if ((cx - mx) * nx + (cz - mz) * nz < 0) { nx = -nx; nz = -nz; }
    const yb = land ? Y - 8 : y0;
    conc.box([mx, (yb + y1) / 2, mz], [L + 0.4, y1 - yb, d.t], yaw);
    if (land) {
      conc.box([mx, (Y - 8 + d.baseH) / 2, mz], [L + 0.4, d.baseH - Y + 8, d.base], yaw);
      conc.box([mx, (Y - 8 + d.baseH + 16) / 2, mz], [L + 0.4, d.baseH + 16 - Y + 8, (d.base + d.t) / 2], yaw);
    } else {
      // The underside of a water or road gate's lintel: a lit edge.
      lit.box([mx, y0 - 0.4, mz], [L + 0.4, 0.8, d.t - 4], yaw);
    }
    cap.box([mx, y1 + 2, mz], [L + 0.6, 4, d.t + 2], yaw);
    // Light bands on both faces.
    for (const s of [1, -1]) {
      for (const hh of s > 0 ? [70, 135] : [135]) {
        if (Y + hh < y0 + 2) continue;
        lit.box([mx + nx * s * (d.t / 2 + 0.3), Y + hh, mz + nz * s * (d.t / 2 + 0.3)], [L + 0.4, 1.1, 0.6], yaw);
      }
    }
  }
  let k = 0;
  for (const [x, z, ang, corner] of d.towers) {
    const w = corner ? 46 : 36, top = d.h + (corner ? 34 : 20);
    const yaw = -ang;
    conc.box([x, (Y - 8 + top) / 2, z], [w, top - Y + 8, w], yaw);
    cap.box([x, top + 2.5, z], [w + 2, 5, w + 2], yaw);
    // Vertical slots of light on the inward face; a floodlight at the top.
    let nx = -Math.sin(ang), nz = Math.cos(ang);
    if ((cx - x) * nx + (cz - z) * nz < 0) { nx = -nx; nz = -nz; }
    const fx = x + nx * (w / 2 + 0.4), fz = z + nz * (w / 2 + 0.4);
    lit.box([fx, (Y + 30 + top - 20) / 2, fz], [2, top - 20 - Y - 30, 0.8], yaw);
    lamp.box([x + nx * (w / 2 + 1.2), top - 6, z + nz * (w / 2 + 1.2)], [w * 0.5, 2.4, 1.6], yaw);
    navOut.push([x, top + 6, z, corner ? 2 : 0, (k * 0.37) % 1]);
    if (k++ % 2 === 0) {
      const dir = new THREE.Vector3(nx, -0.62, nz).normalize();
      beamList.push({from: [x + nx * (w / 2 + 2), top - 6, z + nz * (w / 2 + 2)], dir: dir.toArray(), len: 230, r: 34});
    }
  }
  // Road gates: a lit frame and the gate's number on both faces.
  for (const [i, gt] of d.gates.entries()) {
    const [gx, gz] = gt.at;
    const yaw = 0;
    for (const s of [-1, 1]) {
      lit.box([gx - 46, Y + 30, gz + s * (d.t / 2 + 0.5)], [1.4, 60, 0.8], yaw);
      lit.box([gx + 46, Y + 30, gz + s * (d.t / 2 + 0.5)], [1.4, 60, 0.8], yaw);
      const tex = cached('tex:gate:' + i, () => canvasTexture(1024, 256, (g, W, H) => {
        g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#e8752a'; g.fillRect(0, H - 22, W, 22);
        g.fillStyle = '#f4efe6'; g.font = `800 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(`ВОРОТА ${i === 0 ? 2 : 4}`, W / 2, H / 2 - 8);
      }));
      group.add(wallDecal(tex, [gx, Y + 100, gz + s * (d.t / 2 + 0.6)], [0, 0, s], 60, 15, {emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 1.1}));
    }
  }
  const concMat = cached('mat:wall', () => new THREE.MeshStandardMaterial({map: panelTexture('wall', {size: 24, base: '#8a7c68', seamU: 12, seamV: 6, tone: 0.08, band: {at: 20, h: 1.2, color: 'rgba(40,34,28,0.5)'}}), roughness: 0.86, metalness: 0.02}));
  const capMat = std('wallcap', 0x3a3a3c, 0.6, 0.3);
  for (const [m, mat, name] of [[conc, concMat, 'city:wall'], [cap, capMat, 'city:wall-cap'], [lit, glow('wall-lit', 0xffb25a, 2.2), 'city:wall-lights'], [lamp, glow('floodlamp', 0xfff1d0, 4), 'city:wall-lamps']]) {
    const mesh = m.mesh(mat, name);
    if (mesh) group.add(mesh);
  }
  const b = beams(beamList, 0xffe6bf, 0.1);
  if (b) group.add(b);
}

// ---------- the giant tower ----------

function emblem(g, x, y, s, color) {
  // Our own mark: three falling steps (a cascade) in a ring.
  g.save(); g.translate(x, y); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.08;
  g.beginPath(); g.arc(0, 0, s * 0.46, 0, TAU); g.stroke();
  for (let i = 0; i < 3; i++) g.fillRect(-s * 0.3 + i * s * 0.16, -s * 0.22 + i * s * 0.16, s * 0.36, s * 0.09);
  g.restore();
}

function buildHQ(d, group, navOut) {
  const lit = new Merged(), warm = new Merged();
  for (const [hw, top] of d.tiers) {
    // A lit band under each set-back.
    for (const s of [-1, 1]) {
      lit.box([d.x, top - 3, d.z + s * (hw + 0.5)], [2 * hw + 1, 2.2, 1], 0);
      lit.box([d.x + s * (hw + 0.5), top - 3, d.z], [1, 2.2, 2 * hw + 1], 0);
    }
  }
  // The pylons: lit edges up their outer corners, red lights on top.
  const [[ph, ptop], [qh, qtop]] = d.pylons ?? [[92, 688], [56, 882]];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = d.x + sx * ph, pz = d.z + sz * ph;
    warm.box([px + sx * 26.4, (d.tiers[0][1] + ptop - 28) / 2, pz + sz * 26.4], [1.2, ptop - 28 - d.tiers[0][1], 1.2], 0);
    lit.box([px, ptop - 30, pz + sz * 26.5], [52, 2, 1], 0);
    lit.box([px + sx * 26.5, ptop - 30, pz], [1, 2, 52], 0);
    navOut.push([px, ptop + 2, pz, 0, (sx + sz + 4) * 0.13]);
    const qx = d.x + sx * qh, qz = d.z + sz * qh;
    warm.box([qx + sx * 12.4, (d.tiers[2][1] + qtop) / 2, qz + sz * 12.4], [0.8, qtop - d.tiers[2][1], 0.8], 0);
    navOut.push([qx, qtop + 2, qz, 0, (sx + sz + 4) * 0.21]);
  }
  navOut.push([d.x, d.spire + 3, d.z, 2, 0], [d.x, d.spire - 40, d.z, 0, 0.3]);
  // Lit offices in groups, one storey high: they read from the far side of the
  // city, where the façade's own windows melt into one tone.
  const offices = new Merged();
  const [[, y0], [sh, y1], [uh, y2]] = d.tiers;
  for (const [hw, from, to] of [[sh, y0, y1], [uh, y1, y2]]) {
    for (let y = from + 9, row = 0; y < to - 8; y += 8.4, row++) for (let f = 0; f < 4; f++) {
      const len = hw === sh ? 62 : 58;
      for (const half of [-1, 1]) for (let u = 12; u < len; u += 7) {
        const k = hash1(u * 1.7 + row * 13.1 + f * 57.3 + half * 5.9 + hw), g = hash1(Math.floor(u / 21) * 3.3 + Math.floor(row / 3) * 7.1 + f * 19.7 + half * 2.3);
        if (k > (g > 0.62 ? 0.72 : 0.1)) continue;
        const w = 5.6, at = half * u, out = hw + 0.35;
        const p = [[d.x + at, y, d.z + out], [d.x + at, y, d.z - out], [d.x + out, y, d.z + at], [d.x - out, y, d.z + at]][f];
        offices.box(p, f < 2 ? [w, 2.6, 0.3] : [0.3, 2.6, w], 0);
      }
    }
  }
  group.add(offices.mesh(glow('hq-offices', 0xffc27a, 1.5), 'city:hq-offices'));
  group.add(lit.mesh(glow('hq-band', 0xffc070, 2.6), 'city:hq-bands'));
  group.add(warm.mesh(glow('hq-corner', 0xffe7c4, 1.8), 'city:hq-corners'));
  // The name on four faces of the crown.
  const tier = d.tiers.find(([, top]) => top > d.sign.y + d.sign.h / 2) ?? d.tiers[d.tiers.length - 1];
  const hw = tier[0];
  const tex = cached('tex:hq-name', () => canvasTexture(2048, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    emblem(g, 260, H / 2, 380, '#ffe3b8');
    g.fillStyle = '#ffe3b8'; g.font = `800 300px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('КАСКАД', 520, H / 2 + 14);
  }));
  const mat = cached('mat:hq-name', () => new THREE.MeshBasicMaterial({map: tex, transparent: true, color: new THREE.Color(1.6, 1.35, 1.05), depthWrite: false}));
  const w = hw * 1.7, h = w / 4;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(d.x + nx * (hw + 1.2), d.sign.y, d.z + nz * (hw + 1.2));
    m.rotation.y = Math.atan2(nx, nz);
    m.name = 'city:hq-name';
    group.add(m);
  }
  // Floodlights up the faces from the podium's roof.
  const list = [];
  const base = d.tiers[0];
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const o of [-0.4, 0.4]) {
    const px = d.x + nx * 100 + (nz !== 0 ? o * 92 : 0), pz = d.z + nz * 100 + (nx !== 0 ? o * 92 : 0);
    list.push({from: [px, base[1] + 2, pz], dir: new THREE.Vector3(-nx * 0.05, 1, -nz * 0.05).normalize().toArray(), len: 380, r: 22});
  }
  const b = beams(list, 0xffd9a0, 0.06);
  if (b) group.add(b);
}

// ---------- steam ----------

function buildSteam(list, group) {
  const K = 10;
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
    uniforms: {uTime: placeUniforms.uTime, uDusk: placeUniforms.uDusk},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aE; attribute vec2 aT;
      uniform float uTime;
      varying vec2 vQ; varying float vA;
      void main() {
        float type = aT.x;
        float rate = type < 0.5 ? 0.09 : type < 1.5 ? 0.035 : 0.25;
        float rise = type < 0.5 ? 60.0 : type < 1.5 ? 90.0 : 5.0;
        float t = fract(uTime * rate + aT.y);
        float s = aE.w * (type < 1.5 ? (1.4 + 3.2 * t) : (1.0 + 1.6 * t));
        vec3 c = aE.xyz + vec3(0.0, rise * t, 0.0) + vec3(14.0, 0.0, 6.0) * t * t * (type < 1.5 ? 1.0 : 0.1);
        c.x += sin(aT.y * 40.0 + uTime * 0.3) * aE.w * 0.4 * t;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float ang = aT.y * 6.2831 + uTime * 0.05;
        vec2 p = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * position.xy;
        mv.xy += p * s;
        vQ = position.xy * 2.0;
        vA = smoothstep(0.0, 0.12, t) * (1.0 - t) * (type < 1.5 ? 0.55 : 0.4);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uDusk;
      varying vec2 vQ; varying float vA;
      void main() {
        #include <logdepthbuf_fragment>
        float r = dot(vQ, vQ);
        float a = exp(-r * 2.6) * vA;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.93, 0.88, 0.80), vec3(0.62, 0.55, 0.50), uDusk);
        gl_FragColor = vec4(col, a);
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
  const lights = new THREE.InstancedMesh(lg.geometry(), cached('mat:craft-lights', () => new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 2.2, 2.2), vertexColors: true})), n);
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

function personGeometry() {
  const m = new Merged();
  const dark = 0x2a2c30, skin = 0x8a6a55;
  m.box([-0.11, 0.44, 0], [0.16, 0.88, 0.2], 0, dark);
  m.box([0.11, 0.44, 0], [0.16, 0.88, 0.2], 0, dark);
  m.box([0, 1.2, 0], [0.46, 0.66, 0.26], 0, 0xffffff);
  m.box([-0.29, 1.16, 0], [0.11, 0.62, 0.14], 0, 0xffffff);
  m.box([0.29, 1.16, 0], [0.11, 0.62, 0.14], 0, 0xffffff);
  m.box([0, 1.6, 0], [0.18, 0.12, 0.18], 0, skin);
  m.box([0, 1.73, 0.01], [0.21, 0.24, 0.23], 0, skin);
  m.box([0, 1.53, -0.02], [0.44, 0.05, 0.28], 0, 0xe8752a);
  return m.geometry();
}

function buildPeople(d, group, animated) {
  const stand = d.stand ?? [];
  const walkers = [];
  for (const w of d.walk ?? []) for (let i = 0; i < w.n; i++) walkers.push({...w, ph: i / w.n + hash1(i + w.a[0]) * 0.1});
  const n = stand.length + walkers.length;
  if (!n) return;
  const mesh = new THREE.InstancedMesh(personGeometry(), cached('mat:people', () => new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, roughness: 0.75, metalness: 0.05})), n);
  const pal = [0x4a4f56, 0xb98a5e, 0x6f6a60, 0x3b4d5a, 0x8c7a5c, 0xd5cbb8, 0x5a4a3e, 0x2f3a33];
  for (let i = 0; i < n; i++) mesh.setColorAt(i, new THREE.Color(pal[Math.floor(hash1(i * 7.3) * pal.length)]));
  mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.name = 'city:people';
  group.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  stand.forEach(([x, z, yaw], i) => {
    const k = 0.94 + hash1(i * 5.1) * 0.12;
    m4.compose(p.set(x, d.y, z), q.setFromAxisAngle(up, yaw), s.set(k, k, k));
    mesh.setMatrixAt(i, m4);
  });
  s.set(1, 1, 1);
  animated.push((t) => {
    walkers.forEach((w, j) => {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const u = ((t * w.v / L + w.ph) % 2 + 2) % 2;
      const f = u < 1 ? u : 2 - u;
      const x = w.a[0] + (w.b[0] - w.a[0]) * f, z = w.a[1] + (w.b[1] - w.a[1]) * f;
      const dir = u < 1 ? 1 : -1;
      const yaw = Math.atan2(-(w.b[0] - w.a[0]) * dir, -(w.b[1] - w.a[1]) * dir);
      const bob = Math.abs(Math.sin(t * w.v * 3.2 + j)) * 0.04;
      m4.compose(p.set(x, d.y + bob, z), q.setFromAxisAngle(up, yaw), s);
      mesh.setMatrixAt(stand.length + j, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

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

// ---------- the hall «Терминал 1» ----------

function buildHall(d, group, detail) {
  const [x0, y0, z0] = d.min, [x1, y1, z1] = d.max;
  const ix0 = x0 + 1.5, ix1 = x1 - 1.5, iz0 = z0 + 1.5, iz1 = z1 - 1.5, top = y1 - 1.5;
  // Floor: dark polished stone in 2 m tiles with a warm inlay line; it lies
  // over the old promenade's paving (6 cm), which runs under the west end.
  const ftex = cached('tex:hallfloor', () => {
    const t = canvasTexture(256, 256, (g, W, H) => {
      g.fillStyle = '#2e2c2a'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,240,220,0.05)'; g.fillRect(0, 0, W / 2, H / 2); g.fillRect(W / 2, H / 2, W / 2, H / 2);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H); g.fillRect(0, H / 2, W, 1); g.fillRect(W / 2, 0, 1, H);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const ft = ftex.clone(); ft.needsUpdate = true; ft.repeat.set((ix1 - ix0) / 4, (iz1 - iz0) / 4);
  group.add(floorDecal(ft, (ix0 + ix1) / 2, y0 + 0.08, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0, {transparent: false, depthWrite: true, roughness: 0.25, metalness: 0.1}));
  const lit = new Merged(), rib = new Merged(), lining = new Merged();
  // Warm lining up to 4 m, amber band over it, graphite ribs above.
  // The doorways to the street (east) and to the pad (west) stay open.
  const {east: [e0, e1], west: [w0, w1]} = d.doors;
  for (const [a, b, c, dd] of [
    [ix0, iz0, ix1, iz0 + 0.3], [ix0, iz1 - 0.3, ix1, iz1],
    [ix0, iz0, ix0 + 0.3, w0], [ix0, w1, ix0 + 0.3, iz1], [ix1 - 0.3, iz0, ix1, e0], [ix1 - 0.3, e1, ix1, iz1],
  ]) {
    if (dd - b < 0.05) continue;
    lining.aabb([a, y0, b], [c, y0 + 4, dd]);
    lit.aabb([a - 0.02, y0 + 4, b - 0.02], [c + 0.02, y0 + 4.35, dd + 0.02]);
  }
  for (let x = ix0 + 6; x < ix1 - 2; x += 7) for (const z of [iz0 + 0.6, iz1 - 0.6]) rib.aabb([x - 0.5, y0 + 4.35, z - 0.6], [x + 0.5, top, z + 0.6]);
  // Ceiling: coffered strips along x.
  for (let z = iz0 + 5; z < iz1 - 2; z += 6) lit.aabb([ix0 + 3, top - 0.25, z - 0.4], [ix1 - 3, top - 0.05, z + 0.4]);
  for (let x = ix0 + 4; x < ix1 - 2; x += 8) rib.aabb([x - 0.4, top - 1.6, iz0], [x + 0.4, top, iz1]);
  // Thresholds: a graphite slab in each doorway with a lit line across it.
  for (const [a, b, c, dd] of [[x1 - 1.55, e0, x1 + 0.35, e1], [x0 - 0.35, w0, x0 + 1.55, w1]]) {
    rib.aabb([a, y0 - 0.2, b], [c, y0 + 0.1, dd]);
    lit.aabb([(a + c) / 2 - 0.05, y0, b + 0.3], [(a + c) / 2 + 0.05, y0 + 0.11, dd - 0.3]);
  }
  // The exit's frame in hazard yellow light, the entrance's in warm white.
  lit.aabb([x0 - 0.1, y0 + 8, -22.6], [x0 + 1.6, y0 + 8.6, -3.4]);
  lit.aabb([x1 - 1.6, y0 + 10, -38.6], [x1 + 0.1, y0 + 10.6, -17.4]);
  detail.add(lining.mesh(std('hall-lining', 0xcdbfa8, 0.55, 0.05), 'city:hall-lining'));
  detail.add(rib.mesh(std('hall-rib', 0x2c2e31, 0.5, 0.4), 'city:hall-ribs'));
  detail.add(lit.mesh(glow('hall-lit', 0xffc785, 2.0), 'city:hall-lights'));
  // A hanging sign in the middle of the hall, read from the entrance: «Терминал 1».
  const t1 = cached('tex:hall-t1', () => canvasTexture(1024, 256, (g, W, H) => {
    g.fillStyle = '#121416'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f2b03c'; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#ffd27a'; g.font = `700 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ВЫ ВХОДИТЕ В ТЕРМИНАЛ 1', W / 2, 82);
    g.fillStyle = '#ffffff'; g.font = `800 78px ${FONT}`;
    g.fillText('КОСМОПОРТ КАСКАД', W / 2, 172);
  }));
  for (const f of [[1, 0, 0], [-1, 0, 0]]) detail.add(wallDecal(t1, [-46 + (f[0] > 0 ? 0.06 : -0.06), y0 + 9, -28], f, 12, 3, {emissive: new THREE.Color(0xffffff), emissiveMap: t1, emissiveIntensity: 1.0, side: THREE.DoubleSide}));
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.3, 12.4), std('graphite', C.graphite, 0.45, 0.4));
  bar.position.set(-46, y0 + 9, -28);
  detail.add(bar);
  // Departures on the north wall.
  const dep = cached('tex:hall-dep', () => canvasTexture(1024, 512, (g, W, H) => {
    g.fillStyle = '#0b1116'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2b03c'; g.fillRect(0, 0, W, 70);
    g.fillStyle = '#121416'; g.font = `800 48px ${FONT}`; g.textBaseline = 'middle'; g.fillText('ВЫЛЕТЫ · КВАНТОВЫЕ МАРШРУТЫ', 26, 37);
    const rows = [['Главная станция', '405 км', 'ПОСАДКА'], ['Луна · ближний маяк', '58 400 км', 'по готовности'], ['Станция пояса', '59 000 км', 'по готовности'], ['Посёлок «Купол»', '58 700 км', 'по готовности']];
    rows.forEach(([a, b, c], i) => {
      const y = 120 + i * 92;
      g.fillStyle = '#eaf6ff'; g.font = `600 40px ${FONT}`; g.fillText(a, 26, y);
      g.fillStyle = '#9fb7c4'; g.fillText(b, 560, y);
      g.fillStyle = i === 0 ? '#5fd3a0' : '#9fb7c4'; g.fillText(c, 790, y);
    });
  }));
  detail.add(wallDecal(dep, [-66, y0 + 6.5, iz0 + 0.32], [0, 0, 1], 10, 5, {emissive: new THREE.Color(0xffffff), emissiveMap: dep, emissiveIntensity: 1.0}));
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

function buildApartment(h, group, detail, colliders, anchors) {
  const FY = h.fy;
  const [ax0, , az0] = h.apt.min, [ax1, ay1, az1] = h.apt.max;
  // Wall panels 1.2 m wide, a graphite dado, a warm line at the door height (UVs in metres).
  const warmPanel = cached('mat:apt-panel', () => {
    const t = canvasTexture(256, 512, (g, W, H) => {
      g.fillStyle = '#d9ccb6'; g.fillRect(0, 0, W, H);
      const py = H / 3.4;
      g.fillStyle = '#3b3631'; g.fillRect(0, H - 0.95 * py, W, 0.95 * py);
      g.fillStyle = '#b98a5e'; g.fillRect(0, H - 0.98 * py, W, 0.03 * py);
      g.fillStyle = 'rgba(70,58,46,0.35)'; g.fillRect(W - 2, 0, 2, H);
      g.fillStyle = 'rgba(255,250,240,0.25)'; g.fillRect(0, H - 2.4 * py, W, 2);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 1.2, 1 / 3.4);
    t.offset.set(0, -FY / 3.4);
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.62, metalness: 0.02});
  });
  const graphite = std('apt-graphite', 0x2c2e31, 0.45, 0.35);
  const brass = std('apt-brass', 0xb98a5e, 0.32, 0.85);
  const stone = std('apt-stone', 0x9d9284, 0.35, 0.05);
  const soft = std('apt-soft', 0xe9e3d8, 0.9, 0);
  const orange = std('apt-blanket', 0x8e4a2c, 0.85, 0);
  const rug = std('apt-rug', 0x9c8466, 0.95, 0);
  // The flat and its corridor hang 120 m up: drawn only from near them (the
  // street's draw budget, places.mjs hides the group from afar).
  const upper = new THREE.Group();
  upper.name = 'home-upper';
  upper.userData.keep = true;
  detail.add(upper);
  let D = upper, lvl = 'up';
  const sets = new Map();
  const M = (mat) => {
    const k = mat.uuid + lvl;
    if (!sets.has(k)) sets.set(k, {mat, m: new Merged(), into: D});
    return sets.get(k).m;
  };
  const box = (mat, min, max) => M(mat).aabb(min, max);
  const col = (min, max, id) => colliders.push({type: 'box', min, max, id});
  // Floor: warm graphite tiles; a rug by the bed.
  const ftex = cached('tex:aptfloor', () => {
    const t = canvasTexture(256, 256, (g, W, H) => {
      g.fillStyle = '#4a423a'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(255,236,210,${0.02 + 0.02 * (i % 2)})`; g.fillRect(0, i * 64, W, 64); }
      g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i <= 4; i++) g.fillRect(0, i * 64, W, 1.5);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const fl = ftex.clone(); fl.needsUpdate = true; fl.repeat.set((ax1 - ax0) / 2, (az1 - az0) / 2);
  D.add(floorDecal(fl, (ax0 + ax1) / 2, FY + 0.02, (az0 + az1) / 2, ax1 - ax0, az1 - az0, {transparent: false, depthWrite: true, roughness: 0.4}));
  box(rug, [59.3, FY + 0.02, -76.4], [63.2, FY + 0.035, -73.0]);
  // Walls: warm panels with a brass skirting; the ceiling; a light cove by the window.
  box(warmPanel, [ax0, FY, az0], [ax0 + 0.06, ay1, az1]);
  box(warmPanel, [ax0, FY, az0], [ax1 - 0.45, ay1, az0 + 0.06]);
  box(warmPanel, [ax0, FY, az1 - 0.06], [h.door.min[0], ay1, az1]);
  box(warmPanel, [h.door.max[0], FY, az1 - 0.06], [ax1 - 0.45, ay1, az1]);
  box(warmPanel, [h.door.min[0], FY + 2.3, az1 - 0.06], [h.door.max[0], ay1, az1]);
  box(soft, [ax0, ay1 - 0.06, az0], [ax1, ay1, az1]);
  for (const [a, b] of [[[ax0 + 0.06, FY, az0 + 0.06], [ax1 - 0.45, FY + 0.12, az0 + 0.1]], [[ax0 + 0.06, FY, az0 + 0.06], [ax0 + 0.1, FY + 0.12, az1 - 0.06]]]) box(brass, a, b);
  let lamps = M(glow('apt-lamp', 0xffd9a8, 2.0));
  lamps.aabb([ax1 - 1.1, ay1 - 0.1, az0 + 0.2], [ax1 - 0.9, ay1 - 0.06, az1 - 0.2]);
  lamps.aabb([ax0 + 2.5, ay1 - 0.1, (az0 + az1) / 2 - 0.12], [ax1 - 2.5, ay1 - 0.06, (az0 + az1) / 2 + 0.12]);
  // The window wall: graphite mullions, a sill and a head.
  for (let z = az0; z <= az1 + 0.01; z += (az1 - az0) / 4) box(graphite, [ax1 - 0.45, FY, z - 0.07], [ax1 - 0.3, ay1, z + 0.07]);
  box(graphite, [ax1 - 0.5, FY, az0], [ax1 - 0.3, FY + 0.14, az1]);
  box(graphite, [ax1 - 0.5, ay1 - 0.16, az0], [ax1 - 0.3, ay1, az1]);
  // The bed: graphite base, a soft mattress, an orange blanket, a headboard with a reading light.
  const b = h.bed;
  box(graphite, [b.min[0], FY, b.min[2]], [b.max[0], FY + 0.36, b.max[2]]);
  box(soft, [b.min[0] + 0.08, FY + 0.36, b.min[2] + 0.06], [b.max[0] - 0.06, FY + 0.55, b.max[2] - 0.06]);
  box(orange, [b.min[0] + 1.3, FY + 0.55, b.min[2] + 0.02], [b.max[0] - 0.02, FY + 0.61, b.max[2] - 0.02]);
  box(soft, [b.min[0] + 0.2, FY + 0.55, b.min[2] + 0.3], [b.min[0] + 0.9, FY + 0.68, b.max[2] - 0.3]);
  box(brass, [b.min[0] - 0.12, FY, b.min[2]], [b.min[0], FY + 1.15, b.max[2]]);
  lamps.aabb([b.min[0] - 0.02, FY + 1.0, b.min[2] + 0.3], [b.min[0] + 0.05, FY + 1.06, b.max[2] - 0.3]);
  col([b.min[0] - 0.12, FY, b.min[2]], [b.max[0], FY + 0.55, b.max[2]], 'bed');
  // The kitchenette: graphite cabinets, a warm stone top, upper cupboards, a lit underside.
  const k = h.kitchen;
  box(graphite, k.min, [k.max[0], FY + 0.86, k.max[2]]);
  box(stone, [k.min[0], FY + 0.86, k.min[2]], [k.max[0] + 0.03, FY + 0.92, k.max[2]]);
  box(std('apt-cab', 0x6a5a48, 0.5, 0.1), [k.min[0], FY + 1.6, k.min[2]], [k.min[0] + 0.42, FY + 2.4, k.max[2]]);
  box(brass, [k.min[0] + 0.42, FY + 1.6, k.min[2]], [k.min[0] + 0.44, FY + 1.64, k.max[2]]);
  lamps.aabb([k.min[0] + 0.35, FY + 1.58, k.min[2] + 0.1], [k.min[0] + 0.42, FY + 1.6, k.max[2] - 0.1]);
  box(std('apt-sink', 0x1a1c1e, 0.2, 0.6), [k.min[0] + 0.12, FY + 0.92, -75.9], [k.min[0] + 0.55, FY + 0.93, -75.3]);
  col(k.min, [k.max[0], FY + 0.92, k.max[2]], 'kitchen');
  // The coffee machine: a graphite block, a brass spout, an orange light.
  const cm = h.coffee;
  box(graphite, [cm[0] - 0.2, cm[1], cm[2] - 0.18], [cm[0] + 0.15, cm[1] + 0.46, cm[2] + 0.18]);
  box(brass, [cm[0] + 0.05, cm[1] + 0.26, cm[2] - 0.03], [cm[0] + 0.16, cm[1] + 0.32, cm[2] + 0.03]);
  const coffeeLight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.05), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.9, 0.25)}));
  coffeeLight.position.set(cm[0] + 0.155, cm[1] + 0.38, cm[2] + 0.1);
  D.add(coffeeLight);
  // The cup (shown once the coffee is made).
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 16), std('apt-cup', 0xf4efe6, 0.3, 0));
  cup.position.set(h.cup[0], h.cup[1] + 0.05, h.cup[2]);
  cup.visible = false;
  D.add(cup);
  // The wardrobe: two light doors with brass handles, a lit edge.
  const wr = h.wardrobe;
  box(warmPanel, wr.min, wr.max);
  box(graphite, [wr.max[0] - 0.01, FY + 0.05, (wr.min[2] + wr.max[2]) / 2 - 0.01], [wr.max[0] + 0.005, wr.max[1] - 0.05, (wr.min[2] + wr.max[2]) / 2 + 0.01]);
  for (const z of [(wr.min[2] + wr.max[2]) / 2 - 0.15, (wr.min[2] + wr.max[2]) / 2 + 0.15]) box(brass, [wr.max[0], FY + 0.9, z - 0.02], [wr.max[0] + 0.03, FY + 1.5, z + 0.02]);
  lamps.aabb([wr.min[0], wr.max[1] - 0.04, wr.min[2]], [wr.max[0] + 0.02, wr.max[1], wr.max[2]]);
  col(wr.min, wr.max, 'wardrobe');
  // A low table by the window and a floor lamp; a plant.
  box(graphite, [62.4, FY, -73.2], [63.8, FY + 0.42, -71.8]);
  box(stone, [62.35, FY + 0.42, -73.25], [63.85, FY + 0.46, -71.75]);
  col([62.4, FY, -73.2], [63.8, FY + 0.46, -71.8], 'table');
  box(brass, [64.6, FY, -78.4], [64.66, FY + 1.6, -78.34]);
  lamps.aabb([64.38, FY + 1.6, -78.6], [64.88, FY + 1.75, -78.1]);
  box(graphite, [56.0, FY, -70.4], [56.5, FY + 0.5, -69.9]);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), std('apt-leaf', 0x4f6b3a, 0.85, 0));
  leaf.position.set(56.25, FY + 0.9, -70.15); leaf.scale.set(1, 1.2, 1);
  D.add(leaf);
  col([56.0, FY, -70.4], [56.5, FY + 0.5, -69.9], 'plant');
  // A low sofa along the north wall by the window, a shelf over the bed, a picture.
  box(graphite, [63.0, FY, -79], [65.2, FY + 0.38, -78.1]);
  box(rug, [63.05, FY + 0.38, -78.95], [65.15, FY + 0.55, -78.15]);
  box(rug, [63.05, FY + 0.38, -79], [65.15, FY + 0.9, -78.75]);
  col([63.0, FY, -79], [65.2, FY + 0.55, -78.1], 'sofa');
  box(graphite, [b.min[0] + 0.4, FY + 1.75, az0 + 0.06], [b.max[0] - 0.4, FY + 1.79, az0 + 0.34]);
  lamps.aabb([b.min[0] + 0.5, FY + 1.74, az0 + 0.3], [b.max[0] - 0.5, FY + 1.75, az0 + 0.33]);
  const books = [[0x8e4a2c, 0.06], [0x3d5a6b, 0.05], [0xc9b28a, 0.07], [0x2c2e31, 0.05], [0xb98a5e, 0.06], [0x5b6b4a, 0.05]];
  let bx = b.min[0] + 0.6;
  for (const [c, w] of books) { box(std('book:' + c, c, 0.8, 0), [bx, FY + 1.79, az0 + 0.1], [bx + w, FY + 1.79 + 0.22 + (c % 7) * 0.006, az0 + 0.3]); bx += w + 0.01; }
  box(brass, [bx + 0.3, FY + 1.79, az0 + 0.14], [bx + 0.5, FY + 1.99, az0 + 0.3]);
  const pic = cached('tex:apt-pic', () => canvasTexture(512, 320, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e9a35a'); gr.addColorStop(0.55, '#c8693a'); gr.addColorStop(1, '#3b2a22');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f6e2c0'; g.beginPath(); g.arc(W * 0.7, H * 0.32, 34, 0, TAU); g.fill();
    g.fillStyle = '#2b211c';
    for (let i = 0; i < 9; i++) { const x = 30 + i * 52, h = 60 + ((i * 37) % 90); g.fillRect(x, H * 0.62 - h, 34, h + 200); }
    g.fillRect(W * 0.46, H * 0.62 - 190, 40, 400);
  }));
  box(brass, [63.15, FY + 1.35, az0 + 0.06], [65.05, FY + 2.55, az0 + 0.09]);
  D.add(wallDecal(pic, [64.1, FY + 1.95, az0 + 0.1], [0, 0, 1], 1.8, 1.1, {}));
  // The wall screen: the day's news and the contract of the day.
  const scr = h.screen;
  const sz = az1 - 0.06; // the lining's face
  box(graphite, [scr.pos[0] - scr.w / 2 - 0.06, scr.pos[1] - scr.h / 2 - 0.06, sz - 0.05], [scr.pos[0] + scr.w / 2 + 0.06, scr.pos[1] + scr.h / 2 + 0.06, sz]);
  const ntex = screenNews();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scr.w, scr.h), new THREE.MeshBasicMaterial({map: ntex, toneMapped: false}));
  screen.position.set(scr.pos[0], scr.pos[1], sz - 0.055);
  screen.rotation.y = Math.PI;
  D.add(screen);
  // The door: a sliding graphite leaf with a warm strip, a panel with a light.
  const dr = h.door;
  const leaf2 = new THREE.Group();
  const dl = new THREE.Mesh(new THREE.BoxGeometry(dr.max[0] - dr.min[0], 2.3, 0.08), std('apt-door', 0x3a3631, 0.5, 0.3));
  dl.position.set(0, 1.15, 0);
  const ds = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.1), glow('apt-door-strip', 0xffc785, 1.8));
  ds.position.set(-(dr.max[0] - dr.min[0]) / 2 + 0.1, 1.15, 0);
  leaf2.add(dl, ds);
  dl.userData.keep = ds.userData.keep = true;
  leaf2.position.set((dr.min[0] + dr.max[0]) / 2, FY, (dr.min[2] + dr.max[2]) / 2);
  D.add(leaf2);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), std('graphite', C.graphite, 0.45, 0.4));
  panel.position.set(dr.panel[0], dr.panel[1], sz - 0.02);
  D.add(panel);
  const panelLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), new THREE.MeshBasicMaterial({color: new THREE.Color(0.4, 2.0, 1.0)}));
  panelLight.position.set(dr.panel[0], dr.panel[1] + 0.03, sz - 0.045);
  for (const m of [panelLight, cup, coffeeLight]) m.userData.keep = true;
  D.add(panelLight);
  // Lights: two warm lamps in the room.
  const l1 = new THREE.PointLight(0xffcf9a, 18, 9, 2); l1.position.set(60.5, FY + 2.9, -74.5);
  const l2 = new THREE.PointLight(0xffd9b0, 6, 6, 2); l2.position.set(64.5, FY + 1.8, -78.2);
  group.add(l1, l2);

  // --- the corridor: graphite walls, a warm ceiling strip, the flat's number ---
  const corr = M(std('corr-wall', 0x4a4640, 0.55, 0.15));
  corr.aabb([42, FY, -69.06], [65.5, FY + 2.8, -69]);
  corr.aabb([42, FY, -66.4], [65.5, FY + 2.8, -66.34]);
  lamps.aabb([43, FY + 2.7, -67.85], [65, FY + 2.76, -67.55]);
  const num = cached('tex:aptnum', () => canvasTexture(256, 128, (g, W, H) => { g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd9a0'; g.font = `800 72px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7-120', W / 2, H / 2); }));
  D.add(wallDecal(num, [57.8, FY + 2.55, -68.97], [0, 0, 1], 0.8, 0.4, {emissive: new THREE.Color(0xffffff), emissiveMap: num, emissiveIntensity: 0.6}));
  // --- the lobby: warm lining, lights, a sign ---
  D = detail; lvl = 'down';
  lamps = M(glow('apt-lamp', 0xffd9a8, 2.0));
  const Y = h.lift.floors[0];
  const lob = M(std('lobby-lining', 0xc9b99f, 0.55, 0.05));
  lob.aabb([36, Y, -74], [36.06, Y + 6, -50]);
  lob.aabb([36, Y, -74], [65.5, Y + 6, -73.94]);
  lamps.aabb([38, Y + 5.9, -62.2], [64, Y + 5.96, -61.8]);
  lamps.aabb([38, Y + 5.9, -70.2], [64, Y + 5.96, -69.8]);
  const lsign = cached('tex:lobby', () => canvasTexture(1024, 256, (g, W, H) => { g.fillStyle = '#16191c'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8752a'; g.fillRect(0, H - 16, W, 16); g.fillStyle = '#f4efe6'; g.font = `800 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ЖИЛОЙ БЛОК 7', W / 2, H / 2 - 6); }));
  detail.add(wallDecal(lsign, [50, Y + 4, -73.9], [0, 0, 1], 8, 2, {emissive: new THREE.Color(0xffffff), emissiveMap: lsign, emissiveIntensity: 0.8}));
  // A polished stone floor, a wall of mailboxes, a bench, a lit planter.
  const lf = cached('tex:lobbyfloor', () => {
    const t = canvasTexture(256, 256, (g, W, H) => {
      g.fillStyle = '#3e3832'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,236,210,0.06)'; g.fillRect(0, 0, W / 2, H / 2); g.fillRect(W / 2, H / 2, W / 2, H / 2);
      g.fillStyle = '#b98a5e'; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, H);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const lft = lf.clone(); lft.needsUpdate = true; lft.repeat.set(29.5 / 3, 24 / 3);
  detail.add(floorDecal(lft, 50.75, Y + 0.03, -62, 29.5, 24, {transparent: false, depthWrite: true, roughness: 0.3, metalness: 0.05}));
  const mail = M(std('mailbox', 0x5a554e, 0.45, 0.5));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) mail.aabb([36.06, Y + 0.6 + j * 0.42, -72 + i * 0.5], [36.32, Y + 0.98 + j * 0.42, -71.56 + i * 0.5]);
  lamps.aabb([36.3, Y + 2.4, -72], [36.34, Y + 2.45, -68]);
  const bench = M(std('lobby-bench', 0x8e4a2c, 0.8, 0));
  bench.aabb([40, Y + 0.42, -58.6], [46, Y + 0.52, -57.8]);
  box(graphite, [40.2, Y, -58.5], [45.8, Y + 0.42, -57.9]);
  col([40, Y, -58.6], [46, Y + 0.52, -57.8], 'lobby-bench');
  box(graphite, [38, Y, -53.5], [42, Y + 0.7, -51.5]);
  lamps.aabb([38.05, Y + 0.7, -53.45], [41.95, Y + 0.74, -51.55]);
  col([38, Y, -53.5], [42, Y + 0.7, -51.5], 'lobby-planter');
  for (const [x, z] of [[39, -52.5], [41, -52.5], [40, -52]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), std('apt-leaf', 0x4f6b3a, 0.85, 0));
    s.position.set(x, Y + 1.15, z); detail.add(s);
  }
  // The street door: a graphite frame with a warm lintel light.
  box(graphite, [43.6, Y, -50.2], [44, Y + 3.6, -47.9]);
  box(graphite, [50, Y, -50.2], [50.4, Y + 3.6, -47.9]);
  box(graphite, [43.6, Y + 3.4, -50.2], [50.4, Y + 3.8, -47.9]);
  lamps.aabb([44, Y + 3.36, -48.2], [50, Y + 3.4, -47.95]);
  const lobbyLight = new THREE.PointLight(0xffd9b0, 24, 22, 2); lobbyLight.position.set(52, Y + 5, -62);
  group.add(lobbyLight);

  // --- the lift: rails up the face, the glass car, its doors and the shaft doors ---
  const L = h.lift;
  const [cx0, cz0, cx1, cz1] = L.car;
  const top = L.floors[1] + 6;
  const rails = M(std('lift-rail', 0x3a3c40, 0.4, 0.6));
  // Two guide rails beside the car (north and south), bracketed to the face.
  for (const z of [L.rails[1], L.rails[3] - 0.4]) {
    rails.aabb([L.rails[0], Y - 0.5, z], [L.rails[2], top, z + 0.4]);
    for (let y = Y + 10; y < top; y += 10) rails.aabb([L.pass[2], y, z + 0.05], [L.rails[0], y + 0.3, z + 0.35]);
  }
  rails.aabb([L.pass[2], top, L.rails[1]], [cx1 + 0.3, top + 1.2, L.rails[3]]);
  const car = new THREE.Group();
  car.name = 'city:lift-car';
  const cw = cx1 - cx0, cd = cz1 - cz0;
  const carM = new Merged(), carLit = new Merged();
  carM.aabb([0, -0.25, 0], [cw, 0, cd]);
  carM.aabb([0, 2.6, 0], [cw, 2.85, cd]);
  for (const [x, z] of [[cw - 0.1, 0], [cw - 0.1, cd - 0.1], [0, 0], [0, cd - 0.1]]) carM.aabb([x, 0, z], [x + 0.1, 2.6, z + 0.1]);
  carM.aabb([0.1, 0.95, 0], [cw - 0.1, 1.0, 0.05]);
  carM.aabb([0.1, 0.95, cd - 0.05], [cw - 0.1, 1.0, cd]);
  carM.aabb([cw - 0.05, 0.95, 0.1], [cw, 1.0, cd - 0.1]);
  carLit.aabb([0.3, 2.55, 0.3], [cw - 0.3, 2.6, cd - 0.3]);
  carLit.aabb([0.12, -0.24, 0.02], [cw - 0.12, -0.2, 0.06]);
  const carMesh = carM.mesh(std('lift-car', 0x2c2e31, 0.4, 0.5), 'city:lift-frame');
  carMesh.position.set(cx0, 0, cz0);
  const carLitMesh = carLit.mesh(glow('lift-lit', 0xffe0b8, 2.2), 'city:lift-lit');
  carLitMesh.position.set(cx0, 0, cz0);
  const glassM = new Merged();
  glassM.aabb([cw - 0.06, 0, 0.1], [cw - 0.02, 2.6, cd - 0.1]);
  glassM.aabb([0.1, 0, 0.02], [cw - 0.1, 2.6, 0.06]);
  glassM.aabb([0.1, 0, cd - 0.06], [cw - 0.1, 2.6, cd - 0.02]);
  const glassMesh = glassM.mesh(cached('mat:liftglass', () => new THREE.MeshStandardMaterial({color: 0xb9d4e4, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false})), 'city:lift-glass');
  glassMesh.position.set(cx0, 0, cz0);
  glassMesh.renderOrder = 3;
  // The car's panel: where it goes, on the north wall.
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 192;
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const pmesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), new THREE.MeshBasicMaterial({map: ptex, toneMapped: false}));
  pmesh.position.set(cx0 + 0.6, 1.4, cz0 + 0.12);
  car.add(carMesh, carLitMesh, glassMesh, pmesh);
  const carLight = new THREE.PointLight(0xffe0b8, 5, 5, 2);
  carLight.position.set((cx0 + cx1) / 2, 2.3, (cz0 + cz1) / 2);
  car.add(carLight);
  group.add(car);
  // Car doors (two leaves on the west side) and the shaft doors at each floor.
  const leafMat = std('lift-door', 0x5a554e, 0.4, 0.5);
  const mkLeaves = (x, parent, y = 0) => {
    const leaves = [];
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, (L.pass[3] - L.pass[1]) / 2), leafMat);
      m.position.set(x, y + 1.2, (L.pass[1] + L.pass[3]) / 2 + s * (L.pass[3] - L.pass[1]) / 4);
      m.userData.s = s; m.userData.z0 = m.position.z; m.userData.keep = true;
      parent.add(m);
      leaves.push(m);
    }
    return leaves;
  };
  const carDoors = mkLeaves(cx0 + 0.04, car);
  const shaftDoors = L.floors.map((fy) => mkLeaves(L.pass[2] - 0.08, detail, fy));
  // A call panel beside each shaft door.
  for (const fy of L.floors) {
    const cp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.12), new THREE.MeshBasicMaterial({color: new THREE.Color(2.0, 1.4, 0.5)}));
    cp.position.set(L.pass[0] - 0.02, fy + 1.25, L.pass[1] - 0.25);
    detail.add(cp);
  }
  for (const {mat, m, into} of sets.values()) { const mesh = m.mesh(mat, 'city:home'); if (mesh) into.add(mesh); }
  anchors.home = {
    car, carDoors, shaftDoors, aptDoor: leaf2, cup, coffeeLight, panelLight,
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

function buildVents(d, batch) {
  for (const [x, z] of d.list) {
    batch.box('vent', std('vent', 0x2a2c2f, 0.5, 0.5), [x - 0.9, d.y, z - 0.6], [x + 0.9, d.y + 0.08, z + 0.6]);
    batch.box('ventglow', glow('ventglow', 0xff8a3a, 1.2), [x - 0.7, d.y + 0.08, z - 0.05], [x + 0.7, d.y + 0.09, z + 0.05]);
  }
}

// ---------- the city's extras ----------

/** Everything of the Lorville look that is not a box of the place data. */
export function buildLorville(place, group, batch, detailBatch, colliders, detail, animated, anchors) {
  const nav = [];
  for (const d of place.decor ?? []) {
    if (d.kind === 'wall') buildWall(d, group, nav);
    if (d.kind === 'hq') buildHQ(d, group, nav);
    if (d.kind === 'steam') buildSteam(d.list, group);
    if (d.kind === 'metro') buildMetro(d, group, animated);
    if (d.kind === 'traffic') buildTraffic(d, group, animated);
    if (d.kind === 'people') buildPeople(d, detail, animated);
    if (d.kind === 'billboards') buildBillboards(d.list, group);
    if (d.kind === 'hall') buildHall(d, group, detail);
    if (d.kind === 'apartment') buildApartment(d, group, detail, colliders, anchors);
    if (d.kind === 'vents') buildVents(d, detailBatch);
    if (d.kind === 'tops') {
      // Warm light bands round the tops of the towers and habs.
      const m = new Merged();
      for (const [x, z, w, dd, y] of d.list) {
        for (const s of [-1, 1]) {
          m.box([x, y, z + s * (dd / 2 + 0.3)], [w + 0.6, 1.4, 0.6]);
          m.box([x + s * (w / 2 + 0.3), y, z], [0.6, 1.4, dd + 0.6]);
        }
      }
      const mesh = m.mesh(glow('tops', 0xffbb6a, 2.2), 'city:tops');
      if (mesh) group.add(mesh);
    }
  }
  return nav;
}
