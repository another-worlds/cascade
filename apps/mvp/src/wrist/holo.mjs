// A figure of light over the wristband's glass: a machine of the district or
// the ship, the same shape the world draws, tinted where a part is worn. It
// hangs in the panel's frame, a little nearer to the eyes than the glass.
//
// Four small draws, and only while a page asks for it: the depth under the
// figure is cleared, the ring it stands on, the figure's own depth, its light.
// It keeps its own depth (metres from the eyes), so neither the glass behind
// nor a wall ahead cuts it.
import * as THREE from 'three';

const PARTS = 10;
/**
 * A depth of its own, 0 near … 1 far, for what is drawn on the glass. All of it
 * lies a hand from the eyes, so the pass that lights the air (game/air.mjs)
 * lays none over the band.
 */
export const OWN_DEPTH = /* glsl */`
#ifdef USE_REVERSED_DEPTH_BUFFER
  #define OWN_DEPTH(x) (1.0 - 0.5 * (x))
#else
  #define OWN_DEPTH(x) (0.002 * (x))
#endif
`;
const DEPTH = 'gl_FragDepth = OWN_DEPTH(clamp(vD * 0.8, 0.0, 0.999));';
const VERT = /* glsl */`
  varying vec3 vN, vP, vV; varying float vD;
  void main() {
    vP = position; vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = -mv.xyz; vD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const LOOK = /* glsl */`${OWN_DEPTH}
  uniform vec3 uCol; uniform float uT, uK, uRise, uSpan; uniform vec4 uPart[${PARTS}]; uniform vec3 uTint[${PARTS}];
  varying vec3 vN, vP, vV; varying float vD;
  void main() {
    if (vP.y > uRise) discard;
    vec3 n = normalize(vN), v = normalize(vV);
    if (dot(n, v) < 0.0) n = -n;
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
    float lit = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.75, 0.55)));
    float back = max(0.0, dot(n, normalize(vec3(0.8, 0.15, -0.35))));
    vec3 c = uCol; float hot = 0.0;
    for (int i = 0; i < ${PARTS}; i++) {
      float k = 1.0 - smoothstep(0.72, 1.0, distance(vP, uPart[i].xyz) / max(uPart[i].w, 1e-3));
      c = mix(c, uTint[i], k); hot = max(hot, k);
    }
    float line = 0.93 + 0.07 * sin(vP.y / uSpan * 420.0 - uT * 2.2);
    float edge = exp(-max(0.0, uRise - vP.y) / uSpan * 34.0) * step(uRise, uSpan * 1.02);
    float pulse = 1.0 + hot * 0.22 * sin(uT * 4.0);
    vec3 col = (c * (0.035 + 0.44 * lit * lit + 0.80 * rim + 0.18 * back) + vec3(0.55, 0.9, 1.0) * (rim * rim * 0.35 + edge * 0.9)) * line * pulse;
    gl_FragColor = vec4(col, uK * 0.94);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    ${DEPTH}
  }`;

export function createHolo({unitX, unitY, onGlass}) {
  const group = new THREE.Group();
  group.visible = false; group.name = 'wrist-holo';
  const blank = new THREE.BufferGeometry();
  blank.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  blank.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));

  const uniforms = {
    uCol: {value: new THREE.Color(0x2fb4dc)}, uT: {value: 0}, uK: {value: 1}, uRise: {value: 99}, uSpan: {value: 2},
    uPart: {value: Array.from({length: PARTS}, () => new THREE.Vector4(0, -99, 0, 0.01))}, uTint: {value: Array.from({length: PARTS}, () => new THREE.Color(1, 1, 1))},
  };
  const clear = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${OWN_DEPTH} void main() { gl_FragColor = vec4(0.0); gl_FragDepth = OWN_DEPTH(1.0); }`,
    transparent: true, colorWrite: false, depthWrite: true, depthTest: true, // not AlwaysDepth: three.js turns it into «never» with a reversed depth
  }));
  const depth = new THREE.Mesh(blank, new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: `${OWN_DEPTH} uniform float uRise; varying vec3 vP; varying float vD; void main() { if (vP.y > uRise) discard; gl_FragColor = vec4(0.0); ${DEPTH} }`,
    transparent: true, colorWrite: false, depthWrite: true, side: THREE.DoubleSide,
  }));
  const light = new THREE.Mesh(blank, new THREE.ShaderMaterial({uniforms, vertexShader: VERT, fragmentShader: LOOK, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide, toneMapped: false}));

  // The ring it stands on: two circles, ticks and a soft light in the middle.
  const ringTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d', {willReadFrequently: true}); x.translate(256, 256);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 236);
    g.addColorStop(0, 'rgba(88,217,255,0.30)'); g.addColorStop(0.55, 'rgba(88,217,255,0.10)'); g.addColorStop(1, 'rgba(88,217,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 236, 0, 7); x.fill();
    x.strokeStyle = 'rgba(150,235,255,1)'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 240, 0, 7); x.stroke();
    x.strokeStyle = 'rgba(120,225,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 176, 0, 7); x.stroke();
    for (let i = 0; i < 72; i++) { x.save(); x.rotate(i * Math.PI / 36); x.strokeStyle = `rgba(120,225,255,${i % 6 ? 0.35 : 0.9})`; x.beginPath(); x.moveTo(0, -240); x.lineTo(0, i % 6 ? -230 : -218); x.stroke(); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  })();
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: ringTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));

  const turn = new THREE.Group(), model = new THREE.Group();
  turn.add(ring, model); model.add(depth, light);
  group.add(clear, turn);
  [[clear, 50.2], [ring, 50.4], [depth, 50.6], [light, 50.8]].forEach(([m, o]) => { m.renderOrder = o; m.frustumCulled = false; });

  const REST = Math.PI - 0.68, TILT = 0.30; // the nose to the reader, a little aside
  let key = '', yaw = REST, spin = 0, grow = 1, spec = null, still = 9;
  const mid = new THREE.Vector3();

  return {
    group,
    /**
     * What to show: {key, geo, size: [width, height, length] m, up: how high its
     * origin stands over the ground, at: {x, y, w, h} (canvas units), parts:
     * [{p, r, color}], color}; null hides it.
     */
    set(s) {
      spec = s;
      if (!s?.geo) { key = ''; return; }
      if (s.key !== key) { key = s.key; yaw = REST - 0.9; spin = 0; grow = 0; still = 0; }
      depth.geometry = light.geometry = s.geo;
      const [w, h, l] = s.size, diag = Math.hypot(w, l), a = s.at;
      const k = Math.min(a.w * 0.94 / diag, a.h / (h * Math.cos(TILT) + diag * Math.sin(TILT) * 0.8));
      model.position.set(0, s.up ?? 0, 0);
      turn.scale.set(k * unitX, k * unitY, k * unitX);
      ring.scale.setScalar(diag * 0.53); ring.position.y = 0;
      onGlass(a.x + a.w / 2, a.y + a.h / 2 + (h * Math.cos(TILT)) * k / 2, mid);
      turn.position.set(mid.x, mid.y, mid.z + 0.012);
      onGlass(a.x + a.w / 2, a.y + a.h / 2, mid);
      clear.position.set(mid.x, mid.y, mid.z + 0.004); clear.scale.set(a.w * unitX, a.h * unitY, 1);
      uniforms.uSpan.value = h;
      uniforms.uCol.value.set(s.color ?? 0x2fb4dc);
      for (let i = 0; i < PARTS; i++) {
        const p = s.parts?.[i];
        if (p) { uniforms.uPart.value[i].set(p.p[0], p.p[1], p.p[2], p.r); uniforms.uTint.value[i].set(p.color); } else uniforms.uPart.value[i].set(0, -99, 0, 0.01);
      }
    },
    /** Turned by the player's hand, radians. */
    turn(d) { yaw += d; spin = d * 20; still = 0; },
    /** True while it comes up or turns by itself. */
    get busy() { return grow < 1; },
    update(dt, k) {
      group.visible = !!spec?.geo && k > 0.5;
      if (!group.visible) { if (k <= 0.5) grow = 0; return; }
      uniforms.uT.value = (uniforms.uT.value + dt) % 600;
      uniforms.uK.value = k;
      if (grow < 1) { grow = Math.min(1, grow + dt / 0.75); const e = 1 - (1 - grow) ** 3; yaw = REST - 0.9 * (1 - e); }
      uniforms.uRise.value = grow < 1 ? spec.size[1] * 1.12 * grow - (spec.up ?? 0) : 1e3;
      still += dt;
      if (still < 1.2) { yaw += spin * dt * 0.12; spin *= Math.exp(-dt * 5); } else yaw += dt * 0.10; // left alone it turns slowly
      ring.material.opacity = k * Math.min(1, grow * 2);
      turn.rotation.set(TILT, yaw, 0, 'XYZ');
    },
  };
}

/**
 * One shape out of many: what a group of meshes looks like from outside, in the
 * group's own frame. `skip(mesh)` leaves out lamps, screens and insides.
 */
export function shellOf(root, skip) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  const list = [];
  let nv = 0, ni = 0;
  const walk = (o) => {
    if (skip(o)) return;
    // (A still body whose numbers left the page, region/slim.mjs, cannot be read.)
    if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position?.array && o.geometry.attributes.normal?.array) { list.push(o); nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    o.children.forEach(walk);
  };
  walk(root);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let a = 0, b = 0;
  for (const m of list) {
    const P = m.geometry.attributes.position, Q = m.geometry.attributes.normal, I = m.geometry.index;
    M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, (a + i) * 3);
      v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(nor, (a + i) * 3);
    }
    const n = I ? I.count : P.count;
    for (let i = 0; i < n; i++) idx[b + i] = a + (I ? I.getX(i) : i);
    a += P.count; b += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
