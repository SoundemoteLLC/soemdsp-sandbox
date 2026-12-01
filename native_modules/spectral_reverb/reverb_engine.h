#pragma once
// Spectral Reverb engine: a long diffuse tail without a feedback delay network. Per STFT frame and bin, the input's power
// (after an optional pre-delay of whole hops and a Build swell) is added into an energy store that decays exponentially; the
// tail is that energy resynthesised at a phase per bin that evolves continuously (every bin treated alike): it advances at the
// bin's tracked frequency (the input's phase advance per frame, averaged) and is pulled to the input's phase while the input feeds
// the tail, so the bins of one tone stay aligned and a held note's tail is one steady sinusoid. Motion adds a random frequency
// drift to every bin, redrawn at a rate set in Hz: the tail then shimmers and warbles at that rate for tones and noise alike, at
// any FFT Size, and at the top of its range the phase is a fresh random draw every frame, the wash of a random-phase reverb.
// Damping shortens the decay of the high bins inside the decay itself (air-absorption shape), so the tail darkens
// as it rings out. Hold stops the decay. The cost does not grow with Decay: the state is a fixed set of per-bin arrays.
#include <soemdsp/math/analog_filter_trig.h>
#include <soemdsp/math/atan2.h>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/scalar_helpers.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>

namespace soemdsp_spectral_reverb {
constexpr int maximum = 16384, maxBins = maximum / 2 + 1;
// Pre-delay history: power frames x bins per channel. 557056 holds 300 ms at 192 kHz plus the half-window alignment at every
// FFT Size and Overlap (frames x bins is about delay samples x Overlap / 2; worst case 16384 at 16x: 67 frames x 8193 bins).
constexpr int preStorage = 557056;
constexpr double holdCeilingSeconds = 60; // Hold: a band can be raised up to what a decay this long sustains
constexpr double ln10 = 2.302585092994046;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;

struct Settings {
  double decay = 4, damping = .6, dampHz = 2500, preDelayMs = 20, buildMs = 60, width = 1, motion = 0, rate = 48000;
  bool hold = false;
  bool operator==(const Settings& o) const {
    return decay == o.decay && damping == o.damping && dampHz == o.dampHz && preDelayMs == o.preDelayMs && buildMs == o.buildMs
      && width == o.width && motion == o.motion && rate == o.rate && hold == o.hold;
  }
};

// Decay-time multiplier of a bin at f Hz: 1 below the Damping Frequency, falling towards 1 - Damping above it
// (f^2 / (f^2 + fc^2), the shape of air absorption). Floor 2% so no bin stops ringing at once.
inline double damping_multiplier(double f, double damping, double fc) {
  const double s = f * f / (f * f + fc * fc);
  const double m = 1 - damping * s;
  return m < .02 ? .02 : m;
}
// Power kept per hop for a 60 dB decay over t seconds.
inline double hop_keep(double hopSeconds, double t) { return soemdsp_maths::dsp_exp(-6 * ln10 * hopSeconds / t); }

// Phase in turns folded to [-0.5, 0.5).
inline float wrap_half(float x) { return x - __builtin_floorf(x + .5f); }
// The tracked frequency of a bin is the input's phase advance per frame, averaged over this many windows.
constexpr float trackWindows = 12;
constexpr int gainSteps = 16;

struct Core {
  float input[2][maximum], ola[2][maximum], window[maximum];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; // the shared FFT scratch (spec_scratch.h): working frame, not state
  float energy[2][maxBins];  // the tail: accumulated power per bin
  float swell[2][maxBins];   // Build: the injected power, smoothed
  float pre[2][preStorage];  // pre-delay: past input power frames
  float holdAcc[2][maxBins]; // holding: what a 60 s decay would hold now (a band is raised to it, never lowered)
  float keep[maxBins];       // power kept per hop (1 while holding)
  float keepHold[maxBins];   // power kept per hop by the 60 s decay Hold raises bands towards
  float inPhase[2][maxBins]; // this frame's input phase per bin (turns)
  float prevIn[2][maxBins];  // the previous frame's
  float psi[maxBins];        // the tracked phase per bin (turns): advances at the tracked frequency, pulled to the input's phase
  float offset[maxBins];     // the right channel's phase offset from the left per bin (turns, +-0.5), fixed
  float detune[maxBins];     // Motion: the phase the bin has drifted by (turns)
  float drift[maxBins];      // Motion: the bin's frequency drift, -1 .. 1 of the span Motion allows, redrawn at random
  float avgRe[maxBins], avgIm[maxBins]; // average of the phase advance's deviation from the bin centre, as a unit phasor
  float coherentGain[gainSteps + 1]; // power of overlap-added frames whose phases agree with probability rho (rho = step / 16), re rho = 0
  int size, overlap, position, hop, cursor, written, samples, preFrames;
  float inject, buildCoef, outScale, width, driftSpan, driftRedraw, levelGain, averaging;
  bool holding, fault;
  Settings applied;
  bool dirty;
  unsigned int rng;
  double right;
  soemdsp::spectral::ChainLink link;

