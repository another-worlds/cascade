// One post above the shop (Misha's slice, a proposal): the mayor of a district. The same pattern one step up.
// A goal comes from above (the governor of the station: «ship 36 modules a day to the fleet by day 7»); the
// mayor chooses the way; the result shows below after game time. The unit is no longer a person but a whole
// node with the person who runs it:
// - the assembly shop is the real shop model (`manager-model.mjs`), run by the manager the mayor appoints.
//   The three candidates are people from the benches; how each runs a shop shows only in work, like the
//   strength of a newcomer. The appointed one leaves his bench: the shop loses a pair of hands;
// - the dock carries modules to the fleet, 30 a day; a second crew costs money and comes in two days.
//   What the dock does not take lies at the shop gate;
// - the labour pool of the district is the shop's pool; the district budget pays for what the mayor decides.
// What rises to the mayor is not everything: a manager who presses people does not report it; the clinic and
// the labour exchange do, later. A request for extra pay comes up as a card, because pay above the scale is
// the district's to give.
//
// The posts are held by someone always. When the player runs the shop, a mayor the player does not see
// answers the shop: grants a new goal with its budget when asked, hires a dock crew when modules lie at the
// gate. When the player is a worker at a bench (post 'worker'), one of the three runs the shop over him.
// The mayor has levers too, always on his table: the crews of the dock and the medics of the clinic; and
// he may ask the governor for a new goal with a new budget when the day of the old one has come.
//
// The town the mayor keeps going (the second part of this file). The mayor does not only steer the shop: he keeps
// the whole settlement, and the shop is one of its enterprises.
// - A second enterprise, «Цех челноков»: it eats the modules the assembly shop makes (12 to a shuttle), has crews
//   of its own (two people from the labour exchange each, paid daily from the budget), fits 6 modules a crew a
//   day in 16 working hours. A finished shuttle stands on the pad until the fleet takes it at 18:00 and pays the
//   town for it. The mayor's lever: how many modules a day go there; what is left goes to the dock, as before.
//   A small hauler carries them from the shop gate (`haul`): the trip is a state of the model, so the scene
//   only draws where the hauler is.
//   Worked out (16.12.2026): a shuttle is built in named stages (`STAGES`); every module that comes to the works is
//   tested at the door, and one with a hidden fault of the shop (`manager-model.mjs`, tired or untried hands) goes
//   to the cage of returns instead of the store: the push of the shop shows here, a post away. A hand may take a
//   module from the store and fit it into the hull (`handTake`, `handFit`): the same count the crews keep.
//   Worked out further (16.12.2026): a shuttle is a hull and twelve modules. The hull is made next door, in «Цех
//   корпусов» (`d.hulls`): metal comes by rail (a freight train at 07:00, 24 t), the shop works it into a hull
//   (12 t, in named stages `HSTAGES`), a transporter takes the hull to the slip. With no hull on the slip the
//   crews of the shuttle works stand. The hull shop is on the books of the fleet, as the hull kit was before (the
//   hull is in the price of the shuttle): its people are its own, not the labour exchange's, and the mayor has
//   no lever on it. Whose it should be is an open question of the design note. Metal is whole tonnes and
//   conserved (`metalLedger`).
//   What the test at the door returns goes back to the assembly shop on the empty hauler and lies at its gate
//   (`d.dock.back`).
// - Three services, each with staff from the labour exchange and a daily cost, each with an effect the shop
//   already has a place for: medicine (medics shorten healing), education («Учебный центр»: teachers make
//   newcomers come stronger and learn faster), commerce («Торговый ряд»: stalls; off shift discontent falls
//   faster). The levy on wages (0, 5, 10, 15 %) returns a share of every pay packet to the budget and costs
//   discontent. A cap on overtime in the settlement (none, 2 h, 4 h) limits the shop manager's lever from above.
// - Money has a name at every door (`book`): the governor's grants and bonus, the fleet's payment for a
//   shuttle, the levy come in; the grants to the shop, the dock and medics, the wages of the town's staff go
//   out. Modules are whole and conserved: made = shipped + at the gate + on the pallet + on the road + in
//   the works' store + in the hull + in the shuttles built (`ledger`). People only move between the labour
//   exchange (state 'pool') and a post ('town'); the shop's own people never.
// With every lever untouched the town does nothing new: the first card of the fleet (a request for shuttles)
// comes on day 3, and the mayor the player does not see keeps the rule «the fleet first».
//
// STAND-IN FOR THE CORE, as the shop model (ADR 0001). The dock, the clinic and the budget are single
// numbers here, not people; the governor is only the sender of the goal. Who gets the mayor's chair in the
// game (a grade or a post) is not decided: on the bench it is a button.
import { createShop, dayOf, LEVERS } from './manager-model.mjs';
import { attachColony } from './colony-model.mjs';

export const DOCK_CAP = 30, CREW_CAP = 15, CREW_FEE = 1500, CREW_H = 48, PAY_FEE = 600, HANDOVER_H = 1, THINK_H = 1;
export const CREWS_MAX = 3, MEDICS_MAX = 3, MEDIC_FEE = 80, HEAL_K = [1, 0.6, 0.4];   // a medic more: the injured are back sooner
export const ANSWER_H = 2;                           // hours the post above takes to answer a request for a new goal
export const GOAL_STEP = 6, GOAL_DAYS = 6;           // a new goal: six modules a day more, due on the sixth day after today
// the town: the shuttle works and the services
export const SHUTTLE_N = 12;                         // modules in one shuttle
export const CREW_PEOPLE = 2, CREW_RATE = 6;         // people in a crew of the shuttle works; modules a crew fits in a day
export const WORK_FROM = 6, WORK_TO = 22;            // the working hours of the shuttle works
export const FEED_MAX = 24, FEED_STEP = 6;           // the lever: modules a day to the shuttle works
export const WORKS_STORE = 36, HAUL_CAP = 12, HAUL_H = 2;   // what the works can hold; a trip of the hauler; hours one way
export const UNLOAD_H = 0.5;   // the hauler stands this long at the receiving door: the modules go through the test one after another
export const READY_MAX = 2, FLEET_H = 18;            // shuttles that can stand on the pad; the fleet takes them at 18:00
export const SHUTTLE_PRICE = 1200, BONUS = 1500;     // the fleet pays for a shuttle; the governor's bonus for a quick one
// the stages of one shuttle, by the share of its modules already fitted: what the crews do between two modules
// (the hull itself comes whole from the hull shop: `HSTAGES`)
export const STAGES = [{at: 0, name: 'корпус на стапеле'}, {at: 0.08, name: 'модули левого борта'}, {at: 0.5, name: 'модули правого борта'},
  {at: 0.75, name: 'крылья'}, {at: 0.9, name: 'оперение и двигатели'}, {at: 0.96, name: 'кабина и окраска'}];
// the hull shop: tonnes of metal in one hull, in the yard at most, on one train; the train stops at 07:00, is unloaded
// for six hours (two until 17.12.2026, when Миша found the crane «прям супер быстро»: now a tonne is a quarter of an
// hour, 7.5 s at ×1), and takes an hour to come and an hour to go; tonnes worked into hulls in a day (16 working hours);
// finished hulls that can wait for the slip; hours the transporter takes to the slip, and as many back
export const HULL_METAL = 12, METAL_YARD = 48, TRAIN_CAP = 24;
export const TRAIN_AT = 7, TRAIN_STAY_H = 6, TRAIN_RUN_H = 1;
export const HULL_RATE = 18, HULL_READY_MAX = 2, HULL_TRIP_H = 1.5;
// the stages of one hull, by the share of its metal already worked in
export const HSTAGES = [{at: 0, name: 'раскрой листа'}, {at: 0.17, name: 'киль и полозья'}, {at: 0.33, name: 'шпангоуты'}, {at: 0.5, name: 'палуба'},
  {at: 0.67, name: 'борта'}, {at: 0.84, name: 'крыша'}, {at: 0.96, name: 'контроль швов'}];
// the people of the hull shop: its own staff, on the books of the fleet
// the people of the fleet at the shuttle works: the fleet pays for the shuttles, so its own inspector tests every module at
// the door and its crane operator hangs what the fleet supplies (wings, tail, cabin). Like the staff of the hull shop they
// are not of the labour exchange and not on the budget of the settlement; they are there when the works has a crew.
export const WORKS_FLEET = [{name: 'Нина Ершова', role: 'приёмщик флота'}, {name: 'Тимур Алиев', role: 'крановщик флота'}];
export const HULL_STAFF = [{name: 'Глеб Сомов', role: 'мастер'}, {name: 'Ринат Юсупов', role: 'резчик'}, {name: 'Олег Данилов', role: 'гибщик'},
  {name: 'Вера Котова', role: 'сварщик'}, {name: 'Саша Мельник', role: 'сварщик'}, {name: 'Люба Зорина', role: 'крановщик'}, {name: 'Егор Панин', role: 'водитель транспортёра'}];
