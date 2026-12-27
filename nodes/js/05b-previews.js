/* ══════════════════════════════════════════════════════════════
   PREVIEWS — small pictures that show what a thing does before it is
   used: a node in the Add menu, a setting under the pointer, a flow in
   the list. All are painted by the same shaders as the real picture.
   ══════════════════════════════════════════════════════════════ */
/* a stand-in picture for when there is none to work on: a lit ball and a few stripes */
NODES._sample={ins:[],outs:[{k:'out'}],sum:()=>[],params:[num('which','',0,0,4,1)],frag:`vec4 node(vec2 uv){ vec2 p=toP(uv); vec3 c;
  if(P_which>1.5){ float a=TAU*(P_which-2.)/3.+PI*.5; float r=length(p-vec2(cos(a),sin(a))*.17); return vec4(vec3(mix(.05+.35*r,1.,smoothstep(.255,.262,r))),1.); }
  if(P_which>.5) return vec4(vec3(.5+.5*cos(TAU*length(p+vec2(.35,.3))*3.)),1.);
  c=mix(vec3(.16,.13,.42),vec3(.98,.72,.52),smoothstep(-.6,.6,p.y*.8+p.x*.35));
  float s=step(.5,fract((p.x-p.y)*5.)); c=mix(c,c*.72,s*smoothstep(.0,-.35,p.y));
  vec2 q=p-vec2(.13,.04); float r=length(q)/.3; vec3 b=mix(vec3(1.,.93,.78),vec3(.88,.2,.22),smoothstep(.0,1.15,length(q-vec2(-.09,.1))/.3)); b=mix(b,vec3(.3,.03,.18),smoothstep(.75,1.25,length(q-vec2(-.07,.08))/.3));
  return vec4(mix(b,c,smoothstep(.985,1.015,r)),1.); }`};
const sampled=[], SHAPE=4/3;
function sample(i){ if(!sampled[i]){ const t=makeTarget(640,480); paintNode('_sample',null,{which:i},[],t,0,1); sampled[i]=t; } return sampled[i].in=sampled[i].in||{tex:sampled[i].tex,inv:false,key:'sample'+i}; }
let closeUp=false;                       /* grain is drawn at its true size in a close-up */
/* what a node would be given, if it were added to the picture src (or to the stand-in) */
function insFor(type,src){
  if(NODES[type].ins[0]&&NODES[type].ins[0].free&&sampled[0]&&src===sampled[0].in) return [];
  return NODES[type].ins.map((q,i)=>i===0&&(type!=='layers'||!sampled[0]||src!==sampled[0].in)?src:type==='mix'&&i===1?sample(1):type==='layers'&&i<3?sample(2+i):null);
}
/* the middle of a painted texture, filling a small canvas. paper: show all of it instead, on this colour */
function cover(t,c,zoom,inv,paper){
  const W=c.width,H=c.height,{w,h}=t; if(cv.width<w) cv.width=w; if(cv.height<h) cv.height=h;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); blit(t.tex,0,0,w,h,inv);
  if(paper){ const k=Math.min(W/w,H/h), x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.fillStyle=paper; x.fillRect(0,0,W,H); const e=Math.ceil(3/k); return x.drawImage(cv,e,cv.height-h+e,w-2*e,h-2*e,(W-w*k)/2+e*k,(H-h*k)/2+e*k,(w-2*e)*k,(h-2*e)*k); }   /* e: keeps what is next to it on the shared canvas from showing at the rim */
  const k=Math.min(w/W,h/H)/zoom, sw=W*k, sh=H*k, x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(cv,(w-sw)/2,cv.height-h+(h-sh)/2,sw,sh,0,0,W,H);
}
function paintPreview(c,type,p,ins,ratio,u){
  const d=NODES[type]; p=dressPreview(type,p,ins); if(d.sig) return paintSignal({p},{cv:c,x:c.getContext('2d')},u,true);
  if(type==='image'&&!p.src) return cover(sampled[0]||(sample(0),sampled[0]),c,1);
  /* fine detail is shown close up; the rest is painted a little large and scaled down, for smooth lines */
  const zoom=d.close?clamp(560/parseFloat(c.style.width),2.4,5):1, w=Math.round(Math.max(c.width,c.height*ratio)*(d.close?zoom:1.5)), t=takeTarget(w,Math.max(2,Math.round(w/ratio)));
  closeUp=!!d.close; try{ paintNode(type,{p,from:ins[0]&&ins[0].id},p,ins,t,u,G.loop); }finally{ closeUp=false; }
  cover(t,c,zoom,false,d.edges&&p.size<=1&&p.paper); giveTarget(t);   /* a burn that runs past the frame fills the tile instead: shown whole, its fuzz would stop at a hard line */
}
/* a whole flow, small. The document is swapped only while it is worked out */
function paintFlow(c,f,u){
  if(!f.show) return; const keep=G, store={}, r=f.w/f.h, w=Math.round(Math.max(c.width,c.height*r)*1.5);
  G=f; try{ runNodes(chainOf(f.show),w,Math.round(w/r),u,store); if(store[f.show]) cover(store[f.show].t,c,1); }
  finally{ G=keep; for(const i in store) giveTarget(store[i].t); }
}
const small=(w,h)=>{ const c=document.createElement('canvas'), k=Math.min(2,devicePixelRatio||1); c.width=w*k; c.height=h*k; c.style.width=w+'px'; c.style.height=h+'px'; return c; };
/* nodes whose options look nothing like each other show them in turn. What is
   showing when the node is added is what is added; l is the name under the
   picture. Only ROAM moves by itself: the rest wait on their first look until
   they are pointed at, so the menu stays calm */
