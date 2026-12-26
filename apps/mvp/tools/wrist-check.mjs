// The wristband's check: opens the page headless, raises the band as a player
// does (Tab, the mouse, the left button, the wheel, the number keys) and
//   1. clicks through what the band is for: walk with it up, take a story, be
//      led to it, zoom from the system to the place, plan a road and a quantum
//      jump, take a thing to the hand and put it back, turn the ship's figure,
//      show a message on the map, put the band away; then the money: take a
//      freight job and a norm, give a job back, take the pay of a shift, look
//      at an organisation, pay a fine;
//   2. measures every text of every page in the real world and on a hard day
//      (src/wrist/mock.mjs): nothing leaves its field, no text lies on another,
//      the smallest is at least 22 px on a 1920 × 1080 frame, its contrast on
//      the finished picture is at least 4.5 (3 for letters of 30 px and more);
//      each page, painted by its changed parts (src/ui/sheet.mjs), is the same
//      picture as the page painted whole, and so are the boards of the district
//      (the soft edge of a curve cut in two may differ a little, a letter not);
//   3. counts redraws: none while the band is down or still, at most 13 a
//      second on the live map;
//   4. saves pictures: bright ground, a dark room, the cockpit, a vehicle, the
//      maps of the city and of the stations.
//
// Usage: node tools/wrist-check.mjs BUILD_DIR OUT_DIR [--shots=0] [--node] [--only=steps,pages,places,towns,fov,boards,rate]
// Prints the results, writes OUT_DIR/wrist-check.json, exits 1 on a failure.
//   --node: without a browser (tools/node-page.mjs), in a minute: the player's
//   steps and every page drawn once, no pictures and no contrast.
//   --widths=FILE with --node: the font's advance widths, {weight: {letter: em}},
//   then the fields and the sizes are measured too.
// Environment: PLAYWRIGHT, CHROME, GPU (tools/browser.mjs).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';
import {mockState} from '../src/wrist/mock.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/wrist-check.mjs BUILD_DIR OUT_DIR [--shots=0] [--node]'); process.exit(2); }
const WIDTHS = args.find((a) => a.startsWith('--widths='))?.slice(9) ?? null;
const ONLY = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null, part = (n) => !ONLY || ONLY.includes(n);
const NODE = args.includes('--node'), SHOTS = !NODE && !args.includes('--shots=0');
const MIN_PX = 22, MIN_CONTRAST = 4.5, LARGE_PX = 30, LARGE_CONTRAST = 3, W = 1920, H = 1080;
/**
 * Painted by parts against painted whole: how many points may differ by more
 * than 96 of 255 and by more than 6. A line cut by the edge of a part gets a
 * slightly other soft edge there; a letter that is missing has far more points.
 */
const PART = [24, 3000];
await mkdir(outDir, {recursive: true});

const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  let body;
  try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const bare = NODE ? await import('./node-page.mjs') : null, browser = NODE ? null : await launchBrowser();
const report = {steps: [], pages: [], fails: [], errors: [], cut: {}};
const fail = (s) => { report.fails.push(s); console.log('FAIL', s); };

