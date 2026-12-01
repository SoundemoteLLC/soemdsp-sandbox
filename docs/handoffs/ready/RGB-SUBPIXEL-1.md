# RGB-SUBPIXEL-1 — RGB subpixel / pixel-grid screen shader

Status: **built on master** (see the Subpixel module). Asked for by Argi on
2026-11-30: a screen shader where zooming in reveals individual R, G and B
subpixels, like a real LCD or CRT up close.

Written from the current `master` tree: Brightness Contrast
(`brightnessContrast`, commit `aec269f6`), `docs/SHADER_BRIGHTNESS_LENS_PLAN.md`,
CRT Raster, Place, Bloom & Glow, the parked `pixelGrid` stub, and the picture
module rules in that plan.

Related: `docs/SHADER_BRIGHTNESS_LENS_PLAN.md` (Brightness Contrast is built;
Lens Distortion is not), `docs/SHADER_MODULATION_PLAN.md`,
`docs/ADDING_HARDCODED_SANDBOX_MODULE.md` (picture module, not C++ DSP),
`docs/handoffs/ready/` for the handoff shape.



## Follow-up (Argi, 2026-12-01)

Circuit-builder zoom as the grid driver was wrong in practice: the
picture changed wildly while zooming the graph, and the triads were
hard to read. For now that link is removed. The Zoom knob is replaced
by **Pixel Size** (`pixelSize`, 1…64 px, step 1, default 8): output
pixels per emulated screen pixel, independent of `nodeGraphZoom()`.
No standing alias from the old `zoom` key
(APP_POLICY §1); a saved Zoom value is ignored and Pixel Size starts
at 8. The `uGraphZoom` uniform lived only in this module and was
deleted; no shared shader zoom hook was added to core.

### Second follow-up: pixelate in place, no Pan (2026-12-01)

In the chain Display In → Subpixel → Screen Glass → Display Out the
displays still zoomed and slid as the graph moved. Real cause: the
shader mapped output to source *around the picture centre*
(`centred / pixelSize + 0.5 * srcSize - pan`), so Pixel Size was a
magnification, not a grid size. Display In's picture is the whole
workspace canvas with every tile placed at its on-screen rect, so at 8
each tile showed a different part of an 8x enlarged layer, and panning or
zooming the graph moved the tiles across it. Subpixel now works in the
incoming picture's own pixels: output pixel `destPx` shows the picture at
`destPx`, grouped into `Pixel Size` x `Pixel Size` cells (4 x 4 tap
average per cell), each split into R, G, B. Nothing is magnified, moved,
or read from the graph camera, `gl_FragCoord`, element rects or
`devicePixelRatio`. **Pan X / Y removed** (it only existed to inspect a
magnified corner); no alias.

Known limit, in shared code and not changed: the Display In layer is
screen-sized by design (`nodeGraphDisplayFxFor` records face rects in
screen pixels), so the grid is anchored to screen pixels and a tile's
content slides under it when the graph pans or zooms, exactly like Screen
Glass bends the whole layer. Anchoring the grid to each tile would need a
world-space Display In layer; that is a separate core change.

## Decisions (Argi, 2026-11-30)

Recorded here so the implemented module matches what was agreed:

- **Name:** label **Subpixel**, type id `subpixel` (not `rgbSubpixel`).
- **PixelGrid:** replace the parked stub. Remove it from the catalog,
  under-construction list, definitions, and efficient-product set, so
  nothing references a dead module. No stored patch in the repo used
  `pixelGrid`. No standing load-time alias (APP_POLICY §1); a leftover
  `pixelGrid` name fails loud. If a patch outside the repo still has
  one, Architect repairs it.
- **Space** defaults to **Display**.
- **All six layouts** ship in v1.
- **Automatic low-zoom fade**, no Fade knob. The 1.5–4 px `smoothstep`
  stays.
- **Zoom** stays in stops, range −1…+6, **default +3**, with built-in
  **Pan X / Y**. (Superseded 2026-12-01: Pixel Size, no Pan.)
- **Circuit-builder zoom does not drive the grid** (revised 2026-12-01;
  see Follow-up above). Pixel Size is a plain 1…64 px control.


## What this is, and what it is not

A small Shader-shelf picture module (label **Subpixel**, type id `subpixel`). Each source pixel becomes one virtual
display pixel, built from a triad (or PenTile group) of coloured subpixels
with a black matrix between them. Zoom in and the stripes or dots resolve.
Zoom out and the grid fades back to the ordinary picture, so it does not
moire against the framebuffer.

It is not:

- **CRT Raster** (`crtRaster`): scanlines and beam widening only. Stack
  that after this module if you want the CRT beam on top of a phosphor
  grid.
- **Screen Glass** (`screenBend`): bow, squircle, vignette, glare. Keep
  that as the glass in front of the screen.
