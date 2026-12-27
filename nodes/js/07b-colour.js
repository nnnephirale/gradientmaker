/* ══════════════════════════════════════════════════════════════
   COLOUR — the picker a swatch opens, laid out like Adobe's: a large
   field for saturation and brightness, a strip for hue, the numbers, and
   a hex field that is ready to type in. It lives in the page, since
   some browsers (Firefox, Zen) open the system's own window instead, and
   leave it open.
   ══════════════════════════════════════════════════════════════ */
const tint=$('tint'); let picking=null;                 /* picking: the swatch it belongs to, while it is open */
/* all from 0 to 1 */
function rgb2hsb([r,g,b]){
  const a=Math.max(r,g,b), d=a-Math.min(r,g,b); if(d<1e-6) return [0,0,a];
  const h=a===r?(g-b)/d+(g<b?6:0):a===g?(b-r)/d+2:(r-g)/d+4; return [h/6,d/a,a];
}
const hsb2rgb=(h,s,b)=>[5,3,1].map(n=>{ const k=(n+h*6)%6; return b-b*s*Math.max(0,Math.min(k,4-k,1)); });
/* quiet: the panel is being redrawn (an undo, say), so nothing is recorded */
function closeColour(quiet){
  if(!picking) return; const f=picking; picking=null; f.setAttribute('aria-expanded','false'); tint.classList.remove('on');
  if(tint.contains(document.activeElement)) document.activeElement.blur(); if(!quiet) commit();
}
function openColour(from,get,set,label){
  closeColour(); closePops(); picking=from; from.setAttribute('aria-expanded','true');
  let v=[0,0,0]; const top=[360,100,100], names=['Hue','Saturation','Brightness'];
  /* a grey has no hue, and black no saturation: keep the last ones, so nothing jumps */
  const read=hex=>{ const n=rgb2hsb(hex2rgb(hex)); if(n[2]<=0) n[1]=v[1]; if(n[1]===0||n[2]<=0) n[0]=v[0]; v=n; };
  read(get()); tint.innerHTML=''; tint.setAttribute('aria-label',label);
  /* the field: saturation across, brightness up. The strip beside it: hue */
  const space=el('div','ti-space'), field=el('div','ti-field'), strip=el('div','ti-hue'), ring=el('i'), knob=el('i'), nums=el('div','ti-nums'), put=(i,x)=>{ v[i]=clamp(x); };
  const area=(t,name,to)=>{ t.tabIndex=0; t.setAttribute('role','slider'); t.setAttribute('aria-label',name);
    t.onpointerdown=e=>{ if(e.button) return; e.preventDefault(); t.focus({preventScroll:true}); t.setPointerCapture(e.pointerId); const b=t.getBoundingClientRect(), at=e2=>{ to((e2.clientX-b.left)/b.width,1-(e2.clientY-b.top)/b.height); give(); }; at(e); t.onpointermove=at; t.onpointerup=t.onpointercancel=()=>{ t.onpointermove=t.onpointerup=t.onpointercancel=null; commit(); }; }; };
  area(field,'Saturation and brightness',(x,y)=>{ put(1,x); put(2,y); }); area(strip,'Hue',(x,y)=>put(0,y)); strip.setAttribute('aria-orientation','vertical'); strip.setAttribute('aria-valuemin',0); strip.setAttribute('aria-valuemax',360);
  const step=(e,i,d)=>{ e.preventDefault(); put(i,(Math.round(v[i]*top[i])+d*(e.shiftKey?10:1))/top[i]); give(); commit(); }, arrow=e=>({ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1})[e.key];
  field.onkeydown=e=>{ const d=arrow(e); if(d) step(e,/Left|Right/.test(e.key)?1:2,d); }; strip.onkeydown=e=>{ const d=arrow(e); if(d) step(e,0,d); };
  field.append(ring); strip.append(knob); space.append(field,strip); tint.append(space);
  const head_=el('div','ti-top'), dot=el('i','ti-now'), hex=el('input','field'); hex.spellcheck=false; hex.maxLength=9; hex.setAttribute('aria-label',label+' hex'); head_.append(dot,hex); tint.append(head_,nums);
  const boxes=names.map((name,i)=>{ const w=el('label','',`<span>${name[0]}</span>`), n=el('input','hex'); w.title=name; n.inputMode='numeric'; n.setAttribute('aria-label',name+' number'); w.append(n); nums.append(w);
    n.onkeydown=e=>{ const d=/Up|Down/.test(e.key)&&arrow(e); if(d){ step(e,i,d); n.value=Math.round(v[i]*top[i]); } }; n.onfocus=()=>n.select(); n.oninput=()=>{ const x=parseFloat(n.value); if(!isNaN(x)){ put(i,x/top[i]); give(); } }; n.onchange=()=>{ paint(); commit(); }; return n; });
  const now=()=>rgb2hex(hsb2rgb(...v));
  const paint=()=>{
    const c=now(), [h,s,b]=v, pure=rgb2hex(hsb2rgb(h,1,1)); dot.style.background=c; if(document.activeElement!==hex) hex.value=c;
    field.style.setProperty('--h',pure); ring.style.left=s*100+'%'; ring.style.top=(1-b)*100+'%'; ring.style.background=c; knob.style.top=(1-h)*100+'%'; knob.style.background=pure;
    field.setAttribute('aria-valuenow',Math.round(s*100)); field.setAttribute('aria-valuetext',`Saturation ${Math.round(s*100)}, brightness ${Math.round(b*100)}`); strip.setAttribute('aria-valuenow',Math.round(h*360));
    boxes.forEach((n,i)=>{ if(document.activeElement!==n) n.value=Math.round(v[i]*top[i]); });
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
