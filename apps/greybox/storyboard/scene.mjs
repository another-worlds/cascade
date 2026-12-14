import * as T from '../node_modules/three/build/three.module.js';

const canvas = document.querySelector('canvas');
const renderer = new T.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
renderer.setSize(1440, 810, false);
renderer.setClearColor(0x101820);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;

const ink = 0x17212a, steel = 0x536776, pale = 0x95a5ac, amber = 0xf4ae53;
const teal = 0x71e0d2, white = 0xefece1, rust = 0xff684b;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(54, 16/9, 0.025, 1600);
let root;
const V = (x,y,z) => new T.Vector3(x,y,z);
const materials = new Map();
function material(color, unlit = false) {
  const key = [color, unlit].join('/');
  if (!materials.has(key)) materials.set(key, unlit
    ? new T.MeshBasicMaterial({color})
    : new T.MeshStandardMaterial({color, roughness:0.84, metalness:0.13}));
  return materials.get(key);
}
function object(geometry, x,y,z, color, parent = root, unlit = false) {
  const mesh = new T.Mesh(geometry, material(color, unlit));
  mesh.position.set(x,y,z);
  mesh.castShadow=!unlit;
  mesh.receiveShadow=!unlit;
  parent.add(mesh);
  return mesh;
}
function box(x,y,z,w,h,d,color,parent=root,unlit=false) {
  return object(new T.BoxGeometry(w,h,d),x,y,z,color,parent,unlit);
}
function group(x=0,y=0,z=0,parent=root) {
  const g = new T.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
function rod(a,b,r,color,parent=root,unlit=false) {
  const av=V(...a), bv=V(...b), center=av.clone().lerp(bv,0.5);
  const m=object(new T.CylinderGeometry(r,r,av.distanceTo(bv),8),...center,color,parent,unlit);
  m.quaternion.setFromUnitVectors(V(0,1,0),bv.sub(av).normalize());
  return m;
}
function light(x,y,z,color,power,range) {
  const lamp=new T.PointLight(color,power,range);
  lamp.position.set(x,y,z);
  root.add(lamp);
}
const textures = new Map();
function lettering(copy, background, foreground) {
  const key=JSON.stringify([copy,background,foreground]);
  if (textures.has(key)) return textures.get(key);
  const plate=document.createElement('canvas');
  plate.width=1024;
  plate.height=256;
  const ctx=plate.getContext('2d');
  if(background) {
    ctx.fillStyle=background;
    ctx.fillRect(0,0,1024,256);
  }
  const lines=copy.split('\n');
  ctx.fillStyle=foreground;
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  if(lines.length>1) {
    ctx.font='650 83px system-ui, sans-serif';
    ctx.fillText(lines[0],512,79,950);
    ctx.font='550 62px system-ui, sans-serif';
    ctx.fillText(lines[1],512,185,950);
  } else {
    ctx.font='700 116px system-ui, sans-serif';
    ctx.fillText(lines[0],512,126,952);
  }
  const texture=new T.CanvasTexture(plate);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  textures.set(key,texture);
  return texture;
}
function sign(copy,x,y,z,w,h,{parent=root,background='#17232d',foreground='#f2f0df',floor=false}={}) {
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map:lettering(copy,background,foreground), transparent:!background, toneMapped:false,
  }));
  mesh.position.set(x,y,z);
  if(floor) mesh.rotation.x=-Math.PI/2;
  parent.add(mesh);
  return mesh;
}
function clear(fog=0x182630, near=12, far=48) {
  if(root) {
    scene.remove(root);
    root.traverse(o=>{
      if(o.geometry) o.geometry.dispose();
      if(o.material && ![...materials.values()].includes(o.material)) o.material.dispose();
    });
  }
  root=new T.Group();
  scene.add(root);
  scene.background=new T.Color(fog);
  scene.fog=new T.Fog(fog,near,far);
  root.add(new T.HemisphereLight(0xe3f2ff, 0x5f6266, 2.2));
  const key=new T.DirectionalLight(0xffebd2,3.05);
  key.position.set(-6,13,9);
  root.add(key);
}
function view(position,target,fov=54) {
  camera.fov=fov;
  camera.updateProjectionMatrix();
  camera.position.set(...position);
  camera.lookAt(...target);
}
function grid(w,d,color=0x394750) {
  box(0,-0.12,0,w,0.24,d,color);
  for(let x=-w/2; x<w/2; x+=1) box(x,0.004,0,0.012,0.008,d,ink);
  for(let z=-d/2;z<d/2;z+=1) box(0,0.004,z,w,0.008,0.012,ink);
}
function marks(x,z0,z1,color=amber) {
  for(let z=z0;z<z1;z+=0.66) {
    box(x,0.015,z,0.08,0.013,0.42,color,root,true);
  }
}
function frame(x,z,w,h,color=steel) {
  for(const side of [-1,1])box(x+side*w/2,h/2,z,0.24,h,0.28,color);
  box(x,h,z,w+0.24,0.24,0.28,color);
}
function locker(x,z) {
  box(x,1.03,z,1.72,2.06,0.45,ink);
  for(const dx of [-0.42,0.42]) {
    box(x+dx,1.02,z+0.24,0.77,1.78,0.055,steel);
    box(x+dx+0.27,1.02,z+0.282,0.055,0.25,0.05,pale);
    for(let i=0;i<4;i++)box(x+dx,0.48+i*0.09,z+0.275,0.46,0.023,0.025,ink);
  }
  sign('ЛИЧНЫЙ ШКАФЧИК',x,1.72,z+0.28,1.54,0.28,{foreground:'#aef8e9'});
}
function craft(x,z, scale=1) {
  const g=group(x,0,z);
  g.scale.setScalar(scale);
  box(0,1.35,-1.1,2.45,1.3,4.1,steel,g);
  box(0,1.95,-1.78,2.16,0.9,1.75,pale,g);
  box(0,2.08,-0.89,1.48,0.54,0.06,ink,g);
  for(const side of [-1,1]) {
    box(side*1.7,1.35,-1.5,1.09,0.34,2.22,steel,g);
    box(side*1.79,1.27,-1.3,0.58,0.64,1.7,ink,g);
    box(side*1.79,1.27,-0.444,0.42,0.28,0.03,teal,g,true);
    box(side*0.88,0.33,0.56,0.27,0.66,0.26,ink,g);
    box(side*0.88,0.07,0.56,0.59,0.14,0.48,ink,g);
    box(side*0.72,1.25,1.01,0.09,1.08,0.04,amber,g,true);
  }
  box(0,1.33,0.971,1.32,1.25,0.075,ink,g);
  const ramp=box(0,0.36,1.71,1.27,0.13,1.70,pale,g);
  ramp.rotation.x=0.34;
  for(let i=0;i<5;i++)box(0,0.62-i*0.105,1.19+i*0.26,1.16,0.022,0.055,ink,g);
  sign('S–12',0,1.96,1.02,0.75,0.22,{parent:g});
  return g;
}
function walls() {
  grid(15,19);
  box(0,2.4,-9.35,15,4.8,0.23,steel);
  for(const x of [-7.4,7.4])box(x,2.4,0,0.25,4.8,19,0x5e737a);
  for(const x of [-6.7,-4.4,-2.2,0,2.2,4.4,6.7]) {
    box(x,2.4,-9.16,0.10,4.8,0.12,ink);
  }
  for(const z of [-8,-4,0,4,8]) {
    box(0,4.72,z,14.5,0.20,0.26,ink);
    box(0,4.59,z,3.8,0.05,0.12,white,root,true);
  }
  for(const x of [-6.6,6.6]) {
    box(x,0.21,0,0.32,0.42,19,ink);
    box(x,0.44,0,0.18,0.036,19,0x7f9195);
  }
  for(const x of [-0.72,0.72]) {
    marks(x,-5.6,8.7);
    box(x*0.69,0.016,1.4,0.058,0.014,14.8,pale);
  }
}
function machined(x,y,z,w,h,d,r,color,parent=root) {
  const profile=new T.Shape();
  const outline=[
    [-w/2+r,-d/2],[w/2-r,-d/2],[w/2,-d/2+r],[w/2,d/2-r],
    [w/2-r,d/2],[-w/2+r,d/2],[-w/2,d/2-r],[-w/2,-d/2+r],
  ];
  outline.forEach(([u,v], index)=>index?profile.lineTo(u,v):profile.moveTo(u,v));
  profile.closePath();
  const bevel=Math.min(0.016,h/5);
  const geometry=new T.ExtrudeGeometry(profile,{depth:h-2*bevel,bevelEnabled:true,bevelSize:bevel,
    bevelThickness:bevel,bevelSegments:2,steps:1});
  geometry.rotateX(-Math.PI/2);
  geometry.translate(0,-h/2+bevel,0);
  return object(geometry,x,y,z,color,parent);
}

