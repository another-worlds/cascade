// Check «хорошая графика» of the manager bench (`gfx.mjs`) in Node, without a browser or a GPU.
// A shader cannot be compiled here, so this file proves what can be proved without one: that the places
// `gfx.mjs` hooks into still exist in three's own Lambert shader and in the settlement's `sunlit` paint, that
// every lit paint of the bench takes the look, that the look changes only the drawing (nothing of the world),
// and that switching it off gives the old picture back. How it looks is checked by eye in the browser.
// Usage (from apps/greybox, after npm ci): node gfx-check.mjs   (`manager-check.mjs` runs it at its end)
import { harness } from './check-kit.mjs';
import { GFX_ANCHORS, SKY_TERM, SUN_TERM, KIND, gfxKinds } from './gfx.mjs';

const h = await harness();
const {check, REAL} = h;
const lambert = REAL.ShaderLib.lambert;
const count = (s, part) => s.split(part).length - 1;

// ---------- the places the look hooks into ----------
check(GFX_ANCHORS.vertex.every(a => count(lambert.vertexShader, a) === 1) && GFX_ANCHORS.fragment.every(a => count(lambert.fragmentShader, a) === 1),
  'anchors: every place gfx.mjs hooks into is in the Lambert shader of this three exactly once',
  [...GFX_ANCHORS.vertex.map(a => `${a}: ${count(lambert.vertexShader, a)}`), ...GFX_ANCHORS.fragment.map(a => `${a}: ${count(lambert.fragmentShader, a)}`)].join(', '));
check(count(lambert.fragmentShader, '#include <color_fragment>') === 1 && count(REAL.ShaderLib.basic.fragmentShader, '#include <color_fragment>') === 1 && count(REAL.ShaderLib.basic.vertexShader, '#include <fog_vertex>') === 1,
  'anchors: the cloud sheet finds its two places in the Basic shader');

// ---------- the bench with the look off: nothing of it exists ----------
const A0 = h.open('?speed=1&post=mayor&place=pad');
const count3 = A => { let meshes = 0, lights = 0; A.scene.traverse(o => { if (o.isMesh) meshes++; if (o.isLight) lights++; }); return {meshes, lights}; };
check(A0.gfx() === null && h.stats.renderer.shadowMap.enabled === false && h.stats.renderer.toneMapping === 0,
  'off: with no ?gfx and no G the look is not even made; the renderer is as it was');
const before = count3(A0), solids0 = A0.solids.length;

// ---------- on: every lit paint takes the look ----------
check(A0.setGfx(true) === true && A0.gfx().state.on, 'on: setGfx(true) (the G key) turns the look on');
h.tick(4);
const G = A0.gfx(), R = h.stats.renderer;
const lit = new Set(); A0.scene.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (m && m.isMeshLambertMaterial) lit.add(m); });
check(lit.size > 100 && [...lit].every(m => G.adopted.has(m)), 'on: every Lambert paint in the scene is adopted', `${G.adopted.size} of ${lit.size}`);
// run each paint's hook on the real Lambert shader, as the renderer would
const compiled = m => { const sh = {uniforms: {}, vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader}; m.onBeforeCompile(sh, null); return sh; };
const all = [...lit].map(m => [m, compiled(m)]);
check(all.every(([, sh]) => sh.uniforms.uGfx && sh.uniforms.uGfxK === G.K && /varying vec3 gP/.test(sh.vertexShader) && /uniform vec4 uGfx;/.test(sh.fragmentShader) && count(sh.fragmentShader, 'gBump(') >= 2),
  'on: each paint gets its own surface word, the shared switch, and the surface code in both shaders');
const sunlit = all.filter(([, sh]) => /uniform float uSunK/.test(sh.fragmentShader));
check(sunlit.length >= 10 && sunlit.every(([, sh]) => sh.uniforms.uSunDir && !sh.fragmentShader.includes(SKY_TERM + SUN_TERM) && sh.fragmentShader.includes('uGfxK.z * ' + SUN_TERM)),
  'on: the settlement\'s sunlit paints keep their own hook, and their flat sun term is the one that steps back for the real light', `${sunlit.length} sunlit paints`);
