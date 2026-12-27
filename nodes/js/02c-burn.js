/* ══════════════════════════════════════════════════════════════
   BURN — the edges of a picture burn into its own colours and go to
   fuzz. Ported from the Fuzzy Burn page (37_FUZZY BURN), with its sizes
   as a share of the picture's short side, so a look holds at any size,
   and its drift bent into circles, so it closes with the loop.
   Colours run from the inside (first) to the rim (last).
   ══════════════════════════════════════════════════════════════ */
/* Oval is how a new Burn starts. Original and Hazy are Fuzzy Burn's own */
const BURNS={
  Oval:{shape:'Oval',size:1.16,radius:14,inset:8,edge:15,feather:8.5,blur:5,burn:1,grain:.67,motion:'Radial',flow:1,speed:2,flip:false},
  Original:{shape:'Rect',size:.86,radius:14,inset:0,edge:10,feather:8,blur:3,burn:.85,grain:.34,motion:'Radial',flow:.85,speed:1,flip:false},
  Hazy:{shape:'Rect',size:.86,radius:8,inset:0,edge:6,feather:5,blur:10,burn:.87,grain:.34,motion:'Radial',flow:.85,speed:2,flip:false}
};
const drifts=p=>p.flow>0;
Object.assign(NODES,{
  burn:{group:'print',clear:true,edges:true,ins:[{k:'in'},{k:'behind',l:'Behind',free:true},{k:'pal',l:'Colours',free:true}],presets:()=>BURNS,
    params:[pick('shape','Shape',['Rect','Oval'],{def:'Oval'}), num('size','Size',1.16,.3,1.2,.01,pct), num('radius','Radius',14,0,50,1,null,{when:is('shape','Rect')}), num('inset','Inset',8,0,25,1),
      num('edge','Width',15,2,60,1), num('feather','Feather',8.5,0,20,.5,f1), num('blur','Blur',5,0,12,.5,f1), num('burn','Burn',1,0,1,.01,pct), num('grain','Grain',.67,0,1,.01,pct),
      pick('motion','Motion',['Radial','Fluid']), num('flow','Amount',1,0,1,.01,pct), num('speed','Speed',2,0,6,1,v=>'×'+f0(v),{when:drifts}),
      {k:'c',l:'Colours',t:'cols',max:8,bar:true,ends:['Inside','Rim'],def:['#F8DDBB','#E8935A','#A93A24','#36100F']}, tog('flip','Flip',false), col('paper','Background','#B0705F')],
    timed:p=>p.flow>0&&p.speed>0, sum:p=>[p.shape.toLowerCase(),p.motion.toLowerCase()],
    /* where the picture's own edges are: a photo shown whole does not reach the frame */
    extra:(n,p,L,w,h)=>{
      const m=Math.min(w,h), ax=w/m, ay=h/m, w0=n&&n.id&&wireInto(n.id,'in'), s=w0?nodeOf(w0.from):n&&n.from&&nodeOf(n.from); let b=[-ax/2,-ay/2,ax/2,ay/2];
      if(s&&s.type==='image'&&!(Math.abs(s.p.angle)>.01)){ const t=picTex(s.p.src);
        if(t){ const k=(s.p.fit==='Fill'?Math.max(ax/t.a,ay):Math.min(ax/t.a,ay))*s.p.zoom, x=(s.p.x-.5)*ax, y=(.5-s.p.y)*ay; const c=[Math.max(b[0],x-t.a*k/2),Math.max(b[1],y-k/2),Math.min(b[2],x+t.a*k/2),Math.min(b[3],y+k/2)]; if(c[2]-c[0]>.02&&c[3]-c[1]>.02) b=c; } }
      gl.uniform4f(L.uBox,(b[0]+b[2])/2,(b[1]+b[3])/2,(b[2]-b[0])/2,(b[3]-b[1])/2);
      const o=closeUp?1:G.h/h; gl.uniform1f(L.uOutScale,o); gl.uniform1f(L.uSuper,o>1.15?1:0); gl.uniform1f(L.uBare,bareOf?1:0);
    },
    frag:`uniform vec4 uBox; uniform float uOutScale,uSuper,uBare; float uGrainSeed;
    #define uGrainSize 1.
    ${GRAIN_GLSL}
    float bn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
    float bf(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*bn(p+40.); p*=2.03; a*=.5; } return s; }
    /* every colour has a say, weighted by how near it is, so they melt together and never meet at a seam.
       round: the last runs back into the first */
    vec3 ramp(float x,bool around){ float n=P_c_n,f=around?fract(x)*n:clamp(x,0.,1.)*(n-1.),ws=0.; vec3 c=vec3(0.);
      for(int i=0;i<int(n);i++){ float d=f-float(i); if(around) d-=n*floor(d/n+.5); float w=exp(-d*d*.7); c+=P_c[i]*w; ws+=w; } return c/ws; }
    vec3 photo(vec2 q,float r){                       /* q: a place in the picture. r: how far to blur */
      float px=1./min(uRes.x,uRes.y), l=max(0.,log2(r/px/4.)); vec2 e=max(uBox.zw-px*exp2(l)*.75,vec2(px));
      #define AT(v) toUv(clamp(v,uBox.xy-e,uBox.xy+e))
      if(r<px*.5) return in0(AT(q)).rgb;
      vec3 s=vec3(0.); for(int i=0;i<28;i++){ float a=float(i)*2.39996,k=sqrt((float(i)+.5)/28.)*r; s+=inL0(AT(q+k*vec2(cos(a),sin(a))),l).rgb; } return s/28.; }
    vec4 node(vec2 uv){
      vec2 p=toP(uv), o=p-uBox.xy*P_size, half_=uBox.zw*P_size; float m=2.*min(half_.x,half_.y), u=m*.01, px=1./min(uRes.x,uRes.y); vec2 b=max(half_-P_inset*u,vec2(.01)); float d;
      if(P_shape>.5){ float k0=length(o/b),k1=length(o/(b*b)); d=k0*(k0-1.)/max(k1,1e-5); }
      else { float r=min(P_radius*u,min(b.x,b.y)); vec2 q=abs(o)-b+r; d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float t=1.-smoothstep(0.,max(P_edge*u,px),-d), a=smoothstep(-max(P_feather*u,px),P_feather*u*.35+px,-d);    /* t: 1 at the rim, 0 inside */
      vec3 back=has1>.5?in1(uv).rgb:P_paper;       vec3 c=photo(p/P_size,P_blur*u*t/P_size), k; vec2 q=o/m*1.4; float D=.2*P_speed;
      if(P_flow>0.&&P_motion<.5){                     /* rings set out from inside and take turns at the rim */
        float x=t*.5-uT*P_speed+(bf(q+drift(D,0.))-.5)*.25; k=mix(ramp(P_flip>.5?1.-t:t,false),ramp(P_flip>.5?-x:x,true),P_flow); }
      else { float s=t; if(P_flow>0.){ vec2 w=vec2(bf(q+drift(D,0.)),bf(q+vec2(5.2,1.3)+drift(D,2.4))); s=mix(t,smoothstep(.22,.78,bf(q*1.2+2.4*w+drift(D*.6,4.))),P_flow*.75); }
        k=ramp(P_flip>.5?1.-s:s,false); }
      c=mix(c,k,smoothstep(0.,1.,t)*P_burn);
      uGrainSeed=1.; vec2 g=gl_FragCoord.xy*uOutScale; float gr=grainAt(g,0.)*P_grain*.18; c+=gr; if(uBare<.5) back=clamp(back+gr,0.,1.);   /* the same grain runs on across the background, unless there is to be none */
      a*=1.-(.5+grainAt(g,71.)*.5)*P_grain*.3*(1.-a);
      return vec4(mix(back,clamp(c,0.,1.),clamp(a,0.,1.)),a); }`}
});
NODES.burn.outs=[{k:'out'}];
