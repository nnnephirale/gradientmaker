/* ══════════════════════════════════════════════════════════════
   FLOW — the document. Both views (Nodes and Studio) edit this one
   object, so going from one to the other changes nothing in it.
   wire.to is a node; wire.at is one of its inputs, or 'p:' + a setting
   when a signal drives that setting between mod.from and mod.to.
   ══════════════════════════════════════════════════════════════ */
const STORE='gs-nodes', blank=()=>({name:'Untitled',w:1080,h:1350,loop:8,nodes:[],wires:[],show:null,view:null});
let G=blank(), curId=null, FLOWS={};
const sel=new Set();
const nodeOf=id=>G.nodes.find(n=>n.id===id);
const spec=(type,k)=>NODES[type].params.find(q=>q.k===k);
const newId=()=>{ let i; do i='n'+Math.random().toString(36).slice(2,7); while(nodeOf(i)); return i; };
const wireInto=(id,at)=>G.wires.find(w=>w.to===id&&w.at===at);
/* everything that feeds a node, itself included, sources first */
function chainOf(id,seen=new Set(),out=[]){
  if(!id||seen.has(id)||!nodeOf(id)) return out;
  seen.add(id); G.wires.filter(w=>w.to===id).forEach(w=>chainOf(w.from,seen,out)); out.push(id); return out;
}
/* has nothing to work on: no picture reaches it */
const mains=type=>NODES[type].ins.filter(q=>q.k!=='map'&&q.k!=='mask'&&!q.free);
function lacks(id){ const n=nodeOf(id); if(!n||NODES[n.type].sig) return false; if(n.type==='image') return !n.p.src; const m=mains(n.type); return m.length>0&&!m.some(q=>{ const w=wireInto(id,q.k); return w&&!lacks(w.from); }); }
const wouldLoop=(from,to)=>chainOf(from).includes(to);

/* ── undo. One snapshot per finished action; the view is not part of it ── */
const snap=()=>{ const {view,...r}=G; return JSON.stringify(r); };
let lastSnap='', undos=[], redos=[], saveT=0;
function commit(){
  const s=snap(); if(s===lastSnap) return; repaintStills();
  undos.push(lastSnap); if(undos.length>120) undos.shift(); redos=[]; lastSnap=s; syncUndo(); saveSoon();
}
function restore(s){ $('toast').classList.remove('on'); const v=G.view; G={...JSON.parse(s),view:v}; lastSnap=s; [...sel].forEach(i=>nodeOf(i)||sel.delete(i)); rebuildAll(); repaintStills(); syncUndo(); saveSoon(); }
function undo(){ if(!undos.length) return; redos.push(lastSnap); restore(undos.pop()); }
function redo(){ if(!redos.length) return; undos.push(lastSnap); restore(redos.pop()); }
function syncUndo(){ $('undo').disabled=!undos.length; $('redo').disabled=!redos.length; }

