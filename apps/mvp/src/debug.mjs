// The developer debugger (ADR 0038; development only, behind ?debug): jump to
// every place and every stage of the MVP with the world already prepared, so
// a moment can be tested without replaying the day.
//
// The Esc menu (EX-1: the world never stops) shows a two-level list: the
// groups (Город, Главная станция, Станция пояса, Посёлок на Луне, Космос,
// Этапы) and their entries. A click, or ↑ ↓ ← → and Enter, moves the body and
// the ship there at once, with no reload, and closes the menu. The same
// entries open from the address: index.html?debug&jump=<id> (the older
// ?start= names are aliases).
//
// The core takes each jump as one named act — `debug_warp` (the ship to a
// pad or a point, or the body alone) or `debug_setup {scenario}` (a stage) —
// and counts it in `warps`; the route bots fail on a day with any. The body
// is the page's: it is put in its frame, on the floor, facing the place.
import {add, sub, norm, dist, cross, qrot, yawPitchOf} from './game/math.mjs';
import {BODY} from './body.mjs';
import {MODE} from './game/frames.mjs';
import {resetAtc} from './dock.mjs';
import {stopPlace} from './line.mjs';
import QUARTER from '../models/quarter.json';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const R_P = 1_000_000;
const MOON_C = [0, 60_000_000, 0];

/** The places' groups, in the menu's order; then space and the stages. */
const PLACE_GROUPS = [
  {id: 'city', label: 'Город', place: 'city'},
  {id: 'station', label: 'Главная станция', place: 'station'},
  {id: 'belt', label: 'Станция пояса', place: 'belt_station'},
  {id: 'moon', label: 'Посёлок на Луне', place: 'settlement'},
  {id: 'outpost', label: 'Аванпост', place: 'outpost', noHab: true},
];

/**
 * What the newest build brought, in the order it was asked for: the first group
 * of the menu. The starts live in their own groups, here they have a short name.
 */
const FRESH = {id: 'fresh', label: 'Новое 24.12', refs: [
  ['helper', 'Помощник на день: механик во дворе'],
  ['helper_second', 'Помощник на день: вторая поломка'],
  ['helper_card', 'Помощник на день: карточка'],
  ['diag_drive', 'Вездеход: код О-21, из-за руля'],
  ['diag_rover_battery', 'Вездеход: батарея, Б-11'],
  ['diag_rover_wheel', 'Вездеход: мотор-колесо, К-41'],
  ['diag_rover_motor', 'Вездеход: блок тяги, М-31'],
  ['diag_rover_computer', 'Вездеход: бортовой блок, В-51'],
  ['diag_rover_steer', 'Вездеход: рулевой привод, Р-61'],
  ['diag_truck_cooler', '«Вол»: охлаждение, О-21'],
  ['diag_truck_wheel', '«Вол»: мотор-колесо, К-41'],
  ['diag_apc_gun', '«Рысь»: привод башни, П-71'],
  ['diag_apc_computer', '«Рысь»: бортовой блок, В-51'],
  ['diag_buggy_gun', 'Багги: привод башни, П-71'],
  ['diag_buggy_battery', 'Багги: батарея, Б-11'],
  ['sorter-work', 'Зал «Перевала», смена идёт'],
  ['cargo_yard', 'Семь контейнеров: открыть и взять'],
  ['folk_hall', 'Умирает любой: карабин в руках'],
  ['folk_body', 'Обыскать тело'],
  ['hands_pack', 'Свои вещи: рюкзак открыт'],
  ['watch-court', 'Оружие на людях: двор 7'],
  ['watch-gate', 'Рамка: в сумке запрещённый чип'],
  ['watch-blind', 'Камера и её щит'],
  ['store_city_home', 'Хранилище: дюжина вещей'],
  ['outpost-entrance', 'Рудник «Рудный-7» в кратере'],
  ['map_city', 'Карта города'],
  ['map_station', 'Карта станции'],
  ['lock_out', 'Шлюз: изнутри наружу'],
  ['lock_in', 'Шлюз: снаружи внутрь'],
  ['gunkit_fold', 'Складное оружие: F'],
  ['gunkit', 'Микроверстак из рюкзака'],
  ['shop-city-arms', 'Город: купить оружие'],
  ['shop-city-modules', 'Город: купить модуль'],
  ['shop-city-food', 'Город: купить и съесть'],
  ['convoy-mend', 'Конвой: колесо у обочины'],
].map(([id, label]) => ({id, label}))};

/** The ?start= names of the first debug starts (README), as entry ids. */
export const ALIASES = {
  'city-pad': 'city-pad-1', seat: 'city-pad-1-seat', 'station-deck': 'station-pad-1',
  'belt-pad': 'belt-pad-1', 'moon-pad': 'settlement-pad-1',
};

