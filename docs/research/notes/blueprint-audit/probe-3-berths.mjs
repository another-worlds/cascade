// Проба 3, причалы станции: говорит ли очередь правду о том, как дела у порта?
// Числа прилётов, мест и занятости из отчёта о главной станции (ветка station-structure).
// Условие, записанное до запуска: взгляд один раз отличает обычный день от дня, когда
// разгружают на треть дольше, не хуже чем в 80 случаях из 100.
const day = 24, C = [
  {name: 'L, фидеры', a: 64, c: 24, load: 0.67}, {name: 'челноки', a: 240, c: 24, load: 0.63}, {name: 'S и M', a: 500, c: 184, load: 0.52},
];
/** M/M/c: доля времени, когда в системе ровно n судов. */
const law = (A, c) => { const p = [1]; for (let n = 1; n < c + 600; n++) p.push(p[n - 1] * A / Math.min(n, c)); const s = p.reduce((x, y) => x + y, 0); return p.map((v) => v / s); };
const glance = (P, Q, f) => { const X = new Map(); P.forEach((p, n) => { const k = f(n), x = X.get(k) ?? [0, 0]; x[0] += p; x[1] += Q[n]; X.set(k, x); }); return [...X.values()].reduce((s, [p, q]) => s + Math.max(p, q), 0) / 2; };
console.log('класс | обслуживание, ч | занятость: обычно → дольше | в очереди в среднем | глаз видит очередь | видит занятые места');
for (const k of C) {
  const h = k.load * k.c / k.a * day, A = k.load * k.c, P = law(A, k.c), Q = law(A * 4 / 3, k.c), wait = (p) => p.reduce((s, v, n) => s + v * Math.max(0, n - k.c), 0), none = (p) => p.slice(0, k.c + 1).reduce((s, v) => s + v, 0);
  console.log(`${k.name} | ${h.toFixed(1)} | ${(k.load * 100).toFixed(0)} → ${(k.load * 133.3).toFixed(0)} % | ${wait(P).toFixed(1)} → ${wait(Q).toFixed(1)}, пусто ${(none(P) * 100).toFixed(0)} → ${(none(Q) * 100).toFixed(0)} % времени | ${(glance(P, Q, (n) => Math.max(0, n - k.c)) * 100).toFixed(0)} % | ${(glance(P, Q, (n) => Math.min(n, k.c)) * 100).toFixed(0)} %`);
}
console.log('угадывание монеткой 50 %');
// Ожидание против занятости: одно и то же правило для причалов разного числа.
for (const c of [1, 4, 24]) console.log(`мест ${c}: ждут, в долях обслуживания, при занятости 50/70/80/90/95 %: ` + [0.5, 0.7, 0.8, 0.9, 0.95].map((u) => { const p = law(u * c, c), q = p.reduce((s, v, n) => s + v * Math.max(0, n - c), 0); return (q / (u * c)).toFixed(2); }).join(' · '));
