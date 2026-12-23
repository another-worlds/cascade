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
    /** The walk of region-bot: [x, z] in the frame the body is in (`walk` below takes the district's metres). */
    walkHere: B.walk,
    /** The world goes on for `s` seconds; doors move although nothing is drawn. */
    wait: (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } },
    until: (f, max = 60, what = 'wait') => { const t0 = g.t; while (!f()) { if (g.t - t0 > max) stop(`${typeof what === 'function' ? what() : what}: not in ${max} s; the visor: ${JSON.stringify(M.visorLines())}`); B.wait(0.1); } return +(g.t - t0).toFixed(1); },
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
    /**
     * On foot to a point [x, z] of the frame the body is in, round everything
     * that stops it: a grid over the frame's own colliders. A leaf of a door
     * is no wall, it opens when somebody comes near.
     */
    goTo: (goal, o = {}) => {
      const f = g.frame, near = o.near ?? 0.35, L = 0.35, pad = 0.4, from = g.t;
      for (let tries = 0; tries < 4; tries++) {
        const P = g.body.pos, m = o.margin ?? 18;
        const x0 = Math.min(P[0], goal[0]) - m, z0 = Math.min(P[2], goal[1]) - m, nx = Math.ceil((Math.max(P[0], goal[0]) + m - x0) / L), nz = Math.ceil((Math.max(P[2], goal[1]) + m - z0) / L);
        const block = new Uint8Array(nx * nz);
        for (const c of f.colliders(x0, z0, x0 + nx * L, z0 + nz * L)) {
          if (c.type === 'floor' || /_leaf$/.test(c.id ?? '')) continue;
          const lo = c.type === 'box' ? c.min[1] : c.y0 ?? -9, hi = c.type === 'box' ? c.max[1] : c.y1 ?? 9;
          if (hi < P[1] + 0.45 || lo > P[1] + 1.9) continue;
          const h = c.type === 'obb' ? Math.hypot(c.hx, c.hz) : c.r;
          const r = c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.x - h, c.z - h, c.x + h, c.z + h];
          for (let i = Math.max(0, Math.floor((r[0] - pad - x0) / L)); i <= Math.min(nx - 1, Math.ceil((r[2] + pad - x0) / L)); i++) for (let j = Math.max(0, Math.floor((r[1] - pad - z0) / L)); j <= Math.min(nz - 1, Math.ceil((r[3] + pad - z0) / L)); j++) {
            const x = x0 + i * L, z = z0 + j * L;
            let inside;
            if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; inside = Math.abs(dx * c.cos - dz * c.sin) < c.hx + pad && Math.abs(dx * c.sin + dz * c.cos) < c.hz + pad; } else if (c.type === 'box') inside = x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad; else inside = Math.hypot(x - c.x, z - c.z) < c.r + pad;
            if (inside) block[i * nz + j] = 1;
          }
        }
        const key = (i, j) => i * nz + j, cell = (x, z) => [Math.round((x - x0) / L), Math.round((z - z0) / L)];
        const [si, sj] = cell(P[0], P[2]), [gi, gj] = cell(...goal);
        const came = new Map([[key(si, sj), -1]]), cost = new Map([[key(si, sj), 0]]), open = [[0, si, sj]];
        let end = null;
        while (open.length) {
          let b = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[b][0]) b = k;
          const [, i, j] = open.splice(b, 1)[0];
          if (Math.hypot(i - gi, j - gj) * L <= near + L * 0.7) { end = [i, j]; break; }
          for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const p = i + a, q = j + c;
            if (p < 0 || q < 0 || p >= nx || q >= nz || (block[key(p, q)] && !(p === gi && q === gj))) continue;
            // No cutting of corners.
            if (a && c && (block[key(p, j)] || block[key(i, q)])) continue;
            const d = cost.get(key(i, j)) + Math.hypot(a, c);
            if (d < (cost.get(key(p, q)) ?? 1e9) - 1e-9) { cost.set(key(p, q), d); came.set(key(p, q), key(i, j)); open.push([d + Math.hypot(p - gi, q - gj), p, q]); }
          }
        }
        if (!end) stop(`no way on foot to ${goal.map((v) => v.toFixed(1))} in ${f.id} from ${P.map((v) => v.toFixed(1))}`);
        const pts = []; let k = key(...end);
        while (k !== -1) { pts.unshift([x0 + Math.floor(k / nz) * L, z0 + (k % nz) * L]); k = came.get(k); }
        // Only the turns: straight pieces need no points between.
        const way = pts.filter((q, i) => i > 0 && (i === pts.length - 1 || Math.abs((pts[i + 1][0] - q[0]) * (q[1] - pts[i - 1][1]) - (pts[i + 1][1] - q[1]) * (q[0] - pts[i - 1][0])) > 1e-6));
        M.autopilot.walk(way.map(([x, z]) => ({frame: f.id, p: [x, P[1], z]})), {tol: 0.22, run: o.run ?? true, timeout: 120});
        while (!M.autopilot.done && g.t - from < (o.max ?? 240)) B.wait(0.1);
        const b2 = g.body.pos;
        if (Math.hypot(b2[0] - goal[0], b2[2] - goal[1]) < near + 0.5) { B.wait(0.15); return +(g.t - from).toFixed(1); }
      }
      return stop(`on foot to ${goal.map((v) => v.toFixed(1))}: stands at ${g.body.pos.map((v) => v.toFixed(1))} in ${g.frame.id}`);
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
      // A step off the door; where a post or a crate stands there, closer to it or a step along the side.
      let no = null;
      for (const [out, z] of [[0.35, 0], [-0.3, 0], [0, -0.6], [0, 0.6]]) {
        try { B.walk([{sys: at([e[0] + Math.sign(e[0]) * out, 0, e[2] + z])}], {tol: 0.35}); no = null; break; } catch (err) { no ??= err; }
      }
      if (no) throw no;
      B.look(at([Math.sign(e[0]) * (c.def.wid / 2 + 0.02), c.kind === 'truck' ? 1.55 : 1.12, e[2]]));
      const said = M.visorLines();
      B.key('KeyE');
      B.until(() => R.vehicles.riding?.id === id && g.pose?.kind === 'ride', 6, `into ${id}, the visor said ${JSON.stringify(said)}`);
      if (R.vehicles.riding.seat !== seat) stop(`into ${id}: seat ${R.vehicles.riding.seat} instead of ${seat}, the visor said ${JSON.stringify(said)}, the body came to ${JSON.stringify(g.body.pos)}`);
      return said;
    },
    leave: () => { B.key('KeyY'); B.until(() => !R.vehicles.riding && !g.anim, 6, 'out of the vehicle'); B.wait(0.3); },
    /** Drive to a dock, a park or a node by the wheel's input. */
    drive: (to, o = {}) => {
      const t0 = g.t;
      if (R.vehicles.riding?.seat !== 0) stop(`not at the wheel: ${JSON.stringify(R.vehicles.riding?.seat ?? null)}`);
      R.vehicles.autoTo(to, {speed: 19, ...o});
      // It rolls within a few seconds, or something is wrong with the start.
      B.wait(4);
      if (!R.vehicles.auto?.done && !(R.vehicles.auto?.v > 0)) { const c = R.vehicles.riding?.car, near = R.vehicles.cars.filter((q) => q && q !== c).map((q) => ({id: q.id, d: +Math.hypot(...q.pos.map((v, i) => v - c.pos[i])).toFixed(1), flags: q.flags})).filter((q) => q.d < 30); stop(`the vehicle does not start: ${JSON.stringify({auto: R.vehicles.auto, v: c?.v, flags: c?.flags, pose: g.pose?.kind, anim: !!g.anim, menu: !!g.menuOpen, near, visor: M.visorLines()})}`); }
      B.until(() => R.vehicles.auto?.done || o.stopWhen?.(), o.max ?? 600, () => { const c = R.vehicles.riding?.car, s = R.st.vehicles.find((q) => q.id === c?.id); return `the way to ${JSON.stringify(to)}: ${JSON.stringify({...R.vehicles.auto, at: c && R.geo.xz(c.pos).map(Math.round), hull: s?.hull, parts: s?.parts, energy: s?.energy})}`; });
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
