/* ── thermal: which shape, the word, the photo ── */
const thermBox=document.getElementById('thermBox'), shapeSeg=document.getElementById('shapeSeg'),
      wordIn=document.getElementById('wordIn'), photoBtn=document.getElementById('photoBtn'), photoFile=document.getElementById('photoFile');
function renderThermal(){
  const on=S.style==='thermal'; thermBox.classList.toggle('off',!on); if(!on) return;
  shapeSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===S.shape)));
  wordIn.classList.toggle('off',S.shape!=='word'); photoBtn.classList.toggle('off',S.shape!=='photo');
  if(document.activeElement!==wordIn) wordIn.value=S.word;
  photoBtn.textContent=S.photo?'Replace photo':'Drop, paste or choose a photo';
}
shapeSeg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; S.shape=b.dataset.v; renderThermal(); build(); });
let wordT=0;                                  /* a word takes a tenth of a second to inflate, so wait for a pause */
wordIn.addEventListener('input',()=>{ S.word=wordIn.value; clearTimeout(wordT); wordT=setTimeout(build,120); });
wordIn.addEventListener('keydown',e=>{ if(e.key==='Enter') wordIn.blur(); });
photoBtn.addEventListener('click',()=>photoFile.click());
photoFile.addEventListener('change',()=>{ const f=photoFile.files[0]; photoFile.value=''; if(f) usePhoto(f); });
async function usePhoto(file){
  if(recording) return;
  let bmp; try{ bmp=await createImageBitmap(file); }catch(e){ return toast('This browser cannot open that picture'); }
  const back=structuredClone(S), k=Math.min(1,PHOTO_KEEP/Math.max(bmp.width,bmp.height));
  const c=scratch(Math.max(1,Math.round(bmp.width*k)),Math.max(1,Math.round(bmp.height*k))), x=c.getContext('2d');
  x.fillStyle='#000'; x.fillRect(0,0,c.width,c.height); x.imageSmoothingQuality='high'; x.drawImage(bmp,0,0,c.width,c.height);
  S.photo=c.toDataURL('image/jpeg',.85); S.shape='photo';
  renderThermal(); build();
  toast('Photo heated · <u>Undo</u>',()=>applyState(back));
}
/* the word is set in Geist; if that arrives after the first drawing, draw again */
if(document.fonts&&document.fonts.load) document.fonts.load('800 100px Geist').then(f=>{ if(f.length){ fontN++; if(S.style==='thermal'&&S.shape==='word') build(); } },()=>{});
