// ================= light that glows: an HDR frame and our own bloom =================
// The scene renders into a half-float target, so a screen or a lamp can be brighter than white. Bright parts are cut out at
// half resolution (threshold 1.0, soft knee), blurred with a separable gaussian and added back before ACES and sRGB, so
// every lit screen and nav light carries a soft halo of 6-12 px. Four extra fullscreen draws in all. three r149 ships no
// post-processing in three.min.js, so the passes are written here. The low quality tier drops it and renders straight.
const POST = { on: false, k: .8, thr: 1.0, rt: null, a: null, b: null, quad: null, cam: null, mats: {}, w: 0, h: 0 };
if (!TEST) {
  const gl2 = renderer.capabilities.isWebGL2;
  POST.on = gl2 && !/nobloom/.test(location.hash);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mk = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
  POST.mats.bright = mk(`uniform sampler2D tSrc; uniform vec2 px; uniform float thr; varying vec2 vUv;
    void main(){ vec3 c = .25 * (texture2D(tSrc, vUv + px * vec2(-.5,-.5)).rgb + texture2D(tSrc, vUv + px * vec2(.5,-.5)).rgb
      + texture2D(tSrc, vUv + px * vec2(-.5,.5)).rgb + texture2D(tSrc, vUv + px * vec2(.5,.5)).rgb);
      float l = max(c.r, max(c.g, c.b)); float knee = .35 * thr; float s = clamp(l - thr + knee, 0., 2. * knee); s = s * s / (4. * knee + 1e-4);
      float w = max(s, l - thr) / max(l, 1e-4); vec3 o = c * w;
      if (!(o.r + o.g + o.b < 1e5)) o = vec3(0.);   // a NaN or inf pixel would bleed through every blur pass and black out the frame
      gl_FragColor = vec4(min(o, vec3(24.)), 1.); }`, { tSrc: { value: null }, px: { value: new T.Vector2() }, thr: { value: POST.thr } });
  POST.mats.blur = mk(`uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .2270270270;
      c += (texture2D(tSrc, vUv + dir * 1.3846153846).rgb + texture2D(tSrc, vUv - dir * 1.3846153846).rgb) * .3162162162;
      c += (texture2D(tSrc, vUv + dir * 3.2307692308).rgb + texture2D(tSrc, vUv - dir * 3.2307692308).rgb) * .0702702703;
      gl_FragColor = vec4(c, 1.); }`, { tSrc: { value: null }, dir: { value: new T.Vector2() } });
  POST.mats.comp = new T.ShaderMaterial({ uniforms: { tScene: { value: null }, tBloom: { value: null }, k: { value: POST.k } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float k; varying vec2 vUv;
      void main(){ vec3 sc = texture2D(tScene, vUv).rgb, bl = texture2D(tBloom, vUv).rgb;
        if (!(sc.r + sc.g + sc.b < 1e5)) sc = vec3(0.); if (!(bl.r + bl.g + bl.b < 1e5)) bl = vec3(0.);
        gl_FragColor = vec4(sc + k * bl, 1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`, depthTest: false, depthWrite: false, toneMapped: true });
  POST.quad = new T.Mesh(new T.PlaneGeometry(2, 2), POST.mats.comp); POST.quad.frustumCulled = false;
  POST.scene = new T.Scene(); POST.scene.add(POST.quad); POST.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
function postSize() {
  const s = renderer.getDrawingBufferSize(new T.Vector2()), w = s.x, h = s.y;
  if (w === POST.w && h === POST.h && POST.rt) return;
  POST.w = w; POST.h = h; [POST.rt, POST.a, POST.b].forEach(r => r && r.dispose());
  POST.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
  const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), o = { type: T.HalfFloatType, depthBuffer: false };
  POST.a = new T.WebGLRenderTarget(hw, hh, o); POST.b = new T.WebGLRenderTarget(hw, hh, o);
}
function pass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.scene, POST.cam); }
// the one call that draws a frame: straight to the screen when bloom is off, through the HDR target when it is on
// the culling (rooms behind shut doors, the world behind the hull, sub-pixel details) runs inside the draw, against the camera
// that actually draws: a camera placed right before the draw (a cut, a photo pose) culls for where it is, not where it was
scene.onBeforeRender = (r, s, cam) => { if (cam === camera && POST.cull) { POST.cull = false; portalHide(cam); perfDetail(cam); } };
function drawFrame() {
  POST.cull = true;
  if (!POST.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); portalShow(); return; }
  postSize();
  renderer.setRenderTarget(POST.rt); renderer.render(scene, camera); portalShow();
  const m = POST.mats, hw = POST.a.width, hh = POST.a.height;
  m.bright.uniforms.tSrc.value = POST.rt.texture; m.bright.uniforms.px.value.set(1 / POST.w, 1 / POST.h); pass(m.bright, POST.a);
  m.blur.uniforms.tSrc.value = POST.a.texture; m.blur.uniforms.dir.value.set(1.5 / hw, 0); pass(m.blur, POST.b);
  m.blur.uniforms.tSrc.value = POST.b.texture; m.blur.uniforms.dir.value.set(0, 1.5 / hh); pass(m.blur, POST.a);
  m.comp.uniforms.tScene.value = POST.rt.texture; m.comp.uniforms.tBloom.value = POST.a.texture; m.comp.uniforms.k.value = POST.k; pass(m.comp, null);
}
