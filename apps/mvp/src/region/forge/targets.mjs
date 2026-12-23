// The targets of the works' two lanes: paper on a frame at 8, 16 and 28 m in
// the hall, on posts at 50, 100 and 150 m on the open ground behind it. The
// core keeps the series of each (`R.st.forge.range` the last one, `…faces` the
// others, region/forge/range.rs): here every hit leaves a hole that glows for
// a moment, the board rings, and the screen on the rest shows near the eyes
// the board one shoots at: hits, group, distance and the next move.
import * as THREE from 'three';
import {Kit, P, cyl, solid, plate, print, FONT} from './kit.mjs';

const PI = Math.PI, HOLES = 360, NONE = {shots: [], fired: 0, hits: 0, group_cm: 0};
/** Where one stands, the screen on the rest (beside every line of fire: its box stops a bolt), the soft strip for the elbows, the board that suits a weapon best. */
const LANES = [
  {id: 'hall', mine: (t) => t.id[0] === 'm', first: {shotgun: 'm8', smg: 'm16'}, other: 'm28', p: [40.3, 1.3, -59.4], eye: [39.35, 1.66, -58.3], strip: [[39.985, 1.0, -58.75], [40.3, 1.022, -57.65]]},
  {id: 'lane', mine: (t) => t.id[0] === 'l', first: {rifle: 'l150'}, other: 'l50', p: [-8.92, 1.3, -71.95], eye: [-9.9, 1.66, -71.05], strip: [[-9.36, 1.0, -71.45], [-9.06, 1.022, -70.3]]},
];
const W = 0.8, H = 0.5;

export const num = (v, dec = 0) => (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec).replace('.', ',').replace('-', '−');
export const text = (c, s, x, y, px, col, {w = 700, max = 1e9, align = 'left'} = {}) => {
  c.font = `${w} ${px}px ${FONT}`;
  while (c.measureText(s).width > max && px > 20) { px -= 2; c.font = `${w} ${px}px ${FONT}`; }
  c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
  return c.measureText(s).width;
};
const face = (c, x, y, R0) => {
  c.fillStyle = '#e9e6dc'; c.fillRect(x - R0 * 1.09, y - R0 * 1.09, R0 * 2.18, R0 * 2.18);
  [[0.92, '#20252a'], [0.72, '#e9e6dc'], [0.52, '#20252a'], [0.32, '#e9e6dc'], [0.14, '#d8341f']].forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, R0 * k, 0, 7); c.fill(); });
};

