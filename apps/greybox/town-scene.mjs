// The town the mayor keeps going, in the world (Misha's slice, a proposal): three greybox buildings in the free land
// east of the plaza, on the manager bench. The numbers are `district-model.mjs`'s (the shuttle works, the school,
// the market); the scene files only draw them and read them out on the boards.
// - «Цех челноков» with its hall, its slip, its pad, its crews and the hauler of modules is `shuttle-scene.mjs`; it is built from here
//   and its things are part of this file's answer, so the bench sees one town.
// - «Учебный центр»: the teachers stand in the yard; «Торговый ряд»: a stall opens for each trader.
// Each building has a sign on its wall and a board with the live numbers: staff, today's work.
// What the files share (the plan of the land `LAND`, the paints, the small builders) is `town-kit.mjs`.
//
// What the eyes and the hands do here, for the bench (`manager-scene.mjs`): everything in `pick` has
// `userData.kind === 'town'`; `label(u, near)` is the line the visor reads; `can(u)` says whether E does something
// with the thing within reach, and `use(u, P)` does it and may return a line to say; `place(name)` gives a start
// for `?place=NAME` (bench only).
//
// Greybox simplifications, marked: the insides of the school and the market are not built.
import { WAGE_TOWN } from './district-model.mjs';
import { LAND, townKit } from './town-kit.mjs';
import { buildShuttleWorks } from './shuttle-scene.mjs';
export { LAND };

