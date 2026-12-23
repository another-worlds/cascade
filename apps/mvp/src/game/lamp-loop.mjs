// The lamps in a shader are a loop, not eight copies of the same code.
//
// three.js writes out the light of every lamp one after another ("unroll").
// With the pool of eight points and two spots (lights.mjs) each lit program
// carried ten copies of the whole surface, and the card needed 0.8 s to build
// one of them. Written once, it takes a third of that, and a lamp that does
// not reach the point costs nothing in the picture either: most of the time
// only two or three of the ten do.
//
// Nothing here has shadows or maps from points and spots, so those lines go.
import * as THREE from 'three';

const DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
const POINTS = `
	PointLight pointLight;
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		if ( directLight.visible ) { ${DIRECT} }
	}
`;
const SPOTS = `
	SpotLight spotLight;
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		if ( directLight.visible ) { ${DIRECT} }
	}
`;

let done = false;
/** Call before any material is compiled. */
export function lampLoop() {
  if (done) return;
  done = true;
  const S = THREE.ShaderChunk;
  for (const [head, body] of [['#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', POINTS], ['#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', SPOTS]]) {
    const at = S.lights_fragment_begin.indexOf(head), end = S.lights_fragment_begin.indexOf('#pragma unroll_loop_end', at), stop = S.lights_fragment_begin.indexOf('#endif', end);
    if (at < 0 || end < 0 || stop < 0) throw new Error(`lamp-loop: three.js changed its light chunk: ${head}`);
    S.lights_fragment_begin = S.lights_fragment_begin.slice(0, at + head.length) + body + S.lights_fragment_begin.slice(stop);
  }
}
