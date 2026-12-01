// soemdsp::spectral level scales. The spectral modules turn one FFT frame's bin (re, im) into a level for their displays (and, for Gate
// and Contrast, for the Threshold). Each module normalises differently, so a full-scale sine reads at a different height on each; the
// formulas live here, one named function per scale, so the choice is explicit. Every function is the exact expression its module used
// before it moved here: nothing a display shows and nothing audible changes.
//
// All take a one-sided periodic-Hann frame of FFT size `size` (bin k = 0 .. size / 2). "Peak bin" below is the bin of a bin-centred
// full-scale sine (amplitude 1), whose Hann frame value is |X| = size / 4 per channel (the neighbours hold half of it).
//
//   function                 used by                    quantity                      full-scale sine, peak bin
//   bin_power_mean           Spectral Gate / Contrast   mean stereo power per bin,    1/3 (-4.77 dB) -- Gate's Threshold is in
//                                                       window-energy (3 N / 8)       these dB, so changing this scale moves it
//                                                       normalised (Parseval: the
//                                                       one-sided bins sum to the
//                                                       mean stereo power)
//   bin_power_lr_sum         Spectral Notcher           L power + R power, squared    0.5 (-3.01 dB) for a sine on both
//                                                       amplitude (2 |X| / N)^2       channels
//   bin_amp_mid              Spectral Prism             mid amplitude 4 |M| / N       1.0 (0 dB)
//   sine_peak_amp_scale      chain-fed In displays      1 / (N / 4): amplitude of     1.0 (0 dB); the chain In display reads
//                                                       the peak bin re full scale    like the shared display analysis
//
// DC and Nyquist (k == 0, size / 2) are real and have no mirror image, so each function weighs them as the single bin they are.
#pragma once

namespace soemdsp {
namespace spectral {

inline bool bin_is_edge(int k, int size) { return k == 0 || k == size / 2; }

// Gate / Contrast. v = |X_L|^2 + |X_R|^2 of bin k. Returns the mean stereo power of that bin.
inline double bin_power_mean(double v, int k, int size) {
  return v * (bin_is_edge(k, size) ? 1 : 2) / (2.0 * size * (3.0 * size / 8));
}

// Notcher. v = |X_L|^2 + |X_R|^2 of bin k. Returns the L + R power of the bin as (2 |X| / N)^2.
inline double bin_power_lr_sum(double v, int k, int size) {
  return v * (bin_is_edge(k, size) ? 0.5 : 1) * 4.0 / ((double)size * size);
}

// Prism. power = |M|^2 of bin k (M the mid, (L + R) / 2). Returns the mid's amplitude, 4 |M| / N (2 |M| / N at DC and Nyquist).
inline double bin_amp_mid(double power, int k, int size) {
  return __builtin_sqrt(power) * (bin_is_edge(k, size) ? 2 : 4) / size;
}

// Multiplier that takes a Hann-frame peak amplitude |X| to amplitude re full scale: a full-scale sine's peak bin is size / 4.
inline double sine_peak_amp_scale(int size) { return 1.0 / (size * 0.25); }

}  // namespace spectral
}  // namespace soemdsp