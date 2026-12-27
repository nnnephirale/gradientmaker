/* ══════════════════════════════════════════════════════════════
   SYMBOLS — a small piece (blocks, letters or a shape) repeated by a
   symmetry, then outlined. Everything is worked out as paths, so the
   picture on the board and the saved SVG are the same drawing.
   Also Tile and Sticker, which take a symbol or any other picture.
   ══════════════════════════════════════════════════════════════ */
/* letters are strokes on a grid 4 wide and 6 tall: each pair of digits is a point, | lifts the pen */
const LETTERS={
  A:'06 01 10 30 41 46|03 43',B:'06 00 30 41 42 33 44 45 36 06 00|03 33',C:'41 30 10 01 05 16 36 45',D:'06 00 30 41 45 36 06 00',E:'40 00 06 46|03 33',F:'40 00 06|03 33',G:'41 30 10 01 05 16 36 45 43 23',
  H:'00 06|40 46|03 43',I:'10 30|20 26|16 36',J:'40 45 36 16 05 04',K:'00 06|03 13 40|13 46',L:'00 06 46',M:'06 00 22 40 46',N:'06 00|01 45|40 46',O:'10 30 41 45 36 16 05 01 10',P:'06 00 30 41 42 33 03',
  Q:'10 30 41 45 36 16 05 01 10|24 46',R:'06 00 30 41 42 33 03|13 46',S:'41 30 10 01 02 13 33 44 45 36 16 05',T:'00 40|20 26',U:'00 05 16 36 45 40',V:'00 04 26 44 40',W:'00 06 24 46 40',X:'00 01 45 46|40 41 05 06',
  Y:'00 01 23 41 40|23 26',Z:'00 40 41 05 06 46',0:'10 30 41 45 36 16 05 01 10|14 32',1:'11 20 26|16 36',2:'01 10 30 41 42 06 46',3:'01 10 30 41 42 33 44 45 36 16 05|13 33',4:'36 30 03 04 44',5:'40 00 03 33 44 45 36 06',
  6:'41 30 10 01 05 16 36 45 44 33 03',7:'00 40 41 14 16',8:'13 02 01 10 30 41 42 33 44 45 36 16 05 04 13 33',9:'05 16 36 45 41 30 10 01 02 13 43','+':'03 43|21 25','-':'03 43','/':'05 41','!':'20 24|25 26','?':'01 10 30 41 42 24|25 26'
};
/* shapes fit a box 1 by 1, centred, pointing up */
const SHAPES={
  Petal:'M0 -.5 C.34 -.2 .34 .2 0 .5 C-.34 .2 -.34 -.2 0 -.5',
  Drop:'M0 -.5 C.1 -.2 .34 0 .34 .18 C.34 .37 .19 .5 0 .5 C-.19 .5 -.34 .37 -.34 .18 C-.34 0 -.1 -.2 0 -.5',
  Arch:'M-.4 .5 L-.4 -.1 C-.4 -.32 -.22 -.5 0 -.5 C.22 -.5 .4 -.32 .4 -.1 L.4 .5 L.16 .5 L.16 -.1 C.16 -.19 .09 -.26 0 -.26 C-.09 -.26 -.16 -.19 -.16 -.1 L-.16 .5',
  Moon:'M.2 -.46 C-.1 -.54 -.42 -.32 -.42 0 C-.42 .32 -.1 .54 .2 .46 C0 .36 -.12 .2 -.12 0 C-.12 -.2 0 -.36 .2 -.46',
  Arrow:'M0 -.5 L.42 -.08 L.16 -.08 L.16 .5 L-.16 .5 L-.16 -.08 L-.42 -.08',
  Bolt:'M.12 -.5 L-.3 .08 L-.04 .08 L-.12 .5 L.3 -.1 L.04 -.1',
  Steps:'M-.45 .45 L-.45 -.45 L-.15 -.45 L-.15 -.15 L.15 -.15 L.15 .15 L.45 .15 L.45 .45',
  Triangle:'M0 -.45 L.45 .4 L-.45 .4', Square:'M-.4 -.4 L.4 -.4 L.4 .4 L-.4 .4', Diamond:'M0 -.5 L.32 0 L0 .5 L-.32 0',
  Circle:'M0 -.42 C.232 -.42 .42 -.232 .42 0 C.42 .232 .232 .42 0 .42 C-.232 .42 -.42 .232 -.42 0 C-.42 -.232 -.232 -.42 0 -.42'
};
/* a run is one line or outline: [['M',x,y],['L',x,y],['C',x,y,x,y,x,y]…] */
const runOf=pts=>pts.map(([x,y],i)=>[i?'L':'M',x,y]);
const parseRuns=(s,dx=0)=>s.split('|').map(r=>runOf(r.split(' ').map(q=>[(+q[0]-2)/6+dx,(+q[1]-3)/6])));
const diceOf=seed=>{ let a=(seed*2654435761)>>>0; return ()=>{ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
/* a made-up character: a few strokes walking the same grid, level, upright or at 45° */
function blockRuns(seed){
  const rnd=diceOf(seed+1), int=n=>Math.floor(rnd()*n), out=[], used=new Set(), dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  for(let k=0,n=2+int(3);k<n;k++){
    let [x,y]=used.size&&rnd()<.75?[...used][int(used.size)].split(',').map(Number):[int(5),int(7)], d=int(4)*2; const pts=[[x,y]]; used.add(x+','+y);
    for(let i=0,m=2+int(3);i<m;i++){
      const turns=[1,-1,2,-2,0]; for(let j=4;j;j--){ const o=int(j+1); [turns[j],turns[o]]=[turns[o],turns[j]]; } let hit=null;   /* not sort(random): that changes with the browser */
      for(const t of turns){ const e=(d+t+8)%8, l=e%2?1+int(2):2+int(2), nx=x+dirs[e][0]*l, ny=y+dirs[e][1]*l; if(nx>=0&&nx<=4&&ny>=0&&ny<=6){ hit=[nx,ny,e]; break; } }
      if(!hit) break; [x,y,d]=hit; pts.push([x,y]); used.add(x+','+y);
    }
    if(pts.length>1) out.push(runOf(pts.map(([a,b])=>[(a-2)/6,(b-3)/6])));
  }
  return out;
}
function pieceOf(p){
  if(p.from==='Shape') return SHAPES[p.shape].split(/ (?=[MLC])/).reduce((a,c)=>{ a[0].push([c[0],...c.slice(1).trim().split(' ').map(Number)]); return a; },[[]]);
  if(p.from==='Blocks') return blockRuns(p.seed);
  const l=[...String(p.text).toUpperCase()], step=(4+Math.max(.6,p.weight*1.55))/6; return l.flatMap((c,i)=>LETTERS[c]?parseRuns(LETTERS[c],(i-(l.length-1)/2)*step):[]);
}
const onRuns=(runs,f)=>runs.map(r=>r.map(c=>{ const o=[c[0]]; for(let i=1;i<c.length;i+=2) o.push(...f(c[i],c[i+1])); return o; }));
/* points along the runs, close enough to measure by */
function traceRuns(runs){
  const out=[]; for(const r of runs){ let x=0,y=0; for(const c of r){ if(c[0]==='C') for(let i=1;i<=6;i++){ const t=i/6,u=1-t; out.push([0,1].map(k=>u*u*u*[x,y][k]+3*u*u*t*c[1+k]+3*u*t*t*c[3+k]+t*t*t*c[5+k])); } else out.push([c[1],c[2]]); x=c[c.length-2]; y=c[c.length-1]; } }
  return out;
}
/* a sharp corner's outline runs on past it: by how much, at the sharpest corner */
function spikeOf(runs){
  let f=1; for(const r of runs){ const q=r.map(c=>c.slice(-2)), n=q.length; q.forEach((v,i)=>{ const a=q[(i-1+n)%n], b=q[(i+1)%n], x=[a[0]-v[0],a[1]-v[1]], y=[b[0]-v[0],b[1]-v[1]], l=Math.hypot(...x)*Math.hypot(...y); if(!l) return; const s=Math.sqrt(Math.max(0,(1-(x[0]*y[0]+x[1]*y[1])/l)/2)); if(s>.25) f=Math.max(f,1/s); }); }
  return f;
}
/* the piece in its place, the copies to make of it ([a,b,c,d]: x'=ax+cy, y'=bx+dy), and how far it all reaches */
function layOut(p){
  const wide=p.from==='Shape'?0:p.weight/6, a=p.twist*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a);
  let runs=onRuns(pieceOf(p),(x,y)=>{ x-=y*p.slant; return [x*ca-y*sa,x*sa+y*ca]; }), pts=traceRuns(runs); if(!pts.length) return null;
  const lo=i=>Math.min(...pts.map(q=>q[i])), hi=i=>Math.max(...pts.map(q=>q[i])), x0=lo(0),x1=hi(0),y0=lo(1),y1=hi(1), cx=(x0+x1)/2, cy=(y0+y1)/2, e=wide/2;
  /* Spread 0: the copies just touch at the centre */
  const [dx,dy]={Once:[-cx,-cy],Mirror:[p.spread-x0+e,-cy],Quad:[p.spread-x0+e+p.shift,-p.spread-y1-e],Spin:[p.shift-cx,-p.spread-y1-e],Star:[p.shift-cx,-p.spread-y1-e]}[p.sym];
  const move=(x,y)=>[x+dx,y+dy]; runs=onRuns(runs,move); pts=pts.map(q=>move(...q));
  const copies=[], I=[1,0,0,1], n=Math.round(p.points), g=p.angle*Math.PI/180, by=(m,t)=>{ const c=Math.cos(t),s=Math.sin(t); return [c*m[0]-s*m[1],s*m[0]+c*m[1],c*m[2]-s*m[3],s*m[2]+c*m[3]]; };
  if(p.sym==='Once') copies.push(I); else if(p.sym==='Mirror') copies.push(I,[-1,0,0,1]); else if(p.sym==='Quad') copies.push(I,[-1,0,0,1],[-1,0,0,-1],[1,0,0,-1]);
  else for(let i=0;i<n;i++){ copies.push(by(I,i/n*2*Math.PI)); if(p.sym==='Star') copies.push(by([-1,0,0,1],i/n*2*Math.PI)); }
  return {runs,pts,copies:copies.map(m=>by(m,g)),wide,spike:p.corners==='Sharp'?spikeOf(runs):1,reach:Math.max(...pts.map(q=>Math.hypot(...q)))+e};
}
/* the finished drawing at w × h: a path for each copy, and how wide to draw each layer */
function drawing(p,w,h){
  const L=layOut(p); if(!L) return null; const m=Math.min(w,h), edge=p.edge*m, gap=p.edge>0?p.gap*m:0, line=p.line*m, k=Math.max(m*.01,p.size*.5*m-(edge+Math.max(gap,line))*L.spike)/L.reach, r=v=>Math.round(v*100)/100;
  const paths=L.copies.map(([a,b,c,d])=>onRuns(L.runs,(x,y)=>[r(w/2+k*(a*x+c*y)),r(h/2+k*(b*x+d*y))]).map(q=>q.map(c=>c[0]+c.slice(1).join(' ')).join('')+(L.wide&&(q[0][1]!==q[q.length-1][1]||q[0][2]!==q[q.length-1][2])?'':'Z')).join(''));
  return {paths,solid:!L.wide,base:L.wide*k,edge:p.edge>0?2*(edge+gap):0,gap:Math.max(p.edge>0?2*gap:0,2*line),line:2*line,join:{Sharp:'miter',Round:'round',Cut:'bevel'}[p.corners],cap:p.corners==='Round'?'round':p.corners==='Cut'?'butt':'square'};
}
/* how far a symbol reaches from the middle in one direction, for Sticker's peel */
function reachOf(p,x,y){
  const L=layOut(p); if(!L) return .4; const out=p.edge+Math.max(p.edge>0?p.gap:0,p.line), k=Math.max(.01,p.size*.5-out*L.spike)/L.reach;
  return Math.max(...L.copies.map(([a,b,c,d])=>Math.max(...L.pts.map(([u,v])=>(a*u+c*v)*x-(b*u+d*v)*y))))*k+L.wide/2*k+out;
}
/* the layers go into one texture: outline in red, gap in green, fill in blue */
let INKCV=null, INKTEX=null;
function inkLayers(p,w,h){
  if(!INKCV){ INKCV=document.createElement('canvas'); INKTEX=gl.createTexture(); }
  if(INKCV.width!==w||INKCV.height!==h){ INKCV.width=w; INKCV.height=h; }
  const x=INKCV.getContext('2d',{alpha:false}), d=drawing(p,w,h); x.globalCompositeOperation='source-over'; x.fillStyle='#000'; x.fillRect(0,0,w,h);
  if(d){
    const paths=d.paths.map(s=>new Path2D(s)); x.lineJoin=d.join; x.lineCap=d.cap; x.miterLimit=4;
    const ink=(q,c,extra,op)=>{ x.globalCompositeOperation=op; x.fillStyle=x.strokeStyle=c; if(d.solid) x.fill(q); x.lineWidth=d.base+extra; if(x.lineWidth>0&&d.base+extra>0) x.stroke(q); };
    if(d.edge) paths.forEach(q=>ink(q,'#f00',d.edge,'lighter'));
    if(d.gap) paths.forEach(q=>ink(q,'#0f0',d.gap,'lighter'));
    paths.forEach(q=>{ if(d.line) ink(q,'#ff0',d.line,'multiply'); ink(q,'#00f',0,'lighter'); });
  }
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,INKTEX); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,INKCV);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
}
/* fill, gap, outline, background. A deep earthy ground, a greyed fill and one sharp
   outline; Rosewood and Fog turn that round. c: the swatch on the button */
