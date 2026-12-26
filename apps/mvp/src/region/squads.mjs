// The war for the roads on the page: raiders, soldiers, patrols, convoys
// (GAMEPLAY.md; the core's side is region/squads.rs).
//   squads/people.mjs   the people of the groups, instanced
//   squads/shots.mjs    bullets, hits, bursts and their sounds
//   squads/stones.mjs   the boulders of the ambush places
//   squads/wheel.mjs    the wheel that is changed at the roadside
//   squads/jack.mjs     the jack that lifts the truck for it
// Everything that moves comes from the core in one array a frame
// (`core.squads()`); what is slow (the convoy's phase, raids, names) comes
// with `region_state().squads`.
import {add, sub, dot, len, mad, dist, qrot} from '../game/math.mjs';
import {createPeople, POSE} from './squads/people.mjs';
import {createShots} from './squads/shots.mjs';
import {createStones} from './squads/stones.mjs';
import {createWheel} from './squads/wheel.mjs';
import {createJack} from './squads/jack.mjs';
import {createBurn} from './squads/burn.mjs';

export function createSquads(R) {
  const {core, g} = R;
  const people = createPeople(R), shots = createShots(R), stones = createStones(R), wheel = createWheel(R), jack = createJack(R, wheel), burn = createBurn(R, shots);
  const st = () => R.st.squads ?? {};
  const T = {gunner: null, target: null, at: -1};
  let ready = false;

  function read() {
    const a = core.squads();
    if (!a?.length) return;
    const [men, manN, bul, bulN, ev, evN] = a;
    people.read(a, 6, men, manN);
    shots.read(a, 6 + men * manN, bul, bulN, 6 + men * manN + bul * bulN, ev, evN);
    ready = true;
  }

  // ---- what the hands can do here
  const names = new Map();
  function person(m) {
    const G = (st().groups ?? []).find((q) => q.n === m.group);
    return G ? {id: G.id, name: G.members[m.n]?.name ?? ''} : null;
  }
  // The wheel at the roadside is changed by the hands of forge/repair.mjs: its
  // case is made of what the core says about the convoy.
  const guest = {of: null, r: null, near: false};
  function mendCase() {
    const c = st().convoy, m = c?.mend;
    if (guest.of !== m) {
      const truck = m && c.trucks.find((t) => t.hurt)?.car;
      guest.of = m;
      const step = R.data.forge.nodes.jobs.tire.steps[m?.job], over = !!m && m.job >= m.of;
      guest.r = truck ? {id: wheel.CASE, guest: true, machine: 'tire', car: truck, part: 'wheel_fr', seen: true, live: false, kit: m.kit, steps: Array.from({length: m.of}, (_, i) => (i < m.job ? 1 : 0)), bolts: 0, units: {}, health: 0, at: m.at, more: wheel.more, wait: jack.wants(!!step?.up, over)} : null;
    }
    return guest.near ? guest.r : null;
  }
  const cands = [];
  function look() {
    cands.length = 0;
    if (g.pose || g.anim || g.seated) return null;
    const mend = st().convoy?.mend;
    if (mend) {
      // They answer from farther away than the hands reach: the look finds them first.
      if (!mend.kit) cands.push({kind: 'kit', p: mend.kit_at, r: 0.38, reach: SEEN});
      if (!mend.kit || dist(mend.at, R.game.eyeWorld()) > HANDS) cands.push({kind: 'wheel', p: mend.at, r: 0.62, reach: SEEN});
    }
    // The crates of a truck that raiders have stopped.
    for (const r of st().raids ?? []) {
      if (r.phase !== 'fight' && r.phase !== 'leave') continue;
      const c = R.vehicles.byId(r.truck);
      if (!c || Math.abs(c.v) > 0.4 || dist(c.pos, R.game.eyeWorld()) > 12) continue;
      const load = R.vehicles.st(c.id)?.load ?? [];
      load.forEach((good, cell) => { const p = good && R.vehicles.cellPos(c.id, cell); if (p) cands.push({kind: 'rob', p, r: 0.6, reach: 3.05, car: c.id, cell, good}); });
    }
    for (const m of people.list) if (m.pose === POSE.giveUp && !(m.flags & 8) && m.d < 6) cands.push({kind: 'disarm', p: mad(m.pos, R.geo.axes(...R.geo.xz(m.pos))[1], 1.0), r: 0.5, reach: 2.6, m});
    return cands.length ? R.gaze(cands) : null;
  }
  const HANDS = 2.9, SEEN = 4.5;

  function press(code) {
    if (jack.press(code)) return true;
    if (code !== 'KeyE') return false;
    const t = look();
    if (!t) return false;
    if ((t.kind === 'kit' || t.kind === 'wheel') && t.d > HANDS) return true;
    if (t.kind === 'kit') { if (R.act('squad_kit', {}, t.p, 2.9).ok) { R.sfx('clink', {gain: 0.6, at: t.p}); R.toast('Силовой ключ у вас', 'домкрат лежит в ящике', 4); } return true; }
    if (t.kind === 'wheel') { R.act('squad_mend', {}, t.p, 2.9); return true; } // no key: the core says where it is
    if (t.kind === 'rob') return R.hold(`rob${t.car}/${t.cell}`, 1.5, () => { if (R.act('squad_rob', {car: t.car, cell: t.cell}, t.p, 3.2).ok) R.sfx('clunk', {gain: 0.7, at: t.p}); }, {keep: () => { const q = look(); return q?.kind === 'rob' && q.cell === t.cell; }});
    if (t.kind === 'disarm') {
      const who = person(t.m);
      if (!who) return true;
      return R.hold(`arm${t.m.group}/${t.m.n}`, 0.9, () => { if (R.act('squad_disarm', {group: who.id, n: t.m.n}, t.p, 2.8).ok) R.sfx('clink', {gain: 0.5, at: t.p}); }, {keep: () => look()?.m === t.m});
    }
    return false;
  }
  function prompt() {
    const own = jack.prompt();
    if (own) return own;
    const t = look();
    if (!t) return null;
    if (t.kind === 'kit') return t.d > HANDS ? ['Ящик «Рыси»: ключ и домкрат', 'подойдите ближе'] : ['E — открыть ящик и взять ключ', 'домкрат там же'];
    if (t.kind === 'rob') { const k = R.holdK(`rob${t.car}/${t.cell}`); return [`E — снять ящик: ${(R.data.goods?.[t.good]?.name ?? t.good).toLowerCase()}`, k ? R.squares(k) : 'чужой груз']; }
    if (t.kind === 'wheel') {
      return st().convoy.mend.kit ? ['Пробитое колесо', 'подойдите ближе'] : ['Колесо пробито', 'ключ и домкрат — в ящике «Рыси», справа на борту'];
    }
    const k = R.holdK(`arm${t.m.group}/${t.m.n}`), who = person(t.m);
    return ['E — забрать оружие', k ? R.squares(k) : who ? `${who.name} сдаётся` : 'сдаётся'];
  }

  // ---- the gun of the vehicle under the player
  const KIND = {truck: 'Вол', apc: 'Рысь', buggy: 'Шакал', rover: 'Пчела'};
  /**
   * Who is on the line from the eye of a hand-held glass: {name, dist, v (m/s)} or null. It measures metres and
   * speed of what it sees, not through a wall or a hill; a name it has only from who says one: our soldiers and the
   * vehicles whose transponder works (region/voice.rs).
   */
  function seek(o, d, up, reach = 900) {
    let best = null, score = 0.012;
    const test = (at, r, name, v) => {
      const q = sub(at, o), L = len(q); if (L < 3 || L > reach || dot(q, d) <= 0) return;
      const off = Math.max(0, len(sub(q, d.map((x) => x * dot(q, d)))) - r) / L; if (off >= score) return;
      score = off + 1e-6; best = {name, dist: L, v, to: q.map((x) => x / L), r};
    };
    for (const m of people.list) { if (m.pose === POSE.down || m.pose === POSE.giveUp || m.car >= 0) continue; test(mad(m.pos, up, 0.95), 0.55, m.side > 0.5 ? null : 'свой', m.v ?? 0); }
    for (const v of R.vehicles.cars) { if (!v || (v.flags & R.vehicles.FLAG.hidden) || v.idx === R.vehicles.riding?.i) continue; const s = R.st.vehicles?.find((x) => x.id === v.id); test(add(v.pos, qrot(v.q, [0, 1.2, 0])), 1.6, s?.says ? s.name || v.def.short : null, len(v.vel ?? [0, 0, 0])); }
    // The shields of the open lane: something to try a glass on.
    const F = g.frames.works; if (F && dist(F.origin, o) < 300) for (const t of R.data.forge?.targets ?? []) test(F.toSys(t.c), t.r * 0.6, 'щит', 0);
    return best && R.core.clear_way(new Float64Array(o), new Float64Array(best.to), best.dist) < best.dist - best.r - 0.8 ? null : best;
  }
  /** What the barrel of a vehicle points at: {name, dist, foe} or null. Ten times a second at most. */
  function aimAt(c) {
    if (g.t - T.at < 0.1 && g.t >= T.at) return T.target;
    T.at = g.t;
    const o = R.vehicles.toSys(c.id, c.def.turret.pivot), y = c.turret[0], p = c.turret[1];
    const d = qrot(c.q, [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
    let best = null, score = 0.024;
    const test = (at, r, name, foe) => {
      const v = sub(at, o), L = len(v);
      if (L < 4 || L > 700) return;
      const off = Math.max(0, len(sub(v, d.map((x) => x * dot(v, d)))) - r) / L;
      if (dot(v, d) > 0 && off < score) { score = off + 1e-6; best = {name, dist: L, foe}; }
    };
    for (const m of people.list) {
      if (m.pose === POSE.down || m.pose === POSE.giveUp || m.car >= 0) continue;
      test(mad(m.pos, qrot(c.q, [0, 1, 0]), 0.95), 0.7, m.side > 0.5 ? 'Ржавый' : 'свой', m.side > 0.5);
    }
    for (const v of R.vehicles.cars) {
      if (!v || v.idx === c.idx || (v.flags & (R.vehicles.FLAG.hidden | R.vehicles.FLAG.wreck))) continue;
      test(add(v.pos, qrot(v.q, [0, 1.2, 0])), 1.8, KIND[v.kind] ?? v.def.short, v.owner === 'raiders' || v.livery === 'rust');
    }
    return (T.target = best);
  }

  // ---- what the core said
  function fact(f) {
    const d = f.data ?? f;
    if (f.kind === 'turret_shot') {
      const c = R.vehicles.riding != null ? T.gunner : null;
      if (c && g.head) { g.head.pitch += 0.0021 + Math.random() * 0.0017; g.head.yaw += (Math.random() - 0.5) * 0.0032; }
      if (c?.m.turret) c.m.turret.heat(d.heat ?? 0);
    } else if (f.kind === 'turret_hot') R.sfx('sqHot', {gain: 0.6, on: true});
    else if (f.kind === 'turret_cool') R.sfx('sqHot', {gain: 0.6, on: false});
    else if (f.kind === 'vehicle_wreck') burn.wreck(d.vehicle);
    else if (f.kind === 'vehicle_hit' && d.vehicle === R.vehicles.riding?.car.id && d.by && !['удар', 'жёсткое приземление'].includes(d.by)) {
      // In the seat a hit is a knock in the plates, a heavy one throws the head.
      const k = Math.min(1, (d.damage ?? 1) / 26), r = () => Math.random() - 0.5;
      R.sfx('sqHull', {gain: 0.3 + 0.6 * k, big: k > 0.5});
      R.vehicles.kick([r() * (0.25 + 1.6 * k), 0.15 + 0.8 * k, r() * (0.25 + 1.6 * k)]);
    }
  }

  // ---- the debugger's starts
  const S = {scenario: 'story_convoy', group: 'district'};
  const road = (id, s, right) => { const i = (R.data.roads ?? []).findIndex((r) => r.id === id); if (i < 0) return null; const p = R.roads.pointAt(i, s), y = p.yaw; return [p.x + Math.cos(y) * right, p.z - Math.sin(y) * right]; };
  const jumps = [
    {id: 'story-convoy', label: 'Конвой: доска заставы', group: 'stories', scenario: 'story_convoy', stage: 'start', at: {place: 'garrison', terminal: 'garrison_jobs'}},
    {...S, id: 'convoy-ambush', label: 'Конвой: у пулемёта «Рыси», 200 м до засады', stage: 'ambush', at: {car: 'v_apc1', seat: 1}},
    {...S, id: 'convoy-driver', label: 'Конвой: за рулём «Рыси», 200 м до засады', stage: 'driver', at: {car: 'v_apc1', seat: 0}},
    {...S, id: 'convoy-mend', label: 'Конвой: бой позади, у грузовика пробито колесо', stage: 'mend', at: (r) => { const [x, z] = R.geo.xz(r.at), [kx, kz] = R.geo.xz(r.kit), l = Math.hypot(kx - x, kz - z) || 1; return {xz: [x + (kx - x) / l * 1.2 + (kz - z) / l * 2.1, z + (kz - z) / l * 1.2 - (kx - x) / l * 2.1], look: [x, z, 0.6]}; }},
    {...S, id: 'raid-now', label: 'Налёт на грузовик в 150 м', stage: 'raid', at: (r) => { const p = road('r6', 1100.7 - 128, -34) ?? [r.x - 120, r.z - 60]; return {xz: p, look: [r.x, r.z, 1]}; }},
    {...S, id: 'patrol-road', label: 'Патруль «Кордона» едет навстречу', stage: 'patrol', at: (r) => { const p = road('r1', 1010, 7) ?? [r.x + 90, r.z]; return {xz: p, look: [r.x, r.z, 1]}; }},
  ];

  return {
    ahead: 1,
    people, shots, stones, burn, jack, jumps, press, prompt, fact, aimAt, seek, names, mendCase,
    get state() { return st(); },
    /** Is it the armoured car whose crew rides with the player? */
    mates(id) { const c = st().convoy; return c?.car === id && ['road', 'fight', 'mend', 'on'].includes(c.phase); },
    onGunner(on, car) { T.gunner = on ? car : null; T.target = null; T.at = -1; if (on) R.sfx('powerUp', {gain: 0.25}); },
    step(dt) { read(); const m = st().convoy?.mend; guest.near = !!m && dist(m.at, R.game.eyeWorld()) < 44; wheel.step(dt); jack.step(dt); burn.step(dt); shots.step(dt); },
    draw(eye, camQ, dt) {
      void camQ;
      if (!ready) return;
      people.draw(eye, dt); shots.draw(eye, dt); burn.draw(eye); stones.draw(eye); wheel.draw(eye); jack.draw(eye);
      if (T.gunner?.m.turret) { const s = R.vehicles.st(T.gunner.id); if (s) T.gunner.m.turret.heat(s.heat ?? 0); }
    },
    /** For the bots: the nearest enemy that stands, in the open. */
    nearest(side = 1) { return people.list.filter((m) => m.side === side && m.pose !== POSE.down && m.pose !== POSE.giveUp).sort((a, b) => dist(a.pos, g.eyes ?? R.game.eyeWorld()) - dist(b.pos, g.eyes ?? R.game.eyeWorld()))[0] ?? null; },
  };
}
