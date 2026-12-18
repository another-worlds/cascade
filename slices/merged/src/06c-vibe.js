// ================= the stations live: people, drones, traffic, ads, dust, light =================
// All cheap: sprites, points, a few boxes. No new real lights.
const VIBE = { ads: [], drones: [], people: [], traffic: [], chase: [], vents: [], adT: 0 };
// ---------- a person: helmet, torso, legs that swing ----------
function person(parent, suit = 0x4e5b66, accent = 0xf0b22e) {
  const g = new T.Group(); parent.add(g);
  const sm = std({ color: suit, roughness: .8 }), am = std({ color: accent, roughness: .5 });
  const legs = [];
  for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(s * .12, .88, 0); g.add(p); const l = cyl(.08, .07, .86, sm, 8, p); l.position.y = -.43; legs.push(p); }
  const torso = box(.44, .62, .26, sm, 0, 1.22, 0, g); box(.46, .08, .28, am, 0, 1.12, 0, g);
  box(.3, .42, .16, M.dark, 0, 1.25, .2, g);
  const head = new T.Mesh(new T.SphereGeometry(.15, 14, 10), std({ color: 0xd9d4c8, roughness: .5 })); head.position.y = 1.7; g.add(head);
  const visor = new T.Mesh(new T.SphereGeometry(.12, 14, 8, -Math.PI / 2 - .9, 1.8, .8, 1.1), std({ color: 0x1a2a33, roughness: .1, metalness: .6 })); visor.position.y = 1.7; g.add(visor);
  const arms = [];
  for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(s * .28, 1.48, 0); g.add(p); const a = cyl(.06, .05, .62, sm, 8, p); a.position.y = -.31; arms.push(p); }
  return { g, legs, arms, head, ph: Math.random() * 6 };
}
function walkCycle(pp, speed, t) {
  const a = speed > .05 ? Math.sin(t * 6 + pp.ph) * .5 : 0;
  pp.legs[0].rotation.x = a; pp.legs[1].rotation.x = -a; pp.arms[0].rotation.x = -a * .7; pp.arms[1].rotation.x = a * .7;
}
// ---------- an animated ad board: text in light, a scan line, a slight flicker ----------
function adBoard(parent, w, h, pos, rotY, pages, col) {
  const st = { i: 0, t: 0, pages, col };
  const tex = canvasTex(512, Math.round(512 * h / w), (c, W, H) => {
    const p = st.pages[st.i], k = st.t;
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(6,12,18,.55)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = st.col; c.lineWidth = 3; c.strokeRect(6, 6, W - 12, H - 12);
    c.globalAlpha = clamp(k * 3, 0, 1) * (Math.random() < .03 ? .4 : 1);
    txt(c, p[0], 26, 22, Math.round(H * .2), '#F3F1EC', 700); txt(c, p[1], 26, 22 + H * .26, Math.round(H * .12), st.col, 600);
    txt(c, p[2], 26, H - H * .2, Math.round(H * .09), '#B7C2CA', 500, FM);
    c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.06)'; const y = (now * 60) % H; c.fillRect(0, y, W, 4);
    for (let yy = 0; yy < H; yy += 4) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, yy, W, 1); }
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, color: new T.Color(1.6, 1.6, 1.6) }));
  m.position.copy(pos); m.rotation.y = rotY; parent.add(m);
  const halo = lamp(parent, pos.x, pos.y, pos.z, new T.Color(col).getHex(), Math.max(w, h) * 1.4, .35); halo.material.opacity = .5;
  VIBE.ads.push({ tex, st, m }); return m;
}
// ---------- a light shaft: a soft cone of haze under a ceiling lamp ----------
const shaftMat = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
function shaft(parent, x, y, z, h, r, c) { const m = new T.Mesh(new T.CylinderGeometry(.5, r, h, 20, 1, true), shaftMat(c)); m.position.set(x, y - h / 2, z); m.castShadow = m.receiveShadow = false; parent.add(m); return m; }
// ---------- dust that drifts in the light ----------
function dust(parent, n, x0, x1, y0, y1, z0, z1, c, size) {
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), r = rng(n);
  for (let i = 0; i < n; i++) pos.set([lerp(x0, x1, r()), lerp(y0, y1, r()), lerp(z0, z1, r())], i * 3);
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, color: c, size, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
  m.frustumCulled = false; parent.add(m); return { m, pos, n, b: [x0, x1, y0, y1, z0, z1] };
}
const DUST = [];
// ---------- a service drone: a small body, two rotors, a blinking light and a scan cone ----------
function drone(parent, path) {
  const g = new T.Group(); parent.add(g);
  box(.6, .22, .45, M.hullDark, 0, 0, 0, g); box(.5, .06, .3, M.yellow, 0, .13, 0, g);
  for (const s of [-1, 1]) { const r = cyl(.22, .22, .03, M.dark, 12, g); r.position.set(s * .45, .08, 0); }
  const eye = lamp(g, 0, -.08, -.24, 0x9fd6ff, .35, 4);
  const bl = lamp(g, 0, .2, .2, 0xe2574c, .5, 0);
  const cone = new T.Mesh(new T.ConeGeometry(.9, 2.4, 16, 1, true), shaftMat(0x9fd6ff)); cone.material.opacity = .06; cone.position.y = -1.3; g.add(cone);
  const d = { g, path, eye, bl, cone, t: Math.random() * 10 }; VIBE.drones.push(d); return d;
}
// ---------- a ship far away on a lane, lit by its own nav lights ----------
function trafficShip(a, b, dur, size, ph) {
  const g = new T.Group(); scene.add(g);
  box(size * .5, size * .25, size, M.hullDark, 0, 0, 0, g); box(size * .7, size * .08, size * .3, M.hull, 0, 0, size * .2, g);
  lamp(g, -size * .38, 0, size * .2, 0xe2574c, size * .5, 3); lamp(g, size * .38, 0, size * .2, 0x7fd8a0, size * .5, 3);
  const eng = lamp(g, 0, 0, size * .55, 0x9fd6ff, size * .9, 4);
  const st = lamp(g, 0, size * .14, 0, 0xffffff, size * .6, 0);
  VIBE.traffic.push({ g, a, b, dur, ph, st, eng }); return g;
}

