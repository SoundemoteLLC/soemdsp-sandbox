import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const patchFile = process.argv[2];
if (!patchFile) throw new Error('Pass the autorunning patch JSON to test.');
const patch = JSON.parse(fs.readFileSync(patchFile, 'utf8'));
const checkGradient = process.argv.includes('--gradient');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
// Never write: any non-GET API call (saves, overwrite, trash) is refused.
await page.route('**/api/**', (route) => route.request().method() === 'GET' ? route.fallback() : route.fulfill({ status: 400, json: { ok: false, error: 'write blocked in test' } }));
await page.route('**/api/patches/catalog', (route) => route.fulfill({ json: { ok: true,
  patches: [{ slug: 'test/autorun', name: 'Autorun proof', folder: 'Test', url: '/patches/test-preview-autorun.json' }] } }));
await page.route('**/patches/test-preview-autorun.json', (route) => route.fulfill({ json: patch }));
try {
  await page.goto(process.env.SANDBOX_URL || 'http://127.0.0.1:8767/', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'START SANDBOX', exact: true });
  if (await start.isVisible()) await start.click();
  await page.waitForFunction(() => document.body.classList.contains('node-boot-ready'), null, { timeout: 90000 });
  await page.waitForTimeout(800);
  if (process.argv.includes('--builder-playing')) {
    await page.evaluate(async (patch) => {
      saveNodeGraphWorkingPatchToUserSettings = () => {};
      serializeNodeUiDevSettings = () => {};
      scheduleNodeGraphWorkspaceAutosave = () => {};
      commitNodeGraphPatch(patch, {patchDirtyState: 'saved'});
      await setNodeGraphLiveOutputEnabled(true);
      window.builderContextBeforePreview = nodeGraphMvp.live.context;
    }, patch);
    await page.waitForFunction(() => Boolean(nodeGraphMvp.live.node && nodeGraphMvp.live.outputEnabled));
  }
  const before = await page.evaluate(() => {
    saveNodeGraphWorkingPatchToUserSettings = () => {};
    serializeNodeUiDevSettings = () => {};
    scheduleNodeGraphWorkspaceAutosave = () => {};
    return { patch: JSON.stringify(nodeGraphMvp.patch), history: nodeGraphMvp.historyIndex };
  });
  if (checkGradient) {
    await page.evaluate(() => {
      window.previewGradientProof = { plans: [], playheads: [], mainRunning: Boolean(nodeGraphMvp.live.usesWorklet) };
      const create = createNodeGraphLiveWorkletNode;
      createNodeGraphLiveWorkletNode = async (...args) => {
        const node = await create(...args);
        const send = node.port.postMessage.bind(node.port);
        node.port.postMessage = (message, ...rest) => {
          if (message.type === 'setPlan') window.previewGradientProof.plans.push(structuredClone(message.plan));
          return send(message, ...rest);
        };
        node.port.addEventListener('message', (event) => {
          const scope = event.data.type === 'frameBatch' ? event.data.scope : event.data.type === 'scope' ? event.data : null;
          if (!scope) return;
          for (const [id, port, values] of scope.dataPorts || []) {
            if (id === 'gradient-1' && port === 'Playhead') window.previewGradientProof.playheads.push(values[0]);
          }
          // Test-only telemetry drain; never route the preview snapshots to live UI.
          send({ type: 'scopeAck' });
        });
        return node;
      };
    });
  }
  await page.locator('#nodeSettingsViewButton').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerState.loading);
  assert.equal(await page.locator('[data-explorer-tab]').first().getAttribute('data-explorer-tab'), 'control');
  assert.equal(await page.locator('#nodePresetExplorerControlTab').getAttribute('aria-selected'), 'true');
  await page.locator('#nodePresetExplorerFolders').getByRole('button', { name: '📁 Test', exact: true }).click();
  const row = page.locator('.node-preset-explorer-row[data-id="factory:test/autorun"]');
  await row.click();
  await page.locator('#nodePresetExplorerSearch').focus();
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => nodeGraphPresetExplorerPreview.context), null, 'Space in search does not play');
  await page.locator('#nodePresetExplorerSearch').fill('');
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
  if (process.argv.includes('--sustain')) {
    // Regression: Pitched previews held their note for only 120 ms and dropped the keyboard's saved arp latch, so arp
    // and sustained patches gave a blip then silence. Every half second for 4 s must still carry real audio (signal
    // that crosses zero, not a decaying offset).
    const windows = await page.evaluate(async () => {
      const analyser = nodeGraphPresetExplorerPreview.analyser, buffer = new Float32Array(analyser.fftSize), out = [];
      for (let k = 0; k < 8; k++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        analyser.getFloatTimeDomainData(buffer);
        let peak = 0, crossings = 0;
        for (let i = 0; i < buffer.length; i++) {
          peak = Math.max(peak, Math.abs(buffer[i]));
          if (i && (buffer[i] >= 0) !== (buffer[i - 1] >= 0)) crossings++;
        }
        out.push({ peak: Number(peak.toFixed(4)), crossings });
      }
      return out;
    });
    console.log(JSON.stringify({ sustain: windows }));
    assert.ok(windows.every((w) => w.peak > 0.01 && w.crossings > 0), `preview keeps playing: ${JSON.stringify(windows)}`);
  }
  assert.ok(Number.isFinite(audio.rms));
  assert.ok(await page.evaluate(() => !nodeGraphMvp.live.node && !nodeGraphMvp.live.outputEnabled && !nodeGraphMvp.live.inputActive), 'builder is stopped, not ducked');
  if (process.argv.includes('--builder-playing')) {
    assert.equal(await page.evaluate(() => window.builderContextBeforePreview.state), 'closed');
  }
  const scopeBox = await page.locator('#nodePresetExplorerScope').boundingBox();
  const previewBox = await page.locator('.node-preset-explorer-preview').boundingBox();
  assert.ok(Math.abs(scopeBox.height - previewBox.height) < 1, 'scope fills preview height');
  assert.ok(Math.abs(scopeBox.y + scopeBox.height / 2 - previewBox.y - previewBox.height / 2) < 1, 'zero line is centered in preview');
  await page.evaluate(() => {
    window.previewScopeRead = nodeGraphPresetExplorerPreview.analyser.getFloatTimeDomainData;
    nodeGraphPresetExplorerPreview.analyser.getFloatTimeDomainData = (buffer) => buffer.fill(0);
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.locator('.node-preset-explorer-preview').screenshot({path: path.join(process.env.TEMP, 'explorer-scope-zero-centered.png')});
  await page.evaluate(() => { nodeGraphPresetExplorerPreview.analyser.getFloatTimeDomainData = window.previewScopeRead; });
  assert.equal(await row.evaluate((element) => element.classList.contains('is-preview')), true);
  if (checkGradient) {
    const proof = await page.evaluate(() => window.previewGradientProof);
    assert.equal(proof.mainRunning, false, 'main engine remains off');
    const plan = proof.plans[0];
    const lane = plan.gradientLanes.find((entry) => entry.sourceId === 'gradient-1');
    assert.ok(lane && lane.targets.length > 0, 'preview contains its native gradient lanes');
    assert.ok(lane.targets.some((target) => target.nodeId === 'hyperpluck-1' && target.key === 'darkness'
      && Math.max(...target.lut) > Math.min(...target.lut)), 'target LUT contains the saved gradient shape');
    assert.ok(plan.modulations.some((mod) => mod.sourceNode === 'hyperbolicDecay-3' && mod.destinationNode === 'gradient-1'
      && mod.destinationParam === 'playhead'), 'envelope-to-gradient cable is in the preview plan');
    const travel = Math.max(...proof.playheads) - Math.min(...proof.playheads);
    console.log(JSON.stringify({ gradientSnapshots: proof.playheads.length, gradientTravel: travel }));
    assert.ok(proof.playheads.length > 2 && travel > 0.01, 'native gradient playhead moves from the preview envelope');
  }
  const after = await page.evaluate(() => ({ patch: JSON.stringify(nodeGraphMvp.patch), history: nodeGraphMvp.historyIndex }));
  assert.deepEqual(after, before, 'audition must not replace or edit the live patch/history');
  await page.locator('#nodePresetExplorerPreviewPlay').focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !nodeGraphPresetExplorerPreview.context && !nodeGraphPresetExplorerPreview.node
    && nodeGraphPresetExplorerState.scopeFrame === 0 && !nodeGraphMvp.live.node && !nodeGraphMvp.live.outputEnabled);
  assert.equal(await row.evaluate((element) => element.classList.contains('is-preview')), false);
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.waitForFunction(() => Boolean(nodeGraphPresetExplorerPreview.analyser), null, {timeout: 45000});
  assert.equal(await row.evaluate((element) => element.classList.contains('is-preview')), true);
  await page.locator('#nodePresetExplorerPreviewPlay').click();
  await page.waitForFunction(() => !nodeGraphPresetExplorerPreview.context && !nodeGraphMvp.live.node && !nodeGraphMvp.live.outputEnabled);
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(() => !nodeGraphMvp.live.node && !nodeGraphMvp.live.outputEnabled), 'closing Explorer does not restart builder');
  assert.deepEqual(errors, []);
  console.log('PASS preview has native audio, builder context stops, patch/history unchanged, stopping/closing preview never resumes builder');
} finally {
  await browser.close();
}
