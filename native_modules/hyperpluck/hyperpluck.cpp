// soemdsp-native-module: hyperpluck
// soemdsp-native-label: Hyperpluck
// soemdsp-native-target: hyperpluck
// soemdsp-native-kind: oscillator
// soemdsp-native-lib: https://github.com/elanhickler/soemdsp/blob/main/include/soemdsp/oscillator/PolyBLEP.hpp
//
// PolyBLEP unison bank. Detune is Hz offset (ƒ + Δf), not cents. Algorithm
// layouts map into ±Detune/2 Hz. Circular phase layout (Linear / Exponential /
// Random) scaled by Phase Multiply. Reset (dynamic trigger) zeros every phasor
// and restarts Random from the module Seed (seed_mix; no slot index). Hidden
// Phase: Free (default, current) keeps that layout after a hit; Reset puts every
// voice at the same playback phase on each hit, then they free-run again.
// Fractional voices like Hypersaw. Hard voice cap 128; UI <=32.

#include <soemdsp/soemdsp.hpp>
#include "../shared/dark_velvet_pulse.h"
#include <soemdsp/oscillator/dsf_sawmorph.h>

namespace {

using namespace soemdsp_maths;

constexpr int kMaxInstances = 128;
constexpr int kMaxVoices = 128;
constexpr int kMaxBlockFrames = 2048;
// Physical cap for the running-sum history. The Darkness parameter
// definition (min/max/hardMax) is the source of ranges; this only
// sizes the buffer (hardMax 1024 + 2 for a fractional end).
constexpr int kDarknessMaxWidth = 1024;
constexpr int kDarknessHist = kDarknessMaxWidth + 2;
// Physical cap for cascaded same-width boxcars. The Darkness Stages
// parameter definition (min/max) is the source of the 1-6 range; this
// only sizes the histories. Default 3 matches the previous fixed cascade.
// Each stage is already gain 1/width (DC unity). Width 1 bypasses every stage.
constexpr int kDarknessMaxStages = 6;
constexpr int kDarknessDefaultStages = 3;
// Gaussian window FIR (Window shape). sigma is set so the -6 dB point
// matches a single boxcar of the same Darkness (sinc 0.5 at 0.603 fs/W;
// a Gaussian reaches 0.5 at 0.187 fs/sigma => sigma = 0.3106 W). Taps
// span +/- 4 sigma, DC-normalized, physically capped at 2048. The peak
// sits at the continuous center 4*sigma (not an integer half-length) so
// modulating Darkness does not zipper. Sigma follows the knob with a
// short one-pole (1 ms) so block-rate updates still glide. Stages is
// ignored in Window mode.
constexpr int kWindowMaxTaps = 2048;
constexpr int kShapeFade = 64;
constexpr int kGaussLutN = 4096;
constexpr double kWindowSigmaPerWidth = 0.3106;
constexpr double kWindowSigmaSpan = 4.0;
constexpr double kWindowSigmaTauSec = 0.001;
constexpr int kDarknessShapeBoxcar = 0;
constexpr int kDarknessShapeWindow = 1;
constexpr int kWaveformTrisaw = 0;
constexpr int kWaveformSaw = 1;
constexpr int kWaveformRamp = 2;
constexpr int kWaveformCenterPulse = 3;
constexpr int kWaveformPulse = 4;
constexpr int kWaveformSquare = 5;
constexpr int kWaveformSawmorph = 6;
constexpr int kWaveformMax = 6;
constexpr double kMorphCenter = 0.5;
constexpr int kPhaseAlgoLinear = 0;
constexpr int kPhaseAlgoExponential = 1;
constexpr int kPhaseAlgoRandom = 2;
constexpr int kPhaseAlgoCount = 3;
constexpr double kPhaseExpK = 3.0;

double floorD(double value) {
  return __builtin_floor(value);
}

double sqrtD(double value) {
  return __builtin_sqrt(value < 0.0 ? 0.0 : value);
}

double bankMixScale(double ampWeightSum) {
  if (!(ampWeightSum > 0.0)) return 0.0;
  return 1.0 / sqrtD(ampWeightSum);
}

double centsToRatio(double cents) {
  return dsp_exp((cents / 1200.0) * 0.6931471805599453);
}

double incrementAbs(double inc) {
  double dt = inc < 0.0 ? -inc : inc;
  if (!(dt == dt) || dt < 0.0) dt = 0.0;
  if (dt > 0.5) dt = 0.5;
  return dt;
}

double polyBlepTrisaw(double t, double dt, double morph) {
  const double pw = morph_width01(morph);
  const double t1 = wrap01(t + 0.5 * pw);
  const double t2 = wrap01(t + 1.0 - 0.5 * pw);
  double y = t * 2.0;
  if (y >= 2.0 - pw) {
    y = (y - 2.0) / pw;
  } else if (y >= pw) {
    y = 1.0 - (y - pw) / (1.0 - pw);
  } else {
    y /= pw;
  }
  y += dt / (pw - pw * pw) * (poly_blamp(t1, dt) - poly_blamp(t2, dt));
  return y;
}

double polyBlepSaw(double t, double dt) {
  double y = 1.0 - 2.0 * t;
  y += poly_blep(t, dt);
  return y;
}

double polyBlepRamp(double t, double dt) {
  const double t1 = wrap01(t + 0.5);
  double y = t1 * 2.0 - 1.0;
  y -= poly_blep(t1, dt);
  return y;
}

double polyBlepPulse(double t, double dt, double morph) {
  const double pw = morph_width01(morph);
  const double t1 = wrap01(t + 1.0 - pw);
  double y = -2.0 * pw;
  if (t < pw) y += 2.0;
  y += poly_blep(t, dt) - poly_blep(t1, dt);
  return y;
}

double polyBlepCenterPulse(double t, double dt, double morph) {
  double w = (!is_nan(morph)) ? morph : 0.5;
  if (w < 0.0) w = 0.0;
  if (w > 1.0) w = 1.0;
  if (w <= 0.0) return -1.0;
  if (w >= 1.0) return 1.0;
  const double shift = 0.5 * (1.0 - w);
  const double t0 = wrap01(t - shift);
  const double t1 = wrap01(t0 + 1.0 - w);
  double y = (t0 < w) ? 1.0 : -1.0;
  y += poly_blep(t0, dt) - poly_blep(t1, dt);
  return y;
}

double polyBlepSquare(double t, double dt) {
  double y = t < 0.5 ? 1.0 : -1.0;
  y += poly_blep(t, dt);
  y -= poly_blep(wrap01(t + 0.5), dt);
  return y;
}

double hyperpluckWaveSample(
  int waveform,
  double phase,
  double inc,
  double frequencyHz,
  double sampleRate,
  double morph,
  double& sawmorphAccumulator
) {
  const double dt = incrementAbs(inc);
  const double t = wrap01(phase);
  double m = morph;
  if (!(m == m)) m = kMorphCenter;
  if (m < 0.0) m = 0.0;
  if (m > 1.0) m = 1.0;
  switch (waveform) {
    case kWaveformTrisaw: return polyBlepTrisaw(t, dt, m);
    case kWaveformSaw: return polyBlepSaw(t, dt);
    case kWaveformRamp: return polyBlepRamp(t, dt);
    case kWaveformCenterPulse: return polyBlepCenterPulse(t, dt, m);
    case kWaveformPulse: return polyBlepPulse(t, dt, m);
    // 0.5 stays the dedicated square. Away from center it becomes a pulse.
    case kWaveformSquare:
      return (m > 0.499 && m < 0.501) ? polyBlepSquare(t, dt) : polyBlepPulse(t, dt, m);
    case kWaveformSawmorph:
      return soemdsp::oscillator::dsf_sawmorph_sample(
        sawmorphAccumulator, t, inc, frequencyHz, sampleRate, m
      );
    default: return polyBlepSaw(t, dt);
  }
}

constexpr int kDetuneAlgoCount = 7;
constexpr int kAlgoLinear = 0;
constexpr int kAlgoChordal = 1;
constexpr int kAlgoEmotional = 2;
constexpr int kAlgoRealistic = 3;
constexpr int kAlgoClassic = 4;
constexpr int kAlgoUniform = 5;
constexpr int kAlgoExponential = 6;
constexpr int kPrimeCount = kMaxVoices + 2;

double gPrimes[kPrimeCount];
bool gPrimesReady = false;

double dspPowPos(double base, double exp) {
  if (!(base > 0.0)) return 0.0;
  return dsp_exp(exp * dsp_ln(base));
}

double ratioToCents(double ratio) {
  if (!(ratio > 0.0)) return 0.0;
  return 1200.0 * (dsp_ln(ratio) / 0.6931471805599453);
}

void sortAscending(double* a, int n) {
  for (int i = 1; i < n; i++) {
    const double key = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j -= 1;
    }
    a[j + 1] = key;
  }
}

