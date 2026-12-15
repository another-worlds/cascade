// The map on the wrist, at every scale (ADR 0039). Alex: «карта его локального хаба… чтобы StarMap был на
// уровне от корабля, до окружающего пространства и до космоса». One camera and one zoom, from the room or
// the ship the body is in, through its level, its district (the tower, the metro, the spaceport: the local
// hub) and the city, out to the orbit with station ST-400 and the whole star system.
//
// How (the sources are in the ADR):
// - Star Citizen 3.23 made the star map the Maps app: an interior 3D map of the place you are in, and a
//   zoom out to the planets and the system. Here, near scales are a hologram of the real geometry: the
//   scene drawn again from a camera over the body into a small texture, every solid thing in one shader
//   coloured by height with a contour line at every level of the city (3.5 m), cut above and below the
//   floor of the body so the room reads from inside.
// - Semantic zoom (zooming user interfaces): each scale shows its own things. Far scales are drawn on a
//   canvas with the same camera: the planet's limb, the station and its ring, the route, the star, the
//   orbits, the gate. The near hologram fades out as the planet fades in.
// - Exponential zoom (Fu et al., Celestia): the scale is a power of ten that eases toward a stop, so the
//   map crosses eleven orders of magnitude smoothly.
// - The scale follows what the body does (the zoom by context of «Amazing Space Adventure»): on foot the
//   room, in flight the orbit; a turn of the wheel takes over until the wrist goes down.
// The map never moves anything: it only reads positions (ADR 0001). It draws only while it is open.

import { INK, panel, text } from './devices.mjs';

export const STOPS = [
  {z: 1.6, name: 'Здесь'}, {z: 2.4, name: 'Ярус'}, {z: 3.45, name: 'Район'}, {z: 4.5, name: 'Город'},
  {z: 6.3, name: 'Орбита'}, {z: 12.4, name: 'Система'},
];
const LEVEL_M = 3.5;   // one level of the city (ADR 0035)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
const angMix = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function dist(m) {
  if (m >= 1.5e10) return `${(m / 1.496e11).toFixed(m < 1.5e11 ? 2 : 1)} а. е.`;
  if (m >= 1e9) return `${Math.round(m / 1e9)} млн км`;
  if (m >= 1000) return `${(m / 1000).toLocaleString('ru-RU', {maximumFractionDigits: m < 10000 ? 1 : 0})} км`;
  return `${Math.round(m)} м`;
}

