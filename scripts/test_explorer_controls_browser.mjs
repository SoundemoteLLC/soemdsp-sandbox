import fs from 'node:fs';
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
 await page.evaluate(()=>{saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};setNodeGraphPresetsPageOpen(true);});
 await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading);
 await page.evaluate(()=>{const s=nodeGraphPresetExplorerState;s.folder='';s.query='analogdream';s.leftPane='folders';s.source='both';s.favoritesOnly=false;s.tagFilters=[];s.editMode=false;renderNodeGraphPresetExplorer();});
 await page.locator('.node-preset-explorer-row[data-id="factory:demo_patches/analogdream"]').click();
 await page.locator('[data-explorer-action="load"]').click();await page.locator('[data-explorer-action="load"]').click();
 await page.waitForFunction(()=>nodeGraphMvp.currentSavedPatchFilename==='demo_patches/analogdream.json');
 const behaviorLabel=page.locator('.node-preset-explorer-behavior label');
 assert.equal(await behaviorLabel.isVisible(),false);
 await page.locator('.node-preset-explorer-variation-panel').screenshot({path:process.env.TEMP+'/explorer-part6-behavior-browse.png'});
 await page.locator('#nodePresetExplorerControlTab').click();
 assert.deepEqual(await page.locator('[data-explorer-tab]').allTextContents(),['Circuit','Control','Canvas','Text']);
 await page.locator('.node-preset-control-card').first().waitFor();
 assert.equal(await page.locator('.node-preset-control-card').count(),7);
 assert.equal(await page.locator('#nodePresetExplorerControl input').count(),7);
 assert.equal(await page.locator('#nodePresetExplorerControl [title]').count(),0);
 const look=await page.evaluate(()=>{
   const host=document.getElementById('nodePresetExplorerControl');
   const knob=host.querySelector('.node-preset-control-knob'),slider=host.querySelector('.is-slider input');
   const rules=[...document.styleSheets].flatMap(sheet=>{try{return [...sheet.cssRules];}catch{return [];}}).filter(rule=>rule.selectorText?.includes('.is-slider input[type="range"]::-webkit-slider-'));
   const track=rules.find(rule=>rule.selectorText.endsWith('runnable-track'))?.style.height,thumb=rules.find(rule=>rule.selectorText.endsWith('slider-thumb'))?.style.width;
   const singles=[...host.querySelectorAll('.node-preset-control-card')].filter(c=>c.querySelectorAll('.node-preset-control-row').length===1);
   return {knob:knob?.getBoundingClientRect().width,track,thumb,heads:[...host.querySelectorAll('h3')].map(h=>h.textContent),
     singleLabelsHidden:singles.every(c=>c.querySelector('.node-preset-control-label').hidden),
     slots:[...document.querySelectorAll('#nodePresetExplorerVariationGrid button[data-behavior]')].map(b=>getComputedStyle(b).borderTopWidth)};
 });
 assert.ok(look.knob>=56&&look.knob<=64,JSON.stringify(look));assert.equal(look.track,'12px');assert.equal(look.thumb,'22px');
 assert.equal(look.heads[0],'Knobs');assert.ok(look.singleLabelsHidden);assert.ok(look.slots.length&&look.slots.every(w=>w==='2px'));
 // Every Control card fully inside the panel, no scrollbar, knobs still 62px.
 const fit=()=>page.evaluate(()=>{
   const host=document.getElementById('nodePresetExplorerControl'),r=host.getBoundingClientRect();
   const cards=[...host.querySelectorAll('.node-preset-control-card')];
   const rows=new Set(cards.filter(c=>c.dataset.controlType==='knob').map(c=>Math.round(c.getBoundingClientRect().top)));
   return {overflow:host.scrollHeight-host.clientHeight,cards:cards.length,knobRows:rows.size,
     inside:cards.every(c=>{const b=c.getBoundingClientRect();return b.top>=r.top-0.5&&b.bottom<=r.bottom+0.5&&b.left>=r.left-0.5&&b.right<=r.right+0.5;}),
     knob:host.querySelector('.node-preset-control-knob').getBoundingClientRect().width};
 });
 const browseFit=await fit();
 assert.deepEqual([browseFit.overflow<=0,browseFit.cards,browseFit.knobRows,browseFit.inside,browseFit.knob],[true,7,2,true,62],JSON.stringify(browseFit));
 // Gutters are a plain solid backing; resize handles are invisible until hovered.
 const board=await page.locator('.node-preset-explorer').evaluate(el=>({image:getComputedStyle(el).backgroundImage,color:getComputedStyle(el).backgroundColor}));
 assert.deepEqual(board,{image:'none',color:'rgb(14, 20, 24)'});
 const handle=page.locator('#nodePresetExplorerSplit'),handleLine=()=>handle.evaluate(el=>getComputedStyle(el,'::before').opacity);
 assert.equal(await handleLine(),'0');assert.equal(await handle.evaluate(el=>getComputedStyle(el).width),'10px');
 assert.equal(await handle.evaluate(el=>getComputedStyle(el,'::before').transition),'opacity 0.12s');
 // Headless does not advance CSS transitions here; settle them so the resting / hover / drag states read directly.
 await page.addStyleTag({content:'.node-preset-explorer-split::before{transition:none!important}'});
 await handle.evaluate(el=>{el.classList.add('is-dragging');});assert.equal(await handleLine(),'1');await handle.evaluate(el=>el.classList.remove('is-dragging'));
 await handle.hover();
 assert.equal(await handleLine(),'1');assert.equal(await handle.evaluate(el=>getComputedStyle(el).cursor),'col-resize');
 await page.mouse.move(5,500);await page.waitForTimeout(200);assert.equal(await handleLine(),'0');
 await page.screenshot({path:process.env.TEMP+'/explorer-part6-control-browse.png'});
 const builder=await page.evaluate(()=>JSON.stringify(nodeGraphMvp.patch));
 // Isolated preview-port contract: no builder port or disk write is involved.
 await page.evaluate(()=>{globalThis.controlMessages=[];nodeGraphPresetExplorerState.previewId=nodeGraphPresetExplorerState.selectedId;nodeGraphPresetExplorerPreview.node={port:{postMessage:message=>controlMessages.push(message)}};});
 const input=page.locator('#nodePresetExplorerControl input[data-control-node="knob-1"]');
 await input.evaluate(el=>{el.value='0.4';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await page.evaluate(()=>controlMessages.at(-1).type),'setParams');
 assert.equal(await page.evaluate(()=>JSON.stringify(nodeGraphMvp.patch)),builder);
 assert.equal(await page.evaluate(()=>nodeGraphPresetExplorerState.editDraft),null);
 const knob=page.locator('.node-preset-control-row:has(input[data-control-node="knob-1"]) .node-preset-control-knob');
 const before=await input.inputValue();const box=await knob.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2,box.y+box.height/2-40,{steps:4});await page.mouse.up();
 assert.ok(Math.abs(Number(await input.inputValue())-Number(before)-0.2)<0.02);
 await knob.dblclick();
 assert.equal(await page.evaluate(()=>controlMessages.at(-1).type),'setParams');
 await page.locator('#nodePresetExplorerEditMode').click();
 assert.equal(await behaviorLabel.isVisible(),true);
 const editFit=await fit();
 assert.deepEqual([editFit.overflow<=0,editFit.cards,editFit.inside,editFit.knob],[true,7,true,62],JSON.stringify(editFit));
 await page.screenshot({path:process.env.TEMP+'/explorer-control-edit-fit.png'});
 await page.locator('.node-preset-explorer-variation-panel').screenshot({path:process.env.TEMP+'/explorer-part6-behavior-edit.png'});
 await input.evaluate(el=>{el.value='0.8';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await page.locator('#nodePresetExplorerStatus').textContent(),'Unsaved changes.');
 assert.ok(await page.evaluate(()=>nodeGraphPresetExplorerState.editDraft.controlEdits.some(e=>e.nodeId==='knob-1')));
 // Edit-only eye toggle: hidden cards stay dimmed in Edit, vanish outside it, and ride the pending draft.
 assert.equal(await page.locator('.node-preset-control-eye').count(),7);
 const knobCard=page.locator('.node-preset-control-card[data-control-id="knob-1"]');
 await knobCard.locator('.node-preset-control-eye').click();
 assert.equal(await knobCard.locator('.node-preset-control-eye').getAttribute('aria-pressed'),'false');
 assert.ok(await knobCard.evaluate(card=>card.classList.contains('is-hidden-control')&&Number(getComputedStyle(card).opacity)<0.5));
 assert.deepEqual(await page.evaluate(()=>nodeGraphPresetExplorerState.editDraft.patch.explorer.controlHidden),['knob-1']);
 assert.equal(await page.evaluate(()=>nodeGraphPresetExplorerState.editDraft.controlHiddenEdited),true);
 assert.equal(await page.locator('#nodePresetExplorerControl [title]').count(),0);
 await page.evaluate(()=>{nodeGraphPresetExplorerPreview.node=null;nodeGraphPresetExplorerState.previewId='';renderNodeGraphPresetExplorer();});
 await page.screenshot({path:process.env.TEMP+'/explorer-control-edit-hidden.png'});
 const browseCards=await page.evaluate(()=>{const s=nodeGraphPresetExplorerState;s.editMode=false;renderNodeGraphPresetExplorer();
   const ids=[...document.querySelectorAll('.node-preset-control-card')].map(c=>c.dataset.controlId),eyes=document.querySelectorAll('.node-preset-control-eye').length;
   s.editMode=true;renderNodeGraphPresetExplorer();return {ids,eyes};});
 assert.equal(browseCards.ids.length,6);assert.ok(!browseCards.ids.includes('knob-1'));assert.equal(browseCards.eyes,0);
 // Soft limit: ten visible knobs show the first eight in circuit order plus the note.
 const limit=await page.evaluate(()=>{const s=nodeGraphPresetExplorerState,edit=s.editMode;s.editMode=false;
   const nodes=Array.from({length:10},(_,i)=>createNodeGraphPatchNode('knob',{id:'many-'+i,params:{offset:0}},{factory:true}));
   s.details.set('many',{patch:{nodes,gradients:[]}});const host=document.createElement('div');
   nodeGraphPresetExplorerRenderControls(host,{id:'many'},s.details.get('many'));s.controlWorking=null;s.editMode=edit;
   return {ids:[...host.querySelectorAll('.node-preset-control-card')].map(c=>c.dataset.controlId),note:host.querySelector('.node-preset-control-note')?.textContent};});
 assert.deepEqual(limit.ids,Array.from({length:8},(_,i)=>'many-'+i));assert.match(limit.note,/Hide some in Edit mode to choose which 8 show\./);
 await page.evaluate(()=>{nodeGraphPresetExplorerPreview.node=null;nodeGraphPresetExplorerState.previewId='';renderNodeGraphPresetExplorer();});
 await page.screenshot({path:process.env.TEMP+'/explorer-part6-control.png'});
 const geometry=await page.locator('.node-preset-explorer').evaluate(root=>{
   const variation=root.querySelector('.node-preset-explorer-variation-panel').getBoundingClientRect(),view=root.querySelector('.node-preset-explorer-view-panel').getBoundingClientRect();
   const cards=[...root.querySelectorAll('.node-preset-control-card')];
   return {gap:view.top-variation.bottom,background:getComputedStyle(root).backgroundImage,cardsFit:cards.every(c=>c.scrollWidth<=c.clientWidth+1)};
 });
 assert.ok(geometry.gap>=8&&geometry.gap<=10);assert.ok(geometry.cardsFit);
 await page.evaluate(()=>{nodeGraphPresetExplorerDiscardDraft();const s=nodeGraphPresetExplorerState;s.details.set('empty',{patch:{nodes:[]},pending:Promise.resolve({patch:{nodes:[]}})});});
 await page.evaluate(()=>nodeGraphPresetExplorerRenderControls(document.getElementById('nodePresetExplorerControl'),{id:'empty'},nodeGraphPresetExplorerState.details.get('empty')));
 assert.match(await page.locator('#nodePresetExplorerControl').textContent(),/No gradients/);
 assert.deepEqual(errors,[]);
 console.log('PASS real Analog Dream loaded, Control card/parameter metadata, preview-port isolation, Edit pending, tab order, bold knobs/sliders, drag+dblclick reset, Edit-only behavior menu, slot strokes, Edit eye toggle/hidden dim/browse removal/8 limit note, Control fits with no scroll in/out of Edit, solid gutters, hover-only resize handles, no clipping, empty state; screenshot');
}finally{await browser.close();}
