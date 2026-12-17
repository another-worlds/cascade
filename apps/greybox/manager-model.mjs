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
// Beside the cards (one-off events and decisions that come up now and then) the manager has levers that
// are always there: the pace of work, the hours of overtime, the daily order of kits. The benches eat
// kits from a store; a truck brings the order once a day. A fast pace and long hours give more modules
// and more injuries; an injured person is in the clinic for days. The shop has one standing goal; when
// its day has come the manager may ask the mayor for a new goal with a new budget: that is the progress.
// A person with `byHand` is the player at a bench: the model keeps the hours, the hands make the modules.
//
// Motivation (Миша, 16.12.2026: «добавь мотивацию»): a number of its own beside fatigue and discontent. Fatigue
// is the body, discontent is what a person says, motivation is how willingly the hands work: hours past the tenth
// in a row, a bench with nothing on it, an injury next to you and a refused bonus take it down; rest, a bonus and a
// goal met bring it back; a newcomer comes keen. Low motivation slows the hands and lets more scrap through. Kits go to the table (Миша: «чтобы … возил детали именно к рабочему столу»):
// every bench has a crate of kits beside it; a runner with an electric tug brings kits from the store to the
// crates of the benches where someone works, once an hour; a bench takes its next kit only from its own crate.
//
// Time: hours since 00:00 of day 1; the day turns at 06:00. Rates are per game hour.

