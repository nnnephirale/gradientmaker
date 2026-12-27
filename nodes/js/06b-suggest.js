/* ══════════════════════════════════════════════════════════════
   SUGGESTIONS — faint nodes waiting where the next one would go. On an
   empty board, the ways to start; at the end of a chain, two or three
   steps shown on the picture so far. A click makes one real. The button
   in the bottom bar turns them off. Also the + on a wire.
   ══════════════════════════════════════════════════════════════ */
const HINTKEY='gs-nodes-suggest', GW=132, GH=134, STARTS=['gradient','symbol','pattern','waves','image'];
let suggest=true; try{ suggest=localStorage.getItem(HINTKEY)!=='off'; }catch(e){}
/* what tends to look good after each node. 'node:Look' asks for one of its looks */
const NEXT={
  pattern:['ripple','bars','warp'], waves:['blur','mirror:Kaleido'], gradient:['mirror:Kaleido','symbol','bars'], image:['burn','colour','screen'],
  ripple:['adjust:Bands','mirror:Kaleido','bars'], warp:['bars','mirror:Kaleido'], mirror:['blur','ripple','warp'], bars:['mirror:Kaleido','warp','ripple'], mix:['adjust:Bands','blur','mirror:Kaleido'],
  adjust:['blur','ripple','mirror:Kaleido'], blur:['mirror:Kaleido','ripple'], colour:['grain','mirror:Kaleido','bars'], screen:['layers','colour'], grain:[], layers:[],
  symbol:['tile','warp'], tile:['warp','mirror:Kaleido'], sticker:[], burn:[]
};
const lookOf=s=>{ const [t,l]=s.split(':'), i=l?LOOKS[t].findIndex(x=>x.l===l):null; return {t,i,p:i==null?{}:LOOKS[t][i].p}; };
/* does the picture have colour yet, or is it still grey? */
function hasColour(id){ const n=nodeOf(id); if(!n) return false; if(['gradient','colour','layers','symbol','sticker'].includes(n.type)) return true; if(n.type==='image') return !n.p.grey; if(n.type==='screen') return false;
  return mains(n.type).some(q=>{ const w=wireInto(id,q.k); return w&&hasColour(w.from); }); }
