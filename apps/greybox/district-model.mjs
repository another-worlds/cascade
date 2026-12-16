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
// STAND-IN FOR THE CORE, as the shop model (ADR 0001). The dock, the clinic and the budget are single
// numbers here, not people; the governor is only the sender of the goal. Who gets the mayor's chair in the
// game (a grade or a post) is not decided: on the bench it is a button.
import { createShop, dayOf } from './manager-model.mjs';

export const DOCK_CAP = 30, CREW_CAP = 15, CREW_FEE = 1500, CREW_H = 48, PAY_FEE = 600, HANDOVER_H = 1, THINK_H = 1;
export const CANDIDATES = [
  {name: 'Геннадий Климов', style: 'push', pros: 'Двадцать лет у станка, план даёт всегда', cons: 'О плохом докладывать не привык'},
  {name: 'Ольга Ким', style: 'care', pros: 'Знает всех по имени, люди за неё', cons: 'Спешить не станет'},
  {name: 'Руслан Ахмедов', style: 'smart', pros: 'Ведёт тетрадь по каждому станку', cons: 'Попросит и денег, и людей'},
];
// how each style answers the cards of the shop; 'ask' sends the question up to the mayor
const POLICY = {
  push: {goal: r8 => r8 ? 'hire' : 'overtime', tired: 'hold', pay: 'refuse', back: 'later', weak: 'release'},
  care: {goal: () => 'hire', tired: 'back', pay: 'ask', back: 'yes', weak: 'keep'},
  smart: {goal: r8 => r8 ? 'hire' : 'both', tired: 'rest', pay: 'ask', back: 'yes', weak: 'keep'},
};
const TOLD = {overtime: 'две смены по 12 часов', hire: 'найм, третья смена', both: 'найм и две смены по 12 часов',
  back: 'вернул три смены по 8 часов', rest: 'дал выходной самым уставшим', yes: 'вернул три смены по 8 часов',
  keep: 'оставил слабого новичка учиться'};

