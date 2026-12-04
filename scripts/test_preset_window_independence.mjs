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
  await rocket.click();
  assert.equal(await explorer.isVisible(), false, 'rocket reveals the floating window, rather than operating on Explorer');
  assert.equal(await center.isVisible(), true);
  assert.deepEqual(await seat(), before);
  await book.click();
  await page.locator('#nodePresetsPageClose').click();
  assert.deepEqual(await seat(), before);
  await book.click();
  await page.evaluate(() => openNodeGraphUnifiedWindowPage('moduleBrowser'));
  assert.equal(await explorer.isVisible(), false, 'other floating-window actions dismiss fullscreen overlay');
  await page.evaluate(() => openNodeGraphUnifiedWindowPage('commandCenter'));
  assert.equal(await center.isVisible(), true);
  await page.screenshot({ path: path.join(process.env.TEMP, 'preset-command-center-restored.png') });
  assert.deepEqual(errors, []);
  console.log('PASS stale last-page recovery; independent book/close/Escape; Command Center page, seat and dock state unchanged; rocket reveals Command Center; other unified pages dismiss overlay; no page errors');
} finally {
  await browser.close();
}
