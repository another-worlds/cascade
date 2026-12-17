
// ---------- the model stand: ready, tested models in profile on the left wing (ТЗ 4.3, решения 2 и 4) ----------
// A model is an ordinary weapon item, built from the same parts a player makes, every screw at torque, every cable in.
// Path 1: take it and go to the range. Path 2: put it in the vise and lay it apart (centre: the arms, frontier: by hand),
// then put it back together. Path 3: start from any model or an empty vise and change what you like.
// Models carry their own numbers (М-1…) so the serials of what the player builds still start at №1.
const MODELS = [
  { key: 'pistol', no: 101, size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9']] },
  { key: 'smg', no: 102, size: 2, parts: [['barrel', 'barrel', { cal: 1, len: .2 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag9'], ['muzzle', 'brake', { ports: 3 }]] },
  { key: 'automat', no: 103, size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .42 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope']] },
  { key: 'marksman', no: 104, size: 3, parts: [['barrel', 'barrel', { cal: 2, len: .62 }, 'steel', 2], ['action', 'action', { kind: 0 }, 'steel', 2], ['feed', null, null, 'mag127'], ['stock', 'stock', { len: .34 }], ['muzzle', 'brake', { ports: 6 }], ['optic', null, null, 'scope8']] },
  { key: 'laser', no: 105, size: 2, parts: [['barrel', 'emitter', { turns: 6 }, 'copper'], ['cool', 'cooler', { fins: 8 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['power', null, null, 'cell'], ['muzzle', 'lens', {}, 'ceram']],
    cables: [['power', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'barrel', 'sig'], ['barrel', 'hout', 'cool', 'hin']], logic: { cut: 80 } },
  { key: 'rail', no: 106, size: 2, parts: [['barrel', 'rails', { len: .6 }, 'wcu'], ['action', 'action', { kind: 1 }], ['feed', null, null, 'magS'], ['cap', 'cap', { size: 3 }, 'copper', 2], ['power', null, null, 'cell2'], ['cool', 'cooler', { fins: 6 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['stock', 'stock', { len: .3 }]],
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
  for (const [a, ap, b, bp] of spec.cables || []) { const A = a === '$trig' ? hs : w.parts[a], Bp = w.parts[b]; const c = { a: [A.uid, ap], b: [Bp.uid, bp], link: (A.ports[ap] || [])[0], mesh: null }; w.cables.push(c); cableMesh(w, c); }
  const c = compute(w), it = { no: spec.no, model: spec.key, scale: 'hand', rev: 1, sig: signature(w), log: [], w, c, kg: c.kg, name: weaponClass(w, c), rows: statRows(c, 'hand'), declared: JSON.parse(JSON.stringify(c.st)), mode: c.mode, group: w.group };
  it.parts = [w.housing, ...Object.values(w.parts)].map(partLine); it.mag = c.st.mag || 0; it.ammo = it.mag; it.wear = 0;
  it.proof = { ok: true, model: true }; it.stamp = 'СТ-К-М' + (spec.no - 100); it.where = 'на стенде'; it.tier = 'center'; w.item = it;
  return it;
}
// a model hangs in profile, muzzle to the left, its middle on the slot's anchor
function standHang(i, it) {
  const s = BENCH.standSlots[i]; s.item = it; STANDING[i] = it; const g = it.group; g.scale.setScalar(1); g.rotation.set(0, Math.PI / 2, 0); g.position.set(0, 0, 0);
  s.anchor.add(g); scene.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()); s.anchor.worldToLocal(c);
  g.position.set(-c.x, -c.y, .012); it.where = 'на стенде'; standTag(i); mark('goal');
}
function standTag(i) {
  const s = BENCH.standSlots[i], it = s.item || s.left;
  if (!s.tag) { s.tag = board(.34, .044, 900, (g, w, h) => drawStandTag(g, w, h, i), BENCH.stand); s.tag.position.set(STAND.w / 2 - .2, s.y - .1, -.315); }
  s.tag.userData.redraw();
}
function drawStandTag(g, w, h, i) {
  const s = BENCH.standSlots[i], it = s.item || s.left; g.fillStyle = '#15191e'; g.fillRect(0, 0, w, h); g.fillStyle = s.item ? '#8fd3e0' : '#5a6672'; g.fillRect(0, 0, h * .1, h);
  if (!it) return; const cal = it.w.parts.barrel && it.w.parts.barrel.type === 'barrel' ? calName('hand', it.w.parts.barrel.p.cal) : it.mode === 'beam' ? 'луч' : it.mode === 'rail' ? 'болванка' : '';
  g.fillStyle = s.item ? '#e9e4d8' : '#7d8a95'; g.font = `600 ${h * .44}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(`${it.name}`, h * .3, h * .33);
  g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .3}px ${MONO}`; g.fillText(`${roleName(it) || ''}${cal ? ' · ' + cal : ''}${s.item ? '' : ' · взята'}`, h * .3, h * .74);
}
// the role a model has in its passport; stage 5 fills it from the parts (weaponRole), until then the class name
function roleName(it) { return typeof weaponRole === 'function' ? weaponRole(it.w, it.c) : ''; }
function buildStand() {
  MODELS.forEach((spec, i) => { const it = buildModel(spec); standHang(i, it); pickable(box(STAND.w - .1, STAND.dy * .92, .12, HIDE, 0, BENCH.standSlots[i].y - .045, -.26, BENCH.stand, false), 'stand:' + i, 1); });
}
// take a model off the stand into the hands, or hang the one in the hands back on its own peg
function standAct(i) {
  const s = BENCH.standSlots[i], hw = handWeapon();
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
buildStand();
// the standard cabinet holds three of each module, standing on its shelf the way the shop's shelf shows them
for (const sl of BENCH.stdSlots) for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sl.sid); m.rotation.y = Math.PI / 2; BENCH.stdCab.add(m); const lb = localBox(m); m.position.set(sl.x + (k - 1) * .095, sl.y - lb.min.y + .002, -.14); }
