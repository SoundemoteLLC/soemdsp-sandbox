// soemdsp-native-module: spectral_harmonic_exciter
// soemdsp-native-label: Spectral Harmonic Exciter
// soemdsp-native-target: spectralHarmonicExciter
// soemdsp-native-kind: effect
//
// Spectral Harmonic Exciter (docs/handoffs/ready/SPECTRAL-EXCITER-1.md). A stereo STFT effect that finds the strong spectral peaks
// (or, with the F jack patched, takes that one frequency) and adds new partials at 2x, 3x, 4x ... of each, straight into the
// spectrum: only harmonics of what is playing, no intermodulation. Same STFT stack as the Spectral Notcher: periodic Hann, FFT Size
// 512..16384 (default 2048), Overlap 1x..16x (default 4x), latency = FFT Size (dry delayed to match), a Size / Overlap edit warms a
// second core and crossfades for 50 ms, shared FFT scratch, spectral-chain member / publisher. Mix 0 is the delayed dry, Mix 1 is
// the added partials alone, Mix 0.5 is an equal blend (dry + Mix * (harmonics - dry)); the chain publishes that same blend. A second
// overlap-add carries the added partials alone on Harmonics L and Harmonics R (same latency, ignore Mix).
//
// Sources, per frame:
//   F unpatched: peaks. A bin louder than both neighbours (L + R power), above Threshold (dB on the Notcher's bin_power_lr_sum
//     scale: a full-scale sine on both channels reads -3 dB), whose 3-point parabolic frequency (k + delta) sits in Focus Lo..Hi.
//     The loudest kMaxPeaks = 48 are kept.
//   F patched (flags bit0): one source at F Hz, no search; Threshold ignored; nothing when F <= 0 or outside Focus.
// Partials: Count C, N = ceil(C) partials. Harmonic / Inharmonic at k = 2 .. N+1 (k = 1 is the source itself): Harmonic k f,
// Inharmonic f k^(1+e). Octave at n = 1 .. N: f (2^(1+e))^n (2x, 4x, 8x, ... when e = 0). Stretch is e itself (0 = the pure law;
// at -1 every partial lands on the source and adds to it; below -1 they run in reverse toward 0 Hz; +2 is a wide stretch). Odd/Even is ignored in Octave (every octave partial
// is even). Dropped only at or above Nyquist, at or below 0 Hz, or if non-finite (no fold-back). The newest one
// fades by C - (N - 1) (Pulse Train's fadeOf; 0 < C < 1 fades in the first added partial; C = 0 adds nothing).
// Level = Drive x Tilt taper (k / 2)^-p, p = 1.25 - 1.75 Tilt (curved: Tilt -1 = 1/k^3 mellow, +1 = gently rising; in Octave, k is
// the partial index 2, 3, ... so Tilt and Count still apply per slot) x Odd/Even (-1 fades even k, +1 fades odd k, 0 both full;
// skipped in Octave) x the source's own amplitude, per channel, x a mid-preserving Stereo pan (0 = identical L/R; each partial has a
// fixed pan by k, scaled by Stereo, so a mono input can be stereoized without the L+R sum changing).
// Each partial is written as the analytic Hann-windowed sinusoid on the 4 bins of its main lobe (|bin - k f N / sr| < 2), so an
// interpolated frequency is not snapped to the grid; partials landing on the same bins add (complex).
// Phase: Locked = the source's phase (at the window centre) times the integer multiplier (k, or 2^n in Octave), plus a detune
// phase that advances (f_k - mul f) hop / sr per frame when Stretch takes the partial off that integer (Inharmonic and Octave);
// Free = each partial's bin keeps its own phase advancing f_k hop / sr.
#include <soemdsp/soemdsp.hpp>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/analog_filter_trig.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_scale.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/utility/memory_pool.h>

