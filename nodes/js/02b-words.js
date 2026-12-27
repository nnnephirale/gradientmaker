/* ══════════════════════════════════════════════════════════════
   WORDS — what each node and setting is called, and what it does, in
   plain words. All the explaining the editor does is written here.
   say: what it does. then: what to do with it. aka: other names that
   find it in the Add menu.
   ══════════════════════════════════════════════════════════════ */
const WORDS={
  pattern:{name:'Pattern',say:'Plain grey stripes, rings, rays or noise.',then:'The usual first step. Bend it, then give it colour with Recolour.',aka:'ramp ridge start',start:'Grey shapes to bend'},
  waves:{name:'Cymatics',say:'The figures sand makes on a plate when it sings.',then:'Add Glow, then Recolour.',aka:'chladni sound plate',start:'Figures made by sound'},
  gradient:{name:'Gradient',say:'Your colours, blended: soft, silky, banded like a sky, or glowing with heat.',then:'Finished as it is. Fold it with Mirror, or add a little Grain.',aka:'gradient studio soft flow silk sky bands thermal heat glow colour',start:'Colour, ready to use'},
  image:{name:'Image',say:'A picture of yours. Choose, drop or paste one.',then:'Everything here can bend, recolour or print it.',aka:'photo upload picture',start:'A picture of yours'},
  symbol:{name:'Symbol',say:'Blocks, letters or a shape, repeated into a symbol.',then:'Press Shuffle until one looks good. Plug a picture into Fill to put it inside.',aka:'logo mark letter type glyph shape star mandala icon emblem svg',start:'A mark, made by symmetry'},
  tile:{name:'Tile',say:'Repeats the picture in a grid.',then:'Turned and Mirrored make a pattern that is harder to spot.',aka:'pattern grid repeat wallpaper'},
  sticker:{name:'Sticker',say:'Cuts the picture out as a sticker, with a corner peeling.',then:'Best after Symbol, which it cuts around.',aka:'die cut peel holographic mockup label'},
  burn:{name:'Burn',say:'Burns the edges of a picture into its own colours, then lets them go to fuzz.',then:'Best on a photo. To use the colours of another picture, plug it into Colours.',aka:'fuzzy fuzz edge frame vignette glow halo photo soft feather'},
  ripple:{name:'Ripple',say:'Bends the picture in rings, like a drop in water.',then:'Plug Motion into Cycle to make it travel.',aka:'wave water distort'},
  warp:{name:'Warp',say:'Folds the picture like cloth.',then:'Best on simple shapes and stripes.',aka:'distort fold liquid'},
  mirror:{name:'Mirror',say:'Reflects the picture, or folds it into a flower.',then:'Kaleido turns almost anything into a symbol.',aka:'kaleidoscope symmetry reflect'},
  bars:{name:'Bars',say:'Cuts the picture into shaded bars or bricks.',then:'Curve and Slide pull the bars out of line.',aka:'slices stripes bricks glass'},
  mix:{name:'Blend',say:'Puts two pictures together, A under B.',then:'Difference draws bright lines where the two disagree.',aka:'mix combine multiply overlay difference'},
  adjust:{name:'Contrast',say:'Pushes light and dark apart, or repeats them as bands.',then:'Use it before Recolour or Halftone to choose what stands out.',aka:'adjust levels bands steps invert posterize'},
  blur:{name:'Glow',say:'Makes light areas glow, blurs, or lights up the edges.',then:'Edges turns a filled shape into glowing lines.',aka:'blur bloom edges soft'},
  colour:{name:'Recolour',say:'Changes the colours of a picture. Its darkest parts take the first colour, its lightest the last.',then:'This is how a grey pattern becomes a gradient.',aka:'colour map color palette gradient'},
  grain:{name:'Grain',say:'Adds film grain.',then:'Usually the last step.',aka:'noise film texture'},
  screen:{name:'Halftone',say:'Turns shades into printed dots or lines.',then:'Send it to Ink print, one Halftone for each ink.',aka:'screen dots print'},
  layers:{name:'Ink print',say:'Prints each picture in one ink, on paper. Dark areas print.',then:'Plug in up to four. Where inks cross, they mix.',aka:'layers riso cmyk ink paper'},
  signal:{name:'Motion',say:'Moves a slider by itself, in time with the loop.',then:'Drag its wire onto any slider.',aka:'signal animate lfo wave'}
};
for(const t in NODES) Object.assign(NODES[t],WORDS[t]);

