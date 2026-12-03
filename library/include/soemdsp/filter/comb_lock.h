#pragma once
#include <soemdsp/filter/comb_core.h>
#include <soemdsp/math/atan2.h>

namespace soemdsp::comb {

struct CombLock {
  double dRead, c[4], lpPole, g, dTrap, tauLp;
  int dInt;
};

// Cached control-rate pole solve. The general seven-term exp has a small
// range-reduction step near zero; thirteen terms keep cutoff edits continuous.
inline double comb_pole_from_cutoff(double cutoffHz, double rate) {
  const double x = -soemdsp_maths::kTwoPi * cutoffHz / rate;
  // SAFETY: an exponentially negligible pole may underflow to exact identity.
  if (x < -700.0) return 0.0;
  const double t = x * 1.4426950408889634;
  const long long n = (long long)soemdsp_maths::dsp_floor(t);
  const double y = (t - (double)n) * 0.6931471805599453;
  double sum = 1, term = 1;
  for (int k = 1; k <= 13; ++k) { term *= y / (double)k; sum += term; }
  union { double d; unsigned long long u; } scale;
  scale.u = (unsigned long long)(n + 1023) << 52;
  return sum * scale.d;
}

inline void comb_lock_coefficients(CombLock& s, double delay, int capacity) {
  // SAFETY: four causal taps must stay inside the allocated delay line.
  s.dRead = soemdsp_maths::clamp(delay, 2.0, (double)(capacity - 4));
  s.dInt = (int)soemdsp_maths::dsp_floor(s.dRead);
  const double u = s.dRead - s.dInt;
  s.c[0] = -u * (u - 1) * (u - 2) / 6;
  s.c[1] = (u + 1) * (u - 1) * (u - 2) / 2;
  s.c[2] = -(u + 1) * u * (u - 2) / 2;
  s.c[3] = (u + 1) * u * (u - 1) / 6;
}

inline CombLock comb_lock_solve(double hz, double rate, double cutoffHz,
    double decay, int hold, int minus, int feedforward, int capacity, int locked) {
  using namespace soemdsp_maths;
  CombLock s = {};
  const double w = kTwoPi * hz / rate;
  const double period = rate / hz;
  s.dTrap = period;
  const double pass = period * (minus ? 0.5 : 1.0);
  if (!feedforward) {
    // SAFETY: a low-pass pole frequency cannot be negative or NaN.
    if (!(cutoffHz >= 0.0)) cutoffHz = 0.0;
    // Matched-Z pole frequency: valid above Nyquist too, approaching identity
    // continuously as cutoff rises. No special bypass value or cutoff ceiling.
    s.lpPole = comb_pole_from_cutoff(cutoffHz, rate);
    s.tauLp = soemdsp::math::atan2_approx(s.lpPole * dsp_sin(w),
      1 - s.lpPole * dsp_cos(w)) / w;
  }
  comb_lock_coefficients(s, pass - (locked ? s.tauLp : 0.0), capacity);
  if (locked) {
    // Correct the FIR's phase error without adding recursive filter state.
    double re = 0, im = 0;
    for (int j = 0; j < 4; ++j) {
      const double a = w * (j - 1);
      re += s.c[j] * dsp_cos(a);
      im -= s.c[j] * dsp_sin(a);
    }
    const double fractionalLag = -soemdsp::math::atan2_approx(im, re) / w;
    const double error = fractionalLag - (s.dRead - s.dInt);
    comb_lock_coefficients(s, s.dRead - error, capacity);
  }
  // Passive loss only: damping and interpolation may shorten this T60.
  // SAFETY: zero/negative decay means no recirculation, never division by zero.
  s.g = hold ? 1.0 - 1e-12 : (decay > 0 ? dsp_exp(-6.907755278982137 * pass / (rate * decay)) : 0.0);
  return s;
}

inline double comb_lock_read(const CombCore* core, const CombLock& s) {
  double value = 0;
  for (int j = 0; j < 4; ++j)
    value += s.c[j] * comb_read_int(core, s.dInt + j - 1);
  return value;
}

} // namespace soemdsp::comb
