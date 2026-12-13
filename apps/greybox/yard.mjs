import init, { Hangar } from './pkg/cascade_web.js';
import { stage } from './yard-scene.mjs';

const $ = (sel) => document.querySelector(sel);
const pages = ['workshop', 'freight', 'flight'];
const names = ['Мастерская', 'Грузовой узел', 'Полёт'];
const ports = { yard: 'Ангар 12', relay: 'Станция «Нить»', ridge: 'Маяк «Грань»' };
const intro = [
  [
    'Переберите привод',
    'Сделайте замер клавишей T. Снимите штатный ротор и примерьте длинный Р-7. Купите другой ротор на рынке, установите его и повторите замер.',
    'Тяните мышью для обзора, колесо меняет масштаб. Нажмите на ротор или выберите деталь из списка. Клавиша T запускает стенд.',
  ],
  [
    'Соберите груз',
    'Положите кофр с образцами в рюкзак, а рюкзак в трюм. Для груза со станции понадобится лифт. Посмотрите, как меняется ускорение.',
    'Выберите вещь, способ переноса и место назначения. В полёте инвентарь заблокирован. В пункте назначения снова откройте этот терминал.',
  ],
  [
    'Завершите рейс',
    'Слетайте на станцию за грузом, отвезите его на маяк. Заберите повреждённый ротор в рюкзак, вернитесь в ангар и восстановите его.',
    'Выберите пункт на схеме. Один ход равен секунде. W и S дают тягу в обе стороны, пробел — выбег. A — шаг помощника, E — стыковка. Войдите в зону 108–132 м со скоростью не выше 4 м/с.',
  ],
];
const key = 'cascade.hangar.v1';
let page = document.body.querySelector('[data-page]').dataset.page;
let world,
  view,
  s,
  m,
  scene,
  tab = 'installed',
  selected = 'rotor',
  opened = true,
  lift = false;
let lastSave,
  storage = true,
  activePort = 'relay';
const num = (x) => x.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const kg = (x) => num(x / 1000) + ' кг';
const item = (id) => s.items.find((i) => i.id === id);
const name = (id) => item(id).passport.name;
const located = (i, parent) => i.at.inside === parent;
const child = (id) => s.items.find((i) => located(i, id));
function inShip(i) {
  while (i.at.inside) {
    i = item(i.at.inside);
    if (i.id === 'hull') return true;
  }
  return false;
}
function place(i) {
  if (i.at.inside) return name(i.at.inside);
  return {
    rack: 'Стеллаж',
    market: 'Рынок',
    bench: 'Верстак',
    depot: 'Станция',
    wreck: 'Маяк',
    delivered: 'Доставлено',
  }[i.at];
}
const row = (a, b) => '<div class="line"><span>' + a + '</span><strong>' + b + '</strong></div>';
const button = (action, t, c = '', locked = false) =>
  '<button data-action="' +
  action +
  '" class="' +
  c +
  '" ' +
  (locked ? 'disabled' : '') +
  '>' +
  t +
  '</button>';
