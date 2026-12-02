// soemdsp-native-module: sinc
// soemdsp-native-label: Sinc
// soemdsp-native-target: sinc
// soemdsp-native-kind: oscillator
//
// Repeating sinc kernel oscillator. Band-limit mode = Dirichlet kernel with
// harmonic count clamped under Nyquist. Ideal mode = textbook sin(x)/x
// (aliases as an oscillator). (The former JS twin node-graph-stdlib/node-graph-sinc-kernel.js is deleted.)

#include <soemdsp/soemdsp.hpp>

namespace {

using namespace soemdsp_maths;

static const char kMetadataJson[] =
  "{"
    "\"module\":\"sinc\","
    "\"label\":\"Sinc\","
    "\"targetType\":\"sinc\","
    "\"kind\":\"oscillator\","
    "\"outputs\":[\"Out\"],"
    "\"parameters\":["
      "{\"key\":\"phase\",\"label\":\"Phase\",\"kind\":\"phase\",\"defaultValue\":0,\"min\":0,\"max\":1,\"step\":0.01,\"unit\":\"cycle\"},"
      "{\"key\":\"freq\",\"label\":\"Freq\",\"kind\":\"frequency\",\"defaultValue\":100,\"min\":0,\"mid\":100,\"max\":20000,\"step\":\"any\",\"unit\":\"Hz\"},"
      "{\"key\":\"lobes\",\"label\":\"Lobes\",\"defaultValue\":4,\"min\":1,\"max\":16,\"step\":1},"
      "{\"key\":\"bandLimit\",\"label\":\"Kernel\",\"defaultValue\":1,\"min\":0,\"max\":1,\"step\":1}"
    "]"
  "}";

static const int kMaxInstances = 128;

struct SincState {
  double phase;
  bool active;
  // Set by a Reset hit: the next sample renders at phase as-is (no advance first).
  bool hold;
};

static SincState gPool[kMaxInstances];

static double ideal_sinc(double phase, int lobes) {
  const int count = lobes < 1 ? 1 : lobes;  // SAFETY: a sinc needs at least one lobe (equals the Lobes min)
  const double x = (phase - 0.5) * 2.0 * kPi * (double)count;
  if (x > -1.0e-9 && x < 1.0e-9) return 1.0;
  return dsp_sin(x) / x;
}

static double bandlimited_sinc(double phase, int lobes, double freq, double sampleRate) {
  const int requested = lobes < 1 ? 1 : lobes;  // SAFETY: a sinc needs at least one lobe (equals the Lobes min)
  const double safeRate = sampleRate > 1.0 ? sampleRate : 44100.0;
  const double safeFreq = freq > 1.0e-9 ? freq : 1.0e-9;  // SAFETY: div-by-zero (Frequency 0)
  int maxH = (int)dsp_floor((safeRate * 0.5) / safeFreq) - 1;
  if (maxH < 1) maxH = 1;  // SAFETY: at least one harmonic
  int harmonics = requested < maxH ? requested : maxH;  // SAFETY: Nyquist: harmonics stay below half the sample rate
  if (harmonics < 1) harmonics = 1;  // SAFETY: at least one harmonic
  const double order = 2.0 * (double)harmonics + 1.0;
  const double theta = kPi * (phase - 0.5);
  const double denominator = order * dsp_sin(theta);
  if (denominator > -1.0e-9 && denominator < 1.0e-9) return 1.0;
  return dsp_sin(order * theta) / denominator;
}

}  // namespace

extern "C" int soemdsp_sinc_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      gPool[i].phase = 0.0;
      gPool[i].active = true;
      gPool[i].hold = false;
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_sinc_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  gPool[handle - 1].active = false;
}

// phaseShift: cycles 0..1 added to free-running phase.
// bandLimit: 0 = Ideal sin(x)/x, nonzero = Dirichlet (Nyquist-clamped).
// Returns bipolar sample in [-1, 1].
extern "C" double soemdsp_sinc_sample(
  int handle,
  double freq,
  double phaseShift,
  double lobes,
  double bandLimit,
  double sampleRate
) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  SincState& s = gPool[handle - 1];
  const double rate = sampleRate > 1.0 ? sampleRate : 44100.0;
  const double f = freq > 0.0 ? freq : 0.0;  // SAFETY: a negative Frequency is meaningless (the Frequency min is 0)
  const double step = f / rate;
  if (s.hold) {
    s.hold = false;
  } else {
    s.phase = wrap01(s.phase + step);
  }
  double shifted = wrap01(s.phase + phaseShift);
  const int lobeCount = (int)dsp_floor(lobes + 0.5);
  const bool bl = (int)dsp_floor(bandLimit + 0.5) != 0;
  double value = bl
    ? bandlimited_sinc(shifted, lobeCount, f, rate)
    : ideal_sinc(shifted, lobeCount);
  return value;
}

// Reset trigger (same as PolyBLEP): height h (-1..1) moves the phase the next
// sample would render at |h| of the way to the cycle start (h < 0 the long way;
// |h| = 1 = hard reset). That sample then renders at the new phase.
// freq / sampleRate are the values the next soemdsp_sinc_sample call will use.
extern "C" void soemdsp_sinc_retrigger(int handle, double h, double freq, double sampleRate) {
  if (handle < 1 || handle > kMaxInstances) return;
  SincState& s = gPool[handle - 1];
  const double rate = sampleRate > 1.0 ? sampleRate : 44100.0;
  const double f = freq > 0.0 ? freq : 0.0;  // SAFETY: a negative Frequency is meaningless (the Frequency min is 0)
  const double next = s.hold ? s.phase : wrap01(s.phase + f / rate);
  s.phase = soemdsp::math::partial_reset_phase(next, 0.0, h, 1.0);
  s.hold = true;
}

extern "C" int soemdsp_sinc_version() {
  return 2; // 2: soemdsp_sinc_retrigger (Reset trigger input, Cycle Single trigger)
}

extern "C" const char* soemdsp_sinc_metadata_json() {
  return kMetadataJson;
}

extern "C" int soemdsp_sinc_metadata_json_size() {
  return (int)(sizeof(kMetadataJson) - 1);
}