/* ── keeping flows in this browser ── */
function saveSoon(){ clearTimeout(saveT); saveT=setTimeout(saveNow,350); }
let warned=false;
function saveNow(){
  if(!curId) return;
  FLOWS[curId]={...G,at:Date.now()};
  const used=new Set(); for(const f of Object.values(FLOWS)) f.nodes.forEach(n=>n.p.src&&used.add(n.p.src));
  try{ localStorage.setItem(STORE,JSON.stringify({cur:curId,flows:FLOWS,pics:Object.fromEntries([...used].filter(i=>PICS[i]).map(i=>[i,PICS[i]]))})); warned=false; }
  catch(e){ if(!warned) toast('This browser has no room left to save. Delete a flow with pictures in it'); warned=true; }
}
function loadStore(){
  let s=null; try{ s=JSON.parse(localStorage.getItem(STORE)); }catch(e){}
  if(!s||!s.flows) return false;
  Object.assign(PICS,s.pics); FLOWS=s.flows;
  for(const f of Object.values(FLOWS)) tidyDoc(f);
  const id=FLOWS[s.cur]?s.cur:Object.keys(FLOWS)[0]; if(!id) return false;
  openFlow(id); return true;
}
/* Soft, Flow, Sky and Thermal were nodes of their own before they became styles of Gradient */
const WERE={soft:'Soft',flow:'Flow',sky:'Sky',heat:'Thermal'};
/* a flow saved by an older version gains whatever settings its nodes have since been given */
function tidyDoc(f){
  f.nodes.forEach(n=>{ if(WERE[n.type]){ n.p={...n.p,style:WERE[n.type]}; if(n.p.direction!=null) n.p.direction=wrapDeg(n.p.direction); n.type='gradient'; } });
  f.nodes=f.nodes.filter(n=>NODES[n.type]); f.nodes.forEach(n=>{ n.p={...defaultsOf(n.type,n.p),...n.p}; n.mod=n.mod||{}; });
  const has=id=>f.nodes.find(n=>n.id===id);
  f.wires=f.wires.filter(w=>{ const t=has(w.to); return has(w.from)&&t&&(w.at.startsWith('p:')?spec(t.type,w.at.slice(2)):NODES[t.type].ins.some(q=>q.k===w.at)); });
  return f;
}
function openFlow(id){
  if(curId&&curId!==id) saveNow();
  curId=id; const {at,...f}=FLOWS[id]; G={...blank(),...structuredClone(f)};
  sel.clear(); undos=[]; redos=[]; lastSnap=snap(); syncUndo(); rebuildAll();
  if(G.view){ applyView(); showNext(); } else fitView(true); saveSoon();
}
function addFlow(f){ const id='f'+Date.now().toString(36)+Math.floor(Math.random()*999); FLOWS[id]={...f,at:Date.now()}; openFlow(id); return id; }

/* ── editing ── */
function addNode(type,x,y,p){
  const n={id:newId(),type,x:Math.round(x),y:Math.round(y),p:{...defaultsOf(type,p),...p},mod:{}};
  if('seed' in n.p&&!(p&&'seed' in p)) n.p.seed=Math.floor(Math.random()*(spec(type,'seed').max+1));
  G.nodes.push(n); buildNode(n); if(!G.show&&!NODES[type].sig) G.show=n.id; return n;
}
/* join two sockets. Returns false when it cannot be: wrong kind, or it would go in a circle */
function join(from,out,to,at){
  if(from===to||wouldLoop(from,to)) return toast('That would run in a circle'),false;
  const sig=!!NODES[nodeOf(from).type].sig, p=at.startsWith('p:');
  if(sig!==p) return toast(sig?'Motion plugs into a slider, not a picture':'Only Motion can move a slider'),false;
  G.wires=G.wires.filter(w=>!(w.to===to&&w.at===at)); G.wires.push({from,out,to,at});
  if(p){ const n=nodeOf(to),k=at.slice(2),q=spec(n.type,k);
    if(!n.mod[k]) n.mod[k]=q.cyc?{from:q.min,to:q.max}:swing(q,n.p[k]); }
  if(at==='pal') delete nodeOf(to).p.own;            /* asked for by hand: the picture has its say again */
  refreshNode(to); return true;
}
/* a signal swings a slider from where it stands to a third of its range further on */
function swing(q,v){ const r=(q.max-q.min)/3; return {from:v,to:v+r<=q.max?v+r:Math.max(q.min,v-r)}; }
function cut(w){ G.wires=G.wires.filter(x=>x!==w); if(w.at.startsWith('p:')) delete nodeOf(w.to).mod[w.at.slice(2)]; refreshNode(w.to); }
function removeNodes(ids){
  const gone=new Set(ids); if(!gone.size) return;
  /* close the gap: what fed the removed node now feeds what came after it */
  for(const id of gone){
    const n=nodeOf(id), main=NODES[n.type].ins[0]; if(!n||NODES[n.type].sig) { G.wires.filter(w=>w.from===id).forEach(cut); continue; }
    const src=main&&wireInto(id,main.k);
    G.wires.filter(w=>w.from===id).forEach(w=>{ if(src){ w.from=src.from; w.out=src.out; } });
    if(G.show===id) G.show=src?src.from:null;
    G.wires=G.wires.filter(w=>w.to!==id);
  }
  G.nodes=G.nodes.filter(n=>!gone.has(n.id)); G.wires=G.wires.filter(w=>!gone.has(w.from)&&!gone.has(w.to));
  if(!nodeOf(G.show)) G.show=(G.nodes.filter(n=>!NODES[n.type].sig).pop()||{}).id||null;
  gone.forEach(i=>sel.delete(i)); rebuildAll(); commit();
  toast(gone.size>1?gone.size+' nodes removed':'Node removed',undo);
}
let clip=null;
function copySel(){ if(!sel.size) return; clip={nodes:structuredClone(G.nodes.filter(n=>sel.has(n.id))),wires:structuredClone(G.wires.filter(w=>sel.has(w.to)))}; toast(clip.nodes.length>1?clip.nodes.length+' nodes copied':'Node copied'); }
/* a pasted node keeps the wires that fed it, so a copy works at once */
function paste(at){
  if(!clip) return; const m={}; sel.clear();
  const x0=Math.min(...clip.nodes.map(n=>n.x)), y0=Math.min(...clip.nodes.map(n=>n.y)), h=Math.max(...clip.nodes.map(n=>n.y))-y0+280;
  for(const o of clip.nodes){ const n=structuredClone(o); m[o.id]=n.id=newId(); n.x=at?at.x+o.x-x0:o.x; n.y=at?at.y+o.y-y0:o.y+h; G.nodes.push(n); sel.add(n.id); }
  for(const w of clip.wires){ const from=m[w.from]||(nodeOf(w.from)&&w.from); if(from) G.wires.push({...w,from,to:m[w.to]}); else if(w.at.startsWith('p:')) delete nodeOf(m[w.to]).mod[w.at.slice(2)]; }
  rebuildAll(); commit();
}

