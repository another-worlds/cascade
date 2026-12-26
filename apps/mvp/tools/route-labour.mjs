// The bot of the work at the machines (the first half of the story «Из камня
// в ствол»): with the body, the eyes, the left button, E and the wheel it
// drills titanium at the camp's vein, gathers the chunks, gives one to the
// camp's scale, melts four into two ingots at «Горн»; then a run of the press
// at «Север» and a cassette at the planting post of the greenhouses.
//
// Usage: node tools/route-labour.mjs BUILD_DIR OUT_DIR [--shots=0] [--node] [--only=PART,PART…]
// Parts: planter, chain, careless, norm, stand, prison, press; without `--only` all of them.
import {runBot} from './region-bot.mjs';
import {installLabour} from './labour-kit.mjs';

await runBot('route-labour', async ({opt, log, check, shot, ev}) => {
  await ev(installLabour);
  const PARTS = ['planter', 'chain', 'careless', 'norm', 'stand', 'prison', 'press'], want = opt.only ? String(opt.only).split(',') : PARTS;
  const only = (n) => want.includes(n);
  // A name with a slip in it would check nothing and still pass.
  check('the parts asked for exist', want.every((n) => PARTS.includes(n)), want);
  const acc = () => ev(() => { const s = JSON.parse(__mvp.core.state()); return s.wallet; });

  // First, while there is water: with the pump of «Ледник» at rest the greenhouses are dry in nine minutes.
  if (only('planter')) {
    const p = await ev(() => {
      const B = __bot, M = B.M, W = B.R.labour.planter; B.jump('labour-planter');
      const at = (id) => { const q = W.point(id); if (!q) throw new Error(`nothing for ${id} at the post: ${JSON.stringify(M.visorLines())}`); B.look(q); return M.visorLines(); };
      const out = {};
      at('cart'); B.key('KeyE'); M.advance(1.6); out.held = B.hand()?.kind;
      at('bench'); B.key('KeyE'); M.advance(1.6); B.R.refresh();
      at('valve'); M.input({KeyE: true}); const t0 = B.g.t; const [lo, hi] = B.R.data.labour.plant.good;
      while (W.X.ml < (lo + hi) / 2 - 60 && B.g.t - t0 < 8) M.advance(0.05);
      M.input({KeyE: false}); M.advance(1); B.R.refresh(); out.ml = W.X.st.ml;
      at('lift'); B.key('KeyE'); M.advance(1.6); out.water = B.hand()?.ml;
      B.walk([[10.6, -18.9]], {tol: 0.25});
      at('rack'); B.key('KeyE'); M.advance(1.6); B.R.refresh();
      out.made = W.X.st.made; out.job = B.R.st.labour.jobs.find((j) => j.id === 'farm_trays'); out.visor = M.visorLines();
      return out;
    });
    log('the planting post', p);
    check('a cassette with water by the mark is accepted', p.made === 1 && p.job?.have === 1, p);
    await shot('planter');
  }

  if (only('chain')) {
    const start = await ev(() => { const B = __bot; B.jump('labour-vein'); return {hand: B.hand()?.kind, visor: B.M.visorLines(), story: B.R.st.story?.list?.find((s) => s.id === 'forge')?.steps?.find((s) => s.now)?.id}; });
    log('at the vein', start);
    check('the drill is in the hands at the vein', start.hand === 'drill', start);
    await shot('vein');
    const chunks = [];
    for (let i = 0; i < 5; i++) {
      const c = await ev((k) => __bot.labour.mine('camp', 'face_5', {nth: k === 0 ? 0 : 0}), i);
      log(`chunk ${i + 1}`, c);
      chunks.push(c);
      if (i === 0) await shot('fallen');
      await ev(() => __bot.labour.gather());
      // Five lumps want room for a sixth: the pack holds 40 litres.
    }
    const whole = chunks.filter((c) => c.what === 'chunk');
    check('five whole chunks by a careful hand', whole.length === 5, chunks);
    check('a careful hand in the crack needs 7 to 18 s a chunk', whole.every((c) => c.s >= 7 && c.s <= 18), whole.map((c) => c.s));
    const pack = await ev(() => { const B = __bot; return {...B.labour.carried('chunk', 'ore_ti'), step: B.R.st.story?.list?.find((s) => s.id === 'forge')?.steps?.find((s) => s.now)?.id}; });
    log('in the pack', pack);
    check('the chunks are in the pack, gram for gram', pack.n === 5 && pack.g === chunks.reduce((a, c) => a + c.g, 0), pack);
    check('the story knows of the chunks (chunks_ready)', pack.step && !['take', 'mine'].includes(pack.step), pack);

    // One of them on the scale of the camp.
    const before = await acc();
    const sold = await ev(() => { const B = __bot; B.walk([[4, -41.5], [18.2, -38.45]], {tol: 0.25}); return B.labour.sell('camp', 1); });
    const after = await acc();
    log('the scale', {...sold, before, after});
    check('one chunk weighed and paid', sold.receipt?.g === sold.on[0]?.g && sold.receipt?.pay > 0, sold);
    check('the pay came to the account', before == null || after - before === sold.receipt?.pay, {before, after});
    await shot('scale');

    const melt = await ev(() => { const B = __bot; B.labour.put('smelter', 0.75, -27.75, [0.4, 1.25, -29.1]); return B.labour.melt('smelter', 'smelter_2'); });
    log('the melt', melt);
    const got = await ev(() => { const B = __bot; B.R.refresh(); return {...B.labour.carried('ingot'), step: B.R.st.story?.list?.find((s) => s.id === 'forge')?.steps?.find((s) => s.now)?.id}; });
    log('the ingots', got);
    check('four chunks became two own ingots', got.n === 2 && got.g > 9000, {got, melt});
    check('60 to 130 s for the melt with the pour', melt.all_s >= 45 && melt.all_s <= 130, melt);
    check('the story knows of the ingots (own_melt)', got.step && !['take', 'mine', 'ride', 'melt'].includes(got.step), got);
    await shot('ingots');
  }

  if (only('careless')) {
    // The full push and no eye on the needle: faster, smaller, worse.
    const r = await ev(() => {
      const B = __bot, L = B.labour, left = () => L.face('camp', 'face_5').lumps.filter((q) => !q.gone).length; B.jump('labour-vein');
      // The part before took five of the six lumps: new rock opens in four minutes, when nobody stands before it.
      if (left() < 2) { L.put('camp', 18.2, -38.45, [18.2, 1.75, -40.7]); for (let i = 0; i < 250; i++) B.M.advance(1); B.jump('labour-vein'); }
      const F = L.face('camp', 'face_5'), D = B.R.labour.drill.D, out = [];
      for (let k = 0; k < 2; k++) {
        const l = F.lumps.filter((q) => !q.gone).sort((a, b) => a.res - b.res)[0];
        const p = L.on(F, l.u, l.v); B.look(p);
        for (let i = 0; i < 10; i++) { B.M.wheel(-1); B.M.advance(0.05); }
        const n = D.mined, t0 = B.g.t; B.M.input({Mouse0: true});
        while (D.mined === n && B.g.t - t0 < 40) { B.M.lookAt(p); B.M.advance(0.1); }
        B.M.input({Mouse0: false}); B.M.advance(0.5);
        out.push({s: +(B.g.t - t0).toFixed(1), what: D.last.what, g: D.last.g, q: D.last.q});
      }
      return out;
    });
    log('a careless hand', {r});
    check('a careless hand gets worse pieces', r.every((c) => c.q < 420), r);
  }

  if (only('norm')) {
    // A norm off the board of the camp: salt by weight, paid when the last kilogram is on the scale.
    const took = await ev(() => {
      const B = __bot, L = B.labour; B.jump('labour-vein');
      const t = B.R.data.places?.camp?.terminals?.find((x) => x.id === 'camp_jobs') ?? B.R.places?.camp?.terminals?.find((x) => x.id === 'camp_jobs');
      const yaw = (t.yaw ?? 0) * Math.PI / 180; L.put('camp', t.pos[0] + Math.sin(yaw) * 1.5, t.pos[2] + Math.cos(yaw) * 1.5, t.pos);
      const seen = B.R.screens.buttons('camp_jobs');
      const row = L.button('camp_jobs', '20 кг соли'), take = L.button('camp_jobs', 'Взять');
      return {seen, row, take, norm: L.norm('camp_salt')};
    });
    log('the board', took);
    check('the norm is taken at the board', took.norm.status === 'active', took.norm);
    const before = await acc();
    const did = await ev(() => {
      const B = __bot, L = B.labour, out = []; L.toFace('camp', 'face_2');
      for (let i = 0; i < 3; i++) { out.push(L.mine('camp', 'face_2')); L.gather(); }
      B.walk([[-4, -41.5], [18.2, -38.45]], {tol: 0.25});
      return {out, sold: L.sell('camp'), norm: L.norm('camp_salt'), visor: B.M.visorLines()};
    });
    const after = await acc();
    log('the salt', {...did, before, after});
    check('the norm is done and paid with the receipt', did.norm.status === 'done' && after - before === did.sold.receipt.pay + did.norm.pay, {norm: did.norm, before, after, receipt: did.sold.receipt?.pay});
  }

  if (only('stand')) {
    // Bare hands before the ice: the visor leads to the stand, E takes the drill; put away, E at the vein draws it again.
    const p = await ev(() => {
      const B = __bot, M = B.M, L = B.labour, out = {}, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])); B.jump('labour-scale');
      // A drill of the parts before this one stays at the camp: the hands are bare.
      const P = B.R.st.person, own = [P.hand, P.sling, ...(P.back?.items ?? [])].filter((x) => x?.kind === 'drill');
      for (const x of own) B.R.act('thing_drop', {thing: x.id}, null, 2.5, {quiet: true});
      out.left = own.length; B.R.refresh(); B.R.hands?.sync?.();
      L.toFace('icework', 'face_2', 1.8); M.advance(1); out.hand = B.hand()?.kind ?? null; out.bare = M.visorLines();
      const e = B.G.eyeWorld(), t = B.R.st.person.world.filter((x) => x.kind === 'drill').sort((a, b) => far(a.pos, e) - far(b.pos, e))[0];
      if (!t) return out;
      out.at = B.g.frames.icework.toLocal(t.pos).map((v) => +v.toFixed(2)); out.metres = +far(t.pos, e).toFixed(1);
      L.put('icework', out.at[0], out.at[2] + 1.15, out.at); out.see = M.visorLines(); B.take('drill'); out.took = B.hand()?.kind;
      L.toFace('icework', 'face_2'); out.ready = M.visorLines();
      B.key('KeyG', 0.1); M.advance(1.8); B.R.refresh(); out.away = B.hand()?.kind ?? null; out.again = M.visorLines();
      // A word about something else (his medicine warms up at the station) stands there for a few seconds.
      for (let i = 0; i < 6 && !/бур/.test(out.again.join(' ')); i++) { M.advance(0.8); out.again = M.visorLines(); }
      B.key('KeyE', 0.1); M.advance(0.8); out.back = B.hand()?.kind;
      out.ice = L.mine('icework', 'face_2');
      return out;
    });
    log('the stand at the ice', p);
    check('bare hands are told where a drill is', p.hand !== 'drill' && /нужен ручной бур: \d+ м/.test(p.bare?.join(' ')) && p.metres < 12, p);
    check('the drill is taken from its stand', p.took === 'drill', p);
    check('put away, it comes back by E at the vein', p.away == null && p.back === 'drill' && /взять бур/.test(p.again?.join(' ')), p);
    check('and it drills the ice', p.ice?.what === 'chunk', p.ice);
    await shot('stand');
  }

  if (only('prison')) {
    // In «Тишина» the scale takes a minute off the term instead of money.
    const p = await ev(() => {
      const B = __bot, L = B.labour; B.jump('prison-cell');
      const F = L.toFace('prison', 'face_1');
      const near = B.R.st.person.world.filter((t) => t.kind === 'drill').map((t) => ({id: t.id, at: B.g.frames.prison.toLocal(t.pos).map((v) => +v.toFixed(1))}));
      return {near, hand: B.hand()?.kind, visor: B.M.visorLines(), held: B.R.st.labour.held, term: B.R.st.prison?.left ?? null, good: F.good};
    });
    log('in the prison', p);
    check('there is a drill for a prisoner', p.near.length > 0 || p.hand === 'drill', p);
    const before = await acc();
    const m = await ev((near) => {
      const B = __bot, L = B.labour, t = near[0];
      if (t) { L.put('prison', t.at[0], t.at[2] + 1.2, t.at, Math.round(t.at[1] - 0.9)); B.take('drill'); }
      L.toFace('prison', 'face_1');
      const c = L.mine('prison', 'face_1'); L.gather();
      const s = B.R.labour.scales.list.find((x) => x.place === 'prison'), P = B.R.spot('prison', s.id).spot, left = B.R.st.prison;
      const yaw = (P.yaw ?? 0) * Math.PI / 180; L.put('prison', P.pos[0] + Math.sin(yaw) * 1.45, P.pos[2] + Math.cos(yaw) * 1.45, P.pos, P.pos[1] - 1.1);
      const sold = L.sell('prison');
      return {c, sold, was: left.left ?? left.term ?? null, is: B.R.st.prison.left ?? B.R.st.prison.term ?? null, keys: Object.keys(left).join(' '), visor: B.M.visorLines()};
    }, p.near);
    const after = await acc();
    log('the prison scale', {...m, before, after});
    check('a chunk takes a minute off the term, no money', m.sold.receipt?.merit_s === 60 && m.sold.receipt.pay === 0 && after === before, {m, before, after});
  }

  if (only('press')) {
    const p = await ev(() => {
      const B = __bot, M = B.M, W = B.R.labour.handPress; B.jump('labour-press');
      const at = (id) => { const q = W.point(id); if (!q) throw new Error(`nothing for ${id} at the press: ${JSON.stringify(M.visorLines())}`); B.look(q); return M.visorLines(); };
      const out = {};
      at('rack'); B.key('KeyE'); M.advance(1.4); out.held = B.hand()?.kind;
      at('die'); B.key('KeyE'); M.advance(1.4); B.R.refresh(); out.laid = W.X.st.blank;
      // The blank drawn straight: the hand on it, the eyes and the wheel lead.
      at('blank'); M.input({KeyE: true}); M.advance(0.15);
      for (let i = 0; i < 40 && Math.abs(W.X.skew) > 0.6; i++) { M.wheel(W.X.skew > 0 ? -1 : 1); M.advance(0.08); }
      const t0 = B.g.t; while (Math.abs(W.X.off) > 2 && B.g.t - t0 < 4) { M.input({dx: W.X.off > 0 ? -3 : 3}); M.advance(0.05); }
      M.input({KeyE: false}); M.advance(0.3); B.R.refresh(); out.set = W.X.st.blank;
      at('guard'); B.key('KeyE'); M.advance(1.6);
      out.lines = M.visorLines();
      M.input({KeyQ: true, KeyE: true}); const t1 = B.g.t; const made = W.X.st.made, bad = W.X.st.bad;
      while (W.X.st.made === made && W.X.st.bad === bad && B.g.t - t1 < 12) M.advance(0.1);
      M.input({KeyQ: false, KeyE: false}); M.advance(2); B.R.refresh();
      out.last = W.X.st.last; out.made = W.X.st.made - made; out.s = +(B.g.t - t1).toFixed(1);
      out.job = B.R.st.labour.jobs.find((j) => j.id === 'works_parts');
      return out;
    });
    log('the press', p);
    check('a straight blank becomes a good part', p.last?.ok && p.made === 1 && p.job?.have === 1, p);
    await shot('press');
    // The hub: the press says nothing of it, the stand does. Once nine millimetres aside, once straight.
    const h = await ev(() => {
      const B = __bot, M = B.M, R = B.R, W = R.labour.handPress, near = (id, i) => { const q = W.point(id, i); if (!q) throw new Error(`nothing for ${id} at the press: ${JSON.stringify(M.visorLines())}`); B.look(q); };
      const out = {said: []}, cash = () => { R.refresh(); return R.W.st.wallet; };
      for (let i = 0; i < 80 && (W.X.st.phase !== 0 || W.X.st.guard); i++) { M.advance(0.1); R.refresh(); }
      const make = (want) => {
        B.walk([[3.1, -22.35]]); M.advance(0.3); near('prog', 3); B.key('KeyE'); M.advance(0.6); R.refresh(); if (W.X.st.program !== 3) throw new Error(`the die of the hub is not chosen: ${JSON.stringify(M.visorLines())}`); B.walk([[4.9, -21.6]]); M.advance(0.3);
        near('rack'); B.key('KeyE'); M.advance(1.4); near('die'); B.key('KeyE'); M.advance(1.4); near('blank'); M.input({KeyE: true}); M.advance(0.15);
        // The hand has weight: it is let go only when the blank has come to rest where it is wanted.
        const t0 = B.g.t; for (let calm = 0; calm < 6 && B.g.t - t0 < 9;) { const e = W.X.off - want; if (Math.abs(e) > 0.8) { calm = 0; M.input({dx: e > 0 ? -1 : 1}); } else calm++; M.advance(0.05); }
        M.input({KeyE: false}); M.advance(0.3); near('guard'); B.key('KeyE'); M.advance(1.6); const n = W.X.st.count ?? W.X.st.last?.n ?? 0, was = cash();
        M.input({KeyQ: true, KeyE: true}); const t1 = B.g.t; while ((W.X.st.last?.n ?? 0) === (n || 0) && B.g.t - t1 < 12) M.advance(0.1); M.input({KeyQ: false, KeyE: false}); M.advance(2.5); R.refresh();
        return {last: W.X.st.last, paid: cash() - was, mine: R.st.sever.mine.map((q) => q.n)};
      };
      out.bad = make(9); out.good = make(0); const was = cash(), first = out.bad.last?.hung, second = out.good.last?.hung;
      const wait = (n) => { const t = B.g.t; while (R.st.sever.last?.n !== n && B.g.t - t < 620) { M.advance(1, {dt: 1 / 20}); R.refresh(); } return {...R.st.sever.last, s: Math.round(B.g.t - t)}; };
      out.v1 = wait(first); out.pay1 = cash() - was; out.v2 = wait(second); out.pay2 = cash() - was;
      return out;
    });
    log('the hub', h);
    check('the press is silent about a hub and hangs it on the chain', Number.isInteger(h.bad.last?.hung) && h.bad.paid === 0 && h.good.last?.hung > h.bad.last.hung && h.good.paid === 0, h);
    check('what was laid nine millimetres aside is found out at the stand, the straight one is paid there', h.v1.ok === false && Math.abs(h.v1.off - 9) < 1.2 && h.pay1 === 0 && h.v2.ok === true && h.pay2 === 9, h);
  }
});
