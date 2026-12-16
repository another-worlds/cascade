// Check the insides of the settlement on the manager bench, in Node, without a browser or a GPU: the flats of
// the house of the three posts, the training centre, the market row and the shuttle works. The page is played
// by the body, as in `manager-check.mjs`, which runs this file at its end; alone it takes a minute or two.
// Usage (from apps/greybox, after npm ci): node manager-check-inside.mjs [homes] [town] [shuttle]
// With no name every section runs. Each check names what it proves; the exit code is not 0 if one fails.
import { harness } from './check-kit.mjs';
import { createDistrict, STAGES, SHUTTLE_N, WORKS_STORE } from './district-model.mjs';
import { dayOf } from './manager-model.mjs';
import { SPEC as SPECS } from './works-scene.mjs';

const h = await harness();
const {check, REAL} = h;
const only = process.argv.slice(2);
const want = name => !only.length || only.includes(name);

// ---------- the flats: life in the house of the three posts ----------
if (want('homes')) {
  const A = h.open('?speed=1&post=worker&place=home');
  check(A.H.FLATS.worker.pieces.length >= 6 && h.at(127.6, 230.4, 1), 'homes: the bench starts in the lobby of block 4 and the three flats are furnished', `${A.H.FLATS.worker.pieces.length} pieces in the worker's flat`);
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
    const sensible = T.pick.filter(o => o.visible && !['pallet', 'hauler', 'store'].includes(o.userData.what));
    const out = sensible.filter(o => { const b = box3(o); return b.min.x < 69.5 || b.max.x > 180.5 || b.min.z < -44 || b.max.z > 74; });
    check(sensible.length > 60 && out.length === 0, 'town: with everybody in, everything the eyes can find is inside x 69.5..180.5, z −44..74', `${sensible.length} things; outside: ${out.map(o => o.userData.what).join(',')}`);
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
      if (L.sum !== L.good) bad = bad || 'modules ' + JSON.stringify(L);
      if (Q.sum !== Q.made) bad = bad || 'faults ' + JSON.stringify(Q);
      if (W.store + W.inHull + W.built * SHUTTLE_N + W.inHands + W.rejected !== W.hauled || W.tested !== W.hauled) bad = bad || `door ${W.hauled} in, ${W.tested} tested`;
      sawCard = sawCard || D.openCards().find(c => c.kind === 'reject') || null;
    };
    const calm = run(chair(2), 9, each), calmCard = sawCard;
    sawCard = null;
    const push = run(chair(0), 9, each), W = push.d.works;
    const weak = D => D.shop.s.days.reduce((a, d) => a + d.weak, 0), good = D => D.shop.s.days.reduce((a, d) => a + d.good, 0);
    check(weak(push) > weak(calm) * 2 && weak(push) / good(push) > weak(calm) / good(calm), 'shuttle model: a shop pressed for the plan leaves more hidden faults in its good modules than a calm one', `pressed ${weak(push)} of ${good(push)}, calm ${weak(calm)} of ${good(calm)}`);
    check(!bad, 'shuttle model: every module and every hidden fault is somewhere at every hour (gate, pallet, road, store, hull, built, returned, fleet)', bad);
    check(W.rejected > 0 && W.rejected <= W.tested && push.weakLedger().back === W.rejected, 'shuttle model: the works tests every module at its door, and one with a hidden fault goes to the returns and not into a hull', `tested ${W.tested}, returned ${W.rejected}, built ${W.built}`);
    check(sawCard && !calmCard && /усталость \d+ %/.test(sawCard.text) && sawCard.options.some(o => o.key === 'cap'), 'shuttle model: when the returns pile up a card rises to the mayor and names the tired shop; a calm shop raises none', sawCard ? sawCard.text.slice(0, 110) : 'no card');
    check(push.d.mod.weakShipped > 0, 'shuttle model: the faults that go by the dock reach the fleet untested (a gap named in the design note)', `${push.d.mod.weakShipped} went to the fleet`);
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
    check(STAGES.every((s, k) => stages.includes(k) || k === STAGES.length - 1) && STAGES[0].at === 0 && STAGES.every((s, k) => k === 0 || s.at > STAGES[k - 1].at), 'shuttle model: a shuttle goes through its stages in order, from the keel to the cabin', stages.join(' '));
    // the hand
    const W = D.d.works; W.store = Math.max(W.store, 3);   // (the check stocks the store itself: three modules more, named in the ledger below)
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
    check(/Стапель: челнок № 1, этап «стапель и киль», 0 %/.test(A.label || '') && /бригад нет/.test(A.label || ''), 'shuttle hall: the eyes find the hull on the slip and the visor reads its stage, its percent and why it stands', A.label || '');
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
    // the first batch comes in; then the bench runs at its own pace for a while (a game hour is six seconds), so the people can be watched walking
    for (let i = 0; i < 24 * 20 * 3 && !W.working; i++) { A.district.advance(0.05); h.tick(1); }
    const gateDay = SW.gate.k;
    for (let i = 0; i < 60 * 80 && !(sawCarry && sawFit); i++) { h.tick(1); crewLook(); }
    const outByGate = h.walk([123.4, 62], [123.4, 54.6]) && h.walk([120.5, 54.6], [120.5, 46]) && A.P.pos.z < LD.hall.z1, outZ = A.P.pos.z;
    for (let i = 0; i < 24 * 20 * 3 && W.built < 1; i++) {
      A.district.advance(0.05); h.tick(1); n++;
      const w = SW.pad().work, pct = A.district.worksPct(), st = A.district.worksStage(), full = W.inHull >= SHUTTLE_N;
      if (w.state === 'work') {
        if (shown(w.mods) !== W.inHull) bad = bad || `bays ${shown(w.mods)} for ${W.inHull}`;
        if (!w.parts.every(p => p.m.visible === (pct + 1e-9 >= p.at))) bad = bad || `parts at ${pct}`;
        if (!SW.kit.every(k => k.g.visible === (!full && st < k.st))) bad = bad || `kit at stage ${st}`;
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
    check(kitGone.size === 7, 'shuttle hall: every lot of the hull kit (ribs, deck, sides, roof, wings, tail, cabin) was fitted before the shuttle was done', [...kitGone].join(' '));
    check(sawCarry && sawFit, 'shuttle hall: a carrier walks a module from the racks to the hull and a fitter stands at the bay in work', `${sawCarry} ${sawFit}`);
    check(gateDay === 1 && outByGate, 'shuttle hall: in the working hours the gate is rolled up, and the body walks out under it', `gate ${gateDay}, out at z ${outZ.toFixed(1)}`);
    // (a look here is 0.05 h of the model and one frame: the hauler may not move further than its speed allows in that time)
    const perLook = SW.hauled().roadLen / 2 / 0.95 * (0.05 + 1 / 360) + 0.01;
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
      'shuttle hall: the finished shuttle is towed out through the open gate to its place on the pad, with no jump, and a new hull starts on the slip', `longest step ${towSteps.length ? Math.max(...towSteps).toFixed(2) : '—'} m, gate ${gateOk}`);
    check(SW.pad().work !== done && SW.pad().work.state === 'work' && inHall(SW.pad().work.g.position.x, SW.pad().work.g.position.z) && SW.pad().work.g.visible && !twoOnSlip, 'shuttle hall: the cradle of the next hull is on the slip once the finished shuttle has left the hall, and not before', `two on the slip at once: ${twoOnSlip}`);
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
    for (let i = 0; i < 24 * 20 * 8 && !(W.store >= 2 && W.inHull < 10); i++) { A.district.advance(0.05); h.tick(1); }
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
    for (let i = 0; i < 24 * 10 * 10 && W.rejected < 3; i++) { A.district.advance(0.1); h.tick(1); }
    A.district.advance(0.05); h.tick(40);
    const cage = SW.cageCrates.filter(m => m.visible).length, tb = h.texts(SW.testBoard);
    check(W.rejected >= 3 && cage === Math.min(12, W.rejected) && tb.includes(`возврат ${W.rejected}: скрытый брак`) && tb.includes(`проверено ${W.tested}`), 'shuttle returns: the cage by the receiving door holds what the test returned, and the board of the test stand counts it', `${cage} in the cage · ${tb}`);
    h.aimAt(h.mid(SW.cageCrates[0]));
    const viaWall = A.label || '';
    A.goPlace('slip'); h.walk([123.4, 62], [110, 62], [108.6, 66]);
    h.aimAt(h.mid(SW.cageCrates[0]));
    check(/Возврат в сборочный цех: \d+ со скрытым браком/.test(A.label || '') && !/Возврат/.test(viaWall), 'shuttle returns: the eyes read the cage from inside the hall, and not through its wall', A.label || '');
  }
}



console.log(`\ninside: ${h.stats.frames} frames, ${h.stats.draws} draws in the last`);
process.exit(h.failed ? 1 : 0);