void transformRangeInPlace(double* a, int n, double targetMin, double targetMax) {
  if (n <= 0) return;
  if (n == 1) {
    a[0] = 0.5 * (targetMin + targetMax);
    return;
  }
  double curMin = a[0];
  double curMax = a[0];
  for (int i = 1; i < n; i++) {
    if (a[i] < curMin) curMin = a[i];
    if (a[i] > curMax) curMax = a[i];
  }
  const double denom = curMax - curMin;
  if (!(denom > 0.0) && !(denom < 0.0)) {
    const double mid = 0.5 * (targetMin + targetMax);
    for (int i = 0; i < n; i++) a[i] = mid;
    return;
  }
  const double aa = (targetMin - targetMax) / (curMin - curMax);
  const double bb = (curMax * targetMin - curMin * targetMax) / (curMax - curMin);
  for (int i = 0; i < n; i++) a[i] = aa * a[i] + bb;
}

void ensurePrimes() {
  if (gPrimesReady) return;
  constexpr int kSieveLimit = 2048;
  bool isComposite[kSieveLimit + 1];
  for (int i = 0; i <= kSieveLimit; i++) isComposite[i] = false;
  isComposite[0] = true;
  isComposite[1] = true;
  for (int p = 2; p * p <= kSieveLimit; p++) {
    if (isComposite[p]) continue;
    for (int m = p * p; m <= kSieveLimit; m += p) isComposite[m] = true;
  }
  int written = 0;
  for (int n = 2; n <= kSieveLimit && written < kPrimeCount; n++) {
    if (!isComposite[n]) {
      gPrimes[written] = static_cast<double>(n);
      written += 1;
    }
  }
  while (written < kPrimeCount) {
    gPrimes[written] = static_cast<double>(2 + written);
    written += 1;
  }
  gPrimesReady = true;
}

