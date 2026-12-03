// soemdsp-native-module: comb_filter
// soemdsp-native-label: Comb Filter
// soemdsp-native-target: combFilter
// soemdsp-native-kind: filter
// Continuous-signal coloration: feedforward or feedback, with optional Hold.
#include <soemdsp/filter/comb_processor.h>

namespace {
soemdsp::comb::CombProcessorPool pool;
const char metadata[] =
  "{\"module\":\"comb_filter\",\"label\":\"Comb Filter\",\"targetType\":\"combFilter\",\"kind\":\"filter\","
  "\"inputs\":[\"In\",\"Left\",\"Right\",\"Pitch\",\"f\"],\"outputs\":[\"Mono\",\"Left\",\"Right\"],\"parameters\":["
  "{\"key\":\"frequency\",\"label\":\"Frequency\",\"kind\":\"frequency\",\"defaultValue\":110,\"min\":" SOEM_COMB_STRING(SOEM_COMB_MIN_HZ) ",\"mid\":110,\"max\":20000,\"step\":\"any\",\"unit\":\"Hz\"},"
  "{\"key\":\"decay\",\"label\":\"Decay\",\"defaultValue\":1,\"min\":0.001,\"mid\":1,\"max\":60,\"step\":\"any\",\"unit\":\"s\"},"
  "{\"key\":\"cutoff\",\"label\":\"Cutoff\",\"defaultValue\":20000,\"min\":0,\"mid\":2000,\"max\":24000,\"step\":\"any\",\"unit\":\"Hz\",\"kind\":\"frequency\",\"nonlinearSlider\":true,\"sliderCurve\":\"skew\"},"
  "{\"key\":\"lowCut\",\"label\":\"Low Cut\",\"kind\":\"frequency\",\"defaultValue\":1,\"min\":1,\"mid\":100,\"max\":5000,\"step\":\"any\",\"unit\":\"Hz\"},"
  "{\"key\":\"topology\",\"label\":\"Topology\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":1,\"choices\":[\"Feedback\",\"Feedforward\"]},"
  "{\"key\":\"hold\",\"label\":\"Hold\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1,\"choices\":[\"Off\",\"On\"]},"
  "{\"key\":\"tuning\",\"label\":\"Pitch Lock\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":1,\"choices\":[\"Off\",\"On\"],\"constraint\":\"cpu\"},"
  "{\"key\":\"invert\",\"label\":\"Polarity\",\"defaultValue\":0,\"min\":0,\"mid\":0,\"max\":1,\"step\":1,\"choices\":[\"+\",\"-\"]},"
  "{\"key\":\"depth\",\"label\":\"Depth\",\"defaultValue\":1,\"min\":0,\"mid\":0.5,\"max\":1,\"step\":\"any\"},"
  "{\"key\":\"amplitude\",\"label\":\"Amplitude\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":1,\"step\":\"any\"}]}";
}
extern "C" int soemdsp_comb_filter_create() { return pool.create(); }
extern "C" void soemdsp_comb_filter_destroy(int h) { pool.destroy(h); }
extern "C" double soemdsp_comb_filter_sample(int h, double input, double hz,
    double decay, int hold, double cutoff, double lowCut, int topology,
    int invert, double depth, double amplitude, double sampleRate, int tuning) {
  return pool.sample(h, input, hz, decay, hold, cutoff, lowCut, topology,
    invert, depth, amplitude, sampleRate, tuning);
}
extern "C" int soemdsp_comb_filter_version() { return 2; }
extern "C" const char* soemdsp_comb_filter_metadata_json() { return metadata; }
extern "C" int soemdsp_comb_filter_metadata_json_size() { return sizeof(metadata) - 1; }
