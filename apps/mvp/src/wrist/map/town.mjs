// What a place without roads (the city, a station) is on the map: its parts
// (the port, a quarter, the tier of the home: levels that lie apart), the
// blocks of its model, its line with the trains, the points one goes to and
// the names of its rooms. All of it is read from the place's data, so a
// rebuilt place gives another map by itself; the few words the data has no
// room for stand in WORDS and ROOMS, and nothing breaks when one is gone.
import {createWalk} from './walk.mjs';

/** The short name of a place on the tabs, where its own is too long, and the order of the tabs. */
const WORDS = {city: 'Город', station: 'Станция', belt_station: 'Пояс'};
/** What a named room is for, by the words of its name: [what is looked for, kind (surface.mjs POINT)]. */
const ROOMS = [
  [/лапш|столов|кафе|буфет|закусоч|(^|\s)бар(\s|$)/i, 'eat'], [/лавка|киоск|рынок/i, 'stall'], [/аркада|клуб/i, 'fun'], [/смотров/i, 'view'], [/капсул|жилой ряд|каюты|ночлеж|гостиниц/i, 'sleep'],
];
/** The floors of such rooms: an eating place is warm, a hangar is dark. */
const TINT = {eat: '#a88a48', stall: '#a88a48', fun: '#8571a6', view: '#58b2c2', sleep: '#6479ad', hangar: '#2f6a80'};
/** Solids that are not blocks of the model: what stands inside, thin things, what hangs over a floor. */
const SOFT = new Set(['thing', 'floor', 'lining', 'door', 'railing', 'roof', 'glass', 'rack', 'mast', 'stairs', 'step', 'curb', 'column', 'pipe', 'service']);
/** Parts of a place: floors of one height closer than this, m. */
const APART = 45, LEVEL = 3;
/** Parts whose plans are closer than this lie one over the other, m. */
const STACK = 120;
/** The wall that is left of a block that would hide a room one looks at; a hull that rooms lie in is cut under their floors, m. */
const WALL = 1.2, HULL = -1.6;
/** The picture of a part's floor: the most points across it; how many to a canvas unit at the closest look at the model. */
const TEX = 2048, FINE = 1.45;

const gap = (a, b) => Math.max(0, Math.max(a.x0 - b.x1, b.x0 - a.x1), Math.max(a.z0 - b.z1, b.z0 - a.z1));

