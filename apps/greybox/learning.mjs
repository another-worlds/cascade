// Player-facing wording for the normal, built scene. Keep decisions in the core.
export const lessons = [
  ['hab', 'Цель первого дня', 'Доберись до своего корабля в боксе Б-12. Из жилого хаба выйди в коридор и найди наружный лифт.'],
  ['transit', 'Космопорт', 'В транспортном узле сядь на метро. После прибытия спустись на лифте в ремонтный цех и найди Б-12.'],
  ['repair', 'Питание корабля', 'В Б-12 осмотри искрящийся сервисный люк и силовой щит в кабине. Можно заказать модуль и заменить предохранитель самому или вызвать механика у терминала.'],
  ['workshop', 'Ротор и верстак', 'Сначала замерь разгон на верстаке. Сними штатный ротор, купи совместимый и установи его через второе действие верстака. Повтори замер. По желанию наведи прицел на верстак или ротор и переключи визор клавишей V. Три кнопки на стенде меняют режим установленного ротора.'],
  ['cargo', 'Груз и вылет', 'Возьми купленную деталь, убери её в кофр и закрепи кофр в корабельном отсеке. Рюкзак пригодится для ротора. Терминал Б-12 опускает платформу, а кресло пилота запускает рейс.'],
  ['flight', 'Кабина и полёт', 'Автопилот ведёт корабль к причалу. С клавиатуры V меняет масштаб карты в визоре. На сенсорном экране для этого есть кнопка «Вид».'],
  ['station', 'Станция ST-400', 'Выйди по кормовой рампе. В хабе запусти грузовой подъёмник и дождись, когда ящик закрепится в отсеке. Забери ротор на ремонт, убери его в рюкзак на борту и возвращайся в Б-12.'],
  ['outpost', 'Аванпост', 'Для рейса нужен излучатель, установленный в импульсник на верстаке. На аванпосте надень рюкзак у крепления, наведи прицел на дозорного и используй второе действие. Убери находку в рюкзак у сервисной полки.'],
  ['ambush', 'Перехватчик', 'Возьми цель в прицел и используй второе действие. Когда перехватчик отключится, запусти манипулятор основным действием и дождись возврата ротора.'],
  ['verify', 'Проверка ремонта', 'Ротор установлен. На верстаке запусти замер и сравни разгон с прежним. Рейс к аванпосту можно выбрать со станции после установки излучателя.'],
  ['return', 'Возвращение в Б-12', 'Подними корабль на платформе. Возьми повреждённый ротор в отсеке, восстанови его на верстаке и замени установленную деталь. Повтори замер.'],
];

export function currentLesson(game) {
  if (!game?.yard) return 'hab';
  if (game.combat?.sentry) return 'outpost';
  if (game.combat) return 'ambush';
  if (game.S.flight) return 'flight';
  const state = JSON.parse(game.yard.view()).state;
  const location = (item) => state.items.find(({id}) => id === item)?.at;
  if (state.port === 'ridge') return 'outpost';
  if (state.port === 'relay') return 'station';
  if (state.items.some(item => ['salvage', 'interceptor_rotor'].includes(item.id) &&
    (item.damaged && ['bench', 'hands'].includes(item.at) || item.at?.inside === 'pack' ||
      item.id === 'interceptor_rotor' && item.at?.inside === 'hull'))) return 'return';
  if (location('salvage')?.inside === 'drive' || location('interceptor_rotor')?.inside === 'drive') return 'verify';
  if (!game.S.seenShip && !game.S.marks.booth) {
    return game.S.marks.hub || game.S.marks.hab ? 'transit' : 'hab';
  }
  if (game.S.slot !== 'fresh' && game.S.slot !== 'scrap' || game.S.fuse !== 'new') return 'repair';
  if (location('rotor')?.inside === 'drive' && game.S.plat === 'up') return 'workshop';
  return 'cargo';
}

const byId = (id) => document.getElementById(id);

