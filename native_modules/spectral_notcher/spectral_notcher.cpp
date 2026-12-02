// soemdsp-native-module: spectral_notcher
// soemdsp-native-label: Spectral Notcher
// soemdsp-native-target: spectralNotcher
// soemdsp-native-kind: effect
//
// Spectral Notcher (docs/handoffs/ready/SPECTRAL-NOTCHER-1.md): an STFT phaser.
// Notches are made by scaling STFT bins, so they can be perfectly deep (Depth 1
// zeroes the bins) and sit anywhere. Periodic Hann, FFT Size 512..16384
// (default 2048) and Overlap 1x / 2x / 4x / 8x / 16x (default 4x), stereo, latency = FFT Size
// (dry is delayed to match). Size / Overlap edits warm a second engine and
// crossfade for 50 ms. A frame cable carries the notched frames (spectral
// chain); as a chain member it notches the head's frames instead of its input.
//
// Notch coordinate q (one unit = one step of the spacing law). Notch slot i
// (0..N, N = ceil(Count)) sits at q = wrap(i + phi_i) in [-1, N): phi_i holds
// Sweep, Drift (endless), Spread (per-notch wobble), Envelope and Stereo
// offsets. The slot crossing q = -1 / N is silent: weights fade in over
// [-1, 0] and out over [N-1, N] (smoothstep), so endless Drift never jumps.
// Spread curve warps q (bunch low / high), then the spacing law gives Hz:
//   0 Harmonic    f0 (1 + q)
//   1 Inharmonic  f0 (1 + q)^(1 + e), e = +-(0.05 + 0.75 |Stretch|): never 0
//   2 Octave      Base 2^(q / PerOctave)
//   3 Frequency   Offset + q Spacing
// f0 source, first patched jack wins: ƒ (absolute Hz) > Pitch (♯/♭ MIDI note,
// A4 = 69 = 440 Hz) > Frequency knob if Source is Frequency > harmonic-sum
// bin-peak estimate of the input. Glide smooths it in log frequency.
// The Frequency control matches the oscillator Frequency knob; a wired ƒ
// replaces it (including 0 Hz). Default Source is Track, so a module with
// neither jack patched still estimates (standalone defaults stay bit-identical).
// Per bin, pass = prod(1 - D_i p_i(k)); p morphs a flat-bottomed notch (Shape 0)
// into a raised-cosine dip (Shape 1); Edge adds shoulder peaks. Invert -1 keeps
// pass (notches), 0 = flat, +1 keeps 1 - pass (peaks).
#include <soemdsp/soemdsp.hpp>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/analog_filter_trig.h>
#include <soemdsp/math/midi_hz.h>
#include <soemdsp/spectral/f0_harmonic_sum.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_scale.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/utility/memory_pool.h>