/* eslint-disable no-undef */
/** In the page: the helpers of the check. */
function setup([MIN, CONTRAST, LARGE, LARGE_C]) {
  const M = window.__mvp, g = M.game.g, w = g.devices.wrist, R = M.region;
  const shot = document.createElement('canvas'); shot.width = innerWidth; shot.height = innerHeight;
  const sx = shot.getContext('2d', {willReadFrequently: true});
  const lin = new Float64Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const T = window.__wc = {
    M, g, w, R,
    key(code) { M.input({[code]: true}); M.input({[code]: false}); },
    run(s) { M.advance(s); M.settle(1); },
    open(jump) { if (jump) { M.debug.jump(jump); M.advance(0.2); } if (!w.open) T.key('Tab'); T.run(0.5); return w.open; },
    /** Everything written on the open page: does it fit, does it read. */
    texts(pixels = true) {
      w.panel.ui.audit = []; w.redraw(); M.settle(1);
      const list = w.panel.ui.audit; w.panel.ui.audit = null;
      const cv = M.view.renderer.domElement;
      if (pixels) { M.settle(1); sx.drawImage(cv, 0, 0, shot.width, shot.height); }
      const out = {n: 0, minPx: 1e9, minAt: '', minC: 1e9, minCAt: '', bad: [], cut: []}, boxes = [];
      for (const t of list) {
        if (!t.s.trim()) continue;
        const top = t.y - t.size * 0.74, low = t.y + t.size * 0.2;
        if (t.clip && (low < t.clip[1] + 2 || top > t.clip[3] - 2 || t.x1 < t.clip[0] || t.x0 > t.clip[2])) continue; // scrolled away
        out.n++;
        const f = t.field, part = t.clip && (top < t.clip[1] || low > t.clip[3]);
        if (t.x0 < f[0] - 1.5 || t.x1 > f[2] + 1.5) out.bad.push(`«${t.s}» выходит из поля вбок на ${Math.round(Math.max(f[0] - t.x0, t.x1 - f[2]))}`);
        if (!part && !t.clip && (top < f[1] - 2 || low > f[3] + 3)) out.bad.push(`«${t.s}» выходит из поля по высоте на ${Math.round(Math.max(f[1] - top, low - f[3]))}`);
        if (t.cut) out.cut.push(t.s);
        if (part) continue;
        const xm = (t.x0 + t.x1) / 2, a = w.band.project(xm, t.y, M.view.camera, shot.width, shot.height), b = w.band.project(xm, t.y - t.size, M.view.camera, shot.width, shot.height);
        const px = Math.hypot(a[0] - b[0], a[1] - b[1]) * 1080 / shot.height;
        if (px < out.minPx) { out.minPx = px; out.minAt = t.s; }
        if (px < MIN - 0.05) out.bad.push(`«${t.s}» ${px.toFixed(1)} px`);
        // The contrast on the finished frame: the ground is the box's middle brightness, the letters its far end.
        const c = [[t.x0, top], [t.x1, top], [t.x0, t.y], [t.x1, t.y]].map((p) => w.band.project(p[0], p[1], M.view.camera, shot.width, shot.height));
        const x0 = Math.max(0, Math.floor(Math.min(...c.map((p) => p[0])))), x1 = Math.min(shot.width, Math.ceil(Math.max(...c.map((p) => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...c.map((p) => p[1])))), y1 = Math.min(shot.height, Math.ceil(Math.max(...c.map((p) => p[1]))));
        if (pixels && x1 - x0 > 3 && y1 - y0 > 3) {
          const d = sx.getImageData(x0, y0, x1 - x0, y1 - y0).data, L = new Float64Array(d.length / 4);
          for (let i = 0; i < L.length; i++) L[i] = 0.2126 * lin[d[i * 4]] + 0.7152 * lin[d[i * 4 + 1]] + 0.0722 * lin[d[i * 4 + 2]];
          L.sort();
          const q = (k) => L[Math.min(L.length - 1, Math.floor(L.length * k))], mid = q(0.4), hi = q(0.985), lo = q(0.015);
          const k = Math.max((hi + 0.05) / (mid + 0.05), (q(0.6) + 0.05) / (lo + 0.05));
          if (k < out.minC && px < LARGE) { out.minC = k; out.minCAt = t.s; }
          if (k < (px < LARGE ? CONTRAST : LARGE_C)) out.bad.push(`«${t.s}» контраст ${k.toFixed(1)}`);
        }
        boxes.push([t.x0, top, t.x1, t.y, t.s]);
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 4) out.bad.push(`«${a[4]}» и «${b[4]}» лежат друг на друге`);
      }
      return out;
    },
    /** A made-up district over the real one: law wanted | prison | free, or null for the real state. */
    mock(fn, o) {
      if (!T.refresh) { T.refresh = R.refresh; R.refresh = () => { T.refresh(); if (T.made) R.st = T.made(R.data, R.st, g.t, T.o); }; }
      T.made = o ? fn : null; T.o = o; R.refresh();
    },
  };
  return true;
}

