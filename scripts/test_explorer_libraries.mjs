import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const memory=new Map();
const context=vm.createContext({console,URL,location:{href:'http://127.0.0.1:9331/',origin:'http://127.0.0.1:9331'},localStorage:{getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)}});
for(const file of ['node-graph-patch-normalizers.js','node-graph-presets-page.js'])vm.runInContext(fs.readFileSync('public/'+file,'utf8'),context);
const manifest={name:'My Library',banks:[{name:'Small rooms',patches:['patches/a.json','patches/not-indexed.json']},{name:'Pads',patches:['patches/b.json']}]};
const library=context.nodeGraphPresetExplorerImportLibrary(manifest);
assert.equal(library.banks[0].patches[0],'http://127.0.0.1:9331/patches/a.json');
assert.equal(context.nodeGraphPresetExplorerStoredLibraries()[0].manifest.name,'My Library');
assert.throws(()=>context.nodeGraphPresetExplorerImportLibrary({name:'Factory Library',banks:[]}),/reserved/);
for(const bad of [{name:'Bad',banks:[{name:'Bank',patches:['file:///secret.json']}]},{name:'Bad',banks:[{name:'Bank',patches:[],banks:[]}]},{name:'Bad',banks:[{name:'X',patches:[]},{name:'X',patches:[]}]}])assert.throws(()=>context.nodeGraphPresetExplorerImportLibrary(bad));
vm.runInContext(`
  const state=nodeGraphPresetExplorerState;
  state.factory=[{slug:'a',name:'A',url:'/patches/a.json'},{slug:'b',name:'B',url:'/patches/b.json'}];
  state.leftPane='library';state.libraryBank=0;
  globalThis.rows=nodeGraphPresetExplorerVisibleRows();
`,context);
assert.deepEqual(Array.from(context.rows,row=>row.name),['A','not-indexed']);
assert.equal(context.rows[1].source,'library');
assert.equal(context.nodeGraphPresetExplorerFileReference(context.rows[1]),'');
vm.runInContext("state.user=[{filename:'mine.json',name:'Mine'}];",context);
assert.ok(context.nodeGraphPresetExplorerLibraries().some(item=>item.id==='user'&&item.banks[0].patches[0].endsWith('/saved-patches/mine.json')));
const factory=JSON.parse(fs.readFileSync('public/libraries/factory.json','utf8'));
assert.equal(factory.name,'Factory Library');assert.ok(factory.banks.length>0);
for(const bank of factory.banks)for(const path of bank.patches){assert.ok(fs.existsSync(path),path);assert.ok(!path.includes('__variations'));}
console.log('PASS manifest validation, reference-only import/persistence, flat bank filtering, unindexed paths, auto User library, shipped Factory references');

const saveContext=vm.createContext({console,URLSearchParams,window:{__nodeGraphWorkingPatchUnloadBound:true,__nodeGraphSessionAutosaveClock:true,addEventListener(){},setTimeout(){}}});
vm.runInContext(fs.readFileSync('public/node-graph-file-actions.js','utf8'),saveContext);
vm.runInContext(`
  globalThis.nodeGraphMvp={currentSavedPatchFilename:'demo/factory.json',loadedPatchSlug:'demo/factory',patchFileBaseline:{name:'demo/factory.json',source:'factory',lastModified:123,size:44}};
  globalThis.URLSearchParams=URLSearchParams;
  globalThis.fetch=async(url,options)=>{globalThis.direct={url,patch:JSON.parse(options.body)};return {ok:true,json:async()=>({ok:true,filename:'demo/factory.json',mtimeMs:124,bytes:45})};};
  nodeGraphPatchExportPayload=()=>({text:JSON.stringify({nodes:[],sentinel:42})});
  nodeGraphSanitizePresetName=name=>name;
  nodeGraphSaveUserPreset=async(name,patch)=>{globalThis.copy={name,patch};return {ok:true,filename:'factory.json'};};
  nodeGraphClearPatchFileTabState=()=>{nodeGraphMvp.patchFileBaseline=null;};
  setNodeGraphCurrentSavedPatch=name=>{nodeGraphMvp.currentSavedPatchFilename=name;};
  nodeGraphRefreshServerPatchFileBaseline=async(name,source)=>{nodeGraphMvp.patchFileBaseline={name,source};};
  setNodeGraphPatchDirtyState=()=>{};setNodeGraphScriptStatus=()=>{};nodeGraphPresetExplorerRefresh=async()=>{};
`,saveContext);
assert.equal(await saveContext.overwriteNodeGraphOriginalPatch(),true);
assert.equal(saveContext.direct.patch.sentinel,42);
assert.match(saveContext.direct.url,/source=factory/);
assert.equal(saveContext.copy,undefined);
assert.equal(saveContext.nodeGraphMvp.loadedPatchSlug,'demo/factory');
assert.equal(saveContext.nodeGraphMvp.patchFileBaseline.source,'factory');
console.log('PASS main Overwrite Original writes directly to Factory file');
