// The economy of the settlement: its resources and the policies of the posts that run it. A PROPOSAL (Миша, 17.12.2026:
// «добавь больше менеджмента ресурсов и политик для руководящих позиций», «за прототип ресурсов бери Стелларис и
// Цивилизацию»), and a STAND-IN FOR THE CORE (ADR 0001), as the shop and the district models are. The district
// (`district-model.mjs`) attaches it and calls it every step of time; the shop (`manager-model.mjs`) only feels it through
// its hooks (`workK`, `injK`, `weakK`, `scrapK`, `fatK`, `moodH`, `fatRest`, `restX`), all at rest until something here moves.
//
// Resources, as the top bar of Stellaris: each has a stock (a store with a cap) and every unit that comes or goes has a name,
// so the bar shows what came from where today and yesterday (`books`, and `ledgerOf` proves the sums):
// - energy, whole kWh (a conserved quantity is whole in its base unit, ADR 0003; shown in MWh). The reactor gives the same every hour, the solar rows on the roofs of the houses give by day, most at 13:00.
//   The assembly shop (and each bench in work, by the pace), the hull shop, the shuttle works, the homes (life support, by the
//   residents), the services, the street lights and the tram draw it. What is left goes into the batteries; at night they give
//   it back, and over their cap it is spilled. With the batteries empty and more drawn than made the mayor's policy says who is
//   cut: the shops (they slow down), the homes (cold flats), or the grid of the fleet sells the rest at the price of the market;
// - provisions, rations, whole. The glasshouses on the roofs give a harvest at 06:00; three meals a day for every resident at
//   08:00, 14:00 and 20:00. A shortage starts at an empty store, as in Stellaris: people go hungry until a meal is whole again;
// - housing, places, as in Civilization: places in the habitat modules against the residents. Over the places: discontent;
// - amenities, as in Civilization and Stellaris: what makes the settlement more than work (the park, the canteen, the stalls of
//   the market row, the clinic) against what the residents need. A shortfall: discontent grows;
// - stability, 0–100, as in Stellaris: one number for the mood of the settlement. Above 70 the hands work a little faster, under
//   25 slower, and a day under 20 brings a card of a strike;
// - influence, as in Stellaris: the weight of the mayor with the governor. A day in office and a goal met bring it, a goal missed
//   takes it; it pays for a policy changed before its time and for the mayor's edict.
// Residents: the people of the bench (`S.people`) and the rest of the settlement, a number not modelled one by one (`folk`).
//
// The posts, as the policy cards of Civilization in their slots: one option in a slot. A policy changed is locked for days, as in
// Stellaris; a new goal from above frees the post's slots, as a new civic does in Civilization; the mayor may change one early
// for influence, the shop manager waits. Edicts, as in Stellaris: for a day, paid at once, then a pause. The market of the fleet,
// as the internal market of Stellaris: a lot bought moves the price up a step, a lot sold down; the price creeps back to the base
// every day; the fleet keeps a fee. Projects, as the buildings of Civilization: paid at once, ready after days.
// - the shop manager: «Оплата» and «Охрана труда»;
// - the deputy: the edicts «Праздник смены» and «Экономия энергии», the market;
// - the mayor: «Паёк», «Нехватка энергии», «Заселение», the edict «Аврал», the projects; and all the deputy's.
// With nothing touched nothing here moves the shop: the energy, the provisions, the places and the amenities are enough for
// the settlement as it starts, and stability stays between 25 and 70.
import { dayOf } from './manager-model.mjs';

