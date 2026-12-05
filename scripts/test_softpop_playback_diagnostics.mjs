// Read-only, bounded comparison. Meter gap counters are pressure indicators, not proof of device underruns.
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const output=process.env.COMS_DIR;
if(!output)throw new Error('COMS_DIR is required for diagnostic evidence');
const patches=['softpop','softpop_whistle_and_vibrato'].map(name=>({name,patch:JSON.parse(fs.readFileSync(`patches/livedemos/${name}.json`,'utf8'))}));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const results=[];
const meterProbe=process.argv.includes('--meter-probe');
try {
 const page=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
 const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
 await page.route('**/api/**',r=>r.request().method()==='GET'?r.continue():r.fulfill({status:400,json:{ok:false,error:'write blocked'}}));
 await page.goto('http://127.0.0.1:9331/?mode=circuitbuilder',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.body.dataset.nodeBootFinished==='interface-ready',null,{timeout:180000});
 await page.evaluate(()=>{
  saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};
  const create=createNodeGraphLiveWorkletNode;
  createNodeGraphLiveWorkletNode=async(...args)=>{const node=await create(...args);node._softpopMeters=[];node.port.addEventListener('message',event=>{
   const meter=event.data.type==='meter'?event.data:event.data.type==='frameBatch'?event.data.meter:null;
   if(meter)node._softpopMeters.push(...(Array.isArray(meter)?meter:[meter]));
  });return node;};
 });
 for(const fixture of patches) {
  for(const mode of ['builder','preview']) {
   for(const visible of (meterProbe?['scope']:mode==='builder'?['scope','none']:['scope','none','control'])) {
    for(let play=1;play<=2;play++) {
     const row=await page.evaluate(async({fixture,mode,visible,play})=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      await nodeGraphPresetExplorerStopPreview({silent:true});await stopNodeGraphLiveEngineFully();
      nodeGraphMvp.visualControls.scopeTracesOff=visible==='none'?1:0;
      const before=performance.now();let node,context;
      const gaps=[],longTasks=[];const observer=new PerformanceObserver(list=>{for(const item of list.getEntries())longTasks.push(item.duration);});
      observer.observe({entryTypes:['longtask']});let raf=0,last=performance.now();
      const frame=now=>{gaps.push(now-last);last=now;raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);
      const syncScope=nodeGraphPresetExplorerSyncScope;
      if(visible==='none')nodeGraphPresetExplorerSyncScope=()=>{cancelAnimationFrame(nodeGraphPresetExplorerState.scopeFrame);nodeGraphPresetExplorerState.scopeFrame=0;};
      try {
       if(mode==='builder') {
        setNodeGraphPresetsPageOpen(false);
        commitNodeGraphPatch(cloneNodeGraphPatch(fixture.patch),{topologyEdit:true,patchDirtyState:'saved'});
        await setNodeGraphLiveOutputEnabled(true);node=nodeGraphMvp.live.node;context=nodeGraphMvp.live.context;
       } else {
        setNodeGraphPresetsPageOpen(true);
        const state=nodeGraphPresetExplorerState;state.editDraft=null;state.editMode=false;state.controlWorking=null;
        state.selectedId='factory:livedemos/'+fixture.name;state.tab=visible==='control'?'control':'text';renderNodeGraphPresetExplorer();
        const serial=++nodeGraphPresetExplorerPreview.serial;
        await nodeGraphPresetExplorerStartPreviewEngine({id:state.selectedId,name:fixture.name},cloneNodeGraphPatch(fixture.patch),serial);
        node=nodeGraphPresetExplorerPreview.node;context=nodeGraphPresetExplorerPreview.context;
       }
       if(!node||!context)throw new Error('No engine: '+nodeGraphPresetExplorerState.status);
       const startupMs=performance.now()-before,meters=node._softpopMeters || [];
       const analyser=context.createAnalyser();analyser.fftSize=2048;node.connect(analyser);
       const samples=new Float32Array(analyser.fftSize);let peak=0,maxStep=0,nonfinite=0;
       for(let sample=0;sample<10;sample++) {await wait(70);analyser.getFloatTimeDomainData(samples);for(let i=0;i<samples.length;i++){if(!Number.isFinite(samples[i]))nonfinite++;peak=Math.max(peak,Math.abs(samples[i]));if(i)maxStep=Math.max(maxStep,Math.abs(samples[i]-samples[i-1]));}}
       cancelAnimationFrame(raf);observer.disconnect();node.disconnect(analyser);
       return {name:fixture.name,mode,visible,play,startupMs,sampleRate:context.sampleRate,baseLatency:context.baseLatency,outputLatency:context.outputLatency,meters:meters.length,
        missed:meters.reduce((n,m)=>n+(m.missedQuantumCount||0),0),overruns:meters.reduce((n,m)=>n+(m.overrunCount||0),0),bad:meters.reduce((n,m)=>n+(m.badNumberCount||0),0),clips:meters.reduce((n,m)=>n+(m.clipCount||0),0),
        maxBlockMs:Math.max(0,...meters.map(m=>m.maxBlockProcessMs||0)),maxBudget:Math.max(0,...meters.map(m=>m.maxBlockBudgetRatio||0)),timerResMs:Math.max(0,...meters.map(m=>m.timerResMs||0)),
        meterAvailable:meters.length>0,frameCount:gaps.length,maxFrameMs:gaps.length?Math.max(...gaps):null,longTasks:longTasks.length,maxLongTaskMs:Math.max(0,...longTasks),peak,maxStep,nonfinite};
      } catch(error) {return {name:fixture.name,mode,visible,play,error:error.message};}
      finally {cancelAnimationFrame(raf);observer.disconnect();nodeGraphPresetExplorerSyncScope=syncScope;}
     },{fixture,mode,visible,play});
     results.push(row);console.log(JSON.stringify(row));
    }
   }
  }
 }
 await page.evaluate(async()=>{await nodeGraphPresetExplorerStopPreview({silent:true});await stopNodeGraphLiveEngineFully();nodeGraphMvp.visualControls.scopeTracesOff=0;setNodeGraphPresetsPageOpen(false);frameNodeGraphPatchViewAfterLoad();});
 await page.screenshot({path:path.join(output,'softpop-builder-diagnostics.png')});
 fs.writeFileSync(path.join(output,meterProbe?'softpop-meter-probe.json':'softpop-playback-diagnostics.json'),JSON.stringify({results,pageErrors,renderer:'headless Chrome / SwiftShader; real browser/device intermittency not implied'},null,2));
} finally {await browser.close();}
