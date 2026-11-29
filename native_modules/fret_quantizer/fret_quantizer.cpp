// soemdsp-native-module: fret_quantizer
// soemdsp-native-label: Fret Quantizer
// soemdsp-native-target: fretQuantizer
// soemdsp-native-kind: pitch

#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/scalar_helpers.h>
#include <soemdsp/math/analog_filter_trig.h>

namespace {
constexpr int kMaxInstances = 128;
struct State {
  bool active = false;
  bool hasTarget = false;
  int lastTarget = 0;
  bool hasOutput = false;
  bool transitionUp = true;
  bool hasPitch = false;
  double lastPitch = 0.0;
  double lastOutput = 0.0;
  double lastFret01 = 0.0;
  double lastFretBipolar = 0.0;
  double directionStart01 = 0.0;
  double directionStartBipolar = 0.0;
  double directionFade = 0.0;
  double bend = 0.0;
  double bendSign = 1.0;
};
State pool[kMaxInstances];

double minimum(double a, double b) { return a < b ? a : b; }
double maximum(double a, double b) { return a > b ? a : b; }
double dsp_tanh(double x) {
  if (x >= 20.0) return 1.0;
  if (x <= -20.0) return -1.0;
  const double e = soemdsp_maths::dsp_exp(-2.0 * (x < 0.0 ? -x : x));
  const double y = (1.0 - e) / (1.0 + e);
  return x < 0.0 ? -y : y;
}

void bounds(double pitch, int mask, int& lo, int& hi) {
  lo = static_cast<int>(soemdsp::math::dsp_floor(pitch)) - 12;
  hi = static_cast<int>(soemdsp::math::dsp_ceil(pitch)) + 12;
  int lower = lo, upper = hi;
  bool haveLower = false, haveUpper = false;
  for (int n = lo; n <= hi; ++n) {
    if (!(mask & (1 << ((n % 12 + 12) % 12)))) continue;
    if (n <= pitch && (!haveLower || n > lower)) { lower = n; haveLower = true; }
    if (n >= pitch && (!haveUpper || n < upper)) { upper = n; haveUpper = true; }
  }
  if (!haveLower && haveUpper) { lower = upper - 12; haveLower = true; }
  if (!haveUpper && haveLower) { upper = lower + 12; haveUpper = true; }
  if (haveLower && haveUpper) { lo = lower; hi = upper; }
}

double fretted(double pitch, int mask, double stick) {
  if (!mask) return pitch;
  int lower = 0, upper = 0;
  bounds(pitch, mask, lower, upper);
  if (lower == upper) return pitch;
  const double gap = upper - lower;
  const double t = (pitch - lower) / gap;
  if (stick <= 0.0) return pitch;
  if (stick >= 1.0) return t < 0.5 ? lower : upper;
  const double amount = stick;
  const double k = 10.0 * amount / (1.0 - amount);
  const double norm = dsp_tanh(k);
  double shaped = 0.5 + 0.5 * dsp_tanh(k * (2.0 * t - 1.0)) / norm;
  return lower + gap * shaped;
}

double nearestFret(double pitch, int mask) {
  if (!mask) return pitch + (pitch < 0.0 ? -0.5 : 0.5);
  int lo, hi;
  bounds(pitch, mask, lo, hi);
  return pitch - lo <= hi - pitch ? lo : hi;
}
} // namespace

