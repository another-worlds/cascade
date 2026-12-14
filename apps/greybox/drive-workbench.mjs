// Codex · B-12 production-greybox art and the view of Rust workshop readings.
export const profileNames = {economy:'Эконом', standard:'Штатный', boost:'Форсаж'};
const colors = {dark:0x242d31, steel:0x717e7f, ceramic:0xd4cbb3, teal:0x619797, copper:0xc08c54};
const skin = new Map();

function material(T,color,glow=false) {
  const key = glow ? -color : color;
  if (!skin.has(key)) skin.set(key,glow
    ? new T.MeshBasicMaterial({color})
    : new T.MeshStandardMaterial({color,metalness:0.12,roughness:0.73}));
  return skin.get(key);
}
function mesh(T,parent,geometry,color,x,y,z,glow=false) {
  const node = new T.Mesh(geometry,material(T,color,glow));
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}
function box(T,parent,x,y,z,w,h,d,color,glow=false) {
  return mesh(T,parent,new T.BoxGeometry(w,h,d),color,x,y,z,glow);
}
function shell(T,parent,x,y,z,w,h,d,color) {
  const a=w/2,b=d/2, v=Math.min(0.016,a*0.36,b*0.36);
  const profile = new T.Shape();
  const corners=[[-a+v,-b],[a-v,-b],[a,-b+v],[a,b-v],[a-v,b],[-a+v,b],[-a,b-v],[-a,-b+v]];
  for (const [index,[u,t]] of corners.entries()) {
    if (index) profile.lineTo(u,t);
    else profile.moveTo(u,t);
  }
  profile.closePath();
  const bevel=Math.min(0.005,h/6);
  const geometry = new T.ExtrudeGeometry(profile,{
    depth:h-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,
  });
  geometry.rotateX(-Math.PI/2);
  geometry.translate(0,-h/2+bevel,0);
  return mesh(T,parent,geometry,color,x,y,z);
}
function plate(T,parent,document,text,x,y,z,w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#15242a';
  ctx.fillRect(0,0,512,128);
  ctx.font='bold 60px system-ui,sans-serif';
  ctx.fillStyle='#e6e8d7';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,256,66,474);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));
  m.rotation.y=Math.PI; // west work aisle faces the -Z side of the station
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}
const marks = {rotor:'Р-3',quiet:'Р-2',sprint:'Р-8',wide:'Р-7',heavy:'Р-6',wrong:'Т-5',surge:'Р-9',salvage:'Р-11',interceptor_rotor:'Р-14'};

