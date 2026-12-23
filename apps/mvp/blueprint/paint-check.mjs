// Is the paint in order: node paint-check.mjs. Every mark on a floor is a job, so
// two marks never lie on each other, nothing that stands covers a word, and a way
// out ends on the axis of its door.
import {solve, drawing, BY_EYE} from './hangar.mjs';
import {buildHall, EXITS} from './hall.mjs';

const rectOf = (a, b) => [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])];
const over = (a, b, e = 0.004) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > e && h > e ? w * h : 0; };

/** Every strip and every word that lies on a floor. */
export function paintOf(S) {
  const out = [];
  for (const o of S.ops) {
    if (o[0] === 'box' && /^(mark_|hazard)/.test(o[3]) && Math.abs(o[2][1] - o[1][1]) < 0.004 && Math.max(o[1][1], o[2][1]) < 0.03) out.push({kind: 'line', mat: o[3], r: rectOf(o[1], o[2])});
    if (o[0] === 'ink' && o[3][1] === 1 && o[1][1] < 0.03) out.push({kind: 'ink', id: o[4], r: rectOf(o[1], o[2]), text: S.inks[o[4]].say ?? ''});
    if (o[0] === 'sheet' && /^mark_/.test(o[2])) { const p = o[1].flat(); if (p.every((q) => q[1] < 0.03)) out.push({kind: 'line', mat: o[2], arc: o[1], r: [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[2])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[2]))]}); }
  }
  return out;
}
/** What stands on the floor, by its footprint. */
const standing = (S) => S.ops.filter((o) => o[0] === 'box' && Math.min(o[1][1], o[2][1]) < 0.35 && Math.max(o[1][1], o[2][1]) > 0.05 && Math.max(o[1][1], o[2][1]) > 0).map((o) => ({mat: o[3], r: rectOf(o[1], o[2])}));

export function check(S) {
  const P = paintOf(S), T = standing(S), bad = [];
  const f = (r) => r.map((v) => v.toFixed(2)).join(' ');
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j]; if (a.arc && b.arc) continue;
    if (a.kind === 'line' && b.kind === 'line' && a.mat === b.mat) continue;
    if (over(a.r, b.r)) bad.push(`${a.kind} ${a.mat ?? a.text ?? a.id} [${f(a.r)}] × ${b.kind} ${b.mat ?? b.text ?? b.id} [${f(b.r)}]`);
  }
  // The number of a place is hidden by the thing it waits for; everything else must stay in sight.
  for (const a of P) if (a.kind === 'ink' && !a.text.startsWith('МЕСТО')) for (const t of T) if (over(a.r, t.r, 0.02)) { bad.push(`под вещью ${t.mat}: ${a.text || a.id} [${f(a.r)}] × [${f(t.r)}]`); break; }
  // A way out ends on the axis of its door: the green edges stand evenly on both sides of it.
  for (const e of EXITS) {
    const E = P.filter((p) => p.kind === 'line' && p.mat === 'mark_g' && p.r[3] - p.r[1] > 0.5 && Math.abs((p.r[0] + p.r[2]) / 2 - e.x) < 1.2 && p.r[1] < 4).map((p) => (p.r[0] + p.r[2]) / 2 - e.x), lo = Math.min(...E), hi = Math.max(...E);
    if (!E.length || Math.abs(lo + hi) > 0.01) bad.push(`путь к двери ${e.id} сдвинут на ${((lo + hi) / 2).toFixed(2)} м`);
  }
  return {n: P.length, bad};
}
if (process.argv[1]?.endsWith('paint-check.mjs')) for (const [name, at] of [['по чертежу', solve().at], ['на глаз', BY_EYE]]) {
  const {n, bad} = check(buildHall(drawing(at)));
  console.log(`${name}: меток ${n}, спорят ${bad.length}`); for (const b of bad) console.log('  ' + b); if (bad.length) process.exitCode = 1;
}
