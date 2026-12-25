// How long until a stopped source is felt: one source stops in a calm world, and we wait until the store it feeds is empty.
// Writes the table into for-game.md between marks. Run: node docs/world/waves.mjs
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
const T = 1000, D = plain(read()), good = Object.fromEntries(D.goods.map(g => [g.id, g.name])), stop = (at, ...lines) => lines.map(line => ({ day: 0, kind: 'break', at, line, days: 30, name: 'проба' }));
const CASES = [
  ['рудник захвачен', [], 'gorn', 'ore_ti', '«Горн»', 'rudny'], ['рудник захвачен', [], 'gorn', 'ore_fe', '«Горн», железо ещё везёт каторга', 'rudny'],
  ['встали забои рудника и каторги', [...stop('rudny', 'fe', 'ti', 'cu'), ...stop('tishina', 'fe')], 'gorn', 'ore_fe', '«Горн»'],
  ['встали забои рудника', stop('rudny', 'fe', 'ti', 'cu'), 'gorn', 'ore_fe', '«Горн», железо ещё везёт каторга'],
  ['встали забои рудника', stop('rudny', 'fe', 'ti', 'cu'), 'gorn', 'ore_ti', '«Горн»'],
  ['встал забой «Ледника»', stop('ice', 'dig'), 'ice', 'ice', 'насос «Ледника»'],
  ['встал насос «Ледника»', stop('ice', 'pump'), 'ice', 'water', 'баки «Ледника»'],
  ['встал насос «Ледника»', stop('ice', 'pump'), 'farm', 'water', '«Оранжереи»'],
  ['встал лагерь соли', stop('camp', 'li', 'cu'), 'sever', 'ore_li', 'батареи «Севера»'],
  ['встали забои рудника', stop('rudny', 'fe', 'ti', 'cu'), 'gate', 'alloy', 'стапели «Ворот»'],
  ['закрыт пояс', [{ day: 0, kind: 'close', at: 'arch', days: 30, name: 'проба' }], 'gate', 'water', 'гиганты у «Ворот»'],
];
const n = (x, k = 0) => x.toFixed(k).replace('.', ','), time = h => h >= 48 ? `${n(h / 24, 1)} суток` : `${n(h)} ч`, play = h => h * 5 >= 90 ? `${n(h / 12, 1)} ч` : `${n(h * 5)} мин`;
const wait = ([, shocks, p, g, , held], k) => { const w = new World(read(), { hazards: false, shocks }).warm(25 + k * 3), s = w.P[p]; if (held) w.P[held].taken = true; for (let i = 0; i < 24 * 4 * 24; i++) { w.step(); if (s.stock[g] <= s.cap[g] * 0.03) return w.t; } return null; };
if (process.send) process.on('message', m => process.send(wait(CASES[m.c], m.k), () => process.disconnect()));
else {
const job = m => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('error', no); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(m); }), all = [];
for (const k of [0, 1, 2]) all.push(await Promise.all(CASES.map((_, c) => job({ c, k })))); // nine worlds at a time
const rows = CASES.map(([why, , p, g, who], c) => { const out = all.map(x => x[c]), ok = out.filter(x => x !== null); return { why, g, who, p, h: ok.length === 3 ? ok.reduce((a, b) => a + b) / 3 : null, out }; });
for (const r of rows) console.log(r.why, '→', r.who, good[r.g], r.out.map(x => x === null ? 'нет' : n(x, 1)).join(' / '));
const seen = rows.filter(r => r.h !== null).sort((a, b) => a.h - b.h), never = rows.filter(r => r.h === null);
const F = new URL('for-game.md', import.meta.url), s = fs.readFileSync(F, 'utf8'), a = '<!-- waves: made by waves.mjs -->\n', b = '<!-- /waves -->', i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) throw new Error('no marks');
fs.writeFileSync(F, `${s.slice(0, i + a.length)}\n| Что встало | Кто останется ни с чем | Через сколько в модели | В игре, если склады в 12 раз меньше | За 20–60 минут |\n| --- | --- | --- | --- | --- |\n${seen.map(r => `| ${r.why} | ${r.who}: ${good[r.g]} | ${time(r.h)} | ${play(r.h)} | ${r.h * 5 <= 65 ? 'да' : r.h * 5 <= 100 ? 'чуть дольше' : 'нет'} |`).join('\n')}\n${never.map(r => `| ${r.why} | ${r.who} | за 24 суток не кончилось | – | – |`).join('\n')}${never.length ? '\n' : ''}\n${s.slice(j)}`);
}