namespace {
using namespace soemdsp_maths;

constexpr int kMaxSize = 16384, kMaxBins = kMaxSize / 2 + 1, kMaxNotches = 64, kSlots = kMaxNotches + 1;
constexpr int kCapacity = 32;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;

// SAFETY: helper for internal derived ranges (never a knob limit); non-finite input maps to lo.
inline double clampd(double v, double lo, double hi) { return !(v == v) ? lo : v < lo ? lo : v > hi ? hi : v; }
// SAFETY: non-finite guard for parameter values: a NaN keeps the fallback; any finite value passes through unchanged.
inline double finite_or(double v, double fallback) { return __builtin_isfinite(v) ? v : fallback; }
// SAFETY: the log needs a positive frequency; only a non-positive / tiny value is raised, there is no musical range.
inline double positive_hz(double hz) { return hz > 1e-3 ? hz : 1e-3; }
// SAFETY: slot count for the notch loop: >= 0 so the wrap span n + 1 is positive, <= kSlots so the double-to-int cast is defined.
inline int notch_slots(double count) { return count > 0 ? (count < kSlots ? (int)dsp_ceil(count) : kSlots) : 0; }
inline double frac(double v) { return v - dsp_floor(v); }
// SAFETY: smoothstep domain is 0..1 (internal, not a knob).
inline double smooth01(double t) { t = clampd(t, 0, 1); return t * t * (3 - 2 * t); }

struct Settings {
  int mode = 0;
  double stretch = 0.5, baseHz = 100, perOctave = 3, offsetHz = 100, spacingHz = 200;
  double sweep = 0, count = 8, width = 4, depth = 1, shape = 0, invert = -1;
  double spread = 0, drift = 0, glide = 0, stereo = 0, envFollow = 0, edge = 0;
  double spreadCurve = 0, depthCurve = 0, widthCurve = 0, tiltCurve = 0, driftCurve = 0;
};

// One STFT engine at one FFT Size / Overlap. The State runs two so a Size / Overlap edit can warm the new one and crossfade.
struct Core {
  float input[2][kMaxSize], ola[2][kMaxSize], window[kMaxSize];
  soemdsp::spectral::SharedRows<0> re; soemdsp::spectral::SharedRows<1> im; // the shared FFT scratch (spec_scratch.h): working frames, not state
  double power[kMaxBins], gainDb[kMaxBins], gain[2][kMaxBins], shoulder[kMaxBins];
  double notchHz[kSlots], notchWeight[kSlots], driftPhase[kSlots];
  Settings s;  // copied from the State every sample
  double rate, f0, f0Raw, env, time, right, pitchHz;
  bool f0Forced;
  unsigned long long samples;
  int size, bins, overlap, position, hop;  // overlap: frames per window, hop = size / overlap; set before reset
  soemdsp::spectral::ChainLink link;      // published frames and chain membership

  void reset(int n) {
    size = n; bins = n / 2 + 1; ++link.epoch;
    soemdsp::spectral::hann_window(window, n, n);
    for (int i = 0; i < n; ++i) for (int c = 0; c < 2; ++c) input[c][i] = ola[c][i] = 0;
    for (int k = 0; k < bins; ++k) { power[k] = 0; gainDb[k] = 0; gain[0][k] = gain[1][k] = 1; shoulder[k] = 1; }
    for (int i = 0; i < kSlots; ++i) { notchHz[i] = 0; notchWeight[i] = 0; driftPhase[i] = 0; }
    f0 = f0Raw = 220; env = 0; time = 0; right = 0; pitchHz = 0; samples = 0; position = hop = 0;
    f0Forced = false;
  }
  // A new core takes over the running analysis (pitch, envelope, drift and wobble clocks), so a Size edit does not jump the notches.
  void follow(const Core& o) {
    f0 = o.f0; f0Raw = o.f0Raw; env = o.env; time = o.time; samples = o.samples;
    pitchHz = o.pitchHz; f0Forced = o.f0Forced;
    for (int i = 0; i < kSlots; ++i) driftPhase[i] = o.driftPhase[i];
  }

  // Harmonic-sum f0 estimate (50..1000 Hz) of this frame; a quiet frame holds the last estimate.
  void estimate_f0() { soemdsp::spectral::f0_harmonic_sum(power, bins, rate / size, f0Raw); }

  double law(double q, double pitch) const {
    switch (s.mode) {
      case 0: return pitch * (1 + q);
      case 1: {
        const double a = s.stretch;
        const double e = (a < 0 ? -1.0 : 1.0) * (0.05 + 0.75 * (a < 0 ? -a : a));
        const double base = 1 + q;
        return base <= 0 ? 0 : pitch * dsp_exp((1 + e) * dsp_ln(base));
      }
      case 2: {
        const double perOct = s.perOctave != 0 ? s.perOctave : 1;  // SAFETY: div-by-zero (Per Oct 0 is outside its definition)
        return s.baseHz * dsp_exp2(q / perOct);
      }
      default: return s.offsetHz + q * s.spacingHz;
    }
  }

