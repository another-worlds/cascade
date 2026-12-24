// Plays demo tests on a built page, in one process and on one page (ADR 0101).
// Sessions start it as `node scripts/check.mjs demo`, which gives every scene a
// process of its own; README.md tells how to write a test and read the report.
//
// Usage: node --enable-source-maps apps/mvp/demo/run.mjs DIST [--only=scene|test,…] [--commit=SHA] [--json=FILE]
//   --commit  the page was built from this commit (past.mjs), not from this working copy
import {readdirSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {openNodePage} from '../tools/node-page.mjs';
import {Fault, createPlayer} from './player.mjs';
import {lastGreen, remember, stateOf, words} from './report.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
/** All tests of all scenes, in the order of the files. */
export async function tests() {
  const out = [], seen = new Set();
  for (const f of readdirSync(join(HERE, 'scenes')).filter((x) => x.endsWith('.mjs')).sort()) {
    const {default: s} = await import(pathToFileURL(join(HERE, 'scenes', f)).href), scene = f.slice(0, -4);
    for (const t of s.tests) {
      if (seen.has(t.id)) throw new Error(`два теста зовутся ${t.id}`);
      seen.add(t.id); out.push({...t, scene, title: s.title, look: t.look ?? s.look});
    }
  }
  return out;
}
export const pick = (all, only) => (only?.length ? all.filter((t) => only.includes(t.scene) || only.includes(t.id)) : all);

/** What a thrown thing means: whose fault, in which file. */
function judge(e) {
  if (e instanceof Fault) return {whose: e.whose, what: e.message, instead: e.more == null ? null : typeof e.more === 'string' ? e.more : JSON.stringify(e.more).slice(0, 400)};
  const frames = String(e?.stack ?? e).split('\n').map((l) => /apps[\\/]mvp[\\/]((?:src|demo|tools)[\\/][^:?]+)[^:]*:(\d+)/.exec(l)).filter(Boolean).map((m) => [m[1].replaceAll('\\', '/'), m[2]]);
  const [f, line] = frames[0] ?? [], src = f && `apps/mvp/${f}:${line}`, text = String(e?.message ?? e).split('\n')[0].slice(0, 300);
  return f && !f.startsWith('src') ? {whose: 'test', what: 'тест доходит до конца', instead: `ошибка в нём самом: ${text} (${src})`} : {whose: 'game', what: 'игра не должна спотыкаться', instead: `${text}${src ? ` (${src})` : ''}`, src: src ?? null};
}
async function open(dist) { const page = await openNodePage(dist, '?debug&fixed=1'); page.errors.length = 0; return page; }
async function play(t, page) {
  const M = globalThis.__mvp;
  let p = null;
  try {
    if (!M.debug.jump(t.start)) throw new Fault('test', `старт отладчика ${t.start} на месте`, 'такого старта нет');
    p = createPlayer(); p.wait(0.4); M.game.g.toast = null;
    await t.play(p);
    p.after();
    if (page.errors.length) throw new Fault('game', 'игра не должна писать ошибок', page.errors[0]);
    return null;
  } catch (e) {
    const r = {test: t, ...judge(e)};
    try { r.at = p?.scene(); } catch { /* the page is too broken to tell */ }
    return r;
  } finally { page.errors.length = 0; try { M.input(Object.fromEntries([...M.game.g.keys].map((k) => [k, false]))); M.autopilot.stop(); } catch { /* as above */ } }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dist = args.find((a) => !a.startsWith('--')), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split(/=(.*)/s)));
  if (!dist) { console.error('usage: node apps/mvp/demo/run.mjs DIST [--only=scene|test,…]'); process.exit(2); }
  const list = pick(await tests(), opt.only?.split(',')), state = stateOf(opt.commit), t0 = Date.now(), done = [], left = [], reds = [], s = (t) => +((Date.now() - t) / 1000).toFixed(1);
  if (!list.length) { console.error(`нет такой сцены и такого теста: ${opt.only}`); process.exit(2); }
  let page = null, opened = 0;
  try { page = await open(dist); opened = s(t0); } catch (e) { const j = judge(e); reds.push({test: {id: 'open', name: 'Игра открывается', scene: list[0].scene, look: ['apps/mvp/src/main.mjs']}, ...j, what: 'страница игры открывается и первый кадр готов'}); }
  const has = page && new Set(globalThis.__mvp.debug.list().map((e) => e.id));
  let again = 3; // a red test is played once more on a page of its own; of many reds only the first
  for (const [n, t] of page ? list.entries() : []) {
    if (!has.has(t.start)) {
      // Never been here: another branch. Has been here and is gone: somebody took the place away.
      if (lastGreen(t.id, state.commit)) reds.push({test: t, whose: 'game', what: `место «${t.start}» в игре`, instead: 'раньше тест здесь проходил, теперь такого старта у отладчика нет'}); else left.push(t);
      continue;
    }
    console.log(`… ${t.id}`);
    const t1 = Date.now();
    let r = await play(t, page);
    const took = s(t1);
    if (r && n && again-- > 0) {
      page = await open(dist);
      const one = await play(t, page);
      if (one) r = one; else r = {...r, whose: 'unclear', alone: `Один, на чистой странице, он проходит: ему мешает то, что осталось после «${list[n - 1].name}». Или игра не убирает за собой, или тест рассчитывает на чистое место.`};
    }
    if (r) reds.push(r); else { done.push({id: t.id, s: took}); if (!state.dirty.length) remember(t.id, state.commit); }
    console.log(`${r ? '✗' : '✓'} ${t.name} · ${took} с`);
  }
  for (const r of reds) console.log(`\n${words(r, state)}`);
  if (left.length) console.log(`\nне сыграны, таких мест в этой ветке нет: ${left.map((t) => t.id).join(', ')}`);
  if (opt.json) writeFileSync(opt.json, JSON.stringify({s: s(t0), opened, done, left: left.map((t) => t.id), reds: reds.map((r) => ({id: r.test.id, whose: r.whose, text: words(r, state)}))}, null, 1));
  console.log(`\n${reds.length ? 'КРАСНЫЙ' : 'ЗЕЛЁНЫЙ'} ${done.length} из ${done.length + reds.length}, ${s(t0)} с (открытие ${opened} с)`);
  process.exit(reds.length ? 1 : 0);
}
