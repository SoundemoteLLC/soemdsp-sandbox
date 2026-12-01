// soemdsp::spectral::SpecBus -- the frames a spectral module hands down a cable to the next spectral module (spectral cables).
//
// Implied chains (docs/SPECTRAL_CABLE_PLAN.md, Phase 3; join rule 2026-12-01): a module has one set of outputs (Out / Left / Right). A
// cable from them into the next spectral module's main input carries frames when that module's FFT Size and Overlap match this one's:
// it joins the chain (copy-in, its own per-frame kernel, its own published frames) and adds no analysis and no delay. Otherwise the
// cable carries audio and the next module starts a new chain (one more analysis, one more window of delay). Only modules whose audio
// is used resynthesise. So a chain pays one analysis (at its first module) and one window of delay, however long it is.
//
// One bus per publishing node, owned by the graph engine (memory pool), rewritten every quantum:
//   - two streams, like the two cores of an FFT-size / overlap crossfade: stream s is the frames of the head's core s. A reader keeps
//     one state slot per stream and restarts slot s whenever epoch[s] changes (a new size or overlap, or a reset);
//   - per sample of the quantum, which stream is "a" and how far the head's output has crossfaded to the other one (0 = only a), so
//     every module of the chain crossfades on exactly the head's samples;
//   - latency: the chain's delay in samples (the a stream's window size), reported for delay compensation.
// A frame is the one-sided spectrum (bins 0..N/2) of the head's windowed input (forward FFT unnormalised, periodic Hann), both channels,
// stamped with the sample of the quantum where its hop ended. A module's Mix is applied to the frames it publishes
// (in + Mix (processed - in)), which is exactly its time-domain dry / wet blend after the overlap-add.
#pragma once

namespace soemdsp {
namespace spectral {

static const int kSpecMaxSize = 16384;                 // the largest FFT Size choice
static const int kSpecMaxBins = kSpecMaxSize / 2 + 1;
// A chain module's analysis buffers (spec_chain.h ChainLink): kSpecChainCores cores of kSpecAnFloats floats (anRe[2] and anIm[2] each).
static const int kSpecChainCores = 2;
static const int kSpecAnFloats = 4 * kSpecMaxBins;
static const int kSpecMaxFrames = 4;                   // frames per stream per quantum: hop >= 32 (N >= 512, overlap <= 16), quantum <= 128
static const int kSpecMaxQuantum = 128;

// safety: only these sizes have a transform (the FFT Size choices); a chain continues only between modules set to the same one
inline bool valid_size(int n) { return n == 512 || n == 1024 || n == 2048 || n == 4096 || n == 8192 || n == 16384; }

struct SpecStream {
  int size;          // FFT size N of this stream; 0 = the stream is not running this quantum
  int overlap;       // frames per window (hop = N / overlap)
  unsigned int epoch;
  int count;         // frames this quantum
  int offset[kSpecMaxFrames];
  float* re[kSpecMaxFrames][2];
  float* im[kSpecMaxFrames][2];
};

struct SpecBus {
  SpecStream stream[2];
  unsigned char a[kSpecMaxQuantum];  // per sample: the stream the output follows
  float fade[kSpecMaxQuantum];       // per sample: weight of the other stream (smoothstep of the head's 50 ms crossfade); 0 = only a
  float gain[kSpecMaxQuantum];       // per sample: the publisher's output level after its overlap-add (Amplitude / Output Gain), put on
                                     // the frames stamped there by bus_apply_gain, so the cable carries what the module's Out does
  int latency;                       // the chain's delay in samples
  int sampleIndex;                   // set by the engine before each per-sample call: the block offset a frame published now gets
  float* storage;                    // the frame data (memory pool), kSpecMaxBins floats per channel, re and im, per frame, per stream
};

// Floats the frame data of one bus needs (two streams x frames x two channels x re / im).
static const int kSpecBusFloats = 2 * kSpecMaxFrames * 2 * 2 * kSpecMaxBins;

// Point the frame slots into `storage` (kSpecBusFloats floats).
inline void bus_attach(SpecBus& b, float* storage) {
  b.storage = storage;
  int k = 0;
  for (int s = 0; s < 2; ++s)
    for (int j = 0; j < kSpecMaxFrames; ++j)
      for (int c = 0; c < 2; ++c) {
        b.stream[s].re[j][c] = storage + (k++) * kSpecMaxBins;
        b.stream[s].im[j][c] = storage + (k++) * kSpecMaxBins;
      }
  for (int s = 0; s < 2; ++s) { b.stream[s].size = 0; b.stream[s].overlap = 0; b.stream[s].epoch = 0; b.stream[s].count = 0; }
  for (int f = 0; f < kSpecMaxQuantum; ++f) { b.a[f] = 0; b.fade[f] = 0.0f; b.gain[f] = 1.0f; }
  b.latency = 0;
  b.sampleIndex = 0;
}

// Start of a quantum: no frames yet, no stream running (the publisher marks the streams it runs).
inline void bus_begin(SpecBus& b) {
  for (int s = 0; s < 2; ++s) { b.stream[s].count = 0; b.stream[s].size = 0; }
  b.sampleIndex = 0;
}

// The next free frame of a stream, stamped with `offset`, or -1 when the quantum's slots are used up (cannot happen with hop >= 32).
inline int stream_add_frame(SpecStream& st, int offset) {
  if (st.count >= kSpecMaxFrames) return -1;
  st.offset[st.count] = offset;
  return st.count++;
}

// The frame of stream s stamped with `offset`, or -1.
inline int bus_frame_at(const SpecBus& b, int s, int offset) {
  const SpecStream& st = b.stream[s];
  for (int j = 0; j < st.count; ++j) if (st.offset[j] == offset) return j;
  return -1;
}

// The publisher has run samples from .. to - 1 of the quantum: put its output level (gain[]) on the frames it stamped there. A level of
// exactly 1 leaves a frame untouched, so a module with no level knob, or one at 1, publishes exactly what it computed.
inline void bus_apply_gain(SpecBus& b, int from, int to) {
  for (int s = 0; s < 2; ++s) {
    SpecStream& st = b.stream[s];
    if (!st.size) continue;
    const int bins = st.size / 2 + 1;
    for (int j = 0; j < st.count; ++j) {
      const int f = st.offset[j];
      if (f < from || f >= to || f < 0 || f >= kSpecMaxQuantum) continue;
      const float gain = b.gain[f];
      if (gain == 1.0f) continue;
      for (int c = 0; c < 2; ++c)
        for (int k = 0; k < bins; ++k) { st.re[j][c][k] *= gain; st.im[j][c][k] *= gain; }
    }
  }
}

// One-sided zero spectrum: a channel with nothing wired reads this.
inline const float* zero_bins() {
  static float zeros[kSpecMaxBins];
  return zeros;
}

}  // namespace spectral
}  // namespace soemdsp
