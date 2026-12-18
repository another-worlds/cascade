// One command for every check of the slice, run side by side (ТЗ v4, раздел 5). Usage, from slices/workbench:
//   node tools/shot-v4/check-all.js <outdir> [scenarios]     scenarios of cap4.js, default all of them
// Builds and compares page/weapons.js first, then runs the node playthrough, the stubbed browser path and the real
// browser checks at once. Prints one line per check suite and every failing line; the full logs go to <outdir>/*.log,
// the frames and a contact sheet (sheet.jpg) to <outdir>. Exit 1 if anything failed.
const {spawn,execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..'),OUT=path.resolve(process.argv[2]||path.join(root,'out-check')),SC=process.argv[3]||'bench,arms,paths,rack,roles,frontier,passport,controls,cradle';fs.mkdirSync(OUT,{recursive:true});
try{execFileSync(process.execPath,['tools/build.js'],{cwd:root,stdio:'ignore'});execFileSync(process.execPath,['tools/build.js','--check'],{cwd:root,stdio:'ignore'});}catch(e){console.log('FAIL build');process.exit(1);}
const jobs=[['node',['test/run.js'],/^(FAIL|TypeError|Error)|ALL OK|FAILED/],['browser-path',['test/browserish.js'],/^(FAIL|TypeError|Error)|BROWSER PATH OK|FAILED/],['cap4',['tools/shot-v4/cap4.js',OUT,SC],/^(FAIL|ERR)|ALL \d+ PASS|FAILED/],['table',['tools/shot-v4/table.js'],/^(FAIL|ERROR)|log:/],['arms',['tools/shot-v4/armsweep.js'],/^(FAIL|ERROR)|^   \d/],['bay',['tools/shot-v4/bay.js',OUT],/^(FAIL|ERROR)/],['walk',['tools/shot-v4/walkbay.js'],/^(FAIL|ERROR)/]];
let bad=0;Promise.all(jobs.map(([name,args,keep])=>new Promise(res=>{const t0=Date.now(),ch=spawn(process.execPath,args,{cwd:root,env:process.env});let out='';ch.stdout.on('data',d=>out+=d);ch.stderr.on('data',d=>out+=d);
 ch.on('close',code=>{fs.writeFileSync(path.join(OUT,name+'.log'),out);const lines=out.split('\n').filter(l=>keep.test(l)),oks=out.split('\n').filter(l=>/^(ok|PASS)\b/.test(l)).length;if(code)bad++;
  console.log(`${code?'FAIL':'ok  '} ${name} · ${((Date.now()-t0)/1000).toFixed(1)} s · ${oks} checks passed`);for(const l of lines)if(!/ALL|BROWSER PATH OK/.test(l))console.log('     '+l.slice(0,260));res();});}))).then(()=>{console.log(bad?`${bad} suite(s) failed`:'ALL SUITES PASS · sheet: '+path.join(OUT,'sheet.jpg'));process.exit(bad?1:0);});
