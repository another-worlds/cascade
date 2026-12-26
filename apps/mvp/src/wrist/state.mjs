// What the wristband knows, in one plain shape for every app. It reads the
// core's answers (region_state, state, log) through the page's hubs and never
// decides anything about the world: a missing field means «no data», and the
// apps leave that line out. The only things the band itself remembers are a
// reader's marks: the tracked task, which messages were read, the target.
import {sub, len, dist, qrot} from '../game/math.mjs';
import {MODE, MOON_C, R_M} from '../game/frames.mjs';
import {credits, clock as clockOf, dist as fmt, plural, cap1} from './style.mjs';

const PLACE_NAME = {city: 'Город Каскад', station: 'Главная станция', belt_station: 'Поясная станция', settlement: 'Посёлок «Купол»', outpost: 'Рудник «Рудный-7»'};
const PLACE_SHORT = {city: 'Город', station: 'Главная станция', belt_station: 'Поясная станция', settlement: 'Купол', outpost: 'Рудный-7'};
/** Shorter still, for a pair of names in one row. */
const PLACE_TINY = {station: 'Станция', belt_station: 'Пояс'};
/** The quantum destination of a place. */
const DEST_OF = {city: 'city_approach', station: 'station', belt_station: 'belt_station', settlement: 'settlement', outpost: 'outpost'};
/** What a point of use is called when it has no name of its own. */
const POINT_NAME = {tap: 'Кран', shelf: 'Полка', table: 'Стол', locker: 'Шкафчик', bed: 'Койка', seat: 'Место', dock: 'Погрузка', loader: 'Погрузчик', park: 'Стоянка', face: 'Забой', intake: 'Приёмник', machine: 'Станок', stand: 'Стенд', hatch: 'Люк', door: 'Дверь', gate: 'Ворота', jobs: 'Доска нарядов', market: 'Рынок', vend: 'Автомат', forge: 'Верстак', law: 'Терминал порядка', contracts: 'Доска контрактов'};
/** What is on nobody's plan (the old workings under the prison): the band draws each part once the reader has walked into it. */
const UNPLANNED = {prison: {rooms: /^(old_|haulage|foot|office)/, ways: [{id: 'crawl', min: [-64.5, -13.5, -40.8], max: [-46.1, -6, -37.2]}, {id: 'climb', min: [24.4, -13.5, 4.8], max: [27.6, -3, 25.9]}]}};
const EVENT_ICON = {raid: 'raid', shortage: 'warn', lost: 'truck', found: 'pin', captured: 'skull', freed: 'check', convoy: 'apc', price: 'market', broken: 'repair', fixed: 'check', law: 'law', pay: 'credit'};
const EVENT_TONE = {raid: 'bad', shortage: 'warn', lost: 'bad', captured: 'bad', broken: 'warn', freed: 'ok', fixed: 'ok', found: 'info'};

