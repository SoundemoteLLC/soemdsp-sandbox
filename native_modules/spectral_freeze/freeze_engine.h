#pragma once
#include <soemdsp/math/analog_filter_trig.h>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/math/atan2.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/trigger/trigger.h>

namespace soemdsp_spectral_freeze {
constexpr int maximum = 16384, bins = maximum / 2 + 1, historySize = 2 * maximum; // two analysis windows, so a 1x capture at max size stays in range
constexpr double pi = 3.14159265358979323846, twoPi = 2 * pi;
// T60 is the time for held magnitude to fall 60 dB (factor 0.001). ln(1000) = 3*ln(10).
constexpr double kLn1000 = 6.907755278982137, kDecayT60Min = 0.05;
inline int freezeModeOf(double mode) {
  if (!__builtin_isfinite(mode)) return 0;  // omitted wasm arg is NaN; Live + high gate is Frozen
  const int m = (int)(mode + (mode >= 0 ? 0.5 : -0.5));
  return m < 0 ? 0 : m > 2 ? 2 : m;
}
// Decay mode (2) while held: finite T60, clamped to the slider minimum. Frozen / Live pass 0 (no fade).
inline double heldDecayT60(bool on, double mode, double decay) {
  if (!on || freezeModeOf(mode) != 2) return 0;
  return decay < kDecayT60Min ? kDecayT60Min : decay;
}
using soemdsp::spectral::transform;
inline double unit(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
// Follow (0-1, the face 0-100% amount) maps onto the existing exponential
// blend rate (1-exp(-dt*Hz)). Cubic taper: 0% is still, 40% is 10.24 Hz
// (about 100 ms to two-thirds, a short fade), 50% is 20 Hz (the old Refresh
// Rate max, about 50 ms), 100% is 160 Hz (near-live: each hop almost
// replaces the held spectrum).
inline double follow_to_refresh_hz(double follow) {
  if (!(follow > 0) || !__builtin_isfinite(follow)) return 0;
  if (follow > 1) follow = 1;
  return 160.0 * follow * follow * follow;
}
inline void normalize(double& r, double& i) { const double n = __builtin_sqrt(r*r + i*i); if (n > 1e-30) { r /= n; i /= n; } else { r = 1; i = 0; } }
struct Snapshot { float pcm[2][historySize]; int count; };
struct History {
  float pcm[2][historySize]; int cursor, count;
  void reset() { cursor = count = 0; for (auto& c : pcm) for (auto& v : c) v = 0; }
  void push(double l, double r) { pcm[0][cursor] = (float)l; pcm[1][cursor] = (float)r; cursor = (cursor + 1) % historySize; if (count < historySize) ++count; }
  double at(int c, int delay) const { int i = cursor - 1 - delay; if (i < 0) i += historySize; return pcm[c][i]; }
  void copy(Snapshot& out) const {
    out.count = count;
    for (int c = 0; c < 2; ++c) for (int i = 0; i < historySize; ++i) out.pcm[c][i] = pcm[c][(cursor + i) % historySize];
  }
};
struct Core {
  float ola[2][maximum], window[maximum];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; // the shared FFT scratch (spec_scratch.h): working frame, not state
  double magnitude[2][bins], phaseR[2][bins], phaseI[2][bins], velocityR[2][bins], velocityI[2][bins];
  double previousR[2][bins], previousI[2][bins], offset[bins], side[bins];
  unsigned int rng, sideRng;
  int size, position, hop; bool valid, previousLive;
  double right;
  int overlap;  // frames per window: hop = size / overlap; set before reset
  soemdsp::spectral::ChainLink link;  // published frames and chain membership
  float heardRe[2][2][bins], heardIm[2][2][bins]; int heard, heardCount, heardTotal;  // a chain member's last two cable frames (for a capture), frames since reset
  void reset(int n) {
    size = n; position = hop = 0; valid = previousLive = false; right = 0; ++link.epoch; heard = heardCount = heardTotal = 0;
    rng = 0x9e3779b9u; sideRng = 0xC2B2AE35u;
    soemdsp::spectral::hann_window(window, n, maximum);
    for (int i = 0; i < maximum; ++i) ola[0][i] = ola[1][i] = 0;
    for (int k = 0; k < bins; ++k) {
      offset[k] = side[k] = 0;
      for (int c = 0; c < 2; ++c) {
        magnitude[c][k] = previousR[c][k] = previousI[c][k] = phaseI[c][k] = 0;
        phaseR[c][k] = 1;
        // A bin's expected phase advance per hop: k / overlap turns (quarter turns at 4x).
        if (overlap == 4) {
          const int q = k % 4;
          velocityR[c][k] = q == 0 ? 1 : q == 2 ? -1 : 0;
          velocityI[c][k] = q == 1 ? 1 : q == 3 ? -1 : 0;
        } else soemdsp_maths::dsp_sin_cos(twoPi*(k%overlap)/overlap,&velocityI[c][k],&velocityR[c][k]);
      }
    }
  }
  // One bin of a capture: pass 0 is the frame one hop earlier, pass 1 the newest (magnitude, phase, and the phase advance between them).
  void absorb(int c, int pass, int k, double a, double b) {
    if (pass == 0) { previousR[c][k] = a; previousI[c][k] = b; return; }
    const double p = a*a+b*b, old = previousR[c][k]*previousR[c][k]+previousI[c][k]*previousI[c][k];
    magnitude[c][k] = __builtin_sqrt(p);
    if (p > 1e-24) { phaseR[c][k] = a/magnitude[c][k]; phaseI[c][k] = b/magnitude[c][k]; }
    if (p > 1e-24 && old > 1e-24) {
      const double norm = __builtin_sqrt(p*old);
      velocityR[c][k] = (a*previousR[c][k]+b*previousI[c][k])/norm;
      velocityI[c][k] = (b*previousR[c][k]-a*previousI[c][k])/norm;
    }
  }
  void capture(const Snapshot& source) {
    for (int c = 0; c < 2; ++c) {
      for (int pass = 0; pass < 2; ++pass) {
        const int start = historySize - size - (pass ? 0 : size/overlap);
        for (int i = 0; i < size; ++i) { re[i] = source.pcm[c][start+i] * window[i]; im[i] = 0; }
        transform(size, re, im, false);
        for (int k = 0; k <= size/2; ++k) absorb(c, pass, k, re[k], im[k]);
      }
    }
    valid = true; previousLive = false;
  }
  // A chain member's capture: the same two analysis frames, taken from the last two frames the cable brought `source` (same size and
  // overlap; they are the head's analysis of the same windows the audio capture would take).
  void captureFrames(const Core& source) {
    for (int c = 0; c < 2; ++c)
      for (int pass = 0; pass < 2; ++pass) {
        const int slot = pass ? source.heard : 1 - source.heard;
        for (int k = 0; k <= size/2; ++k) absorb(c, pass, k, source.heardRe[slot][c][k], source.heardIm[slot][c][k]);
      }
    valid = true; previousLive = false;
  }
  void remap(const Core& old) {
    const double ratio = (double)size / old.size;
    for (int c = 0; c < 2; ++c) {
      for (int j = 0; j <= size/2; ++j) { phaseR[c][j] = phaseI[c][j] = previousR[c][j] = 0; }
      for (int k = 0; k <= old.size/2; ++k) {
        const double oldVR = old.velocityR[c][k], oldVI = old.velocityI[c][k];
        const int q = k%4;
        double br = q == 0 ? 1 : q == 2 ? -1 : 0, bi = q == 1 ? 1 : q == 3 ? -1 : 0;
        if (old.overlap != 4) soemdsp_maths::dsp_sin_cos(twoPi*(k%old.overlap)/old.overlap,&bi,&br);
        const double residual = soemdsp::math::atan2_approx(oldVI*br-oldVR*bi,oldVR*br+oldVI*bi);
        // residual radians per hop -> bins: x overlap / 2 pi (2 / pi at 4x)
        double measured = k+residual*(old.overlap == 4 ? 2/pi : old.overlap/twoPi);
        if (measured < 0) measured = 0;
        if (measured > old.size/2) measured = old.size/2;
        const double target = measured*ratio; const int a = (int)target; const double f = target-a;
        double vr,vi; soemdsp_maths::dsp_sin_cos((overlap == 4 ? pi*0.5 : twoPi/overlap)*target,&vi,&vr);
        const double p = old.magnitude[c][k]*old.magnitude[c][k]*(k == 0 || k == old.size/2 ? 1 : 2)*ratio*ratio;
        for (int slot = 0; slot < 2; ++slot) {
          const int j = a+slot; if (j > size/2) continue;
          const double weight = p*(slot ? f : 1-f);
          magnitude[c][j] += weight;
          if (weight > previousR[c][j]) {
            previousR[c][j] = weight; velocityR[c][j] = vr; velocityI[c][j] = vi;
            phaseR[c][j] = old.phaseR[c][k]; phaseI[c][j] = old.phaseI[c][k];
            offset[j] = old.offset[k]; side[j] = old.side[k];
          }
        }
      }
      for (int j = 0; j <= size/2; ++j) {
        magnitude[c][j] = __builtin_sqrt(magnitude[c][j]/(j == 0 || j == size/2 ? 1 : 2));
        normalize(phaseR[c][j],phaseI[c][j]); normalize(velocityR[c][j],velocityI[c][j]);
      }
    }
    valid = old.valid; previousLive = false; rng = old.rng; sideRng = old.sideRng;
  }
  double random(unsigned int& state) { state ^= state<<13; state ^= state>>17; state ^= state<<5; return (double)state*(2.0/4294967296.0)-1; }
  bool frame(const History& source, double decay, double refresh, double diffusion, double spread, double rate) {
    const int nBins = size/2+1, step = size/overlap, pubIndex = link.begin();
    const double loss = decay > 0 ? soemdsp_maths::dsp_exp(-kLn1000*step/(rate*decay)) : 1;
    const double follow = refresh > 0 ? 1-soemdsp_maths::dsp_exp(-step*refresh/rate) : 0;
    const double jitter = __builtin_sqrt(12*twoPi*2*step/rate);
    for (int k = 1; k < nBins-1; ++k) { offset[k] += random(rng)*jitter; side[k] += random(sideRng)*jitter; }
    for (int c = 0; c < 2; ++c) {
      if (follow > 0 || link.keepIn()) {
        if (!link.take(c,re,im,nBins)) {
          for (int i = 0; i < size; ++i) { re[i] = (float)source.at(c,size-1-i)*window[i]; im[i] = 0; }
          transform(size,re,im,false);
        }
        link.keep(c,re,im,nBins);
      }
      for (int k = 0; k < nBins; ++k) {
        magnitude[c][k] *= loss;
        if (follow > 0) {
          const double a = re[k], b = im[k], p = a*a+b*b;
          if (!__builtin_isfinite(p)) return false;
          magnitude[c][k] = __builtin_sqrt((1-follow)*magnitude[c][k]*magnitude[c][k]+follow*p);
          const double old = previousR[c][k]*previousR[c][k]+previousI[c][k]*previousI[c][k];
          if (previousLive && p > 1e-24 && old > 1e-24) {
            const double norm = __builtin_sqrt(p*old);
            const double vr = (a*previousR[c][k]+b*previousI[c][k])/norm;
            const double vi = (b*previousR[c][k]-a*previousI[c][k])/norm;
            velocityR[c][k] += follow*(vr-velocityR[c][k]); velocityI[c][k] += follow*(vi-velocityI[c][k]);
            normalize(velocityR[c][k],velocityI[c][k]);
          }
          previousR[c][k] = a; previousI[c][k] = b;
        }
        const double pr = phaseR[c][k], pi0 = phaseI[c][k];
        phaseR[c][k] = pr*velocityR[c][k]-pi0*velocityI[c][k];
        phaseI[c][k] = pr*velocityI[c][k]+pi0*velocityR[c][k]; normalize(phaseR[c][k],phaseI[c][k]);
        double sn = 0,cs = 1;
        if (k > 0 && k < nBins-1 && diffusion > 0) soemdsp_maths::dsp_sin_cos(diffusion*(offset[k]+(c ? 0.5 : -0.5)*spread*side[k]),&sn,&cs);
        re[k] = (float)(magnitude[c][k]*(phaseR[c][k]*cs-phaseI[c][k]*sn));
        im[k] = k == 0 || k == nBins-1 ? 0 : (float)(magnitude[c][k]*(phaseR[c][k]*sn+phaseI[c][k]*cs));
        if (k > 0 && k < nBins-1) { re[size-k] = re[k]; im[size-k] = -im[k]; }
      }
      link.finish(c,pubIndex,re,im,size);
      transform(size,re,im,true);
      // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8 (2/3 at 4x).
      const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
      soemdsp::spectral::stft_overlap_add(ola[c], re, window, olaGain, position, size);
    }
    previousLive = follow > 0; return true;
  }
  // Nothing held yet: the frame is the input's (published, and for a chain member resynthesised as it came).
  void passFrame(const History& source) {
    const int nBins = size/2+1, pubIndex = link.begin();
    const float olaGain = soemdsp::spectral::stft_ola_gain(overlap);
    for (int c = 0; c < 2; ++c) {
      if (!link.take(c,re,im,nBins)) {
        for (int i = 0; i < size; ++i) { re[i] = (float)source.at(c,size-1-i)*window[i]; im[i] = 0; }
        transform(size,re,im,false);
      }
      link.keep(c,re,im,nBins);
      link.finish(c,pubIndex,re,im,size);
      if (!link.member) continue;
      transform(size,re,im,true);
      soemdsp::spectral::stft_overlap_add(ola[c], re, window, olaGain, position, size);
    }
  }
  double tick(const History& source, double decay, double refresh, double diffusion, double spread, double rate) {
    const double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    if (++hop == size/overlap) {
      hop = 0;
      if (valid) { if (!frame(source,decay,refresh,diffusion,spread,rate)) { reset(size); return 0; } }
      else if (link.keepIn()) passFrame(source);
    }
    position = (position+1)%size; return out;
  }
  // A chain member's sample: the same read / overlap-add timing, with the frame (when the head analysed one this sample) from the
  // cable. The output is the resynthesis alone: the dry path is the head's, and Mix was applied to the frames.
  double chainTick(bool frameNow, const History& source, double decay, double refresh, double diffusion, double spread, double rate) {
    const double out = ola[0][position]; right = ola[1][position]; ola[0][position] = ola[1][position] = 0;
    if (frameNow) {
      const int nBins = size/2+1; heard = 1-heard; if (heardCount < 2) ++heardCount; if (heardTotal < (1 << 20)) ++heardTotal;
      for (int c = 0; c < 2; ++c) for (int k = 0; k < nBins; ++k) { heardRe[heard][c][k] = link.extRe[c][k]; heardIm[heard][c][k] = link.extIm[c][k]; }
      if (valid) { if (!frame(source,decay,refresh,diffusion,spread,rate)) { reset(size); return 0; } }
      else passFrame(source);
    }
    position = (position+1)%size; return out;
  }
};
struct State {
  Core cores[2]; History history; Snapshot requested;
  int current, desired, warm, desiredOverlap; bool changing, started, captureQueued, lastGate, uiCapture, chain;
  double captureBlendMs, refreshHz, recaptureHz, recaptureTimer, lastCount, fade, holdBlend, right, held, lastRate;
  double prevGate, prevRecapture;  // the unipolar trigger's last sample of Freeze / Recapture
  unsigned long long captures;
  soemdsp::spectral::SpecBus* out;  // where its published frames go (nullptr = nowhere)
  int coreOf[2];                    // chain member: the core that follows each of the head's streams (-1 = none)
  void reset() {
    history.reset(); requested.count = 0;
    for (auto& c : cores) { c.link.clear(); c.overlap = desiredOverlap; c.reset(4096); }
    current = warm = 0; changing = started = captureQueued = lastGate = uiCapture = chain = false;
    fade = holdBlend = right = held = lastRate = recaptureTimer = prevGate = prevRecapture = 0;
    captures = 0;
  }
  void initialize() {  // the pool hands out raw memory
    desired = 4096; desiredOverlap = 4; captureBlendMs = 20; refreshHz = recaptureHz = lastCount = 0; out = nullptr;
    for (auto& c : cores) c.link.epoch = 0;
    soemdsp::spectral::fft_prepare(); reset();
  }
  void requestCapture() { captureQueued = true; }
  // The gate / Recapture / button edges (shared by the audio and the chain paths). Freeze is a held gate (on = gate > 0, the app's
  // gate_on); a capture is requested on each unipolar-trigger hit of Freeze or Recapture while on (any rise of |x|, or an upward
  // zero crossing: docs/GATES_TRIGGERS.md), or by the button.
  // The button mode (0 Live, 1 Frozen, 2 Decay) is applied after this: both held modes keep `on`, and only Decay applies T60.
  // A Frozen↔Decay change therefore does not recapture; decay starts from the current magnitudes.
  // While held, Snapshot Rate requests a capture every 1/Hz seconds, through the same latch as the button / input.
  // The timer restarts when a hold begins. Requests that land during a handoff coalesce (captureQueued is a flag).
  // Snapshots cannot land faster than once per hop; the rate is not otherwise clamped in the engine (the param max is the UI limit).
  void tickRecaptureRate(bool on) {
    if (!on || recaptureHz <= 0 || lastRate < 100) { recaptureTimer = 0; return; }
    recaptureTimer += 1.0 / lastRate;
    const int hop = desired > 0 && desiredOverlap > 0 ? desired / desiredOverlap : 0;
    const double hopHz = hop > 0 ? lastRate / hop : 0;
    double hz = recaptureHz; if (hopHz > 0 && hz > hopHz) hz = hopHz;
    const double period = 1.0 / hz;
    if (recaptureTimer >= period) {
      requestCapture();
      recaptureTimer -= period * __builtin_floor(recaptureTimer / period);
      if (recaptureTimer >= period) recaptureTimer = 0;
    }
  }
  bool gateEdges(double gate, double recapture) {
    const bool on = soemdsp::math::gate_on(gate);
    const bool gateHit = soemdsp::math::unipolar_trigger_hit(gate, &prevGate);
    const bool recaptureHit = soemdsp::math::unipolar_trigger_hit(recapture, &prevRecapture);
    if (on && !lastGate) recaptureTimer = 0;
    if (on && (gateHit || recaptureHit || uiCapture)) requestCapture();
    tickRecaptureRate(on);
    uiCapture = false; lastGate = on;
    if (!on) captureQueued = false;
    return on;
  }
  // The held amount the frames are published with: the output's 20 ms hold blend (as of the last sample) x Mix.
  double holdAmount(double mix) const { return holdBlend*holdBlend*(3-2*holdBlend)*unit(mix); }
  void begin(bool capture) {
    Core& to = cores[1-current]; to.overlap = desiredOverlap; to.reset(desired);
    if (capture) { to.capture(requested); captureQueued = false; ++captures; }
    else if (cores[current].valid) to.remap(cores[current]);
    warm = desired; fade = 0; changing = true;
  }
  // Same-size recapture with Capture Blend 0: replace the held spectrum in place so
  // a Snapshot Rate at or above the hop rate can land every hop without clearing the
  // overlap-add (an empty OLA would click or force a full-window warmup).
  void takeSnapshot() {
    history.copy(requested);
    if (cores[current].valid && cores[current].size == desired && cores[current].overlap == desiredOverlap && captureBlendMs <= 0) {
      cores[current].capture(requested);
      captureQueued = false;
      ++captures;
      return;
    }
    begin(true);
  }
  double tick(double l, double r, double gate, double recapture, double decay, double diffusion, double spread, double mix, double rate, double mode = 0) {
    const double values[] = {l,r,gate,recapture,decay,diffusion,spread,mix,rate};
    for (double v : values) if (!__builtin_isfinite(v)) { reset(); return 0; }
    if (!__builtin_isfinite((float)l) || !__builtin_isfinite((float)r) || rate < 100) { reset(); return 0; }
    if (chain) reset();  // leaving a chain starts this module's own analysis afresh
    if (lastRate && lastRate != rate) reset(); lastRate = rate;
    if (!started) { cores[current].overlap = desiredOverlap; cores[current].reset(desired); started = true; }
    history.push(l,r);
    const bool on = gateEdges(gate, recapture);
    const double decayHeld = heldDecayT60(on, mode, decay);
    if (!changing) {
      if (captureQueued && history.count >= desired && cores[current].hop == 0) {
        takeSnapshot();
      } else if (cores[current].size != desired || cores[current].overlap != desiredOverlap) begin(false);
    }
    using namespace soemdsp::spectral;
    const int followed = current; double published = 0;  // the output's crossfade towards the other core, for the chain
    const double pub = holdAmount(mix);
    chain_publish_setup(cores[current].link,out,current,cores[current].size,cores[current].overlap,cores[current].valid ? pub : 0);
    if (changing) chain_publish_setup(cores[1-current].link,out,1-current,cores[1-current].size,cores[1-current].overlap,cores[1-current].valid ? pub : 0);
    const double wetA = cores[current].tick(history,decayHeld,refreshHz,unit(diffusion),unit(spread),rate);
    double wetB = 0;
    if (changing) wetB = cores[1-current].tick(history,decayHeld,refreshHz,unit(diffusion),unit(spread),rate);
    const bool ready = cores[current].valid || (changing && warm == 0 && cores[1-current].valid);
    const double target = on && ready ? 1 : 0, step = 1/(0.02*rate);
    holdBlend += target > holdBlend ? step : target < holdBlend ? -step : 0; holdBlend = unit(holdBlend);
    const double amount = holdBlend*holdBlend*(3-2*holdBlend)*unit(mix);
    const double dryA = history.at(0,cores[current].size), dryAR = history.at(1,cores[current].size);
    double out = dryA + (cores[current].valid ? amount : 0)*(wetA-dryA);
    right = dryAR + (cores[current].valid ? amount : 0)*(cores[current].right-dryAR);
    if (changing) {
      if (warm > 0) --warm;
      else {
        const Core& to = cores[1-current];
        const double dryB = history.at(0,to.size), dryBR = history.at(1,to.size);
        const double b = dryB+(to.valid ? amount : 0)*(wetB-dryB);
        const double br = dryBR+(to.valid ? amount : 0)*(to.right-dryBR);
        const double g = soemdsp::spectral::dual_gain(fade);
        out += g*(b-out); right += g*(br-right); published = g;
        fade += captureBlendMs > 0 ? 1/(captureBlendMs*0.001*rate) : 1;
        if (fade >= 1) { current = 1-current; changing = false; }
      }
    }
    chain_publish_mix(this->out,followed,published,cores[current].size);
    held = on && cores[current].valid ? 1 : 0;
    if (!__builtin_isfinite(out) || !__builtin_isfinite(right)) { reset(); return 0; }
    return out;
  }
  // A capture handoff cannot run while the head changes size (both cores follow its two streams): an audible one completes now, one
  // still warming is dropped and asked for again.
  void endHandoff() {
    if (!changing) return;
    const int s = coreOf[0] == current ? 0 : coreOf[1] == current ? 1 : -1;
    if (warm == 0 && cores[1-current].valid) { current = 1-current; if (s >= 0) coreOf[s] = current; }
    else captureQueued = lastGate;
    changing = false;
  }
  // Chain member, one sample f of the quantum. The cores follow the head's streams (core i publishes on stream i of its bus):
  // a new or resized stream gets a free core, which takes the held spectrum over by remapping; the output crossfades on the head's
  // samples. A capture takes the last two cable frames into the free core and hands over with Capture Blend, exactly like the audio
  // path (it waits while the head is crossfading between sizes). A bypassed member passes the frames through.
  double chainSample(const soemdsp::spectral::SpecBus& inA, int chA, const soemdsp::spectral::SpecBus* inB, int chB, int f,
                     double gate, double recapture, double decay, double diffusion, double spread, double mix, double rate, bool bypass, double mode = 0) {
    using namespace soemdsp::spectral;
    const double values[] = {gate,recapture,decay,diffusion,spread,mix,rate};
    for (double v : values) if (!__builtin_isfinite(v)) { reset(); return 0; }
    if (rate < 100) { reset(); return 0; }
    if (lastRate && lastRate != rate) reset(); lastRate = rate;
    if (!chain) { chain = true; started = true; endHandoff(); coreOf[0] = coreOf[1] = -1; }  // a held spectrum carries into the chain
    const bool on = gateEdges(gate, recapture);
    const double decayHeld = heldDecayT60(on, mode, decay);
    const int a = inA.a[f] & 1;
    for (int k = 0; k < 2; ++k) {
      const int s = k ? 1-a : a;  // the followed stream first: it keeps the core that holds the spectrum
      const SpecStream& st = inA.stream[s];
      if (!st.size) { coreOf[s] = -1; continue; }
      int c = coreOf[s];
      if (c >= 0 && cores[c].size == st.size && cores[c].overlap == st.overlap) continue;  // same shape: a new epoch alone keeps going
      endHandoff();
      const int other = coreOf[1-s];
      if (c < 0) c = other >= 0 ? 1-other : current;
      const Core* from = other >= 0 && cores[other].valid ? &cores[other] : nullptr;
      if (!from && cores[c].valid && other < 0) { from = &cores[c]; c = 1-c; }  // resized in place: remap into the free core
      cores[c].overlap = st.overlap; cores[c].reset(st.size);
      if (from) cores[c].remap(*from);
      coreOf[s] = c;
    }
    const int ca = coreOf[a], cb = coreOf[1-a];
    if (!changing && ca >= 0) current = ca;
    const double amount = holdAmount(mix);
    double wl[2] = {0, 0}, wr[2] = {0, 0}; bool now[2] = {false, false};
    for (int i = 0; i < 2; ++i) {
      const int s = coreOf[0] == i ? 0 : coreOf[1] == i ? 1 : changing && i == 1-current && ca >= 0 ? a : -1;
      if (s < 0) continue;
      const SpecStream& st = inA.stream[s];
      Core& core = cores[i];
      core.link.member = true; core.link.kernelOff = bypass; core.link.mix = (float)amount;
      const int j = bus_frame_at(inA, s, f);
      if (j >= 0) {
        core.link.extRe[0] = st.re[j][chA]; core.link.extIm[0] = st.im[j][chA];
        const int jb = inB && inB->stream[s].size == st.size ? bus_frame_at(*inB, s, f) : -1;
        core.link.extRe[1] = jb >= 0 ? inB->stream[s].re[jb][chB] : zero_bins();
        core.link.extIm[1] = jb >= 0 ? inB->stream[s].im[jb][chB] : zero_bins();
      }
      if (out) {
        SpecStream& o = out->stream[i];
        o.size = core.size; o.overlap = core.overlap; o.epoch = core.link.epoch;
        core.link.pubStream = &o; core.link.pubOffset = f;
      } else core.link.pubStream = nullptr;
      wl[i] = core.chainTick(j >= 0,history,decayHeld,refreshHz,unit(diffusion),unit(spread),rate); wr[i] = core.right;
      now[i] = j >= 0;
    }
    double y = ca >= 0 ? wl[ca] : 0; right = ca >= 0 ? wr[ca] : 0;
    const int followed = ca >= 0 ? ca : current; double published = 0;
    if (changing) {
      if (warm > 0) --warm;
      else {
        const double g = soemdsp::spectral::dual_gain(fade);
        y += g*(wl[1-current]-y); right += g*(wr[1-current]-right); published = g;
        fade += captureBlendMs > 0 ? 1/(captureBlendMs*0.001*rate) : 1;
        if (fade >= 1) { current = 1-current; changing = false; coreOf[a] = current; }
      }
    } else if (cb >= 0) {
      const double g = inA.fade[f];
      y += g*(wl[cb]-y); right += g*(wr[cb]-right); published = g;
    }
    if (out) { out->a[f] = (unsigned char)followed; out->fade[f] = (float)published; out->latency = inA.latency; }
    // A capture: after this sample's frame, from the core the output follows, while the head runs one stream, once a full window of
    // frames has come in (as the audio path waits for a window of history).
    if (!changing && captureQueued && ca >= 0 && cb < 0 && now[ca] && cores[ca].heardTotal > cores[ca].overlap) {
      if (captureBlendMs <= 0 && cores[ca].valid) {
        cores[ca].captureFrames(cores[ca]);
        captureQueued = false; ++captures;
      } else {
        Core& to = cores[1-ca];
        to.overlap = cores[ca].overlap; to.reset(cores[ca].size); to.captureFrames(cores[ca]);
        captureQueued = false; ++captures; current = ca; warm = to.size; fade = 0; changing = true;
      }
    }
    const bool ready = cores[current].valid || (changing && warm == 0 && cores[1-current].valid);
    const double target = on && ready ? 1 : 0, step = 1/(0.02*rate);
    holdBlend += target > holdBlend ? step : target < holdBlend ? -step : 0; holdBlend = unit(holdBlend);
    held = on && cores[current].valid ? 1 : 0;
    if (!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); return 0; }
    return y;
  }
};
}
