// People inside the model: a purse, a need, a debt or a promise. A place adds its own decisions (ports.mjs, island.mjs) in a class that extends this one.
import { World, plain } from '../model.mjs';
export const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** A layer of people over a world. opt.off: the id of the one whose reason is taken away. */
export const withFolk = Base => class extends Base {
  constructor(raw, opt) {
    super(raw, opt); this.off = opt.off; this.men ??= {}; this.K ??= {}; this.hoursOf = {}; this.crew = []; let d = (opt.seed || 1) * 7919; this.dice = () => { d = d + 0x6D2B79F5 | 0; let t = Math.imul(d ^ d >>> 15, 1 | d); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // people throw their own dice: the dice of the world stay where they were
  }
  /** hours: {hour of the day: name of the method}. */
  add(folk, hours) {
    const F = plain(folk); this.F ??= F; const living = F.rules.living_cr; Object.assign(this.K, F.rules); for (const [h, m] of Object.entries(hours)) (this.hoursOf[h] ??= []).push(m);
    for (const p of F.people) { if (this.men[p.id]) continue; this.men[p.id] = { ...p, folk: true, living, debt: p.owes && !(p.id === this.off) ? { to: p.owes.to, cr: p.owes.cr, day: p.owes.day } : null }; this.crew.push(p.id); this.money[p.id] = 0; }
  }
  begin() { super.begin?.(); for (const id of this.crew) this.pay('внешний рынок', id, this.men[id].purse_cr); this.steps ??= []; return this; }
  purse(id) { return this.money[id]; }
  tell(who, text, cause = null, data = {}) { const p = this.men[who], id = this.say('решение', p.at, `${p.name}: ${text}`, { cause, data: { who, ...data } }); p.last = id; return id; }
  step() { super.step(); if (!this.steps) return; const h = Math.round((this.t % 24) * 4) / 4, day = Math.floor(this.t / 24); if (h === 0) this.payFolk(); for (const who of this.hoursOf[h] || []) this[who](day); }
  payFolk() { for (const id of this.crew) { const p = this.men[id]; if (p.wage_cr) this.pay(p.at, p.id, p.wage_cr); this.pay(p.id, p.at, Math.min(this.purse(p.id), p.living)); } this.steps.push({ day: Math.round(this.t / 24), purse: Object.fromEntries(Object.keys(this.men).map(k => [k, this.purse(k)])), debt: Object.fromEntries(Object.entries(this.men).map(([k, p]) => [k, p.debt?.cr || 0])) }); }
  debts(day) {
    for (const id of this.crew) { const p = this.men[id], d = p.debt; if (!d || day < d.day) continue; const to = this.men[d.to], f = p.sex === 'f', hard = to.lends;
      if (this.purse(p.id) >= d.cr) { this.pay(p.id, d.to, d.cr); p.debt = null; this.tell(p.id, `отдаёт долг, ${n(d.cr)} кр, получает ${to.name}`, p.last); }
      else { const part = Math.floor(this.purse(p.id) * 0.6); this.pay(p.id, d.to, part); d.cr = Math.round((d.cr - part) * (hard ? 1.25 : 1)); d.day = day + 7; this.tell(p.id, `не может отдать долг в срок: ${f ? 'внесла' : 'внёс'} ${n(part)} кр, осталось ${n(d.cr)}${hard ? ' с четвертью сверху' : ''}`, p.last); } }
  }
};
export class Folk extends withFolk(World) {}
/** Two runs beside each other: what moved by the limit written before the first run, 5 % or an hour. */
export const moved = (a, b, hours) => hours && Math.abs(a - b) >= 1 || Math.abs(a - b) / Math.max(1e-9, Math.abs(b), Math.abs(a)) >= 0.05;
