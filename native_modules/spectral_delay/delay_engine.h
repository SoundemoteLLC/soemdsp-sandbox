#pragma once
#include <soemdsp/math/atan2.h>
#include <soemdsp/math/segment_curves.h>
#include <soemdsp/spectral/spec_chain.h>
#include <soemdsp/spectral/spec_dual.h>
#include <soemdsp/spectral/spec_stft.h>
#include <soemdsp/spectral/spec_fft.h>

namespace soemdsp_spectral_delay {
constexpr int maximum=16384, storage=1048576;
constexpr double pi=3.14159265358979323846;
using soemdsp::spectral::transform;
using soemdsp::spectral::valid_size;
struct Complex { float r,i; };
inline int frameCapacity(int size) { return storage/(size/2+1); }
// The history holds frameCapacity frames, one per hop (N / overlap).
inline double maxDelayMs(int size,int overlap,double rate) { return (frameCapacity(size)-2)*(size/overlap)*1000.0/rate; }
struct Settings { double base=120,spread=180,pivot=1000,curve=0,feedback=.35,rate=48000,tiltDb=0,crossfeed=0; };
struct Core {
  Complex history[2][storage];
  float input[2][maximum],ola[2][maximum],window[maximum];
  soemdsp::spectral::SharedRow<0, 0> re; soemdsp::spectral::SharedRow<1, 0> im; // the shared FFT scratch (spec_scratch.h): working frame, not state
  double delays[maximum/2+1],feedbackGains[maximum/2+1];
  int size,position,hop,cursor,written,samples;
  int overlap; // frames per window: hop = N / overlap (4x / 8x); set before reset
  bool fault;
  double right;
  soemdsp::spectral::ChainLink link; // published frames and chain membership
  void reset(int n) {
    size=n; position=hop=cursor=written=samples=0; right=0; fault=false;
    ++link.epoch;
    soemdsp::spectral::hann_window(window,n,maximum);
    for(int j=0;j<maximum;++j) input[0][j]=input[1][j]=ola[0][j]=ola[1][j]=0;
    for(int k=0;k<=maximum/2;++k) delays[k]=feedbackGains[k]=0;
    // A valid-frame count makes old spectral storage unreachable without a large callback-time clear.
  }
  Complex past(int channel,int bin,int age,Complex current) const {
    if(age==0) return current;
    if(age>written) return {0,0};
    const int frames=frameCapacity(size),count=size/2+1;
    return history[channel][((cursor-age+frames)%frames)*count+bin];
  }
  Complex read(int channel,int bin,double delay,Complex current) const {
    const int age=(int)delay; const double fraction=delay-age;
    const Complex a=past(channel,bin,age,current);
    if(fraction<1e-10) return a;
    const Complex b=past(channel,bin,age+1,current);
    const double powerA=(double)a.r*a.r+(double)a.i*a.i, powerB=(double)b.r*b.r+(double)b.i*b.i;
    const int q=bin%4; const double br=q==0?1:q==2?-1:0, bi=q==1?1:q==3?-1:0;
    double residual=0;
    if(powerA>1e-24 && powerB>1e-24) {
      const double r=(double)a.r*b.r+(double)a.i*b.i, i=(double)a.i*b.r-(double)a.r*b.i;
      residual=soemdsp::math::atan2_approx(i*br-r*bi,r*br+i*bi);
    }
    const double angle=bin*pi*.5+residual;
    double sn,cs; soemdsp_maths::dsp_sin_cos(residual,&sn,&cs);
    const double vr=br*cs-bi*sn, vi=br*sn+bi*cs;
    const double r=(1-fraction)*a.r+fraction*(b.r*vr-b.i*vi);
    const double i=(1-fraction)*a.i+fraction*(b.r*vi+b.i*vr);
    soemdsp_maths::dsp_sin_cos(-fraction*angle,&sn,&cs);
    return {(float)(r*cs-i*sn),(float)(r*sn+i*cs)};
  }
  bool frame(const Settings& s) {
    const int count=size/2+1,step=size/overlap,frames=frameCapacity(size);
    // Overlap-add gain for Hann analysis x Hann synthesis: the squared windows sum to 3 overlap / 8.
    const float olaGain=soemdsp::spectral::stft_ola_gain(overlap);
    const double nyquist=s.rate*.5;
    for(int k=0;k<count;++k) {
      const double hz=(double)k*s.rate/size;
      const double u=soemdsp::math::clamp01(hz==0 ? 0 : hz*(nyquist-s.pivot)/(hz*(nyquist-2*s.pivot)+nyquist*s.pivot));  // SAFETY: the frequency warp position is a 0..1 domain for the delay curve
      const double shape=soemdsp::math::segment_rational01(u,s.curve);
      const double amount=s.spread<0 ? 1-shape:shape;
      const double spread=s.spread<0 ? -s.spread:s.spread;
      delays[k]=(s.base+spread*amount)*.001*s.rate/step;
      const double tilt=s.tiltDb<0 ? -s.tiltDb:s.tiltDb;
      const double side=s.tiltDb<0 ? u:1-u;
      feedbackGains[k]=tilt==0 ? s.feedback:s.feedback*soemdsp_maths::dsp_exp(-.1151292546497023*tilt*side);
    }
    const int pubIndex=link.begin();
    for(int c=0;c<2;++c) {
      if(!link.take(c,re,im,count)) {
        soemdsp::spectral::stft_gather(re,im,input[c],window,position,size);
        transform(size,re,im,false);
      }
      link.keep(c,re,im,count);
      if(link.member && link.kernelOff) { // a bypassed chain member: the frames pass through
        link.finish(c,pubIndex,re,im,size);
        transform(size,re,im,true);
        soemdsp::spectral::stft_overlap_add(ola[c],re,window,olaGain,position,size);
        continue;
      }
      for(int k=0;k<count;++k) {
        const double delay=delays[k];
        const Complex old=read(c,k,delay>=1 ? delay:1,{0,0});
        // Feedback reads are always historical, so the opposite channel cannot see this frame's writes.
        const Complex other=s.crossfeed>0 && feedbackGains[k]!=0 ? read(1-c,k,delay>=1 ? delay:1,{0,0}):old;
        const double fr=old.r+s.crossfeed*(other.r-old.r),fi=old.i+s.crossfeed*(other.i-old.i);
        const Complex current={(float)(re[k]+feedbackGains[k]*fr),(float)(im[k]+feedbackGains[k]*fi)};
        if(!__builtin_isfinite(current.r) || !__builtin_isfinite(current.i)) return false;
        const Complex wet=delay>=1 ? old:read(c,k,delay,current);
        history[c][cursor*count+k]=current;
        re[k]=wet.r; im[k]=(k==0 || k==count-1) ? 0:wet.i;
        if(k>0 && k<count-1) { re[size-k]=re[k]; im[size-k]=-im[k]; }
      }
      link.finish(c,pubIndex,re,im,size);
      transform(size,re,im,true);
      soemdsp::spectral::stft_overlap_add(ola[c],re,window,olaGain,position,size);
    }
    if(link.member && link.kernelOff) return true;
    cursor=(cursor+1)%frames; if(written<frames-1) ++written;
    return true;
  }
  double tick(double l,double r,const Settings& s) {
    const double out=ola[0][position]; right=ola[1][position]; ola[0][position]=ola[1][position]=0;
    input[0][position]=(float)l; input[1][position]=(float)r;
    if(++hop==size/overlap) { hop=0; if(!frame(s)) { reset(size); fault=true; return 0; } }
    if(samples<1000000000) ++samples;
    position=(position+1)%size; return out;
  }
  // A chain member's sample: the same read / overlap-add timing as tick, with the frame (when the head analysed one this sample) from
  // the cable. The output is the resynthesis alone: the dry path is the head's, and Mix was applied to the frames.
  double chainTick(bool frameNow,const Settings& s) {
    const double out=ola[0][position]; right=ola[1][position]; ola[0][position]=ola[1][position]=0;
    if(frameNow && !frame(s)) { reset(size); fault=true; return 0; }
    if(samples<1000000000) ++samples;
    position=(position+1)%size; return out;
  }
};
struct State {
  Core cores[2]; Settings settings;
  float dry[2][maximum+1];
  int dryPosition,current,desired,warm,desiredOverlap;
  bool changing,chain;
  double fade,right,error;
  soemdsp::spectral::SpecBus* out; // where its published frames go (nullptr = nowhere)
  unsigned int slotEpoch[2]; int slotSize[2], slotOverlap[2];
  void reset() {
    for(auto& c:cores) { c.link.clear(); c.overlap=desiredOverlap; c.reset(desired); }
    chain=false;
    for(auto& c:dry) for(auto& v:c) v=0;
    dryPosition=current=warm=0; changing=false; fade=right=error=0;
  }
  void initialize() { soemdsp::spectral::fft_prepare(); settings=Settings{}; desired=4096; desiredOverlap=4; out=nullptr; for(auto& c:cores) c.link.epoch=0; reset(); } // the pool hands out raw memory
  double dryAt(int channel,int delay) const { return dry[channel][(dryPosition+maximum+1-delay)%(maximum+1)]; }
  double tick(double l,double r,double mix) {
    if(!__builtin_isfinite(l) || !__builtin_isfinite(r) || !__builtin_isfinite(mix)
      || !__builtin_isfinite((float)l) || !__builtin_isfinite((float)r)) { reset(); error=1; return 0; }
    if(chain) reset(); // leaving a chain starts this module's own analysis afresh
    if(!changing && (cores[current].size!=desired || cores[current].overlap!=desiredOverlap)) {
      cores[1-current].overlap=desiredOverlap; cores[1-current].reset(desired); changing=true; fade=0;
      const double spread=settings.spread<0 ? -settings.spread:settings.spread;
      warm=desired+(int)((settings.base+spread)*.001*settings.rate);
    }
    using namespace soemdsp::spectral;
    chain_publish_setup(cores[current].link,out,current,cores[current].size,cores[current].overlap,mix);
    const double a=cores[current].tick(l,r,settings);
    double b=0;
    double published=0; // the output's crossfade towards the other core, for the chain
    if(changing) {
      chain_publish_setup(cores[1-current].link,out,1-current,cores[1-current].size,cores[1-current].overlap,mix);
      b=cores[1-current].tick(l,r,settings);
      const double spread=settings.spread<0 ? -settings.spread:settings.spread;
      const int needed=cores[1-current].size+(int)((settings.base+spread)*.001*settings.rate)-cores[1-current].samples;
      warm=needed>0 ? needed:0;
    }
    if(cores[current].fault || (changing && cores[1-current].fault)) error=1;
    const double da=dryAt(0,cores[current].size),dar=dryAt(1,cores[current].size);
    const int followed=current;
    double y=da+mix*(a-da); right=dar+mix*(cores[current].right-dar);
    if(changing) {
      if(warm>0) --warm;
      else {
        const double db=dryAt(0,cores[1-current].size),dbr=dryAt(1,cores[1-current].size);
        const double next=db+mix*(b-db),nextr=dbr+mix*(cores[1-current].right-dbr),g=soemdsp::spectral::dual_gain(fade);
        y+=g*(next-y); right+=g*(nextr-right); published=g;
        fade+=soemdsp::spectral::dual_fade_step(settings.rate); if(fade>=1) {current=1-current;changing=false;}
      }
    }
    chain_publish_mix(out,followed,published,cores[current].size);
    dry[0][dryPosition]=(float)l; dry[1][dryPosition]=(float)r; dryPosition=(dryPosition+1)%(maximum+1);
    if(!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); error=1; return 0; }
    return y;
  }
  // Chain member, one sample f of the quantum (see soemdsp::spectral::chain_member_sample).
  double chainSample(const soemdsp::spectral::SpecBus& inA,int chA,const soemdsp::spectral::SpecBus* inB,int chB,int f,double mix,bool bypass) {
    using namespace soemdsp::spectral;
    if(!chain) { chain=true; changing=false; slotEpoch[0]=slotEpoch[1]=~0u; slotSize[0]=slotSize[1]=slotOverlap[0]=slotOverlap[1]=0; }
    if(!__builtin_isfinite(mix)) { reset(); error=1; return 0; }
    const double y=chain_member_sample(cores,slotEpoch,slotSize,slotOverlap,out,inA,chA,inB,chB,f,mix,bypass,right,
      [](Core& c,int n,int ov) { c.overlap=ov; c.reset(n); },
      [this](Core& c,bool frameNow) { return c.chainTick(frameNow,settings); });
    current=inA.a[f]&1;
    if(cores[0].fault || cores[1].fault) error=1;
    if(!__builtin_isfinite(y) || !__builtin_isfinite(right)) { reset(); error=1; return 0; }
    return y;
  }
};
}
