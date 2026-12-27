/* ══════════════════════════════════════════════════════════════
   STUDIO — the Gradient node's four styles, painted by the Studio's own
   shaders (src/js), so a look here is the look there. Grain and hatch
   are left off: they are their own nodes.
   ══════════════════════════════════════════════════════════════ */
let SOFTP,FLOWP,HEATP;
const stopsOf=(cols,depth)=>{
  const l=cols.map(hex2lch).filter(Boolean); if(!l.length) l.push(hex2lch('#888888'));
  return l.length===1?buildFamily(l[0],{tones:5,range:.10+depth*.55,hueShift:-10}):buildPalette(l.slice(0,MAXP-1),{depth});
};
function drawSoft(p,w,h){
  SOFTP=SOFTP||program(FS,VS);
  const {p:prog,L}=SOFTP;
  const pts=layout(stopsOf(p.c,p.depth),{direction:p.direction,seed:p.seed,scatter:p.scatter,bloom:p.bloom,spread:spreadOf(p.softness)});
  const n=Math.min(pts.length,MAXP), lab=new Float32Array(MAXP*3), pos=new Float32Array(MAXP*2), sig=new Float32Array(MAXP), gain=new Float32Array(MAXP);
  for(let i=0;i<n;i++){
    const q=pts[i],{L:l,C,H}=q.lch;
    lab.set([l,C*Math.cos(H*D),C*Math.sin(H*D)],i*3); pos.set([q.x,1-q.y],i*2); sig[i]=q.sig; gain[i]=q.gain;
  }
  gl.useProgram(prog); gl.viewport(0,0,w,h);
  gl.uniform3fv(L.uLab,lab); gl.uniform2fv(L.uPos,pos); gl.uniform1fv(L.uSig,sig); gl.uniform1fv(L.uGain,gain); gl.uniform1i(L.uCount,n);
  const f={uAspect:w/h,uPreserve:.85,uWarp:p.warp,uFall:falloffOf(p.softness),uSeed:(p.seed%997)/97,uGrain:0,uGrainSize:1,uGrainType:0,uOutScale:1,uSuper:0,uHatch:0,uHatchGap:7,uHatchAngle:45};
  for(const k in f) if(L[k]) gl.uniform1f(L[k],f[k]);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
/* seven colours, evenly read from the list: dark to light for Flow, as given for Sky */
function drawFlow(p,w,h,u,loopS,sky){
  FLOWP=FLOWP||flowProgram(gl,VS,FLOW_FS);
  const labs=stopsOf(p.c,0).map(s=>[s.L,s.C*Math.cos(s.H*D),s.C*Math.sin(s.H*D)]);
  if(!sky) labs.sort((a,b)=>a[0]-b[0]);
  const m=labs.length, c=[], rgb=([l,a,b])=>hex2rgb(lch2hex(l,Math.hypot(a,b),(Math.atan2(b,a)/D+360)%360).hex);
  for(let i=0;i<7;i++){ const x=i/6*(m-1), k=Math.min(Math.floor(x),Math.max(m-2,0)), A=labs[k], B=labs[Math.min(k+1,m-1)]; c.push(...rgb(A.map((v,j)=>v+(B[j]-v)*(x-k)))); }
  const top=labs.reduce((a,b)=>b[0]>a[0]?b:a);
  flowDraw(gl,FLOWP,w,h,{c,hi:rgb([Math.min(.985,top[0]+.12),top[1]*.6,top[2]*.6]),band:sky?1:0,full:1,scale:p.scale,warp:p.fwarp,stretch:p.stretch,angle:p.direction,
    detail:p.detail,contrast:p.contrast,sheen:p.sheen,folds:p.folds,hatch:0,hatchGap:7,hatchAngle:45,grain:0,grainType:0,grainSize:1,seed:(p.seed%1000)/10,loop:loopS*p.speed},u*loopS*p.speed,1,0);
}
function drawHeat(p,w,h,u,loopS){
  if(!HEATP){
    HEATP=thermalProgram(gl,VS,THERMAL_FS);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,HEATP.tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  }
  const cols=p.c.slice(0,THERMAL_MAX), labs=cols.map(labOf), lab=new Array(THERMAL_MAX*3).fill(0);
  labs.forEach((v,i)=>v.forEach((x,j)=>lab[i*3+j]=x));
  const top=labs.reduce((a,b)=>b[0]>a[0]?b:a);
  thermalDraw(gl,HEATP,w,h,{shape:p.shape==='Field'?1:0,lab,count:cols.length,hi:[Math.min(.97,top[0]+.05),top[1]*.8,top[2]*.8],size:p.size,rings:p.rings,sweep:p.sweep,
    wobble:p.wobble,dots:0,angle:p.angle,grain:0,grainType:0,grainSize:1,seed:(p.seed%100)/10,loop:loopS*p.speed},u*loopS*p.speed,1,0);
}
/* ── pictures. The file is kept once, small, in PICS; nodes point at it ── */
const PICS={}, picCache={};
function picTex(id){
  if(!id||!PICS[id]) return null;
  if(picCache[id]) return picCache[id].tex?picCache[id]:null;
  const slot=picCache[id]={tex:null,a:1}, im=new Image();
  im.onload=()=>{
    const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    slot.tex=t; slot.a=im.width/im.height; repaintAll();
  };
  im.src=PICS[id]; return null;
}
async function keepPicture(file){
  const url=URL.createObjectURL(file), im=new Image();
  try{ await new Promise((ok,no)=>{ im.onload=ok; im.onerror=no; im.src=url; }); }
  catch(e){ toast('That file could not be read as a picture'); return null; }
  const k=Math.min(1,1200/Math.max(im.width,im.height)), c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(im.width*k)); c.height=Math.max(1,Math.round(im.height*k));
  const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height);
  URL.revokeObjectURL(url);
  const id='pic'+Date.now().toString(36)+Math.floor(Math.random()*1e4); PICS[id]=c.toDataURL('image/jpeg',.86); return id;
}
