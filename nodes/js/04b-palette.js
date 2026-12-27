/* ══════════════════════════════════════════════════════════════
   PALETTE — colours read out of a picture. A node with a Colours socket
   (Recolour, Ink print, Symbol, Burn) takes its colours from whatever is
   plugged in there, and Burn takes them from its own picture otherwise.
   n.p.own: the colours were changed by hand, so the picture has no say.
   They are read from the picture's settings, not from the frame that is
   showing, so they hold still while it moves and a saved file matches.
   ══════════════════════════════════════════════════════════════ */
const lchOf=c=>hex2lch(c), lchHex=(L,C,H)=>lch2hex(clamp(L),Math.max(0,C),((H%360)+360)%360).hex;
/* the main colours in a list of pixels, light to dark. From Fuzzy Burn: the same pixels always give the same colours */
function mainColours(px){
  const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2], far=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2, K=6;
  let seed=7; const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const mid=[px[Math.floor(rnd()*px.length)].slice()], near=px.map(p=>far(p,mid[0]));
  while(mid.length<K){ const all=near.reduce((a,b)=>a+b,0)||1; let r=rnd()*all, i=0; while((r-=near[i])>0&&i<px.length-1) i++; const c=px[i].slice(); mid.push(c); px.forEach((p,j)=>near[j]=Math.min(near[j],far(p,c))); }
  let count=[];
  for(let it=0;it<12;it++){
    const sum=mid.map(()=>[0,0,0]); count=mid.map(()=>0);
    for(const p of px){ let b=0,bd=1/0; for(let j=0;j<K;j++){ const d=far(p,mid[j]); if(d<bd){ bd=d; b=j; } } for(let k=0;k<3;k++) sum[b][k]+=p[k]; count[b]++; }
    mid.forEach((c,j)=>{ if(count[j]) for(let k=0;k<3;k++) c[k]=sum[j][k]/count[j]; });
  }
  const kept=[]; mid.map((c,j)=>({c,n:count[j]})).filter(o=>o.n>px.length*.02).sort((a,b)=>b.n-a.n).forEach(o=>{ if(!kept.some(k=>far(k,o.c)<22*22)) kept.push(o.c); });
  kept.sort((a,b)=>lum(b)-lum(a)); if(kept.length===1) kept.push(kept[0].map(v=>v*.4));
  /* a picture with little contrast: push the ends apart so they still read */
  const z=kept.length-1; if(lum(kept[0])-lum(kept[z])<90){ kept[z]=kept[z].map(v=>v*.55); kept[0]=kept[0].map(v=>v+(255-v)*.35); }
  return kept.map(rgb255);
}
const rgb255=c=>'#'+c.map(v=>Math.round(clamp(v/255)*255).toString(16).padStart(2,'0')).join('');
/* a texture's pixels, very small */
const TINY=96; let tiny=null;
function tinyPixels(tex,inv,out=[],step=1){
  if(!tiny){ tiny={tex:gl.createTexture(),fbo:gl.createFramebuffer()}; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tiny.tex); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,TINY,TINY); gl.bindFramebuffer(gl.FRAMEBUFFER,tiny.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tiny.tex,0); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,tiny.fbo); blit(tex,0,0,TINY,TINY,inv); const d=new Uint8Array(TINY*TINY*4); gl.readPixels(0,0,TINY,TINY,gl.RGBA,gl.UNSIGNED_BYTE,d);
  for(let i=0;i<d.length;i+=4*step) out.push([d[i],d[i+1],d[i+2]]); return out;
}
const readings=new Map();
const remember=(key,f)=>{ let c=readings.get(key); if(!c){ c=f(); readings.set(key,c); if(readings.size>80) readings.delete(readings.keys().next().value); } return c; };
/* the colours of a node's picture. Something that moves is read at three moments of the loop */
function coloursOf(id,inv){
  const ids=chainOf(id), ns=ids.map(nodeOf);
  const key=JSON.stringify([!!inv,Math.round(G.w/G.h*100),ns.map(n=>[n.id,n.type,n.p,n.mod,n.p.src?!!picTex(n.p.src):0]),G.wires.filter(w=>ids.includes(w.to)).map(w=>[w.from,w.out,w.to,w.at])]);
  return remember(key,()=>{
    const k=192/Math.max(G.w,G.h), w=Math.max(2,Math.round(G.w*k)), h=Math.max(2,Math.round(G.h*k)), store={}, px=[], moving=ns.some(n=>Object.keys(n.mod||{}).length||NODES[n.type].timed&&NODES[n.type].timed(n.p));
    try{ for(const u of moving?[0,1/3,2/3]:[0]){ runNodes(ids,w,h,u,store); tinyPixels(store[id].t.tex,inv,px,moving?3:1); } } finally{ for(const i in store) giveTarget(store[i].t); }
    return mainColours(px);
  });
}
/* the wire a node takes its colours from, if any */
function hueWire(n){ if(!NODES[n.type].dress||!n.id) return null; const w=wireInto(n.id,'pal')||n.type==='burn'&&wireInto(n.id,'in'); return w&&!lacks(w.from)?w:null; }
/* the settings a node's picture gives it, or null when its colours are its own */
function dressOf(n){ if(!NODES[n.type].dress||n.p.own) return null; const w=hueWire(n); return w?NODES[n.type].dress(coloursOf(w.from,w.out==='inverse')):null; }
const shown=n=>({...n.p,...dressOf(n)});
/* the same for a preview, which is given pictures and not wires */
function dressPreview(type,p,ins){
  const s=type==='burn'&&!p.own&&ins[0]; if(!s) return p;
  const c=s.id&&nodeOf(s.id)&&!lacks(s.id)?coloursOf(s.id,s.inv):s.key?remember(s.key,()=>mainColours(tinyPixels(s.tex,s.inv))):null; return c?{...p,...NODES.burn.dress(c)}:p;
}

