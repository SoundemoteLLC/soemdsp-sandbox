// soemdsp-native-module: spectral_warp
// soemdsp-native-label: Spectral Shift / Warp
// soemdsp-native-target: spectralWarp
// soemdsp-native-kind: effect
#include <soemdsp/spectral/spec_meta.h>
#include <soemdsp/math/atan2.h>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/utility/memory_pool.h>

namespace {
constexpr int maximum=16384,bins=maximum/2+1,capacity=64;
constexpr double pi=3.14159265358979323846,twoPi=2*pi;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;
double wrap(double phase){return phase-twoPi*__builtin_floor((phase+pi)/twoPi);}
double unit(double x){return x<0?0:x>1?1:x;}
struct Settings{double shift=0,warp=1,pivot=1000,rate=48000,pitch=0,ratio=1,stereo=0;};
double mapped(double hz,const Settings& s,int channel){
  const double warped=s.warp==1?hz:(hz>0?s.pivot*soemdsp_maths::dsp_exp(s.warp*soemdsp_maths::dsp_ln(hz/s.pivot)):0);
  return warped*s.ratio+s.shift+(channel?.5:-.5)*s.stereo;
}
struct Core{
  float input[2][maximum],ola[2][maximum],window[maximum];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; soemdsp::spectral::SharedRow<0, 1> outRe; soemdsp::spectral::SharedRow<1, 1> outIm; // the shared FFT scratch (spec_scratch.h): working frames, not state
  float prevRe[2][bins],prevIm[2][bins];
  double correction[2][bins],nextCorrection[bins],power[bins];
  int peaks[bins];
  int size,position,hop;bool first,fault;double right;
  int overlap; // frames per window: hop = N / overlap (4x / 8x); set before reset
  soemdsp::spectral::ChainLink link; // published frames and chain membership
  void reset(int n){
    size=n;position=hop=0;first=true;fault=false;right=0;++link.epoch;
    soemdsp::spectral::hann_window(window,n,maximum);
    for(int j=0;j<maximum;++j)for(int c=0;c<2;++c)input[c][j]=ola[c][j]=0;
    for(int c=0;c<2;++c)for(int k=0;k<bins;++k)prevRe[c][k]=prevIm[c][k]=correction[c][k]=0;
  }
  double peakFrequency(int c,int k,const Settings& s)const{
    const double hz=(double)k*s.rate/size;
    if(k==0||k==size/2||first)return hz;
    const double a=prevRe[c][k],b=prevIm[c][k];
    if(a*a+b*b<=1e-24)return hz;
    const double dr=re[k]*a+im[k]*b,di=im[k]*a-re[k]*b;
    // A bin's expected phase advance per hop is k / overlap turns: q counts it in eighths of a turn.
    static const double turnRe[8]={1,.70710678118654752,0,-.70710678118654752,-1,-.70710678118654752,0,.70710678118654752};
    static const double turnIm[8]={0,.70710678118654752,1,.70710678118654752,0,-.70710678118654752,-1,-.70710678118654752};
    double cr,ci;
    if(overlap<=8){const int q=(k%overlap)*(8/overlap);cr=turnRe[q];ci=turnIm[q];}
    else{double sn=0,cs=1;soemdsp_maths::dsp_sin_cos(twoPi*(k%overlap)/overlap,&sn,&cs);cr=cs;ci=sn;}
    const double residual=soemdsp::math::atan2_approx(di*cr-dr*ci,dr*cr+di*ci);
    return hz+residual*s.rate/(twoPi*(size/overlap));
  }
  bool frame(const Settings& s){
    const int count=size/2+1;const double df=s.rate/size;
    // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8.
    const double olaGain=8.0/(3*overlap);
    const int pubIndex=link.begin();
    for(int c=0;c<2;++c){
      if(link.member){
        // The cable's frame is the uncentred spectrum: centring the FFT at time zero is a sign flip of the odd bins.
        for(int j=0;j<size;++j)outRe[j]=outIm[j]=0;
        for(int k=0;k<count;++k){const float sg=k&1?-1.0f:1.0f;re[k]=sg*link.extRe[c][k];im[k]=sg*link.extIm[c][k];}
      }else{
      // Center the FFT at time zero so fractional region translation does not cancel adjacent bins.
      for(int j=0;j<size;++j){const int t=(j+size/2)%size;re[j]=input[c][(position+1+t)%size]*window[t];im[j]=0;outRe[j]=outIm[j]=0;}
      transform(size,re,im,false);
      }
      if(link.keepIn())for(int k=0;k<count;++k){const float sg=k&1?-1.0f:1.0f;link.anRe[c][k]=sg*re[k];link.anIm[c][k]=sg*im[k];}
      if(link.member&&link.kernelOff){for(int k=0;k<count;++k){outRe[k]=re[k];outIm[k]=im[k];}} // a bypassed chain member: the frames pass through
      else{
      int peakCount=0,biggest=0;
      for(int k=0;k<count;++k){
        power[k]=(double)re[k]*re[k]+(double)im[k]*im[k];if(!__builtin_isfinite(power[k]))return false;
        if(power[k]>power[biggest])biggest=k;
      }
      for(int k=0;k<count;++k)if(power[k]>0&&(k==0||power[k]>power[k-1])&&(k==count-1||power[k]>=power[k+1]))peaks[peakCount++]=k;
      if(!peakCount)peaks[peakCount++]=biggest;
      int left=0;
      for(int p=0;p<peakCount;++p){
        const int peak=peaks[p],right=p+1<peakCount?(peak+peaks[p+1])/2:count-1;
        const double hz=peakFrequency(c,peak,s),target=mapped(hz,s,c),delta=(target-hz)/df;
        const double phase=wrap(correction[c][peak]+(first?0:twoPi*(target-hz)*(size/overlap)/s.rate));
        double sn=0,cs=1;if(__builtin_isfinite(phase))soemdsp_maths::dsp_sin_cos(phase,&sn,&cs);
        const bool neutral=s.shift+(c?.5:-.5)*s.stereo==0&&s.warp==1&&s.ratio==1;
        const bool valid=neutral||(__builtin_isfinite(target)&&target>=0&&target<=s.rate*.5);
        for(int k=left;k<=right;++k){
          nextCorrection[k]=__builtin_isfinite(phase)?phase:0;
          const double dest=k+delta;
          if(!valid||dest<0||dest>count-1)continue;
          const int j=(int)dest;const double fraction=dest-j;
          const double ar=re[k]*cs-im[k]*sn,ai=re[k]*sn+im[k]*cs;
          // Preserve real-signal DC/Nyquist versus doubled interior-bin normalization.
          for(int tap=0;tap<2;++tap){
            const int out=j+tap;if(out>=count)continue;
            const double weight=tap?fraction:1-fraction;if(weight==0)continue;
            const bool srcEdge=k==0||k==count-1,dstEdge=out==0||out==count-1;
            const double scale=(srcEdge?1.0:2.0)/(dstEdge?1.0:2.0);
            outRe[out]+=(float)(weight*scale*ar);outIm[out]+=(float)(weight*scale*ai);
          }
        }
        left=right+1;
      }
      }
      if(link.keepIn()){
        // Publish in + Mix (processed - in) in the cable's (uncentred) phase; a member resynthesises that frame.
        for(int k=1;k<count;k+=2){outRe[k]=-outRe[k];outIm[k]=-outIm[k];}
        link.finish(c,pubIndex,outRe,outIm,size);
        for(int k=1;k<size;k+=2){outRe[k]=-outRe[k];outIm[k]=-outIm[k];}
      }
      for(int k=0;k<count;++k){
        prevRe[c][k]=re[k];prevIm[c][k]=im[k];correction[c][k]=nextCorrection[k];
        if(k==0||k==count-1)outIm[k]=0;
        else{outRe[size-k]=outRe[k];outIm[size-k]=-outIm[k];}
      }
      transform(size,outRe,outIm,true);
      for(int j=0;j<size;++j){
        const double y=outRe[(j+size/2)%size]*window[j]*olaGain;
        if(!__builtin_isfinite(y))return false;
        ola[c][(position+1+j)%size]+=(float)y;
      }
    }
    first=false;return true;
  }
  double tick(double l,double r,const Settings& s){
    fault=false;
    const double out=ola[0][position];right=ola[1][position];ola[0][position]=ola[1][position]=0;
    input[0][position]=(float)l;input[1][position]=(float)r;
    if(++hop==size/overlap){hop=0;if(!frame(s)){reset(size);fault=true;return 0;}}
    position=(position+1)%size;return out;
  }
  // A chain member's sample: the same read / overlap-add timing as tick, with the frame (when the head analysed one this sample) from
  // the cable. The output is the resynthesis alone: the dry path is the head's, and Mix was applied to the frames.
  double chainTick(bool frameNow,const Settings& s){
    fault=false;
    const double out=ola[0][position];right=ola[1][position];ola[0][position]=ola[1][position]=0;
    if(frameNow&&!frame(s)){reset(size);fault=true;return 0;}
    position=(position+1)%size;return out;
  }
};
struct State{
  Core cores[2];Settings settings;float dry[2][maximum+1];
  int desired,current,warm,dryPosition,configError,desiredOverlap;bool started,changing,chain;
  double fade,right,error;
  soemdsp::spectral::SpecBus* out; // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2];int slotSize[2],slotOverlap[2];
  void reset(){
    for(auto& c:cores){c.link.clear();c.overlap=desiredOverlap;c.reset(desired);}
    chain=false;
    for(auto& c:dry)for(auto& v:c)v=0;
    current=warm=dryPosition=0;started=changing=false;fade=right=error=0;
  }
  void initialize(){soemdsp::spectral::fft_prepare();settings=Settings{};desired=1024;desiredOverlap=4;configError=0;out=nullptr;for(auto& c:cores)c.link.epoch=0;reset();} // the pool hands out raw memory
  double dryAt(int c,int delay)const{return dry[c][(dryPosition+maximum+1-delay)%(maximum+1)];}
  double tick(double l,double r,double mix,double gainDb){
    const double values[]={l,r,mix,gainDb};
    for(double v:values)if(!__builtin_isfinite(v)){reset();error=1;return 0;}
    if(!__builtin_isfinite((float)l)||!__builtin_isfinite((float)r)){reset();error=1;return 0;}
    if(chain)reset(); // leaving a chain starts this module's own analysis afresh
    if(!started){cores[current].reset(desired);started=true;}
    if(!changing&&(cores[current].size!=desired||cores[current].overlap!=desiredOverlap)){
      cores[1-current].overlap=desiredOverlap;cores[1-current].reset(desired);warm=desired;fade=0;changing=true;}
    dry[0][dryPosition]=(float)l;dry[1][dryPosition]=(float)r;
    using namespace soemdsp::spectral;
    const int followed=current;double published=0; // the output's crossfade towards the other core, for the chain
    chain_publish_setup(cores[current].link,out,current,cores[current].size,cores[current].overlap,unit(mix));
    const double a=cores[current].tick(l,r,settings),ar=cores[current].right;
    double outL=dryAt(0,cores[current].size)+unit(mix)*(a-dryAt(0,cores[current].size));
    double outR=dryAt(1,cores[current].size)+unit(mix)*(ar-dryAt(1,cores[current].size));
    error=configError||cores[current].fault?1:0;
    if(changing){
      const auto& next=cores[1-current];
      chain_publish_setup(cores[1-current].link,out,1-current,cores[1-current].size,cores[1-current].overlap,unit(mix));
      const double b=cores[1-current].tick(l,r,settings);
      const double br=cores[1-current].right;
      if(next.fault)error=1;
      if(warm>0)--warm;
      else{
        const double g=soemdsp::spectral::dual_gain(fade),dl=dryAt(0,next.size),dr=dryAt(1,next.size);
        outL+=g*(dl+unit(mix)*(b-dl)-outL);outR+=g*(dr+unit(mix)*(br-dr)-outR);published=g;
        fade+=soemdsp::spectral::dual_fade_step(settings.rate);if(fade>=1){current=1-current;changing=false;}
      }
    }
    chain_publish_mix(out,followed,published,cores[current].size);
    dryPosition=(dryPosition+1)%(maximum+1);
    const double gain=soemdsp_maths::dsp_exp(gainDb*.1151292546497023);
    right=outR*gain;outL*=gain;
    if(!__builtin_isfinite(outL)||!__builtin_isfinite(right)){reset();error=1;return 0;}return outL;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample); Gain applies to the output as usual.
  double chainSample(const soemdsp::spectral::SpecBus& inA,int chA,const soemdsp::spectral::SpecBus* inB,int chB,int f,double mix,double gainDb,bool bypass){
    using namespace soemdsp::spectral;
    if(!chain){chain=true;changing=false;started=true;slotEpoch[0]=slotEpoch[1]=~0u;slotSize[0]=slotSize[1]=slotOverlap[0]=slotOverlap[1]=0;}
    if(!__builtin_isfinite(mix)||!__builtin_isfinite(gainDb)){reset();error=1;return 0;}
    double y=chain_member_sample(cores,slotEpoch,slotSize,slotOverlap,out,inA,chA,inB,chB,f,unit(mix),bypass,right,
      [](Core& c,int n,int ov){c.overlap=ov;c.reset(n);},
      [this](Core& c,bool frameNow){return c.chainTick(frameNow,settings);});
    current=inA.a[f]&1;
    error=configError||cores[0].fault||cores[1].fault?1:0;
    const double gain=soemdsp_maths::dsp_exp(gainDb*.1151292546497023);
    y*=gain;right*=gain;
    if(!__builtin_isfinite(y)||!__builtin_isfinite(right)){reset();error=1;return 0;}
    return y;
  }
};
State* pool[capacity]{};
State* get(int h){return h>0&&h<=capacity?pool[h-1]:nullptr;}
const char metadata[]=R"json({
  "module": "spectral_warp",
  "targetType": "spectralWarp",
  "label": "Spectral Shift / Warp",
  "kind": "effect",
  "inputs": [
    "In",
    "Left",
    "Right"
  ],
  "outputs": [
    "Mono",
    "Left",
    "Right",
    "Error"
  ],
  "parameters": [
    )json" SOEMDSP_SPEC_META_FFT_SIZE("1024") R"json("STFT window and dry/wet reference delay in samples. Hop is size / Overlap. Small is tighter; large separates nearby partials. Size edits warm a second engine then crossfade for 50 ms. Requests queue the latest size. Graph delay compensation (PDC) lines this delay up with parallel paths."
    },
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x tracks partial frequencies more finely and smears less at about double the CPU. It does not change the FFT Size latency. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."},
    {
      "key": "shiftHz",
      "label": "Shift",
      "defaultValue": "0",
      "min": "-2000",
      "mid": "0",
      "max": "2000",
      "step": "any",
      "unit": "Hz",
      "tooltip": "Add this many Hz after nonlinear warping. Positive shifts up; negative shifts down. This is additive frequency shifting, not a semitone pitch control. Frequencies leaving 0..Nyquist are rejected, not folded or wrapped."
    },
    {
      "key": "pitchSemitones",
      "label": "Pitch",
      "defaultValue": "0",
      "min": "-24",
      "mid": "0",
      "max": "24",
      "step": "any",
      "unit": "st",
      "tooltip": "Multiply warped partial frequencies by 2^(Pitch/12), before adding Shift. Warp one and Shift zero give musical transposition. Preserves local peak-region shape, not formant-corrected or transient-perfect pitch shifting. Continuous native smoothing; no fixed semitone range clamp."
    },
    {
      "key": "stereoShiftHz",
      "label": "Stereo",
      "defaultValue": "0",
      "min": "-1000",
      "mid": "0",
      "max": "1000",
      "step": "any",
      "unit": "Hz",
      "tooltip": "Total right-minus-left additive frequency-shift difference in Hz. Left gets -half, right +half, after Warp and Pitch, around the main Shift value. Zero preserves matched stereo processing. Negative reverses sides; out-of-band frequencies are rejected."
    },
    {
      "key": "warp",
      "label": "Warp",
      "defaultValue": "1",
      "min": ".25",
      "mid": "1",
      "max": "4",
      "step": "any",
      "tooltip": "Positive dimensionless exponent: warped = Pivot * (f_in / Pivot)^Warp. Pitch then multiplies it, followed by Shift and per-channel Stereo Shift. One gives linear frequency mapping. Above one spreads partials away from Pivot; below one crowds them. Peak regions retain local phase structure."
    },
    {
      "key": "pivotHz",
      "label": "Pivot",
      "kind": "frequency",
      "defaultValue": "1000",
      "min": "20",
      "mid": "1000",
      "max": "16000",
      "step": "any",
      "unit": "Hz",
      "nonlinearSlider": true,
      "tooltip": "Actual Hz held fixed by Warp before Shift is added. Must be above zero and below Nyquist. Warp one ignores Pivot. Partial frequencies are estimated from frame-to-frame phase; nearby unresolved partials can move together."
    },
    {
      "key": "mix",
      "label": "Mix",
      "defaultValue": "1",
      "min": "0",
      "mid": ".5",
      "max": "1",
      "step": "any",
      "tooltip": "Delayed dry to spectral wet, aligned at the active FFT Size. Partial wet/dry intentionally mixes original and transformed frequencies. FFT changes alter delay during the warmed crossfade."
    },
    {
      "key": "gainDb",
      "label": "Gain",
      "defaultValue": "0",
      "min": "-24",
      "mid": "0",
      "max": "24",
      "step": "any",
      "unit": "dB",
      "tooltip": "Explicit final gain in dB. No hidden amplitude normalization, limiter or clipping. Mapped spectral regions can overlap and add in level."
    }
  ]
})json";
}
extern "C" int soemdsp_spectral_warp_create(){for(int i=0;i<capacity;++i)if(!pool[i]){auto* s=static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));if(!s)return 0;s->initialize();pool[i]=s;return i+1;}return 0;}
extern "C" void soemdsp_spectral_warp_destroy(int h){if(auto* s=get(h)){soemdsp::memory_pool::release(s);pool[h-1]=nullptr;}}
extern "C" void soemdsp_spectral_warp_reset(int h){if(auto* s=get(h))s->reset();}
extern "C" int soemdsp_spectral_warp_configure(int h,int size,double shift,double warp,double pivot,double rate){
  auto* s=get(h);if(!s)return -1;
  const double v[]={shift,warp,pivot,rate};for(double x:v)if(!__builtin_isfinite(x)){s->configError|=1;return -2;}
  if(!valid_size(size)||warp<=0||rate<8000||rate>192000||pivot<=0||pivot>=rate*.5){s->configError|=1;return -2;}
  s->desired=size;if(s->settings.rate!=rate)s->reset();
  s->settings.shift=shift;s->settings.warp=warp;s->settings.pivot=pivot;s->settings.rate=rate;
  s->configError&=~1;return 0;
}
extern "C" int soemdsp_spectral_warp_set_pitch_stereo(int h,double semitones,double stereoHz){
  auto* s=get(h);if(!s)return -1;
  if(!__builtin_isfinite(semitones)||!__builtin_isfinite(stereoHz)){s->configError|=2;return -2;}
  const double ratio=semitones==s->settings.pitch?s->settings.ratio:soemdsp_maths::dsp_exp(semitones*.0577622650466621);
  if(!__builtin_isfinite(ratio)||ratio<=0){s->configError|=2;return -2;}
  s->settings.pitch=semitones;s->settings.ratio=ratio;s->settings.stereo=stereoHz;
  s->configError&=~2;return 0;
}
extern "C" double soemdsp_spectral_warp_sample(int h,double l,double r,double mix,double gainDb){auto* s=get(h);return s?s->tick(l,r,mix,gainDb):0;}
// Overlap (frames per window): the hop is N / overlap. safety: only a power of two from 2 to 16 divides every window size and keeps the
// overlap-add valid; the definition's choices (1x, 2x, 4x, 8x, 16x) decide which are offered.
extern "C" int soemdsp_spectral_warp_set_overlap(int h,int overlap){
  auto* s=get(h);if(!s||!soemdsp::spectral::valid_overlap(overlap))return -1;
  s->desiredOverlap=overlap;return 0;
}
extern "C" int soemdsp_spectral_warp_overlap(int h){auto* s=get(h);return s?s->cores[s->current].overlap:0;}
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (fed frames on a spectral cable instead of audio); inA / chA feed its left channel, inB / chB its right.
extern "C" void soemdsp_spectral_warp_chain_out(int h,soemdsp::spectral::SpecBus* out){if(auto* s=get(h))s->out=out;}
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_warp_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_warp_chain_sample(int h,const soemdsp::spectral::SpecBus* inA,int chA,
  const soemdsp::spectral::SpecBus* inB,int chB,int f,double mix,double gainDb,int bypass){
  auto* s=get(h);if(!s||!inA||f<0||f>=soemdsp::spectral::kSpecMaxQuantum)return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA,chA&1,inB,chB&1,f,mix,gainDb,bypass!=0);
}
extern "C" double soemdsp_spectral_warp_right(int h){auto* s=get(h);return s?s->right:0;}
extern "C" double soemdsp_spectral_warp_error(int h){auto* s=get(h);return s?s->error:1;}
extern "C" int soemdsp_spectral_warp_fft_size(int h){auto* s=get(h);return s?(s->started?s->cores[s->current].size:s->desired):0;}
// The input ghost of a chain member: the spectrum that came in on the cable (spec_chain.h); 0 when not a member.
extern "C" float* soemdsp_spectral_warp_display_in(int h, int displaySize, int points) { auto* s = get(h); return s ? soemdsp::spectral::chain_in_display_db(s->cores[s->current].link, s->cores[s->current].size, displaySize, points) : nullptr; }
extern "C" int soemdsp_spectral_warp_latency(){return 1024;}
extern "C" int soemdsp_spectral_warp_latency_for_handle(int h){return soemdsp_spectral_warp_fft_size(h);}
extern "C" double soemdsp_spectral_warp_state_bytes(){return sizeof(State);}
extern "C" int soemdsp_spectral_warp_version(){return 2;}
extern "C" const char* soemdsp_spectral_warp_metadata_json(){return metadata;}
extern "C" int soemdsp_spectral_warp_metadata_json_size(){return sizeof(metadata)-1;}
