/* ══════════════════════════════════════════════════════════════
   NODES — every node the editor offers: its inputs, its settings and
   the shader that paints it. To add one, add an entry here and its name in
   02b-words.js; the menu,
   the settings panel, the sockets and the saving all follow from it.
   A setting marked cyc goes round (0 and 1 look the same), so a signal
   can run it from one end to the other and the loop still closes.
   ══════════════════════════════════════════════════════════════ */
const f0=v=>String(Math.round(v)), f1=v=>v.toFixed(1), f2=v=>v.toFixed(2), pct=v=>String(Math.round(v*100)), deg=v=>Math.round(v)+'°';
const num=(k,l,def,min,max,step,f,o)=>({k,l,t:'num',def,min,max,step,f:f||(step>=1?f0:f2),...o});
const pick=(k,l,opts,o)=>({k,l,t:'pick',opts,def:opts[0],...o});
const tog=(k,l,def,o)=>({k,l,t:'tog',def,...o});
const col=(k,l,def,o)=>({k,l,t:'col',def,...o});
const PHASE=num('phase','Cycle',0,0,1,.005,pct,{cyc:true});
const X=num('x','Across',.5,-.5,1.5,.005,pct), Y=num('y','Down',.5,-.5,1.5,.005,pct);
const SEED=num('seed','Seed',1,0,99,1), SPEED=(v)=>num('speed','Speed',v,0,2,.01,f2);
const MAP={k:'map',l:'Where'};
const is=(k,...v)=>p=>v.includes(p[k]);
const GROUPS=[['make','Make'],['bend','Bend'],['blend','Combine'],['tone','Tone and colour'],['print','Print'],['move','Move']];

