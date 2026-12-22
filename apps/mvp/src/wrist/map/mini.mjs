// A small map inside a card: the ground round a point with its roads, nodes
// and buildings, for the home page, messages and tasks. It has its own still
// layer, so it never disturbs the big map's camera.
import {C, alpha, icon, nodeIcon, tone} from '../style.mjs';
import {createSurface} from './surface.mjs';

export function createMini({m, relief}) {
  const surface = createSurface({m, relief});

  /**
   * Draw it into `rect`. at: the middle, [x, z] of `base` ('district' or a
   * place off the moon); k: units per metre; me: {at, head}; mark: a point to
   * ring; dim: [left, right] darkness of the glass over it (0…1); shift: where
   * the middle stands in the rectangle (0…1).
   */
  return function mini(ui, rect, {base = 'district', at, k = 0.16, here = null, level = 0, feet = null, me = null, mark = null, dim = [0, 0], shift = [0.5, 0.5], radius = 14}) {
    const c = ui.ctx;
    const view = {base, cx: at[0] + rect.w * (0.5 - shift[0]) / k, cz: at[1] + rect.h * (0.5 - shift[1]) / k, k, rect};
    const px = (x, z) => [rect.x + rect.w / 2 + (x - view.cx) * k, rect.y + rect.h / 2 + (z - view.cz) * k];
    c.save();
    c.beginPath(); c.roundRect(rect.x, rect.y, rect.w, rect.h, radius); c.clip();
    surface.drawStill(ui, view, {layer: 'traffic', here, y: feet, level, settled: true, sharp: true, known: (m.data.roads ?? []).filter(m.roadKnown).length});
    if (base === 'district') {
      const r = m.route;
      if (r) {
        c.beginPath();
        let on = false;
        for (let i = r.at ?? 0; i < r.pts.length; i += 2) { const q = px(...r.pts[i]); if (on) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); on = true; }
        c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,10,14,0.7)'; c.lineWidth = 8; c.stroke(); c.strokeStyle = C.route; c.lineWidth = 4.5; c.stroke();
      }
      if (k < 0.7) for (const n of m.nodes()) {
        const [x, y] = px(...n.pos);
        if (x < rect.x - 20 || y < rect.y - 20 || x > rect.x + rect.w + 20 || y > rect.y + rect.h + 20) continue;
        ui.circle(x, y, 18, 'rgba(5,14,19,0.9)'); ui.circle(x, y, 18, n.status && n.status !== 'ok' ? tone(n.status) : C.cyan, false, 2);
        icon(c, nodeIcon(n), x, y, 24, C.text, 1.9);
      }
    }
    if (dim[0] || dim[1]) {
      const g = c.createLinearGradient(rect.x, 0, rect.x + rect.w, 0);
      g.addColorStop(0, `rgba(9,22,29,${dim[0]})`); g.addColorStop(0.48, `rgba(9,22,29,${dim[0] * 0.92 + dim[1] * 0.08})`); g.addColorStop(0.72, `rgba(9,22,29,${dim[0] * 0.3 + dim[1] * 0.7})`); g.addColorStop(1, `rgba(9,22,29,${dim[1]})`);
      c.fillStyle = g; c.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    if (mark) { const [x, y] = px(...mark); ui.circle(x, y, 24, alpha(C.route, 0.18)); ui.circle(x, y, 24, C.route, false, 3.5); ui.circle(x, y, 5, C.route); }
    if (me) {
      const [x, y] = px(...me.at), a = me.head ? Math.atan2(me.head[1], me.head[0]) : -Math.PI / 2, r = 13;
      const cone = c.createRadialGradient(x, y, 4, x, y, 74);
      cone.addColorStop(0, 'rgba(88,217,255,0.42)'); cone.addColorStop(1, 'rgba(88,217,255,0)');
      c.fillStyle = cone; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 74, a - 0.6, a + 0.6); c.closePath(); c.fill();
      c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
      c.beginPath(); c.moveTo(0, -r * 1.25); c.lineTo(r * 0.86, r * 0.92); c.lineTo(0, r * 0.42); c.lineTo(-r * 0.86, r * 0.92); c.closePath();
      c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(3,12,17,0.9)'; c.stroke(); c.fillStyle = C.cyan; c.fill(); c.restore();
    }
    c.restore();
  };
}
