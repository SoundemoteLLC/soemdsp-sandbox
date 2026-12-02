// soemdsp-native-module: basic_shape
// soemdsp-native-label: BasicShape
// soemdsp-native-target: basicShape
// soemdsp-native-kind: oscillator
//
// Naive waves (no AA) — port of basic-shape-worklet-evaluator.js.

#include <soemdsp/soemdsp.hpp>

namespace {

using namespace soemdsp_maths;

static const int kMaxInstances = 128;

struct State {
  double phase;
  double samplePhase; // last render phase (includes Phase knob) for face sync
  double lastReset;
  double simSamples;
  double out;
  double sine;
  double tri;
  double saw;
  double ramp;
  double square;
  double trisaw;
  double centerSquare;
  double syncFraction; // Half-law Reset this sample: where it fell (0..1 of the way from the last sample); -1 none
  bool active;
};

static State gPool[kMaxInstances];

// Center Square: bipolar pulse centered at mid-cycle. Morph = width 0…1;
// edges grow left and right from center (not dual top/bottom steps).
static double center_square_exact(double cycle, double morph) {
  double width = (morph * 0.0 == 0.0) ? morph : 0.5;
  if (width <= 0.0) return -1.0;
  if (width >= 1.0) return 1.0;  // SAFETY: width 1 is the full-high pulse (edge of the Width range; avoids a zero-length low part)
  const double c = wrap01(cycle);
  const double half = width * 0.5;
  return (c >= (0.5 - half) && c < (0.5 + half)) ? 1.0 : -1.0;
}

static double trisaw(double cycle, double warp) {
  double w = (warp * 0.0 == 0.0) ? warp : 0.5;
  if (w < 1.0e-4) w = 1.0e-4;  // SAFETY: div-by-zero (Trisaw warp at 0 or 1)
  if (w > 1.0 - 1.0e-4) w = 1.0 - 1.0e-4;  // SAFETY: div-by-zero (Trisaw warp at 0 or 1)
  if (cycle < w) return 2.0 * (cycle / w) - 1.0;
  return 2.0 * ((1.0 - cycle) / (1.0 - w)) - 1.0;
}

// UI order: 0 Sine, 1 Tri, 2 Saw, 3 Ramp, 4 Trisaw, 5 Square, 6 CenterSquare
static double select_wave(
  double sine, double tri, double saw, double square, double ramp,
  double trisawV, double centerSq, int waveform
) {
  if (waveform == 1) return tri;
  if (waveform == 2) return saw;
  if (waveform == 3) return ramp;
  if (waveform == 4) return trisawV;
  if (waveform == 5) return square;
  if (waveform == 6) return centerSq;
  return sine;
}

static inline double apply_polarity(double x, int unipolar) {
  return unipolar ? (x + 1.0) * 0.5 : x;
}

}  // namespace

extern "C" int soemdsp_basic_shape_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      State& s = gPool[i];
      s.phase = 0.0;
      s.samplePhase = 0.0;
      s.lastReset = 0.0;
      s.simSamples = 0.0;
      s.out = 0.0;
      s.sine = 0.0;
      s.tri = 0.0;
      s.saw = 0.0;
      s.ramp = 0.0;
      s.square = 0.0;
      s.trisaw = 0.0;
      s.centerSquare = 0.0;
      s.syncFraction = -1.0;
      s.active = true;
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_basic_shape_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  gPool[handle - 1].active = false;
}