void fillRawRatiosForN(double* out, int n, int supersawAlgo) {
  ensurePrimes();
  double p1 = 1.0;
  int kind = 0;
  if (supersawAlgo == 0) { kind = 0; p1 = 1.0; }
  else if (supersawAlgo == 1) { kind = 0; p1 = 1.0e-8; }
  else if (supersawAlgo == 2) { kind = 1; p1 = 1.0e-8; }
  else if (supersawAlgo == 3) { kind = 1; p1 = 1.0; }
  else if (supersawAlgo == 4) { kind = 2; p1 = 0.0; }
  else { kind = 2; p1 = 1.0; }

  if (kind == 0) {
    for (int i = 0; i < n; i++) out[i] = dspPowPos(gPrimes[i], p1);
  } else if (kind == 1) {
    for (int i = 0; i < n; i++) {
      out[i] = dspPowPos(gPrimes[i + 1], p1) - dspPowPos(gPrimes[i], p1);
    }
    sortAscending(out, n);
  } else {
    for (int i = 0; i < n; i++) {
      const double t = (n <= 1) ? 0.0 : static_cast<double>(i) / static_cast<double>(n - 1);
      const double linVal = 1.0 + t;
      const double expVal = dsp_exp(linVal) / dsp_exp(2.0);
      out[i] = (1.0 - p1) * linVal + p1 * expVal;
    }
  }
}

void fillVoiceCents(
  double* centsOut,
  int voiceCount,
  int algorithm,
  double spreadCents
) {
  if (voiceCount <= 1) {
    centsOut[0] = 0.0;
    return;
  }
  int algo = algorithm;
  if (algo < 0) algo = 0;
  if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;

  const double half = 0.5 * maxd(0.0, spreadCents);

  if (algo == kAlgoUniform) {
    for (int i = 0; i < voiceCount; i++) {
      const double t = static_cast<double>(i) / static_cast<double>(voiceCount - 1);
      centsOut[i] = (t - 0.5) * (2.0 * half);
    }
    return;
  }

  int supersawAlgo = 4;
  if (algo == kAlgoClassic) supersawAlgo = 0;
  else if (algo == kAlgoRealistic) supersawAlgo = 1;
  else if (algo == kAlgoEmotional) supersawAlgo = 2;
  else if (algo == kAlgoChordal) supersawAlgo = 3;
  else if (algo == kAlgoLinear) supersawAlgo = 4;
  else if (algo == kAlgoExponential) supersawAlgo = 5;

  double ratios[kMaxVoices];
  fillRawRatiosForN(ratios, voiceCount, supersawAlgo);

  const double minRatio = centsToRatio(-half);
  const double maxRatio = centsToRatio(half);
  transformRangeInPlace(ratios, voiceCount, minRatio, maxRatio);

  for (int i = 0; i < voiceCount; i++) {
    double r = ratios[i];
    if (!(r > 1.0e-12)) r = 1.0e-12;
    centsOut[i] = ratioToCents(r);
  }

  if (algo == kAlgoRealistic || algo == kAlgoEmotional) {
    double sorted[kMaxVoices];
    for (int i = 0; i < voiceCount; i++) sorted[i] = centsOut[i];
    sortAscending(sorted, voiceCount);
    const double median = (voiceCount & 1)
      ? sorted[voiceCount / 2]
      : 0.5 * (sorted[voiceCount / 2 - 1] + sorted[voiceCount / 2]);
    for (int i = 0; i < voiceCount; i++) centsOut[i] -= median;

    double lo = centsOut[0];
    double hi = centsOut[0];
    for (int i = 1; i < voiceCount; i++) {
      if (centsOut[i] < lo) lo = centsOut[i];
      if (centsOut[i] > hi) hi = centsOut[i];
    }
    const double scaleNeg = (lo < -1.0e-12) ? (half / (-lo)) : 1.0;
    const double scalePos = (hi > 1.0e-12) ? (half / hi) : 1.0;
    for (int i = 0; i < voiceCount; i++) {
      if (centsOut[i] < 0.0) centsOut[i] *= scaleNeg;
      else centsOut[i] *= scalePos;
    }
  }
}

