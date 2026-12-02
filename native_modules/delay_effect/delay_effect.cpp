// soemdsp-native-module: delay_effect
// soemdsp-native-label: Delay Effect
// soemdsp-native-target: delayEffect
// soemdsp-native-kind: effect
//
// Modulated feedback/inverting delay line. The JS original dynamically
// (re)allocates a Float32Array sized to `ceil(sampleRate * 4.25s) + 2` --
// a freestanding wasm32 module can't allocate at runtime, so this uses a
// fixed kMaxDelaySamples buffer (4.25s @ 192kHz, comfortably above any
// realistic Web Audio sample rate) and tracks the *logically* active
// buffer length per instance, resetting state exactly when the JS
// original would have reallocated (i.e. when sampleRate changes).
//
// Shimmer: a dual-grain pitch shifter in the feedback path. Interval
// (semitones) sets the grain read rate; Shimmer blends the shifted
// signal into the feedback (0 = none, continuous). Wet out is still
// the delay tap (which already carries earlier shifted echoes).
//
// `seed` is the module's own Seed param mixed by the graph engine
// (seed_mix(Seed, part)), passed in as a plain uint32. 0 is a valid seed.

#include <soemdsp/soemdsp.hpp>
#include <soemdsp/utility/memory_pool.h>

namespace {

using namespace soemdsp_maths;

static const char kMetadataJson[] =
  "{"
    "\"module\":\"delay_effect\","
    "\"label\":\"Delay Effect\","
    "\"targetType\":\"delayEffect\","
    "\"kind\":\"effect\","
    "\"inputs\":[\"In\"],"
    "\"outputs\":[\"Out\",\"Wet\"],"
    "\"parameters\":["
      "{\"key\":\"time\",\"label\":\"Time\",\"kind\":\"time\",\"defaultValue\":0.35,\"min\":0.001,\"mid\":0.5,\"max\":4.25,\"step\":\"any\",\"unit\":\"s\"},"
      "{\"key\":\"feedback\",\"label\":\"Feedback\",\"defaultValue\":0.4,\"min\":0,\"mid\":0.5,\"max\":2,\"step\":\"any\"},"
      "{\"key\":\"mix\",\"label\":\"Mix\",\"defaultValue\":0.35,\"min\":0,\"mid\":0.5,\"max\":1,\"step\":\"any\"},"
      "{\"key\":\"level\",\"label\":\"Level\",\"defaultValue\":1,\"min\":0,\"mid\":1,\"max\":2,\"step\":\"any\"},"
      "{\"key\":\"modAmount\",\"label\":\"Mod Amount\",\"defaultValue\":0,\"min\":0,\"mid\":0.25,\"max\":0.5,\"step\":\"any\"},"
      "{\"key\":\"modRate\",\"label\":\"Mod Rate\",\"kind\":\"frequency\",\"defaultValue\":0,\"min\":0,\"mid\":10,\"max\":90,\"step\":\"any\",\"unit\":\"Hz\"},"
      "{\"key\":\"modVariation\",\"label\":\"Mod Variation\",\"defaultValue\":0,\"min\":0,\"mid\":0.5,\"max\":1,\"step\":\"any\"},"
      "{\"key\":\"mode\",\"label\":\"Mode\",\"defaultValue\":0,\"min\":0,\"mid\":0.5,\"max\":1,\"step\":1},"
      "{\"key\":\"shimmer\",\"label\":\"Shimmer\",\"defaultValue\":0,\"min\":0,\"mid\":0.35,\"max\":1,\"step\":\"any\",\"unit\":\"%\",\"tooltip\":\"How much of the feedback is pitch-shifted by Interval. 0 (the default) leaves the echoes alone. Raise it and each repeat climbs (or falls) by Interval; the blend is continuous, including at 0.\"},"
      "{\"key\":\"interval\",\"label\":\"Interval\",\"defaultValue\":12,\"min\":-24,\"mid\":12,\"max\":24,\"step\":\"any\",\"unit\":\"st\",\"showSign\":true,\"tooltip\":\"Pitch shift of the shimmered feedback, in semitones. +12 (the default) is up an octave each echo; negative values descend. Fractions are fine.\"}"
    "]"
  "}";

static const int kMaxInstances = 128;
static const double kMaxDelaySeconds = 4.25;
// 4.25s @ 192kHz -- comfortably above any realistic Web Audio sample rate.
static const int kMaxDelaySamples = 816002;
// Pitch-shifter history: long enough for ~40 ms grains at 192 kHz times ratio 4 (+24 st).
static const int kPsSize = 32768;

static double delay_parabol_sample(double phase) {
  const double wrapped = phase - dsp_floor(phase);
  return wrapped < 0.5 ? wrapped * 4.0 - 1.0 : 3.0 - wrapped * 4.0;
}

struct DelayState {
  void* poolBlock;
  float* buffer;
  float* psBuf;
  int    bufferSize;
  int    position;
  int    psWrite;
  double psPhase[2];
  double lfoPhase;
  double lfoVariationState;
  double wet;
  double outOut;
  double outWet;
  bool   active;
};

static DelayState gPool[kMaxInstances];

static void reset_delay(DelayState& s, int size) {
  for (int i = 0; i < size; i++) s.buffer[i] = 0.0f;
  for (int i = 0; i < kPsSize; i++) s.psBuf[i] = 0.0f;
  s.bufferSize = size;
  s.position = 0;
  s.psWrite = 0;
  s.psPhase[0] = 0.0;
  s.psPhase[1] = 0.5;
  s.lfoPhase = 0.0;
  s.lfoVariationState = 0.0;
  s.wet = 0.0;
}

static double ps_read(const float* buf, double pos) {
  pos = pos - (double)kPsSize * dsp_floor(pos / (double)kPsSize);
  const int i0 = (int)dsp_floor(pos);
  const int i1 = (i0 + 1) % kPsSize;
  const double t = pos - (double)i0;
  return (double)buf[i0] * (1.0 - t) + (double)buf[i1] * t;
}

// Dual crossfaded grains: Hann windows 180 deg apart, read rate = ratio.
// Window sum is 1, so level stays put at ratio 1; no compressor.
static double pitch_shift(DelayState& s, double x, double ratio, double sampleRate) {
  s.psBuf[s.psWrite] = (float)x;
  int grainLen = (int)(0.04 * sampleRate + 0.5); // ~40 ms
  if (grainLen < 64) grainLen = 64; // SAFETY: grain must cover a few periods
  if (grainLen > kPsSize / 4) grainLen = kPsSize / 4; // SAFETY: grain fits history at ratio 4
  double y = 0.0;
  for (int g = 0; g < 2; ++g) {
    double ph = s.psPhase[g];
    const double win = 0.5 - 0.5 * dsp_cos(2.0 * kPi * ph);
    const double srcPos = ph * (double)grainLen * ratio;
    const double readPtr = (double)s.psWrite - srcPos;
    y += win * ps_read(s.psBuf, readPtr);
    ph += 1.0 / (double)grainLen;
    if (ph >= 1.0) ph -= 1.0;
    s.psPhase[g] = ph;
  }
  s.psWrite = (s.psWrite + 1) % kPsSize;
  return y;
}

}  // namespace

