
// ---------- state ----------
const S = {
  hand: [], stock: {}, uid: 1, serial: 1, items: [], rack: [null, null, null, null, null, null],
  tray: { hand: [], ship: [] }, mode: null, grab: null, cable: null, hold: null, trig: null,
  proof: { item: null, busy: false }, range: null, ship: null, allOpen: false, slow: 1, slowT: 0,
  skill: { good: 0, screw: false }, flags: {}, course: { i: 0, doneT: 0, track: 'small' }, example: false, pip: true,
  door: 0, doorT: 0, timers: [], clock: 0, log: [], loose: {}, recoil: 0, shake: 0, scope: false,
};
MAT_ORDER.forEach(m => { S.stock[m + ':2'] = GRADES[2].lim; });
function stockLeft(mk, gi) { return GRADES[gi].lim === Infinity ? Infinity : (S.stock[mk + ':' + gi] || 0); }
const after = (sec, fn) => S.timers.push({ t: S.clock + sec, fn });
const pad = n => String(n).padStart(4, '0');
const dirty = new Set();
const mark = (...b) => b.forEach(x => dirty.add(x));
const STD_UNLOCK = { mag9: 3, shroud: 3, mag57: 4, mag127: 4, scope: 4, scope8: 4, cell: 5, cell2: 6, magS: 6, belt: 9, cass: 9, cellS: 9, cellS2: 9, dir: 9 };   // v4: by the new lessons; the ship after the course
// v4.3: the course has tracks (small bench, cradle, both); the cradle's course opens what the cradle needs from its start
const courseLevel = () => S.course.track === 'medium' ? 99 : S.course.i + 1;
const typeOpen = t => S.allOpen || TYPES[t].unlock <= courseLevel();
const stdOpen = sid => S.allOpen || STD_UNLOCK[sid] <= courseLevel();
const shipOpen = () => S.allOpen || courseLevel() >= 9;
// a flag keeps the time it was last raised: a lesson counts only what happened after it began
// the bench's log (v4.1): a few flags become events with a short line, for the log screen on the stand's base
const EV_TEXT = { installed: f => 'деталь в гнезде: ' + (f.split('_')[1] || ''), screwed: () => 'узел затянут', cable: f => 'кабель: ' + ({ power: 'питание', signal: 'сигнал', heat: 'тепло' }[f.split('_')[1]] || ''), took_off: () => 'оружие снято с тисков', stripped_model: () => 'модель разобрана', measured: f => 'замер на рубеже', shroud: () => 'кожух на раме', tier_frontier: () => 'верстак: фронтир', tier_center: () => 'верстак: центр', stamped: () => 'клеймо', proof_any: () => 'проба 125%' };
function flag(f) { S.flags[f] = S.clock || 1e-6; mark('course', 'goal');
  const key = Object.keys(EV_TEXT).find(k => f === k || (f.startsWith(k + '_') && (k === 'installed' || k === 'cable')));
  if (key && !(key === 'installed' && f === 'installed') && !(key === 'cable' && f === 'cable')) { (S.events = S.events || []).push({ kind: key.split('_')[0] === 'took' ? 'took' : key.split('_')[0] === 'stripped' ? 'strip' : key.split('_')[0], text: EV_TEXT[key](f), t: S.clock }); if (S.events.length > 30) S.events.shift(); mark('bench'); } }

// ---------- messages ----------
let sayTimer = 0;
function say(text, kind = 'info') {
  S.log.push(text); if (TEST) return;
  const el = $('say'); el.textContent = text; el.className = 'say show ' + kind; sayTimer = 7 + text.length / 40;
  if (kind === 'error') sfx('error');
}
function journal(text) {
  if (TEST) return; const ul = $('journal'); if (!ul) return; const li = document.createElement('li');
  const d = new Date(); li.innerHTML = `<b>${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</b> ${text}`; ul.prepend(li);
}

// ---------- parts ----------
// a made part remembers its material, grade and parameters; a standard module only its id
function makePart(type, p, mat, gi, scale) {
  const q = GRADES[gi].q, part = { uid: S.uid++, type, p: Object.assign({}, p), mat, gi, q, scale, std: null };
  part.name = partName(type, p, scale); part.kg = Math.round(partKg(type, p, mat, scale) * 100) / 100;
  part.mesh = buildPartMesh(type, scale, null, p, mat, q);
  part.screws = partScrews(type, p, scale).map(s => ({ pos: s, t: 0, state: 'out', mesh: null }));
  part.ports = partPorts(type, p, scale); return part;
}
function makeStd(sid) {
  const d = STD[sid], part = { uid: S.uid++, type: d.slot, std: sid, p: {}, mat: null, gi: 1, q: 500, scale: d.scale, name: d.name, kg: d.kg };
  part.mesh = buildPartMesh(null, d.scale, sid); part.screws = partScrews(null, {}, d.scale, sid).map(s => ({ pos: s, t: 0, state: 'out', mesh: null }));
  part.ports = partPorts(null, {}, d.scale, sid); return part;
}
const partLine = pt => pt.std ? `${pt.name}, стандарт Q500` : `${pt.name}, ${lc(MATS[pt.mat].name)} Q${pt.q}`;

// ---------- hands: a stack, up to 25 kg ----------
const handG = new T.Group(); camera.add(handG);
const handTop = () => S.hand[S.hand.length - 1] || null;
const handKg = () => S.hand.reduce((a, h) => a + (h.kind === 'ingot' ? 1 : h.kind === 'part' ? h.part.kg : h.item.kg), 0);
const handWeapon = () => { const t = handTop(); return t && t.kind === 'weapon' ? t.item : null; };
function handView() {
  while (handG.children.length) handG.remove(handG.children[0]);
  const h = handTop();
  if (h) {
    let m;
    if (h.kind === 'ingot') { m = new T.Mesh(new T.BoxGeometry(.24, .055, .09), matFor(h.mat, GRADES[h.gi].q)); m.position.set(.19, -.19, -.42); m.rotation.set(.2, -.3, .1); }
    else if (h.kind === 'part') {
      const pm = h.part.mesh; pm.position.set(0, 0, 0); pm.rotation.set(0, 0, 0); pm.scale.setScalar(1);
      const s = sizeOf(pm), k = clamp(.26 / Math.max(s.x, s.y, s.z, .01), .02, 3); pm.scale.setScalar(k);
      m = new T.Group(); m.add(pm); m.position.set(.2, -.19, -.45); m.rotation.set(.15, .5, 0);
    } else { m = h.item.group; poseInHand(h.item); }
    handG.add(m);
  }
  if (!TEST) { const el = $('hand'); el.innerHTML = S.hand.length ? handLabel() : ''; el.className = S.hand.length ? 'hand show' : 'hand'; }
  mark('goal', 'range');
}
function handLabel() {
  const name = h => h.kind === 'ingot' ? `${MATS[h.mat].name}, Q${GRADES[h.gi].q}` : h.kind === 'part' ? h.part.name : `${h.item.name} №${h.item.no}`;
  const top = handTop(), rest = S.hand.slice(0, -1);
  return `<b>В руке: ${name(top)}</b>${rest.length ? `<span>ещё ${rest.length}: ${rest.map(name).join(', ')}</span>` : ''}<span>${fmt(handKg(), 1)} из ${HAND_KG} кг</span>`;
}
function canCarry(kg) {
  if (handWeapon()) { say('В руках оружие: сначала положи его (Q кладёт в пирамиду).', 'error'); return false; }
  if (S.hand.length >= 6) { say('Руки заняты: шесть предметов за раз. Q кладёт верхний на место.', 'error'); return false; }
  if (handKg() + kg > HAND_KG) { say(`Тяжело: в руках ${fmt(handKg(), 1)} кг, а это ещё ${fmt(kg, 1)}. Руками до ${HAND_KG} кг.`, 'error'); return false; }
  return true;
}
function handPush(h) { S.hand.push(h); handView(); }
function returnHand() {
  const h = S.hand.pop(); if (!h) return say('В руках пусто.');
  if (h.kind === 'ingot') { if (h.gi === 2) S.stock[h.mat + ':2']++; mark('bins'); sfx('pick'); say(`${MATS[h.mat].name} вернулась на стеллаж.`); }
  else if (h.kind === 'part') {
    if (h.part.std) { sfx('pick'); say(`${h.part.name} вернулся на полку стандарта.`); }
    else if (trayAdd(h.part.scale, h.part)) { sfx('pick'); say(`${h.part.name} лежит ${h.part.scale === 'hand' ? 'на стойке у малого верстака' : 'на стеллаж стапеляе у стапеля'}.`); }
    else { S.hand.push(h); return say('Лоток верстака полон: освободи место или сдай деталь в лом.', 'error'); }
  } else if (h.item.model && STANDING.indexOf(h.item) >= 0 && !BENCH.standSlots[STANDING.indexOf(h.item)].item) {
    const i = STANDING.indexOf(h.item); standHang(i, h.item); BENCH.standSlots[i].left = null; sfx('clack'); say(`${h.item.name} снова на стенде моделей.`);
  } else {
    const free = S.rack.indexOf(null); if (free < 0) { S.hand.push(h); return say('Пирамида полна.', 'error'); }
    rackPut(free, h.item); say(`${h.item.name} №${h.item.no} в пирамиде, ячейка ${free + 1}.`);
  }
  handView();
}

// ---------- material, standard shelf, scrap ----------
function takeBin(mk, gi) {
  if (stockLeft(mk, gi) <= 0) return say(`Отборная ${lc(MATS[mk].name)} кончилась: ${GRADES[2].lim} слитка на смену.`, 'error');
  if (!canCarry(1)) return;
  if (gi === 2) S.stock[mk + ':2']--; mark('bins'); sfx('pick'); flag('took_ingot');
  handPush({ kind: 'ingot', mat: mk, gi });
  const M_ = MATS[mk];
  say(`${M_.name}, Q${GRADES[gi].q} ${GRADES[gi].name}. Прочность ${M_.strength} МПа, ток ${fmt(M_.cond * 100)}%, тепло ${fmt(M_.heat * 100)}%, ${fmt(M_.rho, 1)} г/см³. Неси на станок.`);
}
function takeShelf(sid) {
  if (!stdOpen(sid)) return say(`${STD[sid].name} откроется позже по курсу. Галочка «Открыть всё» снимает ограничения.`, 'error');
  const pt = makeStd(sid); if (!canCarry(pt.kg)) return;
  handPush({ kind: 'part', part: pt }); sfx('pick'); flag('took_std');
  say(`${pt.name}: модуль стандарта, Q500. Ставится без винтов, как в Star Citizen (решение 10).`);
}
function takeHeavyStd(sid) {
  if (!shipOpen()) return say('Корабельный масштаб открывается восьмым уроком курса.', 'error');
  if (craneBusy()) return say('Таль занята: дождись, пока она закончит.', 'error');
  const pt = makeStd(sid), p = heavyG.localToWorld(heavyPos(STD_SHIP.indexOf(sid)).clone()); p.y += .6;
  craneToBuffer(pt, p); say(`${pt.name}: ${pt.kg} кг, это больше 25 кг для рук. Таль несёт на стеллаж стапеля у стапеля.`);
}
function scrapAct() {
  if (!S.hand.length) return say('Лом принимает детали и оружие: материал вернётся на стеллаж.');
  const h = S.hand.pop(); let back = [];
  const scrapPart = pt => { if (!pt.std) { if (pt.gi === 2) S.stock[pt.mat + ':2']++; back.push(`${lc(MATS[pt.mat].name)} Q${pt.q}`); } };
  if (h.kind === 'ingot') { if (h.gi === 2) S.stock[h.mat + ':2']++; back.push(lc(MATS[h.mat].name)); }
  else if (h.kind === 'part') scrapPart(h.part);
  else { const w = h.item.w; if (w.housing) scrapPart(w.housing); Object.values(w.parts).forEach(scrapPart); h.item.where = 'в ломе'; mark('pass'); journal(`${h.item.name} №${h.item.no} сдан в лом.`); }
  sfx('heavy'); mark('bins'); handView();
  say(back.length ? `В лом. На стеллаж вернулось: ${back.join(', ')}.` : 'Модуль стандарта сдан обратно на склад.');
}

// ---------- machines ----------
function machineTray(m) { return m.out; }
function openMachine(mid) {
  const mc = MACHINES[mid], m = machines[mid];
  if (mc.scale === 'ship' && !shipOpen()) return say(`${mc.name} делает корабельные детали: откроется восьмым уроком.`, 'error');
  if (m.job) return say(`${mc.name} занят: ${lc(m.job.name)}, ещё около ${Math.ceil(m.job.dur - m.job.t)} с. Руки свободны.`);
  const h = handTop();
  if (!h || h.kind !== 'ingot') return say(`${mc.name} делает: ${mc.makes.map(t => lc(TYPES[t].name)).join(', ')}. Принеси материал со стеллажа.`);
  if (m.out.length >= (mc.scale === 'ship' ? 4 : 3)) return say('Лоток станка полон: забери готовое.', 'error');
  const types = mc.makes.filter(typeOpen);
  if (!types.length) return say(`${mc.name}: по курсу его детали ещё впереди.`, 'error');
  S.panel = { mid, type: types.includes(S.panel && S.panel.type) ? S.panel.type : types[0], p: null };
  S.panel.p = defaultParams(S.panel.type, mc.scale);
  if (!TEST) showMachinePanel();
}
function runMachine(mid, type, p) {
  const mc = MACHINES[mid], m = machines[mid], h = handTop();
  if (!h || h.kind !== 'ingot') return say('Нужен материал в руке.', 'error');
  if (!mc.makes.includes(type) || !typeOpen(type)) return say('Этот станок такое не делает.', 'error');
  if (m.job) return say('Станок занят.', 'error');
  S.hand.pop(); handView();
  const params = Object.assign(defaultParams(type, mc.scale), p || {});
  const dur = machineTime(type, params, mc.scale), q = GRADES[h.gi].q;
  m.job = { type, p: params, mat: h.mat, gi: h.gi, q, t: 0, dur, name: partName(type, params, mc.scale), snd: loop(m.kind) };
  m.work.material = matFor(h.mat, q); m.work.visible = true;
  sfx('click'); mark('mach_' + mid, 'goal'); S.panel = null; if (!TEST) hideMachinePanel();
  say(`${mc.name}: ${lc(m.job.name)} из ${MATS[h.mat].in}, Q${q}. Около ${dur} с. Пока станок работает, руки свободны.`);
}
function machinesTick(dt) {
  for (const id in machines) {
    const m = machines[id], j = m.job; if (!j) continue;
    j.t += dt; m.spin.rotation[m.kind === 'mill' ? 'y' : 'x'] += dt * (m.kind === 'wind' ? 9 : 30);
    if (m.kind === 'mill') m.work.position.x = Math.sin(S.clock * 1.3) * .2;
    if (m.kind === 'lathe' && !TEST && rand() < dt * 12) spark(m.g.localToWorld(new T.Vector3(id.endsWith('_s') ? .1 : .3, id.endsWith('_s') ? 1.25 : 1.45, .05)), 1, 0xffc070, true);
    m.lamp.material = (S.clock * 2 % 1) < .5 ? M.lampO : M.black;
    if (Math.floor(j.t * 4) !== Math.floor((j.t - dt) * 4)) mark('mach_' + id);
    if (j.t >= j.dur) {
      j.snd.stop(); m.job = null; m.lamp.material = M.lampO; m.work.visible = m.kind !== 'wind';
      const pt = makePart(j.type, j.p, j.mat, j.gi, MACHINES[id].scale); putOnMachine(m, pt); sfx('ok');
      flag('made_' + j.type); if (pt.scale === 'ship') flag('made_ship_' + j.type);
      mark('mach_' + id, 'goal');
      if (Math.hypot(P.x - m.g.position.x, P.z - m.g.position.z) < 9) say(`${MACHINES[id].name}: ${lc(pt.name)} готово, на лотке.`);
    }
  }
}
function putOnMachine(m, pt) {
  const i = m.out.length; m.out.push(pt); pt.where = m.id;
  const pos = m.trayPos(i); pt.mesh.rotation.set(0, Math.PI / 2, 0); pt.mesh.scale.setScalar(1); scene.add(pt.mesh); restOn(pt.mesh, pos.x, pos.y, pos.z);
  pt.hit = new T.Mesh(new T.BoxGeometry(1, 1, 1), HIDE); scene.add(pt.hit); pickable(pt.hit, 'mpart:' + pt.uid, 2);
  const s = sizeOf(pt.mesh); pt.hit.scale.set(Math.max(s.x, .25), Math.max(s.y, .2), Math.max(s.z, .25)); pt.hit.position.copy(pt.mesh.position);
  S.loose[pt.uid] = pt; mark('mach_' + m.id);
}
function offMachine(pt) {
  const m = machines[pt.where]; if (m) { m.out.splice(m.out.indexOf(pt), 1); m.out.forEach((q, i) => { const pos = m.trayPos(i); restOn(q.mesh, pos.x, pos.y, pos.z); q.hit.position.copy(q.mesh.position); }); mark('mach_' + m.id); }
  scene.remove(pt.mesh); if (pt.hit) { scene.remove(pt.hit); unpick(pt.hit); pt.hit = null; } delete S.loose[pt.uid]; pt.where = null;
}
function takeMachinePart(uid) {
  const pt = S.loose[uid]; if (!pt) return;
  if (pt.kg > HEAVY_KG) {
    if (craneBusy()) return say('Таль занята: дождись, пока она закончит.', 'error');
      const src = pt.mesh.position.clone(); offMachine(pt); craneToBuffer(pt, src);
    return say(`${pt.name}: ${pt.kg} кг. Руками до 25 кг, дальше таль: несёт на стеллаж стапеля у стапеля.`);
  }
  if (!canCarry(pt.kg)) return;
  offMachine(pt); handPush({ kind: 'part', part: pt }); sfx('pick');
  say(`${partLine(pt)}, ${fmt(pt.kg, 2)} кг. Неси на ${pt.scale === 'hand' ? 'малый верстак' : 'стапель'}.`);
}

