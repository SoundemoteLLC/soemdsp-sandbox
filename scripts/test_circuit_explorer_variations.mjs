import assert from 'node:assert/strict';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto('http://127.0.0.1:8767/', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  const before = await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    const state = nodeGraphPresetExplorerState;
    state.factory = [{ slug: 'test/one', name: 'One', folder: 'Test', url: '/fixture.json', variations: Array.from({length: 23}, (_, i) => `v${i}`) },
      { slug: 'test/two', name: 'Two', folder: 'Test', url: '/fixture.json', variations: ['a', 'b'] },
      { slug: 'other/three', name: 'Three', folder: 'Other', url: '/fixture.json' }];
    state.user = []; state.query = ''; state.source = 'both'; state.favoritesOnly = false;
    state.variationMap = {}; state.selectedId = ''; state.folder = '';
    nodeGraphPresetExplorerReadDetail = async () => ({tags: []});
    renderNodeGraphPresetExplorer();
    return JSON.stringify(nodeGraphMvp.patch);
  });
  const strip = page.getByRole('group', {name: 'One variations', exact: true});
  const playBeforeTuning = await page.locator('.node-preset-explorer-play').first().boundingBox();
  const tune = async (key, value) => page.locator(`[data-explorer-icon-tuning="${key}"]`).evaluate((input, value) => {
    input.value = String(value); input.dispatchEvent(new Event('input', {bubbles: true}));
  }, value);
  await tune('playLeft', 72);
  assert.ok(Math.abs((await page.locator('.node-preset-explorer-play').first().boundingBox()).x - playBeforeTuning.x + 60) < 1);
  await tune('playLeft', 20);
  const playAfterTuning = await page.locator('.node-preset-explorer-play').first().boundingBox();
  assert.ok(Math.abs(playAfterTuning.x - playBeforeTuning.x + 8) < 1);
  assert.equal(await page.locator('[data-explorer-icon-tuning="starSize"]').count(), 0);
  const starBefore = await page.locator('.node-preset-explorer-star').first().boundingBox();
  const textBefore = await page.locator('.node-preset-explorer-name').first().boundingBox();
  await tune('starLeft', 6);
  await tune('textLeft', 8);
  assert.ok(Math.abs((await page.locator('.node-preset-explorer-star').first().boundingBox()).x - starBefore.x + 6) < 1);
  assert.ok(Math.abs((await page.locator('.node-preset-explorer-name').first().boundingBox()).x - textBefore.x + 8) < 1);
  assert.equal(await page.locator('.node-preset-explorer-star').first().evaluate((button) => getComputedStyle(button).fontSize), '24px');
  assert.deepEqual(await page.evaluate(() => {
    const saved = nodeGraphPresetExplorerStoredView(); return [saved.starLeft, saved.playLeft, saved.textLeft];
  }), [6, 20, 8]);
  const autoplay = page.locator('#nodePresetExplorerAutoplay');
  const idleDepth = await autoplay.evaluate((button) => getComputedStyle(button).boxShadow);
  const idleRect = await autoplay.boundingBox();
  await autoplay.hover();
  const hoverDepth = await autoplay.evaluate((button) => getComputedStyle(button).boxShadow);
  assert.notEqual(hoverDepth, idleDepth);
  await page.mouse.down();
  const pressDepth = await autoplay.evaluate((button) => getComputedStyle(button).boxShadow);
  assert.notEqual(pressDepth, hoverDepth);
  await page.mouse.up();
  assert.equal(await autoplay.evaluate((button) => getComputedStyle(button).boxShadow), pressDepth);
  assert.deepEqual(await autoplay.boundingBox(), idleRect);
  await autoplay.click();
  assert.equal(await page.locator('.node-preset-explorer-row .node-preset-explorer-star').count(), 3);
  assert.equal(await page.locator('#nodePresetExplorerStar').count(), 0);
  assert.equal(await page.locator('.node-preset-explorer-source').count(), 0);
  assert.ok(await page.evaluate(async () => {
    await document.fonts.load('500 16px Orbitron');
    return document.fonts.check('500 16px Orbitron') && nodeGraphAppFontById('orbitron')?.label === 'Orbitron';
  }));
  assert.equal(await page.locator('.node-preset-explorer-play').count(), 3);
  assert.equal(await page.locator('#nodePresetExplorerPreviewLabel').count(), 0);
  assert.equal(await page.locator('.node-preset-explorer-detail').evaluate((element) => getComputedStyle(element).backgroundColor), 'rgb(28, 37, 43)');
  assert.equal(await page.locator('.node-preset-explorer-preview').evaluate((element) => getComputedStyle(element).backgroundColor), 'rgb(0, 0, 0)');
  assert.equal(await page.locator('.node-preset-explorer-preview-controls label').evaluate((element) => getComputedStyle(element).fontSize), '16px');
  assert.equal(await page.locator('#nodePresetExplorerPreviewPlay').count(), 1);
  await page.locator('#nodePresetExplorerPreviewVolume').evaluate((input) => {
    input.value = '0.4'; input.dispatchEvent(new Event('input', {bubbles: true}));
  });
  assert.equal(await page.evaluate(() => nodeGraphPresetExplorerState.previewVolume), 0.4);
  assert.equal(await strip.isVisible(), true);
  assert.equal(await page.getByRole('group', {name: 'Two variations', exact: true}).isVisible(), true);
  assert.equal(await strip.getByRole('button', {name: 'Variation 0: v0', exact: true}).isVisible(), true);
  await strip.getByRole('button', {name: 'Next variation page'}).click();
  assert.equal(await strip.getByRole('button', {name: 'Variation 10: v10', exact: true}).isVisible(), true);
  await strip.getByRole('button', {name: 'Next variation page'}).click();
  assert.equal(await strip.getByRole('button', {name: 'Variation 22: v22', exact: true}).isVisible(), true);
  assert.equal(await strip.getByRole('button', {name: 'Next variation page'}).isDisabled(), true);
  await strip.getByRole('button', {name: 'Variation 21: v21', exact: true}).click();
  assert.equal(await strip.getByRole('button', {name: 'Variation 21: v21', exact: true}).getAttribute('aria-pressed'), 'true');
  const oneRow = page.locator('.node-preset-explorer-row[data-id="factory:test/one"]');
  await oneRow.getByRole('button', {name: 'Favorite One', exact: true}).click();
  assert.equal(await oneRow.getByRole('button', {name: 'Favorite One', exact: true}).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#nodePresetExplorerFavorites').textContent(), 'Star');
  await page.locator('#nodePresetExplorerFavorites').click();
  assert.equal(await page.locator('.node-preset-explorer-row').count(), 1);
  await page.locator('#nodePresetExplorerFavorites').click();
  const order = await oneRow.evaluate((row) => [...row.children].filter((child) => getComputedStyle(child).display !== 'none').slice(0, 3).map((child) => child.className));
  assert.deepEqual(order, ['node-preset-explorer-star', 'node-preset-explorer-play', 'node-preset-explorer-name']);
  await page.locator('#nodePresetExplorerFolders').getByRole('button', {name: '📁 Other', exact: true}).click();
  assert.equal(await page.locator('.node-preset-explorer-row').count(), 1);
  await page.locator('#nodePresetExplorerFolders').getByRole('button', {name: '📂 Top Level', exact: true}).click();
  assert.equal(await strip.isVisible(), true);
  await page.screenshot({ path: path.join(process.env.TEMP, 'circuit-explorer-layout-desktop.png') });
  const buttonsFit = () => [...document.querySelectorAll('.node-preset-explorer button')]
    .filter((button) => button.getClientRects().length)
    .every((button) => button.scrollWidth <= button.clientWidth + 1);
  assert.ok(await page.evaluate(buttonsFit), 'desktop button labels fit');
  await page.setViewportSize({width: 390, height: 844});
  assert.ok(await page.evaluate(() => document.getElementById('nodePresetsPage').scrollWidth <= window.innerWidth));
  assert.ok(await page.evaluate(buttonsFit), 'mobile button labels fit');
  await page.screenshot({ path: path.join(process.env.TEMP, 'circuit-explorer-layout-mobile.png') });
  assert.equal(await page.evaluate(() => JSON.stringify(nodeGraphMvp.patch)), before);
  assert.deepEqual(errors, []);
  console.log('PASS persistent variation strips, zero-based pages, selection, folder filtering, desktop/mobile fit, unchanged circuit');
} finally { await browser.close(); }
