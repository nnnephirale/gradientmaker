/* ══════════════════════════════════════════════════════════════
   KEYS + BOOT
   ══════════════════════════════════════════════════════════════ */
const typing=e=>/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='checkbox';
addEventListener('keydown',e=>{
  if(typing(e)||busy) return; const k=e.key.toLowerCase(), cmd=e.metaKey||e.ctrlKey;
  if(e.code==='Space'){ e.preventDefault(); if(!e.repeat){ space=true; spaceUsed=false; board.classList.add('hand'); } return; }
  if(cmd){
    if(k==='z'){ e.preventDefault(); e.shiftKey?redo():undo(); }
    else if(k==='s'){ e.preventDefault(); saveNow(); toast('Saved. Flows save themselves as you go'); }
    else if(view!=='nodes') return;
    else if(k==='c'&&!String(getSelection())) copySel(); else if(k==='v'&&clip) paste();
    else if(k==='d'){ e.preventDefault(); if(sel.size){ copySel(); paste(); $('toast').classList.remove('on'); } }
    else if(k==='a'){ e.preventDefault(); setSel(G.nodes.map(n=>n.id)); }
    return;
  }
  if(k==='tab'){ if(document.activeElement===document.body){ e.preventDefault(); setView(view==='nodes'?'studio':'nodes'); } return; }
  if(k==='escape'){ closePops(); if(view==='nodes') setSel([]); return; }
  if(k==='0'||k==='f') return view==='nodes'?fitView():fitPic();
  if(k==='+'||k==='='||k==='-') return zoomStep(k==='-'?-1:1);
  if(k==='\\') return togglePanel();
  if(view!=='nodes') return;
  if(k==='backspace'||k==='delete'){ e.preventDefault(); removeNodes([...sel]); }
  else if(k==='a'){ e.preventDefault(); const r=$('addBtn').getBoundingClientRect(); addMenuMid(r); }
  else if(k==='v'&&sel.size===1) showNode([...sel][0]);
  else if(k==='l') tidy();
});
addEventListener('keyup',e=>{ if(e.code==='Space'&&space){ space=false; board.classList.remove('hand'); if(!spaceUsed) togglePlay(); } });
addEventListener('blur',()=>{ space=false; board.classList.remove('hand'); });
/* added from the button or A: the node lands in the middle of what is in view, or after the one it joins */
function addMenuMid(r){ const s=sel.size===1&&nodeOf([...sel][0]), q=room(), b=board.getBoundingClientRect();
  addMenu(r.left,r.bottom+8,{mid:s?{x:s.x+NW+74,y:s.y+90}:toWorld(b.left+q.w/2-NW*V.z/2,b.top+q.h/2)}); }
function zoomStep(d){ if(view==='studio'){ const r=stage.getBoundingClientRect(), b=fitBox(); return zoomPic(r.left+b.cx,r.top+b.cy,P.z*(d>0?1.4:1/1.4)); } const r=board.getBoundingClientRect(), q=room(); world.classList.add('glide'); clearTimeout(glide); glide=setTimeout(()=>world.classList.remove('glide'),460); zoomAt(r.left+q.w/2,r.top+q.h/2,V.z*(d>0?1.25:.8)); }
function togglePanel(){ document.body.classList.toggle('shut'); $('panelBtn').setAttribute('aria-pressed',!document.body.classList.contains('shut')); view==='studio'?placePic():wake(); }

$('undo').innerHTML=ICON.undo; $('redo').innerHTML=ICON.redo; $('tidy').innerHTML=ICON.tidy; $('fit').innerHTML=ICON.fit; $('panelBtn').innerHTML=ICON.panel; $('suggest').innerHTML=ICON.hint; $('suggest').onclick=()=>setSuggest(!suggest); syncSuggest();
$('undo').onclick=undo; $('redo').onclick=redo; $('tidy').onclick=()=>tidy(); $('fit').onclick=()=>view==='nodes'?fitView():fitPic(); $('panelBtn').onclick=togglePanel;
$('zoomOut').onclick=()=>zoomStep(-1); $('zoomIn').onclick=()=>zoomStep(1); $('nameBtn').onclick=flowsMenu; $('addBtn').onclick=e=>addMenuMid($('addBtn').getBoundingClientRect());
$('play').onclick=togglePlay; $('save').onclick=()=>openSave('picture'); $('video').onclick=()=>openSave('video'); $('views').querySelectorAll('button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
addEventListener('pointerdown',e=>{ if(!e.target.closest('#pop,#flows,#nameBtn,#addBtn,#board')) closePops(); });
/* a picture dropped or pasted anywhere becomes an Image node, or replaces the one it lands on */
const imgOf=l=>[...(l||[])].find(f=>f.type.startsWith('image/'));
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',async e=>{ e.preventDefault(); const f=imgOf(e.dataTransfer.files); if(!f) return; const t=e.target.closest&&e.target.closest('.node'), n=t&&nodeOf(t.dataset.id); if(n&&n.type==='image') return usePicture(n,f); const p=toWorld(e.clientX,e.clientY), m=addNode('image',p.x-NW/2,p.y-90); setSel([m.id]); usePicture(m,f); });
addEventListener('paste',e=>{ const f=imgOf(e.clipboardData&&e.clipboardData.files); if(!f||typing(e)) return; const q=room(), b=board.getBoundingClientRect(), p=toWorld(b.left+q.w/2,b.top+q.h/2), one=sel.size===1&&nodeOf([...sel][0]); if(one&&one.type==='image') return usePicture(one,f); const m=addNode('image',p.x-NW/2,p.y-90); setSel([m.id]); usePicture(m,f); });
let narrow=innerWidth<=760; new ResizeObserver(()=>{ const n=innerWidth<=760; if(n!==narrow){ narrow=n; drawWires(); fitView(true); } view==='studio'?placePic():wake(true); }).observe(document.body);
new ResizeObserver(()=>wake(true)).observe($('miniBox'));
new MutationObserver(()=>wake(true)).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
addEventListener('pagehide',saveNow); document.addEventListener('visibilitychange',()=>document.hidden&&saveNow());
cv.addEventListener('webglcontextlost',()=>{ saveNow(); toast('The graphics card dropped out. Reload the page; your flow is saved'); });
document.body.dataset.view='nodes'; syncPlay();
if(!loadStore()) startFrom('Singing plate');
requestAnimationFrame(frame);
