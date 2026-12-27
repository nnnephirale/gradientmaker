
/* ══════════════════════════════════════════════════════════════
   IMAGE STUDY — looks at a picture and writes down what makes it work:
   its colours and how much of each, where they sit, which way the shapes
   run, how sharp the edges are, whether they carry a pale rim, how heavy the
   grain is. Everything happens in the page; the picture is never uploaded.
   ══════════════════════════════════════════════════════════════ */
const MAPL=64, KMAX=7;
const labDist2=(a,i,b,j)=>{ const x=a[i]-b[j],y=a[i+1]-b[j+1],z=a[i+2]-b[j+2]; return x*x+y*y+z*z; };
const lch2lab=c=>[c.L,c.C*Math.cos(c.H*D),c.C*Math.sin(c.H*D)];
const lab2lch=(L,a,b)=>({L,C:Math.hypot(a,b),H:(Math.atan2(b,a)/D+360)%360});
const srcW=s=>s.naturalWidth||s.width, srcH=s=>s.naturalHeight||s.height;
function scratch(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
/* the cropped part of a picture as Oklab floats, long side = long */
function labOf(src,crop,long){
  const cw=Math.max(1,crop.w*srcW(src)), ch=Math.max(1,crop.h*srcH(src)), k=long/Math.max(cw,ch);
  const w=Math.max(2,Math.round(cw*k)), h=Math.max(2,Math.round(ch*k));
  const x=scratch(w,h).getContext('2d',{willReadFrequently:true});
  x.fillStyle='#fff'; x.fillRect(0,0,w,h);           /* see-through parts read as paper */
  x.imageSmoothingQuality='high';
  x.drawImage(src,crop.x*srcW(src),crop.y*srcH(src),cw,ch,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data, px=new Float32Array(w*h*3);
  for(let i=0,j=0;j<px.length;i+=4,j+=3){
    const o=lin2oklab(s2l(d[i]/255),s2l(d[i+1]/255),s2l(d[i+2]/255));
    px[j]=o[0]; px[j+1]=o[1]; px[j+2]=o[2];
  }
  return {w,h,px};
}
function blur1(src,w,h,sig){                         /* one plane, edges held */
  if(sig<0.15) return src;
  const r=Math.ceil(sig*2.6), k=[]; let s=0;
  for(let i=-r;i<=r;i++){ const v=Math.exp(-i*i/(2*sig*sig)); k.push(v); s+=v; }
  const t=new Float32Array(w*h), o=new Float32Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    let v=0; for(let i=-r;i<=r;i++) v+=k[i+r]*src[y*w+clamp(x+i,0,w-1)]; t[y*w+x]=v/s; }
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    let v=0; for(let i=-r;i<=r;i++) v+=k[i+r]*t[clamp(y+i,0,h-1)*w+x]; o[y*w+x]=v/s; }
  return o;
}

/* a poster shot on a table: step inside the plain border, twice if there is
   paper around the art as well. Only a clean rectangle counts as a frame, so
   an orange on a white ground keeps its ground. With several posters in the
   shot, the one whose own paper shows all the way round is the one on top. */
