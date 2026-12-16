// «Хорошая графика» on the manager bench: a look for the same grey boxes, switched with G (or ?gfx=1).
// Nothing of the world changes: the same meshes, the same paints, the same clock. This file only changes how
// they are drawn:
// - every lit paint gets a surface made in its shader, with no picture files: grain, slabs, panels, ribs of
//   sheet steel, planks, plates with rivets, each with shallow relief the light catches; the pattern lies in
//   the metres of the box itself, so it does not slide when a thing moves;
// - every box gets its edges: a thin worn line and a soft shade towards the corner;
// - the sun (and by night a dim moon) is a real light that casts shadows around the eyes; the flat sun term
//   of the settlement's outside paints steps back while it is on;
// - the picture is tone-mapped, so bright places roll off instead of burning out;
// - clouds drift over the settlement: a sheet 2.5 km up, drawn behind everything, lit by the hour.
// It runs in the browser only: the checks in Node draw nothing, and `manager-scene.mjs` makes it on demand.
// `GFX_ANCHORS` lists the lines of three's Lambert shader this file patches; a check proves they are there.

export const GFX_ANCHORS = {vertex: ['#include <common>', '#include <fog_vertex>'], fragment: ['#include <common>', '#include <normal_fragment_maps>']};
// the flat sun term of `settlement-scene.mjs` (`sunlit`), which the real light replaces while shadows are on
export const SKY_TERM = 'uSkyK + ', SUN_TERM = 'uSunK * max(dot(normal, uSunDir), 0.0)';
const AMBIENT = 0.7, SUN = 3.3, MOON = 0.9, EXPOSURE = 1.2;   // the light of the sky steps back, the sun and the moon come forward: a shadow is then a shadow

// kinds of surface: [number in the shader, size of a slab or a panel in metres, strength of the pattern, depth of the relief].
// The ground kinds (soil, asphalt, slabs) lay their pattern on the top face in the metres of the world, found from the ray
// of the pixel: a pattern carried across a face of many kilometres would smear, and so the joints of two slabs side by
// side meet.
export const KIND = {
  paint: [0, 1, 1, 1], soil: [1, 1, 1, 1], asphalt: [2, 1, 1, 1], slabs: [3, 2.4, 1, 1], pavers: [3, 0.8, 1, 0.8], floor: [3, 3, 0.7, 0.6],
  panels: [4, 3, 1, 1], block: [4, 6, 1, 1], ribbed: [5, 0.24, 1, 1], plates: [6, 1.3, 1, 1], cloth: [7, 1, 1, 0.5], planks: [8, 0.16, 1, 1], smooth: [9, 1, 0.5, 0.3],
};

