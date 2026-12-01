// soemdsp-native-module: spectral_gate
// soemdsp-native-label: Spectral Gate
// soemdsp-native-target: spectralGate
// soemdsp-native-kind: dynamics
#include <soemdsp/spectral/spec_meta.h>
#include "../spectral_contrast/spectral_engine.h"

namespace {
using Pool = soemdsp_spectral::Pool<true>;
const char metadata[] = R"json({
  "module": "spectral_gate",
  "targetType": "spectralGate",
  "label": "Spectral Gate",
  "kind": "dynamics",
  "inputs": [
    "In",
    "Left",
    "Right"
  ],
  "outputs": [
    "Mono",
    "Left",
    "Right",
    "Ready"
  ],
  "parameters": [
    )json" SOEMDSP_SPEC_META_FFT_SIZE("1024") R"json("Analysis window and processing delay in samples. Larger resolves lower frequencies; smaller reacts faster. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."
    },
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x gives smoother gain motion at about double the CPU; it does not change the delay. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."
    },
    {
      "key": "profileMode",
      "label": "Noise Profile",
      "kind": "choice",
      "choices": [
        "Manual",
        "Learn",
        "Use Profile"
      ],
      "choiceKeys": [
        "manual",
        "learn",
        "use"
      ],
      "choiceIds": [
        0,
        1,
        2
      ],
      "defaultValue": "0",
      "min": "0",
      "mid": "0",
      "max": "2",
      "step": "1",
      "displayChoices": true,
      "divideChoicesVisibly": false,
      "linearSmoothing": false,
      "tooltip": "Manual uses Threshold. Learn averages a noise-only passage without gating; then choose Use Profile. Ready is 1 once a complete frame was learned. Use Profile without a learned profile passes audio unchanged. Profiles are engine-session state, not saved in patches; engine rebuild or sample-rate change clears them."
    },
    {
      "key": "thresholdDb",
      "label": "Threshold",
      "defaultValue": "-60",
      "min": "-120",
      "mid": "-60",
      "max": "0",
      "step": "any",
      "unit": "dB",
      "tooltip": "Manual gate threshold per FFT bin, in normalized one-sided bin-power dBFS. Knee controls how sharply bins open. Not a whole-signal peak threshold."
    },
    {
      "key": "marginDb",
      "label": "Margin",
      "defaultValue": "3",
      "min": "-12",
      "mid": "3",
      "max": "24",
      "step": "any",
      "unit": "dB",
      "tooltip": "Use Profile only: threshold offset above each learned noise-bin mean power. More margin rejects more noise and can remove quiet wanted detail."
    },
    {
      "key": "depthDb",
      "label": "Depth",
      "defaultValue": "60",
      "min": "0",
      "mid": "48",
      "max": "120",
      "step": "any",
      "unit": "dB",
      "tooltip": "Maximum attenuation for closed bins. Zero disables attenuation; no hard audio clipping."
    },
    {
      "key": "kneeDb",
      "label": "Knee",
      "defaultValue": "6",
      "min": "0",
      "mid": "6",
      "max": "24",
      "step": "any",
      "unit": "dB",
      "tooltip": "Transition width around the manual or learned threshold. Zero hard-switches bins for abrupt harmonic pop-in; 6 dB retains the original soft behavior. For extreme effects also set Attack, Release and Smooth to zero. STFT overlap still blends adjacent frames."
    },
    {
      "key": "attackMs",
      "label": "Attack",
      "defaultValue": "5",
      "min": "0",
      "mid": "5",
      "max": "200",
      "step": "any",
      "unit": "ms",
      "tooltip": "Opening time constant when a bin exceeds its threshold. Decisions update once per hop (FFT Size / Overlap samples).",
      "nonlinearSlider": true
    },
    {
      "key": "holdMs",
      "label": "Hold",
      "defaultValue": "0",
      "min": "0",
      "mid": "100",
      "max": "1000",
      "step": "any",
      "unit": "ms",
      "tooltip": "Retriggerable peak-hold duration after a bin falls below threshold, before Release closes it. Zero preserves the original behavior. Timed in milliseconds at the STFT hop rate; no DSP maximum. This holds the gain open, not the audio itself.",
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
      "tooltip": "Closing time constant. Longer release reduces spectral chatter and preserves tails.",
      "nonlinearSlider": true
    },
    {
      "key": "smooth",
      "label": "Smooth",
      "defaultValue": "0.5",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "step": "any",
      "tooltip": "Links neighboring bin gain decisions with a five-bin triangular average to reduce isolated musical-noise artifacts. Zero keeps decisions independent."
    },
    {
      "key": "mix",
      "label": "Mix",
      "defaultValue": "1",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "step": "any",
      "tooltip": "Dry/wet blend aligned to the FFT Size delay. Stereo channels share gain decisions to preserve their image."
    }
  ]
})json";
}
extern "C" int soemdsp_spectral_gate_create() { return Pool::create(); }
extern "C" void soemdsp_spectral_gate_destroy(int h) { Pool::destroy(h); }
extern "C" void soemdsp_spectral_gate_reset(int h) { if (auto* s = Pool::get(h)) s->resetAll(false); }
extern "C" void soemdsp_spectral_gate_set_knee(int h, double knee) { if (auto* s = Pool::get(h)) for (auto& e : s->eng) e.gateKnee = knee; }
extern "C" void soemdsp_spectral_gate_set_hold(int h, double milliseconds) { if (auto* s = Pool::get(h)) for (auto& e : s->eng) e.gateHold = milliseconds; }
// FFT Size and Overlap (the choice ids). safety: only sizes with a transform and overlaps that keep the Hann overlap-add constant.
extern "C" int soemdsp_spectral_gate_set_fft_size(int h, int length) {
  auto* s = Pool::get(h); if (!s || !soemdsp::spectral::valid_size(length)) return -1;
  s->desiredSize = length; return 0;
}
extern "C" int soemdsp_spectral_gate_set_overlap(int h, int overlap) {
  auto* s = Pool::get(h); if (!s || !soemdsp::spectral::valid_overlap(overlap)) return -1;
  s->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_gate_fft_size(int h) { auto* s = Pool::get(h); return s ? s->active().size : 0; }
extern "C" int soemdsp_spectral_gate_overlap(int h) { auto* s = Pool::get(h); return s ? s->active().overlap : 0; }
namespace {
soemdsp_spectral::Params gate_params(soemdsp_spectral::Engine<true>& e, int profileMode, double threshold, double margin, double depth,
                                     double attack, double release, double smooth, double mix) {
  soemdsp_spectral::Params p;
  p.profile = profileMode; p.threshold = threshold; p.margin = margin; p.depth = depth;
  p.attack = attack; p.release = release; p.smooth = smooth; p.mix = mix;
  p.knee = e.gateKnee;
  p.hold = e.gateHold;
  return p;
}
}
extern "C" double soemdsp_spectral_gate_sample(int h, double left, double right,
int profileMode, double threshold, double margin, double depth, double attack,
  double release, double smooth, double mix, double rate) {
  auto* s = Pool::get(h); if (!s) return 0;
  return s->tick(left, right, gate_params(s->eng[0], profileMode, threshold, margin, depth, attack, release, smooth, mix), rate);
}
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (fed frames on a spectral cable instead of audio); inA / chA feed its left channel, inB / chB its right.
extern "C" void soemdsp_spectral_gate_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* s = Pool::get(h)) s->out = out; }
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_gate_chain_buffers(int h, float* block) { if (auto* s = Pool::get(h)) soemdsp::spectral::chain_attach(s->eng, block); }
extern "C" double soemdsp_spectral_gate_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, int profileMode, double threshold, double margin, double depth, double attack,
  double release, double smooth, double mix, double rate, int bypass) {
  auto* s = Pool::get(h); if (!s || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA, chA & 1, inB, chB & 1, f, gate_params(s->eng[0], profileMode, threshold, margin, depth, attack, release, smooth, mix), rate, bypass != 0);
}
extern "C" double soemdsp_spectral_gate_right(int h) { auto* s = Pool::get(h); return s ? s->right : 0; }
extern "C" int soemdsp_spectral_gate_latency() { return soemdsp_spectral::defaultSize; }
extern "C" int soemdsp_spectral_gate_latency_for_handle(int h) { return soemdsp_spectral_gate_fft_size(h); }
extern "C" int soemdsp_spectral_gate_version() { return 4; }
extern "C" const char* soemdsp_spectral_gate_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_gate_metadata_json_size() { return sizeof(metadata) - 1; }
extern "C" double soemdsp_spectral_gate_ready(int h) { auto* s = Pool::get(h); return s && s->active().learnedFrames ? 1 : 0; }
extern "C" double soemdsp_spectral_gate_profile_frames(int h) { auto* s = Pool::get(h); return s ? (double)s->active().learnedFrames : 0; }
extern "C" int soemdsp_spectral_gate_display_bins(int h) { return soemdsp_spectral::display_bins(Pool::get(h)); }
extern "C" double soemdsp_spectral_gate_display_size(int h) { return soemdsp_spectral::display_size(Pool::get(h)); }
extern "C" const double* soemdsp_spectral_gate_display_power(int h) { return soemdsp_spectral::display_power(Pool::get(h)); }
extern "C" const double* soemdsp_spectral_gate_display_gain(int h) { return soemdsp_spectral::display_gain(Pool::get(h)); }
extern "C" double soemdsp_spectral_gate_display_rate(int h) { return soemdsp_spectral::display_rate(Pool::get(h)); }
extern "C" double soemdsp_spectral_gate_display_frames(int h) { return soemdsp_spectral::display_frames(Pool::get(h)); }
