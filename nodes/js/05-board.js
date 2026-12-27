/* ══════════════════════════════════════════════════════════════
   BOARD — the canvas the nodes sit on: pan, zoom, drag, wires.
   Scroll pans, ⌘/⌥ scroll and pinch zoom at the cursor, as in nodey.
   ══════════════════════════════════════════════════════════════ */
const board=$('board'), world=$('world'), wiresEl=$('wires'), NW=184, THUMB=148;
let V={x:0,y:0,z:1}, crisp=1, crispT=0;            /* crisp: how many times finer the small pictures are painted, for a closer look */
const els={};                                       /* id → {el,cv,ports,h}. h: its height before any padding is given up, so where things go never depends on the zoom */
function applyView(){
  if(G.view) V=G.view; else G.view=V;
  world.style.transform=`translate(${V.x}px,${V.y}px) scale(${V.z})`;
  world.classList.contains('glide')?trail():atZoom(V.z);
  board.style.backgroundPosition=`${V.x}px ${V.y}px`; const g=24*V.z*(V.z<.5?2:1); board.style.backgroundSize=`${g}px ${g}px`;
  $('zoomLab').textContent=Math.round(V.z*100)+'%'; wake();
  clearTimeout(crispT); crispT=setTimeout(()=>{ const k=clamp(Math.ceil(V.z*2)/2,1,3)*(V.z>ROOMY?1.12:1); if(k!==crisp){ crisp=k; wake(true); } },140);
}
/* Past 162% the padding in a node stops growing (--p in the styles), which moves the sockets
   beside its rows. In a glide the zoom on screen trails V.z, so it is read as it goes */
const ROOMY=1.62; let padAt=1, trailing=0;
function atZoom(z){
  board.style.setProperty('--z',z); const p=Math.min(1,ROOMY/z); if(p===padAt) return; padAt=p;
  for(const id in els) if(nodeOf(id)) measure(id); drawWires(); if(plusWire) placePlus(plusWire);
}
function trail(){ cancelAnimationFrame(trailing); const on=world.classList.contains('glide'); atZoom(on?new DOMMatrix(getComputedStyle(world).transform).a:V.z); if(on) trailing=requestAnimationFrame(trail); }
const toWorld=(cx,cy)=>{ const r=board.getBoundingClientRect(); return {x:(cx-r.left-V.x)/V.z,y:(cy-r.top-V.y)/V.z}; };
function zoomAt(cx,cy,z){
  z=clamp(z,.12,3); const r=board.getBoundingClientRect(), a=toWorld(cx,cy);
  G.view=V={x:cx-r.left-a.x*z,y:cy-r.top-a.y*z,z}; applyView(); saveSoon();
}
let glide=0;
function moveView(to,quick){
  world.classList.toggle('glide',!quick); clearTimeout(glide); glide=setTimeout(()=>world.classList.remove('glide'),460);
  G.view=V=to; applyView(); saveSoon();
}
/* the part of the board not under the side panel */
const room=()=>{ const r=board.getBoundingClientRect(), side=innerWidth>760&&!document.body.classList.contains('shut')?$('panel').offsetWidth+28:0, low=innerWidth<=760&&!document.body.classList.contains('shut')?$('panel').offsetHeight+8:0; return {w:r.width-side,h:r.height-low}; };
function fitView(quick){
  const all=[...G.nodes.map(n=>[n.x,n.y,NW,els[n.id]?els[n.id].h:230]),...ghosts.map(g=>[g.x,g.y,g.w,g.h])];
  if(!all.length) return moveView({x:room().w/2,y:room().h/2,z:1},quick);
  const x0=Math.min(...all.map(b=>b[0])), y0=Math.min(...all.map(b=>b[1])), x1=Math.max(...all.map(b=>b[0]+b[2])), y1=Math.max(...all.map(b=>b[1]+b[3]));
  const {w,h}=room(), top=innerWidth<=760?108:0, z=clamp(Math.min((w-(top?30:70))/(x1-x0),(h-(top?top+20:150))/(y1-y0)),.12,1);
  moveView({x:(w-(x1-x0)*z)/2-x0*z,y:(h+top-(y1-y0)*z)/2-y0*z+(top?0:6),z},quick);
}

