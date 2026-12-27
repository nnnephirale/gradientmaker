/* ══════════════════════════════════════════════════════════════
   SAVE WINDOW — opened by Save picture and Save video, after Pull's.
   A preview, the choices, and one pill per kind of file. Each pill
   says how big its file will be: pictures and GIF frames are really made to find
   out, and an MP4 is worked out from the rate it is saved at (~).
   While it saves, the pill fills and counts up. Closing it cancels.
   ══════════════════════════════════════════════════════════════ */
const saver=$('saver'), SAVEKEY='gs-nodes-save', GIFPS=20;
let SV={kind:'picture',at:0,x:1,short:1080,fps:30,plays:1,clear:false}, sizing=0, making=null, showing2=0, pics={};
try{ const s=JSON.parse(localStorage.getItem(SAVEKEY)); if(s) SV={...SV,...s}; }catch(e){}
const fmtSize=b=>b>=1e9?(b/1e9).toFixed(1)+' GB':b>=9.95e6?Math.round(b/1e6)+' MB':b>=1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB';
const PLAYS=['1×','2×','4×'], times=k=>k===.5?'½×':k+'×';
/* does anything in the picture move? */
const moves=()=>chainOf(G.show).some(id=>{ const n=nodeOf(id), d=NODES[n.type]; return d.timed&&d.timed(n.p)||G.wires.some(w=>w.to===id&&w.at.startsWith('p:')); });
const maxPx=matchMedia('(pointer:coarse)').matches?16e6:24e6;
const picSizes=()=>[.5,1,2,3,4].filter(k=>k===1||G.w*k*G.h*k<=maxPx&&Math.max(G.w,G.h)*k<=MAXTEX&&Math.min(G.w,G.h)*k>=64);
const vidSizes=()=>[480,720,1080,1440,2160].filter(s=>{ const [w,h]=vidDims(s); return Math.max(w,h)<=4096&&w*h<=8.9e6&&(s<=1080||s<=Math.min(G.w,G.h)*2); });
const vidDims=s=>{ const k=s/Math.min(G.w,G.h); return [G.w,G.h].map(v=>Math.round(v*k/2)*2); };
const picDims=()=>[Math.round(G.w*SV.x),Math.round(G.h*SV.x)];
const sheet=(w,h,read)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; if(read) c.getContext('2d',{willReadFrequently:true}); return c; };
/* nothing behind it: only for symbols and stickers */
const bare=()=>SV.clear&&SV.kind==='picture'&&!!paperNode(G.show), drawPic=(c,u)=>bare()?drawClear(c,u):drawTo(c,u), svgFile=()=>new Blob([svgOf(SV.at,!bare())],{type:'image/svg+xml'});
const lighten=()=>{ dropSpare(); cv.width=cv.height=1; };
const breathe=()=>new Promise(r=>setTimeout(r));
const keepSave=()=>{ try{ localStorage.setItem(SAVEKEY,JSON.stringify({x:SV.x,short:SV.short,fps:SV.fps,plays:SV.plays})); }catch(e){} };

function openSave(kind){
  if(busy||!G.show||lacks(G.show)) return; closePops(); closePeek(); busy=true; SV.kind=kind; SV.at=head; pics={};
  if(!picSizes().includes(SV.x)) SV.x=1; if(!vidSizes().includes(SV.short)) SV.short=vidSizes().filter(s=>s<=1080).pop()||vidSizes()[0];
  $('svTitle').textContent=kind==='picture'?'Save picture':'Save video'; saver.setAttribute('aria-label',$('svTitle').textContent); note('');
  buildSave(); saver.showModal(); saver.querySelector('.btn').focus({preventScroll:true}); preview(); weigh();
}
saver.addEventListener('close',()=>{ if(making) making.stop=true; sizing++; cancelAnimationFrame(showing2); pics={}; if(!making) doneDrawing(); });
saver.addEventListener('pointerdown',e=>{ if(e.target===saver){ const b=saver.getBoundingClientRect(); if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) saver.close(); } });
$('svClose').onclick=()=>saver.close();
const note=t=>$('svNote').textContent=t;

