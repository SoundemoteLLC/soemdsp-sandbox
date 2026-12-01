// soemdsp::spectral chain helpers -- what a frame-based module needs to publish its frames down a cable and to run as a chain
// member (docs/SPECTRAL_CABLE_PLAN.md, Phase 3: implied chains). spec_bus.h has the frame format; this header has the per-core link
// and the member's per-sample driver, so every module follows the same rules:
//   - a frame is the one-sided spectrum (bins 0..N/2) of the periodic-Hann-windowed input, forward FFT unnormalised;
//   - a module publishes in + Mix (processed - in) (exactly its time-domain dry / wet blend after the overlap-add); a head's own audio
//     keeps its own dry / wet;
//   - a member takes the head's frames instead of analysing audio, resynthesises its own published frames with the same timing, and
//     crossfades on the head's samples; a bypassed member passes the frames through.
// Every spectral-chain module uses it; Gate / Contrast (spectral_engine.h) keep their own double-precision Mix blend of what goes out.
#pragma once
#include <soemdsp/spectral/spec_bus.h>
#include <soemdsp/spectral/spec_overlap.h>
#include <soemdsp/spectral/spec_scale.h>
#include <soemdsp/math/exp_log.h>

namespace soemdsp {
namespace spectral {

// A core's analysis buffers (the frame that came in, for Mix) hold re and im for both channels at the largest FFT Size. They exist only
// while the module takes part in a chain (it publishes frames or is fed them): the engine reserves one block of kSpecChainCores of these
// per participating module when the graph's chain plan changes (never in the audio callback's sample loop) and takes it back when the
// module leaves the chain.

// One core's side of the cable.
struct ChainLink {
  SpecStream* pubStream;  // where this core's frames go this sample (nullptr = nowhere)
  int pubOffset;          // the sample of the quantum they are stamped with
  float mix;              // Mix applied to the published frames
  bool member;            // the frames come from extRe / extIm instead of the core's own analysis
  bool kernelOff;         // a bypassed member: the frames pass through
  unsigned int epoch;     // counts the core's resets, so a member restarts when its head does
  const float* extRe[2];
  const float* extIm[2];
  // The frame that came in (for Mix): anRe[c][k], anIm[c][k]. Both are nullptr until attach() hands the core its buffers (the memory pool
  // zeroes new State, so a fresh core starts without them) and clear() leaves them alone. A core without buffers is not in a chain:
  // keepIn() is false, a member finds no frames to take and a head publishes nothing, so its audio is processed as a plain module.
  float (*anRe)[kSpecMaxBins];
  float (*anIm)[kSpecMaxBins];