/* to: the node after it, when the step goes in the middle */
function nextFor(id,to){
  const n=nodeOf(id); if(!n||!NEXT[n.type]||!NEXT[n.type].length) return []; const used=[...chainOf(id),...(to?after(to):[])].map(i=>nodeOf(i).type), l=NEXT[n.type];
  const list=hasColour(id)?[...l,'grain']:l.includes('colour')?l:['colour',...l];
  return [...new Set(list)].filter(s=>!used.includes(s.split(':')[0])).slice(0,3).map(lookOf);
}
/* a node and everything it leads to */
function after(id,got=new Set()){ if(!got.has(id)){ got.add(id); G.wires.forEach(w=>w.from===id&&after(w.to,got)); } return got; }
/* the loose end to suggest from: the selected node if it is one, or the picture on show */
function looseEnd(){
  const open=id=>{ const n=nodeOf(id); return n&&!NODES[n.type].sig&&!lacks(id)&&!G.wires.some(w=>w.from===id); };
  const one=sel.size===1&&[...sel][0]; return one&&open(one)?one:open(G.show)?G.show:null;
}
let ghosts=[], ghostKey='', ghostOn=null;
function clearGhosts(){ if(ghostOn){ every=null; ghostOn=null; } ghosts.forEach(g=>g.el.remove()); ghosts=[]; ghostKey=''; }
/* called whenever the wires are drawn, so they follow whatever moves */
function syncGhosts(){
  const empty=!G.nodes.length, id=suggest&&!empty&&!pull?looseEnd():null, list=!suggest?[]:empty?STARTS.map(t=>lookOf(t)):id?nextFor(id):pull?ghosts.map(g=>g.s):[];
  if(!list.length) return clearGhosts();
  const across=innerWidth<=760?2:room().w>1010?5:3, key=[empty?'start'+across:id||'',...list.map(s=>s.t+s.i)].join('|');
  if(pull) return; if(key!==ghostKey){ clearGhosts(); ghostKey=key; ghosts=list.map((s,i)=>makeGhost(s,id,i)); }
  if(empty){ const c=across, w=176, h=186, N=ghosts.length; ghosts.forEach((g,i)=>{ const r=Math.floor(i/c), n=Math.min(c,N-r*c); put(g,(i%c-n/2)*(w+16)+8,(r-Math.ceil(N/c)/2)*(h+16),w,h); }); return; }
  /* beside the end of the chain, moved up or down if something is in the way */
  const n=nodeOf(id), x=n.x+NW+74, H=ghosts.length*(GH+12)-12, y0=portAt(id,'out:'+NODES[n.type].outs[0].k).y-H/2, hits=y=>G.nodes.some(m=>m.x<x+GW+12&&m.x+NW+12>x&&m.y<y+H+12&&m.y+(els[m.id]?els[m.id].h:230)+12>y);
  let y=y0; for(let k=1;hits(y)&&k<40;k++) y=y0+Math.ceil(k/2)*50*(k%2?1:-1);
  ghosts.forEach((g,i)=>put(g,x,y+i*(GH+12),GW,GH));
}
function put(g,x,y,w,h){ Object.assign(g,{x,y,w,h}); g.el.style.transform=`translate(${x}px,${y}px)`; g.el.style.width=w+'px'; }
function makeGhost(s,id,i){
  const d=NODES[s.t], start=!id, w=start?164:120, h=start?123:90, b=el('button','ghost'+(start?' start':'')), c=small(w,h), c2=start&&LOOKS[s.t]?small(w,h):null;
  b.style.setProperty('--n',i); b.append(c,el('span','',d.name)); if(start) b.append(el('small','',d.start)); b.title=start?'Start with this':d.say; b.setAttribute('aria-label',(start?'Start with ':'Add ')+d.name);
  const paint=(cv2,look,u)=>{ const r=id&&R[id]; if(id&&!(r&&r.t)) return false; paintPreview(cv2,s.t,{...defaultsOf(s.t,look),...look},id?[{tex:r.t.tex,inv:false,id}]:[],id?G.w/G.h:SHAPE,u); };
  keepStill(c,()=>ghostOn===b||paint(c,s.i==null&&LOOKS[s.t]&&start?LOOKS[s.t][0].p:s.p,head));
  /* still until pointed at. A way to start also goes through its looks, and gives the one showing */
  b.onpointerenter=e=>{ if(e.pointerType==='touch'||pull) return; ghostOn=b; if(c2) startLooks(s.t); every={head:-1,always:!!c2,f:u=>c2?paintLooks(c,c2,s.t,(a,l)=>paint(a,l,u)):paint(c,s.p,u)}; };
  b.onpointerleave=()=>{ if(ghostOn!==b) return; ghostOn=null; every=null; if(c2){ delete clocks[s.t]; repaintStills(); } };
  b.onclick=()=>{ const look=c2?LOOKS[s.t][clocks[s.t]?showing(s.t):0].p:s.p, at={x:b_.x,y:b_.y}; delete clocks[s.t]; start?addStart(s.t,look,at):addStep(id,s.t,look); };
  world.append(b); const b_={el:b,s}; return b_;
}
function addStart(t,look,at){ const n=addNode(t,at.x,at.y,structuredClone(look)); setSel([n.id]); wake(true); commit(); showNext(true); if(t==='image') choosePicture(n); }
function addStep(id,t,look){ const s=nodeOf(id), n=addNode(t,s.x+NW+74,s.y,structuredClone(look)); slotIn(s,n); G.show=n.id; setSel([n.id]); wake(true); commit(); showNext(); }
const ghostWires=()=>ghostKey&&!ghostKey.startsWith('start')&&!pull?ghosts.map(g=>`<path class="wire ghostw" d="${curve(portAt(ghostKey.split('|')[0],'out:'+NODES[nodeOf(ghostKey.split('|')[0]).type].outs[0].k),{x:g.x,y:g.y+51})}"/>`).join(''):'';
/* slide the board so the end of the chain and what is suggested after it can be seen */
function showNext(first){
  const id=sel.size===1?[...sel][0]:looseEnd(), n=nodeOf(id); if(!n||view!=='nodes') return;
  const {w,h}=room(), phone=innerWidth<=760, T=phone?112:78, B=phone?14:72, box=[[n.x,n.y,NW,els[id].h],...ghosts.map(g=>[g.x,g.y,g.w,g.h])];
  const x0=Math.min(...box.map(b=>b[0])), y0=Math.min(...box.map(b=>b[1])), x1=Math.max(...box.map(b=>b[0]+b[2])), y1=Math.max(...box.map(b=>b[1]+b[3]));
  const z=Math.min(V.z,Math.max(.4,Math.min((w-36)/(x1-x0),(h-T-B)/(y1-y0)))), c=first?{x:(w-(x1-x0)*z)/2-x0*z,y:(h+T-B-(y1-y0)*z)/2-y0*z}:{x:V.x+(z-V.z)*0,y:V.y};
  const inside=(v,a,b,lo,hi)=>{ if(b*z+v>hi) v=hi-b*z; if(a*z+v<lo) v=lo-a*z; return v; };
  const x=inside(c.x,x0,x1,18,w-22), y=inside(c.y,y0,y1,T,h-B); if(x!==V.x||y!==V.y||z!==V.z) moveView({x,y,z});
}
function setSuggest(on){ suggest=on; try{ localStorage.setItem(HINTKEY,on?'on':'off'); }catch(e){} syncSuggest(); drawWires(); if(on) showNext(); toast(on?'Suggestions on':'Suggestions off. Pull a wire from a node to see what fits'); }
function syncSuggest(){ const b=$('suggest'); b.setAttribute('aria-pressed',suggest); b.title=suggest?'Hide suggestions':'Show suggestions'; }

/* ── the + that puts a step into a wire ── */
const plus=el('button','wplus','+'); plus.title='Put a step in here'; plus.setAttribute('aria-label','Put a step in here'); world.append(plus); let plusWire=null, plusT=0;
function placePlus(w){ const a=portAt(w.from,'out:'+w.out), b=portAt(w.to,'in:'+w.at); plus.style.left=(a.x+b.x)/2+'px'; plus.style.top=(a.y+b.y)/2+'px'; }
const hidePlus=()=>{ clearTimeout(plusT); plusT=setTimeout(()=>{ plusWire=null; plus.classList.remove('on'); },220); };
wiresEl.addEventListener('pointerover',e=>{ if(!e.target.classList.contains('hit')||e.buttons||e.pointerType==='touch') return; const w=G.wires[+e.target.dataset.i]; if(!w||w.at.startsWith('p:')) return; clearTimeout(plusT); plusWire=w; placePlus(w); plus.classList.add('on'); });
wiresEl.addEventListener('pointerout',hidePlus); plus.onpointerenter=()=>clearTimeout(plusT); plus.onpointerleave=hidePlus;
plus.onclick=e=>{ const w=plusWire; plus.classList.remove('on'); if(w&&G.wires.includes(w)) addMenu(e.clientX||innerWidth/3,(e.clientY||innerHeight/3)+16,{wire:w}); };
