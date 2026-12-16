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
// STAND-IN FOR THE CORE, as the shop model (ADR 0001). The dock, the clinic and the budget are single
// numbers here, not people; the governor is only the sender of the goal. Who gets the mayor's chair in the
// game (a grade or a post) is not decided: on the bench it is a button.
import { createShop, dayOf, LEVERS } from './manager-model.mjs';

export const DOCK_CAP = 30, CREW_CAP = 15, CREW_FEE = 1500, CREW_H = 48, PAY_FEE = 600, HANDOVER_H = 1, THINK_H = 1;
export const CREWS_MAX = 3, MEDICS_MAX = 3, MEDIC_FEE = 80, HEAL_K = [1, 0.6, 0.4];   // a medic more: the injured are back sooner
export const ANSWER_H = 2;                           // hours the post above takes to answer a request for a new goal
export const GOAL_STEP = 6, GOAL_DAYS = 6;           // a new goal: six modules a day more, due on the sixth day after today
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
  push: {goal: r8 => r8 ? 'hire' : 'overtime', tired: 'hold', pay: 'refuse', back: 'later', weak: 'release', stock: 'more'},
  care: {goal: () => 'hire', tired: 'back', pay: 'ask', back: 'yes', weak: 'keep', stock: 'more'},
  smart: {goal: r8 => r8 ? 'hire' : 'both', tired: 'rest', pay: 'ask', back: 'yes', weak: 'keep', stock: 'more'},
};
const TOLD = {overtime: 'две смены по 12 часов', hire: 'найм, третья смена', both: 'найм и две смены по 12 часов',
  back: 'вернул три смены по 8 часов', rest: 'дал выходной самым уставшим', yes: 'вернул три смены по 8 часов',
  keep: 'оставил слабого новичка учиться', more: 'заказал больше корпусов'};

