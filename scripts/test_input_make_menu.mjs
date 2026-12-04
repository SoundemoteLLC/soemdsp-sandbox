// Real app: a wire dragged out of an input and released on empty canvas opens the parameter Make menu
// (the same element) at the drop point. Picking makes a domain-ranged control wired into that input;
// Escape / an outside press cancels with nothing made; a drop on a port still connects normally.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.request().method()==='GET'?r.continue():r.fulfill({status:400,json:{ok:false,error:'Unmocked write blocked'}}));
 await page.goto('http://127.0.0.1:9331/',{waitUntil:'domcontentloaded'});
 const start=page.getByRole('button',{name:'START SANDBOX',exact:true});await start.waitFor({timeout:30000});await start.click();
 await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
 await page.evaluate(()=>{
   saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};
   const patch=cloneNodeGraphPatch(nodeGraphMvp.patch);
   patch.nodes=[createNodeGraphPatchNode('polyBlep',{id:'tone',gx:12,gy:4},{factory:true}),createNodeGraphPatchNode('gain',{id:'amp',gx:12,gy:14},{factory:true}),createNodeGraphPatchNode('knob',{id:'spare',gx:4,gy:14},{factory:true})];
   patch.connections=[];patch.modulations=[];patch.gradients=[];patch.bypassedNodes=[];
   commitNodeGraphPatch(patch,{topologyEdit:true,status:'input make test'});
 });
 await page.waitForFunction(()=>document.querySelector('.node-io-row[data-node="tone"][data-io="input"][data-port="f"]'));
 await page.waitForTimeout(400);
 // GL draws the jacks (IO pills); the DOM rows are hit proxies, not on-screen geometry. So the cable is the real
 // controller's drag state for that input row, and the release is a real pointerup through the document handler.
 const jack=(node,io,port)=>({node,io,port});
 const drag=(endpoint,to,target=null)=>page.evaluate(({endpoint,to,target})=>{
   const row=e=>document.querySelector(`.node-io-row[data-node="${e.node}"][data-io="${e.io}"][data-port="${e.port}"]`);
   const helpers=nodeGraphWireInteractions.helpers,hit=helpers.patchPointTargetFromPoint;
   if(target)helpers.patchPointTargetFromPoint=()=>row(target);
   nodeGraphMvp.wireDragging={endpoint:{...endpoint},element:row(endpoint),from:{x:0,y:0},startClientX:to.x+80,startClientY:to.y,cursorPoint:{x:0,y:0},active:true,pointerId:null};
   try{document.dispatchEvent(new PointerEvent('pointerup',{clientX:to.x,clientY:to.y,bubbles:true,button:0}));}
   finally{helpers.patchPointTargetFromPoint=hit;}
 },{endpoint,to,target});
 const counts=()=>page.evaluate(()=>({nodes:nodeGraphMvp.patch.nodes.length,connections:nodeGraphMvp.patch.connections.length}));
 const menu=page.locator('#metadataMakeControllerMenu');
 const visibleItems=()=>menu.locator('[data-make-kind]:visible').allTextContents();

 // Frequency input (ƒ), by hand: click the folded input pill (it unfolds), press the ƒ jack, drag to empty canvas.
 // Hz controls first (never labelled pitch), then Toggle and Momentary.
 const pill=await page.evaluate(()=>{
   const p=nodeGraphGlGraphState.chrome.pills.find(p=>p.id==='tone'&&p.io==='input');
   const a=nodeGraphClientToZoomSurfacePoint(0,0),b=nodeGraphClientToZoomSurfacePoint(100,100);
   return {x:(p.x-a.x)*100/(b.x-a.x),y:(p.y-a.y)*100/(b.y-a.y)};
 });
 const drop={x:Math.round(pill.x-300),y:Math.round(pill.y-250)};
 await page.mouse.click(pill.x,pill.y);await page.waitForTimeout(300);
 await page.mouse.move(pill.x+1,pill.y+15);await page.mouse.down();
 assert.deepEqual(await page.evaluate(()=>nodeGraphMvp.wireDragging?.endpoint),{io:'input',node:'tone',port:'f'});
 await page.mouse.move(drop.x,drop.y,{steps:12});await page.mouse.up();
 await menu.waitFor({state:'visible'});
 assert.equal(await menu.evaluate(el=>el.parentElement===document.body&&el.classList.contains('is-input-make')),true);
 assert.deepEqual(await visibleItems(),['Frequency Slider (Hz)','Frequency Knob (Hz)','Toggle','Momentary']);
 const at=await menu.boundingBox();assert.ok(Math.abs(at.x-drop.x)<2&&Math.abs(at.y-drop.y)<2,JSON.stringify({at,drop}));
 assert.equal(await page.locator('#metadataMakeControllerMenu [title]').count(),0);
 await page.screenshot({path:process.env.TEMP+'/input-make-menu.png'});
 const before=await counts();
 await menu.getByRole('menuitem',{name:'Frequency Knob (Hz)'}).click();
 const made=await page.evaluate(()=>{const p=nodeGraphMvp.patch,n=p.nodes.at(-1);
   return {type:n.type,alias:n.alias,meta:n.paramMeta.offset,offset:n.params.offset,link:p.connections.find(c=>c.sourceNode===n.id),gx:n.gx};});
 assert.equal(made.type,'knob');assert.equal(made.alias,'Frequency');
 assert.deepEqual([made.meta.unit,made.meta.min,made.meta.mid,made.meta.max,made.meta.def,made.meta.domainOffset,made.meta.outputDomain],['Hz',0,440,20000,440,440,true]);
 assert.deepEqual(made.link,{sourceNode:made.link.sourceNode,sourcePort:'Bias',destinationNode:'tone',destinationPort:'f'});
 assert.deepEqual(await counts(),{nodes:before.nodes+1,connections:before.connections+1});
 assert.equal(await menu.isVisible(),false);
 assert.equal(await menu.evaluate(el=>el.closest('.metadata-make-wrap')!==null&&!el.classList.contains('is-input-make')),true);
 assert.equal(await page.evaluate(()=>nodeGraphMvp.inputMakeMenu),null);

 // Pitch vs frequency vs generic, through the real classifier and real definitions.
 assert.deepEqual(await page.evaluate(()=>[nodeGraphInputMakeDomain({type:'polyBlep'},'f'),nodeGraphInputMakeDomain({type:'pitchMutator'},'pitch'),nodeGraphInputMakeDomain({type:'fretQuantizer'},'Pitch'),nodeGraphInputMakeDomain({type:'gain'},'In')]),['frequency','pitch','pitch','']);

 // Generic input: every kind, port-named, Escape cancels with nothing made and no wire left.
 const reset=jack('tone','input','Reset');
 await drag(reset,{x:380,y:300});
 await menu.waitFor({state:'visible'});
 assert.deepEqual(await visibleItems(),['Slider','Knob','Toggle','Momentary']);
 const generic=await counts();
 await page.keyboard.press('Escape');
 assert.equal(await menu.isVisible(),false);assert.deepEqual(await counts(),generic);
 assert.equal(await page.evaluate(()=>nodeGraphMvp.wireDragging ?? null),null);
 // Outside press cancels too.
 await drag(reset,{x:380,y:300});await menu.waitFor({state:'visible'});
 await page.mouse.click(200,250);
 assert.equal(await menu.isVisible(),false);assert.deepEqual(await counts(),generic);
 // Generic pick: plain knob defaults, wired in, named after the port.
 await drag(reset,{x:380,y:300});await menu.waitFor({state:'visible'});
 await menu.getByRole('menuitem',{name:'Knob'}).click();
 const plain=await page.evaluate(()=>{const p=nodeGraphMvp.patch,n=p.nodes.at(-1);return {alias:n.alias,domain:n.paramMeta?.offset?.outputDomain??false,link:p.connections.at(-1)};});
 assert.equal(plain.alias,'Reset');assert.equal(plain.domain,false);assert.equal(plain.link.destinationPort,'Reset');

 // Toggle on ƒ keeps its own defaults (no Hz range) and is still wired into ƒ.
 await drag(jack('tone','input','f'),{x:380,y:300});await menu.waitFor({state:'visible'});
 await menu.getByRole('menuitem',{name:'Toggle'}).click();
 const toggle=await page.evaluate(()=>{const p=nodeGraphMvp.patch,n=p.nodes.at(-1);return {type:n.type,alias:n.alias,unit:n.paramMeta?.offset?.unit??'',link:p.connections.at(-1)};});
 assert.deepEqual([toggle.type,toggle.alias,toggle.unit,toggle.link.destinationPort],['toggleButton','ƒ','','f']);

 // Dropping on a port still connects normally, no menu.
 const spareOut=jack('spare','output','Bias'),ampIn=jack('amp','input','In');
 const beforePort=await counts();
 await drag(ampIn,{x:600,y:300},spareOut);
 assert.equal(await menu.isVisible(),false);
 assert.deepEqual(await counts(),{nodes:beforePort.nodes,connections:beforePort.connections+1});

 // The parameter Make button path goes through the same builder and still ranges from the parameter.
 const param=await page.evaluate(()=>{
   const slider=document.querySelector('.dsp-node[data-node="tone"] input[data-param="frequency"]');
   nodeGraphMvp.metadataEditorTarget=slider.id;nodeGraphMakeControllerForOpenParameter('knob');
   const p=nodeGraphMvp.patch,n=p.nodes.at(-1),m=n.paramMeta.offset;
   return {type:n.type,alias:n.alias,unit:m.unit,min:m.min,max:m.max,offset:m.domainOffset,link:p.modulations.find(x=>x.sourceNode===n.id)};
 });
 assert.deepEqual([param.type,param.unit,param.min,param.max,param.offset],['knob','Hz',0,20000,100]);
 assert.deepEqual([param.link.sourcePort,param.link.destinationNode,param.link.destinationParam],['Bias','tone','frequency']);
 assert.deepEqual(errors,[]);
 console.log('PASS input-wire Make: same menu floated at drop, real pill hand drag, Hz items + Toggle/Momentary for ƒ, made knob ranged+wired, generic kinds, Escape/outside cancel, port drop unchanged, parameter Make via shared builder; screenshot');
}finally{await browser.close();}
