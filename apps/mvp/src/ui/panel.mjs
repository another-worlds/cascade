// Screens of devices drawn on a canvas, with a cursor: a small immediate-mode
// kit shared by the terminals of the district (region/screens.mjs) and the
// wristband. A page is a function build(ui): it draws with the calls below,
// and every button registers itself as it is drawn, so what you see is what
// you can press. The cursor is the point of gaze on a terminal, or the
// mouse's point on the wristband's panel; both in canvas pixels.
//
// The page is written down and only what differs from the last time is painted
// and sent to the card (sheet.mjs).
//
// Sizes: at 1.3 m from a 1280 × 800 screen 1.28 m wide a canvas pixel is
// 0.54 of a frame pixel (1080 lines, 75°): 40 px letters read as 21 px.

import {createSheet} from './sheet.mjs';

export const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
export const COL = {
  bg: '#071218', panel: '#0c1c24', panel2: '#12303c', line: '#1f4452', text: '#eaf6ff', dim: '#93a9b3', faint: '#5d7480',
  cyan: '#4fd6ff', amber: '#ffb53d', green: '#5fe08a', red: '#ff6a5e', orange: '#e8752a', yellow: '#f2c230', violet: '#b47bff', hot: '#1b4a5a',
};

/**
 * A panel of w × h units. `scale`: canvas pixels per unit; `bg` null: the page
 * paints its own (see-through) glass; `font`: the family of its text.
 */
