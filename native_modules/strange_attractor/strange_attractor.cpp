// soemdsp-native-module: strange_attractor
// soemdsp-native-label: Strange Attractor
// soemdsp-native-target: strangeAttractor
// soemdsp-native-kind: chaos

// Strange Attractor: an explorer of 18 published chaotic flows behind one
// Algorithm choice (order = the JS choiceKeys/choiceIds). Coefficients arrive
// as seven generic sliders A..G; each algorithm reads k[0..n-1] in the order
// listed next to its equations below. Chua keeps the old Chua Attractor maths
// exactly (explicit Euler, 0.0004 substeps, x/2 y/0.5 z/3.5 scaling).
//
// Time: Speed 1 = the old Chua Attractor rate (0.6 Chua time units per second).
// Every other algorithm carries a time scale measured offline so its orbit runs
// at Chua's orbit rate (~0.41 Hz at Speed 1), and integrates with classic RK4
// at <= kNormStep (Chua time units) per substep.
// Output: (state - center) / scale per axis (measured offline to ~+-1), then
// Rotate X -> Y -> Z (cycles, 1 = 360 degrees), then a gentle DC highpass at 0.001 x orbit Hz.

#include <soemdsp/soemdsp.hpp>

namespace {

using namespace soemdsp_maths;

static const int kMaxInstances = 128;
static const int kCoefCount = 7;
static const double kChuaUnitsPerSecond = 0.6;  // Speed 1 = old Chua Attractor rate
static const double kOrbitPerUnit = 0.690;      // Chua orbit cycles per Chua time unit (measured)
static const double kNormStep = 0.005;          // RK4 substep, Chua time units (~290 substeps per orbit)
static const double kChuaStep = 0.0004;         // old Chua Euler substep
static const int kMaxSubsteps = 256;
static const double kHpPerOrbitHz = 0.001;      // DC highpass cutoff = 0.001 x orbit Hz
static const double kEscape = 1.0e3;            // normalized state beyond this = escaped orbit

enum Algo {
  kLorenz, kAizawa, kBouali, kChenLee, kDequanLi, kTsucs2, kGenesioTesi, kHadley, kHalvorsen,
  kHyperchaoticQi, kDadras, kSprottLinzJ, kLiuChen, kMultiSprottC, kSprottLinz, kThomas, kLorenzMod1,
  kChua, kAlgoCount
};

static inline double sa_abs(double v) { return v < 0.0 ? -v : v; }

static inline void sa_deriv(int algo, const double* k, const double* s, double* d) {
  const double x = s[0], y = s[1], z = s[2], w = s[3];
  d[3] = 0.0;
  switch (algo) {
    case kLorenz:  // k = sigma, rho, beta
      d[0] = k[0] * (y - x); d[1] = x * (k[1] - z) - y; d[2] = x * y - k[2] * z; break;
    case kAizawa:  // k = a, b, c, d, e, f
      d[0] = (z - k[1]) * x - k[3] * y; d[1] = k[3] * x + (z - k[1]) * y;
      d[2] = k[2] + k[0] * z - z * z * z / 3.0 - (x * x + y * y) * (1.0 + k[4] * z) + k[5] * z * x * x * x; break;
    case kBouali:  // k = alpha, s
      d[0] = x * (4.0 - y) + k[0] * z; d[1] = -y * (1.0 - x * x); d[2] = -x * (1.5 - k[1] * z) - 0.05 * z; break;
    case kChenLee:  // k = alpha, beta, delta
      d[0] = k[0] * x - y * z; d[1] = k[1] * y + x * z; d[2] = k[2] * z + x * y / 3.0; break;
    case kDequanLi:  // k = a, c, d, e, k, f (TSUCS family)
    case kTsucs2:
      d[0] = k[0] * (y - x) + k[2] * x * z; d[1] = k[4] * x + k[5] * y - x * z; d[2] = k[1] * z + x * y - k[3] * x * x; break;
    case kGenesioTesi:  // k = a, b, c
      d[0] = y; d[1] = z; d[2] = -k[2] * x - k[1] * y - k[0] * z + x * x; break;
    case kHadley:  // k = a, b, F, G
      d[0] = -y * y - z * z - k[0] * x + k[0] * k[2]; d[1] = x * y - k[1] * x * z - y + k[3]; d[2] = k[1] * x * y + x * z - z; break;
    case kHalvorsen:  // k = a, b
      d[0] = -k[0] * x - k[1] * y - k[1] * z - y * y; d[1] = -k[0] * y - k[1] * z - k[1] * x - z * z;
      d[2] = -k[0] * z - k[1] * x - k[1] * y - x * x; break;
    case kHyperchaoticQi:  // k = a, b, c, d, e, f (4D; w is internal)
      d[0] = k[0] * (y - x) + y * z; d[1] = k[1] * (x + y) - x * z; d[2] = -k[2] * z - k[4] * w + x * y;
      d[3] = -k[3] * w + k[5] * z + x * y; break;
    case kDadras:  // k = a, b, c, d, e
      d[0] = y - k[0] * x + k[1] * y * z; d[1] = k[2] * y - x * z + z; d[2] = k[3] * x * y - k[4] * z; break;
    case kSprottLinzJ:  // k = a
      d[0] = k[0] * z; d[1] = -k[0] * y + z; d[2] = -x + y + y * y; break;
    case kLiuChen:  // k = a, b, c, d, e, f, g
      d[0] = k[0] * y + k[1] * x + k[2] * y * z; d[1] = k[3] * y - z + k[4] * x * z; d[2] = k[5] * z + k[6] * x * y; break;
    case kMultiSprottC:  // k = a, b
      d[0] = k[0] * (y - x); d[1] = x * z; d[2] = k[1] - y * y; break;
    case kSprottLinz:  // k = a, b
      d[0] = y + k[0] * x * y + x * z; d[1] = 1.0 - k[1] * x * x + y * z; d[2] = x - x * x - y * y; break;
    case kThomas:  // k = b
      d[0] = dsp_sin(y) - k[0] * x; d[1] = dsp_sin(z) - k[0] * y; d[2] = dsp_sin(x) - k[0] * z; break;
    case kLorenzMod1:  // k = a, b, c, d
      d[0] = -k[0] * x + y * y - z * z + k[0] * k[2]; d[1] = x * (y - k[1] * z) + k[3]; d[2] = -z + x * (k[1] * y + z); break;
    default: {  // Chua: k = alpha, beta, m0, m1 (piecewise-linear diode)
      const double fx = k[3] * x + 0.5 * (k[2] - k[3]) * (sa_abs(x + 1.0) - sa_abs(x - 1.0));
      d[0] = k[0] * (y - x - fx); d[1] = x - y + z; d[2] = -k[1] * y; break;
    }
  }
}

struct AlgoInfo {
  double timeScale;  // algorithm time units per Chua time unit (equal orbit rate)
  double seed[4];
  double center[3];  // long-run mean per axis at the classic coefficients
  double scale[3];   // long-run max |v - mean| per axis
};

// Measured offline (RK4, 2000 time units, classic coefficients, 10% transient skipped).
static const AlgoInfo kInfo[kAlgoCount] = {
  { 0.519122, {0.1, 0.0, 0.0, 0.0},     {0.171898, 0.172635, 23.5433},    {19.3697, 26.6347, 23.5484} },   // Lorenz
  { 1.23829,  {0.1, 0.0, 0.0, 0.0},     {0.0021753, 0.0, 0.700958},       {1.50252, 1.52734, 1.14782} },   // Aizawa
  { 1.73464,  {1.0, 0.1, 0.1, 0.0},     {-0.225787, 3.89745, -0.0276954}, {5.76, 23.17, 10.92} },          // Bouali (rare spikes: long-run max)
  { 1.14259,  {3.5046, 1.0982, 4.2133, 0.0}, {0.0, 0.0, 8.14997},              {14.8821, 12.1672, 5.96629} },   // Chen-Lee
  { 0.0774749, {0.349, 0.0, -0.16, 0.0}, {0.0, 0.0, 102.936},             {134.378, 176.342, 137.166} },   // Dequan Li
  { 0.141862, {0.1, 1.0, -0.1, 0.0},    {0.0, 0.0, 35.344},               {68.5188, 66.5664, 43.7445} },   // TSUCS2
  { 4.24615,  {0.1, 0.1, 0.1, 0.0},     {0.190682, 0.0, 0.0},             {1.00115, 0.916221, 0.907864} }, // Genesio-Tesi
  { 1.08094,  {0.1, 0.0, 0.0, 0.0},     {1.01011, 0.0712146, 0.270335},   {1.6024, 2.21898, 2.34515} },    // Hadley
  { 0.95465,  {-1.48, -1.51, 2.04, 0.0}, {-3.14243, -3.044, -3.0929},     {10.1799, 10.2775, 10.2292} },   // Halvorsen
  { 0.0441396, {1.0, 1.0, 1.0, 1.0},    {0.292297, 0.116179, -38.3994},   {687.642, 693.984, 4149.54} },   // Hyperchaotic Qi
  { 1.62247,  {1.1, 2.1, -2.0, 0.0},    {0.826274, -0.243625, 0.335456},  {21.7502, 13.2145, 17.0877} },   // Dadras
  { 3.33871,  {0.1, 0.1, 0.1, 0.0},     {5.0385, 0.0, 0.0},               {22.2309, 5.4465, 15.44} },      // Sprott-Linz J
  { 0.547619, {-4.8249, 1.8075, -1.0058, 0.0}, {-4.63451, 0.366603, -0.283808},  {6.57601, 4.5738, 2.45671} },    // Liu-Chen
  { 3.40741,  {0.1, 0.1, 0.1, 0.0},     {0.0076392, 0.00779954, 0.367386}, {3.99, 5.85, 8.30} },           // Multi-Sprott C (long-run max)
  { 2.11224,  {0.63, 0.47, -0.54, 0.0}, {0.638219, 0.0, 0.0},             {1.09475, 1.10821, 0.969837} },  // Sprott-Linz
  { 10.8472,  {0.1, 0.0, 0.0, 0.0},     {1.91162, 1.89889, 1.88202},      {3.02293, 3.01063, 2.99462} },   // Thomas
  { 0.561102, {0.0, 1.0, 0.0, 0.0},     {0.49415, 0.00930085, 0.016327},  {7.06565, 9.84481, 13.7708} },   // Lorenz Mod 1
  { 1.0,      {0.1, 0.0, 0.0, 0.0},     {0.0, 0.0, 0.0},                  {2.0, 0.5, 3.5} },               // Chua (old module scaling)
};

struct StrangeState {
  bool active;
  double resetPrev;
  int algo;
  double s[4];
  double lp[3];   // DC highpass state (one-pole lowpass subtracted)
  double out[3];
};

static StrangeState gPool[kMaxInstances];

void seedState(StrangeState& st) {
  const AlgoInfo& info = kInfo[st.algo];
  for (int j = 0; j < 4; j++) st.s[j] = info.seed[j];
  for (int j = 0; j < 3; j++) { st.lp[j] = 0.0; st.out[j] = 0.0; }
}

bool stateEscaped(const StrangeState& st) {
  const AlgoInfo& info = kInfo[st.algo];
  for (int j = 0; j < 4; j++) {
    if (!__builtin_isfinite(st.s[j])) return true;
  }
  for (int j = 0; j < 3; j++) {
    if (sa_abs((st.s[j] - info.center[j]) / info.scale[j]) > kEscape) return true;
  }
  return sa_abs(st.s[3]) > kEscape * info.scale[2];
}

void rk4Step(int algo, const double* k, double* s, double h) {
  double k1[4], k2[4], k3[4], k4[4], t[4];
  sa_deriv(algo, k, s, k1);
  for (int j = 0; j < 4; j++) t[j] = s[j] + 0.5 * h * k1[j];
  sa_deriv(algo, k, t, k2);
  for (int j = 0; j < 4; j++) t[j] = s[j] + 0.5 * h * k2[j];
  sa_deriv(algo, k, t, k3);
  for (int j = 0; j < 4; j++) t[j] = s[j] + h * k3[j];
  sa_deriv(algo, k, t, k4);
  for (int j = 0; j < 4; j++) s[j] += (h / 6.0) * (k1[j] + 2.0 * k2[j] + 2.0 * k3[j] + k4[j]);
}

}  // namespace

