# Architecture

`node scripts/build.mjs` pastes every piece below into `src/page.html` at its
`@@` line and writes `index.html`. Pieces keep the original file's order; the
number prefix is that order. `tests/docs-map.test.mjs` checks that every file
in `src/` is listed here and that `index.html` matches a fresh build.

## Page

| File | Owns |
|---|---|
| `src/page.html` | Head (fonts, title), the rail, stage, timeline and toast markup; `@@` include lines for every piece |

## Styles — `src/css/`

| File | Owns |
|---|---|
| `src/css/01-base.css` | Theme tokens (dark and light), reset, base button/input, app grid |
| `src/css/02-rail.css` | The control rail: head, scrolling body, groups, icon buttons, seed readout |
| `src/css/03-segmented.css` | Segmented controls |
| `src/css/04-colour-tiles.css` | Colour tiles, the inline HSB picker and pipette, add button, ramp, and the slider rows (`.ctl`) |
| `src/css/05-dial.css` | Direction dial, plus the shared `.btn` styles and export grid |
| `src/css/06-stage.css` | Stage, pannable canvas wrap, card, size label |
| `src/css/07-zoom-pill.css` | Zoom pill under the card; also the content overlay, toast, preset chips, disabled buttons (the original file kept them here) |
| `src/css/08-sessions.css` | Saved-sessions list and the length row |
| `src/css/09-timeline.css` | Timeline panel, track, keys, playhead; the "recording" lock on the controls; touch tweaks |
| `src/css/10-image.css` | Image style: the picture drop area, thumbnail and study frame, the page-wide drop veil |
| `src/css/11-thermal.css` | Thermal's shape switch, word field and photo button; the length field beside Perfect loop |

## Script — `src/js/` (one shared scope, runs top to bottom)