function fixtureLight(bench,neutral=false) {
  const fill=root.children.find(node=>node.isHemisphereLight);
  fill.intensity=1.02;
  root.children.find(node=>node.isDirectionalLight).intensity=0.48;
  const lamp=new T.SpotLight(neutral?0xffffff:0xffead0,24,5,0.61,0.65,2);
  lamp.position.set(-0.56,2.19,0.02);
  lamp.target.position.set(0.06,1.00,0.25);
  bench.add(lamp,lamp.target);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(1024,1024);
  lamp.shadow.normalBias=0.007;
  lamp.shadow.bias=-0.00015;
  for(const color of [[0x80b8ff,13,1.8], [0xffac65,9,-1.55]]) {
    const edge=new T.PointLight(neutral?0xffffff:color[0],color[1]*0.73,4);
    edge.position.set(color[2],1.65,-0.55);
    bench.add(edge);
  }
}
function worktable(x,z,parent=root) {
  const g=group(x,0,z,parent);
  machined(0,0.92,0,3.46,0.158,1.14,0.06,0x596364,g);
  machined(0,1.004,0.01,3.39,0.015,1.06,0.057,0x272e32,g);
  box(0,0.895,0.579,3.04,0.029,0.014,0xc08b58,g);
  for(const dx of [-1.44,1.44]) {
    machined(dx,0.43,0,0.17,0.86,0.95,0.035,ink,g);
    machined(dx,0.070,0.06,0.50,0.075,0.87,0.04,steel,g);
  }
  box(0.94,0.60,0,0.76,0.48,0.92,ink,g);
  for(const y of [0.43,0.59,0.75]) {
    machined(0.94,y,0.48,0.71,0.137,0.026,0.035,0x536065,g);
    box(0.94,y,0.502,0.24,0.017,0.025,ink,g);
  }
  for(const dx of [-1.65,1.65]) {
    box(dx,1.55,-0.57,0.074,1.21,0.074,0x546163,g);
    box(dx,2.15,-0.26,0.076,0.060,0.67,steel,g);
  }
  box(0,1.53,-0.64,3.35,1.01,0.089,0x252e32,g);
  machined(0,2.18,-0.09,3.30,0.068,0.37,0.045,ink,g);
  box(0,2.142,-0.09,2.93,0.009,0.10,0xffe5bb,g,true);
  for(const y of [1.29,1.52,1.75,1.98]) {
    for(let i=0;i<36;i++)box(-1.53+i*0.087,y,-0.592,0.017,0.019,0.008,0x4b5658,g);
  }
  // Tools remain in the work area, clear of the cradle and the display.
  for(let i=0;i<3;i++) {
    const tx=-1.22+i*0.20;
    rod([tx,1.34,-0.548],[tx+0.035,1.67,-0.548],0.022,0x9ba7a5,g);
    rod([tx,1.29,-0.548],[tx+0.017,1.45,-0.548],0.040,i===1?0xc48346:0x25282a,g);
  }
  for(const x of [-1.55,1.55])for(const z of [-0.45,0.46]){
    object(new T.CylinderGeometry(0.026,0.026,0.012,6),x,1.015,z,0xa49e8c,g);
  }
  return g;
}

