// «Помощник на день» (ADR 0103) by the hands of the test player: the word with
// the mechanic, her case to a machine, the whole day with and without mistakes.
// For the bot route-helper.mjs and the demo scene `helper`.
import {kneel, lead, mend} from '../demo/knee.mjs';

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

// ------------------------------------------------------------ the turns of a living player

const task = (p) => { p.R.refresh(); return p.R.st.story.list.find((x) => x.id === 'helper')?.steps.find((x) => x.now)?.text ?? ''; };
const says = (p) => (p.R.st.story.says ?? []).filter((s) => s.who === 'Дина Сойка');
const X = {cooler: {side: [-6.35, 13.4], name: 'О-21'}, battery: {side: [-11.3, 13.4], name: 'Б-11'}};
/** The task on the wristband speaks of it, and she says something about it within `s` seconds. */
function told(p, what, todo, words, s = 14) {
  const since = says(p).at(-1)?.t ?? 0; // the core keeps the last forty words only: by their time, not by their number
  p.until(`${what}: задание на браслете говорит, что делать`, () => todo.test(task(p)), 4);
  let heard = null;
  try { p.until(what, () => { heard = says(p).find((x) => x.t >= since && words.test(x.text)); return !!heard; }, s); } catch { /* told below with what she did say */ }
  p.must(`${what}: механик это видит и говорит`, !!heard, `задание «${task(p)}», последние слова: ${says(p).slice(-2).map((x) => x.text).join(' | ') || 'молчит'}`);
}
function start(p) { word(p, /взяться за работу/); p.must('работа взята', step(p) === 'first', step(p)); }
/** Into the vehicle by its door, as one does. */
function sit(p) {
  const V = p.R.vehicles, at = () => V.toSys(V.byId('v_helper'), [-1.05, 1.15, -0.1]);
  p.goTo([-6.7, 14.2], {near: 0.5}); p.use(at(), /за руль/); p.until('игрок сел', () => !!V.riding, 6); p.wait(1.2);
}
const out = (p) => { p.press('KeyY'); p.until('игрок вышел', () => !p.R.vehicles.riding && !p.g.anim, 8); p.wait(0.6); };
const fromDock = (p) => { p.use(p.R.cabin.at('v_helper', 'dock'), /E — взять/); p.until('кейс из кабины в руке', () => p.hand()?.kind === 'diagkit', 6); p.still(); };
const toDock = (p) => { p.use(p.R.cabin.at('v_helper', 'dock'), /E — поставить/); p.until('кейс снова на месте', () => !p.hand(), 6); p.still(); };
function stand(p, part) {
  const L = p.R.diag.engine, id = `v_helper/${part}`;
  if (part === 'battery') p.goTo([-8.8, 18.6], {near: 0.6});
  p.goTo(X[part].side, {near: 0.4}); p.until('узел вездехода рядом', () => !!L.all.get(id)?.rig, 6);
  p.use(L.middle(L.all.get(id)), /поставить кейс рядом/); p.wait(2.4);
}
const lying = (p) => { const l = p.R.hands.store.list.filter((e) => e.kind === 'diagkit' && e.where !== 'hand' && e.sys && e.data.name !== 'Кейс ремонтника'), eye = p.R.eyeDir().eye, far = (e) => Math.hypot(...e.sys.map((v, i) => v - eye[i])); return l.sort((a, b) => far(a) - far(b))[0]; };
const eyesOn = (p, e) => p.look(e.data.module?.open ? p.R.diag.engine.kits.sys(p.R.diag.engine.kits.get(e.id), p.R.diag.engine.kits.at.body()) : e.mid ?? e.sys);
const fold = (p) => { const e = lying(p); eyesOn(p, e); p.press('KeyF'); p.wait(1.4); return e; };
/** From here to the end of the first machine, by the moves of the program. */
function finish(p) {
  const x = kneel(p, 'cooler', {tries: 6}); mend(p, x);
  p.until('первая поломка засчитана', () => step(p) === 'second', 6);
}
/** Each is a way that somebody may go; all of them end with the first machine mended. */
export const TURNS = {
  /** Alex, 25 December: into the vehicle, the case out of its cab, and nothing happened. */
  cab(p) {
    start(p); told(p, 'нужен кейс', /Взять кейс: у механика или в кабине/, /второй в кабине/);
    sit(p); told(p, 'сел за руль', /Взять кейс между сиденьями/, /между сиденьями\. Бери/);
    fromDock(p); told(p, 'достал кейс в кабине', /Выйти \(Y\) и поставить кейс у узла О-21/, /выходи, это Y/);
    out(p); told(p, 'вышел с кейсом', /Поставить кейс у узла О-21: за водительской дверью/, /Неси его к узлу О-21/);
    stand(p, 'cooler'); told(p, 'кейс раскрыт у узла', /ответить ноутбуку/, /что делает ротор/, 20);
    finish(p);
  },
  /** The whole day with the case out of the cab: to the other side with it, and the card goes into hers. */
  cabday(p) {
    const L = p.R.diag.engine, K = L.kits, hers = () => p.R.hands.store.get(p.R.st.helper.kit);
    start(p); sit(p); fromDock(p); out(p); stand(p, 'cooler'); finish(p); rise(p);
    p.must('задание зовёт перенести кейс к другому борту', /Сложить кейс \(F\) и поставить у узла Б-11: за пассажирской дверью/.test(task(p)), task(p));
    const e = fold(p); p.take(e.id, 'сложенный кейс'); stand(p, 'battery');
    const y = kneel(p, 'battery', {tries: 6}); mend(p, y, {max: 80}); p.until('вторая поломка засчитана', () => step(p) === 'card', 6); rise(p);
    p.must('задание зовёт за карточкой', /Взять у механика карточку/.test(task(p)), task(p));
    word(p, /взять карточку/); p.must('карточка в руке', p.hand()?.kind === 'faultcard', p.hand()?.name ?? 'пусто');
    told(p, 'карточка получена', /Раскрыть кейс механика/, /под крышку моего кейса/);
    // Into the case of the vehicle first: it is refused with a reason.
    p.goTo([-8.8, 18.6], {near: 0.6}); p.goTo(X.battery.side, {near: 0.4});
    p.use(K.sys(K.get(e.id), K.at.card(K.get(e.id))), /вложить в крышку/); p.wait(0.4);
    p.must('в кейс машины карточку не берут и говорят, в какой', p.says(/вложите в кейс механика/), p.visor().join(' / '));
    const l = p.g.frames.works.toLocal(hers().sys); p.goTo([-8.8, 18.6], {near: 0.6}); p.goTo([l[0] + 0.1, l[2] + 1.0], {near: 0.4}); p.wait(3); p.look(hers().mid ?? hers().sys); p.press('KeyF');
    p.until('кейс механика раскрыт', () => K.get(p.R.st.helper.kit)?.k === 1, 5);
    p.use(K.sys(K.get(p.R.st.helper.kit), K.at.card(K.get(p.R.st.helper.kit))), /вложить в крышку/); p.wait(0.6);
    p.must('квест пройден', step(p) === 'done', step(p));
  },
  /** Taken, put back, taken again. */
  again(p) {
    start(p); sit(p); fromDock(p); toDock(p); told(p, 'вернул кейс на место', /Взять кейс между сиденьями/, /между сиденьями\. Бери/, 30);
    fromDock(p); out(p); p.wait(22); told(p, 'вышел с кейсом', /Поставить кейс у узла О-21/, /Неси его к узлу О-21/, 40);
    stand(p, 'cooler'); finish(p);
  },
  /** Before a word was said: the door is locked, her case is taken. */
  early(p) {
    const V = p.R.vehicles; p.goTo([-6.7, 14.2], {near: 0.5});
    for (let i = 0; i < 12 && !p.says(/ключ у механика/); i++) { p.look(V.toSys(V.byId('v_helper'), [-1.05, 1.15, -0.1])); p.wait(0.4); }
    p.must('у запертой двери сказано, у кого ключ', p.says(/ключ у механика/), p.visor().join(' / '));
    p.must('механик зовёт сама', says(p).some((s) => /есть работа на день/.test(s.text)), says(p).map((s) => s.text));
    const e = p.R.hands.store.get(p.R.st.helper.kit), l = p.g.frames.works.toLocal(e.sys); p.goTo([l[0] + 0.2, l[2] + 1.0], {near: 0.5}); p.take(e.id, 'кейс механика');
    p.until('механик спрашивает, берётся ли он', () => { p.R.refresh(); return says(p).some((s) => /подойди ко мне, скажу, что чинить/.test(s.text)); }, 12);
    p.must('это не кража', !(p.R.st.law?.crimes ?? []).length && p.R.st.law?.status === 'free', p.R.st.law?.crimes);
    word(p, /взяться за работу/); told(p, 'взялся с кейсом в руке', /Поставить кейс у узла О-21/, /Неси его к узлу О-21/, 24);
    stand(p, 'cooler'); finish(p);
  },
  /** Open in the middle of the yard, then at the wrong side. */
  wrong(p) {
    start(p); const e = p.R.hands.store.get(p.R.st.helper.kit), l = p.g.frames.works.toLocal(e.sys); p.goTo([l[0] + 0.2, l[2] + 1.0], {near: 0.5}); p.take(e.id, 'кейс механика');
    p.goTo([-3, 23], {near: 0.6}); p.look({in: 'works', at: [-3, 0, 21.4]}); p.press('KeyF'); p.wait(2);
    told(p, 'раскрыл посреди двора', /Сложить кейс \(F\) и поставить у узла О-21/, /к узлу не подобраться/, 24);
    fold(p); p.take(e.id, 'сложенный кейс'); stand(p, 'battery'); told(p, 'поставил не с той стороны', /Сложить кейс|Поставить кейс у узла О-21/, /к узлу не подобраться/, 40);
    fold(p); p.take(e.id, 'сложенный кейс'); p.goTo([-8.8, 18.6], {near: 0.6}); stand(p, 'cooler'); finish(p);
  },
  /** The current off first, folded half way, carried off and brought back. */
  half(p) {
    start(p); sit(p); fromDock(p); out(p); stand(p, 'cooler');
    const L = p.R.diag.engine, x = kneel(p, 'cooler', {tries: 6});
    lead(p, () => L.markSys(x, x.rig.B.grip.power), 'выключить ток'); told(p, 'ток выключен раньше времени', /Вернуть ток узлу О-21/, /Дай ток обратно/, 24);
    rise(p); const e = fold(p); told(p, 'сложил на полпути', /Раскрыть кейс у узла О-21/, /раскрой его, это F/, 24);
    p.take(e.id, 'сложенный кейс'); p.goTo([-2, 24], {near: 0.8}); p.wait(20); told(p, 'унёс кейс', /Поставить кейс у узла О-21/, /Неси его к узлу О-21/, 40);
    stand(p, 'cooler'); finish(p);
  },
  /** By the board or the wristband, without a word with her; then a walk away and back. */
  board(p) {
    const r = p.R.act('story_take', {story: 'helper', wrist: true}); p.must('наряд берётся с браслета', r.ok, r.reason);
    told(p, 'взял наряд с браслета', /Взять кейс: у механика или в кабине/, /второй в кабине/, 24);
    p.goTo([20, 40], {near: 1.5}); p.wait(25); p.goTo([-6.2, 19.6], {near: 0.5}); sit(p); fromDock(p); out(p); stand(p, 'cooler'); finish(p);
  },
};
