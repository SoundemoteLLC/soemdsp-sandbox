import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1200,height:1000}});
 await page.setContent(`<div class="node-preset-explorer" style="width:1000px;height:640px">
 <div class="node-preset-explorer-content"><div></div><div></div><section class="node-preset-explorer-detail">
 <section class="node-preset-explorer-preset-panel"><label class="node-preset-explorer-name-field"><input id="nodePresetExplorerName" type="text" disabled value="Proof"></label><p id="nodePresetExplorerStatus" class="node-preset-explorer-status">Loaded Proof.</p><div class="node-preset-explorer-buttons node-preset-explorer-preset-buttons"><button>Load</button><button hidden>Overwrite</button><button>Delete Preset</button></div></section>
 <section class="node-preset-explorer-variation-panel"><div class="node-preset-explorer-behavior node-preset-explorer-variation-tools" hidden><button>Save Variation</button><button>Delete Variation</button><label>Behavior <select id="nodePresetExplorerBehavior"><option value="pitched">Pitched</option><option value="loop">Loop</option><option value="oneshot">One-shot</option></select></label></div>
 <div class="node-preset-explorer-variation-row"><div id="nodePresetExplorerVariationGrid"></div><div class="node-preset-explorer-variation-step"><button id="nodePresetExplorerVariationPrevious">▲</button><button id="nodePresetExplorerVariationNext">▼</button></div></div>
 <div class="node-preset-explorer-preview"><canvas id="nodePresetExplorerScope"></canvas></div></section><section class="node-preset-explorer-view-panel">
 <div class="node-preset-explorer-tabs"><button>Circuit</button><button>Control</button><button>Canvas</button><button>Text</button></div>
 <div id="nodePresetExplorerCircuit"></div><div class="node-preset-explorer-preview-controls"><label>Volume</label><button>▶</button></div>
 </section></section></div></div>`);
 await page.addStyleTag({content:fs.readFileSync('public/styles.css','utf8')});
 await page.evaluate(()=>{document.documentElement.dataset.presetsPageBound='true';});
 for(const f of ['node-graph-patch-normalizers.js','node-graph-presets-page.js'])await page.addScriptTag({content:fs.readFileSync('public/'+f,'utf8')});
 await page.evaluate(()=>nodeGraphPresetExplorerRenderVariationGrid());
 assert.equal(await page.locator('#nodePresetExplorerVariationTitle').count(),0);
 assert.equal(await page.locator('#nodePresetExplorerVariationGrid button:disabled').count(),10);
 await page.evaluate(()=>{
   const state=nodeGraphPresetExplorerState;
   state.factory=[{slug:'Proof',name:'Proof',variationEntries:[{name:'1',source:'user',previewBehavior:'loop'},{name:'2',source:'user',previewBehavior:'pitched'},{name:'3',source:'user',previewBehavior:'oneshot'}]}];
   state.selectedId='factory:Proof';
   for(const item of nodeGraphPresetExplorerVisibleRows().flatMap(item=>[item,...item.variationItems]))state.details.set(item.id,{patch:{previewBehavior:item.previewBehavior}});
   nodeGraphPresetExplorerRenderVariationGrid();
 });
 for(const [behavior,icon] of [['loop','➿'],['pitched','🎹'],['oneshot','💥']]) {
   const button=page.locator(`#nodePresetExplorerVariationGrid button[data-behavior="${behavior}"]`).first();
   assert.equal(await button.locator('span').last().textContent(),icon);
 }
 const colors=await page.locator('#nodePresetExplorerVariationGrid button[data-behavior]').evaluateAll(buttons=>buttons.map(b=>getComputedStyle(b).borderColor));
 assert.equal(new Set(colors).size,3);
 // Step buttons walk slot by slot (no pager): first slot selected, ▲ off, ▼ on; ▼ moves to variation 1.
 assert.equal(await page.locator('#nodePresetExplorerVariationPrevious').isDisabled(),true);
 assert.equal(await page.locator('#nodePresetExplorerVariationNext').isDisabled(),false);
 await page.evaluate(()=>{nodeGraphPresetExplorerApplySelection=item=>{nodeGraphPresetExplorerState.selectedId=item.id;nodeGraphPresetExplorerRenderVariationGrid();};});
 await page.locator('#nodePresetExplorerVariationNext').evaluate(b=>b.addEventListener('click',()=>nodeGraphPresetExplorerStepVariation(1)));
 await page.locator('#nodePresetExplorerVariationNext').click();
 assert.equal(await page.locator('#nodePresetExplorerVariationGrid button[aria-pressed="true"] span').first().textContent(),'1');
 assert.equal(await page.locator('#nodePresetExplorerVariationPrevious').isDisabled(),false);
 // Grid and step column share one row; the scope row is reserved under it at full width, canvas visible.
 const strip=await page.evaluate(()=>{const g=document.getElementById('nodePresetExplorerVariationGrid').getBoundingClientRect(),st=document.querySelector('.node-preset-explorer-variation-step').getBoundingClientRect(),sc=document.querySelector('.node-preset-explorer-variation-panel .node-preset-explorer-preview').getBoundingClientRect(),p=document.querySelector('.node-preset-explorer-variation-panel').getBoundingClientRect(),c=document.getElementById('nodePresetExplorerScope');
   return {sameRow:Math.abs(g.top-st.top)<4&&st.left>g.right-1,scopeBelow:sc.top>=g.bottom-1,scopeH:sc.height,scopeFull:sc.width>=p.width-8,canvasShown:c.getBoundingClientRect().height>40};});
 assert.deepEqual(strip,{sameRow:true,scopeBelow:true,scopeH:48,scopeFull:true,canvasShown:true});
 const measure=()=>page.evaluate(()=>{
   const content=document.querySelector('.node-preset-explorer-content').getBoundingClientRect();
   const detail=document.querySelector('.node-preset-explorer-detail').getBoundingClientRect();
   const volume=document.querySelector('.node-preset-explorer-preview-controls').getBoundingClientRect();
   const frame=document.getElementById('nodePresetExplorerCircuit').getBoundingClientRect();
   return{contentBottom:content.bottom,detailBottom:detail.bottom,volumeBottom:volume.bottom,frameHeight:frame.height};
 });
 const short=await measure();
 await page.locator('.node-preset-explorer').evaluate(el=>el.style.height='900px');
 const tall=await measure();
 for(const size of [short,tall]){assert.ok(Math.abs(size.contentBottom-size.detailBottom)<=5);assert.ok(Math.abs(size.detailBottom-size.volumeBottom)<=2);}
 assert.ok(tall.frameHeight>short.frameHeight+200);
 console.log('PASS right column fills height; frame grows; Volume bottom-aligned; preset strip; step buttons beside grid; reserved scope row; empty slots and filled behavior icons/borders');
}finally{await browser.close();}
