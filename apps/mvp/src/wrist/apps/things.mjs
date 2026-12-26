// «Вещи»: the suit from the front with what hangs on it, the pack by volume
// and mass, and what the chosen thing can do now. Every action goes to the
// core with the eyes as its executor (`thing_…`); a refusal is shown in the
// core's words.
import {C, T, icon, goodIcon, thingIcon, kg, litres, dist as fmt, plural} from '../style.mjs';
import {dist} from '../../game/math.mjs';
import {Shape} from '../../ui/sheet.mjs';

const SLOT = {hand: 'В руке', hands: 'В обеих руках', sling: 'Крепление справа', sling2: 'Крепление слева', hip: 'На бедре', back: 'На спине', belt: 'Пояс', pack: 'Рюкзак'};
/** What «применить» is called for a class of things. */
const USE = {drink: 'Выпить', food: 'Съесть', med: 'Уколоть', air: 'Подключить', ammo: 'Перезарядить'};
/** Widths: the figure with its slots, one slot, the column on the right. */
const LEFT = 978, SW = 340, GAP = 24;

export function createThingsApp(X) {
  const {m} = X;
  let sel = null;

  const spec = (t) => m.data.things?.[t?.kind] ?? {};
  const all = (p) => [['hand', p.hand], ['hands', p.hands], ['sling', p.sling], ['sling2', p.sling2], ['hip', p.hip], ['back', p.back], ...(p.belt ?? []).map((t, i) => [`belt${i}`, t]), ...((p.back?.items ?? []).map((t) => [`pack:${t.id}`, t]))].filter(([, t]) => t);
  const pick = (id, on) => () => { sel = on ? null : id; X.sfx('select'); X.dirty(); };
  const inside = (n) => `${n} ${plural(n, 'вещь', 'вещи', 'вещей')}`;
  function note(t) {
    const s = spec(t), full = t.ml_max ?? s.ml;
    if ((t.class ?? s.class) !== 'pack' && Array.isArray(t.items)) return t.items.length ? `внутри ${inside(t.items.length)}` : 'внутри пусто';
    if (full > 0) return (t.ml ?? 0) > 0 ? `${Math.round(t.ml)} из ${full} мл` : 'пусто';
    if (Number.isFinite(t.charge) && ['weapon', 'ammo', 'tool'].includes(t.class ?? s.class)) return `заряд ${Math.round(t.charge)}`;
    if (t.good) return m.good(t.good).name;
    if (Number.isFinite(t.quality)) return `качество ${Math.round(t.quality)}`;
    return `${kg(t.g ?? s.g ?? 0)} · ${litres(t.vol ?? s.vol ?? 0)}`;
  }

  // The suit: limbs are thick round lines drawn twice, the outline wider and
  // the body over it, so the parts read as one figure.
  const LIMBS = [ // [points, width]
    [[-84, 176, -112, 274, -124, 366], 48], [[84, 176, 112, 274, 124, 366], 48],
    [[-34, 372, -42, 500, -45, 632], 60], [[34, 372, 42, 500, 45, 632], 60],
  ];
  function figure(ui, cx, y, k, p) {
    const c = ui.ctx;
    c.save(); c.translate(cx, y); c.scale(k, k);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const torso = new Shape('M-58 142C-30 132 30 132 58 142L88 166C80 214 74 262 68 322L-68 322C-74 262 -80 214 -88 166Z', [-88, 132, 88, 322]);
    const hips = new Shape('M-66 326L66 326L62 384C30 396 -30 396 -62 384Z', [-66, 326, 66, 396]);
    const boots = new Shape(); for (const s of [-1, 1]) boots.roundRect(s * 48 - 34, 640, 68, 46, [16, 16, 8, 8]);
    const gloves = new Shape(); for (const s of [-1, 1]) { gloves.moveTo(s * 128 + 25, 398); gloves.arc(s * 128, 398, 25, 0, 7); }
    const pack = new Shape(); pack.roundRect(-104, 134, 208, 176, 30);
    const helmet = new Shape(); helmet.roundRect(-55, 6, 110, 116, 50);
    const all2 = [torso, hips, boots, gloves, helmet];
    const edge = 'rgba(132,212,238,0.62)', body = c.createLinearGradient(-90, 0, 110, 700);
    body.addColorStop(0, '#23485a'); body.addColorStop(0.55, '#17323f'); body.addColorStop(1, '#10242e');
    const limb = (pts) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
    // The two mounts beside the pack: a long thing stands over the shoulder.
    for (const [t, s] of [[p.sling, -1], [p.sling2, 1]]) if (t) { c.strokeStyle = 'rgba(88,217,255,0.8)'; c.lineWidth = 15; c.beginPath(); c.moveTo(s * 98, 92); c.lineTo(s * 116, 338); c.stroke(); c.lineWidth = 7; c.beginPath(); c.moveTo(s * 94, 48); c.lineTo(s * 98, 92); c.stroke(); }
    // The pack behind the shoulders, brighter when it is there.
    c.fillStyle = p.back ? '#1a3b49' : '#0f2029'; c.strokeStyle = p.back ? edge : 'rgba(132,212,238,0.28)'; c.lineWidth = 3; c.fill(pack); c.stroke(pack);
    c.strokeStyle = edge; for (const [pts, w] of LIMBS) { c.lineWidth = w + 6; limb(pts); }
    c.lineWidth = 6; for (const q of all2) c.stroke(q);
    c.strokeStyle = body; for (const [pts, w] of LIMBS) { c.lineWidth = w; limb(pts); }
    c.fillStyle = body; for (const q of all2) c.fill(q);
    // Gloves and boots are darker, the joints are rings.
    c.fillStyle = 'rgba(4,12,17,0.42)'; c.fill(gloves); c.fill(boots);
    c.strokeStyle = 'rgba(132,212,238,0.34)'; c.lineWidth = 3;
    const ring = (x, yy, w, a) => { c.save(); c.translate(x, yy); c.rotate(a); c.beginPath(); c.moveTo(-w / 2, -5); c.lineTo(w / 2, -5); c.moveTo(-w / 2, 5); c.lineTo(w / 2, 5); c.stroke(); c.restore(); };
    for (const s of [-1, 1]) { ring(s * 111, 272, 44, s * -0.2); ring(s * 125, 366, 44, s * -0.12); ring(s * 42, 502, 54, 0); ring(s * 46, 626, 54, 0); }
    // Neck ring, visor, chest unit, belt.
    c.fillStyle = '#0d1f28'; c.strokeStyle = edge; c.lineWidth = 3; c.beginPath(); c.roundRect(-46, 116, 92, 20, 10); c.fill(); c.stroke();
    const glass = c.createLinearGradient(-40, 24, 44, 92); glass.addColorStop(0, 'rgba(150,232,255,0.85)'); glass.addColorStop(0.45, 'rgba(60,150,186,0.75)'); glass.addColorStop(1, 'rgba(18,58,76,0.9)');
    c.fillStyle = glass; c.beginPath(); c.roundRect(-41, 32, 82, 58, 27); c.fill(); c.strokeStyle = 'rgba(180,238,255,0.8)'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#0d1f28'; c.beginPath(); c.roundRect(-34, 190, 68, 54, 9); c.fill(); c.strokeStyle = 'rgba(132,212,238,0.5)'; c.stroke();
    [C.green, C.cyan, C.amber].forEach((q, i) => { c.fillStyle = q; c.globalAlpha = 0.85; c.beginPath(); c.arc(-18 + i * 18, 206, 4.6, 0, 7); c.fill(); });
    c.globalAlpha = 1; c.fillStyle = 'rgba(132,212,238,0.45)'; c.fillRect(-23, 222, 46, 5); c.fillRect(-23, 231, 30, 5);
    c.fillStyle = '#0d1f28'; c.strokeStyle = edge; c.lineWidth = 3; c.beginPath(); c.roundRect(-72, 334, 144, 26, 9); c.fill(); c.stroke();
    (p.belt ?? []).forEach((t, i) => { c.fillStyle = t ? C.cyan : '#1b3a47'; c.globalAlpha = t ? 0.9 : 1; c.beginPath(); c.roundRect(-58 + i * 31, 339, 24, 16, 4); c.fill(); c.globalAlpha = 1; });
    // What is on it: the holster, the hand.
    if (p.hip) { c.fillStyle = C.cyan; c.globalAlpha = 0.85; c.beginPath(); c.roundRect(-84, 372, 20, 62, 7); c.fill(); c.globalAlpha = 1; }
    if (p.hand || p.hands) { c.strokeStyle = C.cyan; c.lineWidth = 5; c.beginPath(); c.arc(-128, 398, 34, 0, 7); c.stroke(); }
    c.restore();
  }

  function slot(ui, x, y, id, name, t, at) {
    const h = 96, on = sel === id && !!t;
    const hv = t && ui.hot({id: `slot:${id}`, x, y, w: SW, h, onPress: pick(id, on), hint: t.name});
    if (at) { ui.line([[x + SW, y + h / 2], [x + SW + 16, y + h / 2], at], on ? C.cyan : t ? C.cyanLine : C.line, 1.8); ui.circle(at[0], at[1], 5, on ? C.cyan : t ? C.cyanLine : C.line); }
    ui.rect(x, y, SW, h, on ? C.cyanSoft : hv ? C.card2 : C.card, 12); ui.frame(x, y, SW, h, on ? C.cyan : t ? C.cyanLine : C.hair, on ? 2.4 : 1.5, 12);
    if (t) icon(ui.ctx, thingIcon(t.class ?? spec(t).class), x + 36, y + h / 2, 40, on ? C.cyan : C.text, 1.8); else ui.circle(x + 36, y + h / 2, 10, C.faint, false, 2);
    ui.field(x, y, SW, h, () => {
      ui.text(name, x + 66, y + 40, T.xs, C.dim, {weight: 500, max: SW - 78});
      ui.text(t ? t.name ?? spec(t).name : 'пусто', x + 66, y + 76, T.xs, t ? C.text : C.faint, {weight: t ? 600 : 500, max: SW - 78});
    });
  }

  /** A thing's row of two lines: its name, then what is left in it. */
  function row(ui, x, y, w, h, id, t, empty = 'пусто') {
    const on = sel === id && !!t, hv = t && ui.hot({id: `slot:${id}`, x, y: y + 2, w, h: h - 4, onPress: pick(id, on), hint: t.name});
    if (on || hv) ui.rect(x, y + 2, w, h - 4, on ? C.cyanSoft : C.card2, 10);
    if (on) ui.frame(x, y + 2, w, h - 4, C.cyan, 2, 10);
    if (!t) { ui.circle(x + 32, y + h / 2, 9, C.faint, false, 2); ui.field(x, y, w, h, () => ui.text(empty, x + 62, y + h / 2 + 10, T.xs, C.faint, {weight: 500})); return; }
    icon(ui.ctx, thingIcon(t.class ?? spec(t).class), x + 30, y + h / 2, 36, on ? C.cyan : C.soft, 1.9);
    ui.field(x, y, w, h, () => {
      ui.text(t.name ?? spec(t).name, x + 58, y + h / 2 - 5, T.xs, C.text, {weight: 600, max: w - 64});
      const s = note(t); ui.text(s, x + 58, y + h / 2 + 28, T.xs, t.stolen ? C.red : s === 'пусто' ? C.amber : C.dim, {weight: 500, max: w - 64});
    });
  }

  function actions(id, t) {
    const out = [], cls = t.class ?? spec(t).class;
    const act = (kind, keep) => () => { const r = X.act(kind, {thing: t.id}); if (r?.ok && !keep) sel = null; };
    const inHand = id === 'hand' || id === 'hands';
    if (USE[cls]) out.push([USE[cls], act('thing_use', true), true]);
    if (!inHand && id !== 'back') out.push(['Взять в руку', act('thing_draw'), !USE[cls]]);
    if (id === 'hand') out.push(['Убрать', act('thing_stow'), !USE[cls]]);
    out.push([inHand ? 'Положить' : 'Выложить', act('thing_drop'), false]);
    return out;
  }

  /** What lies where: the person's own stores (region/stores.mjs), the fullest first, and what is on its way. */
  function stores(ui, x, y, w, h) {
    const q = m.R?.stores?.brief();
    if (!q) return;
    const top = X.card(ui, {x, y, w, h, title: 'Хранилища', icon: 'box'}), room = q.way ? 3 : 4, rest = q.rows.length > room ? q.rows.slice(room - 1) : [];
    const rows = q.rows.slice(0, rest.length ? room - 1 : room).map((s) => [s.short, String(s.n), C.text]);
    if (rest.length) rows.push(['другие места', String(rest.reduce((a, s) => a + s.n, 0)), C.text]);
    if (q.way) rows.push([`в пути · ${q.way.n}`, `${Math.floor(q.way.s / 60)}:${String(Math.floor(q.way.s % 60)).padStart(2, '0')}`, C.cyan]);
    if (!rows.length) { ui.wrap('Пусто. Шкаф «Хранилище» есть в порту и на больших базах.', x + 24, top + 26, w - 48, T.xs, C.dim, {weight: 500}); return; }
    rows.forEach(([a, n, col], i) => { const by = top + 26 + i * 45, tw = ui.text(n, x + w - 24, by, T.xs, col, {align: 'right', weight: 650}); ui.text(a, x + 24, by, T.xs, col === C.text ? C.soft : col, {weight: 550, max: w - 66 - tw}); });
  }

  /** The nearest places to put things in. */
  function near(p) {
    const eye = m.game.eyeWorld(), out = [];
    for (const [id, f] of Object.entries(m.g.frames)) for (const s of m.places[id]?.spots ?? []) {
      if (s.kind !== 'shelf' && (s.kind !== 'locker' || s.owner !== 'player')) continue; // other people's lockers are locked
      const d = dist(f.toSys(s.pos), eye);
      if (d < 60) out.push({name: s.name ?? (s.kind === 'locker' ? 'Ваш шкафчик' : 'Полка'), icon: 'lock', d, n: (p.lockers?.[`${id}/${s.id}`] ?? []).length});
    }
    // The bed of an own vehicle beside, and of any other where things lie.
    const me = m.xz(eye);
    if (me) for (const v of m.vehicles()) {
      const n = (p.cars[v.id] ?? []).length, d = v.xz ? Math.hypot(v.xz[0] - me[0], v.xz[1] - me[1]) : Infinity;
      if (d < 60 && (n || (v.mine && (v.spec.cells ?? []).length))) out.push({name: `Кузов: ${/«.+»/.exec(v.name)?.[0] ?? v.name}`, icon: v.icon, d, n});
    }
    const hatch = [...m.R?.stores?.list ?? []].sort((a, b) => a.far - b.far)[0];
    if (hatch?.far < 60) out.push({name: 'Хранилище', icon: 'box', d: hatch.far, n: 0});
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
      // The suit in the middle; what hangs on it to the left, the belt and the weight to the right.
      const k = 0.96, cx = b.x + LEFT / 2, fy = b.y + 70;
      figure(ui, cx, fy, k, p);
      const pt = (x, y) => [cx + x * k, fy + y * k];
      slot(ui, b.x, b.y, 'back', SLOT.back, p.back, pt(-94, 152));
      slot(ui, b.x, b.y + 112, 'sling', SLOT.sling, p.sling, pt(-106, 222));
      slot(ui, b.x, b.y + 224, 'sling2', SLOT.sling2, p.sling2, p.sling2 ? pt(-60, 268) : null);
      const hands = p.hands ? 'hands' : 'hand';
      slot(ui, b.x, b.y + 352, hands, SLOT[hands], p.hands ?? p.hand, pt(-140, 398));
      slot(ui, b.x, b.y + 472, 'hip', SLOT.hip, p.hip, pt(-70, 428));
      stores(ui, b.x, b.y + 590, SW, b.h - 590);
      const rx = b.x + LEFT - SW, rh = 82, bh = 74 + 4 * rh + 12, by = b.y + 96;
      ui.line([[rx, by + 300], [rx - 16, by + 300], pt(66, 347)], C.cyanLine, 1.8); ui.circle(...pt(66, 347), 5, C.cyanLine);
      const top = X.card(ui, {x: rx, y: by, w: SW, h: bh, title: 'Пояс', icon: 'things'});
      for (let i = 0; i < 4; i++) row(ui, rx + 8, top + i * rh, SW - 16, rh, `belt${i}`, p.belt[i]);
      const wy = by + bh + 18, mass = (p.mass ?? 0) / 1000;
      X.card(ui, {x: rx, y: wy, w: SW, h: 116});
      ui.field(rx, wy, SW, 116, () => {
        icon(ui.ctx, 'stock', rx + 42, wy + 58, 42, mass > 40 ? C.amber : C.cyan, 1.7);
        ui.text('Вес с собой', rx + 80, wy + 44, T.xs, C.dim, {weight: 500});
        const w1 = ui.text(mass.toFixed(1).replace('.', ','), rx + 80, wy + 92, T.l, mass > 40 ? C.amber : C.text, {weight: 650}); ui.text(mass > 40 ? 'кг · тяжело' : 'кг', rx + 90 + w1, wy + 92, T.xs, C.dim, {weight: 500});
      });
      // The chosen thing with what it can do, the pack, what is near.
      const px = b.x + LEFT + GAP, pw = b.w - LEFT - GAP;
      const cur = sel ? all(p).find(([id]) => id === sel) : null;
      const list = cur ? actions(cur[0], cur[1]) : [];
      const ch = cur ? 158 + list.length * 66 : 0;
      if (cur) {
        const [, t] = cur, s = spec(t);
        X.card(ui, {x: px, y: b.y, w: pw, h: ch - 18, tint: C.cyan});
        ui.field(px, b.y, pw, ch - 18, () => {
          icon(ui.ctx, thingIcon(t.class ?? s.class), px + 44, b.y + 50, 50, C.cyan, 1.6);
          ui.text(t.name ?? s.name, px + 82, b.y + 60, T.s, C.text, {weight: 650, max: pw - 98});
          const n = note(t), own = `${kg(t.g ?? s.g ?? 0)} · ${litres(t.vol ?? s.vol ?? 0)}`;
          ui.text(t.stolen ? 'чужая вещь' : n === own ? own : `${n} · ${kg(t.g ?? s.g ?? 0)}`, px + 24, b.y + 110, T.xs, t.stolen ? C.red : C.soft, {weight: 500, max: pw - 48});
          list.forEach(([text, run, main], i) => X.button(ui, {id: `thing:${i}`, x: px + 20, y: b.y + 130 + i * 64, w: pw - 40, h: 54, text, main, onPress: run}));
        });
      }
      const items = p.back?.items ?? [], y = b.y + ch, load = (m.R?.tare?.cargo() ?? []).slice(0, 3), n = near(p).slice(0, load.length ? 2 : 3), gh = load.length ? 74 + load.length * 78 : 0, nh = n.length ? 78 + n.length * 48 : 0, h = b.h - ch - (nh ? nh + 18 : 0) - (gh ? gh + 18 : 0);
      const t1 = X.card(ui, {x: px, y, w: pw, h, title: p.back ? 'Рюкзак' : 'Рюкзака нет', icon: 'box', right: p.back ? `${litres(p.vol ?? 0).slice(0, -2)} из ${litres(p.volMax ?? 0)}` : null});
      let ly = t1;
      if (p.back) { ui.bar(px + 24, t1 + 4, pw - 48, 10, p.volMax ? (p.vol ?? 0) / p.volMax : 0, (p.vol ?? 0) / (p.volMax || 1) > 0.9 ? C.amber : C.cyan, C.track); ly += 28; }
      if (!items.length) ui.wrap(p.back ? 'Пусто. G убирает вещь из руки: на пояс, а нет места — сюда.' : 'Рюкзак продают в автоматах и лавках. Без него вещи держатся только на поясе и в руках.', px + 24, ly + 34, pw - 48, T.xs, C.dim, {weight: 500});
      ui.list('pack', px + 8, ly, pw - 16, h - (ly - y) - 10, items, 84, (t, x, ry, w, rh2) => row(ui, x, ry, w, rh2, `pack:${t.id}`, t));
      // The containers of one's own and of one's freight: how they are.
      if (gh) {
        const gy = b.y + b.h - (nh ? nh + 18 : 0) - gh, t3 = X.card(ui, {x: px, y: gy, w: pw, h: gh, title: 'Груз', icon: 'cargo'});
        load.forEach((q, i) => {
          const ry = t3 + i * 78 - 6, col = q.bad ? C.amber : C.green, w2 = ui.measure(`${q.cond} %`, T.s, 650) + 18;
          icon(ui.ctx, goodIcon(q.good), px + 40, ry + 38, 34, q.bad ? C.amber : C.soft, 1.9);
          ui.field(px, ry, pw, 78, () => {
            ui.text(q.name, px + 66, ry + 32, T.xs, C.text, {weight: 600, max: pw - 90 - w2}); ui.text(`${q.cond} %`, px + pw - 22, ry + 32, T.s, col, {align: 'right', weight: 650});
            ui.text(q.note.replace(/^\d+ %: /, '') || (q.d < 1e8 ? fmt(q.d) : ''), px + 66, ry + 66, T.xs, q.bad ? C.amber : C.dim, {weight: 500, max: pw - 88});
          });
        });
      }
      if (nh) {
        const ny = b.y + b.h - nh, t2 = X.card(ui, {x: px, y: ny, w: pw, h: nh, title: 'Рядом', icon: 'pin'});
        n.forEach((q, i) => {
          icon(ui.ctx, q.icon, px + 40, t2 + 16 + i * 48, 28, C.soft, 1.9);
          ui.field(px, t2 + i * 48 - 8, pw, 50, () => {
            const s = fmt(q.d), w2 = ui.text(s, px + pw - 22, t2 + 26 + i * 48, T.xs, C.dim, {align: 'right', weight: 500});
            ui.text(`${q.name}${q.n ? ` · ${inside(q.n)}` : ''}`, px + 66, t2 + 26 + i * 48, T.xs, C.text, {weight: 550, max: pw - 100 - w2});
          });
        });
      }
    },
    back() { if (sel) { sel = null; X.dirty(); return true; } return false; },
    hints: () => 'E или левая кнопка — выбрать · правая — назад',
    sig() { const p = m.person(); return `${sel}|${all(p).map(([id, t]) => `${id}${t.id}${Math.round(t.ml ?? 0)}${Math.round(t.charge ?? 0)}`).join()}|${p.mass}|${Math.floor(m.t / 2)}`; },
  };
}
