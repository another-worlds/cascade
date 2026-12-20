// The story of the bench «Пропуск» (Миша, 16.12.2026; the acts and the words are a proposal of Claude). The player
// starts at a bench of the assembly shop and rises post by post to the mayor; each post teaches what it holds: the
// module in the hands (the worker), the people and the resources of one shop (its manager), every node of the
// settlement (the deputy of the mayor), the goal of the governor (the mayor). The settlement is closed: the tram to the
// city goes only with a pass of the town hall, and the pass is given to the mayor when the governor calls him to the
// capital. So the last act is the road: the tram to the hub at the edge of the city, the ship to the capital, the apron
// of Hangar Т-3.
//
// A stand-in in JS, like the models of the bench (ADR 0001: the world lives in the core; this is a layer of the bench
// over its models, not a world). The story reads the facts the scene gives it (`facts`) and the events of the models
// (`event`); it changes the world only through the model's own door (`promote`), the same one a check can use. Which
// step is a grade and which a position in the game is not decided: here they are steps of a story.
//
// Every step is a fact of the world, not a button: the hands made two modules; the body stood in the hall of the clinic;
// the fleet took a shuttle. A step once done stays done. The acts follow one another; the steps of an act are a list
// that can be done in any order.

const any = (...xs) => xs.some(Boolean);
// why the player climbs at all
export const PREMISE = 'Поселение закрытое: выезд только по пропуску мэрии. Вам нужно в столицу, на перрон Ангара Т-3. Пропуск дают одному мэру — когда губернатор зовёт его в столицу.';