  void place(int ch, double pitch, double envAmount) {
    const double count = s.count;
    const int n = notch_slots(count);
    const double fracCount = count - dsp_floor(count);
    const double span = n + 1;
    const double gamma = dsp_exp2(1.5 * s.spreadCurve);
    const double stereo = (ch == 0 ? 0.5 : -0.5) * s.stereo;
    const double spread = s.spread;
    const double nyquist = 0.5 * rate, binHz = rate / size;
    const double width = s.width;
    // SAFETY: derived depth (Depth + Env) must stay 0..1 so the per-bin gain 1 - d p cannot go negative; Depth itself is limited only by its definition.
    const double depth0 = clampd(s.depth + envAmount, 0, 1);
    double* g = gain[ch];
    for (int k = 0; k < bins; ++k) { g[k] = 1; shoulder[k] = 1; }
    for (int i = 0; i < kSlots; ++i) {
      if (i > n) { if (ch == 0) { notchHz[i] = 0; notchWeight[i] = 0; } continue; }
      const double wobble = spread * 0.5 * dsp_sin_turns(frac(time * (0.07 + 0.53 * frac(i * 0.6180339887 + 0.31)) + frac(i * 0.3819660113)));
      double q = frac((i + driftPhase[i] + s.sweep + wobble + envAmount + stereo + 1) / span) * span - 1;
      double w = q < 0 ? smooth01(q + 1) : (q > n - 1 ? smooth01(n - q) : 1);
      if (i == n - 1 && fracCount > 0) w *= fracCount;  // Count morph: the newest notch fades in
      const double u = (q + 1) / span;                  // 0..1 along the index
      // SAFETY: the log needs u > 0.
      const double qw = gamma == 1.0 ? q : span * dsp_exp(gamma * dsp_ln(u > 1e-12 ? u : 1e-12)) - 1;
      const double hz = law(qw, pitch);
      // SAFETY: u is the internal index fraction, kept 0..1 (not a knob).
      const double x = clampd(u, 0, 1) * 2 - 1;         // -1 low .. +1 high notch
      // SAFETY: derived tilt weight is a 0..1 attenuation of depth, not a knob limit.
      const double tilt = clampd(1 - s.tiltCurve * dsp_ln(hz > 1 ? hz / 632.0 : 1 / 632.0) / (5 * 0.6931471805599453), 0, 1);
      // SAFETY: derived per-notch depth weight is 0..1 so the notch gain cannot go negative.
      const double d = depth0 * clampd(1 + s.depthCurve * x, 0, 1) * tilt * w;
      if (ch == 0) { notchHz[i] = hz; notchWeight[i] = d; }
      if (!(hz > 0) || hz >= nyquist || !(d > 0)) continue;
      const double wi = width * dsp_exp2(1.5 * s.widthCurve * x);
      const double half = wi * 0.5 > 0.5 ? wi * 0.5 : 0.5;
      const double center = hz / binHz;
      // SAFETY: bin index bounds (the double-to-int cast must not overflow and k must stay inside the spectrum).
      const int k0 = (int)clampd(dsp_floor(center - 2.3 * half), 0, bins), k1 = (int)clampd(dsp_ceil(center + 2.3 * half), 0, bins);
      const double shape = s.shape, edge = s.edge;
      for (int k = k0; k <= k1 && k < bins; ++k) {
        const double dist = (k > center ? k - center : center - k) / half;
        const double hard = dist <= 1 ? 1 : 0;
        const double soft = dist < 2 ? 0.5 + 0.5 * dsp_cos_turns(dist * 0.25) : 0;
        const double p = hard + shape * (soft - hard);
        g[k] *= 1 - d * p;
        if (edge > 0 && dist > 0.6 && dist < 2.3) {
          const double t = (dist - 1.35) / 0.3;
          const double boost = 1 + 0.6 * edge * d * dsp_exp(-t * t);
          if (boost > shoulder[k]) shoulder[k] = boost;
        }
      }
    }
    const double v = s.invert, av = v < 0 ? -v : v;
    for (int k = 0; k < bins; ++k) {
      const double pass = g[k] < 0 ? 0 : g[k];  // SAFETY: a notch gain never goes negative
      double out = v < 0 ? 1 + av * (pass - 1) : 1 - v * pass;
      out *= 1 + av * (shoulder[k] - 1);
      g[k] = out;
    }
  }

