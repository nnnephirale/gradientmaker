/* ══════════════════════════════════════════════════════════════
   EXPORT — a still at full size, or one whole loop as a video.
   ══════════════════════════════════════════════════════════════ */
let toastT=0;
function toast(msg,act,label='Undo'){
  const t=$('toast'); t.innerHTML=''; t.append(msg); t.classList.toggle('act',!!act);
  if(act){ const b=el('button','',label); b.onclick=()=>{ t.classList.remove('on'); act(); }; t.append(b); }
  t.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),act?5000:2200);
}
/* textures are handed on as soon as nothing further needs them, so a long
   chain at full size only ever holds the few in use */
function runOnce(w,h,u){
  const ids=chainOf(G.show), left={}, store={};
  G.wires.forEach(c=>{ if(ids.includes(c.to)&&!c.at.startsWith('p:')) left[c.from]=(left[c.from]||0)+1; });
  runNodes(ids,w,h,u,store,id=>{ G.wires.forEach(c=>{ if(c.to===id&&!c.at.startsWith('p:')&&--left[c.from]===0&&store[c.from]){ giveTarget(store[c.from].t); store[c.from].t=null; } }); });
  return store[G.show].t;
}
function drawTo(c,u){
  const {width:w,height:h}=c, t=runOnce(w,h,u);
  if(cv.width<w) cv.width=w; if(cv.height<h) cv.height=h;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); blit(t.tex,0,0,w,h); giveTarget(t);
  c.getContext('2d').drawImage(cv,0,cv.height-h,w,h,0,0,w,h);
}
function doneDrawing(){ dropSpare(); cv.width=cv.height=1; busy=false; wake(true); }
const fileName=()=>G.name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'gradient';
function download(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),8000); }
/* a small MP4 writer: one H.264 track, every frame the same length */
function mp4(w,h,fps,avcC,frames){
  const u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255], u16=n=>[n>>>8&255,n&255], str=s=>[...s].map(c=>c.charCodeAt(0)), zero=n=>Array(n).fill(0);
  const box=(t,...p)=>{ const d=p.flat(); return [...u32(d.length+8),...str(t),...d]; }, full=(t,v,f,...p)=>box(t,[v,...u32(f).slice(1)],...p);
  const T=90000, d=T/fps, len=frames.length*d, mat=[1,0,0,0,1,0,0,0].flatMap(n=>u32(n*65536)).concat(u32(0x40000000));
  const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41')), keys=frames.map((f,i)=>f.key?i+1:0).filter(Boolean), size=frames.reduce((a,f)=>a+f.data.length,0);
  const moov=at=>box('moov',
    full('mvhd',0,0,zero(8),u32(T),u32(len),u32(65536),u16(256),zero(10),mat,zero(24),u32(2)),
    box('trak',full('tkhd',0,3,zero(8),u32(1),zero(4),u32(len),zero(16),mat,u32(w*65536),u32(h*65536)),
      box('mdia',full('mdhd',0,0,zero(8),u32(T),u32(len),u16(0x55c4),zero(2)),full('hdlr',0,0,zero(4),str('vide'),zero(12),str('Video'),[0]),
        box('minf',full('vmhd',0,1,zero(8)),box('dinf',full('dref',0,0,u32(1),full('url ',0,1))),
          box('stbl',full('stsd',0,0,u32(1),box('avc1',zero(6),u16(1),zero(16),u16(w),u16(h),u32(0x480000),u32(0x480000),zero(4),u16(1),zero(32),u16(24),u16(65535),box('avcC',[...avcC]),box('colr',str('nclx'),u16(1),u16(1),u16(1),[0]))),
            full('stts',0,0,u32(1),u32(frames.length),u32(d)),full('stss',0,0,u32(keys.length),keys.flatMap(u32)),full('stsc',0,0,u32(1),u32(1),u32(frames.length),u32(1)),
            full('stsz',0,0,u32(0),u32(frames.length),frames.flatMap(f=>u32(f.data.length))),full('stco',0,0,u32(1),u32(at)))))));
  const head=ftyp.length+moov(0).length+8;
  return new Blob([new Uint8Array([...ftyp,...moov(head),...u32(size+8),...str('mdat')]),...frames.map(f=>f.data)],{type:'video/mp4'});
}
const rate=(w,h,fps)=>clamp(w*h*fps*.42,3e6,6e7);
/* paints and encodes the moments in at (0–1), as slowly as the picture needs: no frame is ever dropped */
async function encodeFrames(c,fps,at,say,job,isKey=i=>i%(fps*2)===0){
  if(!window.VideoEncoder) return null; const {width:w,height:h}=c, blocks=Math.ceil(w/16)*Math.ceil(h/16), codec='avc1.6400'+(blocks<=8192&&blocks*fps<=245760?'28':blocks<=8704&&blocks*fps<=522240?'2a':blocks*fps<=983040?'33':'34');
  const cfg={codec,width:w,height:h,bitrate:rate(w,h,fps),framerate:fps,avc:{format:'avc'}};
  try{ if(!(await VideoEncoder.isConfigSupported(cfg)).supported) return null; }catch(e){ return null; }
  const frames=[]; let desc=null, bad=null;
  const enc=new VideoEncoder({error:e=>bad=e,output:(k,m)=>{ const d=m&&m.decoderConfig&&m.decoderConfig.description; if(d) desc=new Uint8Array(d.buffer?d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength):d.slice(0)); const data=new Uint8Array(k.byteLength); k.copyTo(data); frames.push({data,key:k.type==='key'}); }});
  enc.configure(cfg);
  for(let i=0;i<at.length&&!bad&&!job.stop;i++){
    drawTo(c,at[i]); const f=new VideoFrame(c,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)}); enc.encode(f,{keyFrame:isKey(i)}); f.close();
    say(i/at.length); do await new Promise(r=>setTimeout(r)); while(enc.encodeQueueSize>6&&!bad&&!job.stop);
  }
  if(!bad&&!job.stop) await enc.flush().catch(e=>bad=e); if(enc.state!=='closed') enc.close(); if(job.stop) return null;
  if(bad||!desc||frames.length!==at.length){ console.warn('Encoder gave up',bad); return null; }
  return {frames,desc};
}
/* the loop is encoded once; playing it several times repeats the same frames */
async function encodeLoop(c,fps,count,plays,say,job){
  const one=moves()?count:Math.min(count,fps*2);                    /* a still picture: two seconds, repeated */
  const r=await encodeFrames(c,fps,Array.from({length:one},(_,i)=>i/count),say,job); if(!r) return null;
  return mp4(c.width,c.height,fps,r.desc,Array.from({length:plays},()=>Array.from({length:count},(_,i)=>r.frames[i%one])).flat());
}
/* the older way, for a browser with no encoder: it plays out in real time */
async function recordLoop(c,fps,one,plays,say,job){
  const count=one*plays;
  const mime=window.MediaRecorder&&['video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  if(!mime) return null; drawTo(c,0);                                    /* the first frame compiles and allocates; do that before the clock starts */
  const stream=c.captureStream(0), track=stream.getVideoTracks()[0], rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:rate(c.width,c.height,fps)}), parts=[];
  rec.ondataavailable=e=>{ if(e.data.size) parts.push(e.data); }; const stopped=new Promise(r=>rec.onstop=r); rec.start();
  let n=-1; const t0=performance.now();
  await new Promise((ok,no)=>{ const step=now=>{ try{
    const i=Math.floor(Math.max(0,now-t0)/1000*fps); if(i>=count||job.stop) return ok();      /* the next frame would repeat the first */
    if(i!==n){ n=i; drawTo(c,(i%one)/one); if(track.requestFrame) track.requestFrame(); say(i/count); }
    requestAnimationFrame(step); }catch(e){ no(e); } }; requestAnimationFrame(step); });
  await new Promise(r=>setTimeout(r,150)); rec.stop(); await stopped; stream.getTracks().forEach(t=>t.stop());
  return new Blob(parts,{type:mime});
}