export const FOLK = 230;     // residents not modelled one by one: the families, the children, the old, the rest of the services
export const PLACES = 290;   // places in the habitat modules: about 110 flats in four houses (17.12.2026)
// energy, kWh: the reactor an hour; the solar rows at their best hour; the hours of the sun; the batteries
export const REACTOR = 1800, SOLAR = 4500, SOLAR_ROW = 1500, SUN = [6, 20], BATTERY = 24000, BATTERY0 = 16000, BATTERY_ADD = 20000;
// what draws, kWh an hour: the assembly shop at work, and each bench in work at the norm; the hull shop at work; a crew of the
// shuttle works at work; one resident; the services; the street lights from 20:00 to 06:00; the tram from 06:00 to 24:00
export const DRAW = {shop: 400, bench: 50, hulls: 1200, crew: 300, home: 4, services: 300, lights: 100, tram: 100};
// provisions, rations: the meals; the harvest of the glasshouses at 06:00; the store; the train at 07:00 brings what was bought
export const MEALS = [8, 14, 20], HARVEST = 780, PANTRY = 2400, PANTRY0 = 1500, TRAIN_H = 7;
// amenities: the park and the alleys; the canteen; a stall of the market row; a medic; the edicts and cold flats; residents for one
export const AMEN = {park: 6, canteen: 4, stall: 2, medic: 1, fest: 6, cold: -4, save: -3, per: 25};
export const STAB = {base: 50, high: 70, low: 25, strike: 20, strikeH: 24, calm: 15, calmH: 24, standH: 4};
// influence: at the start, at most; a day in office; a goal met, a goal missed; a policy of the mayor changed early; a word to the strikers
export const INF0 = 5, INF_MAX = 20, INF_DAY = 1, INF_GOAL = 3, INF_MISS = 2, INF_EARLY = 3, INF_TALK = 3;
// the market of the fleet: a lot, the base price of one unit in credits; a lot moves the price by a step; the fee; the daily creep back
export const MARKET = {food: {lot: 100, base: 2, unit: 'пайков'}, energy: {lot: 10000, base: 0.02, unit: 'кВт·ч'}};   // (energy: 20 кр за МВт·ч)
export const STEP = 0.05, FEE = 0.1, DRIFT = 0.25;
// colonists who come by the train under «Заселение: открытое»: a family of three, one of them for the labour exchange
export const FAMILY = 3, ARRIVALS = ['Лиза Коваль', 'Артур Мамедов', 'Ника Сазонова', 'Глеб Воронин', 'Сабина Нуриева', 'Паша Егоров', 'Мира Ткач',
  'Эрик Ланге', 'Юля Пак', 'Тагир Хасанов', 'Оксана Демченко', 'Влад Крылов', 'Айгуль Сарсенова', 'Стас Белый'];

