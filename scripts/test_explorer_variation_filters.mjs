import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({console});
vm.runInContext(fs.readFileSync('public/node-graph-patch-normalizers.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('public/node-graph-presets-page.js', 'utf8'), context);
vm.runInContext(`
  const state = nodeGraphPresetExplorerState;
  state.favoritesOnly = true;
  state.favorites = new Set(['factory:test/dsf']);
  const items = nodeGraphPresetExplorerAttachVariations(
    nodeGraphPresetExplorerBuildItems([
      {slug:'test/dsf', name:'dsf', folder:'test', variationEntries:[
        {name:'1', source:'user'}, {name:'2', source:'user'}]},
      {slug:'test/other', name:'Other', folder:'test'}
    ], []), {});
  globalThis.filtered = source => nodeGraphPresetExplorerFilterItems(items, '', source);
`, context);
for (const source of ['both', 'factory']) {
  const rows = context.filtered(source);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].children.length, 1, 'unfavorited circuits remain hidden');
  const circuit = rows[0].children[0];
  assert.equal(circuit.name, 'dsf');
  assert.deepEqual(Array.from(circuit.variationItems, item => item.name), ['1', '2'],
    'favorited circuit retains all its unfavorited user variations');
}
vm.runInContext('state.favoritesOnly = false;', context);
assert.equal(context.filtered('user')[0].children[0].variationItems.length, 2,
  'User view retains the factory parent containing user variations');
console.log('PASS favorite circuits keep their full variation strip; Factory/User preserve mixed-source groups');

if (process.argv.includes('--browser')) {
  const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({channel:'chrome', headless:true,
    args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.goto('http://127.0.0.1:8767/', {waitUntil:'domcontentloaded'});
    const start = page.getByRole('button', {name:'START SANDBOX', exact:true});
    if (await start.isVisible()) await start.click();
    await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, {timeout:90000});
    await page.locator('#nodeSettingsViewButton').click();
    await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
    await page.evaluate(() => {
      saveNodeGraphWorkingPatchToUserSettings = () => {};
      serializeNodeUiDevSettings = () => {};
      const state = nodeGraphPresetExplorerState;
      state.source = 'factory'; state.query = ''; state.folder = 'demo_patches';
      state.favoritesOnly = true; state.favorites = new Set(['factory:demo_patches/dsf']);
      renderNodeGraphPresetExplorer();
    });
    await page.locator('.node-preset-explorer-row[data-id="factory:demo_patches/dsf"]').click();
    const strip = page.locator('#nodePresetExplorerVariationGrid');
    await strip.waitFor({state:'visible'});
    const count = await page.evaluate(() => nodeGraphPresetExplorerState.factory
      .find(item => item.slug === 'demo_patches/dsf').variationEntries.length);
    assert.ok(count > 0, 'real DSF has saved variations');
    assert.deepEqual(await strip.locator('button:enabled > span:first-child').allTextContents(),
      Array.from({length: Math.min(10, count + 1)}, (_, i) => String(i)));
    console.log('PASS browser: real DSF saved variations visible with favorites and Factory filters enabled');
  } finally {await browser.close();}
}