  void frame() {
    const int pubIndex = link.begin();
    double ms = 0;
    for (int c = 0; c < 2; ++c) {
      if (link.take(c, re[c], im[c], bins)) {
        // A chain member has the head's frame, not the samples: the windowed energy by Parseval, over the Hann's mean square 3/8.
        double e = (double)re[c][0] * re[c][0] + (double)re[c][bins - 1] * re[c][bins - 1];
        for (int k = 1; k < bins - 1; ++k) e += 2 * ((double)re[c][k] * re[c][k] + (double)im[c][k] * im[c][k]);
        ms += e / size / 0.375;
      } else {
        for (int i = 0; i < size; ++i) {
          const float x = input[c][(position + 1 + i) % size];
          ms += (double)x * x;
          re[c][i] = x * window[i]; im[c][i] = 0;
        }
        transform(size, re[c], im[c], false);
      }
      link.keep(c, re[c], im[c], bins);
    }
    for (int k = 0; k < bins; ++k) {
      double v = 0;
      for (int c = 0; c < 2; ++c) v += (double)re[c][k] * re[c][k] + (double)im[c][k] * im[c][k];
      // L/R mean, one-sided, Hann-normalized: a full-scale sine's peak bin reads ~ -3 dB.
      power[k] = soemdsp::spectral::bin_power_lr_sum(v, k, size);
    }
    const double dt = (double)(size / overlap) / rate;
    time += dt;
    if (time > 1e6) time -= 1e6;
    // ƒ / Pitch / Frequency, or estimate; Glide smooths in log frequency.
    if (f0Forced || pitchHz > 0) f0Raw = pitchHz; else estimate_f0();
    const double glide = s.glide;
    const double tau = glide * glide * 1.5;
    const double a = tau > 1e-4 ? dsp_exp(-dt / tau) : 0;
    const double target = dsp_ln(positive_hz(f0Raw));
    f0 = a > 0 ? dsp_exp(target + a * (dsp_ln(positive_hz(f0)) - target)) : positive_hz(f0Raw);
    // Envelope: frame RMS, -50 dBFS -> 0 .. -6 dBFS -> 1, 10 ms attack / 200 ms release.
    // SAFETY: the envelope level is a derived 0..1 signal measure (-50 dBFS .. -6 dBFS), not a knob.
    const double lvl = clampd((4.342944819032518 * dsp_ln(ms / (2.0 * size) + 1e-20) + 50) / 44, 0, 1);
    const double pole = dsp_exp(-dt / (lvl > env ? 0.010 : 0.200));
    env = lvl + pole * (env - lvl);
    const double envAmount = s.envFollow * env;
    // Endless Drift: per-notch rate (Drift curve along the index, Spread detunes).
    const double drift = s.drift;
    const double speed = drift * (drift < 0 ? -drift : drift) * 3.0;  // spacing units per second
    const int n = notch_slots(s.count);
    for (int i = 0; i < kSlots; ++i) {
      const double x = (double)i / (n > 0 ? n : 1) * 2 - 1;
      // SAFETY: derived per-notch drift-rate factor is 0..2 (a rate scale, not a knob limit).
      double r = speed * clampd(1 + s.driftCurve * x, 0, 2);
      r *= 1 + s.spread * (frac(i * 0.7548776662) - 0.5);
      driftPhase[i] = frac((driftPhase[i] + r * dt) / (n + 1)) * (n + 1);  // the wrap period: no jump
    }
    const double pitch = f0;
    place(0, pitch, envAmount);
    if (s.stereo != 0) place(1, pitch, envAmount);
    else for (int k = 0; k < bins; ++k) gain[1][k] = gain[0][k];
    for (int k = 0; k < bins; ++k) gainDb[k] = gain[0][k] > 0 ? 8.685889638065035 * dsp_ln(gain[0][k]) : -400;
    // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8 (2/3 at 4x).
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    for (int c = 0; c < 2; ++c) {
      for (int k = 0; k < bins; ++k) {
        const float gk = (float)gain[c][k];
        re[c][k] *= gk; im[c][k] *= gk;
        if (k > 0 && k < size / 2) { re[c][size - k] = re[c][k]; im[c][size - k] = -im[c][k]; }
      }
      link.finish(c, pubIndex, re[c], im[c], size);
      transform(size, re[c], im[c], true);
      soemdsp::spectral::stft_overlap_add(ola[c], re[c], window, olaGain, position, size);
    }
  }

