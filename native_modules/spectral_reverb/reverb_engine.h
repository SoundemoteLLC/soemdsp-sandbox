#pragma once
// Spectral Reverb engine: a long diffuse tail without a feedback delay network. Per STFT frame and bin, the input's power
// (after an optional pre-delay of whole hops and a Build swell) is added into an energy store that decays exponentially.
// Damping shortens the decay of the high bins inside the decay itself (air-absorption shape), so the tail darkens as it
// rings out. Hold stops the decay. Resynthesis smears each bin's energy across a Gaussian whose width is Spread x ERB(f)
// (one ERB is about one critical band; 0 is the limit of a vanishingly small width: each bin keeps its own energy), then gives every frame a fresh random phase, so a
// tone decays as a band of hiss rather than a warbling sinusoid and noise does not ring at the window length. Width
// offsets the right channel's phase from the left. The smear is energy-preserving (source-normalised).
// Diffusion: a Schroeder allpass chain (8 stages, ~11-140 ms, decorrelated L/R when Width > 0) on the wet tail only,
// before Mix; 0 skips it, and the knob scales both how much and how long. Split: a smoothed, hysteretic tonal/noisy
// classifier; tonal energy is resynthesised phase-continuously (tracked instantaneous frequency, no Spread) and noisy
// energy keeps Spread + random phase; the last decision is held once input goes quiet, so a harmonic keeps ringing in
// the tail. 0 is all-noisy (the current behaviour). The cost does not grow with Decay: the state is a fixed set of per-bin arrays.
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
// Uniform ERB-number (Cam) grid for the Spread smear: enough points that 4 ERB is still a smooth kernel.
constexpr int maxCam = 512;
// Split: the tracked frequency of a bin is the input's phase advance per frame, averaged over this many windows.
constexpr float trackWindows = 12;
constexpr int gainSteps = 16;
// Diffusion: 8 Schroeder allpasses, delays in the ~11-140 ms range (coprime-ish), a second set for the right channel.
// 32768 samples is 171 ms at 192 kHz, so the longest tap is not clipped at the engine's highest rate.
constexpr int diffStages = 8, diffMaxDelay = 32768;
constexpr double diffMsL[diffStages] = {11.3, 17.9, 29.3, 43.7, 61.3, 79.1, 97.3, 127.9};
constexpr double diffMsR[diffStages] = {13.1, 19.7, 31.9, 47.3, 67.1, 83.9, 107.3, 139.7};
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;

// Moore and Glasberg ERB (Hz) and ERB-number (Cam). 1 Cam unit is about 1 ERB, so a constant-width Gaussian on a
// uniform Cam grid has FWHM = Spread x ERB(f) in Hz.
inline double erb_number(double f) { return 21.4 * soemdsp_maths::dsp_ln(0.00437 * f + 1.0) / ln10; }

struct Settings {
  double decay = 4, damping = .6, dampHz = 2500, preDelayMs = 0, buildMs = 60, width = 1, spread = 1, diffusion = .6, split = 0, rate = 48000;
  bool hold = false;
  bool operator==(const Settings& o) const {
    return decay == o.decay && damping == o.damping && dampHz == o.dampHz && preDelayMs == o.preDelayMs && buildMs == o.buildMs
      && width == o.width && spread == o.spread && diffusion == o.diffusion && split == o.split && rate == o.rate && hold == o.hold;
  }
};

// Decay-time multiplier of a bin at f Hz: 1 below the Damping Frequency, falling towards 1 - Damping above it
// (f^2 / (f^2 + fc^2), the shape of air absorption). Floor 2% so no bin stops ringing at once.
inline double damping_multiplier(double f, double damping, double fc) {
  const double den = f * f + fc * fc;
  const double s = den > 0 ? f * f / den : 0; // SAFETY: DC with Damping Frequency 0 is 0/0
  const double m = 1 - damping * s;
  return m < .02 ? .02 : m; // SAFETY: keep a bin's decay time positive so it does not mute in one hop
}
// Power kept per hop for a 60 dB decay over t seconds.
inline double hop_keep(double hopSeconds, double t) {
  if (!(t > 1e-18)) t = 1e-18; // SAFETY: hop keep divides by the decay time
  return soemdsp_maths::dsp_exp(-6 * ln10 * hopSeconds / t);
}