export function createDebug({core, game, view, work, devices, autopilot, home, region, tram, hangars}) {
  const g = game.g;
  const places = g.places;
  const dash = (s) => s.replace(/_/g, '-');
  const entries = [];
  const add_ = (group, id, label, run, expect = {}) => entries.push({group, id, label, run, expect});

  // ---------------------------------------------------------------- helpers

  const act = (a) => {
    const r = JSON.parse(core.act(JSON.stringify(a)));
    if (!r.ok) throw new Error(`${a.kind}: ${r.reason}`);
    return r;
  };
  /** Stop what the body and the ship were doing: no hold, no mode, no keys. */
  function quiet() {
    const W = work.W;
    // Take the news of the world so far (a drop-out, a receipt), then hush it.
    W.qtLog = JSON.parse(core.log()); W.qtT = g.t;
    work.step(0);
    if (work.items.held.id) work.items.release();
    region?.hands?.tools?.rest(); // what the hand works with goes where it is worn
    W.tool = null;
    const M = work.mining.M;
    if (M.collecting || M.firing) { M.collecting = null; M.firing = false; }
    M.on = false; M.scan = null; M.pinged = []; M.aim = null;
    W.autoLaser = null;
    autopilot?.stop?.();
    g.flight.fill(0); g.flight[7] = 1;
    g.qtMode = false; g.anim = null; g.keys.clear(); g.toast = null;
    game.setStern(false);
    g.bHeld = 0; g.bFired = false;
    if (devices.wrist.open) devices.wrist.toggle(false);
    if (g.pose) region?.vehicles.drop?.();
    g.pose = null; g.crouch = false; g.body.crouch = 0;
  }
  /** The multitool or the carbine in the hand, ready. */
  function tool(kind) {
    region?.refresh();
    if (region?.hands?.tools && !region.hands.tools.raise(kind)) throw new Error(`нет при себе: ${kind}`);
  }
  /** The ship moved in the core: read it and move the frames along. */
  function sync() {
    g.lastEye = null;
    game.step(0);
    g.lastEye = null;
    work.W.refresh();
  }
  /** The floor under (x, z) of a place frame: the highest top not above `hint` + a step. */
  function floorAt(f, x, z, hint) {
    const r = BODY.radius - 0.05;
    let best = -Infinity;
    for (const c of f.colliders(x - 0.4, z - 0.4, x + 0.4, z + 0.4)) {
      if (c.type === 'obb') continue;
      const [x0, z0, x1, z1] = c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.min[0], c.min[1], c.max[0], c.max[1]];
      if (!(x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1)) continue;
      const top = c.type === 'box' ? c.max[1] : c.y;
      if (top <= hint + BODY.step && top > best) best = top;
    }
    const gr = f.ground ? f.ground(x, z) : -Infinity;
    if (gr <= hint + BODY.step && gr > best) best = gr;
    return best > -Infinity ? best : hint;
  }
  const walkY = (place) => places[place]?.walk?.y ?? 0;
  /** The body on its feet in a place frame at (x, z), looking at a local point. */
  function standAt(place, x, z, lookAt, {hint, pitch} = {}) {
    const f = g.frames[place];
    g.seated = false; g.anim = null;
    g.frame = f;
    const y = floorAt(f, x, z, hint ?? walkY(place));
    const b = g.body;
    b.pos = [x, y, z]; b.vel = [0, 0, 0]; b.grounded = true; b.air = 0;
    const yp = yawPitchOf(sub(lookAt, [x, y + BODY.eye, z]));
    b.yaw = yp.yaw; b.pitch = pitch ?? Math.max(-0.6, Math.min(0.5, yp.pitch));
    return {frame: place, pos: b.pos.slice(), seated: false};
  }
  /** The body in the pilot's seat. */
  function seat() {
    g.anim = null;
    g.frame = g.shipFrame;
    g.seated = true;
    g.head = {yaw: 0, pitch: 0};
    g.body.pos = view.ship.anchors.seatExit.slice(); g.body.vel = [0, 0, 0];
    g.stairTarget = 0;
    const landed = game.ship.mode === MODE.landed;
    g.gearTarget = landed ? 1 : 0;
    game.setStern(false);
    view.ship.set({stair: 0, gear: landed ? 1 : 0});
    g.seatHintUntil = g.t + 12;
    return {frame: 'ship', pos: g.body.pos.slice(), seated: true};
  }
  /** On the deck of the bay, looking along the vehicle that stands there. */
  function standInBay([x, z]) {
    g.seated = false; g.anim = null; g.frame = g.shipFrame;
    Object.assign(g.body, {pos: [x, -2.5, z], vel: [0, 0, 0], yaw: 0.42, pitch: -0.12, grounded: true, air: 0});
    return {frame: 'ship', pos: g.body.pos.slice(), seated: false};
  }
  /** The stair down and the gear out: the ship stands open on its pad. */
  function shipOpen(cargo = false) {
    g.stairTarget = 1; g.gearTarget = 1; game.setStern(cargo);
    view.ship.set({stair: 1, gear: 1});
  }
  const shipSys = (p) => add(game.ship.pos, qrot(game.ship.q, p));
  const padOf = (place, pad) => places[place].pads.find((p) => p.id === pad);
  /** The ship on a pad (the core's act), unless it already stands on it. */
  function shipTo(place, pad, name) {
    act({kind: 'debug_warp', place, pad, name});
    sync();
  }
  /** The ship at the place's first pad if it stands elsewhere; else only the body moves. */
  function shipNear(place, name) {
    const S = game.ship;
    const here = S.mode === MODE.landed && S.landedPlace >= 0 && g.order[S.landedPlace] === place;
    if (here) { act({kind: 'debug_warp', name}); sync(); return; }
    shipTo(place, places[place].pads[0].id, name);
  }
  function shipInSpace(pos, forward, up, name) {
    act({kind: 'debug_warp', pos, forward: norm(forward), up: norm(up), name});
    sync();
  }
  /** Where to stand at a terminal: in front of its screen, looking at it. */
  function terminalSpot(place, t) {
    const live = work.terminals.byId[t.id];
    const c = live ? live.center : t.pos;
    const n = live ? live.n : norm(t.facing ?? [0, 0, 1]);
    const d = t.kind === 'cargo' && !live ? 1.6 : 1.25;
    return {x: c[0] + n[0] * d, z: c[2] + n[2] * d, look: c};
  }
  function atTerminal(place, tid) {
    const t = places[place].terminals.find((x) => x.id === tid);
    const s = terminalSpot(place, t);
    return standAt(place, s.x, s.z, s.look, {hint: t.floor});
  }
  /** On foot in front of the ship's nose on its pad, the ship in view. */
  function byShip(place, pad) {
    const p = padOf(place, pad).center;
    shipOpen();
    return standAt(place, p[0] + 1.5, p[2] - 13, [p[0], p[1] + 2.5, p[2]], {hint: p[1]});
  }
  const hangarOf = (place, pos) => (places[place].hangars ?? []).find((h) => Math.abs(pos[0] - h.center[0]) <= h.size[0] / 2 && Math.abs(pos[2] - h.center[2]) <= h.size[1] / 2);
  const padName = (place, pad) => (pad.open && !/^Площадка/.test(pad.name) ? `Площадка ${pad.name}` : pad.name);
  const beacon = (id) => JSON.parse(core.beacons()).find((d) => d.id === id)?.pos;
  /** Out of the place's quantum arrival point, facing it (as the drive leaves you). */
  function arrival(place, name) {
    const f = g.frames[place];
    const p = f.toSys(places[place].qt_arrival);
    const fwd = sub(f.origin, p);
    const up = place === 'city' ? f.dirToSys([0, 0, -1]) : f.dirToSys([0, 1, 0]);
    shipInSpace(p, fwd, up, name);
    return {...seat(), shipPos: p};
  }

  // ---------------------------------------------------------------- the places

  for (const grp of PLACE_GROUPS) {
    const P = places[grp.place];
    if (!P) continue;
    const pid = grp.place;
    const pre = dash(pid);
    // The hab's exit (the spawn), facing the way out.
    const sp = P.spawn;
    const out = P.walk?.points?.[1] ?? [sp[0], sp[2] - 10];
    if (pid === 'city' && P.home) cityHome(P);
    else if (!grp.noHab) add_(grp.id, `${pre}-hab`, 'Выход из жилья', () => {
      shipNear(pid, `${pre}-hab`);
      return standAt(pid, sp[0], sp[2], [out[0], sp[1], out[1]], {hint: sp[1] - 1.8, pitch: -0.05});
    });
    // Every terminal.
    for (const t of P.terminals) {
      const h = hangarOf(pid, t.pos);
      const hp = h && P.pads.find((p) => p.hangar === h.id);
      const label = hp && !t.name.includes(hp.number) ? `${t.name} · ${hp.name}` : t.name;
      add_(grp.id, dash(t.id), label, () => { shipNear(pid, dash(t.id)); return atTerminal(pid, t.id); }, {terminal: t.id});
    }
    // Every pad and hangar: on foot by the ship, and in the seat.
    for (const pad of P.pads) {
      const id = dash(pad.id);
      add_(grp.id, id, `${padName(pid, pad)} · у судна`, () => { shipTo(pid, pad.id, id); return byShip(pid, pad.id); }, {pad: [pid, pad.id]});
      add_(grp.id, `${id}-seat`, `${padName(pid, pad)} · в кресле`, () => { shipTo(pid, pad.id, `${id}-seat`); return seat(); }, {pad: [pid, pad.id]});
    }
  }
  /**
   * The city's start of the day (showcase, 22.12): the apartment, its window,
   * the lift, the hall of the house and every room of the walk through the
   * port to the ship (models/hub.json).
   */
  function cityHome(P) {
    const H = P.home, FY = H.fy, Y = P.walk?.y ?? 20;
    const hq = (P.decor ?? []).find((d) => d.kind === 'gate');
    const at = (id, label, x, z, look, o = {}) => add_('city', id, label, () => {
      shipNear('city', id);
      if (o.lift != null) home?.setLift(o.lift);
      if (o.door) home?.openDoor(true);
      const r = standAt('city', x, z, look, {hint: o.hint ?? Y, pitch: o.pitch});
      o.after?.();
      return r;
    });
    const w = H.wake;
    at('city-hab', 'Квартира · начало дня', w.stand[0], w.stand[2], [w.stand[0] + 10, FY + 1.6, w.stand[2] + 0.5], {hint: FY, lift: 1, pitch: -0.04});
    at('city-home-wake', 'Квартира · проснуться (на кровати)', w.stand[0], w.stand[2], [w.stand[0] + 10, FY + 1.6, w.stand[2] + 0.5], {hint: FY, lift: 1, after: () => home?.startDay()});
    const [[wx, wz]] = H.paths.window, [[dx, dz]] = H.paths.door;
    at('city-home-window', 'Квартира · окно, вид на город', wx, wz, [hq.x, FY + 60, hq.z], {hint: FY, lift: 1, pitch: 0.02});
    at('city-home-kitchen', 'Квартира · от двери: кухня, костюм, кровать', dx, dz, [dx + 4, FY + 1.2, dz - 3], {hint: FY, lift: 1});
    at('city-home-corridor', 'Ярус 7 · коридор к лифту', 46, -67.7, [66, FY + 1.6, -67.7], {hint: FY, lift: 1, door: true});
    at('city-lift-top', 'Лифт · кабина наверху (E — вниз)', 67.8, -67.7, [hq.x, FY - 20, hq.z], {hint: FY, lift: 1, door: true, pitch: -0.05});
    at('city-lobby', 'Вестибюль · у лифта', 62, -67.7, [40, Y + 1.6, -66], {lift: 0});
    at('city-court', 'Двор 7 · лапша, скамьи, щель в небо', 41, -42.5, [52, Y + 2.4, -34]);
    at('city-shaft', 'Колодец · грузовая шахта', 14.6, -42.6, [4, Y + 0.6, -28], {pitch: -0.06});
    at('city-passage', 'Проход 2 · лавки, магазин', -1.5, -25.4, [-20, Y + 1.6, -24.4]);
    at('city-crossing', 'Развилка · к терминалу и ангарам', -29.4, -26.4, [-32.5, Y + 2, -12]);
    at('city-hall', 'Терминал 1 · окно в машинный зал', -36, -16.5, [-70, Y + 1.9, -18]);
    at('city-engine', 'Терминал 1 · у окна, машинный зал', -57, -19.4, [-60, Y - 4, -36], {pitch: -0.2});
    at('city-gate', 'Досмотр · выход к судам', -80.5, -16.6, [-100, Y + 1.6, -16.5]);
    at('city-berth', 'Площадка 1 · причал у судна', -103.5, -16.4, [-140, Y + 3, 0]);
    const line = tram?.of('city');
    for (const q of line?.line.stops ?? []) {
      const [x, y, z] = q.origin, name = q.id === 'home' ? '' : `-${q.id}`;
      at(`city-stop${name}`, `Кольцо 1 · платформа «${q.name}»`, x + 9.6, z + 3.4, [x - 12, y + 1.7, z + 1.2], {hint: y});
      at(`city-lookout${name}`, `Кольцо 1 · смотровая «${q.name}»`, x - 20.6, z + 1.4, [x - 60, y - 14, z - 90], {hint: y, pitch: -0.12});
    }
    if (line) at('city-to-train', 'Проход к поездам', 59.4, -71.6, [59.4, Y + 1.6, -96]);
    if (line) add_('city', 'city-tram', 'Кольцо 1 · в вагоне', () => {
      shipNear('city', 'city-tram');
      g.seated = false; g.anim = null;
      line.board(0, 0, [0, 0, -5.8]);
      g.body.yaw = 0; g.body.pitch = -0.02; g.body.grounded = true;
      return {frame: 'tram', pos: g.body.pos.slice(), seated: false};
    });
    at('city-service', 'Технический ход · к ангарам А1 и А2', -31.2, -8.5, [-31.2, Y + 1.5, 30]);
    // The storey of boxes under А1 and А2 (hangars.mjs, ADR 0098).
    if (hangars) {
      at('city-storey-lift', 'Технический ход · лифт в холл', 34, 54.4, [37, Y + 1.4, 56], {after: () => hangars.setCar(0)});
      at('city-storey', 'Этаж боксов · галерея под потолком', 37, 50, [20, -17, 34], {hint: -10.5, after: () => hangars.setCar(1)});
      at('city-storey-mouth', 'Этаж боксов · у подъёмника А1', 11, 47, [2, -17, 81], {hint: -20.3});
      // The hall of the stairs; the deep hangar with the ship at home (ADR 0099, ADR 0104).
      const own = (id, label, x, z, look, o = {}) => add_('city', id, label, () => {
        act({kind: 'debug_warp', place: 'city', pad: 'city_hangar_1_pad', home: true, crates: !!o.crates, car: o.car ?? 'store', name: id}); sync();
        if (o.open) shipOpen(o.open === 'cargo');
        if (o.drive) return region.vehicles.jumpInto('own_rover', 0);
        if (o.bay) return standInBay(o.bay);
        if (o.lift != null) hangars.setCar(o.lift, 1);
        return o.seat ? seat() : standAt('city', x, z, look, {hint: o.hint ?? -160.3, pitch: o.pitch});
      });
      own('city-own-hall', 'Холл порта · окно в шахту комнаты, лифт в личный ангар', 44, -4, [35, -18, -9], {hint: -20.3, lift: 0});
      own('city-own-hangar', 'Личный ангар в глубине · судно дома', 44, -60, [26, -156, -56], {open: true, lift: 1});
      own('city-own-terminal', 'Личный ангар · у терминала кораблей', 44.5, -45.4, [44.5, -158.9, -47]);
      own('city-own-shop', 'Личный ангар · мастерская', 72, -86, [64, -158.6, -95]);
      own('city-own-field', 'Личный ангар · пульт крана, ящики на грузовом лифте', 59, -51.6, [59, -159, -54], {crates: true});
      own('city-own-lift', 'Личный ангар · у киоска грузового лифта, «Сурок» внизу', 80.1, -64.5, [86, -159.3, -65.6]);
      own('city-own-car', 'Личный ангар · за рулём «Сурка» на плите лифта', 0, 0, null, {car: 'plate', open: 'cargo', drive: true});
      own('city-own-ramp', 'Личный ангар · за рулём перед рампой судна', 0, 0, null, {car: 'hall', open: 'cargo', drive: true});
      own('city-own-bay', 'Трюм · «Сурок» в замках палубы', 0, 0, null, {car: 'bay', open: 'cargo', bay: [1.72, 7.6]});
      own('city-own-balcony', 'Личный ангар · балкон над колодцем, лифт в холл', 48, -30, [30, -150, 20], {lift: 1});
      own('city-own-seat', 'Личный ангар · в кресле судна', 0, 0, null, {seat: true});
      at('city-ships-a1', 'Ангар А1 · у терминала кораблей', -17.3, 64.4, [-17.3, Y + 1.4, 62.95]);
      at('city-ships-a2', 'Ангар А2 · у терминала кораблей', 52.7, 64.4, [52.7, Y + 1.4, 62.95]);
      add_('city', 'city-port-approach', 'Порт · заход, 900 м, ангар по T', () => {
        const f = g.frames.city, p = f.toSys([-900, 60, 420]);
        shipInSpace(p, sub(f.toSys([2, 28, 160]), p), f.dirToSys([0, 1, 0]), 'city-port-approach');
        return {...seat(), shipPos: p};
      });
    }
  }

  // The deck view of the main station: on Д1 beside the ship, toward the planet.
  if (places.station) {
    add_('station', 'station-deck-view', 'Палуба Д1 · вид на планету', () => {
      shipTo('station', 'station_pad_1', 'station-deck-view');
      shipOpen();
      return standAt('station', 9.5, -12.5, [60, -8, -16], {pitch: -0.12});
    }, {pad: ['station', 'station_pad_1']});
    berthD1();
  }
  /**
   * Berth Д1 (showcase stage 3, 22.12): the approach on its corridor (the
   * dispatcher clears the pad within 3 km), the stair's foot, the glass
   * walkway, the gallery window, the concourse door, a look from outside.
   */
  function berthD1() {
    const pad = padOf('station', 'station_pad_1');
    if (!pad) return;
    const inSpace = (id, label, p, look) => add_('station', id, label, () => {
      resetAtc();
      const f = g.frames.station;
      const pos = f.toSys(p);
      const fwd = sub(f.toSys(look), pos);
      shipInSpace(pos, fwd, f.dirToSys([0, 1, 0]), id);
      return {...seat(), shipPos: pos};
    });
    inSpace('station-d1-approach-3km', 'Д1 · заход, 2,9 км (диспетчер)', [-1320, 550, 2540], [0, 30, 0]);
    inSpace('station-d1-approach-500m', 'Д1 · заход, 500 м по огням', [-30, 200, 470], [0, 20, 0]);
    inSpace('station-d1-approach-150m', 'Д1 · заход, 150 м над палубой', [0, 80, 150], [0, 8, -10]);
    inSpace('station-d1-flyby', 'Д1 · вид со стороны', [-150, 60, 140], [0, 4, -22]);
    const onFoot = (id, label, x, z, look, pitch) => add_('station', id, label, () => {
      shipTo('station', 'station_pad_1', id);
      shipOpen();
      return standAt('station', x, z, look, {pitch});
    }, {pad: ['station', 'station_pad_1']});
    onFoot('station-d1-stair', 'Д1 · у трапа, к вестибюлю', 0.9, -12.6, [0, 3.2, -60]);
    onFoot('station-d1-deck', 'Д1 · между баками и судном', -13.2, 12.5, [-20, 3.4, -14]);
    onFoot('station-d1-walkway', 'Д1 · стеклянный переход, планета внизу', 1.2, -33.5, [16, -6, -25]);
    onFoot('station-d1-concourse', 'Станция · вестибюль Д1', 1.6, -41.2, [-1.6, 1.7, -54]);
    onFoot('station-cafe', 'Станция · столовая «Орбита»', 9.4, -47.2, [17.4, 1.2, -41]);
    onFoot('station-d1-gallery', 'Станция · галерея, окно на планету', 12.6, -36.4, [80, -22, -14]);
    onFoot('station-lock', 'Станция · шлюз', -0.8, -53.4, [0.6, 1.8, -70]);
    onFoot('station-hall', 'Станция · сортировочный зал', 6.9, -78.2, [-1.4, 1.5, -66]);
    onFoot('station-pit', 'Станция · карусель, вниз', -2.6, -64.9, [0.6, -4.6, -71]);
    onFoot('station-goods', 'Станция · магазин', 8.2, -66, [12.6, 1.5, -72.4]);
    onFoot('station-works', 'Станция · цех', -13.6, -72.4, [-21, 1.4, -70.4]);
    onFoot('station-quarters', 'Станция · жилой ряд', 6.9, -100.2, [6.4, 1.6, -80]);
    onFoot('station-bunks', 'Станция · капсулы', 5.6, -104.6, [-4, 1.2, -106.8]);
    onFoot('station-ledge', 'Станция · ход к докам Д2 и Д3', -7.2, -58.2, [-40, 1.7, -58.2]);
    ringLine(onFoot);
  }
  /**
   * The line «Виток» and the quarter «Полночь» in the station's ring (showcase
   * stage 11): the halt behind the capsules, a wagon, every room of the
   * quarter (models/quarter.json) and its two lookouts.
   */
  function ringLine(onFoot) {
    const line = tram?.of('station');
    if (!line) return;
    onFoot('station-to-train', 'Проход к поездам', 13.3, -107.6, [13.3, 1.6, -130]);
    const at = stopPlace(line.line.stops[0]), foot = (x, z) => { const p = at.out([x, 0, z]); return [p[0], p[2]]; };
    onFoot('station-halt', 'Виток · платформа «Грузовой район»', ...foot(9.6, 3.4), at.out([-12, 1.7, 1.2]));
    const ride = (id, label, after) => add_('station', id, label, () => {
      shipTo('station', 'station_pad_1', id);
      g.seated = false; g.anim = null;
      // The train that is `after` seconds out of the cargo district now.
      const k = [...Array(line.line.trains ?? 6).keys()].reduce((b, i) => { const w = (j) => Math.abs(line.line.eta(g.S.t, j, 1) - (line.line.leg(1) - after)); return w(i) < w(b) ? i : b; }, 0);
      line.board(k, 0, [0, 0, -5.8]);
      g.body.yaw = 0; g.body.pitch = -0.02; g.body.grounded = true;
      return {frame: 'tram', pos: g.body.pos.slice(), seated: false};
    });
    ride('station-tram', 'Виток · в вагоне, к кольцу', 8);
    const [qx, Q, qz] = QUARTER.at;
    const inRing = (id, label, x, z, look, pitch) => add_('station', id, label, () => {
      shipTo('station', 'station_pad_1', id);
      return standAt('station', qx + x, qz + z, [qx + look[0], Q + look[1], qz + look[2]], {hint: Q, pitch});
    }, {pad: ['station', 'station_pad_1']});
    inRing('ring-platform', 'Кольцо · платформа прибытия', 21.4, 9.2, [24, 1.7, -14]);
    inRing('ring-back', 'Кольцо · платформа к причалу Д1', -21.4, -9.2, [-24, 1.7, 14]);
    inRing('ring-square', 'Кольцо · площадь «Полночь»', 4.4, 0.4, [-6, 4.4, -4]);
    inRing('ring-lane', 'Кольцо · Лапшичный переулок', 0.2, -7.4, [0, 2.6, -30]);
    inRing('ring-noodle', 'Кольцо · лапшичная «Ким и дочери»', 2.7, -9.9, [8, 1.4, -16.4]);
    inRing('ring-bar', 'Кольцо · бар «Второй пилот»', -4.9, -19.6, [-14, 1.5, -20.6]);
    inRing('ring-lookout', 'Кольцо · смотровая «Подъём»', 1.6, -32.4, [2, 16, -200]);
    inRing('ring-lookout-down', 'Кольцо · смотровая «Подъём», вниз', -4.6, -35.2, [-20, -70, -130]);
    inRing('ring-lane-south', 'Кольцо · Тихий переулок', 0, 7, [0, 2.4, 30]);
    inRing('ring-shop', 'Кольцо · лавка старых вещей', 2.7, 14.4, [7.4, 1.4, 11.4]);
    inRing('ring-arcade', 'Кольцо · аркада «Ринг»', -4.4, 17.5, [-10, 1.4, 17]);
    inRing('ring-lookout-south', 'Кольцо · смотровая «Спуск»', 1.6, 32.4, [2, 16, 200]);
  }

  // The outpost «Рудный-7» (showcase stage 5): the landing, the entrance with
  // the carbine, the fight in progress.
  if (places.outpost) {
    const outpost = (stage, name) => {
      const r = act({kind: 'debug_setup', scenario: 'outpost', stage, name});
      sync();
      work.step(0);
      g.toast = null;
      return r;
    };
    const carbine = () => {
      const F = work.fight.F;
      tool('carbine'); F.draw = 1; F.aim = 0;
    };
    const pad = ['outpost', places.outpost.pads[0].id];
    add_('outpost', 'outpost-approach', 'Аванпост: посадка', () => {
      const r = outpost('approach', 'outpost-approach');
      return {...seat(), shipPos: game.ship.pos.slice(), result: r};
    }, {scenario: 'outpost', stage: 'approach'});
    add_('outpost', 'outpost-entrance', 'Аванпост: у входа, карабин в руках', () => {
      const r = outpost('pad', 'outpost-entrance');
      shipOpen();
      carbine();
      return {...standAt('outpost', 1.5, 47, [-1, 1.4, 12]), result: r};
    }, {scenario: 'outpost', stage: 'pad', pad});
    add_('outpost', 'outpost-fight', 'Аванпост: бой идёт', () => {
      const r = outpost('fight', 'outpost-fight');
      shipOpen();
      carbine();
      return {...standAt('outpost', -3.6, 40.4, [-1, 1.3, 12.4]), result: r};
    }, {scenario: 'outpost', stage: 'fight', pad});
  }

  // ---------------------------------------------------------------- space

  add_('space', 'orbit', 'Орбита: 300 км над городом', () => {
    shipInSpace([0, R_P + 300_000, 0], [0, -1, -1], [0, 1, -1], 'orbit');
    return {...seat(), shipPos: [0, R_P + 300_000, 0]};
  });
  if (places.city) add_('space', 'city-approach', 'Город · подход (30 км)', () => arrival('city', 'city-approach'));
  if (places.station) add_('space', 'station-approach', 'Перед главной станцией · прибытие', () => arrival('station', 'station-approach'));
  add_('space', 'moon-beacon', 'Луна · ближний маяк (−Y)', () => moonBeacon('moon-beacon'));
  add_('space', 'marker', 'Контрольный камень · 800 м', () => {
    const ny = beacon('moon_ny');
    const p = add(ny, [2200, 0, 0]);
    shipInSpace(p, [1, 0, 0], [0, -1, 0], 'marker');
    return {...seat(), shipPos: p};
  });
  if (places.settlement) add_('space', 'settlement-approach', 'Купол · подход', () => arrival('settlement', 'settlement-approach'));
  // The belt station's rooms (models/belt.json): the ship waits in hangar 1.
  if (places.belt_station) {
    const inBelt = (id, label, x, z, look, pitch) => add_('belt', id, label, () => {
      shipTo('belt_station', 'belt_pad_1', id);
      shipOpen();
      return standAt('belt_station', x, z, look, {pitch});
    }, {pad: ['belt_station', 'belt_pad_1']});
    inBelt('belt-quarters', 'Пояс · каюты смены', -401, 27.6, [-401.6, 1.5, 44]);
    inBelt('belt-crusher', 'Пояс · зал дробилки', -390.4, 51, [-401, 1.4, 63]);
    inBelt('belt-pit', 'Пояс · барабаны, вниз', -397.4, 53.8, [-399.4, -4.6, 61]);
    inBelt('belt-window', 'Пояс · окно в приёмку льда', -406.6, 66.6, [-430, -6, 58]);
    inBelt('belt-refinery-hall', 'Пояс · переработка', -385.8, 63.1, [-376, 1.6, 67.6]);
    inBelt('belt-workshop-hall', 'Пояс · мастерская', -376.4, 75.6, [-382.6, 1.3, 82.4]);
    inBelt('belt-lane', 'Пояс · проход к ангару 1', -396, 74.6, [-396, 1.6, 100]);
  }
  // The moon town's rooms (models/mine.json): the ship waits on pad 1.
  if (places.settlement) {
    const inMoon = (id, label, x, z, look, pitch) => add_('moon', id, label, () => {
      shipTo('settlement', 'settlement_pad_1', id);
      shipOpen();
      return standAt('settlement', x, z, look, {pitch});
    }, {pad: ['settlement', 'settlement_pad_1']});
    inMoon('moon-quarters', 'Купол · каюты смены', -29.4, 361.4, [-29.4, 1.5, 350]);
    inMoon('moon-shaft', 'Купол · галерея над стволом', -11, 351.4, [-20, -8, 260]);
    inMoon('moon-shaft-down', 'Купол · ствол, вниз', -30, 351.2, [-8, -90, 300]);
    inMoon('moon-gallery', 'Купол · галерея вдоль', -34, 354.2, [4, 1.6, 353.4]);
    inMoon('moon-drill', 'Купол · буровой зал', -6.4, 361.8, [4, 2.2, 374]);
    inMoon('moon-lane', 'Купол · проход к ангару А1', -17, 391.6, [-46, 1.6, 392.6]);
    inMoon('moon-lock', 'Купол · шлюз', 0, 395, [0, 1.6, 440]);
    inMoon('moon-refinery', 'Купол · переработка', -6.4, 409.6, [-24, 1.6, 414]);
    inMoon('moon-workshop', 'Купол · мастерская', 6.6, 409.6, [22, 1.5, 415]);
  }
  if (places.belt_station) {
    add_('space', 'belt-arrival', 'Поясная станция · прибытие', () => arrival('belt_station', 'belt-arrival'));
    add_('space', 'belt-field', 'Поле добычи · 1,5 км', () => {
      const f = g.frames.belt_station;
      const a = f.toSys(places.belt_station.qt_arrival);
      const rocks = JSON.parse(core.rocks_near(a[0], a[1], a[2], 12_000)).filter((r) => r.id.startsWith('field_'));
      const c = rocks.reduce((s, r) => add(s, r.center.map((v) => v / rocks.length)), [0, 0, 0]);
      const p = add(c, norm(sub(a, c)).map((v) => v * 1500));
      shipInSpace(p, sub(c, p), sub(p, MOON_C), 'belt-field');
      return {...seat(), shipPos: p};
    });
    add_('space', 'short-line', 'Короткая линия · 25 км до засады', () => {
      const P = JSON.parse(core.pirates()).pirates[0];
      const a = beacon('belt_station'), b = beacon('station');
      const dir = norm(sub(b, a));
      const p = add(P.home, dir.map((v) => v * -25_000));
      shipInSpace(p, dir, cross(dir, [0, 0, 1]), 'short-line');
      return {...seat(), shipPos: p};
    });
  }
  if (places.belt_station) {
    add_('space', 'pirate-fight', 'Космос: бой с пиратом', () => {
      const r = act({kind: 'debug_setup', scenario: 'pirate_fight', name: 'pirate-fight'});
      sync();
      work.step(0);
      g.toast = null;
      return {...seat(), shipPos: game.ship.pos.slice(), result: r};
    }, {scenario: 'pirate_fight'});
  }
  /** At the moon's near beacon (−Y), the nose 26° off its centre: the limb across the canopy. */
  function moonBeacon(name) {
    const ny = beacon('moon_ny');
    const a = 26 * Math.PI / 180;
    shipInSpace(ny, [Math.sin(a), Math.cos(a), 0], [Math.cos(a), -Math.sin(a), 0], name);
    return {...seat(), shipPos: ny};
  }

  // ---------------------------------------------------------------- the stages

  /** A stage from the core; its own news (a wear, a receipt) is not shown as toasts. */
  const setup = (scenario, name) => {
    const r = act({kind: 'debug_setup', scenario, name});
    sync();
    work.step(0);
    g.toast = null;
    return r;
  };
  const stage = (id, label, run, expect) => add_('stages', id, label, run, {stage: true, ...expect});
  stage('stage-freight', 'Перевозка: контракт взят, ящики на лифте Д1', () => {
    const r = setup('freight', 'stage-freight');
    shipOpen(true);
    tool('multitool');
    const t = places.station.terminals.find((x) => x.id === 'station_cargo');
    return {...standAt('station', t.pos[0] - 4.6, t.pos[2], [t.pos[0], 0.7, t.pos[2]], {pitch: -0.28}), result: r};
  }, {scenario: 'freight'});
  stage('stage-freight-loaded', 'Перевозка: ящики в кассете, в кресле — F', () => {
    const r = setup('freight_loaded', 'stage-freight-loaded');
    return {...seat(), result: r};
  }, {scenario: 'freight_loaded'});
  stage('stage-freight-deliver', 'Перевозка: сели в городе, у двери «ГРУЗ»', () => {
    const r = setup('freight_deliver', 'stage-freight-deliver');
    shipOpen(true);
    tool('multitool');
    // At the stern, the beam on the crates in the cassette's front row.
    const f = g.frames.city;
    const spot = f.toLocal(shipSys([0.3, -2, 9.8]));
    const crate = f.toLocal(shipSys([0, -1.9, 3.2]));
    return {...standAt('city', spot[0], spot[2], crate, {hint: padOf('city', 'city_pad_1').center[1]}), result: r};
  }, {scenario: 'freight_deliver'});
  stage('stage-mining', 'Добыча: в поле, руда и лёд перед носом', () => {
    const r = setup('mining', 'stage-mining');
    const s = seat();
    work.mining.toggle();
    work.mining.ping();
    return {...s, shipPos: r.pos, result: r};
  }, {scenario: 'mining'});
  stage('stage-refining', 'Переработка: 800 кг руды и 600 кг льда на складе', () => {
    const r = setup('refining', 'stage-refining');
    shipOpen();
    return {...atTerminal('belt_station', 'belt_refinery'), result: r};
  }, {scenario: 'refining'});
  stage('stage-refining-done', 'Переработка: работа готова — «Забрать»', () => {
    const r = setup('refining_done', 'stage-refining-done');
    shipOpen();
    return {...atTerminal('belt_station', 'belt_refinery'), result: r};
  }, {scenario: 'refining_done'});
  stage('stage-craft', 'Крафт: у верстака, 90 кг металла', () => {
    const r = setup('craft', 'stage-craft');
    shipOpen();
    return {...atTerminal('belt_station', 'belt_bench'), result: r};
  }, {scenario: 'craft'});
  stage('stage-repair', 'Ремонт: силовой блок 55, запасной на складе', () => {
    const r = setup('repair', 'stage-repair');
    shipOpen();
    return {...atTerminal('station', 'station_repair_shop'), result: r};
  }, {scenario: 'repair'});
  stage('stage-risk', 'Риск: квант с грузом, перехват через 2 с', () => {
    const r = setup('risk', 'stage-risk');
    const s = seat();
    game.loadDests();
    g.sel = g.dests.findIndex((d) => d.id === 'station');
    g.qtMode = true;
    return {...s, shipPos: game.ship.pos.slice(), result: r};
  }, {scenario: 'risk'});
  stage('stage-scale-city', 'Масштаб: в кресле на Площадке 1, город вокруг', () => {
    shipTo('city', 'city_pad_1', 'stage-scale-city');
    return seat();
  }, {pad: ['city', 'city_pad_1']});
  stage('stage-scale-station', 'Масштаб: в кресле на Д1, планета под станцией', () => {
    shipTo('station', 'station_pad_1', 'stage-scale-station');
    return seat();
  }, {pad: ['station', 'station_pad_1']});
  stage('stage-scale-moon', 'Масштаб: у ближнего маяка Луны', () => moonBeacon('stage-scale-moon'));

  // ---------------------------------------------------------------- the moon's district (GAMEPLAY.md)

  const DISTRICT = [{id: 'stories', label: 'Истории'}, {id: 'district', label: 'Округ «Купол»'}, {id: 'roads', label: 'Техника и дороги'}];
  if (region) {
    /**
     * An entry of a part: {id, label, group, scenario?, stage?, pad?, at, after?};
     * pad: [place, pad] — the ship comes there with the body.
     * at: {place, terminal} | {place, spot, d?, look?} | {place, x, z, look,
     * hint?, pitch?} | {car, seat?} | {xz: [x, z], yaw?} (open ground) |
     * {lie: [place, bed]} | {aboard: [x, y, z], look, pad: [place, pad]} (in
     * the ship) | {done: {frame, pos, seated}}. The parts give them as `jumps`.
     */
    const goTo = (at, r, id) => {
      if (!at) return {};
      if (at.car) return region.vehicles.jumpInto(at.car, at.seat ?? 0);
      if (at.xz) {
        g.seated = false; g.anim = null;
        const f = region.ground.lay(region.geo.point(at.xz[0], at.xz[1]));
        const want = region.ground.placeAt(region.geo.point(at.xz[0], at.xz[1]), -8);
        g.frame = want?.frame ?? f;
        const p = g.frame.toLocal(region.geo.point(at.xz[0], at.xz[1]));
        const b = g.body;
        b.pos = [p[0], (g.frame.ground?.(p[0], p[2]) ?? p[1]) + 0.02, p[2]]; b.vel = [0, 0, 0]; b.grounded = true; b.air = 0;
        b.yaw = (at.yaw ?? 0) * Math.PI / 180; b.pitch = at.pitch ?? -0.05;
        if (at.look) { const l = sub(g.frame.toLocal(region.geo.point(...at.look)), [b.pos[0], b.pos[1] + BODY.eye, b.pos[2]]); const yp = yawPitchOf(l); b.yaw = yp.yaw; b.pitch = yp.pitch; }
        return {frame: g.frame.id, pos: b.pos.slice(), seated: false};
      }
      if (at.lie) { const s = region.spot(at.lie[0], at.lie[1]); const q = standAt(at.lie[0], ...(s?.spot.exit ? [s.spot.exit[0], s.spot.exit[2]] : [s.spot.pos[0], s.spot.pos[2]]), s.spot.pos, {hint: (s.spot.exit ?? s.spot.pos)[1]}); region.rest.wakeIn?.(at.lie[0], at.lie[1]); return q; }
      if (at.terminal) return atTerminal(at.place, at.terminal);
      if (at.done) return at.done; // the part has put the body there itself (a wagon of the train)
      if (at.aboard) { // in the ship on a pad: the feet and the look in its own metres
        shipTo(at.pad[0], at.pad[1], id); shipOpen();
        g.seated = false; g.anim = null; g.frame = g.shipFrame;
        const b = g.body, yp = yawPitchOf(sub(at.look, [at.aboard[0], at.aboard[1] + BODY.eye, at.aboard[2]]));
        b.pos = at.aboard.slice(); b.vel = [0, 0, 0]; b.grounded = true; b.air = 0; b.yaw = yp.yaw; b.pitch = yp.pitch;
        return {frame: 'ship', pos: b.pos.slice(), seated: false};
      }
      if (at.spot) {
        const s = region.spot(at.place, at.spot)?.spot;
        if (!s) throw new Error(`нет точки ${at.place}/${at.spot}`);
        const yaw = (s.yaw ?? 0) * Math.PI / 180, d = at.d ?? 1.6;
        const n = s.normal ?? (s.panel ? null : null);
        const stand = s.exit ? [s.exit[0], s.exit[2]] : n ? [s.pos[0] + n[0] * d, s.pos[2] + n[2] * d] : [s.pos[0] + Math.sin(yaw) * d, s.pos[2] + Math.cos(yaw) * d];
        const look = at.look ?? s.panel ?? [s.pos[0], s.pos[1] + (['npc', 'guard'].includes(s.kind) ? 1.5 : 0.2), s.pos[2]];
        return standAt(at.place, stand[0], stand[1], look, {hint: at.hint ?? (s.exit ? s.exit[1] : s.pos[1])});
      }
      void r;
      return standAt(at.place, at.x, at.z, at.look, {hint: at.hint ?? 0, pitch: at.pitch});
    };
    for (const e of region.jumpList()) {
      add_(e.group ?? 'district', e.id, e.label, () => {
        region.hands?.empty?.(); // what was held goes to the belt or the pack
        // One start is one warp: that of a start in the ship is the ship's own, to its pad.
        const r = e.scenario ? act({kind: 'debug_setup', scenario: e.scenario, stage: e.stage ?? 'start', name: e.id}) : null;
        if (!e.scenario && !e.at?.aboard) act({kind: 'debug_warp', name: e.id, ...(e.pad ? {place: e.pad[0], pad: e.pad[1]} : {})});
        sync();
        region.refresh();
        work.step(0);
        g.toast = null;
        const at = typeof e.at === 'function' ? e.at(r) : e.at ?? r?.at;
        const out = {...goTo(at, r, e.id), result: r};
        e.after?.(r);
        return out;
      }, {scenario: e.scenario, stage: e.stage, region: true, ...(e.pad ? {pad: e.pad} : {})});
    }
  }

  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const groups = [...(region ? [FRESH, ...DISTRICT] : []), ...PLACE_GROUPS.filter((p) => places[p.place]).map((p) => ({id: p.id, label: p.label})), {id: 'space', label: 'Космос'}, {id: 'stages', label: 'Этапы'}];

  /** Jump to an entry (or an alias). Returns where the body was put, or null. */
  function jump(id) {
    const e = byId[id] ?? byId[ALIASES[id]];
    if (!e) return null;
    quiet();
    const r = e.run();
    g.warps = JSON.parse(core.state()).warps;
    g.checks.log.push({t: +g.t.toFixed(2), ev: 'debug-warp', name: e.id});
    g.lastEye = null; g.frameNo = 0;
    g.rideSpeed = 0; g.ridePrev = 0;
    game.updateDevices(0, true);
    last = {id: e.id, ...r};
    return last;
  }
  let last = null;

  // ---------------------------------------------------------------- the panel

  const ui = createPanel(groups, entries, (id) => onPick?.(id));
  let onPick = null;

  return {
    entries, groups, byId, jump, ui,
    get last() { return last; },
    set onPick(f) { onPick = f; },
    list: () => entries.map((e) => ({id: e.id, group: e.group, label: e.label, expect: e.expect})),
    /** The groups of the menu; one with `refs` names starts of the others. */
    groupList: () => groups.map((x) => ({id: x.id, label: x.label, refs: x.refs?.map((r) => r.id)})),
  };
}