// ================= the hub =================
{
  const g = HUB;
  adBoard(g, 9, 3.6, V(-17.9, 9.5, -12), Math.PI / 2, [
    ['ВОДА КОВША', 'чистая, с ледника астероида', 'ПОРТ «КОВШ» · 40 МЛН КМ · ДВА ПРЫЖКА'],
    ['К-12 · ДОМ', 'малый грузовик с жилым модулем', 'ВЕРФЬ КОЛЬЦА · КРЕДИТ ПОД ГРУЗ'],
    ['НУЖНЫ ПИЛОТЫ', 'рейсы к фронтиру, доля в грузе', 'БЮРО ПЕРЕВОЗОК · КОЛЬЦО, СЕКЦИЯ 9']], '#6DB3C0');
  adBoard(g, 7, 2.8, V(17.9, 10.5, -26), -Math.PI / 2, [
    ['ДОК 2', 'погрузка сверху · 4 мин', 'СВОБОДЕН · ЗАХВАТЫ В НОРМЕ'],
    ['СТРАХОВКА ГРУЗА', 'перехват не ваша вина', 'СТРАХОВОЙ ДОМ «ОРБИТА»'],
    ['КВАНТ ДО КОВША', 'буй Д-2 у границы зоны, 2 км', 'ДИСПЕТЧЕР СТ-400 · КАНАЛ 2']], '#f0b22e');
  for (const z of [-32, -16, 0, 16]) for (const x of [-8, 8]) shaft(g, x, 17, z + 4, 16, 4.2, 0xfff0d8);
  DUST.push(dust(g, 500, -17, 17, .3, 16, -38, 19, 0xfff0d8, .05));
  drone(g, t => V(Math.sin(t * .23) * 12, 11 + Math.sin(t * .7) * 1.5, -14 + Math.sin(t * .17) * 18));
  drone(g, t => V(-12 + Math.sin(t * .31) * 3, 6 + Math.sin(t * .5), 8 + Math.cos(t * .31) * 6));
  // chase lights on the floor that run toward the mouth
  // one instanced mesh for all of them (each its own material cost one draw call apiece, 58 in the bay): the colour runs per instance
  { const n = 58, im = new T.InstancedMesh(new T.BoxGeometry(.35, .03, .6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), n), m4 = new T.Matrix4(), c0 = new T.Color(0x6db3c0);
    let i = 0; for (const x of [-11.5, 11.5]) for (let z = 18; z >= -38; z -= 2) { m4.makeTranslation(x, .02, z); im.setMatrixAt(i, m4); im.setColorAt(i, c0); VIBE.chase.push({ i, k: (18 - z) / 2, side: x }); i++; }
    im.castShadow = false; im.receiveShadow = false; g.add(im); VIBE.chaseIM = im; }
  // vents that breathe steam
  for (const [x, z] of [[-15.5, -30], [15.5, -2], [-15.5, 4]]) {
    box(1.4, .06, 1.4, M.dark, x, .03, z, g); for (let i = -2; i <= 2; i++) box(1.3, .02, .08, M.steel, x, .07, z + i * .25, g);
    VIBE.vents.push(steam(g, x, z, 0xd8e0e6));
  }
  // the dock control booth high on the back wall, lit, with an operator at the window
  const b = new T.Group(); b.position.set(10, 11, 18.4); g.add(b);
  box(7, .3, 3.6, M.hullDark, 0, -1.6, 0, b); box(7, .3, 3.6, M.hullDark, 0, 1.6, 0, b); box(.3, 3.5, 3.6, M.hullDark, -3.5, 0, 0, b); box(.3, 3.5, 3.6, M.hullDark, 3.5, 0, 0, b);
  const inside = box(6.7, 2.9, .1, glow(0xffd9a8, .9), 0, 0, 1.4, b); inside.castShadow = false;
  const glass = new T.Mesh(new T.PlaneGeometry(6.8, 2.9), new T.MeshStandardMaterial({ color: 0x9fc6d8, roughness: .05, metalness: .2, transparent: true, opacity: .28 })); glass.position.set(0, 0, -1.79); glass.rotation.y = Math.PI; b.add(glass);
  box(6.8, .1, 1, M.steel, 0, -1.0, -1.2, b);
  for (let i = 0; i < 4; i++) { const sc = box(.9, .55, .05, glow([0x6db3c0, 0xf0b22e, 0x7fd8a0, 0x6db3c0][i], 1.3), -2.4 + i * 1.6, -.55, -.9, b); sc.rotation.x = -.5; }
  const op = person(b, 0x2f4a5a, 0x6db3c0); op.g.position.set(-.8, -1.75, -.3); op.g.rotation.y = Math.PI; VIBE.booth = op;
  lamp(g, 10, 11, 16.5, 0xffd9a8, 9, .45);
  const boothSign = screen(g, 3.2, .5, 256, 40, (c, w, h) => label(c, w, h, 'ДИСПЕТЧЕРСКАЯ ДОКА 2', { size: 22, bg: '#121820', fg: '#e3b021' }), V(10, 13.05, 16.55), Math.PI);
  // two dock hands: one walks the stack, one leans at the rail
  const w1 = person(g, 0x56606a, 0xf08a4b); VIBE.people.push({ p: w1, path: t => V(-13 + Math.sin(t * .11) * 2.5, 0, -4 + Math.sin(t * .22) * 14) });
  const w2 = person(g, 0x3c4650, 0xf0b22e); w2.g.position.set(13.5, 0, 10.5); w2.g.rotation.y = -2.2; VIBE.people.push({ p: w2, path: null });
}
// ---------- steam puffs from a vent ----------
function steam(parent, x, z, c) {
  const n = 30, g = new T.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, color: c, size: .9, transparent: true, opacity: .14, depthWrite: false }));
  m.frustumCulled = false; parent.add(m); return { m, pos, n, x, z, seed: Math.random() * 10 };
}