const NODES={
  /* ── make ── */
  pattern:{group:'make',ins:[],
    params:[pick('kind','Shape',['Ridge','Ramp','Rings','Rays','Noise']),
      num('rep','Repeat',1,.5,24,.1,f1), num('angle','Angle',90,-180,180,1,deg,{when:is('kind','Ridge','Ramp','Rays')}), PHASE,
      num('sharp','Sharpness',0,0,1,.01,pct), X, Y, {...SEED,when:is('kind','Noise')}],
    timed:p=>p.kind==='Noise', sum:p=>[p.kind.toLowerCase(),'×'+f1(p.rep)],
    frag:`vec4 node(vec2 uv){
      vec2 p=toP(uv)-at(P_x,P_y); float a=radians(P_angle),v; vec2 d=vec2(cos(a),sin(a));
      float t=dot(p,d)/dot(abs(d),asp())+.5, ph=P_phase;
      if(P_kind<.5) v=1.-abs(fract(t*P_rep-ph)*2.-1.);   /* a tent, not a wave: no flat top for ripples to get lost in */
      else if(P_kind<1.5) v=fract(t*P_rep-ph);
      else if(P_kind<2.5) v=.5+.5*cos(TAU*(length(p)/length(asp())*P_rep-ph));
      else if(P_kind<3.5) v=.5+.5*cos((atan(p.y,p.x)-a)*max(1.,floor(P_rep+.5))-TAU*ph);
      else v=.5+1.15*fbm(p*(1.+P_rep)+P_seed*7.1+drift(.18,0.));
      v=clamp((v-.5)/max(1.-P_sharp,.012)+.5,0.,1.);
      return vec4(vec3(v),1.); }`},
  waves:{group:'make',ins:[],
    params:[pick('plate','Plate',['Round','Square']), pick('show','Show',['Lines','Swells'],{def:'Swells'}),
      num('r1','Rings',6,1,14,.05,f1), num('s1','Spokes',4,0,16,1), num('t1','Turn',0,0,1,.005,pct,{cyc:true}),
      num('mix','Second wave',1,0,1,.01,pct), num('r2','Rings 2',3,1,14,.05,f1), num('s2','Spokes 2',8,0,16,1), num('t2','Turn 2',0,0,1,.005,pct,{cyc:true}),
      num('width','Line',.25,.01,.5,.005,pct), num('size','Size',.92,.3,2,.01,pct), PHASE],
    sum:p=>[p.plate.toLowerCase(),f1(p.r1)+'/'+f0(p.s1),f1(p.r2)+'/'+f0(p.s2)],
    frag:`float bes(float n,float x){ float s=0.; for(int i=0;i<36;i++){ float a=(float(i)+.5)*PI/36.; s+=cos(n*a-x*sin(a)); } return s/36.; }
    float wave(vec2 p,float r,float s,float t){
      s=floor(s+.5);
      if(P_plate<.5){ float x=length(p)*PI*(r+s*.5); return bes(s,x)*sqrt(1.+x)*cos(s*atan(p.y,p.x)+TAU*t); }
      p=(rot(TAU*t)*p)*.5+.5; r+=.0; float n=r,m=s+1.; if(abs(n-m)<.01) m+=1.;
      return cos(n*PI*p.x)*cos(m*PI*p.y)-cos(m*PI*p.x)*cos(n*PI*p.y); }
    vec4 node(vec2 uv){
      vec2 p=toP(uv)*2./P_size; float r=P_plate<.5?length(p):max(abs(p.x),abs(p.y));
      float v=wave(p,P_r1,P_s1,P_t1)*cos(TAU*P_phase*.0)+P_mix*wave(p,P_r2,P_s2,P_t2)*cos(TAU*P_phase);
      float w=P_width, l=P_show<.5?pow(w*w/(v*v+w*w),1.4):clamp(abs(v)*(.5+w*2.),0.,1.);
      float e=3./min(uRes.x,uRes.y);
      return vec4(vec3(l*(1.-smoothstep(1.-e*2.,1.,r))),1.); }`},
  /* the Studio's four styles in one node. STYLES below holds how each one starts;
     a setting shows only for the styles that use it */
  gradient:{group:'make',ins:[],base:p=>STYLES[p&&p.style]||STYLES.Soft, presets:p=>PRESETS[p.style.toLowerCase()],
    params:[pick('style','Style',['Soft','Flow','Sky','Thermal'],{to:restyle}), {k:'c',l:'Colours',t:'cols',max:p=>p.style==='Thermal'?THERMAL_MAX:CMAX,def:[]},
      pick('shape','Shape',['Drops','Field'],{when:is('style','Thermal')}),
      num('direction','Direction',0,-180,180,1,deg,{cyc:true,when:is('style','Soft','Flow','Sky')}), num('depth','Depth',.3,0,1,.01,pct,{when:is('style','Soft')}), num('softness','Softness',.45,0,1,.01,pct,{when:is('style','Soft')}),
      num('scatter','Scatter',.8,0,1,.01,pct,{when:is('style','Soft')}), num('bloom','Highlight',.6,0,1,.01,pct,{when:is('style','Soft')}), num('warp','Warp',.1,0,1,.01,pct,{when:is('style','Soft')}),
      ...[num('scale','Scale',1,.3,4,.01,f2), num('stretch','Stretch',2.4,1,6,.01,f2), num('fwarp','Warp',1.9,0,4,.01,f2), num('contrast','Contrast',1.1,.5,2.2,.01,f2),
        num('folds','Folds',2.2,.5,6,.01,f2), num('detail','Detail',3.2,1,6,.01,f2), num('sheen','Sheen',.35,0,1,.01,pct)].map(q=>({...q,when:is('style','Flow','Sky')})),
      num('size','Size',1,.4,2.5,.01,f2,{when:is('style','Thermal')}), num('rings','Rings',1,.3,5,.01,f2,{when:is('style','Thermal')}), num('sweep','Sweep',0,0,1,.01,pct,{when:is('style','Thermal')}),
      num('wobble','Wobble',.3,0,1,.01,pct,{when:is('style','Thermal')}), num('angle','Direction',0,0,360,1,deg,{cyc:true,when:is('style','Thermal')}),
      {...SPEED(.3),when:is('style','Flow','Sky','Thermal')}, num('seed','Seed',7412,0,9999,1)],
    timed:p=>p.style!=='Soft'&&p.speed>0,
    sum:p=>[p.style.toLowerCase(),p.style==='Soft'?p.c.length+' colour'+(p.c.length>1?'s':''):p.style==='Thermal'?'rings '+f1(p.rings):'warp '+f1(p.fwarp)],
    draw:(p,w,h,u,s)=>p.style==='Soft'?drawSoft(p,w,h):p.style==='Thermal'?drawHeat(p,w,h,u,s):drawFlow(p,w,h,u,s,p.style==='Sky')},
  image:{group:'make',ins:[],
    params:[{k:'src',l:'Picture',t:'pic',def:null}, pick('fit','Fit',['Fill','Whole']), num('zoom','Zoom',1,.2,6,.01,f2), X, Y, num('angle','Turn',0,-180,180,1,deg), tog('grey','Grey',false)],
    sum:p=>[p.src?p.fit.toLowerCase():'no picture yet'],
    extra:(n,p,L)=>{ const t=picTex(p.src); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,t?t.tex:BLANK); gl.uniform1i(L.tImg,8); gl.uniform1f(L.uA,t?t.a:0); },
    frag:`uniform sampler2D tImg; uniform float uA;
    vec4 node(vec2 uv){
      if(uA<=0.){ vec2 q=toP(uv)*8.; float c=mod(floor(q.x)+floor(q.y),2.); return vec4(vec3(.42+.05*c),1.); }
      vec2 a=asp(); vec2 s=vec2(uA,1.); float k=P_fit<.5?max(a.x/s.x,a.y/s.y):min(a.x/s.x,a.y/s.y); s*=k*P_zoom;
      vec2 q=(rot(radians(P_angle))*(toP(uv)-at(P_x,P_y)))/s+.5;
      if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return vec4(1.);
      vec3 c=texture(tImg,q).rgb; return vec4(P_grey>.5?vec3(luma(c)):c,1.); }`},

  /* ── bend ── */
  ripple:{group:'bend',ins:[{k:'in'},MAP],
    params:[num('amount','Amount',.07,0,.4,.002,v=>(v*100).toFixed(1)), num('rings','Rings',5,.5,24,.1,f1), PHASE, X, {...Y,def:1.15}, num('fade','Fade',0,0,6,.05,f1)],
    sum:p=>['×'+f1(p.rings),(p.amount*100).toFixed(1)],
    frag:`vec4 node(vec2 uv){ vec2 p=toP(uv),d=p-at(P_x,P_y); float r=length(d); vec2 n=r>1e-4?d/r:vec2(0.);
      p+=n*sin(TAU*(r*P_rings-P_phase))*P_amount*mapv(uv)*exp(-r*P_fade); return in0(toUv(p)); }`},
  warp:{group:'bend',ins:[{k:'in'},MAP],
    params:[num('amount','Amount',.35,0,1.5,.01,pct), num('scale','Scale',1.2,.2,8,.05,f1), num('fold','Fold',.6,0,2,.01,pct), num('drift','Drift',.4,0,1,.01,pct), SEED],
    timed:p=>p.drift>0, sum:p=>[pct(p.amount),'scale '+f1(p.scale)],
    frag:`vec4 node(vec2 uv){ vec2 p=toP(uv),q=p*P_scale+P_seed*3.7; float k=P_drift*.5;
      vec2 a=vec2(fbm(q+drift(k,0.)),fbm(q+vec2(5.2,1.3)+drift(k,2.1)));
      vec2 b=vec2(fbm(q+a*P_fold*4.+vec2(1.7,9.2)+drift(k,4.)),fbm(q+a*P_fold*4.+vec2(8.3,2.8)+drift(k,5.3)));
      return in0(toUv(p+b*P_amount*mapv(uv))); }`},
  mirror:{group:'bend',ins:[{k:'in'}],
    params:[pick('kind','Kind',['Across','Down','Both','Kaleido']), num('slices','Slices',6,2,24,1,null,{when:is('kind','Kaleido')}),
      num('turn','Turn',0,0,1,.005,pct,{cyc:true}), num('zoom','Zoom',1,.2,5,.01,f2), X, Y],
    sum:p=>[p.kind.toLowerCase(),...(p.kind==='Kaleido'?['×'+f0(p.slices)]:[])],
    frag:`vec4 node(vec2 uv){ vec2 p=toP(uv);
      if(P_kind<.5) p.x=abs(p.x); else if(P_kind<1.5) p.y=abs(p.y); else if(P_kind<2.5) p=abs(p);
      else { float n=TAU/max(2.,floor(P_slices+.5)),t=atan(p.y,p.x)-PI*.5,r=length(p); t=abs(mod(t+n*.5,n)-n*.5)+PI*.5; p=r*vec2(cos(t),sin(t)); }
      return in0(toUv(rot(TAU*P_turn)*p/P_zoom+at(P_x,P_y))); }`},
  bars:{group:'bend',ins:[{k:'in'},MAP],
    params:[num('count','Bars',14,2,90,1), num('angle','Angle',0,-90,90,1,deg), num('shade','Shade',.65,0,1,.01,pct), num('curve','Curve',0,-1.5,1.5,.01,pct),
      num('slide','Slide',0,0,1,.01,pct), num('brick','Bricks',0,0,1,.01,pct), num('stretch','Stretch',1,.1,4,.01,f2), PHASE, SEED],
    sum:p=>['×'+f0(p.count),deg(p.angle)],
    frag:`vec4 node(vec2 uv){ mat2 R=rot(radians(P_angle)); vec2 q=R*toP(uv);
      float n=floor(P_count+.5), y=q.y*n+P_curve*q.x*q.x*n+P_phase+.5, id=floor(y), f=y-id;
      float key=mod(id-0.,997.)+P_seed*13.; float cy=(id-P_phase)/n-P_curve*q.x*q.x;
      float x=q.x+(h1(vec2(key,3.))-.5)*P_slide;
      if(P_brick>0.){ float L=mix(.03,.4,P_brick)*(.6+.8*h1(vec2(key,9.))),o=h1(vec2(key,5.))*L; x=(floor((x+o)/L)+.5)*L-o; }
      vec3 c=in0(toUv(vec2(x/P_stretch,cy)*R)).rgb;
      c*=mix(1.,smoothstep(0.,1.,f)*1.12,P_shade*mapv(uv));
      return vec4(c,1.); }`},

  /* ── combine ── */
  mix:{group:'blend',ins:[{k:'a',l:'A'},{k:'b',l:'B'},{k:'mask',l:'Where'}],
    params:[pick('mode','Mode',['Difference','Normal','Add','Screen','Multiply','Darken','Lighten','Overlay'],{list:true}), num('amount','Amount',1,0,1,.01,pct)],
    sum:p=>[p.mode.toLowerCase(),pct(p.amount)],
    frag:`vec4 node(vec2 uv){ vec3 a=in0(uv).rgb,b=in1(uv).rgb,c;
      if(has0<.5) return vec4(b,1.); if(has1<.5) return vec4(a,1.);
      if(P_mode<.5) c=abs(a-b); else if(P_mode<1.5) c=b; else if(P_mode<2.5) c=a+b; else if(P_mode<3.5) c=1.-(1.-a)*(1.-b);
      else if(P_mode<4.5) c=a*b; else if(P_mode<5.5) c=min(a,b); else if(P_mode<6.5) c=max(a,b);
      else c=mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,a));
      return vec4(clamp(mix(a,c,P_amount*mapv(uv)),0.,1.),1.); }`},

  /* ── tone and colour ── */
  adjust:{group:'tone',ins:[{k:'in'}],
    params:[pick('kind','Kind',['Levels','Bands','Steps']),
      num('low','Low',.15,0,1,.005,f2,{when:is('kind','Levels')}), num('high','High',.85,0,1,.005,f2,{when:is('kind','Levels')}), num('gamma','Middle',1,.2,4,.01,f2,{when:is('kind','Levels')}),
      num('n','Repeat',3,1,16,.1,f1,{when:is('kind','Bands','Steps')}), {...PHASE,when:is('kind','Bands')}, tog('inv','Invert',false)],
    sum:p=>[p.kind.toLowerCase(),p.kind==='Levels'?f2(p.low)+'–'+f2(p.high):'×'+f1(p.n),...(p.inv?['inverted']:[])],
    frag:`vec4 node(vec2 uv){ vec3 c=clamp(in0(uv).rgb,0.,1.);
      if(P_kind<.5) c=pow(clamp((c-P_low)/(abs(P_high-P_low)<.004?.004:P_high-P_low),0.,1.),vec3(1./P_gamma));
      else if(P_kind<1.5) c=1.-abs(fract(c*P_n*.5+P_phase)*2.-1.);
      else { float n=max(2.,floor(P_n+1.5)); c=min(floor(c*n),n-1.)/(n-1.); }
      return vec4(P_inv>.5?1.-c:c,1.); }`},
  blur:{group:'tone',ins:[{k:'in'},MAP],passes:2,
    params:[pick('kind','Kind',['Glow','Blur','Edges']), num('radius','Radius',.03,.001,.2,.001,v=>(v*100).toFixed(1)), num('strength','Strength',.9,0,3,.01,pct,{when:is('kind','Glow','Edges')})],
    sum:p=>[p.kind.toLowerCase(),(p.radius*100).toFixed(1)],
    frag:`vec3 src(vec2 uv,float l){
      if(P_kind<1.5) return inL0(uv,l).rgb;
      vec2 e=max(1.5,min(uRes.x,uRes.y)*.0022)/uRes; vec3 a=in0(uv+vec2(e.x,0.)).rgb-in0(uv-vec2(e.x,0.)).rgb,b=in0(uv+vec2(0.,e.y)).rgb-in0(uv-vec2(0.,e.y)).rgb;
      return clamp(sqrt(a*a+b*b)*1.6,0.,1.); }
    vec4 node(vec2 uv){
      float st=P_radius*min(uRes.x,uRes.y)/8.*(uPass>.5?mapv(uv):1.), l=max(0.,log2(max(st,1.))); vec2 d=(uPass<.5?vec2(1,0):vec2(0,1))*st/uRes;
      vec3 s=vec3(0.); float n=0.;
      for(int i=-8;i<=8;i++){ float x=float(i),g=exp(-x*x/22.); s+=g*(uPass<.5?src(uv+d*x,l):textureLod(tPrev,uv+d*x,l).rgb); n+=g; }
      s/=n; if(uPass<.5) return vec4(s,1.);
      if(P_kind<.5){ vec3 a=in0(uv).rgb; s=1.-(1.-a)*(1.-clamp(s*P_strength,0.,1.)); }
      else if(P_kind>1.5) s=clamp(src(uv,0.)*.55+s*P_strength*2.,0.,1.);
      return vec4(s,1.); }`},
  colour:{group:'tone',ins:[{k:'in'}],
    sets:()=>PALETTES,
    params:[{k:'c',l:'Colours',t:'cols',lab:true,bar:true,def:['#07051c','#2a16a8','#8b2fd0','#f06cc8','#fff1e0']},
      num('rep','Repeat',1,.25,8,.05,f2), PHASE, tog('hard','Hard edges',false)],
    sum:p=>[p.c.length+' colours','×'+f1(p.rep)],
    frag:LAB_GLSL+`
    vec4 node(vec2 uv){ float v=clamp(luma(in0(uv).rgb),0.,1.), n=P_c_n;
      float t=1.-abs(mod(v*P_rep+P_phase*2.,2.)-1.);
      float k=P_hard>.5?min(floor(t*n),n-1.):t*(n-1.); int i=int(floor(k)),j=min(i+1,int(n)-1);
      return vec4(lab2srgb(mix(P_c[i],P_c[j],smoothstep(0.,1.,k-float(i)))),1.); }`},
  grain:{group:'tone',close:true,ins:[{k:'in'}],
    params:[pick('kind','Kind',['Fine','Colour','Speckle']), num('amount','Amount',.3,0,1,.01,pct), num('size','Size',1,.05,4,.01,f2)],
    timed:()=>true, sum:p=>[p.kind.toLowerCase(),pct(p.amount)],
    extra:(n,p,L,w,h)=>{ const o=closeUp?1:G.h/h; gl.uniform1f(L.uOutScale,o); gl.uniform1f(L.uSuper,o>1.15?1:0); },
    frag:`uniform float uOutScale,uSuper; float uGrainSeed; 
    #define uGrainSize P_size
    ${GRAIN_GLSL}
    vec4 node(vec2 uv){ uGrainSeed=floor(uT*uLoopS*12.+.01)*1.618; vec3 c=in0(uv).rgb; vec2 o=gl_FragCoord.xy*uOutScale; float a=grainAt(o,0.); vec3 g=vec3(a);
      if(P_kind>.5&&P_kind<1.5) g=vec3(a,grainAt(o,71.),grainAt(o,137.)); else if(P_kind>1.5) g=vec3(sign(a)*smoothstep(.34,.78,abs(a))*2.1);
      return vec4(clamp(c+g*P_amount*.22,0.,1.),1.); }`},

  /* ── print ── */
  screen:{group:'print',close:true,ins:[{k:'in'}],outs:[{k:'dots'},{k:'inverse',l:'Inverse'}],
    params:[pick('kind','Shape',['Dots','Lines','Diamonds']), num('density','Density',90,10,260,1), num('angle','Angle',15,-90,90,1,deg), num('soft','Softness',.12,0,1,.01,pct), num('boil','Jitter',.15,0,1,.01,pct)],
    timed:p=>p.boil>0, sum:p=>[p.kind.toLowerCase(),f0(p.density),deg(p.angle)],
    frag:`vec4 node(vec2 uv){ float m=min(uRes.x,uRes.y); vec2 q=rot(radians(P_angle))*toP(uv)*P_density; vec2 c=floor(q);
      vec2 f=q-c-.5+(h2(c+floor(uT*uLoopS*8.+.01)*17.3)-.5)*P_boil*.45;
      float v=clamp(luma(inL0(uv,max(0.,log2(m/P_density)-2.)).rgb),0.,1.), s;
      if(P_kind<.5) s=.5+.25*(cos(TAU*f.x)+cos(TAU*f.y)); else if(P_kind<1.5) s=.5+.5*cos(TAU*f.y); else s=1.-abs(f.x)-abs(f.y);
      float w=min(.5,1.6*P_density/m)+P_soft*.35;
      return vec4(vec3(smoothstep(-w,w,mix(-w,1.+w,v)-(1.-s))),1.); }`},
  layers:{group:'print',
    ins:[1,2,3,4].map(i=>({k:'l'+i,l:'Ink '+i,ink:'i'+i,on:'on'+i,def:'1.,1.,1.'})), presets:()=>INKS,
    params:[pick('press','Press',['Riso','Clean']), col('paper','Paper','#FAF8F2'),
      col('i1','Ink 1','#2F62B5',{on:'on1'}), col('i2','Ink 2','#EA4C8B',{on:'on2'}), col('i3','Ink 3','#F6E500',{on:'on3'}), col('i4','Ink 4','#1C1C1C',{on:'on4'}),
      ...[1,2,3,4].map(i=>tog('on'+i,'Ink '+i,true,{hide:true})),
      num('cover','Coverage',.94,.2,1,.01,pct), num('shift','Misprint',.25,0,1,.01,pct,{when:is('press','Riso')}), num('grain','Ink grain',.45,0,1,.01,pct,{when:is('press','Riso')})],
    sum:p=>[p.press.toLowerCase()],
    frag:`vec3 ink(vec3 c,vec3 k,vec4 s,vec2 uv,float i){
        float d=1.-clamp(luma(s.rgb),0.,1.); vec2 g=toP(uv)*620.+i*91.7;
        if(P_press<.5){ float a=ns(g)*.9+ns(g*.31)*.7+ns(g*.05)*.35; d*=clamp(1.-P_grain*(.30+a*1.15),0.,1.); }
        d*=P_cover; float body=.8*(1.-smoothstep(.3,.6,luma(k)));             /* dark inks have some body, so overprints lean to them and not to brown */
        return mix(c*mix(vec3(1.),k,d),k,d*body*(1.-luma(c))); }
      vec2 sh(float i){ return P_press<.5?P_shift*.011*vec2(cos(i*2.4+.6),sin(i*2.4+.6))/asp():vec2(0.); }
      vec4 node(vec2 uv){ vec3 c=P_paper;
        if(has2*P_on3>.5) c=ink(c,P_i3,in2(uv+sh(2.)),uv,2.); if(has1*P_on2>.5) c=ink(c,P_i2,in1(uv+sh(1.)),uv,1.);
        if(has0*P_on1>.5) c=ink(c,P_i1,in0(uv),uv,0.); if(has3*P_on4>.5) c=ink(c,P_i4,in3(uv+sh(3.)),uv,3.);
        if(P_press<.5) c*=1.-.035*P_grain*(.5+ns(toP(uv)*300.));
        return vec4(c,1.); }`},

  /* ── move ── */
  signal:{group:'move',ins:[],sig:true,
    params:[pick('kind','Shape',['Wave','Ramp','Ease','Steps','Wander'],{list:true}), num('times','Times per loop',1,1,12,1), num('n','Steps',4,2,16,1,null,{when:is('kind','Steps')}), {...PHASE,l:'Start'}, {...SEED,when:is('kind','Wander')}],
    sum:p=>[p.kind.toLowerCase(),'×'+f0(p.times)]}
};
/* how each Gradient style starts out */
const wrapDeg=v=>v>180?v-360:v, SILKY=({scale,fwarp,stretch,angle,detail,speed,contrast,sheen,folds})=>({scale,fwarp,stretch,direction:angle,detail,speed,contrast,sheen,folds});
const STYLES={
  Soft:{style:'Soft',c:PRESETS.soft.Butterfly.c,direction:-160,depth:.3,softness:.45,scatter:.8,bloom:.6,warp:.1},
  Flow:{style:'Flow',c:PRESETS.flow.Amethyst.c,...SILKY(SILK)},
  Sky:{style:'Sky',c:PRESETS.sky.Daydream.c,...SILKY(SKY)},
  Thermal:{style:'Thermal',c:PRESETS.thermal.Ember.c,shape:'Drops',size:1,rings:1,sweep:0,wobble:.3,angle:0,speed:.45}
};
/* another style, never with the last one's sliders. Each style remembers how it
   was left. Colours come along only if they were chosen by hand */