export function createTown({id, place: p, name = p.name, line = () => null, vend = () => []}) {
  const walk = createWalk({place: p, line});
  let parts = [], boxes = [], order = [], rail = [], names = [], points = null, job = null, done = false, broken = false;
  const extent = {x0: 0, z0: 0, x1: 0, z1: 0};

  // ---------------------------------------------------------------- the parts
  function split() {
    const lit = walk.sheets.filter((L) => L.count > 6).map((L) => ({L, y: L.y, x0: L.x0, z0: L.z0, x1: L.x0 + L.w * walk.CELL, z1: L.z0 + L.h * walk.CELL}));
    let groups = [];
    for (const s of lit) {
      const mine = groups.filter((g) => g.some((o) => Math.abs(o.y - s.y) < LEVEL && gap(o, s) < APART));
      groups = groups.filter((g) => !mine.includes(g)); groups.push([...mine.flat(), s]);
    }
    parts = groups.map((g) => {
      const big = g.reduce((a, b) => (b.L.count > a.L.count ? b : a));
      return {y: big.y, x0: Math.min(...g.map((s) => s.x0)), z0: Math.min(...g.map((s) => s.z0)), x1: Math.max(...g.map((s) => s.x1)), z1: Math.max(...g.map((s) => s.z1)), sheets: g.map((s) => s.L), cells: g.reduce((n, s) => n + s.L.count, 0)};
    });
    if (!parts.length) parts = [{y: p.walk?.y ?? 0, x0: -60, z0: -60, x1: 60, z1: 60, sheets: [], cells: 0}];
    const has = (q, pos, e = 6) => Math.abs(pos[1] - q.y) < LEVEL + 1 && pos[0] > q.x0 - e && pos[0] < q.x1 + e && pos[2] > q.z0 - e && pos[2] < q.z1 + e;
    const A = line(), H = p.home;
    for (const q of parts) {
      q.pads = (p.pads ?? []).filter((o) => has(q, o.center)).length;
      q.stops = (A?.line.stops ?? []).filter((o) => has(q, o.origin));
      q.home = !!H && H.fy !== undefined && has(q, [(H.door.min[0] + H.door.max[0]) / 2, H.fy, (H.door.min[2] + H.door.max[2]) / 2]);
    }
    // The part with the pads is what the levels are counted from: one comes there first.
    parts.sort((a, b) => b.pads - a.pads || b.cells - a.cells);
    parts.forEach((q, i) => {
      const room = (p.rooms ?? []).filter((r) => r.name && has(q, [(r.min[0] + r.max[0]) / 2, r.min[1], (r.min[2] + r.max[2]) / 2], 0)).sort((a, b) => (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]) - (a.max[0] - a.min[0]) * (a.max[2] - a.min[2]))[0];
      q.i = i; q.id = `part:${i}`; q.main = i === 0; q.rise = Math.round(q.y - parts[0].y);
      q.name = parts.length === 1 ? name : q.home ? 'Ваш дом' : q.pads ? 'Порт' : q.stops[0]?.name ?? room?.name ?? `Уровень ${i + 1}`;
      q.icon = q.home ? 'home' : q.pads ? 'ship' : q.stops.length ? 'train' : 'pin';
      q.fitK = Math.min(690 / (q.x1 - q.x0 + 16), 540 / (q.z1 - q.z0 + 16)); // the zoom that shows all of it, and the one from which it is a flat plan, canvas units a metre
      q.flatK = Math.max(2.9, Math.min(9, q.fitK * 1.6));
    });
  }
  /** The part a point [x, y, z] is in: by its level first, then the nearest. */
  function partOf(pos) {
    let best = parts[0] ?? null, bd = Infinity;
    for (const q of parts) {
      const d = Math.hypot(Math.max(q.x0 - pos[0], 0, pos[0] - q.x1), Math.max(q.z0 - pos[2], 0, pos[2] - q.z1)) + Math.abs(pos[1] - q.y) * 4;
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // ---------------------------------------------------------------- the blocks of the model
  function blocks() {
    const level = (y) => parts.some((q) => Math.abs(q.y - y) < 0.35);
    for (const s of p.solids ?? []) {
      const w = s.max[0] - s.min[0], h = s.max[1] - s.min[1], d = s.max[2] - s.min[2];
      if (SOFT.has(s.kind) || Math.max(w, d) < 1.5 || Math.min(w, d) < 0.3 || h < 0.4) continue;
      // A deck's top lies a little under the floor that is painted over it.
      boxes.push({x0: s.min[0], y0: s.min[1], z0: s.min[2], x1: s.max[0], y1: level(s.max[1]) ? s.max[1] - 0.7 : s.max[1], z1: s.max[2], hollow: !!s.far});
    }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const b of [...boxes, ...parts]) { x0 = Math.min(x0, b.x0); z0 = Math.min(z0, b.z0); x1 = Math.max(x1, b.x1); z1 = Math.max(z1, b.z1); }
    Object.assign(extent, {x0, z0, x1, z1});
    const A = line();
    if (A) { const L = A.line, n = Math.ceil(L.length / 16); rail = Array.from({length: n + 1}, (_, i) => { const q = L.pose(L.length * i / n).p; return [q[0], q[2], q[1]]; }); }
  }
  /** What each block stands on: the lower one that carries the most of it. What is cut away takes along what stood on it. */
  function* stack() {
    order = boxes.map((b, i) => i).sort((a, b) => boxes[a].y0 - boxes[b].y0);
    for (let n = 0; n < order.length; n++) {
      const b = boxes[order[n]];
      let most = 0;
      b.on = -1;
      for (let m = 0; m < n; m++) {
        const o = boxes[order[m]], w = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0), d = Math.min(b.z1, o.z1) - Math.max(b.z0, o.z0);
        if (w > 0 && d > 0 && w * d > most && o.y0 < b.y0 - 0.5 && o.y1 > b.y0 - 1.5) { most = w * d; b.on = order[m]; }
      }
      if (!(n % 40)) yield;
    }
  }
  /** Where one can walk in a part, as sums over its cells: `has(x0, z0, x1, z1)` tells in one look whether there is such ground in a rectangle. */
  function* sums(q) {
    const C = walk.CELL, w = Math.ceil((q.x1 - q.x0) / C) + 1, h = Math.ceil((q.z1 - q.z0) / C) + 1, W = w + 1, N = new Uint32Array(W * (h + 1));
    for (const L of q.sheets) {
      const i0 = Math.round((L.x0 - q.x0) / C) + 1, j0 = Math.round((L.z0 - q.z0) / C) + 1;
      for (let j = 0; j < L.h; j++) { for (let i = 0; i < L.w; i++) if (walk.lit(L, i, j)) N[(j0 + j) * W + i0 + i] = 1; if (!(j % 40)) yield; }
    }
    for (let j = 1; j <= h; j++) for (let i = 1, row = 0; i <= w; i++) { row += N[j * W + i]; N[j * W + i] = N[(j - 1) * W + i] + row; }
    q.has = (x0, z0, x1, z1) => { // the cells whose middles lie in it
      const a = Math.max(0, Math.ceil((x0 - q.x0) / C - 0.5)), b = Math.min(w, Math.floor((x1 - q.x0) / C + 0.5)), c = Math.max(0, Math.ceil((z0 - q.z0) / C - 0.5)), d = Math.min(h, Math.floor((z1 - q.z0) / C + 0.5));
      return a < b && c < d && N[d * W + b] - N[c * W + b] - N[d * W + a] + N[c * W + a] > 0;
    };
    yield;
  }
  /**
   * How high each block stands for an eye at [x, z, y] that looks at a part:
   * all of it, or as much as hides no ground one can walk there, low walls at
   * least. So the houses behind a street stand and those before it are cut.
   * What lies elsewhere and what hangs over the part is kept in sight too;
   * what is under it is not. `roof`: nothing stands higher than this.
   */
  function cuts(focus, [ex, ez, ey], roof, out) {
    const near = parts.filter((q) => q.has && ey > q.y + 1 && (q === focus || gap(q, focus) > 260 || q.y > focus.y + LEVEL));
    for (const i of order) {
      const b = boxes[i], on = boxes[b.on];
      let cap = b.y1 < roof ? b.y1 + 1 : roof;
      for (const q of near) {
        const H = ey - q.y, wall = b.hollow ? HULL : WALL, top = Math.min(cap, b.y1) - q.y;
        if (top <= Math.max(0, wall)) continue;
        // What a block hides of a floor is its own plan drawn away from the eye, the larger the higher the block is.
        const low = Math.max(0, b.y0 - q.y), high = Math.min(top, H * 0.9), hides = (h0, h1) => {
          const m = H / (H - h0), n = H / (H - h1);
          return q.has(ex + (b.x0 - ex) * (b.x0 > ex ? m : n), ez + (b.z0 - ez) * (b.z0 > ez ? m : n), ex + (b.x1 - ex) * (b.x1 > ex ? n : m), ez + (b.z1 - ez) * (b.z1 > ez ? n : m));
        };
        if (low >= high) { cap = Math.min(cap, q.y + high); continue; }
        if (!hides(low, high)) { if (high < top) cap = q.y + high; continue; }
        let free = low;
        for (let step = (high - low) / 2; step > 0.4; step /= 2) if (!hides(free, free + step)) free += step;
        cap = Math.min(cap, q.y + (free > low ? Math.max(free, wall) : wall));
      }
      if (on && Math.min(on.y1, out[b.on]) < b.y0 - 1.5) cap = b.y0 - 1;
      out[i] = cap;
    }
    return out;
  }

  // ---------------------------------------------------------------- the floor of a part as a picture
  /** Its canvas and where it lies: the floors with a light rim along every wall, only what one can walk to. */
  function* paint(q) {
    const e = 2, x0 = q.x0 - e, z0 = q.z0 - e, w = q.x1 - q.x0 + e * 2, h = q.z1 - q.z0 + e * 2, k = Math.min(10, q.flatK * FINE, TEX / Math.max(w, h));
    const make = () => { const cv = document.createElement('canvas'); cv.width = Math.max(4, Math.round(w * k)); cv.height = Math.max(4, Math.round(h * k)); const c = cv.getContext('2d', {willReadFrequently: true}); c.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); return [cv, c]; };
    const [A, a] = make(), [B, b] = make(), rim = Math.max(0.28, 1.6 / k);
    const near = (s) => s.max[0] > x0 && s.min[0] < x0 + w && s.max[2] > z0 && s.min[2] < z0 + h;
    const walls = (p.solids ?? []).filter((s) => !s.far && !['stairs', 'step'].includes(s.kind) && near(s) && s.min[1] < q.y + 1.78 && s.max[1] > q.y + 0.37);
    a.fillStyle = '#c4f2ff'; b.fillStyle = '#4c9ab1';
    for (const L of q.sheets) for (const r of L.rects) for (const c of [a, b]) c.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
    yield;
    // Rooms by what they are for: an eating place is warm, a hangar is dark.
    for (const r of p.rooms ?? []) { const t = tint(r); if (t && Math.abs(r.min[1] - q.y) < 1.5) { b.fillStyle = t; b.fillRect(r.min[0], r.min[2], r.max[0] - r.min[0], r.max[2] - r.min[2]); } }
    let n = 0;
    for (const s of walls) {
      const thin = s.kind === 'thing' || s.kind === 'rack' ? 0.12 : rim;
      a.clearRect(s.min[0], s.min[2], s.max[0] - s.min[0], s.max[2] - s.min[2]); b.clearRect(s.min[0] - thin, s.min[2] - thin, s.max[0] - s.min[0] + thin * 2, s.max[2] - s.min[2] + thin * 2);
      if (!(++n % 40)) yield;
    }
    yield;
    // Only what the feet reach: the cells, a little wider.
    const mask = document.createElement('canvas'); mask.width = A.width; mask.height = A.height;
    const c = mask.getContext('2d', {willReadFrequently: true}), C = walk.CELL;
    c.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); c.fillStyle = '#fff';
    for (const L of q.sheets) for (let j = 0; j < L.h; j++) {
      for (let i = 0; i < L.w; i++) { if (!walk.lit(L, i, j)) continue; const s = i; while (i + 1 < L.w && walk.lit(L, i + 1, j)) i++; c.fillRect(L.x0 + s * C - 0.7, L.z0 + j * C - 0.7, (i - s + 1) * C + 1.4, C + 1.4); }
      if (!(j % 12)) yield;
    }
    yield;
    a.setTransform(1, 0, 0, 1, 0, 0); b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-over'; a.drawImage(B, 0, 0); yield;
    a.globalCompositeOperation = 'destination-in'; a.drawImage(mask, 0, 0); a.globalCompositeOperation = 'source-over';
    A.version = 1;
    q.plate = {canvas: A, x0, z0, w, h, k};
  }
  const kindOf = (r) => ROOMS.find(([re]) => re.test(r.name ?? ''))?.[1] ?? null;
  const tint = (r) => TINT[r.kind === 'hangar' ? 'hangar' : kindOf(r)] ?? null;

  function* build() {
    while (!walk.step(1.4)) yield;
    split(); yield;
    blocks(); yield;
    yield* stack();
    for (const q of parts) { yield* sums(q); yield* paint(q); }
    done = true;
  }

  // ---------------------------------------------------------------- the points and the names
  const roomAt = (pos, e = 0.4) => (p.rooms ?? []).filter((r) => r.name && pos[0] > r.min[0] - e && pos[0] < r.max[0] + e && pos[1] > r.min[1] - 1 && pos[1] < r.max[1] + 0.5 && pos[2] > r.min[2] - e && pos[2] < r.max[2] + e)
    .sort((a, b) => (a.max[0] - a.min[0]) * (a.max[2] - a.min[2]) - (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]))[0] ?? null;
  /** What the data's own points (terminals, pads) leave out: home, stops, lifts, eating places, a view, the machines. */
  function extra() {
    const out = [], A = line(), H = p.home;
    if (H?.door) out.push({id: 'home', kind: 'home', name: 'Ваша квартира', pos: [(H.door.min[0] + H.door.max[0]) / 2, H.fy ?? H.door.min[1], (H.door.min[2] + H.door.max[2]) / 2]});
    walk.anchors.filter((a) => a.kind === 'stop').forEach((a) => {
      const q = A.line.stops[a.link], twin = A.line.stops.some((o) => o !== q && o.name === q.name);
      out.push({id: `stop:${q.id ?? a.link}`, kind: 'stop', name: twin && q.short?.includes('·') ? q.short : q.name, stop: a.link, pos: a.at.slice()});
    });
    for (const a of walk.anchors) if (a.kind === 'lift') out.push({id: `lift:${a.link}:${a.end}`, kind: 'lift', name: a.name ? `Лифт · ${a.name.split('·')[0].trim()}` : 'Лифт', pos: a.at.slice(), link: a.link, end: a.end});
    const seen = new Set();
    for (const r of p.rooms ?? []) {
      const kind = r.name ? kindOf(r) : null;
      if (!kind || seen.has(r.name)) continue;
      const pos = walk.middle(r.min, r.max);
      if (pos) { seen.add(r.name); out.push({id: `room:${r.id ?? r.name}`, kind, name: r.name, pos}); }
    }
    for (const q of vend()) if (q.place === id) out.push({id: `vend:${q.n}`, kind: 'vend', name: q.name ?? 'Автомат', pos: (q.feet ?? q.pos).slice()});
    return out;
  }
  /** Names for the rooms and passages that no point stands for: what is written on the floor itself. */
  function labels() {
    const taken = new Set((points ?? []).map((q) => q.name));
    return (p.rooms ?? []).filter((r) => r.name && !taken.has(r.name)).map((r) => ({name: r.name, x: (r.min[0] + r.max[0]) / 2, z: (r.min[2] + r.max[2]) / 2, y: r.min[1], w: r.max[0] - r.min[0], h: r.max[2] - r.min[2], part: partOf([(r.min[0] + r.max[0]) / 2, r.min[1], (r.min[2] + r.max[2]) / 2])}));
  }

  return {
    id, place: p, name, tab: WORDS[id] ?? name, walk, line, extent,
    get ready() { return done; },
    /** The data was not what this module can read: the place keeps its flat plan. */
    get broken() { return broken; },
    get parts() { return parts; }, get main() { return parts[0] ?? null; }, get boxes() { return boxes; }, get rail() { return rail; },
    /** Prepare a little; true when all of it is ready. */
    step(ms) {
      if (done || broken) return done;
      const end = performance.now() + ms;
      try { job ??= build(); while (!job.next().done) if (performance.now() > end) break; } catch (e) { broken = true; console.error(`the map of «${id}» could not be made`, e); }
      return done;
    },
    partOf, cuts, extra, roomAt, tint,
    /** The part one looks at to see another: one that hangs over the main part (or under it) is seen together with it. */
    root: (q) => (q !== parts[0] && gap(q, parts[0]) < STACK ? parts[0] : q),
    /** Rooms' names on the floor, without those a point already carries. */
    names(list) { if (points !== list) { points = list; names = labels(); } return names; },
    /** The ground round it: its height and the clefts in it, or null in space. */
    ground: p.flatten ? {y: p.flatten.height ?? 0, r: p.flatten.radius ?? 1000, clefts: (p.river ?? []).flatMap((r) => r.points.slice(1).map((b, i) => [...r.points[i], ...b, r.width / 2]))} : null,
    /** The trains now: [{at: [x, z, y], to: name of the next stop, eta, stands}]. */
    trains(t) {
      const A = line();
      if (!A) return [];
      return Array.from({length: A.data.trains}, (_, i) => {
        const o = A.line.at(t, i), q = A.line.pose(o.s), n = o.stop >= 0 ? {i: o.stop, m: 0} : A.line.next(o.s);
        return {no: i, at: [q.p[0], q.p[2], q.p[1]], way: [q.f[0], q.f[2], q.f[1]], stop: o.stop, next: A.line.stops[n.i], eta: o.stop >= 0 ? 0 : A.line.eta(t, i, n.i)};
      });
    },
  };
}

