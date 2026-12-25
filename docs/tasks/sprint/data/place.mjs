// what each place of the city cost: every answer goes to the place whose files the last commands named
import {homedir} from 'node:os'; const HOME_J=homedir().replaceAll('\\','/')+'/.claude/projects/D--cascade/';
import {createReadStream,readdirSync,existsSync} from 'node:fs'; import {createInterface} from 'node:readline'; import {join} from 'node:path';
const J=HOME_J,T0=Date.parse(process.argv[2]),ids=process.argv.slice(3);
const K=[['рынок',/market|рынок|рынк|корзин|люльк|\bm(3|4|5|6|7|8|9|10)n?\b\//i],['стена',/wall|стен[аыу]|w[1-5]\//i],['дверь',/gate9|gate\.|door|дверь|раскол/i],['лоцманы',/pilot|лоцман/i]];
const P=m=>/haiku/.test(m)?.025:/sonnet/.test(m)?.5:1,sum={},hours={},seen=new Set();let first={},last={};
for(const id of ids){const fs=[[J+id+'.jsonl',0]],d=J+id+'/subagents';if(existsSync(d))for(const f of readdirSync(d,{recursive:true}))if(f.endsWith('.jsonl'))fs.push([join(d,f),1]);
 for(const [f,sub] of fs){let cur='прочее';for await(const l of createInterface({input:createReadStream(f,{highWaterMark:1<<20})})){let e;try{e=JSON.parse(l)}catch{continue}const t=Date.parse(e.timestamp);if(!(t>=T0)||(!sub&&e.isSidechain)||e.type!=='assistant'&&!sub)continue;
  const m=e.message,s=(Array.isArray(m?.content)?m.content:[{type:'text',text:String(m?.content??'')}]).map(c=>c.type==='tool_use'?JSON.stringify(c.input):c.type==='text'?c.text:'').join(' ');
  const hit=K.map(([n,r])=>[n,(s.match(new RegExp(r.source,'gi'))??[]).length]).sort((a,b)=>b[1]-a[1])[0];if(hit[1])cur=hit[0];
  if(!m?.usage||!m.id||m.model==='<synthetic>'||seen.has(m.id))continue;seen.add(m.id);const u=m.usage,w5=u.cache_creation?.ephemeral_5m_input_tokens??0,w1=(u.cache_creation_input_tokens||0)-w5,c=((u.input_tokens||0)+2*w1+1.25*w5+.05*(u.cache_read_input_tokens||0)+5*(u.output_tokens||0))*P(m.model);
  sum[cur]=(sum[cur]??0)+c;first[cur]??=e.timestamp;if(e.timestamp<first[cur])first[cur]=e.timestamp;if(!last[cur]||e.timestamp>last[cur])last[cur]=e.timestamp;const h=new Date(t+5*36e5).toISOString().slice(11,14)+'00';(hours[h]??={})[cur]=(hours[h][cur]??0)+c;}}}
const loc=x=>new Date(Date.parse(x)+5*36e5).toISOString().slice(11,16);for(const [k,v] of Object.entries(sum).sort((a,b)=>b[1]-a[1]))console.log(k.padEnd(9),(v/1e6).toFixed(1)+' M',loc(first[k])+'–'+loc(last[k]));for(const [h,o] of Object.entries(hours).sort())console.log(h,Object.entries(o).map(([k,v])=>k+' '+(v/1e6).toFixed(2)).join(' | '));