void fillPhaseLayout(double* out, int n, int algo, unsigned int& rng) {
  if (n <= 1) {
    out[0] = 0.0;
    return;
  }
  if (algo == kPhaseAlgoRandom) {
    const double scale = 1.0 / 4294967296.0;
    for (int i = 0; i < n; i++) {
      out[i] = static_cast<double>(xorshift32(rng)) * scale;
    }
    return;
  }
  if (algo == kPhaseAlgoExponential) {
    const double denom = dsp_exp(kPhaseExpK) - 1.0;
    const double cap = static_cast<double>(n - 1) / static_cast<double>(n);
    for (int i = 0; i < n; i++) {
      const double u = static_cast<double>(i) / static_cast<double>(n);
      out[i] = ((dsp_exp(kPhaseExpK * u) - 1.0) / denom) * cap;
    }
    return;
  }
  for (int i = 0; i < n; i++) {
    out[i] = static_cast<double>(i) / static_cast<double>(n);
  }
}

void resolveVoices(double voicesExact, int* voiceCount, double* lastFrac) {
  double exact = voicesExact;
  if (!(exact == exact) || exact < 1.0) exact = 1.0;
  if (exact > static_cast<double>(kMaxVoices)) exact = static_cast<double>(kMaxVoices);
  const double fullF = floorD(exact + 1e-9);
  int full = static_cast<int>(fullF);
  double frac = exact - fullF;
  if (frac > 1e-9) {
    *voiceCount = full + 1;
    *lastFrac = frac;
  } else {
    *voiceCount = full < 1 ? 1 : full;
    *lastFrac = 0.0;
  }
  if (*voiceCount > kMaxVoices) {
    *voiceCount = kMaxVoices;
    *lastFrac = 0.0;
  }
}

struct VoiceState {
  double phase;
  double hzOffset;
  double phaseLayout;
  double sawmorphAccumulator;
};

struct DarknessChan {
  double integral;
  int write;
  double hist[kDarknessHist];
};

void resetDarknessChan(DarknessChan& c) {
  c.integral = 0.0;
  c.write = 0;
  for (int i = 0; i < kDarknessHist; i++) c.hist[i] = 0.0;
}

int clampDarknessStages(double stages) {
  if (!(stages == stages)) return kDarknessDefaultStages;
  int n = (int)(stages + (stages >= 0.0 ? 0.5 : -0.5));
  if (n < 1) n = 1;
  if (n > kDarknessMaxStages) n = kDarknessMaxStages;
  return n;
}

// Width 1 is an exact no-op so existing patches stay bit-identical,
// regardless of stage count. All 6 stage histories always run in series
// so changing Stages does not click (later stages stay warm); the audible
// output is taken after stageCount stages.
double applyDarkness(DarknessChan* stages, double x, double darkness, int stageCount) {
  const double w = soemdsp_dvn_clean_width(darkness, (double)kDarknessMaxWidth);
  const bool bypass = !(w > 1.0);
  SoemdspDvnPulseCoeffs coeff;
  if (!bypass) soemdsp_dvn_pulse_coeffs(w, 1.0, &coeff);
  double y = x;
  double audible = x;
  for (int s = 0; s < kDarknessMaxStages; s++) {
    DarknessChan& c = stages[s];
    c.integral = soemdsp_dvn_integrate(c.integral, y);
    c.write += 1;
    if (c.write >= kDarknessHist) c.write = 0;
    c.hist[c.write] = c.integral;
    if (bypass) continue;
    int mid = c.write - coeff.midOffset;
    int end = c.write - coeff.endOffset;
    if (mid < 0) mid += kDarknessHist;
    if (end < 0) end += kDarknessHist;
    y = soemdsp_dvn_apply(c.hist[c.write], c.hist[mid], c.hist[end], coeff);
    if (s + 1 == stageCount) audible = y;
  }
  return bypass ? x : audible;
}

int clampDarknessShape(double shape) {
  if (!(shape == shape)) return kDarknessShapeBoxcar;
  int n = (int)(shape + (shape >= 0.0 ? 0.5 : -0.5));
  if (n < kDarknessShapeBoxcar) n = kDarknessShapeBoxcar;
  if (n > kDarknessShapeWindow) n = kDarknessShapeWindow;
  return n;
}

struct WindowFir {
  double delay[kWindowMaxTaps];
  int write;
};

void resetWindowFir(WindowFir& f) {
  f.write = 0;
  for (int i = 0; i < kWindowMaxTaps; i++) f.delay[i] = 0.0;
}

void pushWindowFir(WindowFir& f, double x) {
  f.write += 1;
  if (f.write >= kWindowMaxTaps) f.write = 0;
  f.delay[f.write] = x;
}

double convolveWindowFir(const WindowFir& f, const double* taps, int length) {
  double y = 0.0;
  int idx = f.write;
  for (int i = 0; i < length; i++) {
    y += f.delay[idx] * taps[i];
    idx -= 1;
    if (idx < 0) idx += kWindowMaxTaps;
  }
  return y;
}

double darknessKindSample(int kind, double dry, double box, double win) {
  if (kind == 2) return win;
  if (kind == 1) return box;
  return dry;
}

double playbackPhase(const VoiceState& v, double multiply) {
  return wrap01(v.phase + v.phaseLayout * multiply);
}

// Face X: phase vs voice 0, unison at 0.5 so detune walks left/right.
double relativePhaseFaceX(const VoiceState& v, double refPhase, double multiply) {
  return wrap01(playbackPhase(v, multiply) - refPhase + 0.5);
}

