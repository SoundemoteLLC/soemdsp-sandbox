#pragma once
#include <soemdsp/math/exp_log.h>
#include <soemdsp/spectral/spec_bus.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/spectral/spec_overlap.h>
#include <soemdsp/spectral/spec_scale.h>
#include <soemdsp/utility/memory_pool.h>

namespace soemdsp_spectral {
// FFT Size and Overlap are settings (Spectral Gate and Spectral Contrast, defaults 1024 and 4x: the original fixed STFT). Arrays are
// sized for the largest choice; the loops use the running size.
constexpr int maxSize = soemdsp::spectral::kSpecMaxSize, maxBins = maxSize / 2 + 1, regions = 32;
constexpr int defaultSize = 1024, defaultOverlap = 4;
using soemdsp::spectral::transform;
// safety: the overlap must divide every window size and keep the Hann overlap-add constant (the definition's Overlap choices)
inline bool validOverlap(int o) { return soemdsp::spectral::valid_overlap(o); }
inline double db(double power) {
  return 4.342944819032518 * soemdsp_maths::dsp_ln(power > 1e-30 ? power : 1e-30);
}
inline double amp(double valueDb) { return soemdsp_maths::dsp_exp(valueDb * 0.11512925464970229); }
inline double unit(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
struct Params {
  double contrast = 0, scale = 1, threshold = -24, ratio = 1;
  double attack = 10, release = 100, boost = 18, gain = 0, mix = 1;
  double margin = 3, depth = 60, smooth = 0.5, knee = 6, hold = 0;
  int profile = 0;
};

// Periodic Hann with `overlap` frames per window and normalized inverse FFT (the tested resonator STFT). Stereo-linked gains retain
// the original complex phases.
template<bool Gate> struct Engine {
  float input[2][maxSize], ola[2][maxSize], window[maxSize];
  soemdsp::spectral::SharedRows<0> re; soemdsp::spectral::SharedRows<1> im; // the shared FFT scratch (spec_scratch.h): working frames, not state
  double power[maxBins], noise[Gate ? maxBins : 1], binGain[maxBins], target[Gate ? maxBins : 1];
  double heldGain[Gate ? maxBins : 1], holdAge[Gate ? maxBins : 1];
  double bandPower[Gate ? 1 : regions], bandGain[Gate ? 1 : regions];
  double weights[Gate ? 1 : regions][Gate ? 1 : regions];
  int bandIndex[Gate ? 1 : maxBins];
  double bandFraction[Gate ? 1 : maxBins], lastRate, lastScale, lastGain, outputGain, right, profileRate, gateKnee, gateHold;
  unsigned long long learnedFrames, samples, learnStart;
  int position, hop, previousProfile;
  int size, hopSize, bins, overlap; // the running FFT size, hop (size / overlap), bins (size / 2 + 1) and overlap
  // published frames and chain membership (soemdsp/spectral/spec_chain.h). Gate and Contrast blend what goes out
  // with the Mix they are given, in double precision (their own blend below), so link.mix is not used.
  soemdsp::spectral::ChainLink link;

  void setSize(int n, int o) { size = n; overlap = o; hopSize = n / o; bins = n / 2 + 1; }
  void reset(bool forgetProfile = true) {
    soemdsp::spectral::hann_window(window, size, size);
    for (int i = 0; i < size; ++i) for (int c = 0; c < 2; ++c) input[c][i] = ola[c][i] = 0;
    for (int k = 0; k < bins; ++k) { binGain[k] = 0; power[k] = 0; }
    if constexpr (Gate) for (int k = 0; k < bins; ++k) { heldGain[k] = 0; holdAge[k] = 0; }
    for (auto& g : bandGain) g = 0;
    if (forgetProfile) { for (auto& p : noise) p = 0; learnedFrames = 0; profileRate = 0; }
    position = hop = samples = learnStart = 0; right = 0;
    lastRate = lastScale = -1; lastGain = __builtin_huge_val(); outputGain = 1; previousProfile = -1;
    ++link.epoch;
  }
  void configure(double rate, double scale) {
    if (lastRate == rate && lastScale == scale) return;
    if (lastRate != rate) {
      const double logRange = soemdsp_maths::dsp_ln(rate * 0.5 / 40);
      for (int k = 0; k < bins; ++k) {
        const double hz = rate * k / size;
        double index = hz <= 40 ? 0 : (regions - 1) * soemdsp_maths::dsp_ln(hz / 40) / logRange;
        if (index > regions - 1) index = regions - 1;
        bandIndex[k] = (int)index; bandFraction[k] = index - bandIndex[k];
      }
    }
    const double spacing = soemdsp_maths::dsp_ln(rate * 0.5 / 40) / (0.6931471805599453 * (regions - 1));
    for (int a = 0; a < regions; ++a) {
      double sum = 0;
      for (int b = 0; b < regions; ++b) {
        const double distance = spacing * (a - b);
        const double w = scale <= 0 ? (a == b ? 1 : 0)
          : soemdsp_maths::dsp_exp(-0.5 * distance * distance / (scale * scale));
        weights[a][b] = w; sum += w;
      }
      for (auto& w : weights[a]) w /= sum;
    }
    lastRate = rate; lastScale = scale;
  }
  // The gain decisions and the per-bin gain on re / im (both channels, stereo-linked). false = a non-finite bin.
  bool kernel(const Params& p, double rate) {
    for (int k = 0; k < bins; ++k) {
      double v = 0;
      for (int c = 0; c < 2; ++c) v += (double)re[c][k] * re[c][k] + (double)im[c][k] * im[c][k];
      if (!__builtin_isfinite(v)) return false;
      // Parseval normalization: sum of one-sided powers is mean stereo power (spec_scale.h).
      power[k] = soemdsp::spectral::bin_power_mean(v, k, size);
    }
    const double attack = p.attack > 0 ? soemdsp_maths::dsp_exp(-hopSize / (rate * p.attack * 0.001)) : 0;
    const double release = p.release > 0 ? soemdsp_maths::dsp_exp(-hopSize / (rate * p.release * 0.001)) : 0;
    if constexpr (Gate) {
      if (p.profile == 1 && samples - learnStart >= (unsigned long long)size) {
        profileRate = rate;
        ++learnedFrames;
        for (int k = 0; k < bins; ++k) noise[k] += (power[k] - noise[k]) / learnedFrames;
      }
      for (int k = 0; k < bins; ++k) {
        double threshold = p.threshold;
        if (p.profile == 2 && learnedFrames) threshold = db(noise[k]) + p.margin;
        const double delta = db(power[k]) - threshold;
        const double opening = p.knee > 0 ? unit((delta + 0.5 * p.knee) / p.knee)
          : (delta >= 0 ? 1 : 0);
        target[k] = amp(-p.depth * (1 - opening * opening * (3 - 2 * opening)));
        const bool bypass = p.profile == 1 || (p.profile == 2 && !learnedFrames);
        if (bypass || p.hold <= 0) { heldGain[k] = 0; holdAge[k] = 0; }
        else {
          // Peak hold is retriggered while above threshold; Release starts only
          // after the below-threshold age reaches the live Hold duration.
          if (delta >= 0) {
            if (target[k] > heldGain[k]) heldGain[k] = target[k];
            holdAge[k] = 0;
          } else {
            holdAge[k] += hopSize / rate;
            if (holdAge[k] >= p.hold * 0.001) heldGain[k] = 0;
          }
          if (heldGain[k] > target[k]) target[k] = heldGain[k];
        }
        if (bypass) target[k] = 1;
      }
      for (int k = 0; k < bins; ++k) {
        double sum = 0, norm = 0;
        for (int j = -2; j <= 2; ++j) if (k + j >= 0 && k + j < bins) {
          const double w = 3 - (j < 0 ? -j : j); sum += w * target[k + j]; norm += w;
        }
        const double linked = target[k] + unit(p.smooth) * (sum / norm - target[k]);
        const double desired = db(linked * linked);
        const double pole = desired > binGain[k] ? attack : release;
        binGain[k] = desired + pole * (binGain[k] - desired);
      }
    } else {
      configure(rate, p.scale);
      for (auto& v : bandPower) v = 0;
      for (int k = 0; k < bins; ++k) {
        const int a = bandIndex[k]; const double f = bandFraction[k];
        bandPower[a] += power[k] * (1 - f);
        if (a + 1 < regions) bandPower[a + 1] += power[k] * f;
      }
      double smoothed[regions], mean = 0;
      for (int a = 0; a < regions; ++a) {
        smoothed[a] = 0;
        for (int b = 0; b < regions; ++b) smoothed[a] += weights[a][b] * bandPower[b];
        mean += smoothed[a] / regions;
      }
      const double reference = db(mean);
      for (int a = 0; a < regions; ++a) {
        const double level = db(smoothed[a]);
        double desired = p.contrast * (level - reference);
        if (level > p.threshold) desired -= (1 - 1 / p.ratio) * (level - p.threshold);
        if (desired > p.boost) desired = p.boost;
        const double pole = desired < bandGain[a] ? attack : release;
        bandGain[a] = desired + pole * (bandGain[a] - desired);
      }
      for (int k = 0; k < bins; ++k) {
        const int a = bandIndex[k];
        binGain[k] = bandGain[a] + bandFraction[k] * (bandGain[a + (a + 1 < regions ? 1 : 0)] - bandGain[a]);
      }
    }
    for (int c = 0; c < 2; ++c) {
      for (int k = 0; k < bins; ++k) {
        const double gain = amp(binGain[k]);
        re[c][k] *= gain; im[c][k] *= gain;
        if (k > 0 && k < size / 2) { re[c][size - k] = re[c][k]; im[c][size - k] = -im[c][k]; }
      }
    }
    return true;
  }
  bool frame(const Params& p, double rate) {
    const bool keepIn = link.keepIn();
    for (int c = 0; c < 2; ++c) {
      // A chain member's frame comes in on the spectral cable (copy-in); the negative half is written below.
      if (!link.take(c, re[c], im[c], bins)) {
        soemdsp::spectral::stft_gather(re[c], im[c], input[c], window, position, size);
        transform(size, re[c], im[c], false);
      }
      link.keep(c, re[c], im[c], bins);
    }
    if (!link.kernelOff && !kernel(p, rate)) return false;
    const int j = link.begin();
    // Overlap-add gain of Hann analysis * Hann synthesis: the squared windows sum to 3 overlap / 8 (4x: 2 / 3).
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    for (int c = 0; c < 2; ++c) {
      if (keepIn) {
        // Spec jacks: in + Mix (processed - in); Mix 1 is the processed frame and Mix 0 the frame as it came, exactly. A chain member
        // resynthesises the same blend; a head keeps its time-domain dry / wet path, so its audio is unchanged.
        const double m = p.mix;
        const float* anRe = link.anRe[c]; const float* anIm = link.anIm[c];
        float* outRe = j >= 0 ? link.pubStream->re[j][c] : nullptr;
        float* outIm = j >= 0 ? link.pubStream->im[j][c] : nullptr;
        for (int k = 0; k < bins; ++k) {
          float vr = re[c][k], vi = im[c][k];
          if (link.kernelOff || m <= 0) { vr = anRe[k]; vi = anIm[k]; }
          else if (m < 1) { vr = (float)(anRe[k] + m * ((double)vr - anRe[k])); vi = (float)(anIm[k] + m * ((double)vi - anIm[k])); }
          if (outRe) { outRe[k] = vr; outIm[k] = vi; } // Output Gain comes after the overlap-add; the engine puts it on these frames
          if (link.member) {
            re[c][k] = vr; im[c][k] = vi;
            if (k > 0 && k < size / 2) { re[c][size - k] = vr; im[c][size - k] = -vi; }
          }
        }
      }
      transform(size, re[c], im[c], true);
      soemdsp::spectral::stft_overlap_add(ola[c], re[c], window, olaGain, position, size);
    }
    return true;
  }
  // The per-sample checks before a sample is processed. false = reset and output silence.
  bool begin(const Params& p, double rate) {
    if (!__builtin_isfinite(rate) || rate <= 100 || !__builtin_isfinite(p.ratio) || p.ratio <= 0) return false;
    if (lastRate > 0 && lastRate != rate) reset(true);
    if constexpr (Gate) {
      lastRate = rate;
      if (learnedFrames && profileRate != rate) { for (auto& n : noise) n = 0; learnedFrames = 0; profileRate = 0; }
      if (p.profile != previousProfile) {
        for (int k = 0; k < bins; ++k) { heldGain[k] = 0; holdAge[k] = 0; }
      }
      if (p.profile == 1 && previousProfile != 1) {
        for (auto& n : noise) n = 0;
        learnedFrames = 0; learnStart = samples;
      }
      previousProfile = p.profile;
    }
    if (p.gain != lastGain) { outputGain = amp(p.gain); lastGain = p.gain; }
    return true;
  }
  static bool finiteParams(const Params& p) {
    const double values[] = {p.contrast, p.scale, p.threshold, p.ratio,
      p.attack, p.release, p.boost, p.gain, p.mix, p.margin, p.depth, p.smooth, p.knee, p.hold};
    for (double v : values) if (!__builtin_isfinite(v)) return false;
    return true;
  }
  double tick(double left, double r, const Params& p, double rate) {
    if (!__builtin_isfinite(left) || !__builtin_isfinite(r) || !finiteParams(p) || !__builtin_isfinite(rate)) { reset(false); return 0; }
    if (!__builtin_isfinite((float)left) || !__builtin_isfinite((float)r)) { reset(false); return 0; }
    if (rate <= 100 || p.ratio <= 0) { reset(false); return 0; }
    begin(p, rate);
    const double dry[2] = {input[0][position], input[1][position]};
    const double wet[2] = {ola[0][position], ola[1][position]};
    ola[0][position] = ola[1][position] = 0;
    input[0][position] = (float)left; input[1][position] = (float)r; ++samples;
    if (++hop == hopSize) { hop = 0; if (!frame(p, rate)) { reset(false); return 0; } }
    position = (position + 1) % size;
    const double result = outputGain * (dry[0] + p.mix * (wet[0] - dry[0]));
    right = outputGain * (dry[1] + p.mix * (wet[1] - dry[1]));
    if (!__builtin_isfinite(result) || !__builtin_isfinite(right)) { reset(false); return 0; }
    return result;
  }
  // Chain member, one sample: the wet sample due now, then this sample's frame (when one arrived) into the overlap-add. Output Gain
  // applies to what this module outputs (its Out L / Out R), not to the frames it passes on.
  double chainTick(bool frameNow, const Params& p, double rate) {
    if (!finiteParams(p) || !begin(p, rate)) { reset(false); return 0; }
    const double wet[2] = {ola[0][position], ola[1][position]};
    ola[0][position] = ola[1][position] = 0;
    ++samples;
    if (frameNow && !frame(p, rate)) { reset(false); return 0; }
    position = (position + 1) % size;
    const double result = outputGain * wet[0];
    right = outputGain * wet[1];
    if (!__builtin_isfinite(result) || !__builtin_isfinite(right)) { reset(false); return 0; }
    return result;
  }
};

// Two engines, like Spectral Smear's two cores: an FFT Size or Overlap change warms the other engine for one window, then crossfades
// 50 ms (smoothstep) and swaps, so the edit never clicks. The delay changes when the crossfade ends. In a chain the two engines follow
// the head's two streams (engine s processes stream s), and the output crossfades on the head's own samples.
template<bool Gate> struct Dual {
  Engine<Gate> eng[2];
  int current, desiredSize, desiredOverlap, warm;
  double fade, right, rate;
  bool changing, chain;
  unsigned int slotEpoch[2];
  int slotSize[2], slotOverlap[2];
  soemdsp::spectral::SpecBus* out;

  void init() {
    desiredSize = defaultSize; desiredOverlap = defaultOverlap;
    for (auto& e : eng) { e.gateKnee = 6; e.gateHold = 0; e.setSize(defaultSize, defaultOverlap); e.reset(); }
    current = warm = 0; fade = right = rate = 0; changing = chain = false; out = nullptr;
  }
  void resetAll(bool forgetProfile) {
    for (auto& e : eng) e.reset(forgetProfile);
    changing = false; warm = 0; fade = 0;
  }
  void setKneeHold(double knee, double hold) { for (auto& e : eng) { e.gateKnee = knee; e.gateHold = hold; } }
  Engine<Gate>& active() { return eng[current]; }
  void beginChange() {
    Engine<Gate>& from = eng[current]; Engine<Gate>& to = eng[1 - current];
    to.setSize(desiredSize, desiredOverlap);
    to.reset(true);
    if constexpr (Gate) {
      // The learned noise profile follows the change: the same bins for an overlap-only change; for a new size each new bin takes the
      // old bin at the same frequency (one-sided bin power scales with old / new size, Parseval).
      if (from.learnedFrames) {
        const double scale = (double)from.size / to.size;
        for (int k = 0; k < to.bins; ++k) {
          const int a = (int)(k * scale);
          to.noise[k] = a < from.bins ? from.noise[a] * (to.size == from.size ? 1.0 : scale) : 0;
        }
        to.learnedFrames = from.learnedFrames; to.profileRate = from.profileRate;
      }
      to.previousProfile = from.previousProfile;
    }
    to.lastRate = from.lastRate;
    warm = to.size; fade = 0; changing = true;
  }
  void publishSetup(int i, double mix) {
    Engine<Gate>& e = eng[i];
    e.link.member = false; e.link.kernelOff = false;
    soemdsp::spectral::chain_publish_setup(e.link, out, i, e.size, e.overlap, mix);
  }
  double tick(double left, double r, const Params& p, double sr) {
    if (chain) { chain = false; for (auto& e : eng) { e.link.member = false; e.link.kernelOff = false; e.setSize(desiredSize, desiredOverlap); } resetAll(false); current = 0; }
    rate = sr;
    if (!changing && (eng[current].size != desiredSize || eng[current].overlap != desiredOverlap)) beginChange();
    publishSetup(current, p.mix);
    const int f = out ? out->sampleIndex : 0;
    const double a = eng[current].tick(left, r, p, sr);
    right = eng[current].right;
    if (out) { out->a[f] = (unsigned char)current; out->fade[f] = 0.0f; }
    if (!changing) { if (out) out->latency = eng[current].size; return a; }
    publishSetup(1 - current, p.mix);
    const double b = eng[1 - current].tick(left, r, p, sr);
    if (warm > 0) { --warm; if (out) out->latency = eng[current].size; return a; }
    const double g = soemdsp::spectral::dual_gain(fade);
    if (out) out->fade[f] = (float)g;
    const double y = a + g * (b - a);
    right += g * (eng[1 - current].right - right);
    fade += soemdsp::spectral::dual_fade_step(sr);
    if (fade >= 1) { current = 1 - current; changing = false; }
    if (out) out->latency = eng[current].size;
    return y;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample): chA / chB pick the channel of bus inA / inB
  // that feeds this module's left / right.
  double chainSample(const soemdsp::spectral::SpecBus& inA, int chA, const soemdsp::spectral::SpecBus* inB, int chB, int f,
                     const Params& p, double sr, bool bypass) {
    if (!chain) { chain = true; changing = false; slotEpoch[0] = slotEpoch[1] = ~0u; }
    rate = sr;
    const double y = soemdsp::spectral::chain_member_sample(eng, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, p.mix, bypass,
      right, [](Engine<Gate>& e, int n, int o) { e.setSize(n, o); e.reset(false); },
      [&](Engine<Gate>& e, bool frameNow) { return e.chainTick(frameNow, p, sr); });
    current = inA.a[f] & 1;
    return y;
  }
};

// Display tap (read-only), shared by Spectral Gate and Spectral Contrast: per-bin input
// power (one-sided, Parseval-normalized, the same units as Threshold) and the
// per-bin gain in dB the audio applies, of the running engine. bins = size / 2 + 1, bin k is at
// k * rate / size. frames counts analysis hops (changes when new data exists).
template<class D> inline const double* display_power(D* s) { return s ? s->active().power : nullptr; }
template<class D> inline const double* display_gain(D* s) { return s ? s->active().binGain : nullptr; }
template<class D> inline double display_rate(D* s) { return s && s->active().lastRate > 0 ? s->active().lastRate : 0; }
template<class D> inline double display_frames(D* s) { return s ? (double)(s->active().samples / s->active().hopSize) : 0; }
template<class D> inline int display_bins(D* s) { return s ? s->active().bins : defaultSize / 2 + 1; }
template<class D> inline double display_size(D* s) { return s ? s->active().size : defaultSize; }

template<bool Gate> struct Pool {
  static constexpr int capacity = 64;
  static inline Dual<Gate>* items[capacity]{};
  static Dual<Gate>* get(int h) { return h > 0 && h <= capacity ? items[h - 1] : nullptr; }
  static int create() {
    for (int i = 0; i < capacity; ++i) if (!items[i]) {
      auto* s = static_cast<Dual<Gate>*>(soemdsp::memory_pool::alloc(sizeof(Dual<Gate>)));
      if (!s) return 0;
      s->init(); items[i] = s; return i + 1;
    }
    return 0;
  }
  static void destroy(int h) { if (auto* s = get(h)) { soemdsp::memory_pool::release(s); items[h - 1] = nullptr; } }
};
}
