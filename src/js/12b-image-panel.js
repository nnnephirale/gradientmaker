
/* ── the picture: choose, drop or paste it, then drag over the thumbnail to
   say which part matters. Loading one is instant and comes with Undo. ── */
const picBox=document.getElementById('picBox'), pic=document.getElementById('pic'), picImg=document.getElementById('picImg'),
      picFrame=document.getElementById('picFrame'), picFile=document.getElementById('picFile'), dropVeil=document.getElementById('dropVeil');
const isPicture=f=>f&&/^image\//.test(f.type);
/* the picture at full size, kept only while the page is open; a session holds
   the thumbnail, which is enough to study another part of it */
let fullPic={thumb:null,src:null};
function renderPicture(){
  const on=S.style==='image', R=S.ref;
  picBox.classList.toggle('off',!on); if(!on){ presetRow.classList.remove('off'); return; }
  const has=!!(R&&R.thumb);
  document.getElementById('picDrop').classList.toggle('off',has);
  pic.classList.toggle('off',!has);
  presetRow.classList.toggle('off',has);
  if(has){ if(picImg.getAttribute('src')!==R.thumb) picImg.src=R.thumb; paintFrame(R.crop); }
  document.getElementById('styleHint').textContent=has?R.note:'Image studies a picture and paints its own version: its colours, where they sit, how they move. The picture stays on this computer.';
}
function paintFrame(c){
  Object.assign(picFrame.style,{left:c.x*100+'%',top:c.y*100+'%',width:c.w*100+'%',height:c.h*100+'%'});
  picFrame.classList.toggle('all',c.w>.995&&c.h>.995);
}
/* one plain line on what the study saw */
function noteOf(k,r){
  const run=r.co<0.12?'no single direction':Math.abs(r.dir)<25?'upright shapes':Math.abs(r.dir)>65?'level shapes':'slanted shapes';
  const e=S.edge<.35?'soft edges':S.edge<.6?'clear edges':'sharp edges';
  const g=S.grain<.12?'little grain':S.grain<.4?'some grain':'heavy grain';
  return `${k} colours, ${run}, ${e}, ${g}.`;
}
function takeStudy(st,thumb){
  S.ref={...st.ref,thumb,made:null};
  Object.assign(S,st.look);
  S.mode='multi'; S.colors=st.colors; openIdx=-1;
  S.ref.note=noteOf(st.ref.k,st.read);
  showStudy();
}
function showStudy(){
  syncStyle(); renderTiles(); paintDial(); showSeed(); syncGrainSeg();
  Object.values(SLIDERS).forEach(s=>s._paint());
  build();
}
/* a new picture starts a new piece: old keys belong to the old colours */
function toImage(){
  if(S.style!=='image'){ S.bank[S.style]=pickLook(S); S.style='image'; Object.assign(S,S.bank.image); }
  S.keys=[]; sel.clear();
}
async function usePicture(file){
  if(recording) return;
  if(S.style==='thermal') return usePhoto(file);
  let bmp;
  try{ bmp=await createImageBitmap(file); }
  catch(e){ return toast('This browser cannot open that picture'); }
  const back=structuredClone(S), k=Math.min(1,360/Math.max(bmp.width,bmp.height));
  const t=scratch(Math.max(1,Math.round(bmp.width*k)),Math.max(1,Math.round(bmp.height*k))), x=t.getContext('2d');
  x.fillStyle='#fff'; x.fillRect(0,0,t.width,t.height); x.imageSmoothingQuality='high'; x.drawImage(bmp,0,0,t.width,t.height);
  const thumb=t.toDataURL('image/jpeg',.82);
  fullPic={thumb,src:bmp};
  toImage(); takeStudy(studyPicture(bmp,findFrame(bmp),bmp),thumb); renderTrack();
  toast('Picture studied · <u>Undo</u>',()=>applyState(back));
}
function useMade(name){
  S.ref=madeStudy(name); S.mode='multi'; S.colors=PRESETS.image[name].c.slice(); openIdx=-1;
  Object.assign(S,STYLE_LOOK.image); S.grainType=0;
  ['like','form','melt','edge','rim'].forEach(k=>S[k]=DEFAULTS[k]);
  showStudy();
}
const isFull=()=>fullPic.src&&fullPic.thumb===S.ref.thumb;
function restudy(crop){
  const back=structuredClone(S);
  takeStudy(studyPicture(isFull()?fullPic.src:picImg,crop,isFull()?fullPic.src:null),S.ref.thumb);
  toast('New part studied · <u>Undo</u>',()=>applyState(back));
}
/* the next colour is the one the picture has and the palette misses most */
function addFromPicture(){
  const R=S.ref;
  if(R.k>=KMAX||S.colors.length!==R.k) return toast('That is plenty');
  const P=labOf(isFull()?fullPic.src:picImg,R.crop,176), c=findColours(P,R.src), src=[...R.src,c.map(v=>+v.toFixed(4))];
  const q=lab2lch(...c), hex=lch2hex(q.L,q.C,q.H).hex;
  S.ref={...R,...mapColours(P,src),k:src.length,src};
  S.colors.push(hex); S.keys.forEach(k=>k.v.colors.push(hex));
  renderTiles(); build();
}
/* removing a colour gives its ground to the neighbours */
function dropSlot(i){
  const R=S.ref; if(S.style!=='image'||!R||R.k!==S.colors.length) return;
  const b=unb64(R.map);
  for(let t=0;t<b.length;t+=8){
    let left=0; for(let c=0;c<R.k;c++) if(c!==i) left+=b[t+c];
    for(let c=i;c<7;c++) b[t+c]=b[t+c+1]; b[t+7]=0;
    if(left<1) b[t+Math.min(i,R.k-2)]=255;
    else for(let c=0;c<R.k-1;c++) b[t+c]=Math.min(255,Math.round(b[t+c]*255/left));
  }
  S.ref={...R,map:b64(b),k:R.k-1,src:R.src.filter((_,j)=>j!==i)};
  S.keys.forEach(k=>{ if(k.v.colors.length===R.k) k.v.colors.splice(i,1); });
}

