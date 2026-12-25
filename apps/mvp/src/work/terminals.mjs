// Terminals you work at (ТЗ 02, 04–07; SC 5.0): a live screen laid over each
// console's own screen — the contract board, the freight lift, the refinery,
// the bench, the repair shop and the shop. You look at a line (the dot is the
// cursor, as in Star Citizen's interaction mode) and press E or the left
// mouse button; ↑/↓ and Enter work too. Two layers at most (DEPTH-1): a list
// and one detail page. Every action goes to the core with the eyes as the
// executor; the core checks reach (2.5 m, BODY-2).
import * as THREE from 'three';
import {sub, add, dot, dist, norm, cross, mad} from '../game/math.mjs';
import {fmtTime, groups} from '../mfd.mjs';
import {flightsOf, left} from '../wrist/apps/ports.mjs';

const CW = 640, CH = 400;
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const KINDS = new Set(['contracts', 'cargo', 'refinery', 'bench', 'repair', 'shop']);
const TITLE = {contracts: 'Контракты', cargo: 'Грузовой лифт', refinery: 'Переработка', bench: 'Верстак', repair: 'Ремонт', shop: 'Магазин'};
/** Where the lines start and their pitch on the 640 × 400 screen. */
const LINE_Y0 = 120, LINE_H = 44, ROW_H = 58;
export const PLACE_SHORT = {city: 'Город', station: 'Главная станция', belt_station: 'Поясная станция', settlement: 'Купол', outpost: 'Рудный-7'};
/** Shorter still, for two names in one row. */
const PLACE_TINY = {...PLACE_SHORT, station: 'Станция', belt_station: 'Пояс'};
const KIND_RU = {ice: 'лёд', ore: 'руда', stone: 'камень'};
const FLIGHT_COL = {text: '#eef3f6', soft: '#b9c6cc', dim: '#7f939b', ok: '#5fe08a', bad: '#ff6a5e'};

