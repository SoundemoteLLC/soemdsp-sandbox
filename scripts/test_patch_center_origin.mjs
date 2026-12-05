// Real app: patches sit centred on the origin. Saves shift every root module by one whole-grid offset so the
// modules' bounding box is centred on X 0, Y 0 (wire trace points, drawings, cameras and the Patch View box move
// with them); loads centre in memory and open the view at X 0, Y 0; Home and a middle double-click return there;
// the Explorer Circuit tab opens on the origin too. Writes are intercepted: no real patch file is touched.
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}),errors=[],posts=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>{const q=r.request();if(q.method()==='GET')return r.continue();posts.push({url:q.url(),body:q.postData()});return r.fulfill({status:400,json:{ok:false,error:'Unmocked write blocked'}});});
 await page.goto('http://127.0.0.1:9331/',{waitUntil:'domcontentloaded'});
 const start=page.getByRole('button',{name:'START SANDBOX',exact:true});await start.waitFor({timeout:30000});await start.click();
 await page.waitForFunction(()=>document.body.classList.contains('node-boot-ready'),null,{timeout:90000});
 await page.evaluate(()=>{saveNodeGraphWorkingPatchToUserSettings=()=>{};serializeNodeUiDevSettings=()=>{};scheduleNodeGraphWorkspaceAutosave=()=>{};});

 // The shift itself: root modules centred, relative layout kept, world-space extras moved by the same pixels,
 // metamodule interiors untouched, cameras free to go negative.
 const shift=await page.evaluate(()=>{
   const patch=cloneNodeGraphPatch(nodeGraphMvp.patch);
   patch.nodes=[createNodeGraphPatchNode('polyBlep',{id:'a',gx:40,gy:-30},{factory:true}),createNodeGraphPatchNode('gain',{id:'b',gx:60,gy:-12},{factory:true}),
     {...createNodeGraphPatchNode('gain',{id:'inner',gx:3,gy:4},{factory:true}),ownerMetamoduleId:'meta'}];
   patch.connections=[{sourceNode:'a',sourcePort:'Out',destinationNode:'b',destinationPort:'In',tracePoints:[{x:900,y:-500}]}];
   patch.drawings=[{points:[{x:1000,y:-400},{x:1100,y:-380}],worldWidth:6,worldDash:[14,11]}];
   patch.cameras=[{id:'camera-1',x:800,y:0,width:868}];patch.patchView={x:700,y:-600,w:400,h:300};
   const before=JSON.parse(JSON.stringify(patch)),{dx,dy}=nodeGraphCenterPatchOnOrigin(patch);
   const g=normalizeNodeGraphPatchGrid(patch.grid),roots=patch.nodes.filter(n=>!n.ownerMetamoduleId).map(nodeGraphPatchNodeGridRect);
   const box={l:Math.min(...roots.map(r=>r.left)),r:Math.max(...roots.map(r=>r.right)),t:Math.min(...roots.map(r=>r.top)),b:Math.max(...roots.map(r=>r.bottom))};
   return {dx,dy,cx:(box.l+box.r)/2,cy:(box.t+box.b)/2,integer:Number.isInteger(dx)&&Number.isInteger(dy),
     rel:[patch.nodes[1].gx-patch.nodes[0].gx,patch.nodes[1].gy-patch.nodes[0].gy],inner:[patch.nodes[2].gx,patch.nodes[2].gy],
     trace:[patch.connections[0].tracePoints[0].x-before.connections[0].tracePoints[0].x,patch.connections[0].tracePoints[0].y-before.connections[0].tracePoints[0].y],
     drawing:[patch.drawings[0].points[1].x-before.drawings[0].points[1].x,patch.drawings[0].points[1].y-before.drawings[0].points[1].y],
     camera:normalizeNodeGraphCamera(patch.cameras[0]).x,cameraShift:patch.cameras[0].x-800,view:[patch.patchView.x-700,patch.patchView.y+600],
     px:[dx*g.widthPx,dy*g.heightPx],again:nodeGraphCenterPatchOnOrigin(patch)};
 });
 assert.ok(Math.abs(shift.cx)<=0.5&&Math.abs(shift.cy)<=0.5&&shift.integer,JSON.stringify(shift));
 assert.deepEqual([shift.rel,shift.inner],[[20,18],[3,4]]);
 assert.deepEqual([shift.trace,shift.drawing,shift.view,shift.cameraShift],[shift.px,shift.px,shift.px,shift.px[0]]);
 assert.ok(shift.camera<0,'camera frames keep negative world X');
 assert.deepEqual(shift.again,{dx:0,dy:0},'centring is idempotent');

 // Save paths centre the written JSON; history / script text (plain serialize) and the caller's object do not move.
 const saves=await page.evaluate(async()=>{
   const patch=cloneNodeGraphPatch(nodeGraphMvp.patch);
   patch.nodes=[createNodeGraphPatchNode('polyBlep',{id:'s1',gx:70,gy:20},{factory:true}),createNodeGraphPatchNode('gain',{id:'s2',gx:90,gy:30},{factory:true})];
   patch.connections=[];patch.modulations=[];patch.gradients=[];
   const plain=JSON.parse(serializeNodeGraphPatch(patch)).nodes[0].gx,saved=JSON.parse(serializeNodeGraphPatch(patch,{centerOnOrigin:true})).nodes[0].gx;
   await nodeGraphSaveUserPreset('center-origin-test',patch);await nodeGraphSaveVariation('center-origin-test',patch,{name:'1'});
   return {plain,saved,caller:patch.nodes[0].gx};
 });
 assert.equal(saves.plain,70);assert.equal(saves.caller,70);assert.ok(saves.saved<0,JSON.stringify(saves));
 assert.deepEqual(posts.map(p=>new URL(p.url).pathname),['/api/patches/save-named','/api/variations/save']);
 for(const post of posts){const nodes=JSON.parse(post.body).nodes;assert.deepEqual(nodes.map(n=>n.gx),[saves.saved,saves.saved+20]);}

 // Builder: load an off-centre patch from disk (a temp copy of the factory drums/soft_clip_toms, its modules centred
 // near gx 123). Centred in memory, view at X 0, Y 0; the file itself is never rewritten.
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'center-origin-'));
 const copy=path.join(tmp,'soft_clip_toms.json');fs.copyFileSync(path.resolve('patches/drums/soft_clip_toms.json'),copy);
 const copyBefore=fs.readFileSync(copy,'utf8');
 await page.evaluate(()=>setNodeGraphPan(-700,350));
 await page.locator('#nodePatchScriptFileInput').setInputFiles(copy);
 await page.waitForFunction(()=>nodeGraphMvp.patch.nodes.some(n=>n.gx<0),null,{timeout:30000});
 await page.waitForTimeout(600);
 const loaded=await page.evaluate(()=>{const roots=nodeGraphMvp.patch.nodes.filter(n=>!n.ownerMetamoduleId).map(nodeGraphPatchNodeGridRect);
   return {pan:nodeGraphMvp.pan,cx:(Math.min(...roots.map(r=>r.left))+Math.max(...roots.map(r=>r.right)))/2,cy:(Math.min(...roots.map(r=>r.top))+Math.max(...roots.map(r=>r.bottom)))/2,
     readout:document.getElementById('nodeWorldPositionReadout').textContent};});
 assert.deepEqual(loaded.pan,{x:0,y:0});assert.ok(Math.abs(loaded.cx)<=0.5&&Math.abs(loaded.cy)<=0.5,JSON.stringify(loaded));
 assert.equal(loaded.readout,'X 0Y 0');
 await page.screenshot({path:process.env.TEMP+'/builder-centered-load.png'});
 assert.equal(fs.readFileSync(copy,'utf8'),copyBefore,'loading never rewrites the file');
 // Panning stays free; the readout shows the pan from centre; Home and a middle double-click come back.
 const readout=()=>page.evaluate(()=>document.getElementById('nodeWorldPositionReadout').textContent);
 await page.evaluate(()=>setNodeGraphPan(-nodeGraphGridWidth()*10*nodeGraphZoom(),0));
 assert.equal(await readout(),'X 10Y 0');
 await page.evaluate(()=>document.activeElement?.blur?.());
 await page.keyboard.press('Home');
 assert.deepEqual(await page.evaluate(()=>nodeGraphMvp.pan),{x:0,y:0});
 await page.evaluate(()=>setNodeGraphPan(240,-160));
 const empty=await page.evaluate(()=>{const r=document.getElementById('nodeGraphWorkspace').getBoundingClientRect();return {x:r.left+30,y:r.bottom-30};});
 await page.mouse.move(empty.x,empty.y);
 await page.mouse.down({button:'middle'});await page.mouse.up({button:'middle'});
 assert.deepEqual(await page.evaluate(()=>nodeGraphMvp.pan),{x:240,y:-160},'one middle press does not recentre');
 await page.mouse.down({button:'middle'});await page.mouse.up({button:'middle'});
 assert.deepEqual(await page.evaluate(()=>nodeGraphMvp.pan),{x:0,y:0});
 assert.equal(await readout(),'X 0Y 0');

 // Explorer Circuit tab opens on the origin; a middle double-click brings a panned diagram back.
 await page.evaluate(()=>setNodeGraphPresetsPageOpen(true));
 await page.waitForFunction(()=>!nodeGraphPresetExplorerState.loading);
 await page.evaluate(()=>{const s=nodeGraphPresetExplorerState;s.folder='';s.query='soft_clip_toms';s.source='both';s.favoritesOnly=false;s.tagFilters=[];s.editMode=false;renderNodeGraphPresetExplorer();});
 await page.locator('.node-preset-explorer-row[data-id="factory:drums/soft_clip_toms"]').click();
 await page.evaluate(()=>setNodeGraphPan(500,500));
 await page.locator('[data-explorer-action="load"]').click();await page.locator('[data-explorer-action="load"]').click();
 await page.waitForFunction(()=>nodeGraphMvp.currentSavedPatchFilename==='drums/soft_clip_toms.json',null,{timeout:30000});
 const viaExplorer=await page.evaluate(()=>{const roots=nodeGraphMvp.patch.nodes.filter(n=>!n.ownerMetamoduleId).map(nodeGraphPatchNodeGridRect);
   return {pan:nodeGraphMvp.pan,cx:Math.abs((Math.min(...roots.map(r=>r.left))+Math.max(...roots.map(r=>r.right)))/2)<=0.5};});
 assert.deepEqual(viaExplorer,{pan:{x:0,y:0},cx:true});
 await page.locator('#nodePresetExplorerCircuitTab').click();
 await page.waitForFunction(()=>document.getElementById('nodePresetExplorerCircuitCanvas')._circuitView&&document.getElementById('nodePresetExplorerCircuitCanvas')._circuitDetail?.diagram?.nodes?.length);
 const centered=()=>page.evaluate(()=>{const c=document.getElementById('nodePresetExplorerCircuitCanvas'),p=document.getElementById('nodePresetExplorerCircuit'),v=c._circuitView;
   return Math.abs(v.x+p.clientWidth/(2*v.zoom))<0.01&&Math.abs(v.y+p.clientHeight/(2*v.zoom))<0.01;});
 assert.equal(await centered(),true);
 const nodesAroundOrigin=await page.evaluate(()=>{const n=document.getElementById('nodePresetExplorerCircuitCanvas')._circuitDetail.diagram.nodes;return Math.min(...n.map(x=>x.x))<0&&Math.max(...n.map(x=>x.x+x.w))>0;});
 assert.equal(nodesAroundOrigin,true);
 const box=await page.locator('#nodePresetExplorerCircuitCanvas').boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+120,box.y+box.height/2+60,{steps:4});await page.mouse.up();
 assert.equal(await centered(),false);
 await page.mouse.down({button:'middle'});await page.mouse.up({button:'middle'});await page.mouse.down({button:'middle'});await page.mouse.up({button:'middle'});
 assert.equal(await centered(),true);
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2-90,box.y+box.height/2,{steps:4});await page.mouse.up();
 await page.keyboard.press('Home');
 assert.equal(await centered(),true);
 await page.screenshot({path:process.env.TEMP+'/explorer-circuit-centered.png'});
 assert.deepEqual(posts.length,2,'no other writes');
 assert.deepEqual(errors,[]);
 console.log('PASS centre on origin: shift (root only, rel layout, trace/drawing/camera/patchView, negative cameras, idempotent), saves centred (plain serialize untouched), builder load centred + view at X 0 Y 0, readout pan, Home, middle double-click, Explorer circuit opens on origin + middle dblclick + Home; screenshots');
}finally{await browser.close();}