const VERT_PARS = `
varying vec3 gP;
varying vec3 gN;
varying vec2 gUv;
varying float gBox;
varying float gY;
`;
const VERT_MAIN = `
	{
		mat4 gM = modelMatrix;
		#ifdef USE_INSTANCING
			gM = modelMatrix * instanceMatrix;
		#endif
		vec3 gS = vec3( length( gM[ 0 ].xyz ), length( gM[ 1 ].xyz ), length( gM[ 2 ].xyz ) );
		vec3 gA = abs( normal );
		gP = position * gS;
		gN = normal;
		gUv = uv;
		gBox = step( 0.99, max( gA.x, max( gA.y, gA.z ) ) );
		gY = ( gM * vec4( position, 1.0 ) ).y;
	}
`;
const FRAG_PARS = `
uniform vec4 uGfx;      // kind, size, strength, relief
uniform vec4 uGfxK;     // on, edges, flat sun on, how much of the sky light is left
uniform vec4 uGfxEye;   // the eyes in the world, x and z folded to a few kilometres; the height of the picture in pixels
uniform vec2 uGfxRes;   // the picture in pixels
uniform mat4 projectionMatrix;
varying vec3 gP;
varying vec3 gN;
varying vec2 gUv;
varying float gBox;
varying float gY;
// (the lattice is folded to 289 cells, so the numbers stay small enough for a float to hash them well)
float gHash( vec2 p ) { vec3 p3 = fract( vec3( mod( p, 289.0 ).xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float gNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( gHash( i ), gHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( gHash( i + vec2( 0.0, 1.0 ) ), gHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
float gFbm( vec2 p ) { return gNoise( p ) * 0.5 + gNoise( p * 2.03 + 7.1 ) * 0.3 + gNoise( p * 4.1 + 3.7 ) * 0.2; }
// how much of a detail of frequency f (1/m) is left when a pixel covers px metres
float gKeep( float f, float px ) { return clamp( 1.5 - px * f * 2.5, 0.0, 1.0 ); }
// a seam of half-width w on a grid of period s: 1 in the seam; thinner than a pixel, it fades by its cover
float gSeam( float x, float s, float w, float px ) {
	float d = abs( fract( x / s + 0.5 ) - 0.5 ) * s;
	return ( 1.0 - smoothstep( w, w + px, d ) ) * min( 1.0, 2.5 * w / max( px, 1e-5 ) );
}
vec3 gBump( vec3 pos, vec3 nrm, vec2 dH ) {
	vec3 sx = dFdx( pos ), sy = dFdy( pos );
	vec3 r1 = cross( sy, nrm ), r2 = cross( nrm, sx );
	float det = dot( sx, r1 );
	vec3 grad = sign( det ) * ( dH.x * r1 + dH.y * r2 );
	return normalize( abs( det ) * nrm - grad );
}
`;
const FRAG_MAIN = `
	if ( uGfxK.x > 0.5 ) {
		vec3 gA = abs( gN );
		vec2 q; float gUp = 0.0;
		if ( gA.y >= gA.x && gA.y >= gA.z ) { q = gP.xz; gUp = 1.0; } else if ( gA.x > gA.z ) q = gP.zy; else q = gP.xy;
		float kind = uGfx.x, sz = uGfx.y;
		if ( gUp > 0.5 && kind > 0.5 && kind < 3.5 && gBox > 0.5 ) {
			// the top of the ground: where the ray of this pixel meets the plane of the face
			vec2 ndc = gl_FragCoord.xy / uGfxRes * 2.0 - 1.0;
			vec3 ray = vec3( ndc.x / projectionMatrix[ 0 ][ 0 ], ndc.y / projectionMatrix[ 1 ][ 1 ], - 1.0 ) * mat3( viewMatrix );
			if ( abs( ray.y ) > 1e-6 ) q = uGfxEye.xz + ray.xz * ( ( gY - uGfxEye.y ) / ray.y );
		}
		float px = max( length( dFdx( q ) ), length( dFdy( q ) ) );
		float alb = 1.0, hgt = 0.0;
		float big = gFbm( q * 0.31 + 2.7 ), fine = gNoise( q * 41.0 ) * gKeep( 41.0, px ) + 0.5 * ( 1.0 - gKeep( 41.0, px ) );
		if ( kind < 0.5 ) {           // paint on metal or plaster: blotches, grain, runs of dirt down a wall
			float run = gNoise( vec2( q.x * 7.0, q.y * 0.33 ) ) * gKeep( 7.0, px );
			alb = 1.0 + ( big - 0.5 ) * 0.14 + ( fine - 0.5 ) * 0.06 - ( 1.0 - gUp ) * run * 0.07;
			hgt = fine * 0.0004;
		} else if ( kind < 1.5 ) {    // soil and gravel
			float blot = gFbm( q * 0.045 ), mid = gFbm( q * 0.9 + 11.0 ) * gKeep( 2.0, px ) + 0.5 * ( 1.0 - gKeep( 2.0, px ) );
			float grit = gFbm( q * 9.0 ) * gKeep( 18.0, px ) + 0.5 * ( 1.0 - gKeep( 18.0, px ) );
			alb = 0.84 + blot * 0.24 + ( mid - 0.5 ) * 0.2 + ( grit - 0.5 ) * 0.12;
			hgt = mid * 0.03 + grit * 0.008;
		} else if ( kind < 2.5 ) {    // asphalt: coarse grain and worn patches (no cracks: a line of noise reads as a contour map)
			float blot = gFbm( q * 0.22 + 5.0 ), worn = gFbm( q * 0.04 + 17.0 );
			alb = 0.9 + ( blot - 0.5 ) * 0.2 + ( worn - 0.5 ) * 0.14 + ( fine - 0.5 ) * 0.2;
			hgt = fine * 0.004;
		} else if ( kind < 3.5 ) {    // slabs: a grid of joints, every slab a little its own
			vec2 id = floor( q / sz + 0.5 );
			float s = max( gSeam( q.x, sz, 0.008, px ), gSeam( q.y, sz, 0.008, px ) );
			float own = gHash( id ) * gKeep( 1.0 / sz, px ) + 0.5 * ( 1.0 - gKeep( 1.0 / sz, px ) );
			alb = 1.0 + ( own - 0.5 ) * 0.13 + ( big - 0.5 ) * 0.1 + ( fine - 0.5 ) * 0.07 - s * 0.38;
			hgt = fine * 0.002 - s * 0.012;
		} else if ( kind < 4.5 ) {    // wall panels: wide and half as high, a run of dirt under every joint
			vec2 ps = vec2( sz, sz * 0.5 );
			vec2 id = floor( q / ps + 0.5 );
			float sv = gSeam( q.x, ps.x, 0.012, px ), sh = gSeam( q.y, ps.y, 0.012, px ), s = max( sv, sh ) * ( 1.0 - gUp );
			float own = gHash( id + 3.0 ) * gKeep( 1.0 / ps.x, px ) + 0.5 * ( 1.0 - gKeep( 1.0 / ps.x, px ) );
			float under = fract( q.y / ps.y + 0.5 );                     // 1 just under a joint, 0 just over the next
			float run = gNoise( vec2( q.x * 5.0, q.y * 0.25 ) ) * under * under * gKeep( 5.0, px ) * ( 1.0 - gUp );
			alb = 1.0 + ( own - 0.5 ) * 0.1 * ( 1.0 - gUp ) + ( big - 0.5 ) * 0.12 + ( fine - 0.5 ) * 0.05 - s * 0.36 - run * 0.1;
			hgt = fine * 0.0015 - s * 0.014;
		} else if ( kind < 5.5 ) {    // sheet steel in ribs: along the height of a wall, along one side of a roof
			float r = sin( q.x * 6.2832 / sz ), keep = gKeep( 1.0 / sz, px );
			float lap = gSeam( q.x, sz * 5.0, 0.01, px );
			float run = gNoise( vec2( q.x * 3.0, q.y * 0.2 ) ) * gKeep( 3.0, px ) * ( 1.0 - gUp );
			alb = 1.0 + r * 0.05 * keep + ( big - 0.5 ) * 0.12 - lap * 0.25 - run * 0.09;
			hgt = r * 0.011 * keep;
		} else if ( kind < 6.5 ) {    // plates of a hull: seams, rivets along them, a brushed sheen
			vec2 ps = vec2( sz, sz * 0.62 );
			float sv = gSeam( q.x, ps.x, 0.006, px ), sh = gSeam( q.y, ps.y, 0.006, px ), s = max( sv, sh );
			vec2 nearS = abs( fract( q / ps + 0.5 ) - 0.5 ) * ps;        // metres to the nearest seam on each axis
			vec2 rv = abs( fract( q / 0.14 ) - 0.5 ) * 0.14;
			float dot1 = ( 1.0 - smoothstep( 0.012, 0.012 + px, length( vec2( nearS.x - 0.045, rv.y ) ) ) ) + ( 1.0 - smoothstep( 0.012, 0.012 + px, length( vec2( rv.x, nearS.y - 0.045 ) ) ) );
			dot1 *= gKeep( 12.0, px );
			float brush = gNoise( vec2( q.x * 2.5, q.y * 70.0 ) ) * gKeep( 70.0, px ) + 0.5 * ( 1.0 - gKeep( 70.0, px ) );
			float own = gHash( floor( q / ps + 0.5 ) + 9.0 ) * gKeep( 1.0 / ps.x, px ) + 0.5 * ( 1.0 - gKeep( 1.0 / ps.x, px ) );
			alb = 1.0 + ( own - 0.5 ) * 0.09 + ( brush - 0.5 ) * 0.035 + ( big - 0.5 ) * 0.08 - s * 0.4 + dot1 * 0.12;
			hgt = dot1 * 0.004 - s * 0.01;
		} else if ( kind < 7.5 ) {    // cloth and skin: a weave, nothing else
			float w = gNoise( q * 120.0 ) * gKeep( 120.0, px ) + 0.5 * ( 1.0 - gKeep( 120.0, px ) );
			alb = 1.0 + ( w - 0.5 ) * 0.16 + ( big - 0.5 ) * 0.06;
		} else if ( kind < 8.5 ) {    // planks: boards across, each its own tone, grain along them
			float s = gSeam( q.y, sz, 0.004, px ), keep = gKeep( 1.0 / sz, px );
			float own = gHash( vec2( floor( q.y / sz + 0.5 ), 4.0 ) ) * keep + 0.5 * ( 1.0 - keep );
			float grain = gNoise( vec2( q.x * 3.0, q.y * 90.0 ) ) * gKeep( 90.0, px ) + 0.5 * ( 1.0 - gKeep( 90.0, px ) );
			alb = 1.0 + ( own - 0.5 ) * 0.2 + ( grain - 0.5 ) * 0.12 - s * 0.4;
			hgt = -s * 0.008;
		} else {                      // smooth: glass, screens, lacquer: only a breath of tone
			alb = 1.0 + ( big - 0.5 ) * 0.06;
		}
		alb = mix( 1.0, alb, uGfx.z );
		// the edges of a box: a thin worn line at the very edge, a soft shade that gathers towards it
		if ( gBox > 0.5 && uGfxK.y > 0.0 ) {
			vec2 ux = dFdx( gUv ), uy = dFdy( gUv );
			vec3 vx = dFdx( vViewPosition ), vy = dFdy( vViewPosition );
			float det = ux.x * uy.y - ux.y * uy.x;
			if ( abs( det ) > 1e-16 ) {
				vec2 face = vec2( length( vx * uy.y - vy * ux.y ), length( vy * ux.x - vx * uy.x ) ) / abs( det );
				vec2 d = min( gUv, 1.0 - gUv ) * face;
				float e = min( d.x, d.y ), epx = max( fwidth( e ), 1e-5 ), small = min( face.x, face.y );
				float soft = 1.0 - smoothstep( 0.0, min( 0.14, small * 0.5 ), e );
				float wLine = 0.011;
				float line = ( 1.0 - smoothstep( wLine, wLine + epx, e ) ) * min( 1.0, 2.5 * wLine / epx );
				alb *= 1.0 - uGfxK.y * ( soft * soft * 0.2 + line * 0.26 );
				hgt -= line * 0.004;
			}
		}
		diffuseColor.rgb *= alb;
		float relief = uGfx.w * gKeep( 30.0, px );
		if ( relief > 0.0 ) normal = gBump( - vViewPosition, normal, vec2( dFdx( hgt ), dFdy( hgt ) ) * 9.0 * relief );
	}
`;