extern "C" int soemdsp_fret_quantizer_create() {
  for (int i = 0; i < kMaxInstances; ++i) if (!pool[i].active) { pool[i] = State{}; pool[i].active = true; return i + 1; }
  return 0;
}
extern "C" void soemdsp_fret_quantizer_destroy(int h) { if (h > 0 && h <= kMaxInstances) pool[h - 1].active = false; }
double clamp01(double value) { return maximum(0.0, minimum(1.0, value)); }
double smoothStep(double p) { return p * p * (3.0 - 2.0 * p); }
double shapeOutput(double pitch, int mask, bool upward, double shape, double stick) {
  int lo = 0, hi = 0;
  if (mask) {
    bounds(pitch, mask, lo, hi);
    if (lo == hi) {
      const double probe = pitch + (upward ? -1e-7 : 1e-7);
      bounds(probe, mask, lo, hi);
    }
  } else {
    lo = static_cast<int>(soemdsp::math::dsp_floor(pitch));
    if (upward && pitch == lo) --lo;
    hi = lo + 1;
  }
  if (hi <= lo) hi = lo + 1;
  const double position = clamp01((pitch - lo) / (hi - lo));
  const double progress = upward ? position : 1.0 - position;
  const double hard = smoothStep(progress);
  const double sine = 0.5 - 0.5 * soemdsp_maths::dsp_cos_turns(progress);
  const double shaped = hard + clamp01(shape) * (sine - hard);
  return clamp01(position + clamp01(stick) * (shaped - position));
}
extern "C" double soemdsp_fret_quantizer_sample(int h, double pitch, int mask, double stick, double overshoot, double settleMs, double up01Shape, double down01Shape, double upBipolarShape, double downBipolarShape, double sampleRate, double* fret01, double* fretBipolar) {
  if (h <= 0 || h > kMaxInstances) return pitch;
  State& s = pool[h - 1];
  if (!__builtin_isfinite(pitch)) pitch = 0.0;
  mask &= 0xFFF;
  stick = maximum(0.0, minimum(1.0, stick));
  overshoot = maximum(0.0, minimum(1.0, overshoot));
  up01Shape = clamp01(up01Shape);
  down01Shape = clamp01(down01Shape);
  upBipolarShape = clamp01(upBipolarShape);
  downBipolarShape = clamp01(downBipolarShape);
  const int target = static_cast<int>(nearestFret(pitch, mask));
  const bool directionChanged = s.hasPitch && pitch != s.lastPitch && s.transitionUp != (pitch > s.lastPitch);
  if (s.hasPitch && pitch != s.lastPitch) {
    s.transitionUp = pitch > s.lastPitch;
  }
  if (directionChanged) {
    s.directionStart01 = s.lastFret01;
    s.directionStartBipolar = s.lastFretBipolar;
    s.directionFade = 1.0;
  }
  s.lastPitch = pitch;
  s.hasPitch = true;
  if (!s.hasOutput) {
    s.lastOutput = pitch;
    s.hasOutput = true;
  }
  const double base = fretted(pitch, mask, stick);
  const double raw01 = shapeOutput(pitch, mask, s.transitionUp, s.transitionUp ? up01Shape : down01Shape, stick);
  const double rawBipolar = 2.0 * shapeOutput(pitch, mask, s.transitionUp, s.transitionUp ? upBipolarShape : downBipolarShape, stick) - 1.0;
  if (s.directionFade > 0.0) {
    const double fadeSamples = maximum(1.0, (sampleRate > 1.0 ? sampleRate : 44100.0) * 0.005);
    const double amount = 1.0 - s.directionFade;
    if (fret01) *fret01 = s.directionStart01 + amount * (raw01 - s.directionStart01);
    if (fretBipolar) *fretBipolar = s.directionStartBipolar + amount * (rawBipolar - s.directionStartBipolar);
    s.directionFade = maximum(0.0, s.directionFade - 1.0 / fadeSamples);
  } else {
    if (fret01) *fret01 = raw01;
    if (fretBipolar) *fretBipolar = rawBipolar;
  }
  s.lastFret01 = fret01 ? *fret01 : raw01;
  s.lastFretBipolar = fretBipolar ? *fretBipolar : rawBipolar;
  if (!mask) {
    s.lastOutput = base;
    return base;
  }
  if (stick > 0.0 && s.hasTarget && target != s.lastTarget && overshoot > 0.0) {
    int a, b; bounds(pitch, mask, a, b);
    const double span = b - a > 1 ? b - a : 1;
    s.bend = span * 0.2 * overshoot;
    s.bendSign = target > s.lastTarget ? 1.0 : -1.0;
  }
  s.lastTarget = target;
  s.hasTarget = true;
  const double sr = sampleRate > 1.0 ? sampleRate : 44100.0;
  const double tau = maximum(0.001, settleMs) * 0.001;
  s.bend *= soemdsp_maths::dsp_exp(-1.0 / (sr * tau));
  const double out = base + s.bendSign * s.bend;
  s.lastOutput = out;
  return out;
}
extern "C" int soemdsp_fret_quantizer_version() { return 3; }
