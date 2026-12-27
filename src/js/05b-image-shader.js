
/* ══════════════════════════════════════════════════════════════
   IMAGE — a painting made from a studied picture (07b does the study).
   The picture arrives as a small map: for each of its colours, where that
   colour sits. The shader pulls the map through a flowing warp, lets the
   colours compete for each pixel, and traces a pale rim where two of them
   meet. No pixel of the picture itself is ever drawn.
   Like flow, the functions stand alone so Copy code can paste them.
   ══════════════════════════════════════════════════════════════ */
/* shared with thermal (05c) */
const GRAIN_GLSL=`float hash13(vec3 p3){ p3=fract(p3*0.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float gcell(vec2 p,float ch){
  float s=ch+uGrainSeed*7.31;
  return (hash13(vec3(p,s))+hash13(vec3(p,s+19.7))+hash13(vec3(p,s+53.3))-1.5)*0.5774;
}
float gsmooth(vec2 p,float ch){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);
  return mix(mix(gcell(i,ch),gcell(i+vec2(1,0),ch),u.x),mix(gcell(i+vec2(0,1),ch),gcell(i+vec2(1,1),ch),u.x),u.y)*1.72;
}
float gsample(vec2 opx,float ch){
  float sz=max(uGrainSize,0.001);
  if(sz<1.0) return gcell(floor(opx),ch)*sz;
  vec2 p=opx/sz;
  return mix(gcell(floor(p),ch),gsmooth(p,ch),smoothstep(1.0,1.6,sz));
}
float grainAt(vec2 opx,float ch){
  if(uSuper>0.5){
    float o=uOutScale*0.25;
    return (gsample(opx+vec2(-o,-o),ch)+gsample(opx+vec2(o,-o),ch)+gsample(opx+vec2(-o,o),ch)+gsample(opx+vec2(o,o),ch))*0.25;
  }
  return gsample(opx,ch);
}`;
const LAB_GLSL=`vec3 lab2srgb(vec3 c){
  vec3 l=vec3(c.x+0.3963377774*c.y+0.2158037573*c.z,c.x-0.1055613458*c.y-0.0638541728*c.z,c.x-0.0894841775*c.y-1.2914855480*c.z);
  l=l*l*l;
  vec3 r=clamp(vec3(4.0767416621*l.x-3.3077115913*l.y+0.2309699292*l.z,
           -1.2684380046*l.x+2.6097574011*l.y-0.3413193965*l.z,
           -0.0041960863*l.x-0.7034186147*l.y+1.7076147010*l.z),0.0,1.0);
  return mix(r*12.92,1.055*pow(max(r,1e-5),vec3(1.0/2.4))-0.055,step(0.0031308,r));
}`;
const IMAGE_FS=`
precision highp float;
uniform vec2  uRes,uMap,uFit;
uniform float uTime,uSeed,uOutScale,uSuper,uGrainSeed;
uniform sampler2D uMapA,uMapB;
uniform vec3  uLab[8];
uniform vec3  uHi;
uniform float uLike,uMelt,uStretch,uEdge,uRim,uAngle;
uniform float uGrain,uGrainType,uGrainSize;
${ROAM_GLSL}

vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.0+2.0*fract(sin(p)*43758.5453123); }
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),
             mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);
}
float fbm(vec2 p){ mat2 m=mat2(1.6,1.2,-1.2,1.6); return noise(p)+0.45*noise(m*p)+0.18*noise(m*m*p); }
${GRAIN_GLSL}
/* cubic B-spline from four bilinear taps: a 64-texel map has to swell to a
   poster without showing its squares */
void mapAt(vec2 uv,out vec4 A,out vec4 B){
  uv=1.0-abs(1.0-mod(uv,2.0));                     /* past the edge, fold back in */
  vec2 st=uv*uMap-0.5, i=floor(st), f=st-i, f2=f*f, f3=f2*f;
  vec2 w0=(1.0-3.0*f+3.0*f2-f3)/6.0, w1=(4.0-6.0*f2+3.0*f3)/6.0, w3=f3/6.0, w2=1.0-w0-w1-w3;
  vec2 g0=w0+w1, g1=w2+w3;
  vec2 a=(i-0.5+w1/g0)/uMap, b=(i+1.5+w3/g1)/uMap;
  A=(texture2D(uMapA,a)*g0.x+texture2D(uMapA,vec2(b.x,a.y))*g1.x)*g0.y
   +(texture2D(uMapA,vec2(a.x,b.y))*g0.x+texture2D(uMapA,b)*g1.x)*g1.y;
  B=(texture2D(uMapB,a)*g0.x+texture2D(uMapB,vec2(b.x,a.y))*g1.x)*g0.y
   +(texture2D(uMapB,vec2(a.x,b.y))*g0.x+texture2D(uMapB,b)*g1.x)*g1.y;
}
${LAB_GLSL}

void main(){
  vec2 p=(gl_FragCoord.xy-0.5*uRes)/uRes.y;
  float ca=cos(radians(uAngle)), sa=sin(radians(uAngle));
  /* q.y runs the way the dial points; the streaks are long that way */
  vec2 q=vec2(ca*p.x-sa*p.y, sa*p.x+ca*p.y), s=vec2(uSeed*1.7,uSeed*2.3);
  vec2 n=vec2(q.x*2.4,q.y*2.4/uStretch)+roam(vec2(0.0,-0.30),0.0);
  float a1=fbm(n+s), a2=fbm(n+vec2(5.2,1.3)+s+1.1*a1);
  float tongue=fbm(vec2(q.x*5.2+0.8*a1,q.y*4.0/uStretch)+roam(vec2(0.0,-0.42),2.1)+s.yx+9.1);
  vec2 d=vec2(0.16*a1,0.34*a2+0.22*tongue)*uMelt;
  /* Likeness: how far the hand wanders from where the picture put things.
     The map is only ever displaced, so neighbours stay neighbours. */
  float free=1.0-uLike;
  vec2 far=vec2(fbm(q*0.9+s+3.7+roam(vec2(0.03),4.0)),fbm(q*0.9-s+8.1+roam(vec2(-0.03),5.3)));
  d+=far*free*1.15+vec2(sin(uSeed*5.1),cos(uSeed*3.7))*free*free*0.55;
  p+=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y);
  vec2 uv=p*vec2(uFit.x,uFit.y)+0.5; uv.y=1.0-uv.y;

  vec4 A,B; mapAt(uv,A,B);
  float tot=max(dot(A,vec4(1.0))+dot(B,vec4(1.0)),1e-4); A/=tot; B/=tot;

  /* the two strongest colours here: where they are nearly even is a contour */
  float m1=0.0,m2=0.0,l1=0.0,l2=0.0,w;
  for(int i=0;i<8;i++){
    w=i<4?(i<2?(i==0?A.x:A.y):(i==2?A.z:A.w)):(i<6?(i==4?B.x:B.y):(i==6?B.z:B.w));
    if(w>m1){ m2=m1; l2=l1; m1=w; l1=uLab[i].x; } else if(w>m2){ m2=w; l2=uLab[i].x; }
  }
  vec2 opx=gl_FragCoord.xy*uOutScale;
  float g0=uGrain>0.0001?grainAt(opx,0.0):0.0;
  /* grain rocks the contest as well as the ink, so a blend breaks into a
     stipple of the two real colours, the way a photocopied gradient does */
  float power=mix(0.75,6.0,uEdge*uEdge), stip=g0*uGrain*66.0;
  vec3 lab=vec3(0.0); float ws=0.0;
  for(int i=0;i<8;i++){
    w=i<4?(i<2?(i==0?A.x:A.y):(i==2?A.z:A.w)):(i<6?(i==4?B.x:B.y):(i==6?B.z:B.w));
    if(w<=0.0) continue;
    w=pow(w,power)*exp(stip*(uLab[i].x-0.6));
    lab+=w*uLab[i]; ws+=w;
  }
  lab/=max(ws,1e-9);
  /* rim: a thin pale line on the light side of a contour; it fades in and out along
     its length so it reads as drawn, not as an outline filter */
  float m=(m1-m2)/max(m1+m2,1e-4);
  float line=exp(-pow((m-0.10)/0.055,2.0))*smoothstep(-0.25,0.35,fbm(q*2.2+s+roam(vec2(0.05),1.0)));
  float glow=exp(-pow((m-0.10)/0.20,2.0))*0.22;
  lab=mix(lab,uHi,clamp((line+glow)*smoothstep(0.02,0.12,l1-l2)*smoothstep(0.42,0.66,lab.x),0.0,1.0)*min(uRim*1.5,1.0));

  vec3 col=lab2srgb(lab);
  if(uGrain>0.0001){
    vec3 g;
    if(uGrainType<0.5) g=vec3(g0);
    else if(uGrainType<1.5) g=vec3(g0,grainAt(opx,71.0),grainAt(opx,137.0));
    else if(uGrainType<2.5){
      float fg=g0*0.74+grainAt(opx*2.31,29.0)*0.26, lum=dot(col,vec3(0.2126,0.7152,0.0722));
      g=vec3(fg*mix(0.30,1.0,clamp(4.0*lum*(1.0-lum),0.0,1.0)));
    }else g=vec3(sign(g0)*smoothstep(0.34,0.78,abs(g0))*2.1);
    col+=g*uGrain;
  }
  col+=(hash13(vec3(gl_FragCoord.xy,uSeed))-0.5)/255.0;
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
}`;
function imageProgram(g,vs,fs){
  function sh(t,src){var s=g.createShader(t);g.shaderSource(s,src);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(s));return s;}
  var p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,vs)); g.attachShader(p,sh(g.FRAGMENT_SHADER,fs));
  g.bindAttribLocation(p,0,'p'); g.linkProgram(p);
  var L={},names=['uRes','uMap','uFit','uTime','uSeed','uOutScale','uSuper','uGrainSeed','uMapA','uMapB','uHi','uLike','uMelt',
    'uStretch','uEdge','uRim','uAngle','uGrain','uGrainType','uGrainSize','uLoop'];
  for(var i=0;i<names.length;i++) L[names[i]]=g.getUniformLocation(p,names[i]);
  L.uLab=g.getUniformLocation(p,'uLab[0]');
  return {p:p,L:L,tex:[g.createTexture(),g.createTexture()],map:null};
}
/* P.map is base64: mw × mh × 8 bytes, the eight colours of a texel together */
function imageMap(g,F,P){
  if(F.map===P.map) return;
  F.map=P.map;
  var s=atob(P.map),n=P.mw*P.mh;
  for(var k=0;k<2;k++){
    var b=new Uint8Array(n*4);
    for(var i=0;i<n;i++) for(var j=0;j<4;j++) b[i*4+j]=s.charCodeAt(i*8+k*4+j);
    g.activeTexture(g.TEXTURE0+k); g.bindTexture(g.TEXTURE_2D,F.tex[k]);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,P.mw,P.mh,0,g.RGBA,g.UNSIGNED_BYTE,b);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  }
}
function imageDraw(g,F,w,h,P,t,os,tick){
  var L=F.L; g.useProgram(F.p); g.viewport(0,0,w,h); imageMap(g,F,P);
  /* a picture of another shape is met halfway: part squeezed, part cropped */
  var a=w/h, k=Math.sqrt(a/P.ar), fx=1/a, fy=1;
  if(k>1) fy=1/k; else fx*=k;
  g.uniform2f(L.uRes,w,h); g.uniform2f(L.uMap,P.mw,P.mh); g.uniform2f(L.uFit,fx,fy);
  g.uniform1i(L.uMapA,0); g.uniform1i(L.uMapB,1);
  g.uniform1f(L.uTime,t); g.uniform1f(L.uSeed,P.seed); g.uniform1f(L.uOutScale,os); g.uniform1f(L.uSuper,os>1.15?1:0);
  g.uniform1f(L.uGrainSeed,P.seed*3.1+(tick%997)*1.618);
  g.uniform3fv(L.uLab,P.lab); g.uniform3fv(L.uHi,P.hi);
  g.uniform1f(L.uLike,P.like); g.uniform1f(L.uMelt,P.melt); g.uniform1f(L.uStretch,P.stretch);
  g.uniform1f(L.uEdge,P.edge); g.uniform1f(L.uRim,P.rim); g.uniform1f(L.uAngle,P.angle);
  g.uniform1f(L.uGrain,P.grain); g.uniform1f(L.uGrainType,P.grainType); g.uniform1f(L.uGrainSize,P.grainSize); g.uniform1f(L.uLoop,P.loop||0);
  g.drawArrays(g.TRIANGLES,0,3);
}
