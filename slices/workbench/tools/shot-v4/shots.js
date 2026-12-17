// node shots.js <outdir> [names] : 1920×1080 frames of the bench for the report; names: entry,pistol,rifle,railc
const {launch,serve,open,sleep}=require('./lib');const fs=require('fs');const helpers=require('./h');
(async()=>{const out=process.argv[2]||'out',only=(process.argv[3]||'entry,pistol,rifle,railc').split(',');fs.mkdirSync(out,{recursive:true});const s=await serve();const {b,p}=await launch();const log=await open(p,8766,process.argv[4]||'');
 const frames=n=>p.evaluate(n=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f);};requestAnimationFrame(f);}),n);
 await p.click('#go');await sleep(800);await p.evaluate(helpers);await p.mouse.move(960,540);
 if(only.includes('entry')){await frames(10);await p.screenshot({path:out+'/entry.png'});}
 for(const k of ['pistol','rifle','railc'])if(only.includes(k)){await p.evaluate(k=>{const G=__SLICE;if(G.S.mode)G.exitBench();if(G.S.wpn.hand.housing){H.bench('hand');G.S.skill.screw=true;G.quickStrip();const hs=G.S.wpn.hand.housing;G.benchClickPart(hs.uid);G.exitBench();}H[k]();},k);await frames(30);await p.screenshot({path:out+'/'+k+'.png'});}
 console.log(log.join('\n'));await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