// the slots of the posts; `what` is said on the button; `lock`: days a change holds
export const POLICIES = {
  pay: {post: 'shop', name: 'Оплата', lock: 1, start: 'time', opts: [
    {k: 'time', name: 'Повремённая', what: 'за часы, как было'},
    {k: 'piece', name: 'Сдельная', what: 'руки +8 %, скрытый брак ×1,5, устают на 10 % быстрее'},
    {k: 'quality', name: 'За качество', what: 'скрытого брака вдвое меньше, брака −30 %, руки −5 %'}]},
  safety: {post: 'shop', name: 'Охрана труда', lock: 1, start: 'normal', opts: [
    {k: 'normal', name: 'Обычная', what: 'как было'},
    {k: 'strict', name: 'Строгая', what: 'травм в 2,5 раза меньше, руки −4 %'},
    {k: 'lax', name: 'Ослабленная', what: 'руки +4 %, травм вдвое больше'}]},
  ration: {post: 'mayor', name: 'Паёк', lock: 2, start: 'normal', opts: [
    {k: 'normal', name: 'Обычный', what: '3 пайка в сутки на жителя'},
    {k: 'lean', name: 'Экономный', what: '¾ пайка: стабильность −10, недовольство растёт'},
    {k: 'rich', name: 'Усиленный', what: '1¼ пайка: отдыхают быстрее, стабильность +5'}]},
  power: {post: 'mayor', name: 'Нехватка энергии', lock: 2, start: 'homes', opts: [
    {k: 'homes', name: 'Жильё первым', what: 'цеха замедляются'},
    {k: 'shops', name: 'Цеха первыми', what: 'в квартирах холодно: удобства −4, стабильность −10'},
    {k: 'buy', name: 'Докупать у флота', what: 'по цене рынка и с долей флота'}]},
  settle: {post: 'mayor', name: 'Заселение', lock: 2, start: 'closed', opts: [
    {k: 'closed', name: 'По контрактам', what: 'жителей столько же'},
    {k: 'open', name: 'Открытое', what: 'семья с поездом в сутки: один на биржу труда, двое домашних'}]},
};
export const RATION = {normal: 1, lean: 0.75, rich: 1.25};
// edicts: hours in force, hours until it can be given again, the cost (credits, rations, influence)
export const EDICTS = {
  fest: {post: 'deputy', name: 'Праздник смены', h: 24, cool: 72, cr: 300, food: 120, inf: 0, what: 'стабильность +10, удобства +6, после смены недовольство спадает вдвое быстрее'},
  save: {post: 'deputy', name: 'Экономия энергии', h: 24, cool: 24, cr: 0, food: 0, inf: 0, what: 'жильё берёт на 30 % меньше энергии; удобства −3'},
  storm: {post: 'mayor', name: 'Аврал', h: 24, cool: 72, cr: 0, food: 0, inf: 3, what: 'руки +10 %, устают на 20 % быстрее, стабильность −10'},
};
export const PROJECTS = {
  glass: {name: 'Ещё теплицы', cr: 2000, days: 2, max: 2, what: '+150 пайков в сутки'},
  solar: {name: 'Ряд солнечных панелей', cr: 1500, days: 2, max: 2, what: '+1,5 МВт·ч в час в полдень'},
  battery: {name: 'Аккумуляторы', cr: 1000, days: 1, max: 2, what: '+20 МВт·ч запаса'},
  hab: {name: 'Жилой модуль', cr: 3000, days: 3, max: 2, what: '+24 места'},
};
// the names of the books of the resources (the credits are the district's `BOOKS`)
export const RES_BOOKS = {
  energy: {reactor: 'Реактор', solar: 'Солнечные ряды', grid: 'Сеть флота: докупка при нехватке', market: 'Рынок флота',
    shop: 'Сборочный цех', hulls: 'Цех корпусов', works: 'Цех челноков', homes: 'Жильё: жизнеобеспечение', services: 'Службы, свет, трамвай', spill: 'Сброс: аккумуляторы полны'},
  food: {harvest: 'Теплицы: урожай', market: 'Рынок флота: поезд привёз', meals: 'Столовые и квартиры', fest: 'Праздник смены', sold: 'Рынок флота: продано', spoil: 'Склад полон: испортилось'},
  inf: {office: 'Кабинет мэра: день', goal: 'Губернатор: цель выполнена', miss: 'Губернатор: цель сорвана', early: 'Политика сменена досрочно', storm: 'Указ: аврал', talk: 'Слово к бастующим'},
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

// `x`: what the district lends: the shop's state `S`, the district `d`, its `book` of credits, `say`, `card`, `arrive` (a new
// person of the labour exchange) and `post()` (whose chair the player is in)
export function attachColony(x) {
  const {S, d, book, say, card, arrive} = x;
  const res = (start, cap) => ({stock: start, cap, start, books: {}, today: {}, yday: null});
  const C = {
    folk: FOLK, arrived: 0, names: 0,
    pol: Object.fromEntries(Object.entries(POLICIES).map(([k, p]) => [k, p.start])), lockTo: {},
    res: {energy: res(BATTERY0, BATTERY), food: res(PANTRY0, PANTRY), inf: res(INF0, INF_MAX)},
    inbound: 0, outbound: 0, price: {food: MARKET.food.base, energy: MARKET.energy.base},
    edict: {}, built: {glass: 0, solar: 0, battery: 0, hab: 0}, building: [],
    frac: {}, nextMeal: 0, nextTrain: 0, hungry: false, cold: false, powerK: 1, short: 0, stab: STAB.base, lowH: 0, calmTo: -1, standTo: -1,
    strikes: 0, hungerMeals: 0, coldH: 0, shortH: 0, gridKWh: 0,
  };
  // the first meal and the first train after the start (the bench opens at 06:00 of day 1)
  const after = (t, hours) => { const h0 = Math.floor(t / 24) * 24; for (let k = 0; k < 3; k++) for (const h of hours) if (h0 + 24 * k + h > t) return h0 + 24 * k + h; return t + 24; };
  C.nextMeal = after(S.t, MEALS); C.nextTrain = after(S.t, [TRAIN_H]);
  const flow = (k, name, n) => { if (!n) return; const R = C.res[k]; R.stock += n; R.books[name] = (R.books[name] || 0) + n; R.today[name] = (R.today[name] || 0) + n; };
  // a flow of energy of a step is a fraction of a kWh: the whole part moves, the rest waits in its book's carry for the next step
  const whole = (name, x) => { const v = (C.frac[name] || 0) + x, n = Math.trunc(v); C.frac[name] = v - n; return n; };
  const residents = () => C.folk + S.people.length;
  const places = () => PLACES + 24 * C.built.hab;
  const on = k => (C.edict[k]?.until ?? -1) > S.t;
  const post = () => d.post;
  const can = who => who === 'shop' ? post() === 'shop' : who === 'deputy' ? post() === 'deputy' || post() === 'mayor' : post() === 'mayor';
  function amenities() {
    const parts = {park: AMEN.park, canteen: AMEN.canteen, stalls: AMEN.stall * d.market.stalls, medics: AMEN.medic * d.clinic.medics,
      fest: on('fest') ? AMEN.fest : 0, cold: C.cold ? AMEN.cold : 0, save: on('save') ? AMEN.save : 0};
    const have = Object.values(parts).reduce((a, b) => a + b, 0), need = r1(residents() / AMEN.per);
    return {parts, have, need, bal: r1(have - need)};
  }

  // ---------- energy: an hour of the grid, step by step ----------
  function power(dt) {
    const h = ((S.t - dt / 2) % 24 + 24) % 24;
    const sun = h > SUN[0] && h < SUN[1] ? Math.sin(Math.PI * (h - SUN[0]) / (SUN[1] - SUN[0])) : 0;
    const SHOPS = ['shop', 'hulls', 'works'], HOMES = ['homes', 'services'];
    // who gets how much is decided on the exact charge: the whole stock, plus the parts of a kWh still waiting in the
    // carries of the sources, less those owed by the draws, plus what comes in this step. A page steps a frame at a
    // time, a kWh or two a frame: decided on whole kWh, the shares would jump from frame to frame on the rounding alone
    const fr = k => C.frac[k] || 0;
    const inflow = REACTOR * dt + (SOLAR + SOLAR_ROW * C.built.solar) * sun * dt;
    let have = Math.max(0, C.res.energy.stock + fr('reactor') + fr('solar') - [...SHOPS, ...HOMES].reduce((a, k) => a + fr(k), 0) + inflow);
    flow('energy', 'reactor', whole('reactor', REACTOR * dt));
    flow('energy', 'solar', whole('solar', (SOLAR + SOLAR_ROW * C.built.solar) * sun * dt));
    const benches = S.people.filter(p => p.duty && p.bench >= 0).length;
    const need = {
      shop: benches ? (DRAW.shop + DRAW.bench * benches * S.pace) * dt : 0,
      hulls: d.hulls.working ? DRAW.hulls * dt : 0,
      works: d.works.working ? DRAW.crew * d.works.crews * dt : 0,
      homes: DRAW.home * residents() * (on('save') ? 0.7 : 1) * dt,
      services: (DRAW.services + (h >= 20 || h < 6 ? DRAW.lights : 0) + (h >= 6 ? DRAW.tram : 0)) * dt,
    };
    const sum = ks => ks.reduce((a, k) => a + need[k], 0);
    let shopsK = 1, homesK = 1;
    if (sum([...SHOPS, ...HOMES]) > have) {
      const missing = Math.ceil(sum([...SHOPS, ...HOMES]) - have);
      if (C.pol.power === 'buy') {
        const cost = Math.round(missing * C.price.energy * (1 + FEE));
        book('grid', -cost); flow('energy', 'grid', missing); C.gridKWh += missing; have += missing;
        C.price.energy = clamp(C.price.energy * (1 + STEP) ** (missing / MARKET.energy.lot), 0.3 * MARKET.energy.base, 3 * MARKET.energy.base);
      } else if (C.pol.power === 'homes') {
        homesK = Math.min(1, have / sum(HOMES)); shopsK = Math.max(0, have - sum(HOMES)) / Math.max(1e-9, sum(SHOPS));
      } else {
        shopsK = Math.min(1, have / Math.max(1e-9, sum(SHOPS))); homesK = Math.max(0, have - sum(SHOPS)) / sum(HOMES);
      }
    }
    // the draws, whole: never more than the batteries hold (a carry that would cross it waits)
    for (const k of [...HOMES, ...SHOPS]) {
      let n = whole(k, need[k] * (HOMES.includes(k) ? homesK : shopsK));
      if (n > C.res.energy.stock) { C.frac[k] += n - C.res.energy.stock; n = C.res.energy.stock; }
      flow('energy', k, -n);
    }
    const R = C.res.energy;
    if (R.stock > R.cap) flow('energy', 'spill', R.cap - R.stock);
    const wasShort = C.short > 0, wasCold = C.cold;
    C.powerK = Math.min(1, shopsK); C.short = 1 - C.powerK; C.cold = homesK < 0.999;
    if (C.short > 0) C.shortH += dt; if (C.cold) C.coldH += dt;
    if (C.short > 0 && !wasShort) say(`Энергии не хватает: аккумуляторы пусты, цеха получают ${Math.round(C.powerK * 100)} %.`);
    if (C.cold && !wasCold) say(C.pol.power === 'shops' ? 'Энергии не хватает: цеха первыми, в квартирах холодно.' : 'Энергии не хватает даже жилью: в квартирах холодно.');
    if (!C.short && wasShort) say('Энергии снова хватает цехам.');
  }

  // ---------- provisions: the meals and the train ----------
  function meals() {
    while (S.t >= C.nextMeal) {
      const need = Math.round(residents() * RATION[C.pol.ration]), eat = Math.min(need, C.res.food.stock);
      flow('food', 'meals', -eat);
      const was = C.hungry;
      C.hungry = eat < need;
      if (C.hungry) { C.hungerMeals++; if (!was) say(`Провизии не хватило: съели ${eat} пайков из ${need}. Люди голодают до следующей полной еды.`); }
      else if (was) say('Провизии снова хватает.');
      C.nextMeal = after(C.nextMeal, MEALS);
    }
    while (S.t >= C.nextTrain) {
      if (C.inbound) { flow('food', 'market', C.inbound); say(`Поезд привёз провизию: ${C.inbound} пайков.`); C.inbound = 0; }
      if (C.outbound) { say(`Поезд увёз проданную провизию: ${C.outbound} пайков.`); C.outbound = 0; }
      if (C.pol.settle === 'open' && places() - residents() >= FAMILY) {
        arrive(ARRIVALS[C.names++ % ARRIVALS.length]); C.folk += FAMILY - 1; C.arrived += FAMILY;
        say(`С поездом приехала семья: ${FAMILY} жителя, один пришёл на биржу труда.`);
      }
      spill();
      C.nextTrain += 24;
    }
  }
  const spill = () => { const R = C.res.food; if (R.stock > R.cap) flow('food', 'spoil', R.cap - R.stock); };

  // ---------- what the shop feels, and the stability of the settlement ----------
  function stability(dt) {
    const P = C.pol, am = amenities(), over = residents() - places();
    const staff = S.people.filter(p => p.state === 'staff'), mood = staff.reduce((a, p) => a + p.mood, 0) / Math.max(1, staff.length);   // (the people at the benches: theirs is the mood that moves)
    let s = STAB.base + 40 * (0.25 - mood) + clamp(am.bal * 2, -15, 6) - Math.min(20, Math.max(0, over)) - d.levy / 2;
    if (C.hungry) s -= 20;
    s += {normal: 0, lean: -10, rich: 5}[P.ration];
    if (C.cold) s -= 10;
    if (on('fest')) s += 10;
    if (on('storm')) s -= 10;
    if (C.calmTo > S.t) s += STAB.calm;
    C.stab = clamp(Math.round(s), 0, 100);
    C.lowH = C.stab < STAB.strike ? C.lowH + dt : 0;
    if (C.lowH >= STAB.strikeH && !d.cards.some(c => c.kind === 'strike' && c.state === 'open')) strike();
  }
  function strike() {
    C.strikes++; C.lowH = 0;
    if (post() !== 'mayor') { talk(true); return; }   // the mayor the player does not see goes out to the people
    card({id: 'strike-' + C.strikes, kind: 'strike', from: 'Совет посёлка', title: 'Посёлок грозит забастовкой',
      text: `Стабильность ${C.stab} уже сутки. ${C.hungry ? 'Люди голодают. ' : ''}${C.cold ? 'В квартирах холодно. ' : ''}Совет посёлка просит мэра выйти к людям.`,
      options: [
        {key: 'talk', label: 'Выйти к людям', pros: `Стабильность +${STAB.calm} на сутки`, cons: `${INF_TALK} влияния`},
        {key: 'fest', label: 'Праздник смены', pros: EDICTS.fest.what, cons: `${EDICTS.fest.cr} кр и ${EDICTS.fest.food} пайков`},
        {key: 'hold', label: 'Не уступать', pros: 'Даром', cons: `Сборочный цех стоит ${STAB.standH} часа`}]});
  }
  function talk(unseen) {
    const pay = Math.min(INF_TALK, C.res.inf.stock);
    flow('inf', 'talk', -pay); C.calmTo = S.t + STAB.calmH;
    say(unseen ? 'Мэр вышел к людям: посёлок успокоился.' : `Мэр вышел к людям: −${pay} влияния, посёлок успокоился на сутки.`);
  }
  // the hooks of the shop: what the policies, the edicts, the grid, the meals, the places and the amenities do to its people
  function apply() {
    const P = C.pol, am = amenities(), over = residents() - places();
    let work = C.powerK, inj = 1, weak = 1, scrap = 1, fat = 1, moodH = 0, rest = 1, restX = 1;
    if (P.pay === 'piece') { work *= 1.08; weak *= 1.5; fat *= 1.1; } else if (P.pay === 'quality') { work *= 0.95; weak *= 0.5; scrap *= 0.7; }
    if (P.safety === 'strict') { inj *= 0.4; work *= 0.96; } else if (P.safety === 'lax') { inj *= 2; work *= 1.04; }
    if (on('storm')) { work *= 1.1; fat *= 1.2; }
    if (on('fest')) restX *= 2;
    if (C.stab >= STAB.high) work *= 1.05; else if (C.stab < STAB.low) work *= 0.9;
    if (C.standTo > S.t) work = 0;
    if (P.ration === 'lean') moodH += 0.002; else if (P.ration === 'rich') rest *= 1.3;
    if (C.hungry) { moodH += 0.01; rest *= 0.5; }
    if (over > 0) moodH += 0.0005 * over;
    if (am.bal < 0) moodH += 0.001 * -am.bal;
    Object.assign(S, {workK: work, injK: inj, weakK: weak, scrapK: scrap, fatK: fat, moodH, fatRest: rest, restX});
    d.powerK = C.powerK;
  }

  // ---------- a step of time, and the day ----------
  function step(dt) {
    for (const b of C.building.filter(b => S.t >= b.at)) {
      C.building.splice(C.building.indexOf(b), 1); C.built[b.k]++;
      if (b.k === 'battery') C.res.energy.cap += BATTERY_ADD;
      say(`Стройка закончена: ${PROJECTS[b.k].name.toLowerCase()} (${PROJECTS[b.k].what}).`);
      d.events.push({type: 'built', k: b.k});
    }
    if (dt > 0) power(dt);
    meals();
    stability(dt);
    apply();
  }
  function day() {
    flow('food', 'harvest', HARVEST + 150 * C.built.glass); spill();
    if (C.res.inf.stock < INF_MAX) flow('inf', 'office', Math.min(INF_DAY, INF_MAX - C.res.inf.stock));
    for (const k of Object.keys(C.price)) C.price[k] += (MARKET[k].base - C.price[k]) * DRIFT;
    for (const R of Object.values(C.res)) { R.yday = R.today; R.today = {}; }
    d.booksYday = d.booksDay; d.booksDay = {};
  }
  function goal(state) {
    if (state === 'done') flow('inf', 'goal', Math.min(INF_GOAL, INF_MAX - C.res.inf.stock));
    else flow('inf', 'miss', -Math.min(INF_MISS, C.res.inf.stock));
  }
  // a new goal from above frees the slots of the post below it (as a new civic frees the cards in Civilization)
  function fresh(who) { for (const [k, P] of Object.entries(POLICIES)) if (P.post === who) delete C.lockTo[k]; }

  // ---------- what the posts do ----------
  function setPolicy(k, v, any = false) {
    const P = POLICIES[k];
    if (!P || !P.opts.some(o => o.k === v) || C.pol[k] === v || (!any && !can(P.post))) return false;
    if ((C.lockTo[k] ?? -1) > S.t) {
      if (P.post !== 'mayor') { say(`${P.name}: правило цеха держится до дня ${dayOf(C.lockTo[k])}.`); return false; }
      if (C.res.inf.stock < INF_EARLY) { say(`${P.name}: сменить досрочно — ${INF_EARLY} влияния, у мэра ${C.res.inf.stock}.`); return false; }
      flow('inf', 'early', -INF_EARLY);
    }
    C.pol[k] = v; C.lockTo[k] = S.t + 24 * P.lock;
    const o = P.opts.find(o => o.k === v);
    say(`${P.post === 'shop' ? 'Правило цеха' : 'Политика поселения'}: ${P.name.toLowerCase()} — ${o.name.toLowerCase()} (${o.what}).`);
    d.events.push({type: 'policy', k}); apply();
    return true;
  }
  function edict(k, any = false) {
    const E = EDICTS[k];
    if (!E || (!any && !can(E.post))) return false;
    if ((C.edict[k]?.coolTo ?? -1) > S.t) { say(`${E.name}: снова можно с ${dayOf(C.edict[k].coolTo)}-го дня.`); return false; }
    if (d.budget < E.cr || C.res.food.stock < E.food || C.res.inf.stock < E.inf) { say(`${E.name}: не хватает ${d.budget < E.cr ? 'денег' : C.res.food.stock < E.food ? 'провизии' : 'влияния'}.`); return false; }
    book('edicts', -E.cr); flow('food', 'fest', -E.food); flow('inf', 'storm', -E.inf);
    C.edict[k] = {until: S.t + E.h, coolTo: S.t + E.cool};
    say(`Указ: ${E.name.toLowerCase()} на сутки (${E.what}).`);
    d.events.push({type: 'edict', k}); apply();
    return true;
  }
  function trade(k, dir, any = false) {
    const M = MARKET[k], R = C.res[k], n = M?.lot;
    if (!M || (!any && !can('deputy'))) return false;
    const lot = k === 'food' ? `${n} пайков` : `${n / 1000} МВт·ч`;
    if (dir > 0) {
      const room = R.cap - R.stock - (k === 'food' ? C.inbound : 0), cost = Math.round(n * C.price[k] * (1 + FEE));
      if (room < n) { say(`Рынок флота: ${k === 'food' ? 'склад провизии' : 'аккумуляторы'} не примут ещё ${lot}.`); return false; }
      book(k === 'food' ? 'food' : 'energy', -cost);
      if (k === 'energy') flow('energy', 'market', n); else C.inbound += n;
      say(`Рынок флота: куплено ${lot} за ${cost} кр${k === 'food' ? ', привезёт поезд в 07:00' : ''}.`);
      C.price[k] *= 1 + STEP;
    } else {
      if (R.stock < n) { say(`Рынок флота: продать ${lot} нельзя, столько нет.`); return false; }
      const got = Math.round(n * C.price[k] * (1 - FEE));
      book(k === 'food' ? 'food' : 'energy', got);
      if (k === 'energy') flow('energy', 'market', -n); else { flow('food', 'sold', -n); C.outbound += n; }
      say(`Рынок флота: продано ${lot} за ${got} кр${k === 'food' ? ', поезд увезёт в 07:00' : ''}.`);
      C.price[k] *= 1 - STEP;
    }
    C.price[k] = clamp(C.price[k], 0.3 * M.base, 3 * M.base);
    d.events.push({type: 'trade', k, dir});
    return true;
  }
  function build(k, any = false) {
    const P = PROJECTS[k];
    if (!P || (!any && !can('mayor'))) return false;
    if (C.building.some(b => b.k === k) || C.built[k] >= P.max) return false;
    if (d.budget < P.cr) { say(`Стройка: ${P.name.toLowerCase()} стоит ${P.cr} кр, в бюджете ${d.budget}.`); return false; }
    book('build', -P.cr); C.building.push({k, from: S.t, at: S.t + 24 * P.days});
    say(`Стройка начата: ${P.name.toLowerCase()}, ${P.cr} кр, готово через ${P.days} ${P.days === 1 ? 'сутки' : 'суток'}.`);
    d.events.push({type: 'build', k});
    return true;
  }
  function decideStrike(key) {
    if (key === 'talk') talk(false);
    else if (key === 'fest') { if (!edict('fest', true)) talk(false); }
    else { C.standTo = S.t + STAB.standH; say(`Мэр не уступил: сборочный цех стоит ${STAB.standH} часа.`); }
    apply();
  }
  // every unit has a name and is whole: the start and the books give the stock
  function ledgerOf(k) {
    const R = C.res[k], sum = R.start + Object.values(R.books).reduce((a, b) => a + b, 0);
    return {start: R.start, sum, stock: R.stock, ok: sum === R.stock && Number.isInteger(R.stock) && Object.values(R.books).every(Number.isInteger)};
  }
  // the net of a resource for the bar: yesterday's, or today's so far on the first day
  const net = k => { const b = k === 'cr' ? d.booksYday || d.booksDay : C.res[k].yday || C.res[k].today; return Object.values(b).reduce((a, x) => a + x, 0); };

  return {C, step, day, goal, fresh, setPolicy, edict, trade, build, decideStrike, ledgerOf, net, amenities, residents, places,
    edictOn: on, canPost: can, lockedTill: k => (C.lockTo[k] ?? -1) > S.t ? C.lockTo[k] : null};
}
