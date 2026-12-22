// A busy district for the wristband's checks (tools/wrist-check.mjs): the parts
// of `region_state()` that say what the network, the law and the squads do,
// made up from the district's data in the shapes of GAMEPLAY.md. The game never
// loads this file: the check runs its text in the page (`mockState.toString()`),
// so the function must not use anything from outside itself.

/**
 * `real` with the made-up parts laid over it. data: `region()`; real: the
 * core's `region_state()`; t: world seconds; o: {law: 'wanted' | 'prison' |
 * 'free', raiders: is their camp found, keep: names of parts to leave real}.
 */
export function mockState(data, real, t, o = {}) {
  const keep = new Set(o.keep ?? []);
  const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };
  const node = (id) => data.nodes.find((n) => n.id === id);
  const road = (id) => data.roads.find((r) => r.id === id);
  const at = (id, k) => { const p = road(id)?.pts ?? [[0, 0]]; const q = p[Math.min(p.length - 1, Math.max(0, Math.round(k * (p.length - 1))))]; return {x: q[0], z: q[1]}; };

  // ---- the network: stocks, prices, lines, trucks, news, jobs
  const TROUBLE = {
    settlement: ['short', 'воды осталось на смену', {water: 0.10, parts: 0.3}], icework: ['stopped', 'сломан насос плавильни', {water: 0.06, ice: 0.92}],
    works: ['short', 'нет литиевой соли', {ore_li: 0.02, cells: 0.12, modules: 0.2}], outpost: ['captured', 'Ржавые держат ствол', {ore_fe: 0.3, water: 0.05}], garrison: ['short', 'кончаются заряды', {ammo: 0.13}],
  };
  const nodes = {};
  for (const n of data.nodes) {
    const [status, why, lack] = TROUBLE[n.id] ?? ['ok', '', {}];
    const stock = {}, cap = {...n.cap}, price = {}, buy = {}, made = new Set((n.recipes ?? []).flatMap((r) => Object.keys(r.out ?? {})));
    for (const g of Object.keys(cap)) {
      const k = lack[g] ?? 0.28 + 0.62 * hash(n.id + g), base = data.goods[g]?.base ?? 10;
      stock[g] = Math.round(cap[g] * k * 10) / 10;
      price[g] = Math.max(1, Math.round(base * (made.has(g) ? 0.72 : 1.05) * (1.55 - 0.85 * k)));
      buy[g] = Math.max(1, Math.round(price[g] * 0.88));
    }
    const lines = (n.recipes ?? []).map((r) => {
      const need = Object.keys(r.in ?? {}).filter((g) => (stock[g] ?? 0) < (r.in[g] ?? 0) * 1.5);
      const state = status === 'captured' ? 'captured' : n.id === 'icework' && r.id === 'melt' ? 'broken' : need.length ? 'no_input' : Object.keys(r.out ?? {}).every((g) => (stock[g] ?? 0) >= (cap[g] ?? 1) * 0.98) ? 'full' : 'run';
      return {id: r.id, name: r.name ?? r.id, state, k: 0.5, need};
    });
    nodes[n.id] = {status, why, known: !n.hidden || !!o.raiders, stock, cap, price, buy, lines};
  }
  const runs = [['r1', 'hub', 'settlement', 'water', 0.62], ['r1', 'settlement', 'hub', null, 0.3], ['r2', 'icework', 'hub', 'ice', 0.45], ['r3', 'hub', 'works', 'ore_li', 0.7], ['r4', 'smelter', 'settlement', 'metal', 0.36], ['r6', 'smelter', 'works', 'metal', 0.5], ['r7', 'farm', 'settlement', 'food', 0.55], ['r11', 'camp', 'works', 'crystal', 0.4]];
  const trucks = runs.map(([r, from, to, good, k], i) => ({id: `tr${i + 1}`, idx: i, from, to, good, units: good ? 6 : 0, state: 'drive', eta_s: Math.round(80 + 160 * (1 - k)), road: r, s: 0, ...at(r, (k + t * 0.002) % 1)}));
  trucks.push({id: 'tr9', idx: 8, from: 'smelter', to: 'outpost', good: 'food', units: 6, state: 'lost', eta_s: 0, road: 'r5', s: 0, ...at('r5', 0.55)});
  const raid = at('r5', 0.55), found = node('raiders')?.pos ?? [0, 0];
  const events = [
    {id: 'e1', kind: 'shortage', t: t - 900, node: 'settlement', text: 'В «Куполе» кончается вода: краны закроют к вечеру', until: t + 9000},
    {id: 'e2', kind: 'broken', t: t - 640, node: 'icework', text: 'На «Леднике» встала плавильня: сломан насос', until: t + 9000},
    {id: 'e3', kind: 'captured', t: t - 420, node: 'outpost', text: 'Ржавые заняли «Рудный-7»', until: t + 9000},
    {id: 'e4', kind: 'price', t: t - 300, node: 'garrison', text: 'Кордон платит за заряды вдвое', until: t + 9000},
    {id: 'e5', kind: 'raid', t: t - 95, road: 'r5', ...raid, text: 'Налёт на Рудной дороге: горит грузовик с едой', until: t + 9000},
    ...(o.raiders ? [{id: 'e6', kind: 'found', t: t - 20, node: 'raiders', x: found[0], z: found[1], text: 'Найдена стоянка Ржавых', until: t + 9000}] : []),
  ];
  const step = (text, done = false, now = false) => ({text, done, now});
  const jobs = [
    {id: 'j1', kind: 'freight', title: 'Лёд на «Перевал»', org: 'pereval', from: 'icework', to: 'hub', good: 'ice', units: 6, pay: 190, rep: 12, text: 'Плавильня стоит, лёд копится. Отвезите шесть мест на склад узла.', status: 'taken', steps: [step('Приехать на «Ледник»', true), step('Загрузить лёд у дока', false, true), step('Довезти до «Перевала»')], target: {node: 'icework', label: 'Погрузка на «Леднике»'}, until: t + 1500},
    {id: 'j2', kind: 'escort', title: 'Проводить грузовик до «Рудного»', org: 'garrison', from: 'smelter', to: 'outpost', pay: 260, rep: 20, text: 'На Рудной дороге засады. Нужен второй борт с оружием.', status: 'open', steps: [], until: t + 2400},
    {id: 'j3', kind: 'repair', title: 'Починить насос плавильни', org: 'pereval', from: 'icework', pay: 240, rep: 25, text: 'Ключ и прокладка лежат в мастерской.', status: 'open', steps: [], until: null},
    {id: 'j4', kind: 'deliver', title: 'Заряды для «Кордона»', org: 'garrison', from: 'works', to: 'garrison', good: 'ammo', units: 2, pay: 150, rep: 15, text: 'Два места зарядов. Без опозданий.', status: 'open', steps: [], until: t + 800},
    {id: 'j5', kind: 'work', title: 'Смена в «Перевале»', org: 'pereval', from: 'hub', pay: 90, rep: 6, text: 'Сортировка ящиков, восемь минут.', status: 'done', steps: [step('Отработать смену', true)]},
  ];
  const flows = [['icework', 'hub', 'ice', 14], ['hub', 'settlement', 'water', 9.5], ['farm', 'settlement', 'food', 11], ['smelter', 'works', 'metal', 8], ['smelter', 'settlement', 'metal', 3], ['works', 'garrison', 'ammo', 2.2], ['camp', 'works', 'ore_li', 1.4], ['camp', 'works', 'crystal', 0.6], ['hub', 'farm', 'water', 6]].map(([from, to, good, per_h]) => ({from, to, good, per_h}));

  // ---- the law, the squads, the machines
  const wanted = o.law === 'free' ? {} : {garrison: 2}, prison = o.law === 'prison';
  const law = {
    rep: {kupol: 134, pereval: 262, garrison: o.law === 'free' ? 60 : -120, free: 35, rust: -410}, wanted, fine: o.law === 'free' ? 0 : 180,
    status: prison ? 'prison' : o.law === 'free' ? 'free' : 'wanted', sentence_s: prison ? 480 : 0, left_s: prison ? 312 : 0,
    crimes: o.law === 'free' ? [] : [{id: 'c1', kind: 'theft', org: 'pereval', t: t - 1300, how: 'взята чужая вещь: батарея карабина', fine: 60, seen: true, paid: true}, {id: 'c2', kind: 'hijack', org: 'garrison', t: t - 210, how: 'угнан чужой вездеход', fine: 120, seen: true}, {id: 'c3', kind: 'trespass', org: 'garrison', t: t - 60, how: 'проход в закрытую зону', fine: 60, seen: false}],
  };
  const squads = {groups: [
    {id: 'p1', side: 'garrison', kind: 'patrol', ...at('r10', 0.45), state: 'patrol', members: 3}, {id: 'p2', side: 'garrison', kind: 'convoy', ...at('r9', 0.7), state: 'drive', members: 4},
    {id: 'x1', side: 'rust', kind: 'raid', known: true, x: raid.x + 160, z: raid.z - 120, state: 'attack', members: 5},
  ]};
  const vehicles = (real.vehicles ?? []).map((v) => (v.id === 'v_rover1' ? {...v, rented: true, energy: (v.energy ?? 100) * 0.63, hull: (v.hull_max ?? 100) * 0.71, parts: {...(v.parts ?? {}), wheel_rl: 34, motor: 78}} : v));
  const made = {net: {nodes, trucks, flows, events, jobs}, law, squads, vehicles};
  const out = {...real};
  for (const [k, v] of Object.entries(made)) if (!keep.has(k)) out[k] = v;
  return out;
}