double alternatingPan(int index, int voiceCount) {
  if (voiceCount <= 1) return 0.0;
  return ((index & 1) == 0) ? -1.0 : 1.0;
}

struct HyperpluckState {
  bool active;
  VoiceState voices[kMaxVoices];
  double outLeft;
  double outRight;
  double outMono;
  double blockOutLeft[kMaxBlockFrames];
  double blockOutRight[kMaxBlockFrames];
  double blockOutMono[kMaxBlockFrames];
  int publishCount;
  double publishX[kMaxVoices * 2];
  double publishPan[kMaxVoices * 2];
  double publishAmp[kMaxVoices * 2];
  double lastReset;
  int layoutAlgo;
  int layoutCount;
  unsigned int rng;
  unsigned int seed;  // module Seed (seed_param_u32)
  DarknessChan darkL[kDarknessMaxStages];
  DarknessChan darkR[kDarknessMaxStages];
  WindowFir winL;
  WindowFir winR;
  double winTaps[kWindowMaxTaps];
  int winLength;
  double winSigma;
  double winLastSigma;
  int darkKind;
  int darkKindFrom;
  int shapeFade;
};

static HyperpluckState gPool[kMaxInstances];

// Fixed seed components (never reorder; append new parts at the end).
enum : unsigned int {
  kSeedPhaseLayout = 1u,  // Random phase layout stream
};

// Restart the Random layout stream from Seed and force a fresh layout.
// Create, Reset and Seed change all land here (same Seed -> same layout).
void restartFromSeed(HyperpluckState& s) {
  s.rng = seed_to_rng_state(seed_mix(s.seed, kSeedPhaseLayout));
  s.layoutAlgo = -1;
  s.layoutCount = 0;
}

void resetPhases(HyperpluckState& s) {
  for (int v = 0; v < kMaxVoices; v++) {
    s.voices[v].phase = 0.0;
    s.voices[v].sawmorphAccumulator = 0.0;
  }
  for (int st = 0; st < kDarknessMaxStages; st++) {
    resetDarknessChan(s.darkL[st]);
    resetDarknessChan(s.darkR[st]);
  }
  resetWindowFir(s.winL);
  resetWindowFir(s.winR);
  s.winLength = 0;
  s.winSigma = 0.0;
  s.winLastSigma = -1.0;
  s.darkKind = -1;
  s.darkKindFrom = -1;
  s.shapeFade = 0;
}

void publishVoicesMono(HyperpluckState& s, int voiceCount, double lastFrac, double multiply) {
  const double ref = playbackPhase(s.voices[0], multiply);
  int n = 0;
  for (int i = 0; i < voiceCount && n < kMaxVoices * 2; i++) {
    s.publishX[n] = relativePhaseFaceX(s.voices[i], ref, multiply);
    s.publishPan[n] = 0.0;
    s.publishAmp[n] = (lastFrac > 0.0 && i == voiceCount - 1) ? lastFrac : 1.0;
    n += 1;
  }
  s.publishCount = n;
}

void publishVoicesDual(HyperpluckState& s, int voiceCount, double lastFrac, double multiply) {
  const double ref = playbackPhase(s.voices[0], multiply);
  int n = 0;
  for (int i = 0; i < voiceCount && n + 1 < kMaxVoices * 2; i++) {
    const double amp = (lastFrac > 0.0 && i == voiceCount - 1) ? lastFrac : 1.0;
    const double x = relativePhaseFaceX(s.voices[i], ref, multiply);
    s.publishX[n] = x;
    s.publishPan[n] = -1.0;
    s.publishAmp[n] = amp;
    n += 1;
    s.publishX[n] = x;
    s.publishPan[n] = 1.0;
    s.publishAmp[n] = amp;
    n += 1;
  }
  s.publishCount = n;
}

void publishVoicesAlternating(HyperpluckState& s, int voiceCount, double lastFrac, double multiply) {
  const double ref = playbackPhase(s.voices[0], multiply);
  int n = 0;
  for (int i = 0; i < voiceCount && n < kMaxVoices * 2; i++) {
    s.publishX[n] = relativePhaseFaceX(s.voices[i], ref, multiply);
    s.publishPan[n] = alternatingPan(i, voiceCount);
    s.publishAmp[n] = (lastFrac > 0.0 && i == voiceCount - 1) ? lastFrac : 1.0;
    n += 1;
  }
  s.publishCount = n;
}

}  // namespace

extern "C" int soemdsp_hyperpluck_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      gPool[i] = HyperpluckState{};
      gPool[i].active = true;
      resetPhases(gPool[i]);
      gPool[i].publishCount = 0;
      gPool[i].lastReset = 0.0;
      // Seed 0 until the host's Seed arrives via soemdsp_hyperpluck_set_seed.
      gPool[i].seed = 0u;
      restartFromSeed(gPool[i]);
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_hyperpluck_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  gPool[handle - 1].active = false;
}

extern "C" void soemdsp_hyperpluck_reset(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  resetPhases(gPool[handle - 1]);
  restartFromSeed(gPool[handle - 1]);
}