export function createDistrict(seed = 7) {
  const shop = createShop(seed);
  const S = shop.s;
  const d = {
    post: 'shop', budget: 6000,
    dock: {cap: DOCK_CAP, stock: 0, crewAt: null, crew: false},
    goal: {from: 'Губернатор', what: 'модулей в сутки флоту', now: 24, target: 36, byDay: 7, state: 'none'},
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
    text: `Флоту нужно ${d.goal.target} модулей в сутки к ${d.goal.byDay}-му дню. Поселение отгружает ${d.goal.now}. Док вывозит не больше ${DOCK_CAP}.`,
    options: [
      {key: 'push', label: 'Спустить цель цеху', pros: 'Сразу и даром: как добиться, решит начальник цеха', cons: `Док вывозит ${DOCK_CAP}: лишнее ляжет у ворот цеха`},
      {key: 'dock', label: 'Вторая бригада дока', pros: `Док вывозит ${DOCK_CAP + CREW_CAP} в сутки, надолго`, cons: `${CREW_FEE} кр, выйдет через 2 дня; цех остаётся на ${d.goal.now}`},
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
    if (S.goal.state !== 'none') { say('Цель цеху уже спущена.'); return; }
    shop.setGoal({from: 'Мэр поселения', now: d.goal.now, target: d.goal.target, byDay: d.goal.byDay});
    say(`Цель спущена цеху: ${d.goal.target} в сутки к ${d.goal.byDay}-му дню.`);
  }
  function crew() {
    if (d.dock.crew || d.dock.crewAt != null) return;
    d.budget -= CREW_FEE;
    d.dock.crewAt = S.t + CREW_H;
    say(`Вторая бригада дока: −${CREW_FEE} кр, выйдет через двое суток.`);
  }
  function rule8() {
    if (d.rule8) return;
    d.rule8 = true;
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
    if (d.post !== 'mayor' || !d.chair) return;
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
      if (key === 'ask') {
        card({id: 'payask-' + c.id, kind: 'payask', from: `${person(d.chair).name}, начальник цеха`, title: 'Цех просит доплату',
          text: `Недовольство в цеху ${pct(avg('mood'))}. Доплата за тяжёлые смены — ${PAY_FEE} кр из бюджета поселения.`,
          options: [{key: 'give', label: `Дать ${PAY_FEE} кр`, pros: 'Недовольство в цеху спадёт', cons: `−${PAY_FEE} кр из бюджета поселения`},
            {key: 'refuse', label: 'Отказать', pros: 'Бюджет цел', cons: 'Недовольство растёт, кто-то может уйти'}]});
        continue;
      }
      if (!shop.decide(c.id, key)) continue;
      // the mayor hears of the way chosen for the goal from anyone; of the rest only from those who report
      if (c.kind === 'goal' || (style !== 'push' && TOLD[key])) say(`${who}: ${TOLD[key]}.`);
    }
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
    if (d.chair && !d.rule8 && S.regime === '2x12' && avg('fatigue') > 0.5 && ago('alarm') > 1) card({id: 'alarm-f' + dayOf(S.t), kind: 'alarm',
      from: 'Медпункт', title: 'Из цеха идут с жалобами',
      text: `Средняя усталость в сборочном цеху ${pct(avg('fatigue'))}. ${boss} держит смены по 12 часов.`, options: ALARM});
    if (d.dock.stock >= 6 && !d.dock.crew && d.dock.crewAt == null && ago('dockfull') > 1) card({id: 'dockfull-' + dayOf(S.t), kind: 'dockfull',
      from: 'Док', title: 'Модули лежат у ворот цеха', text: `Док вывозит ${d.dock.cap} в сутки, у ворот скопилось ${d.dock.stock}.`,
      options: [{key: 'crew', label: 'Вторая бригада дока', pros: `Док вывозит ${DOCK_CAP + CREW_CAP} в сутки`, cons: `${CREW_FEE} кр, выйдет через 2 дня`},
        {key: 'wait', label: 'Пусть лежат', pros: 'Бюджет цел', cons: 'Флот получает не больше прежнего'}]});
  }

  // ---------- the day of the district: the dock takes what the shop made ----------
  function dayTurn(day) {
    if (d.post !== 'mayor') return;
    d.dock.stock += day.good;
    const out = Math.min(d.dock.stock, d.dock.cap);
    d.dock.stock -= out;
    d.days.push({day: day.day, made: day.good, shipped: out, stock: d.dock.stock});
    say(`День ${day.day}: цех дал ${day.good}, док вывез ${out}${d.dock.stock ? ', у ворот лежит ' + d.dock.stock : ''}.`);
    if (d.goal.state === 'open' && day.day >= d.goal.byDay) {
      d.goal.state = out >= d.goal.target ? 'done' : 'failed';
      say(d.goal.state === 'done' ? `Цель губернатора выполнена: флоту ушло ${out} из ${d.goal.target}.` : `Цель губернатора не выполнена: флоту ушло ${out} из ${d.goal.target}.`);
      d.events.push({type: 'goal', state: d.goal.state});
    }
  }
  function tick() {
    if (d.dock.crewAt != null && S.t >= d.dock.crewAt) {
      d.dock.crewAt = null; d.dock.crew = true; d.dock.cap += CREW_CAP;
      say(`Вторая бригада дока вышла: док вывозит ${d.dock.cap} в сутки.`);
    }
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
  function setPost(post) {
    if (post !== 'mayor' || d.post === 'mayor') return false;
    if (!S.cards.some(c => c.id === 'goal' && c.state === 'open')) return false;
    d.post = 'mayor';
    shop.withdrawGoal();
    d.goal.state = 'open';
    d.seenDays = S.days.length;
    card(govCard());
    card(chairCard());
    say('Вы — мэр поселения. Цель прислал губернатор, из города на горизонте.');
    return true;
  }

  return {
    shop, d, cand,
    advance, decide, appoint, setPost,
    openCards: () => d.post === 'mayor' ? d.cards.filter(c => c.state === 'open') : [],
    drain() { const e = d.events; d.events = []; return e; },
    seat: id => id === d.chair ? 'chair' : d.next && d.next.id === id ? 'next' : 'bench',
    avg,
    free: () => S.people.filter(p => p.state === 'pool').length,
  };
}