function restyle(p,v){
  if(v===p.style) return p; const mine=NODES.gradient.params.filter(q=>!['style','seed'].includes(q.k)&&(!q.when||q.when(p))).map(q=>q.k), same=c=>c.join()===p.c.join();
  const kept={...p.kept,[p.style]:Object.fromEntries(mine.map(k=>[k,p[k]]))}, was=kept[v]; delete kept[v];
  const stock=[STYLES[p.style],...Object.values(PRESETS[p.style.toLowerCase()])].some(x=>same(x.c));
  return structuredClone({...p,...(was||STYLES[v]),...(was||stock?{}:{c:p.c}),style:v,kept});
}
const INKS={
  Primary:{paper:'#FAF8F2',i1:'#2F62B5',i2:'#EA4C8B',i3:'#F6E500',i4:'#1C1C1C'},
  Harbour:{paper:'#F4EFE4',i1:'#0F4C6B',i2:'#FF6A4D',i3:'#7CC7B2',i4:'#1B2430'},
  Orchard:{paper:'#FBF6E9',i1:'#1E7B4F',i2:'#FF7A2F',i3:'#FFD23F',i4:'#5A2A1E'},
  Night:  {paper:'#EFEAF6',i1:'#3B2A9B',i2:'#FF5FA8',i3:'#35C6E8',i4:'#120B2E'},
  Brick:  {paper:'#F6F0E6',i1:'#7A2230',i2:'#F0563A',i3:'#F3B53A',i4:'#22314F'},
  Mint:   {paper:'#FFFFFF',i1:'#1D8A8A',i2:'#F178B6',i3:'#C6E03A',i4:'#2B2B2B'}
};
for(const d of Object.values(NODES)) d.outs=d.outs||[{k:'out'}];
/* p: for a node with a base (Gradient), which style to start from */
const defaultsOf=(type,p)=>{ const d=NODES[type]; return {...Object.fromEntries(d.params.map(q=>[q.k,Array.isArray(q.def)?q.def.slice():q.def])),...(d.base?structuredClone(d.base(p)):{})}; };
/* sets of colours for Recolour, dark to light */
const PALETTES=[['#02020A','#0B1050','#2D5F9E','#9CC7D6','#F4EDD6'],...Object.values(PRESETS.flow).map(x=>x.c),...Object.values(PRESETS.thermal).map(x=>x.c)];

/* ── signals, worked out on the page rather than in a shader. t is 0–1 round the loop ── */
function signalAt(p,t){
  const x=((t*p.times+p.phase)%1+1)%1;
  if(p.kind==='Ramp') return x;
  if(p.kind==='Ease') return x*x*x*(x*(x*6-15)+10);
  if(p.kind==='Steps') return Math.floor(x*p.n)/(p.n-1);
  if(p.kind==='Wander'){ let v=0,s=0; for(let k=1;k<4;k++){ const a=1/k; v+=a*Math.sin(2*Math.PI*(k*x+Math.sin(p.seed*12.9*k)*43.7)); s+=a; } return .5+.5*v/s*1.2; }
  return .5-.5*Math.cos(2*Math.PI*x);
}
