// Pixel measures of an exploded view, on the final frame (second acceptance of 17 Dec):
// Parts are hidden through layers, not .visible: hiding by .visible makes the bench camera refit to what is left.
// - every part alone vs the empty bench gives its mask; the gap between two masks (px) against the smaller part's
//   width: its thin side (a magazine's 22 mm, as the acceptance counts it) in pixels at that part's distance from the
//   camera; the visible width (2 × the largest inscribed radius of the mask) is reported too;
// - the numbered tags: the share of each tag's disc that lies on the weapon (parts drawn, tags hidden).
const {PNG}=require('pngjs');
function maskOf(a,b){const W=a.width,H=a.height,m=new Uint8Array(W*H);for(let i=0,j=0;j<W*H;j++,i+=4){const d=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]));if(d>24)m[j]=1;}return m;}
// two-pass chamfer (3-4) distance; inside=true gives distance to the nearest 0 for pixels of the mask
function chamfer(m,W,H,inside){const I=1e9,d=new Float32Array(W*H);for(let j=0;j<W*H;j++)d[j]=(inside?m[j]:!m[j])?I:0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x;if(!d[j])continue;let v=d[j];if(x>0)v=Math.min(v,d[j-1]+3);if(y>0){v=Math.min(v,d[j-W]+3);if(x>0)v=Math.min(v,d[j-W-1]+4);if(x<W-1)v=Math.min(v,d[j-W+1]+4);}d[j]=v;}
 for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const j=y*W+x;if(!d[j])continue;let v=d[j];if(x<W-1)v=Math.min(v,d[j+1]+3);if(y<H-1){v=Math.min(v,d[j+W]+3);if(x<W-1)v=Math.min(v,d[j+W+1]+4);if(x>0)v=Math.min(v,d[j+W-1]+4);}d[j]=v;}
 for(let j=0;j<W*H;j++)d[j]/=3;return d;}