// ---------- the hoist ----------
function craneBusy() { return !!(crane.anim && crane.anim.length) || !!crane.load; }
function craneGrab(pt) { crane.load = pt; const mm = pt.mesh; mm.position.set(0, 0, 0); mm.rotation.set(0, Math.PI / 2, 0); craneLoad.add(mm); const s = sizeOf(mm); mm.position.y = -s.y / 2 - .05; sfx('heavy'); }
function craneToBuffer(pt, src) {
  // the hoist lowers the new part straight into its place on the rack (or the bay), worked out before it moves
  S.tray.ship.push(pt); pt.reserved = true; const dst = layoutShip({ dry: true }).get(pt) || new T.Vector3(CR.x, .5, 2); S.tray.ship.splice(S.tray.ship.indexOf(pt), 1);
  crane.anim = [
    { x: src.x, z: src.z, y: 4.6 }, { x: src.x, z: src.z, y: src.y + .6, then: () => craneGrab(pt) },
    { x: src.x, z: src.z, y: 4.2 }, { x: dst.x, z: dst.z, y: 3.4 },
    { x: dst.x, z: dst.z, y: dst.y + .9, then: () => { craneLoad.remove(pt.mesh); crane.load = null; pt.reserved = false; scene.add(pt.mesh); pt.mesh.position.copy(dst); trayAdd('ship', pt); sfx('thud'); mark('goal'); } },
    { x: dst.x, z: dst.z, y: 4.4 },
  ];
  mark('goal');
}
function craneToRack(pt) {
  pt.mesh.updateMatrixWorld(true); const src = pt.mesh.getWorldPosition(new T.Vector3()); scene.attach(pt.mesh);
  S.tray.ship.push(pt); pt.reserved = true; const dst = layoutShip({ dry: true }).get(pt) || new T.Vector3(CR.x, .5, 2); S.tray.ship.splice(S.tray.ship.indexOf(pt), 1);
  crane.anim = [{ x: src.x, z: src.z, y: 4.4 }, { x: src.x, z: src.z, y: src.y + .6, then: () => { scene.remove(pt.mesh); craneGrab(pt); } }, { x: src.x, z: src.z, y: 4.2 }, { x: dst.x, z: dst.z, y: 3.4 },
    { x: dst.x, z: dst.z, y: dst.y + .9, then: () => { craneLoad.remove(pt.mesh); crane.load = null; pt.reserved = false; scene.add(pt.mesh); pt.mesh.position.copy(dst); trayAdd('ship', pt); sfx('thud'); } }, { x: dst.x, z: dst.z, y: 4.4 }];
  mark('goal');
}
function craneTick(dt) {
  if (crane.anim && crane.anim.length) {
    const w = crane.anim[0], dx = w.x - crane.hx, dz = w.z - crane.hz, dy = w.y - crane.hy, d = Math.hypot(dx, dz, dy), st = dt * 2.6;
    if (!crane.snd) crane.snd = loop('hoist');
    if (d <= st) { crane.hx = w.x; crane.hz = w.z; crane.hy = w.y; crane.anim.shift(); if (w.then) w.then(); if (!crane.anim.length) { crane.snd.stop(); crane.snd = null; } }
    else { crane.hx += dx / d * st; crane.hz += dz / d * st; crane.hy += dy / d * st; }
  }
  craneBridge.position.x = crane.hx; craneTrolley.position.set(crane.hx, 5.3, crane.hz);
  const cl = 5.15 - crane.hy; craneCable.scale.y = Math.max(.01, cl); craneCable.position.set(crane.hx, 5.15 - cl / 2, crane.hz); craneHook.position.set(crane.hx, crane.hy, crane.hz);
  pendant.position.set(crane.hx + .3, 4.2, crane.hz); pendantBox.position.set(crane.hx + .3, 3.25, crane.hz);
}

// ---------- benches: the build on the vise or the cradle ----------
const benchPick = [];
function bpick(o, id, pri) { o.traverse(c => { if (c.isMesh) { c.userData.pick = id; c.userData.pri = pri; benchPick.push(c); } }); return o; }
function bunpick(o) { o.traverse(c => { const i = benchPick.indexOf(c); if (i >= 0) benchPick.splice(i, 1); }); }
function newBuild(scale) {
  const w = { scale, housing: null, parts: {}, cables: [], logic: { mode: 1, cut: 0, auto: false }, group: new T.Group(), item: null, rings: {}, anim: [] };
  (scale === 'hand' ? benchSmall : benchMed).add(w.group); return w;
}
S.wpn = { hand: newBuild('hand'), ship: newBuild('ship') };
const U = sc => SC[sc].u;
// The hand scale has no mat any more: parts lie on the rack, a row per role in install order, 2–3 a row; the rest go
// to the variants drawer under the desk (ТЗ v4, 4.4). The ship scale keeps v3's buffer table at the cradle.
const ROW_OF = { housing: 'frame', barrel: 'barrel', emitter: 'barrel', rails: 'barrel', action: 'action', feed: 'feed', power: 'power', cap: 'power', cooler: 'cool', logic: 'logic', optic: 'optic', stock: 'stock', brake: 'muzzle', coil: 'muzzle', lens: 'muzzle', shroud: 'shroud' };
const roleOf = pt => ROW_OF[pt.std ? STD[pt.std].slot : pt.type] || 'shroud';
const ROW_SHOW = 3, ROW_GAP = .012;
function trayAdd(sc, pt) {
  const t = S.tray[sc];   // v4.3: no cap at the cradle either: what does not fit a rack row lies on the bay pallet
  t.push(pt); pt.where = 'tray'; pt.mesh.scale.setScalar(1); layoutTray(sc); mark('bench', 'goal'); return true;
}
function trayRemove(pt) { const t = S.tray[pt.scale], i = t.indexOf(pt); if (i >= 0) t.splice(i, 1); bunpick(pt.mesh); if (pt.scale === 'ship' && pt.mesh.parent) pt.mesh.parent.remove(pt.mesh); pt.drawer = false; pt.held = false; layoutTray(pt.scale); pt.where = null; }
// the part's own box, in its mesh's space (no parent transform)
function localBox(o) { const b = new T.Box3(), q = new T.Box3(), m = new T.Matrix4(); o.updateMatrix(); const inv = o.matrix.clone().invert(); o.updateMatrixWorld(true); const iw = o.matrixWorld.clone().invert();
  o.traverse(c => { if (c.isMesh && c.geometry && !(c.userData && (c.userData.tag || c.userData.ring))) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); m.multiplyMatrices(iw, c.matrixWorld); q.copy(c.geometry.boundingBox).applyMatrix4(m); b.union(q); } }); return b; }
// lie a part along the row: longest side along the row, thinnest side up (a magazine on its flat, a frame on its side)
function lieFlat(pt) {
  const m = pt.mesh; m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); const b = localBox(m), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
  const ax = [[0, sz.x], [1, sz.y], [2, sz.z]].sort((a, b) => b[1] - a[1]), E = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
  const L = E[ax[0][0]], Mi = E[ax[1][0]], Th = E[ax[2][0]], R = new T.Matrix4().set(L.x, L.y, L.z, 0, Th.x, Th.y, Th.z, 0, Mi.x, Mi.y, Mi.z, 0, 0, 0, 0, 1);
  if (R.determinant() < 0) R.set(L.x, L.y, L.z, 0, Th.x, Th.y, Th.z, 0, -Mi.x, -Mi.y, -Mi.z, 0, 0, 0, 0, 1);
  m.quaternion.setFromRotationMatrix(R); const rc = c.clone().applyMatrix4(R);
  pt._lie = { len: ax[0][1], th: ax[2][1], dep: ax[1][1], rc };
}
// ---------- flights: nothing teleports (ТЗ 4.2, принцип 3) ----------
// Every move of a part runs along a visible arc in 0.3–0.8 s: rack to socket, socket to rack, hands to rack, a row to
// the drawer. The move is worked in world space each frame, so a parent that turns (the swivel vise) carries the target.
// Each finished move goes to S.moveLog with its duration; the test asserts none is shorter than 0.3 s.
S.flights = []; S.moveLog = [];
const _fw = new T.Vector3(), _fp = new T.Quaternion();
function rooted(o) { for (let x = o; x; x = x.parent) if (x === scene) return true; return false; }
function handPoint() { camera.updateMatrixWorld(true); return camera.localToWorld(new T.Vector3(.16, -.2, -.42)); }
function flyPart(pt, parent, p1, q1, s1, o = {}) {
  const m = pt.mesh, list = o.list || S.flights;
  // a new move of a part already on its way replaces that move, and keeps what was to happen when it arrived
  for (const L of [S.flights, S.wpn.hand.anim]) { const i = L.findIndex(f => f.fly && f.pt === pt); if (i >= 0) { if (L[i].done && !o.done) o = Object.assign({}, o, { done: L[i].done }); L.splice(i, 1); } }
  let w0, q0, s0; if (rooted(m)) { m.updateMatrixWorld(true); w0 = m.getWorldPosition(new T.Vector3()); q0 = m.getWorldQuaternion(new T.Quaternion()); s0 = m.getWorldScale(new T.Vector3()).x; } else { w0 = o.from || handPoint(); q0 = camera.getWorldQuaternion(new T.Quaternion()); s0 = s1; }
  if (m.parent !== parent) parent.add(m);
  parent.updateMatrixWorld(true); const wT = parent.localToWorld(p1.clone()), d = w0.distanceTo(wT);
  const dur = o.dur || clamp(.3 + d * .45, .3, .8), f = { fly: 1, pt, parent, w0, q0, s0, p1: p1.clone(), q1: q1.clone(), s1, t: -(o.delay || 0), dur, arc: o.arc === undefined ? Math.min(.12, .03 + d * .12) : o.arc, done: o.done, kind: o.kind || '' };
  list.push(f); stepFlight(f, 0); return f;
}
function stepFlight(f, dt) {
  f.t += dt; const m = f.pt.mesh, P = f.parent; P.updateMatrixWorld(true);
  const k = ease(clamp(f.t / f.dur, 0, 1)), wT = P.localToWorld(_fw.copy(f.p1)); P.getWorldQuaternion(_fp);
  const qT = _fp.clone().multiply(f.q1), pos = f.w0.clone().lerp(wT, k); pos.y += f.arc * Math.sin(Math.PI * k);
  const q = f.q0.clone().slerp(qT, k); m.position.copy(P.worldToLocal(pos)); m.quaternion.copy(_fp.invert().multiply(q)); m.scale.setScalar(lerp(f.s0, f.s1, k));
  if (f.t >= f.dur) { m.position.copy(f.p1); m.quaternion.copy(f.q1); m.scale.setScalar(f.s1); S.moveLog.push({ uid: f.pt.uid, dur: +f.dur.toFixed(3), kind: f.kind }); if (f.done) f.done(); return true; }
  return false;
}
function flightsTick(dt) { for (let i = S.flights.length - 1; i >= 0; i--) if (stepFlight(S.flights[i], dt)) S.flights.splice(i, 1); }
// lay a part at a local pose of a parent: by flight if it is somewhere else now, at once if it was nowhere (a fresh part)
function placeAt(pt, parent, p1, q1, s1, o = {}) {
  const m = pt.mesh, was = rooted(m) || o.fromHands;
  if (!was) { if (m.parent !== parent) parent.add(m); m.position.copy(p1); m.quaternion.copy(q1); m.scale.setScalar(s1); if (o.done) o.done(); return; }
  const go = S.flights.find(f => f.pt === pt);
  if (!go && m.parent === parent && m.position.distanceTo(p1) < .004) { m.quaternion.copy(q1); m.scale.setScalar(s1); if (o.done) o.done(); return; }
  if (go && go.parent === parent && go.p1.distanceTo(p1) < .004) { if (o.done) go.done = o.done; return; }   // already on its way there
  flyPart(pt, parent, p1, q1, s1, o);
}
function layoutTray(sc, o = {}) {
  if (sc === 'ship') return layoutShip(o);
  const byRow = {}; for (const pt of S.tray.hand) { if (pt === S.grab || pt.held) continue; (byRow[roleOf(pt)] = byRow[roleOf(pt)] || []).push(pt); }
  let dn = 0;
  for (const row of BENCH.rows) {
    const list = byRow[row.role] || []; let x = -RACK.w / 2 + .13; row.items = [];
    for (const pt of list) {
      const keepQ = pt.mesh.quaternion.clone(), keepP = pt.mesh.position.clone(), keepS = pt.mesh.scale.x; lieFlat(pt); const q1 = pt.mesh.quaternion.clone();
      pt.mesh.quaternion.copy(keepQ); pt.mesh.position.copy(keepP); pt.mesh.scale.setScalar(keepS);
      const L = pt._lie, fits = row.items.length < ROW_SHOW && x + L.len <= RACK.w / 2 - .01 && L.dep <= row.d + .03, done = pt._onRack; pt._onRack = null;
      bunpick(pt.mesh);
      if (fits) { placeAt(pt, row.g, new T.Vector3(x + L.len / 2 - L.rc.x, L.th / 2 - L.rc.y + .001, -L.rc.z - .004), q1, 1, { fromHands: o.fromHands && o.fromHands.has(pt), kind: 'rack', done }); x += L.len + ROW_GAP; row.items.push(pt); pt.drawer = false; }
      else drawerPut(pt, dn++, q1, Object.assign({}, o, { done }));
      if (!pt.drawer || BENCH.drawerOpen) bpick(pt.mesh, 'tray:' + pt.uid, 2);
    }
  }
  BENCH.drawerN = dn; mark('bench'); if (BENCH.drawer) BENCH.drawer.userData.open = !!BENCH.drawerOpen; rackLights();
}
// the cradle's rack (v4.3): the same rules at ship scale: a row per group of roles, parts on their side along the row with
// a gap, up to four a row; what does not fit lies on the bay pallet at the rack's end. With `dry` it only says where each
// part would go (the hoist uses it to lower a new part straight into its place).
function layoutShip(o = {}) {
  const byRow = {}, out = new Map(); for (const pt of S.tray.ship) { if (pt === S.grab || pt.held || (pt.reserved && !o.dry)) continue; const r = ROW_OF_S[roleOf(pt)] || 'top'; (byRow[r] = byRow[r] || []).push(pt); }
  let bn = 0;
  for (const row of CRB.rows) {
    let x = -RACK_S.w / 2 + .9; if (!o.dry) row.items = [];
    for (const pt of byRow[row.role] || []) {
      const keepQ = pt.mesh.quaternion.clone(), keepP = pt.mesh.position.clone(), keepS = pt.mesh.scale.x; lieFlat(pt); const q1 = pt.mesh.quaternion.clone(); pt.mesh.quaternion.copy(keepQ); pt.mesh.position.copy(keepP); pt.mesh.scale.setScalar(keepS);
      const L = pt._lie, fits = (o.dry ? 0 : row.items.length) < 4 && x + L.len <= RACK_S.w / 2 - .05 && L.dep <= row.d + .05;
      let parent, p1; if (fits) { parent = row.g; p1 = new T.Vector3(x + L.len / 2 - L.rc.x, L.th / 2 - L.rc.y + .002, -L.rc.z); x += L.len + .08; if (!o.dry) row.items.push(pt); pt.drawer = false; }
      else { parent = CRB.bay; p1 = new T.Vector3(-.45 + (bn % 3) * .45 - L.rc.x, .1 + L.th / 2 - L.rc.y, -.6 + Math.floor(bn / 3) * .4 - L.rc.z); bn++; pt.drawer = true; }
      if (o.dry) { parent.updateMatrixWorld(true); out.set(pt, parent.localToWorld(p1.clone())); continue; }
      const done = pt._onRack; pt._onRack = null; bunpick(pt.mesh); placeAt(pt, parent, p1, q1, 1, { kind: 'rack', done }); bpick(pt.mesh, 'tray:' + pt.uid, 2);
    }
  }
  if (!o.dry) mark('bench'); return out;
}
// the variants drawer: parts that do not fit their row lie in it on a grid, one layer, never on top of each other
function drawerPut(pt, n, q1, o = {}) {
  const d = BENCH.drawer; pt.drawer = true;
  const L = pt._lie, col = n % 4, rw = Math.floor(n / 4), sc = Math.min(1, .17 / Math.max(L.len, .01));
  placeAt(pt, d, new T.Vector3(-.29 + col * .19, .082 + (L.th * sc) / 2, -.06 - (rw % 4) * .11), q1 || pt.mesh.quaternion, sc, { fromHands: o.fromHands && o.fromHands.has(pt), kind: 'drawer', done: o.done });
}