- **Aberration**: uniform plate offsets, not a subpixel layout.
- **Bloom & Glow** (`bloomGlow`): a general highlight bloom. This module
  can have a small in-pass phosphor glow; heavier bloom still belongs
  downstream.
- **Raster RGB**: an audio-to-grid scan display, not a picture effect.
- **LCD Dot**: a meter plate, not a picture shader.
- **PixelGrid** (`pixelGrid`): was a parked under-construction shelf card in the `rgb` category. This module replaces it. A leftover `pixelGrid` type in a patch fails loud; there is no standing alias.

## Naming and shelf

| | |
|---|---|
| Label | **Subpixel** |
| Type id | `subpixel` |
| Shelf | Shader (`catalog.category: "rgba"`, the 🖼️ shelf that already holds Brightness Contrast, Place, Screen Glass, CRT Raster, Aberration, Bloom & Glow) |
| IO | 📺 in, 📺 out. `visualSink: true`. Chrome `LayoutA`. Face 8 gu wide, 6 gu display, same as Brightness Contrast. |

Search notes should include `subpixel`, `pixel grid`, `lcd`, `crt`, `aperture grille`, `shadow mask`, `pentile`, `shader`, `LayoutA`.

## File layout

Match Brightness Contrast exactly:

```
public/modules/subpixel/subpixel-register.js
public/modules/subpixel/subpixel-ui.js
public/modules/subpixel/subpixel-gl.js
public/modules/subpixel/subpixel-display.js
scripts/test_subpixel.mjs
```

Wire the four scripts into `public/index.html` and `public/perform.html`
with a cache-bust query (`?v=subpix-1`), and add `"subpixel"` next to
`"brightnessContrast"` in `public/node-graph-efficient-product.js` (and
the video-graph type list, the same way Brightness Contrast was added).
No C++ / `library/include/soemdsp` work. Do not touch `patches/bugs/` or
any patch files.

## Shared picture-module rules

Copied from Brightness Contrast and `docs/SHADER_BRIGHTNESS_LENS_PLAN.md`:

- Parameter definitions are the only source of limits. Units live in the
  definition (`unit`, `min`, `max`, `mid`, tooltip). No hidden scales in
  the display or the shader.
- Every parameter is read through `nodeGraphPictureParam` (knob plus the
  per-frame mean of each MOD cable, folded and bounded by the definition).
  Discrete choices snap to `step`. Modulated, they switch at the halfway
  point. `constraint: "gpu"` only if a value is a real GPU loop limit;
  v1 should not need it.
- `frameSmoothingSeconds` stays unset unless a parameter turns out to
  need it.
- Fill in definition `tooltip` fields. No hover pop-ups (`title` / mouse
  followers), per APP_POLICY §12.
- Displays are WebGL2 on the shared picture device, same present path as
  the other picture faces. 8-bit RGBA, `LINEAR` + `CLAMP_TO_EDGE` on the
  target, max 4096 on a side, same as Brightness Contrast. The triad path
  does its own nearest / centre sample of the source; do not rely on the
  texture filter for that.
- No legacy helpers, dual keys, or silent remaps.
- Keep working when Viewport In / Out make the circuit view the picture
  (same "screen FX stays live while the engine is stopped" path
  Brightness Contrast uses).
- No picture cable: black output, same as the other picture modules.
- The picture is never shifted or magnified, so nothing leaves the frame.

---

## Controls

| Key | Label | Range | Default | Unit | Notes |
|---|---|---|---|---|---|
| `pixelSize` | Pixel Size | 1…64, mid 8, step 1 | 8 | px | Cell size in the incoming picture's own pixels; pixelated in place, never magnified. 8 shows a clear triad. 1 is 1:1 and the grid fades out. Whole numbers. Independent of circuit-builder zoom. |
| `layout` | Layout | Stripe RGB, Stripe BGR, Stripe RGB H, PenTile, Aperture Grille, Shadow Mask | Stripe RGB | — | Choice. See layouts below. |
| `gap` | Gap | 0…1, mid 0.5 | 0.2 | — | Black-matrix amount. 0 = subpixels tile the cell (still one channel each). 1 = thin slits or dots with a wide black matrix. |
| `glow` | Glow | 0…1, mid 0.5 | 0.25 | — | Soft falloff around each subpixel, like a phosphor or filter bleed. In-pass profile, not a second bloom engine. 0 is a hard mask. |
| `scanlines` | Scanlines | 0…1, mid 0.5 | 0 | — | Darkens the gap between pixel rows. 0 is off. CRT layouts can start with a little; LCD layouts default to 0. For beam widening, stack CRT Raster after this module instead of growing a Beam knob here. |
| `compensate` | Compensate | 0…1, mid 0.5 | 1 | — | Brightness make-up for the black matrix and the 1-of-3 duty cycle. 1 scales so the integral of the mask over a cell is 1 per channel (average colour matches the source). 0 leaves the raw mask, which is much darker. |
| `space` | Space | Display / Linear, step 1 | Display | — | Same switch as Brightness Contrast. Display works on the stored 8-bit values. Linear decodes sRGB, applies mask / glow / compensation, then encodes. Modulated, it switches at the halfway point. |