  // One sample of this core: its own dry (the input delayed by the FFT Size) / wet blend.
  double tick(double left, double r, double m) {
    const double dry[2] = {input[0][position], input[1][position]};
    const double wet[2] = {ola[0][position], ola[1][position]};
    ola[0][position] = ola[1][position] = 0;
    input[0][position] = (float)left; input[1][position] = (float)r; ++samples;
    if (++hop == size / overlap) { hop = 0; frame(); }
    position = (position + 1) % size;
    right = dry[1] + m * (wet[1] - dry[1]);
    return dry[0] + m * (wet[0] - dry[0]);
  }
  // A chain member's sample: the same read / overlap-add timing, with the frame (when the head analysed one this sample) from the
  // cable. The output is the resynthesis alone: the dry path is the head's, and Mix was applied to the frames.
  double chainTick(bool frameNow) {
    const double out = ola[0][position]; right = ola[1][position];
    ola[0][position] = ola[1][position] = 0; ++samples;
    if (frameNow) frame();
    position = (position + 1) % size;
    return out;
  }
};

struct State {
  Core cores[2];
  Settings s;
  double rate, right, pitchHz, fade, fHz, freqHz;
  int current, desired, desiredOverlap, warm, flags;
  bool changing, chain, f0Forced;
  soemdsp::spectral::SpecBus* out;  // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2]; int slotSize[2], slotOverlap[2];

  void reset() {
    for (auto& c : cores) { c.link.clear(); c.overlap = desiredOverlap; c.reset(desired); }
    rate = 0; right = 0; pitchHz = 0; fade = 0; fHz = 0; freqHz = 0;
    current = warm = flags = 0; changing = chain = f0Forced = false;
  }
  void initialize() {  // the pool hands out raw memory
    soemdsp::spectral::fft_prepare(); s = Settings{}; desired = 2048; desiredOverlap = 4; out = nullptr;
    for (auto& c : cores) c.link.epoch = 0;
    reset();
  }
  void feed(Core& c) const { c.s = s; c.rate = rate; c.pitchHz = pitchHz; c.f0Forced = f0Forced; }

  // flags: bit0 = ƒ wired (fIn is Hz), bit1 = Pitch wired (pitch is MIDI), bit2 = Frequency mode (freqIn is Hz).
  // When flags is 0, pitch is the legacy explicit Hz used by existing tests (0 = estimate).
  void applySources(double pitch, double fIn, double freqIn, int sourceFlags) {
    flags = sourceFlags;
    fHz = fIn;
    freqHz = freqIn;
    if (sourceFlags & 1) {
      pitchHz = __builtin_isfinite(fIn) ? fIn : 0;
      f0Forced = true;
    } else if (sourceFlags & 2) {
      pitchHz = __builtin_isfinite(pitch) ? soemdsp::math::midi_to_hz(pitch) : 0;
      f0Forced = true;
    } else if (sourceFlags & 4) {
      pitchHz = __builtin_isfinite(freqIn) ? freqIn : 0;
      f0Forced = true;
    } else {
      pitchHz = __builtin_isfinite(pitch) && pitch > 0 ? pitch : 0;  // SAFETY: non-finite / non-positive Pitch input means "no pitch"
      f0Forced = false;
    }
  }

