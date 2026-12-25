// What the two anchors and the planet behind the edge live on: money by goods and by wages, the mean of eight worlds. Writes money.json, page.mjs reads it. Run: node docs/world/anchors/money.mjs
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { World, read } from '../model.mjs';
import { fileURLToPath } from 'node:url';
const here = p => fileURLToPath(new URL(p, import.meta.url)); // not from lab.mjs: it answers messages itself
const T = 1000, WARM = 25, DAYS = 40;
/** Every payment of an anchor with its reason: a good bought or sold, wages, the rest. */
class Purse extends World {
  constructor(...a) { super(...a); this.why_ = null; this.log = { gate: {}, city: {}, land: {} }; }
  pay(a, b, sum) { super.pay(a, b, sum); if (a === 'казна' || a === 'перевозчики') if (this.share) this.note(b, 'share', Math.round(sum)); }
  endDay() { this.share = true; super.endDay(); this.share = false; } // the treasury and the carriers give what is over to the places by their people
  note(id, k, v) { if (this.log[id] && this.on) this.log[id][k] = (this.log[id][k] || 0) + v; }
  berthed(v, s) { if (v.go !== 'load' || s.outside || !this.log[s.id]) return super.berthed(v, s); const c = v.cargo, want = c.items.map(i => [i.g, Math.min(i.kg, s.stock[i.g])]); for (const [g, kg] of want) this.note(s.id, '+' + g, kg / T * (s.price[g] + (s.fee?.[g] || 0))); super.berthed(v, s); }
  tank(v, s) { const was = this.money[s.id]; super.tank(v, s); if (this.log[s.id]) this.note(s.id, '+water', this.money[s.id] - was); }
  next(v) { const c = v.cargo, s = v.st === 'unload' && c ? this.P[c.to] : null; if (!s || s.outside || !this.log[s.id]) return super.next(v); const price = { ...s.price }, room = c.items.map(i => [i.g, Math.min(i.kg, s.cap[i.g] - s.stock[i.g])]); super.next(v); for (const [g, kg] of room) this.note(s.id, '-' + g, -kg / T * price[g]); }
  payday() { super.payday(); for (const p of this.d.passengers) { this.note(p.a, 'wages', p.people_day * p.wage_cr); this.note(p.b, 'wages', -p.people_day * p.wage_cr); } }
}
const live = seed => { const w = new Purse(read(), { seed }).warm(WARM); w.on = true; w.run(DAYS); const o = {}; for (const id of ['gate', 'city', 'land']) { o[id] = Object.fromEntries(Object.entries(w.log[id]).map(([k, v]) => [k, v / DAYS])); o[id].all = w.money[id] / DAYS; } return o; };
if (process.send) process.on('message', s => process.send(live(s), () => process.disconnect()));
else { const all = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(s => new Promise((ok, no) => { const c = fork(here('money.mjs')); c.on('message', ok); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(s); }))), out = {}; for (const id of ['gate', 'city', 'land']) { const keys = [...new Set(all.flatMap(x => Object.keys(x[id])))]; out[id] = Object.fromEntries(keys.map(k => [k, Math.round(all.reduce((a, x) => a + (x[id][k] || 0), 0) / 8)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))); } fs.writeFileSync(here('money.json'), JSON.stringify(out, null, 1) + '\n'); console.log(JSON.stringify(out, null, 1)); }
