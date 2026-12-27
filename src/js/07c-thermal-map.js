/* ══════════════════════════════════════════════════════════════
   THERMAL — what it is made of: the word or photo turned into a small
   map the shape of the frame, and the colours in reading order.
   ══════════════════════════════════════════════════════════════ */
const SHAPES=['drops','field','word','photo'];
const WORD_LONG=300, PHOTO_LONG=160, PHOTO_KEEP=320;
function lightOf(w,h,draw){
  const c=scratch(w,h), x=c.getContext('2d',{willReadFrequently:true});
  x.fillStyle='#000'; x.fillRect(0,0,w,h); x.fillStyle=x.strokeStyle='#fff'; draw(x);
  const d=x.getImageData(0,0,w,h).data, o=new Float32Array(w*h);
  for(let i=0;i<o.length;i++) o[i]=(.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2])/255;
  return o;
}
function drawWord(x,w,h,s){
  if(!s.trim()) return;
  const font=z=>x.font=`800 ${z}px Geist,"Helvetica Neue",Arial,sans-serif`;
  x.textAlign='center'; x.textBaseline='middle'; x.lineJoin='round';
  let z=h*.8; font(z); z=Math.min(z,z*w*.84/x.measureText(s).width); font(z);
  /* centred on its ink, not its line height, so "sun" and "heat" both sit in the middle */
  const b=x.measureText(s), y=h/2+(b.actualBoundingBoxAscent-b.actualBoundingBoxDescent)/2;
  x.lineWidth=z*.045; x.fillText(s,w/2,y); x.strokeText(s,w/2,y);
}
/* three lit balls, to look at until there is a photo */
function drawBalls(x,w,h){
  const q=Math.min(w,h);
  for(const [a,b,r] of [[-.13,-.07,.27],[.19,.08,.2],[-.03,.29,.15]]){
    const X=w/2+a*q, Y=h/2+b*q, R=r*q, g=x.createRadialGradient(X-R*.35,Y-R*.4,R*.05,X,Y,R);
    g.addColorStop(0,'#fff'); g.addColorStop(.45,'#999'); g.addColorStop(1,'#1c1c1c');
    x.fillStyle=g; x.beginPath(); x.arc(X,Y,R,0,7); x.fill();
  }
}
/* S.photo is a small JPEG, so it saves with the session; decoding it takes a
   moment, and the picture redraws when it is ready */
let photoPic={src:null,img:null};
function photoImg(){
  if(!S.photo) return null;
  if(photoPic.src!==S.photo){
    const src=S.photo, img=new Image(); photoPic={src,img:null};
    img.onload=()=>{ if(photoPic.src===src){ photoPic.img=img; if(S.style==='thermal') recording?rebuildLight():build(); } };
    img.src=src;
  }
  return photoPic.img;
}
let mapKey='', mapNow=null, fontN=0;
function thermalShape(){
  const word=S.shape==='word', img=word?null:photoImg(), long=word?WORD_LONG:PHOTO_LONG, ar=S.outW/S.outH;
  const w=ar>=1?long:Math.max(8,Math.round(long*ar)), h=ar>=1?Math.max(8,Math.round(long/ar)):long;
  const key=[S.shape,w,h,word?S.word+fontN:img?S.photo:''].join('|');
  if(key===mapKey) return mapNow;
  const v=lightOf(w,h,x=>{
    if(word) return drawWord(x,w,h,S.word);
    x.filter='blur(1px)';
    if(!img) return drawBalls(x,w,h);
    const k=Math.max(w/img.width,h/img.height); x.imageSmoothingQuality='high';
    x.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k);
  });
  if(!word){                       /* a dull photo is stretched to the full range */
    const s=Float32Array.from(v).sort(), lo=s[Math.floor(s.length*.01)], hi=s[Math.floor(s.length*.995)];
    for(let i=0;i<v.length;i++) v[i]=clamp((v[i]-lo)/Math.max(hi-lo,.02));
  }
  const runs=[];
  for(let i=0;i<v.length;){ const c=Math.round(v[i]*255); let n=1; while(n<255&&i+n<v.length&&Math.round(v[i+n]*255)===c) n++; runs.push(c,n); i+=n; }
  mapKey=key;
  return mapNow={map:b64(Uint8Array.from(runs)),mw:w,mh:h};
}
/* several colours are used exactly as given, in order. One colour becomes a full
   run: near-black, up through it to pale, and back down so the loop closes */
function thermalStops(lch){
  if(S.mode!=='single') return lch.slice(0,THERMAL_MAX).map(c=>lch2hex(c.L,c.C,c.H));
  const c=lch[0], hs=S.hueShift, tone=(L,k,d)=>lch2hex(L,Math.min(c.C*k,maxC(L,c.H+d)*.95),c.H+d);
  return [tone(.12,.4,hs),tone(.30,.9,hs),tone(Math.max(.42,c.L*.78),1.1,hs*.6),lch2hex(c.L,c.C,c.H),
    tone(.92,.6,-hs),tone(Math.min(.8,c.L+.1),1,-hs*.6),tone(.34,.9,hs*.7)];
}
function thermalParams(){
  const lab=new Array(THERMAL_MAX*3).fill(0), n=Math.min(STOPS.length,THERMAL_MAX);
  STOPS.slice(0,n).forEach((s,i)=>lch2lab(s).forEach((v,c)=>lab[i*3+c]=+v.toFixed(4)));
  const top=lch2lab(STOPS.reduce((a,b)=>b.L>a.L?b:a)), shape=SHAPES.indexOf(S.shape);
  return {shape,...(shape>1?thermalShape():{}),lab,count:n,hi:[Math.min(.97,top[0]+.05),top[1]*.8,top[2]*.8],
    size:S.size,rings:S.rings,sweep:S.sweep,wobble:S.wobble,dots:S.dots,angle:S.direction,
    grain:S.grain*0.22,grainType:S.grainType,grainSize:S.grainSize,seed:(S.seed%1000)/10,speed:S.speed,loop:loopLen()};
}