| File | Owns |
|---|---|
| `src/js/01-colour-core.js` | `clamp`, hex ⇄ sRGB ⇄ Oklab ⇄ OKLCH, gamut mapping (`hex2lch`, `lch2hex`) |
| `src/js/02-colour-generation.js` | Tone families and the palette built from the chosen colours |
| `src/js/03-layout.js` | Seeded random (`mulberry32`) and where the soft-style colour points sit |
| `src/js/04-soft-shader.js` | Soft-style GLSL: field, grain, hatch, bloom (`VS`, `FS`, `HATCH_GLSL`) |
| `src/js/05-flow-shader.js` | Flow/Sky GLSL, `ROAM_GLSL` (drift that can close into a loop, shared by every moving style) and the standalone `flowProgram` / `flowQuad` / `flowDraw` (also copied into the embed snippet) |
| `src/js/05b-image-shader.js` | `GRAIN_GLSL` / `LAB_GLSL` (shared with thermal), image GLSL (warp, colour contest, rim, stipple grain) and the standalone `imageProgram` / `imageMap` / `imageDraw` (also copied into the embed snippet) |
| `src/js/05c-thermal-shader.js` | Thermal GLSL (height read through a looping run of colours, sweep, dots, pointer warmth) and the standalone `thermalProgram` / `thermalMap` / `thermalDraw` (also copied into the embed snippet) |
| `src/js/06-gl-context.js` | The WebGL context, uniforms, the flow, image and thermal programs, `MAXBUF` |
| `src/js/07-state-presets.js` | `DEFAULTS`, the presets for every style, per-style look keys, live state `S` |
| `src/js/07b-image-study.js` | Studies a picture: finds the art inside a mockup, its colours, a small map of where each sits (`S.ref.map`), direction, edges, rim, grain; the made-up starter studies; `imageStops`, `imageParams` |
| `src/js/07c-thermal-map.js` | Turns the word or photo into a small map the shape of the frame; `thermalStops`, `thermalParams` |
| `src/js/08-theme.js` | Light/dark toggle |
| `src/js/09-sliders.js` | Slider specs and `makeSlider` for every rail slider |
| `src/js/10-dial.js` | Direction dial drag and paint |
| `src/js/11-colour-tiles.js` | Colour tiles with the in-place HSB picker and pipette, add colour, paste hex list |
| `src/js/12-mode-style-presets.js` | One/several colours mode, Soft/Flow/Sky/Image/Thermal switch, preset chips |
| `src/js/12b-image-panel.js` | Choose/drop/paste a picture, drag a frame to study one part, add/remove colours against the map (`usePicture`, `restudy`) |
| `src/js/12c-thermal-panel.js` | Thermal's shape switch, word field and photo (`usePhoto`, kept small in `S.photo` so sessions hold it) |
| `src/js/13-playback.js` | Animation loop (`frame`), play/pause, clocks |
| `src/js/14-grain-type.js` | Grain type segmented control |
| `src/js/15-format-size.js` | Aspect ratios (plus the picture's own), exact pixel size, the zoom pill |
| `src/js/16-seed-shuffle-reset.js` | Seed readout, shuffle, content overlay toggle, `applyState`, Reset with undo |
| `src/js/17-render.js` | `currentStops`, flow params, `loopLen` (Loop on: how long the drift takes to close), `render`, `build` / `rebuildLight` |
| `src/js/18-canvas-view.js` | Fit and backing-store sizing (`resize`), wheel zoom, drag pan, click/double-click zoom |
| `src/js/19-export.js` | `toast`, PNG download, copy CSS, copy live embed code |
| `src/js/20-timeline-model.js` | Timeline state, tween lists, easing, Oklab colour mixing, `evalAt`, flow time |
| `src/js/21-timeline-ui.js` | Playhead/seek, auto-keying, track render and drag, length, copy/paste/delete keys |
| `src/js/22-sessions.js` | Saved sessions in localStorage (`gs-sessions`): fill in settings older sessions lack (`hydrate`), save, save as new, load with undo, dirty dot |
| `src/js/23-video.js` | Video row and MP4/WebM recording with MediaRecorder; with Loop on the clip ends where it starts |
| `src/js/24-keys-boot.js` | Copy hex, keyboard shortcuts (R, T, space), boot calls |

## Other files

| File | Owns |
|---|---|
| `index.html` | Built output — the page Marilyn opens. Don't edit |
| `changelog.html` | Features, shortcuts and dated changes for Marilyn, on one page she double-clicks. Edited by hand, not built. Highlighted words take comments, kept in localStorage; "remove" in one fades its words. Entries can carry a clip, stills or a working copy of a control (`FIGURES`) |
| `thermal-ideas.html` | The first Thermal samples, linked from `changelog.html`. Kept as it was |
| `gradient-nodes-inspiration.html` | The references behind Gradient Nodes, with links, credits and notes. Its media is in `inspo/`, which git ignores |
| `scripts/changes-clips.mjs` | Records the clips and stills in `changelog.html` from the real app and writes them into the media block at its end. Needs Chrome, ffmpeg and Playwright; the "before" still of Flow needs `gradient-studio-v8.html`, which is only on Marilyn's Mac |
| `scripts/build.mjs` | The build (`--check`, `--force`) |
| `scripts/.built.json` | sha256 of the last build, for the hand-edit guard |
| `tests/docs-map.test.mjs` | Map and freshness test |
| `gradient-studio-v4…v8.html` | Frozen older versions; new versions go in git, not new files |

## Gradient Nodes — `nodes/` → `gradient-nodes.html`

A second page: the same looks as a node editor. `node scripts/build-nodes.mjs`
pastes `nodes/page.html` and its pieces together, in the same way as above. It
borrows some `src/js/` pieces unchanged (colour maths, shaders, presets) through
`@@ ../src/js/…` lines, so **a change to one of those means rebuilding both
pages**. The Nodes and Studio views edit one document (`G`); what is planned
next is in `nodes/PLAN.md`.

| File | Owns |
|---|---|
| `nodes/page.html` | Markup and the include lines |
| `nodes/PLAN.md` | What each phase adds, and what the references taught |
| `nodes/changelog.html` | Gradient Nodes' own features, shortcuts and dated changes. Edited by hand, not built. Kept in this folder so its comments file stays apart from Gradient Studio's |
| `nodes/scripts/changes-clips.mjs` | Records the clips in `nodes/changelog.html`. `APP_FILE=<page>` films another copy of the app |
| `nodes/geist.woff2` | Geist, set into the page by the build |
| `nodes/css/01-base.css` | Theme tokens, buttons, bars, menus, toast |
| `nodes/css/02-board.css` | Board, nodes, sockets, wires, the Studio stage |
| `nodes/css/03-panel.css` | Sidebar, slider rows, chips, swatches, phone layout |
| `nodes/css/04-save.css` | The save window |
| `nodes/css/05-colour.css` | The colour picker |
| `nodes/js/00-icons.js` | Icons |
| `nodes/js/01-engine.js` | WebGL2: textures, compiling a node's shader, painting it, `blit` |
| `nodes/js/02-nodes.js` | Every node (`NODES`): inputs, settings, shader, presets. Gradient's four styles are in `STYLES`, and `restyle` moves between them. A new node is one entry here and its words in `nodes/js/02b-words.js`; menu, previews, panel and saving follow |
| `nodes/js/02a-symbols.js` | Symbol, Tile and Sticker. Symbols are worked out as paths (`layOut`, `drawing`), which both the picture and the SVG (`svgOf`) are drawn from. Letters (`LETTERS`), shapes, Shuffle, and pictures with nothing behind them (`drawClear`) |
| `nodes/js/02c-burn.js` | Burn, ported from the Fuzzy Burn page: its shader, its presets (`BURNS`, the first being how a new one starts) and where the picture's own edges are. `edges` tells a preview to show the whole picture |
| `nodes/js/02b-words.js` | The name and plain-words description of every node and setting (`WORDS`, `HINTS`) |
| `nodes/js/03-studio.js` | Runs the Studio's Soft, Flow, Sky and Thermal shaders for the Gradient node; pictures for the Image node |
| `nodes/js/04-flow.js` | The document, undo, saving (`gs-nodes`), wiring rules, updating flows saved by older versions (`tidyDoc`), which nodes have no picture (`lacks`), and working out the picture (`runNodes`) |
| `nodes/js/04b-palette.js` | Colours read out of a picture (`coloursOf`, kept until the picture's settings change), and what each node with a Colours socket makes of them (`dress`). `n.p.own` means they were changed by hand |
| `nodes/js/05-board.js` | Pan and zoom, drawing nodes and wires, dragging, selecting, tidying |
| `nodes/js/05b-previews.js` | Small live pictures: Add menu tiles, the looks they go through (`LOOKS`), a setting's effect on hover (`openPeek`), pictures repainted after each change (`keepStill`), flow thumbnails |
| `nodes/js/06-menus.js` | Add menu, slotting a new node into a chain (`slotIn`), blending two pictures (`blendWith`), signal-to-slider menu, the list of flows |
| `nodes/js/06b-suggest.js` | The faint next steps on the board, what goes well after what (`NEXT`), their switch, and the + on a wire. Loads after `07-panel.js` |
| `nodes/js/07-panel.js` | The sidebar, built from a node's settings, for both views |
| `nodes/js/07b-colour.js` | The colour picker a swatch opens (`openColour`): a saturation and brightness field, a hue strip, numbers and hex, in the page rather than the system's window. `picking` is the swatch it belongs to |
| `nodes/js/08-picture.js` | Clock, drawing loop, preview, Studio view, scrubber |
| `nodes/js/09-export.js` | `toast`, drawing at full size (`drawTo`), the MP4 writer and encoder, live recording where there is no encoder |
| `nodes/js/09b-save.js` | The save window: choices, file sizes, progress, and the GIF writer. Its state is `SV` |
| `nodes/js/10-starters.js` | The flows to start from |
| `nodes/js/11-boot.js` | Shortcuts, buttons, dropped and pasted pictures, boot |
| `scripts/build-nodes.mjs` | The build (`--check`, `--force`) |
