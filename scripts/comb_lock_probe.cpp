#include <soemdsp/filter/comb_lock.h>

extern "C" double comb_lock_probe(int field, double hz, double cutoffHz,
    double decay, int hold, int minus, int ff, int locked) {
  const auto s = soemdsp::comb::comb_lock_solve(hz, 48000, cutoffHz, decay,
    hold, minus, ff, 5768, locked);
  if (field == 0) return s.dRead;
  if (field == 1) return s.lpPole;
  if (field == 2) return s.g;
  if (field == 3) return s.tauLp;
  return s.c[field - 4];
}
