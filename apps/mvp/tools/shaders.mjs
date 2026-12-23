// Every shader of the built page, compiled without a browser: the page runs in
// Node (node-page.mjs), stands at the debugger's entries and draws a frame at
// each; the texts of its programs go to a file, and shaders.py compiles and
// links them with Mesa (Linux; on Windows the Linux subsystem has it).
//
//   node tools/shaders.mjs BUILD_DIR OUT.json [--only=REGEXP of entries]
//   python3 tools/shaders.py OUT.json        → exit code 1 if one does not compile
import {writeFileSync} from 'node:fs';
import {openNodePage} from './node-page.mjs';

const args = process.argv.slice(2), [build, out] = args.filter((a) => !a.startsWith('--'));
if (!build || !out) { console.error('usage: node tools/shaders.mjs BUILD_DIR OUT.json [--only=REGEXP]'); process.exit(2); }
const only = new RegExp(args.find((a) => a.startsWith('--only='))?.slice(7) ?? '.');
globalThis.__programs = [];
const page = await openNodePage(build, '?debug&fixed=1'), M = globalThis.__mvp;
const seen = new Map();
const take = (where) => { for (const p of globalThis.__programs.splice(0)) { const [vs, fs] = ['VERTEX_SHADER', 'FRAGMENT_SHADER'].map((k) => p.find((s) => s.kind === k)?.text ?? ''), key = vs + fs; if (!seen.has(key)) seen.set(key, {name: /#define SHADER_NAME (\S+)/.exec(fs)?.[1] ?? '?', where, vs, fs}); } };
take('start');
let n = 0;
for (const e of M.debug.list()) {
  if (!only.test(e.id)) continue;
  try { M.debug.jump(e.id); M.advance(0.1); M.liveFrame(1 / 60); M.liveFrame(1 / 60); n++; } catch (x) { console.log('FAILED', e.id, String(x.stack ?? x).split('\n').slice(0, 3).join(' | ')); }
  take(e.id);
}
writeFileSync(out, JSON.stringify([...seen.values()]));
console.log(`${n} entries, ${seen.size} programs → ${out}`);
if (page.errors.length) console.log([...new Set(page.errors)].slice(0, 6).join('\n'));
process.exit(0);