const row=(label,...kids)=>{ const r=el('div','sv-row'); r.append(el('span','sv-l',label),...kids); return r; };
function buildSave(){
  const box=$('svRows'); box.innerHTML=''; const read=el('span','num sv-read'); read.id='svRead';
  const changed=()=>{ keepSave(); readout(); preview(); weigh(); };
  if(SV.kind==='picture'){
    if(moves()){ let t=0; box.append(sliderRow({l:'Moment',min:0,max:G.loop,step:.05,f:v=>v.toFixed(2)+' s',get:()=>SV.at*G.loop,set:v=>{ SV.at=Math.min(v/G.loop,.9999); preview(); waiting(); clearTimeout(t); t=setTimeout(weigh,260); }})); }
    box.append(row('Size',segRow(picSizes().map(times),()=>times(SV.x),v=>{ SV.x=picSizes().find(k=>times(k)===v); changed(); },'Size'),read));
  }else{
    box.append(row('Size',segRow(vidSizes().map(s=>s+'p'),()=>SV.short+'p',v=>{ SV.short=parseInt(v); changed(); },'Size'),read));
    const fr=segRow(['24','30','60'],()=>String(SV.fps),v=>{ SV.fps=+v; changed(); },'Frames a second'), pl=segRow(PLAYS,()=>SV.plays+'×',v=>{ SV.plays=parseInt(v); keepSave(); readout(); sizes(); },'How many times the loop plays');
    fr.title='Frames a second'; pl.title='How many times the loop plays'; box.append(row('Frames',fr,el('span','sv-l b','Plays'),pl));
  }
  if(SV.kind==='picture'&&paperNode(G.show)) box.append(row('Behind',segRow(['Background','Nothing'],()=>SV.clear?'Nothing':'Background',v=>{ SV.clear=v==='Nothing'; keepSave(); buildSave(); preview(); weigh(); },'What is behind it')));
  const acts=$('svActs'); acts.innerHTML='';
  for(const [f,l] of SV.kind==='picture'?[...(svgSource(G.show)?[['svg','SVG']]:[]),['png','PNG'],...(bare()?[]:[['jpeg','JPG']]),['webp','WebP']]:[['mp4','MP4'],['gif','GIF']]){
    const b=el('button','btn sv-go',`<i class="fillup"></i><span class="txt">${l}</span><span class="num est"></span>`); b.dataset.f=f; b.onclick=()=>SV.kind==='picture'?givePicture(f,b):giveVideo(f,b); acts.append(b);
  }
  acts.querySelectorAll('[data-f=gif]').forEach(b=>b.title='GIFs repeat by themselves, at '+GIFPS+' frames a second'); readout();
}
function readout(){ const [w,h]=SV.kind==='picture'?picDims():vidDims(SV.short); $('svRead').textContent=`${w} × ${h}`+(SV.kind==='video'?` · ${+(G.loop*SV.plays).toFixed(1)} s`:''); }
const pillOf=f=>$('svActs').querySelector(`[data-f=${f}]`);
const say2=(f,t)=>{ const b=pillOf(f); if(b){ const e=b.querySelector('.est'); e.textContent=t||''; e.classList.toggle('wait',t==null); } };
const waiting=()=>$('svActs').querySelectorAll('.est').forEach(e=>e.classList.add('wait'));

