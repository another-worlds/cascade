// Scene 7: the law and the prison.
const crimes = (p) => { p.R.refresh(); return (p.R.st.law.crimes ?? []).filter((c) => !c.closed); };
export default {
  title: 'Закон и тюрьма',
  s: 13, // about so many seconds, for the grouping
  look: ['apps/mvp/src/region/law', 'apps/mvp/src/region/watch', 'crates/cascade-core/src/mvp/region/law.rs', 'crates/cascade-core/src/mvp/region/watch.rs', 'crates/cascade-core/data/mvp-law.json', 'crates/cascade-core/data/mvp-watch.json'],
  tests: [
    {
      id: 'gun-in-the-court', name: 'Оружие на ремне никого не волнует; достал — предупредят; убрал вовремя — записи нет', start: 'watch-court',
      play(p) {
        const w = () => { p.R.refresh(); return p.R.st.watch; }, draw = (up) => { p.press(up ? 'Digit2' : 'KeyG'); p.until(up ? '2 берёт оружие в руки' : 'G убирает оружие на ремень', () => !!w().drawn === up, 2); };
        p.given('карабин за спиной', !!w().open && !w().drawn);
        p.wait(4);
        p.must('оружие на ремне не нарушение', !w().breach && !crimes(p).length, crimes(p).map((c) => c.kind));
        draw(true);
        p.until('оружие в руках замечают и дают время убрать', () => w().breach, 8);
        draw(false); p.wait(5);
        p.must('убрал вовремя — записи нет', !crimes(p).length && !w().breach, crimes(p).map((c) => c.kind));
      },
    },
    {
      id: 'gun-by-a-truck', name: 'Карабин, вынутый у грузовика, не останавливает игру, а люди отступают', start: 'net-loader', look: ['apps/mvp/src/region/watch', 'apps/mvp/src/region/folk', 'apps/mvp/src/region/folk.mjs'],
      play(p) {
        const r = p.R.folk.find('hub/hub_loader_man');
        p.given('у дока стоит грузчик', !!r);
        const from = [r.p.x, r.p.z];
        p.put([r.p.x - 3, r.y + 0.05, r.p.z + 1]);
        p.given('рядом с грузчиком стоит грузовик', p.g.frame.colliders(r.p.x - 2, r.p.z - 2, r.p.x + 2, r.p.z + 2).some((c) => c.type === 'obb'));
        p.look({in: 'hub', at: [r.p.x, r.y + 1.4, r.p.z]});
        p.press('Digit2'); p.wait(0.8); p.R.refresh();
        p.must('карабин в руках', !!p.R.st.watch.drawn, p.hand()?.name);
        p.until('оружие замечают', () => { p.R.refresh(); return p.R.st.watch.breach; }, 8);
        p.wait(1.8);
        p.must('грузчик отступает от оружия', Math.hypot(r.p.x - from[0], r.p.z - from[1]) > 0.3, 'он стоит, где стоял');
        p.press('KeyG'); p.wait(1);
      },
    },
    {
      id: 'surrender', name: 'Поднятые руки — патруль берёт живым', start: 'law-arrest',
      play(p) {
        p.until('патруль останавливает игрока', () => { p.R.refresh(); return p.R.st.law.patrol?.yield; }, 40);
        p.M.input({KeyH: true}); p.wait(2); p.M.input({KeyH: false});
        p.until('патруль берёт под арест', () => { p.R.refresh(); return p.R.st.law.status === 'arrest'; }, 30);
        p.must('игрок жив', p.R.st.person.health > 0, `здоровье ${p.R.st.person.health}`);
      },
    },
    {
      id: 'pay-the-fine', name: 'Штраф платится у экрана гарнизона, и закон его забывает', start: 'law-records', look: ['apps/mvp/src/region/law', 'apps/mvp/src/region/screens.mjs', 'crates/cascade-core/src/mvp/region/law.rs', 'crates/cascade-core/data/mvp-law.json'],
      play(p) {
        const w = p.money();
        p.given('за игроком две записи', crimes(p).length === 2, crimes(p).length);
        p.button('settlement_law', 'Оплатить всё');
        p.must('записей больше нет, деньги ушли', !crimes(p).length && p.money() < w, `записей ${crimes(p).length}, ушло ${w - p.money()}`);
      },
    },
    {
      id: 'prison-grate', name: 'Винт решётки в душевой откручивается, пока ревёт насос', start: 'prison-grate', look: ['apps/mvp/src/region/prison', 'apps/mvp/src/region/prison.mjs', 'crates/cascade-core/src/mvp/region/prison.rs', 'crates/cascade-core/data/mvp-prison.json'],
      play(p) {
        const S = () => { p.R.refresh(); return p.R.st.prison; }, done = () => S().screws.filter((k) => k >= 1).length;
        p.given('игрок у решётки, все винты на месте', !S().grate.open && !done());
        p.look({in: 'prison', at: [-46, -7.3, -39.2]});
        p.until('насос ревёт', () => S().pump.loud && S().pump.left_s > 8, 60);
        p.M.input({KeyE: true});
        p.until('первый винт вышел', done, 7);
        p.M.input({KeyE: false});
        p.must('никто не услышал', !S().alarm, S().alarm);
      },
    },
    {
      id: 'way-to-the-cell', name: 'По главной лестнице тюрьмы можно спуститься до двери приёмной', start: 'prison-intake', look: ['crates/cascade-core/data/mvp-region-places.json', 'crates/cascade-core/data/mvp-prison.json', 'apps/mvp/src/region/prison', 'apps/mvp/src/region/pieces.mjs'],
      play(p) {
        // Between the two doors that only a guard opens; the whole way after the guard is the long bot's (story-prison).
        p.put([16, 0.3, -21.4]);
        p.walk([[16, -22.6], [20.6, -33.6], [31.4, -37], [30.8, -39.8], [13.4, -39.8]], {road: 'от двери вниз к приёмной', run: true, tol: 0.3});
        p.must('игрок внизу, у приёмной', p.at()[1] < -6, `высота ${p.at()[1].toFixed(1)} м`);
      },
    },
    {
      id: 'way-out', name: 'Служебная лестница тюрьмы открыта: с картой можно выйти во двор', start: 'prison-office', look: ['crates/cascade-core/data/mvp-region-places.json', 'crates/cascade-core/data/mvp-prison.json', 'apps/mvp/src/region/prison', 'apps/mvp/src/region/pieces.mjs'],
      play(p) {
        p.walk([[25.4, 1], [24.6, 0.2]], {tol: 0.15});
        const card = p.R.st.person.world.find((x) => x.kind === 'keycard');
        p.given('карта лежит на столе', !!card);
        p.take(card.id, 'карта');
        p.walk([[25.4, 1], [26, 4.4], [26, 24]], {road: 'вниз по служебной лестнице', tol: 0.2});
        p.must('лестница ведёт вниз, к забою', p.at()[1] < -11, `высота ${p.at()[1].toFixed(1)} м`);
        p.walk([[26, 4.4], [25.4, 1], [26, -2.6], [26, -5], [26, -13.2]], {road: 'вверх по служебной лестнице и во двор', run: true, tol: 0.2, from: 21});
        p.must('игрок во дворе', p.at()[1] > -0.5, `высота ${p.at()[1].toFixed(1)} м`);
      },
    },
  ],
};
