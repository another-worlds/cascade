// Check the insides of the settlement on the manager bench, in Node, without a browser or a GPU: the flats of
// the house of the three posts, the training centre, the market row, the shuttle works and the hull shop. The page is played
// by the body, as in `manager-check.mjs`, which runs this file at its end; alone it takes a minute or two.
// Usage (from apps/greybox, after npm ci): node manager-check-inside.mjs [homes] [town] [shuttle] [hulls] [story] [ui]
// With no name every section runs. Each check names what it proves; the exit code is not 0 if one fails.
import { harness } from './check-kit.mjs';
import { createDistrict, STAGES, SHUTTLE_N, WORKS_STORE, HAUL_H, UNLOAD_H, HULL_METAL, METAL_YARD, TRAIN_CAP, TRAIN_AT, HULL_READY_MAX, HULL_TRIP_H, HSTAGES, HULL_STAFF } from './district-model.mjs';
import { dayOf } from './manager-model.mjs';
import { SPEC as SPECS } from './works-scene.mjs';

const h = await harness();
const {check, REAL} = h;
const only = process.argv.slice(2);
const want = name => !only.length || only.includes(name);

// ---------- the flats: life in the house of the three posts ----------
if (want('homes')) {
  const {WAGE} = await import('./manager-model.mjs');
  const {BOOKS} = await import('./district-model.mjs');
  const {walk, press, aimAt, tick, until, hours, texts, mid} = h;
  // a page of the bench, with the helpers that play the body on it
  const homesPage = search => {
    const A = h.open(search), HM = A.H, P = A.P, F = HM.FLATS;
    const me = () => A.shop.s.people.find(p => p.id === A.district.d.me);
    const gaze = p => { aimAt(p); return A.label || ''; };
    // a spot is free when no solid the body could meet lies within the body's radius (the rule of `collide` in the scene)
    const free = (x, z, y, r = 0.3) => A.solids.every(s => s.y2 <= y + 0.35 || s.y1 >= y + 1.8 || Math.hypot(x - Math.max(s.x1, Math.min(x, s.x2)), z - Math.max(s.z1, Math.min(z, s.z2))) >= r - 1e-9);
    const hourNow = () => ((A.shop.s.t % 24) + 24) % 24;
    const offDuty = () => { const x = hourNow(), end = A.shop.window('A')[1]; if (me().duty || (x >= 4 && x < end)) A.district.advance(end + 0.2 - x); tick(2); };   // the worker's shift A starts at 06:00
    const ride = k => { walk([125.5, 226.3], [121.9, 226.3]); aimAt(mid(HM.lift.btn[k].mesh)); press('KeyE'); return until(() => Math.abs(HM.L.y - HM.STOPS[k]) < 1e-9, 4000) && Math.abs(P.pos.y - HM.STOPS[k]) < 1e-9; };
    const TRUNK = {worker: [[133.0, 230.9]], shop: [[131.4, 229.0]], mayor: [[131.9, 231.0], [131.9, 229.0]]};
    const WAY = {   // from just inside the door to the free spot beside a seat, round the furniture
      worker: {bed: [[135.6, 231.4]], chair: [[132.3, 231.45]]},
      shop: {sofa: [[134.75, 228.9]], chair: [[133.4, 231.5]], bed: [[134.9, 229.0], [135.3, 228.75], [135.8, 228.75], [135.85, 230.1], [137.1, 230.2]]},
      mayor: {sofa: [[131.4, 229.2]], 'chair-s1': [[134.6, 228.75], [136.325, 228.75]], 'desk-chair': [[134.9, 229.2], [134.95, 231.4]], bed: [[134.6, 228.75], [138.1, 228.75], [138.1, 229.6], [138.2, 230.95]]},
    };
    let route = [];   // the way the body came in by, to go out by the same
    const enter = key => {
      const f = F[key];
      walk([125.5, 226.3], [128.9, f.door.z + 0.5]);
      aimAt(mid(HM.doors['d-' + key].leaf)); press('KeyE'); tick(60);
      return walk([129.8, f.door.z + f.door.w / 2]);
    };
    const goTo = (key, id) => { if (route.length) walk(...route.slice(0, -1).reverse()); route = [...TRUNK[key], ...WAY[key][id]]; return walk(...route); };
    const leave = key => { const f = F[key]; walk(...route.slice(0, -1).reverse()); route = []; return walk([129.8, f.door.z + f.door.w / 2], [127.6, f.door.z + 0.5]); };
    // look at a seat from the spot beside it, press E; true when the body took the seat
    const seatPoint = s => {
      const m = s.meshes[s.id === 'bed' ? 1 : 0], b = new REAL.Box3().setFromObject(m);
      return new REAL.Vector3(Math.max(b.min.x, Math.min(s.out.x, b.max.x)), b.max.y - 0.01, Math.max(b.min.z, Math.min(s.out.z, b.max.z)));
    };
    const takeSeat = s => {
      goTo(s.key, s.id);
      const label = gaze(seatPoint(s)), hit = A.gazeHit && A.gazeHit.u && A.gazeHit.u.kind === 'hseat' && A.gazeHit.u.sid === s.sid;
      press('KeyE');
      return {label, hit, took: !!P.seat && P.seat.what === `home:${s.sid}:${s.pose}`};
    };
    const standStep = () => { A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick(); };
    return {A, HM, P, F, me, gaze, free, hourNow, offDuty, ride, enter, goTo, leave, takeSeat, standStep};
  };
  const eyesAt = (c, s) => Math.abs(c.A.camera.position.y - (s.y + s.eye)) < 1e-6 && Math.hypot(c.P.pos.x - s.x, c.P.pos.z - s.z) < 1e-6;

  // ===== the worker's day at home =====
  {
    const c = homesPage('?speed=1&post=worker&place=home'), {A, HM, P, F, me} = c;
    check(F.worker.pieces.length === 6 && F.shop.pieces.length === 10 && F.mayor.pieces.length === 26 && h.at(127.6, 230.4, 1),
      'homes: the bench starts in the lobby of block 4; nothing new was counted as a piece of furniture (6, 10 and 26 as before)', `${F.worker.pieces.length}, ${F.shop.pieces.length}, ${F.mayor.pieces.length}`);
    check(HM.seats.length >= 14 && HM.seats.every(s => c.free(s.out.x, s.out.z, s.y) && s.out.x > F[s.key].x1 && s.out.x < F[s.key].x2 && s.out.z > F[s.key].z1 && s.out.z < F[s.key].z2 && Math.hypot(s.out.x - s.x, s.out.z - s.z) > 0.3),
      'seats: every bed, chair and sofa has a spot beside it, inside its flat, where the body stands free of every solid', `${HM.seats.length} seats`);
    check(HM.seats.every(s => s.pose === 'lie' ? s.eye === 0.75 : s.eye === 1.15) && ['worker', 'shop', 'mayor'].every(k => HM.seats.some(s => s.key === k && s.pose === 'lie') && HM.seats.some(s => s.key === k && s.pose === 'sit')),
      'seats: each flat has a bed to lie in (eyes 0.75 m above its floor) and something to sit on (eyes 1.15 m)');
    c.offDuty();
    check(c.ride(1) && c.enter('worker'), 'worker: up to the second floor and in at his door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    c.offDuty();
    check(me() && !me().duty, 'worker: his shift is over, he is at home', `${A.shop.clock()}`);
    // the clock on the wall
    tick(2);
    const ck = () => texts(HM.clocks.worker.p);
    check(ck().includes(A.shop.clock()) && ck().includes(`день ${A.shop.day()}`) && /^\d\d:\d\d · день \d+$/.test(ck()), 'clock: the wall clock of the flat shows the model time and day', ck());
    const before = ck(); hours(1); tick(3);
    check(ck() !== before && ck().includes(A.shop.clock()), 'clock: an hour of the model later it shows the new hour', `${before} -> ${ck()}`);
    // the light switch
    const swAt = new REAL.Vector3(130.72, F.worker.Y + 1.25, 231.65), L = HM.lights;
    c.goTo('worker', 'bed');
    const far = c.gaze(swAt); press('KeyE'); tick(2);
    check(/подойдите ближе/.test(far) && L.worker.on && A.gazeHit === null, 'switch: out of reach the eyes read the switch but the hand does not turn the light', far);
    walk([131.6, 231.7]);
    const near1 = c.gaze(swAt);
    check(/Выключатель · E — выключить свет/.test(near1) && A.gazeHit && A.gazeHit.u.kind === 'hswitch', 'switch: by the door the eyes find the switch and the hand may use it', near1);
    press('KeyE'); tick(2);
    check(!L.worker.on && L.worker.lights.every(e => e.light.intensity === 0) && L.worker.lamps.length >= 1 && L.worker.lamps.every(m => m.material !== A.S.kit.lampIn) && L.shop.on && L.shop.lights.every(e => e.light.intensity > 0) && L.mayor.lights.every(e => e.light.intensity > 0),
      'switch: E darkens this flat (its lamps and point light go out) and no other flat', `${L.worker.lights.length} light, ${L.worker.lamps.length} lamp`);
    check(/включить свет/.test(c.gaze(swAt)), 'switch: the label now offers to turn the light on');
    press('KeyE'); tick(2);
    check(L.worker.on && L.worker.lights.every(e => e.light.intensity === e.I && e.I > 0) && L.worker.lamps.every(m => m.material === A.S.kit.lampIn), 'switch: E again brings the light back as it was');
    // the bed and the chair: the pose, the eyes, the way up, and the rest the model gives for it
    const sb = HM.seatBy['worker:bed'], sc = HM.seatBy['worker:chair'], fall = () => { c.offDuty(); me().fatigue = 0.6; hours(1); return 0.6 - me().fatigue; };   // (fatigue 0.6 is set up by hand, to have something to rest from)
    c.goTo('worker', 'bed'); tick(2);
    const d1 = fall();
    check(d1 > 0.005 && me().rest === 1 && HM.rest() === 1, 'rest: standing, the worker\'s fatigue falls at the usual rate', `${(d1 * 100).toFixed(2)} % in an hour`);
    const lie = c.takeSeat(sb);
    check(lie.hit && lie.took && /^кровать · E — лечь · усталость уходит в 2,5 раза быстрее · кв\. 6$/.test(lie.label), 'bed: the eyes read «лечь» on the worker\'s own bed and E lays him down', lie.label);
    check(eyesAt(c, sb) && P.pitch > 0.3 && P.seat && P.seat.out.x === sb.out.x, 'bed: lying, his eyes are 0.75 m above the floor of the flat, over the mattress, and he looks up', `${(A.camera.position.y - sb.y).toFixed(2)} m`);
    check(me().rest === 2.5 && HM.rest() === 2.5, 'rest: lying in his own bed the model rests him 2.5 times as fast', `rest ${me().rest}`);
    const d2 = fall();
    check(d2 / d1 > 2.4 && d2 / d1 < 2.6, 'rest: an hour in his own bed takes off two and a half times the fatigue that an hour on his feet does', `${(d2 * 100).toFixed(2)} % against ${(d1 * 100).toFixed(2)} %`);
    c.standStep();
    const up = Math.hypot(P.pos.x - sb.out.x, P.pos.z - sb.out.z);
    check(!P.seat && P.eye === 1.65 && up < 0.15 && c.free(P.pos.x, P.pos.z, sb.y) && A.camera.position.y - P.pos.y > 1.6, 'bed: a step stands him up on the free spot beside the bed, eyes back at 1.65 m', `${up.toFixed(2)} m from the spot`);
    tick(2);
    check(me().rest === 1 && HM.rest() === 1, 'rest: on his feet again the rate is back to 1');
    c.takeSeat(sb); press('KeyE'); tick(2);
    check(!P.seat && Math.hypot(P.pos.x - sb.out.x, P.pos.z - sb.out.z) < 1e-9 && P.pos.y === sb.y, 'bed: E stands him up as well, exactly on the free spot');
    const sit = c.takeSeat(sc);
    check(sit.hit && sit.took && /^стул · E — сесть · усталость уходит в 1,5 раза быстрее · кв\. 6$/.test(sit.label) && eyesAt(c, sc), 'chair: the worker sits at his table, eyes 1.15 m above the floor', sit.label);
    const d3 = fall();
    check(me().rest === 1.5 && d3 / d1 > 1.4 && d3 / d1 < 1.6, 'rest: an hour on the chair of his flat takes off one and a half times the fatigue', `${(d3 * 100).toFixed(2)} % against ${(d1 * 100).toFixed(2)} %`);
    c.standStep(); tick(2);
    check(!P.seat && me().rest === 1 && c.free(P.pos.x, P.pos.z, sc.y), 'chair: a step stands him up on a free spot and the rate is 1 again');

    // the papers
    const pay = () => texts(HM.docs.payslip.p), items = d => texts(d.p).split(' | ');
    c.goTo('worker', 'chair');
    check(/^Расчётный лист · кв\. 6$/.test(c.gaze(mid(HM.docs.payslip.p.mesh))) && /ЛИСТ/.test(pay()), 'payslip: a paper lies on the worker\'s table and the eyes read it', pay().slice(0, 60));
    check(pay().includes(`${WAGE} кр`) && /Налог поселению 0 %/.test(pay()) && pay().includes(`На руки | ${WAGE} кр`), 'payslip: the day wage, the settlement levy and what is left, from the model', pay());

    check(/^Экран «Новости цеха» · кв\. 6$/.test(c.gaze(mid(HM.docs.news.p.mesh))), 'news: a small public screen hangs on the wall of the worker\'s flat', A.label);
  }

  // ===== the other two flats are not his =====
  {
    const c = homesPage('?speed=1&post=worker&place=home'), {A, HM, P, F, me} = c;
    A.shop.plan(me().id, 'rest'); A.district.advance(30); tick(2);   // a day off for the worker: no shift till the morning, and it is noon on the second day
    check(me().off && !me().duty && c.hourNow() > 11 && c.hourNow() < 13, 'worker: on his day off at noon the shift does not call him', `${A.shop.clock()}, day ${A.shop.day()}`);
    const fall = () => { me().fatigue = 0.6; hours(0.25); return 0.6 - me().fatigue; };   // (fatigue 0.6 is set up by hand, to have something to rest from)
    const d1 = fall();
    check(d1 > 0.001 && me().rest === 1, 'rest: on his feet in the lobby the fatigue falls at the usual rate', `${(d1 * 100).toFixed(2)} % in a quarter of an hour`);
    // the other two flats are not his: the same things work, but the pose gives him nothing
    const standUp = sd => { c.standStep(); tick(2); return !P.seat && c.free(P.pos.x, P.pos.z, sd.y) && Math.hypot(P.pos.x - sd.out.x, P.pos.z - sd.out.z) < 0.15; };
    const notMine = (sd, what) => {
      const t = c.takeSeat(sd), k = HM.rest(), dd = fall();
      check(t.hit && t.took && eyesAt(c, sd) && /не ваша квартира: отдыха это не даёт · кв\. \d+$/.test(t.label) && k === 1 && me().rest === 1 && Math.abs(dd - d1) < d1 * 0.1,
        `${what}: the eyes say the flat is not his, the body lies or sits there (eyes ${sd.eye} m), and the model gives no extra rest`, `${t.label}; ${(dd * 100).toFixed(2)} % against ${(d1 * 100).toFixed(2)} %`);
      check(standUp(sd), `${what}: a step stands him up on a free spot beside it`);
    };
    const sw = (key, z, stand) => {
      walk(stand);   // (inside the flat: the switch is on the wall by the door)
      const at = new REAL.Vector3(130.72, F[key].Y + 1.25, z), lab = c.gaze(at);
      press('KeyE'); tick(2);
      const off = !HM.lights[key].on && ['worker', 'shop', 'mayor'].filter(k => k !== key).every(k => HM.lights[k].on) && HM.lights[key].lights.every(e => e.light.intensity === 0);
      press('KeyE'); tick(2);
      return {lab, off, back: HM.lights[key].on && HM.lights[key].lights.every(e => e.light.intensity > 0)};
    };
    check(c.ride(2) && c.enter('shop'), 'shop flat: up to the third floor and in at the shop manager\'s door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    tick(2);
    check(texts(HM.clocks.shop.p).includes(A.shop.clock()) && texts(HM.clocks.shop.p).includes(`день ${A.shop.day()}`), 'clock: the shop manager\'s flat has its own wall clock with the model time', texts(HM.clocks.shop.p));
    { const r = sw('shop', 229.85, [131.4, 229.0]); check(/E — выключить свет/.test(r.lab) && r.off && r.back, 'switch: in the shop manager\'s flat it darkens that flat alone and brings it back', r.lab); }
    notMine(HM.seatBy['shop:bed'], 'shop manager\'s bed');
    notMine(HM.seatBy['shop:sofa'], 'shop manager\'s sofa');
    c.goTo('shop', 'chair');
    check(/^Терминал «Цех за три дня» · кв\. 10$/.test(c.gaze(mid(HM.docs.shopTerm.p.mesh))), 'shop terminal: it stands on the desk, the eyes read it from the chair', A.label);
    c.leave('shop');
    check(c.ride(3) && c.enter('mayor'), 'mayor flat: up to the fourth floor and in at the mayor\'s door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    tick(2);
    check(texts(HM.clocks.mayor.p).includes(A.shop.clock()) && texts(HM.clocks.mayor.p).includes(`день ${A.shop.day()}`), 'clock: the mayor\'s flat has its own wall clock with the model time', texts(HM.clocks.mayor.p));
    { const r = sw('mayor', 232.5, [131.5, 231.8]); check(/E — выключить свет/.test(r.lab) && r.off && r.back, 'switch: in the mayor\'s flat it darkens that flat alone (two point lights) and brings it back', r.lab); }
    notMine(HM.seatBy['mayor:bed'], 'mayor\'s bed');
    notMine(HM.seatBy['mayor:sofa'], 'mayor\'s sofa');
    notMine(HM.seatBy['mayor:chair-s1'], 'mayor\'s dining chair');
    {
      const sd = HM.seatBy['mayor:desk-chair'], t = c.takeSeat(sd);
      const lab = c.gaze(mid(HM.docs.mayorTerm.p.mesh));
      check(t.took && /^Терминал «Бюджет поселения» · кв\. 14$/.test(lab), 'mayor terminal: from the armchair at his desk the eyes read the budget terminal', lab);
      check(standUp(sd), 'mayor\'s desk chair: a step stands him up on a free spot');
    }
    c.goTo('mayor', 'chair-s1');
    check(/^Макет челнока · кв\. 14$/.test(c.gaze(mid(HM.docs.shuttle.p.mesh))) && HM.docs.shuttle.p.mesh.position.y > F.mayor.Y + 1.2, 'shuttle plate: it hangs over the model shuttle on the mayor\'s buffet', A.label);
  }

  // ===== the papers follow the model =====
  {
    const c = homesPage('?speed=1&post=worker&place=home'), {A, HM, me} = c;
    const pay = () => texts(HM.docs.payslip.p), items = d => texts(d.p).split(' | ');
    A.shop.s.levy = 0.1; tick(70);   // (the levy is the mayor\'s lever; the paper only has to follow the model)
    check(/Налог поселению 10 %/.test(pay()) && pay().includes('−4 кр') && pay().includes(`На руки | ${WAGE - 4} кр`), 'payslip: the mayor puts the levy to 10 %, and the paper shows 10 %, 4 credits and what is left', pay());
    A.shop.takeKit(me().id); A.shop.handMade(me().id); tick(70);
    check(/Сдано модулей \| 1/.test(pay()) && /Заработано сдельно \| 4 кр/.test(pay()), 'payslip: a worker\'s own module made by hand shows up as «сдано» and «заработано»', pay());
    A.shop.setPace(1.3); tick(70);
    const news = items(HM.docs.news), lines = news.filter(t => /^\d\d:\d\d {2}/.test(t));
    check(/Новости цеха/i.test(news[0]) && news.some(t => /Темп работы: 130 %/.test(t)) && lines.length === Math.min(4, A.shop.s.log.length), 'news: the last four lines of the shop log, the newest one a new pace', `${lines.length} lines; ${news.slice(-2).join(' | ')}`);
    A.district.advance(24 * 5); tick(70);
    const days = A.shop.s.days, last3 = days.slice(-3).map(d => d.day), dr = HM.docs.shopTerm.rows().filter(r => r.cols && /^\d+$/.test(r.cols[0])).map(r => +r.cols[0]), st = items(HM.docs.shopTerm);
    check(days.length >= 4 && dr.join() === last3.join() && last3.every(d => st.includes(String(d))) && days.slice(-3).every(d => st.includes(`${d.wages} кр`) && st.includes(String(d.good))), 'shop terminal: the last three rows of the days of the shop (day, good, scrap, wages), no more', `${days.length} days in the model; shown ${dr.join(', ')}`);
    check(st.includes(`${Math.round(A.shop.s.fund)} кр`) && st.some(t => new RegExp(`Цель: ${A.shop.s.goal.target} `).test(t)), 'shop terminal: the fund and the goal of the shop are on it', `fund ${Math.round(A.shop.s.fund)}`);
    const d = A.district.d, mt = items(HM.docs.mayorTerm), books = Object.entries(d.books).filter(([, n]) => n);
    check(books.length >= 1 && mt.includes(`${Math.round(d.budget)} кр`) && books.every(([k]) => mt.includes(BOOKS[k])) && mt.some(t => new RegExp(`${d.goal.target} `).test(t)), 'mayor terminal: the budget, every book with something in it by its name, and the governor\'s goal', `${books.length} books, budget ${Math.round(d.budget)}`);
    const built = d.works.built;
    d.works.built = 7; HM.paintDocs();   // (the works scene reads the same number, so the poke is read once, without a frame, and put back)
    check(/Челноков построено: 7/.test(texts(HM.docs.shuttle.p)), 'shuttle plate: the number of shuttles built, from the district', texts(HM.docs.shuttle.p));
    d.works.built = built; HM.paintDocs();
    const painted = (doc, n) => { const o = HM.docs[doc].p, f = o.paint; let k = 0; o.paint = (...a) => { k++; return f(...a); }; tick(n); o.paint = f; return k; };
    if (c.hourNow() > 4 && c.hourNow() < 7) A.district.advance(3);
    const k1 = painted('payslip', 200), k2 = painted('mayorTerm', 200);
    check(k1 === 0 && k2 <= 4, 'papers: with its numbers unchanged the payslip is not repainted, and a paper that follows a busy model at most once a second', `${k1} and ${k2} repaints in 200 frames`);
    A.shop.s.levy = 0.05; tick(1); A.shop.s.levy = 0.15;
    check(painted('payslip', 130) === 1 && /15 %/.test(pay()), 'papers: two changes within a second are one repaint, at most one a second', pay());
    check(Object.values(HM.docs).every(x => x.used > 0 && x.used <= x.size[1]), 'papers: every text fits on its paper or screen', Object.values(HM.docs).map(x => `${x.name} ${Math.round(x.used)}/${x.size[1]}`).join(', '));

  }

  // ===== the residents of the flats =====
  // the clock forward to the hour x of the day, and the people of the model walk to wherever they should be then
  const toHour = (c, x) => { c.A.district.advance(((x - c.hourNow()) % 24 + 24) % 24); };
  // frames until the resident sits or lies (or is gone): how far he walked, how fast, and how close to the furniture
  const watchWalk = (c, R, done) => {
    const f = c.F[R.key], pts = []; let sawWalk = false, frames = 0;
    h.until(() => { if (R.state === 'walk') { sawWalk = true; frames++; pts.push([R.x, R.z]); } return done(); }, 3600);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const clear = pts.every(([x, z]) => c.free(x, z, f.Y, 0.2) && x > f.x1 && x < f.x2 && z > f.z1 && z < f.z2);
    return {sawWalk, speed: frames > 5 ? len / (frames / 60) : 0, clear, frames, len};
  };
  const fits = (R, s) => R.state === 'seat' && R.seat === s.id && R.pose === s.pose && Math.hypot(R.x - s.x, R.z - s.z) < 1e-6;
  {
    const c = homesPage('?speed=1&post=mayor&place=home'), {A, HM, P, F} = c, R = HM.residents.worker;
    const first = () => A.shop.s.people.filter(p => p.state === 'staff' && !p.isNew).sort((a, b) => a.id - b.id)[0];
    const asks = p => R.pid === p.id;
    let p0 = first();
    check(asks(p0) && p0.duty && R.state === 'away' && !R.im.visible && !HM.pick.includes(R.im), 'residents: on duty at 06:00 the first of the staff is not at home: nobody is drawn in the worker\'s flat', `${p0.name}, ${A.shop.clock()}`);
    check(Object.keys(HM.residents).join() === 'worker,shop' && HM.residents.shop.pid === null, 'residents: the mayor\'s flat has no resident, and the shop manager\'s flat none while the chair is empty');
    check(c.ride(1) && c.enter('worker') && c.goTo('worker', 'chair'), 'residents: the mayor walks up to the worker\'s flat', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)})`);
    p0 = first();
    check(R.state === 'away' && !c.gaze(new REAL.Vector3(133.15, F.worker.Y + 0.5, 231.85)).includes('дома после смены'), 'residents: while he is on duty the chair at the table is empty');
    toHour(c, A.shop.window(p0.shift)[1] % 24 + 0.05); p0 = first();
    const w1 = watchWalk(c, R, () => R.state === 'seat');
    check(!p0.duty && asks(p0) && w1.sawWalk && fits(R, HM.seatBy['worker:chair']) && R.top - F.worker.Y > 1.2, 'residents: his shift is over: he comes in at the door, walks to the chair at the table and sits', `${p0.name}, ${A.shop.clock()}, ${w1.len.toFixed(1)} m`);
    check(w1.clear && w1.speed > 1.0 && w1.speed < 1.4, 'residents: he walks inside the flat at about 1.2 m/s and keeps clear of the furniture', `${w1.speed.toFixed(2)} m/s`);
    const lab = c.gaze(new REAL.Vector3(R.x, F.worker.Y + 0.9, R.z)), pc = +(/усталость (\d+) %/.exec(lab) || [])[1];
    check(lab.startsWith(`${p0.name} · дома после смены · усталость `) && Math.abs(pc - Math.round(p0.fatigue * 100)) <= 1, 'residents: the eyes read his name and his fatigue from the model', lab);
    const cu = HM.seatBy['worker:chair'].meshes[0].userData;
    check(/занято: /.test(HM.label(cu, true)) && /^Занято/.test(HM.use(cu, P)) && !P.seat, 'residents: the chair he sits on is taken: the player cannot sit on him');
    toHour(c, 22.05); p0 = first();
    const w2 = watchWalk(c, R, () => R.state === 'seat' && R.seat === 'bed');
    check(asks(p0) && w2.sawWalk && w2.clear && fits(R, HM.seatBy['worker:bed']) && R.top - F.worker.Y < 1.0, 'residents: at 22:00 he gets up, walks to the bed and lies down (lower than a sitting man)', `${w2.len.toFixed(1)} m, ${A.shop.clock()}`);
    toHour(c, 5.05); p0 = first();
    const w3 = watchWalk(c, R, () => R.state === 'seat' && R.seat === 'chair');
    check(asks(p0) && w3.sawWalk && w3.clear && fits(R, HM.seatBy['worker:chair']), 'residents: at 05:00 he is up and at the table again', `${A.shop.clock()}`);
    toHour(c, 6.05); p0 = first();
    const w4 = watchWalk(c, R, () => R.state === 'away');
    check(p0.duty && w4.sawWalk && w4.clear && !R.im.visible && !HM.pick.includes(R.im), 'residents: at 06:00 his shift begins: he walks to the door and nobody is left in the flat', `${A.shop.clock()}`);
    A.speed = 8; toHour(c, A.shop.window(p0.shift)[1] % 24 + 0.05); p0 = first();
    let walkedFast = false; h.until(() => { walkedFast ||= R.state === 'walk'; return R.state === 'seat'; }, 30);
    check(!p0.duty && R.state === 'seat' && R.seat === 'chair' && !walkedFast, 'residents: at a high speed (the bench jumps) he is at the table at once, no walking', `${A.shop.clock()}`);
    A.speed = 1;
  }
  {
    const c = homesPage('?speed=1&post=worker&place=home'), {A, HM, P, F} = c, R = HM.residents.shop;
    const boss = () => A.shop.s.people.find(p => p.id === A.district.d.chair);
    check(R.pid === boss().id && boss().state === 'manager' && R.state === 'away' && !R.im.visible, 'residents: at 06:00 the shop manager is at his shop: nobody is drawn in his flat', `${boss().name}`);
    check(HM.residents.worker.pid === null && HM.residents.worker.state === 'away', 'residents: the worker\'s own flat has no resident while the player is the worker');
    check(c.ride(2) && c.enter('shop') && c.goTo('shop', 'chair'), 'residents: the worker walks up to the shop manager\'s flat', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)})`);
    toHour(c, 19.9); tick(20);
    check(R.state === 'away', 'residents: at 19:54 his flat is still empty');
    toHour(c, 20.05);
    const w1 = watchWalk(c, R, () => R.state === 'seat');
    check(R.pid === boss().id && w1.sawWalk && w1.clear && fits(R, HM.seatBy['shop:sofa']) && R.top - F.shop.Y > 1.2, 'residents: at 20:00 the shop manager comes home and sits on the sofa', `${A.shop.clock()}, ${w1.len.toFixed(1)} m`);
    const lab = c.gaze(new REAL.Vector3(R.x, F.shop.Y + 0.9, R.z));
    check(lab.startsWith(`${boss().name} · дома после смены · усталость `), 'residents: the eyes read his name and his fatigue', lab);
    toHour(c, 23.05);
    const w2 = watchWalk(c, R, () => R.state === 'seat' && R.seat === 'bed');
    check(w2.sawWalk && w2.clear && fits(R, HM.seatBy['shop:bed']) && R.top - F.shop.Y < 1.0, 'residents: at 23:00 he goes through the bedroom door and lies down in his bed', `${w2.len.toFixed(1)} m, ${A.shop.clock()}`);
    toHour(c, 6.05);
    const w3 = watchWalk(c, R, () => R.state === 'away');
    check(w3.sawWalk && w3.clear && !R.im.visible && !HM.pick.includes(R.im), 'residents: at 06:00 he goes out, and the flat is empty again', `${A.shop.clock()}`);
  }
  {
    const A = h.open('?speed=1&place=home'), HM = A.H, first = A.shop.s.people.filter(p => p.state === 'staff' && !p.isNew).sort((a, b) => a.id - b.id)[0];
    A.district.advance(10); tick(60);
    check(HM.residents.shop.pid === null && HM.residents.shop.state === 'away' && HM.residents.worker.pid === first.id, 'residents: the shop manager himself has no resident in his flat; the worker\'s flat has one', `${first.name}`);
  }
}




