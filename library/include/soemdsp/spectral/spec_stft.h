// soemdsp::spectral STFT frame I/O -- the analysis and overlap-add steps every spectral module repeats around its kernel. A module
// keeps a ring of the last `size` input samples (position = the newest; ring[(position + 1 + i) % size] is sample i, oldest first)
// and an overlap-add ring with the same indexing. Periodic Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8,
// so the overlap-add gain is 8 / (3 overlap). Float throughout, in the same order of operations as the modules had.
#pragma once

namespace soemdsp {
namespace spectral {

// Overlap-add gain for Hann analysis x Hann synthesis at `overlap` frames per window.
inline float stft_ola_gain(int overlap) { return 8.0f / (3.0f * overlap); }

// Analysis frame: the ring's samples oldest first, times the window, into re (im = 0), ready for the forward transform.
inline void stft_gather(float* re, float* im, const float* ring, const float* window, int position, int size) {
  for (int i = 0; i < size; ++i) { re[i] = ring[(position + 1 + i) % size] * window[i]; im[i] = 0; }
}

// Synthesis: add the inverse-transformed frame times the window and gain into the overlap-add ring at the same positions.
inline void stft_overlap_add(float* ola, const float* re, const float* window, float gain, int position, int size) {
  for (int i = 0; i < size; ++i) ola[(position + 1 + i) % size] += re[i] * window[i] * gain;
}

}  // namespace spectral
}  // namespace soemdsp
