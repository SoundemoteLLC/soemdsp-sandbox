import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const source = fs.readFileSync('public/node-graph-presets-page.js','utf8');
const start = source.indexOf('  const redrawDiagram =');
const end = source.indexOf('  window.addEventListener("resize"',start);
assert.ok(start >= 0 && end > start);
const binding = source.slice(start,end);
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage();
  await page.setContent('<canvas id="nodePresetExplorerCircuitCanvas" width="600" height="400" style="touch-action:none"></canvas>');
  await page.evaluate(binding=>{
    const diagram = document.querySelector('canvas');
    diagram._circuitView={x:0,y:0,zoom:1};
    window.nodeGraphPresetExplorerRenderDetail=()=>{window.draws=(window.draws||0)+1;};
    eval(binding);
  },binding);
  const diagram=page.locator('canvas');
  for(const button of ['left','middle']) {
    const before=await diagram.evaluate(c=>({...c._circuitView}));
    await page.mouse.move(100,100);await page.mouse.down({button});
    await page.mouse.move(140,120);await page.mouse.up({button});
    const after=await diagram.evaluate(c=>({...c._circuitView}));
    assert.equal(after.x,before.x-40);assert.equal(after.y,before.y-20);
    assert.equal(await diagram.evaluate(c=>c._circuitDrag),null);
  }
  const before=await diagram.evaluate(c=>({...c._circuitView}));
  await page.mouse.move(200,150);await page.mouse.wheel(0,-100);
  await page.waitForFunction(zoom=>document.querySelector('canvas')._circuitView.zoom>zoom,before.zoom);
  const box=await diagram.boundingBox(), after=await diagram.evaluate(c=>({...c._circuitView}));
  assert.ok(Math.abs(before.x+(200-box.x)/before.zoom-after.x-(200-box.x)/after.zoom)<1e-8);
  const prevented=await diagram.evaluate(c=>{
    const down=new MouseEvent('mousedown',{button:1,cancelable:true,bubbles:true});
    const aux=new MouseEvent('auxclick',{button:1,cancelable:true,bubbles:true});
    c.dispatchEvent(down);c.dispatchEvent(aux);return down.defaultPrevented&&aux.defaultPrevented;
  });
  assert.equal(prevented,true);
  console.log('PASS actual browser input: left/middle drag pan, wheel zoom anchored at cursor, drag cleanup, no middle-button autoscroll');
} finally {await browser.close();}
