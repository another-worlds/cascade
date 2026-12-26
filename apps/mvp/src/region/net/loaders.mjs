// The loaders of the docks: a panel on the post by each dock, and the machine
// that moves the crates (arms.mjs). The nearest panel is live: whose vehicle
// stands in the dock, what is being loaded, what E does; the others show one
// of a few shared pictures.
import * as THREE from 'three';
import {dist, dot, sub} from '../../game/math.mjs';
import {createPanel} from '../../ui/panel.mjs';
import {COL, crates, guestOf} from './kit.mjs';
import {createArms} from './arms.mjs';
import {P} from '../machine.mjs';
import {Lean} from './lean.mjs';
import {slimTexture} from '../slim.mjs';

const PW = 640, PH = 400, SIZE = [0.56, 0.35];

export function createLoaders(R, K) {
  const {g, view, places} = R;
  const panels = [], RAD = Math.PI / 180;
  const plane = new THREE.PlaneGeometry(...SIZE);
  const face = (draw) => {
    const p = createPanel({w: PW, h: PH, bg: '#08151c'});
    const tex = new THREE.CanvasTexture(p.canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({map: tex, toneMapped: false});
    if (draw) { p.draw(draw); slimTexture(tex); tex.needsUpdate = true; } // painted once: the canvas goes after its way to the card
    return {p, tex, mat};
  };
  /** The pictures of the panels one is not at. */
  const still = (name, word, col) => face((ui) => {
    ui.rect(0, 0, PW, 16, COL.orange);
    ui.text(name, PW / 2, 128, 64, COL.text, {align: 'center', weight: 700});
    ui.rect(60, 180, PW - 120, 130, col, 16);
    ui.text(word, PW / 2, 268, 72, '#071218', {align: 'center', weight: 700, max: PW - 150});
  }).mat;
  const pair = (name) => ({idle: still(name, 'Свободен', COL.green), busy: still(name, 'Работает', COL.amber)});
  const crane = pair('Погрузчик'), pour = pair('Налив воды');
  const stills = (p) => (p.filler ? pour : crane);
  const live = face(null);

  for (const [place, PL] of Object.entries(places)) {
    const body = new Lean();
    for (const s of PL?.spots ?? []) {
      if (s.kind !== 'loader' || !view.built[place]) continue;
      const m = new THREE.Mesh(plane, (s.type === 'filler' ? pour : crane).idle), yaw = (s.yaw ?? 0) * RAD;
      // The head of the post leans towards the one who stands behind it.
      m.position.set(s.panel[0] + Math.sin(yaw) * 0.02, s.panel[1] + 0.2, s.panel[2] + Math.cos(yaw) * 0.02);
      m.rotation.set(-32 * RAD, yaw, 0, 'YXZ');
      m.name = `loader-panel-${place}-${s.id}`;
      m.visible = false;
      live.p.onto(m, live.tex, () => m.material === live.mat);
      view.built[place].group.add(m);
      // Its housing and the neck that holds it on the head of the post.
      body.at(m.position.toArray(), new THREE.Euler(-32 * RAD, yaw, 0, 'YXZ')).box('paint', P.slate, [0, 0, -0.036], [SIZE[0] + 0.07, SIZE[1] + 0.07, 0.064], 0.018).box('paint', P.orange, [0, -SIZE[1] / 2 - 0.022, -0.002], [SIZE[0] * 0.5, 0.012, 0.012], 0.003).box('paint', P.dark, [0, 0.02, -0.09], [0.3, 0.2, 0.06], 0.02);
      body.at(m.position.toArray(), new THREE.Euler(0, yaw, 0)).box('paint', P.dark, [0, -0.13, -0.06], [0.13, 0.26, 0.09], 0.02).box('paint', P.slate, [0, -0.205, -0.03], [0.3, 0.03, 0.22], 0.01);
      panels.push({place, id: s.id, dock: s.dock, spot: s, mesh: m, filler: s.type === 'filler', sys: g.frames[place].toSys(m.position.toArray()), node: K.nodeAt(place)});
    }
    if (body.lists.size) { const b = body.build(`loader-posts-${place}`); b.traverse((o) => { o.userData.keep = true; }); view.built[place].group.add(b); }
  }

  const arms = createArms(R, K);

  let near = null, clock = 0, shown = '';
  function drawLive(p) {
    const st = R.st.net, h = st?.here, op = (st?.ops ?? []).find((o) => o.place === p.place && o.dock === p.dock);
    const d = K.live(p.node?.id)?.docks?.find((x) => x.id === p.dock), T = d?.truck ? st.trucks.find((q) => q.id === d.truck) : null;
    const mine = h?.place === p.place && h.dock === p.dock, o = R.net?.offer?.(p) ?? null, G = guestOf(R, d, p.sys);
    let head = 'Док свободен', hc = COL.green, a = 'Поставьте сюда', b = p.filler ? 'водовоз' : 'свою машину', k = null, act = null;
    if (op) { head = op.why === 'council' ? (op.to === 'store' ? 'Слив' : 'Налив') : op.to === 'car' ? 'Погрузка' : op.to === 'yard' ? 'Во двор' : 'Разгрузка'; hc = COL.cyan; a = K.good(op.good).name; b = `${Math.min(op.all, op.all - op.left + 1)} из ${op.all}`; k = Math.max(0, op.all - op.left + op.k) / op.all; }
    else if (T) { head = T.state === 'unload' ? 'Разгрузка' : T.state === 'load' ? 'Погрузка' : 'Занят'; hc = COL.amber; a = `Грузовик ${T.id.slice(2)}`; b = T.good ? K.good(T.good).name : 'ждёт рейса'; k = T.state === 'load' || T.state === 'unload' ? T.load.filter(Boolean).length / 6 : null; }
    else if (G) { head = !G.here ? 'Занят' : G.n ? 'Разгрузка' : 'Занят'; hc = COL.amber; a = G.name; b = !G.here ? 'ждут с грузом' : G.n ? `осталось ${crates(G.n)}` : 'уезжает'; k = G.here && G.n ? G.n / 6 : null; }
    else if (mine) { head = 'Ваша машина'; hc = COL.orange; a = `свободно ячеек: ${h.free}`; b = o?.text ? '' : h.council ? o?.why ?? '' : 'ящиков рядом нет'; if (o?.text) act = o; }
    const key = `${p.place}${p.dock}|${head}|${a}|${b}|${k === null ? '' : Math.round(k * 60)}|${act?.text ?? ''}`;
    if (key === shown) return;
    shown = key;
    live.p.draw((ui) => {
      ui.rect(0, 0, PW, 88, '#10303c'); ui.rect(0, 88, PW, 6, hc);
      ui.text(K.dockName(p.dock), 30, 62, 54, COL.text, {weight: 700});
      ui.text(head, PW - 30, 60, 46, hc, {align: 'right', weight: 700, max: 400});
      ui.text(a, 30, 172, 50, COL.text, {weight: 650, max: PW - 60, min: 34});
      if (b) ui.text(b, 30, 236, 46, COL.dim, {weight: 600, max: PW - 60, min: 30});
      if (k !== null) ui.bar(30, 276, PW - 60, 30, k, hc);
      if (act) { ui.rect(20, 262, PW - 40, 120, '#123744', 14); ui.frame(22, 264, PW - 44, 116, COL.cyan, 3, 14); ui.text(act.text, PW / 2, 316, 46, COL.cyan, {align: 'center', weight: 700, max: PW - 70, min: 32}); ui.text(act.sub, PW / 2, 362, 36, COL.green, {align: 'center', weight: 600, max: PW - 70, min: 26}); }
      else if (k === null) ui.text(p.filler ? 'Налив включают здесь' : 'Погрузчик нагрузит сам', 30, 350, 38, COL.dim, {weight: 500, max: PW - 60});
    }, {t: g.t});
  }

  return {
    panels, arms,
    step(dt) {
      arms.step(dt);
      clock -= dt;
      if (clock > 0) return;
      clock = 0.1;
      const {eye, dir} = R.eyeDir();
      let best = null;
      for (const p of panels) {
        const d = p.d = dist(p.sys, eye);
        p.mesh.visible = d < 90;
        // Two panels of one island stand back to back: the one in view is the live one.
        p.score = d - 1.5 * dot(sub(p.sys, eye), dir) / (d || 1);
        if (d < 14 && (!best || p.score < best.score)) best = p;
      }
      if (near && near !== best) near.mesh.material = stills(near).idle;
      near = best;
      const st = R.st.net;
      for (const p of panels) {
        if (!p.mesh.visible || p === near) continue;
        const dock = K.live(p.node?.id)?.docks?.find((x) => x.id === p.dock);
        p.mesh.material = dock?.truck || dock?.guest || (st?.ops ?? []).some((o) => o.place === p.place && o.dock === p.dock) ? stills(p).busy : stills(p).idle;
      }
      if (near) { near.mesh.material = live.mat; drawLive(near); }
    },
    draw() {},
    voices(T, ear) { arms.voices(T, ear); },
  };
}
