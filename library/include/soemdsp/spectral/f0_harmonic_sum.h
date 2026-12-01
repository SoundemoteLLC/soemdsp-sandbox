// soemdsp::spectral f0 -- harmonic-sum fundamental estimate from one STFT frame's bin power (Spectral Notcher's Track source).
// power: bins 0..bins-1 of the one-sided spectrum (|X|^2, any scale); binHz = rate / FFT size.
//   1. Search: each candidate bin k in lowHz..highHz scores the peak magnitudes (max of the bin and its neighbours) at its first five
//      harmonics, harmonic h weighted 1 / (1 + 0.15 (h - 1)); the best score wins.
//   2. Refine: near each of the winner's first six harmonics take the local peak, place it by parabolic interpolation on magnitude,
//      and average peak / h weighted by the peak magnitude.
// Returns false and leaves f0 alone when the frame is quiet (total power <= 1e-9) or nothing peaks, so a caller holds the last estimate.
#pragma once

namespace soemdsp {
namespace spectral {

inline bool f0_harmonic_sum(const double* power, int bins, double binHz, double& f0, double lowHz = 50, double highHz = 1000) {
  double total = 0;
  for (int k = 1; k < bins; ++k) total += power[k];
  if (!(total > 1e-9)) return false;
  int lo = (int)(lowHz / binHz), hi = (int)(highHz / binHz) + 1;
  if (lo < 1) lo = 1;
  double best = -1; int bestK = 0;
  for (int k = lo; k <= hi; ++k) {
    double sum = 0;
    for (int h = 1; h <= 5; ++h) {
      const int b = k * h; if (b >= bins - 1) break;
      double m = power[b]; if (power[b - 1] > m) m = power[b - 1]; if (power[b + 1] > m) m = power[b + 1];
      sum += __builtin_sqrt(m) / (1.0 + 0.15 * (h - 1));
    }
    if (sum > best) { best = sum; bestK = k; }
  }
  if (bestK <= 0) return false;
  double wsum = 0, fsum = 0;
  for (int h = 1; h <= 6; ++h) {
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
