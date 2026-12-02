// Shared Dark Velvet pulse math: a leaky running-sum boxcar of fractional
// width with gain 1/width. Dark Velvet Reverb uses it for each tap; Hyperpluck
// uses it as Darkness on the mixed bank. Include <soemdsp/soemdsp.hpp> first
// (soemdsp_maths::dsp_exp). Ranges belong to the parameter definition; a max
// width argument is only the physical delay/buffer cap.
#ifndef SOEMDSP_DARK_VELVET_PULSE_H
#define SOEMDSP_DARK_VELVET_PULSE_H

static const double SOEMDSP_DVN_LEAK = 0.9999;
static const double SOEMDSP_DVN_LN_LEAK = -1.0000500033335824e-4; // ln(LEAK)

struct SoemdspDvnPulseCoeffs {
  int n;
  double f;
  int midOffset;
  int endOffset;
  double cMid;
  double cEnd;
  double gain;
};

static inline void soemdsp_dvn_pulse_coeffs(double width, double sign, SoemdspDvnPulseCoeffs* out) {
  const int n = (int)width;
  const double f = width - (double)n;
  const double leakN = soemdsp_maths::dsp_exp((double)n * SOEMDSP_DVN_LN_LEAK);
  out->n = n;
  out->f = f;
  out->midOffset = n;
  out->endOffset = f > 0.0 ? n + 1 : n;
  out->gain = sign / width;
  out->cMid = leakN * (1.0 - f);
  out->cEnd = leakN * SOEMDSP_DVN_LEAK * f;
}

static inline double soemdsp_dvn_clean_width(double darkness, double maxWidth) {
  double width = (darkness == darkness) ? darkness : 1.0;
  if (width < 1.0) width = 1.0;
  if (width > maxWidth) width = maxWidth;
  return width;
}

static inline double soemdsp_dvn_width_energy(double w) {
  const int n = (int)w;
  const double f = w - (double)n;
  return ((double)n + f * f) / (w * w);
}

static inline double soemdsp_dvn_integrate(double integral, double x) {
  return integral * SOEMDSP_DVN_LEAK + x;
}

static inline double soemdsp_dvn_apply(
  double i0, double iMid, double iEnd, const SoemdspDvnPulseCoeffs& c
) {
  return (i0 - c.cMid * iMid - c.cEnd * iEnd) * c.gain;
}

#endif