function findFrame(src){
  const {w,h,px}=labOf(src,{x:0,y:0,w:1,h:1},112);
  let R={x0:0,y0:0,x1:w,y1:h}, found=false;
  const ringOf=(r,n)=>{
    const ring=[];
    for(let x=r.x0+n;x<r.x1-n;x++) ring.push((r.y0+n)*w+x,(r.y1-1-n)*w+x);
    for(let y=r.y0+1+n;y<r.y1-1-n;y++) ring.push(y*w+r.x0+n,y*w+r.x1-1-n);
    const med=[0,1,2].map(c=>ring.map(i=>px[i*3+c]).sort((a,b)=>a-b)[ring.length>>1]);
    const flat=i=>labDist2(px,i*3,med,0)<0.0081;
    const part=lim=>ring.filter(i=>labDist2(px,i*3,med,0)<lim).length/ring.length;
    return {ring,flat,part:part(0.0081),even:part(0.0012)};
  };
  for(let pass=0;pass<3;pass++){
    const {ring,flat,part,even}=ringOf(R,0);
    /* a table top is truly even; the edges of a dark photo are only roughly so */
    if((pass?part:even)<0.6) break;
    const bg=new Uint8Array(w*h), q=ring.filter(flat); q.forEach(i=>bg[i]=1);
    while(q.length){
      const i=q.pop(), x=i%w, y=(i-x)/w;
      for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
        if(a<R.x0||a>=R.x1||b<R.y0||b>=R.y1) continue;
        const j=b*w+a; if(!bg[j]&&flat(j)){ bg[j]=1; q.push(j); }
      }
    }
    let best=0,B=null; const seen=[];                                /* the rectangle that holds most art, least border */
    const col=new Float32Array(w);
    for(let y0=R.y0;y0<R.y1;y0++){
      col.fill(0);
      for(let y=y0;y<R.y1;y++){
        let run=0,st=R.x0,rb=0,rr=null;
        for(let x=R.x0;x<R.x1;x++){
          col[x]+=bg[y*w+x]?-3:1;
          if(run<=0){ run=0; st=x; }
          run+=col[x];
          if(run>rb){ rb=run; rr={x0:st,y0,x1:x+1,y1:y+1}; }
        }
        if(!rr) continue;
        if(rb>best){ best=rb; B=rr; }
        if(pass===0&&!((y0|y)&1)) seen.push([rb,rr]);
      }
    }
    if(!B) break;
    let bp=0.8;
    seen.filter(c=>c[0]>best*0.45).forEach(([,r])=>{
      if(r.x1-r.x0<12||r.y1-r.y0<12) return;
      const p=ringOf(r,1).part; if(p>bp){ bp=p; B=r; }
    });
    const area=(B.x1-B.x0)*(B.y1-B.y0), was=(R.x1-R.x0)*(R.y1-R.y0);
    let art=0; for(let y=B.y0;y<B.y1;y++) for(let x=B.x0;x<B.x1;x++) art+=1-bg[y*w+x];
    if(area>was*0.96||area<w*h*0.04||art<area*0.9) break;
    R=B; found=true;
  }
  if(!found) return {x:0,y:0,w:1,h:1};
  const ix=(R.x1-R.x0)*0.035, iy=(R.y1-R.y0)*0.025;    /* a hair inside, past a crooked edge */
  return {x:(R.x0+ix)/w,y:(R.y0+iy)/h,w:(R.x1-R.x0-2*ix)/w,h:(R.y1-R.y0-2*iy)/h};
}

/* k-means in Oklab. Vivid pixels count for more, so a thin hot edge or a small
   bright accent earns its own colour. fixed = colours to keep, one more to find */
function findColours({px},fixed){
  const n=px.length/3, wt=new Float32Array(n), rnd=mulberry32(11), C=[];
  for(let i=0;i<n;i++) wt[i]=1+7*Math.hypot(px[i*3+1],px[i*3+2]);
  const near=new Float32Array(n).fill(1e9);
  const add=c=>{ C.push(c); for(let i=0;i<n;i++) near[i]=Math.min(near[i],labDist2(px,i*3,c,0)); };
  const draw=()=>{ let s=0; for(let i=0;i<n;i++) s+=near[i]*wt[i];
    let r=rnd()*s; for(let i=0;i<n;i++){ r-=near[i]*wt[i]; if(r<=0) return i; } return n-1; };
  const at=i=>[px[i*3],px[i*3+1],px[i*3+2]];
  const keep=fixed?fixed.length:0, K=fixed?keep+1:18;
  if(fixed){                                          /* only what the palette misses gets a say */
    fixed.forEach(add);
    for(let i=0;i<n;i++) wt[i]*=near[i]<0.0025?0.001:near[i];
  } else add(at(Math.floor(rnd()*n)));
  while(C.length<K){                                  /* the best of a few candidates */
    let bi=0,bg=-1;
    for(let t=0;t<6;t++){ const i=draw(),c=at(i); let g=0;
      for(let j=0;j<n;j+=5) g+=Math.max(0,near[j]-labDist2(px,j*3,c,0))*wt[j];
      if(g>bg){ bg=g; bi=i; } }
    add(at(bi));
  }
  const own=new Uint8Array(n);
  let share=[];
  for(let it=0;it<16;it++){
    const s=C.map(()=>[0,0,0,0,0]);
    for(let i=0;i<n;i++){
      let b=0,bd=1e9; for(let k=0;k<C.length;k++){ const d=labDist2(px,i*3,C[k],0); if(d<bd){ bd=d; b=k; } }
      own[i]=b; const o=s[b], w=wt[i]; o[0]+=w*px[i*3]; o[1]+=w*px[i*3+1]; o[2]+=w*px[i*3+2]; o[3]+=w; o[4]++;
    }
    s.forEach((o,k)=>{ if(k>=keep&&o[3]) C[k]=[o[0]/o[3],o[1]/o[3],o[2]/o[3]]; });
    share=s.map(o=>o[4]/n);
  }
  if(fixed) return C[C.length-1];
  let P=C.map((c,k)=>({c,s:share[k]})).filter(p=>p.s>0);
  /* fold together what the eye would call one colour. Size barely protects a
     colour, or a long run of pinks would crowd out a small patch of olive */
  for(;;){
    let bi=-1,bj=-1,bd=1e9;
    for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){
      const d=Math.sqrt(labDist2(P[i].c,0,P[j].c,0))*(0.75+Math.min(0.35,Math.min(P[i].s,P[j].s)*6));
      if(d<bd){ bd=d; bi=i; bj=j; } }
    if(P.length<=2||(bd>0.055&&P.length<=KMAX)) break;
    const a=P[bi],b=P[bj],s=a.s+b.s;
    P[bi]={c:a.c.map((v,i)=>(v*a.s+b.c[i]*b.s)/s),s}; P.splice(bj,1);
  }
  /* an average is always duller than what was averaged. Each colour is read
     again from its own pixels with the vivid ones leading, as the eye does */
  const F=P.map(()=>[0,0,0,0]);
  for(let i=0;i<n;i++){
    let b=0,bd=1e9; P.forEach((p,k)=>{ const d=labDist2(px,i*3,p.c,0); if(d<bd){ bd=d; b=k; } });
    const w=(0.03+Math.hypot(px[i*3+1],px[i*3+2]))**3, o=F[b];
    for(let c=0;c<3;c++) o[c]+=w*px[i*3+c]; o[3]+=w;
  }
  return F.filter(o=>o[3]).map(o=>[o[0]/o[3],o[1]/o[3],o[2]/o[3]]).sort((a,b)=>a[0]-b[0]);
}

