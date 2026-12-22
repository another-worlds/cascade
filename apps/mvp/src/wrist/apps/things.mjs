// «Вещи»: the body with what hangs on it, the pack by volume and mass, and
// what the chosen thing can do now. Every action goes to the core with the
// eyes as its executor (`thing_…`); a refusal is shown in the core's words.
import {C, T, icon, thingIcon, alpha, kg, litres, dist as fmt, plural} from '../style.mjs';
import {dist} from '../../game/math.mjs';

const SLOT = {hand: 'В руке', hands: 'В руках', sling: 'На ремне', hip: 'На бедре', back: 'На спине', belt: 'Пояс', pack: 'Рюкзак'};
/** What «применить» is called for a class of things. */
const USE = {drink: 'Выпить', food: 'Съесть', med: 'Уколоть', air: 'Подключить', ammo: 'Перезарядить'};

export function createThingsApp(X) {
  const {m} = X;
  let sel = null;

  const spec = (t) => m.data.things?.[t?.kind] ?? {};
  const all = (p) => [['hand', p.hand], ['hands', p.hands], ['sling', p.sling], ['hip', p.hip], ['back', p.back], ...(p.belt ?? []).map((t, i) => [`belt${i}`, t]), ...((p.back?.items ?? []).map((t) => [`pack:${t.id}`, t]))].filter(([, t]) => t);
  function note(t) {
    const s = spec(t);
    if (Number.isFinite(t.ml_max ?? s.ml) && (t.ml_max ?? s.ml) > 0) return `${Math.round(t.ml ?? 0)} из ${t.ml_max ?? s.ml} мл`;
    if (Number.isFinite(t.charge)) return `заряд ${Math.round(t.charge)}`;
    if (t.good) return m.good(t.good).name;
    if (Number.isFinite(t.quality)) return `качество ${Math.round(t.quality)}`;
    return kg(t.g ?? s.g ?? 0);
  }

  /** The suit from the front, drawn with a few smooth shapes. */
  function figure(ui, cx, y, h) {
    const c = ui.ctx, k = h / 700;
    c.save(); c.translate(cx, y); c.scale(k, k);
    const p = new Path2D();
    p.roundRect(-46, 0, 92, 104, 40);                               // helmet
    const body = new Path2D('M-84 122C-60 108 60 108 84 122C100 134 104 158 100 190L88 330C86 352 60 360 0 360C-60 360 -86 352 -88 330L-100 190C-104 158 -100 134 -84 122Z');
    const legs = new Path2D('M-84 372C-60 380 60 380 84 372L78 520L70 676C68 690 24 690 22 676L10 470L-10 470L-22 676C-24 690 -68 690 -70 676L-78 520Z');
    const arms = new Path2D('M-104 138C-126 146 -136 176 -142 214L-160 340C-164 362 -132 370 -126 350L-104 240ZM104 138C126 146 136 176 142 214L160 340C164 362 132 370 126 350L104 240Z');
    const g = c.createLinearGradient(-120, 0, 140, 700);
    g.addColorStop(0, 'rgba(120,205,232,0.30)'); g.addColorStop(1, 'rgba(120,205,232,0.07)');
    c.fillStyle = g; c.strokeStyle = 'rgba(140,215,240,0.55)'; c.lineWidth = 2.6; c.lineJoin = 'round';
    for (const q of [arms, legs, body, p]) { c.fill(q); c.stroke(q); }
    c.fillStyle = 'rgba(88,217,255,0.30)'; c.beginPath(); c.roundRect(-33, 26, 66, 42, 18); c.fill(); c.strokeStyle = C.cyan; c.lineWidth = 2.2; c.stroke();
    c.strokeStyle = 'rgba(140,215,240,0.40)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-88, 334); c.lineTo(88, 334); c.moveTo(-86, 362); c.lineTo(86, 362); c.moveTo(0, 124); c.lineTo(0, 330); c.stroke();
    c.restore();
  }

  function slot(ui, x, y, w, id, name, t, at) {
    const h = 86, on = sel === id && t;
    const hv = t && ui.hot({id: `slot:${id}`, x, y, w, h, onPress: () => { sel = on ? null : id; X.sfx('select'); X.dirty(); }, hint: t.name});
    if (at) ui.line([[at[0], at[1]], [x > at[0] ? x : x + w, y + h / 2]], on ? C.cyanLine : C.line, 1.6);
    ui.rect(x, y, w, h, on ? C.cyanSoft : hv ? C.card2 : C.card, 12); ui.frame(x, y, w, h, on ? C.cyan : t ? C.cyanLine : C.hair, on ? 2.4 : 1.5, 12);
    if (t) icon(ui.ctx, thingIcon(t.class ?? spec(t).class), x + 38, y + h / 2, 40, on ? C.cyan : C.text, 1.8); else ui.circle(x + 38, y + h / 2, 12, C.faint, false, 2);
    ui.field(x, y, w, h, () => {
      ui.text(name, x + 72, y + 35, T.xs, C.dim, {weight: 500, max: w - 84});
      ui.text(t ? t.name ?? spec(t).name : 'пусто', x + 72, y + 70, T.xs, t ? C.text : C.faint, {weight: t ? 600 : 500, max: w - 84});
    });
  }

  function actions(id, t, p) {
    const out = [], cls = t.class ?? spec(t).class;
    const act = (kind, extra = {}) => () => { const r = X.act(kind, {thing: t.id, ...extra}); if (r?.ok) sel = null; };
    const inHand = id === 'hand' || id === 'hands';
    if (!inHand) out.push(['Взять в руку', act('thing_draw'), !USE[cls]]);
    if (USE[cls]) out.push([USE[cls], () => { if (!inHand) { const d = X.act('thing_draw', {thing: t.id}); if (!d?.ok) return; } X.act('thing_use', {thing: t.id}); }, true]);
    if (inHand && id === 'hand') out.push(['Убрать', act('thing_stow'), !USE[cls]]);
    out.push(['Положить', act('thing_drop'), false]);
    void p;
    return out;
  }

  function near(p) {
    const eye = m.game.eyeWorld(), out = [];
    for (const [id, f] of Object.entries(m.g.frames)) for (const s of m.places[id]?.spots ?? []) {
      if (s.kind !== 'locker' && s.kind !== 'shelf') continue;
      const d = dist(f.toSys(s.pos), eye);
      if (d < 60) out.push({name: s.name ?? (s.kind === 'locker' ? 'Шкафчик' : 'Полка'), icon: 'lock', d, n: (p.lockers?.[`${id}/${s.id}`] ?? []).length});
    }
    for (const t of p.world ?? []) if (t.pos && (t.cap ?? spec(t).cap)) out.push({name: t.name, icon: 'cargo', d: dist(t.pos, eye), n: (t.items ?? []).length});
    return out.sort((a, b) => a.d - b.d).slice(0, 3);
  }

  return {
    id: 'things', title: 'Вещи', icon: 'things',
    open() { X.dirty(); },
    draw(ui, b) {
      const p = m.person();
      if (!p.has || !p.belt) {
        X.card(ui, {x: b.x, y: b.y, w: b.w, h: 190});
        ui.text('Скафандр не отвечает', b.x + 36, b.y + 78, T.l, C.text, {weight: 650}); ui.text('Датчики карманов и пояса молчат.', b.x + 36, b.y + 130, T.s, C.soft, {weight: 450});
        return;
      }
      if (sel && !all(p).some(([id]) => id === sel)) sel = null;
      // The figure with its slots: left column on the body's right hand side, as in a mirror.
      const fw = 840, cx = b.x + fw / 2, fy = b.y + 14, fh = 760, k = fh / 700, sw = 268;
      figure(ui, cx, fy, fh);
      const pt = (x, y) => [cx + x * k, fy + y * k];
      const lx = b.x, rx = b.x + fw - sw;
      slot(ui, lx, b.y + 20, sw, 'back', SLOT.back, p.back, pt(-70, 150));
      slot(ui, lx, b.y + 126, sw, 'sling', SLOT.sling, p.sling, pt(-60, 220));
      const hands = p.hands ? 'hands' : 'hand';
      slot(ui, lx, b.y + 300, sw, hands, SLOT[hands], p.hands ?? p.hand, pt(-146, 340));
      slot(ui, lx, b.y + 474, sw, 'hip', SLOT.hip, p.hip, pt(-76, 400));
      for (let i = 0; i < 4; i++) slot(ui, rx, b.y + 20 + i * 100, sw, `belt${i}`, `Пояс ${i + 1}`, p.belt[i], pt(84 - i * 4, 340 + i * 6));
      // Mass on the legs, volume in the pack.
      const my = b.y + b.h - 112;
      X.card(ui, {x: rx, y: b.y + 440, w: sw, h: 216});
      ui.field(rx, b.y + 440, sw, 216, () => {
        const yy = b.y + 440, mass = (p.mass ?? 0) / 1000;
        ui.text('Вес с собой', rx + 22, yy + 42, T.xs, C.dim, {weight: 500}); const w1 = ui.text(mass.toFixed(1).replace('.', ','), rx + 22, yy + 92, T.l, mass > 40 ? C.amber : C.text, {weight: 650}); ui.text('кг', rx + 32 + w1, yy + 92, T.xs, C.dim, {weight: 500});
        ui.text('Рюкзак', rx + 22, yy + 142, T.xs, C.dim, {weight: 500}); ui.text(p.volMax ? `${litres(p.vol ?? 0)} из ${litres(p.volMax)}` : 'нет', rx + sw - 22, yy + 142, T.xs, C.text, {align: 'right', weight: 600, max: 160});
        ui.bar(rx + 22, yy + 164, sw - 44, 14, p.volMax ? (p.vol ?? 0) / p.volMax : 0, (p.vol ?? 0) / (p.volMax || 1) > 0.9 ? C.amber : C.cyan, C.track);
      });
      void my;
      // The pack, or the chosen thing with what it can do.
      const px = b.x + fw + 28, pw = b.w - fw - 28;
      const cur = sel ? all(p).find(([id]) => id === sel) : null;
      const ch = cur ? 330 : 0;
      if (cur) {
        const [id, t] = cur, s = spec(t);
        X.card(ui, {x: px, y: b.y, w: pw, h: ch - 18, tint: C.cyan});
        ui.field(px, b.y, pw, ch - 18, () => {
          icon(ui.ctx, thingIcon(t.class ?? s.class), px + 48, b.y + 52, 54, C.cyan, 1.6);
          ui.text(t.name ?? s.name, px + 90, b.y + 48, T.m, C.text, {weight: 650, max: pw - 110});
          ui.text(note(t), px + 90, b.y + 88, T.xs, C.soft, {weight: 500, max: pw - 110});
          ui.text(`${kg(t.g ?? s.g ?? 0)} · ${litres(t.vol ?? s.vol ?? 0)}${t.stolen ? ' · чужая вещь' : ''}`, px + 24, b.y + 136, T.xs, t.stolen ? C.red : C.dim, {weight: 500, max: pw - 48});
          const list = actions(id, t, p), bw = (pw - 48 - 12) / 2;
          list.forEach(([text, run, main], i) => X.button(ui, {id: `thing:${i}`, x: px + 24 + (i % 2) * (bw + 12), y: b.y + 164 + Math.floor(i / 2) * 66, w: list.length % 2 && i === list.length - 1 ? pw - 48 : bw, h: 54, text, main, onPress: run}));
        });
      }
      const items = p.back?.items ?? [], y = b.y + ch, n = near(p), nh = n.length ? 74 + n.length * 48 : 0, h = b.h - ch - (nh ? nh + 18 : 0);
      const top = X.card(ui, {x: px, y, w: pw, h, title: p.back ? 'В рюкзаке' : 'Рюкзака нет', icon: 'things', right: items.length ? String(items.length) : null});
      if (!items.length) ui.wrap(p.back ? 'Пусто. G убирает вещь из руки в рюкзак.' : 'Рюкзак продают в автоматах и лавках.', px + 24, top + 28, pw - 48, T.xs, C.dim, {weight: 500});
      ui.list('pack', px + 10, top, pw - 20, h - 80, items, 66, (t, x, ry, w, rh) => {
        const id = `pack:${t.id}`, on = sel === id, hv = ui.hot({id, x, y: ry + 2, w, h: rh - 4, onPress: () => { sel = on ? null : id; X.sfx('select'); X.dirty(); }, hint: t.name});
        if (on || hv) ui.rect(x, ry + 2, w, rh - 4, on ? C.cyanSoft : C.card2, 10);
        icon(ui.ctx, thingIcon(t.class ?? spec(t).class), x + 36, ry + rh / 2, 34, on ? C.cyan : C.soft, 1.9);
        ui.field(x, ry, w, rh, () => {
          const s = note(t), sw2 = ui.text(s, x + w - 16, ry + rh / 2 + 10, T.xs, C.dim, {align: 'right', weight: 500});
          ui.text(t.name ?? spec(t).name, x + 66, ry + rh / 2 + 11, T.s, C.text, {weight: 550, max: w - 100 - sw2});
        });
      });
      if (nh) {
        const ny = b.y + b.h - nh, t2 = X.card(ui, {x: px, y: ny, w: pw, h: nh, title: 'Рядом', icon: 'pin'});
        n.forEach((q, i) => {
          icon(ui.ctx, q.icon, px + 44, t2 + 16 + i * 48, 28, C.soft, 1.9);
          ui.field(px, t2 + i * 48, pw, 48, () => {
            const s = fmt(q.d), w2 = ui.text(s, px + pw - 24, t2 + 26 + i * 48, T.xs, C.dim, {align: 'right', weight: 500});
            ui.text(`${q.name}${q.n ? ` · ${q.n} ${plural(q.n, 'вещь', 'вещи', 'вещей')}` : ''}`, px + 72, t2 + 26 + i * 48, T.xs, C.text, {weight: 550, max: pw - 112 - w2});
          });
        });
      }
    },
    back() { if (sel) { sel = null; X.dirty(); return true; } return false; },
    hints: () => 'E или левая кнопка — выбрать · правая — назад',
    sig() { const p = m.person(); return `${sel}|${all(p).map(([id, t]) => `${id}${t.id}${Math.round(t.ml ?? 0)}${Math.round(t.charge ?? 0)}`).join()}|${p.mass}|${Math.floor(m.t / 2)}`; },
    alpha,
  };
}