const SYMCOLS=Object.fromEntries(Object.entries({
  Lagoon:['#C9C2B4','#072624','#FF7A3D','#0F3F3C'], Moss:['#BDB8BC','#3F2C20','#C8F500','#4A3426'], Oxblood:['#D3B5A8','#360D0B','#8FD8FF','#561A16'], Aubergine:['#B9B3A6','#22122A','#FF7AD1','#3A2143'],
  Pine:['#A9B8A6','#0C2418','#FFC928','#173B29'], Rosewood:['#5B0F24','#F3C3CC','#D9F53C','#E4A0AF'], Fog:['#1F352B','#DDE2D8','#FF4F2E','#B9C2B6'], Ink:['#171717','#F4F2EC','#171717','#F4F2EC']
}).map(([k,[cf,cg,ce,paper]])=>[k,{cf,cg,ce,paper,c:[paper,paper,ce,cf,cf]}]));

const radial=is('sym','Spin','Star');
Object.assign(NODES,{
  /* free: works without anything plugged in. clear: its picture knows which parts are empty */
  symbol:{group:'make',clear:true,ins:[{k:'in',l:'Fill',free:true},{k:'behind',l:'Behind',free:true}],presets:()=>SYMCOLS,shuffle:shuffleSymbol,
    params:[pick('from','Made from',['Blocks','Letters','Shape']), {k:'text',l:'Letters',t:'text',def:'M',max:4,when:is('from','Letters')}, pick('shape','Shape',Object.keys(SHAPES),{list:true,when:is('from','Shape')}),
      pick('sym','Repeat',['Once','Mirror','Quad','Spin','Star'],{def:'Quad'}), num('points','Points',6,2,16,1,null,{when:radial}),
      num('weight','Weight',1,.3,2,.01,f2,{when:is('from','Blocks','Letters')}), num('spread','Spread',0,-.8,1,.01,pct,{when:p=>p.sym!=='Once'}), num('shift','Shift',0,-.8,.8,.01,pct,{when:is('sym','Quad','Spin','Star')}),
      num('twist','Twist',0,-180,180,1,deg,{cyc:true}), num('slant','Slant',0,-1,1,.01,pct), num('angle','Turn',0,0,360,1,deg,{cyc:true}), num('size','Size',.82,.2,1.6,.01,pct),
      pick('corners','Corners',['Sharp','Round','Cut'],{def:'Round'}), num('edge','Outline',.014,0,.08,.001,v=>(v*100).toFixed(1)), num('gap','Gap',.012,0,.05,.001,v=>(v*100).toFixed(1),{when:p=>p.edge>0}), num('line','Overlap line',0,0,.02,.0005,v=>(v*100).toFixed(1)),
      col('cf','Fill',SYMCOLS.Lagoon.cf), col('cg','Gap',SYMCOLS.Lagoon.cg), col('ce','Outline',SYMCOLS.Lagoon.ce), col('paper','Background',SYMCOLS.Lagoon.paper), num('seed','Seed',27,0,9999,1)],
    sum:p=>[p.from==='Letters'?String(p.text).toUpperCase()||'no letters':p.from==='Shape'?p.shape.toLowerCase():'blocks',p.sym.toLowerCase()+(radial(p)?' '+f0(p.points):'')],
    extra:(n,p,L,w,h)=>{ inkLayers(p,w,h); gl.uniform1i(L.tInk,7); },
    frag:`uniform sampler2D tInk;
    vec4 node(vec2 uv){ vec3 k=texture(tInk,uv).rgb, c=has1>.5?in1(uv).rgb:P_paper;
      c=mix(c,P_ce,k.r); c=mix(c,P_cg,k.g); c=mix(c,has0>.5?in0(uv).rgb:P_cf,k.b);
      return vec4(c,max(k.r,max(k.g,k.b))); }`},
  tile:{group:'bend',clear:true,ins:[{k:'in'}],
    params:[num('count','Across',4,1,16,1), pick('kind','Turn each',['Same','Turned','Mirrored']), num('stagger','Stagger',0,0,1,.01,pct), num('size','Size',1.15,.3,2,.01,f2), num('angle','Angle',0,-180,180,1,deg)],
    sum:p=>['×'+f0(p.count),p.kind.toLowerCase()],
    /* the middle square of the picture, over and over */
    frag:`vec4 node(vec2 uv){ float n=floor(P_count+.5); vec2 p=rot(radians(P_angle))*toP(uv)*n; float row=floor(p.y+.5); p.x+=mod(row,2.)*P_stagger;
      vec2 id=floor(p+.5), f=p-id; if(P_kind>1.5) f*=1.-2.*mod(id,2.); else if(P_kind>.5) f=rot(mod(id.x+id.y,4.)*PI*.5)*f;
      f/=P_size; if(max(abs(f.x),abs(f.y))>.5) return vec4(in0(toUv(vec2(.499))).rgb,0.);
      return inL0(toUv(f),max(0.,log2(n/P_size))); }`},
  sticker:{group:'print',clear:true,passes:2,ins:[{k:'in'},{k:'behind',l:'Behind',free:true}],
    params:[pick('cut','Cut',['Shape','Rounded','Circle']), num('border','Border',.03,0,.12,.001,v=>(v*100).toFixed(1)), num('size','Size',.9,.3,1.4,.01,pct), num('tilt','Tilt',-8,-180,180,1,deg,{cyc:true}),
      num('peel','Peel',.3,0,1,.01,pct), num('corner','Peel from',45,0,360,1,deg,{cyc:true}), pick('finish','Finish',['Gloss','Holo','Matt']), num('shine','Shine',.5,0,1,.01,pct,{when:is('finish','Gloss','Holo')}), num('shadow','Shadow',.5,0,1,.01,pct),
      col('rim','Border','#FFFFFF'), col('paper','Background','#D3DBE2')],
    timed:p=>p.finish==='Holo', sum:p=>[p.finish.toLowerCase(),'peel '+pct(p.peel)],
    extra:(n,p,L,w,h)=>{
      const a=p.corner*Math.PI/180, t=a+p.tilt*Math.PI/180, x=Math.cos(t), y=Math.sin(t), m=Math.min(w,h), src=n&&n.id&&wireInto(n.id,'in'), s=src&&nodeOf(src.from);
      const far=p.cut==='Circle'?.5:p.cut==='Rounded'?(Math.abs(x)+Math.abs(y))*.5-.05:s&&s.type==='symbol'?reachOf(s.p,x,y):s&&cuts(s.id)||!s?.44:(Math.abs(x)*w+Math.abs(y)*h)/m*.5; gl.uniform1f(L.uFar,far*p.size+p.border);
    },
    frag:`uniform float uFar;
    vec2 un(vec2 p){ return rot(radians(P_tilt))*p/P_size; }
    float box(vec2 q){ vec2 a=asp()*.5-abs(q); return step(0.,min(a.x,a.y)); }
    /* how much of the picture is there, before the border */
    float art(vec2 p,float l){ vec2 q=un(p); return box(q)<.5?0.:inL0(toUv(q),l).a; }
    float off(vec2 p){ vec2 q=un(p); if(P_cut>1.5) return (length(q)-.5)*P_size; vec2 d=abs(q)-.5+.1; return (length(max(d,0.))+min(max(d.x,d.y),0.)-.1)*P_size; }
    vec4 st(vec2 p,float l){ vec2 a=asp()*.5-abs(p); return min(a.x,a.y)<0.?vec4(0.):textureLod(tPrev,toUv(p),l); }
    float soft(vec2 p,float r){ float l=log2(max(1.,r*min(uRes.x,uRes.y)*.5)),s=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4,k=sqrt((float(i)+.5)/12.); s+=st(p+r*k*vec2(cos(a),sin(a)),l).a; } return s/12.; }
    vec4 node(vec2 uv){ vec2 p=toP(uv); float px=1./min(uRes.x,uRes.y);
      if(uPass<.5){
        float a,b; vec2 q=un(p); vec3 c=in0(toUv(q)).rgb;
        if(P_cut<.5){ a=art(p,0.); b=0.; if(P_border>0.&&a<1.){ float l=max(0.,log2(P_border*.1/px/P_size)); for(int i=0;i<144;i++){ float t=float(i)*TAU/96.,r=i<96?1.:i<120?.66:.33; if(i>95) t*=4.; b=max(b,art(p+vec2(cos(t),sin(t))*P_border*r,l)); } b=smoothstep(.36,.64,b); } b=max(a,b); a=smoothstep(.5,1.,a); }
        else { float d=off(p); a=box(q)*(1.-smoothstep(-px,px,d)); b=1.-smoothstep(-px,px,d-P_border); }
        return vec4(mix(P_rim,c,a),b); }
      vec3 c=has1>.5?in1(uv).rgb:P_paper; float a=radians(P_corner); vec2 n=vec2(cos(a),sin(a));
      float d=uFar*(1.-P_peel*1.35), t=dot(p,n), on=P_peel>0.?1.-smoothstep(-px,px,t-d):1.;
      /* its shadow on the page, a little looser under the lifted corner */
      vec2 o=vec2(.006,-.014); float lift=P_peel*smoothstep(uFar*.9,0.,d-t);
      float sh=soft(p-o*(1.+lift*2.),.022+.03*lift)*(P_peel>0.?1.-smoothstep(0.,.05+.12*P_peel,t-d):1.); c*=1.-sh*.55*P_shadow;
      vec4 s=st(p,0.); vec3 f=s.rgb; float g=dot(p,normalize(vec2(-.55,.83)));
      if(P_finish<.5){ float w=smoothstep(.10,.0,abs(g-.12+.02*sin(p.x*7.)))*.55+smoothstep(.02,.0,abs(g-.27))*.35+.18*smoothstep(-.5,.6,g); f+=(1.-f*.6)*w*P_shine*.42; }
      else if(P_finish<1.5){ float w=g*2.2+fbm(p*2.6+4.)*1.5+.35*sin(TAU*uT); vec3 r=.5+.5*cos(TAU*(w+vec3(0.,.33,.67))); float k=.35+.65*smoothstep(.2,.9,.5+.5*sin(TAU*(g*1.7-uT)+p.x*4.)); f=mix(f,1.-(1.-f)*(1.-r*.75),P_shine*k); }
      else f*=.965+.07*h1(floor(uv*uRes*.5))-.05*fbm(p*9.);
      if(P_peel>0.){
        /* the corner folded back over the front: the same sticker, reflected in the fold */
        vec2 r=p+2.*(d-t)*n; float back=st(r,0.).a*step(t,d), k=(d-t)/max(.001,uFar-d);
        f*=1.-.5*soft(p+2.*(d-t)*n+n*.0-vec2(-.012,.016),.02)*(1.-back)*smoothstep(-.02,.01,d-t);
        vec3 u=vec3(.90)-.20*smoothstep(.0,.16,k)*(1.-smoothstep(.16,.5,k))+.10*smoothstep(.35,.75,k)-.16*smoothstep(.7,1.05,k); u+=.12*exp(-pow((k-.07)*16.,2.));
        f=mix(f,mix(u,u*P_rim,.35),back); s.a=max(s.a,back); }
      s.a*=on; return vec4(mix(c,clamp(f,0.,1.),s.a),s.a); }`}
});
for(const t of ['symbol','tile','sticker']) NODES[t].outs=[{k:'out'}];
/* do we know which parts of this picture are empty? Then its outline can cut a sticker, or say Where */
function cuts(id){ const n=nodeOf(id); if(!n||!NODES[n.type].clear) return false; if(n.type!=='tile') return true; const w=wireInto(id,'in'); return !!w&&cuts(w.from); }
/* a new symbol from the same letters and colours. Kept to what tends to come out well */
function shuffleSymbol(p){
  const any=l=>l[Math.floor(Math.random()*l.length)], in_=(a,b)=>Math.round((a+Math.random()*(b-a))*100)/100, sym=any(['Star','Star','Star','Spin','Spin','Quad','Quad','Mirror']), ring=sym==='Star'||sym==='Spin', points=any(sym==='Star'?[3,4,4,5,6,6,8]:[3,4,5,6,8,8,10,12]);
  return {...p,sym,points,seed:Math.floor(Math.random()*10000),shape:any(Object.keys(SHAPES)),weight:any([.6,.8,.9,1,1.2]),spread:ring?in_(-.45,.3):in_(-.3,.05),shift:Math.random()<.5?0:in_(-.35,.35),twist:any([0,0,0,45,90,-45,30,180]),slant:any([0,0,0,0,.5,-.5,1]),
    angle:sym==='Quad'?any([0,0,45]):0,corners:any(['Sharp','Sharp','Sharp','Round','Cut']),edge:any([0,.006,.012,.012,.02,.03]),gap:any([.006,.01,.014]),line:any([0,0,0,.003,.004])};
}

