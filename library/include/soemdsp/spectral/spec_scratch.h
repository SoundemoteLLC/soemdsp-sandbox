// soemdsp::spectral shared FFT scratch -- the working re / im frame every spectral module analyses, shapes and inverse-transforms inside
// one frame call. Audio runs on one thread, and a frame never leaves anything in these arrays for the next one (each module writes the
// whole frame, gather / take then mirror, before it reads it), so one set per binary replaces one set per core per instance: a
// spectral module no longer carries 2 x 128 KB (single-channel working frame) or 2 x 256 KB (stereo) of its own.
//
// Rules for a user:
//   - fill the arrays at the start of every frame; nothing may be read that this frame did not write, and nothing may be kept in them
//     from one frame (or one core, or one module) to the next;
//   - the two cores of a module's size-change crossfade run one after the other, so they share the same arrays.
// The views below keep the modules' existing `re[c][k]` / `re[k]` code as it was: a view holds no data and is one byte.
//   SharedRows<0> re, SharedRows<1> im       stereo working frames (channel c = re[c], im[c])
//   SharedRow<0, 0> re, SharedRow<1, 0> im   one working frame; SharedRow<0, 1> / <1, 1> a second one (Warp's output frame)
// Plugin (native) builds give every audio thread its own copy.
#pragma once
#include <soemdsp/spectral/spec_bus.h>

namespace soemdsp {
namespace spectral {

struct SpecScratch {
  float re[2][kSpecMaxSize];
  float im[2][kSpecMaxSize];
};
#if defined(__wasm__)
inline SpecScratch g_specScratch{};
#else
inline thread_local SpecScratch g_specScratch{};
#endif

template <int Part> struct SharedRows {  // Part 0 = re, 1 = im
  float* operator[](int c) const { return Part == 0 ? g_specScratch.re[c] : g_specScratch.im[c]; }
};
template <int Part, int Row> struct SharedRow {
  operator float*() const { return Part == 0 ? g_specScratch.re[Row] : g_specScratch.im[Row]; }
};

}  // namespace spectral
}  // namespace soemdsp