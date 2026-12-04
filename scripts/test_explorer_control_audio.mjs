import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try {
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/api/**',r=>r.request().method()==='GET'?r.continue():r.fulfill({status:400,json:{ok:false,error:'Unmocked write blocked'}}));
 await page.goto('http://127.0.0.1:9331/',{waitUntil:'domcontentloaded'});
 const start=page.getByRole('button',{name:'START SANDBOX',exact:true});await start.waitFor({timeout:30000});await start.click();
 await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
 const proof=await page.evaluate(async()=>{
   saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};
   const before=JSON.stringify(nodeGraphMvp.patch);
   const patch=cloneNodeGraphPatch(nodeGraphMvp.patch);
   patch.nodes=[createNodeGraphPatchNode('polyBlep',{id:'tone',params:{frequency:220,amplitude:0}}, {factory:true}),createNodeGraphPatchNode('knob',{id:'level',params:{offset:0.8}},{factory:true}),createNodeGraphPatchNode('output',{id:'output'},{factory:true})];
   patch.connections=[{sourceNode:'tone',sourcePort:'Wave',destinationNode:'output',destinationPort:'Mono'}];
   patch.modulations=[{sourceNode:'level',sourcePort:'Bias',destinationNode:'tone',destinationParam:'amplitude'}];
   patch.gradients=[];patch.bypassedNodes=[];patch.previewBehavior='loop';
   const item={id:'factory:test/control-audio',type:'preset',source:'factory',slug:'test/control-audio',name:'Control audio proof'};
   const state=nodeGraphPresetExplorerState;state.editMode=false;state.selectedId=item.id;
   state.details.set(item.id,{patch,pending:Promise.resolve({patch})});
   const fetchItem=nodeGraphPresetExplorerFetchItem;
   nodeGraphPresetExplorerFetchItem=async target=>target.id===item.id?{patch}:fetchItem(target);
   if(!await nodeGraphPresetExplorerAudition(item))throw new Error(state.status);
   const entry={type:'knob',node:patch.nodes[1]};
   async function rms() {
     const analyser=nodeGraphPresetExplorerPreview.analyser,buffer=new Float32Array(analyser.fftSize);
     let total=0,count=0;
     for(let frame=0;frame<14;frame++) {await new Promise(resolve=>setTimeout(resolve,30));analyser.getFloatTimeDomainData(buffer);for(const value of buffer){total+=value*value;count++;}}
     return Math.sqrt(total/count);
   }
   nodeGraphPresetExplorerControlChange(item,entry,'offset',0.8);
   const sounding=await rms();
   nodeGraphPresetExplorerControlChange(item,entry,'offset',0);
   await new Promise(resolve=>setTimeout(resolve,300));
   const silent=await rms();
   await nodeGraphPresetExplorerStopPreview({silent:true});
   return {sounding,silent,builderUnchanged:before===JSON.stringify(nodeGraphMvp.patch),dirty:Boolean(state.editDraft)};
 });
 assert.ok(proof.sounding>0.0001,JSON.stringify(proof));assert.ok(proof.silent<proof.sounding*0.05,JSON.stringify(proof));assert.ok(proof.builderUnchanged);assert.equal(proof.dirty,false);
 console.log('PASS real native preview knob changes audible output to silence without changing builder/disk',proof);
}finally{await browser.close();}
