// ================= wave 2: the freighter from outside — wear, panel lines, a cargo read, greeble, lights, hit scars =================
// Research: cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md (techniques are numbered as there, «Т№»).
// Nothing here moves the hull's walls: it dresses them. Everything static is merged per material (one draw per kind of thing),
// moving parts carry userData.cb so the static batcher (06h) leaves them alone.
const SHIPVIS = { wear: .38, hits: 0, seenWear: 0, scorch: [], fx: [], rams: [], roofLamps: [], rampLamps: [], light: 'normal', lightK: {}, t: 0 };
// ---------- merge helper: [geometry, matrix] pairs -> one geometry (UVs kept as the source geometry's) ----------
const _sxq = new T.Quaternion(), _sxe = new T.Euler();
function sxM(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { return new T.Matrix4().compose(V(x, y, z), _sxq.setFromEuler(_sxe.set(rx, ry, rz)), V(sx, sy, sz)); }
function sxMerge(parts, mat, parent = SHIP, cast = true) {
  if (!parts.length) return null;
  const m = new T.Mesh(bakeParts(parts.map(([g, M4]) => [g, M4, (i, u, v) => [u, v]])), mat);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const SXU = new T.BoxGeometry(1, 1, 1), SXC = new T.CylinderGeometry(1, 1, 1, 12), SXC6 = new T.CylinderGeometry(1, 1, 1, 6);
// ---------- Т7/Т3/Т5/Т12: wear as a shader mask, panel lines as shader decals, hit scars from the direction of fire ----------
// One patch on the four hull materials. It works in ship-local space (uShipInv), so the same panel grid and grime follow the
// ship wherever it flies, and it switches itself off outside the ship's box (the station shares these materials).
const SHW = { inv: { value: new T.Matrix4() }, wear: { value: SHIPVIS.wear }, sc: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) } };
function shipWearPatch(mat, kind) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShipInv = SHW.inv; sh.uniforms.uWear = SHW.wear; sh.uniforms.uScorch = SHW.sc;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uShipInv; varying vec3 vSL; varying vec3 vSN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 swp = modelMatrix * vec4(transformed, 1.0); vSL = (uShipInv * swp).xyz; vSN = normalize(mat3(uShipInv) * mat3(modelMatrix) * objectNormal); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uWear; uniform vec4 uScorch[8]; varying vec3 vSL; varying vec3 vSN;
float swH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float swN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(swH(i), swH(i + vec3(1,0,0)), f.x), mix(swH(i + vec3(0,1,0)), swH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(swH(i + vec3(0,0,1)), swH(i + vec3(1,0,1)), f.x), mix(swH(i + vec3(0,1,1)), swH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float swGrime = 0., swChip = 0., swLine = 0., swSc = 0., swGlow = 0.;
if (abs(vSL.x) < 8.5 && vSL.y > -1.5 && vSL.y < 9.5 && vSL.z > -19.5 && vSL.z < 16.) {
  vec3 an = abs(vSN);
  vec2 pc = an.x > an.y && an.x > an.z ? vSL.zy : (an.y > an.z ? vSL.xz : vSL.xy);
  vec2 q = pc / vec2(1.6, 1.1); q.x += step(1., mod(floor(q.y), 2.)) * .5;
  vec2 fq = min(fract(q), 1. - fract(q)) * vec2(1.6, 1.1);
  swLine = 1. - smoothstep(.006, .018, min(fq.x, fq.y));
  float streak = swN(vec3(vSL.x * 2.3 + vSL.z * 1.7, vSL.y * .22, vSL.z * .4));
  float n = swN(vSL * 1.6) * .6 + swN(vSL * 5.1) * .4;
  swGrime = clamp((1. - smoothstep(.6, 3.6, vSL.y)) * .6 + (streak - .45) * .9 + (n - .5) * .5, 0., 1.) * uWear;
  swChip = smoothstep(.74, .8, swN(vSL * 8.7 + 3.)) * smoothstep(.3, .6, n) * uWear * ${kind.toFixed(2)};
  for (int i = 0; i < 8; i++) { vec4 s = uScorch[i]; if (s.w > 0.) {
    float d = distance(vSL, s.xyz) * (.8 + .5 * swN(vSL * 5.)); float k = 1. - smoothstep(.15, 1.25, d);
    swSc = max(swSc, k); swGlow = max(swGlow, k * k * clamp(s.w - 1., 0., 1.)); } }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.58, .6, .62), swChip);
  diffuseColor.rgb *= (1. - swLine * .5) * (1. - swGrime * .42) * (1. - swSc * .82);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + swGrime * .25 + swSc * .3 - swChip * .25, .04, 1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .38, .1) * swGlow * 2.5;');
  };
  mat.customProgramCacheKey = () => 'shipwear' + kind;
  mat.needsUpdate = true;
}
// kind = how much paint chips off it: painted parts show bare metal under, bare steel only grimes
shipWearPatch(M.hull, .8); shipWearPatch(M.hullDark, .5); shipWearPatch(M.paint, 1); shipWearPatch(M.steel, .2);
function shipWearSync() {
  SHIP.updateMatrixWorld(); SHW.inv.value.copy(SHIP.matrixWorld).invert(); SHW.wear.value = SHIPVIS.wear;
  SHIPVIS.scorch.forEach((s, i) => { if (i < 8) SHW.sc.value[i].set(s.p.x, s.p.y, s.p.z, s.w); });
}
// a scar on the hull where a bolt came from: ray from the zone centre toward the shooter, out to the hull's box
const SHIPBOX = { x: 4.45, y0: .45, y1: 6.85, z0: -17.2, z1: 13.1 };
function hullPointToward(from, dir, out) {
  let t = 1e9;
  for (const [o, d, lo, hi] of [[from.x, dir.x, -SHIPBOX.x, SHIPBOX.x], [from.y, dir.y, SHIPBOX.y0, SHIPBOX.y1], [from.z, dir.z, SHIPBOX.z0, SHIPBOX.z1]]) {
    if (Math.abs(d) < 1e-6) continue; const tt = ((d > 0 ? hi : lo) - o) / d; if (tt > 0) t = Math.min(t, tt);
  }
  return out.copy(from).addScaledVector(dir, t === 1e9 ? 0 : t * .97);
}
const MOD_ZONE_Z = { engine: 8, shield: -3, life: -6, gunL: -14, gunR: -14 };
function shipScar(mod, worldFrom) {
  const c = V(0, 3, MOD_ZONE_Z[mod] !== undefined ? MOD_ZONE_Z[mod] : 0), d = V();
  if (worldFrom) { SHIP.worldToLocal(d.copy(worldFrom)); d.sub(c).normalize(); } else d.set(Math.random() - .5, Math.random() * .6, Math.random() - .5).normalize();
  if (mod === 'gunL') d.x = -Math.abs(d.x) - .3; if (mod === 'gunR') d.x = Math.abs(d.x) + .3; d.normalize();
  const p = hullPointToward(c, d, V());
  SHIPVIS.scorch.push({ p, w: 2, mod }); if (SHIPVIS.scorch.length > 8) SHIPVIS.scorch.shift();
  SHIPVIS.hits++; SHIPVIS.wear = Math.min(.95, .38 + SHIPVIS.hits * .045);
  shipFx(p, d);
  return p;
}
// sparks and a puff of smoke at the scar: a small pool, sprites in ship space
const SXFX = (() => {
  const smokeT = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(60,58,56,.85)'); g.addColorStop(1, 'rgba(60,58,56,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const pool = [];
  for (let i = 0; i < 6; i++) {
    const sm = new T.Sprite(new T.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0 })); sm.visible = false; sm.userData.cb = 1; SHIP.add(sm);
    const sp = lamp(SHIP, 0, 0, 0, 0xffb060, .5, 0); sp.visible = false; sp.userData.cb = 1;
    pool.push({ sm, sp, t: 9, v: V(), at: V() });
  }
  return { pool, i: 0 };
})();
function shipFx(p, d) { const f = SXFX.pool[SXFX.i++ % SXFX.pool.length]; f.t = 0; f.at.copy(p); f.v.copy(d).multiplyScalar(1.6).add(V(0, .5, 0)); f.sm.visible = f.sp.visible = true; }
function shipFxTick(dt) {
  for (const f of SXFX.pool) {
    if (f.t > 3) { if (f.sm.visible) f.sm.visible = f.sp.visible = false; continue; }
    f.t += dt; const k = f.t / 3;
    f.sm.position.copy(f.at).addScaledVector(f.v, f.t); const s = .6 + k * 2.6; f.sm.scale.set(s, s, 1); f.sm.material.opacity = .7 * (1 - k);
    f.sp.position.copy(f.at); f.sp.material.color.setRGB(4, 1.8, .6).multiplyScalar(Math.max(0, 1 - f.t * 2.5) * (Math.random() < .5 ? 1 : .3)); f.sp.scale.setScalar(.4 + Math.random() * .5);
  }
  for (const s of SHIPVIS.scorch) if (s.w > 1) s.w = Math.max(1, s.w - dt * .35);   // the glow cools in about 3 s, the scar stays
}
// read wave 1's damage log (06j's WEAR, written only there): each new hull hit leaves a scar facing its shooter
function shipWearWatch() {
  let W; try { W = WEAR; } catch (err) { return; }
  if (W.length < SHIPVIS.seenWear) SHIPVIS.seenWear = 0;   // a fresh run cleared it
  while (SHIPVIS.seenWear < W.length) {
    const e = W[SHIPVIS.seenWear++]; if (!e || !(e.dmg > 0) || !MOD_ZONE_Z.hasOwnProperty(e.mod)) continue;
    let from = null; try { const p = PIRS.find(q => q.name === e.src); if (p) from = p.pos; } catch (err) {}
    shipScar(e.mod, from);
  }
}

