// node topz.js <out.png> <what: sniper|railc|cannon|ship2|none> <cx> <cz> <half-width m> [yCut] : a zoomed top view (orthographic, under yCut)
const {launch,serve,open,sleep}=require('./lib');const helpers=require('./h');
const [out,what,cx,cz,hw,yc]=process.argv.slice(2);
(async()=>{const s=await serve();const {b,p}=await launch();await open(p);await p.click('#go');await sleep(400);await p.evaluate(helpers);
 const buf=await p.evaluate(([what,cx,cz,hw,yc])=>{const T=THREE,G=__SLICE,S=G.S,R=__R,W=1400,HT=1050;S.allOpen=true;
  if(what==='sniper')H.role('sniper');else if(what==='railc')H.railc();else if(what==='cannon')H.cannon();else if(what==='ship2'){H.bench('ship');G.shipStandAct(2);let n=0;while((G.crane.load||(G.crane.anim&&G.crane.anim.length))&&n++<600)G.tick(.1);}
  for(let i=0;i<40;i++)G.tick(1/30);
  const hh=hw*HT/W,cam=new T.OrthographicCamera(-hw,hw,hh,-hh,.05,12);cam.position.set(cx,yc,cz);cam.up.set(0,0,-1);cam.lookAt(cx,0,cz);G.scene.updateMatrixWorld();
  const fog=G.scene.fog;G.scene.fog=null;const rt=new T.WebGLRenderTarget(W,HT);R.setRenderTarget(rt);R.render(G.scene,cam);const px=new Uint8Array(W*HT*4);R.readRenderTargetPixels(rt,0,0,W,HT,px);R.setRenderTarget(null);G.scene.fog=fog;
  const c=document.createElement('canvas');c.width=W;c.height=HT;const g=c.getContext("2d"),id=g.createImageData(W,HT);for(let y=0;y<HT;y++)for(let x=0;x<W;x++){const i=((HT-1-y)*W+x)*4,j=(y*W+x)*4;id.data[j]=Math.min(255,px[i]*1.6);id.data[j+1]=Math.min(255,px[i+1]*1.6);id.data[j+2]=Math.min(255,px[i+2]*1.6);id.data[j+3]=255;}g.putImageData(id,0,0);
  g.strokeStyle='rgba(255,210,122,.35)';g.fillStyle='#ffd27a';g.font='600 16px monospace';const st=hw>3?1:.25;
  for(let x=Math.ceil((cx-hw)/st)*st;x<=cx+hw;x+=st){const X=(x-cx+hw)/(2*hw)*W;g.beginPath();g.moveTo(X,0);g.lineTo(X,HT);g.stroke();g.fillText(x.toFixed(2),X+2,14);}
  for(let z=Math.ceil((cz-hh)/st)*st;z<=cz+hh;z+=st){const Y=(z-cz+hh)/(2*hh)*HT;g.beginPath();g.moveTo(0,Y);g.lineTo(W,Y);g.stroke();g.fillText(z.toFixed(2),2,Y-2);}
  return c.toDataURL('image/png').split(',')[1];},[what,+cx,+cz,+hw,+(yc||4.4)]);
 require('fs').writeFileSync(out,Buffer.from(buf,'base64'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
