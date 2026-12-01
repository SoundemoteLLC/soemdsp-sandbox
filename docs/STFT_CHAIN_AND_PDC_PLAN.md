# STFT Chain + Delay Compensation (PDC) Plan

| Field | Value |
|-------|-------|
| **For** | Argi |
| **Date** | 2026-11-30 |
| **Status** | Phase 0 (inventory) done 2026-11-30 on ArchIV: every reference below was re-checked in the `stft-chain` worktree. Later phases follow section 5. |
| **Repo** | Worktree `C:\Users\argit\Documents\_PROGRAMMING\soemdsp-sandbox-stft`, branch `stft-chain` (from `master` at `cc368658`, Sandbox Alpha 0.24.0). Commits stay local until Argi says push. |
| **Request** | "Start preparing for predelay compensation and the STFT plan: a chain of effects that manipulate using one block size / one delay, kinda like how Additive has Generator and Out." |

---

## 0. Phase 0 verification (2026-11-30, read first)

The first draft of this doc was written from two old box copies (a Sep 17 `0.7.0` clone and a Nov 26 file extract). Phase 0 re-checked every reference against the ArchIV worktree at `70c81ad0` (Alpha 0.24.0). Line numbers below are from that commit; **G** = `native_modules/graph_engine/graph_engine.cpp`, **D** = `public/node-graph-module-definitions.js`. Lines drift, so each reference also names the function: search for the name.

### 0.1 What changed the design