  void reset(int n) {
    size = n; position = hop = cursor = written = samples = preFrames = 0; right = 0; fault = false; dirty = true; holding = false;
    rng = 0x9e3779b9u ^ (unsigned int)n;
    ++link.epoch;
    soemdsp::spectral::hann_window(window, n, maximum);
    for (int j = 0; j < maximum; ++j) input[0][j] = input[1][j] = ola[0][j] = ola[1][j] = 0;
    for (int k = 0; k < maxBins; ++k) {
      energy[0][k] = energy[1][k] = swell[0][k] = swell[1][k] = holdAcc[0][k] = holdAcc[1][k] = 0;
      inPhase[0][k] = inPhase[1][k] = prevIn[0][k] = prevIn[1][k] = avgRe[k] = avgIm[k] = 0;
      psi[k] = random01(); offset[k] = random01() - .5f; detune[k] = 0; drift[k] = 0;
    }
    build_coherent_gain();
    // The pre-delay ring is not cleared: `written` keeps frames that were never written out of reach.
  }
  int frameCapacity() const { return preStorage / (size / 2 + 1); }
  // Level of frames that carry on the same phase against frames whose phases never agree. Random frames add as power (the
  // calibration of outScale). Frames of one steady sinusoid per bin add as amplitude, so their sum is louder: with w_i the
  // synthesis window of frame i at a position inside the hop, the power is the sum over frame pairs (i, j) of A_ij w_i w_j
  // against the sum of w_i^2, where A_ij is how well the two frames agree. Motion drifts the phase by up to +-span turns per
  // frame, so frames d hops apart agree by sin(2 pi d span) / (2 pi d span) (the mean of cos over that spread), and by zero
  // from half a turn per frame. coherentGain[t] is that power for span = t / 32 turns per frame, averaged over the positions
  // inside a hop, relative to random frames.
  void build_coherent_gain() {
    const int step = size / overlap, positions = step < 16 ? step : 16;
    double sums[gainSteps + 1], base = 0;
    for (int t = 0; t <= gainSteps; ++t) sums[t] = 0;
    for (int q = 0; q < positions; ++q) {
      const int n = q * step / positions;
      for (int i = 0; i < overlap; ++i) {
        const double wi = window[n + i * step];
        base += wi * wi;
        for (int j = 0; j < overlap; ++j) {
          const double product = wi * window[n + j * step];
          const int lag = i > j ? i - j : j - i;
          for (int t = 0; t <= gainSteps; ++t) {
            const double x = 2 * soemdsp_maths::kPi * lag * (double)t / (2 * gainSteps);
            sums[t] += product * (x < 1e-9 ? 1.0 : soemdsp_maths::dsp_sin(x) / x);
          }
        }
      }
    }
    for (int t = 0; t <= gainSteps; ++t) coherentGain[t] = (float)(sums[t] / base);
  }
  float random01() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return (float)(rng >> 8) * (1.0f / 16777216.0f); }