Pixel Size is the only size control. Circuit-builder zoom is not
multiplied in. The automatic 1.5–4 px fade still applies to this size.

Automatic low-zoom fade, no extra knob in v1: fully the triad look when
\(2^{Z} \ge 4\), fully the ordinary linearly-filtered picture when
\(2^{Z} \le 1.5\), `smoothstep` in between. That is what kills moire when
a triad is only a couple of framebuffer pixels wide.

## Layouts

One source sample per virtual pixel (the centre of that cell, nearest /
explicit UV). Then the cell is coloured by a mask. Do not chromatically
sample neighbouring source pixels; this is "the picture's pixels, seen as
a screen," not subpixel-aware font rendering.

1. **Stripe RGB** (default). Vertical stripes, R then G then B, left to
   right inside the cell. Classic LCD.
2. **Stripe BGR**. Same, B then G then R (some panels, and a lot of
   phone screens).
3. **Stripe RGB H**. Horizontal stripes, R / G / B top to bottom. Same
   code as (1) with the axes swapped.
4. **PenTile**. RGBG diamond / PenTile: two green sites, one red, one
   blue, in a 2×2-ish cell so green is denser. The virtual pixel is still
   one source sample; the extra green site repeats that pixel's G.
5. **Aperture Grille**. Vertical phosphor stripes like (1), but with
   rounded, slightly gapped profiles (cylindrical phosphors) rather than
   hard rectangles. Scanlines pair naturally with this one.
6. **Shadow Mask**. Delta triad: R, G and B as compact dots on a
   triangular lattice, rows staggered by half a cell. The classic CRT
   shadow-mask look.

All six are one `int` uniform and belong in v1 if they stay in a single
fullscreen pass. If time gets tight, ship 1–3 and 5 first (the stripe
family), and leave PenTile and Shadow Mask as a short follow-up rather
than a half-finished switch.

## How the picture maps to a triad

In place, in the incoming picture's pixel space (no centre, no pan, no
zoom):

```
pixelSize = max(uPixelSize, 1.0);              // Pixel Size knob, picture px per cell
destPx    = vUv * uOutSize;                    // uOutSize == incoming picture size
cellF     = destPx / pixelSize;
cell      = floor(cellF);
frac      = cellF - cell;                      // 0..1 inside the cell
src       = average of 4x4 taps over the cell at (cell + 0.5) * pixelSize;
mask      = layoutMask(frac, cell, uLayout, uGap, uGlow, uScanlines);
comp      = mix(vec3(1.0), 1.0 / max(maskIntegral, eps), uCompensate);
col       = src * mask * comp;
fade      = smoothstep(1.5, 4.0, pixelSize);
filtered  = texture2D(uPic, vUv);              // LINEAR, the un-gridded picture
col       = mix(filtered, col, fade);
```

`layoutMask` returns a vec3 in 0..1. For Stripe RGB with gap \(g\):

- Split the cell into three horizontal thirds.
- Inset each third by \(g/2\) of that third's width (and a matching
  vertical inset if Scanlines > 0).
- The R third is `(src.r, 0, 0)` times a window (hard box, or a smooth
  profile when Glow > 0). G and B likewise.
- Glow is a soft shoulder on that window, not a screen-space blur, so
  one pass is enough for v1.

Aperture Grille uses a smoother cylindrical window on the same thirds.
Shadow Mask and PenTile place compact discs or diamonds at the lattice
sites instead of stripes; Gap shrinks the discs, Glow softens their edge.

`maskIntegral` is the average of the mask over one cell, per channel. It
can be a closed-form value from Gap / Glow / Layout (preferred, no
extra pass) or a small baked constant per layout if the profile makes a
closed form ugly. Do not estimate it by sampling the neighbourhood every
fragment.

`uOutSize` is the incoming picture's size in pixels (the renderer is
created at that size). The shader never uses the face canvas size, graph
zoom or pan.

Space handling, copied from Brightness Contrast:

- **Display** (default): the math above runs on the stored values, same
  as Chroma Color and the default Brightness Contrast path.
- **Linear**: `srgbToLin` the source sample and the fade-path sample,
  apply mask / glow / compensation, then `linToSrgb`. Reuse the same
  0.04045 / 12.92 / 2.4 helpers as `brightness-contrast-gl.js`.
- Linear is the honest space for glow and compensation. Default stays
  Display so a chain of Shader modules feels consistent, unless Argi
  prefers Linear (open question).
