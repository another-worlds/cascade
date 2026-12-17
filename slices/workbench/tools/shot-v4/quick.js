// node quick.js <outdir> : entry view and the pistol at the bench, 1920×1080, with timings
const {launch,serve,open,sleep}=require('./lib');const fs=require('fs');
(async()=>{const out=process.argv[2]||'out';fs.mkdirSync(out,{recursive:true});const s=await serve();const {b,p}=await launch();const log=await open(p);
 const info=await p.evaluate(()=>{const gl=__R.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?';});console.log('gl',info);
 await p.click('#go');await sleep(1500);await p.screenshot({path:out+'/entry.png'});
 const t=await p.evaluate(()=>new Promise(r=>{const t0=performance.now();let k=0;const f=()=>{if(++k>=30)r((performance.now()-t0)/30);else requestAnimationFrame(f);};requestAnimationFrame(f);}));console.log('frame ms',t.toFixed(1));
 console.log(log.join('\n'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
