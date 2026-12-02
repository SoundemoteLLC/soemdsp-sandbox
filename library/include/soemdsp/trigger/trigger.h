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

// The dynamic trigger: the app-wide trigger detector. Every Trigger, Clock,
// Retrigger, Advance, Latch, Clear and Reset input detects its hits with
// dynamic_trigger_hit(); there is no per-module threshold or edge rule. The law
// it runs is picked per patch in Command Center (patch.audio.triggerLaw, the
// Trigger switch next to PDC; docs/GATES_TRIGGERS.md,
// docs/handoffs/ready/TRIGGER-LAW-SWITCH-1.md). x = this sample, p = previous.
//
//   Unipolar (1, default): any rise of |x|, or an upward zero crossing.
//     hit      = |x| > |p|, or p <= 0 < x
//     velocity = |x| - |p|, or x on the upward crossing
//     0.1 -> 0.2 hits 0.1; -0.1 -> -0.2 hits 0.1 (height -0.1, long way);
//     -0.2 -> 0.5 hits 0.5; 0.5 -> -0.5 does not hit.
//   Rising only (2): every rise of the positive part; falling or downward
//     movement never fires, so there are no negative heights.
//     hit      = p <= 0 < x, or p > 0 and x > p
//     velocity = x on the upward crossing, else x - p
//     -0.1 -> -0.2, 0 -> -1 and the falling BLEP of a -1..1 square do not hit.
//   Bipolar (3): Rising only mirrored on both sides. A positive-side rise
//     (including the upward crossing) fires up; a negative-side fall (including
//     the downward crossing p >= 0 > x) fires down.
//     hit      = p <= 0 < x, p >= 0 > x, p > 0 and x > p, or p < 0 and x < p
//     velocity = |x| on either crossing, else |x - p|
//     0.5 -> -0.5 hits 0.5 (height -0.5); a -1..1 square fires twice per cycle.
//   Absolute (4): Unipolar's hits and velocity; height is always |velocity|
//     (0..1), so a reset always takes the short way, never the long way.
//     -0.1 -> -0.2 hits 0.1 (height +0.1, short way); 0 -> -1 hits +1;
//     0.5 -> -0.5 does not hit (same as Unipolar).
//   Half (5): an upward crossing of 0.5 (docs/SURGE_SYNC_COMPARISON.md). It
//     re-arms only by going back below 0.5 (p < 0.5 is that), so a driver of
//     any shape (sine, ramp, -1..1 or 0..1 square) fires once per cycle.
//     hit      = p < 0.5 <= x
//     velocity = 1 (a full reset; the height ignores the size of the rise)
//     fraction = (0.5 - p) / (x - p): where between the two samples the
//       crossing fell (0 = at p, 1 = at x), read with dynamic_trigger_fraction.
//       Oscillator sync uses it for a sub-sample reset (kLookaheadSamples).
//     0 -> 1 hits; 0.4 -> 0.6 hits; 0.6 -> 0.9 and 0.5 -> 0.7 do not.
//
// Velocity is always >= 0 (the size of the hit: envelopes and drums read it as a
// level). Height (dynamic_trigger_height) is sign(x) * velocity except under
// Absolute, where it is |velocity|. A negative height resets phase the long
// way around (partial_reset_phase); Absolute never produces one.
//
// 0..1 gates, clocks and triggers hit identically under all four laws.
//
// gate_on is the held part of a Gate (follow inputs): x > 0. It does not
// follow the law.
static inline bool gate_on(double x) {
  return soemdsp::debug::safe(x) > 0.0;
}

enum class TriggerLaw : int { Unipolar = 1, RisingOnly = 2, Bipolar = 3, Absolute = 4, Half = 5 };

// The active law: one slot for the whole linked program (an inline variable has
// one definition across translation units, so in the combined wasm every module
// and graph_engine read the same slot). Written only by set_dynamic_trigger_law:
// once when the patch setting changes and once per graph block, never per sample.
inline int dynamic_trigger_law_mode = static_cast<int>(TriggerLaw::Unipolar);

// Any value other than 2 (Rising only), 3 (Bipolar), 4 (Absolute) or 5 (Half) selects Unipolar.
static inline void set_dynamic_trigger_law(int mode) {
  dynamic_trigger_law_mode = (mode == static_cast<int>(TriggerLaw::RisingOnly)
      || mode == static_cast<int>(TriggerLaw::Bipolar)
      || mode == static_cast<int>(TriggerLaw::Absolute)
      || mode == static_cast<int>(TriggerLaw::Half))
    ? mode
    : static_cast<int>(TriggerLaw::Unipolar);
}

static inline TriggerLaw dynamic_trigger_law() {
  return static_cast<TriggerLaw>(dynamic_trigger_law_mode);
}

// Velocity of the latest dynamic_trigger_hit in this translation unit (one module).
static inline double& dynamic_trigger_velocity_slot() {
  static double v = 0.0;
  return v;
}

static inline double dynamic_trigger_velocity() {
  return dynamic_trigger_velocity_slot();
}

// Sub-sample position of the latest dynamic_trigger_hit in this translation unit:
// 0..1 of the way from the previous sample to this one. Only the Half law
// measures it (a linear interpolation of the 0.5 crossing); every other law
// reports 1 (the hit lands on this sample).
static inline double& dynamic_trigger_fraction_slot() {
  static double f = 1.0;
  return f;
}

