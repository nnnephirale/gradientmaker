# Gradient Studio

A gradient maker in one self-contained page: Soft, Flow, Sky, Image and Thermal styles
drawn with WebGL (Image studies a reference picture and paints its own version;
Thermal heats a shape, word or photo from inside, on black), presets per style, saved sessions (localStorage), a keyframe
timeline and MP4/WebM recording. Marilyn opens `index.html` by double-click
from disk — no server, no launcher, no dependencies. Keep it that way.

## Edit `src/`, never `index.html`

`index.html` is built. The sources are:

- `src/page.html` — the page markup, with `@@ css/…` / `@@ js/…` lines where each piece goes
- `src/css/NN-*.css` — styles, in page order
- `src/js/NN-*.js` — the script, in page order. All pieces join into **one**
  classic `<script>` and share one top-level scope; order matters and boot runs
  last. They are not modules.

After any change to `src/`, rebuild and test:

```bash
node scripts/build.mjs
node --test tests/*.test.mjs
```

The build refuses to overwrite an `index.html` that was edited by hand; move
the edit into `src/` (or pass `--force` to discard it). A new piece needs a
`@@` line in `src/page.html` — the build fails on a file it does not include.

## Gradient Nodes

`gradient-nodes.html` is a second page, a node editor, built from `nodes/` (never
edit it directly). It shares colour, shader and preset files with `src/js/`, so
after changing either folder run both builds. Its plan is in `nodes/PLAN.md`.

```bash
node scripts/build-nodes.mjs
```

## Rules

- Docs change with the code. Adding, removing, renaming or repurposing a file
  in `src/` means updating its line in `ARCHITECTURE.md` in the same commit —
  the test fails otherwise.
- Don't update `changelog.html` unasked. Once visible work has settled, offer in one line to update it,
  and on a yes cover everything since the last entry in one pass: add it at
  the top of `CHANGES`, and update `FEATURES` / `SHORTCUTS` if they changed. Plain
  words, no file paths. When seeing it says more than reading it, add a figure
  (`FIGURES`): a working copy of a simple control, or a short zoomed-in clip of the
  app in use, recorded with `node scripts/changes-clips.mjs <name>`. Not every entry
  needs one. Look at the recording before handing it over.
- Gradient Nodes has its own page, `nodes/changelog.html`, under the same rules
  (clips: `node nodes/scripts/changes-clips.mjs <name>`). Its comments don't arrive by
  themselves; read them with `comments.mjs list "<project>/nodes"` before updating it.
- Git history is the version record. Don't copy the page into a new
  `gradient-studio-vN.html`; commit instead. The old `gradient-studio-v4…v8.html`
  files are frozen snapshots — leave them alone (only v4–v6 are tracked).
- `.gitignore` ignores everything by default (licensed fonts, brand assets);
  new tracked paths must be allowlisted there.
- Don't merge, push or deploy without Marilyn's OK.