// put whatever of this scale is in the hands onto the bench tray
function unloadHands(sc) {
  let n = 0, left = [];
  const fresh = new Set(S.hand.filter(h => h.kind === 'part' && h.part.scale === sc).map(h => h.part));
  for (const h of S.hand) { if (h.kind === 'part' && h.part.scale === sc && true) { S.tray[sc].push(h.part); h.part.where = 'tray'; n++; } else left.push(h); }
  S.hand = left; handView(); if (n) { if (sc === 'hand') { for (const pt of fresh) if (pt.mesh.parent) pt.mesh.parent.remove(pt.mesh); layoutTray('hand', { fromHands: fresh }); } else layoutTray(sc); mark('bench', 'goal'); } return n;
}
function benchAct(sc) {
  if (sc === 'ship' && onStand()) return say('Орудие в створе, на стенде. В посту испытаний — «НА СТАПЕЛЬ».');
  if (sc === 'ship' && !shipOpen()) return say('Стапель для корабельных орудий: откроется восьмым уроком курса.', 'error');
  const it = handWeapon();
  if (it) {
    if (it.scale !== sc) return say('Это оружие другого масштаба.', 'error');
    const w = S.wpn[sc]; if (w.housing) return say('Тиски заняты: сними текущую сборку или сдай её детали.', 'error');
    S.hand.pop(); handView(); mountItem(it);
  }
  const wrong = S.hand.filter(h => h.kind === 'part' && h.part.scale !== sc).length;
  const n = unloadHands(sc);
  if (n) { sfx('clack'); say(`${n === 1 ? 'Деталь' : n + ' детали'} на ${sc === 'hand' ? 'коврике' : 'стеллаж стапеляе'}.${wrong ? ' Детали другого масштаба остались в руках.' : ''}`); }
  enterBench(sc);
}
function bufferAct() {
  if (!shipOpen()) return say('Стеллаж стапеля для деталей стапеля: откроется восьмым уроком.', 'error');
  const n = unloadHands('ship'); if (n) { sfx('heavy'); say(`${n === 1 ? 'Деталь' : n + ' детали'} на стеллаж стапеляе. Нажми на стапель, чтобы собирать.`); } else say('Стеллаж стапеля: сюда таль кладёт тяжёлые детали стапеля, сюда же кладутся лёгкие из рук.');
}
// ---------- bench mode: the camera goes to the work, the cursor is free ----------
const BV = { yaw: 0, pitch: .42, dist: .6, swivel: 0, target: new T.Vector3(), saved: null, zoom: 1, fit: null, fitT: 0, off: 0, hy: 0, hp: 0, zk: 1 };
// The camera frames the weapon itself, not the vise: the box of the housing and its parts, fitted into the part of the
// screen that panels leave free (critique ПВ-024 §4.2: the pistol filled 9% of the frame, the vise and the shop the rest).
function weaponBox(w) {
  const b = new T.Box3(); if (!w.housing) return b; w.group.updateMatrixWorld(true);
  b.expandByObject(w.housing.mesh); for (const k in w.parts) b.expandByObject(w.parts[k].mesh); return b;
}
// v4 fix (Alex, 18 Dec: «камера прыгает направо, винт теряется из фокуса»): the frame no longer follows panels that come
// and go. The lens opened over a hovered screw, the free zone shrank, the camera re-centred and slid the screw out from
// under the cursor, the lens closed, the camera slid back. The zone is now the canvas less the fixed bottom reserve
// of the bench; nothing that appears on hover can move the frame.
function freeZone() {
  const st = TEST ? null : $('stage'); const W = st ? st.clientWidth : 1600, Hh = st ? st.clientHeight : 900;
  if (!(W > 10) || !(Hh > 10)) return { W: 1600, H: 900, x0: 0, x1: 1600, y0: 0, y1: 844 };
  return { W, H: Hh, x0: 0, x1: W, y0: 0, y1: Hh - BENCH_RESERVE() };
}
function freeZones() { return [freeZone()]; }
const BENCH_RESERVE = () => 56;   // v4.1: the bench's readout lives on its screens; only the message line keeps the bottom strip
function H_ZONE_BOTTOM(Hh) { return Hh - 56; } // the say line lives in the bottom strip
const fitCam = new T.PerspectiveCamera(62, 16 / 9, .01, 100);
// distance at which the box spans `fw` of the screen width or `fh` of its height, whichever comes first
function fitDistance(b, dir, fw, fh, aspect, fov) {
  const c = new T.Vector3(); b.getCenter(c); fitCam.fov = fov || camera.fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
  let d = Math.max(.15, b.getSize(new T.Vector3()).length() * 1.2);
  for (let it = 0; it < 3; it++) {
    fitCam.position.copy(c).addScaledVector(dir, d); fitCam.lookAt(c); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const v = new T.Vector3();
    for (const X of [b.min.x, b.max.x]) for (const Y of [b.min.y, b.max.y]) for (const Z of [b.min.z, b.max.z]) { v.set(X, Y, Z).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const sw = (x1 - x0) / 2, sh = (y1 - y0) / 2; d *= Math.max(sw / fw, sh / fh);
  }
  return { d, c };
}
// The frame is fitted to what is drawn, not to a box: points sampled from the visible meshes of the weapon (socket rings,
// tags, sprites and hidden helpers left out). A box's corners project far outside a long, thin weapon seen at an angle,
// so the box said 32% of the frame where the pixels said 13% (acceptance of v3, 17 Dec).
const _wp = new T.Vector3();
function drawn(c) { const m = c.material; return c.isMesh && c.geometry && c.geometry.attributes && c.geometry.attributes.position && !(c.userData && (c.userData.tag || c.userData.ring)) && !(m && !Array.isArray(m) && (m.visible === false || m.transparent || m.depthTest === false)); }   // socket rings and ghosts are see-through: they are hints, not the weapon
function weaponPts(w, root) {
  const out = []; const roots = root ? [root] : w.housing ? [w.housing.mesh, ...Object.values(w.parts).map(p => p.mesh)] : [];
  for (const r of roots) { r.updateMatrixWorld(true); r.traverse(c => {
    if (!drawn(c)) return; for (let o = c; o && o !== r.parent; o = o.parent) if (!o.visible || o.userData.ring || o.userData.tag) return;
    const pa = c.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 160));
    for (let i = 0; i < pa.count; i += step) out.push(_wp.fromBufferAttribute(pa, i).applyMatrix4(c.matrixWorld).clone());
  }); }
  // the grip clamped in the vise jaws does not show in the frame, so it must not widen the fit
  if (!root && w.scale === 'hand') { const jb = new T.Box3().setFromObject(jawL).union(new T.Box3().setFromObject(jawR)).expandByScalar(.004); return out.filter(v => !jb.containsPoint(v)); }
  return out;
}
// distance and aim point at which the drawn points span `fw` of the screen width or `fh` of its height, whichever comes
// first, with the rectangle of the points (not the box centre) in the middle of the view
function fitPoints(pts, dir, fw, fh, aspect, fov) {
  if (!pts.length) return null;
  const c = new T.Vector3(); for (const v of pts) c.add(v); c.multiplyScalar(1 / pts.length);
  fitCam.fov = fov || camera.fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
  let r = 0; for (const v of pts) r = Math.max(r, v.distanceTo(c)); let d = Math.max(.15, r * 2.4);
  const v = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(); let a = 0;
  for (let it = 0; it < 5; it++) {
    fitCam.position.copy(c).addScaledVector(dir, d); fitCam.lookAt(c); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { v.copy(p).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const th = Math.tan(fitCam.fov * Math.PI / 360); right.setFromMatrixColumn(fitCam.matrixWorld, 0); up.setFromMatrixColumn(fitCam.matrixWorld, 1);
    c.addScaledVector(right, (x0 + x1) / 2 * d * th * aspect).addScaledVector(up, (y0 + y1) / 2 * d * th);
    const k = Math.max((x1 - x0) / 2 / fw, (y1 - y0) / 2 / fh); d *= k; a = (x1 - x0) * (y1 - y0) / 4 / (k * k);
  }
  return { d, c, a };
}
function camDir() { return new T.Vector3(Math.sin(BV.yaw) * Math.cos(BV.pitch), Math.sin(BV.pitch), Math.cos(BV.yaw) * Math.cos(BV.pitch)); }
// The bench looks through a longer lens than the walking camera (34° instead of 62°), the way product and inspect
// shots do: from further back the near end of a long gun no longer swells and the far end no longer shrinks.
// the small bench looks through a long lens; the cradle, nine metres of console in a twenty-four metre shop, through a wider
// one, or the camera would stand behind the front wall (v4.3)
const BENCH_FOV_HAND = 34, BENCH_FOV_SHIP = 55;
function benchFov() { return S.mode === 'ship' ? BENCH_FOV_SHIP : BENCH_FOV_HAND; }
// v4: at the small bench the frame holds the weapon and the whole half-console around it, the stand on the left and
// the rack on the right (ТЗ 4.1 and 4.4: weapon and rack seen together for every size of weapon); Z or the wheel
// still closes in on the weapon alone, the way v3 framed it.
function benchFit(now) {
  const sc = S.mode, w = S.wpn[sc], own = weaponPts(w), whole = !LOOK.explode;
  const pts = whole ? own.concat(sc === 'hand' ? benchFramePts() : cradleFramePts(), sc === 'hand' ? [new T.Vector3(VISE.x, VISE.y, VISE.z)] : [new T.Vector3(CR.x, 1.4, CR.z)]) : own;
  if (!pts.length) { BV.fit = null; return; }
  let z = null, f = null;
  // an exploded view leaves room on each side only for the numbered tags beside the parts (about 84 px: at 72 the pistol spread sat at 68–73% of the frame depending on dust and shadow noise in the pixel mask), so the
  // camera comes as close as the spread allows (second acceptance: the camera stood too far back on the spread)
  const ex = LOOK.explode || LOOK.xT > .01, padPx = 84;
  for (const q of freeZones()) { const zw = q.x1 - q.x0, zh = q.y1 - q.y0, mw = ex ? Math.max(.5, 1 - 2 * padPx / zw) : whole ? .95 : .99, mh = ex ? Math.max(.5, 1 - 2 * padPx / zh) : whole ? .9 : .92;
    const g = fitPoints(pts, camDir(), zw / q.W * mw, zh / q.H * mh, q.W / q.H, benchFov()); if (g && (!f || g.d < f.d * .97)) { f = g; z = q; } }
  if (!f) { BV.fit = null; return; }
  BV.fit = { d: f.d, c: f.c, off: ((z.x0 + z.x1) / 2 - z.W / 2), offY: ((z.y0 + z.y1) / 2 - z.H / 2), W: z.W, H: z.H, z };
  if (now) { BV.target.copy(f.c); BV.dist = f.d * BV.zoom; }
  return f.a;
}
function benchCenter(sc) {
  if (BV.fit) return BV.fit.c;
  const w = S.wpn[sc]; const c = new T.Vector3();
  if (sc === 'hand') { c.set(VISE.x, VISE.y + .02, VISE.z); if (w.housing) { const H = housingDef('hand', w.housing.p.size); c.x += H.so.barrel[2] * .3; } }
  else c.set(CR.x, 1.9, CR.z);
  return c;
}
// the exploded view is seen almost square from the side (pitch 0.12), like a parts sheet: gaps along the barrel,
// up to the scope and down to the magazine show at their true length. A higher camera (0.38, 0.55 were tried) lays each
// part's depth over the gap below it and ate the vertical gaps in the frame (third acceptance); the bench lamp
// (its head sat dark behind the top parts, its pole crossed the barrel) slides aside out of the frame (lookTick). A three-quarter view (second acceptance)
// foreshortened the muzzle brake gap to a few pixels.
const yawKeyOf = w => w.housing ? Object.keys(w.parts).length + ':' + w.housing.p.size + (LOOK.explode ? ':x' : '') : '';
function pickYaw(now) {
  const w = S.wpn[S.mode]; if (!w) return; BV.yawKey = yawKeyOf(w);
  const keep = BV.yaw; let best = 0, by = 0;
  for (const yw of LOOK.explode || S.mode === 'hand' || S.mode === 'ship' ? [0] : S.mode === 'ship' ? [0, .25, -.25, .4, -.4, .55, -.55, .75, -.75] : [0, .25, -.25, .4, -.4, .55, -.55]) { BV.yaw = yw; const a = benchFit(false) || 0; if (a > best * (yw ? 1.06 : 1)) { best = a; by = yw; } }
  BV.yawT = by; BV.yaw = now ? by : keep; BV.fit = null;
}
function enterBench(sc) {
  S.mode = sc; S.grab = null; S.cable = null; BV.saved = { x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch };
  const w = S.wpn[sc], size = w.housing ? w.housing.p.size : 1;
  BV.dist = sc === 'hand' ? [.5, .75, 1.05][size - 1] : [5.5, 6.5, 7.5][size - 1]; BV.yaw = 0; BV.pitch = sc === 'hand' ? .34 : .46; BV.zoom = 1;
  showRings(); mark('bench', 'goal', 'course');
  // the mouse stays with the view at the bench too (tactile slice): the head looks around the vise, Tab gives a hand cursor
  // v4 (Alex): the bench opens with the free cursor; the right button turns the head
  BV.hy = 0; BV.hp = 0; BV.zk = 1; BV.zw = 1; WORK.on = true; WORK.rmb = false; mouse.x = AIM.x; mouse.y = AIM.y;
  if (!TEST) { $('stage').classList.add('atbench'); $('stage').classList.toggle('work', locked); }
  // a long thin gun seen square from the side is a line across the screen: a three-quarter view, the way a gunsmith
  // or an inspect screen shows a rifle, fills more of the frame. Turn only when it gains at least 6% of area.
  BV.yawUser = false; BV.pitch0 = undefined; pickYaw(true); BV.fit = null; BV.target.set(0, 0, 0); benchFit(true); BV.fitT = 0;
  flag('bench_' + sc);
}
function exitBench() {
  if (!S.mode) return; const sc = S.mode;
  if (S.grab) { layoutTray(sc); S.grab = null; }
  hoverChain(null); HI.row = null;
  S.mode = null; S.cable = null; S.hold = null; hideRings(S.wpn[sc]); driverHome(); if (LOOK.explode || LOOK.xT) { LOOK.explode = 0; LOOK.xT = 0; lookCollapse(S.wpn[sc]); }
  if (BV.saved) { P.x = BV.saved.x; P.z = BV.saved.z; P.yaw = BV.saved.yaw; P.pitch = BV.saved.pitch; }
  BV.hy = 0; BV.hp = 0; BV.zk = 1; BV.zw = 1; WORK.on = false; WORK.rmb = false; ZH.held = false; if (!TEST) $('stage').classList.remove('work');
  if (!TEST) { $('stage').classList.remove('atbench'); $('stage').classList.remove('work'); }
  BV.fit = null; BV.off = 0; if (camera.view) camera.clearViewOffset(); camera.fov = 62; camera.updateProjectionMatrix();
  mark('bench', 'goal');
}
// frame-rate independent smoothing: half the way every `hl` seconds
const ease2 = (dt, hl) => 1 - Math.pow(2, -dt / hl);
function benchCamera(dt) {
  const sc = S.mode;
  BV.fitT -= dt; if (BV.fitT <= 0) { const w = S.wpn[sc]; if (w && w.housing && !BV.yawUser && BV.yawKey !== yawKeyOf(w)) pickYaw(false); benchFit(false); BV.fitT = .25; }
  if (BV.yawT !== undefined) BV.yaw += (BV.yawT - BV.yaw) * ease2(dt, .2);
  // the parts-sheet pitch for the exploded view; the player's own pitch comes back when the parts are put together
  if (LOOK.explode && !BV.yawUser && BV.pitch0 === undefined) BV.pitch0 = BV.pitch;
  if (BV.pitch0 !== undefined) { const pT = LOOK.explode && !BV.yawUser ? .12 : BV.pitch0; BV.pitch += (pT - BV.pitch) * ease2(dt, .2); if (!LOOK.explode && Math.abs(BV.pitch - pT) < .002) { BV.pitch = pT; BV.pitch0 = undefined; } }
  const c = benchCenter(sc); BV.target.lerp(c, BV.target.lengthSq() ? ease2(dt, .12) : 1);
  const want = BV.fit ? BV.fit.d * BV.zoom : BV.dist * BV.zoom; BV.dist += (want - BV.dist) * ease2(dt, .15);
  const fovT = benchFov() / (BV.zk || 1); if (Math.abs(camera.fov - fovT) > .01) { camera.fov += (fovT - camera.fov) * Math.min(1, ease2(dt, .1) * 1.5); camera.updateProjectionMatrix(); }
  const d = BV.dist, x = BV.target.x + Math.sin(BV.yaw) * Math.cos(BV.pitch) * d, y = BV.target.y + Math.sin(BV.pitch) * d, z = BV.target.z + Math.cos(BV.yaw) * Math.cos(BV.pitch) * d;
  camera.position.set(x, y, z); camera.lookAt(BV.target);
  // the head: the mouse turns the view around the eye within a reach, the crosshair goes over the parts
  if (BV.hy || BV.hp) { camera.rotateY(BV.hy); camera.rotateX(BV.hp); }
  if (S.shake > 0) { const q = S.shake * S.shake * .02 * d, c = S.clock * 31; camera.position.x += (Math.sin(c) + Math.sin(c * 1.73 + 1.3)) * .25 * q; camera.position.y += (Math.sin(c * 1.31 + .7) + Math.sin(c * 2.07 + 2.1)) * .25 * q; }   // trauma², smooth noise (critique §4.8)
  // centre the weapon in the free zone between the panels, not in the middle of the whole window
  if (BV.fit && !TEST) { const f = BV.fit; BV.off += (-f.off - BV.off) * ease2(dt, .12); BV.offY = (BV.offY || 0) + (-f.offY - (BV.offY || 0)) * ease2(dt, .12); camera.setViewOffset(f.W, f.H, BV.off, BV.offY, f.W, f.H); }
  camera.updateMatrixWorld();
  tableTick(sc, dt);
}
// ---------- the turn table (v4.3): the weapon turns about its own middle and never through the console ----------
// Alex: a long weapon passed through the console when it turned. Now a cross slide first brings the weapon's middle over
// the axis (the turn circle is half its length, not the whole length from the grip), the cradle's column lifts the gun
// clear of its pads, and every 3° of the way is checked against the boxes of the console (exact box-box test, SAT).
// Where the weapon would touch, the table does not move: a hard stop with a clunk, as on a machine's travel limit.
const TABLE = { hand: { s: new T.Vector3(), a: 0 }, ship: { s: new T.Vector3(), a: 0 }, step: Math.PI / 12, log: [] };
const tableHead = sc => sc === 'hand' ? viseHead : cradleHead, tableSlide = sc => sc === 'hand' ? viseSlide : cradleSlide;
// a box: centre, three unit axes, three half sizes
function obbOf(m, inv, pad) {
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, mw = inv ? new T.Matrix4().multiplyMatrices(inv, m.matrixWorld) : m.matrixWorld;
  const c = bb.getCenter(new T.Vector3()).applyMatrix4(mw), h = bb.getSize(new T.Vector3()).multiplyScalar(.5), e = mw.elements, ax = [];
  for (let i = 0; i < 3; i++) { const v = new T.Vector3(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]), l = v.length() || 1; ax.push(v.divideScalar(l)); h.setComponent(i, h.getComponent(i) * l + pad); }
  return { c, ax, h: [h.x, h.y, h.z] };
}
// the separating axis test of two boxes (Gottschalk et al. 1996, «OBBTree»): 15 axes; true when they overlap
function obbHit(A, B) {
  const t = new T.Vector3().subVectors(B.c, A.c), R = [], AR = [];
  for (let i = 0; i < 3; i++) { R[i] = []; AR[i] = []; for (let j = 0; j < 3; j++) { R[i][j] = A.ax[i].dot(B.ax[j]); AR[i][j] = Math.abs(R[i][j]) + 1e-6; } }
  const ta = [t.dot(A.ax[0]), t.dot(A.ax[1]), t.dot(A.ax[2])], a = A.h, b = B.h;
  for (let i = 0; i < 3; i++) if (Math.abs(ta[i]) > a[i] + b[0] * AR[i][0] + b[1] * AR[i][1] + b[2] * AR[i][2]) return false;
  for (let j = 0; j < 3; j++) if (Math.abs(ta[0] * R[0][j] + ta[1] * R[1][j] + ta[2] * R[2][j]) > a[0] * AR[0][j] + a[1] * AR[1][j] + a[2] * AR[2][j] + b[j]) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const i1 = (i + 1) % 3, i2 = (i + 2) % 3, j1 = (j + 1) % 3, j2 = (j + 2) % 3;
    if (Math.abs(ta[i2] * R[i1][j] - ta[i1] * R[i2][j]) > a[i1] * AR[i2][j] + a[i2] * AR[i1][j] + b[j1] * AR[i][j2] + b[j2] * AR[i][j1]) return false;
  }
  return true;
}
const TABLE_WORD = () => [[BENCH.backdrop, 'задник'], [BENCH.rack, 'стеллаж деталей'], [BENCH.stand, 'стенд моделей'], [BENCH.stdCab, 'шкаф стандарта'], [BENCH.g, 'консоль верстака'],
  [CRB.backdrop, 'задник стапеля'], [CRB.stand, 'стенд моделей'], [CRB.rack, 'стеллаж стапеля'], [CRB.g, 'консоль стапеля']];