namespace {
using namespace soemdsp_maths;

constexpr int kMaxSize = 16384, kMaxBins = kMaxSize / 2 + 1;
constexpr int kMaxPeaks = 48, kMaxCount = 32, kMaxPartials = kMaxPeaks * kMaxCount;
constexpr int kCapacity = 32;
constexpr double kPiD = 3.141592653589793;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;

// SAFETY: helper for interpolation/Focus intervals only; non-finite or outside the given interval, not a musical parameter range
inline double clampd(double v, double lo, double hi) { return !(v == v) ? lo : v < lo ? lo : v > hi ? hi : v; }
inline double frac(double v) { return v - dsp_floor(v); }

// Centred periodic-Hann spectrum at x bins from a sinusoid, per unit of N: 0.5 sinc(x) + 0.25 sinc(x - 1) + 0.25 sinc(x + 1).
// s = sin(pi x) (passed in, so a run of whole-bin steps needs one sine: sin(pi (x + 1)) = -sin(pi x)).
inline double hann_kernel(double x, double s) {
  if (x > -1e-7 && x < 1e-7) return 0.5; // SAFETY: Hann kernel has a 1/x pole at 0; use the analytic limit
  if ((x > 1 - 1e-7 && x < 1 + 1e-7) || (x > -1 - 1e-7 && x < -1 + 1e-7)) return 0.25; // SAFETY: Hann kernel has poles at x = +-1; use the analytic limits
  return s / kPiD * (0.5 / x - 0.25 / (x - 1) - 0.25 / (x + 1));
}
inline double hann_kernel(double x) { return hann_kernel(x, dsp_sin_turns(0.5 * x)); }

struct Settings {
  int mode = 0;            // 0 Harmonic, 1 Inharmonic, 2 Octave
  int phaseFree = 0;       // 0 Locked, 1 Free
  double stretch = 0.2, drive = 0.3, tilt = 0, oddEven = 0, count = 4, stereo = 0;
  double focusLo = 0, focusHi = 20000, thresholdDb = -60;
  double fHz = 0; bool fPatched = false;
};

struct Core {
  float input[2][kMaxSize], ola[2][kMaxSize], hola[2][kMaxSize], window[kMaxSize];
  soemdsp::spectral::SharedRows<0> re; soemdsp::spectral::SharedRows<1> im; // shared FFT scratch (spec_scratch.h)
  double power[kMaxBins], gainDb[kMaxBins], acc[kMaxBins];
  unsigned int stamp[kMaxBins];
  double partialHz[kMaxPartials], partialDb[kMaxPartials];
  // Sources of this frame: Hz, peak bin, per channel the Hann-frame amplitude |X| / kernel and the window-centre phasor.
  double srcHz[kMaxPeaks], srcAmp[2][kMaxPeaks], srcRe[2][kMaxPeaks], srcIm[2][kMaxPeaks], srcPow[kMaxPeaks];
  int srcCount, partialCount;
  Settings s;
  double rate, right, harmL, harmR;
  unsigned long long samples;
  unsigned int frameNo;
  int size, bins, overlap, position, hop;
  soemdsp::spectral::ChainLink link;

  void reset(int n) {
    size = n; bins = n / 2 + 1; ++link.epoch;
    soemdsp::spectral::hann_window(window, n, n);
    for (int i = 0; i < n; ++i) for (int c = 0; c < 2; ++c) input[c][i] = ola[c][i] = hola[c][i] = 0;
    for (int k = 0; k < bins; ++k) { power[k] = 0; gainDb[k] = 0; acc[k] = 0; stamp[k] = 0; }
    srcCount = partialCount = 0; right = harmL = harmR = 0; samples = 0; frameNo = 0; position = hop = 0;
  }
  void follow(const Core& o) { samples = o.samples; }

  void add_source(int k, double delta, double hz, double pw) {
    int slot = srcCount;
    if (srcCount >= kMaxPeaks) { // SAFETY: peak table is a fixed-cost cap; replace the quietest slot when full
      int lo = 0;
      for (int i = 1; i < kMaxPeaks; ++i) if (srcPow[i] < srcPow[lo]) lo = i;
      if (!(pw > srcPow[lo])) return;
      slot = lo;
    } else ++srcCount;
    srcHz[slot] = hz; srcPow[slot] = pw;
    const double kernel = hann_kernel(-delta);
    const double sign = (k & 1) ? -1.0 : 1.0;  // window-centre phase: bin phase + pi k
    for (int c = 0; c < 2; ++c) {
      const double xr = re[c][k], xi = im[c][k], mag = __builtin_sqrt(xr * xr + xi * xi);
      srcAmp[c][slot] = kernel > 1e-6 ? mag / kernel : 0; // SAFETY: a vanishing Hann kernel would make peak amplitude infinite
      srcRe[c][slot] = mag > 0 ? sign * xr / mag : 1; // SAFETY: a zero-magnitude bin has no defined unit phasor; use 1+0i
      srcIm[c][slot] = mag > 0 ? sign * xi / mag : 0; // SAFETY: a zero-magnitude bin has no defined unit phasor; use 1+0i
    }
  }

