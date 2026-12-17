// usage: node check.js <metrics.json> [--regress shotsDir prefix goldenDir]
// The image test of critique ПВ-024 §4.13, rebuilt after the independent acceptance of 17 Dec:
// * weapon area is measured on the pixels of the final frame (frame with the weapon vs the same frame with it hidden),
//   not on a projected 3D box, which overstated it 2–3×;
// * the proof that the test catches v2 is running it on a real v2 capture (cap.js v2 ...), not comparing v3 to itself;
// * golden frames, if given, are a regression check only (v3 against an earlier v3) and are not counted as evidence.
const fs = require('fs'); const { PNG } = require('pngjs');
const a = process.argv.slice(2); const MF = a[0]; const M = JSON.parse(fs.readFileSync(MF, 'utf8'));
const res = []; const ok = (name, cond, val) => res.push([cond ? 'PASS' : 'FAIL', name, val]);
const L = k => M[k] && M[k].layout; const noOv = k => L(k) ? L(k).overlaps.length === 0 : false;
const C = k => M[k] && M[k].calls; const px = k => M[k] && M[k].pix;
const div = M.callsFrames || 2;
const pxs = k => px(k) ? px(k).rectPct + '% rect, ' + px(k).silPct + '% silhouette, ' + px(k).widthPct + '% width' : 'no weapon pixels';
ok('1 entry: draw calls ≤150', C('entry') && C('entry').calls / div <= 150, C('entry') && Math.round(C('entry').calls / div));
// a weapon that runs off the frame or under the left panel is not framed, whatever its rectangle
const whole = k => { const q = px(k), b = L(k) && L(k).rects && L(k).rects.bench; if (!q || !q.rect) return false; const [x0, y0, x1, y1] = q.rect; return x0 > 3 && y0 > 3 && x1 < 1596 && y1 < 896 && (!b || x0 >= b[2] - 12); };
const pxw = k => pxs(k) + (px(k) && !whole(k) ? ' · runs off the frame or under the panel' : '');
ok('2 pistol: weapon ≥30% of the frame (pixel rectangle), whole in view', px('pistol') && px('pistol').rectPct >= 30 && whole('pistol'), pxw('pistol'));
ok('2 carbine: weapon ≥30% of the frame (pixel rectangle), whole in view', px('carbine') && px('carbine').rectPct >= 30 && whole('carbine'), pxw('carbine'));
ok('2 laser carbine: weapon ≥30% of the frame (pixel rectangle), whole in view', px('laser') && px('laser').rectPct >= 30 && whole('laser'), pxw('laser'));
ok('2 cradle gun: weapon ≥30% of the frame (pixel rectangle), whole in view', px('ship') && px('ship').rectPct >= 30 && whole('ship'), pxw('ship'));
ok('4 bench: 3D view ≥75%, no panel overlaps (pistol, carbine, laser, cradle)', ['pistol', 'carbine', 'laser', 'ship'].every(k => L(k) && L(k).free3dPct >= 75 && noOv(k)), ['pistol', 'carbine', 'laser', 'ship'].map(k => L(k) ? L(k).free3dPct + '%' + (noOv(k) ? '' : ' ov') : '-').join(' '));
ok('4 lens: no overlaps, label and gauge inside the lens, 3D ≥75%', (() => { const l = L('torque'); if (!l) return false; const r = l.rects, lens = r.pipLens; const inside = k => !r[k] || (lens && r[k][0] >= lens[0] && r[k][2] <= lens[2] && r[k][1] >= lens[1] && r[k][3] <= lens[3]); return noOv('torque') && inside('#pipLens .lab') && inside('#gauge') && l.free3dPct >= 75; })(), L('torque') && L('torque').free3dPct + '% ' + L('torque').overlaps.join(';'));
ok('4 stand: no overlaps', M.range && noOv('range'), M.range && L('range') && L('range').overlaps.join(';'));
ok('3 proof: PiP variance ≥5× grey baseline (2725)', M.proofPip && M.proofPip.var >= 2725, M.proofPip && M.proofPip.var);
ok('5 form: weapon ≥30% darker than the mat', M.pistol && M.pistol.form && M.pistol.form.darkerPct >= 30, M.pistol && M.pistol.form && M.pistol.form.darkerPct);
// critique §4.7, as the second acceptance of 17 Dec reads it: the gap between neighbouring parts is at least the width of
// the smaller one, the housing counting as a part; measured on the final frame (each part rendered alone, gap between
// masks against the smaller mask's width = 2 × its largest inscribed radius) and in 3D (box gap against the thin side);
// numbers 1…N on screen, each beside its part (≤10% of a tag's disc lies on the weapon); the spread ≤70% of the frame.
for (const k of ['exploded_pistol', 'exploded_kcarbine', 'exploded_carbine']) { const x = M[k] && M[k].x, q = M[k] && M[k].pix, xp = M[k] && M[k].xp;
  const nums = x && x.numbers ? [...x.numbers].sort((a, b) => a - b) : [], seq = x && nums.length === x.parts && nums.every((n, i) => n === i + 1);
  // neighbours: each part with the part nearest to it on screen
  let nb = []; if (xp) { for (const pa of xp.parts) { const mine = xp.pairs.filter(r => r.a === pa.name || r.b === pa.name); if (mine.length) nb.push(mine.reduce((m, r) => r.gapPx < m.gapPx ? r : m)); } nb = [...new Set(nb)]; }
  const pxMin = nb.length ? nb.reduce((m, r) => r.ratio < m.ratio ? r : m) : null;
  const ax = x && Array.isArray(x.axis) ? x.axis : [], axMin = ax.length ? ax.reduce((m, r) => r.ratio < m.ratio ? r : m) : null;
  const cov = xp ? Math.max(...xp.tags.map(t => t.coverPct)) : null;
  ok('7 explode ' + k.slice(9) + ': neighbour gap ≥ smaller part width (pixels and 3D, housing included), numbers 1…N beside parts, spread ≤70%',
    x && xp && seq && pxMin && pxMin.ratio >= 1 && axMin && axMin.ratio >= 1 && cov <= 10 && x.tags.length === x.parts && x.tags.every(t => t[0] > 0 && t[0] < 1600 && t[1] > 0 && t[1] < 900) && q && q.rectPct <= 70,
    x && ('pixel neighbour gap min ×' + (pxMin ? pxMin.ratio + ' (' + pxMin.a + '–' + pxMin.b + ' ' + pxMin.gapPx + '/' + pxMin.widthPx + ' px, width ' + pxMin.widthMm + ' mm)' : '-') + ', 3D min ×' + (axMin ? axMin.ratio + ' (' + axMin.a + '–' + axMin.b + ' ' + axMin.gapMm + '/' + axMin.widthMm + ' mm)' : '-') + ', tag on weapon ≤' + cov + '%, numbers ' + (nums.join(',') || '-') + ' of ' + x.parts + ', spread ' + (q ? q.rectPct + '%' : '-'))); }
