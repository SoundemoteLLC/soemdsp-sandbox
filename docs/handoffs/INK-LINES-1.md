# INK-LINES-1: Ink-like plot lines (Ending Thickness + Slope)

Status: plan, not built. Origin: Argi, 2026-12-02, relayed by Sandy (ink-like plot display lines: Ending Thickness % plus Slope). Written by Badger from a read of the current `master` tree. No code was changed.

Related: APP_POLICY §1, §3, §12, §15, §18, §21c, §25; `docs/DISPLAY_SETTINGS_NUMBERS_PLAN.md`.

## 1. What it is

Make the clinical plot displays look good as ink-like lines: a stroke that can thin from the fresh width down to a chosen ending width as the trail ages. The idea came from an XY trace whose strokes already look thick and thin (see §2.3).

Two new Display Settings on the shared `plotFace` schema:

- **Ending Thickness** — the percent of fresh stroke width the oldest trail ends at. Default **100%** = today's uniform-width look. Off is this natural value, not a special case: when Ending Thickness is 100%, every age draws at full Line thickness, whatever Slope is.
- **Slope** — the taper shape: how fast the width moves from 100% toward Ending Thickness over trail age. This is a curve, not DSP.

Width thinning sits **alongside** any brightness / alpha fade, and does not replace it. Clinical plots today have no age fade (uniform colour along the window; Line blur is only the Expo edge skirt). If a trail fade is added later, both multiply: fade changes ink strength, this changes width.

## 2. Which displays are plot-style (survey)

Plot-style, in this tree, is the **clinical Plot family**: one renderer (`plot`), one settings schema (`plotFace`), one drawer. Three modules:

| Module type | Face label | Definition |
| --- | --- | --- |
| `plot1d` | 1D Plot | `public/node-graph-module-definitions.js` (~25886) |
| `plot1dStereo` | 1D Plot Stereo | same file (~25906) |
| `plot2d` | 2D Plot | same file (~25926) |

All three are declared `displayType: "plot"`, `displayModes: [{ key: "plot", renderer: "plot", settingsSchema: "plotFace" }]`. No other module registers that renderer or schema.

**This plan applies to all three.** 1D Plot Stereo uses the same taper on both lines (same age). 2D Plot is the XY case, and is where the taper will read most like ink.

### 2.1 Where the trail is drawn

