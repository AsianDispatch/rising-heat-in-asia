# Rising Heat in Asia — The Toll it Takes on Your Body Organs

A scrollytelling visual story built with **Svelte 5 + Vite** and **GSAP**, with a
small home-grown scroll engine (`src/lib/scroll.js`). Desktop and mobile layouts
are both complete, each with its own 16:9 / 9:16 artwork.

---

## Mobile

### Previewing it

Open DevTools → device toolbar (Cmd/Ctrl-Shift-M) and pick any phone. Crossing
the breakpoint **reloads the page automatically**, keeping your place in the
story, so you can toggle back and forth freely.

That reload is not a convenience — it is the only honest way to switch. The
scenes inline their SVGs and measure layer geometry out of them once, at mount,
so there is no swapping the files under a running timeline. The same handler is
what makes a reader rotating their phone mid-story get the right artwork.

If you ever see the desktop artwork at a phone width, the page has not reloaded
since the width changed; a manual refresh always fixes it.

### How it works

The breakpoint is **767px**, declared once in `src/lib/viewport.js` (`MOBILE`)
and mirrored in the `@media` blocks in `src/app.css`. Below it the scenes load
9:16 artwork instead of 16:9.

Raster art swaps via `pick()` and SVG scenes load a different file entirely —
the portrait route has 34 numbered segments where the landscape one has 51, so
the route reveal selects segments **by numeric id** rather than by parent group
and works with either. The portrait organ artwork carries identical layer ids to
the landscape one, so that whole scene is shared code with only the filename
changing.

`pick()` resolves once, at mount, and is deliberately not reactive: the scenes
inline their SVGs and measure layer geometry out of them at start-up, so
swapping the file under a running scene would mean rebuilding every timeline.
Rotation crosses the breakpoint and invalidates those measurements, which is
what `onBreakpointChange` is for.

**Every scroll-critical height is in `svh`, not `vh`** — see the note in
`src/app.css`. Mobile browsers grow `vh` as the address bar retracts, which
would resize every pinned stage mid-scroll and shift the story under the
reader's thumb.

---

## Quick start

```bash
npm install
```

```bash
npm run assets
```

```bash
npm run dev
```

`npm run assets` only needs re-running when something in `assets-source/`
changes. `npm run dev` serves the story at <http://localhost:5178>.

To produce the deployable site:

```bash
npm run prepare-site
```

That runs the asset pipeline and then the build, writing everything to `docs/`.

---

## Publishing to GitHub Pages

1. Commit the whole folder, **including `docs/`** — that is the built site.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch*, Branch:
   `main`, Folder: **`/docs`**.
3. The story appears at `https://<user>.github.io/<repo>/`.

The build uses relative asset URLs (`base: './'`), so it works from any
repository sub-path without being told the repo name.

### Embedding in the CMS

```html
<iframe
  src="https://<user>.github.io/<repo>/"
  title="Rising Heat in Asia"
  width="100%"
  height="100%"
  style="border:0;display:block;width:100%;height:100%"
  loading="lazy"
></iframe>
```

The story is roughly ten viewports tall and scrolls **inside** the frame, so the
iframe needs to fill the immersive viewport and must not have scrolling
disabled. Every `100vh` in the layout resolves against the iframe's own height,
so it adapts to whatever box the CMS gives it.

---

## How the scroll engine works

Two different jobs, two different tools — this split is deliberate:

| Job | Driver | Why |
| --- | --- | --- |
| Continuous scrubs (organ reveal, sun travel, route drawing, cards, image dissolves) | `scrub()` in `src/lib/scroll.js` | Reads the element's rect on a rAF-throttled scroll. Self-correcting: any jump is reconciled on the next frame. |
| Short text blocks fading up | `IntersectionObserver` with a threshold (`src/lib/reveal.js`) | A crossing-based observer detects a step via a 1px band at its offset line, which a short paragraph can skip on a fast scroll and never come back from. |

**Scrollama is no longer used.** It drove the step hand-offs originally, but
every remaining piece of discrete state — which organ is lit, which backdrop is
showing — is now derived from the *same* scrub that moves the copy. Two reasons
it had to go, both from things that were visibly wrong:

1. A crossing-based observer can be skipped by a scrollbar drag, which left the
   wrong organ lit for the rest of the section.
2. A step *event* can only fire a fixed-duration tween, so the image change ran
   on the animation's clock rather than the reader's and lurched when they
   scrolled quickly. A seamless dissolve has to be written from scroll position
   every frame, which a discrete event cannot express.

The dependency has been removed from `package.json` accordingly.

Four details are load-bearing and easy to undo by accident:

