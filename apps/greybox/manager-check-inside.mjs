// Check the insides of the settlement on the manager bench, in Node, without a browser or a GPU: the flats of
// the house of the three posts, the training centre, the market row and the shuttle works. The page is played
// by the body, as in `manager-check.mjs`, which runs this file at its end; alone it takes a minute or two.
// Usage (from apps/greybox, after npm ci): node manager-check-inside.mjs [homes] [town] [shuttle]
// With no name every section runs. Each check names what it proves; the exit code is not 0 if one fails.
import { harness } from './check-kit.mjs';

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
    check(c.ride(1) && c.enter('worker'), 'worker: up to the third floor and in at his door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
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
    check(lie.hit && lie.took && /^кровать · E — лечь · усталость уходит в 2,5 раза быстрее · кв\. 4$/.test(lie.label), 'bed: the eyes read «лечь» on the worker\'s own bed and E lays him down', lie.label);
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
    check(sit.hit && sit.took && /^стул · E — сесть · усталость уходит в 1,5 раза быстрее · кв\. 4$/.test(sit.label) && eyesAt(c, sc), 'chair: the worker sits at his table, eyes 1.15 m above the floor', sit.label);
    const d3 = fall();
    check(me().rest === 1.5 && d3 / d1 > 1.4 && d3 / d1 < 1.6, 'rest: an hour on the chair of his flat takes off one and a half times the fatigue', `${(d3 * 100).toFixed(2)} % against ${(d1 * 100).toFixed(2)} %`);
    c.standStep(); tick(2);
    check(!P.seat && me().rest === 1 && c.free(P.pos.x, P.pos.z, sc.y), 'chair: a step stands him up on a free spot and the rate is 1 again');

    // the papers
    const pay = () => texts(HM.docs.payslip.p), items = d => texts(d.p).split(' | ');
    c.goTo('worker', 'chair');
    check(/^Расчётный лист · кв\. 4$/.test(c.gaze(mid(HM.docs.payslip.p.mesh))) && /ЛИСТ/.test(pay()), 'payslip: a paper lies on the worker\'s table and the eyes read it', pay().slice(0, 60));
    check(pay().includes(`${WAGE} кр`) && /Налог поселению 0 %/.test(pay()) && pay().includes(`На руки | ${WAGE} кр`), 'payslip: the day wage, the settlement levy and what is left, from the model', pay());

    check(/^Экран «Новости цеха» · кв\. 4$/.test(c.gaze(mid(HM.docs.news.p.mesh))), 'news: a small public screen hangs on the wall of the worker\'s flat', A.label);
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
    check(c.ride(2) && c.enter('shop'), 'shop flat: up to the tenth floor and in at the shop manager\'s door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    tick(2);
    check(texts(HM.clocks.shop.p).includes(A.shop.clock()) && texts(HM.clocks.shop.p).includes(`день ${A.shop.day()}`), 'clock: the shop manager\'s flat has its own wall clock with the model time', texts(HM.clocks.shop.p));
    { const r = sw('shop', 229.85, [131.4, 229.0]); check(/E — выключить свет/.test(r.lab) && r.off && r.back, 'switch: in the shop manager\'s flat it darkens that flat alone and brings it back', r.lab); }
    notMine(HM.seatBy['shop:bed'], 'shop manager\'s bed');
    notMine(HM.seatBy['shop:sofa'], 'shop manager\'s sofa');
    c.goTo('shop', 'chair');
    check(/^Терминал «Цех за три дня» · кв\. 31$/.test(c.gaze(mid(HM.docs.shopTerm.p.mesh))), 'shop terminal: it stands on the desk, the eyes read it from the chair', A.label);
    c.leave('shop');
    check(c.ride(3) && c.enter('mayor'), 'mayor flat: up to the eighteenth floor and in at the mayor\'s door', `at (${P.pos.x.toFixed(1)}, ${P.pos.z.toFixed(1)}, ${P.pos.y})`);
    tick(2);
    check(texts(HM.clocks.mayor.p).includes(A.shop.clock()) && texts(HM.clocks.mayor.p).includes(`день ${A.shop.day()}`), 'clock: the mayor\'s flat has its own wall clock with the model time', texts(HM.clocks.mayor.p));
    { const r = sw('mayor', 232.5, [131.5, 231.8]); check(/E — выключить свет/.test(r.lab) && r.off && r.back, 'switch: in the mayor\'s flat it darkens that flat alone (two point lights) and brings it back', r.lab); }
    notMine(HM.seatBy['mayor:bed'], 'mayor\'s bed');
    notMine(HM.seatBy['mayor:sofa'], 'mayor\'s sofa');
    notMine(HM.seatBy['mayor:chair-s1'], 'mayor\'s dining chair');
    {
      const sd = HM.seatBy['mayor:desk-chair'], t = c.takeSeat(sd);
      const lab = c.gaze(mid(HM.docs.mayorTerm.p.mesh));
      check(t.took && /^Терминал «Бюджет поселения» · кв\. 72$/.test(lab), 'mayor terminal: from the armchair at his desk the eyes read the budget terminal', lab);
      check(standUp(sd), 'mayor\'s desk chair: a step stands him up on a free spot');
    }
    c.goTo('mayor', 'chair-s1');
    check(/^Макет челнока · кв\. 72$/.test(c.gaze(mid(HM.docs.shuttle.p.mesh))) && HM.docs.shuttle.p.mesh.position.y > F.mayor.Y + 1.2, 'shuttle plate: it hangs over the model shuttle on the mayor\'s buffet', A.label);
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
  const A = h.open('?speed=1&post=mayor');
  check(/УЧЕБНЫЙ ЦЕНТР/.test(h.texts(A.T.panels.school)) && /ТОРГОВЫЙ РЯД/.test(h.texts(A.T.panels.market)), 'town: the training centre and the market row have their boards', h.texts(A.T.panels.school).slice(0, 80));
}



// ---------- the shuttle works, inside ----------
if (want('shuttle')) {
  const A = h.open('?speed=1&post=mayor');
  check(/ЦЕХ ЧЕЛНОКОВ/.test(h.texts(A.T.panels.works)) && A.T.hulls.length >= 1, 'shuttle: the works has its board and a hull in work', h.texts(A.T.panels.works).slice(0, 80));
}



console.log(`\ninside: ${h.stats.frames} frames, ${h.stats.draws} draws in the last`);
process.exit(h.failed ? 1 : 0);
