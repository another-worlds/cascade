// MapView: the wristband's map (Alex, 2026-12-22, item 5), one component for
// every scale. It draws in layers from plain data and never reads world state
// itself; nav.mjs feeds it the place, the body, the ship and the target.
//
// Scales:
// - 'place' (now): a top-down plan of the place the body is in, drawn from
//   the place data the core also reads (crates/cascade-core/data/mvp-places.json):
//   walk floors and rooms, solids at walking height as outlines, the river,
//   pads and hangars, every terminal with its pictogram and name, the ship
//   when it stands here, the player's position and heading, and the target
//   the guide signs lead to. The list beside the plan picks a point.
// - 'space' (stub): today the old schematic of the system. Later it becomes
//   the Star Map Alex asked for: the planet, the moon, the stations and the
//   quantum beacons at the current zoom, interactive objects of that scale
//   lit, and a quantum target chosen here (it would call the same `items` /
//   `draw` with scale 'space' and a `space` layer set; the core's
//   `beacons()` already has the positions). Nothing in the place layers needs
//   to change for that.
//
// Text sizes: the wristband canvas is 720 × 480 and one canvas pixel lands
// near 0.6 px of a 1920 × 1080 frame, so the smallest text here (30 px) is
// about 18 px and the list (32–34 px) 19–21 px.

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
export const SCALES = ['place', 'space'];
const KIND_NAME = {contracts: 'Контракты', shop: 'Магазин', rent: 'Аренда', refinery: 'Переработка', bench: 'Верстак', repair: 'Ремонт', cargo: 'Лифт', dispatch: 'Диспетчер'};
const ACCENT = {cargo: '#f2c230', pad: '#b9c6cc', ship: '#5fe08a', reset: '#ffb53d'};

/** The short name of a terminal on the map: «Лифт · А1», «Ремонт», «Цех ремонта». */
export function itemName(t) {
  if (t.kind === 'cargo') { const suf = String(t.name).split('·')[1]?.trim(); return suf ? `Лифт · ${suf}` : 'Лифт'; }
  if (t.kind === 'repair' && /цех/i.test(t.name)) return 'Цех ремонта';
  return KIND_NAME[t.kind] ?? t.name;
}