// The paints of the settlement and of the town, by the surface they stand for. A scene file may also name the
// surface on the paint itself: `material.userData.gfx = 'ribbed'`.
export function gfxKinds({S, T}) {
  const k = new Map(), {OUT, IN} = S.kit, M = T && T.TK ? T.TK.M : {};
  const set = (m, name) => { for (const x of [m].flat()) if (x) k.set(x, name); };
  set(OUT.ground, 'soil'); set(OUT.road, 'asphalt'); set(OUT.plaza, 'pavers'); set([OUT.wall, OUT.wallDark], 'panels'); set(OUT.block, 'block');
  set(OUT.steel, 'ribbed'); set(OUT.tram, 'plates');
  set([OUT.lawn, OUT.meadow, OUT.land], 'soil'); set(OUT.pane, 'smooth');   // (17.12.2026: the yards, the meadows and the land round them; the panes of the houses)
  // (17.12.2026, later: the housing as habitat modules of a colony: a shell of sheets, not of concrete blocks; bands of colour, glass and solar panels smooth)
  set([OUT.home, OUT.tower], 'plates'); set([OUT.teal, OUT.amber, OUT.violet, OUT.solar, OUT.rail, OUT.hothouse], 'smooth');
  set(IN.floor, 'floor'); set(IN.wall, 'panels'); set([IN.hull, IN.hullDark], 'plates'); set(IN.crate, 'planks'); set([IN.vest, IN.legs, IN.skin], 'cloth'); set([IN.office, IN.table], 'smooth');
  set(M.pad, 'slabs'); set([M.plate, M.body], 'plates'); set([M.hall, M.booth], 'ribbed'); set(M.school, 'panels'); set([M.crate, M.bad], 'planks'); set(M.glass, 'smooth');
  set([M.vest, M.legs, M.skin, M.awn], 'cloth');
  return k;
}