- The destination is still 8-bit. Values above 1 clip on write. No
  hidden tone map and no extra `clamp(col, 0, 1)` in the shader, same
  rule as Brightness Contrast. Compensation at 1 should not systematically
  push a full-white source over 1; if a glowing profile would, let the
  framebuffer clip.

## Interaction with Lens Distortion, Place, and graph zoom

The triad size is the **Pixel Size** knob alone (output pixels per
emulated screen pixel). Circuit-builder zoom is not read. The grid is
drawn in this module's output pixels (the picture-chain "screen"),
which for Viewport In is the circuit view at screen resolution, shown
1:1 by Viewport Out. Face backing is unchanged (CSS × dpr, never ×
workspace zoom); the present path and screen-FX core are not modified.

Recommended chain:

```
Place → Lens Distortion → RGB Subpixel → CRT Raster → Screen Glass → Bloom & Glow
```

- **Place** in front reframes the picture (its own Zoom is only ±1 st).
  It does not set how large the LCD pixels are; this module's Pixel Size does.
- **Lens Distortion** in front warps the picture; the subpixel grid stays
  regular, like a flat screen showing a lensed image. That is the usual
  "picture on a display" look.
- **RGB Subpixel before Lens Distortion** warps the grid itself, like
  looking at a screen through a lens. Valid, not the default
  recommendation.
- **CRT Raster and Screen Glass after**, so scanlines and the glass bow
  sit on top of a straight phosphor grid. CRT Raster's own docs already
  say to wire it after Screen Glass if you want lines that follow the
  glass; either order is a look, and both should stay possible.
- **Circuit-builder zoom does not drive this effect.** Zooming the
  graph only magnifies the already-rendered picture, same as the other
  picture modules. Use Pixel Size to make the triads coarser or finer.

## GPU and performance

- One fullscreen pass: a fixed 4 x 4 tap cell average plus one LINEAR sample
  for the fade path. Constant-bound loops only, no `constraint: "gpu"`.
- Glow is an analytic window, not a separable blur, in v1. If that looks
  too tight, a later pass can add a blur only when Glow > 0. Do not
  start with a bloom pyramid; Bloom & Glow already exists downstream.
- Shared picture device, ping-pong shown/spare surfaces, publish by
  reference, present through `nodeGraphPicturePresent`, same skeleton as
  `brightness-contrast-gl.js`.
- Cheap at 1:1 and at high zoom (the fade becomes a mix or a straight
  triad). Avoid any per-fragment loop over neighbouring cells.

## Test checklist

Follow `scripts/test_brightness_contrast.mjs`: assert definition ranges,
units, tooltips, no hover `title`, `nodeGraphPictureParam` on the display,
the four scripts in `index.html` / `perform.html`, and a small Swiftshader
draw of the fragment math.

Manual / GL checks, each once, re-run only failures, 15-minute time box:

- Default face (Pixel Size 8, Stripe RGB) shows clear vertical R, G, B stripes
  on a known test picture (a white field, a red field, and a 1-px
  checker or photograph).
- A white field at Compensate = 1 is close in average brightness to the
  bypassed picture; at Compensate = 0 it is obviously darker.
- Zoom 0 (and −1) matches the input with no visible grid and no moire.
  Zoom around +1…+2 is a clean fade, not a sparkle.
- Layouts 1–3 are obvious swaps / axis flips of the same idea. Aperture
  Grille is softer stripes. Shadow Mask and PenTile (if shipped) show
  dots / a diamond, not stripes.
- Gap 0 vs 1, Glow 0 vs 1, Scanlines 0 vs 1 each do one visible job and
  do not break compensation entirely.
- Space = Linear vs Display on the same mid-grey / saturated picture:
  both work; Linear glow looks a little more even. No NaNs.
- Pixel Size does not move or magnify the picture: a mark stays where it was and only gets blockier.
- No 📺 cable: black output.
- Stack smoke (one patch, do not sweep the catalog): Place → RGB
  Subpixel, and RGB Subpixel → CRT Raster. Confirm the grid stays
  axis-aligned when Lens Distortion is not in the patch, and that
  graph-camera zoom does not change the baked grid density.

Testing scope: only this module and the script includes that wire it.
No full-patch or all-module testing unless Argi explicitly approves it
in chat. This plan cannot pre-authorize it. No REAPER. Commit, then
stop after reporting.

## Open questions

All of the original questions were decided on 2026-11-30 (see Decisions
above). Left as notes, not blockers:

- The recommended chain is still Place → Lens Distortion → Subpixel →
  CRT Raster → Screen Glass → Bloom. None of those were absorbed.
- Circuit-builder zoom as a shared driver is parked (2026-12-01).
  Pixel Size is the size control until that is designed again.
