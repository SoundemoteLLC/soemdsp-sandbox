// soemdsp-native-module: fret_quantizer
// soemdsp-native-label: Fret Quantizer
// soemdsp-native-target: fretQuantizer
// soemdsp-native-kind: pitch

#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/scalar_helpers.h>

namespace {
constexpr int kMaxInstances = 128;
struct State {
  bool active = false;
  bool hasTarget = false;
  int lastTarget = 0;
  bool hasOutput = false;
  bool transitionUp = true;
  double lastOutput = 0.0;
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

double fretted(double pitch, int mask, double stick, double feel, bool upward, int& lower, int& upper) {
  if (!mask) { lower = upper = static_cast<int>(pitch + (pitch < 0.0 ? -0.5 : 0.5)); return pitch; }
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
  if (feel != 0.0) {
    // Shape travel toward the selected fret, then map progress back onto pitch.
    // Zero bypasses the easing entirely and preserves the original Stick curve.
    const double magnitude = feel < 0.0 ? -feel : feel;
    double progress = upward ? shaped : 1.0 - shaped;
    const double eased = feel < 0.0
      ? progress * progress * (3.0 - 2.0 * progress) // Smooth: ease into the target.
      : 1.0 - (1.0 - progress) * (1.0 - progress) * (1.0 - progress); // Plucky: arrive quickly, settle softly.
    progress += magnitude * (eased - progress);
    shaped = upward ? progress : 1.0 - progress;
  }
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
extern "C" double soemdsp_fret_quantizer_sample(int h, double pitch, int mask, double stick, double overshoot, double settleMs, double upFeel, double downFeel, double sampleRate, double* distance, double* offset) {
  if (h <= 0 || h > kMaxInstances) return pitch;
  State& s = pool[h - 1];
  if (!__builtin_isfinite(pitch)) pitch = 0.0;
  mask &= 0xFFF;
  stick = maximum(0.0, minimum(1.0, stick));
  overshoot = maximum(0.0, minimum(1.0, overshoot));
  upFeel = maximum(-1.0, minimum(1.0, upFeel));
  downFeel = maximum(-1.0, minimum(1.0, downFeel));
  const int target = static_cast<int>(nearestFret(pitch, mask));
  const bool hadTarget = s.hasTarget;
  if (stick > 0.0 && s.hasTarget && target != s.lastTarget) {
    s.transitionUp = target > s.lastOutput;
  }
  if (!s.hasOutput) {
    s.lastOutput = pitch;
    s.hasOutput = true;
  }
  int lo = 0, hi = 0;
  const double feel = hadTarget ? (s.transitionUp ? upFeel : downFeel) : 0.0;
  const double base = fretted(pitch, mask, stick, feel, s.transitionUp, lo, hi);
  if (!mask) {
    if (distance) *distance = 0.0;
    if (offset) *offset = 0.0;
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
  int dl = 0, du = 0;
  bounds(out, mask, dl, du);
  const double below = maximum(0.0, out - dl);
  const double above = maximum(0.0, du - out);
  const double half = maximum(1e-12, (du - dl) * 0.5);
  if (distance) *distance = minimum(1.0, minimum(below, above) / half);
  if (offset) *offset = maximum(-1.0, minimum(1.0, (out - (below <= above ? dl : du)) / half));
  return out;
}
extern "C" int soemdsp_fret_quantizer_version() { return 2; }