extern "C" double soemdsp_basic_shape_sample(
  int handle,
  double frequencyHz,
  double sampleRate,
  double waveform,
  double motion,
  double phaseOffset,
  double morph,
  double amplitude,
  double polarity,
  double increment,
  double reset
) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  State& s = gPool[handle - 1];

  const double sr = sampleRate < 1.0 ? 44100.0 : sampleRate;
  double freq = safe(frequencyHz);
  const double phaseOff = safe(phaseOffset);
  double pulse = safe(morph);
  if (!(pulse * 0.0 == 0.0)) pulse = 0.5;
  const double amp = (amplitude * 0.0 == 0.0) ? amplitude : 1.0;
  const double incIn = safe(increment);
  const double rv = safe(reset);
  const int uni = ((int)(safe(polarity) + (safe(polarity) >= 0.0 ? 0.5 : -0.5)) >= 1) ? 1 : 0;

  int waveI = (int)(safe(waveform) + (safe(waveform) >= 0.0 ? 0.5 : -0.5));
  if (waveI < 0) waveI = 0;  // SAFETY: waveform index
  if (waveI > 6) waveI = 6;  // SAFETY: waveform index
  int motionI = (int)(safe(motion) + (safe(motion) >= 0.0 ? 0.5 : -0.5));
  if (motionI < 0) motionI = 0;  // SAFETY: motion index
  if (motionI > 3) motionI = 3;  // SAFETY: motion index

  const bool clockWise = (motionI == 0 || motionI == 2);
  const bool useSimTime = motionI >= 2;
  const double dir = clockWise ? -1.0 : 1.0;
  const double phaseIncrement = useSimTime
    ? 0.0
    : (dir * freq / sr) + incIn;

  const bool resetEdge = dynamic_trigger_hit(rv, &s.lastReset);
  s.lastReset = rv;
  s.syncFraction = -1.0;
  if (resetEdge && dynamic_trigger_half_law() && !useSimTime) {
    // Half law (docs/SURGE_SYNC_COMPARISON.md): a full reset at the crossing's sub-sample position, so
    // (1 - fraction) of an increment has already run. graph_engine band-limits the jump (sync lookahead).
    const double frac = dynamic_trigger_fraction();
    s.phase = wrap01((1.0 - frac) * phaseIncrement);
    s.syncFraction = frac;
  } else if (resetEdge) {
    // Reset trigger: height h moves the phase |h| of the way to 0 (h < 0 the
    // long way; |h| = 1 hard reset).
    s.phase = soemdsp::math::partial_reset_phase(s.phase, 0.0, soemdsp::math::dynamic_trigger_height(rv));
  }

  double samplePhase;
  if (useSimTime) {
    samplePhase = dir * ((freq / sr) + incIn) * s.simSamples + phaseOff;
  } else {
    samplePhase = s.phase + phaseOff;
  }
  samplePhase = wrap01(samplePhase);
  s.samplePhase = samplePhase;

  const double cycle = samplePhase;
  const double sine = dsp_sin(cycle * kPi * 2.0);
  const double tri = 1.0 - 4.0 * dsp_fabs(cycle - 0.5);
  const double saw = 1.0 - cycle * 2.0;
  const double ramp = cycle * 2.0 - 1.0;
  double width = pulse;
  const double square = cycle < width ? 1.0 : -1.0;
  const double trisawV = trisaw(cycle, width);
  const double centerSq = center_square_exact(cycle, width);

  const double selected = apply_polarity(
    select_wave(sine, tri, saw, square, ramp, trisawV, centerSq, waveI) * amp,
    uni
  );

  s.sine = apply_polarity(sine * amp, uni);
  s.tri = apply_polarity(tri * amp, uni);
  s.saw = apply_polarity(saw * amp, uni);
  s.ramp = apply_polarity(ramp * amp, uni);
  s.square = apply_polarity(square * amp, uni);
  s.trisaw = apply_polarity(trisawV * amp, uni);
  s.centerSquare = apply_polarity(centerSq * amp, uni);
  s.out = selected;

  double nextPhase = s.phase + phaseIncrement;
  nextPhase = wrap01(nextPhase);
  s.phase = nextPhase;
  s.simSamples += 1.0;

  return selected;
}

extern "C" double soemdsp_basic_shape_out(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].out;
}
extern "C" double soemdsp_basic_shape_sine(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].sine;
}
extern "C" double soemdsp_basic_shape_tri(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].tri;
}
extern "C" double soemdsp_basic_shape_saw(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].saw;
}
extern "C" double soemdsp_basic_shape_ramp(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].ramp;
}
extern "C" double soemdsp_basic_shape_square(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].square;
}
extern "C" double soemdsp_basic_shape_trisaw(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].trisaw;
}
extern "C" double soemdsp_basic_shape_center_square(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].centerSquare;
}

extern "C" double soemdsp_basic_shape_phase(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].samplePhase;
}

extern "C" double soemdsp_basic_shape_sync_fraction(int handle) {
  if (handle < 1 || handle > kMaxInstances) return -1.0;
  return gPool[handle - 1].syncFraction;
}

extern "C" int soemdsp_basic_shape_version() {
  return 4; // 4: Half-law Reset at the sub-sample crossing (soemdsp_basic_shape_sync_fraction). 3: publish samplePhase for face playhead sync
}
