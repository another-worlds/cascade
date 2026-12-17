// v4 capture and checks on the local browser, 1920×1080 (ТЗ v4, раздел 5). Usage:
//   node cap4.js <outdir> [scenarios]      scenarios: bench (pistol, automat, rail carbine), more come with the stages
// Writes <outdir>/<name>.png and <outdir>/metrics.json, prints PASS/FAIL per check and exits 1 on any FAIL.
const {launch,serve,open,sleep}=require('./lib');const fs=require('fs');const {PNG}=require('./lib').req('pngjs');const helpers=require('./h');
const OUT=process.argv[2]||'out',ONLY=(process.argv[3]||'bench').split(',');fs.mkdirSync(OUT,{recursive:true});
const M={},R=[];const ok=(name,cond,val)=>{R.push([cond?'PASS':'FAIL',name,val]);};
(async()=>{const srv=await serve();const {b,p}=await launch();const log=await open(p);
 const ev=(f,a)=>p.evaluate(f,a);const frames=n=>ev(n=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}),n);
 const REP=process.env.REPORT;if(REP)fs.mkdirSync(REP,{recursive:true});
 // REPORT=<dir>: a JPEG copy of every frame that is not a helper (no _nogun) for the report folder
 const shot=async n=>{await frames(4);const buf=await p.screenshot({type:'png'});fs.writeFileSync(OUT+'/'+n+'.png',buf);if(REP&&!/_nogun$/.test(n))fs.writeFileSync(REP+'/'+n+'.jpg',await p.screenshot({type:'jpeg',quality:82}));return PNG.sync.read(buf);};
 await p.click('#go');await sleep(800);await ev(helpers);await p.mouse.move(960,540);
 // ---- HUD: 3D share, overlaps, text size and the central third (ТЗ 5: строка 18–24 px, заголовки ≤28, ничего в центральной трети, кроме подписи у курсора)
 const layout=()=>ev(()=>{const vw=innerWidth,vh=innerHeight,ids=['goal','bench','course','keys','tools','say','pipLens','pipScope','pipCam','hand','meter','mpanel','ledger','heroCard'],rects={};
  const vis=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement){const cs=getComputedStyle(x);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<.05)return false;}return true;};
  for(const id of ids){const e=document.getElementById(id);if(!e||!vis(e))continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;rects[id]=[r.left,r.top,r.right,r.bottom].map(Math.round);}
  let cov=0,n=0;const L=Object.values(rects);for(let y=0;y<vh;y+=8)for(let x=0;x<vw;x+=8){n++;if(L.some(r=>x>=r[0]&&x<r[2]&&y>=r[1]&&y<r[3]))cov++;}
  const ov=[],K=Object.keys(rects);for(let i=0;i<K.length;i++)for(let j=i+1;j<K.length;j++){const a=rects[K[i]],c=rects[K[j]],w=Math.min(a[2],c[2])-Math.max(a[0],c[0]),h=Math.min(a[3],c[3])-Math.max(a[1],c[1]);if(w>2&&h>2)ov.push(K[i]+'×'+K[j]);}
  // every visible text run: its line box height and whether it lies in the central third of the frame
  const text=[],tw=document.createTreeWalker(document.getElementById('stage'),NodeFilter.SHOW_TEXT);let t;const range=document.createRange();
  while((t=tw.nextNode())){if(!t.textContent.trim())continue;const e=t.parentElement;if(!vis(e)||e.closest('#start')||e.closest('#loading'))continue;range.selectNodeContents(t);for(const r of range.getClientRects()){if(r.width<1||r.bottom<0||r.top>vh)continue;const cs=getComputedStyle(e),fs=parseFloat(cs.fontSize),head=/^H[1-4]$/.test(e.tagName)||e.closest('.bh')||e.closest('.ch')&&e.tagName==='B'&&e.parentElement.classList.contains('ch')&&false;
   text.push({s:t.textContent.trim().slice(0,30),fs,lh:Math.round(r.height),head:!!head,mid:r.right>vw/3&&r.left<vw*2/3&&r.bottom>vh/3&&r.top<vh*2/3,cursor:!!e.closest('#focus')});}}
  const big=text.filter(x=>!x.head&&x.fs>24),bigHead=text.filter(x=>x.head&&x.fs>28),mid=text.filter(x=>x.mid&&!x.cursor),small=text.filter(x=>x.fs<11);
  return {rects,free3d:100-Math.round(cov/n*100),overlaps:ov,maxFs:Math.max(0,...text.map(x=>x.fs)),big:big.map(x=>x.s+' '+x.fs),bigHead:bigHead.map(x=>x.s),mid:mid.map(x=>x.s),small:small.map(x=>x.s+' '+x.fs).slice(0,6)};});
 // ---- the weapon on the final frame: frame with it vs without it; mean luminance of its pixels against what is behind them
 async function weapon(name,png){await ev(()=>{__SLICE.S.wpn.hand.group.visible=false;});const q=await shot(name+'_nogun');await ev(()=>{__SLICE.S.wpn.hand.group.visible=true;});await frames(3);
  const W=png.width,H=png.height;let n=0,lw=0,lb=0,x0=W,y0=H,x1=0,y1=0;const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,dd=Math.max(Math.abs(png.data[i]-q.data[i]),Math.abs(png.data[i+1]-q.data[i+1]),Math.abs(png.data[i+2]-q.data[i+2]));if(dd>24){n++;lw+=lum(png.data,i);lb+=lum(q.data,i);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
  return {px:n,silPct:+(n/(W*H)*100).toFixed(2),rect:[x0,y0,x1,y1],widthPct:+((x1-x0)/W*100).toFixed(1),lumWeapon:n?+(lw/n).toFixed(1):null,lumBehind:n?+(lb/n).toFixed(1):null};}
 // ---- the sides of the frame: rays through the outer 14% columns of the 3D view, share that hit the bench (stand, rack, desk, models)
 const sides=()=>ev(()=>{const T=THREE,G=__SLICE,cam=G.camera,sc=G.scene,rc=new T.Raycaster(),B=G.BENCH.g,vw=innerWidth,vh=innerHeight;const dock=document.getElementById('bench').getBoundingClientRect();const yb=dock.height>2?dock.top:vh;
  const inB=o=>{for(;o;o=o.parent)if(o===B||G.STANDING.some(it=>it.group===o))return true;return false;};const out={};
  for(const [k,xa,xb] of [['left',0,.14],['right',.86,1]]){let n=0,h=0;for(let y=60;y<yb-10;y+=24)for(let x=xa*vw+6;x<xb*vw-6;x+=24){n++;rc.setFromCamera(new T.Vector2(x/vw*2-1,-(y/vh*2-1)),cam);const hit=rc.intersectObjects(sc.children,true).find(q=>q.object.visible&&q.object.layers.test(cam.layers)&&!q.object.isPoints&&!q.object.isSprite&&q.object.material&&q.object.material.visible!==false&&!q.object.material.transparent);if(hit&&(inB(hit.object)||(hit.object.userData.batch&&(G.BATCH.buckets.find(bk=>bk.mesh===hit.object)||{list:[]}).list.some(inB))))h++;}out[k]=Math.round(h/n*100);}
  return out;});
 if(ONLY.includes('bench')){
  for(const k of ['pistol','rifle','railc']){
   await ev(k=>{const G=__SLICE;if(G.S.mode)G.exitBench();if(G.S.wpn.hand.housing){H.bench('hand');G.S.skill.screw=true;G.quickStrip();G.benchClickPart(G.S.wpn.hand.housing.uid);G.exitBench();}H[k]();},k);await frames(40);
   const png=await shot('bench_'+k);M['bench_'+k]={layout:await layout(),weapon:await weapon('bench_'+k,png),sides:await sides()};}
  for(const k of ['pistol','rifle','railc']){const m=M['bench_'+k],L=m.layout,w=m.weapon,sd=m.sides;
   ok(`1 ${k}: 3D-вид ≥75%, панели не перекрываются`,L.free3d>=75&&!L.overlaps.length,L.free3d+'% '+L.overlaps.join(';'));
   ok(`1 ${k}: бока кадра заняты верстаком (стенд слева, стойка справа) ≥60% лучей`,sd.left>=60&&sd.right>=60,`слева ${sd.left}%, справа ${sd.right}%`);
   ok(`1 ${k}: оружие темнее фона за ним`,w.lumWeapon!=null&&w.lumWeapon<w.lumBehind,`оружие ${w.lumWeapon}, фон за ним ${w.lumBehind}, ширина ${w.widthPct}%`);
   ok(`5 ${k}: текст: строки ≤24 px, заголовки ≤28, ничего в центральной трети`,!L.big.length&&!L.bigHead.length&&!L.mid.length,`макс. кегль ${L.maxFs}; крупное: ${L.big.join(', ')||'нет'}; в центре: ${L.mid.join(', ')||'нет'}`);}
 }
 M.log=log.slice(0,30);fs.writeFileSync(OUT+'/metrics.json',JSON.stringify(M,null,1));
 for(const r of R)console.log(r[0],'·',r[1],'·',r[2]===undefined?'':r[2]);const f=R.filter(r=>r[0]==='FAIL').length;console.log(f?`FAILED ${f} of ${R.length}`:`ALL ${R.length} PASS`);
 await b.close();srv.close();process.exit(f?1:0);})().catch(e=>{console.error(e);process.exit(2);});