/** `root` hangs in the works' frame; `now()` is the core's time. */
export function createTargets(R, {root, toSys, now}) {
  const {g} = R, T = R.data.forge.targets, st = () => R.st.forge ?? {};
  const meters = (t) => Math.round(parseFloat(t.name));
  // ---- the boards: the farthest of the hall hangs on its wall (region/machines.mjs), the others are here
  const paper = plate(1, 1, 512, 512); paper.mesh.visible = false; root.add(paper.mesh);
  const far = new THREE.Group(); far.name = 'forge-targets'; root.parent.add(far); far.userData.noCast = true;
  const built = () => {
    const k = new Kit();
    for (const t of T) {
      if (t.id === 'm28') continue;
      const [x, y, z] = t.c, r = t.r * 1.09, out = t.id[0] === 'l', b = r + 0.045;
      const m = new THREE.Mesh(paper.mesh.geometry, paper.mesh.material);
      m.scale.set(r * 2, r * 2, 1); m.rotation.y = -PI / 2; m.position.set(x - 0.001, y, z); far.add(m);
      k.box([x + 0.002, y - b, z - b], [x + 0.05, y + b, z + b], P.graph, 0.008);
      for (const [a, c, d, e] of [[-b, -b, b, -r], [-b, r, b, b], [-b, -r, -r, r], [r, -r, b, r]]) k.box([x - 0.012, y + c, z + a], [x + 0.004, y + e, z + d], out ? P.orange : P.slate, 0.003);
      if (out) {
        // Two posts, a cross-bar, how far it is in figures that the scope reads, a lamp over the board.
        for (const s of [-1, 1]) k.box([x + 0.05, -0.15, z + s * (r - 0.12) - 0.05], [x + 0.15, y + b + 0.12, z + s * (r - 0.12) + 0.05], P.slate, 0.01);
        k.box([x + 0.03, 0.06, z - r - 0.1], [x + 0.17, 0.14, z + r + 0.1], P.slate, 0.01);
        k.mark(print(`${meters(t)}`, {w: 256, h: 128, bg: '#f2c230', fg: '#14171a', weight: 800, size: 118}), 1.2, 0.6, [x - 0.02, y - b - 0.36, z], '-x'); k.box([x - 0.018, y - b - 0.68, z - 0.63], [x + 0.05, y - b - 0.04, z + 0.63], P.graph, 0.008);
        k.box([x - 0.32, y + b + 0.16, z - r * 0.8], [x - 0.24, y + b + 0.2, z + r * 0.8], P.lamp, 0.004); k.box([x - 0.34, y + b + 0.2, z - r * 0.84], [x - 0.22, y + b + 0.24, z + r * 0.84], P.graph, 0.006);
        for (const s of [-1, 1]) { k.box([x - 0.24, y + b + 0.2, z + s * (r - 0.12) - 0.02], [x + 0.1, y + b + 0.235, z + s * (r - 0.12) + 0.02], P.slate, 0.004); k.add(cyl(0.05, 0.1, 0.01, 14), {c: 0xff3a22, r: 0.5, g: 3}, {p: [x + 0.1, y + b + 0.17, z + s * (r - 0.12)]}); }
      } else {
        // It hangs from a carriage under the ceiling.
        k.box([x - 0.02, 3.12, z - 0.2], [x + 0.08, 3.2, z + 0.2], P.graph, 0.008); for (const s of [-1, 1]) k.box([x + 0.018, y + b, z + s * 0.15 - 0.012], [x + 0.042, 3.13, z + s * 0.15 + 0.012], P.steel, 0.003);
        k.box([x - 0.07, y + b + 0.03, z - r * 0.8], [x - 0.01, y + b + 0.055, z + r * 0.8], P.lamp, 0.004);
      }
    }
    // Small lights lead the eye along the open lane.
    for (let x = 0; x <= 130; x += 10) for (const z of [-75.6, -66.4]) { k.add(cyl(0.035, 0.5, 0.004, 10), P.slate, {p: [x, -0.1, z]}); k.add(cyl(0.03, 0.05, 0.008, 10), P.amber, {p: [x, 0.4, z]}); }
    far.add(new THREE.Mesh(k.merge(), solid()));
  };
  built();
  // ---- holes: a dark middle in a bright rim, drawn larger the farther the board is
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0085, 18), new THREE.MeshBasicMaterial({color: 0x050505}), HOLES);
  const rims = new THREE.InstancedMesh(new THREE.RingGeometry(0.0085, 0.0165, 18), new THREE.MeshBasicMaterial({color: 0xbfc6cc}), HOLES);
  for (const m of [holes, rims]) { m.count = 0; m.frustumCulled = false; far.add(m); }
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.055, 28), new THREE.MeshBasicMaterial({color: 0x9ff4ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false}));
  spot.rotation.y = -PI / 2; spot.visible = false; far.add(spot);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -PI / 2), S3 = new THREE.Vector3(), AT = new THREE.Vector3();
  const seriesOf = (id) => { const f = st(); return f.range?.target === id ? f.range : f.faces?.[id] ?? NONE; };
  /** The front of a board: the painted one of the hall's end stands proud of its plane by its layers. */
  const front = (t) => t.c[0] - (t.id === 'm28' ? 0.0382 : 0.0024), big = (t) => Math.max(1, meters(t) / 40);
  let shown = '';
  function putHoles() {
    let key = ''; for (const t of T) { const s = seriesOf(t.id).shots; key += `${s.length}:${s.at(-1)?.t ?? ''}|`; }
    if (key === shown) return;
    shown = key;
    let n = 0;
    for (const t of T) for (const s of seriesOf(t.id).shots.slice(-120)) {
      if (n >= HOLES) break;
      S3.setScalar(big(t));
      holes.setMatrixAt(n, M4.compose(AT.set(front(t) - 0.0006, t.c[1] + s.y, t.c[2] + s.z), Q, S3)); rims.setMatrixAt(n++, M4.compose(AT.set(front(t), t.c[1] + s.y, t.c[2] + s.z), Q, S3));
    }
    holes.count = rims.count = n;
    holes.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
  }

  // ---- the screens on the rests
  for (const L of LANES) {
    const mon = new THREE.Group(), k = new Kit(), w = W / 2 + 0.025, h = H / 2 + 0.025, d = L.eye.map((v, i) => v - L.p[i]), f = new Kit();
    mon.position.set(...L.p); mon.rotation.set(-Math.atan2(d[1], Math.hypot(d[0], d[2])), Math.atan2(d[0], d[2]), 0, 'YXZ');
    k.box([-w, -h, -0.045], [w, h, -0.004], P.graph, 0.008); k.box([-w + 0.012, -h - 0.012, -0.04], [w - 0.012, -h, -0.01], P.orange, 0.003); k.box([-0.05, -h - 0.02, -0.07], [0.05, 0.02, -0.045], P.slate, 0.006);
    mon.add(k.mesh());
    f.box([L.p[0] - 0.02, 1.0, L.p[2] - 0.12], [L.p[0] + 0.12, 1.016, L.p[2] + 0.12], P.slate, 0.006); f.box([L.p[0] + 0.03, 1.01, L.p[2] - 0.03], [L.p[0] + 0.07, L.p[1] - 0.06, L.p[2] + 0.03], P.slate, 0.006); f.box(...L.strip, P.rubber, 0.008);
    L.glass = plate(W, H, 1280, 800); mon.add(L.glass.mesh);
    far.add(mon, f.mesh()); L.miss = null;
  }

  const carried = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.back?.items ?? []), ...(p.belt ?? [])].filter(Boolean); };
  /** What is ready to fire: [kind, its numbers, what is left in its cell, how far the aim is]. */
  function armed() {
    const F = R.W?.fight, h = R.st.person?.hand?.kind, a = R.st.arms;
    if (h === 'pistol') return [h, st().pistol ?? {}, st().pistol_battery, R.forge?.sidearm?.S?.aim ?? 0];
    if (a?.guns?.[h] && !R.W?.tool) return [h, a.guns[h].gun, R.arms?.held?.S.left ?? a.guns[h].left, R.arms?.held?.S.aim ?? 0];
    if (F?.carbine) return ['carbine', st().gun ?? {}, F.data?.fighter?.battery, F.aim ?? 0];
    return null;
  }
  /** The board that the screen of a lane shows: the last one shot at, else the one that suits the weapon. */
  function board(L) {
    const id = st().range?.target, on = T.find((t) => t.id === id && L.mine(t));
    return on ?? T.find((t) => t.id === (L.first[armed()?.[0]] ?? L.other));
  }
  /** The next move at the lane, in at most eight words. */
  function next(t, r) {
    if (r.hits >= t.need) return 'Оружие проверено';
    const a = armed(), has = (k) => carried().some((x) => x.kind === k), sling = R.st.person?.sling ?? R.st.person?.sling2;
    if (!a) return sling && R.data.forge.weapons[sling.kind] ? `Клавиша 2: ${{carbine: 'карабин', shotgun: 'дробовик', smg: 'пистолет-пулемёт', rifle: 'винтовка'}[sling.kind]} в руки` : has('pistol') ? 'Клавиша Q: пистолет в руку' : 'Возьмите оружие с верстака';
    const [kind, gun, left, aim] = a;
    if (left != null && left < (gun.cost ?? 1)) return 'Клавиша R: новая ячейка';
    if (gun.range < meters(t) - 1) return `Щит дальше, чем бьёт: ${num(gun.range)} м`;
    if (aim < 0.5) return 'Держите правую кнопку: прицел';
    if (kind === 'smg') return 'Держите левую кнопку: короткие очереди';
    return gun.charge_dmg > 0 ? 'Держите левую кнопку: заряд, потом отпустите' : 'Левая кнопка: выстрел';
  }
  const SIDE = {m8: 'слева', m16: 'справа', l50: 'слева', l100: 'справа'};
  function drawScreen(L) {
    const t = board(L), r = seriesOf(t.id), last = r.shots.at(-1), say = next(t, r), short = L.miss && g.t - L.miss.t < 4 ? L.miss : null;
    const key = `${t.id}|${r.shots.length}|${last?.t ?? ''}|${r.fired}|${short?.t ?? ''}|${say}`;
    L.glass.draw(key, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      face(c, 350, 350, 298);
      // The series, the last shot bright.
      const lt = last?.t, small = r.shots.length > 24;
      r.shots.forEach((s) => {
        const x = 350 + s.z / t.r * 298, y = 350 - s.y / t.r * 298, on = s.t === lt;
        c.beginPath(); c.arc(x, y, (on ? 17 : 13) * (small ? 0.62 : 1), 0, 7); c.fillStyle = on ? '#ffe27a' : '#4fd6ff'; c.fill(); c.lineWidth = small ? 3 : 5; c.strokeStyle = '#071218'; c.stroke();
      });
      const X = 716, B = w - X - 30, ok = r.hits >= t.need, two = r.hits > 1, m = `${meters(t)} м`;
      text(c, 'Попадания', X, 82, 56, '#8fb3c2', {max: B}); text(c, m, w - 30, 82, 56, '#ffb53d', {align: 'right'});
      const n = text(c, `${Math.min(r.hits, 999)}`, X, 232, 160, ok ? '#5fe08a' : '#eaf6ff', {max: 290});
      text(c, ok ? `из ${r.fired}` : `из ${t.need}`, X + n + 22, 232, 74, '#8fb3c2', {max: B - n - 30});
      text(c, two ? 'Кучность' : 'До мишени', X, 334, 54, '#8fb3c2', {max: B}); text(c, two ? `${num(r.group_cm, 1)} см` : `${m}${SIDE[t.id] ? `, ${SIDE[t.id]}` : ''}`, X, 424, 88, '#eaf6ff', {max: B});
      const line = short ? (short.short ? ['Не долетает:', `бьёт на ${num(short.range)} м`, '#ffb53d'] : ['Последний:', 'мимо щита', '#ffb53d']) : last ? ['Последний:', `${last.ring} из 10`, '#ffe27a'] : null;
      if (line) { text(c, line[0], X, 540, 54, '#8fb3c2', {max: B}); text(c, line[1], X, 624, 72, line[2], {max: B}); }
      // The next move across the whole foot of the screen.
      c.fillStyle = ok ? '#0f3a26' : '#10303c'; c.fillRect(0, 696, w, 104);
      text(c, say, w / 2, 770, 64, ok ? '#5fe08a' : '#7fe0ff', {max: w - 60, align: 'center'});
    });
  }

  const later = []; let drawn = false;
  return {
    /** What the dot may be on near `l` (the works' frame): the screens clean the boards. */
    looks(l) { return LANES.filter((L) => Math.hypot(l[0] - L.p[0], l[2] - L.p[2]) < 3.4).map((L) => ({p: toSys(L.p), r: 0.3, reach: 3.2, what: 'clean'})); },
    step(l) {
      for (let i = later.length - 1; i >= 0; i--) if (g.t >= later[i].t) later.splice(i, 1)[0].run();
      const hall = Math.hypot(l[0] - 52, l[2] + 57) < 45, lane = l[2] < -58 && l[2] > -90 && l[0] > -40 && l[0] < 190;
      far.visible = hall || lane || !g.t;
      if (!hall && !lane) return;
      if (!drawn) { drawn = true; paper.draw('face', (c, w) => face(c, w / 2, w / 2, w / 2.18)); }
      putHoles();
      for (const L of LANES) if (Math.hypot(l[0] - L.p[0], l[2] - L.p[2]) < 24) drawScreen(L);
      const r = st().range, t = T.find((x) => x.id === r?.target), last = r?.shots?.at(-1), a = last && t ? 1 - (now() - last.t) / 2.4 : 0;
      spot.visible = a > 0;
      if (a > 0) { spot.position.set(front(t) - 0.0028, t.c[1] + last.y, t.c[2] + last.z); spot.material.opacity = 0.85 * a * a; spot.scale.setScalar((0.7 + (1 - a) * 1.1) * Math.max(1, meters(t) / 45)); }
    },
    clean(p) { const r = R.act('forge_target', {}, p, 3.3); if (r.ok) R.sfx('forgeServo', {gain: 0.4, at: p}); return true; },
    prompt() { return st().range?.shots?.length || Object.keys(st().faces ?? {}).length ? ['E — чистые мишени', ''] : null; },
    fact(f) {
      if (f.kind !== 'range_hit' && f.kind !== 'range_miss') return;
      const t = T.find((x) => x.id === f.data?.target) ?? T[2], L = LANES.find((x) => x.mine(t));
      if (f.kind === 'range_miss') { if (!L.miss || g.t - L.miss.t > 0.03) L.miss = {t: g.t, short: !!f.data?.short, range: f.data?.range}; return; }
      L.miss = null;
      // The ring of the board; a far one is heard from the screen, a fan of needles rings once.
      const due = g.t + meters(t) / 330, at = toSys(meters(t) > 40 ? L.p : t.c), ring = f.data?.ring ?? 5, old = later.find((x) => x.id === t.id && Math.abs(x.t - due) < 0.03);
      if (old) old.ring = Math.max(old.ring, ring); else { const x = {id: t.id, t: due, ring, run: () => R.sfx('forgeDing', {gain: 0.55, at, k: x.ring})}; later.push(x); }
    },
    pointOf: (id = 'hall') => toSys(LANES.find((L) => L.id === id).p),
    boards: T, board: (id) => board(LANES.find((L) => L.id === id)), far, screens: LANES,
  };
}