extern "C" int soemdsp_strange_attractor_create() {
  for (int i = 0; i < kMaxInstances; i++) {
    if (!gPool[i].active) {
      StrangeState& st = gPool[i];
      st.active = true;
      st.resetPrev = 0.0;
      st.algo = kLorenz;
      seedState(st);
      return i + 1;
    }
  }
  return 0;
}

extern "C" void soemdsp_strange_attractor_destroy(int handle) {
  if (handle < 1 || handle > kMaxInstances) return;
  gPool[handle - 1].active = false;
}

extern "C" void soemdsp_strange_attractor_sample(
  int handle,
  double reset,
  double algorithm,
  double speed,
  double a, double b, double c, double d, double e, double f, double g,
  double rotateX, double rotateY, double rotateZ,
  double sampleRate
) {
  if (handle < 1 || handle > kMaxInstances) return;
  StrangeState& st = gPool[handle - 1];

  int algo = (int)(safe_bounded(algorithm) + 0.5);
  if (algo < 0 || algo >= kAlgoCount) algo = kLorenz;  // SAFETY: array bounds for the algorithm table
  if (algo != st.algo) {
    st.algo = algo;
    seedState(st);
  }
  if (dynamic_trigger_hit(reset, &st.resetPrev)) {
    seedState(st);
  }

  const double rate = sampleRate < 1.0 ? 1.0 : sampleRate;  // SAFETY: sample-rate guard (div-by-zero)
  const double safeSpeed = speed > 0.0 ? speed : 0.0;  // SAFETY: a negative Speed would run time backwards and diverge (equals the Speed min)
  const double k[kCoefCount] = {
    safe_bounded(a), safe_bounded(b), safe_bounded(c), safe_bounded(d),
    safe_bounded(e), safe_bounded(f), safe_bounded(g),
  };
  const AlgoInfo& info = kInfo[algo];
  const double dtNorm = (kChuaUnitsPerSecond * safeSpeed) / rate;

  if (algo == kChua) {
    // Old Chua Attractor integration, unchanged: explicit Euler, 0.0004 substeps.
    int steps = (int)(dtNorm / kChuaStep);
    if (steps < 1) steps = 1;  // SAFETY: at least one integration step
    if (steps > kMaxSubsteps) steps = kMaxSubsteps;  // SAFETY: CPU speed limit per sample (larger substeps beyond it)
    const double stepDt = dtNorm / steps;
    for (int i = 0; i < steps; i++) {
      double dv[4];
      sa_deriv(algo, k, st.s, dv);
      for (int j = 0; j < 3; j++) st.s[j] += dv[j] * stepDt;
      if (stateEscaped(st)) {  // SAFETY: non-finite or escaped orbit; restart from the seed
        seedState(st);
        break;
      }
    }
  } else {
    int steps = (int)(dtNorm / kNormStep) + 1;
    if (steps > kMaxSubsteps) steps = kMaxSubsteps;  // SAFETY: CPU speed limit per sample (larger substeps beyond it)
    const double h = (dtNorm * info.timeScale) / steps;
    for (int i = 0; i < steps; i++) {
      rk4Step(algo, k, st.s, h);
      if (stateEscaped(st)) {  // SAFETY: non-finite or escaped orbit; restart from the seed
        seedState(st);
        break;
      }
    }
  }

  // Normalize, rotate (X then Y then Z, in cycles), DC highpass.
  double p0 = (st.s[0] - info.center[0]) / info.scale[0];
  double p1 = (st.s[1] - info.center[1]) / info.scale[1];
  double p2 = (st.s[2] - info.center[2]) / info.scale[2];
  double sn = 0.0, cs = 1.0, t0 = 0.0, t1 = 0.0;
  dsp_sin_cos_turns(safe_bounded(rotateX), &sn, &cs);
  t1 = p1 * cs - p2 * sn; p2 = p1 * sn + p2 * cs; p1 = t1;
  dsp_sin_cos_turns(safe_bounded(rotateY), &sn, &cs);
  t0 = p0 * cs + p2 * sn; p2 = -p0 * sn + p2 * cs; p0 = t0;
  dsp_sin_cos_turns(safe_bounded(rotateZ), &sn, &cs);
  t0 = p0 * cs - p1 * sn; p1 = p0 * sn + p1 * cs; p0 = t0;

  const double orbitHz = kChuaUnitsPerSecond * safeSpeed * kOrbitPerUnit;
  double wHp = (kTwoPi * kHpPerOrbitHz * orbitHz) / rate;
  if (wHp > 1.0) wHp = 1.0;  // SAFETY: one-pole stability (coefficient above 1 would oscillate)
  const double pv[3] = { p0, p1, p2 };
  for (int j = 0; j < 3; j++) {
    st.lp[j] += wHp * (pv[j] - st.lp[j]);
    st.out[j] = pv[j] - st.lp[j];
  }
}

extern "C" double soemdsp_strange_attractor_x(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return safe_bounded(gPool[handle - 1].out[0]);
}

extern "C" double soemdsp_strange_attractor_y(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return safe_bounded(gPool[handle - 1].out[1]);
}

extern "C" double soemdsp_strange_attractor_z(int handle) {
  if (handle < 1 || handle > kMaxInstances) return 0.0;
  return safe_bounded(gPool[handle - 1].out[2]);
}

extern "C" int soemdsp_strange_attractor_version() {
  return 3;
}
