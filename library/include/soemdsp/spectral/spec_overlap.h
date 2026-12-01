// soemdsp::spectral overlap whitelist. The hop is N / overlap; a power of two from 1
// to 16 divides every offered window size. The face offers 1x, 2x, 4x, 8x and 16x.
// 4x and 8x keep periodic-Hann analysis times synthesis overlap-add constant
// (sum of squared windows = 3 overlap / 8). 2x has residual AM on the squared
// window; 1x does not overlap the windows at all, so Hann goes to zero at each
// hop boundary. Those artefacts are accepted.
#pragma once

namespace soemdsp {
namespace spectral {

inline bool valid_overlap(int overlap) {
  return overlap == 1 || overlap == 2 || overlap == 4 || overlap == 8 || overlap == 16;
}

}
}