  void coefficients(const Settings& s) {
    const int count = size / 2 + 1, step = size / overlap;
    const double hopSeconds = (double)step / s.rate;
    for (int k = 0; k < count; ++k) {
      const double m = damping_multiplier((double)k * s.rate / size, s.damping, s.dampHz);
      keep[k] = s.hold ? 1.0f : (float)hop_keep(hopSeconds, s.decay * m);
      keepHold[k] = (float)hop_keep(hopSeconds, holdCeilingSeconds * m);
    }
    if (s.hold && !holding) // entering Hold: the 60 s store starts from the tail as it is
      for (int c = 0; c < 2; ++c) for (int k = 0; k < count; ++k) holdAcc[c][k] = energy[c][k];
    // Injection: a sustained input reaches its own power at Decay 1 s (every doubling of Decay adds 3 dB); one hit's tail
    // starts at the same level whatever the Decay.
    inject = (float)(1 - hop_keep(hopSeconds, 1.0));
    buildCoef = s.buildMs <= 0 ? 1.0f : (float)(1 - soemdsp_maths::dsp_exp(-hopSeconds * 1000 / s.buildMs));
    // Random-phase frames add up as power across the overlap: the overlap-add of `overlap` of them has 1 / overlap of the
    // power the frames carry, so the magnitude is scaled by sqrt(overlap) (white noise in = the same power out at Decay 1 s).
    outScale = (float)__builtin_sqrt((double)overlap);
    width = (float)soemdsp::math::clamp01(s.width);
    // Motion: every bin drifts in frequency by up to +-Motion Hz around its tracked frequency, the amount redrawn at random
    // Motion times a second. Neighbouring bins then beat at a rate set by Motion, not by the bin spacing. From half a turn of
    // drift per frame the phase is a fresh random draw every frame.
    const double span = s.motion * hopSeconds;
    driftSpan = (float)span; driftRedraw = (float)(span > 1 ? 1 : span);
    const double position01 = (span > .5 ? .5 : span) * 2 * gainSteps;
    const int stepIndex = (int)position01;
    const double part = position01 - stepIndex;
    const double power = stepIndex >= gainSteps ? coherentGain[gainSteps] : coherentGain[stepIndex] + part * (coherentGain[stepIndex + 1] - coherentGain[stepIndex]);
    levelGain = (float)(1.0 / __builtin_sqrt(power));
    averaging = 1.0f / (trackWindows * overlap);
    // A random-phase frame spreads its energy over the whole window, centred on the window's middle, so the wet path waits
    // half a window (Overlap / 2 hops) more: Pre-Delay 0 starts the tail with the dry signal instead of half a window early.
    int d = (int)(s.preDelayMs * .001 * s.rate / step + .5) + overlap / 2;
    const int cap = frameCapacity() - 1;
    preFrames = d < 0 ? 0 : d > cap ? cap : d;
    holding = s.hold;
    applied = s; dirty = false;
  }

