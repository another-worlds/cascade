// The ready actions of a demo test (ADR 0101): what a player does with the
// body, the eyes and the keys, on the page that tools/node-page.mjs opened in
// this very process. Nothing here moves the world but the input.
//
// An action that cannot be done throws a Fault, and the fault says whose it is:
//   game     the player did not get what `must` asks for, a way is shut, the page threw
//   test     what `given` asks for is not there: the test itself starts from a wrong place
//   unclear  the robot did not come where a way leads: it or the game, look at both
// So a test never says «the bot stopped», and README.md needs no list of codes.
//
// It leans only on what every branch with the game has. `p.R` (the district) is
// null in the branch of the city: a test that needs it has a start of the
// district, and is left out there by itself.

const BODY = 0.3, STEP = 0.45, HEAD = 1.9, CELL = 0.35;

export class Fault extends Error {
  /** @param {'game'|'test'|'unclear'} whose */
  constructor(whose, text, more = null) { super(text); this.whose = whose; this.more = more; }
}
const r1 = (v) => Math.round(v * 10) / 10, xyz = (p) => `[${p.map(r1).join(', ')}]`;

export function createPlayer() {
  const M = globalThis.__mvp, G = M.game, g = G.g, R = M.region ?? null, W = M.work.W;
  const begun = {t: g.t, acts: R?.log.length ?? 0, work: W.log.length};
  const state = () => JSON.parse(M.core.state());
  const sys = (at) => (Array.isArray(at) ? at : (at.in === 'ship' ? g.shipFrame : g.frames[at.in]).toSys(at.at));
  const visor = () => { G.updateDevices(0, true); return (M.visorLines() ?? []).filter(Boolean); };

  const p = {
    M, G, g, R, W,
    // ---------------------------------------------------------------- what is asked

    /** What the player must get. Not so: the game is broken. `more`: what there is instead, a word or an object. */
    must(what, ok, more) { if (!ok) throw new Fault('game', what, more); },
    /** What the test begins with. Not so: the test is broken, not the game. */
    given(what, ok, more) { if (!ok) throw new Fault('test', what, more); },

    /** To another start of the debugger, for a test that looks at several places. */
    start(id) { if (!M.debug.jump(id)) throw new Fault('test', `старт отладчика ${id} на месте`, 'такого старта нет'); p.wait(0.3); g.toast = null; },

    // ---------------------------------------------------------------- time

    /** The world goes on; doors move although nothing is drawn. */
    wait(s) { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } },
    /** Until `f` holds: the player must see it come within `max` seconds. `each`: what is done meanwhile. */
    until(what, f, max = 20, each = null) {
      const t0 = g.t;
      while (!f()) { if (g.t - t0 > max) throw new Fault('game', what, `не случилось за ${max} с`); each?.(); p.wait(0.1); }
      return r1(g.t - t0);
    },

    // ---------------------------------------------------------------- eyes and hands

    /** The eyes on a point: [x, y, z] of the system or {in: 'city', at: [x, y, z]} in a place's metres. */
    look(at) { const s = sys(at); M.lookAt(s); M.advance(0.06); M.lookAt(s); M.advance(0.06); },
    press(key, hold = 0.1) { M.input({[key]: true}); p.wait(hold); M.input({[key]: false}); p.wait(0.1); },
    /** Hold keys for `s` seconds: p.hold(['KeyW', 'ShiftLeft'], 3). */
    hold(keys, s) { const set = (v) => M.input(Object.fromEntries([keys].flat().map((k) => [k, v]))); set(true); try { p.wait(s); } finally { set(false); } },
    /** The two lines of the visor, and whether they speak of it. */
    visor, says: (re) => re.test(visor().join(' / ')),
    /** The eyes on a point and E: the visor must offer it first (a message on it may take its two seconds). */
    use(at, offer, {hold = 0.1} = {}) {
      p.look(at);
      for (let i = 0; offer && i < 12 && !p.says(offer); i++) { p.wait(0.25); p.look(at); }
      const said = visor();
      if (offer && !p.says(offer)) throw new Fault('game', `визор должен предложить «${offer.source}»`, said.length ? `он говорит «${said.join(' / ')}»` : 'он молчит');
      p.press('KeyE', hold);
      return said;
    },
    /** What is in the hands, by its name. */
    hand() { const q = R?.st.person; return q?.hand ?? q?.hands ?? null; },
    /** The hands have come to rest: a thing taken, worn, put away. */
    still(max = 9) { p.until('руки заканчивают движение', () => !R.hands.busy, max); },
    /** The eyes on a thing that is drawn (its id) until it lights up, and E: it is in the hand. */
    take(id, what) {
      for (let i = 0; i < 20 && !R.hands.store.get(id)?.sys; i++) p.wait(0.1);
      const e = R.hands.store.get(id);
      if (!e?.sys) throw new Fault('game', `${what} видно`, 'вещь есть, но не нарисована');
      const up = G.frameUp(g.frame), mid = e.mid ?? e.sys.map((v, i) => v + up[i] * e.size[1] * 0.5), k = e.size.indexOf(Math.max(...e.size)), v = e.group.position.clone().set(0, 0, 0).setComponent(k, e.size[k] / 2).applyQuaternion(e.q);
      for (const c of [0, 0.4, -0.4, 0.8, -0.8]) { p.look([mid[0] + v.x * c, mid[1] + v.y * c, mid[2] + v.z * c]); if (R.hands.focus?.e?.id === id) break; }
      if (R.hands.focus?.e?.id !== id) throw new Fault('game', `${what} даётся взгляду`, `взгляд на вещи, а визор говорит «${visor().join(' / ') || 'ничего'}»`);
      p.press('KeyE'); p.still();
      if (p.hand()?.id !== id) throw new Fault('game', `${what} по E в руке`, `в руке ${p.hand()?.name ?? 'пусто'}`);
    },
    money: () => state().wallet, state,
    /** A button of a screen by its words: the eyes on it, E. For the old terminals of the ports and the new screens alike. */
    button(id, text) {
      const old = M.work.terminals.byId[id];
      if (old) {
        const rows = M.work.terminals.build(old).rows, i = rows.findIndex((x) => x.text.includes(text));
        if (i < 0) throw new Fault('game', `на экране «${old.name ?? id}» должна быть строка «${text}»`, `там: ${rows.map((x) => x.text).join(' | ')}`);
        p.look(M.work.terminals.rowPoint(id, i));
        const f = M.work.terminals.focus;
        if (f?.t.id !== id || f.row !== i) throw new Fault('game', `строка «${rows[i].text}» экрана ${id} должна даваться взгляду`, f ? `взгляд на ${f.t.id}, строка ${f.row}` : `взгляд ни на чём: ${visor().join(' / ')}`);
      } else {
        const list = R?.screens.buttons(id) ?? null;
        if (!list) throw new Fault('game', `экран ${id} должен быть на месте`, 'такого экрана нет');
        const i = list.findIndex((x) => x.includes(text));
        if (i < 0) throw new Fault('game', `на экране ${id} должна быть кнопка «${text}»`, `там: ${list.join(' | ')}`);
        const at = R.screens.pointOf(id, R.screens.byId[id].panel.hots[i].id) ?? R.screens.pointOf(id, list[i]);
        if (!at) throw new Fault('unclear', `у кнопки «${text}» экрана ${id} нет точки для взгляда`);
        p.look(at);
      }
      p.press('KeyE'); p.wait(0.2);
    },

    // ---------------------------------------------------------------- feet

    /** The test begins on another spot of the place than its start: only before the first step, never instead of a way. */
    put(pos) { g.body.pos = pos.slice(); g.body.vel = [0, 0, 0]; p.wait(0.3); M.liveFrame(); p.wait(0.1); },

    /** Where the feet are, in the metres of the place. */
    at: () => g.body.pos.slice(),
    far: (x, z) => Math.hypot(g.body.pos[0] - x, g.body.pos[2] - z),
    /**
     * Is there a way on foot over this floor to [x, z] of the place? The points of
     * it, or what shuts it: the solids that would have to go. Nobody walks.
     */
    way(goal, o = {}) {
      const w = findWay(g.frame, o.from ?? g.body.pos, goal, o);
      // Not on the straight side: a way may lead far round.
      return w.points || o.margin ? w : findWay(g.frame, o.from ?? g.body.pos, goal, {...o, margin: 90});
    },
    /** The way must be open: `name` is where it leads, in the player's words. */
    open(name, goal, o = {}) {
      const w = p.way(goal, o);
      if (!w.points) throw new Fault('game', `дорога «${name}» должна быть открыта`, shut(w));
      return w;
    },
    /** On foot to [x, z] round everything that stops the body. */
    goTo(goal, {near = 0.35, run = true, max = 120, ...o} = {}) {
      let why = '';
      for (let i = 0; i < 3; i++) {
        const w = p.way(goal, {near, ...o});
        if (!w.points) throw new Fault('game', `дорога к точке ${xyz(goal)} должна быть открыта`, shut(w));
        why = walk(w.points.map(([x, z]) => ({frame: g.frame.id, p: [x, g.body.pos[1], z]})), {run, max, tol: 0.22});
        if (p.far(...goal) < near + 0.5) { p.wait(0.15); return; }
      }
      throw new Fault('unclear', `дорога есть, но робот не дошёл до ${xyz(goal)}`, why || `стоит у ${xyz(p.at())}`);
    },
    /**
     * On foot over given points, where a grid knows no way (stairs, a ship):
     * [x, z], [x, y, z] or {frame, p}. `road`: the way itself is what is tested, so
     * a stop on it is the game's fault. The first point must be near: a way that
     * begins somewhere else is a mistake of the test.
     */
    walk(points, {road = null, run = false, max = 90, tol = 0.2, from = 9} = {}) {
      const q = points[0], first = Array.isArray(q) ? (q.length === 2 ? [q[0], 0, q[1]] : q) : q.p, f = Array.isArray(q) || q.frame === g.frame.id ? g.frame : q.frame === 'ship' ? g.shipFrame : g.frames[q.frame];
      const d = f && dist2(g.frame.toLocal(f.toSys(first)), g.body.pos);
      if (!(d <= from)) throw new Fault('test', 'путь теста должен начинаться там, где стоит игрок', `до первой точки ${xyz(first)} ${f ? `${Math.round(d)} м` : `нет дороги, места ${q.frame} нет`}`);
      const why = walk(points, {run, max, tol});
      if (why) throw new Fault(road ? 'game' : 'unclear', road ? `дорога «${road}» должна быть открыта` : `робот не прошёл к ${xyz(Array.isArray(points.at(-1)) ? points.at(-1) : points.at(-1).p)}`, why);
      p.wait(0.15);
    },

    // ---------------------------------------------------------------- the ship

    /** Up the stair and through the ship to the pilot's seat, as the feet go. */
    aboard(road) { p.walk([[0, -9.6], [0, -7.2], [0, -6.6], [0.6, -5.2], [0.45, -3.6], [-0.95, -3.45], [-0.95, -0.45], [0.4, -0.45], [0.68, -4.3]].map(([x, z]) => ({frame: 'ship', p: [x, 0, z]})), {road, tol: 0.15}); },

    /** How whole the ship is: 100 is new, by its worst part or plate. */
    hull() { const s = state().ship; return Math.min(...s.parts.filter((x) => x.installed !== false).map((x) => x.health), ...(s.systems?.hull ?? W.st.systems?.hull ?? [100])); },

    /** What a report tells about the moment of a fault. */
    scene() {
      const f = g.frame, name = M.places[f.id]?.name ?? (f.id === 'ship' ? 'корабль' : f.id === 'car' ? 'машина' : f.id === 'tram' ? 'поезд' : f.id), h = p.hand();
      const no = [...(R?.log.slice(begun.acts) ?? []), ...W.log.slice(begun.work)].filter((x) => !x.ok).at(-1), held = M.work.items?.held?.id;
      return {
        place: name, frame: f.id, pos: g.body.pos.map(r1), seated: g.seated ? 'в кресле пилота' : g.pose ? ({ride: 'в машине', sit: 'сидит', lie: 'лежит', kneel: 'на колене'}[g.pose.kind] ?? g.pose.kind) : null,
        hands: h?.name ?? (W.tool === 'beam' ? 'мультитул' : W.tool === 'carbine' || W.fight?.carbine ? 'карабин' : held ? `ящик ${held}` : 'пусто'),
        visor: visor().join(' / ') || 'молчит', refused: no ? `${no.kind}: ${no.reason}` : null, s: r1(g.t - begun.t),
      };
    },
    /** What must hold after every test: the money, the reach of the hands, the frame that is drawn. */
    after() {
      p.must('деньги должны сходиться: сколько ушло, столько пришло', state().money_sum === 0, `сумма всех счетов ${state().money_sum}`);
      const far = [...(R?.log.slice(begun.acts) ?? []), ...W.log.slice(begun.work)].find((x) => x.ok && x.reach > 0 && x.d != null && x.d > x.reach + 0.4);
      p.must('рука не должна доставать дальше вытянутой руки (BODY-2)', !far, far && `${far.kind}: ${far.d} м при ${far.reach} м`);
      M.liveFrame();
    },
  };
  /** Walk and say why it did not work out, or ''. */
  function walk(points, {run, max, tol}) {
    const t0 = g.t;
    M.autopilot.walk(points, {tol, run, timeout: max});
    while (!M.autopilot.done && g.t - t0 < max) p.wait(0.1);
    const s = M.autopilot.status(), late = !M.autopilot.done;
    M.autopilot.stop();
    if (!late && !s?.failed) return '';
    const by = leaning(g.frame, g.body.pos);
    return `${late || s.failed === 'timeout' ? `не дошёл за ${max} с` : 'упёрся'} у ${xyz(g.body.pos)}${by ? `, перед ним ${by}` : ''}`;
  }
  return p;
}

