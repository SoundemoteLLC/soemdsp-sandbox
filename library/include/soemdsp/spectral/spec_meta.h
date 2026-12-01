// soemdsp::spectral metadata -- the FFT Size and Overlap parameter entries every spectral-chain module's metadata JSON carries, so the
// choices, ids and ranges live in one place (the graph face's copy is nodeGraphSpectralChainFftParams in
// public/node-graph-port-types.js). Each macro is a string literal ending at "tooltip": -- the module splices it between its raw
// JSON pieces and follows it with its own tooltip and defaults:
//   R"json(... "parameters":[)json" SOEMDSP_SPEC_META_FFT_SIZE("4096") R"json("Analysis window ...", ...)json"
// Sizes and overlaps are the ones spec_fft.h / spec_overlap.h accept; "constraint":"cpu" matches the face factory.
#pragma once

#define SOEMDSP_SPEC_META_FFT_SIZE(def)                                                                                         \
  "{\"key\":\"fftSize\",\"label\":\"FFT Size\",\"kind\":\"choice\",\"constraint\":\"cpu\",\"choices\":[\"512\",\"1024\",\"2048\",\"4096\",\"8192\","   \
  "\"16384\"],\"choiceKeys\":[\"512\",\"1024\",\"2048\",\"4096\",\"8192\",\"16384\"],\"choiceIds\":[512,1024,2048,4096,8192,"  \
  "16384],\"defaultValue\":\"" def "\",\"min\":\"0\",\"mid\":\"2.5\",\"max\":\"5\",\"step\":\"1\",\"unit\":\"samples\","       \
  "\"linearSmoothing\":false,\"displayChoices\":true,\"divideChoicesVisibly\":false,\"tooltip\":"

#define SOEMDSP_SPEC_META_OVERLAP(def)                                                                                          \
  "{\"key\":\"hopMode\",\"label\":\"Overlap\",\"kind\":\"choice\",\"constraint\":\"cpu\",\"choices\":[\"1x\",\"2x\",\"4x\",\"8x\",\"16x\"],"          \
  "\"choiceKeys\":[\"1\",\"2\",\"4\",\"8\",\"16\"],\"choiceIds\":[1,2,4,8,16],\"defaultValue\":\"" def "\",\"min\":\"0\","      \
  "\"mid\":\"2\",\"max\":\"4\",\"step\":\"1\",\"linearSmoothing\":false,\"smoothingType\":\"none\",\"displayChoices\":true,"   \
  "\"divideChoicesVisibly\":true,\"tooltip\":"
