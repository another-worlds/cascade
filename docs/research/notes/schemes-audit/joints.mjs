// The joints of the station by its own data: node joints.mjs [commit]
// A joint is where two parts meet and hand something over. Reads services.json with «git show» at a fixed commit, changes nothing.
// The limits СТ-1…СТ-3 are in README.md next to this file, written before the first run.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const AT = process.argv[2] ?? 'bb48a023', here = fileURLToPath(new URL('.', import.meta.url));
const D = JSON.parse(execFileSync('git', ['show', `${AT}:docs/research/notes/station-schemes/services.json`], {cwd: here, encoding: 'utf8', maxBuffer: 1e8}));
const say = (t = '') => console.log(t), S = new Map(D.services.map((s) => [s.id, s])), name = (id) => S.get(id)?.name ?? `«${id}»`;
const verdict = (t, good) => say(`  ${good ? 'да ' : 'НЕТ'}  ${t}`);

say(`СТЫКИ СТАНЦИИ «ВОРОТА», коммит ${AT}: строк в данных ${D.services.length}`);

say('\nСТ-1. СВЯЗЬ НАЗВАЛИ ОБЕ СЛУЖБЫ');
// «all» in the list of links is read kindly: this service answers everybody who names it
const ALL = new Set(D.services.filter((s) => s.with?.includes('all')).map((s) => s.id)), links = new Map(), unknown = [];
for (const s of D.services) for (const w of s.with ?? []) { if (w === 'all') continue; if (!S.has(w)) { unknown.push(`${s.name}: «${w}»`); continue; } const k = [s.id, w].sort().join('|'); links.set(k, (links.get(k) ?? new Set()).add(s.id)); }
for (const [k, v] of links) for (const id of k.split('|')) if (ALL.has(id)) v.add(id);
const both = [...links].filter(([, v]) => v.size === 2), one = [...links].filter(([, v]) => v.size === 1);
verdict(`связей ${links.size}, обе стороны назвали ${both.length}, только одна ${one.length}`, one.length === 0);
if (unknown.length) say(`       названо то, чего в списке служб нет: ${unknown.join('; ')}`);
const silent = new Map(); for (const [k, v] of one) { const [by] = v, other = k.split('|').find((x) => x !== by); silent.set(other, [...(silent.get(other) ?? []), by]); }
for (const [id, by] of [...silent].sort((a, b) => b[1].length - a[1].length).slice(0, 8)) say(`       ${name(id)} не называет в ответ: ${by.map(name).join(', ')}`);

say('\nСТ-2. КТО ПЕРЕДАЁТ РЕСУРС, ТОТ НАЗЫВАЕТ ДРУГОГО');
// power reaches everyone and comes by a common net, so it is counted apart
const named = (a, b) => links.has([a, b].sort().join('|')); let all = 0, ok = 0; const miss = [];
for (const [r, R] of Object.entries(D.resources)) {
  const give = D.services.filter((s) => s.out[r]), take = D.services.filter((s) => s.in[r]); if (r === 'power' || !give.length) continue;
  // parts go from the store to the posts of «Обход и ремонт», and it answers everybody: a joint through it counts
  const via = give.some((g) => named(g.id, 'repair')) && r === 'parts';
  for (const t of take) { const from = give.filter((g) => g.id !== t.id); if (!from.length) continue; all++; if (via || from.some((g) => named(g.id, t.id))) ok++; else miss.push([R.name, from.map((g) => g.name).join(' или '), t.name]); }
}
verdict(`передач между службами ${all}, хотя бы одна сторона назвала другую у ${ok}, ни одна у ${all - ok}`, ok === all);
for (const r of new Set(miss.map((m) => m[0]))) say(`       ${r}, от «${miss.find((m) => m[0] === r)[1]}»: ${miss.filter((m) => m[0] === r).map((m) => m[2]).join(', ')}`);
const pw = D.services.filter((s) => s.in.power), pn = pw.filter((s) => named('power', s.id)); say(`       ток берут ${pw.length} служб, связь с «Энергией» названа у ${pn.length}`);

say('\nСТ-3. СКВОЗЬ ЧЕЙ ПОЯС ИДЁТ, НИЧЕГО ТАМ НЕ ОСТАВЛЯЯ');
const DOOR = {water: 30}, belt = (km) => D.zones.find((z) => km >= z[2] && km < z[3]); let pass = 0, why = 0; // goods from outside come by the cargo places, 22.5 km; water by the tankers, 30 km
for (const [r, R] of Object.entries(D.resources)) {
  const pts = D.services.filter((s) => s.in[r] || s.out[r]).flatMap((s) => s.at.map((a) => a[0])); if (R.outside) pts.push(DOOR[r] ?? 22.5); if (!pts.length) continue;
  const lo = Math.min(...pts), hi = Math.max(...pts), used = new Set(pts.map((k) => belt(k)?.[0])), through = D.zones.filter((z) => z[2] > lo && z[3] < hi && !used.has(z[0]));
  if (!through.length) continue; pass += through.length; say(`       ${R.name}: с ${lo} по ${hi} км, сквозь: ${through.map((z) => z[1].toLowerCase()).join(', ')}`);
}
const reason = D.services.filter((s) => s.why || s.through || s.around).length; why = reason;
verdict(`сквозных проходов ${pass}, поля «почему не в обход» в данных нет ни у одной службы из ${D.services.length}: причин записано ${why}`, pass === 0 || why >= pass);
say('       это только проходы «насквозь и мимо»; пояса, где ресурс берут и пускают дальше, сюда не вошли');
