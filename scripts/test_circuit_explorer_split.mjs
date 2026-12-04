import assert from 'node:assert/strict';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto(process.env.SANDBOX_URL || 'http://127.0.0.1:8767/', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  const original = await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    return JSON.stringify(nodeGraphMvp.patch);
  });
  await page.getByRole('button', { name: 'Circuit Explorer', exact: true }).or(page.getByRole('checkbox', { name: 'Circuit Explorer', exact: true })).click();
  const panel = page.getByRole('dialog', { name: 'Circuit Explorer', exact: true });
  assert.equal(await panel.isVisible(), true);
  const folderSplit = page.getByRole('separator', { name: 'Folder column width', exact: true });
  const folders = page.locator('#nodePresetExplorerFolders');
  const assertHeadingAligned = async () => {
    const heading = await page.locator('.node-preset-explorer-toolbar > strong').boundingBox();
    const handle = await folderSplit.boundingBox();
    assert.ok(Math.abs(heading.x + heading.width - handle.x - handle.width / 2) <= 1,
      'heading divider aligns with the resize handle center');
  };
  await assertHeadingAligned();
  const folderBefore = await folders.boundingBox();
  const folderHandle = await folderSplit.boundingBox();
  await page.mouse.move(folderHandle.x + folderHandle.width / 2, folderHandle.y + 50);
  await page.mouse.down();
  await page.mouse.move(folderHandle.x + folderHandle.width / 2 + 90, folderHandle.y + 50, { steps: 8 });
  await page.mouse.up();
  assert.ok(Math.abs((await folders.boundingBox()).width - folderBefore.width - 90) < 2);
  await assertHeadingAligned();
  assert.equal(await page.evaluate(() => nodeGraphPresetExplorerStoredFolderWidth()), 290);
  await folderSplit.press('ArrowLeft');
  assert.equal(await folderSplit.getAttribute('aria-valuenow'), '286');
  await folderSplit.dblclick();
  assert.equal(await folderSplit.getAttribute('aria-valuenow'), '200');
  const split = page.getByRole('separator', { name: 'Circuit list and preview width', exact: true });
  const list = page.locator('#nodePresetExplorerList');
  const preview = page.locator('.node-preset-explorer-detail');
  const before = { list: await list.boundingBox(), preview: await preview.boundingBox(), split: await split.boundingBox() };
  await page.mouse.move(before.split.x + before.split.width / 2, before.split.y + 40);
  await page.mouse.down();
  await page.mouse.move(before.split.x + before.split.width / 2 + 140, before.split.y + 40, { steps: 10 });
  await page.mouse.up();
  const after = { list: await list.boundingBox(), preview: await preview.boundingBox() };
  assert.ok(Math.abs(after.list.width - before.list.width - 140) < 2);
  assert.ok(Math.abs(after.preview.width - before.preview.width + 140) < 2);
  const saved = await page.evaluate(() => ({ stored: nodeGraphPresetExplorerStoredSplit(), active: nodeGraphPresetExplorerState.split }));
  assert.equal(saved.stored, saved.active);
  await split.press('ArrowLeft');
  assert.ok(Number(await split.getAttribute('aria-valuenow')) < Math.round(saved.active));
  await split.press('Home');
  assert.equal(await split.getAttribute('aria-valuenow'), '15');
  await split.press('End');
  assert.equal(await split.getAttribute('aria-valuenow'), '85');
  await split.dblclick();
  assert.equal(await split.getAttribute('aria-valuenow'), '60');
  assert.equal(await page.evaluate(() => JSON.stringify(nodeGraphMvp.patch)), original);
  await page.screenshot({ path: path.join(process.env.TEMP, 'circuit-explorer-split-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await split.isVisible(), false);
  assert.equal(await folderSplit.isVisible(), true);
  await assertHeadingAligned();
  assert.ok((await preview.boundingBox()).y > (await list.boundingBox()).y);
  assert.equal(await page.evaluate(() => document.getElementById('nodePresetsPage').scrollWidth <= window.innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('PASS Circuit Explorer name/book, pointer split geometry, saved ratio, keyboard/min/max/reset, unchanged patch, stacked mobile, no page errors');
} finally {
  await browser.close();
}
