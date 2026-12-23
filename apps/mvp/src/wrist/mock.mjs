// A hard day for the wristband's checks (tools/wrist-check.mjs): the core's own
// `region_state()` with trouble laid over it, so that every page has its
// longest words at once: nodes captured and stopped, a raid, work in every
// state, the law after the player, a cell. The game never loads this file: the
// check runs its text in the page (`mockState.toString()`), so the function
// must not use anything from outside itself.

/**
 * data: `region()`; real: the core's `region_state()`; t: world seconds; o:
 * {law: 'wanted' | 'prison' | 'report', raiders: is their camp found}.
 */
export function mockState(data, real, t, o = {}) {
  const at = (road, k) => { const p = data.roads.find((r) => r.id === road)?.pts ?? [[0, 0]]; const q = p[Math.min(p.length - 1, Math.max(0, Math.round(k * (p.length - 1))))]; return {x: q[0], z: q[1]}; };

  // ---- the network: three nodes in trouble, the raiders' camp found
  const net = {...(real.net ?? {}), nodes: {...(real.net?.nodes ?? {})}};
  const trouble = {outpost: ['captured', 'захвачено «Ржавыми»'], icework: ['stopped', 'сломан насос плавильни'], garrison: ['short', 'кончаются заряды, осталось на час']};
  for (const [id, [status, why]] of Object.entries(trouble)) {
    const n = net.nodes[id];
    if (n) net.nodes[id] = {...n, status, why, lines: (n.lines ?? []).map((l, i) => ({...l, state: status === 'captured' ? 'captured' : status === 'stopped' && i === 0 ? 'broken' : l.state}))};
  }
  if (o.raiders && net.nodes.raiders) net.nodes.raiders = {...net.nodes.raiders, known: true};
  net.events = [
    {id: 'mock1', kind: 'captured', t: t - 420, node: 'outpost', text: '«Ржавые» заняли рудник «Рудный-7»: руда не едет', until: t + 9000},
    {id: 'mock2', kind: 'lost', t: t - 95, road: 'r5', ...at('r5', 0.55), text: 'На Рудной дороге сгорел грузовик с едой', until: t + 9000},
    ...(net.events ?? []),
  ];

  // ---- work in every state
  const steps = (j) => (j.steps ?? []).map((s, i) => ({...s, done: i < 1, now: i === 1}));
  net.jobs = (net.jobs ?? []).map((j, i) => (i === 0 ? {...j, status: 'taken', steps: steps(j), home: 1, aboard: 1, until: t + 1500} : i === 1 ? {...j, status: 'done'} : i === 2 ? {...j, status: 'failed'} : j));
  const labour = {...(real.labour ?? {}), jobs: (real.labour?.jobs ?? []).map((j, i) => (i === 0 ? {...j, status: 'active', have: (j.need ?? 2) * 0.45} : j))};
  const shift = {...(real.shift ?? {}), jobs: (real.shift?.jobs ?? []).map((j, i) => (i === 0 ? {...j, status: 'done', act: {kind: 'shift_pay', job: 'sort'}} : j))};

  // ---- the law
  const wanted = o.law === 'wanted', held = o.law === 'prison';
  const crime = (id, name, org, ago, place, witness, fine, status) => ({id, kind: id, name, org, t: t - ago, place, place_name: data.nodes.find((n) => n.id === place)?.name ?? place, how: '', witness, level: 1, fine, due_t: t - ago + 900, status});
  const law = {
    ...(real.law ?? {}), rep: {...(real.law?.rep ?? {}), pereval: 262, garrison: wanted ? -120 : 60, free: 35, rust: -410}, wanted: wanted ? {garrison: 2} : {}, level: wanted ? 2 : 0,
    fine: wanted || held ? 180 : 0, status: held ? 'prison' : wanted ? 'wanted' : 'free', sentence_s: held ? 480 : 0, left_s: held ? 312 : 0,
    moved: {pereval: {d: 12, why: 'выгодная сделка с узлом', t: t - 30}, rust: {d: -40, why: 'отбитый грузовик', t: t - 60}},
    crimes: o.law === 'report' ? [] : [crime('theft', 'Кража', 'pereval', 1300, 'hub', 'Штефан Борн', 60, 'paid'), crime('hijack', 'Угон машины', 'garrison', 210, 'garrison', 'дрон гарнизона', 120, 'open'), crime('trespass', 'Проход в закрытую зону', 'garrison', 1060, 'garrison', 'камера ворот', 60, 'late')],
    patrol: wanted ? {state: 'call', eta_s: 95, dist: 1400, sees: false, left_s: 0, cars: ['v_apc1']} : null,
    report: o.law === 'report' ? {deed: 'd1', witness: 'Марта Кольцова', id: 'hub_clerk', kind: 'npc', place: 'hub', spot: 'hub_clerk', pos: [0, 60_000_000, 0], left_s: 9, total_s: 20, price: 60, talk: true, link: true, others: 0} : null,
  };
  const prison = held ? {...(real.prison ?? {}), held: true, sentence_s: 480, left_s: 312, merits: 2, place_now: 'Забой, участок 3'} : real.prison;

  // ---- the roads and the machines
  const raid = at('r5', 0.45), squads = {
    ...(real.squads ?? {}),
    groups: [{id: 'm1', side: 'garrison', kind: 'patrol', ...at('r10', 0.45), state: 'calm', alive: 4, members: []}, {id: 'm2', side: 'rust', kind: 'raid', x: raid.x + 60, z: raid.z - 40, state: 'fight', alive: 5, members: []}],
    patrols: [{id: 'p1', name: 'Патруль «Север»', group: 'm1', phase: 'call', car: 'v_apc1', ...at('r10', 0.45)}],
    raids: o.raiders ? [{kind: 'raid', id: 91, road: 'r5', site: 'amb4', name: 'Рудный спуск', ...raid, t: t - 40, until: t + 200, text: 'Рудный спуск: нападение на грузовик', phase: 'fight', outcome: '', truck: 'nt3', crates: 4, taken: 0, foes: 5, help: 0, to: 'outpost'}] : [],
  };
  const vehicles = (real.vehicles ?? []).map((v) => (v.id === 'v_rover1' ? {...v, rented: true, energy: (v.energy ?? 100) * 0.63, hull: (v.hull_max ?? 100) * 0.71, parts: {...(v.parts ?? {}), wheel_rl: 34, motor: 78}} : v));
  return {...real, net, labour, shift, law, prison, squads, vehicles};
}