  void find_sources() {
    srcCount = 0;
    const double nyq = 0.5 * rate, binHz = rate / size;
    // SAFETY: Focus is a bin-range gate; clip Lo/Hi to 0..Nyquist so the scan stays in representable frequencies
    const double lo = clampd(s.focusLo, 0, nyq), hi = clampd(s.focusHi, 0, nyq);
    if (s.fPatched) {
      const double f0 = s.fHz;
      if (!(f0 > 0) || f0 >= nyq || f0 < lo || f0 > hi) return;
      const double ks = f0 / binHz;
      int k = (int)dsp_floor(ks + 0.5);
      if (k < 1) k = 1; // SAFETY: patched F's nearest bin must be an interior analysis bin
      if (k > bins - 2) k = bins - 2; // SAFETY: patched F's nearest bin must be an interior analysis bin
      add_source(k, ks - k, f0, power[k]);
      return;
    }
    const double thr = s.thresholdDb;
    const double thrPow = __builtin_isfinite(thr) ? dsp_exp(thr * 0.23025850929940458) : 0;  // 10^(dB / 10)
    for (int k = 1; k < bins - 1; ++k) {
      const double b = power[k];
      if (!(b > power[k - 1]) || !(b >= power[k + 1]) || !(b > thrPow)) continue;
      const double a = __builtin_sqrt(power[k - 1]), m = __builtin_sqrt(b), c = __builtin_sqrt(power[k + 1]);
      // Hann two-bin estimate (exact for one sinusoid: |X(k)| / |X(k+1)| = (2 - d) / (1 + d)); parabolic interpolation is off by up to
      // ~0.05 bin, which detunes Free-phase partials by k times that.
      // SAFETY: peak-interpolation delta must stay within +-0.5 bin or the estimate leaves the local peak
      const double delta = c >= a ? (m + c > 0 ? clampd((2 * c - m) / (m + c), -0.5, 0.5) : 0) : (m + a > 0 ? -clampd((2 * a - m) / (m + a), -0.5, 0.5) : 0);
      const double hz = (k + delta) * binHz;
      if (hz < lo || hz > hi) continue;
      add_source(k, delta, hz, b);
    }
  }

