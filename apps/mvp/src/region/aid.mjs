// The repairman on call and the shelf of spares in the garage «Колесо» (ADR
// 0106). Where he is, what he does and what lies on the shelf is the core's
// (region/aid.rs, aid/shelf.rs); here he is drawn (walker.mjs), and the shelf cell
// by cell: a sold spare is an empty place. With a diagnostic case in the hand, or
// folded beside, E lays a spare into it, E held all three of the machine. The
// price and the call are on the wristband (wrist/apps/ships.mjs).
import {dist} from '../game/math.mjs';
import {THREE, Kit, C, once, solid} from './nodes/common.mjs';
import {plate, FONT} from './forge/kit.mjs';
import {makeWalker} from './walker.mjs';

/** The shelf, metres: seven machines in a row, three units of each one over another. */
const SHELF = {w: 3.36, h: 1.98, d: 0.40, foot: 0.34, cell: 0.48, row: 0.52, box: [0.128, 0.13, 0.24]};
const ORDER = ['cooler', 'battery', 'motor', 'wheel', 'computer', 'steer', 'gun'];

export function createAid(R) {
  const {g, view} = R, S = () => R.st.aid, codes = R.data.diag?.codes ?? {}, machines = R.data.forge?.machines ?? {};

  const man = makeWalker(R, 'aid:man');

  // ------------------------------------------------------------ the shelf
  let shelf = null;
  function buildShelf() {
    const b = view.built.garage, at = [-7.1, 0, -8.98];
    if (!b?.group) return null;
    const group = new THREE.Group(); group.position.set(...at); b.group.add(group);
    const {w, h, d, foot, cell, row} = SHELF, K = new Kit();
    for (const x of [-w / 2, w / 2]) K.box([x - 0.03, 0, 0], [x + 0.03, h, d], C.graph, 0.004);
    for (let r = 0; r <= 3; r++) K.box([-w / 2, foot + r * row - 0.02, 0.01], [w / 2, foot + r * row, d], C.steel, 0.003);
    K.box([-w / 2, foot, 0.004], [w / 2, h, 0.02], C.slate, 0.001);
    for (let c = 1; c < 7; c++) K.box([-w / 2 + c * cell - 0.008, foot, 0.02], [-w / 2 + c * cell + 0.008, foot + 3 * row, d - 0.02], C.graph, 0.001);
    const frame = new THREE.Mesh(K.merge(), solid()); group.add(frame);
    // The names: the machine over its column, the unit on the edge under its cell.
    const head = plate(w, 0.17, 1680, 85), tags = plate(w, 3 * row, 1680, 780);
    head.draw('head', (c, W, H) => {
      c.fillStyle = '#e39a1f'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
      ORDER.forEach((id, i) => { c.fillStyle = '#1c2226'; c.font = `800 30px ${FONT}`; c.fillText(codes[id]?.code ?? '', (i + 0.5) * W / 7, 25); let px = 25; do c.font = `700 ${px}px ${FONT}`; while (c.measureText(machines[id]?.name ?? '').width > W / 7 - 14 && --px > 12); c.fillText(machines[id]?.name ?? '', (i + 0.5) * W / 7, 61); });
    });
    head.mesh.position.set(0, foot + 3 * row + 0.085, d + 0.002); tags.mesh.position.set(0, foot + 1.5 * row, d + 0.003); tags.mesh.material.transparent = true;
    group.add(head.mesh, tags.mesh);
    // A spare is a box of card with an orange band; the band looks out.
    const box = once('aid:box', () => { const q = new Kit(), [x, y, z] = SHELF.box; q.box([-x / 2, 0, -z / 2], [x / 2, y, z / 2], {c: 0xb9a27c, r: 0.85}, 0.004); q.box([-x / 2 - 0.0005, y * 0.3, -z / 2 - 0.0005], [x / 2 + 0.0005, y * 0.62, z / 2 + 0.001], C.orange, 0.001); return q.merge(); });
    const boxes = new THREE.InstancedMesh(box, solid(), 21 * 6); boxes.count = 0; boxes.frustumCulled = false; group.add(boxes);
    return {group, at, tags, boxes, key: '', b};
  }
  const m4 = new THREE.Matrix4();
  /** Which cells there are: {key, i, r, name, n}; the first unit of a machine lies on the top board. */
  const cells = () => ORDER.flatMap((id, i) => (machines[id]?.units ?? []).slice(0, 3).map((u, r) => ({key: `${id}/${u.id}`, id, i, r: 2 - r, unit: u, machine: machines[id], n: S()?.shelf?.cells?.[`${id}/${u.id}`] ?? 0})));
  function fill() {
    const st = S()?.shelf; if (!st) return;
    const list = cells(), key = `${list.map((c) => c.n)}|${st.waits}`;
    if (key === shelf.key) return;
    shelf.key = key;
    const {w, d, foot, cell, row} = SHELF; let n = 0;
    for (const c of list) for (let k = 0; k < Math.min(6, c.n); k++) {
      const x = -w / 2 + (c.i + 0.5) * cell + ((k % 3) - 1) * 0.142, y = foot + c.r * row + (k > 2 ? SHELF.box[1] + 0.002 : 0);
      shelf.boxes.setMatrixAt(n++, m4.makeRotationY(((c.i * 7 + c.r * 3 + k * 5) % 5 - 2) * 0.03).setPosition(x, y, d * 0.5));
    }
    shelf.boxes.count = n; shelf.boxes.instanceMatrix.needsUpdate = true;
    shelf.tags.draw(key, (c, W, H) => {
      c.clearRect(0, 0, W, H); c.textBaseline = 'middle'; c.textAlign = 'center';
      for (const q of list) {
        const x = (q.i + 0.5) * W / 7, y = H - (q.r * H) / 3 - 17, none = q.n < 1;
        c.fillStyle = none ? '#7d2a20' : '#e8ecee'; c.fillRect(x - W / 14 + 6, y - 17, W / 7 - 12, 34);
        let px = 23; const s = q.unit.name; do c.font = `700 ${px}px ${FONT}`; while (c.measureText(s).width > W / 7 - 24 && --px > 11);
        c.fillStyle = none ? '#ffe1da' : '#1c2226'; c.fillText(s, x, y + 1);
        if (none) { c.font = `800 34px ${FONT}`; c.fillStyle = '#ff9d8f'; c.fillText('ПУСТО', x, y - 96); }
      }
    });
  }
  let aim = null;
  /** The case that is filled here: the one in the hand, else one that stands within reach. */
  function kit() {
    const held = R.hands?.held?.();
    if (held?.kind === 'diagkit') return held.data;
    const eye = R.eyeDir().eye;
    for (const k of R.diag?.engine?.kits?.all.values() ?? []) { if (k.e?.sys && k.e.where !== 'hand' && dist(k.e.sys, eye) < 3.6) return k.e.data; }
    return null;
  }
  /** What a spare, and what all three of the machine cost now: less what lies in their nests. */
  function offer(k) {
    const nests = k.module?.nests ?? [], price = (key) => { const [m, u] = String(key ?? '').split('/'); return machines[m]?.units.find((x) => x.id === u)?.price ?? 0; };
    const cost = (u, i) => (nests[i] === `${aim.id}/${u.id}` ? null : Math.max(0, u.price - price(nests[i])));
    const units = (aim.machine.units ?? []).slice(0, 3), all = units.map(cost);
    return {one: all[units.indexOf(aim.unit)], whole: all.filter((x) => x != null)};
  }
  function look() {
    aim = null;
    const F = g.frames.garage; if (!shelf || !F || g.frame !== F || g.seated || g.pose) return;
    const {eye, dir} = R.eyeDir(), o = F.toLocal(eye), v = F.toLocal(eye.map((e, i) => e + dir[i])).map((e, i) => e - o[i]);
    // Where the look meets the front of the shelf.
    const z = shelf.at[2] + SHELF.d, t = (z - o[2]) / v[2]; if (!(t > 0) || t > 3.8) return;
    const x = o[0] + v[0] * t - shelf.at[0], y = o[1] + v[1] * t - SHELF.foot, i = Math.floor((x + SHELF.w / 2) / SHELF.cell), r = Math.floor(y / SHELF.row);
    if (i < 0 || i > 6 || r < 0 || r > 2) return;
    aim = cells().find((c) => c.i === i && c.r === r) ?? null;
  }

  // ------------------------------------------------------------ the part
  const beside = (r) => ({xz: r.xz, look: r.look});
  const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
  return {
    man: man.M, cells, get shelf() { return shelf; }, lying: man.lying,
    /** Asked before the hands: the case in the hand is what one fills here. */
    ahead: 1,
    step(dt) {
      man.see(S()?.man, dt);
      shelf ??= buildShelf();
      if (shelf && g.frames.garage && dist(g.frames.garage.toSys(shelf.at), R.eyeDir().eye) < 60) { shelf.group.visible = true; fill(); look(); } else { if (shelf) shelf.group.visible = false; aim = null; }
    },
    prompt() {
      if (!aim) return null;
      const u = aim.unit, name = `${u.name} · ${low(aim.machine.name)}`, wait = S()?.shelf?.waits, k = kit();
      if (aim.n < 1) return [name, wait ? 'пусто: на складе «Купола» нет деталей' : 'пусто: ящик деталей уже несут'];
      if (!k) return [name, `на полке ${aim.n} · ${u.price} кр, кладут в диагностический кейс: возьмите его в руку`];
      const o = offer(k), all = o.whole.reduce((s, x) => s + x, 0);
      if (!o.whole.length) return [`Запасные ${codes[aim.id]?.code ?? ''} уже в кейсе`, 'все три от этого узла'];
      return [name, `${o.one == null ? 'этот запасной уже в кейсе' : `E — в кейс: ${o.one} кр`}${o.whole.length > 1 || o.one == null ? ` · держать E — все для ${codes[aim.id]?.code ?? ''}: ${all} кр` : ''}`];
    },
    press(code) {
      if (code !== 'KeyE' || !aim || !kit()) return false;
      const at = aim, buy = (unit) => {
        const r = R.act('shelf_buy', {machine: at.id, ...(unit ? {unit} : {})}, R.eyeDir().eye, 4);
        if (r.ok) { R.sfx('forgeSeat', {gain: 0.5}); R.refresh(); }
        return r;
      };
      return R.hold(`shelf:${at.key}`, 0.55, () => buy(null), {tap: () => buy(at.unit.id), keep: () => aim?.id === at.id});
    },
    draw(eye) { man.draw(eye); },
    fact(f) {
      if (f.kind === 'shelf_crate' && shelf?.group.visible) R.sfx('forgeSeat', {gain: 0.5, at: g.frames.garage.toSys([shelf.at[0], 1, shelf.at[2]])});
      if (f.kind === 'aid_hit' && man.M.pos) R.sfx('soft', {gain: 0.6, at: man.M.pos});
    },
    jumps: [
      {id: 'aid', label: 'Ремонтник: вездеход встал на дороге, вызов с браслета', stage: 'road', at: beside},
      {id: 'aid_near', label: 'Ремонтник: уже подъезжает', stage: 'near', at: beside},
      {id: 'aid_work', label: 'Ремонтник: выходит и чинит', stage: 'work', at: beside},
      {id: 'aid_shop', label: 'Гараж «Колесо»: запасные батареи в кейс с полки', stage: 'shop', at: beside},
      {id: 'aid_bare', label: 'Гараж «Колесо»: то же, а полка пуста', stage: 'bare', at: beside},
      {id: 'aid_shelf', label: 'Гараж «Колесо»: полка запасных', stage: 'shelf', at: {place: 'garage', x: -7.1, z: -5.6, look: [-7.1, 1.2, -9]}},
      {id: 'aid_empty', label: 'Гараж «Колесо»: полка пуста, деталей не привезли', stage: 'empty', at: {place: 'garage', x: -7.1, z: -5.6, look: [-7.1, 1.2, -9]}},
    ].map((j) => ({group: 'roads', scenario: 'aid', after: () => R.refresh(), ...j})),
  };
}
