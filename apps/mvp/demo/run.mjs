// Plays demo tests on a built page, in one process and on one page (ADR 0101).
// Sessions start it as `node scripts/check.mjs demo`, which gives every scene a
// process of its own; README.md tells how to write a test and read the report.
//
// Usage: node --enable-source-maps apps/mvp/demo/run.mjs DIST [--only=scene|test,…] [--commit=SHA|--foreign] [--json=FILE]
//   --commit   the page was built from this commit (past.mjs), not from this working copy
//   --foreign  nobody knows from what the page was built: nothing is remembered of it
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openNodePage} from '../tools/node-page.mjs';
import {createPatience} from '../tools/patience.mjs';
import {Fault, createPlayer} from './player.mjs';
import {lastGreen, oldRed, pick, remember, rememberRed, stateOf, tests, words} from './report.mjs';

/** What a thrown thing means: whose fault, in which file. */
function judge(e) {
  const step = /demo[\\/]scenes[\\/][\w-]+\.mjs:\d+/.exec(String(e?.stack))?.[0].replaceAll('\\', '/');
  if (e instanceof Fault) return {step, whose: e.whose, what: e.message, instead: e.more == null ? null : typeof e.more === 'string' ? e.more : JSON.stringify(e.more).slice(0, 400)};
  const frames = String(e?.stack ?? e).split('\n').map((l) => /apps[\\/]mvp[\\/]((?:src|demo|tools)[\\/][^:?]+)[^:]*:(\d+)/.exec(l)).filter(Boolean).map((m) => [m[1].replaceAll('\\', '/'), m[2]]);
  const [f, line] = frames[0] ?? [], src = f && `apps/mvp/${f}:${line}`, text = String(e?.message ?? e).split('\n')[0].slice(0, 300);
  return f && !f.startsWith('src') ? {step, whose: 'test', what: 'тест доходит до конца', instead: `ошибка в нём самом: ${text} (${src})`} : {step, whose: 'game', what: 'игра не должна спотыкаться', instead: `${text}${src ? ` (${src})` : ''}`, src: src ?? null};
}
const patience = createPatience(), LONG = 120; // seconds of the processor for a page or a test: ten times what the longest takes
async function open(dist) { patience(LONG); const page = await openNodePage(dist, '?debug&fixed=1'); page.errors.length = 0; return page; }
async function play(t, page) {
  const M = globalThis.__mvp;
  let p = null;
  patience(LONG);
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
  const list = pick(await tests(), opt.only?.split(',')), state = {...stateOf(opt.commit), foreign: 'foreign' in opt}, t0 = Date.now(), done = [], left = [], reds = [], old = [], s = (t) => +((Date.now() - t) / 1000).toFixed(1);
  if (!list.length) { console.error(`нет такой сцены и такого теста: ${opt.only}`); process.exit(2); }
  let page = null, opened = 0;
  try { page = await open(dist); opened = s(t0); } catch (e) { const j = judge(e); reds.push({test: {id: 'open', name: 'Игра открывается', scene: list[0].scene, look: ['apps/mvp/src/main.mjs']}, ...j, what: 'страница игры открывается и первый кадр готов'}); }
  const has = page && new Set(globalThis.__mvp.debug.list().map((e) => e.id));
  let again = 3; // a red test is played once more on a page of its own; of many reds only the first
  for (const [n, t] of page ? list.entries() : []) {
    if (!has.has(t.start)) {
      // Never been here: another branch. Has been here and is gone: somebody took the place away.
      if (!state.foreign && lastGreen(t.id, state.commit)) reds.push({test: t, whose: 'game', what: `место «${t.start}» в игре`, instead: 'раньше тест здесь проходил, теперь такого старта у отладчика нет'}); else left.push(t);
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
    const since = r && !state.foreign && !opt.commit && oldRed(t.id, state.commit, r.what);
    if (r && !state.dirty.length && !state.foreign) rememberRed(t.id, state.commit, r.what);
    if (since) old.push({id: t.id, name: t.name, what: r.what, since: since.slice(0, 8)}); else if (r) reds.push(r); else { done.push({id: t.id, s: took}); if (!state.dirty.length && !state.foreign) remember(t.id, state.commit); }
    console.log(`${r ? '✗' : '✓'} ${t.name} · ${took} с`);
  }
  for (const r of reds) console.log(`\n${words(r, state)}`);
  for (const x of old) console.log(`\nстарый красный, не от этой правки: ${x.name} (${x.id}). Должно быть: ${x.what}. В этой ветке он ещё не проходил, так было и на ${x.since}`);
  if (left.length) console.log(`\nне сыграны, таких мест в этой ветке нет: ${left.map((t) => t.id).join(', ')}`);
  if (opt.json) writeFileSync(opt.json, JSON.stringify({s: s(t0), opened, done, left: left.map((t) => t.id), old, reds: reds.map((r) => ({id: r.test.id, whose: r.whose, what: r.what, text: words(r, state)}))}, null, 1));
  console.log(`\n${reds.length ? 'КРАСНЫЙ' : 'ЗЕЛЁНЫЙ'}: прошли ${done.length} из ${done.length + reds.length}${old.length ? `, старых красных ${old.length}` : ''}, ${s(t0)} с (открытие ${opened} с)`);
  process.exit(reds.length ? 1 : 0);
}