  double tick(double left, double r, double pitch, double mix, double sr, double fIn = 0, double freqIn = 0, int sourceFlags = 0) {
    if (!__builtin_isfinite(left) || !__builtin_isfinite(r) || !__builtin_isfinite(sr) || sr <= 100
        || !__builtin_isfinite((float)left) || !__builtin_isfinite((float)r)) { reset(); return 0; }
    if (chain) reset();  // leaving a chain starts this module's own analysis afresh
    if (rate != sr) { reset(); rate = sr; }
    applySources(pitch, fIn, freqIn, sourceFlags);
    const double m = finite_or(mix, 1);
    if (!changing && (cores[current].size != desired || cores[current].overlap != desiredOverlap)) {
      Core& to = cores[1 - current];
      to.overlap = desiredOverlap; to.reset(desired); to.follow(cores[current]);
      warm = desired; fade = 0; changing = true;
    }
    using namespace soemdsp::spectral;
    const int followed = current; double published = 0;  // the output's crossfade towards the other core, for the chain
    Core& a = cores[current];
    feed(a);
    chain_publish_setup(a.link, out, current, a.size, a.overlap, m);
    double y = a.tick(left, r, m), yr = a.right;
    if (changing) {
      Core& b = cores[1 - current];
      feed(b);
      chain_publish_setup(b.link, out, 1 - current, b.size, b.overlap, m);
      const double yb = b.tick(left, r, m), ybr = b.right;
      if (warm > 0) --warm;
      else {
        const double g = soemdsp::spectral::dual_gain(fade);
        y += g * (yb - y); yr += g * (ybr - yr); published = g;
        fade += soemdsp::spectral::dual_fade_step(rate);
        if (fade >= 1) { current = 1 - current; changing = false; }
      }
    }
    chain_publish_mix(out, followed, published, cores[current].size);
    right = yr;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); rate = sr; return 0; }
    return y;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample). Pitch and ƒ stay audio-rate.
  double chainSample(const soemdsp::spectral::SpecBus& inA, int chA, const soemdsp::spectral::SpecBus* inB, int chB, int f,
                     double pitch, double mix, double sr, bool bypass, double fIn = 0, double freqIn = 0, int sourceFlags = 0) {
    using namespace soemdsp::spectral;
    if (!__builtin_isfinite(mix) || !__builtin_isfinite(sr) || sr <= 100) { reset(); return 0; }
    if (rate != sr) { reset(); rate = sr; }
    if (!chain) {
      chain = true; changing = false;
      slotEpoch[0] = slotEpoch[1] = ~0u; slotSize[0] = slotSize[1] = slotOverlap[0] = slotOverlap[1] = 0;
    }
    applySources(pitch, fIn, freqIn, sourceFlags);
    const Core& before = cores[current];
    double y = chain_member_sample(cores, slotEpoch, slotSize, slotOverlap, out, inA, chA, inB, chB, f, mix, bypass, right,
      [&before](Core& c, int n, int ov) {
        // Keep the running analysis when the other core has it (the head changed size); a core restarting itself starts afresh.
        const bool other = &c != &before;
        c.overlap = ov; c.reset(n); if (other) c.follow(before);
      },
      [this](Core& c, bool frameNow) { feed(c); return c.chainTick(frameNow); });
    current = inA.a[f] & 1;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); rate = sr; return 0; }
    return y;
  }
};

State* pool[kCapacity]{};
State* get(int h) { return h > 0 && h <= kCapacity ? pool[h - 1] : nullptr; }

const char metadata[] = R"json({"module":"spectral_notcher","targetType":"spectralNotcher","label":"Spectral Notcher","kind":"effect","inputs":["In","Left","Right","Pitch","f"],"outputs":["Mono","Left","Right"]})json";
}  // namespace

