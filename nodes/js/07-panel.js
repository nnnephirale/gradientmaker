/* ══════════════════════════════════════════════════════════════
   PANEL — the sidebar. The same section, built from a node's settings,
   serves both views: Nodes shows the selected node, Studio shows every
   node that makes the picture, last step first.
   ══════════════════════════════════════════════════════════════ */
const body=$('controls'), folds=new Map();        /* folds: which Studio sections were opened or closed by hand */
let view='nodes', live=[], tints=[];     /* live: rows whose value a signal is moving. tints: rows whose colours a picture may be giving */
const el=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
function edited(n,k){ paintSum(n); wake(); const s=NODES[n.type].params.some(q=>q.when); return s; }

function sliderRow(o){                     /* o: l,min,max,step,f,get,set,done, drive */
  const r=el('div','ctl'); r.tabIndex=0; r.setAttribute('role','slider'); r.setAttribute('aria-label',o.l); r.setAttribute('aria-valuemin',o.min); r.setAttribute('aria-valuemax',o.max);
  r.innerHTML=`<div class="fill"></div><div class="tick"></div><div class="lab"><span class="ctl-lab">${o.l}</span><span class="ctl-val"></span></div>`;
  const [fill,tick]=r.children, val=r.querySelector('.ctl-val');
  const paint=()=>{ const v=o.get(), t=clamp((v-o.min)/(o.max-o.min)); fill.style.width=t*100+'%'; tick.style.left=`clamp(8px,${(t*100).toFixed(2)}%,calc(100% - 8px))`; val.textContent=o.f(v); r.setAttribute('aria-valuenow',v); };
  const put=v=>{ v=Math.round(Math.round(clamp(v,o.min,o.max)/o.step)*o.step*1e6)/1e6; if(v!==o.get()){ o.set(v); paint(); } };
  const from=e=>{ const b=r.getBoundingClientRect(); return o.min+(e.clientX-b.left)/b.width*(o.max-o.min); };
  r.addEventListener('pointerdown',e=>{ if(e.button||e.target.closest('.drive,input')) return; r.setPointerCapture(e.pointerId); put(from(e)); const m=v=>put(from(v)); r.addEventListener('pointermove',m); const up=()=>{ r.removeEventListener('pointermove',m); commit(); }; r.addEventListener('pointerup',up,{once:true}); r.addEventListener('pointercancel',up,{once:true}); });
  r.addEventListener('keydown',e=>{ if(e.target!==r) return; const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]; if(d){ e.preventDefault(); e.stopPropagation(); put(o.get()+d*o.step*(e.shiftKey?10:1)); commit(); } else if(e.key==='Enter') type(); });
  /* double-click to type an exact value, in the same units the row shows */
  const type=()=>{ const i=el('input','typed'), a=parseFloat(o.f(o.max)), k=a?o.max/a:1; i.value=parseFloat(o.f(o.get())); r.append(i); i.select(); let shut=false;
    const end=ok=>{ if(shut) return; shut=true; const v=parseFloat(i.value); i.remove(); if(ok&&!isNaN(v)){ put(v*k); commit(); } }; i.onblur=()=>end(true); i.onkeydown=e=>{ e.stopPropagation(); if(e.key==='Enter') end(true); if(e.key==='Escape') end(false); }; };
  r.addEventListener('dblclick',e=>{ if(!e.target.closest('.drive')) type(); });
  if(o.drive){ const b=el('button','drive'); b.title='Make this move by itself'; b.setAttribute('aria-label',`Make ${o.l} move by itself`); b.onclick=e=>{ e.stopPropagation(); o.drive(); }; r.append(b); }
  if(o.at){ r.dataset.id=o.at; r.dataset.k=o.k; }        /* a signal's wire can be dropped here */
  paint(); return r;
}
/* a slider in a signal's hands: two ends to set, and a mark that shows where it is now */
function drivenRow(n,q){
  const m=n.mod[q.k], r=el('div','ctl driven'); r.dataset.id=n.id; r.dataset.k=q.k; r.innerHTML=`<div class="fill"></div><div class="tick a"></div><div class="tick b"></div><div class="now"></div><div class="lab"><span class="ctl-lab">${q.l}</span><span class="ctl-val"></span></div>`;
  const [fill,a,b,now]=r.children, val=r.querySelector('.ctl-val'), t=v=>clamp((v-q.min)/(q.max-q.min))*100, at=v=>`clamp(8px,${v.toFixed(2)}%,calc(100% - 8px))`;
  const paint=()=>{ const x=t(m.from),y=t(m.to); fill.style.left=Math.min(x,y)+'%'; fill.style.width=Math.abs(x-y)+'%'; a.style.left=at(x); b.style.left=at(y); val.textContent=q.f(m.from)+' → '+q.f(m.to); };
  r.addEventListener('pointerdown',e=>{ if(e.button||e.target.closest('.drive')) return; r.setPointerCapture(e.pointerId); const box=r.getBoundingClientRect(), pos=v=>clamp((v.clientX-box.left)/box.width)*100;
    const end=Math.abs(pos(e)-t(m.from))<Math.abs(pos(e)-t(m.to))?'from':'to';
    const put=v=>{ m[end]=Math.round(Math.round((q.min+pos(v)/100*(q.max-q.min))/q.step)*q.step*1e6)/1e6; paint(); wake(); }; put(e); r.addEventListener('pointermove',put);
    const up=()=>{ r.removeEventListener('pointermove',put); commit(); }; r.addEventListener('pointerup',up,{once:true}); r.addEventListener('pointercancel',up,{once:true}); });
  const x=el('button','drive on'); x.title='Stop this moving'; x.setAttribute('aria-label','Stop this moving'); x.onclick=()=>{ cut(wireInto(n.id,'p:'+q.k)); syncPanel(); commit(); }; r.append(x);
  live.push({now,n,k:q.k,at:v=>at(t(v))}); paint(); return r;
}
function segRow(opts,get,set,label){
  const s=el('div','seg'); s.setAttribute('role','group'); s.setAttribute('aria-label',label); s.append(el('i','thumb'));
  opts.forEach(v=>{ const b=el('button','',v); b.onclick=()=>{ set(v); paint(); }; s.append(b); });
  const paint=()=>{ const i=opts.indexOf(get()); s.style.setProperty('--n',opts.length); s.style.setProperty('--i',i); [...s.querySelectorAll('button')].forEach((b,j)=>b.setAttribute('aria-pressed',i===j)); };
  s.paint=paint; paint(); return s;
}
function swatch(get,set,label){
  const w=el('div','sw'), b=el('button','swb'); w.style.setProperty('--c',get()); w.title=label; b.setAttribute('aria-label',label); b.setAttribute('aria-expanded','false');
  b.onclick=()=>picking===b?closeColour():openColour(b,get,v=>{ w.style.setProperty('--c',v); set(v); },label); w.append(b); return w;
}
/* the first change by hand: what the picture gave becomes the node's own */
function takeOver(n){ const d=dressOf(n); if(!d) return; Object.assign(n.p,structuredClone(d)); n.p.own=true; tints.forEach(t=>{ if(t.n===n){ t.was='null'; if(t.seg) t.paint(); } }); }
function tinted(n,paint,seg){ tints.push({n,paint,seg,was:JSON.stringify(dressOf(n))}); }
/* whose colours: only asked when there is a picture to take them from */
function whoseRow(n){
  const A='From picture', s=segRow([A,'My own'],()=>n.p.own?'My own':A,v=>{ if(v===A) delete n.p.own; else takeOver(n); edited(n); syncPanel(); commit(); },'Where the colours come from'); tinted(n,s.paint,true); return s;
}
function colourRow(n,q){
  const r=el('div','colrow'), h=el('input','hex'); h.value=shown(n)[q.k].toUpperCase(); h.spellcheck=false; h.setAttribute('aria-label',q.l+' hex');
  const set=v=>{ takeOver(n); n.p[q.k]=v; h.value=v.toUpperCase(); edited(n); const d=els[n.id]&&els[n.id].el.querySelectorAll('.inkdot'); if(d&&d.length) NODES[n.type].ins.forEach((x,i)=>x.ink===q.k&&d[i].style.setProperty('--c',v)); };
  const s=swatch(()=>shown(n)[q.k],set,q.l); tinted(n,()=>{ const v=shown(n)[q.k]; h.value=v.toUpperCase(); s.style.setProperty('--c',v); });
  h.onchange=()=>{ const v=hex2rgb(h.value)?rgb2hex(hex2rgb(h.value)):shown(n)[q.k]; if(v.toUpperCase()===shown(n)[q.k].toUpperCase()){ h.value=v.toUpperCase(); return; } set(v); s.style.setProperty('--c',v); commit(); };
  r.append(s,el('span','',q.l),h);
  if(q.on){ const t=el('input','tick0'); t.type='checkbox'; t.checked=n.p[q.on]; t.title='Print this ink'; t.setAttribute('aria-label','Print '+q.l); t.onchange=()=>{ n.p[q.on]=t.checked; r.classList.toggle('no',!t.checked); refreshNode(n.id); commit(); }; r.classList.toggle('no',!t.checked); r.append(t); }
  return r;
}
function paletteRow(n,q){
  const box=el('div',q.bar?'pal bar2':'pal'), max=(typeof q.max==='function'?q.max(n.p):q.max)||CMAX, w=el('div'), top=el('div','lbl',q.l), [lo,hi]=q.ends||['Darkest parts','Lightest']; w.append(top,box); if(q.bar) w.append(el('div','ends',`<span>${lo}</span><span>${hi}</span>`));
  const now=()=>shown(n)[q.k], mine=()=>{ takeOver(n); return n.p[q.k]; }, done=()=>{ paint(); edited(n); commit(); };
  const ramp=()=>{ const c=now(); if(q.bar) box.style.setProperty('--g',`linear-gradient(90deg,${c.length>1?c:[c[0],c[0]]})`); };
  const paint=()=>{
    const c=now(); box.innerHTML=''; top.innerHTML=q.l; const extra=q.bar?top:box; ramp(); box.style.setProperty('--d',Math.min(28,Math.floor(276/c.length))+'px');
    c.forEach((_,i)=>{ const s=swatch(()=>now()[i],v=>{ mine()[i]=v; ramp(); edited(n); },'Colour '+(i+1));
      if(c.length>1){ const x=el('button','rm','×'); x.setAttribute('aria-label','Remove this colour'); x.onclick=e=>{ e.preventDefault(); e.stopPropagation(); mine().splice(i,1); done(); }; s.append(x); } box.append(s); });
    if(c.length<max){ const b=el('button','plus','+'); b.title='Add a colour'; b.setAttribute('aria-label','Add a colour'); b.onclick=()=>{ const c=mine(), l=hex2lch(c[c.length-1]); c.push(lch2hex(clamp(l.L+(l.L>.6?-.16:.16)),l.C,l.H+28).hex); done(); }; extra.append(b); }
    if(c.length>1){ const b=el('button','plus rev','⇄'); b.title='Reverse the order'; b.setAttribute('aria-label','Reverse the order'); b.onclick=()=>{ mine().reverse(); done(); }; extra.append(b); }
  }; paint(); tinted(n,paint); return w;
}
/* ready sets of colours, each shown on the picture that is plugged in. Kept from one
   drawing of the panel to the next, so they do not blink */
