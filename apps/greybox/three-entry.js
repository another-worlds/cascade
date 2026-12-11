// The parts of three.js that the grey 3D page uses. build.sh bundles only
// these, so the page loads about 550 KB of three.js (about 140 KB gzipped)
// instead of all of it. build.sh fails if the page uses a part not listed.
export {
  BackSide, BoxGeometry, CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, EdgesGeometry, Float32BufferAttribute, FogExp2, Group, HemisphereLight,
  InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera,
  Path, PlaneGeometry, PointLight, Raycaster, RepeatWrapping, SRGBColorSpace, Scene, Shape, ShapeGeometry, SphereGeometry,
  Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';
export { Reflector } from 'three/addons/objects/Reflector.js';
