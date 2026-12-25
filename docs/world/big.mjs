// What the world does when something big breaks: eight quiet worlds, one trouble in each, side by
// side with the same world without it. Writes chronicle-big.md. node docs/world/big.mjs, 10 seconds.
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
const WARM = 25, DAYS = 40, CASES = [
  { title: 'Пояс закрыт на восемь суток', shocks: [{ day: 1, kind: 'close', at: 'arch', days: 8, name: 'каменный поток в поясе' }] },
  { title: 'Два танкера из трёх стоят десять суток', shocks: [{ day: 1, kind: 'ships', at: 'gate', fleet: 'tanker', n: 2, good: 'water', days: 10, name: 'два танкера из трёх на ремонте' }] },
  { title: 'Врата молчат десять суток', shocks: [{ day: 1, kind: 'close', at: 'out', days: 10, name: 'врата не отвечают' }] },
  { title: '«Сортировка» стоит шесть суток', shocks: [{ day: 1, kind: 'break', at: 'gate', line: 'sort', days: 6, name: 'сгорел привод' }] },
  { title: '«Ворота» закрыты четверо суток', shocks: [{ day: 1, kind: 'close', at: 'gate', days: 4, name: 'тревога гражданской обороны' }] },
  { title: 'Обе половины полей погибли на десять суток', shocks: [{ day: 1, kind: 'break', at: 'land', line: 'north', days: 10, name: 'буря' }, { day: 1, kind: 'break', at: 'land', line: 'south', days: 10, name: 'та же буря' }] },
  { title: '«Рудный-7» держат двадцать суток', shocks: ['fe', 'ti', 'cu'].map(line => ({ day: 1, kind: 'break', at: 'rudny', line, days: 20, name: 'рудник захвачен' })) },
  { title: 'Луна без тока трое суток', shocks: [{ day: 1, kind: 'break', at: 'kupol', line: 'n1', days: 3, name: 'вспышка на звезде' }, ...['n2', 'n3'].map(line => ({ day: 1, kind: 'break', at: 'kupol', line, days: 3, name: 'та же вспышка' }))] },
];
const over = /^(починили|порт открыт|запас вернулся|линия пошла|норму сняли|очередь прошла|вода кораблям есть|ток есть|отбили|дошёл|суда вернулись)$/;
const live = shocks => { const w = new World(read(), { hazards: false, shocks }).warm(WARM).run(DAYS), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); return { events: w.events, day: w.day, made: Object.fromEntries(Object.values(w.P).flatMap(p => p.lines.map(l => [`${p.id}.${l.id}`, l.sum / 1000]))), giants: w.ships.filter(v => v.f.id === 'giant').reduce((a, v) => a + v.trips, 0) / 2 }; };
if (process.send) process.on('message', x => process.send(live(x), () => process.disconnect()));
else {
  const job = x => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('error', no); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(x); });
  const d = plain(read()), [calm, ...all] = await Promise.all([job([]), ...CASES.map(c => job(c.shocks))]), n = x => Math.round(x).toLocaleString('ru'), short = id => d.places.find(p => p.id === id).short;
  const when = t => { const m = Math.round(t * 60), r = m % 1440; return `${Math.floor(m / 1440) + 1}-е сутки, ${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`; };
  const key = e => e.kind + e.text.replace(/[\d,.]+/g, ''), known = new Set(calm.events.map(key));
  const rows = [], body = [];
  CASES.forEach((c, i) => {
    const r = all[i], roots = r.events.filter(e => e.t >= 23 && c.shocks.some(x => e.text.includes(x.name))).map(e => e.id), hit = new Set(roots); for (const e of r.events) if (hit.has(e.cause)) hit.add(e.id);
    const chain = r.events.filter(e => hit.has(e.id) || (e.t > 24 && /^(норма|ток режут|нет воды кораблям|спуск)$/.test(e.kind) && !known.has(key(e)))), places = [...new Set(chain.map(e => e.at))], folk = places.reduce((a, p) => a + (d.places.find(q => q.id === p).people || 0), 0);
    const back = (() => { // five days at a time: a store breathes by itself from day to day
      const mean = (days, k, p, g) => { let a = 0; for (let j = k - 4; j <= k; j++) a += days[j].stock[p][g]; return a / 5; };
      for (let k = r.day.length - 1; k > 4; k--) for (const p of ['gate', 'city', 'land', 'arch']) for (const g of ['water', 'food', 'wares', 'metal', 'parts', 'alloy']) { const cap = (d.places.find(q => q.id === p).goods[g]?.cap || 0) * 1000; if (cap && mean(calm.day, k, p, g) - mean(r.day, k, p, g) > cap * 0.2) return k + 1; } return 1; })();
    const ration = r.events.filter(e => e.kind === 'норма' && e.t > 0 && !known.has(key(e))).map(e => ({ who: e.at, g: e.good, h: ((e.end ?? DAYS * 24) - e.t) })), lost = calm.giants - r.giants, price = {}; r.day.forEach((x, k) => { for (const p of ['gate', 'city', 'land']) for (const g of ['water', 'food', 'wares', 'metal', 'parts', 'alloy']) if (x.price[p]?.[g]) { const u = x.price[p][g] / calm.day[k].price[p][g]; if (u > (price.u || 1.02)) Object.assign(price, { u, p, g }); } });
    rows.push(`| [${c.title}](#${i + 1}) | ${places.map(short).join(', ')} | ${ration.length ? [...new Set(ration.map(x => `${short(x.who)}: ${d.goods.find(g => g.id === x.g).name}, ${x.h < 48 ? n(x.h) + ' ч' : n(x.h / 24) + ' сут'}`))].join('; ') : 'никто'} | ${price.u ? `${d.goods.find(g => g.id === price.g).name}, ${short(price.p)}, +${Math.round((price.u - 1) * 100)} %` : '–'} | ${lost > 0.5 ? n(lost) : '–'} | ${back >= DAYS ? `дольше ${DAYS} суток` : `на ${back}-е сутки`} |`);
    body.push(`<a id="${i + 1}"></a>`, '', `### ${i + 1}. ${c.title}`, '', `Коснулось ${n(folk)} человек.`, '', ...chain.slice(0, 18).map(e => `- **${when(e.t)}.** ${e.text}${e.cause && !roots.includes(e.cause) ? ` ← ${e.cause}` : ''} \`${e.id}\``), ...(chain.length > 18 ? [`- …и ещё ${chain.length - 18}`] : []), '');
  });
  fs.writeFileSync(new URL('./chronicle-big.md', import.meta.url), ['# Большие беды: что делает мир, когда ломается крупное', '', `Собрано \`big.mjs\`, руками не править. Восемь одинаковых спокойных миров, в каждом одна беда в начале вторых суток; рядом тот же мир без неё.`, `Прожито ${DAYS} суток после беды. «Вернулся» значит, что вода, еда, товары, металл, сплав и детали в больших местах держатся в среднем за пять суток не ниже спокойного мира больше чем на пятую часть склада. Только факты модели.`, '', '| Беда | До кого дошла | Кто жил по норме | Что подорожало сильнее всего | Гигантов не пришло | Мир вернулся |', '| --- | --- | --- | --- | --- | --- |', ...rows, '', '## По часам', '', ...body].join('\n').trimEnd() + '\n'); console.log(rows.join('\n'));
}
