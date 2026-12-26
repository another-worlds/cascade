// Rebuild the whole model. Steps that do not need each other run side by side, on half of the cores. Run from anywhere: node docs/world/all.mjs
// node docs/world/all.mjs after LOG   goes on from the place where the run with this log has stopped
// node docs/world/all.mjs quick   leaves out the long measurements and keeps their last numbers: about four minutes
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HALF } from './jobs.mjs';
const quick = process.argv[2] === 'quick', here = fileURLToPath(new URL('.', import.meta.url)), t0 = Date.now();
// name: [processes, what must be ready before]. ends.mjs and water/place.mjs write into pages that build.mjs also touches.
const S = {
  check: [11, []], build: [12, ['check']], waves: [11, ['check']], big: [9, ['check']], people: [1, ['check']], 'anchors/money': [8, ['check']], outpost: [1, ['outpost compare']], day: [1, ['outpost']],
  ...(quick ? {} : { push: [16, ['check']], hub: [16, ['check']], 'moon/power': [16, ['check']], 'outpost compare': [16, ['check']], 'dark/dark': [12, ['build']], 'silence cases': [16, ['check']], 'silence try': [16, ['silence cases']], 'silence nopost': [16, ['silence try']], budget: [16, ['check']], waste: [12, ['build']], 'places/ports compare': [16, ['check']], 'places/mine try': [16, ['check']], 'places/everyone find': [16, ['check']], 'anchors/error flows': [16, ['check']], 'anchors/error free': [16, ['check']], 'anchors/error new': [16, ['check']] }),
  land: [1, ['build']], ends: [1, ['build', 'people']], books: [1, ['build']], draw: [1, ['build']], work: [1, ['build', 'push', 'outpost compare']], pult: [1, ['check']],
  'metal/place': [1, ['build']], 'water/place': [1, ['build', 'ends']], 'water/thing': [1, ['build']], 'water/tanker': [1, ['build']], 'moon/passports': [1, ['build']],
};
S['places/island calm'] = [16, ['check']]; S['places/island'] = [1, ['places/island calm']]; S['places/ports calm'] = [16, ['check']]; S['places/ports'] = [1, ['places/ports calm', 'places/ports compare']];
S['metal/rounds'] = [1, ['build']]; S['dark/place'] = [1, ['check']]; S['answers collect'] = [12, ['build']]; S.answers = [1, ['answers collect']]; S['places/rudny'] = [16, ['check']];
S['places/everyone'] = [1, ['places/everyone find']]; S['places/sheet-people'] = [1, ['places/everyone find']];
S['places/districts'] = [1, ['build', 'people', ...(quick ? [] : ['anchors/error flows'])]];
S['places/sheets'] = [1, ['places/districts']];
S['anchors/page'] = [1, ['build', 'people', 'land', 'books', 'anchors/money', ...Object.keys(S).filter(k => k.startsWith('anchors/error'))]];
for (const x of Object.values(S)) x[1] = x[1].filter(k => S[k]);
const done = new Set(process.argv[2] === 'after' ? fs.readFileSync(process.argv[3], 'utf8').split('\n').map(x => x.match(/^да  (.+), \d+ с$/)?.[1]).filter(Boolean) : []), on = new Map(); let free = HALF, bad = null;
await new Promise(end => {
  const turn = () => {
    if (!on.size && (bad || done.size === Object.keys(S).length)) return end();
    if (!bad) for (const [k, [want, after]] of Object.entries(S)) {
      const n = Math.min(want, HALF); if (done.has(k) || on.has(k) || n > free || !after.every(x => done.has(x))) continue;
      free -= n; on.set(k, Date.now()); const [f, ...args] = k.split(' '), c = spawn(process.execPath, [here + f + '.mjs', ...args], { env: { ...process.env, WORLD_PROCS: String(n) } }); let text = ''; c.stdout.on('data', x => text += x); c.stderr.on('data', x => text += x);
      c.on('exit', code => { console.log(`${code ? 'НЕТ' : 'да '} ${k}, ${Math.round((Date.now() - on.get(k)) / 1000)} с`); if (code) { bad = k; console.log(text.slice(-1500)); } on.delete(k); done.add(k); free += n; turn(); });
    }
  };
  turn();
});
console.log(bad ? `Остановлено на «${bad}»` : `Всё собрано за ${Math.round((Date.now() - t0) / 1000)} с`); process.exitCode = bad ? 1 : 0;
