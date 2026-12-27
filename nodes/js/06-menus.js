/* ══════════════════════════════════════════════════════════════
   MENUS — add a node, pick the slider a signal should drive, flows.
   ══════════════════════════════════════════════════════════════ */
const pop=$('pop');
function closePops(){ closePeek(); if(pop.classList.contains('on')||$('flows').classList.contains('on')) endPreviews(); if(pop.contains(document.activeElement)) document.activeElement.blur(); pop.classList.remove('on'); $('flows').classList.remove('on'); $('nameBtn').setAttribute('aria-expanded','false'); }
function openPop(x,y,w,h){ pop.style.left=clamp(x,10,innerWidth-w-10)+'px'; pop.style.top=clamp(y,10,Math.max(10,innerHeight-h-10))+'px'; pop.style.width=w+'px'; pop.classList.add('on'); }
/* o.from: a wire waiting to go into the new node. o.to: one waiting to come out of it.
   o.wire: one to be put into. Otherwise it joins the selected node, or the end of the chain; only
   a double-click on the board (o.at) leaves a node loose */
function addMenu(x,y,o={}){
  closePops();
  const fits=t=>{ const d=NODES[t]; return o.wire||o.from&&!o.sig?d.ins.length>0:o.from?!d.sig:o.to?!!d.sig===!!o.sig:true; };
  /* each tile is the node at work: on the picture it would be given, or on a stand-in */
  const pic=id=>nodeOf(id)&&!NODES[nodeOf(id).type].sig, one=sel.size===1&&pic([...sel][0])?[...sel][0]:null, base=o.at||o.to||o.from||o.wire?null:one||(pic(G.show)?G.show:null), fromId=o.from||(o.wire?o.wire.from:base), real=()=>!o.sig&&fromId&&!lacks(fromId)&&R[fromId]&&R[fromId].t||null;
  /* asked for each time: the working picture is replaced when its size changes, and the old one is gone */
  const src=real()?{get tex(){ return (real()||(sample(0),sampled[0])).tex; },inv:(o.wire?o.wire.out:o.out)==='inverse',id:fromId}:null, ratio=src?G.w/G.h:SHAPE, given=()=>src||sample(0), paintTile=(c,t,u,look)=>paintPreview(c,t,{...defaultsOf(t,look),...look},insFor(t,given()),NODES[t].ins.length?ratio:SHAPE,u);
  pop.innerHTML=`<div class="gal"><input class="find" placeholder="${o.wire?'Put in between…':o.from||o.to?'Connect to…':'What do you want to do?'}" spellcheck="false" aria-label="Find a node"><div class="menu tiles"></div></div><div class="about"></div>`;
  const inp=pop.querySelector('input'), box=pop.querySelector('.menu'), about=pop.querySelector('.about'); let list=[], hot=0, lit=null, wait=0, px=0;
  const paint=()=>{
    const q=inp.value.trim().toLowerCase(); list=[]; box.innerHTML=''; jobs2=[]; cycles=[];
    const add=(row,t,li,name)=>{ const b=el('button','tile'), c=small(108,81); b.append(c,el('span','',name||NODES[t].name)); const i=list.push({t,li})-1; b.onpointerenter=b.onpointermove=e=>aim(i,e); b.onclick=()=>choose(t,li); row.append(b);
      li!=null?drawSoon(()=>paintTile(c,t,.3,LOOKS[t][li].p)):LOOKS[t]?cycleTile(c,t,paintTile):drawSoon(()=>paintTile(c,t,.3)); };
    const group=label=>{ box.append(el('div','mh',label)); const row=el('div','tr'); box.append(row); return row; };
    /* what is likely to look good here comes first */
    const tips=suggest&&!q&&!o.sig&&!o.to&&fromId&&!lacks(fromId)?nextFor(fromId,o.wire?o.wire.to:null):[]; if(tips.length){ const row=group('Suggested'); tips.forEach(s=>add(row,s.t,s.i)); }
    /* nothing on the board yet: only the nodes that make a picture are any use */
    const bare=!q&&!o.at&&!o.to&&!fromId, says=(t,l)=>l.l.toLowerCase().startsWith(q)||l.a&&l.a.startsWith(q);
    for(const [g,label] of GROUPS){
      const hits=Object.keys(NODES).filter(t=>NODES[t].group===g&&fits(t)&&!tips.some(s=>s.t===t)&&!(bare&&g!=='make')&&(!q||[NODES[t].name,NODES[t].say,NODES[t].aka,label,...(LOOKS[t]||[]).map(l=>l.l)].join(' ').toLowerCase().includes(q))); if(!hits.length) continue;
      const row=group(label); hits.forEach(t=>{ const li=q.length>2&&LOOKS[t]?LOOKS[t].findIndex(l=>says(t,l)):-1; add(row,t,li<0?null:li,li<0||NODES[t].name.toLowerCase().startsWith(q)?null:LOOKS[t][li].l); });
    }
    if(!list.length) box.innerHTML='<div class="mh">Nothing by that name</div>';
    hot=0; light();
  };
  /* going right, towards the large picture, crosses other tiles: they only take over if the pointer stops on one */
  const aim=(i,e)=>{ const dx=e.clientX-px; px=e.clientX; if(i===hot) return clearTimeout(wait); if(dx<0||!about.offsetWidth||e.pointerType!=='mouse'||(!dx&&!wait)) return go(i); clearTimeout(wait); wait=setTimeout(()=>go(i),130); };
  const go=i=>{ clearTimeout(wait); wait=0; if(i!==hot){ hot=i; light(); } };
  about.onpointerenter=()=>{ clearTimeout(wait); wait=0; };
  /* the one under the pointer, large and moving, with the picture it started from and the looks it can have */
  const light=()=>{
    box.querySelectorAll('.tile').forEach((b,i)=>b.classList.toggle('hot',i===hot)); const {t,li}=list[hot]||{}, rest=()=>li!=null?holdLook(t,li):holdLook(t); about.innerHTML=''; every=null; if(t!==lit) pointLooks(t,lit); lit=t; if(!t) return; if(li!=null) holdLook(t,li); else if(pinned) holdLook(t);
    const d=NODES[t], c=small(232,174), was=d.ins.length>0&&t!=='layers'&&(src||!d.ins[0].free)&&small(72,54), L=LOOKS[t], names=L&&el('div','looks'), c2=L&&small(232,174); about.append(c);
    if(was){ const r=el('div','ba'); r.append(was,el('span','',src?'Your picture now':'Before')); about.append(r); }
    if(L){ L.forEach((q,i)=>{ const b=el('button','',q.l); b.title='Add it like this'; b.onpointerenter=b.onfocus=()=>holdLook(t,i); b.onblur=rest; b.onclick=()=>choose(t,i); names.append(b); }); names.onpointerleave=rest; about.append(names); }
    about.append(el('h3','',d.name),el('p','',d.say),el('p','then',d.then));
    every={head:-1,always:!!L,f:u=>{
      if(was&&!was.done){ const s=real()||(sample(0),sampled[0]); cover(s,was,1,src&&src.inv); was.done=true; }
      if(!L) return paintTile(c,t,u);
      paintLooks(c,c2,t,(a,l)=>paintTile(a,t,u,l));
      const on=showing(t); [...names.children].forEach((b,i)=>b.classList.toggle('on',i===on)); }};
  };
  const choose=(t,i)=>{
    const look=LOOKS[t]?structuredClone(LOOKS[t][i??showing(t)].p):{}; closePops(); const d=NODES[t], p=o.at||o.mid||toWorld(x,y), at=clearSpot(o.to?p.x-NW:p.x,p.y-90), n=addNode(t,at.x,at.y,look);
    let ok=true, after=null; const hungry=!o.at&&!o.from&&!o.to&&!o.wire&&!d.sig&&[one,G.show].find(i=>i&&i!==n.id&&lacks(i)&&mains(nodeOf(i).type).length);
    if(o.wire) slotIn(nodeOf(o.wire.from),n,o.wire);
    else if(o.from&&!o.sig) ok=join(o.from,o.out,n.id,d.ins[0].k); else if(o.to) ok=join(n.id,d.outs[0].k,o.to,o.port);
    else if(base&&d.ins.length) slotIn(nodeOf(base),n);
    else if(hungry&&!d.ins.length){ const h=nodeOf(hungry), s=clearSpot(h.x-NW-74,h.y,n); Object.assign(n,s); buildNode(n); join(n.id,d.outs[0].k,hungry,mains(h.type)[0].k); }
    else if(base&&d.sig){ if(one) after=()=>sliderMenu({clientX:x,clientY:y},n.id,one); }
    else if(base&&!d.ins.length) after=()=>toast(d.name+' is a second picture',()=>blendWith(G.show,n.id),'Blend the two');
    if(ok&&G.show&&d.ins.length&&wireInto(n.id,d.ins[0].k)&&wireInto(n.id,d.ins[0].k).from===G.show&&!o.wire) G.show=n.id;
    setSel([n.id]); drawWires(); wake(true); commit(); if(!o.at) showNext();
    if(o.from&&o.sig) sliderMenu({clientX:x,clientY:y},o.from,n.id); if(after) after();
    if(t==='image') choosePicture(n);
  };
  inp.oninput=paint;
  inp.onkeydown=e=>{
    if(e.key==='Escape') closePops(); else if(e.key==='Enter'&&list[hot]) choose(list[hot].t,list[hot].li);
    else if(e.key.startsWith('Arrow')&&!(inp.value&&/Left|Right/.test(e.key))){ e.preventDefault(); hot=stepTile([...box.querySelectorAll('.tile')],hot,e.key); light(); const b=box.querySelector('.hot'); if(b) b.scrollIntoView({block:'nearest'}); }
    e.stopPropagation();
  };
  ROAM.forEach(t=>startLooks(t)); paint(); openPop(x,y,Math.min(innerWidth-20,innerWidth>760?660:400),Math.min(520,innerHeight-20)); inp.focus({preventScroll:true});
}
/* a new node goes in after s: whatever s fed, it feeds now. Given a wire, only that one passes through it */
function slotIn(s,n,wire){
  const d=NODES[n.type], out=wire?wire.out:NODES[s.type].outs[0].k, next=wire?[wire]:G.wires.filter(w=>w.from===s.id), down=new Set();
  const walk=id=>G.wires.forEach(w=>{ if(w.from===id&&!down.has(w.to)){ down.add(w.to); walk(w.to); } }); next.forEach(w=>{ down.add(w.to); walk(w.to); });
  if(!join(s.id,out,n.id,d.ins[0].k)) return;
  next.forEach(w=>{ w.from=n.id; w.out=d.outs[0].k; });
  n.x=s.x+NW+74; if(next.length){ const need=Math.max(0,...[...down].map(i=>n.x+NW+74-nodeOf(i).x)); down.forEach(i=>nodeOf(i).x+=need); }
  n.y=clearSpot(n.x,wire?nodeOf(wire.to).y:s.y,n).y; G.nodes.forEach(buildNode); drawWires(); if(next.length) fitView();
}
/* a wire dropped on a node that makes its own picture: a Blend can hold both. It goes
   after the one that was pulled from, or after the other when only that one leads on */