// ---------- the training centre and the market row, inside ----------
if (want('town')) {
  const V3 = REAL.Vector3, WORK_PLACES = ['t1', 't2', 'tL'];
  const names = p => h.texts(p);
  // frames until a condition holds; at ×5 the people snap to their places (the walking itself is checked once, at ×1)
  const wait = (cond, max = 9000) => { const was = h.A.speed; h.A.speed = 5; const r = h.until(cond, max); h.A.speed = was; if (r) h.tick(40); return r; };
  // lean on a wall: walk toward a point for a few seconds, whatever is in the way
  const push = (x, z, frames = 420) => { for (let i = 0; i < frames; i++) { h.A.P.yaw = Math.atan2(-(x - h.A.P.pos.x), -(z - h.A.P.pos.z)); h.A.keys.add('KeyW'); h.tick(); } h.A.keys.delete('KeyW'); h.tick(); };
  const until = hh => (hh - (h.A.shop.s.t % 24) + 24) % 24;
  const settled = f => f.path.length === 0;
  const rect = (r, x, z, e = 0.05) => x >= r.x1 - e && x <= r.x2 + e && z >= r.z1 - e && z <= r.z2 + e;
  const figs = list => list.filter(f => f.pid != null && !f.leaving);
  const inLand = b => b.x1 >= 70 && b.x2 <= 180 && b.z1 >= -44 && b.z2 <= 74;
  const head = f => new V3(f.g.position.x, 1.3 + f.g.position.y, f.g.position.z);
  const lookAt = f => { h.aimAt(head(f)); return h.A.label; };

  // ---- the shell: the doorways, the walls, the light ----
  {
    const A0 = h.open('?speed=1&post=mayor'), T = A0.T;
    const LD = T.LAND;
    check(JSON.stringify(LD.school) === JSON.stringify({x1: 72, x2: 96, z1: 52, z2: 72, h: 9}) && JSON.stringify(LD.market) === JSON.stringify({x1: 156, x2: 178, z1: 58, z2: 70, h: 8}), 'town: the footprints of the two buildings did not change', JSON.stringify([LD.school, LD.market]));
    // draw calls of a building with nobody in it: every visible mesh that lies inside its footprint
    const scene = A0.camera.parent, count = b => { let n = 0; scene.traverseVisible(o => { if (!o.isMesh) return; const bb = new REAL.Box3().setFromObject(o); if (bb.min.x >= b.x1 - 0.5 && bb.max.x <= b.x2 + 0.5 && bb.min.z >= b.z1 - 0.5 && bb.max.z <= b.z2 + 0.5 && bb.max.y < 10) n++; }); return n; };
    const nS = count(LD.school), nM = count(LD.market);
    check(nS < 70 && nM < 70 && nS > 20 && nM > 20, 'town: each building is built from fewer than 70 draw calls with nobody inside (one instanced mesh to a paint)', `school ${nS}, market ${nM}`);
    check(T.school.lights.on === false && T.market.lights.on === false && T.school.lights.light.intensity === 0 && T.school.lights.lamp.color.getHex() === 0x3a3a38 && T.school.teachers.every(f => !f.g.visible) && T.school.students.every(f => !f.g.visible) && T.market.guests.every(f => !f.g.visible),
      'town: with 0 teachers and 0 stalls the lamps are off, the point light is off and the rooms are empty', JSON.stringify(T.inside.lit()));
    // the body walks in through the doorway of the training centre, and not through a wall
    A0.goPlace('school');
    const inOk = h.walk([94, 38], [94, 47], [84, 49.5], [84, 56]);
    check(inOk && rect(T.school.rooms.lobby, A0.P.pos.x, A0.P.pos.z), 'town: the body walks into the training centre through the doorway of its north wall (x 82..86)', `at ${A0.P.pos.x.toFixed(1)}, ${A0.P.pos.z.toFixed(1)}`);
    push(60, 56);
    check(A0.P.pos.x > 72.3 && A0.P.pos.x < 73.2, 'town: it cannot walk through the west wall of the training centre', `x ${A0.P.pos.x.toFixed(2)}`);
    h.walk([84, 56]); push(84, 66);
    check(A0.P.pos.z < 58.0 && A0.P.pos.z > 55, 'town: it cannot walk through the wall between the lobby and the rooms (only through the two doorways)', `z ${A0.P.pos.z.toFixed(2)}`);
    check(h.walk([78.4, 56.8], [78.4, 62]) && rect(T.school.rooms.classroom, A0.P.pos.x, A0.P.pos.z), 'town: the doorway to the classroom lets the body through', `at ${A0.P.pos.x.toFixed(1)}, ${A0.P.pos.z.toFixed(1)}`);
    check(h.walk([78.4, 56.8], [90.1, 56.8], [90.1, 62]) && rect(T.school.rooms.workshop, A0.P.pos.x, A0.P.pos.z), 'town: the doorway to the workshop lets the body through', `at ${A0.P.pos.x.toFixed(1)}, ${A0.P.pos.z.toFixed(1)}`);
    h.walk([90.1, 56.8], [84, 54], [84, 49.5], [75, 49.5]); push(75, 58);
    check(A0.P.pos.z < 52 , 'town: from the road it cannot walk through the shut part of the north wall', `z ${A0.P.pos.z.toFixed(2)}`);
    // the market row
    A0.goPlace('market');
    const inM = h.walk([162.9, 40], [162.9, 56.5], [167, 57.6], [167, 61]);
    check(inM && rect(T.market.inside, A0.P.pos.x, A0.P.pos.z), 'town: the body walks into the market row through the doorway of its north wall (x 165.8..168.2)', `at ${A0.P.pos.x.toFixed(1)}, ${A0.P.pos.z.toFixed(1)}`);
    push(190, 64);
    check(A0.P.pos.x < 177.6 && A0.P.pos.x > 170, 'town: it cannot walk through the east wall of the market row', `x ${A0.P.pos.x.toFixed(2)}`);
    h.walk([167, 61], [167, 57.6], [160, 57.0]); push(160, 62);
    check(A0.P.pos.z < 58, 'town: from the road it cannot walk through the shut part of the market wall', `z ${A0.P.pos.z.toFixed(2)}`);
  }

  // ---- a teacher walks in through the doorway at the pace of the bench clock, never through a wall ----
  {
    const A9 = h.open('?speed=1&post=mayor'), T = A9.T, f = T.school.teachers[0];
    const hidden0 = !f.g.visible;
    A9.district.setTeachers(1);
    let crossed = false, stray = false, seen = false;
    for (let i = 0; i < 3000 && !(f.node === 't1' && !f.path.length); i++) {
      h.tick(); const p = f.g.position;
      if (f.g.visible) seen = true;
      if (p.z > 51.9 && p.z < 52.4) { if (p.x >= 82 && p.x <= 86) crossed = true; else stray = true; }
      if (p.x < 72.3 || p.x > 95.7 || (p.z > 52 && p.z < 52.3 && !(p.x >= 82 && p.x <= 86))) stray = true;
    }
    check(hidden0 && seen && crossed && !stray && f.node === 't1' && A9.shop.s.t % 24 < 22, 'town: at the start of the working hours the teacher comes out of nowhere beyond the doorway, walks in through it and to the board; he never passes a wall', `node ${f.node}, crossed ${crossed}, stray ${stray}`);
  }

  // ---- the training centre: teachers, students, the timetable ----
  {
    const A1 = h.open('?speed=1&post=mayor'), T = A1.T, D1 = A1.district, SC = T.school;
    check(/УЧЕБНЫЙ ЦЕНТР/.test(names(T.panels.school)) && /ТОРГОВЫЙ РЯД/.test(names(T.panels.market)), 'town: the training centre and the market row have their boards', names(T.panels.school).slice(0, 80));
    D1.setTeachers(3); A1.shop.hire(8);
    const placed = wait(() => SC.teachers.every((f, i) => f.node === WORK_PLACES[i] && settled(f)));
    const pos = i => SC.teachers[i].g.position;
    check(placed && rect(SC.rooms.classroom, pos(0).x, pos(0).z) && rect(SC.rooms.workshop, pos(1).x, pos(1).z) && rect(SC.rooms.lobby, pos(2).x, pos(2).z) && pos(0).z > 68,
      'town: the first teacher stands at the classroom board, the second in the workshop, the third in the lobby', SC.teachers.map(f => f.node).join(','));
    check(SC.lights.on === true && SC.lights.light.intensity > 0 && SC.lights.lamp.color.getHex() === 0xfff3dc, 'town: with teachers the lamps and the point light of the school are on');
    A1.goPlace('class'); h.tick(2);
    check(lookAt(SC.teachers[0]).startsWith('Преподаватель Учебного центра'), 'town: the eyes read a teacher', A1.label);
    // the students are real people of the model: hired and not yet started, newcomers off shift with the strength unknown
    D1.setTeachers(1);
    const ok1 = wait(() => figs(SC.students).length === 6 && figs(SC.students).every(settled) && SC.students.every(f => f.pid != null || !f.g.visible));
    const real = f => { const p = A1.shop.s.people.find(q => q.id === f.pid); return p && !p.byHand && (p.state === 'coming' || (p.isNew && p.state === 'staff' && !p.duty && !p.known)); };
    check(ok1 && figs(SC.students).every(real) && new Set(figs(SC.students).map(f => f.pid)).size === 6, 'town: with one teacher six students sit down, each a real person of the model who is not on duty (hired and not started, or a newcomer off shift)', figs(SC.students).map(f => f.pid).join(','));
    check(figs(SC.students).every(f => f.g.visible) && figs(SC.students).every(f => f.sitting && SC.classSeats.includes(f.node) && rect(SC.rooms.classroom, f.g.position.x, f.g.position.z)), 'town: the first six sit at the desks of the classroom, facing the board');
    check(/ждут своей очереди 2/.test(names(SC.boards.timetable)) && /преподавателей 1/.test(names(SC.boards.timetable)), 'town: the timetable counts the teachers and the students who wait', names(SC.boards.timetable).slice(0, 220));
    D1.setTeachers(2);
    const ok2 = wait(() => figs(SC.students).length === 8 && figs(SC.students).every(settled));
    const inShop = figs(SC.students).filter(f => !f.sitting);
    check(ok2 && inShop.length === 2 && inShop.every(f => SC.shopSpots.includes(f.node) && rect(SC.rooms.workshop, f.g.position.x, f.g.position.z) && !f.sitting), 'town: with a second teacher the next students stand at the benches of the workshop', inShop.map(f => f.node).join(','));
    check(/в классе 6, в мастерской 2/.test(names(SC.boards.timetable)) && /3,4 раза быстрее/.test(names(SC.boards.timetable)) && /0,10/.test(names(SC.boards.timetable)), 'town: the timetable follows the model: who studies where, what learnK and trainK give', names(SC.boards.timetable).slice(0, 260));
    A1.goPlace('class'); h.tick(2);
    const s0 = figs(SC.students)[0], p0 = A1.shop.s.people.find(q => q.id === s0.pid), line = lookAt(s0);
    check(line.startsWith(p0.name + ' · новичок сборочного цеха · учится') && /смена [ABC] \d\d:00/.test(line), 'town: the eyes read a student: name, newcomer of the assembly shop, studies, when he works', line);
    // a student who is hired and not started is "coming"; when his turn comes he goes to the bench and walks out of the school
    const boarders = figs(SC.students).filter(f => A1.shop.s.people.find(q => q.id === f.pid).state === 'coming').length;
    check(boarders > 0, 'town: some of the students are people the model has not yet let into the shop', String(boarders));
    // the seat of a student is taken: the hand does nothing on it; a free one can be sat on
    const taken = figs(SC.students).find(f => f.sitting).node, free = SC.classSeats.find(id => !occupied(SC, id));
    check(T.can(SC.cushions[taken].userData) === false && T.can(SC.cushions[free].userData) === true, 'town: a desk taken by a student cannot be sat on, a free one can', `${taken} / ${free}`);
    D1.setTeachers(0);
    const out = wait(() => SC.students.every(f => !f.g.visible) && SC.teachers.every(f => !f.g.visible));
    check(out && SC.lights.on === false && SC.lights.light.intensity === 0, 'town: with 0 teachers everyone leaves through the doorway, the lamps go out and nobody is taught', JSON.stringify(T.inside.lit()));
    function occupied(S0, id) { return S0.students.some(f => f.goal === id && f.pid != null); }
    // the end of the day: the teachers leave at the end of the working hours and come back at the start
    D1.setTeachers(2); A1.shop.hire(2);
    wait(() => SC.teachers[0].node === 't1' && SC.teachers.slice(0, 2).every(settled), 6000);
    h.hours(until(22.2));
    const gone = wait(() => SC.teachers.every(f => !f.g.visible) && SC.students.every(f => !f.g.visible), 9000);
    check(gone && T.crowd.students().class.length === 0, 'town: at 22:00 the teachers and the students walk out through the doorway; nobody is taught at night', `hour ${(A1.shop.s.t % 24).toFixed(1)}`);
    h.hours(until(6.2));
    const back = wait(() => SC.teachers[0].node === 't1' && settled(SC.teachers[0]), 9000);
    check(back, 'town: at 06:00 they come in again and stand at their places', `hour ${(A1.shop.s.t % 24).toFixed(1)}`);
  }

  // ---- the module laid open in the workshop and the mock modules ----
  {
    const A2 = h.open('?speed=1&post=mayor'), T = A2.T, SC = T.school;
    A2.goPlace('class'); h.walk([78.4, 56.8], [90.1, 56.8], [90.1, 59], [90.1, 67.4]);
    const L = SPECS.LAYERS, bad = [];
    SC.parts.forEach((m, i) => {
      h.aimAt(h.mid(m));
      const label = A2.label || '';
      if (!label.startsWith(L[i].name) || !label.includes(`${(L[i].g / 1000).toFixed(1).replace('.', ',')} кг`) || (L[i].n && !label.includes(SPECS.TOOL_NAME[L[i].tool]))) bad.push(`${L[i].key}: ${label.slice(0, 50)}`);
    });
    check(SC.parts.length === 9 && bad.length === 0, 'town: each part of the module laid open answers with its real name, mass, fasteners and tool from the works spec', bad.join(' | '));
    h.aimAt(h.mid(SC.parts[4])); const stageB = A2.label;
    h.aimAt(h.mid(SC.parts[0])); const cover = A2.label;
    check(/шаг 4 из 4/.test(stageB) && /закрыта: плата драйверов, шина постоянного тока/.test(stageB) && /шаг 1 из 4/.test(cover) && /Отвёртка T20/.test(cover), 'town: a part reads its step of the real work: the cover is step 1, the power stage B step 4 under the driver board and the busbar', `${cover.slice(0, 90)} || ${stageB.slice(0, 120)}`);
    h.aimAt(h.mid(SC.parts[7])); const sensor = A2.label;
    check(/остаётся в корпусе/.test(sensor), 'town: a part the bench does not take out says it stays in the hull', sensor);
    A2.goPlace('class'); h.walk([78.4, 56.8], [90.1, 56.8], [90.1, 59], [90.1, 61]);
    h.aimAt(new V3(87.0, 1.1, 62.5));
    check(/Учебный макет модуля СМ-4/.test(A2.label), 'town: the benches of the workshop carry a mock of the module СМ-4', A2.label);
    check(SC.mocks.count === 4, 'town: four practice benches', String(SC.mocks.count));
  }

  // ---- the market row: visitors ----
  {
    const A3 = h.open('?speed=1&post=mayor'), T = A3.T, MK = T.market, D3 = A3.district, S3 = A3.shop.s;
    const off = () => S3.people.filter(p => p.state === 'staff' && !p.duty && !p.byHand);
    const resident = T.crowd.residentOfFlat();
    // 06:00: the B shift is off duty
    D3.setStalls(1);
    off().forEach((p, i) => { p.mood = [0.2, 0.9, 0.4, 0.7, 0.1, 0.5][i % 6]; });
    const top = k => off().filter(p => p !== resident).sort((a, b) => b.mood - a.mood || a.id - b.id).slice(0, k).map(p => p.id).sort().join(',');
    const ids = () => figs(MK.guests).map(f => f.pid).sort().join(',');
    wait(() => figs(MK.guests).length === 4 && figs(MK.guests).every(settled));
    check(off().length >= 5 && ids() === top(4), 'town: one open stall: four visitors, the most discontented people of the shop who are off duty', `${ids()} / ${top(4)} of ${off().length}`);
    check(figs(MK.guests).every(f => f.g.visible) && figs(MK.guests).every(f => f.sitting && MK.tableSeats.includes(f.node) && rect(MK.inside, f.g.position.x, f.g.position.z)) && figs(MK.guests).every(f => { const p = S3.people.find(q => q.id === f.pid); return p.state === 'staff' && !p.duty; }), 'town: they sit at the tables and none is on duty');
    A3.goPlace('canteen'); h.tick(2);
    const g0 = figs(MK.guests)[0], p0 = S3.people.find(q => q.id === g0.pid);
    check(lookAt(g0) === `${p0.name} · после смены · недовольство ${Math.round(p0.mood * 100)} %`, 'town: the eyes read a visitor: name, after the shift, discontent in per cent', A3.label);
    D3.d.market.boycott = 9;
    wait(() => figs(MK.guests).length === 2);
    check(figs(MK.guests).length === 2, 'town: during a boycott half as many visitors', String(figs(MK.guests).length));
    D3.d.market.boycott = 0; D3.setStalls(3);
    wait(() => figs(MK.guests).length === off().length - (off().includes(resident) ? 1 : 0));
    check(figs(MK.guests).length >= 5 && figs(MK.guests).every(f => f.pid !== resident.id), 'town: three open stalls bring every off-duty man of the shop to the canteen, except the resident of the worker\'s flat', `${figs(MK.guests).length}`);
    // the afternoon: the resident (of the A shift) is off duty too, and the most discontented, yet he is at home
    h.hours(until(15));
    resident.mood = 0.99;
    wait(() => figs(MK.guests).length > 0 && MK.guests.every(f => settled(f) || !f.g.visible));
    check(!resident.duty && !figs(MK.guests).some(f => f.pid === resident.id), 'town: the resident of the worker\'s flat is never drawn in the canteen (another scene file draws him at home)', `${resident.name}, duty ${resident.duty}`);
    // 22:00: the traders go home, the canteen is empty at night
    h.hours(until(22.4));
    const nightOff = off().length;
    const empty = wait(() => MK.guests.every(f => !f.g.visible), 9000);
    check(empty && nightOff >= 3, 'town: at night nobody is in the canteen, though people are off duty', `${nightOff} off duty`);
    // the shelves follow the stalls
    D3.setStalls(0); h.tick(5);
    check(MK.goods.every(m => !m.visible) && MK.lights.on === false, 'town: with 0 stalls the shelves are empty and the canteen is dark');
    D3.setStalls(2); h.tick(5);
    const full = MK.goods.filter(m => m.visible).length;
    D3.d.market.boycott = 99; h.tick(5);
    const half = MK.goods.filter(m => m.visible).length;
    D3.setStalls(3); D3.d.market.boycott = 0; h.tick(5);
    check(full === 4 && half === 2 && MK.goods.filter(m => m.visible).length === 6, 'town: the goods of the shop follow the stalls and are half of that during a boycott', `${full} / ${half} of 6 lots`);
    D3.d.market.boycott = 0;
  }

  // ---- seats: a pose only ----
  {
    const A4 = h.open('?speed=1&post=mayor'), T = A4.T;
    A4.goPlace('class'); h.walk([78.4, 62], [80.4, 64.56]);
    const id = 'c22', c = T.school.cushions[id];
    h.aimAt(h.mid(c));
    check(/свободно · E — сесть/.test(A4.label), 'town: a free desk reads «E — сесть» within reach', A4.label);
    h.press('KeyE');
    check(A4.P.seat && A4.P.seat.town === id && h.at(80.4, 65.4, 0.05) && A4.P.eye < 1.4, 'town: E on the desk seats the body there, eyes lower', A4.P.seat ? A4.P.seat.town : 'no seat');
    h.tick(10);
    check(h.at(80.4, 65.4, 0.05) && /вы сидите/.test((h.aimAt(h.mid(c)), A4.label)), 'town: the body stays seated, and the desk says so');
    h.press('KeyW');
    check(!A4.P.seat && h.at(80.4, 64.56, 0.4) && A4.P.eye > 1.6, 'town: a step stands it up at a free spot', `${A4.P.pos.x.toFixed(2)}, ${A4.P.pos.z.toFixed(2)}`);
    A4.goPlace('canteen'); h.walk([159.9, 64.0]);
    const tc = T.market.cushions['s2NL'];
    h.aimAt(h.mid(tc)); h.press('KeyE');
    check(A4.P.seat && A4.P.seat.town === 's2NL' && h.at(159.9, 65.15, 0.05), 'town: E on the bench of a table seats the body there', A4.P.seat ? A4.P.seat.town : 'no seat');
    h.press('KeyE');
    check(!A4.P.seat, 'town: E again stands it up');
  }

  // ---- the meal ----
  {
    const A5 = h.open('?speed=1&post=worker'), T = A5.T, D5 = A5.district, S5 = A5.shop.s;
    const me = () => S5.people.find(p => p.id === D5.d.me);
    const sum = () => me().earned + D5.d.market.till;   // the wallet and the till: the fund and the budget move with time on their own
    const buy = () => { A5.goPlace('canteen'); h.walk([159.0, 64.0]); h.aimAt(h.mid(T.market.machines[1])); const before = [me().earned, D5.d.market.till]; h.press('KeyE'); return before; };
    me().earned = 20; me().fatigue = 0.5;
    D5.setStalls(0, true);
    buy();
    check(me().earned === 20 && D5.d.market.till === 0, 'town: with no stall open the meal is refused, and no money moves', A5.note);
    D5.setStalls(1, true);
    const s0 = sum();
    h.aimAt(h.mid(T.market.machines[1]));
    check(/E — взять обед/.test(A5.label) && /6 кр/.test(A5.label), 'town: the serving line reads the price and «E — взять обед»', A5.label);
    h.press('KeyE');
    check(me().earned === 14 && D5.d.market.till === 6 && Math.abs(me().fatigue - 0.42) < 0.03 && sum() === s0, 'town: a meal moves 6 credits from the wallet to the till of the market row and lowers fatigue; no credit appears or goes', `wallet ${me().earned}, till ${D5.d.market.till}, fatigue ${me().fatigue.toFixed(2)}`);
    {
      const f0 = me().fatigue, r = D5.buyMeal();   // the same call the hand makes: the exact fall of fatigue (too soon after the first meal, so refused)
      check(r.ok === false && r.why === 'gap' && me().fatigue === f0, 'town: the model refuses a meal inside the four hours and changes nothing', JSON.stringify(r));
    }
    check(/Обед: −6 кр/.test(A5.note), 'town: the body is told what happened', A5.note);
    h.press('KeyE');
    check(me().earned === 14 && D5.d.market.till === 6 && /уже обедали/.test(A5.note), 'town: a second meal at once is refused', A5.note);
    h.hours(3.5); h.press('KeyE');
    check(D5.d.market.till === 6, 'town: still refused after three and a half hours');
    h.hours(0.6); h.press('KeyE');
    check(D5.d.market.till === 12 && me().earned === 8 && sum() === s0, 'town: allowed again after four hours', `till ${D5.d.market.till}`);
    me().earned = 3; h.hours(4.1); h.press('KeyE');
    check(D5.d.market.till === 12 && me().earned === 3 && /Не хватает/.test(A5.note), 'town: refused without enough credits', A5.note);
    check(D5.d.market.till > 0 && new RegExp(`выручка торгового ряда: ${D5.d.market.till} кр`).test(names(T.panels.market)) || (h.tick(40), new RegExp(`выручка торгового ряда: ${D5.d.market.till} кр`).test(names(T.panels.market))), 'town: the board of the market row outside shows the takings', names(T.panels.market).slice(0, 200));
    me().earned = 20; h.hours(4.1);
    {
      const f0 = me().fatigue, r = D5.buyMeal();   // the same call the hand makes, so the fall of fatigue is exact
      check(r.ok && r.from === f0 && Math.abs(r.to - Math.max(0, f0 - 0.08)) < 1e-12 && me().earned === 14, 'town: a meal takes exactly 0.08 off the fatigue of the worker', `${f0.toFixed(3)} -> ${r.to.toFixed(3)}`);
    }
    // other posts: a label that says so; nothing is sold
    const A6 = h.open('?speed=1&post=mayor'), D6 = A6.district;
    D6.setStalls(1); A6.goPlace('canteen'); h.walk([159.0, 64.0]); h.aimAt(h.mid(A6.T.market.machines[1])); h.press('KeyE');
    check(/только у рабочего/.test(A6.label) && D6.buyMeal().ok === false && D6.buyMeal().why === 'post' && D6.d.market.till === 0, 'town: for the mayor the serving line says only the worker has a wallet on the bench, and sells nothing', A6.label);
  }

  // ---- everything still inside the land ----
  {
    const A7 = h.open('?speed=1&post=mayor'), T = A7.T, D7 = A7.district;
    D7.setTeachers(3); D7.setStalls(3); A7.shop.hire(8);
    wait(() => figs(T.school.students).length === 12 && figs(T.school.students).every(settled) && figs(T.market.guests).every(settled), 9000);
    const box3 = o => new REAL.Box3().setFromObject(o);
    // (since the hull shop: east of the fence at x 180.5 there is the strip of its rail, to x 190. Only the gantry over the rail
    // may reach into it, and only the train may be on it; the train runs the rail from far off, so its z is free)
    // (since 17.12.2026 the train is unloaded till 13:00, and this look falls in those hours: the crane operator then sits in
    // the cab of the gantry, at x 181.5. A person may be over the strip only so, the whole figure inside the box of the gantry)
    const sensible = T.pick.filter(o => o.visible && !['pallet', 'hauler', 'store'].includes(o.userData.what));
    const gantry = sensible.filter(o => o.userData.what === 'hs_gantry').map(o => box3(o).expandByScalar(0.05));
    const out = sensible.filter(o => {
      const b = box3(o), w = o.userData.what;
      if (w === 'hs_train') return b.min.x < 180.5 || b.max.x > 190;
      if (w === 'hs_staff' && b.max.x > 180.5 && gantry.some(g => g.containsBox(b))) return b.max.x > 190;
      return b.min.x < 69.5 || b.max.x > (w === 'hs_gantry' ? 190 : 180.5) || b.min.z < -44 || b.max.z > 74;
    });
    check(sensible.length > 60 && out.length === 0, 'town: with everybody in, everything the eyes can find is inside x 69.5..180.5, z −44..74; the gantry and the train of the hull shop keep to the strip of the rail, x 180.5..190', `${sensible.length} things; outside: ${out.map(o => o.userData.what).join(',')}`);
    check(/лотков 3/.test(names(T.panels.market)) && /преподавателей 3/.test(names(T.panels.school)), 'town: the boards outside still follow the model', names(T.panels.market).slice(0, 100));
  }
}