const only=(type,p)=>{ const q=defaultsOf(type), o={}; p={...p}; if('angle' in p&&'direction' in q){ p.direction=p.angle; delete p.angle; } for(const k in p) if(k in q) o[k]=structuredClone(p[k]); if('direction' in o) o.direction=wrapDeg(o.direction); return o; };
const kinds=(type,k='kind')=>spec(type,k).opts.map(l=>({l,p:{[k]:l}}));
const ROAM=new Set(['pattern','waves']);
const LOOKS={
  pattern:[{l:'Ridge',p:{kind:'Ridge'}},{l:'Ramp',p:{kind:'Ramp'}},{l:'Rings',p:{kind:'Rings',rep:4}},{l:'Rays',p:{kind:'Rays',rep:8}},{l:'Noise',p:{kind:'Noise',rep:1.5}}],
  waves:[{l:'Swells',p:{}},{l:'Square',p:{plate:'Square',r1:4,s1:2,r2:7,s2:4,width:.35}},{l:'Lines',p:{show:'Lines',r1:3,s1:12,r2:5,s2:6,mix:.6,width:.09}},{l:'Square lines',p:{plate:'Square',show:'Lines',r1:5,s1:2,r2:3,s2:6,mix:.6,width:.12}}],
  /* none of these should look like the tools and pictures that led here (inspo/) */
  symbol:[{l:'Quad',p:{}},{l:'Shape',p:{from:'Shape',shape:'Moon',sym:'Spin',points:7,spread:-.1,...SYMCOLS.Rosewood}},{l:'Letters',p:{from:'Letters',text:'S',...SYMCOLS.Oxblood}},{l:'Mirror',p:{sym:'Mirror',seed:82,...SYMCOLS.Aubergine}},{l:'Star',p:{from:'Shape',shape:'Drop',sym:'Star',points:10,spread:.05,size:.78,...SYMCOLS.Pine}}],
  tile:kinds('tile'), sticker:[{l:'Gloss',p:{}},{l:'Holo',p:{finish:'Holo',shine:.7}},{l:'Matt',p:{finish:'Matt'}}],
  burn:[{l:'Oval',p:{}},...['Original','Hazy'].map(l=>({l,p:{...BURNS[l]}})),{l:'Fluid',p:{...BURNS.Original,motion:'Fluid',edge:26}}],
  gradient:Object.keys(STYLES).map(l=>({l,a:l==='Thermal'?'heat':l==='Flow'?'silk':'',p:structuredClone(STYLES[l])})),
  mirror:kinds('mirror'), mix:kinds('mix','mode'), adjust:[...kinds('adjust'),{l:'Inverted',p:{kind:'Levels',low:0,high:1,inv:true}}], blur:kinds('blur'), screen:kinds('screen')
};
const HOLD=1900, FADE=420, still=matchMedia('(prefers-reduced-motion: reduce)');
let cycles=[], clocks={}, pinned=null;   /* clocks: when each set started going round. pinned: a look held by its name */
/* which look is showing, which comes next, and how far the change has gone */
function lookNow(t){
  const n=LOOKS[t].length, c=clocks[t], now=performance.now(), ease=k=>k*k*(3-2*k);
  if(pinned&&pinned.t===t) return {i:pinned.i,j:pinned.i,k:0};
  if(!c||still.matches) return {i:0,j:0,k:0};
  if(c.home!=null){ const k=clamp((now-c.at)/FADE); if(k<1) return {i:c.home,j:0,k:ease(k)}; delete clocks[t]; return {i:0,j:0,k:0}; }
  const x=(now-c.at)/HOLD, i=Math.floor(x)%n; return {i,j:(i+1)%n,k:ease(clamp(((x%1)*HOLD-HOLD+FADE)/FADE))};
}
const showing=t=>{ const n=lookNow(t); return n.k>.5?n.j:n.i; };
const startLooks=(t,i=0)=>clocks[t]={at:performance.now()-i*HOLD};
function pointLooks(t,was){              /* the pointer went from one node's tile to another's */
  pinned=null; if(LOOKS[was]&&!ROAM.has(was)&&clocks[was]) clocks[was]={at:performance.now(),home:showing(was)};
  if(LOOKS[t]&&!ROAM.has(t)) startLooks(t);
}
/* paint the look that is showing, with the next one coming through. paint(canvas, look) */
function paintLooks(c,c2,t,paint){ const L=LOOKS[t], n=lookNow(t); paint(c,L[n.i].p); if(n.k){ paint(c2,L[n.j].p); const x=c.getContext('2d'); x.globalAlpha=n.k; x.drawImage(c2,0,0); x.globalAlpha=1; } }
function holdLook(t,i){ if(i==null){ if(pinned) startLooks(t,pinned.i); pinned=null; } else pinned={t,i}; }
/* a tile that goes through its looks: each is painted once, then they fade from one to the next */
function cycleTile(c,t,paint){
  const shots=[], x=c.getContext('2d'); let was='', all=false;
  const shoot=i=>drawSoon(()=>{ if(shots[i]) return; const s=small(108,81); paint(s,t,.3,LOOKS[t][i].p); shots[i]=s; });
  shoot(0);
  cycles.push(()=>{ if(!all&&(ROAM.has(t)||clocks[t]||pinned&&pinned.t===t)){ all=true; LOOKS[t].forEach((_,i)=>shoot(i)); }
    const n=lookNow(t), key=[n.i,n.k,!!shots[n.i],!!shots[n.j]].join(); if(key===was||!shots[n.i]) return; was=key;
    x.globalAlpha=1; x.drawImage(shots[n.i],0,0); if(n.k&&shots[n.j]){ x.globalAlpha=n.k; x.drawImage(shots[n.j],0,0); x.globalAlpha=1; } });
}
/* small jobs, a few each frame, so a menu opens at once and fills in */
let jobs2=[], every=null, mine=false;    /* mine: a live preview and the board take alternate frames */
                                         /* every: repainted each frame while something is under the pointer */
