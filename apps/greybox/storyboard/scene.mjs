import * as T from '../node_modules/three/build/three.module.js';

const canvas = document.querySelector('canvas');
const renderer = new T.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
renderer.setSize(1440, 810, false);
renderer.setClearColor(0x101820);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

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
function worktable(x,z,parent=root) {
  const g=group(x,0,z,parent);
  box(0,0.91,0,3.5,0.17,1.16,steel,g);
  for(const dx of [-1.46,1.46])box(dx,0.43,0,0.18,0.86,0.95,ink,g);
  box(0,1.55,-0.68,3.48,1.28,0.13,ink,g);
  box(0,2.22,-0.56,3.49,0.10,0.40,steel,g);
  box(0,2.154,-0.5,3.13,0.04,0.17,white,g,true);
  return g;
}
function hangar() {
  clear();
  walls();
  locker(-3.75,2.25);
  sign('Б–12  /  БОКС ОБСЛУЖИВАНИЯ',0,3.8,-9.2,5.1,0.66,{});
  const bench=worktable(4,-2.2);
  sign('ВЕРСТАК',0,1.79,-0.60,2.04,0.31,{parent:bench,foreground:'#aef8e9'});
  box(0,1.12,0,0.72,0.23,0.42,pale,bench);
  light(4,2.4,-1.7,0xabe8dd,35,6);
  craft(0,-5.2);
  sign('ГРУЗ  →  S–12',0,0.031,4.4,1.14,0.82,{floor:true,foreground:'#ffd18a'});
  sign('ПРИВОД: ОТКАЗ\nЗамените кассету К–7',-3.60,2.79,1.12,2.49,0.62,{foreground:'#ffd18a'});
  box(-3.6,2.79,1.045,2.54,0.69,0.13,ink);
  view([0,1.67,8.4],[0,1.51,-2.2]);
}
function cartridge(x,y,z,{damaged=false,gray=false,parent=root}={}) {
  const g=group(x,y,z,parent);
  const shell=gray?0x9d9d9d:0x88a9ab, dark=gray?0x333333:ink, accent=gray?0xcecece:teal;
  box(0,0.10,0,0.81,0.20,0.44,shell,g);
  box(-0.23,0.13,-0.25,0.35,0.22,0.08,shell,g);
  for(let i=0;i<4;i++)box(-0.23+i*0.14,0.221,-0.11,0.032,0.07,0.18,dark,g);
  box(-0.32,0.10,0.235,0.11,0.12,0.11,accent,g);
  box(0.25,0.095,0.247,0.10,0.15,0.08,dark,g);
  sign('К–7',0,0.12,0.224,0.33,0.113,{parent:g,background:'#1d272e'});
  if(damaged) {
    const broken=box(0.445,0.10,0.015,0.12,0.19,0.44,gray?0x555555:0x925d46,g);
    broken.rotation.y=-0.23;
    broken.rotation.z=0.24;
    const points=[[0.37,0.217,-0.20],[0.322,0.214,-0.105],[0.375,0.214,-0.03],
      [0.32,0.214,0.087],[0.37,0.21,0.21]];
    const seam=[];
    for(let i=1;i<points.length;i++) {
      const [x1,,z1]=points[i-1], [x2,,z2]=points[i];
      seam.push(x1-0.013,0.204,z1,x2-0.009,0.204,z2,x1+0.013,0.204,z1,
        x1+0.013,0.204,z1,x2-0.009,0.204,z2,x2+0.009,0.204,z2);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(seam,3));
    const split=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x181818,side:T.DoubleSide}));
    g.add(split);
  } else {
    box(0.431,0.10,0,0.085,0.20,0.45,shell,g);
  }
  return g;
}
function seat(x,y,z,parent=root, gray=false) {
  const g=group(x,y,z,parent);
  const color=gray?0xb1b1b1:0x83adb0;
  box(0,0.04,0,1.14,0.08,0.70,ink,g);
  for(const side of [-1,1])box(side*0.52,0.075,0,0.09,0.10,0.70,color,g);
  box(0.205,0.07,-0.291,0.60,0.10,0.093,color,g);
  box(-0.473,0.082,0.265,0.14,0.15,0.11,color,g);
  box(-0.29,0.084,-0.328,0.33,0.095,0.11,color,g);
  sign('К–7',0,0.052,0.287,0.49,0.115,{floor:true,parent:g});
  return g;
}
function repair(state) {
  clear(0x283039,5,22);
  grid(8,8);
  box(0,1.9,-2.15,8,3.8,0.23,0x697a80);
  for(const x of [-3,-2,-1,0,1,2,3])box(x,1.9,-2.024,0.015,3.8,0.01,ink);
  const bench=worktable(0,0);
  const status={
    fault:'×  ПРИВОД: ОТКАЗ\nЗамените кассету К–7',
    swap:'↓  ГНЕЗДО К–7 СВОБОДНО\nУстановите исправную кассету',
    ready:'✓  ПРИВОД ГОТОВ\nКассета К–7 установлена',
    return:'✓  ЗАМЕР D4 СОХРАНЁН\nПривод готов',
    inspect:'СНЯТЫЙ БЛОК К–7\nОсмотр по желанию',
  }[state];
  if(state!=='inspect')sign(status,0,1.80,-0.605,2.8,0.56,{parent:bench,foreground:['ready','return'].includes(state)?'#aef8e9':'#f4efdf'});
  const ready=state==='ready'||state==='return';
  if(state==='inspect') {
    const tray=seat(0,1.006,0.07,bench,true);
    box(0,0.25,-0.315,1.09,0.50,0.065,0xa1a1a1,tray);
    box(0,0.48,-0.266,0.87,0.038,0.031,0x3c3c3c,tray);
    sign('СНЯТЫЙ БЛОК',0,0.41,-0.273,0.74,0.11,{parent:tray});
    cartridge(-0.02,0.10,0,{parent:tray,damaged:true,gray:true});
    view([0.46,1.58,1.15],[0,1.25,0.027],46);
  } else {
    const holder=seat(0.03,1.005,0.04,bench);
    if(state==='fault')cartridge(0,0.10,0,{parent:holder,damaged:true});
    if(ready)cartridge(0,0.10,0,{parent:holder});
    if(!ready)cartridge(-1.00,1.05,0.06,{parent:bench});
    if(state!=='fault')cartridge(1.07,1.05,0.07,{damaged:true,parent:bench});
    sign(ready?'ЛОЖЕМЕНТ':'ИСПРАВНАЯ',-1.03,1.0,0.46,0.84,0.18,{parent:bench,floor:true});
    sign('СНЯТАЯ',1.07,1.0,0.46,0.84,0.18,{parent:bench,floor:true});
    view([0.24,1.67,2.04],[0,1.345,-0.07],51);
  }
}
function carrier(z,raised=false) {
  const g=group(0,0,z);
  box(0,0.14,0,1.72,0.28,1.34,steel,g);
  for(const x of [-0.73,0.73]) {
    box(x,0.21,0,0.28,0.43,1.30,ink,g);
    rod([x,0.29,-0.43],[x*0.64,raised?0.85:0.44,0.19],0.083,amber,g);
    rod([x,0.29,0.46],[x*0.64,raised?0.85:0.44,-0.18],0.083,amber,g);
  }
  box(0,raised?0.859:0.455,0,1.31,0.10,1.1,ink,g);
  return g;
}
function crate(z,y,secured=false) {
  const g=group(0,y,z);
  box(0,0,0,0.98,0.77,0.84,0x8c9996,g);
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
  craft(0,-5.2);
  const at={stage:3.15,lift:0.55,secure:-3.76,unload:1.9}[state];
  const raised=state!=='stage' && state!=='unload';
  carrier(at,raised);
  crate(at,raised?1.3:0.895,state==='secure');
  sign({stage:'ГРУЗ К ПОГРУЗКЕ\nПодведите тележку к аппарели',
    lift:'ПОДЪЁМ\nГруз на тележке',unload:'ВЫГРУЗКА\nНа площадке Б–12',secure:'✓  ГРУЗ ЗАКРЕПЛЁН\nОтсек S–12'}[state],
    -2.2,1.57,1.046,2.32,0.61,{foreground:state==='secure'?'#aef8e9':'#ffd18a'});
  box(-2.2,1.02,0.955,2.37,1.66,0.14,ink);
  view([2.55,1.67,6.48],[-0.45,1.04,-1.25],52);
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
  const pier=group(20,0,19);
  pier.rotation.y=Math.PI/4;
  box(0,0,3.2,7.2,2.0,9.25,steel,pier);
  box(0,1.02,5.8,5.1,0.045,4.4,ink,pier);
  for(const x of [-2.6,2.6])box(x,1.12,5.8,0.18,0.12,4.4,amber,pier,true);
  sign('D4',0,2.72,7.90,4.7,1.65,{parent:pier,foreground:'#ffcf7f'});
  // Cockpit framing sits at the observer, sized in the same perspective as the view.
  view([37,21,67],[2,-1,0],50);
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
  clear(0x223846,18,92);
  grid(15,36);
  for(const z of [-12,-7,-2,3,8,13]) {
    frame(0,z,12,4.65,0x607780);
    box(0,4.5,z,6,0.10,0.095,white,root,true);
  }
  box(0,2.35,-17.7,15,4.7,0.30,0x54717b);
  box(-5.75,1.81,-13.9,3.71,3.63,0.24,0x425965);
  box(-5.65,1.28,-13.751,2.35,2.55,0.084,ink);
  box(-6.72,1.25,-13.70,0.067,2.5,0.07,teal,root,true);
  sign('D4  /  СЕРВИС\nЗамер под нагрузкой',-5.54,3.07,-13.72,3.8,0.76,{foreground:'#aef8e9'});
  sign('ТРАНЗИТ  →  ЖИЛЫЕ РАЙОНЫ',3.20,3.92,-12.04,5.1,0.54,{foreground:'#e0eff0'});
  sign('D4',-2.60,0.025,-5.9,1.38,0.61,{floor:true,foreground:'#aef8e9'});
  marks(-2.6,-12,10,teal);
  for(const x of [6.0,7.0])marks(x,-16,15,amber);
  for(const x of [9,12,15,18,21]) {
    for(let i=0;i<6;i++) {
      const z=-18+i*5+seed(x,i)*3.2, h=2+seed(x,z)*7;
      box(x,h/2-1,z,2.3,h,2.4,steel);
      for(let y=0.05;y<h-1;y+=0.78)box(x-1.157,y,z,0.029,0.105,1.78,i%2?teal:amber,root,true);
    }
  }
  view([0,1.67,3.25],[-0.8,1.94,-12.2],52);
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
  return -6 + ridge + 3.7*Math.sin(x*0.074+z*0.044)
    + 1.9*Math.sin(x*0.13-z*0.075) + Math.cos(x*0.31-z*0.27)*0.47;
}
function vista() {
  clear(0x9cbbcc,15,190);
  const bed=new T.PlaneGeometry(260,260,115,115);
  bed.rotateX(-Math.PI/2);
  const data=bed.attributes.position, colors=[], hue=new T.Color();
  for(let i=0;i<data.count;i++) {
    const x=data.getX(i), z=data.getZ(i)-60;
    const y=elevation(x,z)-1.5;
    data.setXYZ(i,x,y,z);
    hue.set(0x82977e).lerp(new T.Color(0x5d6457),0.5+0.5*Math.sin(x*0.065+z*0.054));
    if(y>2)hue.lerp(new T.Color(0x9e9a85),Math.min(1,(y-2)/7));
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
  craft(-3.55,3.0,0.76);
  const out=group(3.7,0,-3.2);
  box(0,1.11,0,4.0,2.22,3.33,steel,out);
  box(0,2.26,0,4.2,0.18,3.58,pale,out);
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
    if(state==='ground')view([-0.65,1.67,8.15],[2.15,1.49,-12],53);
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