/* ── the preview: the chosen moment, or the loop at the chosen frame rate ── */
function preview(){
  cancelAnimationFrame(showing2); const box=$('svStage'), c=$('svPic'), dpr=Math.min(devicePixelRatio||1,2), k=Math.min((box.clientWidth-28)/G.w,(box.clientHeight-28)/G.h);
  c.style.width=G.w*k+'px'; c.style.height=G.h*k+'px'; const q=Math.min(k*dpr,(SV.kind==='video'?800:1400)/Math.max(G.w,G.h)), w=Math.max(2,Math.round(G.w*q)), h=Math.max(2,Math.round(G.h*q)); if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
  if(SV.kind==='picture'||!moves()||matchMedia('(prefers-reduced-motion: reduce)').matches) return SV.kind==='picture'?drawPic(c,SV.at):drawTo(c,head);
  const n=Math.round(G.loop*SV.fps); let was=-1; const t0=performance.now()-SV.at*G.loop*1000;
  const step=now=>{ if(!saver.open) return; showing2=requestAnimationFrame(step); if(making) return; const i=Math.floor((now-t0)/1000*SV.fps)%n; if(i!==was){ was=i; SV.at=i/n; drawTo(c,SV.at); } }; showing2=requestAnimationFrame(step);
}
addEventListener('resize',()=>saver.open&&preview());

/* ── how big each file will be ── */
let vidEst={};
async function weigh(){
  const me=++sizing, on=()=>me===sizing&&saver.open&&!making; waiting(); pics={}; vidEst={}; await new Promise(r=>setTimeout(r,60)); if(!on()) return;
  try{
    if(SV.kind==='picture'){
      if(pillOf('svg')){ pics.svg=svgFile(); say2('svg',fmtSize(pics.svg.size)); }
      const [w,h]=picDims(), c=sheet(w,h,bare()); drawPic(c,SV.at); lighten();
      for(const f of ['webp','jpeg','png'].filter(pillOf)){ const b=await toFile(c,f); if(!on()) return; if(!b){ pillOf(f).remove(); continue; } pics[f]=b; say2(f,fmtSize(b.size)); }
    }else{
      const [w,h]=vidDims(SV.short), c=sheet(w,h), n=Math.round(G.loop*SV.fps), m=Math.min(n,SV.fps*2);
      /* a moving picture fills the rate it is given; a still one comes out far smaller, so try the first two seconds */
      const r=!moves()&&await encodeFrames(c,SV.fps,Array.from({length:m},()=>head),()=>{},{get stop(){ return !on(); }}); if(!on()) return;
      if(r) vidEst.mp4=r.frames.reduce((a,f)=>a+f.data.length,0)/m*n;
      else vidEst.mp4=rate(w,h,SV.fps)/8*G.loop;
      sizes(); const g=sheet(w,h,true), pal=await gifPalette(g); if(!on()) return; let b=0; for(const u of [.1,.6]){ drawTo(g,u); b+=gifFrame(g,pal).size/2; await breathe(); if(!on()) return; } vidEst.gif=b*(moves()?Math.round(G.loop*GIFPS):1); lighten(); sizes();
    }
  }catch(e){ console.error(e); $('svActs').querySelectorAll('.est').forEach(e=>e.classList.remove('wait')); }
}
function sizes(){ if(vidEst.mp4) say2('mp4','~'+fmtSize(vidEst.mp4*SV.plays)); if(vidEst.gif) say2('gif','~'+fmtSize(vidEst.gif)); }
/* a browser that cannot write a format quietly hands back a PNG instead */
const toFile=(c,f)=>new Promise(r=>c.toBlob(b=>r(b&&b.type==='image/'+f?b:null),'image/'+f,.95));

