// Проба 2б, зал корабля: ползёт ли краска вслед за чертежом и сколько меток видно сразу?
// Корабль в чертеже делают уже и шире, руками больше ничего не правят.
//   node probe-2b-hall.mjs <папка blueprint, где рядом лежит src>
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir = process.argv[2], load = async (half) => {
  const t = mkdtempSync(join(tmpdir(), 'hall-')); cpSync(dir, join(t, 'blueprint'), {recursive: true}); cpSync(join(dir, '../src'), join(t, 'src'), {recursive: true}); writeFileSync(join(t, 'package.json'), '{"type":"module"}');
  const f = join(t, 'blueprint/hangar.mjs'), s = readFileSync(f, 'utf8'), q = s.replace('half: [5, 9]', `half: [${half}]`); if (half + '' !== '5,9' && q === s) throw new Error('нет строки half'); writeFileSync(f, q);
  const at = (n) => pathToFileURL(join(t, 'blueprint', n)).href;
  try { const H = await import(at('hangar.mjs')), {buildHall} = await import(at('hall.mjs')), {paintOf} = await import(at('paint-check.mjs')), S = buildHall(H.drawing(H.solve().at)); return {S, H, paint: paintOf(S)}; } catch (e) { return {no: e.message}; } finally { rmSync(t, {recursive: true, force: true}); }
};
const key = (p) => `${p.kind} ${p.mat ?? p.text} ${p.r.map((v) => v.toFixed(2))}`, base = await load([5, 9]), K = new Set(base.paint.map(key));
for (const half of [[4, 8], [4.5, 9], [5.5, 9], [6, 10]]) {
  const v = await load(half), name = `корабль ${half[0] * 2} × ${half[1] * 2} м`;
  console.log(v.no ? `${name}: чертёж отказал: ${v.no.replace("the pad's marks do not fit", 'не помещаются')}` : `${name}: меток ${v.paint.length}, сами сдвинулись ${v.paint.filter((p) => !K.has(key(p))).length}`);
}
// Шум: сколько надписей человек прочтёт, стоя на одном месте. Глаз 1,65 м, поле зрения 90° вбок, мелкая строка
// 18 точек на экране Full HD (ПВ-026). Высота буквы 0,4 меньшей стороны таблички: догадка. Стены и вещи взгляд не закрывают.
const {S} = base, signs = S.inks.filter((q) => q && q.w).map((q) => ({c: q.p0.map((v, i) => v + q.u[i] * q.w / 2 + q.v[i] * q.h / 2), n: q.n, size: 0.4 * Math.min(q.w, q.h), say: q.say}));
const ship = JSON.parse(readFileSync(join(dir, 'ship-marks.json'), 'utf8')).marks.filter((m) => m.part === 'hull' || m.part === 'cargo-door').map((m) => ({c: [-m.c[0], m.c[1] + 3.5, 18 - m.c[2]], n: null, size: 0.4 * Math.min(m.w, m.h)}));
const px = (d, h) => h / d / (2 * Math.tan(35 * Math.PI / 180)) * 1080, count = (L, x, z, yaw) => L.filter((q) => { const v = [q.c[0] - x, q.c[1] - 1.65, q.c[2] - z], d = Math.hypot(...v); if (d < 0.3 || q.n && v[0] * q.n[0] + v[1] * q.n[1] + v[2] * q.n[2] > -0.2 * d) return false; const a = Math.atan2(v[0], v[2]) - yaw; return Math.cos(a) > Math.SQRT1_2 && px(d, q.size) >= 18; }).length;
const N = []; for (let x = -22; x <= 22; x += 2) for (let z = 2; z <= 34; z += 2) for (let k = 0; k < 8; k++) N.push(count(signs, x, z, k * Math.PI / 4) + count(ship, x, z, k * Math.PI / 4)); N.sort((a, b) => a - b);
console.log(`табличек зала ${signs.length}, меток на борту ${ship.length}; читаются с одного места: обычно ${N[N.length >> 1]}, в худшем случае из ста ${N[Math.floor(N.length * 0.99)]}, больше всего ${N.at(-1)}`);
// Станции зала меняют местами попарно: сдвинулась ли краска и поспорила ли с соседней?
{
  const at = (n) => pathToFileURL(join(dir, n)).href, H = await import(at('hangar.mjs')), {buildHall} = await import(at('hall.mjs')), {check, paintOf} = await import(at('paint-check.mjs')), best = H.solve().at, names = Object.keys(best); let ok = 0, bad = 0; const moved = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { try { const R = buildHall(H.drawing({...best, [names[i]]: best[names[j]], [names[j]]: best[names[i]]})); check(R).bad.length ? bad++ : ok++; moved.push(paintOf(R).filter((p) => !K.has(key(p))).length); } catch { bad++; } }
  moved.sort((a, b) => a - b); console.log(`станции поменяли местами ${ok + bad} раз: краска легла без спора ${ok}, спорит или отказ ${bad}; обычно сама сдвигается ${moved[moved.length >> 1]} меток из ${base.paint.length}`);
}
