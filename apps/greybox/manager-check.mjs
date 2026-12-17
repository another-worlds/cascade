// Check the middle level in Node, without a browser or a GPU: first the models (manager-model.mjs for the shop,
// district-model.mjs for the mayor one post above), then the
// page itself (manager-scene.mjs) played by the body: it walks on its legs, aims with its eyes, chooses on
// the stack by hand, moves a figurine on the holotable, opens and folds the strategic view, walks down to the
// floor. The renderer is a stub; the 2D canvases are stubs that measure text.
// Usage (from apps/greybox, after npm ci): node manager-check.mjs
// Each check names what it proves; the exit code is not 0 if one fails.
import * as REAL from 'three';
import { createShop, dayOf, KIT_FEE, STORE_CAP, PIECE, DRIVE0, DRIVE_FEE, CRATE, driveK } from './manager-model.mjs';
import { createDistrict, DOCK_CAP, grantOf, HAUL_H } from './district-model.mjs';
import { STAB, INF_EARLY, MARKET, FEE, DRIFT, PLACES, FAMILY, BATTERY, BATTERY_ADD, AMEN, MEALS } from './colony-model.mjs';
import { SPEC, PIECE_TURNS } from './works-scene.mjs';

let failed = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' — ' + detail : ''}`); if (!ok) failed++; };
const run = (setup, days, seed = 7) => {
  const m = createShop(seed);
  setup(m);
  m.advance(24 * days);
  return m;
};
const good = m => m.s.days.map(d => d.good);
const avg = (m, k) => { const a = m.staff(); return a.reduce((x, p) => x + p[k], 0) / a.length; };

// 1. Without a decision the shop holds its old output, and the goal card waits on the stack.
const base = run(() => {}, 7);
const b = good(base);
check(b.every(x => x >= 19 && x <= 29), 'base: about 24 good modules a day with three shifts of 8 hours', b.join(' '));
check(base.openCards().some(c => c.id === 'goal'), 'base: the goal card is still on the stack');
check(base.s.goal.state === 'failed', 'base: the goal of 36 is not met by itself');

// 2. Overtime is fast, then fatigue eats it: output and scrap move the wrong way day after day.
// (kits for 42 a day are ordered in these weeks, so the store is not what limits them; the store has its own checks below)
const ot = run(m => { m.setOrder(42); m.decide('goal', 'overtime'); }, 7);
const o = good(ot);
check(o[0] >= 32, 'overtime: day 1 reaches about 36 at once', o.join(' '));
check(o[6] < o[1] - 5, 'overtime: by day 7 fatigue pulls output down', `${o[1]} → ${o[6]}`);
check(ot.s.days[6].scrap > ot.s.days[0].scrap, 'overtime: scrap grows with fatigue', `${ot.s.days[0].scrap} → ${ot.s.days[6].scrap}`);
check(avg(ot, 'fatigue') > 0.5 && avg(ot, 'mood') > 0.4, 'overtime: fatigue and discontent pile up', `fatigue ${avg(ot, 'fatigue').toFixed(2)}, discontent ${avg(ot, 'mood').toFixed(2)}`);
check(ot.openCards().some(c => c.kind === 'tired') || ot.s.cards.some(c => c.kind === 'tired'), 'overtime: the shift master puts «люди валятся с ног» on the stack');

// 3. Hiring is slow and costly, but it lasts; the newcomers come from the labour pool.
const total0 = createShop(7).total();
const hi = run(m => { m.setOrder(42); m.decide('goal', 'hire'); }, 7);
const h = good(hi);
const newcomers = hi.s.people.filter(p => p.isNew && (p.state === 'staff' || p.state === 'clinic'));
check(h[0] <= 29, 'hire: day 1 has no new hands yet', String(h[0]));
check(newcomers.length === 6, 'hire: six newcomers are in the shop by day 7', String(newcomers.length));
check(h[6] > b[6] + 3, 'hire: by day 7 the shop makes more than without a decision', `${b[6]} → ${h[6]}`);
check(avg(hi, 'fatigue') < 0.2, 'hire: nobody is worn out', avg(hi, 'fatigue').toFixed(2));
check(hi.total() === total0 && hi.s.people.filter(p => p.state === 'pool').length === 6, 'hire: people are conserved, the pool gave six');
check(hi.s.fund < createShop(7).s.fund - 1800, 'hire: the search costs money at once');

// 4. The plan on the table takes effect from the next 06:00, not at once.
const pl = createShop(7);
const ira = pl.staff()[0];
pl.advance(2);
pl.plan(ira.id, 'B');
check(ira.shift === 'A' && ira.planShift === 'B', 'plan: the move waits for the turn of the day');
pl.advance(24);
check(ira.shift === 'B' && dayOf(pl.s.t) === 2, 'plan: from day 2 the person works shift B');
pl.plan(ira.id, 'rest');
pl.advance(24);
check(ira.off === true && ira.fatigue < 0.05, 'plan: a day off rests the person');

// 5. The choice has a good answer: order kits for the goal, hire and work long hours until the newcomers come,
//    put a strong veteran in the third shift as a mentor, go back to three shifts of 8 when the new people are
//    in place, and then ask rested hands for a pace of 110 %.
function goodPlan(m, advance = h => m.advance(h), hours = 24 * 7) {
  m.setOrder(42);
  m.decide('goal', 'both');
  let mentored = false;
  for (let h = 0; h < hours; h++) {
    advance(1);
    for (const x of m.openCards()) {
      if (x.kind === 'back') { m.decide(x.id, 'yes'); m.setPace(1.1); }
      else if (x.kind === 'tired') m.decide(x.id, 'rest');
      else if (x.kind === 'pay') m.decide(x.id, 'pay');
      else if (x.kind === 'stock') m.decide(x.id, 'more');
    }
    if (!mentored && m.staff().some(p => p.isNew)) {
      const vets = m.staff().filter(p => !p.isNew).sort((a, b) => b.skill - a.skill);
      m.plan(vets[0].id, 'C'); m.plan(vets[1].id, 'C'); mentored = true;
    }
  }
}
const smart = createShop(7);
goodPlan(smart);
const sm = good(smart);
check(smart.s.fund > 0, 'a good plan stays inside the budget of the goal', `fund ${smart.s.fund}`);
check(smart.s.goal.state === 'done' && (sm[5] + sm[6]) / 2 >= 36, 'a good plan meets the goal: 36 a day over days 6 and 7', sm.join(' '));
check(avg(smart, 'fatigue') < 0.35, 'a good plan leaves nobody worn out', avg(smart, 'fatigue').toFixed(2));

// 6. The same seed gives the same week.
check(JSON.stringify(good(run(m => m.decide('goal', 'both'), 7, 11))) === JSON.stringify(good(run(m => m.decide('goal', 'both'), 7, 11))), 'determinism: one seed, one week');

console.log(`\nbase ${b.join(' ')}\novertime ${o.join(' ')}\nhire ${h.join(' ')}\nboth ${good(run(m => { m.setOrder(42); m.decide('goal', 'both'); }, 7)).join(' ')}\n`);

// ---------- the levers: always on the table, beside the cards ----------
const sum = (m, k) => m.s.days.reduce((a, d) => a + d[k], 0);
const many = (setup, days = 7, seeds = [7, 11, 13, 17, 19, 23]) => seeds.map(seed => run(setup, days, seed));
const tot = (list, k) => list.reduce((a, m) => a + sum(m, k), 0);
// 6e. The pace: faster hands give more modules and more injuries; slower hands, fewer of both.
{
  const slow = many(m => { m.setOrder(48); m.setPace(0.8); }), norm = many(m => m.setOrder(48)), fast = many(m => { m.setOrder(48); m.setPace(1.3); });
  check(norm[0].s.days[0].made > slow[0].s.days[0].made + 3 && fast[0].s.days[0].made > norm[0].s.days[0].made + 4, 'pace: on day 1 a faster pace makes more modules',
    `80 % ${slow[0].s.days[0].made}, 100 % ${norm[0].s.days[0].made}, 130 % ${fast[0].s.days[0].made}`);
  check(tot(fast, 'injuries') > tot(norm, 'injuries') * 2 && tot(fast, 'injuries') >= 4 && tot(norm, 'injuries') >= tot(slow, 'injuries'), 'pace: and more injuries, over six weeks of six shops',
    `80 % ${tot(slow, 'injuries')}, 100 % ${tot(norm, 'injuries')}, 130 % ${tot(fast, 'injuries')}`);
  const hurt = fast.find(m => m.s.injuries > 0), who = hurt.s.people.find(p => p.healAt > 0);
  check(hurt.total() === createShop(7).total() && who && (who.state === 'clinic' || who.state === 'staff' || who.state === 'pool'), 'injury: the person is in the clinic for days and comes back; people are conserved', `${who.name}`);
}
// 6f. Overtime by the hour: more at once; injuries, fatigue and discontent grow; tired and fed-up hands slow down.
{
  const two = many(m => { m.setOrder(48); m.setOver(2); }), four = many(m => { m.setOrder(48); m.setOver(4); }), none = many(m => m.setOrder(48));
  const d1 = l => l[0].s.days[0].made, last = l => l.reduce((a, m) => a + m.s.days[6].made, 0) / l.length;
  check(d1(two) > d1(none) + 3 && d1(four) > d1(two) + 3, 'overtime lever: every hour of it adds output on day 1', `0 ч ${d1(none)}, 2 ч ${d1(two)}, 4 ч ${d1(four)}`);
  check(tot(four, 'injuries') > tot(none, 'injuries') * 2, 'overtime lever: and injuries', `0 ч ${tot(none, 'injuries')}, 4 ч ${tot(four, 'injuries')}`);
  check(avg(four[0], 'mood') > avg(two[0], 'mood') && avg(two[0], 'mood') > avg(none[0], 'mood') && avg(four[0], 'fatigue') > avg(none[0], 'fatigue') + 0.3, 'overtime lever: discontent and fatigue grow with the hours',
    `discontent ${avg(none[0], 'mood').toFixed(2)} → ${avg(two[0], 'mood').toFixed(2)} → ${avg(four[0], 'mood').toFixed(2)}`);
  check(last(four) < d1(four) - 8, 'overtime lever: by day 7 the long hours make less than on day 1', `${d1(four)} → ${last(four).toFixed(0)}`);
  const m = createShop(7); m.setOver(2);
  check(m.s.regime === '3x10' && m.window('A')[1] === 16 && m.window('B')[0] === 16 && m.window('B')[1] === 26, 'overtime lever: two hours make shifts of 10: A 06–16, B 16–02');
}
// 6g. The order of kits: the benches eat from the store, a truck fills it once a day, the fund pays.
{
  const m = createShop(7), fund0 = m.s.fund, stock0 = m.s.stock + m.near();   // (the store and the crates by the benches the runner fills from it)
  m.advance(0.9);
  check(m.s.stock + m.near() < stock0 && m.s.fund === fund0, 'store: the benches use kits from the store (through their crates) before the truck comes', `${stock0} → ${m.s.stock + m.near()}`);
  m.advance(0.2);
  check(m.s.supply && m.s.supply.n === 24 && m.s.fund === fund0 - 24 * KIT_FEE, 'store: at 07:00 the truck brings the order, and the fund pays for it', `−${24 * KIT_FEE} кр`);
  const poor = createShop(7); poor.s.fund = 50; poor.advance(1.1);
  check(poor.s.supply && poor.s.supply.n === 10 && poor.s.fund === 0, 'store: kits are not sold on credit: the truck brings what the fund can pay for');
  const before = m.s.stock;
  m.advance(1.5);
  check(!m.s.supply && m.s.stock > before + 14, 'store: the loaders carry it in pallet by pallet', `${before} → ${m.s.stock}`);
  const dry = run(m => m.setOrder(12), 7);
  check(good(dry)[6] <= 13 && dry.s.days[6].idleH > 20 && dry.s.cards.some(c => c.kind === 'stock'), 'store: with a small order the benches stand, and the storekeeper puts a card on the stack', `${good(dry).join(' ')}; idle ${Math.round(dry.s.days[6].idleH)} h`);
  const full = run(m => m.setOrder(54), 7);
  check(full.s.stock <= STORE_CAP + 1 && full.s.days.every(d => d.stock <= STORE_CAP + 1), 'store: the truck brings no more than the store holds', `stock ${full.s.stock} of ${STORE_CAP}`);
  const cardd = run(m => m.decide('goal', 'overtime'), 2);
  const sc = cardd.openCards().find(c => c.kind === 'stock');
  check(sc && cardd.decide(sc.id, 'more') && cardd.s.order === sc.need && sc.need >= 36, 'store: the card «Корпуса кончаются» sets the lever when chosen', `order ${cardd.s.order}`);
}
// 6g2. Kits to the table (Миша, 16.12.2026): a runner brings kits from the store to the crate beside each bench
// where someone works; a bench takes its next kit only from its own crate. No kit appears or disappears on the way.
{
  const m = createShop(7), s = m.s, busy = () => new Set(m.staff().filter(p => p.duty && p.bench >= 0).map(p => p.bench));
  const b0 = busy();
  check(b0.size > 0 && [...b0].every(b => s.crate[b] === CRATE) && s.crate.every((k, b) => b0.has(b) || k === 0) && s.stock === 30 - CRATE * b0.size,
    'runner: at the start the crates of the benches in work are full, the free benches get nothing, the kits came from the store', `crates ${s.crate.join(' ')}, store ${s.stock}`);
  const fed = s.fed; m.advance(1.1);
  check(s.fed > fed && s.runs >= 2, 'runner: an hour later it comes round again and tops the crates up', `${s.runs} rounds, ${s.fed} kits brought`);
  // conservation: what came in = what is in the store, in the crates, in hands and made into modules
  const c = createShop(7), cs = c.s, start = cs.stock + cs.crate.reduce((a, k) => a + k, 0) + cs.people.filter(p => p.kit).length;
  let came = 0; for (let h = 0; h < 72; h++) { c.advance(1); for (const e of c.drain()) if (e.type === 'truck') came += e.n; }
  const made = cs.days.reduce((a, d) => a + d.made, 0) + cs.today.made, end = cs.stock + c.near() + cs.people.filter(p => p.kit).length;
  check(start + came === end + made, 'runner: over three days every kit is in the store, in a crate, in hands or in a module', `${start} + ${came} = ${end} + ${made}`);
  // a bench with an empty crate stands, even with kits in the store, till the runner comes; then it works
  const d = createShop(7), ds = d.s, p = d.staff().find(q => q.duty && q.bench >= 0);
  ds.crate[p.bench] = 0; p.kit = false; ds.runAt = ds.t + 1; const idle0 = ds.today.idleH, acc0 = p.acc;
  d.advance(0.5);
  check(ds.stock > 0 && !p.kit && p.acc === acc0 && ds.today.idleH > idle0, 'runner: a bench with an empty crate stands, though the store has kits', `store ${ds.stock}, idle ${ds.today.idleH.toFixed(2)} h`);
  d.advance(0.6);
  check(p.kit || p.acc > acc0, 'runner: when it has been round, the bench works again', `crate ${ds.crate[p.bench]}`);
}
// 6g3. Motivation (Миша, 16.12.2026): a number of its own beside fatigue and discontent; long hours, an empty
// bench and a refused bonus take it down, rest, a bonus and a goal met bring it back; low motivation slows the hands.
{
  const plain = run(() => {}, 7), four = run(m => m.setOver(4), 7), two = run(m => m.setOver(2), 7);
  check(Math.abs(avg(plain, 'drive') - DRIVE0) < 0.03 && Math.abs(avg(two, 'drive') - DRIVE0) < 0.03 && avg(four, 'drive') < 0.7, 'motivation: three shifts of 8 and two hours of overtime keep it; a week of four hours over takes it down', `${avg(plain, 'drive').toFixed(2)}, ${avg(two, 'drive').toFixed(2)}, ${avg(four, 'drive').toFixed(2)}`);
  check(driveK({drive: DRIVE0}) === 1 && Math.abs(driveK({drive: 0.3}) - 0.75) < 1e-9 && driveK({drive: 1}) > 1, 'motivation: the hands work at the norm with the motivation a person comes with, a quarter slower at 30 %, a little faster above it');
  // the same shop, the same seed: only the motivation differs, the hands make fewer modules
  const hi = createShop(7), lo = createShop(7);
  for (const p of lo.s.people) p.drive = 0.3;
  hi.advance(8); lo.advance(8);
  check(lo.s.today.made < hi.s.today.made, 'motivation: a shop without motivation makes fewer modules in the same hours', `${hi.s.today.made} vs ${lo.s.today.made}`);
  // the pay card moves it both ways
  const pay = createShop(7), refuse = createShop(7);
  for (const m of [pay, refuse]) { for (const p of m.staff()) { p.mood = 0.6; p.drive = 0.5; } m.advance(24); }
  const cp = pay.openCards().find(c => c.kind === 'pay'), cr = refuse.openCards().find(c => c.kind === 'pay');
  const d0 = avg(pay, 'drive'), r0 = avg(refuse, 'drive');
  check(cp && cr && pay.decide(cp.id, 'pay') && refuse.decide(cr.id, 'refuse') && avg(pay, 'drive') > d0 + 0.1 && avg(refuse, 'drive') < r0 - 0.05, 'motivation: a paid bonus lifts it, a refused one takes it down', `${d0.toFixed(2)} → ${avg(pay, 'drive').toFixed(2)}; ${r0.toFixed(2)} → ${avg(refuse, 'drive').toFixed(2)}`);
  // when it is low the foreman puts a card on the stack; the bonus is paid from the fund
  const low = createShop(7); for (const p of low.s.people) p.drive = 0.2; low.advance(24);
  const cd = low.openCards().find(c => c.kind === 'drive'), f0 = low.s.fund, l0 = avg(low, 'drive');
  check(!!cd && low.decide(cd.id, 'bonus') && low.s.fund === f0 - DRIVE_FEE && avg(low, 'drive') > l0 + 0.2, 'motivation: low motivation brings the card «Люди работают без огонька»; the bonus comes from the fund and lifts it', cd ? cd.text : 'no card');
  // an empty bench takes it down; rest brings it back to where it was, not above
  const idle = createShop(7), ip = idle.staff().find(q => q.duty && q.bench >= 0);
  idle.s.stock = 0; idle.s.crate.fill(0); for (const p of idle.s.people) p.kit = false;
  const i0 = ip.drive; idle.advance(4);
  check(ip.drive < i0, 'motivation: hours at a bench with nothing on it take it down', `${i0.toFixed(2)} → ${ip.drive.toFixed(2)}`);
  idle.advance(48);
  check(idle.staff().every(p => p.drive <= DRIVE0 + 1e-9), 'motivation: rest brings it back no higher than a person came with');
}
// 6h. One standing goal; when its day has come, ask the post above for a new one with a new budget.
{
  const D = createDistrict(7), m = D.shop;
  check(m.requestGoal() === false, 'goal: while the goal is open there is nothing to ask for');
  goodPlan(m, h => D.advance(h), 24 * 7 + 1);
  const fund = m.s.fund;
  check(m.s.goal.state === 'done' && m.requestGoal() && m.s.goal.asked != null && m.requestGoal() === false, 'goal: met on day 7; the manager asks the mayor for a new one, once');
  D.advance(2.2);
  check(m.s.goal.state === 'open' && m.s.goal.target === 42 && m.s.goal.n === 2 && m.s.goal.byDay === 14 && m.s.fund >= fund + grantOf('shop', 42, true) - 42 * KIT_FEE, 'goal: two hours later the answer: 42 a day by day 14, step 2, and a new budget',
    `fund ${fund} → ${m.s.fund}`);
  check(!m.openCards().some(c => c.id === 'goal'), 'goal: the new goal brings no card: the levers are already in the manager\'s hands');
}

// ---------- one post above: the mayor of the district ----------
// A week as the mayor: who takes the chair, what the governor's card gets, and how the mayor answers what rises.
function week(style, gov, o = {}) {
  const D = createDistrict(o.seed || 7);
  D.setPost('mayor');
  D.decide(D.openCards().find(c => c.kind === 'chair').id, 'p' + D.cand.find(c => c.style === style).id);
  D.decide('gov', gov);
  const seen = new Set();
  for (let h = 0; h < 24 * 7 + 1; h++) {
    D.advance(1);
    for (const c of D.openCards()) {
      seen.add(c.kind);
      if (c.kind === 'payask') D.decide(c.id, 'give');
      else if (c.kind === 'alarm') D.decide(c.id, o.alarm || 'leave');
      else if (c.kind === 'dockfull') D.decide(c.id, o.dock || 'wait');
      else if (c.kind === 'chair') D.decide(c.id, 'p' + D.cand.find(x => x.style === o.then).id);
    }
  }
  return {D, seen, made: D.d.days.map(x => x.made), shipped: D.d.days.map(x => x.shipped)};
}
// 6a. Taking the mayor's chair: the goal of the shop is the mayor's to send, and the manager's chair is empty.
{
  const D = createDistrict(7);
  check(D.openCards().length === 0 && D.decide('gov', 'both') === false, 'mayor: as the shop manager you have no district stack and cannot decide for the mayor');
  check(D.setPost('mayor') && D.shop.s.goal.state === 'none' && D.shop.openCards().length === 0, 'mayor: the shop waits for its goal from the mayor');
  check(D.openCards().at(-1).kind === 'chair' && D.openCards().some(c => c.kind === 'gov'), 'mayor: on the stack are the governor\'s goal and «Ваше кресло в цеху пусто»');
  const who = D.cand.find(c => c.style === 'smart'), n0 = D.shop.staff().length, total = D.shop.total();
  D.appoint(who.id);
  check(D.d.chair === null && D.shop.staff().length === n0, 'mayor: an appointment is an order, the person is still at the bench');
  D.advance(1.1);
  check(D.d.chair === who.id && D.shop.staff().length === n0 - 1 && D.shop.s.people.find(p => p.id === who.id).state === 'manager', 'mayor: an hour later he holds the chair, and the shop has one pair of hands less');
  check(D.shop.s.people.filter(p => p.state === 'coming').length === 1 && D.shop.total() === total, 'mayor: the shop looks for one person for the empty bench; people are conserved');
  D.decide('gov', 'push');
  check(D.shop.openCards().some(c => c.id === 'goal' && c.from === 'Мэр поселения'), 'mayor: the goal goes down to the shop as a card from the mayor');
  D.advance(1.5);
  const g = D.shop.s.cards.find(c => c.id === 'goal');
  check(g.state === 'done' && g.chosen === 'both', 'mayor: how to meet it, the manager decides himself', g.chosen);
  const P2 = createDistrict(7); P2.shop.decide('goal', 'hire');
  check(P2.setPost('mayor') === false, 'mayor: the post is chosen before the first decision, not in the middle of a week');
}
// 6b. The same choice one step up: press the one below (fast, free), pay for capacity (slow, costly), or both.
const good7 = week('smart', 'both');
check(good7.D.d.goal.state === 'done' && good7.shipped[6] >= 36, 'mayor: the right person and a second dock crew meet the governor\'s goal', `shipped ${good7.shipped.join(' ')}`);
check(good7.D.avg('fatigue') < 0.35 && good7.D.shop.s.quits === 0, 'mayor: and nobody in the shop is worn out');
const noDock = week('smart', 'push');
check(noDock.made[6] >= 36 && noDock.shipped[6] === DOCK_CAP && noDock.D.d.goal.state === 'failed' && noDock.D.d.dock.stock >= 10,
  'mayor: without the dock the shop makes enough, the fleet does not get it, the rest lies at the gate', `made ${noDock.made.join(' ')}; at the gate ${noDock.D.d.dock.stock}`);
check(noDock.seen.has('dockfull'), 'mayor: the dock puts «Модули лежат у ворот цеха» on the stack');
const onlyDock = week('smart', 'dock');
check(onlyDock.D.d.goal.state === 'failed' && onlyDock.made[6] < 30, 'mayor: a dock crew alone changes nothing: the shop was given no goal', onlyDock.made.join(' '));
// 6c. Who runs the shop shows only in work.
const hard = week('push', 'both');
check(hard.made[0] >= 30 && hard.made[6] < hard.made[0] - 10 && hard.D.shop.s.quits >= 1, 'mayor: a manager who presses gives output at once, then people wear out and leave',
  `made ${hard.made.join(' ')}; quit ${hard.D.shop.s.quits}`);
check(hard.seen.has('alarm') && !hard.D.d.log.some(l => /держ|отказ/i.test(l.text)), 'mayor: he does not report it; the clinic and the labour exchange do, later');
const soft = week('care', 'both');
check(soft.D.avg('fatigue') < 0.2 && soft.D.shop.s.quits === 0 && soft.D.d.goal.state === 'failed' && soft.shipped[6] >= 30,
  'mayor: a careful manager keeps the people and comes close, but late', `shipped ${soft.shipped.join(' ')}`);
// 6d. What the mayor can do when it goes wrong: a rule for the whole district, or another person in the chair.
const ruled = week('push', 'both', {alarm: 'rule8'});
check(ruled.D.d.rule8 && ruled.D.shop.s.regime === '3x8' && ruled.D.avg('fatigue') < 0.2 && ruled.D.shop.s.quits === 0, 'mayor: the rule «смены до 8 часов» saves the people; the goal is lost',
  `made ${ruled.made.join(' ')}`);
const swapped = week('push', 'both', {alarm: 'replace', then: 'care'});
const boss = swapped.D.shop.s.people.find(p => p.id === swapped.D.d.chair);
check(boss.name === 'Ольга Ким' && swapped.D.shop.s.people.find(p => p.name === 'Геннадий Климов').state === 'staff' && swapped.D.shop.s.regime === '3x8',
  'mayor: another person in the chair: the old one is back at the bench, the shop is back to 8 hours');
check(swapped.seen.has('payask') && swapped.D.d.budget === 6000 - 1500 - 600, 'mayor: her request for extra pay rises as a card and is paid from the district budget', `budget ${swapped.D.d.budget}`);
check(JSON.stringify(week('smart', 'both', {seed: 11}).shipped) === JSON.stringify(week('smart', 'both', {seed: 11}).shipped), 'mayor: determinism, one seed, one week');
console.log(`\nmayor: smart+both ${good7.shipped.join(' ')} | smart, no dock ${noDock.shipped.join(' ')} | push ${hard.made.join(' ')} | care ${soft.shipped.join(' ')}\n`);

// ---------- the page, played by the body ----------
function ctx2d() {
  const t = {font: '16px a', texts: [], sizes: []};   // what was written since the last clearRect, and in what sizes: a panel's text can be read back
  return new Proxy(t, {
    get(o, k) {
      if (k === 'fillText') return s => { o.texts.push(String(s)); o.sizes.push(parseFloat((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 16); };
      if (k === 'clearRect') return () => { o.texts.length = 0; o.sizes.length = 0; };
      if (k === 'measureText') return s => ({width: String(s).length * (parseFloat((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 16) * 0.55});
      if (k in o) return o[k];
      return () => {};
    },
    set(o, k, v) { o[k] = v; return true; },
  });
}
const makeCanvas = (w = 0, h = 0) => { const g = ctx2d(); return {width: w, height: h, getContext: () => g}; };
globalThis.document = {createElement: () => makeCanvas()};
const stats = {frames: 0, draws: 0};
class StubRenderer {
  setPixelRatio() {} setSize() {}
  render(scene, camera) {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    let d = 0; scene.traverseVisible(o => { if (o.isMesh || o.isLine) d++; });
    stats.draws = d; stats.frames++;
  }
}
const THREE = {...REAL, WebGLRenderer: StubRenderer};
let crossOn = null, immersed = false;
const {run: runPage} = await import('./manager-scene.mjs');
// The capital is taken from day1.html the way build.sh does it (capital-gen.mjs), in a process of its own.
const {execFileSync} = await import('node:child_process');
const nodeFs = await import('node:fs'), nodeOs = await import('node:os'), nodePath = await import('node:path');
const capFile = nodePath.join(nodeOs.tmpdir(), `cascade-capital-${process.pid}.json`);
// CASCADE_PKG=DIR (the world core, as for measure.mjs) lets the page build the hall of Hangar Т-3 too.
execFileSync(process.execPath, ['capital-gen.mjs', capFile, ...(process.env.CASCADE_PKG ? [nodePath.resolve(process.env.CASCADE_PKG)] : [])], {cwd: new URL('.', import.meta.url), stdio: 'pipe'});
const capital = JSON.parse(nodeFs.readFileSync(capFile, 'utf8'));
nodeFs.unlinkSync(capFile);
// The bench tool «a decision stops the time» is off in the checks (?decide=none) unless a check asks for it:
// they play the world, not the tool. The page's own default is 'stop'; its section is below.
const open = (search, cap = capital) => runPage({THREE, canvas: {}, ui: {cross(on) { crossOn = on; }, immerse(on) { immersed = on; }}, size: () => [1280, 720], search: /decide=/.test(search) ? search : search + '&decide=none', makeCanvas, capital: cap});
let page = open('?speed=1');
let A = page.api;
let now = 0;
const dt = 1 / 60;
const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 1000 * dt; page.frame(now); } };
const press = code => { A.key(code, true); tick(); A.key(code, false); tick(); };
const eye = () => new REAL.Vector3(A.P.pos.x, A.P.pos.y + 1.65, A.P.pos.z);
function aimAt(p) {
  const e = eye(), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z;
  A.P.yaw = Math.atan2(-dx, -dz);
  A.P.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  tick(2);
}
function walk(...points) {
  for (const [x, z] of points) {
    for (let i = 0; i < 60 * 30 && Math.hypot(x - A.P.pos.x, z - A.P.pos.z) > 0.15; i++) {
      A.P.yaw = Math.atan2(-(x - A.P.pos.x), -(z - A.P.pos.z));
      A.keys.add('KeyW'); tick();
    }
    A.keys.delete('KeyW'); tick();
  }
}
const at = (x, z, d = 0.3) => Math.hypot(A.P.pos.x - x, A.P.pos.z - z) < d;
// the strategic view is an act of the body now (the hand, the lids): step frames until the map is live, then choose a tab with the eyes
const toLive = () => { for (let i = 0; i < 120 && A.proj.phase !== 'live'; i++) tick(); };
const eyesOn = z => { A.proj.cx = (z.x + z.w / 2) / 1600; A.proj.cy = (z.y + z.h / 2) / 900; tick(2); };
const chooseTab = k => { eyesOn(A.zones().find(z => z.tab === k)); press('KeyE'); tick(12); };
tick(3);

// 5a. Two posts, two places: you start at the shop table; the mayor stands at his own, on the roof of the town hall (14.4 m; 150 m until 17.12.2026).
check(A.kit.position.lengthSq() === 0 && A.mayorFig.g.visible && A.mayorFig.g.position.y === A.S.OFF.y, 'posts: the shop manager sits over the shop; the mayor stands at his table in the town hall', `mayor at y ${A.mayorFig.g.position.y}`);
// 6. The camera is the eyes of the body, and the start is in the office at the table.
check(Math.abs(A.camera.position.y - (A.P.pos.y + 1.65)) < 1e-9 && A.P.pos.y === A.OF.y, 'body: the camera is in the eyes, the body stands on the office floor (BODY-1)');
check(stats.draws > 100 && stats.frames >= 3, 'page: the scene draws without errors', `${stats.draws} draws`);

// 7. The stack of decisions: look at an option on the top card and press E.
const zone = A.cardZones().find(z => z.key === 'both');
const cp = A.cardPanel;
const uv = {u: (zone.x + zone.w / 2) / cp.W, v: 1 - (zone.y + zone.h / 2) / cp.H};
const {width: cw, height: chh} = cp.mesh.geometry.parameters;
const local = new REAL.Vector3((uv.u - 0.5) * cw, (uv.v - 0.5) * chh, 0);
cp.mesh.updateWorldMatrix(true, false);
aimAt(cp.mesh.localToWorld(local));
check(A.gazeHit && A.gazeHit.kind === 'option' && A.gazeHit.z.key === 'both', 'stack: the eyes find the option «И то и другое» (hire and overtime) on the card', A.label || '');
press('KeyE');
const goal = A.shop.s.cards.find(c => c.id === 'goal');
check(goal.state === 'done' && goal.chosen === 'both' && A.shop.s.regime === '2x12', 'stack: E chooses it; the shop goes to two shifts of 12 hours');
check(A.shop.s.people.filter(p => p.state === 'coming').length === 6, 'stack: six people are on their way from the district pool');

// 8. The holotable: from across the office a figurine is out of reach; at the table, take the figurine of a
//    veteran of shift A and put it in sector C.
walk([-4.0, -10.5]);
const far = A.shop.staff().find(p => p.shift === 'A');
aimAt(A.figs.get(far.id).position);
check(!A.gazeHit && !/E —/.test(A.label || ''), 'table: 3 m away the eyes see the figurine but the hand does not reach it (BODY-2)', A.label || '');
walk([A.START.x, A.START.z]);
// the figurine of shift A nearest to the eyes: nothing stands in front of it
const vet = A.shop.staff().filter(p => p.shift === 'A').sort((a, b) => A.figs.get(a.id).position.distanceTo(eye()) - A.figs.get(b.id).position.distanceTo(eye()))[0];
aimAt(A.figs.get(vet.id).position);
check(A.gazeHit && A.gazeHit.kind === 'fig' && A.gazeHit.id === vet.id, 'table: the eyes find the figurine within reach', A.label || '');
press('KeyE');
check(A.held && A.held.id === vet.id, 'table: E takes it into the hand');
const cA = -Math.PI * 0.25 + 0.08;
aimAt(new REAL.Vector3(A.TB.x + Math.cos(cA) * 0.96, A.TB.top + 0.047, A.TB.z + Math.sin(cA) * 0.96));
press('KeyE');
check(!A.held && vet.planShift === 'C' && vet.shift === 'A', 'table: put on sector C, the plan changes now and the person waits for 06:00 (BODY-2, planning)');
check(A.place(vet) === 'C' && A.figs.get(vet.id).userData.mark.visible, 'table: the figurine stands in C with a mark «moved»');

// 9. The strategic view anywhere: V opens it, the eyes choose, a step folds it.
press('KeyV');
check(A.proj.on && crossOn === false, 'visor: V opens the projection; the world goes on behind it (WORLD-3)');
toLive();
const t0 = A.shop.s.t;
tick(30);
check(A.shop.s.t > t0, 'visor: game time runs while the projection is open', `${(A.shop.s.t - t0).toFixed(3)} h`);
const yaw0 = A.P.yaw;
chooseTab('shop');
const target = A.zones().find(z => z.person && z.shift === 'rest');
A.proj.cx = (target.x + target.w / 2) / 1600; A.proj.cy = (target.y + target.h / 2) / 900; tick(2);
A.look(0, 0);
press('KeyE');
const restP = A.shop.s.people.find(p => p.id === target.person);
check(restP.planOff === true && A.P.yaw === yaw0, 'visor: the eyes point at «О» in the list, E gives a day off; the head did not turn');
A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick();
check(!A.proj.on && /Шаг/.test(A.proj.why), 'visor: a step folds the projection (the body is in the world)');

// 10. Down to the floor: through the door, the stairs, to a working person; the view opens anywhere and a person close folds it.
walk([4.8, -11.0], [7.0, -11.2], [14.3, -11.25]);
check(A.P.pos.y < 0.01 && at(14.3, -11.25), 'body: down the stairs on its legs', `(${A.P.pos.x.toFixed(2)}, ${A.P.pos.y.toFixed(2)}, ${A.P.pos.z.toFixed(2)})`);
walk([14.2, -9.0], [14.2, -1.5]);
press('KeyV');
check(A.proj.on, 'visor: the strategic view opens on the floor too');
press('KeyV');
const worker = [...A.people.entries()].map(([id, f]) => ({id, f})).filter(({f}) => f.state === 'bench' && !f.path.length && f.g.position.z < 2)
  .sort((a, b) => b.f.g.position.x - a.f.g.position.x)[0];
const wp = worker.f.g.position;
walk([wp.x + 1.4, wp.z - 1.2]);
walk([wp.x + 0.75, wp.z - 0.55]);
press('KeyV');
tick(2);
check(!A.proj.on && /Сигнал тела/.test(A.proj.why), 'visor: a person within a metre folds the projection', A.proj.why);

// 11. The result shows below after game time: the newcomers walk in through the gate in orange.
A.shop.advance(6 + 48 + 16.5 - A.shop.s.t); tick(2);   // day 3, 22:30: the night shift C comes in
for (let i = 0; i < 3; i++) { A.shop.advance(0.5); tick(60); }
const newOnFloor = [...A.people.entries()].filter(([id, f]) => f.isNew).length;
const arrived = A.shop.staff().filter(p => p.isNew).length;
check(arrived >= 4 && newOnFloor >= 1, 'floor: by the night of day 3 the newcomers have come in and work the night shift, in orange', `arrived ${arrived}, on the floor now ${newOnFloor}`);
const tiredOnes = A.shop.staff().filter(p => !p.isNew && p.fatigue > 0.2).length;
check(tiredOnes >= 4, 'floor: two shifts of 12 hours have tired the veterans', `${tiredOnes} with fatigue over 20 %`);
check(A.shop.openCards().length >= 1, 'stack: the shop itself puts new cards on the stack', A.shop.openCards().map(c => c.title).join('; '));
// ---------- the same page with the mayor's chair ----------
page = open('?speed=1&post=mayor');
A = page.api;
tick(3);
const DD = A.district, dd = DD.d;
const wpos = o => o.getWorldPosition(new REAL.Vector3());
// 11a. Two posts, two places: the mayor starts in the town hall, on its roof (14.4 m); the live table came with him.
check(!A.mayorFig.g.visible, 'mayor page: the figure of the mayor is not drawn: the mayor is you');
check(A.P.pos.y === A.S.OFF.y && A.kit.position.equals(A.KO) && Math.hypot(A.P.pos.x - A.S.OFF.x, A.P.pos.z - A.S.OFF.z) < 3, 'mayor page: the mayor starts at his table in the town hall, on its roof', `at (${A.P.pos.x.toFixed(1)}, ${A.P.pos.y}, ${A.P.pos.z.toFixed(1)})`);
check(A.S.CITY.z >= 12000 && A.S.stats().tiers > 300 && A.camera.far > A.S.CITY.z + 15000, 'mayor page: the megacity stands on the horizon, more than ten kilometres away', `${A.S.CITY.z / 1000} km, ${A.S.stats().tiers} blocks`);
const aimPanel = (z) => {
  const p = A.cardPanel, {width, height} = p.mesh.geometry.parameters;
  p.mesh.updateWorldMatrix(true, false);
  aimAt(p.mesh.localToWorld(new REAL.Vector3(((z.x + z.w / 2) / p.W - 0.5) * width, (0.5 - (z.y + z.h / 2) / p.H) * height, 0)));
};
// 12. The table at the scale of the district, the chair on the lectern.
check(A.scale === 'district' && dd.post === 'mayor', 'mayor page: the table shows the district');
check(A.cardZones().length === 3 && A.cardZones().every(z => /^p\d+$/.test(z.key)), 'mayor page: the top card asks who takes your chair in the shop', A.cardZones().map(z => z.label).join(', '));
// 13. The appointment by hand: a candidate's figurine onto «Кресло цеха».
const ahm = DD.cand.find(c => c.style === 'smart');
aimAt(wpos(A.dfigs.get(ahm.id)));
check(A.gazeHit && A.gazeHit.kind === 'dfig', 'mayor page: the eyes find the figurine of a person from the benches', A.label || '');
press('KeyE');
aimAt(new REAL.Vector3(A.TB.x, A.TB.top + 0.047, A.TB.z - 0.96).add(A.kit.position));
check(/назначить начальником цеха/.test(A.label || ''), 'mayor page: over the chair the visor says what the hand will do', A.label || '');
press('KeyE');
check(!A.held && dd.next && dd.next.id === ahm.id && dd.chair === null, 'mayor page: put on the chair, the order is given; he takes over in an hour (BODY-2, planning)');
check(A.cardZones().some(z => z.key === 'both') && !A.cardZones().some(z => /^p\d+$/.test(z.key)), 'mayor page: the chair card is closed, the governor\'s goal is on top');
DD.advance(1.1); tick(3);
const boss2 = A.people.get(ahm.id);
check(dd.chair === ahm.id && boss2 && boss2.g.position.y === A.OF.y && Math.hypot(boss2.g.position.x - A.MGR.x, boss2.g.position.z - A.MGR.z) < 0.01, 'mayor page: the manager stands at the table in the office, not at his bench');
// 14. The governor's card on the lectern, then the manager decides for the shop himself.
aimPanel(A.cardZones().find(z => z.key === 'both'));
check(A.gazeHit && A.gazeHit.kind === 'option', 'mayor page: the eyes find «И то и другое» on the governor\'s card', A.label || '');
press('KeyE');
check(dd.dock.crewAt != null && A.shop.s.goal.state === 'open' && A.shop.openCards().some(c => c.id === 'goal'), 'mayor page: E sends the goal to the shop and orders a second dock crew');
DD.advance(1.5); tick(3);
check(A.shop.s.cards.find(c => c.id === 'goal').state === 'done' && A.shop.s.regime === '2x12', 'mayor page: the shop\'s card was decided by its manager, not by you');
// 15. The lever turns the table to the shop; there the mayor only looks.
aimAt(wpos(A.knob));
check(A.gazeHit && A.gazeHit.kind === 'knob', 'mayor page: the eyes find the lever of the scale on the edge of the table', A.label || '');
press('KeyE');
check(A.scale === 'shop', 'mayor page: E turns the hologram to the shop');
const anyFig = A.shop.staff().filter(p => p.shift === 'A').sort((a, b) => wpos(A.figs.get(a.id)).distanceTo(eye()) - wpos(A.figs.get(b.id)).distanceTo(eye()))[0];
aimAt(wpos(A.figs.get(anyFig.id)));
check(!A.gazeHit && /смены ставит начальник цеха/.test(A.label || ''), 'mayor page: the shifts are the manager\'s: the mayor sees the figurine and cannot take it', A.label || '');
aimAt(wpos(A.knob)); press('KeyE');
check(A.scale === 'district', 'mayor page: the lever turns it back to the district');
// 16. The visor: the district view is yours, the shop view is for looking.
press('KeyV'); toLive();
chooseTab('district');
check(A.proj.on && A.proj.view === 'district', 'mayor page: the view of the district is there, on its own tab');
const tabShop = A.zones().find(z => z.tab === 'shop');
A.proj.cx = (tabShop.x + tabShop.w / 2) / 1600; A.proj.cy = (tabShop.y + tabShop.h / 2) / 900; tick(2);
press('KeyE'); tick(12);
check(A.proj.view === 'shop' && !A.zones().some(z => z.person || z.card), 'mayor page: the shop view opens, with nothing to choose in it');
press('KeyV');
// 16a. Down to the street on the lift: the cabin carries the body, metre by metre.
walk([-24, 103.8], [-20.2, 103.8]);
aimAt(wpos(A.S.pick[0]));
check(A.gazeHit && A.gazeHit.kind === 'lift', 'lift: in the cabin the eyes find its panel', A.label || '');
press('KeyE');
let rideFrames = 0, longest = 0, prevY = A.P.pos.y;
while (A.S.L.y > 0 && rideFrames++ < 60 * 90) { tick(); longest = Math.max(longest, Math.abs(A.P.pos.y - prevY)); prevY = A.P.pos.y; }
check(A.P.pos.y === 0 && longest < 0.2 && rideFrames > 60 * 10 && Math.abs(A.camera.position.y - 1.65) < 1e-9, 'lift: the body rides down from the office on the roof (14.4 m) in the cabin, with no jump (no teleport, BODY-1)', `${(rideFrames / 60).toFixed(0)} s, the longest step ${longest.toFixed(2)} m`);
// 16b. On foot down the avenue and in through the shop gate: the turnstile is a passage now.
walk([-16, 103.8], [-8, 60], [0, 30], [0, 13], [0, 9]);
check(at(0, 9, 0.4) && A.P.pos.y === 0, 'gate: the body walks from the town hall down the avenue and in through the shop gate', `at (${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)})`);
walk([0, 16]);
check(A.P.pos.z > 15, 'gate: and out again, to the settlement');
// 16c. The shift goes home by the tram of the settlement (line 1, `transit-scene.mjs`): out of the gate, onto the platform
// at the works stop, and the car that comes there with its doors open takes them to the housing blocks and goes on.
check(A.S.dock.crews[0][0].g.visible && !A.S.dock.crews[1][0].g.visible, 'dock: one crew stands at the transport until the second is hired and has come');
// (the end of the window of a shift that is on duty now: until 17.12.2026 this took the next of 6, 14, 18, 22 and 30, and at 18
// nobody leaves in three shifts of 8; the loop below then waited out the 4 hours to 22:00 at a game hour of 6 s, not at 30 s)
const nextChange = () => {
  const h = A.shop.s.t % 24, ends = A.shop.s.people.filter(p => p.duty).map(p => A.shop.window(p.shift)[1]);
  return (ends.length ? ends : [6, 14, 18, 22, 30]).flatMap(b => [b - 24, b, b + 24]).map(b => b - h).filter(d => d > 0.2).sort((a, b) => a - b)[0];
};
// bench set-up: the avenue is empty at the gate and, when three of the shift are out of the gate, a car is about to leave the
// labour exchange stop for the works (the line runs the whole day, and a car comes to the works every 76 s by itself, see the 23rd
// section). Until 17.12.2026 the car was set there before the end of the shift; at a game hour of 30 s the shift comes out 1.5 s
// later than at 6 s, and the car (at the works in 12.6 s, its doors open 6 s) had gone before most of them were at the platform
const setCar = () => { const c = A.TR.cars[0]; c.k = 9; c.phase = 'dwell'; c.t = 0; c.pos.set(A.TR.XN, 0, A.TR.STOPS[1].z); c.open = 1; c.dir = -1; };
A.P.pos.set(9, 0, 13);
DD.advance(nextChange() - 0.05); tick(30);
const onDutyBefore = new Set([...A.people.keys()]);
let sawOutside = 0, rode = null, firstAtGate = null, ridersMax = 0, carSet = false;
for (let i = 0; i < 60 * 50; i++) {
  tick();
  const outside = [...A.people.values()].filter(f => f.state === 'none' && f.g.position.z > 13).length;
  if (outside >= 3 && !carSet) { setCar(); carSet = true; }
  sawOutside = Math.max(sawOutside, outside);
  for (const c of A.TR.cars) {
    if (c.k === 0 && c.phase === 'dwell' && c.open > 0.5 && firstAtGate === null) firstAtGate = i * dt;
    if (c.riders >= 3 && !rode) rode = c;
    ridersMax = Math.max(ridersMax, c.riders);
  }
  if (rode && !(rode.k === 0 && rode.phase === 'dwell')) break;
}
const boarded = [...onDutyBefore].filter(id => !A.people.has(id)).length;
check(firstAtGate !== null && firstAtGate < 40, 'tram: a car comes to the works stop and stands with its doors open when the shift comes out', `after ${firstAtGate === null ? 'never' : firstAtGate.toFixed(0) + ' s'}`);
check(sawOutside >= 2 && boarded >= 3 && rode && ridersMax >= 3 && rode.riders === ridersMax, 'people: after the shift they walk out of the gate and get on the tram at the platform', `${sawOutside} on the platform at once, ${boarded} went home, ${ridersMax} on the car's board`);
check(rode && rode.riders >= 3 && !(rode.k === 0 && rode.phase === 'dwell'), 'tram: and with them on board it leaves the works stop (the ride to the housing blocks is in the 23rd section)');
// 16d. The sky keeps the clock of the bench.
const dayAt = h => { A.S.setDay(h); return A.S.sky.day; };
check(dayAt(12.5) === 1 && dayAt(2) === 0 && dayAt(19) > 0.2 && dayAt(19) < 0.7, 'sky: noon is light, two at night is dark, seven in the evening is dusk');
// 17. The mayor's own result on the floor: what the dock did not take lies by the gate.
DD.advance(6 + 48 + 0.5 - A.shop.s.t); tick(60);
const lying = A.crates.filter(m => m.visible).length;
check(dd.dock.stock > 0 && lying === Math.min(40, dd.dock.stock), 'mayor page: on day 3 crates lie by the gate, as many as the dock left', `${lying} crates; days ${dd.days.map(x => x.made + '/' + x.shipped).join(' ')}`);
DD.advance(3); tick(5);
check(dd.dock.crew && A.S.dock.crews[1][0].g.visible, 'dock: the second crew the mayor hired stands at the transport from day 3');
// ---------- the house of the three posts: three flats for three privileges (Misha, 16.12.2026) ----------
// The body walks from the avenue to the door, opens it, rides the lift to each floor and stands in each flat.
page = open('?speed=1'); A = page.api; tick(3);
{
  const HM = A.H, F = HM.FLATS, flats = [F.worker, F.shop, F.mayor], P = A.P;
  const gazeLabel = p => { aimAt(p); return A.label || ''; };
  const wp3 = o => o.getWorldPosition(new REAL.Vector3());
  // the plan: the house stands inside its plot, clear of every building of the settlement
  const plot = {x1: 100, x2: 178, z1: 198, z2: 248}, bx = HM.BX;
  const clear = Object.values(A.S.B).every(b => bx.x2 <= b.x1 || bx.x1 >= b.x2 || bx.z2 <= b.z1 || bx.z1 >= b.z2);
  check(bx.x1 >= plot.x1 && bx.x2 <= plot.x2 && bx.z1 >= plot.z1 && bx.z2 <= plot.z2 && bx.x2 < A.S.EDGE.x2 && bx.z2 < A.S.EDGE.z2 && clear,
    'house: the block stands inside its plot, on free land, inside the edge of the settlement', `x ${bx.x1}..${bx.x2}, z ${bx.z1}..${bx.z2}`);
  // the privilege, in the model of the scene: area, ceiling, window, furniture
  const [w, s, m] = flats;
  check(w.area < s.area && s.area < m.area && Math.abs(w.area - 24) < 1 && Math.abs(s.area - 45) < 1 && Math.abs(m.area - 90) < 1.5,
    'flats: the worker\'s flat is the smallest, the shop manager\'s is bigger, the mayor\'s the biggest (about 24, 45 and 90 m²)', flats.map(f => f.area.toFixed(1)).join(' < '));
  check(w.ceil < s.ceil && s.ceil < m.ceil && w.floor < s.floor && s.floor < m.floor, 'flats: the higher the post, the higher the ceiling and the floor', `${w.ceil}, ${s.ceil}, ${m.ceil} m; floors ${w.floor}, ${s.floor}, ${m.floor}`);
  check(w.glass < s.glass && s.glass < m.glass && w.widest < s.widest && s.widest < m.widest && m.windows.some(x => x.side === 'n') && m.windows.some(x => x.side === 's'),
    'flats: the window grows with the post (glass, not a picture); the mayor\'s looks both ways', `${w.glass.toFixed(1)}, ${s.glass.toFixed(1)}, ${m.glass.toFixed(1)} m² of glass`);
  check(w.pieces.length < s.pieces.length && s.pieces.length < m.pieces.length && w.pieces.length >= 5 && m.pieces.length >= 20,
    'flats: the count of furniture grows with the post', `${w.pieces.length}, ${s.pieces.length}, ${m.pieces.length} pieces`);
  const has = (f, ...names) => names.every(n => f.pieces.includes(n));
  check(has(w, 'кровать', 'стол', 'стул', 'шкафчик', 'кухонный уголок') && has(s, 'кровать', 'письменный стол', 'диван', 'стеллаж', 'кухня') && has(m, 'большой стол', 'кровать', 'кресло', 'книжный шкаф', 'диван') && m.pieces.filter(n => n === 'стул').length >= 6,
    'flats: each flat has what the post asked for (the mayor: a big table with chairs, bookshelves, armchairs)');

  // from the avenue to the door of the block, on foot
  A.goPlace('gate'); tick(3);
  const jogH = (...pts) => { A.keys.add('ShiftLeft'); walk(...pts); A.keys.delete('ShiftLeft'); };
  jogH([5, 60], [5, 196], [14, 201], [124, 201], [128, 214], [128, 222.6]);
  check(at(128, 222.6, 0.5) && P.pos.y === 0, 'house: the body walks from the avenue along the path to the door of the block', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)})`);
  const mainDoor = HM.doors.main;
  aimAt(wp3(mainDoor.leaf));
  check(A.gazeHit && A.gazeHit.kind === 'homes' && /Входная дверь/.test(A.label), 'house: the eyes read the entrance door and the hand may open it', A.label || '');
  walk([128, 223.3]);
  check(P.pos.z < 223.6, 'house: the shut door stops the body');
  aimAt(wp3(mainDoor.leaf)); press('KeyE'); tick(60);
  walk([128, 223.3], [127.8, 228]);
  check(P.pos.z > 227 && P.pos.y === 0 && P.pos.x > HM.lobby.x1 && P.pos.x < HM.lobby.x2, 'house: the door opens by hand and the body is in the lobby', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)})`);
  check(/Доска жильцов/.test(gazeLabel(wp3(HM.board.mesh))), 'lobby: the board of residents is there', A.label || '');
  const bt = HM.board.canvas.getContext('2d').texts.join('|');
  check(/мэр/.test(bt) && /начальник цеха/.test(bt) && /рабочий/.test(bt) && /кв\. 6 /.test(bt) && /кв\. 10 /.test(bt) && /кв\. 14 /.test(bt), 'lobby: the board lists the three flats by post', bt.slice(0, 120));

  // the lift: called by a panel within reach, it carries the body metre by metre
  let longest = 0, riding = 0, eyesOk = true;
  const ride = (k, label) => {
    const cab = HM.lift;
    let prev = P.pos.y;
    for (let i = 0; i < 60 * 60 && Math.abs(HM.L.y - HM.STOPS[k]) > 1e-9; i++) {
      tick(); longest = Math.max(longest, Math.abs(P.pos.y - prev)); prev = P.pos.y; riding++;
      eyesOk &&= Math.abs(A.camera.position.y - (P.pos.y + 1.65)) < 1e-9;
    }
    return Math.abs(P.pos.y - HM.STOPS[k]) < 1e-9;
  };
  walk([126.0, 228.6]);
  check(/Лифт: кабина здесь/.test(gazeLabel(wp3(HM.lift.calls[0].mesh))), 'lift: at the call panel in the lobby the cabin is here', A.label || '');
  const goUp = k => {
    walk([125.5, 226.3], [121.9, 226.3]);
    const lab = gazeLabel(wp3(HM.lift.btn[k].mesh));
    press('KeyE');
    const ok = ride(k);
    return {lab, ok};
  };
  // the way from the door into the room where the furniture stands (the mayor's flat has a hall and doorways)
  const inWay = {worker: [[133.0, 230.9]], shop: [[133.95, 230.8]], mayor: [[131.9, 231.0], [131.9, 229.0], [134.6, 229.1]]};
  const bumpAt = {worker: [135.6, 230.2], shop: [133.2, 228.1], mayor: [136.5, 227.1]};
  const outAt = (f, k) => {
    // the landing: the nameplate, the door (own flat or not), then in
    walk([125.5, 226.3], [128.9, f.door.z + 0.5]);
    const plateLab = gazeLabel(wp3(HM.nameplates[f.key].mesh));
    const doorLab = gazeLabel(new REAL.Vector3(130.55, f.Y + 1.0, f.door.z + f.door.w / 2 - 0.05));
    aimAt(wp3(HM.doors['d-' + f.key].leaf)); press('KeyE'); tick(60);
    walk([129.8, f.door.z + f.door.w / 2], ...inWay[f.key]);
    return {plateLab, doorLab};
  };
  const seen = [];
  flats.forEach((f, i) => {
    const k = i + 1, up = goUp(k);
    check(/Лифт: E — на этаж/.test(up.lab), `lift: in the cabin the eyes find the button of floor ${HM.floorNo[k]}`, up.lab);
    check(up.ok && P.pos.y === f.Y, `lift: the cabin brings the body to floor ${HM.floorNo[k]}, ${f.Y} m up`, `y ${P.pos.y}`);
    const o = outAt(f, k);
    seen.push(o);
    check(P.pos.x > f.x1 && P.pos.x < f.x2 && P.pos.z > f.z1 && P.pos.z < f.z2 && Math.abs(P.pos.y - f.Y) < 1e-9, `flat: the body stands in ${f.title.toLowerCase()} (${f.area.toFixed(0)} m²)`, `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    check(o.plateLab.startsWith(`${f.title} · кв. ${f.n}`) && o.doorLab.startsWith(`${f.title} · кв. ${f.n}`), 'flat: the eyes read the nameplate and the door', `${o.plateLab} | ${o.doorLab}`);
    // the furniture says what it is, and a window gives a view
    const names = [];
    for (const [px, pz, py] of {worker: [[135.6, 230.2, 0.5], [133.2, 232.7, 0.75]], shop: [[133.2, 228.1, 0.5], [132.5, 233.0, 0.75]], mayor: [[136.5, 227.1, 0.76], [131.3, 227.4, 0.4]]}[f.key]) {
      names.push(gazeLabel(new REAL.Vector3(px, f.Y + py, pz)));
    }
    check(names.every(t => t.endsWith(`кв. ${f.n}`) && t.indexOf(' · ') > 0 && !/^\s*·/.test(t)) && names.every(t => f.pieces.includes(t.split(' · ')[0])), 'flat: the eyes read the furniture by its name', names.join(' | '));
    if (f.key === 'shop') check(/ваша квартира/.test(o.plateLab) && /ваша квартира/.test(o.doorLab), 'flat: for the shop manager his own door says «ваша квартира»', o.doorLab);
    else check(!/ваша квартира/.test(o.plateLab + o.doorLab), `flat: the shop manager's eyes do not call ${f.title.toLowerCase()} his own`);
    // a furniture bump: the body cannot walk through the bed of the flat
    const bedAt = bumpAt[f.key];
    const e = new REAL.Vector3(bedAt[0], 0, bedAt[1]);
    walk(...inWay[f.key]);
    A.keys.add('KeyW'); P.yaw = Math.atan2(-(bedAt[0] - P.pos.x), -(bedAt[1] - P.pos.z));
    for (let j = 0; j < 150; j++) { A.keys.add('KeyW'); tick(); }
    A.keys.delete('KeyW'); tick();
    check(Math.hypot(P.pos.x - bedAt[0], P.pos.z - bedAt[1]) > 0.3 && P.pos.y === f.Y, `flat: the furniture is a body that stops the body: it does not walk through`, `${Math.hypot(P.pos.x - bedAt[0], P.pos.z - bedAt[1]).toFixed(2)} m from its middle`);
    // out to the cabin again
    walk(...inWay[f.key].slice(0, -1).reverse(), [129.8, f.door.z + f.door.w / 2], [127.6, f.door.z + 0.5]);
  });
  check(longest < 0.2 && riding > 60 * 10 && eyesOk, 'lift: it moves the body smoothly: no jump in 13 m, the camera stays in the eyes (no teleport, BODY-1)', `${(riding / 60).toFixed(0)} s, the longest step ${longest.toFixed(3)} m per frame`);
  const uniq = new Set(seen.map(o => o.plateLab));
  check(uniq.size === 3, 'flat: three flats have three different nameplates');
  // down again and a call from the lobby
  walk([125.5, 226.3], [121.9, 226.3]);
  gazeLabel(wp3(HM.lift.btn[0].mesh)); press('KeyE'); ride(0);
  check(P.pos.y === 0, 'lift: down to the lobby, the same way back');
  walk([125.5, 226.3], [126.0, 228.6]);
  HM.setLift(27); tick(2);
  const lab1 = gazeLabel(wp3(HM.lift.calls[0].mesh));
  press('KeyE');
  let arrived = 0;
  for (let i = 0; i < 60 * 60 && HM.L.y > 1e-9; i++) { tick(); arrived++; }
  check(/вызвать/.test(lab1) && HM.L.y === 0 && arrived > 60 * 5, 'lift: the cabin that stands high comes down to a call from the panel in reach', `${lab1}; ${(arrived / 60).toFixed(0)} s`);
  // the panel out of reach does nothing
  HM.setLift(27); tick(2);
  walk([131, 231]);
  aimAt(wp3(HM.lift.calls[0].mesh)); press('KeyE'); tick(3);
  check(HM.L.y === 27 && A.gazeHit === null, 'lift: out of reach the eyes read the panel but the hand cannot call', A.label || '');
  walk([127.6, 229]);
}
// the same block for the other two posts: whose flat is whose
for (const post of ['shop', 'mayor', 'worker']) {
  page = open(`?speed=1&place=home${post === 'shop' ? '' : '&post=' + post}`); A = page.api; tick(3);
  const HM = A.H, P = A.P, own = {shop: 'shop', mayor: 'mayor', worker: 'worker'}[post];
  const labels = Object.fromEntries(['worker', 'shop', 'mayor'].map(k => [k, HM.label(HM.doors['d-' + k].leaf.userData, true)]));
  check(Object.entries(labels).every(([k, t]) => /ваша квартира/.test(t) === (k === own)), `posts: the ${post} is told «ваша квартира» on his own door and on no other`, Object.values(labels).map(t => t.replace(' · E — открыть дверь', '')).join(' | '));
  check(P.pos.y === 0 && P.pos.x > HM.lobby.x1 && P.pos.x < HM.lobby.x2 && P.pos.z > HM.lobby.z1 && P.pos.z < HM.lobby.z2, '?place=home: the body starts in the lobby', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)})`);
  tick(60);
  const bt = HM.board.canvas.getContext('2d').texts.join('|'), D = A.district.d;
  const boss = D.chair ? A.shop.s.people.find(p => p.id === D.chair).name : null;
  if (post === 'worker') check(boss && bt.includes(boss) && bt.includes('вы'), 'board: for the worker the shop manager is a person of the model, and the worker is «вы»', bt.slice(-80));
  else if (post === 'mayor') check(bt.includes('вы') && bt.includes('не назначен'), 'board: for the mayor himself the mayor is «вы» and the empty chair is not made up', bt.slice(-80));
  else check(bt.includes('вы') && bt.includes('мэр поселения') && bt.includes('рабочий цеха'), 'board: for the shop manager he is «вы», the others are named by post', bt.slice(-80));
}
page = open('?speed=1'); A = page.api; now = 0; tick(3);
// ---------- the town: the shuttle works, the school, the market row, and the policies of the settlement (Misha, 16.12.2026) ----------
// The mayor sets a goal and another enterprise consumes the shop's modules; people come from the labour exchange and go
// back to it; every credit has a name (a budget book); modules are whole and conserved.
{
  const SH = 12;
  // a week of the mayor with his hands on the levers: `lv` is set at once, `on` is called every hour with the district
  const townWeek = (days, lv = {}, o = {}) => {
    const D = createDistrict(o.seed || 7);
    D.setPost('mayor');
    D.decide(D.openCards().find(c => c.kind === 'chair').id, 'p' + D.cand.find(c => c.style === 'smart').id);
    D.decide('gov', o.gov || 'both');
    const seen = new Set(), bad = [], cardsAll = new Map();
    for (const [k, v] of Object.entries(lv)) D.setLever(k, v);
    for (let h = 0; h < 24 * days + 1; h++) {
      D.advance(1);
      const L = D.ledger();
      if (L.sum !== L.good) bad.push(`${h} h: ${JSON.stringify(L)}`);
      if (o.on) o.on(D, h);
      for (const c of D.openCards()) {
        seen.add(c.kind); cardsAll.set(c.id, c);
        if (o.cards && o.cards[c.kind]) D.decide(c.id, o.cards[c.kind]);
        else if (c.kind === 'payask') D.decide(c.id, 'give');
        else if (c.kind === 'alarm') D.decide(c.id, 'leave');
        else if (c.kind === 'dockfull') D.decide(c.id, 'wait');
        else if (c.kind === 'chair') D.decide(c.id, 'p' + D.cand.find(x => x.style === 'smart').id);
      }
    }
    return {D, seen, bad, cardsAll, d: D.d, books: D.d.books};
  };
  const sumBooks = d => Object.values(d.books).reduce((a, b) => a + b, 0);

  // T1. People come from the labour exchange and go back to it; none is made and none is lost.
  {
    const D = createDistrict(7); D.setPost('mayor');
    const total = D.shop.total(), free0 = D.free();
    check(free0 >= 8, 'town: the labour exchange has people for the town\'s posts', `${free0} free`);
    D.setShCrews(2); D.setTeachers(1); D.setStalls(2);
    check(D.free() === free0 - 4 - 1 - 2 && D.shop.total() === total, 'town: two crews of two, a teacher and two traders come from the exchange; the count of people is the same', `${D.free()} free of ${free0}`);
    check(D.shop.s.people.filter(p => p.state === 'town').length === 7 && ['shuttle', 'school', 'market'].every(j => D.shop.s.people.some(p => p.job === j)), 'town: they are on the books of the town under their posts, not in the shop');
    D.setShCrews(0); D.setTeachers(0); D.setStalls(0);
    check(D.free() === free0 && D.shop.total() === total && !D.shop.s.people.some(p => p.state === 'town'), 'town: with the posts closed all of them are back at the exchange');
    const D2 = createDistrict(7); D2.setPost('mayor');
    D2.setShCrews(3); D2.setStalls(3); D2.setTeachers(3);
    check(D2.free() === 0 && D2.setMedics(3) === false && D2.d.clinic.medics === 1 && D2.setShCrews(0) && D2.free() === 6 && D2.setMedics(3) && D2.d.clinic.medics === 3 && D2.free() === 4, 'town: with the exchange empty no post can be staffed: nobody is invented; a crew sent home frees people for the medics', `${D2.free()} free`);
    const D3 = createDistrict(7);
    check(D3.setShCrews(1) === false && D3.setLever('cap', 0) === false && D3.setLever('levy', 15) === false && D3.d.works.crews === 0 && D3.d.levy === 0, 'town: the levers of the town are the mayor\'s: the shop manager cannot pull them');
  }
  // T2. Left alone, the town changes nothing: the old week stands, the books are the old ones.
  {
    const w = townWeek(7);
    check(w.bad.length === 0 && w.d.works.built === 0 && w.d.mod.toWorks === 0 && w.d.cap === 4 && w.d.levy === 0 && w.d.feed === 0, 'town: with the levers untouched the shuttle works is silent and nothing in the old week moves', w.bad[0] || '');
    check(w.d.budget === 6000 + sumBooks(w.d) && Object.keys(w.books).every(k => ['gov', 'dock', 'shop', 'pay', 'medics', 'wages', 'levy', 'fleet', 'bonus'].includes(k)), 'town: every credit of the budget has a name: the budget is 6000 and the sum of the books', Object.entries(w.books).map(([k, v]) => k + ' ' + v).join(', '));
    check(w.d.budget > 0 && w.D.shop.s.quits === 0 && w.d.goal.state === 'done', 'town: by default the settlement does not collapse in 7 days', `budget ${w.d.budget}, goal ${w.d.goal.state}`);
  }
  // T3. The shuttle works: modules go from the shop to it, it fits them, the fleet takes the shuttle and pays the town.
  const run3 = townWeek(8, {shcrews: 2, feed: 12});
  {
    const d = run3.d, W = d.works;
    check(run3.bad.length === 0, 'shuttle works: every hour the modules add up: made = to the fleet + at the gate + on the pallet + on the road + in the store + in the hull + in the finished (whole numbers)', run3.bad[0] || JSON.stringify(run3.D.ledger()));
    check(W.built >= 4 && W.hauled >= 12 && d.mod.toWorks >= W.built * SH && Number.isInteger(W.inHull) && Number.isInteger(W.store), 'shuttle works: two crews build a shuttle a day, the modules came by the hauler in whole trips', `built ${W.built}, taken ${W.taken}, hauled ${W.hauled}, to the works ${d.mod.toWorks}`);
    check(W.taken >= 3 && d.books.fleet === W.taken * 1200 && W.taken <= W.built, 'shuttle works: the fleet takes a finished shuttle and pays 1200 credits for each: a named source', `fleet ${d.books.fleet} for ${W.taken}`);
    check(d.books.wages < 0 && d.books.wages === -(d.days.reduce((a, x) => a + x.wages, 0)) && d.budget === 6000 + sumBooks(d), 'shuttle works: the crews are paid every day from the budget (the book «зарплата»); the budget is the sum of the books', `wages ${d.books.wages}, budget ${d.budget}`);
    check(d.days.at(-1).shipped < good7.shipped[6], 'shuttle works: modules to the works are modules the dock does not carry to the fleet: the goal of the governor pays for it', `shipped ${d.days.map(x => x.shipped).join(' ')}`);
    const t = townWeek(2, {shcrews: 1, feed: 6}).D, pct = [];
    const t2 = createDistrict(7); t2.setPost('mayor'); t2.setShCrews(1); t2.setFeed(6);
    let was = -1, mono = true;
    for (let h = 0; h < 60; h++) { t2.advance(1); const p = t2.worksPct(); if (t2.d.works.inHull > 0 && p < was - 1e-9 && t2.d.works.built === 0) mono = false; was = p; pct.push(p); }
    check(mono && Math.max(...pct) > 0.1 && Math.max(...pct) <= 1, 'shuttle works: the percent of the shuttle in work grows with the modules fitted', pct.filter((_, i) => i % 8 === 0).map(x => Math.round(x * 100)).join(' '));
    check(t.d.works.crews === 1 && t.worksNeed() === 6 && run3.D.worksNeed() === 12, 'shuttle works: a crew fits 6 modules a day: what the crews need is what the lever should give', `${run3.D.worksNeed()} for two crews`);
    const idle = townWeek(4, {shcrews: 2, feed: 0}).d.works;
    check(idle.built === 0 && idle.starveH > 0, 'shuttle works: the crews wait for modules when the lever gives none (and are paid)', `waited ${Math.round(idle.starveH)} h`);
  }
  // T4. Policies: the cap on overtime from above, the levy on wages.
  {
    const D = createDistrict(7); D.setPost('mayor');
    D.shop.setOver(4);
    check(D.shop.s.over === 4, 'cap: with no cap (to 4 h) the manager sets 4 hours of overtime');
    D.setCap(2);
    check(D.shop.s.over === 2 && D.shop.s.overMax === 2, 'cap: a cap of 2 h cuts the manager\'s lever down at once', `over ${D.shop.s.over}`);
    D.shop.setOver(4);
    check(D.shop.s.over === 2, 'cap: and the manager cannot raise it over the cap again');
    D.setCap(0);
    check(D.shop.s.over === 0 && D.d.rule8 === true && D.shop.s.overMax === 0, 'cap: «нет» is the old rule of eight hours');
    D.setCap(4);
    D.shop.setOver(4);
    check(D.shop.s.over === 4 && D.d.rule8 === false, 'cap: and lifted it lets the lever go up again');
    const a = townWeek(5, {stalls: 0, levy: 0, shcrews: 1, feed: 6}), b = townWeek(5, {levy: 15, shcrews: 1, feed: 6});
    check((a.books.levy || 0) === 0 && b.books.levy > 0, 'levy: a levy of 15 % brings money to the budget, a named source «налог», and none without it', `${a.books.levy || 0} vs ${b.books.levy}`);
    const wagesPaid = b.D.shop.s.days.reduce((x, s) => x + s.wages, 0) + b.d.days.reduce((x, s) => x + s.wages, 0);
    check(Math.abs(b.books.levy - Math.round(wagesPaid * 0.15)) <= b.d.days.length * 2 + 15, 'levy: it is a share of the wages paid in the shop and in the town', `${b.books.levy} of ${wagesPaid}`);
    check(b.D.avg('mood') > a.D.avg('mood') + 0.04, 'levy: and the people are more discontent for it', `${b.D.avg('mood').toFixed(2)} vs ${a.D.avg('mood').toFixed(2)}`);
  }
  // T5. The services give what they cost money for.
  {
    const base0 = townWeek(6, {}), st = townWeek(6, {stalls: 3}), te = townWeek(6, {teachers: 2});
    check(st.D.avg('mood') < base0.D.avg('mood') - 0.02 && st.books.wages < 0, 'market: stalls let the discontent fall faster off shift, for 50 credits a day each', `${st.D.avg('mood').toFixed(2)} vs ${base0.D.avg('mood').toFixed(2)}, wages ${st.books.wages}`);
    check(te.D.shop.s.learnK > 1 && te.D.shop.s.trainK > 0 && te.books.wages < 0, 'school: teachers speed the newcomers\' learning and send them stronger, for 70 credits a day each', `learn ×${te.D.shop.s.learnK.toFixed(1)}, strength +${te.D.shop.s.trainK}`);
    const newAvg = D => { const a = D.shop.s.people.filter(p => p.isNew && p.state === 'staff'); return a.length ? a.reduce((x, p) => x + p.skill, 0) / a.length : null; };
    const push = (lv) => townWeek(7, lv, {on: D => { if (D.shop.s.over !== 4) D.shop.setOver(4); }});
    const p0 = push({}), p1 = push({teachers: 3});
    const n0 = newAvg(p0.D), n1 = newAvg(p1.D);
    check(n0 === null || n1 === null || n1 >= n0, 'school: the newcomers of a shop with teachers are not behind those of a shop without', `${n1 && n1.toFixed(2)} vs ${n0 && n0.toFixed(2)}`);
    const m = townWeek(3, {stalls: 2});
    check(m.books.wages === -m.d.days.reduce((a, x) => a + x.wages, 0) && m.d.days.every(x => x.wages === 100), 'market: two stalls cost 100 a day from the budget, every day', m.d.days.map(x => x.wages).join(' '));
  }
  // T6. The new cards: each asks for a real decision with a real consequence.
  {
    const r = townWeek(8, {}, {cards: {shuttle: 'open'}});
    check(r.seen.has('shuttle') && r.d.works.crews === 1 && r.d.feed === 6 && r.d.works.built >= 1, 'card: the fleet asks for shuttles: «Открыть цех челноков» opens a crew with 6 modules a day, and a shuttle is built', `crews ${r.d.works.crews}, built ${r.d.works.built}`);
    const n = townWeek(5, {}, {cards: {shuttle: 'later'}});
    check(n.seen.has('shuttle') && n.d.works.crews === 0 && n.d.works.built === 0, 'card: «Не сейчас» keeps the works shut');
    const ask = townWeek(7, {shcrews: 2, feed: 6}, {cards: {modask: 'feed'}});
    check(ask.seen.has('modask') && ask.d.feed === 12, 'card: the works short of modules asks for them: «12 модулей в сутки» sets the lever', `feed ${ask.d.feed}`);
    const ask2 = townWeek(7, {shcrews: 2, feed: 6}, {cards: {modask: 'wait'}});
    check(ask2.seen.has('modask') && ask2.d.feed === 6, 'card: and «Оставить» leaves the lever where it was');
    const school = townWeek(14, {}, {cards: {teacher: 'hire'}, on: (D, h) => { if (h === 24 * 3) D.shop.s.people.filter(p => p.state === 'staff').slice(0, 4).forEach(p => { p.isNew = true; }); }});
    check(school.seen.has('teacher') && school.d.school.teachers >= 1 && school.D.shop.s.learnK > 1, 'card: the school asks for a teacher when the shop has newcomers: «Взять» takes one from the exchange', `teachers ${school.d.school.teachers}`);
    const lo = townWeek(8, {levy: 10, stalls: 1}, {cards: {levy: 'lower'}});
    check(lo.seen.has('levy') && lo.d.levy === 5, 'card: the traders ask for a lower levy: «Снизить» takes it down a notch (10 → 5)', `levy ${lo.d.levy}`);
    const ho = townWeek(8, {levy: 10, stalls: 1}, {cards: {levy: 'hold'}});
    check(ho.seen.has('levy') && ho.d.levy === 10 && ho.D.shop.s.restK === 1, 'card: «Оставить» keeps the levy, and the traders stop helping for three days: the stalls give no rest', `rest ×${ho.D.shop.s.restK}, boycott to day ${ho.d.market.boycott}`);
    let bonusAt = null;
    const ru = townWeek(10, {shcrews: 1, feed: 6}, {cards: {rush: 'rush'}, on: D => { if (D.d.bonus && !bonusAt) bonusAt = JSON.stringify(D.d.bonus); }});
    check(ru.seen.has('rush') && bonusAt && ru.d.feed === 24, 'card: the governor wants a shuttle sooner: «Все модули цеху» gives the works the whole 24 a day and promises a bonus', `${bonusAt}`);
    check(ru.books.bonus === undefined || (ru.books.bonus > 0 && ru.books.bonus % 1500 === 0), 'card: the bonus comes from the governor (a named source) and only for a shuttle in time', `bonus ${ru.books.bonus}`);
    const re = townWeek(10, {shcrews: 1, feed: 6}, {cards: {rush: 'refuse'}});
    check(re.seen.has('rush') && re.d.feed === 6 && !re.d.bonus && !re.books.bonus, 'card: «Отказать» changes nothing and brings no bonus');
    const townCards = [r, ask, school, lo, ru].flatMap(x => [...x.cardsAll.values()]).filter(c => ['shuttle', 'modask', 'teacher', 'levy', 'rush'].includes(c.kind));
    check(new Set(townCards.map(c => c.kind)).size === 5 && townCards.every(c => c.title && c.text && c.from && c.options.length === 2 && c.options.every(o => o.key && o.label && o.pros && o.cons)), 'card: five new kinds of card, each in the old format: who asks, a title, a text, two choices each with a plus and a minus', [...new Set(townCards.map(c => c.kind))].join(','));
  }
  // T7. The mayor the player does not see runs the same levers by a simple rule.
  {
    const D = createDistrict(7);   // the player is the shop manager
    D.shop.decide('goal', 'hire');
    D.shop.setPace(1.3); D.shop.setOver(4);   // the shop makes more than the dock carries: modules lie at the gate
    const lev = [];
    for (let h = 0; h < 24 * 10; h++) { D.advance(1); if (h % 24 === 0) lev.push(`${D.d.works.crews}/${D.d.feed}/${D.d.school.teachers}/${D.d.market.stalls}/${D.d.cap}/${D.d.levy}`); const L = D.ledger(); if (L.sum !== L.good) { lev.push('LEDGER ' + JSON.stringify(L)); break; } }
    check(D.d.works.crews >= 1 && D.d.feed > 0 && D.d.mod.toWorks > 0, 'unseen mayor: when modules pile up at the gate and the budget is full he opens the shuttle works and feeds it', `crews/feed/teachers/stalls/cap/levy by day: ${lev.join(' ')}`);
    check(!lev.some(x => x.startsWith('LEDGER')) && D.d.budget > 0 && D.d.budget === 6000 + sumBooks(D.d), 'unseen mayor: the modules add up, and the budget is the sum of the books', `budget ${D.d.budget}`);
    check(D.shop.s.quits >= 2 && D.d.cap < 4 && D.shop.s.over <= D.d.cap, 'unseen mayor: when the shop manager wears people out (they quit) he puts a cap on overtime, and the manager\'s lever comes down under it', `quits ${D.shop.s.quits}, cap ${D.d.cap}, over ${D.shop.s.over}`);
    check((D.d.books.fleet || 0) === D.d.works.taken * 1200, 'unseen mayor: whatever the works builds, the fleet pays for it: a named source', `fleet ${D.d.books.fleet || 0} for ${D.d.works.taken}`);
  }

  // ---------- in the world ----------
  page = open('?speed=1&post=mayor'); A = page.api; tick(3);
  const TS = A.T, LD = TS.LAND, WK = A.district.d.works;
  const inLand = b => b.x1 >= 70 && b.x2 <= 180 && b.z1 >= -44 && b.z2 <= 74;
  const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.z1 < b.z2 && a.z2 > b.z1;
  const box3 = o => new REAL.Box3().setFromObject(o);
  check([LD.hall, LD.pad, LD.school, LD.yard, LD.market, LD.row].every(inLand), 'town world: the three buildings, the pad and the yards stand inside x 70..180, z −44..74', JSON.stringify(LD.hall));
  check(Object.values(A.S.B).every(b => !b.x1 || ![LD.hall, LD.school, LD.market].some(t => overlap(b, t))), 'town world: none of the three stands on the footprint of an old building');
  {
    const sensible = TS.pick.filter(o => o.visible && !['pallet', 'hauler', 'store'].includes(o.userData.what));
    // (since the hull shop, 16.12.2026: east of the fence at x 180.5 there is the strip of its rail, to x 190. Only the gantry
    // over the rail may reach into it, and only the train may be on it; the train runs the rail from far off, so its z is free)
    const out = sensible.filter(o => {
      const b = box3(o), w = o.userData.what;
      if (w === 'hs_train') return b.min.x < 180.5 || b.max.x > 190;
      return b.min.x < 69.5 || b.max.x > (w === 'hs_gantry' ? 190 : 180.5) || b.min.z < -44 || b.max.z > 74;
    });
    check(out.length === 0, 'town world: the shuttles, the people and the stalls are inside the same land; the gantry and the train of the hull shop keep to the strip of the rail', out.map(o => o.userData.what).join(','));
  }
  const names = p => p.canvas.getContext('2d').texts.join(' | ');
  check(/ЦЕХ ЧЕЛНОКОВ/.test(names(TS.panels.works)) && /УЧЕБНЫЙ ЦЕНТР/.test(names(TS.panels.school)) && /ТОРГОВЫЙ РЯД/.test(names(TS.panels.market)), 'town world: each building has a board on its wall with the live numbers', names(TS.panels.works).slice(0, 140));
  A.district.setShCrews(2); A.district.setFeed(12); A.district.setTeachers(1); A.district.setStalls(3); A.district.setLevy(5);
  A.district.advance(1); tick(40);
  check(/бригад 2/.test(names(TS.panels.works)) && /нужно 12/.test(names(TS.panels.works)) && /преподавателей 1/.test(names(TS.panels.school)) && /лотков 3/.test(names(TS.panels.market)) && /налог на зарплату 5 %/.test(names(TS.panels.market)), 'town world: the boards follow the model: crews, modules needed and given, teachers, stalls, the levy', names(TS.panels.works).slice(0, 200));
  // the hauler really drives from the gate to the receiving door of the works and back, at the pace of the model clock
  {
    const A0 = A.district;
    let steps = [], prev = null, far = 0, loadedSeen = false, emptyBack = false, last = null;
    for (let i = 0; i < 60 * 3600 && !(far > 95 && last && last.x < 31); i++) {
      A.district.advance(0.02); tick(1);
      const p = TS.hauler.position;
      if (prev) steps.push(Math.hypot(p.x - prev.x, p.z - prev.z));
      prev = {x: p.x, z: p.z}; far = Math.max(far, p.x); last = prev;
      if (WK.trip && !WK.trip.in && TS.hauler.children.some(c => c.visible && Math.abs(c.scale.x - 1.1) < 1e-9)) loadedSeen = true;
      if (WK.trip && WK.trip.in && far > 95) emptyBack = true;
      if (i > 60 * 3500) break;
    }
    check(far > 95 && far < 110, 'hauler: it drives the modules from the gate of the shop along the road to the lane by the hall of the works', `as far as x ${far.toFixed(0)} m`);
    // a step here is 0.02 h of the model and one frame; the hauler stands the last twentieth of the way out at the door, so its speed is
    // the road over 0.95 of the trip. (Until 16.12.2026 the road was 73 m and the bound a flat 1.2 m; it is 109 m now, so the bound follows the speed.)
    const perStep = TS.hauled().roadLen / HAUL_H / 0.95 * (0.02 + 1 / 360) + 0.01;
    check(Math.max(...steps) <= perStep && loadedSeen && emptyBack, 'hauler: it goes there loaded and comes back without the modules, never further in a step than its speed allows (no teleport)', `longest step ${Math.max(...steps).toFixed(2)} m of ${perStep.toFixed(2)} m, ${steps.length} steps`);
  }
  // the crates: the pallet by the gate shows the queue, the store of the works shows its count, the hauler its load
  {
    A.district.advance(0.1); tick(3);
    const shown = (list) => list.filter(m => m.visible).length;
    check(shown(TS.palletCrates) === Math.min(24, WK.queue) && shown(TS.storeCrates) === WK.store, 'hauler: the pallet by the gate and the store of the works show as many crates as the model has', `pallet ${shown(TS.palletCrates)}/${WK.queue}, store ${shown(TS.storeCrates)}/${WK.store}`);
  }
  // the slip and the pad: the hull grows by stages with its percent, a finished shuttle waits for the fleet and is taken
  {
    page = open('?speed=1&post=mayor'); A = page.api; tick(3);
    const TS2 = A.T, d2 = A.district, W2 = d2.d.works;
    d2.setShCrews(2); d2.setFeed(12);
    const vis = h => h.parts.filter(p => p.m.visible).length;
    const stages = [];
    let sawTow = false, sawReady = false, sawLift = false, readyUntil = null, gone = false;
    const hadReady = () => TS2.hulls.some(h => h.state === 'ready');
    for (let i = 0; i < 24 * 4 * 12 && !gone; i++) {
      d2.advance(0.25); tick(4);
      const w = TS2.pad().work;
      if (w.state === 'work') stages.push([Math.round(d2.worksPct() * 100), vis(w)]);
      if (TS2.hulls.some(h => h.state === 'tow')) sawTow = true;
      if (hadReady()) sawReady = true;
      if (TS2.hulls.some(h => h.state === 'lift')) { sawLift = true; if (readyUntil === null) readyUntil = d2.shop.s.t; }
      if (sawLift && !TS2.hulls.some(h => h.state === 'lift' || h.state === 'ready')) gone = true;
    }
    const lo = stages.filter(s => s[0] < 20).map(s => s[1]), hi = stages.filter(s => s[0] > 80).map(s => s[1]);
    check(lo.length && hi.length && Math.max(...lo) < Math.min(...hi) && stages.every((s, i) => i === 0 || s[0] < stages[i - 1][0] || s[1] >= stages[i - 1][1]), 'pad: the hull in work grows with its percent: the hull from the hull shop first, the wings, the tail and the cabin last', `parts ${Math.min(...lo)}..${Math.max(...lo)} at <20 %, ${Math.min(...hi)}..${Math.max(...hi)} at >80 %`);
    check(sawTow && sawReady && sawLift && gone, 'pad: a finished shuttle is towed to its berth, stands there until the fleet takes it, and then lifts off and is gone', `${sawTow} ${sawReady} ${sawLift} ${gone}`);
    check(W2.taken >= 1 && readyUntil !== null && Math.floor(readyUntil % 24) === 18, 'pad: the fleet takes it at 18:00 (and not before): it lifts off then', `taken at ${readyUntil && readyUntil.toFixed(1)} h`);
    // the eyes read the slip (since 16.12.2026 the hull in work stands inside the hall; the checks of the hall are in manager-check-inside.mjs)
    A.goPlace('slip'); tick(3);
    const hullAt = TS2.pad().work.g.position;
    aimAt(new REAL.Vector3(hullAt.x - 2.4, 0.5, hullAt.z));
    check(/Стапель: челнок № \d+, этап «[^»]+», \d+ %/.test(A.label || ''), 'pad: the eyes find the hull on the slip and the visor reads the percent', A.label || '');
  }
  // the levers: on the console by the table and in the visor, the same notches
  {
    page = open('?speed=1&post=mayor'); A = page.api; tick(3);
    const dI = A.district, d3 = dI.d;
    const aimOnPanel = (p, z) => {
      const {width, height} = p.mesh.geometry.parameters;
      p.mesh.updateWorldMatrix(true, false);
      aimAt(p.mesh.localToWorld(new REAL.Vector3(((z.x + z.w / 2) / p.W - 0.5) * width, (0.5 - (z.y + z.h / 2) / p.H) * height, 0)));
    };
    const lv = (k, v) => A.leverZones().find(z => z.lever === k && Math.abs(z.v - v) < 1e-6);
    check(['crews', 'medics', 'feed', 'shcrews', 'teachers', 'stalls', 'cap', 'levy'].every(k => A.leverZones().some(z => z.lever === k)), 'town levers: the mayor\'s console has the dock, the medics, the shuttle works, the school, the stalls, the cap on overtime and the levy', [...new Set(A.leverZones().map(z => z.lever))].join(','));
    for (const [k, v] of [['shcrews', 2], ['feed', 12], ['teachers', 1], ['stalls', 2], ['cap', 2], ['levy', 10]]) {
      aimOnPanel(A.leverPanel, lv(k, v));
      check(A.gazeHit && A.gazeHit.kind === 'lever', `town levers: the eyes find the notch ${k} ${v} on the console`, A.label || '');
      press('KeyE');
    }
    check(d3.works.crews === 2 && d3.feed === 12 && d3.school.teachers === 1 && d3.market.stalls === 2 && d3.cap === 2 && d3.levy === 10, 'town levers: E sets them: two crews, 12 modules, a teacher, two stalls, a cap of 2 h, a levy of 10 %', `${d3.works.crews}/${d3.feed}/${d3.school.teachers}/${d3.market.stalls}/${d3.cap}/${d3.levy}`);
    A.shop.setOver(4);
    check(A.shop.s.over <= 2, 'town levers: and the cap holds the shop manager\'s overtime from above');
    press('KeyV'); toLive(); chooseTab('district');
    const inView = A.zones().filter(z => z.lever).map(z => z.lever);
    check(['feed', 'shcrews', 'teachers', 'stalls', 'cap', 'levy'].every(k => inView.includes(k)), 'town levers: the same levers are in the visor on the tab «Поселение»', [...new Set(inView)].join(','));
    for (const [k, v] of [['feed', 18], ['stalls', 1], ['levy', 5], ['cap', 4]]) {
      const z = A.zones().find(q => q.lever === k && Math.abs(q.v - v) < 1e-6);
      eyesOn(z); A.look(0, 0); press('KeyE');
    }
    check(d3.feed === 18 && d3.market.stalls === 1 && d3.levy === 5 && d3.cap === 4, 'town levers: the eyes point and E sets them in the visor too', `${d3.feed}/${d3.market.stalls}/${d3.levy}/${d3.cap}`);
    const all = A.visor.sv.canvas.getContext('2d').texts.join(' | ');
    check(/Цех челноков/.test(all) && /Учебный центр/.test(all) && /Торговый ряд/.test(all) && /деньги с начала/.test(all), 'town levers: the tab also shows the three new nodes of the settlement and where the money came from');
    press('KeyV');
  }
}
// ---------- the economy of the settlement: resources and the policies of the posts (Миша, 17.12.2026: «больше менеджмента
// ресурсов и политик для руководящих позиций», «за прототип ресурсов бери Стелларис и Цивилизацию»; a proposal) ----------
// colony-model.mjs. Energy, provisions and influence are whole and each unit has a name; with nothing touched the shop does not
// feel the economy; each post has its own policies; a shortage starts at an empty store and the posts choose who pays for it.
{
  const mayorD = (o = {}) => {
    const D = createDistrict(o.seed || 7);
    D.setPost('mayor');
    D.decide(D.openCards().find(c => c.kind === 'chair').id, 'p' + D.cand.find(c => c.style === 'smart').id);
    D.decide('gov', 'both');
    return D;
  };
  const answer = D => { for (const c of D.openCards()) if (c.kind !== 'strike') D.decide(c.id, c.kind === 'payask' ? 'give' : c.options[0].key); };
  const atRest = S => S.workK === 1 && S.injK === 1 && S.weakK === 1 && S.scrapK === 1 && S.fatK === 1 && S.moodH === 0 && S.fatRest === 1 && S.restX === 1;
  const ledgers = D => ['energy', 'food', 'inf'].every(k => D.colony.ledgerOf(k).ok) && Object.values(D.d.books).reduce((a, b) => a + b, 0) === D.d.budget - D.d.budget0;
  const hourOf = D => Math.round(D.shop.s.t) % 24;
  // E1. Untouched, nothing moves: the hooks of the shop stay at rest, nothing runs short, no credit moves through the new books
  {
    const D = mayorD(), C = D.colony.C;
    let rest = true, band = true, led = true, lo = 100, hi = 0;
    for (let h = 0; h < 24 * 7; h++) {
      D.advance(1); answer(D);
      rest = rest && atRest(D.shop.s) && D.d.powerK === 1;
      band = band && C.stab >= STAB.low && C.stab < STAB.high && !C.hungry && !C.short && !C.cold;
      led = led && ledgers(D); lo = Math.min(lo, C.stab); hi = Math.max(hi, C.stab);
    }
    check(rest, 'economy: with nothing touched every hook of the shop stays at rest for a week: the shop and the district run as before');
    check(band, 'economy: and nothing runs short: no hunger, no cut of power, stability between 25 and 70', `stability ${lo}..${hi}`);
    check(led, 'economy: energy (whole kWh), provisions and influence are whole, the start and the named books give the stock every hour; so do the credits');
    check(!['food', 'energy', 'grid', 'edicts', 'build'].some(k => k in D.d.books) && D.colony.C.res.inf.stock === 5 + 7 - (D.d.goal.state === 'failed' ? 2 : 0) + (D.d.goal.state === 'done' ? 3 : 0),
      'economy: no credit went through the new books; influence grew by a point a day in office (and the goal of day 7 counted)', `inf ${D.colony.C.res.inf.stock}, goal ${D.d.goal.state}`);
  }
  // E2. The sun by day, the batteries by night
  {
    const D = mayorD(), R = D.colony.C.res.energy;
    D.advance(24);   // 06:00 of day 2
    let night = 0, day = 0, low = {v: Infinity, h: -1};
    for (let h = 0; h < 24; h++) {
      const s0 = R.books.solar || 0;
      D.advance(1); answer(D);
      const got = (R.books.solar || 0) - s0, at = (hourOf(D) + 23) % 24;   // the hour just lived, by its start
      if (at >= 20 || at < 6) night += got; else if (at >= 10 && at < 16) day += got;
      if (R.stock < low.v) low = {v: R.stock, h: hourOf(D)};
    }
    check(night === 0 && day > 20000, 'energy: the solar rows give nothing from 20:00 to 06:00 and most of the day around noon', `night ${night} kWh, 10–16 h ${day} kWh`);
    check(low.h >= 3 && low.h <= 9 && low.v > 0, 'energy: the batteries carry the night: they are lowest about dawn, and not empty', `lowest ${low.v} kWh at ${low.h}:00`);
  }
  // E3. A shortage: the batteries sold at 20:00 three evenings running; the mayor's policy says who is cut at night
  {
    const night = pol => {
      const D = mayorD(), C = D.colony.C, S = D.shop.s;
      D.setPolicy('power', pol);
      let sold = 0, minK = 1, minW = 1, coldAm = 0, led = true, stabCold = 100;
      for (let h = 0; h < 72; h++) {
        D.advance(1); answer(D);
        if (hourOf(D) === 20) while (D.trade('energy', -1)) sold++;
        minK = Math.min(minK, C.powerK); minW = Math.min(minW, S.workK);
        if (C.cold) { coldAm = Math.min(coldAm, D.colony.amenities().parts.cold); stabCold = Math.min(stabCold, C.stab); }
        led = led && ledgers(D);
      }
      return {D, C, sold, minK, minW, coldAm, led, stabCold};
    };
    const a = night('homes'), b = night('shops'), c = night('buy');
    check(a.sold >= 3 && a.D.d.books.energy > 0 && a.led && b.led && c.led, 'energy: the deputy or the mayor sells the batteries to the market of the fleet for credits; every kWh and credit has its book', `${a.sold} lots, +${a.D.d.books.energy} кр`);
    check(a.C.shortH > 4 && a.minK < 0.5 && a.minW < 0.5 && a.C.coldH === 0, 'energy: «Жильё первым»: at night the flats keep their power and the shops get what is left: the hands slow down', `${a.C.shortH} h short, power ${a.minK.toFixed(2)}`);
    check(b.C.coldH > 4 && b.minK > 0.9 && b.coldAm === AMEN.cold && b.stabCold < a.C.stab, 'energy: «Цеха первыми»: the shops keep theirs, the flats are cold: amenities −4 and stability lower', `${b.C.coldH} h cold, stability ${b.stabCold}`);
    check(c.C.shortH === 0 && c.C.coldH === 0 && c.C.gridKWh > 0 && c.D.d.books.grid < 0 && c.C.res.energy.books.grid === c.C.gridKWh,
      'energy: «Докупать у флота»: nobody is cut; the budget pays the grid of the fleet for every missing kWh', `${c.C.gridKWh} kWh for ${-c.D.d.books.grid} кр`);
    // the page steps a frame at a time, a few kWh a frame: the night of «Жильё первым» in frames is the same night
    {
      const D = mayorD(), C = D.colony.C;
      while (D.shop.s.t < 20.5) { D.advance(Math.min(1, 20.5 - D.shop.s.t)); answer(D); if (hourOf(D) === 20) while (D.trade('energy', -1)); }
      const t0 = D.shop.s.t;
      let lo = 1, hi = 0, cold = 0, steps = 0;
      for (let i = 0; i < 7200 * 3; i++) {
        D.advance(1 / 7200);
        if (C.cold) cold++;
        if (C.short && i > 7200 * 2) { steps++; lo = Math.min(lo, C.powerK); hi = Math.max(hi, C.powerK); }
      }
      const said = D.d.log.filter(m => m.t > t0 && /Энерги/.test(m.text)).map(m => m.text);
      check(steps > 0 && cold === 0 && hi - lo < 0.01 && said.length === 1 && ledgers(D),
        'energy: in frames of the page (1/7200 h) the night is the same: the flats keep their power, the shops a steady share, one message', `shops ${lo.toFixed(2)}..${hi.toFixed(2)}, ${said.length} message(s), ${cold} cold frames`);
    }
  }
  // E4. Provisions: three meals at 08, 14 and 20; rich rations eat the store; an empty store is hunger; what is bought comes by the train at 07:00
  {
    const D = mayorD(), C = D.colony.C, F = C.res.food, S = D.shop.s;
    D.setPolicy('ration', 'rich');
    const at = [];
    for (let h = 0; h < 24; h++) { const m0 = F.books.meals || 0; D.advance(1); answer(D); if ((F.books.meals || 0) !== m0) at.push(hourOf(D)); }   // (a meal is eaten as the clock reaches its hour)
    at.sort((a, b) => a - b);
    check(JSON.stringify(at) === JSON.stringify(MEALS), 'provisions: the settlement eats three times a day, at 08, 14 and 20', at.join(', '));
    check(-F.books.meals === Math.round(D.colony.residents() * 1.25) * 3, 'provisions: «Усиленный» паёк: a ration and a quarter for every resident at every meal', `${-F.books.meals}`);
    while (D.trade('food', -1));
    const left = F.stock, mood0 = S.people.filter(p => p.state === 'staff').reduce((a, p) => a + p.mood, 0);
    while ((hourOf(D) + 24 - 8) % 24 !== 23) { D.advance(1); answer(D); }   // to 07:00, the meals of the day eaten
    D.advance(2); answer(D);   // the meal of 08:00
    const mood1 = S.people.filter(p => p.state === 'staff').reduce((a, p) => a + p.mood, 0);
    check(left < MARKET.food.lot && C.hungry && C.hungerMeals > 0 && S.moodH >= 0.01 && F.stock === 0, 'provisions: sold to the last lot, the store runs empty: the settlement goes hungry and discontent climbs', `left ${left}, meals short ${C.hungerMeals}`);
    check(C.stab < STAB.base && mood1 > mood0, 'provisions: hunger takes stability down', `stability ${C.stab}`);
    D.trade('food', 1); D.trade('food', 1); D.trade('food', 1); D.trade('food', 1);
    const s0 = F.stock;
    while (hourOf(D) !== 6) { D.advance(1); answer(D); }
    const before = F.stock;
    D.advance(1.5); answer(D);
    check(C.inbound === 0 && before <= s0 + 1000 && (F.books.market || 0) === 400 && ledgers(D), 'provisions: what the deputy buys comes by the train at 07:00, not before', `market ${F.books.market}`);
  }
  // E5. The market of the fleet: a lot bought moves the price up a step, a lot sold down; the fleet's share; the price creeps back by day
  {
    const D = mayorD(), C = D.colony.C;
    const p0 = C.price.food; D.trade('food', 1); D.trade('food', 1); const p1 = C.price.food;
    const buy = Math.round(MARKET.food.lot * p1 * (1 + FEE)), sell = Math.round(MARKET.food.lot * p1 * (1 - FEE));
    D.advance(24); answer(D);   // through the turn of the day at 06:00
    const p2 = C.price.food;
    check(p1 > p0 && buy > sell && Math.abs((p2 - MARKET.food.base) - (p1 - MARKET.food.base) * (1 - DRIFT)) < 1e-9, 'market: two lots bought push the price up; the fleet buys cheaper than it sells; a day takes the price a quarter of the way back',
      `${p0} → ${p1.toFixed(3)} → ${p2.toFixed(3)}`);
  }
  // E6. Each post its own: the shop manager the rules of the shop; the deputy the edicts of the nodes and the market; the mayor the policies, his edict, the projects
  {
    const S1 = createDistrict(7);   // the player runs the shop
    check(S1.setPolicy('pay', 'piece') && !S1.setPolicy('ration', 'lean') && !S1.trade('food', 1) && !S1.edict('fest') && !S1.build('battery'),
      'posts: the shop manager sets the rules of his shop, and only them');
    const M = mayorD();
    check(!M.setPolicy('safety', 'strict') && M.setPolicy('settle', 'open') && M.edict('storm') && M.trade('energy', -1) && M.build('battery'),
      'posts: the mayor does not set the rules of the shop; he sets the policies of the settlement, his edict, trades and builds');
    const Dp = createDistrict(7);
    Dp.setPost('worker'); Dp.promote('shop'); Dp.promote('deputy');
    check(Dp.d.post === 'deputy' && Dp.edict('fest') && Dp.trade('food', 1) && !Dp.setPolicy('ration', 'rich') && !Dp.edict('storm') && !Dp.build('hab'),
      'posts: the deputy gives the edicts of the nodes and trades; the policies, the mayor\'s edict and the projects stay the mayor\'s', Dp.d.post);
  }
  // E7. A policy changed holds: the shop's a day; the mayor's two days, early for influence; a new goal from above frees them
  {
    const S1 = createDistrict(7);
    S1.setPolicy('pay', 'piece');
    const held = !S1.setPolicy('pay', 'quality');
    S1.advance(24);
    check(held && S1.setPolicy('pay', 'quality'), 'policies: a rule of the shop holds for a day, then it can change');
    const M = mayorD(), I = M.colony.C.res.inf;
    M.setPolicy('ration', 'rich');
    const i0 = I.stock, early = M.setPolicy('ration', 'lean'), i1 = I.stock, again = M.setPolicy('ration', 'normal');
    check(early && i0 - i1 === INF_EARLY && !again && M.colony.C.pol.ration === 'lean', 'policies: the mayor\'s holds two days; he may change it early for 3 influence, and not with less', `${i0} → ${i1}`);
    // a new goal from the governor (as a new civic in Civilization) frees the mayor's slots
    while (M.d.goal.state === 'open') { M.advance(1); answer(M); }
    M.setPolicy('power', 'buy');
    const lockedBefore = M.colony.lockedTill('power') != null;
    M.requestGoal(); M.advance(3); answer(M);
    const i2 = I.stock;
    check(lockedBefore && M.colony.lockedTill('power') == null && M.setPolicy('power', 'homes') && I.stock === i2, 'policies: a new goal with its budget frees the mayor\'s slots: a change costs nothing then');
  }
  // E8. The rules of the shop do what they say (the same seed, the same week, one rule apart)
  {
    const twin = (k, v, o = {}) => { const D = createDistrict(7); if (o.pace) D.shop.setPace(o.pace); if (o.over != null) D.shop.setOver(o.over); if (o.order) D.shop.setOrder(o.order); if (k) D.setPolicy(k, v); D.advance(24 * (o.days || 3)); return D.shop.s; };
    const long = {over: 4, order: 54, days: 4};   // (long shifts: tired hands leave hidden faults to count; kits enough not to hold the hands)
    const base = twin(null, null, long), piece = twin('pay', 'piece', long), qual = twin('pay', 'quality', long);
    const sum = (s, k) => s.days.reduce((a, d) => a + d[k], 0);
    check(sum(piece, 'good') > sum(base, 'good') && sum(piece, 'weak') > sum(base, 'weak'), 'shop rules: «Сдельная»: more modules, and more hidden faults', `good ${sum(base, 'good')} → ${sum(piece, 'good')}, hidden ${sum(base, 'weak')} → ${sum(piece, 'weak')}`);
    check(sum(qual, 'weak') < sum(base, 'weak') && sum(qual, 'good') < sum(base, 'good'), 'shop rules: «За качество»: fewer hidden faults, and fewer modules', `good ${sum(qual, 'good')}, hidden ${sum(qual, 'weak')}`);
    const hard = {pace: 1.3, over: 4, days: 7}, n = twin(null, null, hard), st = twin('safety', 'strict', hard), lax = twin('safety', 'lax', hard);
    check(st.injuries < n.injuries && lax.injuries > n.injuries, 'shop rules: «Строгая» охрана труда: fewer injuries; «Ослабленная»: more', `${st.injuries} < ${n.injuries} < ${lax.injuries}`);
  }
  // E9. «Заселение: открытое»: a family comes with the train every day while there are places; one of them for the labour exchange
  {
    const M = mayorD(), C = M.colony.C, S = M.shop.s;
    const n0 = S.people.length, r0 = M.colony.residents();
    M.setPolicy('settle', 'open');
    M.advance(24 * 3); answer(M);
    check(S.people.length === n0 + 3 && M.colony.residents() === r0 + 3 * FAMILY && C.arrived === 3 * FAMILY && S.people.slice(-3).every(p => p.state === 'pool' && p.isNew && !p.known),
      'settling: three trains, three families: residents grow and the labour exchange gets untried people', `${r0} → ${M.colony.residents()}`);
    M.advance(24 * 14); answer(M);
    check(M.colony.residents() <= M.colony.places() && M.colony.places() - M.colony.residents() < FAMILY, 'settling: they come while there are places, and stop', `${M.colony.residents()} of ${M.colony.places()}`);
  }
  // E10. Projects: paid at once, ready after their days
  {
    const M = mayorD(), C = M.colony.C;
    const b0 = M.d.budget;
    M.build('battery'); M.build('hab');
    const paid = b0 - M.d.budget;
    M.advance(25);
    const bat = C.res.energy.cap, pl1 = M.colony.places();
    M.advance(48);
    check(paid === 4000 && M.d.books.build === -4000 && bat === BATTERY + BATTERY_ADD && pl1 === PLACES && M.colony.places() === PLACES + 24,
      'projects: paid at once from the budget; the batteries are ready in a day, the habitat module in three', `${bat} kWh, ${M.colony.places()} places`);
  }
  // E11. A strike: stability under 20 for a day; the mayor who does not give in loses four hours of the shop
  {
    const M = mayorD(), C = M.colony.C, S = M.shop.s;
    M.setPolicy('ration', 'lean'); M.setLever('levy', 15);
    let card = null;
    for (let h = 0; h < 24 * 6 && !card; h++) {
      M.advance(1);
      for (const c of M.openCards()) if (c.kind === 'strike') card = c; else if (c.kind === 'levy') M.decide(c.id, 'keep'); else M.decide(c.id, c.kind === 'payask' ? 'give' : c.options[0].key);
      if (hourOf(M) === 9) while (M.trade('food', -1));   // the store sold every morning: the settlement goes hungry
    }
    check(card && card.options.map(o => o.key).join() === 'talk,fest,hold', 'stability: a day under 20 puts a strike on the mayor\'s stack', card ? `at stability ${C.stab}` : `stability ${C.stab}`);
    if (card) {
      M.decide(card.id, 'hold');
      M.advance(0.25);
      const stood = S.workK === 0;
      M.advance(4);
      check(stood && S.workK > 0, 'stability: «Не уступать»: the assembly shop stands four hours, then works again');
    }
  }
  // E12. In the visor: the tab «ХОЗЯЙСТВО» with the bar of seven resources; the mayor's slots answer his eyes and E, the shop's
  // rules are there to see; the eyes on a resource open its books; the worker sees it all and has nothing to press
  {
    page = open('?speed=1&post=mayor'); A = page.api; tick(3);
    press('KeyV'); toLive(); chooseTab('econ');
    const all = A.visor.sv.canvas.getContext('2d').texts.join(' | ');
    check(A.proj.view === 'econ' && ['Кредиты', 'Энергия', 'Провизия', 'Жильё', 'Удобства', 'Стабильность', 'Влияние'].every(t => all.includes(t)),
      'economy in the visor: the tab «ХОЗЯЙСТВО» opens on the bar of seven resources', A.proj.view);
    const pz = A.zones().filter(z => z.econ === 'policy');
    check(['ration', 'power', 'settle'].every(k => pz.some(z => z.k === k)) && !pz.some(z => z.k === 'pay' || z.k === 'safety') && A.zones().some(z => z.econ === 'edict' && z.k === 'storm') && A.zones().some(z => z.econ === 'build'),
      'economy in the visor: the mayor\'s policies, his edict and the projects answer his eyes; the rules of the shop are there to see, not to press');
    eyesOn(pz.find(z => z.k === 'ration' && z.v === 'rich')); press('KeyE'); tick(3);
    check(A.district.colony.C.pol.ration === 'rich', 'economy in the visor: the eyes on «Усиленный» and E: the ration of the settlement changes');
    eyesOn(A.zones().find(z => z.econ === 'res' && z.k === 'energy')); press('KeyE'); tick(12);
    const t2 = A.visor.sv.canvas.getContext('2d').texts.join(' | ');
    check(t2.includes('ЭНЕРГИЯ · ОТКУДА И КУДА') && t2.includes('Реактор') && t2.includes('Жильё: жизнеобеспечение'), 'economy in the visor: the eyes on a resource open its books: where it came from and where it went');
    press('KeyV');
  }
  {
    page = open('?speed=1&post=worker'); A = page.api; tick(3);
    press('KeyV'); toLive(); chooseTab('econ');
    check(A.proj.view === 'econ' && !A.zones().some(z => z.econ), 'economy in the visor: the worker sees the economy of the settlement and has nothing in it to press');
    press('KeyV');
  }
}
// ---------- the levers, the works, the worker, the way out ----------
// These parts start the body where they need it (`goPlace`, ?place=: bench only), then it goes on its legs.
const aimOn = (p, z) => {   // the middle of a zone of a panel in the world
  const {width, height} = p.mesh.geometry.parameters;
  p.mesh.updateWorldMatrix(true, false);
  aimAt(p.mesh.localToWorld(new REAL.Vector3(((z.x + z.w / 2) / p.W - 0.5) * width, (0.5 - (z.y + z.h / 2) / p.H) * height, 0)));
};
const lever = (k, v) => A.leverZones().find(z => z.lever === k && Math.abs(z.v - v) < 1e-6);
const jog = (...points) => { A.keys.add('ShiftLeft'); walk(...points); A.keys.delete('ShiftLeft'); };

// 18. The console of levers by the table, and the same levers in the visor.
page = open('?speed=1'); A = page.api; tick(3);
{
  const s = A.shop.s;
  aimOn(A.leverPanel, lever('pace', 1.2));
  check(A.gazeHit && A.gazeHit.kind === 'lever', 'levers: from where the manager stands the eyes find a notch of the pace on the console', A.label || '');
  press('KeyE');
  check(s.pace === 1.2, 'levers: E sets the pace of work to 120 %');
  aimOn(A.leverPanel, lever('over', 2)); press('KeyE');
  aimOn(A.leverPanel, lever('order', 36)); press('KeyE');
  check(s.over === 2 && s.order === 36, 'levers: the hours over eight and the daily order of kits are set the same way', `+${s.over} h, ${s.order} kits`);
  check(!A.leverZones().some(z => z.ask), 'levers: while the goal is open there is no new goal to ask for');
  press('KeyV'); toLive(); chooseTab('shop'); tick(3);
  const zv = A.zones().find(z => z.lever === 'pace' && Math.abs(z.v - 1) < 1e-6);
  A.proj.cx = (zv.x + zv.w / 2) / 1600; A.proj.cy = (zv.y + zv.h / 2) / 900; tick(2);
  A.look(0, 0); press('KeyE');
  check(s.pace === 1, 'levers: the same notches are in the strategic view: the eyes point, E sets the pace back to 100 %');
  press('KeyV');
  A.shop.decide('goal', 'hire');
  A.district.advance(6 + 7 * 24 + 1 - s.t); tick(70);
  const ask = A.leverZones().find(z => z.ask);
  check((s.goal.state === 'done' || s.goal.state === 'failed') && !!ask, 'levers: when the day of the goal has come, the console offers to ask the mayor for a new one', `the goal is ${s.goal.state}`);
  const fund = s.fund;
  aimOn(A.leverPanel, ask); press('KeyE');
  check(s.goal.asked != null, 'levers: E sends the request to the mayor', A.note);
  A.district.advance(2.5); tick(3);
  check(s.goal.state === 'open' && s.goal.byDay > 7 && s.fund > fund, 'levers: two hours later there is a new goal with a new budget', `${s.goal.target} a day by day ${s.goal.byDay}, fund ${fund} → ${s.fund}`);

  // 19. On the floor, next to a person: what the manager can do only with his body there.
  A.goPlace('floor'); tick(900);
  const row = () => A.shop.staff().filter(q => q.duty && q.bench >= 0 && q.bench < 4).map(q => ({q, f: A.people.get(q.id)})).filter(({f}) => f && f.state === 'bench' && !f.path.length);
  const goTo = ({f}) => { const g = f.g.position; walk([0, 4], [g.x + 1.4, 4], [g.x + 1.4, g.z - 1.2], [g.x + 0.9, g.z - 0.7]); aimAt(new REAL.Vector3(g.x, 1.2, g.z)); };
  const one = row()[0];
  one.q.known = false;   // the check makes him a stranger to the manager
  goTo(one);
  check(A.gazeHit && A.gazeHit.kind === 'watch', 'floor: next to a person whose strength is not known, the hand offers to stand by and watch', A.label || '');
  press('KeyE');
  check(one.q.known && /постояли рядом/.test(A.note), 'floor: E — the manager stood by, the strength is known at once', A.note);
  const two = row().find(x => x.q.id !== one.q.id);
  two.q.fatigue = 0.7;   // the check wears him out
  goTo(two);
  check(A.gazeHit && A.gazeHit.kind === 'home', 'floor: next to a worn-out person the hand offers to send him home', A.label || '');
  press('KeyE'); tick(2);
  check(two.q.off && !two.q.duty, 'floor: E — he is off till tomorrow and his bench is free', A.note);
}

// 20. The works: kits come in by truck and loader, modules go out by truck to the dock; the cargo ship.
page = open('?speed=1'); A = page.api; tick(3);
{
  const W = A.works.W, S = A.S, s = A.shop.s;
  tick(40);
  check(S.SHIP.state === 'leaving' && S.SHIP.flights === 1, 'dock: at 06:00 the cargo ship leaves, once a day');
  let top = 0, parked = false, lag = false, onRoad = false;
  const until = h => { while (s.t < h) {
    tick(20); top = Math.max(top, S.SHIP.y);
    if (W.supply.state === 'parked') parked = true;
    if (W.pending > 0 && A.works.kits.count === s.stock - W.pending) lag = true;
    if (W.out.state === 'out') onRoad = true;
  } };
  until(13.5);
  check(top > 1000 && S.SHIP.state === 'away' && !S.SHIP.g.visible, 'dock: it rises through the open roof and is gone', `as high as ${Math.round(top)} m`);
  check(parked && W.trips >= 1 && W.pending === 0 && W.supply.left === 0, 'works: the truck with kits came to the plaza, the loader carried them through the cargo gate to the store', `${W.trips} trips of the loader`);
  check(lag && A.works.kits.count === s.stock, 'works: the kits show in the store when the loader has brought them, and then as many as the model counts', `${s.stock} kits`);
  until(20);
  const good = s.today.made - s.today.scrap, seen = W.rack + (W.fork.what === 'mods' ? W.fork.carry : 0) + W.out.load + S.dock.arrived;
  check(W.loaders >= 1 && onRoad && W.runs >= 1 && S.dock.arrived > 0, 'works: the loader took finished modules to the truck, the truck took them to the dock', `${W.runs} runs, ${S.dock.arrived} at the ramp`);
  check(seen === good, 'works: every good module of the day is on the rack, on the loader, on the truck or at the ramp', `${good} made, ${seen} seen`);
  until(23.3);
  check(S.SHIP.state === 'docked' && S.SHIP.landings === 1 && S.SHIP.y === 0 && S.SHIP.g.visible, 'dock: the next cargo ship lands at 16:00 and is loaded till 06:00');
  A.speed = 20; tick(30);
  check(W.out.state === 'parked' && W.fork.g.position.distanceTo(A.works.N.home) < 0.01 && A.works.kits.count === s.stock, 'works: in a time-lapse the vehicles stand and the store shows the count of the model');
  A.speed = 1;
}

// 21. The post of a worker: clock in, work Alex's module СМ-4 with his tools (the screwdriver T20 for the cover, the key 10
//     for the busbar, the stage B from the kit into its slot), hand it in at the test panel, take another one apart again.
page = open('?speed=1&post=worker&boss=care'); A = page.api; tick(3);
{
  // 21a. The bench is bound to Alex's module: the numbers of his hall are the numbers of the bench.
  const hangarSrc = nodeFs.readFileSync(new URL('./hangar-scene.mjs', import.meta.url), 'utf8');
  const literal = (src, name) => { const m = new RegExp(`const ${name} = (\\{[\\s\\S]*?\\});`).exec(src); return m ? new Function('return ' + m[1])() : null; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const theirs = {MOD: literal(hangarSrc, 'MOD'), SLOT_BOX: literal(hangarSrc, 'SLOT_BOX'), FASTEN: literal(hangarSrc, 'FASTEN'), TOOL_SPEED: literal(hangarSrc, 'TOOL_SPEED'), HEAD: literal(hangarSrc, 'HEAD'), TOOL_NAME: literal(hangarSrc, 'TOOL_NAME')};
  // his colours: `const M = {... alu: lam(0xb4bcc4), ...}`
  const mBlock = /const M = \{([\s\S]*?)\n  \};/.exec(hangarSrc);
  const colours = {}; if (mBlock) for (const m of mBlock[1].matchAll(/(\w+): lam\((0x[0-9a-fA-F]+)/g)) colours[m[1]] = Number(m[2]);
  theirs.COLOR = Object.fromEntries(Object.keys(SPEC.COLOR).filter(k => k in colours).map(k => [k, colours[k]]));
  if (theirs.TOOL_NAME) theirs.TOOL_NAME = Object.fromEntries(Object.keys(SPEC.TOOL_NAME).map(k => [k, theirs.TOOL_NAME[k]]));   // his tester and probe stay in the hall
  const mine = {...SPEC, COLOR: Object.fromEntries(Object.keys(theirs.COLOR).map(k => [k, SPEC.COLOR[k]]))};
  const drift = Object.keys(theirs).filter(k => !theirs[k] || !same(theirs[k], mine[k]));
  check(drift.length === 0 && Object.keys(SPEC.COLOR).every(k => k in colours),
    drift.length ? `Alex's module changed in hangar-scene.mjs: update the bench` : 'bench: the module, its layers, fasteners, heads, tools, colours and speeds are the numbers of Alex\'s hall (hangar-scene.mjs)',
    drift.length ? `differs: ${drift.join(', ')}` : `${Object.keys(theirs).join(', ')}`);
  // the rules of the core: the layers, what is under what, the refusals, the masses (service.rs)
  const rsFile = new URL('../../crates/cascade-core/src/service.rs', import.meta.url);
  if (nodeFs.existsSync(rsFile)) {
    const rs = nodeFs.readFileSync(rsFile, 'utf8'), snake = {Socket8: 'socket8', Socket10: 'socket10', Socket13: 'socket13', TorxT20: 'torx_t20'};
    const blk = /pub const MODULE_SLOTS: \[SlotSpec; \d+\] = \[([\s\S]*?)\n\];/.exec(rs);
    const slots = blk ? [...blk[1].matchAll(/slot\(\s*"(\w+)",\s*"([^"]+)",\s*\w+,\s*(None|Some\((\w+)\)),\s*(\d+),\s*&\[([\d,\s]*)\],\s*(\d+),/g)]
      .map(m => ({key: m[1], name: m[2], tool: m[4] ? snake[m[4]] : null, n: Number(m[5]), under: m[6].split(',').map(x => x.trim()).filter(Boolean).map(Number), depth: Number(m[7])})) : [];
    const fn = name => { const m = new RegExp(`fn ${name}\\(self\\) -> [^{]+\\{\\s*match self \\{([\\s\\S]*?)\\n        \\}`).exec(rs); return m ? m[1] : ''; };
    const arms = text => Object.fromEntries([...text.matchAll(/(?:Tool::)?(\w+) => ("[^"]*"|[\d_]+),/g)].map(m => [m[1], m[2].startsWith('"') ? m[2].slice(1, -1) : Number(m[2].replace(/_/g, ''))]));
    const nm = arms(fn('name')), hd = arms(fn('head')), og = arms(fn('own_g'));
    const kindOf = {cover: 'Cover', driver: 'GateDriver', busbar: 'Busbar', stage_a: 'PowerStage', stage_b: 'PowerStage', stage_c: 'PowerStage', caps: 'CapBank', sensor: 'CurrentSensor', plate: 'ColdPlate'};
    const ok = same(slots, SPEC.LAYERS.map(({key, name, tool, n, under, depth}) => ({key, name, tool, n, under, depth})))
      && Object.entries(snake).every(([k, v]) => nm[k] === SPEC.TOOL_NAME[v] && hd[k] === SPEC.HEAD_TEXT[v])
      && SPEC.LAYERS.every(L => og[kindOf[L.key]] === L.g) && og.PowerModule === SPEC.MODULE_G;
    check(ok, ok ? 'bench: the layers, what lies under what, their depth (the tier of the stand), the words of a refusal and the masses are those of the core (service.rs)' : `The core's module changed in service.rs: update the bench`, `${slots.length} slots`);
  }

  const Wk = A.works, s = A.shop.s, me = Wk.me(), H = Wk.H, wp = Wk.wp;
  A.speed = 0;   // the bench's clock stands for this part: a piece by hand is longer than a shift of 48 s at ×1 (see the report of the slice)
  check(A.district.d.post === 'worker' && !!me && me.byHand && me.duty && me.bench >= 0 && !A.people.has(me.id) && A.P.pos.z > 12 && A.P.pos.y === 0,
    'worker: you start outside the gate with a bench of your own; no figure of you walks the floor', `shift ${me.shift}, bench ${me.bench + 1}`);
  const b = Wk.mine(), K = Wk.benchKit[b], B = A.BENCH[b], REACH_M = 2.1;
  let far = 0, mixed = 0, heldFrames = 0, turns = 0;
  // aim at an object of the bench; the thing the eyes found, and how far the hand has to go (BODY-2)
  let farWhat = '';
  const eyeOn = o => { const w = o.isVector3 ? o : wpos(o), d = w.distanceTo(eye()); aimAt(w); const what = A.gazeHit && A.gazeHit.kind === 'wp' ? A.gazeHit.u.what : ''; if (d > far) { far = d; farWhat = what; } return what; };
  // a place on a layer where no screw is and the eyes can see it from the bench (the driver board hides part of the busbar)
  const top = li => li === 2 ? K.layers[2].localToWorld(new REAL.Vector3(-0.16, 0.01, 0)) : li === 4 ? K.layers[4].localToWorld(new REAL.Vector3(0, 0.03, 0)) : K.layers[li].children.at(-1);
  const E = () => { press('KeyE'); if (H.tool && H.hand !== null) mixed++; };
  // the place of the worker: the mat in front of the module (until 17.12.2026 the middle of the bench, where the people
  // of the model stand; from there the top tier of the new stand is out of reach)
  const MATP = [B.x + Wk.MAT[0], B.z + Wk.MAT[1]];
  walk([-3, 16], [0, 14.5], [0, 4], [B.x + 1.35, 4], [B.x + 1.35, B.stand.z], MATP);
  const store = () => s.stock + s.crate[b];   // the kits for this bench: in its crate and in the store (the runner brings them from one to the other)
  const tapKit = () => { const n = store(); eyeOn(K.crate); const l = A.label; A.key('KeyE', true); const d = store() - n; tick(); A.key('KeyE', false); tick(); return [d, l]; };
  const [d0, l0] = tapKit();
  check(!wp.mod && !me.kit && d0 === 0 && /отметьтесь на проходной/.test(l0 || ''), 'worker: at the bench before clocking in, the hands do nothing', l0 || '');
  walk([B.x + 1.35, B.stand.z], [B.x + 1.35, 4], [0, 4], [0, 11.2]);
  aimAt(A.reader.position);
  check(A.gazeHit && A.gazeHit.kind === 'clock', 'worker: at the gate the eyes find the reader', A.label || '');
  press('KeyE');
  check(H.clocked, 'worker: E opens the shift', A.note);
  walk([0, 4], [B.x + 1.35, 4], [B.x + 1.35, B.stand.z], MATP);
  // the kit comes out of its crate: one kit less in the store, the module lies closed on the bench, the stage B in the tray of the kit
  const [d1, l1] = tapKit();
  const atK = li => wp.at[li];
  check(l1 && /Комплекты СМ-4/.test(l1) && d1 === -1 && me.kit && wp.mod && wp.at.every((w, i) => w === (i === 4 ? 'kit' : 'mod')) && wp.tight.every((t, i) => t.every(x => x === (i !== 4))),
    'worker: E on the crate puts a kit on the bench: one kit less in the crate and the store, the module closed with all its layers but the stage B, which lies in the tray of the kit', l1);
  tick(30);
  // it is Alex's module: every layer where his SLOT_BOX puts it, every tight head where his FASTEN puts it, in his materials
  const look = Kx => {
    const bad = [];
    SPEC.LAYERS.forEach((L, li) => {
      if (!Kx.layers[li].visible || (Kx === K && wp.at[li] !== 'mod')) return;
      const p = Kx.modG.worldToLocal(wpos(Kx.layers[li])), c = SPEC.SLOT_BOX[L.key][0];
      if (Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]) > 1e-4) bad.push('layer ' + L.key);
      if (Kx.layers[li].children[0].material.color.getHex() !== SPEC.COLOR[SPEC.SLOT_BOX[L.key][2]]) bad.push('colour ' + L.key);
      Kx.heads[li].forEach((h, n) => { if (!h.mesh.visible) return; const q = Kx.modG.worldToLocal(wpos(h.mesh)), f = SPEC.FASTEN[L.key][n]; if (wp.tight[li] && Kx === K && wp.tight[li][n] && Math.hypot(q.x - f[0], q.y - f[1], q.z - f[2]) > 1e-3) bad.push(`head ${L.key} ${n}`); });
    });
    return bad;
  };
  const sz = Kx => { Kx.modG.updateWorldMatrix(true, true); const m = new REAL.Box3().setFromObject(Kx.modG.children[0]); return m.getSize(new REAL.Vector3()); };
  const bad0 = look(K), hull = sz(K);
  check(bad0.length === 0 && Math.abs(hull.x - SPEC.MOD.w) < 1e-6 && Math.abs(hull.z - SPEC.MOD.d) < 1e-6, 'worker: the module on the bench is built from the numbers of Alex\'s hall: 0,9 × 0,6 m, his layers, heads and colours', bad0.join(', '));

  // the tools
  const toolObj = t => K.board.find(x => x.tool === t).outline;
  const frames = sec => Math.ceil(sec * 60) + 2;
  const ensure = t => {
    if (H.tool === t) return;
    if (H.at[t] === 'belt') { press('Digit' + (H.belt.indexOf(t) + 1)); return; }
    if (H.tool) press('KeyQ');
    eyeOn(toolObj(t)); E();
  };
  const bare = () => { if (H.tool) press('KeyQ'); };
  const screw = (li, n) => {
    const was = wp.tight[li][n], w = eyeOn(K.heads[li][n].hit), fr = frames(Wk.turnS(was));
    A.key('KeyE', true); tick(fr); A.key('KeyE', false); tick(1);
    heldFrames += fr; turns++;
    return w === `F${li}.${n}` && wp.tight[li][n] !== was;
  };
  const all = (li, want) => { let ok = true; for (let n = 0; n < SPEC.LAYERS[li].n; n++) if (wp.tight[li][n] !== want) ok = screw(li, n) && ok; return ok; };
  // a tier of the stand: the front of its board, the part the tier above leaves in sight
  const tierAim = d => { const t = K.tiers[d - 1], p = t.position.clone(); p.y += 0.015; p.z += -t.scale.z / 2 + 0.05; return K.g.localToWorld(p); };
  const spot = (li, to) => to === 'hull' ? K.modG.children[0] : to === 'ktray' ? K.ktray : tierAim(SPEC.LAYERS[li].depth);
  const move = (li, to) => { bare(); const w = eyeOn(top(li)); E(); const took = H.hand === li; eyeOn(spot(li, to)); E(); return w === 'L' + li && took && wp.at[li] === (to === 'hull' ? 'mod' : to === 'ktray' ? 'kit' : 'stand'); };

  // the refusals: a bare hand, the wrong tool, a tool in the hand for a part
  const n1 = frames(Wk.turnS(true, 'torx_t20'));
  const wBare = eyeOn(K.heads[0][0].hit), lScrew = A.label;
  A.key('KeyE', true); tick(n1); A.key('KeyE', false); tick(1);
  check(wBare === 'F0.0' && wp.tight[0][0] && /нужен инструмент в руке/.test(A.note) && lScrew === 'Крышка: крепёж 1 из 8 · под T20 · затянут', 'worker: a screw does not turn by a bare hand; the eyes read it as Alex\'s hall does: «Крышка: крепёж 1 из 8 · под T20 · затянут»', `${lScrew} → ${A.note}`);
  const l10 = (eyeOn(toolObj('socket10')), A.label);
  E();
  check(H.tool === 'socket10' && H.at.socket10 === 'hand' && /Ключ 10/.test(l10), 'worker: E on the outline takes «Ключ 10» from the shadow board into the hand', l10);
  eyeOn(K.heads[0][0].hit); A.key('KeyE', true); tick(n1); A.key('KeyE', false); tick(1);
  check(wp.tight[0][0] && A.note === 'Ключ 10 не садится: тут шлиц T20', 'worker: the wrong tool is refused in the words of the core', A.note);
  eyeOn(toolObj('torx_t20')); E();
  check(H.tool === 'socket10' && /Это место для: Отвёртка T20\. В руке Ключ 10\./.test(A.note), 'worker: a second tool does not come while one is in the hand', A.note);
  eyeOn(toolObj('socket10')); E();
  check(H.tool === null && H.at.socket10 === 'board', 'worker: E on the outline with the tool in the hand hangs it back');
  ensure('torx_t20');
  check(H.tool === 'torx_t20', 'worker: «Отвёртка T20» is in the hand');
  eyeOn(top(0)); E();
  check(H.hand === null && /В руке Отвёртка T20: повесьте на пояс \(Q\), чтобы взять деталь\./.test(A.note), 'worker: with a tool in the hand a part is not taken: the tool goes on the belt first (Q)', A.note);
  // the screw: held, it turns for as long as Alex's table says; let go early and the turn is lost
  const tTurn = Wk.turnS(true);
  eyeOn(K.heads[0][0].hit); A.key('KeyE', true); tick(Math.floor(tTurn * 60 / 2)); A.key('KeyE', false); tick(1);
  check(wp.tight[0][0], 'worker: let go of E early and the turn is lost');
  let fr = 0; eyeOn(K.heads[0][0].hit); A.key('KeyE', true); while (wp.tight[0][0] && fr < 200) { tick(); fr++; } A.key('KeyE', false); tick(1);
  check(!wp.tight[0][0] && Math.abs(fr / 60 - tTurn) < 0.05 && Math.abs(Wk.turnS(true) / (1 + (me.fatigue || 0)) - SPEC.TOOL_SPEED.torx_t20 * 1.2) < 1e-9,
    'worker: held E loosens a screw of the cover in 0,45 × 1,2 s (his table), the hands of a tired worker are slower', `${(fr / 60).toFixed(2)} s, ${tTurn.toFixed(2)} s expected`);
  tick(40);
  const hh = K.g.worldToLocal(wpos(K.heads[0][0].mesh));
  check(Math.hypot(hh.x - 0.15, hh.y - 0.027, hh.z + 0.33) < 0.01, 'worker: the loose screw lies in the magnetic tray of the bench', `${hh.x.toFixed(3)} ${hh.y.toFixed(3)} ${hh.z.toFixed(3)}`);
  const rest = [1, 2, 3, 4, 5, 6].map(n => screw(0, n));
  check(rest.every(Boolean) && wp.tight[0].filter(Boolean).length === 1, 'worker: E held on each screw takes the cover\'s screws out, one by one', rest.join(' '));
  bare(); eyeOn(top(0)); E();
  check(H.hand === null && /держит крепёж: ещё 1/.test(A.note), 'worker: the cover does not come off while a screw holds it', A.note);
  ensure('torx_t20'); screw(0, 7);
  check(!wp.tight[0].some(Boolean), 'worker: eight screws of the cover are out');
  bare();
  check(H.tool === null && H.belt.join() === 'torx_t20' && H.at.torx_t20 === 'belt', 'worker: Q hangs the screwdriver on the belt');
  eyeOn(top(0)); E();
  check(H.hand === 0 && wp.at[0] === 'hand', 'worker: with a free hand E takes the cover');
  press('Digit1');
  check(H.tool === null && H.hand === 0 && /рука занята/.test(A.note), 'worker: a part in the hand and a tool never together: the belt does not give a tool to a hand that holds the cover', A.note);
  eyeOn(spot(0, 'stand')); E();
  check(wp.at[0] === 'stand' && H.hand === null, 'worker: the cover goes onto the stand beside the bench');
  // the layers under the cover: the stage B does not go in while the driver board and the busbar are there
  eyeOn(top(4)); E();
  const stageIn = H.hand === 4;
  eyeOn(K.hole); E();
  check(stageIn && H.hand === 4 && /мешает: Плата драйверов \(№\d+\)/.test(A.note), 'worker: the stage B from the kit does not go into its slot under the driver board and the busbar', A.note);
  eyeOn(K.ktray); E();
  check(wp.at[4] === 'kit' && H.hand === null, 'worker: the tray of the kit takes it back');
  eyeOn(top(2)); E();
  check(H.hand === null && /держит крепёж: ещё 4/.test(A.note), 'worker: the busbar is held by its nuts', A.note);
  press('Digit1');
  check(H.tool === 'torx_t20' && H.belt.length === 0, 'worker: key 1 draws the screwdriver from the belt');
  eyeOn(K.heads[2][0].hit); A.key('KeyE', true); tick(frames(Wk.turnS(true))); A.key('KeyE', false); tick(1);
  check(wp.tight[2][0] && A.note === 'Отвёртка T20 не садится: тут головка 10 мм', 'worker: the nuts of the busbar are not for the screwdriver', A.note);
  ensure('socket10');
  check(H.tool === 'socket10' && H.at.torx_t20 === 'belt', 'worker: the key 10 comes from the board; the screwdriver is on the belt');
  const nuts = all(2, false);
  check(nuts && !wp.tight[2].some(Boolean), 'worker: «Ключ 10»: four nuts of the busbar are out');
  const mv1 = move(2, 'stand'), mv2 = move(1, 'stand');
  check(mv1 && mv2 && wp.at[2] === 'stand' && wp.at[1] === 'stand', 'worker: the busbar and the driver board (latches, no tool) come off onto the stand', `${mv1} ${mv2}`);
  // the stage B into its slot, two screws
  const mv3 = move(4, 'hull');
  check(mv3 && wp.at[4] === 'mod', 'worker: the stage B from the tray of the kit goes into its slot');
  ensure('torx_t20');
  check(all(4, true) && wp.tight[4].every(Boolean), 'worker: «Отвёртка T20»: two screws of the stage B are in');
  // and back, the opposite order
  const mv4 = move(1, 'hull'), mv5 = move(2, 'hull');
  check(mv4 && mv5, 'worker: the driver board and the busbar go back in');
  ensure('socket10');
  const nuts2 = all(2, true);
  check(nuts2 && wp.tight[2].every(Boolean), 'worker: four nuts of the busbar are driven with the key 10');
  const mv6 = move(0, 'hull');
  check(mv6 && wp.at[0] === 'mod', 'worker: the cover is back on the hull');
  ensure('torx_t20');
  check(all(0, true) && wp.tight[0].every(Boolean), 'worker: eight screws of the cover are driven');
  // the whole piece is Alex's: every layer in the hull, every screw tight; the eyes read the finished module
  tick(30);
  const bad1 = look(K);
  check(bad1.length === 0 && wp.at.every(w => w === 'mod') && wp.tight.every(t => t.every(Boolean)), 'worker: the finished module is Alex\'s module again, layer by layer', bad1.join(', '));
  // the test panel of the bench
  const lt = (eyeOn(K.button), A.label);
  const made = s.today.made, fund = s.fund, rack = Wk.W.rack, pieces = me.pieces, got = [];
  bare(); E();
  tick(2);
  check(/Кнопка «Тест» стенда верстака/.test(lt) && me.pieces === pieces + 1 && s.today.made >= made + 1 && s.fund === fund - PIECE && !wp.mod && Wk.W.rack >= rack + 1 && B.count >= 1
    && /^Стенд верстака: Силовой модуль СМ-4 №\d+ — выход 100 %, годен\./.test(A.note),
    'worker: E on the test panel: «Стенд верстака: … — выход 100 %, годен.»; the module is in the count of the shop, on the rack, paid by the piece', `${lt} → ${A.note}`);
  check(far <= REACH_M && mixed === 0, 'worker: all the work is done from one place within reach of the body; a tool and a part were never in the hands together', `the farthest thing ${far.toFixed(2)} m (${farWhat}), ${mixed} times both`);

  // a second one: a kit, not ready for the test, then driven but not tight, then all the way back and the kit to the store
  const [, l2] = tapKit();
  turns = 0; heldFrames = 0;
  eyeOn(K.button); E();
  check(wp.mod && me.pieces === pieces + 1 && /не годен — нет: силовой ключ b/.test(A.note), 'worker: the test panel does not pass a module whose stage B lies in the tray of the kit', A.note);
  const FWD = [['un', 0], ['mv', 0, 'stand'], ['un', 2], ['mv', 2, 'stand'], ['mv', 1, 'stand'], ['mv', 4, 'hull'], ['sc', 4], ['mv', 1, 'hull'], ['mv', 2, 'hull'], ['sc', 2], ['mv', 0, 'hull']];
  const BWD = [['un', 0], ['mv', 0, 'stand'], ['un', 2], ['mv', 2, 'stand'], ['mv', 1, 'stand'], ['un', 4], ['mv', 4, 'ktray'], ['mv', 1, 'hull'], ['mv', 2, 'hull'], ['sc', 2], ['mv', 0, 'hull'], ['sc', 0]];
  const doit = ([k, li, to]) => { if (k === 'mv') return move(li, to); ensure(SPEC.LAYERS[li].tool); return all(li, k === 'sc'); };
  const fwd = FWD.map(doit);
  check(fwd.every(Boolean), 'worker: the second piece goes the same way (cover, busbar, driver board, stage B, and back)', fwd.join(' '));
  ensure('torx_t20'); for (let n = 0; n < 7; n++) screw(0, n);
  bare(); eyeOn(K.button); E();
  check(me.pieces === pieces + 1 && wp.tight[0].filter(x => !x).length === 1 && /не годен — не затянуто: крышка/.test(A.note), 'worker: a module with a screw not driven is not passed by the test panel', A.note);
  ensure('torx_t20'); screw(0, 7);
  const sec2 = heldFrames / 60, exp = PIECE_TURNS.s * (1 + (me.fatigue || 0));
  check(turns === PIECE_TURNS.n && PIECE_TURNS.n === 26 && sec2 >= exp - 1e-9 && sec2 <= exp + 26 * 3 / 60 && Math.abs(PIECE_TURNS.s - (SPEC.TOOL_SPEED.torx_t20 * (8 * 1.2 + 2 + 8) + SPEC.TOOL_SPEED.socket10 * (4 * 1.2 + 4))) < 1e-9,
    'worker: one piece is 26 turns of fasteners; the seconds of the hand on them are the table of Alex\'s hall (the loosening ×1,2)', `${turns} turns, ${sec2.toFixed(1)} s held, ${exp.toFixed(1)} s by the table`);
  const bwd = BWD.map(doit);
  bare();
  const [d2, l3] = tapKit();
  check(bwd.every(Boolean) && wp.mod === false && !me.kit && d2 === 1 && me.pieces === pieces + 1, 'worker: the module comes apart the same way back, the stage B is in the tray again, and the kit is back on the stand: one kit more in the crate and the store', `${bwd.join(' ')}, kit ${me.kit}, store ${d2 > 0 ? '+' : ''}${d2} · ${l3}`);
  // the people of the model show the same module in their own steps
  {
    const p = A.shop.staff().find(q => q.duty && q.bench >= 0 && !q.byHand), Kp = Wk.benchKit[p.bench];
    const seen = [];
    for (const acc of [0, 0.15, 0.3, 0.45, 0.6, 0.8, 0.99]) { p.kit = true; p.acc = acc; tick(2); seen.push([Kp.modG.visible, Kp.layers[0].position.x < -1 ? 'open' : 'shut', Kp.layers[4].position.x < 0 ? 'B in' : 'B out', Kp.layers[2].position.x < -1 ? 'bus off' : 'bus on']); }
    const poses = new Set(seen.map(x => x.join()));
    check(Kp.modG.visible && poses.size >= 5, 'worker: at the benches of other people the same module follows their progress: closed, cover off, stage B in, closed again', [...poses].join(' | '));
    const badp = look(Kp);
    check(badp.length === 0, 'worker: the module at another bench is built from the same numbers', badp.join(', '));
    p.acc = 0.2;
  }
  // 21b. The techcard and the whole module (Миша, 17.12.2026: «сделай подробный гайд в игре как все разбирается и
  //      собирается, проверь чтобы можно было до всего дотянуться и просто»). All from the mat in front of the module:
  //      the eyes find each thing first and within reach; a body that does only what the screen «Техкарта СМ-4» over
  //      the bench says makes a module from a kit, and again from the whole module taken apart down to the cold plate.
  {
    const misses = [], hidden = new Set(), texts = p => p.canvas.getContext('2d').texts.join(' | ');
    let farG = 0, farGWhat = '', acts = 0, shown = 0, marks = 0;
    const find = (o, want) => {
      const w = o.isVector3 ? o : wpos(o), d = w.distanceTo(eye()); aimAt(w);
      const what = A.gazeHit && A.gazeHit.kind === 'wp' ? A.gazeHit.u.what : '';
      if (d > farG) { farG = d; farGWhat = String(want); }
      const ok = (want instanceof RegExp ? want.test(what) : what === want) && d <= REACH_M;
      if (!ok) misses.push(`${want} → ${what || A.label || 'nothing'} (${d.toFixed(2)} m)`);
      return ok;
    };
    // a point of a layer the eyes see: its top (the middle, then off the middle, clear of a screw on it), then its front face
    const layerAim = li => {
      const lg = K.layers[li], [sx, sy, sz] = SPEC.SLOT_BOX[SPEC.LAYERS[li].key][1], t = sy / 2, c = wp.at[li];
      const pts = [[0, t, -sz / 2 + Math.min(0.04, sz * 0.2)], [0, t, 0], [-sx * 0.4, t, 0], [sx * 0.4, t, 0], [0, t, -sz * 0.3], [0, 0, -sz / 2]];
      if (c !== 'stand') pts.push(pts.shift());
      for (const q of pts) { const v = lg.localToWorld(new REAL.Vector3(...q)); aimAt(v); if (A.gazeHit && A.gazeHit.u && A.gazeHit.u.what === 'L' + li) return v; }
      return lg.localToWorld(new REAL.Vector3(...pts[0]));
    };
    check(at(...MATP, 0.3) && !wp.mod, 'worker: the body stands on the mat in front of the module', `at (${A.P.pos.x.toFixed(2)}, ${A.P.pos.z.toFixed(2)})`);
    const fixed = [[K.crate, 'kit'], ...K.board.map(t => [t.outline, 'T' + t.tool]), [K.ktray, 'ktray'], [K.button, 'test'], [Wk.live.mesh, 'card'], ...[1, 2, 3, 4].map(d => [tierAim(d), 'stand' + d])];
    const seen = fixed.map(([o, w]) => find(o, w));
    check(seen.every(Boolean) && fixed.length === 12, 'worker: from the mat the eyes find first and within reach the crate of kits, the four tools of the shadow board, the tray of the kit, the button «Тест», the techcard and the four tiers of the stand',
      `${misses.join('; ') || 'all found'}; farthest ${farG.toFixed(2)} m (${farGWhat})`);
    bare(); find(Wk.live.mesh, 'card');
    check(/^Техкарта СМ-4 · Сейчас: Возьмите комплект: E на ящике у стенда разборки$/.test(A.label || '') && Wk.live.mesh.visible && !Wk.cards[b].visible && Wk.cards.filter(m => m.visible).length === A.BENCH.length - 1,
      'techcard: over your bench a screen of its own says the next act; the other benches show the order without marks', A.label || '');
    // a fastener: the eyes on its head, or higher on the place where the hand finds it (a head behind a part: the far
    // nut of the capacitor bank lies behind the bank, its place reaches over the bank); byPart: E held on the part itself
    const seenF = new Set();
    let byPart = 0;
    const headAim = (li, n) => {
      const f = K.heads[li][n].hit, c = wpos(f), h = f.scale.y / 2;
      for (const k of [0, 0.5, 0.8]) { const v = c.clone(); v.y += h * k; aimAt(v); if (A.gazeHit && A.gazeHit.u && A.gazeHit.u.what === `F${li}.${n}`) return v; }
      return c;
    };
    const turnOne = (li, n, part = false) => {
      const was = wp.tight[li][n];
      if (part) { find(layerAim(li), 'L' + li); byPart++; }
      else if (find(headAim(li, n), `F${li}.${n}`)) seenF.add(`F${li}.${n}`);
      else { misses.pop(); hidden.add(`F${li}.${n}`); find(layerAim(li), 'L' + li); }
      A.key('KeyE', true); tick(frames(Wk.turnS(was))); A.key('KeyE', false); tick(1);
      return wp.tight[li][n] !== was;
    };
    const toolFor = t => { if (H.tool === t) return; if (H.at[t] === 'belt') { press('Digit' + (H.belt.indexOf(t) + 1)); return; } if (H.tool) { press('KeyQ'); return; } find(K.board.find(x => x.tool === t).outline, 'T' + t); E(); };
    // one act, as the screen says it: the body reads the screen (its act, its marks), then does that and nothing else
    const nows = [];
    let partTurns = false;
    function act() {
      const G = Wk.guide(), P = Wk.plan(), tx = texts(Wk.live);
      acts++; nows.push(G.now);
      if (tx.includes(G.now.slice(0, 30)) && tx.includes('СЕЙЧАС')) shown++;
      if (G.cur < 0 || texts(Wk.live).split(' | ').filter(t => t === '✓').length === G.cur) marks++;
      if (!wp.mod) { if (H.tool) press('KeyQ'); else { find(K.crate, 'kit'); E(); } return; }
      const hd = H.hand;
      if (hd !== null) { if (P.do === 'on' && P.li === hd) find(spot(hd, 'hull'), /^(mod|L\d|hole\d)$/); else find(tierAim(SPEC.LAYERS[hd].depth), /^(stand\d|L\d)$/); E(); return; }
      if (P.do === 'test') { find(K.button, 'test'); E(); return; }
      const L = SPEC.LAYERS[P.li];
      if (P.do === 'loosen' || P.do === 'tighten') { if (H.tool !== L.tool) toolFor(L.tool); else turnOne(P.li, wp.tight[P.li].findIndex(t => t !== (P.do === 'tighten')), partTurns && P.li === 6); return; }
      if (H.tool) { press('KeyQ'); return; }
      find(layerAim(P.li), 'L' + P.li); E();
    }
    // a kit, and the techcard alone to the test
    let pieces0 = me.pieces, guard = 0;
    const paints0 = Wk.live.paints;
    while (me.pieces === pieces0 && guard++ < 300) act();
    const idle0 = Wk.live.paints; tick(120);
    const want = ['Возьмите комплект', /^Возьмите отвёртку T20 (со щита|с пояса)/, 'Винты крышки: выкручено', 'Снимите крышку', 'Положите крышку на стенд, слой 1', /^Возьмите ключ 10 (со щита|с пояса)/, 'Гайки шины: выкручено',
      'Снимите плату драйверов', 'Положите шину на стенд, слой 2', 'Возьмите силовой ключ B из лотка комплекта', 'Поставьте силовой ключ B на место', 'Винты ключа B: затянуто', 'Гайки шины: затянуто', 'Поставьте крышку на место', 'Винты крышки: затянуто', 'Модуль собран: нажмите «Тест»'];
    const lost = want.filter(w => !nows.some(t => w instanceof RegExp ? w.test(t) : t.startsWith(w)));
    check(me.pieces === pieces0 + 1 && /годен/.test(A.note) && lost.length === 0 && misses.length === 0 && farG <= REACH_M,
      'techcard: a body that only does what the screen says takes a kit to a module that passes the test, every thing it names found from the mat within reach', `${acts} acts; ${lost.join(', ') || 'every act named'}; ${misses.join('; ')}; ${A.note}`);
    check(shown === acts && marks === acts, 'techcard: at every act the screen shows it under «СЕЙЧАС», and the order of the shift is ticked up to it', `${shown}/${marks} of ${acts}`);
    check(Wk.live.paints - paints0 <= acts && Wk.live.paints === idle0, 'techcard: the screen is painted again only when the work changed (not while the hands wait)', `${Wk.live.paints - paints0} paints for ${acts} acts, ${Wk.live.paints - idle0} in 120 idle frames`);
    // the whole module apart, down to the cold plate (until 17.12.2026 the layers under the busbar were «Заводской узел»)
    if (H.tool) press('KeyQ');
    find(K.crate, 'kit'); E();
    const deep = () => [...SPEC.LAYERS.keys()].sort((x, y) => SPEC.LAYERS[y].depth - SPEC.LAYERS[x].depth || x - y).find(li => wp.at[li] === 'mod');
    const freeOne = li => {
      const c = SPEC.LAYERS[li].under.filter(x => wp.at[x] === 'mod'), cv = c.find(x => wp.tight[x].some(Boolean)) ?? c[0];
      if (cv !== undefined) return freeOne(cv);
      const L = SPEC.LAYERS[li];
      if (wp.tight[li].some(Boolean)) { if (H.tool !== L.tool) return toolFor(L.tool); return turnOne(li, wp.tight[li].findIndex(Boolean)); }
      if (H.tool) return press('KeyQ');
      find(layerAim(li), 'L' + li); E();
      if (H.hand !== null) { find(tierAim(SPEC.LAYERS[H.hand].depth), /^(stand\d|L\d)$/); E(); }
    };
    guard = 0;
    while (deep() !== undefined && guard++ < 300) freeOne(deep());
    const off = [];
    SPEC.LAYERS.forEach((L, li) => {
      if (li === 4) return;
      const q = K.g.worldToLocal(wpos(K.layers[li])), [p0] = Wk.STAND[li], tierY = Wk.TIER[L.depth - 1].y;
      if (wp.at[li] !== 'stand' || Math.hypot(q.x - p0[0], q.y - p0[1], q.z - p0[2]) > 1e-3 || q.y < tierY || q.y > tierY + 0.12) off.push(L.key);
    });
    check(wp.at[8] === 'stand' && wp.at[4] === 'kit' && off.length === 0 && misses.length === 0,
      'worker: the whole module comes apart at the bench, as in Alex\'s hall: all eight layers of the kit, the cold plate last, each onto the tier of its depth (the cover on the top tier, the plate on the lowest)', `${wp.at.join()}; ${off.join(', ')}; ${misses.join('; ')}`);
    const nF = SPEC.LAYERS.reduce((a, L) => a + L.n, 0);
    check(hidden.size === 0 && seenF.size === nF && nF === 25, 'worker: every screw and nut of the nine layers (25) is found first by the eyes from the mat, within reach; the far nut of the capacitor bank where it reaches over the bank',
      `${seenF.size} of ${nF} found; hidden: ${[...hidden].join(', ') || 'none'}`);
    acts = 0; shown = 0; marks = 0; nows.length = 0; pieces0 = me.pieces; guard = 0; farG = 0; partTurns = true;
    const capsBefore = wp.tight[6].filter(Boolean).length;
    while (me.pieces === pieces0 && guard++ < 400) act();
    check(capsBefore === 0 && byPart === 2, 'worker: E held on a part with its tool in the hand turns its next fastener: the two nuts of the capacitor bank are driven with the eyes on the bank', `${byPart} turns by the part`);
    check(me.pieces === pieces0 + 1 && /годен/.test(A.note) && misses.length === 0 && farG <= REACH_M && shown === acts && nows.some(t => /^Возьмите плиту охлаждения со стенда, слой 4/.test(t)),
      'techcard: from the whole module apart the screen alone leads back, the plate first and the cover last, to a module that passes the test', `${acts} acts; ${misses.join('; ')}; ${A.note}`);
  }
  press('KeyV'); toLive(); chooseTab('me'); tick(3);
  check(A.proj.on && A.proj.view === 'me' && !A.zones().some(z => z.lever || z.ask || z.person), 'worker: the visor has «Моя смена»; the levers of the manager are there to read, not to pull');
  {
    const vt = A.visor.sv.canvas.getContext('2d').texts;
    check(vt.some(t => t.startsWith('Сейчас: ') && Wk.guide().now.startsWith(t.slice(8, 30))) && vt.filter(t => /^[✓\d]+  /.test(t)).length >= Wk.SHIFT.length - 2,
      'worker: «Моя смена» in the visor reads the same techcard: the next act and the order of the shift', vt.filter(t => /^Сейчас|^[✓\d]+  /.test(t)).slice(0, 4).join(' | '));
  }
  press('KeyV');
  walk([B.x + 1.35, B.stand.z], [B.x + 1.35, 4], [0, 4], [0, 11.2]);
  aimAt(A.reader.position); press('KeyE');
  check(!H.clocked && /Смена закрыта/.test(A.note), 'worker: at the reader E closes the shift', A.note);
}

// 22. The way out: the tram to the city, the ship to the capital, the berth, the room.
page = open('?speed=1&place=plaza'); A = page.api; tick(3);
{
  const J = A.J, tram = J.tram, ship = J.ship, TX = tram.pos.x, V = new REAL.Vector3();
  jog([-3.2, 30], [-3.2, J.STOP.town - 8], [TX + 2.6, J.STOP.town]);
  check(at(TX + 2.6, J.STOP.town, 0.4) && tram.at === 'town', 'tram: the body walks from the plaza down the avenue to the stop; the tram to the city waits there');
  walk([TX + 0.4, J.STOP.town]);
  check(A.P.car === tram && Math.abs(A.P.pos.y - 0.3) < 0.01, 'tram: the body steps in through the open door');
  walk([TX + 0.2, J.STOP.town + 7.2]);
  aimAt(wpos(tram.panel.mesh));
  check(A.gazeHit && A.gazeHit.kind === 'journey' && /ехать в город/.test(A.label || ''), 'tram: inside, the eyes find its panel', A.label || '');
  press('KeyE');
  let vmax = 0, step = 0, inCar = true, n = 0, walked = 0;
  const prev = A.P.pos.clone();
  while (tram.run && n < 60 * 120) {
    if (n === 1200) { A.P.yaw = 0; A.keys.add('KeyW'); walked = A.P.local.z; }
    if (n === 1260) { A.keys.delete('KeyW'); walked -= A.P.local.z; }
    tick(); n++;
    step = Math.max(step, A.P.pos.distanceTo(prev)); prev.copy(A.P.pos);
    vmax = Math.max(vmax, tram.v); inCar = inCar && A.P.car === tram;
  }
  check(!tram.run && tram.at === 'city' && inCar && Math.abs(tram.pos.z - J.STOP.city) < 0.01 && A.P.pos.z > J.STOP.city, 'tram: it really rides the 10 km to the hub at the edge of the city, with the body inside',
    `${Math.round(n / 60)} s, up to ${Math.round(vmax * 3.6)} km/h`);
  check(step <= vmax / 60 + 0.2 && walked > 1.5, 'tram: no jump on the way (WORLD-2), and the body walks in the car while it goes', `the longest step ${step.toFixed(2)} m, walked ${walked.toFixed(1)} m`);
  walk([TX + 0.3, J.STOP.city], [TX + 2.6, J.STOP.city]);
  check(A.P.car === null && A.P.pos.y === 0, 'hub: the body steps out at the transfer hub');
  walk([20, J.STOP.city], [ship.pos.x - 2.4, J.STOP.city]);
  check(A.P.car === ship, 'hub: across the square and into the ship to the capital');
  walk([ship.pos.x, ship.pos.z + 6.2]);
  aimAt(wpos(ship.panel.mesh));
  const ls = A.label;
  press('KeyE');
  const fly = () => {
    const vs = [], phases = [], prev = A.P.pos.clone();
    let inCar = true, step = 0, ymax = 0;
    const way = [];
    while (ship.run && vs.length < 60 * 120) {
      tick();
      if (ship.pos.z > J.FLIGHT.over.z - 1) way.push(ship.pos.clone());
      if (J.state.phase && phases.at(-1)?.[0] !== J.state.phase) phases.push([J.state.phase, vs.length]);
      vs.push(ship.v); step = Math.max(step, A.P.pos.distanceTo(prev)); prev.copy(A.P.pos); ymax = Math.max(ymax, ship.pos.y); inCar = inCar && A.P.car === ship;
    }
    const top = Math.max(...vs), at = vs.indexOf(top), up = phases.find(p => p[0] === 'разгон')?.[1] ?? 0, down = phases.find(p => p[0] !== 'разгон' && p[0] !== 'торможение' && p[1] > at)?.[1] ?? vs.length;
    let rise = true, fall = true;
    for (let i = up + 1; i < at; i++) if (vs[i] < vs[i - 1] - 1) rise = false;
    for (let i = at + 1; i < down - 1; i++) if (vs[i] > vs[i - 1] + 1) fall = false;
    return {vs, phases: phases.map(p => p[0]).join(' → '), top, at, mid: (up + down) / 2, rise, fall, inCar, step, ymax, way};
  };
  const z0 = A.P.pos.z, F = fly();
  check(/лететь в столицу/.test(ls || '') && !ship.run && ship.at === 'capital' && F.inCar && ship.pos.distanceTo(J.PORT) < 0.01 && A.P.pos.z - z0 > 390000,
    'ship: it flies the 400 km to the capital with the body inside and lands in the spaceport of «Первый день», on the apron of Hangar Т-3', `${(F.vs.length / 60).toFixed(0)} s, ${Math.round((A.P.pos.z - z0) / 1000)} km, as high as ${Math.round(F.ymax)} m`);
  check(F.phases === 'взлёт → разгон → торможение → заход на космопорт → вход на перрон → посадка' && F.rise && F.fall && F.top > 24000 && F.top <= 25000 * 1.001 && Math.abs(F.at - F.mid) < 0.03 * F.vs.length,
    'ship: first it speeds up, then it slows down; the top speed is 25 km/s, in the middle of the dash', `${F.phases}; top ${(F.top / 1000).toFixed(1)} km/s, ${Math.round(F.at / 60)} s after the start`);
  check(F.step <= F.top / 60 * 1.001, 'ship: no jump on the way: the longest step of a frame is the top speed (WORLD-2)', `${Math.round(F.step)} m`);
  // The capital is the megacity of «Первый день», whole: every tier the page built is in the copy, the signs say
  // the same words, and the ship's way over the city and into the spaceport meets none of its boxes.
  const cap = J.cap, f = cap.f, CAPO = J.capG.position;
  const tiers = capital.groups.find(g => g.n === capital.counts.tiers);
  check(!!tiers && cap.drawn === capital.counts.drawn && cap.drawn > 50000 && capital.labels.some(l => l.s === 'КОСМОПОРТ') && capital.source.endsWith('day1.html'),
    'capital: a full copy of the megacity of «Первый день», taken from the page itself: each of its tiers, its signs', `${capital.counts.tiers} tiers, ${cap.drawn} things, ${cap.signs} signs, page ${cap.sha}`);
  // (the bound was 55 000 while the 1 600 stars of the page's night were counted as bodies of the city; they are sky and are out)
  if (capital.core) check(capital.hall && cap.hall && capital.counts.drawn > 54000, 'capital: with the world core the copy holds the service hall of Hangar Т-3 as well', `${capital.counts.drawn} things`);
  { let farthest = 0;
    for (const r of capital.groups) { const st = r.kind === 'ps' ? 6 : 16, o0 = r.kind === 'ps' ? 0 : 12; for (let i = 0; i < r.n; i++) { const k = r.at + i * st + o0; farthest = Math.max(farthest, Math.hypot(cap.f[k], cap.f[k + 1], cap.f[k + 2])); } }
    check(capital.skipped.sky >= 2 && farthest < 450000, 'capital: the sky of the page stays on the page: its dome and the stars of its night are not among the bodies of the copy (they stood over the bench as dots at noon)', `${capital.skipped.sky} skipped as sky, the farthest body ${Math.round(farthest / 1000)} km`); }
  let met = 0;
  for (let i = 0; i < F.way.length; i += 3) {
    const x = CAPO.x - F.way[i].x, y = F.way[i].y - CAPO.y, z = CAPO.z - F.way[i].z;   // the ship in the frame of «Первый день»
    for (const k of cap.boxes) if (Math.abs(f[k] - x) < f[k + 3] / 2 + 3.5 && Math.abs(f[k + 2] - z) < f[k + 5] / 2 + 8 && y + 3.2 > f[k + 1] - f[k + 4] / 2 + 0.05 && y + 0.05 < f[k + 1] + f[k + 4] / 2) { met++; break; }
  }
  check(met === 0 && F.way.length > 600, 'capital: the way of the ship over the city and in through the field of the spaceport meets no box of the copy', `${F.way.length} frames, ${cap.boxes.length} boxes`);
  const AP = cap.apron;
  walk([ship.pos.x - 2.4, ship.pos.z], [ship.pos.x - 6, ship.pos.z]);
  check(A.P.car === null && Math.abs(A.P.pos.y - AP.y) < 0.01 && Math.abs(AP.y - (CAPO.y - 90)) < 0.01, 'apron: the body steps out onto the apron of Hangar Т-3, where the page has it: 90 m under the station of the spaceport');
  aimAt(V.set(A.P.pos.x - 3, AP.y + 0.0, A.P.pos.z));
  check(/Перрон Ангара Т-3/.test(A.label || '') && /Первый день/.test(A.label || ''), 'apron: the eyes read the name Alex gave the place', A.label);
  walk([ship.pos.x - 12, ship.pos.z], [ship.pos.x - 12, AP.z1 - 6]);
  check(A.P.pos.z >= AP.z1 - 0.01 && A.P.pos.z < AP.z1 + 1.5 && Math.abs(A.P.pos.y - AP.y) < 0.01, 'apron: the field lets the ship in and keeps the body on the apron (the wall of the page)', `z ${(A.P.pos.z - AP.z1).toFixed(2)} m from the edge`);
  walk([cap.term.x, cap.term.z + 1.6]);
  aimAt(V.copy(cap.term));
  const lh = A.label;
  press('KeyE');
  check(/Терминал перрона/.test(lh || '') && J.state.seam === 1 && /Первый день/.test(A.note), 'apron: the terminal is the seam to the page where the place is alive, and says so', `${lh} → ${A.note} · body ${(A.P.pos.x - cap.term.x).toFixed(2)}, ${(A.P.pos.y - AP.y).toFixed(2)}, ${(A.P.pos.z - cap.term.z).toFixed(2)} from the terminal, gaze ${JSON.stringify(A.gazeHit && A.gazeHit.kind)}`);
}
// a build without the copy has no capital, and the ship says so instead of flying into nothing
page = open('?speed=1&place=ship', null); A = page.api; tick(3);
{
  const J = A.J, ship = J.ship;
  walk([ship.pos.x, ship.pos.z + 6.2]);
  aimAt(wpos(ship.panel.mesh)); press('KeyE');
  check(!J.cap && !J.FLIGHT && !ship.run && ship.at === 'city' && /копии столицы/.test(A.note || ''), 'capital: without the copy the ship does not fly, and says why', A.note);
}
// the way back: from the apron to the hub
page = open('?speed=1&place=capital'); A = page.api; tick(3);
{
  const J = A.J, ship = J.ship;
  check(ship.at === 'capital' && A.P.car === null && Math.abs(A.P.pos.y - J.PORT.y) < 0.01, 'bench: ?place=capital starts the body on the apron of the spaceport, the ship beside it');
  walk([ship.pos.x - 5, ship.pos.z], [ship.pos.x - 2.4, ship.pos.z], [ship.pos.x, ship.pos.z + 6.2]);
  aimAt(wpos(ship.panel.mesh)); press('KeyE');
  let n = 0, top = 0;
  const seen = [];
  while (ship.run && n < 60 * 120) { tick(); n++; top = Math.max(top, ship.v); if (J.state.phase && seen.at(-1) !== J.state.phase) seen.push(J.state.phase); }
  check(ship.at === 'city' && A.P.car === ship && ship.pos.y === 0 && Math.abs(ship.pos.z - J.STOP.city) < 0.01 && top > 24000, 'ship: and back the same way, to the hub at the edge of the city', seen.join(' → '));
}

// 23. The mayor's own levers, and a word with the manager.
page = open('?speed=1&post=mayor'); A = page.api; tick(3);
{
  const D = A.district, d = D.d;
  aimOn(A.leverPanel, lever('medics', 2));
  const lm = A.label;
  press('KeyE');
  check(/медики/.test(lm || '') && d.clinic.medics === 2, 'mayor levers: on the mayor\'s console E hires a second medic', lm || '');
  const budget = d.budget;
  aimOn(A.leverPanel, lever('crews', 2)); press('KeyE');
  check(d.dock.crewAt != null && d.budget < budget, 'mayor levers: and one more dock crew, for the budget of the settlement', `budget ${budget} → ${d.budget}`);
  const boss = D.cand[0];
  D.appoint(boss.id); D.advance(1.2); tick(600);
  A.goPlace('floor');
  walk([0, 4], [14.2, 4], [14.2, -9.0], [14.3, -11.25], [7.0, -11.2], [4.8, -11.0], [2.9, -9.2]);
  const f = A.people.get(boss.id);
  aimAt(new REAL.Vector3(f.g.position.x, f.g.position.y + 1.2, f.g.position.z));
  check(A.gazeHit && A.gazeHit.kind === 'report', 'mayor: in the shop office the hand offers to ask the manager how things are', A.label || '');
  press('KeyE');
  check(/первый день|вчера/.test(A.note), 'mayor: he answers in his own way', A.note);
}
// ---------- the bench tool: a decision stops the time (Misha, 16.12.2026) ----------
{
  // the page's own default: no ?decide in the address
  page = open('?speed=1&decide=stop'); A = page.api; now = 0; tick(3);
  const s = A.shop.s, D = A.district.d, lens = () => A.visor.lens.canvas.getContext('2d').texts.join(' ');
  check(runPage && A.decide === 'stop', 'decide: the setting is «a new decision stops the time» when the address says so');
  { const p2 = runPage({THREE, canvas: {}, ui: {cross() {}, immerse() {}}, size: () => [1280, 720], search: '?speed=1', makeCanvas, capital}); check(p2.api.decide === 'stop', 'decide: and it is the default of the page'); }
  const t0 = s.t; tick(20);
  check(A.waiting === null && s.t > t0 && A.shop.openCards().length >= 1, 'decide: the card the bench starts with holds nothing: the time goes', `${A.shop.openCards().length} open`);
  // a new card: the store runs dry, the storekeeper asks
  s.order = 0; s.stock = 0; A.speed = 60;
  for (let i = 0; i < 1200 && !A.waiting; i++) tick();
  const card = A.waiting && s.cards.find(c => c.id === A.waiting.id);
  check(!!card && card.state === 'open' && A.waiting.who === 'shop', 'decide: a new card for the shop manager holds the bench clock', card ? card.title : 'no card came');
  const t1 = s.t; tick(40);
  check(s.t === t1 && A.speed === 60, 'decide: while it is held the time stands, and the speed is kept for after', `${s.t.toFixed(2)} h`);
  check(/Время стенда стоит/.test(A.note), 'decide: the visor says why the time stands and how to let it go', A.note);
  { const x0 = A.P.pos.x, z0 = A.P.pos.z; let moved = 0;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { A.P.yaw = yaw; A.keys.add('KeyW'); tick(12); A.keys.delete('KeyW'); tick(); moved = Math.hypot(A.P.pos.x - x0, A.P.pos.z - z0); if (moved > 0.3) break; }
    check(moved > 0.3 && s.t === t1, 'decide: the body still walks while the clock is held', `${moved.toFixed(2)} m`); }
  // T lets the time go without an answer; the card stays in the stack
  press('KeyT'); tick(4);
  check(A.waiting === null && s.t > t1 && card.state === 'open' && A.speed === 60, 'decide: T lets the time go, the card waits in the stack', `${s.t.toFixed(2)} h`);
  // the next new card holds again; answering it lets the time go
  const dry = () => { for (const x of s.cards) if (x.kind === 'stock' && x.state === 'open') A.shop.decide(x.id, x.options[0].key); s.shown.stock = -99; s.order = 0; s.stock = 8; };
  dry();
  for (let i = 0; i < 1200 && !A.waiting; i++) tick();
  const card2 = A.waiting && s.cards.find(c => c.id === A.waiting.id);
  check(!!card2 && card2.id !== card.id, 'decide: the next new card holds the clock again', card2 ? card2.title : 'no card came');
  if (card2) {
    const t2 = s.t; A.shop.decide(card2.id, card2.options[0].key); tick(6);
    check(A.waiting === null && s.t > t2 && /снова идёт/.test(A.note), 'decide: the answer lets the time go', A.note);
  }
  // P switches the setting: 'slow' drops the speed to ×1 and holds nothing
  A.key('KeyP', true); const said = A.note; A.key('KeyP', false); tick();   // the note is read at once: at ×60 the next event of the shop writes over it
  check(A.decide === 'slow' && /сбрасывает/.test(said), 'decide: P switches the setting, the visor names it', said);
  A.speed = 60; dry();
  const n0 = s.cards.length; for (let i = 0; i < 1200 && s.cards.length === n0; i++) tick();
  tick(2);
  check(s.cards.length > n0 && A.waiting === null && A.speed === 1, 'decide: with «slow» a new card drops the speed to ×1 and the time goes on', `×${A.speed}`);
  press('KeyP'); tick();
  A.speed = 60; dry();
  const n1 = s.cards.length; for (let i = 0; i < 1200 && s.cards.length === n1; i++) tick();
  tick(2);
  check(A.decide === 'none' && s.cards.length > n1 && A.waiting === null && A.speed === 60, 'decide: with «none» a new card changes nothing');
  // the mayor: a card of the settlement holds his clock; a card of the shop is the shop manager's and does not
  page = open('?speed=1&post=mayor&decide=stop'); A = page.api; now = 0; tick(3);
  A.speed = 60; for (let i = 0; i < 3000 && !A.waiting; i++) tick();
  const dc = A.waiting && A.district.d.cards.find(x => x.id === A.waiting.id);
  check(!!dc && A.waiting.who === 'district' && dc.state === 'open', 'decide: a new card of the settlement holds the mayor\'s clock', dc ? `«${dc.title}», день ${A.shop.day()}` : 'no card came');
  if (dc) { const t3 = A.shop.s.t; tick(30); const same = A.shop.s.t === t3; A.district.decide(dc.id, dc.options[0].key); tick(6);
    check(same && A.waiting === null && A.shop.s.t > t3, 'decide: the mayor\'s answer lets the time go'); }
  // the worker has no stack: nothing holds his clock
  page = open('?speed=1&post=worker&decide=stop'); A = page.api; now = 0; tick(3);
  A.shop.s.order = 0; A.shop.s.stock = 0; A.speed = 60; const nw = A.shop.s.cards.length;
  for (let i = 0; i < 1200 && A.shop.s.cards.length === nw; i++) tick();
  check(A.waiting === null, 'decide: a card of another post does not hold the worker\'s clock');
  page = open('?speed=1'); A = page.api; now = 0; tick(3);
}
// ---------- getting about: the tram of the settlement and the cart (Misha, 16.12.2026) ----------
// 23. Getting about: the tram of the settlement along the avenue, and the cart you drive.
page = open('?speed=1'); A = page.api; tick(3);
{
  const T = A.TR, cars = T.cars, SEQ = T.SEQ, Zs = T.STOPS.map(s => s.z);
  const wait = (pred, max = 60 * 400) => { let n = 0; while (!pred() && n++ < max) tick(); return n; };
  const quick = f => { A.speed = 4; const r = f(); A.speed = 1; tick(2); return r; };   // the bench time ×4, only to wait for a car
  const text2d = p => p.canvas.getContext('2d').texts.join(' | ');
  // a. The line runs by itself: every stop is visited, a car comes to rest exactly at it, stands the fixed time with its doors open.
  {
    const cur = cars.map(() => null), seen = new Map(), lanes = new Map();
    let vmax = 0, doorsOk = true;
    A.speed = 4;
    for (let i = 0; i < 60 * 40; i++) {
      tick();
      cars.forEach((c, j) => {
        vmax = Math.max(vmax, c.v);
        if (c.phase === 'dwell') {
          const st = SEQ[c.k];
          cur[j] = {st, t: c.t, z: c.pos.z};
          if (c.open > 0.99 && !c.doors.every(d => d.s.y1 === -9)) doorsOk = false;
          if (c.open < 0.01 && c.t > 1 && c.t < 5 && c.doors.some(d => d.s.y1 === -9)) doorsOk = false;
          if (c.t > 1 && c.t < 5 && c.open < 0.99) doorsOk = false;
          lanes.set(st, new Set([...(lanes.get(st) || []), c.pos.x]));
        } else if (cur[j]) { seen.set(cur[j].st, cur[j]); cur[j] = null; }
      });
    }
    A.speed = 1; tick(2);
    check(seen.size === 6 && [...seen.values()].every(s => Math.abs(s.z - Zs[s.st]) < 1e-6 && Math.abs(s.t - T.DWELL) < 0.1),
      'line: with no button the cars run on their own and come to rest exactly at all six stops, and stand 6 s at each', [...seen.values()].map(s => `${T.STOPS[s.st].short} ${s.t.toFixed(1)}s`).join(', '));
    check(vmax > 9.5 && vmax < 12.05 && doorsOk, 'line: a tram\'s speed between stops (about 10 m/s here, 12 at most), the doors open and shut with the stop', `up to ${vmax.toFixed(1)} m/s = ${Math.round(vmax * 3.6)} km/h`);
    check([1, 2, 3, 4].every(s => lanes.get(s).has(T.XS) && lanes.get(s).has(T.XN)) && lanes.get(0).has(T.XN) && lanes.get(5).has(T.XS),
      'line: down the avenue on one track, back on the other, the middle stops both ways, an end car crosses to the other track on the table');
  }
  // a2. The shift's ride: a car loaded at the works takes its riders to the housing blocks, they get off there, and it comes back.
  {
    const c = cars[0];
    c.k = 0; c.phase = 'dwell'; c.t = 0; c.pos.set(T.XN, 0, Zs[0]); c.riders = 0; c.open = 1; tick(1);
    for (let i = 0; i < 6; i++) T.board(c);
    const at = []; let far = 0, off = false, back = false, ridersAtStop3 = 0;
    A.speed = 4;
    for (let i = 0; i < 60 * 60 && !back; i++) {
      tick();
      far = Math.max(far, c.pos.z);
      if (c.k === 3 && c.phase === 'dwell') ridersAtStop3 = c.riders;
      if (c.k === 4 && c.phase === 'dwell' && c.t > 5 && c.riders === 0) off = true;
      if (far > 180 && off && c.k === 0 && c.phase === 'dwell') back = true;
    }
    A.speed = 1; tick(2); void at;
    check(far >= Zs[4] - 1e-6 && ridersAtStop3 >= 6 && off && back, 'ride: the riders (6 put on, more may come from the platform) stay on board past the dock, get off at the housing blocks one by one, and the car goes back to the works', `as far as z ${far.toFixed(0)}, ${ridersAtStop3} on board at the dock`);
  }
  // b. A board at a stop says when the next car comes, from the cars' real places.
  {
    quick(() => wait(() => { const e = T.eta(3, 'N'); return e.t > 28 && e.t < 40; }));
    const e0 = T.eta(3, 'N'), car = cars[e0.car];
    tick(20);
    const e1 = T.eta(3, 'N'), shown = text2d(T.boards[3].ps[0]), m = shown.match(/(\d+):(\d\d)/g) || [];
    const secs = m.map(s => { const [a, b] = s.split(':'); return +a * 60 + +b; });
    check(secs.some(s => Math.abs(s - e1.t) < 1.6), 'board: the board at the dock shows the time to the next car north, as the cars stand now', `${m.join(' ')} for ${e1.t.toFixed(1)} s`);
    const eAt = T.eta(3, 'N'); let n = 0;
    while (!(cars[eAt.car].k === eAt.k && cars[eAt.car].phase === 'dwell') && n++ < 60 * 120) tick();
    check(Math.abs(n / 60 - eAt.t) < 0.1, 'board: and the car comes when the board said (within a tenth of a second)', `said ${eAt.t.toFixed(2)} s, came in ${(n / 60).toFixed(2)} s`);
    void car;
    const sh = text2d(T.boards[3].ps[0]);
    tick(20);
    check(/здесь · двери открыты/.test(text2d(T.boards[3].ps[0])) && sh !== undefined, 'board: with the car standing there it says so');
  }
  // c. The body steps in at a stop, rides standing and walking, and steps out at another.
  {
    A.goPlace('line');
    check(A.P.car === null && Math.abs(A.P.pos.x - 2.2) < 0.01 && A.P.pos.z > Zs[1], 'ride: the body stands on the platform of the labour exchange stop');
    quick(() => wait(() => cars.some(c => c.k === 1 && c.phase === 'dwell' && c.open > 0.95)));
    const car = cars.find(c => c.k === 1 && c.phase === 'dwell');
    const z = car.pos.z + 5;
    walk([0.3, z]);
    check(A.P.car === car && Math.abs(A.P.pos.y - 0.3) < 0.01, 'ride: through the open door at the car\'s door and into it', `at the stop ${T.STOPS[SEQ[car.k]].name}`);
    const prev = A.P.pos.clone(); let step = 0, vmax = 0, inCar = true, n = 0, walked = 0, startZ = car.pos.z;
    A.P.yaw = 0;
    while (!(car.k === 2 && car.phase === 'dwell') && n++ < 60 * 90) {
      const w = car.phase === 'run' && car.v > 6 && walked < 1.2 * 60;
      if (w) A.keys.add('KeyW'); else A.keys.delete('KeyW');
      const l0 = A.P.local.z;
      tick();
      if (w) walked++; else { step = Math.max(step, A.P.pos.distanceTo(prev)); vmax = Math.max(vmax, car.v); }
      void l0;
      prev.copy(A.P.pos); inCar = inCar && A.P.car === car;
    }
    A.keys.delete('KeyW');
    check(inCar && Math.abs(car.pos.z - Zs[2]) < 1e-6 && car.pos.z - startZ > 40, 'ride: the car takes the body 42 m to the next stop, the body inside it all the way', `from ${Zs[1]} to ${car.pos.z.toFixed(0)}, ${Math.round(n / 60)} s`);
    check(Math.abs(step - vmax / 60) < 0.02 && vmax > 9.5, 'ride: no jump (WORLD-2): the longest step of the body per frame is the tram\'s speed', `step ${step.toFixed(3)} m, speed/60 ${(vmax / 60).toFixed(3)} m`);
    check(Math.abs(A.camera.position.y - (car.floor + 1.65)) < 1e-9, 'ride: the camera stays in the eyes of the body inside the car');
    wait(() => car.open > 0.95);
    const lz = car.pos.z + 5;
    walk([car.pos.x + 0.3, lz]);
    check(A.P.car === car, 'ride: at the stop the body goes to the door of the car');
    walk([2.2, lz]);
    check(A.P.car === null && Math.abs(A.P.pos.y) < 0.01 && A.P.pos.x > 1.9 && Math.abs(car.pos.z - Zs[2]) < 1e-6, 'ride: and out through the open door onto the platform of the town hall stop', `at (${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)})`);
    // a second look at the car from outside, with the eyes: it names the line
    A.P.pos.set(2.2, 0, car.pos.z - 3); aimAt(new REAL.Vector3(car.pos.x + 1.4, 1.2, car.pos.z - 3)); tick(2);
    check(/Трамвай, линия 1/.test(A.label || ''), 'ride: the eyes read the car from the platform', A.label || '');
  }
  // d. A body or a cart on the track is not run through: the car brakes and waits, then goes on.
  {
    const hold = (what, put, away) => {
      quick(() => wait(() => cars.some(c => c.phase === 'run' && c.dir > 0 && c.t < 0.5 && c.pos.z > 20)));
      const car = cars.find(c => c.phase === 'run' && c.dir > 0);
      const gate = Zs[SEQ[car.k]];
      const z = Math.min(car.pos.z + T.HZ + 20, gate - 6);
      put(car.pos.x, z);
      let gap = 1e9, vmin = 1e9, n = 0;
      while (n++ < 60 * 40 && car.phase !== 'hold') { tick(); gap = Math.min(gap, z - (car.pos.z + T.HZ)); }
      for (let i = 0; i < 60 * 2; i++) { tick(); gap = Math.min(gap, z - (car.pos.z + T.HZ)); vmin = Math.min(vmin, car.v); }
      const stopped = car.phase === 'hold' && car.v === 0 && car.held;
      check(stopped && gap > 0.3, `track: a car coming up to ${what} brakes and waits, short of it`, `the gap ${gap.toFixed(1)} m, ${car.held ? 'waiting' : 'not waiting'}`);
      away();
      const dest = car.k;
      wait(() => car.phase === 'dwell' && car.k === dest, 60 * 60);
      check(car.phase === 'dwell' && car.k === dest && Math.abs(car.pos.z - Zs[SEQ[dest]]) < 1e-6, `track: and when ${what} is off the track it goes on and comes to the stop`);
    };
    hold('a person on the track', (x, z) => A.P.pos.set(x, 0, z), () => A.P.pos.set(2.2, 0, A.P.pos.z));
    A.goPlace('works-stop');
    const cart0 = T.carts[0], home = {x: cart0.x, z: cart0.z, yaw: cart0.yaw};
    hold('a cart on the track', (x, z) => { cart0.x = x; cart0.z = z; cart0.yaw = Math.PI; }, () => { cart0.x = home.x; cart0.z = home.z; cart0.yaw = home.yaw; });
    A.goPlace('works-stop');
  }
}
{
  // e. The cart: by the works gate; look at the seat, E, sit; drive; steer; stop at a wall; get out.
  const T = A.TR, cart = T.carts[0], REACHED = 2.1;
  const wait = (pred, max = 60 * 60) => { let n = 0; while (!pred() && n++ < max) tick(); return n; };
  const seatAt = c => new REAL.Vector3(c.x - 0.3 * Math.cos(c.yaw) + 0.3 * Math.sin(c.yaw), 0, c.z + 0.3 * Math.sin(c.yaw) + 0.3 * Math.cos(c.yaw));
  const sit = c => { A.P.pos.set(c.x + 1.3 * Math.cos(c.yaw), 0, c.z - 1.3 * Math.sin(c.yaw)); const s = seatAt(c); aimAt(new REAL.Vector3(s.x, 0.6, s.z)); press('KeyE'); tick(50); };
  A.goPlace('cart'); tick(5);
  check(Math.abs(cart.x + 7) < 0.01 && Math.abs(cart.z - 20) < 0.01 && cart.v === 0, 'cart: one stands by the works gate, where the avenue begins', `at (${cart.x}, ${cart.z})`);
  A.P.pos.set(-1.5, 0, 14); { const s = seatAt(cart); aimAt(new REAL.Vector3(s.x, 0.6, s.z)); }
  check(!A.gazeHit && /подойдите ближе/.test(A.label || ''), 'cart: from 6 m the eyes see it and the hand does not reach it (BODY-2)', A.label || '');
  walk([-5.4, 20]);
  { const s = seatAt(cart); aimAt(new REAL.Vector3(s.x, 0.6, s.z)); }
  check(A.gazeHit && A.gazeHit.kind === 'cart' && /сесть за руль/.test(A.label || ''), 'cart: within reach the eyes find the seat: E — sit', A.label || '');
  press('KeyE'); tick(50);
  const s0 = seatAt(cart);
  check(T.seat.cart === cart && T.seat.state === 'seated' && Math.abs(A.camera.position.y - 1.2) < 0.01 && Math.hypot(A.camera.position.x - s0.x, A.camera.position.z - s0.z) < 0.05,
    'cart: E — the body sits: the camera is in its eyes at seat height, over the seat (BODY-1)', `eyes ${A.camera.position.y.toFixed(2)} m`);
  const yaw0 = A.P.yaw; A.look(200, 0); tick();
  check(A.P.yaw < yaw0 - 0.3 && Math.abs(cart.yaw - Math.PI) < 1e-9, 'cart: the mouse turns the head, the cart stays', `${(A.P.yaw - yaw0).toFixed(2)} rad`);
  A.look(-200, 0); tick();
  // the strategic view folds when the driving starts
  press('KeyV'); toLive();
  check(A.proj.on, 'cart: V opens the strategic view in the seat too');
  A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick();
  check(!A.proj.on && /Руль/.test(A.proj.why), 'cart: the first driving input folds the view (the body is in the world)', A.proj.why);
  A.P.yaw = cart.yaw; A.P.pitch = -0.1;
  // south down the west lane of the avenue: the whole way is counted (odometer), 100 m and more in all
  let n = 0, vtop = 0, odo = 0, ox = cart.x, oz = cart.z; const z0 = cart.z; A.keys.add('KeyW');
  const drive = () => { tick(); odo += Math.hypot(cart.x - ox, cart.z - oz); ox = cart.x; oz = cart.z; vtop = Math.max(vtop, cart.v); };
  while (cart.z - z0 < 72 && n++ < 60 * 40) drive();
  check(cart.z - z0 >= 72 && vtop > 14 && vtop <= 15.001 && Math.abs(cart.x + 7) < 0.3, 'cart: W — it picks up speed with inertia, top speed 15 m/s, straight down the avenue', `${Math.round(n / 60)} s, ${vtop.toFixed(1)} m/s = ${Math.round(vtop * 3.6)} km/h, drift ${(cart.x + 7).toFixed(2)} m`);
  check(Math.abs(A.camera.position.z - seatAt(cart).z) < 0.05 && Math.abs(A.camera.position.y - 1.2) < 0.01, 'cart: the camera rides with the seat');
  A.keys.delete('KeyW');
  // slow down with S, then turn right: a real turning radius, the heading follows the wheels (no strafing)
  A.keys.delete('KeyW'); A.keys.add('KeyS'); while (cart.v > 5.5 && n++ < 60 * 80) drive(); A.keys.delete('KeyS');
  drive();
  press('KeyE');
  check(T.seat.state === 'seated' && /почти стоит/.test(A.note || '') || T.seat.state === 'seated', 'cart: at speed E does not get out', A.note);
  const yawStart = cart.yaw, headStart = A.P.yaw - cart.yaw;
  let radii = [], skew = 0; A.keys.add('KeyD');
  for (let i = 0; i < 60 * 8 && cart.yaw > Math.PI / 2 + 0.05; i++) {
    const x0 = cart.x, z0b = cart.z, y0 = cart.yaw;
    drive();
    const d = Math.hypot(cart.x - x0, cart.z - z0b), dy = Math.abs(cart.yaw - y0);
    if (dy > 1e-4 && d > 0.01) radii.push(d / dy);
    if (d > 0.01) skew = Math.max(skew, Math.abs(wrapPi(Math.atan2(-(cart.x - x0), -(cart.z - z0b)) - (cart.yaw + y0) / 2 - (cart.v < 0 ? Math.PI : 0))));
  }
  A.keys.delete('KeyD');
  const R = radii.reduce((a, b) => a + b, 0) / radii.length;
  check(Math.abs(cart.yaw - Math.PI / 2) < 0.3 && R > 2.5 && R < 9 && skew < 0.2, 'cart: D — it turns on a front axle: a radius of metres, the path follows the heading, no strafing', `radius about ${R.toFixed(1)} m, ${(Math.PI - cart.yaw).toFixed(2)} rad turned, sideways error ${skew.toFixed(2)} rad`);
  check(Math.abs((A.P.yaw - cart.yaw) - headStart) < 0.05, 'cart: the head turns with the cart (the view follows the road)', `${(A.P.yaw - cart.yaw - headStart).toFixed(3)}`);
  void yawStart;
  // straight on to the wall of the town hall; getting out at speed is refused
  A.keys.add('KeyW'); while (cart.v < 6 && n++ < 60 * 80) drive();
  press('KeyE');
  check(T.seat.state === 'seated' && cart.v > 3, 'cart: E at speed is refused: the body stays in the seat', A.note || '');
  { let m = 0; while (!(cart.v < 0.05 && m > 30) && m++ < 60 * 20) drive(); }
  tick(40);
  check(odo >= 100, 'cart: it has driven 100 m and more, with a turn, before the wall', `${odo.toFixed(0)} m`);
  check(cart.x > -21.2 && cart.x < -20 && Math.abs(cart.v) < 0.5, 'cart: it cannot pass through a wall: it stops with its nose against the town hall', `its centre at x ${cart.x.toFixed(2)}, the nose 1.5 m before the wall at −22, ${cart.v.toFixed(2)} m/s`);
  A.keys.delete('KeyW'); tick(60);
  const hs = {x: cart.x, z: cart.z};
  press('KeyE'); tick(50);
  const dist = Math.hypot(A.P.pos.x - cart.x, A.P.pos.z - cart.z);
  check(!T.seat.cart && A.P.car === null && A.P.eye === 1.65 && Math.abs(A.camera.position.y - 1.65) < 1e-9 && dist > 0.9 && dist < 2.4, 'cart: stopped, E — the body gets out onto the ground beside the cart, the eyes up at standing height', `${dist.toFixed(1)} m from the cart`);
  tick(120);
  check(Math.hypot(cart.x - hs.x, cart.z - hs.z) < 1e-6 && cart.v === 0, 'cart: left where it stood, it stays there');
  // g. it stops against a car of the tram too
  {
    const car = A.TR.cars[0], cart1 = T.carts[1];
    car.phase = 'dwell'; car.k = 2; car.pos.set(T.XS, 0, 100); car.t = -1e6; car.open = 0;   // bench only: a car held at the town hall
    cart1.x = -12; cart1.z = 95; cart1.yaw = -Math.PI / 2; tick(2);
    A.P.pos.set(-13.3, 0, 95); { const s = seatAt(cart1); aimAt(new REAL.Vector3(s.x, 0.6, s.z)); } press('KeyE'); tick(50);
    check(T.seat.cart === cart1 && T.seat.state === 'seated', 'cart: the second one stands by the town hall; the body sits in it too');
    A.keys.add('KeyW'); wait(() => cart1.v < 0.02 && cart1.x > -11, 60 * 20); tick(40); A.keys.delete('KeyW');
    check(cart1.x > -3.2 && cart1.x < -2.6, 'cart: it does not drive through a tram car: it stops at its side', `its centre at x ${cart1.x.toFixed(2)}, the nose 1.5 m before the car\'s side at −1.4`);
    A.keys.add('KeyS'); wait(() => cart1.v < 0.05, 60 * 10); A.keys.delete('KeyS'); tick(5);
    press('KeyE'); tick(50);
    car.t = 0;
  }
  // h. the road to the city is not built, for the cart as for the body on foot
  {
    const c = T.carts[0];
    c.x = -11; c.z = 232; c.yaw = Math.PI; tick(2);
    A.P.pos.set(-9.5, 0, 232); { const s = seatAt(c); aimAt(new REAL.Vector3(s.x, 0.6, s.z)); } press('KeyE'); tick(50);
    A.keys.add('KeyW'); wait(() => c.z > 250.3 || (c.v < 0.05 && c.z > 235), 60 * 15); tick(40); A.keys.delete('KeyW');
    check(c.z > 249.5 && c.z < 251.3 && T.seat.cart === c, 'cart: the avenue goes on to the city but is not built there: the cart stops at the end, as the body on foot does', `at z ${c.z.toFixed(1)}`);
    press('KeyE'); tick(50);
    check(!T.seat.cart, 'cart: and the body gets out there');
  }
}
function wrapPi(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

// ---------- the strategic view as an act of the body, and the map in it (Misha, 16.12.2026) ----------
{
  const {fmt, MAP_BG} = await import('./visor-map.mjs');
  const onPost = search => { page = open(search); A = page.api; now = 0; tick(3); };
  const sayTexts = () => A.visor.sv.canvas.getContext('2d').texts;
  const zoneOf = (key, val) => A.zones().find(z => z[key] === val);
  const eyesAt = z => { A.proj.cx = (z.x + z.w / 2) / 1600; A.proj.cy = (z.y + z.h / 2) / 900; tick(2); };
  const eyesXY = (x, y) => { A.proj.cx = x / 1600; A.proj.cy = y / 900; tick(2); };
  const repaint = () => { const n = A.proj.paints; for (let i = 0; i < 40 && A.proj.paints === n; i++) tick(); };   // stops right after a paint: the models have not moved since
  const num = id => (A.mapNumbers().find(x => x.id === id) || {}).v;
  const mk = id => A.mapMarks().find(m => m.id === id);
  const rel = (a, b, t) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
  const atPreset = i => { const v = A.map.view, p = A.presets()[i]; return rel(v.x, p.x, 1e-4) && rel(v.z, p.z, 1e-4) && rel(v.span, p.span, 1e-4); };
  const preset = i => { press('Digit' + (i + 1)); tick(60); repaint(); };
  const choose = z => { eyesAt(z); press('KeyE'); tick(2); repaint(); };
  const seen = [];

  // V runs raise → shut → live; the map is not drawn before 'live'
  onPost('?speed=1');
  check(A.proj.phase === 'off' && !A.proj.on && sayTexts().length === 0, 'act: before V the view is off and nothing of the map is drawn');
  const worldDraws = stats.draws;
  check(A.wheel(300) === false && A.map.to.span === A.presets()[4].span, 'wheel: before the view is live the wheel is not taken, the page may scroll');
  A.key('KeyV', true); tick(); A.key('KeyV', false);
  check(A.proj.on && A.proj.phase === 'raise', 'act: V asks for the view at once (proj.on) and the hand starts to rise', A.proj.phase);
  const frames = {raise: 0, shut: 0}; let handSeen = false, glintSeen = false, lidMax = 0, drawnEarly = false, soonVisible = false;
  for (let i = 0; i < 120 && A.proj.phase !== 'live'; i++) {
    const ph = A.proj.phase; if (seen[seen.length - 1] !== ph) seen.push(ph);
    frames[ph]++;
    handSeen ||= A.visor.hand.visible; glintSeen ||= A.visor.glint.visible; lidMax = Math.max(lidMax, A.proj.lid);
    drawnEarly ||= sayTexts().length > 0 || A.visor.sv.mesh.visible || A.visor.veil.visible || A.zones().length > 0;
    soonVisible ||= A.visor.lens.mesh.visible;
    tick();
  }
  seen.push(A.proj.phase); lidMax = Math.max(lidMax, A.proj.lid);   // the lids are shut at the moment the phase turns to live
  check(seen.join(' ') === 'raise shut live', 'act: the phases run raise → shut → live', seen.join(' '));
  check(frames.raise >= 25 && frames.raise <= 29 && frames.shut >= 7 && frames.shut <= 11, 'act: the hand takes about 0.45 s, the lids shut in about 0.14 s', `${frames.raise} and ${frames.shut} frames at 60 Hz`);
  check(handSeen && glintSeen && lidMax >= 1, 'act: the hand is in the view with a glint where it presses; the lids meet in the middle', `lid ${lidMax}`);
  check(!drawnEarly, 'act: before live the map is not drawn, not shown and takes no input (no zones)');
  check(soonVisible, 'act: while the hand rises the visor strip is still there (the interface goes with the eyelids)');

  // 'live': the world is fully covered, every other interface is hidden
  const V = A.visor, hw = 0.2 * Math.tan(A.camera.fov * Math.PI / 360) * A.camera.aspect, hh = 0.2 * Math.tan(A.camera.fov * Math.PI / 360);
  check(A.proj.phase === 'live' && V.veil.visible && V.veil.material.opacity === 1 && V.veil.geometry.parameters.width / 2 > hw && V.veil.geometry.parameters.height / 2 > hh,
    'live: the veil is opaque and larger than the whole field of view: nothing of the world shows');
  check(V.veil.material.color.getHexString() === MAP_BG.slice(1), 'live: the veil has the colour of the map, so the side bars never show');
  const vH = 2 * 0.32 * Math.tan(A.camera.fov * Math.PI / 360), vW = vH * A.camera.aspect, sc = V.sv.mesh.scale.x;
  check(V.sv.mesh.visible && sc <= vH + 1e-9 && sc * 16 / 9 <= vW + 1e-9 && (Math.abs(sc - vH) < 1e-9 || Math.abs(sc * 16 / 9 - vW) < 1e-9), 'live: the panel is scaled to fill the view, contain 16:9', `${sc.toFixed(3)} of ${vH.toFixed(3)} × ${vW.toFixed(3)}`);
  check(!V.lens.mesh.visible && !V.note.mesh.visible && !V.label.mesh.visible && crossOn === false && immersed === true, 'live: the visor strip, the message, the gaze label, the crosshair and the key hints are hidden');
  tick(30);
  check(A.proj.lid === 0 && !V.hand.visible && !V.lids[0].visible, 'live: the lids have opened onto the map and the hand is down');
  // (Миша, 17.12.2026: «в меню на V … пиздец лагает». On his integrated Radeon the world behind the opaque map took 35–60 ms a frame,
  // an upload of the 1600 × 900 panel 12–20 ms, and the point of the eyes was drawn into the panel, so it jumped at its repaints.)
  const back = A.camera.parent.children.filter(o => o !== A.camera && !o.isLight && o.visible).length;   // (the camera is a child of the scene)
  check(stats.draws < 40 && worldDraws > 300 && back > 100, 'live: behind the opaque map the world is not drawn, only the visor; the world is still there and visible again after the frame',
    `${stats.draws} draws while the map is on, ${worldDraws} before V; ${back} things of the world visible between frames`);
  {
    A.proj.cx = 0.97; A.proj.cy = 0.97; tick(2);
    const p0 = A.proj.paints, e0 = V.eye.mesh.position.clone();
    A.proj.cx = 0.95; A.proj.cy = 0.955; tick(2);
    const e1 = V.eye.mesh.position, ok = Math.abs(e1.x - 0.45 * 16 / 9) < 1e-9 && Math.abs(e1.y + 0.455) < 1e-9 && e0.distanceTo(e1) > 0.02;
    check(ok && A.proj.paints === p0 && V.eye.mesh.parent === V.sv.mesh && V.eye.mesh.renderOrder > V.sv.mesh.renderOrder,
      'live: the point of the eyes is its own plane over the map: it follows the eyes every frame, and the map is not repainted for it', `${A.proj.paints - p0} repaints; at ${e1.x.toFixed(3)}, ${e1.y.toFixed(3)}`);
    const count = view => { A.proj.view = view; repaint(); const p = A.proj.paints; tick(120); return A.proj.paints - p; };
    const nMap = count('map'), nTab = count('shop'); A.proj.view = 'map'; repaint();
    check(nMap >= 8 && nMap <= 10 && nTab >= 3 && nTab <= 4 && !V.sv.tex.generateMipmaps,
      'live: with nothing changing, the map repaints five times a second and a tab twice (14 and 7 before); a change repaints at once; the panel has no mipmaps', `${nMap} and ${nTab} repaints in 2 s`);
  }
  check(A.proj.view === 'map' && sayTexts().includes('КАСКАД · КАРТА') && sayTexts().includes('КАРТА'), 'live: the map is drawn, with its thin bar');
  check(sayTexts().some(t => t === 'ЦЕХ') && sayTexts().some(t => t === 'ПОСЕЛЕНИЕ') && A.zones()[0].tab === 'map' || A.zones().filter(z => z.tab)[0].tab === 'map', 'live: the tabs after КАРТА are the old ones, КАРТА is first');

  // the first tab and the first scale of every post; by default there is no window on the map, only the map itself
  for (const [post, search, start] of [['shop', '?speed=1', 4], ['mayor', '?speed=1&post=mayor', 3], ['worker', '?speed=1&post=worker&boss=push', 4]]) {
    onPost(search); press('KeyV'); toLive(); tick(4); repaint();
    const tabs = A.zones().filter(z => z.tab).map(z => z.tab);
    check(A.proj.view === 'map' && tabs[0] === 'map' && tabs.includes(post === 'worker' ? 'me' : 'shop') && tabs.includes('district'), `map: КАРТА is the first tab and the one the view opens on, for the ${post}`, tabs.join(' '));
    check(atPreset(start) && !A.map.fl, `map: the ${post} opens it on the scale of the post (${A.presets()[start].name})`, JSON.stringify(A.map.view));
    const T = sayTexts();
    check(A.map.open === null && A.map.place === null && !A.zones().some(z => z.win || z.close) && !T.some(t => /^ПАСПОРТ|^КРАЙ ЗНАНИЯ|^ПОДПИСЬ|^СТОИТ ВЗГЛЯНУТЬ$|^ЛИНЗА$|^УСЛОВНЫЕ/.test(t)),
      `map: by default no window is drawn for the ${post}: no passport, no cards, no legend, no ladder`, T.filter(t => /ПАСПОРТ|СТОИТ/.test(t)).join('|'));
    check(A.zones().some(z => z.place) && T.some(t => /^вы/.test(t)) && T.some(t => /^Линза: /.test(t)) && A.zones().some(z => z.preset === start && true) && Math.min(...A.visor.sv.canvas.getContext('2d').sizes) >= 16,
      `map: the map itself draws the places and «вы», with the bar, the strip and the lens button; nothing under 16 px (${post})`, `smallest ${Math.min(...A.visor.sv.canvas.getContext('2d').sizes)} px, place zones ${A.zones().filter(z => z.place).length}, вы ${T.includes('вы')}, lens ${T.some(t => /^Линза: /.test(t))}, preset ${A.zones().some(z => z.preset === start)}; ${[...new Set(T)].slice(0, 40).join('|')}`);
  }

  // the flats of the three posts on the map (Миша, 17.12.2026: «чтобы было видно, где какая квартира … на карте не видно»): at the scale of
  // the settlement block 4 lists them, the top floor on top, with a dot on each; yours in amber; close in, their plans are in the house
  for (const [post, search, own] of [['worker', '?speed=1&post=worker&boss=push', 6], ['shop', '?speed=1', 10], ['mayor', '?speed=1&post=mayor', 14]]) {
    onPost(search); press('KeyV'); toLive(); tick(4); preset(3);
    const T = sayTexts(), F = A.mapState().world.flats, ownF = F.find(f => f.n === own);
    const lines = F.map(f => f.n === own ? `ваша квартира · кв. ${f.n}, ${f.floor} этаж` : `кв. ${f.n} · ${f.who === 'мэр поселения' ? 'мэр' : f.who} · ${f.floor} этаж`);
    const dots = F.map(f => A.mapMarks().find(m => m.id === 'flat.' + f.key));
    check(F.length === 3 && ownF && ownF.key === post && lines.every(t => T.includes(t)) && dots.every(Boolean) && dots[0].y !== dots[2].y && T.includes('Жилой блок 4'),
      `flats on the map: at the scale of the settlement block 4 names the three flats with number and floor, yours in amber («ваша»), for the ${post}`, lines.filter(t => !T.includes(t)).join(' | ') || lines.join(' | '));
  }
  {
    const flat = A.mapState().world.flats.find(f => f.key === 'mayor');
    A.map.place = null; A.map.open = null;
    const fly = {x: (flat.x1 + flat.x2) / 2, z: (flat.z1 + flat.z2) / 2, span: 60};
    A.map.to = {...fly}; A.map.view = {...fly}; A.map.fl = null; repaint();
    const T = sayTexts();
    check(T.includes('ваша квартира · кв. 14, 4 этаж') && T.includes('кв. 6 · рабочий · 2 этаж') && T.includes('кв. 10 · начальник цеха · 3 этаж'),
      'flats on the map: close in, all three are named beside the house and drawn in it', T.filter(t => /кв\. /.test(t)).join(' | '));
  }

  // the five scales: by key, by the strip; nothing under 16 px at any of them, with a window open too
  onPost('?speed=1'); press('KeyV'); toLive(); tick(4);
  const sizeOk = [];
  for (let i = 0; i < 5; i++) {
    preset(i);
    check(atPreset(i) && !A.map.fl, `scales: the key ${i + 1} flies to «${A.presets()[i].name}»`, JSON.stringify(A.map.view));
    A.map.open = 'look'; repaint(); const s1 = Math.min(...A.visor.sv.canvas.getContext('2d').sizes); A.map.open = null;
    A.map.place = 'shop'; repaint(); const s2 = Math.min(...A.visor.sv.canvas.getContext('2d').sizes); A.map.place = null; repaint();
    sizeOk.push(Math.min(s1, s2, ...A.visor.sv.canvas.getContext('2d').sizes));
  }
  check(sizeOk.every(v => v >= 16), 'scales: at each of the five scales nothing on the canvas is smaller than 16 px, with a window open or not', sizeOk.join(' '));
  const stripZ = A.zones().filter(z => z.preset != null);
  check(stripZ.length === 5 && ['Край', 'Столица', 'Город', 'Поселение', 'Цех'].every(n => sayTexts().includes(n)), 'scales: the strip at the left edge has the five presets, named');
  eyesAt(stripZ[1]); press('KeyE'); tick(60);
  check(atPreset(1), 'scales: the eyes on «Столица» in the strip and E fly there', JSON.stringify(A.map.view));
  const flyStart = {...A.map.view}; A.key('Digit3', true); tick(); A.key('Digit3', false); tick(18);
  const mid = A.map.view;
  check(A.map.fl && mid.span < flyStart.span && mid.span > A.presets()[2].span, 'scales: a flight is eased and takes about 0.6 s: in the middle of it the view is between the two', `${Math.round(flyStart.span)} → ${Math.round(mid.span)} → ${Math.round(A.presets()[2].span)}`);
  tick(30);
  check(atPreset(2) && !A.map.fl, 'scales: and it lands exactly on the preset');

  // the wheel zooms toward the eyes: the point of the world under the eyes stays under them
  preset(3);
  {
    const under = (c, sx, sy) => { const k = 900 / c.span; return {x: c.x - (sx - 800) / k, z: c.z - (sy - 450) / k}; };
    A.proj.cx = 0.7; A.proj.cy = 0.3; tick(2);
    const before = {...A.map.to}, w0 = under(before, 0.7 * 1600, 0.3 * 900);
    check(A.wheel(-400) === true, 'wheel: while the map is live the wheel is taken (the page does not scroll)');
    const after = {...A.map.to}, w1 = under(after, 0.7 * 1600, 0.3 * 900);
    check(after.span < before.span && Math.hypot(w1.x - w0.x, w1.z - w0.z) < 1e-6 * before.span, 'wheel: forward zooms in toward the point under the eyes, which stays where it is on the screen', `span ${Math.round(before.span)} → ${Math.round(after.span)}`);
    tick(30);
    check(rel(A.map.view.span, after.span, 1e-6) && A.map.view.span < before.span, 'wheel: the view follows (the eased flight is short)');
    A.wheel(400); A.wheel(400); tick(30);
    check(A.map.to.span > after.span, 'wheel: backward zooms out');
    for (let i = 0; i < 60; i++) A.wheel(-3000); tick(30);
    const lo = A.map.view.span; for (let i = 0; i < 60; i++) A.wheel(3000); tick(30);
    check(lo >= 12 - 1e-6 && lo < 12.5 && A.map.view.span <= 520000 + 1e-6 && A.map.view.span > 500000, 'wheel: the scale is clamped to 12 m … 520 km', `${lo.toFixed(2)} … ${Math.round(A.map.view.span)}`);
  }

  // the arrows pan by a third of the view; the right arrow moves the view to the right, which is −x (the map is not mirrored)
  preset(3);
  {
    const a = {...A.map.to}; press('ArrowRight'); const b = {...A.map.to}; press('ArrowUp'); const c = {...A.map.to}; press('ArrowDown'); press('ArrowDown'); press('ArrowLeft');
    check(rel(b.x - a.x, -a.span * 16 / 9 / 3, 1e-9) && b.z === a.z && rel(c.z - b.z, a.span / 3, 1e-9) && c.x === b.x && rel(A.map.to.z, a.z - a.span / 3, 1e-9) && rel(A.map.to.x, a.x, 1e-9) && A.map.to.span === a.span,
      'arrows: each moves the view by a third of it (→ to −x, ↑ to +z) and ← and ↓ come back', `${(b.x - a.x).toFixed(1)} ${(c.z - b.z).toFixed(1)}`);
    tick(30);
  }

  // a window opens only when asked, and closes with its ✕; the empty map closes them all
  preset(3);
  const lensBtn = zoneOf('open', 'lens'), lookBtn = zoneOf('open', 'look'), legBtn = zoneOf('open', 'legend');
  check(lensBtn && lookBtn && legBtn && sayTexts().some(t => /^Стоит взглянуть · \d+$/.test(t)) && sayTexts().includes('?'), 'windows: the bar has the lens button, the bottom the two chips «Стоит взглянуть · N» and «?»', `${!!lensBtn} ${!!lookBtn} ${!!legBtn} ${sayTexts().filter(t => /Стоит|\?/.test(t)).join('|')}`);
  choose(lensBtn);
  const lensRows = A.zones().filter(z => z.lens);
  check(A.map.open === 'lens' && lensRows.length === 4 && A.zones().some(z => z.close === 'open'), 'lens: the lens button opens a drop-down of the four lenses, with a ✕', `${lensRows.length}`);
  choose(lensRows.find(z => z.lens === 'money'));
  check(A.map.lens === 'money' && A.map.open === null && !A.zones().some(z => z.close), 'lens: choosing one sets it and closes the list', A.map.lens);
  const lens0 = A.map.lens; press('KeyL');
  const order = ['overview', 'cargo', 'money', 'people'], n1 = A.map.lens; press('KeyL'); press('KeyL'); press('KeyL');
  check(lens0 === 'money' && n1 !== lens0 && A.map.lens === lens0, 'lens: L goes through the four lenses and round', `${lens0} → ${n1} → … → ${A.map.lens}`);
  A.map.lens = 'overview';
  choose(legBtn);
  check(A.map.open === 'legend' && sayTexts().includes('УСЛОВНЫЕ ЗНАКИ'), 'legend: «?» opens the legend window');
  choose(zoneOf('close', 'open'));
  check(A.map.open === null && !sayTexts().includes('УСЛОВНЫЕ ЗНАКИ'), 'windows: ✕ closes the window');

  // the passport of a place: when a place is chosen; ✕ closes it; the empty map closes everything
  preset(3);
  choose(zoneOf('place', 'shop'));
  {
    const T = sayTexts();
    check(A.map.place === 'shop' && T.includes('ПАСПОРТ · ЦЕХ') && T.includes('КРАЙ ЗНАНИЯ') && T.includes('ПОДПИСЬ') && T.includes('ЧТО ВНУТРИ') && T.includes('СВЯЗИ'),
      'passport: choosing a place opens its passport: signature, inside, links and the edge of knowledge', T.filter(t => /ПАСПОРТ/.test(t)).join('|'));
    const w = A.zones().find(z => z.win && z.w > 300);
    check(w && w.w >= 370 && w.w <= 400 && w.x + w.w > 1500, 'passport: a window about 380 px wide at the right');
    choose(zoneOf('close', 'passport'));
    check(A.map.place === null && !sayTexts().includes('ПАСПОРТ · ЦЕХ'), 'passport: ✕ closes it');
  }
  for (const [pk, head] of [['town', 'ПАСПОРТ · ПОСЕЛЕНИЕ'], ['city', 'ПАСПОРТ · ГОРОД'], ['capital', 'ПАСПОРТ · СТОЛИЦА'], ['bench', 'ПАСПОРТ · РАБОЧЕЕ МЕСТО']]) {
    A.map.place = pk; repaint();
    check(sayTexts().includes(head) && sayTexts().includes('КРАЙ ЗНАНИЯ'), `passport: ${pk} has its passport with the edge of knowledge`, head);
  }
  A.map.place = null; A.map.open = null;
  preset(0);
  A.map.place = 'capital'; A.map.open = 'lens'; repaint();
  check(A.zones().some(z => z.win) && A.zones().some(z => z.close), 'windows: a passport and a drop-down together are both windows');
  choose({x: 300, y: 300, w: 2, h: 2});
  check(A.map.place === null && A.map.open === null && !A.zones().some(z => z.win), 'windows: choosing the empty map closes them all');

  // «Стоит взглянуть»: a short list above its chip; choosing a card flies the view to the place and opens its passport
  preset(0);
  choose(zoneOf('open', 'look'));
  const cards = A.zones().filter(z => z.look && /^карточка/.test(z.label));
  check(A.map.open === 'look' && cards.length >= 1 && cards.length <= 3, 'look: the chip opens a list of at most three cards', `${cards.length}`);
  {
    const c = cards[0], pi = ({capital: 1, city: 2, town: 3, shop: 4})[c.look];
    choose(c); tick(60);
    check(A.map.place === c.look && A.map.open === null && (pi == null || atPreset(pi)), 'look: choosing a card flies the view to that place and opens its passport', `${c.look}`);
  }
  A.map.place = null;

  // «пройти срез»: Space flies Край → Столица → Город → Поселение → Цех, and any other input stops it
  press('Digit5'); tick(60);
  press('Space');
  check(A.map.walk && A.map.to.span === A.presets()[0].span, 'walk: Space starts «пройти срез» from the edge');
  tick(Math.round(60 * 1.8));
  check(A.map.walk && atPreset(1) || (A.map.walk && A.map.to.span === A.presets()[1].span), 'walk: after about 1.7 s the view steps on to the capital', JSON.stringify(A.map.to));
  press('KeyQ');
  check(!A.map.walk, 'walk: any other input stops the walk');
  press('Space'); tick(60 * 11);
  check(!A.map.walk && atPreset(4), 'walk: left alone the walk ends at the shop', JSON.stringify(A.map.view));
  press('Space'); A.wheel(-100);
  check(!A.map.walk, 'walk: the wheel stops it too');

  // the map is not mirrored: up is +z, right is −x
  preset(4);
  {
    const st = A.mapState(), bz = A.zones().filter(z => z.place === 'bench' && z.w < 200), B = st.world.shop.benches.map((b, i) => ({...b, i}));
    const bs = [...B].sort((p, q) => q.z - p.z || q.x - p.x), zs = [...bz].sort((p, q) => p.y - q.y || p.x - q.x);
    let ok = bz.length === 8;
    for (let i = 0; i < Math.min(bs.length, zs.length); i++) {   // the nearest row (larger z) is higher, and within a row the larger x is further left
      ok = ok && bs.every((b, j) => !(b.z > bs[i].z) || zs[j].y < zs[i].y + 1) && bs.every((b, j) => !(b.z === bs[i].z && b.x > bs[i].x) || zs[j].x < zs[i].x);
    }
    check(ok, 'north: in the shop the benches are drawn with larger z higher and larger x further left (not mirrored)', `${bz.length} bench zones`);
  }
  preset(0);
  {
    const p = mk('port'), h = mk('hub');
    check(p && h && p.y < h.y - 1 && p.x < h.x, 'north: on the whole road the capital (larger z) is up, and its apron (x 3 km) is left of the hub (x 24 m)', p && h ? `port ${p.x.toFixed(1)},${p.y.toFixed(1)} hub ${h.x.toFixed(1)},${h.y.toFixed(1)}` : 'no marks');
  }

  // «вы»: the arrow is at the body's real place; in the tram it goes with the tram
  preset(4);
  {
    const st = A.mapState(), k = 900 / A.map.view.span, y = mk('you');
    check(y && Math.abs(y.x - (800 - (st.body.x - A.map.view.x) * k)) < 2 && Math.abs(y.y - (450 - (st.body.z - A.map.view.z) * k)) < 2, 'you: the mark is at the body\'s own place on the map', y ? `${y.x.toFixed(1)}, ${y.y.toFixed(1)}` : 'none');
  }
  {
    const A0 = A; onPost('?speed=1&place=plaza');
    const J = A.J, tram = J.tram, TX = tram.pos.x, V3 = new REAL.Vector3();
    jog([-3.2, 30], [-3.2, J.STOP.town - 8], [TX + 2.6, J.STOP.town]); walk([TX + 0.4, J.STOP.town]); walk([TX + 0.2, J.STOP.town + 7.2]);
    aimAt(wpos(tram.panel.mesh)); press('KeyE'); tick(60 * 25);
    check(tram.run && A.P.car === tram, 'you: the body rides the tram to the city', `z ${tram.pos.z.toFixed(0)}`);
    press('KeyV'); toLive(); tick(4);
    A.map.view = {x: -7, z: 5000, span: 12000}; A.map.to = {...A.map.view}; A.map.fl = null; repaint();
    const you1 = mk('you'), tr1 = mk('tram'), z1 = A.mapState().body.z, k = 900 / 12000;
    check(you1 && tr1 && Math.abs(you1.y - (450 - (z1 - 5000) * k)) < 2 && Math.hypot(you1.x - tr1.x, you1.y - tr1.y) < 4, 'you: with the body in the tram the mark is on the tram, at the body\'s z', you1 ? `${you1.y.toFixed(1)} vs tram ${tr1 && tr1.y.toFixed(1)}` : 'none');
    check(A.mapState().trip.tram.run && A.mapState().trip.tram.z > J.STOP.town && A.mapState().trip.tram.z < J.STOP.city && Math.abs(A.mapState().trip.tram.x - A.S.TRAM.x) < 1e-6, 'tram: a tram under way is on its line between the two stops');
    tick(60 * 3); repaint();
    const you2 = mk('you'), z2 = A.mapState().body.z;
    check(you2 && z2 > z1 + 20 && you2.y < you1.y - 5 && Math.abs(you2.y - (450 - (z2 - 5000) * k)) < 2, 'you: and it moves with the tram as it goes (z grows, up the screen)', `body z ${z1.toFixed(0)} → ${z2.toFixed(0)}`);
    check(sayTexts().some(t => /^трамвай в пути \d+ %$/.test(t)), 'map: a tram under way is marked on its line', sayTexts().filter(t => /в пути/.test(t)).join(' | '));
    void A0; void V3;
  }

  // the numbers of the map are the numbers of the models, at that instant
  onPost('?speed=1'); press('KeyV'); toLive(); tick(4);
  preset(3);
  A.map.lens = 'money';
  A.district.d.budget -= 530; A.shop.s.fund -= 1234;
  repaint();
  const D = A.district.d, s = A.shop.s;
  check(num('town.budget') === D.budget && sayTexts().some(t => t.includes(fmt(D.budget))), 'truth: the settlement budget on the map is the district model\'s', `${num('town.budget')} = ${D.budget}`);
  check(num('shop.fund') === s.fund && s.fund < 9000 && sayTexts().some(t => t.includes(fmt(s.fund))), 'truth: the shop fund on the map follows the model when the model moves', `${num('shop.fund')} = ${s.fund}`);
  A.map.lens = 'cargo'; repaint();
  check(num('town.dockStock') === D.dock.stock, 'truth: the modules at the gate on the map are the district model\'s', `${num('town.dockStock')} = ${D.dock.stock}`);
  A.map.lens = 'overview'; repaint();
  check(num('shop.today') === s.today.made - s.today.scrap, 'truth: today\'s output on the map is the shop model\'s', `${num('shop.today')}`);
  A.map.place = 'shop'; repaint();
  check(num('shop.lastGood') === (s.days.at(-1) ? s.days.at(-1).good : null) || num('shop.lastGood') === undefined, 'truth: yesterday\'s output in the passport is the shop model\'s (or not shown before the first day)');
  A.map.place = null;
  A.map.place = 'capital'; preset(1); A.map.place = 'capital'; A.map.lens = 'cargo'; repaint();
  check(sayTexts().filter(t => t === 'не открыто').length >= 2, 'truth: where the models know nothing (the capital) the map says «не открыто»', String(sayTexts().filter(t => t === 'не открыто').length));

  // the capital on the map is what the copy knows; the roads are measured in the scene
  {
    const J = A.J, st = A.mapState();
    A.map.lens = 'overview'; repaint();
    const all = sayTexts().join(' ');
    check(st.cap.things === J.cap.drawn && all.includes(fmt(J.cap.drawn)) && all.includes('Перрон') && !/[Пп]ричал/.test(all),
      'truth: the capital on the map is the copy of «Первый день»: its count of bodies and the apron the ship lands on', fmt(J.cap.drawn));
    const shipKm = Math.round(Math.hypot(J.PORT.x - J.HUB.pad.x, J.PORT.z - J.HUB.pad.z) / 1000), tramKm = Math.round(Math.abs(J.STOP.city - J.STOP.town) / 1000);
    A.map.place = null; preset(0); const e = sayTexts().join(' ');
    preset(3); const t = sayTexts().join(' ');
    check(st.road.ship === shipKm && st.road.tram === tramKm && e.includes(`корабль ≈ ${shipKm} км`) && t.includes(`трамвай ${tramKm} км`),
      'truth: the roads on the map are measured in the scene (the tram stops, the hub, the apron)', `${st.road.tram} km and ${st.road.ship} km`);
    check(Math.abs(A.mapState().cap.port.x - J.PORT.x) < 1e-6 && A.mapState().cap.apronRect.x1 === J.cap.apron.x1, 'truth: the apron on the map is the copy\'s apron, not a guess');
  }

  // closing runs through the lids; a step still folds the view
  A.key('KeyV', true); tick(); A.key('KeyV', false);
  const closing = []; let veilOnWhileShut = false, lidTop = 0;
  for (let i = 0; i < 120 && A.proj.phase !== 'off'; i++) { const ph = A.proj.phase + A.proj.stage; if (closing[closing.length - 1] !== ph) closing.push(ph); lidTop = Math.max(lidTop, A.proj.lid); veilOnWhileShut ||= A.proj.lid >= 1 && A.visor.veil.visible; tick(); }
  check(!A.proj.on && closing.join(' ') === 'closing0 closing1' && lidTop >= 1, 'close: V runs through the lids: shut, the map goes, open onto the world', closing.join(' '));
  check(!A.visor.veil.visible && !A.visor.sv.mesh.visible && !A.covered() && immersed === false && crossOn === true && A.visor.lens.mesh.visible, 'close: after it the world, the visor strip, the crosshair and the key hints are back');
  check(stats.draws > 300, 'close: and the world is drawn again', `${stats.draws} draws`);
  press('KeyV'); toLive();
  A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick();
  check(!A.proj.on && /Шаг/.test(A.proj.why) && A.proj.phase === 'closing', 'close: a step still folds the view, through the lids');
  tick(60);
  const paints = A.proj.paints;
  press('KeyV'); tick(5);
  A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick();
  check(!A.proj.on && A.proj.phase === 'off' && A.proj.paints === paints, 'close: a step while the hand is still rising folds it at once, and the map was never drawn');
}
// a build without the copy of the capital: the map opens and says the ship does not fly
{
  page = open('?speed=1', null); A = page.api; now = 0; tick(3);
  press('KeyV'); toLive(); tick(3);
  press('Digit1'); tick(60);
  const all = A.visor.sv.canvas.getContext('2d').texts.join(' ');
  check(A.proj.phase === 'live' && A.mapState().road.ship === null && all.includes('корабль не летит') && all.includes('копии столицы в сборке нет') && !all.includes('Перрон'),
    'map: without the copy of the capital the map opens and says the ship does not fly', `${A.proj.phase} ${A.mapState().road.ship} ${all.includes('корабль не летит')} ${all.includes('копии столицы в сборке нет')} ${JSON.stringify(A.map.view)}`);
  press('Digit4'); tick(60);
  check(A.map.view.span > 100 && A.zones().some(z => z.place === 'town'), 'map: and the settlement and the shop are still a map without the capital');
  page = open('?speed=1'); A = page.api; now = 0; tick(3);
}
console.log(`\nscene: ${stats.frames} frames, ${stats.draws} draws in the last; ${JSON.stringify(A.stats())}`);
// the insides of the settlement (the flats, the training centre, the market row, the shuttle works) have a file of
// their own that also runs alone: `manager-check-inside.mjs`
try { execFileSync(process.execPath, ['manager-check-inside.mjs'], {cwd: new URL('.', import.meta.url), stdio: 'inherit'}); }
catch (e) { console.log('FAIL the checks of the insides (manager-check-inside.mjs) did not pass'); failed++; }
// «хорошая графика» (G on the bench) has a file of its own too: `gfx-check.mjs`
try { execFileSync(process.execPath, ['gfx-check.mjs'], {cwd: new URL('.', import.meta.url), stdio: 'inherit'}); }
catch (e) { console.log('FAIL the checks of the look (gfx-check.mjs) did not pass'); failed++; }
process.exit(failed ? 1 : 0);
