// node course.js <out.png> : the start card's course choice («средний верстак») and the course card it gives
const {launch,serve,open,sleep}=require('./lib');const PORT=8770;
(async()=>{const s=await serve(PORT);const {b,p}=await launch();await open(p,PORT);
 await p.check('#track input[value="medium"]');await p.screenshot({path:process.argv[2].replace('.png','_start.png')});await p.click('#go');await sleep(800);
 const r=await p.evaluate(()=>({track:__SLICE.S.course.track,title:__SLICE.lessonNow().title,card:document.getElementById('course').innerText.slice(0,200)}));
 await p.screenshot({path:process.argv[2]});console.log(JSON.stringify(r));
 await p.click('#course button[data-c="track:both"]');await sleep(300);console.log(JSON.stringify(await p.evaluate(()=>({track:__SLICE.S.course.track,title:__SLICE.lessonNow().title,n:__SLICE.TRACKS.both.length}))));
 await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1);});
