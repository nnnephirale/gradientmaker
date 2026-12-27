/* ══════════════════════════════════════════════════════════════
   ENGINE — one WebGL2 context draws everything. Each node paints into
   its own texture; a node is only painted again when its settings, its
   inputs or (if it moves) the time have changed.
   Pictures are kept as sRGB values, 0–1, in half floats where the
   device allows, so long gradients survive many steps without banding.
   ══════════════════════════════════════════════════════════════ */
const $=id=>document.getElementById(id);
const cv=document.createElement('canvas');
const gl=cv.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:false});
if(!gl) document.body.innerHTML='<p style="padding:40px;font:15px sans-serif">This needs a browser with WebGL2, such as a current Chrome, Safari or Firefox.</p>';
const HALF=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
const MAXTEX=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0]);
flowQuad(gl);
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);

const VS3=`#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
/* what every node's shader can use. p is measured from the centre with the
   short side = 1, so a look holds at any size or shape of picture */
const PRE=`#version 300 es
precision highp float;
out vec4 outc;
uniform vec2 uRes; uniform float uT,uLoopS;
const float PI=3.14159265,TAU=6.2831853;
vec2 asp(){ return uRes/min(uRes.x,uRes.y); }
vec2 toP(vec2 uv){ return (uv-.5)*asp(); }
vec2 toUv(vec2 p){ return p/asp()+.5; }
vec2 at(float x,float y){ return toP(vec2(x,1.-y)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float luma(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+47.3)); }
float ns(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=h2(i)*2.-1.,b=h2(i+vec2(1,0))*2.-1.,c=h2(i+vec2(0,1))*2.-1.,d=h2(i+1.)*2.-1.;
  return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-1.),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
/* drift that goes round once per loop, so every loop closes */
vec2 drift(float r,float ph){ return r*vec2(cos(TAU*uT+ph),sin(TAU*uT+ph)); }
`;
function program(fs,vs){
  const sh=(t,src)=>{ const s=gl.createShader(t); gl.shaderSource(s,src); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)+'\n'+src.split('\n').map((l,i)=>(i+1)+' '+l).join('\n'));
    return s; };
  const p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,vs||VS3)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));
  gl.bindAttribLocation(p,0,'p'); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const L={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const nm=gl.getActiveUniform(p,i).name.replace('[0]',''); L[nm]=gl.getUniformLocation(p,nm); }
  return {p,L};
}
/* ── textures to paint into ── */
function makeTarget(w,h){
  const tex=gl.createTexture(), fbo=gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,HALF?gl.RGBA16F:gl.RGBA8,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  return {tex,fbo,w,h};
}
function freeTarget(t){ if(t){ gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } }
/* targets are handed back and reused: an export would otherwise hold one
   full-size texture per node */
const spare=[];
function takeTarget(w,h){
  const i=spare.findIndex(t=>t.w===w&&t.h===h);
  return i>=0?spare.splice(i,1)[0]:makeTarget(w,h);
}
const giveTarget=t=>{ if(t) spare.push(t); };
function dropSpare(){ while(spare.length) freeTarget(spare.pop()); }
const mips=t=>{ gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t.tex); gl.generateMipmap(gl.TEXTURE_2D); };

const BLIT=program(`#version 300 es
precision highp float; out vec4 o; uniform sampler2D t; uniform vec4 r; uniform float inv;
void main(){ vec3 c=clamp(texture(t,(gl_FragCoord.xy-r.xy)/r.zw).rgb,0.,1.); o=vec4(mix(c,1.-c,inv),1.); }`);
/* copy a texture onto the page canvas at x,y (from the bottom left) */
function blit(tex,x,y,w,h,inv){
  gl.useProgram(BLIT.p); gl.viewport(x,y,w,h);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.uniform1i(BLIT.L.t,0); gl.uniform1f(BLIT.L.inv,inv?1:0); gl.uniform4f(BLIT.L.r,x,y,w,h);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

/* ── painting one node ── */
const PROGS={};
const CMAX=12;
function progOf(type){
  if(PROGS[type]) return PROGS[type];
  const d=NODES[type]; let u='';
  d.ins.forEach((q,i)=>u+=`uniform sampler2D t${i}; uniform float has${i},inv${i};
