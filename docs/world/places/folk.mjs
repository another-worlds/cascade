// People inside the model: a purse, a need, a debt or a promise. A place adds its own decisions (ports.mjs, island.mjs) in a class that extends this one.
import { World, plain } from '../model.mjs';
export const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export class Folk extends World {
  /** opt.off: the id of the one whose reason is taken away; hours: {hour of the day: name of the method}. */
  constructor(raw, folk, opt, hours) {
    super(raw, opt); let d = (opt.seed || 1) * 7919; this.dice = () => { d = d + 0x6D2B79F5 | 0; let t = Math.imul(d ^ d >>> 15, 1 | d); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // people throw their own dice: the dice of the world stay where they were
    this.F = plain(folk); this.K = this.F.rules; this.off = opt.off; this.hoursOf = hours;
    this.men = Object.fromEntries(this.F.people.map(p => [p.id, { ...p, debt: p.owes && !(p.id === this.off) ? { to: p.owes.to, cr: p.owes.cr, day: p.owes.day } : null }])); for (const p of this.F.people) this.money[p.id] = 0;
  }
  begin() { for (const p of Object.values(this.men)) this.pay('внешний рынок', p.id, p.purse_cr); this.steps = []; return this; }
  purse(id) { return this.money[id]; }
  tell(who, text, cause = null, data = {}) { const p = this.men[who], id = this.say('решение', p.at, `${p.name}: ${text}`, { cause, data: { who, ...data } }); p.last = id; return id; }
  step() { super.step(); if (!this.steps) return; const h = Math.round((this.t % 24) * 4) / 4, day = Math.floor(this.t / 24); if (h === 0) this.wages(); const who = this.hoursOf[h]; if (who) this[who](day); }
  wages() { for (const p of Object.values(this.men)) { if (p.wage_cr) this.pay(p.at, p.id, p.wage_cr); this.pay(p.id, p.at, Math.min(this.purse(p.id), this.K.living_cr)); } this.steps.push({ day: Math.round(this.t / 24), purse: Object.fromEntries(Object.keys(this.men).map(k => [k, this.purse(k)])), debt: Object.fromEntries(Object.entries(this.men).map(([k, p]) => [k, p.debt?.cr || 0])) }); }
  debts(day) {
    for (const p of Object.values(this.men)) { const d = p.debt; if (!d || day < d.day) continue; const to = this.men[d.to], f = p.sex === 'f', hard = to.lends;
      if (this.purse(p.id) >= d.cr) { this.pay(p.id, d.to, d.cr); p.debt = null; this.tell(p.id, `отдаёт долг, ${n(d.cr)} кр, получает ${to.name}`, p.last); }
      else { const part = Math.floor(this.purse(p.id) * 0.6); this.pay(p.id, d.to, part); d.cr = Math.round((d.cr - part) * (hard ? 1.25 : 1)); d.day = day + 7; this.tell(p.id, `не может отдать долг в срок: ${f ? 'внесла' : 'внёс'} ${n(part)} кр, осталось ${n(d.cr)}${hard ? ' с четвертью сверху' : ''}`, p.last); } }
  }
}
/** Two runs beside each other: what moved by the limit written before the first run, 5 % or an hour. */
export const moved = (a, b, hours) => hours && Math.abs(a - b) >= 1 || Math.abs(a - b) / Math.max(1e-9, Math.abs(b), Math.abs(a)) >= 0.05;