export function createPanel({w, h, bg = COL.bg, scale = 1, font = FONT}) {
  const sheet = createSheet(Math.round(w * scale), Math.round(h * scale)), {canvas} = sheet;
  let ctx = sheet.ctx;
  const scroll = new Map(); // list id → first pixel
  let hots = [];
  let hover = null, sel = null, lists = [];
  const inside = (r, p) => p && p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h;
  let clip = null;
  const fields = []; // the boxes text must stay in, the innermost last

  const ui = {
    canvas, ctx, w, h, COL, FONT: font,
    /** For the checks (tools/wrist-check.mjs): set to [] and every text is written down with its box. */
    audit: null,
    /** The cursor in canvas pixels, or null. */
    cursor: null,
    /** World seconds, for blinking and progress. */
    t: 0,
    get hover() { return hover; },
    get hots() { return hots; },
    /** Scroll a list so that the row [y, y + h] of its content is seen (called before the list is drawn). */
    reveal(id, y, hh, view) {
      const s = scroll.get(id) ?? 0;
      if (y < s) scroll.set(id, y); else if (y + hh > s + view) scroll.set(id, y + hh - view);
    },

    rect(x, y, ww, hh, color, r = 0) {
      ctx.fillStyle = color;
      if (r) { ctx.beginPath(); ctx.roundRect(x, y, ww, hh, r); ctx.fill(); } else ctx.fillRect(x, y, ww, hh);
    },
    frame(x, y, ww, hh, color = COL.line, lw = 2, r = 0) {
      ctx.strokeStyle = color; ctx.lineWidth = lw;
      ctx.beginPath(); if (r) ctx.roundRect(x, y, ww, hh, r); else ctx.rect(x, y, ww, hh); ctx.stroke();
    },
    line(pts, color = COL.line, lw = 2, dash = null) {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.setLineDash(dash ?? []);
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      ctx.setLineDash([]);
    },
    circle(x, y, r, color, fill = true, lw = 2) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke(); }
    },
    font(size, weight = 600) { ctx.font = `${weight} ${size}px ${font}`; },
    /** Run `fn` with a box its text must not leave (the checks read it). */
    field(x, y, ww, hh, fn) { fields.push([x, y, x + ww, y + hh]); fn(); fields.pop(); },
    measure(s, size, weight = 600) { ui.font(size, weight); return ctx.measureText(String(s)).width; },
    /** One line; cut with an ellipsis at `max` pixels. Returns its width. */
    /** `max`: the width it may take, longer texts end with …; `min`: the size it may shrink to before that. */
    text(s, x, y, size = 40, color = COL.text, {weight = 600, align = 'left', max = Infinity, min = size} = {}) {
      ui.font(size, weight);
      if (min < size) { const w = ctx.measureText(String(s ?? '')).width; if (w > max) { size = Math.max(min, size * max / w * 0.995); ui.font(size, weight); } }
      ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
      s = String(s ?? '');
      if (ctx.measureText(s).width > max) {
        while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
        s = s.trimEnd() + '…';
      }
      ctx.fillText(s, x, y);
      const tw = ctx.measureText(s).width;
      if (ui.audit) {
        const x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
        ui.audit.push({s, x0, x1: x0 + tw, y, size, color, weight, cut: s.endsWith('…'), field: fields[fields.length - 1] ?? [0, 0, w, h], clip: clip ? [clip.x, clip.y, clip.x + clip.w, clip.y + clip.h] : null});
      }
      return tw;
    },
    /** Text over several lines; returns the height used. */
    wrap(s, x, y, max, size = 40, color = COL.text, {weight = 500, lh = 1.28, lines = 99} = {}) {
      ui.font(size, weight);
      const words = String(s ?? '').split(/\s+/);
      let cur = '', n = 0;
      const put = (l) => { ui.text(l, x, y + n * size * lh, size, color, {weight}); n++; };
      for (const wd of words) {
        const next = cur ? cur + ' ' + wd : wd;
        if (ctx.measureText(next).width > max && cur) {
          if (n + 1 >= lines) { // more words than room: the line ends with a whole word
            while (cur.includes(' ') && ctx.measureText(cur + '…').width > max) cur = cur.slice(0, cur.lastIndexOf(' '));
            ui.text(cur.replace(/[\s,.;:·—–-]+$/, '') + '…', x, y + n * size * lh, size, color, {weight, max}); return (n + 1) * size * lh;
          }
          put(cur); ui.font(size, weight); cur = wd;
        } else cur = next;
      }
      if (cur) put(cur);
      return n * size * lh;
    },
    /** A bar from 0 to 1. */
    bar(x, y, ww, hh, k, color = COL.cyan, back = '#16262e') {
      ui.rect(x, y, ww, hh, back, Math.min(hh / 2, 6));
      const v = Math.max(0, Math.min(1, k || 0));
      if (v > 0.004) ui.rect(x, y, Math.max(hh / 2, ww * v), hh, color, Math.min(hh / 2, 6));
    },
    chip(s, x, y, color = COL.cyan, size = 30) {
      const tw = ui.measure(s, size, 700);
      ui.rect(x, y - size * 0.98, tw + size * 0.9, size * 1.36, color, 8);
      ui.text(s, x + size * 0.45, y, size, '#071218', {weight: 700});
      return tw + size * 0.9;
    },
    /** Register an area you can press; returns true while the cursor is on it. */
    hot(r) {
      if (clip && (r.y + r.h < clip.y || r.y > clip.y + clip.h)) return false;
      if (clip) r.clip = clip;
      hots.push(r);
      const on = inside(r, ui.cursor) && (!clip || inside(clip, ui.cursor));
      if (on) hover = r;
      return on || sel === r.id;
    },
    /**
     * A button or a row: {id?, x, y, w, h, text, sub?, right?, rightColor?, color?, accent?,
     * disabled?, on?, size?, align?, icon?, onPress}. Without onPress it is only drawn.
     */
    button(o) {
      const size = o.size ?? 40;
      const id = o.id ?? `${o.text}@${Math.round(o.x)},${Math.round(o.y)}`;
      const live = !!o.onPress && !o.disabled;
      const hotNow = live && ui.hot({id, x: o.x, y: o.y, w: o.w, h: o.h, onPress: o.onPress, hint: o.hint ?? o.text});
      ui.rect(o.x, o.y, o.w, o.h, hotNow ? COL.hot : o.on ? COL.panel2 : o.accent ? '#123744' : COL.panel, o.r ?? 8);
      if (o.on || hotNow) ui.rect(o.x, o.y + 6, 7, o.h - 12, o.accentColor ?? COL.cyan, 3);
      if (o.accent && !o.on) ui.frame(o.x + 1, o.y + 1, o.w - 2, o.h - 2, hotNow ? COL.cyan : '#28627a', 2, o.r ?? 8);
      const col = o.disabled || (!live && !o.color) ? COL.faint : o.color ?? (o.accent || o.on ? COL.cyan : COL.text);
      const pad = o.pad ?? 26;
      const rw = o.right ? ui.measure(o.right, size) + 24 : 0;
      const ty = o.sub ? o.y + o.h * 0.46 : o.y + o.h / 2 + size * 0.36;
      const x = o.align === 'center' ? o.x + o.w / 2 : o.x + pad + (o.icon ? size * 1.25 : 0);
      if (o.icon) o.icon(ctx, o.x + pad + size * 0.45, o.y + o.h / 2, size, col);
      ui.text(o.text, x, ty, size, col, {align: o.align ?? 'left', weight: 600, max: o.w - pad * 1.6 - rw - (o.icon ? size * 1.25 : 0)});
      if (o.sub) ui.text(o.sub, x, o.y + o.h * 0.84, Math.round(size * 0.76), COL.dim, {align: o.align ?? 'left', weight: 500, max: o.w - pad * 1.6 - rw});
      if (o.right) ui.text(o.right, o.x + o.w - pad * 0.8, o.y + o.h / 2 + size * 0.36, size, o.rightColor ?? (live ? COL.green : COL.dim), {align: 'right'});
      return hotNow;
    },
    /** Tabs in a row: items [{id, label}]; cur the open one. */
    tabs(x, y, ww, hh, items, cur, onPick, size = 36) {
      const k = ww / items.length;
      items.forEach((it, i) => {
        const on = it.id === cur;
        const hotNow = ui.hot({id: 'tab:' + it.id, x: x + i * k, y, w: k - 6, h: hh, onPress: () => onPick(it.id), hint: it.label});
        ui.rect(x + i * k, y, k - 6, hh, on ? COL.panel2 : hotNow ? COL.hot : COL.panel, 8);
        if (on) ui.rect(x + i * k + 10, y + hh - 6, k - 26, 6, COL.orange, 3);
        ui.text(it.label, x + i * k + (k - 6) / 2, y + hh / 2 + size * 0.34, size, on ? COL.text : hotNow ? COL.cyan : COL.dim, {align: 'center', max: k - 20});
      });
    },
    /**
     * A list that scrolls under the wheel: draw(row, x, y, w, h, i) for each
     * visible row of `rows`.
     */
    list(id, x, y, ww, hh, rows, rowH, draw) {
      const total = rows.length * rowH;
      const maxS = Math.max(0, total - hh);
      const s = Math.max(0, Math.min(maxS, scroll.get(id) ?? 0));
      scroll.set(id, s);
      lists.push({id, x, y, w: ww, h: hh, max: maxS, step: rowH});
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, ww, hh); ctx.clip();
      const was = clip;
      clip = {x, y, w: ww, h: hh};
      rows.forEach((r, i) => {
        const ry = y + i * rowH - s;
        if (ry + rowH < y || ry > y + hh) return;
        draw(r, x, ry, ww - (maxS > 0 ? 18 : 0), rowH, i);
      });
      clip = was;
      ctx.restore();
      if (maxS > 0) {
        ui.rect(x + ww - 10, y, 8, hh, 'rgba(140,205,228,0.08)', 4);
        const bh = Math.max(40, hh * hh / total);
        ui.rect(x + ww - 10, y + (hh - bh) * (s / maxS), 8, bh, 'rgba(140,205,228,0.42)', 4);
      }
      return s;
    },
    /**
     * A field that scrolls under the wheel with anything in it: draw(y) paints
     * content `total` units high from y on.
     */
    scroll(id, x, y, ww, hh, total, draw, step = 72) {
      const maxS = Math.max(0, total - hh);
      const s = Math.max(0, Math.min(maxS, scroll.get(id) ?? 0));
      scroll.set(id, s);
      lists.push({id, x, y, w: ww, h: hh, max: maxS, step});
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, ww, hh); ctx.clip();
      const was = clip;
      clip = {x, y, w: ww, h: hh};
      draw(y - s);
      clip = was;
      ctx.restore();
      if (maxS > 0) {
        ui.rect(x + ww - 8, y, 6, hh, 'rgba(140,205,228,0.10)', 3);
        const bh = Math.max(40, hh * hh / total);
        ui.rect(x + ww - 8, y + (hh - bh) * (s / maxS), 6, bh, 'rgba(140,205,228,0.45)', 3);
      }
      return s;
    },
    /** A slider: press sets it where the cursor is, the wheel moves it a step. */
    slider({id, x, y, w: ww, h: hh = 44, value, min = 0, max = 1, step = (max - min) / 20, onChange, color = COL.cyan, zone = null}) {
      const set = (v) => onChange?.(Math.max(min, Math.min(max, Math.round(v / step) * step)));
      const on = ui.hot({id, x, y, w: ww, h: hh, onPress: () => set(min + (max - min) * Math.max(0, Math.min(1, ((ui.cursor?.[0] ?? x) - x) / ww))), onWheel: (d) => set(value - d * step), hint: 'колесо — менять'});
      ui.rect(x, y + hh / 2 - 7, ww, 14, '#16262e', 7);
      if (zone) ui.rect(x + ww * (zone[0] - min) / (max - min), y + hh / 2 - 7, ww * (zone[1] - zone[0]) / (max - min), 14, '#1f6a3e', 4);
      const k = (value - min) / (max - min);
      ui.rect(x, y + hh / 2 - 7, ww * k, 14, color, 7);
      ui.circle(x + ww * k, y + hh / 2, on ? 19 : 15, on ? COL.text : color);
    },
  };

  function pass(build, cursor, t) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.textBaseline = 'alphabetic';
    ui.cursor = cursor; ui.t = t;
    hots = []; hover = null; lists = []; clip = null; fields.length = 0;
    if (ui.audit) ui.audit = [];
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
    build(ui);
    if (sel && !hots.some((r) => r.id === sel)) sel = null;
  }

  return {
    ui, canvas, w, h, stats: sheet.stats,
    /**
     * Draw one frame of a page with the cursor where it is. `lazy`: the buttons
     * are where the page says at once, the picture waits for paint().
     */
    draw(build, {cursor = null, t = 0, lazy = false} = {}) {
      sheet.begin();
      pass(build, cursor, t);
      sheet.end();
      if (!lazy) sheet.paint();
    },
    /** Paint what waits, about `ms` long; true when nothing waits. */
    paint: (ms) => sheet.paint(ms),
    get waits() { return sheet.waits; },
    /** What was painted since the last time goes to the card (into `tex`, a CanvasTexture of this canvas). */
    send: (renderer, tex) => sheet.send(renderer, tex),
    /** The mesh that shows it sends it by itself, right before it is drawn: a screen nobody sees costs no way to the card. */
    onto(mesh, tex, when = null) { mesh.onBeforeRender = (renderer) => { if (!when || when()) sheet.send(renderer, tex); }; },
    sleep: () => sheet.sleep(), wake: () => sheet.wake(),
    /** For the checks: the same page painted whole on a plain canvas; how many points differ. */
    compare(build, {cursor = null, t = 0, by} = {}) {
      this.draw(build, {cursor, t});
      const was = ctx;
      return sheet.compare((c) => { ctx = ui.ctx = c; try { pass(build, cursor, t); } finally { ctx = ui.ctx = was; } }, by);
    },
    get hover() { return hover; },
    get hots() { return hots; },
    /** The area under a point as last drawn (the topmost), without drawing again. */
    at(p) { for (let i = hots.length - 1; i >= 0; i--) if (inside(hots[i], p) && (!hots[i].clip || inside(hots[i].clip, p))) return hots[i]; return null; },
    /** Press what is under the cursor (or the arrows' choice). Returns the pressed area or null. */
    press() {
      const r = hover ?? hots.find((x) => x.id === sel);
      if (!r) return null;
      const res = r.onPress?.();
      return {hot: r, res};
    },
    /** The wheel: a slider under the cursor, else the list under it. */
    wheel(d) {
      if (hover?.onWheel) { hover.onWheel(d); return true; }
      const l = lists.find((x) => inside(x, ui.cursor)) ?? (lists.length === 1 ? lists[0] : null);
      if (!l || l.max <= 0) return false;
      scroll.set(l.id, Math.max(0, Math.min(l.max, (scroll.get(l.id) ?? 0) + d * l.step)));
      return true;
    },
    /** The arrows: the next pressable area up or down. */
    move(d) {
      if (!hots.length) return false;
      const i = hots.findIndex((r) => r.id === (hover?.id ?? sel));
      sel = hots[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + hots.length * 4) % hots.length].id;
      return true;
    },
    /** The middle of a pressable area whose id or hint starts with `name` (for the bots). */
    find(name) {
      const r = hots.find((x) => String(x.id) === name) ?? hots.find((x) => String(x.hint ?? '').startsWith(name)) ?? hots.find((x) => String(x.id).includes(name));
      if (!r) return null;
      // In a list: the middle of the part that is seen.
      const c = r.clip ?? r, x0 = Math.max(r.x, c.x), y0 = Math.max(r.y, c.y), x1 = Math.min(r.x + r.w, c.x + c.w), y1 = Math.min(r.y + r.h, c.y + c.h);
      return x1 - x0 > 1 && y1 - y0 > 1 ? [(x0 + x1) / 2, (y0 + y1) / 2] : null;
    },
    resetScroll(id) { if (id) scroll.delete(id); else scroll.clear(); },
  };
}