/** In the page: what a player does with the band. Each step: [name, ok, words]. */
function play() {
  const {M, g, w, R, key, run} = window.__wc, out = [];
  const step = (name, fn) => { let r; try { r = fn(); } catch (e) { r = `ошибка: ${e.message}`; } out.push([name, r === true || (Array.isArray(r) && r[0] === true), Array.isArray(r) ? String(r[1]) : r === true ? '' : String(r)]); };
  const click = (id) => { const ok = w.click(id); run(0.12); return ok; };
  const has = (id) => !!w.find(id);
  const m = w.model;

  step('Tab поднимает руку за 0,3 с', () => { key('Tab'); M.advance(0.3); M.settle(1); return w.open && w.k > 0.99; });
  step('с поднятым браслетом тело идёт, мир идёт', () => {
    const p = g.body.pos.slice(), t = g.t, s = M.game.ship.t;
    M.input({KeyS: true}); M.advance(1); M.input({KeyS: false}); M.settle(1);
    const d = Math.hypot(g.body.pos[0] - p[0], g.body.pos[2] - p[2]);
    return [d > 0.4 && d < 3 && g.t - t > 0.99 && M.game.ship.t - s > 0.99, `${d.toFixed(2)} м за секунду`];
  });
  step('мышь ведёт курсор, взгляд стоит', () => { const c = w.cursor, y = g.body.yaw; M.input({dx: 60, dy: 20}); const e = w.cursor; return [e[0] > c[0] + 50 && e[1] > c[1] + 10 && g.body.yaw === y, `${Math.round(e[0] - c[0])} × ${Math.round(e[1] - c[1])}`]; });
  step('клавиши 1–8 открывают приложения', () => { const got = []; for (let i = 1; i <= 8; i++) { key(`Digit${i}`); run(0.1); got.push(w.page + 1); } return [got.join('') === '12345678', got.join(' ')]; });
  step('полоса слева открывает приложения', () => { const ids = w.apps.map((a) => a.id), got = ids.filter((id) => { click(`app:${id}`); return w.app.id === id; }); return [got.length === 8, got.join(' ')]; });
  step('правая кнопка — назад', () => { click('app:tasks'); click('app:law'); key('Mouse2'); return w.app.id === 'tasks'; });

  // A story: taken on the band, it leads by itself.
  let story = null;
  step('взять историю из доступных', () => {
    click('app:tasks'); click('tab:open');
    story = m.tasks().find((t) => t.src === 'story' && t.group === 'open');
    if (!story) return 'нет открытых историй';
    click(`task:${story.id}`);
    if (!click('task:take')) return 'нет кнопки «Взять»';
    run(1.2);
    return [m.tasks().find((t) => t.id === story.id)?.group === 'active', story.title];
  });
  step('история ведёт к первому шагу', () => { const t = m.tasks().find((x) => x.id === story?.id), G = w.guide(); return [!!m.target && !!G && Number.isFinite(G.dist) && !!G.turn?.dir, `${t?.now?.text ?? ''} → ${G?.name}, ${Math.round(G?.dist)} м`]; });
  step('«Показать на карте» открывает карту на цели', () => { click('app:tasks'); if (!has('task:map')) return 'нет кнопки'; click('task:map'); return [w.app.id === 'map', w.map.scale()]; });

  step('колесо ведёт от системы до места без разрывов', () => {
    const r = w.map.rect, seen = [];
    w.hover(r.x + r.w / 2, r.y + r.h / 2);
    const note = () => { const s = w.map.scale(); if (seen[seen.length - 1] !== s) seen.push(s); };
    for (let i = 0; i < 60 && w.map.scale() !== 'system'; i++) { M.wheel(1); M.advance(0.12); }
    note();
    for (let i = 0; i < 80 && w.map.scale() !== 'place'; i++) { M.wheel(-1); M.advance(0.12); note(); }
    M.settle(1);
    return [seen.join(' ') === 'system district place', seen.join(' → ')];
  });
  step('масштабы кнопками', () => { const got = ['system', 'district', 'place'].filter((s) => { click(`scale:${s}`); run(0.4); return w.map.scale() === s; }); return [got.length === 3, got.join(' ')]; });
  step('фильтры места', () => { click('scale:place'); run(0.4); const ids = ['work', 'trade', 'water', 'rest', 'move', 'all'], got = ids.filter((f) => { click(`filter:${f}`); return w.map.filter === f; }); return [got.length === ids.length, got.join(' ')]; });
  step('слои округа', () => { click('scale:district'); run(0.4); const ids = ['stock', 'danger', 'work', 'traffic'], got = ids.filter((f) => { click(`layer:${f}`); return w.map.layer === f; }); return [got.length === ids.length, got.join(' ')]; });
  step('округ — модель: левая вертит, правая двигает, просто правая — назад', () => {
    click('scale:district'); run(1);
    const V = w.map.volume, r = w.map.rect;
    if (!V?.group.visible) return 'модели нет';
    let at = null;
    for (let y = r.y + r.h * 0.8; y > r.y + r.h * 0.3 && !at; y -= 23) if (w.hover(r.x + r.w * 0.5, y) === 'map') at = y;
    if (!at) return 'нет свободного места на карте';
    const yaw = V.cam.yaw; M.input({Mouse0: true}); M.input({dx: 120}); w.release(0); M.input({Mouse0: false}); run(0.2);
    const turned = V.cam.yaw - yaw;
    w.hover(r.x + r.w * 0.5, at);
    const c = [w.map.cam.cx, w.map.cam.cz]; M.input({Mouse2: true}); M.input({dx: 90}); w.release(2); M.input({Mouse2: false}); run(0.2);
    const slid = Math.hypot(w.map.cam.cx - c[0], w.map.cam.cz - c[1]), stays = w.app.id === 'map';
    w.hover(r.x + r.w * 0.5, at); M.input({Mouse2: true}); w.release(2); M.input({Mouse2: false}); run(0.2);
    const left = w.app.id !== 'map';
    V.cam.yaw = yaw; click('app:map'); click('scale:district'); run(0.6);
    return [Math.abs(turned) > 0.2 && slid > 200 && stays && left, `${(turned * 57.3).toFixed(0)}°, ${Math.round(slid)} м${left ? '' : ', назад не ушло'}`];
  });
  step('путь по дорогам к узлу', () => {
    const it = w.map.items.filter((i) => i.kind === 'node').sort((a, b) => b.d - a.d).find((i) => has(`row:${i.id}`));
    if (!it) return 'нет узлов в списке';
    click(`row:${it.id}`);
    if (!click('card:lead')) return 'нет кнопки «Проложить путь»';
    const r = w.route, G = w.guide();
    return [w.target?.id === it.id && r?.pts.length > 5 && r.len >= it.d * 0.98 && r.eta > 0 && Math.abs(G.dist - r.len) < 80, `${it.name}: ${Math.round(r?.len)} м, поворот ${G?.turn?.dir} через ${Math.round(G?.turn?.in)} м`];
  });
  step('цель квантового прыжка', () => {
    click('scale:system'); run(0.4);
    const it = w.map.items.find((i) => i.dest === 'station');
    if (!it) return 'нет станции в списке';
    click(`go:${it.id}`); run(0.1);
    return [g.dests[g.sel]?.id === 'station' && !!m.jump, `${g.dests[g.sel]?.id}`];
  });
  step('снять цель', () => { click('scale:district'); run(0.4); click('target:clear'); return w.target === null && w.route === null; });

  step('вещь с пояса в руку и обратно', () => {
    click('app:things');
    const p = m.person(), i = (p.belt ?? []).findIndex((t) => t);
    if (i < 0) return [true, 'пояс пуст, проверить нечего'];
    const id = p.belt[i].id;
    click(`slot:belt${i}`);
    const hot = w.panel.hots.filter((h) => /^thing:/.test(h.id)).map((h) => h.id);
    const draw = hot.find((h) => w.panel.hots.find((x) => x.id === h).hint === 'Взять в руку');
    click(draw); run(0.2);
    const inHand = m.person().hand?.id === id;
    click('slot:hand');
    const stow = w.panel.hots.find((x) => /^thing:/.test(x.id) && x.hint === 'Убрать');
    if (stow) click(stow.id);
    run(0.2);
    return [inHand && m.person().hand?.id !== id, `${p.belt[i].name}: ${inHand ? 'в руке' : 'не взята'}, ${m.person().hand ? 'осталась' : 'убрана'}`];
  });
  step('фигура судна вертится под рукой', () => {
    click('app:ships'); run(0.9);
    const p = w.find('holo');
    if (!p) return 'нет фигуры';
    const o = w.band.holo.group.children[1], a = o.rotation.y;
    w.hover(p[0], p[1]); M.input({Mouse0: true}); M.input({dx: 160}); M.advance(0.05); const b = o.rotation.y; w.release(); M.input({Mouse0: false});
    return [w.band.holo.group.visible && Math.abs(b - a) > 0.4, `${((b - a) * 57.3).toFixed(0)}°`];
  });
  step('«На карте» показывает судно', () => { if (!click('car:map')) return 'нет кнопки'; return w.app.id === 'map'; });
  step('сообщения читаются', () => { click('app:comm'); const n = m.messages().length; const h = w.panel.hots.find((x) => /^msg:/.test(x.id)); if (h) click(h.id); return [w.app.id === 'comm' && m.unread === 0, `${n}`]; });

  // How often it draws.
  step('Tab опускает руку, рисования нет', () => {
    key('Tab'); M.advance(0.7); M.settle(1);
    const d = w.draws, v = w.band.tex.version;
    for (let i = 0; i < 40; i++) M.liveFrame(1 / 60);
    return [!w.open && w.k === 0 && w.draws === d && w.band.tex.version === v, `${w.draws - d} за 40 кадров`];
  });
  step('M открывает карту с ходу', () => { key('KeyM'); run(0.4); const ok = w.open && w.app.id === 'map'; key('Tab'); M.advance(0.6); return ok; });
  void R;
  return out;
}
/** In the page: work and money, with the cursor, on the core's own offers. */
function money() {
  const {M, g, w, R, run} = window.__wc, out = [], m = w.model;
  const step = (name, fn) => { let r; try { r = fn(); } catch (e) { r = `ошибка: ${e.message}`; } out.push([name, r === true || (Array.isArray(r) && r[0] === true), Array.isArray(r) ? String(r[1]) : r === true ? '' : String(r)]); };
  const click = (id) => { const ok = w.click(id); run(0.2); return ok; };
  const stage = (scenario, name) => { const r = JSON.parse(R.core.act(JSON.stringify({kind: 'debug_setup', scenario, stage: name}))); R.refresh(); M.advance(0.4); M.settle(1); return r.ok !== false; };
  /** The row of a task in the open list, scrolled to when it is lower. */
  const find = (t) => { click('app:tasks'); click('tab:open'); w.hover(500, 600); const there = () => w.panel.hots.some((h) => h.id === `task:${t.id}`) && w.find(`task:${t.id}`); for (let i = 0; i < 40 && !there(); i++) { M.wheel(1); M.advance(0.12); M.settle(1); } return !!there() && click(`task:${t.id}`); };
  if (!w.open) window.__wc.key('Tab');
  run(0.4);
  let job = null;
  step('взять перевозку с браслета', () => {
    job = m.tasks().find((t) => t.src === 'job' && t.group === 'open');
    if (!job) return 'сеть не даёт перевозок';
    if (!find(job)) return 'строки нет в списке';
    if (!click('task:take')) return 'нет кнопки «Взять»';
    run(1);
    const now = m.tasks().find((t) => t.id === job.id);
    return [now?.group === 'active' && m.trackedTask()?.id === job.id && !!m.target, `${job.title}: ${now?.now?.text ?? ''}${now?.group === 'active' ? '' : ` (${g.toast?.a}: ${g.toast?.b})`}`];
  });
  step('отказаться можно только вторым нажатием', () => {
    if (!click('task:drop')) return 'нет кнопки «Отказаться»';
    const still = m.tasks().find((t) => t.id === job.id)?.group === 'active';
    click('task:drop'); run(0.4);
    const t = m.tasks().find((x) => x.id === job.id);
    return [still && t?.group !== 'active', t?.group ?? 'снята с досок'];
  });
  step('взять норму с браслета', () => {
    const t = m.tasks().find((x) => x.src === 'norm' && x.group === 'open');
    if (!t) return 'узлы не дают норм';
    if (!find(t) || !click('task:take')) return 'не взять';
    run(0.6);
    const now = m.tasks().find((x) => x.id === t.id), ok = now?.group === 'active' && !!now.target;
    click('task:drop'); click('task:drop');
    return [ok, `${t.title}: ${now?.target?.name ?? 'без места'}`];
  });
  step('расчёт за смену приходит на браслет', () => {
    if (!stage('story_shift', 'sorter_done')) return 'смена не отработана';
    const was = m.wallet;
    if (!w.open) window.__wc.key('Tab');
    run(0.5); click('app:tasks'); click('tab:active');
    const t = m.tasks().find((x) => x.claim);
    if (!t) return 'расчёта нет';
    click(`task:${t.id}`);
    if (!click('task:claim')) return 'нет кнопки «Получить расчёт»';
    run(0.4);
    return [m.wallet > was, `+${m.wallet - was} кр`];
  });
  step('организация открывается карточкой', () => { click('app:law'); const o = m.ranks()[1]; click(`org:${o.id}`); const ok = has('law:close'); click('law:close'); return [ok && !has('law:close'), o.name]; });
  step('штраф платится с браслета', () => {
    if (!stage('story_prison', 'records')) return 'записи не завести';
    const l = m.law();
    if (!(l.fine > 0)) return 'штрафа нет';
    if (m.wallet < l.fine) R.core.act(JSON.stringify({kind: 'debug_setup', scenario: 'trade', stage: 'market'})), R.refresh(), M.advance(0.4);
    if (!w.open) window.__wc.key('Tab');
    run(0.5); click('app:home'); click('app:law');
    const was = m.wallet, fine = m.law().fine;
    if (!click('law:pay')) return `нет кнопки «Оплатить» (штраф ${fine}, счёт ${was})`;
    run(0.6);
    return [m.law().fine === 0 && m.wallet === was - fine, `штраф ${fine} кр, было ${was}, стало ${m.wallet}`];
  });
  void g;
  return out;
  function has(id) { return !!w.find(id); }
}
/** In the page without a browser: measure the letters of the band by the font's own widths. */
function ruler(widths) {
  const c = window.__wc.w.panel.ui.ctx, all = Object.keys(widths).map(Number);
  c.measureText = (s) => {
    const m = /(?:(\d+)\s+)?([\d.]+)px/.exec(c.font), weight = Number(m[1] ?? 400), t = widths[all.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a))];
    let em = 0;
    for (const ch of String(s)) em += t[ch] ?? 0.85;
    return {width: em * Number(m[2])};
  };
}
/** Redraws a second on a page, live, in real time. */
async function rate(page) {
  const {M, w, key} = window.__wc;
  if (!w.open) key('Tab');
  w.setPage(page); M.advance(0.5); M.settle(2);
  const d = w.draws, t0 = performance.now(), cost = [];
  while (performance.now() - t0 < 2000) await new Promise((r) => requestAnimationFrame(() => { const a = performance.now(); M.liveFrame(1 / 60); cost.push(performance.now() - a); r(); }));
  cost.sort((a, b) => a - b);
  return {perSecond: +((w.draws - d) / 2).toFixed(1), frames: cost.length, p50: +cost[cost.length >> 1].toFixed(1), p99: +cost[Math.floor(cost.length * 0.99)].toFixed(1)};
}
/* eslint-enable no-undef */