  void attach(float* block) {
    if (block) { anRe = reinterpret_cast<float (*)[kSpecMaxBins]>(block); anIm = reinterpret_cast<float (*)[kSpecMaxBins]>(block + 2 * kSpecMaxBins); }
    else anRe = anIm = nullptr;
  }
  void clear() { pubStream = nullptr; pubOffset = 0; mix = 1; member = kernelOff = false; extRe[0] = extRe[1] = extIm[0] = extIm[1] = zero_bins(); }
  bool keepIn() const { return (member || pubStream) && anRe; }
  // A frame starts: its slot on the published stream (or -1).
  int begin() const { return pubStream && anRe ? stream_add_frame(*pubStream, pubOffset) : -1; }
  // The analysis of channel c: a member's comes from the cable (bins 0..N/2 into re / im). Returns true when it did.
  bool take(int c, float* re, float* im, int bins) const {
    if (!member || !anRe) return false;
    for (int k = 0; k < bins; ++k) { re[k] = extRe[c][k]; im[k] = extIm[c][k]; }
    return true;
  }
  // Remember the frame that came in (before the kernel), for Mix.
  void keep(int c, const float* re, const float* im, int bins) {
    if (!keepIn()) return;
    for (int k = 0; k < bins; ++k) { anRe[c][k] = re[k]; anIm[c][k] = im[k]; }
  }
  // After the kernel, before the inverse FFT: publish in + Mix (processed - in) and, for a member, make that the frame it resynthesises
  // (re / im full length N, conjugate half mirrored). A bypassed member publishes and resynthesises the frame that came in.
  void finish(int c, int pubIndex, float* re, float* im, int size) const {
    if (!keepIn()) return;
    const int bins = size / 2 + 1;
    float* outRe = pubIndex >= 0 ? pubStream->re[pubIndex][c] : nullptr;
    float* outIm = pubIndex >= 0 ? pubStream->im[pubIndex][c] : nullptr;
    const float m = kernelOff ? 0.0f : mix;
    for (int k = 0; k < bins; ++k) {
      const float vr = m >= 1 ? re[k] : m <= 0 ? anRe[c][k] : anRe[c][k] + m * (re[k] - anRe[c][k]);
      const float vi = m >= 1 ? im[k] : m <= 0 ? anIm[c][k] : anIm[c][k] + m * (im[k] - anIm[c][k]);
      if (outRe) { outRe[k] = vr; outIm[k] = vi; }
      if (member) {
        re[k] = vr; im[k] = k == 0 || k == bins - 1 ? 0 : vi;
        if (k > 0 && k < bins - 1) { re[size - k] = vr; im[size - k] = -vi; }
      }
    }
  }
};

// A module's cores get their analysis buffers from one block of N * kSpecAnFloats floats (nullptr takes them away).
template <class Core, int N>
inline void chain_attach(Core (&cores)[N], float* block) {
  static_assert(N <= kSpecChainCores, "the engine reserves a block for kSpecChainCores cores");
  for (int i = 0; i < N; ++i) cores[i].link.attach(block ? block + (long long)i * kSpecAnFloats : nullptr);
}

// A head, per core and sample: point the core's link at stream s of `out` (nullptr = not wired).
inline void chain_publish_setup(ChainLink& link, SpecBus* out, int s, int size, int overlap, double mix) {
  if (!out) { link.pubStream = nullptr; return; }
  SpecStream& st = out->stream[s];
  st.size = size; st.overlap = overlap; st.epoch = link.epoch;
  link.pubStream = &st; link.pubOffset = out->sampleIndex; link.mix = (float)mix;
}
// A head, per sample: which core the output follows and how far it has crossfaded to the other one (0 = only `current`), and the delay.
inline void chain_publish_mix(SpecBus* out, int current, double fade, int latency) {
  if (!out) return;
  const int f = out->sampleIndex;
  if (f < 0 || f >= kSpecMaxQuantum) return; // safety: a sample outside the quantum has no slot
  out->a[f] = (unsigned char)current; out->fade[f] = (float)fade; out->latency = latency;
}

// A chain member, one sample f of the quantum: core s follows the head's stream s (restarted with the head's size and overlap whenever
// the stream's epoch changes), the frame of this sample (if the head analysed one) goes into its link, and the output crossfades on the
// head's samples. Core needs: ChainLink link; double right. reset(core, size, overlap) restarts a core; tick(core, frameNow) runs one
// sample (the resynthesis alone) and returns its left output. Returns the left output; `right` gets the right one.
template <class Core, class Reset, class Tick>
double chain_member_sample(Core* cores, unsigned int* slotEpoch, int* slotSize, int* slotOverlap, SpecBus* out,
                           const SpecBus& inA, int chA, const SpecBus* inB, int chB, int f, double mix, bool bypass,
                           double& right, Reset reset, Tick tick) {
  double wl[2] = {0, 0}, wr[2] = {0, 0};
  for (int s = 0; s < 2; ++s) {
    const SpecStream& st = inA.stream[s];
    Core& core = cores[s];
    if (!st.size) continue; // this stream is not running
    if (slotEpoch[s] != st.epoch || slotSize[s] != st.size || slotOverlap[s] != st.overlap) {
      reset(core, st.size, st.overlap);
      slotEpoch[s] = st.epoch; slotSize[s] = st.size; slotOverlap[s] = st.overlap;
    }
    core.link.member = true; core.link.kernelOff = bypass; core.link.mix = (float)mix;
    const int j = bus_frame_at(inA, s, f);
    if (j >= 0) {
      core.link.extRe[0] = st.re[j][chA]; core.link.extIm[0] = st.im[j][chA];
      const int jb = inB && inB->stream[s].size == st.size ? bus_frame_at(*inB, s, f) : -1;
      core.link.extRe[1] = jb >= 0 ? inB->stream[s].re[jb][chB] : zero_bins();
      core.link.extIm[1] = jb >= 0 ? inB->stream[s].im[jb][chB] : zero_bins();
    }
    if (out) {
      SpecStream& o = out->stream[s];
      o.size = st.size; o.overlap = st.overlap; o.epoch = st.epoch;
      core.link.pubStream = &o; core.link.pubOffset = f;
    } else core.link.pubStream = nullptr;
    wl[s] = tick(core, j >= 0);
    wr[s] = core.right;
  }
  const int a = inA.a[f] & 1;
  const double g = inA.fade[f];
  double y = wl[a];
  right = wr[a];
  if (g > 0 && inA.stream[1 - a].size) { y += g * (wl[1 - a] - y); right += g * (wr[1 - a] - right); }
  if (out) { out->a[f] = inA.a[f]; out->fade[f] = inA.fade[f]; out->latency = inA.latency; }
  return y;
}

// Display tap (read-only): a chain member gets no input audio, so its face's input ghost reads the spectrum that came in on the cable
// (the frames ChainLink keeps for Mix, both channels' power averaged) as dB re full scale on `points` bins of the displaySize-point
// grid the shared display analysis uses (bin k at k * rate / displaySize). A full-scale sine's peak frame bin is size / 4, so it reads
// about 0 dB, as in that analysis; each display bin takes the loudest frame bin it covers. Returns nullptr when the link is not a
// member (the face then analyses the input audio as before). Nothing here touches the audio.
inline float* chain_in_display_db(const ChainLink& link, int size, int displaySize, int points) {
  static float db[kSpecMaxBins];
  if (!link.member || !link.anRe || size < 2 || displaySize < 2 || points < 1 || points > kSpecMaxBins) return nullptr;
  const int bins = size / 2 + 1;
  const double scale = sine_peak_amp_scale(size);
  for (int k = 0; k < points; ++k) {
    int lo = (int)((long long)k * size / displaySize), hi = (int)((long long)(k + 1) * size / displaySize);
    if (hi <= lo) hi = lo + 1;
    if (hi > bins) hi = bins;
    double p = 0;
    for (int j = lo; j < hi; ++j) {
      const double v = 0.5 * ((double)link.anRe[0][j] * link.anRe[0][j] + (double)link.anIm[0][j] * link.anIm[0][j] +
                              (double)link.anRe[1][j] * link.anRe[1][j] + (double)link.anIm[1][j] * link.anIm[1][j]);
      if (v > p) p = v;
    }
    const double mag = __builtin_sqrt(p) * scale;
    db[k] = mag > 1e-12 ? (float)(soemdsp_maths::dsp_ln(mag) * 8.685889638065035) : -240.0f;
  }
  return db;
}

}  // namespace spectral
}  // namespace soemdsp