/* ══ working out the picture ══════════════════════════════════ */
const R={};                              /* what each node has painted: {t,key,ver} */
let verN=1;
let bareOf=null;                         /* while a see-through picture is worked out: whose background to swap, and for what */
function settingsAt(n,u){
  let p=n.p, own=false;
  for(const w of G.wires) if(w.to===n.id&&w.at.startsWith('p:')){
    const k=w.at.slice(2), m=n.mod[k], s=nodeOf(w.from); if(!m||!s) continue;
    if(!own){ p={...p}; own=true; } p[k]=m.from+(m.to-m.from)*signalAt(s.p,u);
  }
  const d=dressOf(n); if(d) p={...p,...d,own:true};
  return bareOf&&bareOf.id===n.id?{...p,paper:bareOf.c}:p;
}
/* paint the nodes in ids (sources first). store: where results are kept */
function runNodes(ids,w,h,u,store,after){
  let painted=0;
  for(const id of ids){
    const n=nodeOf(id), d=NODES[n.type]; if(d.sig) continue;
    const p=settingsAt(n,u), ins=d.ins.map(q=>{ const c=wireInto(id,q.k), s=c&&store[c.from]; return s&&s.t?{tex:s.t.tex,inv:c.out==='inverse',ver:d.ins.find(x=>x.k===q.k).k==='pal'?0:s.ver,cut:cuts(c.from)}:null; });
    const pic=p.src?(picTex(p.src)?1:0):0;
    const key=JSON.stringify([n.type,p,w,h,pic,G.loop,d.timed&&d.timed(p)?u:0,ins.map(i=>i&&[i.ver,i.inv])]);
    const r=store[id]=store[id]||{};
    if(r.key!==key||!r.t||r.t.w!==w||r.t.h!==h){
      if(!r.t||r.t.w!==w||r.t.h!==h){ freeTarget(r.t); r.t=takeTarget(w,h); }
      paintNode(n.type,n,p,ins,r.t,u,G.loop); r.key=key; r.ver=verN++; painted++;
    }
    if(after) after(id);
  }
  return painted;
}
function dropGone(){ for(const id in R) if(!nodeOf(id)){ giveTarget(R[id].t); delete R[id]; } }
