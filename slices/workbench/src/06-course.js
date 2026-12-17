
// ---------- the master's course: eight lessons, then a free workshop ----------
// Each lesson says why, lists steps the game checks by itself, can show a ghost example on the sockets (H),
// and names a number the bench predicts before the range measures it.
// A step counts once and for ever: work done before the lesson started (with «Открыть всё» or out of order) is credited,
// and a step never «un-ticks» when the weapon leaves the vise. Steps marked as hints never hold a lesson back.
const since = f => S.flags[f] !== undefined;
const HW = () => S.wpn.hand;
const sigVia = (w, part) => { const sf = part && signalFrom(w, part); return sf && !sf.dead ? sf : null; };
function railPowerOk(w) { const B = w.parts.barrel; if (!B || B.type !== 'rails') return false; const pf = powerFrom(w, B); return !!(pf && pf.cap && pf.rate); }
const LESSONS = [
  { title: 'Руки и тиски', scale: 'hand',
    why: 'Всё начинается с корпуса. Он решает, какие гнёзда есть у оружия и какой длины ствол оно удержит. Корпус режут из слитка на фрезерном станке, потом зажимают в тиски.',
    steps: [
      ['Возьми слиток стали со стеллажа у задней стены', () => since('took_ingot')],
      ['Заложи его во фрезерный станок МФ: «Корпус», размер «пистолетный»', () => since('made_housing')],
      ['Забери корпус с лотка и нажми на малый верстак', () => since('bench_hand')],
      ['На верстаке нажми на корпус на коврике: он встанет в тиски', () => since('vise_hand')],
      ['Поверни тиски клавишами A и D, колесо мыши приближает', () => since('swivel'), 'hint'],
    ], ex: { scale: 'hand', size: 1, parts: [] } },
  { title: 'Первый выстрел', scale: 'hand',
    why: 'Ствол, затвор и магазин: самая короткая цепочка выстрела. Каждая деталь встаёт в своё гнездо и держится на винтах. Момент затяжки ты чувствуешь рукой: недотянул — люфт и разброс, перетянул — сорвал резьбу.',
    steps: [
      ['Ствол 9 мм на малом токарном станке', () => since('made_barrel')],
      ['Затвор на фрезерном станке', () => since('made_action')],
      ['Магазин СТ-М9 с полки стандарта (он встаёт защёлкой)', () => since('installed_feed')],
      ['Ствол и затвор в гнёзда: деталь в руке, светящееся кольцо, клик', () => since('installed_barrel') && since('installed_action')],
      ['Винты в зелёную зону: держи ЛКМ на винте, отпусти на 78–96%', () => since('mount_ok')],
      ['Сними оружие (E) и иди на огневой рубеж в левом проёме', () => since('took_off')],
      ['Стенд: 5 выстрелов, 3 в плиту 25 м. Сравни с предсказанием', () => since('measured_kin')],
    ], ex: { scale: 'hand', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9']] } },
  { title: 'Длина и баланс', scale: 'hand',
    why: 'Длинный ствол дольше разгоняет пулю, но тянет центр тяжести вперёд, и эргономика падает. Приклад и дульный тормоз возвращают управляемость, прицел помогает увидеть кучность.',
    steps: [
      ['Карабинный корпус (размер 2) в тисках', () => (HW().housing && HW().housing.p.size >= 2) || since('measured_kin_2')],
      ['Ствол длиннее 40 см: смотри, как сдвигается баланс на панели', () => (HW().parts.barrel && HW().parts.barrel.type === 'barrel' && HW().parts.barrel.p.len >= .4) || since('measured_kin_2')],
      ['Приклад и дульный тормоз', () => since('installed_stock') && since('installed_brake')],
      ['Прицел СТ-4 или СТ-8 с полки', () => since('installed_optic')],
      ['Стенд: замер карабина. Прицел: ПКМ или Z', () => since('measured_kin_2')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .5 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope']] } },
  { title: 'Энергия и тепло', scale: 'hand',
    why: 'Лазеру не нужны патроны: ему нужны ток, команда и отвод тепла. Эти три связи проводишь ты сам. Красный кабель — питание, жёлтый — сигнал, синий — тепло. Кабель идёт от выхода (крупный шар) ко входу (малый).',
    steps: [
      ['Эмиттер на намоточном станке, медь даёт лучший КПД', () => since('made_emitter')],
      ['Радиатор на фрезерном станке', () => since('made_cooler')],
      ['Карабинный корпус: эмиттер в гнездо ствола, ячейка СТ-ЯП в питание, радиатор сверху', () => since('installed_emitter') && since('installed_power') && since('installed_cooler')],
      ['Красный: выход ячейки → вход эмиттера', () => since('cable_power')],
      ['Жёлтый: спуск на корпусе → вход сигнала эмиттера', () => since('cable_signal')],
      ['Синий: эмиттер → радиатор', () => since('cable_heat')],
      ['Стенд: 4 секунды луча, держи ЛКМ', () => since('measured_beam')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'emitter', { turns: 6 }], ['power', null, null, 'cell'], ['cool', 'cooler', { fins: 8 }], ['muzzle', 'lens', {}]] } },
  { title: 'Логика', scale: 'hand',
    why: 'Плата встаёт между спуском и потребителем и решает, когда стрелять. Отсечка по нагреву снимает сигнал раньше, чем эмиттер перегреется. У автомата плата даёт очередь по три, у рельс — автоспуск на полном заряде.',
    steps: [
      ['Плата управления на намоточном станке', () => since('made_logic')],
      ['Плата в боковое гнездо корпуса', () => since('installed_logic')],
      ['Жёлтый: спуск → вход платы, выход платы → эмиттер', () => { const w = HW(), B = w.parts.barrel, sf = sigVia(w, B); return !!(sf && sf.logic) || since('measured_beam_logic'); }],
      ['Включи отсечку на панели верстака: 80%', () => since('logic_cut')],
      ['Стенд: держи луч, пока плата не снимет сигнал', () => since('cutoff_fired') && since('measured_beam_logic')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'emitter', { turns: 6 }], ['power', null, null, 'cell'], ['cool', 'cooler', { fins: 8 }], ['logic', 'logic', {}], ['muzzle', 'lens', {}]] } },
  { title: 'Конденсатор и рельсы', scale: 'hand',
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
  { title: 'Проба и паспорт', scale: 'hand',
    why: 'Проба стреляет на 125% давления. Если узел не выдержит, сгорит именно он, и паспорт назовёт его. Клеймо СТ-К ставят только после пробы: тогда оружие становится вещью стандарта с историей.',
    steps: [
      ['Неси испытанное оружие в камеру пробы у левой стены', () => since('proof_loaded')],
      ['Пульт за щитом, красная кнопка: проба 125%', () => since('proof_any')],
      ['Брак? Верни на тиски, замени названную деталь, испытай снова', () => since('proof_ok')],
      ['Клеймо на прессе рядом', () => since('stamped')],
    ], ex: null },
  { title: 'Корабельный калибр', scale: 'ship',
    why: 'Тот же порядок в масштабе корабля. Детали тяжелее 25 кг носит таль, гнёзда крупнее, проверка идёт у створа по остову в 320 м. После клейма орудие уходит в упаковке модуля стандарта: на корабле его ставят быстро, как любой модуль (решение 10).',
    steps: [
      ['Лафет S1 на крупном обрабатывающем центре', () => since('made_ship_housing')],
      ['Ствол и затвор там же. Таль сама несёт их на ложемент', () => since('made_ship_barrel') && since('made_ship_action')],
      ['Короб СТ-К с поддона в углу: таль', () => since('installed_feed') && S.wpn.ship.parts.feed],
      ['Стапель: лафет, ствол, затвор, короб, винты в зелёную зону', () => since('bench_ship') && S.wpn.ship.housing && compute(S.wpn.ship).ready],
      ['«Принять орудие» на панели стапеля', () => since('ship_accepted')],
      ['Пульт у створа: ИСПЫТАНИЕ', () => since('ship_measured')],
      ['Пульт: ПРОБА 125% и КЛЕЙМО', () => since('ship_stamp')],
    ], ex: { scale: 'ship', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: 2.6 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'belt']] } },
];
const FREE = { title: 'Свободная мастерская', scale: 'hand',
  why: 'Чертежей нет: любая сборка, которую держат гнёзда и физика. Катушка-ускоритель открыта. Испытания ниже — для тех, кто хочет проверить руку.',
  steps: [
    ['Гаусс: ствол, катушка на дуле, конденсатор, плата', () => !!S.flags.measured_hyb],
    ['Лазер, который держит луч 10 с без перегрева', () => !!S.flags.beam10],
    ['Кинетика, которая пробивает сталь 40 мм', () => !!S.flags.pierced_kin],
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
const LESSON_MODE = [null, 'kin', 'kin', 'beam', 'beam', 'rail', 'any', 'any'];
function coursePredict() {
  const L = lesson(); if (L.free) return null; const want = LESSON_MODE[S.course.i]; if (!want) return null;
  const hw = handWeapon(), w = hw ? hw.w : S.wpn[L.scale]; if (!w || !w.housing) return null;
  const m = compute(w).mode; if (!m || (want !== 'any' && m !== want)) return null; return predictLine(w);
}
function drawCourse(g, w, h) {
  const L = lesson(), n = LESSONS.length;
  panel(g, w, h, L.free ? 'СВОБОДНАЯ МАСТЕРСКАЯ' : `КУРС МАСТЕРА · УРОК ${S.course.i + 1} ИЗ ${n}`, '#9bb85a', L.free ? 'чертежей нет' : L.title);
  // progress pips
  for (let i = 0; i < n; i++) { g.fillStyle = i < S.course.i ? '#7fc89a' : i === S.course.i ? '#f2b45a' : '#2c3640'; g.fillRect(w * .03 + i * w * .118, h * .16, w * .1, h * .018); }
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
  el.innerHTML = `<div class="ch"><b>${L.free ? 'Свободная мастерская' : `Урок ${S.course.i + 1} из ${LESSONS.length} · ${L.title}`}</b><button data-c="min">${S.courseMin ? '▾' : '▴'}</button></div>`
    + (S.courseMin ? '' : `<p class="why">${L.why}</p><ol>${L.steps.map((s, i) => `<li class="${stepOk(L, i) ? 'ok' : i === first ? 'now' : isHint(s) ? 'hint' : ''}">${s[0]}${isHint(s) ? ' <i>по желанию</i>' : ''}</li>`).join('')}</ol>`
    + (pr ? `<p class="pr">Расчёт верстака: ${pr}. Стенд проверит.</p>` : '')
    + `<div class="cb">${L.ex ? `<button data-c="ex">${S.example ? 'Скрыть пример' : 'Пример на гнёздах'} (H)</button>` : ''}${L.free ? '' : '<button data-c="skip">Пропустить урок</button>'}</div>`);
}