// Phase in turns folded to [-0.5, 0.5).
inline float wrap_half(float x) { return x - __builtin_floorf(x + .5f); }

// Time-domain allpass diffuser on the wet tail, before Mix. Diffusion 0 is a bypass (buffers are left in place;
// a real 0 -> on crossing clears stale delay-line content once so it does not burst back in).
struct Diffuser {
  float buf[2][diffStages][diffMaxDelay];
  int wr[2][diffStages], delay[2][diffStages];
  float g, wetMix;
  bool on;
  void clear() {
    for (int c = 0; c < 2; ++c) for (int s = 0; s < diffStages; ++s) {
      wr[c][s] = 0; delay[c][s] = 1;
      for (int i = 0; i < diffMaxDelay; ++i) buf[c][s][i] = 0;
    }
    g = 0; wetMix = 0; on = false;
  }
  void prepare(double rate, double diffusion, double width) {
    const bool next = diffusion > 1e-6;
    if (!next) {
      // Downward 0-crossing or already off: mute in place. Do not wipe 2 MB of delay lines.
      wetMix = 0; g = 0; on = false;
      return;
    }
    if (!on) { clear(); on = true; } // real 0 -> on crossing: clear once so stale taps do not burst in
    g = (float)(0.35 + 0.4 * diffusion); // 0.35 .. 0.75: the allpass feedback, higher = denser
    wetMix = (float)diffusion;           // 0-100% is how much of the wet tail is diffused
    const double scale = (0.25 + 0.75 * diffusion) * rate * 0.001; // and how long the delays run
    for (int s = 0; s < diffStages; ++s) {
      int dL = (int)(diffMsL[s] * scale + 0.5);
      if (dL < 1) dL = 1; // SAFETY: delay index must be at least one sample
      if (dL > diffMaxDelay - 1) dL = diffMaxDelay - 1; // SAFETY: delay must fit the ring
      int dR = (int)(diffMsR[s] * scale + 0.5);
      if (dR < 1) dR = 1; // SAFETY: delay index must be at least one sample
      if (dR > diffMaxDelay - 1) dR = diffMaxDelay - 1; // SAFETY: delay must fit the ring
      delay[0][s] = dL;
      int d = (int)(dL + width * (dR - dL) + 0.5);
      if (d < 1) d = 1; // SAFETY: delay index must be at least one sample
      if (d > diffMaxDelay - 1) d = diffMaxDelay - 1; // SAFETY: delay must fit the ring
      delay[1][s] = d;
    }
  }
  float stage(int c, int s, float x) {
    int ri = wr[c][s] - delay[c][s]; if (ri < 0) ri += diffMaxDelay;
    const float z = buf[c][s][ri];
    const float y = z - g * x;          // unity-gain Schroeder allpass (y = z - g x, buf = x + g y)
    buf[c][s][wr[c][s]] = x + g * y;
    int n = wr[c][s] + 1; wr[c][s] = n >= diffMaxDelay ? 0 : n;
    return y;
  }
  void process(double& l, double& r) {
    if (!on) return;
    float xL = (float)l, xR = (float)r, yL = xL, yR = xR;
    for (int s = 0; s < diffStages; ++s) { yL = stage(0, s, yL); yR = stage(1, s, yR); }
    // Equal-power wet/dry of two unity-gain signals (not a compressor): mid settings stay near the undiffused level.
    float w = wetMix;
    if (w < 0) w = 0; // SAFETY: sqrt(wetMix) is NaN below 0
    if (w > 1) w = 1; // SAFETY: sqrt(1-wetMix) is NaN above 1
    const float dw = __builtin_sqrtf(1.0f - w), ww = __builtin_sqrtf(w);
    l = dw * xL + ww * yL; r = dw * xR + ww * yR;
  }
};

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
  float noisy[2][maxBins];   // Split: the noisy share of the store, smeared into smeared[]
  float phaseBase[maxBins];  // the shared random phase of this frame, in turns
  float cam[maxCam], camOut[maxCam]; // Spread: scatter / blurred energy on the ERB-number grid
  float smearK[maxCam];      // unnormalised Gaussian taps, index = |delta cam|
  int scatterI[maxBins];     // bin k -> cam index + fraction (scatter and gather share this map)
  float scatterT[maxBins];
  float smearIdent[maxBins]; // gather with no blur: the grid's identity map, so Spread 0 is the limit of a tiny width
  float inPhase[2][maxBins], prevIn[2][maxBins], prevPow[2][maxBins], inputEnv[maxBins]; // Split: phase, power, and a peak-held input envelope
  float psi[maxBins];        // Split: tracked tonal phase (turns)
  float avgRe[maxBins], avgIm[maxBins]; // Split: averaged phase-advance deviation from the bin centre
  float tonalSmooth[maxBins], tonalBlend[maxBins], tonalAmt[maxBins]; // Split: smoothed consistency, hysteretic blend, split x blend
  bool tonalOn[maxBins];
  float coherentGain[gainSteps + 1];
  int size, overlap, position, hop, cursor, written, samples, preFrames, camCount, smearRadius, silentIn;
  float inject, buildCoef, outScale, width, averaging, tonalLevelGain, tonalSmoothCoef, inputEnvFall;
  bool holding, fault, splitOn;
  Settings applied;
  bool dirty;
  unsigned int rng;
  double right;
  soemdsp::spectral::ChainLink link;
  Diffuser diffuser;

  void reset(int n) {
    size = n; position = hop = cursor = written = samples = preFrames = silentIn = 0; right = 0; fault = false; dirty = true; holding = false;
    rng = 0x9e3779b9u ^ (unsigned int)n;
    ++link.epoch;
    soemdsp::spectral::hann_window(window, n, maximum);
    for (int j = 0; j < maximum; ++j) input[0][j] = input[1][j] = ola[0][j] = ola[1][j] = 0;
    for (int k = 0; k < maxBins; ++k) {
      energy[0][k] = energy[1][k] = swell[0][k] = swell[1][k] = holdAcc[0][k] = holdAcc[1][k] = 0;
      inPhase[0][k] = inPhase[1][k] = prevIn[0][k] = prevIn[1][k] = prevPow[0][k] = prevPow[1][k] = inputEnv[k] = avgRe[k] = avgIm[k] = 0;
      tonalSmooth[k] = tonalBlend[k] = tonalAmt[k] = 0; tonalOn[k] = false;
      psi[k] = random01(); offset[k] = random01() - .5f;
    }
    smearRadius = 0;
    diffuser.clear();
    build_coherent_gain();
    // The pre-delay ring is not cleared: `written` keeps frames that were never written out of reach.
  }
  int frameCapacity() const { return preStorage / (size / 2 + 1); }
  float random01() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return (float)(rng >> 8) * (1.0f / 16777216.0f); }

  // Skip STFT frame() when the input window and the tail stores are already silent.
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

  // Level of fully phase-continuous frames against random-phase frames (see the Motion-era calibration): used on the tonal
  // share so a locked harmonic stays at the same level as the random-phase wash, not louder from amplitude-wise overlap-add.
  void build_coherent_gain() {
    const int step = size / overlap, positions = step < 16 ? step : 16; // SAFETY: cap the coherent-gain loop to 16 window positions
    if (step <= 0 || overlap <= 0) { for (int t = 0; t <= gainSteps; ++t) coherentGain[t] = 1; tonalLevelGain = 1; return; }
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
    if (base < 1e-30) base = 1;
    for (int t = 0; t <= gainSteps; ++t) coherentGain[t] = (float)(sums[t] / base);
    tonalLevelGain = (float)(1.0 / __builtin_sqrt((double)coherentGain[0]));
  }

  void prepareSmear(const Settings& s) {
    const int count = size / 2 + 1;
    const double nyquist = s.rate * 0.5;
    const double e0 = erb_number(0), e1 = erb_number(nyquist), span = e1 - e0;
    int n = 8 * (int)__builtin_ceil(span > 0 ? span : 1) + 1;
    if (n > maxCam) n = maxCam; // SAFETY: Cam grid must fit smearK / cam[]
    if (n < 32) n = 32; // SAFETY: enough Cam points for a stable scatter map
    camCount = n;
    for (int k = 0; k < count; ++k) {
      const double e = erb_number((double)k * s.rate / size);
      const double pos = span > 1e-12 ? (e - e0) / span * (camCount - 1) : 0;
      int i = (int)pos;
      if (i < 0) i = 0; // SAFETY: scatter index into the Cam grid
      if (i >= camCount - 1) { scatterI[k] = camCount - 1; scatterT[k] = 0; }
      else { scatterI[k] = i; scatterT[k] = (float)(pos - i); }
    }
    // Do not clamp the radius to at least 1: a vanishing width must be a Dirac on the grid (radius 0).
    // The old `spread > 1e-6` bypass plus `r < 1 -> r = 1` meant 0 was a straight copy but 1e-5 still
    // scatter/gathered through the Cam grid, which is not the identity, and the two sounded different.
    if (s.spread <= 0) { smearRadius = 0; return; }
    const double pointsPerErb = span > 1e-12 ? (camCount - 1) / span : 1;
    const double sigma = s.spread * pointsPerErb / 2.3548200450309493; // FWHM = Spread ERB, 2 sqrt(2 ln 2)
    int r = (int)__builtin_ceil(3.0 * sigma);
    if (r < 0) r = 0; // SAFETY: kernel radius is an index into smearK
    if (r > camCount - 1) r = camCount - 1; // SAFETY: kernel must fit the Cam grid
    smearRadius = r;
    if (r == 0) return;
    const double inv = 1.0 / (sigma * sigma);
    for (int d = 0; d <= r; ++d) smearK[d] = (float)soemdsp_maths::dsp_exp(-0.5 * (double)d * d * inv);
  }

  void scatterEnergy(const float* src, int count) {
    for (int j = 0; j < camCount; ++j) cam[j] = 0;
    for (int k = 0; k < count; ++k) {
      const int i = scatterI[k];
      const float t = scatterT[k], e = src[k];
      cam[i] += e * (1.f - t);
      if (i + 1 < camCount) cam[i + 1] += e * t;
    }
  }

  void gatherEnergy(const float* grid, float* dest, int count) {
    for (int k = 0; k < count; ++k) {
      const int i = scatterI[k];
      const float u = scatterT[k];
      dest[k] = grid[i] * (1.f - u) + (i + 1 < camCount ? grid[i + 1] * u : 0);
    }
  }

  void blurCam() {
    const int r = smearRadius;
    for (int j = 0; j < camCount; ++j) camOut[j] = 0;
    for (int i = 0; i < camCount; ++i) {
      if (cam[i] <= 0) continue;
      const int lo = i - r < 0 ? 0 : i - r;
      const int hi = i + r > camCount - 1 ? camCount - 1 : i + r;
      float wsum = 0;
      for (int j = lo; j <= hi; ++j) wsum += smearK[j >= i ? j - i : i - j];
      const float scale = wsum > 1e-20f ? cam[i] / wsum : 0;
      for (int j = lo; j <= hi; ++j) camOut[j] += scale * smearK[j >= i ? j - i : i - j];
    }
  }

  // Energy-preserving smear. Radius 0 (Spread 0 or a vanishing width) is the identity: each bin keeps
  // its energy. A tiny non-zero width uses the same map; scatter/gather remapping is cancelled so the
  // sound approaches that identity instead of jumping onto the Cam grid.
  void smearBand(const float* src, float* dest, int count) {
    if (smearRadius <= 0) { for (int k = 0; k < count; ++k) dest[k] = src[k]; return; }
    scatterEnergy(src, count);
    gatherEnergy(cam, smearIdent, count); // I: grid remap, no blur
    blurCam();
    gatherEnergy(camOut, dest, count);    // S: remapped and blurred
    // w=1 at the first non-zero radius so the onset is src plus a little bleed, not a sudden remap;
    // it falls away by the default Spread 1 so the wide smear is the Cam-grid Gaussian as before.
    const int r = smearRadius;
    const float w = r <= 1 ? 1.0f : (float)soemdsp_maths::dsp_exp(-0.5 * (double)(r - 1) * (double)(r - 1) / 16.0);
    float energyIn = 0, energyOut = 0;
    for (int k = 0; k < count; ++k) {
      dest[k] += w * (src[k] - smearIdent[k]);
      if (dest[k] < 0) dest[k] = 0; // SAFETY: smeared energy must stay non-negative
      energyIn += src[k];
      energyOut += dest[k];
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
    width = (float)s.width;
    averaging = 1.0f / (trackWindows * overlap);
    tonalSmoothCoef = (float)(1.0 - soemdsp_maths::dsp_exp(-hopSeconds / 0.2)); // ~200 ms, so Split does not flip on a steady saw
    inputEnvFall = (float)(1.0 - soemdsp_maths::dsp_exp(-hopSeconds / 0.15)); // peak-held input envelope, ~150 ms fall
    splitOn = s.split > 1e-6;
    // Rebuild the Spread kernel only when the width or the frequency map changed. The tail store is not touched.
    if (dirty || applied.spread != s.spread || applied.rate != s.rate) prepareSmear(s);
    diffuser.prepare(s.rate, s.diffusion, s.width);
    // A random-phase frame spreads its energy over the whole window, centred on the window's middle, so the wet path waits
    // half a window (Overlap / 2 hops) more: Pre-Delay 0 starts the tail with the dry signal instead of half a window early.
    int d = (int)(s.preDelayMs * .001 * s.rate / step + .5) + overlap / 2;
    const int cap = frameCapacity() - 1;
    if (d < 0) d = 0; // SAFETY: pre-delay index into the ring
    if (d > cap) d = cap; // SAFETY: pre-delay must fit the history buffer
    preFrames = d;
    holding = s.hold;
    applied = s; dirty = false;
  }

  void writeBin(int k, int count, float mag, float turns) {
    if (k == 0 || k == count - 1) { re[k] = wrap_half(turns) > -.25f && wrap_half(turns) < .25f ? mag : -mag; im[k] = 0; return; }
    double sn, cs;
    soemdsp_maths::dsp_sin_cos_turns(turns, &sn, &cs);
    re[k] = mag * (float)cs; im[k] = mag * (float)sn;
    re[size - k] = re[k]; im[size - k] = -im[k];
  }

  bool frame(const Settings& s) {
    if (dirty || !(applied == s)) coefficients(s);
    const int count = size / 2 + 1, frames = frameCapacity();
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    const int pubIndex = link.begin();
    const int slot = cursor * count, back = ((cursor - preFrames) % frames + frames) % frames * count;
    const bool reach = preFrames <= written;
    // Pass 1: each channel's frame in; its power into the pre-delay ring (and its phase when Split is on).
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
        if (splitOn) {
          inPhase[c][k] = p > 1e-24f ? (float)(soemdsp::math::atan2_approx(im[k], re[k]) * (1.0 / (2 * soemdsp_maths::kPi)))
                                     : prevIn[c][k];
        }
      }
    }
    if (link.member && link.kernelOff) return true;
    // Pass 2: the energy store of both channels (unchanged by Spread / Split), then the Split tracker.
    float add[2], v[2];
    float split = splitOn ? (float)s.split : 0.0f;
    if (split < 0) split = 0; // SAFETY: tonal/noisy shares must stay non-negative
    if (split > 1) split = 1; // SAFETY: tonal/noisy shares must stay non-negative
    for (int k = 0; k < count; ++k) {
      for (int c = 0; c < 2; ++c) {
        const float delayed = preFrames == 0 ? pre[c][slot + k] : reach ? pre[c][back + k] : 0.0f;
        float& w = swell[c][k];
        w += buildCoef * (delayed - w);
        const float injected = inject * w;
        add[c] = injected;
        float& e = energy[c][k];
        float x;
        if (holding) { const float a = holdAcc[c][k] * keepHold[k] + injected; holdAcc[c][k] = a; x = e > a ? e : a; }
        else x = e * keep[k] + injected;
        if (x < 1e-30f) x = 0;
        if (!__builtin_isfinite(x)) return false;
        e = x; v[c] = x;
      }
      if (!splitOn) { tonalAmt[k] = 0; continue; }
      const int lead = pre[0][slot + k] >= pre[1][slot + k] ? 0 : 1;
      const float inP = pre[lead][slot + k];
      const float share = v[lead] > 1e-30f ? add[lead] / v[lead] : 0.0f;
      const float centre = (float)(k % overlap) / overlap;
      // Peak-hold the input envelope so a falling or silent frame is not mistaken for a live noisy bin.
      if (inP > inputEnv[k]) inputEnv[k] = inP;
      else inputEnv[k] += inputEnvFall * (inP - inputEnv[k]);
      // Only (re)classify when the input is still driving this bin. Near-silent leftovers look
      // unstable and would unlock a held harmonic, turning the tail into random-phase noise.
      const bool live = inP > 1e-20f && inP > 0.12f * (inputEnv[k] + 1e-30f);
      if (live) {
        const float deviation = wrap_half(inPhase[lead][k] - prevIn[lead][k] - centre);
        double sn, cs;
        soemdsp_maths::dsp_sin_cos_turns(deviation, &sn, &cs);
        const float rate = share < averaging ? share : averaging;
        avgRe[k] += rate * ((float)cs - avgRe[k]); avgIm[k] += rate * ((float)sn - avgIm[k]);
        const float length = __builtin_sqrtf(avgRe[k] * avgRe[k] + avgIm[k] * avgIm[k]);
        // A harmonic sits on a local peak; noise bins almost never do. This keeps a noise tail from
        // locking (which would ring metallic, the reason the earlier detector was rejected).
        const float eC = v[lead];
        const float left = k > 0 ? energy[lead][k - 1] : eC;
        const float right = k + 1 < count ? energy[lead][k + 1] : eC;
        // Flat store ~ 0.5; a 2-bin lobe (one neighbour equal, the other low) is ~ 0.67.
        const float peak = eC / (eC + 0.5f * (left + right) + 1e-30f);
        const float peaky = peak > 0.55f ? 1.0f : 0.0f;
        const float prevP = prevPow[lead][k];
        const float fluctuate = (inP > prevP ? inP - prevP : prevP - inP) / (inP + prevP + 1e-30f);
        const float stable = fluctuate < 0.35f ? 1.0f : 0.0f; // a steady harmonic holds; a noise bin flutters
        const float rawClamped = length * peaky * stable;
        const float coef = rawClamped < tonalSmooth[k] ? (tonalSmoothCoef * 3.0f < 0.4f ? tonalSmoothCoef * 3.0f : 0.4f) : tonalSmoothCoef;
        tonalSmooth[k] += coef * (rawClamped - tonalSmooth[k]);
        if (tonalOn[k]) { if (tonalSmooth[k] < .4f) tonalOn[k] = false; }
        else { if (tonalSmooth[k] > .75f) tonalOn[k] = true; }
        const float target = tonalOn[k] ? 1.0f : 0.0f;
        tonalBlend[k] += .15f * (target - tonalBlend[k]);
        if (tonalBlend[k] < 0) tonalBlend[k] = 0; // SAFETY: classifier blend is a 0-1 share
        if (tonalBlend[k] > 1) tonalBlend[k] = 1; // SAFETY: classifier blend is a 0-1 share
        float next = psi[k] + centre + (length > 1e-6f ? (float)(soemdsp::math::atan2_approx(avgIm[k], avgRe[k]) * (1.0 / (2 * soemdsp_maths::kPi))) : 0.0f);
        next += share * wrap_half(inPhase[lead][k] - next);
        psi[k] = next - __builtin_floorf(next);
      } else {
        // Input gone: freeze the classifier and keep the last locked instantaneous frequency.
        const float length = __builtin_sqrtf(avgRe[k] * avgRe[k] + avgIm[k] * avgIm[k]);
        float next = psi[k] + centre + (length > 1e-6f ? (float)(soemdsp::math::atan2_approx(avgIm[k], avgRe[k]) * (1.0 / (2 * soemdsp_maths::kPi))) : 0.0f);
        psi[k] = next - __builtin_floorf(next);
      }
      tonalAmt[k] = split * tonalBlend[k];
    }
    if (splitOn) for (int c = 0; c < 2; ++c) for (int k = 0; k < count; ++k) { prevIn[c][k] = inPhase[c][k]; prevPow[c][k] = pre[c][slot + k]; }
    // Pass 3: smear the noisy share (or the whole store when Split is 0), then resynthesise.
    if (!splitOn) {
      for (int c = 0; c < 2; ++c) smearBand(energy[c], smeared[c], count);
    } else {
      for (int c = 0; c < 2; ++c) {
        for (int k = 0; k < count; ++k) noisy[c][k] = energy[c][k] * (1.0f - tonalAmt[k]);
        smearBand(noisy[c], smeared[c], count);
      }
    }
    for (int k = 0; k < count; ++k) phaseBase[k] = random01();
    for (int c = 0; c < 2; ++c) {
      for (int k = 0; k < count; ++k) {
        const float off = c == 0 ? 0.0f : width * offset[k];
        if (!splitOn || tonalAmt[k] <= 1e-6f) {
          writeBin(k, count, __builtin_sqrtf(smeared[c][k]) * outScale, phaseBase[k] + off);
          continue;
        }
        const float magN = __builtin_sqrtf(smeared[c][k]) * outScale;
        const float magT = __builtin_sqrtf(energy[c][k] * tonalAmt[k]) * outScale * tonalLevelGain;
        if (k == 0 || k == count - 1) {
          const float nS = wrap_half(phaseBase[k] + off) > -.25f && wrap_half(phaseBase[k] + off) < .25f ? magN : -magN;
          const float tS = wrap_half(psi[k] + off) > -.25f && wrap_half(psi[k] + off) < .25f ? magT : -magT;
          re[k] = nS + tS; im[k] = 0; continue;
        }
        double sn, cs;
        soemdsp_maths::dsp_sin_cos_turns(phaseBase[k] + off, &sn, &cs);
        re[k] = magN * (float)cs; im[k] = magN * (float)sn;
        soemdsp_maths::dsp_sin_cos_turns(psi[k] + off, &sn, &cs);
        re[k] += magT * (float)cs; im[k] += magT * (float)sn;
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
    double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    input[0][position] = (float)l; input[1][position] = (float)r;
    if (l == 0.0 && r == 0.0) { if (silentIn < 1000000000) ++silentIn; } else silentIn = 0;
    if (++hop == size / overlap) {
      hop = 0;
      // Bit-identical on silence: skipping frame() of a zero window with a zero
      // store does not write into OLA. A later non-zero sample resumes frame().
      if (!(silentIn >= size && storesSilent()) && !frame(s)) { reset(size); fault = true; return 0; }
    }
    // Coefficients, the Spread kernel, and diffuser delays update at most once per STFT hop (in frame()).
    // A smoothed per-sample param stream must not rebuild or clear state on every sample.
    diffuser.process(out, right);
    if (samples < 1000000000) ++samples;
    position = (position + 1) % size; return out;
  }
  // A chain member's sample: the same timing as tick, with the frame (when the head analysed one this sample) from the cable.
  double chainTick(bool frameNow, const Settings& s) {
    double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    if (frameNow && !frame(s)) { reset(size); fault = true; return 0; }
    // Same as tick: apply settings on a hop (frameNow), not on every sample.
    diffuser.process(out, right);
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
    const double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, mix, bypass, right,
      [](Core& c, int n, int ov) { c.overlap = ov; c.reset(n); },
      [this](Core& c, bool frameNow) { return c.chainTick(frameNow, settings); });
    current = inA.a[f] & 1;
    if (cores[0].fault || cores[1].fault) error = 1;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); error = 1; return 0; }
    return y;
  }
};
}  // namespace soemdsp_spectral_reverb
