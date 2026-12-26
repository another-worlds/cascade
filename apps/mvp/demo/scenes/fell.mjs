// A death on the road (ADR 0117): one wakes with nothing, and it all lies where
// one fell. The long way back is played by tools/route-fell.mjs.
const look = ['crates/cascade-core/src/mvp/region/fell.rs', 'apps/mvp/src/region/fell.mjs', 'apps/mvp/src/wrist/state.mjs', 'apps/mvp/src/work/fight.mjs'];
/** What the player has on them, by the ids. */
const on = (p) => { p.R.refresh(); const q = p.R.st.person; return [q.hand, q.hands, q.sling, q.sling2, q.hip, ...(q.belt ?? []), q.back, ...(q.back?.items ?? [])].filter(Boolean).map((t) => t.id); };
const mark = (p) => { p.R.refresh(); return p.R.st.fell?.[0] ?? null; };

export default {
  title: 'Гибель на дороге',
  s: 6,
  look,
  tests: [
    {
      id: 'fell-wake', name: 'Погиб на дороге: очнулся без вещей, браслет показывает, где они лежат', start: 'fell_air', look,
      play(p) {
        p.given('у игрока есть вещи', on(p).length > 5, on(p).length);
        p.until('без воздуха игрок гибнет и просыпается на койке', () => p.g.frame.id === 'hostel' && p.g.pose?.kind === 'lie', 25);
        p.must('при нём ничего не осталось', on(p).length === 0, on(p));
        p.must('карабина в руках тоже нет', !p.W.tool && !p.hand(), p.W.tool ?? p.hand()?.name);
        const m = mark(p), t = p.g.devices.wrist.state.tasks().find((x) => x.src === 'fell');
        p.must('браслет ведёт к вещам', !!m && !!t?.target && p.g.devices.wrist.state.distTo(t.target) > 300, t ?? m);
      },
    },
    {
      id: 'fell-back', name: 'Вернулся к месту гибели: рюкзак поднят и снова на спине, всё в нём', start: 'fell_road', look,
      play(p) {
        const m = mark(p), was = m && p.R.st.person.world.find((t) => t.kind === 'backpack');
        p.given('вещи лежат у дороги', !!was && was.items.length > 1, m);
        const [x, z] = p.g.frame.toLocal(was.pos).filter((_, i) => i !== 1);
        p.goTo([x, z], {near: 1.3, run: false});
        p.take(was.id, 'рюкзак'); p.press('KeyG'); p.still(); p.wait(0.4); p.R.refresh();
        const b = p.R.st.person.back;
        p.must('рюкзак на спине, и всё в нём', b?.id === was.id && b.items.length === was.items.length, b ?? p.visor().join(' / '));
        p.must('точка ещё светится: остальное лежит', mark(p)?.names.length === m.names.length - 1, mark(p));
      },
    },
  ],
};