// Seed change (or first Seed after create): store and restart from it.
extern "C" void soemdsp_hyperpluck_set_seed(int handle, double seed) {
  if (handle < 1 || handle > kMaxInstances) return;
  HyperpluckState& s = gPool[handle - 1];
  s.seed = seed_param_u32(seed);
  restartFromSeed(s);
}

double gGaussLut[kGaussLutN + 1];
bool gGaussLutReady = false;

void ensureGaussLut() {
  if (gGaussLutReady) return;
  for (int i = 0; i <= kGaussLutN; i++) {
    const double u = kWindowSigmaSpan * ((double)i / (double)kGaussLutN);
    gGaussLut[i] = dsp_exp(-0.5 * u * u);
  }
  gGaussLutReady = true;
}

double gaussLut(double absUOverSigma) {
  if (absUOverSigma >= kWindowSigmaSpan) return 0.0;
  const double x = absUOverSigma * ((double)kGaussLutN / kWindowSigmaSpan);
  int i = (int)x;
  if (i >= kGaussLutN) return gGaussLut[kGaussLutN];
  const double f = x - (double)i;
  return gGaussLut[i] + (gGaussLut[i + 1] - gGaussLut[i]) * f;
}

void rebuildWindowTapsFromSigma(HyperpluckState& s, double sigma) {
  ensureGaussLut();
  if (!(sigma > 1.0e-12)) {
    s.winLength = 0;
    s.winLastSigma = sigma;
    return;
  }
  double center = kWindowSigmaSpan * sigma;
  int L = (int)(center + center) + 1;
  if (L < 3) L = 3;
  if (L > kWindowMaxTaps) {
    L = kWindowMaxTaps;
    center = 0.5 * (double)(L - 1);
  }
  const double invSig = 1.0 / sigma;
  double sum = 0.0;
  for (int i = 0; i < L; i++) {
    double u = (double)i - center; if (u < 0.0) u = -u;
    const double tap = gaussLut(u * invSig);
    s.winTaps[i] = tap;
    sum += tap;
  }
  const double inv = (sum > 0.0) ? 1.0 / sum : 1.0;
  for (int i = 0; i < L; i++) s.winTaps[i] *= inv;
  s.winLength = L;
  s.winLastSigma = sigma;
}

