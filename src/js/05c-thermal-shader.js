/* ══════════════════════════════════════════════════════════════
   THERMAL — a height map, 0 at a shape's edge and 1 at its core, read
   through a looping run of the colours in the order given, on black.
   Drops and Field are worked out in the shader; Word and Photo arrive as a
   map (07c makes it). The functions below stand alone so Copy code can
   paste them, like flow's.
   ══════════════════════════════════════════════════════════════ */
const THERMAL_MAX=11;
const THERMAL_FS=`
precision highp float;
uniform vec2 uRes,uMap;
uniform float uTime,uSeed,uOutScale,uSuper,uGrainSeed,uGrain,uGrainType,uGrainSize;
uniform float uShape,uSize,uRings,uSweep,uWobble,uDots,uAngle,uCount;
uniform vec3 uLab[${THERMAL_MAX}];
uniform vec3 uHi;
uniform sampler2D uTex;
uniform vec3 uTouch;                 /* where the pointer is, and how warm */
${ROAM_GLSL}
/* things that go round a whole number of times: per second, or per loop */
float turns(float v){ return uLoop>0.0?max(1.0,floor(v*uLoop+0.5))*uTime/uLoop:v*uTime; }
/* a phase that advances, or rocks there and back when it has to come home */
float sway(float v,float ph){ return uLoop>0.0?v*uLoop/6.2831853*1.4*sin(6.2831853*uTime/uLoop+ph):v*uTime; }
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.0+2.0*fract(sin(p)*43758.5453123); }
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),
             mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);
}
${GRAIN_GLSL}
${LAB_GLSL}
/* height is 16 bits over two channels, so it is unpacked before it is smoothed */
vec4 bs(float f){ float f2=f*f,f3=f2*f; return vec4(1.0-3.0*f+3.0*f2-f3,4.0-6.0*f2+3.0*f3,1.0+3.0*f+3.0*f2-3.0*f3,f3)/6.0; }
vec2 mapAt(vec2 uv){
  vec2 s=uv*uMap-0.5,i=floor(s),f=s-i; vec4 X=bs(f.x),Y=bs(f.y); vec2 o=vec2(0.0);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){
    vec2 c=clamp(i+vec2(float(x),float(y))-0.5,vec2(0.5),uMap-0.5);   /* hold the edge: falling to zero there would draw a hot line round the frame */
    vec4 t=texture2D(uTex,c/uMap);
    float wx=x==0?X.x:x==1?X.y:x==2?X.z:X.w, wy=y==0?Y.x:y==1?Y.y:y==2?Y.z:Y.w;
    o+=wx*wy*vec2((t.r*65280.0+t.g*255.0)/65535.0,t.b);
  }
  return o;
}
vec3 ramp(float v){
  float t=fract(v)*uCount; vec3 a=uLab[0],b=uLab[0];
  float k=floor(t),n=mod(k+1.0,uCount);
  for(int i=0;i<${THERMAL_MAX};i++){ if(abs(float(i)-k)<0.5) a=uLab[i]; if(abs(float(i)-n)<0.5) b=uLab[i]; }
  return mix(a,b,smoothstep(0.0,1.0,t-k));
}
void main(){
  float m=min(uRes.x,uRes.y);
  vec2 p=(gl_FragCoord.xy-0.5*uRes)/m, P=p/uSize; vec2 ext=uRes/m;
  float h=0.0,a=1.0;
  if(uShape<0.5){
    float f=0.0; vec2 g=vec2(0.0);
    for(int i=0;i<6;i++){
      float k=float(i)+uSeed*1.7;
      vec2 c=0.29*ext*vec2(sin(k*2.4+sway(0.5*(1.0+0.2*sin(k)),k)),cos(k*3.7+sway(0.42,k+1.6)));
      float r=0.10+0.075*fract(sin(k*12.9)*437.5); vec2 d=P-c; float e=exp(-dot(d,d)/(r*r));
      f+=e; g-=2.0*d/(r*r)*e;
    }
    float u=f-0.32; a=clamp(u/max(length(g)/(m*uSize),1e-4)+0.5,0.0,1.0); h=sqrt(clamp(u/1.25,0.0,1.3));
  }else if(uShape<1.5){
    vec2 q=P*1.5+uSeed; vec2 w=vec2(noise(q+roam(vec2(0.11),0.0)),noise(q+7.3+roam(vec2(-0.09),2.1)));
    h=smoothstep(-0.42,0.42,noise(q*0.9+w*1.3+roam(vec2(0.07),4.0)));
  }else{
    vec2 uv=gl_FragCoord.xy/uRes-0.5; uv=uv/uSize+0.5; uv.y=1.0-uv.y;
    vec2 s=mapAt(uv);
    float px=clamp(0.4*uMap.x/(uRes.x*uSize),0.04,0.5);
    if(uShape<2.5){ a=smoothstep(0.5-px,0.5+px,s.y); h=sqrt(max(s.x,0.0)); } else{ vec2 e=(0.5-abs(uv-0.5))*uRes*uSize; a=uSize<0.999?clamp(min(e.x,e.y)+0.5,0.0,1.0):1.0; h=s.x; }
  }
  float ca=cos(radians(uAngle)),sa=sin(radians(uAngle));
  float drift=noise(p*2.2+uSeed+roam(vec2(0.18),5.3))*0.55*uWobble, lean=dot(p,vec2(sa,ca))*0.22;
  float warm=uTouch.z*exp(-dot(p-uTouch.xy,p-uTouch.xy)/0.018);
  vec3 dark=vec3(0.10,0.0,-0.01);
  vec3 lab=ramp(h*uRings+drift+lean+warm*0.55-turns(0.10)+uSeed*0.13);
  if(uSweep>0.001){
    float d=h+drift*0.35-(fract(turns(0.34))*1.6-0.2);
    lab.x*=1.0-uSweep*0.72*smoothstep(0.0,0.03,d)*(1.0-smoothstep(0.0,0.7,d));
    lab=mix(lab,uHi,uSweep*smoothstep(-0.12,-0.08,d)*(1.0-smoothstep(-0.012,0.012,d)));
  }
  if(uShape>0.5&&uShape<1.5) lab=mix(dark,lab,smoothstep(0.16,0.5,h+warm*0.4));
  else if(uShape>2.5) lab=mix(dark,lab,smoothstep(0.03,0.2,h));
  else lab.x*=mix(0.72,1.0,smoothstep(0.0,0.35,h));
  if(uDots>0.001){
    vec2 g=gl_FragCoord.xy/(m/170.0); g=mat2(0.7071,-0.7071,0.7071,0.7071)*g;
    float c=length(fract(g)-0.5); lab.x*=mix(1.0,mix(0.42,1.06,1.0-smoothstep(-0.08,0.08,c-(0.18+0.55*lab.x))),uDots);
  }
  vec3 col=mix(vec3(0.02,0.016,0.027),lab2srgb(lab),a);
  if(uGrain>0.0001){
    vec2 o=gl_FragCoord.xy*uOutScale; vec3 g; float g0=grainAt(o,0.0);
    if(uGrainType<0.5) g=vec3(g0);
    else if(uGrainType<1.5) g=vec3(g0,grainAt(o,71.0),grainAt(o,137.0));
    else if(uGrainType<2.5) g=vec3(g0*0.74+grainAt(o*2.31,29.0)*0.26);
    else g=vec3(sign(g0)*smoothstep(0.34,0.78,abs(g0))*2.1);
    col+=g*uGrain*smoothstep(0.02,0.22,dot(col,vec3(0.33)));      /* the black stays clean */
  }
  col+=(hash13(vec3(gl_FragCoord.xy,uSeed))-0.5)/255.0;
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
}`;
function thermalProgram(g,vs,fs){
  function sh(t,src){var s=g.createShader(t);g.shaderSource(s,src);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(s));return s;}
  var p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,vs)); g.attachShader(p,sh(g.FRAGMENT_SHADER,fs));
  g.bindAttribLocation(p,0,'p'); g.linkProgram(p);
  var L={},names=['uRes','uMap','uTex','uHi','uTouch','uTime','uLoop','uSeed','uOutScale','uSuper','uGrainSeed','uGrain','uGrainType',
    'uGrainSize','uShape','uSize','uRings','uSweep','uWobble','uDots','uAngle','uCount'];
  for(var i=0;i<names.length;i++) L[names[i]]=g.getUniformLocation(p,names[i]);
  L.uLab=g.getUniformLocation(p,'uLab[0]');
  return {p:p,L:L,tex:g.createTexture(),map:null};
}
/* P.map is base64 pairs of (value, run length), mw × mh values. A word's map is
   only its flat shape: it is blown up here like a balloon (the curve a sheet
   takes when pushed from below and pinned at the outline), so the snippet
   carries a few KB rather than a few hundred. A photo's map is its light. */