/* ── what each node does with them. c runs light to dark ── */
/* its deepest real colour, lifted to a mid tone, is what the picture burns into. A grey picture stays on grey */
NODES.burn.dress=c=>{ const l=c.map(lchOf), g=l.findLast(x=>x.C>.045)||l[l.length-1]; return {c,paper:lchHex(.6,Math.min(g.C*1.1,.12),g.H)}; };
NODES.colour.dress=c=>({c:[...c].reverse()});
/* one deep ground, a quiet fill and the liveliest colour as the outline */
NODES.symbol.dress=c=>{
  const l=c.map(lchOf), live=l.reduce((a,b)=>b.C>a.C?b:a), rest=l.filter(x=>x!==live), g=rest[rest.length-1]||live, f=rest.length>1?rest[0]:{L:.8,C:.02,H:live.H};
  const paper={L:Math.min(g.L,.36),C:Math.min(g.C,.08),H:g.H}, line={L:clamp(live.L,.68,.9),C:Math.max(live.C,.1),H:live.H}, fill={L:clamp(f.L,.68,.86),C:Math.min(f.C,.05),H:f.H};
  return {cf:lchHex(fill.L,fill.C,fill.H),cg:lchHex(paper.L*.62,paper.C*.8,paper.H),ce:lchHex(line.L,line.C,line.H),paper:lchHex(paper.L,paper.C,paper.H)};
};
/* the lightest colour tints the paper, the darkest is the last ink, the liveliest go between */
NODES.layers.dress=c=>{
  const l=c.map(lchOf), top=l[0], key=l[l.length-1], mid=l.slice(1,-1).sort((a,b)=>b.C-a.C).slice(0,3);
  for(let i=1;mid.length<3;i++){ const s=mid[0]||key; mid.push({L:clamp(s.L+.14*i,.45,.85),C:Math.max(s.C,.09),H:s.H+32*i}); }
  const [a,b,d]=mid.map(x=>lchHex(clamp(x.L,.42,.86),x.C,x.H)); return {paper:lchHex(Math.max(.94,top.L),Math.min(top.C,.02),top.H),i1:a,i2:b,i3:d,i4:lchHex(Math.min(key.L,.36),key.C,key.H)};
};
for(const t of ['colour','symbol','layers']) NODES[t].ins.push({k:'pal',l:'Colours',free:true});