/** The states of the pages that are read through: [name, what to do in the page]. */
const READ = [
  ['Главная', 'w.setPage(0)'],
  ['Задания, активные', "w.setPage(1); w.click('tab:active')"], ['Задания, перевозка', "{ const t = w.model.tasks().find((q) => q.src === 'job' && q.group === 'active'); if (t) w.click('task:' + t.id); }"], ['Задания, норма', "{ const t = w.model.tasks().find((q) => q.src === 'norm' && q.group === 'active'); if (t) w.click('task:' + t.id); }"], ['Задания, доступные', "w.click('tab:open')"], ['Задания, завершённые', "w.click('tab:done')"],
  ['Карта, округ', "w.setPage(2); w.map.setScale('district')"], ['Карта, запасы', "w.click('layer:stock')"], ['Карта, опасность', "w.click('layer:danger')"], ['Карта, работа', "w.click('layer:work')"],
  ['Карта, узел', "w.click('layer:traffic'); { const i = w.map.items.findIndex((q) => q.kind === 'node'); if (i >= 0) w.map.choose(i); }"],
  ['Карта, место', "w.map.setScale('place')"], ['Карта, точка места', 'if (w.map.items.length) w.map.choose(0)'],
  ['Карта, система', "w.map.setScale('system')"], ['Карта, цель прыжка', "{ const i = w.map.items.findIndex((q) => q.dest); if (i >= 0) w.map.choose(i); }"],
  ['Сеть, по товару', "w.setPage(3); w.click('tab:good')"], ['Сеть, по узлу', "w.click('tab:node')"], ['Сеть, рейсы', "w.click('tab:runs')"],
  ['Сеть, порты', "w.click('tab:ports')"], ...['station', 'belt_station', 'settlement'].map((p) => [`Сеть, порты: ${p}`, `w.click('net:p:${p}')`]),
  ['Вещи', 'w.setPage(4)'], ['Вещи, выбрана', "w.click('slot:belt0')"],
  ['Транспорт, судно', "w.setPage(5); w.click('veh:ship')"], ['Транспорт, машина', "{ const h = w.panel.hots.find((q) => /^veh:v/.test(q.id)); if (h) w.click(h.id); }"], ['Транспорт, ремонтник', "w.click('veh:v_rover1'); w.click('car:aid')"],
  ['Допуск', 'w.setPage(6)'], ['Допуск, организация', "w.click('org:pereval')"], ['Связь', 'w.setPage(7)'],
];
const WORLDS = [['настоящий мир', null], ['розыск', {law: 'wanted', raiders: true}], ['каторга', {law: 'prison'}], ['донос', {law: 'report'}]];
const PLACES = [['светлый грунт', 'settlement-pad-1'], ['тёмная комната', 'city-home-wake'], ['кабина', 'settlement-pad-1-seat'], ['за рулём', 'car-rover'], ['орбита', 'orbit'], ['станция', 'station-hall']];