/* where each colour sits: every pixel shares itself among the colours by
   nearness, then the shares are averaged down to the map */
function mapColours({w,h,px},C){
  const k=MAPL/Math.max(w,h), mw=Math.max(4,Math.round(w*k)), mh=Math.max(4,Math.round(h*k));
  const m=new Float32Array(mw*mh*8), cnt=new Float32Array(mw*mh), s=new Float32Array(8);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=(y*w+x)*3, o=Math.min(mh-1,Math.floor(y*mh/h))*mw+Math.min(mw-1,Math.floor(x*mw/w));
    let t=0; for(let c=0;c<C.length;c++){ const d=labDist2(px,i,C[c],0)+0.0006; s[c]=1/(d*d); t+=s[c]; }
    for(let c=0;c<C.length;c++) m[o*8+c]+=s[c]/t;
    cnt[o]++;
  }
  const b=new Uint8Array(m.length);
  for(let i=0;i<b.length;i++) b[i]=Math.round(255*m[i]/Math.max(1,cnt[i>>3]));
  return {mw,mh,map:b64(b)};
}
const b64=u8=>{ let s=''; for(let i=0;i<u8.length;i+=4096) s+=String.fromCharCode.apply(null,u8.subarray(i,i+4096)); return btoa(s); };
const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));

/* the way the shapes run (0 = upright), how much they agree, how sharp the
   edges are and how much of the picture is thin pale line */
function readForm({w,h,px}){
  const L=new Float32Array(w*h); for(let i=0;i<L.length;i++) L[i]=px[i*3];
  const B=blur1(L,w,h,1.2), W=blur1(L,w,h,4.5);
  let xx=0,yy=0,xy=0,mean=0,line=0; const g=[];
  for(let i=0;i<L.length;i++) mean+=B[i]; mean/=L.length;
  let v=0; for(let i=0;i<L.length;i++) v+=(B[i]-mean)**2;
  const sd=Math.sqrt(v/L.length)+0.02;
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
    const i=y*w+x, gx=B[i+1]-B[i-1], gy=B[i+w]-B[i-w];
    xx+=gx*gx; yy+=gy*gy; xy+=gx*gy; g.push(Math.hypot(gx,gy));
    line+=Math.max(0,B[i]-W[i]-0.02);
  }
  g.sort((a,b)=>a-b);
  const co=Math.hypot(xx-yy,2*xy)/(xx+yy+1e-9);
  /* the gradient crosses the shapes, so the shapes run a quarter turn from it */
  let dir=0.5*Math.atan2(2*xy,xx-yy)/D; if(dir>90) dir-=180; if(dir<-90) dir+=180;
  return {dir:co<0.06?0:dir,co,edge:g[Math.floor(g.length*0.93)]/sd,line:line/g.length/sd};
}
/* grain from the original pixels: what is left in the quietest tiles once the
   smooth part is taken away, and how far one speck reaches into the next */
