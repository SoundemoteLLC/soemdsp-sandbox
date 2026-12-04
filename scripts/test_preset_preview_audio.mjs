import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const patchFile = process.argv[2];
if (!patchFile) throw new Error('Pass the autorunning patch JSON to test.');
const patch = JSON.parse(fs.readFileSync(patchFile, 'utf8'));
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.route('**/api/patches/catalog', (route) => route.fulfill({ json: { ok: true,
  patches: [{ slug: 'test/autorun', name: 'Autorun proof', folder: 'Test', url: '/patches/test-preview-autorun.json' }] } }));
await page.route('**/patches/test-preview-autorun.json', (route) => route.fulfill({ json: patch }));
try {
  await page.goto(process.env.SANDBOX_URL || 'http://127.0.0.1:8767/', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    return { patch: JSON.stringify(nodeGraphMvp.patch), history: nodeGraphMvp.historyIndex };
  });
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  assert.equal(await page.locator('[data-explorer-tab]').first().getAttribute('data-explorer-tab'), 'performance');
  assert.equal(await page.locator('#nodePresetExplorerPerformanceTab').getAttribute('aria-selected'), 'true');
  await page.locator('.node-preset-explorer-row[data-id="folder:Test"]').click();
  const row = page.locator('.node-preset-explorer-row[data-id="factory:test/autorun"]');
  await row.click();
  await row.locator('.node-preset-explorer-play').click();
  await page.waitForFunction(() => nodeGraphPresetExplorerPreview.analyser || !nodeGraphPresetExplorerState.statusOk,
    null, { timeout: 45000 });
  const audio = await page.evaluate(async () => {
    const preview = nodeGraphPresetExplorerPreview;
    const analyser = preview.analyser;
    if (!analyser) return { status: nodeGraphPresetExplorerState.status, peak: 0 };
    const buffer = new Float32Array(analyser.fftSize);
    let peak = 0;
    let energy = 0;
    let samples = 0;
    for (let frame = 0; frame < 60; frame++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      analyser.getFloatTimeDomainData(buffer);
      for (const value of buffer) { peak = Math.max(peak, Math.abs(value)); energy += value * value; samples++; }
    }
    return { peak, rms: Math.sqrt(energy / samples), status: nodeGraphPresetExplorerState.status,
      state: preview.context.state, time: preview.context.currentTime };
  });
  console.log(JSON.stringify(audio));
  assert.ok(audio.peak > 0.00001, `Preview must produce actual audio: ${JSON.stringify(audio)}`);
  assert.ok(Number.isFinite(audio.rms));
  const after = await page.evaluate(() => ({ patch: JSON.stringify(nodeGraphMvp.patch), history: nodeGraphMvp.historyIndex }));
  assert.deepEqual(after, before, 'audition must not replace or edit the live patch/history');
  await row.locator('.node-preset-explorer-play').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerPreview.context && !nodeGraphPresetExplorerPreview.node
    && nodeGraphPresetExplorerState.scopeFrame === 0 && !nodeGraphMvp.live.previewDuck);
  assert.deepEqual(errors, []);
  console.log('PASS autorunning preset has measurable native audio, live patch/history untouched, Stop releases preview and restores live output');
} finally {
  await browser.close();
}