/* ── nodes ── */
const thumbBox=()=>{ const a=G.w/G.h, w=Math.min(NW-20,Math.round(THUMB*a)); return {w,h:Math.min(THUMB,Math.round(w/a))}; };
function buildNode(n){
  const d=NODES[n.type], old=els[n.id], el=old?old.el:document.createElement('div');
  el.className='node'; el.dataset.id=n.id; el.innerHTML='';
  const head=document.createElement('div'); head.className='nh';
  head.innerHTML=`<span class="nt">${d.name}</span>`+(d.sig?'':`<button class="eye" title="Show this node’s picture (V)" aria-label="Show this node’s picture"></button>`);
  const well=document.createElement('div'); well.className='nw';
  const c=document.createElement('canvas'), t=d.sig?{w:THUMB,h:86}:thumbBox(), dpr=Math.min(2,devicePixelRatio||1);
  c.width=t.w*dpr; c.height=t.h*dpr; el.style.setProperty('--w',t.w); el.style.setProperty('--h',t.h); el.style.setProperty('--m',Math.max(t.w,THUMB)); well.append(c); if(!d.sig&&(d.ins.length||n.type==='image')){ const e=document.createElement('div'); e.className='need'; e.textContent=n.type==='image'?'No picture yet':'Plug in a picture'; well.append(e); }
  const sum=document.createElement('div'); sum.className='ns';
  el.append(head,well,sum);
  const port=(host,side,k,kind,label)=>{ const b=document.createElement('span'); b.className=`port ${side} ${kind}`; b.dataset[side==='in'?'at':'out']=k; b.title=label||''; host.append(b); return b; };
  const row=(l,cls)=>{ const r=document.createElement('div'); r.className='nr '+(cls||''); r.innerHTML=`<span>${l}</span>`; el.append(r); return r; };
  for(const q of d.ins){
    if(!q.l){ port(well,'in',q.k,'pic','Picture in'); continue; }
    const r=row(q.l,['map','mask','pal'].includes(q.k)?'dim':'');
    if(q.ink){ const s=document.createElement('button'); s.className='inkdot'; s.style.setProperty('--c',n.p[q.ink]); s.title='Print this ink, or leave it out'; s.classList.toggle('no',!n.p[q.on]);
      s.onclick=e=>{ e.stopPropagation(); n.p[q.on]=!n.p[q.on]; refreshNode(n.id); syncPanel(); commit(); }; r.prepend(s); }
    port(r,'in',q.k,'pic',q.l==='Where'?'Where it works: light areas get it, dark areas are left alone':q.k==='pal'?'Takes its colours from the picture plugged in here':q.l);
  }
  for(const w of G.wires) if(w.to===n.id&&w.at.startsWith('p:')){ const q=spec(n.type,w.at.slice(2)); port(row(q.l,'sig'),'in',w.at,'sig',q.l); }
  d.outs.forEach(o=>{ if(!o.l) port(well,'out',o.k,d.sig?'sig':'pic','Drag to another node'); else{ const r=row(o.l,'right'); port(r,'out',o.k,'pic',o.l); } });
  el.style.transform=`translate(${n.x}px,${n.y}px)`;
  if(!old) world.append(el);
  els[n.id]={el,cv:c,x:c.getContext('2d'),sum,dirty:true,thumb:t};
  paintSum(n); el.style.setProperty('--p',1); els[n.id].h=el.offsetHeight; el.style.removeProperty('--p'); syncNode(n.id); measure(n.id);
}
const sumOf=n=>NODES[n.type].sum(n.p).join(' · ');
function paintSum(n){ const e=els[n.id]; if(e) e.sum.textContent=sumOf(n); }
function syncNode(id){ const e=els[id]; if(!e) return; e.el.classList.toggle('sel',sel.has(id)); e.el.classList.toggle('shown',G.show===id);
  e.el.querySelectorAll('.port.in').forEach(b=>b.classList.toggle('on',!!wireInto(id,b.dataset.at)));
  e.el.querySelectorAll('.port.out').forEach(b=>b.classList.toggle('on',G.wires.some(w=>w.from===id&&w.out===b.dataset.out))); }
/* where each socket sits inside its node, in board units (measured on screen, as the padding can be a fraction) */
function measure(id){
  const e=els[id], r=e.el.getBoundingClientRect(), k=r.width/NW||1, dy=parseFloat(getComputedStyle(e.el).marginTop); e.ports={};
  e.el.querySelectorAll('.port').forEach(b=>{ const s=b.parentElement.getBoundingClientRect(); e.ports[(b.dataset.at?'in:'+b.dataset.at:'out:'+b.dataset.out)]={x:b.dataset.at?0:NW,y:dy+(s.top+s.height/2-r.top)/k}; });
}
function refreshNode(id){ const n=nodeOf(id); if(n) buildNode(n); drawWires(); wake(); }
function rebuildAll(){
  for(const id in els) if(!nodeOf(id)){ els[id].el.remove(); delete els[id]; }
  G.nodes.forEach(buildNode); dropGone(); drawWires(); syncPanel(); syncDoc(); wake(true);
}
function setSel(ids,add){
  if(!add) sel.clear(); ids.forEach(i=>add&&sel.has(i)&&ids.length===1?sel.delete(i):sel.add(i));
  G.nodes.forEach(n=>syncNode(n.id)); drawWires(); syncPanel();
}
function showNode(id){ if(!nodeOf(id)||NODES[nodeOf(id).type].sig) return; G.show=id; G.nodes.forEach(n=>syncNode(n.id)); drawWires(); syncPanel(); wake(true); commit(); }

