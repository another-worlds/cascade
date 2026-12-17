// node compose.js <afterDir> : writes slices/weapons/v3/report/pair_<n>.png  (before | after | reference)
const {launch}=require('./lib');const fs=require('fs');const path=require('path');
const AD=process.argv[2],PF=process.argv[3]||'v3_';const R='/mnt/project-files/cascade/slices/weapons/v3/report';fs.mkdirSync(R,{recursive:true});
const C='/mnt/project-files/cascade/critique-2026-12-16';
const pairs=[
 ['bench','Верстак: пистолет в тисках',C+'/shots/weapons2_l2_pistol_screwed.png',AD+'/'+PF+'l2_pistol_screwed.png',C+'/refs/bench_gunsmith_parts_laid_on_mat.jpg'],
 ['exploded','Разнос V: карабин',C+'/shots/weapons2_l3_carbine_exploded.png',AD+'/'+PF+'l3_carbine_exploded.png',C+'/refs/bench_sc_mobiglas_exploded_callouts.jpg'],
 ['hero','После клейма',C+'/shots/weapons2_l7_stamp.png',AD+'/'+PF+'l7_stamp.png',C+'/refs/bench_gunsmith_job_complete_hero.jpg'],
];
(async()=>{const b=await launch();const p=await b.newPage();await p.setViewport({width:1920,height:420});
for(const [k,title,bf,af,rf] of pairs){for(const [src,dst] of [[bf,'b'],[af,'a'],[rf,'r']])fs.copyFileSync(src,R+'/'+k+'_'+dst+path.extname(src));
 const html=`<html><body style="margin:0;background:#101214;font:600 16px sans-serif;color:#dfe5ea"><div style="padding:8px 12px">${title}</div><div style="display:flex;gap:8px;padding:0 8px">`+
 [['b','До (v2)'],['a','После (v3)'],['r','Ориентир (реф, не утверждён)']].map(([d,l])=>`<div style="flex:1"><div style="height:352px;display:flex;align-items:center;justify-content:center;background:#000"><img src="${k}_${d}${d==='r'?path.extname(rf):'.png'}" style="max-width:100%;max-height:352px"></div><div style="font-weight:400;font-size:14px;color:#9aa6b0;padding:4px 0">${l}</div></div>`).join('')+`</div></body></html>`;
 fs.writeFileSync(R+'/'+k+'.html',html);await p.goto('http://127.0.0.1:8765/weapons/v3/report/'+k+'.html',{waitUntil:'load'});await p.screenshot({path:R+'/pair_'+k+'.png',fullPage:true});}
await b.close();console.log('ok');})();
