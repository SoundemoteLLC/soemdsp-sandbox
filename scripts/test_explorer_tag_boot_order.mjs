import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const events=[];
const context=vm.createContext({console,
  document:{readyState:'complete',documentElement:{dataset:{}}},
  window:{addEventListener:(name,callback,options)=>events.push({name,callback,options})}});
vm.runInContext(fs.readFileSync('public/node-graph-presets-page.js','utf8'),context);
assert.equal(events.length,1);
assert.equal(events[0].name,'nodeGraphDeferredScriptsReady');
assert.equal(events[0].options.once,true);
assert.equal(context.document.documentElement.dataset.presetsPageBound,undefined);
assert.equal(typeof events[0].callback,'function');
console.log('PASS Explorer waits for the existing scripts-ready event before restoring taxonomy-dependent state');