// ---------- the shuttle works, inside ----------
if (want('shuttle')) {
  // ----- the model: hidden faults of the shop, the test at the door, the stages, the forecast, the hand -----
  const run = (setup, days, each) => { const D = createDistrict(7); D.setPost('mayor'); setup(D); for (let i = 0; i < 24 * days; i++) { D.advance(1); if (each) each(D); } return D; };
  const chair = k => D => { D.decide('gov', k === 0 ? 'push' : 'both'); const c = D.openCards().find(x => x.kind === 'chair'); D.decide(c.id, c.options[k].key); D.setShCrews(2); D.setFeed(12); };
  {
    let bad = '', sawCard = null;
    const each = D => {
      const L = D.ledger(), Q = D.weakLedger(), W = D.d.works;
      if (L.sum !== L.good || L.back !== L.cage + L.backRoad + L.backGate) bad = bad || 'modules ' + JSON.stringify(L);
      if (Q.sum !== Q.made) bad = bad || 'faults ' + JSON.stringify(Q);
      if (W.store + W.inHull + W.built * SHUTTLE_N + W.inHands + W.rejected !== W.hauled || W.tested !== W.hauled) bad = bad || `door ${W.hauled} in, ${W.tested} tested`;
      sawCard = sawCard || D.openCards().find(c => c.kind === 'reject') || null;
    };
    const calm = run(chair(2), 9, each), calmCard = sawCard;
    sawCard = null;
    const push = run(chair(0), 9, each), W = push.d.works;
    const weak = D => D.shop.s.days.reduce((a, d) => a + d.weak, 0), good = D => D.shop.s.days.reduce((a, d) => a + d.good, 0);
    check(weak(push) > weak(calm) * 2 && weak(push) / good(push) > weak(calm) / good(calm), 'shuttle model: a shop pressed for the plan leaves more hidden faults in its good modules than a calm one', `pressed ${weak(push)} of ${good(push)}, calm ${weak(calm)} of ${good(calm)}`);
    check(!bad, 'shuttle model: every module and every hidden fault is somewhere at every hour (gate, pallet, road, store, hull, built, returned, fleet), and every return is in the cage, on the hauler going back or at the gate of the shop', bad);
    check(push.d.dock.back > 0 && push.d.dock.back + W.cage + (W.trip && W.trip.in ? W.trip.back : 0) === W.rejected, 'shuttle model: the returns ride back to the gate of the assembly shop on the empty hauler and lie there', `${push.d.dock.back} at the gate, ${W.cage} in the cage, ${W.rejected} returned`);
    check(W.rejected > 0 && W.rejected <= W.tested && push.weakLedger().back === W.rejected, 'shuttle model: the works tests every module at its door, and one with a hidden fault goes to the returns and not into a hull', `tested ${W.tested}, returned ${W.rejected}, built ${W.built}`);
    check(sawCard && !calmCard && /усталость \d+ %/.test(sawCard.text) && sawCard.options.some(o => o.key === 'cap'), 'shuttle model: when the returns pile up a card rises to the mayor and names the tired shop; a calm shop raises none', sawCard ? sawCard.text.slice(0, 110) : 'no card');
    check(push.d.mod.weakShipped > 0, 'shuttle model: the faults that go by the dock reach the fleet untested (a gap named in the design note)', `${push.d.mod.weakShipped} went to the fleet`);
  }
  {
    // the unloading: the hauler stands at the door, and the modules leave its bed one by one through the test
    const D = createDistrict(7); D.setPost('mayor'); D.setShCrews(1); D.setFeed(12);
    const W = D.d.works; let seen = [], t1 = null, tin = null, bad = '';
    for (let i = 0; i < 24 * 100 * 3 && tin == null; i++) {
      D.advance(0.01);
      const T = W.trip, L = D.ledger();
      if (L.sum !== L.good) bad = bad || JSON.stringify(L);
      if (T && T.done != null && !T.in) { t1 = t1 ?? D.shop.s.t; if (seen.at(-1) !== T.done) seen.push(T.done); if (L.road !== T.n - T.done) bad = bad || `road ${L.road}`; }
      if (T && T.in && t1 != null) tin = D.shop.s.t;
    }
    const T = W.trip;
    check(!bad && T && seen.length >= T.n && seen.every((v, k) => k === 0 || v === seen[k - 1] + 1) && Math.abs(tin - t1 - UNLOAD_H) < 0.03 && Math.abs(T.t2 - T.tu - HAUL_H) < 1e-9 && W.tested === W.hauled && W.hauled === T.n,
      'shuttle model: the hauler stands half an hour at the receiving door; its modules are tested one after another, each is on the bed or past the test and never in both, and only then it turns back', bad || `${seen.length} looks at the bed, unloaded in ${(tin - t1).toFixed(2)} h`);
  }
  {
    // the card: a cap on overtime is a lever of the mayor, and a word to the shop manager depends on who he is
    const until = (D, max = 24 * 12) => { for (let i = 0; i < max; i++) { D.advance(1); const c = D.openCards().find(x => x.kind === 'reject'); if (c) return c; } return null; };
    const D1 = createDistrict(7); D1.setPost('mayor'); chair(0)(D1);
    const c1 = until(D1), cap0 = D1.d.cap;
    const ok1 = c1 && D1.decide(c1.id, 'cap');
    check(ok1 && D1.d.cap < cap0 && D1.shop.s.over <= D1.d.cap, 'shuttle card: «Потолок переработки» lowers the cap, and the overtime of the shop comes down under it', `cap ${cap0} → ${D1.d.cap}, overtime ${D1.shop.s.over}`);
    const D2 = createDistrict(7); D2.setPost('mayor'); chair(0)(D2);
    const c2 = until(D2), o2 = D2.shop.s.over, p2 = D2.shop.s.pace;
    D2.decide(c2.id, 'ask');
    check(D2.shop.s.over === o2 && D2.shop.s.pace === p2 && /План важнее/.test(D2.d.log.at(-1).text), 'shuttle card: asked, the manager who presses for the plan changes nothing and says so', D2.d.log.at(-1).text);
  }
  {
    // the stages and the forecast
    const D = createDistrict(7); D.setPost('mayor'); D.setShCrews(2); D.setFeed(24);
    let eta = null, t1 = null, stages = [];
    for (let i = 0; i < 24 * 8 * 20 && t1 == null; i++) {
      const W = D.d.works, b0 = W.built;
      if (eta == null && W.inHull >= 1 && W.inHull <= 4 && W.store + W.inHull >= SHUTTLE_N && !D.worksHold()) eta = D.worksEta();
      const st = D.worksStage(); if (stages.at(-1) !== st) stages.push(st);
      D.advance(0.05);
      if (eta != null && W.built > b0) t1 = D.shop.s.t;
    }
    check(eta != null && t1 != null && Math.abs(t1 - eta) < 0.11, 'shuttle model: the forecast on the plan board is the hour the shuttle is really done when the store does not run dry', `forecast ${eta && eta.toFixed(2)} h, done ${t1 && t1.toFixed(2)} h`);
    check(STAGES.every((s, k) => stages.includes(k) || k === STAGES.length - 1) && STAGES[0].at === 0 && STAGES.every((s, k) => k === 0 || s.at > STAGES[k - 1].at), 'shuttle model: a shuttle goes through its stages in order, from the hull on the slip to the cabin', stages.join(' '));
    // the hand (the shuttle above has just left the slip: the hand waits, as the crews do, for the next hull)
    const W = D.d.works;
    const noHull = W.hull === 0 && !D.handTake();
    for (let i = 0; i < 400 && !W.hull; i++) D.advance(0.05);
    check(noHull && W.hull === 1, 'shuttle model: with no hull on the slip a hand takes no module; the next hull comes from the hull shop', `hull ${W.hull}`);
    W.store = Math.max(W.store, 3);   // (the check stocks the store itself: three modules more, named in the ledger below)
    D.d.mod.good += 0;
    const L0 = D.ledger(), h0 = W.inHull, s0 = W.store;
    const took = D.handTake(), again = D.handTake(), L1 = D.ledger();
    const fit = D.handFit(), L2 = D.ledger();
    check(took && !again && W.inHands === 0 && fit && W.store === s0 - 1 && (W.inHull === h0 + 1 || (h0 === SHUTTLE_N - 1 && W.inHull === SHUTTLE_N)) && L1.sum === L0.sum && L2.sum === L0.sum && L1.hands === 1, 'shuttle model: a hand takes one module from the store and fits it into the hull; in between it is counted in the hand', `store ${s0} → ${W.store}, hull ${h0} → ${W.inHull}`);
    D.handTake(); const back = D.handBack();
    check(back && W.store === s0 - 1 && W.inHands === 0 && !D.handFit(), 'shuttle model: or puts it back on the rack; empty hands fit nothing');
  }

  // ----- the hall: a room you walk into -----
  let A = h.open('?speed=1&post=mayor&place=pad');
  let SW = A.T.works, W = A.district.d.works, LD = A.T.LAND;
  const IN = SW.inside, inHall = (x, z) => x > IN.x1 && x < IN.x2 && z > IN.z1 && z < IN.z2;
  check(/ЦЕХ ЧЕЛНОКОВ/.test(h.texts(A.T.panels.works)) && A.T.hulls.length >= 1, 'shuttle: the works has its board and a hull in work', h.texts(A.T.panels.works).slice(0, 80));
  {
    const w = SW.pad().work, p = w.g.position;
    check(w.state === 'work' && inHall(p.x, p.z) && Math.abs(p.x - LD.slip.x) < 0.01 && Math.abs(p.z - LD.slip.z) < 0.01, 'shuttle hall: the hull in work stands on the slip inside the hall', `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    check(SW.gate.k === 0 && !h.walk([127, 45], [127, 53]) && A.P.pos.z < LD.hall.z1 + 0.1, 'shuttle hall: with no crews the gate is shut and the body does not pass it', `stopped at z ${A.P.pos.z.toFixed(2)}`);
    check(!h.walk([113, 47], [113, 53]) && A.P.pos.z < LD.hall.z1 + 0.1, 'shuttle hall: the wall of the hall holds the body', `stopped at z ${A.P.pos.z.toFixed(2)}`);
    const inDoor = h.walk([105.7, 47], [105.7, 51.6], [106.1, 54.6], [121, 54.6], [123.3, 62]);
    check(inDoor && inHall(A.P.pos.x, A.P.pos.z), 'shuttle hall: the person door is open at any hour: on the legs from the pad to the side of the hull', `${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)}`);
    h.aimAt(new REAL.Vector3(LD.slip.x - 2.4, 0.5, 62));
    check(/Стапель: челнок № 1, этап «корпус на стапеле», 0 %/.test(A.label || '') && /бригад нет/.test(A.label || ''), 'shuttle hall: the eyes find the hull on the slip and the visor reads its stage, its percent and why it stands', A.label || '');
    const out = h.walk([123.3, 60], [106.5, 60], [101.5, 60]);
    check(out && A.P.pos.x < LD.hall.x1, 'shuttle hall: and out by the receiving door in the west wall, to the lane where the hauler stops', `${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)}`);
  }
  // ----- a working day: the gate, the crews, the racks, the bays, the stages, the plan board -----
  {
    A.district.setShCrews(2); A.district.setFeed(12);
    let bad = '', sawCarry = false, sawFit = false, sawRoad = 0, steps = [], prev = null, kitGone = new Set(), n = 0;
    const shown = l => l.filter(m => m.visible).length;
    const crewLook = () => {
      for (const f of SW.crew) {
        if (!f.g.visible) continue;
        const p = f.g.position;
        if (!inHall(p.x, p.z) && !(Math.abs(p.x - 105.7) < 0.5 && p.z < IN.z1 + 0.1 && p.z > 48.5)) bad = bad || `a fitter outside the hall at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
        if (f.loaded && f.moving && f.crate.visible) sawCarry = true;
        if (!f.carrier && !f.moving && W.working && f.at.kind === 'bay' && Math.abs(p.z - SW.bayWorld(f.at.i).z) < 0.01) sawFit = true;
      }
    };
    // the first batch comes in; then the bench runs at its own pace for a while (a game hour is thirty seconds), so the people can be watched walking
    for (let i = 0; i < 24 * 20 * 3 && !W.working; i++) { A.district.advance(0.05); h.tick(1); }
    const gateDay = SW.gate.k;
    for (let i = 0; i < 60 * 80 && !(sawCarry && sawFit); i++) { h.tick(1); crewLook(); }
    const outByGate = h.walk([123.4, 62], [123.4, 54.6]) && h.walk([120.5, 54.6], [120.5, 46]) && A.P.pos.z < LD.hall.z1, outZ = A.P.pos.z;
    for (let i = 0; i < 24 * 20 * 3 && W.built < 1; i++) {
      A.district.advance(0.05); h.tick(1); n++;
      const w = SW.pad().work, pct = A.district.worksPct(), st = A.district.worksStage(), full = W.inHull >= SHUTTLE_N;
      if (w.state === 'work') {
        if (shown(w.mods) !== W.inHull) bad = bad || `bays ${shown(w.mods)} for ${W.inHull}`;
        if (!w.parts.every(p => p.m.visible === (pct + 1e-9 >= p.at && !(pct < 0.999 && SW.partHeld(p.at))))) bad = bad || `parts at ${pct}`;   // (what the crane brings is on the hull once the crane has let it down)
        for (const k of SW.kit) if (SW.partHeld(STAGES[k.st].at) && !(k.g.visible || SW.craneState().pending || (SW.craneState().carrying && SW.craneState().st === k.st))) bad = bad || `stage ${k.st} held back with no carry`;
        if (!SW.kit.every(k => k.g.visible === (W.hull === 1 && !full && st < k.st))) bad = bad || `kit at stage ${st}`;   // (no hull on the slip, nothing laid out for it)
        const open = !full && w.g.visible;   // (the next cradle is not on the slip while the finished shuttle is still in the hall)
        if (SW.slot.visible !== open || (open && SW.slot.userData.i !== W.inHull)) bad = bad || `slot ${SW.slot.userData.i} for ${W.inHull}`;
      }
      SW.kit.forEach(k => { if (!k.g.visible) kitGone.add(k.st); });
      if (shown(SW.storeCrates) !== W.store) bad = bad || `racks ${shown(SW.storeCrates)} for ${W.store}`;
      crewLook();
      const hp = A.T.hauler.position;
      if (prev) steps.push(Math.hypot(hp.x - prev.x, hp.z - prev.z));
      prev = {x: hp.x, z: hp.z}; sawRoad = Math.max(sawRoad, hp.z);
    }
    check(W.built === 1 && !bad, 'shuttle hall: while a shuttle is built the bays show the modules of the model, the hull its stage, the racks its store, and the kit by the wall leaves lot by lot', bad || `${n} looks`);
    check(kitGone.size === 3, 'shuttle hall: every lot of what is hung on the hull (wings, tail, cabin) was fitted before the shuttle was done', [...kitGone].join(' '));
    check(sawCarry && sawFit, 'shuttle hall: a carrier walks a module from the racks to the hull and a fitter stands at the bay in work', `${sawCarry} ${sawFit}`);
    check(gateDay === 1 && outByGate, 'shuttle hall: in the working hours the gate is rolled up, and the body walks out under it', `gate ${gateDay}, out at z ${outZ.toFixed(1)}`);
    // (a look here is 0.05 h of the model and one frame: the hauler may not move further than its speed allows in that time)
    const perLook = SW.hauled().roadLen / HAUL_H / 0.95 * (0.05 + 1 / 360) + 0.01;
    check(sawRoad > 58.5 && sawRoad < 60.5 && Math.max(...steps) <= perLook, 'shuttle hall: the hauler drives down the lane to the receiving door, at its own speed (no jump)', `as far as z ${sawRoad.toFixed(1)}, longest step ${Math.max(...steps).toFixed(2)} m of ${perLook.toFixed(2)} m`);
    // the finished hull goes out by the gate
    let gateOk = true, towSteps = [], q = null, sawTow = false, xOff = 0, twoOnSlip = false;
    const done = A.T.hulls.find(x => x.state === 'tow');
    for (let i = 0; i < 400 && done && done.state === 'tow'; i++) {
      A.district.advance(0.01); h.tick(1); sawTow = true;
      const p = done.g.position;
      if (p.z > 44 && p.z < 56) { if (SW.gate.k < 1) gateOk = false; xOff = Math.max(xOff, Math.abs(p.x - LD.slip.x)); }
      if (p.z > LD.hall.z1 && SW.pad().work.g.visible) twoOnSlip = true;
      if (q) towSteps.push(Math.hypot(p.x - q.x, p.z - q.z));
      q = {x: p.x, z: p.z};
    }
    const slotOf = done && LD.slots[done.slot];
    check(sawTow && gateOk && xOff < 0.01 && Math.max(...towSteps) < 1.5 && done.state === 'ready' && Math.abs(done.g.position.x - slotOf.x) < 0.01 && Math.abs(done.g.position.z - slotOf.z) < 0.01 && Math.abs(done.g.rotation.y) < 1e-6,
      'shuttle hall: the finished shuttle is towed out through the open gate to its place on the pad, with no jump', `longest step ${towSteps.length ? Math.max(...towSteps).toFixed(2) : '—'} m, gate ${gateOk}`);
    // the slip is empty until the transporter of the hull shop has brought the next hull (the model's `hull`)
    const emptyAfterTow = W.hull === 0 && !SW.pad().work.g.visible && SW.slipPlate.visible;
    h.aimAt(new REAL.Vector3(LD.slip.x, 0.04, LD.slip.z)); const emptyLabel = A.label || '';
    for (let i = 0; i < 400 && !W.hull; i++) { A.district.advance(0.01); h.tick(1); if (SW.pad().work.g.visible && !W.hull) twoOnSlip = true; }
    h.tick(2);
    check(emptyAfterTow && /Стапель пуст: корпус № 2 везут из цеха корпусов/.test(emptyLabel) && SW.pad().work !== done && SW.pad().work.state === 'work' && inHall(SW.pad().work.g.position.x, SW.pad().work.g.position.z) && SW.pad().work.g.visible && !SW.slipPlate.visible && !twoOnSlip,
      'shuttle hall: the slip stands empty after the finished shuttle has left, the eyes read why, and the next hull is on it only when the transporter of the hull shop has brought it', `empty ${emptyAfterTow} · ${emptyLabel} · two on the slip at once: ${twoOnSlip}`);
    // the plan board follows the model
    A.district.advance(0.3); h.tick(40);
    const t = h.texts(SW.planBoard), eta = A.district.worksEta(), hold = A.district.worksHold();
    check(new RegExp(`ЧЕЛНОК № ${W.built + 1} · ЭТАП: ${STAGES[A.district.worksStage()].name.toUpperCase()}`).test(t) && new RegExp(`модулей в корпусе ${W.inHull} из ${SHUTTLE_N} · на складе ${W.store}`).test(t)
      && (hold && !/ночь/.test(hold) ? t.includes('стоит: ' + hold) : eta != null && t.includes(`готовность: день ${dayOf(eta)}`)) && STAGES.every(s => t.includes(s.name)),
      'shuttle hall: the plan board «График сборки» names the shuttle, its stage, the modules in the hull and in the store, and when it will be done', t.slice(0, 60) + ' … ' + t.slice(t.indexOf('модулей в корпусе'), t.indexOf('флот берёт')));
    h.walk([120.5, 54.6]);   // back in under the gate: the board is not read through a wall
    h.aimAt(h.mid(SW.planBoard.mesh));
    check(/График сборки: челнок № /.test(A.label || ''), 'shuttle hall: the eyes read the plan board from anywhere in the hall', A.label || '');
  }
  // ----- the hand: a module from the rack into the bay -----
  {
    // (who may do this in the game is not decided: on the bench it is whoever walked here, in this check the mayor)
    A = h.open('?speed=1&post=mayor&place=racks');
    SW = A.T.works; W = A.district.d.works; LD = A.T.LAND;
    A.district.setShCrews(1); A.district.setFeed(12);
    let seenStore = false;
    // (not while the hauler is unloaded at the door: then the racks fill module by module under the hand)
    const unloading = () => !!W.trip && !W.trip.in && W.trip.done != null;
    for (let i = 0; i < 24 * 20 * 8 && !(W.store >= 2 && W.inHull < 10 && !unloading()); i++) { A.district.advance(0.05); h.tick(1); }
    seenStore = W.store >= 2;
    A.goPlace('racks'); h.tick(2);
    const s0 = W.store, h0 = W.inHull, L0 = A.district.ledger();
    h.aimAt(h.mid(SW.storeCrates[0]));
    check(seenStore && A.gazeHit && A.gazeHit.kind === 'town' && /Склад модулей цеха челноков: \d+ из 36 · E — взять модуль/.test(A.label || ''), 'shuttle hand: at the racks the eyes find a module and the visor offers to take it', A.label || '');
    h.press('KeyE');
    const L1 = A.district.ledger();
    check(W.inHands === 1 && W.store === s0 - 1 && SW.inHand.visible && L1.sum === L1.good && L1.hands === 1, 'shuttle hand: E takes it: one less on the rack, one in the hands, the count still adds up', `store ${s0} → ${W.store}`);
    // from the racks the bay is out of reach (BODY-2): the eyes find the outline, the hand does nothing
    const slotP = () => SW.slot.position.clone();
    h.aimAt(slotP());
    const far = A.gazeHit;
    h.press('KeyE');
    check(!far && W.inHands === 1 && W.inHull + (W.inHull < h0 ? SHUTTLE_N : 0) >= h0 && W.byHand === 0, 'shuttle hand: from the racks the bay is out of reach and E fits nothing (BODY-2)', A.label || '');
    // carry it on the legs to the side of the hull where the next bay is
    const b = SW.bayWorld(W.inHull), side = b.x < LD.slip.x ? -1 : 1;
    const way = side < 0 ? [[108.1, 54.6], [123.4, 54.6], [LD.slip.x - 3.0, b.z]] : [[108.1, 54.6], [123.4, 54.6], [123.4, 51.9], [130.6, 51.9], [LD.slip.x + 3.0, b.z]];
    const walked = h.walk(...way), hull1 = W.inHull, built1 = W.built;
    h.aimAt(slotP());
    const lab = A.label || '', near = A.gazeHit;
    h.press('KeyE');
    const L2 = A.district.ledger();
    check(walked && near && near.kind === 'town' && /E — поставить модуль/.test(lab) && W.inHands === 0 && W.byHand === 1 && (W.inHull === hull1 + 1 || W.built === built1 + 1) && !SW.inHand.visible && L2.sum === L2.good,
      'shuttle hand: carried to the hull, E fits the module into the next empty bay: the same count the crews keep', `${lab} · hull ${hull1} → ${W.inHull}`);
    // and back to the rack
    h.walk(...(side < 0 ? [[123.4, 54.6]] : [[130.6, 51.9], [123.4, 51.9], [123.4, 54.6]]), [108.1, 54.6], [108.1, 52.7]);
    if (W.store > 0 && W.inHull < SHUTTLE_N) {
      h.aimAt(h.mid(SW.storeCrates[0])); h.press('KeyE');
      const s1 = W.store;
      h.aimAt(new REAL.Vector3(108.58, 1.4, LD.store.z + 0.45)); h.tick(2);   // an upright of the rack
      const lab2 = A.label || '';
      h.press('KeyE');
      check(/E — вернуть модуль/.test(lab2) && W.inHands === 0 && W.store === s1 + 1, 'shuttle hand: with a module in the hands E at the rack puts it back', lab2);
    }
  }
  // ----- the returns in the world: the test stand and the cage -----
  {
    A = h.open('?speed=1&post=mayor');
    SW = A.T.works; W = A.district.d.works;
    chair(0)(A.district);
    // (the cage holds what waits for the hauler; the board counts all that was ever returned)
    for (let i = 0; i < 24 * 10 * 10 && !(W.rejected >= 3 && W.cage >= 1); i++) { A.district.advance(0.1); h.tick(1); }
    A.district.advance(0.05); h.tick(40);
    // (the boards of the town repaint twice a second while the time goes on: a return in the last half second shows at the next round)
    h.until(() => h.texts(SW.testBoard).includes(`возврат ${W.rejected}: `), 60);
    const cage = SW.cageCrates.filter(m => m.visible).length, tb = h.texts(SW.testBoard);
    check(W.rejected >= 3 && W.cage >= 1 && cage === Math.min(12, W.cage) && tb.includes(`возврат ${W.rejected}: скрытый брак`) && tb.includes(`проверено ${W.tested}`), 'shuttle returns: the cage by the receiving door holds what the test returned and the hauler has not yet taken, and the board of the test stand counts all the returns', `${cage} in the cage of ${W.rejected} returned · ${tb}`);
    h.aimAt(h.mid(SW.cageCrates[0]));
    const viaWall = A.label || '';
    A.goPlace('slip'); h.walk([123.4, 62], [110, 62], [108.6, 66]);
    h.aimAt(h.mid(SW.cageCrates[0]));
    check(/Возврат в сборочный цех: в клетке \d+, всего возвращено \d+/.test(A.label || '') && !/Возврат/.test(viaWall), 'shuttle returns: the eyes read the cage from inside the hall, and not through its wall', A.label || '');
    // the way back: the next hauler takes the cage to the gate of the assembly shop
    const Dk = A.district.d.dock, shown = list => list.filter(m => m.visible).length, gate0 = Dk.back;
    let rode = null;
    for (let i = 0; i < 24 * 4 * 20 && Dk.back === gate0; i++) {
      A.district.advance(0.05); h.tick(1);
      if (W.trip && W.trip.in && W.trip.back > 0 && !rode) rode = {n: W.trip.back, load: shown(SW.load), red: SW.load.filter(m => m.visible).every(m => m.material === A.T.TK.M.bad)};
    }
    h.tick(2);
    check(rode && rode.load === rode.n && rode.red && Dk.back === gate0 + rode.n && shown(SW.backCrates) === Math.min(18, Dk.back), 'shuttle returns: the hauler carries what the cage held back along the road (red crates on its bed), and they lie by the pallet at the gate of the assembly shop: as many as the model counts',
      rode ? `${rode.n} rode back, ${rode.load} shown; at the gate ${Dk.back}, shown ${shown(SW.backCrates)}` : 'no return trip seen');
    h.aimAt(h.mid(SW.backCrates[0]));
    A.goPlace('plaza'); h.walk([20, 27], [33, 27]);
    h.aimAt(h.mid(SW.backCrates[0]));
    check(/Возврат цеха челноков: \d+ модулей со скрытым браком лежат у ворот сборочного цеха/.test(A.label || ''), 'shuttle returns: the eyes read the heap of returns at the gate of the shop', A.label || '');
  }
  // ----- the people of the fleet, the crane that hangs what the fleet supplies, the sparks, the hall with no hull, the unloading -----
  {
    const {WORKS_FLEET, WORK_FROM, WORK_TO, CREW_PEOPLE} = await import('./district-model.mjs');
    const hr = t => ((t % 24) + 24) % 24, dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), inStrip = (p, sx) => Math.abs(p.x - sx) <= 3.6 && p.z >= 53 && p.z <= 69;
    // (people walk at a human pace, a model hour is thirty seconds at ×1: the bench runs at ×4 here, which is the same walk per model hour and
    // a quarter of the frames; ×5 and more would be the time-lapse, where people snap. Until 17.12.2026 the hour was six seconds, the bench ran
    // at ×3 and the watches below were bounded by frames: 11 520 frames were four days of the model, 4 800 frames forty hours. Now they are
    // bounded by those hours of the model, not by frames)
    // with no crew nobody of the fleet comes
    {
      const B = h.open('?speed=1&post=mayor');
      B.district.advance((12 - hr(B.shop.s.t) + 24) % 24); h.tick(5);
      check(B.district.d.works.crews === 0 && B.T.works.fleet.length === 2 && B.T.works.fleet.every(f => !f.g.visible), 'shuttle fleet: with no crew in the works the people of the fleet are not there at noon', `${B.T.works.fleet.map(f => f.g.visible).join(' ')}`);
    }
    const Z = h.open('?speed=1&post=mayor'); Z.speed = 4;
    const S = Z.T.works, D = Z.district, Wk = D.d.works, SLx = Z.T.LAND.slip.x, SLz = Z.T.LAND.slip.z;
    D.setShCrews(2); D.setFeed(12);
    const R = {frames: 0, both: false, named: [false, false], night: null, insp: false, inspLabel: '', unl: false, unlAfter: false, bad: '', rules: '', rest: '', jump: '', leave: {}, carry: {}, carryEnd: {}, reach: 0, low: 99, nearLot: {}, nearHull: {}, loadOn: 0,
      held: '', partOn: {}, sparkSeen: false, sparkBad: false, sparkWhere: true, strip: '', stripFrames: 0, fleetStrip: '', fleetPick: S.fleet.every(f => Z.T.pick.includes(f.g)) && !Z.T.pick.includes(S.spark) && S.sparks.every(m => m.raycast() === undefined), tail: 0};
    let prevVis = {}, prev = null, builtT = null, lastBuilt = Wk.built;
    const look = () => {
      const t = Z.shop.s.t, hour = hr(t), hours = hour >= WORK_FROM && hour < WORK_TO, cs = S.craneState(), T = Wk.trip, st = D.worksStage(), full = Wk.inHull >= SHUTTLE_N, fig = [...S.crew, ...S.fleet].filter(f => f.g.visible);
      R.frames++;
      // the two people of the fleet: there in the working hours when the works has a crew, named on the label, gone at night
      if (hours && Wk.crews > 0 && S.fleet.every(f => f.g.visible)) R.both = true;
      S.fleet.forEach((f, i) => { const l = S.label({what: 'fleet', i}, false); if (l.includes(WORKS_FLEET[i].name) && l.includes(WORKS_FLEET[i].role) && l.split(' · ').length === 3) R.named[i] = true; });
      if (R.both && hour >= 4.5 && hour < 5.9) R.night = (R.night ?? true) && S.fleet.every(f => !f.g.visible);
      // the inspector at the test stand while the hauler is unloaded
      if (hours && S.unloadingNow() && S.fleet[0].g.visible) { const l = S.label({what: 'fleet', i: 0}, false); if (dist(S.fleet[0].g.position, S.stations.test) < 0.4 && !S.fleet[0].moving && l.includes(`проверяет модули: ${T.done} из ${T.n}`)) { R.insp = true; R.inspLabel = l; } }
      // the carrier of the last crew at the receiving door, unloading; and carrying again after
      const u = S.crew[Math.max(0, Wk.crews - 1) * CREW_PEOPLE];
      if (hours && S.unloadingNow() && Wk.crews > 0 && u.g.visible && dist(u.g.position, S.stations.recv) < 0.4 && !u.moving && u.doing === `разгружает тягач: ${T.done} из ${T.n}` && S.label({what: 'crew', i: u.i}, false).includes('разгружает тягач')) R.unl = true;
      if (R.unl && hours && !S.meeting() && Wk.working && Wk.hull && u.g.visible && (u.at.kind === 'rack' || u.at.kind === 'bay') && /склад|модуль/.test(u.doing)) R.unlAfter = true;
      // the crane: a lot leaves the wall, the crane takes it, carries it over the hull, lowers it, and goes back to rest
      for (const k of S.kit) { if (prevVis[k.st] && !k.g.visible && Wk.hull === 1 && R.leave[k.st] == null) R.leave[k.st] = t; prevVis[k.st] = k.g.visible; }
      if (!S.kit.every(k => k.g.visible === (Wk.hull === 1 && !full && st < k.st))) R.rules = R.rules || `kit at stage ${st}`;
      const w = S.pad().work; if (w.state === 'work' && !w.parts.every(p => p.m.visible === (D.worksPct() + 1e-9 >= p.at && !(D.worksPct() < 0.999 && S.partHeld(p.at))))) R.rules = R.rules || `parts at ${D.worksPct()}`;
      if (cs.carrying) {
        const k = S.kit.find(x => x.st === cs.st);
        R.carry[cs.st] ??= t; R.carryEnd[cs.st] = t; R.craneLabel ??= S.label({what: 'crane'}, false);
        R.reach = Math.max(R.reach, Math.abs(cs.hook.x - SLx)); R.low = Math.min(R.low, cs.hook.y); if (cs.load) R.loadOn++;
        R.nearLot[cs.st] = Math.min(R.nearLot[cs.st] ?? 99, Math.hypot(cs.hook.x - k.cx, cs.hook.z - k.cz) + (cs.hooked ? 0 : 99));
        R.nearHull[cs.st] = Math.min(R.nearHull[cs.st] ?? 99, Math.hypot(cs.hook.x - SLx, cs.hook.z - (SLz + k.drop.dz)));
        if (!S.kit.every(x => x.load.visible === (x === k && !!cs.load))) R.rest = R.rest || 'two loads shown';
      } else if (!cs.pending && !cs.atRest) R.rest = R.rest || `crane off its rest at ${cs.hook.x.toFixed(1)}, ${cs.hook.y.toFixed(1)}`;
      if (prev && prev.cs.carrying && prev.cs.vmax > 0) {
        const dT = t - prev.t, lim = prev.cs.vmax * dT + 0.08;
        if (cs.load && prev.cs.load && Math.hypot(cs.load.x - prev.cs.load.x, cs.load.y - prev.cs.load.y, cs.load.z - prev.cs.load.z) > lim) R.jump = R.jump || `load ${Math.hypot(cs.load.x - prev.cs.load.x, cs.load.y - prev.cs.load.y, cs.load.z - prev.cs.load.z).toFixed(2)} m of ${lim.toFixed(2)}`;
        if (Math.hypot(cs.hook.x - prev.cs.hook.x, cs.hook.y - prev.cs.hook.y, cs.hook.z - prev.cs.hook.z) > lim) R.jump = R.jump || `hook ${Math.hypot(cs.hook.x - prev.cs.hook.x, cs.hook.y - prev.cs.hook.y, cs.hook.z - prev.cs.hook.z).toFixed(2)} m of ${lim.toFixed(2)}`;
      }
      prev = {t, cs};
      // what the fleet supplies is on the hull from the moment the crane lets it down: held back only while its lot waits for the crane or hangs on the hook
      for (const k of S.kit) {
        const at = STAGES[k.st].at, parts = w.parts.filter(p => p.at === at);
        if (w.state === 'work' && Wk.hull === 1 && S.partHeld(at) && !(k.g.visible || cs.pending || (cs.carrying && cs.st === k.st && cs.load))) R.held = R.held || `stage ${k.st} held back with no carry at ${t.toFixed(2)}`;
        if (cs.carrying && cs.st === k.st && cs.load && parts.some(p => p.m.visible)) R.held = R.held || `stage ${k.st}: the part is on the hull while its load still hangs on the hook`;
        if (w.state === 'work' && parts.length && parts.every(p => p.m.visible) && R.carry[k.st] != null && R.partOn[k.st] == null) R.partOn[k.st] = t;
      }
      // the sparks: while a crew works, at the bay of a fitter, and only then
      if (!Wk.working) { if (S.sparks.some(m => m.visible)) R.sparkBad = true; }
      else for (const m of S.sparks) if (m.visible) { R.sparkSeen = true; if (Math.abs(m.position.x - SLx) > 3 || m.position.z < SLz - 8 || m.position.z > SLz + 8) R.sparkWhere = false; }
      // with no hull on the slip nobody stands where the transporter backs on (a moment is given to step out)
      if (Wk.built > lastBuilt) { lastBuilt = Wk.built; builtT = t; }
      if (Wk.hull === 1) builtT = null;
      if (builtT != null && t - builtT >= 0.3) { R.stripFrames++; const x = fig.find(f => inStrip(f.g.position, SLx)); if (x) R.strip = R.strip || `${x.doing} at ${x.g.position.x.toFixed(1)}, ${x.g.position.z.toFixed(1)}`; }
      if (D.d.hulls.trip && !D.d.hulls.trip.in) { const x = S.fleet.find(f => f.g.visible && inStrip(f.g.position, SLx)); if (x) R.fleetStrip = R.fleetStrip || `${x.name} at ${x.g.position.x.toFixed(1)}, ${x.g.position.z.toFixed(1)}`; }
    };
    const done = () => [3, 4, 5].every(k => R.carryEnd[k] != null) && R.night != null && R.insp && R.unl && R.unlAfter && R.sparkSeen && Wk.built >= 1 && Wk.hull === 1 && R.stripFrames > 30 && !S.craneState().carrying;
    for (const t0 = Z.shop.s.t; Z.shop.s.t < t0 + 96 && !done();) { h.tick(1); look(); }
    const cs0 = S.craneState();
    check(R.both && R.named[0] && R.named[1] && R.fleetPick, 'shuttle fleet: with two crews in the working hours both people of the fleet are in the hall, named on the label with their role and what they do, and the eyes can pick them', `${R.both} ${R.named} ${S.fleet.map(f => f.doing).join(' | ')}`);
    check(R.night === true, 'shuttle fleet: at night, before the shift, nobody of the fleet is in the hall', `${R.night}`);
    check(R.insp && /проверяет модули: \d+ из \d+/.test(R.inspLabel), 'shuttle fleet: while the hauler is unloaded the inspector stands at the test stand and the label says how many modules are checked of the batch', R.inspLabel);
    check([3, 4, 5].every(k => R.leave[k] != null && R.carry[k] != null && R.carry[k] - R.leave[k] >= 0 && R.carry[k] - R.leave[k] < 0.1 && Math.abs((R.carryEnd[k] - R.carry[k]) - S.CARRY_H) < 0.04),
      'shuttle crane: every lot of what the fleet supplies (wings, tail, cabin) is carried: it begins as the lot leaves the wall and lasts the fixed time of the model', [3, 4, 5].map(k => `${k}: wall ${R.leave[k]?.toFixed(2)} carry ${R.carry[k]?.toFixed(2)}–${R.carryEnd[k]?.toFixed(2)}`).join(' · '));
    check([3, 4, 5].every(k => R.nearLot[k] < 0.5 && R.nearHull[k] < 0.5) && R.reach > 10 && R.low < 6.8 && R.loadOn > 20, 'shuttle crane: the trolley goes along x to the lot, the hook goes down to it, and the load is taken over the hull and lowered there', `reach ${R.reach.toFixed(1)} m, hook down to ${R.low.toFixed(1)}, near lot ${[3, 4, 5].map(k => R.nearLot[k]?.toFixed(2))}, near hull ${[3, 4, 5].map(k => R.nearHull[k]?.toFixed(2))}`);
    check(!R.jump && !R.rest && !R.rules, 'shuttle crane: the load and the hook never move further in a look than the speed of the carry allows; with no carry the crane stands at rest with no load; a lot is on the wall exactly when the hull wants it and the parts follow the percent, at every look', R.jump || R.rest || R.rules || `${R.frames} looks`);
    check(!R.held && [3, 4, 5].every(k => R.partOn[k] != null && R.partOn[k] - R.carry[k] > 0.3 && R.partOn[k] <= R.carryEnd[k] + 0.02),
      'shuttle crane: a part the fleet supplies is on the hull from the moment the crane lets it down, not when its stage begins; it is held back only while its lot waits for the crane or hangs on the hook',
      R.held || [3, 4, 5].map(k => `${k}: carry from ${R.carry[k]?.toFixed(2)}, on the hull at ${R.partOn[k]?.toFixed(2)}`).join(' · '));
    check(/Мостовой кран цеха челноков: стоит над отсеком/.test(S.label({what: 'crane'}, false)) && !cs0.carrying && /Кран несёт: (крылья|оперение и двигатели|кабина)/.test(R.craneLabel || ''), 'shuttle crane: the label of the crane says it stands, and while it carries it names the lot', `${S.label({what: 'crane'}, false).slice(0, 60)} · ${R.craneLabel}`);
    check(R.sparkSeen && !R.sparkBad && R.sparkWhere && R.fleetPick, 'shuttle sparks: a spark flickers at the bay of a fitter while the crews work, never when they stand, and the eyes do not pick it', `${R.sparkSeen} ${R.sparkBad} ${R.sparkWhere}`);
    check(R.unl && R.unlAfter, 'shuttle unloading: while the hauler stands at the door the carrier of the last crew stands by the receiving door and unloads it, and after it he carries again', `${R.unl} ${R.unlAfter}`);
    check(!R.strip && R.stripFrames > 30 && !R.fleetStrip, 'shuttle hall: after a shuttle is built and until the next hull is on the slip nobody of the crews or the fleet stands where the transporter backs on, and the fleet keeps clear while it is on its way', R.strip || R.fleetStrip || `${R.stripFrames} looks with no hull`);
  }
  {
    // ----- the crews with no hull for a long while (the hull shop is made to be late): they wait west of the slip, facing the gate -----
    const {CREW_PEOPLE} = await import('./district-model.mjs');
    const Z = h.open('?speed=1&post=mayor'); Z.speed = 4;
    const S = Z.T.works, D = Z.district, Wk = D.d.works, SLx = Z.T.LAND.slip.x;
    D.setShCrews(2); D.setFeed(12);
    for (let i = 0; i < 24 * 20 * 3 && !Wk.working; i++) { D.advance(0.05); h.tick(1); }
    // (the check sets the stage itself: the last module is about to be fitted, and the hull shop has nothing ready and nothing in the jig)
    Wk.store = Math.max(Wk.store, 4); Wk.inHull = 11; Wk.acc = 0.9; D.d.hulls.ready = 0; D.d.hulls.work = 0;
    let t1 = null, bad = '', inStrip = 0;
    for (const t0 = Z.shop.s.t; Z.shop.s.t < t0 + 40 && !(t1 != null && Z.shop.s.t - t1 > 7.5);) {
      h.tick(1);
      if (t1 == null && Wk.built >= 1) t1 = Z.shop.s.t;
      if (t1 != null && Z.shop.s.t - t1 > 0.3 && !Wk.hull) for (const f of [...S.crew, ...S.fleet]) if (f.g.visible && Math.abs(f.g.position.x - SLx) <= 3.6 && f.g.position.z >= 53 && f.g.position.z <= 69) { inStrip++; bad = bad || `${f.doing} at ${f.g.position.x.toFixed(1)}, ${f.g.position.z.toFixed(1)}`; }
    }
    const working = S.crew.filter((f, i) => i < Wk.crews * CREW_PEOPLE && f.at.kind !== 'recv');   // (the one who meets the hauler is elsewhere)
    const waits = working.length >= 3 && working.every(f => f.g.visible && f.at.kind === 'wait' && !f.moving && f.g.position.x <= SLx - 6 && Math.abs(Math.abs(f.g.rotation.y) - Math.PI) < 0.01 && f.doing === 'ждёт корпус из цеха корпусов');
    check(t1 != null && !Wk.hull && waits && !inStrip && S.label({what: 'crew', i: working[0].i}, false).includes('ждёт корпус из цеха корпусов') && Z.district.worksHold() === 'нет корпуса', 'shuttle hall: with no hull on the slip for hours every crew stands at a waiting place west of the slip, facing the gate, and the label says it waits for the hull from the hull shop', bad || `${working.map(f => `${f.at.kind} ${f.g.position.x.toFixed(1)},${f.g.position.z.toFixed(1)}`).join(' | ')} · hold ${Z.district.worksHold()}`);
  }
}