const CLOUD_PARS = `
uniform vec4 uCloud;    // drift x, drift z, how much of the sky is clear (0..1), unused
varying vec3 cW;
varying vec3 cRel;
float cHash( vec2 p ) { vec3 p3 = fract( vec3( mod( p, 289.0 ).xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float cNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( cHash( i ), cHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( cHash( i + vec2( 0.0, 1.0 ) ), cHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
float cFbm( vec2 p ) { return cNoise( p ) * 0.5 + cNoise( p * 2.11 + 3.1 ) * 0.27 + cNoise( p * 4.3 + 9.7 ) * 0.15 + cNoise( p * 8.9 + 1.3 ) * 0.08; }
`;
const CLOUD_MAIN = `
	{
		vec2 p = cW.xz * 0.00042 + uCloud.xy;
		float n = cFbm( p + 0.35 * vec2( cFbm( p * 1.7 + 4.0 ), cFbm( p * 1.7 + 11.0 ) ) );
		float body = smoothstep( uCloud.z, uCloud.z + 0.2, n );
		float away = 1.0 - smoothstep( 7000.0, 24000.0, length( cRel.xz ) );
		diffuseColor.rgb *= 1.0 - 0.3 * smoothstep( uCloud.z + 0.12, uCloud.z + 0.42, n );   // the thick middle of a cloud is grey from below
		diffuseColor.a *= body * away;
	}
`;

