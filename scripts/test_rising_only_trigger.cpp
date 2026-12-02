// Throwaway wasm for scripts/test_rising_only_trigger.mjs: exposes the two trigger laws in
// library/include/soemdsp/trigger/trigger.h (Unipolar, the active law, and Rising only).
#include <soemdsp/trigger/trigger.h>

static double prevUnipolar = 0.0;
static double prevRising = 0.0;

extern "C" {
__attribute__((export_name("set_prev"))) void set_prev(double p) {
  prevUnipolar = p;
  prevRising = p;
}
__attribute__((export_name("unipolar_hit"))) int unipolar_hit(double x) {
  return soemdsp::math::unipolar_trigger_hit(x, &prevUnipolar) ? 1 : 0;
}
__attribute__((export_name("unipolar_height"))) double unipolar_height(double x) {
  return soemdsp::math::unipolar_trigger_height(x);
}
__attribute__((export_name("rising_hit"))) int rising_hit(double x) {
  return soemdsp::math::rising_only_trigger_hit(x, &prevRising) ? 1 : 0;
}
__attribute__((export_name("rising_height"))) double rising_height() {
  return soemdsp::math::rising_only_trigger_height();
}
}