const braces = s => count(s, '{') === count(s, '}') && count(s, '(') === count(s, ')');
check(all.every(([, sh]) => braces(sh.vertexShader) && braces(sh.fragmentShader)), 'on: the patched shaders keep their braces and brackets in pairs');
const kinds = gfxKinds({S: A0.S, T: A0.T});
const BIG = ['ground', 'road', 'plaza', 'wall', 'wallDark', 'tower', 'home', 'steel', 'block'];   // what the eye sees most of; a paint with no name is plain paint
check(kinds.size >= 20 && [...kinds.values()].every(k => KIND[k]) && BIG.every(k => KIND[kinds.get(A0.S.kit.OUT[k])] && kinds.get(A0.S.kit.OUT[k]) !== 'paint'),
  'kinds: the ground, the roads and the walls of the settlement each have a surface of their own, and every surface named is one gfx.mjs knows', `${kinds.size} paints named`);
check(R.shadowMap.enabled === true && R.toneMapping === REAL.ACESFilmicToneMapping && G.sun.parent === A0.scene && G.sun.castShadow && G.K.value.x === 1 && G.K.value.z === 0 && G.clouds.parent === A0.scene && G.clouds.visible,
  'on: the sun is a light with a shadow, the picture is tone-mapped, the flat sun term is off, the clouds are out');
const after = count3(A0);
check(after.meshes === before.meshes + 1 && after.lights === before.lights + 1 && A0.solids.length === solids0,
  'on: the look adds one sheet of clouds and one light, and not one solid', `meshes ${before.meshes} → ${after.meshes}, lights ${before.lights} → ${after.lights}, solids ${solids0}`);
let cast = 0, flat = 0; A0.scene.traverse(o => { if (o.isMesh && o.castShadow) cast++; if (o.isMesh && o.userData.gfx && !o.castShadow) flat++; });
check(cast > 500 && flat >= 1, 'on: the lit boxes cast shadows; the ground itself does not', `${cast} cast, ${flat} do not`);

// ---------- day and night ----------
const hourNow = () => ((A0.shop.s.t % 24) + 24) % 24;
A0.district.advance((12 - hourNow() + 24) % 24); h.tick(6);
const noon = {i: G.sun.intensity, w: G.K.value.w, exp: R.toneMappingExposure, y: G.sun.position.y - G.sun.target.position.y};
A0.district.advance(12); h.tick(6);
const night = {i: G.sun.intensity, w: G.K.value.w, exp: R.toneMappingExposure, y: G.sun.position.y - G.sun.target.position.y};
check(noon.i > 1 && noon.y > 0 && night.i > 0 && night.i < noon.i / 2 && night.y > 0 && night.w > noon.w && night.exp > noon.exp,
  'hours: by day the sun lights the town from above; by night a dim moon does, and the eye opens up',
  `noon ${noon.i.toFixed(2)} (sky ${noon.w.toFixed(2)}, exposure ${noon.exp.toFixed(2)}), midnight ${night.i.toFixed(2)} (sky ${night.w.toFixed(2)}, exposure ${night.exp.toFixed(2)})`);

// ---------- off again: the old picture ----------
check(A0.setGfx(false) === false && R.shadowMap.enabled === false && R.toneMapping === 0 && R.toneMappingExposure === 1 && !G.sun.visible && G.K.value.x === 0 && G.K.value.z === 1 && G.K.value.w === 1,
  'off again: no shadow, no tone curve, the light dark, the flat sun term back in full: the picture is the greybox one');
check(G.clouds.visible === false, 'off again: the clouds are hidden');

