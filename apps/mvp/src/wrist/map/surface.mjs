// Drawing the ground on the map: the moon's district (relief, roads, and the
// plan of each place where it really stands) or the plan of a place that is
// not on the moon (the city, the stations) in its own frame. One 2D camera
// {base, cx, cz, k}: metres of the base plane, k canvas units per metre, north
// (−z) up. The still layer is kept in a canvas a little larger than the view
// and drawn anew only when the view leaves it or the zoom has settled.
import {alpha} from '../style.mjs';

const ROAD = {main: 5.2, side: 3.8, track: 2.6};
const MARGIN = 1.3;
export const DANGER = ['#7fd6b0', '#cfd8a0', '#ffbb52', '#ff6f61'];

/** The points of a place the map can show and lead to, by kind. */
export const POINT = {
  contracts: ['work', 'contracts', 'Контракты'], jobs: ['work', 'jobs', 'Доска работ'], refinery: ['work', 'refinery', 'Переработка'], bench: ['work', 'bench', 'Верстак'], forge: ['work', 'forge', 'Большой верстак'],
  machine: ['work', 'gear', 'Станок'], face: ['work', 'pick', 'Забой'], intake: ['work', 'ore', 'Приёмка сырья'], plant: ['work', 'plant', 'Пульт узла'], stand: ['work', 'target', 'Стенд'],
  shop: ['trade', 'shop', 'Магазин'], market: ['trade', 'market', 'Рынок'], vend: ['trade', 'vend', 'Автомат'],
  tap: ['water', 'tap', 'Вода'],
  rent: ['move', 'rent', 'Аренда'], garage: ['move', 'garage', 'Гараж'], cargo: ['move', 'cargo', 'Лифт'], repair: ['move', 'repair', 'Ремонт'], pad: ['move', 'ship', 'Площадка'], ship: ['move', 'ship', 'Ваше судно'], gate: ['move', 'route', 'Въезд'],
  bed: ['rest', 'bed', 'Кровать'], locker: ['rest', 'lock', 'Ваш шкафчик'], store: ['rest', 'box', 'Хранилище'],
  law: ['order', 'law', 'Закон и штрафы'], prison: ['order', 'prison', 'Стойка каторги'], dispatch: ['order', 'dispatch', 'Диспетчер'],
  // A place without roads (town.mjs): the home, the line and its lifts, the rooms one goes to.
  home: ['rest', 'home', 'Ваша квартира'], stop: ['move', 'train', 'Остановка поезда'], lift: ['move', 'lift', 'Лифт'],
  eat: ['trade', 'food', 'Еда'], stall: ['trade', 'shop', 'Лавка'], fun: ['rest', 'star', 'Отдых'], view: ['rest', 'view', 'Смотровая'], sleep: ['rest', 'bed', 'Ночлег'], arms: ['trade', 'gun', 'Оружие'],
};
/** The order of a list: what one looks for first. */
const RANK = {home: -3, stop: -2, store: -1, contracts: 0, jobs: 1, forge: 2, refinery: 3, bench: 4, plant: 5, machine: 6, face: 7, market: 8, shop: 9, arms: 9.2, eat: 9.4, stall: 9.6, vend: 10, tap: 11, garage: 12, rent: 13, repair: 14, cargo: 15, lift: 9.8, bed: 16, law: 17, prison: 18, view: 18.4, fun: 18.6, sleep: 18.8, pad: 20};
export const FILTERS = [['all', 'Всё'], ['work', 'Работа'], ['trade', 'Лавки'], ['water', 'Вода'], ['rest', 'Отдых'], ['move', 'Транспорт']];

