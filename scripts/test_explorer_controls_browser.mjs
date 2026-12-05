import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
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
 // Fresh profile (nothing saved): Control is the first tab and the one the Explorer opens on.
 assert.deepEqual(await page.locator('[data-explorer-tab]').allTextContents(),['Control','Circuit','Canvas','Text']);
 assert.equal(await page.locator('#nodePresetExplorerControlTab').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#nodePresetExplorerControl').isVisible(),true);
 await page.locator('#nodePresetExplorerControlTab').click();
 await page.locator('.node-preset-control-card').first().waitFor();
 assert.equal(await page.locator('.node-preset-control-card').count(),7);
 assert.equal(await page.locator('#nodePresetExplorerControl input').count(),7);
 assert.equal(await page.locator('#nodePresetExplorerControl [title]').count(),0);
 // No bottom bar: name, status and preset actions live in the preset strip; every column runs to the window bottom.
 const layout=await page.evaluate(()=>{const r=q=>document.querySelector(q).getBoundingClientRect();
   const root=r('.node-preset-explorer'),strip=r('.node-preset-explorer-preset-panel'),grid=r('#nodePresetExplorerVariationGrid');
   return {bottomBar:document.querySelectorAll('.node-preset-explorer-bottom-panel,.node-preset-explorer-footer').length,
     gaps:['.node-preset-explorer-sidebar','.node-preset-explorer-list-column','.node-preset-explorer-detail'].map(q=>Math.round(root.bottom-r(q).bottom)),
     stripAboveGrid:strip.bottom<=grid.top,
     inStrip:['#nodePresetExplorerName','#nodePresetExplorerStatus'].every(q=>document.querySelector(q).closest('.node-preset-explorer-preset-panel')),
     buttons:[...document.querySelectorAll('.node-preset-explorer-preset-buttons button')].filter(b=>!b.hidden).map(b=>b.textContent),
     title:getComputedStyle(document.getElementById('nodePresetExplorerName')).fontWeight,
     tools:document.querySelector('.node-preset-explorer-variation-tools').hidden};});
 assert.deepEqual(await page.evaluate(()=>{const c=getComputedStyle(document.getElementById('nodePresetsPage'));return [c.borderTopWidth,c.borderRightWidth,c.borderBottomWidth,c.borderLeftWidth,c.outlineStyle];}),['0px','0px','0px','0px','none'],'no stroke around the Explorer window');
 // Split top bar: the title heads the sidebar card above Folders / Library / Tags; the toolbar starts at the list column.
 const split=await page.evaluate(()=>{const r=q=>document.querySelector(q).getBoundingClientRect();
   const title=document.querySelector('.node-preset-explorer-title'),sidebar=r('.node-preset-explorer-sidebar'),toolbar=r('.node-preset-explorer-toolbar'),list=r('.node-preset-explorer-list-column'),t=title.getBoundingClientRect(),panes=r('#nodePresetExplorerFolders');
   return {text:title.textContent,inSidebar:title.parentElement.classList.contains('node-preset-explorer-sidebar')&&title.nextElementSibling?.id==='nodePresetExplorerFolders',
     titleOnTop:Math.abs(t.top-sidebar.top)<=2&&t.bottom<=panes.top+1,toolbarAtList:Math.abs(toolbar.left-list.left)<=1,toolbarRightOfSidebar:toolbar.left>sidebar.right,
     sameTop:Math.abs(toolbar.top-sidebar.top)<=1,oneLine:t.height<=50,toolbarHasNoTitle:!document.querySelector('.node-preset-explorer-toolbar strong:not(#nodePresetExplorerEditing)')};});
 assert.deepEqual(split,{text:'Circuit Explorer',inSidebar:true,titleOnTop:true,toolbarAtList:true,toolbarRightOfSidebar:true,sameTop:true,oneLine:true,toolbarHasNoTitle:true});
 assert.equal(layout.bottomBar,0);assert.equal(new Set(layout.gaps).size,1,JSON.stringify(layout));assert.ok(layout.gaps[0]<=11,JSON.stringify(layout));
 assert.deepEqual([layout.stripAboveGrid,layout.inStrip,layout.buttons,layout.title,layout.tools],[true,true,['Load','Delete Preset'],'800',true]);
 // Scope row reserved: same box idle and playing; idle screenshot, then real preview audio and the playing screenshot.
 const scopeBox=()=>page.locator('#nodePresetExplorerScope').boundingBox();
 await page.waitForTimeout(200);const idleBox=await scopeBox();assert.ok(idleBox.height>=48&&idleBox.height<=64,JSON.stringify(idleBox));
 await page.screenshot({path:process.env.TEMP+'/explorer-strips-idle.png'});
 // analogdream is near-silent headless (~0.0005 peak), so the playing shot selects a loud factory preset, then comes back.
 const pick=async(query,id)=>{await page.evaluate(q=>{nodeGraphPresetExplorerState.query=q;renderNodeGraphPresetExplorer();},query);await page.locator(`.node-preset-explorer-row[data-id="${id}"]`).click();};
 await pick('journeytothehypersaw','factory:journeytothehypersaw');
 assert.equal(await page.evaluate(async()=>nodeGraphPresetExplorerAudition(nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems()))),true);
 await page.waitForFunction(()=>nodeGraphPresetExplorerState.scopeFrame>0,null,{timeout:30000});await page.waitForTimeout(500);
 assert.deepEqual(await scopeBox(),idleBox);
 await page.waitForFunction(()=>{const s=nodeGraphPresetExplorerPreview.samples;return nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems())?.id==='factory:journeytothehypersaw'&&Math.max(...Array.from(s,Math.abs))>0.05;},null,{timeout:15000});
 await page.screenshot({path:process.env.TEMP+'/explorer-strips-playing.png'});
 await page.evaluate(()=>nodeGraphPresetExplorerStopPreview({silent:true}));
 await page.waitForFunction(()=>nodeGraphPresetExplorerState.scopeFrame===0&&!nodeGraphPresetExplorerState.scopePlaying);
 assert.deepEqual(await scopeBox(),idleBox);
 await pick('analogdream','factory:demo_patches/analogdream');
 const strip=await page.evaluate(()=>{const n=document.getElementById('nodePresetExplorerName'),st=document.getElementById('nodePresetExplorerStatus');
   st.textContent='Loaded analogdream.';return {title:n.scrollWidth<=n.clientWidth,status:st.scrollWidth<=st.clientWidth};});
 assert.deepEqual(strip,{title:true,status:true},'preset title and status are not cut off');
 const stripGeometry=()=>page.evaluate(()=>{const box=sel=>document.querySelector(sel).getBoundingClientRect();
   const panel=box('.node-preset-explorer-preset-panel'),status=box('#nodePresetExplorerStatus'),load=box('[data-explorer-action="load"]'),remove=box('[data-explorer-action="remove"]'),save=document.querySelector('[data-explorer-action="save-preset"]');
   return {raw:{panel:[panel.left,panel.right],status:[status.left,status.right],load:[load.left,load.right],remove:[remove.left,remove.right]},loadAfterStatus:load.left-status.right>=0&&load.left-status.right<=12,removeAtRight:panel.right-remove.right<=8,apart:remove.left-load.right>24,
     overwriteAfterLoad:save.hidden||Math.abs(save.getBoundingClientRect().left-load.right-4)<=1};});
 {const {raw,...flags}=await stripGeometry();assert.deepEqual(flags,{loadAfterStatus:true,removeAtRight:true,apart:true,overwriteAfterLoad:true},'Load beside the name, Delete Preset far right'+' '+JSON.stringify(raw));}
 // Eight visible controls fit Control with no scrollbar, in and out of Edit.
 const fit8=edit=>page.evaluate(edit=>{const s=nodeGraphPresetExplorerState,keep=s.editMode;s.editMode=edit;renderNodeGraphPresetExplorer();
   const nodes=Array.from({length:8},(_,i)=>createNodeGraphPatchNode('knob',{id:'eight-'+i,alias:'Knob '+(i+1),params:{offset:0}},{factory:true}));
   const host=document.getElementById('nodePresetExplorerControl');nodeGraphPresetExplorerRenderControls(host,{id:'eight'},{patch:{nodes,gradients:[]}});
   const r=host.getBoundingClientRect(),cards=[...host.querySelectorAll('.node-preset-control-card')];
   const out={cards:cards.length,scroll:host.scrollHeight>host.clientHeight,inside:cards.every(c=>{const b=c.getBoundingClientRect();return b.top>=r.top-0.5&&b.bottom<=r.bottom+0.5;}),note:Boolean(host.querySelector('.node-preset-control-note'))};
   s.editMode=keep;s.controlWorking=null;host._controlPatch=null;renderNodeGraphPresetExplorer();return out;},edit);
 for(const edit of [false,true]){const f=await fit8(edit);assert.deepEqual(f,{cards:8,scroll:false,inside:true,note:false},`edit=${edit}`);}
 await page.locator('.node-preset-control-card').nth(6).waitFor();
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
 assert.deepEqual(await page.locator('.node-preset-explorer-variation-tools button').allTextContents(),['Save Variation','Delete Variation']);
 assert.deepEqual(await page.locator('.node-preset-explorer-preset-buttons button:visible').allTextContents(),['Load','Overwrite','Delete Preset']);
 {const {raw,...flags}=await stripGeometry();assert.deepEqual(flags,{loadAfterStatus:true,removeAtRight:true,apart:true,overwriteAfterLoad:true},'Edit: Overwrite right after Load'+' '+JSON.stringify(raw));}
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
 console.log('PASS real Analog Dream loaded, Control card/parameter metadata, preview-port isolation, Edit pending, tab order, bold knobs/sliders, drag+dblclick reset, Edit-only behavior menu, slot strokes, Edit eye toggle/hidden dim/browse removal/8 limit note, Control fits with no scroll in/out of Edit, solid gutters, hover-only resize handles, no bottom bar/preset strip/edit-only tools, reserved scope idle+playing, 8 controls fit in/out of Edit, no clipping, empty state; screenshot');
}finally{await browser.close();}