// ---------- the hull shop: metal by rail, a hull in the jig, the transporter to the slip ----------
if (want('hulls')) {
  // ----- the model -----
  const hourOf = t => ((t % 24) + 24) % 24;
  const town = setup => { const D = createDistrict(7); D.setPost('mayor'); D.decide(D.openCards().find(c => c.kind === 'chair').id, 'p' + D.cand.find(c => c.style === 'smart').id); D.decide('gov', 'both'); if (setup) setup(D); return D; };
  {
    // every tonne is somewhere at every step, in three towns: untouched, two crews, three crews
    let bad = '', steps = 0;
    const walk = (D, days) => { for (let i = 0; i < 24 * 4 * days; i++) { D.advance(0.25); steps++; const M = D.metalLedger(); if (M.sum !== M.came || !Object.values(M).every(Number.isInteger) || Object.values(M).some(v => v < 0)) bad = bad || JSON.stringify(M); } return D; };
    const still = walk(town(), 6), two = walk(town(D => { D.setShCrews(2); D.setFeed(12); }), 9), three = walk(town(D => { D.setShCrews(3); D.setFeed(18); }), 9);
    check(!bad && steps > 2000, 'hulls model: every tonne of metal is somewhere at every step (on the train, in the yard, in the jig, in a hull that waits, on the road, on the slip, in a shuttle built): whole tonnes, none lost and none made', bad || `${steps} steps`);
    const H = still.d.hulls;
    check(H.ready === HULL_READY_MAX && H.work === HULL_METAL && still.hullsHold() === 'готовые корпуса некуда ставить' && H.yard <= METAL_YARD && H.yard > METAL_YARD - TRAIN_CAP && still.d.works.hull === 1 && H.sent === 1,
      'hulls model: with the shuttle works shut the hull shop fills its two places for finished hulls and stands; the trains stop when the yard has no room for one', `ready ${H.ready}, jig ${H.work}, yard ${H.yard}, trains ${H.trains}`);
    check(Object.keys(still.d.books).every(k => ['gov', 'dock', 'shop', 'pay', 'medics', 'wages', 'levy', 'fleet', 'bonus'].includes(k)) && !still.shop.s.people.some(p => p.state === 'town') && !still.shop.s.people.some(p => HULL_STAFF.some(q => q.name === p.name)),
      'hulls model: the hull shop is on the books of the fleet: no credit of the settlement moves for it and nobody leaves the labour exchange for it', Object.keys(still.d.books).join(' '));
    const W2 = two.d.works, W3 = three.d.works;
    check(W2.built >= 5 && W3.built >= 7 && two.d.hulls.sent === W2.built + W2.hull && three.d.hulls.sent === W3.built + W3.hull, 'hulls model: with the works open a hull leaves for the slip for every shuttle, and the hull shop keeps up with three crews', `two crews: ${W2.built} shuttles, ${two.d.hulls.sent} hulls sent; three crews: ${W3.built}, ${three.d.hulls.sent}`);
  }
  {
    // the train of the first morning: ordered at 06:00, at the yard at 07:00, unloaded tonne by tonne until 13:00, gone at 14:00
    const D = town(), H = D.d.hulls;
    D.advance(0.25);
    const T = H.train, y0 = H.yard, seen = [];
    let mono = true, last = H.yard, gone = null;
    for (let i = 0; i < 24 * 20 && gone == null; i++) {
      D.advance(0.05);
      if (H.yard < last - 1) mono = false;   // (the shop takes a tonne now and then; the crane only adds)
      last = H.yard;
      if (H.train) seen.push([D.shop.s.t, H.train.left]); else gone = D.shop.s.t;
    }
    const at = t => seen.filter(x => x[0] <= t + 1e-9).at(-1);
    check(T && T.n === TRAIN_CAP && hourOf(T.t0) === TRAIN_AT && at(T.t0 - 0.1)[1] === TRAIN_CAP && at((T.t0 + T.t1) / 2)[1] > 0 && at((T.t0 + T.t1) / 2)[1] < TRAIN_CAP && at(T.t1)[1] === 0 && gone != null && Math.abs(gone - T.t2) < 0.06 && mono,
      'hulls model: the train with metal stops at 07:00 with 24 t, the crane takes it off tonne by tonne for six hours, and the train is gone an hour later', T ? `at ${hourOf(T.t0)}:00, ${T.n} t, half way ${at((T.t0 + T.t1) / 2)[1]} t left, gone at ${gone && hourOf(gone).toFixed(2)}` : 'no train');
    check(H.came === 2 * HULL_METAL + TRAIN_CAP && D.metalLedger().sum === H.came && y0 === HULL_METAL, 'hulls model: the bench opens with one hull on the slip and 12 t in the yard; everything else came by rail', `came ${H.came}`);
  }
  {
    // one hull: its stages in order, working hours only, and the way to the slip
    const D = town(D => { D.setShCrews(2); D.setFeed(24); }), H = D.d.hulls, W = D.d.works;
    const stages = []; let night = false, madeAt = null, m0 = H.made;
    for (let i = 0; i < 24 * 20 * 3 && H.made < m0 + 2; i++) {
      const w0 = H.work, h = hourOf(D.shop.s.t + 0.025);
      const st = D.hullsStage(); if (stages.at(-1) !== st) stages.push(st);
      D.advance(0.05);
      if (H.work > w0 && (h < 6 || h >= 22)) night = true;
      if (H.made > m0 && madeAt == null) madeAt = D.shop.s.t;
    }
    check(HSTAGES.every((s, k) => stages.includes(k) || k === HSTAGES.length - 1) && HSTAGES[0].at === 0 && HSTAGES.every((s, k) => k === 0 || s.at > HSTAGES[k - 1].at) && !night,
      'hulls model: a hull goes through its stages in order, from the cutting of the sheet to the roof, and only in the working hours', stages.join(' '));
    // the slip empties when the shuttle is built; the transporter brings the next hull an hour and a half later, and only then the crews go on
    let t0 = null, t1 = null, fitted = false, hold = '', no = null;
    for (let i = 0; i < 24 * 20 * 6 && t1 == null; i++) {
      const b0 = W.built, in0 = W.inHull;
      D.advance(0.05);
      if (W.built > b0 && t0 == null) { t0 = D.shop.s.t; }
      else if (t0 != null && !W.hull) { if (W.inHull > in0) fitted = true; hold = hold || D.worksHold(); no = no ?? (H.trip && !H.trip.in ? H.sent + 1 : null); }
      else if (t0 != null && W.hull) t1 = D.shop.s.t;
    }
    check(t0 != null && t1 != null && Math.abs(t1 - t0 - HULL_TRIP_H) < 0.11 && !fitted && /корпус везут из цеха корпусов|нет корпуса/.test(hold) && no === W.built + 1 && H.sent === W.built + 1,
      'hulls model: when a shuttle is built the slip is empty; the next hull comes on the transporter in an hour and a half, nothing is fitted meanwhile, and the hull has the number of its shuttle', `empty for ${t0 && t1 ? (t1 - t0).toFixed(2) : '—'} h · ${hold} · hull № ${no}`);
  }
  // ----- the scene of the hull shop: what is drawn is what the model says -----
  {
    const {WORK_FROM, WORK_TO} = await import('./district-model.mjs');
    // one page, two crews and a full feed: the shop works, trains come, hulls go to the slip; the clock is moved in small steps and a frame is drawn after each one
    const Z = h.open('?speed=1&post=mayor&place=yard'), HS = Z.T.hullShop, D = Z.district, H = D.d.hulls, S = D.shop.s, LD = Z.T.LAND, ST = LD.rail.stop;
    D.setShCrews(2); D.setFeed(24);
    const vis = l => l.filter(m => m.visible).length, f2 = x => (+x).toFixed(2);
    const PART_AT = {skid: 1, rib: 2, deck: 3, side: 4, side2: 4, roof: 5};
    const HOME = LD.hready[1], SLIP = LD.slip, TOP = 1.05;
    // the footprint of a thing on the ground: its yaw, and the box x a..b, z -c..c in its own frame
    const toL = (R, x, z) => { const dx = x - R.x, dz = z - R.z; return {x: dx * Math.cos(R.yaw) - dz * Math.sin(R.yaw), z: dx * Math.sin(R.yaw) + dz * Math.cos(R.yaw)}; };
    const toW = (R, lx, lz) => ({x: R.x + lx * Math.cos(R.yaw) + lz * Math.sin(R.yaw), z: R.z - lx * Math.sin(R.yaw) + lz * Math.cos(R.yaw)});
    const away = (R, x, z) => { const l = toL(R, x, z); return Math.hypot(Math.max(R.a - l.x, 0, l.x - R.b), Math.max(Math.abs(l.z) - R.c, 0)); };
    const rim = R => { const o = []; for (let lx = R.a; lx <= R.b + 1e-9; lx += 0.4) for (const lz of [-R.c, R.c]) o.push(toW(R, lx, lz)); for (let lz = -R.c; lz <= R.c + 1e-9; lz += 0.4) for (const lx of [R.a, R.b]) o.push(toW(R, lx, lz)); return o; };
    const gap = (A1, B1) => Math.min(...rim(A1).map(p => away(B1, p.x, p.z)), ...rim(B1).map(p => away(A1, p.x, p.z)));
    const R = {looks: 0, yardBad: '', wagBad: '', hiddenLooks: 0, trainBad: '', south: 0, stood: 0, standBad: '', north: 0, leaveBad: '', far: 0, stepBad: '', trains: 0, gantryMoves: new Set(), parked: 0, parkBad: '',
      jigBad: '', jigStages: new Set(), sheetBad: '', readyBad: '', readySeen: new Set(), hullJump: '',
      trips: 0, eastBad: '', eastLooks: 0, jumpBad: '', rideBad: '', riseMax: 0, before: null, slipOk: null, padOk: null, near: 0, nearMin: 1e9, nearWhere: '', homeOk: null, homeAt: '', gateBad: '', tripEnd: false, carriedAfter: ''};
    let prevT = S.t, prevSz = null, szTop = null, train = null, prevTrans = null, prevHull = new Map(), tripNow = null, lastNotIn = null;
    const look = () => {
      const t = S.t, dt = t - prevT; prevT = t; R.looks++;
      // the metal: the yard shows what is in the yard, the wagons what is left on the train
      if (vis(HS.yardUnits) !== H.yard && !R.yardBad) R.yardBad = `${vis(HS.yardUnits)} sheets in the yard, the model says ${H.yard}, t ${f2(t)}`;
      const tr = H.train, sz = HS.train.position.z;
      if (tr) {
        if (!train || train.t0 !== tr.t0) { train = {...tr}; prevSz = null; szTop = null; R.trains++; }
        if (vis(HS.wagonUnits) !== tr.left && !R.wagBad) R.wagBad = `${vis(HS.wagonUnits)} sheets on the wagons, the model says ${tr.left}, t ${f2(t)}`;
        if (!HS.train.visible && !R.trainBad) R.trainBad = `the train is not drawn at ${f2(t)} though it is ordered`;
        if (prevSz != null) {
          szTop = szTop ?? Math.abs(prevSz);   // the distance it comes from; the top speed of a smooth start is one and a half of the mean
          const top = TOP * 1.5 * szTop / (tr.t0 - tr.tc);
          if (Math.abs(sz - prevSz) > top * dt + 0.05 && !R.stepBad) R.stepBad = `the train moved ${f2(Math.abs(sz - prevSz))} m in ${f2(dt)} h at t ${f2(t)}, the top speed allows ${f2(top * dt)}`;
        }
        if (t < tr.t0 - 0.02) { if (sz > 0 && (prevSz == null || sz <= prevSz + 1e-6)) R.south++; else if (!R.trainBad) R.trainBad = `the train does not come from the south at ${f2(t)}: shift ${f2(sz)}`; }
        else if (t >= tr.t0 && t <= tr.t1) {
          const z0 = HS.train.position.z, zs = HS.wagonUnits.filter(m => m.visible).map(m => m.position.z + z0);
          if (Math.abs(sz) < 1e-6 && zs.every(z => z >= ST.z1 - 0.01 && z <= ST.z2 + 0.01)) R.stood++; else if (!R.standBad) R.standBad = `shift ${f2(sz)} z ${zs.length ? f2(Math.min(...zs)) + '..' + f2(Math.max(...zs)) : '—'} at ${f2(t)}, the stop is ${ST.z1}..${ST.z2}`;
          // the gantry works while there is metal on the train, and stands at its place otherwise
          const g = HS.gantryPose();
          if (tr.left > 0 && t > tr.t0 + 0.1 && t < tr.t1 - 0.1) R.gantryMoves.add(`${f2(g.x)},${f2(g.z)},${f2(g.hy)}`);
        } else if (t > tr.t1 + 0.02) { if (sz <= 0 && (prevSz == null || sz <= prevSz + 1e-6)) R.north++; else if (!R.leaveBad) R.leaveBad = `the train does not leave to the north at ${f2(t)}: shift ${f2(sz)}`; }
        if (t > tr.t2 - 0.05 && -sz > 300) R.far++;
        prevSz = sz;
      } else {
        R.hiddenLooks++;
        if (HS.train.visible && !R.trainBad) R.trainBad = `the train is drawn at ${f2(t)} while none is ordered`;
        prevSz = null;
        const g = HS.gantryPose(); if (R.hiddenLooks > 2) { if (Math.hypot(g.x - 179, g.z - 24) < 0.01 && g.unit == null) R.parked++; else if (!R.parkBad) R.parkBad = `the gantry is not parked at ${f2(t)}: ${f2(g.x)}, ${f2(g.z)}`; }
      }
      // the hull on the slip: its parts follow the stage
      const st = D.hullsStage(), J = HS.jigHull(); R.jigStages.add(st);
      if (!J.parts.every(p => p.m.visible === (st >= PART_AT[p.part])) && !R.jigBad) R.jigBad = `stage ${st} at ${f2(t)}: ${J.parts.map(p => (p.m.visible ? '+' : '-') + p.part).join(' ')}`;
      if (HS.tableSheet.visible && st > 0 && !R.sheetBad) R.sheetBad = `a sheet lies on the cutting table at stage ${st}, t ${f2(t)}`;
      // the finished hulls
      const rd = HS.readyHulls().length; R.readySeen.add(rd);
      if (rd !== H.ready && !R.readyBad) R.readyBad = `${rd} hulls stand finished, the model says ${H.ready}, t ${f2(t)}`;
      for (const x of HS.hulls) {
        if (!x.g.visible) { prevHull.delete(x); continue; }
        const p = x.g.position, q = prevHull.get(x);
        if (q && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 25 && !R.hullJump) R.hullJump = `a hull moved ${f2(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))} m in one look, t ${f2(t)}`;
        prevHull.set(x, {x: p.x, y: p.y, z: p.z});
      }
      // the transporter
      const tp = HS.transporter.position, yaw = HS.transporter.rotation.y, carried = HS.tripHull(), trip = H.trip;
      if (prevTrans && Math.hypot(tp.x - prevTrans.x, tp.z - prevTrans.z) > TOP * 1.5 * HS.LTOT / (HULL_TRIP_H * 0.53) * dt + 0.05 && !R.jumpBad) R.jumpBad = `the transporter moved ${f2(Math.hypot(tp.x - prevTrans.x, tp.z - prevTrans.z))} m in ${f2(dt)} h at t ${f2(t)}`;
      prevTrans = {x: tp.x, z: tp.z};
      if (!trip && Math.hypot(tp.x - HOME.x, tp.z - HOME.z) > 0.01 && !R.homeBadNow && tripNow == null && R.trips === 0) R.homeBadNow = `the transporter is off its place before any trip at ${f2(t)}`;
      if (trip) {
        if (!tripNow || tripNow.t0 !== trip.t0) { tripNow = trip; R.trips++; lastNotIn = null; }
        const k = t - trip.t0;
        if (k <= 0.7) { R.eastLooks++; if (tp.x < 150 && !R.eastBad) R.eastBad = `the transporter is at x ${f2(tp.x)} only ${f2(k)} h after the start`; }
        if (!trip.in) {
          lastNotIn = {t, hull: carried ? {x: carried.g.position.x, y: carried.g.position.y, z: carried.g.position.z, yaw: carried.g.rotation.y} : null, k};
          if (!carried && !R.rideBad) R.rideBad = `no hull on the transporter at ${f2(k)} h of the trip`;
          if (carried) {
            if (Math.hypot(carried.g.position.x - tp.x, carried.g.position.z - tp.z) > 0.05 && !R.rideBad) R.rideBad = `the hull is ${f2(Math.hypot(carried.g.position.x - tp.x, carried.g.position.z - tp.z))} m off the transporter at ${f2(k)} h`;
            if (tp.z > 25 && tp.x < 128) R.riseMax = Math.max(R.riseMax, carried.g.position.y);
          }
          // never within touching distance of a shuttle parked on the pad or towed to it
          if (tp.x < 152) {
            const Tr = {x: tp.x, z: tp.z, yaw, a: -6.5, b: 8.4, c: 3.2};
            for (const s of Z.T.hulls) {
              if (!s.g.visible || (s.state !== 'tow' && s.state !== 'ready')) continue;
              const sp = s.g.position, sy = s.g.rotation.y;
              for (const B of [{x: sp.x, z: sp.z, yaw: sy, a: -7.5, b: 9.0, c: 2.6}, {x: sp.x, z: sp.z, yaw: sy, a: -3.5, b: 1.5, c: 6.2}]) {
                const c = gap(Tr, B); R.near++;
                if (c < R.nearMin) { R.nearMin = c; R.nearWhere = `${s.state} at ${f2(sp.x)}, ${f2(sp.z)}, ${f2(k)} h after the start`; }
              }
            }
          }
        } else if (R.slipOk == null) {
          const w = Z.T.works.pad().work, p = w.g.position, b = lastNotIn;
          R.slipOk = !!b && !!b.hull && Math.hypot(b.hull.x - SLIP.x, b.hull.z - SLIP.z) < 0.5 && b.hull.y < 0.1 && Math.abs(b.hull.yaw - Math.PI / 2) < 0.05 && !carried;
          R.slipAt = b && b.hull ? `last look ${f2(trip.t1 - b.t)} h before: ${f2(b.hull.x)}, ${f2(b.hull.z)}, up ${f2(b.hull.y)}, yaw ${f2(b.hull.yaw)}` : 'no hull';
          R.padOk = w.g.visible && Math.hypot(p.x - SLIP.x, p.z - SLIP.z) < 0.01 && Math.abs(p.y) < 0.01 && Math.abs(w.g.rotation.y - Math.PI / 2) < 0.01;
        }
        if (trip.in && carried && !R.carriedAfter) R.carriedAfter = `the carried hull is still drawn at ${f2(k)} h`;
      } else if (tripNow) {
        const k = t - tripNow.t0;
        if (k > 0 && !R.tripEnd) {
          R.tripEnd = true; R.homeOk = Math.hypot(tp.x - HOME.x, tp.z - HOME.z) < 0.05 && Math.abs(Math.abs(yaw) - Math.PI) < 0.05 && !carried; R.homeAt = `${f2(tp.x)}, ${f2(tp.z)} yaw ${f2(yaw)}`;
        }
      }
      // the gate: up in the working hours and while a trip goes on
      const hr = ((t % 24) + 24) % 24, open = (hr >= WORK_FROM && hr < WORK_TO) || !!H.trip;
      if (R.looks > 5 && Math.abs(HS.gate.k - (open ? 1 : 0)) > 0.99 && !R.gateBad) R.gateBad = `gate ${f2(HS.gate.k)} at ${f2(hr)} h`;
    };
    for (let i = 0; i < 24 * 20 * 8 && !(R.trips >= 1 && R.tripEnd && R.trains >= 1 && R.hiddenLooks > 40 && R.trains >= 2); i++) {
      D.advance(H.trip ? 0.01 : 0.05); h.tick(1); look();
      if (R.tripEnd && R.trains >= 1 && S.t > tripNow.t2 + 0.3 && R.hiddenLooks > 40) break;
    }
    check(!R.yardBad && !R.wagBad && R.trains >= 1, 'hull shop metal: at every look over a whole train the yard shows exactly the sheets the model has in the yard and the wagons exactly the sheets still on the train', R.yardBad || R.wagBad || `${R.looks} looks, ${R.trains} trains`);
    check(!R.trainBad && R.hiddenLooks > 20 && R.south > 10, 'hull shop train: with no train ordered nothing of it is drawn, and an ordered one comes in from the south', R.trainBad || `${R.hiddenLooks} looks with none, ${R.south} looks on the way in`);
    check(!R.standBad && R.stood > 20 && !R.leaveBad && R.north > 10 && R.far > 0, 'hull shop train: the train stands in the stop of the line while it is unloaded, and leaves to the north', R.standBad || R.leaveBad || `${R.stood} looks standing, ${R.north} looks leaving`);
    check(!R.stepBad, 'hull shop train: the train never moves further in a look than the top speed of its smooth start and stop allows', R.stepBad || 'ok');
    check(R.gantryMoves.size > 8 && !R.parkBad && R.parked > 10, 'hull shop gantry: the crane over the yard works while the train has metal on it, and stands parked by its place when there is no train', R.parkBad || `${R.gantryMoves.size} different poses at work, ${R.parked} looks parked`);
    check(!R.jigBad && R.jigStages.size >= 6 && !R.sheetBad, 'hull shop jig: the parts of the hull on the stocks follow the stage of the model at every look, and a sheet lies on the cutting table only at the first stage', R.jigBad || R.sheetBad || `stages seen ${[...R.jigStages].sort().join(',')}`);
    check(!R.readyBad && R.readySeen.has(1) && R.readySeen.has(2) && !R.hullJump, 'hull shop hulls: the number of finished hulls standing in the hall is the number the model says, and none of them jumps', R.readyBad || R.hullJump || `seen ${[...R.readySeen].sort().join(',')}`);
    check(R.trips >= 1 && !R.eastBad && R.eastLooks > 20 && !R.jumpBad && !R.rideBad, 'hull shop transporter: for the first 0.7 h of a trip it stays in the hall, it never jumps, and the hull rides on it', R.eastBad || R.jumpBad || R.rideBad || `${R.eastLooks} looks in the first 0.7 h, ${R.trips} trips`);
    check(R.riseMax > 0.2 && R.riseMax < 0.3, 'hull shop transporter: the hull rides a little above the ground on the road', `at most ${f2(R.riseMax)} m up`);
    check(R.slipOk === true && R.padOk === true && !R.carriedAfter, 'hull shop transporter: at the end of the leg the hull stands on the slip exactly where the works draws its own, and the carried hull is gone', `${R.slipAt}; the works hull ${R.padOk}`);
    check(R.near > 20 && R.nearMin > 0.15, 'hull shop transporter: with a shuttle parked or towed on the pad the transporter never comes within touching distance of it', `the closest ${f2(R.nearMin)} m (${R.nearWhere}), ${R.near} measures`);
    check(R.tripEnd && R.homeOk === true, 'hull shop transporter: the transporter comes home empty to its place in the hall', R.homeAt);
    check(!R.gateBad, 'hull shop gate: the gate of the hall is up in the working hours and while the transporter is out, and down at night', R.gateBad || 'ok');
  }
  {
    // the people, and the body: the page runs at ×4 (a walk per model hour as at ×1, a quarter of the frames)
    const {WORK_FROM, WORK_TO} = await import('./district-model.mjs');
    const B = h.open('?speed=4&post=mayor&place=hulls'), HS = B.T.hullShop, D = B.district, H = D.d.hulls, S = D.shop.s, hr = () => ((S.t % 24) + 24) % 24;
    // (the crane operator on his way up to the cab of the gantry or down from it is in the shop but out of sight, as `hulls-scene.mjs`
    // says; the passage is 0.04 h. Since 17.12.2026 the train is unloaded till 13:00, inside the hours this look counts)
    const seen = () => HS.staff.filter((f, i) => f.g.visible || (i === 5 && f.mode === 'transit' && S.t < f.until + 1e-9)).length, f2 = x => (+x).toFixed(2);
    h.until(() => hr() >= 11, 4000);   // (the people walk from the door at a human pace: a few model hours after the start of the shift they are all at their places)
    const day = seen(), want7 = HULL_STAFF.every((p, i) => HS.label(HS.staff[i].g.userData, true) && HS.label(HS.staff[i].g.userData, true).startsWith(`${p.name} · ${p.role} · `));
    check(day === 7 && want7, 'hull shop people: in the working hours seven people are in the shop, and the label of each carries his name, his trade and what he does now', `${day} figures · ${HS.staff.map(f => f.doing).join(' / ')}`);
    // the eyes
    const eyes = o => { h.aimAt(h.mid(o)); return B.label || ''; };
    const jigPart = HS.jigHull().parts.find(p => p.m.visible), lj = eyes(jigPart ? jigPart.m : HS.jigPlate);
    check(new RegExp(`корпус № ${D.hullNo()}`).test(lj) && /этап «/.test(lj), 'hull shop eyes: looking at the hull on the stocks reads its number and stage', lj);
    const lb = eyes(HS.planBoard.mesh);
    check(lb.includes(`металл на складе ${H.yard} т из 48`) && lb.includes(`корпус № ${D.hullNo()}`) && /поезд: /.test(lb) && /готовых корпусов \d из 2/.test(lb), 'hull shop eyes: the board in the hall reads the hull, the metal, the finished hulls and the train', lb);
    const lc = HS.label(HS.gate.m.userData, true) || '', lt = eyes(HS.tableSheet.visible ? HS.tableSheet : HS.jigPlate);
    check(/ворота/i.test(lc) && /\S/.test(lt), 'hull shop eyes: the gate and the cutting table have a label', `${lc} · ${lt}`);
    // the way in: by the person door, and not through the wall
    B.goPlace('yard'); h.tick(3);
    const ly = (h.aimAt(h.mid(HS.yardUnits.find(m => m.visible) || HS.yardUnits[0])), B.label || '');
    check(new RegExp(`Склад металла.*${H.yard} т из 48`).test(ly), 'hull shop eyes: looking at the yard reads how many tonnes of metal lie there', ly);
    const IN = HS.hall, wall = h.walk([165, 37.5], [165, 31]) || false, zWall = B.P.pos.z;
    B.goPlace('yard'); h.tick(3);
    const door = h.walk([153.9, 37.5], [153.9, 33], [153.9, 30.5]);
    check(!wall && zWall > IN.z2 && door && B.P.pos.x > IN.x1 && B.P.pos.z < IN.z2, 'hull shop body: the body walks into the hall by the person door and cannot walk through the wall of the hall', `wall stopped it at z ${f2(zWall)} (${IN.z2}), door: ${door} at ${f2(B.P.pos.x)}, ${f2(B.P.pos.z)}`);
    // the whole day: in the working hours seven, at night none, and in the evening they walk to the door and go
    let hoursBad = '', nightBad = '', evening = [], dayLooks = 0, nightLooks = 0, clump = '', apart = 0;
    while (S.t < 24 + 9) {
      h.tick(30);
      const x = hr(), u = x < WORK_FROM ? x + 24 : x, n = seen();   // (the hour counted on from the start of the shift)
      if (S.t > 24 + WORK_FROM && S.t < 24 + WORK_FROM + 3) {
        // the morning of the second day: they come in by the door one after another
        const mv = HS.staff.filter(f => f.g.visible && f.moving && f.mode === 'hall');
        for (let a = 0; a < mv.length; a++) for (let b = a + 1; b < mv.length; b++) {
          const d = Math.hypot(mv[a].g.position.x - mv[b].g.position.x, mv[a].g.position.z - mv[b].g.position.z);
          if (d < 0.3) { if (!clump) clump = `${mv[a].name} and ${mv[b].name} are ${f2(d)} m apart at ${f2(x)} h`; } else apart++;
        }
      }
      if (u >= WORK_FROM + 4.5 && u < WORK_TO - 0.5) { dayLooks++; if (n !== 7 && !hoursBad) hoursBad = `${n} figures at ${f2(x)} h`; }
      if (u >= WORK_TO + 5 && u < WORK_FROM + 24 - 0.2) { nightLooks++; if (n !== 0 && !nightBad) nightBad = `${n} figures at ${f2(x)} h`; }
      if (u >= WORK_TO && u < WORK_TO + 5) evening.push(n);
    }
    check(!hoursBad && dayLooks > 20 && !nightBad && nightLooks > 20, 'hull shop people: in the working hours all seven are in the shop, and at night nobody is', hoursBad || nightBad || `${dayLooks} looks by day, ${nightLooks} at night`);
    check(evening[0] > 0 && evening.every((n, k) => k === 0 || n <= evening[k - 1]) && evening.at(-1) === 0, 'hull shop people: after the shift the people are seen walking to the person door one after another, and then they are gone', `in view in the evening: ${evening.filter((_, k) => k % 6 === 0).join(' ')}`);
    check(!clump && apart > 0, 'hull shop people: in the morning they come in by the door one after another, and no two of them walk as one figure', clump || `${apart} pairs of walkers seen, each apart`);
  }
}