export function createSurface({m, relief, towns = null}) {
  const {places, g, R} = m;
  let layer = null;
  const kept = new Map(); // the points of a town, until something is added to it

  // ---- a place's plane in the district's plane: x' = a·x + c·z + e, z' = b·x + d·z + f
  const inDistrict = new Map();
  for (const [id, f] of Object.entries(g.frames)) {
    if (f.kind !== 'place' || !R?.geo) continue;
    const o = m.xz(f.origin);
    if (!o) continue;
    const px = m.xz(f.toSys([100, 0, 0])), pz = m.xz(f.toSys([0, 0, 100]));
    inDistrict.set(id, [(px[0] - o[0]) / 100, (px[1] - o[1]) / 100, (pz[0] - o[0]) / 100, (pz[1] - o[1]) / 100, o[0], o[1]]);
  }
  /** Place-local [x, z] → the camera's base plane. */
  function toBase(place, base, x, z) {
    if (place === base) return [x, z];
    const A = inDistrict.get(place);
    return A && base === 'district' ? [A[0] * x + A[2] * z + A[4], A[1] * x + A[3] * z + A[5]] : null;
  }
  const isDistrict = (place) => inDistrict.has(place);

  // ---- plans of the places, by the level the reader stands on
  const plans = new Map();
  function plan(id, level) {
    const key = `${id}:${level}:${m.walked.size}`;
    if (plans.has(key)) return plans.get(key);
    const p = places[id], off = (a, b, y) => m.offPlan(id, [(a[0] + b[0]) / 2, y, (a.length > 2 ? a[2] + b[2] : a[1] + b[1]) / 2]);
    const out = {floors: [], under: [], rooms: [], walls: new Path2D(), big: new Path2D(), doors: new Path2D(), steps: new Path2D(), named: [], cave: null, bounds: null};
    if (level < -2 && (p.solids ?? []).some((s) => s.kind === 'rockmass')) out.cave = []; // cut in the rock: its walls are the edge of its floors
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    const grow = (a, b, c, d) => { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, c); z1 = Math.max(z1, d); };
    for (const f of p.floors ?? []) {
      const r = [f.min[0], f.min[1], f.max[0] - f.min[0], f.max[1] - f.min[1]];
      const y = f.y ?? 0;
      if (off(f.min, f.max, y + 1)) continue;
      if (Math.abs(y - level) < 1.7) { (out.cave ?? out.floors).push(r); grow(r[0], r[1], r[0] + r[2], r[1] + r[3]); } else if (y < level) out.under.push(r);
    }
    for (const r of p.rooms ?? []) {
      if (r.min[1] > level + 1.8 || r.max[1] < level + 0.3 || off(r.min, r.max, r.min[1] + 1)) continue;
      const q = [r.min[0], r.min[2], r.max[0] - r.min[0], r.max[2] - r.min[2]];
      if (!out.cave) out.rooms.push(q);
      grow(q[0], q[1], q[0] + q[2], q[1] + q[3]);
      if (r.name) out.named.push({name: r.name, x: q[0] + q[2] / 2, z: q[1] + q[3] / 2, w: q[2], h: q[3]});
    }
    for (const s of p.solids ?? []) {
      if (s.far) continue; // a hull that only ships meet
      if (s.kind === 'stairs' || s.kind === 'step') { // a ladder of thin lines, up and down from this floor
        if (s.max[1] > level - 3 && s.max[1] < level + 3.2 && !off(s.min, s.max, s.max[1] + 0.8)) out.steps.rect(s.min[0], s.min[2], s.max[0] - s.min[0], s.max[2] - s.min[2]);
        continue;
      }
      if (s.min[1] > level + 1.9 || s.max[1] < level + 0.45 || off(s.min, s.max, level + 1)) continue;
      if (['railing', 'bank', 'quay', 'dome', 'lip', 'curb', 'floor', 'rockmass'].includes(s.kind)) continue;
      const w = s.max[0] - s.min[0], h = s.max[2] - s.min[2];
      if (w < 0.08 || h < 0.08) continue;
      const big = w > 9 && h > 9;
      (big ? out.big : out.walls).rect(s.min[0], s.min[2], w, h);
      if (w < 400 && h < 400) grow(s.min[0], s.min[2], s.max[0], s.max[2]);
    }
    for (const d of p.spots ?? []) {
      // A door is a light bar across its gap in the wall, a little thicker than the leaf.
      if (d.kind !== 'door' || !d.min || d.min[1] > level + 1.2 || d.max[1] < level + 0.4) continue;
      const cx = (d.min[0] + d.max[0]) / 2, cz = (d.min[2] + d.max[2]) / 2, w = Math.max(0.34, d.max[0] - d.min[0]), h = Math.max(0.34, d.max[2] - d.min[2]);
      out.doors.rect(cx - w / 2, cz - h / 2, w, h);
    }
    for (const pad of p.pads ?? []) grow(pad.center[0] - pad.size[0] / 2, pad.center[2] - pad.size[1] / 2, pad.center[0] + pad.size[0] / 2, pad.center[2] + pad.size[1] / 2);
    out.bounds = x1 > x0 ? [x0, z0, x1, z1] : [-100, -100, 100, 100];
    plans.set(key, out);
    return out;
  }
  /** The floor level a plan is drawn at: the reader's own in the place he is in, else its street. */
  function levelOf(id, here, y) {
    const p = places[id];
    if (id === here && Number.isFinite(y)) {
      let best = null;
      for (const f of p.floors ?? []) if (best === null || Math.abs(f.y - y) < Math.abs(best - y)) best = f.y;
      return best !== null && Math.abs(best - y) < 3 ? best : Math.round(y);
    }
    return p.walk?.y ?? p.floors?.[0]?.y ?? 0;
  }

  function drawPlace(c, id, view, here, y) {
    const p = places[id];
    if (!p) return;
    const k = view.k, lv = levelOf(id, here, y), pl = plan(id, lv);
    c.save();
    if (id !== view.base) { const A = inDistrict.get(id); c.transform(A[0], A[1], A[2], A[3], A[4], A[5]); }
    const seen = Math.min(1, Math.max(0, (k - 0.10) / 0.22)); // from far only the outline of the place
    if (id !== view.base) {
      const rad = p.flatten?.radius ?? p.radius ?? 150;
      c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2);
      c.fillStyle = 'rgba(150,205,225,0.05)'; c.fill();
      c.strokeStyle = 'rgba(150,205,225,0.22)'; c.lineWidth = 1.4 / k; c.stroke();
    }
    if (seen > 0) {
      c.globalAlpha = seen;
      for (const r of p.river ?? []) {
        c.strokeStyle = 'rgba(2,7,10,0.9)'; c.lineWidth = Math.max(4 / k, r.width); c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); r.points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke();
      }
      c.fillStyle = 'rgba(120,180,205,0.045)';
      for (const f of pl.under) c.fillRect(...f);
      c.fillStyle = 'rgba(120,180,205,0.13)';
      for (const f of pl.floors) c.fillRect(...f);
      c.fillStyle = 'rgba(140,205,230,0.10)';
      for (const r of pl.rooms) c.fillRect(...r);
      if (pl.cave) {
        const e = Math.max(0.3, 1.6 / k);
        c.fillStyle = '#7fb0c2'; for (const r of pl.cave) c.fillRect(r[0] - e, r[1] - e, r[2] + e * 2, r[3] + e * 2);
        c.fillStyle = '#17313c'; for (const r of pl.cave) c.fillRect(...r);
      }
      c.fillStyle = 'rgba(96,140,158,0.20)'; c.fill(pl.big);
      c.strokeStyle = 'rgba(150,205,225,0.38)'; c.lineWidth = 1.3 / k; c.stroke(pl.big);
      c.fillStyle = 'rgba(170,220,238,0.40)'; c.fill(pl.walls);
      if (k > 1.1) { c.strokeStyle = 'rgba(190,232,246,0.55)'; c.lineWidth = 1 / k; c.stroke(pl.walls); }
      if (k > 1.6) { c.strokeStyle = 'rgba(170,220,238,0.5)'; c.lineWidth = 0.9 / k; c.stroke(pl.steps); }
      if (k > 0.9) { c.fillStyle = '#58d9ff'; c.fill(pl.doors); }
      for (const h of p.hangars ?? []) { c.strokeStyle = 'rgba(180,215,228,0.5)'; c.lineWidth = 2.4 / k; c.strokeRect(h.center[0] - h.size[0] / 2, h.center[2] - h.size[1] / 2, h.size[0], h.size[1]); }
      for (const pad of p.pads ?? []) {
        const [x, z, w, h] = [pad.center[0] - pad.size[0] / 2, pad.center[2] - pad.size[1] / 2, pad.size[0], pad.size[1]];
        c.fillStyle = 'rgba(185,215,226,0.08)'; c.fillRect(x, z, w, h);
        c.strokeStyle = 'rgba(200,226,236,0.62)'; c.lineWidth = 2 / k; c.setLineDash([9 / k, 7 / k]); c.strokeRect(x, z, w, h); c.setLineDash([]);
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }

  /** The walls and the things of a part of a town at its level, each as one shape. */
  const floors = new Map();
  function floorOf(t, q) {
    const key = `${t.id}:${q.i}`;
    if (floors.has(key)) return floors.get(key);
    const out = {walls: new Path2D(), things: new Path2D(), blocks: new Path2D()};
    for (const b of t.boxes) if (!b.hollow && b.y1 > q.y + 0.4 && b.x1 - b.x0 < 2400) out.blocks.rect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    for (const s of t.place.solids ?? []) {
      if (s.far || s.min[1] > q.y + 1.78 || s.max[1] < q.y + 0.37 || s.kind === 'stairs' || s.kind === 'step' || s.max[0] < q.x0 - 60 || s.min[0] > q.x1 + 60 || s.max[2] < q.z0 - 60 || s.min[2] > q.z1 + 60) continue;
      (['thing', 'rack', 'kiosk', 'railing', 'glass'].includes(s.kind) ? out.things : out.walls).rect(s.min[0], s.min[2], s.max[0] - s.min[0], s.max[2] - s.min[2]);
    }
    floors.set(key, out);
    return out;
  }
  /** A place without roads from above: dark blocks, and lit between them what one can walk of the part `q`. */
  function drawTown(c, t, view, q) {
    const k = view.k, F = floorOf(t, q);
    if (t.ground) for (const [ax, az, bx, bz, r] of t.ground.clefts) for (const [w, col] of [[r * 2 + 3 / k, 'rgba(120,200,225,0.30)'], [r * 2, '#02070a']]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, az); c.lineTo(bx, bz); c.stroke(); }
    // The line is drawn first and the fill over it: where blocks touch no line is left.
    const block = (p, w, line, fill) => { c.strokeStyle = line; c.lineWidth = w * 2 / k; c.lineJoin = 'miter'; c.stroke(p); c.fillStyle = fill; c.fill(p); };
    block(F.blocks, 1, 'rgba(96,160,184,0.42)', '#132a35');
    for (const o of t.parts) {
      if (o !== q && Math.abs(o.y - q.y) > 60) continue; // far over or under this level: not on this sheet
      c.save(); if (o !== q) c.globalAlpha = 0.45;
      c.fillStyle = '#33697a'; for (const L of o.sheets) for (const r of L.rects) c.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
      const G = o === q ? F : floorOf(t, o);
      for (const r of t.place.rooms ?? []) { const col = t.tint(r); if (col && Math.abs(r.min[1] - o.y) < 1.5) { c.fillStyle = col; c.fillRect(r.min[0], r.min[2], r.max[0] - r.min[0], r.max[2] - r.min[2]); } }
      block(G.walls, k > 0.8 ? 1.8 : 1, k > 0.8 ? '#a9e9fb' : 'rgba(140,215,238,0.7)', '#10232d');
      if (k > 0.9) { c.fillStyle = 'rgba(150,212,232,0.55)'; c.fill(G.things); }
      c.restore();
    }
    for (const h of t.place.hangars ?? []) { if (Math.abs((h.center[1] ?? q.y) - q.y) > 6) continue; c.strokeStyle = 'rgba(180,215,228,0.5)'; c.lineWidth = 2 / k; c.strokeRect(h.center[0] - h.size[0] / 2, h.center[2] - h.size[1] / 2, h.size[0], h.size[1]); }
    for (const pad of t.place.pads ?? []) {
      if (Math.abs(pad.center[1] - q.y) > 6) continue;
      c.strokeStyle = 'rgba(214,238,247,0.8)'; c.lineWidth = 2 / k; c.setLineDash([9 / k, 7 / k]); c.strokeRect(pad.center[0] - pad.size[0] / 2, pad.center[2] - pad.size[1] / 2, pad.size[0], pad.size[1]); c.setLineDash([]);
    }
  }

  /** A road's line: its width in canvas units and its colour on a layer. */
  const roadLook = (r, k, layerName) => ({w: (ROAD[r.class] ?? 3.6) * Math.min(1.5, Math.max(0.8, 0.62 + k * 1.6)), color: layerName === 'danger' ? DANGER[Math.min(3, r.danger ?? 0)] : r.class === 'main' ? '#c9d8df' : '#93a8b2', dash: r.class === 'track' || (layerName === 'danger' && r.danger >= 3)});
  function roadStyle(c, r, k, layerName) {
    const {w, color: col, dash} = roadLook(r, k, layerName);
    const path = new Path2D();
    const st = Math.max(1, Math.floor(1.4 / (k * 8)));
    r.pts.forEach((p, i) => { if (i === 0) path.moveTo(p[0], p[1]); else if (i % st === 0 || i === r.pts.length - 1) path.lineTo(p[0], p[1]); });
    c.lineCap = 'round'; c.lineJoin = 'round';
    const real = Math.max(w / k, r.width ?? 7);
    c.strokeStyle = 'rgba(3,10,14,0.78)'; c.lineWidth = real + 3.6 / k; c.stroke(path);
    c.strokeStyle = r.class === 'track' ? alpha(col, 0.85) : col; c.lineWidth = real;
    if (dash) c.setLineDash([real * 2.2, real * 1.5]);
    c.globalAlpha = layerName === 'danger' ? 0.95 : 0.86;
    c.stroke(path);
    c.setLineDash([]); c.globalAlpha = 1;
  }

  /** The still layer for a view, kept between frames. `settled` false: only scale what we have if it is near enough. */
  function still(view, o) {
    const {rect} = view, T = towns?.get(view.base), part = T?.ready ? T.parts[o.part ?? 0] ?? T.main : null;
    const key = part ? `${view.base}|${part.i}` : `${view.base}|${o.layer}|${o.here}|${o.level}|${relief?.version ?? 0}|${o.known}|${m.walked.size}`;
    const L = layer;
    if (L && L.key === key && L.rw === rect.w && L.rh === rect.h) {
      const r = view.k / L.k;
      const over = Math.max(Math.abs(view.cx - L.cx) * view.k - (MARGIN * r - 1) * rect.w / 2, Math.abs(view.cz - L.cz) * view.k - (MARGIN * r - 1) * rect.h / 2);
      if (over <= 0 && (Math.abs(r - 1) < 0.004 || (!o.settled && r > 0.62 && r < 2.4))) return L;
      if (!o.settled && r > 0.4 && r < 3.4 && over < rect.w * 0.25 && !o.sharp) return L;
    }
    const cv = L?.canvas ?? document.createElement('canvas');
    const w = Math.round(rect.w * MARGIN), h = Math.round(rect.h * MARGIN);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = cv.getContext('2d', {willReadFrequently: true});
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = view.base === 'district' ? '#0a171e' : '#08131a'; c.fillRect(0, 0, w, h);
    c.setTransform(view.k, 0, 0, view.k, w / 2 - view.cx * view.k, h / 2 - view.cz * view.k);
    if (view.base === 'district') {
      relief?.draw(c, view.k);
      const x0 = view.cx - w / 2 / view.k, x1 = view.cx + w / 2 / view.k, z0 = view.cz - h / 2 / view.k, z1 = view.cz + h / 2 / view.k;
      // The grid: a kilometre from afar, 100 m close.
      const step = view.k > 0.5 ? 100 : 1000;
      c.strokeStyle = 'rgba(150,205,225,0.07)'; c.lineWidth = 1 / view.k; c.beginPath();
      for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) { c.moveTo(x, z0); c.lineTo(x, z1); }
      for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) { c.moveTo(x0, z); c.lineTo(x1, z); }
      c.stroke();
      // Close to a place the relief steps back, so that walls and names stand out.
      const quiet = Math.min(0.52, Math.max(0, (view.k - 0.35) * 0.6));
      if (quiet > 0) { c.fillStyle = `rgba(5,15,21,${quiet})`; c.fillRect(x0, z0, x1 - x0, z1 - z0); }
      for (const r of m.data.roads ?? []) if (m.roadKnown(r)) roadStyle(c, r, view.k, o.layer);
      for (const id of inDistrict.keys()) { const n = m.node(id); if (n && n.hidden && !m.nodeKnown(n)) continue; drawPlace(c, id, view, o.here, o.y); }
    } else if (part) drawTown(c, T, view, part); else drawPlace(c, view.base, view, o.here, o.y);
    cv.version = (cv.version ?? 0) + 1; // the panel paints it again only then (ui/sheet.mjs)
    layer = {canvas: cv, key, k: view.k, cx: view.cx, cz: view.cz, w, h, rw: rect.w, rh: rect.h};
    return layer;
  }

  /** The places of the district that are on the map now: {id, x, z, r}. */
  function spots() {
    const out = [];
    for (const [id, A] of inDistrict) { const n = m.node(id); if (!n || !n.hidden || m.nodeKnown(n)) out.push({id, x: A[4], z: A[5], r: places[id].flatten?.radius ?? places[id].radius ?? 150}); }
    return out;
  }
  /** The big solids of the places as boxes on the district's plane, for the model (volume.mjs). */
  function boxes() {
    const out = [], no = new Set(['rock', 'ice', 'rockmass', 'rib', 'floor', 'curb', 'lining', 'service', 'thing', 'pipe', 'slag', 'rack', 'column']);
    for (const [id, A] of inDistrict) {
      if (m.node(id)?.hidden) continue; // a hidden place is not shown by its walls
      for (const s of places[id].solids ?? []) {
        const w = s.max[0] - s.min[0], h = s.max[1] - s.min[1], d = s.max[2] - s.min[2], tall = s.max[1] > 7 && s.min[1] < 3;
        if (no.has(s.kind) || s.min[1] < -1 || w > 400 || d > 400 || !((w >= 3 && d >= 3 && h >= 1.6) || tall)) continue;
        const [x, z] = toBase(id, 'district', (s.min[0] + s.max[0]) / 2, (s.min[2] + s.max[2]) / 2);
        out.push({x, z, y: Math.max(0, s.min[1]), w: Math.max(w, 2.4), h, d: Math.max(d, 2.4), yaw: Math.atan2(A[1], A[0]), at: [A[4], A[5]]});
      }
    }
    return out;
  }

  return {
    isDistrict, toBase, levelOf, plan, roadLook, spots, boxes,
    /** The still layer onto the panel. */
    drawStill(ui, view, o) {
      const L = still(view, o), c = ui.ctx, r = view.k / L.k, {rect} = view;
      const w = L.w * r, h = L.h * r;
      const x = rect.x + rect.w / 2 + (L.cx - view.cx) * view.k - w / 2, y = rect.y + rect.h / 2 + (L.cz - view.cz) * view.k - h / 2;
      c.imageSmoothingEnabled = true;
      c.drawImage(L.canvas, x, y, w, h);
    },
    get layerAge() { return layer; },
    drop() { layer = null; },
    /** Pickable points of a place: [{id, kind, cat, icon, name, pos}]. */
    points(id) {
      const p = places[id], T = towns?.get(id) ?? null, more = towns?.more(id) ?? [];
      if (!p) return [];
      const stamp = T?.ready ? `${id}:${more.length}:${m.R?.vending?.list?.length ?? 0}` : null;
      if (stamp && kept.get(id)?.stamp === stamp) return kept.get(id).list.slice();
      const out = [];
      const add = (o, pos, extra = {}) => { const d = POINT[o.kind]; if (d && pos && !m.offPlan(id, pos, 0.2)) out.push({id: o.id, kind: o.kind, cat: d[0], icon: d[1], name: extra.name ?? o.name ?? d[2], pos: pos.slice(), place: id, ...extra}); };
      for (const t of p.terminals ?? []) add(t, t.pos, {name: termName(t)});
      for (const s of p.spots ?? []) {
        if (s.kind === 'locker' && s.owner !== 'player') continue; // other people's are locked
        if (['machine', 'face', 'tap', 'bed', 'intake', 'stand', 'locker', 'gate'].includes(s.kind)) add(s, s.pos, {name: s.name ?? (s.kind === 'face' && s.good ? `Жила: ${m.good(s.good).short}` : POINT[s.kind][2]), good: s.good ?? null});
      }
      for (const pad of p.pads ?? []) add({...pad, kind: 'pad'}, pad.center, {name: pad.name ?? `Площадка ${pad.number}`, size: pad.size, number: pad.number});
      for (const q of more) add(q, q.pos, q.where ? {where: q.where} : {});
      if (T?.ready) for (const q of T.extra()) add(q, q.pos, q);
      // The same thing many times in one spot (a row of beds): one mark with a count.
      const merged = [], near = {bed: 12, face: 45, locker: 16, machine: 9, vend: 6};
      for (const it of out) {
        const twin = near[it.kind] && merged.find((x) => x.kind === it.kind && x.name === it.name && x.all.some((q) => Math.abs(q[1] - it.pos[1]) < 2.5 && Math.hypot(q[0] - it.pos[0], q[2] - it.pos[2]) < near[it.kind]));
        if (twin) { twin.count = (twin.count ?? 1) + 1; twin.all.push(it.pos); } else { it.all = [it.pos]; merged.push(it); }
      }
      merged.sort((a, b) => (RANK[a.kind] ?? 19) - (RANK[b.kind] ?? 19) || a.name.localeCompare(b.name, 'ru'));
      if (stamp) {
        for (const it of merged) { it.part = T.partOf(it.pos); it.room = it.where ?? T.roomAt(it.pos)?.name.replace(` · ${it.name}`, '') ?? null; }
        kept.set(id, {stamp, list: merged.slice()});
      }
      return merged;
    },
  };
}

/** The short name of a terminal: «Лифт · А1», «Ремонт», «Цех ремонта». */
export function termName(t) {
  const d = POINT[t.kind];
  if (t.kind === 'cargo') { const suf = String(t.name).split('·')[1]?.trim().replace(/^Площадка\s*/, 'пл. '); return suf ? `Лифт · ${suf}` : 'Лифт'; }
  if (t.kind === 'repair' && /цех/i.test(t.name)) return 'Цех ремонта';
  if (['contracts', 'shop', 'rent', 'refinery', 'bench', 'repair'].includes(t.kind)) return d[2];
  return t.name ?? d?.[2] ?? t.kind;
}