// The deputy of the mayor (a step of the story of the bench, `story.mjs`; a proposal, Миша 16.12.2026): the levers of the
// nodes and the cards that rise from them. The policies of the settlement, the dock and the governor stay the mayor's.
export const NODE_LEVERS = ['feed', 'shcrews', 'teachers', 'stalls', 'medics'], DEPUTY_CARDS = ['chair', 'shuttle', 'modask', 'teacher'];
export const REJECT_ASK = 3;                         // returns in two days that put a card on the mayor's stack
export const CREWS_SH_MAX = 3, TEACH_MAX = 3, STALL_MAX = 3;
export const WAGE_TOWN = {shuttle: 50, school: 70, market: 50};   // credits a day for one person
export const LEARN_K = 1.2, TRAIN_K = 0.05, REST_K = 1;   // a teacher: newcomers learn 120 % faster and come 0.05 stronger; a stall: off-shift discontent falls 100 % faster
export const MEAL_PRICE = 6, MEAL_REST = 0.08, MEAL_GAP_H = 4;   // a meal in the canteen of the market row: credits from the worker's wallet, fatigue it takes off, hours between two meals
export const CAPS = [0, 2, 4], LEVIES = [0, 5, 10, 15];   // the notches of the cap on overtime (hours) and of the levy (per cent)
export const BOOKS = {gov: 'Губернатор: цели и субсидии', bonus: 'Губернатор: премия за челнок', fleet: 'Флот: оплата челноков', levy: 'Налог на зарплату',
  shop: 'Бюджет цеху', dock: 'Бригады дока', medics: 'Медики', wages: 'Зарплата персонала поселения', pay: 'Доплата цеху',
  // the economy of the settlement (colony-model.mjs, 17.12.2026)
  food: 'Рынок флота: провизия', energy: 'Рынок флота: энергия', grid: 'Сеть флота: энергия при нехватке', edicts: 'Указы поселения', build: 'Стройка поселения'};
// The budget that comes with a new goal pays the days until it is due (wages and kits grow with the target);
// a second try at a missed goal gets less.
export const grantOf = (who, target, full) => Math.round(target * (who === 'shop' ? 170 : 230) * (full ? 1 : 0.6) / 100) * 100;
// the pace each style keeps
const PACE = {push: 1.2, care: 1, smart: 1};
export const CANDIDATES = [
  {name: 'Геннадий Климов', style: 'push', pros: 'Двадцать лет у станка, план даёт всегда', cons: 'О плохом докладывать не привык'},
  {name: 'Ольга Ким', style: 'care', pros: 'Знает всех по имени, люди за неё', cons: 'Спешить не станет'},
  {name: 'Руслан Ахмедов', style: 'smart', pros: 'Ведёт тетрадь по каждому станку', cons: 'Попросит и денег, и людей'},
];
// how each style answers the cards of the shop; 'ask' sends the question up to the mayor
const POLICY = {
  push: {goal: r8 => r8 ? 'hire' : 'overtime', tired: 'hold', pay: 'refuse', back: 'later', weak: 'release', stock: 'more', drive: 'keep'},
  care: {goal: () => 'hire', tired: 'back', pay: 'ask', back: 'yes', weak: 'keep', stock: 'more', drive: 'bonus'},
  smart: {goal: r8 => r8 ? 'hire' : 'both', tired: 'rest', pay: 'ask', back: 'yes', weak: 'keep', stock: 'more', drive: 'bonus'},
};
const TOLD = {overtime: 'две смены по 12 часов', hire: 'найм, третья смена', both: 'найм и две смены по 12 часов',
  back: 'вернул три смены по 8 часов', rest: 'дал выходной самым уставшим', yes: 'вернул три смены по 8 часов',
  keep: 'оставил слабого новичка учиться', more: 'заказал больше корпусов', bonus: 'выписал цеху премию: люди взялись за работу'};

