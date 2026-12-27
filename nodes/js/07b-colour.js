/* ══════════════════════════════════════════════════════════════
   COLOUR — the picker a swatch opens: hue, saturation and lightness,
   and a hex field that is ready to type in. It lives in the page, since
   some browsers (Firefox, Zen) open the system's own window instead, and
   leave it open.
   ══════════════════════════════════════════════════════════════ */
const tint=$('tint'); let picking=null;                 /* picking: the swatch it belongs to, while it is open */
/* all from 0 to 1 */
function rgb2hsl([r,g,b]){
  const a=Math.max(r,g,b), i=Math.min(r,g,b), l=(a+i)/2, d=a-i; if(d<1e-6) return [0,0,l];
  const h=a===r?(g-b)/d+(g<b?6:0):a===g?(b-r)/d+2:(r-g)/d+4; return [h/6,d/(1-Math.abs(2*l-1)),l];
}
const hsl2rgb=(h,s,l)=>[0,8,4].map(n=>{ const k=(n+h*12)%12; return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)); });
/* quiet: the panel is being redrawn (an undo, say), so nothing is recorded */
function closeColour(quiet){
  if(!picking) return; const f=picking; picking=null; f.setAttribute('aria-expanded','false'); tint.classList.remove('on');
  if(tint.contains(document.activeElement)) document.activeElement.blur(); if(!quiet) commit();
}
function openColour(from,get,set,label){
  closeColour(); closePops(); picking=from; from.setAttribute('aria-expanded','true');
  let v=[0,0,0]; const top=[360,100,100], names=['Hue','Saturation','Lightness'];
  /* a grey has no hue, and black and white no saturation: keep the last ones, so the sliders do not jump */
  const read=hex=>{ const n=rgb2hsl(hex2rgb(hex)); if(n[2]<=0||n[2]>=1) n[1]=v[1]; if(n[1]===0||n[2]<=0||n[2]>=1) n[0]=v[0]; v=n; };
  read(get()); tint.innerHTML=''; tint.setAttribute('aria-label',label);
  const head_=el('div','ti-top'), dot=el('i','ti-now'), hex=el('input','field'); hex.spellcheck=false; hex.maxLength=9; hex.setAttribute('aria-label',label+' hex'); head_.append(dot,hex); tint.append(head_);
  const css=(h,s,l)=>`hsl(${h*360} ${s*100}% ${l*100}%)`;
  const rows=names.map((name,i)=>{
    const r=el('div','ti-row'), t=el('div','ti-track'), k=el('i'), n=el('input','hex'); t.tabIndex=0; t.setAttribute('role','slider'); t.setAttribute('aria-label',name); t.setAttribute('aria-valuemin',0); t.setAttribute('aria-valuemax',top[i]);
    n.inputMode='numeric'; n.setAttribute('aria-label',name+' number'); const lab=el('span','',name[0]); lab.title=name; t.append(k); r.append(lab,t,n); tint.append(r);
    const put=x=>{ v[i]=clamp(x); give(); };
    t.onpointerdown=e=>{ if(e.button) return; t.focus({preventScroll:true}); t.setPointerCapture(e.pointerId); const b=t.getBoundingClientRect(), at=e2=>put((e2.clientX-b.left-9)/(b.width-18)); at(e); t.onpointermove=at; t.onpointerup=t.onpointercancel=()=>{ t.onpointermove=t.onpointerup=t.onpointercancel=null; commit(); }; };
    const nudge=e=>{ const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]; if(!d||e.target===n&&/Left|Right/.test(e.key)) return; e.preventDefault(); put((Math.round(v[i]*top[i])+d*(e.shiftKey?10:1))/top[i]); commit(); };
    t.onkeydown=nudge; n.onkeydown=nudge; n.onfocus=()=>n.select(); n.oninput=()=>{ const x=parseFloat(n.value); if(!isNaN(x)) put(x/top[i]); }; n.onchange=()=>{ paint(); commit(); };
    return {t,k,n};
  });
  const now=()=>rgb2hex(hsl2rgb(...v));
  const paint=()=>{
    const c=now(), [h,s,l]=v; dot.style.background=c; if(document.activeElement!==hex) hex.value=c;
    const bg=[Array.from({length:7},(_,i)=>css(i/6,1,.5)),[css(h,0,l),css(h,1,l)],['#000',css(h,s,.5),'#fff']];
    rows.forEach((r,i)=>{ r.t.style.background=`linear-gradient(90deg,${bg[i][0]} 9px,${[...bg[i].slice(1,-1),bg[i].at(-1)].join(',')} calc(100% - 9px))`; r.k.style.left=`calc(9px + (100% - 18px)*${v[i]})`; r.k.style.background=i===0?css(h,1,.5):c; r.t.setAttribute('aria-valuenow',Math.round(v[i]*top[i])); if(document.activeElement!==r.n) r.n.value=Math.round(v[i]*top[i]); });
  };
  const give=()=>{ paint(); set(now()); };
  hex.oninput=()=>{ const t=hex.value.trim().replace(/^#/,''); if(t.length===6&&hex2rgb(t)){ read(t); give(); } };       /* as soon as it is a whole colour */
  hex.onchange=()=>{ if(hex2rgb(hex.value)) read(hex.value); hex.value=now(); give(); commit(); };
  hex.onfocus=()=>hex.select();
  if('EyeDropper' in window){ const b=el('button','ic',ICON.drop); b.title='Pick a colour from the screen'; b.setAttribute('aria-label',b.title); b.onclick=async()=>{ try{ const r=await new EyeDropper().open(), c=picking===from&&hex2rgb(r.sRGBHex); if(c){ read(r.sRGBHex); hex.value=now(); give(); commit(); } }catch(e){} }; head_.append(b); }
  paint();
  /* beside the panel, level with the swatch; above the panel on a phone */
  const b=from.getBoundingClientRect(), q=$('panel').getBoundingClientRect(), W=tint.offsetWidth, H=tint.offsetHeight, phone=innerWidth<=760;
  tint.style.left=clamp(phone?b.left-20:q.left-W-12,10,innerWidth-W-10)+'px'; tint.style.top=clamp(phone?q.top-H-10:b.top+b.height/2-30,10,Math.max(10,innerHeight-H-10))+'px';
  tint.classList.add('on'); if(matchMedia('(hover:hover)').matches) hex.focus({preventScroll:true});
}
tint.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Escape'||e.key==='Enter'){ e.preventDefault(); const f=picking; if(document.activeElement) document.activeElement.blur(); closeColour(); if(f) f.focus({preventScroll:true}); } });
/* a press anywhere else, or the keyboard moving on, closes it. The swatch closes its own */
addEventListener('pointerdown',e=>{ if(picking&&!tint.contains(e.target)&&!picking.contains(e.target)) closeColour(); },true);
tint.addEventListener('focusout',e=>{ const t=e.relatedTarget; if(t&&!tint.contains(t)&&t!==picking) closeColour(); });
$('controls').addEventListener('scroll',()=>closeColour()); addEventListener('resize',()=>closeColour());
