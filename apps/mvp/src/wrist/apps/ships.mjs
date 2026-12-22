// «Транспорт»: the ship (hull, parts, cells, ore, fuel, what is wrong with
// it) and the machines of the district the player may use, each with its
// charge, hull, worn parts and the place it stands at.
import {C, T, icon, alpha, dist as fmt, groups, credits, plural, cap1} from '../style.mjs';

const PART = {wheel_fl: 'Колесо переднее левое', wheel_fr: 'Колесо переднее правое', wheel_rl: 'Колесо заднее левое', wheel_rr: 'Колесо заднее правое', wheel_ml: 'Колесо среднее левое', wheel_mr: 'Колесо среднее правое', motor: 'Мотор', battery: 'Батарея', turret: 'Башня', body: 'Корпус', drive: 'Привод', cell: 'Батарея'};
const ROW = 104, LEFT = 470;

export function createShipsApp(X) {
  const {m} = X;
  let sel = 'ship';

  const col = (k) => (k < 0.35 ? C.red : k < 0.7 ? C.amber : C.green);
  function list() {
    const s = m.ws.ship ?? {}, S = m.game.ship;
    const parts = s.parts ?? [], hull = parts.find((p) => p.key === 'hull')?.health ?? 100;
    const at = S.mode === 0 ? (S.landedPlace >= 0 ? m.placeShort(m.g.order?.[S.landedPlace]) : 'на грунте') : S.mode === 4 ? 'квантовый прыжок' : 'в полёте';
    const out = [{id: 'ship', name: 'Ваше судно', sub: at, icon: 'ship', k: hull / 100, ship: true, xz: S.mode === 0 ? m.xz(S.pos) : null}];
    const eye = m.xz(m.game.eyeWorld());
    for (const v of m.vehicles()) {
      if (v.wreck && !v.mine) continue;
      const d = v.xz && eye ? Math.hypot(v.xz[0] - eye[0], v.xz[1] - eye[1]) : null;
      if (!v.mine && !(d !== null && d < 400 && v.owner === 'garage')) continue;
      out.push({id: v.id, name: v.name, sub: `${v.mine ? (v.rented ? 'в аренде' : 'ваша') : 'можно взять'}${d !== null ? ` · ${fmt(d)}` : ''}`, icon: v.icon, k: (v.hull ?? 1) / (v.hull_max || v.hull || 1), v, d, xz: v.xz, mine: v.mine});
    }
    return out.sort((a, b) => (b.ship ?? 0) - (a.ship ?? 0) || (b.mine ?? 0) - (a.mine ?? 0) || (a.d ?? 1e9) - (b.d ?? 1e9));
  }

  function meter(ui, x, y, w, name, value, k, c = null) {
    ui.text(name, x, y + 26, T.xs, C.dim, {weight: 500, max: w * 0.55});
    ui.text(value, x + w, y + 26, T.xs, c ?? col(k), {align: 'right', weight: 600, max: w * 0.45});
    ui.bar(x, y + 42, w, 12, k, c ?? col(k), C.track);
  }

  function shipCard(ui, it, x, y, w, h) {
    const s = m.ws.ship ?? {}, S = m.game.ship, info = m.work?.wrist?.() ?? {};
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, 'ship', x + 50, y + 52, 64, C.cyan, 1.4);
      ui.text('Ваше судно', x + 100, y + 50, T.l, C.text, {weight: 650}); ui.text(cap1(it.sub), x + 100, y + 92, T.s, C.soft, {weight: 500, max: w - 420});
      if (it.xz || (S.mode === 0 && S.landedPlace >= 0)) X.button(ui, {id: 'ship:map', x: x + w - 290, y: y + 22, w: 266, h: 56, text: 'На карте', icon: 'map', onPress: () => { const f = m.g.order?.[S.landedPlace], fr = m.g.frames[f]; X.go('map', {target: fr ? {id: 'ship', name: 'Ваше судно', kind: 'ship', place: f, pos: fr.toLocal(S.pos), xz: it.xz} : {id: 'ship', name: 'Ваше судно', xz: it.xz}}); }});
      const cw = (w - 48 - 36) / 2, lx = x + 24, rx = lx + cw + 36, top = y + 128;
      const parts = (s.parts ?? []).filter((p) => ['hull', 'shield', 'power_block', 'gear', 'laser', 'drive', 'engine'].includes(p.key)).slice(0, 6);
      ui.text('Узлы', lx, top + 24, T.s, C.text, {weight: 650});
      parts.forEach((p, i) => meter(ui, lx, top + 40 + i * 74, cw, p.name, p.installed === false ? 'снят' : `${Math.round(p.health)} %`, p.installed === false ? 0 : p.health / 100, p.installed === false ? C.amber : null));
      ui.text('Груз и топливо', rx, top + 24, T.s, C.text, {weight: 650});
      const fk = (s.fuel_g ?? S.fuel) / (s.fuel_tank_g || 160_000);
      meter(ui, rx, top + 40, cw, 'Квантовое топливо', `${Math.round(fk * 100)} %`, fk);
      const used = (s.storage?.used_g ?? 0) / 1000, capk = (s.storage?.capacity_g ?? 1e6) / 1000;
      meter(ui, rx, top + 114, cw, 'Руда в баке', `${groups(used)} из ${groups(capk)} кг`, used / capk, C.cyan);
      const cells = info.cargo?.cells ?? [];
      ui.text('Кассета', rx, top + 214, T.xs, C.dim, {weight: 500}); ui.text(`${cells.filter(Boolean).length} из 6`, rx + cw, top + 214, T.xs, C.text, {align: 'right', weight: 600});
      const kw = (cw - 20) / 3;
      for (let i = 0; i < 6; i++) {
        const bx = rx + (i % 3) * (kw + 10), by = top + 230 + Math.floor(i / 3) * 66, c = cells[i];
        ui.rect(bx, by, kw, 56, c ? alpha(C.green, 0.16) : C.card, 9); ui.frame(bx, by, kw, 56, c ? alpha(C.green, 0.6) : C.line, 1.5, 9);
        ui.field(bx, by, kw, 56, () => ui.text(c || 'пусто', bx + kw / 2, by + 38, T.xs, c ? C.text : C.faint, {align: 'center', weight: c ? 600 : 500, max: kw - 14}));
      }
      const sy = top + 384, sym = info.ship?.symptoms ?? [];
      ui.text('Самочувствие', rx, sy + 24, T.xs, C.dim, {weight: 500});
      if (!sym.length) { icon(ui.ctx, 'check', rx + 16, sy + 54, 30, C.green, 2.4); ui.text('Исправно', rx + 44, sy + 64, T.s, C.green, {weight: 600}); }
      sym.slice(0, 2).forEach((t, i) => { icon(ui.ctx, 'warn', rx + 16, sy + 54 + i * 42, 28, C.amber, 2); ui.text(t, rx + 44, sy + 64 + i * 42, T.xs, C.amber, {weight: 600, max: cw - 44}); });
    });
  }

  function carCard(ui, it, x, y, w, h) {
    const v = it.v, sp = v.spec;
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, it.icon, x + 54, y + 54, 72, C.cyan, 1.4);
      ui.text(v.name, x + 108, y + 50, T.l, C.text, {weight: 650, max: w - 420}); ui.text(cap1(it.sub), x + 108, y + 92, T.s, C.soft, {weight: 500, max: w - 420});
      if (it.xz) X.button(ui, {id: 'car:map', x: x + w - 290, y: y + 22, w: 266, h: 56, text: 'На карте', icon: 'map', main: true, onPress: () => X.go('map', {target: {id: `v:${v.id}`, name: v.name, xz: it.xz, node: null}})});
      const cw = (w - 48 - 36) / 2, lx = x + 24, rx = lx + cw + 36, top = y + 128;
      const e = (v.energy ?? 0) / (sp.energy || 100);
      meter(ui, lx, top, cw, 'Заряд', `${Math.round(e * 100)} % · ${Math.round((sp.km ?? 40) * e)} км`, e);
      meter(ui, lx, top + 78, cw, 'Корпус', `${Math.round(v.hull ?? 0)} из ${Math.round(v.hull_max ?? sp.hull ?? 0)}`, it.k);
      const facts = [['Скорость по дороге', `${Math.round((sp.road ?? 0) * 3.6)} км/ч`], ['По грунту', `${Math.round((sp.off ?? 0) * 3.6)} км/ч`], ['Мест', String(sp.seats?.length ?? 1)], ['Груз', (v.cells ?? sp.cells)?.length ?? sp.cells ? `${(v.cells ?? []).filter(Boolean).length} из ${(v.cells ?? []).length || sp.cells || 0}` : 'нет']];
      if (sp.rent && !it.mine) facts.push(['Аренда', credits(sp.rent)]);
      facts.forEach(([a, b], i) => { ui.text(a, lx, top + 194 + i * 46, T.xs, C.dim, {weight: 500}); ui.text(b, lx + cw, top + 194 + i * 46, T.xs, C.text, {align: 'right', weight: 600}); });
      const parts = Object.entries(v.parts ?? {}).sort((a, b) => a[1] - b[1]).slice(0, 7);
      ui.text(parts.length && parts[0][1] < 70 ? 'Требует ремонта' : 'Узлы', rx, top + 24, T.s, parts.length && parts[0][1] < 70 ? C.amber : C.text, {weight: 650});
      parts.forEach(([p, n], i) => meter(ui, rx, top + 40 + i * 70, cw, PART[p] ?? p, `${Math.round(n)} %`, n / 100));
      if (v.wreck) ui.text('Машина разбита', lx, y + h - 30, T.s, C.red, {weight: 650});
    });
  }

  return {
    id: 'ships', title: 'Транспорт', icon: 'ship',
    open(o = {}) { if (o.id) sel = o.id; X.dirty(); },
    draw(ui, b) {
      const rows = list(), cur = rows.find((r) => r.id === sel) ?? rows[0];
      ui.list('ships', b.x, b.y, LEFT, b.h, rows, ROW, (r, x, y, w, h) => {
        const on = r === cur, hv = ui.hot({id: `veh:${r.id}`, x, y: y + 4, w: w - 8, h: h - 8, onPress: () => { sel = r.id; X.sfx('select'); X.dirty(); }, hint: r.name});
        ui.rect(x, y + 4, w - 8, h - 8, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x, y + 14, 5, h - 28, C.cyan, 2);
        icon(ui.ctx, r.icon, x + 50, y + h / 2, 52, r.ship || r.mine ? C.cyan : C.soft, 1.6);
        ui.field(x, y, w - 8, h, () => {
          ui.text(r.name, x + 92, y + 42, T.s, C.text, {weight: 600, max: w - 118}); ui.text(r.sub, x + 92, y + 76, T.xs, C.dim, {weight: 500, max: w - 118});
        });
        ui.bar(x + 92, y + 84, w - 124, 5, r.k, col(r.k), C.track);
      });
      const x = b.x + LEFT + 16, w = b.w - LEFT - 16;
      if (rows.length === 1) { ui.wrap('Своих машин пока нет. Вездеход и грузовик сдаёт гараж «Колесо» в «Куполе».', b.x + 12, b.y + ROW + 46, LEFT - 30, T.xs, C.dim, {weight: 500}); }
      X.card(ui, {x, y: b.y, w, h: b.h});
      if (cur.ship) shipCard(ui, cur, x, b.y, w, b.h); else carCard(ui, cur, x, b.y, w, b.h);
    },
    sig: () => `${sel}|${Math.floor(m.t * 1)}`,
    plural,
  };
}