function readGrain(src,crop){
  const N=Math.min(384,Math.floor(crop.w*srcW(src)),Math.floor(crop.h*srcH(src))), all=[];
  if(N<48) return {std:0,size:1};
  const x=scratch(N,N).getContext('2d',{willReadFrequently:true});
  for(const [u,v] of [[.25,.25],[.75,.25],[.5,.5],[.25,.75],[.75,.75]]){
    const X=clamp((crop.x+crop.w*u)*srcW(src)-N/2,0,srcW(src)-N), Y=clamp((crop.y+crop.h*v)*srcH(src)-N/2,0,srcH(src)-N);
    x.drawImage(src,Math.round(X),Math.round(Y),N,N,0,0,N,N);
    const d=x.getImageData(0,0,N,N).data, l=new Float32Array(N*N);
    for(let i=0;i<l.length;i++) l[i]=(d[i*4]*0.2126+d[i*4+1]*0.7152+d[i*4+2]*0.0722)/255;
    const b=blur1(l,N,N,2.2); for(let i=0;i<l.length;i++) l[i]-=b[i];
    for(let ty=0;ty+16<=N;ty+=16) for(let tx=0;tx+16<=N;tx+=16){
      let s=0,c=0;
      for(let j=ty;j<ty+16;j++) for(let i=tx;i<tx+15;i++){ const a=l[j*N+i]; s+=a*a; c+=a*l[j*N+i+1]; }
      all.push([Math.sqrt(s/240),c/(s+1e-9)]);
    }
  }
  all.sort((a,b)=>a[0]-b[0]);
  const q=all.slice(Math.floor(all.length*0.12),Math.floor(all.length*0.4));
  const mid=k=>q.reduce((s,a)=>s+a[k],0)/q.length;
  /* in a small picture leaves and pebbles are as fine as grain, so trust it less */
  const trust=clamp((Math.max(crop.w*srcW(src),crop.h*srcH(src))-350)/500);
  return {std:mid(0)*trust,size:clamp(1+2.2*mid(1),1,3)};
}

/* the whole study. src: any canvas/image/bitmap. fine: the same picture at
   full size, for the grain (a thumbnail has none left) */
function studyPicture(src,crop,fine){
  const P=labOf(src,crop,176), C=findColours(P), f=readForm(P), gr=fine?readGrain(fine,crop):null;
  const ar=crop.w*srcW(src)/(crop.h*srcH(src));
  const look={direction:Math.round((f.dir+360)%360), stretch:snap(clamp(1.4+f.co*3.4,1,6),.01),
    edge:snap(clamp(0.16+f.edge*0.32,.1,.7),.01), rim:snap(clamp((f.line-0.012)*7,0,.9),.01)};
  if(gr){
    look.grain=snap(clamp((gr.std-0.003)*18,0,.6),.01);
    look.grainSize=snap(clamp(gr.size**.35*Math.max(S.outW,S.outH)/Math.max(crop.w*srcW(fine),crop.h*srcH(fine)),1,3),.01);
  }
  return {ref:{...mapColours(P,C),k:C.length,ar,src:C.map(c=>[...c].map(v=>+v.toFixed(4))),crop},
          colors:C.map(c=>{ const q=lab2lch(...c); return lch2hex(q.L,q.C,q.H).hex; }),look,read:{...f,...gr}};
}

/* ── studies made without a picture: a fire of our own, painted by noise and
   put through the same map, so the style has something to show from the start */
