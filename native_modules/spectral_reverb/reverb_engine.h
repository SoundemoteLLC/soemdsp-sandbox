#pragma once
// Spectral Reverb engine: a long diffuse tail without a feedback delay network. Per STFT frame and bin, the input's power
// (after an optional pre-delay of whole hops and a Build swell) is added into an energy store that decays exponentially.
// Damping shortens the decay of the high bins inside the decay itself (air-absorption shape), so the tail darkens as it
// rings out. Hold stops the decay. Resynthesis smears each bin's energy across a Gaussian whose width is Spread x ERB(f)
// (one ERB is about one critical band; 0 is the limit of a vanishingly small width: each bin keeps its own energy), then gives every frame a fresh random phase, so a
// tone decays as a band of hiss rather than a warbling sinusoid and noise does not ring at the window length. Width
// offsets the right channel's phase from the left. The smear is energy-preserving (source-normalised).
// A single broadband wet gain, computed from the Decay knob (not per bin, so damping
// and timbre stay untouched), evens the loudness across Decay. Not a compressor.
// Blur: a spectral diffuser inside the resynthesis (not a time-domain allpass). The knob scales a per-bin
// random phase-drift step and a one-pole temporal smear of each bin's power across neighbouring STFT frames
// (DC gain 1, so energy is preserved over time; no compressor). It adds a soft white wash underneath the tail.
// 0 is off. Shimmer: each hop, a share of the energy store is redistributed across bins by Interval
// (semitones → frequency ratio), so the tail climbs or falls as it decays. Fractional bins split energy;
// a broadband scale stops the shift from raising total store energy. Split: a smoothed, hysteretic tonal/noisy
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
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;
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
// Moore and Glasberg ERB (Hz) and ERB-number (Cam). 1 Cam unit is about 1 ERB, so a constant-width Gaussian on a
// uniform Cam grid has FWHM = Spread x ERB(f) in Hz.
inline double erb_number(double f) { return 21.4 * soemdsp_maths::dsp_ln(0.00437 * f + 1.0) / ln10; }

struct Settings {
  double decay = 4, damping = .6, dampHz = 2500, preDelayMs = 0, buildMs = 60, width = 1, spread = 1, blur = 0, split = 0,
         shimmer = 0, interval = 12, rate = 48000;
  bool hold = false;
  bool operator==(const Settings& o) const {
    return decay == o.decay && damping == o.damping && dampHz == o.dampHz && preDelayMs == o.preDelayMs && buildMs == o.buildMs
      && width == o.width && spread == o.spread && blur == o.blur && split == o.split
      && shimmer == o.shimmer && interval == o.interval && rate == o.rate && hold == o.hold;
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
// Shortest decay time hop_keep can evaluate. Below this, exp(-6 ln10 hop / t)
// is the same underflow-to-0 keep (a one-hop tail). Decay 0 uses this floor,
// so it is the continuous limit of a vanishing decay, not a mute or a special path.
constexpr double minDecaySeconds = 1e-18;
// Power kept per hop for a 60 dB decay over t seconds.
inline double hop_keep(double hopSeconds, double t) {
  if (!(t > minDecaySeconds)) t = minDecaySeconds; // SAFETY: hop keep divides by the decay time
  return soemdsp_maths::dsp_exp(-6 * ln10 * hopSeconds / t);
}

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
  float noisy[2][maxBins];   // Split: the noisy share of the store, smeared into smeared[]
  float shimmerScratch[maxBins]; // Shimmer: pitch-shifted energy for one channel
  float phaseBase[maxBins];  // the shared random phase of this frame, in turns
  float diffPow[2][maxBins], diffTonal[2][maxBins]; // Blur: one-pole temporal smear of resynthesis power
  float diffDrift[maxBins];  // Blur: per-bin random phase walk (turns)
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
  float inject, buildCoef, outScale, width, averaging, tonalLevelGain, tonalSmoothCoef, inputEnvFall, diffCoef, diffStep, shimmerAmt, shimmerRatio;
  bool holding, fault, splitOn, diffOn, shimmerOn;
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
      inPhase[0][k] = inPhase[1][k] = prevIn[0][k] = prevIn[1][k] = prevPow[0][k] = prevPow[1][k] = inputEnv[k] = avgRe[k] = avgIm[k] = 0;
      tonalSmooth[k] = tonalBlend[k] = tonalAmt[k] = 0; tonalOn[k] = false;
      psi[k] = random01(); offset[k] = random01() - .5f;
      diffPow[0][k] = diffPow[1][k] = diffTonal[0][k] = diffTonal[1][k] = diffDrift[k] = 0;
    }
    smearRadius = 0;
    diffOn = false; diffCoef = 1; diffStep = 0;
    shimmerOn = false; shimmerAmt = 0; shimmerRatio = 1;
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