extern "C" int soemdsp_spectral_notcher_create() {
  for (int i = 0; i < kCapacity; ++i) if (!pool[i]) {
    auto* s = static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));
    if (!s) return 0;
    s->initialize();
    pool[i] = s;
    return i + 1;
  }
  return 0;
}
extern "C" void soemdsp_spectral_notcher_destroy(int h) { if (auto* s = get(h)) { soemdsp::memory_pool::release(s); pool[h - 1] = nullptr; } }
extern "C" void soemdsp_spectral_notcher_reset(int h) { if (auto* s = get(h)) { const double r = s->rate; s->reset(); s->rate = r; } }
// FFT Size 512..16384 (powers of two). safety: any other size has no transform; it is refused (-1) and the current size kept.
extern "C" int soemdsp_spectral_notcher_set_fft_size(int h, int size) {
  auto* p = get(h); if (!p || !valid_size(size)) return -1;
  p->desired = size; return 0;
}
extern "C" int soemdsp_spectral_notcher_fft_size(int h) { auto* p = get(h); return p ? p->cores[p->current].size : 0; }
// Overlap (frames per window): the hop is N / overlap. safety: only a power of two from 2 to 16 divides every window size and keeps the
// overlap-add valid; the definition's choices (1x, 2x, 4x, 8x, 16x) decide which are offered.
extern "C" int soemdsp_spectral_notcher_set_overlap(int h, int overlap) {
  auto* p = get(h); if (!p || !soemdsp::spectral::valid_overlap(overlap)) return -1;
  p->desiredOverlap = overlap; return 0;
}
extern "C" int soemdsp_spectral_notcher_overlap(int h) { auto* p = get(h); return p ? p->cores[p->current].overlap : 0; }
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (fed frames on a spectral cable instead of audio); inA / chA feed its left channel, inB / chB its right.
extern "C" void soemdsp_spectral_notcher_chain_out(int h, soemdsp::spectral::SpecBus* out) { if (auto* p = get(h)) p->out = out; }
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_notcher_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_notcher_chain_sample(int h, const soemdsp::spectral::SpecBus* inA, int chA,
  const soemdsp::spectral::SpecBus* inB, int chB, int f, double pitchHz, double mix, double rate, int bypass,
  double fHz, double freqHz, int flags) {
  auto* p = get(h); if (!p || !inA || f < 0 || f >= soemdsp::spectral::kSpecMaxQuantum) return 0; // safety: a sample outside the quantum has no frame slot
  return p->chainSample(*inA, chA & 1, inB, chB & 1, f, pitchHz, mix, rate, bypass != 0, fHz, freqHz, flags);
}
extern "C" void soemdsp_spectral_notcher_set_spacing(int h, double mode, double stretch, double baseHz, double perOctave, double offsetHz, double spacingHz) {
  auto* p = get(h); if (!p) return;
  Settings& s = p->s;
  s.mode = (int)(finite_or(mode, 0) + 0.5); s.stretch = finite_or(stretch, s.stretch); s.baseHz = finite_or(baseHz, s.baseHz);
  s.perOctave = finite_or(perOctave, s.perOctave); s.offsetHz = finite_or(offsetHz, s.offsetHz); s.spacingHz = finite_or(spacingHz, s.spacingHz);
}
extern "C" void soemdsp_spectral_notcher_set_notches(int h, double sweep, double count, double width, double depth, double shape, double invert) {
  auto* p = get(h); if (!p) return;
  p->s.sweep = __builtin_isfinite(sweep) ? sweep : 0; p->s.count = finite_or(count, p->s.count); p->s.width = finite_or(width, p->s.width);
  p->s.depth = finite_or(depth, p->s.depth); p->s.shape = finite_or(shape, p->s.shape); p->s.invert = finite_or(invert, p->s.invert);
}
extern "C" void soemdsp_spectral_notcher_set_motion(int h, double spread, double drift, double glide, double stereo, double envFollow, double edge) {
  auto* p = get(h); if (!p) return;
  p->s.spread = finite_or(spread, p->s.spread); p->s.drift = finite_or(drift, p->s.drift); p->s.glide = finite_or(glide, p->s.glide);
  p->s.stereo = finite_or(stereo, p->s.stereo); p->s.envFollow = finite_or(envFollow, p->s.envFollow); p->s.edge = finite_or(edge, p->s.edge);
}
extern "C" void soemdsp_spectral_notcher_set_curves(int h, double spreadCurve, double depthCurve, double widthCurve, double tiltCurve, double driftCurve) {
  auto* p = get(h); if (!p) return;
  p->s.spreadCurve = finite_or(spreadCurve, p->s.spreadCurve); p->s.depthCurve = finite_or(depthCurve, p->s.depthCurve); p->s.widthCurve = finite_or(widthCurve, p->s.widthCurve);
  p->s.tiltCurve = finite_or(tiltCurve, p->s.tiltCurve); p->s.driftCurve = finite_or(driftCurve, p->s.driftCurve);
}
// One stereo sample: returns Left, Right via _right.
// flags 0: pitchHz > 0 is a legacy explicit Hz, else estimate. flags bit0 = use fHz (ƒ),
// bit1 = pitchHz is MIDI (♯/♭), bit2 = use freqHz (Frequency control).
extern "C" double soemdsp_spectral_notcher_sample(int h, double left, double right, double pitchHz, double mix, double rate,
  double fHz, double freqHz, int flags) {
  auto* p = get(h); return p ? p->tick(left, right, pitchHz, mix, rate, fHz, freqHz, flags) : 0;
}
extern "C" double soemdsp_spectral_notcher_right(int h) { auto* p = get(h); return p ? p->right : 0; }
extern "C" int soemdsp_spectral_notcher_latency() { return 2048; }
extern "C" int soemdsp_spectral_notcher_latency_for_handle(int h) { return soemdsp_spectral_notcher_fft_size(h); }
extern "C" int soemdsp_spectral_notcher_version() { return 2; }
extern "C" const char* soemdsp_spectral_notcher_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_notcher_metadata_json_size() { return sizeof(metadata) - 1; }
// Display / test taps (read-only): input bin power, the Left gain in dB (-400 = exact zero),
// notch slots (Hz, weight = effective depth incl. fades; 0 = silent) and the f0 in use, all of the core the output follows.
extern "C" int soemdsp_spectral_notcher_display_bins(int h) { auto* p = get(h); return p ? p->cores[p->current].bins : 0; }
extern "C" double soemdsp_spectral_notcher_display_size(int h) { auto* p = get(h); return p ? p->cores[p->current].size : 0; }
extern "C" const double* soemdsp_spectral_notcher_display_power(int h) { auto* p = get(h); return p ? p->cores[p->current].power : nullptr; }
extern "C" const double* soemdsp_spectral_notcher_display_gain(int h) { auto* p = get(h); return p ? p->cores[p->current].gainDb : nullptr; }
// SAFETY: display tap, an unset rate reads 0.
extern "C" double soemdsp_spectral_notcher_display_rate(int h) { auto* p = get(h); return p && p->rate > 0 ? p->rate : 0; }
extern "C" double soemdsp_spectral_notcher_display_frames(int h) {
  auto* p = get(h); if (!p) return 0;
  const Core& c = p->cores[p->current]; return (double)(c.samples / (unsigned long long)(c.size / c.overlap));
}
extern "C" int soemdsp_spectral_notcher_notch_slots() { return kSlots; }
extern "C" const double* soemdsp_spectral_notcher_notch_hz(int h) { auto* p = get(h); return p ? p->cores[p->current].notchHz : nullptr; }
extern "C" const double* soemdsp_spectral_notcher_notch_weight(int h) { auto* p = get(h); return p ? p->cores[p->current].notchWeight : nullptr; }
extern "C" double soemdsp_spectral_notcher_f0(int h) { auto* p = get(h); return p ? p->cores[p->current].f0 : 0; }