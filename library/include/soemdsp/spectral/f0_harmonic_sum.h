// soemdsp::spectral f0 -- harmonic-sum fundamental-frequency estimate from one STFT frame's bin power.
// Header-only, no dependencies, no allocation, no state: safe to call on the audio thread, once per frame. Reused by Spectral Notcher's
// Track source; any other spectral module can include it the same way (it is not wired into any other module).
//
//   #include <soemdsp/spectral/f0_harmonic_sum.h>
//   double f0 = 0;                                                    // the caller keeps the last estimate
//   if (soemdsp::spectral::f0_harmonic_sum(power, bins, rate / fftSize, f0)) { /* f0 is fresh, in Hz */ }
//
// Inputs
//   power   bins 0..bins-1 of the one-sided spectrum, |X|^2 in any scale (only ratios matter; only the quiet test below is absolute)
//   bins    fftSize / 2 + 1 (at least 3)
//   binHz   rate / fftSize, must be > 0
//   f0      in/out: written only when the function returns true
//   lowHz, highHz   search range for the fundamental (defaults kF0LowHz .. kF0HighHz)
// Method
//   1. Search: each candidate bin k in lowHz..highHz scores the peak magnitudes (max of the bin and its neighbours) at its first
//      kF0SearchHarmonics harmonics, harmonic h weighted 1 / (1 + kF0HarmonicTilt (h - 1)); the best score wins.
//   2. Refine: near each of the winner's first kF0RefineHarmonics harmonics take the local peak, place it by parabolic interpolation on
//      magnitude, and average peak / h weighted by the peak magnitude.
// Limits: peaks need room. Reliable when the fundamental is at least about 10 bins wide (f0 / binHz >= 10, e.g. 100 Hz at FFT 8192 / 48 kHz);\n// below that the main lobes of the harmonics merge and the search can settle on a lower, spurious candidate. Monophonic only. The quiet\n// test is an absolute power level, so a caller feeding very small |X|^2 values should normalise first.\n// Returns false and leaves f0 alone when the frame is quiet (total power <= kF0QuietPower), nothing peaks, or the arguments are unusable,
// so a caller holds its last estimate. Accuracy is a fraction of a bin; resolution of the search is one bin (binHz) at the fundamental.
#pragma once

namespace soemdsp {
namespace spectral {

static const double kF0LowHz = 50;           // default lowest fundamental searched
static const double kF0HighHz = 1000;        // default highest fundamental searched
static const int kF0SearchHarmonics = 5;     // harmonics scored per candidate in the search
static const int kF0RefineHarmonics = 6;     // harmonics averaged in the refinement
static const double kF0HarmonicTilt = 0.15;  // search weight of harmonic h is 1 / (1 + kF0HarmonicTilt (h - 1))
static const double kF0QuietPower = 1e-9;    // total power (bins 1..) at or below which the frame counts as silent

inline bool f0_harmonic_sum(const double* power, int bins, double binHz, double& f0, double lowHz = kF0LowHz, double highHz = kF0HighHz) {
  if (!power || bins < 3 || !(binHz > 0)) return false;
  double total = 0;
  for (int k = 1; k < bins; ++k) total += power[k];
  if (!(total > kF0QuietPower)) return false;
  int lo = (int)(lowHz / binHz), hi = (int)(highHz / binHz) + 1;
  if (lo < 1) lo = 1;
  double best = -1; int bestK = 0;
  for (int k = lo; k <= hi; ++k) {
    double sum = 0;
    for (int h = 1; h <= kF0SearchHarmonics; ++h) {
      const int b = k * h; if (b >= bins - 1) break;
      double m = power[b]; if (power[b - 1] > m) m = power[b - 1]; if (power[b + 1] > m) m = power[b + 1];
      sum += __builtin_sqrt(m) / (1.0 + kF0HarmonicTilt * (h - 1));
    }
    if (sum > best) { best = sum; bestK = k; }
  }
  if (bestK <= 0) return false;
  double wsum = 0, fsum = 0;
  for (int h = 1; h <= kF0RefineHarmonics; ++h) {
    const int c = bestK * h; if (c + 2 >= bins) break;
    int k = c; for (int j = c - 1; j <= c + 1; ++j) if (power[j] > power[k]) k = j;
    if (k < 1 || k + 1 >= bins) continue;
    const double a = __builtin_sqrt(power[k - 1]), b = __builtin_sqrt(power[k]), g = __builtin_sqrt(power[k + 1]);
    const double den = a - 2 * b + g;
    double off = 0;
    if (den < 0) { off = 0.5 * (a - g) / den; off = !(off == off) ? -0.5 : off < -0.5 ? -0.5 : off > 0.5 ? 0.5 : off; }
    fsum += b * (k + off) * binHz / h; wsum += b;
  }
  if (!(wsum > 0)) return false;
  f0 = fsum / wsum;
  return true;
}

}  // namespace spectral
}  // namespace soemdsp