function thermalMap(g,F,P){
  if(!P.map||F.map===P.map) return;
  F.map=P.map;
  var s=atob(P.map),w=P.mw,h=P.mh,n=w*h,m=new Float32Array(n),u=m,i=0,k,x,y,q=1e-6;
  for(k=0;k<s.length;k+=2) for(x=s.charCodeAt(k+1);x>0;x--) m[i++]=s.charCodeAt(k)/255;
  if(P.shape===2){
    u=new Float32Array(n);
    for(k=0;k<260;k++) for(y=1;y<h-1;y++) for(x=1;x<w-1;x++){ i=y*w+x; if(m[i]>.5) u[i]+=1.92*((u[i-1]+u[i+1]+u[i-w]+u[i+w]+1)/4-u[i]); }
    for(i=0;i<n;i++) q=Math.max(q,u[i]);
    for(i=0;i<n;i++) u[i]=Math.max(0,u[i]/q);
  }
  var b=new Uint8Array(n*4);
  for(i=0;i<n;i++){ var v=Math.round(u[i]*65535); b[i*4]=v>>8; b[i*4+1]=v&255; b[i*4+2]=Math.round(m[i]*255); b[i*4+3]=255; }
  g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D,F.tex);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,b);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
}
/* touch = [x, y, warmth], measured from the centre in the short side's units */
function thermalDraw(g,F,w,h,P,t,os,tick,touch){
  var L=F.L; g.useProgram(F.p); g.viewport(0,0,w,h); thermalMap(g,F,P);
  g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D,F.tex); g.uniform1i(L.uTex,2);
  g.uniform2f(L.uRes,w,h); g.uniform2f(L.uMap,P.mw||1,P.mh||1); g.uniform3fv(L.uTouch,touch||[0,0,0]);
  g.uniform1f(L.uTime,t); g.uniform1f(L.uLoop,P.loop||0); g.uniform1f(L.uSeed,P.seed);
  g.uniform1f(L.uOutScale,os); g.uniform1f(L.uSuper,os>1.15?1:0); g.uniform1f(L.uGrainSeed,P.seed*3.1+(tick%997)*1.618);
  g.uniform3fv(L.uLab,P.lab); g.uniform1f(L.uCount,P.count); g.uniform3fv(L.uHi,P.hi);
  g.uniform1f(L.uShape,P.shape); g.uniform1f(L.uSize,P.size); g.uniform1f(L.uRings,P.rings); g.uniform1f(L.uSweep,P.sweep);
  g.uniform1f(L.uWobble,P.wobble); g.uniform1f(L.uDots,P.dots); g.uniform1f(L.uAngle,P.angle);
  g.uniform1f(L.uGrain,P.grain); g.uniform1f(L.uGrainType,P.grainType); g.uniform1f(L.uGrainSize,P.grainSize);
  g.drawArrays(g.TRIANGLES,0,3);
}
