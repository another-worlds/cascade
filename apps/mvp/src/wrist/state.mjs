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
/** The quantum destination of a place. */
const DEST_OF = {city: 'city_approach', station: 'station', belt_station: 'belt_station', settlement: 'settlement', outpost: 'outpost'};
/** What a point of use is called when it has no name of its own. */
const POINT_NAME = {tap: 'Кран', shelf: 'Полка', table: 'Стол', locker: 'Шкафчик', bed: 'Койка', seat: 'Место', dock: 'Погрузка', loader: 'Погрузчик', park: 'Стоянка', face: 'Забой', intake: 'Приёмник', machine: 'Станок', stand: 'Стенд', hatch: 'Люк', door: 'Дверь', gate: 'Ворота', jobs: 'Доска нарядов', market: 'Рынок', vend: 'Автомат', forge: 'Верстак', law: 'Терминал порядка', contracts: 'Доска контрактов'};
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

  // ---------------------------------------------------------------- the person
  m.person = () => {
    const p = m.st.person ?? {}, f = m.ws.fighter ?? {};
    const num = (x) => (Number.isFinite(x) ? x : null);
    return {
      health: num(p.health) ?? num(f.health) ?? 100, water: num(p.water), air: num(p.air_s), airMax: num(p.air_max_s) || 2700,
      breathing: p.breathing ?? null, armour: num(f.armour), battery: num(f.battery), spares: num(f.spares),
      hand: p.hand ?? null, hands: p.hands ?? null, belt: p.belt ?? null, sling: p.sling ?? null, hip: p.hip ?? null, back: p.back ?? null,
      mass: num(p.mass_g), vol: num(p.vol), volMax: num(p.vol_max), lamp: p.lamp ?? null, world: p.world ?? [], lockers: p.lockers ?? {}, has: !!m.st.person,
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
  m.nodeKnown = (n) => !n.hidden || !!m.st.net?.nodes?.[n.id]?.known;
  m.roadKnown = (r) => !r.hidden || ['a', 'b'].some((k) => { const n = nodeById.get(r[k]); return n?.hidden && m.nodeKnown(n); });
  m.where = () => {
    const eye = game.eyeWorld(), S = game.ship;
    const aboard = g.seated || g.frame === g.shipFrame;
    let place = g.frame.kind === 'place' ? g.frame.id : null;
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
      const room = (places[place]?.rooms ?? []).find((r) => r.name && l && l[0] >= r.min[0] && l[0] <= r.max[0] && l[1] >= r.min[1] - 0.5 && l[1] <= r.max[1] + 0.5 && l[2] >= r.min[2] && l[2] <= r.max[2]);
      out.room = room?.name ?? null;
      out.sub = aboard ? 'На борту своего судна' : room?.name ?? (l ? padAt(place, l) : null) ?? 'На открытом месте';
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
   * {place, terminal} | {car} | {node} | {x, z}, a label, and `at`, the point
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
    if (t.car) {
      const v = m.vehicles().find((x) => x.id === t.car);
      if (v?.xz) { out.xz = v.xz.slice(); out.car = t.car; out.kind = 'vehicle'; out.id = `v:${t.car}`; if (!out.name) out.name = v.name; }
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
    if (!out.name) out.name = t.place ? m.placeShort(t.place) : 'Точка';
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
  m.shortOf = (t) => (t.node ? m.node(t.node)?.short : null) ?? t.name;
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
  const STAT = {open: 'open', taken: 'active', accepted: 'active', active: 'active', done: 'done', failed: 'failed', offered: 'open', locked: 'locked', available: 'open', new: 'open'};
  m.tasks = () => {
    const out = [];
    for (const s of m.st.story?.list ?? []) {
      const group = STAT[s.status] ?? (s.id === m.st.story?.active ? 'active' : 'open');
      // A story nobody hands out begins by itself: it is not on offer.
      if (group === 'locked' || (group === 'open' && Array.isArray(s.boards) && !s.boards.length)) continue;
      const now = group === 'active' ? (s.steps ?? []).find((x) => x.now) ?? (s.steps ?? []).find((x) => !x.done) : null;
      const board = group === 'open' ? boardOf(s.boards ?? []) : null;
      out.push({id: `story:${s.id}`, src: 'story', raw: s, group, icon: 'star', kind: 'История', title: s.title, text: s.text, org: s.org ?? null, pay: num(s.reward?.credits ?? s.reward), rep: s.reward?.rep ?? null, minutes: num(s.minutes), end: s.end ?? null, board,
        steps: s.steps ?? [], now, target: group === 'active' ? m.resolve(now?.target, now?.at) : board, until: s.until ?? null});
    }
    for (const j of m.st.net?.jobs ?? []) {
      const now = (j.steps ?? []).find((x) => x.now) ?? (j.steps ?? []).find((x) => !x.done);
      out.push({id: `job:${j.id}`, src: 'job', raw: j, group: STAT[j.status] ?? 'open', icon: {freight: 'truck', escort: 'apc', work: 'jobs', repair: 'repair', guard: 'shield', deliver: 'cargo', water: 'water'}[j.kind] ?? 'jobs', kind: {freight: 'Перевозка', escort: 'Охрана', work: 'Работа', repair: 'Ремонт', deliver: 'Доставка', raid: 'Бой'}[j.kind] ?? 'Работа',
        title: j.title, text: j.text, org: j.org, pay: num(j.pay), rep: num(j.rep), steps: j.steps ?? [], now, from: j.from, to: j.to, good: j.good, units: j.units,
        target: m.resolve(now?.target ?? j.target ?? (j.status === 'open' ? {node: j.from ?? j.to} : null)), until: j.until ?? null});
    }
    const cur = work?.wrist ? work.wrist().task : null;
    const carried = (m.ws.contracts ?? []).find((c) => c.status === 'accepted');
    if (cur && (cur.steps ?? []).length) {
      const steps = cur.steps.map((s) => ({...s}));
      const now = steps.find((s) => s.now) ?? steps.find((s) => !s.done);
      if (now) now.now = true;
      const free = cur.title === 'Работа';
      out.push({id: 'work', src: 'work', group: free ? 'open' : 'active', icon: carried ? 'cargo' : free ? 'jobs' : 'target', kind: carried ? 'Контракт' : free ? 'Подсказка' : 'Сейчас', title: free ? 'Чем заняться' : cur.title, text: cur.hint ?? '', hint: cur.hint, steps, now,
        pay: carried ? (carried.load_pay ?? 0) + (carried.deliver_pay ?? 0) : null, target: carried ? m.resolve({place: carried.to, label: m.placeShort(carried.to)}) : null, until: null});
    }
    for (const c of m.ws.contracts ?? []) {
      if (c === carried) continue;
      const group = c.status === 'open' ? 'open' : c.status === 'done' ? 'done' : c.status === 'failed' ? 'failed' : 'active';
      const n = c.items?.length ?? c.crates ?? 0;
      out.push({id: `contract:${c.id}`, src: 'contract', raw: c, group, icon: 'cargo', kind: 'Перевозка', title: `${m.placeShort(c.from)} — ${m.placeShort(c.to)}`, text: `Ящики: ${n} ${plural(n, 'место', 'места', 'мест')}. Взять на доске контрактов: ${m.placeShort(c.from)}.`, org: null, pay: (c.load_pay ?? 0) + (c.deliver_pay ?? 0), rep: null, steps: [], target: m.resolve({place: c.from, spot: `${c.from === 'belt_station' ? 'belt' : c.from}_contracts`, label: `Доска контрактов · ${m.placeShort(c.from)}`}), until: null, from: c.from, to: c.to});
    }
    const rank = {active: 0, open: 1, done: 2, failed: 3}, src = {story: 0, job: 1, work: 2, contract: 3};
    out.sort((a, b) => rank[a.group] - rank[b.group] || src[a.src] - src[b.src]);
    return out;
  };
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
      return {id, name: o.name, short: o.short, color: o.color, n, rank: names[id] ?? steps[i]?.name ?? '', step: i, next: steps[i + 1] ?? null, wanted: m.st.law?.wanted?.[id] ?? 0, text: o.text ?? '', gives: o.gives ?? null};
    });
  };
  m.law = () => {
    const l = m.st.law ?? {};
    const w = Object.entries(l.wanted ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0] ?? null;
    return {status: l.status ?? 'free', fine: l.fine ?? 0, crimes: l.crimes ?? [], sentence: l.sentence_s ?? 0, left: l.left_s ?? 0, wanted: w ? {org: w[0], level: w[1]} : null, has: !!m.st.law};
  };

  // ---------------------------------------------------------------- messages
  const push = (key, msg, quiet = false) => {
    if (seen.has(key)) { const old = seen.get(key); if (msg.text && old.text !== msg.text) old.text = msg.text; return; }
    seen.set(key, msg);
    msg.key = key;
    m.feed.push(msg);
    if (m.feed.length > 160) seen.delete(m.feed.shift().key);
    if (!quiet) { m.unread++; m.onMessage?.(msg); }
  };
  let feedT = -1, first = true, steps = new Map();
  /** Collect what is new, about four times a second. */
  m.step = () => {
    if (g.t - feedT < 0.25 && g.t >= feedT) return;
    feedT = g.t;
    for (const e of m.st.net?.events ?? []) {
      if (!e.text) continue;
      const n = e.node ? m.node(e.node) : null;
      push(`e:${e.id}`, {t: e.t ?? g.t, icon: EVENT_ICON[e.kind] ?? 'comm', tone: EVENT_TONE[e.kind] ?? 'info', text: e.text, who: n?.short ?? (e.road ? m.road(e.road)?.name : null) ?? 'Округ', at: Number.isFinite(e.x) ? {x: e.x, z: e.z, label: n?.short ?? m.road(e.road)?.name ?? 'Место события'} : n ? {node: n.id, label: n.name} : null, until: e.until, kind: e.kind}, first);
    }
    for (const s of m.st.story?.says ?? []) push(`s:${s.t}:${s.who}:${s.text}`, {t: s.t, icon: 'comm', tone: 'info', text: s.text, who: s.who, kind: 'say', task: s.story ? `story:${s.story}` : null}, first);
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
        else if (it.status === 'failed') push(`${k}:failed`, {t: g.t, icon: 'cross', tone: 'bad', text: `Сорвано: ${it.title}`, who: src === 'story' ? 'История' : 'Работа', kind: 'task', task: k});
        else if (nowText) push(`${k}:${nowText}`, {t: g.t, icon: 'tasks', tone: 'info', text: nowText, who: it.title, kind: 'task', task: k, at: target ? {place: target.place ?? undefined, x: target.xz?.[0], z: target.xz?.[1], label: target.name} : null});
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
  m.nodes = () => (m.data.nodes ?? []).filter(m.nodeKnown).map((n) => {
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
    return {...n, live: s, status, why: s?.why ?? '', stocks: short, jobs: (m.st.net?.jobs ?? []).filter((j) => j.status === 'open' && (j.from === n.id || (!j.from && j.to === n.id)))};
  });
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