/** The menu's debug panel: groups on the left, their entries on the right. */
function createPanel(groups, entries, pick) {
  const root = document.createElement('div');
  Object.assign(root.style, {position: 'fixed', left: '712px', top: '50%', transform: 'translateY(-50%)', width: '1100px', padding: '20px 24px',
    background: 'rgba(8,12,14,0.9)', border: '1px solid #24363e', borderRadius: '8px', color: '#eef3f6', fontFamily: FONT, fontSize: '20px',
    display: 'none', zIndex: 11, boxSizing: 'border-box'});
  const title = document.createElement('div');
  Object.assign(title.style, {fontSize: '24px', fontWeight: '700', display: 'flex', justifyContent: 'space-between'});
  const tl = document.createElement('span'); tl.textContent = 'Отладчик · перенос';
  const count = document.createElement('span'); Object.assign(count.style, {color: '#f0b45a', fontWeight: '600'});
  title.append(tl, count);
  const hint = document.createElement('div');
  hint.textContent = '↑ ↓ — строка · ← → — группа · Enter или щелчок — перенести';
  Object.assign(hint.style, {color: '#8fa3ab', margin: '6px 0 14px', fontSize: '20px'});
  const body = document.createElement('div');
  Object.assign(body.style, {display: 'flex', gap: '18px', alignItems: 'flex-start'});
  const gcol = document.createElement('div');
  Object.assign(gcol.style, {width: '250px', flex: 'none', display: 'flex', flexDirection: 'column', gap: '6px'});
  const ecol = document.createElement('div');
  Object.assign(ecol.style, {flex: '1', minWidth: '0', maxHeight: '760px', overflowY: 'auto', display: 'grid', gap: '2px 14px', gridAutoFlow: 'column'});
  body.append(gcol, ecol);
  const foot = document.createElement('div');
  Object.assign(foot.style, {color: '#8fa3ab', marginTop: '14px', fontSize: '20px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'});
  root.append(title, hint, body, foot);
  document.body.appendChild(root);

  let gi = 0, ei = 0;
  const gEls = groups.map((grp, i) => {
    const b = document.createElement('div');
    b.textContent = grp.label;
    b.dataset.group = grp.id;
    Object.assign(b.style, {padding: '8px 12px', borderRadius: '5px', cursor: 'pointer', fontSize: '22px', lineHeight: '28px'});
    b.addEventListener('click', () => { gi = i; ei = 0; render(); });
    gcol.append(b);
    return b;
  });
  let eEls = [];
  function render() {
    gEls.forEach((b, i) => Object.assign(b.style, {background: i === gi ? '#1f4a5a' : 'transparent', color: i === gi ? '#ffffff' : '#c7d3d8'}));
    const list = groups[gi].refs ?? entries.filter((e) => e.group === groups[gi].id);
    // Long groups (a place: 14–22 points) in two columns, read down then across.
    const cols = list.length > 13 ? 2 : 1;
    Object.assign(ecol.style, {gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(list.length / cols)}, auto)`});
    ecol.replaceChildren();
    eEls = list.map((e, i) => {
      const r = document.createElement('div');
      r.dataset.jump = e.id;
      Object.assign(r.style, {padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', lineHeight: '28px',
        background: i === ei ? '#2c6a7e' : 'transparent', color: i === ei ? '#ffffff' : '#dfe8ec', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'});
      r.textContent = e.label;
      r.title = e.id;
      r.addEventListener('mouseenter', () => { if (ei !== i) { ei = i; paint(); } });
      r.addEventListener('click', () => pick(e.id));
      ecol.append(r);
      return r;
    });
    paint();
  }
  function paint() {
    eEls.forEach((r, i) => {
      r.style.background = i === ei ? '#2c6a7e' : 'transparent';
      r.style.color = i === ei ? '#ffffff' : '#dfe8ec';
    });
    const id = eEls[ei]?.dataset.jump;
    foot.textContent = id ? `id: ${id} · адрес: index.html?debug&jump=${id}` : '';
    eEls[ei]?.scrollIntoView?.({block: 'nearest'});
  }
  render();
  return {
    root,
    get open() { return root.style.display !== 'none'; },
    show(v) { root.style.display = v ? '' : 'none'; if (v) render(); },
    count(n) { count.textContent = `переносов: ${n}`; },
    /** Keys while the menu is open; true when used. */
    key(code) {
      const n = eEls.length;
      if (code === 'ArrowDown') { ei = (ei + 1) % n; paint(); return true; }
      if (code === 'ArrowUp') { ei = (ei - 1 + n) % n; paint(); return true; }
      if (code === 'ArrowRight') { gi = (gi + 1) % groups.length; ei = 0; render(); return true; }
      if (code === 'ArrowLeft') { gi = (gi - 1 + groups.length) % groups.length; ei = 0; render(); return true; }
      if (code === 'Enter' || code === 'NumpadEnter') { const id = eEls[ei]?.dataset.jump; if (id) pick(id); return true; }
      return false;
    },
    /** Select a group and an entry by id (for tests and the address). */
    select(id) {
      const e = entries.find((x) => x.id === id);
      if (!e) return null;
      gi = groups.findIndex((grp) => grp.id === e.group); render();
      ei = eEls.findIndex((r) => r.dataset.jump === id); paint();
      return eEls[ei];
    },
  };
}