export function createMapView({places}) {
  let scale = 'place';
  const base = new Map(); // place id → {canvas, view}

  /** Pickable points of a place: terminals, pads and hangars. */
  function items(placeId) {
    const p = places[placeId];
    if (!p) return [];
    const out = [];
    for (const t of p.terminals ?? []) out.push({id: t.id, kind: t.kind, name: itemName(t), pos: t.pos.slice()});
    for (const pad of p.pads ?? []) out.push({id: pad.id, kind: 'pad', name: pad.name, pos: pad.center.slice(), size: pad.size.slice(), number: pad.number});
    // Order: terminals by kind (work first), then pads.
    const rank = {contracts: 0, refinery: 1, bench: 2, repair: 3, shop: 4, rent: 5, cargo: 6, pad: 7};
    out.sort((a, b) => (rank[a.kind] ?? 9) - (rank[b.kind] ?? 9) || a.name.localeCompare(b.name, 'ru'));
    return out;
  }

  /**
   * The plan's view, metres → pixels in `rect`: it frames the points that
   * matter now (you, the chosen point, the target) with a margin, at least
   * 110 m across, so a hall reads as a hall and a far dock still fits.
   */
  function viewOf(rect, pts) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    const m = 25;
    x0 -= m; x1 += m; z0 -= m; z1 += m;
    const w = Math.max(110, x1 - x0), h = Math.max(110 * rect.h / rect.w, z1 - z0);
    const k = Math.min(rect.w / w, rect.h / h);
    // The centre moves in steps of 8 px, so the cached layer serves while you walk.
    const q = 8 / k;
    const cx = Math.round((x0 + x1) / 2 / q) * q, cz = Math.round((z0 + z1) / 2 / q) * q;
    return {k, cx, cz, rect, key: `${k.toFixed(4)}:${cx.toFixed(1)}:${cz.toFixed(1)}`,
      // Map up is −z of the place frame (the city's north), right is +x.
      px: (x, z) => [rect.x + rect.w / 2 + (x - cx) * k, rect.y + rect.h / 2 + (z - cz) * k]};
  }

  /** The static layer of a place in a view (floors, rooms, solids, river, pads), cached. */
  function baseLayer(placeId, v) {
    const rect = v.rect;
    const key = `${placeId}:${rect.w}x${rect.h}:${v.key}`;
    if (base.has(key)) return base.get(key);
    if (base.size > 24) base.clear();
    const p = places[placeId];
    const cv = document.createElement('canvas');
    cv.width = rect.w; cv.height = rect.h;
    const g = cv.getContext('2d');
    g.translate(-rect.x, -rect.y);
    g.fillStyle = '#071014'; g.fillRect(rect.x, rect.y, rect.w, rect.h);
    const rectOf = (a, b) => { const [ax, ay] = v.px(a[0], a[1]); const [bx, by] = v.px(b[0], b[1]); return [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)]; };
    const outside = (x, y, w, h) => x > rect.x + rect.w || y > rect.y + rect.h || x + w < rect.x || y + h < rect.y;
    // The rifts (city): wide dark lines, nothing to stand on there.
    for (const r of p.river ?? []) {
      g.strokeStyle = '#020608'; g.lineWidth = Math.max(4, r.width * v.k); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      r.points.forEach(([x, z], i) => { const [px, py] = v.px(x, z); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
      g.stroke();
    }
    // Walk floors and rooms: filled.
    const yWalk = (p.walk?.y ?? p.floors?.[0]?.y ?? 0);
    g.fillStyle = '#16262d';
    for (const f of p.floors ?? []) { const [x, y, w, h] = rectOf(f.min, f.max); g.fillRect(x, y, w, h); }
    g.fillStyle = '#1b2d35';
    for (const r of p.rooms ?? []) { const [x, y, w, h] = rectOf([r.min[0], r.min[2]], [r.max[0], r.max[2]]); g.fillRect(x, y, w, h); }
    // Solids at walking height: outlines (big masses ships must not fly through too).
    g.strokeStyle = '#3d5a66'; g.lineWidth = 2;
    for (const s of p.solids ?? []) {
      if (s.min[1] > yWalk + 2.5 || s.max[1] < yWalk + 0.4) continue;
      if (s.kind === 'railing' || s.kind === 'step' || s.kind === 'bank' || s.kind === 'quay' || s.kind === 'dome') continue;
      const [x, y, w, h] = rectOf([s.min[0], s.min[2]], [s.max[0], s.max[2]]);
      if (outside(x, y, w, h)) continue;
      if (w < 1.5 && h < 1.5) continue;
      g.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
    }
    // Hangars: a frame with the gate side open.
    g.strokeStyle = '#7f939b'; g.lineWidth = 3;
    for (const hg of p.hangars ?? []) {
      const [cx, , cz] = hg.center, [w, d] = hg.size;
      const [x, y, ww, hh] = rectOf([cx - w / 2, cz - d / 2], [cx + w / 2, cz + d / 2]);
      g.strokeRect(x, y, ww, hh);
    }
    // Pads: a light frame and the painted number.
    for (const pad of p.pads ?? []) {
      const [x, y, w, h] = rectOf([pad.center[0] - pad.size[0] / 2, pad.center[2] - pad.size[1] / 2], [pad.center[0] + pad.size[0] / 2, pad.center[2] + pad.size[1] / 2]);
      g.fillStyle = 'rgba(185,198,204,0.10)'; g.fillRect(x, y, w, h);
      g.strokeStyle = '#b9c6cc'; g.lineWidth = 2; g.setLineDash([6, 5]); g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.setLineDash([]);
      g.font = `700 30px ${FONT}`; g.fillStyle = '#b9c6cc'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pad.number ?? '', x + w / 2, y + h / 2);
    }
    const res = {canvas: cv};
    base.set(key, res);
    return res;
  }

  /**
   * Draw the map into `g` (the wristband's canvas). `state` for 'place':
   * {place, placeName, player: {pos, yaw}, ship: {pos, yaw}|null, list, sel,
   * target: {id}|null, footer}; for 'space': the schematic's data.
   */
  function draw(g, W, H, state, t) {
    if (scale === 'space' || !state?.place) { drawSpaceSchematic(g, W, H, state?.space ?? {}, t); return; }
    const top = 66, plan = {x: 8, y: top, w: 436, h: H - top - 56};
    const list0 = state.list ?? [];
    const pts = [state.player?.pos, list0[state.sel]?.pos, state.target?.pos].filter(Boolean);
    const v0 = viewOf(plan, pts.length ? pts : list0.filter((i) => i.pos).map((i) => i.pos));
    g.drawImage(baseLayer(state.place, v0).canvas, plan.x, plan.y);
    const px = (x, z) => v0.px(x, z);
    g.save();
    g.beginPath(); g.rect(plan.x, plan.y, plan.w, plan.h); g.clip();
    const list = state.list ?? [];
    // Terminals: pictograms on accent squares.
    for (const it of list) {
      if (it.kind === 'pad' || it.kind === 'reset' || it.kind === 'ship') continue;
      const [x, y] = px(it.pos[0], it.pos[2]);
      g.fillStyle = it.kind === 'cargo' ? '#f2c230' : '#e8752a';
      g.beginPath(); g.roundRect(x - 13, y - 13, 26, 26, 5); g.fill();
      drawIcon(g, it.kind, x, y, 20, '#15191d');
    }
    // The ship, where it stands.
    if (state.ship) {
      const [x, y] = px(state.ship.pos[0], state.ship.pos[2]);
      g.save(); g.translate(x, y); g.rotate(state.ship.yaw);
      const s = Math.max(10, 18 * v0.k);
      g.fillStyle = '#5fe08a';
      g.beginPath(); g.moveTo(0, -s / 2); g.lineTo(s * 0.28, s / 2); g.lineTo(-s * 0.28, s / 2); g.closePath(); g.fill();
      g.restore();
    }
    // The target: a cyan ring and a dashed line from you.
    const tgt = state.target ? list.find((i) => i.id === state.target.id) ?? state.target : null;
    if (tgt?.pos) {
      const [x, y] = px(tgt.pos[0], tgt.pos[2]);
      if (state.player) {
        const [a, b] = px(state.player.pos[0], state.player.pos[2]);
        g.strokeStyle = 'rgba(79,214,255,0.8)'; g.lineWidth = 3; g.setLineDash([8, 7]);
        g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      }
      g.strokeStyle = '#4fd6ff'; g.lineWidth = 4;
      g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.stroke();
    }
    // The selection: a white ring.
    const sel = list[state.sel];
    if (sel?.pos) {
      const [x, y] = px(sel.pos[0], sel.pos[2]);
      g.strokeStyle = '#eef3f6'; g.lineWidth = 3;
      g.strokeRect(x - 19, y - 19, 38, 38);
    }
    // You: an arrow along your heading.
    if (state.player) {
      const [x, y] = px(state.player.pos[0], state.player.pos[2]);
      g.save(); g.translate(x, y); g.rotate(state.player.yaw);
      g.fillStyle = '#4fd6ff'; g.strokeStyle = '#05090b'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath(); g.stroke(); g.fill();
      g.restore();
    }
    g.restore();
    g.strokeStyle = '#24363e'; g.lineWidth = 2; g.strokeRect(plan.x, plan.y, plan.w, plan.h);

    // The list: the place's name, then the points around the selection.
    const lx = plan.x + plan.w + 12, lw = W - lx - 8;
    g.font = `700 30px ${FONT}`;
    let pn = state.placeName ?? '';
    while (pn.length > 1 && g.measureText(pn).width > lw - 8) pn = pn.slice(0, -2) + '…';
    t(pn, lx, top + 32, 30, '#7f939b', 700);
    const rows = 7, rh = 44, y0 = top + 46;
    const first = Math.max(0, Math.min(state.sel - 3, list.length - rows));
    for (let i = first; i < Math.min(list.length, first + rows); i++) {
      const it = list[i], y = y0 + (i - first) * rh;
      const on = i === state.sel, isT = state.target?.id === it.id;
      if (on) { g.fillStyle = '#16323c'; g.fillRect(lx, y, lw, rh - 4); g.fillStyle = '#4fd6ff'; g.fillRect(lx, y, 5, rh - 4); }
      const col = it.kind === 'reset' ? '#ffb53d' : isT ? '#4fd6ff' : on ? '#eef3f6' : '#b9c6cc';
      if (it.kind !== 'reset') {
        g.fillStyle = ACCENT[it.kind] ?? '#e8752a';
        if (it.kind === 'pad') { g.strokeStyle = '#b9c6cc'; g.lineWidth = 2; g.strokeRect(lx + 12, y + 8, 24, 24); }
        else { g.beginPath(); g.roundRect(lx + 12, y + 8, 24, 24, 4); g.fill(); drawIcon(g, it.kind, lx + 24, y + 20, 18, '#15191d'); }
      }
      g.font = `600 32px ${FONT}`;
      let s = (isT ? '◎ ' : '') + it.name;
      const max = lw - 52;
      while (s.length > 1 && g.measureText(s).width > max) s = s.slice(0, -2) + '…';
      t(s, lx + 46, y + 31, 32, col, 600);
    }
    // Footer: the selected point and what E does.
    g.fillStyle = '#24363e'; g.fillRect(0, H - 50, W, 2);
    t(state.footer ?? '', 16, H - 14, 30, '#4fd6ff', 700);
  }

  return {
    get scale() { return scale; },
    /** 'place' (a plan of the place) or 'space' (stub: the system schematic for now). */
    setScale(s) { scale = SCALES.includes(s) ? s : 'place'; },
    items, draw,
  };
}