function drawSoon(f){ jobs2.push(f); }
function runPreviews(){
  const t=performance.now(); if(jobs2.length) while(jobs2.length&&performance.now()-t<10) jobs2.shift()();
  else if(stillQ.size&&!busy&&!behind) runStills();
  cycles.forEach(f=>f());
  mine=!mine; if(every&&mine&&(every.head!==head||every.always)){ every.head=head; every.f(head); }
}
function endPreviews(){ jobs2=[]; cycles=[]; clocks={}; pinned=null; every=null; dropSpare(); }

/* ── stills: small pictures that stay up (colour sets, suggested steps). Painted once,
   and again after each finished change. f returns false if its picture is not ready yet ── */
const stills=new Set(), stillQ=new Set(); let behind=false;   /* behind: the board has yet to paint the change */
function keepStill(c,f){ const s={c,f}; stills.add(s); stillQ.add(s); return s; }
function repaintStills(){ behind=stale=true; for(const s of stills) s.c.isConnected?stillQ.add(s):(stills.delete(s),stillQ.delete(s)); }
function runStills(){ const t=performance.now(), later=[]; for(const s of stillQ){ stillQ.delete(s); if(!s.c.isConnected) stills.delete(s); else if(s.f()===false) later.push(s); if(performance.now()-t>5) break; } later.forEach(s=>stillQ.add(s)); }
/* ── a setting under the pointer: low, now and high, or each choice ── */
const peekEl=$('peek'); let peekT=0, peekRow=null;
function peekChoices(n,q){
  const v=n.p[q.k];
  if(q.t==='tog') return [[false,'Off'],[true,'On']].map(([x,l])=>({v:x,l,now:x===v}));
  if(q.t==='pick') return q.opts.map(x=>({v:x,l:x,now:x===v}));
  const r=q.max-q.min, on=x=>Math.round(x/q.step)*q.step, same=(a,b)=>Math.abs(a-b)<r*.04;
  let l=q.cyc?[0,.33,.66].map(x=>q.min+r*x):[q.min,same(v,q.min)||same(v,q.max)?q.min+r/2:v,q.max];
  return l.map(x=>{ x=on(x); return {v:x,l:q.f(x),now:same(x,v)}; });
}
function openPeek(row,n,q){
  const d=NODES[n.type], hint=hintOf(n.type,q), show=['num','pick','tog'].includes(q.t)&&!(n.type==='image'&&!n.p.src)?peekChoices(n,q):[]; if(!hint&&!show.length) return;
  const cols=show.length===4||show.length===2?2:3, a=G.w/G.h, w=cols===2?118:88, h=Math.round(clamp(w/a,54,w*1.25)); peekEl.innerHTML='';
  if(hint) peekEl.append(el('p','',hint));
  const g=el('div','pg'); g.style.gridTemplateColumns=`repeat(${cols},${w}px)`;
  const cs=show.map(s=>{ const f=el('figure',s.now?'now':''), c=small(w,h); f.append(c,el('figcaption','',s.l)); g.append(f); return [c,s.v]; }); if(cs.length) peekEl.append(g);
  peekEl.style.width=cols*w+(cols-1)*8+24+'px';
  every={head:-1,f:u=>{ const ins=d.ins.map(k=>{ const x=wireInto(n.id,k.k), s=x&&R[x.from]; return s&&s.t?{tex:s.t.tex,inv:x.out==='inverse',id:x.from}:null; }), p=settingsAt(n,u); for(const [c,v] of cs) paintPreview(c,n.type,q.to?q.to(p,v):{...p,[q.k]:v},ins,a,u); }};
  const b=row.getBoundingClientRect(), H=peekEl.offsetHeight; peekEl.style.left=Math.max(10,$('panel').getBoundingClientRect().left-peekEl.offsetWidth-12)+'px'; peekEl.style.top=clamp(b.top+b.height/2-H/2,12,Math.max(12,innerHeight-H-12))+'px'; peekEl.classList.add('on');
}
function closePeek(){ clearTimeout(peekT); peekRow=null; if(peekEl.classList.contains('on')){ peekEl.classList.remove('on'); endPreviews(); } }
if(matchMedia('(hover:hover)').matches){
  const c=$('controls');
  c.addEventListener('pointermove',e=>{ if(e.buttons||busy||picking) return; const r=e.target.closest('[data-pk]'); if(r===peekRow) return; const was=peekEl.classList.contains('on'); clearTimeout(peekT); peekRow=r;
    if(!r){ peekT=setTimeout(closePeek,140); return; }
    peekT=setTimeout(()=>{ const n=nodeOf(r.dataset.pn); if(n&&r.isConnected) openPeek(r,n,spec(n.type,r.dataset.pk)); },was?60:420); });
  c.addEventListener('pointerleave',closePeek); c.addEventListener('pointerdown',closePeek,true); c.addEventListener('scroll',closePeek);
}
