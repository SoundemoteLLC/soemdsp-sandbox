// soemdsp::spectral dual cores -- the crossfade every spectral module runs when FFT Size or Overlap changes: it warms a second
// core at the new setting, then fades the output from the old core to the new one over 50 ms with a smoothstep gain, and the new
// core becomes current when the fade reaches 1. A chain publishes the same gain per sample (SpecBus::fade) so members follow.
// One sample-rate guard for all of them: a rate that is not an audio rate (<= 100 Hz, or NaN) fades as at 48 kHz.
#pragma once

namespace soemdsp {
namespace spectral {

inline double dual_rate(double rate) { return rate > 100 ? rate : 48000; }
// Per-sample fade increment for the 50 ms crossfade.
inline double dual_fade_step(double rate) { return 1.0 / (0.05 * dual_rate(rate)); }
// Smoothstep gain of the new core at fade position 0..1.
inline double dual_gain(double fade) { return fade * fade * (3 - 2 * fade); }

}  // namespace spectral
}  // namespace soemdsp
