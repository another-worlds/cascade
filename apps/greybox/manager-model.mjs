// The middle level (Misha's slice, vision proposal of PR #67): a shop of people, shifts and decisions.
// A goal comes from above («raise output»), the manager chooses the way: overtime (fast; fatigue and
// discontent pile up, scrap grows) or hiring (slow and costly; a newcomer's strength shows only in
// work). The result shows down on the shop floor after game time.
//
// STAND-IN FOR THE CORE. The world lives in the core (ADR 0001); this slice keeps its model here, pure
// and seeded, so the page only draws it and `manager-check.mjs` can test it in Node. If the slice is
// approved, this model moves into cascade-core and the page keeps drawing. People are conserved: a
// hire comes from the district's labour pool and a person who leaves goes back to it (ADR 0004).
//
// The goal comes from the post above, the district mayor (`district-model.mjs`). A person the mayor puts in the
// manager's chair leaves the bench (state 'manager'): the shop loses a pair of hands.
//
// Time: hours since 00:00 of day 1; the day turns at 06:00. Rates are per game hour.

export const RATE = 0.25;      // modules an hour from a rested worker of skill 1
export const BENCHES = 8;
export const TRIAL_H = 16;     // worked hours before a newcomer's strength is known
export const HIRE_FEE = 300;   // credits to search and sign one person
export const WAGE = 40;        // credits a day for 8 hours
export const SHIFTS = ['A', 'B', 'C'];
// windows on the 06:00..30:00 axis of one working day
export const REGIMES = {
  '3x8': {A: [6, 14], B: [14, 22], C: [22, 30]},
  '2x12': {A: [6, 18], B: [18, 30], C: [22, 30]},
};
export const REGIME_NAME = {'3x8': 'три смены по 8 часов', '2x12': 'две смены по 12 часов'};

const VETERANS = ['Ирина Волкова', 'Артём Соколов', 'Геннадий Климов', 'Максим Нечаев', 'Ольга Ким', 'Руслан Ахмедов',
  'Лена Орлова', 'Пётр Зуев', 'Дина Шарипова', 'Олег Бойко', 'Света Лунина', 'Тимур Галиев'];