/* one line for a setting whose name does not say enough. 'node.setting' wins over 'setting' */
const HINTS={
  phase:'Where it is in its cycle. Give it Motion and it runs round and round.', seed:'A different arrangement each time.', speed:'How fast it moves by itself.', sharp:'From soft shades to hard edges.',
  rep:'How many times it repeats.', x:'Where the centre sits, left to right.', y:'Where the centre sits, top to bottom.', angle:'Which way it runs.', direction:'Which way it runs.',
  'waves.r1':'How many rings the first wave has.','waves.s1':'How many arms the first wave has.','waves.t1':'Turns the first wave.','waves.mix':'How much of the second wave shows. The two together make the figure.',
  'waves.r2':'How many rings the second wave has.','waves.s2':'How many arms the second wave has.','waves.t2':'Turns the second wave.','waves.width':'How thick the lines of sand are.','waves.plate':'The shape of the plate.','waves.show':'Lines are where sand settles. Swells are the parts that shake.',
  'gradient.style':'Four ways to blend your colours. Each has its own settings.','gradient.depth':'How far apart the light and dark tones are.','gradient.scatter':'How far the colours wander from their places.','gradient.bloom':'A bright spot on top.', warp:'How much it bends.', fwarp:'How much it folds.',
  'gradient.softness':'How gently one colour runs into the next.','gradient.size':'How big the drops are.','gradient.scale':'How big the folds are.','gradient.contrast':'How far apart the light and dark parts are.',
  folds:'How many folds the silk has.', sheen:'Shine along the folds.', detail:'Smaller folds inside the big ones.', stretch:'Pulls it long.',
  'gradient.rings':'How many bands of colour each shape holds.','gradient.sweep':'A band of heat passing across.','gradient.wobble':'How uneven the edges are.','gradient.shape':'Separate drops, or one field.',
  'symbol.from':'What the symbol is built from.','symbol.sym':'How the piece is repeated. Star also mirrors each copy.','symbol.points':'How many times it goes round.','symbol.weight':'How thick the strokes are.','symbol.spread':'How far the copies sit from the centre. At 0 they just touch.','symbol.shift':'Slides each copy sideways.',
  'symbol.twist':'Turns each copy on the spot.','symbol.slant':'Leans each copy.','symbol.angle':'Turns the whole symbol. Give it Motion and it spins.','symbol.edge':'A line around the whole symbol.','symbol.gap':'The space between the symbol and its outline.','symbol.line':'Draws a line where one copy crosses another.','symbol.corners':'Pointed, round or cut off.',
  'tile.count':'How many fit across the short side.','tile.kind':'What changes from one to the next.','tile.stagger':'Pushes every other row sideways, like bricks.','tile.size':'Below 1 leaves space between them. Above 1 crops in.','tile.angle':'Turns the whole grid.',
  'sticker.cut':'Around the shape itself, or a plain square or circle.','sticker.border':'How much shows around the edge.','sticker.peel':'How far the corner has come away.','sticker.corner':'Which side it peels from.','sticker.finish':'Holo shimmers as it plays.','sticker.shine':'How strong the finish is.','sticker.tilt':'Turns the sticker.',
  'burn.shape':'The outline that burns.','burn.size':'How big the picture is. Leave room around it for the fuzz.','burn.radius':'How round the corners are.','burn.inset':'Burns further in, without making the picture smaller.','burn.edge':'How far in the burn reaches.','burn.feather':'How far the edge goes to fuzz.','burn.blur':'Blurs the picture towards its edge.','burn.burn':'How strongly the colours cover the picture.','burn.grain':'Speckle over the picture, its fuzz and the background.','burn.motion':'Radial sends rings out to the rim. Fluid drifts like smoke.','burn.flow':'How far the colours move away from plain bands.','burn.speed':'How many times the colours go round in one loop.','burn.flip':'Puts the last colour inside and the first at the rim.',
  'image.fit':'Fill the frame, or show the whole picture.',
  'ripple.amount':'How far it bends.','ripple.rings':'How close together the rings are.','ripple.fade':'How quickly the rings die away.',
  'warp.amount':'How far it bends.','warp.scale':'Few big folds, or many small ones.','warp.fold':'How much the folds fold again.','warp.drift':'How far it moves by itself.',
  'mirror.slices':'How many petals.','mirror.turn':'Turns the picture behind the mirror.',
  'bars.shade':'How dark one side of each bar gets.','bars.curve':'Bows the bars.','bars.slide':'Pushes each bar sideways by a different amount.','bars.brick':'Cuts the bars into blocks.','bars.stretch':'Smears the picture along the bars.','bars.count':'How many bars.',
  'mix.mode':'How B meets A.','mix.amount':'How much of B shows.',
  'adjust.kind':'Contrast between light and dark, repeated bands, or flat steps.','adjust.low':'Everything darker than this turns black.','adjust.high':'Everything lighter than this turns white.','adjust.gamma':'Lifts or drops the greys in between.','adjust.inv':'Swaps light and dark.','adjust.n':'How many bands or steps.',
  'blur.radius':'How far it spreads.','blur.strength':'How bright it gets.',
  'colour.rep':'How many times it runs through your colours.','colour.hard':'Flat colours with no blending.',
  'screen.density':'How fine the dots are.','screen.soft':'Crisp or soft dots.','screen.boil':'Shakes the dots as it plays, like an old print.','screen.angle':'Turns the grid of dots. Give each ink its own angle.',
  'layers.press':'Riso is grainy and slightly out of line. Clean is exact.','layers.cover':'How solid the ink is.','layers.shift':'How far the inks miss each other.','layers.grain':'Speckle in the ink.',
  'signal.kind':'How it travels from one end to the other.','signal.times':'How many trips it makes in one loop.','signal.phase':'Where in the trip it starts.'
};
const hintOf=(type,q)=>HINTS[type+'.'+q.k]||HINTS[q.k]||'';
