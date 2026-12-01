// soemdsp-native-module: spectral_prism
// soemdsp-native-label: Spectral Prism
// soemdsp-native-target: spectralPrism
// soemdsp-native-kind: effect
#include <soemdsp/spectral/spec_meta.h>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_scale.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/utility/memory_pool.h>

namespace {
constexpr int maximum = 16384, bins = maximum / 2 + 1, capacity = 64;
constexpr double pi = 3.14159265358979323846;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;
double unit(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
double smooth(double x) { x = unit(x); return x*x*x*(x*(x*6-15)+10); }
unsigned hash(unsigned x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; return x ^ (x >> 16); }
double randomAt(double index, unsigned seed) {
  // Reduce to the uint32 hash domain before conversion (negative grid positions are valid).
  const double wrapped=index-__builtin_floor(index/4294967296.0)*4294967296.0;
  if(!(wrapped>=0&&wrapped<4294967296.0))return __builtin_nan("");
  const unsigned i = (unsigned)wrapped;
  return hash(i ^ hash(seed)) / 2147483647.5 - 1;
}
struct Settings {
  double rate = 48000, spread = 1, bass = 120, tilt = 0, smoothCents = 300;
  double phase = .25, shimmerSpeed = 0, shimmerDepth = .5, quantize = 0;
  double centre = 1, fold = 0;
  double evolveRate = 1, evolveDepth = 0, evolveTransition = 1;
  unsigned seed = 1;
};
double noise(double grid, unsigned seed) {
  // Extreme finite controls can overflow the log-grid calculation; never cast infinity to uint32.
  if(!__builtin_isfinite(grid)) return __builtin_nan("");
  const double index=__builtin_floor(grid),t=smooth(grid-index);
  return randomAt(index,seed)*(1-t)+randomAt(index+1,seed)*t;
}
// Shared with the visual-only twin: one offset unit is one Smooth correlation
// length. Only the seeded field travels; bass/tilt/edge envelopes stay in place.
unsigned evolutionSeed(double index,unsigned seed) {
  if(index==0)return seed;
  const double wrapped=index-__builtin_floor(index/4294967296.0)*4294967296.0;
  return hash(seed ^ hash((unsigned)wrapped ^ 0x9e3779b9u));
}
double field(int k, int size, const Settings& s, double shimmerOffset,double evolution=0) {
  if (k <= 0 || k >= size/2) return 0;
  const double hz = (double)k*s.rate/size;
  const double logBass = soemdsp_maths::dsp_ln(hz/s.bass) / .6931471805599453;
  const double bass = smooth(logBass + .5);
  const double span = soemdsp_maths::dsp_ln((s.rate*.5)/s.bass) / .6931471805599453;
  const double u = span > 0 ? unit(logBass/span) : 0;
  const double tilt = s.tilt >= 0 ? 1-s.tilt+s.tilt*u : 1+s.tilt*u;
  const double grid = 1200*soemdsp_maths::dsp_ln(hz/55)/.6931471805599453/s.smoothCents;
  double position=shimmerOffset;
  if(s.quantize>0) {
    const double amount=unit(s.quantize);
    const double cell=__builtin_floor(position);
    // Hold around each correlation cell; shrink the travel interval toward a snap.
    position=amount>=1 ? __builtin_floor(position+.5)
      : cell+unit((position-cell-.5*amount)/(1-amount));
  }
  const double base=noise(grid,s.seed),travel=noise(grid-position,s.seed);
  double pattern=base+s.shimmerDepth*(travel-base);
  if(s.evolveDepth!=0){
    if(!__builtin_isfinite(evolution)||__builtin_fabs(evolution)>4503599627370495.0)return __builtin_nan("");
    const double index=__builtin_floor(evolution),duration=unit(s.evolveTransition);
    const double blend=duration>0?smooth((evolution-index-(1-duration))/duration):0;
    const unsigned a=evolutionSeed(index,s.seed),b=evolutionSeed(index+1,s.seed);
    const double fixed=noise(grid,a)*(1-blend)+noise(grid,b)*blend;
    const double moving=noise(grid-position,a)*(1-blend)+noise(grid-position,b)*blend;
    const double evolving=fixed+s.shimmerDepth*(moving-fixed);
    pattern+=s.evolveDepth*(evolving-pattern);
  }
  const double p=pattern*(1+s.fold);
  const double wrapped=p-4*__builtin_floor((p+1)/4);
  const double folded=wrapped<=1?wrapped:2-wrapped;
  const double edge = smooth((double)k/3)*smooth((double)(size/2-k)/3);
  return s.spread*bass*tilt*folded*edge;
}
struct Core {
  float input[2][maximum], ola[2][maximum], window[maximum];
  float midRe[bins], midIm[bins], rightRe[bins], rightIm[bins];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; // the shared FFT scratch (spec_scratch.h): working frame, not state
  float hz[bins], pan[bins], level[bins], applied[bins];
  int size = 2048, position = 0, hop = 0;
  unsigned serial = 0;
  double shimmerOffset = 0, displayPosition = 0;
  double evolution = 0, displayEvolution = 0;
  double right = 0;
  bool fault = false;
  int overlap; // frames per window: hop = N / overlap (4x / 8x); set before reset
  soemdsp::spectral::ChainLink link; // published frames and chain membership
  void reset(int n) {
    ++link.epoch;
    size=n; position=hop=0; serial=0; shimmerOffset=displayPosition=right=evolution=displayEvolution=0; fault=false;
    soemdsp::spectral::hann_window(window,n,maximum);
    for (int j=0;j<maximum;++j) input[0][j]=input[1][j]=ola[0][j]=ola[1][j]=0;
    for(int k=0;k<bins;++k) hz[k]=pan[k]=level[k]=applied[k]=0;
  }
  bool frame(const Settings& s) {
    displayPosition=shimmerOffset;
    displayEvolution=evolution;
    const int pubIndex=link.begin();
    for(int c=0;c<2;++c) {
      if(!link.take(c,re,im,size/2+1)) {
        soemdsp::spectral::stft_gather(re,im,input[c],window,position,size);
        transform(size,re,im,false);
      }
      if(c==0) for(int k=0;k<=size/2;++k) { midRe[k]=re[k]; midIm[k]=im[k]; }
    }
    // (midRe / midIm hold the left frame, re / im the right one.)
    link.keep(0,midRe,midIm,size/2+1); link.keep(1,re,im,size/2+1);
    // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8.
    const double olaGain=8.0/(3*overlap);
    double sn=0,cs=1;
    soemdsp_maths::dsp_sin_cos(s.phase*pi*.5,&sn,&cs);
    for(int k=0;k<=size/2;++k) {
      const double mr=.5*(midRe[k]+re[k]), mi=.5*(midIm[k]+im[k]);
      const double sr=.5*(midRe[k]-re[k]), si=.5*(midIm[k]-im[k]);
      const double q=field(k,size,s,shimmerOffset,evolution);
      const double magnitude=__builtin_fabs(q);
      const double norm=magnitude>1?1/magnitude/__builtin_sqrt(1+1/magnitude/magnitude):1/__builtin_sqrt(1+q*q),side=q*norm;
      // Unitary complex M/S rotation: Spread redistributes energy, never adds it.
      // Centre attenuates the rotated mid, after the side has been generated.
      const double outMr=s.centre*(norm*mr-side*(sr*cs+si*sn));
      const double outMi=s.centre*(norm*mi-side*(si*cs-sr*sn));
      const double outSr=norm*sr+side*(mr*cs-mi*sn);
      const double outSi=norm*si+side*(mr*sn+mi*cs);
      const double dmR=outMr-mr,dmI=outMi-mi,dsR=outSr-sr,dsI=outSi-si;
      const double power=mr*mr+mi*mi, total=outMr*outMr+outMi*outMi+outSr*outSr+outSi*outSi;
      hz[k]=(float)((double)k*s.rate/size); applied[k]=(float)q;
      pan[k]=(float)(total>1e-30?2*(outMr*outSr+outMi*outSi)/total:0);
      level[k]=(float)soemdsp::spectral::bin_amp_mid(power,k,size);
      re[k]=(float)(dmR+dsR); im[k]=k==0||k==size/2?0:(float)(dmI+dsI);
      rightRe[k]=(float)(dmR-dsR);rightIm[k]=k==0||k==size/2?0:(float)(dmI-dsI);
      if(!__builtin_isfinite(re[k])||!__builtin_isfinite(im[k])||!__builtin_isfinite(rightRe[k])||!__builtin_isfinite(rightIm[k])) return false;
      if(k>0&&k<size/2) { re[size-k]=re[k]; im[size-k]=-im[k]; }
    }
    if(link.keepIn()) {
      // re / rightRe hold the change (wet - dry) per side: publish in + Mix x change; a member resynthesises that whole frame.
      float* pub[2][2]={{nullptr,nullptr},{nullptr,nullptr}};
      if(pubIndex>=0) for(int c=0;c<2;++c) { pub[c][0]=link.pubStream->re[pubIndex][c]; pub[c][1]=link.pubStream->im[pubIndex][c]; }
      const float m=link.kernelOff?0.0f:link.mix;
      for(int k=0;k<=size/2;++k) {
        const float lr=link.anRe[0][k]+m*re[k], li=link.anIm[0][k]+m*im[k];
        const float rr=link.anRe[1][k]+m*rightRe[k], ri=link.anIm[1][k]+m*rightIm[k];
        if(pub[0][0]) { pub[0][0][k]=lr; pub[0][1][k]=li; pub[1][0][k]=rr; pub[1][1][k]=ri; }
        if(link.member) {
          const bool edge=k==0||k==size/2;
          re[k]=lr; im[k]=edge?0:li; rightRe[k]=rr; rightIm[k]=edge?0:ri;
          if(!edge) { re[size-k]=re[k]; im[size-k]=-im[k]; }
        }
      }
    }
    for(int c=0;c<2;++c){
      if(c==1)for(int k=0;k<=size/2;++k){
        re[k]=rightRe[k];im[k]=rightIm[k];
        if(k>0&&k<size/2){re[size-k]=re[k];im[size-k]=-im[k];}
      }
      transform(size,re,im,true);
      for(int j=0;j<size;++j) {
        const double y=(double)re[j]*window[j]*olaGain;
        if(!__builtin_isfinite(y)) return false;
        ola[c][(position+1+j)%size]+=(float)y;
      }
    }
    shimmerOffset+=s.shimmerSpeed*((size/overlap)/s.rate);
    evolution+=s.evolveRate*((size/overlap)/s.rate);
    if(!__builtin_isfinite(shimmerOffset)||!__builtin_isfinite(evolution)) return false;
    ++serial; return true;
  }
  double tick(double l,double r,const Settings& s) {
    fault=false;
    const double out=ola[0][position];right=ola[1][position];ola[0][position]=ola[1][position]=0;
    input[0][position]=(float)l; input[1][position]=(float)r;
    if(++hop==size/overlap) { hop=0; if(!frame(s)) { reset(size); fault=true; return 0; } }
    position=(position+1)%size; return out;
  }
  // A chain member's sample: the same read / overlap-add timing as tick, with the frame (when the head analysed one this sample) from
  // the cable. The output is the resynthesis alone: the dry path is the head's, and Mix was applied to the frames.
  double chainTick(bool frameNow,const Settings& s) {
    fault=false;
    const double out=ola[0][position];right=ola[1][position];ola[0][position]=ola[1][position]=0;
    if(frameNow&&!frame(s)) { reset(size); fault=true; return 0; }
    position=(position+1)%size; return out;
  }
};
struct State {
  Core cores[2]; Settings settings; float dry[2][maximum+1];
  int desired=2048,current=0,warm=0,dryPosition=0;
  bool started=false,changing=false; int configError=0;
  double fade=0,right=0,error=0; unsigned serial=0;
  int desiredOverlap; bool chain;
  soemdsp::spectral::SpecBus* out; // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2]; int slotSize[2], slotOverlap[2];
  void reset() {
    for(auto& c:cores) { c.link.clear(); c.overlap=desiredOverlap; c.reset(desired); }
    chain=false;
    for(auto& c:dry) for(auto& x:c) x=0;
    current=warm=dryPosition=0; started=changing=false; fade=right=error=0; ++serial;
  }
  void initialize() { soemdsp::spectral::fft_prepare(); settings=Settings{}; desired=2048; desiredOverlap=4; configError=0; serial=0; out=nullptr; for(auto& c:cores) c.link.epoch=0; reset(); } // the pool hands out raw memory
  double dryAt(int c,int n) const { return dry[c][(dryPosition+maximum+1-n)%(maximum+1)]; }
  double tick(double l,double r,double mix,double amplitude) {
    // Reject non-finite/unrepresentable input before float ring storage, not ordinary signal levels.
    if(!__builtin_isfinite((float)l)||!__builtin_isfinite((float)r)||!__builtin_isfinite(mix)||!__builtin_isfinite(amplitude)) { reset(); error=1; return 0; }
    if(chain) reset(); // leaving a chain starts this module's own analysis afresh
    if(!started) { cores[current].reset(desired); started=true; }
    if(!changing&&(cores[current].size!=desired||cores[current].overlap!=desiredOverlap)) {
      cores[1-current].overlap=desiredOverlap; cores[1-current].reset(desired);
      cores[1-current].shimmerOffset=cores[current].shimmerOffset;
      cores[1-current].evolution=cores[current].evolution;
      warm=desired; fade=0; changing=true;
    }
    dry[0][dryPosition]=(float)l; dry[1][dryPosition]=(float)r;
    using namespace soemdsp::spectral;
    const int followed=current; double published=0; // the output's crossfade towards the other core, for the chain
    chain_publish_setup(cores[current].link,out,current,cores[current].size,cores[current].overlap,mix);
    const unsigned before=cores[current].serial;
    const double delta=cores[current].tick(l,r,settings);
    double outL=dryAt(0,cores[current].size)+mix*delta;
    double outR=dryAt(1,cores[current].size)+mix*cores[current].right;
    if(before!=cores[current].serial) ++serial;
    error=configError||cores[current].fault?1:0;
    if(changing) {
      chain_publish_setup(cores[1-current].link,out,1-current,cores[1-current].size,cores[1-current].overlap,mix);
      const double next=cores[1-current].tick(l,r,settings);
      if(cores[1-current].fault) error=1;
      if(warm>0) --warm;
      else {
        const double g=soemdsp::spectral::dual_gain(fade);
        outL+=g*(dryAt(0,cores[1-current].size)+mix*next-outL);
        outR+=g*(dryAt(1,cores[1-current].size)+mix*cores[1-current].right-outR);
        published=g;
        fade+=soemdsp::spectral::dual_fade_step(settings.rate);
        if(fade>=1) { current=1-current; changing=false; ++serial; }
      }
    }
    chain_publish_mix(out,followed,published,cores[current].size);
    dryPosition=(dryPosition+1)%(maximum+1);outL*=amplitude;right=outR*amplitude;
    if(!__builtin_isfinite(outL)||!__builtin_isfinite(right)) { reset(); error=1; return 0; }
    return outL;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample); Amp applies to the output as usual.
  double chainSample(const soemdsp::spectral::SpecBus& inA,int chA,const soemdsp::spectral::SpecBus* inB,int chB,int f,double mix,double amplitude,bool bypass) {
    using namespace soemdsp::spectral;
    if(!chain) { chain=true; changing=false; started=true; slotEpoch[0]=slotEpoch[1]=~0u; slotSize[0]=slotSize[1]=slotOverlap[0]=slotOverlap[1]=0; ++serial; }
    if(!__builtin_isfinite(mix)||!__builtin_isfinite(amplitude)) { reset(); error=1; return 0; }
    const unsigned before=cores[0].serial+cores[1].serial;
    double y=chain_member_sample(cores,slotEpoch,slotSize,slotOverlap,out,inA,chA,inB,chB,f,unit(mix),bypass,right,
      [](Core& c,int n,int ov) { c.overlap=ov; c.reset(n); },
      [this](Core& c,bool frameNow) { return c.chainTick(frameNow,settings); });
    if(current!=(inA.a[f]&1) || before!=cores[0].serial+cores[1].serial) ++serial;
    current=inA.a[f]&1;
    error=configError||cores[0].fault||cores[1].fault?1:0;
    y*=amplitude; right*=amplitude;
    if(!__builtin_isfinite(y)||!__builtin_isfinite(right)) { reset(); error=1; return 0; }
    return y;
  }
};
State* pool[capacity]{};
State* get(int h) { return h>0&&h<=capacity?pool[h-1]:nullptr; }
const char metadata[]=R"json({
  "module":"spectral_prism","targetType":"spectralPrism","label":"Spectral Prism","kind":"effect",
  "inputs":["In","Left","Right"],"outputs":["Mono","Left","Right","Error"],
  "parameters":[
    )json" SOEMDSP_SPEC_META_FFT_SIZE("2048") R"json("STFT window and reference delay in samples; hop is size / Overlap. Size edits warm a second engine then crossfade for 50 ms. Latest size request wins. Graph delay compensation (PDC) lines this delay up with parallel paths."},
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x gives smoother pattern motion and fewer overlap artefacts at about double the CPU. It does not change the FFT Size latency. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."},
    {"key":"centreDb","label":"Centre","defaultValue":"0","min":"-60","mid":"-12","max":"0","step":"any","unit":"dB","tooltip":"Attenuate the rotated mid after side generation. 0 dB leaves it unchanged; lower values reduce the centre and mono fold-down without turning up the sides. Not output amplitude."},
    {"key":"spread","label":"Spread","defaultValue":"1","min":"0","mid":"1","max":"40","step":"any","tooltip":"Energy-normalized spectral stereo rotation. Zero leaves stereo placement unchanged; larger values move more mid into side without the old Width boost. Stereo power is preserved per bin before Centre attenuation. Mono fold-down changes."},
    {"key":"fold","label":"Fold","defaultValue":"0","min":"0","mid":"1","max":"12","step":"any","tooltip":"Triangle-fold the seeded pattern before Spread. Zero preserves the original pattern; higher values reflect it repeatedly to create more alternating spectral structure. Does not fold the audio waveform."},
    {"key":"monoBassHz","label":"Mono Bass","kind":"frequency","defaultValue":"120","min":"20","mid":"120","max":"500","step":"any","unit":"Hz","nonlinearSlider":true,"tooltip":"Generated spread fades in over one octave centred here. Existing stereo bass is retained; mono input below this region stays mono."},
    {"key":"tilt","label":"Tilt","defaultValue":"0","min":"-1","mid":"0","max":"1","step":"any","bipolar":true,"tooltip":"Spread slope above Mono Bass. Zero is even; positive favours highs, negative favours low-mids. Never bypasses the bass fade."},
    {"key":"smoothCents","label":"Smooth","defaultValue":"300","min":"50","mid":"300","max":"2400","step":"any","unit":"¢","nonlinearSlider":true,"tooltip":"Correlation length of the seeded pan field in cents. Narrow is more independent and metallic; wide is a gentle wash. Only the field is smoothed, not the audio mid."},
    {"key":"phase","label":"Phase","defaultValue":"0.25","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Rotate the spectral M/S exchange from coherent at zero to quadrature at one. Stereo power is preserved; this changes phase, not the coefficient magnitudes shown on the display."},
    {"key":"shimmerSpeedHz","label":"Shimmer Speed","defaultValue":"0","min":"-50","mid":"0","max":"50","step":"any","unit":"Hz","bipolar":true,"nonlinearSlider":true,"tooltip":"Continuous travel of the seeded pattern: positive moves right toward higher frequencies, negative left. One Hz moves one Smooth correlation length per second. Zero freezes the current position; never reverses like an LFO. Motion advances at native STFT hops."},
    {"key":"shimmerDepth","label":"Shimmer Depth","defaultValue":"0.5","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Blend from the fixed seeded pattern at zero to the travelling pattern at one. Controls how strongly each frequency moves left/right as the pattern passes, without changing Shimmer Speed. With speed zero, blends against the frozen position."},
    {"key":"evolveRateHz","label":"Evolve Rate","defaultValue":"1","min":"0","mid":"1","max":"100","step":"any","unit":"Hz","nonlinearSlider":true,"tooltip":"New independently seeded patterns per second, joined by smooth quintic transitions. Unlike Shimmer, changes the pattern itself rather than sliding it. Zero freezes evolution. Evaluated at STFT hops; smaller FFT sizes reveal faster motion."},
    {"key":"evolveDepth","label":"Evolve Depth","defaultValue":"0","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Blend from the original pattern at zero to continuously evolving seeded patterns at one. Works with or without Shimmer, and before Fold. Seed makes the evolution deterministic. Fast rates intentionally create noisy stereo motion and sidebands."},
    {"key":"evolveTransition","label":"Evolve Transition","defaultValue":"1","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Fraction of each Evolve period spent morphing to the next pattern. One morphs throughout; lower values hold longer then change faster. Zero is hard seeded steps. Transition time = this value / Evolve Rate seconds; quintic transitions, evaluated at STFT hops."},
    {"key":"shimmerQuantize","label":"Quantize","defaultValue":"0","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Shimmer transition sharpness: zero is continuous travel, one holds then snaps. Intermediate values shorten the transition between fixed steps of one Smooth region. STFT overlap still softens the sound. Does not quantize input pitch."},
    {"key":"mix","label":"Mix","defaultValue":"1","min":"0","mid":"0.5","max":"1","step":"any","tooltip":"Aligned delayed dry to prism wet. Delay follows the active FFT size through its warmed crossfade."},
    {"key":"amplitude","label":"Amp","defaultValue":"1","min":"0","mid":"1","max":"2","step":"any","tooltip":"Final amplitude multiplier after dry/wet Mix. Zero silences both outputs. Independent of Centre, Spread and Fold."},
    {"key":"seed","kind":"seed","label":"Seed","defaultValue":"0","min":"0","mid":"0","max":"16777215","maxDigits":0,"step":"1","linearSmoothing":false,"nonlinearSlider":false,"smoothingType":"none","tooltip":"Prism pattern seed. Same Seed = same pattern; new modules get their own."}
  ]
})json";
}
extern "C" int soemdsp_spectral_prism_create() {
  for(int i=0;i<capacity;++i) if(!pool[i]) { auto* s=static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State))); if(!s)return 0; s->initialize(); pool[i]=s; return i+1; } return 0;
}
extern "C" void soemdsp_spectral_prism_destroy(int h) { if(auto* s=get(h)) { soemdsp::memory_pool::release(s); pool[h-1]=nullptr; } }
extern "C" void soemdsp_spectral_prism_reset(int h) { if(auto* s=get(h))s->reset(); }
extern "C" int soemdsp_spectral_prism_configure(int h,int size,double rate,double spread,double bass,double tilt,double smoothCents,double phase,double shimmerSpeed,double shimmerDepth,double seed,double quantize,double centreDb,double fold,double evolveRate,double evolveDepth,double evolveTransition) {
  auto* s=get(h); if(!s)return -1;
  const double values[]={rate,spread,bass,tilt,smoothCents,phase,shimmerSpeed,shimmerDepth,seed,quantize,centreDb,fold,evolveRate,evolveDepth,evolveTransition};
  for(double x:values) if(!__builtin_isfinite(x)) { s->configError=1; return -2; }
  // Positive rate, bass and correlation length are logarithm/division domains, not musical limits.
  if(!valid_size(size)||rate<=0||bass<=0||smoothCents<=0) { s->configError=1; return -2; }
  s->desired=size; if(s->settings.rate!=rate)s->reset();
  const double rounded=__builtin_floor(seed+.5);
  const double wrapped=rounded-__builtin_floor(rounded/4294967296.0)*4294967296.0;
  // Guard conversion precision/domain, not the user-editable seed range.
  if(!(wrapped>=0&&wrapped<4294967296.0)||!__builtin_isfinite(phase*pi*.5)) { s->configError=1; return -2; }
  const unsigned seed32=(unsigned)wrapped;
  const double centre=soemdsp_maths::dsp_exp(centreDb*.1151292546497023);
  if(!__builtin_isfinite(centre)){s->configError=1;return -2;}
  s->settings={rate,spread,bass,tilt,smoothCents,phase,shimmerSpeed,shimmerDepth,quantize,centre,fold,evolveRate,evolveDepth,evolveTransition,seed32}; s->configError=0; return 0;
}
extern "C" double soemdsp_spectral_prism_sample(int h,double l,double r,double mix,double amplitude) { auto* s=get(h); return s?s->tick(l,r,mix,amplitude):0; }
// Overlap (frames per window): the hop is N / overlap. safety: only a power of two from 2 to 16 divides every window size and keeps the
// overlap-add valid; the definition's choices (1x, 2x, 4x, 8x, 16x) decide which are offered.
extern "C" int soemdsp_spectral_prism_set_overlap(int h,int overlap){
  auto* s=get(h);if(!s||!soemdsp::spectral::valid_overlap(overlap))return -1;
  s->desiredOverlap=overlap;return 0;
}
extern "C" int soemdsp_spectral_prism_overlap(int h){auto* s=get(h);return s?s->cores[s->current].overlap:0;}
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (fed frames on a spectral cable instead of audio); inA / chA feed its left channel, inB / chB its right.
extern "C" void soemdsp_spectral_prism_chain_out(int h,soemdsp::spectral::SpecBus* out){if(auto* s=get(h))s->out=out;}
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_prism_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_prism_chain_sample(int h,const soemdsp::spectral::SpecBus* inA,int chA,
  const soemdsp::spectral::SpecBus* inB,int chB,int f,double mix,double amplitude,int bypass){
  auto* s=get(h);if(!s||!inA||f<0||f>=soemdsp::spectral::kSpecMaxQuantum)return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA,chA&1,inB,chB&1,f,mix,amplitude,bypass!=0);
}
extern "C" double soemdsp_spectral_prism_right(int h) { auto* s=get(h); return s?s->right:0; }
extern "C" double soemdsp_spectral_prism_error(int h) { auto* s=get(h); return s?s->error:1; }
extern "C" int soemdsp_spectral_prism_fft_size(int h) { auto* s=get(h); return s?(s->started?s->cores[s->current].size:s->desired):0; }
extern "C" int soemdsp_spectral_prism_latency() { return 2048; }
extern "C" int soemdsp_spectral_prism_latency_for_handle(int h) { return soemdsp_spectral_prism_fft_size(h); }
extern "C" double soemdsp_spectral_prism_state_bytes() { return sizeof(State); }
extern "C" int soemdsp_spectral_prism_version() { return 2; }
extern "C" const char* soemdsp_spectral_prism_metadata_json() { return metadata; }
extern "C" int soemdsp_spectral_prism_metadata_json_size() { return sizeof(metadata)-1; }
extern "C" int soemdsp_spectral_prism_display_count(int h) { auto* s=get(h); return s&&s->started?s->cores[s->current].size/2+1:0; }
extern "C" unsigned soemdsp_spectral_prism_display_serial(int h) { auto* s=get(h); return s?s->serial:0; }
extern "C" double soemdsp_spectral_prism_display_position(int h) { auto* s=get(h); return s?s->cores[s->current].displayPosition:0; }
extern "C" double soemdsp_spectral_prism_display_evolution(int h) { auto* s=get(h); return s?s->cores[s->current].displayEvolution:0; }
extern "C" const float* soemdsp_spectral_prism_display_hz(int h) { auto* s=get(h); return s?s->cores[s->current].hz:nullptr; }
extern "C" const float* soemdsp_spectral_prism_display_pan(int h) { auto* s=get(h); return s?s->cores[s->current].pan:nullptr; }
extern "C" const float* soemdsp_spectral_prism_display_level(int h) { auto* s=get(h); return s?s->cores[s->current].level:nullptr; }
extern "C" const float* soemdsp_spectral_prism_display_field(int h) { auto* s=get(h); return s?s->cores[s->current].applied:nullptr; }