/** The map of the places without roads (ADR 0087), from the flat in the city: [name, what to do in the page]. */
const LEAD = (find) => `{ const it = w.map.items.find((q) => ${find}); if (!it) throw new Error('нет точки'); w.map.choose(w.map.items.indexOf(it)); w.map.clearTarget(true); w.map.lead(it); }`;
const TOWNS = [
  ['город', "w.map.openBase('city')"], ['весь город', "w.map.setScale('district')"], ['путь к терминалу', `w.map.openBase('city'); ${LEAD("q.kind === 'contracts'")}`],
  ['путь поездом', LEAD("q.kind === 'stop' && q.d > 500")], ['к своему судну', LEAD("q.id === 'ship'")], ['план дома', "w.map.clearTarget(true); w.map.openBase('city'); w.map.setScale('place')"],
  ['станция из города', "w.map.openBase('station')"], ['часть станции', "w.map.choose(w.map.items.findIndex((q) => q.kind === 'part' && !q.part.main))"], ['план станции', "w.map.setScale('place')"],
  ['цель на станции', `w.map.openBase('station'); ${LEAD("q.kind === 'contracts'")}`], ['путь к судну', "w.map.openBase('city')"], ['поясная станция', "w.map.clearTarget(true); w.map.openBase('belt_station')"], ['луна из города', "w.map.openBase('district')"],
];

