// soemdsp-native-module: comb_resonator
// soemdsp-native-label: Comb Resonator
// soemdsp-native-target: combResonator
// soemdsp-native-kind: filter
// Transient-excited feedback resonator. No internal exciter, Hold or topology switch.
#include <soemdsp/filter/comb_processor.h>

namespace {
soemdsp::comb::CombProcessorPool pool;
const char metadata[] =
  "{\"module\":\"comb_resonator\",\"label\":\"Comb Resonator\",\"targetType\":\"combResonator\",\"kind\":\"filter\","
  "\"inputs\":[\"In\",\"Left\",\"Right\",\"Pitch\",\"f\"],\"outputs\":[\"Mono\",\"Left\",\"Right\"],\"parameters\":["
  "{\"key\":\"frequency\",\"label\":\"Frequency\",\"kind\":\"frequency\",\"defaultValue\":110,\"min\":" SOEM_COMB_STRING(SOEM_COMB_MIN_HZ) ",\"mid\":110,\"max\":20000,\"step\":\"any\",\"unit\":\"Hz\"},"
  "{\"key\":\"decay\",\"label\":\"Decay\",\"defaultValue\":1,\"min\":0.001,\"mid\":1,\"max\":60,\"step\":\"any\",\"unit\":\"s\"},"
  "{\"key\":\"ringCycles\",\"label\":\"Cycles\",\"defaultValue\":220,\"min\":1,\"mid\":220,\"max\":2000,\"step\":\"any\",\"unit\":\"#\"},"
  "{\"key\":\"decayMode\",\"label\":\"Decay Mode\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":1,\"choices\":[\"Seconds\",\"Cycles\"]},"
  "{\"key\":\"tuning\",\"label\":\"Pitch Lock\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":1,\"choices\":[\"Off\",\"On\"],\"constraint\":\"cpu\"},"
  "{\"key\":\"cutoffMultiple\",\"label\":\"Cutoff\",\"defaultValue\":48,\"min\":0,\"mid\":8,\"max\":128,\"step\":\"any\",\"unit\":\"\u00d7\",\"nonlinearSlider\":true,\"sliderCurve\":\"skew\"},"
  "{\"key\":\"lowCut\",\"label\":\"Low Cut\",\"kind\":\"frequency\",\"defaultValue\":1,\"min\":1,\"mid\":100,\"max\":5000,\"step\":\"any\",\"unit\":\"Hz\"},"
  "{\"key\":\"invert\",\"label\":\"Polarity\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1,\"choices\":[\"+\",\"-\"]},"
  "{\"key\":\"amplitude\",\"label\":\"Amplitude\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":\"any\"}]}";
}
extern "C" int soemdsp_comb_resonator_create() { return pool.create(); }
extern "C" void soemdsp_comb_resonator_destroy(int h) { pool.destroy(h); }
extern "C" double soemdsp_comb_resonator_sample(int h, double input, double hz,
    double decay, double cutoffMultiple, double lowCut, int invert, double amplitude,
    double sampleRate, int tuning, int decayMode, double ringCycles) {
  return pool.sample(h, input, hz, decay, 0, cutoffMultiple, lowCut, 0, invert, 1,
    amplitude, sampleRate, tuning, decayMode, ringCycles, true);
}
extern "C" int soemdsp_comb_resonator_version() { return 6; }
extern "C" const char* soemdsp_comb_resonator_metadata_json() { return metadata; }
extern "C" int soemdsp_comb_resonator_metadata_json_size() { return sizeof(metadata) - 1; }