const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const nameOf = (c) => `«${c.id ?? 'без имени'}» (${c.type === 'box' ? `${xyz(c.min)}…${xyz(c.max)}` : `у ${xyz([c.x, c.z])}`})`;
const shut = (w) => (w.by.length ? `её закрывает ${w.by.slice(0, 3).map(nameOf).join(', ')}` : 'пути нет даже сквозь стены: точка вне карты');
/** A solid that stops a body whose feet are at height y. */
const stops = (c, y) => c.type !== 'floor' && (c.type === 'box' ? c.max[1] : c.y1 ?? 9) > y + STEP && (c.type === 'box' ? c.min[1] : c.y0 ?? -9) < y + HEAD - 0.1;
function inside(c, x, z, pad) {
  if (c.type === 'box') return x > c.min[0] - pad && x < c.max[0] + pad && z > c.min[2] - pad && z < c.max[2] + pad;
  if (c.type !== 'obb') return Math.hypot(x - c.x, z - c.z) < c.r + pad;
  const dx = x - c.x, dz = z - c.z;
  return Math.abs(dx * c.cos - dz * c.sin) < c.hx + pad && Math.abs(dx * c.sin + dz * c.cos) < c.hz + pad;
}
const leaning = (f, b) => [...new Set(f.colliders(b[0] - 1, b[2] - 1, b[0] + 1, b[2] + 1).filter((c) => stops(c, b[1]) && inside(c, b[0], b[2], BODY + 0.1)).map(nameOf))].slice(0, 3).join(', ');

