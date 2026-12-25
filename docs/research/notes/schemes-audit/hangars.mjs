// The plan of the city's hangars with the times the game has measured: node hangars.mjs
// Takes run.mjs of claude/2026-12-24-city-hangars at a fixed commit, puts the measured phases in place of the planned ones and runs it again.
// The phases: docs/plans/gameplay/hangars.md of claude/2026-12-24-rotating-hangars, «Что намерено»: landing 49, clamp 10, floor 24, change of pallets below 34 (planned 12), take-off 12 (planned 35); the whole cycle 185, 95 of 100 under 217.
// The phases add up to 173, so what is missing to the measured cycle is put into the rest of the gate. The big gates of the megadock are not built and keep the plan.
import {execFile, execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const AT = 'cd4aa6c1', here = fileURLToPath(new URL('.', import.meta.url)), src = execFileSync('git', ['show', `${AT}:docs/research/notes/city-hangars/run.mjs`], {cwd: here, encoding: 'utf8'});
const once = (t, a, b) => { if (t.split(a).length !== 2) throw new Error(`run.mjs changed: «${a}»`); return t.replace(a, () => b); };
const CASES = [['обычный час', '{}'], ['обычный час, в каждом месте сломаны одни ворота', '{gatesOut: 1}'], ['час пик', '{rate: () => 1.43}'], ['час пик, сломаны одни ворота', '{rate: () => 1.43, gatesOut: 1}']];
const PHASES = [['план, круг 170 с', null], ['замер, круг 185 с', '{approach: 49, clamp: 10, ride: 24, swap: 34, leave: 12, clear: 32}'], ['самые медленные 5 %, 217 с', '{approach: 49, clamp: 10, ride: 24, swap: 62, leave: 12, clear: 36}']];
const planned = 'const S = {approach: 45, clamp: 10, ride: ride(40, 2, 0.5), swap: 12, leave: 35, clear: 20};', head = "for (const slow of [1, 1.33, 1.5, 2]) for (const [c, o] of [['plateau', {}], ['one gate out', {gatesOut: 1}], ['peak', {rate: () => 1.43}]])";
const tmp = mkdtempSync(join(tmpdir(), 'hangars-audit-'));
const jobs = PHASES.flatMap(([p, s], i) => CASES.map(([c, o], k) => new Promise((ok, no) => { const f = join(tmp, `r${i}${k}.mjs`); writeFileSync(f, once(s ? once(src, planned, `const S = ${s};`) : src, head, `for (const slow of [1]) for (const [c, o] of [['x', ${o}]])`)); execFile(process.execPath, [f, 'slow'], {encoding: 'utf8'}, (e, out) => { const m = out?.match(/p95 ([\d.]+) min, worst place (\w+) ([\d.]+)/); if (e || !m) no(e ?? new Error(out)); else ok({p, c, all: +m[1], place: m[2], worst: +m[3]}); }); })));
const R = await Promise.all(jobs); rmSync(tmp, {recursive: true, force: true});
const NAME = {strelka: '«Стрелка»', span2: 'торговый', anvil3: 'жилая', cascade0: 'главный дом', slab0: 'склад', gate0: 'мегадок'}, ru = (v) => v.toLocaleString('ru-RU');
for (const [p] of PHASES) { console.log(p); for (const r of R.filter((q) => q.p === p)) console.log(`  ${r.all <= 5 ? 'да ' : 'НЕТ'}  ${r.c}: у 95 % ${ru(r.all)} мин; хуже всего ${NAME[r.place]}, ${ru(r.worst)} (порог 5)`); }
