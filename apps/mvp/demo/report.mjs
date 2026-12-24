// The words of a red demo test (ADR 0101): what is broken for the player,
// where, whose fault it is, after which change, where to look, how to repeat.
//
// «After which change» is a guess. Every pass of a test on a committed state is
// remembered on this computer, one memory for all working copies; a red test
// names the commits after its last pass that touched the files of its place.
// The proof is another command: past.mjs --when=TEST.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
/** What the page is made of. */
export const GAME = ['apps/mvp/src', 'apps/mvp/models', 'apps/mvp/vehicles', 'apps/mvp/index.html', 'apps/mvp/package-lock.json', 'crates', 'Cargo.lock'];
const MEMORY = join(process.platform === 'win32' && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp') : tmpdir(), 'cascade-checks', 'demo');
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'ignore']}).split('\n').filter(Boolean);

/** All tests of all scenes, in the order of the files. */
export async function tests() {
  const out = [], seen = new Set(), dir = join(ROOT, 'apps/mvp/demo/scenes');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) {
    const {default: s} = await import(pathToFileURL(join(dir, f)).href), scene = f.slice(0, -4);
    for (const t of s.tests) {
      if (seen.has(t.id)) throw new Error(`два теста зовутся ${t.id}`);
      seen.add(t.id); out.push({...t, scene, title: s.title, s: s.s / s.tests.length, look: t.look ?? s.look});
    }
  }
  return out;
}
/** Those of the named scenes and tests. */
export const pick = (all, only) => (only?.length ? all.filter((t) => only.includes(t.scene) || only.includes(t.id)) : all);

// ---------------------------------------------------------------- the memory of what passed

const file = (id) => join(MEMORY, `${id}.json`), read = (id) => { try { return JSON.parse(readFileSync(file(id), 'utf8')); } catch { return {}; } };
export const greens = (id) => read(id);
/** The test passed on this commit. */
export function remember(id, commit) {
  mkdirSync(MEMORY, {recursive: true});
  const all = Object.entries({...greens(id), [commit]: new Date().toISOString()}).sort((a, b) => (a[1] < b[1] ? 1 : -1)).slice(0, 60);
  writeFileSync(file(id), JSON.stringify(Object.fromEntries(all), null, 1));
}
/** The test was red on this commit, and how. */
export function rememberRed(id, commit, what) { mkdirSync(MEMORY, {recursive: true}); writeFileSync(file(`${id}.red`), JSON.stringify(Object.fromEntries([[commit, what], ...Object.entries(read(`${id}.red`)).filter(([c]) => c !== commit)].slice(0, 60)), null, 1)); }
/**
 * A red that this branch has always had: the test has never passed on a commit
 * behind this one, and it was red in the same way on one that is on the server
 * already. So a branch without a repair of its neighbour is not red for ever,
 * and what a session breaks itself is never called old: there it had passed.
 */
export function oldRed(id, commit, what) {
  const has = read(`${id}.red`);
  if (!Object.values(has).includes(what) || lastGreen(id, commit)) return null;
  return git('rev-list', '--max-count=5000', commit).find((c) => has[c] === what && git('branch', '-r', '--contains', c).length) ?? null;
}
/** The commit of the page that is played, and whether the page is exactly it. */
export function stateOf(commit) {
  if (commit) return {commit: git('rev-parse', commit)[0], dirty: []};
  const dirty = git('status', '--porcelain', '--', ...GAME).map((l) => l.slice(3));
  return {commit: git('rev-parse', 'HEAD')[0], dirty};
}
/** The nearest commit behind this one where the test has passed. */
export function lastGreen(id, commit) {
  const has = greens(id);
  return Object.keys(has).length ? git('rev-list', '--max-count=5000', commit).find((c) => has[c]) ?? null : null;
}

// ---------------------------------------------------------------- the words

