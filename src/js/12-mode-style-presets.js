/* ── mode ── */
function syncMode(){
  const single=S.mode==='single';
  if(!single && S.colors.length<2){
    const b=hex2lch(S.colors[0])||{L:.6,C:.14,H:140};
    const H=(b.H+62)%360, L=clamp(b.L-0.14,0.15,0.9);
    S.colors.push(lch2hex(L,Math.min(b.C,maxC(L,H)*0.9),H).hex);
  }
  document.querySelectorAll('#modeSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===S.mode)));
  document.getElementById('addColor').classList.toggle('off',single);
  document.getElementById('ramp').classList.toggle('off',!single);
  syncDepth();
  document.getElementById('modeHint').textContent = S.style==='image'
    ? (single?'One colour, painted light to dark over the study.':'Read from the picture. Change one and it repaints everywhere that colour sits.')
    : S.style==='thermal'
    ? (single?'One colour, from near-black up through it to pale, and back.':'Read from edge to core, in this order. Keep a dark one in the run: it makes the glowing seams.')
    : single
    ? 'One colour becomes a run of tones in the same family — pale highlight through deep shadow.'
    : 'Your exact colours are kept. Depth adds light and shade without shifting the hues.';
}
/* ── style ── */
const STYLE_HINT={
  soft:'Soft blends your colours into a still, smooth field.',
  flow:'Flow folds your colours into moving silk, dark to light.',
  sky:'Sky lays your colours in soft drifting bands, first colour at the top.',
  image:'',
  thermal:'Thermal heats a shape from the inside, on black.'
};
/* the study's colours are already as deep as the picture, and thermal's are used
   as given; Depth only has a job
   there when one colour is spread into tones */
function syncDepth(){ SLIDERS.depth.classList.toggle('off',S.style==='thermal'||S.style==='image'&&S.mode!=='single'); }
function syncStyle(){
  const flow=S.style!=='soft', image=S.style==='image', therm=S.style==='thermal';
  if(image&&!S.ref) S.ref=madeStudy('Ember');
  document.querySelectorAll('#styleSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===S.style)));
  document.getElementById('styleHint').textContent=STYLE_HINT[S.style];
  renderPresets(); renderPicture(); renderThermal();
  ['motionGrp','copyCode'].forEach(id=>document.getElementById(id).classList.toggle('off',!flow));
  document.getElementById('ctlFlow').classList.toggle('off',!flow||image||therm);
  document.getElementById('ctlTherm').classList.toggle('off',!therm);
  document.getElementById('ctlImage').classList.toggle('off',!image);
  document.getElementById('ctlHatch').classList.toggle('off',image||therm);
  ['copyCss'].forEach(id=>document.getElementById(id).classList.toggle('off',flow));
  SLIDERS.softness.classList.toggle('off',flow);
  // Depth is shared: sits among the flow sliders (before Folds), or first in Look for soft
  if(flow&&!image&&!therm) SLIDERS.folds.parentNode.insertBefore(SLIDERS.depth,SLIDERS.folds); else SLIDERS.softness.parentNode.insertBefore(SLIDERS.depth,SLIDERS.softness);
  document.getElementById('dirHint').textContent=therm?'leans the heat':image?'the way it melts':'aims the light';
  syncMode(); renderAspects(); syncVideoRow(); syncPlay();
}
document.getElementById('styleSeg').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b||b.dataset.v===S.style) return;
  S.bank[S.style]=pickLook(S);
  S.style=b.dataset.v;
  Object.assign(S,S.bank[S.style]);
  showSeed();
  syncStyle(); syncGrainSeg(); paintDial();
  Object.values(SLIDERS).forEach(s=>s._paint());
  if(S.keys.length) seek(head); else build();
});
const presetRow=document.getElementById('presetRow');
/* a preset stays lit while the colours are still the ones it set */
function syncPresets(){
  const cur=S.colors.join();
  presetRow.querySelectorAll('button').forEach(b=>{
    const p=PRESETS[S.style][b.dataset.p];
    b.setAttribute('aria-pressed',String(S.mode==='multi'&&p.c.join()===cur));
  });
}
function renderPresets(){
  presetRow.innerHTML=Object.keys(PRESETS[S.style]).map(n=>`<button data-p="${n}" aria-pressed="false" title="${n}">${n}</button>`).join('');
  syncPresets();
}
presetRow.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  const p=PRESETS[S.style][b.dataset.p];
  if(S.style==='image') return useMade(b.dataset.p);
  S.mode='multi'; S.colors=p.c.slice(); openIdx=-1;
  if(S.style==='thermal'){ S.rings=p.rings; S.sweep=p.sweep; }      /* the shape and the rest stay yours */
  else if(S.style==='soft'){
    ['depth','softness','grain','scatter','bloom','warp','direction'].forEach(k=>S[k]=p[k]);
  }else{
    S.depth=.2; S.full=1;
    ['scale','fwarp','stretch','detail','speed','contrast','sheen','folds','hatch','hatchGap','hatchAngle'].forEach(k=>S[k]=p[k]);
    S.direction=(p.angle+360)%360;
    /* the study's grain was uniform ±g/2; the studio's is a bell of the same spread */
    S.grain=snap(clamp(p.grain*4.55),.01);
  }
  S.grainType=0;
  syncMode(); syncGrainSeg(); renderTiles(); paintDial();
  Object.values(SLIDERS).forEach(s=>s._paint());
  build();
});