1. **There is already a fuller plan for the same idea: `docs/SPECTRAL_CABLE_PLAN.md`** (Misty for Argi, 2026-11-26, with Argi's decisions in its section 13). This doc does not replace it. Where they overlap, its **decisions win**, and this doc only adds the delay-compensation details and the phase order. Decisions there that change this doc:
   - Port type **`spectral`**, jack name **"Spectral"**, magenta round jack (`--node-jack-magenta`), thin iridescent glass-tube cable. The type already exists in JS (bb8b8971), so there is **no new "Spectrum" type** (section 2.2 rewritten).
   - Native port ids **`kPortSpectral` = 25** and **`kPortSpectralB` = 26** (24 = `kPortPhaseCv`, G:2757, is still the last one used).
   - **Size and hop changes crossfade** (two streams, like today's two cores), not a reset (its 3.5; section 2.7 here now says the same).
   - **STFT In Hop defaults to Smooth (N/8)** (its decision 4). This conflicts with the "4× only first" default in section 6. **Argi's call.**
   - **Mismatch** (two streams with different N meet): pass the first input through unchanged and show a badge (its decision 3), not silence as section 2.6 said. Section 2.6 now follows it.
   - **Spectral cables inside a feedback loop are refused**; loops through audio are allowed and not compensated (its 3.6). Same as the default here.
   - **Delay compensation on by default**, toggle in the command center (its decision 6). The default given for this pass is "on for new patches, old patches unchanged until opted in". Those can both be true (a per-patch flag that new patches save as On), but **Argi should confirm.**
   - Engine export name **`soemdsp_graph_latency_samples(handle)`** for the patch total. Phase 1 uses that name.
2. **The engine already has a feedback-group concept** (`Node::fbGroupId`, G:3059, from `compute_sccs` in `soemdsp_graph_compile`, G:19575). Phase 1 uses it to leave loop cables out.
3. **Bypass passes the input straight through with no delay today** (`process_bypass`, called before the spectral dispatch, G:19977). So a bypassed spectral module really has 0 latency right now. Phase 1 reports exactly that. Section 3.2's "a bypassed latent node keeps its delay" would be a **sound change** (bypass would stay N late), so it waited for Argi. *Decided 2026-12-01: keep the delay while compensation is On (built in Phase 2, section 3.5).*
4. **The FFT Size is read every sample from its Control** (`process_stft_dynamics`, G:16591, calls `*_set_fft_size` per sample) and the module's latency only changes when its 50 ms crossfade ends (`State::tick`, `current = 1 - current`). So "a latency change" is an engine-side event that happens inside the audio loop, not a JS event. Phase 1 notices it once per quantum (section 3.4).
5. **Two more modules have a fixed, measured latency**: Spectral Resonator (268, 2184 samples) and Early Reflection Convolution (274, 256 samples). They are listed with the spectral ones.

### 0.2 Measured latency (impulse through the graph, Mix 0)

`scripts/test_graph_latency.mjs` puts one impulse through each module inside a real graph (Audio Input → module → Output, Mix 0, defaults otherwise) and finds where it comes out. Every module gave **one clean spike of height 1 at exactly its export's value** and nothing else, so each module's Mix is aligned internally and its whole output is late by that amount.

| Module (type) | Native folder | Latency export used | Measured at defaults |
|---|---|---|---|
| Spectral Cloud (272) | `spectral_blur/` | `soemdsp_spectral_blur_latency_for_handle` | 4096 |
| Spectral Warble (281) | `spectral_warble/` | `soemdsp_spectral_warble_latency_for_handle` | 4096 |
| Spectral Smear (282) | `spectral_smear/` | `soemdsp_spectral_smear_latency_for_handle` | 4096 |
| Spectral Shift / Warp (279) | `spectral_warp/` | `soemdsp_spectral_warp_latency_for_handle` | 1024 |
| Spectral Prism (283) | `spectral_prism/` | `soemdsp_spectral_prism_latency_for_handle` | 2048 |
| Spectral Cross-Synthesis (278) | `spectral_cross_synthesis/` | `soemdsp_spectral_cross_synthesis_latency_for_handle` | 2048 |
| Spectral Freeze (273) | `spectral_freeze/` | `soemdsp_spectral_freeze_latency_for_handle` | 4096 |
| Spectral Delay (275) | `spectral_delay/` | `soemdsp_spectral_delay_latency_for_handle` (FFT size only; the band delays are the effect) | 4096 |
| Spectral Contrast (270) | `spectral_contrast/` | `soemdsp_spectral_contrast_latency` (fixed) | 1024 |
| Spectral Gate (271) | `spectral_gate/` | `soemdsp_spectral_gate_latency` (fixed) | 1024 |
| Spectral Notcher (297) | `spectral_notcher/` | `soemdsp_spectral_notcher_latency` (fixed) | 2048 |
| Vocoder (269) | `vocoder/` | `soemdsp_vocoder_latency` (2× resampler) | 128 |
| Spectral Resonator (268) | `spectral_resonator/` | `soemdsp_spectral_resonator_latency` | 2184 |
| Early Reflection Convolution (274) | `early_reflection_convolution/` | `soemdsp_early_reflection_convolution_latency` | 256 |

`soemdsp_dispersion_latency` and `soemdsp_material_resonator_latency` also exist and return 0.

### 0.3 Reference check (old draft → ArchIV)

| Old reference | On ArchIV at `70c81ad0` |
|---|---|
| `additiveGenerator` D:~1766, `additiveOut` D:~3173 | D:1772 and D:3179; the "Yellow Graph chain" comment is D:1770. |
| `native_modules/sandbox_native_maths/additive_yellow_graph.h` | Moved to the library: `library/include/soemdsp/additive/additive_yellow_graph.h` (`GraphPayload` at line 66). |
| `kPortGraph = 23` G:2725 | G:2756. `kPortPhaseCv = 24` G:2757. `is_graph_port` G:6402. |
| `find_graph_src_index` G:8596 | G:8752. `process_additive_generator` G:8883, `resolve_yellow_fund_hz` G:9071, `yellow_graph_copy_in` G:9105, `process_additive_out` G:9510, `mix_node_inputs` G:6434. |
| `kMaxBlockFrames = 128` | G:2433. |
| `node-graph-execution-plan.js` `"graph"` scheduling edge (box ~300–320) | Same file, lines 312–323. |
| `node-graph-port-geometry.js` `nodeGraphPortIsDataPlane` / `nodeGraphPortIsGraphChunkSignal` | Lines 730 / 776. Line 917 resolves `"spectral"` wires. |
| STFT Gate / STFT Contrast in `stft_gate/`, `stft_contrast/`, exports `soemdsp_stft_*_latency` | Renamed: **Spectral Gate / Spectral Contrast** in `spectral_gate/`, `spectral_contrast/`; shared engine `spectral_contrast/spectral_engine.h`; exports `soemdsp_spectral_gate_latency` / `soemdsp_spectral_contrast_latency`. |
| `Core::tick` `spectral_stft_engine.h` 432–455; crossfade 478–509 | `Core::tick` 482–504 (dry read at 490, before the write); `State` 507–572 (`beginChange` 528, `tick` 555). |
| `Engine::tick` `spectral_engine.h` 167–198 | 167–199 (dry read at 188). |
| `process_stft_dynamics` G:16411, `process_spectral_warp` G:16471 | G:16591 (Cloud, Warble, Smear, Contrast, Gate) and G:16722. Also `process_spectral_cross_synthesis` G:16743, `process_vocoder` G:16762; the dispatch is G:20043–20075. |
| `Circuit::globalTimeSamples`, `Circuit::order` | G:3177 and G:3207. Note: `globalTimeSamples` starts at `kDefaultSmoothSeconds × 44100` (G:17823), not 0. A frame grid of `t % hop` still works, but its phase is not "sample 0". |
| `struct Node` | G:2921 (`fbGroupId` G:3059). `struct Circuit` G:3173. `type_uses_pool` G:18451. |
| "Nobody reads the latency exports" | Confirmed for G and `public/`. Only a few `scripts/test_*.mjs` read them (Freeze, Vocoder, Spectral Resonator). |
| Old JS STFT Blur (`public/modules/stftBlur/`) | The folder is gone, but a stale `stftBlur` definition is still in D (~18760) and in the store / plan / preset files, with no native type id. Stale history; a §10b removal candidate for Argi. Not touched. |
| Lookahead Limiter text | The module is now labelled **Brickwall Limiter** (key `lookaheadLimiter`, type 35); the "Part of the sound (not host-compensated)" text is D:20982. |
| Quadrature / Hilbert "no host delay compensation" text | Not found on ArchIV. It does not matter: IIR group delay is never reported. |
| `soemdsp/fft/fft_radix2.h` | Present. |
| `APP_POLICY.md` §0, 2, 3, 5, 8, 19, 22, 23, 25 | All present. New since the draft: **§26 No WebGL in the Command Center**, so a command-center latency readout is plain text. |
| `docs/PORT_TYPES.md` | Line 14 already lists `spectral` (magenta round, fiber-optic placeholder, glass-tube preview, transport pending). |

## 1. What exists today

### 1.1 Additive (the model to copy): Generator → effects → Out

- **Definitions** (`public/node-graph-module-definitions.js`): `additiveGenerator` is `planRole: "source"`, no audio inputs, `dataOutputs: ["Graph"]` (D:1772). Every Additive effect (Linear Filter, Bubble, Noisy*, …) is `planRole: "processor"` with `dataInputs: ["Graph"]` + `dataOutputs: ["Graph"]`. `additiveOut` (D:3179) has `dataInputs: ["Graph"]`, audio inputs `Reset` / `ƒ`, and audio outputs `Mono` / `Left` / `Right`. The comment above Generator says it plainly: *"Yellow Graph chain: Generator → Effect(s) → Out. Harmonics count lives on Generator only."*
- **Port type**: `public/node-graph-port-types.js` and `docs/PORT_TYPES.md` define `graphChunk` (yellow) as its own strict cable type. Wires only connect same-type jacks; a mismatch gives no connection plus the wire-break animation. `public/node-graph-port-geometry.js` (`nodeGraphPortIsDataPlane` 730, `nodeGraphPortIsGraphChunkSignal` 776) says data-plane ports are "whole values published once", not sample-accurate.
- **Payload**: `library/include/soemdsp/additive/additive_yellow_graph.h` defines `GraphPayload`: `harmonics` plus per-slot `ratio / phase / amplitude / pan` arrays, `From`/`To` lerp pairs that Out interpolates inside the block, noise recipes and a sample-accurate cutoff strip. It is published **once per audio quantum** (`kMaxBlockFrames = 128`).
- **Native wiring** (`graph_engine.cpp`): `kPortGraph = 23` (G:2756) is a data-plane port. `mix_node_inputs` skips Graph ports (it never sums them as audio). `find_graph_src_index` (G:8752) finds the one upstream Graph source. Each effect runs `yellow_graph_copy_in` (copy the upstream payload, or `graph_clear` and return when unwired), then edits its own copy. `process_additive_out` copies the payload, keeps the per-harmonic phase accumulators (`yellowPhaseAcc`), and sums samples per frame into Mono / L / R.
- **Scheduling**: `compileNodeGraphExecutionPlan` in `public/node-graph-execution-plan.js` (312–323) adds a `"graph"` scheduling edge for every `graphConnections` entry, so a data-plane cable orders execution exactly like an audio cable. Patches store these cables in `patch.graphConnections`, separate from `connections`.
- **Shared state**: there is none beyond the payload. Each node owns its copy. "Settings live on the head": Harmonics only on Generator. Effects resolve the fundamental by walking downstream to Out (`resolve_yellow_fund_hz`, G:9071).

What to copy: a **head that owns the shape of the data**, processors that **copy-in / edit / publish**, a **tail that turns data back into audio**, a **strict cable type**, and **unwired = cleared (silent), not a fallback**.

What is different for STFT: Additive data is per **quantum** (128 samples) and adds **no latency**. STFT data is per **hop** (which does not line up with the 128-sample quantum), and the chain has a fixed **latency of N samples**.

### 1.2 Existing spectral modules (all monolithic: each one does its own FFT → edit → IFFT)

| Module | Native | Engine | FFT / hop | Latency export |
|--------|--------|--------|-----------|----------------|
| Spectral Smear (282), Spectral Cloud (272, key `spectralBlur`), Spectral Warble (281) | `native_modules/spectral_{smear,blur,warble}/` | shared `spectral_blur/spectral_stft_engine.h` (`Core`, two cores + 50 ms crossfade on size or hop change) | 512…16384, hop N/4 (Smear; Overlap choice) or N/8 (Warble, Cloud) | `soemdsp_spectral_*_latency_for_handle(h)` = current FFT size |
| Spectral Gate (271), Spectral Contrast (270) | `spectral_gate/`, `spectral_contrast/` | shared `spectral_contrast/spectral_engine.h` | fixed 1024 / 256 | `soemdsp_spectral_{gate,contrast}_latency()` = 1024 |
| Spectral Notcher (297) | `spectral_notcher/` | own | fixed 2048 | `soemdsp_spectral_notcher_latency()` = 2048 |
| Spectral Shift / Warp (279), Spectral Prism (283) | `spectral_warp/`, `spectral_prism/` | own | size choice, hop N/4 | `_latency_for_handle` = FFT size |
| Spectral Freeze (273), Spectral Delay (275), Spectral Cross-Synthesis (278) | own folders | own engines | size choices | `_latency_for_handle` = FFT size (Delay's Mix tip: dry is aligned to FFT Size, not to the extra band delays) |
| Vocoder (269) | `vocoder/` | filter bank + 2× resampler | n/a | `soemdsp_vocoder_latency()` = `Resampler2x::filterLatency` = 128 |

How they line up with the dry signal: in `Core::tick` (`spectral_stft_engine.h` 482–504) and `Engine::tick` (`spectral_engine.h` 167–199), `dry = input[position]` is read **before** the new sample is written into that slot, so the dry signal is exactly N samples old. The wet signal comes out of the overlap-add buffer at the same position, so **the module's Mix is internally aligned and its whole output is late by N.** The graph calls these per sample from `process_stft_dynamics` (G:16591) and `process_spectral_warp` (G:16722). Phase 0 measured this with an impulse (table 0.2).

**Nobody reads the latency exports.** A search of `graph_engine.cpp` and `public/` on ArchIV for `_latency` finds no callers (only a few `scripts/test_*.mjs`). Every module aligns only its own dry. Any parallel dry path built with cables in the patch is **not** compensated.

An old JS **STFT Blur** existed. Its module folder is gone; a stale `stftBlur` definition remains in D (~18760) with no native type id (table 0.3). Do not build on it.

### 1.3 Other latency in the graph today

- Brickwall Limiter (key `lookaheadLimiter`, type 35): the definition text (D:20982) says the look-ahead is *"Part of the sound (not host-compensated)"*. Quadrature / Hilbert: *"no host delay compensation"* (IIR group delay, which is not a fixed latency).
- Sample Delay (`sampleDelay`, outputs Thru / Delayed) is today's manual compensation tool.
- Before Phase 1 there was no graph-level latency field, no per-edge delay, and no "latency" concept in `Node` / `Circuit`. Phase 1 adds a read-only one (section 3.4).

### 1.4 Policies that shape this design (current `APP_POLICY.md`)

- §0 / §2 / §5: C++ owns the circuit, so JS never computes audio. The frame plane lives in `graph_engine` and the natives, with no JS twin.
- §19: shared maths lives in `library/include/soemdsp`. The FFT is already `soemdsp/fft/fft_radix2.h`.
- §22: editing preserves engine state. Bypass is not topology. A restart is a deliberate fallback, and the reason is written at the bail-out.
- §23: heavy buffers come from `soemdsp/utility/memory_pool.h`. The limits a user can hit are 128 modules and total memory.
- §25 and standing orders: **the parameter definition owns every range**. DSP never clamps a user parameter. The only guards are against broken maths (non-finite values, array bounds, Nyquist), and each guard carries a comment.
- §26: no WebGL in the Command Center, so the patch latency readout there is plain text.
- §3 / §8: displays are WebGL2 shaders. **Teaching / diagnostic graphics are debug-only** unless Argi says a display is the product face.
- Standing: event-driven only (no polling, no timers), no tooltips / hover text (`tooltip` in the definitions is the docked parameter-tips string), no fake clipping, displays 1:1, no arrow cursors, and know the cause before claiming a fix.

---

## 2. Proposal A: the STFT chain

### 2.1 Shape

```
audio ──► [STFT In] ══frames══► [Spectral X] ══► [Spectral Y] ══► … ══► [STFT Out] ──► audio (Mono / L / R)
           owns N, hop, window                                       IFFT + overlap-add, Mix
```

- **STFT In** (`stftIn`, `planRole: "source"` like Additive Generator in plan terms, but it takes audio inputs `In`(Mono) / `Left` / `Right`). It owns **FFT Size, Overlap (hop) and Window** and nothing else. One analysis per hop.
- **Spectral processors** (`planRole: "processor"`, `dataInputs: ["Spectral"]`, `dataOutputs: ["Spectral"]`). They have no FFT size of their own. They read bin count, bin Hz and hop seconds from the frame header. Each edits bins and publishes.
- **STFT Out** (`stftOut`). It takes the frame inlet and outputs `Mono` / `Left` / `Right`. It does the IFFT, synthesis window, OLA and the 2/3 (Hann², 4×) or matching gain. It has a **Mix** that reads the dry signal from STFT In's input ring, which is already exactly N samples old, so Mix is aligned for free and needs no second delay line.

Because only In and Out touch time-domain samples, **the whole chain has one latency: N samples (plus any declared extra, see 2.5), however many processors sit between.** Today, three monolithic spectral modules in series cost 3 × N of delay and 3 FFT/IFFT pairs. As a chain they cost 1 × N and one pair.

### 2.2 The frame cable: the existing `spectral` port type

- **Use the type that already exists**, not a new one: `NODE_GRAPH_PORT_TYPES.spectral` (`public/node-graph-port-types.js:26`, comment line 14 "stereo complex STFT frames (round magenta)"), listed in `docs/PORT_TYPES.md:14`. The jack name is **"Spectral"** (`SPECTRAL_CABLE_PLAN.md` 2.1). Same-type-only wiring already refuses a spectral↔audio cable.
- **Color**: magenta (the reserved CMYK M, `--node-jack-magenta`), decided by Argi on 2026-11-26. The cable look is the iridescent glass tube (bb8b8971, `public/demos/spectral-cable.html`); the `stft-chain` branch adds a **fiber-optic placeholder** as a switchable variant of that cable (70c81ad0, `public/demos/fiber-cable.html`, settings in one block in `gl-line-renderer.js`).
- Native: there is no spectral port id yet. Add `kPortSpectral = 25` and `kPortSpectralB = 26` next to `kPortGraph = 23` (G:2756; 24 is `kPortPhaseCv`), a `find_spectral_src_index` twin of `find_graph_src_index` (G:8752), and skip the ports in `mix_node_inputs` exactly as Graph is skipped. The worklet needs the matching `NATIVE_GRAPH_PORT_SPECTRAL*` beside `NATIVE_GRAPH_PORT_GRAPH`.
- JS: store the cable in `graphConnections`, or in a sibling list if Argi prefers to keep Yellow separate. The execution plan must emit a scheduling edge for it, as it already does for `"graph"` (`node-graph-execution-plan.js:312`).

### 2.3 Frame payload (what passes between processors: frames, not samples)

```
SpectralFrameHeader {
  int   fftSize;          // N (power of two; from STFT In's choice param)
  int   hop;              // N / overlap
  int   window;           // id (Hann first)
  int   channels;         // 1 or 2 (mono In → 1; saves half the work)
  double sampleRate;
  long long frameIndex;   // monotonic, = hop-clock tick (see 2.4)
  int   offsetInQuantum;  // sample index inside this 128-frame block where the frame was taken
  int   chainLatency;     // N + sum(extraLatency) so far
  unsigned int headId;    // which STFT In this frame came from
}
SpectralFrame { header; float re[ch][bins]; float im[ch][bins]; }   // bins = N/2 + 1
```

- **Frames per quantum**: hop is not tied to 128. With hop ≥ 128 a quantum carries 0 or 1 frame. With hop < 128 (for example N=512 at 8× overlap gives hop 64) it carries more than one. So the payload is a **small per-quantum list of frames**, each with its `offsetInQuantum`. The capacity is `ceil(128 / hop)`, worked out from the definition's smallest hop, with no hard-coded cap.
- **Complex bins, not mag/phase**: every existing engine works in `re/im` and converts only where it needs to. Processors that want magnitude and phase compute them. This keeps a chain of gain-only processors free of `atan2` and `sqrt`.
- **Memory**: one frame at N=16384, stereo, is 8193 × 2 × 2 × 4 B ≈ 131 KB. The buffers come from the memory pool (§23), sized from In's current N and resized on an N change. **Copy-on-write**: when a processor's frame source feeds only that processor, edit in place and pass a pointer. Copy only on fan-out (one In feeding two branches). This is the same idea as `graph_copy`, made cheap.
- **Unwired = cleared.** A processor with no frame input publishes an empty list, the same as `yellow_graph_copy_in`, and STFT Out with no frames outputs silence. No fallback.

### 2.4 One clock for every STFT In (frame alignment)

Hop boundaries are taken from the engine's global sample counter (`Circuit::globalTimeSamples`): a frame is taken when `globalSample % hop == hop - 1`. Then **any two STFT Ins with the same N and hop produce frames at the same instants**, which gives:

- two-input processors (Cross Synthesis, Spectral Mix, a future vocoder-as-chain) can combine frames bin by bin with no resampling;
- parallel branches from one In into two Outs stay sample-aligned automatically, since both have latency N.

A two-input processor whose inputs disagree on N / hop / window does **not** resample. It publishes nothing, and the face shows a static "size mismatch" state, set by an event when the plan compiles, not polled.

### 2.5 Processor rules

1. A processor never changes N, hop or window. Those belong to the head, like Harmonics belongs to Additive Generator.
2. A processor that needs **future frames** (lookahead in frames, for example a smoothed peak finder) declares `extraLatencyFrames` (an integer). Out adds `extraLatencyFrames × hop` to the chain latency, and In's dry ring keeps that much more history. Default 0. Processors that look only at the past (Smear's leaky power, Freeze, Delay's band delays) declare 0. Spectral Delay's band delays are **the effect**, not latency (its Mix tip already says so).
3. Hop-rate parameters stay honest: a processor's parameters are read once per frame. The docked tips say so, as Spectral Blur's Rate tip already does.
4. Parameter ranges live only in the definitions and the matching native metadata. Guards only for non-finite input and array bounds, each commented. The existing `reset()` on non-finite state stays the guard.
5. No clipping anywhere in the chain. Out writes what the IFFT gives.

### 2.6 What happens when a processor is wired "outside a chain"

| Situation | Behaviour |
|-----------|-----------|
| A processor's Spectral inlet is unwired | Publishes nothing, so downstream Out is silent. A face readout may say "no Spectral in" (event on compile). |
| Audio cable into a Spectral jack, or the reverse | Refused by the strict port types (no connection, wire-break animation). Nothing to design. |
| STFT Out with no frames | Silent outputs. |
| STFT In with nothing downstream | Unreachable from Output, so the plan skips it (existing reachability). |
| One In, frames fanned to two processors / two Outs | Allowed. Frames are copied at the fan-out. Both Outs have latency N, so they stay aligned. |
| Frames from In A and In B into one two-input processor | Aligned when N / hop / window match (2.4). Otherwise the first input passes through unchanged and the face shows a mismatch badge (Argi's decision, `SPECTRAL_CABLE_PLAN.md` 7). |
| A frame cable that makes a loop | Refused (`SPECTRAL_CABLE_PLAN.md` 3.6): no spectral cable inside a feedback group. Loops through audio (STFT Out → … → STFT In) are allowed and not compensated. |

### 2.7 FFT size changes

Today each Smear / Cloud / Warble module warms a second core and crossfades 50 ms (`State::beginChange` / `State::tick`, `spectral_stft_engine.h` 528–571). In a chain, an N change on In changes **every** downstream buffer and **the chain latency**, which then changes PDC (section 3).

Default (Argi may override): **crossfade, like today's modules.** STFT In warms a second stream with the new N or hop, every processor keeps two state slots, and STFT Out crossfades over 50 ms once the new stream is warm (`SPECTRAL_CABLE_PLAN.md` 3.5). The chain's latency changes when the crossfade ends, which is the latency event PDC listens for. A reset blip (`setup` parameter) was the simpler alternative and is no longer the default.

### 2.8 How the existing monolithic modules fit

Do not delete or rewrite them in this plan. Path: move each module's frame kernel (for example Smear's per-bin step inside `Core::frame`) into `library/include/soemdsp` (§19), so the monolithic module and the chain processor call **one kernel**. That keeps one core, not dual evaluation. Whether the monolithic versions later retire (§10b) is Argi's call (default 4 in section 6: keep them for now).

---

## 3. Proposal B: delay compensation (PDC) in the graph

### 3.1 Each node reports a latency

- Add `int latencySamples` to the native `Node`, filled at compile time and when a latency-change event arrives. A per-type dispatch, `node_latency_samples(node)`, reads:
  - spectral natives: the existing `soemdsp_*_latency_for_handle(h)` / `soemdsp_*_latency()` exports (they already exist, and nobody calls them yet);
  - STFT Out: `chainLatency` from its head (N + extras);
  - Vocoder: its `kLatency`;
  - Brickwall Limiter (Lookahead Limiter): **0**. Its definition says the look-ahead is part of the sound (default 5 in section 6).
  - Spectral Resonator and Early Reflection Convolution: their fixed exports (table 0.2).
  - A bypassed node: with delay compensation On, its own latency (the bypass path is delayed to match, section 3.5). With it Off, 0: bypass passes the input straight through.
  - Everything else: 0. **Only fixed, integer-sample, known latencies are reported.** IIR group delay (Hilbert, filters) is phase, not latency, and is never reported. Know the cause before compensating.
- A node whose latency changes (an N change) raises an **event** to the graph. The graph recomputes compensation once. No timers. (As built in Phase 1, the engine notices the change itself once per quantum, because the change happens inside the native's own crossfade: section 3.4.)

### 3.2 Per-path latency and compensating delays

For the audio DAG in compiled order (the order already exists in `Circuit::order`):

```
arrive(n)  = max over audio input edges e=(s→n) of  out(s)
out(n)     = arrive(n) + latency(n)
delay(e)   = arrive(n) - out(s)          // compensation on edge e, ≥ 0
```

- The compensating delay sits **on the edge**, as a small ring read in `mix_node_inputs` / `edge_read_sample`, pooled per §23 and sized to `delay(e)`. It is **not** an auto-inserted Sample Delay node, which would count against the 128-module cap and clutter the patch.
- **Where it matters**: any node where two or more audio cables meet (a mixer, or several cables summed on one jack). Example: dry → Mix and STFT chain → Mix. The dry edge gets N samples, so the blend is aligned. A single chain with no parallel path gets no compensation (nothing to align with).
- **Modulation edges**: phase 1 compensates **audio edges only**. Whether an envelope that modulates a post-STFT gain should also be delayed by N is a musical choice (default 7 in section 6: audio only).
- **Feedback loops** (`fbGroupId` ≥ 0 / SCCs): never compensated inside a loop, since the loop delay is the sound. Edges entering a loop are compensated against the loop's entry. A console note lists loops that contain latent nodes (debug only).
- **Bypass** (§22: instant, no recompile): *decided by Argi 2026-12-01, built in Phase 2*: with compensation On, a bypassed latent node **keeps reporting its latency**, and its bypass path passes the input through the same N delay. A/B by bypass stays aligned. With compensation Off, bypass is undelayed as before.
- **Output**: the total patch latency is `arrive(output)`. In a browser there is no host to report it to. It is still shown (3.3) so the user knows how late live input monitoring is.

### 3.3 UI (event-driven, no tooltips)

- A patch-level **Delay Compensation On/Off** setting, saved with the patch. *Decided 2026-12-01: default On, and patches saved without the field also load On.* Off reproduces the uncompensated sound exactly.
- After a compile or latency event, write a small static readout on latent modules ("4096 smp / 85.3 ms") and on the Output ("Patch latency …"). No hover text, no timers.
- Optional, debug-only per §8: draw the compensation amount on cables that carry a compensation delay.

### 3.4 Phase 1 as built: latency readout only (2026-11-30)

Report only. **Nothing delays audio**: no compensation ring, no new per-sample work, no change to any module. The fixed render in `scripts/test_graph_latency.mjs` (noise + sine → Spectral Smear and Spectral Gate, summed with the dry path into Output, 400 quanta) hashes the same before and after: `3a1c647f72947d50`.

**Engine** (`native_modules/graph_engine/graph_engine.cpp`, line numbers after this change):

- `Node::latencySamples / latencyArrive / latencySkew` (3076–3078) and `Circuit::latencyDirty / latencySerial / latencyTotal / latencyLoopCables` (3270–3273).
- `node_latency_samples` (19613): the table in 0.2 (externs at 846–861). 0 when bypassed or when there is no native instance; 0 for every other type.
- `graph_latency_compute` (19641): over `Circuit::order`, `arrive(n) = max over audio cables s→n of (arrive(s) + latency(s))`, and `skew(n)` = that max minus the earliest arrival on the same node. Audio cables are the audio bus ports 0..11 (Named Portal buses included). Live CV jacks, param MOD and the Yellow Graph data plane are left out (default 7). A cable inside one feedback group, or from a node to itself, is left out and counted in `latencyLoopCables`. The patch total is `arrive(Output)`. `latencySerial` goes up by one only when some number actually changed.
- **When it runs (events, no timers):** a cable, node, clear or compile edit sets `latencyDirty` (`clear_graph_contents`, `soemdsp_graph_connect`, `soemdsp_graph_disconnect`, `soemdsp_graph_remove_node`, `soemdsp_graph_clear_connections`, end of `soemdsp_graph_compile`). A module's own latency only moves when its FFT Size or hop crossfade finishes inside the native, or on bypass. `graph_latency_refresh` (19693), called once at the end of `soemdsp_graph_process_block` (21201), compares each node's number with the stored one (one integer read per node) and recomputes the paths only when something moved.
- Exports (21222–21258; listed in `scripts/build_native_modules.ps1`): `soemdsp_graph_latency_serial`, `soemdsp_graph_latency_samples` (patch total, the name from `SPECTRAL_CABLE_PLAN.md` 4.1), `soemdsp_graph_latency_loop_cables`, `soemdsp_graph_node_latency`, `soemdsp_graph_node_arrival`, `soemdsp_graph_node_skew` (−1 = no such node). Each getter brings the numbers up to date first if the graph was edited since the last quantum. Engine version 364.

**Host:**

- Worklet (`public/node-live-audio-worklet-native-graph.js`): `postNativeGraphLatencyIfChanged` (12539), called once per quantum after the block loop (12782). It reads the serial and posts `{ type: "nativeGraphLatency", totalSamples, loopCables, sampleRate, nodes: [{ id, latency, arrival, skew }] }` only when the serial moved. Only nodes with a latency or a skew are listed.
- Main thread (`public/node-graph-live-runtime.js`): `nodeGraphOnEngineLatency` (2689) keeps the last report in `globalThis.nodeGraphLatency` and prints one `console.info` block per change, for example:

```
[latency] patch 4096 smp · 85.3 ms at Output
  spectralSmear-1: adds 4096 smp (85.3 ms); arrives 0 smp
  output: inputs 4096 smp apart (not compensated); arrives 4096 smp
```

  "inputs … apart" marks a node where cables that arrive at different times are summed. That is where Phase 2 would add delay; until then those paths comb against each other.

**Checked by** `node scripts/test_graph_latency.mjs` (one run): each latent node reports exactly its measured impulse delay (table 0.2); the fork patch gives Output arrival 4096 and skew 4096; a steady patch raises no latency event while playing; Smear FFT Size 4096 → 1024 reports 1024 after its crossfade and raises one event; bypassing the latent nodes brings the total to 0. Pass a wasm path as the first argument to compare two builds' render hashes.

**Not built yet:** a visible face or Command Center readout (plain text, §26). Compensation came in Phase 2 (3.5).

### 3.5 Phase 2 as built: delay compensation (2026-12-01)

Argi's decisions (2026-12-01): per-patch setting, default On (old patches load On); a bypassed latent module keeps its latency; the once-per-quantum latency check stays; the STFT In overlap default is untouched (compensation reads each module's reported latency, whatever its hop). `SPECTRAL_CABLE_PLAN.md` §13 followed: feedback cables are never compensated, audio cables only, Lookahead / Brickwall Limiter reports no latency.

**Engine** (`graph_engine.cpp`, line numbers after this change, version 365):

- `CompLine` (3164, `kMaxCompLines` 256): one delay line per compensated audio cable, plus one per latent module for its bypass path. `Conn::compLine` (3154), `Node::compBypassLine` (3079), `Circuit::pdcOn / compLineCount / compFailed / latencyBlocks / compLines` (3305–). `pdcOn` is set On when a circuit is created (17935) and kept across clears; the host sends the patch setting.
- `graph_latency_compute` (19855) now also sets each line's target: for an audio cable s→n, `arrive(n) − (arrive(s) + latency(s))`; for a latent module, its own latency. Compensation Off sets every target to 0. A line is created only when its target is above 0; it is freed when its cable or module is gone, or once it has moved to 0. Loop cables, live CV jacks, param MOD and the Yellow Graph plane never get a line.
- Rings come from the memory pool (§23), at least 8192 samples (the pool hands out whole 64 KB pages), doubled as needed, history kept when grown (`comp_ensure_capacity` 19720). A cable or bypass path that cannot get memory or a slot stays uncompensated and is counted (`soemdsp_graph_latency_comp_failed`); the console prints it as an error.
- **Steady state is an exact copy** of the input `delay` samples ago (no interpolation, no gain). **A change** (FFT size, a new cable, bypass, the setting): the line keeps the old tap until the ring holds the new delay, then crossfades 50 ms (smoothstep), like a spectral FFT Size change (`comp_run` 19776). A line created before the first quantum after a clear (a loaded patch) starts at its target at once.
- **Where it runs:** `graph_latency_refresh` moved to the **start** of `soemdsp_graph_process_block` (21362), so an edit is compensated in its first quantum. Before a node runs, `comp_prepare` (19815, 21393) writes this quantum of each of its compensated cables into the line (a feedback group prepares all its members' incoming cables before the group runs). `mix_node_inputs` (6538) and `mix_live_port` (6579) read the delayed block through `comp_cable_block` (6512), which checks the line still belongs to that cable and was prepared this quantum, so a stale index can never read the wrong cable. After a latent module runs, `comp_bypass_after` (19826; 21411, and per sample in a feedback group 21311): bypassed, its Mono / Left / Right go through the line; not bypassed, the line is fed what bypass would output (the generic bypass mix), so bypass switches on already aligned.
- `node_latency_samples(node, pdcOn)` (19692): a bypassed module reports its latency while compensation is On, 0 while Off.
- With no lines (compensation Off, or a patch with nothing to line up) the audio path is exactly the old one: the render hash stays `3a1c647f72947d50`.
- Exports (listed in `scripts/build_native_modules.ps1`): `soemdsp_graph_set_delay_compensation(handle, on)` (21506; a change raises a latency event), `soemdsp_graph_delay_compensation(handle)`, `soemdsp_graph_latency_comp_failed(handle)` (21522).

**Host:**

- `patch.audio.delayCompensation` (`normalizeNodeGraphPatchAudio`, `public/node-graph-patch-normalizers.js` 162): true unless the patch says false.
- Main thread (`public/node-graph-live-runtime.js`): sent with every `setPlan` (2828) and connection update (2525). `setNodeGraphDelayCompensation` / `toggleNodeGraphDelayCompensation` (2705–2716) write the patch setting and post `setDelayCompensation`; `syncNodeGraphDelayCompensationControl` (2696) sets the button from the patch on bind and on each plan post (patch load). The latency console block now ends its first line with "(delay compensation On/Off)" and says "compensated" at merge points.
- Command Center (`index.html` 2456, `perform.html` 2445): a plain **PDC On / PDC Off** button next to the memory budget, no hover text. Bound in `node-graph-scene-menu-event-bindings.js`.
- Worklet: `applyNativeGraphDelayCompensation` (`node-live-audio-worklet-native-graph.js` 2407) after each graph clear (10678) and on change (`node-live-audio-worklet-events.js` 229, `node-live-audio-worklet-handle-message.js` 251). The latency report carries `compensation` and `compensationFailed`.

**Checked by** `node scripts/test_graph_latency.mjs` (one run): the Phase 1 checks; the render hash with compensation Off is `3a1c647f72947d50` (bit-identical to before Phase 2); the fork patch (dry + Smear Mix 0 + Gate Mix 0 into Output, impulse 0.1) with compensation Off gives three spikes at 0, 1024 and 4096; switched On while playing, one spike at 4096 equal to their sum (no combing); Smear bypassed (compensation On): still one spike at 4096; Smear FFT Size 4096 → 1024: one spike at 1024.

---

## 4. Teaching displays (options, WebGL2, debug-only unless Argi promotes them)

| Display | Where | What it teaches |
|---------|-------|-----------------|
| **Window + overlap sum** | STFT In face | The analysis/synthesis window drawn once per hop position (4× or 8× copies), plus their **sum**. For Hann² at 4× the sum is a flat 1.5, which is why Out multiplies by 2/3. Change Overlap and the sum ripples. That is the clearest picture of "hop". |
| **Impulse response** | STFT Out (or any latent module) | Feed a click and show the output: one spike at exactly N samples (plus extras). Makes "one delay" visible, and the same trace proves the PDC null test (dry delayed N minus chain gives a flat line). |
| **Latency timeline** | Output / debug overlay | Bars per path (dry 0 + comp N, wet N), lined up. Shows what PDC inserted and why. |
| **Phase per bin** | debug, on a processor | Per-bin phase advance per hop against the bin's centre frequency. Teaches why phase smoothing or diffusion matters. |
| **Pole/zero** | compensation delay only | Honest note: an STFT chain is not a pole/zero system. A pure compensation delay z⁻ᵈ is just d poles at the origin, with flat magnitude and linear phase. Useful only to show that compensation does not colour the sound. |

Displays stay 1:1 (no fake zoom smoothing) and paint in shaders.

---

## 5. Phased rollout (each step small, listenable, reversible)

Every phase: a box-side native test plus one listening patch, with no full patch or module test runs without Argi's permission (15-minute time box). Commit and push per Argi's repo rules only when he says go.

| Phase | Change | What to listen / look for |
|-------|--------|---------------------------|
| **0. Inventory** (done 2026-11-30, section 0) | Confirm on ArchIV: the latency exports, each module's true latency (impulse into each spectral module, measure the spike offset), and that `_latency` has no callers. Fix this doc where ArchIV differs. | Nothing audible. Output: a table of measured latencies. A module whose spike is not at N gets its cause found before anything else. |
| **1. Report only** (done 2026-11-30, section 3.4: console readout, no face text yet) | Native `latencySamples` + dispatch + compile-time `arrive/out`. A static readout on latent modules and Output. **No compensation yet.** | Sound must be **bit-identical** to before (render-sample A/B). The readout says 4096 on a default Smear and 1024 on Gate. |
| **2. PDC on audio edges** (built 2026-12-01, section 3.5) | Per-edge compensation rings + the On/Off setting. | Patch: noise or drums → (a) Spectral Smear set to identity (Smear / Blur / Diffusion 0, Mix 1) and (b) the dry cable, both into a Mix. **Off**: comb / flange / flam (hollow hiss, doubled snare). **On**: clean, about +6 dB, no comb. Flip the polarity of one side: near silence when On. Change FFT size: a 50 ms crossfade, then aligned again. |
| **3. STFT In + STFT Out (identity)** | The two heads plus the frame port type and color, with nothing between. | Same as the input, N late. Null against Sample Delay at N samples: near silence. Mix 0…1 sweeps with no level dip or comb. CPU about the same as one Smear. |
| **4. First processor** | One simple frame kernel (a per-bin gain or "Spectral Gate lite"), shared with its monolithic twin via the library. | With two of them in series, the latency readout still says N (not 2N). Neutral settings still null. Gating sounds the same as the monolithic Gate at the same N. |
| **5. Port kernels** | Smear, Freeze, Warble… as chain processors. Fan-out (one In → two Outs). | Two branches summed are aligned (no comb). A series chain sounds like the monoliths chained, minus the stacked 2N/3N delay (transients land earlier). |
| **6. Two-input processors** | Global hop clock (2.4) + Spectral Mix / Cross Synthesis as a chain. | Two Ins with the same N combine cleanly. A mismatched N passes the first input through unchanged and shows the mismatch badge (no garbled resample). |
| **7. Displays** | Window/overlap sum, impulse view (debug-only first). | The sum line is flat at the chosen overlap. The impulse spike sits at the readout's N. |

---

## 6. Defaults in use (Argi may override any of them)

These were set for the `stft-chain` work on 2026-11-30 so it can move without waiting. Each one is a default, not a decision.

1. **Names**: "STFT In" / "STFT Out" (keys `stftIn` / `stftOut`), like Additive Generator / Out.
2. **Cable**: stays the existing magenta `spectral` type (decided 2026-11-26). The fiber-optic look is a placeholder until Argi's own wire design is found.
3. **FFT size / hop change**: crossfade like the current modules (section 2.7), not a reset.
4. **One-box spectral modules**: kept for now. Retiring them (§10b) is a later call.
5. **Brickwall Limiter (Lookahead Limiter)**: does **not** report latency. Its look-ahead is part of the sound.
6. **Frame feedback loops**: none. A spectral cable inside a feedback group is refused.
7. **Compensation**: only audio cables (audio ports 0..11). Live CV jacks (ƒ, Pitch, Reset, Trigger, Morph, Phase CV), param MOD and the Yellow Graph data plane are not delayed.
8. **PDC default**: *decided by Argi 2026-12-01*: a per-patch setting saved with the patch, default On; old patches without the field also load On.
9. **Overlap**: 4× only at first. *Conflict:* `SPECTRAL_CABLE_PLAN.md` decision 4 says STFT In Hop defaults to Smooth (N/8). Still open (Argi, 2026-12-01); compensation does not depend on it.

Still open:

- ~~Bypass and PDC~~: decided 2026-12-01: a bypassed latent module keeps its delay while compensation is On (3.5).
- **Mono/stereo**: should STFT In follow the stereo routing rules (`stereo_route`, like `process_stft_dynamics`) so a mono In runs one channel only?
- **Stale `stftBlur` definition** in D (~18760) with no native: remove under §10b?