// ---------- the modes of the picture (quality.mjs): what each one draws ----------
{
  const A = h.open('?speed=1&live=1&place=plaza'), Rq = h.stats.renderer, cam = A.camera, far0 = cam.far, fog0 = A.scene.fog;
  const left = () => { const out = [], c = new REAL.Vector3(), e = cam.getWorldPosition(new REAL.Vector3());
    A.scene.traverse(o => { if ((o.isMesh || o.isLine) && o.layers.mask !== 1) { c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); out.push(c.distanceTo(e) - o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis()); } });
    return out; };
  h.tick(30);
  check(A.quality.mode() === null && left().length === 0 && cam.far === far0 && A.scene.fog === fog0 && A.gfx() === null,
    'modes: with no mode chosen (the checks; the page asks for one) it is drawn as before: nothing left out, its own far plane and haze, no look');
  A.quality.set('perf'); h.tick(30);
  const lp = left(), nearest = Math.min(...lp);
  check(Rq.getPixelRatio() === 0.75 && cam.far === 1500 && A.scene.fog.isFog && !A.scene.fog.isFogExp2 && A.scene.fog.far <= 1500 && A.gfx() === null && lp.length > 100 && nearest > 2.5,
    'modes: «Производительность» draws 75 % of the pixels, nothing past 1.5 km with a haze before it, no look, and leaves out small things far away, none of them in reach of the hands',
    `${lp.length} things left out, the nearest ${nearest.toFixed(1)} m away`);
  {   // at the benches: the screws of the next bench are left out, nothing on the bench in front of the eyes is
    A.goPlace('floor'); A.P.pos.set(-1.2, 0, -2.6); A.P.yaw = Math.PI / 2 + 0.5; A.P.pitch = -0.32; h.tick(30);
    const lf = left(), n2 = Math.min(...lf);
    check(n2 > 2.5 && lf.filter(d => d < 10).length > 50, 'modes: at the benches «Производительность» leaves out the small parts a few metres off, and nothing within 2.5 m',
      `${lf.filter(d => d < 10).length} left out nearer than 10 m, the nearest ${n2.toFixed(1)} m away`);
    A.goPlace('plaza');
  }
  {   // the forest round the settlement: «Производительность» draws its belt along the fence, not the groves further off
    const F = A.S.GREEN.far, full = F.trunk.instanceMatrix.count;
    check(F.trunk.count === A.S.GREEN.belt && F.trunk.count > 100 && F.trunk.count < full / 2 && F.round.count + F.cone.count === F.trunk.count,
      'modes: «Производительность» draws the belt of trees along the fence and leaves out the groves further off', `${F.trunk.count} of ${full} trees`);
  }
  A.quality.set('balance'); h.tick(30);
  const lb = left();
  check(['round', 'cone', 'trunk'].every(k => A.S.GREEN.far[k].count === A.S.GREEN.far[k].instanceMatrix.count), 'modes: «Баланс» draws the whole forest again',
    `${A.S.GREEN.far.trunk.count} trees`);
  check(Rq.getPixelRatio() === 1 && cam.far === far0 && A.scene.fog === fog0 && A.gfx().state.on && !A.gfx().state.shadows && Rq.shadowMap.enabled === false && A.gfx().clouds.visible && lb.length > 0 && lb.length < lp.length,
    'modes: «Баланс» draws the full pixels of the page, as far as before, with the look and its clouds but without the sun\'s shadows, and leaves out fewer things',
    `${lb.length} things left out`);
  A.quality.set('quality'); h.tick(30);
  check(Rq.getPixelRatio() === 1 && left().length === 0 && A.gfx().state.on && A.gfx().state.shadows && Rq.shadowMap.enabled === true && cam.far === far0,
    'modes: «Качество» draws everything, with the look whole and its shadows (sharpness up to 2 pixels a pixel of the page; 1 here)');
  h.press('KeyG');
  check(A.quality.mode() === 'perf' && A.gfx().state.on === false && cam.far === 1500, 'modes: G steps to the next mode, after «Качество» to «Производительность»');
  A.quality.set('quality'); h.tick(30);
  check(cam.far === far0 && A.scene.fog === fog0 && left().length === 0, 'modes: back from «Производительность», the far plane, the haze and every thing are as they were');
}

// ---------- the look and the modes change nothing in the world ----------
{
  const run = q => { const A = h.open('?speed=1&post=mayor&live=1&seed=7' + q); h.hours(6, 0.25, 1); const d = A.district.d; return JSON.stringify({t: A.shop.s.t, budget: d.budget, works: d.works, hulls: d.hulls, dock: d.dock, ledger: A.district.ledger()}); };
  const a = run(''), b = run('&gfx=1'), c = run('&q=perf');
  check(a === b && a.length > 200, 'world: six hours of the live town give the same state of the model with the look on and off', `${a.length} bytes of state compared`);
  check(a === c, 'world: the same six hours in the mode «Производительность» give the same state of the model');
}

console.log(h.failed ? `\n${h.failed} check(s) FAILED` : '\ngfx: all checks passed');
process.exit(h.failed ? 1 : 0);