/* ── saving ── */
function fill(b,t,txt){ b.style.setProperty('--p',t); if(txt!=null) b.querySelector('.txt').textContent=txt; }
function begin(b){ making={stop:false}; sizing++; saver.classList.add('making'); b.dataset.was=b.querySelector('.txt').textContent; b.dataset.busy='1'; note(''); fill(b,0,'0%'); return making; }
function finish(b,ok,msg){
  making=null; saver.classList.remove('making'); if(!saver.open) return doneDrawing(); lighten();
  fill(b,ok?1:0,ok?'Saved':b.dataset.was); if(msg) note(msg); if(SV.kind==='video') preview();
  setTimeout(()=>{ delete b.dataset.busy; fill(b,0,b.dataset.was); },ok?1600:0);
  if(b.querySelector('.est').classList.contains('wait')||[...$('svActs').querySelectorAll('.wait')].length) weigh();
}
async function givePicture(f,b){
  if(making||b.dataset.busy) return; const [w,h]=picDims(); let file=pics[f]; begin(b); let ok=false;
  try{ if(!file&&f==='svg') file=svgFile(); if(!file){ await breathe(); const c=sheet(w,h); drawPic(c,SV.at); fill(b,.6,'60%'); file=await toFile(c,f); } if(file&&saver.open){ download(file,f==='svg'?fileName()+'.svg':`${fileName()}-${w}x${h}.${f==='jpeg'?'jpg':f}`); ok=true; } }catch(e){ console.error(e); }
  finish(b,ok,ok?'':'The picture could not be saved. Try a smaller size.');
}
async function giveVideo(f,b){
  if(making||b.dataset.busy) return; const job=begin(b), [w,h]=vidDims(SV.short), c=sheet(w,h,f==='gif'), say=t=>fill(b,t,t>=.99?'Finishing':Math.floor(t*100)+'%'); let ok=false, msg='The video could not be saved. Try a smaller size.';
  try{
    await breathe(); const file=f==='gif'?await makeGif(c,say,job):await encodeLoop(c,SV.fps,Math.round(G.loop*SV.fps),SV.plays,say,job)||(job.stop?null:await recordLoop(c,SV.fps,Math.round(G.loop*SV.fps),SV.plays,say,job));
    if(file&&!job.stop){ const ext=f==='gif'?'gif':file.type.startsWith('video/mp4')?'mp4':'webm'; download(file,`${fileName()}-${w}x${h}-loop.${ext}`); ok=true; } else if(!file&&!job.stop) msg='This browser cannot save video. Try GIF.';
  }catch(e){ console.error(e); }
  finish(b,ok,ok?'':msg);
}

