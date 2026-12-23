// The numbers of the city's plan. NORM: from a document that was opened (the
// list with links: ПВ-051). GUESS: our own, chosen so that the city of the game
// comes out; Лёша не смотрел.
export const NORM = {
  home: {v: 30, u: 'м² на жителя', from: 'СП 42.13330, табл. 5.1: стандартное жильё'},
  desk: {v: 12, u: 'м² на работника', from: 'Employment Density Guide 2015: контора 10–13'},
  store: {v: 80, u: 'м² на работника', from: 'Employment Density Guide 2015: склад 70–95'},
  slope: {v: 5, u: '%', from: 'СП 42.13330, табл. 11.2: при 70–80 км/ч не больше 60–65 ‰, взято с запасом'},
  lane: {v: 3.5, u: 'м', from: 'СП 42.13330, табл. 11.2: 3,25–3,75 м'},
  walk: {v: 4.2, u: 'м', from: 'СП 42.13330, табл. 11.2: тротуар магистральной улицы 3,0–4,5 м'},
  sat: {v: 1900, u: 'машин в час на полосу', from: 'Highway Capacity Manual, поток насыщения'},
  lost: {v: 3, u: 'с на фазу', from: 'Highway Capacity Manual: 2 с на старте, 1 с на конец'},
  work: {v: 37, u: 'мин для 90 % работников', from: 'СП 42.13330, п. 11.2: город 500 тыс.'},
  light: {v: [750, 75], u: 'машин в час', from: 'ГОСТ Р 52289-2019, табл. 11, условие 1'},
  sensor: {v: 500, u: 'м', from: 'Минтранс, динамическая маршрутизация: датчики не реже 500 м'},
  board: {v: 1000, u: 'м', from: 'Минтранс, динамическая маршрутизация: табло не реже 1000 м'},
  detour: {v: 40, u: 'машин на км полосы', from: 'Минтранс: объезд от 30 на одной полосе, от 40 на двух'},
  stall: {v: 75, u: 'прохожих в сутки на торговца', from: 'Дурбан, Warwick Junction: 58–92'},
  stallMax: {v: 0.025, u: 'от жителей', from: 'Street Vendors Act, Индия: предел 2,5 %'},
  stallWay: {v: 1.5, u: 'м прохода', from: 'Ричмонд: не меньше 1,5 м'},
  slot: {v: [2, 1], u: 'м', from: 'Дурбан: место 2 × 1 м'},
};
export const GUESS = {
  auto: {v: 260, u: 'м² цеха на работника', why: 'обычный завод 36, почти без людей 200–950: наши цеха автоматические'},
  strip: {v: 12, u: 'м', why: 'люди живут и работают у наружной стены, глубже — машины'},
  floors: {v: 30, u: 'этажей', why: 'от 30 до 150 м: ниже пыль цехов, выше долгий лифт'},
  gateJobs: {v: 9000, u: 'работников', why: 'мегадок «Каскад»'}, portJobs: {v: 5200, u: 'работников', why: 'терминал 1 и ангары'}, head: {v: 6000, u: 'работников', why: 'главный дом компании'},
  store: {v: 1.4e6, u: 'м²', why: 'склады на неделю груза'},
  speed: {v: 50, u: 'км/ч', why: 'средняя по эстакаде для первого счёта'},
  peak: {v: 0.047, u: 'машин в час пик на жителя', why: 'треть людей меняет смену, половина едет автобусом'},
  trucks: {v: 900, u: 'грузовиков в час', why: 'от порта и мегадока'},
  build: {v: 34, u: 'машин в час', why: 'меньше — эстакаду не строят'},
  low: {v: 9, u: 'м', why: 'эстакада над голой землёй'},
  wind: {v: [0.92, 0.39], u: '', why: 'куда в игре сносит пар'},
  f: {v: 2, u: 'жителя на работника', why: 'пример Лоури'}, a: {v: 0.2, u: 'места в услугах на жителя', why: 'пример Лоури'},
};

/** Lowry: basic jobs bring people, people bring services, services bring people. The sum of the row. */
export function lowry(base, f = GUESS.f.v, a = GUESS.a.v) { const people = f * base / (1 - f * a); return {people, service: a * people, jobs: base + a * people}; }

/**
 * The cheapest ways from several starts over a grid of streets. `adj[node]`: [[node, edge, axis]…], axis 0 along x, 1 along z;
 * a turn costs `turn`, so a way goes straight when it can. `cost(edge)`, `ban`: a set of edges.
 * → {dist: metres of cost to a node, walk(node, f): f(edge, from, to) back to the start}
 */
export function ways(adj, starts, cost, {ban = null, turn = 0} = {}) {
  const n = adj.length, dist = new Float64Array(n * 2).fill(Infinity), prev = new Int32Array(n * 2).fill(-1), via = new Array(n * 2).fill(null), done = new Uint8Array(n * 2), hk = [], hv = [];
  const push = (d, k) => { let i = hk.length; hk.push(d); hv.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= d) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = d; hv[i] = k; };
  const pop = () => { const k = hv[0], d = hk.pop(), v = hv.pop(), m = hk.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hk[c + 1] < hk[c]) c++; if (hk[c] >= d) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = d; hv[i] = v; } return k; };
  const better = (k, d, p, e) => { if (d < dist[k] - 1e-9) { dist[k] = d; prev[k] = p; via[k] = e; push(d, k); } };
  for (const [k, d] of starts) for (const a of [0, 1]) better(k * 2 + a, d, -1, null);
  while (hk.length) {
    const s = pop(); if (done[s]) continue; done[s] = 1;
    const k = s >> 1, a = s & 1, d = dist[s];
    better(k * 2 + 1 - a, d + turn, s, null);
    for (const [b, e, x] of adj[k]) if (x === a && !ban?.has(e)) better(b * 2 + a, d + cost(e), s, e);
  }
  const best = (k) => (dist[k * 2] <= dist[k * 2 + 1] ? k * 2 : k * 2 + 1);
  return {to: (k) => dist[best(k)], walk(k, f) { for (let s = best(k); prev[s] >= 0; s = prev[s]) if (via[s]) f(via[s], prev[s] >> 1, s >> 1); }};
}