export const ACTS = [
  {id: 'worker', post: 'worker', title: 'Рабочий', sub: 'как устроен модуль',
    intro: PREMISE + ' Начните с низу: у станка.',
    steps: [
      {id: 'clock', text: 'Отметьтесь у ворот цеха: считыватель на столбике, E', done: f => f.clocked},
      {id: 'mod1', text: 'Соберите модуль СМ-4 своими руками и сдайте его кнопкой «Тест»', done: f => f.handed >= 1},
      {id: 'mod2', text: 'Соберите и сдайте второй модуль', done: f => f.handed >= 2},
      {id: 'pay', text: 'Визор (V), вкладка «Моя смена»: сколько вы заработали', done: (f, s) => s.seen.me},
    ],
    next: {post: 'shop', say: 'Мэр: «Вы знаете модуль руками. Принимайте цех». Прежний начальник возвращается к станку.',
      wait: f => f.benchBusy ? 'доделайте модуль на верстаке: бросить его нельзя' : ''}},
  {id: 'shop', post: 'shop', title: 'Начальник цеха', sub: 'как устроены люди',
    intro: 'Теперь цех ваш: люди, смены, сырьё и цель от мэра.',
    steps: [
      {id: 'office', text: 'Поднимитесь в кабинет над цехом: лестница у восточной стены', done: (f, s) => s.seen.office},
      {id: 'way', text: 'На пюпитре у стола выберите, как цех пойдёт к цели', done: (f, s) => s.did.way},
      {id: 'lever', text: 'На пульте слева от стола поставьте темп, переработку или заказ сырья', done: (f, s) => s.did.shopLever},
      {id: 'plan', text: 'На голостоле переставьте человека в другую смену: фигурку — в другой сектор', done: (f, s) => s.did.plan},
      {id: 'goal', text: f => `Выполните цель цеха: ${f.shopGoal.target} модулей в сутки к ${f.shopGoal.byDay}-му дню`, done: f => f.shopGoal.state === 'done',
        hint: f => f.shopGoal.state === 'failed' ? (f.shopGoal.asked != null ? 'мэр отвечает на запрос' : 'не выполнена: попросите у мэра ещё попытку — кнопка под рычагами') : ''},
    ],
    next: {post: 'deputy', say: 'Мэр: «Цех идёт. Мне нужен заместитель по хозяйству поселения — вы». Цех ждёт преемника.'}},
  {id: 'deputy', post: 'deputy', title: 'Заместитель мэра', sub: 'как устроено поселение',
    intro: 'Заместитель работает на ногах: обходит узлы поселения. Рычаги узлов и их карточки — в визоре, вкладка «Поселение».',
    steps: [
      {id: 'heir', text: 'Назначьте, кто поведёт цех после вас: визор (V), вкладка «Поселение»', done: (f, s) => s.did.appoint},
      {id: 'clinic', text: 'Медпункт: дойдите до него и решите, сколько в нём медиков', done: (f, s) => s.seen.clinic && any(s.did.medics, f.free === 0 && f.medics === 1),
        hint: (f, s) => !s.seen.clinic ? 'медпункт — через проспект от биржи труда' : 'рычаг «Медики» в визоре'},
      {id: 'school', text: 'Учебный центр: дойдите и решите, сколько в нём преподавателей', done: (f, s) => s.seen.school && s.did.teachers,
        hint: (f, s) => !s.seen.school ? 'учебный центр — в городке к востоку от завода' : 'рычаг «Преподаватели» в визоре'},
      {id: 'market', text: 'Торговый ряд и столовая: дойдите и решите, сколько лотков', done: (f, s) => s.seen.market && s.did.stalls,
        hint: (f, s) => !s.seen.market ? 'торговый ряд — в северо-восточном углу городка' : 'рычаг «Торговые лотки» в визоре'},
      {id: 'hulls', text: 'Цех корпусов флота: зайдите и посмотрите, откуда берётся корпус', done: (f, s) => s.seen.hulls},
      {id: 'works', text: 'Цех челноков: зайдите в зал и решите, сколько ему модулей или бригад', done: (f, s) => s.seen.works && any(s.did.feed, s.did.shcrews),
        hint: (f, s) => !s.seen.works ? 'зал цеха челноков — к северу от площадки' : 'рычаги «Модули челнокам», «Бригады челноков» в визоре'},
      {id: 'dock', text: 'Док: посмотрите, как модули уходят флоту', done: (f, s) => s.seen.dock},
      {id: 'shuttle', text: 'Флот забирает челнок, пока вы заместитель', done: (f, s) => f.taken > s.base.taken,
        hint: f => f.ready ? 'готовый челнок стоит на площадке: флот заберёт его в 18:00' : ''},
    ],
    next: {post: 'mayor', say: 'Губернатор: «Мэр отозван в столицу. Мэр поселения теперь вы».'}},
  {id: 'mayor', post: 'mayor', title: 'Мэр', sub: 'цель губернатора',
    intro: 'Мэр отвечает губернатору за всё поселение. Кабинет мэра — на вершине мэрии.',
    steps: [
      {id: 'tower', text: 'Поднимитесь в кабинет мэра: лифт в мэрии, верхний этаж', done: (f, s) => s.seen.tower},
      {id: 'gov', text: 'Примите цель губернатора: карточка на пюпитре у стола', done: (f, s) => s.did.gov},
      {id: 'goal', text: f => `Выполните цель губернатора: ${f.govGoal.target} модулей в сутки флоту к ${f.govGoal.byDay}-му дню`, done: f => f.govGoal.state === 'done',
        hint: f => f.govGoal.state === 'failed' ? (f.govGoal.asked != null ? 'губернатор отвечает на запрос' : 'не выполнена: запросите у губернатора новую цель — кнопка под рычагами') : ''},
    ],
    next: {pass: true, say: 'Губернатор: «Жду вас в столице с докладом». Пропуск на выезд выписан: трамвай теперь вас повезёт.'}},
  {id: 'road', post: null, title: 'Дорога', sub: 'из поселения в столицу',
    intro: 'Пропуск у вас. Остановка трамвая — в конце проспекта, к югу от мэрии.',
    steps: [
      {id: 'tram', text: 'Трамваем до пересадочного узла у края города', done: (f, s) => s.seen.hub},
      {id: 'ship', text: 'Кораблём в столицу: космопорт, перрон Ангара Т-3', done: (f, s) => s.seen.apron},
    ],
    next: {end: true, say: 'Вы в столице, на перроне Ангара Т-3. Сюжет стенда пройден: от станка до столицы.'}},
];
// the places a step may ask the body to come to (the scene says where the body is)
export const PLACES = ['office', 'tower', 'works', 'hulls', 'school', 'market', 'clinic', 'dock', 'hub', 'apron'];
// what the events of the models count as the player's doing, by the act it happens in
const DOES = {
  shop: [['shop', 'decided', e => e.id === 'goal' && e.key, 'way'], ['shop', 'lever', () => true, 'shopLever'], ['shop', 'plan', () => true, 'plan']],
  deputy: [['district', 'appoint', () => true, 'appoint'], ['district', 'lever', e => ['medics', 'teachers', 'stalls', 'feed', 'shcrews'].includes(e.k), e => e.k]],
  mayor: [['district', 'decided', e => e.id === 'gov', 'gov']],
};