vec4 inL${i}(vec2 uv,float l){ if(has${i}<.5) return vec4(${q.def||'0.,0.,0.'},1.); vec4 c=textureLod(t${i},uv,l); c.rgb=mix(c.rgb,1.-c.rgb,inv${i}); return c; }
vec4 in${i}(vec2 uv){ return inL${i}(uv,0.); }\n`);
  const m=d.ins.findIndex(q=>q.k==='map'||q.k==='mask');
  /* Where: light and dark, or the outline of a symbol */
  u+=m<0?'float mapv(vec2 uv){ return 1.; }\n':`uniform float cutM; float mapv(vec2 uv){ if(has${m}<.5) return 1.; vec4 c=in${m}(uv); return cutM>.5?c.a:clamp(luma(c.rgb),0.,1.); }\n`;
  for(const q of d.params){
    if(q.t==='pic'||q.t==='text') continue;
    u+=q.t==='cols'?`uniform vec3 P_${q.k}[${CMAX}]; uniform float P_${q.k}_n;\n`:q.t==='col'?`uniform vec3 P_${q.k};\n`:`uniform float P_${q.k};\n`;
  }
  return PROGS[type]=program(PRE+u+(d.passes?'uniform sampler2D tPrev; uniform float uPass;\n':'')+d.frag+
    '\nvoid main(){ outc=node(gl_FragCoord.xy/uRes);'+(d.clear?'':' outc.a=1.;')+' }');
}
/* ins = [{tex,inv}|null], p = settings as they stand at this moment */
function paintNode(type,node,p,ins,target,u,loopS){
  const d=NODES[type], {w,h}=target;
  if(d.draw){ gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo); d.draw(p,w,h,u,loopS); mips(target); return; }
  const {p:prog,L}=progOf(type);
  const run=(dst,pass,prev)=>{
    gl.useProgram(prog); gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo); gl.viewport(0,0,w,h);
    gl.uniform2f(L.uRes,w,h); if(L.uT) gl.uniform1f(L.uT,u); if(L.uLoopS) gl.uniform1f(L.uLoopS,loopS);
    d.ins.forEach((_,i)=>{
      const s=ins[i]; gl.activeTexture(gl.TEXTURE1+i); gl.bindTexture(gl.TEXTURE_2D,s?s.tex:BLANK);
      if(L['t'+i]) gl.uniform1i(L['t'+i],1+i);
      if(L['has'+i]) gl.uniform1f(L['has'+i],s?1:0); if(L['inv'+i]) gl.uniform1f(L['inv'+i],s&&s.inv?1:0);
    });
    if(L.cutM) gl.uniform1f(L.cutM,ins.some((s,i)=>s&&s.cut&&/^(map|mask)$/.test(d.ins[i].k))?1:0);
    if(L.tPrev){ gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D,prev?prev.tex:BLANK); gl.uniform1i(L.tPrev,9); }
    if(L.uPass) gl.uniform1f(L.uPass,pass);
    if(d.extra) d.extra(node,p,L,w,h);
    for(const q of d.params){
      const l=L['P_'+q.k]; if(!l) continue;
      if(q.t==='cols'){
        const a=new Float32Array(CMAX*3), c=p[q.k].slice(0,CMAX);
        c.forEach((x,i)=>a.set(q.lab?labOf(x):hex2rgb(x)||[0,0,0],i*3));
        gl.uniform3fv(l,a); gl.uniform1f(L['P_'+q.k+'_n'],c.length);
      }else if(q.t==='col') gl.uniform3fv(l,hex2rgb(p[q.k])||[0,0,0]);
      else gl.uniform1f(l,q.t==='pick'?Math.max(0,q.opts.indexOf(p[q.k])):+p[q.k]);
    }
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
  if(d.passes){
    const a=takeTarget(w,h); run(a,0,null); mips(a); run(target,1,a); giveTarget(a);
  }else run(target,0,null);
  mips(target);
}
const labOf=hex=>lin2oklab(...(hex2rgb(hex)||[0,0,0]).map(s2l));
const BLANK=(()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); return t; })();
