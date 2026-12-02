// Sandbox Native Module Maths -- PolyBLEP / PolyBLAMP residuals.
// Nested soemdsp::math::poly_blep / poly_blamp (kills local blepSoem / blampSoem).
// Matches soemdsp::oscillator::PolyBLEP::blep / blamp (quadratic / cubic).
// Freestanding: no libm.
#pragma once

#include <soemdsp/constant/constant.h>

namespace soemdsp::math {
// Quadratic PolyBLEP residual around a unit-interval discontinuity.
// dt <= 0 (e.g. 0 Hz): no correction -- callers own any floor/clamp policy.
static inline double poly_blep(double t, double dt) {
  if (!(dt > 0.0)) return 0.0;
  if (t < dt) {
    const double u = t / dt - 1.0;
    return -(u * u);
  }
  if (t > 1.0 - dt) {
    const double u = (t - 1.0) / dt + 1.0;
    return u * u;
  }
  return 0.0;
}

// Cubic PolyBLAMP residual around a slope discontinuity (triangles, rect-sin).
static inline double poly_blamp(double t, double dt) {
  if (!(dt > 0.0)) return 0.0;
  if (t < dt) {
    const double u = t / dt - 1.0;
    return -soemdsp::constant::k1z3 * u * u * u;
  }
  if (t > 1.0 - dt) {
    const double u = (t - 1.0) / dt + 1.0;
    return soemdsp::constant::k1z3 * u * u * u;
  }
  return 0.0;
}

// Sync lookahead (docs/SURGE_SYNC_COMPARISON.md): a fixed delay, in samples, on
// an oscillator whose Reset input runs the Half trigger law. It lets a reset that
// is only detected at sample n still correct the two samples before it (the
// 4-point step below reaches 2 samples back). One constant for the whole app:
// the engine reports it to delay compensation and the Command Center shows it.
static constexpr int kLookaheadSamples = 2;

// 4-point band-limited step residual: (integrated cubic B-spline kernel) minus
// the unit step, at x = sample time - step time, in samples. Nonzero only for
// -2 < x < 2, so a step between samples n-1 and n touches n-2, n-1, n and n+1.
// Add jump * poly_blep4(x) to a naive signal that jumps by `jump`. Odd in x.
static inline double poly_blep4(double x) {
  const double a = x < 0.0 ? -x : x;
  if (!(a < 2.0)) return 0.0;  // SAFETY: outside the kernel support (|x| >= 2, or NaN) the residual is exactly 0
  double g;
  if (a >= 1.0) {
    const double b = 2.0 - a;
    g = b * b * b * b * (1.0 / 24.0);
  } else {
    const double a2 = a * a;
    g = 0.5 - a * (2.0 / 3.0) + a2 * a * (1.0 / 3.0) - a2 * a2 * 0.125;
  }
  return x < 0.0 ? g : -g;
}

}  // namespace soemdsp::math

// Compatibility mirror for modules that using namespace soemdsp_maths.
namespace soemdsp_maths {
using soemdsp::math::poly_blep;
using soemdsp::math::poly_blamp;
using soemdsp::math::poly_blep4;
using soemdsp::math::kLookaheadSamples;
}  // namespace soemdsp_maths
