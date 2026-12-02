// Throwaway wasm for scripts/test_trigger_laws.mjs: exposes the one dynamic trigger in
// library/include/soemdsp/trigger/trigger.h (dynamic_trigger_hit / _velocity / _height) and its law slot.
// trigger.h also defines the weak soemdsp_trigger_set_law / soemdsp_trigger_law exports used here.
#include <soemdsp/trigger/trigger.h>

static double prev = 0.0;

extern "C" {
__attribute__((export_name("set_prev"))) void set_prev(double p) { prev = p; }
__attribute__((export_name("hit"))) int hit(double x) { return soemdsp::math::dynamic_trigger_hit(x, &prev) ? 1 : 0; }
__attribute__((export_name("velocity"))) double velocity() { return soemdsp::math::dynamic_trigger_velocity(); }
__attribute__((export_name("fraction"))) double fraction() { return soemdsp::math::dynamic_trigger_fraction(); }
__attribute__((export_name("height"))) double height(double x) { return soemdsp::math::dynamic_trigger_height(x); }
__attribute__((export_name("reset_phase"))) double reset_phase(double phase, double target, double h, double period) {
  return soemdsp::math::partial_reset_phase(phase, target, h, period);
}
}
