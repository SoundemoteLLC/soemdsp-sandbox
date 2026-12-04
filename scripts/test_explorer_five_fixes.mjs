import assert from 'node:assert/strict';
import fs from 'node:fs';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const patch = JSON.parse(fs.readFileSync('patches/demo_patches/analoghorror.json', 'utf8'));
const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1440, height: 960}, serviceWorkers: 'block'});
await page.route('**/api/**', route => route.request().method() === 'GET' ? route.continue() : route.fulfill({status: 500,json: {ok:false,error:'Unmocked write blocked'}}));
const errors = [], writes = [];
let variation = null;
page.on('pageerror', (error) => errors.push(error.message));
await page.route('**/api/patches/catalog', (route) => route.fulfill({json: {ok: true, patches: [{slug: 'demo_patches/analoghorror', name: 'Analog Horror', folder: 'demo_patches', url: '/test-horror.json',
  variationEntries: variation ? [{name: '01', source: 'user'}] : []}]}}));
await page.route('**/test-horror.json', (route) => route.fulfill({json: patch}));
await page.route('**/api/patches/meta?**', (route) => route.fulfill({json: {ok: true, filename: new URL(route.request().url()).searchParams.get('filename'), mtimeMs: 123456, bytes: 50}}));
await page.route('**/api/patches/overwrite?**', (route) => {
  writes.push({url: route.request().url(), patch: route.request().postDataJSON()});
  return route.fulfill({json: {ok: true, filename: 'demo_patches/analoghorror.json', mtimeMs: 123457, bytes: 51}});
});
await page.route('**/api/variations?**', (route) => route.fulfill({json: {ok: true, variations: variation ? [{name: '01', source: 'user'}] : []}}));
await page.route('**/api/variations/save?**', (route) => {
  variation = route.request().postDataJSON();
  assert.equal(new URL(route.request().url()).searchParams.has('overwrite'), false);
  return route.fulfill({json: {ok: true, name: '01'}});
});
await page.route('**/api/variations/file?**', (route) => route.fulfill({json: variation}));
await page.route('**/api/variations/remove?**', (route) => {
  variation = null;
  return route.fulfill({json: {ok: true}});
});
try {
  await page.goto('http://127.0.0.1:8767/', {waitUntil: 'domcontentloaded'});
  const start = page.getByRole('button', {name: 'START SANDBOX', exact: true});
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, {timeout: 90000});
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    nodeGraphMvp.currentSavedPatchFilename = 'do-not-overwrite.json';
    nodeGraphMvp.patchFileHandle = {kind: 'file', name: 'do-not-overwrite.json'};
  });
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  await page.locator('[data-explorer-action="load"]').evaluate(() => {
    nodeGraphPresetExplorerState.selectedId = 'factory:demo_patches/analoghorror';
    renderNodeGraphPresetExplorer();
  });
  await page.locator('[data-explorer-action="load"]').click();
  await page.getByRole('button', {name: 'Confirm Load', exact: true}).click();
  await page.waitForFunction(() => nodeGraphMvp.currentSavedPatchFilename === 'demo_patches/analoghorror.json');
  assert.equal(await page.locator('#nodePresetsPage').isVisible(), true);
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => document.getElementById('nodePresetsPage').hidden);
  assert.equal(await page.evaluate(() => nodeGraphMvp.currentSavedPatchFilename), 'demo_patches/analoghorror.json');
  await page.evaluate(() => {setNodeGraphIoView('A'); frameNodeGraphPatchViewAfterLoad();});
  await page.waitForFunction(() => (nodeGraphGlGraphState.chrome?.labels || []).some((label) => label.id === 'namedPortalIn-1' && label.alwaysVisible), null, {timeout: 15000});
  await page.evaluate(() => {
    nodeGraphMvp.patch.nodes.find((node) => node.type === 'output').params.volume = -7;
    setNodeGraphPatchDirtyState('edited');
  });
  assert.equal(await page.evaluate(() => overwriteNodeGraphOriginalPatch()), true);
  assert.equal(await page.evaluate(() => nodeGraphMvp.patchDirtyState), 'saved');
  assert.equal(await page.locator('#nodeHeaderPatchTitle').evaluate((element) => element.classList.contains('is-edited')), false);
  assert.equal(writes.length, 1);
  assert.equal(new URL(writes[0].url).searchParams.get('filename'), 'demo_patches/analoghorror.json');
  assert.equal(new URL(writes[0].url).searchParams.get('source'), 'factory');
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  await page.evaluate(() => nodeGraphShowPatchLoadFault({message: 'Expected test fault'}));
  assert.equal(await page.evaluate(() => document.getElementById('nodePatchLoadFault').contains(document.activeElement)), true);
  const modal = await page.locator('.node-patch-load-fault-panel').boundingBox();
  assert.ok(await page.evaluate(({x,y}) => document.elementFromPoint(x,y)?.closest('#nodePatchLoadFault') != null, {x: modal.x + 10, y: modal.y + 10}));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#nodePresetsPage').isVisible(), true);
  await page.evaluate(async () => {
    nodeGraphPresetExplorerState.editMode = true;
    nodeGraphPresetExplorerState.name = 'Analog Horror';
    const items = nodeGraphPresetExplorerAllItems();
    await nodeGraphPresetExplorerSaveVariation(nodeGraphPresetExplorerFindItem(items, 'factory:demo_patches/analoghorror'), items);
  });
  assert.equal(variation.nodes.find((node) => node.type === 'output').params.volume, -7);
  const slots = page.locator('#nodePresetExplorerVariationGrid');
  assert.equal(await slots.getByRole('button', {name: 'Original 0: pitched', exact: true}).locator('span').first().textContent(), '0');
  assert.equal(await slots.getByRole('button', {name: 'Variation 1: pitched', exact: true}).locator('span').first().textContent(), '1');
  assert.equal(await page.evaluate(() => nodeGraphMvp.currentSavedPatchFilename), 'analoghorror__variations/analoghorror__01.json');
  await page.evaluate(() => nodeGraphPresetExplorerRefresh());
  assert.equal(await slots.isVisible(), true);
  const remove = page.locator('[data-explorer-action="delete-variation"]');
  assert.equal(await remove.isEnabled(), true);
  await remove.click();
  assert.ok(variation, 'delete requires confirmation');
  await remove.click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading && nodeGraphPresetExplorerState.selectedId === '');
  assert.equal(variation, null);
  assert.equal(await page.evaluate(() => nodeGraphMvp.currentSavedPatchFilename), '');
  assert.equal(writes.length, 1, 'deleting variation does not overwrite original');
  assert.deepEqual(errors, []);
  console.log('PASS portal labels, full-path overwrite/dirty reset, confirmed load stays open, modal stacking/focus, original 0/new variation 1 and refresh');
} finally {await browser.close();}
