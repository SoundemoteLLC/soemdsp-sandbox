#pragma once
// Spectral Reverb engine: a long diffuse tail without a feedback delay network. Per STFT frame and bin, the input's power
// (after an optional pre-delay of whole hops and a Build swell) is added into an energy store that decays exponentially.
// Damping shortens the decay of the high bins inside the decay itself (air-absorption shape), so the tail darkens as it
// rings out. Hold stops the decay. Resynthesis smears each bin's energy across a Gaussian whose width is Spread x ERB(f)
// (one ERB is about one critical band; 0 leaves the bins unsmeared), then gives every frame a fresh random phase, so a
// tone decays as a band of hiss rather than a warbling sinusoid and noise does not ring at the window length. Width
// offsets the right channel's phase from the left. The smear is energy-preserving (source-normalised). The cost does not
// grow with Decay: the state is a fixed set of per-bin arrays.
#include <soemdsp/math/analog_filter_trig.h>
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
// Uniform ERB-number (Cam) grid for the Spread smear: enough points that 4 ERB is still a smooth kernel.
constexpr int maxCam = 512;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;

// Moore and Glasberg ERB (Hz) and ERB-number (Cam). 1 Cam unit is about 1 ERB, so a constant-width Gaussian on a
// uniform Cam grid has FWHM = Spread x ERB(f) in Hz.
inline double erb_number(double f) { return 21.4 * soemdsp_maths::dsp_ln(0.00437 * f + 1.0) / ln10; }

