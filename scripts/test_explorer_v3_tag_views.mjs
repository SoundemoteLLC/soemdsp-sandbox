import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context=vm.createContext({console});
for(const file of ['node-graph-patch-normalizers.js','node-graph-presets-page.js'])
  vm.runInContext(fs.readFileSync('public/'+file,'utf8'),context);
const taxonomy=(type,character,style='Ambient')=>({type:[type],nonInstrument:[],style:[style],character:[character],source:['Synthetic']});
const factory=[{slug:'One/a',name:'BrightPluckOne',folder:'One',url:'/tags-fixture-a.json',tags:taxonomy('Pluck','Dark'),variations:['1']},
  {slug:'Two/b',name:'SoftPluckTwo',folder:'Two',url:'/tags-fixture-b.json',tags:taxonomy('Pluck','Dreamy')},
  {slug:'Two/plain',name:'Untagged',folder:'Two',url:'/tags-fixture-plain.json'}];
const user=[{filename:'lead.json',name:'LeadThree',tags:taxonomy('Lead','Dark','Grunge')}];
context.fixtures={factory,user};
vm.runInContext(`
  const state=nodeGraphPresetExplorerState;
  state.factory=fixtures.factory;state.user=fixtures.user;
  globalThis.names=()=>nodeGraphPresetExplorerVisibleRows().map(row=>row.name);
  state.leftPane='tags';state.folder='One';
  state.tagFilters=[{set:'type',value:'Pluck'},{set:'character',value:'Dark'}];
`,context);
assert.deepEqual(Array.from(context.names()),['BrightPluckOne']);
vm.runInContext("state.tagFilters.push({set:'type',value:'Lead'});",context);
assert.deepEqual(Array.from(context.names()),[],'same-category choices AND, not OR');
vm.runInContext("state.tagFilters=[];",context);
assert.equal(context.names().length,4,'Tags view is not secretly restricted by the old folder');
vm.runInContext("state.leftPane='folders';",context);
assert.deepEqual(Array.from(context.names()),['BrightPluckOne']);
console.log('PASS catalog-backed cross/same-set AND, untagged exclusions, folder/view separation');
if(!process.argv.includes('--browser'))process.exit(0);
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
 const errors=[];let writes=0;
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/patches/catalog',route=>route.fulfill({json:{ok:true,patches:factory}}));
 await page.route('**/api/patches',route=>route.fulfill({json:{ok:true,patches:user}}));
 await page.route('**/api/variations?**',route=>route.fulfill({json:{ok:true,variations:[]}}));
 await page.route('**/tags-fixture-*.json',route=>{
  const row=factory.find(item=>route.request().url().endsWith(item.url));
  return route.fulfill({json:{nodes:[],...(row?.tags?{tags:row.tags}:{})}});
 });
 await page.route('**/api/patches/file?**',route=>route.fulfill({json:{nodes:[],tags:user[0].tags}}));
 await page.route('**/api/**',async(route)=>{
  if(route.request().method()==='POST'){writes++;return route.fulfill({status:500,json:{error:'No writes expected'}});}
  return route.fallback();
 });
 const boot=async()=>{
  const start=page.getByRole('button',{name:'START SANDBOX',exact:true});if(await start.isVisible())await start.click();
  await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
  await page.evaluate(()=>{saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};});
 };
 await page.goto('http://127.0.0.1:9331/',{waitUntil:'domcontentloaded'});await boot();
 await page.locator('#nodeSettingsViewButton').click();await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading);
 const before=await page.evaluate(()=>JSON.stringify(nodeGraphMvp.patch));
 const nav=page.locator('#nodePresetExplorerFolders');
 await nav.getByRole('button',{name:'📁 One',exact:true}).click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),1);
 await nav.locator('[data-left-pane="tags"]').click();
 assert.equal(await nav.locator('details').count(),5);
 await nav.locator('[data-tag-set="type"][data-tag-value="Pluck"]').click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),2);
 await nav.locator('[data-tag-set="character"][data-tag-value="Dark"]').click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),1);
 const bar=page.locator('#nodePresetExplorerTagFilters');
 assert.equal(await bar.getByRole('button').count(),3);
 assert.deepEqual(await page.locator('.node-preset-explorer-row .node-preset-explorer-tag-pill').allTextContents(),['Pluck','Ambient','Dark','Synthetic']);
 await bar.getByRole('button',{name:'Remove Character filter Dark',exact:true}).click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),2);
 await nav.locator('[data-tag-set="type"][data-tag-value="Lead"]').click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),0);
 await bar.getByRole('button',{name:'Clear',exact:true}).click();
 assert.equal(await page.locator('.node-preset-explorer-row').count(),4);assert.equal(await bar.isVisible(),false);
 await nav.locator('[data-left-pane="library"]').click();await nav.getByText('No libraries.',{exact:true}).waitFor();
 await nav.locator('[data-left-pane="tags"]').click();
 await nav.locator('[data-tag-set="type"][data-tag-value="Pluck"]').click();
 await nav.locator('[data-tag-set="character"][data-tag-value="Dark"]').click();
 await nav.locator('details[data-tag-set="character"] summary').click();
 await page.waitForFunction(()=>nodeGraphPresetExplorerState.closedTagSets.character===true);
 await page.locator('#nodePresetExplorerSearch').fill('BrightPluckOne');
 assert.equal(await page.locator('.node-preset-explorer-row').count(),1);
 await page.locator('#nodePresetExplorerSearch').fill('');
 await page.locator('#nodePresetsPage').screenshot({path:process.env.TEMP+'/explorer-v3-tag-views.png'});
 assert.equal(await page.evaluate(()=>JSON.stringify(nodeGraphMvp.patch)),before);
 await page.reload({waitUntil:'domcontentloaded'});await boot();
 await page.waitForFunction(()=>!document.getElementById('nodePresetsPage').hidden&&!nodeGraphPresetExplorerState.loading);
 assert.equal(await nav.locator('[data-left-pane="tags"]').getAttribute('aria-pressed'),'true');
 assert.equal(await nav.locator('details[data-tag-set="character"]').getAttribute('open'),null);
 assert.equal(await bar.getByRole('button').count(),3);
 assert.equal(await page.locator('.node-preset-explorer-row').count(),1);
 await page.setViewportSize({width:700,height:850});
 await page.waitForTimeout(150);
 assert.equal(await nav.locator('[data-left-pane="tags"]').isVisible(),true);
 assert.ok(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.equal(await nav.locator('[title]').count(),0);assert.deepEqual(errors,[]);
 assert.equal(writes,0,'filtering/navigation must not write files');
 console.log('PASS browser: views, chips AND/remove/Clear, real pills, search, persisted filters/collapsed sets/open view, narrow layout, no writes/engine changes');
}finally{await browser.close();}
