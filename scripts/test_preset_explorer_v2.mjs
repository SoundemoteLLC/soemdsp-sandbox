import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'patches/hyperpluck/starter pluck.json'), 'utf8'));
fixture.info = { ...fixture.info, name: 'Explorer fixture', tags: ['pluck', 'test-tag'] };
const rows = Array.from({ length: 300 }, (_, i) => ({ slug: `test-${i}`, name: `Test ${String(i).padStart(3, '0')}`,
  url: `/patches/explorer-test-${i}.json`, folder: i < 3 ? 'Acoustic' : '' }));
await page.route('**/patches/index.json', (route) => route.fulfill({ json: { patches: rows } }));
await page.route('**/api/patches/catalog', (route) => route.fulfill({ json: { ok: true, patches: rows } }));
await page.route('**/patches/explorer-test-*.json', (route) => route.fulfill({ json: fixture }));
await page.route('**/api/patches', (route) => route.fulfill({ json: { ok: true, patches: [{ filename: 'Mine.json', name: 'Mine' }] } }));
await page.route('**/api/patches/file?*', (route) => route.fulfill({ json: fixture }));
try {
  await page.goto((process.env.SANDBOX_URL || 'http://127.0.0.1:8766/') + '?mode=circuitbuilder', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 120000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
  });
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading && nodeGraphPresetExplorerState.factory.length === 300);
  const panel = page.locator('#nodePresetsPage');
  const box = await panel.boundingBox();
  assert.equal(Math.round(box.width), 1440);
  assert.ok(box.height > 700);
  assert.ok(await page.locator('.node-preset-explorer-row').count() < 30, 'only viewport rows mount');
  assert.equal(await page.locator('.node-preset-explorer-thumb').count(), 0);
  assert.equal(await panel.locator('[title]').count(), 0);
  await page.locator('.node-preset-explorer-row').filter({ hasText: 'Acoustic' }).click();
  const row = page.locator('.node-preset-explorer-row[data-id="factory:test-0"]');
  await row.click();
  await page.locator('#nodePresetExplorerTextTab').click();
  await page.waitForFunction(() => document.getElementById('nodePresetExplorerText').textContent.includes('test-tag'));
  assert.equal(await row.locator('.node-preset-explorer-source').count(), 1);
  assert.equal(await row.locator('.node-preset-explorer-source').innerText(), 'Factory');
  assert.equal(await row.locator('.node-preset-explorer-tags').innerText(), 'pluck · test-tag');
  const before = await page.evaluate(() => JSON.stringify(nodeGraphMvp.patch));
  await row.locator('.node-preset-explorer-star').click();
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_FAVORITES_KEY)).includes('factory:test-0')));
  await page.locator('#nodePresetExplorerFavorites').click();
  assert.equal(await page.locator('.node-preset-explorer-row[data-id^="factory:"]').count(), 1);
  await page.locator('#nodePresetExplorerPerformanceTab').click();
  assert.match(await page.locator('#nodePresetExplorerPerformance').innerText(), /loaded preset/);
  assert.equal(await page.evaluate(() => JSON.stringify(nodeGraphMvp.patch)), before, 'browse/favorite/tab does not load a patch');
  await page.locator('#nodePresetExplorerTextTab').click();
  await page.evaluate((patch) => {
    commitNodeGraphPatch(loadNodeGraphPatchFromObject(patch), { record: false, status: 'Explorer test' });
    nodeGraphPresetExplorerMarkLive(nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems()));
  }, fixture);
  await page.locator('#nodePresetExplorerPerformanceTab').click();
  await page.waitForFunction(() => document.getElementById('nodeScreenSoloStage')?.parentElement?.id === 'nodePresetExplorerPerformance');
  assert.ok(await page.locator('#nodePresetExplorerPerformance .node-layout-canvas-tile').count() > 0);
  await page.locator('#nodePresetExplorerTextTab').click();
  assert.equal(await page.evaluate(() => nodeGraphPresetExplorerState.performanceStage), null);
  assert.equal(await page.evaluate(() => nodeGraphLayoutCanvasMode()), 'off');
  // Existing audition is reused; this creates no additional engine implementation.
  await row.locator('.node-preset-explorer-play').click();
  await page.waitForFunction(() => nodeGraphPresetExplorerPreview.analyser && !document.getElementById('nodePresetExplorerScope').hidden, null, { timeout: 60000 });
  assert.ok(await page.evaluate(() => nodeGraphPresetExplorerState.scopeFrame > 0));
  await row.locator('.node-preset-explorer-play').click();
  await page.waitForFunction(() => nodeGraphPresetExplorerState.scopeFrame === 0 && !nodeGraphPresetExplorerPreview.context);
  await page.screenshot({ path: path.join(process.env.TEMP || root, 'preset-explorer-v2-desktop.png') });
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  await page.locator('#nodeSettingsViewButton').click();
  assert.equal(await panel.isVisible(), false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  assert.equal(await page.evaluate(() => document.getElementById('nodePresetsPage').scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: path.join(process.env.TEMP || root, 'preset-explorer-v2-mobile.png') });
  assert.deepEqual(errors, []);
  console.log('PASS fullscreen/book/Esc, virtualization, real tags, favorites/filter, readonly text, loaded-only shared Performance, preview-only GPU scope, mobile bounds; no page errors');
} catch (error) {
  console.error('Page errors:', errors);
  console.error(await page.evaluate(() => ({ boot: document.body.dataset.nodeBootFinished, ready: document.body.className,
    explorer: document.getElementById('nodePresetsPage')?.hidden, status: document.getElementById('nodePresetExplorerStatus')?.textContent })));
  await page.screenshot({ path: path.join(process.env.TEMP || root, 'preset-explorer-v2-failure.png') });
  throw error;
} finally {
  await browser.close();
}