function install() {
  const start = byId('start');
  const go = byId('go');
  const error = byId('err');
  if (!start || !go || !error) return;
  const controls = start.firstElementChild;
  const heading = document.createElement('h1');
  heading.id = 'learning-title';
  const goal = document.createElement('p');
  goal.id = 'learning-goal';
  const hint = document.createElement('p');
  hint.id = 'learning-hint';
  const picker = document.createElement('select');
  picker.id = 'learning-topic';
  for (const [key, name] of lessons) picker.add(new Option(name, key));
  const label = document.createElement('label');
  label.htmlFor = picker.id;
  label.textContent = 'Раздел справки';
  const keyboard = document.createElement('dl');
  keyboard.className = 'learning-controls';
  const touch = matchMedia('(pointer: coarse)').matches;
  const bindings = touch ? [
    ['Стик слева', 'Идти'], ['Проведи по сцене', 'Осмотреться'],
    ['E', 'Основное действие'], ['F', 'Второе действие'], ['Прыжок', 'Перепрыгнуть препятствие'], ['Визор', 'Схема и диагностика у верстака'],
  ] : [
    ['W A S D', 'Идти'], ['Мышь', 'Осмотреться'], ['Shift / Пробел', 'Бежать / прыгнуть'],
    ['E / F', 'Основное / второе действие'], ['Q / B', 'Ответить на вызов / отклонить'],
    ['V / Esc', 'Визор у верстака, масштаб карты в полёте / справка'],
  ];
  for (const [control, action] of bindings) {
    const key = document.createElement('dt');
    const name = document.createElement('dd');
    key.textContent = control;
    name.textContent = action;
    keyboard.append(key, name);
  }
  const help = document.createElement('button');
  help.type = 'button';
  help.id = 'learning-open';
  help.textContent = 'Управление';
  help.setAttribute('aria-keyshortcuts', 'Escape');
  help.setAttribute('aria-controls', 'start');
  document.body.append(help);
  const keys = byId('keys');
  if (keys?.lastChild?.nodeType === Node.TEXT_NODE) {
    keys.lastChild.textContent = ' справка';
  }
  controls.replaceChildren(heading, goal, label, picker, hint, keyboard, go, error);
  start.setAttribute('role', 'dialog');
  start.setAttribute('aria-modal', 'true');
  start.setAttribute('aria-labelledby', heading.id);

  let entered = false;
  let chosen = false;
  const note = byId('note');
  function showLesson() {
    const lesson = lessons.find(([key]) => key === picker.value);
    hint.textContent = lesson[2];
  }
  function showMenu(focus = true) {
    const game = window.__greybox;
    game?.keys.clear();
    if (touch) byId('stick')?.dispatchEvent(new PointerEvent('pointerup'));
    document.dispatchEvent(new MouseEvent('mouseup'));
    entered ||= !!game?.S.clock;
    heading.textContent = entered ? 'Что делать дальше' : 'Первый день';
    goal.textContent = entered ? note.textContent : 'Доберись до Б-12, восстанови корабль и выполни первый рейс.';
    chosen = false;
    picker.value = currentLesson(game);
    showLesson();
    go.textContent = entered ? 'Продолжить' : 'Начать';
    start.hidden = false;
    controls.scrollTop = 0;
    if (focus) go.focus({preventScroll: true});
  }
  picker.addEventListener('change', () => {
    chosen = true;
    showLesson();
  });
  new MutationObserver(() => {
    if (start.hidden || !entered) return;
    goal.textContent = note.textContent;
    if (!chosen) {
      picker.value = currentLesson(window.__greybox);
      showLesson();
    }
  }).observe(note, {childList: true, characterData: true, subtree: true});
  go.addEventListener('click', () => { entered = true; }, {capture: true});
  help.addEventListener('click', () => {
    showMenu();
    if (document.pointerLockElement) document.exitPointerLock();
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement || !entered) return;
    // Let the scene clear its own input and restore the menu first.
    queueMicrotask(() => showMenu());
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (start.hidden || document.pointerLockElement) help.click();
      else if (entered) go.click();
      return;
    }
    if (start.hidden) return;
    if (event.key === 'Tab') {
      const first = picker;
      const last = go;
      if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    // Preserve controls' default keyboard behavior and keep input out of the scene.
    event.stopImmediatePropagation();
  }, {capture: true});
  showMenu(false);
}

if (typeof document !== 'undefined') install();