try {
  const page = NODE ? await bare.openNodePage(build) : await browser.newPage({viewport: {width: W, height: H}});
  if (NODE) report.errors = page.errors;
  else {
    await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/Program Info Log/.test(m.text())) report.errors.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + (e.stack ?? e.message)));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {timeout: 300_000}); // a busy computer builds the shaders for minutes
    await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180_000});
  }
  await page.evaluate(setup, [MIN_PX, MIN_CONTRAST, LARGE_PX, LARGE_CONTRAST]);
  if (NODE && WIDTHS) await page.evaluate(ruler, JSON.parse(await readFile(WIDTHS, 'utf8')));
  const go = (js) => page.evaluate(`(() => { const {M, g, w, R, run} = window.__wc; ${js}; return 1; })()`);
  const save = async (name) => { if (SHOTS) { await page.evaluate(() => window.__mvp.settle(2)); await page.screenshot({path: join(outDir, `${name}.jpg`), type: 'jpeg', quality: 88}); } };

  // 1. What a player does.
  await go("M.debug.jump('settlement-pad-1'); M.advance(0.3)");
  for (const [name, ok, words] of part('steps') ? await page.evaluate(play) : []) {
    report.steps.push({name, ok, words});
    if (ok) console.log('ok  ', name + (words ? ` (${words})` : '')); else fail(`${name}: ${words}`);
  }

  for (const [name, ok, words] of part('steps') ? await page.evaluate(money) : []) {
    report.steps.push({name, ok, words});
    if (ok) console.log('ok  ', name + (words ? ` (${words})` : '')); else fail(`${name}: ${words}`);
  }
  await go("if (w.open) window.__wc.key('Tab'); M.advance(0.5)");

  // 2. Every page in every world.
  const read = async (name) => {
    if (NODE && !WIDTHS) { await go('w.redraw()'); report.pages.push({name, texts: 0, minPx: 99, contrast: 99, bad: [], cut: []}); return; }
    const r = await page.evaluate((pixels) => window.__wc.texts(pixels), !NODE);
    report.pages.push({name, texts: r.n, minPx: +r.minPx.toFixed(1), minAt: r.minAt, contrast: +r.minC.toFixed(1), contrastAt: r.minCAt, bad: r.bad, cut: r.cut});
    for (const s of r.cut) (report.cut[s] ??= []).push(name);
    for (const b of [...new Set(r.bad)].slice(0, 8)) fail(`${name}: ${b}`);
    if (NODE) return;
    // Twice when they differ: the labels of the map may settle for one more drawing.
    const d = await page.evaluate(([far, many]) => { let r; for (let i = 0; i < 2; i++) { r = window.__wc.w.compare(); if (r.far <= far && r.bad <= many) break; } return {bad: r.bad, far: r.far, most: r.most, box: r.box}; }, PART);
    if (d.far > PART[0] || d.bad > PART[1]) fail(`${name}: по частям нарисовано не то, что целиком: точек ${d.bad}, разница до ${d.most}, место ${d.box}`);
  };
  for (const [world, o] of part('pages') ? WORLDS : []) {
    await page.evaluate(`(() => { const T = window.__wc; T.mock(${mockState}, ${JSON.stringify(o)}); return 1; })()`);
    await go("M.debug.jump('settlement-pad-1'); M.advance(0.2); window.__wc.open()");
    for (const [name, js] of READ) { await go(`${js}; run(0.35); w.hover(1590, 990)`); await read(`${world} · ${name}`); if (o?.law !== 'report' && (o || /Главная|округ|место|судно/.test(name))) await save(`${WORLDS.findIndex((q) => q[0] === world)}-${name.replace(/[^а-яё]+/gi, '-').toLowerCase()}`); }
  }
  // 3. The same band over other views.
  await page.evaluate(() => window.__wc.mock(null, null));
  for (const [name, jump] of part('places') ? PLACES : []) {
    await go(`if (w.open) window.__wc.key('Tab'); M.advance(0.4); M.debug.jump('${jump}'); M.advance(0.3); M.settle(4); window.__wc.open(); w.setPage(0); run(0.3); w.hover(1590, 990)`);
    await read(`${name} · Главная`); await save(`place-${jump}-home`);
    await go('w.setPage(2, {byKey: true}); run(0.6)'); await read(`${name} · Карта`); await save(`place-${jump}-map`);
  }
  if (part('towns')) await go("if (w.open) window.__wc.key('Tab'); M.advance(0.4); M.debug.jump('city-hab'); M.advance(0.3); window.__wc.open(); w.setPage(2, {byKey: true}); for (const id of [...w.map.towns.ids, 'district']) for (let i = 0; i < 3000 && !w.map.volume.has(id); i++) w.map.prepare(8)");
  for (const [name, js] of part('towns') ? TOWNS : []) { await go(`${js}; run(1.6); w.hover(1590, 990)`); await read(`карта города · ${name}`); await save(`town-${TOWNS.findIndex((q) => q[0] === name)}`); }
  // 4. Other angles of view keep the panel's share of the frame.
  for (const fov of part('fov') ? [60, 95] : []) { await go(`M.setFov(${fov}); w.setPage(0); run(0.3); w.hover(1590, 990)`); await read(`угол ${fov}° · Главная`); await save(`fov-${fov}`); }
  await go('M.setFov(75); run(0.1)');
  // The boards of the district: each one with the cursor over ten places of it, one after another.
  if (!NODE && part('boards')) {
    const boards = await page.evaluate(([far, many]) => {
      const {R, M} = window.__wc, bad = [], seen = new Set();
      let n = 0;
      for (const t of R.screens.list) {
        if (seen.has(t.kind + t.place)) continue;
        seen.add(t.kind + t.place);
        for (let i = 0; i < 10; i++) {
          M.game.g.t += 0.31;
          const h = R.screens.byId[t.id].panel.hots, q = h.length ? h[(i * 7) % h.length] : null;
          if (q && i === 5) R.screens.byId[t.id].panel.wheel(1);
          const d = R.screens.compare(t.id, q ? [q.x + q.w * 0.4, q.y + q.h * 0.5] : null);
          if (!d) break;
          n++;
          if (d.far > far || d.bad > many) { bad.push(`${t.id}: точек ${d.bad}, разница до ${d.most}, место ${d.box}`); break; }
        }
      }
      return {n, bad};
    }, PART);
    for (const b of boards.bad) fail(`табло ${b}`);
    console.log(boards.bad.length ? 'FAIL' : 'ok  ', `табло округа по частям и целиком одинаковы (${boards.n} рисунков)`);
  }
  // 5. Redraws and the price of a frame.
  await page.evaluate(`(() => { window.__wc.mock(${mockState}, {law: 'wanted', raiders: true}); return 1; })()`);
  await go("if (w.open) window.__wc.key('Tab'); M.advance(0.4); M.debug.jump('settlement-pad-1'); M.advance(0.2)");
  report.rate = {};
  for (const [name, i, most] of [['Вещи', 4, 4], ['Главная', 0, 6], ['Карта', 2, 13], ['Транспорт', 5, 4]]) {
    if (NODE || !part('rate')) break;
    const r = await page.evaluate(rate, i);
    report.rate[name] = r;
    if (r.perSecond > most) fail(`${name}: ${r.perSecond} перерисовок в секунду, можно ${most}`); else console.log('ok  ', `${name}: ${r.perSecond} перерисовок в секунду, кадр ${r.p50} мс, 99 % — ${r.p99} мс`);
  }
} catch (e) { fail(`проверка прервана: ${e.message.split('\n').slice(0, 4).join(' ')}`); } finally {
  await Promise.race([browser?.close(), new Promise((r) => setTimeout(r, 15_000))]);
  server.close();
}
for (const e of [...new Set(report.errors)].slice(0, 12)) fail(e);
const least = report.pages.reduce((a, b) => (b.minPx < a.minPx ? b : a), {minPx: 1e9}), dim = report.pages.reduce((a, b) => (b.contrast < a.contrast ? b : a), {contrast: 1e9});
report.summary = {pages: report.pages.length, texts: report.pages.reduce((a, b) => a + b.texts, 0), minPx: least.minPx, minAt: `${least.name}: ${least.minAt}`, contrast: dim.contrast, contrastAt: `${dim.name}: ${dim.contrastAt}`, cut: Object.keys(report.cut).length, fails: report.fails.length};
console.log('cut texts:', Object.entries(report.cut).map(([s, at]) => `${s} [${at[0]}]`).join(' | ') || 'none');
console.log(JSON.stringify(report.summary));
await writeFile(join(outDir, 'wrist-check.json'), JSON.stringify(report, null, 1));
if (report.fails.length) process.exitCode = 1;
process.exit(process.exitCode ?? 0); // the page's own timers still run in Node; a browser that hangs must not hold the check
