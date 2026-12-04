import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const fixture=process.env.EXPLORER_FIXTURE_URL;
if(!fixture)throw new Error('Run through test_explorer_pending_edits.py: TEMP backend required');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
  const errors=[],writes=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.method()!=='GET' && path!=='/api/patches/overwrite')return route.fulfill({status:400,json:{ok:false,error:'Unmocked write blocked'}});
    if(request.method()!=='GET')writes.push(request.postDataJSON());
    const response=await route.fetch({url:fixture+new URL(request.url()).pathname+new URL(request.url()).search});
    return route.fulfill({response});
  });
  await page.route('**/patches/acoustic/bass*.json',async route=>{
    const name=new URL(route.request().url()).pathname.includes('bass2')?'bass2':'bass1';
    const response=await route.fetch({url:fixture+'/fixture-'+name});return route.fulfill({response});
  });
  async function boot() {
    const start=page.getByRole('button',{name:'START SANDBOX',exact:true});
    await start.waitFor({timeout:30000});await start.click();
    await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
    await page.evaluate(()=>{
      saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};
      setNodeGraphPresetsPageOpen(true);
    });
    await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading);
  }
  await page.goto('http://127.0.0.1:9331/',{waitUntil:'domcontentloaded'});await boot();
  await page.evaluate(()=>{
    const s=nodeGraphPresetExplorerState;s.editMode=false;s.query='bass';s.folder='';s.leftPane='tags';s.source='both';s.favoritesOnly=false;s.tagFilters=[];renderNodeGraphPresetExplorer();
  });
  const row=page.locator('.node-preset-explorer-row[data-id="factory:acoustic/bass1"]');
  await row.locator('.node-preset-explorer-name').click();
  await page.waitForFunction(()=>nodeGraphPresetExplorerState.details.get('factory:acoustic/bass1')?.patch);
  assert.equal(await row.getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('#nodePresetExplorerName').inputValue(),'bass1');
  await page.locator('#nodePresetExplorerEditMode').click();
  const bass=()=>page.locator('#nodePresetExplorerFolders button[data-tag-set="type"][data-tag-value="Bass"]');
  await bass().click();
  await page.waitForFunction(()=>nodeGraphPresetExplorerState.editDraft?.patch.tags.type.includes('Bass'));
  assert.equal(writes.length,0);assert.ok(await bass().evaluate(el=>el.classList.contains('has-selected-tag')));
  assert.equal(await row.locator('.node-preset-explorer-tag-pill').textContent(),'Bass');
  await row.locator('.node-preset-explorer-tag-pill').click();assert.equal(await row.getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('#nodePresetExplorerStatus').textContent(),'Unsaved changes.');
  assert.ok(await page.locator('[data-explorer-action="save-preset"]').evaluate(el=>el.classList.contains('has-unsaved-changes')));
  await page.locator('#nodePresetExplorerName').fill('pending name');
  const second=page.locator('.node-preset-explorer-row[data-id="factory:acoustic/bass2"]');
  await second.click();
  const dialog=page.locator('#nodePresetExplorerUnsaved');await dialog.waitFor({state:'visible'});
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await row.getAttribute('aria-selected'),'true');assert.equal(writes.length,0);
  await page.locator('#nodePresetExplorerEditMode').click();await dialog.waitFor({state:'visible'});
  await dialog.getByRole('button',{name:'Discard',exact:true}).click();
  assert.equal(await page.locator('#nodePresetExplorerName').inputValue(),'bass1');
  assert.equal(await page.locator('#nodePresetExplorerEditMode').getAttribute('aria-pressed'),'false');
  assert.ok(!(await bass().evaluate(el=>el.classList.contains('has-selected-tag'))));
  await page.locator('#nodePresetExplorerEditMode').click();await bass().click();
  const saved=page.waitForResponse(response=>response.url().includes('/api/patches/overwrite?'));
  await page.locator('[data-explorer-action="save-preset"]').click();await saved;
  await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading&&!nodeGraphPresetExplorerState.editDraft);
  assert.equal(writes.length,1);assert.equal(await page.locator('#nodePresetExplorerStatus').textContent(),'Saved bass1.');
  await page.locator('#nodePresetExplorerBehavior').selectOption('oneshot');
  await page.waitForFunction(()=>nodeGraphPresetExplorerState.editDraft?.patch.previewBehavior==='oneshot');
  await second.click();await dialog.waitFor({state:'visible'});
  await dialog.getByRole('button',{name:'Overwrite',exact:true}).click();
  await page.waitForFunction(()=>nodeGraphPresetExplorerState.selectedId==='factory:acoustic/bass2');
  assert.equal(writes.length,2);await row.locator('.node-preset-explorer-name').click();
  await page.locator('#nodePresetExplorerEditMode').click();
  assert.ok(await bass().evaluate(el=>el.classList.contains('has-selected-tag')));
  await bass().click();assert.ok(await bass().evaluate(el=>el.classList.contains('is-filter')));
  assert.ok(await bass().evaluate(el=>el.classList.contains('has-selected-tag')));
  assert.equal(writes.length,2);
  await bass().click();await page.locator('#nodePresetExplorerEditMode').click();
  assert.equal(await page.locator('#nodePresetExplorerEditTags,#nodePresetExplorerTagEditor').count(),0);
  await page.reload({waitUntil:'domcontentloaded'});await boot();
  await page.waitForFunction(()=>nodeGraphPresetExplorerState.details.get('factory:acoustic/bass1')?.patch);
  assert.ok(await bass().evaluate(el=>el.classList.contains('has-selected-tag')));
  assert.equal(await page.locator('#nodePresetExplorerEditMode').getAttribute('aria-pressed'),'true');
  await page.locator('[data-explorer-action="load"]').click();await page.locator('[data-explorer-action="load"]').click();
  await page.waitForFunction(()=>nodeGraphMvp.currentSavedPatchFilename==='acoustic/bass1.json');
  await page.locator('#nodePresetExplorerCircuitTab').click();
  await page.waitForFunction(()=>document.getElementById('nodePresetExplorerCircuitCanvas')._circuitDraws>0);
  await page.screenshot({path:process.env.TEMP+'/explorer-pending-bass1.png'});
  assert.equal(writes.length,2);assert.deepEqual(errors,[]);
  console.log('PASS row/name/pill hit targets, pending tags/name/behavior, all three transition choices, one-click Overwrite, refresh persistence, distinct tag/filter styles; real bass1 screenshot');
} finally {await browser.close();}
