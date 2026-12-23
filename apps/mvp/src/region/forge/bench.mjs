// The big bench of the works «Север» in the hands: the material goes into the
// hopper, the machine cuts the parts in view, the parts lie on the mat, a part
// follows the dot, turns with the wheel, snaps into its seat within 4 cm and
// 20 degrees, a latch or a screw is held; the lamps say it works, the thing is
// taken. Or the arm does it for a fee. All in the place's own metres; what is
// where comes from the core (`R.st.forge.bench`), here it only moves.
import * as THREE from 'three';
import {Kit, P, cyl, pull, circle, print, cell, solid, lit, glass, ghostMaterial, makeMaterial, plate, once, low, FONT} from './kit.mjs';
import {partGeo, fixGeo, seatOf, fixAt, wholeOf, stockGeo} from './parts.mjs';

const PI = Math.PI, D = PI / 180;
/** The zero of a weapon in the vice and of a module on its tray. */
export const G0 = [68.38, 1.2, -44.86], M0 = [68.38, 0.985, -44.95];
const TOP = 0.96, PLANE = G0[0];
/** Where a part lies on the mat until it is taken: the middle of its outline, how it lies. */
const REST = {
  body: [68.27, -45.6, -90], barrel: [68.24, -44.46, 0], muzzle: [68.4, -43.78, 0], coil: [68.13, -44.14, 0], cell: [68.12, -43.86, -90], sight: [68.13, -43.56, 0],
  case: [68.27, -45.62, 0], core: [68.2, -44.4, 0], board: [68.13, -44.06, 0], cover: [68.26, -43.66, 0],
};
const MAT = {x0: 67.95, x1: 68.86, z0: -45.95, z1: -43.37, px: 760};
const HOPPER = [68.06, 1.14, -46.17], BUTTON = [68.1, 1.32, -46.17], OUTLET = [68.55, 1.08, -45.86], CHUTE = [68.62, 1.1, -43.12], CHAMBER = [68.55, 1.13, -46.72];
const BINS = {metal: [68.62, 1.98, -46.86], alloy: [68.62, 1.98, -46.54], crystal: [68.62, 1.98, -46.22]};
const SHOULDER = [68.82, 2.04], LINK = 0.66, PARK = [68.7, 1.8, -43.3], ARM_BTN = [68.9, 1.36, -43.62];
const SCREEN = [68.93, 1.665, -44.86];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const wrap = (d) => ((d + 180) % 360 + 360) % 360 - 180;
export const kg = (g) => (g / 1000).toFixed(g < 995 ? 2 : 1).replace('.', ',');