/**
 * The cheapest way over a grid of the place's own solids. A cell in a solid may
 * be crossed too, for a hundred metres' price: so where no way is open, the
 * answer names what stands in the thinnest place. A leaf of a door is no wall.
 */
function findWay(f, from, goal, {near = 0.35, margin = 18, pad = BODY + 0.08, doors = true} = {}) {
  const y = from[1], x0 = Math.min(from[0], goal[0]) - margin, z0 = Math.min(from[2], goal[1]) - margin;
  const nx = Math.ceil((Math.max(from[0], goal[0]) + margin - x0) / CELL), nz = Math.ceil((Math.max(from[2], goal[1]) + margin - z0) / CELL);
  const solids = f.colliders(x0, z0, x0 + nx * CELL, z0 + nz * CELL).filter((c) => stops(c, y) && !(doors && /_leaf$/.test(c.id ?? '')));
  const block = new Int32Array(nx * nz).fill(-1);
  solids.forEach((c, n) => {
    const h = c.type === 'obb' ? Math.hypot(c.hx, c.hz) : c.r, r = c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.x - h, c.z - h, c.x + h, c.z + h];
    for (let i = Math.max(0, Math.floor((r[0] - pad - x0) / CELL)); i <= Math.min(nx - 1, Math.ceil((r[2] + pad - x0) / CELL)); i++)
      for (let j = Math.max(0, Math.floor((r[1] - pad - z0) / CELL)); j <= Math.min(nz - 1, Math.ceil((r[3] + pad - z0) / CELL)); j++) if (inside(c, x0 + i * CELL, z0 + j * CELL, pad)) block[i * nz + j] = n;
  });
  const cell = (x, z) => [Math.round((x - x0) / CELL), Math.round((z - z0) / CELL)], [si, sj] = cell(from[0], from[2]), [gi, gj] = cell(...goal);
  const cost = new Float64Array(nx * nz).fill(Infinity), came = new Int32Array(nx * nz).fill(-1), heap = createHeap(), WALL = 300;
  // Where the feet stand is free, whatever is near: a player may lean on a table.
  const free = (i, j) => block[i * nz + j] < 0 || Math.hypot(i - si, j - sj) * CELL < 0.5;
  cost[si * nz + sj] = 0; heap.push(0, si * nz + sj);
  let end = -1;
  for (let k = heap.pop(); k >= 0; k = heap.pop()) {
    const i = Math.floor(k / nz), j = k % nz, c = cost[k];
    if (Math.hypot(i - gi, j - gj) * CELL <= near + CELL * 0.7) { end = k; break; }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const u = i + a, v = j + b;
      if ((!a && !b) || u < 0 || v < 0 || u >= nx || v >= nz) continue;
      if (a && b && !(free(u, j) && free(i, v))) continue; // no cutting of corners
      const n = u * nz + v, d = c + Math.hypot(a, b) + (free(u, v) ? 0 : WALL);
      if (d < cost[n] - 1e-9) { cost[n] = d; came[n] = k; heap.push(d + Math.hypot(u - gi, v - gj), n); }
    }
  }
  if (end < 0) return {points: null, by: []};
  const cells = []; for (let k = end; k >= 0; k = came[k]) cells.unshift(k);
  const by = [...new Set(cells.filter((k) => !free(Math.floor(k / nz), k % nz)).map((k) => solids[block[k]]))];
  if (by.length) return {points: null, by};
  const pts = cells.map((k) => [x0 + Math.floor(k / nz) * CELL, z0 + (k % nz) * CELL]);
  // Only the turns: straight pieces need no points between.
  const turns = pts.filter((q, i) => i > 0 && (i === pts.length - 1 || Math.abs((pts[i + 1][0] - q[0]) * (q[1] - pts[i - 1][1]) - (pts[i + 1][1] - q[1]) * (q[0] - pts[i - 1][0])) > 1e-6));
  return {points: turns.length ? turns : [pts.at(-1)], by: [], m: Math.round(cost[end] * CELL)};
}
function createHeap() {
  const a = [];
  return {
    push(d, k) { let i = a.push([d, k]) - 1; while (i) { const u = (i - 1) >> 1; if (a[u][0] <= a[i][0]) break; [a[u], a[i]] = [a[i], a[u]]; i = u; } },
    pop() { if (!a.length) return -1; const k = a[0][1], last = a.pop(); if (a.length) { a[0] = last; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return k; },
  };
}
