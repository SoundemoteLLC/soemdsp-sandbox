// soemdsp-native-module: comb_resonator
// soemdsp-native-label: Comb Resonator
// soemdsp-native-target: combResonator
// soemdsp-native-kind: filter
//
// Feedback/feedforward comb with Lagrange fractional delay. Strict effect
// (docs/COMB_PLUCK_PLAN.md): audio in only, no Trigger (Comb Pluck is the
// triggered generator). Buffer and DC-trap utilities remain in comb_core.h;
// this module's passive damping and tuning solve live in comb_lock.h.
// No clip (Argi 2026-11-17: "don't let it inf but let it explode, the output
// will mute if bad things happen"): the loop and the output are unbounded;
// a NaN / Inf loop resets the comb to silence (comb_nonfinite_reset).
// Low Cut = input highpass. + polarity Feedback runs the DC trap
// (comb_dc_mean / comb_write_dc): DC cannot build up, harmonics untouched.

#include <soemdsp/soemdsp.hpp>
#include <soemdsp/utility/memory_pool.h>
#include <soemdsp/filter/comb_lock.h>

#define COMB_MIN_HZ 10
#define COMB_STRING_INNER(x) #x
#define COMB_STRING(x) COMB_STRING_INNER(x)

namespace {

using namespace soemdsp_maths;
using soemdsp::comb::CombCore;

static const int kMaxInstances = 384;  // 3 per graph node (Mono / Left / Right lanes)
static const double kMinHz = COMB_MIN_HZ;
static const double kMaxSeconds = 0.12;
// 0.12s @ 192 kHz + headroom
static const int kMaxCapacity = 23048;

struct State {
  bool active;
  void* poolBlock; // one shared-pool block with all the buffers of this instance
  CombCore comb;   // buffer lives in the pool block
  bool hpReady, gainReady;
  double hpCutoff, hpRate, hpCoefficient;
  double solveHz, solveDamping, solveDecay, solveRate;
  int solveHold, solveInvert, solveTopology, solveTuning;
  soemdsp::comb::CombLock solved;
};

static State gPool[kMaxInstances];

// Limits mirror the module definition (the only source of truth for limits).
static const char kMetadataJson[] =
  "{"
    "\"module\":\"comb_resonator\","
    "\"label\":\"Comb Resonator\","
    "\"targetType\":\"combResonator\","
    "\"kind\":\"filter\","
    "\"inputs\":[\"In\",\"Left\",\"Right\",\"Pitch\",\"f\"],"
    "\"outputs\":[\"Mono\",\"Left\",\"Right\"],"
    "\"parameters\":["
      "{\"key\":\"frequency\",\"label\":\"Frequency\",\"kind\":\"frequency\",\"defaultValue\":110,"
        "\"min\":" COMB_STRING(COMB_MIN_HZ) ",\"mid\":110,\"max\":20000,\"step\":\"any\",\"unit\":\"Hz\"},"
      "{\"key\":\"tuning\",\"label\":\"Tuning\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1,\"choices\":[\"Free\",\"Locked\"],\"constraint\":\"cpu\"},"
      "{\"key\":\"decay\",\"label\":\"Decay\",\"defaultValue\":1,\"min\":0.001,\"mid\":1,\"max\":60,"
        "\"step\":\"any\",\"unit\":\"s\"},"
      "{\"key\":\"hold\",\"label\":\"Hold\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1},"
      "{\"key\":\"damping\",\"label\":\"Damping\",\"defaultValue\":0,\"min\":0,\"mid\":0.35,\"max\":1,\"step\":\"any\"},"
      "{\"key\":\"lowCut\",\"label\":\"Low Cut\",\"kind\":\"frequency\",\"defaultValue\":1,\"min\":1,\"mid\":100,\"max\":5000,\"step\":\"any\",\"unit\":\"Hz\"},"
      "{\"key\":\"topology\",\"label\":\"Topology\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1},"
      "{\"key\":\"invert\",\"label\":\"Polarity\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1},"
      "{\"key\":\"depth\",\"label\":\"Depth\",\"defaultValue\":1,\"min\":0,\"mid\":0.5,\"max\":1,\"step\":\"any\"},"
      "{\"key\":\"amplitude\",\"label\":\"Amplitude\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":\"any\"}"
    "]"
  "}";

}  // namespace