  bool frame(const Settings& s) {
    if (dirty || !(applied == s)) coefficients(s);
    const int count = size / 2 + 1, frames = frameCapacity();
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    const int pubIndex = link.begin();
    const int slot = cursor * count, back = ((cursor - preFrames) % frames + frames) % frames * count;
    const bool reach = preFrames <= written;
    // Pass 1: each channel's frame in; its power into the pre-delay ring and its phase kept for the tracker.
    for (int c = 0; c < 2; ++c) {
      if (!link.take(c, re, im, count)) {
        soemdsp::spectral::stft_gather(re, im, input[c], window, position, size);
        transform(size, re, im, false);
      }
      link.keep(c, re, im, count);
      if (link.member && link.kernelOff) { // a bypassed chain member: the frames pass through
        link.finish(c, pubIndex, re, im, size);
        transform(size, re, im, true);
        soemdsp::spectral::stft_overlap_add(ola[c], re, window, olaGain, position, size);
        continue;
      }
      float* ring = pre[c];
      for (int k = 0; k < count; ++k) {
        const float p = re[k] * re[k] + im[k] * im[k];
        ring[slot + k] = p;
        inPhase[c][k] = p > 1e-24f ? (float)(soemdsp::math::atan2_approx(im[k], re[k]) * (1.0 / (2 * soemdsp_maths::kPi)))
                                   : prevIn[c][k] + (float)(k % overlap) / overlap; // silent: assume the bin-centre advance
      }
    }
    if (link.member && link.kernelOff) return true;
    // Pass 2: per bin, the energy store of both channels, then the shared phase: the tracked frequency, the pull to the
    // input's phase, and Motion's drift.
    for (int k = 0; k < count; ++k) {
      float add[2], v[2];
      for (int c = 0; c < 2; ++c) {
        const float p = pre[c][slot + k];
        const float delayed = preFrames == 0 ? p : reach ? pre[c][back + k] : 0.0f;
        float& w = swell[c][k];
        w += buildCoef * (delayed - w);
        add[c] = inject * w;
        float& e = energy[c][k];
        float x;
        if (holding) { const float a = holdAcc[c][k] * keepHold[k] + add[c]; holdAcc[c][k] = a; x = e > a ? e : a; }
        else x = e * keep[k] + add[c];
        if (x < 1e-30f) x = 0;
        if (!__builtin_isfinite(x)) return false;
        e = x; v[c] = x;
      }
      const int lead = pre[0][slot + k] >= pre[1][slot + k] ? 0 : 1; // the louder channel's phase is tracked
      const float share = v[lead] > 1e-30f ? add[lead] / v[lead] : 0.0f; // how much of the tail the input is feeding
      const float centre = (float)(k % overlap) / overlap; // advance of a sinusoid at the bin centre, in turns per frame
      const float deviation = wrap_half(inPhase[lead][k] - prevIn[lead][k] - centre);
      double sn, cs;
      soemdsp_maths::dsp_sin_cos_turns(deviation, &sn, &cs);
      const float rate = share < averaging ? share : averaging;
      avgRe[k] += rate * ((float)cs - avgRe[k]); avgIm[k] += rate * ((float)sn - avgIm[k]);
      const float length = __builtin_sqrtf(avgRe[k] * avgRe[k] + avgIm[k] * avgIm[k]);
      float next = psi[k] + centre + (length > 1e-6f ? (float)(soemdsp::math::atan2_approx(avgIm[k], avgRe[k]) * (1.0 / (2 * soemdsp_maths::kPi))) : 0.0f);
      next += share * wrap_half(inPhase[lead][k] - next); // locked to the input while it feeds the tail
      psi[k] = next - __builtin_floorf(next);
      if (random01() < driftRedraw) drift[k] = 2 * random01() - 1;
      const float moved = detune[k] + drift[k] * driftSpan; detune[k] = moved - __builtin_floorf(moved);
    }
    for (int c = 0; c < 2; ++c) { for (int k = 0; k < count; ++k) prevIn[c][k] = inPhase[c][k]; }
    // Pass 3: resynthesis: the energy's magnitude at the tail's phase (the right channel's offset by Width).
    for (int c = 0; c < 2; ++c) {
      const float* e = energy[c];
      for (int k = 0; k < count; ++k) {
        const float mag = __builtin_sqrtf(e[k]) * outScale * levelGain;
        const float turns = psi[k] + detune[k] + (c == 0 ? 0.0f : width * offset[k]);
        if (k == 0 || k == count - 1) { re[k] = wrap_half(turns) > -.25f && wrap_half(turns) < .25f ? mag : -mag; im[k] = 0; continue; }
        double sn, cs;
        soemdsp_maths::dsp_sin_cos_turns(turns, &sn, &cs);
        re[k] = mag * (float)cs; im[k] = mag * (float)sn;
        re[size - k] = re[k]; im[size - k] = -im[k];
      }
      link.finish(c, pubIndex, re, im, size);
      transform(size, re, im, true);
      soemdsp::spectral::stft_overlap_add(ola[c], re, window, olaGain, position, size);
    }
    cursor = (cursor + 1) % frames; if (written < frames - 1) ++written;
    return true;
  }
  double tick(double l, double r, const Settings& s) {
    const double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    input[0][position] = (float)l; input[1][position] = (float)r;
    if (++hop == size / overlap) { hop = 0; if (!frame(s)) { reset(size); fault = true; return 0; } }
    if (samples < 1000000000) ++samples;
    position = (position + 1) % size; return out;
  }
  // A chain member's sample: the same timing as tick, with the frame (when the head analysed one this sample) from the cable.
  double chainTick(bool frameNow, const Settings& s) {
    const double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    if (frameNow && !frame(s)) { reset(size); fault = true; return 0; }
    if (samples < 1000000000) ++samples;
    position = (position + 1) % size; return out;
  }
  // Carry another core's tail over on an FFT Size / Overlap change: the energy and swell, read at the same frequencies.
  // A frame's power grows with its window (sum of the window squared), so the values are scaled by the size ratio.
  void inherit(const Core& from) {
    const int count = size / 2 + 1, fromCount = from.size / 2 + 1;
    const double ratio = (double)size / from.size, toFrom = (double)from.size / size;
    for (int c = 0; c < 2; ++c)
      for (int k = 0; k < count; ++k) {
        const double x = k * toFrom;
        int i = (int)x; const double t = x - i;
        if (i >= fromCount - 1) { i = fromCount - 1; }
        const int j = i + 1 < fromCount ? i + 1 : i;
        energy[c][k] = (float)(ratio * (from.energy[c][i] + t * (from.energy[c][j] - from.energy[c][i])));
        swell[c][k] = (float)(ratio * (from.swell[c][i] + t * (from.swell[c][j] - from.swell[c][i])));
      }
  }
};