/* ── SVG: a symbol, or a symbol in a Tile ── */
const svgSource=id=>{ const n=nodeOf(id); if(!n) return null; if(n.type==='symbol') return n; if(n.type==='tile'){ const w=wireInto(id,'in'), s=w&&nodeOf(w.from); return s&&s.type==='symbol'?s:null; } return null; };
/* any one node's picture, as a small file inside the SVG */
function insideSvg(id,u){ const was=G.show, k=Math.min(1,1600/Math.max(G.w,G.h)), c=document.createElement('canvas'); c.width=Math.round(G.w*k); c.height=Math.round(G.h*k); G.show=id; try{ drawTo(c,u); }finally{ G.show=was; } return `<image width="${G.w}" height="${G.h}" preserveAspectRatio="none" href="${c.toDataURL('image/jpeg',.92)}"/>`; }
function svgOf(u,paper=true){
  const s=svgSource(G.show), top=nodeOf(G.show), p=settingsAt(s,u), w=G.w, h=G.h, d=drawing(p,w,h), r=v=>Math.round(v*1000)/1000, fill=wireInto(s.id,'in'), behind=wireInto(s.id,'behind');
  const ink=(q,c,extra)=>{ const sw=d.base+extra; return `<path d="${q}" fill="${d.solid?c:'none'}"${sw>0?` stroke="${c}" stroke-width="${r(sw)}"`:''}/>`; };
  const pic=fill&&insideSvg(fill.from,u), fills=(a,b)=>d.paths.map(q=>(d.line?ink(q,b,d.line):'')+ink(q,a,0)).join('\n');
  let body=d?`<g stroke-linejoin="${d.join}" stroke-linecap="${d.cap}" stroke-miterlimit="4">\n${d.edge?`<g id="outline">${d.paths.map(q=>ink(q,p.ce,d.edge)).join('\n')}</g>\n`:''}${d.gap?`<g id="gap">${d.paths.map(q=>ink(q,p.cg,d.gap)).join('\n')}</g>\n`:''}${pic?`<mask id="shape" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}">${fills('#fff','#000')}</mask><g mask="url(#shape)">${pic}</g>`:`<g id="fill">${fills(p.cf,p.cg)}</g>`}\n</g>`:'';
  let back=!paper?'':behind?insideSvg(behind.from,u):`<rect width="${w}" height="${h}" fill="${p.paper}"/>`, defs='';
  if(top.type==='tile'){
    const q=settingsAt(top,u), n=Math.round(q.count), m=Math.min(w,h), U=m/n, k=U*q.size/m, far=Math.ceil(Math.hypot(w,h)/U/2)+1, half=Math.min(U,U*q.size)/2/k, mod=(a,b)=>((a%b)+b)%b, cells=[];
    const a=q.angle*Math.PI/180; for(let row=-far;row<=far;row++) for(let id=-far;id<=far+1;id++){
      const x=(id-mod(row,2)*q.stagger)*U, y=-row*U, X=x*Math.cos(a)-y*Math.sin(a), Y=x*Math.sin(a)+y*Math.cos(a); if(Math.abs(X)>w/2+U||Math.abs(Y)>h/2+U) continue;
      cells.push(`<use href="#cell" transform="translate(${r(x)} ${r(y)})${q.kind==='Turned'&&mod(id+row,4)?` rotate(${mod(id+row,4)*90})`:''} scale(${q.kind==='Mirrored'&&mod(id,2)?-r(k):r(k)} ${q.kind==='Mirrored'&&mod(row,2)?-r(k):r(k)})"/>`); }
    defs=`<defs><clipPath id="edge"><rect x="${r(-half)}" y="${r(-half)}" width="${r(half*2)}" height="${r(half*2)}"/></clipPath><g id="cell"><g clip-path="url(#edge)"><g transform="translate(${-w/2} ${-h/2})">${behind?back:''}${body}</g></g></g></defs>\n`;
    if(behind) back=''; body=`<g transform="translate(${w/2} ${h/2}) rotate(${q.angle})">\n${cells.join('\n')}\n</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${defs}${back}\n${body}\n</svg>\n`;
}
/* ── a picture with nothing behind it: drawn on black and on white, and the difference is what is see-through ── */
function paperNode(id){ const n=nodeOf(id); if(!n) return null; if(n.type==='tile'){ const w=wireInto(id,'in'); return w?paperNode(w.from):null; } return n.type==='symbol'||n.type==='sticker'?wireInto(id,'behind')?null:n:null; }
function drawClear(c,u){
  const n=paperNode(G.show), was=n.p.paper, {width:w,height:h}=c, d=sheet(w,h,true), x=d.getContext('2d'), one=col=>{ n.p.paper=col; drawTo(d,u); return x.getImageData(0,0,w,h); };
  let A,B; try{ A=one('#000000'); B=one('#FFFFFF'); }finally{ n.p.paper=was; }
  const a=A.data, b=B.data; for(let i=0;i<a.length;i+=4){ const v=255-Math.max(0,((b[i]-a[i])+(b[i+1]-a[i+1])+(b[i+2]-a[i+2]))/3), k=v>0?255/v:0; a[i]*=k; a[i+1]*=k; a[i+2]*=k; a[i+3]=v; }
  const o=c.getContext('2d'); x.putImageData(A,0,0); o.clearRect(0,0,w,h); o.drawImage(d,0,0);
}