function tableWord(m) { const W = TABLE_WORD(); for (let o = m; o; o = o.parent) for (const [g, w] of W) if (g && o === g) return w; return 'стойку цеха'; }
// what the weapon may not pass through: every visible mesh within reach of the axis, but the weapon, the table itself, the arms
function tableObstacles(sc, R) {
  const head = tableHead(sc), ax = head.getWorldPosition(new T.Vector3()), skip = new Set(), merged = new Set(BATCH.buckets.map(b => b.mesh));
  head.traverse(o => skip.add(o)); for (const a of ARMS.list) a.g.traverse(o => skip.add(o));
  if (sc === 'hand') { skip.add(viseBase); skip.add(visePost); }
  for (const pt of S.tray[sc]) if (pt.held || pt === S.grab) pt.mesh.traverse(o => skip.add(o));
  for (const f of S.flights || []) if (f.pt && f.pt.mesh) f.pt.mesh.traverse(o => skip.add(o));
  scene.updateMatrixWorld(); const out = [], wb = new T.Box3();
  scene.traverse(o => {
    if (!o.isMesh || skip.has(o) || merged.has(o) || !o.geometry || !o.geometry.attributes.position || o.isInstancedMesh) return;
    const mt = o.material; if (!mt || mt.visible === false || (mt.transparent && mt.opacity < .6)) return;
    for (let a = o; a; a = a.parent) if (!a.visible || skip.has(a)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); wb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const sz = wb.getSize(new T.Vector3()); if (Math.max(sz.x, sz.z) > 9 || Math.hypot(Math.max(wb.min.x - ax.x, 0, ax.x - wb.max.x), Math.max(wb.min.z - ax.z, 0, ax.z - wb.max.z)) > R) return;
    out.push({ m: o, B: obbOf(o, null, 0), wb: wb.clone() });
  });
  return out;
}
// the weapon's boxes in the head's frame with the slide taken out: the shape the table carries
function tableShape(sc) {
  const w = S.wpn[sc], head = tableHead(sc), sl = tableSlide(sc); if (!w || !w.housing) return null;
  head.updateMatrixWorld(true); const inv = new T.Matrix4().copy(head.matrixWorld).invert(), pad = sc === 'hand' ? .004 : .02, list = [], bb = new T.Box3();
  w.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || !o.visible || (o.material && o.material.visible === false)) return; const B = obbOf(o, inv, pad); B.c.sub(sl.position);
    B.r = Math.hypot(B.h[0], B.h[1], B.h[2]); if (B.r < .012 * U(sc)) return; list.push(B);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [-1, 1]) bb.expandByPoint(B.c.clone().addScaledVector(B.ax[0], sx * B.h[0]).addScaledVector(B.ax[1], sy * B.h[1]).addScaledVector(B.ax[2], sz * B.h[2])); });
  if (!list.length) return null;
  const mid = bb.getCenter(new T.Vector3()); let R = 0; for (const B of list) R = Math.max(R, Math.hypot(B.c.x - mid.x, B.c.z - mid.z) + Math.hypot(B.h[0], B.h[1], B.h[2]));
  return { list, mid, R, low: bb.min.y, high: bb.max.y };
}
// the first obstacle the shape touches with the table at angle a, the slide at s; null when clear
function tableHit(sc, shape, obs, a, s) {
  const head = tableHead(sc), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), hp = head.getWorldPosition(new T.Vector3());
  const moved = shape.list.map(B => ({ c: B.c.clone().add(s).applyQuaternion(q).add(hp), ax: B.ax.map(v => v.clone().applyQuaternion(q)), h: B.h, r: B.r }));
  for (const o of obs) { const wb = o.wb;
    for (const B of moved) { const c = B.c, r = B.r; if (c.x + r < wb.min.x || c.x - r > wb.max.x || c.y + r < wb.min.y || c.y - r > wb.max.y || c.z + r < wb.min.z || c.z - r > wb.max.z) continue; if (obbHit(B, o.B)) return o.m; } }
  return null;
}
// a planned move from the slide at s0 and angle a0 to s and a1; the order is the plan's: 'together' (the slide follows the
// turn), 'slide' (slide out, then turn), 'turn' (turn, then slide). Returns the first obstacle on the way, or null.
function tablePath(sc, shape, obs, pl) {
  const n = Math.max(2, Math.ceil(Math.abs(pl.a1 - pl.a0) / (Math.PI / 60))), m = 4, seq = [];
  if (pl.mode === 'together') for (let k = 1; k <= n; k++) seq.push([pl.s0.clone().lerp(pl.s, k / n), pl.a0 + (pl.a1 - pl.a0) * k / n]);
  else if (pl.mode === 'slide') { for (let k = 1; k <= m; k++) seq.push([pl.s0.clone().lerp(pl.s, k / m), pl.a0]); for (let k = 1; k <= n; k++) seq.push([pl.s, pl.a0 + (pl.a1 - pl.a0) * k / n]); }
  else { for (let k = 1; k <= n; k++) seq.push([pl.s0, pl.a0 + (pl.a1 - pl.a0) * k / n]); for (let k = 1; k <= m; k++) seq.push([pl.s0.clone().lerp(pl.s, k / m), pl.a1]); }
  for (const [sk, ak] of seq) { const hit = tableHit(sc, shape, obs, ak, sk); if (hit) return hit; }
  return null;
}
// where the slide goes for a turn: the weapon's middle over the axis, the column up by `lift` (ship only)
const tableMid = (shape, lift) => new T.Vector3(-shape.mid.x, lift, -shape.mid.z);
// at rest the slide is home; at the cradle the column holds the gun's lowest point above the carriage plate (10 cm)
// a gun too long for its place slides back toward its middle until it is clear of the door and the stand (S3 with a 4.4 m barrel)
function tableRest(sc, shape, obs, a = 0) {
  const y = sc === 'ship' && shape ? Math.max(0, .12 - shape.low) : 0; if (!shape || sc === 'hand') return new T.Vector3(0, y, 0);   // the vise holds the grip: it never slides at rest
  obs = obs || tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05);
  for (let k = 0; k <= 8; k++) { const s = new T.Vector3(-shape.mid.x * k / 8, y, -shape.mid.z * k / 8); if (!tableHit(sc, shape, obs, a, s)) return s; }
  return new T.Vector3(0, y, 0);
}
function tableLog(e) { TABLE.log.push(e); if (TABLE.log.length > 200) TABLE.log.shift(); }
function swivel(dir) {
  const sc = S.mode; if (!sc) return; const T0 = TABLE[sc], shape = tableShape(sc), head = tableHead(sc), sl = tableSlide(sc);
  // a full circle counts as home: the angles are taken back into one turn so they never pile up
  const TAU = Math.PI * 2; if (Math.abs(BV.swivel) > TAU - 1e-6 && Math.abs(head.rotation.y - BV.swivel) < 1e-3) { BV.swivel -= Math.sign(BV.swivel) * TAU; head.rotation.y = BV.swivel; }
  let a1 = Math.round((BV.swivel + dir * TABLE.step) / TABLE.step) * TABLE.step; const a0 = head.rotation.y, s0 = sl.position.clone(), home = Math.abs(a1 % TAU) < 1e-6;
  if (!shape) { T0.pl = { mode: 'turn', s0, s: new T.Vector3(), a0, a1 }; BV.swivel = a1; sfx('detent'); flag('swivel'); return; }
  const obs = tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05), rest = tableRest(sc, shape, obs, a1), plans = [];
  if (home) plans.push(...['together', 'turn', 'slide'].map(mode => ({ mode, s0, s: rest, a0, a1 })));
  else for (const lift of sc === 'ship' ? [rest.y, rest.y + .15, rest.y + .3, rest.y + .5, rest.y + .8, rest.y + 1.1] : [0]) {
    // the slide goes to the middle, or only as far toward it as this angle needs (a gun longer than the bay), or stays
    const s = tableMid(shape, lift), sr = rest.clone().setY(lift); plans.push({ mode: 'together', s0, s, a0, a1 }, { mode: 'slide', s0, s, a0, a1 }, { mode: 'turn', s0, s: new T.Vector3(s0.x, Math.max(s0.y, lift), s0.z), a0, a1 });
    if (sr.distanceTo(s) > .01) plans.push({ mode: 'together', s0, s: sr, a0, a1 }, { mode: 'slide', s0, s: sr, a0, a1 });
  }
  // the way back is always the way it came: the move that brought the table here, reversed, is tried first
  const h = T0.hist && T0.hist[T0.hist.length - 1];
  if (h && Math.abs(h.a - a1) < 1e-6 && Math.abs(h.to - a0) < 1e-3) plans.unshift({ mode: { together: 'together', slide: 'turn', turn: 'slide' }[h.mode], s0, s: h.s.clone(), a0, a1, back: true });
  let why = null;
  for (const pl of plans) { const hit = tablePath(sc, shape, obs, pl); if (!hit) return tableGo(sc, pl, a1); why = why || hit; }
  // home is always allowed: it is the pose the weapon was put in
  if (home) return tableGo(sc, plans[0], a1, 'forced');
  tableLog({ sc, a: a1, ok: false, why: tableWord(why) }); sfx('stop'); flag('swivel_stop');
  say(`Упор: дальше оружие задело бы ${tableWord(why)}. Длинное поворачивается не на полный круг; обойти его можно взглядом (мышь).`, 'error');
}
function tableGo(sc, pl, a1, note) {
  const T0 = TABLE[sc]; T0.hist = T0.hist || [];
  if (pl.back) T0.hist.pop(); else if (Math.abs(a1 % (Math.PI * 2)) < 1e-6) T0.hist = []; else { T0.hist.push({ a: pl.a0, s: pl.s0.clone(), mode: pl.mode, to: a1 }); if (T0.hist.length > 30) T0.hist.shift(); }
  T0.pl = pl; BV.swivel = a1; sfx('detent'); flag('swivel'); flag('swivel_' + sc); let n = 0; S.wpn[sc].group.traverse(o => { if (o.isMesh) n++; }); T0.n = n;
  tableLog({ sc, a: a1, lift: pl.s.y, mode: pl.mode, ok: true, note });
}
// the table moves the way it was planned; the slide's place follows the turn's progress, so the path is the checked one
function tableTick(sc, dt) {
  const head = tableHead(sc), sl = tableSlide(sc), T0 = TABLE[sc], k = Math.min(1, dt * 10);
  if (!T0.pl) T0.pl = { mode: 'slide', s0: sl.position.clone(), s: sl.position.clone(), a0: head.rotation.y, a1: head.rotation.y };
  const pl = T0.pl;
  const span = pl.a1 - pl.a0, f = () => Math.abs(span) < 1e-9 ? 1 : clamp((head.rotation.y - pl.a0) / span, 0, 1), turn = () => { head.rotation.y = lerp(head.rotation.y, pl.a1, k); if (Math.abs(head.rotation.y - pl.a1) < .002) head.rotation.y = pl.a1; };
  if (pl.mode === 'together') { turn(); sl.position.copy(pl.s0).lerp(pl.s, f()); }
  else if (pl.mode === 'slide') { sl.position.lerp(pl.s, k); if (sl.position.distanceTo(pl.s) < .002 * U(sc)) { sl.position.copy(pl.s); turn(); } }
  else { turn(); if (head.rotation.y === pl.a1) { sl.position.lerp(pl.s, k); if (sl.position.distanceTo(pl.s) < .001) sl.position.copy(pl.s); } }
  if (sc === 'ship') { const y = Math.max(.001, sl.position.y); cradleCol.scale.y = y; cradleCol.visible = y > .01; }
  // a part added while the table is turned can make the weapon reach the console: then the table goes home by itself;
  // at home the column follows the gun's lowest point as parts come and go
  T0.t = (T0.t || 0) - dt; if (T0.t > 0 || head.rotation.y !== pl.a1) return; T0.t = .5;
  let n = 0; S.wpn[sc].group.traverse(o => { if (o.isMesh) n++; }); if (n === T0.n) return; T0.n = n;
  const shape = tableShape(sc), s0 = sl.position.clone(), a0 = head.rotation.y, rest = tableRest(sc, shape, null, Math.round(a0 / (Math.PI * 2)) * Math.PI * 2);
  if (Math.abs(BV.swivel % (Math.PI * 2)) < 1e-6) { if (s0.distanceTo(rest) > .005) T0.pl = { mode: 'slide', s0, s: rest, a0, a1: a0 }; return; }
  if (!shape) return; const obs = tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05);
  if (!tableHit(sc, shape, obs, a0, s0)) return;
  const aH = Math.round(a0 / (Math.PI * 2)) * Math.PI * 2, cand = ['together', 'turn', 'slide'].map(mode => ({ mode, s0, s: rest, a0, a1: aH }));
  T0.pl = cand.find(c => !tablePath(sc, shape, obs, c)) || cand[0]; BV.swivel = aH; T0.hist = []; sfx('detent');
  say('Стол вернулся в ноль: с новой деталью оружие на этом угле задело бы консоль.');
}
// ---------- hovering a chain row lights its parts on the model (critique §4.6, ref. Gunsmith/Teardown highlights) ----------
// one accent, #F08A4B, on the parts and cables of that chain; empty sockets of the chain show as thin outlines
const CHAIN_SOCKS = { mount: null, feed: ['feed', 'action'], power: ['power'], signal: ['logic'], heat: ['cool', 'barrel'] };
const HI = { key: null, sc: null, swaps: [], rings: [], uids: [] };
const hiMat = std({ color: 0x4a3a30, metalness: .6, roughness: .4, emissive: 0xf08a4b, emissiveIntensity: .55 });
const hiCable = std({ color: 0xf08a4b, roughness: .4, metalness: .1, emissive: 0xf08a4b, emissiveIntensity: .6 });
const hiRingMat = new T.MeshBasicMaterial({ color: 0xf08a4b, transparent: true, opacity: .75, depthTest: false });
function chainUids(w, key) {
  const out = new Set(), socks = CHAIN_SOCKS[key];
  for (const k in w.parts) if (!socks || socks.includes(k)) out.add(w.parts[k].uid);
  if (key === 'power' || key === 'signal' || key === 'heat') for (const c of w.cables) if (c.link === key) { out.add(c.a[0]); out.add(c.b[0]); }
  if (key === 'signal' && w.housing) for (const c of w.cables) if (c.a[0] === w.housing.uid || c.b[0] === w.housing.uid) out.add(w.housing.uid);
  return [...out];
}
function hoverChain(key) {
  if (HI.key === key && HI.sc === S.mode) return;
  for (const [m, mat] of HI.swaps) m.material = mat; HI.swaps = [];
  for (const r of HI.rings) { r.parent && r.parent.remove(r); } HI.rings = []; HI.uids = [];
  HI.key = key; HI.sc = S.mode; if (!key || !S.mode) { HI.key = null; return; }
  const w = S.wpn[S.mode]; if (!w.housing) return;
  HI.uids = chainUids(w, key);
  for (const uid of HI.uids) { const pt = partByUid(w, uid); if (!pt || pt === w.housing) continue; pt.mesh.traverse(c => { if (c.isMesh && !c.userData.tag) { HI.swaps.push([c, c.material]); c.material = hiMat; } }); }
  for (const c of w.cables) if (c.link === key && c.mesh) { HI.swaps.push([c.mesh, c.mesh.material]); c.mesh.material = hiCable; }
  const socks = CHAIN_SOCKS[key] || socketsOf(w), u = U(w.scale);
  for (const sock of socks) {
    if (w.parts[sock]) continue; const s = socketPos(w, sock); if (!s) continue;
    const r = new T.Mesh(new T.TorusGeometry(.02 * u, .0012 * u, 6, 32), hiRingMat); r.renderOrder = 6;
    r.position.set(s[0] + s[3] * .008 * u, s[1] + s[4] * .008 * u, s[2] + s[5] * .008 * u); r.lookAt(new T.Vector3(s[3], s[4], s[5]).add(r.position));
    w.group.add(r); HI.rings.push(r);
  }
  sfx('tick', .7);
}
// screen point of a chain's first part, for the callout line from the panel row
function chainScreen() {
  if (!HI.key || !S.mode) return null; const w = S.wpn[S.mode];
  const pt = HI.uids.map(u => partByUid(w, u)).find(p => p && p !== w.housing) || (HI.rings[0] && { mesh: HI.rings[0] });
  if (!pt) return null; const v = pt.mesh.getWorldPosition(new T.Vector3()).project(camera);
  return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, empty: !HI.uids.length };
}
// sockets show as rings when a part in the hand fits them
function ringMesh(w, sock) {
  const u = U(w.scale), s = socketPos(w, sock); if (!s) return null;
  const g = new T.Group(), r = new T.Mesh(new T.TorusGeometry(.016 * u, .0022 * u, 6, 28), new T.MeshBasicMaterial({ color: 0x8fd3e0, transparent: true, opacity: .8, depthTest: false }));
  r.renderOrder = 5; g.add(r); r.visible = w.scale !== 'hand' || BENCH.tier === 'center';   // frontier: the socket answers a click, nothing glows
  const hit = new T.Mesh(new T.SphereGeometry(.03 * u, 8, 6), HIDE); g.add(hit);
  g.position.set(s[0] + s[3] * .01 * u, s[1] + s[4] * .01 * u, s[2] + s[5] * .01 * u); r.lookAt(new T.Vector3(s[3], s[4], s[5]).add(r.position));
  hit.userData.pick = 'sock:' + sock; hit.userData.pri = 4; benchPick.push(hit); g.userData.ring = r; return g;
}
function hideRings(w) { for (const k in w.rings) { bunpick(w.rings[k]); const hit = w.rings[k].children[1]; const i = benchPick.indexOf(hit); if (i >= 0) benchPick.splice(i, 1); w.group.remove(w.rings[k]); } w.rings = {}; }
function showRings() {
  const sc = S.mode; if (!sc) return; const w = S.wpn[sc]; hideRings(w);
  if (!w.housing) return;
  // nothing in hand at the hand bench: every empty socket shows a dim ring to pick, the chosen one a bright one (ТЗ 4.4)
  if (!S.grab) { if (sc !== 'hand') return; for (const sock of socketsOf(w)) { if (w.parts[sock]) continue; const g = ringMesh(w, sock); if (!g) continue; g.userData.ring.material.color.setHex(S.selSock === sock ? 0xF08A4B : 0x5f8f9b); g.userData.dim = S.selSock !== sock; w.group.add(g); w.rings[sock] = g; } return; }
  for (const sock of socketsOf(w)) { if (w.parts[sock] || !accepts(sock, S.grab)) continue; const g = ringMesh(w, sock); if (g) { w.group.add(g); w.rings[sock] = g; } }
}
// which rack rows can fill a socket: the roles of what the socket accepts
const ACC_ROW = { barrel: 'barrel', emitter: 'barrel', rails: 'barrel', action: 'action', feed: 'feed', power: 'power', cap: 'power', cooler: 'cool', logic: 'logic', optic: 'optic', stock: 'stock', brake: 'muzzle', coil: 'muzzle', lens: 'muzzle', shroud: 'shroud' };
function rowsFor(sock) { return [...new Set((SOCK[sock] ? SOCK[sock].acc : []).map(a => ACC_ROW[a]).filter(Boolean))]; }
// Kardex pick-to-light: the chosen socket lights its rows on the rack and dims the rest; the parts that fit it get a lamp
function selectSocket(sock) {
  S.selSock = S.selSock === sock ? null : sock; sfx('tick', .8); rackLights(); showRings(); mark('bench', 'goal');
  if (!S.selSock) return say('Гнездо снято с выбора.');
  const w = S.wpn.hand, fit = S.tray.hand.filter(p => !p.held && accepts(sock, p) && (sock !== 'barrel' || !(p.type === 'barrel' || p.type === 'rails') || p.p.len <= housingDef('hand', w.housing.p.size).max + 1e-6));
  say(`${SOCK[sock].name[0].toUpperCase() + SOCK[sock].name.slice(1)}: на стойке горят ряды «${rowsFor(sock).map(r => rackRow(r).name).join('», «')}», подходят ${fit.length} ${fit.length === 1 ? 'деталь' : fit.length < 5 && fit.length ? 'детали' : 'деталей'}${fit.some(p => p.drawer) ? ', часть в ящике' : ''}. Нажми на деталь — рука поднесёт её сюда.`);
}
const ROW_LIT = new T.MeshBasicMaterial({ color: 0x9fe9f7 }), ROW_DIM = new T.MeshBasicMaterial({ color: 0x3c5a63 }), ROW_OFF = new T.MeshBasicMaterial({ color: 0x1b2328 });
const FIT_LAMP = new T.MeshBasicMaterial({ color: 0xF08A4B, transparent: true, opacity: .85, depthWrite: false });
function rackLights() {
  if (BENCH.tier !== 'center') return;   // the frontier rack has no lights: the player reads the rows by their labels
  const sel = S.mode === 'hand' && S.selSock ? rowsFor(S.selSock) : null;
  for (const r of BENCH.rows) r.strip.material = !sel ? ROW_DIM : sel.includes(r.role) ? ROW_LIT : ROW_OFF;
  for (const pt of S.tray.hand) { const fit = sel && !pt.held && accepts(S.selSock, pt); if (fit && !pt._lamp) { const l = new T.Mesh(new T.PlaneGeometry(.018, .006), FIT_LAMP); l.userData.tag = 1; l.rotation.x = -Math.PI / 2; pt._lamp = l; } if (pt._lamp) { if (fit && pt.mesh.parent && !pt.drawer) { const row = pt.mesh.parent; if (pt._lamp.parent !== row) row.add(pt._lamp); pt._lamp.position.set(pt.mesh.position.x, .0125, (row === pt.mesh.parent ? rackRow(roleOf(pt)).d / 2 : 0) - .002); pt._lamp.visible = true; } else pt._lamp.visible = false; } }
}
// hovering a part on the rack: its contour shows on the weapon where it would sit (ТЗ 4.4: голограмма — только контур посадки)
let rackGhost = null, rackGhostFor = null;
function rackHover(id) {
  const w = S.wpn.hand, pt = id && id.startsWith('tray:') && S.mode === 'hand' && !S.grab && BENCH.tier === 'center' ? S.tray.hand.find(p => p.uid === +id.slice(5)) : null;
  const sock = pt && !pt.held && w.housing ? (S.selSock && !w.parts[S.selSock] && accepts(S.selSock, pt) ? S.selSock : socketsOf(w).find(s => !w.parts[s] && accepts(s, pt))) : null;
  const key = pt && sock ? pt.uid + ':' + sock : null; if (key === rackGhostFor) return;
  if (rackGhost) { rackGhost.parent && rackGhost.parent.remove(rackGhost); rackGhost = null; } rackGhostFor = key; if (!key) return;
  rackGhost = pt.std ? buildPartMesh(null, 'hand', pt.std, {}, null, 500, true) : buildPartMesh(pt.type, 'hand', null, pt.p, pt.mat, pt.q, true);
  rackGhost.traverse(c => { if (c.isMesh) c.material = GHOST_M; }); const s = socketPos(w, sock); rackGhost.position.set(s[0], s[1], s[2]); w.group.add(rackGhost); sfx('tick', .9);
}
// for the test: the smallest clear gap between any two parts lying on the rack, worked in the rack's own frame
function rackGap() {
  const inv = new T.Matrix4().copy(BENCH.rack.matrixWorld).invert(), q = new T.Box3(), m = new T.Matrix4(); BENCH.rack.updateMatrixWorld(true);
  const bx = S.tray.hand.filter(p => !p.held && !p.drawer && p.mesh.parent && BENCH.rows.some(r => r.g === p.mesh.parent)).map(p => { const b = new T.Box3(); p.mesh.updateMatrixWorld(true); p.mesh.traverse(c => { if (c.isMesh && c.geometry && !c.userData.tag) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); m.multiplyMatrices(inv, c.matrixWorld); q.copy(c.geometry.boundingBox).applyMatrix4(m); b.union(q); } }); return [p, b]; });
  let min = 1e9, pair = null; for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i][1], b = bx[j][1], g = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y, a.min.z - b.max.z, b.min.z - a.max.z); if (g < min) { min = g; pair = [bx[i][0].name, bx[j][0].name]; } }
  return { n: bx.length, min: +(min * 1000).toFixed(1), pair };
}
// the drawer slides out toward the player and its variants can be picked; closed, nothing inside answers a click
function drawerAct() {
  BENCH.drawerOpen = !BENCH.drawerOpen; sfx('slide', .5); layoutTray('hand'); mark('bench');
  say(BENCH.drawerOpen ? `Ящик вариантов открыт: ${BENCH.drawerN || 0} ${(BENCH.drawerN || 0) === 1 ? 'деталь' : 'деталей'}. Нажми на деталь — она встанет в свой ряд стойки, лишняя из ряда уйдёт в ящик.` : 'Ящик закрыт.');
}
// a variant from the drawer goes to the front of its row: the row's last one makes room and goes into the drawer
function fromDrawer(pt) {
  const L = S.tray.hand, i = L.indexOf(pt); L.splice(i, 1); const first = L.findIndex(p => roleOf(p) === roleOf(pt)); L.splice(first < 0 ? L.length : first, 0, pt);
  sfx('pick'); layoutTray('hand'); say(`${pt.name} на стойке, в ряду «${rackRow(roleOf(pt)).name}».`);
}
// ---------- installing ----------
// ТЗ 4.2: at the hand bench taking a part from the rack sends it to the weapon by its own arm (centre) and holds it
// at its socket, a few centimetres out along the way it goes in; the player inserts it. Several parts may wait at
// once, each in its own arm. A click on a waiting part sends it back to the rack.
function presentPose(w, pt, sock) { const s = socketPos(w, sock), u = U(w.scale); return new T.Vector3(s[0], s[1], s[2]).add(new T.Vector3(s[3], s[4], s[5]).multiplyScalar(.075 * u)); }
function backToRack(pt) { pt.held = false; pt.presentSock = null; if (S.grab === pt) S.grab = null; pt._onRack = () => armRelease(pt); layoutTray('hand'); showRings(); hoverGhost(null); mark('bench', 'goal'); }
function benchClickTray(uid) {
  const sc = S.mode, pt = S.tray[sc].find(p => p.uid === uid); if (!pt) return;
  // a variant from the drawer: with the drawer shut (a script) it is taken straight from it; open, a click puts it in its row
  if (sc === 'hand' && pt.drawer && BENCH.drawerOpen && !S.selSock) return fromDrawer(pt);
  if (sc === 'hand' && pt.held) { if (S.grab === pt) return backToRack(pt); S.grab = pt; showRings(); sfx('tick', .6); return say(`${pt.name}: снова в работе. Нажми на кольцо гнезда.`); }
  if (S.grab === pt) { S.grab = null; layoutTray(sc); showRings(); return; }
  if (S.grab && sc !== 'hand') layoutTray(sc);
  const w = S.wpn[sc];
  if (pt.type === 'housing' && !pt.std) {
    if (w.housing) return say('В тисках уже есть корпус. Сними его сборку целиком, чтобы поставить другой.', 'error');
    trayRemove(pt); return installHousing(w, pt);
  }
  if (!w.housing) return say(`Сначала корпус: ${sc === 'hand' ? 'фрезерный станок' : 'крупный центр'}. Без корпуса деталям не во что вставать.`, 'error');
  if (sc === 'hand') {
    const free = socketsOf(w).filter(s => !w.parts[s] && accepts(s, pt) && !S.tray.hand.some(q => q !== pt && q.held && q.presentSock === s));
    if (!free.length) { S.grab = pt; showRings(); S.grab = null; const sock = slotOf(pt); return say(socketsOf(w).some(s => accepts(s, pt)) ? `Гнездо для «${lc(pt.name)}» уже занято или к нему уже поднесена деталь.` : sock === 'muzzle' ? 'Дульное гнездо появится, когда встанет ствол.' : `В этой раме нет гнезда для «${lc(pt.name)}»: ${sock === 'stock' ? 'у пистолетной нет приклада' : sock === 'cap' || sock === 'cooler' ? 'нужна рама крупнее' : 'возьми другую раму'}.`, 'error'); }
    const sock = S.selSock && free.includes(S.selSock) ? S.selSock : free[0];
    pt.held = true; pt.presentSock = sock; S.grab = pt; sfx('pick'); armTake(pt, 'bring', { parent: w.group, p: presentPose(w, pt, sock) }); layoutTray('hand');
    if (BENCH.tier === 'center') flyPart(pt, w.group, presentPose(w, pt, sock), new T.Quaternion(), 1, { list: w.anim, delay: .3, kind: 'present' });
    else { lieFlat(pt); const q1 = pt.mesh.quaternion.clone(), L = pt._lie, n = S.tray.hand.filter(q => q.held && q !== pt).length; pt.mesh.quaternion.identity(); flyPart(pt, scene, new T.Vector3(BENCH.pad.x - .3 + (n % 4) * .2 - L.rc.x, SB.y + .01 + L.th / 2 - L.rc.y, BENCH.pad.z - L.rc.z), q1, 1, { list: w.anim, kind: 'present' }); }
    showRings(); mark('bench');
    return say(`${pt.name}: ${BENCH.tier === 'center' ? 'рука подносит к гнезду' : 'кладу у тисков'} (${SOCK[sock].name}). Вставь: нажми на кольцо.`);
  }
  S.grab = pt; sfx('pick'); pt.mesh.position.y += .035 * U(sc); showRings();
  const fit = Object.keys(w.rings);
  if (!fit.length) { const sock = slotOf(pt); say(socketsOf(w).some(s => accepts(s, pt)) ? `Гнездо для «${lc(pt.name)}» уже занято.` : sock === 'muzzle' ? 'Дульное гнездо появится, когда встанет ствол.' : `В этом корпусе нет гнезда для «${lc(pt.name)}»: ${sock === 'stock' ? 'у пистолетного нет приклада' : sock === 'cap' || sock === 'cooler' ? 'нужен корпус крупнее' : 'возьми другой корпус'}.`, 'error'); }
  else say(`${pt.name}: подходит в ${fit.map(s => SOCK[s].name).join(', ')}. Наведи на кольцо и нажми.`);
  mark('bench');
}
function installHousing(w, pt) {
  w.housing = pt; pt.where = 'bench';
  const H = housingDef(w.scale, pt.p.size);
  if (w.scale === 'hand') w.group.position.set(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008); else w.group.position.set(0, H.dims[1] * 1.95, 0);
  if (w.scale === 'hand') { armTake(pt, 'frame', { parent: w.group, p: new T.Vector3() }); flyPart(pt, w.group, new T.Vector3(), new T.Quaternion(), 1, { list: w.anim, delay: BENCH.tier === 'center' ? .3 : 0, kind: 'vise', done: () => { sfx('vise'); after(.15, () => armRelease(pt)); } }); }
  else { pt.mesh.rotation.set(0, 0, 0); pt.mesh.scale.setScalar(1); w.group.add(pt.mesh); pt.mesh.position.set(0, .8, 0); w.anim.push({ pt, from: pt.mesh.position.clone(), to: new T.Vector3(), t: 0, dur: .8, done: () => sfx('snap_heavy') }); }
  pt.ports = Object.assign({ trig: ['signal', 'out', H.trig[0], H.trig[1], H.trig[2]] }, pt.ports);
  addFixtures(w, pt); bpick(pt.mesh, 'inst:' + pt.uid, 1); refixPick(pt);
  flag('vise_' + w.scale); mark('bench', 'goal', 'course'); showRings();
  say(`${pt.name} ${w.scale === 'hand' ? 'зажат в тисках' : 'на стапеле'}. Гнёзда: ${socketsOf(w).map(s => SOCK[s].name.replace('гнездо ', '')).join(', ')}. Длина ствола до ${w.scale === 'hand' ? Math.round(H.max * 100) + ' см' : fmt(H.max, 1) + ' м'}.`);
}
function installTo(sock) {
  const sc = S.mode, w = S.wpn[sc], pt = S.grab; if (sc === 'hand' && !pt) return w.housing && socketsOf(w).includes(sock) && !w.parts[sock] ? selectSocket(sock) : undefined;
  if (!pt || !w.rings[sock]) return;
  const s = socketPos(w, sock), H = housingDef(w.scale, w.housing.p.size);
  if (sock === 'barrel' && (pt.type === 'barrel' || pt.type === 'rails') && pt.p.len > H.max + 1e-6) return say(`Не влезет: ${lc(pt.name)} длиннее, чем держит ${lc(w.housing.name)} (${w.scale === 'hand' ? Math.round(H.max * 100) + ' см' : fmt(H.max, 1) + ' м'}). Нужен корпус крупнее.`, 'error');
  if (sock === 'shroud' && !w.parts.barrel) return say('Кожух ставится последним: он снимает мерку с того, что стоит в раме. Сначала ствол, эмиттер или рельсы.', 'error');
  if (sock === 'barrel' && pt.type === 'rails' && w.scale === 'hand' && w.housing.p.size < 2) return say('Рельсы не встанут в пистолетный корпус: им нужно гнездо накопителя. Карабинный или тяжёлый.', 'error');
  const src0 = pt.mesh.position.clone(); S.grab = null; pt.held = false; pt.presentSock = null; trayRemove(pt); hideRings(w); hoverGhost(null); S.selSock = null;
  if (pt.kg > HEAVY_KG) return craneInstall(w, pt, sock, src0);
  seat(w, pt, sock);
}
function seat(w, pt, sock) {
  const s = socketPos(w, sock), u = U(w.scale);
  w.parts[sock] = pt; pt.where = 'bench'; pt.sock = sock;
  const to = new T.Vector3(s[0], s[1], s[2]), from = to.clone().add(new T.Vector3(s[3], s[4], s[5]).multiplyScalar(.12 * u));
  const link = sock === 'power' ? 'snap_power' : w.scale === 'ship' ? 'snap_heavy' : sock === 'feed' ? 'clack' : 'snap_mount';
  // the hand bench: the part goes in from where it is now (the arm's hold, or the rack) along its socket's way in
  if (w.scale === 'hand' && rooted(pt.mesh)) { sfx('slide', .5); if (!armsOf(pt).length) armTake(pt, 'seat'); flyPart(pt, w.group, to, new T.Quaternion(), 1, { list: w.anim, kind: 'seat', arc: 0, done: () => { sfx(link); rumble(40, .3); if (pt.std && pt.screws.length === 0) flag('snap_std'); if (!pt.screws.length) after(.15, () => armRelease(pt)); if (pt.screws.length) screwLook(pt, 0); rebuildCables(w); } }); }
  else { pt.mesh.rotation.set(0, 0, 0); pt.mesh.scale.setScalar(1); w.group.add(pt.mesh); pt.mesh.position.copy(from); sfx('slide', .5);
    w.anim.push({ pt, from, to, t: 0, dur: w.scale === 'hand' ? .32 : .7, done: () => { sfx(link); rumble(40, .3); if (pt.std && pt.screws.length === 0) flag('snap_std'); } }); }
  if (pt.std && !pt.screws.length) pt.screws = [];
  addFixtures(w, pt); bpick(pt.mesh, 'inst:' + pt.uid, 1); refixPick(pt);
  // a part above the muzzle socket moves if the barrel changes; a new barrel keeps its muzzle part attached
  if (sock === 'barrel' && w.parts.muzzle) placeMuzzle(w);
  flag('installed'); flag('installed_' + (pt.std ? STD[pt.std].slot : pt.type)); showRings();
  if (w.scale === 'hand' && w.parts.shroud) { const r = refitShroud(w); if (sock === 'shroud') { flag('shroud'); say(`Кожух раскрылся по раме: роль — ${lc(r)}. Её считает игра по деталям, в паспорт она попадёт при снятии.`); } }
  mark('bench', 'goal', 'course');
  const c = compute(w), hint = c.mode ? '' : '';
  say(`${pt.name} в гнезде.${pt.screws.length ? ` ${pt.screws.length} винт${pt.screws.length > 1 ? (pt.screws.length < 5 ? 'а' : 'ов') : ''}: держи ЛКМ на винте и отпусти в зелёной зоне.` : ' Стандарт встаёт защёлкой, без винтов.'}${hint}`);
}
function placeMuzzle(w) { const m = w.parts.muzzle, s = socketPos(w, 'muzzle'); if (m && s) { m.mesh.position.set(s[0], s[1], s[2]); rebuildCables(w); } }
function craneInstall(w, pt, sock, src) {
  if (craneBusy()) { trayAdd('ship', pt); return say('Таль занята.', 'error'); }
  const s = socketPos(w, sock); w.group.updateMatrixWorld(true);
  const dst = w.group.localToWorld(new T.Vector3(s[0], s[1], s[2])); src = rooted(pt.mesh) ? pt.mesh.getWorldPosition(new T.Vector3()) : src;
  scene.attach(pt.mesh);
  crane.anim = [{ x: src.x, z: src.z, y: 3.4 }, { x: src.x, z: src.z, y: src.y + .6, then: () => { scene.remove(pt.mesh); craneGrab(pt); } }, { x: src.x, z: src.z, y: 3.6 }, { x: dst.x, z: dst.z, y: 3.6 },
    { x: dst.x, z: dst.z, y: dst.y + 1.2, then: () => { craneLoad.remove(pt.mesh); crane.load = null; seat(w, pt, sock); } }, { x: dst.x, z: dst.z, y: 4.4 }];
  say(`${pt.name}, ${pt.kg} кг: таль поднимает с стеллаж стапеляа и опускает в ${SOCK[sock].name}.`); mark('goal');
}
// screws, ports: little meshes on the part, pickable at the bench
function addFixtures(w, pt) {
  const u = U(w.scale);
  pt.screws.forEach((s, i) => {
    if (s.mesh) pt.mesh.remove(s.mesh);
    const g = new T.Group(), head = cyl(.0036 * u, .0035 * u, matFor('steel', 860), 0, 0, 0, 'y', g, 6); cyl(.0008 * u, .0036 * u, M.black, 0, .0018 * u, 0, 'x', g, 4);
    g.position.set(s.pos[0], s.pos[1], s.pos[2]); const n = new T.Vector3(s.pos[3], s.pos[4], s.pos[5]); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n);
    g.userData.base = g.position.clone(); g.userData.n = n; s.mesh = g; pt.mesh.add(g); screwLook(pt, i);
  });
  for (const pid in pt.ports) {
    const [link, dir, x, y, z] = pt.ports[pid], m = new T.Mesh(new T.SphereGeometry((dir === 'out' ? .0042 : .0036) * u, 10, 8), PORT_MAT[link] || (PORT_MAT[link] = new T.MeshStandardMaterial({ color: LINKS[link].col, roughness: .35, metalness: .3, emissive: LINKS[link].col, emissiveIntensity: .25 })));
    m.position.set(x, y, z); pt.mesh.add(m); (pt.portMesh = pt.portMesh || {})[pid] = m;
  }
}
function refixPick(pt) {
  pt.screws.forEach((s, i) => { bunpick(s.mesh); bpick(s.mesh, `screw:${pt.uid}:${i}`, 3); });
  for (const pid in (pt.portMesh || {})) { bunpick(pt.portMesh[pid]); bpick(pt.portMesh[pid], `port:${pt.uid}:${pid}`, 3); }
}
const SCREW_COL = { out: 0x9aa1a9, loose: 0xf2b45a, ok: 0x7fc89a, strip: 0xe0644a }, SCREW_MAT = {}, PORT_MAT = {};
function screwLook(pt, i) {
  const s = pt.screws[i], g = s.mesh, u = U(pt.scale); if (!g) return;
  const lift = s.state === 'out' ? .006 : s.state === 'strip' ? .003 : clamp(1 - s.t / .87, 0, 1) * .005;
  g.position.copy(g.userData.base).addScaledVector(g.userData.n, lift * u); g.rotation.y = 0; g.rotateY(s.t * 9);
  // one material per state (and bench on or off) shared by every screw: a clone per screw was a draw call per screw
  const head = g.children[0], mk = s.state + (S.mode ? ':b' : ':o');
  head.material = SCREW_MAT[mk] || (SCREW_MAT[mk] = (() => { const m = matFor('steel', 860).clone(); m.emissive = new T.Color(SCREW_COL[s.state]); m.emissiveIntensity = S.mode ? .55 : 0; return m; })());
  // a loose part sits a hair proud of its socket: the eye sees it before the panel says it
  if (pt.sock && pt.where === 'bench') { const w = S.wpn[pt.scale], so = socketPos(w, pt.sock); if (so && !w.anim.some(a => a.pt === pt)) { const off = seatOff(pt) + (S.mode ? LOOK.xT * .07 : 0); pt.mesh.position.set(so[0] + so[3] * off * u, so[1] + so[4] * off * u, so[2] + so[5] * off * u); } }
}
function partByUidAny(uid) { for (const sc of ['hand', 'ship']) { const w = S.wpn[sc]; if (w.housing && w.housing.uid === uid) return w.housing; for (const k in w.parts) if (w.parts[k].uid === uid) return w.parts[k]; } return null; }
// ---------- screws: torque by hand ----------
const TORQ = { ok0: .78, ok1: .96, strip: 1.04 };
function screwPress(uid, i, dir, all) {
  const pt = partByUidAny(uid); if (!pt) return; const s = pt.screws[i];
  if (dir > 0 && s.state === 'strip') return say('Резьба сорвана. Выкрути винт (держи ПКМ): возьму новый из ящика.', 'error');
  if (dir > 0 && S.skill.screw) {
    if (pt !== S.wpn[pt.scale].housing && BENCH.tier === 'center') { if (!armsOf(pt).length) armTake(pt, 'torque'); armLock(pt, true); }
    const list = all ? pt.screws.map((x, k) => k).filter(k => pt.screws[k].state !== 'strip') : [i];
    list.forEach((k, n) => after(n * .12, () => { const x = pt.screws[k]; x.t = .87 + (rand() - .5) * .03; x.state = 'ok'; screwLook(pt, k); sfx('seat'); driverTo(pt, k); afterScrew(pt); }));
    return;
  }
  if (dir < 0 && all) { pt.screws.forEach((x, k) => after(k * .1, () => { x.t = 0; x.state = 'out'; screwLook(pt, k); sfx('tick', .2); afterScrew(pt); })); return; }
  S.hold = { kind: 'screw', pt, i, dir, t: 0, tick: 0 }; driverTo(pt, i); mark('bench');
  // under the driver the part is held rigid: the arm that brought it, or a fresh one if it had already let go
  if (pt !== S.wpn[pt.scale].housing && BENCH.tier === 'center') { if (!armsOf(pt).length) armTake(pt, 'torque'); armLock(pt, true); }
}
// The screw resists (critique §4.8): it runs free up to 60% of the moment, then turns at 35% of the speed, so the green
// zone lasts about 0.57 s instead of 0.2 s. The ratchet clicks faster as the moment builds (90 → 35 ms), and the thread
// can only strip after 1.6 s of holding: a slip is a choice to keep pushing, not a frame missed.
const TORQ_KNEE = .6, TORQ_SLOW = .35;
function torqueRate(scale, t, dir) { const b = SC[scale].torque; return dir < 0 ? b * 2 : t < TORQ_KNEE ? b : b * TORQ_SLOW; }
function holdFor(scale, target) { const b = SC[scale].torque; return target <= TORQ_KNEE ? target / b : TORQ_KNEE / b + (target - TORQ_KNEE) / (b * TORQ_SLOW); }
function screwTick(dt) {
  const h = S.hold, s = h.pt.screws[h.i];
  s.t = clamp(s.t + h.dir * torqueRate(h.pt.scale, s.t, h.dir) * dt, 0, 1.2); h.t += dt;
  if (s.state === 'out' && s.t > 0) s.state = 'loose';
  const k = clamp((s.t - TORQ_KNEE) / (TORQ.ok1 - TORQ_KNEE), 0, 1), gap = h.dir < 0 ? .07 : .09 - .055 * k;
  h.clk = (h.clk || 0) + dt; if (h.clk >= gap) { h.clk = 0; sfx('tick', s.t); (h.clicks || (h.clicks = [])).push(h.t); }
  // the driver breaks away once at the green line: a sharper click, a 2 mm nudge of the bit, a short rumble
  if (h.dir > 0 && !h.stop && s.t >= TORQ.ok0) { h.stop = true; sfx('stop'); rumble(25, .5); const off = new T.Vector3(0, -.002 * U(h.pt.scale), 0).applyQuaternion(driver.quaternion); driver.position.add(off); after(.08, () => driver.position.sub(off)); }
  if (h.dir > 0 && s.t > TORQ.strip && h.t >= 1.6) { S.shake = .3; s.state = 'strip'; s.t = .4; S.hold = null; sfx('strip'); sfx('grind'); rumble(120, .9); screwLook(h.pt, h.i); afterScrew(h.pt); flag('stripped'); return say('Хруст: резьба сорвана. Перетянул. Выкрути винт (держи ПКМ), поставлю новый.', 'error'); }
  if (h.dir < 0 && s.t <= 0) { s.state = 'out'; S.hold = null; sfx('unplug'); screwLook(h.pt, h.i); afterScrew(h.pt); return; }
  screwLook(h.pt, h.i); mark('lens');
}
function screwRelease() {
  const h = S.hold; S.hold = null; S.lastClicks = h.clicks || []; const s = h.pt.screws[h.i];
  if (h.dir < 0) { if (s.state === 'strip') { s.state = 'out'; s.t = 0; say('Сорванный винт выкручен, новый из ящика на полке.'); } afterScrew(h.pt); return; }
  if (s.t < .05) { s.state = 'out'; s.t = 0; }
  else if (s.t < TORQ.ok0) { s.state = 'loose'; say(`Недотянут: ${Math.round(s.t * 100)}%. Зелёная зона 78–96%.`); }
  else { s.state = 'ok'; sfx('seat'); S.shake = Math.max(S.shake, .14); if (s.t > TORQ.ok1) say(`Перетянут: ${Math.round(s.t * 100)}%. Держит, но для рельс неровно.`); else { S.skill.good++; if (S.skill.good === 6 && !S.skill.screw) { S.skill.screw = true; sfx('win'); flag('screw_skill'); say('Рука запомнила момент. Теперь клик довинчивает в зелёную зону сразу, Shift+клик — все винты узла, X — быстрая разборка.'); } } }
  screwLook(h.pt, h.i); afterScrew(h.pt);
}
function afterScrew(pt) {
  if (pt.screws.length && pt.screws.every(s => s.state === 'ok')) { flag('screwed'); flag('screwed_' + pt.scale); if (armsOf(pt).length && !(S.hold && S.hold.pt === pt)) { armLock(pt, false); after(.2, () => { if (screwState(pt) === 'ok' && pt.where === 'bench') armRelease(pt); }); } }
  if (S.mode) { const w = S.wpn[S.mode]; const c = compute(w); if (c.chains.mount && c.chains.mount.state === 'ok' && Object.keys(w.parts).length) flag('mount_ok'); if (c.mode === 'rail' && c.st.align >= .8) flag('aligned'); }
  if (pt.where === 'bench') rebuildCables(S.wpn[pt.scale]); driverHomeSoon(); mark('bench', 'course', 'goal');
}
let driverT = 0;
function driverTo(pt, i) { const s = pt.screws[i]; if (!s.mesh) return; s.mesh.updateMatrixWorld(true); const p = s.mesh.localToWorld(new T.Vector3(0, .085 * U(pt.scale), 0)); driver.position.copy(p); driver.quaternion.copy(s.mesh.getWorldQuaternion(new T.Quaternion())); driver.scale.setScalar(U(pt.scale)); driverT = 0; }
function driverHomeSoon() { driverT = 1.2; }
function driverHome() { driver.position.copy(driverRest); driver.rotation.set(0, 0, Math.PI / 2); driver.scale.setScalar(1); }
// ---------- removing ----------
function benchClickPart(uid) {
  const sc = S.mode, w = S.wpn[sc];
  if (S.grab) return say('В руке деталь: наведи на кольцо гнезда или нажми на неё на коврике, чтобы положить.', 'error');
  const pt = w.housing && w.housing.uid === uid ? w.housing : Object.values(w.parts).find(p => p.uid === uid); if (!pt) return;
  if (pt === w.housing) {
    if (Object.keys(w.parts).length) return say('Рама выйдет из тисков последней: сначала сними детали.', 'error');
    if (sc === 'hand') { armTake(pt, 'off'); pt._onRack = () => armRelease(pt); } else w.group.remove(pt.mesh);
    bunpick(pt.mesh); w.housing = null; w.cables.forEach(c => { w.group.remove(c.mesh); c.mesh.geometry.dispose(); }); w.cables = []; delete pt.ports.trig; if (pt.portMesh && pt.portMesh.trig) { pt.mesh.remove(pt.portMesh.trig); delete pt.portMesh.trig; }
    w.item = null; trayAdd(sc, pt); sfx('vise'); return say(`${pt.name} снят с ${sc === 'hand' ? 'тисков' : 'стапеля'}.`);
  }
  if (w.parts.shroud && pt !== w.parts.shroud) return say('Сначала сними кожух: он закрывает детали рамы.', 'error');
  if (pt.screws.some(s => s.state !== 'out')) return say(`${pt.name} держат винты: выкрути их (держи ПКМ на винте${S.skill.screw ? ', Shift+ПКМ — все' : ''}).`, 'error');
  if (pt.sock === 'barrel' && w.parts.muzzle) return say(`На стволе стоит ${lc(w.parts.muzzle.name)}: сначала сними его.`, 'error');
  uninstall(w, pt); sfx('slide', .3);
}
function uninstall(w, pt) {
  delete w.parts[pt.sock]; w.cables = w.cables.filter(c => { const keep = c.a[0] !== pt.uid && c.b[0] !== pt.uid; if (!keep) { w.group.remove(c.mesh); c.mesh.geometry.dispose(); } return keep; });
  bunpick(pt.mesh); pt.sock = null;
  if (w.scale === 'hand') { armTake(pt, 'off'); armLock(pt, false); pt._onRack = () => armRelease(pt); }
  // a heavy part leaves the cradle on the hoist, into its place on the rack; nothing over 25 kg floats (ТЗ принцип 3, ПВ-010)
  if (pt.kg > HEAVY_KG && !craneBusy()) craneToRack(pt); else if (pt.kg > HEAVY_KG) { scene.attach(pt.mesh); trayAdd('ship', pt); } else trayAdd(w.scale, pt);
  mark('bench', 'goal'); showRings(); if (w.scale === 'hand' && w.parts.shroud) refitShroud(w); if (pt.std === 'shroud') { for (const c of [...pt.mesh.children]) if (c.userData.shroud) pt.mesh.remove(c); for (const s of partGeo(null, {}, 'hand', 'shroud')) pt.mesh.add(geoMesh(s, weaponMat(specMat(s) || 'std'))); pt._lie = null; }
}
function quickStrip() {
  if (!S.mode) return; if (!S.skill.screw) return say('Быстрая разборка откроется, когда рука запомнит момент: шесть винтов в зелёную зону.', 'error');
  const w = S.wpn[S.mode], order = ['muzzle', ...Object.keys(w.parts).filter(k => k !== 'muzzle')];
  order.forEach(k => { const pt = w.parts[k]; if (!pt) return; pt.screws.forEach(s => { s.t = 0; s.state = 'out'; }); uninstall(w, pt); });
  sfx('ratchet'); say('Разобрано: все детали на коврике, корпус в тисках.');
}
// ---------- cables ----------
function portClick(uid, pid) {
  const sc = S.mode, w = S.wpn[sc], pt = partByUid(w, uid); if (!pt) return;
  const [link, dir] = pt.ports[pid];
  if (!S.cable) {
    // a connected input gets unplugged first
    const had = w.cables.filter(c => (c.a[0] === uid && c.a[1] === pid) || (c.b[0] === uid && c.b[1] === pid));
    if (had.length && dir === 'in') { had.forEach(c => removeCable(w, c)); sfx('unplug'); }
    S.cable = { uid, pid, link, dir }; sfx('click');
    return say(`${LINKS[link].name[0].toUpperCase() + LINKS[link].name.slice(1)}: ${dir === 'out' ? 'выход' : 'вход'} «${lc(pt.name)}». Нажми на ${dir === 'out' ? 'вход' : 'выход'} того же цвета.`);
  }
  const a = S.cable; S.cable = null;
  if (a.uid === uid && a.pid === pid) return say('Отменил.');
  if (a.link !== link) return say(`Цвета не совпадают: ${LINKS[a.link].name} и ${LINKS[link].name}. Красный к красному, синий к синему, жёлтый к жёлтому.`, 'error');
  if (a.dir === dir) return say(`Оба порта — ${dir === 'out' ? 'выходы' : 'входы'}. Кабель идёт от выхода (крупный шар) ко входу (малый).`, 'error');
  if (a.uid === uid) return say('Кабель на самого себя ничего не даст.', 'error');
  const from = a.dir === 'out' ? [a.uid, a.pid] : [uid, pid], to = a.dir === 'out' ? [uid, pid] : [a.uid, a.pid];
  w.cables.filter(c => c.b[0] === to[0] && c.b[1] === to[1]).forEach(c => removeCable(w, c));
  const c = { a: from, b: to, link, mesh: null }; w.cables.push(c); cableMesh(w, c);
  sfx('snap_' + link); flag('cable_' + link); flag('cable'); mark('bench', 'goal', 'course');
  const ch = compute(w).chains, key = link === 'power' ? 'power' : link === 'heat' ? 'heat' : 'signal';
  say(`Кабель ${LINKS[link].name}: ${lc(partByUid(w, from[0]).name)} → ${lc(partByUid(w, to[0]).name)}. ${ch[key] ? ch[key].text : ''}`);
}
function removeCable(w, c) { w.cables.splice(w.cables.indexOf(c), 1); bunpick(c.mesh); w.group.remove(c.mesh); c.mesh.geometry.dispose(); rebuildCables(w); mark('bench', 'course'); }
function portPos(w, uid, pid) { const pt = partByUid(w, uid), [, , x, y, z] = pt.ports[pid]; return new T.Vector3(x, y, z).add(pt.mesh.position); }
// cables read as cables (critique §4.9): 2.5× thicker, routed in an arc over the housing, not through it, with a plug at each end.
// One material per kind of link, made once; the old tube is freed when the cable is rebuilt.
const cableMats = {}, plugGeo = new T.CylinderGeometry(1, 1, 1, 10); plugGeo.rotateX(Math.PI / 2);
const plugMat = std({ color: 0x1e1f21, roughness: .6, metalness: .4 });
function cableMesh(w, c) {
  if (c.mesh) { bunpick(c.mesh); w.group.remove(c.mesh); c.mesh.geometry.dispose(); }
  const u = U(w.scale), a = portPos(w, c.a[0], c.a[1]), b = portPos(w, c.b[0], c.b[1]), d = a.distanceTo(b), r = LINKS[c.link].r * 2.5 * u;
  // the arc rises over the top of the housing: half its height plus a little, more for long runs
  const H = w.housing ? housingDef(w.scale, w.housing.p.size) : null, top = H ? H.dims[1] / 2 : 0;
  const side = c.link === 'power' ? 1 : c.link === 'heat' ? -1 : .4, lift = Math.max(top + .012 * u, Math.max(a.y, b.y) + .01 * u + d * .12);
  const a1 = a.clone(), b1 = b.clone(); a1.y += .012 * u; b1.y += .012 * u;
  const m1 = a.clone().lerp(b, .3), m2 = a.clone().lerp(b, .7); m1.y = m2.y = lift; m1.x += side * .014 * u; m2.x += side * .014 * u;
  const curve = new T.CatmullRomCurve3([a, a1, m1, m2, b1, b], false, 'centripetal'), geo = new T.TubeGeometry(curve, 40, r, 8, false);
  const mat = cableMats[c.link] || (cableMats[c.link] = new T.MeshStandardMaterial({ color: LINKS[c.link].col, roughness: .5, metalness: .05 }));
  c.mesh = new T.Mesh(geo, mat); c.mesh.castShadow = false;   // the plug and the arc read without a shadow; four tubes were four draw calls in every lamp redraw
  for (const [p, q] of [[a, a1], [b, b1]]) { const pl = new T.Mesh(plugGeo, plugMat); pl.scale.set(r * 1.9, r * 1.9, .012 * u); pl.position.copy(p).lerp(q, .5); pl.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), q.clone().sub(p).normalize()); c.mesh.add(pl); }
  w.group.add(c.mesh); bpick(c.mesh, 'cable:' + w.cables.indexOf(c), 2);
}
function rebuildCables(w) { w.cables.forEach(c => cableMesh(w, c)); }
function cableClick(i) { const w = S.wpn[S.mode], c = w.cables[i]; if (!c) return; removeCable(w, c); sfx('unplug'); say('Кабель снят.'); }
function setLogic(k, v) { const w = S.wpn[S.mode || 'hand']; w.logic[k] = v; sfx('detent'); if (k === 'cut' && v) flag('logic_cut'); if (k === 'auto' && v) flag('logic_auto'); if (k === 'mode') flag('logic_mode'); mark('bench', 'course'); }
// ---------- the example from the course: ghosts on the sockets ----------
let ghostG = null;
function showExample(on) {
  S.example = on; const sc = S.mode || 'hand', w = S.wpn[sc];
  if (ghostG) { ghostG.parent && ghostG.parent.remove(ghostG); ghostG = null; }
  const ex = lessonExample(); if (!on || !ex || ex.scale !== sc || (sc === 'hand' && BENCH.tier !== 'center')) { if (on && sc === 'hand' && BENCH.tier !== 'center') say('На фронтире голограмм нет: образец висит на стенде.'); mark('bench'); return; }
  ghostG = new T.Group(); w.group.add(ghostG);
  const size = w.housing ? w.housing.p.size : ex.size, tmp = { scale: sc, housing: { p: { size } }, parts: {} };
  if (!w.housing) ghostG.add(buildPartMesh('housing', sc, null, { size }, 'steel', 500, true));
  for (const [sock, type, p, sid] of ex.parts) {
    if (w.parts[sock]) continue;
    let s; if (sock === 'muzzle') { const bx = ex.parts.find(x => x[0] === 'barrel'); tmp.parts.barrel = w.parts.barrel || { type: bx[1], p: bx[2], scale: sc }; s = socketPos(tmp, 'muzzle'); } else s = socketPos(tmp, sock); if (!s) continue;
    const m = sid ? buildPartMesh(null, sc, sid, {}, null, 500, true) : buildPartMesh(type, sc, null, p || defaultParams(type, sc), 'steel', 500, true); m.position.set(s[0], s[1], s[2]); ghostG.add(m);
  }
  mark('bench');
}
// ---------- taking the build off the bench: it becomes a weapon with a passport ----------
const signature = w => JSON.stringify([w.housing && [w.housing.uid], Object.keys(w.parts).sort().map(k => [k, w.parts[k].uid, w.parts[k].screws.map(s => s.state)]), w.cables.map(c => [c.a, c.b]), w.logic]);
function takeOff() {
  const sc = S.mode || 'hand', w = S.wpn[sc];
  if (!w.housing) return say('На тисках пусто.', 'error');
  const c = compute(w);
  if (!c.mode) return say('Стрелять нечем: в гнезде ствола пусто (ствол, эмиттер или рельсы).', 'error');
  if (S.grab) { layoutTray(sc); S.grab = null; }
  hideRings(w); if (ghostG) showExample(false);
  let it = w.item; const sig = signature(w);
  if (!it) { it = { no: S.serial++, scale: sc, rev: 1, sig, log: [] }; S.items.push(it); }
  else if (it.sig !== sig) { it.rev++; it.sig = sig; it.measured = null; it.proof = null; it.stamp = null; it.broken = null; journal(`${it.name} №${it.no}: изменена сборка, редакция ${it.rev}.`); }
  it.w = w; it.c = c; it.kg = c.kg; it.name = weaponClass(w, c); it.role = weaponRole(w, c); it.plan = snapPlan(w);
  // the registry: a centre build gets the station's number once; a frontier build has none, and a registered thing changed at the frontier loses it
  if (!it.model) { const t = sc === 'ship' ? 'center' : BENCH.tier; if (t === 'frontier') { if (it.serial) { it.offReg = 'изменено на фронтире'; journal(`${it.name} №${it.no}: собран заново на фронтире, номер снят.`); } it.serial = null; it.tier = 'frontier'; } else if (!it.tier || it.tier === 'center') { it.tier = 'center'; if (!it.serial && !it.offReg) it.serial = 'КС4-' + pad(it.no); } } it.rows = statRows(c, sc); it.declared = JSON.parse(JSON.stringify(c.st)); it.mode = c.mode;
  it.parts = [w.housing, ...Object.values(w.parts)].map(partLine);
  it.mag = c.st.mag || 0; it.ammo = it.ammo === undefined || it.sig !== sig ? it.mag : Math.min(it.ammo, it.mag); it.wear = it.wear || 0;
  w.item = it; it.group = w.group; mark('pass'); lookCollapse(w); putPlate(it);
  if (sc === 'ship') { S.shipItem = it; sfx('ok'); flag('ship_accepted'); say(`${it.name} №${it.no} принято: заявленные характеристики в паспорте. Пост испытаний в створе за правыми воротами: ИСПЫТАНИЕ.`); mark('ship', 'goal'); return it; }
  if (S.hand.length && !canCarry(c.kg)) return;
  // the build leaves the vise with its group; a fresh build takes its place
  benchSmall.remove(w.group); S.wpn.hand = newBuild('hand'); it.where = 'в руках';
  exitBench(); handPush({ kind: 'weapon', item: it }); sfx('clack'); flag('took_off'); if (BENCH.tier !== 'center' && !it.model) flag('took_off_frontier');
  const bad = Object.values(c.chains).find(x => x.state === 'fail');
  say(`${it.name} №${it.no}${it.rev > 1 ? ', ред. ' + it.rev : ''}: ${fmt(c.kg, 2)} кг. ${bad ? 'Внимание: ' + bad.text + '. На рубеже будет сухой щелчок.' : 'Огневой рубеж за проёмом в левой стене.'}`);
  return it;
}
function mountItem(it) {
  const w = it.w; benchSmall.remove(S.wpn.hand.group); S.wpn.hand = w; it.where = 'на тисках';
  // from the hands into the jaws along a visible path (ТЗ принцип 3), not a jump
  const H = housingDef('hand', w.housing.p.size), to = new T.Vector3(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008);
  w.group.updateMatrixWorld(true); flyPart({ mesh: w.group, uid: 'item' + it.no, screws: [] }, benchSmall, to, new T.Quaternion(), 1, { list: w.anim, kind: 'item', done: () => sfx('vise') });
  for (const p of [w.housing, ...Object.values(w.parts)]) { bunpick(p.mesh); bpick(p.mesh, 'inst:' + p.uid, 1); refixPick(p); } w.cables.forEach(c => cableMesh(w, c)); say(`${it.name} №${it.no} снова в тисках. Изменишь сборку — паспорт получит новую редакцию.`);
}
function poseInHand(it) {
  const w = it.w, H = housingDef('hand', w.housing.p.size), g = it.group;
  g.position.set(.13, -.15 + H.dims[1] / 2 + H.grip[1] * .5 - .05, -.34 - H.grip[0]); g.rotation.set(0, .02, 0); g.scale.setScalar(1); it.hold = g.position.clone();
}
function muzzleLocal(w) { const b = w.parts.barrel, s = socketPos(w, 'barrel'); return new T.Vector3(s[0], s[1], s[2] + muzzleZ(b) - (w.parts.muzzle ? partLen(w.parts.muzzle) : 0)); }
function muzzleWorld(it) { it.group.updateMatrixWorld(true); return it.group.localToWorld(muzzleLocal(it.w)); }