// `promote(post)`: the model's door ('' when the post changed, else why not); `say(text)`: the note of the visor
export function createStory({promote, say = () => {}}) {
  const s = {act: 0, done: {}, seen: {}, did: {}, base: {}, pass: false, end: false, wait: '', log: [], on: true};
  const act = () => ACTS[s.act];
  const tell = t => { s.log.push(t); if (s.log.length > 30) s.log.shift(); say(t); };
  const textOf = (st, f) => typeof st.text === 'function' ? st.text(f) : st.text;
  function enter(f) {
    const a = act();
    s.seen = {}; s.did = {}; s.wait = '';
    s.base = {taken: f.taken, t: f.t};
    tell(`${a.title}: ${a.intro}`);
  }
  // the scene hands the story the events it drains from the models
  function event(src, e) {
    const a = act(); if (!a || s.end) return;
    for (const [from, type, ok, key] of DOES[a.id] || []) if (from === src && e.type === type && ok(e)) s.did[typeof key === 'function' ? key(e) : key] = true;
  }
  let started = false;
  function tick(f) {
    if (!s.on || s.end) return;
    if (!started) { started = true; enter(f); }
    const a = act();
    for (const p of PLACES) if (f.at[p]) s.seen[p] = true;
    if (f.tab) s.seen[f.tab] = true;
    for (const st of a.steps) if (!s.done[a.id + '.' + st.id] && st.done(f, s)) { s.done[a.id + '.' + st.id] = true; tell(`Сделано: ${textOf(st, f)}.`); }
    if (!a.steps.every(st => s.done[a.id + '.' + st.id])) return;
    const n = a.next;
    s.wait = n.wait ? n.wait(f) : '';
    if (s.wait) return;
    if (n.post) { const why = promote(n.post); if (why) { s.wait = why; return; } }
    if (n.pass) s.pass = true;
    tell(n.say);
    if (n.end) { s.end = true; return; }
    s.act++;
    enter(f);
  }
  // what the visor shows: the act, the step to do, the hint
  function view(f) {
    const a = act(), left = a.steps.filter(st => !s.done[a.id + '.' + st.id]);
    const step = left[0];
    const hint = s.wait ? s.wait : step && step.hint ? step.hint(f, s) : '';
    return {n: s.act + 1, of: ACTS.length, title: a.title, sub: a.sub, end: s.end, pass: s.pass,
      line: s.end ? 'Сюжет пройден: вы в столице' : step ? textOf(step, f) : s.wait || 'Ждите: дела передаются',
      hint, steps: a.steps.map(st => ({text: textOf(st, f), done: !!s.done[a.id + '.' + st.id]})),
      acts: ACTS.map((x, i) => ({title: x.title, sub: x.sub, state: i < s.act || (i === s.act && s.end) ? 'done' : i === s.act ? 'now' : 'later'}))};
  }
  // bench only (the menu of the debug): the step done by hand, the act jumped
  function skipStep(f) { const a = act(), st = a.steps.find(x => !s.done[a.id + '.' + x.id]); if (st) { s.done[a.id + '.' + st.id] = true; tell(`Отладка: шаг «${textOf(st, f)}» отмечен.`); } }
  function skipAct(f) { const a = act(); for (const st of a.steps) s.done[a.id + '.' + st.id] = true; tick(f); }
  return {s, ACTS, act, event, tick, view, skipStep, skipAct,
    get pass() { return s.pass; }, get end() { return s.end; }};
}