const setRows={};
function setsRow(n){
  const id=n.id, sets=NODES[n.type].sets(); let g=setRows[id];
  if(!g){ g=setRows[id]=el('div','sets'); g.setAttribute('role','group'); g.setAttribute('aria-label','Colour sets');
    sets.forEach((c,i)=>{ const b=el('button'), cv2=small(68,51); b.append(cv2); b.setAttribute('aria-label','Colour set '+(i+1)); g.append(b);
      b.onclick=()=>{ const m=nodeOf(id); m.p.c=c.slice(); m.p.own=true; edited(m); syncPanel(); commit(); };
      keepStill(cv2,()=>{ const m=nodeOf(id); if(!m) return; const w=wireInto(id,'in'), r=w&&!lacks(w.from)&&R[w.from]; if(r&&!r.t||w&&!lacks(w.from)&&!r) return false; paintPreview(cv2,m.type,{...settingsAt(m,head),c,own:true},[r?{tex:r.t.tex,inv:w.out==='inverse'}:sample(0)],r?G.w/G.h:SHAPE,head); }); }); }
  else g.querySelectorAll('canvas').forEach(c=>[...stills].some(s=>s.c===c)||delete setRows[id]);
  if(!setRows[id]) return setsRow(n);
  [...g.children].forEach((b,i)=>b.setAttribute('aria-pressed',sets[i].join().toUpperCase()===shown(n).c.join().toUpperCase())); return g;
}
/* a preset from the Studio brings its own words for a few settings */
function usePreset(n,pr){
  Object.assign(n.p,only(n.type,pr)); if('paper' in pr||'c' in pr) n.p.own=true;
  refreshNode(n.id); syncPanel(); commit();
}
/* Shuffle leaves alone whatever Motion is moving */
const keepDriven=(n,p)=>{ for(const k in n.mod) p[k]=n.p[k]; return p; };
/* a new style: Motion lets go of any slider the new one does not have */
function restyled(n,p){ n.p=p; G.wires.filter(w=>{ const q=w.to===n.id&&w.at.startsWith('p:')&&spec(n.type,w.at.slice(2)); return q&&q.when&&!q.when(p); }).forEach(cut); refreshNode(n.id); }
/* fold: the section can close (Studio). shut: whether it starts closed */
function section(n,fold,shut){
  if(folds.has(n.id)) shut=folds.get(n.id);
  const d=NODES[n.type], s=el('section','grp'+(fold&&shut?' closed':'')), h=el('div','grp-h');
  h.append(el(fold?'button':'span','gt',d.name));
  if(fold){ h.firstChild.append(el('small','gsum',sumOf(n))); h.firstChild.onclick=()=>{ folds.set(n.id,s.classList.toggle('closed')); h.querySelector('.gsum').textContent=sumOf(n); }; }
  const again=()=>{ n.p=keepDriven(n,d.shuffle(n.p)); edited(n); commit(); syncPanel(); };
  if('seed' in n.p&&!d.shuffle){ const b=el('button','ic',ICON.dice); b.title='A new arrangement'; b.setAttribute('aria-label','A new arrangement'); b.onclick=()=>{ n.p.seed=Math.floor(Math.random()*(spec(n.type,'seed').max+1)); edited(n); commit(); syncPanel(); }; h.append(b); }
  const b=el('button','ic',ICON.back); b.title='Back to how it started'; b.setAttribute('aria-label','Reset this node'); b.onclick=()=>{ const src=n.p.src; n.p={...defaultsOf(n.type,n.p),...(src?{src}:{})}; refreshNode(n.id); syncPanel(); commit(); toast(d.name+' reset',undo); }; h.append(b);
  s.append(h); const c=el('div','gb'), inner=el('div','gi'); c.append(inner); s.append(c);
  inner.append(el('p','say',d.say));
  if(d.shuffle){ const x=el('button','btn full','Shuffle'); x.title='A new one, in the same colours'; x.onclick=again; inner.append(x); }
  const whose=hueWire(n)&&whoseRow(n); if(whose&&n.type!=='burn') inner.append(whose);
  if(d.sets) inner.append(setsRow(n)); const pre=d.presets&&d.presets(n.p), presetsRow=()=>{ const w=el('div',d===NODES.burn?'chips plain':'chips'); for(const k in pre){ const x=el('button','chip',k); const cs=pre[k].c||[pre[k].i1,pre[k].i2,pre[k].i3]; x.style.setProperty('--g',`linear-gradient(90deg,${cs.join(',')})`); x.onclick=()=>usePreset(n,pre[k]); w.append(x); } inner.append(w); };
  if(pre&&!d.base) presetsRow();
  for(const q of d.params){
    if(q.hide||q.k==='seed'||(q.when&&!q.when(n.p))) continue;
    if(q.t==='num') inner.append(wireInto(n.id,'p:'+q.k)&&n.mod[q.k]?drivenRow(n,q):sliderRow({...q,at:d.sig?null:n.id,get:()=>n.p[q.k],set:v=>{ n.p[q.k]=v; edited(n); },drive:d.sig?null:()=>driveSlider(n.id,q.k)}));
    else if(q.t==='pick'){
      const set=v=>{ if(q.to) restyled(n,q.to(n.p,v)); else n.p[q.k]=v; edited(n); commit(); if(d.params.some(x=>x.when)) syncPanel(); };
      if(q.list){ const w=el('div','chips plain'); q.opts.forEach(v=>{ const x=el('button','chip',v); x.setAttribute('aria-pressed',n.p[q.k]===v); x.onclick=()=>{ set(v); w.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===x)); }; w.append(x); }); inner.append(w); }
      else inner.append(segRow(q.opts,()=>n.p[q.k],set,q.l));
    }
    else if(q.t==='tog'){ const l=el('label','check'); const i=el('input','tick0'); i.type='checkbox'; i.checked=n.p[q.k]; i.onchange=()=>{ n.p[q.k]=i.checked; edited(n); commit(); }; l.append(i,q.l); inner.append(l); }
    else if(q.t==='col') inner.append(colourRow(n,q));
    else if(q.t==='cols'){ if(whose&&n.type==='burn') inner.append(whose); inner.append(paletteRow(n,q)); }
    else if(q.t==='text'){ const i=el('input','field'); i.value=n.p[q.k]; i.maxLength=q.max; i.placeholder='Up to '+q.max+' letters'; i.spellcheck=false; i.autocapitalize='characters'; i.setAttribute('aria-label',q.l); i.oninput=()=>{ n.p[q.k]=i.value; edited(n); }; i.onchange=commit; inner.append(i); }
    else if(q.t==='pic'){ const b=el('button','btn full',n.p.src?'Replace picture':'Choose a picture'); b.onclick=()=>choosePicture(n); inner.append(b); }
    Object.assign(inner.lastElementChild.dataset,{pn:n.id,pk:q.k});       /* hovering it shows what it does */
    if(d.base&&q.k==='style') presetsRow();                               /* each style has its own presets */
  }
  return s;
}
const SIZES={'1:1':[1080,1080],'4:5':[1080,1350],'9:16':[1080,1920],'3:2':[1620,1080],'16:9':[1920,1080]};
function docSection(){
  const s=el('section','grp'); s.append(el('div','grp-h','<span class="gt">Picture</span>')); const g=el('div','gi'); s.append(g);
  const nm=el('input','field'); nm.value=G.name; nm.placeholder='Untitled'; nm.maxLength=60; nm.setAttribute('aria-label','Name'); nm.oninput=()=>{ G.name=nm.value||'Untitled'; syncDoc(); }; nm.onchange=commit; g.append(nm);
  const now=()=>Object.keys(SIZES).find(k=>Math.abs(SIZES[k][0]/SIZES[k][1]-G.w/G.h)<.002);
  const size=(w,h)=>{ G.w=w; G.h=h; G.nodes.forEach(buildNode); drawWires(); fitPic(); wake(true); syncPanel(); commit(); };
  g.append(segRow(Object.keys(SIZES),now,v=>size(...SIZES[v]),'Shape'));
  const r=el('div','wh'); [['w','Width'],['h','Height']].forEach(([k,l])=>{ const w=el('label','', `<span>${l}</span>`), i=el('input','hex'); i.value=G[k]; i.inputMode='numeric'; i.onchange=()=>{ const v=clamp(Math.round(+i.value)||G[k],64,Math.min(4096,MAXTEX)); size(k==='w'?v:G.w,k==='h'?v:G.h); }; w.append(i); r.append(w); }); g.append(r);
  g.append(sliderRow({l:'Loop',min:1,max:30,step:.5,f:v=>v+' s',get:()=>G.loop,set:v=>{ G.loop=v; wake(); }}));
  return s;
}
function syncPanel(){
  closePeek(); closeColour(true);
  const y=body.scrollTop, was=body.dataset.for; live=[]; tints=[]; body.innerHTML='';
  let tag=view;
  if(view==='studio'){
    const ids=chainOf(G.show).reverse(); body.append(docSection()); ids.forEach((i,j)=>body.append(section(nodeOf(i),true,ids.length>4&&j>1)));
  }else if(sel.size===1){ const id=[...sel][0]; tag=id; body.append(section(nodeOf(id),false)); }
  else if(sel.size>1){ const s=el('section','grp'); s.append(el('div','grp-h',`<span class="gt">${sel.size} nodes</span>`)); const g=el('div','gi two'); [['Duplicate',()=>{ copySel(); paste(); }],['Remove',()=>removeNodes([...sel])]].forEach(([l,f])=>{ const b=el('button','btn full',l); b.onclick=f; g.append(b); }); s.append(g); body.append(s); }
  else{ body.append(docSection()); body.append(el('p','hint',G.nodes.length?'Choose a node to change it, and rest on any setting to see what it does.':'Pick a start on the board. Each step you add after it changes the picture.')); }
  body.dataset.for=tag; body.scrollTop=was===tag?y:0; paintLive();
}
/* a picture upstream changed, and the colours it gives with it */
function paintTints(){
  for(const t of tints){ const d=JSON.stringify(dressOf(t.n)); if(d!==t.was){ t.was=d; t.paint(); } }
  for(const n of G.nodes) if(n.type==='layers'&&els[n.id]){ const p=shown(n), e=els[n.id], k=[p.i1,p.i2,p.i3,p.i4].join(); if(e.inks!==k){ e.inks=k; e.el.querySelectorAll('.inkdot').forEach((d,i)=>d.style.setProperty('--c',p['i'+(i+1)])); } }
}
function paintLive(){ paintTints(); for(const l of live){ const m=l.n.mod[l.k], w=wireInto(l.n.id,'p:'+l.k), s=w&&nodeOf(w.from); if(m&&s) l.now.style.left=l.at(m.from+(m.to-m.from)*signalAt(s.p,head)); } }
function syncDoc(){ $('nameBtn').firstElementChild.textContent=G.name; document.title=G.name+' · Gradient Nodes'; syncSave(); }
function syncSave(){ $('save').disabled=$('video').disabled=!G.show||lacks(G.show); }
