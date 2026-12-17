
// ---------- the master's course: eight lessons, then a free workshop ----------
// Each lesson says why, lists steps the game checks by itself, can show a ghost example on the sockets (H),
// and names a number the bench predicts before the range measures it.
// A step counts once and for ever: work done before the lesson started (with «Открыть всё» or out of order) is credited,
// and a step never «un-ticks» when the weapon leaves the vise. Steps marked as hints never hold a lesson back.
const since = f => S.flags[f] !== undefined;
const HW = () => S.wpn.hand;
const sigVia = (w, part) => { const sf = part && signalFrom(w, part); return sf && !sf.dead ? sf : null; };
function railPowerOk(w) { const B = w.parts.barrel; if (!B || B.type !== 'rails') return false; const pf = powerFrom(w, B); return !!(pf && pf.cap && pf.rate); }
// v4 (ТЗ 4.7): the course starts where there is most help and ends where there is none: a ready model to shoot (path 1),
// a model laid apart and rebuilt at the centre (path 2), an own build from the machines (path 3), then the depth of the
// old course, and last the frontier bench: «the same, but you hold it yourself».
const modelBack = () => { const w = HW(); return !!(w.item && w.item.model && w.housing && compute(w).ready && !STRIP.ghosts); };
const HAND_LESSONS = [
  { title: 'Готовое в руки', scale: 'hand',
    why: 'Самое быстрое интересное: готовая проверенная модель. Слева от верстака стенд: на каждой бирке имя, роль и калибр. Возьми любую и стреляй, ничего не собирая.',
    steps: [
      ['Подойди к стенду моделей слева от верстака и возьми модель', () => since('took_model')],
      ['Огневой рубеж в левом проёме: стреляй по плитам', () => since('measured_model')],
      ['Q вешает модель обратно на её место на стенде', () => since('model_hung'), 'hint'],
    ], ex: null },
  { title: 'Модель: разобрать и собрать', scale: 'hand',
    why: 'Устройство видно, когда готовая вещь разложена по деталям. В центральных мирах верстак разбирает модель сам: руки снимают детали по одной и несут на стойку, ряды стоят в порядке установки. Собираешь обратно ты: контуры на раме показывают, куда.',
    steps: [
      ['У верстака нажми на модель на стенде: она встанет в тиски', () => since('model_in_vise')],
      ['Кнопка «Разобрать» на крыле стенда: смотри, куда уходит каждая деталь', () => since('stripped_model')],
      ['Верни детали по контурам: деталь на стойке, потом кольцо гнезда', () => since('model_rebuilt')],
      ['Винты в зелёную зону, кабели как были (пунктир)', () => modelBack() || since('model_hung')],
      ['Сними модель (E) и повесь на стенд (Q)', () => since('model_hung') && since('stripped_model')],
    ], ex: null },
  { title: 'С нуля: рама и первый выстрел', scale: 'hand', mode: 'kin',
    why: 'Своё оружие начинается с рамы: она решает только класс размера, гнёзда и длину ствола, роль даёт то, что в неё встанет. Ствол, затвор и магазин — самая короткая цепочка выстрела. Кожух ставится последним и снимает мерку с рамы.',
    steps: [
      ['Слиток стали со стеллажа, фрезерный станок МФ: «Рама», малая', () => since('made_housing')],
      ['Рама на стойке справа от тисков: нажми, рука поставит её в тиски', () => since('vise_hand')],
      ['Ствол 9 мм на малом токарном, затвор на фрезерном', () => since('made_barrel') && since('made_action')],
      ['Магазин СТ-М9 из шкафа стандарта у стойки', () => since('installed_feed')],
      ['Ствол и затвор: деталь на стойке, рука подносит, клик по кольцу', () => since('installed_barrel') && since('installed_action')],
      ['Винты в зелёную зону: держи ЛКМ на винте, отпусти на 78–96%', () => since('mount_ok')],
      ['Кожух СТ-К последним: он раскроется по раме', () => since('shroud')],
      ['Сними оружие (E): роль в паспорте посчитает игра. Огневой рубеж', () => since('measured_kin')],
    ], ex: { scale: 'hand', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['shroud', null, null, 'shroud']] } },
  { title: 'Длина и баланс', scale: 'hand', mode: 'kin',
    why: 'Длинный ствол дольше разгоняет пулю, но тянет центр тяжести вперёд. Приклад и дульный тормоз возвращают управляемость, прицел показывает кучность. Можно начать с чужой модели: положи «Автомат 5,7» в тиски и меняй, что хочешь.',
    steps: [
      ['Средняя рама (Р-2) в тисках', () => (HW().housing && HW().housing.p.size >= 2) || since('measured_kin_2')],
      ['Ствол длиннее 40 см: смотри, как сдвигается баланс на панели', () => (HW().parts.barrel && HW().parts.barrel.type === 'barrel' && HW().parts.barrel.p.len >= .4) || since('measured_kin_2')],
      ['Приклад и дульный тормоз', () => since('installed_stock') && since('installed_brake')],
      ['Прицел СТ-4 или СТ-8', () => since('installed_optic')],
      ['Стенд: замер карабина. Прицел: ПКМ или Z', () => since('measured_kin_2')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .5 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope']] } },
  { title: 'Энергия, тепло и логика', scale: 'hand', mode: 'beam',
    why: 'Лазеру нужны ток, команда и отвод тепла: эти связи проводишь ты. Красный кабель — питание, жёлтый — сигнал, синий — тепло, от выхода (крупный шар) ко входу (малый). Плата между спуском и эмиттером снимает сигнал раньше перегрева.',
    steps: [
      ['Эмиттер на намоточном станке, радиатор на фрезерном', () => since('made_emitter') && since('made_cooler')],
      ['Средняя рама: эмиттер в гнездо ствола, ячейка СТ-ЯП в питание, радиатор сверху', () => since('installed_emitter') && since('installed_power') && since('installed_cooler')],
      ['Красный: ячейка → эмиттер; синий: эмиттер → радиатор', () => since('cable_power') && since('cable_heat')],
      ['Плата управления в боковое гнездо: жёлтый спуск → плата → эмиттер', () => { const w = HW(), B = w.parts.barrel, sf = sigVia(w, B); return !!(sf && sf.logic) || since('measured_beam_logic'); }],
      ['Отсечка 80% на панели верстака', () => since('logic_cut')],
      ['Стенд: держи луч, пока плата не снимет сигнал', () => since('cutoff_fired') && since('measured_beam_logic')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'emitter', { turns: 6 }], ['power', null, null, 'cell'], ['cool', 'cooler', { fins: 8 }], ['logic', 'logic', {}], ['muzzle', 'lens', {}]] } },
  { title: 'Конденсатор и рельсы', scale: 'hand', mode: 'rail',
    why: 'Рельсам нужен удар тока, которого ячейка не даёт сразу. Конденсатор копит заряд и отдаёт его разом. Сведение рельс — это ровная затяжка четырёх винтов: криво затянул — болванка уходит в сторону и теряет энергию.',
    steps: [
      ['Рельсы (вольфрам-медь лучше всего) и конденсатор на 5–6 секций', () => since('made_rails') && since('made_cap')],
      ['Корпус от карабинного: рельсы, затвор, кассета СТ-КБ, конденсатор, ячейка СТ-ЯП2', () => since('installed_rails') && since('installed_cap') && since('installed_feed')],
      ['Красный: ячейка → конденсатор → рельсы', () => railPowerOk(HW()) || since('measured_rail')],
      ['Жёлтый: спуск → конденсатор, можно через плату', () => { const w = HW(), B = w.parts.barrel; const pf = B && B.type === 'rails' && powerFrom(w, B); return !!(pf && pf.cap && sigVia(w, pf.cap)) || since('measured_rail'); }],
      ['Сведение 0,80 и выше: все четыре винта ровно в зелёной зоне', () => since('aligned')],
      ['Пробей сталь 40 мм полным зарядом', () => since('pierced_rail')],
      ['Стенд: 3 выстрела, один полным зарядом', () => since('measured_rail')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'rails', { len: .7 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'magS'], ['cap', 'cap', { size: 6 }], ['power', null, null, 'cell2'], ['cool', 'cooler', { fins: 6 }], ['logic', 'logic', {}]] } },
  { title: 'Проба и паспорт', scale: 'hand', mode: 'any',
    why: 'Проба стреляет на 125% давления. Если узел не выдержит, сгорит именно он, и паспорт назовёт его. Клеймо СТ-К ставят только после пробы: тогда оружие становится вещью стандарта с историей.',
    steps: [
      ['Неси испытанное оружие в камеру пробы у левой стены', () => since('proof_loaded')],
      ['Пульт за щитом, красная кнопка: проба 125%', () => since('proof_any')],
      ['Брак? Верни на тиски, замени названную деталь, испытай снова', () => since('proof_ok')],
      ['Клеймо на прессе рядом', () => since('stamped')],
    ], ex: null },
  { title: 'Фронтир: держишь сам', scale: 'hand', mode: 'any',
    why: 'Чем дальше от центра, тем меньше помогает верстак. На фронтире нет рук и голограмм: тиски, зажимы, лампа, коврик у тисков. Нормального рынка нет, мастера собирают и для себя, и для других. Действия те же.',
    steps: [
      ['Меню среза вверху: «Верстак: фронтир»', () => since('tier_frontier')],
      ['Собери оружие, которое стреляет: деталь со стойки ляжет на коврик у тисков', () => since('took_off_frontier')],
      ['Огневой рубеж: замер. В паспорте: «собрано на фронтире, без номера»', () => since('measured_frontier')],
    ], ex: null },
];
// v4.3: the cradle's own course (Alex: «переключалка для среднего или малого верстака для обучения»): the same three
// paths at ship scale (a ready model, a model laid apart and put back, an own S1 build), then the test bay
const SHIP_LESSONS = [
  { title: 'Стапель: готовое орудие', scale: 'ship',
    why: 'Средний верстак — стапель для корабельных орудий S1–S3. Детали тяжелее 25 кг носит таль, держат их большие руки из пола. Начни с готовой модели со стенда у стапеля и проверь её в испытательном створе.',
    steps: [
      ['Подойди к стапелю справа и нажми на него', () => since('bench_ship')],
      ['Нажми на модель на стенде у стапеля: таль поставит её', () => since('ship_model_on')],
      ['Поверни стол: A и D. Колонна поднимет орудие, каретка выведет середину на ось', () => since('swivel_ship')],
      ['«Принять орудие» на пульте стапеля: заявленное ляжет в паспорт', () => since('ship_accepted')],
      ['Створ за правыми воротами: на пульте за стеклом «НА СТЕНД», потом «ИСПЫТАНИЕ»', () => since('ship_measured')],
    ], ex: null },
  { title: 'Модель: разобрать и откатить', scale: 'ship',
    why: 'Корабельное орудие разбирается так же, как ручное, только тяжелее: руки снимают детали, таль уносит то, что тяжелее 25 кг, ряды стеллажа стоят в порядке установки. «Откат» возвращает всё как было: детали, винты, кабели.',
    steps: [
      ['Модель на стапеле: на пульте стапеля «разобрать» или «всё»', () => since('stripped_model_ship')],
      ['Смотри, куда уходит каждая деталь: ряды стеллажа, поддон, таль', () => since('stripped_model_ship'), 'hint'],
      ['«Откат»: детали вернутся на места, с винтами и кабелями', () => since('reverted_ship') || since('model_rebuilt_ship')],
    ], ex: null },
  { title: 'Своё орудие S1', scale: 'ship',
    why: 'Своё корабельное орудие начинается с рамы S1 на большом токарном станке. Ствол 30 мм и затвор — там же, ленту СТ-Л даёт склад у тали. Каждую деталь подносит таль или рука, винты тянешь ты.',
    steps: [
      ['Большой токарный станок: рама S1', () => since('made_ship_housing')],
      ['Там же ствол 30 мм и затвор', () => since('made_ship_barrel') && since('made_ship_action')],
      ['Рама на стапель: нажми на неё на стеллаже стапеля', () => since('vise_ship')],
      ['Ствол, затвор и лента СТ-Л со склада у тали', () => { const w = S.wpn.ship; return !!(w.housing && !(w.item && w.item.model) && w.parts.barrel && w.parts.action && w.parts.feed) || since('ship_own_accepted'); }],
      ['Винты в зелёную зону: рука стапеля держит деталь, пока тянешь', () => since('screwed_ship')],
      ['«Принять орудие»', () => since('ship_own_accepted')],
    ], ex: { scale: 'ship', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: 2.6 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'belt']] } },
  { title: 'Створ: испытание, проба, клеймо', scale: 'ship', mode: 'any',
    why: 'Корабельное орудие испытывают в створе: таль ставит его в гнездо стенда, как на корабле, ворота измеряют скорость снаряда, остов «Борей» в 320 м показывает кучность. Проба идёт на 125%; клеймо делает орудие модулем стандарта.',
    steps: [
      ['Своё орудие на стенд, «ИСПЫТАНИЕ»: скорость в воротах, кучность по остову', () => since('ship_own_measured')],
      ['«ПРОБА 125%»: если узел не выдержит, паспорт назовёт его', () => since('ship_proof_ok')],
      ['«КЛЕЙМО»: орудие становится модулем стандарта', () => since('ship_stamp')],
    ], ex: null },
];
const TRACKS = { small: HAND_LESSONS, medium: SHIP_LESSONS, both: HAND_LESSONS.concat(SHIP_LESSONS) };
const TRACK_NAME = { small: 'малый верстак', medium: 'средний верстак', both: 'оба подряд' };
let LESSONS = TRACKS[S.course.track] || HAND_LESSONS;
// the course switch: a new track starts at its first lesson; what was already done stays credited (steps read the flags)
function setTrack(t) {
  if (!TRACKS[t] || t === S.course.track) return; S.course.track = t; LESSONS = TRACKS[t]; S.course.i = 0; S.course.doneT = 0; S.course.t0 = S.clock; S.course.got = {};
  if (S.example) showExample(false); sfx('ok'); mark('course', 'goal', 'cards', 'shelf');
  say(`Курс: ${TRACK_NAME[t]}. Урок 1: ${LESSONS[0].title}.`); journal(`Курс мастера: ${TRACK_NAME[t]}.`);
}
const FREE = { title: 'Свободная мастерская', scale: 'hand',
  why: 'Чертежей нет: любая сборка, которую держат гнёзда и физика. Катушка-ускоритель и стапель открыты. Испытания ниже — для тех, кто хочет проверить руку.',
  steps: [
    ['Гаусс: ствол, катушка на дуле, конденсатор, плата', () => !!S.flags.measured_hyb],
    ['Лазер, который держит луч 10 с без перегрева', () => !!S.flags.beam10],
    ['Кинетика, которая пробивает сталь 40 мм', () => !!S.flags.pierced_kin],
    ['Стапель: корабельная автопушка S1 с клеймом (таль носит детали больше 25 кг)', () => !!S.flags.ship_stamp],
    ['Корабельный рельсотрон или лазерная батарея с клеймом', () => !!(S.flags.ship_stamp_rail || S.flags.ship_stamp_beam)],
  ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'barrel', { cal: 1, len: .4 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['muzzle', 'coil', { turns: 4 }], ['cap', 'cap', { size: 3 }], ['power', null, null, 'cell2'], ['logic', 'logic', {}]] }, free: true };
