// What the network's screens share: the nodes and goods by their ids, the way
// between two nodes along the roads, the best places to sell, and a few
// pieces drawn on the canvas kit (ui/panel.mjs). Numbers come from the core's
// answer (`region_state().net`); only the ways are counted here, once.
import {COL} from '../../ui/panel.mjs';
import {icon, goodIcon, nodeIcon, groups, credits, dist as metres, span, clock, plural, cap1} from '../../wrist/style.mjs';

export {COL, icon, goodIcon, nodeIcon, groups, credits, metres, span, clock, plural, cap1};

/** 1 ящик, 3 ящика, 6 ящиков. */
export const crates = (n) => `${n} ${plural(n, 'ящик', 'ящика', 'ящиков')}`;
export const DANGER = ['тихая дорога', 'обычная дорога', 'бывают засады', 'опасная дорога'];
export const DANGER_COL = [COL.green, COL.dim, COL.amber, COL.red];
const STATUS = {ok: ['Работает', COL.green], short: ['Нехватка', COL.amber], stopped: ['Стоит', COL.red], captured: ['Захвачен', COL.red]};

export function createKit(R) {
  const {data} = R;
  const nodes = new Map((data.nodes ?? []).map((n) => [n.id, n]));
  const subs = new Map((data.subplaces ?? []).map((s) => [s.id, s]));

  const K = {
    node: (id) => nodes.get(id) ?? null,
    short: (id) => nodes.get(id)?.short ?? id,
    good: (id) => data.goods[id] ?? {name: id, short: id, base: 1, unit_kg: 0, color: '#8ba3af'},
    org: (id) => data.orgs?.[id] ?? {name: id ?? '', short: id ?? '', color: '#8ba3af'},
    /** The node a place belongs to (a hostel's board is the settlement's). */
    nodeAt: (place) => (data.nodes ?? []).find((n) => n.place === place) ?? nodes.get(subs.get(place)?.node) ?? null,
    live: (id) => R.st.net?.nodes?.[id] ?? null,
    status: (id) => STATUS[K.live(id)?.status] ?? ['Нет связи', COL.dim],
    truckName: (id) => (String(id).startsWith('tr') ? `Грузовик ${String(id).slice(2)}` : String(id)),
    dockName: (id) => `Док ${String(id ?? '').replace('dock_', '')}`,
  };

  // ---- ways: the shortest road between two nodes, its worst danger
  const roads = (data.roads ?? []).filter((r) => !r.hidden);
  const ways = new Map();
  K.way = (a, b) => {
    const key = `${a}>${b}`;
    if (ways.has(key)) return ways.get(key);
    const far = new Map([[a, {len: 0, danger: 0}]]), open = new Set([a]);
    while (open.size) {
      let at = null;
      for (const x of open) if (at === null || far.get(x).len < far.get(at).len) at = x;
      open.delete(at);
      if (at === b) break;
      for (const r of roads) {
        const to = r.a === at ? r.b : r.b === at ? r.a : null;
        if (!to) continue;
        const len = far.get(at).len + r.len;
        if (len < (far.get(to)?.len ?? Infinity)) { far.set(to, {len, danger: Math.max(far.get(at).danger, r.danger ?? 0)}); open.add(to); }
      }
    }
    const w = far.get(b) ?? null;
    ways.set(key, w);
    return w;
  };
  /** Who pays the most for a good: [{id, buy, gain, len, danger, k}], the best first. */
  K.buyers = (good, from) => {
    const here = K.live(from)?.price?.[good] ?? K.good(good).base, out = [];
    for (const [id, s] of Object.entries(R.st.net?.nodes ?? {})) {
      const buy = s.buy?.[good], cap = s.cap?.[good];
      if (id === from || !s.known || s.status === 'captured' || !(buy > 0) || cap - (s.stock?.[good] ?? 0) < 1) continue;
      const w = K.way(from, id);
      if (!w) continue;
      out.push({id, buy, gain: buy - here, len: w.len, danger: w.danger, k: (s.stock?.[good] ?? 0) / cap});
    }
    return out.sort((x, y) => y.buy - x.buy || x.len - y.len);
  };

  // ---- pieces of a screen
  /** A price with its sign against the usual one: ▼ cheaper, ▲ dearer. */
  K.price = (ui, p, base, x, y, size, {buying = false, align = 'right'} = {}) => {
    const k = p / Math.max(1, base) - 1, flat = Math.abs(k) < 0.06;
    const col = flat ? COL.text : (k < 0) === !buying ? COL.green : COL.amber;
    const s = `${groups(p)} кр`;
    ui.text(s, x, y, size, col, {align, weight: 700});
    return {col, sign: flat ? '' : k < 0 ? '▼' : '▲', k, w: ui.measure(s, size, 700)};
  };
  /** A stock bar with its numbers. */
  K.stock = (ui, have, cap, x, y, w, h = 14, size = 30) => {
    const k = cap ? have / cap : 0, col = k < 0.15 ? COL.red : k < 0.4 ? COL.amber : COL.green;
    ui.bar(x, y - h, w, h, k, col);
    return ui.text(`${Math.floor(have + 1e-6)} из ${Math.round(cap)}`, x + w + 16, y + 2, size, col === COL.green ? COL.dim : col, {weight: 600});
  };
  /** A button of two lines: what, and under it the money. */
  K.tile = (ui, {id, x, y, w, h = 100, top, low, lowColor = COL.green, disabled = false, hint, onPress}) => {
    const hot = !disabled && ui.hot({id, x, y, w, h, onPress, hint: hint ?? top});
    ui.rect(x, y, w, h, disabled ? COL.panel : hot ? COL.hot : '#123744', 10);
    if (!disabled) ui.frame(x + 1, y + 1, w - 2, h - 2, hot ? COL.cyan : '#28627a', 2, 10);
    ui.text(top, x + w / 2, y + h * 0.42, 34, disabled ? COL.faint : COL.text, {align: 'center', weight: 600, max: w - 20});
    ui.text(low, x + w / 2, y + h * 0.84, 38, disabled ? COL.faint : lowColor, {align: 'center', weight: 700, max: w - 20});
  };
  /** Goods with numbers in a row: «3 руда · 0,3 вода»; returns the width. */
  K.goodsRow = (ui, map, x, y, size = 32, per = 1) => {
    let cx = x;
    for (const [id, n] of Object.entries(map ?? {})) {
      const G = K.good(id);
      icon(ui.ctx, goodIcon(id), cx + size * 0.5, y - size * 0.34, size * 1.05, G.color, 2);
      cx += size * 1.15;
      const v = Math.round(n * per * 100) / 100;
      cx += ui.text(`${String(v).replace('.', ',')} ${G.short}`, cx, y, size, COL.text, {weight: 600}) + size * 0.7;
    }
    return cx - x;
  };
  /** Text cut into lines of a width (for heights known before drawing). */
  K.lines = (ui, s, max, size, weight = 500) => {
    ui.font(size, weight);
    let n = 1, cur = '';
    for (const w of String(s ?? '').split(/\s+/)) {
      const next = cur ? `${cur} ${w}` : w;
      if (ui.ctx.measureText(next).width > max && cur) { n++; cur = w; } else cur = next;
    }
    return n;
  };
  return K;
}