export function createModel({core, game, work, region, places}) {
  const g = game.g, W = work?.W ?? null, R = region ?? null;
  const m = {
    core, game, work, W, R, g, places,
    data: R?.data ?? {nodes: [], roads: [], goods: {}, orgs: {}, ranks: [], vehicles: {}, things: {}, subplaces: [], fleet: []},
    tracked: null, feed: [], unread: 0, target: null, route: null,
  };
  const seen = new Map();
  const nodeById = new Map((m.data.nodes ?? []).map((n) => [n.id, n]));
  const subById = new Map((m.data.subplaces ?? []).map((n) => [n.id, n]));
  const roadById = new Map((m.data.roads ?? []).map((r) => [r.id, r]));
  m.node = (id) => nodeById.get(id) ?? subById.get(id) ?? null;
  m.road = (id) => roadById.get(id) ?? null;
  m.placeName = (id) => PLACE_NAME[id] ?? m.node(id)?.name ?? places[id]?.name ?? id;
  m.placeShort = (id) => PLACE_SHORT[id] ?? m.node(id)?.short ?? places[id]?.name ?? id;
  m.good = (id) => m.data.goods?.[id] ?? {name: id, short: id, base: 0, unit_kg: 0, color: '#8ba3af', class: 'made'};
  m.org = (id) => m.data.orgs?.[id] ?? {name: id, short: id, color: '#8ba3af'};
  m.destOf = (place) => DEST_OF[place] ?? null;

  Object.defineProperties(m, {
    t: {get: () => g.t}, st: {get: () => R?.st ?? {}}, ws: {get: () => W?.st ?? {}},
    clock: {get: () => clockOf(game.ship?.t ?? g.t)}, wallet: {get: () => W?.st?.wallet ?? 0},
  });

  /** Counted once for each state the core gives (it is asked for many times while a page is drawn). */
  function once(fn) {
    let a = null, b = null, t = -9, v = null;
    return () => { if (a !== m.st || b !== m.ws || Math.abs(g.t - t) > 0.25 || v === null) { a = m.st; b = m.ws; t = g.t; v = fn(); } return v; };
  }

  // ---------------------------------------------------------------- the person
  m.person = () => {
    const p = m.st.person ?? {}, f = m.ws.fighter ?? {};
    const num = (x) => (Number.isFinite(x) ? x : null);
    return {
      health: num(p.health) ?? num(f.health) ?? 100, water: num(p.water), air: num(p.air_s), airMax: num(p.air_max_s) || 2700,
      breathing: p.breathing ?? null, armour: num(f.armour), battery: num(f.battery), spares: num(f.spares),
      hand: p.hand ?? null, hands: p.hands ?? null, belt: p.belt ?? null, sling: p.sling ?? null, sling2: p.sling2 ?? null, hip: p.hip ?? null, back: p.back ?? null,
      mass: num(p.mass_g), vol: num(p.vol), volMax: num(p.vol_max), lamp: p.lamp ?? null, world: p.world ?? [], lockers: p.lockers ?? {}, cars: p.cars ?? {}, has: !!m.st.person,
    };
  };

  // ---------------------------------------------------------------- where
  /** District coordinates of a system point, or null when it is not over the district. */
  m.xz = (sys) => {
    if (!R?.geo || dist(sys, R.geo.frame.origin) > 26_000) return null;
    return R.geo.xz(sys);
  };
  /** The yaw of the gaze as a direction on the district's plane [x, z]. */
  m.heading = () => {
    const cam = game.camera();
    const q = cam.q, d = qrot([q.w, q.x, q.y, q.z], [0, 0, -1]);
    const F = R?.geo?.frame;
    if (!F) return [0, -1];
    const x = d[0] * F.x[0] + d[1] * F.x[1] + d[2] * F.x[2], z = d[0] * F.z[0] + d[1] * F.z[1] + d[2] * F.z[2];
    const l = Math.hypot(x, z);
    return l > 0.05 ? [x / l, z / l] : m._head ?? [0, -1];
  };
  /** The nearest point of any known road: {road, i, p, d, s}. */
  m.nearRoad = (xz, max = 1e9) => {
    let best = null;
    for (const r of m.data.roads ?? []) {
      if (r.hidden && !m.roadKnown(r)) continue;
      const pts = r.pts;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(pts[i][0] - xz[0], pts[i][1] - xz[1]);
        if (d < max && (!best || d < best.d)) best = {road: r, i, p: pts[i], d};
      }
    }
    return best;
  };
  /** A hidden place is on the map once the core says it is known (net.rs, net_find); the stash also from the fugitive's note, or from inside. */
  m.nodeKnown = (n) => !n.hidden || !!m.st.net?.nodes?.[n.id]?.known || g.frame?.id === n.id || (n.id === 'stash' && !!m.st.prison?.note);
  m.roadKnown = (r) => !r.hidden || ['a', 'b'].some((k) => { const n = nodeById.get(r[k]); return n?.hidden && m.nodeKnown(n); });
  /** Rooms off the plan that the reader has been in, `place:room`. */
  m.walked = new Set();
  const inBox = (r, p, e) => p[0] >= r.min[0] - e && p[0] <= r.max[0] + e && p[1] >= r.min[1] - e && p[1] <= r.max[1] + e && p[2] >= r.min[2] - e && p[2] <= r.max[2] + e;
  /** Is this point of a place in a room nobody has drawn yet? */
  m.offPlan = (place, p, e = 0.9) => {
    const no = UNPLANNED[place];
    if (!no) return false;
    let hidden = false;
    for (const r of no.ways) if (inBox(r, p, 0) && !m.walked.has(`${place}:${r.id}`)) hidden = true;
    for (const r of places[place].rooms ?? []) if (inBox(r, p, e)) { if (no.rooms.test(r.id) && !m.walked.has(`${place}:${r.id}`)) hidden = true; else return false; }
    return hidden;
  };
  function walk() {
    const id = g.frame?.kind === 'place' ? g.frame.id : null, no = UNPLANNED[id];
    if (!no) return;
    const l = g.frame.toLocal(game.eyeWorld());
    for (const r of [...no.ways, ...(places[id].rooms ?? []).filter((q) => no.rooms.test(q.id))]) if (inBox(r, l, 0.2)) m.walked.add(`${id}:${r.id}`);
  }
  m.where = () => {
    const eye = game.eyeWorld(), S = game.ship;
    const aboard = g.seated || g.frame === g.shipFrame;
    let place = g.frame.kind === 'place' ? g.frame.id : g.frame.place ?? null;
    if (aboard) place = S.mode === MODE.landed && S.landedPlace >= 0 ? g.order?.[S.landedPlace] ?? null : null;
    const xz = m.xz(eye);
    const out = {eye, aboard, place, xz, room: null, node: null, road: null, riding: g.pose?.kind === 'ride', title: '', sub: ''};
    if (xz) {
      let bd = Infinity;
      for (const n of m.data.nodes ?? []) { if (!m.nodeKnown(n)) continue; const d = Math.hypot(n.pos[0] - xz[0], n.pos[1] - xz[1]); if (d < bd) { bd = d; out.near = n; } }
      out.nearD = bd;
      if (out.near && bd < (out.near.id === 'settlement' ? 620 : 260)) out.node = out.near;
      const rd = m.nearRoad(xz, 14);
      if (rd) out.road = rd.road;
    }
    if (place) {
      out.title = m.placeName(place);
      const f = g.frames[place], l = f?.toLocal(eye);
      const inRoom = (e) => (places[place]?.rooms ?? []).find((r) => r.name && l && l[0] >= r.min[0] - e && l[0] <= r.max[0] + e && l[1] >= r.min[1] - 0.5 && l[1] <= r.max[1] + 0.5 && l[2] >= r.min[2] - e && l[2] <= r.max[2] + e);
      const room = inRoom(0) ?? (m.st.person?.breathing === 'room' ? inRoom(1.2) : null); // a bed's niche is a little outside its room's box
      out.room = room?.name ?? null;
      out.sub = aboard ? 'На борту своего судна' : room?.name ?? (l ? padAt(place, l) : null) ?? (m.st.person?.breathing === 'room' ? 'В помещении' : 'На открытом месте');
    } else if (aboard && S.mode === MODE.travel) {
      out.title = 'Квантовый прыжок'; out.sub = `${Math.round((S.progress ?? 0) * 100)} % пути`;
    } else if (aboard && S.mode !== MODE.landed) {
      const dp = len(eye) - 1_000_000, dm = dist(eye, MOON_C) - R_M;
      out.title = 'В полёте'; out.sub = dp < dm ? `Планета · высота ${fmt(dp)}` : `Луна · высота ${fmt(dm)}`;
    } else if (out.node) {
      out.title = out.node.name; out.sub = out.road ? out.road.name : 'Территория узла';
    } else if (out.road) {
      const a = m.node(out.road.a), b = m.node(out.road.b);
      out.title = out.road.name; out.sub = a && b ? `${a.short} — ${b.short}` : 'дорога округа';
    } else if (xz) {
      out.title = 'Равнина';
      out.sub = out.near ? `${fmt(out.nearD)} до узла «${out.near.short}»` : 'округ «Купол»';
    } else { out.title = aboard ? 'На борту' : 'Открытое место'; out.sub = ''; }
    m._head = m.heading();
    return out;
  };
  function padAt(place, l) {
    for (const p of places[place]?.pads ?? []) if (Math.abs(l[0] - p.center[0]) < p.size[0] / 2 + 4 && Math.abs(l[2] - p.center[2]) < p.size[1] / 2 + 4) return p.name ?? `Площадка ${p.number}`;
    return null;
  }

  // ---------------------------------------------------------------- targets
  /**
   * A point the band can lead to, from what the core gives: {place, spot} |
   * {place, terminal} | {place, pos} | {car} | {node} | {x, z}, a label, and `at`, the point
   * the core found itself (system). Returns {id, name, place?, pos?
   * (place-local), xz?, dest?, car?} or null.
   */
  m.resolve = (t, at = null) => {
    if (!t && !at) return null;
    t ??= {};
    const out = {id: null, kind: t.kind ?? 'point', name: t.label ?? t.name ?? '', place: t.place ?? null, pos: null, xz: null, dest: null}, spot = t.spot ?? t.terminal;
    if (t.place && spot) {
      const P = places[t.place];
      const s = (P?.spots ?? []).find((x) => x.id === spot) ?? (P?.terminals ?? []).find((x) => x.id === spot) ?? (P?.pads ?? []).find((x) => x.id === spot);
      if (s) { out.pos = (s.pos ?? s.center).slice(); out.id = `${t.place}:${spot}`; out.kind = s.kind ?? 'pad'; if (!out.name) out.name = s.name ? cap1(s.name) : POINT_NAME[s.kind] ? `${POINT_NAME[s.kind]} · ${m.placeShort(t.place)}` : m.placeShort(t.place); }
    }
    // A point of a place in its own metres, with no spot there.
    if (t.place && Array.isArray(t.pos) && g.frames[t.place]) out.pos = t.pos.slice();
    if (t.car) {
      const v = m.vehicles().find((x) => x.id === t.car);
      if (v?.xz) { out.xz = v.xz.slice(); out.car = t.car; out.kind = 'vehicle'; out.id = `v:${t.car}`; out.brief = v.spec.short ?? v.name; if (!out.name) out.name = v.name; }
    }
    if (at && !out.xz && !out.pos && R?.geo) out.xz = m.xz(at);
    if (Number.isFinite(t.x) && Number.isFinite(t.z)) out.xz = [t.x, t.z];
    const n = m.node(t.node ?? t.place);
    if (!out.xz && !out.pos && n) { out.xz = (n.gate ?? n.pos).slice(); out.node = n.id; out.id = n.id; if (!out.name) out.name = n.name; }
    if (out.pos && g.frames[out.place]) { const s = g.frames[out.place].toSys(out.pos); out.xz = m.xz(s) ?? out.xz; }
    if (!out.xz && !out.pos && t.place && g.frames[t.place]) { out.dest = DEST_OF[t.place]; out.xz = m.xz(g.frames[t.place].origin); }
    if (t.place && !out.xz) out.dest = DEST_OF[t.place] ?? null;
    if (!out.xz && !out.pos && !out.dest) return null;
    out.id ??= t.id ?? `${t.place ?? ''}:${Math.round(out.xz?.[0] ?? 0)}:${Math.round(out.xz?.[1] ?? 0)}`;
    if (!out.name) out.name = n ? n.short ?? n.name : t.place ? m.placeShort(t.place) : 'Точка';
    return out;
  };
  /** The system point of a target. */
  m.sysOf = (t) => {
    if (t?.pos && g.frames[t.place]) return g.frames[t.place].toSys(t.pos);
    if (t?.xz && R?.geo) return R.geo.point(t.xz[0], t.xz[1], 1.5);
    if (t?.dest) { const d = g.dests.find((x) => x.id === t.dest); if (d) return d.pos; }
    return null;
  };
  /** A target in one or two words: the node's or the place's short name, else its own. */
  m.shortOf = (t) => t.brief ?? (t.node ? m.node(t.node)?.short : null) ?? (t.place && t.kind !== 'point' ? m.placeShort(t.place) : null) ?? t.name;
  m.distTo = (t) => { const s = m.sysOf(t); return s ? dist(s, game.eyeWorld()) : null; };

  // ---------------------------------------------------------------- tasks
  /** The nearest of the boards a story is handed out at. */
  function boardOf(list) {
    let best = null, bd = Infinity;
    for (const place of list) {
      const T = (places[place]?.terminals ?? []).find((x) => x.kind === 'jobs');
      const t = m.resolve(T ? {place, terminal: T.id, label: `Доска нарядов · ${m.placeShort(place)}`} : {node: place});
      const d = t ? m.distTo(t) ?? 1e12 : Infinity;
      if (d < bd) { bd = d; best = t; best.short = m.placeShort(place); }
    }
    return best;
  }
  const STAT = {open: 'open', taken: 'active', accepted: 'active', active: 'active', done: 'done', failed: 'failed', offered: 'open', locked: 'locked', available: 'open', new: 'open', paid: 'done'};
  /** The parts of the list of tasks, in their order. */
  m.taskGroups = {story: 'Истории', haul: 'Перевозки округа', craft: 'Работа на узлах', shop: 'Заказы мастерской', far: 'Дальние рейсы', now: 'Сейчас'};
  /** What the hands do for a norm: the station of the core that takes the work, and the words. */
  const NORM = {ore: ['pick', 'intake', 'Добыто и сдано'], melt: ['furnace', 'furnace', 'Плавок'], part: ['gear', 'press', 'Деталей'], tray: ['leaf', 'planter', 'Кассет']};
  function normTask(j) {
    const def = (m.data.labour?.jobs ?? []).find((x) => x.id === j.id) ?? {}, [icon, station, word] = NORM[def.kind] ?? ['jobs', null, 'Сделано'];
    const kilo = j.unit === 'g', have = kilo ? Math.round((j.have ?? 0) / 100) / 10 : j.have ?? 0, need = kilo ? Math.round((j.need ?? 0) / 1000) : j.need ?? 0;
    const st = (m.st.labour?.stations ?? []).find((x) => x.place === j.node && x.kind === station);
    const face = def.kind === 'ore' ? (places[j.node]?.spots ?? []).find((x) => x.kind === 'face' && x.good === def.good) : null;
    const at = face ? {place: j.node, spot: face.id, label: `Жила: ${m.good(def.good).short}`} : st ? {place: j.node, spot: st.spot} : {node: j.node};
    const text = `${word}: ${String(have).replace('.', ',')} из ${need}${kilo ? ' кг' : ''}`, done = have >= need;
    // A norm at work comes with its steps in the core's words; one on offer gets two of ours.
    const own = !!j.steps?.length, steps = own ? j.steps : [{id: 'go', text: face ? `Наколоть руду в забое: ${m.placeShort(j.node)}` : `Встать к станку: ${m.placeShort(j.node)}`, done: have > 0, now: false}, {id: 'norm', text, done, now: false}];
    if (j.status === 'active' && !own) (have > 0 ? steps[1] : steps[0]).now = true;
    return {src: 'norm', part: 'craft', icon, kind: 'Норма', steps, now: steps.find((s) => s.now) ?? null, target: m.resolve(at), k: need ? Math.min(1, have / need) : 0,
      take: {kind: 'labour_job', job: j.id}, drop: {kind: 'labour_job', job: j.id, quit: true}};
  }
  function shiftTask(j) {
    const done = j.status === 'done', steps = [{id: 'work', text: done ? 'Работа сделана' : j.text, done, now: j.status === 'taken'}, {id: 'pay', text: 'Получить расчёт на браслете или у доски', done: false, now: done}];
    return {src: 'shift', part: 'craft', icon: 'jobs', kind: 'Смена', steps, now: steps.find((s) => s.now) ?? null, target: m.resolve(j.target), take: j.act?.kind === 'shift_take' ? j.act : null, claim: j.act?.kind === 'shift_pay' ? j.act : null};
  }
  function shopTask(j) {
    const mend = j.kind === 'repair', to = mend ? (j.car ? {car: j.car, label: 'Вездеход заказчика'} : {node: j.node}) : {place: j.node, terminal: 'works_forge'};
    const steps = mend ? [{id: 'find', text: 'Проверить машину заказчика тестером и найти причину', done: false}, {id: 'mend', text: 'Починить узел', done: false}]
      : j.kind === 'weapon' ? [{id: 'find', text: 'Найти мёртвый узел по приборам верстака', done: false}, {id: 'mend', text: 'Заменить узел и сдать карабин здесь же', done: false}] : [{id: 'make', text: 'Собрать на большом верстаке', done: false}, {id: 'give', text: j.min_q ? `Сдать здесь же, качество от ${j.min_q}` : 'Сдать здесь же', done: false}];
    if (j.status === 'taken') steps[0].now = true;
    return {src: 'shop', part: 'shop', icon: mend ? 'repair' : 'forge', kind: 'Заказ', steps, now: steps.find((s) => s.now) ?? null, target: m.resolve(to), take: j.act ?? null};
  }
  /** A truck that stands broken on the road (region/calls.rs): the step and its place are the core's. */
  function callTask(j) {
    const s = j.steps?.[0] ?? null, on = j.status === 'taken', truck = {car: j.car, label: '«Вол» на дороге'}, away = on && s?.at && Math.hypot(...(m.xz(s.at) ?? [j.x, j.z]).map((v, i) => v - [j.x, j.z][i])) > 60;
    return {src: 'call', part: 'shop', icon: 'repair', kind: 'Ремонт на дороге', steps: j.steps ?? [], now: on ? s : null, target: away ? m.resolve({label: 'Полка гаража «Колесо»'}, s.at) : m.resolve(truck) ?? m.resolve({x: j.x, z: j.z, label: truck.label}), take: j.act, drop: j.drop ?? null};
  }
  /** A guilt that is worked off (law/amends.rs): it leads to the work that counts, the one at hand or the nearest on offer. */
  function amendsTask(org, a, all) {
    const also = m.data.law?.amends?.also?.[org] ?? [], D = (t) => (t.target ? m.distTo(t.target) ?? 1e12 : 1e12);
    const near = (group) => all.filter((t) => t.group === group && ['haul', 'craft', 'shop'].includes(t.part) && (t.org === org || also.includes(t.org))).sort((p, q) => D(p) - D(q))[0] ?? null;
    const on = near('active'), free = on ? null : near('open'), who = m.data.law?.amends?.whose?.[org] ?? `«${m.org(org).short}»`;
    const steps = [{id: 'job', text: on ? `Сделать: ${on.title}` : free ? `Взять работу: ${free.title}` : `Дождаться наряда ${who}`, done: false, now: true}, ...(a.steps ?? []).slice(1)];
    return {id: `amends:${org}`, src: 'amends', part: 'now', raw: a, group: 'active', icon: 'law', kind: 'Отработка', title: a.left > 0 ? `Отработать ${a.left} кр` : `Вернуть доверие: ещё ${a.need}`,
      text: a.left > 0 ? `Любая работа ${who} идёт в счёт штрафа, плата считается вдвое.` : `Любая работа ${who} без платы, доверия за неё втрое больше.`, org, pay: null, rep: null, until: num(a.until), steps, now: steps[0], target: (on ?? free)?.target ?? null, drop: {kind: 'law_amends', org, quit: true}};
  }
  /** What was on the player lies where they fell (region/fell.rs): the band leads back to it. */
  function fellTask(f) {
    const all = (f.names ?? []).map((x) => x.toLowerCase()), n = all.length, what = `${all.slice(0, 2).join(', ')}${n > 2 ? ` и ещё ${n - 2}` : ''}`;
    const now = {id: `take${n}`, text: `Забрать: ${what}`, done: false, now: true};
    return {id: `fell:${f.no}`, src: 'fell', part: 'now', raw: f, group: 'active', icon: 'things', kind: 'Ваши вещи', title: `Вернуться за вещами: ${f.name}`,
      text: `Лежат там, где вы упали${f.car ? `, у машины «${f.car}»` : ''}: ${all.join(', ')}.`, org: null, pay: null, rep: null, until: null,
      steps: [now], now, target: m.resolve({label: 'Ваши вещи', place: f.place?.id, pos: f.place?.pos}, f.at), drop: {kind: 'fell_forget', no: f.no}};
  }
  const HAUL = {freight: ['truck', 'Перевозка'], salvage: ['cargo', 'Спасти груз'], escort: ['apc', 'Охрана'], repair: ['repair', 'Ремонт'], deliver: ['cargo', 'Доставка'], raid: ['raid', 'Бой']};
  function haulTask(j) {
    const now = j.status === 'open' ? null : (j.steps ?? []).find((x) => x.now) ?? (j.steps ?? []).find((x) => !x.done), [icon, kind] = HAUL[j.kind] ?? ['jobs', 'Работа'], care = R?.tare?.care(j) ?? null;
    const gd = j.good ? m.good(j.good) : null, a = j.from ? m.placeShort(j.from) : null, b = j.to ? m.placeShort(j.to) : null;
    const loaded = (j.home ?? 0) + (j.aboard ?? 0), title = gd && a && b ? `${a} — ${b}` : j.title;
    return {src: 'job', part: 'haul', icon: care?.icon ?? icon, kind: care ? `${kind}, ${care.name.toLowerCase()}` : kind, care, title, sub: gd ? `${cap1(gd.short)} × ${j.units}${care ? ` · ${care.name.toLowerCase()}` : ''}` : null, steps: j.steps ?? [], now, from: j.from, to: j.to, good: j.good, units: j.units, danger: j.danger ?? null, urgent: !!j.urgent, load: loaded,
      target: m.resolve(now?.target ?? j.target ?? (j.status === 'open' ? {node: j.from ?? j.to} : null)), take: {kind: 'net_job_take', job: j.id}, drop: {kind: 'net_job_drop', job: j.id}};
  }
  m.tasks = once(() => {
    const out = [];
    for (const s of m.st.story?.list ?? []) {
      const group = STAT[s.status] ?? (s.id === m.st.story?.active ? 'active' : 'open');
      // A story nobody hands out begins by itself: it is not on offer.
      if (group === 'locked' || (group === 'open' && Array.isArray(s.boards) && !s.boards.length)) continue;
      const now = group === 'active' ? (s.steps ?? []).find((x) => x.now) ?? (s.steps ?? []).find((x) => !x.done) : null;
      const board = group === 'open' ? boardOf(s.boards ?? []) : null;
      out.push({id: `story:${s.id}`, src: 'story', part: 'story', raw: s, group, icon: 'star', kind: 'История', title: s.title, text: s.text, org: s.org ?? null, pay: num(s.reward?.credits ?? s.reward), rep: s.reward?.rep ?? null, minutes: num(s.minutes), end: s.end ?? null, board,
        steps: s.steps ?? [], now, target: group === 'active' ? m.resolve(now?.target, now?.at) : board, until: s.until ?? null, take: {kind: 'story_take', story: s.id}});
    }
    const common = (j, id) => ({id, raw: j, group: STAT[j.status] ?? 'open', title: j.title, text: j.text ?? '', org: j.org ?? null, pay: num(j.pay), rep: j.rep ?? null, until: num(j.until)});
    for (const j of m.st.net?.jobs ?? []) out.push({...common(j, `job:${j.id}`), ...haulTask(j)});
    for (const j of m.st.labour?.jobs ?? []) out.push({...common(j, `norm:${j.id}`), ...normTask(j)});
    for (const j of m.st.shift?.jobs ?? []) { const t = {...common(j, `shift:${j.id}`), ...shiftTask(j)}; if (t.claim) t.group = 'active'; out.push(t); }
    for (const j of m.st.calls?.jobs ?? []) out.push({...common(j, `call:${j.id}`), ...callTask(j)});
    for (const j of m.st.forge?.jobs ?? []) out.push({...common(j, `shop:${j.id}`), ...shopTask(j)});
    for (const [org, a] of Object.entries(m.st.law?.amends ?? {})) out.push(amendsTask(org, a, out));
    for (const f of m.st.fell ?? []) out.push(fellTask(f));
    const cur = work?.wrist ? work.wrist().task : null;
    const carried = (m.ws.contracts ?? []).find((c) => c.status === 'accepted');
    if (cur && (cur.steps ?? []).length) {
      const steps = cur.steps.map((s) => ({...s}));
      const now = steps.find((s) => s.now) ?? steps.find((s) => !s.done);
      if (now) now.now = true;
      const free = cur.title === 'Работа';
      // The bare hint is only for a world that has nothing better on offer.
      if (!free || !out.some((t) => t.group === 'open' || t.group === 'active')) out.push({id: 'work', src: 'work', part: 'now', group: free ? 'open' : 'active', icon: carried ? 'cargo' : free ? 'jobs' : 'target', kind: carried ? 'Контракт' : free ? 'Подсказка' : 'Сейчас', title: free ? 'Чем заняться' : cur.title, text: cur.hint ?? '', hint: cur.hint, org: null, rep: null, steps, now,
        pay: carried ? (carried.load_pay ?? 0) + (carried.deliver_pay ?? 0) : null, target: carried ? m.resolve({place: carried.to, label: m.placeShort(carried.to)}) : null, until: null});
    }
    for (const c of m.ws.contracts ?? []) {
      if (c === carried) continue;
      const group = c.status === 'open' ? 'open' : c.status === 'done' ? 'done' : c.status === 'failed' ? 'failed' : 'active';
      const n = c.items?.length || c.crates?.length || 0, gd = c.good ? m.good(c.good) : null;
      out.push({id: `contract:${c.id}`, src: 'contract', part: 'far', raw: c, group, icon: 'ship', kind: gd ? 'Срочный рейс' : 'Рейс', title: `${PLACE_TINY[c.from] ?? m.placeShort(c.from)} — ${PLACE_TINY[c.to] ?? m.placeShort(c.to)}`, sub: gd ? `${cap1(gd.short)} × ${n}` : null, text: `${gd ? `${m.placeShort(c.to)}: на складе порта кончается ${gd.short}. ` : ''}Ящики: ${n} ${plural(n, 'место', 'места', 'мест')}. Берут на доске контрактов: ${m.placeShort(c.from)}.`, org: null, pay: (c.load_pay ?? 0) + (c.deliver_pay ?? 0), rep: null, steps: [], now: null, target: m.resolve({place: c.from, spot: `${c.from === 'belt_station' ? 'belt' : c.from}_contracts`, label: `Доска контрактов · ${m.placeShort(c.from)}`}), until: null, from: c.from, to: c.to});
    }
    const rank = {active: 0, open: 1, done: 2, failed: 3}, src = {story: 0, haul: 1, craft: 2, shop: 3, now: 4, far: 5};
    out.sort((a, b) => rank[a.group] - rank[b.group] || src[a.part] - src[b.part]);
    return out;
  });
  const num = (x) => (Number.isFinite(x) ? x : null);
  /** The task the band follows: the player's choice, else the core's active story, else the first active one. */
  m.trackedTask = (tasks = m.tasks()) => {
    const live = tasks.filter((x) => x.group === 'active');
    return live.find((x) => x.id === m.tracked) ?? live.find((x) => x.src === 'story' && x.raw.id === m.st.story?.active) ?? live[0] ?? null;
  };

  // ---------------------------------------------------------------- law and reputation
  m.ranks = () => {
    const rep = m.st.law?.rep ?? {}, names = m.st.law?.rank ?? {}, steps = m.data.ranks ?? [];
    return Object.entries(m.data.orgs ?? {}).map(([id, o]) => {
      const n = Number.isFinite(rep[id]) ? rep[id] : o.start ?? 0;
      let i = 0;
      while (i + 1 < steps.length && n >= steps[i + 1].from) i++;
      const give = m.data.law?.ranks ?? [];
      return {id, name: o.name, short: o.short, color: o.color, n, rank: names[id] ?? steps[i]?.name ?? '', step: i, next: steps[i + 1] ?? null, wanted: m.st.law?.wanted?.[id] ?? 0, text: o.text ?? '', gives: give[i]?.gives ?? '', opens: give[i + 1]?.gives ?? '', moved: m.st.law?.moved?.[id] ?? null, way: m.st.law?.way?.[id] ?? null};
    });
  };
  /** The register: records with their state, the wanted level, who is on the way, who is calling it in. */
  m.law = () => {
    const l = m.st.law ?? {}, p = m.st.prison ?? {};
    const w = Object.entries(l.wanted ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0] ?? null, held = l.status === 'prison' || !!p.held;
    return {status: held ? 'prison' : l.status ?? 'free', fine: l.fine ?? 0, debt: l.debt ?? 0, crimes: l.crimes ?? [], sentence: l.sentence_s || p.sentence_s || 0, left: l.left_s || p.left_s || 0, wanted: w ? {org: w[0], level: Math.max(w[1], l.level ?? 0)} : null, has: !!m.st.law,
      patrol: l.patrol ?? null, report: l.report ?? null, quiet: Number.isFinite(l.relay_off) ? l.relay_off : 0, moved: l.moved ?? {}, merits: p.merits ?? 0, section: p.place_now ?? ''};
  };

  // ---------------------------------------------------------------- the roads
  const RAID = {warn: 'Замечены «Ржавые»', fight: 'Идёт бой за грузовик', rob: 'Выносят груз', leave: 'Уходят', over: 'Тихо'};
  /** Raids the core plays out now: {id, name, xz, live, word, foes, help, road, to, crates}. */
  m.raids = once(() => (m.st.squads?.raids ?? []).filter((r) => Number.isFinite(r.x)).map((r) => ({
    id: r.id, name: r.name, xz: [r.x, r.z], live: ['warn', 'fight', 'rob'].includes(r.phase), phase: r.phase, word: r.phase === 'leave' || r.phase === 'over' ? cap1(String(r.text ?? '').split(': ').pop()) : RAID[r.phase] ?? '', good: r.outcome === 'saved', foes: r.foes ?? 0, help: r.help ?? 0, road: m.road(r.road)?.name ?? '', to: r.to ?? null, crates: r.crates ?? 0,
  })));

  // ---------------------------------------------------------------- messages
  const push = (key, msg, quiet = false) => {
    if (seen.has(key)) { const old = seen.get(key); if (msg.text && old.text !== msg.text) old.text = msg.text; return; }
    seen.set(key, msg);
    msg.key = key;
    m.feed.push(msg);
    if (m.feed.length > 160) seen.delete(m.feed.shift().key);
    if (!quiet) { m.unread++; m.onMessage?.(msg); }
  };
  /** The words without the name of who says them: the row above has it already. */
  const unnamed = (s, ...names) => {
    for (const n of names) if (n) for (const q of [n, `«${n}»`]) if (s.startsWith(`${q}: `)) return cap1(s.slice(q.length + 2));
    return s;
  };
  let feedT = -1, first = true, steps = new Map();
  /** Collect what is new, about four times a second. */
  m.step = () => {
    if (g.t - feedT < 0.25 && g.t >= feedT) return;
    feedT = g.t;
    walk();
    for (const e of m.st.net?.events ?? []) {
      if (!e.text) continue;
      const n = e.node ? m.node(e.node) : null, who = n?.short ?? (e.road ? m.road(e.road)?.name : null) ?? 'Округ';
      push(`e:${e.id}`, {t: e.t ?? g.t, icon: EVENT_ICON[e.kind] ?? 'comm', tone: EVENT_TONE[e.kind] ?? 'info', text: unnamed(e.text, who, n?.name), who, at: Number.isFinite(e.x) ? {x: e.x, z: e.z, label: n?.short ?? m.road(e.road)?.name ?? 'Место события'} : n ? {node: n.id, label: n.name} : null, until: e.until, kind: e.kind}, first);
    }
    for (const s of m.st.story?.says ?? []) {
      const law = s.who === 'Реестр', org = Object.values(m.data.orgs ?? {}).some((o) => o.name === s.who);
      // Word of a raid carries its place: the map can show it.
      const raid = m.raids().find((r) => r.name && s.text.includes(r.name));
      push(`s:${s.t}:${s.who}:${s.text}`, {t: s.t, icon: raid ? 'raid' : law || org ? 'law' : 'comm', tone: raid ? (raid.good ? 'ok' : 'bad') : law ? 'warn' : 'info', text: unnamed(s.text, s.who), who: s.who, kind: raid ? 'news' : law || org ? 'law' : 'say', task: s.story ? `story:${s.story}` : null, at: raid ? {x: raid.xz[0], z: raid.xz[1], label: raid.name} : null}, first);
    }
    for (const l of W?.ledger ?? []) {
      push(`m:${l.t}:${l.credits}:${l.why}`, {t: l.t, icon: 'credit', tone: l.credits > 0 ? 'ok' : 'dim', text: `${l.credits > 0 ? '+' : '−'}${credits(Math.abs(l.credits))} · ${l.why}`, who: 'Счёт', kind: 'money', money: l.credits}, true);
    }
    for (const x of W?.qtLog?.log ?? []) {
      if (x.phase !== 'Г' && x.phase !== 'отмена') continue;
      push(`q:${x.trip}:${x.phase}`, {t: x.t_world, icon: 'ship', tone: 'info', text: x.phase === 'Г' ? `Квантовый прыжок: прибытие — ${destName(x.dest)}` : 'Квантовый прыжок отменён', who: 'Судно', kind: 'ship'}, true);
    }
    // A step of a story or a job that has just been done, and new stories.
    for (const s of [...(m.st.story?.list ?? []).map((x) => ['story', x]), ...(m.st.net?.jobs ?? []).filter((x) => x.status !== 'open').map((x) => ['job', x])]) {
      const [src, it] = s;
      const k = `${src}:${it.id}`, was = steps.get(k);
      const nowText = (it.steps ?? []).find((x) => x.now)?.text ?? null;
      const cur = `${it.status}|${nowText}`;
      if (was !== undefined && was !== cur) {
        const step = (it.steps ?? []).find((x) => x.now), target = m.resolve(step?.target, step?.at);
        if (it.status === 'done') push(`${k}:done`, {t: g.t, icon: 'check', tone: 'ok', text: `Выполнено: ${it.title}`, who: src === 'story' ? 'История' : 'Работа', kind: 'task', task: k});
        else if (it.status === 'failed' && src === 'story') push(`${k}:failed`, {t: g.t, icon: 'cross', tone: 'bad', text: `Сорвано: ${it.title}`, who: 'История', kind: 'task', task: k});
        else if (nowText) push(`${k}:${step?.live ? step.id : nowText}`, {t: g.t, icon: 'tasks', tone: 'info', text: nowText, who: it.title, kind: 'task', task: k, at: target ? {place: target.place ?? undefined, x: target.xz?.[0], z: target.xz?.[1], label: target.name} : null});
      }
      steps.set(k, cur);
    }
    first = false;
  };
  function destName(id) { return g.dests.find((d) => d.id === id)?.name ?? id; }
  /** Newest first. */
  m.messages = (n = 99) => m.feed.slice().sort((a, b) => b.t - a.t).slice(0, n);

  // ---------------------------------------------------------------- nodes and what drives between them
  m.nodeState = (id) => m.st.net?.nodes?.[id] ?? null;
  m.nodes = once(() => (m.data.nodes ?? []).filter(m.nodeKnown).map((n) => {
    const s = m.nodeState(n.id);
    const status = s?.status ?? (n.captured ? 'captured' : null);
    const short = [];
    for (const [good, cap] of Object.entries(s?.cap ?? n.cap ?? {})) {
      const have = s?.stock?.[good];
      if (!Number.isFinite(have)) continue;
      const need = m.isNeed(n, good);
      short.push({good, have, cap, k: cap > 0 ? have / cap : 1, need});
    }
    short.sort((a, b) => (b.need - a.need) || a.k - b.k);
    return {...n, live: s, status, why: s?.why ?? '', stocks: short, jobs: m.tasks().filter((t) => t.group === 'open' && t.part !== 'story' && t.part !== 'far' && (t.from ?? t.raw?.node) === n.id)};
  }));
  /** Does the node use this good (as an input or for its people)? */
  m.isNeed = (n, good) => !!(n.uses?.[good] || (n.recipes ?? []).some((r) => r.in?.[good] || r.inputs?.[good]));
  m.vehicles = () => (m.st.vehicles ?? []).map((v) => {
    const spec = m.data.vehicles?.[v.kind] ?? {};
    const xz = Number.isFinite(v.x) ? [v.x, v.z] : v.pos && R ? m.xz(v.pos) : null;
    const mine = v.owner === 'player' || v.rented === true || v.rented === 'player' || v.mine === true;
    return {...v, spec, name: cap1(v.name ?? spec.name ?? v.kind), xz, mine, icon: v.kind};
  });
  m.sub3 = sub;
  return m;
}
