// Sandbox Native Module Maths -- edge detectors for clocks / S&H / sequencers.
// Nested soemdsp::math; soemdsp_maths mirror.
#pragma once

#include <soemdsp/math/scalar_helpers.h>

namespace soemdsp::math {

// Rising edge: was <= threshold, now > threshold. Updates *prev to `now`.
static inline bool rising_edge(double now, double* prev, double threshold = 0.0) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const bool edge = (p <= threshold && x > threshold);
  *prev = x;
  return edge;
}

// Falling edge: was > threshold, now <= threshold.
static inline bool falling_edge(double now, double* prev, double threshold = 0.0) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const bool edge = (p > threshold && x <= threshold);
  *prev = x;
  return edge;
}

// Any crossing of threshold (up or down).
static inline bool change_edge(double now, double* prev, double threshold = 0.0) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const bool was = p > threshold;
  const bool is = x > threshold;
  *prev = x;
  return was != is;
}

// Bool rising edge: was false, now true. Updates *wasHigh to `high`.
static inline bool rising_edge_bool(bool high, bool* wasHigh) {
  if (!wasHigh) return false;
  const bool edge = high && !*wasHigh;
  *wasHigh = high;
  return edge;
}

// The unipolar trigger: the app-wide trigger law. Every Trigger, Clock,
// Retrigger, Advance, Latch, Clear and Reset input detects its hits with
// unipolar_trigger_hit(); there is no per-module threshold or edge rule.
//   hit      = |x[n]| > |x[n-1]|, or an upward zero crossing (x[n-1] <= 0 < x[n])
//   velocity = |x[n]| - |x[n-1]|, or x[n] on an upward zero crossing
// Read the velocity with unipolar_trigger_velocity() right after a hit.
// Examples: 0.1 -> 0.2 hits with 0.1; -0.1 -> 0 no hit; -0.1 -> -0.2 hits with
// 0.1; -0.2 -> 0.5 hits with 0.5 (the crossing). A bipolar square (-1 -> +1,
// |x| unchanged) fires once per cycle on its rising edge at full height.
//
// gate_on is the held part of a Gate (follow inputs): x > 0.
static inline bool gate_on(double x) {
  return soemdsp::debug::safe(x) > 0.0;
}

// Velocity of the latest unipolar_trigger_hit in this translation unit (one module).
static inline double& unipolar_trigger_velocity_slot() {
  static double v = 0.0;
  return v;
}

static inline double unipolar_trigger_velocity() {
  return unipolar_trigger_velocity_slot();
}

// Updates *prev to `now`. Unplugged inputs read 0, so the next cable-in can hit.
static inline bool unipolar_trigger_hit(double now, double* prev) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const double ax = x < 0.0 ? -x : x;
  const double ap = p < 0.0 ? -p : p;
  const bool crossUp = p <= 0.0 && x > 0.0;
  const bool hit = crossUp || ax > ap;
  unipolar_trigger_velocity_slot() = crossUp ? x : (hit ? ax - ap : 0.0);
  *prev = x;
  return hit;
}

// Trigger-height partial reset (oscillator Reset trigger inputs).
// Signed height of the unipolar_trigger_hit just reported for `now`: sign(now) * velocity,
// clamped to -1..1. A 0 -> 1 gate is 1 (full reset), 0 -> 0.5 is 0.5,
// 0 -> -1 is -1.
static inline double unipolar_trigger_height(double now) {
  const double x = soemdsp::debug::safe(now);
  double h = unipolar_trigger_velocity_slot();
  if (x < 0.0) h = -h;
  // SAFETY: a reset moves at most 100% of the way (a hit can rise by more than 1)
  if (h > 1.0) h = 1.0;
  if (h < -1.0) h = -1.0;  // SAFETY: a reset moves at most 100% of the way, either direction
  return h;
}

// Trigger laws. Unipolar (above) is the active law: every call site uses
// unipolar_trigger_hit / unipolar_trigger_height. Rising only is a second,
// selectable law (docs/TRIGGER_RISING_ONLY_PLAN.md); the switch that picks it
// is planned in docs/handoffs/ready/TRIGGER-LAW-SWITCH-1.md.
enum class TriggerLaw : int { Unipolar = 1, RisingOnly = 2 };