export function createBench(R) {
  const {g} = R, data = R.data.forge, place = data.place, built = R.view.built[place];
  if (!built) return null;
  const F = g.frames[place], W = built.group;
  const root = new THREE.Group();
  root.name = 'forge-bench';
  root.userData.noCast = true;
  W.add(root);
  const st = () => R.st.forge ?? {bench: {order: null, stock: {}, prices: {}}};
  const order = () => st().bench?.order ?? null;
  /** The core's clock now, between two readings. */
  const now = () => (st().t ?? 0) + Math.max(0, g.t - R.stT);

  // ------------------------------------------------------------ what stands
  const K = new Kit();
  buildTable(K);
  buildMachine(K);
  const still = K.mesh();
  still.name = 'forge-still';
  root.add(still);
  const panes = new THREE.Group();
  for (const [w, h, p, ry] of [[0.68, 0.64, [68.135, 1.38, -46.7], -PI / 2], [0.4, 0.36, [68.6, 1.5, -46.0], 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass()); m.position.set(...p); m.rotation.y = ry; m.renderOrder = 4; panes.add(m); }
  root.add(panes);
  for (const [p, k] of [[[68.42, 2.0, -45.35], 2.6], [[68.42, 2.0, -44.05], 2.2]]) { const l = new THREE.PointLight(0xfff1dc, k, 5.5, 2); l.position.set(...p); root.add(l); }
  const inner = new THREE.PointLight(0xbfe6ff, 0.5, 1.6, 2); inner.position.set(68.45, 1.6, -46.7); root.add(inner);

  // The screens: the next step over the vice, the machine's own, the prices.
  const wall = plate(0.94, 0.5, 1128, 600), mach = plate(0.26, 0.17, 520, 340), price = plate(0.96, 0.13, 1152, 156);
  wall.mesh.position.set(...SCREEN); mach.mesh.position.set(68.1105, 1.56, -46.17); price.mesh.position.set(68.538, 1.885, -46.54);
  for (const s of [wall, mach, price]) { s.mesh.rotation.y = -PI / 2; root.add(s.mesh); }
  const mat = plate(MAT.z1 - MAT.z0, MAT.x1 - MAT.x0, Math.round((MAT.z1 - MAT.z0) * MAT.px), Math.round((MAT.x1 - MAT.x0) * MAT.px));
  mat.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  mat.mesh.position.set((MAT.x0 + MAT.x1) / 2, TOP + 0.0012, (MAT.z0 + MAT.z1) / 2);
  mat.mesh.material.transparent = true; mat.mesh.material.depthWrite = false; mat.mesh.renderOrder = 1; root.add(mat.mesh);

  // What moves.
  const mesh = (geo, mat = solid()) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };
  const button = mesh(once('fb:button', () => { const k = new Kit(); k.x([[0, 0], [0.034, 0], [0.038, 0.004], [0.038, 0.016], [0.034, 0.02], [0, 0.02]], P.green, -0.02); return k.merge(); }));
  button.position.set(68.115, BUTTON[1], BUTTON[2]);
  const buttonGlow = mesh(once('fb:bglow', () => { const k = new Kit(); k.x([[0.038, 0], [0.046, 0], [0.046, 0.004], [0.038, 0.004]], P.on, -0.004); return k.merge(); }));
  buttonGlow.position.copy(button.position);
  const frameOf = (key, h, w, x) => { const m = mesh(once(key, () => { const k = new Kit(), t = 0.007; for (const y of [-h / 2, h / 2]) k.box([x - 0.004, y - t, -w / 2 - t], [x, y + t, w / 2 + t], P.cyan, 0.001); for (const z of [-w / 2, w / 2]) k.box([x - 0.004, -h / 2, z - t], [x, h / 2, z + t], P.cyan, 0.001); return k.merge(); })); m.visible = false; return m; };
  const hopGlow = frameOf('fb:hopglow', 0.16, 0.32, 0); hopGlow.position.set(67.994, 1.14, HOPPER[2]);
  const binGlow = frameOf('fb:binglow', 0.2, 0.31, 0); binGlow.position.set(68.54, 2.04, BINS.metal[2]);
  const armBtn = mesh(once('fb:arm', () => { const k = new Kit(); k.x([[0, 0], [0.03, 0], [0.033, 0.003], [0.033, 0.014], [0.03, 0.017], [0, 0.017]], P.orange, -0.017); return k.merge(); }));
  armBtn.position.set(...ARM_BTN);
  const head = mesh(once('fb:head', headGeo));
  const spark = new THREE.PointLight(0xff9a50, 0, 1.4, 2); root.add(spark);
  const cutMat = makeMaterial({cut: new THREE.Vector4(0, 0, -1, 0)});
  const work = mesh(partGeo('body', data.parts.body), cutMat); work.visible = false;
  const jaw = mesh(once('fb:jaw', jawGeo));
  const lamps = [0, 1, 2].map((i) => { const m = mesh(once('fb:led', () => { const k = new Kit(); k.x([[0, 0], [0.007, 0], [0.007, 0.004], [0, 0.004]], P.on, -0.004); return k.merge(); })); m.position.set(68.232, 0.985, -44.9 + i * 0.04); return m; });
  const arm = {base: mesh(once('fb:base', armBase)), l1: mesh(once('fb:l1', () => linkGeo(P.white))), l2: mesh(once('fb:l2', () => linkGeo(P.orange))), grip: mesh(once('fb:grip', gripGeo)), at: [...PARK], jobs: [], open: 1};
  const ghosts = new Map();
  const ghostMat = ghostMaterial();
  const ghost = mesh(partGeo('body', data.parts.body), ghostMat); ghost.visible = false; ghost.renderOrder = 5;
  const done = mesh(partGeo('body', data.parts.body)); done.visible = false;
  const ingots = ['metal', 'alloy', 'crystal'].flatMap((good) => [0, 1, 2].map((i) => {
    const m = mesh(stockGeo(good)); const b = BINS[good];
    m.position.set(b[0] + 0.06, 1.958 + (good === 'crystal' ? 0 : (i === 2 ? 0.044 : 0)), b[2] + (good === 'crystal' ? (i - 1) * 0.085 : i === 2 ? 0 : (i - 0.5) * 0.11));
    m.rotation.y = good === 'crystal' ? 0 : PI / 2; m.userData.good = good; m.userData.i = i;
    return m;
  }));
  const drops = []; // material on its way into the hopper
  const tool = new THREE.Group();
  const toolBody = new THREE.Mesh(once('fb:tool', toolGeo), solid()), toolBit = new THREE.Mesh(once('fb:bit', bitGeo), solid());
  const gauge = gaugeMesh();
  tool.add(toolBody, toolBit, gauge); tool.visible = false; root.add(tool);

  // ------------------------------------------------------------ the parts of the order
  const views = new Map(); // slot → view
  let held = null; // {slot, yaw, want, settle, off, near}
  let fast = null; // {slot, i, t, need, k}
  let look = null;
  let check = null; // the lamps run: time
  let took = null; // the thing on its way to the hands
  let lastOrder = null;
  const base = (o) => (o.kind === 'module' || data.modules[o.recipe] ? M0 : G0);
  const isUp = (id) => data.parts[id].shape === 'cover';
  function seatPos(o, id) { const b = base(o), s = seatOf(data, o.parts.map((p) => p.id), id); return [b[0] + s[0], b[1] + s[1], b[2] + s[2]]; }
  function fixPos(o, id, i) { const b = base(o), s = fixAt(data, o.parts.map((p) => p.id), id, i); return [b[0] + s[0], b[1] + s[1], b[2] + s[2]]; }
  /** How a part lies on the mat: its pose and its outline (the middle, half sizes, the turn). */
  function restOf(p) {
    const r = REST[p.slot] ?? [68.1, -44.4, 0], bb = partGeo(p.id, data.parts[p.id]).boundingBox, yaw = data.parts[p.id].turn ?? 0, k = r[2] ? 1 : 0;
    // On its side (roll −90): the old y looks along x, the old −x up.
    const x = k ? [bb.min.y, bb.max.y] : [bb.min.x, bb.max.x], y0 = k ? -bb.max.x : bb.min.y, z = [bb.min.z, bb.max.z];
    const mx = (x[0] + x[1]) / 2, mz = (z[0] + z[1]) / 2, c = Math.cos(yaw * D), n = Math.sin(yaw * D);
    return {p: [r[0] - (mx * c + mz * n), TOP + 0.004 - y0, r[1] - (mz * c - mx * n)], yaw, roll: r[2], at: [r[0], r[1]], half: [(x[1] - x[0]) / 2, (z[1] - z[0]) / 2]};
  }
  const labelOf = () => { const o = order(); return o && data.modules[o.recipe] ? data.modules[o.recipe].name.toUpperCase() : null; };
  function makeView(o, p) {
    const def = data.parts[p.id];
    const v = {slot: p.slot, id: p.id, own: p.own, mesh: mesh(partGeo(p.id, def, {own: p.own, label: labelOf()})), state: null, pos: [0, 0, 0], yaw: 0, roll: 0, path: null, seated: 0, fixes: [], done: []};
    v.mesh.visible = false;
    def.fix.forEach((f, i) => { const m = mesh(fixGeo(f.k, isUp(p.id))); m.visible = false; v.fixes.push({k: f.k, m, open: 1, i}); });
    return v;
  }
  function dropView(v) { root.remove(v.mesh); for (const f of v.fixes) root.remove(f.m); }
  /** Move a view along points in `s` seconds, then sit at the last pose. */
  function fly(v, to, s, via = [], sound = null) { v.path = {a: {p: [...v.pos], yaw: v.yaw, roll: v.roll}, via, b: to, t: 0, s, sound}; }

  function sync() {
    const o = order();
    if (!o || (lastOrder && (o.recipe !== lastOrder.recipe || o.parts.length !== lastOrder.parts.length))) { if (!o || o.kind !== 'service') { for (const v of views.values()) dropView(v); views.clear(); held = null; fast = null; } }
    lastOrder = o;
    if (!o) return;
    for (const [slot, v] of views) if (!o.parts.some((p) => p.slot === slot && p.id === v.id)) { dropView(v); views.delete(slot); }
    o.parts.forEach((p, n) => {
      let v = views.get(p.slot);
      const fresh = !v;
      if (!v) { v = makeView(o, p); views.set(p.slot, v); }
      if (v.own !== p.own) { v.own = p.own; v.mesh.geometry = partGeo(p.id, data.parts[p.id], {own: p.own, label: labelOf()}); }
      v.q = p.q;
      if (v.state === p.state) { if (p.state === 'placed') while (v.done.length < p.fixed) v.done.push(v.fixes.findIndex((_, i) => !v.done.includes(i))); return; }
      const was = v.state;
      v.state = p.state;
      if (p.state === 'tray') {
        const r = restOf(p);
        v.mesh.visible = true;
        if (was === 'making' || was === 'wait') { v.pos = [...CHAMBER]; v.yaw = 0; v.roll = 0; fly(v, r, 1.5, [[OUTLET[0], OUTLET[1] + 0.04, OUTLET[2]]], 'forgeLay'); }
        else if (fresh && now() - (o.t0 || now()) < 0.5 || (fresh && o.phase === 'load')) { v.pos = [...CHUTE]; v.yaw = r.yaw; v.roll = 0; v.mesh.visible = false; v.wait = 0.12 + n * 0.22; fly(v, r, 0.7, [[68.4, 1.12, CHUTE[2] - 0.35]], 'forgeLay'); }
        else if (was) fly(v, r, 0.35, [], 'forgeLay');
        else { v.pos = r.p; v.yaw = r.yaw; v.roll = r.roll; }
      } else if (p.state === 'placed' || p.state === 'fixed') {
        const s = {p: seatPos(o, p.id), yaw: 0, roll: 0};
        v.mesh.visible = true;
        if (o.arm != null && was === 'tray') { arm.jobs.push({v, to: s, t: 0, phase: 0}); v.byArm = true; }
        else if (held?.slot === p.slot) { fly(v, s, 0.09); held = null; }
        else if (was) fly(v, s, 0.2);
        else { v.pos = s.p; v.yaw = 0; v.roll = 0; }
        if (p.state === 'fixed') v.done = v.fixes.map((_, i) => i); else v.done = v.done.slice(0, p.fixed);
        if (fresh) for (const f of v.fixes) f.open = v.done.includes(f.i) ? 0 : 1;
      } else v.mesh.visible = false;
    });
  }

  // ------------------------------------------------------------ the dot
  const toSys = (p) => F.toSys(p);
  function eyeLocal() { const {eye, dir} = R.eyeDir(); return {eye: F.toLocal(eye), dir: F.dirToLocal(dir)}; }
  const ready = (o, p) => (data.parts[p.id].needs ?? []).every((n) => { const b = o.parts.find((x) => x.slot === n); return !b || b.state === 'fixed'; });
  /** The lacking material: the first need that is not full. */
  const lacking = (o) => o.need.find((n) => n.have < (n.least ?? n.g)) ?? null;
  const carried = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, ...(p.back?.items ?? []), ...(p.belt ?? [])].filter(Boolean); };
  const mine = (good) => carried().filter((t) => (t.kind === 'ingot' || t.kind === 'chunk') && t.good === good);

  function candidates(o) {
    const c = [], at = (p, r, x) => c.push({p: toSys(p), r, reach: 2.6, ...x});
    for (const [good, p] of Object.entries(BINS)) at(p, 0.13, {what: 'bin', good});
    if (!o) return c;
    if (o.phase === 'load') {
      at(HOPPER, 0.1, {what: 'hopper'}); at(BUTTON, 0.06, {what: 'start'});
      at([68.5, 1.35, -46.7], 0.3, {what: 'machine', bias: 0.4});
    } else if (o.phase === 'build') {
      at([68.5, 1.35, -46.7], 0.3, {what: 'machine', bias: 0.4});
      const all = o.parts.every((p) => p.state === 'fixed');
      if (o.arm == null && !all && o.kind !== 'service') at(ARM_BTN, 0.05, {what: 'arm'});
      for (const p of o.parts) {
        const v = views.get(p.slot);
        if (!v || v.path || o.arm != null) continue;
        if (p.state === 'tray') at(middle(v), partGeo(p.id, data.parts[p.id]).boundingSphere.radius * 0.5, {what: 'part', slot: p.slot});
        if (p.state === 'placed') v.fixes.forEach((f) => { if (!v.done.includes(f.i)) at(fixPos(o, p.id, f.i), 0.03, {what: 'fix', slot: p.slot, i: f.i, bias: -0.25}); });
      }
      if (all && o.kind !== 'service') at([base(o)[0], base(o)[1] + 0.03, base(o)[2] - 0.15], 0.3, {what: 'check'});
      if (o.kind === 'service') {
        for (const p of o.parts) {
          if (p.state !== 'fixed' || p.slot === 'body') continue;
          const v = views.get(p.slot), by = keeper(o, p);
          if (v && !v.path) at(middle(v), 0.045, by ? {what: 'kept', slot: p.slot, by, bias: -0.04} : {what: 'strip', slot: p.slot, bias: -0.12});
        }
        if (all && meters()?.ok !== false) at([base(o)[0], base(o)[1] + 0.02, base(o)[2]], 0.07, {what: 'check'});
        if (fitting(o)) at([68.12, TOP, -44.6], 0.34, {what: 'mat', bias: 0.5});
      }
    } else if (o.phase === 'ready' && check == null && !(o.job && o.kind === 'service')) at([base(o)[0], base(o)[1] + 0.03, base(o)[2] - 0.15], 0.32, {what: 'take'});
    return c;
  }

  /** What has to come off before this part does. */
  const keeper = (o, p) => o.parts.findLast((x) => x !== p && (data.parts[x.id].needs ?? []).includes(p.slot))?.slot ?? null;

  /** The middle of a part's body, not its seat. */
  const MID = new THREE.Vector3();
  function middle(v) { v.mesh.geometry.boundingBox.getCenter(MID).applyQuaternion(v.mesh.quaternion); return [v.pos[0] + MID.x, v.pos[1] + MID.y, v.pos[2] + MID.z]; }
  /** A part with the person that goes on a free place of the opened weapon. */
  const fits = (o, t) => { const d = data.parts[t.module?.part]; return d && t.module.type === 'part' && !t.module.dead && (!t.module.job || t.module.job === o.job) && data.weapons[o.recipe]?.slots.some((q) => q.slot === d.slot && q.opts.includes(t.module.part)) && !o.parts.some((x) => x.slot === d.slot); };
  /** The first place that has to be filled, and what the person has for it. */
  const freeOf = (o) => data.weapons[o.recipe]?.slots.find((q) => !q.opts.includes('') && !o.parts.some((p) => p.slot === q.slot));
  const fitting = (o) => { const list = carried().filter((t) => fits(o, t)), s = freeOf(o)?.slot; return list.find((t) => data.parts[t.module.part].slot === s) ?? list[0] ?? null; };
  /** A customer's weapon lies in the cradle: its two gauges. */
  const meters = () => st().bench.gauge ?? null;
  const live = (o, slot) => slot === 'coil' && o.parts.some((p) => p.slot === 'cell');

  /** The held part after the dot; the seat takes it. */
  function carry(dt, o) {
    const p = o.parts.find((x) => x.slot === held.slot), v = views.get(held.slot);
    if (!p || !v || p.state !== 'tray') { held = null; return; }
    const {eye, dir} = eyeLocal(), seat = seatPos(o, p.id);
    // The dot on the plane of the seat; in the air the part is a little nearer.
    const k = Math.abs(dir[0]) > 0.05 ? (PLANE - eye[0]) / dir[0] : 1, kk = clamp(k > 0 ? k : 1.2, 0.45, 1.7);
    const aim = [eye[0] + dir[0] * kk, clamp(eye[1] + dir[1] * kk, TOP + 0.06, 1.85), clamp(eye[2] + dir[2] * kk, -46.0, -43.1)];
    const away = Math.hypot(aim[1] - seat[1], aim[2] - seat[2]);
    const lift = 0.11 * clamp((away - 0.03) / 0.16);
    const want = [Math.min(aim[0], PLANE) - lift, aim[1], aim[2]];
    // The nearer the seat, the more it pulls.
    const pullK = ready(o, p) && Math.abs(wrap(held.want)) <= data.snap.deg ? clamp(1 - away / 0.07) * 0.85 : 0;
    for (let i = 0; i < 3; i++) { const w = lerp(want[i], seat[i], pullK), a = 1 - Math.exp(-dt * 20); held.vel[i] = (w - v.pos[i]) * a / Math.max(dt, 1e-3); v.pos[i] += (w - v.pos[i]) * a; }
    v.yaw += wrap(held.want - v.yaw) * (1 - Math.exp(-dt * 22));
    v.roll += (0 - v.roll) * (1 - Math.exp(-dt * 14));
    v.sway = clamp(-held.vel[2] * 7, -9, 9);
    held.off = [v.pos[0] - seat[0], v.pos[1] - seat[1], v.pos[2] - seat[2]];
    const e = Math.hypot(held.off[1], held.off[2]), turn = Math.abs(wrap(held.want));
    held.e = e; held.turn = turn; held.near = e < 0.2; held.ok = e <= data.snap.m && turn <= data.snap.deg && ready(o, p);
    held.settle = held.ok ? held.settle + dt : 0;
    if (held.settle > 0.1) {
      const r = R.act('forge_place', {slot: held.slot, off: held.off.map((x) => +x.toFixed(4)), turn: wrap(held.want)}, toSys(seat), 2.7);
      if (r.ok) { R.sfx('forgeSeat', {gain: 0.8, at: toSys(seat)}); sync(); } else held.settle = -1;
    }
  }
  function letGo() {
    const o = order(), p = o?.parts.find((x) => x.slot === held?.slot), v = p && views.get(p.slot);
    if (v) { v.sway = 0; fly(v, restOf(p), 0.3, [], 'forgeLay'); }
    held = null;
  }

  // ------------------------------------------------------------ fasteners
  function fasten(dt, o) {
    const v = views.get(fast.slot), p = o.parts.find((x) => x.slot === fast.slot);
    if (!v || !p || p.state !== 'placed') { fast = null; return; }
    const f = data.parts[p.id].fix[fast.i], pos = fixPos(o, p.id, fast.i);
    const held2 = g.keys.has('KeyE') || g.keys.has('Mouse0'), on = look?.what === 'fix' && look.slot === fast.slot && look.i === fast.i;
    const finish = (k) => {
      const r = R.act('forge_fasten', {slot: fast.slot, k: +k.toFixed(3)}, toSys(pos), 2.7);
      if (r.ok) { v.done.push(fast.i); R.sfx(r.fine ? 'forgeFine' : 'forgeClutch', {gain: 0.6, at: toSys(pos)}); R.sfx('forgeLatch', {gain: 0.7, at: toSys(pos)}); if (r.fine) fine = {t: g.t, slot: fast.slot}; }
      fast = null;
    };
    if (!held2 || !on) { const k = fast.t / fast.need; if (k >= data.hand.fine_from && k < 1) finish(k); else { v.fixes[fast.i].back = true; fast = null; } return; }
    fast.t += dt;
    fast.k = clamp(fast.t / fast.need);
    v.fixes[fast.i].open = 1 - fast.k; v.fixes[fast.i].back = false;
    if (fast.t >= fast.need) finish(1);
    void f;
  }
  let fine = null;

  // ------------------------------------------------------------ keys
  /** What the dot was on a moment ago may be gone: another order lies on the bench, or none. */
  function current() {
    const o = order(), gone = (slot) => !o?.parts.some((x) => x.slot === slot);
    if (held && gone(held.slot)) held = null;
    if (look && look.what !== 'bin' && (!o || (look.slot && gone(look.slot)))) look = null;
    return o;
  }
  function press(code) {
    if (code !== 'KeyE' && !(code === 'Mouse0' && (held || (look && ['part', 'fix'].includes(look.what))))) return false;
    const o = current();
    if (held) { const v = held; if (!v.near) letGo(); else if (held.turn > data.snap.deg) R.toast('Поверните колесом', `ещё ${Math.round(held.turn)}°`, 2); return true; }
    if (!look) return false;
    const at = look.p;
    switch (look.what) {
      case 'bin': { const r = R.act('forge_buy', {good: look.good}, at, 2.7); if (r.ok) { R.sfx('forgeTake', {gain: 0.7, at}); R.sfx('ui', {kind: 'press', gain: 0.4}); } return true; }
      case 'hopper': case 'machine': {
        if (o.phase !== 'load') return true;
        const need = lacking(o);
        if (!need) return start(at);
        const t = mine(need.good)[0], r = R.act('forge_load', {}, toSys(HOPPER), 2.7);
        if (r.ok) { const m = mesh(stockGeo(r.good, !!t && t.module?.by === 'player')); drops.push({m, t: 0, a: [67.8, 1.28, -45.95], full: r.full}); R.sfx('forgeTake', {gain: 0.4, at}); }
        return true;
      }
      case 'start': return start(at);
      case 'part': {
        const p = o.parts.find((x) => x.slot === look.slot), v = views.get(look.slot);
        if (!p || !v) return true;
        if (R.st.person?.hand) R.act('thing_stow', {}, null, 2.5, {quiet: true});
        v.path = null;
        held = {slot: look.slot, want: data.parts[p.id].turn ?? 0, settle: 0, off: [0, 0, 0], vel: [0, 0, 0], e: 1, turn: 90, near: false, ok: false};
        R.sfx('forgeTake', {gain: 0.6, at});
        return true;
      }
      case 'fix': {
        const p = o.parts.find((x) => x.slot === look.slot);
        fast = {slot: look.slot, i: look.i, t: 0, need: data.parts[p.id].fix[look.i].s, k: 0};
        return true;
      }
      case 'kept': return true;
      case 'strip': {
        const slot = look.slot, v = views.get(slot), n = data.parts[v.id].fix.length;
        if (live(o, slot)) { R.toast('Катушка под током', 'сначала снимите ячейку', 3); return true; }
        return R.hold(`strip:${slot}`, 0.45 + 0.3 * n, () => { const r = R.act('forge_strip', {slot}, at, 2.7); if (r.ok) { R.sfx('forgeLatch', {gain: 0.8, at}); R.sfx('forgeTake', {gain: 0.7, at}); R.refresh(); const t = carried().find((x) => x.id === r.thing); R.toast(t?.name ?? data.parts[v.id].name, t?.module?.dead ? 'это он: новый — на экране справа' : 'снято: в руке или в рюкзаке', 3); sync(); } }, {keep: () => look?.what === 'strip' && look.slot === slot});
      }
      case 'mat': { const t = fitting(o), r = t && R.act('forge_insert', {thing: t.id}, at, 2.7); if (r?.ok) { R.sfx('forgeLay', {gain: 0.7, at}); sync(); } return true; }
      case 'arm': { const r = R.act('forge_arm', {}, at, 2.7); if (r.ok) R.sfx('ui', {kind: 'press', gain: 0.6}); return true; }
      case 'check': {
        const r = R.act('forge_check', {}, at, 2.7);
        if (r.ok) { check = 0; R.sfx('forgeCheck', {gain: 0.6, at}); }
        return true;
      }
      case 'take': {
        const card = st().bench.result, r = R.act('forge_take', {}, at, 2.7);
        if (r.ok) { took = {t: 0, geo: card && wholeOf(data, card.module), from: [...base(o)]}; R.sfx('holster', {gain: 0.5}); R.toast(card?.name ?? 'Готово', r.old ? 'прежнее убрано в рюкзак' : {carbine: 'ЛКМ — поднять, G — на ремень', pistol: 'ЛКМ — огонь, G — убрать'}[card?.module?.weapon] ?? '', 4); }
        return true;
      }
      default: return false;
    }
  }
  function start(at) { const r = R.act('forge_start', {}, at, 2.7); if (r.ok) { R.sfx('forgeStart', {gain: 0.7, at: toSys(CHAMBER)}); sync(); } return true; }
  function wheel(d) {
    if (!held) return false;
    held.want = wrap(held.want - Math.sign(d) * 15);
    R.sfx('forgeTurn', {gain: 0.5});
    return true;
  }

  const FIX = {latch: 'защёлка', screw: 'винт', turn: 'муфта'};
  const SLOT = {body: 'корпус', barrel: 'ствол', muzzle: 'насадка', coil: 'катушка', cell: 'ячейка', sight: 'прицел', case: 'корпус', core: 'сердечник', board: 'плата', cover: 'крышка'};
  function prompt() {
    const o = current();
    if (held && o) {
      const p = o.parts.find((x) => x.slot === held.slot), def = data.parts[p.id];
      if (!ready(o, p)) { const n = (def.needs ?? []).map((s) => o.parts.find((x) => x.slot === s)).find((x) => x && x.state !== 'fixed'); return [`${def.name}: сначала ${low(data.parts[n.id].name)}`, 'E — положить на место']; }
      if (held.turn > data.snap.deg) return [`Колесо — повернуть: ещё ${Math.round(held.turn)}°`, 'ведите деталь к светящемуся гнезду'];
      return ['Ведите деталь к светящемуся гнезду', held.near ? '' : 'E — положить на место'];
    }
    if (!look) return null;
    switch (look.what) {
      case 'bin': {
        const s = data.stock[look.good], b = st().bench.stock?.[look.good];
        return [`E — взять: ${low(s.name)}, ${b?.free ? 'по наряду' : `${b?.price ?? '—'} кр`}`, b && b.units < 1 ? 'на складе цеха пусто' : ''];
      }
      case 'machine': case 'hopper': {
        if (o.phase === 'build') { const m = o.parts.find((p) => p.state === 'making'); return m ? [`Станок делает: ${low(data.parts[m.id].name)}`, `ещё ${Math.max(0, Math.ceil(m.t1 - now()))} с`] : null; }
        const n = lacking(o);
        if (!n) return ['E — пуск станка', ''];
        const have = mine(n.good), s = data.stock[n.good], of = Math.round(n.g / s.g), i = Math.min(of, Math.round(n.have / s.g) + 1);
        return have.length ? [`E — вложить: ${low(s.name)} (${i} из ${of})`, have[0].module?.by === 'player' ? `свой, качество ${have[0].quality}` : ''] : [`Нужен ${low(s.name)} (${i} из ${of})`, 'возьмите на полке над станком'];
      }
      case 'start': return lacking(o) ? ['Сначала вложите материал', ''] : ['E — пуск станка', ''];
      case 'part': { const p = o.parts.find((x) => x.slot === look.slot); return [`E — взять: ${low(data.parts[p.id].name)}`, ready(o, p) ? '' : 'ставится позже']; }
      case 'fix': {
        const p = o.parts.find((x) => x.slot === look.slot), f = data.parts[p.id].fix[look.i];
        return fast ? [`${FIX[f.k][0].toUpperCase()}${FIX[f.k].slice(1)}: отпустите в зелёном`, R.squares(fast.k)] : [`Держите E — ${FIX[f.k]}`, 'отпустите в зелёном: точнее'];
      }
      case 'arm': return [`E — собрать рукой верстака, ${st().bench.arm_fee} кр`, 'обычное качество, без ваших рук'];
      case 'strip': { const d = data.parts[o.parts.find((x) => x.slot === look.slot).id], k = R.holdK(`strip:${look.slot}`); if (live(o, look.slot)) return ['Катушка под током', 'сначала снимите ячейку']; return [`Держите E — снять: ${d.short ? low(d.name).split(',')[0] : low(d.name)}`, k ? R.squares(k) : 'другой узел — на экране или из рюкзака']; }
      case 'kept': return [`Сначала снимите ${ACC[look.by]}`, `иначе ${SLOT[look.slot]} не выйдет`];
      case 'mat': return [`E — положить на мат: ${low(data.parts[fitting(o)?.module.part]?.name ?? 'Узел')}`, ''];
      case 'check': return [o.kind === 'service' ? 'E — закрыть и проверить' : 'E — проверить сборку', ''];
      case 'take': return [`E — взять: ${st().bench.result?.name ?? o.name}`, ''];
      default: return null;
    }
  }

  // ------------------------------------------------------------ each frame
  function step(dt) {
    const {eye} = R.eyeDir(), l = F.toLocal(eye), d = Math.hypot(l[0] - 68.4, l[1] - 1.2, l[2] + 45);
    root.visible = d < 60 || !g.t;
    look = null;
    if (d > 30) { if (held) letGo(); if (root.visible) show(0); return; }
    sync();
    const o = order();
    if (check != null) { check += dt; if (check > 0.95) check = null; }
    if (d < 4.2 && !g.seated && !g.anim && !g.pose) {
      if (held && o) carry(dt, o);
      if (!held && !R.screens.focus) look = R.gaze(candidates(o));
      if (fast && o) fasten(dt, o);
    } else { if (held) letGo(); fast = null; }
    show(dt);
  }

  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), YA = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1);
  function pose(v) {
    v.mesh.position.set(...v.pos);
    v.mesh.quaternion.copy(q1.setFromAxisAngle(YA, v.yaw * D)).multiply(q2.setFromAxisAngle(ZA, (v.roll + (v.sway ?? 0)) * D));
  }
  /** Everything that moves, once a step. */
  function show(dt) {
    const o = order(), t = now();
    // The parts on their ways.
    for (const v of views.values()) {
      if (v.wait > 0) { v.wait -= dt; continue; }
      if (v.path && !v.byArm) {
        v.mesh.visible = true;
        const w = v.path;
        w.t += dt;
        const k = clamp(w.t / w.s), e = ease(k), a = w.a.p, b = w.b.p;
        if (w.via.length) { const m = w.via[0], u = 1 - e; for (let i = 0; i < 3; i++) v.pos[i] = u * u * a[i] + 2 * u * e * (2 * m[i] - (a[i] + b[i]) / 2) + e * e * b[i]; } else for (let i = 0; i < 3; i++) v.pos[i] = lerp(a[i], b[i], e);
        v.yaw = w.a.yaw + wrap(w.b.yaw - w.a.yaw) * e; v.roll = lerp(w.a.roll, w.b.roll, e);
        if (k >= 1) { v.path = null; v.pos = [...b]; if (w.sound) R.sfx(w.sound, {gain: 0.45, at: toSys(b)}); }
      }
      if (v !== views.get(held?.slot)) v.sway = 0;
      v.mesh.material = ((look?.what === 'part' || look?.what === 'strip') && look.slot === v.slot) || held?.slot === v.slot ? lit() : solid();
      pose(v);
      const seated = (v.state === 'placed' || v.state === 'fixed') && !v.path && !v.byArm;
      for (const f of v.fixes) {
        f.m.visible = seated && !!o;
        if (!seated || !o) continue;
        const dn = v.done.includes(f.i);
        if (dn) f.open = Math.max(0, f.open - dt * 9); else if (!(fast?.slot === v.slot && fast.i === f.i)) f.open = Math.min(1, f.open + dt * 5);
        const c = fixPos(o, v.id, f.i), b = base(o), up = isUp(v.id);
        f.m.material = look?.what === 'fix' && look.slot === v.slot && look.i === f.i ? lit() : solid();
        if (f.k === 'turn') { f.m.position.set(b[0], c[1], c[2]); f.m.rotation.set(0, 0, -PI / 3 * (1 - f.open)); } else if (f.k === 'latch') { f.m.position.set(...c); f.m.rotation.set(f.open * PI * 0.45, 0, 0); } else { const out = 0.009 * f.open; f.m.position.set(c[0] - (up ? 0 : out), c[1] + (up ? out : 0), c[2]); f.m.rotation.set(up ? 0 : f.open * 14, up ? f.open * 14 : 0, 0); }
      }
    }
    stepArm(dt, o);
    drawMachine(dt, o, t);
    // The outline of the seat.
    const h = held && o && views.get(held.slot);
    ghost.visible = !!h;
    if (h) {
      const p = o.parts.find((x) => x.slot === held.slot);
      ghost.geometry = partGeo(p.id, data.parts[p.id], {own: p.own, label: labelOf()});
      ghost.position.set(...seatPos(o, p.id));
      const ok = ready(o, p), near = clamp(1 - (held.e - 0.04) / 0.16);
      ghostMat.uniforms.uC.value.setHex(!ok ? 0xff6a5e : held.turn <= data.snap.deg && held.e < 0.05 ? 0x7dffb0 : held.turn <= data.snap.deg ? 0x4fd6ff : 0xffb53d);
      ghostMat.uniforms.uA.value = (0.55 + 0.45 * near) * (0.85 + 0.15 * Math.sin(g.t * 5));
    }
    // The vice closes on a weapon.
    const want = o && base(o) === G0 && (o.phase === 'ready' || o.parts.some((p) => p.state === 'placed' || p.state === 'fixed')) ? 1 : 0;
    jaw.userData.k = lerp(jaw.userData.k ?? 0, want, 1 - Math.exp(-dt * 7));
    jaw.position.set(G0[0] + 0.12 * (1 - jaw.userData.k), G0[1], G0[2]);
    lamps.forEach((m, i) => { m.visible = check != null ? check > i * 0.2 : o?.phase === 'ready'; });
    // The finished thing: whole, one mesh.
    const res = o?.phase === 'ready' ? st().bench.result : null;
    const geo = took ? took.geo : res && wholeOf(data, res.module);
    done.visible = !!geo && (!!took || !!res);
    if (geo) {
      if (done.geometry !== geo) done.geometry = geo;
      done.material = look?.what === 'take' ? lit() : solid();
      if (took) {
        took.t += dt / 0.28;
        const e = ease(clamp(took.t)), {eye, dir} = eyeLocal(), to = [eye[0] + dir[0] * 0.3, eye[1] - 0.42, eye[2] + dir[2] * 0.3 + 0.2];
        done.position.set(...took.from.map((x, i) => lerp(x, to[i], e))); done.rotation.y = -PI / 2 * e;
        if (took.t >= 1) { took = null; done.rotation.y = 0; }
      } else { const b = o.kind === 'part' ? [G0[0], TOP + 0.03 - geo.boundingBox.min.y, G0[2] - 0.2] : base(o); done.position.set(...b); done.rotation.y = 0; }
    }
    if (o?.phase === 'ready') for (const v of views.values()) { v.mesh.visible = false; for (const f of v.fixes) f.m.visible = false; }
    // Material on its way down the hopper.
    for (let i = drops.length - 1; i >= 0; i--) {
      const x = drops[i];
      x.t += dt;
      const k = clamp(x.t / 0.32), e = ease(k), fall = clamp((x.t - 0.32) / 0.16);
      x.m.position.set(lerp(x.a[0], HOPPER[0] + 0.06, e), lerp(x.a[1], HOPPER[1] + 0.1, e) - 0.22 * fall * fall, lerp(x.a[2], HOPPER[2], e)); x.m.rotation.set(0.5 * (1 - e), PI / 2 * e, 0);
      if (fall >= 1) { root.remove(x.m); drops.splice(i, 1); R.sfx('forgeDrop', {gain: 0.8, at: toSys(HOPPER)}); }
    }
    // The driver at the fastener under the dot.
    const fx = fast && o ? {id: o.parts.find((p) => p.slot === fast.slot)?.id, i: fast.i} : null;
    tool.visible = !!fx?.id;
    if (fx?.id) {
      const c = fixPos(o, fx.id, fx.i), up = isUp(fx.id), kind = data.parts[fx.id].fix[fx.i].k;
      tool.position.set(c[0] - (up ? 0 : kind === 'turn' ? 0.004 : 0.014), c[1] + (up ? 0.014 : 0), c[2]);
      tool.rotation.set(0, 0, up ? -PI / 2 : 0);
      toolBit.rotation.x = fast.t * (6 + 26 * fast.k);
      gauge.material.uniforms.uK.value = fast.k;
    }
    for (const m of ingots) { const s = st().bench.stock?.[m.userData.good]; m.visible = !s || s.units * (m.userData.good === 'crystal' ? 1 : 1) > m.userData.i; m.material = look?.what === 'bin' && look.good === m.userData.good ? lit() : solid(); }
    drawScreens(o, t);
  }

  // ------------------------------------------------------------ the arm
  function stepArm(dt, o) {
    const j = arm.jobs[0];
    let to = PARK, speed = 1.9;
    if (j) {
      const v = j.v, lift = partGeo(v.id, data.parts[v.id]).boundingBox.max.y + 0.05;
      speed = 3.4 + arm.jobs.length;
      if (j.phase === 0) { to = [v.pos[0], v.pos[1] + 0.07, v.pos[2]]; if (dist3(arm.at, to) < 0.02) { j.phase = 1; j.t = 0; R.sfx('forgeServo', {gain: 0.5, at: toSys(to)}); } } else if (j.phase === 1) { to = arm.at; j.t += dt; arm.open = 1 - clamp(j.t / 0.12); if (j.t > 0.14) { j.phase = 2; j.a = [...v.pos]; j.y = v.yaw; j.r = v.roll; j.t = 0; } } else if (j.phase === 2) {
        j.t += dt * (1 + arm.jobs.length * 0.35);
        const k = clamp(j.t / 0.85), e = ease(k), b = j.to.p;
        v.pos = [lerp(j.a[0], b[0], e), lerp(j.a[1], b[1], e) + Math.sin(k * PI) * 0.16, lerp(j.a[2], b[2], e)]; v.yaw = j.y * (1 - e); v.roll = j.r * (1 - e);
        arm.at = [v.pos[0], v.pos[1] + 0.07, v.pos[2]]; to = arm.at;
        if (k >= 1) { j.phase = 3; j.t = 0; R.sfx('forgeSeat', {gain: 0.7, at: toSys(b)}); R.sfx('forgeLatch', {gain: 0.5, at: toSys(b)}); }
      } else { to = arm.at; j.t += dt; arm.open = clamp(j.t / 0.12); if (j.t > 0.16) { v.byArm = false; v.path = null; arm.jobs.shift(); } }
      void lift;
      if (!views.has(v.slot)) arm.jobs.shift();
    }
    const n = dist3(arm.at, to), s = speed * dt;
    if (n > 1e-4) for (let i = 0; i < 3; i++) arm.at[i] += (to[i] - arm.at[i]) * Math.min(1, s / n);
    // Two links from the rail to the hand, the elbow over the table.
    const dx = arm.at[0] - SHOULDER[0], dy = arm.at[1] + 0.06 - SHOULDER[1], L = clamp(Math.hypot(dx, dy), 0.05, LINK * 2 - 0.01), a = Math.atan2(dy, dx), b = Math.acos(L / 2 / LINK), a1 = a - b;
    const ex = SHOULDER[0] + Math.cos(a1) * LINK, ey = SHOULDER[1] + Math.sin(a1) * LINK, z = arm.at[2];
    arm.base.position.set(SHOULDER[0], SHOULDER[1], z);
    arm.l1.position.set(SHOULDER[0], SHOULDER[1], z); arm.l1.rotation.z = a1;
    arm.l2.position.set(ex, ey, z); arm.l2.rotation.z = Math.atan2(arm.at[1] + 0.06 - ey, arm.at[0] - ex);
    arm.grip.position.set(arm.at[0], arm.at[1] + 0.06, z); arm.grip.scale.z = 0.72 + 0.28 * arm.open;
    armBtn.material = look?.what === 'arm' ? lit() : solid(); armBtn.position.x = ARM_BTN[0] + (o?.arm != null ? 0.008 : 0);
    armBtn.visible = true;
  }

  // ------------------------------------------------------------ the machine
  const mk = {k: 0, on: false};
  function drawMachine(dt, o, t) {
    const p = o?.phase === 'build' ? o.parts.find((x) => x.t1 > x.t0 && t >= x.t0 && t < x.t1) : null;
    mk.on = !!p;
    work.visible = !!p;
    let hx = CHAMBER[0], hy = 1.52, hz = CHAMBER[2];
    if (p) {
      const geo = partGeo(p.id, data.parts[p.id], {own: p.own, label: labelOf()}), bb = geo.boundingBox, k = clamp((t - p.t0) / (p.t1 - p.t0));
      if (work.geometry !== geo) work.geometry = geo;
      const cy = 1.09 - bb.min.y, cz = CHAMBER[2] - (bb.min.z + bb.max.z) / 2;
      work.position.set(CHAMBER[0], cy, cz);
      const front = lerp(-bb.max.z, -bb.min.z, k);
      cutMat.userData.uCut.value.w = front;
      // The head runs across the hot edge, over and round.
      const w = g.t * 9.5;
      hz = cz - front; hx = CHAMBER[0] + Math.sin(w) * (bb.max.x - bb.min.x) * 0.5; hy = cy + bb.max.y + 0.035 + Math.sin(w * 0.37) * 0.012;
      if (p.slot !== mk.slot) mk.slot = p.slot;
      spark.position.set(hx, hy - 0.03, hz); spark.intensity = 0.5 + 0.5 * Math.abs(Math.sin(g.t * 37) * Math.sin(g.t * 23));
    } else spark.intensity = 0;
    const s = 1 - Math.exp(-dt * (p ? 26 : 4));
    head.position.set(lerp(head.position.x || hx, hx, s), lerp(head.position.y || hy, hy, s), lerp(head.position.z || hz, hz, s));
    inner.intensity = 0.35 + (p ? 0.35 : 0);
    const full = o?.phase === 'load' && !lacking(o);
    buttonGlow.visible = full ? Math.sin(g.t * 6) > -0.4 : !!p;
    button.material = look?.what === 'start' ? lit() : solid();
    button.position.x = 68.115 + (p ? 0.008 : 0);
  }

  // ------------------------------------------------------------ the screens
  const T = (c, s, x, y, px, col, w = 700, max = 1e9) => { c.font = `${w} ${px}px ${FONT}`; while (c.measureText(s).width > max && px > 20) { px -= 2; c.font = `${w} ${px}px ${FONT}`; } c.fillStyle = col; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); return c.measureText(s).width; };
  const ACC = {body: 'корпус', barrel: 'ствол', muzzle: 'насадку', coil: 'катушку', cell: 'ячейку', sight: 'прицел', case: 'корпус', core: 'сердечник', board: 'плату', cover: 'крышку'};
  const WHAT = {alloy: 'слиток сплава', metal: 'слиток стали', crystal: 'кристалл'};
  /**
   * The next move in at most eight words, a short line about it, and where it
   * is: the wall over the vice, the bench's screen and the bots say the same.
   */
  function next() {
    const o = order();
    if (!o) {
      const tale = (R.st.story?.list ?? []).find((s) => s.id === 'forge' && s.status === 'active');
      if (tale?.steps?.find((x) => x.now)?.id === 'test') return {say: 'Проверьте оружие на стенде или в тире', sub: 'слева у стены стенд, дальше дверь в тир'};
      const own = mine('alloy').filter((t) => t.module?.by === 'player').length;
      return {say: 'Выберите на экране справа, что собрать', sub: own ? `своих слитков с вами: ${own}` : 'оружие или модуль', at: 'screen'};
    }
    if (o.phase === 'load') {
      const n = lacking(o);
      if (!n) return {say: 'Нажмите зелёную кнопку: станок начнёт', sub: 'материал загружен', at: 'start'};
      const m = data.stock[n.good], of = Math.round(n.g / m.g), i = Math.min(of, Math.round(n.have / m.g) + 1), has = mine(n.good);
      return {say: has.length ? `Вложите ${WHAT[n.good]} в приёмник слева` : `Возьмите ${WHAT[n.good]} на полке слева`, sub: `${i} из ${of}${has[0]?.module?.by === 'player' ? `, свой, качество ${has[0].quality}` : ''}`, at: has.length ? 'hopper' : 'bin', good: n.good};
    }
    if (o.phase === 'ready' && o.kind === 'service' && o.job) return {say: 'Карабин стреляет. Сдайте его на экране', here: 'Карабин стреляет: можно сдавать', sub: 'экран справа', at: 'screen'};
    if (o.phase === 'ready') return {say: 'Готово. Заберите с верстака', sub: `качество ${st().bench.result?.module?.q ?? avgQ(st().bench.result)}`, at: 'take'};
    if (o.arm != null) return {say: 'Рука собирает сама, подождите', sub: 'обычное качество', at: 'arm'};
    const short = (p) => data.parts[p.id].name.split(',')[0], hold = held && o.parts.find((p) => p.slot === held.slot);
    if (hold && !ready(o, hold)) { const b = (data.parts[hold.id].needs ?? []).map((n) => o.parts.find((x) => x.slot === n)).find((x) => x && x.state !== 'fixed'); return {say: `Сначала закрепите ${ACC[b?.slot] ?? 'корпус'}`, sub: 'E — положить на место', at: 'part', slot: b?.slot}; }
    if (hold && held.turn > data.snap.deg) return {say: `Крутите колесо: ещё ${Math.round(held.turn)}°`, sub: short(hold), at: 'seat', slot: hold.slot};
    if (hold) return {say: `Ведите ${ACC[hold.slot]} к светящемуся гнезду`, sub: 'поворот верный', at: 'seat', slot: hold.slot};
    const pl = o.parts.find((p) => p.state === 'placed');
    if (pl) return {say: `Держите E: ${FIX[data.parts[pl.id].fix[Math.min(pl.fixed, pl.fix - 1)].k]}, отпустите в зелёном`, sub: `${SLOT[pl.slot]}: ${pl.fixed + 1} из ${pl.fix}`, at: 'fix', slot: pl.slot};
    const nx = o.parts.find((p) => p.state === 'tray' && ready(o, p));
    if (nx) return {say: `Возьмите с мата ${ACC[nx.slot]}`, sub: short(nx), at: 'part', slot: nx.slot};
    const m = o.parts.find((p) => p.state === 'making') ?? o.parts.find((p) => p.state === 'wait');
    if (m) return {say: `Станок делает ${ACC[m.slot]}: ещё ${Math.max(0, Math.ceil(m.t1 - now()))} с`, sub: short(m), at: 'machine', slot: m.slot};
    if (o.kind === 'service') {
      const free = freeOf(o), ga = meters(), mine2 = free && fitting(o);
      // A customer's: the gauges and the table name the unit, then it comes off.
      if (ga && !ga.out) return ga.whole ? {say: `Найдите мёртвый узел: ${ga.was[0]} В, ${ga.was[1]} А`, here: ga.symptom, sub: 'таблица на экране справа', at: 'strip'} : {say: 'Снимите мёртвый узел: держите E', sub: `приборы показали ${ga.was[0]} В и ${ga.was[1]} А`, at: 'strip'};
      if (free && mine2 && data.parts[mine2.module.part].slot === free.slot) return {say: `Верните ${ACC[free.slot]}: E на мате`, sub: 'он с вами', at: 'mat'};
      if (ga?.ok) return {say: 'Приборы в норме. Нажмите E на корпусе', sub: 'закрыть и проверить', at: 'check'};
      return free ? {say: `Выберите ${ACC[free.slot]} на экране справа`, here: `Выберите ${ACC[free.slot]}: какой поставить`, sub: 'или положите свой узел на мат', at: 'screen'} : {say: 'Держите E на узле, чтобы снять', sub: 'E на корпусе: проверить и закрыть', at: 'strip'};
    }
    return {say: 'Нажмите E на сборке: проверка', sub: 'всё закреплено', at: 'check'};
  }
  /** The mat shows where the parts of this order lie: lit while they are there. */
  function drawMat(o, n) {
    const nx = n.at === 'part' ? n.slot : '';
    mat.draw(o ? `${o.recipe}|${nx}|${o.parts.map((p) => p.id + p.state).join()}` : '', (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(120,160,180,0.28)'; c.lineWidth = 4; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 18); c.stroke();
      if (!o) return;
      for (const p of o.parts) {
        if (p.state === 'fixed' || p.state === 'placed') continue;
        const r = restOf(p), X = (r.at[1] - MAT.z0) * MAT.px, Y = (MAT.x1 - r.at[0]) * MAT.px, L = (r.half[1] + 0.022) * MAT.px, B = (r.half[0] + 0.022) * MAT.px, on = p.state === 'tray';
        c.save(); c.translate(X, Y); c.rotate(-r.yaw * D);
        c.beginPath(); c.roundRect(-L, -B, L * 2, B * 2, 14);
        // The one to take now is the bright one.
        const now1 = on && p.slot === nx;
        c.fillStyle = now1 ? 'rgba(79,214,255,0.30)' : on ? 'rgba(79,214,255,0.06)' : 'rgba(255,181,61,0.05)'; c.fill();
        if (!on) c.setLineDash([16, 12]);
        c.lineWidth = now1 ? 10 : 4; c.strokeStyle = now1 ? '#7fe4ff' : on ? 'rgba(110,170,190,0.6)' : 'rgba(255,181,61,0.6)'; c.stroke();
        c.restore();
        // Its name, on the player's side of the outline.
        const down = Math.abs(Math.sin(r.yaw * D)) * L + Math.abs(Math.cos(r.yaw * D)) * B;
        c.textAlign = 'center';
        T(c, data.parts[p.id].shape === 'silencer' ? 'насадка' : SLOT[p.slot] ?? p.slot, X, Math.min(h - 22, Y + down + 44), 40, now1 ? '#ffffff' : on ? '#a9c6d2' : '#d9b277', 700);
        c.textAlign = 'left';
      }
    });
  }
  /** Words into lines no wider than `max`. */
  function fold(c, text, px, max) { c.font = `700 ${px}px ${FONT}`; const out = ['']; for (const w of text.split(' ')) { const l = out.at(-1), t = l ? `${l} ${w}` : w; if (l && c.measureText(t).width > max) out.push(w); else out[out.length - 1] = t; } return out; }
  function drawScreens(o, t) {
    const L = next(), good = fine && g.t - fine.t < 2;
    drawMat(o, L);
    glow(L);
    const key = L.say + L.sub + (o?.parts.map((p) => p.state[0] + p.fixed).join('') ?? '') + (good ? 'f' : '') + (held ? 'h' : '');
    wall.draw(key, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      if (o) {
        const n = o.parts.length, k = (w - 56 + 12) / n;
        o.parts.forEach((p, i) => {
          const x = 28 + i * k, W2 = k - 12, on = p.state === 'fixed', cur = p.state === 'placed' || held?.slot === p.slot;
          c.fillStyle = on ? '#0f3a26' : cur ? '#123744' : '#0c1c24'; c.beginPath(); c.roundRect(x, 26, W2, 150, 12); c.fill();
          c.strokeStyle = on ? '#5fe08a' : cur ? '#4fd6ff' : p.state === 'making' ? '#ffb53d' : '#28505e'; c.lineWidth = 5; c.stroke();
          T(c, slotName(o, p), x + 14, 90, 42, on ? '#5fe08a' : cur ? '#4fd6ff' : '#c5d5dc', 700, W2 - 26);
          T(c, on ? 'стоит' : p.state === 'placed' ? `крепёж ${p.fixed}/${p.fix}` : p.state === 'tray' ? 'на мате' : p.state === 'making' ? 'в станке' : 'ждёт', x + 14, 148, 36, on ? '#5fe08a' : p.state === 'making' ? '#ffb53d' : '#93a9b3', 600, W2 - 26);
        });
      } else T(c, 'Большой верстак', 36, 122, 72, '#93a9b3', 700, w - 72);
      c.fillStyle = '#e8752a'; c.fillRect(0, 206, w, 7);
      const ls = fold(c, L.say, 92, w - 72).slice(0, 2);
      ls.forEach((l, i) => T(c, l, 36, (ls.length > 1 ? 316 : 356) + i * 104, 92, '#ffffff', 700, w - 72));
      T(c, good ? 'Точно в зелёном' : L.sub, 36, 552, 62, good ? '#5fe08a' : '#4fd6ff', 700, w - 72);
    });
    const m = o?.parts.find((p) => p.t1 > p.t0 && t >= p.t0 && t < p.t1), need = o?.phase === 'load' ? lacking(o) : null, left = m ? Math.ceil(m.t1 - t) : 0;
    mach.draw(m ? `m${left}${m.id}` : need ? `n${need.have}${need.good}` : `${o?.phase}`, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      if (m) { T(c, `${left}`, 26, 190, 190, '#ffb53d', 800); T(c, 'с', 270, 190, 90, '#ffb53d'); T(c, data.parts[m.id].short ?? '', 26, 280, 74, '#eaf6ff', 700, w - 50); } else if (need) { const s = data.stock[need.good]; T(c, 'НУЖЕН', 26, 90, 66, '#93a9b3'); T(c, need.good === 'crystal' ? 'кристалл' : need.good === 'alloy' ? 'сплав' : 'сталь', 26, 190, 100, '#eaf6ff', 800, w - 50); T(c, `${Math.round(need.have / s.g)} из ${Math.round(need.g / s.g)}`, 26, 288, 80, '#ffb53d'); } else if (o?.phase === 'load') { T(c, 'ПУСК', 26, 160, 130, '#5fe08a', 800); T(c, 'материал есть', 26, 260, 60, '#eaf6ff', 700, w - 50); } else { T(c, 'СТАНОК', 26, 130, 92, '#4fd6ff', 800); T(c, 'свободен', 26, 230, 76, '#93a9b3'); }
    });
    const pr = ['metal', 'alloy', 'crystal'].map((k) => st().bench.stock?.[k]?.price ?? '—');
    price.draw(pr.join('|'), (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      ['Сталь', 'Сплав', 'Кристалл'].forEach((s, i) => { const x = i * w / 3; if (i) { c.fillStyle = '#28505e'; c.fillRect(x - 2, 14, 4, h - 28); } T(c, s, x + 22, 66, 58, '#eaf6ff', 700, w / 3 - 40); T(c, `${pr[i]} кр`, x + 22, 134, 58, '#5fe08a', 700, w / 3 - 40); });
    });
  }
  /** A thin lit frame round the place of the next move at the machine. */
  function glow(L) {
    const at = L.at === 'hopper' ? 'hopper' : L.at === 'bin' ? 'bin' : null, k = 0.5 + 0.5 * Math.sin(g.t * 5);
    hopGlow.visible = at === 'hopper' && k > 0.25;
    binGlow.visible = at === 'bin' && k > 0.25;
    if (binGlow.visible) binGlow.position.z = BINS[L.good][2];
  }
  const slotName = (o, p) => { const w = data.weapons[o.recipe]?.slots.find((s) => s.slot === p.slot); return w ? w.name : {case: 'Корпус', core: 'Блок', board: 'Плата', cover: 'Крышка'}[p.slot] ?? data.parts[p.id].short; };
  function avgQ(card) { const ps = Object.values(card?.module?.parts ?? {}); return ps.length ? Math.round(ps.reduce((a, p) => a + p.q, 0) / ps.length) : 500; }

  // ------------------------------------------------------------ geometry
  function buildTable(k) {
    k.box([67.9, 0.9, -47.12], [68.985, 0.952, -42.9], P.graph, 0.008);
    k.box([67.886, 0.904, -47.12], [67.902, 0.95, -42.9], P.steel, 0.003);
    // A ruler on the front edge: one metre, in centimetres.
    k.mark(cell('ruler', 1500, 40, (c, w, h) => { c.fillStyle = '#c4ccd2'; c.fillRect(0, 0, w, h); c.fillStyle = '#15191c'; for (let i = 0; i <= 100; i++) c.fillRect(i / 100 * (w - 3), 0, 2.4, i % 10 ? (i % 5 ? 12 : 18) : 26); c.font = `700 18px ${FONT}`; for (let i = 1; i < 10; i++) c.fillText(String(i * 10), i / 10 * w + 5, h - 6); }), 1, 0.027, [67.8855, 0.927, -45.1], '-x', P.steel);
    // The mat; its lit outlines come with every order (drawMat).
    k.box([67.93, 0.95, -45.96], [68.86, 0.96, -43.36], P.mat, 0.003);
    // The low tray of the modules and the foot of the vice.
    k.box([68.23, 0.958, -45.19], [68.53, 0.984, -44.71], P.slate, 0.004);
    for (const x of [68.25, 68.51]) for (const z of [-45.17, -44.73]) k.box([x - 0.016, 0.98, z - 0.016], [x + 0.016, 0.9875, z + 0.016], P.orange, 0.003);
    k.box([68.226, 0.968, -44.93], [68.232, 1.002, -44.79], P.dark, 0.001);
    k.box([68.66, 0.955, -44.96], [68.82, 0.99, -44.72], P.graph, 0.006); k.box([68.7, 0.98, -44.9], [68.78, 1.3, -44.78], P.white, 0.012); k.box([68.694, 1.12, -44.905], [68.786, 1.15, -44.775], P.orange, 0.004);
    // Drawers on both sides, knees between them.
    const DR = [['ВИНТЫ', 'КЛЮЧИ', 'ЩУПЫ', 'ПЛАТЫ'], ['КАТУШКИ', 'ЯЧЕЙКИ', 'ОПТИКА', 'МУФТЫ']];
    [[-47.08, -45.95], [-44.06, -42.94]].forEach(([a, b], n) => {
      k.box([68.04, 0.1, a], [68.96, 0.9, b], P.panel, 0.006); k.box([68.1, 0.0, a + 0.04], [68.94, 0.11, b - 0.04], P.dark, 0.004);
      for (let i = 0; i < 4; i++) { const y = 0.12 + i * 0.193, c = (a + b) / 2; k.box([68.012, y, a + 0.018], [68.045, y + 0.183, b - 0.018], P.white, 0.005); k.box([67.99, y + 0.142, c - 0.2], [68.014, y + 0.16, c + 0.2], P.graph, 0.004); k.mark(print(DR[n][3 - i], {w: 300, h: 72, bg: '#e6eaed', fg: '#14181b', weight: 800, size: 56}), 0.3, 0.072, [68.0115, y + 0.068, c], '-x', P.white); }
    });
    k.box([68.8, 0.16, -45.95], [68.96, 0.22, -44.06], P.graph, 0.01);
    // The board behind: panels with a grid of holes, a frame, tools at their hooks.
    k.box([68.945, 0.95, -47.12], [68.99, 2.32, -42.9], P.slate, 0.006);
    const perf = cell('perf', 200, 200, (c, w, h) => { c.fillStyle = '#56616b'; c.fillRect(0, 0, w, h); c.fillStyle = '#23292e'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc((i + 0.5) * 25, (j + 0.5) * 25, 4.4, 0, 7); c.fill(); } });
    for (let i = 0; i < 6; i++) for (const y of [1.18, 1.62]) k.mark(perf, 0.44, 0.44, [68.9435, y, -45.76 + i * 0.44], '-x', {c: 0xffffff, r: 0.6});
    for (const y of [0.968, 2.31]) k.box([68.925, y - 0.014, -47.12], [68.99, y + 0.014, -42.9], P.graph, 0.004);
    tools(k);
    k.box([68.936, 1.405, -45.35], [68.952, 1.925, -44.37], P.dark, 0.006);
    // The dispenser at the right end: the ready parts come out of it.
    k.box([68.36, 0.952, -43.32], [68.94, 1.34, -42.92], P.white, 0.01); k.box([68.44, 0.985, -43.33], [68.8, 1.2, -43.31], P.dark, 0.003); k.box([68.42, 1.2, -43.335], [68.82, 1.216, -43.31], P.orange, 0.003); k.mark(print('ВЫДАЧА', {w: 260, h: 64, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.22, 0.054, [68.3585, 1.25, -43.12], '-x', P.white);
    // The arm's button with its price.
    k.box([68.9, ARM_BTN[1] - 0.05, ARM_BTN[2] - 0.05], [68.95, ARM_BTN[1] + 0.05, ARM_BTN[2] + 0.05], P.graph, 0.006); k.mark(print('РУКА\n30 кр', {w: 220, h: 128, bg: '#2c3238', fg: '#ffb53d', weight: 800}), 0.17, 0.099, [68.9405, ARM_BTN[1] - 0.13, ARM_BTN[2]], '-x', P.graph);
    // The rail of the arm, the lamp over the hands.
    k.box([68.86, 2.02, -46.0], [68.94, 2.07, -42.96], P.steel, 0.004); k.box([68.88, 2.0, -46.0], [68.92, 2.02, -42.96], P.graph, 0.002);
    k.box([68.34, 2.2, -46.0], [68.5, 2.235, -43.3], P.white, 0.008); k.box([68.36, 2.192, -45.96], [68.48, 2.2, -43.34], P.lamp, 0.001);
    for (const z of [-45.7, -43.6]) k.box([68.48, 2.206, z - 0.02], [68.96, 2.23, z + 0.02], P.graph, 0.004);
  }
  function tools(k) {
    const flat = (pts, z, y, paint, d = 0.012) => k.add(pull(pts, d, 0.0015), paint, {r: [0, -PI / 2, 0], p: [68.93, y, z]});
    const key = (s) => [[-0.02 * s, 0.1 * s], [-0.026 * s, 0.13 * s], [-0.012 * s, 0.15 * s], [-0.012 * s, 0.128 * s], [0.012 * s, 0.128 * s], [0.012 * s, 0.15 * s], [0.026 * s, 0.13 * s], [0.02 * s, 0.1 * s], [0.009 * s, 0.085 * s], [0.009 * s, -0.12 * s], [-0.009 * s, -0.12 * s], [-0.009 * s, 0.085 * s]];
    [1.05, 0.88, 0.74].forEach((s, i) => flat(key(s), -45.78 + i * 0.085, 1.62, P.steel));
    flat([[-0.09, 0.09], [0.09, 0.09], [0.09, 0.07], [-0.07, 0.07], [-0.07, -0.09], [-0.09, -0.09]], -44.05, 1.72, P.steel, 0.008);
    for (let i = 0; i < 4; i++) { k.box([68.915, 1.62, -43.96 + i * 0.075], [68.945, 1.72, -43.935 + i * 0.075], i % 2 ? P.orange : P.graph, 0.006); k.box([68.926, 1.52, -43.952 + i * 0.075], [68.934, 1.63, -43.944 + i * 0.075], P.steel, 0.001); }
    k.box([68.91, 1.5, -43.42], [68.945, 1.86, -43.05], P.white, 0.006); k.mark(print('ОТПУСТИ\nВ ЗЕЛЁНОМ', {w: 300, h: 150, bg: '#e6eaed', fg: '#2b7a4b', weight: 800}), 0.33, 0.165, [68.9085, 1.75, -43.235], '-x', P.white);
    k.mark(cell('greenarc', 240, 130, (c, w, h) => { c.fillStyle = '#e6eaed'; c.fillRect(0, 0, w, h); c.lineWidth = 20; const a0 = PI * 1.02; c.strokeStyle = '#9fb0ba'; c.beginPath(); c.arc(w / 2, h - 10, 92, a0, a0 + PI * 0.78); c.stroke(); c.strokeStyle = '#2f9d5b'; c.beginPath(); c.arc(w / 2, h - 10, 92, a0 + PI * 0.78, PI * 1.98); c.stroke(); c.strokeStyle = '#20262b'; c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2, h - 10); c.lineTo(w / 2 + 70, h - 50); c.stroke(); }), 0.24, 0.13, [68.9085, 1.585, -43.235], '-x', P.white);
  }
  function buildMachine(k) {
    const x0 = 68.13, x1 = 68.94, z0 = -47.1, z1 = -46.0;
    k.box([x0, 0.952, z0], [x1, 1.05, z1], P.graph, 0.008); k.box([x0, 1.71, z0], [x1, 1.82, z1], P.white, 0.012); k.box([68.88, 1.04, z0], [x1, 1.72, z1], P.white, 0.004);
    k.box([x0, 1.04, z0], [68.9, 1.72, z0 + 0.05], P.white, 0.006);
    k.box([x0, 1.04, -46.345], [68.32, 1.72, z1], P.white, 0.01); k.box([68.3, 1.32, z1 - 0.03], [68.4, 1.72, z1], P.white, 0.004); k.box([68.8, 1.04, z1 - 0.03], [68.9, 1.72, z1], P.white, 0.004); k.box([68.3, 1.68, z1 - 0.03], [68.9, 1.72, z1], P.white, 0.004); k.box([68.3, 1.3, z1 - 0.03], [68.9, 1.325, z1 + 0.004], P.orange, 0.004);
    k.box([x0 - 0.006, 1.7, z0 + 0.03], [x0 + 0.004, 1.716, -46.35], P.orange, 0.002); k.box([x0 - 0.006, 1.046, z0 + 0.03], [x0 + 0.004, 1.062, -46.35], P.orange, 0.002);
    // Inside: the bed with its slots, two rails, a light strip.
    k.box([68.3, 1.05, z0 + 0.06], [68.86, 1.085, -46.36], P.steel, 0.003); for (let i = 0; i < 4; i++) k.box([68.36 + i * 0.13, 1.084, z0 + 0.07], [68.38 + i * 0.13, 1.0865, -46.37], P.dark, 0.0008);
    for (const x of [68.36, 68.78]) k.z([[0, 0], [0.011, 0], [0.011, 0.72], [0, 0.72]], P.steel, z0 + 0.03, [x, 1.63], 14);
    k.box([68.2, 1.7, z0 + 0.08], [68.24, 1.708, -46.38], {c: 0xdff1ff, r: 0.5, g: 2.6}, 0.001);
    // The hopper: a steel mouth at the hand's height; the panel over it.
    k.box([68.0, 1.075, -46.315], [68.14, 1.09, -46.025], P.steel, 0.003); for (const z of [-46.315, -46.037]) k.box([68.0, 1.08, z], [68.14, 1.2, z + 0.012], P.steel, 0.003);
    k.box([68.0, 1.08, -46.31], [68.012, 1.15, -46.03], P.orange, 0.003); k.box([68.126, 1.09, -46.3], [68.134, 1.235, -46.04], P.dark, 0.002);
    k.mark(print('СЮДА', {w: 200, h: 60, bg: '#e8752a', fg: '#1b1e21', weight: 800}), 0.17, 0.051, [67.9995, 1.115, -46.17], '-x', P.orange);
    k.box([68.112, 1.46, -46.32], [68.132, 1.66, -46.02], P.dark, 0.004); k.mark(print('ПУСК', {w: 160, h: 56, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.13, 0.0455, [68.1285, 1.255, -46.17], '-x', P.white);
    // The shelf with material over the machine.
    k.box([68.55, 1.94, z0], [68.94, 1.956, z1], P.graph, 0.004); k.box([68.545, 1.82, z0], [68.56, 1.956, z1], P.graph, 0.003);
    for (const z of [z0, -46.71, -46.375, z1 - 0.012]) k.box([68.6, 1.95, z], [68.94, 2.12, z + 0.012], P.graph, 0.003);
  }
  function headGeo() { const k = new Kit(); k.box([-0.045, 0.02, -0.04], [0.045, 0.1, 0.04], P.white, 0.008); k.box([-0.047, 0.052, -0.042], [0.047, 0.064, 0.042], P.orange, 0.002); k.add(cyl(0.012, 0.03, 0.003, 18), P.brass, {p: [0, -0.008, 0]}); k.add(cyl(0.004, 0.008, 0.001, 10), {c: 0xffc890, r: 0.4, g: 4}, {p: [0, -0.015, 0]}); k.box([-0.23, 0.085, -0.016], [0.23, 0.108, 0.016], P.graph, 0.003); return k.merge(); }
  function jawGeo() { const k = new Kit(); k.box([0.03, -0.004, 0.002], [0.3, 0.058, 0.062], P.graph, 0.006); k.box([0.0265, -0.002, -0.004], [0.034, 0.056, 0.068], P.rubber, 0.002); k.box([-0.02, -0.027, 0.01], [0.06, -0.0225, 0.054], P.rubber, 0.0015); k.box([0.02, -0.034, 0.008], [0.09, -0.026, 0.056], P.steel, 0.002); k.box([0.08, -0.034, 0.01], [0.1, 0.0, 0.054], P.steel, 0.002); k.box([0.12, 0.018, -0.006], [0.18, 0.036, 0.07], P.orange, 0.004); return k.merge(); }
  function armBase() { const k = new Kit(); k.box([-0.03, -0.05, -0.09], [0.13, 0.05, 0.09], P.white, 0.012); k.add(cyl(0.05, 0.13, 0.004, 28), P.graph, {r: [PI / 2, 0, 0], p: [0, 0, -0.065]}); k.add(cyl(0.02, 0.136, 0.002, 18), P.orange, {r: [PI / 2, 0, 0], p: [0, 0, -0.068]}); return k.merge(); }
  function linkGeo(paint) { const k = new Kit(); k.box([0.0, -0.026, -0.03], [LINK, 0.026, 0.03], paint, 0.012); k.box([0.1, -0.028, -0.032], [LINK - 0.14, -0.018, 0.032], P.graph, 0.003); for (const x of [0, LINK]) k.add(cyl(0.038, 0.09, 0.004, 24), P.graph, {r: [PI / 2, 0, 0], p: [x, 0, -0.045]}); k.add(cyl(0.015, 0.096, 0.002, 16), P.steel, {r: [PI / 2, 0, 0], p: [LINK, 0, -0.048]}); return k.merge(); }
  function gripGeo() { const k = new Kit(); k.add(cyl(0.024, 0.04, 0.003, 20), P.graph, {p: [0, -0.02, 0]}); k.box([-0.03, -0.034, -0.05], [0.03, -0.018, 0.05], P.white, 0.004); for (const s of [-1, 1]) { k.box([-0.012, -0.1, s * 0.044 - 0.006], [0.012, -0.03, s * 0.044 + 0.006], P.steel, 0.003); k.box([-0.014, -0.104, s * 0.038 - 0.006], [0.014, -0.072, s * 0.038 + 0.006], P.rubber, 0.003); } return k.merge(); }
  function toolGeo() { const k = new Kit(); k.x([[0, 0], [0.012, 0], [0.017, 0.006], [0.0175, 0.1], [0.021, 0.11], [0.021, 0.122], [0.018, 0.126], [0, 0.126]], P.graph, -0.156); k.x([[0.0172, 0], [0.0188, 0.002], [0.0188, 0.05], [0.0172, 0.052]], P.orange, -0.12); return k.merge(); }
  function bitGeo() { const k = new Kit(); k.add(pull(circle(0, 0, 0.0085, 6), 0.022, 0.001), P.steel, {r: [0, PI / 2, 0], p: [-0.019, 0, 0]}); k.x([[0, 0], [0.0045, 0], [0.0045, 0.016], [0, 0.016]], P.steel, -0.012); return k.merge(); }
  /** The round scale on the driver's butt: how far it is pulled, the green part of it. */
  function gaugeMesh() {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.019, 0.03, 56), new THREE.ShaderMaterial({
      toneMapped: false, side: THREE.DoubleSide, uniforms: {uK: {value: 0}},
      vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uK; varying vec2 vP;
void main() {
#include <logdepthbuf_fragment>
  float a = fract(0.25 - atan(vP.y, vP.x) / 6.2831853 + 1.0), r = length(vP);
  bool fine = a >= 0.8;
  vec3 c = fine ? vec3(0.05, 0.42, 0.18) : vec3(0.03, 0.09, 0.12);
  if (a <= uK) c = fine ? vec3(0.3, 1.0, 0.5) : vec3(0.31, 0.84, 1.0);
  if (r < 0.0202 || r > 0.0288) c = vec3(0.01);
  gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
#include <tonemapping_fragment>
}`,
    }));
    m.rotation.y = -PI / 2; m.position.x = -0.1575;
    return m;
  }

  void ghosts;
  return {
    root, step, press, wheel, prompt,
    release() { return false; },
    voices(T2, ear) {
      if (!root.visible) return;
      const e = F.toLocal(R.eyeDir().eye), d = dist3(e, CHAMBER);
      if (mk.on && d < 26) T2.forgeMachine = {gain: 0.2 * ear.fall(d, 1.6, 26), pos: ear.toEar(toSys(CHAMBER)), k: 0.5 + 0.5 * Math.sin(g.t * 1.3)};
      if (fast) T2.forgeDriver = {gain: 0.16, k: fast.k};
    },
    /** For the bots: where a thing of the bench is (system frame). */
    pointOf(what, slot, i = 0) {
      const o = order();
      const p = o?.parts.find((x) => x.slot === slot);
      const l = what === 'hopper' ? HOPPER : what === 'start' ? BUTTON : what === 'arm' ? ARM_BTN : what === 'bin' ? BINS[slot] : what === 'part' ? (views.get(slot)?.state !== 'tray' || views.get(slot).path ? null : middle(views.get(slot))) : what === 'seat' ? seatPos(o, p.id) : what === 'fix' ? fixPos(o, p.id, i) : what === 'whole' ? [base(o)[0], base(o)[1] + 0.03, base(o)[2] - (o.kind === 'service' && o.phase === 'build' ? 0 : 0.15)] : what === 'strip' ? views.get(slot) && middle(views.get(slot)) : what === 'mat' ? [68.12, TOP, -44.6] : null;
      return l && toSys(l);
    },
    get held() { return held; }, get look() { return look; }, get fast() { return fast; }, order, avgQ, next,
  };
}