- **The transition strip is deliberately script-free.** Its section carries
  symmetric `-50svh` margins, so the section's centre line *is* the seam between
  the two scenes, and centring the band pins it there at every scroll position
  with nothing to fall out of sync. An earlier version scrubbed a parallax onto
  it and that offset was what exposed the join.
- Any section that *starts* at a strip seam must hold its content clear by
  `--strip-clear` (half the band height plus a margin). Both scroll at 1x, so
  content inside the band's reach is covered permanently, not just during the
  transition.
- The strips used to be skewed, which made the thickness a *derived* value —
  a band tilted by θ had to be at least `W·tanθ` thick or the seam reappeared at
  the left and right edges. That constraint, the hand-maintained tangent
  constant, the counter-skew on the content and the slope allowance in the
  mobile padding are all gone now the strips are level. Worth knowing only if
  someone proposes re-tilting them: the thickness would have to come back under
  the same rule.

- **Pinned scenes measure progress from the top of the viewport.** The step
  boxes sit under a sticky stage via `margin-top: -100vh`, so each one starts
  flush with the pinned stage. Progress is `-box.top / box.height` (`pinned()`).
  Any other origin starts the animation already part-played.
- **`chase()` never scrubs a timeline directly.** Scroll input arrives in
  lumps; each update instead retargets a short eased tween on the timeline's
  playhead, which is what keeps the motion smooth on a trackpad flick. The
  case-study cards are the exception — they are applied straight, because a
  card that is supposed to travel *with* the page must not lag it.
- **The cover's reveal timeline is exactly 6 seconds long, and that is a
  contract.** The sun's travel is the slowest tween in it; the organ stagger and
  the headline outline are timed to finish on the same beat (`0.4 + 3.2 + 2.4`).
  Because the timeline ends when the sun arrives, progress 1 coincides with the
  end of the step — which is what lets the headline start clearing the instant
  the sun settles. Lengthening any one tween desynchronises all three.

---

## The asset pipeline

The supplied artwork totalled **~19 MB** — both SVGs had every layer embedded as
a base64 PNG. `scripts/optimize-assets.mjs` reads `assets-source/`, extracts each
raster to WebP (trying lossy and lossless, keeping the smaller), rewrites the SVG
to reference the external file, and scopes the SVG's `<style>` block so its
generic class names (`.s0`, `.cls-1`) cannot leak into the page once the markup
is inlined.

**Result: ~19 MB → 2.6 MB**, with no change to the artwork's geometry or layer
IDs, so the animation code still addresses `#Heart`, `#Sun_Image`, `#Blue line`
and the rest by their original names.

Originals in `assets-source/` are never modified. Edit the artwork there and
re-run `npm run assets`.

---

## Notes for the client

- **The tips graphic numbers its badges by position, not by the order of the
  `TIPS` array** in `TipsGraphic.svelte`. The two artwork files lay the tiles out
  differently — landscape is 3×2, portrait is 2×3 with light-clothing last — so
  numbering by array order made the phone read 1,2 / 4,5 / 3,6. Sorting by row
  then column keeps 1–6 flowing naturally in either layout while each number
  stays welded to its own illustration and its own text. A consequence worth
  knowing: badge 3 is "light clothing" on desktop and "eat fresh food" on a
  phone. Nobody sees both, and the number is a positional affordance rather than
  a canonical id, but do not "fix" one to match the other.
- **The written six-tip list is gone**, as asked. Each tip now lives only on its
  hotspot — which is why every hotspot is a real `<button>` carrying its full
  text as its accessible name. For a screen-reader user those labels *are* the
  content, so they are not decorative and must not be trimmed to "Tip 3".
- **`docs/` now carries both asset sets** (~6 MB on disk), but a reader only
  ever downloads one: `pick()` resolves the breakpoint before any scene requests
  its artwork, so phones fetch only the 9:16 files and desktops only the 16:9.

- **The map pin is generated**, not supplied — `optimize-assets.mjs` draws it in
  the story palette. Approved as-is; to swap it later, drop a replacement at
  `public/graphics/location.png` after running the pipeline.
- **The organ scene resolves its layers by structure, not by exact ids**, because
  successive re-exports kept renaming them. Each organ is a wrapper group; the
  child whose id ends `_grey` is the greyed stand-in, every other child is part
  of the coloured state, and the glow gets pulsed. Two shapes have arrived so
  far and both work: the heart nests halo, fill and outline inside `Heart-2`,
  while the kidney leaves its glow (`Kidney-2`) and fill (confusingly named
  `Black_White_2_Image`, though it is the coloured layer) as *siblings* of the
  grey. Matching `${key}-2` alone treated only the glow as the colour and left
  the fill switched on permanently underneath it.
  **Do not narrow this back to exact ids** — and if a layer does go missing the
  console warns rather than failing silently.