// ---------- weapon rack ----------
function rackAct(i) {
  const it = S.rack[i], hw = handWeapon();
  if (it) { if (S.hand.length) return say('Руки заняты.', 'error'); rackSlots[i].remove(it.group); S.rack[i] = null; it.where = 'в руках'; handPush({ kind: 'weapon', item: it }); sfx('pick'); return say(`${it.name} №${it.no}.`); }
  if (hw) { S.hand.pop(); rackPut(i, hw); handView(); return say(`${hw.name} №${hw.no} в пирамиде.`); }
  say('Ячейка пустая.');
}
function rackPut(i, it) { S.rack[i] = it; it.group.position.set(0, 0, -.2); it.group.rotation.set(0, 0, 0); it.group.scale.setScalar(1); rackSlots[i].add(it.group); it.where = 'в пирамиде'; sfx('clack'); mark('goal'); }

// ---------- range ----------
const P = { x: -1.2, z: 5.2, yaw: .86, pitch: -.06, bob: 0 };   // v4: at the door the stand, the range opening and the bench are in view together
function inBooth() { return P.x < -12.05 && P.z > RG.z0 && P.z < RG.z1; }
const ray = new T.Raycaster();
function rangeFor(it) {
  if (!S.range || S.range.item !== it || S.range.rev !== it.rev) S.range = { item: it, rev: it.rev, shots: 0, hits: { p10: 0, p25: 0, p50: 0 }, pts25: [], vels: [], beam: 0, heat: 0, over: 0, cold: true, contT: 0, heatMeas: null, full: 0, energy: [], pierced: 0, misses: 0, done: !!it.measured, last: '', reload: 0 };
  return S.range;
}
const fwd = () => { const v = new T.Vector3(0, 0, -1); v.applyQuaternion(camera.quaternion); return v; };
function aimDir(radius) { const d = fwdFree(); if (radius > 0) { const r = Math.sqrt(rand()) * radius, a = rand() * 6.283, up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), rt = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion); d.addScaledVector(up, Math.sin(a) * r).addScaledVector(rt, Math.cos(a) * r).normalize(); } return d; }
function castRange(origin, dir) { ray.set(origin, dir); ray.far = 120; return ray.intersectObjects(rangeHit, false); }
// spread at 25 m plus what the hands add: heavy and badly balanced weapons sway
function spreadRad(it) { const st = it.c.st, sway = Math.max(0, 55 - (st.ergo || 60)) / 60; return st.spread * (1 + sway) * (S.scope ? .85 : 1) / 100 / 25 / 2; }
function dryFire(it) {
  sfx('dry'); const c = it.c, bad = Object.entries(c.chains).find(([k, x]) => x.state === 'fail') || [null, { text: (c.issues.find(i => i[0] === 'fail') || [0, 'сборка не готова'])[1] }];
  const names = { mount: 'КРЕПЁЖ', feed: 'ПОДАЧА', power: 'ЭНЕРГИЯ', heat: 'ТЕПЛО', signal: 'СИГНАЛ' };
  say(`Сухой щелчок. ${bad[0] ? names[bad[0]] + ': ' : ''}${bad[1].text}. Верни оружие на тиски: нажми на верстак с ним в руках.`, 'error'); flag('dry');
}
function trigDown() {
  const it = handWeapon(); if (!it) return;
  if (it.broken) return say(`${it.name} №${it.no} — брак после пробы (${it.broken}). Не стреляет.`, 'error');
  const R = rangeFor(it), c = it.c;
  if (R.reload > 0) return;
  if (!c.ready) return dryFire(it);
  if (c.mode === 'kin' || c.mode === 'hyb') { S.trig = { kind: 'gun', n: c.st.burst ? 3 : c.st.auto ? 999 : 1, next: 0 }; return; }
  if (c.mode === 'beam') { if (R.over > 0) return say('Перегрев: эмиттер остывает.', 'error'); S.trig = { kind: 'beam', snd: loop('laser') }; R.cold = R.heat < .05; R.contT = 0; return; }
  if (c.mode === 'rail') { if (!it.ammo) return reloadHint(it); S.trig = { kind: 'charge', c: 0, snd: loop('charge') }; }
}
function trigUp() {
  const tr = S.trig; if (!tr) return; const it = handWeapon();
  if (tr.kind === 'gun') { if (tr.n === 999) S.trig = null; return; }
  S.trig = null; if (tr.snd) tr.snd.stop(); if (!it) return;
  if (tr.kind === 'charge') { coilGlow(it, 0); if (tr.c < .15) { sfx('dud'); return say('Заряд слишком мал: держи до полного.'); } fireRail(it, rangeFor(it), tr.c); }
  if (tr.kind === 'beam') beamFx(null);
}
function reloadHint(it) { sfx('dry'); say('Пусто. R — перезарядка.'); }
function reload() {
  const it = handWeapon(); if (!it || !it.mag) return; const R = rangeFor(it); if (R.reload > 0 || it.ammo === it.mag) return;
  R.reload = 1.4; sfx('reload'); after(1.4, () => { it.ammo = it.mag; R.reload = 0; mark('range'); }); mark('range');
}
function gunTick(dt) {
  const tr = S.trig, it = handWeapon(); if (!it) return; const R = rangeFor(it), st = it.c.st;
  tr.next -= dt; if (tr.next > 0) return;
  if (!it.ammo) { S.trig = null; return reloadHint(it); }
  fireBullet(it, R); tr.n--; tr.next = 60 / st.rate;
  if (tr.n <= 0) S.trig = null;
}
// bullet holes share two geometries and stay at most 60 on the range: the oldest fades first, so a long session never grows memory
const HOLE = { geo: [new T.CircleGeometry(.012, 10), new T.CircleGeometry(.03, 10)], list: [] };
function hitMark(pt, big, col) {
  const m = new T.Mesh(HOLE.geo[big ? 1 : 0], col ? M.scorch : M.hit); m.userData.shared = true; m.position.copy(pt); m.position.x += .025; m.rotation.y = Math.PI / 2; scene.add(m);
  const f = { o: m, life: 600, t: 0 }; fx.push(f); HOLE.list.push(f); if (HOLE.list.length > 60) { const old = HOLE.list.shift(); old.t = old.life; } return m;
}
function registerHit(R, h) {
  const id = h.object.userData.target;
  if (R.hits[id] !== undefined) {
    R.hits[id]++;
    if (id === 'p25') { const c = plates.p25.position; R.pts25.push([(h.point.z - c.z) * 100, (h.point.y - c.y) * 100]); }
    plates[id].material.emissive = new T.Color(0xffa040); plates[id].material.emissiveIntensity = .9; after(.12, () => { plates[id].material.emissiveIntensity = 0; });
    if (!TEST) setTimeout(() => sfx('clack', .5), Math.abs(h.point.x - P.x) / 340 * 1000);
  } else R.misses++;
  return id;
}
const LAST = { p10: 'попадание 10 м', p25: 'попадание 25 м', p50: 'попадание 50 м' };
function fireBullet(it, R) {
  const st = it.c.st, origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it));
  let hits = castRange(origin, dir), text = 'мимо', end = origin.clone().addScaledVector(dir, 110);
  R.shots++; it.ammo--; it.wear++; const vel = st.vel * (1 + (rand() - .5) * .016); R.vels.push(vel); R.energy.push(.5 * SC.hand.calM[it.w.parts.barrel.p.cal] * vel * vel);
  for (const h of hits) {
    const id = h.object.userData.target; end = h.point.clone();
    if (id === 'wall') { hitMark(h.point, false, st.pierce < 40); if (st.pierce >= 40) { R.pierced++; text = `пробил 40 мм (${fmt(st.pierce)} мм)`; continue; } text = `не пробил 40 мм: пули хватает на ${fmt(st.pierce)} мм`; break; }
    if (id === 'witness') { hitMark(h.point, false); continue; }
    const rid = registerHit(R, h); hitMark(h.point, false); text = LAST[rid] || 'в вал'; break;
  }
  R.last = text; const mz = muzzleWorld(it);
  if (it.c.mode === 'hyb') { tracer(mz, end, 0x7fd0ff, .006, .12); muzzleFlash(mz, .5, 0x9fdcff); coilGlow(it, 1); after(.08, () => coilGlow(it, 0)); coilRipple(it); sfx('crack', .6); }
  else { muzzleFlash(mz, it.w.parts.muzzle && it.w.parts.muzzle.type === 'brake' ? .9 : .6, 0xffc070); sfx('shot'); }
  S.recoil = clamp(st.recoil / 3.5, .25, 2.6); chronoBlink(); flag('shot');
  if (text.startsWith('пробил')) { flag('pierced'); flag('pierced_' + it.c.mode); }
  mark('range', 'pass'); checkTest(it, R);
}
function fireRail(it, R, c) {
  const st = it.c.st, origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it));
  const full = c >= .98, pierce = st.pierce * Math.sqrt(c); let hits = castRange(origin, dir), end = origin.clone().addScaledVector(dir, 110), text = 'мимо';
  R.shots++; it.ammo--; it.wear++; if (full) { R.full++; R.energy.push(st.energy * (1 + (rand() - .5) * .02)); R.vels.push(st.vel * (1 + (rand() - .5) * .01)); }
  for (const h of hits) {
    const id = h.object.userData.target; end = h.point.clone();
    if (id === 'wall') { hitMark(h.point, true, pierce < 40); if (pierce >= 40) { R.pierced++; text = `пробил 40 мм (${fmt(pierce)} мм)`; continue; } text = `не пробил: ${fmt(pierce)} мм из 40, заряд ${Math.round(c * 100)}%`; break; }
    if (id === 'witness') { hitMark(h.point, true); continue; }
    const rid = registerHit(R, h); hitMark(h.point, true); text = LAST[rid] || 'в вал'; break;
  }
  R.last = text; const mz = muzzleWorld(it); tracer(mz, end, 0x7fd0ff, .02 + .02 * c, .5); muzzleFlash(mz, 1.2 * c + .3, 0x9fdcff);
  sfx(full ? 'crack' : 'zap'); S.recoil = clamp(st.recoil / 2 * c, .3, 2.8); S.shake = .25 * c; chronoBlink(); flag('shot');
  if (text.startsWith('не пробил')) say(`Не пробил: ${text.slice(11)}.`);
  if (text.startsWith('пробил')) { flag('pierced'); flag('pierced_rail'); say(`Пробил сталь 40 мм: ${fmt(pierce)} мм. Свидетель за плитой пробит.`); }
  mark('range', 'pass'); checkTest(it, R);
}
function beamTick(it, R, dt) {
  const st = it.c.st; let heatRate = st.heatKw > st.diss ? (st.heatKw - st.diss) / st.hcap : 0;
  R.heat += dt * heatRate; R.beam += dt; R.contT += dt; it.wear += dt * 5;
  if (S.trig.snd) S.trig.snd.set(R.heat * .4);
  const origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it) * .6), hits = castRange(origin, dir), h = hits[0];
  const end = h ? h.point : origin.clone().addScaledVector(dir, 100);
  if (h) { const id = h.object.userData.target; R.last = ({ p10: 'луч на 10 м', p25: 'луч на 25 м', p50: 'луч на 50 м', wall: 'луч на стали' })[id] || 'луч мимо'; if (plates[id]) { plates[id].material.emissive = new T.Color(0xff6a2a); plates[id].material.emissiveIntensity = 1.2; after(.1, () => { plates[id].material.emissiveIntensity = 0; }); } }
  beamFx(muzzleWorld(it), end, st.beam);
  const cut = st.cut ? st.cut / 100 : 1;
  if (R.heat >= cut) {
    if (R.cold) R.heatMeas = R.contT; S.trig.snd.stop(); S.trig = null; beamFx(null);
    if (st.cut) { R.heat = cut; R.over = .6; sfx('beep'); say(`Отсечка ${st.cut}%: плата сняла сигнал через ${fmt(R.contT, 1)} с. Эмиттер цел.${R.beam < 4 && !it.measured ? " Отпусти и нажми снова: стенду нужно 4 с луча." : ""}`); (it.model || flag('cutoff_fired')); }
    else { R.heat = 1; R.over = 2.4; sfx('hiss'); say(`Перегрев через ${fmt(R.contT, 1)} с непрерывного луча. Эмиттер остывает.`); }
  }
  flag('beam'); if (R.contT >= 10 && R.heat < .99) flag('beam10'); mark('range'); checkTest(it, R);
}
function checkTest(it, R) {
  if (R.done || it.measured) return;
  const st = it.c.st, n = (x, k = .01) => x * (1 + (rand() - .5) * 2 * k), avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const grp = () => { let m = 0; const p = R.pts25; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) m = Math.max(m, Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1])); return m; };
  let meas = null; const md = it.c.mode;
  if ((md === 'kin' || md === 'hyb') && R.shots >= 5 && R.hits.p25 >= 3) meas = { vel: avg(R.vels), energy: avg(R.energy), rate: n(st.rate), spread: Math.max(grp(), 1) };
  if (md === 'beam' && R.beam >= 4) meas = { beam: n(st.beam), over: R.heatMeas || (st.over === Infinity ? Infinity : n(st.over, .03)), spread: n(st.spread, .04) };
  if (md === 'rail' && R.shots >= 3 && R.full >= 1) meas = { energy: avg(R.energy), vel: avg(R.vels), charge: n(st.charge), spread: R.pts25.length >= 3 ? Math.max(grp(), .8) : n(st.spread, .04) };
  if (meas) {
    // a model from the stand counts for lesson 1 only: the course's own steps need the player's own build
    it.measured = meas; R.done = true; sfx('win'); if (it.model) flag('measured_model'); else { flag('measured'); flag('measured_' + md); if (it.w.housing.p.size >= 2) flag('measured_' + md + '_2'); if (it.w.parts.logic && md === 'beam' && st.cut) flag('measured_beam_logic'); if (it.tier === 'frontier') flag('measured_frontier'); }
    const k = md === 'beam' ? 'beam' : 'vel', dev = Math.abs(meas[k] / (md === 'beam' ? st.beam : st.vel) - 1) * 100;
    mark('pass', 'range', 'goal'); say(`Испытание пройдено. Стенд намерил ${md === 'beam' ? fmtP(meas.beam) : fmt(meas.vel) + ' м/с'}, предсказание ${md === 'beam' ? fmtP(st.beam) : fmt(st.vel) + ' м/с'}: расхождение ${fmt(dev, 1)}%. Дальше камера пробы у левой стены.`);
    journal(`${it.name} №${it.no}: испытание на стенде пройдено.`);
  }
}