extern "C" void soemdsp_hyperpluck_process_block(
  int handle,
  double frequencyHz,
  double sampleRate,
  double detuneHz,
  double voicesExact,
  double level,
  double stereoMode,
  double detuneAlgorithm,
  double waveform,
  double maxVoiceHz,
  double resetGate,
  double phaseAlgorithm,
  double phaseMultiply,
  double morph,
  double darkness,
  double darknessStages,
  double darknessShape,
  int frameCount,
  double phaseMode
) {
  if (handle < 1 || handle > kMaxInstances) return;
  HyperpluckState& s = gPool[handle - 1];

  const double safeSampleRate = sampleRate > 1.0 ? sampleRate : 48000.0;
  const double safeFrequency = (frequencyHz == frequencyHz) ? frequencyHz : 0.0;
  const double spreadHz = maxd(0.0, safe(detuneHz));
  const double safeLevel = safe(level);
  const int darknessStageCount = clampDarknessStages(darknessStages);
  const int darknessShapeId = clampDarknessShape(darknessShape);
  int wave = static_cast<int>(floorD(safe(waveform) + 0.5));
  if (wave < 0) wave = 0;
  if (wave > kWaveformMax) wave = kWaveformMax;
  const double nyquist = 0.5 * safeSampleRate;
  // SAFETY: a non-finite host ceiling uses this sample rate's antialiasing limit.
  double hzCeil = __builtin_isfinite(maxVoiceHz) ? maxVoiceHz : nyquist;
  if (hzCeil > nyquist) hzCeil = nyquist;  // SAFETY: Nyquist
  // SAFETY: a zero ceiling is silence; do not feed zero into cycle-length math.
  if (!(hzCeil > 0.0)) {
    for (int f = 0; f < frameCount && f < kMaxBlockFrames; f++) {
      s.blockOutLeft[f] = s.blockOutRight[f] = s.blockOutMono[f] = 0.0;
    }
    s.outLeft = s.outRight = s.outMono = 0.0;
    return;
  }
  int mode = static_cast<int>(floorD(safe(stereoMode) + 0.5));
  if (mode < 0) mode = 0;
  if (mode > 2) mode = 2;
  int algo = static_cast<int>(floorD(safe(detuneAlgorithm) + 0.5));
  if (algo < 0) algo = 0;
  if (algo >= kDetuneAlgoCount) algo = kDetuneAlgoCount - 1;
  int phaseAlgo = static_cast<int>(floorD(safe(phaseAlgorithm) + 0.5));
  if (phaseAlgo < 0) phaseAlgo = 0;
  if (phaseAlgo >= kPhaseAlgoCount) phaseAlgo = kPhaseAlgoCount - 1;
  double multiply = (phaseMultiply == phaseMultiply) ? phaseMultiply : 0.0;
  const bool phaseResetMode = phaseMode >= 0.5;
  int voiceCount = 1;
  double lastFrac = 0.0;
  resolveVoices(voicesExact, &voiceCount, &lastFrac);

  const double reset = safe(resetGate);
  const bool didReset = dynamic_trigger_hit(reset, &s.lastReset);
  if (didReset) {
    resetPhases(s);
    restartFromSeed(s);
  }
  s.lastReset = reset;
  const double sigmaSlew = 1.0 - dsp_exp(-1.0 / (kWindowSigmaTauSec * safeSampleRate));

  double hzOff[kMaxVoices];
  fillVoiceCents(hzOff, voiceCount, algo, spreadHz);
  for (int i = 0; i < voiceCount; i++) {
    s.voices[i].hzOffset = hzOff[i];
  }

  const bool randomAlgo = (phaseAlgo == kPhaseAlgoRandom);
  const bool needLayout = !randomAlgo
    || didReset
    || s.layoutAlgo != phaseAlgo
    || s.layoutCount != voiceCount;
  if (needLayout) {
    double layout[kMaxVoices];
    if (randomAlgo && s.layoutAlgo == phaseAlgo && s.layoutCount > 0 && !didReset) {
      const int keep = s.layoutCount < voiceCount ? s.layoutCount : voiceCount;
      for (int i = 0; i < keep; i++) layout[i] = s.voices[i].phaseLayout;
      const double scale = 1.0 / 4294967296.0;
      for (int i = keep; i < voiceCount; i++) {
        layout[i] = static_cast<double>(xorshift32(s.rng)) * scale;
      }
    } else {
      fillPhaseLayout(layout, voiceCount, phaseAlgo, s.rng);
    }
    for (int i = 0; i < voiceCount; i++) {
      s.voices[i].phaseLayout = layout[i];
    }
    s.layoutAlgo = phaseAlgo;
    s.layoutCount = voiceCount;
  }
  // Phase = Reset: after a trigger, cancel the layout offsets so every voice
  // starts at the same playback phase (all back in phase). Free (default)
  // leaves phase=0 and the existing layout, which is the previous behavior.
  if (didReset && phaseResetMode) {
    for (int i = 0; i < voiceCount; i++) {
      s.voices[i].phase = wrap01(-s.voices[i].phaseLayout * multiply);
    }
  }
  const int safeFrameCount = frameCount < 1 ? 1 : (frameCount > kMaxBlockFrames ? kMaxBlockFrames : frameCount);
  for (int frame = 0; frame < safeFrameCount; frame += 1) {
    double left = 0.0;
    double right = 0.0;
    double normL = 0.0;
    double normR = 0.0;
    double mix = 0.0;
    double normM = 0.0;
    for (int i = 0; i < voiceCount; i++) {
      VoiceState& v = s.voices[i];
      double hz = safeFrequency + v.hzOffset;
      if (!(hz == hz)) hz = 0.0;
      if (hz > hzCeil) hz = hzCeil;
      if (hz < -hzCeil) hz = -hzCeil;
      double inc = hz / safeSampleRate;
      if (!(inc == inc)) inc = 0.0;
      if (inc > 0.5) inc = 0.5;
      if (inc < -0.5) inc = -0.5;
      const double y = hyperpluckWaveSample(
        wave, v.phase + v.phaseLayout * multiply, inc, hz, safeSampleRate, morph, v.sawmorphAccumulator
      );
      v.phase = wrap01(v.phase + inc);
      double amp = 1.0;
      if (lastFrac > 0.0 && i == voiceCount - 1) amp = lastFrac;
      if (mode == 2) {
        const double pan = alternatingPan(i, voiceCount);
        if (pan < -0.25) {
          left += y * amp;
          normL += amp;
        } else if (pan > 0.25) {
          right += y * amp;
          normR += amp;
        } else {
          left += y * amp * 0.5;
          right += y * amp * 0.5;
          normL += amp * 0.5;
          normR += amp * 0.5;
        }
      } else {
        mix += y * amp;
        normM += amp;
      }
    }
    if (mode != 2) {
      const double scaled = mix * bankMixScale(normM);
      left = scaled;
      right = scaled;
    } else {
      left *= bankMixScale(normL);
      right *= bankMixScale(normR);
    }
    if (!(left * 0.0 == 0.0)) left = 0.0;
    if (!(right * 0.0 == 0.0)) right = 0.0;
    const double dryL = clamp(left, -1.5, 1.5) * safeLevel;
    const double dryR = clamp(right, -1.5, 1.5) * safeLevel;
    const double boxL = applyDarkness(s.darkL, dryL, darkness, darknessStageCount);
    const double boxR = applyDarkness(s.darkR, dryR, darkness, darknessStageCount);
    const double wDark = soemdsp_dvn_clean_width(darkness, (double)kDarknessMaxWidth);
    const bool bypass = !(wDark > 1.0);
    const bool useWindow = (darknessShapeId == kDarknessShapeWindow);
    pushWindowFir(s.winL, dryL);
    pushWindowFir(s.winR, dryR);
    const double targetSigma =
      (useWindow && !bypass) ? kWindowSigmaPerWidth * wDark : 0.0;
    s.winSigma += (targetSigma - s.winSigma) * sigmaSlew;
    if (s.winSigma < 1.0e-12) s.winSigma = 0.0;
    else if ((s.winSigma > targetSigma ? s.winSigma - targetSigma : targetSigma - s.winSigma) < 1.0e-12) s.winSigma = targetSigma;
    if (useWindow && s.winSigma != s.winLastSigma) {
      rebuildWindowTapsFromSigma(s, s.winSigma);
    }
    const int targetKind = bypass ? 0 : (useWindow ? 2 : 1);
    if (s.darkKind < 0) {
      s.darkKind = targetKind;
      s.darkKindFrom = targetKind;
      s.shapeFade = 0;
    } else if (s.darkKind != targetKind) {
      s.darkKindFrom = s.darkKind;
      s.darkKind = targetKind;
      s.shapeFade = kShapeFade;
    }
    const bool needWin =
      (useWindow && s.winLength > 0) ||
      (s.shapeFade > 0 && (s.darkKind == 2 || s.darkKindFrom == 2));
    double winL = dryL;
    double winR = dryR;
    if (needWin && s.winLength > 0) {
      winL = convolveWindowFir(s.winL, s.winTaps, s.winLength);
      winR = convolveWindowFir(s.winR, s.winTaps, s.winLength);
    }
    double outLeft = darknessKindSample(s.darkKind, dryL, boxL, winL);
    double outRight = darknessKindSample(s.darkKind, dryR, boxR, winR);
    if (s.shapeFade > 0) {
      const double a = (double)s.shapeFade / (double)kShapeFade;
      const double fromL = darknessKindSample(s.darkKindFrom, dryL, boxL, winL);
      const double fromR = darknessKindSample(s.darkKindFrom, dryR, boxR, winR);
      outLeft = fromL * a + outLeft * (1.0 - a);
      outRight = fromR * a + outRight * (1.0 - a);
      s.shapeFade -= 1;
    }
    const double outMono = (outLeft + outRight) * 0.5;
    s.blockOutLeft[frame] = outLeft;
    s.blockOutRight[frame] = outRight;
    s.blockOutMono[frame] = outMono;
    s.outLeft = outLeft;
    s.outRight = outRight;
    s.outMono = outMono;
  }
  if (mode == 0) publishVoicesMono(s, voiceCount, lastFrac, multiply);
  else if (mode == 1) publishVoicesDual(s, voiceCount, lastFrac, multiply);
  else publishVoicesAlternating(s, voiceCount, lastFrac, multiply);
}