function moduleHalf(outline, y, height, color, parent) {
  const shape=new T.Shape();
  outline.forEach(([x,z],index)=>index?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,
    bevelSize:0.004,bevelThickness:0.004,bevelSegments:1});
  geometry.rotateX(-Math.PI/2);
  return object(geometry,0,y,0,color,parent);
}
function cartridge(x,y,z,{damaged=false,gray=false,opened=false,parent=root}={}) {
  const g=group(x,y,z,parent);
  const shell=gray?0x989898:0xb7ae8e, dark=gray?0x333333:0x232e32;
  const edge=gray?0x777777:0x49868a, copper=gray?0x9d9d9d:0xb87943;
  machined(0,0.072,0,0.88,0.135,0.48,0.045,dark,g);
  machined(-0.18,0.034,-0.267,0.34,0.066,0.129,0.020,edge,g);
  machined(0,0.154,0.027,0.87,0.149,0.421,0.036,shell,g);
  machined(-0.16,0.233,-0.056,0.47,0.024,0.29,0.024,edge,g);
  for(let i=0;i<10;i++) {
    const dx=-0.35+i*0.042;
    machined(dx,0.27,-0.056,0.014,0.060,0.271,0.004,i%3===0?shell:edge,g);
  }
  sign('К–7',-0.13,0.149,0.255,0.34,0.088,{parent:g,foreground:'#e7e3d0'});
  for(const dx of [-0.36,0.35]) {
    object(new T.CylinderGeometry(0.025,0.025,0.024,6),dx,0.236,0.161,0x53534d,g);
  }
  machined(-0.36,0.093,0.267,0.14,0.096,0.060,0.016,copper,g);
  for(const h of [0.085,0.118,0.153]){
    rod([0.15,h,0.258],[0.36,h,0.258],0.008,dark,g);
  }
  // The ceramic cartridge has an open, irregular gap through the fractured solid.
  const left=[[-0.126,-0.133],[-0.004,-0.133],[-0.039,-0.075],[0.005,-0.026],
    [-0.012,0.022],[0.026,0.067],[-0.004,0.128],[-0.126,0.128]];
  const right=[[0.024,-0.133],[0.134,-0.133],[0.134,0.129],[0.024,0.129],
    [0.054,0.067],[0.017,0.021],[0.035,-0.026],[-0.004,-0.075]];
  const insert=group(0.248,0,-0.055,g);
  machined(0,0.218,0,0.33,0.022,0.318,0.029,dark,insert);
  if(damaged) {
    moduleHalf(left,0.233,0.026,gray?0xa8a8a8:0xc5b7a1,insert);
    const segment=group(0.061,0.010,0.007,insert);
    segment.rotation.y=-0.16;
    segment.rotation.z=0.10;
    moduleHalf(right,0.232,0.026,gray?0x999999:0xad9780,segment);
  } else {
    machined(0.0,0.247,0,0.26,0.034,0.253,0.016,gray?0xa8a8a8:0xc5b7a1,insert);
  }
  for(const dz of [-0.13,0.13])rod([-0.127,0.246,dz],[0.126,0.246,dz],0.008,copper,insert);
  if(opened) {
    const lid=group(0,0.244,-0.202,g);
    lid.rotation.x=1.10;
    machined(0,0,-0.221,0.92,0.058,0.45,0.034,dark,lid);
    machined(0,-0.029,-0.215,0.80,0.019,0.35,0.035,shell,lid);
    const layout=sign('К–7  /  СХЕМА',0,0.048,-0.354,0.39,0.072,{parent:lid,background:'#303633'});
    layout.rotation.x=-Math.PI/2;
    // The printed silhouettes repeat the positions of the two visible subassemblies.
    for(const dx of [-0.22,0.227]){
      const w=dx<0?0.31:0.216;
      machined(dx,0.041,-0.204,w,0.009,0.173,0.014,dark,lid);
      machined(dx,0.047,-0.204,w-0.023,0.006,0.145,0.012,shell,lid);
      for(const dz of [-0.039,0,0.039])box(dx,0.051,-0.204+dz,w-0.051,0.004,0.009,dark,lid);
    }
    rod([-0.44,0.24,-0.202],[0.44,0.24,-0.202],0.021,0x828985,g);
  } else {
    for(const side of [-1,1]) {
      machined(side*0.421,0.242,-0.011,0.043,0.031,0.357,0.013,dark,g);
    }
  }
  return g;
}
function seat(x,y,z,parent=root,gray=false) {
  const g=group(x,y,z,parent);
  const padded=gray?0x777777:0x566e68;
  const rail=gray?0xa3a3a3:0xad8052;
  machined(0,0.038,0,1.03,0.078,0.67,0.059,0x171d20,g);
  machined(0,0.079,0,0.91,0.018,0.532,0.046,padded,g);
  machined(0.31,0.091,-0.274,0.31,0.055,0.09,0.016,rail,g);
  machined(0.46,0.11,0.021,0.091,0.087,0.49,0.021,rail,g);
  machined(-0.47,0.11,0.054,0.085,0.087,0.42,0.021,rail,g);
  box(-0.352,0.099,-0.260,0.062,0.060,0.12,rail,g);
  box(-0.004,0.099,-0.258,0.053,0.06,0.113,rail,g);
  for(const dx of [-0.422,0.423])object(new T.CylinderGeometry(0.017,0.017,0.011,6),dx,0.091,0.294,0xaba796,g);
  sign('К–7',0,0.081,0.273,0.28,0.074,{floor:true,parent:g});
  return g;
}
function repair(state) {
  clear(0x222a2d,5,22);
  grid(8,8,0x31383b);
  box(0,1.9,-2.15,8,3.8,0.23,0x4b5658);
  for(const x of [-3,-2,-1,0,1,2,3]) {
    box(x,1.9,-2.024,0.014,3.8,0.014,ink);
    box(x+0.49,0.42,-2.02,0.81,0.59,0.036,0x555b59);
  }
  const bench=worktable(0,0);
  const gray=state==='gray';
  fixtureLight(bench,gray);
  if(state==='inspect'||state==='intact'||gray) {
    const tray=seat(0,1.014,0.10,bench,gray);
    cartridge(0,0.094,0,{parent:tray,damaged:state!=='intact',opened:true,gray});
    rod([0.58,1.028,0.34],[0.92,1.03,0.36],0.014,0x908d80,bench);
    rod([0.78,1.037,0.352],[0.99,1.038,0.365],0.026,0x54463b,bench);
    sign(state==='intact'?'ИСПРАВНАЯ':'СНЯТАЯ',0.595,1.017,0.018,0.34,0.088,{floor:true,parent:bench});
    view([0.39,1.80,1.08],[0.036,1.27,0.021],45);
    return;
  }
  const ready=state==='ready'||state==='return';
  const status={
    fault:'×  ПРИВОД: ОТКАЗ\nЗамените кассету К–7',
    swap:'↓  ГНЕЗДО СВОБОДНО\nУстановите кассету К–7',
    ready:'✓  ПРИВОД ГОТОВ\nКассета К–7 установлена',
    return:'✓  ЗАМЕР D4 СОХРАНЁН\nПривод готов',
  }[state];
  const screen=group(0.80,1.57,-0.415,bench);
  screen.rotation.y=-0.12;
  screen.rotation.x=-0.07;
  machined(0,0,0,1.22,0.38,0.12,0.027,ink,screen);
  box(0,0,0.081,1.19,0.37,0.033,0x525a57,screen);
  sign(status,0.0,0.0,0.102,1.12,0.31,{parent:screen,foreground:ready?'#aef8e9':'#ffd59e'});
  box(-0.63,0.0,0.085,0.017,0.21,0.011,ready?teal:amber,screen,true);
  rod([0.84,1.35,-0.54],[0.84,1.088,-0.44],0.022,0x323535,bench);
  const holder=seat(0.02,1.014,0.105,bench);
  if(state==='fault')cartridge(0,0.09,0,{parent:holder,damaged:true});
  if(ready)cartridge(0,0.09,0,{parent:holder});
  if(!ready)cartridge(-1.002,1.037,0.075,{parent:bench});
  if(state!=='fault')cartridge(1.062,1.033,0.075,{damaged:true,parent:bench});
  sign(ready?'ЗАПАС':'ИСПРАВНАЯ',-1.002,1.017,0.436,0.69,0.137,{parent:bench,floor:true});
  sign('СНЯТАЯ',1.062,1.017,0.436,0.69,0.137,{parent:bench,floor:true});
  view([0.13,1.67,2.01],[0.013,1.288,-0.04],53);
}

