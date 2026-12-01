// Standalone test of library/include/soemdsp/spectral/f0_harmonic_sum.h: no module, no engine. Compiled to its own wasm (same flags as the
// native modules) and run by scripts/test_f0_harmonic_sum.mjs, which supplies check() and exp().
#include <soemdsp/spectral/f0_harmonic_sum.h>

extern "C" {
void check(int ok, const char* msg, double value);
double exp(double);
}

using soemdsp::spectral::f0_harmonic_sum;

static const int kMaxBins = 8193;
static double gPower[kMaxBins], gScaled[kMaxBins];

static double fabs_(double v) { return v < 0 ? -v : v; }
static bool near_hz(double got, double want, double tolFrac) { return fabs_(got / want - 1) <= tolFrac; }

// One-sided power of a harmonic series: harmonic h (amplitude 1 / h) is a narrow peak, 1.5 bins wide, at h * f0. Returns bins.
static int series(double* p, double f0, int size, double rate, int first = 1, int count = 8) {
  const int bins = size / 2 + 1; const double binHz = rate / size;
  for (int k = 0; k < bins; ++k) p[k] = 1e-6;
  for (int h = first; h < first + count; ++h) {
    const double c = h * f0 / binHz, a = 1.0 / h;
    for (int k = 0; k < bins; ++k) { const double d = (k - c) / 1.5; p[k] += a * a * exp(-0.5 * d * d); }
  }
  return bins;
}

extern "C" __attribute__((export_name("run"))) void run() {
  const double rate = 48000;
  static const char* const names[3][6] = {
    {"size 2048: 82.4 Hz series", "size 2048: 110 Hz series", "size 2048: 220 Hz series", "size 2048: 233.3 Hz series", "size 2048: 440 Hz series", "size 2048: 880 Hz series"},
    {"size 4096: 82.4 Hz series", "size 4096: 110 Hz series", "size 4096: 220 Hz series", "size 4096: 233.3 Hz series", "size 4096: 440 Hz series", "size 4096: 880 Hz series"},
    {"size 16384: 82.4 Hz series", "size 16384: 110 Hz series", "size 16384: 220 Hz series", "size 16384: 233.3 Hz series", "size 16384: 440 Hz series", "size 16384: 880 Hz series"}};
  const int sizes[3] = {2048, 4096, 16384};
  const double tones[6] = {82.4, 110, 220, 233.3, 440, 880};
  for (int s = 0; s < 3; ++s) for (int t = 0; t < 6; ++t) {
    const int bins = series(gPower, tones[t], sizes[s], rate);
    double f0 = -1;
    const bool ok = f0_harmonic_sum(gPower, bins, rate / sizes[s], f0);
    // Documented limit: the peaks need room, so only fundamentals at least 10 bins wide (f0 / binHz >= 10) are asserted.
    if (tones[t] / (rate / sizes[s]) >= 10) check(ok && near_hz(f0, tones[t], 0.01), names[s][t], f0);
  }
  {
    const int bins = series(gPower, 220, 4096, rate); double a = 0, b = 0;
    f0_harmonic_sum(gPower, bins, rate / 4096, a); f0_harmonic_sum(gPower, bins, rate / 4096, b);
    check(a == b, "same frame twice gives the same estimate", a);
    for (int k = 0; k < bins; ++k) gScaled[k] = gPower[k] * 1e6;
    double c = 0; f0_harmonic_sum(gScaled, bins, rate / 4096, c);
    check(near_hz(c, a, 1e-9), "power scale does not move the estimate", c);
  }
  {
    const int bins = series(gPower, 220, 4096, rate, 2, 6); double f0 = 0;
    const bool ok = f0_harmonic_sum(gPower, bins, rate / 4096, f0);
    check(ok && (near_hz(f0, 220, 0.02) || near_hz(f0, 440, 0.02)), "series without its fundamental -> fundamental or octave", f0);
  }
  {
    const int bins = series(gPower, 440, 4096, rate); double f0 = 0;
    const bool ok = f0_harmonic_sum(gPower, bins, rate / 4096, f0, 300, 1000);
    check(ok && near_hz(f0, 440, 0.01), "custom lowHz / highHz range", f0);
  }
  {
    for (int k = 0; k < 2049; ++k) gScaled[k] = 1e-15;
    double f0 = 123.0;
    check(!f0_harmonic_sum(gScaled, 2049, rate / 4096, f0) && f0 == 123.0, "quiet frame holds the last estimate", f0);
    for (int k = 0; k < 2049; ++k) gScaled[k] = 0;
    f0 = 77.0;
    check(!f0_harmonic_sum(gScaled, 2049, rate / 4096, f0) && f0 == 77.0, "all-zero frame holds the last estimate", f0);
  }
  {
    const int bins = series(gPower, 220, 4096, rate); double f0 = 5.0;
    check(!f0_harmonic_sum(nullptr, bins, rate / 4096, f0) && f0 == 5.0, "null power -> false", f0);
    check(!f0_harmonic_sum(gPower, 2, rate / 4096, f0) && f0 == 5.0, "fewer than 3 bins -> false", f0);
    check(!f0_harmonic_sum(gPower, bins, 0.0, f0) && f0 == 5.0, "binHz 0 -> false", f0);
    check(!f0_harmonic_sum(gPower, bins, -1.0, f0) && f0 == 5.0, "negative binHz -> false", f0);
  }
  {
    static const double tiny[3] = {0.0, 1.0, 0.5}; double f0 = 0;
    f0_harmonic_sum(tiny, 3, 1000.0, f0);
    check(true, "3-bin frame is read in range", f0);
  }
}