/* ── wires ── */
const portAt=(id,key)=>{ const n=nodeOf(id), e=els[id], p=e&&e.ports[key]; return p?{x:n.x+p.x,y:n.y+p.y}:{x:n.x,y:n.y+90}; };
const curve=(a,b)=>{ const k=Math.max(34,Math.min(170,Math.abs(b.x-a.x)*.5+Math.max(0,a.x-b.x)*.35)); return `M${a.x},${a.y}C${a.x+k},${a.y} ${b.x-k},${b.y} ${b.x},${b.y}`; };
function drawWires(){
  G.nodes.forEach(n=>els[n.id]&&els[n.id].el.classList.toggle('lack',lacks(n.id))); syncSave(); syncGhosts();
  const live=new Set(chainOf(G.show));
  wiresEl.innerHTML=G.wires.map((w,i)=>{
    const d=curve(portAt(w.from,'out:'+w.out),portAt(w.to,'in:'+w.at));
    return `<path class="hit" data-i="${i}" d="${d}"/><path class="wire ${w.at.startsWith('p:')?'sig':''} ${live.has(w.to)?'':'idle'} ${sel.has(w.from)||sel.has(w.to)?'near':''}" d="${d}"/>`;
  }).join('')+ghostWires()+(pull?`<path class="wire pull ${pull.sig?'sig':''}" d="${pull.back?curve(pull.at,pull.a):curve(pull.a,pull.at)}"/>`:'');
}