function hoistFrame() {
  for(const x of [-2.65,2.65]) {
    box(x,1.60,-3.28,0.28,3.2,0.35,0x59686b);
    box(x,0.51,-3.08,0.19,0.9,0.026,amber);
    box(x,3.18,-3.28,0.36,0.33,0.45,ink);
  }
  box(0,3.185,-3.26,5.55,0.30,0.39,0x59686b);
  box(0,2.95,-3.27,3.32,0.043,0.129,0xfce3b7,root,true);
  sign('S–12  /  ПОГРУЗКА',0,3.18,-3.053,1.75,0.22,{foreground:'#ffdc9d'});
}
function bayDressing() {
  for(const x of [-6.8,6.8]) {
    for(const z of [-7.4,-3.7,0,3.7,7.4]) {
      box(x,2.12,z,0.37,4.24,0.48,ink);
      box(x,4.01,z,0.45,0.21,0.60,pale);
      box(x,0.55,z+0.247,0.26,0.71,0.027,0x7b6651);
      const face=x<0?1:-1;
      box(x+face*0.21,2.41,z,0.030,0.53,0.070,0xf6c687,root,true);
    }
    for(const y of [3.48,3.79])rod([x,y,-9.35],[x,y,8.2],0.061,0x6f7773);
  }
  for(const z of [-7.0,-3.25,0.5,4.25]){
    box(0,0.018,z,1.78,0.014,0.078,ink);
    for(const x of [-1.18,1.18])box(x,0.022,z,0.25,0.010,0.090,pale);
  }
  hoistFrame();
}
function boardTerminal(copy,x,y,z,{parent=root,color='#ffdc9d',width=1.54}={}) {
  machined(x,y,z,width+0.12,0.54,0.11,0.02,0x20292e,parent);
  box(x,y,z+0.061,width+0.095,0.45,0.035,0x526669,parent);
  sign(copy,x,y,z+0.081,width,0.39,{parent,foreground:color});
  box(x-width/2+0.035,y-0.237,z+0.058,0.086,0.011,0.019,amber,parent,true);
}
function hangar() {
  clear(0x213038,13,42);
  walls();
  bayDressing();
  locker(-3.72,2.78);
  sign('Б–12',-4.04,3.04,-7.54,2.25,0.80,{foreground:'#ffda9a'});
  box(-4.04,3.04,-7.59,2.31,0.86,0.093,0x232a2b);
  const bench=worktable(3.34,0.23);
  light(3.23,2.20,0.34,0xffc987,20,5.8);
  sign('ВЕРСТАК',0.60,1.89,-0.575,1.46,0.29,{parent:bench,foreground:'#ede2c8'});
  cartridge(0,1.022,0.10,{parent:bench,damaged:true});
  craft(0,-5.82);
  boardTerminal('×  ПРИВОД: ОТКАЗ\nЗамените кассету К–7',-2.11,1.62,1.83);
  box(-2.11,0.80,1.81,0.14,1.38,0.16,ink);
  sign('ГРУЗ  →  S–12',0,0.031,4.4,1.14,0.82,{floor:true,foreground:'#ffd18a'});
  frame(0,6.68,7.7,3.43,0x687471);
  view([-0.54,1.67,8.28],[0.58,1.48,-1.13],57);
}