  // pass 0: advance the per-bin phase accumulators (once per frame); 1: add the partials of channel c into (r, i);
  // 2: the same into a cleared frame (Harmonics L / R). Pass 1 on channel 0 also records the display list.
  void partials(int pass, int c, float* r, float* i) {
    // SAFETY: non-finite Count would make the slot loop unbounded; a negative Count adds nothing
    double count = __builtin_isfinite(s.count) && s.count > 0 ? s.count : 0;
    if (count > kMaxCount) count = kMaxCount; // SAFETY: Count cannot exceed the compiled partial slot table
    const int n = (int)dsp_ceil(count);
    if (n <= 0 || srcCount <= 0) { if (pass == 1 && c == 0) partialCount = 0; return; }
    const double fade = count - (n - 1);
    const double nyq = 0.5 * rate, perBin = size / rate, hopSec = (double)(size / overlap) / rate;
    const double e = __builtin_isfinite(s.stretch) ? s.stretch : 0;  // SAFETY: non-finite Stretch would make every ratio NaN; 0 is harmonic
    const double tilt = __builtin_isfinite(s.tilt) ? s.tilt : 0; // SAFETY: non-finite Tilt would poison partial gains
    const double oe = __builtin_isfinite(s.oddEven) ? s.oddEven : 0; // SAFETY: non-finite Odd/Even would poison partial gains
    const double p = 1.25 - 1.75 * tilt;
    // Odd/Even law (not a range clamp): even slots fade when oe < 0, odd slots when oe > 0; both full at 0. Values outside +-1 keep following the math.
    const double gEven = 1 + 0.5 * (oe - __builtin_fabs(oe)), gOdd = 1 - 0.5 * (oe + __builtin_fabs(oe));
    const double drive = __builtin_isfinite(s.drive) ? s.drive : 0; // SAFETY: non-finite Drive would poison partial gains
    const double stereo = __builtin_isfinite(s.stereo) ? s.stereo : 0; // SAFETY: non-finite Stereo would poison per-channel gains
    const bool inharm = s.mode == 1, octave = s.mode == 2, free = s.phaseFree != 0;
    const bool record = pass == 1 && c == 0;
    if (record) partialCount = 0;
    for (int q = 0; q < srcCount; ++q) {
      const double f = srcHz[q];
      double pr = srcRe[c][q], pi = srcIm[c][q];  // window-centre phasor; Harmonic/Inharmonic raise to k, Octave squares to 2^n
      const double ur = pr, ui = pi;
      for (int j = 0; j < n; ++j) {
        const int k = j + 2, nOct = j + 1;
        if (octave) { const double t = pr * pr - pi * pi; pi = 2 * pr * pi; pr = t; }  // phasor ^ (2^n)
        else { const double t = pr * ur - pi * ui; pi = pr * ui + pi * ur; pr = t; }  // phasor ^ k
        const double mul = octave ? dsp_exp2((double)nOct) : k;  // integer multiplier: k, or 2^n in Octave
        const double ratio = octave ? dsp_exp2((1 + e) * nOct) : inharm ? dsp_exp((1 + e) * dsp_ln((double)k)) : k;
        const double fk = f * ratio;
        if (!__builtin_isfinite(fk) || !(fk > 0) || fk >= nyq) continue; // SAFETY: drop non-finite, DC/negative, or Nyquist-and-above partials (no writable bin)
        const double kt = fk * perBin;
        const int b0 = (int)dsp_floor(kt) - 1;
        if (b0 < 1 || b0 + 3 > bins - 2) continue; // SAFETY: 4-bin kernel must sit inside the FFT buffers
        double g = drive * dsp_exp(-p * dsp_ln(0.5 * k));
        if (!octave) g *= (k & 1) ? gOdd : gEven;  // Odd/Even is skipped in Octave: every octave partial is even
        if (j == n - 1) g *= fade;
        if (!(g > 0)) continue;
        const int bc = (int)dsp_floor(kt + 0.5);
        if (pass == 0) {
          if (stamp[bc] != frameNo) {
            stamp[bc] = frameNo;
            acc[bc] = frac(acc[bc] + (free ? fk : fk - mul * f) * hopSec);
          }
          continue;
        }
        double cr, ci;
        if (free) dsp_sin_cos_turns(acc[bc], &ci, &cr);
        else if (inharm || octave) {
          double sd, cd; dsp_sin_cos_turns(acc[bc], &sd, &cd);
          cr = pr * cd - pi * sd; ci = pr * sd + pi * cd;
        } else { cr = pr; ci = pi; }
        if (record && partialCount < kMaxPartials) {
          const double v = 0.25 * g * g * (srcAmp[0][q] * srcAmp[0][q] + srcAmp[1][q] * srcAmp[1][q]);
          const double pw = soemdsp::spectral::bin_power_lr_sum(v, bc, size);
          partialHz[partialCount] = fk;
          partialDb[partialCount] = pw > 1e-30 ? 4.342944819032518 * dsp_ln(pw) : -300; // SAFETY: ln of a zero or denormal power is not finite; -300 dB is the display floor
          ++partialCount;
        }
        // Mid-preserving pan: L+R is independent of Stereo (phase-only width would cancel in mono). panPos is a fixed golden-angle
        // function of k, so slots stay put when Count changes and Odd/Even still leaves both sides.
        double panPos, panC; dsp_sin_cos_turns((double)k * 0.381966011250105, &panPos, &panC);
        const double amp = srcAmp[c][q] * g * (1 + (c == 0 ? -stereo : stereo) * panPos);
        if (!__builtin_isfinite(amp) || amp == 0.0) continue; // SAFETY: skip a non-finite or exact-zero bin write
        double x = b0 - kt;
        double sn = dsp_sin_turns(0.5 * x);
        for (int b = b0; b < b0 + 4; ++b, x += 1, sn = -sn) {
          if (x <= -2 || x >= 2) continue;
          const double h = amp * hann_kernel(x, sn) * ((b & 1) ? -1.0 : 1.0);
          r[b] += (float)(h * cr); i[b] += (float)(h * ci);
        }
      }
    }
  }