export function createTerminals(W) {
  const {view, game} = W;
  const g = game.g;
  const list = [];
  for (const [placeId, b] of Object.entries(view.built)) {
    for (const t of b.anchors?.terminals ?? []) {
      if (!KINDS.has(t.kind) || !t.screen) continue;
      const canvas = document.createElement('canvas');
      canvas.width = CW; canvas.height = CH;
      // Drawn by the processor, as the ship's screens: a canvas drawn by the card stopped the picture for up to a second when its first page went into the scene.
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const [sw, sh] = t.screen.size;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
      const n = norm(t.screen.normal);
      const xa = norm(cross([0, 1, 0], n));
      const ya = cross(n, xa);
      const c = mad(t.screen.center, n, 0.004);
      mesh.position.set(...c);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...xa), new THREE.Vector3(...ya), new THREE.Vector3(...n)));
      mesh.visible = false;
      mesh.name = `work-screen-${t.id}`;
      b.group.add(mesh);
      list.push({id: t.id, kind: t.kind, name: t.name, place: placeId, pos: t.pos, plate: t.plate, center: c, n, xa, ya, size: [sw, sh],
        canvas, ctx, tex, mesh, page: null, sel: 0, rows: [], note: '', noteUntil: 0, clock: 0});
    }
  }
  const byId = Object.fromEntries(list.map((t) => [t.id, t]));

  // ---- geometry: the terminal's screen in the system frame
  function sys(t) {
    const f = g.frames[t.place];
    return {c: f.toSys(t.center), n: f.dirToSys(t.n), x: f.dirToSys(t.xa), y: f.dirToSys(t.ya), pos: f.toSys(t.pos)};
  }
  /** The system point of a canvas point (px, py) on a terminal's screen. */
  function pointOn(t, px, py) {
    const s = sys(t);
    return add(add(s.c, s.x.map((v) => v * (px / CW - 0.5) * t.size[0])), s.y.map((v) => v * (0.5 - py / CH) * t.size[1]));
  }
  /** The system point of row i's centre (for the bot's gaze). */
  function rowPoint(id, i) {
    const t = byId[id];
    if (!t) return null;
    build(t);
    const r = t.rows[i];
    if (!r) return null;
    return pointOn(t, CW / 2, r.y + ROW_H / 2 - 4);
  }

  /** The terminal and row under the gaze (within 3 m). */
  function hit() {
    if (g.seated || g.anim) return null;
    const cam = game.camera();
    const d3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    const dir = [d3.x, d3.y, d3.z], eye = cam.eye;
    let best = null;
    for (const t of list) {
      const f = g.frames[t.place];
      if (!f || dist(f.toSys(t.center), eye) > 4) continue;
      const s = sys(t);
      const dn = dot(dir, s.n);
      if (dn > -0.05) continue;
      const k = dot(sub(s.c, eye), s.n) / dn;
      if (k < 0.1 || k > 3.2) continue;
      const h = mad(eye, dir, k);
      const u = dot(sub(h, s.c), s.x) / t.size[0] + 0.5;
      const v = 0.5 - dot(sub(h, s.c), s.y) / t.size[1];
      if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) continue;
      if (!best || k < best.k) best = {t, k, u, v, reach: dist(eye, s.pos)};
    }
    if (!best) return null;
    build(best.t);
    const py = best.v * CH;
    const row = best.t.rows.findIndex((r) => r.action && py >= r.y && py <= r.y + ROW_H);
    if (row >= 0) best.t.sel = row;
    return {...best, row};
  }

  // ---- what each terminal shows
  const wallet = () => W.st.wallet ?? 0;
  const here = (t) => W.st.items?.filter((i) => i.loc?.at === 'storage' && i.loc.place === t.place) ?? [];
  const placeName = (id) => PLACE_SHORT[id] ?? id, tiny = (id) => PLACE_TINY[id] ?? id;
  const goodName = (id) => W.region?.data?.goods?.[id]?.short ?? id;
  /** This port's store and prices (mvp/lanes.rs), or null. */
  const portOf = (t) => W.lanes().ports.find((p) => p.id === t.place) ?? null;
  const shipHere = (t) => W.shipPlace() === t.place;

  function build(t) {
    const out = {lines: [], rows: [], title: `${TITLE[t.kind]} · ${tiny(t.place)}`};
    const row = (text, right, action, o = {}) => out.rows.push({text, right, action, ...o});
    const line = (text, col, right = '', size = 32) => out.lines.push({text, col, right, size});
    const page = t.page;
    // A bolt in the screen puts it out (mvp/impact.rs): it answers nothing until somebody restores it.
    t.dark = W.st.impact?.dark?.find((d) => d.id === t.id) ?? null;
    if (t.dark) {
      out.title = 'Экран разбит';
      line('Терминал не отвечает', '#ff8a5c');
      if (t.dark.fix != null) line('Запуск резервной матрицы…', '#eef3f6');
      else { line(`Сервис порта приедет через ${fmtTime(Math.max(0, t.dark.until - W.st.t))}`, '#b9c6cc'); row('Восстановить самому', '4 с', () => W.act('screen_fix', {terminal: t.id}, W.termPos(t), 2.5), {accent: true}); }
      return layout(t, out);
    }
    const missions = (W.fight?.data?.missions ?? W.st.missions ?? []).filter((m) => m.board === t.place);
    if (t.kind === 'contracts' && page?.mission) {
      const m = missions.find((x) => x.id === page.mission);
      if (!m) { t.page = null; return build(t); }
      const o = W.fight?.data?.outposts?.find((x) => x.place === m.target);
      out.title = 'Аванпост «Рудный-7»';
      line(`Захвачен пиратами: стрелков ${o ? o.left : 4}`, '#ff6a5e');
      line('Луна · 6,5 км от «Купола» · есть квант', '#b9c6cc');
      line(`Награда ${m.reward} кр · карабин, 3 батареи`);
      line('Пешком · бой из-за укрытий', '#7f939b');
      if (m.status === 'open') row('Принять контракт', `${m.reward} кр`, () => W.act('mission_accept', {mission: m.id}, W.termPos(t), 2.5), {accent: true});
      row('Назад', '', () => { t.page = null; t.sel = 0; });
    } else if (t.kind === 'contracts' && page?.flights) {
      // The boats of this port and the minutes they still need.
      const l = W.lanes();
      out.title = `Рейсы · ${tiny(t.place)}`;
      if (l.safe_s > 0 && l.lanes.some((w) => w.danger && (w.a === t.place || w.b === t.place))) line('Короткий путь чист от налётчиков', '#5fe08a', left(l.safe_s), 28);
      const list = flightsOf(l, t.place, goodName);
      for (const f of list.slice(0, 5 - out.lines.length)) line(`«${f.name}» ${f.what}`, FLIGHT_COL[f.tone], f.s === null ? '' : left(f.s), 28);
      if (!list.length) line('Рейсов сейчас нет', '#7f939b');
      row('Назад', '', () => { t.page = null; t.sel = 0; });
    } else if (t.kind === 'contracts') {
      if (page?.contract) {
        const c = W.st.contracts.find((x) => x.id === page.contract);
        // An urgent load that nobody took is off the board by now.
        if (!c) { t.page = null; return build(t); }
        const n = c.crates.length, kg = c.crates.reduce((s, x) => s + x[1], 0) / 1000;
        out.title = c.good ? `Срочно: ${goodName(c.good)}` : `Контракт ${c.crates.map((x) => x[0]).join('/')}`;
        line(`${placeName(c.from)} → ${placeName(c.to)}`);
        line(`${n} SCU · ${groups(kg)} кг · срок ${Math.round(c.deadline_s / 60)} мин`, '#b9c6cc');
        line(`Погрузка ${n} × ${c.load_pay} · доставка ${n} × ${c.deliver_pay} кр`);
        const l = c.good ? W.lanes() : null, to = l?.ports.find((p) => p.id === c.to);
        if (to) line(`${tiny(c.to)}: ${Math.round(to.stock[c.good])} из ${to.cap[c.good]}${l.safe_s <= 0 && l.lanes.some((w) => w.danger && [w.a, w.b].includes(c.from) && [w.a, w.b].includes(c.to)) ? ' · путь опасен' : ''}`, '#ffb53d', c.status === 'open' && c.until ? `ещё ${left(Math.max(0, c.until - W.st.t))}` : '', 28);
        else if (c.to === 'station' && c.from === 'belt_station') line('Короткий путь: здесь видели пиратов', '#ffb53d');
        else line('Ящики придут на грузовой лифт', '#7f939b');
        if (c.status === 'open') row('Принять контракт', `${n * (c.load_pay + c.deliver_pay)} кр`, () => accept(t, c), {accent: true});
        row('Назад', '', () => { t.page = null; t.sel = 0; });
      } else {
        const mine = W.st.contracts.filter((c) => c.from === t.place);
        for (const m of missions) {
          const label = 'Освободить «Рудный-7»';
          if (m.status === 'open') row(label, `${m.reward} кр`, () => { t.page = {mission: m.id}; t.sel = 0; }, {accent: true});
          else row(label, m.status === 'accepted' ? 'взят' : m.status === 'done' ? 'выполнен' : 'закрыт', null, {dim: true});
        }
        // What can be taken comes first: the freight of the port, then the loads that a store cannot wait for.
        const open = mine.filter((c) => c.status === 'open'), shut = mine.filter((c) => c.status !== 'open').reverse();
        for (const c of [...open.filter((c) => !c.good), ...open.filter((c) => c.good), ...shut].slice(0, 4 - missions.length)) {
          const n = c.crates.length;
          const pay = n * (c.load_pay + c.deliver_pay);
          const label = c.good ? `Срочно: ${goodName(c.good)} → ${tiny(c.to)}` : `${c.crates.map((x) => x[0]).join('/')} → ${placeName(c.to)}`;
          if (c.status === 'open') row(label, `${pay} кр`, () => { t.page = {contract: c.id}; t.sel = 0; });
          else row(label, c.status === 'accepted' ? 'взят' : c.status === 'done' ? 'сдан' : 'сорван', null, {dim: true});
        }
        if (!mine.length && !missions.length) line('Отсюда грузов сейчас нет', '#7f939b');
        row('Рейсы порта', 'табло ›', () => { t.page = {flights: true}; t.sel = 0; });
      }
    } else if (t.kind === 'cargo') {
      const plate = (W.st.items ?? []).filter((i) => i.loc?.at === 'place' && i.loc.place === t.place && W.onPlate(i, t));
      const own = plate.filter((i) => !i.contract);
      // The lift of the pilot's own hangar brings vehicles too (ADR 0105).
      const hand = W.liftHand(t), F = t.plate ? JSON.parse(W.core.freight()) : null;
      if (F) {
        if (F.job) line(F.why ? `Плита ждёт: ${F.why}` : `Плита идёт: ${F.left_s} с`, F.why ? '#ffb53d' : '#4fd6ff');
        for (const c of F.cars) {
          const say = `${c.energy} %${c.hull < c.hull_max ? ` · корпус ${Math.round(100 * c.hull / c.hull_max)} %` : ''}`;
          if (F.job) row(`«${c.short}»`, c.says, null, {dim: true});
          else if (c.at === 'store') row(`▲ Поднять «${c.short}»`, say, () => W.act('freight_call', {car: c.id}, ...hand), {accent: true});
          else if (c.at === 'plate') row(`▼ Убрать «${c.short}»`, say, () => W.act('freight_store', {}, ...hand), {accent: true});
          else if (c.tow_s != null) row(`«${c.short}»: за ним едут`, c.tow_s > 0 ? fmtTime(c.tow_s) : 'ждут, пока отойдёте', null, {dim: true});
          else {
            row(`«${c.short}»`, c.says, null, {dim: true});
            if (c.tow != null) row(c.wreck ? '↩ Привезти и поднять на колёса' : '↩ Привезти сюда за 3 минуты', `${c.tow} кр`, () => W.act('freight_tow', {car: c.id}, ...hand));
          }
        }
      }
      line('Груз по контракту — на жёлтый квадрат', '#b9c6cc');
      line(`На платформе: ${plate.length}`, '#7f939b');
      for (const i of here(t).filter((x) => x.kind !== 'batch' && x.kind !== 'metal').slice(0, 2)) row(`▲ Поднять: ${i.name}`, '', () => W.act('lift_up', {item: i.id}, ...hand));
      for (const i of own.slice(0, 2)) row(`▼ На склад: ${i.name}`, '', () => W.act('lift_down', {item: i.id}, ...hand));
    } else if (t.kind === 'refinery') {
      if (page?.batch) {
        const b = W.st.items.find((i) => i.id === page.batch);
        if (!b) { t.page = null; return build(t); }
        const p = b.passport ?? {};
        out.title = `Партия: ${KIND_RU[p.kind] ?? ''} · ${groups(b.mass_g / 1000)} кг`;
        line(`Полезного ${groups(Math.round(p.useful_g / 1000))} кг · качество ${p.quality ?? '—'}`);
        const hundreds = Math.ceil(b.mass_g / 100_000);
        if (p.kind === 'ice') row('Вода · 70 % · 1:30', `${7 * hundreds} кр`, () => refine(t, b, 'fast'), {accent: true});
        else if (p.kind === 'ore') {
          row('Быстро · 45 % · 1:00', `${12 * hundreds} кр`, () => refine(t, b, 'fast'), {accent: true});
          row('Тщательно · 57 % · 2:00', `${18 * hundreds} кр`, () => refine(t, b, 'careful'));
        } else line('Пустая порода: не перерабатывают', '#ffb53d');
        row('Назад', '', () => { t.page = null; t.sel = 0; });
      } else {
        const st = W.storageKg();
        if (st > 0) {
          if (shipHere(t)) row('Разгрузить добычу с судна', `${groups(st)} кг`, () => W.act('unload', {}, W.termPos(t), 2.5), {accent: true});
          else line(`На судне ${groups(st)} кг: посадите его здесь`, '#ffb53d');
        }
        const jobs = (W.st.jobs?.refinery ?? []).filter((j) => j.place === t.place && j.status !== 'collected');
        for (const j of jobs.slice(0, 3)) {
          const what = `${j.output === 'water' ? 'Вода' : 'Металл'} ${groups(Math.round(j.output_g / 1000))} кг`;
          if (j.status === 'done') row(`Забрать: ${what}`, 'готово', () => W.act('refine_collect', {job: j.id}, W.termPos(t), 2.5), {accent: true});
          else row(what, j.status === 'running' ? fmtTime(j.ends - W.st.t) : 'в очереди', null, {dim: true});
        }
        for (const b of here(t).filter((i) => i.kind === 'batch').slice(0, 3)) {
          row(`Партия: ${KIND_RU[b.passport?.kind] ?? ''} ${groups(Math.round(b.mass_g / 1000))} кг`, 'заказ ›', () => { t.page = {batch: b.id}; t.sel = 0; });
        }
        const out2 = here(t).filter((i) => i.kind === 'metal' || i.kind === 'water');
        if (!out.rows.length && !out.lines.length) line('Привезите добычу с пояса', '#7f939b');
        if (out2.length) line(`На складе: ${out2.map((i) => `${i.kind === 'water' ? 'вода' : 'металл'} ${groups(Math.round(i.mass_g / 1000))} кг`).join(' · ')}`, '#5fe08a');
      }
    } else if (t.kind === 'bench') {
      const metal = here(t).filter((i) => i.kind === 'metal').reduce((s, i) => s + i.mass_g, 0) / 1000;
      line(`Металл на складе: ${groups(Math.round(metal))} кг`);
      const cur = (W.st.jobs?.bench ?? []).find((c) => c.place === t.place && !c.done);
      if (cur) {
        const parts = W.RECIPES[cur.recipe].parts;
        line(`Сборка: ${W.RECIPES[cur.recipe].name} · шаг ${cur.step + 1} из ${cur.steps}`, '#4fd6ff');
        line(`Деталь «${parts[cur.step]}» в держателе: E у верстака`, '#ffb53d');
      } else {
        for (const [key, r] of Object.entries(W.RECIPES)) {
          const ok = metal >= r.metal;
          row(r.name, `${r.metal} кг`, ok ? () => W.act('craft_start', {recipe: key}, W.termPos(t), 2.5) : null, {dim: !ok, accent: ok && key === 'power_block'});
        }
      }
    } else if (t.kind === 'repair') {
      if (page?.diag) {
        out.title = 'Диагностика';
        for (const p of (page.diag.parts ?? []).filter((x) => ['shield', 'hull', 'power_block', 'gear'].includes(x.key))) {
          const causes = {};
          for (const e of p.history ?? []) { const c = String(e.cause).split(':')[0]; causes[c] = (causes[c] ?? 0) + 1; }
          const why = Object.entries(causes).map(([c, n]) => (n > 1 ? `${c} ×${n}` : c)).join(', ');
          line(`${p.name} ${p.installed ? p.health : 'снят'}${why ? ` · ${why}` : ''}`, p.health < 60 ? '#ff4b4b' : p.health < 80 ? '#ffb53d' : '#5fe08a');
        }
        line(page.diag.advice, '#4fd6ff');
        row('Назад', '', () => { t.page = null; t.sel = 0; });
      } else if (!shipHere(t)) {
        line('Судно не стоит на площадке этой станции', '#ffb53d');
      } else {
        const pb = W.part('power_block');
        line(`Силовой блок: ${pb?.installed ? pb.health : 'снят'} · питание ${W.st.ship?.power_on ? 'вкл' : 'выкл'}`, pb && pb.health < 60 ? '#ffb53d' : '#b9c6cc');
        const fix = W.st.systems?.service;
        if (fix?.points > 0) row('Обслужить судно', `${groups(fix.cost)} кр`, () => { const r = W.act('ship_service', {}, W.termPos(t), 2.5); if (r.ok) W.toast('Корпус и системы как новые', `списано ${groups(r.cost)} кр`, 4); return r; }, {accent: fix.points >= 20});
        row('Диагностика', '20 кр', () => { const r = W.act('repair_diagnose', {}, W.termPos(t), 2.5); if (r.ok) { t.page = {diag: r}; t.sel = 0; } }, {accent: !!pb && pb.health < 60});
        if (W.st.ship?.power_on) row('Выключить питание судна', '', () => W.act('power_off', {}, W.termPos(t), 2.5));
        else if (pb?.installed) row('Проверка и включение', '', () => W.test(W.termPos(t)), {accent: true});
        line('Блок меняют у люка на правом борту', '#7f939b');
      }
    } else if (t.kind === 'shop' && page?.store && portOf(t)) {
      // The store of the port: what is made here is sold by the crate, for whoever wants to carry it on their own account.
      const p = portOf(t), dear = p.needs.filter((q) => p.cap[q]).sort((a, b) => p.bid[b] - p.bid[a]).slice(0, 2);
      out.title = `Склад порта · ${tiny(t.place)}`;
      line(`Берёт дорого: ${dear.map((q) => `${goodName(q)} ${p.bid[q]}`).join(', ')} кр`, '#b9c6cc', '', 28);
      for (const q of p.makes.slice(0, 3)) {
        const have = Math.floor(p.stock[q]);
        row(`Купить: ${goodName(q)} · ${have}`, `${p.ask[q]} кр`, have >= 1 ? () => buyGood(t, q) : null, {dim: have < 1});
      }
      row('Назад', '', () => { t.page = null; t.sel = 0; });
    } else if (t.kind === 'shop') {
      row('Купить силовой блок', '80 кр', () => W.act('buy', {product: 'power_block'}, W.termPos(t), 2.5));
      const price = {drive_a: 120, drive_b: 160, power_block: 70};
      for (const i of here(t).filter((x) => price[x.kind] || x.kind === 'water').slice(0, 3)) {
        const p = price[i.kind] ?? Math.floor(i.mass_g / 10_000);
        row(`Продать: ${i.name}${i.kind === 'water' ? ` ${groups(Math.round(i.mass_g / 1000))} кг` : ''}`, `+${p} кр`, () => W.act('sell', {item: i.id}, W.termPos(t), 2.5));
      }
      // The player's own crates on the freight lift, one line for a good: a press sells one.
      const port = portOf(t), mine = new Map();
      for (const id of Object.keys(port?.sell ?? {})) { const i = W.st.items.find((x) => x.id === id); if (i) mine.set(i.good, [...(mine.get(i.good) ?? []), id]); }
      for (const [q, ids] of [...mine].slice(0, 4 - out.rows.length)) row(`Продать: ${goodName(q)}${ids.length > 1 ? ` · ещё ${ids.length - 1}` : ''}`, `+${port.sell[ids[0]]} кр`, () => W.act('sell', {item: ids[0]}, W.termPos(t), 2.5), {accent: true});
      if (port) row('Склад порта', 'товары ›', () => { t.page = {store: true}; t.sel = 0; });
    }
    return layout(t, out);
  }
  /** Lines first, then rows. */
  function layout(t, out) {
    let y = LINE_Y0 - 30;
    out.lines = out.lines.slice(0, 5);
    for (const l of out.lines) { l.y = y + 30; y += LINE_H; }
    y += out.lines.length ? 10 : 0;
    const maxRows = Math.max(0, Math.floor((CH - 8 - y) / ROW_H));
    out.rows = out.rows.slice(0, maxRows);
    for (const r of out.rows) { r.y = y; y += ROW_H; }
    t.rows = out.rows; t.lines = out.lines; t.title = out.title;
    if (t.sel >= t.rows.length || !t.rows[t.sel]?.action) t.sel = Math.max(0, t.rows.findIndex((r) => r.action));
    return out;
  }

  function accept(t, c) {
    const r = W.act('contract_accept', {contract: c.id}, W.termPos(t), 2.5);
    if (r.ok) { t.page = null; t.sel = 0; W.toast('Контракт принят', c.good ? `${c.crates.length} ящика ждут: ${r.lift}` : `ящики ${c.crates.map((x) => x[0]).join(', ')} — на грузовом лифте`, 5); }
    return r;
  }
  function buyGood(t, good) {
    const r = W.act('buy', {product: `good:${good}`}, W.termPos(t), 2.5);
    if (r.ok) W.toast(`Куплено: ${goodName(good)} за ${r.credits} кр`, `ящик ждёт: ${r.lift}`, 5);
    return r;
  }
  function refine(t, b, method) {
    const r = W.act('refine_start', {batch: b.id, method}, W.termPos(t), 2.5);
    if (r.ok) { t.page = null; t.sel = 0; }
    return r;
  }

  // ---- drawing
  function draw(t, hot) {
    build(t);
    const c = t.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = t.dark ? '#020405' : '#071218'; c.fillRect(0, 0, CW, CH);
    if (t.dark) broken(t, c);
    c.fillStyle = t.dark ? '#1c0b06' : '#10303c'; c.fillRect(0, 0, CW, 76);
    c.fillStyle = t.dark ? '#ff5a2a' : t.kind === 'cargo' ? '#f2c230' : '#e8752a'; c.fillRect(0, 76, CW, 4);
    const txt = (s, x, y, size, col, w = 600, al = 'left', max = CW - 40) => {
      c.font = `${w} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic';
      s = String(s);
      while (s.length > 1 && c.measureText(s).width > max) s = s.slice(0, -2) + '…';
      c.fillText(s, x, y);
    };
    c.font = `600 32px ${FONT}`;
    const ww = c.measureText(`${groups(wallet())} кр`).width;
    txt(t.title, 20, 50, 36, '#eaf6ff', 700, 'left', CW - 60 - ww);
    if (!t.dark) txt(`${groups(wallet())} кр`, CW - 20, 50, 32, '#5fe08a', 600, 'right');
    for (const l of t.lines) {
      c.font = `600 ${l.size}px ${FONT}`;
      const rw = l.right ? c.measureText(l.right).width + 16 : 0;
      txt(l.text, 20, l.y, l.size, l.col ?? '#eef3f6', 600, 'left', CW - 40 - rw);
      if (l.right) txt(l.right, CW - 20, l.y, l.size, l.col ?? '#eef3f6', 600, 'right');
    }
    t.rows.forEach((r, i) => {
      const sel = hot && i === t.sel && r.action;
      c.fillStyle = sel ? '#1b4a5a' : r.accent && r.action ? '#123744' : '#0d1c23';
      c.fillRect(12, r.y, CW - 24, ROW_H - 8);
      if (sel) { c.fillStyle = '#4fd6ff'; c.fillRect(12, r.y, 6, ROW_H - 8); }
      const col = !r.action ? '#7f939b' : r.accent ? '#4fd6ff' : '#eef3f6';
      c.font = `600 34px ${FONT}`;
      const rw = r.right ? c.measureText(r.right).width + 20 : 0;
      txt(r.text, 30, r.y + 38, 34, col, 600, 'left', CW - 70 - rw);
      if (r.right) txt(r.right, CW - 26, r.y + 38, 34, r.action ? '#5fe08a' : '#7f939b', 600, 'right');
    });
    if (t.note && g.t < t.noteUntil) {
      c.fillStyle = '#2a1a08'; c.fillRect(0, CH - 52, CW, 52);
      txt(t.note, 20, CH - 16, 30, '#ffb53d', 700);
    }
    t.tex.needsUpdate = true;
  }

  /** A dead matrix: torn lines that jump, and how far the reserve one has started. */
  function broken(t, c) {
    const k = t.dark.fix ?? 0;
    for (let i = 0; i < 9; i++) {
      const a = Math.random();
      if (a > 0.35 + 0.6 * k) continue;
      c.fillStyle = ['rgba(255,60,110,0.55)', 'rgba(70,255,190,0.4)', 'rgba(90,150,255,0.55)', 'rgba(230,240,250,0.4)'][i % 4];
      c.fillRect(Math.random() < 0.5 ? 0 : CW * Math.random(), 90 + Math.random() * 300, CW * (0.2 + Math.random()), 1 + Math.random() * 4);
    }
    if (t.dark.fix == null) return;
    c.fillStyle = '#16303a'; c.fillRect(30, 250, CW - 60, 26);
    c.fillStyle = '#4fd6ff'; c.fillRect(30, 250, (CW - 60) * k, 26);
  }

  let focus = null;
  function step(dt) {
    const h = hit();
    focus = h;
    const eye = game.eyeWorld();
    for (const t of list) {
      const near = dist(g.frames[t.place].toSys(t.center), eye) < 9;
      t.mesh.visible = near;
      if (!near) continue;
      t.clock -= dt;
      if (t.clock <= 0 || (h && h.t === t)) { draw(t, h?.t === t); t.clock = t.dark ? 0.12 : 0.3; }
    }
  }

  /** E, the left mouse button or Enter on the line under the gaze. */
  function press() {
    const h = focus ?? hit();
    if (!h) return false;
    const t = h.t;
    if (h.reach > 2.6 && t.kind !== 'cargo') { note(t, 'Подойдите ближе к терминалу'); W.sfx?.('ui', {kind: 'deny', gain: 0.4}); return true; }
    const r = t.rows[h.row >= 0 ? h.row : t.sel];
    if (!r?.action) return true;
    // The screen's press tone (sound.mjs), a low one when it refuses.
    W.sfx?.('ui', {kind: 'press', gain: 0.6});
    const res = r.action();
    if (res && res.ok === false) { note(t, res.reason); W.sfx?.('ui', {kind: 'deny', gain: 0.45, delay: 0.06}); }
    draw(t, true);
    return true;
  }
  function note(t, s) { t.note = s; t.noteUntil = g.t + 4; draw(t, true); }
  function arrow(d) {
    const h = focus;
    if (!h) return false;
    const t = h.t;
    const n = t.rows.length;
    for (let k = 1; k <= n; k++) { const i = (t.sel + d * k + n * 4) % n; if (t.rows[i]?.action) { t.sel = i; break; } }
    W.sfx?.('ui', {kind: 'select', gain: 0.35});
    draw(t, true);
    return true;
  }

  return {list, byId, step, press, arrow, hit, rowPoint, build, pointOn,
    get focus() { return focus; },
    /** The visor line for the terminal under the gaze. */
    prompt() {
      if (!focus) return null;
      const r = focus.t.rows[focus.row >= 0 ? focus.row : focus.t.sel];
      if (focus.reach > 2.6 && focus.t.kind !== 'cargo') return ['Подойдите ближе к терминалу', ''];
      return r?.action ? [`E — ${r.text}`, '↑ ↓ — выбор · ЛКМ — нажать'] : [TITLE[focus.t.kind], ''];
    }};
}