function carrier(z,raised=false) {
  const g=group(0,0,z);
  box(0,0.14,0,1.72,0.28,1.34,steel,g);
  for(const x of [-0.73,0.73]) {
    box(x,0.21,0,0.28,0.43,1.30,ink,g);
    rod([x,0.29,-0.43],[x*0.64,raised?0.85:0.44,0.19],0.083,amber,g);
    rod([x,0.29,0.46],[x*0.64,raised?0.85:0.44,-0.18],0.083,amber,g);
  }
  for(const x of [-0.79,0.79])for(const z of [-0.48,0.48]) {
    const wheel=object(new T.CylinderGeometry(0.115,0.115,0.14,12),x,0.117,z,0x242729,g);
    wheel.rotation.z=Math.PI/2;
  }
  machined(0,raised?0.859:0.455,0,1.31,0.10,1.1,0.06,ink,g);
  return g;
}
function crate(z,y,secured=false) {
  const g=group(0,y,z);
  machined(0,0,0,0.96,0.74,0.82,0.075,0x9eaaa3,g);
  for(const y of [-0.37,0.37])machined(0,y,0,1.06,0.09,0.92,0.084,ink,g);
  for(const x of [-0.487,0.487])for(const z of [-0.392,0.392])box(x,0,z,0.062,0.65,0.075,0x6a7a75,g);
  for(const x of [-0.41,0.41]) {
    box(x,0,0.424,0.105,0.79,0.028,ink,g);
    box(x,0.4,0,0.105,0.04,0.83,ink,g);
    box(x,0.36,0.46,0.10,0.115,0.075,amber,g);
    if(secured)box(x,0.04,0.46,0.12,0.64,0.052,teal,g);
  }
  sign('ГРУЗ  /  480 КГ',0,0.03,0.443,0.69,0.22,{parent:g});
}
function freight(state) {
  clear();
  walls();
  bayDressing();
  craft(0,-5.82);
  const at={stage:3.15,lift:0.55,secure:-4.50,unload:1.9}[state];
  const raised=state!=='stage' && state!=='unload';
  carrier(at,raised);
  crate(at,raised?1.3:0.895,state==='secure');
  sign({stage:'ГРУЗ К ПОГРУЗКЕ\nПодведите тележку к аппарели',
    lift:'ПОДЪЁМ\nГруз на тележке',unload:'ВЫГРУЗКА\nНа площадке Б–12',secure:'✓  ГРУЗ ЗАКРЕПЛЁН\nОтсек S–12'}[state],
    -2.2,1.57,1.046,2.32,0.61,{foreground:state==='secure'?'#aef8e9':'#ffd18a'});
  box(-2.2,1.02,0.955,2.37,1.66,0.14,ink);
  view([2.22,1.67,6.05],[-0.28,1.12,-1.50],55);
}