  void frame() {
    const int pubIndex = link.begin();
    for (int c = 0; c < 2; ++c) {
      if (!link.take(c, re[c], im[c], bins)) {
        soemdsp::spectral::stft_gather(re[c], im[c], input[c], window, position, size);
        transform(size, re[c], im[c], false);
      }
      link.keep(c, re[c], im[c], bins);
    }
    for (int k = 0; k < bins; ++k) {
      double v = 0;
      for (int c = 0; c < 2; ++c) v += (double)re[c][k] * re[c][k] + (double)im[c][k] * im[c][k];
      power[k] = soemdsp::spectral::bin_power_lr_sum(v, k, size);
    }
    find_sources();
    ++frameNo;
    if (frameNo == 0) { frameNo = 1; for (int k = 0; k < bins; ++k) stamp[k] = 0; }
    partials(0, 0, nullptr, nullptr);
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    const bool off = link.member && link.kernelOff;
    for (int c = 0; c < 2; ++c) {
      // Mix blends dry with the added partials, so the processed frame that finish() publishes (and a member resynthesises)
      // is the harmonics alone: in + Mix * (harmonics - in) matches the time-domain dry + Mix * (harm - dry).
      if (!off) {
        for (int k = 0; k < size; ++k) { re[c][k] = 0; im[c][k] = 0; }
        partials(1, c, re[c], im[c]);
      }
      for (int k = 0; k < bins; ++k) {
        const double v = (double)re[c][k] * re[c][k] + (double)im[c][k] * im[c][k];
        gainDb[k] = c == 0 ? v : gainDb[k] + v;
        if (k > 0 && k < size / 2) { re[c][size - k] = re[c][k]; im[c][size - k] = -im[c][k]; }
      }
      link.finish(c, pubIndex, re[c], im[c], size);
      transform(size, re[c], im[c], true);
      soemdsp::spectral::stft_overlap_add(ola[c], re[c], window, olaGain, position, size);
      if (off || srcCount == 0) continue;
      if (link.member) {
        for (int k = 0; k < size; ++k) { re[c][k] = 0; im[c][k] = 0; }
        partials(2, c, re[c], im[c]);
        for (int k = 1; k < size / 2; ++k) { re[c][size - k] = re[c][k]; im[c][size - k] = -im[c][k]; }
        transform(size, re[c], im[c], true);
      }
      soemdsp::spectral::stft_overlap_add(hola[c], re[c], window, olaGain, position, size);
    }
    for (int k = 0; k < bins; ++k) {
      const double outP = soemdsp::spectral::bin_power_lr_sum(gainDb[k], k, size);
      gainDb[k] = 4.342944819032518 * dsp_ln((outP + 1e-30) / (power[k] + 1e-30));
    }
    if (off) partialCount = 0;
  }

  double tick(double left, double r, double m) {
    const double dry[2] = {input[0][position], input[1][position]};
    harmL = hola[0][position]; harmR = hola[1][position];
    ola[0][position] = ola[1][position] = hola[0][position] = hola[1][position] = 0;
    input[0][position] = (float)left; input[1][position] = (float)r; ++samples;
    if (++hop == size / overlap) { hop = 0; frame(); }
    position = (position + 1) % size;
    // Mix 0 = delayed dry, Mix 1 = added partials only, Mix 0.5 = equal blend. Harmonics L / R ignore Mix.
    right = dry[1] + m * (harmR - dry[1]);
    return dry[0] + m * (harmL - dry[0]);
  }
  double chainTick(bool frameNow) {
    const double out = ola[0][position]; right = ola[1][position];
    harmL = hola[0][position]; harmR = hola[1][position];
    ola[0][position] = ola[1][position] = hola[0][position] = hola[1][position] = 0; ++samples;
    if (frameNow) frame();
    position = (position + 1) % size;
    return out;
  }
};

struct State {
  Core cores[2];
  Settings s;
  double rate, right, harmL, harmR, fade;
  int current, desired, desiredOverlap, warm;
  bool changing, chain;
  soemdsp::spectral::SpecBus* out;
  unsigned int slotEpoch[2]; int slotSize[2], slotOverlap[2];