extern "C" void soemdsp_hyperpluck_sample(
  int handle,
  double frequencyHz,
  double sampleRate,
  double detuneHz,
  double voicesExact,
  double level,
  double stereoMode,
  double detuneAlgorithm,
  double waveform,
  double maxVoiceHz,
  double resetGate
) {
  soemdsp_hyperpluck_process_block(
    handle, frequencyHz, sampleRate, detuneHz, voicesExact, level,
    stereoMode, detuneAlgorithm, waveform, maxVoiceHz, resetGate, 0.0, 0.0, 0.5, 1.0, 3.0, 0.0, 1, 0.0
  );
}

extern "C" int soemdsp_hyperpluck_block_output_left_ptr(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0;
  return reinterpret_cast<int>(gPool[handle - 1].blockOutLeft);
}

extern "C" int soemdsp_hyperpluck_block_output_right_ptr(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0;
  return reinterpret_cast<int>(gPool[handle - 1].blockOutRight);
}

extern "C" int soemdsp_hyperpluck_block_output_mono_ptr(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0;
  return reinterpret_cast<int>(gPool[handle - 1].blockOutMono);
}

extern "C" int soemdsp_hyperpluck_max_block_frames() {
  return kMaxBlockFrames;
}

extern "C" double soemdsp_hyperpluck_left(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].outLeft;
}

extern "C" double soemdsp_hyperpluck_right(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].outRight;
}

extern "C" double soemdsp_hyperpluck_mono(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].outMono;
}

extern "C" int soemdsp_hyperpluck_voice_count(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0;
  return gPool[handle - 1].publishCount;
}

extern "C" double soemdsp_hyperpluck_voice_x(int handle, int index) {
  if (handle < 1 || handle > kMaxInstances) return 0.5;
  const HyperpluckState& s = gPool[handle - 1];
  if (index < 0 || index >= s.publishCount) return 0.5;
  return s.publishX[index];
}

extern "C" double soemdsp_hyperpluck_voice_pan(int handle, int index) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  const HyperpluckState& s = gPool[handle - 1];
  if (index < 0 || index >= s.publishCount) return 0.0;
  return s.publishPan[index];
}

extern "C" double soemdsp_hyperpluck_voice_amp(int handle, int index) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  const HyperpluckState& s = gPool[handle - 1];
  if (index < 0 || index >= s.publishCount) return 0.0;
  return s.publishAmp[index];
}

extern "C" int soemdsp_hyperpluck_version() {
  return 9; // Hidden Phase Free/Reset; Reset trigger symbol is definition-only
}