const seed=(x,z)=>{const f=Math.sin(x*127.13+z*337.81)*43758.5453;return f-Math.floor(f);};
function stars(size=360,count=700) {
  const data=[];
  for(let i=0;i<count;i++) {
    const angle=seed(i,3)*2*Math.PI, y=seed(i,8)*2-1;
    const radius=Math.sqrt(1-y*y);
    data.push(Math.cos(angle)*radius*size,y*size,Math.sin(angle)*radius*size);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(data,3));
  root.add(new T.Points(geometry,new T.PointsMaterial({color:0xc9ddeb,size:0.36,sizeAttenuation:true,fog:false})));
}
function groundMap() {
  if(textures.has('planet')) return textures.get('planet');
  const c=document.createElement('canvas');
  c.width=1024;c.height=512;
  const ctx=c.getContext('2d'), image=ctx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++) {
    const u=(x/c.width)*Math.PI*2,v=(y/c.height)*Math.PI*2;
    const coast = Math.sin(u*3+Math.sin(v*2)*1.3)*0.56 + Math.sin(u*7-v*2.07)*0.23
      + Math.cos(v*6+u*2)*0.25 + Math.sin(u*17+v*20)*0.062;
    const cloud = Math.max(0,Math.sin(v*9+Math.sin(u*3.0)*2+Math.cos(u*7))*0.74+Math.sin(u*11-v*12)*0.28-0.33);
    const rgb=coast>0.13 ? [83+coast*47,100+coast*32,87+coast*29] : [28,76,109];
    const index=(x+y*c.width)*4;
    for(let i=0;i<3;i++)image.data[index+i]=rgb[i]+cloud*128;
    image.data[index+3]=255;
  }
  ctx.putImageData(image,0,0);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  textures.set('planet',texture);
  return texture;
}
function orbit() {
  clear(0x101927,340,900);
  stars();
  const globe=object(new T.SphereGeometry(113,72,40),0,-112,-83,0xaecce8);
  globe.rotation.set(0.48,0.66,-0.55);
  globe.material=new T.MeshLambertMaterial({map:groundMap(),emissive:0x182631,emissiveIntensity:0.65});
  const ring=object(new T.TorusGeometry(27,1.5,9,128),0,0,0,0x4b5f6d);
  ring.rotation.x=Math.PI/2;
  for(const y of [-0.95,0.95]){
    const rim=object(new T.TorusGeometry(27.4,0.105,6,128),0,y,0,teal,root,true);
    rim.rotation.x=Math.PI/2;
  }
  object(new T.CylinderGeometry(3.6,3.6,4.1,12),0,0,0,steel);
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    rod([0,0,0],[27*Math.cos(a),0,27*Math.sin(a)],0.49,steel);
  }
  for(let i=0;i<72;i++) {
    const a=i*Math.PI/36;
    const h=1.2+seed(i,3)*4.2, r=25.9+seed(i,4)*2.5;
    const g=group(r*Math.cos(a),0,r*Math.sin(a));
    g.rotation.y=-a;
    box(0,h/2,0,1.03,h,1.67,i%5===0?pale:steel,g);
    for(let y=0.6;y<h-0.3;y+=0.56)box(0.522,y,0,0.024,0.086,1.3,i%7===0?amber:teal,g,true);
  }
  // Continuous paired rails visually connect the districts on either side of the berth.
  for(const [r,y,tint] of [[23.6,-0.5,0x98b6b8],[29.05,-0.23,0x263944],[30.6,-0.55,0x527683]]){
    const rail=object(new T.TorusGeometry(r,0.24,7,128),0,y,0,tint);
    rail.rotation.x=Math.PI/2;
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const n=group(27*Math.cos(a),-0.70,27*Math.sin(a));
    n.rotation.y=-a;
    machined(0,-0.62,0,5.6,0.85,2.81,0.28,0x36505d,n);
    box(2.64,-0.53,0,0.05,0.125,1.87,i%3===0?amber:teal,n,true);
    for(const z of [-1.06,1.06])rod([-2.62,-0.59,z],[2.64,-0.59,z],0.042,pale,n);
  }
  const pier=group(20,0,19);
  pier.rotation.y=Math.PI/4;
  box(0,0,3.2,7.2,2.0,9.25,steel,pier);
  box(0,1.02,5.8,5.1,0.045,4.4,ink,pier);
  for(const x of [-3.13,3.13]) {
    rod([x,0.67,1.8],[x,2.42,7.75],0.16,pale,pier);
    box(x,2.30,7.75,0.32,0.22,0.30,amber,pier,true);
  }
  for(const x of [-2.6,2.6])box(x,1.12,5.8,0.18,0.12,4.4,amber,pier,true);
  sign('D4',0,2.72,7.90,4.7,1.65,{parent:pier,foreground:'#ffcf7f'});
  // Cockpit framing sits at the observer, sized in the same perspective as the view.
  view([35,16,60],[1,-1,0],49);
  const glass=group();
  glass.position.copy(camera.position);
  glass.quaternion.copy(camera.quaternion);
  for(const x of [-3.9,3.9]) {
    const strut=box(x,0,-6,0.25,5.1,0.38,ink,glass);
    strut.rotation.z=x<0?-0.29:0.29;
  }
  box(0,-2.26,-6,9.65,0.96,0.70,ink,glass);
  sign('ST–400  /  ПРИЧАЛ D4',0,-2.0,-5.62,2.7,0.33,{parent:glass,foreground:'#ffcf7f'});
}
function concourse() {
  clear(0x182d45,22,94);
  grid(16,35,0x344755);
  for(const z of [-13,-8,-3,2,7,12]) {
    box(0,4.69,z,15.9,0.24,0.41,ink);
    box(-2.42,4.54,z,4.7,0.06,0.096,0xf4d9ad,root,true);
    box(6.73,2.26,z,0.29,4.55,0.27,steel);
    box(6.73,0.55,z,0.39,1.06,0.42,ink);
  }
  for(const x of [-7,-5.9,-4.8]) {
    box(x,3.53,-2.4,0.08,0.12,24.0,0x7d8a90);
  }
  // The back wall has a real left opening with a lit fixture beyond it.
  for(const [x,w] of [[-7.11,1.34],[1.62,10.60]]){
    box(x,1.89,-11.0,w,3.78,0.38,0x54646c);
  }
  box(0,4.26,-11.0,15.7,0.97,0.40,ink);
  box(-5.15,3.48,-10.69,2.61,0.23,0.32,steel);
  for(const x of [-6.38,-3.86]) {
    box(x,1.81,-10.70,0.29,3.64,0.29,0x7c8b87);
    box(x,1.81,-10.53,0.067,2.75,0.040,teal,root,true);
  }
  boardTerminal('D4  /  СЕРВИС\nЗамер под нагрузкой',-5.13,3.98,-10.75,{color:'#aef8e9',width:2.43});
  box(-5.08,1.7,-14.15,3.38,3.4,0.23,0x6c7f7d);
  const glimpse=worktable(-5.1,-13.41);
  glimpse.scale.set(0.67,0.85,0.76);
  light(-5.12,2.7,-12.24,0xffbe8a,24,5.1);
  // Left path physically joins the service entrance; the right line ends at transit.
  for(let i=0;i<23;i++) {
    const z=3-i*0.57;
    const x=-2.94-Math.min(i/19,1)*2.35;
    const strip=box(x,0.021,z,0.086,0.009,0.410,teal,root,true);
    strip.rotation.y=i<19?0.216:0;
  }
  sign('D4',-3.28,0.029,0.20,0.82,0.60,{floor:true,foreground:'#aef8e9'});
  marks(4.22,-8.30,7,amber);
  for(const z of [-7,-4,-1,2,5,8]) {
    box(6.13,0.64,z,0.12,1.28,0.15,ink);
  }
  box(6.13,1.27,0,0.083,0.092,17,0x9b9f94);
  for(const x of [9,12,15,19,24]) {
    for(let i=0;i<7;i++) {
      const z=-28+i*5.3+seed(x,i)*2.2, h=2+seed(x,z)*9;
      box(x,h/2-3,z,2.3,h,2.4,steel);
      for(let y=-2.1;y<h-3.15;y+=0.71) {
        box(x-1.157,y,z,0.029,0.086,1.76,i%3?teal:amber,root,true);
      }
    }
  }
  const shuttle=group(8.43,-0.60,-5.3);
  machined(0,0.63,0,2.43,1.17,6.91,0.32,0xa69c85,shuttle);
  machined(0,1.21,0,2.31,0.47,6.80,0.31,0x455f67,shuttle);
  for(const z of [-2.18,-1.26,-0.34,0.58,1.50,2.42]){
    box(-1.174,1.205,z,0.018,0.26,0.63,0xc5ddd5,shuttle,true);
  }
  box(0.0,0.82,3.47,1.45,0.098,0.03,amber,shuttle,true);
  sign('ТРАНЗИТ  →  ПЕРРОН',5.57,2.89,-5.98,2.42,0.54,{foreground:'#ffe0a3'});
  box(5.57,2.89,-6.06,2.48,0.60,0.12,0x202c35);
  view([0.64,1.67,3.78],[1.16,2.18,-10.6],55);
}

