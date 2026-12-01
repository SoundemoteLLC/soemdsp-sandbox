// soemdsp-native-module: trigger_divider
// soemdsp-native-label: Clock Divider
// soemdsp-native-target: clockDivider
// soemdsp-native-kind: utility
//
// Shared kernel for Clock Divider: counts edges, fires every `division`-th one.
// Reset zeroes the count. The clock path (timingMode=1) sets pulse length to
// duty × division × the measured Clock period. The trigger path (timingMode=0)
// remains in this kernel but is no longer a separate module.

#include <soemdsp/soemdsp.hpp>

namespace {

using namespace soemdsp_maths;

static const int kMaxInstances = 128;

struct TriggerDividerState {
  bool active;
  int count;
  double lastReset;
  double lastTrigger;
  double remainingSamples;
  double samplesSinceEdge;
  double measuredPeriodSamples;
  bool fired;
};

static TriggerDividerState gPool[kMaxInstances];

static long long clamp_division_steps(double division) {
  long long divisionSteps = (long long)(safe(division) + 0.5);
  if (divisionSteps < 1) divisionSteps = 1;
  if (divisionSteps > 64) divisionSteps = 64;
  return divisionSteps;
}

}  // namespace

extern "C" int soemdsp_trigger_divider_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      TriggerDividerState& s = gPool[i];
      s.count = 0;
      s.lastReset = 0.0;
      s.lastTrigger = 0.0;
      s.remainingSamples = 0.0;
      s.samplesSinceEdge = 0.0;
      s.measuredPeriodSamples = 0.0;
      s.fired = false;
      s.active = true;
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_trigger_divider_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  gPool[handle - 1].active = false;
}

extern "C" double soemdsp_trigger_divider_sample(
  int    handle,
  double trigger,
  double reset,
  double division,
  double pulseTime,
  double level,
  double sampleRate
) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  TriggerDividerState& s = gPool[handle - 1];

  const double safeTrigger = safe(trigger);
  const double safeReset = safe(reset);

  const long long divisionSteps = clamp_division_steps(division);
  const double safePulseTime = maxd(0.0, safe(pulseTime));
  const double safeLevel = safe(level);
  const double rate = maxd(1.0, safe(sampleRate));

  if (unipolar_trigger_hit(safeReset, &s.lastReset)) {
    s.count = 0;
    s.remainingSamples = 0.0;
  }

  if (unipolar_trigger_hit(safeTrigger, &s.lastTrigger)) {
    s.count = (s.count + 1) % (int)divisionSteps;
    if (s.count == 0) {
      s.remainingSamples = maxd(1.0, dsp_floor(safePulseTime * rate + 0.5));
    }
  }




  const double output = s.remainingSamples > 0.0 ? safeLevel : 0.0;
  s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);
  return safe(output);
}

// clockDivider: Clock / Reset use unipolar_trigger_hit (same Trigger/Reset law as the rest
// of the app). Gate pulse = duty x division x measured period; one-sample
// Trigger on each fire.

extern "C" double soemdsp_trigger_divider_sample_clock(
  int    handle,
  double clock,
  double reset,
  double division,
  double duty,
  double amplitude,
  double sampleRate
) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  TriggerDividerState& s = gPool[handle - 1];

  const double safeClock = safe(clock);
  const double safeReset = safe(reset);
  const long long divisionSteps = clamp_division_steps(division);
  double safeDuty = safe(duty);
  if (safeDuty < 0.01) safeDuty = 0.01;
  if (safeDuty > 1.0) safeDuty = 1.0;
  const double safeAmplitude = safe(amplitude);
  const double rate = maxd(1.0, safe(sampleRate));
  s.fired = false;

  if (unipolar_trigger_hit(safeReset, &s.lastReset)) {
    s.count = 0;
    s.remainingSamples = 0.0;
    s.samplesSinceEdge = 0.0;
    s.measuredPeriodSamples = 0.0;
  }

  const bool rising = unipolar_trigger_hit(safeClock, &s.lastTrigger);
  if (rising) {
    if (s.samplesSinceEdge > 0.0) {
      s.measuredPeriodSamples = s.samplesSinceEdge;
    }
    s.samplesSinceEdge = 0.0;
    s.count = (s.count + 1) % (int)divisionSteps;
    if (s.count == 0) {
      const double periodSec = s.measuredPeriodSamples > 0.0
        ? s.measuredPeriodSamples / rate
        : 0.0;
      // duty * division * period.
      const double pulseTime = periodSec > 0.0
        ? safeDuty * (double)divisionSteps * periodSec
        : 0.01;
      s.remainingSamples = maxd(1.0, dsp_floor(pulseTime * rate + 0.5));
      s.fired = true;
    }
  } else {
    s.samplesSinceEdge += 1.0;
  }

  const double output = s.remainingSamples > 0.0 ? safeAmplitude : 0.0;
  s.remainingSamples = maxd(0.0, s.remainingSamples - 1.0);
  return safe(output);
}

// 1 on the sample the last sample_clock call fired, else 0 (Trigger out).
extern "C" double soemdsp_trigger_divider_trigger(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].fired ? 1.0 : 0.0;
}

// Edges counted toward the next fire (0 = just fired / reset). Face tap.
extern "C" int soemdsp_trigger_divider_count(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0;
  return gPool[handle - 1].count;
}

extern "C" int soemdsp_trigger_divider_version() {
  return 6;
}
