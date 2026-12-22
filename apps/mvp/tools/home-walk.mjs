// The start of the day for the bots (showcase, 22.12): wake on the bed of the
// apartment in «Жилой блок 7», coffee (E at the machine, E at the cup), the
// door (E), the corridor, the glass lift down (E in the car, a continuous
// ride), the lobby, out to the street — with real input through
// window.__mvp, no warps. Shared by tools/route.mjs and tools/route-work.mjs.
//
// leaveHome({ev, walk, until, log, fail, shot}) — the helpers of the bot that calls it.

/* eslint-disable no-undef */
export async function leaveHome({ev, walk, until, log, fail, shot = async () => {}}) {
  const H = await ev(() => __mvp.places.city.home);
  // Waking up: the page starts the day lying on the bed.
  await until('woke-up', '!g.anim && api.home.st.woke', 12);
  await shot('apartment-awake');
  // Coffee: to the kitchen, E at the machine, wait, E at the cup.
  await walk('to-kitchen', [[56.6, -77.0]], {tol: 0.2});
  const lookLocal = async (p) => ev((q) => { const f = __mvp.game.g.frames.city; __mvp.lookAt(f.toSys(q)); __mvp.advance(0.05); }, p);
  const pressE = async () => ev(() => { __mvp.input({KeyE: true}); __mvp.input({KeyE: false}); __mvp.advance(0.05); });
  await lookLocal([H.coffee[0], H.coffee[1] + 0.25, H.coffee[2]]);
  const g1 = await ev(() => __mvp.home.gaze()?.kind ?? null);
  if (g1 !== 'coffee') fail('coffee', `gaze on ${g1}`);
  await pressE();
  await until('coffee-ready', "api.home.st.coffee === 'ready'", 6);
  await lookLocal([H.cup[0], H.cup[1] + 0.05, H.cup[2]]);
  await shot('apartment-coffee');
  await pressE();
  const c = await ev(() => __mvp.home.st.coffee);
  if (c !== 'drunk') fail('coffee', `coffee ${c}`);
  // The wristband: the morning's page.
  const task = await ev(() => { __mvp.input({Tab: true}); __mvp.input({Tab: false}); __mvp.advance(0.6); const t = __mvp.work.wrist().task; __mvp.input({Tab: true}); __mvp.input({Tab: false}); __mvp.advance(0.6); return t; });
  log('morning-task', {title: task?.title, steps: task?.steps?.map((s) => (s.done ? '✓ ' : s.now ? '▸ ' : '○ ') + s.text)});
  if (!task || !/Утро/.test(task.title)) fail('morning-task', JSON.stringify(task));
  // The door: E at its panel.
  await walk('to-door', [[57.4, -73.2], [57.8, -70.4]], {tol: 0.2});
  await lookLocal(H.door.panel);
  const g2 = await ev(() => __mvp.home.gaze()?.kind ?? null);
  if (g2 !== 'door') fail('door', `gaze on ${g2}`);
  await pressE();
  await until('door-open', 'api.home.st.door > 0.99', 3);
  // The corridor and into the car (it waits at the top).
  await walk('to-lift', [[57.8, -67.7], [65.2, -67.7], [67.8, -67.7]], {tol: 0.2});
  const inCar = await ev(() => __mvp.home.inCar());
  if (!inCar) fail('to-lift', 'not in the car');
  await ev(() => __mvp.look(90 - 180, -6));
  await pressE();
  const r = await ev(() => __mvp.runUntil('api.home.st.lift.phase === "moving"', 4));
  if (!r.ok) fail('lift', 'the car does not go');
  await ev(() => __mvp.runUntil('api.home.st.lift.y < 90', 30));
  await shot('lift-ride', () => __mvp.look(-95, -12));
  await until('lift-down', 'api.home.st.lift.at === 0 && api.home.st.lift.phase === "idle"', 40);
  const body = await ev(() => __mvp.state().bodyPos);
  log('lift-arrived', {body, rides: await ev(() => __mvp.home.st.lift.rides)});
  if (Math.abs(body[1] - 20) > 0.3) fail('lift', `the body is at y ${body[1]}`);
  // The lobby and out to the street.
  await walk('lobby-out', H.walk_down.slice(1), {tol: 0.25});
}