| Role | Path |
| --- | --- |
| Drawer (window, points, stroke / fill / dots) | `public/modules/plot/plot-display.js` — `drawNodeGraphPlotItem` (~304), registered as `nodeGraphModuleScopeCustomRenderers.plot` (~403) |
| Defaults + normalize (persist bag is `node.traceDisplaySettings`) | same file: `nodeGraphPlotFaceDisplaySettingsDefaults` (~24), `normalizeNodeGraphPlotFaceSettings` (~50), `nodeGraphPlotFaceSettingsForNode` (~80) |
| 1D points (Linear / Discrete / Sinc, plus the dense min/max band) | `nodeGraphPlotLinePoints` (~158) |
| 2D / XY points (Discrete = a dot per sample) | `nodeGraphPlotXyPoints` (~241) |
| Shared stroke (constant `halfPx` today) | `public/lib/visual/gl-line-renderer.js` — `nodeGraphGlLinesStroke` (~2003). Each segment already stores its own half-width at `data[i+4]`; the caller still passes one `halfPx` for the whole polyline. Glow fallback: `nodeGraphGlLinesRibbon` (~2006) |
| Window / sync (end-aligned buffers; start = oldest in the window, end = newest) | `public/lib/visual/scope-sync.js` (shared with 1D Trace and 1D Phosphor). Views: `nodeGraphPlotWindowView` (~100) |
| Display Settings panel (Window / Signal / Line) | `public/node-graph-module-scope-settings-form.js` — `nodeGraphPlotDisplaySettingsRows` (~914). Line group today: Draw, Ink, Skip, Thickness + Blur |
| Active fields | `public/node-graph-module-scope-trace-controls.js` — `plotFace` in `nodeGraphTraceDisplayActiveControlsByType` (~1130) and `nodeGraphDisplaySettingsFieldMeta` (~1501) |
| Suggested ranges (today's Thickness / Blur / Gain clamps live here; see §7) | `public/node-graph-module-scope-settings-controls.js` — `plotFace` (~952) |
| Apply / form IO | `public/node-graph-module-scope-settings-apply.js` (~104), `public/node-graph-module-scope-settings-form-io.js` (~504, ~857, ~1124) |

There is no separate fade/trail pass on these faces. Each frame clears and redraws the current window as one Expo-edge stroke (or dots, or fill + stroke). "Trail age" is position in that window.

### 2.2 Leftover, not in scope

`plot-display.js` (~335) still special-cases `type === "output"` (fold Mono into both 1D Plot Stereo lines). The Output module's face is now Instant Waterfall (`displayType: "waterfall"`, `public/node-graph-module-definitions.js` ~26310). That branch does not make Output a plot-style display. This plan does not move Output, and does not require deleting the branch.

### 2.3 Related, out of scope unless Argi expands

These draw lines or trails, but they are not `plot` / `plotFace`:

- **1D Trace / 1D Trace Stereo / 2D Trace / 2D Trace Stereo**, and X/Y Trace faces on other modules — woscope beam in `public/lib/trace/trace-woscope.js` (and `public/node-graph-module-scope-1d-trace.js`). This is the likely source of the reference look: the beam integral scales deposit by segment length (`/ len`), so slow motion looks thick and fast motion looks thin, plus Ghost / Trail residual fade. Different renderer, different settings schema.
- History-plot Trace helpers in `public/lib/trace/trace-stroke.js` (`fadeWeight`, brightness scales ink). Not used by clinical plots.
- Phosphor / line-burn / 2D Phosphor / Gradient Vectorscope / Vector RGB / Videoscope — energy stamps and residual (`trail` / `ghost` / `burn`), not a vector stroke taper.
- Instant Waterfall (including Output), Music Player waveform (`public/node-graph-sample-waveform.js`), Vactrol scope, Comb Pluck / resonator hit views, formula / clock / pulse faces — other `nodeGraphGlLinesStroke` callers with their own schemas.

Do not add Ending Thickness to those in this plan.

## 3. How the taper works

Age `t` is 0 at the oldest sample in the window (window start; 1D: the left edge) and 1 at the newest (window end; 1D: the right edge). 2D Plot uses the same `t` along the XY path (and per-dot for Discrete).

Suggested mapping (the field definitions own the numbers; this is the shape, not an engine clamp):

    width(t) = lineThickness * mix(ending, 1, curve(t, slope))

`ending` is Ending Thickness as a fraction (100% → 1, 0% → 0). `curve(t, slope)` is 1 at `t = 1` (newest, always full width) and 0 at `t = 0` (oldest, at Ending Thickness). Slope only changes how fast that drop happens in between (for example 0.5 = linear; lower = stay thick longer, then fall; higher = fall sooner and linger thin).

When `ending == 1`, `width(t) == lineThickness` for every `t` and every Slope. That is the off state. Do not write `if (ending === 1) skip taper`.

Line blur (the Expo skirt) stays in face pixels and is not scaled by the taper, so thinning does not also soften or harden the edge (APP_POLICY §15: the skirt sits outside `halfPx`).

Applies to the **stroke** (and to 2D Discrete dots, whose radius follows the same width). 1D Fill / Both: the fill to the zero line, and the fill-only hairline, stay as they are today. Dense min/max-band strokes still taper along column age.

Skip-discontinuity breaks stay breaks; each piece tapers by its samples' window age, not by distance along the visible ink.

## 4. Display Settings, persistence, APP_POLICY

New keys on the existing `plotFace` bag (`node.traceDisplaySettings`), persisted by key, same path as Line thickness:

- `endingThickness` — fraction of fresh width, **0..1**, default **1**. Label **Ending Thickness**, readout in % (this is a real fraction of a whole, APP_POLICY §25.1).
- `thicknessSlope` — unitless taper shape, suggested **0..1**, default **0.5** (linear). Label **Slope**. Final min / max / mid / step live only in the field definition.

Suggested UI: in the Line group of `nodeGraphPlotDisplaySettingsRows`, a pair under Thickness + Blur. Labels stand alone; `title` is empty (APP_POLICY §12, same pattern as Padding / Vactrol thickness). The mouse wheel must not change these values (APP_POLICY §21c); use the existing stepper, do not add a wheel handler.

**Missing or non-finite** (old patches, absent keys) load as the defaults (100% and 0.5). **A stored 0 stays 0** (APP_POLICY §18): Ending Thickness 0 means the oldest ink has no width, not "use default". No aliases, no second spelling, no migration layer (APP_POLICY §1).

Default 100% is also "best look by default" for this change: existing patches and a new Plot keep today's uniform line until the user turns the taper on.

Ranges belong in the Display Settings field definition (`nodeGraphDisplaySettingsFieldMeta` plus the `plotFace` entry in settings-controls / form). The drawer must not clamp these as a second range. This work is JS display, not native DSP; still run `node scripts/check_param_clamps.mjs --changed` if a touched file would trip it, and add no unmarked engine clamps. Plans only suggest ranges.

`normalizeNodeGraphPlotFaceSettings` already `span()`s several plot fields (Gain, Offset, …). Do not add a new drawer-side clamp for these two. Treat absent vs 0 correctly, and leave any cleanup of the existing `span()` calls out of this plan.

## 5. Stroke API

Today `nodeGraphGlLinesStroke(batch, points, halfPx, feather, rgba)` stamps one half-width on every segment. The GPU buffer already has a per-segment half. Extend that helper so a stroke can vary width along the polyline (optional per-point or per-segment halves; when omitted, behaviour is unchanged). The ribbon fallback used when the stroke path is unavailable must follow.

Join adjacent segments whose halves differ so the ribbon does not crack or flare at the vertices. This is the one shared line (`gl-line-renderer.js`); keep the change backward compatible for every other caller listed in §2.3.

## 6. Suggested steps

1. **Definitions and panel (no draw change yet).** Add the two keys to defaults, normalize (missing → default, 0 stays 0), `plotFace` active fields, field meta (empty `title`), and the Line group layout. Old patches load; the panel shows 100% / mid Slope; the picture is unchanged.
2. **Variable-width stroke** in `gl-line-renderer.js`, with the constant-width path preserved.
3. **Apply the taper** in `drawNodeGraphPlotItem` for 1D, 1D Stereo and 2D, all Draw / Ink modes in §3. Cache-bust only the JS files this step actually touches (`index.html` / `perform.html`). If those `?v=` lines already carry another agent's tag (for example Moth's `-reachfix1`), keep it and append this bust; do not revert theirs.
4. **Stop.** No native / wasm rebuild. No REAPER. Argi looks at 2D Plot first (the XY case), then 1D Plot and 1D Plot Stereo, with Ending Thickness at 100% (must match today) and at a lower value (must read as ink, not as a fade).