/* ── pointer ── */
let pull=null, space=false, spaceUsed=false;
const touches=new Map();
board.addEventListener('wheel',e=>{
  e.preventDefault(); world.classList.remove('glide');
  if(e.ctrlKey||e.metaKey||e.altKey) return zoomAt(e.clientX,e.clientY,V.z*Math.exp(-e.deltaY*(e.ctrlKey&&!e.metaKey?.011:.0032)));
  G.view=V={...V,x:V.x-(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX),y:V.y-(e.shiftKey&&!e.deltaX?0:e.deltaY)}; applyView(); saveSoon();
},{passive:false});
function drag(e,move,done){
  const id=e.pointerId, m=v=>{ if(v.pointerId===id&&touches.size<2) move(v); };
  const end=v=>{ if(v.pointerId!==id) return; removeEventListener('pointermove',m); removeEventListener('pointerup',end); removeEventListener('pointercancel',end); if(done) done(v); };
  addEventListener('pointermove',m); addEventListener('pointerup',end); addEventListener('pointercancel',end);
}
function panFrom(e){
  const v0={...V}, x=e.clientX, y=e.clientY; board.classList.add('panning');
  drag(e,v=>{ G.view=V={...v0,x:v0.x+v.clientX-x,y:v0.y+v.clientY-y}; applyView(); },()=>{ board.classList.remove('panning'); saveSoon(); });
}
board.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){ touches.set(e.pointerId,e); if(touches.size===2) return pinch(); }
  world.classList.remove('glide'); closePops(); if(document.activeElement&&document.activeElement!==document.body) document.activeElement.blur();
  if(e.button===0&&!space&&e.target.closest('.ghost,.wplus')) return;
  if(space||e.button===1){ spaceUsed=true; e.preventDefault(); return panFrom(e); }
  if(e.button!==0) return;
  const port=e.target.closest('.port'), el=e.target.closest('.node');
  if(port) return startPull(e,el.dataset.id,port);
  if(e.target.classList.contains('eye')) return showNode(el.dataset.id);
  if(e.target.closest('.inkdot')) return;
  if(el) return grabNode(e,el.dataset.id);
  if(e.target.classList.contains('hit')){ const w=G.wires[+e.target.dataset.i]; cut(w); drawWires(); syncPanel(); commit(); return toast('Wire removed',undo); }
  if(e.shiftKey) return marquee(e);
  let moved=false; const x=e.clientX,y=e.clientY; panFrom(e);
  drag(e,v=>{ if(Math.hypot(v.clientX-x,v.clientY-y)>4) moved=true; },()=>{ if(!moved) setSel([]); });
});
for(const t of ['pointerup','pointercancel']) addEventListener(t,e=>touches.delete(e.pointerId));
addEventListener('pointermove',e=>{ if(touches.has(e.pointerId)) touches.set(e.pointerId,e); });
function pinch(){
  const pts=()=>[...touches.values()], mid=()=>{ const [a,b]=pts(); return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}; };
  const s=mid(), a=toWorld(s.x,s.y), z0=V.z, r=board.getBoundingClientRect();
  const step=()=>{ if(touches.size<2) return removeEventListener('pointermove',step),saveSoon(); const m=mid(), z=clamp(z0*m.d/s.d,.12,3); G.view=V={x:m.x-r.left-a.x*z,y:m.y-r.top-a.y*z,z}; applyView(); };
  addEventListener('pointermove',step);
}
function grabNode(e,id){
  if(e.shiftKey) return setSel([id],true);
  if(!sel.has(id)) setSel([id]);
  if(e.altKey){ copySel(); $('toast').classList.remove('on'); const c0=clip, was=[...sel]; clip=c0; const xy=nodeOf(id); paste({x:Math.min(...was.map(i=>nodeOf(i).x)),y:Math.min(...was.map(i=>nodeOf(i).y))}); id=[...sel][0]; }
  const x=e.clientX,y=e.clientY, start=[...sel].map(i=>{ const n=nodeOf(i); return {n,x:n.x,y:n.y}; }); let moved=false;
  drag(e,v=>{
    const dx=(v.clientX-x)/V.z, dy=(v.clientY-y)/V.z; if(!moved&&Math.hypot(v.clientX-x,v.clientY-y)<3) return; moved=true; board.classList.add('moving');
    for(const s of start){ s.n.x=Math.round(s.x+dx); s.n.y=Math.round(s.y+dy); els[s.n.id].el.style.transform=`translate(${s.n.x}px,${s.n.y}px)`; els[s.n.id].el.classList.add('held'); }
    drawWires();
  },()=>{ board.classList.remove('moving'); start.forEach(s=>els[s.n.id]&&els[s.n.id].el.classList.remove('held')); if(moved) commit(); else if(sel.size>1) setSel([id]); });
}
function marquee(e){
  const m=$('marquee'), r=board.getBoundingClientRect(), x=e.clientX, y=e.clientY, had=[...sel]; m.style.display='block';
  const put=v=>{ const a=[Math.min(x,v.clientX),Math.min(y,v.clientY),Math.max(x,v.clientX),Math.max(y,v.clientY)];
    Object.assign(m.style,{left:a[0]-r.left+'px',top:a[1]-r.top+'px',width:a[2]-a[0]+'px',height:a[3]-a[1]+'px'});
    const p=toWorld(a[0],a[1]), q=toWorld(a[2],a[3]); sel.clear(); had.forEach(i=>sel.add(i));
    G.nodes.forEach(n=>{ if(n.x<q.x&&n.x+NW>p.x&&n.y<q.y&&n.y+els[n.id].h>p.y) sel.add(n.id); syncNode(n.id); }); };
  put(e); drag(e,put,()=>{ m.style.display='none'; setSel([...sel]); });
}
/* Pull a wire from any socket. Let go on a socket, anywhere on a node, or on
   empty board (which offers the nodes that fit). A wire already plugged in
   comes off in the hand; let go on empty board to be rid of it. */
