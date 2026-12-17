const ctx=require('./ctx.js'); const s=ctx.__slice;
s.applyCheckpoint('approach'); const n=s.RLOG.length; s.tick(1/60,120);
console.log('approach: ch',s.STORY.ch,'fired',s.STORY.order.join(','),'new radio',s.RLOG.slice(n).join(' | ')||'-');
s.applyCheckpoint('corr'); const m=s.RLOG.length; s.tick(1/60,60*20);
console.log('corr: leg',s.ESCORT.leg,s.ESCORT.list.map(e=>e.st+' '+e.pos.distanceTo(s.SHIP.position).toFixed(0)).join(', '),'radio',s.RLOG.slice(m).join(' | '));
