// The firing lane and the test stand of the works. The core counts the hits
// (`R.st.forge.range`) and measures the thing on the stand (`…stand`); here a
// hit leaves a hole that glows for a moment, the target rings, the monitor on
// the rest shows the target close with the numbers of the series, the stand's
// ring runs along the thing for ten seconds and the wall shows what was
// measured against the factory's numbers.
import * as THREE from 'three';
import {Kit, P, ring, pull, circle, cyl, solid, lit, plate, once, low, FONT} from './kit.mjs';
import {wholeOf} from './parts.mjs';

const PI = Math.PI;
/** The middle of the target's face in front of its paint. */
const FACE = [68.343, 1.4, -58.2];
const MON = {p: [40.52, 1.3, -58.98], eye: [39.35, 1.66, -58.3], w: 0.8, h: 0.5};
const TOP = 0.95, CRADLE = [56, TOP + 0.2, -53.42], BOARD = {p: [56, 1.745, -53.82], w: 2.36, h: 0.9};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
export const num = (v, dec = 0) => (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec).replace('.', ',').replace('-', '−');

const text = (c, s, x, y, px, col, {w = 700, max = 1e9, align = 'left'} = {}) => {
  c.font = `${w} ${px}px ${FONT}`;
  while (c.measureText(s).width > max && px > 20) { px -= 2; c.font = `${w} ${px}px ${FONT}`; }
  c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
  return c.measureText(s).width;
};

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

  // ------------------------------------------------------------ the lane
  // Holes: a dark middle in a bright rim; the fresh one glows.
  const holeGeo = new THREE.CircleGeometry(0.0085, 18), rimGeo = new THREE.RingGeometry(0.0085, 0.0165, 18);
  const holes = new THREE.InstancedMesh(holeGeo, new THREE.MeshBasicMaterial({color: 0x050505}), 24);
  const rims = new THREE.InstancedMesh(rimGeo, new THREE.MeshBasicMaterial({color: 0xbfc6cc}), 24);
  for (const m of [holes, rims]) { m.count = 0; m.frustumCulled = false; root.add(m); }
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.055, 28), new THREE.MeshBasicMaterial({color: 0x9ff4ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
  spot.rotation.y = -PI / 2; spot.visible = false; root.add(spot);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -PI / 2), ONE = new THREE.Vector3(1, 1, 1), AT = new THREE.Vector3();
  let shown = '';
  function putHoles(r) {
    const key = r.shots.map((s) => s.t).join('|');
    if (key === shown) return;
    shown = key;
    const n = Math.min(24, r.shots.length);
    for (let i = 0; i < n; i++) {
      const s = r.shots[r.shots.length - n + i];
      holes.setMatrixAt(i, M4.compose(AT.set(FACE[0] - 0.0012, FACE[1] + s.y, FACE[2] + s.z), Q, ONE));
      rims.setMatrixAt(i, M4.compose(AT.set(FACE[0] - 0.0006, FACE[1] + s.y, FACE[2] + s.z), Q, ONE));
    }
    holes.count = rims.count = n;
    holes.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
  }

  // The monitor on the rest, turned to who stands there.
  const mon = new THREE.Group();
  mon.position.set(...MON.p);
  { const d = MON.eye.map((v, i) => v - MON.p[i]); mon.rotation.set(-Math.atan2(d[1], Math.hypot(d[0], d[2])), Math.atan2(d[0], d[2]), 0, 'YXZ'); }
  root.add(mon);
  {
    const k = new Kit(), w = MON.w / 2 + 0.025, h = MON.h / 2 + 0.025;
    k.box([-w, -h, -0.045], [w, h, -0.004], P.graph, 0.008);
    k.box([-w + 0.012, -h - 0.012, -0.04], [w - 0.012, -h, -0.01], P.orange, 0.003);
    k.box([-0.05, -h - 0.02, -0.07], [0.05, 0.02, -0.045], P.slate, 0.006);
    mon.add(k.mesh());
    const f = new Kit();
    f.box([MON.p[0] - 0.02, 1.0, MON.p[2] - 0.12], [MON.p[0] + 0.12, 1.016, MON.p[2] + 0.12], P.slate, 0.006);
    f.box([MON.p[0] + 0.03, 1.01, MON.p[2] - 0.03], [MON.p[0] + 0.07, MON.p[1] - 0.06, MON.p[2] + 0.03], P.slate, 0.006);
    // A strip where the elbows lie, the only soft thing here.
    f.box([39.985, 1.0, -58.75], [40.3, 1.022, -57.65], P.rubber, 0.008);
    root.add(f.mesh());
  }
  const glassy = plate(MON.w, MON.h, 1280, 800);
  mon.add(glassy.mesh);
  const target = (c, x, y, R0) => {
    c.fillStyle = '#e9e6dc'; c.fillRect(x - R0 * 1.09, y - R0 * 1.09, R0 * 2.18, R0 * 2.18);
    [[0.92, '#20252a'], [0.72, '#e9e6dc'], [0.52, '#20252a'], [0.32, '#e9e6dc'], [0.14, '#d8341f']].forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, R0 * k, 0, 7); c.fill(); });
  };
  /** The next move at the lane, in at most eight words. */
  function next(r) {
    if (r.hits >= 3) return 'Оружие проверено';
    const W = R.W?.fight, p = R.st.person ?? {}, pistol = p.hand?.kind === 'pistol', has = (k) => carried().some((t) => t.kind === k);
    if (!pistol && !W?.carbine) return has('carbine') ? 'Клавиша 2: карабин в руки' : has('pistol') ? 'Клавиша Q: пистолет в руку' : 'Возьмите оружие с верстака';
    const gun = (pistol ? st().pistol : st().gun) ?? {}, left = pistol ? st().pistol_battery : W?.data?.fighter?.battery;
    if (left != null && left < (gun.cost ?? 1)) return 'Клавиша R: новая ячейка';
    if ((pistol ? R.forge?.sidearm?.S?.aim : W?.aim) < 0.5) return 'Держите правую кнопку: прицел';
    return gun.charge_dmg > 0 ? 'Держите левую кнопку: заряд, потом отпустите' : 'Левая кнопка: выстрел';
  }
  function drawMonitor(r) {
    const gun = st().gun ?? {}, last = r.shots.at(-1), say = next(r);
    const short = miss && g.t - miss.t < 4 ? miss : null;
    const key = `${shown}|${r.fired}|${gun.thing}|${gun.range}|${short?.short ?? ''}|${say}`;
    glassy.draw(key, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      target(c, 350, 350, 298);
      // The series: numbered, the last one bright.
      r.shots.forEach((s, i) => {
        const x = 350 + s.z / 0.8 * 298, y = 350 - s.y / 0.8 * 298, on = i === r.shots.length - 1;
        c.beginPath(); c.arc(x, y, on ? 17 : 13, 0, 7); c.fillStyle = on ? '#ffe27a' : '#4fd6ff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#071218'; c.stroke();
      });
      const X = 716, W = w - X - 30, ok = r.hits >= 3;
      text(c, 'Попадания', X, 82, 56, '#8fb3c2', {max: W});
      const n = text(c, `${Math.min(r.hits, 99)}`, X, 232, 160, ok ? '#5fe08a' : '#eaf6ff', {max: 220});
      if (!ok) text(c, 'из 3', X + n + 22, 232, 74, '#8fb3c2', {max: W - 150});
      const two = r.hits > 1;
      text(c, two ? 'Кучность' : 'До мишени', X, 334, 54, '#8fb3c2', {max: W}); text(c, two ? `${num(r.group_cm, 1)} см` : '28 м', X, 424, 88, '#eaf6ff', {max: W});
      const line = short ? (short.short ? ['Не долетает:', `бьёт на ${num(short.range)} м`, '#ffb53d'] : ['Последний:', 'мимо щита', '#ffb53d']) : last ? ['Последний:', `${last.ring} из 10`, '#ffe27a'] : null;
      if (line) { text(c, line[0], X, 540, 54, '#8fb3c2', {max: W}); text(c, line[1], X, 624, 72, line[2], {max: W}); }
      // The next move across the whole foot of the screen.
      c.fillStyle = ok ? '#0f3a26' : '#10303c'; c.fillRect(0, 696, w, 104);
      text(c, say, w / 2, 770, 64, ok ? '#5fe08a' : '#7fe0ff', {max: w - 60, align: 'center'});
    });
  }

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
  let look = null, miss = null, wasDone = null;
  const carried = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, p.sling, p.hip, ...(p.back?.items ?? []), ...(p.belt ?? [])].filter(Boolean); };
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
    if (!near) return;
    const f = st(), r = f.range ?? {shots: [], fired: 0, hits: 0, group_cm: 0}, s = f.stand;
    if (!g.seated && !g.anim && !g.pose && !R.screens.focus) {
      const c = [];
      if (Math.hypot(l[0] - MON.p[0], l[2] - MON.p[2]) < 3.4) c.push({p: toSys(MON.p), r: 0.3, reach: 3.2, what: 'clean'});
      if (Math.hypot(l[0] - 56, l[2] + 53.4) < 3) c.push({p: toSys([CRADLE[0], CRADLE[1], CRADLE[2]]), r: 0.42, reach: 2.7, what: 'stand'}, {p: toSys(BOARD.p), r: 0.5, reach: 2.7, what: 'stand', bias: 0.3});
      if (c.length) look = R.gaze(c);
    }
    putHoles(r); drawMonitor(r);
    // The fresh hole glows for a moment.
    const last = r.shots.at(-1), a = last ? 1 - (now() - last.t) / 2.4 : 0;
    spot.visible = a > 0;
    if (a > 0) { spot.position.set(FACE[0] - 0.004, FACE[1] + last.y, FACE[2] + last.z); spot.material.opacity = 0.85 * a * a; spot.scale.setScalar(0.7 + (1 - a) * 1.1); }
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
    if (look.what === 'clean') { const r = R.act('forge_target', {}, look.p, 3.3); if (r.ok) { R.sfx('forgeServo', {gain: 0.4, at: look.p}); } return true; }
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
    if (look.what === 'clean') { const r = st().range; return r?.shots?.length ? ['E — чистая мишень', ''] : null; }
    const s = st().stand;
    if (!s) { const c = pick(); return c ? [`E — поставить на стенд: ${low(c.name ?? 'Оружие')}`, 'прогон десять секунд'] : ['Стенд проверки', 'возьмите оружие или модуль в руку']; }
    return s.done ? [`E — снять: ${low(s.name)}`, ''] : ['Идёт прогон', `ещё ${Math.max(0, Math.ceil(s.t1 - now()))} с`];
  }
  function fact(f) {
    if (f.kind === 'range_hit') {
      const at = toSys(FACE);
      later.push({t: g.t + 0.085, run: () => R.sfx('forgeDing', {gain: 0.55, at, k: f.data?.ring ?? f.ring ?? 5})});
      miss = null;
    } else if (f.kind === 'range_miss') miss = {t: g.t, short: !!(f.data?.short ?? f.short), range: f.data?.range ?? f.range};
  }
  const later = [];
  return {
    root,
    step(dt) { for (let i = later.length - 1; i >= 0; i--) if (g.t >= later[i].t) later.splice(i, 1)[0].run(); step(dt); },
    press, prompt, fact,
    voices(T, ear) {
      if (!root.visible || !run) return;
      const e = F.toLocal(R.eyeDir().eye), d = Math.hypot(e[0] - CRADLE[0], e[1] - CRADLE[1], e[2] - CRADLE[2]);
      if (d < 22) T.forgeStandHum = {gain: 0.35 * ear.fall(d, 1.5, 22), pos: ear.toEar(toSys(CRADLE))};
    },
    get look() { return look; },
    pointOf: (what) => toSys(what === 'clean' ? MON.p : CRADLE),
  };
}
