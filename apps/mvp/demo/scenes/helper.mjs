// «Помощник на день» (ADR 0103): the mechanic in the yard teaches to mend. The
// whole day, clean and with mistakes, is played by tools/route-helper.mjs.
import {kneel, mend} from '../knee.mjs';
import {begin, listen, step, TURNS, word} from '../../tools/helper-kit.mjs';

const look = ['apps/mvp/src/region/helper.mjs', 'apps/mvp/src/region/story.mjs', 'apps/mvp/src/region/diag', 'crates/cascade-core/src/mvp/region/helper.rs', 'crates/cascade-core/data/mvp-helper.json'];
export default {
  title: 'Помощник на день',
  s: 5,
  look,
  tests: [
    {
      id: 'helper-word', name: 'Механик даёт работу и у раскрытого кейса спрашивает, а не подсказывает', start: 'helper', look,
      play(p) {
        const ear = listen(p);
        p.given('квест ещё не взят', step(p) === 'open', step(p));
        word(p, /взяться за работу/);
        p.must('работа взята со слов механика', step(p) === 'first', step(p));
        const x = begin(p, 'cooler');
        p.until('механик спрашивает про ротор', () => { ear.now(); return [...ear.heard].some((t) => /что делает ротор/.test(t)); }, 22);
        ear.silent(x);
      },
    },
    {id: 'helper-cab', name: 'Кейс из кабины вездехода ведёт дальше так же, как кейс механика', start: 'helper', look, play: (p) => TURNS.cab(p)},
    {
      id: 'helper-card', name: 'Карточку берут у механика и вкладывают в крышку кейса, расчёт приходит', start: 'helper_card', look,
      play(p) {
        const L = p.R.diag.engine;
        word(p, /взять карточку/);
        p.must('карточка в руке', p.hand()?.kind === 'faultcard', p.hand()?.name ?? 'пусто');
        const e = p.R.hands.store.get(p.R.st.helper.kit), l = p.g.frames.works.toLocal(e.sys), paid = p.money();
        p.goTo([l[0] + 0.1, l[2] + 1.0], {near: 0.4}); p.wait(2); p.look(e.mid ?? e.sys); p.press('KeyF');
        p.until('кейс раскрыт', () => L.kits.get(p.R.st.helper.kit)?.k === 1, 5);
        const k = L.kits.get(p.R.st.helper.kit);
        p.use(L.kits.sys(k, L.kits.at.card(k)), /вложить в крышку/); p.wait(0.6);
        p.must('карточка в крышке кейса, квест пройден', step(p) === 'done' && L.kits.hasCard(k), step(p));
        p.must('остальное заплатили', p.money() === paid + 80, `${p.money() - paid} кр`);
      },
    },
    {
      id: 'helper-tip', name: 'После «не помогло» ноутбук намекает на механика, до этого молчит', start: 'diag_rover_cooler', look,
      play(p) {
        p.start('helper'); p.start('diag_rover_cooler'); // who has helped already gets no hint
        const L = p.R.diag.engine, x = kneel(p, 'cooler', {tries: 6}), tip = () => [...L.kits.all.values()].map((k) => k.screen.said).find((s) => s?.code || s?.tip)?.tip ?? null;
        const cause = L.stateOf(x).cause, wrong = ['fuse', 'filter'].find((u) => u !== cause);
        let early = null, seen = null;
        mend(p, x, {wrong, each: () => { const r = L.stateOf(x); if (r.passed === false) seen ??= tip(); else early ??= tip(); }});
        p.must('до проверки намёка нет', !early, early);
        p.must('после «не помогло» строка про «Север»', /спросите механика/.test(seen ?? ''), seen ?? 'пусто');
      },
    },
  ],
};