function blendWith(from,t){
  const a=nodeOf(from), b=nodeOf(t); if(!a||!b) return; const leads=i=>i===G.show||G.wires.some(w=>w.from===i);
  const [s,o]=!leads(from)&&leads(t)&&!chainOf(from).includes(t)?[b,a]:[a,b], at=clearSpot(Math.max(a.x,b.x)+NW+74,(a.y+b.y)/2), n=addNode('mix',at.x,at.y,{mode:'Normal',amount:.5});
  slotIn(s,n); n.y=clearSpot(n.x,(a.y+b.y)/2,n).y; buildNode(n); join(o.id,NODES[o.type].outs[0].k,n.id,'b'); if(G.show===s.id) G.show=n.id;
  setSel([n.id]); drawWires(); G.nodes.forEach(m=>syncNode(m.id)); fitView(); wake(true); commit(); toast('Blended half and half. Mode changes how they mix',undo);
}
/* arrow keys go to the nearest tile that way */
function stepTile(ts,i,key){
  if(!ts[i]) return 0; if(/Left|Right/.test(key)) return (i+(key==='ArrowRight'?1:-1)+ts.length)%ts.length;
  const c=ts.map(t=>{ const r=t.getBoundingClientRect(); return [r.left,r.top]; }), dir=key==='ArrowDown'?1:-1; let best=i, d=1e9;
  c.forEach(([x,y],j)=>{ const dy=(y-c[i][1])*dir; if(dy>4){ const s=dy*4+Math.abs(x-c[i][0]); if(s<d){ d=s; best=j; } } }); return best;
}
/* the nearest place at or below here where a new node covers nothing */
function clearSpot(x,y,but){ const hOf=n=>els[n.id]?els[n.id].h:230; let hit, i=0; while(i++<60&&(hit=G.nodes.find(n=>n!==but&&Math.abs(n.x-x)<NW+16&&y<n.y+hOf(n)+24&&y+230>n.y))) y=hit.y+hOf(hit)+30; return {x,y}; }
function sliderMenu(e,from,to){
  closePops(); const n=nodeOf(to), qs=NODES[n.type].params.filter(q=>q.t==='num'&&(!q.when||q.when(n.p)));
  pop.innerHTML=`<div class="menu"><div class="mh">What should it move?</div></div>`; const box=pop.firstChild;
  qs.forEach(q=>{ const b=document.createElement('button'); b.className='mi'; b.innerHTML=`<span>${q.l}</span><small>${hintOf(n.type,q)}</small>`; b.onclick=()=>{ closePops(); if(join(from,'out',to,'p:'+q.k)){ setSel([to]); wake(true); commit(); } }; box.append(b); });
  openPop(e.clientX,e.clientY,270,Math.min(430,50+qs.length*50));
}
/* from the panel: one click makes a signal and plugs it in */
function driveSlider(id,k){
  const n=nodeOf(id), q=spec(n.type,k), mine=G.nodes.filter(s=>NODES[s.type].sig);
  const s=addNode('signal',n.x-NW-74,n.y+(els[id]?els[id].h:230)+30+mine.length*14,{kind:q.cyc?'Ramp':'Wave'});
  join(s.id,'out',id,'p:'+k); syncPanel(); wake(true); commit(); toast(`${q.l} now moves by itself`,undo);
}