export function createDistrict(seed = 7) {
  const shop = createShop(seed);
  const S = shop.s;
  const d = {
    post: 'shop', budget: 6000,
    dock: {cap: DOCK_CAP, stock: 0, crewAt: null, crew: false, crews: 1},
    clinic: {medics: 1},
    goal: {from: 'Губернатор', what: 'модулей в сутки флоту', now: 24, target: 36, byDay: 7, state: 'none', n: 1, asked: null},
    chair: null, next: null, took: 0, fresh: false, mentored: false, rule8: false,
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
    title: d.chair ? `Кто поведёт цех вместо ${person(d.chair).name}` : 'Ваше кресло в цеху пусто',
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
    shop.setGoal({from: 'Мэр поселения', now: d.goal.now, target: d.goal.target, byDay: d.goal.byDay, n: d.goal.n}, {plain: again});
    say(`Цель спущена цеху: ${d.goal.target} в сутки к ${d.goal.byDay}-му дню.`);
  }
  const NTH = ['', 'Первая', 'Вторая', 'Третья'];
  function crew() {
    if (d.dock.crews >= CREWS_MAX || d.dock.crewAt != null) return false;
    d.budget -= CREW_FEE;
    d.dock.crewAt = S.t + CREW_H;
    say(`${NTH[d.dock.crews + 1]} бригада дока: −${CREW_FEE} кр, выйдет через двое суток.`);
    return true;
  }
  // the levers of the mayor: a crew more at the dock (above), a medic more or less at the clinic
  function setMedics(n) {
    n = Math.max(1, Math.min(MEDICS_MAX, Math.round(n)));
    if (d.post !== 'mayor' || n === d.clinic.medics) return false;
    d.clinic.medics = n; S.healK = HEAL_K[n - 1];
    say(`Медпункт: медиков ${n}${n > 1 ? ', ' + (n - 1) * MEDIC_FEE + ' кр в сутки' : ''}. Травмированные вернутся ${n > 1 ? 'быстрее' : 'как прежде'}.`);
    d.events.push({type: 'lever', k: 'medics'});
    return true;
  }
  // ---------- a new goal with a new budget: the post above answers a request ----------
  const nextGoal = g => ({target: g.state === 'done' ? g.target + GOAL_STEP : g.target, byDay: dayOf(S.t) + GOAL_DAYS, n: g.state === 'done' ? g.n + 1 : g.n});
  // to the shop, from the settlement's budget
  function grantShop(up) {
    const done = S.goal.state === 'done', g = nextGoal(S.goal);
    if (!up) g.target = S.goal.target;
    const grant = grantOf('shop', g.target, done && up);
    d.budget -= grant;
    shop.setGoal({from: 'Мэр поселения', now: S.days.at(-1)?.good ?? S.goal.now, ...g}, {grant, plain: true});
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
    d.budget += grant;
    say(`Губернатор: новая цель ${d.goal.target} в сутки флоту к ${d.goal.byDay}-му дню, бюджет +${grant} кр.`);
    d.cards = d.cards.filter(c => c.id !== 'gov');
    card(govCard());
  }
  function rule8() {
    if (d.rule8) return;
    d.rule8 = true; S.overMax = 0;
    force('Правило поселения: смены не длиннее 8 часов');
    shop.setRegime('3x8', 'Правило поселения: снова три смены по 8 часов');
    say('Правило поселения: смены не длиннее 8 часов.');
  }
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
      if (key === 'give') { d.budget -= PAY_FEE; S.fund += PAY_FEE; if (c) shop.decide(c.id, 'pay'); say(`Доплата цеху: −${PAY_FEE} кр из бюджета поселения.`); }
      else { if (c) shop.decide(c.id, 'refuse'); say('В доплате цеху отказано.'); }
    },
    alarm(key) {
      if (key === 'rule8') rule8();
      else if (key === 'replace') card(chairCard());
      else say('Мэр не вмешивается: начальнику цеха виднее.');
    },
    dockfull(key) { if (key === 'crew') crew(); else say('Модули у ворот цеха пока лежат.'); },
    newgoal(key) { grantShop(key === 'up'); },
  };
  function decide(id, key) {
    if (d.post !== 'mayor') return false;
    const c = d.cards.find(x => x.id === id && x.state === 'open');
    if (!c || !c.options.some(o => o.key === key)) return false;
    c.state = 'done'; c.chosen = key; c.doneAt = S.t;
    EFFECT[c.kind](key);
    d.events.push({type: 'decided', id, key});
    return true;
  }

  // ---------- the chair of the shop manager ----------
  // The order is given now; the person takes over in an hour (a hand on the table changes the plan, people do it).
  function appoint(id) {
    if (d.post !== 'mayor' || !cand.some(c => c.id === id) || id === d.chair || (d.next && d.next.id === id)) return false;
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
        d.budget -= PAY_FEE; S.fund += PAY_FEE; shop.decide(c.id, 'pay');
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
  }

  // ---------- the day of the district: the dock takes what the shop made ----------
  function dayTurn(day) {
    if (d.clinic.medics > 1) d.budget -= (d.clinic.medics - 1) * MEDIC_FEE;
    d.dock.stock += day.good;
    const out = Math.min(d.dock.stock, d.dock.cap);
    d.dock.stock -= out;
    d.days.push({day: day.day, made: day.good, shipped: out, stock: d.dock.stock});
    say(`День ${day.day}: цех дал ${day.good}, док вывез ${out}${d.dock.stock ? ', у ворот лежит ' + d.dock.stock : ''}.`);
    if (d.goal.state === 'open' && day.day >= d.goal.byDay) {
      const rate = (out + (d.days.at(-2)?.shipped ?? out)) / 2;   // a rate, judged by two days, as in the shop
      d.goal.state = rate >= d.goal.target ? 'done' : 'failed';
      say(`Цель губернатора ${d.goal.state === 'done' ? 'выполнена' : 'не выполнена'}: флоту уходит ${rate} в сутки за два дня из ${d.goal.target}.`);
      d.events.push({type: 'goal', state: d.goal.state});
    }
  }
  // The mayor the player does not see (the player runs the shop or stands at a bench): he answers a request
  // for a new goal, and hires a dock crew when modules lie at the gate. His budget comes from the governor.
  function unseenMayor() {
    if (d.post === 'mayor') return;
    if (S.goal.asked != null && S.t - S.goal.asked >= ANSWER_H) { d.budget += grantOf('town', nextGoal(S.goal).target, S.goal.state === 'done'); grantShop(true); }
    if (d.dock.stock >= 6 && d.dock.crewAt == null && d.dock.crews < CREWS_MAX) { if (d.budget < CREW_FEE) d.budget += CREW_FEE; crew(); }
  }
  function tick() {
    if (d.dock.crewAt != null && S.t >= d.dock.crewAt) {
      d.dock.crewAt = null; d.dock.crew = true; d.dock.crews++; d.dock.cap += CREW_CAP;
      say(`${NTH[d.dock.crews]} бригада дока вышла: док вывозит ${d.dock.cap} в сутки.`);
    }
    if (d.goal.asked != null && S.t - d.goal.asked >= ANSWER_H) grantTown();
    unseenMayor();
    while (d.seenDays < S.days.length) dayTurn(S.days[d.seenDays++]);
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

  return {
    shop, d, cand,
    advance, decide, appoint, setPost, setMedics, requestGoal,
    hireCrew: () => d.post === 'mayor' && crew(),
    openCards: () => d.post === 'mayor' ? d.cards.filter(c => c.state === 'open') : [],
    drain() { const e = d.events; d.events = []; return e; },
    seat: id => id === d.chair ? 'chair' : d.next && d.next.id === id ? 'next' : 'bench',
    avg,
    free: () => S.people.filter(p => p.state === 'pool').length,
  };
}
