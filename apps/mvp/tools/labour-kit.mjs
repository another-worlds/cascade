// The work at the machines of the chain for the bots (route-labour.mjs and
// the bots of the stories): on top of region-bot.mjs's `__bot`, everything by
// the input of a player — the eyes on a thing, the left button, E, the wheel.
//
//   await page.evaluate(installLabour);           // once, after region-bot
//   __bot.labour.mine('camp', 'face_5')           // one lump off the face, 10…16 s
//   __bot.labour.gather()                         // what lies at the feet, into the pack
//   __bot.labour.sell('camp', 1)                  // on the scale, the button
//   __bot.labour.melt('smelter', 'smelter_2')     // the tray, the melt, two moulds, two ingots

/* eslint-disable no-undef */
/** Runs in the page after region-bot's `install`. */
export function installLabour() {
  const B = window.__bot, {M, G, g, R} = B, W = R.labour;
  const stop = (m) => { throw new Error(m); };
  const mid = ([a, b]) => (a + b) / 2;
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const said = () => JSON.stringify(M.visorLines());
  /** The world goes on until `f()`, no longer than `max` seconds; `each` is what the hands do meanwhile. */
  const until = (f, max, what, each, dt = 0.1) => {
    const t0 = g.t;
    while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s; the visor: ${said()}`); each?.(g.t - t0); M.advance(dt); }
    return +(g.t - t0).toFixed(1);
  };
  const look = (p) => { M.lookAt(p); M.advance(0.05); M.lookAt(p); M.advance(0.05); };
  const pack = () => { const p = R.st.person; return [...(p.back?.items ?? []), ...(p.hand ? [p.hand] : []), ...(p.hands ? [p.hands] : [])]; };
  const L = {
    pack,
    /** What the player carries of a kind: grams, pieces. */
    carried: (kind, good) => { const l = pack().filter((t) => t.kind === kind && (!good || t.good === good)); return {n: l.length, g: l.reduce((a, t) => a + (t.g ?? 0), 0), q: l.map((t) => t.quality)}; },
    /** The debugger's step aside: the body to a point of a place, the state stays as it is. */
    put: (place, x, z, at, y = null) => {
      const f = g.frames[place] ?? stop(`no place ${place}`), b = g.body;
      g.seated = false; g.anim = null; g.pose = null; g.frame = f;
      b.pos = [x, (y ?? f.ground?.(x, z) ?? 0) + 0.02, z]; b.vel = [0, 0, 0]; b.grounded = true; b.air = 0;
      g.lastEye = null; M.advance(0.4); look(f.toSys(at)); M.advance(0.5);
      R.refresh();
    },
    /** Before a face, `d` metres from the wall. */
    toFace: (place, spot, d = 1.7) => { const F = L.face(place, spot), p = F.spot.pos; L.put(place, p[0] + F.n[0] * d, p[2] + F.n[2] * d, p, p[1] - 1.35); return F; },
    norm: (id) => { R.refresh(); return R.st.labour.jobs.find((j) => j.id === id) ?? stop(`no norm ${id}`); },
    /** A button of a terminal by its words: the eyes on it, E. */
    button: (id, text) => {
      const list = R.screens.buttons(id), i = list?.findIndex((x) => x.includes(text)) ?? -1;
      if (i < 0) stop(`no button «${text}» on ${id}: ${list?.join(' | ')}`);
      const t = R.screens.byId[id], hot = t.panel.hots[i], p = R.screens.pointOf(id, hot.id) ?? R.screens.pointOf(id, list[i]);
      look(p ?? stop(`no point of «${text}»`)); B.key('KeyE', 0.1); M.advance(0.4); R.refresh();
      return list[i];
    },
    face: (place, spot) => W.drill.faces.find((F) => F.place === place && F.spot.id === spot) ?? stop(`no face ${place}/${spot}`),
    /** A point of a face: u to the right, v up, z out of the wall, m. */
    on: (F, u, v, z = 0.1) => F.sys.map((o, i) => o + F.rS[i] * u + F.uS[i] * v + F.nS[i] * z),
    /**
     * One lump off a face as a careful player does it: the softest one within
     * reach, the bit in its crack, the needle kept in the green by the wheel.
     */
    mine: (place, spot, o = {}) => {
      const F = L.face(place, spot), D = W.drill.D;
      until(() => F.lumps, 6, 'the face is not built');
      if (!F.lumps.some((l) => !l.gone)) stop('the face is worked out');
      const list = F.lumps.filter((l) => !l.gone).sort((a, b) => a.res - b.res);
      const l = list[o.nth ?? 0] ?? list[0];
      const u = l.u - Math.sin(l.a) * l.o, v = l.v + Math.cos(l.a) * l.o, p = L.on(F, u, v);
      if (far(p, G.eyeWorld()) > 2.3 || o.stand) {
        // In front of the lump, a step and a half from the wall.
        const at = F.spot.pos, d = o.d ?? 1.7;
        B.walk([[at[0] + F.n[0] * d + F.right[0] * u, at[2] + F.n[2] * d + F.right[2] * u]], {tol: 0.2});
      }
      look(p);
      if (!D.held) stop(`the drill is not in the hands: ${said()}`);
      const n = D.mined, t0 = g.t, [lo, hi] = R.data.labour.ores[F.good].green;
      let over = 0, wheel = 0, e0 = 0;
      M.input({Mouse0: true});
      try {
        until(() => D.mined > n, 45, `the lump of ${place}/${spot}`, () => {
          M.lookAt(p);
          const e = D.gauge?.energy ?? 0, rise = (e - e0) / 0.1; e0 = e;
          if (e > hi) over += 0.1;
          // The eyes see the needle and how fast it goes; the finger turns one notch in a tenth of a second.
          const goal = Math.min(o.max ?? 1, Math.max(0.05, 0.5 + (mid([lo, hi]) - e) * 0.04 - rise * 0.03));
          if (Math.abs(goal - D.power) > 0.04) { M.wheel(goal > D.power ? -1 : 1); wheel++; }
        });
      } finally { M.input({Mouse0: false}); }
      const s = g.t - t0;
      M.advance(0.3);
      return {s: +s.toFixed(1), what: D.last.what, g: D.last.g, q: D.last.q, over: +over.toFixed(1), wheel, at: D.last.to, lump: l.i};
    },
    /** Take what lies at the feet: the eyes on it, E; the drill stays in the right hand. */
    gather: () => {
      // It falls by the moon's gravity: two seconds and a hop.
      until(() => !R.hands.store.list?.some((e) => e.fly), 6, 'the chunk still falls'); M.advance(0.2);
      let n = 0;
      for (let k = 0; k < 8; k++) {
        const e = G.eyeWorld();
        const t = R.st.person.world.filter((x) => ['chunk', 'crystal'].includes(x.kind) && far(x.pos, e) < 5).sort((a, b) => far(a.pos, e) - far(b.pos, e))[0];
        if (!t) break;
        if (far(t.pos, e) > 2.2) { const q = g.frame.toLocal(t.pos), b = g.body.pos, d = Math.hypot(q[0] - b[0], q[2] - b[2]); B.walk([[q[0] + (b[0] - q[0]) / d * 0.8, q[2] + (b[2] - q[2]) / d * 0.8]], {tol: 0.2}); }
        look(t.pos.map((v, i) => v + G.frameUp(g.frame)[i] * 0.06));
        const visor = M.visorLines();
        B.key('KeyE', 0.1); M.advance(1.3);
        if (R.st.person.world.some((x) => x.id === t.id)) stop(`the chunk is not taken: ${JSON.stringify(visor)} → ${said()}`);
        n++;
      }
      return n;
    },
    /** At the scale of a place: `n` pieces on the pan (all when null), the button. */
    sell: (place, n = null) => {
      const S = W.scales, X = S.list.find((q) => q.place === place) ?? stop(`no scale at ${place}`);
      const point = (id) => S.point(X, id) ?? stop(`nothing for ${id} at the scale`);
      if (far(X.sys, G.eyeWorld()) > 2.4) stop('too far from the scale');
      if (n == null) { look(point('pan')); B.key('KeyE', 0.8); M.advance(0.8); } else for (let i = 0; i < n; i++) { look(point('pan')); B.key('KeyE', 0.1); M.advance(0.8); }
      R.refresh();
      const on = X.st.load.map((t) => ({g: t.g, q: t.q, pay: t.pay})), shown = X.shown;
      look(point('sell')); const visor = M.visorLines(); B.key('KeyE', 0.1); M.advance(0.4); R.refresh();
      return {on, shown, receipt: L.station(place, X.id)?.receipt, visor};
    },
    station: (place, spot) => W.L.station(place, spot),
    /**
     * An own melt at the small crucible: the chunks into the tray, start, the
     * heat led by the wheel along the green band, the slag blown out, the
     * lever over two moulds, the grey ingots taken.
     */
    melt: (place, spot, o = {}) => {
      const P = W.melt, X = P.list.find((q) => q.place === place && q.id === spot) ?? stop(`no furnace ${place}/${spot}`), out = {};
      const point = (id) => P.point(X, id) ?? stop(`nothing for ${id} at the furnace: ${X.st.state}`);
      const press = (id, s = 0.1) => { look(point(id)); B.key('KeyE', s); };
      const t0 = g.t;
      if (o.own !== false) { press('tray', 0.85); M.advance(0.5); R.refresh(); out.load = X.st.load.length; if (!out.load) stop(`nothing in the tray: ${said()}`); }
      press('start'); M.advance(0.3); R.refresh();
      if (X.st.state !== 'melt') stop(`the melt does not start: ${said()}`);
      const m = X.metal, [lo, hi] = m.band;
      let last = -9, blown = false, over = 0;
      look(point('heat'));
      out.melt_s = until(() => X.st.melt >= 0.985 && (o.fast || X.st.dirt < 0.09), 90, 'the melt', () => {
        if (X.temp > m.burns) over += 0.1;
        if (!blown && !o.fast && X.st.melt > 0.45) {
          // The blow by the hand on its slider.
          look(point('blow')); M.input({KeyE: true}); M.advance(0.1); M.lookAt(P.faderP(X, 'blow', 0.92)); M.advance(0.25); M.input({KeyE: false}); M.advance(0.05); blown = true; look(point('heat')); return;
        }
        if (g.t - last < 0.16) return;
        const to = X.temp + (X.st.goal - X.temp) * 0.55, want = to < mid([lo, hi]) - 25 ? -1 : to > mid([lo, hi]) + 25 ? 1 : 0;
        if (want) { M.lookAt(point('heat')); M.wheel(want); last = g.t; }
      });
      out.temp = Math.round(X.temp); out.over = +over.toFixed(1); out.blow = X.st.blow;
      out.moulds = [];
      for (let i = 0; i < 2; i++) {
        until(() => X.at === i && Math.abs(X.tilt ?? 0) < 0.05, 8, `the cart under mould ${i + 1}`);
        look(point('pour')); M.input({KeyE: true});
        try { out.pour_s = until(() => X.g[i] >= W.L.def.melt.mould * 0.9 || X.st.state === 'cool' || (X.g[i] > 0 && X.metalG < 1), 20, `the pour into mould ${i + 1}`, () => M.lookAt(P.point(X, 'pour') ?? X.sys)); } finally { M.input({KeyE: false}); }
        M.advance(2.4); R.refresh(); out.moulds.push(Math.round(X.g[i]));
        if (X.st.state === 'cool') break;
      }
      R.refresh();
      out.cool_s = until(() => X.st.state === 'cool' && Math.max(...X.st.moulds.map((q) => q.temp)) <= W.L.def.melt.touch, 40, 'the ingots grow grey');
      out.last = X.st.last;
      if (X.st.own) for (let i = 0; i < 2; i++) { if (!X.st.moulds[i].g) continue; press(`take${i}`); M.advance(1.1); R.refresh(); }
      out.all_s = +(g.t - t0).toFixed(1);
      return out;
    },
  };
  B.labour = L;
}
/* eslint-enable no-undef */
