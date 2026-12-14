// One input-driven run through the actual page with the production WASM core.
export const checkpoints = [
  ['hab', 'А · Жилой хаб'],
  ['workshop', 'А · Верстак Б‑12'],
  ['hangar', 'А · Перед взлётом'],
  ['station', 'А · Хаб станции ST‑400'],
  ['civilian-return', 'А · После возвращения'],
  ['outpost', 'Б · Перед боем у аванпоста'],
  ['ambush', 'Б · Перед боем с перехватчиком'],
  ['repair', 'Б · Ротор на верстаке'],
  ['expedition-return', 'Б · После установки ротора'],
];

const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
const dt = 1 / 60;

function audit(frame, assert) {
  assert.ok(distance(frame.eye, frame.head) < 0.00001, 'BODY-1: camera left the head');
  assert.ok(distance(frame.before, frame.head) <= frame.limit * dt + 0.001, 'WORLD-2: discontinuity');
  assert.equal(frame.page, frame.initialPage, 'WORLD-4: page changed');
  assert.equal(frame.shield, false, 'WORLD-1: a transition covered the view');
}

export function runRoute(g, {
  assert,
  view = globalThis,
  measure = () => ({}),
  combat = false,
  driveCheck = false,
  stop,
  reached = () => {},
}) {
  const checkpoint = (id) => {
    reached(id);
    return stop === id ? {checkpoint: id} : null;
  };
  let stopped;
  assert.ok(g.yard, 'the game uses the compiled Rust core');
  const url = view.location.href;
  const dom = view.document;
  const {yard, P} = g;
  const snapshot = () => JSON.parse(yard.view());
  const layout = JSON.parse(yard.layout());
  const initialStock = snapshot().total;
  const device = name => Array.from(yard.device(JSON.stringify(name)));
  const item = id => Array.from(yard.position(JSON.stringify(id)));
  const close = (expected, actual, margin) => assert.ok(Math.abs(expected - actual) <= margin);
  const testFrame = {head: [0, 1, 0], eye: [0, 1, 0], before: [0, 1, 0], limit: 8,
    page: url, initialPage: url, shield: false};
  audit(testFrame, assert);
  assert.throws(() => audit({...testFrame, eye: [10, 8, 0]}, assert), /BODY-1/);
  assert.throws(() => audit({...testFrame, before: [0, -30, 0]}, assert), /WORLD-2/);
  assert.throws(() => audit({...testFrame, page: 'workshop.html'}, assert), /WORLD-4/);
  assert.throws(() => audit({...testFrame, shield: true}, assert), /WORLD-1/);
  const beforeRemote = yard.view();
  assert.throws(() => yard.take('"rotor"'), /доступен/);
  assert.throws(() => yard.command('"market"', '{"op":"buy_at_counter","item":"quiet"}'), /Подойдите/);
  assert.equal(yard.view(), beforeRemote, 'BODY-2: a remote action must leave no trace');

  const floor = () => P.pos.toArray();
  function tick(restrictFlight = false) {
    const before = Array.from(yard.head());
    const oldFlight = g.voyage;
    g.simulate(dt, false);
    const transit = oldFlight || g.voyage;
    audit({before, head: Array.from(yard.head()), eye: g.camera.position.toArray(),
      limit: transit ? 24500 : g.train.state === 'stop' ? 25 : 55,
      page: view.location.href, initialPage: url, shield: !dom.querySelector('#start').hidden}, assert);
    if (restrictFlight && transit) {
      const flightSpeed = Math.max(oldFlight?.speed || 0, g.voyage?.speed || 0);
      assert.ok(distance(before, Array.from(yard.head())) <= Math.max(0.01, flightSpeed) * dt + 0.005);
    }
  }
  function until(condition, seconds, name, restrictFlight = false) {
    for (let i = 0; i < seconds / dt; i++) {
      if (condition()) return;
      tick(restrictFlight);
    }
    assert.fail(name + ' unreachable from ' + floor().map(n => n.toFixed(2)).join(', '));
  }
  function wait(seconds) {
    for (let i = 0; i < seconds / dt; i++) tick();
  }
  function walk(x, z, margin = 0.14) {
    try {
      g.keys.add('KeyW');
      until(() => {
        if (Math.hypot(x - P.pos.x, z - P.pos.z) < margin) return true;
        g.face(x, P.pos.y + 1.65, z);
        return false;
      }, 24, 'walking to ' + [x, z]);
    } finally { g.keys.clear(); }
    wait(0.30);
  }
  function aimAt(point, expected, key = 'use') {
    g.face(...point);
    g.aim();
    assert.ok(g.hover?.near, 'out of reach: ' + expected + ' at ' + point + ' from ' + floor() + ' hover ' + g.hover?.data?.name);
    assert.equal(g.hover.data.name, expected, 'wrong physical target from ' + floor());
    if (key) {
      g[key]();
      wait(0.12);
    }
  }
  function operateLift(y, zOffset) {
    aimAt([56.34, y + 1.21, zOffset - 27.96], 'Пульт лифта');
  }
  function walkToHelm(x, z) {
    walk(x - 8.0, z);
    walk(x + 3.49, z);
  }
  function fly(x, y, z, target, key = 'act') {
    aimAt([x + 3.94, y + 1.99, z], 'Кресло пилота', key);
    assert.ok(g.S.flight, 'pilot started the route');
    const viewBefore = g.camera.position.toArray();
    g.view();
    assert.deepEqual(g.camera.position.toArray(), viewBefore);
    until(() => !g.S.flight, 260, target, true);
    assert.equal(snapshot().state.port, target);
  }

  const clockStart = JSON.parse(yard.travel()).elapsed;
  if ((stopped = checkpoint('hab'))) return stopped;
  const home = g.HOME;
  walk(home.x + 41.9, home.z - 6.9);
  walk(home.x + 41.9, home.z - 9.1);
  walk(home.x + 42.2, home.z - 28.55);
  walk(home.x + 43.0, home.z - 29.3);
  walk(home.x + 57.4, home.z - 29.3);
  operateLift(home.y, home.z);
  until(() => !g.tlift.moving, 22, 'tower lift');
  close(home.y + g.HUB, P.pos.y, 0.1);
  walk(45.2, home.z - 29.3);
  walk(45.2, home.z - 43.2);
  walk(42.4, home.z - 43.2);
  until(() => g.train.state === 'stop' && g.train.s > 1000 && g.train.open > 0.95, 80, 'Metro');
  walk(46.0, -50.2);
  walk(46.0, -29.3);
  walk(57.4, -29.3);
  operateLift(0, 0);
  until(() => !g.cabin.moving, 12, 'spaceport lift');
  close(-60, P.pos.y, 0.10);
  walk(27.97, -29.3);
  walk(27.97, -25.0);
  // The existing part-order terminal can call the nearby mechanic.
  aimAt([29.1, -58.73, -26.0], 'Терминал бокса', 'act');
  until(() => g.S.slot === 'fresh' && g.S.fuse === 'new', 50, 'power repair');

  walk(27.0, -22.35);
  walk(27.1, -24.30);
  const [qx, qy, qz] = item('quiet');
  aimAt([qx, qy, qz], 'Эконом Р-2');
  assert.equal(snapshot().state.items.find(i => i.id === 'quiet').at, 'counter');
  aimAt([qx, qy, qz], 'Эконом Р-2');
  assert.equal(snapshot().state.items.find(i => i.id === 'quiet').at, 'hands');
  const [bx, by, bz] = device('bench');
  walk(26.5, -16.0);
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  if ((stopped = checkpoint('workshop'))) return stopped;
  if (driveCheck) {
    const visor = dom.querySelector('#drive-visor');
    const before = g.camera.position.toArray();
    g.view();
    assert.equal(visor.dataset.mode, 'scheme');
    g.view();
    assert.equal(visor.dataset.mode, 'diagnostics');
    assert.ok(visor.textContent.includes('Потребление'), 'show drive readings, not the drive as a loose item');
    assert.deepEqual(g.camera.position.toArray(), before, 'the visor keeps the player viewpoint');
    const initial = snapshot().metrics;
    aimAt([bx + 0.38, by + 0.42, bz + 0.32], 'Режим привода · Эконом');
    assert.ok(snapshot().metrics.draw_w < initial.draw_w);
    aimAt([bx + 0.03, by + 0.42, bz + 0.32], 'Заслонка охлаждения');
    assert.ok(snapshot().state.items.find(i => i.id === 'rotor').duct_open);
    aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
    assert.equal(snapshot().state.tests.at(-1).profile, 'economy');
    assert.equal(snapshot().state.tests.at(-1).duct_open, true);
    assert.equal(snapshot().drive.measured, true);
    g.view();
    assert.equal(visor.hidden, true);
    aimAt([bx + 0.03, by + 0.42, bz + 0.32], 'Заслонка охлаждения');
    aimAt([bx + 0.67, by + 0.42, bz + 0.32], 'Режим привода · Штатный');
    assert.equal(snapshot().drive.measured, false);
  }
  const stock = snapshot().metrics.acceleration_mm_s2;
  const rotor = item('rotor');
  aimAt(rotor, 'Штатный Р-3');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  assert.equal(snapshot().metrics.ready, false);
  const quiet = item('quiet');
  aimAt(quiet, 'Эконом Р-2');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12', 'act');
  assert.ok(snapshot().metrics.ready);
  assert.notEqual(snapshot().metrics.acceleration_mm_s2, stock);
  const testAt = JSON.parse(yard.travel()).elapsed;
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  assert.ok(JSON.parse(yard.travel()).elapsed > testAt);
  walk(26.5, -22.35);
  walk(27.1, -23.7);
  aimAt(item('seal'), 'Уплотнение клапана');
  aimAt(item('seal'), 'Уплотнение клапана');
  walk(26.6, -20.9);
  const [rx, ry, rz] = device('rack');
  aimAt([rx, ry - 0.20, rz], 'Стеллаж · тара', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'seal').at, {inside: 'case'});
  aimAt(item('case'), 'Кофр');
  const [x, y, z] = layout.yard;
  walk(26.3, -24.3);
  walk(x - 8.0, -24.3);
  walk(x - 8.0, z);
  walk(x - 3.7, z);
  const [hx, hy, hz] = device('hold');
  aimAt([hx, hy - 0.15, hz], 'Грузовой отсек');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'case').at, {inside: 'hull'});
  walk(x - 8.0, z);
  walk(x - 8.0, -24.3);
  walk(26.6, -24.3);
  walk(26.6, -20.75);
  aimAt(item('pack'), 'Рюкзак');
  walk(26.3, -24.3);
  walk(x - 8.0, -24.3);
  walk(x - 8.0, z);
  walk(x - 3.7, z);
  aimAt([hx, hy - 0.15, hz], 'Грузовой отсек');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'pack').at, {inside: 'hull'});
  walk(x - 8.0, z);
  walk(x - 8.0, -24.3);
  walk(26.3, -24.3);
  until(() => !g.mech, 40, 'mechanic clears the lift');
  aimAt([29.1, -58.73, -26.0], 'Терминал бокса');
  until(() => g.S.plat === 'down', 12, 'hangar lift');
  walk(26.6, -24.3);
  walk(x - 8.0, -24.3);
  walkToHelm(x, z);
  if ((stopped = checkpoint('hangar'))) return stopped;
  fly(x, y, z, 'relay');

  const [sx, sy, sz] = layout.relay;
  walk(sx - 11.0, sz);
  walk(sx - 22.7, sz - 3);
  aimAt(device('market'), 'Рынок ST-400');
  if ((stopped = checkpoint('station'))) return stopped;
  if (driveCheck) {
    walk(sx - 25.7, sz - 4.5);
    const [dx, dy, dz] = device('station_rig');
    aimAt([dx, dy - 0.18, dz], 'Стенд D4');
    assert.equal(snapshot().state.tests.at(-1).port, 'relay');
    walk(sx - 22.7, sz - 3);
  }
  walk(sx - 22.7, sz + 3);
  const freight = device('freight');
  const light = snapshot().metrics.mass_g;
  aimAt(freight, 'Грузовой подъёмник');
  until(() => snapshot().metrics.mass_g > light, 12, 'freight lift');
  const stationFrame = measure();
  walk(sx - 23.8, sz + 2.0);
  aimAt(item('salvage'), 'Рекуператор Р-11');
  walk(sx - 12.0, sz);
  walk(sx - 8.0, sz);
  walk(sx - 3.7, sz);
  const [shx, shy, shz] = device('hold');
  aimAt([shx, shy - 0.15, shz], 'Грузовой отсек', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'salvage').at, {inside: 'pack'});
  walk(sx + 3.49, sz);
  fly(sx, sy, sz, 'yard');
  close(y + 1.0, P.pos.y, 0.08);
  walk(x - 2.2, z);
  aimAt(item('pack'), 'Рюкзак', 'act');
  walk(x - 8.0, z);
  walk(x - 8.0, -24.3);
  walk(26.3, -24.3);
  aimAt([29.1, -58.73 + y + 60, -26.0], 'Терминал бокса');
  until(() => g.S.plat === 'up', 12, 'return lift');
  walk(26.5, -16.0);
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  aimAt(item('salvage'), 'Рекуператор Р-11', 'act');
  assert.equal(snapshot().state.items.find(i => i.id === 'salvage').damaged, false);
  aimAt(item('quiet'), 'Эконом Р-2');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  walk(27.15, -16.1);
  aimAt(item('salvage'), 'Рекуператор Р-11');
  assert.equal(snapshot().state.items.find(i => i.id === 'salvage').at, 'hands');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'salvage').at, {inside: 'drive'});
  assert.ok(JSON.parse(yard.travel()).elapsed > clockStart);
  assert.deepEqual(snapshot().total, initialStock);
  const civilianSeconds = g.S.clock;
  if ((stopped = checkpoint('civilian-return'))) return stopped;
  if (!combat) return {routeSeconds: civilianSeconds, stationFrame, mass: snapshot().total};

  const recovered = snapshot().metrics.acceleration_mm_s2;
  walk(26.3, -23.6);
  walk(27.1, -24.0);
  aimAt(item('emitter'), 'Импульсный излучатель');
  aimAt(item('emitter'), 'Импульсный излучатель');
  assert.equal(snapshot().state.items.find(i => i.id === 'emitter').at, 'hands');
  walk(26.5, -16.0);
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'emitter').at, {inside: 'carbine'});
  walk(26.3, -24.3);
  aimAt([29.1, -58.73, -26.0], 'Терминал бокса');
  until(() => g.S.plat === 'down', 12, 'hangar lift for expedition');
  walk(x - 8.0, -24.3);
  walkToHelm(x, z);
  fly(x, y, z, 'relay');
  fly(sx, sy, sz, 'ridge', 'use');

  const [gx, gy, gz] = layout.ridge;
  walk(gx - 3.7, gz);
  const ridgeHold = device('hold');
  aimAt([ridgeHold[0], ridgeHold[1] - 0.15, ridgeHold[2]], 'Грузовой отсек', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'pack').at, {inside: 'suit'});
  walk(gx - 12.0, gz);
  if ((stopped = checkpoint('outpost'))) return stopped;
  assert.throws(() => yard.take('"enemy_cargo"'), /доступен/);
  const sentryIntegrity = g.combat.integrity;
  g.face(gx - 15.0, gy + 2.0, gz + 12);
  g.aim();
  g.act();
  wait(0.5);
  assert.equal(g.combat.integrity, sentryIntegrity, 'a shot away from the target must miss');
  function hitUntilDisabled() {
    for (let shot = 0; shot < 6 && !g.combat.disabled; shot++) {
      g.face(...g.combat.enemy);
      if (g.combat.sentry) g.aim();
      g.act();
      wait(0.55);
    }
    assert.ok(g.combat?.disabled, 'installed emitters stop the target');
  }
  hitUntilDisabled();
  walk(gx - 21.5, gz + 0.5);
  aimAt(item('enemy_cargo'), 'Набор калибров аванпоста');
  aimAt([gx - 23, gy + 0.92, gz + 1.6], 'Сервисная полка аванпоста', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'enemy_cargo').at, {inside: 'pack'});
  walk(gx - 9, gz);
  walk(gx - 3.7, gz);
  aimAt([ridgeHold[0], ridgeHold[1] - 0.15, ridgeHold[2]], 'Грузовой отсек');
  aimAt([ridgeHold[0], ridgeHold[1] - 0.15, ridgeHold[2]], 'Грузовой отсек');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'pack').at, {inside: 'hull'});
  walk(gx + 3.49, gz);
  aimAt([gx + 3.94, gy + 1.99, gz], 'Кресло пилота', 'act');
  until(() => g.combat && !g.combat.sentry, 135, 'interceptor', true);
  if ((stopped = checkpoint('ambush'))) return stopped;
  assert.throws(() => yard.recover_rotor(), /перехватчик/);
  hitUntilDisabled();
  const spaceFrame = measure();
  g.use();
  until(() => !g.S.flight, 180, 'return after interception', true);
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'interceptor_rotor').at, {inside: 'hull'});
  walk(x - 1.0, z);
  aimAt(item('interceptor_rotor'), 'Ротор перехватчика Р-14');
  walk(x - 8.0, z);
  walk(x - 8.0, -24.3);
  walk(26.3, -24.3);
  aimAt([29.1, -58.73 + y + 60, -26.0], 'Терминал бокса');
  until(() => g.S.plat === 'up', 12, 'return lift');
  walk(26.5, -16.0);
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  walk(27.15, -16.1);
  if ((stopped = checkpoint('repair'))) return stopped;
  aimAt(item('interceptor_rotor'), 'Ротор перехватчика Р-14', 'act');
  aimAt(item('salvage'), 'Рекуператор Р-11');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12');
  aimAt(item('interceptor_rotor'), 'Ротор перехватчика Р-14');
  aimAt([bx, by - 0.17, bz], 'Верстак · Б-12', 'act');
  assert.deepEqual(snapshot().state.items.find(i => i.id === 'interceptor_rotor').at, {inside: 'drive'});
  assert.notEqual(snapshot().metrics.acceleration_mm_s2, recovered);
  assert.deepEqual(snapshot().total, initialStock);
  if ((stopped = checkpoint('expedition-return'))) return stopped;
  return {civilianSeconds, expeditionSeconds: g.S.clock - civilianSeconds,
    stationFrame, spaceFrame, mass: snapshot().total};
}