function madeStudy(name){
  const p=PRESETS.image[name], w=112,h=112, rnd=mulberry32(p.seed), px=new Float32Array(w*h*3);
  const cols=p.c.map(x=>lch2lab(hex2lch(x))), G=new Float32Array(33*33*2).map(()=>rnd()*2-1);
  const at=(x,y,o)=>{ const i=((x%33)+33)%33, j=((y%33)+33)%33; return G[(j*33+i)*2+o]; };
  const vn=(x,y,o)=>{ const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
    return (at(i,j,o)*(1-u)+at(i+1,j,o)*u)*(1-v)+(at(i,j+1,o)*(1-u)+at(i+1,j+1,o)*u)*v; };
  /* a few standing shapes, warm at the core, brightest just under the skin */
  const bodies=Array.from({length:p.bodies},()=>({x:rnd(),y:.35+rnd()*.7,r:.07+rnd()*.11,t:2.0+rnd()*1.6}));
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const u=x/w, v=y/h, wob=vn(u*3,v*2+4,0)*.10;
    let t=p.base+p.rise*v+.30*vn(u*7+wob*9,v*2.1,0)+.18*vn(u*13,v*4+7,1);
    for(const b of bodies){
      const d=Math.hypot((u-b.x+wob*.5)/b.r,(v-b.y)/(b.r*b.t)), skin=Math.exp(-((d-.92)**2)/.05), core=Math.exp(-d*d*2.4);
      t=t*(1-.7*skin)+.97*.7*skin; t=t*(1-.8*core)+p.core*.8*core;
    }
    const s=clamp(t)*(cols.length-1), k=Math.min(Math.floor(s),cols.length-2), f=s-k, i=(y*w+x)*3;
    for(let c=0;c<3;c++) px[i+c]=cols[k][c]+(cols[k+1][c]-cols[k][c])*f;
  }
  return {...mapColours({w,h,px},cols),k:cols.length,ar:1,src:cols.map(c=>c.map(v=>+v.toFixed(4))),crop:null,thumb:null,made:name};
}

/* the map as drawn: Detail decides how much of the small stuff survives */
let mapMemo={};
function drawnMap(R,detail){
  if(mapMemo.map===R.map&&mapMemo.d===detail) return mapMemo.out;
  const b=unb64(R.map), n=R.mw*R.mh, sig=7*Math.pow(1-detail,1.6), o=new Uint8Array(n*8);
  for(let c=0;c<R.k;c++){
    const pl=new Float32Array(n); for(let i=0;i<n;i++) pl[i]=b[i*8+c];
    const q=blur1(pl,R.mw,R.mh,sig); for(let i=0;i<n;i++) o[i*8+c]=Math.round(q[i]);
  }
  mapMemo={map:R.map,d:detail,out:b64(o)};
  return mapMemo.out;
}
/* one colour per map slot. With the palette the study found, each colour keeps
   its place however far it is repainted. Any other palette (one colour, a
   pasted list, colours brought from another style) is laid over dark → light. */
function imageStops(lch){
  const R=S.ref, k=R.k;
  if(S.mode!=='single'&&lch.length===k) return lch.map(c=>lch2hex(c.L,c.C,c.H));
  let pal=S.mode==='single'
    ? buildFamily(lch[0],{tones:k,range:0.10+S.depth*0.75,hueShift:S.hueShift})
    : lch.slice();
  pal=pal.sort((a,b)=>a.L-b.L).map(lch2lab);
  const rank=R.src.map((c,i)=>[c[0],i]).sort((a,b)=>a[0]-b[0]), out=[];
  rank.forEach(([,i],r)=>{
    const u=k<2?0:r/(k-1)*(pal.length-1), j=Math.min(Math.floor(u),Math.max(0,pal.length-2)), f=pal.length<2?0:u-j;
    const q=lab2lch(...pal[j].map((v,c)=>v+((pal[j+1]||pal[j])[c]-v)*f));
    out[i]=lch2hex(q.L,q.C,q.H);
  });
  return out;
}
function imageParams(){
  const R=S.ref, lab=new Array(24).fill(0);
  STOPS.slice(0,8).forEach((s,i)=>lch2lab(s).forEach((v,c)=>lab[i*3+c]=+v.toFixed(4)));
  const top=STOPS.reduce((a,b)=>b.L>a.L?b:a), t=lch2lab(top);
  return {map:drawnMap(R,S.form),mw:R.mw,mh:R.mh,ar:R.ar,lab,hi:[Math.min(.985,t[0]+.07),t[1]*.55,t[2]*.55],
    like:S.like,melt:S.melt,stretch:S.stretch,edge:S.edge,rim:S.rim,angle:S.direction,
    grain:S.grain*0.22,grainType:S.grainType,grainSize:S.grainSize,seed:(S.seed%1000)/10,speed:S.speed,loop:loopLen()};
}