{
  const g = SHIP;
  // ---------- Т2/Т1: standard containers clamped on the flanks: you see it is a freighter, and what it carries for itself ----------
  // A saddle rack on each hold flank ahead of the nacelles, three slots by two tiers; one slot stands empty with its clamps open.
  // The boxes are the ship's own stores (water, spares, the spare modules of 06m), a smaller cousin of the 8 ЕГ cargo box.
  const cTex = canvasTex(256, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9aa3ab'); gr.addColorStop(1, '#7d868e'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let y = 16; y < h - 8; y += 13) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(10, y + 2, w - 20, 3); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(10, y, w - 20, 2); }
    c.fillStyle = '#c4572b'; c.fillRect(8, 30, w - 16, 26); c.fillStyle = '#F3F1EC'; c.font = '700 22px ' + FT; c.fillText('ЗАПАС · 1 ЕГ', 16, 51);
    c.fillStyle = 'rgba(20,24,28,.8)'; c.font = '700 30px ' + FM; c.fillText('К-12', 16, 110); c.font = '500 18px ' + FM; c.fillText('КРЕПЛ. ТИП С', 16, 140);
    c.fillStyle = '#e3b021'; c.fillRect(8, h - 26, w - 16, 8);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h);
  });
  const cMat = std({ map: cTex, metalness: .3, roughness: .55 });
  const boxes = [], frame = [], clampsY = [], S2 = 1.15;
  for (const s of [-1, 1]) {
    const x = s * 5.12;
    // the rack: two rails per tier and three uprights, bolted to the flank ribs
    for (const y of [1.3, 2.55, 3.8]) frame.push([SXU, sxM(x, y, .45, 1.32, .09, 4.05)]);
    for (const z of [-1.55, .45, 2.45]) frame.push([SXU, sxM(x + s * .6, 2.55, z, .09, 2.6, .09)], [SXU, sxM(s * 4.55, 2.55, z, .18, 2.6, .14)]);
    for (let tier = 0; tier < 2; tier++) for (let k = 0; k < 3; k++) {
      const z = -.9 + k * 1.3, y = 1.36 + tier * 1.25 + S2 / 2;
      if (s > 0 && tier === 1 && k === 2) { clampsY.push([SXU, sxM(x, y - S2 / 2 + .06, z, .5, .1, .14, 0, 0, s * .9)]); continue; }   // the empty slot: clamp swung open
      boxes.push([SXU, sxM(x, y, z, S2, S2, S2, 0, ((tier + k) % 2) * Math.PI)]);
      for (const dz of [-1, 1]) clampsY.push([SXU, sxM(x, y + S2 / 2 + .04, z + dz * .4, .9, .08, .12)]);
    }
    // the solid for walkers in the hangar (the rack hangs 1.3 m up: the box goes to the floor, as the hull's own does)
    SOL.push({ x0: Math.min(s * 4.45, s * 5.85), x1: Math.max(s * 4.45, s * 5.85), y0: -1, y1: 4.0, z0: -1.65, z1: 2.55, ext: 1 });
  }
  sxMerge(boxes, cMat); sxMerge(frame, M.steel); sxMerge(clampsY, M.yellow);
  SHIPVIS.cMat = cMat;

  // ---------- Т4: greeble in groups, with calm plates between (70/30) ----------
  // Each cluster is one merged mesh. The flank's middle (the К-12 lettering, the saddle rack) and the habitat's amber band stay bare.
  const r = rng(212);
  const cluster = (x0, x1, y0, y1, z0, z1, n, face, mat) => {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const kind = r(), y = lerp(y0, y1, r()), z = lerp(z0, z1, r()), x = lerp(x0, x1, r());
      if (kind < .45) { const w = .12 + r() * .45, h = .08 + r() * .35, d = .08 + r() * .3; parts.push([SXU, face === 'x' ? sxM(x, y, z, d, h, w) : face === 'y' ? sxM(x, y, z, w, d, h) : sxM(x, y, z, w, h, d)]); }
      else if (kind < .75) { const L = .4 + r() * 1.6, rr = .025 + r() * .045; parts.push([SXC6, face === 'x' ? sxM(x, y, z, rr, L, rr, Math.PI / 2) : face === 'y' ? sxM(x, y, z, rr, L, rr, 0, 0, Math.PI / 2) : sxM(x, y, z, rr, L, rr, 0, 0, Math.PI / 2)]); }
      else { const rr = .06 + r() * .12; parts.push([SXC, face === 'x' ? sxM(x, y, z, rr, .06, rr, 0, 0, Math.PI / 2) : face === 'y' ? sxM(x, y, z, rr, .06, rr) : sxM(x, y, z, rr, .06, rr, Math.PI / 2)]); }
    }
    return parts;
  };
  const gS = [], gD = [];
  for (const s of [-1, 1]) {
    const xo = s * 4.5;
    gS.push(...cluster(xo, xo + s * .05, 4.95, 6.2, 9.4, 11.7, 22, 'x'), ...cluster(xo, xo + s * .05, 4.95, 6.2, -1.7, -.4, 12, 'x'));   // flank, aft and fore of the lettering
    gD.push(...cluster(s * 1.55, s * 2.6, 4.45, 4.5, -10.6, -9.0, 10, 'y'), ...cluster(s * 1.55, s * 2.6, 4.45, 4.5, -4.6, -3.0, 8, 'y'));   // habitat roof beside the radiators
    gD.push(...cluster(s * 3.1, s * 4.2, 6.6, 6.9, 12.2, 12.4, 10, 'z'));   // the stern above the ramp
  }
  gD.push(...cluster(-2.2, 2.2, .3, .4, -1.5, 3.5, 18, 'y'));   // the keel: sensor pods and drains, seen from below on the pad approach
  sxMerge(gS, M.steel, g, false); sxMerge(gD, M.hullDark, g, false);

  // ---------- Т1: the nacelles read as engines: pylons, intake grilles, heat-shield petals ----------
  const nac = [], nacD = [];
  for (const s of [-1, 1]) {
    const x = s * 5.6;
    for (const [y, z] of [[4.2, 6.2], [2.0, 6.2], [4.2, 10.8], [2.0, 10.8]]) nac.push([SXU, sxM(s * 4.75, y, z, 1.0, .16, .5, 0, 0, s * (y > 3 ? -.35 : .35))]);
    nacD.push([new T.CylinderGeometry(1, 1, 1, 24), sxM(x, 3.1, 3.92, 1.28, .06, 1.28, Math.PI / 2)]);
    for (let i = 0; i < 6; i++) nac.push([SXU, sxM(x, 3.1, 3.86, 2.3, .07, .06, 0, 0, i * Math.PI / 6)]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; nac.push([SXU, sxM(x + Math.cos(a) * 1.42, 3.1 + Math.sin(a) * 1.42, 13.35, .5, .06, .9, -.18 * Math.sin(a), .18 * Math.cos(a), a)]); }
  }
  sxMerge(nac, M.steel); sxMerge(nacD, M.black, g, false);

  // ---------- Т25: the ramp's hydraulic rams (barrel on the frame, rod on the ramp), redrawn as the ramp moves ----------
  const ramM = std({ color: 0xb7a07c, metalness: .9, roughness: .25 });
  for (const s of [-1, 1]) {
    const barrel = new T.Mesh(new T.CylinderGeometry(.09, .09, 1, 12), M.hullDark), rod = new T.Mesh(new T.CylinderGeometry(.045, .045, 1, 10), ramM);
    barrel.userData.cb = rod.userData.cb = 1; barrel.castShadow = rod.castShadow = false; g.add(barrel, rod);
    const lug = box(.12, .18, .3, M.steel, s * 3.06, .12, 1.6, SH.rampPiv); lug.castShadow = false;
    SHIPVIS.rams.push({ A: V(s * 3.2, 3.1, 12.45), Bl: V(s * 3.06, .15, 1.6), barrel, rod });
  }

  // ---------- Т9/Т8: zone colours and stencils outside ----------
  // cargo = hazard yellow on the roof doors' meeting edge and the ramp; crew/airlock = EVA orange; weapons = red at the nose cheeks
  const hazV = std({ roughness: .55, map: canvasTex(32, 128, (c, w, h) => { c.fillStyle = '#e3b021'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181b'; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(0, i * 16); c.lineTo(0, i * 16 + 8); c.lineTo(w, i * 16 + 8 + 32); c.lineTo(w, i * 16 + 32); c.fill(); } }) });
  hazV.map.wrapS = hazV.map.wrapT = T.RepeatWrapping; hazV.map.repeat.set(1, 34);
  for (const R of SH.roof) { const hz = box(.4, .02, 13.6, hazV, -R.s * 4.08, .16, 0, R.piv); hz.castShadow = false; }
  const red = std({ color: 0xa82a22, roughness: .5, metalness: .2 });
  for (const s of [-1, 1]) slab(Math.min(s * 2.95, s * 2.975), Math.max(s * 2.95, s * 2.975), 1.95, 2.12, -15.85, -13.3, red).castShadow = false;
  { const eva = SH.al.eva;   // the airlock collar on the port hull: a ring you can see from the tug and from the hangar floor
    const ring = new T.Mesh(new T.TorusGeometry(.95, .09, 8, 28), eva); ring.rotation.y = Math.PI / 2; ring.scale.set(1, 1.25, 1); ring.position.set(-3.82, 2.27, -6.175); g.add(ring);
    for (const z of [-6.95, -5.4]) slab(-3.86, -3.76, 1.1, 3.45, z - .05, z + .05, eva).castShadow = false;
    slab(-3.86, -3.76, 3.4, 3.5, -6.95, -5.4, eva).castShadow = false; slab(-3.86, -3.76, 1.05, 1.15, -6.95, -5.4, eva).castShadow = false; }
  // the stencil sheet: one canvas, one merged transparent mesh for every outside marking
  const ST = [
    ['ШЛЮЗ 1', '#15181c', 0], ['ТОЧКА БУКСИРОВКИ', '#15181c', 0], ['ОПАСНО · ВЫХЛОП', '#a82a22', 0], ['НЕ НАСТУПАТЬ', '#15181c', 0],
    ['S1 · ЛИНИЯ ОГНЯ', '#a82a22', 0], ['ВЕРХНЯЯ ПОГРУЗКА · 16 ЕГ', '#15181c', 0], ['К-12 · ПРИПИСКА СТ-400', '#15181c', 0], ['ЗАПАСЫ · КРЕПЛ. С', '#15181c', 0],
  ];
  const stT = canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.textBaseline = 'middle';
    ST.forEach(([t, col], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; c.fillStyle = col; c.globalAlpha = .82; c.font = '700 54px ' + FT; c.fillText(t, x + 12, y + 66, 488); c.globalAlpha = 1; });
    c.globalCompositeOperation = 'destination-out'; const rr = rng(5); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${.3 + rr() * .5})`; c.fillRect(rr() * w, rr() * h, 1 + rr() * 9, 1 + rr() * 3); } c.globalCompositeOperation = 'source-over'; });
  const stM = new T.MeshStandardMaterial({ map: stT, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const stParts = [], plane = new T.PlaneGeometry(1, 1);
  const stencil = (i, w, x, y, z, ry, rx = 0) => {
    const u0 = (i % 2) * .5, v1 = 1 - Math.floor(i / 2) * .25;
    stParts.push([plane, sxM(x, y, z, w, w / 4, 1, rx, ry), (k, u, v) => [u0 + u * .5, v1 - .25 + v * .25]]);
  };
  stencil(0, 1.1, -3.87, 3.72, -6.175, -Math.PI / 2);
  for (const s of [-1, 1]) {
    stencil(1, 1.2, s * 3.65, 1.5, 12.36, 0); stencil(2, 1.6, s * 6.99, 3.1, 11.6, s * Math.PI / 2);
    stencil(4, 1.2, s * 2.957, 1.75, -12.6, s * Math.PI / 2); stencil(3, 1.2, s * 2.3, 4.37, -6.8, 0, -Math.PI / 2);
  }
  stencil(5, 3.4, 4.335, 6.15, 5.0, Math.PI / 2); stencil(6, 2.4, -4.335, 6.15, 7.5, -Math.PI / 2);
  { const m = new T.Mesh(bakeParts(stParts.map(p => [p[0], p[1], p[2]])), stM); m.renderOrder = 1; g.add(m); }

  // ---------- Т10: running lights embedded in the hull, not stuck on ----------
  // formation strips (pale green) along the hold's upper edge and the habitat's skirt; red/green chine strips at the nose;
  // a white strip on the stern; amber marker lamps on the roof doors and the ramp, lit while they move or stand open
  const form = glow(0x9cffc0, 1.15), navR = glow(0xe2574c, 2.2), navG = glow(0x7fd8a0, 2.2), stern = glow(0xfff3dc, 1.6);
  SHIPVIS.form = form;
  const fp = [];
  for (const s of [-1, 1]) {
    fp.push([SXU, sxM(s * 4.49, 6.45, 5, .02, .05, 13.8)], [SXU, sxM(s * 3.79, 1.42, -9.15, .02, .04, 4.1)], [SXU, sxM(s * 3.79, 1.42, -3.93, .02, .04, 2.65)]);
    sxMerge([[SXU, sxM(s * 2.97, 2.26, -14.4, .02, .035, 2.8)]], s < 0 ? navR : navG, g, false);
  }
  sxMerge(fp, form, g, false);
  sxMerge([[SXU, sxM(0, 6.72, 12.33, 6.2, .04, .02)]], stern, g, false);
  for (const R of SH.roof) for (const z of [-6.6, -2, 2.6, 6.6]) { const l = lamp(R.piv, -R.s * 4.24, .2, z, 0xf0a030, .45, 0); l.userData.cb = 1; SHIPVIS.roofLamps.push(l); }
  for (const s of [-1, 1]) for (const z of [.5, 2.5, 4.4]) { const l = lamp(SH.rampPiv, s * 2.92, .14, z, 0xf0a030, .35, 0); l.userData.cb = 1; SHIPVIS.rampLamps.push(l); }
}

// ---------- per frame: rams, marker lamps, the scar pool, the wear uniforms ----------
const _rA = V(), _rB = V(), _rD = V(), _rY = V(0, 1, 0);
function shipExtTick(dt) {
  SHIPVIS.t += dt;
  shipWearWatch(); shipWearSync(); shipFxTick(dt);
  for (const R of SHIPVIS.rams) {
    SH.rampPiv.updateMatrix(); _rB.copy(R.Bl).applyMatrix4(SH.rampPiv.matrix); _rA.copy(R.A);
    _rD.copy(_rB).sub(_rA); const L = _rD.length(); _rD.normalize();
    const bl = .75, rl = Math.max(.3, L - .55);
    R.barrel.quaternion.setFromUnitVectors(_rY, _rD); R.barrel.scale.set(1, bl, 1); R.barrel.position.copy(_rA).addScaledVector(_rD, bl / 2);
    R.rod.quaternion.copy(R.barrel.quaternion); R.rod.scale.set(1, rl, 1); R.rod.position.copy(_rB).addScaledVector(_rD, -rl / 2);
  }
  const roofMoving = SH.roofA > .01 && SH.roofA < .99, rampMoving = SH.ramp > .01 && SH.ramp < .99, blink = (SHIPVIS.t % .8) < .4;
  for (const l of SHIPVIS.roofLamps) l.material.color.setRGB(1.9, 1.2, .25).multiplyScalar(roofMoving ? (blink ? 2.2 : .2) : SH.roofA > .5 ? 1 : 0);
  for (const l of SHIPVIS.rampLamps) l.material.color.setRGB(1.9, 1.2, .25).multiplyScalar(rampMoving ? (blink ? 2.2 : .2) : SH.ramp > .5 ? 1 : 0);
}