/**
 * All the places without roads, each prepared a little a frame, the one the
 * reader is in first. A module of the page that puts something of its own into
 * a place tells the map about it: `mapPoints: () => [{id, place, kind, name,
 * pos, where?}]` on its part of the region (kinds: surface.mjs POINT; `where`:
 * the second line, when the room there has no name).
 */
export function createTowns({m, view}) {
  const all = new Map(), named = Object.keys(WORDS), turn = (id) => named.indexOf(id) + 1 || 99;
  for (const [id, f] of Object.entries(m.g.frames).sort((a, b) => turn(a[0]) - turn(b[0]))) {
    const p = m.places[id];
    if (f.kind !== 'place' || !p?.floors?.length || m.xz(f.origin)) continue; // over the moon's district there are roads
    all.set(id, createTown({id, place: p, name: m.placeName(id), line: () => view.built[id]?.anchors?.line ?? null, vend: () => m.R?.vending?.list ?? []}));
  }
  return {
    get: (id) => all.get(id) ?? null,
    get ids() { return [...all.keys()]; },
    /** What the parts of the page put into a place (region/index.mjs). */
    more: (id) => (m.R?.parts ?? []).flatMap((q) => (typeof q?.mapPoints === 'function' ? q.mapPoints() : q?.mapPoints) ?? []).filter((q) => q.place === id),
  };
}