export function buildTown({THREE, scene, solids, floors, blockers, S, panel, text, INK, district, shop, camera}) {
  const K = S.kit, D = district.d;
  const {ob, deco, sign, plate, OUT, NIGHT} = K;
  const pick = [];
  const TK = townKit({THREE, scene, S, pick, text, INK});
  const {M, box, seen, tag, crowd, walkCrowd, paintBoard} = TK;
  const ctx = {THREE, scene, solids, floors, blockers, S, panel, text, INK, district, shop, camera, TK, pick};
  const SW = buildShuttleWorks(ctx);   // the shuttle works: the hall, the pad, the crews, the hauler

  // ---------- people: teachers in the yard, traders at the stalls ----------
  const teachers = crowd(M.vest[1], 3, {x: 84, z: LAND.school.z1 - 1.2}, [[78, 45], [84, 44], [90, 45]].map(([x, z]) => ({x, z})), () => D.school.teachers, 'teacher');
  const row = Array.from({length: 3}, (_, i) => ({x1: LAND.row.x1 + i * 7.4, x2: LAND.row.x1 + i * 7.4 + 6.4, z: 50.5}));
  const traders = crowd(M.vest[2], 3, {x: 167, z: LAND.market.z1 - 1.2}, row.map(r => ({x: (r.x1 + r.x2) / 2, z: r.z + 1.7})), () => D.market.stalls, 'trader');

  // ---------- the school and the market ----------
  const Sc = LAND.school, Y = LAND.yard;
  ob(Sc.x1, 0, Sc.z1, Sc.x2, Sc.h, Sc.z2, M.school);
  deco(Sc.x1 - 0.3, Sc.h, Sc.z1 - 0.3, Sc.x2 + 0.3, Sc.h + 0.7, Sc.z2 + 0.3, OUT.wallDark);
  deco(82, 0, Sc.z1 - 0.12, 86, 3.4, Sc.z1, OUT.wallDark);
  deco(81.6, 3.5, Sc.z1 - 0.2, 86.4, 3.7, Sc.z1, NIGHT.lamp);
  for (const x of [75, 79, 89, 93]) deco(x - 1, 2, Sc.z1 - 0.1, x + 1, 4.6, Sc.z1, NIGHT.cool);   // the windows of the classes
  deco(Y.x1, -0.06, Y.z1, Y.x2, -0.01, Y.z2, M.pad);
  sign('УЧЕБНЫЙ ЦЕНТР', 16, 2.2, 84, 7.2, Sc.z1 - 0.12, 'n');
  const schoolBoard = plate(10, 3.2, 250, 90.6, 2.6, Sc.z1 - 0.12, 'n');
  ob(76.4, 0, 41, 92.6, 1.0, 41.6, M.frame);                                                  // a low bench for the lesson, along the road
  const Mk = LAND.market, R = LAND.row;
  ob(Mk.x1, 0, Mk.z1, Mk.x2, Mk.h, Mk.z2, M.booth);
  deco(Mk.x1 - 0.3, Mk.h, Mk.z1 - 0.3, Mk.x2 + 0.3, Mk.h + 0.6, Mk.z2 + 0.3, OUT.wallDark);
  deco(R.x1, -0.06, R.z1, R.x2, -0.01, R.z2, M.pad);
  sign('ТОРГОВЫЙ РЯД', 14, 1.6, 170, 6.9, Mk.z1 - 0.12, 'n');
  const marketBoard = plate(9.5, 2.9, 250, 162, 4.5, Mk.z1 - 0.12, 'n');   // above the awnings, so the stalls do not hide it
  const stalls = row.map((r, i) => {
    const g = new THREE.Group(); scene.add(g);
    box(g, [r.x1, 0, r.z, r.x2, 1.0, r.z + 1.1], M.booth);                                       // the counter
    for (const x of [r.x1, r.x2 - 0.2]) box(g, [x, 0, r.z + 2.6, x + 0.2, 2.6, r.z + 2.8], M.frame);   // the posts at the back
    for (const x of [r.x1, r.x2 - 0.2]) box(g, [x, 1.0, r.z, x + 0.2, 2.6, r.z + 0.2], M.frame);
    box(g, [r.x1 - 0.2, 2.5, r.z - 0.2, r.x2 + 0.2, 2.8, r.z + 3.0], M.awn[i]);                // the awning
    const shut = box(g, [r.x1 + 0.2, 1.0, r.z + 0.05, r.x2 - 0.2, 2.5, r.z + 0.15], M.shut);    // the shutter, down while nobody stands there
    const goods = [0, 1, 2, 3].map(k => box(g, [r.x1 + 0.5 + k * 1.4, 1.0, r.z + 0.3, r.x1 + 1.5 + k * 1.4, 1.5 + (k % 2) * 0.3, r.z + 0.9], M.crate));
    for (const m of [shut, ...goods]) m.userData = {kind: 'town', what: 'stall'};
    solids.push({x1: r.x1, x2: r.x2, y1: 0, y2: 2.6, z1: r.z, z2: r.z + 1.1});
    tag(g, 'stall');
    return {g, shut, goods};
  });

  // ---------- the boards ----------
  let boardKey = '';
  function boards() {
    SW.boards();
    const sd = shop.s.days.at(-1), dd = D.days.at(-1);
    const levyDay = (sd ? sd.levy : 0) + Math.round((dd ? dd.wages : 0) * D.levy / 100);
    const news = district.newcomers();
    const lines = {
      school: ['УЧЕБНЫЙ ЦЕНТР', `преподавателей ${D.school.teachers} · ${D.school.teachers * WAGE_TOWN.school} кр в сутки`, `новичков в цеху ${news} · ${shop.s.learnK > 1 ? 'учатся в ' + shop.s.learnK.toFixed(1).replace('.', ',') + ' раза быстрее' : 'учатся сами'}`,
        `приходят сильнее на ${shop.s.trainK.toFixed(2).replace('.', ',')} к силе`, '', D.school.teachers ? INK.ok : INK.dim],
      market: ['ТОРГОВЫЙ РЯД', `лотков ${D.market.stalls} · ${D.market.stalls * WAGE_TOWN.market} кр в сутки`, shop.s.restK > 1 ? `после смены недовольство спадает в ${shop.s.restK.toFixed(1).replace('.', ',')} раза быстрее` : D.market.boycott ? `торговцы недовольны, лотки вполсилы до дня ${D.market.boycott}` : 'после смены недовольство спадает как обычно',
        `налог на зарплату ${D.levy} % · в бюджет за сутки ${levyDay} кр`, '', D.market.boycott ? INK.attention : D.market.stalls ? INK.ok : INK.dim],
    };
    const key = JSON.stringify(lines);
    if (key === boardKey) return;
    boardKey = key;
    paintBoard(schoolBoard, lines.school); paintBoard(marketBoard, lines.market);
  }

  // ---------- what the eyes read, what the hands do ----------
  function label(u, near) {
    const t = SW.label(u, near);
    if (t != null) return t;
    switch (u.what) {
      case 'teacher': return `Преподаватель Учебного центра · ${WAGE_TOWN.school} кр в сутки · новички учатся быстрее`;
      case 'trader': case 'stall': return `Торговый ряд: лотков ${D.market.stalls} · ${WAGE_TOWN.market} кр за лоток в сутки`;
      default: return '';
    }
  }
  const can = u => SW.can(u);                 // the hand: a module at the racks and at the hull of the shuttle works
  const use = (u, P) => SW.use(u, P);
  const place = name => SW.place(name);       // bench only (?place=NAME): a start for a check or a picture

  let tBoards = -1e9;
  function tick({dt, pace, snap, now, P}) {
    const hour = ((shop.s.t % 24) + 24) % 24;
    SW.tick({dt, pace, snap, now, hour, P});
    walkCrowd(teachers, dt, pace, snap, hour); walkCrowd(traders, dt, pace, snap, hour);
    stalls.forEach((st, i) => { const open = i < D.market.stalls; seen(st.shut, !open); st.goods.forEach(m => seen(m, open)); });
    if (now - tBoards > 500) { boards(); tBoards = now; }
  }
  S.sky.hour = -1;   // the sun is applied to the new paints at the next tick
  boards();
  return {pick, tick, label, can, use, place, LAND, works: SW, ROAD: SW.ROAD, hauler: SW.hauler, hulls: SW.hulls, crews: SW.crews, teachers, traders, stalls, boards,
    panels: {works: SW.board, school: schoolBoard, market: marketBoard}, palletCrates: SW.palletCrates, storeCrates: SW.storeCrates, pad: SW.pad, hauled: SW.hauled};
}
