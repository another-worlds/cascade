// Scene 5: the shops and the own store.
const shop = (p, id) => { p.R.refresh(); return p.R.st.shops.list.find((s) => s.id === id); };
const owed = (p) => { p.R.refresh(); return Object.values(p.R.st.shops.unpaid ?? {}).reduce((n, x) => n + x.price, 0); };
const goods = (p, id, kind) => { const e = p.G.eyeWorld(), at = (q) => p.R.shops.pointOf(id, q.f, q.i), far = (q) => Math.hypot(...at(q).map((v, i) => v - e[i])); return shop(p, id).goods.filter((q) => q.kind === kind).sort((a, b) => far(a) - far(b))[0]; };
/** Before a place of a shelf, an arm's length from it. */
function front(p, id, f, i) {
  const q = p.R.shops.all.find((y) => y.s.id === id).fixtures.find((y) => y.f.id === f).f;
  if (q.type === 'tray' || q.type === 'pass') return;
  const [u] = (q.slots ?? p.R.data.shops.layouts[q.layout])[i], a = q.yaw * Math.PI / 180, n = [-Math.sin(a), -Math.cos(a)], d = 1.2;
  p.goTo([q.at[0] + n[1] * u + n[0] * d, q.at[2] - n[0] * u + n[1] * d], {near: 0.2, run: false});
}
const till = (p, id) => { const s = p.R.data.shops.shops.find((x) => x.id === id), a = s.till.yaw * Math.PI / 180; if (s.kind !== 'food') p.goTo([s.till.at[0] - Math.sin(a) * 0.95, s.till.at[2] - Math.cos(a) * 0.95], {near: 0.25, run: false}); };
const look = ['apps/mvp/src/region/shops.mjs', 'apps/mvp/src/region/shops', 'crates/cascade-core/src/mvp/region/shops.rs', 'crates/cascade-core/data/mvp-shops.json', 'apps/mvp/src/region/hands'];
export default {
  title: 'Магазины',
  s: 5, // about so many seconds, for the grouping
  look,
  tests: [
    {
      id: 'noodles', name: 'Лапша: взять, шагнуть назад, заплатить, съесть — и никто не зовёт вором', start: 'shop-ring-noodle',
      play(p) {
        p.until('на прилавке есть лапша', () => goods(p, 'ring_noodle', 'noodles'), 3);
        const it = goods(p, 'ring_noodle', 'noodles'), w = p.money();
        p.take(it.id, 'лапша');
        const b = p.at(), n = [p.g.body.yaw]; p.hold('KeyS', 0.35); p.wait(0.6);
        p.must('шаг назад от прилавка ещё не кража', !p.R.st.law.crimes?.length && !p.hand()?.stolen && owed(p) > 0, p.visor().join(' / '));
        p.walk([[b[0], b[2]]], {tol: 0.12}); p.g.body.yaw = n[0];
        const due = owed(p);
        p.button('till:ring_noodle', 'оплатить');
        p.must('касса взяла цену с полки, долга нет', w - p.money() === due && !owed(p), `ушло ${w - p.money()}, должно было ${due}, осталось должно ${owed(p)}`);
        p.press('KeyF', 3.4); p.still(12);
        p.must('лапша съедена', p.hand()?.kind !== 'noodles', p.hand()?.name);
      },
    },
    {
      id: 'pistol', name: 'Пистолет можно осмотреть и вернуть даром, а потом купить', start: 'shop-city-arms',
      play(p) {
        const it = goods(p, 'city_arms', 'pistol'), w = p.money(), n = shop(p, 'city_arms').goods.length;
        p.given('на полке есть пистолет', !!it);
        front(p, 'city_arms', it.f, it.i);
        p.take(it.id, 'пистолет');
        p.use(p.R.shops.pointOf('city_arms', it.f, it.i), /обратно/); p.still();
        p.must('пистолет снова на полке, денег не взяли', !p.hand() && p.money() === w && !owed(p) && shop(p, 'city_arms').goods.length === n, `в руке ${p.hand()?.name ?? 'пусто'}, ушло ${w - p.money()}`);
        p.take(goods(p, 'city_arms', 'pistol').id, 'пистолет');
        const due = owed(p);
        till(p, 'city_arms'); p.button('till:city_arms', 'оплатить');
        p.must('пистолет куплен', due > 0 && w - p.money() === due && !owed(p) && p.hand()?.kind === 'pistol', `цена ${due}, ушло ${w - p.money()}, в руке ${p.hand()?.name ?? 'пусто'}`);
      },
    },
    {
      id: 'sell', name: 'Своё оружие покупают за цену на кнопке', start: 'shop-sell',
      play(p) {
        const w = p.money();
        till(p, 'city_arms'); p.wait(0.4);
        const offer = shop(p, 'city_arms').sell?.find((x) => x.price);
        p.must('скупщик называет цену', offer?.price > 0, 'на экране нечего продать');
        p.button('till:city_arms', 'продать'); p.wait(0.3);
        p.must('деньги пришли, вещь ушла из рук', p.money() - w === offer.price && !p.hand(), `пришло ${p.money() - w} из ${offer.price}, в руке ${p.hand()?.name ?? 'пусто'}`);
      },
    },
    {
      id: 'own-store', name: 'Вещь уходит в своё хранилище и возвращается в руку', start: 'store_city_port', look: ['apps/mvp/src/region/stores.mjs', 'apps/mvp/src/region/stores', 'crates/cascade-core/src/mvp/region/store.rs', 'crates/cascade-core/data/mvp-store.json'],
      play(p) {
        const st = () => { p.R.refresh(); return p.R.st.store; }, hatch = p.R.stores.list.find((h) => h.id === 'city_port');
        p.given('в хранилище что-то есть', st().items.city?.length > 0);
        p.must('у люка визор предлагает выдать вещь', p.says(/выдать/), p.visor().join(' / '));
        p.press('KeyE');
        p.until('хранилище подаёт вещь в люк', () => st().gates.city_port?.lies, 20);
        const id = st().gates.city_port.lies;
        p.until('люк открывается', () => hatch.door > 0.9, 5);
        p.take(id, 'вещь в люке');
        p.must('вещи больше нет в хранилище', !st().items.city.some((x) => x.id === id));
        p.use(hatch.mouth(), /./); p.still();
        p.until('вещь снова в хранилище', () => !p.hand() && st().items.city.some((x) => x.id === id), 20);
      },
    },
  ],
};