/* ── flows: yours, and starters to begin from ── */
function flowsMenu(){
  const f=$('flows'), open=f.classList.contains('on'); closePops(); if(open) return;
  saveNow(); const mine=Object.entries(FLOWS).sort((a,b)=>b[1].at-a[1].at);
  f.innerHTML='<div class="mh">Your flows</div><div class="tr mine"></div><div class="mh">Start from</div><div class="tr starts"></div>';
  const tile=(name,doc,say)=>{ const b=el('button','tile'), c=small(108,81); b.append(c,el('span','',name)); if(say) b.append(el('small','',say)); if(doc.show) drawSoon(()=>paintFlow(c,doc,.3)); return b; };
  mine.forEach(([id,x])=>{ const r=el('div','fr'+(id===curId?' on':'')), b=tile('',x), d=el('button','x','×'); b.querySelector('span').textContent=x.name; d.title='Delete'; d.setAttribute('aria-label','Delete this flow');
    b.onclick=()=>{ closePops(); if(id!==curId) openFlow(id); }; d.onclick=()=>dropFlow(id); r.append(b,d); f.querySelector('.mine').append(r); });
  Object.keys(STARTERS).forEach(k=>{ const b=tile(k,starterDoc(k),STARTERS[k].say); b.onclick=()=>{ closePops(); startFrom(k); }; f.querySelector('.starts').append(b); });
  f.classList.add('on'); $('nameBtn').setAttribute('aria-expanded','true');
}
function dropFlow(id){
  const x=FLOWS[id], was=curId; delete FLOWS[id]; closePops();
  if(id===curId){ curId=null; const n=Object.keys(FLOWS)[0]; n?openFlow(n):startFrom(Object.keys(STARTERS)[0]); }
  saveNow(); toast(`${x.name} deleted`,()=>{ FLOWS[id]=x; was===id?openFlow(id):saveNow(); });
}
function choosePicture(n){ const i=$('file'); i.onchange=async()=>{ const f=i.files[0]; i.value=''; if(f) usePicture(n,f); }; i.click(); }
async function usePicture(n,file){ const id=await keepPicture(file); if(!id) return; n.p.src=id; refreshNode(n.id); syncPanel(); wake(true); commit(); }
