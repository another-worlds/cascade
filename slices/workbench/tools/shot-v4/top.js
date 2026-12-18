// node top.js <out.png> : the shop from above (orthographic), and how far the longest guns sweep when the vise/cradle turns
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');
(async()=>{const s=await serve();const {b,p}=await launch();await open(p);await p.click('#go');await sleep(500);await p.evaluate(helpers);
 const r=await p.evaluate(()=>{const T=THREE,G=__SLICE,S=G.S;S.allOpen=true;
  // the sweep: the gun's world box at each 15° of the turntable, against the console's own boxes
  const sweep=(sc)=>{const w=S.wpn[sc],head=sc==='hand'?w.group.parent.parent:w.group.parent.parent;const out=[];const B=sc==='hand'?G.BENCH.g:G.CRB.g;const obs=[];B.traverse(o=>{if(o.isMesh&&!o.userData.arm)obs.push(o);});
   for(let a=0;a<360;a+=15){head.rotation.y=a*Math.PI/180;head.updateMatrixWorld(true);const wb=new T.Box3();w.group.traverse(o=>{if(o.isMesh&&o.geometry){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();wb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
    let hits=0;for(const o of obs){if(!o.geometry)continue;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const ob=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(ob.intersectsBox(wb))hits++;}out.push([a,hits]);}
   head.rotation.y=0;return out;};
  H.railc();const hand=sweep('hand');G.exitBench();H.cannon();const ship=sweep('ship');G.exitBench();return {hand,ship};});
 console.log('hand sweep (deg:boxes hit):',r.hand.filter(x=>x[1]).map(x=>x.join(':')).join(' ')||'none');console.log('ship sweep:',r.ship.filter(x=>x[1]).map(x=>x.join(':')).join(' ')||'none');
 const buf=await p.evaluate(()=>{const T=THREE,G=__SLICE,R=__R,W=1600,H=1200;const cam=new T.OrthographicCamera(-21,21,15.75,-15.75,.05,12);cam.position.set(7,4.4,-.5);cam.up.set(0,0,-1);cam.lookAt(7,0,-.5);
  const hid=[];const fog=G.scene.fog;G.scene.fog=null;
  const rt=new T.WebGLRenderTarget(W,H);R.setRenderTarget(rt);R.render(G.scene,cam);const px=new Uint8Array(W*H*4);R.readRenderTargetPixels(rt,0,0,W,H,px);R.setRenderTarget(null);G.scene.fog=fog;
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),id=g.createImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,j=(y*W+x)*4;id.data[j]=px[i];id.data[j+1]=px[i+1];id.data[j+2]=px[i+2];id.data[j+3]=255;}g.putImageData(id,0,0);
  g.fillStyle='#ffd27a';g.font='600 20px monospace';for(let x=-14;x<=28;x+=2){g.fillText(x,(x-7+21)/42*W-8,18);}for(let z=-9;z<=9;z+=3){g.fillText(z,4,(z+.5+15.75)/31.5*H+6);}return c.toDataURL('image/png').split(',')[1];});
 require('fs').writeFileSync(process.argv[2],Buffer.from(buf,'base64'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