document.getElementById('picDrop').addEventListener('click',()=>picFile.click());
document.getElementById('picNew').addEventListener('click',()=>picFile.click());
picFile.addEventListener('change',()=>{ const f=picFile.files[0]; picFile.value=''; if(f) usePicture(f); });

/* drag a new frame; a tap changes nothing, a double-click takes the whole */
let fdrag=null;
const picAt=e=>{ const r=picImg.getBoundingClientRect(); return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]; };
pic.addEventListener('pointerdown',e=>{
  if(e.target.closest('button')) return;
  e.preventDefault(); try{ pic.setPointerCapture(e.pointerId); }catch(x){}
  fdrag={a:picAt(e),c:null};
});
pic.addEventListener('pointermove',e=>{
  if(!fdrag) return;
  const [x,y]=picAt(e), [u,v]=fdrag.a, c={x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u),h:Math.abs(y-v)};
  if(c.w<.06||c.h<.06){ if(fdrag.c){ fdrag.c=null; paintFrame(S.ref.crop); } return; }
  fdrag.c=c; paintFrame(c);
});
const endFrame=e=>{ const f=fdrag; fdrag=null; if(!f) return; if(f.c&&e.type==='pointerup') restudy(f.c); else paintFrame(S.ref.crop); };
pic.addEventListener('pointerup',endFrame);
pic.addEventListener('pointercancel',endFrame);
pic.addEventListener('dblclick',e=>{ if(!e.target.closest('button')) restudy({x:0,y:0,w:1,h:1}); });

/* drop anywhere on the page, from any style; in Thermal it becomes the photo */
let dragDepth=0;
const hasFile=e=>e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
const veil=on=>{ if(!on) dragDepth=0; dropVeil.classList.toggle('on',on); };
addEventListener('dragenter',e=>{ if(hasFile(e)){ e.preventDefault(); dragDepth++; veil(true); } });
addEventListener('dragover',e=>{ if(hasFile(e)) e.preventDefault(); });
addEventListener('dragleave',e=>{ if(hasFile(e)&&--dragDepth<=0) veil(false); });
addEventListener('drop',e=>{
  if(!hasFile(e)) return;
  e.preventDefault(); veil(false);
  const f=[...e.dataTransfer.files].find(isPicture);
  f?usePicture(f):toast('That is not a picture');
});