## 7. Open questions for Argi

1. **Slope as a separate knob, or a curve taper baked into Ending Thickness?**
   Recommendation: **a separate Slope knob.** Ending Thickness is the destination width; Slope is the shape of the trip. Those are two quantities (APP_POLICY §25.2). At 100% Ending Thickness, Slope is already invisible, so a second knob does not cost a new "off" state. Baking a hidden curve into Ending Thickness would make mid values hard to reason about.

2. **Should width also follow beam speed (slow means thick, fast means thin), like the reference image?**
   Recommendation: **not in this first pass, and not mixed into Ending Thickness.** That is a second axis (path speed, not trail age). 2D Trace already gets a speed look "for free" from the woscope `/ len` deposit; clinical plots would need an explicit amount, default 0, so today's line stays uniform. If you want it, add a later Speed (or "Ink speed") amount after Ending Thickness is in and looking right.

3. **Black ink on white, or keep theme colours with an ink mode?**
   Recommendation: **keep the existing Background / Line (Left / Right) HBS colours, and only add the ink behaviour (the taper).** A forced black-on-white would fight the colour lamps and change old patches. A paper look is already available by setting those lamps (bright background, dark line). A one-click "ink mode" is only worth it if you want that preset as a named look; it is not required to ship the taper.

## Standing rules

- `patches/bugs/` is Argi's sketch pad. Skip it and never edit it.
- No push. No stash, reset, force, branch switch or amend. Commit only your own files by path (`git commit -- <path>`), waiting on `index.lock`.
- No legacy helpers, aliases, dual keys or migration layers (APP_POLICY §1). Missing keys default; a stored 0 is kept.
- Parameter / Display Settings definitions own ranges (§25); no hover pop-ups (§12); the mouse wheel never changes a parameter (§21c); displays are WebGL2 only (§3).
- Do not touch the REAPER plugin (`soemdsp-sandbox-audioplugin`).

## Testing scope

- Test only the touched files and their direct dependents: `plot-display.js`, the `plotFace` settings rows / normalize / apply path, and `nodeGraphGlLinesStroke` (constant-width callers must still look the same).
- Confirm Ending Thickness 100% matches today's 1D Plot, 1D Plot Stereo and 2D Plot (Linear, Discrete, Sinc; Stroke / Fill / Both where they apply).
- Confirm a stored 0 is not overwritten by the default, and that an old patch without the keys loads as 100%.
- Run each test once; after a fix, re-run only the tests that failed.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- No Playwright unless Argi okays it. No REAPER.
- Commit, then stop after reporting. Argi does his own looking in the app.
