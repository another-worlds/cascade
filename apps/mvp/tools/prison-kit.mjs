// What the bots of the prison «Тишина» share (story-prison.mjs, route-caught.mjs):
// the body, the eyes, the keys, the way after a guard, and what the player is
// told now (the story's step, its mark, the wristband, the visor).
//
//   import {installPrison} from './prison-kit.mjs';
//   await page.evaluate(installPrison, '__jail');   // window.__jail, or window.__bot without a name

/* eslint-disable no-undef */
/** Runs in the page: the body, the eyes, the keys; the helpers live in `window[as]`. */
export function installPrison(as = '__bot') {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region;
  const stop = (m) => { throw new Error(m); };
  const S = () => R.st.prison ?? {}, F = () => g.frame, place = (id) => g.frames[id];
  /** The world goes on for `s` seconds; the places move too (doors), though nothing is drawn. */
  const go = (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } };
  const B = window[as] = {
    M, G, g, R, S, stop, go,
    where: () => ({frame: g.frame.id, pos: g.body.pos.map((v) => +v.toFixed(2)), section: S().section, phase: S().phase, visor: M.visorLines?.()}),
    key: (code, hold = 0.1) => { M.input({[code]: true}); go(hold); M.input({[code]: false}); go(0.08); },
    /** The eyes on a point of a place. */
    look: (p, frame = g.frame.id) => { const s = place(frame).toSys(p); B.eyes(s); return s; },
    eyes: (s) => { M.lookAt(s); go(0.05); M.lookAt(s); go(0.05); },
    walk: (pts, o = {}) => {
      M.autopilot.walk(pts, {tol: 0.16, ...o});
      const t0 = g.t;
      while (!M.autopilot.done && g.t - t0 < (o.max ?? 120)) { go(0.05); if (o.stop?.()) { M.autopilot.stop(); return +(g.t - t0).toFixed(1); } }
      const why = M.autopilot.status()?.failed;
      if (why || !M.autopilot.done) stop(`walk to ${JSON.stringify(pts.at(-1))}: ${why ?? 'too long'}`);
      return +(g.t - t0).toFixed(1);
    },
    until: (f, max = 60, what = 'wait') => { const t0 = g.t; while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s`); go(0.05); } return +(g.t - t0).toFixed(2); },
    /** Hold a key until a condition holds. */
    holdE: (f, max = 30, what = 'hold') => { M.input({KeyE: true}); const t0 = g.t; try { while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s, the visor says ${JSON.stringify(R.prompt?.())}`); go(0.05); } } finally { M.input({KeyE: false}); } go(0.1); return +(g.t - t0).toFixed(2); },
    /** Take the thing of a kind that lies nearest: the eyes on it, E. */
    take: (kind) => {
      const e = G.eyeWorld(), d = (a) => Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]);
      const t = (R.st.person.world ?? []).filter((x) => x.kind === kind).sort((a, b) => d(a.pos) - d(b.pos))[0];
      if (!t) stop(`no ${kind} lies here`);
      B.eyes(t.pos);
      B.key('KeyE', 0.1); go(1.0);
      let by = 'hand';
      // Where the hands do not take things yet (region/hands.mjs), the core does it at the same reach.
      if (!B.has(kind)) { by = 'core'; const r = R.act('thing_take', {thing: t.id}, t.pos, 2.5, {quiet: true}); if (!r.ok) stop(`${kind}: ${r.reason}`); go(0.3); }
      if (!B.has(kind)) stop(`${kind} not taken at ${d(t.pos).toFixed(2)} m, the visor says ${JSON.stringify(R.prompt?.())}`);
      return {name: t.name, d: +d(t.pos).toFixed(2), by};
    },
    all: () => { const p = R.st.person; return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.belt ?? []), ...(p.back?.items ?? []), ...(p.pack?.items ?? (Array.isArray(p.pack) ? p.pack : []))].filter((x) => x?.kind); },
    has: (kind) => B.all().some((x) => x.kind === kind),
    /** Press a button of a terminal by its words: the eyes on it, E. */
    button: (id, text) => {
      const list = R.screens.buttons(id), i = list?.findIndex((x) => x.includes(text)) ?? -1;
      if (i < 0) stop(`no button «${text}» on ${id}: ${list?.join(' | ')}`);
      const t = R.screens.byId[id], hot = t.panel.hots[i], p = R.screens.pointOf(id, hot.id) ?? R.screens.pointOf(id, list[i]);
      if (!p) stop(`no point of «${text}»`);
      B.eyes(p);
      B.key('KeyE');
      return list[i];
    },
    /** Go after the guard who leads, in his own steps. */
    follow: (f, max = 260, what = 'the guard') => {
      const t0 = g.t, trail = [], q = () => S().guards.find((x) => x.id === S().guide), gaps = [];
      let i = 0, on = false;
      while (!f()) {
        if (g.t - t0 > max) stop(`${what}: not in ${max} s`);
        const a = q(), b = g.body.pos;
        if (a) {
          const l = trail.at(-1), gap = Math.hypot(a.pos[0] - b[0], a.pos[2] - b[2]);
          gaps.push(gap);
          // Beside him it stands; then it goes on by all his steps, never straight to him: a rail may be between them.
          // In a chamber he waits by the far door: the visor calls one in (region/locks.mjs).
          const by = M.visorLines().some((x) => /войдите в шлюз/i.test(x)) ? 1.6 : 3.4;
          if (gap < by && on) { if (!M.autopilot.done) i--; M.autopilot.stop(); on = false; }
          if (!l || Math.hypot(a.pos[0] - l[0], a.pos[2] - l[1]) > 0.6) trail.push([a.pos[0], a.pos[2]]);
          for (let k = trail.length - 1; k > i; k--) if (Math.hypot(trail[k][0] - b[0], trail[k][1] - b[2]) < 0.6) { i = k; break; }
          if (gap > by + 0.2 && i < trail.length && (!on || M.autopilot.done)) { M.autopilot.walk([trail[i++]], {tol: 0.35}); on = true; }
        }
        go(0.1);
      }
      M.autopilot.stop();
      return {t: +(g.t - t0).toFixed(1), farthest: +Math.max(0, ...gaps.slice(20)).toFixed(1)};
    },
    /** Out of the cell when the body is in it, else on along the corridor. */
    corridor: () => { if (g.pose?.kind === 'lie') { B.key('KeyE'); go(1.6); } const [x, , z] = g.body.pos; if (z < -39.6) B.walk([[-33.3, -41.4], [-33.3, -38.1]]); else if (Math.abs(z + 38.1) > 0.4) B.walk([[x, -38.1]]); },
    reach: () => R.log.filter((l) => l.ok && l.d != null && l.d > l.reach + 0.12),
    act: (kind) => R.log.filter((l) => l.kind === kind && l.ok).length,
    facts: () => R.facts?.map?.((f) => f.kind) ?? [],
    /** Through the grate, down the well and to the old lock: the body only, whatever is open. */
    crawl: () => {
      B.key('KeyC');
      B.walk([[-46.6, -39.1], [-53, -39.1], [-60.4, -39.1], [-62.5, -39.1]], {tol: 0.12});
      B.until(() => g.body.grounded && g.body.pos[1] < -12.5, 12, 'the bottom');
      if (g.crouch) B.key('KeyC');
      go(0.4);
      return B.where();
    },
    /**
     * The screws while the pump roars. Once somebody has tried the grate, the
     * guard looks into the showers as the pump falls silent: two steps aside
     * before that, and back with the next roar.
     */
    grate: (max = 240) => {
      const t0 = g.t, at = () => { B.walk([[-42, -38.6], [-44.5, -39.1]]); B.look([-46, -7.3, -39.2]); }, loud = () => S().pump.loud && S().pump.left_s > 8;
      let goes = 0;
      if (!loud()) B.walk([[-42, -38.6], [-41, -37]]);
      while (!S().grate.open) {
        if (g.t - t0 > max) stop(`the grate is still shut: ${JSON.stringify(S().screws)}`);
        B.until(loud, 60, 'the pump');
        at();
        goes++;
        M.input({KeyE: true});
        while (!S().grate.open && S().pump.loud && S().pump.left_s > 4.5) go(0.05);
        M.input({KeyE: false}); go(0.1);
        if (S().grate.open) break;
        B.walk([[-42, -38.6], [-41, -37]]);
        B.until(() => !S().pump.loud, 60, 'silence');
      }
      return {goes, s: +(g.t - t0).toFixed(1), screws: S().screws.length, alarm: S().alarm};
    },
    /** What the player is told now: the story's step, where its mark lies, the wristband's task and the visor. */
    told: () => {
      R.refresh();
      const s = R.st.story?.list?.find((x) => x.id === 'prison'), n = s?.steps.find((x) => x.now), t = n?.target ?? {};
      const task = g.devices.wrist.state?.tasks?.().find((x) => x.src === 'story' && (x.raw?.id ?? x.id) === 'prison');
      const p = n?.at && F().toLocal(n.at), b = g.body.pos;
      return {phase: S().phase, story: s?.status, step: n?.id, text: n?.text, to: t.id === 'prison:guide' ? 'guide' : t.spot ?? t.terminal ?? t.car ?? t.node ?? null, place: t.place ?? null, far: p ? +Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]).toFixed(1) : null, task: task ? [task.title, ...(task.steps ?? []).map((q) => q.text ?? q)].join(' · ').slice(0, 200) : null, visor: M.visorLines?.() ?? null};
    },
  };
}
/* eslint-enable no-undef */
