// The numbers of the comparison: node audit.mjs. What the drawing says about the
// places it found and about the same places set by eye, and what one input moves.
import {solve, cost, way, drawing, BY_EYE, RED, SLOTS, TRIPS} from './hangar.mjs';
import {layout} from './yard.mjs';

const best = solve(), rows = [];
for (const [name, at] of [['по чертежу', best.at], ['на глаз', BY_EYE]]) {
  const c = cost(at), D = drawing(at);
  const long = Math.max(...D.flows.map((f) => f.metres)), unit = D.flows.filter((f) => f.kind === 'unit').reduce((s, f) => s + f.metres * f.n, 0);
  // Where the ways of two kinds cross: every crossing is a place where a cart waits for a person.
  const legs = D.flows.flatMap((f, k) => f.pts.slice(1).map((p, i) => ({k, kind: f.kind, a: f.pts[i], b: p})));
  let cross = 0;
  for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
    const p = legs[i], q = legs[j]; if (p.kind === q.kind) continue;
    const V = (l) => Math.abs(l.a[0] - l.b[0]) < 1e-6; if (V(p) === V(q)) continue;
    const v = V(p) ? p : q, h = V(p) ? q : p, x = v.a[0], z = h.a[1];
    if (x > Math.min(h.a[0], h.b[0]) + 0.05 && x < Math.max(h.a[0], h.b[0]) - 0.05 && z > Math.min(v.a[1], v.b[1]) + 0.05 && z < Math.max(v.a[1], v.b[1]) - 0.05) cross++;
  }
  rows.push({name, 'пешком, м': c.metres, 'с блоком в руках, м': unit, 'самый длинный путь, м': long, 'пересечений путей': cross, 'запрещённых соседств': c.bad.map((b) => b.join('+')).join(', ') || 'нет'});
}
console.table(rows);
console.log('расстановок:', best.looked, 'середина:', best.median, 'худшая:', best.worst, 'поездок за обслуживание:', TRIPS.reduce((s, t) => s + t[2], 0));
for (const w of ['core', 'middle', 'frontier']) for (const boxes of [60, 100, 160]) {
  const P = layout({boxes, world: w}), c = P.c;
  console.log(w, boxes, 'в сутки: площадка', Math.round(c.area), 'м², машин', c.machines, ', ворот', c.docks, ', полос', c.lanes, ', людей', c.people, ', столов', c.berths, ', глубина порта', P.end - 37, 'м');
}
