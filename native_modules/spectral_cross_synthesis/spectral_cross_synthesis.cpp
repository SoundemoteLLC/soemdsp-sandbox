// soemdsp-native-module: spectral_cross_synthesis
// soemdsp-native-label: Spectral Cross-Synthesis
// soemdsp-native-target: spectralCrossSynthesis
// soemdsp-native-kind: effect
#include <soemdsp/spectral/spec_meta.h>
#include <soemdsp/math/exp_log.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>
#include <soemdsp/utility/memory_pool.h>

namespace {
constexpr int size=16384, bins=size/2+1, capacity=64;
using soemdsp::spectral::transform;
double unit(double x){return x<0?0:x>1?1:x;}
struct Core {
  float input[4][size], ola[2][size], window[size];
  soemdsp::spectral::SharedRows<0> re; soemdsp::spectral::SharedRows<1> im; // the shared FFT scratch (spec_scratch.h): working frames, not state
  double envelope[2][2][bins], prefix[2][bins+1];
  int position,hop,windowSize;
  double right,error,lastRate;
  int overlap; // frames per window: hop = N / overlap (4x / 8x); set before reset
  soemdsp::spectral::ChainLink link; // published Synth frames and chain membership (Synth frames from the cable)
  void reset(int length) {
    windowSize=length;++link.epoch;
    soemdsp::spectral::hann_window(window,length,size);
    for(int i=0;i<size;++i) {
      for(auto& channel:input)channel[i]=0;
      for(auto& channel:ola)channel[i]=0;
    }
    for(auto& channel:envelope)for(auto& donor:channel)for(auto& v:donor)v=0;
    position=hop=0;right=error=lastRate=0;
  }
  double average(int donor,int bin,int radius) const {
    const int bins=windowSize/2+1;
    const int lo=bin>radius?bin-radius:0,hi=bin+radius<bins?bin+radius:bins-1;
    return (prefix[donor][hi+1]-prefix[donor][lo])/(hi-lo+1);
  }
  double envelopeAt(int donor,double index,int radius,double fraction) const {
    const int last=windowSize/2;
    if(index<0||index>last)return 0;
    const int a=(int)index,b=a<last?a+1:a;
    const double t=index-a;
    const double x=average(donor,a,radius)*(1-fraction)+average(donor,a,radius+1)*fraction;
    const double y=average(donor,b,radius)*(1-fraction)+average(donor,b,radius+1)*fraction;
    return x+(y-x)*t;
  }
  bool frame(double amount,double width,double attack,double release,double shift,double rate) {
    const int size=windowSize,bins=size/2+1,hopSize=size/overlap;
    // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8.
    const float olaGain=soemdsp::spectral::stft_ola_gain(overlap);
    const int pubIndex=link.begin();
    const double shiftRatio=soemdsp_maths::dsp_exp(shift*.0577622650466621);
    if(!__builtin_isfinite(shiftRatio)||shiftRatio<=0)return false;
    const double ap=attack>0?soemdsp_maths::dsp_exp(-hopSize/(rate*.001*attack)):0;
    const double rp=release>0?soemdsp_maths::dsp_exp(-hopSize/(rate*.001*release)):0;
    double radius=width*.5*size/rate;if(radius>bins-1)radius=bins-1;
    const int r=(int)radius;const double frac=radius-r;
    for(int c=0;c<2;++c) {
      for(int donor=0;donor<2;++donor) {
        if(!(donor==1&&link.take(c,re[1],im[1],bins))){ // a chain member's Synth frame comes from the cable
          soemdsp::spectral::stft_gather(re[donor],im[donor],input[2*donor+c],window,position,size);
          transform(size,re[donor],im[donor],false);
        }
        if(donor==1)link.keep(c,re[1],im[1],bins);
        prefix[donor][0]=0;
        for(int k=0;k<bins;++k) {
          const double a=re[donor][k],b=im[donor][k],p=a*a+b*b;
          if(!__builtin_isfinite(p))return false;
          double& v=envelope[c][donor][k];const double pole=p>v?ap:rp;
          v=p+pole*(v-p);prefix[donor][k+1]=prefix[donor][k]+v;
        }
      }
      for(int k=0;k<bins;++k) {
        double e[2];
        e[0]=envelopeAt(0,k/shiftRatio,r,frac);
        e[1]=envelopeAt(1,k,r,frac);
        // Only normalize an existing Synth component: never invent phase from silence.
        const double ratio=e[1]>1e-24?__builtin_sqrt((e[0]>0?e[0]:0)/e[1]):0;
        const double gain=1+unit(amount)*(ratio-1);
        re[1][k]*=gain;im[1][k]*=gain;
        if(k==0||k==bins-1)im[1][k]=0;
        else {re[1][size-k]=re[1][k];im[1][size-k]=-im[1][k];}
      }
      link.finish(c,pubIndex,re[1],im[1],size);
      transform(size,re[1],im[1],true);
      for(int i=0;i<size;++i) {
        if(!__builtin_isfinite(re[1][i]))return false;
        ola[c][(position+1+i)%size]+=re[1][i]*window[i]*olaGain;
      }
    }
    return true;
  }
  double tick(double vl,double vr,double sl,double sr,double amount,double width,double attack,double release,double mix,double gainDb,double shift,double rate) {
    const int size=windowSize,hopSize=size/overlap;
    const double values[]={vl,vr,sl,sr,amount,width,attack,release,mix,gainDb,shift,rate};
    for(double v:values)if(!__builtin_isfinite(v)){reset(windowSize);error=1;return 0;}
    if(width<0||attack<0||release<0||rate<8000||rate>192000){right=0;error=1;return 0;}
    if(lastRate&&lastRate!=rate)reset(windowSize);lastRate=rate;error=0;
    const double dryL=input[2][position],dryR=input[3][position],wetL=ola[0][position],wetR=ola[1][position];
    ola[0][position]=ola[1][position]=0;
    const double v[4]={vl,vr,sl,sr};for(int c=0;c<4;++c)input[c][position]=(float)v[c];
    if(++hop==hopSize){hop=0;if(!frame(amount,width,attack,release,shift,rate)){reset(windowSize);error=1;return 0;}}
    position=(position+1)%size;
    const double gain=soemdsp_maths::dsp_exp(gainDb*.1151292546497023);
    const double out=gain*(dryL+unit(mix)*(wetL-dryL));right=gain*(dryR+unit(mix)*(wetR-dryR));
    if(!__builtin_isfinite(out)||!__builtin_isfinite(right)){reset(windowSize);error=1;return 0;}return out;
  }
  // A chain member's sample: Voice is audio as usual, the Synth frame (when the head analysed one this sample) comes from the cable,
  // with the same read / overlap-add timing as tick. The output is the resynthesis alone (the dry Synth path is the head's, and Mix was
  // applied to the frames); Output Gain is applied by the caller.
  double chainTick(bool frameNow,double vl,double vr,double amount,double width,double attack,double release,double shift,double rate) {
    const int size=windowSize;
    if(width<0||attack<0||release<0||rate<8000||rate>192000){right=0;error=1;return 0;}
    if(lastRate&&lastRate!=rate)reset(windowSize);lastRate=rate;error=0;
    const double wetL=ola[0][position];right=ola[1][position];
    ola[0][position]=ola[1][position]=0;
    input[0][position]=(float)vl;input[1][position]=(float)vr;input[2][position]=input[3][position]=0;
    if(frameNow&&!frame(amount,width,attack,release,shift,rate)){reset(windowSize);error=1;return 0;}
    position=(position+1)%size;
    return wetL;
  }
};
struct State {
  Core cores[2];
  int current,desired,warm,configError,desiredOverlap;
  double fade,right,error,lastRate,shift;
  bool changing,started,chain;
  soemdsp::spectral::SpecBus* out; // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2];int slotSize[2],slotOverlap[2];
  void reset() {
    for(auto& core:cores){core.link.clear();core.overlap=desiredOverlap;core.reset(desired);}
    chain=false;
    current=warm=0;fade=right=error=lastRate=0;changing=started=false;
  }
  void initialize(){desired=2048;desiredOverlap=4;shift=0;configError=0;out=nullptr;for(auto& core:cores)core.link.epoch=0;reset();} // the pool hands out raw memory
  void beginChange() {
    const auto& from=cores[current];auto& to=cores[1-current];to.overlap=desiredOverlap;to.reset(desired);
    const double scale=(double)to.windowSize/from.windowSize;
    // Envelope power is in unnormalized FFT units: preserve the estimate in Hz.
    for(int c=0;c<2;++c)for(int donor=0;donor<2;++donor)for(int k=0;k<=to.windowSize/2;++k) {
      const double index=k/scale;const int a=(int)index,b=a<from.windowSize/2?a+1:a;
      to.envelope[c][donor][k]=(from.envelope[c][donor][a]+(index-a)*(from.envelope[c][donor][b]-from.envelope[c][donor][a]))*scale*scale;
    }
    warm=to.windowSize;fade=0;changing=true;
  }
  double tick(double vl,double vr,double sl,double sr,double amount,double width,double attack,double release,double mix,double gainDb,double rate) {
    const double values[]={vl,vr,sl,sr,amount,width,attack,release,mix,gainDb,rate};
    for(double v:values)if(!__builtin_isfinite(v)){reset();error=1;return 0;}
    if(lastRate&&lastRate!=rate)reset();lastRate=rate;
    if(chain)reset(); // leaving a chain starts this module's own analysis afresh
    if(!started){cores[current].reset(desired);started=true;}
    if(!changing&&(cores[current].windowSize!=desired||cores[current].overlap!=desiredOverlap))beginChange();
    using namespace soemdsp::spectral;
    const int followed=current;
    chain_publish_setup(cores[current].link,out,current,cores[current].windowSize,cores[current].overlap,unit(mix));
    const double a=cores[current].tick(vl,vr,sl,sr,amount,width,attack,release,mix,gainDb,shift,rate);
    right=cores[current].right;error=configError||cores[current].error?1:0;
    if(!changing){chain_publish_mix(out,followed,0,cores[followed].windowSize);return a;}
    chain_publish_setup(cores[1-current].link,out,1-current,cores[1-current].windowSize,cores[1-current].overlap,unit(mix));
    const double b=cores[1-current].tick(vl,vr,sl,sr,amount,width,attack,release,mix,gainDb,shift,rate);
    if(cores[1-current].error)error=1;
    if(warm>0){--warm;chain_publish_mix(out,followed,0,cores[followed].windowSize);return a;}
    const double g=soemdsp::spectral::dual_gain(fade),out=a+g*(b-a);
    right+=g*(cores[1-current].right-right);
    chain_publish_mix(this->out,followed,g,cores[followed].windowSize);
    fade+=soemdsp::spectral::dual_fade_step(rate);
    if(fade>=1){current=1-current;changing=false;}
    return out;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample): Synth frames from the cable, Voice audio.
  double chainSample(const soemdsp::spectral::SpecBus& inA,int chA,const soemdsp::spectral::SpecBus* inB,int chB,int f,double vl,double vr,
                     double amount,double width,double attack,double release,double mix,double gainDb,double rate,bool bypass) {
    using namespace soemdsp::spectral;
    const double values[]={vl,vr,amount,width,attack,release,mix,gainDb,rate};
    for(double v:values)if(!__builtin_isfinite(v)){reset();error=1;return 0;}
    if(!chain){chain=true;changing=false;started=true;slotEpoch[0]=slotEpoch[1]=~0u;slotSize[0]=slotSize[1]=slotOverlap[0]=slotOverlap[1]=0;}
    double y=chain_member_sample(cores,slotEpoch,slotSize,slotOverlap,out,inA,chA,inB,chB,f,unit(mix),bypass,right,
      [](Core& c,int n,int ov){c.overlap=ov;c.reset(n);},
      [&](Core& c,bool frameNow){return c.chainTick(frameNow,vl,vr,amount,width,attack,release,shift,rate);});
    current=inA.a[f]&1;
    error=configError||cores[0].error||cores[1].error?1:0;
    const double gain=soemdsp_maths::dsp_exp(gainDb*.1151292546497023);
    y*=gain;right*=gain;
    if(!__builtin_isfinite(y)||!__builtin_isfinite(right)){reset();error=1;return 0;}
    return y;
  }
};
State* pool[capacity]{};
State* get(int h){return h>0&&h<=capacity?pool[h-1]:nullptr;}
const char metadata[]=R"json({
  "module": "spectral_cross_synthesis",
  "targetType": "spectralCrossSynthesis",
  "label": "Spectral Cross-Synthesis",
  "kind": "effect",
  "inputs": [
    "Voice L",
    "Voice R",
    "Synth L",
    "Synth R"
  ],
  "outputs": [
    "Mono",
    "Left",
    "Right",
    "Error"
  ],
  "parameters": [
    )json" SOEMDSP_SPEC_META_FFT_SIZE("2048") R"json("FFT analysis window and reference delay in samples. Smaller is tighter; larger resolves finer frequency detail and costs more memory/peak CPU. Hop is size / Overlap. At 48 kHz: 512 = 10.67 ms, 2048 = 42.67 ms, 16384 = 341.33 ms. Changes warm and crossfade over 50 ms; rapid edits queue the latest size. Graph delay compensation (PDC) lines this delay up with parallel paths."
    },
    )json" SOEMDSP_SPEC_META_OVERLAP("4") R"json("Analysis frames per window. 8x follows the Voice envelope more smoothly at about double the CPU. It does not change the FFT Size latency. Edits warm and crossfade. Match the spectral module feeding this one (FFT Size and Overlap) to continue its chain with no added delay; other settings start a new chain."},
    {
      "key": "amount",
      "label": "Transfer",
      "defaultValue": "1",
      "min": "0",
      "mid": ".5",
      "max": "1",
      "step": "any",
      "tooltip": "Spectral-envelope transfer amount. Zero reconstructs Synth; one replaces its broad power envelope with Voice's while retaining Synth fine structure and phase. Not an audio crossfade. Silent Synth stays silent."
    },
    {
      "key": "widthHz",
      "label": "Envelope Width",
      "defaultValue": "300",
      "min": "0",
      "mid": "300",
      "max": "4000",
      "step": "any",
      "unit": "Hz",
      "tooltip": "Full width in Hz of the power-envelope averaging neighborhood. Zero transfers individual-bin magnitudes; wider neighborhoods preserve more Synth harmonic fine structure. Fractional bin widths interpolate continuously. FFT Size sets analysis resolution."
    },
    {
      "key": "formantShift",
      "label": "Formant Shift",
      "defaultValue": "0",
      "min": "-24",
      "mid": "0",
      "max": "24",
      "step": "any",
      "unit": "st",
      "tooltip": "Shift Voice's spectral envelope in semitones. Positive moves formants up; negative moves them down. Synth harmonic frequencies and phases are unchanged. Out-of-band envelope regions become zero, never wrap. Width is measured before shifting."
    },
    {
      "key": "attackMs",
      "label": "Attack",
      "defaultValue": "5",
      "min": "0",
      "mid": "10",
      "max": "1000",
      "step": "any",
      "unit": "ms",
      "tooltip": "Rising spectral power-envelope time constant in milliseconds. Updated each hop (FFT Size / Overlap). Zero is immediate at frame rate. Both Voice and Synth use this setting."
    },
    {
      "key": "releaseMs",
      "label": "Release",
      "defaultValue": "50",
      "min": "0",
      "mid": "50",
      "max": "2000",
      "step": "any",
      "unit": "ms",
      "tooltip": "Falling spectral power-envelope time constant in milliseconds. Higher values retain the Voice envelope longer, but do not freeze Synth phase or create sound without Synth input."
    },
    {
      "key": "mix",
      "label": "Mix",
      "defaultValue": "1",
      "min": "0",
      "mid": ".5",
      "max": "1",
      "step": "any",
      "tooltip": "Delayed dry Synth to cross-synthesized output, aligned to the active FFT Size. FFT-size edits warm a second engine then crossfade, intentionally changing delay. Voice is not directly mixed into output."
    },
    {
      "key": "gainDb",
      "label": "Output Gain",
      "defaultValue": "0",
      "min": "-24",
      "mid": "0",
      "max": "24",
      "step": "any",
      "unit": "dB",
      "tooltip": "Explicit final output gain in dB. No automatic loudness matching, hidden limiter or clipping. Envelope replacement can increase individual spectral components."
    },
    {
      "key": "whitening",
      "label": "Whitening (WIP)",
      "defaultValue": "0",
      "min": "0",
      "mid": ".5",
      "max": "1",
      "step": "any",
      "hidden": true,
      "modulation": false,
      "parameterOutput": false,
      "tooltip": "Under construction. Reserved for independent removal of Synth's original spectral envelope. Currently inactive: changing this value does nothing."
    },
    {
      "key": "transientBlend",
      "label": "Transient Blend (WIP)",
      "defaultValue": "0",
      "min": "0",
      "mid": ".5",
      "max": "1",
      "step": "any",
      "hidden": true,
      "modulation": false,
      "parameterOutput": false,
      "tooltip": "Under construction. Reserved for retaining Synth attacks alongside the transferred envelope. Currently inactive: changing this value does nothing."
    }
  ]
})json";
}
extern "C" int soemdsp_spectral_cross_synthesis_create(){for(int i=0;i<capacity;++i)if(!pool[i]){auto* s=static_cast<State*>(soemdsp::memory_pool::alloc(sizeof(State)));if(!s)return 0;soemdsp::spectral::fft_prepare();s->initialize();pool[i]=s;return i+1;}return 0;}
extern "C" void soemdsp_spectral_cross_synthesis_destroy(int h){if(auto* s=get(h)){soemdsp::memory_pool::release(s);pool[h-1]=nullptr;}}
extern "C" void soemdsp_spectral_cross_synthesis_reset(int h){if(auto* s=get(h))s->reset();}
extern "C" double soemdsp_spectral_cross_synthesis_sample(int h,double vl,double vr,double sl,double sr,double amount,double width,double attack,double release,double mix,double gainDb,double rate){auto* s=get(h);return s?s->tick(vl,vr,sl,sr,amount,width,attack,release,mix,gainDb,rate):0;}
// Overlap (frames per window): the hop is N / overlap. safety: only a power of two from 2 to 16 divides every window size and keeps the
// overlap-add valid; the definition's choices (1x, 2x, 4x, 8x, 16x) decide which are offered.
extern "C" int soemdsp_spectral_cross_synthesis_set_overlap(int h,int overlap){
  auto* s=get(h);if(!s||!soemdsp::spectral::valid_overlap(overlap))return -1;
  s->desiredOverlap=overlap;return 0;
}
extern "C" int soemdsp_spectral_cross_synthesis_overlap(int h){auto* s=get(h);return s?s->cores[s->current].overlap:0;}
// Spectral cable. chain_out: where this module publishes its frames (frame cable wired), nullptr = nowhere. chain_sample: one sample
// as a chain member (Synth frames on a spectral cable, Voice audio); inA / chA feed its left Synth channel, inB / chB its right.
extern "C" void soemdsp_spectral_cross_synthesis_chain_out(int h,soemdsp::spectral::SpecBus* out){if(auto* s=get(h))s->out=out;}
// The cores' analysis buffers while the module is in a chain (block: kSpecChainCores * kSpecAnFloats floats; nullptr = none), from the engine's chain plan.
extern "C" void soemdsp_spectral_cross_synthesis_chain_buffers(int h, float* block) { if (auto* s = get(h)) soemdsp::spectral::chain_attach(s->cores, block); }
extern "C" double soemdsp_spectral_cross_synthesis_chain_sample(int h,const soemdsp::spectral::SpecBus* inA,int chA,
  const soemdsp::spectral::SpecBus* inB,int chB,int f,double vl,double vr,double amount,double width,double attack,double release,
  double mix,double gainDb,double rate,int bypass){
  auto* s=get(h);if(!s||!inA||f<0||f>=soemdsp::spectral::kSpecMaxQuantum)return 0; // safety: a sample outside the quantum has no frame slot
  return s->chainSample(*inA,chA&1,inB,chB&1,f,vl,vr,amount,width,attack,release,mix,gainDb,rate,bypass!=0);
}
extern "C" double soemdsp_spectral_cross_synthesis_right(int h){auto* s=get(h);return s?s->right:0;}
extern "C" double soemdsp_spectral_cross_synthesis_error(int h){auto* s=get(h);return s?s->error:1;}
extern "C" int soemdsp_spectral_cross_synthesis_latency(){return 2048;}
extern "C" int soemdsp_spectral_cross_synthesis_set_fft_size(int h,int length) {
  auto* s=get(h);if(!s)return -1;
  if(!soemdsp::spectral::valid_size(length)){s->configError|=1;return -2;}
  s->desired=length;s->configError&=~1;return 0;
}
extern "C" int soemdsp_spectral_cross_synthesis_set_formant_shift(int h,double semitones) {
  auto* s=get(h);if(!s)return -1;
  if(!__builtin_isfinite(semitones)){s->configError|=2;return -2;}
  s->shift=semitones;s->configError&=~2;return 0;
}
extern "C" int soemdsp_spectral_cross_synthesis_fft_size(int h){auto* s=get(h);return s?(s->started?s->cores[s->current].windowSize:s->desired):0;}
// The input ghost of a chain member: the spectrum that came in on the cable (spec_chain.h); 0 when not a member.
extern "C" float* soemdsp_spectral_cross_synthesis_display_in(int h, int displaySize, int points) { auto* s = get(h); return s ? soemdsp::spectral::chain_in_display_db(s->cores[s->current].link, s->cores[s->current].windowSize, displaySize, points) : nullptr; }
extern "C" int soemdsp_spectral_cross_synthesis_latency_for_handle(int h){return soemdsp_spectral_cross_synthesis_fft_size(h);}
extern "C" int soemdsp_spectral_cross_synthesis_version(){return 3;}
extern "C" const char* soemdsp_spectral_cross_synthesis_metadata_json(){return metadata;}
extern "C" int soemdsp_spectral_cross_synthesis_metadata_json_size(){return sizeof(metadata)-1;}
