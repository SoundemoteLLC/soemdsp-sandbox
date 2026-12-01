// soemdsp-native-module: spectral_contrast
// soemdsp-native-label: Spectral Contrast
// soemdsp-native-target: spectralContrast
// soemdsp-native-kind: dynamics
#include <soemdsp/spectral/spec_meta.h>
#include "spectral_engine.h"

namespace {
using Pool = soemdsp_spectral::Pool<false>;
const char metadata[] = R"json({
  "module": "spectral_contrast",
  "targetType": "spectralContrast",
  "label": "Spectral Contrast",
  "kind": "dynamics",
  "inputs": [
    "In",
    "Left",
    "Right"
  ],
  "outputs": [
    "Mono",
    "Left",
    "Right"
  ],
  "parameters": [
    )json" SOEMDSP_SPEC_META_FFT_SIZE("1024") R"json("Analysis window and processing delay in samples. Larger resolves lower frequencies; smaller reacts faster. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."
    },
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x gives smoother gain motion at about double the CPU; it does not change the delay. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."
    },
    {
      "key": "contrast",
      "label": "Contrast",
      "defaultValue": "-0.35",
      "min": "-1",
      "mid": "0",
      "max": "1",
      "step": "any",
      "tooltip": "Positive emphasizes stronger spectral regions; negative lifts weaker regions relative to the mean. Relative contrast is independent of input level. Zero disables contrast."
    },
    {
      "key": "scale",
      "label": "Scale",
      "defaultValue": "1",
      "min": "0",
      "mid": "1",
      "max": "4",
      "step": "any",
      "unit": "oct",
      "tooltip": "Spectral neighborhood width across 32 overlapping logarithmic analysis regions. Zero keeps regions independent; broad values link their dynamics. This is not FFT size."
    },
    {
      "key": "thresholdDb",
      "label": "Threshold",
      "defaultValue": "-24",
      "min": "-72",
      "mid": "-24",
      "max": "0",
      "step": "any",
      "unit": "dB",
      "tooltip": "Downward compression threshold for each stereo-linked analysis region, not whole-signal peak level. Ratio 1 disables threshold compression."
    },
    {
      "key": "ratio",
      "label": "Ratio",
      "defaultValue": "2",
      "min": "1",
      "mid": "4",
      "max": "20",
      "step": "any",
      "tooltip": "Downward compression ratio above Threshold. One leaves the threshold stage neutral."
    },
    {
      "key": "attackMs",
      "label": "Attack",
      "defaultValue": "10",
      "min": "0",
      "mid": "10",
      "max": "200",
      "step": "any",
      "unit": "ms",
      "tooltip": "Gain-reduction time constant. Spectral gain decisions update every 256 samples; zero means one-hop response.",
      "nonlinearSlider": true
    },
    {
      "key": "releaseMs",
      "label": "Release",
      "defaultValue": "100",
      "min": "0",
      "mid": "100",
      "max": "1000",
      "step": "any",
      "unit": "ms",
      "tooltip": "Time constant for gain recovery and upward detail enhancement.",
      "nonlinearSlider": true
    },
    {
      "key": "maxBoostDb",
      "label": "Max Boost",
      "defaultValue": "18",
      "min": "0",
      "mid": "12",
      "max": "36",
      "step": "any",
      "unit": "dB",
      "tooltip": "Explicit maximum positive spectral gain before Output Gain. Prevents upward contrast from giving arbitrarily large boost to near-silent regions. This is a gain limit, not an audio clipper."
    },
    {
      "key": "gainDb",
      "label": "Output Gain",
      "defaultValue": "0",
      "min": "-24",
      "mid": "0",
      "max": "24",
      "step": "any",
      "unit": "dB",
      "tooltip": "Output makeup gain after spectral processing. No hidden loudness normalization, saturation or limiter."
    },
    {
      "key": "mix",
      "label": "Mix",
      "defaultValue": "1",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "step": "any",
      "tooltip": "Dry/wet blend with both paths aligned to the FFT Size delay. Contrast 0, Ratio 1 and Output Gain 0 are neutral."
    }
  ]
})json";
}
extern "C" int soemdsp_spectral_contrast_create() { return Pool::create(); }
extern "C" void soemdsp_spectral_contrast_destroy(int h) { Pool::destroy(h); }
extern "C" void soemdsp_spectral_contrast_reset(int h) { if (auto* s = Pool::get(h)) s->resetAll(false); }
// FFT Size and Overlap (the choice ids). safety: only sizes with a transform and overlaps that keep the Hann overlap-add constant.
extern "C" int soemdsp_spectral_contrast_set_fft_size(int h, int length) {
  auto* s = Pool::get(h); if (!s || !soemdsp::spectral::valid_size(length)) return -1;
  s->desiredSize = length; return 0;
}
extern "C" int soemdsp_spectral_contrast_set_overlap(int h, int overlap) {
  auto* s = Pool::get(h); if (!s || !soemdsp::spectral::valid_overlap(overlap)) return -1;
  s->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_contrast_fft_size(int h) { auto* s = Pool::get(h); return s ? s->active().size : 0; }
namespace {
soemdsp_spectral::Params contrast_params(double contrast, double scale, double threshold, double ratio,
  double attack, double release, double boost, double gain, double mix) {
  soemdsp_spectral::Params p;
  p.contrast = contrast; p.scale = scale; p.threshold = threshold; p.ratio = ratio;
  p.attack = attack; p.release = release; p.boost = boost; p.gain = gain; p.mix = mix;
  return p;
}
}
extern "C" double soemdsp_spectral_contrast_sample(int h, double left, double right,
double contrast, double scale, double threshold, double ratio,
  double attack, double release, double boost, double gain, double mix, double rate) {
  auto* s = Pool::get(h); if (!s) return 0;
  return s->tick(left, right, contrast_params(contrast, scale, threshold, ratio, attack, release, boost, gain, mix), rate);
}
// Spectral cable: see soemdsp_spectral_gate_chain_out / _chain_sample.
extern "C" void soemdsp_spectral_contrast_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* s = Pool::get(h)) s->out = out; }
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_contrast_chain_buffers(int h, float* block) { if (auto* s = Pool::get(h)) soemdsp::spectral::chain_attach(s->eng, block); }
extern "C" double soemdsp_spectral_contrast_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, double contrast, double scale, double threshold, double ratio,
  double attack, double release, double boost, double gain, double mix, double rate, int bypass) {
  auto* s = Pool::get(h); if (!s || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA, chA & 1, inB, chB & 1, f, contrast_params(contrast, scale, threshold, ratio, attack, release, boost, gain, mix), rate, bypass != 0);
}
extern "C" double soemdsp_spectral_contrast_right(int h) { auto* s = Pool::get(h); return s ? s->right : 0; }
extern "C" int soemdsp_spectral_contrast_latency() { return soemdsp_spectral::defaultSize; }
extern "C" int soemdsp_spectral_contrast_latency_for_handle(int h) { return soemdsp_spectral_contrast_fft_size(h); }
extern "C" int soemdsp_spectral_contrast_version() { return 2; }
extern "C" const char* soemdsp_spectral_contrast_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_contrast_metadata_json_size() { return sizeof(metadata) - 1; }
extern "C" int soemdsp_spectral_contrast_display_bins(int h) { return soemdsp_spectral::display_bins(Pool::get(h)); }
extern "C" double soemdsp_spectral_contrast_display_size(int h) { return soemdsp_spectral::display_size(Pool::get(h)); }
extern "C" const double* soemdsp_spectral_contrast_display_power(int h) { return soemdsp_spectral::display_power(Pool::get(h)); }
extern "C" const double* soemdsp_spectral_contrast_display_gain(int h) { return soemdsp_spectral::display_gain(Pool::get(h)); }
extern "C" double soemdsp_spectral_contrast_display_rate(int h) { return soemdsp_spectral::display_rate(Pool::get(h)); }
extern "C" double soemdsp_spectral_contrast_display_frames(int h) { return soemdsp_spectral::display_frames(Pool::get(h)); }