S.course.t0 = 0;
const lesson = () => LESSONS[S.course.i] || FREE;
const lessonExample = () => lesson().ex;
S.course.got = {};
function stepOk(L, i) {
  const key = (L.free ? 'F' : S.course.i) + ':' + i; if (S.course.got[key]) return true;
  let ok = false; try { ok = !!L.steps[i][1](); } catch (e) { ok = false; }
  if (ok) S.course.got[key] = S.clock; return ok;
}
const isHint = s => s[2] === 'hint';
function firstOpen(L) { const i = L.steps.findIndex((s, k) => !isHint(s) && !stepOk(L, k)); return i; }
function lessonStep() { const L = lesson(); if (L.free) return null; const i = firstOpen(L); return i >= 0 ? L.steps[i][0] : null; }
function courseTick() {
  const L = lesson(); if (L.free) return;
  L.steps.forEach((s, k) => stepOk(L, k));
  if (firstOpen(L) < 0) {
    if (!S.course.doneT) { S.course.doneT = S.clock; sfx('win'); say(`Урок «${L.title}» пройден.`); mark('course'); }
    else if (S.clock - S.course.doneT > 1.6) nextLesson();
  }
}
function nextLesson() {
  S.course.i++; S.course.doneT = 0; S.course.t0 = S.clock; if (S.example) showExample(false);
  const L = lesson(); sfx('ok'); mark('course', 'goal', 'cards');
  say(L.free ? 'Курс пройден. Мастерская свободна: катушка-ускоритель открыта, испытания на доске.' : `Урок ${S.course.i + 1}: ${L.title}. ${L.why.split('. ')[0]}.`);
  journal(L.free ? 'Курс мастера пройден.' : `Урок ${S.course.i + 1}: ${L.title}.`);
}
function skipLesson() { if (S.course.i < LESSONS.length) nextLesson(); }
// the number the bench predicts, in one line; the range then measures it
function predictLine(w) {
  const c = compute(w); if (!c.mode) return null; const s = c.st;
  if (c.mode === 'kin' || c.mode === 'hyb') return `скорость ${fmt(s.vel)} м/с, пробитие ${fmt(s.pierce)} мм, кучность ${fmt(s.spread, 1)} см`;
  if (c.mode === 'beam') return `луч ${fmtP(s.beam)}, до перегрева ${s.over === Infinity ? 'не перегреется' : fmt(s.over, 1) + ' с'}${s.cut ? `, отсечка ${s.cut}%` : ''}`;
  return `энергия ${fmtE(s.energy)}, пробитие ${fmt(s.pierce)} мм, сведение ${fmt(s.align, 2)}`;
}
function coursePredict() {
  const L = lesson(); if (L.free) return null; const want = L.mode; if (!want) return null;
  const hw = handWeapon(), w = hw ? hw.w : S.wpn[L.scale]; if (!w || !w.housing) return null;
  const m = compute(w).mode; if (!m || (want !== 'any' && m !== want)) return null; return predictLine(w);
}
function drawCourse(g, w, h) {
  const L = lesson(), n = LESSONS.length;
  panel(g, w, h, L.free ? 'СВОБОДНАЯ МАСТЕРСКАЯ' : `КУРС · ${TRACK_NAME[S.course.track].toUpperCase()} · УРОК ${S.course.i + 1} ИЗ ${n}`, '#9bb85a', L.free ? 'чертежей нет' : L.title);
  // progress pips
  const pw = w * .94 / n; for (let i = 0; i < n; i++) { g.fillStyle = i < S.course.i ? '#7fc89a' : i === S.course.i ? '#f2b45a' : '#2c3640'; g.fillRect(w * .03 + i * pw, h * .16, pw * .86, h * .018); }
  if (!L.free) txt(g, L.title, w * .03, h * .25, h * .065, INK, 600);
  // why, wrapped
  g.font = `500 ${h * .038}px ${FONT}`; const words = L.why.split(' '); let line = '', y = L.free ? h * .26 : h * .33; const lines = [];
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w * .94) { lines.push(line); line = wd; } else line = t; } lines.push(line);
  lines.slice(0, 4).forEach(l => { txt(g, l, w * .03, y, h * .038, '#b9c2ca'); y += h * .05; });
  y += h * .02;
  const first = firstOpen(L);
  L.steps.forEach((s, i) => { const ok = stepOk(L, i); const col = ok ? GREEN : i === first ? AMBER : GREY; txt(g, ok ? '✓' : i === first ? '▸' : '○', w * .03, y, h * .045, col, 700); txt(g, s[0], w * .07, y, h * .04, ok ? '#8fa0ad' : i === first ? INK : '#9aa6b0', i === first ? 600 : 500); y += h * .062; });
  const pr = coursePredict(); if (pr && !L.free) { g.fillStyle = '#1a222c'; g.fillRect(w * .02, h * .9, w * .96, h * .08); txt(g, 'Расчёт верстака: ' + pr, w * .04, h * .94, h * .036, '#8fd3e0', 600); }
  else if (S.course.doneT) { g.fillStyle = '#24402f'; g.fillRect(w * .02, h * .9, w * .96, h * .08); txt(g, 'Урок пройден', w * .5, h * .94, h * .045, GREEN, 700, FONT, 'center'); }
}
function courseHtml() {
  if (TEST) return; const el = $('course'); if (!el) return; const L = lesson(), first = firstOpen(L);
  const pr = coursePredict();
  const tr = Object.keys(TRACKS).map(t => `<button data-c="track:${t}" class="${S.course.track === t ? 'on' : ''}">${t === 'small' ? 'Малый' : t === 'medium' ? 'Средний' : 'Оба'}</button>`).join('');
  el.innerHTML = `<div class="ch"><b>${L.free ? 'Свободная мастерская' : `Урок ${S.course.i + 1} из ${LESSONS.length} · ${L.title}`}</b><button data-c="min">${S.courseMin ? '▾' : '▴'}</button></div>`
    + (S.courseMin ? '' : `<div class="tr">Курс: ${tr}</div>`)
    + (S.courseMin ? '' : `<p class="why">${L.why}</p><ol>${L.steps.map((s, i) => `<li class="${stepOk(L, i) ? 'ok' : i === first ? 'now' : isHint(s) ? 'hint' : ''}">${s[0]}${isHint(s) ? ' <i>по желанию</i>' : ''}</li>`).join('')}</ol>`
    + (pr ? `<p class="pr">Расчёт верстака: ${pr}. Стенд проверит.</p>` : '')
    + `<div class="cb">${L.ex ? `<button data-c="ex">${S.example ? 'Скрыть пример' : 'Пример на гнёздах'} (H)</button>` : ''}${L.free ? '' : '<button data-c="skip">Пропустить урок</button>'}</div>`);
}