/* ── GIF: one palette for the whole loop, a fine dot pattern to hide the steps ── */
const BAYER=(()=>{ let m=[[0]]; for(let k=0;k<3;k++){ const n=m.length, o=Array.from({length:n*2},()=>Array(n*2)); for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const v=m[y][x]*4; o[y][x]=v; o[y][x+n]=v+2; o[y+n][x]=v+3; o[y+n][x+n]=v+1; } m=o; } return m.flat().map(v=>(v+.5)/64-.5); })();
const dots=c=>c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data;
async function gifPalette(big){
  const k=Math.min(1,200/Math.max(big.width,big.height)), c=sheet(Math.max(2,Math.round(big.width*k)),Math.max(2,Math.round(big.height*k)),true), H=new Map();
  for(let i=0;i<10;i++){ drawTo(c,i/10); const d=dots(c); for(let j=0;j<d.length;j+=4){ const q=(d[j]>>2)<<12|(d[j+1]>>2)<<6|d[j+2]>>2, e=H.get(q); if(e){ e[0]+=d[j]; e[1]+=d[j+1]; e[2]+=d[j+2]; e[3]++; } else H.set(q,[d[j],d[j+1],d[j+2],1]); } await breathe(); }
  const px=[...H.values()].map(e=>[e[0]/e[3],e[1]/e[3],e[2]/e[3],Math.sqrt(e[3])]);     /* √: small bright parts keep a share of the colours */
  const boxOf=l=>{ const r=[0,1,2].map(a=>{ let lo=255,hi=0; for(const p of l){ if(p[a]<lo) lo=p[a]; if(p[a]>hi) hi=p[a]; } return hi-lo; }), a=r.indexOf(Math.max(...r)); return {l,a,score:r[a]*Math.sqrt(l.reduce((s,p)=>s+p[3],0))*(l.length>1)}; };
  const boxes=[boxOf(px)]; while(boxes.length<256){ boxes.sort((a,b)=>b.score-a.score); const b=boxes[0]; if(!b.score) break; boxes.shift(); b.l.sort((p,q)=>p[b.a]-q[b.a]); const half=b.l.reduce((s,p)=>s+p[3],0)/2; let s=0,i=0; while(i<b.l.length-1&&(s+=b.l[i][3])<half) i++; i=clamp(i+1,1,b.l.length-1); boxes.push(boxOf(b.l.slice(0,i)),boxOf(b.l.slice(i))); }
  const pal=new Uint8Array(768), n=boxes.length; boxes.forEach((b,i)=>{ let w=0,s=[0,0,0]; for(const p of b.l){ w+=p[3]; for(let a=0;a<3;a++) s[a]+=p[a]*p[3]; } for(let a=0;a<3;a++) pal[i*3+a]=Math.round(s[a]/w); });
  return {pal,n,near:new Int16Array(262144).fill(-1)};
}
function gifFrame(c,{pal,n,near}){
  const d=dots(c), w=c.width, idx=new Uint8Array(d.length/4), lim=v=>v<0?0:v>255?255:v;
  for(let i=0,j=0;i<idx.length;i++,j+=4){ const t=BAYER[(i%w&7)+(((i/w)&7)<<3)]*14, r=lim(d[j]+t)>>2, g=lim(d[j+1]+t)>>2, b=lim(d[j+2]+t)>>2, q=r<<12|g<<6|b; let m=near[q];
    if(m<0){ let best=1e9; for(let k=0;k<n;k++){ const x=pal[k*3]-r*4-2,y=pal[k*3+1]-g*4-2,z=pal[k*3+2]-b*4-2,e=x*x*2+y*y*4+z*z; if(e<best){ best=e; m=k; } } near[q]=m; } idx[i]=m; }
  const W=c.width,HH=c.height; return new Blob([new Uint8Array([0x21,0xf9,4,4,100/GIFPS,0,0,0,0x2c,0,0,0,0,W&255,W>>8,HH&255,HH>>8,0,8]),lzw(idx)]);
}
const TREE=new Int32Array(1<<20); let gen=0;                /* which run of pixels has which code; gen marks entries from this table as current */
function lzw(px){
  let out=new Uint8Array(px.length/2+1024|0), o=1, block=0, acc=0, bits=0, size=9, next=258; const base=gen;
  const byte=b=>{ if(o-block===256){ out[block]=255; block=o++; } if(o>=out.length-2){ const x=new Uint8Array(out.length*2); x.set(out); out=x; } out[o++]=b; };
  const put=v=>{ acc|=v<<bits; bits+=size; while(bits>=8){ byte(acc&255); acc>>>=8; bits-=8; } };
  if(gen>500000){ TREE.fill(0); gen=0; } gen++; put(256); let cur=px[0];
  for(let i=1;i<px.length;i++){ const k=px[i], at=cur<<8|k, t=TREE[at];
    if(t>>>12===gen){ cur=t&4095; continue; }
    put(cur); if(next<4096){ TREE[at]=gen<<12|next; if(next===1<<size) size++; next++; } else{ put(256); size=9; next=258; gen++; } cur=k; }
  put(cur); put(257); if(bits>0) byte(acc&255); out[block]=o-block-1; if(out[block]) out[o++]=0; return out.slice(0,o);
}
async function makeGif(c,say,job){
  const pal=await gifPalette(c), n=moves()?Math.round(G.loop*GIFPS):1, w=c.width, h=c.height;
  const parts=[new Uint8Array([...'GIF89a'].map(x=>x.charCodeAt(0)).concat([w&255,w>>8,h&255,h>>8,0xf7,0,0])),pal.pal,new Uint8Array([0x21,0xff,11,...[...'NETSCAPE2.0'].map(x=>x.charCodeAt(0)),3,1,0,0,0])];
  for(let i=0;i<n;i++){ if(job.stop) return null; drawTo(c,i/n); parts.push(gifFrame(c,pal)); say((i+1)/n); await breathe(); }
  parts.push(new Uint8Array([0x3b])); return new Blob(parts,{type:'image/gif'});
}