ok('11 hero after stamp: weapon ≥45% of the frame (pixel rectangle)', M.stamp && M.stamp.heroPix && M.stamp.heroPix.rectPct >= 45, M.stamp && M.stamp.heroPix ? M.stamp.heroPix.rectPct + '% rect, ' + M.stamp.heroPix.silPct + '% silhouette' : 'no hero frame');
ok('11 hero on a laser carbine starts', M.herolaser && M.herolaser.on && !M.herolaser.err, M.herolaser && JSON.stringify(M.herolaser));
ok('11 three stamps in a row: each hero shows within 3.2 s of real time', Array.isArray(M.hero3) && M.hero3.length === 3 && M.hero3.every(x => x != null && x <= 3200), M.hero3 ? M.hero3.map(x => x == null ? 'none' : x + ' ms').join(', ') : 'not run');
for (const k of ['pistol', 'carbine', 'laser', 'ship']) { const c = C(k);
  ok('12 ' + k + ': draw calls ≤200 idle and on a change at the bench', c && c.calls / div <= 200 && (c.callsOnChange == null ? false : c.callsOnChange <= 200), c && (Math.round(c.calls / div) + ' idle, ' + c.callsOnChange + ' on a change, ' + c.callsShadowRedraw + ' with every shadow forced')); }
ok('12 memory: 50 cable rebuilds and shots 100→200 grow geometries ≤10', M.mem && M.mem.cableGrowth <= 10 && M.mem.growth100to200 <= 10 && M.mem.rangeShots >= 200, M.mem && 'cables +' + M.mem.cableGrowth + ', shots 100→200 +' + M.mem.growth100to200 + ', first 200 shots +' + M.mem.shotsGrowth + ', shots ' + M.mem.rangeShots);
for (const r of res) console.log(r[0], '·', r[1], '·', r[2] === undefined ? '' : r[2]);
const fails = res.filter(r => r[0] === 'FAIL').length; console.log(fails ? `FAILED ${fails} of ${res.length}` : `ALL ${res.length} PASS`);
// regression only, not counted
const ri = a.indexOf('--regress'); if (ri >= 0) { const [SHOTS, PFX, GOLD] = a.slice(ri + 1);
  for (const f of fs.readdirSync(GOLD).filter(f => f.endsWith('.png'))) { const p = SHOTS + '/' + PFX + f; if (!fs.existsSync(p)) continue;
    const A = PNG.sync.read(fs.readFileSync(p)), B = PNG.sync.read(fs.readFileSync(GOLD + '/' + f)); if (A.width !== B.width) continue;
    let s = 0, n = 0; for (let i = 0; i < A.data.length; i += 16) { s += Math.abs(.2126 * (A.data[i] - B.data[i]) + .7152 * (A.data[i + 1] - B.data[i + 1]) + .0722 * (A.data[i + 2] - B.data[i + 2])); n++; }
    console.log('regress (not counted) ·', f, '· mean |Δluma|', (s / n).toFixed(2)); } }
process.exit(fails ? 1 : 0);
