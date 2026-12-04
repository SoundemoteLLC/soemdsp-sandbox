import assert from 'node:assert/strict';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto((process.env.SANDBOX_URL || 'http://127.0.0.1:8767/') + '?mode=circuitbuilder', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    nodeGraphMvp.unifiedWindowLastPage = 'presets';
    nodeGraphMvp.unifiedWindowPage = 'presets';
    nodeGraphMvp.unifiedWindowPresentation = 'closed';
  });
  const rocket = page.locator('#nodeCommandCenterButton');
  const book = page.locator('#nodeSettingsViewButton');
  const center = page.locator('#nodeSceneContextMenu');
  const explorer = page.locator('#nodePresetsPage');
  await rocket.click();
  assert.equal(await center.isVisible(), true, 'rocket recovers from stale presets last-page state');
  assert.equal(await explorer.isVisible(), false);
  const seat = () => page.evaluate(() => ({
    page: nodeGraphMvp.unifiedWindowPage, last: nodeGraphMvp.unifiedWindowLastPage,
    presentation: nodeGraphMvp.unifiedWindowPresentation,
    position: nodeGraphMvp.unifiedWindowPosition, size: nodeGraphMvp.unifiedWindowSize,
    rect: document.getElementById('nodeSceneContextMenu').getBoundingClientRect().toJSON(),
  }));
  const before = await seat();
  await book.click();
  assert.equal(await explorer.isVisible(), true);
  assert.deepEqual(await seat(), before, 'opening Explorer does not select, close, dock, move or resize Command Center');
  assert.equal(await page.locator('[data-unified-page="presets"]').count(), 0);
  assert.equal(await explorer.locator('.node-unified-window-nav-host').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await explorer.isVisible(), false);
  assert.equal(await center.isVisible(), true);
  assert.deepEqual(await seat(), before);
  await book.click();
  const overlayBox = await explorer.boundingBox();
  const rows = await page.evaluate(() => ({ first: document.querySelector('.node-view-tabs').getBoundingClientRect().bottom,
    toolbar: document.querySelector('.node-view-toolbar').getBoundingClientRect().bottom }));
  assert.ok(Math.abs(overlayBox.y - rows.first) < 1);
  assert.ok(overlayBox.y < rows.toolbar, 'Explorer covers second toolbar row');
  await page.evaluate(() => setNodeGraphCommandCenterPresentation('closed'));
  assert.equal(await explorer.isVisible(), true);
  await rocket.click();
  assert.equal(await explorer.isVisible(), true, 'rocket opens Command Center without dismissing Explorer');
  assert.equal(await center.isVisible(), true);
  const onTop = () => page.evaluate(() => {
    const el = document.getElementById('nodeSceneContextMenu');
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + Math.min(100, r.width / 2), r.y + 60));
  });
  assert.equal(await onTop(), true, 'Command Center receives hits above Explorer');
  await page.evaluate(() => setNodeGraphCommandCenterPresentation('embedLeft'));
  assert.equal(await onTop(), true, 'docked parent stacking also clears Explorer');
  await page.evaluate(() => setNodeGraphCommandCenterPresentation('float'));
  assert.equal(await onTop(), true);
  const drag = await center.locator('.scene-context-drag-handle').first().boundingBox();
  const oldBox = await center.boundingBox();
  await page.mouse.move(drag.x + drag.width / 2, drag.y + drag.height / 2);
  await page.mouse.down();
  await page.mouse.move(drag.x + drag.width / 2 + 120, drag.y + drag.height / 2 + 40, { steps: 8 });
  await page.mouse.up();
  assert.ok((await center.boundingBox()).x > oldBox.x + 80, 'floating Command Center drags across Explorer');
  assert.equal(await explorer.isVisible(), true);
  await page.locator('#nodePresetsPageClose').click();
  assert.equal(await center.isVisible(), true);
  await book.click();
  await page.evaluate(() => openNodeGraphUnifiedWindowPage('moduleBrowser'));
  assert.equal(await explorer.isVisible(), true, 'shared floating pages also preserve Explorer');
  await page.evaluate(() => openNodeGraphUnifiedWindowPage('commandCenter'));
  assert.equal(await center.isVisible(), true);
  await page.screenshot({ path: path.join(process.env.TEMP, 'preset-command-center-restored.png') });
  assert.deepEqual(errors, []);
  console.log('PASS stale-state recovery; independent book/Escape; first-row alignment; floating/docked hit testing above Explorer; actual Command Center drag; simultaneous shared pages; no page errors');
} finally {
  await browser.close();
}
