/* ══════════════════════════════════════════════════════════════
   STARTERS — flows to begin from. n: id → [type, settings, signals];
   w: 'from>to.input', or 'from/inverse>…' for a screen's inverse.
   ══════════════════════════════════════════════════════════════ */
const turn={from:0,to:1};
const STARTERS={
  'Singing plate':{say:'The shapes sand makes on a plate when it sings',n:{
    plate:['waves',{}], sig:['signal',{kind:'Ramp'}],
    map:['colour',{rep:1.5,c:['#F6EFE2','#F5B7C4','#E2543A','#3B2A78','#141033']}], grain:['grain',{amount:.2}]},
    w:['sig>plate.p:phase','plate>map.in','map>grain.in'],show:'grain',size:[1080,1080]},
  'Pleats':{say:'Rings cut into slanted bars',n:{
    rings:['pattern',{kind:'Rings',rep:2.2}], sig:['signal',{kind:'Ramp'}], bars:['bars',{count:12,angle:35,shade:.5,curve:.5,stretch:.3},{phase:turn}],
    map:['colour',{c:['#5A1630','#D8436A','#F59AAE','#FBD9CF','#FFF7EE']}], grain:['grain',{amount:.15}]},
    w:['sig>rings.p:phase','rings>bars.in','bars>map.in','map>grain.in'],show:'grain',size:[1920,1080]},
  'Reeds':{say:'Noise cut into tall strips',n:{
    noise:['pattern',{kind:'Noise',rep:1.3,seed:21}], levels:['adjust',{kind:'Levels',low:.2,high:.8}], bars:['bars',{count:26,angle:90,brick:.8,shade:.35,seed:5}],
    map:['colour',{c:['#132A2A','#1F6D62','#8CCFAE','#F4E3C2','#F08A6B']}], grain:['grain',{amount:.2}]},
    w:['noise>levels.in','levels>bars.in','bars>map.in','map>grain.in'],show:'grain',size:[1080,1080]},
  'Crest':{say:'A symbol made from blocks, mirrored',n:{
    mark:['symbol',{sym:'Mirror',seed:82,...SYMCOLS.Aubergine}]},
    w:[],show:'mark',size:[1080,1080]},
  'Peeled sticker':{say:'Heat inside a star, cut out',n:{
    heat:['gradient',{style:'Thermal',seed:12}], mark:['symbol',{from:'Shape',shape:'Drop',sym:'Spin',points:5,spread:-.25,edge:0}], cut:['sticker',{corner:215,tilt:12,peel:.32,paper:'#F0B9C6'}]},
    w:['heat>mark.in','mark>cut.in'],show:'cut',size:[1080,1080]},
  'Burnt sky':{say:'A sky, its edges burning in its own colours',n:{
    sky:['gradient',{style:'Sky',seed:7}], edge:['burn',{...BURNS.Original,shape:'Oval',edge:30,feather:10,size:.8}]},
    w:['sky>edge.in'],show:'edge',size:[1620,1080]},
  'Silk emblem':{say:'Silk inside a symbol, tiled',n:{
    silk:['gradient',{style:'Flow',seed:2210}], mark:['symbol',{from:'Shape',shape:'Petal',sym:'Spin',points:8,spread:-.15,line:.004,edge:0,corners:'Sharp',...SYMCOLS.Ink}], tile:['tile',{count:3,stagger:.5}]},
    w:['silk>mark.in','mark>tile.in'],show:'tile'},
  'Silk print':{say:'Moving silk, printed in ink',n:{
    silk:['gradient',{style:'Flow',c:['#111111','#555555','#999999','#EEEEEE'],sheen:.4,scale:1,contrast:1.1,seed:2210}], heat:['pattern',{kind:'Noise',rep:.8,seed:9}],
    s1:['screen',{angle:15,density:110}], s2:['screen',{kind:'Lines',angle:45,density:70}], print:['layers',{...INKS.Harbour}]},
    w:['silk>s1.in','heat>s2.in','s1>print.l1','s2>print.l2'],show:'print'},
  'Kaleidoscope':{say:'Thermal, folded into a flower',n:{
    heat:['gradient',{style:'Thermal',rings:1.6,seed:12}], fold:['mirror',{kind:'Kaleido',slices:8,zoom:1.2}], sig:['signal',{kind:'Wave'}], grain:['grain',{amount:.2}]},
    w:['heat>fold.in','sig>fold.p:zoom','fold>grain.in'],show:'grain',size:[1080,1080]},
  'Riso pinwheel':{say:'Rays, rippled twice, in two inks',n:{
    rays:['pattern',{kind:'Rays',rep:7,angle:35}], sig:['signal',{kind:'Ramp'}],
    near:['ripple',{x:-.1,y:.2,rings:4,amount:.09},{phase:turn}], far:['ripple',{x:1.1,y:.9,rings:5,amount:.08},{phase:turn}],
    s1:['screen',{angle:15,density:95}], s2:['screen',{kind:'Lines',angle:60,density:60}], print:['layers',{...INKS.Mint}]},
    w:['rays>near.in','rays>far.in','sig>near.p:phase','sig>far.p:phase','near>s1.in','far>s2.in','s1>print.l1','s2>print.l2'],show:'print'},
  'Empty':{say:'A clear board',n:{},w:[],show:null}
};
function starterDoc(k){
  const s=STARTERS[k], f=blank(); f.name=k==='Empty'?'Untitled':k; if(s.size) [f.w,f.h]=s.size;
  f.nodes=Object.entries(s.n).map(([id,[type,p]],i)=>({id,type,x:i*10,y:i*10,p:{...defaultsOf(type,p),...structuredClone(p)},mod:{}}));
  f.wires=s.w.map(x=>{ const [,from,out,to,at]=x.match(/^(\w+)(?:\/(\w+))?>(\w+)\.(.+)$/); const a=NODES[s.n[from][0]]; return {from,out:out||a.outs[0].k,to,at}; });
  for(const w of f.wires) if(w.at.startsWith('p:')){ const n=f.nodes.find(n=>n.id===w.to), k2=w.at.slice(2), q=spec(n.type,k2); n.mod[k2]=structuredClone((s.n[n.id][2]||{})[k2]||(q.cyc?turn:swing(q,n.p[k2]))); }
  f.show=s.show; return f;
}
function startFrom(k){
  const f=starterDoc(k), taken=Object.values(FLOWS).map(x=>x.name); let nm=f.name,i=2; while(taken.includes(nm)) nm=f.name+' '+i++; f.name=nm;
  addFlow(f); tidy(true); lastSnap=snap(); undos=[]; syncUndo(); saveNow();
}
