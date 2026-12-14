import {checkpoints, runRoute} from '/route.mjs';

const id = (name) => document.getElementById(name);
const selector = id('checkpoint');
const status = id('status');
const state = id('state');
const labels = new Map(checkpoints);
const assert = {
  ok(test, message = 'Проверка не прошла') { if (!test) throw new Error(message); },
  fail(message) { throw new Error(message); },
  equal(a, b, message = 'Получено другое значение') {
    if (a !== b) throw new Error(message + '. Получено ' + a + ', ожидалось ' + b);
  },
  notEqual(a, b) { if (a === b) throw new Error('Значение не изменилось: ' + a); },
  deepEqual(a, b, message) { assert.equal(JSON.stringify(a), JSON.stringify(b), message); },
  throws(action, pattern) {
    try { action(); } catch (error) {
      if (pattern.test(String(error))) return;
      throw error;
    }
    throw new Error('Ожидался отказ /' + pattern.source + '/');
  },
};

let view;
let requested = 'hab';
let paused = true;
let busy = false;
let latest;
let failure;
let result;

for (const [key, label] of checkpoints) selector.add(new Option(label, key));
const initial = new URLSearchParams(location.search).get('stage');
if (labels.has(initial)) selector.value = initial;

function message(text, error = false) {
  status.textContent = text;
  status.toggleAttribute('data-error', error);
}

function buttons() {
  for (const name of ['open', 'run', 'checkpoint']) id(name).disabled = busy;
  for (const name of ['pause', 'reset']) id(name).disabled = busy || !view?.__greybox?.yard;
  id('step').disabled = busy || !paused || !view?.__greybox?.yard;
  id('copy').disabled = busy;
  id('pause').textContent = paused ? 'Продолжить' : 'Пауза';
}

function report() {
  const g = view?.__greybox;
  const runtime = view?.cascadeDebugFrame;
  return {
    startedAt: requested,
    lastCheckpoint: latest ?? null,
    paused,
    error: failure ? {message: failure.message, stack: failure.stack} : null,
    browserErrors: runtime?.errors ?? [],
    gameNotifications: runtime?.notifications ?? [],
    routeResult: result ?? null,
    scene: g?.yard ? {
      elapsed: g.S.clock,
      player: g.P.pos.toArray(),
      camera: g.camera.position.toArray(),
      platform: g.S.plat,
      instruction: view.document.getElementById('note')?.textContent ?? null,
      target: g.hover?.data?.name ?? null,
      steps: g.S.marks,
      flight: JSON.parse(g.yard.travel()),
      combat: JSON.parse(g.yard.combat()),
      inventory: JSON.parse(g.yard.view()),
    } : null,
    browser: navigator.userAgent,
  };
}

function refresh() {
  if (id('report').open) state.textContent = JSON.stringify(report(), null, 2);
}

function openFrame() {
  const frame = document.createElement('iframe');
  frame.title = 'Игровая сцена «Первый день»';
  frame.src = '/scene.html';
  id('viewport').replaceChildren(frame);
  const child = frame.contentWindow;
  view = child;
  return new Promise((resolve, reject) => {
    const started = performance.now();
    function check() {
      if (child.__greybox?.yard && child.cascadeDebugFrame) resolve(child);
      else if (performance.now() - started > 10000) reject(new Error('Сцена или WASM не запустились за 10 секунд'));
      else setTimeout(check, 50);
    }
    check();
  });
}

async function start(stage, full = false) {
  if (busy) return;
  requested = full ? 'full-route' : stage;
  latest = failure = result = undefined;
  busy = true;
  paused = true;
  buttons();
  message(full ? 'Проверяю маршрут А и Б…' : 'Подготавливаю «' + labels.get(stage) + '»…');
  try {
    view = await openFrame();
    const game = view.__greybox;
    const runtime = view.cascadeDebugFrame;
    game.enter();
    runtime.draw(1000 / 60);
    result = runRoute(game, {
      assert,
      view,
      combat: full || stage.startsWith('expedition') || ['outpost', 'ambush', 'repair'].includes(stage),
      stop: full ? undefined : stage,
      reached: (key) => { latest = key; },
    });
    if (!full) assert.equal(result.checkpoint, stage, 'Контрольная точка не достигнута');
    if (view.matchMedia('(pointer: coarse)').matches) view.document.getElementById('go').click();
    runtime.draw(0);
    message(full ? 'Маршрут А и Б прошёл. Симуляция на паузе.' : labels.get(stage) + '. Точка готова. Нажми «Продолжить», затем щёлкни по сцене.');
  } catch (error) {
    view?.cascadeDebugFrame?.pause();
    failure = error;
    id('report').open = true;
    message('Сбой. ' + error.message, true);
  } finally {
    busy = false;
    buttons();
    refresh();
  }
}

id('open').onclick = () => start(selector.value);
id('run').onclick = () => start(selector.value, true);
id('pause').onclick = () => {
  const runtime = view.cascadeDebugFrame;
  paused = !paused;
  if (paused) runtime.pause();
  else runtime.resume();
  buttons();
  message(paused ? 'Симуляция на паузе.' : 'Симуляция запущена.');
  refresh();
};
id('step').onclick = () => { view.cascadeDebugFrame.draw(1000 / 60); refresh(); };
id('reset').onclick = () => {
  view.__greybox.keys.clear();
  view.document.exitPointerLock?.();
  message('Нажатия сброшены. Щёлкни по сцене, чтобы вернуть управление.');
};
id('copy').onclick = async () => {
  const json = JSON.stringify(report(), null, 2);
  try {
    await navigator.clipboard.writeText(json);
    message('Отчёт скопирован.');
  } catch {
    id('report').open = true;
    state.textContent = json;
    const range = document.createRange();
    range.selectNodeContents(state);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    message('Отчёт выделен. Нажми Ctrl+C, чтобы скопировать.');
  }
};
id('report').ontoggle = refresh;
setInterval(refresh, 500);
start(selector.value);
