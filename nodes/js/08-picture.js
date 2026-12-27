/* ══════════════════════════════════════════════════════════════
   PICTURE — the clock, the drawing loop, the small preview in the
   panel and the large picture of Studio view.
   ══════════════════════════════════════════════════════════════ */
const mini=$('mini'), big=$('big'), stage=$('stage');
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches, head=0, stale=true, forced=true, lastT=0, busy=false, quality=1, slow=0, mainKey='';
const wake=all=>{ stale=true; if(all) forced=true; };
const repaintAll=()=>wake(true);
/* ── Studio view: fit, zoom at the cursor, drag ── */
let P={z:1,x:0,y:0}, sharpT=0, sharpZ=1;
function fitBox(){ const r=stage.getBoundingClientRect(), side=innerWidth>760&&!document.body.classList.contains('shut')?$('panel').offsetWidth+28:0, low=innerWidth<=760&&!document.body.classList.contains('shut')?$('panel').offsetHeight:0;
  const w=r.width-side, h=r.height-low, top=low?112:0, k=Math.min((w-(low?32:72))/G.w,(h-(low?top+16:150))/G.h); return {cx:w/2,cy:low?(h+top-4)/2:h/2+6,w:G.w*k,h:G.h*k}; }
function fitPic(){ P={z:1,x:0,y:0}; sharpZ=1; placePic(); }
function placePic(){
  const b=fitBox(), w=b.w*P.z, h=b.h*P.z; Object.assign(big.style,{width:w+'px',height:h+'px',transform:`translate(${b.cx-w/2+P.x}px,${b.cy-h/2+P.y}px)`,borderRadius:Math.min(14,14/P.z)+'px'});
  if(view==='studio') $('zoomLab').textContent=Math.round(w/G.w*100)+'%';
  clearTimeout(sharpT); sharpT=setTimeout(()=>{ if(sharpZ!==P.z){ sharpZ=P.z; wake(true); } },140); wake();
}
function zoomPic(cx,cy,z){ const b=fitBox(), r=stage.getBoundingClientRect(); z=clamp(z,.3,16); const k=z/P.z, x=cx-r.left-b.cx, y=cy-r.top-b.cy; P={z,x:x-(x-P.x)*k,y:y-(y-P.y)*k}; if(z<=1) P={z,x:0,y:0}; placePic(); }
stage.addEventListener('wheel',e=>{ e.preventDefault(); if(e.ctrlKey||e.metaKey||e.altKey) return zoomPic(e.clientX,e.clientY,P.z*Math.exp(-e.deltaY*(e.ctrlKey&&!e.metaKey?.011:.0032))); if(P.z>1){ P.x-=e.deltaX; P.y-=e.deltaY; placePic(); } },{passive:false});
stage.addEventListener('pointerdown',e=>{ closePops(); if(P.z<=1) return; const x=e.clientX-P.x,y=e.clientY-P.y; stage.classList.add('panning'); drag(e,v=>{ P.x=v.clientX-x; P.y=v.clientY-y; placePic(); },()=>stage.classList.remove('panning')); });
stage.addEventListener('dblclick',e=>P.z===1?zoomPic(e.clientX,e.clientY,4):fitPic());
function setView(v){
  if(view===v) return; view=v; document.body.dataset.view=v; $('views').style.setProperty('--i',v==='nodes'?0:1);
  $('views').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v)); closePops(); syncPanel();
  if(v==='studio') fitPic(); else applyView(); wake(true);
}
/* how large to paint: enough for the screen, never more than the picture itself */
function workSize(){
  const long=Math.max(G.w,G.h), dpr=Math.min(2,devicePixelRatio||1); let want=960*quality;
  if(view==='studio'){ const b=fitBox(); want=Math.max(640,Math.max(b.w,b.h)*dpr*sharpZ)*(sharpZ>1?1:quality); }
  const k=Math.min(want,long,MAXTEX,2600)/long; return [Math.max(2,Math.round(G.w*k)),Math.max(2,Math.round(G.h*k))];
}
const onBoard=n=>{ const e=els[n.id]; if(!e) return false; const r=board.getBoundingClientRect(), x=n.x*V.z+V.x, y=n.y*V.z+V.y; return x<r.width&&x+NW*V.z>0&&y<r.height&&y+(e.h||260)*V.z>0; };
function paintAll(u){
  const [w,h]=workSize(), seen=view==='nodes'?G.nodes.filter(onBoard):[], ids=[], had=new Set();
  chainOf(G.show,had,ids); seen.forEach(n=>chainOf(n.id,had,ids));
  runNodes(ids,w,h,u,R);
  /* everything that changed goes onto the one GL canvas, then out to each small canvas */
  const main=view==='studio'?big:mini, res=G.show&&!lacks(G.show)&&R[G.show]&&R[G.show].t?R[G.show]:null, jobs=[];
  let mw=w,mh=h; if(main===mini){ const dpr=Math.min(2,devicePixelRatio||1), bw=Math.max(60,mini.parentElement.clientWidth), bh=mini.parentElement.clientHeight||240, k=Math.min(bw/G.w,bh/G.h); mw=Math.round(G.w*k*dpr); mh=Math.round(G.h*k*dpr); mini.style.width=G.w*k+'px'; mini.style.height=G.h*k+'px'; }
  const mk=[view,res&&G.show,res&&res.ver,mw,mh].join(); if(res&&(forced||mk!==mainKey)) jobs.push({c:main,x:main.getContext('2d'),w:mw,h:mh,t:res.t}); mainKey=mk;
  main.classList.toggle('none',!res); main.parentElement.classList.toggle('lack',!res&&!!G.show);
  const dots=Math.min(2,devicePixelRatio||1);
  for(const n of seen){
    const e=els[n.id], sig=NODES[n.type].sig, k=sig?dots*crisp:Math.max(dots,Math.min(dots*crisp,w/e.thumb.w)), tw=Math.round(e.thumb.w*k), th=Math.round(e.thumb.h*k);
    if(sig){ if(e.cv.width!==tw){ e.cv.width=tw; e.cv.height=th; } paintSignal(n,e,u); continue; }
    const r=R[n.id]; if(r&&r.t&&(forced||e.ver!==r.ver)){ e.ver=r.ver; jobs.push({c:e.cv,x:e.x,w:tw,h:th,t:r.t}); } }
  forced=false; if(!jobs.length) return;
  let x=0,y=0,rowH=0; const W=Math.max(cv.width,mw,1200); let H=0;
  for(const j of jobs){ if(x+j.w>W){ x=0; y+=rowH; rowH=0; } j.px=x; j.py=y; x+=j.w; rowH=Math.max(rowH,j.h); H=Math.max(H,y+j.h); }
  if(cv.width<W) cv.width=W; if(cv.height<H) cv.height=H;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); jobs.forEach(j=>blit(j.t.tex,j.px,j.py,j.w,j.h));
  jobs.forEach(j=>{ if(j.c.width!==j.w||j.c.height!==j.h){ j.c.width=j.w; j.c.height=j.h; } j.x.drawImage(cv,j.px,cv.height-j.py-j.h,j.w,j.h,0,0,j.w,j.h); });
}
function paintSignal(n,e,u,free){
  const c=e.cv, x=e.x, w=c.width, h=c.height, k=free?Math.min(2,devicePixelRatio||1):w/THUMB, css=getComputedStyle(document.documentElement), pad=10*k, Yv=v=>h-pad-clamp(v,0,1)*(h-2*pad), Xt=t=>pad+t*(w-2*pad);
  x.clearRect(0,0,w,h); x.lineWidth=1*k; x.strokeStyle=css.getPropertyValue('--line'); x.beginPath(); x.moveTo(pad,Yv(0)); x.lineTo(w-pad,Yv(0)); x.moveTo(pad,Yv(1)); x.lineTo(w-pad,Yv(1)); x.stroke();
  x.strokeStyle=css.getPropertyValue('--ink-2'); x.lineWidth=1.5*k; x.lineJoin='round'; x.beginPath(); let last=null;
  for(let i=0;i<=120;i++){ const t=Math.min(i/120,.9999), v=signalAt(n.p,t); if(last!==null&&Math.abs(v-last)<.6) x.lineTo(Xt(t),Yv(v)); else x.moveTo(Xt(t),Yv(v)); last=v; } x.stroke();
  x.fillStyle=css.getPropertyValue('--signal'); x.beginPath(); x.arc(Xt(u),Yv(signalAt(n.p,u)),4*k,0,7); x.fill();
}
function frame(now){
  requestAnimationFrame(frame); const dt=Math.min(100,now-lastT); lastT=now; if(busy) return;
  if(playing){ head=(head+dt/1000/G.loop)%1; stale=true; }
  runPreviews(); if(!stale||every&&mine) return; stale=false;
  try{ paintAll(head); behind=false; }catch(e){ console.error(e); playing=false; syncPlay(); toast('That could not be drawn. Undo should bring it back',undo); }
  paintLive(); $('scrub').style.setProperty('--t',head); $('scrub').setAttribute('aria-valuenow',Math.round(head*100)); $('clock').textContent=(head*G.loop).toFixed(1)+' / '+G.loop+' s';
  /* a machine that cannot keep up gets a smaller working picture; saved files are always full size.
     Previews in an open menu are passing work, so they never count against it */
  if(playing&&dt<100&&!every&&!jobs2.length){ slow=dt>30?slow+1:Math.max(0,slow-1); if(slow>24&&quality>.5){ quality*=.78; slow=0; forced=true; } }
}
function syncPlay(){ $('play').innerHTML=playing?ICON.pause:ICON.play; $('play').title=playing?'Pause (space)':'Play (space)'; $('play').setAttribute('aria-label',playing?'Pause':'Play'); }
const togglePlay=()=>{ playing=!playing; syncPlay(); wake(); };
$('scrub').addEventListener('pointerdown',e=>{ const b=$('scrub').getBoundingClientRect(), was=playing; playing=false; const put=v=>{ head=clamp((v.clientX-b.left)/b.width,0,.9999); wake(); }; put(e); drag(e,put,()=>{ playing=was; syncPlay(); }); });
$('scrub').addEventListener('keydown',e=>{ const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0; if(d){ e.preventDefault(); e.stopPropagation(); playing=false; syncPlay(); head=((head+d/(G.loop*24))%1+1)%1; wake(); } });