export function createDistrict(seed = 7) {
  const shop = createShop(seed);
  const S = shop.s;
  const d = {
    post: 'shop', budget: 6000,
    dock: {cap: DOCK_CAP, stock: 0, weak: 0, crewAt: null, crew: false, crews: 1, back: 0},   // `back`: returns of the shuttle works, at the gate of the shop
    clinic: {medics: 1},
    // the town: the shuttle works (a pallet at the gate, a hauler, a store, a hull, a pad), the school, the market
    feed: 0,
    works: {crews: 0, queue: 0, trip: null, store: 0, inHull: 0, acc: 0, ready: 0, built: 0, taken: 0, starveH: 0, pickDay: 0, hauled: 0, idleH: 0,
      queueWeak: 0, tested: 0, rejected: 0, lastIn: null, rejLog: [], inHands: 0, byHand: 0, cage: 0, hull: 1, hullWaitH: 0},
    // the hull shop. At the start one hull stands on the slip and 12 t lie in the yard: the stock the bench opens with (`came`)
    hulls: {yard: HULL_METAL, work: 0, acc: 0, ready: 0, sent: 1, made: 1, came: 2 * HULL_METAL, train: null, trainDay: 0, trains: 0, trip: null, waitH: 0, starveH: 0, working: false, log: []},
    school: {teachers: 0}, market: {stalls: 0, boycott: 0, till: 0, mealAt: null},   // `till`: the takings of the market row (canteen meals), a named place apart from the district budget
    cap: CAPS.at(-1), levy: 0, bonus: null, books: {}, booksDay: {}, booksYday: null, mod: {good: 0, shipped: 0, toWorks: 0, weak: 0, weakShipped: 0}, budget0: 6000, tPrev: 6,   // (`booksDay`, `booksYday`: the books of today and of yesterday, for the bar of the economy)
    goal: {from: 'Губернатор', what: 'модулей в сутки флоту', now: 24, target: 36, byDay: 7, state: 'none', n: 1, asked: null},
    chair: null, next: null, took: 0, fresh: false, mentored: false, rule8: false,
    powerK: 1,   // the share of the power the shops get (colony-model.mjs): the hull shop and the shuttle works slow with it
    cards: [], inForce: [], log: [], days: [], events: [], shown: {}, seenDays: 0, quitsSeen: 0,
  };
  const person = id => S.people.find(p => p.id === id);
  const cand = CANDIDATES.map(c => ({...c, id: S.people.find(p => p.name === c.name).id}));
  const styleOf = id => cand.find(c => c.id === id)?.style;
  const short = id => person(id).name.split(' ')[1];
  const pct = x => Math.round(x * 100) + ' %';
  const avg = k => { const a = shop.staff(); return a.length ? a.reduce((x, p) => x + p[k], 0) / a.length : 0; };
  const ago = k => dayOf(S.t) - (d.shown[k] ?? -99);
  const say = text => { d.log.push({t: S.t, text}); if (d.log.length > 60) d.log.shift(); d.events.push({type: 'log', text}); };
  const force = title => d.inForce.push({title, day: dayOf(S.t)});
  // every credit that moves in the district budget has a name (BOOKS): where it came from or where it went
  const book = (name, n) => { if (!n) return; d.budget += n; d.books[name] = (d.books[name] || 0) + n; d.booksDay[name] = (d.booksDay[name] || 0) + n; };
  const pool = () => S.people.filter(p => p.state === 'pool');
  const jobOf = job => S.people.filter(p => p.state === 'town' && p.job === job);
  // people for a post come from the labour exchange and go back to it; false when the exchange has too few
  function staffTo(job, n) {
    const have = jobOf(job);
    if (n > have.length) {
      const free = pool();
      if (free.length < n - have.length) return false;
      for (const p of free.slice(0, n - have.length)) { p.state = 'town'; p.job = job; }
    } else for (const p of have.slice(n)) { p.state = 'pool'; p.job = null; }
    return true;
  }
  const newcomers = () => S.people.filter(p => p.isNew && (p.state === 'staff' || p.state === 'coming')).length;
  const worksNeed = () => d.works.crews * CREW_RATE;   // modules a day the crews can fit
  const inTransit = () => { const T = d.works.trip; return T && !T.in ? T.n - (T.done || 0) : 0; };   // (on the bed of the hauler, not yet through the test)
  // of `n` modules taken from a heap of `total` with `weak` faulty ones in it, how many are faulty: the heap is mixed evenly
  const share = (n, total, weak) => total > 0 ? Math.min(weak, Math.round(n * weak / total)) : 0;
  // the economy of the settlement: its resources, and the policies, edicts, market and projects of the posts (a proposal)
  const colony = attachColony({S, d, book, say, card, arrive: name => shop.arrive(name)});

  // ---------- the mayor's stack ----------
  function card(c) {
    if (d.cards.some(x => x.id === c.id && x.state === 'open')) return;
    c.state = 'open'; c.at = S.t;
    d.cards.push(c);
    d.shown[c.kind] = dayOf(S.t);
    d.events.push({type: 'card', id: c.id});
  }
  const govCard = () => ({id: 'gov', kind: 'gov', from: d.goal.from, title: 'Отгрузка флоту',
    text: `Флоту нужно ${d.goal.target} модулей в сутки к ${d.goal.byDay}-му дню. Поселение отгружает ${d.goal.now}. Грузовой корабль уходит раз в сутки, док успевает погрузить не больше ${d.dock.cap}.`,
    options: [
      {key: 'push', label: 'Спустить цель цеху', pros: 'Сразу и даром: как добиться, решит начальник цеха', cons: `Док вывозит ${d.dock.cap}: лишнее ляжет у ворот цеха`},
      {key: 'dock', label: 'Ещё бригада дока', pros: `Док вывозит ${d.dock.cap + CREW_CAP} в сутки, надолго`, cons: `${CREW_FEE} кр, выйдет через 2 дня; цех остаётся на ${d.goal.now}`},
      {key: 'both', label: 'И то и другое', pros: 'Цель цеху сейчас, док через 2 дня', cons: `${CREW_FEE} кр, и за цехом придётся смотреть`},
    ]});
  const chairCard = () => ({id: 'chair-' + d.cards.length, kind: 'chair', from: 'Сборочный цех',
    title: d.chair ? `Кто поведёт цех вместо ${person(d.chair).name}` : d.post === 'deputy' ? 'Кто поведёт цех после вас' : 'Ваше кресло в цеху пусто',
    text: 'Вы знаете этих людей по работе у станков. Как каждый поведёт цех, покажет время. Станок назначенного опустеет.',
    options: cand.filter(c => c.id !== d.chair && person(c.id).state === 'staff').map(c => ({key: 'p' + c.id, label: c.name, pros: c.pros, cons: c.cons}))});
  const ALARM = [
    {key: 'rule8', label: 'Правило: смены до 8 часов', pros: 'Переработки в поселении запрещены, люди отдохнут', cons: 'Выпуск упадёт сразу'},
    {key: 'replace', label: 'Сменить начальника', pros: 'Другой поведёт цех иначе', cons: 'Ещё один уйдёт от станка в кабинет'},
    {key: 'leave', label: 'Не вмешиваться', pros: 'Начальнику цеха виднее', cons: 'Усталость и уходы продолжатся'},
  ];

  function sendGoal() {
    if (S.goal.state === 'open' && S.goal.target >= d.goal.target) { say('Цель цеху уже спущена.'); return; }
    const again = S.goal.state !== 'none';   // a later goal: the manager already runs the shop his way
    shop.setGoal({from: 'Мэр поселения', now: d.goal.now, target: d.goal.target, byDay: d.goal.byDay, n: d.goal.n}, {plain: again}); colony.fresh('shop');
    say(`Цель спущена цеху: ${d.goal.target} в сутки к ${d.goal.byDay}-му дню.`);
  }
  const NTH = ['', 'Первая', 'Вторая', 'Третья'];
  function crew() {
    if (d.dock.crews >= CREWS_MAX || d.dock.crewAt != null) return false;
    book('dock', -CREW_FEE);
    d.dock.crewAt = S.t + CREW_H;
    say(`${NTH[d.dock.crews + 1]} бригада дока: −${CREW_FEE} кр, выйдет через двое суток.`);
    return true;
  }
  // the levers of the mayor: a crew more at the dock (above), a medic more or less at the clinic
  function setMedics(n, any = false) {
    n = Math.max(1, Math.min(MEDICS_MAX, Math.round(n)));
    if (!mine(any, 'medics') || n === d.clinic.medics) return false;
    if (!staffTo('clinic', n - 1)) { say('Биржа труда: свободных людей нет, медика взять негде.'); return false; }
    d.clinic.medics = n; S.healK = HEAL_K[n - 1];
    say(`Медпункт: медиков ${n}${n > 1 ? ', ' + (n - 1) * MEDIC_FEE + ' кр в сутки' : ''}. Травмированные вернутся ${n > 1 ? 'быстрее' : 'как прежде'}.`);
    d.events.push({type: 'lever', k: 'medics'});
    return true;
  }
  // ---------- the levers of the town: the shuttle works, the school, the market, the policies ----------
  // `any`: the mayor the player does not see pulls them too; the player's hand needs his chair. The deputy of the story of
  // the bench (`promote` below) holds the levers of the nodes; the policies (the cap, the levy) and the dock stay the mayor's.
  const mine = (any, k) => d.post === 'mayor' || any || (d.post === 'deputy' && NODE_LEVERS.includes(k));
  const notch = (v, list) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  const staffless = what => say(`Биржа труда: свободных людей нет, ${what} взять негде.`);
  function setFeed(v, any = false) {
    v = Math.max(0, Math.min(FEED_MAX, Math.round(v / FEED_STEP) * FEED_STEP));
    if (!mine(any, 'feed') || v === d.feed) return false;
    d.feed = v;
    say(v ? `Цеху челноков: ${v} модулей в сутки; остальное — доку для флота.` : 'Цеху челноков модули больше не идут: всё доку для флота.');
    d.events.push({type: 'lever', k: 'feed'});
    return true;
  }
  function setShCrews(n, any = false) {
    n = Math.max(0, Math.min(CREWS_SH_MAX, Math.round(n)));
    if (!mine(any, 'shcrews') || n === d.works.crews) return false;
    if (!staffTo('shuttle', n * CREW_PEOPLE)) { staffless('людей в бригаду цеха челноков'); return false; }
    d.works.crews = n;
    say(n ? `Цех челноков: бригад ${n}, людей ${n * CREW_PEOPLE}, ${n * CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки. Собирает до ${n * CREW_RATE} модулей в сутки.` : 'Цех челноков закрыт: бригады вернулись на биржу труда.');
    d.events.push({type: 'lever', k: 'shcrews'});
    return true;
  }
  function applyLearn() { S.learnK = 1 + LEARN_K * d.school.teachers; S.trainK = TRAIN_K * d.school.teachers; }
  function setTeachers(n, any = false) {
    n = Math.max(0, Math.min(TEACH_MAX, Math.round(n)));
    if (!mine(any, 'teachers') || n === d.school.teachers) return false;
    if (!staffTo('school', n)) { staffless('преподавателя'); return false; }
    d.school.teachers = n; applyLearn();
    say(n ? `Учебный центр: преподавателей ${n}, ${n * WAGE_TOWN.school} кр в сутки. Новички учатся быстрее и приходят сильнее.` : 'Учебный центр закрыт: преподаватели вернулись на биржу труда.');
    d.events.push({type: 'lever', k: 'teachers'});
    return true;
  }
  // a boycott of the traders (an angry market, after a levy that was not lowered) keeps the stalls from helping
  function applyRest() { S.restK = 1 + (dayOf(S.t) < d.market.boycott ? 0 : REST_K * d.market.stalls); }
  function setStalls(n, any = false) {
    n = Math.max(0, Math.min(STALL_MAX, Math.round(n)));
    if (!mine(any, 'stalls') || n === d.market.stalls) return false;
    if (!staffTo('market', n)) { staffless('торговца'); return false; }
    d.market.stalls = n; applyRest();
    say(n ? `Торговый ряд: лотков ${n}, ${n * WAGE_TOWN.market} кр в сутки. После смены людям есть куда потратить зарплату.` : 'Торговый ряд закрыт: торговцы вернулись на биржу труда.');
    d.events.push({type: 'lever', k: 'stalls'});
    return true;
  }
  // A meal in the canteen of the market row (self-service, no staff): only the worker on the bench has a wallet (`earned`).
  // The price moves from the wallet to the till of the market row: nothing is made and nothing is lost. Answers `{ok: true, from, to}`
  // (fatigue before and after) or `{ok: false, why}` with why 'post' | 'stall' | 'money' | 'gap' (`wait`: hours to the next meal).
  function buyMeal() {
    if (d.post !== 'worker' || d.me == null) return {ok: false, why: 'post'};
    const me = person(d.me);
    if (!me) return {ok: false, why: 'post'};
    if (d.market.stalls < 1) return {ok: false, why: 'stall'};
    if (me.earned < MEAL_PRICE) return {ok: false, why: 'money', have: me.earned};
    if (d.market.mealAt != null && S.t - d.market.mealAt < MEAL_GAP_H) return {ok: false, why: 'gap', wait: MEAL_GAP_H - (S.t - d.market.mealAt)};
    const from = me.fatigue;
    me.earned -= MEAL_PRICE; d.market.till += MEAL_PRICE;
    me.fatigue = Math.max(0, me.fatigue - MEAL_REST);
    d.market.mealAt = S.t;
    return {ok: true, from, to: me.fatigue};
  }
  // the cap on overtime: from above, over the manager's own lever (`rule8`, the old rule, is the cap at none)
  function setCap(c, any = false) {
    c = notch(c, CAPS);
    if (!mine(any, 'cap') || c === d.cap) return false;
    d.cap = c; d.rule8 = c === 0; S.overMax = c;
    const words = c === 0 ? 'смены не длиннее 8 часов' : c === CAPS.at(-1) ? 'без потолка: переработка до 4 часов' : `переработка не больше ${c} ч`;
    force(`Правило поселения: ${words}`);
    say(`Правило поселения: ${words}.`);
    if (S.over > c) shop.setOver(c, c === 0 ? 'Правило поселения: снова три смены по 8 часов' : `Правило поселения: переработка не больше ${c} ч`);
    d.events.push({type: 'lever', k: 'cap'});
    return true;
  }
  function setLevy(r, any = false) {
    r = notch(r, LEVIES);
    if (!mine(any, 'levy') || r === d.levy) return false;
    d.levy = r; S.levy = r / 100;
    say(r ? `Налог на зарплату: ${r} %. Бюджет получит его с каждой выплаты, а недовольство растёт.` : 'Налог на зарплату отменён.');
    d.events.push({type: 'lever', k: 'levy'});
    return true;
  }
  const LEVERS_T = {feed: setFeed, shcrews: setShCrews, teachers: setTeachers, stalls: setStalls, cap: setCap, levy: setLevy};
  // ---------- a new goal with a new budget: the post above answers a request ----------
  const nextGoal = g => ({target: g.state === 'done' ? g.target + GOAL_STEP : g.target, byDay: dayOf(S.t) + GOAL_DAYS, n: g.state === 'done' ? g.n + 1 : g.n});
  // to the shop, from the settlement's budget
  function grantShop(up) {
    const done = S.goal.state === 'done', g = nextGoal(S.goal);
    if (!up) g.target = S.goal.target;
    const grant = grantOf('shop', g.target, done && up);
    book('shop', -grant);
    shop.setGoal({from: 'Мэр поселения', now: S.days.at(-1)?.good ?? S.goal.now, ...g}, {grant, plain: true}); colony.fresh('shop');
    say(`Цеху: новая цель ${g.target} в сутки к ${g.byDay}-му дню, бюджет ${grant} кр.`);
  }
  // to the mayor, from the governor
  function requestGoal() {
    if (d.post !== 'mayor' || (d.goal.state !== 'done' && d.goal.state !== 'failed') || d.goal.asked != null) return false;
    d.goal.asked = S.t;
    say('Запрос губернатору: новая цель и бюджет под неё.');
    d.events.push({type: 'ask'});
    return true;
  }
  function grantTown() {
    const done = d.goal.state === 'done', g = nextGoal(d.goal), grant = grantOf('town', g.target, done);
    Object.assign(d.goal, g, {now: d.days.at(-1)?.shipped ?? d.goal.now, state: 'open', asked: null});
    book('gov', grant); colony.fresh('mayor');
    say(`Губернатор: новая цель ${d.goal.target} в сутки флоту к ${d.goal.byDay}-му дню, бюджет +${grant} кр.`);
    d.cards = d.cards.filter(c => c.id !== 'gov');
    card(govCard());
  }
  function rule8() { setCap(0, true); }
  const shopCard = kind => shop.openCards().find(c => c.kind === kind);
  const EFFECT = {
    chair(key) { appoint(Number(key.slice(1))); },
    gov(key) {
      force({push: `Цель цеху: ${d.goal.target} в сутки`, dock: 'Вторая бригада дока', both: `Цель цеху ${d.goal.target} и вторая бригада дока`}[key]);
      if (key !== 'dock') sendGoal();
      if (key !== 'push') crew();
    },
    payask(key) {
      const c = shopCard('pay');
      if (key === 'give') { book('pay', -PAY_FEE); S.fund += PAY_FEE; if (c) shop.decide(c.id, 'pay'); say(`Доплата цеху: −${PAY_FEE} кр из бюджета поселения.`); }
      else { if (c) shop.decide(c.id, 'refuse'); say('В доплате цеху отказано.'); }
    },
    alarm(key) {
      if (key === 'rule8') rule8();
      else if (key === 'replace') card(chairCard());
      else say('Мэр не вмешивается: начальнику цеха виднее.');
    },
    dockfull(key) { if (key === 'crew') crew(); else say('Модули у ворот цеха пока лежат.'); },
    newgoal(key) { grantShop(key === 'up'); },
    shuttle(key) {
      if (key !== 'open') { say('Флоту отказано: цех челноков не открыт.'); return; }
      force('Цех челноков открыт: одна бригада, 6 модулей в сутки');
      setShCrews(1, true); setFeed(FEED_STEP, true);
    },
    modask(key) {
      if (key === 'feed') { force(`Цеху челноков ${Math.min(FEED_MAX, worksNeed())} модулей в сутки`); setFeed(Math.min(FEED_MAX, worksNeed()), true); }
      else say('Цех челноков ждёт: модули идут в док.');
    },
    teacher(key) {
      if (key === 'hire') { force('Ещё один преподаватель в Учебном центре'); setTeachers(d.school.teachers + 1, true); }
      else say('Учебный центр остаётся как был.');
    },
    levy(key) {
      if (key === 'lower') { force('Налог на зарплату снижен'); setLevy(LEVIES[Math.max(0, LEVIES.indexOf(d.levy) - 1)], true); }
      else { d.market.boycott = dayOf(S.t) + 3; applyRest(); say('Торговцы недовольны: три дня лотки работают вполсилы, людям тратить негде.'); }
    },
    reject(key) {
      const who = d.chair ? short(d.chair) : 'Начальник цеха', style = d.chair ? styleOf(d.chair) : null;
      if (key === 'cap') { const c = CAPS[Math.max(0, CAPS.indexOf(d.cap) - 1)]; force(`Потолок переработки ${c} ч: из-за возвратов цеха челноков`); setCap(c, true); }
      else if (key === 'ask') {
        // how the shop manager answers depends on who he is: the one who presses for the plan changes nothing
        if (style && style !== 'push' && (S.pace > 1 || S.over > 0)) { if (S.pace > 1) shop.setPace(1); if (S.over > 0) shop.setOver(0, 'Снова три смены по 8 часов: скрытый брак'); say(`${who}: сбавил темп и вернул смены по 8 часов. Скрытого брака станет меньше, выпуск упадёт.`); }
        else if (style === 'push') say(`${who}: «План важнее. Пусть на входе смотрят лучше».`);
        else say(`${who}: цех и так идёт в норме, новички ещё учатся.`);
      } else say('Возвраты цеха челноков оставлены как есть.');
    },
    strike(key) { colony.decideStrike(key); },
    rush(key) {
      if (key !== 'rush') { say('Флоту отказано: челнок будет, когда будет.'); return; }
      force(`Челнок флоту к дню ${dayOf(S.t) + 2}: модули цеху челноков на полную`);
      setFeed(FEED_MAX, true);
      d.bonus = {byDay: dayOf(S.t) + 2, sum: BONUS};
    },
  };
  function decide(id, key) {
    if (d.post !== 'mayor' && d.post !== 'deputy') return false;
    const c = d.cards.find(x => x.id === id && x.state === 'open' && (d.post === 'mayor' || DEPUTY_CARDS.includes(x.kind)));
    if (!c || !c.options.some(o => o.key === key)) return false;
    c.state = 'done'; c.chosen = key; c.doneAt = S.t;
    EFFECT[c.kind](key);
    d.events.push({type: 'decided', id, key});
    return true;
  }

  // ---------- the chair of the shop manager ----------
  // The order is given now; the person takes over in an hour (a hand on the table changes the plan, people do it).
  function appoint(id) {
    if ((d.post !== 'mayor' && d.post !== 'deputy') || !cand.some(c => c.id === id) || id === d.chair || (d.next && d.next.id === id)) return false;
    if (person(id).state !== 'staff') return false;
    d.next = {id, at: S.t + HANDOVER_H};
    for (const c of d.cards) if (c.kind === 'chair' && c.state === 'open') { c.state = 'done'; c.chosen = 'p' + id; c.doneAt = S.t; }
    say(`${person(id).name}: назначение начальником цеха. Примет дела через час.`);
    d.events.push({type: 'appoint', id});
    return true;
  }
  function handover() {
    const id = d.next.id, old = d.chair;
    d.next = null;
    if (!shop.toOffice(id)) { say(`${person(id).name} больше не в цеху: назначение не состоялось.`); return; }
    if (old) { shop.toFloor(old); say(`${person(old).name} вернулся к станку.`); }
    else shop.hire(1);   // a new pair of hands for the bench the manager left
    d.chair = id; d.took = S.t; d.fresh = true; d.mentored = false;
    force(`Начальник цеха: ${person(id).name}`);
    say(`${person(id).name} принял цех.`);
    d.events.push({type: 'chair', id});
  }

  // ---------- the manager runs the shop his own way ----------
  function manage() {
    if (d.post === 'shop' || !d.chair) return;
    const style = styleOf(d.chair), pol = POLICY[style], who = short(d.chair);
    if (d.fresh && S.t - d.took >= THINK_H) {     // what a new manager does with the shop he was handed
      d.fresh = false;
      const hired = S.people.some(p => p.isNew && p.state !== 'pool');
      if (style !== 'push' && S.goal.state === 'open' && S.cards.some(c => c.id === 'goal' && c.state === 'done')) {
        if (S.regime === '2x12' && (style === 'care' || avg('fatigue') > 0.45)) { shop.setRegime('3x8', 'Снова три смены по 8 часов'); say(`${who}: вернул три смены по 8 часов.`); }
        if (!hired) { shop.hire(6); say(`${who}: ищет шесть человек в третью смену.`); }
      }
      if (style === 'push' && !d.rule8 && S.goal.state === 'open' && S.cards.some(c => c.id === 'goal' && c.state === 'done') && shop.setRegime('2x12', 'Две смены по 12 часов')) say(`${who}: две смены по 12 часов.`);
    }
    for (const c of shop.openCards()) {
      if (S.t - Math.max(c.at, d.took) < THINK_H) continue;
      const key = typeof pol[c.kind] === 'function' ? pol[c.kind](d.rule8) : pol[c.kind];
      if (key === 'ask' && d.post !== 'mayor') {   // the mayor the player does not see gives the pay
        book('pay', -PAY_FEE); S.fund += PAY_FEE; shop.decide(c.id, 'pay');
        continue;
      }
      if (key === 'ask') {
        card({id: 'payask-' + c.id, kind: 'payask', from: `${person(d.chair).name}, начальник цеха`, title: 'Цех просит доплату',
          text: `Недовольство в цеху ${pct(avg('mood'))}. Доплата за тяжёлые смены — ${PAY_FEE} кр из бюджета поселения.`,
          options: [{key: 'give', label: `Дать ${PAY_FEE} кр`, pros: 'Недовольство в цеху спадёт', cons: `−${PAY_FEE} кр из бюджета поселения`},
            {key: 'refuse', label: 'Отказать', pros: 'Бюджет цел', cons: 'Недовольство растёт, кто-то может уйти'}]});
        continue;
      }
      if (!shop.decide(c.id, key)) continue;
      if (c.kind === 'goal') {   // with the way chosen, the levers: the pace of this manager and kits for the goal
        shop.setPace(PACE[style]);
        shop.setOrder(Math.ceil((S.goal.target + 4) / LEVERS.order.step) * LEVERS.order.step);
      }
      // the mayor hears of the way chosen for the goal from anyone; of the rest only from those who report
      if (c.kind === 'goal' || (style !== 'push' && TOLD[key])) say(`${who}: ${TOLD[key]}.`);
    }
    // a goal whose day has come: ask the mayor for the next one
    if ((S.goal.state === 'done' || S.goal.state === 'failed') && S.goal.asked == null && shop.requestGoal()) say(`${who}: просит новую цель и бюджет.`);
    if (S.goal.state === 'open' && S.order < S.goal.target) shop.setOrder(Math.ceil((S.goal.target + 4) / LEVERS.order.step) * LEVERS.order.step);
    // the careful reader of benches puts two strong veterans next to the newcomers of the third shift
    if (style === 'smart' && !d.mentored && shop.staff().some(p => p.isNew)) {
      d.mentored = true;
      const vets = shop.staff().filter(p => !p.isNew).sort((a, b) => b.skill - a.skill).slice(0, 2);
      for (const p of vets) shop.plan(p.id, 'C');
      say(`${who}: двое сильных переходят в третью смену, учить новичков.`);
    }
  }

  // ---------- what rises to the mayor by other roads ----------
  function alarms() {
    if (d.post === 'deputy') { townCards(true); return; }   // the deputy hears the nodes; the shop, the dock and the governor go to the mayor
    if (d.post !== 'mayor') return;
    const boss = d.chair ? person(d.chair).name : 'Цех без начальника';
    if (S.quits > d.quitsSeen) {
      d.quitsSeen = S.quits;
      if (ago('alarm') > 1) card({id: 'alarm-q' + S.quits, kind: 'alarm', from: 'Биржа труда', title: 'Из цеха уходят люди',
        text: `Уволились: ${S.quits}. Усталость в цеху ${pct(avg('fatigue'))}, недовольство ${pct(avg('mood'))}.`, options: ALARM});
    }
    if (d.chair && !d.rule8 && S.over > 0 && avg('fatigue') > 0.5 && ago('alarm') > 1) card({id: 'alarm-f' + dayOf(S.t), kind: 'alarm',
      from: 'Медпункт', title: 'Из цеха идут с жалобами',
      text: `Средняя усталость в сборочном цеху ${pct(avg('fatigue'))}, травм за всё время ${S.injuries}. ${boss} держит смены по ${8 + S.over} часов, темп ${pct(S.pace)}.`, options: ALARM});
    // the shop asks for a new goal: the mayor chooses its size, and pays its budget
    if (S.goal.asked != null && !d.cards.some(c => c.kind === 'newgoal' && c.state === 'open')) {
      const done = S.goal.state === 'done', g = nextGoal(S.goal);
      card({id: 'newgoal-' + dayOf(S.t), kind: 'newgoal', from: d.chair ? `${person(d.chair).name}, начальник цеха` : 'Сборочный цех',
        title: 'Цех просит новую цель', text: done ? `Цель ${S.goal.target} в сутки цех выполнил. Под новую цель ему нужен бюджет: фонд цеха ${S.fund} кр.`
          : `Цель ${S.goal.target} в сутки цех не выполнил и просит ещё попытку. Фонд цеха ${S.fund} кр.`,
        options: done ? [{key: 'up', label: `${g.target} в сутки к ${g.byDay}-му дню`, pros: `Цех растёт дальше: ступень ${g.n}`, cons: `${grantOf('shop', g.target, true)} кр из бюджета поселения`},
            {key: 'hold', label: `Держать ${S.goal.target}`, pros: `Дешевле: ${grantOf('shop', S.goal.target, false)} кр`, cons: 'Выпуск не растёт'}]
          : [{key: 'hold', label: `Ещё попытка: ${S.goal.target} к ${g.byDay}-му дню`, pros: 'Цех получит время и деньги', cons: `${grantOf('shop', S.goal.target, false)} кр из бюджета поселения`}]});
    }
    if (d.dock.stock >= 6 && d.dock.crews < CREWS_MAX && d.dock.crewAt == null && ago('dockfull') > 1) card({id: 'dockfull-' + dayOf(S.t), kind: 'dockfull',
      from: 'Док', title: 'Модули лежат у ворот цеха', text: `Док вывозит ${d.dock.cap} в сутки, у ворот скопилось ${d.dock.stock}.`,
      options: [{key: 'crew', label: `${NTH[d.dock.crews + 1]} бригада дока`, pros: `Док вывозит ${d.dock.cap + CREW_CAP} в сутки`, cons: `${CREW_FEE} кр, выйдет через 2 дня`},
        {key: 'wait', label: 'Пусть лежат', pros: 'Бюджет цел', cons: 'Флот получает не больше прежнего'}]});
    townCards();
  }
  // what rises from the town: the fleet, the shuttle works, the school, the traders, the governor
  function townCards(deputy = false) {
    const W = d.works, day = dayOf(S.t), pct = Math.round(worksPct() * 100);
    if (W.crews === 0 && W.built === 0 && day >= 3 && ago('shuttle') > 4 && pool().length >= CREW_PEOPLE) card({id: 'shuttle-' + day, kind: 'shuttle', from: 'Флот',
      title: 'Флоту нужны челноки', text: `Флот берёт челноки и платит ${SHUTTLE_PRICE} кр за каждый. Челнок — ${SHUTTLE_N} модулей сборочного цеха и работа бригады. Свободных на бирже труда: ${pool().length}.`,
      options: [{key: 'open', label: 'Открыть цех челноков', pros: `Бригада из ${CREW_PEOPLE} человек собирает челнок в два дня: +${SHUTTLE_PRICE} кр`, cons: `${CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки, ${FEED_STEP} модулей в сутки уйдут от дока`},
        {key: 'later', label: 'Не сейчас', pros: 'Все модули идут флоту через док', cons: 'Цех челноков стоит'}]});
    if (W.crews > 0 && W.starveH >= 8 && d.feed < worksNeed() && ago('modask') > 1) {
      W.starveH = 0;
      card({id: 'modask-' + day, kind: 'modask', from: 'Цех челноков', title: 'Цеху челноков не хватает модулей',
        text: `Бригады стоят без модулей: им нужно ${worksNeed()} в сутки, а сборочный цех даёт ${d.feed}. В работе челнок на ${pct} %.`,
        options: [{key: 'feed', label: `${Math.min(FEED_MAX, worksNeed())} модулей в сутки`, pros: 'Бригады не простаивают, челноки быстрее', cons: `${Math.min(FEED_MAX, worksNeed()) - d.feed} модулей в сутки уйдут от дока: флоту меньше`},
          {key: 'wait', label: `Оставить ${d.feed}`, pros: 'Док везёт флоту, как было', cons: 'Бригады простаивают, а платить им надо'}]});
    }
    if (d.school.teachers < TEACH_MAX && newcomers() >= 3 && pool().length >= 1 && ago('teacher') > 2) card({id: 'teacher-' + day, kind: 'teacher', from: 'Учебный центр',
      title: 'Учебному центру нужен преподаватель', text: `В цеху новичков: ${newcomers()}, сила многих ещё неизвестна. Преподавателей сейчас ${d.school.teachers}. Каждый ещё ускоряет учёбу и присылает новичков сильнее.`,
      options: [{key: 'hire', label: 'Взять преподавателя', pros: 'Новички учатся быстрее и приходят сильнее', cons: `${WAGE_TOWN.school} кр в сутки из бюджета, человек уходит с биржи труда`},
        {key: 'no', label: 'Обойдёмся', pros: 'Бюджет цел', cons: 'Новички учатся сами, дольше'}]});
    if (deputy) return;   // the levy, the returns (a policy) and the governor's rush are the mayor's
    if (d.levy >= 10 && d.market.stalls >= 1 && day >= d.market.boycott && ago('levy') > 3) card({id: 'levy-' + day, kind: 'levy', from: 'Торговый ряд',
      title: 'Торговцы просят снизить налог', text: `Налог на зарплату ${d.levy} %: у людей остаётся меньше, лотки пустеют. Торговцы просят вернуть ${LEVIES[Math.max(0, LEVIES.indexOf(d.levy) - 1)]} %.`,
      options: [{key: 'lower', label: `Снизить до ${LEVIES[Math.max(0, LEVIES.indexOf(d.levy) - 1)]} %`, pros: 'Меньше недовольства, торговля живёт', cons: 'Бюджет получает меньше'},
        {key: 'hold', label: 'Оставить как есть', pros: 'Бюджет получает прежнее', cons: 'Три дня лотки работают вполсилы: недовольство не спадает'}]});
    // the cage of returns fills: the fault was made a post away, in the shop, by tired or untried hands
    const rej2 = W.rejLog.filter(r => r.day >= day - 1).reduce((a, r) => a + r.n, 0), in2 = W.rejLog.filter(r => r.day >= day - 1).reduce((a, r) => a + r.of, 0);
    if (rej2 >= REJECT_ASK && ago('reject') > 2) {
      const lower = CAPS[Math.max(0, CAPS.indexOf(d.cap) - 1)];
      card({id: 'reject-' + day, kind: 'reject', from: 'Цех челноков', title: 'Цех челноков возвращает модули',
        text: `Входной контроль вернул ${rej2} из ${in2} модулей за два дня: скрытый брак сборочного цеха. Там усталость ${Math.round(avg('fatigue') * 100)} %, переработка ${S.over} ч, темп ${Math.round(S.pace * 100)} %.`,
        options: [...(d.cap > 0 ? [{key: 'cap', label: `Потолок переработки: ${lower === 0 ? 'смены по 8 часов' : lower + ' ч'}`, pros: 'Руки отдохнут: скрытого брака станет меньше', cons: 'Выпуск сборочного цеха упадёт'}] : []),
          {key: 'ask', label: 'Спросить с начальника цеха', pros: 'Даром: он сам решит, как поправить', cons: 'Что он сделает, зависит от того, кто он'},
          {key: 'leave', label: 'Оставить как есть', pros: 'Сборочный цех даёт свой план', cons: 'Челноки строятся дольше: часть модулей уходит в возврат'}]});
    }
    if (W.crews >= 1 && day >= 4 && !d.bonus && ago('rush') > 4 && W.inHull + W.store + W.queue >= 3 && SHUTTLE_N - W.inHull <= worksNeed() * 2) card({id: 'rush-' + day, kind: 'rush', from: 'Губернатор',
      title: 'Флоту челнок раньше срока', text: `Флоту нужен челнок к дню ${day + 2}. В работе на площадке ${pct} %. За скорость губернатор даст ${BONUS} кр.`,
      options: [{key: 'rush', label: 'Все модули цеху челноков', pros: `Премия ${BONUS} кр, если флот заберёт челнок к дню ${day + 2}`, cons: `${FEED_MAX} модулей в сутки уйдут от дока: цель флоту пострадает`},
        {key: 'refuse', label: 'Отказать', pros: 'Док везёт флоту, как было', cons: 'Премии не будет'}]});
  }

  // ---------- the day of the district: the dock takes what the shop made ----------
  function dayTurn(day) {
    if (d.clinic.medics > 1) book('medics', -(d.clinic.medics - 1) * MEDIC_FEE);
    const W = d.works;
    // the pay of the town's own staff, and the levy on all the wages paid today: the shop's (the model counted them) and these
    const wages = W.crews * CREW_PEOPLE * WAGE_TOWN.shuttle + d.school.teachers * WAGE_TOWN.school + d.market.stalls * WAGE_TOWN.market;
    if (wages) book('wages', -wages);
    book('levy', (day.levy || 0) + Math.round(wages * d.levy / 100));
    d.dock.stock += day.good; d.mod.good += day.good;
    d.dock.weak += day.weak || 0; d.mod.weak += day.weak || 0;   // the hidden faults lie in the heap at the gate, unseen
    // the share of the shuttle works first (the lever), then the dock takes what it can; the rest lies at the gate
    const take = W.crews > 0 ? Math.max(0, Math.min(d.feed, d.dock.stock, WORKS_STORE - (W.store + W.queue + inTransit() + W.inHands))) : 0;
    const takeWeak = share(take, d.dock.stock, d.dock.weak);
    d.dock.stock -= take; d.dock.weak -= takeWeak; W.queue += take; W.queueWeak += takeWeak; d.mod.toWorks += take;
    const out = Math.min(d.dock.stock, d.dock.cap), outWeak = share(out, d.dock.stock, d.dock.weak);
    d.dock.stock -= out; d.dock.weak -= outWeak; d.mod.shipped += out; d.mod.weakShipped += outWeak;   // the fleet gets the rest of them: nobody tests at the dock
    d.days.push({day: day.day, made: day.good, shipped: out, stock: d.dock.stock, toWorks: take, wages});
    say(`День ${day.day}: цех дал ${day.good}${take ? ', цеху челноков ' + take : ''}, док вывез ${out}${d.dock.stock ? ', у ворот лежит ' + d.dock.stock : ''}.`);
    if (d.bonus && day.day >= d.bonus.byDay) { say('Премия губернатора за быстрый челнок не заработана: срок вышел.'); d.bonus = null; }
    if (d.goal.state === 'open' && day.day >= d.goal.byDay) {
      const rate = (out + (d.days.at(-2)?.shipped ?? out)) / 2;   // a rate, judged by two days, as in the shop
      d.goal.state = rate >= d.goal.target ? 'done' : 'failed';
      say(`Цель губернатора ${d.goal.state === 'done' ? 'выполнена' : 'не выполнена'}: флоту уходит ${rate} в сутки за два дня из ${d.goal.target}.`);
      d.events.push({type: 'goal', state: d.goal.state});
      colony.goal(d.goal.state);
    }
    colony.day();   // the harvest, a day in office, the prices; the books of the day just ended become yesterday's
  }
  // The mayor the player does not see (the player runs the shop or stands at a bench): he answers a request
  // for a new goal, and hires a dock crew when modules lie at the gate. His budget comes from the governor.
  function unseenMayor() {
    if (d.post === 'mayor') return;
    if (S.goal.asked != null && S.t - S.goal.asked >= ANSWER_H) { book('gov', grantOf('town', nextGoal(S.goal).target, S.goal.state === 'done')); grantShop(true); }
    if (d.dock.stock >= 6 && d.dock.crewAt == null && d.dock.crews < CREWS_MAX) { if (d.budget < CREW_FEE) book('gov', CREW_FEE); crew(); }
    townRules();
  }
  // ---------- the shuttle works: the hauler, the crews, the pad, the fleet ----------
  const hourOf = t => ((t % 24) + 24) % 24;
  const worksPct = () => Math.min(1, (d.works.inHull + (d.works.inHull < SHUTTLE_N ? Math.min(1, d.works.acc) : 0)) / SHUTTLE_N);
  // ---------- the hull shop: the train with metal, the hull in the jig, the transporter to the slip ----------
  const hullNote = text => { d.hulls.log.push({t: S.t, text}); if (d.hulls.log.length > 12) d.hulls.log.shift(); };
  const hullsPct = () => { const H = d.hulls; return Math.min(1, (H.work + (H.work < HULL_METAL ? Math.min(1, H.acc) : 0)) / HULL_METAL); };
  const hullsStage = () => { const p = hullsPct(); let k = 0; HSTAGES.forEach((s, i) => { if (p + 1e-9 >= s.at) k = i; }); return k; };
  // the number of the hull in the jig: the ones sent to the slip, the one on the road and the ones that wait come before it
  const hullNo = () => { const H = d.hulls; return H.sent + (H.trip && !H.trip.in ? 1 : 0) + H.ready + 1; };
  // why the hull shop stands, or '' when it works or may work
  const hullsHold = () => {
    const H = d.hulls, h = hourOf(S.t);
    if (H.work >= HULL_METAL && H.ready >= HULL_READY_MAX) return 'готовые корпуса некуда ставить';
    if (H.yard === 0 && H.work < HULL_METAL) return 'нет металла';
    if (h < WORK_FROM || h >= WORK_TO) return 'ночь, цех стоит до 06:00';
    return '';
  };
  function hullShop(dt) {
    const H = d.hulls, W = d.works, day = dayOf(S.t), dayT = 6 + (day - 1) * 24;
    // the train is ordered at the start of the day, when the yard has room for a whole one; the metal is on the rails from then on
    if (H.trainDay !== day) {
      H.trainDay = day;
      if (!H.train && METAL_YARD - H.yard >= TRAIN_CAP) {
        const t0 = dayT + TRAIN_AT - 6;
        H.train = {n: TRAIN_CAP, left: TRAIN_CAP, tc: t0 - TRAIN_RUN_H, t0, t1: t0 + TRAIN_STAY_H, t2: t0 + TRAIN_STAY_H + TRAIN_RUN_H};
        H.came += TRAIN_CAP; H.trains++;
      }
    }
    if (H.train) {
      const T = H.train;
      // the crane takes the metal off tonne by tonne while the train stands
      const moved = S.t < T.t0 ? 0 : Math.min(T.n, Math.floor(T.n * (S.t - T.t0) / (T.t1 - T.t0) + 1e-9)), k = moved - (T.n - T.left);
      if (k > 0) { T.left -= k; H.yard += k; if (T.left === 0) hullNote(`Поезд разгружен: ${T.n} т металла на складе.`); }
      if (S.t >= T.t2) H.train = null;
    }
    // the shop works the hours of the day: metal from the yard into the hull in the jig, tonne by tonne
    const h = hourOf(S.t - dt / 2), hours = h >= WORK_FROM && h < WORK_TO;
    const release = () => { if (H.work >= HULL_METAL && H.ready < HULL_READY_MAX) { H.ready++; H.made++; H.work = 0; H.acc = 0; hullNote(`Корпус № ${H.made} готов.`); } };
    H.working = false;
    if (hours) {
      release();
      if (H.work >= HULL_METAL) H.waitH += dt;
      else if (H.yard > 0) {
        H.working = true;
        H.acc += HULL_RATE / (WORK_TO - WORK_FROM) * d.powerK * dt;
        while (H.acc >= 1 && H.yard > 0 && H.work < HULL_METAL) { H.acc -= 1; H.yard--; H.work++; }
        if (H.work >= HULL_METAL) H.acc = 0; else if (H.acc >= 1) H.acc = 0.999;
        release();
      } else { H.starveH += dt; H.acc = Math.min(H.acc, 0.999); }
    }
    // the transporter: a trip is a state of the model, as the hauler's (out with a hull to the slip, back empty)
    if (H.trip && !H.trip.in && S.t >= H.trip.t1) { H.trip.in = true; W.hull = 1; H.sent++; hullNote(`Корпус № ${H.sent} на стапеле цеха челноков.`); }
    if (H.trip && S.t >= H.trip.t2) H.trip = null;
    if (!H.trip && !W.hull && H.ready > 0 && hours) { H.ready--; H.trip = {t0: S.t, t1: S.t + HULL_TRIP_H, t2: S.t + 2 * HULL_TRIP_H, in: false}; }
  }
  // metal is whole tonnes and conserved: what came by rail (and the stock of the start) is on the train, in the yard, in the jig,
  // in a finished hull that waits, on the road, on the slip, or in a shuttle that was built
  const metalLedger = () => {
    const H = d.hulls, W = d.works, l = {came: H.came, rail: H.train ? H.train.left : 0, yard: H.yard, jig: H.work, ready: H.ready * HULL_METAL,
      road: H.trip && !H.trip.in ? HULL_METAL : 0, slip: W.hull * HULL_METAL, shuttles: W.built * HULL_METAL};
    l.sum = l.rail + l.yard + l.jig + l.ready + l.road + l.slip + l.shuttles;
    return l;
  };
  function town(dt) {
    const W = d.works;
    // the hauler: a trip is a state of the model (loaded out to the works, empty back); the scene draws where it is
    // at the door of the works every module is tested before it goes to the store; one with a hidden fault goes to the cage of returns
    // the hauler stands at the door for `UNLOAD_H` and the modules leave its bed one by one, each through the test
    const T = W.trip;
    if (T && !T.in && S.t >= T.t1) {
      // (what waited in the cage of returns rides back to the shop on the empty hauler; what is returned now waits for the next trip)
      if (T.done == null) { T.done = 0; T.bad = 0; T.back0 = Math.min(W.cage, HAUL_CAP); }
      const upTo = Math.min(T.n, Math.floor(T.n * (S.t - T.t1) / UNLOAD_H + 1e-9));
      while (T.done < upTo) {
        T.done++; W.tested++; W.hauled++;
        if (share(T.done, T.n, T.weak || 0) > share(T.done - 1, T.n, T.weak || 0)) { T.bad++; W.rejected++; W.cage++; } else W.store++;
      }
    }
    if (T && !T.in && T.done === T.n) {
      const n = T.n, rej = T.bad;
      W.cage -= T.back0; T.back = T.back0; T.in = true;
      W.lastIn = {n, rej, t: S.t};
      if (rej) { W.rejLog.push({day: dayOf(S.t), n: rej, of: n}); say(`Цех челноков: входной контроль вернул ${rej} из ${n} модулей, скрытый брак.`); }
      else W.rejLog.push({day: dayOf(S.t), n: 0, of: n});
      if (W.rejLog.length > 12) W.rejLog.shift();
      d.events.push({type: 'haulIn', n, rej});
    }
    if (W.trip && S.t >= W.trip.t2) { d.dock.back += W.trip.back || 0; W.trip = null; }
    if (!W.trip && W.queue > 0) {
      const n = Math.min(W.queue, HAUL_CAP), weak = share(n, W.queue, W.queueWeak);
      W.queue -= n; W.queueWeak -= weak; W.trip = {n, weak, t0: S.t, t1: S.t + HAUL_H, tu: S.t + HAUL_H + UNLOAD_H, t2: S.t + 2 * HAUL_H + UNLOAD_H, in: false};
      d.events.push({type: 'haul', n});
    }
    // the crews: they work the hours of the day, fit one module after another into the hull, and stand when the store is empty
    const h = hourOf(S.t - dt / 2);
    W.working = false;
    hullShop(dt);
    if (W.crews > 0 && h >= WORK_FROM && h < WORK_TO && W.inHull < SHUTTLE_N) {
      if (!W.hull) { W.hullWaitH += dt; W.idleH += dt; W.acc = Math.min(W.acc, 0.999); }   // the slip is empty: the hull is on its way, or not made yet
      else if (W.store > 0) {
        W.starveH = 0; W.working = true;
        W.acc += W.crews * CREW_RATE / (WORK_TO - WORK_FROM) * d.powerK * dt;
        while (W.acc >= 1 && W.store > 0 && W.inHull < SHUTTLE_N) { W.acc -= 1; W.store--; W.inHull++; }
        if (W.inHull >= SHUTTLE_N) W.acc = 0; else if (W.acc >= 1) W.acc = 0.999;
      } else { W.starveH += dt; W.idleH += dt; W.acc = Math.min(W.acc, 0.999); }
    }
    if (W.inHull >= SHUTTLE_N && W.ready < READY_MAX) {
      W.ready++; W.built++; W.inHull = 0; W.acc = 0; W.hull = 0;   // the hull leaves the slip as a shuttle
      say(`Цех челноков: челнок ${W.built} готов и стоит на площадке, флот заберёт его в ${FLEET_H}:00.`);
      d.events.push({type: 'shuttle', n: W.built});
    }
    // the fleet comes at 18:00 and takes what stands on the pad, and pays
    if (hourOf(S.t) >= FLEET_H && W.pickDay !== dayOf(S.t)) { W.pickDay = dayOf(S.t); fleetTakes(); }
  }
  function fleetTakes() {
    const W = d.works;
    if (!W.ready) return;
    const n = W.ready;
    W.ready = 0; W.taken += n;
    book('fleet', n * SHUTTLE_PRICE);
    say(`Флот забрал челноков: ${n}, заплатил ${n * SHUTTLE_PRICE} кр.`);
    if (d.bonus) { book('bonus', d.bonus.sum); say(`Губернатор: премия ${d.bonus.sum} кр за быстрый челнок.`); d.bonus = null; }
    d.events.push({type: 'fleet', n});
  }
  // The mayor the player does not see keeps the town by a simple rule, once a day: the fleet first; what the dock
  // cannot take goes to the shuttle works; a teacher for a crowd of newcomers, a stall for discontent; the cap on
  // overtime when people leave; the levy when the budget is thin.
  function townRules() {
    const day = dayOf(S.t), W = d.works;
    if (d.rulesDay === day) return;
    d.rulesDay = day;
    const rich = d.budget >= 2500;
    if (d.post === 'deputy') { townPolicies(); return; }   // the nodes are the deputy's now
    if (rich && d.dock.stock >= 12 && day >= 2 && pool().length >= CREW_PEOPLE) { setShCrews(Math.max(1, W.crews), true); setFeed(worksNeed(), true); }
    else if (d.feed > 0 && d.dock.stock < 3 && d.goal.state === 'open' && (d.days.at(-1)?.shipped ?? 0) < d.goal.target) setFeed(0, true);
    if (newcomers() >= 3 && d.school.teachers < 1 && d.budget >= 2000 && pool().length >= 1) setTeachers(1, true);
    if (avg('mood') > 0.35 && d.market.stalls < 2 && d.budget >= 2000 && pool().length >= 1) setStalls(d.market.stalls + 1, true);
    townPolicies();
  }
  function townPolicies() {
    if (S.quits >= 4 && d.cap > 0) setCap(0, true); else if (S.quits >= 2 && d.cap > 2) setCap(2, true);
    if (d.budget < 1500 && d.levy === 0) setLevy(5, true); else if (d.budget > 5000 && d.levy > 0) setLevy(0, true);
  }
  // modules are whole and conserved: what the shop made good is somewhere here (`back`: in the cage of returns; `hands`: carried by a hand)
  const ledger = () => {
    const W = d.works, l = {good: d.mod.good, shipped: d.mod.shipped, gate: d.dock.stock, pallet: W.queue, road: inTransit(), store: W.store, hull: W.inHull, built: W.built * SHUTTLE_N, back: W.rejected, hands: W.inHands,
      // the returns, place by place: in the cage of the works, on the hauler going back, at the gate of the shop (their sum is `back`)
      cage: W.cage, backRoad: W.trip && W.trip.in ? W.trip.back || 0 : 0, backGate: d.dock.back};
    l.sum = l.shipped + l.gate + l.pallet + l.road + l.store + l.hull + l.built + l.back + l.hands;
    return l;
  };
  // the same for the hidden faults: every one the shop made is at the gate, on the way, returned by the works, or gone to the fleet
  const weakLedger = () => {
    const W = d.works, l = {made: d.mod.weak, gate: d.dock.weak, pallet: W.queueWeak, road: W.trip && !W.trip.in ? (W.trip.weak || 0) - (W.trip.bad || 0) : 0, back: W.rejected, fleet: d.mod.weakShipped};
    l.sum = l.gate + l.pallet + l.road + l.back + l.fleet;
    return l;
  };
  // ---------- the shuttle in work: its stage, when it will be done, and a hand that helps ----------
  const worksStage = () => { const p = worksPct(); let k = 0; STAGES.forEach((s, i) => { if (p + 1e-9 >= s.at) k = i; }); return k; };
  // why the crews stand, or '' when they work or may work: no crews, the pad is full, no modules, the night
  const worksHold = () => {
    const W = d.works, h = hourOf(S.t);
    if (W.crews === 0) return 'бригад нет';
    if (!W.hull) return d.hulls.trip && !d.hulls.trip.in ? 'корпус везут из цеха корпусов' : 'нет корпуса';
    if (W.inHull >= SHUTTLE_N) return 'готов, площадка занята';
    if (W.store === 0) return 'нет модулей';
    if (h < WORK_FROM || h >= WORK_TO) return 'ночь, цех стоит до 06:00';
    return '';
  };
  // the hour the shuttle in work is done if modules keep coming, counted in the working hours of the works; null with no crews
  function worksEta() {
    const W = d.works;
    if (W.crews === 0 || W.inHull >= SHUTTLE_N || !W.hull) return null;
    let left = (SHUTTLE_N - W.inHull - Math.min(1, W.acc)) / (W.crews * CREW_RATE / (WORK_TO - WORK_FROM)), t = S.t;
    for (let i = 0; i < 24 * 30 && left > 1e-9; i++) {
      const h = hourOf(t), next = Math.floor(t) + 1;
      const span = next - t;
      if (h >= WORK_FROM && h < WORK_TO) { const use = Math.min(span, left); left -= use; t += use; } else t = next;
    }
    return t;
  }
  // A hand takes a module from the store of the works, carries it and fits it into the hull, or puts it back. The
  // count is the one the crews keep: the store, the hull; between them the module is in the hand (`inHands`).
  function handTake() {
    const W = d.works;
    if (W.inHands || W.store < 1 || W.inHull >= SHUTTLE_N || !W.hull) return false;
    W.store--; W.inHands = 1;
    return true;
  }
  function handFit() {
    const W = d.works;
    if (!W.inHands || W.inHull >= SHUTTLE_N || !W.hull) return false;
    W.inHands = 0; W.inHull++; W.byHand++;
    d.events.push({type: 'handFit', n: W.inHull});
    return true;
  }
  function handBack() {
    const W = d.works;
    if (!W.inHands || W.store >= WORKS_STORE) return false;
    W.inHands = 0; W.store++;
    return true;
  }
  function tick() {
    if (d.dock.crewAt != null && S.t >= d.dock.crewAt) {
      d.dock.crewAt = null; d.dock.crew = true; d.dock.crews++; d.dock.cap += CREW_CAP;
      say(`${NTH[d.dock.crews]} бригада дока вышла: док вывозит ${d.dock.cap} в сутки.`);
    }
    if (d.goal.asked != null && S.t - d.goal.asked >= ANSWER_H) grantTown();
    unseenMayor();
    while (d.seenDays < S.days.length) dayTurn(S.days[d.seenDays++]);
    const dt = Math.max(0, S.t - d.tPrev);
    town(dt); d.tPrev = S.t;
    colony.step(dt);
    if (dayOf(S.t) >= d.market.boycott && d.market.boycott) { d.market.boycott = 0; applyRest(); }
    if (d.next && S.t >= d.next.at) handover();
    manage();
    alarms();
  }
  function advance(dh) {
    let left = dh;
    while (left > 1e-9) {
      const step = Math.min(left, 0.25);
      shop.advance(step);
      left -= step;
      tick();
    }
  }

  // The bench puts the player in the mayor's chair. Only before the shop's goal is decided: after that the
  // shop already runs on the player's own decisions as its manager.
  function setPost(post, o = {}) {
    if (d.post !== 'shop' || (post !== 'mayor' && post !== 'worker')) return false;
    if (!S.cards.some(c => c.id === 'goal' && c.state === 'open')) return false;
    if (post === 'worker') {
      // The player is a new pair of hands at a bench. The shop is run by one of the three; the mayor is not seen.
      const boss = cand.find(c => c.style === (o.boss || 'push')) || cand[0];
      d.post = 'worker';
      shop.toOffice(boss.id); shop.hire(1);
      d.chair = boss.id; d.took = S.t; d.fresh = true;
      d.me = shop.join('Вы', 'A').id;
      say(`Вы — рабочий сборочного цеха, смена A. Цех ведёт ${person(boss.id).name}.`);
      return true;
    }
    d.post = 'mayor';
    shop.withdrawGoal();
    d.goal.state = 'open';
    d.seenDays = S.days.length;
    card(govCard());
    card(chairCard());
    say('Вы — мэр поселения. Цель прислал губернатор, из столицы.');
    return true;
  }

  // ---------- the story of the bench (`story.mjs`): one body, one post after another ----------
  // Миша, 16.12.2026: «начинаем за рабочего и поднимаемся до мэра». The player starts at a bench (post 'worker') and is
  // moved up while the town goes on: to the shop office, to the deputy of the mayor, to the mayor. Bench only, a proposal:
  // which of these steps is a grade and which a position in the game is not decided. Every person stays a person of the
  // model (ADR 0004): the one who held the post goes back to his bench, or to the capital (the mayor, whom nobody sees).
  // Returns '' when the post changed, or why it did not.
  function promote(post) {
    const me = person(d.me);
    if (post === 'shop' && d.post === 'worker') {
      if (!me) return 'нет рабочего';
      if (me.state === 'clinic') return 'вы на больничном';
      if (me.state !== 'staff') return 'вы не в штате цеха';
      const old = d.chair;
      shop.toOffice(me.id);
      if (old) shop.toFloor(old);   // the bench you leave needs hands: the manager over you goes back to his
      d.chair = null; d.next = null; d.fresh = false; d.post = 'shop';
      // the shop's standing goal comes to the new manager with its card: how to reach it is his to choose now
      const g = S.goal, day = dayOf(S.t);
      shop.setGoal({from: 'Мэр поселения', now: S.days.at(-1)?.good ?? g.now, target: g.state === 'done' ? g.target + GOAL_STEP : g.target, byDay: day + GOAL_DAYS - 1, n: g.n || 1});
      say(`Начальник цеха — вы.${old ? ` ${person(old).name} возвращается к станку.` : ''}`);
      d.events.push({type: 'post', post});
      return '';
    }
    if (post === 'deputy' && d.post === 'shop') {
      if (me) { me.state = 'town'; me.job = 'hall'; me.duty = false; me.bench = -1; }   // from the shop office to the town hall
      d.post = 'deputy'; d.chair = null; d.next = null;
      card(chairCard());
      say('Вы — заместитель мэра по хозяйству поселения. Цех без начальника, пока вы не назначите преемника.');
      d.events.push({type: 'post', post});
      return '';
    }
    if (post === 'mayor' && d.post === 'deputy') {
      // the mayor before you goes to the capital; the governor sends his goal to you
      const day = dayOf(S.t), last = d.days.slice(-2), now = last.length ? Math.round(last.reduce((a, x) => a + x.shipped, 0) / last.length) : d.goal.now;
      Object.assign(d.goal, {now, target: Math.max(d.goal.target, Math.ceil((now + GOAL_STEP) / GOAL_STEP) * GOAL_STEP), byDay: day + GOAL_DAYS, state: 'open', asked: null});
      d.post = 'mayor'; d.seenDays = S.days.length; d.quitsSeen = S.quits;
      d.cards = d.cards.filter(c => c.id !== 'gov');
      card(govCard());
      say('Вы — мэр поселения. Губернатор прислал цель.');
      d.events.push({type: 'post', post});
      return '';
    }
    return 'так не повышают';
  }

  // bench only, for the menu of the debug: the doors the day uses, opened now. Metal comes by its train (a named source),
  // the fleet takes and pays as at 18:00: nothing appears or goes outside the books.
  const debug = {
    train() {
      const H = d.hulls;
      if (H.train) return 'Поезд уже идёт или стоит у склада.';
      if (METAL_YARD - H.yard < TRAIN_CAP) return 'На складе металла нет места под целый состав.';
      const t0 = S.t + TRAIN_RUN_H;
      H.train = {n: TRAIN_CAP, left: TRAIN_CAP, tc: S.t, t0, t1: t0 + TRAIN_STAY_H, t2: t0 + TRAIN_STAY_H + TRAIN_RUN_H};
      H.came += TRAIN_CAP; H.trains++;
      say(`Поезд с металлом вызван: ${TRAIN_CAP} т, будет у склада через час.`);
      return '';
    },
    fleet() { if (!d.works.ready) return 'На площадке нет готового челнока.'; fleetTakes(); return ''; },
  };

  return {
    shop, d, cand, promote, debug, colony,
    setPolicy: colony.setPolicy, edict: colony.edict, trade: colony.trade, build: colony.build,
    advance, decide, appoint, setPost, setMedics, requestGoal,
    setFeed, setShCrews, setTeachers, setStalls, setCap, setLevy, buyMeal, ledger, weakLedger, worksPct, worksNeed, worksStage, worksHold, worksEta, handTake, handFit, handBack, pool, newcomers,
    metalLedger, hullsPct, hullsStage, hullsHold, hullNo,
    staffOf: job => jobOf(job),
    setLever: (k, v) => LEVERS_T[k] ? LEVERS_T[k](v) : false,
    hireCrew: () => d.post === 'mayor' && crew(),
    openCards: () => d.post === 'mayor' ? d.cards.filter(c => c.state === 'open') : d.post === 'deputy' ? d.cards.filter(c => c.state === 'open' && DEPUTY_CARDS.includes(c.kind)) : [],
    drain() { const e = d.events; d.events = []; return e; },
    seat: id => id === d.chair ? 'chair' : d.next && d.next.id === id ? 'next' : 'bench',
    avg,
    free: () => S.people.filter(p => p.state === 'pool').length,
  };
}