  void reset() {
    for (auto& c : cores) { c.link.clear(); c.overlap = desiredOverlap; c.reset(desired); }
    rate = 0; right = harmL = harmR = 0; fade = 0;
    current = warm = 0; changing = chain = false;
  }
  void initialize() {
    soemdsp::spectral::fft_prepare(); s = Settings{}; desired = 2048; desiredOverlap = 4; out = nullptr;
    for (auto& c : cores) c.link.epoch = 0;
    reset();
  }
  void feed(Core& c) const { c.s = s; c.rate = rate; }
  void source(double fIn, int flags) { s.fPatched = (flags & 1) != 0; s.fHz = __builtin_isfinite(fIn) ? fIn : 0; } // SAFETY: non-finite F would break the source Hz

  double tick(double left, double r, double mix, double sr, double fIn, int flags) {
    // SAFETY: non-finite audio or an invalid sample rate would poison delay state
    if (!__builtin_isfinite(left) || !__builtin_isfinite(r) || !__builtin_isfinite(sr) || sr <= 100
        || !__builtin_isfinite((float)left) || !__builtin_isfinite((float)r)) { reset(); return 0; }
    if (chain) reset();
    if (rate != sr) { reset(); rate = sr; }
    source(fIn, flags);
    const double m = __builtin_isfinite(mix) ? mix : 0; // SAFETY: non-finite Mix would poison the dry/wet sum
    if (!changing && (cores[current].size != desired || cores[current].overlap != desiredOverlap)) {
      Core& to = cores[1 - current];
      to.overlap = desiredOverlap; to.reset(desired); to.follow(cores[current]);
      warm = desired; fade = 0; changing = true;
    }
    using namespace soemdsp::spectral;
    const int followed = current; double published = 0;
    Core& a = cores[current];
    feed(a);
    chain_publish_setup(a.link, out, current, a.size, a.overlap, m);
    double y = a.tick(left, r, m), yr = a.right, hl = a.harmL, hr = a.harmR;
    if (changing) {
      Core& b = cores[1 - current];
      feed(b);
      chain_publish_setup(b.link, out, 1 - current, b.size, b.overlap, m);
      const double yb = b.tick(left, r, m), ybr = b.right;
      if (warm > 0) --warm;
      else {
        const double g = dual_gain(fade);
        y += g * (yb - y); yr += g * (ybr - yr); published = g;
        hl += g * (b.harmL - hl); hr += g * (b.harmR - hr);
        fade += dual_fade_step(rate);
        if (fade >= 1) { current = 1 - current; changing = false; }
      }
    }
    chain_publish_mix(out, followed, published, cores[current].size);
    right = yr; harmL = hl; harmR = hr;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right) || !__builtin_isfinite(hl) || !__builtin_isfinite(hr)) { reset(); rate = sr; return 0; } // SAFETY: a non-finite output must not leak; recover clean state
    return y;
  }
  double chainSample(const soemdsp::spectral::SpecBus& inA, int chA, const soemdsp::spectral::SpecBus* inB, int chB, int f,
                     double mix, double sr, bool bypass, double fIn, int flags) {
    using namespace soemdsp::spectral;
    if (!__builtin_isfinite(sr) || sr <= 100) { reset(); return 0; } // SAFETY: an invalid sample rate would break hop/latency math
    if (rate != sr) { reset(); rate = sr; }
    if (!chain) {
      chain = true; changing = false;
      slotEpoch[0] = slotEpoch[1] = ~0u; slotSize[0] = slotSize[1] = slotOverlap[0] = slotOverlap[1] = 0;
    }
    source(fIn, flags);
    const Core& before = cores[current];
    double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, __builtin_isfinite(mix) ? mix : 0, bypass, right, // SAFETY: non-finite Mix would poison the published blend
      [&before](Core& c, int n, int ov) { const bool other = &c != &before; c.overlap = ov; c.reset(n); if (other) c.follow(before); },
      [this](Core& c, bool frameNow) { feed(c); return c.chainTick(frameNow); });
    // Harmonics L / R: the same per-stream crossfade on the head's samples.
    const int a = inA.a[f] & 1; const double g = inA.fade[f];
    harmL = inA.stream[a].size ? cores[a].harmL : 0; harmR = inA.stream[a].size ? cores[a].harmR : 0;
    if (g > 0 && inA.stream[1 - a].size) { harmL += g * (cores[1 - a].harmL - harmL); harmR += g * (cores[1 - a].harmR - harmR); }
    current = a;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right) || !__builtin_isfinite(harmL) || !__builtin_isfinite(harmR)) { reset(); rate = sr; return 0; } // SAFETY: a non-finite chain output must not leak; recover clean state
    return y;
  }
};

