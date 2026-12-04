import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context = vm.createContext({console, structuredClone});
vm.runInContext(fs.readFileSync('public/node-graph-patch-normalizers.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('public/node-graph-presets-page.js','utf8'), context);
vm.runInContext(`
  const nodeGraphModuleDefinitions = {osc:{}, output:{}, script:{}, namedPortalIn:{}};
  const nodeGraphPatchNodeGridWidthUnits = node => node.widthGu || 7;
  const nodeGraphPatchNodeInputPorts = node => {
    if(node.type === 'script') {node.touched = true; return node.emoInputs;}
    return node.type === 'output' ? ['In'] : [];
  };
  const nodeGraphPatchNodeOutputPorts = node => node.type === 'script' ? node.emoOutputs : ['Out'];
  const nodeGraphPatchNodePortDisplayLabel = (node, type, key) => node.portMeta?.input?.[key]?.alias || key;
  const nodeGraphPatchNodeTitle = node => node.alias || node.type;
  const nodeGraphJackWireColor = () => '#e8bd80';
  const nodeGraphResolvePortType = () => 'audio';
  const nodeGraphGlGraphCubic = (x,y,a,b) => new Float32Array([x,y,a,b]);
  const nodeGraphGlLinesMeasureText = text => text.length * 8;
`, context);
const patch = {grid:{widthPx:28,heightPx:28},nodes:[
  {id:'a',type:'osc',gx:-3,gy:4,widthGu:8},
  {id:'b',type:'script',gx:10,gy:5,emoInputs:['Wave'],emoOutputs:['Result'],portMeta:{input:{Wave:{alias:'Signal'}}}},
  {id:'c',type:'namedPortalIn',gx:20,gy:6,alias:'sidechain'},
  {id:'d',type:'missingType',gx:25,gy:7}],
  connections:[{sourceNode:'a',sourcePort:'Out',destinationNode:'b',destinationPort:'Wave'},
    {sourceNode:'b',sourcePort:'Result',destinationNode:'a',destinationPort:'Reset'},
    {sourceNode:'missing',sourcePort:'Out',destinationNode:'b',destinationPort:'Wave'}],
  modulations:[{sourceNode:'a',sourcePort:'Out',destinationNode:'b',destinationParam:'amount'}],
  graphConnections:[{sourceNode:'b',sourcePort:'Graph',destinationNode:'d',destinationPort:'Graph'}]};
const before = JSON.stringify(patch);
const model = context.nodeGraphPresetExplorerCircuitModel(patch);
assert.equal(JSON.stringify(patch),before,'model must not mutate the patch, including dynamic-port helpers');
assert.equal(model.nodes[0].x,-84); assert.equal(model.nodes[0].y,112); assert.equal(model.nodes[0].w,64);
assert.ok(model.nodes.every(node=>node.h===34));
assert.equal(model.nodes[1].inputs[0].label,'Signal');
assert.equal(model.nodes[2].title,'sidechain'); assert.equal(model.nodes[3].unknown,true);
assert.equal(model.wires.length,3); assert.equal(model.wires[0].connections.length,2);
assert.equal(model.unresolved.length,1);
assert.ok(model.nodes[1].inputs.some(port=>port.key==='@amount'));
assert.ok(model.nodes[3].inputs.some(port=>port.key==='Graph'));
for(const test of [{nodes:[]},{nodes:[patch.nodes[0]]}]) {
  const result = context.nodeGraphPresetExplorerCircuitModel(test);
  assert.ok(Object.values(result.bounds).every(Number.isFinite));
}
console.log('PASS diagram model: saved layout, aliases, dynamic ports, feedback, modulation, graph links, unknowns, no mutation, empty/single bounds');

if(process.argv.includes('--browser')) {
  const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8767/',{waitUntil:'domcontentloaded'});
    const start=page.getByRole('button',{name:'START SANDBOX',exact:true});
    if(await start.isVisible()) await start.click();
    await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
    await page.locator('#nodeSettingsViewButton').click();
    await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading);
    const before = await page.evaluate(()=>{
      saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};
      window.diagramBeforeContext = nodeGraphMvp.live.context;
      return JSON.stringify({patch:nodeGraphMvp.patch,dirty:nodeGraphMvp.patchDirtyState,history:nodeGraphMvp.historyIndex});
    });
    const fixtures=[JSON.parse(fs.readFileSync('patches/demo_patches/analoghorror.json','utf8')),
      JSON.parse(fs.readFileSync('patches/demo_patches/dsf.json','utf8')),patch,{nodes:[]}];
    await page.locator('#nodePresetExplorerCircuitTab').click();
    for(let i=0;i<fixtures.length;i++) {
      await page.evaluate(({patch,i})=>{
        const state=nodeGraphPresetExplorerState;
        state.source='both';state.query='';state.folder='';state.favoritesOnly=false;
        state.factory=[{slug:'diagram-proof',name:'Diagram proof'}];state.user=[];state.variationMap={};
        state.selectedId='factory:diagram-proof';
        const detail={patch,text:JSON.stringify(patch)+i,tags:[]};
        detail.pending=Promise.resolve(detail);
        state.details.set(state.selectedId,detail);
        renderNodeGraphPresetExplorer();
      },{patch:fixtures[i],i});
      await page.waitForFunction(()=>{
        const c=document.getElementById('nodePresetExplorerCircuitCanvas');
        return c._circuitError || (c._circuitKey && !c._circuitFrame);
      });
      const result=await page.evaluate(()=>{
        const c=document.getElementById('nodePresetExplorerCircuitCanvas');
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let lit=0;for(let j=0;j<pixels.length;j+=4) if(pixels[j]>55||pixels[j+1]>65||pixels[j+2]>70)lit++;
        return {error:c._circuitError,lit,nodes:c._circuitModel?.nodes.length,draws:c._circuitDraws};
      });
      assert.equal(result.error,'');assert.ok(result.lit>20,JSON.stringify(result));
      assert.equal(result.nodes,fixtures[i].nodes.length);
      assert.equal(await page.locator('#nodePresetExplorerCircuitCanvas').evaluate(c=>(c._circuitModel?.nodes || []).every(n=>n.h===34)),true);
      if(i===0) await page.locator('#nodePresetExplorerCircuit').screenshot({path:process.env.TEMP+'/explorer-circuit-diagram.png'});
      await page.waitForTimeout(200);
      assert.equal(await page.locator('#nodePresetExplorerCircuitCanvas').evaluate(c=>c._circuitDraws),result.draws,'no idle redraw loop');
      if(i===0) {
        const diagram = page.locator('#nodePresetExplorerCircuitCanvas');
        const fit = await diagram.evaluate(c=>({...c._circuitView}));
        await diagram.hover();await page.mouse.wheel(0,-300);
        await page.waitForFunction(zoom=>document.getElementById('nodePresetExplorerCircuitCanvas')._circuitView.zoom>zoom,fit.zoom);
        const box=await diagram.boundingBox();
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
        await page.mouse.down();await page.mouse.move(box.x+box.width/2+20,box.y+box.height/2+10);await page.mouse.up();
        assert.notEqual(await diagram.evaluate(c=>c._circuitView.x),fit.x);
        await diagram.dblclick();
        await page.waitForFunction(zoom=>document.getElementById('nodePresetExplorerCircuitCanvas')._circuitView?.zoom===zoom,fit.zoom);
      }
    }
    await page.setViewportSize({width:700,height:850});
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#nodePresetExplorerCircuitCanvas').evaluate(c=>c.width),
      await page.locator('#nodePresetExplorerCircuit').evaluate(c=>c.clientWidth));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:700,height:850,deviceScaleFactor:2,mobile:false});
    // CDP changes density without necessarily emitting a native window resize.
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    await page.waitForFunction(()=>document.getElementById('nodePresetExplorerCircuitCanvas').width ===
      document.getElementById('nodePresetExplorerCircuit').clientWidth * 2).catch(async error=>{
        throw new Error(error.message+' '+JSON.stringify(await page.evaluate(()=>{
          const c=document.getElementById('nodePresetExplorerCircuitCanvas');
          return {width:c.width,host:c.parentElement.clientWidth,dpr:devicePixelRatio,error:c._circuitError,tab:nodeGraphPresetExplorerState.tab};
        })));
      });
    await page.evaluate(()=>{
      const canvas=document.getElementById('nodePresetExplorerCircuitCanvas');
      window.diagramDrawsBeforeRestore=canvas._circuitDraws;
      const gl=nodeGraphPictureDevice().gl, ext=gl.getExtension('WEBGL_lose_context');
      if(!ext)throw new Error('Missing WebGL context-loss test extension');
      ext.loseContext();setTimeout(()=>ext.restoreContext(),100);
    });
    await page.waitForFunction(()=>document.getElementById('nodePresetExplorerCircuitCanvas')._circuitDraws > window.diagramDrawsBeforeRestore);
    await page.locator('#nodePresetExplorerTextTab').click();
    assert.equal(await page.locator('#nodePresetExplorerCircuitCanvas').evaluate(c=>c.width),1,'hidden view releases backing');
    const after=await page.evaluate(()=>JSON.stringify({patch:nodeGraphMvp.patch,dirty:nodeGraphMvp.patchDirtyState,history:nodeGraphMvp.historyIndex}));
    assert.equal(after,before);assert.equal(await page.evaluate(()=>nodeGraphMvp.live.context===window.diagramBeforeContext),true);
    assert.deepEqual(errors,[]);
    console.log('PASS browser: real circuits and empty diagram render GPU pixels, idle is static, resize/DPR/context restore work, hidden backing released, builder untouched');
  } finally {await browser.close();}
}