function startPull(e,id,port){
  e.preventDefault(); let from=id, out=port.dataset.out, back=false, lifted=null;
  if(port.dataset.at){
    const w=wireInto(id,port.dataset.at);
    if(w){ lifted=w; from=w.from; out=w.out; cut(w); } else back=true;
  }
  const sig=back?port.classList.contains('sig'):!!NODES[nodeOf(from).type].sig;
  const a=portAt(back?id:from,back?'in:'+port.dataset.at:'out:'+out);
  pull={a,at:toWorld(e.clientX,e.clientY),sig,back}; board.classList.add('pulling',back?'pull-back':sig?'pull-sig':'pull-pic'); document.body.classList.toggle('sig-out',sig&&!back); drawWires();
  const over=v=>{ const t=document.elementFromPoint(v.clientX,v.clientY); return t&&t.closest?{node:t.closest('.node'),port:t.closest('.port'),board:t.closest('#board'),row:sig&&!back&&t.closest('.ctl[data-k]')}:{}; };
  let lit=null; const light=n=>{ if(lit!==n){ if(lit) lit.classList.remove('aim'); lit=n; if(n) n.classList.add('aim'); } };
  const x0=e.clientX,y0=e.clientY;
  drag(e,v=>{ pull.at=toWorld(v.clientX,v.clientY); const o=over(v); light(o.row||(o.node&&o.node.dataset.id!==(back?id:from)?o.node:null)); drawWires(); },v=>{
    const o=over(v), at=toWorld(v.clientX,v.clientY); light(null); pull=null; board.classList.remove('pulling','pull-back','pull-sig','pull-pic'); document.body.classList.remove('sig-out');
    const t=o.node&&o.node.dataset.id; let ok=false;
    if(o.row) ok=join(from,out,o.row.dataset.id,'p:'+o.row.dataset.k);
    else if(t&&t!==(back?id:from)){
      if(back){ const d=NODES[nodeOf(t).type]; ok=join(t,o.port&&o.port.dataset.out||d.outs[0].k,id,port.dataset.at); }
      else if(sig){ if(o.port&&o.port.dataset.at&&o.port.dataset.at.startsWith('p:')) ok=join(from,out,t,o.port.dataset.at); else if(NODES[nodeOf(t).type].sig) toast('Motion plugs into a slider'); else sliderMenu(v,from,t); }
      else{ const d=NODES[nodeOf(t).type], free=d.ins.find(q=>q.k!=='pal'&&!wireInto(t,q.k))||d.ins[0], want=o.port&&o.port.dataset.at; if(want||free) ok=join(from,out,t,want||free.k); else toast(d.name+' makes its own picture, so nothing plugs into it',()=>blendWith(from,t),'Blend the two'); }
    }else if(!t&&o.board&&!lifted&&Math.hypot(v.clientX-x0,v.clientY-y0)>12) addMenu(v.clientX,v.clientY,{at,from:back?null:from,out,to:back?id:null,port:port.dataset.at,sig});
    drawWires(); G.nodes.forEach(n=>syncNode(n.id)); syncPanel(); wake(true); if(ok||lifted) commit();
  });
}
board.addEventListener('dblclick',e=>{ if(e.target.closest('.ghost,.wplus')) return; const el=e.target.closest('.node'); if(el) return showNode(el.dataset.id); addMenu(e.clientX,e.clientY,{at:toWorld(e.clientX,e.clientY)}); });
board.addEventListener('contextmenu',e=>{ e.preventDefault(); if(!e.target.closest('.node')) addMenu(e.clientX,e.clientY,{at:toWorld(e.clientX,e.clientY)}); });

/* ── tidy: columns by distance from the end, each centred on what it feeds ── */
function tidy(quick){
  if(!G.nodes.length) return; const far={};
  const walk=(id,d,seen)=>{ if(seen.has(id)) return; if((far[id]??-1)<d) far[id]=d; else if(far[id]>d) return; seen.add(id); G.wires.filter(w=>w.to===id).forEach(w=>walk(w.from,d+1,seen)); seen.delete(id); };
  G.nodes.filter(n=>!G.wires.some(w=>w.from===n.id)).forEach(n=>walk(n.id,0,new Set()));
  const cols=[]; G.nodes.forEach(n=>(cols[far[n.id]||0]=cols[far[n.id]||0]||[]).push(n)); const last=cols.length-1, H=n=>els[n.id]?els[n.id].h:230;
  const mid={}; const place=c=>{ let t=c.reduce((s,n)=>s+H(n)+36,-36), y=-t/2; c.forEach(n=>{ n.y=Math.round(y); mid[n.id]=y+H(n)/2; y+=H(n)+36; }); };
  const rank=n=>{ const o=G.wires.filter(w=>w.from===n.id); return o.length?o.reduce((s,w)=>{ const t=nodeOf(w.to), keys=els[t.id]?Object.keys(els[t.id].ports):[]; return s+(mid[t.id]||0)+keys.indexOf('in:'+w.at)*4; },0)/o.length+(NODES[n.type].sig?1e3:0):0; };
  cols.forEach((c,i)=>{ if(i) c.sort((a,b)=>rank(a)-rank(b)); place(c); c.forEach(n=>n.x=(last-i)*(NW+74)); });
  if(!quick) world.classList.add('settle'),setTimeout(()=>world.classList.remove('settle'),480);
  G.nodes.forEach(n=>els[n.id]&&(els[n.id].el.style.transform=`translate(${n.x}px,${n.y}px)`)); drawWires(); fitView(quick); if(!quick) commit();
}
