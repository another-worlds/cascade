// The laptop's screen: the code of the machine, what the program asks the
// eyes, the two probes, the share of every cause and why, the next move. Its
// buttons are pressed with the dot; everything it says comes from the core
// (region/diag.rs). `show(x)` draws it anew only when the words change.
import {plate, FONT} from '../forge/kit.mjs';

export const W = 1200, H = 800;
const TONE = {bad: ['#46201b', '#ff9d8f'], warn: ['#3a2f12', '#ffd08a'], ok: ['#0f3a26', '#62e08a'], calm: ['#12333f', '#8fe6ff']};
const INK = '#eaf6ff', DIM = '#a9c8d4', LINE = '#28505e';

export function createScreen(w, h) {
  const p = plate(w, h, W, H);
  p.mesh.userData.noCast = true;
  let buttons = [], said = null;
  const text = (c, s, x, y, px, col, {max = 1e9, align = 'left', min = 30, weight = 700} = {}) => {
    c.font = `${weight} ${px}px ${FONT}`;
    while (c.measureText(s).width > max && px > min) c.font = `${weight} ${--px}px ${FONT}`;
    c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
  };
  const box = (c, x, y, bw, bh, fill, line = null, r = 16) => { c.beginPath(); c.roundRect(x, y, bw, bh, r); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = 5; c.strokeStyle = line; c.stroke(); } };
  const button = (c, b, hot) => { buttons.push(b); box(c, b.x, b.y, b.w, b.h, b.on ? '#1f6f8c' : hot ? '#1b4a5c' : '#0f2c38', hot ? '#8fe6ff' : b.on ? '#8fe6ff' : LINE); text(c, b.name, b.x + b.w / 2, b.y + b.h / 2 + 15, 44, INK, {align: 'center', max: b.w - 24}); };

  /**
   * `x`: {tone, code, sign, health, ask: {text, answers, eye}, gauges: [{key, letter, name, unit, norm, value, note}],
   * advice: [{name, share, why}], head, say, tip: a second line under it | null, swap: price | null, hot: the button under the dot}.
   */
  function show(x) {
    said = x;
    p.draw(JSON.stringify(x), (c) => {
      buttons = [];
      const [back, tint] = TONE[x.tone ?? 'calm'];
      c.fillStyle = '#06141a'; c.fillRect(0, 0, W, H); c.fillStyle = back; c.fillRect(0, 0, W, 112);
      let X = 30;
      if (x.code) { text(c, x.code, X, 80, 74, tint); X += c.measureText(x.code).width + 34; }
      text(c, x.sign ?? '', X, 76, 54, INK, {max: W - X - (x.health == null ? 30 : 220)});
      if (x.health != null) text(c, `${x.health} %`, W - 30, 78, 62, tint, {align: 'right'});
      if (x.ask) {
        text(c, x.ask.text, 30, 196, 46, DIM, {max: 340});
        x.ask.answers.forEach((a, i) => button(c, {id: `answer:${a.id}`, name: a.name, x: 388 + i * 268, y: 134, w: 254, h: 94, on: x.ask.eye === a.id}, x.hot === `answer:${a.id}`));
      }
      (x.gauges ?? []).forEach((q, i) => {
        const X0 = 24 + i * 584, off = q.value != null && q.value !== q.norm, col = q.value == null ? '#4a7080' : off ? '#ff8a7a' : '#5fe08a';
        box(c, X0, 248, 568, 124, '#0c1f28', q.value == null ? LINE : col);
        text(c, q.letter, X0 + 22, 334, 72, i ? '#6fc3ff' : '#f2c230'); text(c, q.name, X0 + 92, 298, 42, DIM, {max: 210}); text(c, `норма ${q.norm}`, X0 + 92, 348, 38, DIM, {max: 210});
        text(c, q.value == null ? q.note ?? '—' : `${q.value}`, X0 + 424, 338, q.value == null && q.note ? 40 : 80, col, {align: 'right', max: 126}); text(c, q.unit, X0 + 544, 336, 38, DIM, {align: 'right', max: 112});
      });
      (x.advice ?? []).forEach((a, i) => {
        const y = 392 + i * 94, first = i === 0;
        box(c, 24, y, W - 48, 84, first ? '#10303c' : '#0a1c24', first ? tint : null, 12);
        c.fillStyle = first ? '#1f6f8c' : '#173540'; c.beginPath(); c.roundRect(30, y + 6, Math.max(12, (W - 60) * a.share / 100), 72, 8); c.fill();
        text(c, `${a.share} %`, 176, y + 58, 50, INK, {align: 'right'}); text(c, a.name, 200, y + 57, 44, INK, {max: 440}); text(c, a.why ?? '', W - 42, y + 55, 36, first ? '#cfe9f2' : DIM, {align: 'right', max: 510, weight: 600});
      });
      if (x.head) x.head.forEach((s, i) => text(c, s, 30, 200 + i * 66, 48, i ? DIM : INK, {max: W - 60}));
      const wide = x.swap ? W - 420 : W;
      c.fillStyle = '#0a2630'; c.fillRect(0, 690, W, 110); c.fillStyle = tint; c.fillRect(0, 690, 14, 110);
      if (!x.tip) text(c, x.say ?? '', 40, 762, 52, tint, {max: wide - 70});
      else { text(c, x.say ?? '', 40, 740, 44, tint, {max: wide - 70}); text(c, x.tip, 40, 786, 36, INK, {max: wide - 70, min: 24}); }
      if (x.swap) button(c, {id: 'swap', name: `Новый целиком · ${x.swap} кр`, x: W - 404, y: 702, w: 388, h: 86}, x.hot === 'swap');
    });
  }
  return {mesh: p.mesh, show, get buttons() { return buttons; },
    /** What it says now, for the bots. */
    get said() { return said; }, hit: (x, y) => buttons.find((b) => x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8) ?? null, free() { p.mesh.removeFromParent(); p.mesh.material.map.dispose(); p.mesh.material.dispose(); p.mesh.geometry.dispose(); }};
}