// ---------- the story of the bench «Пропуск», the keys of the bench clock, the menu of the debug ----------
// (Миша, 16.12.2026: time faster and slower by keys; a menu that calls events for the debug; a story from the worker up
// to the mayor, then out of the closed settlement to the city and the capital.) The steps are done by the model's own
// doors where they are cheap (the reader, the cards, the levers, the plan, the visits); the long ones (two modules by hand,
// a goal met over days, a shuttle taken, the flight) are marked by the menu of the debug, the same door a tester uses.
if (want('story')) {
  const {KIT_FEE} = await import('./manager-model.mjs');
  const {ACTS} = await import('./story.mjs');
  const {tick, press, texts} = h;
  const A = h.open('?story=1&speed=1'), st = A.story, d = A.district.d, s = A.shop.s, J = A.J, P = A.P;
  const facts = () => A.storyFacts();
  const board = () => tick(40);   // the story is read with the boards, twice a second
  const people = () => s.people.length, money = () => s.fund + d.budget;
  const meP = () => s.people.find(p => p.id === d.me);
  board();
  check(d.post === 'worker' && st && st.act().id === 'worker' && /СЮЖЕТ · I из 5 · РАБОЧИЙ/.test(texts(A.quest)) && texts(A.quest).includes(ACTS[0].steps[0].text),
    'story: ?story=1 starts at a bench as a worker, and the step to do is at the top of the visor', texts(A.quest).slice(0, 160));
  // the settlement is closed: no pass, no tram out and no ship from the hub
  const gateNo = J.go(J.tram, {car: J.tram});
  tick(60);   // the panel of the tram is painted now and then
  check(/Пропуск/.test(gateNo) && !J.tram.run && J.tram.at === 'town' && /ВЫЕЗД ПО ПРОПУСКУ/.test(texts(J.tram.panel)),
    'story: before the pass the tram does not leave the settlement and says why', gateNo);
  // the keys of the bench clock: + and − step through ×1..×60, never below ×1 (no pause, WORLD-3)
  const seen = [];
  for (let i = 0; i < 7; i++) { press('Equal'); seen.push(A.speed); }
  for (let i = 0; i < 8; i++) { press('Minus'); seen.push(A.speed); }
  press('BracketRight'); seen.push(A.speed); press('BracketLeft'); seen.push(A.speed);
  check(seen.join(',') === '2,5,10,20,60,60,60,20,10,5,2,1,1,1,1,2,1', 'bench clock: + and − (and ] [) step the speed up and down, ×1 to ×60, never to a stop', seen.join(','));

  // act I: the worker. The reader at the gate is the works' own door; the two modules are marked by the menu
  A.works.clock(); board();
  const sI = st.s.done['worker.clock'];
  A.debug.run('step'); A.debug.run('step'); board();
  const before = {people: people(), money: money(), boss: s.people.find(p => p.state === 'manager')};
  A.openProjection(); tick(90); A.proj.view = 'me'; board(); A.closeProjection(); tick(60);
  const me = meP(), old = before.boss && s.people.find(p => p.id === before.boss.id);
  check(sI && d.post === 'shop' && st.act().id === 'shop' && me.state === 'manager' && old && old.state === 'staff',
    'story act I: clocked in, two modules, the tab of the shift seen: the worker becomes the shop manager, the one over him goes back to his bench', `${d.post}, me ${me.state}, old ${old && old.state}`);
  check(people() === before.people && money() === before.money && A.shop.openCards().some(c => c.id === 'goal' && c.state === 'open'),
    'story act I: the post changes nothing in the books (the people, the fund and the budget are the same) and the new manager gets the goal card', `${before.people}→${people()}, ${before.money}→${money()}`);

  // act II: the shop manager. The office is seen, the card, a lever and a person on the ring are the shop's own doors
  P.pos.set(A.OF.x1 + 2, A.OF.y, A.OF.z1 + 2); board();
  A.shop.decide('goal', A.shop.openCards().find(c => c.id === 'goal').options[0].key);
  A.shop.setPace(s.pace > 1 ? 1 : 1.1);
  const move = s.people.find(p => p.state === 'staff' && p.id !== d.me);
  A.shop.plan(move.id, move.shift === 'A' ? 'B' : 'A');
  board();
  const sII = ACTS[1].steps.slice(0, 4).every(x => st.s.done['shop.' + x.id]);
  A.debug.run('step');   // the goal of the shop, met over days
  const b2 = {people: people(), money: money()};
  P.pos.set(30, 0, 118); board();   // (from the dock: the body is out of both offices)
  check(sII && d.post === 'deputy' && st.act().id === 'deputy' && meP().state === 'town' && !d.chair,
    'story act II: the office, the card, a lever, a person moved: the shop manager becomes the deputy of the mayor and the shop waits for his heir', `${d.post}, me ${meP().state}`);
  check(people() === b2.people && money() === b2.money && A.district.openCards().length > 0 && A.district.openCards().every(c => ['chair', 'shuttle', 'modask', 'teacher'].includes(c.kind)),
    'story act II: the post changes nothing in the books, and only the cards of the nodes rise to the deputy', A.district.openCards().map(c => c.kind).join(','));
  const cap0 = d.cap, t0 = d.school.teachers;
  check(!A.district.setCap(cap0 === 2 ? 4 : 2) && d.cap === cap0 && A.district.setTeachers(t0 + 1) && d.school.teachers === t0 + 1,
    'story act III: the deputy holds the levers of the nodes, not the policies of the mayor (the cap of the overtime stays)', `cap ${cap0}→${d.cap}, teachers ${t0}→${d.school.teachers}`);

  // act III: the deputy. The heir by the card, the nodes by the levers and by the legs
  const chair = A.district.openCards().find(c => c.kind === 'chair');
  A.district.decide(chair.id, chair.options[0].key);
  const visit = (x, z, y = 0) => { P.pos.set(x, y, z); board(); };
  const B = A.S.B, L = A.T.LAND || null;
  visit((B.clinic.x1 + B.clinic.x2) / 2, B.clinic.z1 - 4); A.district.setMedics(d.clinic.medics === 1 ? 2 : 1);
  visit(84, 62); A.district.setStalls(d.market.stalls + 1);
  visit(167, 64); A.district.setFeed(d.feed === 0 ? 6 : 0);
  visit(162, 23); visit(127, 62); visit(60, 130);
  board();
  const sIII = ACTS[2].steps.slice(0, 7).map(x => (st.s.done['deputy.' + x.id] ? '+' : '-') + x.id).join(' ');
  check(!sIII.includes('-'), 'story act III: the heir appointed, the clinic, the school, the market, the hull shop, the shuttle works and the dock visited and set', sIII);
  A.debug.run('step');   // a shuttle taken by the fleet
  const stood = P.pos.clone();
  board();
  check(d.post === 'mayor' && st.act().id === 'mayor' && A.district.openCards().some(c => c.id === 'gov') && d.goal.state === 'open' && d.goal.byDay > A.shop.day() && A.kit.position.distanceTo(A.KO) < 1e-6 && P.pos.distanceTo(stood) < 1e-6,
    'story act III: the deputy becomes the mayor where he stands, the governor sends his goal, and the desk of the office stands in the tower (moved while nobody looked)', `${d.post}, goal ${d.goal.target} by ${d.goal.byDay}`);

  // act IV: the mayor. The tower, the governor's card; the goal met over days is marked
  visit(A.S.OFF.x, A.S.OFF.z, A.S.OFF.y);
  A.district.decide('gov', 'push'); board();
  const sIV = st.s.done['mayor.tower'] && st.s.done['mayor.gov'];
  A.debug.run('step'); board();
  check(sIV && st.pass && st.act().id === 'road', 'story act IV: the tower, the governor\'s card, his goal: the pass is given', `pass ${st.pass}`);
  const ride = J.go(J.tram, {car: J.tram});
  check(!!J.tram.run && /город/.test(ride), 'story act V: with the pass the tram goes to the city', ride);

  // act V: the road. The hub (the place of the bench, the ride is ten minutes); the flight needs the capital, absent here
  J.tram.run = null; J.tram.shut(false);
  A.goPlace('city'); board();
  A.debug.run('step'); board();
  check(st.s.done['road.tram'] && st.end && /пройден/.test(st.view(facts()).line), 'story act V: at the hub and then in the capital the story ends', st.view(facts()).line);

  // the menu of the debug: the doors of the day opened now, nothing outside the books
  const D2 = h.open('?speed=1'), s2 = D2.shop.s, d2 = D2.district.d;
  const list = D2.debug.list();
  check(['Время', 'События', 'Сюжет', 'Места'].every(g => list.some(a => a.g === g)), 'debug menu: time, events, story and places', list.map(a => a.id).join(','));
  const f0 = s2.fund, day0 = s2.supplyDay;
  const tr = D2.debug.run('truck'), n = s2.supply && s2.supply.n;
  check(tr === '' && n > 0 && f0 - s2.fund === n * KIT_FEE && D2.debug.run('truck') !== '', 'debug menu: the truck with kits comes now and is paid from the fund, kit by kit; a second one waits for the first', `${n} kits, ${f0}→${s2.fund}, day ${day0}→${s2.supplyDay}`);
  const came = d2.hulls.came, tr2 = D2.debug.run('train');
  check(tr2 === '' ? d2.hulls.came - came === 24 && !!d2.hulls.train : !!d2.hulls.train && d2.hulls.came === came, 'debug menu: the metal train comes by its rail, counted as it comes, or says it is already on the way', tr2 || `+${d2.hulls.came - came} t`);
  const fl = D2.debug.run('fleet'), tk = d2.works.taken;
  check(d2.works.ready ? fl === '' : fl !== '' && d2.works.taken === tk, 'debug menu: the fleet takes only a shuttle that is there', fl);
  const tt = s2.t; D2.debug.run('h1');
  check(Math.abs(s2.t - tt - 1) < 1e-9 && D2.debug.run('nothing') !== '', 'debug menu: +1 hour moves the bench clock by one hour; an unknown line does nothing', `${tt}→${s2.t}`);
  const cl = s2.people.filter(p => p.state === 'clinic').length, inj = D2.debug.run('injury');
  check(inj === '' ? s2.people.filter(p => p.state === 'clinic').length === cl + 1 : true, 'debug menu: an injury sends one person from a bench to the clinic', inj || `${cl}→${cl + 1}`);
}

