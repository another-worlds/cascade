// Codex · R7's exterior terrain and a low-cost orbital surface for Day One.
const wave=(x,z)=>Math.sin(x)*Math.cos(z);

export function paintDayOnePlanet(T,document) {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=384;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(canvas.width,canvas.height);
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++) {
    const u=2*Math.PI*x/canvas.width;
    const v=Math.PI*y/canvas.height;
    const detail=wave(u*3+wave(v*3,u)*1.25,v*1.8)
      +0.33*wave(u*6-v*2,v*6)+0.19*wave(u*13,v*9)+0.075*wave(u*27+v*25,v*14);
    const ice=Math.max(0,Math.abs(Math.cos(v))*1.42-1);
    const cloud=Math.max(0,0.52*wave(u*2+Math.sin(v*18),v*9)
      +0.31*wave(u*8+v*12,v*21)-0.28);
    const land=detail>0.16;
    const nearCoast=!land && detail>0.04;
    const rgb=land?[92+detail*39,111+detail*25,78+detail*16]:nearCoast?[40,111,126]:[22,62,102];
    const index=(y*canvas.width+x)*4;
    for(let c=0;c<3;c++)image.data[index+c]=rgb[c]+ice*170+cloud*127;
    image.data[index+3]=255;
  }
  ctx.putImageData(image,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function ridgeLandscape(T,x,y,z) {
  const ground=new T.PlaneGeometry(4600,4400,86,78);
  ground.rotateX(-Math.PI/2);
  const positions=ground.attributes.position;
  const colors=[];
  const stone=new T.Color(0x90887c);
  const soil=new T.Color(0x56685a);
  const tint=new T.Color();
  for(let i=0;i<positions.count;i++) {
    const a=positions.getX(i), b=positions.getZ(i)-135;
    const ridge=158*Math.exp(-(((b+620+0.33*a)/290)**2));
    const twin=137*Math.exp(-(((a+280)/270)**2)-(((b+940)/260)**2))
      +174*Math.exp(-(((a-100)/235)**2)-(((b+810)/283)**2));
    const shelter=Math.min(1,Math.max(0,(Math.hypot(a,b)-150)/220));
    const altitude=-48+(ridge+twin+47*wave(a/120,b/140)+18*wave(a/88,b/77))*shelter;
    positions.setXYZ(i,a,altitude,b);
    tint.copy(soil).lerp(stone,Math.min(0.95,Math.max(0,(altitude+27)/235+0.10*wave(a/61,b/28))));
    colors.push(tint.r,tint.g,tint.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const root=new T.Group();
  root.position.set(x,y,z);
  root.add(new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true,emissive:0x182323})));
  const basin=new T.Mesh(new T.PlaneGeometry(1780,680),new T.MeshLambertMaterial({
    color:0x488395,emissive:0x203a42,
  }));
  basin.rotation.x=-Math.PI/2;
  basin.position.set(-415,-39,-72);
  root.add(basin);
  return root;
}
