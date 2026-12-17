// flood-fill every walkable spot (ship interior + hub dock around the ship) and look 8 ways from the eye:
// report spots where solid geometry sits within 0.3 m of the eye and covers part of the view
const ctx=require('./ctx.js'); const s=ctx.__slice, T=ctx.THREE, S=s.S;
s.applyCheckpoint(process.argv[2]||'seat'); s.P.mode='walk'; s.tick(1/60,3);
// v2 (02s6): two decks of 90 m; the sweep starts in its hold, keeps to the hull (x ±11, z -49..34) and steps .45 m (the old
// K-12: .25 m in x ±3.8, z -36..12), so the shards take about as long
const v2=!!(s.V2&&s.V2.on);
const W=ctx.walkWorld(); const so=s.SHIP.position; const step=v2?.45:.25;
const eyeH=1.68; const rc=new T.Raycaster(); const cam=new T.PerspectiveCamera(70,16/10,.05,100);
const key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);
const start=s.SHIP.localToWorld(v2?new T.Vector3(0,2.7,20):new T.Vector3(0,1.25,8)); const BX=v2?11:3.8, BZ0=v2?-49:-36, BZ1=v2?34:12;
let y0=ctx.floorAt(W,start.x,start.z,start.y); console.log('start floor',y0);
const q=[[start.x,start.z,y0]], seen=new Set([key(start.x,start.z)]), spots=[];
while(q.length){ const [x,z,y]=q.shift(); spots.push([x,z,y]);
  for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){ const nx=x+dx,nz=z+dz,k=key(nx,nz); if(seen.has(k)) continue;
    const f=ctx.floorAt(W,nx,nz,y); if(f===null||ctx.blockedAt(W,nx,nz,f)) continue; const l=s.SHIP.worldToLocal(new T.Vector3(nx,f,nz)); if(Math.abs(l.x)>BX||l.z<BZ0||l.z>BZ1) continue; seen.add(k); q.push([nx,nz,f]); } }
// a shard: node tests/facesweep.js seat i/n checks every n-th spot from the i-th (run.js runs the shards side by side)
{ const m=/^(\d+)\/(\d+)$/.exec(process.argv[3]||''); if(m){ const i=+m[1], n=+m[2]; const keep=spots.filter((_,k)=>k%n===i); spots.length=0; spots.push(...keep); } }
console.log('spots',spots.length);
s.scene.updateMatrixWorld(true); const TARGETS=[]; s.SHIP.traverse(o=>{if(o.isMesh) TARGETS.push(o);}); for(const g of [s.SHIP]) ; console.log('targets',TARGETS.length); const SPH=TARGETS.map(o=>{ if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const sp=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); return [o,sp]; });
const solid=h=>{const o=h.object; if(o.type!=='Mesh'&&o.type!=='InstancedMesh') return false; for(let p=o;p;p=p.parent) if(!p.visible) return false; const m=o.material; if(Array.isArray(m)) return true; return m&&m.visible!==false&&!(m.transparent&&m.opacity<.5);};
const bad=new Map();
for(const [x,z,y] of spots){ cam.position.set(x,y+eyeH,z); const NEAR=SPH.filter(([o,sp])=>sp.center.distanceTo(cam.position)<sp.radius+.35).map(a=>a[0]); if(!NEAR.length) continue;
  for(let a=0;a<8;a++){ cam.rotation.set(0,a*Math.PI/4,0,'YXZ'); cam.updateMatrixWorld();
    for(const pitch of [-0.45,0]){ cam.rotation.set(pitch,a*Math.PI/4,0,'YXZ'); cam.updateMatrixWorld(); let n=0,tot=0,ex=null;
      for(let ix=0;ix<5;ix++)for(let iy=0;iy<4;iy++){ rc.setFromCamera(new T.Vector2(ix/2-1,iy/1.5-1),cam); rc.far=.3; tot++; const h=rc.intersectObjects(NEAR,false).filter(solid)[0]; if(h){n++; ex=h;} }
      if(n>=4){ const l=s.SHIP.worldToLocal(new T.Vector3(x,y,z)); const o=ex.object; let pk=(o.parent&&o.parent.name||'')+'/'+o.geometry.type+JSON.stringify(o.geometry.parameters||{}).slice(0,60); const B=s.PERF.batches.find(b=>b.m===o); if(B){ const hp=ex.point; let best=null,bd=1e9; for(const m of B.list){ if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const bb=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); const d=bb.distanceToPoint(hp); if(d<bd){bd=d;best=m;} } const lb=s.SHIP.worldToLocal(new T.Box3().setFromObject(best).getCenter(new T.Vector3())); pk='batch:'+best.geometry.type+JSON.stringify(best.geometry.parameters||{}).slice(0,70)+' at '+lb.toArray().map(v=>v.toFixed(2)).join(','); }
        if(!bad.has(pk)) bad.set(pk,[]); bad.get(pk).push([l.x.toFixed(1),l.z.toFixed(1),a,pitch,n+'/'+tot].join(' ')); } } } }
for(const [k,v] of bad) console.log(v.length,'spots:',k,'\n   e.g.',v.slice(0,4).join(' | '));
console.log("FACES " + [...bad.values()].reduce((a, v) => a + v.length, 0));