// ---------- the other type of the panels: «шрифты как в EVE Online» (Миша, 16.12.2026; a proposal, ?ui=eve) ----------
// The plain type stays as it was for every page that does not ask; the other one changes only the look: the same
// boards paint, the same zones stay under the eyes.
if (want('ui')) {
  const {tick} = h;
  const {setType, setFont, TYPE, INK} = await import('./devices.mjs');
  const g = {font: '', letterSpacing: '0px'};
  setFont(g, 500, 20, 'СТРАТЕГИЧЕСКИЙ ВИД');
  const plainFont = g.font, plainGap = g.letterSpacing, ink0 = INK.text;
  check(TYPE.name === 'plain' && /^500 20px "Segoe UI"/.test(plainFont) && plainGap === '0px', 'ui: with no ?ui the panels keep the plain type, with no spacing', `${plainFont} · ${plainGap}`);
  const zonesOf = A => { A.openProjection(); tick(90); const out = {}; for (const v of ['shop', 'district', 'map']) { A.proj.view = v; tick(30); out[v] = A.proj.zones.length; } A.closeProjection(); tick(30); return out; };
  const z0 = zonesOf(h.open('?speed=1&post=mayor'));
  // the windows of the other type (Миша: «ещё более по их образу … с этими окошками»): drawn by a recording canvas
  const {win, ticks, WIN} = await import('./devices.mjs');
  const rec = () => { const r = {fills: []}; r.g = {fillStyle: '', strokeStyle: '', lineWidth: 1, fillRect(x, y, w, hh) { r.fills.push({c: this.fillStyle, x, y, w, h: hh}); }, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}}; return r; };
  const p0 = rec(), w0 = win(p0.g, 10, 20, 300, 200); p0.g.strokeStyle = INK.line; ticks(p0.g, 10, 20, 120, 30);
  check(setType('eve') && TYPE.name === 'eve' && !setType('nothing'), 'ui: the type «eve» is there, an unknown one is refused', TYPE.name);
  {
    const p1 = rec(), w1 = win(p1.g, 10, 20, 300, 200, {hh: 32});
    const lit = p1.fills.some(f => f.c === WIN.lit && f.x === 10 && f.y === 20 && f.w === 300 && f.h === 2), band = p1.fills.some(f => f.c === WIN.head && f.y === 20 && f.h === 32);
    const b1 = rec(), b2 = rec(); b1.g.strokeStyle = INK.line; b2.g.strokeStyle = INK.attention; ticks(b1.g, 10, 20, 120, 30); ticks(b2.g, 10, 20, 120, 30);
    const bar = (r, c) => r.fills.some(f => f.c === c && f.x === 10 && f.y === 20 && f.w === 3 && f.h === 30);
    check(w0 === false && !p0.fills.length && w1 === true && lit && band && bar(b1, WIN.lit) && bar(b2, INK.attention), 'ui eve: a part of a panel is a window with a header band and a lit top edge; a button has a lit bar on its left, amber under the eyes; the plain type draws none of it',
      JSON.stringify({w0, plain: p0.fills.length, w1, lit, band}));
  }
  setFont(g, 500, 20, 'СТРАТЕГИЧЕСКИЙ ВИД'); const capsGap = g.letterSpacing, capsFont = g.font;
  setFont(g, 500, 20, 'Стратегический вид'); const lowGap = g.letterSpacing;
  check(/"Exo 2"/.test(capsFont) && capsGap !== '0px' && lowGap === '0px', 'ui eve: Exo 2; a label in capitals is spaced wide, a line of words is not', `${capsFont} · ${capsGap} · ${lowGap}`);
  let z1 = null, err = '';
  try { z1 = zonesOf(h.open('?speed=1&post=mayor')); } catch (e) { err = String(e && e.message || e); }
  check(!err && z1 && Object.keys(z0).every(k => z1[k] === z0[k] && z0[k] > 0), 'ui eve: the shop, the settlement and the map paint in the other type with the same zones', err || JSON.stringify({z0, z1}));
  setType('plain');
  check(TYPE.name === 'plain' && INK.text === ink0, 'ui: back to the plain type, its colours come back', INK.text);
}

console.log(`\ninside: ${h.stats.frames} frames, ${h.stats.draws} draws in the last`);
process.exit(h.failed ? 1 : 0);