// Rising only: every rise of the positive part fires, in proportion to the
// rise; falling or downward movement never fires, so there are no negative
// heights and no long-way resets.
//   hit      = upward zero crossing (x[n-1] <= 0 < x[n]), or x[n-1] > 0 and x[n] > x[n-1]
//   velocity = x[n] on an upward zero crossing, else x[n] - x[n-1]
// Examples: 0.1 -> 0.2 hits with 0.1; -0.2 -> 0.5 hits with 0.5 (the crossing);
// 0.5 -> 0.2, -0.1 -> -0.2, 0 -> -1 and -1 -> -0.5 do not hit. An antialiased
// -1..1 square fires only on its rising edge, never on its falling BLEP.
// Shares the velocity slot with unipolar_trigger_hit (one law per module).
static inline bool rising_only_trigger_hit(double now, double* prev) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const bool crossUp = p <= 0.0 && x > 0.0;
  const bool hit = crossUp || (p > 0.0 && x > p);
  unipolar_trigger_velocity_slot() = crossUp ? x : (hit ? x - p : 0.0);
  *prev = x;
  return hit;
}

// Height of the rising_only_trigger_hit just reported: its velocity, 0..1.
static inline double rising_only_trigger_height() {
  double h = unipolar_trigger_velocity_slot();
  if (!(h > 0.0)) return 0.0;
  if (h > 1.0) h = 1.0;  // SAFETY: a reset moves at most 100% of the way (a hit can rise by more than 1)
  return h;
}

// Move `phase` toward `target` by fraction |h| of the way. h > 0 takes the
// shortest wrapped path, h < 0 the long way around (the complementary path).
// |h| = 1 lands exactly on target (hard reset), h = 0 leaves phase alone.
// `period` is the phase cycle (1 for cycles, 2*pi for radians); the result is
// wrapped into [0, period).
static inline double partial_reset_phase(double phase, double target, double h, double period = 1.0) {
  if (!(h == h) || !(period > 0.0)) return phase;
  // SAFETY: a reset moves at most 100% of the way, either direction
  if (h > 1.0) h = 1.0;
  if (h < -1.0) h = -1.0;  // SAFETY: a reset moves at most 100% of the way, either direction
  if (h == 0.0) return phase;
  auto wrap = [period](double p) {
    p /= period;
    p -= __builtin_floor(p);
    return p * period;
  };
  if (h == 1.0 || h == -1.0) return wrap(target);
  double d = (target - phase) / period;
  d -= __builtin_floor(d + 0.5);  // shortest signed distance, [-0.5, 0.5)
  if (h < 0.0) {
    d = (d >= 0.0) ? d - 1.0 : d + 1.0;  // long way around
    h = -h;
  }
  return wrap(phase + h * d * period);
}

// The signed move partial_reset_phase makes, unwrapped (same units as period):
// for |h| < 1, partial_reset_phase(phase, target, h, period) is
// wrap(phase + partial_reset_delta(phase, target, h, period)). Lets a bank of
// phases (additive partials) shift together, each by delta * its ratio.
static inline double partial_reset_delta(double phase, double target, double h, double period = 1.0) {
  if (!(h == h) || !(period > 0.0)) return 0.0;
  // SAFETY: a reset moves at most 100% of the way, either direction
  if (h > 1.0) h = 1.0;
  if (h < -1.0) h = -1.0;  // SAFETY: a reset moves at most 100% of the way, either direction
  if (h == 0.0) return 0.0;
  double d = (target - phase) / period;
  d -= __builtin_floor(d + 0.5);  // shortest signed distance, [-0.5, 0.5)
  if (h < 0.0) {
    d = (d >= 0.0) ? d - 1.0 : d + 1.0;  // long way around
    h = -h;
  }
  return h * d * period;
}

}  // namespace soemdsp::math

namespace soemdsp_maths {
// using-declaration drops default args — keep threshold default for modules.
static inline bool rising_edge(double now, double* prev, double threshold = 0.0) {
  return soemdsp::math::rising_edge(now, prev, threshold);
}
static inline bool falling_edge(double now, double* prev, double threshold = 0.0) {
  return soemdsp::math::falling_edge(now, prev, threshold);
}
static inline bool change_edge(double now, double* prev, double threshold = 0.0) {
  return soemdsp::math::change_edge(now, prev, threshold);
}
using soemdsp::math::rising_edge_bool;
using soemdsp::math::gate_on;
using soemdsp::math::unipolar_trigger_hit;
using soemdsp::math::unipolar_trigger_velocity;
using soemdsp::math::unipolar_trigger_height;
using soemdsp::math::TriggerLaw;
using soemdsp::math::rising_only_trigger_hit;
using soemdsp::math::rising_only_trigger_height;
using soemdsp::math::partial_reset_phase;
}  // namespace soemdsp_maths