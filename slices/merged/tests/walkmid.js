const ctx=require('./ctx.js'); const s=ctx.__slice, T=ctx.THREE, S=s.S, V=(x,y,z)=>new T.Vector3(x,y,z);
const cp=process.argv[2]||'seat'; s.applyCheckpoint(cp); s.P.mode='walk';
// the old K-12: from the ramp's foot through the hold and the corridor to the seat; v2 (02s6): from behind its ramp up into the
// hold, through the mid bay and the forward bay to the airlock's door, along the lower deck's centre line
const v2=!!(s.V2&&s.V2.on), GOAL=v2? -29.0 : -13.1;
const start=s.SHIP.localToWorld(V(0,0,v2?44:15)); s.P.pos.copy(start); s.P.pos.y=s.SHIP.position.y; s.P.yaw=0; s.P.pitch=0;
s.K.KeyW=true; let last=null, stuck=0;
for(let i=0;i<60*(v2?30:20);i++){ s.tick(1/60); const l=s.SHIP.worldToLocal(s.P.pos.clone()); if(last&&Math.abs(l.z-last)<1e-4){ if(++stuck>30){ console.log('BLOCKED at local',l.toArray().map(v=>v.toFixed(2))); break;} } else stuck=0; last=l.z; if(l.z<GOAL){ console.log('REACHED seat area', l.toArray().map(v=>v.toFixed(2))); break; } }
s.K.KeyW=false; console.log('PAL', s.PAL.map(p=>p.where+p.slot));
// which blocker
const vm=require('vm'); const W=vm.runInContext('walkWorld()',ctx); const p=s.P.pos.clone().add(V(0,0,-.05));
for(const b of W.B){ const lx=p.x-b.o.x, lz=p.z-b.o.z, ly=p.pos?0:p.y-b.o.y, r=.28; if(lx>b.x0-r&&lx<b.x1+r&&lz>b.z0-r&&lz<b.z1+r&&ly+.2>b.y0&&ly<b.y1) console.log('blocker',JSON.stringify({o:b.o,x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,y0:b.y0,y1:b.y1})); }
