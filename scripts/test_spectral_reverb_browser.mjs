// Spectral Reverb in the real page: spawn, native audio, UI parameters reach the engine (decay / damping per bin, Hold, Pre-Delay,
// FFT Size handoff), no page errors; desktop and phone screenshots of the face. Needs a sandbox server: SANDBOX_URL.
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
let chromium;
try {({chromium}=await import('playwright'));}
catch {({chromium}=createRequire(new URL('../../soemdsp-sandbox/package.json',import.meta.url))('playwright'));}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')console.log(m.text());});
  await page.route('**/*',r=>r.request().method()==='GET'?r.continue():r.abort());
  await page.route(/node-live-audio-worklet-native-graph\.js/,async route=> {
    const response=await route.fetch();
    const probe=`
const originalReverbQuantum=NodeLiveAudioProcessor.prototype.processNativeGraphQuantum;
NodeLiveAudioProcessor.prototype.processNativeGraphQuantum=function(...args) {
 const result=originalReverbQuantum.apply(this,args);
 if(this.nativeGraph&&this.nativeGraphHandle&&this.nodes)for(const [id,n]of this.nodes) {
  if(n.type!=='spectralReverb')continue;
  const g=this.nativeGraph,h=g.soemdsp_graph_node_native_handle(this.nativeGraphHandle,this.fnv1aHash32(String(id)));
  const size=g.soemdsp_spectral_reverb_fft_size(h),busy=g.soemdsp_spectral_reverb_busy(h),error=g.soemdsp_spectral_reverb_error(h);
  const low=g.soemdsp_spectral_reverb_bin_decay_seconds(h,Math.round(500*size/sampleRate)),high=g.soemdsp_spectral_reverb_bin_decay_seconds(h,Math.round(10000*size/sampleRate));
  const pre=g.soemdsp_spectral_reverb_pre_delay_ms(h),motion=g.soemdsp_spectral_reverb_motion_hz(h),latency=g.soemdsp_graph_latency_samples?g.soemdsp_graph_latency_samples(this.nativeGraphHandle):-1;
  this.testReverbFrames=(this.testReverbFrames||0)+1;
  if(this.testReverbFrames%32===0)this.port.postMessage({type:'test-reverb',size,busy,error,low,high,pre,motion,latency});
 }
 return result;
};`;
    await route.fulfill({response,body:await response.text()+probe});
  });
  await page.goto((process.env.SANDBOX_URL||'http://127.0.0.1:9447/')+'?mode=circuitbuilder',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof showNodeGraphModule==='function'&&document.body.dataset.nodeBootFinished==='interface-ready',null,{timeout:60000});
  await page.waitForTimeout(500);
  const ids=await page.evaluate(()=> {
    const o={record:false,autosaveWorkingPatch:false,skipLivePlan:true};
    const source=showNodeGraphModule('polyBlep',{x:20,y:40},o),reverb=showNodeGraphModule('spectralReverb',{x:300,y:40},o);
    if(!source||!reverb)throw Error('Spectral Reverb must be spawnable');
    const patch=cloneNodeGraphPatch(nodeGraphMvp.patch);
    patch.nodes=patch.nodes.filter(n=>[source,reverb].includes(n.id)||n.type==='output');
    patch.nodes.find(n=>n.id===source).params={waveform:1,frequency:187.5,amplitude:.05};
    const output=patch.nodes.find(n=>n.type==='output');
    patch.connections=[{sourceNode:source,sourcePort:'Wave',destinationNode:reverb,destinationPort:'In'},
      {sourceNode:reverb,sourcePort:'Left',destinationNode:output.id,destinationPort:'Left'},
      {sourceNode:reverb,sourcePort:'Right',destinationNode:output.id,destinationPort:'Right'}];
    patch.modulations=[];commitNodeGraphPatch(patch,{status:'Spectral reverb test'});
    const plan=nodeGraphBuildLivePlan();if(plan.issues?.length)throw Error(JSON.stringify(plan.issues));return {source,reverb};
  });
  await page.evaluate(()=>setNodeGraphLiveOutputEnabled(true));
  await page.waitForFunction(()=>nodeGraphMvp.live.node,null,{timeout:30000});
  await page.evaluate(()=>{nodeGraphMvp.live.node.port.addEventListener('message',e=>{if(e.data?.type==='test-reverb')window.testReverb=e.data;});nodeGraphMvp.live.node.port.start();});
  await page.waitForFunction(()=>window.testReverb?.size===2048&&!window.testReverb.busy&&nodeGraphMvp.live.outputLevelSmooth>1e-5,null,{timeout:30000});
  const first=await page.evaluate(()=>window.testReverb);
  assert.ok(Math.abs(first.low-3.91)<.05&&Math.abs(first.high-1.74)<.05,'defaults reach the engine: '+JSON.stringify(first));
  assert.equal(first.latency,2048);
  assert.equal(first.motion,20,'Motion defaults to 20 Hz: a warble that is the same for tones and noise');
  const set=(key,value)=>page.evaluate(({id,key,value})=>updateNodeSliderCurrentValue(nodeGraphSliderForParameter(id,key),String(value)),{id:ids.reverb,key,value});
  await set('decaySeconds',10); await set('damping',0);
  await page.waitForFunction(()=>Math.abs(window.testReverb?.low-10)<.01&&Math.abs(window.testReverb?.high-10)<.01,null,{timeout:15000});
  await set('preDelayMs',100);
  await page.waitForFunction(()=>Math.abs(window.testReverb?.pre-100)<6.5,null,{timeout:15000}); // whole hops: within half a hop
  await set('motionHz',30);
  await page.waitForFunction(()=>window.testReverb?.motion===30,null,{timeout:15000});
  await set('hold',1);
  await page.waitForFunction(()=>window.testReverb?.low===-1,null,{timeout:15000});
  await set('hold',0);
  await set('fftSize',4096);
  await page.waitForFunction(()=>window.testReverb?.size===4096&&!window.testReverb.busy&&window.testReverb.latency===4096,null,{timeout:20000});
  const last=await page.evaluate(()=>window.testReverb);
  assert.equal(last.error,0);
  assert.ok(await page.evaluate(()=>nodeGraphMvp.live.outputLevelSmooth>1e-5),'sound');
  for(const width of [1280,390]) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(id=>{const b=nodeGraphSliderForParameter(id,'mix').closest('article').getBoundingClientRect(),area=document.getElementById('nodeGraphWorkspace').getBoundingClientRect();nodeGraphMvp.pan.x+=(innerWidth-b.width)/2-b.left;nodeGraphMvp.pan.y+=area.top+25-b.top;applyNodeGraphViewportCssLight();},ids.reverb);
    await page.waitForTimeout(400);
    await page.screenshot({path:path.join(os.tmpdir(),`spectral-reverb-${width}.png`)});
  }
  assert.deepEqual(errors,[]);await page.evaluate(()=>setNodeGraphLiveOutputEnabled(false));
  console.log(JSON.stringify({first,last}));
  console.log('Spectral Reverb browser: spawn, native audio, Decay / Damping / Pre-Delay / Motion / Hold / FFT Size from the UI, desktop and phone GL pass.');
}finally{await browser.close();}