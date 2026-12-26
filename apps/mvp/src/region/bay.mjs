// The box of spares in the bed of the rover: a drawer that goes out over the lid
// of the motor, eighteen nests, each in the shape of its own part. What is in it
// is the core's (region/bay.rs); the look is diag-look/bay.mjs; the parts are the
// same bodies that sit in the machines. A look at the bar opens and shuts it, a
// look at a part sends it into the diagnostic case, in the hand or beside; an
// empty nest takes the spare of the case back, and at a workshop it is bought.
import {THREE, Kit, once, solid, ease} from './nodes/common.mjs';
import {bay_shell, bay_foot, bay_rail, bay_drawer, bay_latch, bay_names, NESTS, TRAY_Z, FLOOR} from './diag-look/bay.mjs';
import {add, sub, dist, qrot, qunrot} from '../game/math.mjs';

const OUT = 0.40, OPEN_S = 0.55, BAR = [0, 0.127, 0.25], SMALL = {battery: 0.78, cooler: 0.78}, SIZE = 0.95, TOP = 0.135;
const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');

export function createBay(R) {
  const {g} = R, D = R.data.diag?.bay, machines = R.data.forge?.machines ?? {}, S = () => R.st.bay;
  if (!D || !R.diag?.engine) return {};
  const keyOf = (n) => `${n[0]}/${n[1]}`, def = (key) => { const [m, u] = key.split('/'), M = machines[m]; return {m: M, u: M?.units.find((x) => x.id === u), i: M?.units.findIndex((x) => x.id === u) ?? -1}; };
  const geo = (id, ...draw) => once(`bay:${id}`, () => { const k = new Kit(); for (const d of draw) d(k); return k.merge(); });

  /** A part as it stands in its nest: turned, on the floor of the drawer, in its own size on the machine. */
  const parts = new Map();
  function part(n) {
    const key = keyOf(n);
    if (!parts.has(key)) {
      const q = R.diag.engine.shape(n[0], n[1], false).clone(), s = SMALL[n[0]] ?? SIZE;
      q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(...n[4])), new THREE.Vector3(s, s, s))); q.computeBoundingBox();
      const b = q.boundingBox; q.translate(n[2] - (b.min.x + b.max.x) / 2, FLOOR - b.min.y, TRAY_Z + n[3] - (b.min.z + b.max.z) / 2); q.computeBoundingBox(); q.computeBoundingSphere();
      parts.set(key, q);
    }
    return parts.get(key);
  }

  // ------------------------------------------------------------ one box for every vehicle that has it
  const boxes = new Map();
  function make(id) {
    const root = new THREE.Group(), tray = new THREE.Group(), rail = new THREE.Mesh(geo('rail', bay_rail), solid()), latch = new THREE.Mesh(geo('latch', bay_latch), solid());
    root.name = `bay:${id}`; root.add(new THREE.Mesh(geo('shell', bay_shell, bay_foot), solid()), rail, tray);
    tray.add(new THREE.Mesh(geo('drawer', bay_drawer, bay_names), solid()), latch); latch.position.set(0, 0.104, 0.219);
    // Spares whose nest is full already lie on the lid.
    const lid = [-0.2, 0, 0.2].map(() => { const m = new THREE.Mesh(part(NESTS[0]), solid()); m.visible = false; root.add(m); return m; });
    const cells = NESTS.map((n) => { const m = new THREE.Mesh(part(n), solid()); m.name = keyOf(n); tray.add(m); return m; });
    root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    R.view.scene.add(root);
    return {id, root, tray, rail, latch, cells, lid, k: 0, want: 0, lift: 0};
  }
  const carOf = (id) => R.vehicles.byId(id), seatOf = (c) => D.cars[c?.kind];
  const mine = (c) => c && (c.owner === 'player' || R.st.vehicles?.find?.((v) => v.id === c.id)?.rented || S()?.on?.[c.id]);
  const things = (id) => R.st.person?.cars?.[id] ?? [];

  /** The case that a spare goes into: the one in the hand, else one that stands within reach. */
  function kit() {
    const held = R.hands?.held?.(); if (held?.kind === 'diagkit') return held.data;
    const eye = R.eyeDir().eye;
    for (const k of R.diag.engine.kits.all.values()) if (k.e?.sys && k.e.where !== 'hand' && dist(k.e.sys, eye) < D.reach + 0.8) return k.e.data;
    return null;
  }

  let aim = null;
  function look() {
    aim = null;
    if (g.seated || g.pose || g.anim || !S()) return;
    const {eye, dir} = R.eyeDir();
    for (const c of R.vehicles.cars) {
      const at = seatOf(c); if (!at || !c.pos || Math.abs(c.v) > 0.3 || dist(c.pos, eye) > 5) continue;
      const o = sub(qunrot(c.q, sub(eye, c.pos)), at), d = qunrot(c.q, dir), b = boxes.get(c.id), have = S().on[c.id];
      if (Math.hypot(o[0], o[2]) > D.reach || o[2] < 0) continue;
      /** How far the look goes by a point of the box, metres; behind the eyes: far. */
      const by = (p) => { const v = sub(p, o), t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return t > 0 ? Math.hypot(...v.map((x, i) => x - d[i] * t)) : 9; };
      if (!have) { if (S().shop && mine(c) && !things(c.id).length && !R.hands.held?.() && by([0, 0.05, 0.05]) < 0.30) aim = {what: 'fit', c}; continue; }
      if (!b) continue;
      const out = b.k * OUT;
      if (b.k > 0.85) {
        // Where the look meets the tops of the parts.
        const t = (TOP - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t - out - TRAY_Z;
        let best = 0.055; if (t > 0 && z < 0.20) NESTS.forEach((n, i) => { const l = Math.hypot(x - n[2], z - n[3]); if (l < best) { best = l; aim = {what: 'nest', c, i, key: keyOf(n), full: have.includes(keyOf(n))}; } });
        if (aim) return;
      }
      if (by(add(BAR, [0, 0, out])) < (b.k > 0.85 ? 0.10 : 0.22)) aim = {what: 'bar', c, b};
    }
  }
  const act = (kind, a, sound) => { const r = R.act(kind, a, R.eyeDir().eye, D.reach + 1); if (r.ok) { R.sfx(sound, {gain: 0.5}); R.refresh(); } return r; };

  function prompt() {
    if (!aim) return null;
    const {c, key} = aim, s = S(), f = s.fill?.[c.id], n = new Set(s.on[c.id] ?? []).size;
    if (aim.what === 'fit') return [`Отсек запасных · ${NESTS.length} гнёзд`, `E — поставить в кузов: ${s.kept ? 'ваш, стоит здесь' : `${s.price} кр`} · ящик груза с ним не встанет`];
    if (aim.what === 'bar') {
      if (aim.b.want) return ['Запасные', `E — задвинуть${s.shop ? ' · держать E — снять отсек, он подождёт в мастерской' : ''}`];
      return [`Запасные · ${n} из ${NESTS.length}`, `E — выдвинуть${f?.n ? ` · держать E — докупить ${f.n}: ${f.paid} кр` : f?.dear ? ' · на остальные не хватает денег' : ''}`];
    }
    const {m, u, i} = def(key), name = `${u.name} · ${low(m.name)}`, k = kit(), nests = k?.module?.nests ?? [];
    if (aim.full) {
      if (!k) return [name, 'кладут в диагностический кейс: возьмите его или поставьте рядом'];
      if (nests[i] === key) return [name, 'такой запасной уже в кейсе'];
      const old = nests[i] ? def(nests[i]) : null, on = old && s.on[c.id].includes(nests[i]);
      return [name, `E — в кейс${old ? `, оттуда ${on ? 'на крышку' : 'сюда'}: ${low(old.u?.name)} · ${low(old.m?.name)}` : ''}`];
    }
    if (nests.includes(key)) return [name, 'E — вернуть из кейса'];
    return [name, s.shop ? `пусто · E — купить: ${u.price} кр` : 'пусто: докупают в мастерской'];
  }
  function press(code) {
    if (code !== 'KeyE' || !aim) return false;
    const {what, c, b, key, full} = aim, car = c.id;
    if (what === 'fit') { act('bay_fit', {car, on: true}, 'forgeSeat'); return true; }
    if (what === 'nest') { const k = kit(), back = k?.module?.nests?.includes(key); act(full || back || !S().shop ? 'bay_take' : 'bay_fill', {car, unit: key}, full ? 'forgeTake' : 'forgeSeat'); return true; }
    const slide = () => { b.want = b.want ? 0 : 1; R.sfx('daily_drawer', {gain: 0.6, on: !!b.want}); return {ok: true}; }, f = S().fill?.[car];
    if (!S().shop || (!b.want && !f?.n)) { slide(); return true; }
    return R.hold(`bay:${car}`, 0.6, () => (b.want ? act('bay_fit', {car, on: false}, 'forgeTake') : act('bay_fill', {car}, 'forgeSeat')), {tap: slide, keep: () => aim?.what === 'bar' && aim.c.id === car});
  }

  const cq = new THREE.Quaternion();
  return {
    ahead: 1, boxes, prompt, press,
    /** Litres that it takes of the bed of a vehicle, and is it there. */
    has: (id) => !!S()?.on?.[id], litres: D.litres,
    /** For the bots: a point of the box in the system's frame: the bar, or a nest by its key. */
    point(id, key) {
      const c = carOf(id), b = boxes.get(id), n = key && NESTS.find((x) => keyOf(x) === key), out = (b?.k ?? 0) * OUT, l = n ? [n[2], TOP, n[3] + TRAY_Z + out] : [BAR[0], BAR[1], BAR[2] + out];
      return add(c.pos, qrot(c.q, add(seatOf(c), l)));
    },
    get aim() { return aim; },
    step(dt) {
      const on = S()?.on ?? {};
      for (const [id, b] of boxes) if (!on[id]) { b.root.removeFromParent(); boxes.delete(id); }
      for (const id of Object.keys(on)) {
        const c = carOf(id); if (!c || !seatOf(c)) continue;
        if (!boxes.has(id)) boxes.set(id, make(id));
        const b = boxes.get(id);
        if (Math.abs(c.v) > 0.5 && b.want) b.want = 0; // on the road it is shut
        b.k += Math.max(-dt / OPEN_S, Math.min(dt / OPEN_S, b.want - b.k));
        const k = ease(b.k); b.tray.position.z = k * OUT; b.rail.position.z = k * OUT / 2;
        b.lift += ((b.k > 0.02 && b.k < 0.98 ? 1 : 0) - b.lift) * Math.min(1, dt * 14); b.latch.rotation.x = -0.245 * b.lift;
        const count = (n) => on[id].filter((k) => k === keyOf(n)).length, twice = NESTS.filter((n) => count(n) > 1);
        b.cells.forEach((m, i) => { m.visible = count(NESTS[i]) > 0; });
        b.lid.forEach((m, i) => { const n = twice[i]; m.visible = !!n; if (n) { m.geometry = part(n); m.position.set([-0.2, 0, 0.2][i] - n[2], 0.2 - FLOOR, 0.02 - TRAY_Z - n[3]); } });
      }
      look();
    },
    draw(eye) {
      for (const [id, b] of boxes) {
        const c = carOf(id); if (!c?.pos) continue;
        b.root.visible = dist(c.pos, eye) < 60 && !(c.flags & R.vehicles.FLAG.hidden); if (!b.root.visible) continue;
        b.root.position.set(...sub(add(c.pos, qrot(c.q, seatOf(c))), eye)); b.root.quaternion.copy(cq.set(c.q[1], c.q[2], c.q[3], c.q[0]));
        b.tray.visible = b.root.position.length() < 25;
      }
    },
    jumps: [['shop', 'Запасные: пустой кузов у мастерской, поставить отсек'], ['full', 'Запасные: полный отсек, батарея сломана, кейс рядом']].map(([stage, label]) => ({
      id: `bay_${stage}`, label, group: 'roads', scenario: 'bay', stage, after: () => R.refresh(),
      at: (r) => { R.vehicles.fresh(); const c = R.vehicles.byId(r.car), F = g.frames.works; if (!c?.pos || !F) return null; const l = F.toLocal(R.vehicles.toSys(c, [0, 0.9, 1.7])), e = F.toLocal(R.vehicles.toSys(c, [0, 0, 3.05])); return {place: 'works', x: e[0], z: e[2], look: l}; },
    })),
  };
}