export const RATE = 0.25;      // modules an hour from a rested worker of skill 1
export const BENCHES = 8;
export const TRIAL_H = 16;     // worked hours before a newcomer's strength is known
export const HIRE_FEE = 300;   // credits to search and sign one person
export const WAGE = 40;        // credits a day for 8 hours
export const SHIFTS = ['A', 'B', 'C'];
// the levers: [least, most, step, where it stands at the start]
export const LEVERS = {
  pace: {min: 0.8, max: 1.3, step: 0.1, start: 1},     // the speed of work, a share of the norm
  over: {min: 0, max: 4, step: 1, start: 0},           // hours of overtime after the eighth, shifts A and B
  order: {min: 0, max: 54, step: 6, start: 24},        // kits (a hull and its parts) ordered for each day
};
export const KIT_FEE = 5;      // credits for one kit
export const STORE_CAP = 84;   // kits the store under the office holds
export const PALLET = 6;       // kits on one pallet
export const SUPPLY_H = 7;     // the truck with kits comes at 07:00
export const UNLOAD_H = 0.2;   // hours a loader needs for one pallet
export const INJ = 0.0005;     // injuries per worked hour at the norm, rested, inside the eight hours
export const PIECE = 4;        // credits for a module made by the player's own hands
export const WEAK_K = 0.4, WEAK_NEW = 0.04;   // hidden faults: the share of good modules at full fatigue; and what an untried newcomer adds
export const DRIVE0 = 0.8;     // the motivation a person comes with and comes back to after rest
export const DRIVE_NEW = 0.9;  // a newcomer comes keen; long hours take it down like anyone's
export const DRIVE_FEE = 400;  // credits of the bonus that lifts motivation (the card «Люди работают без огонька»)
export const CRATE = 3;        // kits in the crate beside a bench
export const RUN_H = 1;        // the runner's round: every hour it tops up the crates of the benches in work
// how motivation moves the hands: 1 at the motivation a person comes with; less when it is lower, a little more when higher
export function driveK(p) { const d = p.drive ?? DRIVE0; return 1 - 0.5 * Math.max(0, DRIVE0 - d) + 0.25 * Math.max(0, d - DRIVE0); }
export const LEVY_MOOD = 0.5;  // discontent a day per unit of the levy rate: the levy on wages (the mayor's lever) is taken from pay
// Windows on the 06:00..30:00 axis of one working day. Overtime lengthens shifts A and B: with four hours
// they are two shifts of 12; the third shift keeps its night.
export function windowsOf(over) { return {A: [6, 14 + over], B: [14 + over, Math.min(30, 22 + 2 * over)], C: [22, 30]}; }
export function regimeName(over) {
  return over === 0 ? 'три смены по 8 часов' : over === 4 ? 'две смены по 12 часов' : `смены по ${8 + over} часов`;
}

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
  const ri = rng(seed ^ 0x51ed27);   // injuries draw from their own stream: a lever does not reshuffle the scrap
  const rq = rng(seed ^ 0x2b7e15);   // so do hidden faults
  let nextId = 1;
  const person = (name, o) => ({id: nextId++, name, shift: 'A', state: 'staff', skill: 1, potential: 1, known: true, isNew: false,
    fatigue: 0, mood: 0.12, drive: DRIVE0, blockH: 0, workedH: 0, acc: 0, bench: -1, duty: false, off: false, planShift: null, planOff: false,
    arrivesAt: 0, kit: false, healAt: 0, byHand: false, pieces: 0, earned: 0, rest: 1, ...o});
  const s = {
    t: 6, fund: 9000, seed,
    pace: LEVERS.pace.start, over: LEVERS.over.start, order: LEVERS.order.start, overMax: LEVERS.over.max,
    stock: 30, supply: null, supplyDay: 0, healK: 1, injuries: 0,
    crate: Array(BENCHES).fill(0), runAt: 6, runs: 0, fed: 0,   // the crates beside the benches; the runner's next round
    // the hooks of the town above (district-model.mjs): the school, the market, the levy on wages; all at rest at the start
    learnK: 1, trainK: 0, restK: 1, levy: 0,
    // the hooks of the economy of the settlement (colony-model.mjs, 17.12.2026): the hands (power, policies, stability), injuries,
    // hidden faults, scrap, fatigue at work, discontent an hour, rest off shift, discontent falling off shift; all at rest at the start
    workK: 1, injK: 1, weakK: 1, scrapK: 1, fatK: 1, moodH: 0, fatRest: 1, restX: 1,
    people: [], cards: [], inForce: [], log: [], days: [], today: {made: 0, scrap: 0, weak: 0, overtimeH: 0, injuries: 0, idleH: 0},
    goal: {from: 'Мэр поселения', what: 'модулей в сутки', now: 24, target: 36, byDay: 7, state: 'open', n: 1, budget: 9000, asked: null},
    events: [], shown: {}, quits: 0,
  };
  // the old name of the overtime lever: '3x8' is no overtime, '2x12' is four hours of it
  Object.defineProperty(s, 'regime', {enumerable: true,
    get: () => s.over === 0 ? '3x8' : s.over === 4 ? '2x12' : '3x' + (8 + s.over),
    set: v => { s.over = v === '2x12' ? Math.min(4, s.overMax) : 0; }});
  VETERANS.forEach((name, i) => {
    const skill = 0.85 + r() * 0.35;
    s.people.push(person(name, {shift: i < 6 ? 'A' : 'B', skill, potential: skill, fatigue: r() * 0.08, acc: r(), kit: true}));
  });
  for (const name of POOL) {
    const potential = 0.45 + r() * 1.0;
    s.people.push(person(name, {state: 'pool', skill: potential * 0.7, potential, known: false, isNew: true, mood: 0.05, acc: r()}));
  }

  const say = (text) => { s.log.push({t: s.t, text}); if (s.log.length > 60) s.log.shift(); s.events.push({type: 'log', text}); };
  const staff = () => s.people.filter(p => p.state === 'staff');

  function onDuty(p, t) {
    if (p.state !== 'staff' || p.off) return false;
    const [a, b] = windowsOf(s.over)[p.shift] || [0, 0];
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
      p.isNew = true; p.known = false; p.workedH = 0; p.fatigue = 0; p.mood = 0.05; p.drive = DRIVE_NEW;   // a new place: he tries
      p.skill = Math.min(p.potential, p.skill + s.trainK);   // the training centre sends newcomers in stronger
      s.fund -= HIRE_FEE;
    }
    if (take.length < n) say(`На бирже труда нашлось только ${take.length} из ${n}.`);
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
      pay() { s.fund -= 600; for (const p of staff()) { p.mood = Math.max(0, p.mood - 0.25); p.drive = Math.min(1, p.drive + 0.15); } say('Доплата за переработки: −600 кр.'); },
      refuse() { for (const p of staff()) { p.mood = Math.min(1, p.mood + 0.1); p.drive = Math.max(0, p.drive - 0.1); } say('В доплате отказано. В цеху недовольны.'); },
    },
    drive: {
      bonus() { s.fund -= DRIVE_FEE; for (const p of staff()) p.drive = Math.min(1, p.drive + 0.25); say(`Премия цеху: −${DRIVE_FEE} кр. Люди взялись за работу.`); },
      back() { setOver(0); },
      keep() { say('Мотивацию оставили как есть.'); },
    },
    stock: {
      more(c) { setOrder(c.need); },
      keep() { say('Заказ сырья оставлен прежним.'); },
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
    } else (EFFECT[c.kind] || {})[key]?.(c);
    s.events.push({type: 'decided', id, key});
    return true;
  }

  // the plan on the table: a person moves to another shift or takes a day off, from the next 06:00
  function plan(id, target) {
    const p = s.people.find(q => q.id === id);
    if (!p || (p.state !== 'staff' && p.state !== 'coming' && p.state !== 'clinic')) return false;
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
    const made = s.today.made;
    // wages: 8 hours a day each, the hours past 8 at one and a half; a person in the clinic is paid too
    const wages = s.people.filter(p => p.state === 'staff' || p.state === 'clinic').length * WAGE + Math.round(s.today.overtimeH * WAGE / 8 * 1.5);
    // the levy of the settlement is a share of the wages paid: the fund pays them out whole, the share goes on to the district budget
    const levy = Math.round(wages * s.levy);
    s.days.push({day: d, made, scrap: s.today.scrap, good, weak: s.today.weak, injuries: s.today.injuries, idleH: s.today.idleH, stock: s.stock, wages, levy});
    s.fund -= wages;
    say(`День ${d}: ${good} годных модулей, брак ${s.today.scrap}${s.today.injuries ? ', травм ' + s.today.injuries : ''}. Зарплата ${wages} кр${levy ? ', из них налог поселению ' + levy + ' кр' : ''}.`);
    if (s.today.idleH > 1) say(`Станки стояли без комплектов ${Math.round(s.today.idleH)} ч: склад был пуст.`);
    s.today = {made: 0, scrap: 0, weak: 0, overtimeH: 0, injuries: 0, idleH: 0};
    for (const p of staff()) {
      if (s.levy) p.mood = Math.min(1, p.mood + s.levy * LEVY_MOOD);   // a smaller pay packet: discontent
      p.off = p.planOff; p.planOff = false;
      if (p.planShift) { p.shift = p.planShift; p.planShift = null; }
      if (p.mood > 0.85 && r() < 0.35) { p.state = 'pool'; p.duty = false; p.bench = -1; s.quits++; say(`${p.name} уволился: «Хватит».`); s.events.push({type: 'quit', id: p.id}); }
    }
    // the goal is a rate: it is judged by the day it is due and the day before, so one bad hour does not decide it
    if (s.goal.state === 'open' && d >= s.goal.byDay) {
      const rate = (good + (s.days.at(-2)?.good ?? good)) / 2;
      s.goal.state = rate >= s.goal.target ? 'done' : 'failed';
      if (s.goal.state === 'done') for (const p of staff()) p.drive = Math.min(1, p.drive + 0.1);   // a goal met: the shop is proud of it
      say(`Цель ${s.goal.state === 'done' ? 'выполнена' : 'не выполнена'}: ${rate} в сутки за два дня из ${s.goal.target}.`);
      s.events.push({type: 'goal', state: s.goal.state});
    }
    const avg = (k) => { const a = staff(); return a.length ? a.reduce((x, p) => x + p[k], 0) / a.length : 0; };
    const ago = (k) => dayOf(s.t) - (s.shown[k] ?? -99);
    // the store: what is left after tomorrow's truck and a day like this one (the kits in the crates by the benches count too)
    const near = s.crate.reduce((a, k) => a + k, 0);
    if (s.stock + near + s.order - made < made / 2 && s.order < LEVERS.order.max && ago('stock') > 1) {
      const need = Math.min(LEVERS.order.max, Math.ceil((made + 4) / LEVERS.order.step) * LEVERS.order.step);
      card({id: 'stock-' + d, kind: 'stock', need, from: 'Кладовщик', title: 'Корпуса кончаются',
        text: `На складе ${s.stock} комплектов${near ? `, у станков ${near}` : ''}, заказ ${s.order} в сутки, а цех вчера собрал ${made}. Без корпусов станки встанут.`,
        options: [{key: 'more', label: `Заказывать ${need} в сутки`, pros: 'Станки не встанут', cons: `${need * KIT_FEE} кр в сутки из фонда`},
          {key: 'keep', label: `Оставить ${s.order}`, pros: 'Фонд цел', cons: 'Часть смены люди простоят'}]});
    }
    if (s.over > 0 && avg('fatigue') > 0.42 && ago('tired') > 2) card({id: 'tired-' + d, kind: 'tired', from: 'Мастер смены Б', title: 'Люди валятся с ног',
      text: `Средняя усталость ${Math.round(avg('fatigue') * 100)} %, брак растёт. Что делаем?`,
      options: [{key: 'back', label: 'Вернуть 3 × 8', pros: 'Люди отдохнут', cons: 'Выпуск сразу упадёт'},
        {key: 'rest', label: 'Выходной уставшим', pros: 'Самые уставшие отдохнут сутки', cons: 'Завтра меньше рук'},
        {key: 'hold', label: 'Держать переработку', pros: 'Выпуск пока держится', cons: 'Усталость и недовольство растут'}]});
    if (avg('mood') > 0.45 && ago('pay') > 2) card({id: 'pay-' + d, kind: 'pay', from: 'Цех', title: 'Требуют доплату',
      text: `Недовольство ${Math.round(avg('mood') * 100)} %. Люди просят доплату за тяжёлые смены.`,
      options: [{key: 'pay', label: 'Доплатить', pros: 'Недовольство спадёт', cons: '−600 кр из фонда'},
        {key: 'refuse', label: 'Отказать', pros: 'Фонд цел', cons: 'Недовольство растёт, кто-то может уйти'}]});
    if (staff().length && avg('drive') < 0.45 && ago('drive') > 2) card({id: 'drive-' + d, kind: 'drive', from: 'Мастер смены', title: 'Люди работают без огонька',
      text: `Мотивация ${Math.round(avg('drive') * 100)} %: руки делают через силу, выпуск ниже, чем могли бы. Что делаем?`,
      options: [{key: 'bonus', label: 'Премия цеху', pros: 'Мотивация сразу выше', cons: `−${DRIVE_FEE} кр из фонда`},
        ...(s.over > 0 ? [{key: 'back', label: 'Вернуть 3 × 8', pros: 'Без переработок мотивация вернётся сама', cons: 'Выпуск сразу упадёт'}] : []),
        {key: 'keep', label: 'Оставить как есть', pros: 'Фонд цел', cons: 'Выпуск так и останется ниже'}]});
    const coming = s.people.some(p => p.state === 'coming');
    const third = staff().filter(p => p.shift === 'C').length;
    if (s.over > 0 && !coming && third >= 4 && ago('back') > 1) card({id: 'back-' + d, kind: 'back', from: 'Мастер смены C', title: 'Новые люди на местах',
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
    for (const p of s.people) if (p.state === 'clinic' && s.t >= p.healAt) {
      p.state = 'staff';
      say(`${p.name}: из медпункта снова в цех.`);
      s.events.push({type: 'healed', id: p.id});
    }
    // the truck with kits: once a day, as many as ordered and as the store can take; a loader carries a pallet at a time
    const day = dayOf(s.t);
    if (s.supplyDay !== day && s.t >= 24 * (day - 1) + SUPPLY_H - 1e-9) { s.supplyDay = day; truck(); }
    if (s.supply) {
      s.supply.acc += dt;
      while (s.supply && s.supply.acc >= UNLOAD_H) {
        s.supply.acc -= UNLOAD_H;
        const k = Math.min(PALLET, s.supply.left);
        s.supply.left -= k; s.stock += k;
        s.events.push({type: 'pallet', k});
        if (s.supply.left <= 0) { s.supply = null; s.events.push({type: 'truckdone'}); }
      }
    }
    const all = staff();
    for (const p of all) p.duty = onDuty(p, s.t);
    // benches: who already stands at one keeps it, the rest take free ones, the others wait
    const taken = new Set();
    for (const p of all) { if (!p.duty) p.bench = -1; else if (p.bench >= 0) taken.add(p.bench); }
    for (const p of all) if (p.duty && p.bench < 0) {
      for (let b = 0; b < BENCHES; b++) if (!taken.has(b)) { p.bench = b; taken.add(b); break; }
    }
    // the runner: once an hour it tops up from the store the crates of the benches where someone works, the emptiest first
    if (s.t >= s.runAt - 1e-9) {
      s.runAt = Math.floor(s.t + 1e-9) + RUN_H;
      const want = [...new Set(all.filter(p => p.duty && p.bench >= 0).map(p => p.bench))].sort((a, b) => s.crate[a] - s.crate[b] || a - b);
      let n = 0;
      for (const b of want) {
        const k = Math.min(CRATE - s.crate[b], s.stock);
        if (k <= 0) continue;
        s.stock -= k; s.crate[b] += k; n += k;
        s.events.push({type: 'feed', bench: b, k});
      }
      if (n) { s.runs++; s.fed += n; }
    }
    const mentor = {};
    for (const p of all) if (p.duty && !p.isNew && p.skill >= 1.1) mentor[p.shift] = true;
    for (const p of all) {
      if (s.moodH) p.mood = Math.min(1, Math.max(0, p.mood + dt * s.moodH));   // hunger, crowded flats, too few amenities (the settlement)
      if (p.duty) {
        p.blockH += dt;
        const over = p.blockH > 8;
        p.fatigue = Math.min(1, p.fatigue + dt * (over ? 0.06 : 0.012) * (0.6 + 0.4 * s.pace * s.pace) * s.fatK);
        if (over) { p.mood = Math.min(1, p.mood + dt * 0.025); s.today.overtimeH += dt; }
        // the ninth and tenth hour in a row are taken calmly (they are paid at one and a half); past the tenth motivation goes
        if (p.blockH > 10) p.drive = Math.max(0, p.drive - dt * 0.06);
        if (p.fatigue > 0.5) p.mood = Math.min(1, p.mood + dt * 0.004);
        if (p.bench < 0) { p.mood = Math.min(1, p.mood + dt * 0.006); continue; }
        p.workedH += dt;
        // an injury at the bench: the faster the pace, the more tired the hands and the later the hour, the likelier
        if (ri() < INJ * s.pace ** 6 * (1 + 5 * p.fatigue * p.fatigue) * (over ? 2 : 1) * s.injK * dt) { injure(p); continue; }
        if (p.isNew) {
          p.skill = Math.min(p.potential, p.skill + dt * (mentor[p.shift] ? 0.012 : 0.003) * s.learnK);
          if (!p.known && p.workedH >= TRIAL_H) reveal(p, 'пробная смена позади');
        }
        if (p.byHand) continue;   // the player's own hands make the modules (`handMade`)
        // a module starts with a kit from the crate of the bench; with no kit the bench stands
        if (!p.kit) { if (s.crate[p.bench] > 0) { s.crate[p.bench]--; p.kit = true; } else { s.today.idleH += dt; p.mood = Math.min(1, p.mood + dt * 0.004); p.drive = Math.max(0, p.drive - dt * 0.01); continue; } }
        // tired hands are slow; so are the hands of a person who has had enough, and of one who does not want to
        const eff = (1 - 0.6 * p.fatigue * p.fatigue) * (1 - 0.3 * Math.max(0, p.mood - 0.3)) * driveK(p);
        p.acc += RATE * p.skill * eff * s.pace * s.workK * dt;
        while (p.acc >= 1) {
          p.acc -= 1; p.kit = false;
          const scrapP = 0.03 + 0.3 * p.fatigue * p.fatigue + (p.isNew && !p.known ? 0.05 : 0) + 0.15 * Math.max(0, DRIVE0 - p.drive);   // through force: careless too
          const scrap = r() < scrapP * s.scrapK;
          // a hidden fault: the module passes the bench and counts as good; tired hands and untried hands leave more of them.
          // Nobody in the shop sees it: it shows where the module is tested before it is fitted (the shuttle works)
          if (!scrap && rq() < (WEAK_K * p.fatigue * p.fatigue + (p.isNew && !p.known ? WEAK_NEW : 0)) * s.weakK) s.today.weak++;
          s.today.made++; if (scrap) s.today.scrap++;
          s.events.push({type: 'made', bench: p.bench, scrap, id: p.id});
          if (s.crate[p.bench] > 0) { s.crate[p.bench]--; p.kit = true; } else { p.acc = 0; break; }
        }
      } else {
        p.blockH = 0;
        p.fatigue = Math.max(0, p.fatigue - dt * 0.018 * p.rest * s.fatRest);   // off shift: lying down at home (`rest`, 1..3) rests faster
        p.mood = Math.max(0, p.mood - dt * 0.002 * s.restK * s.restX);   // off shift: the market of the settlement helps it down
        if (p.drive < DRIVE0) p.drive = Math.min(DRIVE0, p.drive + dt * 0.01 * s.restK);   // rest brings motivation back to where it was
      }
    }
  }

  // a newcomer's strength becomes known: after the trial hours, or at once when the manager stands by and watches
  function reveal(p, how) {
    p.known = true;
    const stars = Math.max(1, Math.min(5, Math.round(p.potential * 3.4 - 0.4)));
    say(`${p.name}: ${how}, сила ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}.`);
    s.events.push({type: 'known', id: p.id});
    if (p.potential < 0.75) card({id: 'weak-' + p.id, kind: 'weak', person: p.id, from: 'Мастер смены ' + p.shift,
      title: `${p.name}: слабая пробная`, text: 'Работает медленно и с браком. Оставить или отпустить и искать другого?',
      options: [{key: 'keep', label: 'Оставить', pros: 'Научится, особенно рядом с сильным', cons: 'Пока тянет выпуск вниз'},
        {key: 'release', label: 'Отпустить', pros: 'Место снова ищем', cons: `${HIRE_FEE} кр и ещё дни поиска`}]});
  }
  // ---------- the manager on the floor: what only a body next to a person can do ----------
  function watch(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || p.state !== 'staff' || p.known || p.byHand || !p.duty || p.bench < 0) return false;
    reveal(p, 'вы постояли рядом и посмотрели на руки');
    return true;
  }
  // home now, till the next 06:00: the bench is free for the one who waits, the started hull goes back to the store
  function sendHome(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || p.state !== 'staff' || p.byHand || !p.duty) return false;
    if (p.kit) { p.kit = false; p.acc = 0; s.stock++; }
    p.off = true; p.mood = Math.max(0, p.mood - 0.05);
    integrate(0);
    say(`${p.name}: отпущен домой до завтрашних 06:00.`);
    s.events.push({type: 'plan', id: p.id});
    return true;
  }

  // the truck with kits: as many as ordered and as the store can take, paid from the fund (kits are not sold on credit)
  function truck() {
    const want = Math.max(0, Math.min(s.order, STORE_CAP - s.stock));
    const n = Math.min(want, Math.max(0, Math.floor(s.fund / KIT_FEE)));   // kits are not sold on credit
    if (n < want) say(n ? `Фонда хватило только на ${n} комплектов из ${want}.` : 'Фонд пуст: машина с сырьём не пришла.');
    if (n > 0) {
      s.fund -= n * KIT_FEE;
      s.supply = {left: n, n, acc: 0};
      say(`Машина с сырьём: ${n} комплектов, −${n * KIT_FEE} кр.`);
      s.events.push({type: 'truck', n});
    } else if (s.order > 0 && !want) say('Склад полон: машина с сырьём сегодня не нужна.');
  }
  function injure(p) {
    const days = 1 + Math.floor(ri() * 3);
    p.state = 'clinic'; p.duty = false; p.bench = -1; p.healAt = s.t + 24 * days * s.healK;
    if (p.kit && !p.byHand) { p.kit = false; p.acc = 0; s.stock++; }   // the hull he had started goes back to the store
    s.injuries++; s.today.injuries++;
    for (const q of staff()) { q.mood = Math.min(1, q.mood + 0.02); q.drive = Math.max(0, q.drive - 0.02); }
    say(`${p.name}: травма у станка. В медпункте до дня ${dayOf(p.healAt)}.`);
    s.events.push({type: 'injury', id: p.id});
  }

  // ---------- the levers: always on the table ----------
  const notch = (k, v) => { const L = LEVERS[k]; return Math.round(Math.max(L.min, Math.min(L.max, v)) / L.step) * L.step; };
  function setPace(v) {
    v = Math.round(notch('pace', v) * 10) / 10;
    if (v === s.pace) return false;
    s.pace = v;
    say(`Темп работы: ${Math.round(v * 100)} % нормы.`);
    s.events.push({type: 'lever', k: 'pace'});
    return true;
  }
  function setOver(v, title) {
    const asked = notch('over', v);
    v = Math.min(s.overMax, asked);
    if (v === s.over) return false;
    s.over = v;
    if (v !== asked && title && /12 часов/.test(title)) title = '';   // the settlement's cap cut the hours: the old words would lie
    title = title || (v ? `Переработка: ${v} ч сверх восьми, ${regimeName(v)}` : 'Без переработки: три смены по 8 часов');
    s.inForce.push({title, day: dayOf(s.t)});
    say(title + '.');
    s.events.push({type: 'lever', k: 'over'});
    return true;
  }
  function setOrder(v) {
    v = notch('order', v);
    if (v === s.order) return false;
    s.order = v;
    say(`Заказ сырья: ${v} комплектов в сутки, ${v * KIT_FEE} кр.`);
    s.events.push({type: 'lever', k: 'order'});
    return true;
  }
  // The standing goal: when its day has come (met or not), the manager may ask the post above for a new one.
  function requestGoal() {
    if (s.goal.state !== 'done' && s.goal.state !== 'failed') return false;
    if (s.goal.asked != null) return false;
    s.goal.asked = s.t;
    say('Запрос мэру: новая цель и бюджет под неё.');
    s.events.push({type: 'ask'});
    return true;
  }

  // ---------- the player at a bench ----------
  function join(name = 'Вы', shift = 'A') {
    const p = person(name, {shift, isNew: true, known: false, byHand: true, mood: 0.05});
    s.people.push(p);
    integrate(0);
    return p;
  }
  // how well a person rests off shift: the share of the usual fall of fatigue (1 is the usual; a bed at home gives more).
  // Set by the scene that puts the body in a bed; the world keeps the number (the scene never writes it by hand).
  function rest(id, k) {
    const p = s.people.find(q => q.id === id);
    if (!p) return false;
    p.rest = Math.max(1, Math.min(3, Number.isFinite(k) ? k : 1));
    return true;
  }
  // a kit from the store into the player's hands; a module from the player's hands into the count
  // (from the crate of the bench; while the runner has not been to it yet, from the store)
  function takeKit(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || !p.byHand || p.kit) return false;
    if (p.bench >= 0 && s.crate[p.bench] > 0) s.crate[p.bench]--;
    else if (s.stock > 0) s.stock--;
    else return false;
    p.kit = true;
    return true;
  }
  // the kit back from the player's hands, as it came: into the crate of the bench (or the store, when he has no bench)
  function putBack(id) {
    const p = s.people.find(q => q.id === id);
    if (!p || !p.byHand || !p.kit) return false;
    p.kit = false;
    if (p.bench >= 0 && s.crate[p.bench] < CRATE) s.crate[p.bench]++; else s.stock++;
    return true;
  }
  function handMade(id, scrap = false) {
    const p = s.people.find(q => q.id === id);
    if (!p || !p.byHand || !p.kit) return false;
    p.kit = false; p.pieces++; p.earned += PIECE; s.fund -= PIECE;
    s.today.made++; if (scrap) s.today.scrap++;
    s.events.push({type: 'made', bench: p.bench, scrap, id: p.id, hand: true});
    return true;
  }

  // ---------- orders from the post above (the district mayor) ----------
  // the goal is taken back before anyone decided it, or sent anew
  function withdrawGoal() {
    const c = s.cards.find(x => x.id === 'goal' && x.state === 'open');
    if (c) c.state = 'withdrawn';
    s.goal.state = 'none';
    s.events.push({type: 'decided', id: 'goal', key: null});
  }
  // a new goal; `grant` is the budget that comes with it; `plain` puts no card: the way is already chosen
  function setGoal(g, {grant = 0, plain = false} = {}) {
    Object.assign(s.goal, g, {state: 'open', asked: null});
    if (grant) { s.fund += grant; s.goal.budget = grant; }
    s.cards = s.cards.filter(x => x.id !== 'goal');
    if (plain) { say(`Новая цель: ${s.goal.target} в сутки к ${s.goal.byDay}-му дню${grant ? ', бюджет +' + grant + ' кр' : ''}.`); s.events.push({type: 'newgoal'}); }
    else card(GOAL());
  }
  const setRegime = (regime, title) => setOver(regime === '2x12' ? 4 : 0, title);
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
  // a colonist who came by the train (the settlement's policy «Заселение: открытое», colony-model.mjs): a new person of the labour
  // exchange, untried; his strength is drawn from a stream of its own, so the arrivals do not reshuffle the shop
  const ra = rng(seed ^ 0x6c0ffe);
  function arrive(name) {
    const potential = 0.45 + ra() * 1.0;
    const p = person(name, {state: 'pool', skill: potential * 0.7, potential, known: false, isNew: true, mood: 0.05, acc: ra()});
    s.people.push(p);
    return p;
  }
  const api = {
    s, arrive,
    advance(dh) { if (dh > 0) stepTo(s.t + dh); },
    decide, plan, hire, withdrawGoal, setGoal, setRegime, toOffice, toFloor,
    setPace, setOver, setOrder, requestGoal, join, takeKit, putBack, handMade, watch, sendHome, rest,
    // bench only, for the menu of the debug: the same doors the day uses, opened now
    debug: {
      // today's truck, now (or one more, when today's has come and gone)
      truck() { if (s.supply) return 'Машина с сырьём уже разгружается.'; s.supplyDay = dayOf(s.t); truck(); return ''; },
      injure() { const a = staff().filter(p => p.duty && !p.byHand); if (!a.length) return 'Никого у станков нет.'; injure(a[Math.floor(ri() * a.length)]); return ''; },
    },
    windows: () => windowsOf(s.over),
    regimeName: () => regimeName(s.over),
    openCards: () => s.cards.filter(c => c.state === 'open'),
    staff,
    near: () => s.crate.reduce((a, k) => a + k, 0),   // the kits in the crates by the benches
    day: () => dayOf(s.t),
    clock: () => clockOf(s.t),
    drain() { const e = s.events; s.events = []; return e; },
    stars: p => p.known ? Math.max(1, Math.min(5, Math.round(p.skill * 3.4 - 0.4))) : 0,
    window: shift => windowsOf(s.over)[shift],
    total: () => s.people.length,
  };
  return api;
}
