
// ---------- the model stand: ready, tested models in profile on the left wing (ТЗ 4.3, решения 2 и 4) ----------
// A model is an ordinary weapon item, built from the same parts a player makes, every screw at torque, every cable in.
// Path 1: take it and go to the range. Path 2: put it in the vise and lay it apart (centre: the arms, frontier: by hand),
// then put it back together. Path 3: start from any model or an empty vise and change what you like.
// Models carry their own numbers (М-1…) so the serials of what the player builds still start at №1.
const MODELS = [
  { key: 'pistol', no: 101, size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['shroud', null, null, 'shroud']] },
  { key: 'smg', no: 102, size: 2, parts: [['barrel', 'barrel', { cal: 1, len: .2 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag9'], ['muzzle', 'brake', { ports: 3 }], ['shroud', null, null, 'shroud']] },
  { key: 'automat', no: 103, size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .42 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope'], ['shroud', null, null, 'shroud']] },
  { key: 'marksman', no: 104, size: 3, parts: [['barrel', 'barrel', { cal: 2, len: .62 }, 'steel', 2], ['action', 'action', { kind: 0 }, 'steel', 2], ['feed', null, null, 'mag127'], ['stock', 'stock', { len: .34 }], ['muzzle', 'brake', { ports: 6 }], ['optic', null, null, 'scope8'], ['shroud', null, null, 'shroud']] },
  { key: 'laser', no: 105, size: 2, parts: [['barrel', 'emitter', { turns: 6 }, 'copper'], ['cool', 'cooler', { fins: 8 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['power', null, null, 'cell'], ['muzzle', 'lens', {}, 'ceram'], ['shroud', null, null, 'shroud']],
    cables: [['power', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'barrel', 'sig'], ['barrel', 'hout', 'cool', 'hin']], logic: { cut: 80 } },
  { key: 'rail', no: 106, size: 2, parts: [['barrel', 'rails', { len: .6 }, 'wcu'], ['action', 'action', { kind: 1 }], ['feed', null, null, 'magS'], ['cap', 'cap', { size: 3 }, 'copper', 2], ['power', null, null, 'cell2'], ['cool', 'cooler', { fins: 6 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['stock', 'stock', { len: .3 }], ['shroud', null, null, 'shroud']],
    cables: [['power', 'pout', 'cap', 'pin'], ['cap', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'cap', 'sig'], ['barrel', 'hout', 'cool', 'hin']] },
];
const STANDING = [];   // the models, by stand slot
function buildModel(spec) {
  const w = { scale: 'hand', housing: null, parts: {}, cables: [], logic: Object.assign({ mode: 1, cut: 0, auto: false }, spec.logic || {}), group: new T.Group(), item: null, rings: {}, anim: [] };
  const hs = makePart('housing', { size: spec.size }, 'steel', 1, 'hand'); w.housing = hs; hs.where = 'bench'; w.group.add(hs.mesh);
  const H = housingDef('hand', spec.size); hs.ports = Object.assign({ trig: ['signal', 'out', H.trig[0], H.trig[1], H.trig[2]] }, hs.ports); addFixtures(w, hs);
  for (const [sock, type, p, x, gi] of spec.parts) {
    const pt = type ? makePart(type, p, x || 'steel', gi === undefined ? 1 : gi, 'hand') : makeStd(x);
    pt.screws.forEach(s => { s.state = 'ok'; s.t = .87; });
    w.parts[sock] = pt; pt.where = 'bench'; pt.sock = sock; w.group.add(pt.mesh); const so = socketPos(w, sock); pt.mesh.position.set(so[0], so[1], so[2]); addFixtures(w, pt);
  }
  if (w.parts.barrel && w.parts.muzzle) { const so = socketPos(w, 'muzzle'); w.parts.muzzle.mesh.position.set(so[0], so[1], so[2]); }
  if (w.parts.shroud) refitShroud(w);
  for (const [a, ap, b, bp] of spec.cables || []) { const A = a === '$trig' ? hs : w.parts[a], Bp = w.parts[b]; const c = { a: [A.uid, ap], b: [Bp.uid, bp], link: (A.ports[ap] || [])[0], mesh: null }; w.cables.push(c); cableMesh(w, c); }
  const c = compute(w), it = { no: spec.no, model: spec.key, scale: 'hand', rev: 1, sig: signature(w), log: [], w, c, kg: c.kg, name: weaponClass(w, c), role: weaponRole(w, c), rows: statRows(c, 'hand'), declared: JSON.parse(JSON.stringify(c.st)), mode: c.mode, group: w.group };
  it.parts = [w.housing, ...Object.values(w.parts)].map(partLine); it.mag = c.st.mag || 0; it.ammo = it.mag; it.wear = 0;
  it.proof = { ok: true, model: true }; it.stamp = 'СТ-К-М' + (spec.no - 100); it.where = 'на стенде'; it.tier = 'center'; it.serial = 'КС4-М' + (spec.no - 100); w.item = it;
  return it;
}
// a model hangs in profile, muzzle to the left, its middle on the slot's anchor
function standHang(i, it) {
  const s = BENCH.standSlots[i]; s.item = it; STANDING[i] = it; const g = it.group, q1 = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0));
  const was = rooted(g) && g.parent !== s.anchor, keepP = g.position.clone(), keepQ = g.quaternion.clone(), keepPar = g.parent;
  g.scale.setScalar(1); g.position.set(0, 0, 0); g.quaternion.identity(); const rc = localBox(g).getCenter(new T.Vector3()).applyQuaternion(q1), p1 = new T.Vector3(-rc.x, -rc.y, .012);
  g.position.copy(keepP); g.quaternion.copy(keepQ);
  // from the hands or the vise back onto the peg along a visible path; at start-up straight onto it
  if (was) { flag('model_hung'); if (keepPar) keepPar.add(g); flyPart({ mesh: g, uid: 'model' + it.no, screws: [] }, s.anchor, p1, q1, 1, { kind: 'stand' }); }
  else { s.anchor.add(g); g.position.copy(p1); g.quaternion.copy(q1); }
  it.where = 'на стенде'; standTag(i); mark('goal');
}
function standTag(i) {
  const s = BENCH.standSlots[i], it = s.item || s.left;
  if (!s.tag) { s.tag = board(.34, .044, 900, (g, w, h) => drawStandTag(g, w, h, i), BENCH.stand); s.tag.position.set(STAND.w / 2 - .2, s.y - .1, -.315); }
  s.tag.userData.redraw();
}
// the model's card: its role's colour, three bars of what it does (hit, rate, accuracy), the name and calibre small
function drawStandTag(g, w, h, i) {
  const s = BENCH.standSlots[i], it = s.item || s.left; g.fillStyle = '#10161c'; g.fillRect(0, 0, w, h); if (!it) return;
  const col = roleColor(it.role), st = it.c.st, cal = it.w.parts.barrel && it.w.parts.barrel.type === 'barrel' ? calName('hand', it.w.parts.barrel.p.cal) : it.mode === 'beam' ? 'луч' : 'болванка';
  g.fillStyle = s.item ? col : '#33404c'; g.fillRect(0, 0, h * .14, h);
  const bars = [statFrac('energy', st.energy || (st.beam || 0) * 1000), statFrac('rate', st.rate || 0), statFrac('spread', st.spread)];
  bars.forEach((f, j) => { const y = h * (.18 + j * .27); g.fillStyle = '#26303b'; g.fillRect(w * .62, y, w * .34, h * .16); g.fillStyle = s.item ? col : '#56626e'; g.fillRect(w * .62, y, w * .34 * (f || 0), h * .16); });
  g.fillStyle = s.item ? '#e9e4d8' : '#7d8a95'; g.font = `600 ${h * .3}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(it.name, h * .3, h * .34);
  g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .22}px ${MONO}`; g.fillText(`${it.role} · ${cal}`, h * .3, h * .72);
}
// the role a model has in its passport; stage 5 fills it from the parts (weaponRole), until then the class name
function roleName(it) { return weaponRole(it.w, it.c) || ''; }
function buildStand() { MODELS.forEach((spec, i) => standHang(i, buildModel(spec))); standDress(); }
// what a freshly built console needs from the game: click targets on the stand, the button, the drawer, the cabinet's modules
function standDress() {
  BENCH.standSlots.forEach((s, i) => { const hit = box(STAND.w - .1, STAND.dy * .92, .12, HIDE, 0, s.y - .045, -.26, BENCH.stand, false); pickable(hit, 'stand:' + i, 1); bpick(hit, 'stand:' + i, 1); standTag(i); });
  bpick(BENCH.stripBtn, 'strip_model', 3); BENCH.drawer.children.filter(c => c.userData.pick === 'drawer').forEach(c => bpick(c, 'drawer', 1));
  for (const sl of BENCH.stdSlots) for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sl.sid); m.rotation.y = Math.PI / 2; BENCH.stdCab.add(m); const lb = localBox(m); m.position.set(sl.x + (k - 1) * .095, sl.y - lb.min.y + .002, -.14); }
}
// ---------- the tier: centre or frontier (ТЗ 4.6, принцип 6) ----------
// One shop, one switch in the slice's menu: the console is rebuilt in the other tier's look and everything on it moves
// over: the models onto the new pegs, the parts onto the new rack, the build stays in the vise. The player's actions do
// not change; at the frontier nothing holds a part but the vise and the pad, and no hologram hints anything.
function setTier(t) {
  if (t === BENCH.tier) return; if (STRIP.on) return say('Дождись конца разбора.', 'error');
  for (const a of ARMS.list) if (a.state !== 'idle') { if (a.hole) capOpen(a.hole, false); a.pt = null; a.wasPt = null; a.state = 'idle'; a.g.visible = false; }
  const old = BENCH.g, inOld = m => { for (let o = m; o; o = o.parent) if (o === old) return true; return false; };
  for (const b of BATCH.buckets) if (b.mesh && b.list.some(inOld)) batchDissolve(b);
  for (const s of BENCH.standSlots) if (s.item) s.anchor.remove(s.item.group);
  for (const pt of S.tray.hand) if (pt.mesh.parent && inOld(pt.mesh)) pt.mesh.parent.remove(pt.mesh);
  S.flights = S.flights.filter(f => !inOld(f.parent)); unpick(old); bunpick(old); scene.remove(old);
  const keep = BENCH.standSlots.map(s => [s.item, s.left]); BENCH.tier = t; BENCH.drawerOpen = false; buildBench(t);
  keep.forEach(([it, left], i) => { const s = BENCH.standSlots[i]; s.left = left; if (it) standHang(i, it); }); standDress();
  if (S.grab) { S.grab = null; } for (const pt of S.tray.hand) { pt.held = false; pt.presentSock = null; } clearModelGhosts(); if (t !== 'center') STRIP.plan = null; if (ghostG) showExample(false);
  layoutTray('hand'); rackLights(); showRings(); rackHover(null); buildMfds(); mark('bench', 'goal', 'course'); flag('tier_' + t); BV.fitT = 0;
  if (typeof document !== 'undefined' && !TEST) { const b = $('tierBtn'); if (b) b.textContent = t === 'center' ? 'Верстак: центр' : 'Верстак: фронтир'; }
  say(t === 'center' ? 'Центральный мир: руки из гнёзд держат детали, голограммы показывают место и порядок.' : 'Фронтир: тиски, зажимы, лампа и твои руки. Рук и голограмм нет, всё остальное то же.');
}
// take a model off the stand into the hands, or hang the one in the hands back on its own peg
function standAct(i) {
  const s = BENCH.standSlots[i], hw = handWeapon();
  if (S.mode === 'hand') return standToVise(i);
  if (hw && hw.model) {
    const home = STANDING.indexOf(hw) >= 0 ? STANDING.indexOf(hw) : i; if (BENCH.standSlots[home].item) return say('Это место на стенде занято.', 'error');
    S.hand.pop(); handView(); standHang(home, hw); BENCH.standSlots[home].left = null; sfx('clack'); return say(`${hw.name} снова на стенде.`);
  }
  if (!s.item) return say(s.left ? `${s.left.name}: сейчас ${s.left.where}.` : 'Пустое место на стенде.');
  if (S.hand.length) return say('Руки заняты: положи то, что держишь (Q).', 'error');
  const it = s.item; s.anchor.remove(it.group); s.item = null; s.left = it; it.where = 'в руках'; standTag(i);
  handPush({ kind: 'weapon', item: it }); sfx('pick'); flag('took_model');
  say(`${it.name}: готовая проверенная модель. Огневой рубеж в левом проёме — стреляй сразу. На верстаке её можно разобрать и собрать.`);
}
// at the bench a click on a model sends it from its peg into the empty vise: the arms carry it at the centre
function standToVise(i) {
  const s = BENCH.standSlots[i], it = s.item, w = S.wpn.hand;
  if (!it) return say(s.left ? `${s.left.name}: сейчас ${s.left.where}.` : 'Пустое место на стенде.');
  if (w.housing) return say('Тиски заняты: сними текущую сборку (рама снимается последней) или выйди и положи её в пирамиду.', 'error');
  if (S.grab) backToRack(S.grab);
  s.anchor.updateMatrixWorld(true); benchSmall.remove(w.group); S.wpn.hand = it.w; s.item = null; s.left = it; it.where = 'на тисках'; standTag(i);
  const H = housingDef('hand', it.w.housing.p.size), to = new T.Vector3(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008);
  const ghost = { mesh: it.group, uid: 'model' + it.no, screws: [] };
  if (BENCH.tier === 'center') armTake(ghost, 'model', { parent: benchSmall, p: to });
  flyPart(ghost, benchSmall, to, new T.Quaternion(), 1, { list: it.w.anim, kind: 'model', delay: BENCH.tier === 'center' ? .3 : 0, dur: .8, done: () => { sfx('vise'); armRelease(ghost); } });
  for (const k in it.w.parts) bpick(it.w.parts[k].mesh, 'inst:' + it.w.parts[k].uid, 1); bpick(it.w.housing.mesh, 'inst:' + it.w.housing.uid, 1); for (const k in it.w.parts) refixPick(it.w.parts[k]); refixPick(it.w.housing);
  it.w.cables.forEach(c => cableMesh(it.w, c)); flag('model_in_vise'); mark('bench', 'goal', 'course'); BV.fitT = 0;
  say(`${it.name} со стенда в тисках. ${BENCH.tier === 'center' ? '«Разобрать» у стенда — руки разложат детали по стойке.' : 'Разбирай руками: винты, потом детали.'} Или меняй, что хочешь: это путь 3.`);
}
buildStand();
// the three ways in, written where they are (ТЗ 4.3: видны в мире, без меню на весь экран)
{   const b = sign('2 · СОБРАТЬ МОДЕЛЬ  ·  3 · С НУЛЯ', 'модель в тиски и «Разобрать» · или своя сборка от станков', 1.7, .2, -6.05, 2.5, -1.7, 0, '#8fd3e0'); }
// the standard cabinet holds three of each module, standing on its shelf the way the shop's shelf shows them
for (const sl of BENCH.stdSlots) for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sl.sid); m.rotation.y = Math.PI / 2; BENCH.stdCab.add(m); const lb = localBox(m); m.position.set(sl.x + (k - 1) * .095, sl.y - lb.min.y + .002, -.14); }

// ---------- path 2 at the centre: «Разобрать» lays the model in the vise apart, one part at a time ----------
// The automation unclips the cables, the driver takes the screws out, and each part's own arm carries it to its row on
// the rack, about 0.85 s a part: a model of 8 parts takes about 7 s and the player watches every move (ТЗ 4.3: 5–10 s).
// The frame stays in the vise. Behind each part the socket keeps a hologram contour of what stood there (ТЗ принцип 2:
// голограмма только подсказывает место), so the player can put the model back together by hand.
const STRIP = { on: false, q: [], t: 0, t0: 0, dur: 0, step: .85, ghosts: null };
function stripModel() {
  const w = S.wpn.hand;
  if (S.mode !== 'hand') return say('Сначала положи модель в тиски: нажми на верстак с моделью в руках.', 'error');
  if (!w.housing || !Object.keys(w.parts).length) return say('В тисках нечего разбирать.', 'error');
  if (BENCH.tier !== 'center') return say('Здесь автоматики нет: выкрути винты и сними детали сам. Образец висит на стенде.', 'error');
  if (STRIP.on) return;
  if (S.grab) backToRack(S.grab);
  // remember what stood where, for the contours: the part, its socket and the cables between parts
  STRIP.plan = { parts: Object.keys(w.parts).map(k => [k, w.parts[k]]), cables: w.cables.map(c => ({ a: [...c.a], b: [...c.b], link: c.link })), housing: w.housing.uid };
  const first = { shroud: -2, muzzle: -1 }, order = Object.keys(w.parts).sort((a, b) => (first[a] || 0) - (first[b] || 0) || SOCK_ORDER.indexOf(b) - SOCK_ORDER.indexOf(a));
  STRIP.q = order; STRIP.on = true; STRIP.t = .25; STRIP.t0 = S.clock; LOOK.explode = 0; flag('strip_model'); sfx('detent');
  say(`Разбираю: ${order.length} ${order.length < 5 ? 'детали' : 'деталей'}, по одной, на стойку по рядам. Рама остаётся в тисках.`);
}
const SOCK_ORDER = ['barrel', 'action', 'feed', 'power', 'cap', 'aux', 'cool', 'logic', 'optic', 'stock', 'muzzle', 'shroud'];   // install order: the shroud last, so it comes off first
function stripTick(dt) {
  if (!STRIP.on) return; const w = S.wpn.hand; STRIP.t -= dt; if (STRIP.t > 0) return;
  const sock = STRIP.q.shift();
  if (!sock) { STRIP.on = false; STRIP.dur = S.clock - STRIP.t0; flag('stripped_model'); showModelGhosts(); say(`Разобрано за ${fmt(STRIP.dur, 1)} с. Контуры на раме показывают, куда вернуть каждую деталь. Собирай: нажми на деталь на стойке.`); mark('bench', 'goal', 'course'); return; }
  const pt = w.parts[sock]; if (!pt) { STRIP.t = 0; return; }
  for (const c of [...w.cables]) if (c.a[0] === pt.uid || c.b[0] === pt.uid) removeCable(w, c);
  pt.screws.forEach((s, i) => after(i * .1, () => { s.t = 0; s.state = 'out'; screwLook(pt, i); driverTo(pt, i); sfx('tick', .3); }));
  after(pt.screws.length * .1 + .05, () => { if (w.parts[sock] === pt) { uninstall(w, pt); driverHomeSoon(); sfx('slide', .3); } });
  STRIP.t = STRIP.step;
}
// contours of what stood in each empty socket: the part's own shape, flat cyan, no shadow; gone once the socket is filled
function showModelGhosts() {
  clearModelGhosts(); const w = S.wpn.hand, P = STRIP.plan; if (!P || !w.housing || w.housing.uid !== P.housing) return;
  const g = new T.Group(); g.userData.ghosts = 1; w.group.add(g); STRIP.ghosts = { g, by: {} };
  for (const [sock, pt] of P.parts) {
    if (w.parts[sock]) continue; let m = pt.std ? buildPartMesh(null, 'hand', pt.std, {}, null, 500, true) : buildPartMesh(pt.type, 'hand', null, pt.p, pt.mat, pt.q, true);
    if (sock === 'shroud') { m = new T.Group(); refitShroud({ scale: 'hand', housing: w.housing, parts: Object.fromEntries(P.parts), cables: P.cables, logic: w.logic }, { mesh: m }, GHOST_M); }
    m.traverse(c => { if (c.isMesh) c.material = GHOST_M; });
    const s = sock === 'muzzle' ? ghostMuzzle(w, P) : socketPos(w, sock); if (!s) continue; m.position.set(s[0], s[1], s[2]); m.userData.ghost = sock; g.add(m); STRIP.ghosts.by[sock] = m;
  }
  mark('bench');
}
function ghostMuzzle(w, P) { const bar = P.parts.find(x => x[0] === 'barrel'); if (!bar) return null; const tmp = { scale: 'hand', housing: w.housing, parts: { barrel: w.parts.barrel || bar[1] } }; return socketPos(tmp, 'muzzle'); }
function clearModelGhosts() { if (STRIP.ghosts) { STRIP.ghosts.g.parent && STRIP.ghosts.g.parent.remove(STRIP.ghosts.g); STRIP.ghosts = null; } }
// each frame: a filled socket drops its contour; with every part back the contours are gone
function ghostsTick() {
  const G = STRIP.ghosts; if (!G) return; const w = S.wpn.hand;
  if (!w.housing || !STRIP.plan || w.housing.uid !== STRIP.plan.housing) return clearModelGhosts();
  for (const sock in G.by) { const m = G.by[sock]; m.visible = !w.parts[sock]; if (sock === 'muzzle' && m.visible) { const s = ghostMuzzle(w, STRIP.plan); if (s) m.position.set(s[0], s[1], s[2]); } }
  if (Object.keys(G.by).every(k => w.parts[k])) { clearModelGhosts(); flag('model_rebuilt'); say('Все детали на месте. Подключи кабели, как было, и затяни винты.'); }
}
// the cables the model had and the rebuilt one does not: a dashed hologram line between the two ports
// the contour: cyan, see-through, additive, a hint of the place and never the thing itself (ТЗ принцип 2)
const GHOST_M = new T.MeshBasicMaterial({ color: 0x6fd6ea, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending });
const GHOST_LINE = new T.LineDashedMaterial({ color: 0x8fd3e0, dashSize: .006, gapSize: .004, transparent: true, opacity: .8, depthTest: false });
function cableHints() {
  const w = S.wpn.hand, P = BENCH.tier === 'center' ? STRIP.plan : null; if (S.cableHints) { for (const l of S.cableHints) l.parent && l.parent.remove(l); S.cableHints = null; }
  if (!P || !w.housing || w.housing.uid !== P.housing || S.mode !== 'hand') return; S.cableHints = [];
  for (const c of P.cables) {
    const A = partByUid(w, c.a[0]), B = partByUid(w, c.b[0]); if (!A || !B || (A !== w.housing && !A.sock) || !B.sock) continue;
    if (w.cables.some(x => x.a[0] === c.a[0] && x.a[1] === c.a[1] && x.b[0] === c.b[0] && x.b[1] === c.b[1])) continue;
    const g = new T.BufferGeometry().setFromPoints([portPos(w, c.a[0], c.a[1]), portPos(w, c.b[0], c.b[1])]), l = new T.Line(g, GHOST_LINE); l.computeLineDistances(); l.renderOrder = 7; l.userData.tag = 1; w.group.add(l); S.cableHints.push(l);
  }
}
