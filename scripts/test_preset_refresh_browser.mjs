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
  await page.getByRole('button', { name: 'START SANDBOX', exact: true }).click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
  });
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading && nodeGraphPresetExplorerState.catalogFromDisk);
  assert.ok(await page.evaluate(() => ['hyperpluck/starter_pluck2', 'hyperpluck/strange arp pluck', 'hyperpluck/strange arp pluck soft']
    .every((slug) => nodeGraphPresetExplorerState.factory.some((entry) => entry.slug === slug))));
  const serial = await page.evaluate(() => nodeGraphPresetExplorerState.refreshSerial);
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.waitForFunction((before) => !nodeGraphPresetExplorerState.loading && nodeGraphPresetExplorerState.refreshSerial > before, serial);
  assert.match(await page.locator('#nodePresetExplorerStatus').innerText(), /Refreshed/);
  await page.locator('#nodePresetExplorerSearch').fill('hyperpluck/strange arp pluck');
  await page.locator('#nodePresetExplorerFolders').getByRole('button', { name: '📁 hyperpluck', exact: true }).click();
  await page.locator('.node-preset-explorer-row[data-id="factory:hyperpluck/strange arp pluck"]').click();
  await page.locator('#nodePresetExplorerTextTab').click();
  await page.waitForFunction(() => document.querySelector('#nodePresetExplorerText .json-token-key'));
  const check = await page.evaluate(() => {
    const host = document.getElementById('nodePresetExplorerText');
    const gutter = host.querySelector('.node-preset-explorer-line-numbers');
    const code = host.querySelector('code');
    const lines = code.textContent.split('\n').length;
    return { lines, numbers: gutter.textContent.split('\n').length,
      last: Number(gutter.textContent.split('\n').at(-1)),
      codeHeight: getComputedStyle(code).lineHeight, gutterHeight: getComputedStyle(gutter).lineHeight,
      editable: code.isContentEditable, keys: host.querySelectorAll('.json-token-key').length,
      strings: host.querySelectorAll('.json-token-string').length,
      nativePreview: Boolean(nodeGraphPresetExplorerPreview.context), frames: nodeGraphPresetExplorerState.scopeFrame,
      parsed: Boolean(JSON.parse(code.textContent).nodes) };
  });
  assert.equal(check.lines, check.numbers);
  assert.equal(check.lines, check.last);
  assert.equal(check.codeHeight, check.gutterHeight);
  assert.ok(check.keys && check.strings && check.parsed);
  assert.equal(check.editable, false);
  assert.equal(check.nativePreview, false);
  assert.equal(check.frames, 0);
  await page.screenshot({ path: path.join(process.env.TEMP, 'preset-refresh-code-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.getElementById('nodePresetsPage').scrollWidth <= window.innerWidth));
  await page.screenshot({ path: path.join(process.env.TEMP, 'preset-refresh-code-mobile.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#nodePresetsPage').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('PASS real local catalog discovers three recent Hyperpluck files; Refresh rescans; numbered shared syntax colors match actual JSON; idle no scope/engine; desktop/mobile bounds; Escape; no page errors');
} finally {
  await browser.close();
}
