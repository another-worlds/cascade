// The five playable ends of the chains: what comes, what leaves, how often in an hour of play. Writes a table into README.md.
// Alex, 25 December: a day of the demo is two hours. Run after build.mjs: node docs/world/ends.mjs
import fs from 'node:fs';
import { read, plain } from './model.mjs';
const here = p => new URL(p, import.meta.url), r = JSON.parse(fs.readFileSync(here('run.json'), 'utf8')), W = plain(read()), good = Object.fromEntries(W.goods.map(g => [g.id, g.name])), fleet = Object.fromEntries(W.fleets.map(f => [f.id, f.name.toLowerCase()])), DAY_H = 2;
const num = x => x >= 1e6 ? (x / 1e6).toFixed(2).replace('.', ',') + ' млн' : x >= 1e4 ? Math.round(x / 1000) + ' тыс.' : x >= 10 ? String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' ') : x.toFixed(1).replace('.', ',').replace(/,0$/, '');
const sum = (key, id, not = []) => { const o = {}; for (const f of r.flow) if (f[key] === id && !not.includes(f.a) && !not.includes(f.b)) o[f.good] = (o[f.good] || 0) + f.t_day; return Object.entries(o).filter(x => x[1] >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, t]) => `${good[g]} ${num(t)}`).join(', ') || '–'; };
const often = (id, not = []) => { const o = {}; for (const t of r.trips) if ((t.a === id || t.b === id) && !not.includes(t.a) && !not.includes(t.b)) (o[t.ship] ??= { in: 0, out: 0 })[t.b === id ? 'in' : 'out'] += t.per_day; return Object.entries(o).map(([s, x]) => [s, Math.max(x.in, x.out) / 24 * (24 / DAY_H)]).filter(x => x[1] >= 0.04).sort((a, b) => b[1] - a[1]).map(([s, k]) => `${fleet[s]} ${60 / k >= 90 ? `раз в ${num(1 / k)} ч` : 60 / k >= 1.5 ? `раз в ${num(60 / k)} мин` : `${num(k / 60)} в минуту`}`).join(', '); };
const rows = [
  ['1', 'Порт города', sum('b', 'city', ['quarry']), sum('a', 'city', ['quarry']), '18 тысяч вахтовиков в сутки туда и обратно', often('city', ['quarry']), 'потоки'],
  ['2', 'Порт «Ворот» и части станции', sum('b', 'gate'), sum('a', 'gate'), 'в порту каждый пятнадцатый из 1,09 млн работающих ([кто они](people.md))', often('gate'), 'потоки и [место танкера](water/README.md)'],
  ['3', '«Архипелаг»', sum('b', 'arch'), sum('a', 'arch'), '35 000 на десяти связках островов', often('arch'), 'потоки'],
  ['4', 'Аванпост «Рудный-7»', 'вода, еда и детали, вместе полтонны', sum('a', 'rudny'), '14 забойщиков, вокруг девять человек по именам', often('rudny'), '**территория, пути, люди, решения**: [лист](metal/README.md), [люди](outpost.md)'],
  ['5', '«Слепая», новое место без закона', 'зарплата полей, детали без бумаги, добыча с Луны', 'детали, долги', 'около 900 человек', 'лодка раз в 7 ч, рабочие полей каждый вечер', '[место, роль, потоки](dark/README.md)'],
];
if (process.argv[2] === 'show') console.log(rows.map(x => x.join(' | ')).join('\n'));
const F = here('README.md'), s = fs.readFileSync(F, 'utf8'), a = '<!-- ends: made by ends.mjs -->\n', b = '<!-- /ends -->', i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) throw new Error('no marks in README.md');
fs.writeFileSync(F, `${s.slice(0, i + a.length)}\n| № | Место | Приходит, т в сутки | Уходит, т в сутки | Кто там | За игровой час, если сутки идут 2 часа | Насколько подробно сейчас |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows.map(x => `| ${x.join(' | ')} |`).join('\n')}\n\n${s.slice(j)}`); console.log('README.md: ends');