// ---------- proof chamber ----------
function proofAct() {
  const it = S.proof.item, hw = handWeapon();
  if (S.proof.busy) return say('Идёт проба.');
  if (hw) {
    if (it) return say('В камере уже стоит оружие.', 'error');
    if (hw.broken) return say('Это брак: верни его на тиски и замени сгоревшую деталь.', 'error');
    if (!hw.measured) return say(`Сначала испытание на стенде: проба идёт после замеров.`, 'error');
    if (hw.proof && hw.proof.ok) return say(`${hw.name} №${hw.no} уже прошёл пробу.`);
    S.hand.pop(); handView(); S.proof.item = hw; hw.group.position.set(0, 0, 0); hw.group.rotation.set(0, 0, 0); pcMount.add(hw.group); hw.where = 'в камере пробы';
    sfx('clack'); flag('proof_loaded'); mark('goal'); return say('Закреплено в камере. Пульт за щитом, в двух шагах: красная кнопка, выстрел на 125% давления. Смотри в щель или в картинку камеры.');
  }
  if (S.hand.length) return say('Руки заняты.', 'error');
  if (!it) return say('Камера пуста. Принеси оружие после испытания на стенде.');
  if (!it.proof) return say('Оружие в камере ждёт пробы: красная кнопка на пульте за щитом.');
  pcMount.remove(it.group); S.proof.item = null; it.where = 'в руках'; handPush({ kind: 'weapon', item: it }); sfx('pick');
  say(it.broken ? `Брак: ${it.broken}. Верни на тиски, выкрути сгоревшую деталь и поставь новую. Паспорт получит новую редакцию.` : 'Проба выдержана. Дальше клеймо: пресс справа от камеры.');
}
const burnt = std({ color: 0x2a1a14, roughness: .9, metalness: .3, emissive: 0x401006, emissiveIntensity: .8 });
function burnPart(it, uid) { const pt = partByUid(it.w, uid); if (!pt) return; pt.mesh.traverse(c => { if (c.isMesh) c.material = burnt; }); pt.mesh.scale.setScalar(1.08); pt.burnt = true; }
function proofFire() {
  const it = S.proof.item;
  if (!it) return say('Камера пуста.', 'error');
  if (S.proof.busy) return;
  if (it.proof) return say('Проба уже была: забери оружие из камеры.');
  S.proof.busy = true; sfx('hiss'); mark('goal', 'pip'); S.pipProof = 3.2; lookProofLamp(true);
  [.5, 1, 1.5].forEach(t => after(t, () => sfx('beep')));
  after(2, () => {
    const r = proofEval(it.w, it.c); it.proof = r; S.proof.busy = false; it.wear++; after(1.2, () => lookProofLamp(false));
    S.slow = .2; S.slowT = 1.1; sfx(r.ok ? 'boom' : 'fail'); if (!TEST) { pcFlash.intensity = 40; after(.15, () => { pcFlash.intensity = 2.2; }); }
    S.shake = .2; flag('proof_any');
    const mz = muzzleWorld(it); muzzleFlash(mz, 1.4, 0xffb070);
    if (r.ok) { sfx('ok'); flag('proof_ok'); say(`Проба 125%: выдержал. Забери ${it.name} №${it.no} и неси под клеймо.`); journal(`${it.name} №${it.no}: проба 125% выдержана.`); }
    else { it.broken = r.why; burnPart(it, r.uid); spark(pcMount.getWorldPosition(new T.Vector3()), 14, 0xffa040); say(`Брак: ${r.why}. Проба называет деталь: замени её и испытай снова.`, 'error'); journal(`${it.name} №${it.no}: брак на пробе, ${r.why}.`); flag('proof_fail'); }
    mark('pass', 'goal');
  });
}
function stampAct() {
  const it = handWeapon();
  if (!it) return say('Под клеймо кладут оружие после пробы.', 'error');
  if (it.stamp) return say(`Уже стоит клеймо ${it.stamp}.`);
  if (!it.proof) return say(`Клеймо ставят только после пробы 125%. ${it.measured ? 'Камера пробы рядом.' : 'Сначала стенд, потом проба.'}`, 'error');
  if (!it.proof.ok) return say('Брак клеймо не получает.', 'error');
  stampRam.position.y = 1.25; after(.25, () => { stampRam.position.y = 1.85; });
  grantStamp(it); sfx('stamp'); say(`Клеймо ${it.stamp}. ${it.name} №${it.no} теперь вещь стандарта: паспорт на доске у пирамиды.`);
}
function grantStamp(it) { it.stamp = 'СТ-К-' + pad(it.no); putProofMark(it); HERO.wait = .2; HERO.at = typeof performance !== 'undefined' && !TEST ? performance.now() + 200 : 0; HERO.next = it; flag('stamped'); if (it.scale === 'ship') { flag('ship_stamp'); flag('ship_stamp_' + it.mode); } mark('pass', 'goal'); journal(`${it.name} №${it.no}: клеймо ${it.stamp}.`); }