// ================= the port =================
{
  const g = PORT;
  adBoard(g, 8, 3.2, V(21.9, 11, -14), -Math.PI / 2, [
    ['ЛЁД · СПЛАВ · ВОДА', 'Ковш берёт и продаёт', 'БИРЖА ПОРТА · ТЕРМИНАЛ У ЛИФТА'],
    ['ФИЛЬТРЫ НУЖНЫ', 'водоочистка ждёт поставки', 'ЦЕНА НА ДОСКЕ ПОРТА'],
    ['ДОБРО ПОЖАЛОВАТЬ', 'порт «Ковш», фронтир кольца', 'ПЛОЩАДКИ 1–4 · ДИСПЕТЧЕР КАНАЛ 4']], '#f0b22e');
  for (const z of [-22, -6, 10, 26]) shaft(g, 0, 19, z, 18, 3.6, 0xffb86b);
  DUST.push(dust(g, 450, -21, 21, .3, 19, -29, 30, 0xffc890, .06));
  drone(g, t => V(Math.sin(t * .19) * 14, 13 + Math.sin(t * .6) * 2, Math.cos(t * .19) * 18));
  // a welder at the back wall: a person, a torch, sparks that bounce
  const wd = person(g, 0x5a4a3a, 0xe2574c); wd.g.position.set(-8, 0, -28.6); wd.g.rotation.y = 0; wd.arms[1].rotation.x = -1.2; wd.arms[0].rotation.x = -.9;
  box(3, 4, .3, M.steel, -8, 2, -29.7, g); box(3.2, .2, .4, M.hazard, -8, 4.1, -29.7, g);
  const n = 60, sg = new T.BufferGeometry(), sp = new Float32Array(n * 3), sv = []; sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  for (let i = 0; i < n; i++) sv.push({ p: V(), v: V(), life: 0 });
  const sm = new T.Points(sg, new T.PointsMaterial({ map: sprite, color: new T.Color(3, 2.1, 1.1), size: .12, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  sm.frustumCulled = false; g.add(sm);
  const arc = lamp(g, -7.75, 1.45, -29.45, 0xbfe6ff, 1.6, 0);
  VIBE.weld = { sm, sp, sv, arc, at: V(-7.75, 1.45, -29.45), on: 0 };
  const w3 = person(g, 0x56606a, 0x7fd8a0); VIBE.people.push({ p: w3, path: t => V(11 + Math.sin(t * .15) * 4, 0, 4 + Math.cos(t * .15) * 6) });
}
// ---------- traffic: lanes around the hub, the corridor and the port ----------

// ================= the tick =================
const _vv = V();
function vibeTick(dt) {
  const t = now;
  const near = c => camera.position.distanceTo(c) < 600;
  const atHub = near(_vv.set(0, 9, -10)), atPort = camera.position.distanceTo(PORT_AT) < 600;
  if ((VIBE.adT -= dt) <= 0) {
    VIBE.adT = .12;
    for (const a of VIBE.ads) {
      const wp = a.m.getWorldPosition(_vv); if (camera.position.distanceTo(wp) > 120) continue;
      a.st.t += .12; if (a.st.t > 6) { a.st.t = 0; a.st.i = (a.st.i + 1) % a.st.pages.length; }
      a.tex.redraw();
    }
  }
  for (const d of DUST) {
    if (!(d.m.parent === HUB ? atHub : atPort)) continue;
    const p = d.pos, b = d.b;
    for (let i = 0; i < d.n; i++) { let y = p[i * 3 + 1] + dt * (.05 + (i % 5) * .02) * (i % 2 ? 1 : -1); let x = p[i * 3] + Math.sin(t * .3 + i) * dt * .08; if (y > b[3]) y = b[2]; if (y < b[2]) y = b[3]; p[i * 3] = x; p[i * 3 + 1] = y; }
    d.m.geometry.attributes.position.needsUpdate = true;
  }
  for (const d of VIBE.drones) {
    d.t += dt; const p = d.path(d.t), q = d.path(d.t + .5);
    d.g.position.copy(p); d.g.rotation.y = Math.atan2(-(q.x - p.x), -(q.z - p.z)); d.g.rotation.z = Math.sin(d.t * 1.3) * .08;
    d.bl.material.color.set(0xe2574c).multiplyScalar((d.t % 1.1) < .1 ? 5 : 0);
    d.cone.material.opacity = .04 + .03 * Math.sin(d.t * 4);
  }
  for (const pe of VIBE.people) {
    if (!pe.path) { pe.p.head.rotation.y = Math.sin(t * .4 + pe.p.ph) * .6; continue; }
    const a = pe.path(t), b = pe.path(t + .3); pe.p.g.position.copy(a);
    const dx = b.x - a.x, dz = b.z - a.z, sp = Math.hypot(dx, dz) / .3; if (sp > .05) pe.p.g.rotation.y = Math.atan2(dx, dz);
    walkCycle(pe.p, sp, t);
  }
  if (VIBE.booth) { VIBE.booth.head.rotation.y = Math.sin(t * .5) * .5; VIBE.booth.arms[0].rotation.x = -.8 + Math.sin(t * 2.3) * .15; VIBE.booth.arms[1].rotation.x = -.8 + Math.sin(t * 2.9 + 1) * .15; }
  // chase lights: run toward the mouth, fast and green when a ship is cleared out
  const fast = S.clear && S.where === 'hub';
  if (VIBE.chaseIM) { const im = VIBE.chaseIM, col = VIBE.chaseC || (VIBE.chaseC = new T.Color());
    for (const c of VIBE.chase) { const ph = ((t * (fast ? 14 : 4) - c.k) % 12 + 12) % 12; im.setColorAt(c.i, col.set(fast ? 0x7fd8a0 : 0x6db3c0).multiplyScalar(ph < 1.5 ? 3 : .25)); }
    im.instanceColor.needsUpdate = true; }
  for (const v of VIBE.vents) {
    if (!atHub) break;
    for (let i = 0; i < v.n; i++) { const ph = ((t * .35 + i / v.n + v.seed) % 1); v.pos.set([v.x + Math.sin(i * 3.1 + t * .4) * ph * 1.2, .1 + ph * 5, v.z + Math.cos(i * 2.3) * ph * 1.2], i * 3); }
    v.m.geometry.attributes.position.needsUpdate = true; v.m.material.opacity = .12 * (.6 + .4 * Math.sin(t * .7 + v.seed));
  }
  // the welder works in bursts
  const W = VIBE.weld;
  if (atPort && W) {
    const on = Math.sin(t * .9) + Math.sin(t * 2.3) * .4 > .1;
    W.arc.material.color.set(0xbfe6ff).multiplyScalar(on ? 3 + Math.random() * 5 : 0);
    for (const [i, s] of W.sv.entries()) {
      if (s.life <= 0 && on && Math.random() < .3) { s.life = .4 + Math.random() * .8; s.p.copy(W.at); s.v.set((Math.random() - .5) * 3, Math.random() * 2.5, Math.random() * 2); }
      if (s.life > 0) { s.life -= dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .02) { s.p.y = .02; s.v.y *= -.35; s.v.x *= .6; s.v.z *= .6; } }
      W.sp.set(s.life > 0 ? [s.p.x, s.p.y, s.p.z] : [0, -100, 0], i * 3);
    }
    W.sm.geometry.attributes.position.needsUpdate = true;
  }
  for (const tr of VIBE.traffic) {
    const k = ((t / tr.dur + tr.ph) % 1); tr.g.position.lerpVectors(tr.a, tr.b, k); tr.g.lookAt(tr.b); tr.g.rotateY(Math.PI);
    tr.st.material.color.set(0xffffff).multiplyScalar(((t + tr.ph * 7) % 1.5) < .08 ? 6 : 0);
  }
}
