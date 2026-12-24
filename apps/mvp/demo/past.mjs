// The demo tests on another commit, and the search for the change that broke
// one (ADR 0101). Nothing of the working copy is touched: the old game is laid
// out under target/demo, its page is bundled there (a second), its core is
// built only when no commit with the same Rust has been built yet (a minute).
//
//   node apps/mvp/demo/past.mjs COMMIT [scene|test …]   the tests of today on the game of COMMIT
//   node apps/mvp/demo/past.mjs --when=TEST [--good=COMMIT] [--bad=COMMIT]
//                                                       which change broke it, by halves; the good end
//                                                       is the last commit where it passed on this computer
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {GAME, ROOT, lastGreen} from './report.mjs';

const OUT = join(ROOT, 'target/demo'), git = (...a) => execFileSync('git', a, {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 27}).trim();
const run = (cmd, argv, o = {}) => { const r = spawnSync(cmd, argv, {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 27, windowsHide: true, ...o}); if (r.status !== 0) throw new Error(`${cmd} ${argv[0]}: ${(r.stderr || r.stdout || String(r.error)).trim().split('\n').slice(-6).join('\n')}`); return r.stdout; };

/** The page of a repository folder `root` into `out`; the packages may lie in another copy. Errors name the files of the source. */
export async function bundle(root, out, modules = root) {
  const mvp = join(root, 'apps/mvp'), own = join(modules, 'apps/mvp');
  // The models lay inside the page once, now beside it: as the build of that commit had it.
  const lay = ['package.json', 'build.sh'].some((f) => existsSync(join(mvp, f)) && /loader:\.glb=binary/.test(readFileSync(join(mvp, f), 'utf8'))) ? 'binary' : 'file';
  await createRequire(join(own, 'package.json'))('esbuild').build({absWorkingDir: mvp, nodePaths: [join(own, 'node_modules')], entryPoints: ['src/main.mjs'], bundle: true, format: 'esm', minify: true, sourcemap: true, sourcesContent: false, target: 'es2022', loader: {'.glb': lay, '.bin': lay, '.webp': lay}, assetNames: 'models/[name]-[hash]', outfile: join(out, 'main.js'), logLevel: 'silent',
    // Some old commits import a picture that came with a later one: nobody looks at it here.
    plugins: [{name: 'lost pictures', setup(b) { b.onResolve({filter: /\.(webp|png|jpg)$/}, (a) => (existsSync(join(a.resolveDir, a.path)) ? null : {path: a.path, namespace: 'lost'})); b.onLoad({filter: /./, namespace: 'lost'}, () => ({contents: 'export default ""', loader: 'js'})); }}]});
  cpSync(join(mvp, 'index.html'), join(out, 'index.html'));
}
/** The built page of a commit; built once. */
export async function pageOf(commit) {
  const sha = git('rev-parse', `${commit}^{commit}`), dist = join(OUT, 'pages', sha.slice(0, 12)), tree = join(OUT, 'tree');
  if (existsSync(join(dist, 'index.html'))) return dist;
  // Always the same folder: cargo knows it, and only what differs is built.
  rmSync(tree, {recursive: true, force: true}); mkdirSync(tree, {recursive: true}); mkdirSync(join(OUT, 'core'), {recursive: true});
  const tar = join(OUT, 'tree.tar');
  run('git', ['archive', '--format=tar', `--output=${tar}`, sha, ...git('ls-tree', '--name-only', sha, 'apps/mvp/', 'crates', 'schema', 'Cargo.toml', 'Cargo.lock').split('\n').filter((f) => /(src|models|vehicles|index\.html|package\.json|build\.sh|crates|schema|Cargo\.\w+)$/.test(f))]);
  run('tar', ['-xmf', 'tree.tar', '-C', 'tree'], {cwd: OUT}); rmSync(tar, {force: true});
  const rust = ['crates', 'Cargo.lock', 'Cargo.toml'].map((f) => git('rev-parse', `${sha}:${f}`).slice(0, 10)).join('-'), core = join(OUT, 'core', rust);
  if (!existsSync(core)) {
    console.log(`ядро ${sha.slice(0, 8)} собирается`);
    const target = join(OUT, 'wasm');
    run('cargo', ['build', '-p', 'cascade-web', '--release', '--target', 'wasm32-unknown-unknown'], {cwd: tree, env: {...process.env, CARGO_TARGET_DIR: target, CARGO_PROFILE_RELEASE_INCREMENTAL: 'true', CARGO_PROFILE_RELEASE_LTO: 'off'}});
    run('wasm-bindgen', [join(target, 'wasm32-unknown-unknown/release/cascade_web.wasm'), '--target', 'web', '--no-typescript', '--out-dir', core]);
  }
  mkdirSync(dist, {recursive: true}); cpSync(core, join(dist, 'pkg'), {recursive: true});
  await bundle(tree, dist, ROOT);
  return dist;
}
/** Plays tests on a commit: true if all pass, null if a place is not there yet or the old game cannot be built. */
async function play(commit, only, quiet) {
  let dist;
  try { dist = await pageOf(commit); } catch (e) { if (!quiet) throw e; return null; }
  const r = spawnSync(process.execPath, ['--enable-source-maps', join(ROOT, 'apps/mvp/demo/run.mjs'), dist, `--commit=${git('rev-parse', commit)}`, ...(only.length ? [`--only=${only.join(',')}`] : [])], {encoding: 'utf8', maxBuffer: 1 << 27});
  if (!quiet) console.log(r.stdout + r.stderr);
  return quiet && !/^✓/m.test(r.stdout) && r.status === 0 ? null : r.status === 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split(/=(.*)/s))), names = args.filter((a) => !a.startsWith('--'));
  const line = (c) => git('log', '-1', '--date=format:%d.%m %H:%M', '--format=%h %ad %s', c);
  if (!opt.when) {
    if (!names.length) { console.error('usage: node apps/mvp/demo/past.mjs COMMIT [scene|test …] | --when=TEST [--good=COMMIT]'); process.exit(2); }
    process.exit(await play(names[0], names.slice(1), false) ? 0 : 1);
  }
  const bad0 = git('rev-parse', opt.bad ?? 'HEAD'), good0 = opt.good ? git('rev-parse', opt.good) : lastGreen(opt.when, bad0);
  if (!good0) { console.error(`${opt.when}: на этом компьютере тест ещё не проходил; назовите коммит, где он проходил: --good=COMMIT`); process.exit(2); }
  if (await play(bad0, [opt.when], true)) { console.log(`${opt.when} на ${bad0.slice(0, 8)} проходит: искать нечего, поломка в незаписанных правках или в самом тесте`); process.exit(0); }
  let bad = bad0; const good = [good0], blind = [];
  for (;;) {
    // git itself halves the commits between, also where branches have been joined.
    const all = git('rev-list', bad, ...good.map((c) => `^${c}`), '--', ...GAME).split('\n').filter((c) => c && c !== bad && !blind.includes(c));
    if (!all.length) break;
    const half = git('rev-list', '--bisect', bad, ...good.map((c) => `^${c}`), '--', ...GAME), c = all.includes(half) ? half : all[all.length >> 1], ok = await play(c, [opt.when], true);
    console.log(`${ok === null ? 'не сыгран' : ok ? 'проходит' : 'ломается'}  ${line(c).slice(0, 110)}  (осталось ${all.length})`);
    if (ok === null) blind.push(c); else if (ok) good.push(c); else bad = c;
  }
  console.log(`\nСломала правка: ${line(bad)}${blind.length ? `\nили одна из тех, что не удалось сыграть: ${blind.map((c) => c.slice(0, 8)).join(', ')}` : ''}\nЧто в ней: git show ${bad.slice(0, 8)}`);
}