// drop specks: keep pixels with at least 3 mask neighbours
function clean(m,W,H){const o=new Uint8Array(W*H);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const j=y*W+x;if(!m[j])continue;const n=m[j-1]+m[j+1]+m[j-W]+m[j+W]+m[j-W-1]+m[j-W+1]+m[j+W-1]+m[j+W+1];if(n>=3)o[j]=1;}return o;}
// Frames for the masks are rendered by hand inside one page call (renderer.render + readPixels), so nothing moves
// between them: dust, flicker and the camera all hold still; every shadow is redrawn for each frame, and the weapon casts none
// while they are taken, so a part's shadow on the bench is not counted as the part. The part is drawn flat magenta,
// so a dark part in front of the dark lamp still counts; whatever stands in front of it still hides it.
async function xpix(ctx){const {ev,frames}=ctx;
 const R=await ev(()=>{const S=__SLICE.S,w=S.wpn.hand,Rr=__R,sc=__SLICE.scene,cam=__SLICE.camera,gl=Rr.getContext();const T=THREE;
  const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,kx=W/innerWidth;
  const save=[];w.group.traverse(c=>{save.push([c,c.layers.mask,c.castShadow]);c.castShadow=false;});
  const objs=[['housing',w.housing.mesh],...Object.keys(w.parts).map(k=>[k,w.parts[k].mesh])];
  const tags=[];for(const k in w.parts){const t=w.parts[k]._tag;if(!t||!t.visible)continue;const p=t.getWorldPosition(new T.Vector3()).project(cam);const th=Math.tan(cam.fov*Math.PI/360);tags.push({k,n:w.parts[k]._tagN,x:(p.x+1)/2*W,y:(1-p.y)/2*H,r:.875*(t.scale.x/th)*H/4});}
  const tagObjs=[];w.group.traverse(c=>{if(c.userData&&c.userData.tag)tagObjs.push(c);});
  const snap=()=>{sc.traverse(o=>{if(o.isLight&&o.castShadow)o.shadow.needsUpdate=true;});Rr.setRenderTarget(null);Rr.setViewport(0,0,W/Rr.getPixelRatio(),H/Rr.getPixelRatio());Rr.setScissorTest(false);Rr.render(sc,cam);const px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;};
  const flat=new T.MeshBasicMaterial({color:0xff00ff}),mats=[],orig=new Map();w.group.traverse(c=>{if(c.isMesh){mats.push([c,c.material]);orig.set(c,c.material);}});
  const show=keep=>{w.group.traverse(c=>{let k=keep==='all';if(keep&&keep!=='all')for(let o=c;o;o=o.parent){if(o===keep){k=true;break;}if(o===w.group)break;}c.layers.mask=k?1:2;if(c.isMesh&&!(c.userData&&c.userData.tag))c.material=k?flat:orig.get(c);});for(const t of tagObjs)t.layers.mask=2;};
  show(null);const B=snap();
  const mask=F=>{const m=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4;const d=Math.max(Math.abs(F[i]-B[i]),Math.abs(F[i+1]-B[i+1]),Math.abs(F[i+2]-B[i+2]));if(d>24)m[y*W+x]=1;}return m;};
  const b64=m=>{let s='';for(let i=0;i<m.length;i+=32768)s+=String.fromCharCode.apply(null,m.subarray(i,i+32768));return btoa(s);};
  show('all');const all=b64(mask(snap()));
  const parts=objs.map(([n,o])=>{show(o);return [n,b64(mask(snap()))];});
  for(const [c,m,cs] of save){c.layers.mask=m;c.castShadow=cs;}for(const [c,m] of mats)c.material=m;flat.dispose();
  const th=Math.tan(cam.fov*Math.PI/360),fw=new T.Vector3();cam.getWorldDirection(fw);
  const geo=objs.map(([n,o])=>{const b=new T.Box3();o.updateMatrixWorld(true);o.traverse(c=>{if(c.isMesh&&c.geometry&&!(c.userData&&(c.userData.tag||c.userData.ring))){if(!c.geometry.boundingBox)c.geometry.computeBoundingBox();b.union(c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld));}});const v=b.getSize(new T.Vector3()),ctr=b.getCenter(new T.Vector3());const D=ctr.sub(cam.position).dot(fw);return {thinMm:Math.min(v.x,v.y,v.z)*1000,vol:v.x*v.y*v.z,pxPerMm:H/(2*D*th)/1000};});
  return {W,H,kx,tags,all,parts,geo};});
 await frames(4);
 const W=R.W,H=R.H,dec=s=>new Uint8Array(Buffer.from(s,'base64'));
 const all=clean(dec(R.all),W,H);
 const cover=R.tags.map(t=>{let n=0,h=0;for(let y=Math.floor(t.y-t.r);y<=t.y+t.r;y++)for(let x=Math.floor(t.x-t.r);x<=t.x+t.r;x++){if(x<0||y<0||x>=W||y>=H)continue;if((x-t.x)**2+(y-t.y)**2>t.r*t.r)continue;n++;if(all[y*W+x])h++;}return {n:t.n,part:t.k,coverPct:+(h/Math.max(1,n)*100).toFixed(1),r:+t.r.toFixed(1)};});
 const masks=R.parts.map(([name,s],ix)=>{const G=R.geo[ix];const m=clean(dec(s),W,H);let n=0;for(let j=0;j<W*H;j++)n+=m[j];const din=chamfer(m,W,H,true);let r=0;for(let j=0;j<W*H;j++)if(din[j]>r)r=din[j];return {name,m,n,width:2*r,thinPx:G.thinMm*G.pxPerMm,thinMm:G.thinMm,vol:G.vol};});
 const pairs=[];
 for(let j=0;j<masks.length;j++){if(!masks[j].n)continue;const dj=chamfer(masks[j].m,W,H,false);for(let i=0;i<j;i++){if(!masks[i].n)continue;let g=1e9;const mi=masks[i].m;for(let q=0;q<W*H;q++)if(mi[q]&&dj[q]<g)g=dj[q];const sm=masks[i].vol<=masks[j].vol?masks[i]:masks[j],wmin=sm.thinPx;pairs.push({a:masks[i].name,b:masks[j].name,gapPx:+g.toFixed(1),widthPx:+wmin.toFixed(1),widthMm:+sm.thinMm.toFixed(1),visibleWidthPx:+sm.width.toFixed(1),ratio:+(g/Math.max(1,wmin)).toFixed(2)});}}
 return {parts:masks.map(m=>({name:m.name,px:m.n,visibleWidthPx:+m.width.toFixed(1),thinMm:+m.thinMm.toFixed(1),thinPx:+m.thinPx.toFixed(1)})),pairs,tags:cover};}
module.exports={xpix};
