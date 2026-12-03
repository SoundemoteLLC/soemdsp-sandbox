#pragma once
#include <soemdsp/filter/comb_lock.h>
#include <soemdsp/utility/memory_pool.h>

#define SOEM_COMB_MIN_HZ 10
#define SOEM_COMB_STRING_INNER(x) #x
#define SOEM_COMB_STRING(x) SOEM_COMB_STRING_INNER(x)

namespace soemdsp::comb {

// One pool per module type; each graph lane owns an independent delay line.
struct CombProcessorPool {
  static constexpr int count = 384, maxCapacity = 23048;
  struct State {
    bool active, hpReady, gainReady;
    void* poolBlock;
    CombCore comb;
    double hpCutoff, hpRate, hpCoefficient;
    double solveHz, solveCutoff, solveDecay, solveRate;
    int solveHold, solveInvert, solveTopology, solveTuning;
    CombLock solved;
  } states[count];

  int create() {
    for (int i = 0; i < count; ++i) if (!states[i].active) {
      State& s = states[i];
      s.poolBlock = memory_pool::alloc(sizeof(float) * (unsigned long)maxCapacity);
      if (!s.poolBlock) return 0;
      s.comb.buffer = (float*)s.poolBlock;
      s.comb.capacity = 0;
      comb_reset_state(&s.comb);
      s.hpReady = s.gainReady = false;
      s.active = true;
      return i + 1;
    }
    return 0;
  }

  void destroy(int handle) {
    if (handle < 1 || handle > count) return;
    State& s = states[handle - 1];
    if (s.active) memory_pool::release(s.poolBlock);
    s.poolBlock = nullptr;
    s.comb.buffer = nullptr;
    s.active = false;
  }

  double sample(int handle, double input, double frequencyHz, double decaySec,
      int hold, double cutoff, double lowCut, int topology, int invert,
      double depth, double amplitude, double sampleRate, int tuning,
      int decayMode = 0, double ringCycles = 220, bool cutoffTracksPitch = false) {
    using namespace soemdsp_maths;
    if (handle < 1 || handle > count) return 0;
    State& s = states[handle - 1];
    if (!s.active) return 0;
    comb_ensure_buffer(&s.comb, sampleRate, 0.12, maxCapacity);
    // SAFETY: an unset host sample rate must not divide by zero.
    const double rate = maxd(1.0, sampleRate);
    double hz = frequencyHz;
    // SAFETY: approved Frequency-definition floor includes zero/non-finite Hz.
    if (!(hz * 0.0 == 0.0) || hz < SOEM_COMB_MIN_HZ) hz = SOEM_COMB_MIN_HZ;
    // SAFETY: sampled delay-line resonances cannot exceed Nyquist.
    if (hz > rate * 0.499) hz = rate * 0.499;
    const double seconds = decayMode ? ringCycles / hz : decaySec;
    const double cutoffHz = cutoffTracksPitch ? cutoff * hz : cutoff;
    if (!s.gainReady || s.solveHz != hz || s.solveCutoff != cutoffHz
        || s.solveDecay != seconds || s.solveRate != rate || s.solveHold != hold
        || s.solveInvert != invert || s.solveTopology != topology || s.solveTuning != tuning) {
      s.solved = comb_lock_solve(hz, rate, cutoffHz, seconds, hold, invert,
        topology, s.comb.capacity, tuning);
      s.solveHz = hz; s.solveCutoff = cutoffHz; s.solveDecay = seconds;
      s.solveRate = rate; s.solveHold = hold; s.solveInvert = invert;
      s.solveTopology = topology; s.solveTuning = tuning;
      s.gainReady = true;
    }
    if (!s.hpReady || s.hpCutoff != lowCut || s.hpRate != rate) {
      s.hpCoefficient = comb_hp_coef(lowCut, rate);
      s.hpCutoff = lowCut; s.hpRate = rate; s.hpReady = true;
    }
    const double x = comb_highpass(&s.comb, safe(input), s.hpCoefficient) * safe(amplitude);
    const double sign = invert ? -1.0 : 1.0;
    const bool ff = topology != 0;
    // The period-mean trap is phase-aligned only in Locked. In Free it can
    // inject energy into a detuned resonance. A passive Free loop needs no trap.
    const bool trap = !ff && !invert && tuning;
    const double delayed = comb_lock_read(&s.comb, s.solved);
    double y;
    if (ff) y = x + sign * depth * delayed;
    else {
      s.comb.lp = (1 - s.solved.lpPole) * delayed + s.solved.lpPole * s.comb.lp;
      y = x + sign * s.solved.g * s.comb.lp;
      if (trap) y -= comb_dc_mean(&s.comb, s.solved.dTrap);
    }
    // SAFETY: flush subnormal loop tails to avoid denormal CPU stalls.
    if (y > -1e-30 && y < 1e-30) y = 0;
    const double w = ff ? x : y;
    if (comb_nonfinite_reset(&s.comb, y, w)) return 0;
    if (trap) comb_write_dc(&s.comb, (float)w);
    else comb_write(&s.comb, (float)w);
    return y;
  }
};

} // namespace soemdsp::comb