State* pool[kCapacity]{};
State* get(int h) { return h > 0 && h <= kCapacity ? pool[h - 1] : nullptr; }

const char metadata[] = R"json({"module":"spectral_harmonic_exciter","targetType":"spectralHarmonicExciter","label":"Spectral Harmonic Exciter","kind":"effect","inputs":["In","Left","Right","f"],"outputs":["Mono","Left","Right","Harmonics L","Harmonics R"]})json";
}  // namespace

extern "C" int soemdsp_spectral_harmonic_exciter_create() {
  for (int i = 0; i < kCapacity; ++i) if (!pool[i]) {
    auto* s = static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));
    if (!s) return 0;
    s->initialize();
    pool[i] = s;
    return i + 1;
  }
  return 0;
}
extern "C" void soemdsp_spectral_harmonic_exciter_destroy(int h) { if (auto* s = get(h)) { soemdsp::memory_pool::release(s); pool[h - 1] = nullptr; } }
extern "C" void soemdsp_spectral_harmonic_exciter_reset(int h) { if (auto* s = get(h)) { const double r = s->rate; s->reset(); s->rate = r; } }
// FFT Size 512..16384 (powers of two). safety: any other size has no transform; it is refused (-1) and the current size kept.
extern "C" int soemdsp_spectral_harmonic_exciter_set_fft_size(int h, int size) { auto* p = get(h); if (!p || !valid_size(size)) return -1; /* SAFETY: FFT Size must be one of the compiled sizes */ p->desired = size; return 0; }
extern "C" int soemdsp_spectral_harmonic_exciter_fft_size(int h) { auto* p = get(h); return p ? p->cores[p->current].size : 0; }
// Overlap (frames per window). safety: only 1, 2, 4, 8, 16 divide every window size.
extern "C" int soemdsp_spectral_harmonic_exciter_set_overlap(int h, int overlap) {
  auto* p = get(h); if (!p || !soemdsp::spectral::valid_overlap(overlap)) return -1; /* SAFETY: Overlap must be one of the compiled factors */ p->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_harmonic_exciter_overlap(int h) { auto* p = get(h); return p ? p->cores[p->current].overlap : 0; }
extern "C" void soemdsp_spectral_harmonic_exciter_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* p = get(h)) p->out = out; }
extern "C" void soemdsp_spectral_harmonic_exciter_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_harmonic_exciter_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, double mix, double rate, int bypass, double fHz, int flags) {
  auto* p = get(h); if (!p || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0; // SAFETY: a sample outside the quantum has no frame slot
  return p->chainSample(*inA, chA & 1, inB, chB & 1, f, mix, rate, bypass != 0, fHz, flags);
}
// Drive, Tilt, Odd/Even, Count (fractional: the newest fades). Ranges live in the parameter definition, not here.
extern "C" void soemdsp_spectral_harmonic_exciter_set_harmonics(int h, double drive, double tilt, double oddEven, double count, double stereo) {
  auto* p = get(h); if (!p) return;
  // SAFETY: non-finite parameter values would poison the spectrum; treat as 0
  p->s.drive = __builtin_isfinite(drive) ? drive : 0; p->s.tilt = __builtin_isfinite(tilt) ? tilt : 0;
  p->s.oddEven = __builtin_isfinite(oddEven) ? oddEven : 0; p->s.count = __builtin_isfinite(count) ? count : 0;
  p->s.stereo = __builtin_isfinite(stereo) ? stereo : 0;
}
// Spacing 0 Harmonic / 1 Inharmonic / 2 Octave (existing 0 and 1 keep their meaning). Stretch is the exponent e (0 = the pure law),
// Phase 0 Locked / 1 Free, Focus Lo / Hi (Hz), Threshold (dB, peak mode only). Ranges live in the parameter definition, not here.
extern "C" void soemdsp_spectral_harmonic_exciter_set_source(int h, double spacing, double stretch, double phase, double focusLo, double focusHi,
  double thresholdDb) {
  auto* p = get(h); if (!p) return;
  p->s.mode = 0;
  if (__builtin_isfinite(spacing)) { const int m = (int)dsp_floor(spacing + 0.5); if (m == 1 || m == 2) p->s.mode = m; }
  p->s.stretch = __builtin_isfinite(stretch) ? stretch : 0; // SAFETY: non-finite Stretch would make every ratio NaN
  p->s.phaseFree = __builtin_isfinite(phase) && phase >= 0.5 ? 1 : 0;
  p->s.focusLo = __builtin_isfinite(focusLo) ? focusLo : 0; // SAFETY: non-finite Focus Lo is treated as 0 Hz
  p->s.focusHi = __builtin_isfinite(focusHi) ? focusHi : 0; // SAFETY: non-finite Focus Hi is treated as 0 Hz
  p->s.thresholdDb = __builtin_isfinite(thresholdDb) ? thresholdDb : 0; // SAFETY: non-finite Threshold would break the peak gate
}
// One stereo sample: returns Left (Mix output), Right via _right, the added partials via _harmonics / _harmonics_right.
// flags bit0 = F wired: fHz is the one source (no peak search).
extern "C" double soemdsp_spectral_harmonic_exciter_sample(int h, double left, double right, double mix, double rate, double fHz, int flags) {
  auto* p = get(h); return p ? p->tick(left, right, mix, rate, fHz, flags) : 0;
}
extern "C" double soemdsp_spectral_harmonic_exciter_right(int h) { auto* p = get(h); return p ? p->right : 0; }
extern "C" double soemdsp_spectral_harmonic_exciter_harmonics(int h) { auto* p = get(h); return p ? p->harmL : 0; }
extern "C" double soemdsp_spectral_harmonic_exciter_harmonics_right(int h) { auto* p = get(h); return p ? p->harmR : 0; }
extern "C" int soemdsp_spectral_harmonic_exciter_latency() { return 2048; }
extern "C" int soemdsp_spectral_harmonic_exciter_latency_for_handle(int h) { return soemdsp_spectral_harmonic_exciter_fft_size(h); }
extern "C" int soemdsp_spectral_harmonic_exciter_version() { return 1; }
extern "C" const char* soemdsp_spectral_harmonic_exciter_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_harmonic_exciter_metadata_json_size() { return sizeof(metadata) - 1; }
// Display / test taps (read-only), of the core the output follows: input bin power (bin_power_lr_sum scale), per-bin out / in gain
// in dB, the added partials of the last frame (Hz, level in the same dB scale as the power; Left channel's list) and the sources.
extern "C" int soemdsp_spectral_harmonic_exciter_display_bins(int h) { auto* p = get(h); return p ? p->cores[p->current].bins : 0; }
extern "C" double soemdsp_spectral_harmonic_exciter_display_size(int h) { auto* p = get(h); return p ? p->cores[p->current].size : 0; }
extern "C" const double* soemdsp_spectral_harmonic_exciter_display_power(int h) { auto* p = get(h); return p ? p->cores[p->current].power : nullptr; }
extern "C" const double* soemdsp_spectral_harmonic_exciter_display_gain(int h) { auto* p = get(h); return p ? p->cores[p->current].gainDb : nullptr; }
extern "C" double soemdsp_spectral_harmonic_exciter_display_rate(int h) { auto* p = get(h); return p && p->rate > 0 ? p->rate : 0; } // SAFETY: a non-positive rate is not a usable display Hz scale
extern "C" double soemdsp_spectral_harmonic_exciter_display_frames(int h) {
  auto* p = get(h); if (!p) return 0;
  const Core& c = p->cores[p->current]; return (double)(c.samples / (unsigned long long)(c.size / c.overlap));
}
extern "C" int soemdsp_spectral_harmonic_exciter_partial_slots() { return kMaxPartials; }
extern "C" int soemdsp_spectral_harmonic_exciter_partial_count(int h) { auto* p = get(h); return p ? p->cores[p->current].partialCount : 0; }
extern "C" const double* soemdsp_spectral_harmonic_exciter_partial_hz(int h) { auto* p = get(h); return p ? p->cores[p->current].partialHz : nullptr; }
extern "C" const double* soemdsp_spectral_harmonic_exciter_partial_db(int h) { auto* p = get(h); return p ? p->cores[p->current].partialDb : nullptr; }
extern "C" int soemdsp_spectral_harmonic_exciter_source_count(int h) { auto* p = get(h); return p ? p->cores[p->current].srcCount : 0; }
extern "C" const double* soemdsp_spectral_harmonic_exciter_source_hz(int h) { auto* p = get(h); return p ? p->cores[p->current].srcHz : nullptr; }