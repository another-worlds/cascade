// What the bots of the five stories share on top of region-bot.mjs: ways over
// the district (points in the frame of a place or in district metres), doors
// of vehicles, buttons of terminals, the loaders of the docks, the steps of
// the story. Everything is done by the body: the eyes on a thing, E within
// reach; the vehicles are driven by the wheel's input (region/cars/driver.mjs).

/* eslint-disable no-undef */
/** Runs in the page after region-bot's `install`. */
export function installStory() {
  const B = window.__bot, {M, G, g, R} = B;
  const stop = (m) => { throw new Error(m); };
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const rot = (q, v) => { const [w, x, y, z] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
  Object.assign(B, {
    stop,
    /** The world goes on for `s` seconds; doors move although nothing is drawn. */
    wait: (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } },
    until: (f, max = 60, what = 'wait') => { const t0 = g.t; while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s; the visor: ${JSON.stringify(M.visorLines())}`); B.wait(0.1); } return +(g.t - t0).toFixed(1); },
    /** A point of the way: [x, z] of the district, or {in: place, at: [x, z]} in a place's metres. */
    pt: (p) => (Array.isArray(p) ? {sys: R.geo.point(p[0], p[1])} : p.in ? {frame: p.in, p: [p.at[0], p.at[2] ?? 0, p.at[1]]} : p),
    walk: (pts, o = {}) => {
      const from = g.t;
      M.autopilot.walk(pts.map(B.pt), {tol: 0.3, run: true, timeout: 600, ...o});
      while (!M.autopilot.done && g.t - from < (o.max ?? 420)) B.wait(0.1);
      const why = M.autopilot.status()?.failed;
      if (why || !M.autopilot.done) stop(`walk to ${JSON.stringify(pts.at(-1))}: ${why ?? 'too long'}`);
      B.wait(0.2);
      return +(g.t - from).toFixed(1);
    },
    look: (s) => { M.lookAt(s); B.wait(0.1); M.lookAt(s); B.wait(0.1); },
    lookIn: (place, p) => { const s = g.frames[place].toSys(p); B.look(s); return s; },
    key: (code, hold = 0.1) => { M.input({[code]: true}); B.wait(hold); M.input({[code]: false}); B.wait(0.1); },
    hold: (code, f, max = 30, what = 'hold') => { M.input({[code]: true}); const t0 = g.t; try { while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s; the visor: ${JSON.stringify(M.visorLines())}`); B.wait(0.1); } } finally { M.input({[code]: false}); } B.wait(0.1); return +(g.t - t0).toFixed(1); },
    story: (id) => R.st.story?.list?.find((s) => s.id === id) ?? null,
    /** The step of the active story that is asked for now. */
    step: () => { R.refresh(); const s = R.st.story?.list?.find((x) => x.status === 'active'); return s ? s.steps.find((x) => x.now)?.id ?? null : null; },
    car: (id) => R.vehicles.byId(id),
    /** Walk to a vehicle's door and get in by the hand on its handle. */
    enter: (id, seat = 0) => {
      const c = B.car(id) ?? stop(`no vehicle ${id}`), e = c.def.seats[seat].exit;
      const at = (p) => add(c.pos, rot(c.q, p));
      const far = [e[0] + Math.sign(e[0]) * 0.35, 0, e[2]];
      B.walk([{sys: at(far)}], {tol: 0.35});
      B.look(at([Math.sign(e[0]) * (c.def.wid / 2 + 0.02), c.kind === 'truck' ? 1.55 : 1.12, e[2]]));
      const said = M.visorLines();
      B.key('KeyE');
      B.until(() => R.vehicles.riding?.id === id && g.pose?.kind === 'ride', 6, `into ${id}, the visor said ${JSON.stringify(said)}`);
      return said;
    },
    leave: () => { B.key('KeyY'); B.until(() => !R.vehicles.riding && !g.anim, 6, 'out of the vehicle'); B.wait(0.3); },
    /** Drive to a dock, a park or a node by the wheel's input. */
    drive: (to, o = {}) => {
      const t0 = g.t;
      R.vehicles.autoTo(to, {speed: 19, ...o});
      B.until(() => R.vehicles.auto?.done || o.stopWhen?.(), o.max ?? 600, `the way to ${JSON.stringify(to)}: ${JSON.stringify(R.vehicles.auto)}`);
      if (o.stopWhen) R.vehicles.autoStop();
      return +(g.t - t0).toFixed(1);
    },
    /** Press a button of a terminal by its words: the eyes on it, E. */
    button: (id, text) => {
      const list = R.screens.buttons(id), i = list?.findIndex((x) => x.includes(text)) ?? -1;
      if (i < 0) stop(`no button «${text}» on ${id}: ${list?.join(' | ')}`);
      const t = R.screens.byId[id], hot = t.panel.hots[i], p = R.screens.pointOf(id, hot.id) ?? R.screens.pointOf(id, list[i]);
      if (!p) stop(`no point of «${text}»`);
      B.look(p);
      B.key('KeyE');
      return list[i];
    },
    /** The loader of a dock: the eyes on its panel, E, and wait until it is done. */
    loader: (place, dock, max = 120) => {
      const n = R.net.loaders.panels.find((p) => p.place === place && p.dock === dock) ?? stop(`no loader at ${place} ${dock}`);
      B.look(n.sys);
      const said = M.visorLines();
      B.key('KeyE');
      const s = B.until(() => (R.st.net?.ops ?? []).some((o) => o.place === place && o.dock === dock), 4, `the loader begins, the visor said ${JSON.stringify(said)}`);
      void s;
      return {said, s: B.until(() => !(R.st.net?.ops ?? []).some((o) => o.place === place && o.dock === dock), max, 'the loader ends')};
    },
  });
}
/* eslint-enable no-undef */
