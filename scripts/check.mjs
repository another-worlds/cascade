#!/usr/bin/env node
// One command for every check (ADR 0100, 0101).
//
//   node scripts/check.mjs            after a change: what the change touches, short parts
//   node scripts/check.mjs demo       the light set: what the player does in the seven scenes of the demo, about a minute
//   node scripts/check.mjs demo:home demo:noodles    a scene or a test of it by name (apps/mvp/demo/README.md)
//   node scripts/check.mjs push       before a push: lint, all core tests, the demo tests, short parts of the touched areas
//   node scripts/check.mjs full       before branches are joined or the build is shown: everything
//   node scripts/check.mjs route-hands:box route-law demo:shops    these by name
//
//   --list         say what would run and why, run nothing
//   --since=REF    the change begins at REF (the default: after a change what is not committed, or else
//                  the last commit; before a push all that no remote branch holds yet)
//   --again        run also what has passed on the very same build
//   --apart        every bot on a page of its own, as `full` does
//   --dist=DIR     play this built page, build nothing
//
// A check that passed is not run again while its inputs are the same bytes: the
// built page, the bot's own files, Node's version. The memory of it and the
// slots are one for the machine, so sessions in other working copies neither
// repeat a check nor crowd each other out. Output: what is red, why, the path of
// its log, and one line at the end. What the last `full` on an ancestor commit
// found red for the same reasons is told as «old red»: it is not of this change.
import {spawn, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, createWriteStream, cpSync} from 'node:fs';
import {createRequire} from 'node:module';
import {availableParallelism, constants, freemem, setPriority, tmpdir} from 'node:os';
import {delimiter, dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {AREAS, BOTS, EVERY, GAME, GREYBOX, LIKE_DEMO, OPEN, SCRIPTS} from './checks.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), TOOLS = join(ROOT, 'apps/mvp/tools'), DEMO = join(ROOT, 'apps/mvp/demo'), OUT = join(ROOT, 'target/check');
const WIN = process.platform === 'win32';
/** One place for all sessions of this user, also for one that was given a TEMP of its own. */
const SHARED = join(WIN && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp') : tmpdir(), 'cascade-checks');
const args = process.argv.slice(2), names = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const TIERS = ['quick', 'demo', 'push', 'full'], tier = names.length === 0 ? 'quick' : TIERS.includes(names[0]) && names.length === 1 ? names[0] : names.every((n) => /^demo(:|$)/.test(n)) ? 'demo' : 'named';
/** What of the demo set is asked for by name; an empty list with `demo` among the names is all of it. */
const DEMOS = names.filter((n) => /^demo(:|$)/.test(n)).map((n) => n.slice(5)).filter(Boolean), BOTNAMES = names.filter((n) => !/^demo(:|$)/.test(n));
const t0 = Date.now(), secs = (t = t0) => Math.round((Date.now() - t) / 1000);
const die = (text) => { console.error(`check: ${text}`); process.exit(2); };
for (const k of Object.keys(opt)) if (!['list', 'since', 'again', 'apart', 'dist'].includes(k)) die(`no such option --${k}`);

/** Where the table is behind the bots. It is said and what can be played is played: a push does not wait for a line of a table. */
const behind = [];
// A bot that nobody wrote into the table is played whole, as one of a minute.
for (const f of existsSync(TOOLS) ? readdirSync(TOOLS) : []) if (/^(route|story|raid|check|jumps|wrist)[\w-]*\.mjs$/.test(f) && !/-kit\.mjs$|^check-air/.test(f) && !BOTS[f.slice(0, -4)]) { BOTS[f.slice(0, -4)] = {s: 60}; behind.push(`${f} has no line, it is played whole`); }

// ---------- what changed ----------

const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28}).split('\n').filter(Boolean);
/** After a change: what is not committed, or else the last commit. Before a push: that and all the commits that no remote branch holds. A merge counts by what it changed itself. */
function changed() {
  const now = [...git('diff', '--name-only', opt.since ?? 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')], log = (...a) => git('log', '--cc', '--format=', '--name-only', ...a);
  if (opt.since) return [...new Set(now)];
  return [...new Set(tier === 'push' ? [...now, ...log('HEAD', '--not', '--remotes')] : now.length ? now : log('-1'))];
}

// ---------- the bots to play ----------

// The branches are of different ages: a bot of the table may not be in this one yet, or may be so old that it
// knows only a browser. Such a bot is left out and named; one that was here and is deleted is not left out in silence.
const HERE = new Set(Object.keys(BOTS).filter((b) => existsSync(join(TOOLS, `${b}.mjs`)))), lost = Object.keys(BOTS).filter((b) => !HERE.has(b));
if (lost.length) {
  const paths = lost.map((b) => `apps/mvp/tools/${b}.mjs`), was = [...git('ls-tree', '--name-only', 'HEAD', ...paths), ...git('log', '--diff-filter=D', '--format=', '--name-only', '--', ...paths)];
  if (was.length) behind.push(`${was[0]} is deleted: take its line out too and say why`);
}
const BROWSER = new Set([...HERE].filter((b) => !BOTS[b].place && ![...closure(join(TOOLS, `${b}.mjs`))].some((f) => /NOBROWSER|node-page/.test(readFileSync(f, 'utf8')))));
const plays = (bot) => HERE.has(bot) && !BROWSER.has(bot);

/** All that a bot can be asked for, with seconds: its parts, and its ways (played only alone). */
const partsOf = (b) => ({...b.parts, ...Object.fromEntries(Object.entries(b.ways ?? {}).map(([k, w]) => [k, w[0]]))});
/** What the whole of a bot is: all of that, or one run from end to end if the table gives its seconds. */
const wholeOf = (b) => (b.s ? [] : Object.keys(partsOf(b)));
/** `bot` or `bot:part,part`; the known seconds of it, for the order and the time limit. */
function play(id, why) {
  const [bot, list] = id.split(':'), b = BOTS[bot] ?? die(`no bot «${bot}» in scripts/checks.mjs`), has = partsOf(b);
  const parts = list ? list.split(',') : null;
  for (const p of parts ?? []) if (!(p in has)) die(`no part «${p}» of ${bot}: ${Object.keys(has).join(', ') || 'it is one piece'}`);
  return {bot, parts, why, s: OPEN + (parts ?? wholeOf(b)).reduce((n, p) => n + has[p], parts ? 0 : b.s ?? 0)};
}
/** A long bot goes side by side: pieces of its parts, none of them much longer than `max` seconds. */
function pieces({bot, parts, why}, max = 150) {
  const b = BOTS[bot], s = partsOf(b), alone = (p) => b.single || p in (b.ways ?? {}), all = (parts ?? wholeOf(b)).slice().sort((x, y) => s[y] - s[x]);
  if (!all.length) return [play(bot, why)];
  const heap = [];
  for (const p of all) {
    const to = alone(p) ? null : heap.find((h) => !alone(h.list[0]) && h.s + s[p] <= max);
    if (to) { to.list.push(p); to.s += s[p]; } else heap.push({list: [p], s: s[p]});
  }
  return heap.map((h) => play(`${bot}:${h.list.join(',')}`, why));
}
/** Of the bots that play a system whole, what takes ten seconds or less is played after every change too. */
function short(id) {
  const [bot, list] = id.split(':'), b = BOTS[bot], s = partsOf(b), few = (list?.split(',') ?? wholeOf(b)).filter((p) => s[p] <= 10);
  return few.length ? [`${bot}:${few.join(',')}`] : !list && b.s <= 10 ? [bot] : [];
}
/** Files of the game that all systems share: after a change of one the demo set plays too. */
const commons = [];
function choose(files) {
  const want = new Map(), add = (id, why) => { const [bot, list] = id.split(':'); if (!plays(bot)) return; const w = want.get(bot) ?? want.set(bot, {parts: new Set(), whole: false, why: new Set()}).get(bot); w.why.add(why); if (list) for (const p of list.split(',')) w.parts.add(p); else w.whole = true; };
  if (tier === 'demo') return [];
  if (tier === 'named') for (const n of BOTNAMES) { play(n); if (!plays(n.split(':')[0])) die(`${n.split(':')[0]} ${HERE.has(n.split(':')[0]) ? 'of this branch plays only in a browser: start it by hand' : 'is not in this branch'}`); add(n, 'asked'); }
  else if (tier === 'full') for (const b of Object.keys(BOTS)) add(b, 'all');
  else {
    const game = files.filter((f) => GAME.test(f));
    for (const f of game) {
      if (tier === 'quick' && existsSync(DEMO) && !AREAS.some((a) => a.files.test(f)) && !/^apps\/mvp\/tools\//.test(f)) commons.push(f);
      const tool = /^apps\/mvp\/tools\/([\w-]+)\.mjs$/.exec(f)?.[1];
      if (tool && BOTS[tool]) { add(tool, 'the bot itself'); continue; }
      if (tool) {
        // A helper of bots plays with those that take it in; one of nearly all of them is shared by all.
        const users = [...HERE].filter((b) => closure(join(TOOLS, `${b}.mjs`)).has(join(ROOT, f)));
        if (users.length < 8) { for (const b of users) add(EVERY.find((e) => e.split(':')[0] === b) ?? b, `takes in ${tool}`); continue; }
      }
      const areas = AREAS.filter((a) => a.files.test(f));
      // A file that no area names is shared by all: then one bot of every system plays.
      // After a change the demo tests look at them all in a minute, and the bots only for ten seconds each.
      if (!areas.length) for (const id of tier === 'quick' && existsSync(DEMO) ? EVERY.flatMap(short) : EVERY) add(id, `shared: ${f}`);
      for (const a of areas) for (const id of [...a.quick, ...a.bots.flatMap(short)]) add(id, a.id);
    }
    // Before a push the demo tests walk out of the flat and to the ship themselves.
    if (game.length && !(tier === 'push' && existsSync(DEMO))) add('route:walk', 'every change');
  }
  return [...want].flatMap(([bot, w]) => pieces(play(w.whole || !w.parts.size ? bot : `${bot}:${[...w.parts].join(',')}`, [...w.why].slice(0, 3).join('; '))));
}
// The table and the bots drift apart: what a bot has lost is not asked for, what the table does not know is named.
for (const [bot, b] of Object.entries(BOTS)) if (b.parts && plays(bot)) {
  const text = readFileSync(join(TOOLS, `${bot}.mjs`), 'utf8'), has = Object.keys(partsOf(b));
  const asked = [...[...text.matchAll(new RegExp(`--${b.key ?? 'only'}=([a-z][\\w,|-]+)`, 'g'))].flatMap((m) => m[1].split(/[,|]/)), ...(b.key ? [] : [...text.matchAll(/(?<![.\w])(?:part|on|only|want)\('([a-z][\w-]*)'/g)].map((m) => m[1]))];
  for (const n of new Set(asked)) if (n && !has.some((p) => p === n || p.startsWith(`${n}-`))) behind.push(`${bot} has a part «${n}» that the table does not know`);
  // A bot asked for a part it does not have plays nothing and is content.
  for (const p of Object.keys(b.parts)) if (!new RegExp(`(?<![\\w-])${p}(?![\\w-])`).test(text)) { delete b.parts[p]; behind.push(`${bot} has no part «${p}» any more`); }
}
/** A name of the table without the parts and bots that are gone; null: nothing is left of it. */
function still(id) {
  const [bot, list] = id.split(':'), b = BOTS[bot];
  if (!b) { behind.push(`no bot «${bot}», asked for by ${id}`); return null; }
  const left = list?.split(',').filter((p) => p in partsOf(b));
  if (list && left.length < list.split(',').length) behind.push(`${id}: only ${left.join(',') || 'nothing'} of it is there`);
  return !list ? id : left.length ? `${bot}:${left.join(',')}` : null;
}
if (existsSync(DEMO)) EVERY.splice(0, EVERY.length, ...EVERY.filter((id) => !LIKE_DEMO.includes(id)));
for (const l of [EVERY, ...AREAS.flatMap((x) => [x.quick, x.bots])]) l.splice(0, l.length, ...l.map(still).filter(Boolean));

// ---------- one set of slots for the machine ----------

// A bot walks through half a gigabyte of scene every frame, so the memory is the
// narrow place, not the cores: on the owner's PC (24 cores) 8, 16 and 28 at once
// play the same number of bots a minute (ADR 0100). More than that only makes each slower.
const SLOTS = Number(process.env.CASCADE_SLOTS) || Math.max(2, Math.min(8, Math.floor(availableParallelism() / 3)));
/** `full` leaves two of them free: a short check of another session does not wait behind a long one. */
const OURS = tier === 'full' ? Math.max(1, SLOTS - 2) : SLOTS;
const sleep = (ms) => new Promise((f) => setTimeout(f, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
mkdirSync(join(SHARED, 'slots'), {recursive: true}); mkdirSync(join(SHARED, 'passed'), {recursive: true});
// What passed two weeks ago was another build.
for (const f of readdirSync(join(SHARED, 'passed'))) { const at = join(SHARED, 'passed', f); try { if (Date.now() - statSync(at).mtimeMs > 14 * 864e5) rmSync(at); } catch { /* another session was faster */ } }
const held = new Set();
process.on('exit', () => { for (const f of held) rmSync(f, {force: true}); });
/** The heaviest of ours that waits gets the next free slot: a long bot started last would hold up the end. */
const waiting = []; let serving = false;
const slot = (weight) => new Promise((ok) => { waiting.push({weight, ok}); waiting.sort((a, b) => b.weight - a.weight); serve(); });
async function serve() { if (serving) return; serving = true; while (waiting.length) { const free = await take(); waiting.shift().ok(free); } serving = false; }
async function take() {
  for (;;) {
    // A page takes about a gigabyte: with less than three free nobody starts one more.
    if (freemem() > 3e9 || !held.size) for (let i = 0; i < OURS; i++) {
      const f = join(SHARED, 'slots', String(i));
      try { writeFileSync(f, String(process.pid), {flag: 'wx'}); held.add(f); return () => { held.delete(f); rmSync(f, {force: true}); }; } catch { /* taken */ }
      // Whoever held it was killed (or an hour has passed, and the number is another program's by now): put it aside, the next round takes it.
      try { const pid = Number(readFileSync(f, 'utf8')); if (pid && !alive(pid) || Date.now() - statSync(f).mtimeMs > 36e5) { const dead = `${f}.${process.pid}`; renameSync(f, dead); rmSync(dead, {force: true}); } } catch { /* somebody was faster */ }
    }
    await sleep(200 + Math.random() * 300);
  }
}

// ---------- running ----------

const PATH = [dirname(process.execPath), process.env.PATH ?? process.env.Path].join(delimiter), kids = new Set(), rows = [], spent = {};
const end = () => { for (const p of kids) try { WIN ? execFileSync('taskkill', ['/pid', String(p.pid), '/t', '/f'], {stdio: 'ignore'}) : p.kill('SIGKILL'); } catch { /* gone */ } };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { end(); process.exit(130); });
function run(id, cmd, argv, {cwd = ROOT, env = {}, limit = 1800, out = null} = {}) {
  const log = join(OUT, 'logs', `${id.replace(/[^\w.-]+/g, '_').slice(0, 120)}.log`), file = createWriteStream(log), at = Date.now();
  return new Promise((done) => {
    let text = '', late = false;
    const p = spawn(cmd, argv, {cwd, env: {...process.env, PATH, Path: PATH, CARGO_TERM_COLOR: 'never', ...env}, windowsHide: true}); kids.add(p);
    // The person at the machine and a build beside us go before a long run. A short one is waited for by a session:
    // beside a bake of Blender it would stand for ten minutes.
    if (tier === 'push' || tier === 'full') try { setPriority(p.pid, constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* it has ended */ }
    const timer = setTimeout(() => { late = true; try { WIN ? execFileSync('taskkill', ['/pid', String(p.pid), '/t', '/f'], {stdio: 'ignore'}) : p.kill('SIGKILL'); } catch { /* gone */ } }, limit * 1000);
    const hear = (d) => { file.write(d); if (out) text += d; };
    p.stdout.on('data', hear); p.stderr.on('data', (d) => file.write(d));
    p.on('error', (e) => { file.write(String(e)); });
    p.on('close', (code) => { clearTimeout(timer); kids.delete(p); spent[id] = secs(at); file.end(() => done({id, ok: code === 0 && !late, late, s: secs(at), log, text})); });
  });
}
/** The lines of a log that say what is wrong. */
function why(r) {
  if (r.late) return [`not done in its time, stopped after ${r.s} s`];
  const all = readFileSync(r.log, 'utf8').split('\n').map((l) => l.trimEnd()).filter(Boolean);
  const bad = all.filter((l) => /^(FAIL |STOP |- |error(\[|:)|Diff in )| \.\.\. FAILED$|FAILED [^\n]*: |^\s+[✗×]/.test(l));
  return bad.length ? bad : all.slice(-4);
}
/** What the last `full` of an ancestor commit found red, {check: [reason]}, numbers left out of the reasons. */
const REDS = join(SHARED, 'reds'), plain = (l) => l.replace(/-?\d+(\.\d+)?/g, '#').slice(0, 200), group = (id) => id.split(':')[0];
mkdirSync(REDS, {recursive: true});
const known = git('rev-list', '--max-count=3000', 'HEAD').find((c) => existsSync(join(REDS, c))), before = known ? JSON.parse(readFileSync(join(REDS, known), 'utf8')) : {};
function tell(r) {
  rows.push(r);
  if (r.ok) return r;
  r.why ??= why(r);
  r.old = !r.late && r.why.every((l) => before[group(r.id)]?.includes(plain(l)));
  console.log(`${r.old ? 'old red' : 'RED'}  ${r.id} (${r.s} s)  ${relative(ROOT, r.log).replaceAll('\\', '/')}${r.old ? '' : `\n${r.why.slice(0, 4).map((l) => `     ${l.slice(0, 260)}`).join('\n')}`}`);
  return r;
}

// ---------- the memory of what passed ----------

const sha = (...x) => { const h = createHash('sha256'); for (const b of x) h.update(b); return h.digest('hex'); };
const under = (dir) => readdirSync(dir, {recursive: true}).map((f) => join(dir, f)).filter((f) => statSync(f).isFile()).sort();
/** The map of the source leaves the bytes alone: a comment moves its lines, not the game. */
const hashOf = (dir) => sha(...under(dir).filter((f) => !f.endsWith('.map')).flatMap((f) => [relative(dir, f), readFileSync(f)]));
/** A bot's own files: it and what it imports, by name, and the data beside them. */
function closure(file, seen = new Set()) {
  if (seen.has(file) || !existsSync(file)) return seen;
  seen.add(file);
  if (file.endsWith('.mjs')) for (const m of readFileSync(file, 'utf8').matchAll(/['"](\.\.?\/[^'"\n]+\.(?:mjs|js|json))['"]/g)) closure(resolve(dirname(file), m[1]), seen);
  return seen;
}
const passed = (key) => !opt.again && existsSync(join(SHARED, 'passed', key));
const remember = (key, id) => writeFileSync(join(SHARED, 'passed', key), `${new Date().toISOString()} ${id}\n`);
async function once(id, key, job, say = tell, weight = 1e4) {
  if (passed(key)) { const r = {id, ok: true, kept: true, s: 0}; rows.push(r); return r; }
  const free = await slot(weight);
  try { const r = say(await job()); if (r.ok) remember(key, id); return r; } finally { free(); }
}

// ---------- the checks ----------

/** How the core is built for its tests; the checks of overflow and of asserts stay on. */
const TEST = {CARGO_PROFILE_TEST_OPT_LEVEL: '1', CARGO_PROFILE_TEST_DEBUG: 'line-tables-only', CARGO_PROFILE_TEST_LTO: 'off'};
/** The core for the browser, optimised as always, but built in pieces: 28 s after a change, not 65. */
const AGAIN = {CARGO_PROFILE_RELEASE_INCREMENTAL: 'true', CARGO_PROFILE_RELEASE_LTO: 'off'};
const lint = async (id, cmd, argv) => tell(await run(id, cmd, argv));
async function core() {
  const b = await run('core-build', 'cargo', ['test', '--all', '--no-run', '--message-format=json'], {out: true, env: TEST});
  if (!b.ok) return tell(b);
  const exes = b.text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)).filter((m) => m.executable && m.profile?.test);
  if (!exes.length) return tell({...b, ok: false});
  const schema = under(join(ROOT, 'schema')).map((f) => readFileSync(f));
  // Every set to its end: cargo itself stops at the first red one and says nothing of the rest.
  return Promise.all(exes.map((m) => { const id = `core-${m.target.name}`; return once(id, sha('core', readFileSync(m.executable), ...schema), () => run(id, m.executable, ['--test-threads=6'], {cwd: dirname(m.manifest_path), limit: 600})); }));
}
/** The packages of an app, once for a working copy. */
async function modules(app) {
  const cwd = join(ROOT, 'apps', app);
  if (existsSync(join(cwd, 'node_modules/three'))) return true;
  const r = await run(`npm-${app}`, WIN ? 'cmd' : 'npm', [...(WIN ? ['/c', 'npm'] : []), 'ci', '--no-audit', '--no-fund'], {cwd});
  return r.ok || (tell(r), false);
}
let cored = null, built = null;
const pkg = () => (cored ??= buildCore()), page = () => (built ??= buildPage()), DIST = opt.dist ? resolve(String(opt.dist)) : join(OUT, 'dist');
const say = (id, text) => { const log = join(OUT, 'logs', `${id}.log`); writeFileSync(log, text); return tell({id, ok: !text, s: 0, log}); };
async function buildCore() {
  if (opt.dist) return join(DIST, 'pkg');
  // A folder of its own: neither the tests nor a build by hand wait for it. `full` plays the core as it is shown.
  const target = join(OUT, 'wasm');
  const wasm = await run('core-wasm', 'cargo', ['build', '-p', 'cascade-web', '--release', '--target', 'wasm32-unknown-unknown'], {env: {CARGO_TARGET_DIR: target, ...(tier === 'full' ? {} : AGAIN)}});
  if (!wasm.ok) { tell(wasm); return null; }
  rmSync(DIST, {recursive: true, force: true}); mkdirSync(DIST, {recursive: true});
  const bind = await run('core-bindgen', 'wasm-bindgen', [join(target, 'wasm32-unknown-unknown/release/cascade_web.wasm'), '--target', 'web', '--no-typescript', '--out-dir', join(DIST, 'pkg')]);
  return bind.ok ? join(DIST, 'pkg') : (tell(bind), null);
}
async function buildPage() {
  if (!await pkg()) return null;
  const mvp = join(ROOT, 'apps/mvp');
  if (opt.dist) return DIST;
  if (!await modules('mvp')) return null;
  try {
    // The same as `npm run bundle` of apps/mvp, into our own folder, and with the names of the source for the errors.
    await createRequire(join(mvp, 'package.json'))('esbuild').build({absWorkingDir: mvp, entryPoints: ['src/main.mjs'], bundle: true, format: 'esm', minify: true, sourcemap: true, sourcesContent: false, target: 'es2022', loader: {'.glb': 'file', '.bin': 'file', '.webp': 'file'}, assetNames: 'models/[name]-[hash]', outfile: join(DIST, 'main.js'), logLevel: 'error'});
  } catch (e) { say('page-bundle', String(e.message ?? e)); return null; }
  cpSync(join(mvp, 'index.html'), join(DIST, 'index.html'));
  return DIST;
}
const logOf = (j, how) => join(OUT, 'logs', `${j.id.replace(/[^\w.-]+/g, '_').slice(0, 110)}.${how}.log`);
/** Bots in a process of their own, in this order on one page: {r, said: id → {code, s, cpu}}. Their time is counted by the processor (tools/patience.mjs). */
async function onPage(name, jobs, how) {
  const plan = join(OUT, 'many', `${name.replace(/[^\w.-]+/g, '_').slice(0, 110)}.json`);
  mkdirSync(dirname(plan), {recursive: true});
  writeFileSync(plan, JSON.stringify(jobs.map((j) => ({id: j.id, file: j.file, argv: j.argv, log: logOf(j, how), limit: j.limit, fresh: Boolean(j.fresh) || jobs.length === 1}))));
  const r = await run(name, process.execPath, [join(TOOLS, 'many.mjs'), plan], {env: {NOBROWSER: '1'}, out: true, limit: 3600});
  return {r, said: new Map(r.text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)).map((x) => [x.id, x]))};
}
/**
 * Pieces that play one after another on one page (tools/many.mjs): to open it takes as long as a short part plays.
 * Those that were not green there play again at once (`alone`), each on a page of its own, and only that is a red.
 */
async function together(list, alone) {
  const all = list.reduce((n, j) => n + j.s, 0), hosts = Array.from({length: Math.max(1, Math.min(OURS, Math.round(all / 45)))}, () => ({s: 0, jobs: []})), met = [];
  // The longest first, each to the page that has the least to do; who needs an untouched page begins one.
  const turn = (j) => (j.fresh ? 1e4 : j.last ? -1e4 : 0) + j.s;
  for (const j of [...list].sort((x, y) => turn(y) - turn(x))) { const h = hosts.reduce((p, q) => (q.s < p.s ? q : p)); h.jobs.push(j); h.s += j.s; }
  await Promise.all(hosts.filter((h) => h.jobs.length).map(async (h, n) => {
    const free = await slot(1e5 + h.s), log = (j) => logOf(j, 'shared');
    let said;
    try { said = (await onPage(`page-${n + 1}`, h.jobs, 'shared')).said; } finally { free(); }
    let before = null;
    const again = [];
    for (const j of h.jobs) {
      const x = said.get(j.id);
      // Green in no time: the table asks for something that the bot does not play by itself.
      if (x?.code === 0 && x.s < 0.3) tell({id: j.id, ok: false, s: 0, log: log(j), why: ['FAIL it has played nothing: scripts/checks.mjs asks for a part that does not play by itself']});
      else if (x?.code === 0) { rows.push({id: j.id, ok: true, s: Math.round(x.s)}); spent[j.id] = Math.round(x.s); remember(j.key, j.id); } else { again.push(j); if (x) met.push([j, before]); }
      before = j.id;
    }
    await Promise.all(again.map((j) => alone(j.b)));
  }));
  return met;
}
async function bots(list) {
  const dist = await page();
  if (!dist) return;
  const bytes = hashOf(dist), job = (b) => {
    const def = BOTS[b.bot], id = b.parts ? `${b.bot}:${b.parts.join(',')}` : b.bot, file = join(TOOLS, `${b.bot}.mjs`), key = !b.parts ? [] : def.ways?.[b.parts[0]]?.slice(1) ?? [`--${def.key ?? 'only'}=${b.parts.join(',')}`];
    const how = [...(def.place ? [] : ['--node', '--shots=0']), ...(def.args ?? []), ...key];
    return {id, file, argv: [dist, ...(def.place ? [] : [join(OUT, 'bots', id.replace(/[^\w.-]+/g, '_'))]), ...how], key: sha('bot', bytes, process.version, how.join(' '), b.bot, ...[...closure(file)].map((x) => readFileSync(x))), s: Math.max(1, b.s - OPEN), limit: Math.max(180, b.s * 5), fresh: def.fresh, last: def.last, place: def.place};
  };
  const one = (b, say, weight = b.s) => { const j = job(b); return once(j.id, j.key, async () => {
    if (!existsSync(join(TOOLS, 'many.mjs'))) return run(j.id, process.execPath, [j.file, ...j.argv], {env: {NOBROWSER: '1'}, limit: j.limit});
    const {r, said} = await onPage(j.id, [j], 'own'), x = said.get(j.id);
    return {...r, ok: x?.code === 0, late: r.late || /^HUNG/m.test(r.text), log: logOf(j, 'own')};
  }, say, weight); };
  // `full` gives every bot a page of its own; the checks of a place measure the page as it was opened.
  const share = tier !== 'full' && !opt.apart && existsSync(join(TOOLS, 'many.mjs')) ? list.filter((b) => !BOTS[b.bot].place).map((b) => ({b, ...job(b)})).filter((j) => !passed(j.key)) : [];
  const alone = async (b) => {
    // The first red part may cut off the ones after it: then each part plays alone.
    if (!(b.parts?.length > 1)) return one(b, tell);
    const r = await one(b, (x) => x);
    if (r.ok) { if (!r.kept) rows.push(r); return; }
    const apart = await Promise.all(b.parts.map((p) => one(play(`${b.bot}:${p}`, b.why), tell, 1e3)));
    if (apart.every((x) => x.ok)) tell(r);
  };
  const met = share.length > 1 ? await Promise.all([together(share, alone), ...list.filter((b) => !share.some((j) => j.b === b)).map((b) => one(b, tell, 2e5))]).then((r) => r[0]) : (await Promise.all(list.map(alone)), []);
  // Green alone and red after a neighbour: the bot counts on an untouched world, or the game keeps something of the neighbour's.
  for (const [j, before] of met) if (rows.some((r) => r.ok && r.id === j.id)) console.log(`${j.id} passes on a page of its own, but not ${before ? `after ${before}` : 'on a shared one'}: ${relative(ROOT, join(OUT, 'logs')).replaceAll('\\', '/')}/${j.id.replace(/[^\w.-]+/g, '_').slice(0, 110)}.shared.log`);
}
/**
 * The demo tests; what is red speaks in the player's words (ADR 0101). The scenes share four pages:
 * measured, that takes as long as a page for each (32 and 34 s) and half the memory.
 */
async function demo(only) {
  const report = await import(pathToFileURL(join(DEMO, 'report.mjs')).href), every = await report.tests(), all = report.pick(every, only);
  for (const n of only) if (!all.some((t) => t.id === n || t.scene === n)) die(`no scene and no test «${n}» in apps/mvp/demo/scenes: ${[...new Set(every.flatMap((t) => [t.scene, t.id]))].join(', ')}`);
  const dist = await page();
  if (!dist) return;
  mkdirSync(join(OUT, 'demo'), {recursive: true});
  const bytes = hashOf(dist), runner = join(DEMO, 'run.mjs'), left = [], old = [], groups = [];
  const scenes = [...new Set(all.map((t) => t.scene))].map((n) => { const list = all.filter((t) => t.scene === n); return {n, list, s: list.reduce((x, t) => x + t.s, 0)}; }).sort((x, y) => y.s - x.s);
  for (const x of scenes) { const to = groups.length < 4 ? null : groups.reduce((p, q) => (q.s < p.s ? q : p)); if (to) { to.names.push(x.n); to.list.push(...x.list); to.s += x.s; } else groups.push({names: [x.n], list: x.list, s: x.s}); }
  await Promise.all(groups.map(({names: its, list}) => {
    const id = `demo:${its.join('+')}`, json = join(OUT, 'demo', `${its.join('+')}.json`);
    const key = sha('demo', bytes, process.version, list.map((t) => t.id).join(), ...[...closure(runner), ...its.flatMap((n) => [...closure(join(DEMO, 'scenes', `${n}.mjs`))])].map((x) => readFileSync(x)));
    rmSync(json, {force: true});
    return once(id, key, () => run(id, process.execPath, ['--enable-source-maps', runner, dist, `--only=${list.map((t) => t.id).join()}`, `--json=${json}`, ...(opt.dist ? ['--foreign'] : [])], {limit: 3600}).then((r) => ({...r, late: r.late || /^HUNG/m.test(readFileSync(r.log, 'utf8'))})), (r) => {
      const said = existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')) : null;
      left.push(...said?.left ?? []); old.push(...said?.old ?? []);
      if (r.ok) { rows.push(r); return r; }
      // It hangs or the process has died: the last test it named was the one.
      const last = [...readFileSync(r.log, 'utf8').matchAll(/^… (.+)$/gm)].at(-1)?.[1], t = list.find((x) => x.id === last) ?? {...list[0], id: its[0], name: `Сцена «${list[0].title}» открывается`};
      const reds = said?.reds ?? [{id: t.id, whose: 'unclear', what: 'тест не кончается', text: report.words({test: t, whose: 'unclear', what: r.late ? 'тест завис: он потратил вдесятеро больше процессорного времени, чем самый длинный' : 'процесс с игрой упал', instead: `игра или тест попали в бесконечный цикл или кончилась память; тесты после него не сыграны (сцены ${its.join(', ')})`}, {...report.stateOf(), foreign: Boolean(opt.dist)})}];
      r.why = reds.map((x) => `FAIL ${x.id} ${x.whose}: ${x.what}`); r.old = r.why.every((l) => before.demo?.includes(plain(l)));
      rows.push(r); console.log(`${r.old ? 'old red' : 'RED'}  ${id} (${r.s} s)  ${relative(ROOT, r.log).replaceAll('\\', '/')}\n\n${reds.map((x) => x.text).join('\n\n')}\n`);
      return r;
    }, 1e3);
  }));
  if (left.length) console.log(`demo tests not played, this branch has no such places: ${left.join(', ')}`);
  if (old.length) console.log(`old red demo tests, they have never passed in this branch: ${old.map((x) => `${x.id} (${x.what})`).join('; ')}`);
  tests += all.length - left.length;
}
let tests = 0;
/** The first day by the route bot, the day of the late station, the hangar: as CI plays them. */
async function greybox() {
  const cwd = join(ROOT, 'apps/greybox'), text = (f) => readFileSync(join(cwd, f), 'utf8');
  // As its build.sh: every THREE.Name of a page is in the bundle that the site gets.
  const shown = [...readdirSync(cwd).filter((f) => f.endsWith('.html')), ...new Set([...text('build.sh').matchAll(/\$here\/([\w-]+\.mjs)/g)].map((m) => m[1]))], entry = text('three-entry.js');
  say('greybox-three', [...new Set(shown.flatMap((f) => [...text(f).matchAll(/THREE\.(\w+)/g)].map((m) => m[1])))].filter((n) => !new RegExp(`\\b${n}\\b`).test(entry)).map((n) => `FAIL three-entry.js does not export ${n}\n`).join(''));
  const core = await pkg();
  if (!core || !await modules('greybox')) return;
  const own = hashOf(core) + sha(...readdirSync(cwd).filter((f) => /\.(m?js|html)$/.test(f)).map((f) => readFileSync(join(cwd, f))));
  const day = ['measure.mjs', 'day1.html', 'node_modules/three/build/three.module.js'];
  await Promise.all([['day', day, {ROUTE: '1'}], ['late', day, {ROUTE: '1', MECHANIC: '1', SEARCH: '?stationDelay=40'}], ['hangar', ['hangar-check.mjs', core], {}]].map(([n, argv, env]) =>
    once(`greybox-${n}`, sha('greybox', n, own, process.version), () => run(`greybox-${n}`, process.execPath, argv, {cwd, env: {CASCADE_PKG: core, ...env}, limit: 600}))));
}

// ---------- the day ----------

const files = tier === 'named' || tier === 'demo' ? [] : tier === 'full' ? null : changed();
const has = (re) => files === null || files.some((f) => re.test(f));
const list = choose(files ?? []).sort((a, b) => b.s - a.s);
/** The demo tests themselves; after a change of one scene only it plays. */
const OWN = /^apps\/mvp\/demo\/.*\.mjs$/, scenesOf = () => { const own = files.filter((f) => OWN.test(f)).map((f) => /\/scenes\/([\w-]+)\.mjs$/.exec(f)?.[1]); return own.includes(undefined) ? [] : own; };
const RUST = /^(crates\/|schema\/|Cargo\.)/, jobs = [];
const wants = {
  demo: tier === 'demo' || tier === 'named' && names.length > BOTNAMES.length || (tier === 'full' || tier === 'push' ? has(GAME) || has(OWN) : tier === 'quick' && (has(OWN) || commons.length > 0)) && existsSync(DEMO),
  docs: tier !== 'named' && has(/\.md$|^docs\//), fmt: tier !== 'named' && has(/\.rs$/), core: tier !== 'named' && has(RUST),
  greybox: (tier === 'push' || tier === 'full') && has(GREYBOX),
  clippy: (tier === 'push' || tier === 'full') && has(RUST),
};
const scripts = tier === 'named' ? [] : SCRIPTS.filter((x) => (tier !== 'quick' || x.quick) && has(x.files) && existsSync(join(ROOT, x.file)));
/** No bot of this branch can look at the page: then it is at least built. */
const bare = !list.length && !wants.demo && tier !== 'named' && has(GAME) && existsSync(join(ROOT, 'apps/mvp/src/main.mjs'));
/** Said aloud: what changed and nobody looks at, and the bots that could not play. */
const CODE = /^(?!docs\/|scripts\/|\.github\/).*\.(?:m?js|rs|html|sh|py|json|glsl)$/, blind = (files ?? []).filter((f) => CODE.test(f) && !GAME.test(f) && !OWN.test(f) && !RUST.test(f) && !(GREYBOX.test(f) && wants.greybox) && !scripts.some((x) => x.files.test(f)));
const some = (l, n = 4) => `${l.slice(0, n).join(', ')}${l.length > n ? ` and ${l.length - n} more` : ''}`;
function aside() {
  if (behind.length && (list.length || bare)) console.log(`scripts/checks.mjs is behind, nothing waits for it: ${some([...new Set(behind)], 6)}`);
  if (blind.length) console.log(`no ${tier === 'push' ? '' : `${tier} `}check looks at ${some(blind)}`);
  if (BROWSER.size && (list.length || bare)) console.log(`not played, they know only a browser: ${some([...BROWSER], 8)}`);
}
if (opt.list) {
  console.log(`${tier}: ${files ? `${files.length} changed files` : 'everything'}; ${[...Object.keys(wants).filter((k) => wants[k]), ...scripts.map((x) => x.id), ...(bare ? ['the page is built'] : [])].join(', ') || 'no lint and no core tests'}`);
  aside();
  if (lost.length) console.log(`${lost.length} of the ${Object.keys(BOTS).length} bots of the table are not in this branch`);
  for (const b of list) console.log(`${String(b.s).padStart(5)} s  ${b.bot}${b.parts ? `:${b.parts.join(',')}` : ''}  (${b.why})`);
  console.log(`${list.length} bot runs, about ${Math.round(list.reduce((n, b) => n + b.s, 0) / 60)} min of one core`);
  process.exit(0);
}
if (!Object.values(wants).some(Boolean) && !list.length && !scripts.length && !bare) { aside(); console.log(files.length ? `check ${tier}: nothing to check in ${files.length} changed files` : `check ${tier}: nothing has changed (--since=REF names another beginning)`); process.exit(0); }
if (wants.demo && !existsSync(join(ROOT, 'apps/mvp/src/main.mjs'))) die('this branch has no game (apps/mvp/src): there is nothing for the demo tests to play');
if (wants.demo && !existsSync(DEMO)) die('this branch has no demo tests (apps/mvp/demo)');
rmSync(join(OUT, 'logs'), {recursive: true, force: true}); mkdirSync(join(OUT, 'logs'), {recursive: true});
if (wants.docs) jobs.push(lint('docs', process.execPath, ['scripts/check-docs.mjs']));
if (wants.fmt) jobs.push(lint('fmt', 'cargo', ['fmt', '--all', '--check']));
for (const x of scripts) jobs.push(lint(x.id, process.execPath, [join(ROOT, x.file), ...(x.args ?? [])]));
if (wants.core) jobs.push(core());
if (wants.clippy) jobs.push(lint('clippy', 'cargo', ['clippy', '--all-targets', '--', '-D', 'warnings']));
if (wants.greybox) jobs.push(greybox());
if (list.length) jobs.push(bots(list));
if (wants.demo) jobs.push(demo(tier === 'demo' || tier === 'named' ? DEMOS : tier === 'quick' && !commons.length ? scenesOf() : []));
if (bare) jobs.push(page().then((ok) => ok && rows.push({id: 'page-bundle', ok: true, s: 0})));
await Promise.all(jobs);
const red = rows.filter((r) => !r.ok), fresh = red.filter((r) => !r.old), bad = tier === 'full' ? red : fresh, kept = rows.filter((r) => r.kept).length;
// Only a whole run of a committed state is worth remembering.
if (tier === 'full' && !opt.dist && !git('status', '--porcelain').length) { const reds = {}; for (const r of red) (reds[group(r.id)] ??= []).push(...r.why.map(plain)); writeFileSync(join(REDS, git('rev-parse', 'HEAD')[0]), JSON.stringify(reds, null, 1)); }
writeFileSync(join(OUT, 'last.json'), JSON.stringify({tier, s: secs(), spent, rows: rows.map(({id, ok, old, kept, s}) => ({id, ok, old, kept, s}))}, null, 1));
aside();
if (fresh.length && !known && tier !== 'full') console.log('no «full» has been played on this computer yet: a red may be older than this change');
console.log(`${bad.length ? 'RED' : red.length ? 'GREEN for this change' : 'GREEN'} check ${tier}: ${rows.length - red.length} of ${rows.length} passed${kept ? `, ${kept} of them on this very build before` : ''}${red.length > fresh.length ? `, ${red.length - fresh.length} old red (of ${known.slice(0, 8)})` : ''}, ${tests ? `${tests} demo tests, ` : ''}${secs()} s`);
process.exit(bad.length ? 1 : 0);
