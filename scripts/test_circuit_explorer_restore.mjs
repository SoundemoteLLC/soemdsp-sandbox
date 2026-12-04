import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1280, height: 900}, serviceWorkers: 'block'});
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.route('**/api/patches/catalog', (route) => route.fulfill({json: {ok: true, patches:
  Array.from({length: 60}, (_, i) => ({slug: `test/item${i}`, name: `Item ${i}`, folder: 'Test',
    url: '/patches/test.json', variations: Array.from({length: 13}, (_, j) => `v${j}`)}))}}));
await page.route('**/patches/test.json', (route) => route.fulfill({json: {nodes: [], connections: []}}));
const boot = async () => {
  const start = page.getByRole('button', {name: 'START SANDBOX', exact: true});
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, {timeout: 90000});
};
try {
  await page.goto('http://127.0.0.1:8767/', {waitUntil: 'domcontentloaded'});
  await boot();
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  await page.evaluate(() => {
    const s = nodeGraphPresetExplorerState;
    s.folder = 'Test'; s.selectedId = 'variation:item20:v12'; s.tab = 'text';
    s.query = 'Item'; s.previewVolume = 0.37; s.variationPages['factory:test/item20'] = 1;
    renderNodeGraphPresetExplorer();
    document.getElementById('nodePresetExplorerList').scrollTop = 700;
    nodeGraphPresetExplorerPersistView();
  });
  await page.reload({waitUntil: 'domcontentloaded'});
  await boot();
  await page.waitForFunction(() => !document.getElementById('nodePresetsPage').hidden
    && !nodeGraphPresetExplorerState.loading && document.getElementById('nodePresetExplorerList').scrollTop === 700);
  const restored = await page.evaluate(() => {
    const s = nodeGraphPresetExplorerState;
    return [s.folder, s.selectedId, s.tab, s.query, s.previewVolume, s.variationPages['factory:test/item20']];
  });
  assert.deepEqual(restored, ['Test', 'variation:item20:v12', 'text', 'Item', 0.37, 1]);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => nodeGraphPresetExplorerStoredView().open), false);
  assert.deepEqual(errors, []);
  console.log('PASS refresh restores Explorer open/folder/selection/tab/query/volume/variation page/scroll; Escape persists closed');
} finally { await browser.close(); }