// size: the map's rectangle on the wrist's screen, in metres of the screen; at: its centre on the screen
export function createMap({THREE, renderer, scene, layers = [0], ground = 0, planetR, station, sunDir, places = [], route = [], size = [0.65, 0.377], at = [0, 0]}) {
  const [MW, MH] = size;
  const root = new THREE.Group();
  root.name = 'map';
  root.position.set(at[0], at[1], 0.001);
  // the hologram of near scales: a texture the map camera draws into
  const RW = 760, RH = Math.round(RW * MH / MW);
  const rt = new THREE.WebGLRenderTarget(RW, RH, {depthBuffer: true});
  const holoView = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({map: rt.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false}));
  holoView.renderOrder = 1001; holoView.frustumCulled = false;
  root.add(holoView);
  // the canvas over it: far scales, labels, the scale bar, the levels
  const over = panel(THREE, MW, MH, 660);
  over.mesh.renderOrder = 1002;
  root.add(over.mesh);
  root.traverse(o => { o.userData.keep = true; });

  const cam = new THREE.PerspectiveCamera(34, MW / MH, 1, 1e7);
  cam.layers.disableAll();
  for (const l of layers) cam.layers.enable(l);   // what the main view hides by rooms; not the far small things

  // every solid thing in one material: colour by height, a contour line at every level, cut to a slab
  const U = {low: {value: 0}, high: {value: 1}, step: {value: LEVEL_M}};
  const clipTop = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), clipBottom = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const holo = new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide, fog: false, toneMapped: false, clippingPlanes: [clipTop, clipBottom]});
  holo.onBeforeCompile = sh => {
    sh.uniforms.uLow = U.low; sh.uniforms.uHigh = U.high; sh.uniforms.uStep = U.step;
    sh.vertexShader = 'varying float vHy;\nvarying float vHup;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 hw = vec4(transformed, 1.0);
      vec3 hn = vec3(normal);
      #ifdef USE_INSTANCING
        hw = instanceMatrix * hw; hn = mat3(instanceMatrix) * hn;
      #endif
      hw = modelMatrix * hw;
      vHy = hw.y;
      hn = mat3(modelMatrix) * hn;
      vHup = dot(hn, hn) > 0.0 ? normalize(hn).y : 0.0;`);
    sh.fragmentShader = 'uniform float uLow;\nuniform float uHigh;\nuniform float uStep;\nvarying float vHy;\nvarying float vHup;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
      float hk = clamp((vHy - uLow) / max(0.001, uHigh - uLow), 0.0, 1.0);
      vec3 hc = mix(vec3(0.015, 0.07, 0.09), vec3(0.30, 0.78, 0.88), hk);
      hc *= 0.6 + 0.4 * abs(vHup);
      float hf = vHy / uStep, hd = abs(fract(hf) - 0.5), hw2 = max(fwidth(hf), 1e-4);
      float hl = smoothstep(0.5 - 1.2 * hw2, 0.5 - 0.2 * hw2, hd) * (1.0 - abs(vHup));
      hc += hl * vec3(0.22, 0.5, 0.55);
      vec4 diffuseColor = vec4(hc, 1.0);`).replace('#include <color_fragment>', '');   // no instance colours: one hologram
  };
  renderer.localClippingEnabled = true;

  // the solid things of the scene: what the hologram shows (no sky, no glass, no haze, no beams of light)
  let solid = null, solidAge = 1e9;
  const skip = [], sized = [], small = [];   // sized: the solid meshes, each tested by size and height at every draw
  const sph = new THREE.Sphere();
  function collect() {
    skip.length = 0; sized.length = 0;
    scene.updateMatrixWorld();
    scene.traverse(o => {
      if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints)) return;
      if (o.userData.keep) { skip.push(o); return; }
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const ok = o.isMesh && m && !m.transparent && m.side !== THREE.BackSide && m.blending !== THREE.AdditiveBlending && m.visible !== false;
      if (!ok) { skip.push(o); return; }
      // its size, so the far scales leave out what would be smaller than a pixel or two (instanced towers stay)
      if (o.isInstancedMesh) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sized.push(o);
    });
    solid = true; solidAge = 0;
  }

  const st = {z: STOPS[0].z, target: 0, manual: false, open: false, yaw: 0, heading: 0, t: 0, frame: 0, here: 'Здесь', focus: new THREE.Vector3(), feet: 0, flight: false};
  const tmpC = new THREE.Color(), dir = new THREE.Vector3(), v = new THREE.Vector3(), tgt = new THREE.Vector3(), rp = new THREE.Vector3(), fp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const planetC = new THREE.Vector3(0, ground - planetR, 0);
  const SUN = new THREE.Vector3(...sunDir).normalize();
  const AU = 1.496e11;
  const star = planetC.clone().addScaledVector(SUN, AU);
  // the ecliptic: the plane of the star and our planet, tilted by the sun's height in our sky
  const eU = SUN.clone().negate(), eW = new THREE.Vector3().crossVectors(up, SUN).normalize();
  const ecl = (r, a) => star.clone().addScaledVector(eU, r * Math.cos(a)).addScaledVector(eW, r * Math.sin(a));
  // the system: names are working names (the lore has none yet), our planet is at 1 AU on the side of the sun in the sky
  const BODIES = [
    {name: 'Внутренняя планета', r: 0.45 * AU, a: 2.4, size: 3},
    {name: 'Наша планета', sub: 'город · ST-400', r: AU, a: 0, size: 5, ours: true},
    {name: 'Газовый гигант', r: 2.6 * AU, a: -1.1, size: 7},
    {name: 'Ледяная планета', r: 3.7 * AU, a: 2.9, size: 4},
  ];
  const BELT = 1.8 * AU, GATE = {name: 'Врата', sub: 'к соседней системе', r: 4.4 * AU, a: 0.75};

  function project(p) {
    v.copy(p).applyMatrix4(cam.matrixWorldInverse);
    if (v.z > -cam.near) return null;
    v.applyMatrix4(cam.projectionMatrix);
    return [(v.x + 1) / 2 * over.W, (1 - v.y) / 2 * over.H];
  }
  // a circle of radius r around c in the plane of a and b (unit vectors), as a projected path
  function ring(g, c, a, b, r, n = 96, front) {
    let on = false;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i / n * Math.PI * 2;
      rp.copy(c).addScaledVector(a, r * Math.cos(t)).addScaledVector(b, r * Math.sin(t));
      if (front && !front(rp)) { on = false; continue; }
      const p = project(rp);
      if (!p) { on = false; continue; }
      on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      on = true;
    }
  }

  // ---------- the camera: over the body at near scales, over the orbit and then the star far out ----------
  function placeCamera() {
    const z = st.z, W = Math.pow(10, z);
    const kOrbit = smooth(4.6, 6.0, z), kStar = smooth(8.0, 11.0, z);
    const orbitAt = v.set(station.x / 2, (ground + station.y) / 2, station.z / 2).clone();
    tgt.copy(st.focus);
    // a little ahead of the body, so more of what is before it shows
    tgt.x += -Math.sin(st.heading) * W * 0.12 * (1 - kOrbit); tgt.z += -Math.cos(st.heading) * W * 0.12 * (1 - kOrbit);
    tgt.lerp(orbitAt, kOrbit).lerp(star, kStar);
    st.yaw = angMix(st.heading, 0.9 + st.t * 0.01, smooth(3.9, 5.0, z));
    const pitch = (mix(mix(50, 16, smooth(4.6, 5.8, z)), 58, smooth(7.5, 9.5, z))) * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    const d = (W / 2) / Math.tan(hfov / 2);
    cam.position.set(tgt.x + Math.sin(st.yaw) * Math.cos(pitch) * d, tgt.y + Math.sin(pitch) * d, tgt.z + Math.cos(st.yaw) * Math.cos(pitch) * d);
    cam.up.set(0, 1, 0);
    cam.lookAt(tgt);
    cam.near = Math.max(0.05, d * 0.02); cam.far = d * 6;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // the slab the hologram keeps: the floor of the body up close, whole towers further out
    const extra = Math.max(0, W - 60) * 0.3;
    const bottom = st.feet - 0.5 - extra, top = st.feet + 2.9 + extra;
    clipBottom.constant = -bottom; clipTop.constant = top; st.slab = [bottom, top];
    const a = smooth(2.4, 3.3, z);
    U.low.value = mix(bottom, ground - 200, a); U.high.value = mix(top, ground + 900, a);
    U.step.value = W < 400 ? LEVEL_M : W < 4000 ? LEVEL_M * 10 : LEVEL_M * 100;
  }

  function renderHolo() {
    if (!solid || solidAge > 120) collect();
    const was = skip.map(o => o.visible);
    for (const o of skip) o.visible = false;
    // what is smaller than a pixel or two at this scale, or wholly above or below the slab, is not drawn at all
    small.length = 0;
    const minR = Math.pow(10, st.z) * 0.004, [lo, hi] = st.slab;
    for (const o of sized) {
      if (!o.visible) continue;
      sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      if (sph.radius < minR || sph.center.y - sph.radius > hi || sph.center.y + sph.radius < lo) { o.visible = false; small.push(o); }
    }
    const bg = scene.background, ov = scene.overrideMaterial, auto = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(tmpC); const ca = renderer.getClearAlpha();
    scene.background = null; scene.overrideMaterial = holo; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    const info = renderer.info && renderer.info.render;
    st.stats = info ? {draws: info.calls, tris: info.triangles} : null;
    renderer.setRenderTarget(null);
    renderer.setClearColor(tmpC, ca);
    scene.background = bg; scene.overrideMaterial = ov; renderer.shadowMap.autoUpdate = auto;
    skip.forEach((o, i) => { o.visible = was[i]; });
    for (const o of small) o.visible = true;
  }

  // ---------- the canvas: far scales, the labels, the scale, the levels ----------
  function paint() {
    const z = st.z;
    st.painted = (st.painted || 0) + 1;
    over.paint((g, W, H) => {
      const kFar = smooth(4.6, 5.2, z), kSys = smooth(7.6, 8.6, z), kNear = 1 - smooth(4.6, 5.0, z);
      const camPos = cam.position;
      // labels never cover one another; the body's own mark comes first
      const me = z < 7.6 ? project(st.focus) : null;
      const taken = me ? [[me[0] - 20, me[1] - 20, me[0] + 60, me[1] + 40]] : [];
      // the planet: its limb, the air over it, parallels and meridians on the near side
      if (kFar > 0.01 && kSys < 0.99) {
        g.save(); g.globalAlpha = kFar * (1 - kSys);
        const dC = camPos.distanceTo(planetC), view = v.subVectors(camPos, planetC).normalize().clone();
        const limb = (R) => {
          const c = planetC.clone().addScaledVector(view, R * R / dC), r = R * Math.sqrt(Math.max(0, 1 - R * R / (dC * dC)));
          const a = new THREE.Vector3().crossVectors(view, Math.abs(view.y) < 0.9 ? up : new THREE.Vector3(1, 0, 0)).normalize(), b = new THREE.Vector3().crossVectors(view, a);
          ring(g, c, a, b, r, 160);
        };
        limb(planetR); g.fillStyle = 'rgba(6, 30, 40, 0.9)'; g.fill(); g.strokeStyle = INK.calm; g.lineWidth = 2.5; g.stroke();
        limb(planetR + 100000); g.strokeStyle = 'rgba(143,211,224,0.25)'; g.lineWidth = 1.5; g.stroke();
        const front = p => fp.subVectors(p, planetC).dot(v.subVectors(camPos, p)) > 0;
        g.strokeStyle = 'rgba(143,211,224,0.16)'; g.lineWidth = 1;
        const ax = new THREE.Vector3(1, 0, 0), az = new THREE.Vector3(0, 0, 1);
        for (let k = -5; k <= 5; k++) { const lat = k * Math.PI / 12; ring(g, planetC.clone().addScaledVector(up, planetR * Math.sin(lat)), ax, az, planetR * Math.cos(lat), 96, front); g.stroke(); }
        for (let k = 0; k < 6; k++) { const lon = k * Math.PI / 6; ring(g, planetC, up, new THREE.Vector3(Math.cos(lon), 0, Math.sin(lon)), planetR, 96, front); g.stroke(); }
        // the day's route and station ST-400 with its ring
        g.beginPath(); let on = false;
        for (const p of route) { const q = project(v.set(...p)); if (!q) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; }
        g.strokeStyle = INK.route; g.lineWidth = 3; g.stroke();
        const sc = new THREE.Vector3(station.x, station.y, station.z);
        ring(g, sc, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), 12000, 64); g.strokeStyle = INK.calm; g.lineWidth = 2; g.stroke();
        mark(g, sc, 'ST-400', `${dist(station.y - ground)} над городом`, INK.text, 7, taken);
        mark(g, v.set(0, ground, 0).clone(), 'Город · космопорт', 'ярусы 0–560 м', INK.calm, 5, taken);
        g.restore();
      }
      // the system: the star, the orbits, the belt, the planets, the gate
      if (kSys > 0.01) {
        g.save(); g.globalAlpha = kSys;
        const sp = project(star);
        if (sp) { const gr = g.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], 40); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(sp[0] - 40, sp[1] - 40, 80, 80); }
        for (const b of BODIES) { ring(g, star, eU, eW, b.r, 128); g.strokeStyle = b.ours ? 'rgba(143,211,224,0.6)' : 'rgba(143,211,224,0.28)'; g.lineWidth = b.ours ? 2 : 1.2; g.stroke(); }
        g.setLineDash([2, 7]); ring(g, star, eU, eW, BELT, 160); g.strokeStyle = 'rgba(215,230,234,0.35)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
        for (const b of [...BODIES].sort((a, c) => (c.ours ? 1 : 0) - (a.ours ? 1 : 0))) mark(g, ecl(b.r, b.a), b.name, b.sub || '', b.ours ? INK.calm : INK.text, b.size, taken);
        mark(g, star, 'Звезда', 'жёлтый карлик', INK.text, 0, taken);
        const gp = ecl(GATE.r, GATE.a), gq = project(gp);
        if (gq) { g.strokeStyle = INK.attention; g.lineWidth = 2.5; g.beginPath(); g.ellipse(gq[0], gq[1], 9, 13, 0, 0, Math.PI * 2); g.stroke(); }
        mark(g, gp, GATE.name, GATE.sub, INK.attention, 0, taken);
        text(g, 'Названия рабочие', W - 16, H - 14, 16, INK.dim, {align: 'right'});
        g.restore();
      }
      // places, the metro, the giant, the ship: each at the scales where it means something
      if (kNear > 0.01) {
        g.save(); g.globalAlpha = kNear;
        for (const p of places) {
          if (z < p.range[0] || z > p.range[1]) continue;
          if (p.line) {
            g.beginPath(); let on = false;
            for (const q of p.line) { const r = project(v.set(...q)); if (!r) { on = false; continue; } on ? g.lineTo(r[0], r[1]) : g.moveTo(r[0], r[1]); on = true; }
            g.setLineDash([10, 8]); g.strokeStyle = 'rgba(143,211,224,0.7)'; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
            continue;
          }
          const at = typeof p.at === 'function' ? p.at() : p.at;
          if (!at) continue;
          mark(g, v.set(...at).clone(), p.name, p.sub, p.color || INK.text, 5, taken);
        }
        g.restore();
        if (kNear > 0.3) levels(g, W, H, kNear);
      }
      // you: an arrow along the heading, a pulse around it
      if (me) {
        const pulse = Math.max(0, (st.t * 1.2) % 1);
        g.strokeStyle = `rgba(242,179,61,${0.8 * (1 - pulse)})`; g.lineWidth = 2;
        g.beginPath(); g.arc(me[0], me[1], 8 + 26 * pulse, 0, Math.PI * 2); g.stroke();
        const a = Math.atan2(Math.sin(st.heading - st.yaw), Math.cos(st.heading - st.yaw));
        g.save(); g.translate(me[0], me[1]); g.rotate(-a);
        g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath();
        g.fillStyle = INK.attention; g.fill(); g.restore();
        text(g, 'Вы', me[0] + 16, me[1] + 30, 26, INK.attention, {weight: 700});
      }
      // the scales, the current one lit, and the scale bar, each on a dark band
      g.fillStyle = 'rgba(3, 12, 16, 0.82)'; g.fillRect(0, 0, W, 50); g.fillRect(0, H - 52, 300, 52);
      const names = STOPS.map((s, i) => i === 0 ? st.here : s.name);
      let x = 18;
      const near = nearest();
      names.forEach((n, i) => {
        const on = i === near;
        text(g, n, x, 35, 26, on ? INK.attention : INK.dim, {weight: on ? 700 : 500});
        x += (g.measureText ? g.measureText(n).width : n.length * 14) + 14;
        if (i < names.length - 1) { text(g, '›', x - 6, 35, 26, INK.dim); x += 12; }
      });
      text(g, 'колесо · − =', W - 16, 35, 20, INK.dim, {align: 'right'});
      const mpp = Math.pow(10, z) / W;
      let L = Math.pow(10, Math.floor(Math.log10(mpp * 160)));
      for (const k of [5, 2]) if (L * k / mpp <= 170) { L *= k; break; }
      const px = L / mpp;
      g.strokeStyle = INK.text; g.lineWidth = 2;
      g.beginPath(); g.moveTo(20, H - 30); g.lineTo(20, H - 22); g.lineTo(20 + px, H - 22); g.lineTo(20 + px, H - 30); g.stroke();
      text(g, dist(L), 28 + px, H - 18, 24, INK.text, {weight: 600});
    });
  }
  // a dot, a leader and a name, up to the right or else up to the left; a label that would cover another is left out
  function mark(g, p, name, sub, color, r, taken) {
    const q = project(p);
    if (!q || q[0] < 10 || q[1] < 50 || q[0] > over.W - 10 || q[1] > over.H - 10) return;
    const w = 12 + Math.max(name.length * 15, (sub || '').length * 11);
    const hit = b => taken && taken.some(t => t[0] < b[2] && b[0] < t[2] && t[1] < b[3] && b[1] < t[3]);
    let side = 1, box = [q[0] + 10, q[1] - 48, q[0] + 10 + w, q[1] + 2];
    if (hit(box) || box[2] > over.W - 140) { side = -1; box = [q[0] - 10 - w, q[1] - 48, q[0] - 10, q[1] + 2]; }
    if (r) { g.beginPath(); g.arc(q[0], q[1], r, 0, Math.PI * 2); g.fillStyle = color; g.fill(); }   // the dot always shows
    if (hit(box) || box[0] < 4) return;
    if (taken) taken.push(box);
    g.strokeStyle = 'rgba(143,211,224,0.5)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(q[0] + 3 * side, q[1] - 3); g.lineTo(q[0] + 12 * side, q[1] - 14); g.stroke();
    // a dark plate under the words, so they read over the hologram
    g.fillStyle = 'rgba(3, 12, 16, 0.7)'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    const tx = side > 0 ? box[0] + 6 : box[2] - 6, align = side > 0 ? 'left' : 'right';
    text(g, name, tx, q[1] - 24, 26, color, {weight: 600, align});
    if (sub) text(g, sub, tx, q[1] - 3, 19, INK.dim, {align});
  }
  // the city in tiers, as a ruler of levels at the side, and where the body is on it
  function levels(g, W, H, k) {
    const lv = (st.feet - ground) / LEVEL_M;
    if (lv < -60 || lv > 260) return;
    const x = W - 40, y0 = 66, y1 = H - 60, L0 = -40, L1 = 200;
    const Y = l => y1 - (l - L0) / (L1 - L0) * (y1 - y0);
    g.save(); g.globalAlpha = k;
    g.fillStyle = 'rgba(3, 12, 16, 0.75)'; g.fillRect(x - 128, y0 - 8, W - x + 128, y1 - y0 + 16);
    const tiers = [[L0, 0, 'глубины', 'rgba(90,140,170,0.22)'], [0, 91, 'площадь', 'rgba(242,179,61,0.2)'], [91, L1, 'верх', 'rgba(143,211,224,0.16)']];
    for (const [a, b, n, c] of tiers) {
      g.fillStyle = c; g.fillRect(x, Y(b), 14, Y(a) - Y(b));
      g.save(); g.translate(x + 30, (Y(a) + Y(b)) / 2); g.rotate(-Math.PI / 2); text(g, n, 0, 0, 16, INK.dim, {align: 'center'}); g.restore();
    }
    g.strokeStyle = INK.line; g.lineWidth = 1; g.strokeRect(x, y0, 14, y1 - y0);
    for (const [l, n] of [[43, 'ангары'], [51, 'ремонт'], [69, 'порт'], [91, 'узел'], [160, 'дом']]) {
      g.fillStyle = INK.calm; g.fillRect(x - 4, Y(l) - 1, 18, 2);
      text(g, `${n} ${l}`, x - 10, Y(l) + 6, 17, INK.text, {align: 'right'});
    }
    const yy = Y(Math.max(L0, Math.min(L1, lv)));
    g.fillStyle = 'rgba(3, 12, 16, 0.95)'; g.fillRect(x - 124, yy - 14, 112, 28);
    g.fillStyle = INK.attention; g.beginPath(); g.moveTo(x - 2, yy); g.lineTo(x - 12, yy - 7); g.lineTo(x - 12, yy + 7); g.closePath(); g.fill();
    text(g, `вы · ${Math.round(lv)}`, x - 16, yy + 7, 20, INK.attention, {weight: 700, align: 'right'});
    g.restore();
  }
  const nearest = () => STOPS.reduce((b, s, i) => Math.abs(s.z - st.z) < Math.abs(STOPS[b].z - st.z) ? i : b, 0);

  return {
    root,
    // a stop further out (+1) or nearer (−1); the player's choice holds until the wrist goes down
    zoom(d) { st.target = Math.max(0, Math.min(STOPS.length - 1, (st.manual ? st.target : nearest()) + d)); st.manual = true; },
    to(i) { st.target = i; st.z = STOPS[i].z; st.manual = true; },
    get state() { return {z: st.z, stop: nearest(), name: STOPS[nearest()].name, manual: st.manual, open: st.open, painted: st.painted, stats: st.stats}; },
    refresh() { solid = null; },
    // each frame: open (the wrist is up on the map), where the eyes are and which way they look, the scale the context asks for
    update({open, eyes, look, here = 'Здесь', auto = 0, dt = 1 / 60}) {
      dt = Math.max(0, dt);   // the first frame of the page can come a hair before its start
      st.t += dt; solidAge++;
      if (open && !st.open) { st.manual = false; st.z = STOPS[auto].z; }
      st.open = open;
      if (!open) return false;
      if (!st.manual) st.target = auto;
      const z0 = st.z;
      st.z += (STOPS[st.target].z - st.z) * Math.min(1, dt * 4);
      if (Math.abs(STOPS[st.target].z - st.z) < 1e-3) st.z = STOPS[st.target].z;
      st.focus.copy(eyes); st.feet = eyes.y - 1.65; st.here = here;
      dir.copy(look); if (Math.hypot(dir.x, dir.z) > 0.05) st.heading = angMix(st.heading, Math.atan2(-dir.x, -dir.z), Math.min(1, dt * 6));
      placeCamera();
      const moving = Math.abs(st.z - z0) > 1e-4;
      const kRt = 1 - smooth(4.7, 5.3, st.z);
      holoView.visible = kRt > 0.01;
      holoView.material.opacity = kRt * (0.9 + 0.05 * Math.sin(st.t * 31));
      // up close the hologram is redrawn 15 times a second at 60 fps, the city 7.5 times, and every other frame while the scale moves
      if (st.frame++ % (moving ? 2 : st.z < 3 ? 4 : 8) === 0) { if (holoView.visible) renderHolo(); paint(); }
      return true;
    },
  };
}
