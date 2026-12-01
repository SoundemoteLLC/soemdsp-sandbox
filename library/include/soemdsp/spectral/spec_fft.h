// soemdsp::spectral FFT sizes -- the transforms, the size whitelist and the analysis / synthesis window every spectral-chain module
// shares (docs/SPECTRAL_CABLE_PLAN.md). One table set per binary: in the combined build every module uses the same instances.
//   - FFT Size choices are the powers of two 512 .. kSpecMaxSize;
//   - forward is unnormalised, inverse includes 1 / N (fft_radix2.h);
//   - the window is a periodic Hann taken from the largest size's twiddles (cos of -2 pi k / 16384 read every 16384 / n entries is
//     exactly the n-point table, so every size gets the same values its own table would give).
#pragma once
#include <soemdsp/fft/fft_radix2.h>
#include <soemdsp/spectral/spec_bus.h>
#include <soemdsp/spectral/spec_scratch.h> // the working re / im frames every module's transforms run on

namespace soemdsp {
namespace spectral {

inline soemdsp::fft::Radix2<512> fft512{};
inline soemdsp::fft::Radix2<1024> fft1024{};
inline soemdsp::fft::Radix2<2048> fft2048{};
inline soemdsp::fft::Radix2<4096> fft4096{};
inline soemdsp::fft::Radix2<8192> fft8192{};
inline soemdsp::fft::Radix2<kSpecMaxSize> fft16384{};

// Build every table now, so the audio thread never does.
inline void fft_prepare() { fft512.ensure(); fft1024.ensure(); fft2048.ensure(); fft4096.ensure(); fft8192.ensure(); fft16384.ensure(); }

// In-place complex FFT of length n (a valid_size; anything else runs the largest).
inline void transform(int n, float* re, float* im, bool inverse) {
  switch (n) {
    case 512: fft512.transform(re, im, inverse); break;
    case 1024: fft1024.transform(re, im, inverse); break;
    case 2048: fft2048.transform(re, im, inverse); break;
    case 4096: fft4096.transform(re, im, inverse); break;
    case 8192: fft8192.transform(re, im, inverse); break;
    default: fft16384.transform(re, im, inverse); break;
  }
}

// Periodic Hann of n points into w[0 .. n), zeros from n up to `length` (length >= n; a module whose window array is sized for the
// largest FFT passes that size so the unused tail is clear).
inline void hann_window(float* w, int n, int length) {
  fft16384.ensure();
  const int stride = kSpecMaxSize / n;
  for (int i = 0; i < length; ++i)
    w[i] = i >= n ? 0.0f : i == n / 2 ? 1.0f : 0.5f - 0.5f * fft16384.twRe[(i < n / 2 ? i : n - i) * stride];
}

}  // namespace spectral
}  // namespace soemdsp
