// node pages.js <out.png> : the two paged screens on every page, cropped from 1920×1080 frames into one sheet (for review)
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');const {PNG}=require('./lib').req('pngjs');const fs=require('fs');
(async()=>{const s=await serve();const {b,p}=await launch();await open(p);await p.click('#go');await sleep(600);await p.evaluate(helpers);await p.evaluate(()=>{H.railc();});
 const frames=n=>p.evaluate(n=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}),n);
 const box=key=>p.evaluate(key=>{const T=THREE,G=__SLICE,m=G.MFD.by[key],b=m.board;b.updateMatrixWorld(true);const ps=[];for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const v=new T.Vector3(x*m.w/2,y*m.h/2,0).applyMatrix4(b.matrixWorld).project(G.camera);ps.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]);}const xs=ps.map(q=>q[0]),ys=ps.map(q=>q[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(Math.round);},key);
 const shots=[];for(const [key,pages] of [['item',['overview','ballistics','schema','passport']],['chains',['chains','energy','heat','torque']]]){for(const pg of pages){await p.evaluate(([k,g])=>{__SLICE.osbPress(k,g);__SLICE.tick(.2);},[key,pg]);await p.evaluate(()=>{__SLICE.tick(.3);});await frames(8);
   // lean in on the screen: the wheel zoom toward its middle
   const bb=await box(key);await p.evaluate(([x,y])=>{__SLICE.BV.zw=1;},[0,0]);const buf=await p.screenshot({clip:{x:bb[0],y:bb[1],width:bb[2]-bb[0],height:bb[3]-bb[1]}});shots.push(PNG.sync.read(buf));}}
 const W=Math.max(...shots.map(s=>s.width)),Hh=shots.reduce((a,s)=>a+s.height+4,0);const out=new PNG({width:W,height:Hh});let y=0;for(const sh of shots){PNG.bitblt(sh,out,0,0,sh.width,sh.height,0,y);y+=sh.height+4;}
 fs.writeFileSync(process.argv[2],PNG.sync.write(out));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