extern "C" int soemdsp_delay_effect_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      DelayState& s = gPool[i];
      unsigned long bytes = sizeof(float) * (unsigned long)(kMaxDelaySamples + kPsSize);
      void* blk = soemdsp::memory_pool::alloc(bytes);
      if (!blk) return 0;
      s.poolBlock = blk;
      s.buffer = (float*)blk;
      s.psBuf = s.buffer + kMaxDelaySamples;
      reset_delay(s, 2);
      s.outOut = 0.0;
      s.outWet = 0.0;
      s.active = true;
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_delay_effect_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  if (gPool[handle - 1].active) {
    soemdsp::memory_pool::release(gPool[handle - 1].poolBlock);
    gPool[handle - 1].poolBlock = nullptr;
    gPool[handle - 1].buffer = nullptr;
    gPool[handle - 1].psBuf = nullptr;
  }
  gPool[handle - 1].active = false;
}

extern "C" void soemdsp_delay_effect_sample(
  int    handle,
  double input,
  double time,
  double feedback,
  double mix,
  double level,
  double modAmount,
  double modRate,
  double modVariation,
  double mode,
  double shimmer,
  double interval,
  unsigned int seed,
  double sampleRate
) {
  if (handle < 1 || handle > kMaxInstances) return;
  DelayState& s = gPool[handle - 1];

  const double rate = maxd(1.0, safe(sampleRate)); // SAFETY: sample rate must stay positive for delay indexing
  int requiredSize = (int)maxd(2.0, dsp_ceil(rate * kMaxDelaySeconds) + 2.0); // SAFETY: delay buffer length at least 2
  if (requiredSize > kMaxDelaySamples) requiredSize = kMaxDelaySamples; // SAFETY: delay buffer capacity
  if (s.bufferSize != requiredSize) {
    reset_delay(s, requiredSize);
  }

  const double dry = safe(input);
  const double effectIn = dry;
  const double time_ = safe(time);
  const double feedback_ = safe(feedback);
  const double mix_ = safe(mix);
  const double level_ = safe(level);
  const double modAmount_ = safe(modAmount);
  const double modRate_ = safe(modRate);
  const double modVariation_ = safe(modVariation);
  const bool modeInvert = (long long)(safe(mode) + 0.5) >= 1;
  const double shimmer_ = safe(shimmer);
  const double interval_ = safe(interval);

  const unsigned int variationIndex = (unsigned int)((long long)dsp_floor(s.lfoPhase * 997.0) + s.position);
  const double variationTarget = hash_bipolar(variationIndex, seed);
  s.lfoVariationState += (variationTarget - s.lfoVariationState) * mind(1.0, modRate_ / rate); // SAFETY: one-pole coef in 0-1
  const double variedRate = maxd(0.0, modRate_ * (1.0 + s.lfoVariationState * modVariation_)); // SAFETY: LFO rate must stay non-negative
  double lfoPhaseNext = s.lfoPhase + variedRate / rate;
  lfoPhaseNext = lfoPhaseNext - dsp_floor(lfoPhaseNext);
  s.lfoPhase = lfoPhaseNext;
  const double lfo = (delay_parabol_sample(s.lfoPhase) + 1.0) * 0.5;

  double delaySamples = time_ * rate;
  if (delaySamples < 1.0) delaySamples = 1.0; // SAFETY: read index into the delay buffer
  if (delaySamples > (double)(s.bufferSize - 2)) delaySamples = (double)(s.bufferSize - 2); // SAFETY: read index into the delay buffer
  const double bufferOffset = delaySamples - delaySamples * lfo * modAmount_ + 1.0;
  s.position = (s.position + 1) % s.bufferSize;

  double readPositionRaw = (double)s.position + (double)s.bufferSize - bufferOffset;
  readPositionRaw = readPositionRaw - (double)s.bufferSize * dsp_floor(readPositionRaw / (double)s.bufferSize);

  const int before = (int)dsp_floor(readPositionRaw) % s.bufferSize;
  const int after = (before + 1) % s.bufferSize;
  const double interpMix = readPositionRaw - dsp_floor(readPositionRaw);
  const double wetRead = (double)s.buffer[before] * (1.0 - interpMix) + (double)s.buffer[after] * interpMix;

  // Pitch-shifted feedback tap. Continuous at Shimmer 0 (identity).
  const double ratio = dsp_exp2(interval_ / 12.0);
  const double shifted = pitch_shift(s, wetRead, ratio, rate);
  const double fbSrc = wetRead + shimmer_ * (shifted - wetRead);

  const double write = modeInvert ? ((0.0 - effectIn) - fbSrc * feedback_) : (effectIn + fbSrc * feedback_);
  // Soft rail so a runaway feedback cannot poison the float buffer; not a parameter clamp.
  double w = write;
  if (w < -8.0) w = -8.0; // SAFETY: delay buffer float rail
  if (w > 8.0) w = 8.0; // SAFETY: delay buffer float rail
  s.buffer[s.position] = (float)w;
  s.wet = modeInvert ? (effectIn * feedback_ - wetRead * (1.0 - feedback_ * feedback_)) : wetRead;

  s.outOut = (dry * (1.0 - mix_) + s.wet * mix_) * level_;
  s.outWet = s.wet * level_;
}

extern "C" double soemdsp_delay_effect_out(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].outOut;
}

extern "C" double soemdsp_delay_effect_wet(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return gPool[handle - 1].outWet;
}

extern "C" int soemdsp_delay_effect_version() {
  return 8; // 8: Shimmer + Interval (dual-grain pitch shift in the feedback path). was 7: Level unclamped (was 0..2). 6: Send removed; effect path takes full input
}

extern "C" const char* soemdsp_delay_effect_metadata_json() {
  return kMetadataJson;
}

extern "C" int soemdsp_delay_effect_metadata_json_size() {
  return sizeof(kMetadataJson) - 1;
}