/** The pictograms of the kit (the same as on the kiosks' signs), small. */
export function drawIcon(g, kind, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color; g.fillStyle = color;
  g.lineWidth = Math.max(2, s * 0.11); g.lineJoin = 'round'; g.lineCap = 'round';
  const r = s / 2;
  if (kind === 'cargo') { g.strokeRect(-r * 0.8, -r * 0.65, r * 1.6, r * 1.3); g.beginPath(); g.moveTo(-r * 0.8, -r * 0.65); g.lineTo(r * 0.8, r * 0.65); g.moveTo(r * 0.8, -r * 0.65); g.lineTo(-r * 0.8, r * 0.65); g.stroke(); }
  else if (kind === 'contracts') { g.strokeRect(-r * 0.65, -r * 0.85, r * 1.3, r * 1.7); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-r * 0.35, -r * 0.4 + i * r * 0.4); g.lineTo(r * 0.35, -r * 0.4 + i * r * 0.4); g.stroke(); } }
  else if (kind === 'shop') { g.strokeRect(-r * 0.7, -r * 0.35, r * 1.4, r * 1.15); g.beginPath(); g.arc(0, -r * 0.35, r * 0.35, Math.PI, 0); g.stroke(); }
  else if (kind === 'rent') { g.beginPath(); g.arc(-r * 0.35, 0, r * 0.3, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(-r * 0.05, 0); g.lineTo(r * 0.8, 0); g.moveTo(r * 0.55, 0); g.lineTo(r * 0.55, r * 0.3); g.stroke(); }
  else if (kind === 'repair') { g.rotate(-Math.PI / 4); g.fillRect(-r * 0.14, -r * 0.2, r * 0.28, r * 1.05); g.beginPath(); g.arc(0, -r * 0.45, r * 0.38, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'refinery') { g.beginPath(); g.arc(0, 0, r * 0.75, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, r * 0.1, r * 0.3, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'bench') { g.fillRect(-r * 0.8, r * 0.35, r * 1.6, r * 0.25); g.fillRect(-r * 0.6, -r * 0.4, r * 0.3, r * 0.8); g.fillRect(r * 0.3, -r * 0.4, r * 0.3, r * 0.8); }
  else { g.beginPath(); g.arc(0, 0, r * 0.4, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

/**
 * The 'space' scale for now: the planet, its station, the moon with the
 * belt, the belt station and the settlement, and you; a schematic not to
 * scale (the wristband's old «Карта» page, kept as the stub of the Star Map).
 */
export function drawSpaceSchematic(g, W, H, m, t) {
  const top = 70, h = H - top - 8;
  const px = 150, py = top + h * 0.62, pr = 46; // planet
  const mx = 520, my = top + h * 0.46, mr = 30; // moon
  g.strokeStyle = '#24363e'; g.lineWidth = 3; g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(px, py); g.lineTo(mx, my); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(185,198,204,0.45)'; g.lineWidth = 10;
  g.beginPath(); g.ellipse(mx, my, 118, 56, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#2f6f8f'; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8c9298'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  const pts = {
    city: [px, py - pr + 4], station: [px, py - pr - 52], moon_ny: [mx - mr - 14, my],
    belt_station: [mx - 70, my + 46], settlement: [mx + 10, my + mr - 6], ambush: [mx - 160, my + 20],
  };
  const names = {city: 'Город', station: 'Главная ст.', belt_station: 'Поясная ст.', settlement: 'Купол'};
  for (const [id, [x, y]] of Object.entries(pts)) {
    if (id === 'moon_ny') continue;
    if (id === 'ambush') {
      if (!m.ambushKnown) continue;
      g.strokeStyle = '#ff4b4b'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.stroke();
      t('засада', x, y + 42, 30, '#ff4b4b', 600, 'center');
      continue;
    }
    g.fillStyle = '#5fe08a'; g.fillRect(x - 7, y - 7, 14, 14);
    const right = id === 'station' || id === 'settlement';
    t(names[id], x + (right ? 16 : -16), y + (id === 'belt_station' ? 36 : 10), 30, '#b9c6cc', 600, right ? 'left' : 'right');
  }
  let you = pts[m.near] ?? null;
  if (m.travel && m.from && m.to && pts[m.from] && pts[m.to]) {
    const a = pts[m.from], b = pts[m.to], k = m.travel;
    you = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  } else if (m.near === 'space' && Number.isFinite(m.k)) {
    you = [px + (mx - px) * m.k, py + (my - py) * m.k];
  }
  if (you) {
    g.fillStyle = '#4fd6ff';
    g.beginPath(); g.moveTo(you[0], you[1] - 14); g.lineTo(you[0] + 11, you[1] + 9); g.lineTo(you[0] - 11, you[1] + 9); g.closePath(); g.fill();
  }
  t(m.label ?? '', 24, H - 22, 32, '#4fd6ff', 700);
}