function service() {
  clear(0x263a43,8,35);
  grid(9,10);
  for(const x of [-3.95,3.95])box(x,2,0,0.24,4,10,steel);
  box(0,2,-3.00,8,4,0.25,steel);
  for(const x of [-3,-1,1,3])box(x,2,-2.86,0.055,4,0.05,ink);
  sign('D4  /  СТЕНД ПОД НАГРУЗКОЙ',0,2.95,-2.83,4.4,0.52,{foreground:'#aef8e9'});
  const fixture=worktable(-0.41,-1.38);
  sign('✓  ЗАМЕР СОХРАНЁН\nКассета К–7',0,1.82,-0.596,2.67,0.46,{parent:fixture,foreground:'#aef8e9'});
  const cradle=seat(0.0,1.014,0.07,fixture);
  cartridge(0,0.10,0,{parent:cradle});
  for(const x of [-1.12,1.12]) {
    box(x,1.16,0.14,0.40,0.32,0.41,steel,fixture);
    rod([x,1.20,0.14],[x*0.36,1.20,0.14],0.069,teal,fixture);
  }
  box(2.0,1.0,-1.16,0.94,2.0,0.59,ink);
  sign('НАГРУЗКА',2.0,1.78,-0.85,0.81,0.23,{foreground:'#aef8e9'});
  for(let i=0;i<4;i++)box(1.78+0.15*i,0.95+0.11*i,-0.845,0.087,0.29+0.20*i,0.019,teal,root,true);
  marks(-2.55,-2,5,teal);
  view([1.75,1.67,2.77],[0,1.72,-1.4],49);
}
function elevation(x,z) {
  const ridge=12*Math.exp(-Math.pow((z+59+Math.sin(x*0.073)*6)/13,2));
  const peaks=15*Math.exp(-((x+15)**2)/92-((z+62)**2)/180)
    +11*Math.exp(-((x-8)**2)/82-((z+67)**2)/188);
  return -6 + ridge + peaks + 3.7*Math.sin(x*0.074+z*0.044)
    + 1.9*Math.sin(x*0.13-z*0.075) + Math.cos(x*0.31-z*0.27)*0.47;
}
function vista() {
  clear(0x9ebbc6,29,199);
  const bed=new T.PlaneGeometry(260,260,156,156);
  bed.rotateX(-Math.PI/2);
  const data=bed.attributes.position, colors=[], hue=new T.Color();
  for(let i=0;i<data.count;i++) {
    const x=data.getX(i), z=data.getZ(i)-60;
    const y=elevation(x,z)-1.5;
    data.setXYZ(i,x,y,z);
    hue.set(0x82977e).lerp(new T.Color(0x4f5b4b),0.53+0.28*Math.sin(x*0.065+z*0.054)+0.11*seed(x,z));
    if(y>2) {
      const band=0.75+0.22*Math.sin(y*1.63+x*0.053)+0.14*Math.sin(z*0.39);
      hue.lerp(new T.Color(0xa6a18c),Math.min(1,(y-2)/8)*band);
    }
    colors.push(hue.r,hue.g,hue.b);
  }
  bed.computeVertexNormals();
  bed.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const land=new T.Mesh(bed,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  root.add(land);
  const lake=object(new T.CircleGeometry(1,72),12,-4.5,-26,0x498e9d);
  lake.rotation.x=-Math.PI/2;
  lake.scale.set(32,23,1);
  box(-0.2,-0.14,0.7,14.0,0.28,17.0,0x637a81);
  for(const x of [-1.01,1.01])marks(x,4.5,9.2,amber);
  for(const x of [-6.9,6.7]) {
    box(x,-0.01,0.7,0.12,0.13,17,ink);
    for(let z=-7;z<9;z+=2.1)box(x,0.13,z,0.17,0.22,0.27,amber,root,true);
  }
  for(const x of [-5.4,4.9])for(const z of [-5.2,6.2])box(x,-2.0,z,0.72,4,0.75,ink);
  for(const x of [-6.9,6.7]){
    for(const z of [-5.6,-2.5,0.6,3.7,6.8]){
      box(x,0.52,z,0.078,1.039,0.115,0x596b69);
    }
    box(x,0.99,0.45,0.088,0.083,15.4,0xa3aaa1);
  }
  craft(-3.55,3.0,0.76);
  const out=group(3.7,0,-3.2);
  box(0,1.11,0,4.0,2.22,3.33,steel,out);
  machined(0,2.27,0,4.2,0.18,3.56,0.20,pale,out);
  for(const x of [-1.54,1.54]) {
    box(x,1.11,1.72,0.095,2.03,0.096,steel,out);
    box(x,2.10,1.794,0.172,0.37,0.05,amber,out,true);
  }
  box(0,0.90,1.682,1.09,1.80,0.08,ink,out);
  box(-0.92,1.06,1.72,0.38,0.64,0.12,teal,out,true);
  sign('МАЯК  /  R7',0,1.93,1.727,2.88,0.38,{parent:out});
  box(-1.65,4.35,0.1,0.079,4.2,0.085,ink,out);
  box(-1.65,6.38,0.1,0.22,0.31,0.23,amber,out,true);
  for(const y of [3.72,4.9,5.97]) rod([-2.28,y,0.1],[-1.03,y,0.1],0.044,ink,out);
  return out;
}
function ridge(state) {
  const beacon=vista();
  if(state==='descend') {
    view([13.8,14,34],[4,-0.1,-19],51);
    const cabin=group();
    cabin.position.copy(camera.position);
    cabin.quaternion.copy(camera.quaternion);
    for(const x of [-3.3,3.3]) {
      const strut=box(x,0,-5,0.20,4.1,0.30,ink,cabin);
      strut.rotation.z=x<0?-0.18:0.18;
    }
    box(0,-2.04,-5,8.49,0.73,0.48,ink,cabin);
    sign('ЗАХОД  /  МАЯК R7',0,-1.93,-4.72,2.4,0.31,{parent:cabin,foreground:'#ffcf7f'});
  } else {
    if(state==='ground')view([-0.95,1.67,8.12],[1.92,1.60,-30],56);
    else {
      const cleared=state==='secured';
      if(!cleared) {
        for(const dy of [0.65,1.16])box(0,dy,1.73,1.03,0.15,0.094,amber,beacon);
        const sentry=group(-0.89,0.72,-1.62);
        box(0,0,0,0.68,0.34,0.52,ink,sentry);
        box(0,0,0.278,0.37,0.077,0.024,rust,sentry,true);
        for(const x of [-0.36,0.36])rod([x,0.03,0],[x*1.6,-0.72,0.15],0.057,steel,sentry);
      } else {
        box(-0.87,0.085,-1.62,0.54,0.17,1.1,ink);
        box(-0.69,0.28,-1.59,0.66,0.23,0.71,0x555f60).rotation.z=0.4;
        box(-0.40,0.35,-1.24,0.093,0.105,0.09,white,root,true);
        box(0,0.74,1.71,0.44,0.36,0.07,teal,beacon,true);
      }
      box(5.67,0.52,-1.20,0.16,1.0,0.36,ink);
      sign(cleared?'✓  ДОЗОР ОТКЛЮЧЁН\nДанные маяка доступны':'×  ДОЗОР АКТИВЕН\nДоступ к маяку закрыт',5.67,1.34,-0.984,2.26,0.63,{foreground:cleared?'#aef8e9':'#ffd18a'});
      box(5.67,1.34,-1.06,2.33,0.68,0.12,ink);
      view([0.24,1.67,5.95],[2.34,1.18,-2.84],54);
    }
  }
}
function facade(offset) {
  clear(0x374d5d,35,100);
  grid(23,32,0x4b5960);
  box(0,6.1,-5,11.0,12.2,1.59,0x617482);
  for(const x of [-5.4,-1.8,1.8,5.4])box(x,6.1,-4.16,0.185,12.2,0.17,pale);
  for(let col=0;col<12;col++)for(let row=0;row<10;row++) {
    const x=(col-5.5)*0.88,y=0.73+row*1.10;
    box(x,y,-4.15,0.66,0.77,0.07,ink);
    box(x,y,-4.102,0.52,0.63,0.028,seed(row,col)>0.48?0xf3ce93:0x344d61,root,true);
  }
  for(const x of [-7.1,7.2])box(x,6.6,-7.1,1.9,13.2,5.0,0x4e687c);
  rod([1.825,0.3,-4.036],[1.825,3.18,-4.036],0.026,amber,root,true);
  sign('F–04',2.5,1.36,-4.05,0.78,0.26,{foreground:'#ffcf7f'});
  view([offset,1.67,3.36],[0.8,3.55,-4.04],54);
}
export const frames = [
  ['01-arrival','Б‑12 · задача и ориентиры',hangar],
  ['02-fault','Привод не готов',()=>repair('fault')],
  ['03-swap','Гнездо и замена',()=>repair('swap')],
  ['04-ready','Готовность привода',()=>repair('ready')],
  ['05-inspect','Осмотр по желанию',()=>repair('inspect')],
  ['22-inspect-intact','К–7 · исправная кассета для сравнения',()=>repair('intact')],
  ['21-inspect-gray','К–7 · проверка формы без цвета',()=>repair('gray')],
  ['06-cargo-stage','Тяжёлый груз на тележке',()=>freight('stage')],
  ['07-cargo-lift','Подъём груза',()=>freight('lift')],
  ['08-cargo-secure','Груз в креплении',()=>freight('secure')],
  ['09-orbit','Орбита · причал D4',orbit],
  ['10-concourse','D4 · сервис и транзит',concourse],
  ['16-d4-load','D4 · замер под нагрузкой',service],
  ['11-descent','Посадка · маяк R7',()=>ridge('descend')],
  ['12-ground','Поверхность · маяк R7',()=>ridge('ground')],
  ['19-threat','Дозор · проход закрыт',()=>ridge('threat')],
  ['13-aftermath','Последствие · проход открыт',()=>ridge('secured')],
  ['17-return','Б‑12 · результат на верстаке',()=>repair('return')],
  ['18-cargo-unload','Б‑12 · выгрузка',()=>freight('unload')],
  ['14-facade-a','Фасад F‑04 · первый вид',()=>facade(-1.45)],
  ['15-facade-b','Фасад F‑04 · смещение вправо',()=>facade(1.45)],
];
const title=document.querySelector('#frame-title');
const selector=document.querySelector('#frames');
const help=document.querySelector('dialog');
let active=0;
let helpTrigger;
for(const [index,[,label]] of frames.entries()) selector.add(new Option(label,String(index)));
function show(index) {
  active=(index+frames.length)%frames.length;
  const [id,label,build]=frames[active];
  build();
  renderer.render(scene,camera);
  title.textContent=label;
  selector.value=String(active);
  document.documentElement.dataset.frame=id;
  history.replaceState(null,'','#'+id);
}
selector.addEventListener('change',()=>show(Number(selector.value)));
document.querySelector('#previous').addEventListener('click',()=>show(active-1));
document.querySelector('#next').addEventListener('click',()=>show(active+1));
function openHelp() {
  const [id,label]=frames[active];
  const objectives={
    '01-arrival':'Найди верстак в Б‑12 и замени кассету К–7.',
    '02-fault':'Замени неисправную кассету К–7. Исправная лежит слева.',
    '03-swap':'Поставь исправную кассету в свободное гнездо К–7.',
    '04-ready':'Привод готов. Закрой справку и продолжай подготовку.',
    '05-inspect':'Рассмотри снятую кассету. После осмотра можно вернуться к замене.',
    '09-orbit':'Совмести маршрут с причалом D4.',
    '10-concourse':'Линия D4 ведёт к сервисному стенду.',
  };
  document.querySelector('#objective').textContent=objectives[id] || label;
  helpTrigger=document.activeElement;
  help.showModal();
}
document.querySelector('#help').addEventListener('click',openHelp);
help.addEventListener('close',()=>helpTrigger?.focus());
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !help.open) {
    event.preventDefault();
    openHelp();
  }
  if(help.open || event.target===selector) return;
  if(event.key==='ArrowRight')show(active+1);
  if(event.key==='ArrowLeft')show(active-1);
});
window.storyboard={
  select(id) {
    const i=frames.findIndex(frame=>frame[0]===id);
    if(i<0)throw Error('Unknown frame: '+id);
    show(i);
  },
  frames:frames.map(([id])=>id),
  sampleFacade() {
    // Sample the interior of the same bright pane after each camera move.
    const pixel=V((6-5.5)*0.88,0.73+2*1.10,-4.084).project(camera);
    const gl=renderer.getContext();
    const rgba=new Uint8Array(4);
    gl.readPixels(Math.floor((pixel.x+1)*canvas.width/2),Math.floor((pixel.y+1)*canvas.height/2),
      1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return [...rgba];
  },
};
const initial=frames.findIndex(([id])=>id===location.hash.slice(1));
show(initial<0?0:initial);