- **The Asia chart is now our own file**, `assets-source/noaa-diverging-annual-bars-embed.html`,
  copied verbatim to `public/graphics/asia-temperature-chart.html`. It is
  iframed rather than inlined because it carries `*`, `html` and `body` rules
  that would leak into the story. Being same-origin, the scene reads its height
  directly instead of negotiating over postMessage as the Flourish and
  Datawrapper embeds had to.

<details>
<summary>Superseded: the Flourish embed</summary>

- **The Flourish chart in the Asia section is a third-party embed**
  (`flo.uri.sh/visualisation/29807609`). Flourish's plain iframe is a fixed
  600px; its responsive behaviour lives in a separate embed script, and an
  inline `<script>` in a component's markup never runs — so the one thing that
  script does, listening for the chart's height message, is reimplemented in
  `AsiaScene.svelte`. It is progressive enhancement: if no message arrives the
  CSS height stands, so the chart is never broken, only better fitted. The
  listener also checks the message came from our own frame before acting, which
  Flourish's does not — worth keeping, since the story itself runs inside the
  publisher's iframe. Swapping in a new chart means changing only the `src`.
- **The embed carries Flourish's stock `sandbox` list**, including
  `allow-top-navigation-by-user-activation` — which permits the chart to
  navigate the *top* page on a click, and here that top page is the publisher's,
  not ours. It is what Flourish ships and it is needed for their source and
  "Create a chart" links; drop that one token if the CMS objects. The chart
  still renders without it.

</details>
- **`assets-source/cooltips-six-boxes.svg` is unused.** The tips section uses
  `cooltips.jpg` as specified; the SVG was in the folder but not asked for.
- **Every scene runs full-bleed**, which means 16:9 artwork is cropped on the
  short axis rather than letterboxed. Keep anything essential away from the
  outer ~8% of new artwork. On the metro map the route sits comfortably inside
  that margin; the centred text cards do sit over the middle of the frame, so
  new illustrations should not put critical detail dead centre.
- **Bold runs inside the Fariha pull-quote** are set in `#995B00`, matching the
  drop cap, since the brief did not specify a colour for them.
- **The organ panels use a deeper ink than `#545454`.** Their `#73A5CA` ground
  only reaches 2.97:1 against `#545454`, well under the 4.5:1 WCAG AA needs for
  16px copy. The panel colour is exactly as briefed; only the text colour moved,
  to `--ink-on-blue`. Reverting is a one-line change in `src/app.css` if the
  brief's grey is preferred.
- **Two copy fixes** in the "most affected" scene: a stray opening quote mark
  before "Dr Subarna Goswami" (it is reported speech, and the quotation proper
  is the pull-quote that follows), and one before "There are many more like
  Prasad." Both would have left unclosed quotes on the page.
- **The closing tips list** had items 3 and 4 run together on one line ("Wear
  light clothing (cotton-fabric) 4. Eat fresh and homemade food"); they are
  split into separate items.
- **Duplicate element IDs across the inlined SVGs.** The cover and organ artwork
  both contain `Heart`, `Brain`, `Liver_Fill_Image` and friends, so the document
  has repeated ids. Nothing is broken today — every component scopes its queries
  to its own `<svg>` root, and no artwork uses `url(#…)` references that could
  resolve to the wrong node — but it is invalid HTML and a trap for anyone who
  later adds a gradient or clip path. Worth namespacing per-file in the pipeline
  as a cleanup pass.

---

## Project layout

```
assets-source/     original artwork, untouched — the pipeline's input
public/graphics/   pipeline output: optimised SVGs + WebP layers
src/
  App.svelte       section order, reading-progress bar, load curtain
  app.css          palette, type scale, shared editorial pieces
  lib/
    CoverScene.svelte       pinned opening: organ reveal, sun, title hand-off
    TipsGraphic.svelte      the six interactive cooling tips
    DiagonalStrip.svelte    the skewed orange transition (place/heading/note)
    VaishnaviScene.svelte   case study one: metro route + three cards
    FarihaScene.svelte      case study two: prose on cream
    AsiaScene.svelte        why Asia is warming faster
    OrganDamageScene.svelte pinned body: four organs, four panels
    AffectedScene.svelte    who is most affected: three backdrops
    FutureScene.svelte      closing recommendations and tips
    scroll.js               chase / scrub / pinned helpers
    reveal.js               fade-up-on-enter action for prose blocks
    svg.js                  SVG fetch, decode-wait, layer helpers
scripts/           the asset pipeline
docs/              build output — this is what GitHub Pages serves
```
