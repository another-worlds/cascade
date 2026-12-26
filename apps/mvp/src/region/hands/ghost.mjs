// The outline of the held thing where it would stand: a clear shell that
// glows at its edges, blue when it stands well, amber when it does not.
import * as THREE from 'three';
import {thingShell} from '../things.mjs';

export function createGhost(scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {uC: {value: new THREE.Color(0x67d3ff)}, uK: {value: 0}},
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main() { vec4 p = modelViewMatrix * vec4(position + normal * 0.0015, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; uniform float uK; varying vec3 vN; varying vec3 vV;
void main() {
#include <logdepthbuf_fragment>
float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * (0.55 + 1.2 * e * e), uK * (0.10 + 0.75 * pow(e, 1.8)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat);
  mesh.name = 'things:ghost'; mesh.visible = false; mesh.renderOrder = 5; mesh.userData.noCast = true; mesh.castShadow = false; mesh.receiveShadow = false;
  scene.add(mesh);
  let at = null, last = null, k = 0;
  return {
    mesh, still: 0,
    get on() { return !!at && k > 0.2; },
    get at() { return at; },
    set(held, s) { if (!held || !s) { at = null; return; } mesh.geometry = s.shape ?? held.group.userData.thing.shape ?? thingShell(held.group); at = s; mat.uniforms.uC.value.setHex(s.ok ? 0x67d3ff : 0xffa53a); },
    step(dt) { k += ((at ? 1 : 0) - k) * Math.min(1, dt * 12); if (at) last = at; },
    draw(eye) {
      mesh.visible = k > 0.03 && !!last;
      if (!mesh.visible) return;
      mat.uniforms.uK.value = k;
      mesh.position.set(last.p[0] - eye[0], last.p[1] - eye[1], last.p[2] - eye[2]); mesh.quaternion.copy(last.q);
    },
  };
}