export function buildDrivePart(T,document,item) {
  const width=item.length_mm/1000;
  // The transparent proxy keeps the same primary target as the route.
  const proxy=new T.Mesh(new T.CylinderGeometry(0.082,0.082,width,12).rotateZ(Math.PI / 2),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  const variant=item.plug==='T' ? 0xad8053 : item.id==='sprint'||item.id==='surge' ? 0xb67a4e : colors.teal;
  shell(T,proxy,0,-0.046,0,width,0.040,0.127,colors.dark);
  shell(T,proxy,0,0.005,0,width*0.98,0.061,0.124,colors.ceramic);
  shell(T,proxy,-width*0.32,-0.01,-0.067,width*0.22,0.034,0.019,variant);
  shell(T,proxy,width*0.43,0.0,0,width*0.11,0.056,0.116,colors.steel);
  plate(T,proxy,document,marks[item.id],0,0.003,-0.074,width*0.38,0.031);
  const fins=Array.from({length:5},(_,index)=>shell(T,proxy,(-0.37+index*0.10)*width,
    0.061,0.002,width*0.06,0.025,0.094,variant));
  const duct=shell(T,proxy,-width*0.18,0.085,0,width*0.49,0.027,0.099,colors.dark);
  const good=shell(T,proxy,width*0.25,0.054,0.001,width*0.23,0.032,0.093,colors.ceramic);
  const fracture = new T.Group();
  proxy.add(fracture);
  // Two solids follow the same jagged break, with a visible gap and offset.
  const split=[[-0.025,-0.043],[-0.002,-0.043],[-0.007,-0.021],[0.001,0.001],
    [-0.006,0.025],[0.001,0.043],[-0.025,0.043]];
  for(const side of [-1,1]) {
    const profile=new T.Shape();
    for(const [index,[x,z]] of split.entries()) {
      if(index) profile.lineTo(side*x,z);
      else profile.moveTo(side*x,z);
    }
    profile.closePath();
    const geometry=new T.ExtrudeGeometry(profile,{depth:0.026,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const shard=mesh(T,fracture,geometry,colors.ceramic,width*0.25+side*0.012,0.038,0.001);
    if(side>0) shard.rotateZ(0.22);
  }
  const cover=new T.Group();
  cover.position.set(0,0.078,0.059);
  shell(T,cover,0,-0.002,-0.06,width,0.022,0.121,colors.steel);
  plate(T,cover,document,marks[item.id],0,-0.017,-0.066,width*0.42,0.036).rotation.x=Math.PI/2;
  proxy.add(cover);
  proxy.userData.renderDrivePart=(damaged,opened,ductOpen)=>{
    cover.rotation.x=opened?1.65:0;
    good.visible=!damaged;
    fracture.visible=damaged;
    duct.visible=!opened;
    duct.position.y=ductOpen?0.106:0.087;
    duct.rotation.x=ductOpen?-0.62:0;
    for (const fin of fins) fin.position.y=ductOpen?0.092:0.061;
  };
  return proxy;
}

function drawStatus(ctx,view) {
  const {drive,metrics,state}=view;
  const installed=state.items.find(item=>item.id===drive.rotor);
  const mode=profileNames[installed?.rotor_profile] || '—';
  const tone=drive.fault?'#f2bf80':'#93dacf';
  ctx.fillStyle='#101e23';
  ctx.fillRect(0,0,768,384);
  ctx.fillStyle='#263b40';
  ctx.fillRect(0,0,768,68);
  ctx.font='bold 35px system-ui,sans-serif';
  ctx.fillStyle='#e2eee8';
  ctx.fillText('СТЕНД Б-12   /   ПРИВОД Д-4',30,48);
  ctx.fillStyle=tone;
  ctx.font='bold 37px system-ui,sans-serif';
  ctx.fillText(drive.fault?'!  '+drive.fault:'✓  ЦЕПЬ ГОТОВА К ЗАМЕРУ',30,121,712);
  ctx.font='29px system-ui,sans-serif';
  ctx.fillStyle='#d6e2dd';
  ctx.fillText('Ротор: '+(installed?.passport.name || 'гнездо R свободно'),30,180,712);
  ctx.fillText('Режим: '+mode+'     Тяга: '+metrics.thrust_n+' Н',30,231,712);
  ctx.fillText('Заслонка: '+(installed?.duct_open?'открыта':'закрыта'),30,322,712);
  ctx.fillText(drive.measured?'Замер сохранён':'Расчёт  /  E — замер под нагрузкой',30,281,712);
  const reserve=Math.max(0,Math.min(1,drive.heat_j/drive.heat_limit_j));
  ctx.fillStyle='#33484c';
  ctx.fillRect(30,336,710,13);
  ctx.fillStyle=reserve>0.7?'#efb867':'#77c4b8';
  ctx.fillRect(30,336,710*reserve,13);
}
export function buildDriveBench(T,document,scene,register,x,y,z,choose,toggleDuct) {
  const g=new T.Group();
  g.position.set(x,y,z);
  scene.add(g);
  shell(T,g,0,-0.025,0.05,3.25,0.075,0.73,colors.dark);
  box(T,g,0,-0.104,-0.326,3.18,0.023,0.019,colors.copper);
  for(const dx of [-1.45,1.45]) {
    box(T,g,dx,-0.50,0.07,0.13,0.95,0.54,colors.steel);
    box(T,g,dx,0.37,0.48,0.072,0.76,0.074,colors.steel);
    box(T,g,dx,0.78,0.22,0.092,0.061,0.60,colors.steel);
  }
  box(T,g,0,0.79,0.012,3.03,0.074,0.15,colors.dark);
  box(T,g,0,0.749,0.012,2.81,0.019,0.064,0xf8dcb3,true);
  box(T,g,0,0.36,0.537,3.18,0.69,0.045,colors.dark);
  for(const h of [0.19,0.38,0.57])for(let i=0;i<19;i++) {
    box(T,g,(i-9)*0.158,h,0.508,0.017,0.017,0.010,colors.steel);
  }
  for(let i=0;i<3;i++) {
    const dx=-1.29+i*0.15;
    box(T,g,dx,0.44,0.476,0.027,0.176,0.027,colors.steel);
    box(T,g,dx,0.34,0.476,0.053,0.123,0.054,i===1?colors.copper:colors.teal);
  }
  shell(T,g,-0.10,0.214,0.405,0.45,0.070,0.231,colors.dark);
  for(const dx of [-0.31,0.11]) {
    box(T,g,dx,0.255,0.399,0.038,0.042,0.235,colors.copper);
  }
  const warm=new T.PointLight(0xffd4a0,7.7,4);
  warm.position.set(-0.45,0.69,-0.04);
  g.add(warm);
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=384;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  box(T,g,0.80,0.70,0.425,1.09,0.411,0.087,colors.steel);
  const screen=new T.Mesh(new T.PlaneGeometry(1.04,0.364),new T.MeshBasicMaterial({map:texture}));
  screen.rotation.y=Math.PI;
  screen.position.set(0.80,0.70,0.376);
  g.add(screen);
  const selectors=Object.entries(profileNames).map(([id,name],index)=>{
    const ox=0.38+index*0.29;
    const target=box(T,g,ox,0.420,0.362,0.264,0.110,0.074,colors.dark);
    const lamp=box(T,g,ox,0.481,0.341,0.048,0.017,0.017,colors.teal,true);
    plate(T,g,document,name,ox,0.422,0.321,0.238,0.068);
    register(target,{
      name:'Режим привода · '+name,code:'Д-4 · профиль ротора',driveTarget:true,
      hint:()=> 'E — выбрать · V — схема и диагностика',
      use:()=>choose(id),
    });
    return {id,lamp};
  });
  const lever=box(T,g,0.03,0.420,0.363,0.249,0.112,0.072,colors.dark);
  plate(T,g,document,'Заслонка',0.03,0.421,0.323,0.222,0.071);
  const handle=box(T,g,0.03,0.496,0.342,0.038,0.072,0.045,colors.copper);
  register(lever,{
    name:'Заслонка охлаждения',code:'Д-4 · отвод тепла',driveTarget:true,
    hint:()=> 'E — переключить · V — замер и состояние',use:toggleDuct,
  });
  const ctx=canvas.getContext('2d');
  return {
    update(view) {
      drawStatus(ctx,view);
      texture.needsUpdate=true;
      const installed=view.state.items.find(item=>item.id===view.drive.rotor);
      handle.rotation.z=installed?.duct_open?-0.57:0.57;
      for(const {id,lamp} of selectors) {
        lamp.material=material(T,installed?.rotor_profile===id?0x85e0ce:0x485552,true);
      }
    },
  };
}

const percent=(x,y)=>Math.round(Math.max(0,Math.min(1,x/Math.max(1,y)))*100);
const kw=n=>(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:2})+' кВт';
const kj=n=>(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+' кДж';
const force=n=>n.toLocaleString('ru-RU')+' Н';
const accel=n=>(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:2})+' м/с²';
export function makeDriveVisor(panel,esc) {
  const cell=(label,name,okay)=>'<div class="dv-node '+(okay?'':'dv-warn')+'"><i>'+(okay?'✓':'!')+'</i><span>'+
    esc(label)+'</span><b>'+esc(name)+'</b></div>';
  const meter=(label,value,ratio,danger=false)=>'<div class="dv-meter'+(danger?' dv-warn':'')+
    '"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><progress max="100" value="'+ratio+'"></progress></div>';
  return {
    hide() { panel.hidden=true; },
    update(view,id,mode) {
      const {state,drive,metrics}=view;
      const installed=state.items.find(item=>item.id===drive.rotor);
      const item=id==='drive' ? installed : state.items.find(item=>item.id===id);
      const isLoose=item && item.id!==drive.rotor;
      const fit=view.drive_fit.find(entry=>entry.id===item?.id);
      const fault=isLoose ? fit?.fault : drive.fault;
      const name=id==='drive' || !item ? 'Привод Д-4' : esc(item.passport.name);
      const ready=isLoose?'✓ ДЕТАЛЬ СОВМЕСТИМА':drive.measured?'✓ ЗАМЕР СОХРАНЁН':'✓ ЦЕПЬ ГОТОВА';
      const radiator=state.items.find(part=>part.id===drive.radiator);
      const temperature=percent(drive.heat_j,drive.heat_limit_j);
      const last=state.tests.at(-1);
      const flow='<div class="dv-flow">'+cell('Питание','Батарея Б-6',drive.battery)+
        '<span class="dv-arrow" aria-hidden="true">→</span>'+
        cell('Гнездо R',installed?.passport.name||'Свободно',!!installed)+
        '<span class="dv-arrow" aria-hidden="true">→</span>'+
        cell('Отвод тепла',radiator?.passport.name||'Отсутствует',!!radiator)+'</div>';
      const radiators='<div class="dv-section"><div class="dv-fins" aria-hidden="true"></div><div class="dv-insert'+
        (item?.damaged?' broken':'')+'" aria-hidden="true"><i></i><i></i></div>'+
        '<p>Радиатор</p><p>'+(item?.damaged?'! Вставка повреждена':'Керамическая вставка')+'</p></div>';
      const info=isLoose?
        '<div class="dv-readings">'+meter('Длина',item.length_mm+' мм',percent(item.length_mm,300),item.length_mm>300)+
        meter('Мощность по паспорту',kw(item.passport.ratings.draw_w.value),percent(item.passport.ratings.draw_w.value,drive.power_limit_w),
          item.passport.ratings.draw_w.value>drive.power_limit_w)+'</div>'+
        '<p class="dv-foot">'+(item.damaged?'Осмотрите разлом. F на выбранной детали верстака — восстановить.':
          'На корпусе ищите маркировку разъёма '+esc(item.plug)+'. Для установки освободите гнездо привода.')+'</p>'
        : '<div class="dv-readings">'+
          meter('Тяга',force(metrics.thrust_n),percent(metrics.thrust_n,18000))+
          meter('Потребление',kw(metrics.draw_w)+' / '+kw(drive.power_limit_w),percent(metrics.draw_w,drive.power_limit_w))+
          meter('Тепло в приводе',kj(drive.heat_j)+' / '+kj(drive.heat_limit_j),temperature,temperature>=75)+
          meter('Заряд Б-6',kj(metrics.energy_j),percent(metrics.energy_j,600000))+'</div>'+
          '<p class="dv-foot">Заслонка: '+(installed?.duct_open?'открыта · меньше нагрев и тяга':'закрыта · штатный теплоотвод')+'</p>'+
        '<p class="dv-foot">'+(last?'Последний замер: '+accel(last.metrics.acceleration_mm_s2)+' · '+esc(profileNames[last.profile])+(last.port==='relay'?' · D4':' · Б-12')+
            (drive.measured?' · текущая сборка':' · прежняя сборка'):'Расчёт по паспорту. E на верстаке — фактический замер.')+'</p>';
      const profiles=view.drive.profiles.map(preview=>
        '<li class="'+(installed?.rotor_profile===preview.profile?'current':'')+'">'+
        '<b>'+esc(profileNames[preview.profile])+'</b><span>'+force(preview.thrust_n)+' · '+kw(preview.draw_w)+
        ' · тепло '+kw(preview.heat_w)+'</span>'+(preview.available?'':'<small>Выше предела 25 кВт</small>')+'</li>').join('');
      panel.dataset.mode=mode;
      panel.dataset.target=item?.id||'drive';
      panel.innerHTML='<div class="dv-top"><span>ВИЗОР / Б-12</span><span>V · '+
        (mode==='scheme'?'диагностика':'закрыть')+'</span></div><h2>'+name+'</h2>'+
        '<p class="dv-status '+(fault?'dv-warn':'')+'">'+esc(fault?'! '+fault:ready)+'</p>'+
        (mode==='scheme'?(isLoose?radiators:flow+(item?radiators:'')):info+(!isLoose && profiles?
          '<ul class="dv-profiles" aria-label="Режимы ротора">'+profiles+'</ul>':''))+
        (mode==='scheme'?'<p class="dv-foot">'+(isLoose?'Схема узла · '+esc(item.plug)+' · '+item.length_mm+
          ' мм':'Питание и охлаждение привода · V переключает показания')+'</p>':'');
      panel.hidden=false;
    },
  };
}