export function makeGfx({THREE, renderer, scene, camera, S, kinds = new Map()}) {
  const V3 = THREE.Vector3;
  const K = {value: new THREE.Vector4(1, 1, 0, 0)};   // on, edges, flat sun, unused: one uniform for every paint
  const EYE = {value: new THREE.Vector4()}, RES = {value: new THREE.Vector2(1, 1)}, FOLD = 4096;
  const adopted = new Map();                          // material → its own `uGfx`
  const state = {on: false, shadows: true, tone: true, clouds: true, edges: 1};

  // which surface a paint is: the word it carries (`userData.gfx`), or the list of the caller, or plain paint
  const kindOf = m => KIND[m.userData.gfx] || KIND[kinds.get(m)] || KIND.paint;
  function adopt(m) {
    if (adopted.has(m) || !m.isMeshLambertMaterial) return;
    const u = {value: new THREE.Vector4(...kindOf(m))};
    adopted.set(m, u);
    const had = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), prev = m.onBeforeCompile;   // (the settlement's `sunlit` paints have a hook of their own: it runs first)
    m.onBeforeCompile = (sh, r) => {
      if (had) prev.call(m, sh, r);
      sh.uniforms.uGfx = u; sh.uniforms.uGfxK = K; sh.uniforms.uGfxEye = EYE; sh.uniforms.uGfxRes = RES;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <fog_vertex>', '#include <fog_vertex>' + VERT_MAIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_PARS).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_MAIN)
        .replace(SKY_TERM + SUN_TERM, 'uSkyK * mix( 1.0, uGfxK.w, uGfxK.x ) + uGfxK.z * ' + SUN_TERM);
    };
    m.customProgramCacheKey = () => 'gfx' + (had ? 1 : 0);
    m.needsUpdate = true;
  }
  // every lit mesh takes the look and casts a shadow; flat things (lamps, glass, boards, the sky) are left as they are
  let seen = 0;
  function sweep() {
    let n = 0;
    scene.traverse(o => {
      n++;
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let lit = false;
      for (const m of mats) if (m && m.isMeshLambertMaterial) { adopt(m); lit = lit || !m.transparent; }
      else if (m && m.isMeshBasicMaterial && m.map && m.toneMapped) { m.toneMapped = false; m.needsUpdate = true; }   // a board or a sign: its ink stays as painted
      if (lit && !o.userData.gfx) {
        o.userData.gfx = 1;
        const s = o.scale, wide = Math.max(s.x, s.z);
        o.receiveShadow = true;
        o.castShadow = !(wide > 400 && s.y < 3) && !(o.isInstancedMesh && o.count > 1000);   // the ground itself casts nothing; nor does
        // the forest round the settlement (thousands of trees in one mesh, most of them far off: its shadow would draw them all twice)
      }
    });
    seen = n;
  }

  // ---------- the sun and the moon: one light with a shadow that follows the eyes ----------
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  const R = 130, FAR = 900, MAP = 2048;
  sun.shadow.mapSize.set(MAP, MAP);
  Object.assign(sun.shadow.camera, {left: -R, right: R, top: R, bottom: -R, near: 1, far: FAR * 2});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07;
  const moonDir = new V3(-0.45, 0.62, -0.64).normalize(), dir = new V3(), at = new V3(), side = new V3(), upv = new V3(), tmp = new V3();
  const sunC = new THREE.Color(), warm = new THREE.Color(0xffd2a0), white = new THREE.Color(0xfff6e8), moonC = new THREE.Color(0x9db4e0);
  let lightIn = false;
  function placeSun() {
    const sky = S.sky, el = sky.sun.y, day = el > 0.02;
    const k = S.kit.sunU ? S.kit.sunU.uSunK.value / Math.max(1, S.kit.sunU.uSkyK.value) : 0;
    if (day) { dir.copy(sky.sun); sunC.copy(warm).lerp(white, Math.min(1, el / 0.35)); sun.intensity = SUN * k; }
    else { dir.copy(moonDir); sunC.copy(moonC); sun.intensity = MOON * Math.min(1, (0.02 - el) / 0.08); }
    sun.color.copy(sunC);
    // the shadow box is centred on the eyes and moves in whole texels, so a shadow does not crawl as you walk
    side.set(0, 1, 0).cross(dir).normalize(); upv.copy(dir).cross(side).normalize();
    const texel = 2 * R / MAP;
    at.copy(camera.position);
    const a = Math.round(at.dot(side) / texel) * texel, b = Math.round(at.dot(upv) / texel) * texel, c = at.dot(dir);
    at.set(0, 0, 0).addScaledVector(side, a).addScaledVector(upv, b).addScaledVector(dir, c);
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(dir, FAR);
    sun.target.updateMatrixWorld();
  }

  // ---------- the clouds: one sheet high over the eyes, its pattern fixed in the world and drifting with the wind ----------
  const CLOUD = {value: new THREE.Vector4(0, 0, 0.5, 0)};
  const cloudMat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, fog: false, side: THREE.DoubleSide});   // (it is drawn after the solid world and tested against it: a roof hides the clouds behind it)
  cloudMat.onBeforeCompile = sh => {
    sh.uniforms.uCloud = CLOUD;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 cW;\nvarying vec3 cRel;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n\tcW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\n\tcRel = cW - cameraPosition;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + CLOUD_PARS).replace('#include <color_fragment>', '#include <color_fragment>' + CLOUD_MAIN);
  };
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(52000, 52000, 48, 48), cloudMat);
  clouds.rotation.x = -Math.PI / 2; clouds.renderOrder = -290; clouds.frustumCulled = false; clouds.visible = false;
  const cloudDay = new THREE.Color(0xffffff), cloudNight = new THREE.Color(0x1c2434), cloudC = new THREE.Color();
  function placeClouds(now) {
    const sky = S.sky;
    clouds.position.set(tmp.x, tmp.y + 2500, tmp.z);
    CLOUD.value.x = now * 0.0000035; CLOUD.value.y = now * 0.0000012;
    // by day the clouds are white in the light of the hour, at dusk they take the colour of the horizon, by night they are a dark veil
    cloudC.copy(cloudDay).multiply(sky.light).lerp(sky.hor, 0.55 * (1 - Math.abs(sky.day * 2 - 1))).lerp(cloudNight, 1 - Math.min(1, sky.day * 1.6));
    cloudMat.color.copy(cloudC);
  }

  function apply() {
    const on = state.on, sh = on && state.shadows;
    if (on && !clouds.parent) scene.add(clouds);
    clouds.visible = on && state.clouds;
    K.value.set(on ? 1 : 0, on ? state.edges : 0, sh ? 0 : 1, sh ? AMBIENT : 1);
    if (sh && !lightIn) { scene.add(sun); scene.add(sun.target); lightIn = true; }
    sun.visible = sh; sun.castShadow = sh;
    renderer.shadowMap.enabled = sh;
    if (THREE.PCFShadowMap != null) renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = on && state.tone && THREE.ACESFilmicToneMapping != null ? THREE.ACESFilmicToneMapping : 0;
    renderer.toneMappingExposure = on && state.tone ? EXPOSURE : 1;
    // the count of lights and the tone curve are part of every program: they are made anew once, here
    scene.traverse(o => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) m.needsUpdate = true; });
  }
  function set(on) { state.on = !!on; if (state.on) sweep(); apply(); return state.on; }
  let tSweep = 0, frameN = 0;
  sun.shadow.autoUpdate = false;
  function update({now}) {
    if (!state.on) return;
    if (now - tSweep > 3000) { tSweep = now; sweep(); }   // things made later (a visitor, a crate) take the look too
    camera.getWorldPosition(tmp);
    EYE.value.set(((tmp.x % FOLD) + FOLD) % FOLD, tmp.y, ((tmp.z % FOLD) + FOLD) % FOLD, 0);
    renderer.getDrawingBufferSize(RES.value);
    // by night the sky gives what little light there is, and the eye opens up
    const day = Math.min(1, S.sky.day * 1.5);
    K.value.w = state.shadows ? 1 - (1 - AMBIENT) * day : 1;
    if (state.tone) renderer.toneMappingExposure = EXPOSURE * (1.55 - 0.55 * day);
    if (state.clouds) placeClouds(now);
    // the shadow is drawn anew every second frame (it is half the cost of the look), and the light moves only then
    if (state.shadows && (frameN++ & 1) === 0) { placeSun(); sun.shadow.needsUpdate = true; }
  }
  return {state, set, toggle: () => set(!state.on), update, sweep, adopted, sun, clouds, K, stats: () => ({paints: adopted.size, seen})};
}
