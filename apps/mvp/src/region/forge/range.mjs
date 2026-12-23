// The firing lanes and the test stand of the works. The targets of both lanes,
// their holes and the screens on the rests are in forge/targets.mjs; the core
// measures the thing on the stand (`R.st.forge.stand`): here the stand's ring
// runs along the thing for ten seconds and the wall shows what was measured
// against the factory's numbers.
import * as THREE from 'three';
import {Kit, P, pull, solid, lit, plate, once, low} from './kit.mjs';
import {wholeOf} from './parts.mjs';
import {createTargets, num, text} from './targets.mjs';

const PI = Math.PI;
const TOP = 0.95, CRADLE = [56, TOP + 0.2, -53.42], BOARD = {p: [56, 1.745, -53.82], w: 2.36, h: 0.9};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
export {num};

export function createRange(R) {
  const {g} = R, data = R.data.forge, place = data.place, built = R.view.built[place];
  if (!built) return null;
  const F = g.frames[place];
  const root = new THREE.Group();
  root.name = 'forge-range';
  root.userData.noCast = true;
  built.group.add(root);
  const st = () => R.st.forge ?? {};
  const now = () => (st().t ?? 0) + Math.max(0, g.t - R.stT);
  const toSys = (p) => F.toSys(p);
  const mesh = (geo, mat = solid()) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };

  const boards = createTargets(R, {root, toSys, now});

  // ------------------------------------------------------------ the stand
  {
    const k = new Kit();
    // Two forks that hold the thing by its body, and the ring's rail.
    k.box([54.95, TOP, -53.62], [57.05, TOP + 0.03, -53.22], P.graph, 0.008);
    k.box([55.0, TOP + 0.03, -53.3], [57.0, TOP + 0.045, -53.26], P.steel, 0.003); k.box([55.0, TOP + 0.03, -53.58], [57.0, TOP + 0.045, -53.54], P.steel, 0.003);
    for (const x of [55.86, 56.14]) k.add(pull([[-0.07, 0], [0.07, 0], [0.05, 0.13], [0.028, 0.13], [0, 0.095], [-0.028, 0.13], [-0.05, 0.13]], 0.024, 0.003), P.slate, {p: [x, TOP + 0.03, -53.42], r: [0, PI / 2, 0]}).add(pull([[-0.05, 0.131], [-0.028, 0.131], [0, 0.097], [0.028, 0.131], [0.05, 0.131], [0.05, 0.138], [0.026, 0.138], [0, 0.105], [-0.026, 0.138], [-0.05, 0.138]], 0.026, 0.001), P.orange, {p: [x, TOP + 0.03, -53.42], r: [0, PI / 2, 0]});
    // The board's body over the old back plate.
    const [x, y, z] = BOARD.p, w = BOARD.w / 2 + 0.035, h = BOARD.h / 2 + 0.035;
    k.box([x - w, y - h, z - 0.05], [x + w, y + h, z - 0.004], P.graph, 0.01);
    k.box([x - w + 0.02, y - h - 0.014, z - 0.045], [x + w - 0.02, y - h, z - 0.012], P.orange, 0.003);
    for (const s of [-1, 1]) k.box([x + s * 0.7 - 0.05, TOP - 0.02, z - 0.045], [x + s * 0.7 + 0.05, y - h + 0.01, z - 0.02], P.slate, 0.005);
    root.add(k.mesh());
  }
  const board = plate(BOARD.w, BOARD.h, 1888, 720);
  board.mesh.position.set(...BOARD.p); root.add(board.mesh);
  const eye = mesh(once('fr:ring', () => {
    const k = new Kit();
    k.x([[0.135, 0], [0.165, 0], [0.17, 0.005], [0.17, 0.041], [0.165, 0.046], [0.135, 0.046], [0.13, 0.041], [0.13, 0.005], [0.135, 0]], P.white, -0.023);
    k.x([[0.1285, 0.016], [0.1305, 0.016], [0.1305, 0.03], [0.1285, 0.03]], P.cyan, -0.023);
    for (const s of [-1, 1]) k.box([-0.03, -0.2, s * 0.13 - 0.014], [0.03, -0.09, s * 0.13 + 0.014], P.slate, 0.005);
    return k.merge();
  }));
  const beam = new THREE.PointLight(0x9fe6ff, 0, 1.6, 2); root.add(beam);
  const thing = mesh(eye.geometry); thing.visible = false;
  let run = 0;
  function rowsOf(s) { return (s.done ? s.rows : s.card?.rows) ?? []; }
  const better = (r) => { const m = r.measured ?? r.value; if (r.best === 'less') return m < r.factory * 0.985 ? 1 : m > r.factory * 1.015 ? -1 : 0; return m > r.factory * 1.015 ? 1 : m < r.factory * 0.985 ? -1 : 0; };
  function drawBoard(s, t) {
    const left = s && !s.done ? Math.max(0, Math.ceil(s.t1 - t)) : 0, k = s ? clamp((t - s.t0) / Math.max(0.1, s.t1 - s.t0)) : 0;
    const rows = s ? rowsOf(s).slice(0, 7) : [], open = s ? (s.done ? rows.length : Math.floor(k * (rows.length + 0.4))) : 0;
    board.draw(`${s?.thing}|${s?.done}|${left}|${open}`, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h); c.fillStyle = '#10303c'; c.fillRect(0, 0, w, 112); c.fillStyle = '#e8752a'; c.fillRect(0, 112, w, 6);
      if (!s) {
        text(c, 'Стенд проверки', 44, 80, 66, '#eaf6ff');
        text(c, 'Поставьте оружие или модуль.', 44, 290, 88, '#eaf6ff'); text(c, 'Десять секунд — и здесь будут', 44, 410, 76, '#8fb3c2'); text(c, 'измеренные числа против заводских.', 44, 510, 76, '#8fb3c2');
        return;
      }
      text(c, s.name, 44, 80, 66, '#eaf6ff', {max: 1240}); text(c, s.done ? 'измерено' : `прогон · ${left} с`, w - 44, 80, 60, s.done ? '#5fe08a' : '#ffb53d', {align: 'right'});
      const H = Math.min(96, (h - 194) / Math.max(1, rows.length)), y0 = 172, A = 1230, B = 1610;
      text(c, 'завод', A, y0, 46, '#6f93a2', {align: 'right'}); text(c, 'замер', B, y0, 46, '#6f93a2', {align: 'right'});
      rows.forEach((r, i) => {
        const y = y0 + 16 + H * i, base = y + H * 0.68;
        if (i % 2 === 0) { c.fillStyle = '#0b1b23'; c.fillRect(24, y, w - 48, H); }
        text(c, r.name, 44, base, 54, '#cfe3ec', {w: 600, max: 900});
        text(c, num(r.factory, r.dec ?? 0), A, base, 58, '#8fb3c2', {align: 'right'});
        const seen = i < open, b = better(r);
        text(c, seen ? num(s.done ? r.measured ?? r.value : r.value, r.dec ?? 0) : '· · ·', B, base, 64, !seen ? '#3f6170' : b > 0 ? '#5fe08a' : b < 0 ? '#ffb53d' : '#eaf6ff', {align: 'right'});
        text(c, r.unit ?? '', B + 26, base, 46, '#6f93a2', {max: 220});
      });
    });
  }

  // ------------------------------------------------------------ the dot and the keys
  let look = null, wasDone = null;
  const carried = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.back?.items ?? []), ...(p.belt ?? [])].filter(Boolean); };
  /** What would go on the stand: as the core chooses it. */
  const candidate = () => {
    const p = R.st.person ?? {}, good = (t) => t && (data.weapons[t.kind] || t.module?.type === 'module');
    return [p.hand, p.hands].find(good) ?? carried().find((t) => data.weapons[t.kind]) ?? null;
  };
  const pick = () => { const c = candidate(); return c ?? null; };
  function step(dt) {
    const {eye: e} = R.eyeDir(), l = F.toLocal(e), dr = Math.hypot(l[0] - 52, l[2] + 57), near = dr < 45;
    root.visible = near || !g.t;
    look = null;
    boards.step(l);
    const f = st(), s = f.stand;
    if (!g.seated && !g.anim && !g.pose && !R.screens.focus) {
      const c = boards.looks(l);
      if (Math.hypot(l[0] - 56, l[2] + 53.4) < 3) c.push({p: toSys([CRADLE[0], CRADLE[1], CRADLE[2]]), r: 0.42, reach: 2.7, what: 'stand'}, {p: toSys(BOARD.p), r: 0.5, reach: 2.7, what: 'stand', bias: 0.3});
      if (c.length) look = R.gaze(c);
    }
    if (!near) return;
    // The stand.
    const t = now();
    run = s && !s.done ? 1 : 0;
    const geo = s?.card ? wholeOf(data, s.card.module) : null;
    thing.visible = !!geo;
    if (geo) {
      if (thing.geometry !== geo) thing.geometry = geo;
      const bb = geo.boundingBox, long = s.card.kind === 'weapon' || data.weapons[s.card.module?.weapon ?? ''];
      thing.material = look?.what === 'stand' && s.done ? lit() : solid();
      // A weapon lies along the rail; a module sits on the forks.
      thing.rotation.y = long ? -PI / 2 : 0;
      thing.position.set(CRADLE[0] + (long ? (bb.min.z + bb.max.z) / 2 : -(bb.min.x + bb.max.x) / 2), long ? TOP + 0.21 : TOP + 0.165 - bb.min.y, CRADLE[2] - (long ? 0 : (bb.min.z + bb.max.z) / 2));
    }
    const k = run ? clamp((t - s.t0) / (s.t1 - s.t0)) : 0, sweep = run ? 0.5 - 0.5 * Math.cos(k * PI * 6) : 0;
    const want = run ? lerp(55.45, 56.55, sweep) : 55.12;
    eye.position.set(eye.position.x ? lerp(eye.position.x, want, 1 - Math.exp(-dt * 9)) : want, TOP + 0.235, CRADLE[2]);
    beam.position.set(eye.position.x, TOP + 0.3, CRADLE[2] + 0.1); beam.intensity = run ? 0.8 : 0;
    drawBoard(s, t);
    if (s?.done && wasDone === false) R.sfx('forgeOut', {gain: 0.7, at: toSys(CRADLE)});
    wasDone = s ? !!s.done : null;
  }
  function press(code) {
    if (code !== 'KeyE' || !look) return false;
    if (look.what === 'clean') return boards.clean(look.p);
    const s = st().stand;
    if (s && !s.done) return true;
    if (s) { const r = R.act('forge_stand_take', {}, look.p, 2.7); if (r.ok) R.sfx('forgeTake', {gain: 0.7, at: look.p}); return true; }
    if (!pick()) { R.toast('Стенд пуст', 'возьмите оружие или модуль в руку', 3); return true; }
    const r = R.act('forge_stand', {}, look.p, 2.7);
    if (r.ok) { R.sfx('forgeSeat', {gain: 0.7, at: look.p}); R.hands?.play?.('put', {target: look.p, s: 0.4}); }
    return true;
  }
  function prompt() {
    if (!look) return null;
    if (look.what === 'clean') return boards.prompt();
    const s = st().stand;
    if (!s) { const c = pick(); return c ? [`E — поставить на стенд: ${low(c.name ?? 'Оружие')}`, 'прогон десять секунд'] : ['Стенд проверки', 'возьмите оружие или модуль в руку']; }
    return s.done ? [`E — снять: ${low(s.name)}`, ''] : ['Идёт прогон', `ещё ${Math.max(0, Math.ceil(s.t1 - now()))} с`];
  }
  return {
    root,
    step, press, prompt, boards,
    fact: (f) => boards.fact(f),
    voices(T, ear) {
      if (!root.visible || !run) return;
      const e = F.toLocal(R.eyeDir().eye), d = Math.hypot(e[0] - CRADLE[0], e[1] - CRADLE[1], e[2] - CRADLE[2]);
      if (d < 22) T.forgeStandHum = {gain: 0.35 * ear.fall(d, 1.5, 22), pos: ear.toEar(toSys(CRADLE))};
    },
    get look() { return look; },
    pointOf: (what) => (what === 'clean' ? boards.pointOf() : what === 'clean-lane' ? boards.pointOf('lane') : toSys(CRADLE)),
  };
}