// ---------- ship guns: test, proof, stamp from the pult ----------
function shipGun() { const w = S.wpn.ship, it = w.item; return it && it.sig === signature(w) ? it : null; }
function doorTo(open, then) {
  if (S.door === (open ? 1 : 0)) return then && then();
  const snd = loop('door'); S.doorT = open ? 1 : 0; sfx('hiss');
  after(2.4, () => { snd.stop(); S.door = S.doorT; sfx('thud'); if (then) then(); });
}
function shipMuzzle() { const w = S.wpn.ship; w.group.updateMatrixWorld(true); return w.group.localToWorld(muzzleLocal(w)); }
function pultAct(id) {
  if (S.ship && S.ship.busy) return say('Идёт работа с орудием: дождись конца.');
  if (S.bayBusy) return say('Створ занят: дождись конца переноса.');
  if (id === 'pult_mount') return bayMount();
  if (id === 'pult_back') return bayBack();
  const w = S.wpn.ship, it = shipGun();
  // v4.3: the test and the proof happen on the test bay's stand; a gun still on the cradle goes there first
  if (it && (id === 'pult_test' || id === 'pult_proof') && !onStand() && !(id === 'pult_test' && it.measured) && !(id === 'pult_proof' && (!it.measured || it.proof))) return bayMount(() => pultAct(id));
  if ((id === 'pult_test' || id === 'pult_proof') && it && onStand() && inBay()) return say('Стреляют только из поста испытаний или из цеха, при опущенном стекле: зайди в пост или выйди из створа.', 'error');
  if (!it) return say(w.housing ? (w.item ? 'Сборка изменилась после приёмки: войди в стапель и нажми «Принять орудие» заново.' : 'Орудие не принято: войди в стапель и нажми «Принять орудие».') : 'На стапеле нет орудия.', 'error');
  const c = it.c, st = c.st;
  if (id === 'pult_test') {
    if (it.broken) return say('Это брак после пробы: замени деталь на стапеле.', 'error');
    if (it.measured) return say('Испытание уже пройдено: замеры в паспорте. Дальше ПРОБА 125%.');
    if (!c.ready) { sfx('dry'); const bad = Object.values(c.chains).find(x => x.state === 'fail'); return say(`Орудие не готово: ${bad ? bad.text : 'есть ошибка в сборке'}.`, 'error'); }
    S.ship = { item: it, busy: true, pts: [], vels: [], energy: [], shots: 0, beam: 0, phase: 'Открываю створ' }; mark('ship'); S.pipShip = 1;
    say(`Испытание ${it.name}: открываю створ, цель — остов «Борей» в 320 м.`);
    bayFire(() => shipSalvo(it, () => { doorTo(false);
      const R = S.ship, avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; let g = 0;
      for (let i = 0; i < R.pts.length; i++) for (let j = i + 1; j < R.pts.length; j++) g = Math.max(g, Math.hypot(R.pts[i][0] - R.pts[j][0], R.pts[i][1] - R.pts[j][1]));
      it.measured = c.mode === 'beam' ? { beam: st.beam * (1 + (rand() - .5) * .02), over: st.over, spread: st.spread } : { energy: avg(R.energy), vel: avg(R.vels), rate: st.rate, charge: st.charge, spread: Math.max(g * 300 / HULK.x, 1) };
      R.busy = false; R.phase = 'Испытание пройдено'; S.pipShip = 0; sfx('win'); flag('ship_measured'); mark('ship', 'pass', 'goal');
      say(`Испытание пройдено: ${R.shots || 1} ${c.mode === 'beam' ? 'импульс' : 'выстрелов'}. Дальше ПРОБА 125%.`); journal(`${it.name} №${it.no}: испытание у створа пройдено.`);
    }));
    return;
  }
  if (id === 'pult_proof') {
    if (!it.measured) return say('Сначала ИСПЫТАНИЕ: проба идёт после замеров.', 'error');
    if (it.proof) return say(it.proof.ok ? 'Проба уже выдержана. Дальше КЛЕЙМО.' : 'Проба не выдержана: замени деталь на стапеле.');
    S.ship = Object.assign(S.ship || {}, { item: it, busy: true, phase: 'Проба 125%' }); mark('ship');
    say('Проба 125%: один выстрел усиленным зарядом в улавливатель за створом.');
    [.4, .8, 1.2].forEach(t => after(t, () => sfx('beep')));
    bayFire(() => after(1.6, () => { after(1.2, () => doorTo(false));
      const r = proofEval(w, c); it.proof = r; S.ship.busy = false; muzzleFlash(shipMuzzle(), 4, 0xffc070); sfx(r.ok ? 'boom' : 'fail'); S.shake = .35; S.slow = .25; S.slowT = .8;
      if (r.ok) { flag('ship_proof_ok'); S.ship.phase = 'Проба выдержана'; say('Проба 125%: выдержало. Дальше КЛЕЙМО.'); journal(`${it.name} №${it.no}: проба 125% выдержана.`); }
      else { S.ship.phase = 'Брак'; it.broken = r.why; burnPart(it, r.uid); spark(shipMuzzle(), 20, 0xffa040); say(`Брак: ${r.why}. Замени деталь на стапеле и прими орудие заново.`, 'error'); journal(`${it.name} №${it.no}: брак на пробе, ${r.why}.`); }
      mark('ship', 'pass', 'goal');
    }));
    return;
  }
  if (id === 'pult_stamp') {
    if (it.stamp) return say(`Клеймо уже стоит: ${it.stamp}.`);
    if (!it.proof || !it.proof.ok) return say('Клеймо ставят только после выдержанной пробы.', 'error');
    grantStamp(it); sfx('stamp'); crateUp(it); if (S.ship) S.ship.phase = 'Модуль стандарта'; mark('ship');
    say(`Клеймо ${it.stamp}. «${it.name}» в упаковке модуля стандарта: на корабле его ставят в гнездо ${SC.ship.size[w.housing.p.size - 1]} так же быстро, как любой модуль (решение 10).`);
  }
}
function shipSalvo(it, done) {
  const c = it.c, st = c.st, R = S.ship;
  if (c.mode === 'kin' || c.mode === 'hyb') { R.phase = 'Очередь'; mark('ship'); const dt = 60 / Math.min(st.rate, 600), n = 10; for (let i = 0; i < n; i++) after(.5 + i * dt, () => shipShot(it)); after(.5 + n * dt + 1.2, done); }
  else if (c.mode === 'rail') {
    let t = .3; const n = 3, ch = Math.min(st.charge, 12);
    for (let i = 0; i < n; i++) { after(t, () => { R.phase = `Заряд ${i + 1} из 3`; R.charging = { t0: S.clock, dur: ch, snd: loop('charge') }; mark('ship'); }); t += ch; after(t, () => { R.charging.snd.stop(); R.charging = null; shipShot(it); }); t += .7; }
    after(t + .6, done);
  } else {
    R.phase = 'Луч'; const dur = Math.min(3, st.over === Infinity ? 3 : st.over); const snd = loop('laser'); R.beamOn = true;
    after(dur, () => { snd.stop(); R.beamOn = false; beamFx(null); R.shots = 1; done(); });
  }
}
function shipShot(it) {
  const st = it.c.st, R = S.ship, mz = shipMuzzle();
  const rad = (st.spread / 100) / 300 / 2, r = Math.sqrt(rand()) * rad, a = rand() * 6.283;
  const dy = Math.sin(a) * r * HULK.x, dz = Math.cos(a) * r * HULK.x; R.pts.push([dz * 100, dy * 100]);
  const hit = new T.Vector3(HULK.x - 1.1, mz.y + dy, mz.z + dz), rail = it.c.mode === 'rail';
  R.shots++; it.wear++; R.vels.push(st.vel * (1 + (rand() - .5) * .016)); R.energy.push(st.energy * (1 + (rand() - .5) * .02));
  tracer(mz, hit, rail || it.c.mode === 'hyb' ? 0x7fd0ff : 0xffb060, rail ? .09 : .04, rail ? .7 : .25); bayGates(st.vel, mz);
  muzzleFlash(mz, 3, rail ? 0x9fdcff : 0xffc070); it.group.position.x -= 0; sfx(rail ? 'boom' : 'ap'); S.shake = rail ? .3 : .08;
  after(HULK.x / st.vel, () => hulkImpact(hit, rail ? 3 : 1.4)); mark('ship');
}
function hulkImpact(p, s) {
  if (TEST) return; const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: 0xffd090, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  sp.position.copy(p); sp.scale.setScalar(s * 6); scene.add(sp); fx.push({ o: sp, life: .7, t: 0, grow: 1.5 });
  const scar = new T.Mesh(new T.CircleGeometry(s * .35, 12), new T.MeshBasicMaterial({ color: 0x1a120d, fog: false })); scar.position.copy(p); scar.position.x -= .01; scar.rotation.y = -Math.PI / 2; scene.add(scar);
}
const crateMat = std({ color: 0x55663a, roughness: .7, metalness: .2 }), crateShell = new T.MeshBasicMaterial({ color: 0x9bb85a, transparent: true, opacity: .06, depthWrite: false });
function crateUp(it) {
  const w = it.w; w.group.updateMatrixWorld(true); const b = new T.Box3().setFromObject(w.group), s = new T.Vector3(); b.getSize(s); const c = new T.Vector3(); b.getCenter(c); w.group.worldToLocal(c);
  const g = new T.Group(); g.position.copy(c); const L = Math.max(s.x, s.z), H = s.y;
  // a transport frame, not a debug box (critique §4.10): twelve painted rails and a faint shell, so it reads as a crate
  const X = Math.min(s.x, s.z) + .3, Y = H + .3, Z = L + .3, t = .05;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    box(t, Y, t, crateMat, a * X / 2, 0, b * Z / 2, g, false); box(X, t, t, crateMat, 0, a * Y / 2, b * Z / 2, g, false); box(t, t, Z, crateMat, a * X / 2, b * Y / 2, 0, g, false);
  }
  const shell = new T.Mesh(new T.BoxGeometry(X, Y, Z), crateShell); shell.renderOrder = 2; g.add(shell);
  const lab = board(1.3, .32, 512, signDraw(`МОДУЛЬ СТ · ${it.name}`, `№${it.no} · клеймо ${it.stamp}`, '#ece7dc', '#20281c', '#9bb85a'));
  lab.position.set(0, H / 2 + .3, 0); lab.rotation.y = Math.PI / 2; g.add(lab); lab.userData.redraw();
  w.group.add(g); it.crate = g;
}
function shipBeamTick() {
  const R = S.ship; if (!R || !R.beamOn) return; const mz = shipMuzzle(), end = new T.Vector3(HULK.x - 1.1, mz.y, mz.z); beamFx(mz, end, R.item.c.st.beam); if (!TEST && rand() < .2) hulkImpact(end, .6);
}

