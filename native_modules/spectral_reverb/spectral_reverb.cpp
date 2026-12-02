// soemdsp-native-module: spectral_reverb
// soemdsp-native-label: Spectral Reverb
// soemdsp-native-target: spectralReverb
// soemdsp-native-kind: effect
#include <soemdsp/spectral/spec_meta.h>
#include "reverb_engine.h"
#include <soemdsp/utility/memory_pool.h>
namespace {
using State = soemdsp_spectral_reverb::State;
State* pool[64]{};
State* get(int h) { return h > 0 && h <= 64 ? pool[h - 1] : nullptr; }
const char metadata[] = R"json({"module":"spectral_reverb","targetType":"spectralReverb","label":"Spectral Reverb","kind":"effect","inputs":["In","Left","Right"],"outputs":["Mono","Left","Right"],"parameters":[
)json" SOEMDSP_SPEC_META_FFT_SIZE("2048") R"json("Analysis window and processing delay in samples. Larger windows give a smoother, denser wash and finer damping across frequency; smaller windows follow transients more closely. Edits carry the ringing tail over to the new size and crossfade for 50 ms. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay."},
)json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x gives a smoother, less grainy tail at about double the CPU; it does not change the delay or the decay times. Edits carry the tail over and crossfade. Match the spectral module feeding this one to continue its chain with no added delay."},
{"key":"hold","label":"Hold","kind":"choice","choices":["Decay","Hold"],"choiceKeys":["decay","hold"],"choiceIds":[0,1],"defaultValue":"decay","min":"0","mid":"0.5","max":"1","step":"1","linearSmoothing":false,"displayChoices":true,"tooltip":"Hold stops the decay: the tail rings forever. New input can still raise each band, up to the level a 60 s decay would sustain, so playing into a held tail layers onto it without growing without bound. Back to Decay and the tail fades out with the Decay and Damping times."},
{"key":"decaySeconds","label":"Decay","kind":"time","defaultValue":"4","min":"0","mid":"4","max":"60","step":"any","unit":"s","nonlinearSlider":true,"tooltip":"Time for the tail to fall 60 dB below the Damping Frequency. Each band's energy decays on its own, with no feedback loop, so long decays cost no more CPU. A sustained sound's wet level stays about the same at any Decay (one broadband gain from the Decay setting, so damping and timbre stay untouched; not a compressor). 0 is the shortest tail the decay can compute (the continuous limit of a vanishing time), not a mute."},
{"key":"damping","label":"Damping","kind":"decimal","defaultValue":"0.6","min":"0","mid":"0.5","max":"1","step":"any","unit":"%","tooltip":"How much faster the highs die than the lows, inside the decay itself (not a filter after it): above the Damping Frequency the decay time falls towards (1 - Damping) x Decay, so the tail gets darker the longer it rings. 0 is an even decay at every frequency; 100% makes the top end vanish almost at once."},
{"key":"dampingHz","label":"Damping Frequency","kind":"frequency","defaultValue":"2500","min":"200","mid":"2500","max":"16000","step":"any","unit":"Hz","nonlinearSlider":true,"tooltip":"Where Damping starts. At this frequency the decay time is shortened by half of Damping; an octave above, by 80% of it. Below it the decay stays close to Decay."},
{"key":"preDelayMs","label":"Pre-Delay","kind":"time","defaultValue":"0","min":"0","mid":"60","max":"300","step":"any","unit":"ms","nonlinearSlider":true,"tooltip":"Gap between the dry sound and the start of the tail. At 0 the tail swells up with the dry sound. It moves in whole hops (FFT Size / Overlap: 10.7 ms at 2048 and 4x, 48 kHz)."},
{"key":"buildMs","label":"Build","kind":"time","defaultValue":"60","min":"0","mid":"200","max":"2000","step":"any","unit":"ms","nonlinearSlider":true,"tooltip":"Swell time of the tail. The input's energy flows into the tail over about this time instead of at once, so long Build values fade the reverb in behind the sound (a bloom). It keeps the total energy, only spreads it in time. 0 is an instant onset."},
{"key":"width","label":"Width","kind":"decimal","defaultValue":"1","min":"0","mid":"0.5","max":"1","step":"any","unit":"%","tooltip":"Stereo width of the tail. 100% gives Left and Right independent phases (fully decorrelated, wide even from a mono source); 0 gives both the same phases (a centred tail). Each side keeps its own energy, so a hard-panned source still rings on its side."},
{"key":"spread","label":"Spread","defaultValue":"1","min":"0","mid":"1","max":"4","step":"any","unit":"ERB","nonlinearSlider":false,"tooltip":"How wide each band of the tail is smeared, in ERBs (one ERB is about one critical band). 0 keeps each bin's energy in place (a tiny amount above 0 sounds the same): a held tone has a little grain from the random phase each frame, but noise is a smooth wash with no metallic repeat at the FFT Size. 1 (the default) spreads each band by about one critical band, so a tone decays as a soft hiss instead of a slow warble. Higher values, up to 4, make a wider, more diffuse wash. The energy store and the decay times stay the same; only the resynthesis is smeared, and the smear preserves energy. Every frame uses a new random phase; Width still sets Left/Right decorrelation."},
{"key":"blur","label":"Blur","kind":"time","defaultValue":"0","min":"0","mid":"100","max":"1000","step":"any","unit":"ms","nonlinearSlider":true,"tooltip":"Time constant of a soft white wash under the tail, in milliseconds: each band's energy is smeared across neighbouring STFT frames over about this time, and each bin gets a random phase-drift step. 0 (the default) is off. The slider is skewed so small times stay usable. Decay times stay the same."},
{"key":"split","label":"Split","defaultValue":"0","min":"0","mid":"0.5","max":"1","step":"any","unit":"%","tooltip":"How much of each band is treated as a tone vs noise. 0 (the default) is the current behaviour: every band is smeared and given a random phase. At 100%, stable harmonics (a consistent instantaneous frequency, smoothed over many frames with hysteresis so a held saw does not flip) are resynthesised as steady sinusoids with no Spread, while noisy energy still gets Spread and a random phase. Once a band is classified, that decision is held after the input stops, so a harmonic keeps ringing with a continuous phase in the tail. In between, the two are blended."},
{"key":"shimmer","label":"Shimmer","defaultValue":"0","min":"0","mid":"0.35","max":"1","step":"any","unit":"%","tooltip":"How much of the tail energy is pitch-shifted by Interval each hop. 0 (the default) leaves the spectrum alone. Raise it and the wash climbs (or falls) as it decays; the blend is continuous, including at 0. A broadband scale keeps the store from growing."},
{"key":"interval","label":"Interval","defaultValue":"12","min":"-24","mid":"0","max":"24","step":"any","unit":"st","showSign":true,"bipolar":true,"tooltip":"Pitch shift of the shimmered energy, in semitones. 0 (the centre) leaves pitch alone. +12 (the default) is up an octave each hop; negative values descend. Fractions are fine. Energy is split across fractional bins."},
{"key":"mix","label":"Mix","defaultValue":"0.4","min":"0","mid":"0.5","max":"1","step":"any","unit":"%","tooltip":"Dry / wet. The dry signal is delayed by FFT Size to line up with the tail. 100% is the tail alone."}
]})json";
}
extern "C" int soemdsp_spectral_reverb_create() {
  for (int i = 0; i < 64; ++i) if (!pool[i]) {
    auto* s = static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));
    if (!s) return 0;
    s->initialize(); pool[i] = s; return i + 1;
  }
  return 0;
}
extern "C" void soemdsp_spectral_reverb_destroy(int h) { if (auto* s = get(h)) { soemdsp::memory_pool::release(s); pool[h - 1] = nullptr; } }
extern "C" void soemdsp_spectral_reverb_reset(int h) { if (auto* s = get(h)) s->reset(); }
// Parameter ranges live in the parameter definitions (APP_POLICY §25). Here only real safety guards.
extern "C" int soemdsp_spectral_reverb_configure(int h, int size, double decay, double damping, double dampHz, double preDelayMs,
                                                 double buildMs, double width, double spread, double blur, double split,
                                                 double shimmer, double interval, int hold, double rate) {
  auto* s = get(h); if (!s) return -1;
  const double values[] = {decay, damping, dampHz, preDelayMs, buildMs, width, spread, blur, split, shimmer, interval, rate};
  // SAFETY: a non-finite parameter would poison the store and trip the NaN reset (silence)
  for (double v : values) if (!__builtin_isfinite(v)) { s->error = 1; return -2; }
  using namespace soemdsp_spectral_reverb;
  // SAFETY: FFT Size must be a supported transform length; the engine only runs at 8 .. 192 kHz
  if (!valid_size(size) || rate < 8000 || rate > 192000) { s->error = 1; return -2; }
  s->desired = size;
  if (s->settings.rate != rate) { s->settings.rate = rate; s->reset(); }
  Settings next;
  next.decay = decay;
  next.damping = damping;
  next.dampHz = dampHz;
  next.preDelayMs = preDelayMs;
  next.buildMs = buildMs;
  next.width = width;
  next.spread = spread;
  next.blur = blur;
  next.split = split;
  next.shimmer = shimmer;
  next.interval = interval;
  next.hold = hold != 0;
  next.rate = rate;
  s->settings = next;
  return 0;
}
extern "C" double soemdsp_spectral_reverb_sample(int h, double l, double r, double mix) { auto* s = get(h); return s ? s->tick(l, r, mix) : 0; }
// Overlap (frames per window): the hop is N / overlap; only 1, 2, 4, 8 or 16 (spec_overlap.h).
extern "C" int soemdsp_spectral_reverb_set_overlap(int h, int overlap) {
  auto* s = get(h); if (!s || !soemdsp::spectral::valid_overlap(overlap)) return -1;
  s->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_reverb_overlap(int h) { auto* s = get(h); return s ? s->cores[s->current].overlap : 0; }
// Spectral cable. chain_out: where this module publishes its frames, nullptr = nowhere. chain_sample: one sample as a chain member.
extern "C" void soemdsp_spectral_reverb_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* s = get(h)) s->out = out; }
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_reverb_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_reverb_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, double mix, int bypass) {
  // SAFETY: a sample outside the quantum has no frame slot
  auto* s = get(h); if (!s || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0;
  return s->chainSample(*inA, chA & 1, inB, chB & 1, f, mix, bypass != 0);
}
extern "C" double soemdsp_spectral_reverb_right(int h) { auto* s = get(h); return s ? s->right : 0; }
extern "C" double soemdsp_spectral_reverb_error(int h) { auto* s = get(h); return s ? s->error : 1; }
extern "C" int soemdsp_spectral_reverb_fft_size(int h) { auto* s = get(h); return s ? s->cores[s->current].size : 0; }
// The input ghost of a chain member: the spectrum that came in on the cable (spec_chain.h); 0 when not a member.
extern "C" float* soemdsp_spectral_reverb_display_in(int h, int displaySize, int points) { auto* s = get(h); return s ? soemdsp::spectral::chain_in_display_db(s->cores[s->current].link, s->cores[s->current].size, displaySize, points) : nullptr; }
extern "C" int soemdsp_spectral_reverb_busy(int h) { auto* s = get(h); return s && (s->changing || s->cores[s->current].size != s->desired) ? 1 : 0; }
extern "C" int soemdsp_spectral_reverb_latency() { return 2048; }
extern "C" int soemdsp_spectral_reverb_latency_for_handle(int h) { return soemdsp_spectral_reverb_fft_size(h); }
extern "C" double soemdsp_spectral_reverb_state_bytes() { return sizeof(State); }
// Test / readout taps: the decay time (60 dB, seconds) a bin is running at (-1 while holding), and the pre-delay actually used.
extern "C" double soemdsp_spectral_reverb_bin_decay_seconds(int h, int bin) {
  auto* s = get(h); if (!s) return 0;
  const auto& c = s->cores[s->current];
  if (bin < 0 || bin > c.size / 2) return 0; // SAFETY: bin index into the current FFT
  if (s->settings.hold) return -1;
  return s->settings.decay * soemdsp_spectral_reverb::damping_multiplier((double)bin * s->settings.rate / c.size, s->settings.damping, s->settings.dampHz);
}
extern "C" double soemdsp_spectral_reverb_spread(int h) { auto* s = get(h); return s ? s->settings.spread : 0; }
extern "C" double soemdsp_spectral_reverb_blur(int h) { auto* s = get(h); return s ? s->settings.blur : 0; }
extern "C" double soemdsp_spectral_reverb_split(int h) { auto* s = get(h); return s ? s->settings.split : 0; }
extern "C" double soemdsp_spectral_reverb_shimmer(int h) { auto* s = get(h); return s ? s->settings.shimmer : 0; }
extern "C" double soemdsp_spectral_reverb_interval(int h) { auto* s = get(h); return s ? s->settings.interval : 0; }
extern "C" double soemdsp_spectral_reverb_pre_delay_ms(int h) {
  auto* s = get(h); if (!s) return 0;
  const auto& c = s->cores[s->current];
  return c.dirty ? 0 : (c.preFrames - c.overlap / 2) * (double)(c.size / c.overlap) * 1000.0 / s->settings.rate;
}
extern "C" int soemdsp_spectral_reverb_version() { return 13; } // 13: Interval mid is 0 and bipolar (fill from centre); default stays +12 st. was 12: Shimmer + Interval (spectral energy pitch-shift each hop; default shimmer 0, interval +12 st). was 11: Blur is 0-1000 ms (the smear time constant; X ms = tau X ms, default 0). was 10: Decay min is 0 (hop_keep floors at 1e-18 s); wet level is flattened across Decay by one broadband output gain; Diffusion is renamed Blur. was 9: Diffusion is a spectral temporal smear + phase drift (default 0); the metallic time-domain allpass is gone. was 8: parameter changes apply once per STFT hop and never clear the tail or diffusion buffers (smoothing no longer drops out). was 7: Spread is continuous at 0 (source-normalised Cam Gaussian; 0 is the identity limit, no bypass path). was 6: Split holds the tonal decision through the tail; Diffusion is a longer, wet-scaled allpass (8 stages, up to ~140 ms). was 5: Diffusion (Schroeder allpass on the wet tail) and Split (smoothed tonal/noisy harmonic split). was 4: Motion removed; Spread (ERB) smears energy then random-phase resynthesis. was 3: no tone detector, every bin evolves continuously and Motion drifts it; 2 added Motion to configure
extern "C" const char* soemdsp_spectral_reverb_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_reverb_metadata_json_size() { return sizeof(metadata) - 1; }