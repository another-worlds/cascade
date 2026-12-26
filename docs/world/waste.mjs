// Air, sewage and rubbish: what comes out of the people of every place, and what happens to the Moon if the station melts its own rubbish. Run: node docs/world/waste.mjs
// Written before the first run: the melting is seen when the metal of the Moon to «Ворота» falls by a tenth in 9 of 12 worlds or more.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 60, WORLDS = 12, SH = [0, 0.03, 0.07, 0.15], K = { o2: 0.84, co2: 1.0, sludge: 0.12, metal: 0.15 }; // kg a day a person: oxygen by nets.mjs of the station, breath and dry sludge are usual norms of life support, not looked up; the share of metal in things is a guess
const used = p => ['wares', 'parts', 'cells', 'modules', 'metal'].reduce((a, g) => a + p.people * (p.uses?.[g] || 0) / T, 0);
const live = ({ seed, sh }) => { const raw = read(), P = plain(raw).places.find(p => p.id === 'gate'); if (sh) raw.places.find(p => p.id === 'gate').lines.push({ id: 'remelt', name: 'Переплавка', t_day: [used(P) * sh, 'посчитано', ''], mw: [used(P) * sh * 0.6 / 24, 'догадка', ''], in: {}, out: { metal: [1, 'посчитано', ''] }, steady: true });
  const w = new World(raw, { seed }); if (sh) w.P.gate.made.delete('metal'); /* it still buys metal, so it pays as a buyer */ w.warm(30).run(DAYS); const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); const f = (a, g) => (w.flow[`${a}>gate:${g}`]?.kg || 0) / T / DAYS, ex = (g) => w.day.reduce((a, d) => a + d.price.kupol[g], 0) / DAYS;
  return { moon: f('kupol', 'metal') + f('gorn', 'metal'), belt: f('arch', 'metal'), alloy: f('kupol', 'alloy'), price: ex('metal'), fe: (w.flow['rudny>gorn:ore_fe']?.kg || 0) / T / DAYS, rudny: ((w.flow['rudny>gorn:ore_fe']?.kg || 0) * w.goods.ore_fe.base + (w.flow['rudny>gorn:ore_ti']?.kg || 0) * w.goods.ore_ti.base) / T / DAYS * 0.85, short: w.events.filter(e => e.kind === 'нехватка' && e.at === 'gate' && e.good === 'metal' && e.t > 0).reduce((a, e) => a + (e.end ?? w.t) - e.t, 0), hull: w.P.gate.lines.find(l => l.id === 'yard').sum / T / DAYS }; };
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), t = x => x >= 1e4 ? n(x / 1e3) + ' тыс.' : x >= 10 ? n(x) : n(x, x < 1 ? 2 : 1), W = plain(read()), RUN = JSON.parse(fs.readFileSync(new URL('./run.json', import.meta.url), 'utf8'));
  const S = Array.from({ length: WORLDS }, (_, i) => i + 1), r = await pool(fileURLToPath(import.meta.url), SH.flatMap(sh => S.map(seed => ({ seed, sh })))), part = i => r.slice(i * WORLDS, (i + 1) * WORLDS), mean = (i, k) => part(i).reduce((a, x) => a + x[k], 0) / WORLDS, cmp = (i, k, d = 0) => i ? `${n(mean(i, k), d)} (${part(i).filter((x, j) => x[k] > part(0)[j][k]).length}, ${part(i).filter((x, j) => x[k] < part(0)[j][k]).length})` : n(mean(0, k), d);
  const G = W.places.find(p => p.id === 'gate'), rub = used(G), yardMetal = RUN.flow.filter(x => x.b === 'gate' && x.good === 'metal').reduce((a, x) => a + x.t_day, 0), rows = W.places.filter(p => p.people && !p.outside && p.id !== 'land'), low = part(3).filter((x, j) => x.moon < part(0)[j].moon * 0.9).length;
  const closed = p => !['city', 'quarry'].includes(p.id), wet = p => closed(p) ? (p.loops || []).reduce((a, l) => a + (l.good === 'water' ? l.kg_day : 0), 0) || Math.max(10, p.uses?.water || 0) : 142, dot = x => x < 0.005 ? '–' : t(x); // 142 litres: the homes of Singapore, anchors/sources.md
  fs.writeFileSync(new URL('waste.md', import.meta.url), `# Воздух, стоки и мусор: что выходит из людей

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`waste.mjs\`, руками не править. Раньше этих чисел не было ни на одной странице.

## Сколько чего, за сутки

| Место | Людей | Кислород, т | Стоки, т | Сухой осадок, т | Отслужившие вещи, т |
| --- | --- | --- | --- | --- | --- |
${rows.map(p => `| ${p.name} | ${n(p.people)} | ${closed(p) ? t(p.people * K.o2 / T) : 'воздух снаружи'} | ${t(p.people * wet(p) / T)} | ${dot(p.people * K.sludge / T)} | ${dot(used(p))} |`).join('\n')}

- **Воздух возвращается почти весь.** Станции нужно ${n(G.people * K.o2 / T)} т кислорода в сутки, и его собирают из выдоха на месте. Привезти надо только то, что ушло в шлюзы: на листах станции 23 т, это 26 т воды. По весу мелочь, по
  времени нет: запас воздуха секции трое суток.
- **Стоки торопят сильнее всего.** Бак секции полон через полсуток. Встала чистка, и двенадцать часов спустя секция бережёт воду. Это короче всех запасов станции, кроме тепла.
- **Осадок нужен фермам.** ${n(G.people * K.sludge / T)} т сухого осадка станции против ${n(RUN.lines.filter(x => x.at === 'gate' && x.line === 'farms').reduce((a, x) => a + x.t_day, 0))} т своей еды: удобрения хватает с запасом, лишнее уходит в мусор.
- **Мусор девать некуда.** У города есть стена. У «Ворот» ${n(rub)} т в сутки, ${n(rub / 22)} кассеты. На листах сказано только про старые узлы: 45 т в сутки идут на переплав. Про остальное ни слова.

## Мусор «Ворот» решает, нужно ли железо Луны

Станция берёт ${n(yardMetal)} т металла в сутки. В её мусоре, если металла там ${n(K.metal * 100)} % [догадка], лежит ${n(rub * K.metal)} т. Опыт: часть мусора переплавляют на месте.

| Из мусора вернули металлом | Металла с Луны, т | Металла из пояса, т | Цена металла в «Куполе», кр | Железной руды с «Рудного-7», т | Выручка рудника, кр |
| --- | --- | --- | --- | --- | --- |
${SH.map((s, i) => `| ${n(s * 100)} %, ${n(rub * s)} т | ${cmp(i, 'moon')} | ${cmp(i, 'belt')} | ${cmp(i, 'price')} | ${cmp(i, 'fe')} | ${cmp(i, 'rudny')} |`).join('\n')}

По ${WORLDS} мирам, в скобках в скольких стало больше и меньше. Порог записан до прогона: металл Луны падает на десятую часть в девяти мирах из двенадцати. ${low >= 9 ? `**Перейдён:** при ${n(SH[3] * 100)} % в ${low} мирах.` : `**Не перейдён:** при ${n(SH[3] * 100)} % только в ${low} мирах.`}

## Вопрос и совет

**Куда «Ворота» девают мусор?** ${low >= 9 ? 'Если переплавляют сами, железо Луны им почти не нужно, а [город под «Рудным-7»](places/rudny.md) живёт именно на железо.' : 'Железо Луны от этого почти не зависит.'}

Мой совет: **увозят гиганты.** Кассеты всё равно уходят обратно, мусора в них ${n(rub / RUN.flow.filter(x => x.a === 'gate' && x.good === 'cass_out').reduce((a, x) => a + x.t_day, 0) * 100, 1)} % груза, а переплавка стоит людей и места, которых у станции нет. Так сохраняется смысл Луны, и у игры появляется вещь, которую возят все и не
хочет никто. В модели так и считается: вещи, которые отслужили, из неё уходят. Решение за Лёшей, если он захочет станцию, которая перерабатывает всё.

## Чего здесь нет

- В опыте металлолом входит в мир как новый металл, из мусора его никто не вычитает: самого мусора в модели нет.
- Норма выдоха и осадка это обычные числа систем жизнеобеспечения, источник я не открывал. Доля металла в мусоре догадка.
- Стоки города взяты по домам Сингапура, 142 литра на человека; у посёлков Луны десять килограммов на человека, как их расход воды.
- Мусор планеты не показан: людей и поля планеты мы не показываем.
`);
  console.log('waste.md', SH.map((s, i) => `${s}: moon ${n(mean(i, 'moon'))}, belt ${n(mean(i, 'belt'))}, ore ${n(mean(i, 'fe'))}, price ${n(mean(i, 'price'))}`).join('; '), 'worlds below', low);
}