// ---------- effects ----------
const fx = [];
// one flash light for every shot, made once: adding a light per shot recompiles every shader in the scene (critique §4.12)
const flashLight = new T.PointLight(0xffc070, 0, 8, 2); scene.add(flashLight); let flashFx = null;
function muzzleFlash(p, k, col) {
  if (TEST) return; flashLight.color.setHex(col); flashLight.distance = 6 + 4 * k; flashLight.position.copy(p);
  if (flashFx) { flashFx.t = 0; flashFx.light = 14 * k; } else { flashFx = { o: flashLight, life: .06, t: 0, light: 14 * k, keep: 1 }; fx.push(flashFx); }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: col, blending: T.AdditiveBlending, depthWrite: false })); sp.position.copy(p); sp.scale.setScalar(.18 * k + .06); scene.add(sp); fx.push({ o: sp, life: .07, t: 0 });
}
function tracer(a, b, col, r, life) {
  if (TEST) return; const len = a.distanceTo(b), g = new T.CylinderGeometry(r, r, len, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -len / 2);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  m.position.copy(a); m.lookAt(b); m.rotateY(Math.PI); scene.add(m); fx.push({ o: m, life, t: 0, fade: 1 });
}
let beamMesh = null, beamSpot = null;
function beamFx(a, b, kw) {
  if (TEST) return;
  if (!beamMesh) {
    const g = new T.CylinderGeometry(1, 1, 1, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -.5);
    beamMesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false })); scene.add(beamMesh);
    beamSpot = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: 0xff7a3a, blending: T.AdditiveBlending, depthWrite: false, fog: false })); scene.add(beamSpot);
    beamSpot.add(new T.PointLight(0xff6a2a, 3, 3, 2));
  }
  beamMesh.visible = beamSpot.visible = !!a; if (!a) return;
  const r = clamp(.003 + Math.sqrt(kw || 3) * .0015, .003, .12);
  beamMesh.position.copy(a); beamMesh.lookAt(b); beamMesh.rotateY(Math.PI); beamMesh.scale.set(r, r, a.distanceTo(b)); beamSpot.position.copy(b); beamSpot.scale.setScalar((.18 + rand() * .12) * (1 + r * 20));
}
function coilGlow(it, c) {
  railGap(it, c);
  const pt = it.w.parts.cap || it.w.parts.aux && it.w.parts.aux.type === 'cap' && it.w.parts.aux || it.w.parts.muzzle; if (!pt) return;
  pt.mesh.traverse(x => { if (x.isMesh && x.material.emissive) { if (!x.userData.own) { x.material = x.material.clone(); x.userData.own = 1; } x.material.emissive.setHex(0x3aa8ff); x.material.emissiveIntensity = c * 2.2; } });
}
function spark(p, n, col, quiet) {
  if (TEST) return; for (let i = 0; i < n; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: col, blending: T.AdditiveBlending, depthWrite: false })); s.position.copy(p); s.scale.setScalar(.03); scene.add(s); fx.push({ o: s, life: .35 + rand() * .3, t: 0, v: new T.Vector3((rand() - .5) * 2, rand() * 2, (rand() - .5) * 2), g: 1 }); }
  if (!quiet) sfx('spark');
}
function chronoBlink() { chronoLed.material = M.lampC; after(.08, () => { chronoLed.material = M.lampO; }); }