extern "C" int soemdsp_comb_resonator_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      State& s = gPool[i];
      unsigned long bytes = sizeof(float) * (unsigned long)(kMaxCapacity);
      void* blk = soemdsp::memory_pool::alloc(bytes);
      if (!blk) return 0; // out of memory budget: the engine reports it
      s.poolBlock = blk;
      s.comb.buffer = (float*)blk;
      s.comb.capacity = 0;
      soemdsp::comb::comb_reset_state(&s.comb);
      s.hpReady = s.gainReady = false;
      s.active = true;
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_comb_resonator_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  if (gPool[handle - 1].active) {
    soemdsp::memory_pool::release(gPool[handle - 1].poolBlock);
    gPool[handle - 1].poolBlock = nullptr;
    gPool[handle - 1].comb.buffer = nullptr;
  }
  gPool[handle - 1].active = false;
}

extern "C" double soemdsp_comb_resonator_sample(
  int handle,
  double input,
  double frequencyHz,
  double decaySec,
  int hold,
  double damping,
  double lowCut,
  int topology,
  int invert,
  double depth,
  double amplitude,
  double sampleRate,
  int tuning
) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  State& s = gPool[handle - 1];
  if (!s.active) return 0.0;
  soemdsp::comb::comb_ensure_buffer(&s.comb, sampleRate, kMaxSeconds, kMaxCapacity);
  // SAFETY: an unset host sample rate must not divide by zero.
  const double rate = maxd(1.0, sampleRate);
  double hz = frequencyHz;
  // SAFETY: D6 explicitly uses the Frequency-definition floor for zero/non-finite Hz.
  if (!(hz * 0.0 == 0.0) || hz < kMinHz) hz = kMinHz;
  // SAFETY: sampled delay-line resonances cannot exceed Nyquist.
  if (hz > rate * 0.499) hz = rate * 0.499;
  if (!s.gainReady || s.solveHz != hz || s.solveDamping != damping
      || s.solveDecay != decaySec || s.solveRate != rate || s.solveHold != hold
      || s.solveInvert != invert || s.solveTopology != topology || s.solveTuning != tuning) {
    s.solved = soemdsp::comb::comb_lock_solve(hz, rate, damping, decaySec,
      hold, invert, topology, s.comb.capacity, tuning);
    s.solveHz = hz; s.solveDamping = damping; s.solveDecay = decaySec;
    s.solveRate = rate; s.solveHold = hold; s.solveInvert = invert;
    s.solveTopology = topology; s.solveTuning = tuning;
    s.gainReady = true;
  }

  const double amp = safe(amplitude);
  if (!s.hpReady || s.hpCutoff != lowCut || s.hpRate != rate) {
    s.hpCoefficient = soemdsp::comb::comb_hp_coef(lowCut, rate);
    s.hpCutoff = lowCut;
    s.hpRate = rate;
    s.hpReady = true;
  }
  // Low Cut: input highpass (outside the loop: shapes the excitation only).
  const double x = soemdsp::comb::comb_highpass(&s.comb, safe(input), s.hpCoefficient)
    * amp;
  const double sign = invert ? -1.0 : 1.0;
  const int isFf = topology != 0;

  double y;
  if (isFf) {
    const double delayed = soemdsp::comb::comb_lock_read(&s.comb, s.solved);
    const double amt = depth;
    y = x + sign * amt * delayed;
  } else {
    const double delayed = soemdsp::comb::comb_lock_read(&s.comb, s.solved);
    s.comb.lp = (1 - s.solved.lpPole) * delayed + s.solved.lpPole * s.comb.lp;
    const double fb = s.comb.lp;
    const double g = s.solved.g;
    y = x + sign * g * fb;
    // DC trap (+ only: with − the loop already cancels DC every pass).
    if (!invert) y -= soemdsp::comb::comb_dc_mean(&s.comb, s.solved.dTrap);
  }

  // SAFETY: flush subnormal loop tails to avoid denormal CPU stalls.
  if (y > -1e-30 && y < 1e-30) y = 0.0;

  // Feedback writes the output (unclipped) back into the loop.
  // Feedforward writes the input history.
  const double w = isFf ? x : y;
  if (soemdsp::comb::comb_nonfinite_reset(&s.comb, y, w)) return 0.0;
  if (!isFf && !invert) soemdsp::comb::comb_write_dc(&s.comb, (float)w);
  else soemdsp::comb::comb_write(&s.comb, (float)w);

  return y;
}

extern "C" int soemdsp_comb_resonator_version() { return 4; }
extern "C" const char* soemdsp_comb_resonator_metadata_json() { return kMetadataJson; }
extern "C" int soemdsp_comb_resonator_metadata_json_size() { return sizeof(kMetadataJson) - 1; }