  // Redistribute each bin's energy to frequency * ratio (linear split across fractional bins).
  // DC and Nyquist stay put. Energy past the top falls away (octave-up absorption); a later
  // broadband scale refuses any gain above the input total so feedback cannot explode.
  void pitchShiftEnergy(const float* src, float* dst, int count, float ratio) {
    for (int k = 0; k < count; ++k) dst[k] = 0;
    if (!(ratio > 0) || !__builtin_isfinite(ratio)) return;
    dst[0] = src[0];
    if (count > 1) dst[count - 1] = src[count - 1];
    for (int k = 1; k < count - 1; ++k) {
      const float e = src[k];
      if (e <= 0) continue;
      const double dest = (double)k * (double)ratio;
      if (dest <= 0.0 || dest >= (double)(count - 1)) continue;
      const int i = (int)dest;
      const float t = (float)(dest - (double)i);
      dst[i] += e * (1.0f - t);
      if (i + 1 < count) dst[i + 1] += e * t;
    }
  }

  // Temporal smear of a per-bin power row. DC gain is 1, so a pulse's energy is spread
  // across neighbouring frames rather than gained or compressed. Blur 0 is a copy.
  void temporalSmear(float* pow, float* hist, int count) {
    if (!diffOn) {
      for (int k = 0; k < count; ++k) hist[k] = pow[k];
      return;
    }
    const float a = diffCoef;
    for (int k = 0; k < count; ++k) {
      float& y = hist[k];
      y += a * (pow[k] - y);
      if (y < 0) y = 0; // SAFETY: smeared power must stay non-negative
      pow[k] = y;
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
    // Injection stays the 1 s decay share, so the store and the damping tilt are unchanged.
    inject = (float)(1 - hop_keep(hopSeconds, 1.0));
    buildCoef = s.buildMs <= 0 ? 1.0f : (float)(1 - soemdsp_maths::dsp_exp(-hopSeconds * 1000 / s.buildMs));
    // Random-phase frames add up as power across the overlap: the overlap-add of `overlap` of them has 1 / overlap of the
    // power the frames carry, so the magnitude is scaled by sqrt(overlap) (white noise in = the same power out at Decay 1 s).
    // Broadband Decay gain: steady store power grows as 1/(1-keep(Decay)). One scalar for every
    // bin, referenced to Decay 1 s, so loudness evens out and the damping shape is untouched.
    const double keepD = hop_keep(hopSeconds, s.decay);
    const double keep1 = hop_keep(hopSeconds, 1.0);
    double decayGain = 1.0;
    const double den = 1.0 - keep1;
    if (den > 1e-18) decayGain = __builtin_sqrt((1.0 - keepD) / den); // SAFETY: Decay 1 s keep is < 1 at legal hops
    if (!(decayGain >= 0) || !__builtin_isfinite(decayGain)) decayGain = 1.0; // SAFETY: non-finite gain would poison the wet
    outScale = (float)(__builtin_sqrt((double)overlap) * decayGain);
    width = (float)s.width;
    averaging = 1.0f / (trackWindows * overlap);
    tonalSmoothCoef = (float)(1.0 - soemdsp_maths::dsp_exp(-hopSeconds / 0.2)); // ~200 ms, so Split does not flip on a steady saw
    inputEnvFall = (float)(1.0 - soemdsp_maths::dsp_exp(-hopSeconds / 0.15)); // peak-held input envelope, ~150 ms fall
    splitOn = s.split > 1e-6;
    shimmerAmt = (float)s.shimmer;
    shimmerOn = shimmerAmt > 0;
    shimmerRatio = (float)soemdsp_maths::dsp_exp2(s.interval / 12.0);
    if (!(shimmerRatio > 0) || !__builtin_isfinite(shimmerRatio)) shimmerRatio = 1.0f; // SAFETY: non-finite pitch ratio
    // Rebuild the Spread kernel only when the width or the frequency map changed. The tail store is not touched.
    if (dirty || applied.spread != s.spread || applied.rate != s.rate) prepareSmear(s);
    // Blur: the knob is the smear time constant in milliseconds (X ms = tau X ms).
    // Phase drift keeps the old 8 turns/s at 100 ms. The smear is DC-gain-1, so
    // sustained energy is preserved (no compressor). The store itself is unchanged.
    diffOn = s.blur > 0;
    if (!diffOn) { diffCoef = 1; diffStep = 0; }
    else {
      double tau = s.blur * 0.001; // X ms = tau X ms
      if (!(tau > 1e-18)) tau = 1e-18; // SAFETY: one-pole divides by the smear time
      const double a = 1.0 - soemdsp_maths::dsp_exp(-hopSeconds / tau);
      diffCoef = (float)a;
      if (diffCoef < 0) diffCoef = 0; // SAFETY: one-pole coef in 0-1
      if (diffCoef > 1) diffCoef = 1; // SAFETY: one-pole coef in 0-1
      diffStep = (float)((s.blur / 100.0) * hopSeconds * 8.0); // +/- 8 turns/s at 100 ms
    }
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
    // Shimmer: pitch-shift a share of the energy store each hop (continuous at 0).
    if (shimmerOn) {
      const float sh = shimmerAmt;
      const float keepDry = 1.0f - sh;
      for (int c = 0; c < 2; ++c) {
        pitchShiftEnergy(energy[c], shimmerScratch, count, shimmerRatio);
        float eIn = 0, eOut = 0;
        for (int k = 0; k < count; ++k) { eIn += energy[c][k]; eOut += shimmerScratch[k]; }
        float scale = 1.0f;
        if (eOut > eIn && eOut > 1e-30f) scale = eIn / eOut; // SAFETY: shimmer must not raise total store energy
        for (int k = 0; k < count; ++k) {
          float x = keepDry * energy[c][k] + sh * scale * shimmerScratch[k];
          if (x < 1e-30f) x = 0; // SAFETY: denormal store energy snaps to 0
          if (!__builtin_isfinite(x)) return false;
          energy[c][k] = x;
        }
      }
    }
    // Pass 3: smear the noisy share (or the whole store when Split is 0), then resynthesise.
    if (!splitOn) {
      for (int c = 0; c < 2; ++c) { smearBand(energy[c], smeared[c], count); temporalSmear(smeared[c], diffPow[c], count); }
    } else {
      for (int c = 0; c < 2; ++c) {
        for (int k = 0; k < count; ++k) noisy[c][k] = energy[c][k] * (1.0f - tonalAmt[k]);
        smearBand(noisy[c], smeared[c], count);
        temporalSmear(smeared[c], diffPow[c], count);
        for (int k = 0; k < count; ++k) noisy[c][k] = energy[c][k] * tonalAmt[k]; // tonal power, then smear in time
        temporalSmear(noisy[c], diffTonal[c], count);
      }
    }
    for (int k = 0; k < count; ++k) {
      phaseBase[k] = random01();
      if (diffOn) {
        diffDrift[k] += (random01() - 0.5f) * (2.0f * diffStep);
        diffDrift[k] = wrap_half(diffDrift[k]);
      } else diffDrift[k] = 0;
    }
    for (int c = 0; c < 2; ++c) {
      for (int k = 0; k < count; ++k) {
        const float off = c == 0 ? 0.0f : width * offset[k];
        const float drift = diffDrift[k];
        if (!splitOn || tonalAmt[k] <= 1e-6f) {
          writeBin(k, count, __builtin_sqrtf(smeared[c][k]) * outScale, phaseBase[k] + off + drift);
          continue;
        }
        const float magN = __builtin_sqrtf(smeared[c][k]) * outScale;
        const float magT = __builtin_sqrtf(noisy[c][k]) * outScale * tonalLevelGain;
        if (k == 0 || k == count - 1) {
          const float nS = wrap_half(phaseBase[k] + off + drift) > -.25f && wrap_half(phaseBase[k] + off + drift) < .25f ? magN : -magN;
          const float tS = wrap_half(psi[k] + off + drift) > -.25f && wrap_half(psi[k] + off + drift) < .25f ? magT : -magT;
          re[k] = nS + tS; im[k] = 0; continue;
        }
        double sn, cs;
        soemdsp_maths::dsp_sin_cos_turns(phaseBase[k] + off + drift, &sn, &cs);
        re[k] = magN * (float)cs; im[k] = magN * (float)sn;
        soemdsp_maths::dsp_sin_cos_turns(psi[k] + off + drift, &sn, &cs);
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
    // Coefficients and the Spread kernel update at most once per STFT hop (in frame()).
    // A smoothed per-sample param stream must not rebuild or clear state on every sample.
    if (samples < 1000000000) ++samples;
    position = (position + 1) % size; return out;
  }
  // A chain member's sample: the same timing as tick, with the frame (when the head analysed one this sample) from the cable.
  double chainTick(bool frameNow, const Settings& s) {
    double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    if (frameNow && !frame(s)) { reset(size); fault = true; return 0; }
    // Same as tick: apply settings on a hop (frameNow), not on every sample.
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