const WHOSE = {game: 'ИГРА', test: 'ТЕСТ', unclear: 'НЕЯСНО'};
const commits = (range, files) => git('log', '--no-merges', '--date=format:%d.%m %H:%M', '--format=%h %ad %s', ...range, '--', ...files);
const few = (l, n = 3) => [...l.slice(0, n).map((x) => `    ${x.slice(0, 150)}`), ...(l.length > n ? [`    и ещё ${l.length - n}`] : [])];

function after(t, look, state) {
  if (state.foreign) return ['После какой правки: страница собрана не из этой рабочей копии, сказать нельзя'];
  const mine = state.dirty.filter((f) => look.some((l) => f.startsWith(l)));
  const out = mine.length ? [`Похоже, это незаписанная правка: ${mine.slice(0, 4).join(', ')}`] : [];
  const ok = lastGreen(t.id, state.commit);
  if (ok) {
    const here = commits([`${ok}..${state.commit}`], look), all = here.length ? [] : commits([`${ok}..${state.commit}`], GAME);
    if (here.length) out.push(`После какой правки (догадка): проходил на ${ok.slice(0, 8)}, потом это место трогали`, ...few(here));
    else if (all.length) out.push(`После какой правки (догадка): проходил на ${ok.slice(0, 8)}; файлы этого места с тех пор не трогали, другие файлы игры трогали`, ...few(all));
    else if (!mine.length) out.push(state.dirty.length ? `Проходил на ${ok.slice(0, 8)}; с тех пор есть только незаписанные правки: ${state.dirty.slice(0, 4).join(', ')}` : `Проходил на этой же игре (${ok.slice(0, 8)}): изменился сам тест или он зависит от случая`);
  } else out.push('После какой правки: на этом компьютере тест ещё не проходил; последними это место трогали', ...few(commits(['--max-count=2', state.commit], look)));
  return out;
}

/** One red test in plain words. `r`: {test, whose, what, instead, at, src, alone}. */
export function words(r, state) {
  const {test: t, at} = r, look = [...(r.src ? [r.src.replace(/:\d+$/, '')] : []), ...t.look];
  const lines = [
    `✗ ${WHOSE[r.whose]} · ${t.name}`,
    `  ${r.whose === 'test' ? 'Тест рассчитывал' : r.whose === 'game' || r.alone ? 'Должно быть' : 'Что вышло'}: ${r.what}`,
    ...(r.instead ? [`  ${r.whose === 'unclear' && !r.alone ? 'Почему' : 'А на деле'}: ${r.instead}`] : []),
    ...(at ? [`  Где: ${at.place}${at.seated ? `, ${at.seated}` : ''}, у [${at.pos.join(', ')}], ${at.s} с от начала`, `  В руках: ${at.hands}. Визор: ${at.visor}`, ...(at.refused ? [`  Последний отказ игры: ${at.refused}`] : [])] : []),
    ...(r.alone ? [`  ${r.alone}`] : []),
    // A test that starts from a wrong place says nothing of the game: no commit is blamed for it.
    ...(r.whose === 'test' ? [`  Чинить: ${r.step ? `apps/mvp/${r.step}` : `apps/mvp/demo/scenes/${t.scene}.mjs`}, тест ${t.id}. Об игре он сейчас ничего не говорит.`]
      : [...after(t, look, state).map((l) => `  ${l}`), `  Куда смотреть: ${[...new Set([...(r.src ? [r.src] : []), ...t.look])].join(', ')}`]),
    `  Повторить: node scripts/check.mjs demo:${t.id}${r.step && r.whose !== 'test' ? ` (шаг теста: apps/mvp/${r.step})` : ''}${t.start ? ` · своими глазами: index.html?debug&jump=${t.start}` : ''}`,
    ...(r.whose === 'test' || state.foreign ? [] : lastGreen(t.id, state.commit) ? [`  Найти правку точно: node apps/mvp/demo/past.mjs --when=${t.id}`] : [`  Было ли так до вас: node apps/mvp/demo/past.mjs origin/ваша-ветка ${t.id}`]),
  ];
  return lines.join('\n');
}
