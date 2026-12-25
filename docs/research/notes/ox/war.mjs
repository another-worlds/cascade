// The wartime show, counted: two haulers, the same factory time, thirty days of the same road. node docs/research/notes/ox/war.mjs
// Every number of the war is ours (guess): the world has none. The run is what the holograms of the film show.
const f = (x, n = 0) => Number(x).toFixed(n);
const A = { name: '«Иноходец»', load: 12, trips: 4, built: 1, hit: 0.03, back: (r) => (r() < 0.5 ? 11 : Infinity) };   // one a day from the one plant that can; half of the hit ones stand 11 days, the rest never come back
const B = { name: '«Вол»', load: 6, trips: 2, built: 36, hit: 0.08, back: (r) => (r() < 0.8 ? 0.05 : Infinity) };          // one every 40 minutes; eight of ten hit ones drive again within the hour or so
const rand = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 14)) >>> 0) / 4294967296));
function run(M, days, first, seed) {
  const r = rand(seed); let cars = Array.from({ length: first }, () => 0), made = 0, all = 0, lost = 0; const log = [];
  for (let d = 1; d <= days; d++) {
    made += M.built; while (made >= 1) { cars.push(0); made -= 1; }
    let out = 0;
    cars = cars.map((w) => { if (w >= 1) return w - 1; for (let t = 0; t < M.trips; t++) { if (r() < M.hit) { const b = M.back(r); if (b === Infinity) { lost++; return NaN; } if (b >= 1) return b; } out += M.load; } return 0; }).filter((w) => !Number.isNaN(w));
    all += out; log.push([d, cars.filter((w) => w < 1).length, out, all, lost]);
  }
  return { all, lost, log, left: cars.length };
}
const N = 200, days = 30, sum = {};
for (const [M, first] of [[A, 12], [B, 0]]) {
  const R = Array.from({ length: N }, (_, i) => run(M, days, first, 1000 + i * 77)), mean = (g) => R.reduce((q, x) => q + g(x), 0) / N;
  sum[M.name] = { all: mean((x) => x.all), day1: mean((x) => x.log[0][2]), day10: mean((x) => x.log[9][2]), day30: mean((x) => x.log[29][2]), cars: mean((x) => x.log[29][1]), lost: mean((x) => x.lost), cross: 0 };
  const s = sum[M.name]; console.log(`${M.name}: на ходу к 30-му дню ${f(s.cars)}, потеряно ${f(s.lost)}, ящиков за день: 1-й ${f(s.day1)}, 10-й ${f(s.day10)}, 30-й ${f(s.day30)}; всего за месяц ${f(s.all)}`);
}
const L = {}; for (const [M, first] of [[A, 12], [B, 0]]) { L[M.name] = Array(days).fill(0); for (let i = 0; i < N; i++) run(M, days, first, 1000 + i * 77).log.forEach(([d, , o]) => { L[M.name][d - 1] += o / N; }); }
const cross = L['«Вол»'].findIndex((v, i) => v > L['«Иноходец»'][i]) + 1;
console.log(`первые дни, ящиков в день: «Иноходец» ${L['«Иноходец»'].slice(0, 6).map((v) => f(v)).join(' ')}; «Вол» ${L['«Вол»'].slice(0, 6).map((v) => f(v)).join(' ')}; «Вол» обгоняет на день ${cross}`);
const reach = L["«Вол»"].findIndex((v) => v >= 5000) + 1;
console.log(`пять тысяч ящиков в день «Вол» возит с ${reach}-го дня`);
console.log(`за месяц «Вол» привёз в ${f(sum['«Вол»'].all / sum['«Иноходец»'].all, 0)} раз больше`);

// The clamp plate: one number that makes the brakes, the turns and the balance of the game honest at once.
const T = { brake: 6, grip: 4.2, half: 1.18, H: 1.66, Hw: 1.88 }, mu = 0.8, g = 1.62;
const need = Math.max(T.brake / mu, T.grip / mu, T.grip * T.H / T.half, T.grip * T.Hw / T.half);
console.log(`прижим: чтобы тормозить на ${T.brake} и держать ${T.grip} м/с², машина должна весить как при ${f(need, 1)} м/с²: это ${f(need / 9.81 * 100)} % земного веса, в ${f(need / g, 1)} раза больше лунного`);
console.log(`запас от опрокидывания: с рудой ${f(need * T.half / T.H, 1)}, с водой ${f(need * T.half / T.Hw, 1)} против ${T.grip} м/с²`);
console.log(`тормозной путь с 72 км/ч: с прижимом ${f(400 / 2 / T.brake)} м, без него ${f(400 / 2 / (mu * g))} м`);

// node war.mjs --days prints the mean day by day as JSON: [running, crates that day, crates so far, lost so far] for both machines.
if (process.argv.includes('--days')) {
  const out = {};
  for (const [M, first] of [[A, 12], [B, 0]]) {
    const R = Array.from({ length: N }, (_, i) => run(M, days, first, 1000 + i * 77).log.map((x) => x.slice(1))); out[M.name] = R[0].map((_, d) => R[0][0].map((__, k) => Math.round(R.reduce((q, x) => q + x[d][k], 0) / N)));
  }
  console.log(JSON.stringify(out));
}