const POOL = ['Илья Карпов', 'Ася Белова', 'Нурлан Сеитов', 'Вика Громова', 'Женя Ли', 'Марат Исаев',
  'Таня Рябова', 'Костя Фомин', 'Алина Шевчук', 'Рома Гусев', 'Зоя Петрова', 'Денис Ушаков'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dayOf(t) { return Math.floor((t - 6) / 24) + 1; }
export function clockOf(t) {
  const h = ((t % 24) + 24) % 24;
  return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
}

export function createShop(seed = 7) {
  const r = rng(seed);
  let nextId = 1;
  const person = (name, o) => ({id: nextId++, name, shift: 'A', state: 'staff', skill: 1, potential: 1, known: true, isNew: false,
    fatigue: 0, mood: 0.12, blockH: 0, workedH: 0, acc: 0, bench: -1, duty: false, off: false, planShift: null, planOff: false,
    arrivesAt: 0, ...o});
  const s = {
    t: 6, regime: '3x8', fund: 9000, seed,
    people: [], cards: [], inForce: [], log: [], days: [], today: {made: 0, scrap: 0, overtimeH: 0},
    goal: {from: 'Мэр района', what: 'модулей в сутки', now: 24, target: 36, byDay: 7, state: 'open'},
    events: [], shown: {}, quits: 0,
  };
  VETERANS.forEach((name, i) => {
    const skill = 0.85 + r() * 0.35;
    s.people.push(person(name, {shift: i < 6 ? 'A' : 'B', skill, potential: skill, fatigue: r() * 0.08, acc: r()}));
  });
  for (const name of POOL) {
    const potential = 0.45 + r() * 1.0;
    s.people.push(person(name, {state: 'pool', skill: potential * 0.7, potential, known: false, isNew: true, mood: 0.05, acc: r()}));
  }

  const say = (text) => { s.log.push({t: s.t, text}); if (s.log.length > 60) s.log.shift(); s.events.push({type: 'log', text}); };
  const staff = () => s.people.filter(p => p.state === 'staff');

  function onDuty(p, t) {
    if (p.state !== 'staff' || p.off) return false;
    const [a, b] = REGIMES[s.regime][p.shift] || [0, 0];
    let x = ((t % 24) + 24) % 24;
    if (x < 6) x += 24;
    return x >= a && x < b;
  }

  // ---------- cards: the stack of decisions on the table ----------
  function card(c) {
    if (s.cards.some(x => x.id === c.id && x.state === 'open')) return;
    c.state = 'open'; c.at = s.t;
    s.cards.push(c);
    s.shown[c.kind || c.id] = dayOf(s.t);
    s.events.push({type: 'card', id: c.id});
  }
  const GOAL = () => ({id: 'goal', kind: 'goal', from: s.goal.from, title: 'Поднять выпуск',
    text: `Выпуск модулей: ${s.goal.now} → ${s.goal.target} в сутки к ${s.goal.byDay}-му дню. Как добиться — решает цех.`,
    options: [
      {key: 'overtime', label: 'Переработки', pros: 'Сразу: две смены по 12 часов', cons: 'Копятся усталость и недовольство, растёт брак'},
      {key: 'hire', label: 'Новый найм', pros: 'Третья смена, 6 человек, надолго', cons: `${6 * HIRE_FEE} кр сразу, придут через 1–3 дня, сила новичков неизвестна`},
      {key: 'both', label: 'И то и другое', pros: 'Найм, а пока новые не пришли — переработки', cons: 'Дороже всего, и люди всё равно устают'},
    ]});
  card(GOAL());

  function hire(n) {
    const free = s.people.filter(p => p.state === 'pool');
    const take = free.slice(0, n);
    for (const p of take) {
      const counts = Object.fromEntries(SHIFTS.map(x => [x, staff().filter(q => q.shift === x).length + s.people.filter(q => q.state === 'coming' && q.shift === x).length]));
      p.shift = SHIFTS.slice().sort((a, b) => counts[a] - counts[b])[0];
      p.state = 'coming';
      p.arrivesAt = s.t + 20 + r() * 30;
      p.isNew = true; p.known = false; p.workedH = 0; p.fatigue = 0; p.mood = 0.05;
      s.fund -= HIRE_FEE;
    }
    if (take.length < n) say(`На бирже труда района нашлось только ${take.length} из ${n}.`);
    say(`Найм: ищем ${take.length} человек, первые придут через сутки-трое.`);
  }

  const EFFECT = {
    goal: {
      overtime() { s.regime = '2x12'; s.inForce.push({title: 'Две смены по 12 часов', day: dayOf(s.t)}); say('Цех переходит на две смены по 12 часов.'); },
      hire() { hire(6); s.inForce.push({title: 'Найм: третья смена', day: dayOf(s.t)}); },
      both() { hire(6); s.regime = '2x12'; s.inForce.push({title: 'Найм и две смены по 12 часов', day: dayOf(s.t)}); say('Цех переходит на две смены по 12 часов, пока ищут людей.'); },
    },
    tired: {
      back() { s.regime = '3x8'; s.inForce.push({title: 'Снова три смены по 8 часов', day: dayOf(s.t)}); say('Цех возвращается к трём сменам по 8 часов.'); },
      hold() { say('Держим 12 часов дальше.'); for (const p of staff()) p.mood = Math.min(1, p.mood + 0.05); },
      rest() { const tired = staff().filter(p => p.fatigue > 0.45); for (const p of tired) p.planOff = true; say(`Завтра выходной у ${tired.length} самых уставших.`); },
    },
    pay: {
      pay() { s.fund -= 600; for (const p of staff()) p.mood = Math.max(0, p.mood - 0.25); say('Доплата за переработки: −600 кр.'); },
      refuse() { for (const p of staff()) p.mood = Math.min(1, p.mood + 0.1); say('В доплате отказано. В цеху недовольны.'); },
    },
    back: {
      yes() { s.regime = '3x8'; s.inForce.push({title: 'Снова три смены по 8 часов', day: dayOf(s.t)}); say('Новые люди на местах: снова три смены по 8 часов.'); },
      later() { say('Пока держим 12 часов.'); },
    },
  };

  function decide(id, key) {
    const c = s.cards.find(x => x.id === id && x.state === 'open');
    if (!c) return false;
    const opt = c.options.find(o => o.key === key);
    if (!opt) return false;
    c.state = 'done'; c.chosen = key; c.doneAt = s.t;
    if (c.kind === 'weak') {
      const p = s.people.find(q => q.id === c.person);
      if (key === 'release' && p && p.state === 'staff') { p.state = 'pool'; p.duty = false; p.bench = -1; say(`${p.name} уходит после пробной смены. Ищем замену.`); hire(1); }
      else if (p) say(`${p.name} остаётся в цеху.`);
    } else (EFFECT[c.kind] || {})[key]?.();
    s.events.push({type: 'decided', id, key});
    return true;
  }

  // the plan on the table: a person moves to another shift or takes a day off, from the next 06:00
  function plan(id, target) {
    const p = s.people.find(q => q.id === id);
    if (!p || (p.state !== 'staff' && p.state !== 'coming')) return false;
    if (target === 'rest') { p.planOff = true; p.planShift = null; }
    else if (SHIFTS.includes(target)) { p.planShift = target === p.shift ? null : target; p.planOff = false; }
    else return false;
    s.events.push({type: 'plan', id, target});
    return true;
  }

  // ---------- the day turns at 06:00 ----------
  function turnDay() {
    const d = dayOf(s.t) - 1;
    const good = s.today.made - s.today.scrap;
    s.days.push({day: d, made: s.today.made, scrap: s.today.scrap, good});
    // wages: 8 hours a day each, the hours past 8 at one and a half
    const wages = staff().length * WAGE + Math.round(s.today.overtimeH * WAGE / 8 * 1.5);
    s.fund -= wages;
    say(`День ${d}: ${good} годных модулей, брак ${s.today.scrap}. Зарплата ${wages} кр.`);
    s.today = {made: 0, scrap: 0, overtimeH: 0};
    for (const p of staff()) {
      p.off = p.planOff; p.planOff = false;
      if (p.planShift) { p.shift = p.planShift; p.planShift = null; }
      if (p.mood > 0.85 && r() < 0.35) { p.state = 'pool'; p.duty = false; p.bench = -1; s.quits++; say(`${p.name} уволился: «Хватит».`); s.events.push({type: 'quit', id: p.id}); }
    }
    if (s.goal.state === 'open' && d >= s.goal.byDay) {
      s.goal.state = good >= s.goal.target ? 'done' : 'failed';
      say(s.goal.state === 'done' ? `Цель выполнена: ${good} из ${s.goal.target}.` : `Цель не выполнена: ${good} из ${s.goal.target}.`);
      s.events.push({type: 'goal', state: s.goal.state});
    }
    const avg = (k) => { const a = staff(); return a.length ? a.reduce((x, p) => x + p[k], 0) / a.length : 0; };
    const ago = (k) => dayOf(s.t) - (s.shown[k] ?? -99);
    if (s.regime === '2x12' && avg('fatigue') > 0.42 && ago('tired') > 2) card({id: 'tired-' + d, kind: 'tired', from: 'Мастер смены Б', title: 'Люди валятся с ног',
      text: `Средняя усталость ${Math.round(avg('fatigue') * 100)} %, брак растёт. Что делаем?`,
      options: [{key: 'back', label: 'Вернуть 3 × 8', pros: 'Люди отдохнут', cons: 'Выпуск сразу упадёт'},
        {key: 'rest', label: 'Выходной уставшим', pros: 'Самые уставшие отдохнут сутки', cons: 'Завтра меньше рук'},
        {key: 'hold', label: 'Держать 12 часов', pros: 'Выпуск пока держится', cons: 'Усталость и недовольство растут'}]});
    if (avg('mood') > 0.45 && ago('pay') > 2) card({id: 'pay-' + d, kind: 'pay', from: 'Цех', title: 'Требуют доплату',
      text: `Недовольство ${Math.round(avg('mood') * 100)} %. Люди просят доплату за тяжёлые смены.`,
      options: [{key: 'pay', label: 'Доплатить', pros: 'Недовольство спадёт', cons: '−600 кр из фонда'},
        {key: 'refuse', label: 'Отказать', pros: 'Фонд цел', cons: 'Недовольство растёт, кто-то может уйти'}]});
    const coming = s.people.some(p => p.state === 'coming');
    const third = staff().filter(p => p.shift === 'C').length;
    if (s.regime === '2x12' && !coming && third >= 4 && ago('back') > 1) card({id: 'back-' + d, kind: 'back', from: 'Мастер смены C', title: 'Новые люди на местах',
      text: `В третьей смене ${third} человек. Вернуть три смены по 8 часов?`,
      options: [{key: 'yes', label: 'Да, 3 × 8', pros: 'Усталость уйдёт', cons: 'Новички пока слабее'}, {key: 'later', label: 'Позже', pros: 'Выпуск выше сейчас', cons: 'Люди устают'}]});
  }

  // ---------- the step ----------
  function stepTo(t1) {
    while (s.t < t1 - 1e-9) {
      const nextDay = 6 + 24 * dayOf(s.t);
      const nextHour = Math.floor(s.t + 1e-9) + 1;
      const t = Math.min(t1, nextDay, nextHour, s.t + 0.25);
      const dt = t - s.t;
      integrate(dt);
      s.t = t;
      if (Math.abs(s.t - nextDay) < 1e-9) turnDay();
    }
  }

  function integrate(dt) {
    // arrivals: a hire walks in through the gate when his time comes
    for (const p of s.people) if (p.state === 'coming' && s.t >= p.arrivesAt) {
      p.state = 'staff';
      say(`${p.name} пришёл в цех, смена ${p.shift}. Сила пока неизвестна.`);
      s.events.push({type: 'arrive', id: p.id});
    }
    const all = staff();
    for (const p of all) p.duty = onDuty(p, s.t);
    // benches: who already stands at one keeps it, the rest take free ones, the others wait
    const taken = new Set();
    for (const p of all) { if (!p.duty) p.bench = -1; else if (p.bench >= 0) taken.add(p.bench); }
    for (const p of all) if (p.duty && p.bench < 0) {
      for (let b = 0; b < BENCHES; b++) if (!taken.has(b)) { p.bench = b; taken.add(b); break; }
    }
    const mentor = {};
    for (const p of all) if (p.duty && !p.isNew && p.skill >= 1.1) mentor[p.shift] = true;
    for (const p of all) {
      if (p.duty) {
        p.blockH += dt;
        const over = p.blockH > 8;
        p.fatigue = Math.min(1, p.fatigue + dt * (over ? 0.06 : 0.012));
        if (over) { p.mood = Math.min(1, p.mood + dt * 0.025); s.today.overtimeH += dt; }
        if (p.fatigue > 0.5) p.mood = Math.min(1, p.mood + dt * 0.004);
        if (p.bench < 0) { p.mood = Math.min(1, p.mood + dt * 0.006); continue; }
        p.workedH += dt;
        if (p.isNew) {
          p.skill = Math.min(p.potential, p.skill + dt * (mentor[p.shift] ? 0.012 : 0.003));
          if (!p.known && p.workedH >= TRIAL_H) {
            p.known = true;
            const stars = Math.max(1, Math.min(5, Math.round(p.potential * 3.4 - 0.4)));
            say(`${p.name}: пробная смена позади, сила ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}.`);
            s.events.push({type: 'known', id: p.id});
            if (p.potential < 0.75) card({id: 'weak-' + p.id, kind: 'weak', person: p.id, from: 'Мастер смены ' + p.shift,
              title: `${p.name}: слабая пробная`, text: 'Работает медленно и с браком. Оставить или отпустить и искать другого?',
              options: [{key: 'keep', label: 'Оставить', pros: 'Научится, особенно рядом с сильным', cons: 'Пока тянет выпуск вниз'},
                {key: 'release', label: 'Отпустить', pros: 'Место снова ищем', cons: `${HIRE_FEE} кр и ещё дни поиска`}]});
          }
        }
        const eff = 1 - 0.6 * p.fatigue * p.fatigue;
        p.acc += RATE * p.skill * eff * dt;
        while (p.acc >= 1) {
          p.acc -= 1;
          const scrapP = 0.03 + 0.3 * p.fatigue * p.fatigue + (p.isNew && !p.known ? 0.05 : 0);
          const scrap = r() < scrapP;
          s.today.made++; if (scrap) s.today.scrap++;
          s.events.push({type: 'made', bench: p.bench, scrap, id: p.id});
        }
      } else {
        p.blockH = 0;
        p.fatigue = Math.max(0, p.fatigue - dt * 0.018);
        p.mood = Math.max(0, p.mood - dt * 0.002);
      }
    }
  }

  // ---------- orders from the post above (the district mayor) ----------
  // the goal is taken back before anyone decided it, or sent anew
  function withdrawGoal() {
    const c = s.cards.find(x => x.id === 'goal' && x.state === 'open');
    if (c) c.state = 'withdrawn';
    s.goal.state = 'none';
    s.events.push({type: 'decided', id: 'goal', key: null});
  }
  function setGoal(g) {
    Object.assign(s.goal, g, {state: 'open'});
    s.cards = s.cards.filter(x => x.id !== 'goal');
    card(GOAL());
  }
  function setRegime(regime, title) {
    if (s.regime === regime) return false;
    s.regime = regime;
    s.inForce.push({title, day: dayOf(s.t)});
    say(title + '.');
    return true;
  }
  // the manager's chair: the person leaves the bench for the office, or comes back to it
  function toOffice(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || p.state !== 'staff') return false;
    p.state = 'manager'; p.duty = false; p.bench = -1; p.off = false; p.planOff = false; p.planShift = null;
    return true;
  }
  function toFloor(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || p.state !== 'manager') return false;
    p.state = 'staff';
    return true;
  }

  integrate(0);   // who is on duty and at which bench when the shop is first seen
  const api = {
    s,
    advance(dh) { if (dh > 0) stepTo(s.t + dh); },
    decide, plan, hire, withdrawGoal, setGoal, setRegime, toOffice, toFloor,
    openCards: () => s.cards.filter(c => c.state === 'open'),
    staff,
    day: () => dayOf(s.t),
    clock: () => clockOf(s.t),
    drain() { const e = s.events; s.events = []; return e; },
    stars: p => p.known ? Math.max(1, Math.min(5, Math.round(p.skill * 3.4 - 0.4))) : 0,
    window: shift => REGIMES[s.regime][shift],
    total: () => s.people.length,
  };
  return api;
}