struct State {
  Core cores[2]; Settings settings;
  float dry[2][maximum + 1];
  int dryPosition, current, desired, warm, desiredOverlap;
  bool changing, chain;
  double fade, right, error;
  soemdsp::spectral::SpecBus* out; // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2]; int slotSize[2], slotOverlap[2];
  void reset() {
    for (auto& c : cores) { c.link.clear(); c.overlap = desiredOverlap; c.reset(desired); }
    chain = false;
    for (auto& c : dry) for (auto& v : c) v = 0;
    dryPosition = current = warm = 0; changing = false; fade = right = error = 0;
  }
  void initialize() { soemdsp::spectral::fft_prepare(); settings = Settings{}; desired = 2048; desiredOverlap = 4; out = nullptr; for (auto& c : cores) c.link.epoch = 0; reset(); } // the pool hands out raw memory
  double dryAt(int channel, int delay) const { return dry[channel][(dryPosition + maximum + 1 - delay) % (maximum + 1)]; }
  double tick(double l, double r, double mix) {
    if (!__builtin_isfinite(l) || !__builtin_isfinite(r) || !__builtin_isfinite(mix)
      || !__builtin_isfinite((float)l) || !__builtin_isfinite((float)r)) { reset(); error = 1; return 0; }
    if (chain) reset(); // leaving a chain starts this module's own analysis afresh
    if (!changing && (cores[current].size != desired || cores[current].overlap != desiredOverlap)) {
      Core& next = cores[1 - current];
      next.overlap = desiredOverlap; next.reset(desired); next.inherit(cores[current]);
      changing = true; fade = 0; warm = desired;
    }
    using namespace soemdsp::spectral;
    chain_publish_setup(cores[current].link, out, current, cores[current].size, cores[current].overlap, mix);
    const double a = cores[current].tick(l, r, settings);
    double b = 0, published = 0;
    if (changing) {
      chain_publish_setup(cores[1 - current].link, out, 1 - current, cores[1 - current].size, cores[1 - current].overlap, mix);
      b = cores[1 - current].tick(l, r, settings);
    }
    if (cores[current].fault || (changing && cores[1 - current].fault)) error = 1;
    mix = soemdsp::math::clamp01(mix);
    const double da = dryAt(0, cores[current].size), dar = dryAt(1, cores[current].size);
    const int followed = current;
    double y = da + mix * (a - da); right = dar + mix * (cores[current].right - dar);
    if (changing) {
      if (warm > 0) --warm;
      else {
        const double db = dryAt(0, cores[1 - current].size), dbr = dryAt(1, cores[1 - current].size);
        const double next = db + mix * (b - db), nextr = dbr + mix * (cores[1 - current].right - dbr), g = dual_gain(fade);
        y += g * (next - y); right += g * (nextr - right); published = g;
        fade += dual_fade_step(settings.rate); if (fade >= 1) { current = 1 - current; changing = false; }
      }
    }
    chain_publish_mix(out, followed, published, cores[current].size);
    dry[0][dryPosition] = (float)l; dry[1][dryPosition] = (float)r; dryPosition = (dryPosition + 1) % (maximum + 1);
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); error = 1; return 0; }
    return y;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample).
  double chainSample(const soemdsp::spectral::SpecBus& inA, int chA, const soemdsp::spectral::SpecBus* inB, int chB, int f, double mix, bool bypass) {
    using namespace soemdsp::spectral;
    if (!chain) { chain = true; changing = false; slotEpoch[0] = slotEpoch[1] = ~0u; slotSize[0] = slotSize[1] = slotOverlap[0] = slotOverlap[1] = 0; }
    if (!__builtin_isfinite(mix)) { reset(); error = 1; return 0; }
    const double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, soemdsp::math::clamp01(mix), bypass, right,
      [](Core& c, int n, int ov) { c.overlap = ov; c.reset(n); },
      [this](Core& c, bool frameNow) { return c.chainTick(frameNow, settings); });
    current = inA.a[f] & 1;
    if (cores[0].fault || cores[1].fault) error = 1;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); error = 1; return 0; }
    return y;
  }
};
}  // namespace soemdsp_spectral_reverb