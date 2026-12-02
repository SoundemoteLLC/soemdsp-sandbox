# Parameter clamp audit (first run)

Generated 2026-12-02 (America/Phoenix) by `node scripts/check_param_clamps.mjs`.
No engine or module code was edited or marked. This is a baseline of every unmarked
clamp-like construct in `native_modules/**` and `library/include/soemdsp/**`.

**Rule (APP_POLICY §25):** parameter definitions are the only source of parameter limits.
A clamp-like construct is allowed only as a safety guard (Nyquist, non-finite, buffer bounds,
divide-by-zero), and only with `// SAFETY: <reason>` on the same line or the line directly above.

**How to use the checker:**

- `node scripts/check_param_clamps.mjs` — full tree
- `node scripts/check_param_clamps.mjs --changed` — staged, unstaged, and untracked engine files vs HEAD
  (run this before committing engine code)

**Summary**

- 2555 unmarked lines in 241 files across 204 modules (329 files scanned).
- Nothing is marked yet, so the count is high. That is expected. Most hits are real clamp-like
  constructs (`if (x > a) x = a`, `clamp` / `clamp01` / `clamp11` / `clampd`, `maxd` floors), not junk.
  Two-signal `min(a, b)` / `max(L, R)` is not flagged. `native_modules/graph_engine` is large because
  it inlines a lot of module DSP.
- Do not try to clear this list in one pass. Agents should mark or remove clamps in the files they touch
  and run `--changed` before they commit.
- Triage below is rough and automatic: **likely param clamp** (hidden musical range),
  **likely safety guard** (Nyquist, bounds, helper definition, divide-by-zero floors), or **uncertain**.

Triage totals:

- likely param clamp: 310
- likely safety guard: 539
- uncertain: 1706

## Hits by construct

- `if-assign`: 1025
- `ternary`: 466
- `clamp`: 415
- `maxd`: 273
- `if-return`: 99
- `clamp11`: 67
- `clamp01`: 63
- `clampd`: 51
- `mind`: 46
- `clamp_int`: 35
- `min`: 23
- `max`: 4
- `clamp_planck_range`: 2

## Modules by count

- 300 `native_modules/graph_engine`
- 98 `library/include/soemdsp/additive`
- 57 `native_modules/ping_pong_delay`
- 56 `library/include/soemdsp/filter`
- 53 `library/include/soemdsp/math`
- 53 `native_modules/soem_reverb`
- 51 `native_modules/flower_child_filter`
- 48 `native_modules/robin_supersaw`
- 46 `native_modules/dsf_oscillator`
- 44 `native_modules/robin_sinepulse`
- 40 `native_modules/spectral_notcher`
- 37 `native_modules/fbm_field`
- 37 `native_modules/pulse_train`
- 33 `native_modules/formant_filter`
- 32 `native_modules/hyperpluck`
- 32 `native_modules/velvet_reverb`
- 27 `native_modules/audio_player`
- 27 `native_modules/hypersaw2`
- 25 `library/include/soemdsp/trigger`
- 25 `native_modules/spectral_reverb`
- 23 `native_modules/gravity_walker`
- 22 `native_modules/filter_morph_oscillator`
- 22 `native_modules/spectral_osc`
- 22 `native_modules/vcvrack_superlove_filter`
- 20 `native_modules/vactrol_envelope`
- 19 `native_modules/crossover`
- 19 `native_modules/flower_child_filter_rev3`
- 18 `native_modules/raster_rgb`
- 18 `native_modules/velvet_noise`
- 17 `native_modules/sample_player`
- 17 `native_modules/soft_clipper`
- 16 `native_modules/arp`
- 16 `native_modules/chorus`
- 16 `native_modules/electro_hat`
- 16 `native_modules/pump_curve`
- 16 `native_modules/sabrina_reverb`
- 16 `native_modules/softpop_oscillator`
- 15 `native_modules/additive_osc`
- 15 `native_modules/ellipsoid_decay`
- 15 `native_modules/exp_adsr`
- 15 `native_modules/noise_generator`
- 15 `native_modules/ray_bouncer`
- 14 `native_modules/blit_trigger`
- 14 `native_modules/chaosfly`
- 14 `native_modules/ensemble`
- 14 `native_modules/resonant_envelope`
- 14 `native_modules/resonant_follower`
- 14 `native_modules/robin_oscillator`
- 14 `native_modules/snowflake`
- 13 `library/include/soemdsp/oscillator`
- 13 `native_modules/fractal_brownian_noise`
- 13 `native_modules/noise_conv_reverb`
- 13 `native_modules/random_clock`
- 12 `native_modules/curve_attack_release`
- 12 `native_modules/delay_effect`
- 12 `native_modules/fluv_noise`
- 12 `native_modules/hyperbolic_decay`
- 12 `native_modules/modal_snare`
- 12 `native_modules/passive_filter`
- 12 `native_modules/pll`
- 12 `native_modules/polyblep`
- 12 `native_modules/pulse_explosion`
- 12 `native_modules/tube_saturation`
- 12 `native_modules/wavetable_adsr`
- 11 `native_modules/cookbook_filter`
- 11 `native_modules/lookahead_limiter`
- 11 `native_modules/phaser`
- 11 `native_modules/pluck_envelope_fb`
- 11 `native_modules/random_walk`
- 11 `native_modules/softpop2`
- 11 `native_modules/spectral_blur`
- 11 `native_modules/trigger_divider`
- 10 `native_modules/active_filter`
- 10 `native_modules/attack_decay`
- 10 `native_modules/basic_shape`
- 10 `native_modules/ping_envelope`
- 10 `native_modules/pumping_limiter`
- 10 `native_modules/resonator_filter`
- 10 `native_modules/sample_hold`
- 10 `native_modules/sidechain`
- 10 `native_modules/slew_limiter`
- 10 `native_modules/superlove_rev2`
- 10 `native_modules/vibrato_generator`
- 9 `native_modules/clock`
- 9 `native_modules/human_filter`
- 9 `native_modules/linear_envelope`
- 9 `native_modules/mode_resonator`
- 9 `native_modules/noise_gate`
- 9 `native_modules/robin_sinepulse_allpass`
- 9 `native_modules/sinc`
- 9 `native_modules/softwave`
- 9 `native_modules/spectral_resonator`
- 9 `native_modules/superlove_filter`
- 9 `native_modules/wow_and_flutter`
- 8 `library/include/soemdsp/musical`
- 8 `native_modules/chord_pad`
- 8 `native_modules/electro_snare`
- 8 `native_modules/electro_tom`
- 8 `native_modules/ellipsoid`
- 8 `native_modules/eq_filter`
- 8 `native_modules/exponential_delay`
- 8 `native_modules/fret_quantizer`
- 8 `native_modules/henon_map`
- 8 `native_modules/jerobeam_spiral`
- 8 `native_modules/ladder_filter`
- 8 `native_modules/sine_wavetable`
- 8 `native_modules/trigger_counter`
- 7 `native_modules/blit`
- 7 `native_modules/degree_phrase`
- 7 `native_modules/jerobeam_kepler_bouwkamp`
- 7 `native_modules/jerobeam_radar`
- 7 `native_modules/linear_attack_release`
- 7 `native_modules/lorenz_attractor`
- 7 `native_modules/phase_disperse`
- 7 `native_modules/smooth_graph`
- 7 `native_modules/speaker_protector2`
- 7 `native_modules/spectral_delay`
- 7 `native_modules/spectral_freeze`
- 7 `native_modules/yellowjacket_filter`
- 6 `library/include/soemdsp/dynamics`
- 6 `native_modules/chaotic_phase_locking_filter`
- 6 `native_modules/chua_attractor`
- 6 `native_modules/crossfade`
- 6 `native_modules/delayed_trigger`
- 6 `native_modules/dispersion`
- 6 `native_modules/graphic_eq`
- 6 `native_modules/jerobeam_wirdo_spiral`
- 6 `native_modules/sine_warp`
- 6 `native_modules/surge_oscillator`
- 6 `native_modules/transport`
- 6 `native_modules/vocoder`
- 6 `native_modules/voice_manager`
- 5 `native_modules/antisaw`
- 5 `native_modules/degree_turing`
- 5 `native_modules/flower_child_envelope_follower`
- 5 `native_modules/formula_noise`
- 5 `native_modules/fractal_spiral`
- 5 `native_modules/helmholtz`
- 5 `native_modules/jerobeam_boing`
- 5 `native_modules/jerobeam_nyquist_shannon`
- 5 `native_modules/video_synth_raster`
- 4 `library/include/soemdsp/spectral`
- 4 `native_modules/amp_curve`
- 4 `native_modules/bessel`
- 4 `native_modules/binary_clock`
- 4 `native_modules/bradley_2a`
- 4 `native_modules/butterworth`
- 4 `native_modules/chebyshev`
- 4 `native_modules/electro_kick`
- 4 `native_modules/elliptic`
- 4 `native_modules/exponential_skew`
- 4 `native_modules/jerobeam_torus`
- 4 `native_modules/linkwitz_riley`
- 4 `native_modules/logistic_map`
- 4 `native_modules/phosphillator`
- 4 `native_modules/rapt_elliptic_decimator`
- 4 `native_modules/rms_meter`
- 4 `native_modules/shooting_star_explosion`
- 4 `native_modules/spectral_smear`
- 3 `library/include/soemdsp/drum`
- 3 `native_modules/electro_clap`
- 3 `native_modules/exponential_mix`
- 3 `native_modules/jerobeam_mushroom`
- 3 `native_modules/log_spiral`
- 3 `native_modules/phone_tone`
- 3 `native_modules/pitch_quantizer`
- 3 `native_modules/softpop_filter`
- 3 `native_modules/spectral_contrast`
- 3 `native_modules/step_graph`
- 3 `native_modules/tb303_filter`
- 3 `native_modules/time_quantizer`
- 3 `native_modules/turing_machine`
- 2 `library/include/soemdsp/nonlinearity`
- 2 `library/include/soemdsp/utility`
- 2 `native_modules/cheap_walk`
- 2 `native_modules/chord_sequencer`
- 2 `native_modules/comb_resonator`
- 2 `native_modules/early_reflection_convolution`
- 2 `native_modules/flanger`
- 2 `native_modules/material_resonator`
- 2 `native_modules/min_max`
- 2 `native_modules/papoulis_filter`
- 2 `native_modules/power_decay`
- 2 `native_modules/quadrature`
- 2 `native_modules/shared`
- 1 `library/include/soemdsp/modulator`
- 1 `native_modules/alias_sine`
- 1 `native_modules/archimedes`
- 1 `native_modules/attenuverter`
- 1 `native_modules/comb_pluck`
- 1 `native_modules/inertial_filter`
- 1 `native_modules/jerobeam_blubb`
- 1 `native_modules/lut_cell`
- 1 `native_modules/mix`
- 1 `native_modules/range`
- 1 `native_modules/resonant_compressor`
- 1 `native_modules/robin_leaky_envelope`
- 1 `native_modules/robin_sinusoid`
- 1 `native_modules/sample_delay`
- 1 `native_modules/spectral_cross_synthesis`
- 1 `native_modules/spectral_prism`
- 1 `native_modules/spectral_warble`
- 1 `native_modules/spectral_warp`
- 1 `native_modules/videoscope`

## Hits by module

### `native_modules/graph_engine` (300)

- `native_modules/graph_engine/divider_sequencer.h:72` (maxd; likely safety guard)
  `const double n = soemdsp::math::maxd(1.0, soemdsp::math::dsp_floor(finite(p.divide[lane], 1.0)));`
- `native_modules/graph_engine/euclidean_sequencer.h:61` (maxd; likely safety guard)
  `return soemdsp::math::maxd(1.0, dsp_floor(finite(value, 1.0)));`
- `native_modules/graph_engine/euclidean_sequencer.h:66` (maxd; uncertain)
  `const double k = soemdsp::math::mind(steps, soemdsp::math::maxd(0.0, dsp_floor(finite(hits))));`
- `native_modules/graph_engine/euclidean_sequencer.h:107` (maxd; uncertain)
  `ring.occupied = soemdsp::math::mind(n, soemdsp::math::maxd(0.0, dsp_floor(finite(param.hits))));`
- `native_modules/graph_engine/graph_engine.cpp:3428` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:3429` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:3466` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:3467` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:4070` (if-assign; uncertain)
  `if (result < minV) result = minV;`
- `native_modules/graph_engine/graph_engine.cpp:4071` (if-assign; uncertain)
  `if (result > maxV) result = maxV;`
- `native_modules/graph_engine/graph_engine.cpp:5734` (ternary; likely safety guard)
  `const int n = frames < kMaxBlockFrames ? frames : kMaxBlockFrames;`
- `native_modules/graph_engine/graph_engine.cpp:5799` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:5800` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:5884` (ternary; uncertain)
  `return g.globalTimeSamples > 0.0 ? g.globalTimeSamples : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:5888` (ternary; uncertain)
  `const double internal = c.timeSamples > 0.0 ? c.timeSamples : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:5889` (ternary; uncertain)
  `const double global = g.globalTimeSamples > 0.0 ? g.globalTimeSamples : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:5921` (if-assign; uncertain)
  `if (wUnit > kTauOver44100) wUnit = kTauOver44100;`
- `native_modules/graph_engine/graph_engine.cpp:5925` (if-assign; uncertain)
  `if (c.coeff > 1.0) c.coeff = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:5942` (if-assign; uncertain)
  `if (wUnit > kTauOver44100) wUnit = kTauOver44100;`
- `native_modules/graph_engine/graph_engine.cpp:5947` (if-assign; uncertain)
  `if (c.coeff > 1.0) c.coeff = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:6808` (if-return; likely safety guard)
  `if (freq > nyquist) return nyquist;`
- `native_modules/graph_engine/graph_engine.cpp:6870` (if-assign; likely param clamp)
  `if (freq < 0.0) freq = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:6949` (if-assign; uncertain)
  `if (waveform < 0) waveform = 0;`
- `native_modules/graph_engine/graph_engine.cpp:6950` (if-assign; uncertain)
  `if (waveform > 9) waveform = 9;`
- `native_modules/graph_engine/graph_engine.cpp:6955` (if-assign; uncertain)
  `if (phaseInc > 0.5) phaseInc = 0.5;`
- `native_modules/graph_engine/graph_engine.cpp:6956` (if-assign; uncertain)
  `if (phaseInc < -0.5) phaseInc = -0.5;`
- `native_modules/graph_engine/graph_engine.cpp:7063` (if-assign; uncertain)
  `if (phaseInc > 0.5) phaseInc = 0.5;`
- `native_modules/graph_engine/graph_engine.cpp:7064` (if-assign; uncertain)
  `if (phaseInc < -0.5) phaseInc = -0.5;`
- `native_modules/graph_engine/graph_engine.cpp:7112` (if-assign; uncertain)
  `if (reso < 0.0) reso = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7113` (if-assign; uncertain)
  `if (reso > 0.999) reso = 0.999;`
- `native_modules/graph_engine/graph_engine.cpp:7116` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:7117` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `native_modules/graph_engine/graph_engine.cpp:7120` (if-assign; uncertain)
  `if (stages < 1) stages = 1;`
- `native_modules/graph_engine/graph_engine.cpp:7121` (if-assign; uncertain)
  `if (stages > 4) stages = 4;`
- `native_modules/graph_engine/graph_engine.cpp:7137` (if-assign; likely param clamp)
  `if (freq < 0.0) freq = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7195` (if-assign; uncertain)
  `if (reso < 0.0) reso = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7196` (if-assign; uncertain)
  `if (reso > 0.999) reso = 0.999;`
- `native_modules/graph_engine/graph_engine.cpp:7283` (if-assign; uncertain)
  `if (aa < 0) aa = 0;`
- `native_modules/graph_engine/graph_engine.cpp:7284` (if-assign; uncertain)
  `if (aa > 2) aa = 2;`
- `native_modules/graph_engine/graph_engine.cpp:7527` (clamp; likely param clamp)
  `const double e = clamp(control_audio(g, node.shape, f), 0.0, 1.0) * 0.5;`
- `native_modules/graph_engine/graph_engine.cpp:7634` (clamp_planck_range; likely safety guard)
  `const double out = clamp_planck_range(in / d);`
- `native_modules/graph_engine/graph_engine.cpp:7655` (if-assign; uncertain)
  `if (lastIndex < 1) lastIndex = 1;`
- `native_modules/graph_engine/graph_engine.cpp:7656` (if-assign; uncertain)
  `if (lastIndex > 10) lastIndex = 10;`
- `native_modules/graph_engine/graph_engine.cpp:7682` (clamp11; uncertain)
  `a = clamp11(a);`
- `native_modules/graph_engine/graph_engine.cpp:7689` (if-assign; likely safety guard)
  `if (idx < 0) idx = 0;`
- `native_modules/graph_engine/graph_engine.cpp:7690` (if-assign; likely safety guard)
  `if (idx > lastIndex) idx = lastIndex;`
- `native_modules/graph_engine/graph_engine.cpp:7697` (if-assign; uncertain)
  `if (base < 0.0) base = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7715` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`
- `native_modules/graph_engine/graph_engine.cpp:7716` (if-assign; uncertain)
  `if (i0 > lastIndex) i0 = lastIndex;`
- `native_modules/graph_engine/graph_engine.cpp:7718` (if-assign; uncertain)
  `if (i1 > lastIndex) i1 = lastIndex;`
- `native_modules/graph_engine/graph_engine.cpp:7720` (if-assign; uncertain)
  `if (frac < 0.0) frac = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7721` (if-assign; uncertain)
  `if (frac > 1.0) frac = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:7739` (if-assign; uncertain)
  `if (lastIndex < 0) lastIndex = 0;`
- `native_modules/graph_engine/graph_engine.cpp:7740` (if-assign; uncertain)
  `if (lastIndex > 10) lastIndex = 10;`
- `native_modules/graph_engine/graph_engine.cpp:7752` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7753` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:7777` (if-assign; uncertain)
  `if (ad < 0.0) ad = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7826` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7827` (if-assign; uncertain)
  `if (x > 127.0) x = 127.0;`
- `native_modules/graph_engine/graph_engine.cpp:7929` (if-assign; uncertain)
  `if (note < 0.0) note = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7930` (if-assign; uncertain)
  `if (note > 127.0) note = 127.0;`
- `native_modules/graph_engine/graph_engine.cpp:7942` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:7943` (if-assign; uncertain)
  `if (x > 127.0) x = 127.0;`
- `native_modules/graph_engine/graph_engine.cpp:8118` (if-assign; uncertain)
  `if (inN < 0) inN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8119` (if-assign; uncertain)
  `if (inN > 6) inN = 6;`
- `native_modules/graph_engine/graph_engine.cpp:8120` (if-assign; uncertain)
  `if (outN < 0) outN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8121` (if-assign; uncertain)
  `if (outN > 6) outN = 6;`
- `native_modules/graph_engine/graph_engine.cpp:8122` (if-assign; uncertain)
  `if (paramN < 0) paramN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8123` (if-assign; uncertain)
  `if (paramN > 16) paramN = 16;`
- `native_modules/graph_engine/graph_engine.cpp:8124` (if-assign; likely safety guard)
  `if (frames > 128) frames = 128;`
- `native_modules/graph_engine/graph_engine.cpp:8684` (if-assign; uncertain)
  `if (floor > 1.0) floor = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:8694` (if-assign; likely param clamp)
  `if (uneven > 2.0) uneven = 2.0;`
- `native_modules/graph_engine/graph_engine.cpp:8708` (if-assign; uncertain)
  `if (segLen < 2) segLen = 2;`
- `native_modules/graph_engine/graph_engine.cpp:8819` (if-assign; uncertain)
  `if (waveform < 0) waveform = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8820` (if-assign; uncertain)
  `if (waveform > 4) waveform = 4;`
- `native_modules/graph_engine/graph_engine.cpp:8836` (if-assign; uncertain)
  `if (phaseInc > 0.5) phaseInc = 0.5;`
- `native_modules/graph_engine/graph_engine.cpp:8837` (if-assign; uncertain)
  `if (phaseInc < -0.5) phaseInc = -0.5;`
- `native_modules/graph_engine/graph_engine.cpp:8861` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 5 ? 5 : mode);`
- `native_modules/graph_engine/graph_engine.cpp:8899` (if-assign; uncertain)
  `if (method < 0) method = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8900` (if-assign; uncertain)
  `if (method > 3) method = 3;`
- `native_modules/graph_engine/graph_engine.cpp:8907` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:8908` (if-assign; uncertain)
  `if (mode > 5) mode = 5;`
- `native_modules/graph_engine/graph_engine.cpp:8939` (ternary; likely param clamp)
  `const double ampU = amp > 0.0 ? amp : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:9010` (if-assign; uncertain)
  `if (profile < 4) profile = 4;`
- `native_modules/graph_engine/graph_engine.cpp:9011` (if-assign; uncertain)
  `if (profile > 24) profile = 24;`
- `native_modules/graph_engine/graph_engine.cpp:9014` (if-assign; uncertain)
  `if (dither < 0) dither = 0;`
- `native_modules/graph_engine/graph_engine.cpp:9015` (if-assign; uncertain)
  `if (dither > 63) dither = 63;`
- `native_modules/graph_engine/graph_engine.cpp:9090` (if-assign; uncertain)
  `if (phaseInc > 0.5) phaseInc = 0.5;`
- `native_modules/graph_engine/graph_engine.cpp:9091` (if-assign; uncertain)
  `if (phaseInc < -0.5) phaseInc = -0.5;`
- `native_modules/graph_engine/graph_engine.cpp:9141` (if-assign; uncertain)
  `if (slope > 1.0) slope = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:9150` (if-assign; uncertain)
  `if (start < 1.0) start = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:9169` (if-assign; uncertain)
  `if (r < 0.0f) r = 0.0f;`
- `native_modules/graph_engine/graph_engine.cpp:9191` (if-assign; uncertain)
  `if (active < 1) active = 1;`
- `native_modules/graph_engine/graph_engine.cpp:9229` (if-assign; uncertain)
  `if (start < 1.0f) start = 1.0f;`
- `native_modules/graph_engine/graph_engine.cpp:9268` (if-assign; uncertain)
  `if (waveform < 0) waveform = 0;`
- `native_modules/graph_engine/graph_engine.cpp:9269` (if-assign; uncertain)
  `if (waveform > 10) waveform = 10; // 10 = Center Saw`
- `native_modules/graph_engine/graph_engine.cpp:9358` (if-assign; uncertain)
  `if (active < 1) active = 1;`
- `native_modules/graph_engine/graph_engine.cpp:9402` (if-assign; uncertain)
  `if (bubble01 < 0.0f) bubble01 = 0.0f;`
- `native_modules/graph_engine/graph_engine.cpp:9403` (if-assign; uncertain)
  `if (bubble01 > 1.0f) bubble01 = 1.0f;`
- `native_modules/graph_engine/graph_engine.cpp:9419` (if-assign; likely safety guard)
  `if (n > kMaxBlockFrames) n = kMaxBlockFrames;`
- `native_modules/graph_engine/graph_engine.cpp:10035` (if-assign; uncertain)
  `if (waveform < 0) waveform = 0;`
- `native_modules/graph_engine/graph_engine.cpp:10036` (if-assign; uncertain)
  `if (waveform > 3) waveform = 3;`
- `native_modules/graph_engine/graph_engine.cpp:10098` (if-assign; likely param clamp)
  `if (morph < 0.0) morph = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10099` (if-assign; likely param clamp)
  `if (morph > 1.0) morph = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10140` (if-assign; likely param clamp)
  `if (morph < 0.0) morph = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10141` (if-assign; likely param clamp)
  `if (morph > 1.0) morph = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10223` (if-assign; likely param clamp)
  `if (c.width < 0.0) c.width = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10224` (if-assign; likely param clamp)
  `if (c.width > 1.0) c.width = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10229` (if-assign; uncertain)
  `if (c.ampMod < 0.0) c.ampMod = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10230` (if-assign; uncertain)
  `if (c.ampMod > 1.0) c.ampMod = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10291` (if-assign; uncertain)
  `if (xf < 0.0) xf = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10292` (if-assign; uncertain)
  `if (xf > 1.0) xf = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10295` (if-assign; uncertain)
  `if (ao < 0.0) ao = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10296` (if-assign; uncertain)
  `if (ao > 1.0) ao = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10299` (if-assign; uncertain)
  `if (bw < 0.0) bw = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10300` (if-assign; uncertain)
  `if (bw > 1.0) bw = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10303` (if-assign; uncertain)
  `if (po < 0.0) po = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:10304` (if-assign; uncertain)
  `if (po > 1.0) po = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10370` (if-assign; uncertain)
  `if (waveform < 0) waveform = 0;`
- `native_modules/graph_engine/graph_engine.cpp:10371` (if-assign; uncertain)
  `if (waveform > 4) waveform = 4;`
- `native_modules/graph_engine/graph_engine.cpp:10466` (if-assign; uncertain)
  `if (voicesExact < 1.0) voicesExact = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10467` (if-assign; uncertain)
  `if (voicesExact > 64.0) voicesExact = 64.0;`
- `native_modules/graph_engine/graph_engine.cpp:10542` (if-assign; uncertain)
  `if (voicesExact < 1.0) voicesExact = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:10543` (if-assign; uncertain)
  `if (voicesExact > 64.0) voicesExact = 64.0;`
- `native_modules/graph_engine/graph_engine.cpp:10700` (if-assign; uncertain)
  `if (motion < 0) motion = 0;`
- `native_modules/graph_engine/graph_engine.cpp:10701` (if-assign; uncertain)
  `if (motion > 3) motion = 3;`
- `native_modules/graph_engine/graph_engine.cpp:10918` (if-assign; uncertain)
  `if (hz < 1.0e-6) hz = 1.0e-6;`
- `native_modules/graph_engine/graph_engine.cpp:10949` (ternary; uncertain)
  `const unsigned int sd = (unsigned int)(seedV < 0.0 ? 0.0 : seedV);`
- `native_modules/graph_engine/graph_engine.cpp:10956` (ternary; uncertain)
  `return v < lo ? lo : (v > hi ? hi : v);`
- `native_modules/graph_engine/graph_engine.cpp:11015` (if-assign; uncertain)
  `if (dither < 0.0) dither = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:11016` (if-assign; uncertain)
  `if (dither > 1.0) dither = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:11060` (if-assign; uncertain)
  `if (ideal < 0.0) ideal = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:11104` (if-assign; uncertain)
  `if (shiftedRegister < 0.0) shiftedRegister = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:11111` (if-assign; uncertain)
  `if (wraps < 0) wraps = 0;`
- `native_modules/graph_engine/graph_engine.cpp:11112` (if-assign; uncertain)
  `if (wraps > 64) wraps = 64;`
- `native_modules/graph_engine/graph_engine.cpp:11129` (if-assign; uncertain)
  `if (pwq < minW) pwq = minW;`
- `native_modules/graph_engine/graph_engine.cpp:11154` (if-assign; uncertain)
  `if (duty < minDuty) duty = minDuty;`
- `native_modules/graph_engine/graph_engine.cpp:11209` (ternary; uncertain)
  `node.buf[kPortPhase01][f] = (double)(node.stepRegTickIdx < 0 ? 0 : node.stepRegTickIdx);`
- `native_modules/graph_engine/graph_engine.cpp:11372` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:11373` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `native_modules/graph_engine/graph_engine.cpp:11375` (if-assign; likely param clamp)
  `if (order < 2) order = 2;`
- `native_modules/graph_engine/graph_engine.cpp:11376` (if-assign; uncertain)
  `if (order > 8) order = 8;`
- `native_modules/graph_engine/graph_engine.cpp:11402` (if-assign; uncertain)
  `if (ui < 0) ui = 0;`
- `native_modules/graph_engine/graph_engine.cpp:11403` (if-assign; uncertain)
  `if (ui > 10) ui = 10;`
- `native_modules/graph_engine/graph_engine.cpp:11413` (if-assign; uncertain)
  `if (k > 1.0) k = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:11414` (if-assign; uncertain)
  `if (k < 0.0) k = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:11419` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/graph_engine/graph_engine.cpp:11420` (if-assign; likely safety guard)
  `if (n > 4) n = 4;`
- `native_modules/graph_engine/graph_engine.cpp:11600` (if-assign; uncertain)
  `if (ui < 0) ui = 0;`
- `native_modules/graph_engine/graph_engine.cpp:11601` (if-assign; uncertain)
  `if (ui > 10) ui = 10;`
- `native_modules/graph_engine/graph_engine.cpp:11621` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/graph_engine/graph_engine.cpp:11622` (if-assign; likely safety guard)
  `if (n > 4) n = 4;`
- `native_modules/graph_engine/graph_engine.cpp:11687` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/graph_engine/graph_engine.cpp:11688` (if-assign; likely safety guard)
  `if (n > 4) n = 4;`
- `native_modules/graph_engine/graph_engine.cpp:12072` (clamp; likely safety guard)
  `const double p = clamp(safe(pinch), 0.0, 1.0);`
- `native_modules/graph_engine/graph_engine.cpp:12131` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12132` (if-assign; uncertain)
  `if (mode > 2) mode = 2;`
- `native_modules/graph_engine/graph_engine.cpp:12182` (if-assign; uncertain)
  `if (hpSlope < 0) hpSlope = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12183` (if-assign; uncertain)
  `if (hpSlope > 4) hpSlope = 4;`
- `native_modules/graph_engine/graph_engine.cpp:12184` (if-assign; uncertain)
  `if (lpSlope < 0) lpSlope = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12185` (if-assign; uncertain)
  `if (lpSlope > 4) lpSlope = 4;`
- `native_modules/graph_engine/graph_engine.cpp:12187` (if-assign; uncertain)
  `if (circuit < 0) circuit = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12188` (if-assign; uncertain)
  `if (circuit > 3) circuit = 3;`
- `native_modules/graph_engine/graph_engine.cpp:12204` (if-assign; uncertain)
  `if (lo < 0.0) lo = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12205` (if-assign; uncertain)
  `if (hi < 0.0) hi = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12248` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12249` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `native_modules/graph_engine/graph_engine.cpp:12267` (if-assign; uncertain)
  `if (lo < 0.0) lo = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12268` (if-assign; uncertain)
  `if (hi < 0.0) hi = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12311` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12312` (if-assign; uncertain)
  `if (mode > 14) mode = 14;`
- `native_modules/graph_engine/graph_engine.cpp:12363` (if-assign; likely safety guard)
  `if (n < 0.0) n = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12364` (if-assign; likely safety guard)
  `if (n > 1.0) n = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:12367` (if-return; uncertain)
  `if (freq < 0.0) return 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12646` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12647` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `native_modules/graph_engine/graph_engine.cpp:12663` (if-assign; uncertain)
  `if (fq < 0.0) fq = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:12664` (if-assign; uncertain)
  `if (fq > 1.0) fq = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:12683` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12684` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `native_modules/graph_engine/graph_engine.cpp:12818` (if-assign; uncertain)
  `if (invert < 0) invert = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12819` (if-assign; uncertain)
  `if (invert > 1) invert = 1;`
- `native_modules/graph_engine/graph_engine.cpp:12866` (if-assign; uncertain)
  `if (topology < 0) topology = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12867` (if-assign; uncertain)
  `if (topology > 1) topology = 1;`
- `native_modules/graph_engine/graph_engine.cpp:12869` (if-assign; uncertain)
  `if (invert < 0) invert = 0;`
- `native_modules/graph_engine/graph_engine.cpp:12870` (if-assign; uncertain)
  `if (invert > 1) invert = 1;`
- `native_modules/graph_engine/graph_engine.cpp:13877` (clamp; likely safety guard)
  `const double light01 = clamp(safe(light), 0.0, 1.0);`
- `native_modules/graph_engine/graph_engine.cpp:14037` (if-assign; uncertain)
  `if (windowSize < 128) windowSize = 128;`
- `native_modules/graph_engine/graph_engine.cpp:14038` (if-assign; uncertain)
  `if (windowSize > 4096) windowSize = 4096;`
- `native_modules/graph_engine/graph_engine.cpp:14041` (if-assign; likely param clamp)
  `if (threshold < 0.0) threshold = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14042` (if-assign; likely param clamp)
  `if (threshold > 1.0) threshold = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14486` (if-assign; uncertain)
  `if (unitX < 0.0) unitX = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14487` (if-assign; uncertain)
  `if (unitX > 1.0) unitX = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14488` (if-assign; uncertain)
  `if (unitY < 0.0) unitY = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14489` (if-assign; uncertain)
  `if (unitY > 1.0) unitY = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14511` (if-assign; uncertain)
  `if (hz > ny) hz = ny;`
- `native_modules/graph_engine/graph_engine.cpp:14516` (if-assign; uncertain)
  `if (volume < 0.0) volume = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14517` (if-assign; uncertain)
  `if (volume > 1.0) volume = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14519` (if-assign; likely param clamp)
  `if (level < 0.0) level = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14520` (if-assign; likely param clamp)
  `if (level > 1.0) level = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14524` (if-assign; likely param clamp)
  `if (morph < 0.0) morph = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14525` (if-assign; likely param clamp)
  `if (morph > 1.0) morph = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14544` (if-assign; uncertain)
  `if (q < 0.0) q = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14545` (if-assign; uncertain)
  `if (q > 1.0) q = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14548` (if-assign; uncertain)
  `if (levels < 1) levels = 1;`
- `native_modules/graph_engine/graph_engine.cpp:14556` (if-assign; uncertain)
  `if (unit < 0.0) unit = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14557` (if-assign; uncertain)
  `if (unit > 1.0) unit = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14564` (if-assign; uncertain)
  `if (k > halfSteps) k = halfSteps;`
- `native_modules/graph_engine/graph_engine.cpp:14580` (if-assign; uncertain)
  `if (a < 0.0) a = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14581` (if-assign; uncertain)
  `if (a > 1.0) a = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14636` (if-assign; uncertain)
  `if (unitX < 0.0) unitX = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14637` (if-assign; uncertain)
  `if (unitX > 1.0) unitX = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14638` (if-assign; uncertain)
  `if (unitY < 0.0) unitY = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14639` (if-assign; uncertain)
  `if (unitY > 1.0) unitY = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14656` (if-assign; likely param clamp)
  `if (node.phase < 0.0) node.phase = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14671` (if-assign; likely param clamp)
  `if (order < 0) order = 0;`
- `native_modules/graph_engine/graph_engine.cpp:14672` (if-assign; likely param clamp)
  `if (order > 1) order = 1;`
- `native_modules/graph_engine/graph_engine.cpp:14896` (if-assign; uncertain)
  `if (oct > 8) oct = 8;`
- `native_modules/graph_engine/graph_engine.cpp:14897` (if-assign; uncertain)
  `if (off < -4) off = -4;`
- `native_modules/graph_engine/graph_engine.cpp:14898` (if-assign; uncertain)
  `if (off > 4) off = 4;`
- `native_modules/graph_engine/graph_engine.cpp:14917` (if-assign; uncertain)
  `if (leap < 0.0) leap = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14918` (if-assign; uncertain)
  `if (leap > 1.0) leap = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:14956` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/graph_engine/graph_engine.cpp:14957` (if-assign; uncertain)
  `if (mode > 2) mode = 2;`
- `native_modules/graph_engine/graph_engine.cpp:14968` (if-assign; uncertain)
  `if (clampedIn < lo) clampedIn = lo;`
- `native_modules/graph_engine/graph_engine.cpp:14969` (if-assign; uncertain)
  `if (clampedIn > hi) clampedIn = hi;`
- `native_modules/graph_engine/graph_engine.cpp:14976` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:14977` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:15393` (if-assign; uncertain)
  `if (pBias > 1.0) pBias = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:15776` (ternary; likely safety guard)
  `const double cycleBeats = 4.0 * (num > 0.0 ? num : 0.0) / den * modeMul;`
- `native_modules/graph_engine/graph_engine.cpp:16459` (if-assign; likely param clamp)
  `if (order <= 2) order = 2;`
- `native_modules/graph_engine/graph_engine.cpp:16460` (if-assign; likely param clamp)
  `else if (order <= 4) order = 4;`
- `native_modules/graph_engine/graph_engine.cpp:16534` (if-assign; uncertain)
  `if (lastIndex < 1) lastIndex = 1;`
- `native_modules/graph_engine/graph_engine.cpp:16535` (if-assign; uncertain)
  `if (lastIndex > 3) lastIndex = 3;`
- `native_modules/graph_engine/graph_engine.cpp:16538` (if-assign; uncertain)
  `if (addr < 0.0) addr = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:16541` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`
- `native_modules/graph_engine/graph_engine.cpp:16542` (if-assign; uncertain)
  `if (i0 > lastIndex) i0 = lastIndex;`
- `native_modules/graph_engine/graph_engine.cpp:16544` (if-assign; uncertain)
  `if (i1 > lastIndex) i1 = lastIndex;`
- `native_modules/graph_engine/graph_engine.cpp:17602` (ternary; likely safety guard)
  `const int n = frames < kMaxBlockFrames ? frames : kMaxBlockFrames;`
- `native_modules/graph_engine/graph_engine.cpp:17664` (ternary; likely safety guard)
  `const int n = frames < kMaxBlockFrames ? frames : kMaxBlockFrames;`
- `native_modules/graph_engine/graph_engine.cpp:17827` (if-return; uncertain)
  `if (v < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:17828` (if-return; uncertain)
  `if (v > 127) return 127;`
- `native_modules/graph_engine/graph_engine.cpp:17837` (if-assign; uncertain)
  `if (raw < 0) raw = 0;`
- `native_modules/graph_engine/graph_engine.cpp:17838` (if-assign; uncertain)
  `if (raw > 16383) raw = 16383;`
- `native_modules/graph_engine/graph_engine.cpp:17864` (if-return; uncertain)
  `if (v > 1.0) return 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:17870` (if-return; uncertain)
  `if (v > 1.0) return 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:18154` (if-assign; likely safety guard)
  `if (maxHz > nyq) maxHz = nyq;`
- `native_modules/graph_engine/graph_engine.cpp:18235` (if-assign; likely safety guard)
  `if (maxHz > nyq) maxHz = nyq;`
- `native_modules/graph_engine/graph_engine.cpp:18283` (if-assign; uncertain)
  `if (m < 0) m = 0;`
- `native_modules/graph_engine/graph_engine.cpp:18284` (if-assign; uncertain)
  `if (m > 6) m = 6;`
- `native_modules/graph_engine/graph_engine.cpp:18785` (if-assign; uncertain)
  `if (midiNote < 0.0) midiNote = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:18786` (if-assign; uncertain)
  `if (midiNote > 127.0) midiNote = 127.0;`
- `native_modules/graph_engine/graph_engine.cpp:18794` (if-assign; uncertain)
  `if (hz < 1.0) hz = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:18804` (if-return; uncertain)
  `if (v < lo) return lo;`
- `native_modules/graph_engine/graph_engine.cpp:18805` (if-return; uncertain)
  `if (v > hi) return hi;`
- `native_modules/graph_engine/graph_engine.cpp:18811` (if-return; uncertain)
  `if (v < lo) return lo;`
- `native_modules/graph_engine/graph_engine.cpp:18812` (if-return; uncertain)
  `if (v > hi) return hi;`
- `native_modules/graph_engine/graph_engine.cpp:18865` (if-assign; uncertain)
  `if (stepAbs < 0) stepAbs = 0;`
- `native_modules/graph_engine/graph_engine.cpp:18885` (if-assign; uncertain)
  `if (total < 1) total = 1;`
- `native_modules/graph_engine/graph_engine.cpp:18912` (if-assign; uncertain)
  `if (pulse < 1) pulse = 1;`
- `native_modules/graph_engine/graph_engine.cpp:18923` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:18924` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:18935` (if-assign; uncertain)
  `if (stepFrac < 0.0) stepFrac = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:18936` (if-assign; uncertain)
  `if (stepFrac > 1.0) stepFrac = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:18957` (if-assign; uncertain)
  `if (cv < 0.0) cv = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:18958` (if-assign; uncertain)
  `if (cv > 1.0) cv = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:19029` (ternary; uncertain)
  `const double pos = positionSamples > 0.0 ? positionSamples : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:19033` (ternary; uncertain)
  `g->masterSamples = positionSamples > 0.0 ? positionSamples : 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:19304` (ternary; uncertain)
  `return total > kMaxNodes ? kMaxNodes : total;`
- `native_modules/graph_engine/graph_engine.cpp:19653` (ternary; uncertain)
  `g->voiceManagerHandle = voiceManagerHandle > 0 ? voiceManagerHandle : 0;`
- `native_modules/graph_engine/graph_engine.cpp:19714` (if-assign; uncertain)
  `if (inN < 0) inN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:19715` (if-assign; uncertain)
  `if (outN < 0) outN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:19716` (if-assign; uncertain)
  `if (paramN < 0) paramN = 0;`
- `native_modules/graph_engine/graph_engine.cpp:19729` (ternary; uncertain)
  `const double k = value < 0.0 ? 0.0 : value;`
- `native_modules/graph_engine/graph_engine.cpp:19739` (if-assign; uncertain)
  `if (packed < 0.0) packed = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:19740` (if-assign; uncertain)
  `if (packed > 65535.0) packed = 65535.0;`
- `native_modules/graph_engine/graph_engine.cpp:19746` (if-assign; uncertain)
  `if (packed < 0.0) packed = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:19747` (if-assign; uncertain)
  `if (packed > 65535.0) packed = 65535.0;`
- `native_modules/graph_engine/graph_engine.cpp:19753` (if-assign; uncertain)
  `if (reset < 0.0) reset = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:20411` (if-return; uncertain)
  `if (h <= 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:20819` (if-assign; uncertain)
  `if (steps < 1) steps = 1;`
- `native_modules/graph_engine/graph_engine.cpp:20872` (ternary; uncertain)
  `const int step = node.sturmStep < 0 ? 0 : node.sturmStep;`
- `native_modules/graph_engine/graph_engine.cpp:20912` (if-assign; uncertain)
  `if (node.sturmMapped < 0.0) node.sturmMapped = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:20913` (if-assign; uncertain)
  `if (node.sturmMapped > 1.0) node.sturmMapped = 1.0;`
- `native_modules/graph_engine/graph_engine.cpp:20919` (if-assign; uncertain)
  `if (rangeSt < 0.0) rangeSt = 0.0;`
- `native_modules/graph_engine/graph_engine.cpp:22097` (if-assign; likely safety guard)
  `if (frames > kMaxBlockFrames) frames = kMaxBlockFrames;`
- `native_modules/graph_engine/graph_engine.cpp:22326` (maxd; likely safety guard)
  `if (field == 0) return soemdsp::math::maxd(1.0, dsp_floor(control_effective(n.laneVol[lane])));`
- `native_modules/graph_engine/graph_engine.cpp:22402` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22431` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22433` (if-return; uncertain)
  `if (H < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22473` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22485` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22498` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22502` (ternary; likely safety guard)
  `node.gradStops[index] = (float)(pos < 0.0 ? 0.0 : pos > 1.0 ? 1.0 : pos);`
- `native_modules/graph_engine/graph_engine.cpp:22510` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22513` (ternary; likely param clamp)
  `const int n = count < 0 ? 0 : count > kMaxGradSnapStops ? kMaxGradSnapStops : count;`
- `native_modules/graph_engine/graph_engine.cpp:22531` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22551` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22597` (if-return; likely safety guard)
  `if (idx < 0) return 0;`
- `native_modules/graph_engine/graph_engine.cpp:22605` (if-assign; likely safety guard)
  `if (n > kMaxBlockFrames) n = kMaxBlockFrames;`

### `library/include/soemdsp/additive` (98)

- `library/include/soemdsp/additive/additive_yellow_graph.h:110` (ternary; uncertain)
  `const int n = h < kMaxHarmonics ? h : kMaxHarmonics;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:160` (ternary; uncertain)
  `const int h = src.harmonics < kMaxHarmonics ? src.harmonics : kMaxHarmonics;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:186` (clamp; uncertain)
  `return (float)soemdsp_maths::clamp((double)v, (double)lo, (double)hi);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:266` (ternary; uncertain)
  `const int h = harmonic < 1 ? 1 : harmonic;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:270` (if-assign; uncertain)
  `if (m < 0.0f) m = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:271` (if-assign; uncertain)
  `if (m > 1.0f) m = 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:277` (if-assign; uncertain)
  `if (pulseDuty < 0.001f) pulseDuty = 0.001f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:278` (if-assign; uncertain)
  `if (pulseDuty > 0.999f) pulseDuty = 0.999f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:364` (ternary; uncertain)
  `const float sr = sampleRate > 1.0f ? sampleRate : 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:392` (if-assign; uncertain)
  `if (exact < 0.0f) exact = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:399` (if-assign; uncertain)
  `if (hr < 0.0) hr = 0.0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:477` (if-assign; uncertain)
  `if (m < 0) m = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:478` (if-assign; uncertain)
  `if (m > 2) m = 2;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:521` (if-assign; likely safety guard)
  `if (bins > H) bins = H;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:524` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:525` (if-assign; uncertain)
  `if (mode > 1) mode = 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:527` (if-assign; uncertain)
  `if (kind < 0) kind = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:528` (if-assign; uncertain)
  `if (kind > 3) kind = 3;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:560` (if-assign; likely safety guard)
  `if (bin >= bins) bin = bins - 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:583` (ternary; uncertain)
  `const int pH = prevH > kMaxHarmonics ? kMaxHarmonics : prevH;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:584` (ternary; uncertain)
  `const int nH = newH > kMaxHarmonics ? kMaxHarmonics : newH;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:644` (ternary; uncertain)
  `const float H_eff = edge > 1e-12f ? edge : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:721` (if-assign; likely safety guard)
  `if (n > 64.0f) n = 64.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:726` (ternary; uncertain)
  `const float f = freqHz > 0.0f ? freqHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:727` (ternary; uncertain)
  `const float fc = cutoffHz > 0.0f ? cutoffHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:728` (ternary; likely param clamp)
  `const float n = order > 0.0f ? order : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:738` (ternary; uncertain)
  `const float r = fc / (f > 1e-12f ? f : 1e-12f);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:743` (ternary; uncertain)
  `const float f = freqHz > 1e-12f ? freqHz : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:744` (ternary; uncertain)
  `const float fc = cutoffHz > 1e-12f ? cutoffHz : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:758` (ternary; uncertain)
  `const float fc = cutoffHz > 0.0f ? cutoffHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:760` (ternary; uncertain)
  `const float f = freqHz > 0.0f ? freqHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:764` (ternary; likely param clamp)
  `const float oct = 4.0f / (order > 0.25f ? order : 0.25f);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:765` (ternary; uncertain)
  `const float half = oct > 0.02f ? oct : 0.02f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:779` (ternary; uncertain)
  `const float fEff = fc * (r > 1e-12f ? r : 1e-12f);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:789` (ternary; uncertain)
  `const float rr = r > 1e-12f ? r : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:800` (ternary; uncertain)
  `const float fc = cutoffHz > 0.0f ? cutoffHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:801` (clamp11; uncertain)
  `const float slope = (float)soemdsp_maths::clamp11(slope01);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:804` (ternary; uncertain)
  `const float f = freqHz > 0.0f ? freqHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:851` (ternary; likely param clamp)
  `const float res = resonance > 0.0f ? resonance : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:853` (ternary; uncertain)
  `const float f = freqHz > 1e-12f ? freqHz : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:854` (ternary; uncertain)
  `const float fc = cutoffHz > 1e-12f ? cutoffHz : 1e-12f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:865` (ternary; uncertain)
  `const float bwSafe = bw > 0.08f ? bw : 0.08f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:882` (ternary; likely safety guard)
  `float resGain = partsGain / (den > 1e-12f ? den : 1e-12f);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:903` (ternary; uncertain)
  `const int nHi = nMax > 1 ? nMax : 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:945` (ternary; likely safety guard)
  `const int frames = blockFrames > 1 ? blockFrames : 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:965` (ternary; uncertain)
  `const int need = H < 0 ? 0 : (H > kMaxHarmonics ? kMaxHarmonics : H);`
- `library/include/soemdsp/additive/additive_yellow_graph.h:971` (if-assign; uncertain)
  `if (walkCount > need) walkCount = need;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1024` (ternary; uncertain)
  `const float aSafe = a > 8e-4f ? a : 8e-4f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1026` (if-assign; uncertain)
  `if (boost > 14.0f) boost = 14.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1044` (ternary; uncertain)
  `const int n = H < kMaxHarmonics ? H : kMaxHarmonics;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1054` (ternary; uncertain)
  `const int m = n < kMaxHarmonics ? n : kMaxHarmonics;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1068` (ternary; uncertain)
  `const float f0 = fundHz > 0.0f ? fundHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1077` (ternary; uncertain)
  `const float partialHz = (r > 0.0f ? r : 0.0f) * f0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1090` (ternary; uncertain)
  `const float f0 = fundHz > 0.0f ? fundHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1097` (ternary; uncertain)
  `const float partialHz = (r > 0.0f ? r : 0.0f) * f0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1110` (ternary; uncertain)
  `const float f0 = fundHz > 0.0f ? fundHz : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1117` (ternary; uncertain)
  `const float partialHz = (r > 0.0f ? r : 0.0f) * f0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1142` (if-assign; uncertain)
  `if (r0 < 0.0f) r0 = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1145` (if-assign; uncertain)
  `if (rHi < r0) rHi = r0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1157` (if-assign; uncertain)
  `if (r < 0.0f) r = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1173` (ternary; uncertain)
  `g.ratio[i] = out > 0.0f ? out : 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1214` (if-assign; uncertain)
  `if (nStart < 1) nStart = 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1216` (if-assign; uncertain)
  `if (nEnd > H) nEnd = H;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1270` (if-assign; uncertain)
  `if (play0 < 0.0) play0 = 0.0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1271` (if-assign; uncertain)
  `if (play1 > 1.0) play1 = 1.0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1298` (if-assign; uncertain)
  `if (nHold < 1) nHold = 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1322` (if-assign; uncertain)
  `if (omega < 0.0f) omega = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1377` (if-assign; uncertain)
  `if (c > 1.0f) c = 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1378` (if-assign; uncertain)
  `if (c < -1.0f) c = -1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1381` (if-assign; likely param clamp)
  `if (width < 0.02) width = 0.02;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1390` (if-assign; uncertain)
  `if (p < 0.0f) p = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1391` (if-assign; uncertain)
  `if (p > 1.0f) p = 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1394` (if-assign; likely param clamp)
  `if (width < 0.02) width = 0.02;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1408` (if-assign; likely param clamp)
  `if (morph < 0) morph = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1409` (if-assign; likely param clamp)
  `if (morph > 2) morph = 2;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1436` (if-assign; uncertain)
  `if (r < 0.0f) r = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1445` (if-assign; uncertain)
  `if (n0 < 1) n0 = 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1447` (if-assign; uncertain)
  `if (n1 > H) n1 = H;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1514` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1515` (if-assign; uncertain)
  `if (i0 >= H) i0 = H - 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1517` (if-assign; uncertain)
  `if (i1 >= H) i1 = H - 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1586` (if-assign; uncertain)
  `if (r < 0.0f) r = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1670` (ternary; likely safety guard)
  `const int frames = blockFrames > 1 ? blockFrames : 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1760` (if-assign; uncertain)
  `if (to < 0.0f) to = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1791` (if-assign; uncertain)
  `if (diff < 0.0f) diff = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1988` (if-return; uncertain)
  `if (H <= 0) return 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:1993` (ternary; uncertain)
  `const float sr = sampleRate > 1.0f ? sampleRate : 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2008` (if-assign; uncertain)
  `if (ratio < 0.0f) ratio = 0.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2045` (ternary; uncertain)
  `const int H = g.harmonics < kMaxHarmonics ? g.harmonics : kMaxHarmonics;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2046` (ternary; uncertain)
  `const float sr = sampleRate > 1.0f ? sampleRate : 1.0f;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2049` (ternary; uncertain)
  `const int nBlock = blockFrames > 1 ? blockFrames : 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2050` (ternary; uncertain)
  `const int fBlock = blockFrame < 0 ? 0 : blockFrame;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2052` (ternary; uncertain)
  `const float lerpTc = lerpT > 1.0f ? 1.0f : lerpT;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2063` (if-assign; uncertain)
  `if (si < 0) si = 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2064` (if-assign; uncertain)
  `if (si >= kCutoffStripMax) si = kCutoffStripMax - 1;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2075` (if-assign; uncertain)
  `if (live > H) live = H;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2079` (ternary; uncertain)
  `const int seedFrom = prevLive > 0 ? prevLive : 0;`
- `library/include/soemdsp/additive/additive_yellow_graph.h:2113` (if-assign; uncertain)
  `if (baseRatio < 0.0f) baseRatio = 0.0f;`

### `native_modules/ping_pong_delay` (57)

- `native_modules/ping_pong_delay/ping_pong_delay.cpp:55` (maxd; uncertain)
  `double thr = maxd(0.01, saturate);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:56` (maxd; uncertain)
  `double width = maxd(1e-6, thr * 2.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:64` (if-assign; uncertain)
  `if (x > 20.0) x = 20.0;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:65` (if-assign; uncertain)
  `if (x < -20.0) x = -20.0;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:72` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:73` (maxd; likely safety guard)
  `double f = maxd(0.0, safe(freqHz));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:75` (if-assign; likely safety guard)
  `if (f > nyquist) f = nyquist;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:78` (if-assign; uncertain)
  `if (w > 80.0) w = 80.0;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:106` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:107` (maxd; likely safety guard)
  `double f = maxd(0.0, safe(freqHz));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:110` (maxd; uncertain)
  `const double g = dsp_sin(w) / maxd(1e-12, dsp_cos(w));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:142` (maxd; likely safety guard)
  `double rate = maxd(1.0, sr);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:143` (maxd; uncertain)
  `double hz = maxd(0.0, rateHz);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:148` (clamp; likely param clamp)
  `double increment = clamp(hz / rate, 0.0, 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:149` (clamp; likely param clamp)
  `double jitterInc = clamp((hz * 0.37) / rate, 0.0, 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:150` (clamp; uncertain)
  `double stepSize = clamp(increment + rational_curve01(jitterInc, -(0.99)), 0.0, 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:157` (clamp11; uncertain)
  `const double nextWalk = clamp11((*walkOut) + step);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:164` (clamp11; uncertain)
  `return clamp11(nextLpf);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:170` (clamp11; uncertain)
  `return clamp11(uni * 2.0 - 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:213` (if-assign; likely safety guard)
  `if (capacity < 2) capacity = 2;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:399` (maxd; uncertain)
  `const double effectiveNumerator = maxd(0.0, numerator);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:401` (maxd; likely safety guard)
  `return effectiveNumerator / maxd(1.0, denominator);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:415` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:416` (clamp; likely safety guard)
  `const double sat = clamp(safe(saturate), 0.01, 4.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:423` (maxd; likely safety guard)
  `const double bpm = maxd(1.0, safe(tempoBpm));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:455` (maxd; uncertain)
  `s.baseSeconds = maxd(0.0, secondsPerWholeNote * fraction * timing_mode_multiplier(mode));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:541` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:543` (maxd; likely safety guard)
  `const double driftSec = maxd(0.0, safe(s.liveLfoAmpMs)) / 1000.0;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:547` (if-assign; uncertain)
  `if (needSec < 0.05) needSec = 0.05;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:548` (if-assign; uncertain)
  `if (needSec > kMaxDelaySeconds) needSec = kMaxDelaySeconds;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:550` (if-assign; uncertain)
  `if (need < 2) need = 2;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:551` (if-assign; uncertain)
  `if (need > kMaxDelaySamples) need = kMaxDelaySamples;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:561` (if-assign; uncertain)
  `if (newCap < need) newCap = need;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:562` (if-assign; uncertain)
  `if (newCap > kMaxDelaySamples) newCap = kMaxDelaySamples;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:598` (maxd; uncertain)
  `return maxd(0.0, tempoBaseSec + offsetSec + lfoAmpSec * lfoBipolar);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:603` (maxd; likely safety guard)
  `const double rate = maxd(1.0, s.liveSampleRate);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:609` (clamp; likely safety guard)
  `const double safeMix = clamp(safe(s.liveMix), 0.0, 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:618` (clamp; likely safety guard)
  `const double vary = clamp(safe(s.liveLfoVariation), 0.0, 1.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:637` (clamp11; likely param clamp)
  `s.lastModL = clamp11(lfoL);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:638` (clamp11; likely param clamp)
  `s.lastModR = clamp11(lfoR);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:649` (clamp; likely param clamp)
  `const double delaySamplesL = clamp(delaySecL * rate, 1.0, (double)(s.bufferSize - 2));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:650` (clamp; likely param clamp)
  `const double delaySamplesR = clamp(delaySecR * rate, 1.0, (double)(s.bufferSize - 2));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:662` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:663` (if-assign; uncertain)
  `if (mode > 2) mode = 2;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:680` (if-assign; likely safety guard)
  `if (d2L > cap) d2L = cap;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:681` (if-assign; likely safety guard)
  `if (d3L > cap) d3L = cap;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:682` (if-assign; likely safety guard)
  `if (d2R > cap) d2R = cap;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:683` (if-assign; likely safety guard)
  `if (d3R > cap) d3R = cap;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:728` (clamp; uncertain)
  `s.bufferL[s.position] = (float)clamp(writeL, -8.0, 8.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:729` (clamp; uncertain)
  `s.bufferR[s.position] = (float)clamp(writeR, -8.0, 8.0);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:741` (ternary; uncertain)
  `return n < 1 ? 1 : (n > 4 ? 4 : n);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:765` (clamp; likely param clamp)
  `s.hpShelf = clamp(safe(hpfShelf), 0.0, 100.0) * 0.01;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:766` (clamp; likely param clamp)
  `s.lpShelf = clamp(safe(lpfShelf), 0.0, 100.0) * 0.01;`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:792` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:847` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:954` (maxd; likely safety guard)
  `const double rate = maxd(1.0, s.liveSampleRate);`
- `native_modules/ping_pong_delay/ping_pong_delay.cpp:963` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`

### `library/include/soemdsp/filter` (56)

- `library/include/soemdsp/filter/comb_core.h:68` (maxd; likely safety guard)
  `const double rate = soemdsp_maths::maxd(1.0, sampleRate);`
- `library/include/soemdsp/filter/comb_core.h:70` (if-assign; likely safety guard)
  `if (capacity < 64) capacity = 64;`
- `library/include/soemdsp/filter/comb_core.h:71` (if-assign; likely safety guard)
  `if (capacity > maxCapacity) capacity = maxCapacity;`
- `library/include/soemdsp/filter/comb_core.h:83` (if-assign; uncertain)
  `if (d < 1) d = 1;`
- `library/include/soemdsp/filter/comb_core.h:98` (if-assign; uncertain)
  `if (d > 0.999999) d = 0.999999;`
- `library/include/soemdsp/filter/comb_core.h:110` (if-assign; uncertain)
  `if (D < 2.0) D = 2.0;`
- `library/include/soemdsp/filter/comb_core.h:119` (maxd; likely safety guard)
  `const double D = soemdsp_maths::maxd(1.0, delaySamples);`
- `library/include/soemdsp/filter/comb_core.h:120` (maxd; uncertain)
  `const double tau = soemdsp_maths::maxd(1e-6, decaySec);`
- `library/include/soemdsp/filter/comb_core.h:128` (clamp; uncertain)
  `const double d = soemdsp_maths::clamp(damping, 0.0, 1.0);`
- `library/include/soemdsp/filter/comb_core.h:143` (maxd; likely safety guard)
  `const double rate = soemdsp_maths::maxd(1.0, sampleRate);`
- `library/include/soemdsp/filter/comb_core.h:145` (if-assign; uncertain)
  `if (f0 < minHz) f0 = minHz;`
- `library/include/soemdsp/filter/comb_core.h:148` (if-assign; uncertain)
  `if (delaySamples < 2.0) delaySamples = 2.0;`
- `library/include/soemdsp/filter/comb_core.h:159` (if-assign; uncertain)
  `if (fc < 0.0) fc = 0.0;`
- `library/include/soemdsp/filter/comb_core.h:181` (ternary; uncertain)
  `const double D = delaySamples > 1.0 ? delaySamples : 1.0;`
- `library/include/soemdsp/filter/comb_core.h:184` (if-assign; likely safety guard)
  `if (N < 1) N = 1;`
- `library/include/soemdsp/filter/comb_core.h:196` (if-assign; uncertain)
  `if (fr < 0.0) fr = 0.0;`
- `library/include/soemdsp/filter/matched_bell.h:106` (ternary; uncertain)
  `const double e = dsp_ln(r > 1.0e-30 ? r : 1.0e-30);`
- `library/include/soemdsp/filter/scientific_iir.h:91` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `library/include/soemdsp/filter/scientific_iir.h:93` (if-assign; uncertain)
  `if (y < 1.0) y = 1.0;`
- `library/include/soemdsp/filter/scientific_iir.h:107` (ternary; uncertain)
  `double f = f0 < 0.0 ? 0.0 : f0;`
- `library/include/soemdsp/filter/scientific_iir.h:109` (if-assign; uncertain)
  `if (f < 1e-9) f = 1e-9;`
- `library/include/soemdsp/filter/scientific_iir.h:110` (ternary; uncertain)
  `double q = Q < 0.05 ? 0.05 : (Q > 100.0 ? 100.0 : Q);`
- `library/include/soemdsp/filter/scientific_iir.h:152` (if-assign; uncertain)
  `if (s < 1e-9) s = 1e-9;`
- `library/include/soemdsp/filter/scientific_iir.h:158` (ternary; uncertain)
  `const double r = rippleDb < 0.01 ? 0.01 : rippleDb;`
- `library/include/soemdsp/filter/scientific_iir.h:161` (if-assign; uncertain)
  `if (e2 < 1e-12) e2 = 1e-12;`
- `library/include/soemdsp/filter/scientific_iir.h:170` (ternary; uncertain)
  `return q4[i < 0 ? 0 : (i > 1 ? 1 : i)];`
- `library/include/soemdsp/filter/scientific_iir.h:174` (ternary; uncertain)
  `return q6[i < 0 ? 0 : (i > 2 ? 2 : i)];`
- `library/include/soemdsp/filter/scientific_iir.h:177` (ternary; uncertain)
  `return q8[i < 0 ? 0 : (i > 3 ? 3 : i)];`
- `library/include/soemdsp/filter/scientific_iir.h:184` (ternary; uncertain)
  `const double boost = 1.0 + 0.35 * (rippleDb < 0.1 ? 0.1 : rippleDb);`
- `library/include/soemdsp/filter/scientific_iir.h:191` (if-assign; uncertain)
  `if (o < 2) o = 2;`
- `library/include/soemdsp/filter/scientific_iir.h:192` (if-assign; uncertain)
  `if (o > 8) o = 8;`
- `library/include/soemdsp/filter/scientific_iir.h:220` (ternary; uncertain)
  `const double bw = bandwidthOct < 0.05 ? 0.05 : bandwidthOct;`
- `library/include/soemdsp/filter/scientific_iir.h:223` (if-assign; uncertain)
  `if (bandQ < 0.2) bandQ = 0.2;`
- `library/include/soemdsp/filter/scientific_iir.h:224` (if-assign; uncertain)
  `if (bandQ > 50.0) bandQ = 50.0;`
- `library/include/soemdsp/filter/scientific_iir.h:265` (ternary; uncertain)
  `const double f = freqHz < 1e-6 ? 1e-6 : freqHz;`
- `library/include/soemdsp/filter/scientific_iir.h:267` (if-assign; uncertain)
  `if (w > 2.8) w = 2.8;`
- `library/include/soemdsp/filter/scientific_iir.h:285` (if-assign; uncertain)
  `if (half < 2) half = 2;`
- `library/include/soemdsp/filter/softpop_band.h:62` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `library/include/soemdsp/filter/softpop_band.h:100` (ternary; uncertain)
  `const double f = fc < lo ? lo : (fc > hi ? hi : fc);`
- `library/include/soemdsp/filter/softpop_band.h:108` (if-assign; uncertain)
  `if (color < 0) color = 0;`
- `library/include/soemdsp/filter/softpop_band.h:109` (if-assign; uncertain)
  `if (color >= kSoftpopColorCount) color = kSoftpopColorCount - 1;`
- `library/include/soemdsp/filter/spectral_tilt.h:78` (if-assign; uncertain)
  `if (w < 1.0e-12) w = 1.0e-12;`
- `library/include/soemdsp/filter/spectral_tilt.h:79` (if-assign; uncertain)
  `if (w > 1.5) w = 1.5;`
- `library/include/soemdsp/filter/spectral_tilt.h:117` (if-assign; uncertain)
  `if (f0 < 1.0) f0 = 1.0;`
- `library/include/soemdsp/filter/spectral_tilt.h:160` (if-assign; uncertain)
  `if (f0 < 1.0) f0 = 1.0;`
- `library/include/soemdsp/filter/spectral_tilt.h:219` (if-assign; uncertain)
  `if (hz > maxHz) hz = maxHz;`
- `library/include/soemdsp/filter/spectral_tilt.h:221` (if-assign; uncertain)
  `if (slopeDbOct > 12.0) slopeDbOct = 12.0;`
- `library/include/soemdsp/filter/spectral_tilt.h:222` (if-assign; uncertain)
  `if (slopeDbOct < -24.0) slopeDbOct = -24.0;`
- `library/include/soemdsp/filter/spectral_tilt.h:230` (ternary; uncertain)
  `const double lk = dsp_ln(st->smoothHz > 1.0e-12 ? st->smoothHz : 1.0e-12);`
- `library/include/soemdsp/filter/spectral_tilt.h:238` (ternary; uncertain)
  `fLo = st->smoothHz < 1.0 ? 1.0 : st->smoothHz;`
- `library/include/soemdsp/filter/spectral_tilt.h:254` (if-assign; uncertain)
  `if (nInt < 0) nInt = 0;`
- `library/include/soemdsp/filter/spectral_tilt.h:288` (if-assign; uncertain)
  `if (pivot < fLo) pivot = fLo;`
- `library/include/soemdsp/filter/spectral_tilt.h:306` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `library/include/soemdsp/filter/spectral_tilt.h:307` (if-assign; uncertain)
  `if (mode > 3) mode = 3;`
- `library/include/soemdsp/filter/spectral_tilt.h:311` (if-assign; uncertain)
  `if (period < 1) period = 1;`
- `library/include/soemdsp/filter/tpt_svf.h:48` (ternary; uncertain)
  `const double safeR = r > 1e-9 ? r : 1e-9;`

### `library/include/soemdsp/math` (53)

- `library/include/soemdsp/math/analog_filter_trig.h:240` (if-assign; uncertain)
  `if (expBits < 1) expBits = 1;`
- `library/include/soemdsp/math/analog_filter_trig.h:241` (if-assign; uncertain)
  `if (expBits > 2046) expBits = 2046;`
- `library/include/soemdsp/math/analog_filter_trig.h:249` (ternary; uncertain)
  `double clamped = x < -40.0 ? -40.0 : (x > 40.0 ? 40.0 : x);`
- `library/include/soemdsp/math/exp_log.h:81` (clamp; uncertain)
  `return clamp(skew, -kExpLogCurveLimit, kExpLogCurveLimit);`
- `library/include/soemdsp/math/exp_log.h:113` (clamp; uncertain)
  `const double t = clamp(t01, 0.0, 1.0);`
- `library/include/soemdsp/math/exp_log.h:114` (clamp; likely param clamp)
  `const double s = clamp(skew, -0.99, 0.99);`
- `library/include/soemdsp/math/exp_log.h:117` (maxd; uncertain)
  `const double a = 2.0 * soemdsp_maths::dsp_ln(maxd(1.0e-12, (1.0 - c) / maxd(1.0e-12, c)))`
- `library/include/soemdsp/math/indexed_noise.h:50` (if-return; uncertain)
  `if (bits <= 0) return 0;`
- `library/include/soemdsp/math/interpolation.h:97` (clamp01; uncertain)
  `const double x = clamp01(t) * (double)kGaussianPhases;`
- `library/include/soemdsp/math/interpolation.h:99` (if-assign; uncertain)
  `if (p >= kGaussianPhases) p = kGaussianPhases - 1;`
- `library/include/soemdsp/math/noise_colors.h:51` (clamp; likely param clamp)
  `const double t = clamp(shape, 0.0, 1.0);`
- `library/include/soemdsp/math/noise_colors.h:74` (ternary; uncertain)
  `const double dev = deviation < 0.001 ? 0.001 : deviation;`
- `library/include/soemdsp/math/noise_colors.h:75` (clamp11; uncertain)
  `chan.brown = clamp11(chan.brown + white * dev * 0.05);`
- `library/include/soemdsp/math/noise.h:35` (ternary; uncertain)
  `const int n = octaves < 1 ? 1 : (octaves > 8 ? 8 : octaves);`
- `library/include/soemdsp/math/noise.h:36` (clamp; uncertain)
  `const double pers = clamp(persistence, 0.0, 0.999);`
- `library/include/soemdsp/math/noise.h:37` (maxd; uncertain)
  `const double sc = maxd(0.01, scale);`
- `library/include/soemdsp/math/pan.h:12` (clamp11; likely safety guard)
  `const double p = clamp11(soemdsp::debug::safe(pan));`
- `library/include/soemdsp/math/phasor.h:30` (if-assign; uncertain)
  `if (f < 0.0) f = 0.0;`
- `library/include/soemdsp/math/phasor.h:32` (if-assign; likely safety guard)
  `if (f > nyq) f = nyq;`
- `library/include/soemdsp/math/robin_dither.h:64` (if-assign; uncertain)
  `if (c > 1.0e9) c = 1.0e9;`
- `library/include/soemdsp/math/scalar_helpers.h:16` (clamp, ternary; likely safety guard)
  `static inline double clamp(double x, double lo, double hi) { return x < lo ? lo : (x > hi ? hi : x); }`
- `library/include/soemdsp/math/scalar_helpers.h:17` (clamp01, clamp; likely safety guard)
  `static inline double clamp01(double x) { return clamp(x, 0.0, 1.0); }`
- `library/include/soemdsp/math/scalar_helpers.h:18` (clamp11, clamp; likely safety guard)
  `static inline double clamp11(double x) { return clamp(x, -1.0, 1.0); }`
- `library/include/soemdsp/math/scalar_helpers.h:19` (clamp_int, ternary; likely safety guard)
  `static inline int clamp_int(int x, int lo, int hi) { return x < lo ? lo : (x > hi ? hi : x); }`
- `library/include/soemdsp/math/scalar_helpers.h:55` (clamp_planck_range; likely safety guard)
  `static inline double clamp_planck_range(double x) {`
- `library/include/soemdsp/math/scalar_helpers.h:58` (if-return; uncertain)
  `if (x > hi) return hi;`
- `library/include/soemdsp/math/scalar_helpers.h:147` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `library/include/soemdsp/math/scalar_helpers.h:148` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `library/include/soemdsp/math/scalar_helpers.h:150` (if-assign; uncertain)
  `if (w < e) w = e;`
- `library/include/soemdsp/math/scalar_helpers.h:246` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `library/include/soemdsp/math/segment_curves.h:31` (if-assign; uncertain)
  `if (s < 0) s = 0;`
- `library/include/soemdsp/math/segment_curves.h:32` (if-assign; uncertain)
  `if (s > kSegmentHold) s = kSegmentHold;`
- `library/include/soemdsp/math/segment_curves.h:40` (clamp11; likely safety guard)
  `const double c = clamp11(soemdsp::debug::safe(contour));`
- `library/include/soemdsp/math/segment_curves.h:41` (clamp11; likely safety guard)
  `const double o = clamp11(soemdsp::debug::safe(offset));`
- `library/include/soemdsp/math/segment_curves.h:42` (clamp11; uncertain)
  `if (o >= 0.0) return clamp11(c + o * (1.0 - c));`
- `library/include/soemdsp/math/segment_curves.h:43` (clamp11; uncertain)
  `return clamp11(c + o * (c + 1.0));`
- `library/include/soemdsp/math/segment_curves.h:47` (clamp11; likely safety guard)
  `const double c = clamp11(soemdsp::debug::safe(contour));`
- `library/include/soemdsp/math/segment_curves.h:49` (if-return; uncertain)
  `if (c > softMax) return softMax;`
- `library/include/soemdsp/math/segment_curves.h:55` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:56` (if-return; uncertain)
  `if (p <= 0.0) return 0.0;`
- `library/include/soemdsp/math/segment_curves.h:57` (if-return; uncertain)
  `if (p >= 1.0) return 1.0;`
- `library/include/soemdsp/math/segment_curves.h:58` (clamp11; likely safety guard)
  `const double c = clamp11(soemdsp::debug::safe(contour));`
- `library/include/soemdsp/math/segment_curves.h:66` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:81` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:96` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:101` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:114` (clamp01; uncertain)
  `p = clamp01(p);`
- `library/include/soemdsp/math/segment_curves.h:115` (clamp11; likely safety guard)
  `const double c = clamp11(soemdsp::debug::safe(contour));`
- `library/include/soemdsp/math/two_point_curves.h:21` (clamp01; uncertain)
  `return clamp01(t);`
- `library/include/soemdsp/math/two_point_curves.h:25` (clamp01; uncertain)
  `const double x = clamp01(t);`
- `library/include/soemdsp/math/two_point_curves.h:30` (clamp01; uncertain)
  `const double x = clamp01(t);`
- `library/include/soemdsp/math/two_point_curves.h:35` (clamp01; uncertain)
  `const double x = clamp01(t);`
- `library/include/soemdsp/math/two_point_curves.h:40` (clamp01; uncertain)
  `const double x = clamp01(t);`

### `native_modules/soem_reverb` (53)

- `native_modules/soem_reverb/soem_reverb.cpp:82` (maxd; uncertain)
  `double thr = maxd(0.01, saturate);`
- `native_modules/soem_reverb/soem_reverb.cpp:83` (maxd; uncertain)
  `double width = maxd(1e-6, thr * 2.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:92` (if-assign; uncertain)
  `if (x > 20.0) x = 20.0;`
- `native_modules/soem_reverb/soem_reverb.cpp:93` (if-assign; uncertain)
  `if (x < -20.0) x = -20.0;`
- `native_modules/soem_reverb/soem_reverb.cpp:103` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `native_modules/soem_reverb/soem_reverb.cpp:104` (maxd; likely safety guard)
  `double f = maxd(0.0, safe(freqHz));`
- `native_modules/soem_reverb/soem_reverb.cpp:106` (if-assign; likely safety guard)
  `if (f > nyquist) f = nyquist;`
- `native_modules/soem_reverb/soem_reverb.cpp:134` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `native_modules/soem_reverb/soem_reverb.cpp:135` (maxd; likely safety guard)
  `double f = maxd(0.0, safe(freq));`
- `native_modules/soem_reverb/soem_reverb.cpp:137` (if-assign; likely safety guard)
  `if (f > nyquist) f = nyquist;`
- `native_modules/soem_reverb/soem_reverb.cpp:139` (if-assign; uncertain)
  `if (f < 1e-9) f = 1e-9;`
- `native_modules/soem_reverb/soem_reverb.cpp:144` (maxd; likely safety guard)
  `double w0 = kTwoPi * biquad_safe_freq(freq, sr) / maxd(1.0, sr);`
- `native_modules/soem_reverb/soem_reverb.cpp:147` (maxd; uncertain)
  `double alpha = sinw / (2.0 * maxd(0.05, q));`
- `native_modules/soem_reverb/soem_reverb.cpp:160` (maxd; likely safety guard)
  `double w0 = kTwoPi * biquad_safe_freq(freq, sr) / maxd(1.0, sr);`
- `native_modules/soem_reverb/soem_reverb.cpp:163` (maxd; uncertain)
  `double alpha = sinw / (2.0 * maxd(0.05, q));`
- `native_modules/soem_reverb/soem_reverb.cpp:189` (ternary; uncertain)
  `int n = nStages > 5 ? 5 : nStages;`
- `native_modules/soem_reverb/soem_reverb.cpp:200` (maxd; likely safety guard)
  `increment = 1.0 / maxd(1.0, sr); // 1 second`
- `native_modules/soem_reverb/soem_reverb.cpp:275` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/soem_reverb/soem_reverb.cpp:277` (clamp; likely param clamp)
  `const double increment = clamp(walkFreqHz / rate, 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:278` (clamp; likely param clamp)
  `const double jitterInc = clamp(walkJitterHz / rate, 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:280` (clamp; uncertain)
  `const double stepSize = clamp(increment + rational_curve01(jitterInc, 0.99), 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:287` (clamp11; uncertain)
  `walkOut = clamp11(walkOut + step);`
- `native_modules/soem_reverb/soem_reverb.cpp:289` (maxd; uncertain)
  `const double w = mind(kTwoPi / rate, kTauOver44100) * maxd(0.0, walkFreqHz);`
- `native_modules/soem_reverb/soem_reverb.cpp:298` (clamp; uncertain)
  `const double ampMap = clamp(lfoAmp * 2.0, 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:377` (maxd; likely safety guard)
  `releaseSlew = 1.0 / (maxd(1.0, seconds * sr) + 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:457` (clamp; uncertain)
  `fNorm = clamp(fNorm, 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:460` (clamp; likely param clamp)
  `double vary01 = clamp(s.lfoVariation / 10.0, 0.0, 1.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:465` (maxd; likely safety guard)
  `d.lfoInc = freqHz / maxd(1.0, s.sampleRate);`
- `native_modules/soem_reverb/soem_reverb.cpp:471` (maxd; likely safety guard)
  `double baseInc = f / maxd(1.0, s.sampleRate);`
- `native_modules/soem_reverb/soem_reverb.cpp:496` (clamp; uncertain)
  `samples = clamp(samples, 1.0, maxS);`
- `native_modules/soem_reverb/soem_reverb.cpp:504` (clamp; uncertain)
  `samples = clamp(samples, 1.0, (double)(s.echoL.bufferSize - 1));`
- `native_modules/soem_reverb/soem_reverb.cpp:518` (mind; uncertain)
  `double rfL = f + (rndU(s) * 2.0 - 1.0) * f * mind(1.0, s.lfoVariation / 10.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:519` (mind; uncertain)
  `double rfR = f + (rndU(s) * 2.0 - 1.0) * f * mind(1.0, s.lfoVariation / 10.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:520` (if-assign; uncertain)
  `if (rfL < 0.01) rfL = 0.01;`
- `native_modules/soem_reverb/soem_reverb.cpp:521` (if-assign; uncertain)
  `if (rfR < 0.01) rfR = 0.01;`
- `native_modules/soem_reverb/soem_reverb.cpp:534` (maxd; uncertain)
  `double thr = maxd(1e-9, s.saturate);`
- `native_modules/soem_reverb/soem_reverb.cpp:535` (ternary; uncertain)
  `s.feedbackCompensation = thr >= 1.0 ? 1.0 : thr;`
- `native_modules/soem_reverb/soem_reverb.cpp:594` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/soem_reverb/soem_reverb.cpp:595` (if-assign; uncertain)
  `if (mode > 2) mode = 2;`
- `native_modules/soem_reverb/soem_reverb.cpp:686` (if-assign; likely safety guard)
  `if (n < 2) n = 2;`
- `native_modules/soem_reverb/soem_reverb.cpp:687` (if-assign; likely safety guard)
  `if (n > kMaxDelaySamples) n = kMaxDelaySamples;`
- `native_modules/soem_reverb/soem_reverb.cpp:847` (if-assign; uncertain)
  `if (nd < 0) nd = 0;`
- `native_modules/soem_reverb/soem_reverb.cpp:848` (if-assign; uncertain)
  `if (nd > kMaxDelays) nd = kMaxDelays;`
- `native_modules/soem_reverb/soem_reverb.cpp:856` (if-assign; uncertain)
  `if (nextStyle < 0) nextStyle = 0;`
- `native_modules/soem_reverb/soem_reverb.cpp:857` (if-assign; uncertain)
  `if (nextStyle > 2) nextStyle = 2;`
- `native_modules/soem_reverb/soem_reverb.cpp:859` (maxd; likely safety guard)
  `const double nextSaturate = maxd(0.01, safe(saturate));`
- `native_modules/soem_reverb/soem_reverb.cpp:861` (maxd; likely safety guard)
  `const double nextLpfFrequency = maxd(0.0, safe(lpfFrequency));`
- `native_modules/soem_reverb/soem_reverb.cpp:862` (maxd; likely safety guard)
  `const double nextHpfFrequency = maxd(0.0, safe(hpfFrequency));`
- `native_modules/soem_reverb/soem_reverb.cpp:863` (maxd; likely safety guard)
  `const double nextBandFrequency = maxd(0.0, safe(bandFrequency));`
- `native_modules/soem_reverb/soem_reverb.cpp:865` (maxd; likely safety guard)
  `const double nextBandQ = maxd(0.05, safe(bandQ));`
- `native_modules/soem_reverb/soem_reverb.cpp:866` (clamp; uncertain)
  `const int nextLpfStages = (int)clamp(dsp_floor(lpfStages + 0.5), 0.0, 5.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:867` (clamp; uncertain)
  `const int nextBandStages = (int)clamp(dsp_floor(bandStages + 0.5), 0.0, 5.0);`
- `native_modules/soem_reverb/soem_reverb.cpp:869` (maxd; likely safety guard)
  `const double nextDuckRelease = maxd(0.001, safe(duckRelease));`

### `native_modules/flower_child_filter` (51)

- `native_modules/flower_child_filter/flower_child_filter.cpp:71` (clamp; uncertain)
  `double w = clamp(kTwoPi * cutoffHz / sampleRate, 1e-9, kPi * 0.98);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:145` (if-assign; uncertain)
  `if (sqrtVal < 1e-12) sqrtVal = 1e-12;`
- `native_modules/flower_child_filter/flower_child_filter.cpp:170` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:244` (ternary; likely param clamp)
  `seed_mix(seed_param_u32(seed), kSeedNoise, (unsigned int)(lane < 0 ? 0 : lane))`
- `native_modules/flower_child_filter/flower_child_filter.cpp:261` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:262` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:263` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:295` (clamp; uncertain)
  `double in = s.rev3Feedback + clamp(-1.0 * input, -clipLevel, clipLevel);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:317` (ternary; uncertain)
  `const double normalizedFreqInUse3 = map01(freqNorm < maxNormFreq3 ? freqNorm : maxNormFreq3, 3.0, 161.0);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:329` (ternary; uncertain)
  `const double cappedTarget = reso < cap ? reso : cap;`
- `native_modules/flower_child_filter/flower_child_filter.cpp:333` (clamp11; uncertain)
  `double inputSignal = clamp11(-input) * 0.036;`
- `native_modules/flower_child_filter/flower_child_filter.cpp:360` (ternary; uncertain)
  `const double normalizedFreqInUse = map01(freqNorm < maxNormFreq ? freqNorm : maxNormFreq, 3.0, 161.0);`
- `native_modules/flower_child_filter/flower_child_filter.cpp:386` (ternary; uncertain)
  `const double cappedTarget = reso < cap ? reso : cap;`
- `native_modules/flower_child_filter/flower_child_filter.cpp:399` (clamp; uncertain)
  `double inputSignal = clamp(-input, -clampLimit, clampLimit);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:546` (clamp; uncertain)
  `double inputSignal = clamp(inputAmplitude * -in, -1.0, +1.0);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:583` (min; uncertain)
  `double normalizedFreqInUse = jmap(std::min((double)frequency, maxNormFreq), 3.0, 161.0);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:602` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.649123));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:607` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.818713));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:612` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.807018));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:672` (min; uncertain)
  `double normalizedFreqInUse = jmap<double>(std::min((double)frequency, maxNormFreq), 3.0, 161.0);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:700` (clamp; uncertain)
  `double inputSignal = clamp(inputAmplitude * -in, -1.0, +1.0) * 0.036;`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:773` (clamp; uncertain)
  `double inputSignal = clamp(inputAmplitude * -in, -1.198, +1.198);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:817` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.602339));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:822` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.654971));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:827` (min; uncertain)
  `resVsFreqGraph.moveNode(2, 1.000, std::min(resoToUse, 0.760234));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:959` (clamp; uncertain)
  `double inputSignal = clamp(in * inputAmplitude, -2.0, +2.0);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:999` (min; uncertain)
  `frequency = elan::pitchToFreq(std::min(jmap(normalizedFrequency, -0.38, 137.0), maxPitch));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1008` (min; uncertain)
  `resVfreqGraph.moveNode(2, 1.0, std::min(resonance, 0.2));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1019` (min; uncertain)
  `fbFilter.setGain(dbToAmp(std::min(chaosAmount, chaosMax) * 14.9));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1153` (clamp; likely param clamp)
  `double inputSignal = clamp(inputAmplitude * 4.0 * in, -7.0, +7.0); // 2.6615 was the original input clamp level`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1203` (min; uncertain)
  `frequency = elan::pitchToFreq(std::min(jmap(frequencyNormalized, -156.0, 96.0), maxPitch));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1267` (clamp; likely param clamp)
  `filter.setCutoff(clamp(elan::pitchToFreq(jmap(frequency, -12.0, +135.0)), 0.0, 0.5 * sampleRate));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1396` (clamp; likely param clamp)
  `hpFilter.setCutoff(clamp(elan::pitchToFreq(jmap(frequency, -12.0, +135.0)), 0.0, 0.5 * sampleRate));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1488` (clamp; likely param clamp)
  `filter.setCutoff(clamp(elan::pitchToFreq(jmap(frequency, -12.0, +135.0)), 0.0, 0.5 * sampleRate));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1568` (clamp; likely param clamp)
  `filter.setCutoff(clamp(frequency, 0.0, 0.5 * sampleRate));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1731` (clamp; likely param clamp)
  `phasor1.setFrequency(clamp(freq, -sampleRate*0.5, +sampleRate*0.5));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1753` (clamp; likely param clamp)
  `phasor2.setFrequency(clamp(freq, -sampleRate*0.5, +sampleRate*0.5));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1794` (min; uncertain)
  `freqNormInUse = std::min(frequencyNormalized, maxFreqNorm);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1849` (min; uncertain)
  `frequencyNormalized = std::min(frequencyNormalized, 0.79);`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1897` (clamp; likely param clamp)
  `phasor1.setFrequency(clamp(freq, -sampleRate*0.5, +sampleRate*0.5));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1920` (clamp; likely param clamp)
  `phasor2.setFrequency(clamp(freq, -sampleRate*0.5, +sampleRate*0.5));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1953` (min; uncertain)
  `chaosVsFreqGraph.moveNode(2, 1.000, std::min(chaosAmount, 0.362573));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1958` (min; uncertain)
  `chaosVsFreqGraph.moveNode(2, 1.000, std::min(chaosAmount, 0.362573));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1963` (min; uncertain)
  `chaosVsFreqGraph.moveNode(2, 1.000, std::min(chaosAmount, 0.409357));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1968` (min; uncertain)
  `chaosVsFreqGraph.moveNode(2, 1.000, std::min(chaosAmount, 0.28655));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:1973` (min; uncertain)
  `chaosVsFreqGraph.moveNode(2, 1.000, std::min(chaosAmount, 0.362573));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:2133` (min; uncertain)
  `resVsFreqGraph.moveNode(3, 1.000, std::min(resonance, 0.432749));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:2138` (min; uncertain)
  `resVsFreqGraph.moveNode(3, 1.000, std::min(resonance, 0.502924));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:2143` (min; uncertain)
  `resVsFreqGraph.moveNode(3, 1.000, std::min(resonance, 0.561404));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:2148` (min; uncertain)
  `resVsFreqGraph.moveNode(3, 1.000, std::min(resonance, 0.54386));`
- `native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h:2151` (max; uncertain)
  `mod21 = std::max(mod21Graph.getValue(resVsFreqGraph(frequencyNormalized)), -1.53);`

### `native_modules/robin_supersaw` (48)

- `native_modules/robin_supersaw/robin_supersaw.cpp:50` (ternary; uncertain)
  `return __builtin_sqrt(value < 0.0 ? 0.0 : value);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:119` (ternary; uncertain)
  `v.phaseSlope = 1.0 / (maxCount < 1.0 ? 1.0 : maxCount);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:168` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:169` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:182` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:183` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:205` (if-return; uncertain)
  `if (w >= 1.0) return 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:261` (if-assign; likely param clamp)
  `if (wave < 0) wave = 0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:262` (if-assign; likely param clamp)
  `if (wave >= kWaveCount) wave = kWaveCount - 1;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:272` (if-assign; uncertain)
  `if (f < 1.0) f = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:274` (if-assign; uncertain)
  `if (f > ceil) f = ceil;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:284` (ternary; uncertain)
  `voice.phaseSlope = 1.0 / (maxCount < 1.0 ? 1.0 : maxCount);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:310` (maxd; uncertain)
  `double tMin = maxd(0.0, portaMinSec);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:311` (maxd; uncertain)
  `double tMax = maxd(0.0, portaMaxSec);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:312` (if-assign; uncertain)
  `if (tMax < tMin) tMax = tMin;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:353` (ternary; likely param clamp)
  `double freq = walkLpfHz > 0.0 ? walkLpfHz : 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:355` (if-assign; likely safety guard)
  `if (freq > nyq) freq = nyq;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:357` (ternary; uncertain)
  `const double jitter = jitterHz > 0.0 ? jitterHz : 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:361` (ternary; uncertain)
  `const double jitterInc = jitterIncRaw < 0.0 ? 0.0 : (jitterIncRaw > 1.0 ? 1.0 : jitterIncRaw);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:364` (if-assign; uncertain)
  `if (stepUnit < 0.0) stepUnit = 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:365` (if-assign; uncertain)
  `if (stepUnit > 1.0) stepUnit = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:374` (if-assign; uncertain)
  `if (j.out > depth) j.out = depth;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:380` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:382` (if-assign; uncertain)
  `if (a1 > 1.0) a1 = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:383` (if-assign; uncertain)
  `if (a1 < 0.0) a1 = 0.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:387` (if-assign; uncertain)
  `if (j.lpfOut > depth) j.lpfOut = depth;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:396` (clamp; likely safety guard)
  `const double s = clamp(safe(style), 0.0, 1.0);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:413` (maxd; uncertain)
  `double tMin = maxd(0.0, portaMinSec);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:414` (maxd; uncertain)
  `double tMax = maxd(0.0, portaMaxSec);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:433` (clamp; uncertain)
  `const double u = clamp(voice.portaUnit, 0.0, 1.0);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:454` (if-assign; uncertain)
  `if (voice.portaCoeff > 1.0) voice.portaCoeff = 1.0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:672` (if-assign; uncertain)
  `if (algo < 0) algo = 0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:673` (if-assign; uncertain)
  `if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:675` (maxd; uncertain)
  `const double half = 0.5 * maxd(0.0, spreadCents);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:886` (ternary; uncertain)
  `*voiceCount = full < 1 ? 1 : full;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1100` (maxd; likely safety guard)
  `const double spreadCents = maxd(0.0, safe(detuneCents));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1103` (maxd; likely safety guard)
  `const double portaMin = maxd(0.0, safe(portaTimeMin));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1104` (maxd; likely safety guard)
  `const double portaMax = maxd(0.0, safe(portaTimeMax));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1105` (clamp; likely safety guard)
  `const double portaStyle = clamp(safe(portamentoStyle), 0.0, 1.0);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1107` (maxd; likely safety guard)
  `const double jitSpeed = maxd(0.0, safe(jitterSpeed));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1108` (maxd; likely safety guard)
  `const double jitDepth = maxd(0.0, safe(jitterDepth));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1109` (maxd; likely safety guard)
  `const double jitFilter = maxd(0.0, safe(jitterFilter));`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1116` (if-assign; likely safety guard)
  `if (hzCeil > nyquist) hzCeil = nyquist;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1124` (if-assign; uncertain)
  `if (algo < 0) algo = 0;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1125` (if-assign; uncertain)
  `if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1157` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1179` (clamp; uncertain)
  `const double outLeft = clamp(left, -1.5, 1.5) * safeLevel;`
- `native_modules/robin_supersaw/robin_supersaw.cpp:1180` (clamp; uncertain)
  `const double outRight = clamp(right, -1.5, 1.5) * safeLevel;`

### `native_modules/dsf_oscillator` (46)

- `native_modules/dsf_oscillator/dsf_oscillator.cpp:81` (if-assign; uncertain)
  `if (q > 3) q = 3;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:99` (if-assign; likely safety guard)
  `if (n < 1.0) n = 1.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:100` (if-assign; likely safety guard)
  `if (n > kMaxPartials) n = kMaxPartials;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:118` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:138` (if-assign; likely safety guard)
  `if (n < 0.0) n = 0.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:139` (if-assign; likely safety guard)
  `if (n > kMaxPartials) n = kMaxPartials;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:145` (if-assign; uncertain)
  `if (a < 0.0) a = 0.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:209` (if-assign; likely safety guard)
  `if (n > kMaxPartials) n = kMaxPartials;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:246` (if-assign; uncertain)
  `if (den2 < 0.0) den2 = 0.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:304` (clamp; likely param clamp)
  `const double w = clamp(width, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:305` (clamp; uncertain)
  `const double sym = clamp(symmetry, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:306` (clamp; likely param clamp)
  `const double oe = clamp(oddEven, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:343` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:468` (if-assign; likely safety guard)
  `if (n > kDsfInitTerms) n = kDsfInitTerms;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:492` (if-assign; likely safety guard)
  `if (n > kDsfInitTerms) n = kDsfInitTerms;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:546` (ternary; uncertain)
  `const double f = cosR * gibbs * dsfAtan2(a * sn, 1.0 - a * cs) - sinR * 0.5 * dsp_ln(q > 1.0e-300 ? q : 1.0e-300);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:564` (ternary; uncertain)
  `const double cap = 1.0 - 0.5615 / (n > 1.0 ? n : 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:565` (if-assign; likely safety guard)
  `if (aEff > cap) aEff = cap;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:628` (clamp; likely param clamp)
  `const double w = clamp(width, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:629` (clamp; uncertain)
  `const double sym = clamp(symmetry, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:630` (clamp; likely param clamp)
  `const double oe = clamp(oddEven, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:663` (clamp; likely param clamp)
  `const double oe = clamp(oddEven, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:716` (if-assign; uncertain)
  `if (nf < 1.0) nf = 1.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:717` (if-assign; uncertain)
  `if (nf > kMaxPartials) nf = kMaxPartials;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:723` (if-assign; likely safety guard)
  `if (cap < 1.0) cap = 1.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:724` (if-assign; likely safety guard)
  `if (cap > kMaxPartials) cap = kMaxPartials;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:725` (if-assign; likely safety guard)
  `if (nf > cap) nf = cap;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:728` (if-assign; uncertain)
  `if (nLo < 1.0) nLo = 1.0;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:736` (clamp; uncertain)
  `double a = 1.0 + clamp(slice, 0.0, 1.0) * (n - 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:738` (if-assign; uncertain)
  `if (start < 1) start = 1;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:740` (ternary, if-assign; uncertain)
  `if (start > nI) start = nI < 1 ? 1 : nI;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:814` (ternary; uncertain)
  `const double safeAbsFrequency = absFrequency > 1.0e-6 ? absFrequency : 1.0e-6;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:815` (clamp; uncertain)
  `const double dt = clamp(frequencyHz / safeSampleRate, -0.5, 0.5);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:890` (clamp; uncertain)
  `const double pwNow = clamp(pulseWidth, 0.01, 0.99);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:919` (clamp; likely param clamp)
  `const double b = clamp(blend, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:922` (clamp; uncertain)
  `const double pw = clamp(pulseWidth, 0.01, 0.99);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:979` (clamp; likely param clamp)
  `s.out = clamp(sample, -1.5, 1.5) * level;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:1001` (ternary; uncertain)
  `const double safeAbsFrequency = absFrequency > 1.0e-6 ? absFrequency : 1.0e-6;`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:1002` (clamp; uncertain)
  `const double dt = clamp(frequencyHz / safeSampleRate, -0.5, 0.5);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:1009` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:1015` (clamp; likely param clamp)
  `const double oe = clamp(oddEven, 0.0, 1.0);`
- `native_modules/dsf_oscillator/dsf_oscillator.cpp:1109` (clamp; likely param clamp)
  `s.out = clamp(sample, -1.5, 1.5) * level;`
- `native_modules/dsf_oscillator/originalcode/Compositional DSF.cxx:130` (max; uncertain)
  `double h = max(inputParameters[2],.3); // height h`
- `native_modules/dsf_oscillator/originalcode/Compositional DSF.cxx:131` (max; uncertain)
  `double l = max(inputParameters[3],.3); // height l`
- `native_modules/dsf_oscillator/originalcode/Elan Square to Sine.cxx:140` (if-assign; likely safety guard)
  `if (n < 1.0) n = 1.0;`
- `native_modules/dsf_oscillator/originalcode/elan/library/Oscillators/SineSaw.cxx:81` (max; uncertain)
  `n = max(floor(maxPartials), 1);`

### `native_modules/robin_sinepulse` (44)

- `native_modules/robin_sinepulse/robin_sinepulse.cpp:197` (clamp; uncertain)
  `return rational_curve01(clamp(raw, 0.0, 1.0), 0.60);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:203` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:207` (ternary; likely param clamp)
  `const double f = freq > 1.0 ? freq : 1.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:210` (if-assign; uncertain)
  `if (k < kMin) k = kMin;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:216` (ternary; uncertain)
  `const double kk = k > 0.0 ? k : 0.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:227` (clamp; uncertain)
  `const double m = clamp(waveShape, 0.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:290` (ternary; uncertain)
  `const double kk = k > 0.0 ? k : 0.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:303` (if-return; uncertain)
  `if (x < 0.5) return 0.5 * g * (F(2.0 * x - 0.5) - f0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:326` (clamp; uncertain)
  `const double ms = clamp(waveShape, 0.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:345` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:346` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:354` (if-assign; uncertain)
  `if (fadeSlots < 1) fadeSlots = 1;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:355` (if-assign; likely safety guard)
  `if (fadeSlots > kMaxVoices) fadeSlots = kMaxVoices;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:484` (ternary; likely safety guard)
  `fadeSlots = fadeSlots < 1 ? 1 : (fadeSlots > kMaxVoices ? kMaxVoices : fadeSlots);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:491` (maxd, mind; likely safety guard)
  `v.fHi = maxd(mind(safe(highFreq), nyquist), kRefFreq);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:492` (clamp; likely safety guard)
  `v.fLo = clamp(safe(lowFreq), 0.0, nyquist);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:493` (maxd; likely safety guard)
  `v.sweepTime = maxd(safe(sweepTime), kMinSweepTime);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:514` (clamp; uncertain)
  `const double ws = clamp(clean_control(waveShape), 0.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:515` (clamp; likely safety guard)
  `const double ch = clamp(safe(chirp), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:516` (clamp; likely safety guard)
  `const double sh = clamp(safe(chirpShape), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:545` (clamp; likely param clamp)
  `s.freqOut = clamp(safe(lowFreq), 0.0, 0.5 * sr);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:599` (if-assign; uncertain)
  `if (tHi < 0.05) tHi = 0.05;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:600` (if-assign; uncertain)
  `if (tHi > 2.0) tHi = 2.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:620` (if-assign; uncertain)
  `if (t < tFloor) t = tFloor;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:622` (if-assign; uncertain)
  `if (t < 0.008) t = 0.008;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:623` (if-assign; uncertain)
  `if (t > 2.0) t = 2.0;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:637` (maxd, mind; likely safety guard)
  `v.fHi = maxd(mind(safe(highFreq), nyquist), kRefFreq);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:638` (clamp; likely safety guard)
  `v.fLo = clamp(safe(lowFreq), 0.0, nyquist);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:639` (maxd; likely safety guard)
  `v.sweepTime = maxd(safe(sweepTime), kMinSweepTime);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:644` (clamp; likely safety guard)
  `const double ch = clamp(safe(chirp), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:645` (clamp; likely safety guard)
  `const double sh = clamp(safe(chirpShape), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:649` (ternary; uncertain)
  `int cols = columns < 2 ? 2 : (columns > kPreviewMaxCols ? kPreviewMaxCols : columns);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:651` (if-assign; uncertain)
  `if (nSamples < cols) nSamples = cols;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:652` (if-assign; uncertain)
  `if (nSamples > kPreviewMaxSamples) nSamples = kPreviewMaxSamples;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:660` (clamp; uncertain)
  `const double ws = clamp(clean_control(waveShape), 0.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:667` (if-assign; uncertain)
  `if (col >= cols) col = cols - 1;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:719` (maxd, mind; likely safety guard)
  `v.fHi = maxd(mind(safe(highFreq), nyquist), kRefFreq);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:720` (clamp; likely safety guard)
  `v.fLo = clamp(safe(lowFreq), 0.0, nyquist);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:721` (maxd; likely safety guard)
  `v.sweepTime = maxd(safe(sweepTime), kMinSweepTime);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:723` (clamp; likely safety guard)
  `const double ch = clamp(safe(chirp), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:724` (clamp; likely safety guard)
  `const double sh = clamp(safe(chirpShape), -1.0, 1.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:727` (maxd; likely safety guard)
  `const double amp = maxd(safe(amplitude), 0.0);`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:730` (maxd; uncertain)
  `win = dec * (dsp_ln(maxd(amp, 1.0e-6) / 1.0e-6) / kLn1000) * 1.12;`
- `native_modules/robin_sinepulse/robin_sinepulse.cpp:731` (if-assign; uncertain)
  `if (win < 0.008) win = 0.008;`

### `native_modules/spectral_notcher` (40)

- `native_modules/spectral_notcher/spectral_notcher.cpp:53` (clampd, ternary; likely safety guard)
  `inline double clampd(double v, double lo, double hi) { return !(v == v) ? lo : v < lo ? lo : v > hi ? hi : v; }`
- `native_modules/spectral_notcher/spectral_notcher.cpp:55` (clampd; uncertain)
  `inline double smooth01(double t) { t = clampd(t, 0, 1); return t * t * (3 - 2 * t); }`
- `native_modules/spectral_notcher/spectral_notcher.cpp:101` (clampd; likely param clamp)
  `const double a = clampd(s.stretch, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:106` (clampd; likely param clamp)
  `case 2: return clampd(s.baseHz, 1, 20000) * dsp_exp2(q / clampd(s.perOctave, 0.25, 48));`
- `native_modules/spectral_notcher/spectral_notcher.cpp:112` (clampd; likely param clamp)
  `const double count = clampd(s.count, 1, kMaxNotches);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:116` (clampd; likely param clamp)
  `const double gamma = dsp_exp2(1.5 * clampd(s.spreadCurve, -1, 1));`
- `native_modules/spectral_notcher/spectral_notcher.cpp:117` (clampd; likely param clamp)
  `const double stereo = (ch == 0 ? 0.5 : -0.5) * clampd(s.stereo, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:118` (clampd; likely param clamp)
  `const double spread = clampd(s.spread, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:120` (clampd; likely param clamp)
  `const double width = clampd(s.width, 0.25, 256), depth0 = clampd(s.depth + envAmount, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:130` (ternary; uncertain)
  `const double qw = gamma == 1.0 ? q : span * dsp_exp(gamma * dsp_ln(u > 1e-12 ? u : 1e-12)) - 1;`
- `native_modules/spectral_notcher/spectral_notcher.cpp:132` (clampd; uncertain)
  `const double x = clampd(u, 0, 1) * 2 - 1;         // -1 low .. +1 high notch`
- `native_modules/spectral_notcher/spectral_notcher.cpp:133` (clampd; likely param clamp)
  `const double tilt = clampd(1 - clampd(s.tiltCurve, -1, 1) * dsp_ln(hz > 1 ? hz / 632.0 : 1 / 632.0) / (5 * 0.6931471805599453), 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:134` (clampd; likely param clamp)
  `const double d = depth0 * clampd(1 + clampd(s.depthCurve, -1, 1) * x, 0, 1) * tilt * w;`
- `native_modules/spectral_notcher/spectral_notcher.cpp:137` (clampd; likely param clamp)
  `const double wi = width * dsp_exp2(1.5 * clampd(s.widthCurve, -1, 1) * x);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:141` (clampd; likely param clamp)
  `const double shape = clampd(s.shape, 0, 1), edge = clampd(s.edge, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:142` (ternary; likely safety guard)
  `for (int k = k0 < 0 ? 0 : k0; k <= k1 && k < bins; ++k) {`
- `native_modules/spectral_notcher/spectral_notcher.cpp:155` (clampd; likely param clamp)
  `const double v = clampd(s.invert, -1, 1), av = v < 0 ? -v : v;`
- `native_modules/spectral_notcher/spectral_notcher.cpp:157` (ternary; uncertain)
  `const double pass = g[k] < 0 ? 0 : g[k];`
- `native_modules/spectral_notcher/spectral_notcher.cpp:194` (clampd; likely param clamp)
  `const double glide = clampd(s.glide, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:197` (clampd; uncertain)
  `const double target = dsp_ln(clampd(f0Raw, 10, 20000));`
- `native_modules/spectral_notcher/spectral_notcher.cpp:198` (clampd; uncertain)
  `f0 = a > 0 ? dsp_exp(target + a * (dsp_ln(clampd(f0, 10, 20000)) - target)) : clampd(f0Raw, 10, 20000);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:200` (clampd; uncertain)
  `const double lvl = clampd((4.342944819032518 * dsp_ln(ms / (2.0 * size) + 1e-20) + 50) / 44, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:203` (clampd; likely param clamp)
  `const double envAmount = clampd(s.envFollow, -1, 1) * env;`
- `native_modules/spectral_notcher/spectral_notcher.cpp:205` (clampd; likely param clamp)
  `const double drift = clampd(s.drift, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:207` (clampd; likely param clamp)
  `const int n = (int)dsp_ceil(clampd(s.count, 1, kMaxNotches));`
- `native_modules/spectral_notcher/spectral_notcher.cpp:210` (clampd; likely param clamp)
  `double r = speed * clampd(1 + clampd(s.driftCurve, -1, 1) * x, 0, 2);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:211` (clampd; likely param clamp)
  `r *= 1 + clampd(s.spread, 0, 1) * (frac(i * 0.7548776662) - 0.5);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:292` (ternary; likely safety guard)
  `pitchHz = __builtin_isfinite(pitch) && pitch > 0 ? pitch : 0;`
- `native_modules/spectral_notcher/spectral_notcher.cpp:303` (clampd; likely param clamp)
  `const double m = clampd(mix, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:345` (clampd; likely param clamp)
  `double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, clampd(mix, 0, 1), bypass, right,`
- `native_modules/spectral_notcher/spectral_notcher.cpp:402` (clampd; uncertain)
  `const double m = clampd(mode, 0, 3);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:403` (clampd; likely param clamp)
  `p->s.mode = (int)(m + 0.5); p->s.stretch = clampd(stretch, -1, 1); p->s.baseHz = clampd(baseHz, 1, 20000);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:404` (clampd; likely param clamp)
  `p->s.perOctave = clampd(perOctave, 0.25, 48); p->s.offsetHz = clampd(offsetHz, -20000, 20000); p->s.spacingHz = clampd(spacingHz, 1, 20000);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:408` (clampd; likely param clamp)
  `p->s.sweep = __builtin_isfinite(sweep) ? sweep : 0; p->s.count = clampd(count, 1, kMaxNotches); p->s.width = clampd(width, 0.25, 256);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:409` (clampd; likely param clamp)
  `p->s.depth = clampd(depth, 0, 1); p->s.shape = clampd(shape, 0, 1); p->s.invert = clampd(invert, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:413` (clampd; likely param clamp)
  `p->s.spread = clampd(spread, 0, 1); p->s.drift = clampd(drift, -1, 1); p->s.glide = clampd(glide, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:414` (clampd; likely param clamp)
  `p->s.stereo = clampd(stereo, -1, 1); p->s.envFollow = clampd(envFollow, -1, 1); p->s.edge = clampd(edge, 0, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:418` (clampd; likely param clamp)
  `p->s.spreadCurve = clampd(spreadCurve, -1, 1); p->s.depthCurve = clampd(depthCurve, -1, 1); p->s.widthCurve = clampd(widthCurve, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:419` (clampd; likely param clamp)
  `p->s.tiltCurve = clampd(tiltCurve, -1, 1); p->s.driftCurve = clampd(driftCurve, -1, 1);`
- `native_modules/spectral_notcher/spectral_notcher.cpp:440` (ternary; likely param clamp)
  `extern "C" double soemdsp_spectral_notcher_display_rate(int h) { auto* p = get(h); return p && p->rate > 0 ? p->rate : 0; }`

### `native_modules/fbm_field` (37)

- `native_modules/fbm_field/fbm_field.cpp:74` (clamp; uncertain)
  `const double x = clamp(t, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:75` (clamp; uncertain)
  `const double s = clamp(smoothness, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:206` (clamp_int; uncertain)
  `const int mode = clamp_int(motion, 0, 1);`
- `native_modules/fbm_field/fbm_field.cpp:228` (ternary; uncertain)
  `const double c = contrast < 0.0 ? 0.0 : contrast;`
- `native_modules/fbm_field/fbm_field.cpp:229` (clamp11; uncertain)
  `return clamp11(bipolar * c);`
- `native_modules/fbm_field/fbm_field.cpp:235` (ternary; uncertain)
  `const double c = contrast < 0.0 ? 0.0 : contrast;`
- `native_modules/fbm_field/fbm_field.cpp:239` (clamp; uncertain)
  `return clamp(mid, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:243` (clamp_int; uncertain)
  `return clamp_int(motion, 0, 1);`
- `native_modules/fbm_field/fbm_field.cpp:283` (clamp_int; uncertain)
  `const int safeSeed = clamp_int(seedInt, 0, 99999);`
- `native_modules/fbm_field/fbm_field.cpp:284` (clamp_int; uncertain)
  `const int safeOctaves = clamp_int(octaves, 1, 8);`
- `native_modules/fbm_field/fbm_field.cpp:285` (clamp; uncertain)
  `const double safePers = clamp(persistence, 0.0, 0.99);`
- `native_modules/fbm_field/fbm_field.cpp:286` (clamp; uncertain)
  `const double safeLac = clamp(lacunarity, 1.0, 4.0);`
- `native_modules/fbm_field/fbm_field.cpp:287` (ternary; uncertain)
  `const double safeScale = scale < 0.000001 ? 0.000001 : scale;`
- `native_modules/fbm_field/fbm_field.cpp:288` (clamp; uncertain)
  `const double safeSmooth = clamp(smoothness, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:322` (clamp_int; uncertain)
  `const int safeSeed = clamp_int(seedInt, 0, 99999);`
- `native_modules/fbm_field/fbm_field.cpp:323` (clamp_int; uncertain)
  `const int safeOctaves = clamp_int(octaves, 1, 8);`
- `native_modules/fbm_field/fbm_field.cpp:324` (clamp; uncertain)
  `const double safePers = clamp(persistence, 0.0, 0.99);`
- `native_modules/fbm_field/fbm_field.cpp:325` (clamp; uncertain)
  `const double safeLac = clamp(lacunarity, 1.0, 4.0);`
- `native_modules/fbm_field/fbm_field.cpp:326` (ternary; uncertain)
  `const double safeScale = scale < 0.000001 ? 0.000001 : scale;`
- `native_modules/fbm_field/fbm_field.cpp:327` (clamp; uncertain)
  `const double safeSmooth = clamp(smoothness, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:328` (ternary; uncertain)
  `const double safeZoom = zoom < 0.05 ? 0.05 : zoom;`
- `native_modules/fbm_field/fbm_field.cpp:329` (ternary; likely param clamp)
  `const double safeFreq = frequency < 0.0 ? 0.0 : frequency;`
- `native_modules/fbm_field/fbm_field.cpp:330` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/fbm_field/fbm_field.cpp:331` (ternary; uncertain)
  `const double safeContrast = contrast < 0.0 ? 0.0 : contrast;`
- `native_modules/fbm_field/fbm_field.cpp:333` (ternary; uncertain)
  `const double safeBright = brightness < 0.0 ? 0.0 : brightness;`
- `native_modules/fbm_field/fbm_field.cpp:383` (ternary; likely param clamp)
  `int w = width < 1 ? 1 : (width > kMaxGridW ? kMaxGridW : width);`
- `native_modules/fbm_field/fbm_field.cpp:384` (ternary; uncertain)
  `int h = height < 1 ? 1 : (height > kMaxGridH ? kMaxGridH : height);`
- `native_modules/fbm_field/fbm_field.cpp:385` (clamp_int; uncertain)
  `const int safeSeed = clamp_int(seedInt, 0, 99999);`
- `native_modules/fbm_field/fbm_field.cpp:386` (clamp_int; uncertain)
  `const int safeOctaves = clamp_int(octaves, 1, 8);`
- `native_modules/fbm_field/fbm_field.cpp:387` (clamp; uncertain)
  `const double safePers = clamp(persistence, 0.0, 0.99);`
- `native_modules/fbm_field/fbm_field.cpp:388` (clamp; uncertain)
  `const double safeLac = clamp(lacunarity, 1.0, 4.0);`
- `native_modules/fbm_field/fbm_field.cpp:389` (ternary; uncertain)
  `const double safeScale = scale < 0.000001 ? 0.000001 : scale;`
- `native_modules/fbm_field/fbm_field.cpp:390` (clamp; uncertain)
  `const double safeSmooth = clamp(smoothness, 0.0, 1.0);`
- `native_modules/fbm_field/fbm_field.cpp:391` (ternary; uncertain)
  `const double safeZoom = zoom < 0.05 ? 0.05 : zoom;`
- `native_modules/fbm_field/fbm_field.cpp:392` (ternary; uncertain)
  `const double safeContrast = contrast < 0.0 ? 0.0 : contrast;`
- `native_modules/fbm_field/fbm_field.cpp:393` (ternary; uncertain)
  `const double safeBright = brightness < 0.0 ? 0.0 : brightness;`
- `native_modules/fbm_field/fbm_field.cpp:420` (clamp; uncertain)
  `gGridMono[j * w + i] = (float)clamp(mono * safeBright, 0.0, 1.0);`

### `native_modules/pulse_train` (37)

- `native_modules/pulse_train/pulse_train.cpp:193` (if-return; uncertain)
  `if (v >= 1.0) return 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:227` (ternary; uncertain)
  `return count >= cap ? cap : count;`
- `native_modules/pulse_train/pulse_train.cpp:234` (ternary; uncertain)
  `return n < 1 ? 1 : n;`
- `native_modules/pulse_train/pulse_train.cpp:241` (ternary; uncertain)
  `return f > 0.0 ? f : 0.0;`
- `native_modules/pulse_train/pulse_train.cpp:276` (if-assign; likely safety guard)
  `if (n > kSpacingRational) n = kSpacingRational;`
- `native_modules/pulse_train/pulse_train.cpp:287` (ternary; uncertain)
  `return u < 1.0 ? u : 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:293` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:303` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:312` (if-assign; uncertain)
  `if (s > 0.99) s = 0.99;`
- `native_modules/pulse_train/pulse_train.cpp:313` (if-assign; uncertain)
  `if (s < -0.99) s = -0.99;`
- `native_modules/pulse_train/pulse_train.cpp:325` (if-assign; uncertain)
  `if (t > end) t = end;`
- `native_modules/pulse_train/pulse_train.cpp:367` (if-assign; uncertain)
  `if (t > end) t = end;`
- `native_modules/pulse_train/pulse_train.cpp:438` (ternary; uncertain)
  `return t > 0.0 ? t : 0.0;`
- `native_modules/pulse_train/pulse_train.cpp:509` (ternary; uncertain)
  `return f < 1.0 ? f : 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:546` (if-assign; uncertain)
  `if (s < 0) s = 0;`
- `native_modules/pulse_train/pulse_train.cpp:547` (if-assign; uncertain)
  `if (s > kShapeRectSine) s = kShapeRectSine;`
- `native_modules/pulse_train/pulse_train.cpp:605` (if-assign; uncertain)
  `if (lenNow < 0.0) lenNow = 0.0;`
- `native_modules/pulse_train/pulse_train.cpp:631` (ternary; uncertain)
  `long long e = robinRound(t, sr) - (radius < 1 ? 1 : radius);`
- `native_modules/pulse_train/pulse_train.cpp:632` (ternary; uncertain)
  `return e < 0 ? 0 : e;`
- `native_modules/pulse_train/pulse_train.cpp:636` (ternary; uncertain)
  `return robinRound(t, sr) + (radius < 1 ? 1 : radius);`
- `native_modules/pulse_train/pulse_train.cpp:666` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/pulse_train/pulse_train.cpp:667` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:719` (if-assign; uncertain)
  `if (d < 1) d = 1;`
- `native_modules/pulse_train/pulse_train.cpp:720` (if-assign; uncertain)
  `if (d > 4) d = 4;`
- `native_modules/pulse_train/pulse_train.cpp:884` (if-assign; uncertain)
  `if (p >= kBlitP) { p = kBlitP - 1; w = 1.0; }`
- `native_modules/pulse_train/pulse_train.cpp:934` (if-assign; uncertain)
  `if (p >= kBlitP) { p = kBlitP - 1; w = 1.0; }`
- `native_modules/pulse_train/pulse_train.cpp:980` (if-assign; uncertain)
  `if (s.firedMax < -1) s.firedMax = -1;`
- `native_modules/pulse_train/pulse_train.cpp:1028` (if-return; uncertain)
  `if (total <= 0) return 0;`
- `native_modules/pulse_train/pulse_train.cpp:1142` (ternary; uncertain)
  `gRevEnd = e > 0.0 ? e : 0.0;`
- `native_modules/pulse_train/pulse_train.cpp:1222` (ternary; uncertain)
  `auto ramp = [&](double x) { const double d = nn - (x + kBlitLat); return d > 0.0 ? d : 0.0; };`
- `native_modules/pulse_train/pulse_train.cpp:1295` (ternary; uncertain)
  `const double timeNow = runningLatch ? s.timeSpan : (endTime > 0.0 ? endTime : 0.0);`
- `native_modules/pulse_train/pulse_train.cpp:1327` (if-assign; likely param clamp)
  `if (phase > 1.0) phase = 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:1337` (if-assign; likely param clamp)
  `if (phase > 1.0) phase = 1.0;`
- `native_modules/pulse_train/pulse_train.cpp:1364` (if-assign; uncertain)
  `if (s.next > s.count) s.next = s.count;`
- `native_modules/pulse_train/pulse_train.cpp:1438` (if-assign; uncertain)
  `if (s.next > s.count) s.next = s.count;`
- `native_modules/pulse_train/pulse_train.cpp:1448` (if-assign; uncertain)
  `if (s.next > s.count) s.next = s.count;`
- `native_modules/pulse_train/pulse_train.cpp:1722` (ternary; uncertain)
  `gPreview.end = endTime > 0.0 ? endTime : 0.0;`

### `native_modules/formant_filter` (33)

- `native_modules/formant_filter/formant_filter.cpp:162` (if-assign; likely safety guard)
  `if (i < 0) i = 0;`
- `native_modules/formant_filter/formant_filter.cpp:259` (if-assign; uncertain)
  `if (si < 0) si = 0;`
- `native_modules/formant_filter/formant_filter.cpp:280` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`
- `native_modules/formant_filter/formant_filter.cpp:283` (ternary; uncertain)
  `const double l0 = dsp_ln(f[i0] > 1.0 ? f[i0] : 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:293` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`
- `native_modules/formant_filter/formant_filter.cpp:296` (if-assign; likely param clamp)
  `if (frac < 0.0) frac = 0.0; // the nasal amount does not extrapolate past the path`
- `native_modules/formant_filter/formant_filter.cpp:297` (if-assign; uncertain)
  `if (frac > 1.0) frac = 1.0;`
- `native_modules/formant_filter/formant_filter.cpp:327` (if-assign; uncertain)
  `if (zh > zMax) zh = zMax;`
- `native_modules/formant_filter/formant_filter.cpp:340` (if-assign; uncertain)
  `if (hz > hzMax) hz = hzMax;`
- `native_modules/formant_filter/formant_filter.cpp:341` (ternary; uncertain)
  `const double w = tw[b] >= 1.0 ? tw[b] : 1.0; // also catches NaN`
- `native_modules/formant_filter/formant_filter.cpp:358` (clamp; uncertain)
  `hi = clamp(hi, 0.0, 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:359` (clamp; uncertain)
  `lo = clamp(lo, 0.0, 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:360` (ternary; uncertain)
  `const double u = hi < lo ? hi : lo;`
- `native_modules/formant_filter/formant_filter.cpp:366` (ternary; uncertain)
  `return hz > cap ? cap : hz;`
- `native_modules/formant_filter/formant_filter.cpp:371` (if-assign; uncertain)
  `if (hz < 60.0) hz = 60.0;`
- `native_modules/formant_filter/formant_filter.cpp:373` (if-assign; uncertain)
  `if (hz > hzMax) hz = hzMax;`
- `native_modules/formant_filter/formant_filter.cpp:433` (clamp; uncertain)
  `return square ? clamp((ya - yb) * kSquareGain, -1.0, 1.0) : clamp(ya * kSawGain, -1.0, 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:453` (ternary; uncertain)
  `const double p = period > 1.0e-6 ? period : 1.0e-6;`
- `native_modules/formant_filter/formant_filter.cpp:455` (if-assign; likely param clamp)
  `if (harmonics < 1.0) harmonics = 1.0;`
- `native_modules/formant_filter/formant_filter.cpp:462` (ternary; uncertain)
  `state = w + y * (leak > 0.0 ? leak : 0.0);`
- `native_modules/formant_filter/formant_filter.cpp:470` (clamp; uncertain)
  `return clamp(y * comp * kPulseGain * (0.5 / wide), -1.0, 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:482` (ternary; uncertain)
  `const double p = period > 1.0e-6 ? period : 1.0e-6;`
- `native_modules/formant_filter/formant_filter.cpp:484` (if-assign; likely param clamp)
  `if (harmonics < 1.0) harmonics = 1.0;`
- `native_modules/formant_filter/formant_filter.cpp:488` (if-assign; uncertain)
  `if (oq > 0.999) oq = 0.999;`
- `native_modules/formant_filter/formant_filter.cpp:501` (clamp; likely param clamp)
  `return clamp(s.glotLp * (kGlottalGain / a), -3.0, 3.0);`
- `native_modules/formant_filter/formant_filter.cpp:531` (if-assign; uncertain)
  `if (s.jFactor < 0.01) s.jFactor = 0.01;`
- `native_modules/formant_filter/formant_filter.cpp:533` (if-assign; uncertain)
  `if (s.shTarget < 0.0) s.shTarget = 0.0;`
- `native_modules/formant_filter/formant_filter.cpp:554` (clamp; likely param clamp)
  `const double sawOut = clamp(s.saw.update(period) * (soemdsp_blit::sinApprox(halfW) / halfW) * kSawGain, -1.0, 1.0);`
- `native_modules/formant_filter/formant_filter.cpp:789` (ternary; uncertain)
  `s.plHeight = tr < 1.0 ? tr : 1.0;`
- `native_modules/formant_filter/formant_filter.cpp:838` (if-assign; uncertain)
  `if (cut > cutMax) cut = cutMax;`
- `native_modules/formant_filter/formant_filter.cpp:939` (clamp; uncertain)
  `return clamp(y, -8.0, 8.0);`
- `native_modules/formant_filter/formant_filter.cpp:999` (if-assign; uncertain)
  `if (points < 0) points = 0;`
- `native_modules/formant_filter/formant_filter.cpp:1000` (if-assign; uncertain)
  `if (points > kEvalMaxPoints) points = kEvalMaxPoints;`

### `native_modules/hyperpluck` (32)

- `native_modules/hyperpluck/hyperpluck.cpp:73` (ternary; uncertain)
  `return __builtin_sqrt(value < 0.0 ? 0.0 : value);`
- `native_modules/hyperpluck/hyperpluck.cpp:88` (if-assign; uncertain)
  `if (dt > 0.5) dt = 0.5;`
- `native_modules/hyperpluck/hyperpluck.cpp:132` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/hyperpluck/hyperpluck.cpp:133` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/hyperpluck/hyperpluck.cpp:135` (if-return; uncertain)
  `if (w >= 1.0) return 1.0;`
- `native_modules/hyperpluck/hyperpluck.cpp:164` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/hyperpluck/hyperpluck.cpp:165` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/hyperpluck/hyperpluck.cpp:305` (if-assign; uncertain)
  `if (algo < 0) algo = 0;`
- `native_modules/hyperpluck/hyperpluck.cpp:306` (if-assign; uncertain)
  `if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;`
- `native_modules/hyperpluck/hyperpluck.cpp:308` (maxd; uncertain)
  `const double half = 0.5 * maxd(0.0, spreadCents);`
- `native_modules/hyperpluck/hyperpluck.cpp:400` (ternary; uncertain)
  `*voiceCount = full < 1 ? 1 : full;`
- `native_modules/hyperpluck/hyperpluck.cpp:431` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/hyperpluck/hyperpluck.cpp:432` (if-assign; likely safety guard)
  `if (n > kDarknessMaxStages) n = kDarknessMaxStages;`
- `native_modules/hyperpluck/hyperpluck.cpp:467` (if-assign; likely safety guard)
  `if (n < kDarknessShapeBoxcar) n = kDarknessShapeBoxcar;`
- `native_modules/hyperpluck/hyperpluck.cpp:468` (if-assign; likely safety guard)
  `if (n > kDarknessShapeWindow) n = kDarknessShapeWindow;`
- `native_modules/hyperpluck/hyperpluck.cpp:694` (if-assign; uncertain)
  `if (L < 3) L = 3;`
- `native_modules/hyperpluck/hyperpluck.cpp:739` (maxd; likely safety guard)
  `const double spreadHz = maxd(0.0, safe(detuneHz));`
- `native_modules/hyperpluck/hyperpluck.cpp:744` (if-assign; likely param clamp)
  `if (wave < 0) wave = 0;`
- `native_modules/hyperpluck/hyperpluck.cpp:745` (if-assign; uncertain)
  `if (wave > kWaveformMax) wave = kWaveformMax;`
- `native_modules/hyperpluck/hyperpluck.cpp:748` (if-assign; likely safety guard)
  `if (hzCeil > nyquist) hzCeil = nyquist;`
- `native_modules/hyperpluck/hyperpluck.cpp:751` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/hyperpluck/hyperpluck.cpp:752` (if-assign; uncertain)
  `if (mode > 2) mode = 2;`
- `native_modules/hyperpluck/hyperpluck.cpp:754` (if-assign; uncertain)
  `if (algo < 0) algo = 0;`
- `native_modules/hyperpluck/hyperpluck.cpp:755` (if-assign; uncertain)
  `if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;`
- `native_modules/hyperpluck/hyperpluck.cpp:757` (if-assign; uncertain)
  `if (phaseAlgo < 0) phaseAlgo = 0;`
- `native_modules/hyperpluck/hyperpluck.cpp:758` (if-assign; uncertain)
  `if (phaseAlgo >= kPhaseAlgoCount) phaseAlgo = kPhaseAlgoCount - 1;`
- `native_modules/hyperpluck/hyperpluck.cpp:811` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/hyperpluck/hyperpluck.cpp:823` (if-assign; uncertain)
  `if (hz > hzCeil) hz = hzCeil;`
- `native_modules/hyperpluck/hyperpluck.cpp:827` (if-assign; uncertain)
  `if (inc > 0.5) inc = 0.5;`
- `native_modules/hyperpluck/hyperpluck.cpp:828` (if-assign; uncertain)
  `if (inc < -0.5) inc = -0.5;`
- `native_modules/hyperpluck/hyperpluck.cpp:864` (clamp; uncertain)
  `const double dryL = clamp(left, -1.5, 1.5) * safeLevel;`
- `native_modules/hyperpluck/hyperpluck.cpp:865` (clamp; uncertain)
  `const double dryR = clamp(right, -1.5, 1.5) * safeLevel;`

### `native_modules/velvet_reverb` (32)

- `native_modules/velvet_reverb/velvet_reverb.cpp:85` (if-assign; uncertain)
  `if (sampleRate > 768000.0) sampleRate = 768000.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:258` (if-return; uncertain)
  `if (W <= 1.0) return 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:305` (ternary; uncertain)
  `return ms > 0.0 ? ms : 0.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:322` (if-return; uncertain)
  `if (r < 0.0) return 0.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:323` (if-return; uncertain)
  `if (r > 1.0) return 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:330` (if-return; uncertain)
  `if (c > 1.0) return 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:331` (if-return; uncertain)
  `if (c < -1.0) return -1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:339` (if-assign; uncertain)
  `if (s > 1.0) s = 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:340` (if-assign; uncertain)
  `if (s < -1.0) s = -1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:342` (if-assign; uncertain)
  `if (c > kMaxWarpContour) c = kMaxWarpContour;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:360` (ternary; uncertain)
  `return w > minGap ? w : minGap;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:374` (if-assign; uncertain)
  `if (first < 0) first = 0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:388` (ternary; uncertain)
  `const double hi = latest > lo ? latest : lo;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:391` (if-assign; uncertain)
  `if (s < first) s = first;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:392` (if-assign; uncertain)
  `if (s > last) s = last;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:425` (if-assign; likely safety guard)
  `if (length > maxLength) { length = maxLength; flags |= kLayoutLengthLimit; }`
- `native_modules/velvet_reverb/velvet_reverb.cpp:443` (ternary; uncertain)
  `const double a = headWidth < 1.0 ? 1.0 : headWidth;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:444` (ternary; uncertain)
  `const double b = tailWidth < 1.0 ? 1.0 : tailWidth;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:446` (ternary; uncertain)
  `return m < 1.0 ? 1.0 : m;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:451` (if-assign; uncertain)
  `if (minGap < 1.0) minGap = 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:464` (if-assign; likely safety guard)
  `if (x > length) x = length;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:477` (if-return; likely safety guard)
  `if (n <= 0.0) return 0.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:494` (if-assign; likely param clamp)
  `if (count > kMaxTaps) { count = kMaxTaps; lastPart = 1.0; }`
- `native_modules/velvet_reverb/velvet_reverb.cpp:495` (if-assign; likely param clamp)
  `if (count < 1) { count = 1; lastPart = 1.0; }`
- `native_modules/velvet_reverb/velvet_reverb.cpp:649` (if-assign; likely param clamp)
  `if (spread < 0.0) spread = 0.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:650` (if-assign; likely param clamp)
  `if (spread > 1.0) spread = 1.0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1170` (if-assign; uncertain)
  `if (m > CHUNK) m = CHUNK;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1328` (if-assign; likely safety guard)
  `if (n > kBlockPad) n = kBlockPad;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1595` (if-assign; uncertain)
  `if (nL < 0) nL = 0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1596` (if-assign; uncertain)
  `if (nR < 0) nR = 0;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1597` (if-assign; uncertain)
  `if (nL > kMaxTaps) nL = kMaxTaps;`
- `native_modules/velvet_reverb/velvet_reverb.cpp:1598` (if-assign; uncertain)
  `if (nR > kMaxTaps) nR = kMaxTaps;`

### `native_modules/audio_player` (27)

- `native_modules/audio_player/audio_player.cpp:177` (clamp; likely safety guard)
  `const double a = clamp(safe(start), 0.0, 1.0);`
- `native_modules/audio_player/audio_player.cpp:178` (clamp; likely safety guard)
  `const double b = clamp(safe(end), 0.0, 1.0);`
- `native_modules/audio_player/audio_player.cpp:189` (maxd; uncertain)
  `*span = maxd(kMinSpan, *endPhase - *startPhase);`
- `native_modules/audio_player/audio_player.cpp:195` (if-return; uncertain)
  `if (v < lo) return lo;`
- `native_modules/audio_player/audio_player.cpp:196` (if-return; uncertain)
  `if (v > hi) return hi;`
- `native_modules/audio_player/audio_player.cpp:203` (if-return; likely safety guard)
  `if (frames <= 0) return 0;`
- `native_modules/audio_player/audio_player.cpp:282` (if-assign; uncertain)
  `if (span < 1) span = 1;`
- `native_modules/audio_player/audio_player.cpp:283` (if-assign; uncertain)
  `if (span > kPolyblepMaxDt) span = kPolyblepMaxDt;`
- `native_modules/audio_player/audio_player.cpp:342` (if-assign; likely safety guard)
  `if (n > 0.0) n = 0.0;`
- `native_modules/audio_player/audio_player.cpp:343` (if-assign; likely safety guard)
  `if (n < -24.0) n = -24.0;`
- `native_modules/audio_player/audio_player.cpp:350` (if-assign; likely safety guard)
  `if (n > 1.0) n = 1.0;`
- `native_modules/audio_player/audio_player.cpp:351` (if-assign; likely safety guard)
  `if (n < -6.0) n = -6.0;`
- `native_modules/audio_player/audio_player.cpp:358` (if-assign; likely safety guard)
  `if (n < 0.25) n = 0.25;`
- `native_modules/audio_player/audio_player.cpp:359` (if-assign; likely safety guard)
  `if (n > 6.0) n = 6.0;`
- `native_modules/audio_player/audio_player.cpp:369` (if-assign; uncertain)
  `if (d < 0.0) d = 0.0;`
- `native_modules/audio_player/audio_player.cpp:370` (if-assign; uncertain)
  `if (d > 1.0) d = 1.0;`
- `native_modules/audio_player/audio_player.cpp:379` (if-assign; uncertain)
  `if (cutoff > outNyq) cutoff = outNyq;`
- `native_modules/audio_player/audio_player.cpp:386` (if-assign; uncertain)
  `if (knee < 1.0) knee = 1.0;`
- `native_modules/audio_player/audio_player.cpp:389` (if-assign; uncertain)
  `if (knee > maxKnee) knee = maxKnee;`
- `native_modules/audio_player/audio_player.cpp:492` (if-assign; uncertain)
  `if (interp < 0) interp = 0;`
- `native_modules/audio_player/audio_player.cpp:493` (if-assign; uncertain)
  `if (interp > 7) interp = 7;`
- `native_modules/audio_player/audio_player.cpp:518` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/audio_player/audio_player.cpp:519` (if-assign; uncertain)
  `if (mode > 5) mode = 5;`
- `native_modules/audio_player/audio_player.cpp:552` (clamp; likely safety guard)
  `const double basePhase = phaseConnected ? clamp(safe(phaseCv), 0.0, 1.0) : st.phase;`
- `native_modules/audio_player/audio_player.cpp:567` (clamp; uncertain)
  `: clamp(audible, startPhase, endPhase);`
- `native_modules/audio_player/audio_player.cpp:578` (ternary; uncertain)
  `const bool loopWrap = looping && err > 0.5 * (spanFrames > 1.0 ? spanFrames : 1.0);`
- `native_modules/audio_player/audio_player.cpp:650` (clamp; likely safety guard)
  `st.phase = clamp(safe(phaseCv), 0.0, 1.0);`

### `native_modules/hypersaw2` (27)

- `native_modules/hypersaw2/hypersaw2.cpp:122` (clamp11; uncertain)
  `y = clamp11(2.0 * y);`
- `native_modules/hypersaw2/hypersaw2.cpp:144` (ternary; uncertain)
  `const double d = dt > 0.0 ? dt : 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:195` (ternary; likely param clamp)
  `double freq = walkLpfHz > 0.0 ? walkLpfHz : 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:197` (if-assign; likely safety guard)
  `if (freq > nyq) freq = nyq;`
- `native_modules/hypersaw2/hypersaw2.cpp:199` (ternary; uncertain)
  `const double jitter = jitterHz > 0.0 ? jitterHz : 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:203` (ternary; uncertain)
  `const double jitterInc = jitterIncRaw < 0.0 ? 0.0 : (jitterIncRaw > 1.0 ? 1.0 : jitterIncRaw);`
- `native_modules/hypersaw2/hypersaw2.cpp:205` (if-assign; uncertain)
  `if (stepSize < 0.0) stepSize = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:206` (if-assign; uncertain)
  `if (stepSize > 1.0) stepSize = 1.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:214` (clamp11; uncertain)
  `j.out = clamp11(j.out);`
- `native_modules/hypersaw2/hypersaw2.cpp:219` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:221` (if-assign; uncertain)
  `if (a1 > 1.0) a1 = 1.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:222` (if-assign; uncertain)
  `if (a1 < 0.0) a1 = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:319` (if-assign; uncertain)
  `if (c < 0) c = 0;`
- `native_modules/hypersaw2/hypersaw2.cpp:320` (if-assign; uncertain)
  `if (c > 1) c = 1;`
- `native_modules/hypersaw2/hypersaw2.cpp:326` (if-return; uncertain)
  `if (s > 64.0) return 64.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:327` (if-return; uncertain)
  `if (s < 1.0e-6) return 1.0e-6;`
- `native_modules/hypersaw2/hypersaw2.cpp:378` (if-assign; uncertain)
  `if (exact < 0.0) exact = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:410` (if-assign; uncertain)
  `if (vibDist < 0.0) vibDist = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:414` (if-assign; uncertain)
  `if (vibPhaseV < 0.0) vibPhaseV = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:415` (if-assign; uncertain)
  `if (vibPhaseV > 1.0) vibPhaseV = 1.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:417` (if-assign; uncertain)
  `if (jDistanceTarget < 0.0) jDistanceTarget = 0.0;`
- `native_modules/hypersaw2/hypersaw2.cpp:419` (clamp; uncertain)
  `const double cs = clamp(centerSide, 0.0, 1.0);`
- `native_modules/hypersaw2/hypersaw2.cpp:421` (if-assign; likely param clamp)
  `if (wave < 0) wave = 0;`
- `native_modules/hypersaw2/hypersaw2.cpp:422` (if-assign; uncertain)
  `if (wave > 7) wave = 7;`
- `native_modules/hypersaw2/hypersaw2.cpp:428` (ternary; uncertain)
  `const int start = s.lastVoiceCount < 0 ? 0 : s.lastVoiceCount;`
- `native_modules/hypersaw2/hypersaw2.cpp:536` (clamp; likely param clamp)
  `s.outLeft = clamp(left, -1.5, 1.5) * gain;`
- `native_modules/hypersaw2/hypersaw2.cpp:537` (clamp; likely param clamp)
  `s.outRight = clamp(right, -1.5, 1.5) * gain;`

### `library/include/soemdsp/trigger` (25)

- `library/include/soemdsp/trigger/pluck_exciter.h:137` (if-assign; uncertain)
  `if (s < 0) s = 0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:138` (if-assign; uncertain)
  `if (s > kShapeMax) s = kShapeMax;`
- `library/include/soemdsp/trigger/pluck_exciter.h:148` (ternary; uncertain)
  `return 0.5 + 0.5 * dsp_cos_turns(0.5 * (t < 1.0 ? t : 1.0));`
- `library/include/soemdsp/trigger/pluck_exciter.h:207` (ternary; uncertain)
  `const double aN = soemdsp_maths::dsp_exp((double)(pts - 1) * soemdsp_maths::dsp_ln(a > 1e-300 ? a : 1e-300));`
- `library/include/soemdsp/trigger/pluck_exciter.h:236` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `library/include/soemdsp/trigger/pluck_exciter.h:238` (if-assign; uncertain)
  `if (f < 1.0) f = 1.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:241` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:245` (if-assign; likely safety guard)
  `if (len < 3.0) len = 3.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:246` (clamp; likely safety guard)
  `const double sf = clamp(safe(soft), 0.0, 1.0);`
- `library/include/soemdsp/trigger/pluck_exciter.h:261` (if-assign; uncertain)
  `if (c > 1.0) c = 1.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:263` (if-assign; uncertain)
  `if (r < 0.0) r = 0.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:281` (clamp; likely safety guard)
  `const double cv = clamp(safe(curve), -1.0, 1.0);`
- `library/include/soemdsp/trigger/pluck_exciter.h:287` (if-assign; uncertain)
  `if (qMax < kBumpQMin) qMax = kBumpQMin;`
- `library/include/soemdsp/trigger/pluck_exciter.h:322` (if-assign; uncertain)
  `if (ti < 0.0) ti = 0.0;`
- `library/include/soemdsp/trigger/pluck_exciter.h:348` (ternary; uncertain)
  `sv = sv < 0.0 ? 0.0 : (sv > kSeedMax ? kSeedMax : sv);`
- `library/include/soemdsp/trigger/pluck_exciter.h:352` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sr);`
- `library/include/soemdsp/trigger/pluck_exciter.h:354` (if-assign; uncertain)
  `if (e.fadeLen < 1) e.fadeLen = 1;`
- `library/include/soemdsp/trigger/pluck_exciter.h:367` (maxd; likely safety guard)
  `if (e.elapsed >= 0.0) e.elapsed += 1.0 / maxd(1.0, sr);`
- `library/include/soemdsp/trigger/pluck_exciter.h:398` (maxd; likely safety guard)
  `e.peakRel = dsp_exp(-1.0 / (kPeakRelease * maxd(1.0, sr)));`
- `library/include/soemdsp/trigger/trigger.h:95` (if-assign; uncertain)
  `if (h > 1.0) h = 1.0;`
- `library/include/soemdsp/trigger/trigger.h:96` (if-assign; uncertain)
  `if (h < -1.0) h = -1.0;`
- `library/include/soemdsp/trigger/trigger.h:107` (if-assign; uncertain)
  `if (h > 1.0) h = 1.0;`
- `library/include/soemdsp/trigger/trigger.h:108` (if-assign; uncertain)
  `if (h < -1.0) h = -1.0;`
- `library/include/soemdsp/trigger/trigger.h:131` (if-assign; uncertain)
  `if (h > 1.0) h = 1.0;`
- `library/include/soemdsp/trigger/trigger.h:132` (if-assign; uncertain)
  `if (h < -1.0) h = -1.0;`

### `native_modules/spectral_reverb` (25)

- `native_modules/spectral_reverb/reverb_engine.h:59` (ternary; uncertain)
  `return m < .02 ? .02 : m;`
- `native_modules/spectral_reverb/reverb_engine.h:86` (ternary; likely param clamp)
  `const double w = width < 0 ? 0 : width > 1 ? 1 : width;`
- `native_modules/spectral_reverb/reverb_engine.h:88` (if-assign; uncertain)
  `int dL = (int)(diffMsL[s] * scale + 0.5); if (dL < 1) dL = 1; if (dL > diffMaxDelay - 1) dL = diffMaxDelay - 1;`
- `native_modules/spectral_reverb/reverb_engine.h:89` (if-assign; uncertain)
  `int dR = (int)(diffMsR[s] * scale + 0.5); if (dR < 1) dR = 1; if (dR > diffMaxDelay - 1) dR = diffMaxDelay - 1;`
- `native_modules/spectral_reverb/reverb_engine.h:91` (if-assign; uncertain)
  `int d = (int)(dL + w * (dR - dL) + 0.5); if (d < 1) d = 1; delay[1][s] = d;`
- `native_modules/spectral_reverb/reverb_engine.h:185` (ternary; uncertain)
  `const int step = size / overlap, positions = step < 16 ? step : 16;`
- `native_modules/spectral_reverb/reverb_engine.h:214` (if-assign; likely safety guard)
  `if (n > maxCam) n = maxCam;`
- `native_modules/spectral_reverb/reverb_engine.h:215` (if-assign; likely safety guard)
  `if (n < 32) n = 32;`
- `native_modules/spectral_reverb/reverb_engine.h:221` (if-assign; likely safety guard)
  `if (i < 0) i = 0;`
- `native_modules/spectral_reverb/reverb_engine.h:230` (if-assign; uncertain)
  `if (r < 1) r = 1;`
- `native_modules/spectral_reverb/reverb_engine.h:290` (clamp01; likely param clamp)
  `width = (float)soemdsp::math::clamp01(s.width);`
- `native_modules/spectral_reverb/reverb_engine.h:300` (ternary; uncertain)
  `preFrames = d < 0 ? 0 : d > cap ? cap : d;`
- `native_modules/spectral_reverb/reverb_engine.h:346` (clamp01; likely param clamp)
  `const float split = splitOn ? (float)soemdsp::math::clamp01(s.split) : 0.0f;`
- `native_modules/spectral_reverb/reverb_engine.h:392` (if-assign; uncertain)
  `if (tonalBlend[k] < 0) tonalBlend[k] = 0; if (tonalBlend[k] > 1) tonalBlend[k] = 1;`
- `native_modules/spectral_reverb/reverb_engine.h:518` (clamp01; likely param clamp)
  `mix = soemdsp::math::clamp01(mix);`
- `native_modules/spectral_reverb/reverb_engine.h:541` (clamp01; likely param clamp)
  `const double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, soemdsp::math::clamp01(mix), bypass, right,`
- `native_modules/spectral_reverb/spectral_reverb.cpp:51` (ternary; likely param clamp)
  `next.decay = decay > .001 ? decay : .001;`
- `native_modules/spectral_reverb/spectral_reverb.cpp:52` (clamp01; uncertain)
  `next.damping = soemdsp::math::clamp01(damping);`
- `native_modules/spectral_reverb/spectral_reverb.cpp:53` (ternary; uncertain)
  `next.dampHz = dampHz > 1 ? dampHz : 1;`
- `native_modules/spectral_reverb/spectral_reverb.cpp:54` (ternary; uncertain)
  `next.preDelayMs = preDelayMs > 0 ? preDelayMs : 0;`
- `native_modules/spectral_reverb/spectral_reverb.cpp:55` (ternary; uncertain)
  `next.buildMs = buildMs > 0 ? buildMs : 0;`
- `native_modules/spectral_reverb/spectral_reverb.cpp:56` (clamp01; likely param clamp)
  `next.width = soemdsp::math::clamp01(width);`
- `native_modules/spectral_reverb/spectral_reverb.cpp:57` (ternary; likely param clamp)
  `next.spread = spread > 0 ? spread : 0;`
- `native_modules/spectral_reverb/spectral_reverb.cpp:58` (clamp01; uncertain)
  `next.diffusion = soemdsp::math::clamp01(diffusion);`
- `native_modules/spectral_reverb/spectral_reverb.cpp:59` (clamp01; uncertain)
  `next.split = soemdsp::math::clamp01(split);`

### `native_modules/gravity_walker` (23)

- `native_modules/gravity_walker/gravity_walker.cpp:70` (clamp_int; likely safety guard)
  `static int clamp_int(double v, int lo, int hi) {`
- `native_modules/gravity_walker/gravity_walker.cpp:72` (if-assign; likely safety guard)
  `if (n < lo) n = lo;`
- `native_modules/gravity_walker/gravity_walker.cpp:73` (if-assign; likely safety guard)
  `if (n > hi) n = hi;`
- `native_modules/gravity_walker/gravity_walker.cpp:78` (if-return; uncertain)
  `if (m < 0) return 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:79` (if-return; uncertain)
  `if (m > 127) return 127;`
- `native_modules/gravity_walker/gravity_walker.cpp:119` (if-assign; uncertain)
  `if (oct > 8) oct = 8;`
- `native_modules/gravity_walker/gravity_walker.cpp:121` (if-assign; uncertain)
  `if (base < 0) base = 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:122` (if-assign; uncertain)
  `if (base > 127) base = 127;`
- `native_modules/gravity_walker/gravity_walker.cpp:189` (ternary; uncertain)
  `const int oct = octaves < 0 ? 0 : (octaves > 4 ? 4 : octaves);`
- `native_modules/gravity_walker/gravity_walker.cpp:216` (if-assign; uncertain)
  `if (o < 0) o = 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:217` (if-assign; uncertain)
  `if (o > 127) o = 127;`
- `native_modules/gravity_walker/gravity_walker.cpp:224` (if-return; likely safety guard)
  `if (n <= 0) return 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:241` (if-assign; uncertain)
  `if (s.degree < 0) s.degree = 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:242` (if-assign; uncertain)
  `if (s.degree >= s.poolCount) s.degree = s.poolCount - 1;`
- `native_modules/gravity_walker/gravity_walker.cpp:262` (ternary; uncertain)
  `const int jumpMax = half > 1 ? half : 1;`
- `native_modules/gravity_walker/gravity_walker.cpp:326` (if-assign; uncertain)
  `if (oct > 8) oct = 8;`
- `native_modules/gravity_walker/gravity_walker.cpp:328` (if-assign; uncertain)
  `if (base < 0) base = 0;`
- `native_modules/gravity_walker/gravity_walker.cpp:329` (if-assign; uncertain)
  `if (base > 127) base = 127;`
- `native_modules/gravity_walker/gravity_walker.cpp:359` (clamp; likely safety guard)
  `const double leapAmount = clamp(safe(leapIn), 0.0, 1.0);`
- `native_modules/gravity_walker/gravity_walker.cpp:360` (clamp; likely safety guard)
  `const double gravity = clamp(safe(gravityIn), 0.0, 1.0);`
- `native_modules/gravity_walker/gravity_walker.cpp:361` (clamp_int; uncertain)
  `const int oct = clamp_int(octavesIn, 0, 4);`
- `native_modules/gravity_walker/gravity_walker.cpp:362` (clamp_int; uncertain)
  `const int steps = clamp_int(stepsIn, 0, 128);`
- `native_modules/gravity_walker/gravity_walker.cpp:447` (if-assign; uncertain)
  `if (midi > 127) midi = 127;`

### `native_modules/filter_morph_oscillator` (22)

- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:112` (if-assign; uncertain)
  `if (a < 1.0) a = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:113` (if-assign; uncertain)
  `if (b < 1.0) b = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:173` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:174` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:176` (if-return; uncertain)
  `if (w >= 1.0) return 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:196` (if-assign; uncertain)
  `if (f > 20000.0) f = 20000.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:198` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:209` (if-assign; uncertain)
  `if (fc > 20000.0) fc = 20000.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:211` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:217` (if-assign; uncertain)
  `if (w0 > maxW) w0 = maxW;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:228` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:236` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:237` (if-assign; likely safety guard)
  `if (n > kMaxPoles) n = kMaxPoles;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:243` (if-assign; uncertain)
  `if (w < 0) w = 0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:244` (if-assign; uncertain)
  `if (w > 7) w = 7;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:389` (if-assign; uncertain)
  `if (amt > 1.0) amt = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:396` (if-assign; uncertain)
  `if (hi < f0) hi = f0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:397` (if-assign; uncertain)
  `if (hi > ny) hi = ny;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:406` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:410` (if-assign; uncertain)
  `if (fc < 1.0) fc = 1.0;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:411` (if-assign; uncertain)
  `if (fc > ny) fc = ny;`
- `native_modules/filter_morph_oscillator/filter_morph_oscillator.cpp:423` (if-assign; uncertain)
  `if (makeup > 8.0) makeup = 8.0;`

### `native_modules/spectral_osc` (22)

- `native_modules/spectral_osc/spectral_osc.cpp:158` (clampd; likely safety guard)
  `static double clampd(double x, double lo, double hi) {`
- `native_modules/spectral_osc/spectral_osc.cpp:160` (ternary; uncertain)
  `return x < lo ? lo : (x > hi ? hi : x);`
- `native_modules/spectral_osc/spectral_osc.cpp:217` (clampd; uncertain)
  `const double p = clampd(A, 0.001, 0.999);`
- `native_modules/spectral_osc/spectral_osc.cpp:226` (clampd; uncertain)
  `const double w = clampd(A, 0.001, 0.999);`
- `native_modules/spectral_osc/spectral_osc.cpp:233` (clampd; uncertain)
  `const double p = clampd(A, 0.001, 0.999);`
- `native_modules/spectral_osc/spectral_osc.cpp:241` (clampd; uncertain)
  `const double centerOct = 7.0 * clampd(A, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:242` (clampd; likely param clamp)
  `const double width = 0.1 + 2.9 * clampd(B, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:248` (clampd; uncertain)
  `const double spacing = dsp_exp2(1.0 + 4.0 * clampd(A, 0.0, 1.0));`
- `native_modules/spectral_osc/spectral_osc.cpp:249` (clampd; likely param clamp)
  `const double depth = clampd(B, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:267` (clampd; uncertain)
  `const double pos = clampd(B, 0.0, 1.0) * 12.0;`
- `native_modules/spectral_osc/spectral_osc.cpp:269` (if-assign; likely safety guard)
  `if (i > 11) i = 11;`
- `native_modules/spectral_osc/spectral_osc.cpp:320` (clampd; uncertain)
  `const double sharp = clampd(A, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:332` (clampd; uncertain)
  `const double st = clampd(A, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:354` (clampd; uncertain)
  `const double v = clampd(s, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:360` (clampd; uncertain)
  `const double G = clampd(gibbs, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:412` (if-assign; uncertain)
  `if (v < 0) v = 0;`
- `native_modules/spectral_osc/spectral_osc.cpp:462` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/spectral_osc/spectral_osc.cpp:463` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/spectral_osc/spectral_osc.cpp:536` (clampd; uncertain)
  `st->tA = clampd(A, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:537` (clampd; uncertain)
  `st->tB = clampd(B, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:538` (clampd; uncertain)
  `st->tG = clampd(gibbs, 0.0, 1.0);`
- `native_modules/spectral_osc/spectral_osc.cpp:583` (if-assign; uncertain)
  `if (st.fadeLen < 1) st.fadeLen = 1;`

### `native_modules/vcvrack_superlove_filter` (22)

- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:107` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:121` (ternary; uncertain)
  `const double f = frequencyHz > 1.0e-12 ? frequencyHz : 1.0e-12;`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:128` (clamp; uncertain)
  `const double t = clamp(mf, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:131` (clamp; uncertain)
  `return soft_acos(clamp(dsp_sin(p * kTwoPi) * adjusted * scaling, -1.0, 1.0))`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:185` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:217` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:218` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:219` (clamp; uncertain)
  `const double n01 = clamp((noise01 == noise01) ? noise01 : 0.0, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/SuperLoveFilter.hpp:221` (clamp; uncertain)
  `const double cutoffHz = clamp(`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:65` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:79` (ternary; uncertain)
  `const double f = frequencyHz > 1.0e-12 ? frequencyHz : 1.0e-12;`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:86` (clamp; uncertain)
  `const double t = clamp(mf, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:90` (clamp; uncertain)
  `return soft_acos(clamp(dsp_sin(p * kTwoPi) * adjusted * scaling, -1.0, 1.0))`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:143` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:183` (if-assign; uncertain)
  `if (rampN < 1) rampN = 1;`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:192` (if-return; uncertain)
  `if (panel <= 0) return 0;`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:229` (ternary; likely param clamp)
  `seed_mix(seed_param_u32(seed), kSeedNoise, (unsigned int)(lane < 0 ? 0 : lane))`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:247` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:248` (clamp; likely param clamp)
  `double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:249` (clamp; likely param clamp)
  `const double driveGain = clamp(drive, 0.0, 4.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:250` (clamp; uncertain)
  `const double n01 = clamp((noise01 == noise01) ? noise01 : 0.0, 0.0, 1.0);`
- `native_modules/vcvrack_superlove_filter/vcvrack_superlove_filter.cpp:257` (clamp; uncertain)
  `const double cutoffHz = clamp(`

### `native_modules/vactrol_envelope` (20)

- `native_modules/vactrol_envelope/vactrol_envelope.cpp:170` (ternary; uncertain)
  `double samples = seconds * (sampleRate < 1.0 ? 1.0 : sampleRate);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:171` (if-assign; uncertain)
  `if (samples < 1.0) samples = 1.0;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:177` (clamp; likely param clamp)
  `return pow_pos(span, exponent * (clamp(level, 0.0, 1.0) - kReleaseRefLevel));`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:181` (clamp; likely param clamp)
  `const double raw01 = clamp(s.raw, 0.0, 1.0);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:182` (clamp; likely param clamp)
  `s.out = clamp(pow_pos(raw01, curve), 0.0, 1.0);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:183` (clamp; likely param clamp)
  `s.tone = clamp(pow_pos(raw01, fltCurve), 0.0, 1.0);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:205` (ternary; likely param clamp)
  `const double depth = memoryDepth > 0.0 ? memoryDepth : 0.0;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:212` (ternary; uncertain)
  `? (memoryCharge > 0.0 ? memoryCharge : 0.0)`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:213` (ternary; uncertain)
  `: (memoryDischarge > 0.0 ? memoryDischarge : 0.0);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:287` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:289` (ternary; uncertain)
  `const double safeAttack = s.shotAttack > 0.0 ? s.shotAttack : 0.0;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:290` (ternary; uncertain)
  `const double safeRelease = s.shotRelease > 0.0 ? s.shotRelease : 0.0;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:291` (ternary; uncertain)
  `const double safeCurve = s.shotCurve > 0.001 ? s.shotCurve : 0.001;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:292` (ternary; uncertain)
  `const double safeFltCurve = s.shotFltCurve > 0.001 ? s.shotFltCurve : 0.001;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:293` (ternary; uncertain)
  `const double bright = s.shotMemoryBright > 0.0 ? s.shotMemoryBright : 0.0;`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:294` (clamp; uncertain)
  `const double target = clamp(safeLight * (1.0 + bright * s.m), 0.0, 1.0);`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:301` (ternary; uncertain)
  `s.shotMemoryDepth > 0.0 ? s.shotMemoryDepth : 0.0,`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:302` (ternary; uncertain)
  `s.shotMemoryCharge > 0.0 ? s.shotMemoryCharge : 0.0,`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:303` (ternary; uncertain)
  `s.shotMemoryDischarge > 0.0 ? s.shotMemoryDischarge : 0.0,`
- `native_modules/vactrol_envelope/vactrol_envelope.cpp:304` (ternary; uncertain)
  `s.shotReleaseSpan > 0.0 ? s.shotReleaseSpan : 0.0,`

### `native_modules/crossover` (19)

- `native_modules/crossover/crossover.cpp:85` (if-return; uncertain)
  `if (order <= 2) return 2;`
- `native_modules/crossover/crossover.cpp:86` (if-return; uncertain)
  `if (order <= 4) return 4;`
- `native_modules/crossover/crossover.cpp:124` (if-assign; uncertain)
  `if (s < 1e-9) s = 1e-9;`
- `native_modules/crossover/crossover.cpp:131` (maxd; likely safety guard)
  `const double sr = maxd(1.0, rate);`
- `native_modules/crossover/crossover.cpp:132` (clamp; uncertain)
  `const double f = clamp(f0, 1e-9, sr * 0.49);`
- `native_modules/crossover/crossover.cpp:133` (clamp; uncertain)
  `const double q = clamp(Q, 0.05, 100.0);`
- `native_modules/crossover/crossover.cpp:150` (maxd; likely safety guard)
  `const double sr = maxd(1.0, rate);`
- `native_modules/crossover/crossover.cpp:151` (clamp; uncertain)
  `const double f = clamp(f0, 1e-9, sr * 0.49);`
- `native_modules/crossover/crossover.cpp:152` (clamp; uncertain)
  `const double q = clamp(Q, 0.05, 100.0);`
- `native_modules/crossover/crossover.cpp:169` (maxd; likely safety guard)
  `const double sr = maxd(1.0, rate);`
- `native_modules/crossover/crossover.cpp:170` (clamp; uncertain)
  `const double f = clamp(f0, 0.0, sr * 0.49);`
- `native_modules/crossover/crossover.cpp:196` (maxd; likely safety guard)
  `const double f = maxd(1e-3, safe(fc));`
- `native_modules/crossover/crossover.cpp:197` (maxd; likely safety guard)
  `const double sr = maxd(1.0, rate);`
- `native_modules/crossover/crossover.cpp:202` (maxd; uncertain)
  `&& dsp_fabs(prevF - f) <= maxd(0.05, prevF * 1e-4)) {`
- `native_modules/crossover/crossover.cpp:261` (maxd; likely safety guard)
  `dest[i] = maxd(0.0, safe(freqs[i]));`
- `native_modules/crossover/crossover.cpp:372` (clamp_int; uncertain)
  `const int n = clamp_int(bandCount, 2, 6);`
- `native_modules/crossover/crossover.cpp:409` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/crossover/crossover.cpp:424` (clamp_int; uncertain)
  `const int i = clamp_int(bandIndex, 0, s.bandCount - 1);`
- `native_modules/crossover/crossover.cpp:432` (clamp_int; uncertain)
  `const int i = clamp_int(bandIndex, 0, s.bandCount - 1);`

### `native_modules/flower_child_filter_rev3` (19)

- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:31` (clamp; uncertain)
  `double w = clamp(kTwoPi * cutoffHz / sampleRate, 1e-9, kPi * 0.98);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:86` (if-assign; uncertain)
  `if (sqrtVal < 1e-12) sqrtVal = 1e-12;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:105` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:160` (if-assign; uncertain)
  `if (f > 20000.0) f = 20000.0;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:162` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:187` (if-assign; uncertain)
  `if (a < 1.0) a = 1.0;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:188` (if-assign; uncertain)
  `if (b < 1.0) b = 1.0;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:217` (if-assign; uncertain)
  `if (amt > 1.0) amt = 1.0;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:228` (if-assign; uncertain)
  `if (hi < f0) hi = f0;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:229` (if-assign; uncertain)
  `if (hi > ny) hi = ny;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:290` (ternary; uncertain)
  `(unsigned int)(lane < 0 ? 0 : lane)`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:311` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:312` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:343` (clamp; uncertain)
  `double in = s.hardFeedback + clamp(-1.0 * input, -clipLevel, clipLevel);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:371` (ternary; uncertain)
  `const double cappedTarget = reso < cap ? reso : cap;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:375` (clamp11; uncertain)
  `double inputSignal = clamp11(-input) * 0.036;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:417` (ternary; uncertain)
  `const double cappedTarget = reso < cap ? reso : cap;`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:425` (clamp; uncertain)
  `const double freqNorm = clamp((hz_to_midi(carrierHz) - 3.0) / (161.0 - 3.0), 0.0, 1.0);`
- `native_modules/flower_child_filter_rev3/flower_child_filter_rev3.cpp:431` (clamp; uncertain)
  `double inputSignal = clamp(-input, -clampLimit, clampLimit);`

### `native_modules/raster_rgb` (18)

- `native_modules/raster_rgb/raster_rgb.cpp:50` (clamp01; likely safety guard)
  `static double clamp01(double x) {`
- `native_modules/raster_rgb/raster_rgb.cpp:52` (if-return; uncertain)
  `if (x > 1.0) return 1.0;`
- `native_modules/raster_rgb/raster_rgb.cpp:63` (if-return; uncertain)
  `if (base <= 0.0) return 0.0;`
- `native_modules/raster_rgb/raster_rgb.cpp:68` (clamp01; uncertain)
  `const double t = clamp01(x);`
- `native_modules/raster_rgb/raster_rgb.cpp:82` (clamp01; uncertain)
  `double y = clamp01(x) * mag;`
- `native_modules/raster_rgb/raster_rgb.cpp:83` (if-assign; uncertain)
  `if (y > 1.0) y = 1.0;`
- `native_modules/raster_rgb/raster_rgb.cpp:117` (clamp01; uncertain)
  `r = clamp01(channel(1.0 / 3.0));`
- `native_modules/raster_rgb/raster_rgb.cpp:118` (clamp01; uncertain)
  `g = clamp01(channel(0.0));`
- `native_modules/raster_rgb/raster_rgb.cpp:119` (clamp01; uncertain)
  `b = clamp01(channel(-1.0 / 3.0));`
- `native_modules/raster_rgb/raster_rgb.cpp:143` (clamp11; uncertain)
  `const double c = clamp11(x);`
- `native_modules/raster_rgb/raster_rgb.cpp:146` (clamp01; uncertain)
  `return clamp01(x);`
- `native_modules/raster_rgb/raster_rgb.cpp:163` (clamp01; uncertain)
  `double R = bipolar ? as_video01(r) : clamp01(r);`
- `native_modules/raster_rgb/raster_rgb.cpp:164` (clamp01; uncertain)
  `double G = bipolar ? as_video01(g) : clamp01(g);`
- `native_modules/raster_rgb/raster_rgb.cpp:165` (clamp01; uncertain)
  `double B = bipolar ? as_video01(b) : clamp01(b);`
- `native_modules/raster_rgb/raster_rgb.cpp:166` (clamp01; uncertain)
  `const double inv = clamp01(invert);`
- `native_modules/raster_rgb/raster_rgb.cpp:175` (clamp01; uncertain)
  `R = clamp01(R);`
- `native_modules/raster_rgb/raster_rgb.cpp:176` (clamp01; uncertain)
  `G = clamp01(G);`
- `native_modules/raster_rgb/raster_rgb.cpp:177` (clamp01; uncertain)
  `B = clamp01(B);`

### `native_modules/velvet_noise` (18)

- `native_modules/velvet_noise/velvet_noise.cpp:218` (if-assign; likely param clamp)
  `if (length < 1) length = 1; // at most one event per sample (density above the sample rate)`
- `native_modules/velvet_noise/velvet_noise.cpp:220` (if-assign; uncertain)
  `if (s.remainder < 0.0) s.remainder = 0.0;`
- `native_modules/velvet_noise/velvet_noise.cpp:230` (if-assign; uncertain)
  `if (offR < 0) offR = 0;`
- `native_modules/velvet_noise/velvet_noise.cpp:287` (if-assign; uncertain)
  `if (dNext < floorNext) dNext = floorNext;`
- `native_modules/velvet_noise/velvet_noise.cpp:288` (if-assign; uncertain)
  `if (dNext < 1e-6) dNext = 1e-6;`
- `native_modules/velvet_noise/velvet_noise.cpp:296` (if-assign; uncertain)
  `if (dPrev < floorPrev) dPrev = floorPrev;`
- `native_modules/velvet_noise/velvet_noise.cpp:297` (if-assign; uncertain)
  `if (dPrev < 1e-6) dPrev = 1e-6;`
- `native_modules/velvet_noise/velvet_noise.cpp:410` (if-assign; uncertain)
  `if (dt < 1e-12) dt = 1e-12;`
- `native_modules/velvet_noise/velvet_noise.cpp:412` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/velvet_noise/velvet_noise.cpp:413` (if-assign; uncertain)
  `if (x > 0.999999999) x = 0.999999999;`
- `native_modules/velvet_noise/velvet_noise.cpp:511` (if-assign; likely param clamp)
  `if (shape < 0) shape = 0;`
- `native_modules/velvet_noise/velvet_noise.cpp:512` (if-assign; likely param clamp)
  `if (shape >= kShapeCount) shape = kShapeCount - 1;`
- `native_modules/velvet_noise/velvet_noise.cpp:516` (if-assign; likely param clamp)
  `if (spread < 0.0) spread = 0.0;`
- `native_modules/velvet_noise/velvet_noise.cpp:517` (if-assign; likely param clamp)
  `if (spread > 1.0) spread = 1.0;`
- `native_modules/velvet_noise/velvet_noise.cpp:533` (if-assign; uncertain)
  `if (fc > 0.5) fc = 0.5;`
- `native_modules/velvet_noise/velvet_noise.cpp:534` (if-assign; uncertain)
  `if (fc < 0.00002) fc = 0.00002;`
- `native_modules/velvet_noise/velvet_noise.cpp:536` (if-assign; uncertain)
  `if (lobes > 64.0) lobes = 64.0;`
- `native_modules/velvet_noise/velvet_noise.cpp:538` (if-assign; uncertain)
  `if (reach < 4.0) reach = 4.0;`

### `native_modules/sample_player` (17)

- `native_modules/sample_player/sample_player.cpp:165` (clamp; likely safety guard)
  `const double a = clamp(safe(start), 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:166` (clamp; likely safety guard)
  `const double b = clamp(safe(end), 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:177` (maxd; uncertain)
  `*span = maxd(kMinSpan, *endPhase - *startPhase);`
- `native_modules/sample_player/sample_player.cpp:189` (if-assign; likely safety guard)
  `if (index < 0.0) index = 0.0;`
- `native_modules/sample_player/sample_player.cpp:191` (if-assign; likely safety guard)
  `if (index > maxIndex) index = maxIndex;`
- `native_modules/sample_player/sample_player.cpp:194` (if-assign; likely safety guard)
  `if (i1 >= frames) i1 = frames - 1;`
- `native_modules/sample_player/sample_player.cpp:212` (if-return; uncertain)
  `if (v <= 0.0) return 0.0;`
- `native_modules/sample_player/sample_player.cpp:213` (if-return; uncertain)
  `if (v >= 1.0) return 1.0;`
- `native_modules/sample_player/sample_player.cpp:314` (clamp; likely safety guard)
  `const double startPhase = clamp(safe(start), 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:315` (clamp; likely safety guard)
  `const double endPhase = clamp(safe(end), 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:319` (clamp; likely safety guard)
  `const double loopStartPhase = clamp(safe(loopStart), rangeStart, rangeEnd);`
- `native_modules/sample_player/sample_player.cpp:338` (if-assign; uncertain)
  `if (mode < kModeOneShot) mode = kModeOneShot;`
- `native_modules/sample_player/sample_player.cpp:339` (if-assign; uncertain)
  `if (mode > kModeLoop) mode = kModeLoop;`
- `native_modules/sample_player/sample_player.cpp:370` (clamp; likely param clamp)
  `st.lastPhase = clamp(st.phase, 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:379` (clamp; likely param clamp)
  `const double boundedPhase = clamp(st.phase, 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:383` (clamp; likely safety guard)
  `const double amp = st.velocity * clamp(safe(amplitude), 0.0, 1.0);`
- `native_modules/sample_player/sample_player.cpp:401` (clamp; uncertain)
  `st.phase = clamp(nextPhase, startPhase, endPhase);`

### `native_modules/soft_clipper` (17)

- `native_modules/soft_clipper/soft_clipper.cpp:55` (if-assign; uncertain)
  `if (thr > 1.0) thr = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:58` (if-assign; uncertain)
  `if (kn > 1.0) kn = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:60` (ternary; uncertain)
  `const double span = headroom > 1.0e-6 ? headroom : 1.0e-6;`
- `native_modules/soft_clipper/soft_clipper.cpp:75` (if-assign; uncertain)
  `if (thr > 1.0) thr = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:78` (if-assign; uncertain)
  `if (kn > 1.0) kn = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:151` (if-assign; uncertain)
  `if (t > 1.0) t = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:154` (if-assign; uncertain)
  `if (k > 1.0) k = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:167` (ternary; uncertain)
  `const double span = headroom > 1.0e-6 ? headroom : 1.0e-6;`
- `native_modules/soft_clipper/soft_clipper.cpp:228` (if-assign; uncertain)
  `if (ch < 0) ch = 0;`
- `native_modules/soft_clipper/soft_clipper.cpp:229` (if-assign; uncertain)
  `if (ch > 2) ch = 2;`
- `native_modules/soft_clipper/soft_clipper.cpp:359` (if-assign; uncertain)
  `if (thr > 1.0) thr = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:362` (if-assign; uncertain)
  `if (kn > 1.0) kn = 1.0;`
- `native_modules/soft_clipper/soft_clipper.cpp:376` (if-assign; uncertain)
  `if (ch < 0) ch = 0;`
- `native_modules/soft_clipper/soft_clipper.cpp:377` (if-assign; uncertain)
  `if (ch > 2) ch = 2;`
- `native_modules/soft_clipper/soft_clipper.cpp:378` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/soft_clipper/soft_clipper.cpp:387` (ternary; uncertain)
  `int ch = channel < 0 ? 0 : (channel > 2 ? 2 : channel);`
- `native_modules/soft_clipper/soft_clipper.cpp:393` (ternary; uncertain)
  `int ch = channel < 0 ? 0 : (channel > 2 ? 2 : channel);`

### `native_modules/arp` (16)

- `native_modules/arp/arp.cpp:68` (if-assign; uncertain)
  `if (m < 0) m = 0;`
- `native_modules/arp/arp.cpp:69` (if-assign; uncertain)
  `if (m > 4) m = 4;`
- `native_modules/arp/arp.cpp:75` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/arp/arp.cpp:76` (if-assign; likely safety guard)
  `if (n > 128) n = 128;`
- `native_modules/arp/arp.cpp:134` (if-assign; likely safety guard)
  `if (s.index < 0) s.index = 0;`
- `native_modules/arp/arp.cpp:135` (if-assign; likely safety guard)
  `if (s.index >= n) s.index = n - 1;`
- `native_modules/arp/arp.cpp:166` (if-assign; uncertain)
  `if (next < 0) next = 0;`
- `native_modules/arp/arp.cpp:238` (if-assign; uncertain)
  `if (o < -4) o = -4;`
- `native_modules/arp/arp.cpp:239` (if-assign; uncertain)
  `if (o > 4) o = 4;`
- `native_modules/arp/arp.cpp:245` (if-assign; uncertain)
  `if (o < 0) o = 0;`
- `native_modules/arp/arp.cpp:246` (if-assign; uncertain)
  `if (o > 127) o = 127;`
- `native_modules/arp/arp.cpp:252` (if-return; likely safety guard)
  `if (n <= 0) return 0;`
- `native_modules/arp/arp.cpp:260` (if-assign; uncertain)
  `if (midi < 0) midi = 0;`
- `native_modules/arp/arp.cpp:261` (if-assign; uncertain)
  `if (midi > 127) midi = 127;`
- `native_modules/arp/arp.cpp:403` (ternary; uncertain)
  `gate = (s.samplesSinceStep < (open > 1.0 ? open : 1.0)) ? 1.0 : 0.0;`
- `native_modules/arp/arp.cpp:418` (if-assign; uncertain)
  `if (midi > 127) midi = 127;`

### `native_modules/chorus` (16)

- `native_modules/chorus/chorus.cpp:74` (if-assign; uncertain)
  `if (f < 0.0) f = 0.0;`
- `native_modules/chorus/chorus.cpp:76` (if-assign; uncertain)
  `if (f > ny) f = ny;`
- `native_modules/chorus/chorus.cpp:82` (if-assign; uncertain)
  `if (delaySamples > maxDelay) delaySamples = maxDelay;`
- `native_modules/chorus/chorus.cpp:83` (if-assign; uncertain)
  `if (delaySamples < 1.0) delaySamples = 1.0;`
- `native_modules/chorus/chorus.cpp:184` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/chorus/chorus.cpp:185` (if-assign; likely safety guard)
  `if (n > kMaxVoices) n = kMaxVoices;`
- `native_modules/chorus/chorus.cpp:211` (clamp; likely safety guard)
  `const double ra = clamp(safe(randomAmp), 0.0, 1.0);`
- `native_modules/chorus/chorus.cpp:219` (if-assign; uncertain)
  `if (inc > 0.5) inc = 0.5;`
- `native_modules/chorus/chorus.cpp:220` (if-assign; uncertain)
  `if (inc < -0.5) inc = -0.5;`
- `native_modules/chorus/chorus.cpp:223` (if-assign; uncertain)
  `if (smooth > 1.0) smooth = 1.0;`
- `native_modules/chorus/chorus.cpp:240` (clamp11; uncertain)
  `const double visualY = clamp11(y);`
- `native_modules/chorus/chorus.cpp:243` (clamp; uncertain)
  `st.lastDelay01[v] = clamp(0.5 + 0.5 * visualY, 0.0, 1.0);`
- `native_modules/chorus/chorus.cpp:272` (if-assign; uncertain)
  `if (mixW < 0.0) mixW = 0.0;`
- `native_modules/chorus/chorus.cpp:273` (if-assign; uncertain)
  `if (mixW > 1.0) mixW = 1.0;`
- `native_modules/chorus/chorus.cpp:283` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/chorus/chorus.cpp:284` (if-assign; likely safety guard)
  `if (n > kMaxVoices) n = kMaxVoices;`

### `native_modules/electro_hat` (16)

- `native_modules/electro_hat/electro_hat.cpp:130` (if-assign; uncertain)
  `if (s.rampLen < 1) s.rampLen = 1;`
- `native_modules/electro_hat/electro_hat.cpp:142` (mind; likely safety guard)
  `if (alg == kAlg808) return mind(k808Bp * octave_shift(tone), nyq);`
- `native_modules/electro_hat/electro_hat.cpp:143` (mind; likely safety guard)
  `if (alg == kAlg606) return mind(k606Bp * octave_shift(tone), nyq);`
- `native_modules/electro_hat/electro_hat.cpp:144` (mind; likely safety guard)
  `if (alg == kAlgFm) return mind(kFmHp * octave_shift(tone), nyq);`
- `native_modules/electro_hat/electro_hat.cpp:145` (mind; likely safety guard)
  `return mind(kNoiseBp * tune, nyq);`
- `native_modules/electro_hat/electro_hat.cpp:162` (mind; likely safety guard)
  `s.phC = phase_advance(s.phC, mind(fc, nyq), sr);`
- `native_modules/electro_hat/electro_hat.cpp:163` (mind; likely safety guard)
  `s.phM = phase_advance(s.phM, mind(fc * kFmModRatio, nyq), sr);`
- `native_modules/electro_hat/electro_hat.cpp:184` (mind; likely safety guard)
  `tpt_svf_setup_bandpass_const_peak(k, (2.0 * kPi) * mind(k808Bp * sh, nyq) / sr, k808BpQ);`
- `native_modules/electro_hat/electro_hat.cpp:186` (mind; likely safety guard)
  `tpt_svf_setup(k, (2.0 * kPi) * mind(k808Hp * sh, nyq) / sr, 1.4142135623730951, 0.0, 0.0, 1.0, 1.0);`
- `native_modules/electro_hat/electro_hat.cpp:189` (mind; likely safety guard)
  `tpt_svf_setup_bandpass_const_peak(k, (2.0 * kPi) * mind(k606Bp * sh, nyq) / sr, k606BpQ);`
- `native_modules/electro_hat/electro_hat.cpp:191` (mind; likely safety guard)
  `tpt_svf_setup(k, (2.0 * kPi) * mind(k606Hp * sh, nyq) / sr, 1.0 / k606HpQ, 0.0, 0.0, 1.0, 1.0);`
- `native_modules/electro_hat/electro_hat.cpp:196` (mind; likely safety guard)
  `tpt_svf_setup(k, (2.0 * kPi) * mind(kFmHp * octave_shift(tone), nyq) / sr, 1.4142135623730951, 0.0, 0.0, 1.0, 1.0);`
- `native_modules/electro_hat/electro_hat.cpp:200` (mind; likely safety guard)
  `const double fcN = mind(kNoiseBp * tune, nyq);`
- `native_modules/electro_hat/electro_hat.cpp:290` (clamp; likely safety guard)
  `const double nf = mind(clamp(safe(noiseFreq), 20.0, 20000.0), 0.45 * sr);`
- `native_modules/electro_hat/electro_hat.cpp:291` (clamp; likely safety guard)
  `const double nq = clamp(safe(noiseQ), 0.1, 50.0);`
- `native_modules/electro_hat/electro_hat.cpp:292` (clamp; likely safety guard)
  `const double ntilt = clamp(safe(noiseTilt), -1.0, 1.0);`

### `native_modules/pump_curve` (16)

- `native_modules/pump_curve/pump_curve.cpp:45` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/pump_curve/pump_curve.cpp:46` (if-assign; likely safety guard)
  `if (n > 3) n = 3;`
- `native_modules/pump_curve/pump_curve.cpp:52` (if-return; uncertain)
  `if (x > 1.0) return 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:59` (if-assign; uncertain)
  `if (d > 48.0) d = 48.0;`
- `native_modules/pump_curve/pump_curve.cpp:62` (if-assign; uncertain)
  `if (k > 1.0) k = 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:67` (if-return; uncertain)
  `if (r <= 1.0) return 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:101` (if-assign; uncertain)
  `if (remaining < 0.0) remaining = 0.0;`
- `native_modules/pump_curve/pump_curve.cpp:102` (if-assign; uncertain)
  `if (remaining > 1.0) remaining = 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:106` (ternary; likely param clamp)
  `const double gDb = soemdsp::math::amp_to_db(gain < 1.0e-12 ? 1.0e-12 : gain);`
- `native_modules/pump_curve/pump_curve.cpp:107` (ternary; uncertain)
  `const double tDb = soemdsp::math::amp_to_db(target < 1.0e-12 ? 1.0e-12 : target);`
- `native_modules/pump_curve/pump_curve.cpp:109` (if-assign; uncertain)
  `if (next < 0.0) next = 0.0;`
- `native_modules/pump_curve/pump_curve.cpp:110` (if-assign; uncertain)
  `if (next > 1.0) next = 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:114` (if-assign; uncertain)
  `if (next < 0.0) next = 0.0;`
- `native_modules/pump_curve/pump_curve.cpp:115` (if-assign; uncertain)
  `if (next > 1.0) next = 1.0;`
- `native_modules/pump_curve/pump_curve.cpp:240` (if-assign; uncertain)
  `if (env < 0.0) env = 0.0;`
- `native_modules/pump_curve/pump_curve.cpp:241` (if-assign; uncertain)
  `if (env > 1.0) env = 1.0;`

### `native_modules/sabrina_reverb` (16)

- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:276` (if-assign; uncertain)
  `if (whato2 < 0.0) whato2 = 0.0;`
- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:277` (if-assign; uncertain)
  `if (whato2 > 360.0) whato2 = 360.0;`
- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:359` (if-assign; uncertain)
  `if (aWidth < 100) aWidth = 100;`
- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:377` (if-assign; uncertain)
  `if (whato < 0.0) whato = 0.0;`
- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:378` (if-assign; uncertain)
  `if (whato > 360.0) whato = 360.0;`
- `native_modules/sabrina_reverb/originalcode/Sabrina.cpp:404` (if-assign; uncertain)
  `if (nWidth < 100) nWidth = 100;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:164` (ternary; uncertain)
  `delay.modSpeed = (1.0 / (seconds > 0.000001 ? seconds : 0.000001)) / sampleRate;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:248` (clamp; likely safety guard)
  `delay.buffer[delay.driver] = static_cast<float>(clamp((0.0 - safeInput) - delayed * delay.feedback, -16.0, 16.0));`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:435` (ternary; uncertain)
  `return offset > limit ? limit : offset;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:617` (clamp; uncertain)
  `state.ch0 = clamp(left, -16.0, 16.0);`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:622` (clamp; uncertain)
  `state.ch1 = clamp(right, -16.0, 16.0);`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:806` (if-assign; uncertain)
  `if (recycle > 1.0) recycle = 1.0;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:807` (if-assign; uncertain)
  `if (diffusionAmount > 1.0) diffusionAmount = 1.0;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:871` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:962` (ternary; uncertain)
  `const double sr = state.sampleRate > 1.0 ? state.sampleRate : 1.0;`
- `native_modules/sabrina_reverb/sabrina_reverb.cpp:967` (if-assign; uncertain)
  `if (t < 0.0) t = 0.0;`

### `native_modules/softpop_oscillator` (16)

- `native_modules/softpop_oscillator/softpop_core.h:84` (if-assign; uncertain)
  `if (c < kColorWhite) c = kColorWhite;`
- `native_modules/softpop_oscillator/softpop_core.h:85` (if-assign; uncertain)
  `if (c > kColorViolet) c = kColorViolet;`
- `native_modules/softpop_oscillator/softpop_core.h:90` (clamp; likely param clamp)
  `return kQMax * pow_pos_d(kQMin / kQMax, clamp(width, 0.0, 1.0));`
- `native_modules/softpop_oscillator/softpop_core.h:153` (clamp; uncertain)
  `const double w = clamp(xp, -kModClamp, kModClamp);`
- `native_modules/softpop_oscillator/softpop_core.h:156` (clamp; uncertain)
  `n.na = clamp(xa, -kModClamp, kModClamp);`
- `native_modules/softpop_oscillator/softpop_core.h:202` (if-assign; likely safety guard)
  `if (i < 0) i = 0;`
- `native_modules/softpop_oscillator/softpop_core.h:203` (if-assign; likely safety guard)
  `if (i >= kDisplayBins) i = kDisplayBins - 1;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:130` (if-return; uncertain)
  `if (mean < 2.0) return 2.0;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:171` (ternary; uncertain)
  `const double steps = v.lenNow >= 1.0 ? v.lenNow : 1.0;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:260` (ternary; uncertain)
  `return w < 1.0 ? w : 1.0;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:320` (ternary; uncertain)
  `const double mc = m > 0.0 ? (m < 1.0 ? m : 1.0) : 0.0;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:322` (ternary; uncertain)
  `s.sqShape = 1.0 - __builtin_sqrt(cs > 0.0 ? cs : 0.0);`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:324` (ternary; uncertain)
  `s.ellB = m > 0.0 ? __builtin_sqrt(m < 1.0 ? m : 1.0) : 0.0;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:347` (if-assign; likely safety guard)
  `if (f > nyq) f = nyq;`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:361` (ternary; uncertain)
  `ch.pitch = 69.0 + 12.0 * (dsp_ln((af > 1.0e-9 ? af : 1.0e-9) / 440.0) * 1.4426950408889634);`
- `native_modules/softpop_oscillator/softpop_oscillator.cpp:393` (ternary; uncertain)
  `x = ellipsoid_sym(ph, s.ellB > bMin ? s.ellB : bMin);`

### `native_modules/additive_osc` (15)

- `native_modules/additive_osc/additive_osc.cpp:72` (maxd; likely safety guard)
  `const long long n64 = (long long)maxd(1.0, dsp_floor(harmonic));`
- `native_modules/additive_osc/additive_osc.cpp:75` (clamp; likely param clamp)
  `const double mod = clamp(morph, 0.0, 1.0);`
- `native_modules/additive_osc/additive_osc.cpp:160` (clamp; uncertain)
  `const double peak = clamp(mod, 0.001, 0.999);`
- `native_modules/additive_osc/additive_osc.cpp:185` (maxd; uncertain)
  `const long long octaves = (long long)maxd(2.0, dsp_floor(2.0 + mod * 11.0));`
- `native_modules/additive_osc/additive_osc.cpp:218` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/additive_osc/additive_osc.cpp:221` (clamp; likely safety guard)
  `const int maxHarmonics = (int)clamp(roundd(safe(harmonics)), 1.0, (double)kHardMaxHarmonics);`
- `native_modules/additive_osc/additive_osc.cpp:223` (if-assign; uncertain)
  `if (wf < 0) wf = 0;`
- `native_modules/additive_osc/additive_osc.cpp:225` (clamp; likely safety guard)
  `const double safeMorph = clamp(safe(morph), 0.0, 1.0);`
- `native_modules/additive_osc/additive_osc.cpp:226` (clamp; likely safety guard)
  `const double safeHarmonicPhaseAdd = clamp(safe(harmonicPhaseAdd), 0.0, 1.0);`
- `native_modules/additive_osc/additive_osc.cpp:227` (clamp; likely safety guard)
  `const double safeHarmonicPhaseMultiply = clamp(safe(harmonicPhaseMultiply), 0.0, 4.0);`
- `native_modules/additive_osc/additive_osc.cpp:229` (maxd; likely safety guard)
  `const double nyquist = maxd(1.0, rate * 0.5);`
- `native_modules/additive_osc/additive_osc.cpp:230` (clamp; likely safety guard)
  `const double safeDampingFilterFrequency = clamp(default_if_zero(safe(dampingFilterFrequency), 20000.0), 1.0, nyquist);`
- `native_modules/additive_osc/additive_osc.cpp:233` (maxd, mind; likely safety guard)
  `const int harmonicLimit = (int)maxd(1.0, mind((double)maxHarmonics, dsp_floor(mind(20000.0, rate * 0.45) / maxd(1.0, absFrequency))));`
- `native_modules/additive_osc/additive_osc.cpp:239` (clamp; uncertain)
  `const double dampingX = clamp((absFrequency * (double)harmonic) / safeDampingFilterFrequency, 0.0, 1.0);`
- `native_modules/additive_osc/additive_osc.cpp:259` (maxd; likely safety guard)
  `return safe((total / maxd(1.0, norm * 0.72)) * safeLevel);  // no +-1 output clamp: Level scales past 1`

### `native_modules/ellipsoid_decay` (15)

- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:61` (ternary; uncertain)
  `static double unit01(double v) { return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v); }`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:62` (ternary; uncertain)
  `static double bi11(double v) { return v < -1.0 ? -1.0 : (v > 1.0 ? 1.0 : v); }`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:66` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:67` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:78` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:79` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:96` (if-return; uncertain)
  `if (p <= 0.0) return 0.0;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:112` (ternary; uncertain)
  `return x < 0.0 ? 0.0 : (x > 1.0 ? 1.0 : x);`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:189` (maxd; uncertain)
  `s.height = maxd(1.0e-6, dynamic_trigger_velocity());`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:190` (maxd; likely safety guard)
  `s.latchedAttack = maxd(0.0, safe(attackTime));`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:195` (maxd; likely safety guard)
  `const double aT = latch ? s.latchedAttack : maxd(0.0, safe(attackTime));`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:200` (if-assign; uncertain)
  `if (c > st) c = st;`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:214` (maxd; likely safety guard)
  `const double aT = maxd(1.0e-6, latch ? s.latchedAttack : maxd(0.0, safe(attackTime)));`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:223` (maxd; likely safety guard)
  `const double dur = maxd(1.0e-6, latch ? s.latchedDuration : safe(duration));`
- `native_modules/ellipsoid_decay/ellipsoid_decay.cpp:249` (ternary; likely param clamp)
  `const double p = s.phase < 0.0 ? 0.0 : (s.phase > 1.0 ? 1.0 : s.phase);`

### `native_modules/exp_adsr` (15)

- `native_modules/exp_adsr/exp_adsr.cpp:68` (mind, maxd; uncertain)
  `const double r = mind(100.0, maxd(1.0e-4, s));`
- `native_modules/exp_adsr/exp_adsr.cpp:70` (clamp; uncertain)
  `return clamp(t, 0.0, 1.0);`
- `native_modules/exp_adsr/exp_adsr.cpp:72` (clamp11; uncertain)
  `return clamp11(s);`
- `native_modules/exp_adsr/exp_adsr.cpp:78` (clamp; uncertain)
  `return clamp(s, -0.99, 0.99);`
- `native_modules/exp_adsr/exp_adsr.cpp:84` (maxd; uncertain)
  `s.stageDuration = maxd(0.0, duration);`
- `native_modules/exp_adsr/exp_adsr.cpp:94` (mind; uncertain)
  `t = mind(1.0, s.stageElapsed / s.stageDuration);`
- `native_modules/exp_adsr/exp_adsr.cpp:99` (maxd; uncertain)
  `s.stageDuration = maxd(0.0, newDuration);`
- `native_modules/exp_adsr/exp_adsr.cpp:119` (maxd; likely safety guard)
  `shot.delay = maxd(0.0, safe(delay));`
- `native_modules/exp_adsr/exp_adsr.cpp:120` (maxd; likely safety guard)
  `shot.attack = maxd(0.0, safe(attack));`
- `native_modules/exp_adsr/exp_adsr.cpp:122` (maxd; likely safety guard)
  `shot.decay = maxd(0.0, safe(decay));`
- `native_modules/exp_adsr/exp_adsr.cpp:123` (clamp; likely safety guard)
  `shot.sustain = clamp(safe(sustain), 0.0, 1.0);`
- `native_modules/exp_adsr/exp_adsr.cpp:124` (maxd; likely safety guard)
  `shot.release = maxd(0.0, safe(release));`
- `native_modules/exp_adsr/exp_adsr.cpp:131` (maxd; likely safety guard)
  `const double period = 1.0 / maxd(1.0, rate);`
- `native_modules/exp_adsr/exp_adsr.cpp:179` (mind; uncertain)
  `const double t = mind(1.0, s.stageElapsed / s.stageDuration);`
- `native_modules/exp_adsr/exp_adsr.cpp:233` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`

### `native_modules/noise_generator` (15)

- `native_modules/noise_generator/noise_generator.cpp:100` (clamp; likely param clamp)
  `const double t = clamp(shape, 0.0, 1.0);`
- `native_modules/noise_generator/noise_generator.cpp:138` (ternary; uncertain)
  `const double dev = deviation < 0.001 ? 0.001 : deviation;`
- `native_modules/noise_generator/noise_generator.cpp:225` (clamp11; likely param clamp)
  `const double l = clamp11(noise_color_sample_ext(s.left, s.leftExt, mode, mean, deviation, shape)) * level;`
- `native_modules/noise_generator/noise_generator.cpp:226` (clamp11; likely param clamp)
  `const double r = clamp11(noise_color_sample_ext(s.right, s.rightExt, mode, mean, deviation, shape)) * level;`
- `native_modules/noise_generator/noise_generator.cpp:238` (clamp11; likely param clamp)
  `l = clamp11(l) * level;`
- `native_modules/noise_generator/noise_generator.cpp:239` (clamp11; likely param clamp)
  `r = clamp11(r) * level;`
- `native_modules/noise_generator/noise_generator.cpp:285` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 6 ? 6 : mode);`
- `native_modules/noise_generator/noise_generator.cpp:286` (ternary; uncertain)
  `const double safeDev = deviation < 0.0 ? 0.0 : deviation;`
- `native_modules/noise_generator/noise_generator.cpp:287` (clamp; likely param clamp)
  `const double safeShape = clamp(shape, 0.0, 1.0);`
- `native_modules/noise_generator/noise_generator.cpp:288` (clamp11; likely param clamp)
  `s.lastLeft  = clamp11(noise_color_sample_ext(s.left,  s.leftExt,  safeMode, mean, safeDev, safeShape)) * level;`
- `native_modules/noise_generator/noise_generator.cpp:289` (clamp11; likely param clamp)
  `s.lastRight = clamp11(noise_color_sample_ext(s.right, s.rightExt, safeMode, mean, safeDev, safeShape)) * level;`
- `native_modules/noise_generator/noise_generator.cpp:337` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 6 ? 6 : mode);`
- `native_modules/noise_generator/noise_generator.cpp:338` (ternary; uncertain)
  `const double safeDev = deviation < 0.0 ? 0.0 : deviation;`
- `native_modules/noise_generator/noise_generator.cpp:339` (clamp; likely param clamp)
  `const double safeShape = clamp(shape, 0.0, 1.0);`
- `native_modules/noise_generator/noise_generator.cpp:340` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/ray_bouncer` (15)

- `native_modules/ray_bouncer/ray_bouncer.cpp:22` (ternary; uncertain)
  `return __builtin_sqrt(x < 0.0 ? 0.0 : x);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:67` (maxd; uncertain)
  `scale = maxd(1.0e-6, newScale);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:68` (maxd; uncertain)
  `ratio = maxd(1.0e-6, newRatio);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:310` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/ray_bouncer/ray_bouncer.cpp:311` (maxd; likely safety guard)
  `const double freq = maxd(0.0, safe(frequency));`
- `native_modules/ray_bouncer/ray_bouncer.cpp:315` (clamp; likely safety guard)
  `const double sx = clamp(safe(startX), -2.0, 2.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:316` (clamp; likely safety guard)
  `const double sy = clamp(safe(startY), -2.0, 2.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:317` (maxd; likely safety guard)
  `const double elSize = maxd(0.01, safe(size));`
- `native_modules/ray_bouncer/ray_bouncer.cpp:318` (maxd; likely safety guard)
  `const double elRatio = maxd(0.05, safe(aspect));`
- `native_modules/ray_bouncer/ray_bouncer.cpp:320` (clamp; likely safety guard)
  `const double elCx = clamp(safe(centerX), -2.0, 2.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:321` (clamp; likely safety guard)
  `const double elCy = clamp(safe(centerY), -2.0, 2.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:322` (maxd; likely safety guard)
  `const double mdRaw = maxd(0.0, safe(maxDistance));`
- `native_modules/ray_bouncer/ray_bouncer.cpp:325` (clamp; likely safety guard)
  `const double bendAmt = clamp(safe(bend), -4.0, 4.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:326` (clamp; likely safety guard)
  `const double bx = clamp(safe(xToY), -4.0, 4.0);`
- `native_modules/ray_bouncer/ray_bouncer.cpp:327` (clamp; likely safety guard)
  `const double by = clamp(safe(yToX), -4.0, 4.0);`

### `native_modules/blit_trigger` (14)

- `native_modules/blit_trigger/blit_trigger.cpp:116` (ternary; likely param clamp)
  `const int count = nLen > 0 ? (nLen < 256 ? nLen : 256) : 64;`
- `native_modules/blit_trigger/blit_trigger.cpp:130` (clamp; uncertain)
  `const double norm = clamp((a - s.accMin) / range, 0.0, 1.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:131` (clamp; likely param clamp)
  `return a + (norm - a) * clamp(amount, 0.0, 1.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:225` (maxd; likely safety guard)
  `const double hostRate = maxd(1.0, safe(sampleRate));`
- `native_modules/blit_trigger/blit_trigger.cpp:227` (clamp; likely safety guard)
  `const double sp = clamp(safe(spacing), 1.0, 1.0e6);`
- `native_modules/blit_trigger/blit_trigger.cpp:229` (clamp; likely safety guard)
  `const double shift = frac01(clamp(safe(loopShift), 0.0, 1.0));`
- `native_modules/blit_trigger/blit_trigger.cpp:231` (clamp; likely safety guard)
  `const double rotKnob = clamp(safe(rotate), 0.0, 1.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:235` (clamp; likely safety guard)
  `const double w = clamp(safe(gate), 1.0e-6, 64.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:236` (clamp; likely safety guard)
  `const int nLen = (int)(clamp(safe(length), 0.0, 4096.0) + 0.5);`
- `native_modules/blit_trigger/blit_trigger.cpp:238` (clamp; likely safety guard)
  `const double exAmt = clamp(safe(exaggerateAmount), 0.0, 1.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:243` (clamp, maxd; likely safety guard)
  `const double perHost = clamp(maxd(0.0, safe(rate)) * sp / hostRate, 0.0, 64.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:247` (clamp; likely safety guard)
  `const double sharp = clamp(safe(sharpness), 0.0, 1.0);`
- `native_modules/blit_trigger/blit_trigger.cpp:248` (maxd; uncertain)
  `const double unit = perHost >= 1.0 ? perHost : maxd(perHost, dsp_exp(sharp * dsp_ln(maxd(perHost, 1.0e-9))));`
- `native_modules/blit_trigger/blit_trigger.cpp:274` (maxd; likely safety guard)
  `const double loopLen = maxd(1.0, dsp_ceil((double)nLen * sp + rotNow));`

### `native_modules/chaosfly` (14)

- `native_modules/chaosfly/chaosfly.cpp:47` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/chaosfly/chaosfly.cpp:48` (if-assign; likely safety guard)
  `if (n > kMaxLpStages) n = kMaxLpStages;`
- `native_modules/chaosfly/chaosfly.cpp:65` (ternary; likely param clamp)
  `const double freq = frequencyHz < 0.0 ? 0.0 : frequencyHz;`
- `native_modules/chaosfly/chaosfly.cpp:68` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/chaosfly/chaosfly.cpp:77` (ternary; likely param clamp)
  `const double freq = frequencyHz < 0.0 ? 0.0 : frequencyHz;`
- `native_modules/chaosfly/chaosfly.cpp:80` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/chaosfly/chaosfly.cpp:182` (if-assign; uncertain)
  `if (lpHz > ny) lpHz = ny;`
- `native_modules/chaosfly/chaosfly.cpp:183` (if-assign; uncertain)
  `if (hpHz > ny) hpHz = ny;`
- `native_modules/chaosfly/chaosfly.cpp:188` (if-assign; uncertain)
  `if (mixMode < 0) mixMode = 0;`
- `native_modules/chaosfly/chaosfly.cpp:189` (if-assign; uncertain)
  `if (mixMode > 6) mixMode = 6;`
- `native_modules/chaosfly/chaosfly.cpp:191` (if-assign; uncertain)
  `if (hpPos < 0) hpPos = 0;`
- `native_modules/chaosfly/chaosfly.cpp:192` (if-assign; uncertain)
  `if (hpPos > 2) hpPos = 2;`
- `native_modules/chaosfly/chaosfly.cpp:201` (if-assign; likely param clamp)
  `if (pan < 0.0) pan = 0.0;`
- `native_modules/chaosfly/chaosfly.cpp:202` (if-assign; likely param clamp)
  `if (pan > 1.0) pan = 1.0;`

### `native_modules/ensemble` (14)

- `native_modules/ensemble/ensemble.cpp:56` (if-assign; uncertain)
  `if (f < 0.0) f = 0.0;`
- `native_modules/ensemble/ensemble.cpp:58` (if-assign; uncertain)
  `if (f > ny) f = ny;`
- `native_modules/ensemble/ensemble.cpp:79` (if-assign; uncertain)
  `if (delaySamples > maxDelay) delaySamples = maxDelay;`
- `native_modules/ensemble/ensemble.cpp:80` (if-assign; uncertain)
  `if (delaySamples < 1.0) delaySamples = 1.0;`
- `native_modules/ensemble/ensemble.cpp:198` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/ensemble/ensemble.cpp:199` (if-assign; likely safety guard)
  `if (n > kMaxVoices) n = kMaxVoices;`
- `native_modules/ensemble/ensemble.cpp:219` (clamp; likely safety guard)
  `const double spr = clamp(safe(spread), 0.0, 1.0);`
- `native_modules/ensemble/ensemble.cpp:220` (maxd; likely safety guard)
  `const double spd = maxd(0.0, safe(speedHz));`
- `native_modules/ensemble/ensemble.cpp:231` (clamp11; uncertain)
  `const double visualY = clamp11(y);`
- `native_modules/ensemble/ensemble.cpp:236` (clamp; uncertain)
  `st.lastDelay01[v] = clamp(0.5 + 0.5 * visualY, 0.0, 1.0);`
- `native_modules/ensemble/ensemble.cpp:264` (if-assign; uncertain)
  `if (mixW < 0.0) mixW = 0.0;`
- `native_modules/ensemble/ensemble.cpp:265` (if-assign; uncertain)
  `if (mixW > 1.0) mixW = 1.0;`
- `native_modules/ensemble/ensemble.cpp:275` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/ensemble/ensemble.cpp:276` (if-assign; likely safety guard)
  `if (n > kMaxVoices) n = kMaxVoices;`

### `native_modules/resonant_envelope` (14)

- `native_modules/resonant_envelope/resonant_envelope.cpp:109` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:110` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:118` (ternary; uncertain)
  `return n < 0 ? 0 : (n > maxChoice ? maxChoice : n);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:143` (ternary; uncertain)
  `const double root = sqrt_newton(disc > 0.0 ? disc : 0.0);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:153` (ternary; uncertain)
  `const double wd = omega0 * sqrt_newton(one > 0.0 ? one : 0.0);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:167` (ternary; uncertain)
  `const double root = sqrt_newton(disc > 0.0 ? disc : 0.0);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:169` (ternary; uncertain)
  `omega0 = sigma / (slow > 1e-9 ? slow : 1e-9);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:174` (if-assign; likely safety guard)
  `if (omega0 > cap) omega0 = cap;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:302` (ternary; uncertain)
  `s.scOut = sc < 0.0 ? 0.0 : (sc > 1.0 ? 1.0 : sc);`
- `native_modules/resonant_envelope/resonant_envelope.cpp:326` (if-assign; uncertain)
  `if (decay < kDecayMin) decay = kDecayMin;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:327` (if-assign; uncertain)
  `if (decay > kDecayMax) decay = kDecayMax;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:337` (if-assign; uncertain)
  `if (scale < kTrackMin) scale = kTrackMin;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:338` (if-assign; uncertain)
  `if (scale > kTrackMax) scale = kTrackMax;`
- `native_modules/resonant_envelope/resonant_envelope.cpp:389` (ternary; uncertain)
  `s.scOut = sc < 0.0 ? 0.0 : (sc > 1.0 ? 1.0 : sc);`

### `native_modules/resonant_follower` (14)

- `native_modules/resonant_follower/resonant_follower.cpp:83` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/resonant_follower/resonant_follower.cpp:84` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/resonant_follower/resonant_follower.cpp:92` (ternary; uncertain)
  `return n < 0 ? 0 : (n > maxChoice ? maxChoice : n);`
- `native_modules/resonant_follower/resonant_follower.cpp:117` (ternary; uncertain)
  `const double root = sqrt_newton(disc > 0.0 ? disc : 0.0);`
- `native_modules/resonant_follower/resonant_follower.cpp:127` (ternary; uncertain)
  `const double wd = omega0 * sqrt_newton(one > 0.0 ? one : 0.0);`
- `native_modules/resonant_follower/resonant_follower.cpp:141` (ternary; uncertain)
  `const double root = sqrt_newton(disc > 0.0 ? disc : 0.0);`
- `native_modules/resonant_follower/resonant_follower.cpp:143` (ternary; uncertain)
  `omega0 = sigma / (slow > 1e-9 ? slow : 1e-9);`
- `native_modules/resonant_follower/resonant_follower.cpp:148` (if-assign; likely safety guard)
  `if (omega0 > cap) omega0 = cap;`
- `native_modules/resonant_follower/resonant_follower.cpp:229` (if-assign; uncertain)
  `if (decay < kDecayMin) decay = kDecayMin;`
- `native_modules/resonant_follower/resonant_follower.cpp:230` (if-assign; uncertain)
  `if (decay > kDecayMax) decay = kDecayMax;`
- `native_modules/resonant_follower/resonant_follower.cpp:239` (if-assign; uncertain)
  `if (scale < kTrackMin) scale = kTrackMin;`
- `native_modules/resonant_follower/resonant_follower.cpp:240` (if-assign; uncertain)
  `if (scale > kTrackMax) scale = kTrackMax;`
- `native_modules/resonant_follower/resonant_follower.cpp:281` (if-assign; uncertain)
  `if (out < 0.0) out = 0.0;`
- `native_modules/resonant_follower/resonant_follower.cpp:292` (ternary; uncertain)
  `s.scOut = sc < 0.0 ? 0.0 : (sc > 1.0 ? 1.0 : sc);`

### `native_modules/robin_oscillator` (14)

- `native_modules/robin_oscillator/robin_oscillator.cpp:113` (if-return; uncertain)
  `if (mean < 2.0) return 2.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:176` (ternary; uncertain)
  `const double steps = voice.lenNow >= 1.0 ? voice.lenNow : 1.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:249` (if-assign; uncertain)
  `if (mean < 2.0) mean = 2.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:265` (if-assign; uncertain)
  `if (picked < 1.0) picked = 1.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:324` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:325` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:349` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:350` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:377` (if-return; uncertain)
  `if (m >= 1.0) return 1.0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:400` (if-assign; likely param clamp)
  `if (wave < 0) wave = 0;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:401` (if-assign; likely param clamp)
  `if (wave >= kWaveCount) wave = kWaveCount - 1;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:404` (if-assign; uncertain)
  `if (style < kFreqUpdateOnCycle) style = kFreqUpdateOnCycle;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:405` (if-assign; uncertain)
  `if (style > kFreqUpdateSnapRemaining) style = kFreqUpdateSnapRemaining;`
- `native_modules/robin_oscillator/robin_oscillator.cpp:560` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/snowflake` (14)

- `native_modules/snowflake/snowflake.cpp:123` (clamp_int; uncertain)
  `const int iters = clamp_int(iterations, 0, kMaxIter);`
- `native_modules/snowflake/snowflake.cpp:156` (clamp_int; likely safety guard)
  `const int idx = clamp_int(patternIndex, 0, kPatternCount - 1);`
- `native_modules/snowflake/snowflake.cpp:157` (clamp_int; uncertain)
  `const int iters = clamp_int(iterations, 0, kMaxIter);`
- `native_modules/snowflake/snowflake.cpp:238` (maxd; uncertain)
  `const double span = maxd(maxX - minX, maxd(maxY - minY, 1e-9));`
- `native_modules/snowflake/snowflake.cpp:253` (maxd; uncertain)
  `s.totalLength = maxd(sAcc, 1e-9);`
- `native_modules/snowflake/snowflake.cpp:264` (clamp_int; likely safety guard)
  `const int idx = clamp_int(patternIndex, 0, kPatternCount - 1);`
- `native_modules/snowflake/snowflake.cpp:265` (clamp_int; uncertain)
  `const int iters = clamp_int(iterations, 0, kMaxIter);`
- `native_modules/snowflake/snowflake.cpp:283` (clamp_int; uncertain)
  `int i = clamp_int(s.segIndex, 0, s.pointCount - 2);`
- `native_modules/snowflake/snowflake.cpp:293` (maxd; uncertain)
  `const double segLen = maxd(1e-12, b.s - a.s);`
- `native_modules/snowflake/snowflake.cpp:294` (clamp; uncertain)
  `const double t = clamp((target - a.s) / segLen, 0.0, 1.0);`
- `native_modules/snowflake/snowflake.cpp:302` (clamp; uncertain)
  `const double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/snowflake/snowflake.cpp:372` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/snowflake/snowflake.cpp:387` (maxd; uncertain)
  `s.phase = wrap01(s.phase + maxd(0.0, frequencyHz) / rate);`
- `native_modules/snowflake/snowflake.cpp:390` (clamp11; likely safety guard)
  `const double direction = clamp11(safe(directionArg));`

### `library/include/soemdsp/oscillator` (13)

- `library/include/soemdsp/oscillator/blit_saw.h:60` (ternary; uncertain)
  `const double p = periodSamples > 1.0e-6 ? periodSamples : 1.0e-6;`
- `library/include/soemdsp/oscillator/blit_saw.h:63` (if-assign; likely param clamp)
  `if (harmonics < 1.0) harmonics = 1.0;`
- `library/include/soemdsp/oscillator/blit_saw.h:74` (ternary; uncertain)
  `state = tmp * (leak > 0.0 ? leak : 0.0);`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:32` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:50` (if-assign; likely safety guard)
  `if (n < 0.0) n = 0.0;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:97` (ternary; uncertain)
  `const double safeHz = absHz > 1.0e-6 ? absHz : 1.0e-6;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:102` (if-assign; uncertain)
  `if (exactPartials < 1.0) exactPartials = 1.0;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:103` (if-assign; uncertain)
  `if (exactPartials > kMaxPartials) exactPartials = kMaxPartials;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:105` (ternary; uncertain)
  `double cap = partials < 1.0 ? 1.0 : partials;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:106` (if-assign; likely safety guard)
  `if (cap > kMaxPartials) cap = kMaxPartials;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:107` (if-assign; likely safety guard)
  `if (exactPartials > cap) exactPartials = cap;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:110` (if-assign; uncertain)
  `if (loPartials < 1.0) loPartials = 1.0;`
- `library/include/soemdsp/oscillator/dsf_sawmorph.h:123` (maxd; uncertain)
  `const double leak = maxd(0.0005, kTwoPi * safeHz / (20.0 * sr));`

### `native_modules/fractal_brownian_noise` (13)

- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:285` (ternary; uncertain)
  `const int safeSeed      = seedInt < 0 ? 0 : (seedInt > 16777215 ? 16777215 : seedInt);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:286` (ternary; uncertain)
  `const int safeOctaves   = octaves < 1 ? 1 : (octaves > 8 ? 8 : octaves);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:287` (ternary; uncertain)
  `const double safePers   = persistence < 0.0 ? 0.0 : (persistence > 0.99 ? 0.99 : persistence);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:288` (ternary; uncertain)
  `const double safeScale  = scale < 0.000001 ? 0.000001 : scale;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:289` (ternary; likely param clamp)
  `const double safeFreq   = frequency < 0.0 ? 0.0 : frequency;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:290` (ternary; uncertain)
  `const double safeRate   = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:366` (ternary; uncertain)
  `const int safeSeed = seedInt < 0 ? 0 : (seedInt > 16777215 ? 16777215 : seedInt);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:367` (ternary; uncertain)
  `const int safeOctaves = octaves < 1 ? 1 : (octaves > 8 ? 8 : octaves);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:368` (ternary; uncertain)
  `const double safePers = persistence < 0.0 ? 0.0 : (persistence > 0.99 ? 0.99 : persistence);`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:369` (ternary; uncertain)
  `const double safeScale = scale < 0.000001 ? 0.000001 : scale;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:370` (ternary; likely param clamp)
  `const double safeFreq = frequency < 0.0 ? 0.0 : frequency;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:371` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/fractal_brownian_noise/fractal_brownian_noise.cpp:372` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/noise_conv_reverb` (13)

- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:58` (if-return; uncertain)
  `if (v < lo) return lo;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:59` (if-return; uncertain)
  `if (v > hi) return hi;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:223` (if-assign; likely safety guard)
  `if (length > kMaxLengthSeconds) length = kMaxLengthSeconds;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:225` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:241` (if-assign; uncertain)
  `if (d < 4) d = 4;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:416` (ternary; uncertain)
  `const int use = n <= s.maxLen ? n : s.maxLen;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:426` (ternary; uncertain)
  `const int fadeN = fadeQuarter < fadeCap ? fadeQuarter : fadeCap;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:439` (if-assign; uncertain)
  `if (a > 1.0) a = 1.0;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:706` (if-assign; likely safety guard)
  `if (frames > kBlockMax) frames = kBlockMax;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:723` (if-assign; uncertain)
  `if (m < 0.0) m = 0.0;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:724` (if-assign; uncertain)
  `if (m > 1.0) m = 1.0;`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:823` (if-assign; uncertain)
  `if (s.warmRemaining <= 0) { s.warmRemaining = 0; s.fading = true; s.fade = 0.0; }`
- `native_modules/noise_conv_reverb/noise_conv_reverb.cpp:880` (if-assign; likely param clamp)
  `if (seed > 16777215.0) seed = 16777215.0;`

### `native_modules/random_clock` (13)

- `native_modules/random_clock/random_clock.cpp:52` (mind; uncertain)
  `const double low = mind(minSeconds, maxSeconds);`
- `native_modules/random_clock/random_clock.cpp:53` (maxd; uncertain)
  `const double high = maxd(minSeconds, maxSeconds);`
- `native_modules/random_clock/random_clock.cpp:54` (clamp; uncertain)
  `const double t = clamp(unit, 0.0, 1.0);`
- `native_modules/random_clock/random_clock.cpp:55` (maxd; likely safety guard)
  `return maxd(1.0, dsp_floor((low + (high - low) * t) * rate + 0.5));`
- `native_modules/random_clock/random_clock.cpp:120` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/random_clock/random_clock.cpp:121` (maxd; likely safety guard)
  `const double safeMin = maxd(0.0, safe(minSeconds));`
- `native_modules/random_clock/random_clock.cpp:122` (maxd; likely safety guard)
  `const double safeMax = maxd(0.0, safe(maxSeconds));`
- `native_modules/random_clock/random_clock.cpp:123` (clamp; likely safety guard)
  `const double safeDuty = clamp(safe(duty), 0.0, 1.0);`
- `native_modules/random_clock/random_clock.cpp:124` (maxd; likely safety guard)
  `const double safeTriggerTime = maxd(0.0, safe(triggerTime));`
- `native_modules/random_clock/random_clock.cpp:135` (maxd; likely safety guard)
  `s.remainingTriggerSamples = maxd(1.0, dsp_floor(safeTriggerTime * rate + 0.5));`
- `native_modules/random_clock/random_clock.cpp:142` (maxd; likely safety guard)
  `s.remainingTriggerSamples = maxd(1.0, dsp_floor(safeTriggerTime * rate + 0.5));`
- `native_modules/random_clock/random_clock.cpp:147` (maxd; likely safety guard)
  `s.remainingTriggerSamples = maxd(1.0, dsp_floor(safeTriggerTime * rate + 0.5));`
- `native_modules/random_clock/random_clock.cpp:153` (maxd; uncertain)
  `s.remainingTriggerSamples = maxd(0.0, s.remainingTriggerSamples - 1.0);`

### `native_modules/curve_attack_release` (12)

- `native_modules/curve_attack_release/curve_attack_release.cpp:57` (mind, maxd; uncertain)
  `const double r = mind(100.0, maxd(1.0e-4, s));`
- `native_modules/curve_attack_release/curve_attack_release.cpp:59` (clamp; uncertain)
  `return clamp(t, 0.0, 1.0);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:61` (clamp11; uncertain)
  `return clamp11(s);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:67` (clamp; uncertain)
  `return clamp(s, -0.99, 0.99);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:73` (maxd; uncertain)
  `s.stageDuration = maxd(0.0, duration);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:81` (mind; uncertain)
  `t = mind(1.0, s.stageElapsed / s.stageDuration);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:86` (maxd; uncertain)
  `s.stageDuration = maxd(0.0, newDuration);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:110` (mind; uncertain)
  `const double t = mind(1.0, s.stageElapsed / s.stageDuration);`
- `native_modules/curve_attack_release/curve_attack_release.cpp:191` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/curve_attack_release/curve_attack_release.cpp:192` (if-assign; uncertain)
  `if (mode > 1) mode = 1;`
- `native_modules/curve_attack_release/curve_attack_release.cpp:201` (maxd; likely safety guard)
  `s.shot.attack = maxd(0.0, safe(attack));`
- `native_modules/curve_attack_release/curve_attack_release.cpp:203` (maxd; likely safety guard)
  `s.shot.release = maxd(0.0, safe(release));`

### `native_modules/delay_effect` (12)

- `native_modules/delay_effect/delay_effect.cpp:128` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/delay_effect/delay_effect.cpp:129` (maxd; uncertain)
  `int requiredSize = (int)maxd(2.0, dsp_ceil(rate * kMaxDelaySeconds) + 2.0);`
- `native_modules/delay_effect/delay_effect.cpp:130` (if-assign; uncertain)
  `if (requiredSize > kMaxDelaySamples) requiredSize = kMaxDelaySamples;`
- `native_modules/delay_effect/delay_effect.cpp:137` (clamp; likely safety guard)
  `const double time_ = clamp(safe(time), 0.001, kMaxDelaySeconds);`
- `native_modules/delay_effect/delay_effect.cpp:140` (clamp; likely safety guard)
  `const double mix_ = clamp(safe(mix), 0.0, 1.0);`
- `native_modules/delay_effect/delay_effect.cpp:142` (clamp; likely safety guard)
  `const double modAmount_ = clamp(safe(modAmount), 0.0, 0.5);`
- `native_modules/delay_effect/delay_effect.cpp:143` (clamp; likely safety guard)
  `const double modRate_ = clamp(safe(modRate), 0.0, 90.0);`
- `native_modules/delay_effect/delay_effect.cpp:144` (clamp; likely safety guard)
  `const double modVariation_ = clamp(safe(modVariation), 0.0, 1.0);`
- `native_modules/delay_effect/delay_effect.cpp:149` (mind; uncertain)
  `s.lfoVariationState += (variationTarget - s.lfoVariationState) * mind(1.0, modRate_ / rate);`
- `native_modules/delay_effect/delay_effect.cpp:150` (maxd; uncertain)
  `const double variedRate = maxd(0.0, modRate_ * (1.0 + s.lfoVariationState * modVariation_));`
- `native_modules/delay_effect/delay_effect.cpp:156` (clamp; likely param clamp)
  `const double delaySamples = clamp(time_ * rate, 1.0, (double)(s.bufferSize - 2));`
- `native_modules/delay_effect/delay_effect.cpp:172` (clamp; likely safety guard)
  `s.buffer[s.position] = (float)clamp(write, -8.0, 8.0);`

### `native_modules/fluv_noise` (12)

- `native_modules/fluv_noise/fluv_noise.cpp:74` (if-assign; uncertain)
  `if (f > 20000.0) f = 20000.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:76` (if-assign; uncertain)
  `if (w > maxW) w = maxW;`
- `native_modules/fluv_noise/fluv_noise.cpp:85` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/fluv_noise/fluv_noise.cpp:86` (if-assign; likely safety guard)
  `if (n > kMaxNoisePoles) n = kMaxNoisePoles;`
- `native_modules/fluv_noise/fluv_noise.cpp:110` (if-assign; uncertain)
  `if (a < 1.0) a = 1.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:111` (if-assign; uncertain)
  `if (b < 1.0) b = 1.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:193` (if-assign; uncertain)
  `if (amt > 1.0) amt = 1.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:196` (if-assign; uncertain)
  `if (spr > 32.0) spr = 32.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:203` (if-assign; uncertain)
  `if (lo < 1.0) lo = 1.0;`
- `native_modules/fluv_noise/fluv_noise.cpp:204` (if-assign; uncertain)
  `if (lo > ny) lo = ny;`
- `native_modules/fluv_noise/fluv_noise.cpp:206` (if-assign; uncertain)
  `if (hi > ny) hi = ny;`
- `native_modules/fluv_noise/fluv_noise.cpp:207` (if-assign; uncertain)
  `if (hi < lo) hi = lo;`

### `native_modules/hyperbolic_decay` (12)

- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:54` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:55` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:65` (if-return; uncertain)
  `if (u <= 0.0) return 0.0;`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:66` (if-return; uncertain)
  `if (u >= 1.0) return 1.0;`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:127` (maxd; uncertain)
  `s.height = maxd(1.0e-6, dynamic_trigger_velocity());`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:128` (maxd; likely safety guard)
  `s.latchedAttack = maxd(0.0, safe(attackTime));`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:134` (maxd; likely safety guard)
  `const double aT = maxd(0.0, latchNow ? s.latchedAttack : safe(attackTime));`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:140` (if-assign; uncertain)
  `if (c > st) c = st;`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:143` (ternary; likely safety guard)
  `s.phase = 1.0 - exp_unwarp01(v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v), latchNow ? s.latchedAttackShape : safe(attackShape));`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:155` (maxd; likely safety guard)
  `const double aT = maxd(1.0e-6, latch ? s.latchedAttack : maxd(0.0, safe(attackTime)));`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:164` (maxd; likely safety guard)
  `const double dur = maxd(1.0e-6, latch ? s.latchedDuration : safe(duration));`
- `native_modules/hyperbolic_decay/hyperbolic_decay.cpp:190` (ternary; likely param clamp)
  `const double p = s.phase < 0.0 ? 0.0 : (s.phase > 1.0 ? 1.0 : s.phase);`

### `native_modules/modal_snare` (12)

- `native_modules/modal_snare/modal_snare.cpp:177` (clamp; likely param clamp)
  `s.fOut = clamp(safe(tune), 1.0, 0.45 * sr);  // f out at rest = Tune (no bend)`
- `native_modules/modal_snare/modal_snare.cpp:184` (clamp; likely safety guard)
  `const double f0 = clamp(safe(tune), 1.0, 0.45 * sr);`
- `native_modules/modal_snare/modal_snare.cpp:185` (clamp; likely safety guard)
  `const double tn = clamp(safe(tone), 0.0, 1.0);`
- `native_modules/modal_snare/modal_snare.cpp:186` (clamp; likely safety guard)
  `const double sn = clamp(safe(snappy), 0.0, 1.0);`
- `native_modules/modal_snare/modal_snare.cpp:187` (clamp; likely safety guard)
  `const double bd = clamp(safe(bodyDecay), 0.001, 10.0);`
- `native_modules/modal_snare/modal_snare.cpp:188` (clamp; likely safety guard)
  `const double nd = clamp(safe(snapDecay), 0.001, 10.0);`
- `native_modules/modal_snare/modal_snare.cpp:189` (clamp; likely safety guard)
  `const double bendOct = clamp(safe(bend), 0.0, 8.0);`
- `native_modules/modal_snare/modal_snare.cpp:191` (clamp; likely safety guard)
  `const double nf = mind(clamp(safe(noiseFreq), 20.0, 20000.0), 0.45 * sr);`
- `native_modules/modal_snare/modal_snare.cpp:192` (clamp; likely safety guard)
  `const double nq = clamp(safe(noiseQ), 0.1, 50.0);`
- `native_modules/modal_snare/modal_snare.cpp:194` (clamp; likely safety guard)
  `const double clkT60 = clamp(safe(clickDecayMs), 0.01, 1000.0) / 1000.0;`
- `native_modules/modal_snare/modal_snare.cpp:195` (clamp; likely safety guard)
  `const double tilt = clamp(safe(noiseTilt), -1.0, 1.0);`
- `native_modules/modal_snare/modal_snare.cpp:196` (clamp; likely safety guard)
  `const double bn = clamp(safe(bodyNoise), -1.0, 1.0);`

### `native_modules/passive_filter` (12)

- `native_modules/passive_filter/passive_filter.cpp:42` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/passive_filter/passive_filter.cpp:43` (if-assign; likely safety guard)
  `if (n > 3) n = 3;`
- `native_modules/passive_filter/passive_filter.cpp:49` (ternary; uncertain)
  `return stagger > 8.0 ? 8.0 : stagger;`
- `native_modules/passive_filter/passive_filter.cpp:54` (ternary; likely param clamp)
  `const double f = freq < 0.0 ? 0.0 : (freq > 20000.0 ? 20000.0 : freq);`
- `native_modules/passive_filter/passive_filter.cpp:56` (ternary; uncertain)
  `const double wc = w > maxW ? maxW : w;`
- `native_modules/passive_filter/passive_filter.cpp:65` (ternary; likely param clamp)
  `const double f = freq < 0.0 ? 0.0 : (freq > 20000.0 ? 20000.0 : freq);`
- `native_modules/passive_filter/passive_filter.cpp:67` (ternary; uncertain)
  `const double wc = w > maxW ? maxW : w;`
- `native_modules/passive_filter/passive_filter.cpp:87` (maxd; uncertain)
  `const double fi = maxd(0.0, freqs[i]) * alpha;`
- `native_modules/passive_filter/passive_filter.cpp:99` (maxd; likely safety guard)
  `if (dsp_fabs(freqs[i] - fc) > 1e-9 * maxd(1.0, fc)) {`
- `native_modules/passive_filter/passive_filter.cpp:127` (maxd; uncertain)
  `const double center = maxd(0.0, fc);`
- `native_modules/passive_filter/passive_filter.cpp:192` (if-assign; uncertain)
  `if (lo < 0.0) lo = 0.0;`
- `native_modules/passive_filter/passive_filter.cpp:193` (if-assign; uncertain)
  `if (hi < 0.0) hi = 0.0;`

### `native_modules/pll` (12)

- `native_modules/pll/pll.cpp:71` (clamp; uncertain)
  `const double dtBlep = clamp(dt, 1.0e-6, 0.5);`
- `native_modules/pll/pll.cpp:86` (ternary; uncertain)
  `double f = fc < 0.0 ? 0.0 : fc;`
- `native_modules/pll/pll.cpp:88` (if-assign; likely safety guard)
  `if (f > nyquist) f = nyquist;`
- `native_modules/pll/pll.cpp:232` (if-assign; uncertain)
  `if (centerHz < 0.0) centerHz = 0.0;`
- `native_modules/pll/pll.cpp:234` (if-assign; uncertain)
  `if (spanOct > 8.0) spanOct = 8.0;`
- `native_modules/pll/pll.cpp:235` (ternary; uncertain)
  `const double u = cv < 0.0 ? 0.0 : (cv > 1.0 ? 1.0 : cv);`
- `native_modules/pll/pll.cpp:238` (if-assign; uncertain)
  `if (f < 0.0) f = 0.0;`
- `native_modules/pll/pll.cpp:239` (if-assign; uncertain)
  `if (f > ny) f = ny;`
- `native_modules/pll/pll.cpp:357` (ternary; uncertain)
  `s->type = type < 0 ? 0 : (type > 2 ? 2 : type);`
- `native_modules/pll/pll.cpp:358` (ternary; uncertain)
  `s->smoothing = smoothing < 0.0 ? 0.0 : smoothing;`
- `native_modules/pll/pll.cpp:378` (clamp; uncertain)
  `? clamp(pll_finite(cvIn) ? cvIn : 0.0, 0.0, 1.0)`
- `native_modules/pll/pll.cpp:379` (clamp; uncertain)
  `: clamp(s->lpfOut, 0.0, 1.0);`

### `native_modules/polyblep` (12)

- `native_modules/polyblep/polyblep.cpp:61` (clamp; uncertain)
  `const double dt = clamp(phaseIncrement < 0.0 ? -phaseIncrement : phaseIncrement, 1.0e-6, 0.5);`
- `native_modules/polyblep/polyblep.cpp:92` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/polyblep/polyblep.cpp:93` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/polyblep/polyblep.cpp:95` (if-return; uncertain)
  `if (w >= 1.0) return 1.0;`
- `native_modules/polyblep/polyblep.cpp:182` (if-assign; uncertain)
  `if (w < 0.0) w = 0.0;`
- `native_modules/polyblep/polyblep.cpp:183` (if-assign; uncertain)
  `if (w > 1.0) w = 1.0;`
- `native_modules/polyblep/polyblep.cpp:185` (if-return; uncertain)
  `if (w >= 1.0) return 1.0;`
- `native_modules/polyblep/polyblep.cpp:243` (clamp11; uncertain)
  `nextTriangle = clamp11(nextTriangle);`
- `native_modules/polyblep/polyblep.cpp:327` (ternary; uncertain)
  `const int safeWaveform = waveform < 0 ? 0 : (waveform > kWaveformMax ? kWaveformMax : waveform);`
- `native_modules/polyblep/polyblep.cpp:440` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`
- `native_modules/polyblep/polyblep.cpp:446` (if-assign; uncertain)
  `if (inc > 0.5) inc = 0.5;`
- `native_modules/polyblep/polyblep.cpp:447` (if-assign; uncertain)
  `if (inc < -0.5) inc = -0.5;`

### `native_modules/pulse_explosion` (12)

- `native_modules/pulse_explosion/pulse_explosion.cpp:104` (clamp; uncertain)
  `p = clamp(p, 0.0, 1.0);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:113` (clamp; likely param clamp)
  `return clamp(rational_curve01(ease, skew), 0.0, 1.0);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:155` (ternary; likely param clamp)
  `const double safeSpread = spread < 0.0 ? 0.0 : spread;`
- `native_modules/pulse_explosion/pulse_explosion.cpp:183` (ternary; uncertain)
  `*safeStart = startTime < 0.0 ? 0.0 : startTime;`
- `native_modules/pulse_explosion/pulse_explosion.cpp:185` (clamp; uncertain)
  `*safeCenter = clamp(centerTime, *safeStart, *safeEnd);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:250` (clamp; likely param clamp)
  `const double skew = -0.99 + 1.98 * clamp(timeSpread, 0.0, 1.0);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:251` (ternary; uncertain)
  `const int safeCount = numberOfPulses < 1 ? 1 : (numberOfPulses > kMaxPulses ? kMaxPulses : numberOfPulses);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:252` (ternary; uncertain)
  `const double safeHold = hold < 0.0 ? 0.0 : hold;`
- `native_modules/pulse_explosion/pulse_explosion.cpp:257` (clamp; uncertain)
  `const double vel = clamp(trig < 0.0 ? -trig : trig, 0.0, 1.0);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:274` (ternary; uncertain)
  `s.holdRemaining = holdSamples < 1.0 ? 1.0 : holdSamples;`
- `native_modules/pulse_explosion/pulse_explosion.cpp:315` (clamp; likely param clamp)
  `const double skew = -0.99 + 1.98 * clamp(timeSpread, 0.0, 1.0);`
- `native_modules/pulse_explosion/pulse_explosion.cpp:316` (ternary; uncertain)
  `const int safeCount = numberOfPulses < 1 ? 1 : (numberOfPulses > kMaxPulses ? kMaxPulses : numberOfPulses);`

### `native_modules/tube_saturation` (12)

- `native_modules/tube_saturation/tube_saturation.cpp:83` (ternary; uncertain)
  `double y = x < 1.0 ? 1.0 : x;`
- `native_modules/tube_saturation/tube_saturation.cpp:95` (ternary; uncertain)
  `const double vpSafe = vp < 1.0e-6 ? 1.0e-6 : vp;`
- `native_modules/tube_saturation/tube_saturation.cpp:137` (clamp; uncertain)
  `const double vgC = clamp(vg, kVgMin, kVgMax);`
- `native_modules/tube_saturation/tube_saturation.cpp:140` (clamp_int; likely safety guard)
  `const int i0 = clamp_int((int)dsp_floor(idx), 0, kNumVg - 2);`
- `native_modules/tube_saturation/tube_saturation.cpp:141` (clamp01; likely safety guard)
  `const double frac = clamp01(idx - (double)i0);`
- `native_modules/tube_saturation/tube_saturation.cpp:169` (maxd; uncertain)
  `return gRef / maxd(g, gRef / kMaxBiasBoost);`
- `native_modules/tube_saturation/tube_saturation.cpp:177` (clamp; likely safety guard)
  `const double d = clamp(safe(drive), 0.0, 4.0);`
- `native_modules/tube_saturation/tube_saturation.cpp:178` (clamp11; likely safety guard)
  `const double b = clamp11(safe(bias));`
- `native_modules/tube_saturation/tube_saturation.cpp:183` (clamp01; likely safety guard)
  `const double load01 = clamp01(safe(load));`
- `native_modules/tube_saturation/tube_saturation.cpp:185` (clamp_int; uncertain)
  `const int li0 = clamp_int((int)dsp_floor(loadPos), 0, kNumLoads - 2);`
- `native_modules/tube_saturation/tube_saturation.cpp:187` (clamp01; uncertain)
  `const double loadFrac = clamp01(loadPos - (double)li0);`
- `native_modules/tube_saturation/tube_saturation.cpp:211` (clamp01; likely safety guard)
  `const double m = clamp01(safe(mix));`

### `native_modules/wavetable_adsr` (12)

- `native_modules/wavetable_adsr/wavetable_adsr.cpp:72` (if-return; uncertain)
  `if (t <= 0.0) return 0.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:73` (if-return; uncertain)
  `if (t >= 1.0) return 1.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:78` (if-return; uncertain)
  `if (t <= 0.0) return 0.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:79` (if-return; uncertain)
  `if (t >= 1.0) return 1.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:86` (if-return; uncertain)
  `if (t <= 0.0) return 0.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:87` (if-return; uncertain)
  `if (t >= 1.0) return 1.0;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:95` (clamp; uncertain)
  `return clamp(t, 0.0, 1.0);`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:104` (clamp; uncertain)
  `return clamp(a, 0.0, 1.0);`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:170` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:191` (maxd; likely safety guard)
  `const double atk = maxd(0.0, safe(s.shotAttack));`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:192` (maxd; likely safety guard)
  `const double dec = maxd(0.0, safe(s.shotDecay));`
- `native_modules/wavetable_adsr/wavetable_adsr.cpp:194` (maxd; likely safety guard)
  `const double rel = maxd(0.0, safe(s.shotRelease));`

### `native_modules/cookbook_filter` (11)

- `native_modules/cookbook_filter/cookbook_filter.cpp:96` (if-return; uncertain)
  `if (k > 0.999) return 0.999;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:97` (if-return; uncertain)
  `if (k < -0.999) return -0.999;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:329` (if-assign; uncertain)
  `if (modeI < 0) modeI = 0;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:330` (if-assign; uncertain)
  `if (modeI > 9) modeI = 9;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:333` (if-assign; uncertain)
  `if (stageCount < 0) stageCount = 0;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:334` (if-assign; uncertain)
  `if (stageCount > kMaxStages) stageCount = kMaxStages;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:336` (if-assign; uncertain)
  `if (topologyI < 0) topologyI = 0;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:337` (if-assign; uncertain)
  `if (topologyI > 1) topologyI = 1;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:354` (if-assign; likely param clamp)
  `if (freq < 0.0) freq = 0.0;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:355` (if-assign; uncertain)
  `if (freq > maxFreq) freq = maxFreq;`
- `native_modules/cookbook_filter/cookbook_filter.cpp:357` (if-assign; uncertain)
  `if (safeQ < 0.0001) safeQ = 0.0001;`

### `native_modules/lookahead_limiter` (11)

- `native_modules/lookahead_limiter/lookahead_limiter.cpp:73` (maxd; likely safety guard)
  `const double attMs = maxd(0.0, safe(attackMs));`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:76` (if-assign; uncertain)
  `if (relMs < 0.0) relMs = 0.0;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:107` (if-assign; uncertain)
  `if (st.ceiling < 1e-6) st.ceiling = 1e-6;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:110` (maxd; likely safety guard)
  `st.attCoeff = attMs <= 0.0 ? 1.0 : 1.0 - dsp_exp(-1.0 / maxd(1.0, attMs * 0.001 * rate));`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:111` (maxd; likely safety guard)
  `st.relCoeff = relMs <= 0.0 ? 1.0 : 1.0 - dsp_exp(-1.0 / maxd(1.0, relMs * 0.001 * rate));`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:114` (maxd; uncertain)
  `const double laFromMs = laOn ? maxd(0.0, laMs) * 0.001 * rate : 0.0;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:115` (maxd; uncertain)
  `const double laFromSamples = laOn ? maxd(0.0, laSamp) : 0.0;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:117` (if-assign; uncertain)
  `if (la < 0) la = 0;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:225` (if-assign; likely param clamp)
  `if (st.gain > 1.0) st.gain = 1.0;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:241` (if-assign; uncertain)
  `if (dL > ceiling) dL = ceiling;`
- `native_modules/lookahead_limiter/lookahead_limiter.cpp:243` (if-assign; uncertain)
  `if (dR > ceiling) dR = ceiling;`

### `native_modules/phaser` (11)

- `native_modules/phaser/phaser.cpp:133` (if-assign; uncertain)
  `if (nBands < 1) nBands = 1;`
- `native_modules/phaser/phaser.cpp:134` (if-assign; uncertain)
  `if (nBands > kMaxBands) nBands = kMaxBands;`
- `native_modules/phaser/phaser.cpp:137` (if-assign; uncertain)
  `if (slopeI < 0) slopeI = 0;`
- `native_modules/phaser/phaser.cpp:138` (if-assign; uncertain)
  `if (slopeI > 3) slopeI = 3;`
- `native_modules/phaser/phaser.cpp:148` (if-assign; uncertain)
  `if (f0 < 0.0) f0 = 0.0;`
- `native_modules/phaser/phaser.cpp:149` (if-assign; uncertain)
  `if (f0 > ny) f0 = ny;`
- `native_modules/phaser/phaser.cpp:161` (if-assign; uncertain)
  `if (kernel < 0) kernel = 0;`
- `native_modules/phaser/phaser.cpp:162` (if-assign; uncertain)
  `if (kernel > 1) kernel = 1;`
- `native_modules/phaser/phaser.cpp:169` (if-assign; uncertain)
  `if (st.lfoPhase < 0.0) st.lfoPhase = 0.0;`
- `native_modules/phaser/phaser.cpp:182` (if-assign; uncertain)
  `if (fc < 0.0) fc = 0.0;`
- `native_modules/phaser/phaser.cpp:183` (if-assign; uncertain)
  `if (fc > ny) fc = ny;`

### `native_modules/pluck_envelope_fb` (11)

- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:82` (clamp01; likely safety guard)
  `const double x = clamp01(safe(input));`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:84` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:87` (ternary; uncertain)
  `return y > 1.0 ? 1.0 : y;`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:96` (clamp; likely safety guard)
  `return clamp(safe(base), minV, maxV);`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:99` (clamp; uncertain)
  `return clamp(minV + (baseUnit + m) * range, minV, maxV);`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:161` (if-assign; uncertain)
  `if (soften < 0.0) soften = 0.0;`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:162` (if-assign; uncertain)
  `if (soften > 1.0) soften = 1.0;`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:171` (maxd; likely safety guard)
  `double rel = maxd(0.0, safe(release));`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:176` (maxd; uncertain)
  `s.velocity = maxd(0.0, safeGate);`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:226` (clamp; likely param clamp)
  `s.fbDelay[s.fbIdx] = clamp(shape, 0.0, 1.0);`
- `native_modules/pluck_envelope_fb/pluck_envelope_fb.cpp:231` (clamp; likely param clamp)
  `const double out = clamp(shape, 0.0, 1.0) * vel * amp;`

### `native_modules/random_walk` (11)

- `native_modules/random_walk/random_walk.cpp:61` (maxd; likely safety guard)
  `double safeRate = maxd(1.0, rate);`
- `native_modules/random_walk/random_walk.cpp:62` (maxd; uncertain)
  `double w = mind(kTwoPi / safeRate, kTauOver44100) * maxd(0.0, frequency);`
- `native_modules/random_walk/random_walk.cpp:96` (ternary; likely param clamp)
  `const double clamped = !(seed > 0.0) ? 0.0 : (seed > 4294967295.0 ? 4294967295.0 : seed);`
- `native_modules/random_walk/random_walk.cpp:113` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/random_walk/random_walk.cpp:114` (clamp; uncertain)
  `const int safeMethod = (int)clamp((double)(long long)(method + 0.5), 0.0, 3.0);`
- `native_modules/random_walk/random_walk.cpp:115` (maxd; likely safety guard)
  `const double safeFrequency = maxd(0.0, safe(frequency));`
- `native_modules/random_walk/random_walk.cpp:116` (maxd; likely safety guard)
  `const double safeJitter = maxd(0.0, safe(jitter));`
- `native_modules/random_walk/random_walk.cpp:120` (clamp; likely param clamp)
  `const double increment = clamp(safeFrequency / rate, 0.0, 1.0);`
- `native_modules/random_walk/random_walk.cpp:121` (clamp; likely param clamp)
  `const double jitterInc = clamp(safeJitter / rate, 0.0, 1.0);`
- `native_modules/random_walk/random_walk.cpp:122` (clamp; uncertain)
  `const double stepSize = clamp(increment + rational_curve01(jitterInc, 0.99), 0.0, 1.0);`
- `native_modules/random_walk/random_walk.cpp:136` (clamp11; likely param clamp)
  `s.out = clamp11(s.out + step);`

### `native_modules/softpop2` (11)

- `native_modules/softpop2/softpop2.cpp:79` (clamp; likely param clamp)
  `s.q = width_to_q(clamp(width, 0.0, 1.0));`
- `native_modules/softpop2/softpop2.cpp:154` (clamp; likely safety guard)
  `double xf = clamp(safe(crossfade), 0.0, 1.0);`
- `native_modules/softpop2/softpop2.cpp:155` (clamp; likely safety guard)
  `double ao = clamp(safe(ampOver), 0.0, 1.0);`
- `native_modules/softpop2/softpop2.cpp:156` (clamp; likely safety guard)
  `double bw = clamp(safe(bandwidthOver), 0.0, 1.0);`
- `native_modules/softpop2/softpop2.cpp:157` (clamp; likely safety guard)
  `double po = clamp(safe(pitchOver), 0.0, 1.0);`
- `native_modules/softpop2/softpop2.cpp:163` (if-assign; likely safety guard)
  `if (f > nyq) f = nyq;`
- `native_modules/softpop2/softpop2.cpp:166` (if-assign; uncertain)
  `if (fc < 1.0) fc = 1.0;`
- `native_modules/softpop2/softpop2.cpp:168` (if-assign; uncertain)
  `if (fc > fcMax) fc = fcMax;`
- `native_modules/softpop2/softpop2.cpp:172` (if-assign; likely safety guard)
  `if (fSine > nyq) fSine = nyq;`
- `native_modules/softpop2/softpop2.cpp:181` (if-assign; likely safety guard)
  `if (fSineR > nyq) fSineR = nyq;`
- `native_modules/softpop2/softpop2.cpp:200` (ternary; uncertain)
  `display_note(s.disp, 1, f, 0.0, cents, sr, dispHz, envAbs < 1.0 ? envAbs : 1.0);`

### `native_modules/spectral_blur` (11)

- `native_modules/spectral_blur/spectral_blur.cpp:61` (ternary; likely safety guard)
  `core.cloudFuzz = __builtin_isfinite(fuzzCents) && fuzzCents > 0 ? fuzzCents : 0; // safety: a negative width has no meaning`
- `native_modules/spectral_blur/spectral_blur.cpp:64` (ternary; likely safety guard)
  `core.cloudVoices = v < 1 ? 1 : v > kMaxVoices ? kMaxVoices : (int)(v + 0.5); // safety: below 1 divides by zero, above kMaxVoices is past the arrays`
- `native_modules/spectral_blur/spectral_stft_engine.h:143` (ternary; likely safety guard)
  `dst[k] = (cumulative(hi) - cumulative(lo < 0 ? 0 : lo)) / ((hi > bins ? bins : hi) - (lo < 0 ? 0 : lo));`
- `native_modules/spectral_blur/spectral_stft_engine.h:187` (ternary; likely param clamp)
  `const double jitter = __builtin_sqrt(12.0 * 3.141592653589793 * (diffusionSpeed > 0 ? diffusionSpeed : 0) * hopSize / rate); // safety: a negative speed is the square root of a negative number`
- `native_modules/spectral_blur/spectral_stft_engine.h:204` (ternary; likely param clamp)
  `t = t < 0 ? 0 : t > 1 ? 1 : t; // the shape of the one-octave ramp, not a parameter limit`
- `native_modules/spectral_blur/spectral_stft_engine.h:233` (ternary; likely param clamp)
  `t = t < 0 ? 0 : t > 1 ? 1 : t; // the shape of the one-octave ramp, not a parameter limit`
- `native_modules/spectral_blur/spectral_stft_engine.h:305` (ternary; likely param clamp)
  `t = t < 0 ? 0 : t > 1 ? 1 : t; // the shape of the one-octave ramp, not a parameter limit`
- `native_modules/spectral_blur/spectral_stft_engine.h:399` (ternary; uncertain)
  `const double a = re[c][k], b = im[c][k], magnitude2 = a * a + b * b, pOut = blurred[k] > 0 ? blurred[k] : 0;`
- `native_modules/spectral_blur/spectral_stft_engine.h:422` (ternary; uncertain)
  `const double targetMagnitude = __builtin_sqrt((blurred[k] > 0 ? blurred[k] : 0) / (edge ? 1 : 2));`
- `native_modules/spectral_blur/spectral_stft_engine.h:507` (ternary; likely param clamp)
  `if (!frame(seconds > 0 ? seconds : 0, width > 0 ? width : 0, diffusion, rate)) { reset(); return 0; }`
- `native_modules/spectral_blur/spectral_stft_engine.h:527` (ternary; likely param clamp)
  `if (frameNow && !frame(seconds > 0 ? seconds : 0, width > 0 ? width : 0, diffusion, rate)) { reset(); return 0; }`

### `native_modules/trigger_divider` (11)

- `native_modules/trigger_divider/trigger_divider.cpp:34` (if-assign; uncertain)
  `if (divisionSteps < 1) divisionSteps = 1;`
- `native_modules/trigger_divider/trigger_divider.cpp:35` (if-assign; uncertain)
  `if (divisionSteps > 64) divisionSteps = 64;`
- `native_modules/trigger_divider/trigger_divider.cpp:80` (maxd; likely safety guard)
  `const double safePulseTime = maxd(0.0, safe(pulseTime));`
- `native_modules/trigger_divider/trigger_divider.cpp:82` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/trigger_divider/trigger_divider.cpp:92` (maxd; likely safety guard)
  `s.remainingSamples = maxd(1.0, dsp_floor(safePulseTime * rate + 0.5));`
- `native_modules/trigger_divider/trigger_divider.cpp:100` (maxd; uncertain)
  `s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);`
- `native_modules/trigger_divider/trigger_divider.cpp:124` (if-assign; uncertain)
  `if (safeDuty < 0.01) safeDuty = 0.01;`
- `native_modules/trigger_divider/trigger_divider.cpp:125` (if-assign; uncertain)
  `if (safeDuty > 1.0) safeDuty = 1.0;`
- `native_modules/trigger_divider/trigger_divider.cpp:127` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/trigger_divider/trigger_divider.cpp:152` (maxd; likely safety guard)
  `s.remainingSamples = maxd(1.0, dsp_floor(pulseTime * rate + 0.5));`
- `native_modules/trigger_divider/trigger_divider.cpp:160` (maxd; uncertain)
  `s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);`

### `native_modules/active_filter` (10)

- `native_modules/active_filter/active_filter.cpp:116` (ternary; uncertain)
  `const int st = stages < 1 ? 1 : (stages > 4 ? 4 : stages);`
- `native_modules/active_filter/active_filter.cpp:162` (ternary; uncertain)
  `const double hz = cutoffHz < 0.0 ? 0.0 : (cutoffHz > maxFreq ? maxFreq : cutoffHz);`
- `native_modules/active_filter/active_filter.cpp:163` (ternary; uncertain)
  `const int st = stages < 1 ? 1 : (stages > 4 ? 4 : stages);`
- `native_modules/active_filter/active_filter.cpp:165` (clamp; uncertain)
  `const double wc = clamp((2.0 * kPi * hz) / safeRate, 1e-9, kPi * 0.98);`
- `native_modules/active_filter/active_filter.cpp:179` (ternary; uncertain)
  `const double safeDenom = denom < 1e-12 ? 1e-12 : denom;`
- `native_modules/active_filter/active_filter.cpp:181` (ternary; uncertain)
  `const double g2sq = g2 * g2 < 1e-12 ? 1e-12 : g2 * g2;`
- `native_modules/active_filter/active_filter.cpp:240` (ternary; uncertain)
  `int hp = hpSlope < 0 ? 0 : (hpSlope > 4 ? 4 : hpSlope);`
- `native_modules/active_filter/active_filter.cpp:241` (ternary; uncertain)
  `int lp = lpSlope < 0 ? 0 : (lpSlope > 4 ? 4 : lpSlope);`
- `native_modules/active_filter/active_filter.cpp:246` (ternary; uncertain)
  `const int circuit = feedbackCircuit < 0 ? 0 : (feedbackCircuit > 3 ? 3 : feedbackCircuit);`
- `native_modules/active_filter/active_filter.cpp:250` (clamp; likely param clamp)
  `const double feedback = useRes ? clamp(resonance, 0.0, 1.0) : 0.0;`

### `native_modules/attack_decay` (10)

- `native_modules/attack_decay/attack_decay.cpp:34` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/attack_decay/attack_decay.cpp:35` (maxd; likely safety guard)
  `const double samples = maxd(1.0, seconds * rate);`
- `native_modules/attack_decay/attack_decay.cpp:76` (maxd; likely safety guard)
  `const double safeAttack = maxd(0.0, safe(attack));`
- `native_modules/attack_decay/attack_decay.cpp:77` (maxd; likely safety guard)
  `const double safeDecay = maxd(0.0, safe(decay));`
- `native_modules/attack_decay/attack_decay.cpp:80` (if-assign; uncertain)
  `if (safeCurve < 0.001) safeCurve = 0.001;`
- `native_modules/attack_decay/attack_decay.cpp:84` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/attack_decay/attack_decay.cpp:85` (if-assign; uncertain)
  `if (mode > 1) mode = 1;`
- `native_modules/attack_decay/attack_decay.cpp:87` (if-assign; uncertain)
  `if (cyc < 0) cyc = 0;`
- `native_modules/attack_decay/attack_decay.cpp:88` (if-assign; uncertain)
  `if (cyc > 2) cyc = 2;`
- `native_modules/attack_decay/attack_decay.cpp:164` (ternary; uncertain)
  `const double clamped = s.raw < 0.0 ? 0.0 : s.raw;`

### `native_modules/basic_shape` (10)

- `native_modules/basic_shape/basic_shape.cpp:38` (if-assign; likely param clamp)
  `if (width < 0.0) width = 0.0;`
- `native_modules/basic_shape/basic_shape.cpp:39` (if-assign; likely param clamp)
  `if (width > 1.0) width = 1.0;`
- `native_modules/basic_shape/basic_shape.cpp:41` (if-return; uncertain)
  `if (width >= 1.0) return 1.0;`
- `native_modules/basic_shape/basic_shape.cpp:49` (if-assign; uncertain)
  `if (w < 1.0e-4) w = 1.0e-4;`
- `native_modules/basic_shape/basic_shape.cpp:130` (if-assign; uncertain)
  `if (waveI < 0) waveI = 0;`
- `native_modules/basic_shape/basic_shape.cpp:131` (if-assign; uncertain)
  `if (waveI > 6) waveI = 6;`
- `native_modules/basic_shape/basic_shape.cpp:133` (if-assign; uncertain)
  `if (motionI < 0) motionI = 0;`
- `native_modules/basic_shape/basic_shape.cpp:134` (if-assign; uncertain)
  `if (motionI > 3) motionI = 3;`
- `native_modules/basic_shape/basic_shape.cpp:164` (if-assign; likely param clamp)
  `if (width < 0.0) width = 0.0;`
- `native_modules/basic_shape/basic_shape.cpp:165` (if-assign; likely param clamp)
  `if (width > 1.0) width = 1.0;`

### `native_modules/ping_envelope` (10)

- `native_modules/ping_envelope/ping_envelope.cpp:53` (clamp; uncertain)
  `return (k * 0.0 == 0.0) ? clamp(k, 0.0, 1.0) : 0.0;`
- `native_modules/ping_envelope/ping_envelope.cpp:59` (clamp; uncertain)
  `return (k * 0.0 == 0.0) ? clamp(k, 0.0, 1.0) : 1.0;`
- `native_modules/ping_envelope/ping_envelope.cpp:64` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/ping_envelope/ping_envelope.cpp:67` (ternary; uncertain)
  `return y > 1.0 ? 1.0 : y;`
- `native_modules/ping_envelope/ping_envelope.cpp:73` (if-assign; uncertain)
  `if (x < 0.0) x = 0.0;`
- `native_modules/ping_envelope/ping_envelope.cpp:74` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/ping_envelope/ping_envelope.cpp:123` (maxd; likely safety guard)
  `const double liveAtk = maxd(0.0, safe(attackSec));`
- `native_modules/ping_envelope/ping_envelope.cpp:152` (clamp01; likely param clamp)
  `const double x = clamp01(s.env + (0.5 - s.shotDecay));`
- `native_modules/ping_envelope/ping_envelope.cpp:155` (if-assign; uncertain)
  `if (relHz > kShortReleaseHzMax) relHz = kShortReleaseHzMax;`
- `native_modules/ping_envelope/ping_envelope.cpp:161` (if-assign; uncertain)
  `if (relHz > kLongReleaseHzMax) relHz = kLongReleaseHzMax;`

### `native_modules/pumping_limiter` (10)

- `native_modules/pumping_limiter/pumping_limiter.cpp:144` (maxd; likely safety guard)
  `const double laFromMs = laOn ? maxd(0.0, safe(lookaheadMs)) * 0.001 * rate : 0.0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:145` (maxd; likely safety guard)
  `const double laFromSamples = laOn ? maxd(0.0, safe(lookaheadSamples)) : 0.0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:147` (if-assign; uncertain)
  `if (la < 0) la = 0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:155` (maxd; likely safety guard)
  `const double attMs = maxd(0.0, safe(attackMs));`
- `native_modules/pumping_limiter/pumping_limiter.cpp:158` (if-assign; uncertain)
  `if (relMs < 1.0) relMs = 1.0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:189` (if-assign; uncertain)
  `if (thresh < 1e-6) thresh = 1e-6;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:192` (if-assign; uncertain)
  `if (r > 100.0) r = 100.0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:205` (maxd; likely safety guard)
  `const double hMs = maxd(0.0, safe(holdMs));`
- `native_modules/pumping_limiter/pumping_limiter.cpp:216` (if-assign; likely param clamp)
  `if (st.gain > 1.0) st.gain = 1.0;`
- `native_modules/pumping_limiter/pumping_limiter.cpp:248` (ternary; uncertain)
  `st.lastEnv = env > 1.0 ? 1.0 : env;`

### `native_modules/resonator_filter` (10)

- `native_modules/resonator_filter/resonator_filter.cpp:59` (if-assign; uncertain)
  `if (sqrtVal < 1e-12) sqrtVal = 1e-12;`
- `native_modules/resonator_filter/resonator_filter.cpp:106` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/resonator_filter/resonator_filter.cpp:163` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/resonator_filter/resonator_filter.cpp:164` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/resonator_filter/resonator_filter.cpp:165` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/resonator_filter/resonator_filter.cpp:166` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 2 ? 2 : mode);`
- `native_modules/resonator_filter/resonator_filter.cpp:181` (ternary; uncertain)
  `const double freqNormInUse = freqNorm < maxFreqNorm ? freqNorm : maxFreqNorm;`
- `native_modules/resonator_filter/resonator_filter.cpp:198` (clamp; uncertain)
  `const double clampedFreq1 = clamp(freq1, -safeRate * 0.5, safeRate * 0.5);`
- `native_modules/resonator_filter/resonator_filter.cpp:214` (clamp; uncertain)
  `const double clampedFreq2 = clamp(freq2, -safeRate * 0.5, safeRate * 0.5);`
- `native_modules/resonator_filter/resonator_filter.cpp:252` (if-assign; uncertain)
  `if (mod21 < -1.53) mod21 = -1.53;`

### `native_modules/sample_hold` (10)

- `native_modules/sample_hold/sample_hold.cpp:129` (maxd; likely safety guard)
  `const double safeFreq = maxd(0.0, safe(sampleFrequency));`
- `native_modules/sample_hold/sample_hold.cpp:130` (maxd; likely safety guard)
  `const double safeRate = maxd(1.0, safe(sampleRate));`
- `native_modules/sample_hold/sample_hold.cpp:134` (if-assign; uncertain)
  `if (interp < 0) interp = 0;`
- `native_modules/sample_hold/sample_hold.cpp:135` (if-assign; uncertain)
  `if (interp > 5) interp = 5;`
- `native_modules/sample_hold/sample_hold.cpp:221` (maxd; likely safety guard)
  `const double interval = maxd(1.0, safe(s.samplesSinceFire));`
- `native_modules/sample_hold/sample_hold.cpp:225` (maxd; likely safety guard)
  `? maxd(1.0, safeRate / safeFreq)`
- `native_modules/sample_hold/sample_hold.cpp:226` (maxd; likely safety guard)
  `: maxd(1.0, safe(s.lastIntervalSamples));`
- `native_modules/sample_hold/sample_hold.cpp:229` (if-assign; uncertain)
  `if (seg < 1.0) seg = 1.0;`
- `native_modules/sample_hold/sample_hold.cpp:252` (maxd; likely safety guard)
  `const double seg = maxd(1.0, safe(s.segmentSamples));`
- `native_modules/sample_hold/sample_hold.cpp:254` (if-assign; uncertain)
  `if (t > 1.0) t = 1.0;`

### `native_modules/sidechain` (10)

- `native_modules/sidechain/sidechain.cpp:47` (clamp01; likely param clamp)
  `const double a = clamp01((mix * 0.0 == 0.0) ? mix : 0.0);`
- `native_modules/sidechain/sidechain.cpp:48` (clamp01; uncertain)
  `const double d = clamp01((duckedMix * 0.0 == 0.0) ? duckedMix : 0.0);`
- `native_modules/sidechain/sidechain.cpp:163` (clamp01; uncertain)
  `env = clamp01(finite_or(envelope, 0.0));`
- `native_modules/sidechain/sidechain.cpp:173` (maxd; uncertain)
  `const double attMs = maxd(0.0, finite_or(attackMs, 5.0));`
- `native_modules/sidechain/sidechain.cpp:175` (if-assign; uncertain)
  `if (relMs < 1.0) relMs = 1.0;`
- `native_modules/sidechain/sidechain.cpp:181` (if-assign; uncertain)
  `if (thresh < 1e-6) thresh = 1e-6;`
- `native_modules/sidechain/sidechain.cpp:183` (if-assign; uncertain)
  `if (r < 1.0) r = 1.0;`
- `native_modules/sidechain/sidechain.cpp:184` (if-assign; uncertain)
  `if (r > 100.0) r = 100.0;`
- `native_modules/sidechain/sidechain.cpp:190` (if-assign; uncertain)
  `if (hMs < 0.0) hMs = 0.0;`
- `native_modules/sidechain/sidechain.cpp:200` (if-assign; likely param clamp)
  `if (st.gain > 1.0) st.gain = 1.0;`

### `native_modules/slew_limiter` (10)

- `native_modules/slew_limiter/slew_limiter.cpp:43` (if-assign; likely safety guard)
  `if (n < kShapeLin) n = kShapeLin;`
- `native_modules/slew_limiter/slew_limiter.cpp:44` (if-assign; likely safety guard)
  `if (n > kShapeSmooth) n = kShapeSmooth;`
- `native_modules/slew_limiter/slew_limiter.cpp:49` (if-return; uncertain)
  `if (base <= 0.0) return 0.0;`
- `native_modules/slew_limiter/slew_limiter.cpp:54` (ternary; uncertain)
  `const double x = t <= 0.0 ? 0.0 : (t >= 1.0 ? 1.0 : t);`
- `native_modules/slew_limiter/slew_limiter.cpp:70` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/slew_limiter/slew_limiter.cpp:83` (maxd; likely safety guard)
  `const double upSeconds = maxd(0.0, safe(upTime));`
- `native_modules/slew_limiter/slew_limiter.cpp:84` (maxd; likely safety guard)
  `const double downSeconds = maxd(0.0, safe(downTime));`
- `native_modules/slew_limiter/slew_limiter.cpp:128` (maxd; likely safety guard)
  `const double dt = 1.0 / maxd(1.0, seconds * rate);`
- `native_modules/slew_limiter/slew_limiter.cpp:137` (clamp; likely param clamp)
  `const double shaped = clamp(applyShape(s.progress, shape), 0.0, 1.0);`
- `native_modules/slew_limiter/slew_limiter.cpp:195` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/superlove_rev2` (10)

- `native_modules/superlove_rev2/superlove_rev2.cpp:61` (clamp; likely param clamp)
  `const double t = clamp(morph, 0.0, 1.0);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:64` (clamp11; uncertain)
  `const double raw = soft_acos(clamp11(s * t)) / kPi * 2.0 - 1.0;`
- `native_modules/superlove_rev2/superlove_rev2.cpp:65` (clamp11; uncertain)
  `const double peak = soft_acos(clamp11(-t)) / kPi * 2.0 - 1.0;`
- `native_modules/superlove_rev2/superlove_rev2.cpp:120` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:181` (ternary; likely param clamp)
  `seed_mix(seed_param_u32(seed), kSeedNoise, (unsigned int)(lane < 0 ? 0 : lane))`
- `native_modules/superlove_rev2/superlove_rev2.cpp:200` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:201` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:202` (clamp; likely param clamp)
  `const double morph = clamp(morphAmount, 0.0, 1.0);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:205` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/superlove_rev2/superlove_rev2.cpp:206` (clamp; uncertain)
  `const double cutoffHz = clamp(`

### `native_modules/vibrato_generator` (10)

- `native_modules/vibrato_generator/vibrato_generator.cpp:80` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/vibrato_generator/vibrato_generator.cpp:81` (maxd; likely safety guard)
  `const double samples = soemdsp::math::maxd(1.0, seconds * rate);`
- `native_modules/vibrato_generator/vibrato_generator.cpp:171` (if-assign; uncertain)
  `if (inc > 0.5) inc = 0.5;`
- `native_modules/vibrato_generator/vibrato_generator.cpp:172` (if-assign; uncertain)
  `if (inc < -0.5) inc = -0.5;`
- `native_modules/vibrato_generator/vibrato_generator.cpp:175` (if-assign; uncertain)
  `if (smooth > 1.0) smooth = 1.0;`
- `native_modules/vibrato_generator/vibrato_generator.cpp:247` (clamp01; likely param clamp)
  `s.releaseStartEnv = soemdsp::math::clamp01(s.depthEnv);`
- `native_modules/vibrato_generator/vibrato_generator.cpp:260` (clamp01; likely param clamp)
  `const double t = soemdsp::math::clamp01(s.releaseElapsed / duration);`
- `native_modules/vibrato_generator/vibrato_generator.cpp:280` (clamp01; likely param clamp)
  `s.attackStartEnv = soemdsp::math::clamp01(s.depthEnv);`
- `native_modules/vibrato_generator/vibrato_generator.cpp:291` (clamp01; likely param clamp)
  `const double u = soemdsp::math::clamp01(s.attackElapsed / duration);`
- `native_modules/vibrato_generator/vibrato_generator.cpp:306` (clamp01; likely param clamp)
  `s.depthEnv = soemdsp::math::clamp01(s.depthEnv);`

### `native_modules/clock` (9)

- `native_modules/clock/clock.cpp:40` (if-return; uncertain)
  `if (base <= 0.0) return 0.0;`
- `native_modules/clock/clock.cpp:45` (clamp; likely param clamp)
  `const double p = clamp(phase, 0.0, 1.0);`
- `native_modules/clock/clock.cpp:46` (mind; uncertain)
  `const double attack = 1.0 - pow_nonneg(1.0 - mind(1.0, p / 0.035), 4.0);`
- `native_modules/clock/clock.cpp:47` (maxd; uncertain)
  `const double release = pow_nonneg(maxd(0.0, 1.0 - p), 1.85);`
- `native_modules/clock/clock.cpp:50` (maxd; uncertain)
  `const double liquidBend = 0.075 * dsp_sin(kPi * 2.0 * p) * pow_nonneg(maxd(0.0, 1.0 - p), 1.2);`
- `native_modules/clock/clock.cpp:52` (maxd; uncertain)
  `const double sheen = dsp_sin((sweepTurns * 2.02 + 0.17) * kPi * 2.0) * 0.16 * pow_nonneg(maxd(0.0, 1.0 - p), 2.8);`
- `native_modules/clock/clock.cpp:103` (clamp; likely safety guard)
  `const double safeStart = clamp(safe(pulseStart), 0.0, 1.0);`
- `native_modules/clock/clock.cpp:104` (clamp; likely safety guard)
  `const double safeEnd = clamp(safe(pulseEnd), 0.0, 1.0);`
- `native_modules/clock/clock.cpp:106` (maxd; likely safety guard)
  `const double rateHz = maxd(1.0, safe(sampleRate));`

### `native_modules/human_filter` (9)

- `native_modules/human_filter/human_filter.cpp:92` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/human_filter/human_filter.cpp:113` (clamp; uncertain)
  `const double w = clamp(kTwoPi * centerHz / sampleRate, 1e-9, kPi * 0.98);`
- `native_modules/human_filter/human_filter.cpp:178` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/human_filter/human_filter.cpp:179` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/human_filter/human_filter.cpp:180` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/human_filter/human_filter.cpp:181` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 2 ? 2 : mode);`
- `native_modules/human_filter/human_filter.cpp:192` (ternary; uncertain)
  `const double frequencyHz = midi_to_hz(pitch < maxPitch ? pitch : maxPitch);`
- `native_modules/human_filter/human_filter.cpp:206` (ternary; uncertain)
  `const double gainDb = (chaos < chaosMax ? chaos : chaosMax) * 14.9;`
- `native_modules/human_filter/human_filter.cpp:208` (clamp; uncertain)
  `double inputSignal = clamp(input, -2.0, 2.0);`

### `native_modules/linear_envelope` (9)

- `native_modules/linear_envelope/linear_envelope.cpp:53` (if-assign; uncertain)
  `if (x >= target) { x = target; return true; }`
- `native_modules/linear_envelope/linear_envelope.cpp:57` (if-assign; uncertain)
  `if (x <= target) { x = target; return true; }`
- `native_modules/linear_envelope/linear_envelope.cpp:118` (maxd; likely safety guard)
  `const double safeDelay = maxd(0.0, safe(delay));`
- `native_modules/linear_envelope/linear_envelope.cpp:119` (maxd; likely safety guard)
  `const double safeAttack = maxd(0.0, safe(attack));`
- `native_modules/linear_envelope/linear_envelope.cpp:120` (maxd; likely safety guard)
  `const double safeDecay = maxd(0.0, safe(decay));`
- `native_modules/linear_envelope/linear_envelope.cpp:121` (clamp; likely safety guard)
  `const double safeSustain = clamp(safe(sustain), 0.0, 1.0);`
- `native_modules/linear_envelope/linear_envelope.cpp:122` (maxd; likely safety guard)
  `const double safeRelease = maxd(0.0, safe(release));`
- `native_modules/linear_envelope/linear_envelope.cpp:124` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/linear_envelope/linear_envelope.cpp:139` (mind; uncertain)
  `const double attackIncrement = mind(period / maxd(safeAttack, period), 1.0);`

### `native_modules/mode_resonator` (9)

- `native_modules/mode_resonator/mode_resonator.cpp:72` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/mode_resonator/mode_resonator.cpp:73` (clamp; likely safety guard)
  `const double f = clamp(safe(frequencyHz), 0.0, rate * 0.499);`
- `native_modules/mode_resonator/mode_resonator.cpp:74` (maxd; likely safety guard)
  `const double decay = maxd(0.0, safe(decaySec));`
- `native_modules/mode_resonator/mode_resonator.cpp:90` (if-assign; uncertain)
  `if (omega < 1e-12) omega = 1e-12;`
- `native_modules/mode_resonator/mode_resonator.cpp:97` (maxd; uncertain)
  `const double tau = maxd(1e-6, decay);`
- `native_modules/mode_resonator/mode_resonator.cpp:100` (if-assign; uncertain)
  `if (r > 1.0) r = 1.0;`
- `native_modules/mode_resonator/mode_resonator.cpp:109` (if-assign; uncertain)
  `if (sinAbs < 1e-6) sinAbs = 1e-6;`
- `native_modules/mode_resonator/mode_resonator.cpp:171` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/mode_resonator/mode_resonator.cpp:179` (if-assign; likely safety guard)
  `if (n > kMaxNormGain) n = kMaxNormGain;`

### `native_modules/noise_gate` (9)

- `native_modules/noise_gate/noise_gate.cpp:108` (if-assign; uncertain)
  `if (closeD > openD) closeD = openD;`
- `native_modules/noise_gate/noise_gate.cpp:112` (if-assign; uncertain)
  `if (rangeD > 0.0) rangeD = 0.0;`
- `native_modules/noise_gate/noise_gate.cpp:115` (maxd; likely safety guard)
  `const double attMs = maxd(0.0, safe(attackMs));`
- `native_modules/noise_gate/noise_gate.cpp:118` (if-assign; uncertain)
  `if (relMs < 0.0) relMs = 0.0;`
- `native_modules/noise_gate/noise_gate.cpp:121` (maxd; likely safety guard)
  `const double holdSamples = maxd(0.0, safe(holdMs)) * 0.001 * rate;`
- `native_modules/noise_gate/noise_gate.cpp:190` (if-assign; likely param clamp)
  `if (st.gain > 1.0) st.gain = 1.0;`
- `native_modules/noise_gate/noise_gate.cpp:202` (if-assign; uncertain)
  `if (jack < 0.0) jack = 0.0;`
- `native_modules/noise_gate/noise_gate.cpp:203` (if-assign; uncertain)
  `if (jack > 1.0) jack = 1.0;`
- `native_modules/noise_gate/noise_gate.cpp:209` (ternary; uncertain)
  `st.lastEnv = env > 1.0 ? 1.0 : env;`

### `native_modules/robin_sinepulse_allpass` (9)

- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:125` (clamp; uncertain)
  `return clamp(f, kMinFreq, kMaxFreqRatio * sr);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:148` (clamp; likely param clamp)
  `else setup_biquad_stage(s, 0, f, clamp(s.pQLo, kMinQ, kMaxQ), fsR);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:151` (maxd; uncertain)
  `const double fLo = maxd(s.pLo, kMinFreq);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:152` (maxd; uncertain)
  `const double fHi = maxd(s.pHi, kMinFreq);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:163` (clamp; likely param clamp)
  `const double qLo = clamp(s.pQLo, kMinQ, kMaxQ);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:164` (clamp; likely param clamp)
  `const double qHi = clamp(s.pQHi, kMinQ, kMaxQ);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:169` (clamp; uncertain)
  `const double q = clamp(qLo * dsp_exp(shape_map(p, s.pQShape) * lnQ), kMinQ, kMaxQ);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:294` (clamp; likely safety guard)
  `const double st = clamp(safe(stages), 0.0, (double)kMaxStages);`
- `native_modules/robin_sinepulse_allpass/robin_sinepulse_allpass.cpp:351` (clamp; likely safety guard)
  `const double mx = clamp(safe(mix), 0.0, 1.0);`

### `native_modules/sinc` (9)

- `native_modules/sinc/sinc.cpp:43` (ternary; likely param clamp)
  `const int count = lobes < 1 ? 1 : lobes;`
- `native_modules/sinc/sinc.cpp:50` (ternary; uncertain)
  `const int requested = lobes < 1 ? 1 : lobes;`
- `native_modules/sinc/sinc.cpp:52` (ternary; likely param clamp)
  `const double safeFreq = freq > 1.0e-9 ? freq : 1.0e-9;`
- `native_modules/sinc/sinc.cpp:54` (if-assign; uncertain)
  `if (maxH < 1) maxH = 1;`
- `native_modules/sinc/sinc.cpp:55` (ternary; uncertain)
  `int harmonics = requested < maxH ? requested : maxH;`
- `native_modules/sinc/sinc.cpp:56` (if-assign; likely param clamp)
  `if (harmonics < 1) harmonics = 1;`
- `native_modules/sinc/sinc.cpp:97` (ternary; likely param clamp)
  `const double f = freq > 0.0 ? freq : 0.0;`
- `native_modules/sinc/sinc.cpp:110` (clamp11; uncertain)
  `return clamp11(value);`
- `native_modules/sinc/sinc.cpp:121` (ternary; likely param clamp)
  `const double f = freq > 0.0 ? freq : 0.0;`

### `native_modules/softwave` (9)

- `native_modules/softwave/softwave.cpp:50` (ternary; uncertain)
  `return dsp_ln(x > 1.0e-300 ? x : 1.0e-300) * 0.4342944819032518;`
- `native_modules/softwave/softwave.cpp:64` (ternary; uncertain)
  `const double f = frequencyHz > 1.0 ? frequencyHz : 1.0;`
- `native_modules/softwave/softwave.cpp:73` (clamp; likely param clamp)
  `const double m = clamp(morph, 0.0, 1.0);`
- `native_modules/softwave/softwave.cpp:96` (clamp11; uncertain)
  `return soft_acos(clamp11(a)) / (kPi * 0.5) - 1.0;`
- `native_modules/softwave/softwave.cpp:106` (clamp; uncertain)
  `const double t = clamp(mf, 0.0, 1.0);`
- `native_modules/softwave/softwave.cpp:109` (clamp11; uncertain)
  `return soft_acos(clamp11(dsp_sin(p * kPi * 2.0) * adjusted * scaling))`
- `native_modules/softwave/softwave.cpp:180` (if-assign; likely param clamp)
  `if (shape < 0) shape = 0;`
- `native_modules/softwave/softwave.cpp:181` (if-assign; uncertain)
  `if (shape > 9) shape = 9;`
- `native_modules/softwave/softwave.cpp:187` (ternary; uncertain)
  `const double aa = antialias > 0.0 ? antialias : 0.0;`

### `native_modules/spectral_resonator` (9)

- `native_modules/spectral_resonator/resonator_probe.h:30` (if-assign; likely safety guard)
  `if (frames < 32) frames = 32;`
- `native_modules/spectral_resonator/resonator_probe.h:33` (if-assign; likely safety guard)
  `if (frames > 192000) frames = 192000;`
- `native_modules/spectral_resonator/resonator_probe.h:65` (ternary; uncertain)
  `point(lo < hi ? lo : hi); point(lo < hi ? hi : lo);`
- `native_modules/spectral_resonator/spectral_resonator.cpp:107` (if-assign; uncertain)
  `if (fade > 1) fade = 1;`
- `native_modules/spectral_resonator/spectral_resonator.cpp:195` (ternary; uncertain)
  `const int tapCapacity = taps > s.tapCapacity ? taps : s.tapCapacity;`
- `native_modules/spectral_resonator/spectral_resonator.cpp:348` (ternary; uncertain)
  `const double fadeTime = finite(fadeMs) && fadeMs > 0 ? fadeMs : 0;`
- `native_modules/spectral_resonator/spectral_resonator.cpp:377` (if-assign; uncertain)
  `if (s->fade > 1) s->fade = 1;`
- `native_modules/spectral_resonator/vocoder_stft.h:126` (ternary; uncertain)
  `inline double unit(double value) { return value < 0 ? 0 : value > 1 ? 1 : value; }`
- `native_modules/spectral_resonator/vocoder_stft.h:191` (ternary; uncertain)
  `core.frame(shifts[p], unities[p], widths[p], skip > 0 ? skip : 0);`

### `native_modules/superlove_filter` (9)

- `native_modules/superlove_filter/superlove_filter.cpp:111` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/superlove_filter/superlove_filter.cpp:172` (ternary; likely param clamp)
  `seed_mix(seed_param_u32(seed), kSeedNoise, (unsigned int)(lane < 0 ? 0 : lane))`
- `native_modules/superlove_filter/superlove_filter.cpp:189` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/superlove_filter/superlove_filter.cpp:190` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/superlove_filter/superlove_filter.cpp:191` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/superlove_filter/superlove_filter.cpp:192` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/superlove_filter/superlove_filter.cpp:199` (clamp; uncertain)
  `const double cutoffHz = clamp(midi_to_hz(map01(freqNorm, -12.0, 135.0)), 0.0, 0.5 * safeRate);`
- `native_modules/superlove_filter/superlove_filter.cpp:235` (clamp; uncertain)
  `const double cutoffHz = clamp(midi_to_hz(map01(freqNorm, -12.0, 135.0)), 0.0, 0.5 * safeRate);`
- `native_modules/superlove_filter/superlove_filter.cpp:251` (clamp; uncertain)
  `const double cutoffHz = clamp(midi_to_hz(map01(freqNorm, -12.0, 135.0)), 0.0, 0.5 * safeRate);`

### `native_modules/wow_and_flutter` (9)

- `native_modules/wow_and_flutter/wow_and_flutter.cpp:51` (maxd; likely safety guard)
  `double safeRate = maxd(1.0, rate);`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:52` (maxd; uncertain)
  `double w = mind(kTwoPi / safeRate, kTauOver44100) * maxd(0.0, frequency);`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:66` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:67` (maxd; likely safety guard)
  `const double safeFrequency = maxd(0.0, safe(frequency));`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:68` (maxd; likely safety guard)
  `const double safeJitter = maxd(0.0, safe(jitter));`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:70` (clamp; likely param clamp)
  `const double increment = clamp(safeFrequency / rate, 0.0, 1.0);`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:71` (clamp; likely param clamp)
  `const double jitterInc = clamp(safeJitter / rate, 0.0, 1.0);`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:72` (clamp; uncertain)
  `const double stepSize = clamp(increment + rational_curve01(jitterInc, 0.99), 0.0, 1.0);`
- `native_modules/wow_and_flutter/wow_and_flutter.cpp:79` (clamp11; likely param clamp)
  `s.flutterOut = clamp11(s.flutterOut + step);`

### `library/include/soemdsp/musical` (8)

- `library/include/soemdsp/musical/musical_pitch.h:31` (if-assign; likely safety guard)
  `if (i < 0) i = 0;`
- `library/include/soemdsp/musical/musical_pitch.h:32` (if-assign; likely safety guard)
  `if (i > 5) i = 5;`
- `library/include/soemdsp/musical/musical_pitch.h:53` (ternary; uncertain)
  `return n > maxClasses ? maxClasses : n;`
- `library/include/soemdsp/musical/musical_pitch.h:95` (ternary; uncertain)
  `const int count = n < maxClasses ? n : maxClasses;`
- `library/include/soemdsp/musical/polyphony_voices.h:34` (if-assign; uncertain)
  `if (vel < 0) vel = 0;`
- `library/include/soemdsp/musical/polyphony_voices.h:35` (if-assign; uncertain)
  `if (vel > 127) vel = 127;`
- `library/include/soemdsp/musical/polyphony_voices.h:64` (ternary; uncertain)
  `return n > maxOut ? maxOut : n;`
- `library/include/soemdsp/musical/polyphony_voices.h:78` (if-assign; uncertain)
  `if (laneCount > kPolyphonyMaxVoices) laneCount = kPolyphonyMaxVoices;`

### `native_modules/chord_pad` (8)

- `native_modules/chord_pad/chord_pad.cpp:46` (if-assign; likely safety guard)
  `if (n < 0) n = 0;`
- `native_modules/chord_pad/chord_pad.cpp:47` (if-assign; likely safety guard)
  `if (n > 6) n = 6;`
- `native_modules/chord_pad/chord_pad.cpp:68` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/chord_pad/chord_pad.cpp:69` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`
- `native_modules/chord_pad/chord_pad.cpp:124` (if-assign; uncertain)
  `if (gate < 0.0) gate = 0.0;`
- `native_modules/chord_pad/chord_pad.cpp:125` (if-assign; uncertain)
  `if (gate > 1.0) gate = 1.0;`
- `native_modules/chord_pad/chord_pad.cpp:127` (if-assign; uncertain)
  `if (octOff < -4) octOff = -4;`
- `native_modules/chord_pad/chord_pad.cpp:128` (if-assign; uncertain)
  `if (octOff > 4) octOff = 4;`

### `native_modules/electro_snare` (8)

- `native_modules/electro_snare/electro_snare.cpp:259` (clamp; likely param clamp)
  `s.fOut = clamp(safe(tune), 1.0, 0.45 * sr);  // f out at rest = Tune (no bend)`
- `native_modules/electro_snare/electro_snare.cpp:266` (clamp; likely safety guard)
  `const double f0 = clamp(safe(tune), 1.0, 0.45 * sr);`
- `native_modules/electro_snare/electro_snare.cpp:267` (clamp; likely safety guard)
  `const double tn = clamp(safe(tone), 0.0, 1.0);`
- `native_modules/electro_snare/electro_snare.cpp:268` (clamp; likely safety guard)
  `const double sn = clamp(safe(snappy), 0.0, 1.0);`
- `native_modules/electro_snare/electro_snare.cpp:269` (clamp; likely safety guard)
  `const double bd = clamp(safe(bodyDecay), 0.001, 10.0);`
- `native_modules/electro_snare/electro_snare.cpp:270` (clamp; likely safety guard)
  `const double nd = clamp(safe(snapDecay), 0.001, 10.0);`
- `native_modules/electro_snare/electro_snare.cpp:271` (clamp; likely safety guard)
  `const double bendOct = clamp(safe(bend), 0.0, 8.0);`
- `native_modules/electro_snare/electro_snare.cpp:281` (ternary; uncertain)
  `const double noiseQ = nq > 1e-9 ? nq : 1e-9;`

### `native_modules/electro_tom` (8)

- `native_modules/electro_tom/electro_tom.cpp:202` (mind; likely safety guard)
  `const double f = mind(bendOct != 0.0 ? f0 * dsp_exp2(bendOct * level) : f0, nyq);`
- `native_modules/electro_tom/electro_tom.cpp:218` (mind; likely safety guard)
  `s.fOut = mind(f, nyq);`
- `native_modules/electro_tom/electro_tom.cpp:223` (mind; likely safety guard)
  `s.ph1 = phase_advance(s.ph1, mind(f, nyq), sr);`
- `native_modules/electro_tom/electro_tom.cpp:224` (mind; likely safety guard)
  `s.ph2 = phase_advance(s.ph2, mind(f * k909R2, nyq), sr);`
- `native_modules/electro_tom/electro_tom.cpp:225` (mind; likely safety guard)
  `s.ph3 = phase_advance(s.ph3, mind(f * k909R3, nyq), sr);`
- `native_modules/electro_tom/electro_tom.cpp:241` (mind; likely safety guard)
  `s.fOut = mind(f, nyq);`
- `native_modules/electro_tom/electro_tom.cpp:243` (mind; likely safety guard)
  `s.ph1 = phase_advance(s.ph1, mind(f, nyq), sr);`
- `native_modules/electro_tom/electro_tom.cpp:246` (mind; likely safety guard)
  `const double lpHz = mind(300.0 * dsp_exp2(tn * 5.321928094887363), nyq);  // 300 Hz -> 12 kHz`

### `native_modules/ellipsoid` (8)

- `native_modules/ellipsoid/ellipsoid.cpp:22` (ternary; uncertain)
  `const double f = frequencyHz > 0.0 ? frequencyHz : 0.0;`
- `native_modules/ellipsoid/ellipsoid.cpp:23` (clamp; uncertain)
  `return clamp((kTwoPi * f) / sr, 0.0, 1.0);`
- `native_modules/ellipsoid/ellipsoid.cpp:37` (clamp; likely param clamp)
  `double c = 1.0 - clamp(shape, 0.0, 1.0);`
- `native_modules/ellipsoid/ellipsoid.cpp:40` (if-assign; uncertain)
  `if (c < cFloor) c = cFloor;`
- `native_modules/ellipsoid/ellipsoid.cpp:69` (clamp11; uncertain)
  `const double safeOffset = clamp11(offset);`
- `native_modules/ellipsoid/ellipsoid.cpp:70` (ternary; uncertain)
  `double s = scale < 0.0 ? 0.0 : scale;`
- `native_modules/ellipsoid/ellipsoid.cpp:73` (if-assign; uncertain)
  `if (s < scaleFloor) s = scaleFloor;`
- `native_modules/ellipsoid/ellipsoid.cpp:135` (if-assign; uncertain)
  `if (c > 1.0e9) c = 1.0e9;`

### `native_modules/eq_filter` (8)

- `native_modules/eq_filter/eq_filter.cpp:97` (if-assign; uncertain)
  `if (safeMode < 0) safeMode = 0;`
- `native_modules/eq_filter/eq_filter.cpp:98` (if-assign; uncertain)
  `if (safeMode > 9) safeMode = 9;`
- `native_modules/eq_filter/eq_filter.cpp:100` (ternary; likely param clamp)
  `double freq = rawFreq < 0.0 ? 0.0 : rawFreq;`
- `native_modules/eq_filter/eq_filter.cpp:102` (if-assign; uncertain)
  `if (freq > ny) freq = ny;`
- `native_modules/eq_filter/eq_filter.cpp:153` (if-assign; uncertain)
  `if (safeMode < 0) safeMode = 0;`
- `native_modules/eq_filter/eq_filter.cpp:154` (if-assign; uncertain)
  `if (safeMode > 9) safeMode = 9;`
- `native_modules/eq_filter/eq_filter.cpp:159` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/eq_filter/eq_filter.cpp:160` (if-assign; likely safety guard)
  `if (n > kMaxCascade) n = kMaxCascade;`

### `native_modules/exponential_delay` (8)

- `native_modules/exponential_delay/exponential_delay.cpp:126` (if-assign; uncertain)
  `if (x > 1.0) x = 1.0;`
- `native_modules/exponential_delay/exponential_delay.cpp:179` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/exponential_delay/exponential_delay.cpp:184` (if-assign; uncertain)
  `if (timeSec > kMaxDelaySeconds) timeSec = kMaxDelaySeconds;`
- `native_modules/exponential_delay/exponential_delay.cpp:187` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/exponential_delay/exponential_delay.cpp:188` (if-assign; likely safety guard)
  `if (n > kMaxTaps) n = kMaxTaps;`
- `native_modules/exponential_delay/exponential_delay.cpp:192` (if-assign; uncertain)
  `if (mx > 1.0) mx = 1.0;`
- `native_modules/exponential_delay/exponential_delay.cpp:196` (if-assign; uncertain)
  `if (offsetSec > kMaxDelaySeconds) offsetSec = kMaxDelaySeconds;`
- `native_modules/exponential_delay/exponential_delay.cpp:206` (ternary; likely param clamp)
  `const double absAmount = amount > 0.0 ? amount : 0.0;`

### `native_modules/fret_quantizer` (8)

- `native_modules/fret_quantizer/fret_quantizer.cpp:79` (clamp01; likely safety guard)
  `double clamp01(double value) { return maximum(0.0, minimum(1.0, value)); }`
- `native_modules/fret_quantizer/fret_quantizer.cpp:107` (if-assign; uncertain)
  `if (hi <= lo) hi = lo + 1;`
- `native_modules/fret_quantizer/fret_quantizer.cpp:108` (clamp01; uncertain)
  `const double position = clamp01((pitch - lo) / (hi - lo));`
- `native_modules/fret_quantizer/fret_quantizer.cpp:128` (clamp01; uncertain)
  `up01Shape = clamp01(up01Shape);`
- `native_modules/fret_quantizer/fret_quantizer.cpp:129` (clamp01; uncertain)
  `down01Shape = clamp01(down01Shape);`
- `native_modules/fret_quantizer/fret_quantizer.cpp:130` (clamp01; uncertain)
  `upBipolarShape = clamp01(upBipolarShape);`
- `native_modules/fret_quantizer/fret_quantizer.cpp:131` (clamp01; uncertain)
  `downBipolarShape = clamp01(downBipolarShape);`
- `native_modules/fret_quantizer/fret_quantizer.cpp:149` (ternary; uncertain)
  `const int source = modulationSource < 0 ? 0 : modulationSource > 2 ? 2 : modulationSource;`

### `native_modules/henon_map` (8)

- `native_modules/henon_map/henon_map.cpp:61` (ternary; likely param clamp)
  `const double safeRate = rate > 0.0 ? rate : 0.0;`
- `native_modules/henon_map/henon_map.cpp:62` (clamp; uncertain)
  `const double safeA = clamp(safe_bounded(a), 0.0, 2.0);`
- `native_modules/henon_map/henon_map.cpp:63` (clamp11; uncertain)
  `const double safeB = clamp11(safe_bounded(b));`
- `native_modules/henon_map/henon_map.cpp:64` (ternary; uncertain)
  `const double rateHz = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/henon_map/henon_map.cpp:67` (clamp11; likely param clamp)
  `s.x = clamp11(safe_bounded(seedX));`
- `native_modules/henon_map/henon_map.cpp:68` (clamp11; likely param clamp)
  `s.y = clamp11(safe_bounded(seedY));`
- `native_modules/henon_map/henon_map.cpp:80` (clamp; likely param clamp)
  `s.x = clamp(safe_bounded(nextX), -4.0, 4.0);`
- `native_modules/henon_map/henon_map.cpp:81` (clamp; likely param clamp)
  `s.y = clamp(safe_bounded(nextY), -4.0, 4.0);`

### `native_modules/jerobeam_spiral` (8)

- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:55` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:73` (if-assign; uncertain)
  `if (ax > 1.0) ax = 1.0;`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:97` (clamp; uncertain)
  `const double warp = clamp(sharp, 0.001, 0.999);`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:120` (clamp; likely param clamp)
  `const double clampMorph01 = clamp(morph, 0.0, 1.0);`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:121` (clamp; likely param clamp)
  `const double clampMorph02 = clamp(morph, 0.0, 2.0);`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:245` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:246` (maxd; uncertain)
  `const double dense = maxd(absd(density), 1e-6);`
- `native_modules/jerobeam_spiral/jerobeam_spiral.cpp:247` (maxd; uncertain)
  `const double div = maxd(size, 0.1);`

### `native_modules/ladder_filter` (8)

- `native_modules/ladder_filter/ladder_filter.cpp:113` (ternary; likely param clamp)
  `const double safeFreq = frequency < 0.0 ? 0.0 : (frequency > maxFreq ? maxFreq : frequency);`
- `native_modules/ladder_filter/ladder_filter.cpp:114` (ternary; uncertain)
  `const double coeffFreq = safeFreq < 1e-9 ? 1e-9 : safeFreq;`
- `native_modules/ladder_filter/ladder_filter.cpp:115` (ternary; likely param clamp)
  `const double feedback  = resonance < 0.0 ? 0.0 : (resonance > 1.0 ? 1.0 : resonance);`
- `native_modules/ladder_filter/ladder_filter.cpp:116` (ternary; uncertain)
  `const int safeMode    = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/ladder_filter/ladder_filter.cpp:117` (ternary; uncertain)
  `const int safeStages  = stages < 1 ? 1 : (stages > 4 ? 4 : stages);`
- `native_modules/ladder_filter/ladder_filter.cpp:145` (ternary; uncertain)
  `const double safeDenom = denom < 1e-12 ? 1e-12 : denom;`
- `native_modules/ladder_filter/ladder_filter.cpp:147` (ternary; uncertain)
  `const double g2sq  = g2 * g2 < 1e-12 ? 1e-12 : g2 * g2;`
- `native_modules/ladder_filter/ladder_filter.cpp:273` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/sine_wavetable` (8)

- `native_modules/sine_wavetable/sine_wavetable.cpp:39` (clamp; uncertain)
  `double t = clamp(value, 0.0, 1.0);`
- `native_modules/sine_wavetable/sine_wavetable.cpp:44` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/sine_wavetable/sine_wavetable.cpp:46` (maxd; uncertain)
  `const double freq = maxd(0.0, frequency < 0.0 ? -frequency : frequency);`
- `native_modules/sine_wavetable/sine_wavetable.cpp:47` (mind; likely safety guard)
  `const double fadeStart = mind(20000.0, nyquist * 0.9);`
- `native_modules/sine_wavetable/sine_wavetable.cpp:50` (maxd; likely safety guard)
  `const double progress = (freq - fadeStart) / maxd(1.0, nyquist - fadeStart);`
- `native_modules/sine_wavetable/sine_wavetable.cpp:66` (if-return; uncertain)
  `if (method < 0) return 0;`
- `native_modules/sine_wavetable/sine_wavetable.cpp:67` (if-return; uncertain)
  `if (method > 3) return 3;`
- `native_modules/sine_wavetable/sine_wavetable.cpp:115` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`

### `native_modules/trigger_counter` (8)

- `native_modules/trigger_counter/trigger_counter.cpp:35` (if-return; uncertain)
  `if (b <= 0.0) return 0.0;`
- `native_modules/trigger_counter/trigger_counter.cpp:77` (maxd; likely safety guard)
  `const double safeCountMax = maxd(1.0, safe(countMax));`
- `native_modules/trigger_counter/trigger_counter.cpp:78` (maxd; likely safety guard)
  `const double safeIncrement = maxd(0.0, safe(increment));`
- `native_modules/trigger_counter/trigger_counter.cpp:79` (maxd; likely safety guard)
  `const double safePulseTime = maxd(0.0, safe(pulseTime));`
- `native_modules/trigger_counter/trigger_counter.cpp:81` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/trigger_counter/trigger_counter.cpp:92` (maxd; likely safety guard)
  `s.remainingSamples = maxd(1.0, dsp_floor(safePulseTime * rate + 0.5));`
- `native_modules/trigger_counter/trigger_counter.cpp:100` (maxd; uncertain)
  `s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);`
- `native_modules/trigger_counter/trigger_counter.cpp:102` (clamp; likely param clamp)
  `s.lastCountOut = safe(clamp(s.count / safeCountMax, 0.0, 1.0) * safeLevel);`

### `native_modules/blit` (7)

- `native_modules/blit/blit.cpp:110` (clamp; uncertain)
  `const double dt = clamp(phaseIncMag, 1.0e-6, 0.5);`
- `native_modules/blit/blit.cpp:124` (clamp11; uncertain)
  `return -clamp11(sawARaw);`
- `native_modules/blit/blit.cpp:126` (clamp11; uncertain)
  `return clamp11(squareRaw);`
- `native_modules/blit/blit.cpp:129` (clamp11; uncertain)
  `const double sqOut = clamp11(squareRaw);`
- `native_modules/blit/blit.cpp:133` (clamp11; uncertain)
  `return clamp11(slot.triState);`
- `native_modules/blit/blit.cpp:139` (clamp11; uncertain)
  `return clamp11(sawARaw);`
- `native_modules/blit/blit.cpp:178` (ternary; uncertain)
  `const int safeWaveform = waveform < 0 ? 0 : (waveform > 4 ? 4 : waveform);`

### `native_modules/degree_phrase` (7)

- `native_modules/degree_phrase/degree_phrase.cpp:111` (if-assign; uncertain)
  `if (steps < 1) steps = 1;`
- `native_modules/degree_phrase/degree_phrase.cpp:112` (if-assign; uncertain)
  `if (steps > 8) steps = 8;`
- `native_modules/degree_phrase/degree_phrase.cpp:113` (clamp; likely safety guard)
  `const double mutate = clamp(safe(mutateIn), 0.0, 1.0);`
- `native_modules/degree_phrase/degree_phrase.cpp:115` (if-assign; uncertain)
  `if (oct < 0) oct = 0;`
- `native_modules/degree_phrase/degree_phrase.cpp:116` (if-assign; uncertain)
  `if (oct > 4) oct = 4;`
- `native_modules/degree_phrase/degree_phrase.cpp:140` (if-assign; uncertain)
  `if (d < 0) d = 0;`
- `native_modules/degree_phrase/degree_phrase.cpp:180` (if-assign; uncertain)
  `if (s.liveDegrees[ji] >= span) s.liveDegrees[ji] = span - 1;`

### `native_modules/jerobeam_kepler_bouwkamp` (7)

- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:50` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:92` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:93` (clamp; uncertain)
  `const int firstPolygon = (int)clamp(__builtin_trunc(start), 3.0, 20.0);`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:94` (clamp; uncertain)
  `const int n = (int)clamp(__builtin_trunc(length), 1.0, 20.0);`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:95` (clamp; uncertain)
  `const double circleblend = clamp(circles, 0.0001, 0.9999);`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:105` (clamp; uncertain)
  `double polygonPhas = clamp((stepPhas - circleblend) / (1.0 - circleblend), 0.0, 1.0);`
- `native_modules/jerobeam_kepler_bouwkamp/jerobeam_kepler_bouwkamp.cpp:106` (clamp; uncertain)
  `double circlePhas = clamp(stepPhas / circleblend, 0.0, 1.0);`

### `native_modules/jerobeam_radar` (7)

- `native_modules/jerobeam_radar/jerobeam_radar.cpp:64` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:152` (clamp; uncertain)
  `const double sinPhas = clamp(dsp_pow(trisaw(sphas * length * dens, tri2), pow2), -1.0e+100, 1.0e+100);`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:174` (clamp; uncertain)
  `phas = clamp(phas - frontring / dens, 0.0, 1.0);`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:279` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:291` (clamp; uncertain)
  `const double pow2 = clamp(shade, -80.0, 80.0);`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:293` (ternary; uncertain)
  `const double safeLap = lapPlusOne > 1.0e-6 ? lapPlusOne : 1.0e-6;`
- `native_modules/jerobeam_radar/jerobeam_radar.cpp:296` (ternary; uncertain)
  `dens = dens < 1.0e+6 ? dens : 1.0e+6;`

### `native_modules/linear_attack_release` (7)

- `native_modules/linear_attack_release/linear_attack_release.cpp:39` (if-assign; uncertain)
  `if (x >= target) { x = target; return true; }`
- `native_modules/linear_attack_release/linear_attack_release.cpp:43` (if-assign; uncertain)
  `if (x <= target) { x = target; return true; }`
- `native_modules/linear_attack_release/linear_attack_release.cpp:84` (maxd; likely safety guard)
  `const double safeAttack = maxd(0.0, safe(attack));`
- `native_modules/linear_attack_release/linear_attack_release.cpp:85` (maxd; likely safety guard)
  `const double safeRelease = maxd(0.0, safe(release));`
- `native_modules/linear_attack_release/linear_attack_release.cpp:89` (if-assign; uncertain)
  `if (mode < 0) mode = 0;`
- `native_modules/linear_attack_release/linear_attack_release.cpp:90` (if-assign; uncertain)
  `if (mode > 1) mode = 1;`
- `native_modules/linear_attack_release/linear_attack_release.cpp:116` (mind; uncertain)
  `const double attackIncrement = mind(period / maxd(safeAttack, period), 1.0);`

### `native_modules/lorenz_attractor` (7)

- `native_modules/lorenz_attractor/lorenz_attractor.cpp:105` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:106` (maxd; likely safety guard)
  `const double safeSpeed = maxd(0.0, safe(speed));`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:107` (maxd; likely safety guard)
  `const double safeSigma = maxd(0.0, safe(sigma));`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:109` (maxd; likely safety guard)
  `const double safeBeta = maxd(0.0, safe(beta));`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:111` (maxd; likely safety guard)
  `const int steps = (int)maxd(1.0, lorenz_dsp_ceil_trunc(dt / 0.0007));`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:133` (clamp; likely safety guard)
  `const double depth = clamp(safe(zDepth), 0.0, 1.0);`
- `native_modules/lorenz_attractor/lorenz_attractor.cpp:135` (maxd; likely safety guard)
  `const double finalScale = maxd(0.0, safe(scale)) * depthScale;`

### `native_modules/phase_disperse` (7)

- `native_modules/phase_disperse/phase_disperse.cpp:53` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/phase_disperse/phase_disperse.cpp:55` (clamp; likely param clamp)
  `const double f = clamp(raw, 0.0, rate * 0.49);`
- `native_modules/phase_disperse/phase_disperse.cpp:56` (clamp; likely safety guard)
  `const double safeQ = clamp(safe(q), 0.05, 40.0);`
- `native_modules/phase_disperse/phase_disperse.cpp:97` (clamp; uncertain)
  `return clamp(n, 1.0, (double)kMaxStages);`
- `native_modules/phase_disperse/phase_disperse.cpp:134` (if-assign; uncertain)
  `if (full < 0) full = 0;`
- `native_modules/phase_disperse/phase_disperse.cpp:135` (if-assign; uncertain)
  `if (full > kMaxStages) full = kMaxStages;`
- `native_modules/phase_disperse/phase_disperse.cpp:139` (ternary; uncertain)
  `const int maxFull = full < kMaxStages ? full : kMaxStages;`

### `native_modules/smooth_graph` (7)

- `native_modules/smooth_graph/smooth_graph.cpp:43` (if-assign; uncertain)
  `if (m < 0) m = 0;`
- `native_modules/smooth_graph/smooth_graph.cpp:44` (if-assign; uncertain)
  `if (m > 3) m = 3;`
- `native_modules/smooth_graph/smooth_graph.cpp:124` (clamp; likely safety guard)
  `const double u = clamp(safe(tension), 0.0, 1.0);`
- `native_modules/smooth_graph/smooth_graph.cpp:189` (clamp_int; uncertain)
  `const int targetCount = clamp_int(degree + 1, 2, s.count);`
- `native_modules/smooth_graph/smooth_graph.cpp:199` (clamp_int; uncertain)
  `return clamp_int(start, 0, s.count - targetCount);`
- `native_modules/smooth_graph/smooth_graph.cpp:207` (clamp_int; uncertain)
  `const int targetCount = clamp_int(degree + 1, 2, s.count);`
- `native_modules/smooth_graph/smooth_graph.cpp:316` (clamp11; likely safety guard)
  `return clamp11(eval_curve(s, safe(x), normalize_mode(smoothingMode), safe(tension)));`

### `native_modules/speaker_protector2` (7)

- `native_modules/speaker_protector2/speaker_protector2.cpp:54` (ternary; uncertain)
  `const double frequencyValue = frequencyHz < 0.0 ? 0.0 : frequencyHz;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:56` (if-assign; uncertain)
  `if (w > kTauOver44100) w = kTauOver44100;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:77` (ternary; uncertain)
  `const double time = seconds < 0.0 ? 0.0 : seconds;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:126` (if-assign; uncertain)
  `if (hs < 1) hs = 1;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:243` (ternary; likely safety guard)
  `int n = frames < 0 ? 0 : frames;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:244` (if-assign; likely safety guard)
  `if (n > kMaxBlockFrames) n = kMaxBlockFrames;`
- `native_modules/speaker_protector2/speaker_protector2.cpp:253` (ternary; likely param clamp)
  `const double rate = is_finite(sampleRate) ? (sampleRate < 1.0 ? 1.0 : sampleRate) : 44100.0;`

### `native_modules/spectral_delay` (7)

- `native_modules/spectral_delay/delay_engine.h:70` (clamp01; likely safety guard)
  `const double u=soemdsp::math::clamp01(hz==0 ? 0 : hz*(nyquist-s.pivot)/(hz*(nyquist-2*s.pivot)+nyquist*s.pivot));`
- `native_modules/spectral_delay/delay_engine.h:94` (ternary; uncertain)
  `const Complex old=read(c,k,delay>=1 ? delay:1,{0,0});`
- `native_modules/spectral_delay/delay_engine.h:96` (ternary; uncertain)
  `const Complex other=s.crossfeed>0 && feedbackGains[k]!=0 ? read(1-c,k,delay>=1 ? delay:1,{0,0}):old;`
- `native_modules/spectral_delay/delay_engine.h:164` (ternary; uncertain)
  `warm=needed>0 ? needed:0;`
- `native_modules/spectral_delay/delay_engine.h:167` (clamp01; likely param clamp)
  `mix=soemdsp::math::clamp01(mix);`
- `native_modules/spectral_delay/delay_engine.h:190` (clamp01; likely param clamp)
  `const double y=chain_member_sample(cores,slotEpoch,slotSize,slotOverlap,out,inA,chA,inB,chB,f,soemdsp::math::clamp01(mix),bypass,right,`
- `native_modules/spectral_delay/spectral_delay.cpp:47` (clamp11, clamp01; likely param clamp)
  `s->settings={base,spread,pivot,soemdsp::math::clamp11(curve),feedback,rate,tiltDb,soemdsp::math::clamp01(crossfeed)};s->error=0;`

### `native_modules/spectral_freeze` (7)

- `native_modules/spectral_freeze/freeze_engine.h:19` (ternary; uncertain)
  `return m < 0 ? 0 : m > 2 ? 2 : m;`
- `native_modules/spectral_freeze/freeze_engine.h:24` (ternary; uncertain)
  `return decay < kDecayT60Min ? kDecayT60Min : decay;`
- `native_modules/spectral_freeze/freeze_engine.h:27` (ternary; uncertain)
  `inline double unit(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }`
- `native_modules/spectral_freeze/freeze_engine.h:35` (if-assign; uncertain)
  `if (follow > 1) follow = 1;`
- `native_modules/spectral_freeze/freeze_engine.h:125` (if-assign; uncertain)
  `if (measured < 0) measured = 0;`
- `native_modules/spectral_freeze/spectral_freeze.cpp:191` (ternary; uncertain)
  `s->desired = length; s->captureBlendMs = blendMs > 0 ? blendMs : 0; s->refreshHz = refreshHz > 0 ? refreshHz : 0;`
- `native_modules/spectral_freeze/spectral_freeze.cpp:192` (ternary; uncertain)
  `s->recaptureHz = recaptureHz > 0 ? recaptureHz : 0;`

### `native_modules/yellowjacket_filter` (7)

- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:60` (if-assign; uncertain)
  `if (sqrtVal < 1e-12) sqrtVal = 1e-12;`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:66` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:126` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:127` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:128` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:140` (ternary; uncertain)
  `const double frequencyHz = midi_to_hz(pitch < maxPitch ? pitch : maxPitch);`
- `native_modules/yellowjacket_filter/yellowjacket_filter.cpp:149` (clamp; uncertain)
  `double inputSignal = clamp(input * 4.0, -7.0, 7.0);`

### `library/include/soemdsp/dynamics` (6)

- `library/include/soemdsp/dynamics/dynamics.h:21` (clamp; uncertain)
  `return clamp(1.0 - soemdsp_maths::dsp_exp(x), 0.0, 1.0);`
- `library/include/soemdsp/dynamics/dynamics.h:31` (clamp; uncertain)
  `return clamp(1.0 - soemdsp_maths::dsp_exp(-soemdsp::constant::kTAU * f / sr), 0.0, 1.0);`
- `library/include/soemdsp/dynamics/dynamics.h:36` (clamp; likely safety guard)
  `const double c = clamp(soemdsp::debug::safe(coeff), 0.0, 1.0);`
- `library/include/soemdsp/dynamics/ms_gain_computer.h:20` (maxd; likely safety guard)
  `return attMs <= 0.0 ? 1.0 : 1.0 - dsp_exp(-1.0 / maxd(1.0, attMs * 0.001 * sampleRate));`
- `library/include/soemdsp/dynamics/ms_gain_computer.h:25` (maxd; likely safety guard)
  `return 1.0 - dsp_exp(-1.0 / maxd(1.0, relMs * 0.001 * sampleRate));`
- `library/include/soemdsp/dynamics/ms_gain_computer.h:52` (if-assign; uncertain)
  `if (targetGain > 1.0) targetGain = 1.0;`

### `native_modules/chaotic_phase_locking_filter` (6)

- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:35` (if-assign; uncertain)
  `if (sqrtVal < 1e-12) sqrtVal = 1e-12;`
- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:64` (clamp; uncertain)
  `double wc = clamp(rawWc, 1e-9, kPi * 0.98);`
- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:115` (clamp; likely param clamp)
  `const double freqNorm = clamp(frequency, 0.0, 1.0);`
- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:116` (clamp; likely param clamp)
  `const double reso = clamp(resonance, 0.0, 1.0);`
- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:117` (clamp; uncertain)
  `const double chaos = clamp(chaosAmount, 0.0, 1.0);`
- `native_modules/chaotic_phase_locking_filter/chaotic_phase_locking_filter.cpp:120` (clamp; uncertain)
  `const double cutoffHz = clamp(midi_to_hz(map01(freqNorm, -12.0, 135.0)), 0.0, 0.5 * safeRate);`

### `native_modules/chua_attractor` (6)

- `native_modules/chua_attractor/chua_attractor.cpp:76` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/chua_attractor/chua_attractor.cpp:77` (ternary; uncertain)
  `const double safeSpeed = speed > 0.0 ? speed : 0.0;`
- `native_modules/chua_attractor/chua_attractor.cpp:88` (if-assign; uncertain)
  `if (steps < 1) steps = 1;`
- `native_modules/chua_attractor/chua_attractor.cpp:104` (clamp; likely param clamp)
  `s.x = clamp(s.x, -20.0, 20.0);`
- `native_modules/chua_attractor/chua_attractor.cpp:105` (clamp; likely param clamp)
  `s.y = clamp(s.y, -20.0, 20.0);`
- `native_modules/chua_attractor/chua_attractor.cpp:106` (clamp; likely param clamp)
  `s.z = clamp(s.z, -20.0, 20.0);`

### `native_modules/crossfade` (6)

- `native_modules/crossfade/crossfade.cpp:33` (clamp_int; likely safety guard)
  `switch (clamp_int(index, 0, 3)) {`
- `native_modules/crossfade/crossfade.cpp:49` (clamp_int; likely safety guard)
  `const int last = clamp_int((int)(safe(lastIndex) + (safe(lastIndex) >= 0.0 ? 0.5 : -0.5)), 1, 3);`
- `native_modules/crossfade/crossfade.cpp:50` (clamp; likely safety guard)
  `const double addr = clamp(safe(crossfade), 0.0, (double)last);`
- `native_modules/crossfade/crossfade.cpp:52` (clamp_int; uncertain)
  `i0 = clamp_int(i0, 0, last);`
- `native_modules/crossfade/crossfade.cpp:53` (clamp_int; uncertain)
  `const int i1 = clamp_int(i0 + 1, 0, last);`
- `native_modules/crossfade/crossfade.cpp:54` (clamp; uncertain)
  `const double frac = clamp(addr - (double)i0, 0.0, 1.0);`

### `native_modules/delayed_trigger` (6)

- `native_modules/delayed_trigger/delayed_trigger.cpp:70` (maxd; likely safety guard)
  `const double safeDelay = maxd(0.0, safe(delay));`
- `native_modules/delayed_trigger/delayed_trigger.cpp:71` (maxd; likely safety guard)
  `const double safePulseTime = maxd(0.0, safe(pulseTime));`
- `native_modules/delayed_trigger/delayed_trigger.cpp:73` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`
- `native_modules/delayed_trigger/delayed_trigger.cpp:86` (maxd; uncertain)
  `s.waitSamples = maxd(0.0, dsp_floor(safeDelay * rate + 0.5));`
- `native_modules/delayed_trigger/delayed_trigger.cpp:93` (maxd; likely safety guard)
  `s.remainingSamples = maxd(1.0, dsp_floor(safePulseTime * rate + 0.5));`
- `native_modules/delayed_trigger/delayed_trigger.cpp:103` (maxd; uncertain)
  `s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);`

### `native_modules/dispersion` (6)

- `native_modules/dispersion/dispersion.cpp:29` (if-assign; likely param clamp)
  `ratioRamp=(int)(.01*rate);if(ratioRamp<1)ratioRamp=1;`
- `native_modules/dispersion/dispersion.cpp:33` (clamp01; likely param clamp)
  `const double p=count>1?soemdsp::math::clamp01((double)i/(count-1)):0;`
- `native_modules/dispersion/dispersion.cpp:54` (clamp11; likely param clamp)
  `geometry(changing?next:current,spreadOct,soemdsp::math::clamp11(contour),stereo,rate);`
- `native_modules/dispersion/dispersion.cpp:71` (clamp11; uncertain)
  `s.a=soemdsp::math::clamp11((1-modeAmount)*one.b0*directionFactor+modeAmount*two.b0);`
- `native_modules/dispersion/dispersion.cpp:72` (clamp11; uncertain)
  `s.k1=soemdsp::math::clamp11(1-modeAmount+modeAmount*two.inner*directionFactor);`
- `native_modules/dispersion/dispersion.cpp:82` (clamp01; likely param clamp)
  `const double wet=changing?old+blend*(fresh-old):old;output[c]=outputGain*(inputs[c]+soemdsp::math::clamp01(mix)*(wet-inputs[c]));`

### `native_modules/graphic_eq` (6)

- `native_modules/graphic_eq/graphic_eq.cpp:63` (if-assign; uncertain)
  `if (g > kBandDbClamp) g = kBandDbClamp;`
- `native_modules/graphic_eq/graphic_eq.cpp:93` (if-assign; uncertain)
  `if (w0 < 1.0e-6) w0 = 1.0e-6;`
- `native_modules/graphic_eq/graphic_eq.cpp:201` (ternary; uncertain)
  `const int n = count < kBandCount ? count : kBandCount;`
- `native_modules/graphic_eq/graphic_eq.cpp:233` (if-assign; likely param clamp)
  `if (wet < 0.0) wet = 0.0;`
- `native_modules/graphic_eq/graphic_eq.cpp:234` (if-assign; likely param clamp)
  `if (wet > 1.0) wet = 1.0;`
- `native_modules/graphic_eq/graphic_eq.cpp:240` (if-assign; uncertain)
  `if (q > 24.0) q = 24.0;`

### `native_modules/jerobeam_wirdo_spiral` (6)

- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:39` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:88` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:89` (clamp; uncertain)
  `const double tri = clamp(sharp, 0.0, 1.0);`
- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:91` (clamp; uncertain)
  `const double safeScrap = clamp(scrap, 0.0001, 1.0);`
- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:102` (clamp; uncertain)
  `const double denom = clamp((dens < 0.0 ? -dens : dens) * syncCut, 1.0, 1000.0);`
- `native_modules/jerobeam_wirdo_spiral/jerobeam_wirdo_spiral.cpp:105` (clamp; uncertain)
  `const double crossbow = crossPhas * length - clamp(length - 1.0, 0.0, 1.0);`

### `native_modules/sine_warp` (6)

- `native_modules/sine_warp/sine_warp.cpp:93` (if-assign; uncertain)
  `if (dt1 > 0.5) dt1 = 0.5;`
- `native_modules/sine_warp/sine_warp.cpp:145` (if-assign; uncertain)
  `if (phaseInc > 0.5) phaseInc = 0.5;`
- `native_modules/sine_warp/sine_warp.cpp:146` (if-assign; uncertain)
  `if (phaseInc < -0.5) phaseInc = -0.5;`
- `native_modules/sine_warp/sine_warp.cpp:150` (if-assign; uncertain)
  `if (waveMode < 0) waveMode = 0;`
- `native_modules/sine_warp/sine_warp.cpp:151` (if-assign; uncertain)
  `if (waveMode > 1) waveMode = 1;`
- `native_modules/sine_warp/sine_warp.cpp:177` (ternary; uncertain)
  `y += s.syncJump * poly_blep(s.syncT, dt > 1.0e-12 ? dt : 1.0e-12);`

### `native_modules/surge_oscillator` (6)

- `native_modules/surge_oscillator/surge_oscillator.cpp:63` (clamp; uncertain)
  `const double dt = clamp(phaseIncrement < 0.0 ? -phaseIncrement : phaseIncrement, 1.0e-6, 0.5);`
- `native_modules/surge_oscillator/surge_oscillator.cpp:85` (clamp11; uncertain)
  `next = clamp11(next);`
- `native_modules/surge_oscillator/surge_oscillator.cpp:172` (clamp; uncertain)
  `const double increment = clamp(frequencyHz / safeSampleRate, -0.5, 0.5);`
- `native_modules/surge_oscillator/surge_oscillator.cpp:178` (clamp; uncertain)
  `const double masterIncrement = clamp(syncFrequencyHz / safeSampleRate, -0.5, 0.5);`
- `native_modules/surge_oscillator/surge_oscillator.cpp:195` (clamp; uncertain)
  `const double frac = (crossing && denom > 1.0e-9) ? clamp(-prevSync / denom, 0.0, 1.0) : 0.0;`
- `native_modules/surge_oscillator/surge_oscillator.cpp:210` (ternary; uncertain)
  `const int safeWaveform = waveform < 0 ? 0 : (waveform > 3 ? 3 : waveform);`

### `native_modules/transport` (6)

- `native_modules/transport/transport.cpp:59` (maxd; likely safety guard)
  `const double n = maxd(0.0, safe(numerator));`
- `native_modules/transport/transport.cpp:63` (maxd; likely safety guard)
  `const double d = maxd(1.0, dsp_floor(safe(denominator) + 0.5));`
- `native_modules/transport/transport.cpp:73` (maxd; likely safety guard)
  `const double bpm = maxd(1.0, safe(tempoBpm));`
- `native_modules/transport/transport.cpp:159` (ternary; uncertain)
  `s.anchorSample = masterSample > 0.0 ? masterSample : 0.0;`
- `native_modules/transport/transport.cpp:189` (clamp; likely safety guard)
  `const double pw = clamp(safe(pulseWidth), 0.01, 0.99);`
- `native_modules/transport/transport.cpp:194` (if-assign; uncertain)
  `if (barBeats < 1) barBeats = 1;`

### `native_modules/vocoder` (6)

- `native_modules/vocoder/filter_bank_vocoder.h:34` (ternary; uncertain)
  `count = bandCount < 5 ? 5 : bandCount > maxBands ? maxBands : bandCount;`
- `native_modules/vocoder/filter_bank_vocoder.h:39` (if-assign; uncertain)
  `if (r < 1e-9) r = 1e-9; // positive damping is a filter stability condition`
- `native_modules/vocoder/filter_bank_vocoder.h:48` (if-assign; uncertain)
  `if (fade < 0) fade = 0;`
- `native_modules/vocoder/filter_bank_vocoder.h:49` (if-assign; uncertain)
  `if (fade > 1) fade = 1;`
- `native_modules/vocoder/filter_bank_vocoder.h:52` (ternary; likely safety guard)
  `const double tuned = destination < nyquist ? destination : nyquist;`
- `native_modules/vocoder/vocoder.cpp:86` (ternary; likely param clamp)
  `if (auto* s = state(h)) s->desiredCount = count < 5 ? 5 : count > 100 ? 100 : count;`

### `native_modules/voice_manager` (6)

- `native_modules/voice_manager/voice_manager.cpp:88` (if-assign; uncertain)
  `if (polyphony < 1) polyphony = 1;`
- `native_modules/voice_manager/voice_manager.cpp:89` (if-assign; likely safety guard)
  `if (polyphony > kMaxVoices) polyphony = kMaxVoices;`
- `native_modules/voice_manager/voice_manager.cpp:416` (if-assign; uncertain)
  `if (mode < SLIDE_NEVER) mode = SLIDE_NEVER;`
- `native_modules/voice_manager/voice_manager.cpp:417` (if-assign; uncertain)
  `if (mode > SLIDE_ALWAYS) mode = SLIDE_ALWAYS;`
- `native_modules/voice_manager/voice_manager.cpp:428` (if-assign; uncertain)
  `if (vel < 0.0) vel = 0.0;`
- `native_modules/voice_manager/voice_manager.cpp:429` (if-assign; uncertain)
  `if (vel > 1.0) vel = 1.0;`

### `native_modules/antisaw` (5)

- `native_modules/antisaw/antisaw.cpp:92` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/antisaw/antisaw.cpp:94` (maxd; likely safety guard)
  `const double f0 = maxd(0.0, safe(fundamental));`
- `native_modules/antisaw/antisaw.cpp:95` (clamp; likely safety guard)
  `const int N = (int)clamp(dsp_floor(safe(reflections) + 0.5), 1.0, (double)kMaxReflections);`
- `native_modules/antisaw/antisaw.cpp:96` (clamp11; likely safety guard)
  `const double safeTilt = clamp11(safe(tilt));`
- `native_modules/antisaw/antisaw.cpp:122` (clamp11; likely safety guard)
  `return clamp11(out * safe(level));`

### `native_modules/degree_turing` (5)

- `native_modules/degree_turing/degree_turing.cpp:101` (if-assign; uncertain)
  `if (lengthSteps < 2) lengthSteps = 2;`
- `native_modules/degree_turing/degree_turing.cpp:102` (if-assign; uncertain)
  `if (lengthSteps > 16) lengthSteps = 16;`
- `native_modules/degree_turing/degree_turing.cpp:103` (clamp; likely safety guard)
  `const double prob = clamp(safe(probability), 0.0, 1.0);`
- `native_modules/degree_turing/degree_turing.cpp:105` (if-assign; uncertain)
  `if (oct < 0) oct = 0;`
- `native_modules/degree_turing/degree_turing.cpp:106` (if-assign; uncertain)
  `if (oct > 4) oct = 4;`

### `native_modules/flower_child_envelope_follower` (5)

- `native_modules/flower_child_envelope_follower/flower_child_envelope_follower.cpp:30` (maxd; likely safety guard)
  `return maxd(1.0, seconds * maxd(1.0, rate));`
- `native_modules/flower_child_envelope_follower/flower_child_envelope_follower.cpp:64` (clamp; likely safety guard)
  `const double target = clamp(dsp_fabs(safe(input)), 0.0, 1.0);`
- `native_modules/flower_child_envelope_follower/flower_child_envelope_follower.cpp:70` (clamp; likely param clamp)
  `const double current = clamp(s.currentSlewedValue, 0.0, 1.0);`
- `native_modules/flower_child_envelope_follower/flower_child_envelope_follower.cpp:76` (maxd; uncertain)
  `s.holdCounter = maxd(0.0, s.holdCounter - 1.0);`
- `native_modules/flower_child_envelope_follower/flower_child_envelope_follower.cpp:82` (clamp; likely param clamp)
  `return safe(clamp(s.currentSlewedValue, 0.0, 1.0));`

### `native_modules/formula_noise` (5)

- `native_modules/formula_noise/formula_noise.cpp:187` (if-assign; uncertain)
  `if (r >= kDigitCount) r = kDigitCount * 2 - 1 - r;`
- `native_modules/formula_noise/formula_noise.cpp:265` (clamp01; likely safety guard)
  `const double st = clamp01(safe(start));`
- `native_modules/formula_noise/formula_noise.cpp:277` (clamp_int; likely safety guard)
  `const int src = clamp_int((int)(safe(source) + 0.5), 0, kSourceCount - 1);`
- `native_modules/formula_noise/formula_noise.cpp:296` (clamp_int; likely safety guard)
  `const int mode = clamp_int((int)(safe(interpolation) + 0.5), 0, 11);`
- `native_modules/formula_noise/formula_noise.cpp:353` (clamp; likely safety guard)
  `if (safe(quantize) >= 0.5) v = clamp(dsp_floor(v + 0.5), 0.0, 9.0);`

### `native_modules/fractal_spiral` (5)

- `native_modules/fractal_spiral/fractal_spiral.cpp:83` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/fractal_spiral/fractal_spiral.cpp:84` (maxd; likely safety guard)
  `const double safeSize = maxd(0.0, safe(size));`
- `native_modules/fractal_spiral/fractal_spiral.cpp:85` (clamp; likely safety guard)
  `const double safeGain = clamp(safe(gain), 0.001, 0.98);`
- `native_modules/fractal_spiral/fractal_spiral.cpp:86` (maxd; likely safety guard)
  `const double safeLacunarity = maxd(1.0001, safe(lacunarity));`
- `native_modules/fractal_spiral/fractal_spiral.cpp:87` (clamp; likely safety guard)
  `const int octaveCount = (int)clamp((double)(long long)(safe(octaves) + 0.5), 1.0, 16.0);`

### `native_modules/helmholtz` (5)

- `native_modules/helmholtz/helmholtz.cpp:52` (if-assign; uncertain)
  `if (analysisIntervalSamples < 1) analysisIntervalSamples = 1;`
- `native_modules/helmholtz/helmholtz.cpp:163` (clamp; likely param clamp)
  `s.fidelityOut = clamp(refinedValue, 0.0, 1.0);`
- `native_modules/helmholtz/helmholtz.cpp:202` (ternary; uncertain)
  `int w = windowSize < kMinWindow ? kMinWindow : (windowSize > kMaxWindow ? kMaxWindow : windowSize);`
- `native_modules/helmholtz/helmholtz.cpp:205` (if-assign; uncertain)
  `if (s->analysisIntervalSamples < 1) s->analysisIntervalSamples = 1;`
- `native_modules/helmholtz/helmholtz.cpp:206` (clamp; likely param clamp)
  `s->threshold = clamp(threshold, 0.0, 0.999);`

### `native_modules/jerobeam_boing` (5)

- `native_modules/jerobeam_boing/jerobeam_boing.cpp:43` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_boing/jerobeam_boing.cpp:51` (clamp11; uncertain)
  `x = clamp11(x);`
- `native_modules/jerobeam_boing/jerobeam_boing.cpp:59` (clamp; uncertain)
  `return clamp(guess, -kHalfPi, kHalfPi);`
- `native_modules/jerobeam_boing/jerobeam_boing.cpp:65` (if-return; uncertain)
  `if (base <= 0.0) return 0.0;`
- `native_modules/jerobeam_boing/jerobeam_boing.cpp:160` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`

### `native_modules/jerobeam_nyquist_shannon` (5)

- `native_modules/jerobeam_nyquist_shannon/jerobeam_nyquist_shannon.cpp:46` (clamp; uncertain)
  `const double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_nyquist_shannon/jerobeam_nyquist_shannon.cpp:130` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_nyquist_shannon/jerobeam_nyquist_shannon.cpp:135` (ternary; uncertain)
  `const double sr = rate < kMinRate ? kMinRate : rate;`
- `native_modules/jerobeam_nyquist_shannon/jerobeam_nyquist_shannon.cpp:137` (clamp; uncertain)
  `const double tri = clamp(1.0 - artifact, 0.001, 0.999);`
- `native_modules/jerobeam_nyquist_shannon/jerobeam_nyquist_shannon.cpp:152` (clamp; likely param clamp)
  `const double phas = clamp(blend * fmodFphasSr, 0.0, 1.0) / sr + stair;`

### `native_modules/video_synth_raster` (5)

- `native_modules/video_synth_raster/video_synth_raster.cpp:121` (ternary; likely param clamp)
  `const int safeWidth = width < 1 ? 1 : (width > kMaxWidth ? kMaxWidth : width);`
- `native_modules/video_synth_raster/video_synth_raster.cpp:122` (ternary; uncertain)
  `const int safeHeight = height < 1 ? 1 : (height > kMaxHeight ? kMaxHeight : height);`
- `native_modules/video_synth_raster/video_synth_raster.cpp:124` (clamp; uncertain)
  `const double dt = clamp(speed, 0.0001, 0.05);`
- `native_modules/video_synth_raster/video_synth_raster.cpp:125` (clamp; likely param clamp)
  `const double safeDecay = clamp(decay, 0.0, 0.99);`
- `native_modules/video_synth_raster/video_synth_raster.cpp:135` (clamp; uncertain)
  `const double hit = clamp(state->chaos.z / 50.0, 0.0, 1.0);`

### `library/include/soemdsp/spectral` (4)

- `library/include/soemdsp/spectral/f0_harmonic_sum.h:40` (if-assign; uncertain)
  `if (lo < 1) lo = 1;`
- `library/include/soemdsp/spectral/f0_harmonic_sum.h:60` (ternary; likely safety guard)
  `if (den < 0) { off = 0.5 * (a - g) / den; off = !(off == off) ? -0.5 : off < -0.5 ? -0.5 : off > 0.5 ? 0.5 : off; }`
- `library/include/soemdsp/spectral/spec_chain.h:155` (if-assign; uncertain)
  `if (hi <= lo) hi = lo + 1;`
- `library/include/soemdsp/spectral/spec_chain.h:156` (if-assign; likely safety guard)
  `if (hi > bins) hi = bins;`

### `native_modules/amp_curve` (4)

- `native_modules/amp_curve/amp_curve.cpp:60` (clamp01; likely safety guard)
  `const double x = clamp01(safe(input));`
- `native_modules/amp_curve/amp_curve.cpp:65` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/amp_curve/amp_curve.cpp:68` (if-return; uncertain)
  `if (y > 1.0) return 1.0;`
- `native_modules/amp_curve/amp_curve.cpp:106` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/bessel` (4)

- `native_modules/bessel/bessel.cpp:75` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/bessel/bessel.cpp:81` (ternary; uncertain)
  `frequencyHz < 0.0 ? 0.0 : frequencyHz,`
- `native_modules/bessel/bessel.cpp:82` (ternary; uncertain)
  `bandwidthOct < 0.05 ? 0.05 : bandwidthOct,`
- `native_modules/bessel/bessel.cpp:83` (ternary; uncertain)
  `rippleDb < 0.01 ? 0.01 : rippleDb,`

### `native_modules/binary_clock` (4)

- `native_modules/binary_clock/binary_clock.cpp:39` (if-assign; likely safety guard)
  `if (n < 1) n = 1;`
- `native_modules/binary_clock/binary_clock.cpp:40` (if-assign; likely safety guard)
  `if (n > 4) n = 4;`
- `native_modules/binary_clock/binary_clock.cpp:104` (maxd; likely safety guard)
  `const double safeRate = maxd(0.0, safe(rate));`
- `native_modules/binary_clock/binary_clock.cpp:105` (maxd; likely safety guard)
  `const double sr = maxd(1.0, safe(sampleRate));`

### `native_modules/bradley_2a` (4)

- `native_modules/bradley_2a/bradley_2a.cpp:112` (maxd; likely safety guard)
  `c.hitClock += maxd(0.0, safe(hitRate)) / rate;`
- `native_modules/bradley_2a/bradley_2a.cpp:115` (maxd; likely safety guard)
  `c.hitSamplesLeft = (int)maxd(0.0, safe(hitDuration) * rate);`
- `native_modules/bradley_2a/bradley_2a.cpp:144` (clamp11; likely safety guard)
  `c.out = clamp11(sig * safe(level));`
- `native_modules/bradley_2a/bradley_2a.cpp:201` (ternary; likely param clamp)
  `const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;`

### `native_modules/butterworth` (4)

- `native_modules/butterworth/butterworth.cpp:76` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/butterworth/butterworth.cpp:82` (ternary; uncertain)
  `frequencyHz < 0.0 ? 0.0 : frequencyHz,`
- `native_modules/butterworth/butterworth.cpp:83` (ternary; uncertain)
  `bandwidthOct < 0.05 ? 0.05 : bandwidthOct,`
- `native_modules/butterworth/butterworth.cpp:84` (ternary; uncertain)
  `rippleDb < 0.01 ? 0.01 : rippleDb,`

### `native_modules/chebyshev` (4)

- `native_modules/chebyshev/chebyshev.cpp:77` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/chebyshev/chebyshev.cpp:83` (ternary; uncertain)
  `frequencyHz < 0.0 ? 0.0 : frequencyHz,`
- `native_modules/chebyshev/chebyshev.cpp:84` (ternary; uncertain)
  `bandwidthOct < 0.05 ? 0.05 : bandwidthOct,`
- `native_modules/chebyshev/chebyshev.cpp:85` (ternary; uncertain)
  `rippleDb < 0.01 ? 0.01 : rippleDb,`

### `native_modules/electro_kick` (4)

- `native_modules/electro_kick/electro_kick.cpp:201` (mind; likely safety guard)
  `const double f = mind(f0 * bendMul * (1.0 + k808Sigh * (s.eBody / vRef)), nyq);`
- `native_modules/electro_kick/electro_kick.cpp:213` (mind; likely safety guard)
  `const double f = mind(f0 * bendMul, nyq);`
- `native_modules/electro_kick/electro_kick.cpp:230` (mind; likely safety guard)
  `const double f = mind(f0 * bendMul, nyq);`
- `native_modules/electro_kick/electro_kick.cpp:236` (mind; likely safety guard)
  `tpt_svf_setup(k, (2.0 * kPi) * mind(kSimNoiseLp, nyq) / sr, 1.0 / kSimQ, 1.0, 0.0, 0.0, 1.0);`

### `native_modules/elliptic` (4)

- `native_modules/elliptic/elliptic.cpp:78` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/elliptic/elliptic.cpp:84` (ternary; uncertain)
  `frequencyHz < 0.0 ? 0.0 : frequencyHz,`
- `native_modules/elliptic/elliptic.cpp:85` (ternary; uncertain)
  `bandwidthOct < 0.05 ? 0.05 : bandwidthOct,`
- `native_modules/elliptic/elliptic.cpp:86` (ternary; uncertain)
  `rippleDb < 0.01 ? 0.01 : rippleDb,`

### `native_modules/exponential_skew` (4)

- `native_modules/exponential_skew/exponential_skew.cpp:41` (if-return; uncertain)
  `if (x <= 0.0) return 0.0;`
- `native_modules/exponential_skew/exponential_skew.cpp:42` (if-return; uncertain)
  `if (x >= 1.0) return 1.0;`
- `native_modules/exponential_skew/exponential_skew.cpp:92` (maxd; likely safety guard)
  `const double dur = maxd(1.0e-6, safe(duration));`
- `native_modules/exponential_skew/exponential_skew.cpp:100` (maxd; uncertain)
  `const double start = maxd(1.0e-6, s.height);`

### `native_modules/jerobeam_torus` (4)

- `native_modules/jerobeam_torus/jerobeam_torus.cpp:54` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_torus/jerobeam_torus.cpp:154` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_torus/jerobeam_torus.cpp:178` (clamp; likely param clamp)
  `const double dankedPos = 0.5 * clamp(blend, 0.0, 1.0) * (dsp_pow(phasBipolar, dank) + 1.0) / 2.0;`
- `native_modules/jerobeam_torus/jerobeam_torus.cpp:181` (clamp; likely param clamp)
  `const double dankedNeg = 0.5 * clamp(-blend, 0.0, 1.0) * (0.5 * dsp_pow(phasPlusHalfWrapped * 2.0 - 1.0, dank) + (dsp_sign(phasBipolar) + 1.0) / 2.0);`

### `native_modules/linkwitz_riley` (4)

- `native_modules/linkwitz_riley/linkwitz_riley.cpp:75` (ternary; uncertain)
  `const int m = mode < 0 ? 0 : (mode > 3 ? 3 : mode);`
- `native_modules/linkwitz_riley/linkwitz_riley.cpp:81` (ternary; uncertain)
  `frequencyHz < 0.0 ? 0.0 : frequencyHz,`
- `native_modules/linkwitz_riley/linkwitz_riley.cpp:82` (ternary; uncertain)
  `bandwidthOct < 0.05 ? 0.05 : bandwidthOct,`
- `native_modules/linkwitz_riley/linkwitz_riley.cpp:83` (ternary; uncertain)
  `rippleDb < 0.01 ? 0.01 : rippleDb,`

### `native_modules/logistic_map` (4)

- `native_modules/logistic_map/logistic_map.cpp:84` (ternary; likely param clamp)
  `const double safeRate = rate > 0.0 ? rate : 0.0;`
- `native_modules/logistic_map/logistic_map.cpp:89` (ternary; uncertain)
  `const double rateHz = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/logistic_map/logistic_map.cpp:105` (clamp; likely param clamp)
  `s.x = clamp(safe_bounded(safeR * s.x * (1.0 - s.x)), 0.0, 1.0);`
- `native_modules/logistic_map/logistic_map.cpp:114` (clamp; likely param clamp)
  `s.x = clamp(safe_bounded(safeR * s.x * (1.0 - s.x)), 0.0, 1.0);`

### `native_modules/phosphillator` (4)

- `native_modules/phosphillator/phosphillator.cpp:45` (clamp; uncertain)
  `const double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/phosphillator/phosphillator.cpp:123` (maxd; likely safety guard)
  `const double pitchedFrequency = maxd(0.0, safe(frequency) * dsp_exp2(safe(cvInput) / 0.1));`
- `native_modules/phosphillator/phosphillator.cpp:124` (maxd; likely safety guard)
  `const double safeRate = maxd(1.0, safe(rate));`
- `native_modules/phosphillator/phosphillator.cpp:139` (if-assign; uncertain)
  `if (i0 < 0) i0 = 0;`

### `native_modules/rapt_elliptic_decimator` (4)

- `native_modules/rapt_elliptic_decimator/rapt_elliptic_decimator.cpp:145` (if-assign; uncertain)
  `if (srcN < 0) srcN = 0;`
- `native_modules/rapt_elliptic_decimator/rapt_elliptic_decimator.cpp:146` (if-assign; uncertain)
  `if (destN < 0) destN = 0;`
- `native_modules/rapt_elliptic_decimator/rapt_elliptic_decimator.cpp:147` (if-assign; uncertain)
  `if (srcN > kMaxEngineFrames) srcN = kMaxEngineFrames;`
- `native_modules/rapt_elliptic_decimator/rapt_elliptic_decimator.cpp:148` (if-assign; uncertain)
  `if (destN > kMaxHostFrames) destN = kMaxHostFrames;`

### `native_modules/rms_meter` (4)

- `native_modules/rms_meter/rms_meter.cpp:54` (if-assign; uncertain)
  `if (x < 0.01) x = 0.01;`
- `native_modules/rms_meter/rms_meter.cpp:55` (if-assign; uncertain)
  `if (x > 60000.0) x = 60000.0;`
- `native_modules/rms_meter/rms_meter.cpp:61` (ternary; uncertain)
  `return (k * 0.0 == 0.0 && k > 0.0) ? (k > 1.0 ? 1.0 : k) : 1.0;`
- `native_modules/rms_meter/rms_meter.cpp:125` (if-assign; uncertain)
  `if (s.db < kDbFloor) s.db = kDbFloor;`

### `native_modules/shooting_star_explosion` (4)

- `native_modules/shooting_star_explosion/shooting_star_explosion.cpp:47` (ternary; uncertain)
  `const double lo = lowRange < highRange ? lowRange : highRange;`
- `native_modules/shooting_star_explosion/shooting_star_explosion.cpp:48` (ternary; uncertain)
  `const double hi = lowRange < highRange ? highRange : lowRange;`
- `native_modules/shooting_star_explosion/shooting_star_explosion.cpp:57` (if-assign; uncertain)
  `if (normalizedSpeed < 0.0) normalizedSpeed = 0.0;`
- `native_modules/shooting_star_explosion/shooting_star_explosion.cpp:58` (if-assign; uncertain)
  `if (normalizedSpeed > 1.0) normalizedSpeed = 1.0;`

### `native_modules/spectral_smear` (4)

- `native_modules/spectral_smear/spectral_smear.cpp:61` (ternary; likely safety guard)
  `core.phaseSmoothMs = __builtin_isfinite(phaseMs) && phaseMs > 0 ? phaseMs : 0; // safety: a negative time constant blows the one-pole up`
- `native_modules/spectral_smear/spectral_smear.cpp:62` (ternary; likely safety guard)
  `core.amplitudeSmoothMs = __builtin_isfinite(amplitudeMs) && amplitudeMs > 0 ? amplitudeMs : 0; // safety: a negative time constant blows the one-pole up`
- `native_modules/spectral_smear/spectral_smear.cpp:72` (ternary; likely safety guard)
  `core.diffusionSpeed = __builtin_isfinite(diffusionSpeedHz) && diffusionSpeedHz > 0 ? diffusionSpeedHz : 0; // safety: a negative step has no square root`
- `native_modules/spectral_smear/spectral_smear.cpp:84` (ternary; likely safety guard)
  `if (auto* s = get(h)) for (auto& core : s->cores) core.blurCents = __builtin_isfinite(cents) && cents > 0 ? cents : 0; // safety: a negative width divides by a non-positive span`

### `library/include/soemdsp/drum` (3)

- `library/include/soemdsp/drum/drum_parts.h:24` (maxd; uncertain)
  `return soemdsp_maths::dsp_exp(-kLn1000 / (soemdsp_maths::maxd(t60, 1.0e-4) * sr));`
- `library/include/soemdsp/drum/drum_parts.h:43` (clamp; uncertain)
  `const double turns = soemdsp_maths::clamp(hz / sr, 1.0e-6, 0.49);`
- `library/include/soemdsp/drum/drum_parts.h:97` (clamp; uncertain)
  `const double dt = soemdsp_maths::clamp(hz / sr, 0.0, 0.49);`

### `native_modules/electro_clap` (3)

- `native_modules/electro_clap/electro_clap.cpp:127` (mind; likely safety guard)
  `tpt_svf_setup_bandpass_const_peak(k, (2.0 * kPi) * mind(k909Bp * sh, nyq) / sr, k909Q);`
- `native_modules/electro_clap/electro_clap.cpp:129` (mind; likely safety guard)
  `tpt_svf_setup_bandpass_const_peak(k, (2.0 * kPi) * mind(k909TailBp * sh, nyq) / sr, k909TailQ);`
- `native_modules/electro_clap/electro_clap.cpp:135` (mind; likely safety guard)
  `tpt_svf_setup_bandpass_const_peak(k, (2.0 * kPi) * mind(fc * sh, nyq) / sr, q);`

### `native_modules/exponential_mix` (3)

- `native_modules/exponential_mix/exponential_mix.cpp:84` (maxd; likely safety guard)
  `const double decay = maxd(1.0e-6, safe(decayTime));`
- `native_modules/exponential_mix/exponential_mix.cpp:85` (clamp; likely safety guard)
  `const double p = clamp(safe(mixP), 0.0, 1.0);`
- `native_modules/exponential_mix/exponential_mix.cpp:86` (maxd; likely safety guard)
  `const double rate = maxd(1.0e-6, safe(fastRate));`

### `native_modules/jerobeam_mushroom` (3)

- `native_modules/jerobeam_mushroom/jerobeam_mushroom.cpp:45` (clamp; uncertain)
  `double safeWarp = clamp(warp, 0.001, 0.999);`
- `native_modules/jerobeam_mushroom/jerobeam_mushroom.cpp:99` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`
- `native_modules/jerobeam_mushroom/jerobeam_mushroom.cpp:122` (clamp; uncertain)
  `const double densClamped = clamp(density, 0.0, 10.0);`

### `native_modules/log_spiral` (3)

- `native_modules/log_spiral/log_spiral.cpp:78` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/log_spiral/log_spiral.cpp:79` (maxd; uncertain)
  `const double safeSize = maxd(0.0, size);`
- `native_modules/log_spiral/log_spiral.cpp:80` (maxd; uncertain)
  `const double safeTurns = maxd(0.1, turns);`

### `native_modules/phone_tone` (3)

- `native_modules/phone_tone/phone_tone.cpp:159` (ternary; uncertain)
  `const double unit = analog < 0.0 ? 0.0 : (analog > 1.0 ? 1.0 : analog);`
- `native_modules/phone_tone/phone_tone.cpp:164` (if-assign; uncertain)
  `if (slot < 0) slot = 0;`
- `native_modules/phone_tone/phone_tone.cpp:199` (if-return; uncertain)
  `if (hz > kHzCap) return kHzCap;`

### `native_modules/pitch_quantizer` (3)

- `native_modules/pitch_quantizer/pitch_quantizer.cpp:25` (ternary; likely param clamp)
  `const double amount = fretting < 0.0 ? 0.0 : (fretting > 1.0 ? 1.0 : fretting);`
- `native_modules/pitch_quantizer/pitch_quantizer.cpp:60` (if-assign; uncertain)
  `if (u < 0.0) u = 0.0;`
- `native_modules/pitch_quantizer/pitch_quantizer.cpp:61` (if-assign; uncertain)
  `if (u > 1.0) u = 1.0;`

### `native_modules/softpop_filter` (3)

- `native_modules/softpop_filter/softpop_filter.cpp:99` (if-assign; uncertain)
  `if (fc > fcMax) fc = fcMax;`
- `native_modules/softpop_filter/softpop_filter.cpp:178` (if-assign; uncertain)
  `if (cents < 0.0) cents = 0.0;`
- `native_modules/softpop_filter/softpop_filter.cpp:179` (clamp; likely safety guard)
  `const double am = clamp(safe(ampMod), 0.0, 1.0);`

### `native_modules/spectral_contrast` (3)

- `native_modules/spectral_contrast/spectral_engine.h:21` (ternary; uncertain)
  `return 4.342944819032518 * soemdsp_maths::dsp_ln(power > 1e-30 ? power : 1e-30);`
- `native_modules/spectral_contrast/spectral_engine.h:24` (ternary; uncertain)
  `inline double unit(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }`
- `native_modules/spectral_contrast/spectral_engine.h:155` (if-assign; uncertain)
  `if (desired > p.boost) desired = p.boost;`

### `native_modules/step_graph` (3)

- `native_modules/step_graph/step_graph.cpp:86` (clamp; uncertain)
  `const double p = clamp((x - (double)left.x) / dx, 0.0, 1.0);`
- `native_modules/step_graph/step_graph.cpp:87` (clamp11; likely safety guard)
  `const double offset = clamp11(safe(curveOffset));`
- `native_modules/step_graph/step_graph.cpp:195` (clamp11; likely safety guard)
  `return clamp11(eval_at(s, safe(x), 0, safe(curveOffset)));`

### `native_modules/tb303_filter` (3)

- `native_modules/tb303_filter/tb303_filter.cpp:178` (ternary; uncertain)
  `const int safeMode = mode < 0 ? 0 : (mode > 14 ? 14 : mode);`
- `native_modules/tb303_filter/tb303_filter.cpp:186` (ternary; uncertain)
  `const double safeCutoff = rawCutoff < 0.0 ? 0.0 : (rawCutoff > maxFreq ? maxFreq : rawCutoff);`
- `native_modules/tb303_filter/tb303_filter.cpp:196` (clamp; likely param clamp)
  `const double driveFactor = dsp_exp_squaring(clamp(drive, -24.0, 24.0) * 0.11512925465);`

### `native_modules/time_quantizer` (3)

- `native_modules/time_quantizer/time_quantizer.cpp:51` (if-assign; likely safety guard)
  `if (d < 0) d = 0;      // index guard (unknown choice -> nearest), not a param clamp`
- `native_modules/time_quantizer/time_quantizer.cpp:52` (if-assign; uncertain)
  `if (d > 5) d = 5;`
- `native_modules/time_quantizer/time_quantizer.cpp:100` (ternary; uncertain)
  `const double master = masterSample > 0.0 ? masterSample : 0.0;`

### `native_modules/turing_machine` (3)

- `native_modules/turing_machine/turing_machine.cpp:101` (if-assign; uncertain)
  `if (lengthSteps < 1) lengthSteps = 1;`
- `native_modules/turing_machine/turing_machine.cpp:102` (if-assign; uncertain)
  `if (lengthSteps > 16) lengthSteps = 16;`
- `native_modules/turing_machine/turing_machine.cpp:103` (clamp; likely safety guard)
  `const double safeProbability = clamp(safe(probability), 0.0, 1.0);`

### `library/include/soemdsp/nonlinearity` (2)

- `library/include/soemdsp/nonlinearity/nonlinearity.h:15` (ternary; uncertain)
  `double r = ax < 1.0 ? 1.0 : ax;`
- `library/include/soemdsp/nonlinearity/nonlinearity.h:73` (clamp11; uncertain)
  `const double a = clamp11(x);`

### `library/include/soemdsp/utility` (2)

- `library/include/soemdsp/utility/cold_start.h:28` (if-assign; uncertain)
  `if (muteN < 1) muteN = 1;`
- `library/include/soemdsp/utility/cold_start.h:29` (if-assign; uncertain)
  `if (rampN < 1) rampN = 1;`

### `native_modules/cheap_walk` (2)

- `native_modules/cheap_walk/cheap_walk.cpp:92` (ternary; likely param clamp)
  `const double rate = rateHz < 0.0 ? 0.0 : rateHz;`
- `native_modules/cheap_walk/cheap_walk.cpp:104` (if-assign; uncertain)
  `if (speed01 > 1.0) speed01 = 1.0;`

### `native_modules/chord_sequencer` (2)

- `native_modules/chord_sequencer/chord_sequencer.cpp:95` (clamp_int; uncertain)
  `const int prog = clamp_int((int)progression, 0, kProgressionCount - 1);`
- `native_modules/chord_sequencer/chord_sequencer.cpp:104` (clamp_int; uncertain)
  `const int prog = clamp_int((int)progression, 0, kProgressionCount - 1);`

### `native_modules/comb_resonator` (2)

- `native_modules/comb_resonator/comb_resonator.cpp:111` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`
- `native_modules/comb_resonator/comb_resonator.cpp:124` (clamp; likely param clamp)
  `const double amt = clamp(depth, 0.0, 1.0);`

### `native_modules/early_reflection_convolution` (2)

- `native_modules/early_reflection_convolution/room_engine.h:8` (ternary; uncertain)
  `inline double bounded(double x, double lo, double hi) { return x < lo ? lo : x > hi ? hi : x; }`
- `native_modules/early_reflection_convolution/room_engine.h:80` (ternary; likely param clamp)
  `const double amplitude=gain/(distance>.001 ? distance : .001);`

### `native_modules/flanger` (2)

- `native_modules/flanger/flanger.cpp:106` (if-assign; uncertain)
  `if (st.lfoPhase < 0.0) st.lfoPhase = 0.0;`
- `native_modules/flanger/flanger.cpp:114` (if-assign; uncertain)
  `if (delaySamples > maxDelay) delaySamples = maxDelay;`

### `native_modules/material_resonator` (2)

- `native_modules/material_resonator/material_resonator.cpp:12` (ternary; uncertain)
  `double unit(double x) {return x<0?0:x>1?1:x;}`
- `native_modules/material_resonator/material_resonator.cpp:44` (if-assign; likely param clamp)
  `ramp=(int)(.01*rate);if(ramp<1)ramp=1;`

### `native_modules/min_max` (2)

- `native_modules/min_max/min_max.cpp:75` (mind; uncertain)
  `lo = mind(lo, values[i]);`
- `native_modules/min_max/min_max.cpp:76` (maxd; uncertain)
  `hi = maxd(hi, values[i]);`

### `native_modules/papoulis_filter` (2)

- `native_modules/papoulis_filter/papoulis_filter.cpp:82` (clamp; likely safety guard)
  `const double safeCutoff = clamp(safe(cutoffHz), 0.01, rate * 0.49);`
- `native_modules/papoulis_filter/papoulis_filter.cpp:85` (maxd; uncertain)
  `const double wc = 2.0 * kPi * maxd(0.0, safeCutoff);`

### `native_modules/power_decay` (2)

- `native_modules/power_decay/power_decay.cpp:80` (maxd; likely safety guard)
  `const double decay = maxd(1.0e-6, safe(decayTime));`
- `native_modules/power_decay/power_decay.cpp:81` (maxd; likely safety guard)
  `const double p = maxd(0.0, safe(power));`

### `native_modules/quadrature` (2)

- `native_modules/quadrature/quadrature.cpp:162` (if-assign; uncertain)
  `if (m < 0) m = 0;`
- `native_modules/quadrature/quadrature.cpp:163` (if-assign; uncertain)
  `if (m > 2) m = 2;`

### `native_modules/shared` (2)

- `native_modules/shared/dark_velvet_pulse.h:37` (if-assign; likely param clamp)
  `if (width < 1.0) width = 1.0;`
- `native_modules/shared/dark_velvet_pulse.h:38` (if-assign; uncertain)
  `if (width > maxWidth) width = maxWidth;`

### `library/include/soemdsp/modulator` (1)

- `library/include/soemdsp/modulator/vibrato_generator.h:85` (if-assign; uncertain)
  `if (smooth > 1.0) smooth = 1.0;`

### `native_modules/alias_sine` (1)

- `native_modules/alias_sine/alias_sine.cpp:86` (clamp11; likely safety guard)
  `return clamp11(out * safe(level));`

### `native_modules/archimedes` (1)

- `native_modules/archimedes/archimedes.cpp:168` (ternary; uncertain)
  `s.dtShift = dtShift < 4 ? 4 : (dtShift > 24 ? 24 : dtShift);`

### `native_modules/attenuverter` (1)

- `native_modules/attenuverter/attenuverter.cpp:88` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/comb_pluck` (1)

- `native_modules/comb_pluck/comb_pluck.cpp:142` (maxd; likely safety guard)
  `const double rate = maxd(1.0, sampleRate);`

### `native_modules/inertial_filter` (1)

- `native_modules/inertial_filter/inertial_filter.cpp:44` (clamp; uncertain)
  `return clamp(k, 0.0, 1.0);`

### `native_modules/jerobeam_blubb` (1)

- `native_modules/jerobeam_blubb/jerobeam_blubb.cpp:73` (ternary; uncertain)
  `const double safeRate = sampleRate < 1.0 ? 1.0 : sampleRate;`

### `native_modules/lut_cell` (1)

- `native_modules/lut_cell/lut_cell.cpp:69` (clamp_int; uncertain)
  `const int table = clamp_int((int)truthTable, 0, 0xFFFF);`

### `native_modules/mix` (1)

- `native_modules/mix/mix.cpp:25` (clamp; likely safety guard)
  `return clamp(safe(x), -10.0, 10.0);`

### `native_modules/range` (1)

- `native_modules/range/range.cpp:108` (ternary; uncertain)
  `const int n = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/resonant_compressor` (1)

- `native_modules/resonant_compressor/resonant_compressor.cpp:66` (if-return; uncertain)
  `if (env <= 0) return 0;`

### `native_modules/robin_leaky_envelope` (1)

- `native_modules/robin_leaky_envelope/robin_leaky_envelope.cpp:59` (maxd; uncertain)
  `const double t = maxd(1.0e-6, t60);`

### `native_modules/robin_sinusoid` (1)

- `native_modules/robin_sinusoid/robin_sinusoid.cpp:232` (ternary; uncertain)
  `const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);`

### `native_modules/sample_delay` (1)

- `native_modules/sample_delay/sample_delay.cpp:86` (maxd; likely safety guard)
  `const double rate = maxd(1.0, safe(sampleRate));`

### `native_modules/spectral_cross_synthesis` (1)

- `native_modules/spectral_cross_synthesis/spectral_cross_synthesis.cpp:16` (ternary; uncertain)
  `double unit(double x){return x<0?0:x>1?1:x;}`

### `native_modules/spectral_prism` (1)

- `native_modules/spectral_prism/spectral_prism.cpp:19` (ternary; uncertain)
  `double unit(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }`

### `native_modules/spectral_warble` (1)

- `native_modules/spectral_warble/spectral_warble.cpp:65` (ternary; likely safety guard)
  `core.warbleVoices = v < 1 ? 1 : v > kMaxVoices ? kMaxVoices : (int)(v + 0.5); // safety: below 1 divides by zero, above kMaxVoices is past the arrays`

### `native_modules/spectral_warp` (1)

- `native_modules/spectral_warp/spectral_warp.cpp:19` (ternary; uncertain)
  `double unit(double x){return x<0?0:x>1?1:x;}`

### `native_modules/videoscope` (1)

- `native_modules/videoscope/videoscope.cpp:50` (ternary; uncertain)
  `return v < lo ? lo : (v > hi ? hi : v);`


## Cleared (batch 1, 2026-12-02)

Columns: module, commit, unmarked hits before -> after (the full-tree checker, so hits in `originalcode/` reference ports and shared headers that were left alone still count), likely-param-clamp hits in the baseline triage.

| Module | Commit | Unmarked before -> after | Likely param clamps (baseline) |
|---|---|---|---|
| spectral_notcher | 4a8aa5ac | 40 -> 0 | 29 |
| dsf_oscillator | 59cea907 | 46 -> 4 | 12 |
| noise_generator | 9f698a15 | 15 -> 1 | 9 |
| ping_pong_delay | b592c707 | 57 -> 0 | 8 |
| vcvrack_superlove_filter | 211b3838 | 22 -> 9 | 8 |
| vactrol_envelope | 3daa4fca | 20 -> 0 | 6 |
| random_walk | ba6e1e82 | 11 -> 0 | 5 |
| superlove_rev2 | c50e1e70 (+ c2181d30 line endings) | 10 -> 0 | 5 |
| velvet_noise | 9125a11b | 18 -> 14 | 5 |
| velvet_reverb | 79e07fdd | 32 -> 20 | 4 |
| chaosfly | 4064206a | 14 -> 0 | 4 |
| pulse_explosion | 7f2c1582 | 12 -> 0 | 4 |
| henon_map | 7f7a6f81 | 8 -> 0 | 5 |
| chua_attractor | acfb0de9 | 6 -> 0 | 4 |
| formant_filter | 0498004c | 33 -> 27 | 5 |
| flower_child_filter | 175857f0 | 51 -> 44 | 12 |
| resonator_filter | ffb29494 | 10 -> 2 | 2 |
| human_filter | d9bf8524 | 9 -> 3 | 2 |
| superlove_filter | baeebaf0 | 9 -> 0 | 3 |

Totals for these modules: 423 -> 124. Whole tree now: 2225 unmarked lines (baseline was 2555).

Skipped on purpose: graph_engine (dirty and mirrors Spectral Reverb), spectral_reverb (Misty mid-edit), spectral_harmonic_exciter (Sandy), polyblep and trigger.h / JS shared helpers (MasterBot), and `SuperLoveFilter.hpp` (an unused VCV reference port).

Not cleared, still unmarked (judged uncertain, left alone): noise_generator line 138 (Brown deviation floor 0.001, mirrors shared `noise_colors.h`), dsf_oscillator/originalcode, flower_child_filter/originalcode, velvet_noise and velvet_reverb layout helpers, formant_filter layout and filter-bank guards.

## Cleared (batch 2, 2026-12-02)

Rule added to APP_POLICY 25.8 (24ade6e6): amplitude, level and gain are never clamped; the output Speaker Protector covers safety.

Limiters removed under that rule (batch 1 markers revisited):

| Module | Commit | What was removed |
|---|---|---|
| dsf_oscillator | fe847ccb | +-1.5 output limit |
| noise_generator | c8d4a37b | +-1 output limit |
| ping_pong_delay | a3e189c5 | +-8 feedback write limit (kept a non-finite guard and the 8 s buffer cap) |
| formant_filter | c8173d0c | glottal +-3 and saw +-1 limits |
| chua_attractor | b1858671 | +-20 state limit; now a non-finite reseed guard only |
| henon_map | 248ff512 | +-4 state limit; now a non-finite reseed guard only |
| spectral_notcher | b72c52a5 | derived depth, tilt and depth-curve 0..1 clamps, notch gain floor |
| vactrol_envelope | 70cb6d0d | light target, raw, out and tone 0..1 clamps, release level clamp |
| pulse_explosion | de93d4fa | trigger velocity 0..1 clamp |

Cleared by marking or removing (full-tree unmarked lines, before -> after):

| Module | Commit | Unmarked before -> after |
|---|---|---|
| hypersaw2 | 8815ddc9 | 27 -> 2 (the +-1.5 output limit and four knob-equal clamps removed) |
| basic_shape | ccddd75f | 10 -> 0 |
| wow_and_flutter | 2f2dbb25 | 9 -> 0 |
| sinc | ef50ba50 | 9 -> 0 (output clamp removed) |
| vibrato_generator | 639beca7 | 11 -> 0 (depth envelope clamps removed) |
| robin_oscillator | 3afdb44a | 14 -> 0 |
| robin_sinusoid | 359363eb | 1 -> 0 |
| sine_warp | 53e8f6af | 6 -> 0 |
| sine_wavetable | eb4127d7 | 8 -> 0 |
| softpop_oscillator | 2cd718b7 | 16 -> 3 |
| softwave | 2c1ce344 | 9 -> 0 (Morph clamp removed: definition range is 0..4) |

Whole tree now: 2111 unmarked lines.

Left for Argi's call (marked or unmarked, still clamping a signal range): the random-walk style bipolar limits (random_walk, ping_pong_delay LFO walk and Mod out, hypersaw2 jitter walk, wow_and_flutter flutter walk), the notcher envelope level 0..1 map, dsf_oscillator rotate-gain stability cap (derived), velvet_reverb kMaxWarpContour (caps a warp contour shape, not a level), hypersaw2 `clamp_pos_scale` 1e-6..64 distance scale (lines 326-327, unmarked), softpop_core `kModClamp` +-4 sigma on pitch/amp mod noise (lines 153, 156, unmarked), softwave waveform 5 internal 0..1 mix.

## Cleared (batch 3, 2026-12-02)

Built against the dynamic_trigger_* API (a056a8d0, c40bf9b2); no trigger.h edits. Amplitude, level and gain are never clamped (APP_POLICY 25.8).

| Module | Commit | Unmarked before -> after | Notes |
|---|---|---|---|
| spectral_osc | 4f078acf | 22 -> 1 | Shape A / B and Gibbs 0..1 clamps removed (NaN guard kept); in-range output bit-identical |
| filter_morph_oscillator | a31d1995 | 22 -> 0 | makeup gain cap (8x) removed, Morph / Amount / Width clamps removed |
| softpop2, softpop_oscillator, softpop_filter | b2a69c02 | 11 -> 0 (softpop2) | the shared `safety_limit` (soft limiter, identity to +-4, knee to +-8) removed from all three; Softpop 2 knob clamps removed |
| logistic_map | 2af37bf9 | 4 -> 0 | the 0..1 state clamp removed (R max is 4, so in-range output is bit-identical) |
| dispersion | 2cc1fd76 | 6 -> 0 | Contour and Mix clamps removed; allpass coefficient clamps kept (sqrt domain) |
| spectral_delay | d905fab8 | 7 -> 3 | Curve, Crossfeed, Mix clamps removed |
| fbm_field | ff9c2f40 | 37 -> 0 | Seed, Octaves, Persistence, Lacunarity, Scale, Smoothness, Contrast, Brightness clamps removed; audio contrast clip (+-1) removed, face pixels stay 0..1 |
| robin_supersaw | 56c664bc | 48 -> 2 | +-1.5 output limit removed; Morph and Portamento Style clamps removed; the two jitter-walk limits left alone (Argi to confirm) |
| robin_sinepulse | fe0a2b4f | 44 -> 0 | Wave Shape, Chirp, Chirp Shape clamps removed |

Whole tree now: 1864 unmarked lines (after soem_reverb, below). Not reached: softpop_oscillator/softpop_filter remaining 3 each, spectral_delay remaining 3.

Left for Argi's call: robin_supersaw jitter-walk limits (lines ~370, ~383, same family as hypersaw2); fbm_field Scale floor kept off (no division by Scale); filter_morph_oscillator cutoff cap at 20 kHz (marked, equals the Frequency max); dispersion `spreadOct < 0` rejects the sample (returns 0 with error) rather than clamping.

soem_reverb (batch 3, late): commit f022ef27, 53 -> 1 unmarked (LFO Amp, LFO Frequency and LFO Variation clamps removed; the flexible random-walk limit left for Argi). Old/new wasm comparison over 2.2M samples was bit-identical in range.

## Cleared (batch 4, 2026-12-02)

Argi's random-walk ruling (pt84u): a random walk stays within -1..+1 by design, so hitting the rails by clipping (clamp11) is an invalid walk. Amplitude / depth scales the walk afterward and is never clamped. Every walk that clipped now reflects (x > 1 becomes 2 - x, x < -1 becomes -2 - x, repeated for big steps) through the shared `reflect11` in `library/include/soemdsp/math/scalar_helpers.h` (in-range values pass through bit-exactly, non-finite returns 0). Each carries `// SAFETY: walk reflects within -1..1 (Argi rule)`. Built in a clean temp worktree because `trigger.h` is dirty (another worker, Absolute trigger mode).

| Walk | Commit | Change |
|---|---|---|
| random_walk (Method 2 and 3) | 1ea51d28 (also adds `reflect11`) | clamp11 -> reflect11; Level multiplies after, unclamped |
| wow_and_flutter flutter walk | 4e34a5fe | clamp11 -> reflect11; Flutter Amp and Level multiply after |
| ping_pong_delay LFO walk | 795bd927 | clamp11 -> reflect11; the redundant clamp11 on the LFO return and on Mod out removed (the LFO is within -1..1 by construction; Amp depth is applied only in the delay time) |
| hypersaw2 jitter walk | 5ed867cb | clamp11 -> reflect11; Distance scales after |
| robin_supersaw pitch-jitter walk | 386c2ba9 | the walk and its one-pole now live in -1..1 units and reflect at the rails; Depth (cents) multiplies afterward (the old code clipped the walk and the filter output at +-Depth in cents) |
| soem_reverb LFO walk | 06eb6dc4 | clamp11 -> reflect11 |

Same walk class, not changed (Argi to confirm): brown noise is a clipped bipolar walk too (`noise_colors.h:75` clamp11, shared by noise_generator / formant_filter noise / softpop2, and the SIMD `pmin/pmax` at `noise_generator.cpp:141`). softpop_core's variance constant (0.343276) is calibrated to the clipped walk.

Then down the "likely param clamp" list (amplitudes, levels and gains never clamped; uncertain lines left):

| Module | Commit | Unmarked before -> after | Notes |
|---|---|---|---|
| formant_filter | 305d92e3 | 27 -> 2 | the +-1 limiters on the BLIT Square / Sub Square and the +-8 output limiter removed (Square at 55 Hz peaks above 1 now, Level 4 output no longer pinned at 8); marked bounds; left: body cutoff 60 Hz floor (371), plosive height cap from trigger velocity (789) |
| robin_sinepulse_allpass | c8b34ff5 | 9 -> 0 | Mix 0..1 clamp removed (out() identical inside 0..1); Q / frequency design clamps marked |
| spectral_blur | 045d7447 | 11 -> 0 | comments only: existing lowercase `safety:` notes converted to `// SAFETY:`; no wasm change (HEAD wasm was already stale versus HEAD source) |
| blit_trigger | f3d8f2ca | 14 -> 4 | Exaggerate, Sharpness, Rotate and Loop Shift knob clamps removed; left: Spacing 1..1e6 (227), Gate 1e-6..64 (235), Length 0..4096 (236), Rate x Spacing cap 64 per host sample (243) |
| fractal_brownian_noise | e28bfa19 | 13 -> 0 | Persistence 0..0.99, Scale floor and Frequency floor removed (output is normalised, so Persistence >= 1 is fine); seed / octave / rate / block bounds marked |
| ladder_filter | 2896e075 | 8 -> 0 | Resonance 0..1 clamp removed; the rest marked |
| yellowjacket_filter | 03cb1a90 | 7 -> 1 | Frequency, Resonance, Chaos clamps and the input x4 +-7 clamp removed; left: the per-sample-rate maxPitch cap (140) |
| human_filter | 136a8e28 | 3 -> 2 | input +-2 clamp removed; left: per-sample-rate maxPitch cap (192) and chaosMax cap (206) |
| sidechain | 1b81601f | 10 -> 3 | Mix and Ducked Mix clamps removed; left: Envelope input 0..1 (163), Ratio 1..100 (183, 184) |
| graphic_eq | 350d893b | 6 -> 0 | band +-24 dB clamp (the band knobs are +-12 dB), Mix 0..1 and Q 24 cap removed |
| flower_child_envelope_follower | ac109397 | 5 -> 0 | the 0..1 clamps on the input level, state and output removed |
| chaotic_phase_locking_filter | 4ced3209 | 6 -> 0 | Frequency, Resonance, Chaos clamps removed; the rest marked |
| vcvrack_superlove_filter (header) | e9b3bbc2 | 9 -> 0 | `SuperLoveFilter.hpp` is not included by the module .cpp (dead header), so no wasm change |
| velvet_noise | 8fab9046 | 14 -> 0 | Lobes clamps removed (the kernel reach is still bounded by the ring size); the rest marked |

Whole tree now: 1731 unmarked lines (was 1861 at the start of batch 4).

Left for Argi's call (new this batch): the brown-noise walk above; yellowjacket / human_filter per-sample-rate maxPitch and chaosMax caps (they cap the top of the Frequency / Chaos knobs); blit_trigger Rate x Spacing cap at 64; sidechain Envelope 0..1 and Ratio 1..100; pluck_envelope_fb Attack 0..1 clamp (161-162), `fold_unit_mod` min/max clamp (96, 99) and the 0..1 envelope clamps (226, 231); graphic_eq Q lower fallback.