const card = (t) => '<div class="card stack">' + t + '</div>';
const group = (t) => '<div class="flex fill">' + t + '</div>';
const warn = (t) => '<div class="note">' + t + '</div>';
const href = (p) => p + '.html';
const link = (p, t) => '<a data-link="' + p + '" class="btn" href="' + href(p) + '">' + t + ' ↗</a>';
function message(t, bad = false) {
  $('#message').textContent = t;
  $('#message').className = bad ? 'error' : '';
}
function refresh() {
  view = JSON.parse(world.view());
  s = view.state;
  m = view.metrics;
}
function save() {
  lastSave = world.save();
  if (storage)
    try {
      localStorage.setItem(key, lastSave);
    } catch {
      storage = false;
    }
}
function act(action, success, after) {
  try {
    world.act(JSON.stringify(action));
  } catch (e) {
    message(e.message, true);
    return false;
  }
  save();
  refresh();
  after?.();
  render();
  message(success + (storage ? '' : ' · Память браузера недоступна, сохранение только на странице.'));
  return true;
}
const installed = (i) => i.at.inside === 'drive' || (located(i, 'hull') && i.plug !== 'cargo');
const free = (i) => i.at === 'bench' || i.at === 'rack';
function stats() {
  const a = (t, x, v, hot) =>
    '<div><small>' +
    t +
    '</small><span>' +
    x +
    '</span><meter class="' +
    (hot ? 'hot' : '') +
    '" value="' +
    v +
    '" max="100"></meter></div>';
  return (
    '<div class="card stats">' +
    a('Масса', kg(m.mass_g), m.mass_g / 16000, false) +
    a('Ускорение', num(m.acceleration_mm_s2 / 1000) + ' м/с²', m.acceleration_mm_s2 / 130, false) +
    a('Батарея', num(m.energy_j / 1000) + ' кДж', m.energy_j / 6000, false) +
    a('Нагрев', num(s.heat_j / 1000) + ' кДж', s.heat_j / 300, true) +
    '</div>'
  );
}
function choices(items) {
  return (
    '<div class="list">' +
    items
      .map((i) =>
        button(
          'pick:' + i.id,
          '<strong>' +
            name(i.id) +
            '</strong><small>' +
            (i.at === 'market' ? i.price + ' кр.' : place(i)) +
            ' · ' +
            kg(i.passport.stock.dry_g) +
            '</small>',
          selected === i.id ? 'on' : '',
        ),
      )
      .join('') +
    '</div>'
  );
}
function info(i) {
  const r = i.passport.ratings;
  return (
    '<div class="pair"><h2>' +
    name(i.id) +
    '</h2><small>' +
    place(i) +
    '</small></div>' +
    '<div>' +
    row('Масса с содержимым', kg(i.passport.stock.dry_g)) +
    row('Длина · объём', i.length_mm + ' мм · ' + num(i.volume_ml / 1000) + ' л') +
    row('Разъём', i.plug === 'cargo' ? 'Груз' : i.plug) +
    (r.cooling_w.value ? row('Охлаждение', num(r.cooling_w.value) + ' Вт') : '') +
    (i.plug === 'R'
      ? row('Тяга', num(r.force_n.value) + ' Н') +
        row('Питание · тепло', num(r.draw_w.value / 1000) + ' · ' + num(r.heat_w.value / 1000) + ' кВт')
      : '') +
    (i.passport.stock.energy_j ? row('Заряд', num(i.passport.stock.energy_j / 1000) + ' кДж') : '') +
    (i.damaged ? row('Состояние', '<i>Повреждение</i>') : '') +
    '</div>'
  );
}
function hint() {
  if (s.flight && page === 'flight')
    return 'Снизьте скорость до 4 м/с в зоне кольца. A — шаг помощника, E — стыковка.';
  if (s.flight) return 'Идёт сближение. Завершите его в полётном режиме.';
  if (s.deliveries && item('salvage').at === 'wreck') {
    if (!inShip(item('pack')))
      return 'Для Р-11 нужен рюкзак. В ангаре перенесите рюкзак со стеллажа в трюм.';
    if (s.port !== 'ridge') return 'На маяке «Грань» остался Р-11. Заберите его в рюкзак.';
    return 'Маяк передал списанный ротор. В грузовом узле отправьте Р-11 в рюкзак.';
  }
  if (s.port === 'relay')
    return item('parcel').at === 'depot'
      ? 'Груз 480 кг ждёт в доке. Выберите лифт и отправьте его в трюм.'
      : 'Груз принят. Следующая остановка — маяк «Грань».';
  if (s.port === 'ridge')
    return !s.deliveries
      ? 'Передайте груз в терминале маяка.'
      : 'Доставьте ротор в ангар. Перенесите его на верстак через грузовой узел.';
  if (s.deliveries && item('salvage').damaged)
    return 'Достаньте ротор Р-11 на верстак через грузовой узел. Восстановите его в мастерской.';
  if (child('drive')?.id === 'salvage')
    return 'Круг замкнулся. Испытайте Р-11 и сравните результаты с первым замером.';
  if (s.deliveries) return 'Освободите слот привода и установите восстановленный Р-11 с верстака.';
  if (!m.ready) return 'Проверьте сборку. Нужны батарея, радиатор и привод с ротором.';
  return [
    'Сравните приводы на стенде. При перегреве используйте обслуживание.',
    'Кофр с образцами помещается в рюкзак. В трюм он уйдёт целиком.',
    'Первый рейс — на станцию «Нить». Возьмите с собой рюкзак.',
  ][pages.indexOf(page)];
}
function work() {
  const rot = child('drive');
  const locked = s.port !== 'yard' || !!s.flight;
  const entries = s.items.filter(
    (p) =>
      p.id !== 'hull' &&
      p.plug !== 'cargo' &&
      (tab === 'installed' ? installed(p) : tab === 'market' ? p.at === 'market' : free(p)),
  );
  if (!entries.some((p) => p.id === selected)) selected = entries[0]?.id || 'hull';
  const i = item(selected);
  const preview = opened && i.plug === 'R' && !located(i, 'drive');
  const tabs = [
    ['installed', 'На борту'],
    ['bench', 'Верстак'],
    ['market', 'Рынок'],
  ]
    .map(([k, label]) => button('tab:' + k, label, tab === k ? 'on' : ''))
    .join('');
  $('#overlay').innerHTML =
    '<div class="over pair"><div class="badge"><small>' +
    (preview ? 'Примерка · ' + name(i.id) : 'Д-4 / ' + (rot ? name(rot.id) : 'Слот пуст')) +
    '</small></div>' +
    button('open', opened ? 'Закрыть кожух' : 'Раскрыть привод') +
    '</div><div class="under pair"><small class="badge">' +
    (preview
      ? 'Ограничители 300 мм · деталь ' + i.length_mm + ' мм'
      : 'Обзор мышью · колесо — масштаб') +
    '</small>' +
    button('resetcam', 'Центр') +
    '</div>';
  let control = '';
  if (i.at === 'market') control = button('buy', 'Купить за ' + i.price + ' кр.', 'primary', locked);
  else if (i.damaged)
    control = button('repair', 'Восстановить ротор', 'primary', locked || i.at !== 'bench');
  else if (installed(i))
    control = button('remove', 'Снять на верстак', 'primary', locked || (!opened && i.plug === 'R'));
  else if (free(i))
    control = button(
      'install',
      i.plug === 'R' ? 'Установить в привод' : 'Установить на раму',
      'primary',
      locked || (!opened && i.plug === 'R'),
    );
  const tests = s.tests.slice(-3).reverse();
  $('#bottom').innerHTML = card(
    '<div class="pair"><h3>Испытание под нагрузкой</h3><small>' +
      (rot ? name(rot.id) : 'Слот пуст') +
      ' · 1 сек</small></div>' +
      group(
        button('test', 'T　Запустить стенд', 'primary', locked) +
          button('service', 'Зарядить и остудить', '', locked),
      ) +
      (tests.length
        ? '<div>' +
          tests
            .map((t) =>
              row(
                name(t.actor),
                num(t.metrics.acceleration_mm_s2 / 1000) +
                  ' м/с² · ' +
                  num(t.metrics.draw_w / 1000) +
                  ' кВт',
              ),
            )
            .join('') +
          '</div>'
        : '<p>Сделайте первый замер до замены. Стенд использует фактическую массу челнока.</p>'),
  );
  $('#right').innerHTML =
    card(
      '<div class="pair"><h2>Оснастка</h2><i>' +
        s.credits +
        ' кр.</i></div><div class="tabs">' +
        tabs +
        '</div>' +
        choices(entries) +
        (entries.length ? '' : '<p>Здесь пока пусто.</p>'),
    ) +
    (entries.length
      ? card(
          info(i) +
            (locked
              ? warn('Рабочий стенд доступен только в ангаре.') + link('flight', 'К кораблю')
              : control) +
            '<small>Слот ротора　R · 300 мм · 18 кг · 25 кВт</small>',
        )
      : '');
}
function cargo() {
  const list = s.items.filter(
    (i) =>
      i.id !== 'hull' &&
      !installed(i) &&
      i.at !== 'market' &&
      i.at !== 'delivered' &&
      (inShip(i) ||
        (s.port === 'yard' && (free(i) || ['pack', 'case'].includes(i.at.inside))) ||
        (s.port === 'relay' && i.at === 'depot') ||
        (s.port === 'ridge' && s.deliveries && i.at === 'wreck')),
  );
  if (!list.find((i) => i.id === selected)) selected = list[0]?.id || 'hull';
  const i = item(selected);
  const path = [name(i.id)];
  let parent = i;
  while (parent.at.inside) {
    parent = item(parent.at.inside);
    path.unshift(name(parent.id));
  }
  if (parent.id !== 'hull') path.unshift(place(parent));
  $('#overlay').innerHTML =
    '<div class="over pair"><small class="badge">Проверка габарита · каталог</small>' +
    button('resetcam', 'Центр') +
    '</div><div class="under pair"><div class="badge">' +
    path.join(' › ') +
    '</div></div>';
  const quick =
    s.port === 'ridge' && !s.deliveries
      ? button('deliver', 'Передать груз · +110 кр.', 'primary', !!s.flight)
      : '';
  $('#bottom').innerHTML = card(
    '<div class="pair"><h2>Местные вещи и груз</h2><small>' +
      ports[s.port] +
      '</small></div>' +
      choices(list) +
      quick,
  );
  const target = (id, t) =>
    button('to:' + id, t, '', !!s.flight || selected === 'hull' || id === selected);
  const manifest = ['hull', 'pack', 'case']
    .map((id, j) => {
      const things = s.items.filter((i) => located(i, id) && !installed(i));
      const amount = things.reduce((v, i) => v + i.volume_ml, 0);
      return (
        '<div>' +
        row(['Трюм', 'Рюкзак', 'Кофр'][j], num(amount / 1000) + ' / ' + [500, 30, 12][j] + ' л') +
        '<p>' +
        (!inShip(item(id)) && j !== 0 && s.port !== 'yard'
          ? 'Остался в ангаре'
          : things.map((i) => name(i.id)).join(' · ') || 'Пусто') +
        '</p></div>'
      );
    })
    .join('');
  $('#right').innerHTML =
    card(
      info(i) +
        group(
          button('small', 'Терминал', lift ? '' : 'on') +
            button('lift', 'Грузовой лифт', lift ? 'on' : ''),
        ) +
        '<small>' +
        (lift ? 'Проверка вместимости приёмника' : 'Проём 550 мм　 /　 до 23 кг') +
        '</small><h3>Перенести в</h3><div class="list">' +
        target('hull', 'Трюм') +
        target('pack', 'Рюкзак') +
        target('case', 'Кофр') +
        (s.port === 'yard' ? target('bench', 'Верстак') : '') +
        '</div>',
    ) + card(manifest);
}
function flight() {
  const f = s.flight;
  if (activePort === s.port)
    activePort =
      s.port === 'yard' ? 'relay' : s.port === 'relay' && inShip(item('parcel')) ? 'ridge' : 'yard';
  const target = f?.target || activePort;
  $('#overlay').innerHTML =
    '<div class="over pair"><div class="badge">Курс　' +
    ports[target] +
    '</div>' +
    button('resetcam', 'Центр') +
    '</div><div class="under pair"><div class="badge">' +
    (f ? 'До центра　' + num((120000 - f.position_mm) / 1000) + ' м' : 'На стоянке') +
    '</div><div class="badge">' +
    num((f?.speed_mm_s || 0) / 1000) +
    ' м/с</div></div>';
  const track = f
    ? '<div>' +
      row('Положение · цель 120 м', num(f.position_mm / 1000) + ' м') +
      '<svg width="100%" viewBox="0 0 450 41"><path stroke="#536e7b" stroke-width="4" d="M12 20H438"/><rect x="300" y="9" width="64" height="22" fill="#91efd75a"/><path stroke="#8efadd" d="M332 2V38"/><circle fill="#ffbd80" cy="20" r="7" cx="' +
      Math.max(10, Math.min(440, 12 + f.position_mm / 375)) +
      '"/></svg></div>'
    : '';
  $('#bottom').innerHTML = card(
    '<div class="pair"><h2>' +
      (f ? 'Сближение' : 'Маршрут') +
      '</h2><small>' +
      (f ? 'Ход · 1 сек' : 'Переход к зоне стыковки') +
      '</small></div>' +
      track +
      (f
        ? group(button('rev', 'S　Реверс') + button('idle', 'Выбег') + button('fwd', 'W　Тяга')) +
          group(button('guide', 'A　Шаг помощника') + button('dock', 'E　Стыковка', 'primary')) +
          '<p>Зона 108–132 м, скорость до 4 м/с. Нажимайте A до захвата или управляйте вручную.</p>'
        : '<div class="orbit"><svg viewBox="0 0 500 120" preserveAspectRatio="none"><path d="M75 79L245 22L425 79Z" fill="none" stroke="#638ca1" stroke-dasharray="6 3" stroke-width="2"/></svg>' +
          Object.keys(ports)
            .map(
              (k, j) =>
                '<button style="left:' +
                [16, 50, 83][j] +
                '%;top:' +
                (j === 1 ? 23 : 70) +
                '%" data-action="route:' +
                k +
                '" class="' +
                (target === k ? 'on' : '') +
                '" ' +
                (s.port === k ? 'disabled' : '') +
                '>' +
                ports[k] +
                '</button>',
            )
            .join('') +
          '</div>' +
          button('launch', 'Перейти к цели · ' + ports[target], 'primary')),
  );
  $('#right').innerHTML =
    card(
      '<h2>Челнок «Скат»</h2><div>' +
        row('Ротор', child('drive') ? name(child('drive').id) : 'Нет') +
        row('Тяга', num(m.thrust_n / 1000) + ' кН') +
        row('Питание', num(m.draw_w / 1000) + ' кВт') +
        row('Выделение тепла', num(m.heat_w / 1000) + ' кВт') +
        row('Охлаждение', num(m.cooling_w / 1000) + ' кВт') +
        row('Партия 480 кг', place(item('parcel'))) +
        '</div>' +
        (f ? button('tow', 'Буксир к месту старта') : button('service', 'Зарядить и остудить')),
    ) +
    card(
      '<h3>Заказ　/　Свет на гребне</h3>' +
        [
          'Погрузить контейнер на станции',
          'Передать груз на маяке',
          'Забрать повреждённый Р-11',
          'Починить и установить Р-11',
        ]
          .map(
            (t, i) =>
              '<div>' +
              ([
                item('parcel').at !== 'depot',
                s.deliveries,
                item('salvage').at !== 'wreck',
                child('drive')?.id === 'salvage',
              ][i]
                ? '<em>✓　' + t + '</em>'
                : '○　' + t) +
              '</div>',
          )
          .join('') +
        (!f
          ? group(link('freight', 'Терминал') + (s.port === 'yard' ? link('workshop', 'Верстак') : ''))
          : ''),
    );
}
function pick(id) {
  if (page === 'flight') {
    message(hint());
    return;
  }
  if (page === 'workshop' && installed(item(id))) tab = 'installed';
  selected = id;
  render();
}
function render() {
  $('#port').textContent = (s.flight ? 'В полёте · ' : '') + ports[s.flight?.target || s.port];
  $('#counter').textContent = 'Журнал · ' + JSON.parse(lastSave).length;
  $('#stats').innerHTML = stats();
  $('#objective').textContent = hint();
  ({ workshop: work, freight: cargo, flight })[page]();
  const current = document.querySelector('.list .on');
  if (current?.parentElement) {
    const list = current.parentElement;
    const delta = current.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
    if (delta > 0) list.scrollTop += delta + 2;
  }
  scene?.draw(page, s, opened, selected);
}
function popup(content) {
  $('dialog').innerHTML = '<div class="stack">' + content + '</div>';
  if (!$('dialog').open) $('dialog').showModal();
}
function help() {
  const i = pages.indexOf(page);
  popup(
    '<small>АНГАР 12　 /　 ШАГ 0' +
      (i + 1) +
      ' ИЗ 03</small><h1>' +
      intro[i][0] +
      '</h1><p>' +
      intro[i][1] +
      '</p>' +
      warn(intro[i][2]) +
      '<p>' +
      hint() +
      '</p>' +
      button('close', 'Начать · ' + names[i], 'primary'),
  );
}
function logbook() {
  const labels = {
    test: 'Импульс стенда',
    service: 'Обслуживание',
    buy: 'Покупка',
    move: 'Перенос',
    launch: 'Переход',
    step: 'Манёвр',
    dock: 'Стыковка',
    guide: 'Помощник',
    tow: 'Буксир',
    deliver: 'Приёмка груза',
    repair: 'Восстановление',
  };
  const actions = JSON.parse(lastSave);
  popup(
    '<h2>Журнал смены</h2><p>Суммы по всем местам хранения, включая магазин, переданный груз и отведённую энергию.</p>' +
      row('Масса системы', kg(view.total.dry_g)) +
      row('Энергия системы', num(view.total.energy_j) + ' Дж') +
      row('Отведено', num(s.dissipated_j) + ' Дж') +
      row('Резерв зарядки', num(s.supply_j) + ' Дж') +
      '<div>' +
      actions
        .slice(-8)
        .reverse()
        .map((a, i) =>
          row(actions.length - i + '　' + labels[a.op], a.item ? name(a.item) : ports[a.target] || ''),
        )
        .join('') +
      '</div>' +
      group(button('close', 'Вернуться', 'primary') + button('restart', 'Сбросить смену')),
  );
}
function handle(code) {
  const [op, v] = code.split(':');
  if (op === 'close') return $('dialog').close();
  if (op === 'help') return help();
  if (op === 'log') return logbook();
  if (op === 'restart')
    return popup(
      '<h2>Сбросить все три сцены?</h2><p>История смены и покупки будут потеряны.</p>' +
        group(button('close', 'Отмена') + button('confirm', 'Начать заново')),
    );
  if (op === 'confirm') {
    world.free();
    world = new Hangar('[]');
    save();
    refresh();
    tab = 'installed';
    selected = page === 'freight' ? 'case' : 'rotor';
    opened = true;
    $('dialog').close();
    render();
    message('Новая смена');
    return;
  }
  if (op === 'pick') return pick(v);
  if (op === 'tab') {
    tab = v;
    render();
    return;
  }
  if (op === 'resetcam') return scene?.reset();
  if (op === 'open') {
    opened = !opened;
    render();
    return;
  }
  if (op === 'lift' || op === 'small') {
    lift = op === 'lift';
    render();
    return;
  }
  if (op === 'route') {
    activePort = v;
    render();
    return;
  }
  if (op === 'buy') return act({ op, item: selected }, 'Покупка на верстаке.', () => (tab = 'bench'));
  if (op === 'repair') return act({ op }, 'Р-11 восстановлен. Установите его в привод.');
  if (op === 'install' || op === 'remove') {
    const to = op === 'remove' ? 'bench' : { inside: item(selected).plug === 'R' ? 'drive' : 'hull' };
    return act(
      { op: 'move', item: selected, to, lift: true },
      name(selected) + (op === 'remove' ? ' · на верстаке' : ' · на месте'),
      () => (tab = op === 'remove' ? 'bench' : 'installed'),
    );
  }
  if (op === 'to')
    return act(
      { op: 'move', item: selected, to: v === 'bench' ? v : { inside: v }, lift },
      'Перемещено · ' + name(selected),
    );
  if (op === 'test') {
    if (
      act({ op }, 'Замер записан. Сравните ускорение, мощность и нагрев.', () => {
        tab = 'installed';
        selected = child('drive').id;
      })
    )
      scene?.pulse();
    return;
  }
  if (op === 'launch')
    return act({ op, target: activePort }, 'Переход завершён. До стыковочного кольца 120 м.');
  if (['idle', 'rev', 'fwd', 'guide'].includes(op)) {
    const action = op === 'guide' ? { op } : { op: 'step', input: { idle: 0, rev: -1, fwd: 1 }[op] };
    const energy = m.energy_j;
    if (act(action, 'Манёвр выполнен.')) {
      if (energy !== m.energy_j) scene?.pulse();
      const f = s.flight;
      message(
        Math.abs(f.position_mm - 120000) <= 12000 && Math.abs(f.speed_mm_s) <= 4000
          ? 'Захват возможен. Нажмите E для стыковки.'
          : 'До центра кольца ' +
              num((120000 - f.position_mm) / 1000) +
              ' м · скорость ' +
              num(f.speed_mm_s / 1000) +
              ' м/с',
      );
    }
    return;
  }
  if (op === 'tow')
    return popup(
      '<h2>Вернуться буксиром?</h2><p>Груз остаётся на борту. Заряд не восстанавливается.</p>' +
        group(button('close', 'Отмена') + button('accepttow', 'Вернуться')),
    );
  if (op === 'accepttow') {
    $('dialog').close();
    return act({ op: 'tow' }, 'Буксир вернул челнок на стоянку.');
  }
  const text = {
    deliver: 'Заказ выполнен · +110 кр. Теперь можно забрать Р-11.',
    service: 'Батарея заряжена. Охлаждение завершено.',
    dock: 'Стыковка завершена. Перейдите в грузовой узел.',
  };
  if (text[op]) act({ op }, text[op]);
}
function start() {
  let history = '[]',
    warning = '';
  try {
    history = localStorage.getItem(key) || history;
  } catch {
    storage = false;
  }
  try {
    world = new Hangar(history);
  } catch {
    storage = false;
    world = new Hangar('[]');
    warning = 'Не удалось прочитать прежнюю смену. Она не перезаписана.';
  }
  save();
  refresh();
  selected = page === 'freight' ? 'case' : child('drive')?.id || 'drive';
  if (s.port === 'ridge') activePort = 'yard';
  if (s.port === 'yard' && s.deliveries && item('salvage').at === 'wreck') activePort = 'ridge';
  try {
    scene = stage($('canvas'), pick);
  } catch {
    $('canvas').hidden = true;
    $('#schematic').hidden = false;
    $('#schematic').innerHTML = icon(page);
    warning += ' Включена схема без 3D. Управление доступно.';
  }
  render();
  help();
  message(warning || 'Смена загружена. Все три участка используют один журнал.');
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) handle(btn.dataset.action);
  });
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.code === 'Space' && e.target.closest('button,a')) return;
    const op =
      page === 'flight'
        ? { KeyW: 'fwd', KeyS: 'rev', KeyA: 'guide', Space: 'idle', KeyE: 'dock' }[e.code]
        : page === 'workshop' && e.code === 'KeyT'
          ? 'test'
          : null;
    if (op) {
      e.preventDefault();
      handle(op);
    }
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  addEventListener('storage', (e) => {
    if (e.key === key && e.newValue !== lastSave) location.reload();
  });
  window.__greybox = {
    simulate(command) {
      if (command) handle(command);
      return JSON.parse(world.view());
    },
  };
}
function icon(id) {
  const drawing = {
    workshop:
      '<path d="M18 60H310"/><g fill="#334e61" stroke="#c6dedf"><rect x="36" y="25" width="74" height="70" rx="9"/><rect x="230" y="25" width="52" height="70" rx="9"/></g><rect x="133" y="42" width="73" height="36" rx="5" fill="#c96f32"/><path d="M141 42v36m14-36v36m14-36v36m14-36v36m14-36v36"/>',
    freight:
      '<g fill="#324b58"><path d="M83 34l64-23 60 25v55l-65 21-59-24z"/><path d="M83 34l59 25 65-23m-65 23v53"/></g><path d="M119 21l57 26v54M242 75h49m-19-20 19 20-19 20"/>',
    flight:
      '<g fill="#1c3544"><ellipse cx="164" cy="60" rx="127" ry="36"/><ellipse cx="164" cy="60" rx="82" ry="27"/><circle cx="164" cy="60" r="14" fill="#ffbd7e"/><circle cx="86" cy="49" r="7" fill="#7be4da"/><circle cx="264" cy="82" r="8" fill="#7be4da"/></g>',
  };
  return (
    '<svg viewBox="0 0 328 120" fill="none" stroke="#ffbe7f" stroke-width="2">' + drawing[id] + '</svg>'
  );
}
if (page === 'sandboxes') {
  $('#stations').innerHTML = pages
    .map(
      (p, i) =>
        '<a href="' +
        href(p) +
        '" class="card"><span class="icon">' +
        icon(p) +
        '</span><small>0' +
        (i + 1) +
        '　 /　 ' +
        names[i] +
        '</small><h2>' +
        intro[i][0] +
        ' ↗</h2><p>' +
        intro[i][1] +
        '</p></a>',
    )
    .join('');
} else {
  init()
    .then(start)
    .catch((e) => {
      message(
        'Не удалось загрузить ядро. Откройте собранную версию через веб-сервер. ' + e.message,
        true,
      );
      console.error(e);
    });
}
