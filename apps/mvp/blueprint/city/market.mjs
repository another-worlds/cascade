// Supply, demand and price: forty days of the city's market, day by day.
//
// A price is not written anywhere. It comes from how many days the stores will
// last, and from the way to the district; an order to the ships goes out when
// the price is high and comes back days later. So a missing ship is first
// nothing (the stores hold), then a queue, then a price, then too much of it.
import {GUESS} from './rules.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** kg a day for one person and one job; `made`: the share the city makes itself; `base`: marks for a kg; `days`: how much the stores keep. */
export const GOODS = {
  water: {name: 'Вода', from: 'лёд с пояса', man: 3.6, job: 2.2, made: 0, base: 0.4, days: 6, colour: '#58c4e8'},
  food: {name: 'Еда', from: 'корабли и теплицы', man: 1.1, job: 0, made: 0.35, base: 5, days: 9, colour: '#8fd06a'},
  fuel: {name: 'Топливо', from: 'станция', man: 0.2, job: 1.4, made: 0, base: 2.2, days: 5, colour: '#f0b43c'},
  metal: {name: 'Металл', from: 'рудники', man: 0, job: 9, made: 0.1, base: 1.1, days: 12, colour: '#b9b2a6'},
  parts: {name: 'Детали', from: 'цеха города', man: 0.05, job: 0.7, made: 0.9, base: 14, days: 8, colour: '#c79bf2'},
  drugs: {name: 'Лекарства', from: 'корабли', man: 0.004, job: 0, made: 0, base: 160, days: 14, colour: '#f28a8a'},
};
export const DAYS = 40, SHOCK = 5;                                   // the day something happens
const WAY = 7, BEND = 0.45;                                           // days an order is on the way; how much people save when it is dear (our own)

/** Forty days. `event`: 'ice' — the ice ship does not come for eight days; 'boom' — a works doubles its order; `cargo`: how much the port takes. */
export function days(city, {cargo = 1, event = null, stores = 1} = {}) {
  const out = {};
  for (const [id, g] of Object.entries(GOODS)) {
    const need = (city.people * g.man + city.jobs * g.job) / 1000;      // t a day
    let stock = need * g.days * stores, price = 1; const orders = [], line = [];
    for (let d = 0; d < DAYS; d++) {
      const more = event === 'boom' && d >= SHOCK && (id === 'metal' || id === 'fuel') ? 1.35 : 1, want = need * more * (1 - BEND * clamp(price - 1, -0.4, 0.8));
      const ships = event === 'ice' && id === 'water' && d >= SHOCK && d < SHOCK + 8 ? 0 : 1, come = (orders[d] ?? need * (1 - g.made) * Math.min(1, cargo * 1.05)) * ships, own = need * g.made * (id === 'parts' && line.length && out.metal ? clamp(2 - out.metal.line[d].price, 0.5, 1.1) : 1);
      const sold = Math.min(want, stock + come + own); stock += come + own - sold;
      const cover = stock / need, aim = g.days * stores;                // the price looks at the days that are left
      price = clamp(1 + 0.75 * (aim - cover) / Math.max(aim, cover) + 0.9 * (want - sold) / want, 0.25, 2.6);
      orders[d + WAY] = Math.min(need * (1 - g.made) * 1.6, need * (1 - g.made) * (1 + 0.55 * (price - 1))) * Math.min(1.25, 0.25 + 0.75 * cargo * 1.05);
      line.push({price, cover, short: 1 - sold / want, need: want, sold});
    }
    out[id] = {...g, need, line};
  }
  return out;
}

/** What the way adds: a kilo pays for the minutes of a truck from the port or the gate, marks. */
export const carriage = (minutes) => 0.012 * minutes;
/** Price of a place in the city's districts on a day: base × market + the way. */
export const priceAt = (good, day, minutes) => good.base * good.line[day].price + carriage(minutes);

// ---------- districts: nine, named by where they are ----------
const SIDE = ['Восток', 'Юго-восток', 'Юг', 'Юго-запад', 'Запад', 'Северо-запад', 'Север', 'Северо-восток'];
export function districts(city, hour) {
  const map = new Map();
  for (const p of city.places) { const r = Math.hypot(p.x, p.z), k = r < 1700 ? 'Центр' : SIDE[Math.round(Math.atan2(p.z, p.x) / (Math.PI / 4) + 8) % 8], d = map.get(k) ?? {name: k, people: 0, jobs: 0, x: 0, z: 0, w: 0, min: 0, places: []}; const w = p.people + p.jobs; d.people += p.people; d.jobs += p.jobs; d.x += p.x * w; d.z += p.z * w; d.w += w; d.places.push(p); map.set(k, d); }
  const slow = hour ? hour.links.reduce((s, l, i) => s + l.reduce((a, q) => a + q.n * q.time, 0), 0) / Math.max(1, hour.links.reduce((s, l, i) => s + l.reduce((a, q) => a + q.n * city.links[i].L / city.links[i].v, 0), 0)) : 1.5;
  for (const d of map.values()) { d.x /= d.w; d.z /= d.w; const from = [city.port, city.gate].map((q) => city.wayTo(q, d)); d.min = Math.min(...from) * slow; }
  return [...map.values()].sort((a, b) => (a.name === 'Центр' ? -1 : b.name === 'Центр' ? 1 : a.name.localeCompare(b.name, 'ru')));
}
void GUESS;