static inline double dynamic_trigger_fraction() {
  return dynamic_trigger_fraction_slot();
}

static inline bool dynamic_trigger_half_law() {
  return dynamic_trigger_law_mode == static_cast<int>(TriggerLaw::Half);
}

// Updates *prev to `now`. Unplugged inputs read 0, so the next cable-in can hit.
// The law is a session-constant switch (one well-predicted branch per call).
static inline bool dynamic_trigger_hit(double now, double* prev) {
  if (!prev) return false;
  const double x = soemdsp::debug::safe(now);
  const double p = soemdsp::debug::safe(*prev);
  const bool crossUp = p <= 0.0 && x > 0.0;
  bool hit;
  double v;
  double frac = 1.0;
  switch (dynamic_trigger_law_mode) {
    case static_cast<int>(TriggerLaw::Half): {
      hit = p < 0.5 && x >= 0.5;
      v = hit ? 1.0 : 0.0;
      if (hit) frac = (0.5 - p) / (x - p);  // x - p > 0 on a hit: p < 0.5 <= x
      break;
    }
    case static_cast<int>(TriggerLaw::RisingOnly): {
      hit = crossUp || (p > 0.0 && x > p);
      v = crossUp ? x : (hit ? x - p : 0.0);
      break;
    }
    case static_cast<int>(TriggerLaw::Bipolar): {
      const bool crossDown = p >= 0.0 && x < 0.0;
      const bool posRise = p > 0.0 && x > p;
      const bool negFall = p < 0.0 && x < p;
      hit = crossUp || crossDown || posRise || negFall;
      v = crossUp ? x : (crossDown ? -x : (posRise ? x - p : (negFall ? p - x : 0.0)));
      break;
    }
    case static_cast<int>(TriggerLaw::Absolute):
    default: {  // Unipolar (and Absolute: same hits and velocity)
      const double ax = x < 0.0 ? -x : x;
      const double ap = p < 0.0 ? -p : p;
      hit = crossUp || ax > ap;
      v = crossUp ? x : (hit ? ax - ap : 0.0);
      break;
    }
  }
  dynamic_trigger_velocity_slot() = v;
  dynamic_trigger_fraction_slot() = frac;
  *prev = x;
  return hit;
}

// Absolute height of the dynamic_trigger_hit just reported: |velocity|, 0..1.
// A 0 -> -1 gate is +1 (full short-way reset). Called from dynamic_trigger_height
// when the law is Absolute.
static inline double dynamic_trigger_absolute() {
  double h = dynamic_trigger_velocity_slot();
  if (h < 0.0) h = -h;
  if (!(h > 0.0)) return 0.0;
  if (h > 1.0) h = 1.0;  // SAFETY: a reset moves at most 100% of the way (a hit can rise by more than 1)
  return h;
}

// Trigger-height partial reset (oscillator Reset trigger inputs).
// Signed height of the dynamic_trigger_hit just reported for `now`:
// sign(now) * velocity, clamped to -1..1, except under Absolute, where it is
// |velocity| (0..1, dynamic_trigger_absolute). A 0 -> 1 gate is 1 (full reset),
// 0 -> 0.5 is 0.5, 0 -> -1 is -1 (Unipolar, Bipolar) or +1 (Absolute).
// Rising only only hits with now > 0, so its heights are 0..1.
static inline double dynamic_trigger_height(double now) {
  if (dynamic_trigger_law_mode == static_cast<int>(TriggerLaw::Absolute)) {
    return dynamic_trigger_absolute();
  }
  const double x = soemdsp::debug::safe(now);
  double h = dynamic_trigger_velocity_slot();
  if (x < 0.0) h = -h;
  // SAFETY: a reset moves at most 100% of the way (a hit can rise by more than 1)
  if (h > 1.0) h = 1.0;
  if (h < -1.0) h = -1.0;  // SAFETY: a reset moves at most 100% of the way, either direction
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
using soemdsp::math::TriggerLaw;
using soemdsp::math::set_dynamic_trigger_law;
using soemdsp::math::dynamic_trigger_law;
using soemdsp::math::dynamic_trigger_hit;
using soemdsp::math::dynamic_trigger_velocity;
using soemdsp::math::dynamic_trigger_fraction;
using soemdsp::math::dynamic_trigger_half_law;
using soemdsp::math::dynamic_trigger_height;
using soemdsp::math::dynamic_trigger_absolute;
using soemdsp::math::partial_reset_phase;
}  // namespace soemdsp_maths

// Wasm export: every module wasm that includes this header can be switched on its
// own (standalone builds, tests). Weak, so the combined link keeps one copy; in
// live audio graph_engine sets the same slot through soemdsp_graph_set_trigger_law.
#if defined(__wasm__)
extern "C" __attribute__((weak, export_name("soemdsp_trigger_set_law"))) void soemdsp_trigger_set_law(int mode) {
  soemdsp::math::set_dynamic_trigger_law(mode);
}
extern "C" __attribute__((weak, export_name("soemdsp_trigger_law"))) int soemdsp_trigger_law() {
  return soemdsp::math::dynamic_trigger_law_mode;
}
#endif
