// soemdsp-native-module: spectral_freeze
// soemdsp-native-label: Spectral Freeze
// soemdsp-native-target: spectralFreeze
// soemdsp-native-kind: effect
#include <soemdsp/spectral/spec_meta.h>
#include "freeze_engine.h"
#include <soemdsp/utility/memory_pool.h>

namespace {
using State = soemdsp_spectral_freeze::State;
constexpr int capacity = 64;
State* pool[capacity]{};
State* get(int h) { return h > 0 && h <= capacity ? pool[h - 1] : nullptr; }
const char metadata[] = R"json({
  "module": "spectral_freeze",
  "targetType": "spectralFreeze",
  "label": "Spectral Freeze",
  "kind": "effect",
  "inputs": [
    "In",
    "Left",
    "Right",
    "Freeze",
    "Recapture"
  ],
  "outputs": [
    "Mono",
    "Left",
    "Right",
    "Held"
  ],
  "parameters": [
    )json" SOEMDSP_SPEC_META_FFT_SIZE("4096") R"json("Analysis window and processing delay in samples. Smaller windows capture shorter moments; larger windows resolve bass and harmonics. Edits preserve the held spectrum through remapping, warming and Capture Blend, not a new live capture. Delay follows size; plugin-host compensation is unverified."
    },
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x gives smoother held motion and refresh at about double the CPU; it does not change the delay. Edits remap the held spectrum, warm and use Capture Blend. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."},
    {
      "key": "freeze",
      "label": "Freeze",
      "kind": "choice",
      "choices": [
        "Live",
        "Frozen",
        "Decay"
      ],
      "choiceKeys": [
        "live",
        "frozen",
        "decay"
      ],
      "choiceIds": [
        0,
        1,
        2
      ],
      "defaultValue": "live",
      "min": "0",
      "mid": "1",
      "max": "2",
      "step": "1",
      "linearSmoothing": false,
      "displayChoices": true,
      "divideChoicesVisibly": false,
      "tooltip": "Frozen captures a complete analysis window and holds its spectrum forever, with evolving phase. Decay holds the same way but fades magnitudes with the Decay slider (T60, time to -60 dB). Live releases to delayed input. Switching Frozen and Decay while held is continuous: decay starts from the current level, without a new capture. A wired Freeze gate holds while it is above 0, in the mode the button shows (Frozen or Decay). If the button is Live and the gate is high, the hold is Frozen. Each rise of the gate (the unipolar trigger) captures; at 0 or below it releases. Held reports a completed active capture in either held mode."
    },
    {
      "key": "recapture",
      "label": "Recapture",
      "defaultValue": "0",
      "min": "0",
      "mid": "1",
      "max": "16777215",
      "step": "1",
      "control": "number",
      "linearSmoothing": false,
      "tooltip": "Button action counter: every click requests a new capture while held (Frozen or Decay). Requests are latched until an available FFT capture boundary; rapid requests coalesce. The wired Recapture input is a unipolar trigger: any rise of its level requests a capture while held.",
      "modulation": false,
      "parameterOutput": false
    },
    {
      "key": "captureBlendMs",
      "label": "Capture Blend",
      "kind": "time",
      "defaultValue": "20",
      "min": "0",
      "mid": "50",
      "max": "1000",
      "step": "any",
      "unit": "ms",
      "nonlinearSlider": true,
      "tooltip": "Crossfade duration between warmed held states after recapture or an FFT-size edit. Zero switches directly after warm-up. Does not smooth or compress the held sound itself. Rapid requests queue the latest capture."
    },
    {
      "key": "follow",
      "label": "Follow",
      "defaultValue": "0",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "step": "any",
      "unit": "%",
      "tooltip": "How strongly the held spectrum continuously glides toward the live input; it does not take a new snapshot. 0% holds the capture unchanged. 100% is near-live. Mid settings give a short fade into the current sound. For hard periodic snapshots, use Snapshot Rate."
    },
    {
      "key": "snapshotHz",
      "label": "Snapshot Rate",
      "kind": "frequency",
      "defaultValue": "0",
      "min": "0",
      "mid": "200",
      "max": "3000",
      "step": "any",
      "unit": "Hz",
      "nonlinearSlider": true,
      "tooltip": "While held (Frozen or Decay), jumps to a fresh capture this many times per second, the same as pressing Recapture. 0 is off. The timer restarts when a hold begins. Each snapshot waits for the next FFT hop (FFT Size / Overlap) and is crossfaded by Capture Blend; requests that arrive during a blend combine into the next capture. The real top speed is one snapshot per hop, so it depends on FFT Size, Overlap, and the sample rate — about 94 Hz at 2048/4x and 48 kHz, or 1500 Hz at 512/16x and 48 kHz (3000 Hz at 96 kHz). Asking for more still lands at most once per hop."
    },
    {
      "key": "decaySeconds",
      "label": "Decay",
      "kind": "time",
      "defaultValue": "4",
      "min": "0.05",
      "mid": "4",
      "max": "60",
      "unit": "s",
      "step": "any",
      "nonlinearSlider": true,
      "tooltip": "Time for held magnitudes to fall 60 dB (T60), in seconds. Used only in Decay mode. The range is 0.05 to 60 s (values below 0.05 are clamped to 0.05). Recapture restarts from the current input."
    },
    {
      "key": "diffusion",
      "label": "Diffusion",
      "defaultValue": "0",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "unit": "%",
      "step": "any",
      "tooltip": "Phase excursion amount added to the evolving held spectrum. Zero retains captured phase advance; higher values create a more diffuse texture without magnitude crossfade cancellations."
    },
    {
      "key": "stereoSpread",
      "label": "Stereo Spread",
      "defaultValue": "1",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "unit": "%",
      "step": "any",
      "tooltip": "Opposite-channel phase diffusion for stereo width, including from mono input. Zero links diffusion motion; requires Diffusion above zero. Input channels remain separate."
    },
    {
      "key": "mix",
      "label": "Mix",
      "defaultValue": "1",
      "min": "0",
      "mid": "0.5",
      "max": "1",
      "unit": "%",
      "step": "any",
      "tooltip": "Live/held blend aligned to the selected FFT Size. Capture/release has a separate 20 ms handoff; Capture Blend controls replacement of held states. Held reports an active ready capture."
    }
  ]
})json";
}
extern "C" int soemdsp_spectral_freeze_create() {
  for (int i = 0; i < capacity; ++i) if (!pool[i]) {
    auto* s = static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));
    if (!s) return 0;
    s->initialize(); pool[i] = s; return i + 1;
  }
  return 0;
}
extern "C" void soemdsp_spectral_freeze_destroy(int h) { if (auto* s = get(h)) { soemdsp::memory_pool::release(s); pool[h - 1] = nullptr; } }
extern "C" void soemdsp_spectral_freeze_reset(int h) { if (auto* s = get(h)) s->reset(); }
extern "C" double soemdsp_spectral_freeze_sample(int h, double l, double r, double gate, double recapture, double decay, double diffusion, double spread, double mix, double rate, double mode) {
  auto* s = get(h); return s ? s->tick(l, r, gate, recapture, decay, diffusion, spread, mix, rate, mode) : 0;
}
extern "C" double soemdsp_spectral_freeze_right(int h) { auto* s = get(h); return s ? s->right : 0; }
extern "C" double soemdsp_spectral_freeze_held(int h) { auto* s = get(h); return s ? s->held : 0; }
extern "C" int soemdsp_spectral_freeze_latency() { return 4096; }
extern "C" int soemdsp_spectral_freeze_version() { return 8; }
extern "C" const char* soemdsp_spectral_freeze_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_freeze_metadata_json_size() { return sizeof(metadata) - 1; }
extern "C" double soemdsp_spectral_freeze_follow_to_refresh_hz(double follow) {
  return soemdsp_spectral_freeze::follow_to_refresh_hz(follow);
}
extern "C" int soemdsp_spectral_freeze_configure(int h, int length, double blendMs, double refreshHz, double recaptureCount, double recaptureHz) {
  auto* s = get(h);
  if (!s || !soemdsp::spectral::valid_size(length)) return -1;
  if (!__builtin_isfinite(blendMs) || !__builtin_isfinite(refreshHz) || !__builtin_isfinite(recaptureCount) || !__builtin_isfinite(recaptureHz)) return -2;
  s->desired = length; s->captureBlendMs = blendMs > 0 ? blendMs : 0; s->refreshHz = refreshHz > 0 ? refreshHz : 0;
  s->recaptureHz = recaptureHz > 0 ? recaptureHz : 0;
  if (recaptureCount != s->lastCount) { s->lastCount = recaptureCount; s->uiCapture = true; }
  return 0;
}
extern "C" int soemdsp_spectral_freeze_fft_size(int h) { auto* s = get(h); return s ? s->cores[s->current].size : 0; }
// The input ghost of a chain member: the spectrum that came in on the cable (spec_chain.h); 0 when not a member.
extern "C" float* soemdsp_spectral_freeze_display_in(int h, int displaySize, int points) { auto* s = get(h); return s ? soemdsp::spectral::chain_in_display_db(s->cores[s->current].link, s->cores[s->current].size, displaySize, points) : nullptr; }
extern "C" int soemdsp_spectral_freeze_latency_for_handle(int h) { return soemdsp_spectral_freeze_fft_size(h); }
extern "C" double soemdsp_spectral_freeze_capture_count(int h) { auto* s = get(h); return s ? (double)s->captures : 0; }
// Overlap (frames per window): the hop is N / overlap. safety: only a power of two from 2 to 16 divides every window size and keeps the
// overlap-add valid; the definition's choices (1x, 2x, 4x, 8x, 16x) decide which are offered.
extern "C" int soemdsp_spectral_freeze_set_overlap(int h, int overlap) {
  auto* s = get(h); if (!s || !soemdsp::spectral::valid_overlap(overlap)) return -1;
  s->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_freeze_overlap(int h) { auto* s = get(h); return s ? s->cores[s->current].overlap : 0; }
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (fed frames on a spectral cable instead of audio); inA / chA feed its left channel, inB / chB its right.
extern "C" void soemdsp_spectral_freeze_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* s = get(h)) s->out = out; }
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_freeze_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_freeze_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, double gate, double recapture, double decay, double diffusion, double spread,
  double mix, double rate, int bypass, double mode) {
  auto* s = get(h); if (!s || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA, chA & 1, inB, chB & 1, f, gate, recapture, decay, diffusion, spread, mix, rate, bypass != 0, mode);
}
