// «Помощник на день» (ADR 0103) by the hands of the test player: the word with
// the mechanic, her case to a machine, the whole day with and without mistakes.
// For the bot route-helper.mjs and the demo scene `helper`.
import {kneel, mend} from '../demo/knee.mjs';

/** What the visor has shown of her words, and that nobody names the dead unit. */
export function listen(p) {
  const heard = new Set(), F = p.R.data.forge.machines;
  return {
    heard,
    now() { const s = p.visor().join(' '); if (/^Дина Сойка:/.test(s)) heard.add(s); },
    /** Neither the visor nor the laptop says which unit is to blame while it is still in its seat. */
    silent(x) {
      const L = p.R.diag.engine, r = L.stateOf(x), dead = F[x.kind].units.find((u) => u.id === r.cause);
      if (!r.cause || r.units[r.cause]) return;
      const q = L.told(x.id);
      p.must('ноутбук не называет сломанную деталь', !q.includes(dead.name.toLowerCase()), `он говорит «${q}»`);
    },
  };
}
/** The mechanic's case out of the yard to a machine, unfolded; down on a knee there. */
export function begin(p, kind) {
  const L = p.R.diag.engine, kit = () => p.R.hands.store.get(p.R.st.helper.kit);
  if (kit().data.module.open) { p.look(kit().mid ?? kit().sys); p.press('KeyF'); p.wait(1.2); }
  if (p.hand()?.id !== kit().id) { const e = kit(), l = p.g.frames.works.toLocal(e.sys); p.goTo([l[0] + 0.2, l[2] + 1.0], {near: 0.5}); p.take(e.id, 'кейс механика'); }
  const side = kind === 'cooler' ? -6.35 : -11.3;
  if (kind !== 'cooler') p.goTo([-8.8, 18.6], {near: 0.6});
  p.goTo([side, 13.4], {near: 0.4});
  const id = `v_helper/${kind}`;
  p.until('узел вездехода рядом', () => !!L.all.get(id)?.rig, 6);
  p.use(L.middle(L.all.get(id)), /поставить кейс рядом/); p.wait(2.4);
  p.must('кейс раскрыт у узла', !!L.deskOf(id), p.visor().join(' / '));
  return kneel(p, kind, {tries: 6});
}
export const step = (p) => { p.R.refresh(); const s = p.R.st.story.list.find((x) => x.id === 'helper'); return s.status === 'active' ? s.steps.find((x) => x.now)?.id : s.status; };
const rise = (p) => { p.press('KeyC', 0.2); p.wait(1.6); };
export function word(p, offer) {
  p.goTo([-6.2, 19.6], {near: 0.5});
  const r = p.R.folk.find('works/works_teacher').p;
  p.use({in: 'works', at: [r.x, 1.35, r.z]}, offer); p.wait(0.6);
}

/** The whole day, as docs/tasks/2026-12-24-helper-for-a-day.md tells it; `mistake`: a wrong answer and a wrong unit at the first machine, a wrong unit at the second. */
export function day(p, {mistake = false} = {}) {
  const ear = listen(p), each = (x) => () => { ear.now(); ear.silent(x); }, L = p.R.diag.engine, was = p.money();
  p.given('квест ещё не взят', step(p) === 'open', step(p));
  word(p, /взяться за работу/);
  p.must('работа взята со слов механика', step(p) === 'first', step(p)); ear.now();
  const x = begin(p, 'cooler');
  p.until('механик спрашивает про ротор', () => { ear.now(); return [...ear.heard].some((t) => /ротор/.test(t)); }, 22);
  mend(p, x, {wrong: mistake ? 'fuse' : null, lies: mistake, each: each(x)});
  p.until('первая поломка засчитана', () => step(p) === 'second', 6);
  p.must('за первую поломку дали задаток', p.money() === was + 40, `${p.money() - was} кр`);
  if (mistake) for (const [re, what] of [[/ещё раз/, 'неверный ответ'], [/она целая/, 'целую деталь в руке'], [/Без тока ротор/, 'не ту деталь']]) p.must(`механик вернул к примете за ${what}`, p.R.st.story.says.some((s) => re.test(s.text)), p.R.st.story.says.slice(-6).map((s) => s.text));
  rise(p);
  const y = begin(p, 'battery'), money = p.money();
  mend(p, y, {wrong: mistake ? 'fuse' : null, each: each(y), max: 80});
  p.until('вторая поломка засчитана', () => step(p) === 'card', 6);
  p.must('запасные батареи обменяли за деньги', p.money() < money, `${p.money() - money} кр`);
  rise(p);
  word(p, /взять карточку/);
  p.must('карточка в руке', p.hand()?.kind === 'faultcard', p.hand()?.name ?? 'пусто');
  p.goTo([-8.8, 18.6], {near: 0.6}); p.goTo([-11.3, 13.4], {near: 0.4});
  const k = L.kits.get(p.R.st.helper.kit), paid = p.money();
  p.use(L.kits.sys(k, L.kits.at.card(k)), /вложить в крышку/); p.wait(0.6);
  p.must('карточка в крышке кейса, квест пройден', step(p) === 'done' && L.kits.hasCard(k), step(p));
  p.must('остальное заплатили', p.money() === paid + 80, `${p.money() - paid} кр`);
  // The case is folded and leaves with the player; the vehicle drives home.
  p.look(k.e.mid ?? k.e.sys); p.press('KeyF'); p.wait(1.4); p.goTo([-14.5, 13.4], {near: 0.6});
  p.until('вездеход уезжает своим ходом', () => { const c = p.R.vehicles.byId('v_helper'); return Math.abs(c.v ?? 0) > 1.5; }, 25);
}