struct Settings {
  double decay = 4, damping = .6, dampHz = 2500, preDelayMs = 0, buildMs = 60, width = 1, spread = 1, rate = 48000;
  bool hold = false;
  bool operator==(const Settings& o) const {
    return decay == o.decay && damping == o.damping && dampHz == o.dampHz && preDelayMs == o.preDelayMs && buildMs == o.buildMs
      && width == o.width && spread == o.spread && rate == o.rate && hold == o.hold;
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

struct Core {
  float input[2][maximum], ola[2][maximum], window[maximum];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; // the shared FFT scratch (spec_scratch.h): working frame, not state
  float energy[2][maxBins];  // the tail: accumulated power per bin
  float swell[2][maxBins];   // Build: the injected power, smoothed
  float pre[2][preStorage];  // pre-delay: past input power frames
  float holdAcc[2][maxBins]; // holding: what a 60 s decay would hold now (a band is raised to it, never lowered)
  float keep[maxBins];       // power kept per hop (1 while holding)
  float keepHold[maxBins];   // power kept per hop by the 60 s decay Hold raises bands towards
  float offset[maxBins];     // the right channel's phase offset from the left per bin (turns, +-0.5), fixed
  float smeared[2][maxBins]; // resynthesis: energy after the Spread smear (the store itself is unsmeared)
  float phaseBase[maxBins];  // the shared random phase of this frame, in turns
  float cam[maxCam], camOut[maxCam]; // Spread: scatter / blurred energy on the ERB-number grid
  float smearK[maxCam];      // unnormalised Gaussian taps, index = |delta cam|
  int scatterI[maxBins];     // bin k -> cam index + fraction (scatter and gather share this map)
  float scatterT[maxBins];
  int size, overlap, position, hop, cursor, written, samples, preFrames, camCount, smearRadius, silentIn;
  float inject, buildCoef, outScale, width;
  bool smearOn, holding, fault;
  Settings applied;
  bool dirty;
  unsigned int rng;
  double right;
  soemdsp::spectral::ChainLink link;

  void reset(int n) {
    size = n; position = hop = cursor = written = samples = preFrames = silentIn = 0; right = 0; fault = false; dirty = true; holding = false;
    rng = 0x9e3779b9u ^ (unsigned int)n;
    ++link.epoch;
    soemdsp::spectral::hann_window(window, n, maximum);
    for (int j = 0; j < maximum; ++j) input[0][j] = input[1][j] = ola[0][j] = ola[1][j] = 0;
    for (int k = 0; k < maxBins; ++k) {
      energy[0][k] = energy[1][k] = swell[0][k] = swell[1][k] = holdAcc[0][k] = holdAcc[1][k] = 0;
      offset[k] = random01() - .5f;
    }
    // The pre-delay ring is not cleared: `written` keeps frames that were never written out of reach.
  }
  int frameCapacity() const { return preStorage / (size / 2 + 1); }
  // Skip STFT frame() when the input window and the tail stores are already
  // all zero. OLA still drains in tick(). Resume on the first non-zero input.
  bool storesSilent() const {
    // Same 1e-30 floor frame() already snaps energy to. A leftover swell/pre
    // denormal would not produce audible (or even exact non-zero) output.
    const int count = size / 2 + 1;
    auto gone = [](float x) { return x < 1e-30f; };
    for (int c = 0; c < 2; ++c)
      for (int k = 0; k < count; ++k)
        if (!gone(energy[c][k]) || !gone(swell[c][k]) || !gone(holdAcc[c][k])) return false;
    if (written <= 0) return true;
    const int frames = frameCapacity();
    const int used = written + 1;
    for (int c = 0; c < 2; ++c)
      for (int f = 0; f < used && f < frames; ++f) {
        const float* row = pre[c] + f * count;
        for (int k = 0; k < count; ++k) if (!gone(row[k])) return false;
      }
    return true;
  }
  float random01() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return (float)(rng >> 8) * (1.0f / 16777216.0f); }

  void prepareSmear(const Settings& s) {
    const int count = size / 2 + 1;
    const double nyquist = s.rate * 0.5;
    const double e0 = erb_number(0), e1 = erb_number(nyquist), span = e1 - e0;
    int n = 8 * (int)__builtin_ceil(span > 0 ? span : 1) + 1;
    if (n > maxCam) n = maxCam;
    if (n < 32) n = 32;
    camCount = n;
    for (int k = 0; k < count; ++k) {
      const double e = erb_number((double)k * s.rate / size);
      const double pos = span > 1e-12 ? (e - e0) / span * (camCount - 1) : 0;
      int i = (int)pos;
      if (i < 0) i = 0;
      if (i >= camCount - 1) { scatterI[k] = camCount - 1; scatterT[k] = 0; }
      else { scatterI[k] = i; scatterT[k] = (float)(pos - i); }
    }
    smearOn = s.spread > 1e-6;
    if (!smearOn) { smearRadius = 0; return; }
    const double pointsPerErb = span > 1e-12 ? (camCount - 1) / span : 1;
    const double sigma = s.spread * pointsPerErb / 2.3548200450309493; // FWHM = Spread ERB, 2 sqrt(2 ln 2)
    int r = (int)__builtin_ceil(3.0 * sigma);
    if (r < 1) r = 1;
    if (r > camCount - 1) r = camCount - 1;
    smearRadius = r;
    const double inv = 1.0 / (sigma * sigma);
    for (int d = 0; d <= r; ++d) smearK[d] = (float)soemdsp_maths::dsp_exp(-0.5 * (double)d * d * inv);
  }

  // Energy-preserving smear: scatter bins onto the Cam grid, source-normalised Gaussian blur, gather back.
  void smearBand(const float* src, float* dest, int count) {
    if (!smearOn) { for (int k = 0; k < count; ++k) dest[k] = src[k]; return; }
    for (int j = 0; j < camCount; ++j) cam[j] = camOut[j] = 0;
    for (int k = 0; k < count; ++k) {
      const int i = scatterI[k];
      const float t = scatterT[k], e = src[k];
      cam[i] += e * (1.f - t);
      if (i + 1 < camCount) cam[i + 1] += e * t;
    }
    const int r = smearRadius;
    for (int i = 0; i < camCount; ++i) {
      if (cam[i] <= 0) continue;
      const int lo = i - r < 0 ? 0 : i - r;
      const int hi = i + r > camCount - 1 ? camCount - 1 : i + r;
      float wsum = 0;
      for (int j = lo; j <= hi; ++j) wsum += smearK[j >= i ? j - i : i - j];
      const float scale = wsum > 1e-20f ? cam[i] / wsum : 0;
      for (int j = lo; j <= hi; ++j) camOut[j] += scale * smearK[j >= i ? j - i : i - j];
    }
    // Sample the Cam grid at every bin (the inverse of the scatter map) and scale so total energy is kept.
    // Depositing only at cam-point bin frequencies would leave holes above ~1.5 kHz at 2048/4x (a comb).
    float energyIn = 0, energyOut = 0;
    for (int j = 0; j < camCount; ++j) energyIn += camOut[j];
    for (int k = 0; k < count; ++k) {
      const int i = scatterI[k];
      const float u = scatterT[k];
      const float e = camOut[i] * (1.f - u) + (i + 1 < camCount ? camOut[i + 1] * u : 0);
      dest[k] = e; energyOut += e;
    }
    if (energyOut > 1e-30f && energyIn != energyOut) {
      const float scale = energyIn / energyOut;
      for (int k = 0; k < count; ++k) dest[k] *= scale;
    }
  }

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
    prepareSmear(s);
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
    // Pass 1: each channel's frame in; its power into the pre-delay ring.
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
      for (int k = 0; k < count; ++k) ring[slot + k] = re[k] * re[k] + im[k] * im[k];
    }
    if (link.member && link.kernelOff) return true;
    // Pass 2: the energy store of both channels (unchanged by Spread).
    for (int k = 0; k < count; ++k) {
      for (int c = 0; c < 2; ++c) {
        const float delayed = preFrames == 0 ? pre[c][slot + k] : reach ? pre[c][back + k] : 0.0f;
        float& w = swell[c][k];
        w += buildCoef * (delayed - w);
        const float add = inject * w;
        float& e = energy[c][k];
        float x;
        if (holding) { const float a = holdAcc[c][k] * keepHold[k] + add; holdAcc[c][k] = a; x = e > a ? e : a; }
        else x = e * keep[k] + add;
        if (x < 1e-30f) x = 0;
        if (!__builtin_isfinite(x)) return false;
        e = x;
      }
    }
    // Pass 3: Spread smear, then a fresh random phase (the right channel offset by Width).
    for (int c = 0; c < 2; ++c) smearBand(energy[c], smeared[c], count);
    for (int k = 0; k < count; ++k) phaseBase[k] = random01();
    for (int c = 0; c < 2; ++c) {
      for (int k = 0; k < count; ++k) {
        const float mag = __builtin_sqrtf(smeared[c][k]) * outScale;
        const float turns = phaseBase[k] + (c == 0 ? 0.0f : width * offset[k]);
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
    if (l == 0.0 && r == 0.0) { if (silentIn < 1000000000) ++silentIn; } else silentIn = 0;
    if (++hop == size / overlap) {
      hop = 0;
      // Bit-identical on silence: skipping frame() of a zero window with a zero
      // store does not write into OLA. A later non-zero sample resumes frame().
      if (!(silentIn >= size && storesSilent()) && !frame(s)) { reset(size); fault = true; return 0; }
    }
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
