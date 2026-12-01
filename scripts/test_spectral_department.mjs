// Module Browser: every frame-based spectral effect is listed exactly once, in the Spectral department
// (Argi, 2026-12-01; docs/SPECTRAL_CABLE_PLAN.md 8.2). Spectral Oscillator stays in Oscillator, Noise Convolution Reverb in Space.
// Needs a running sandbox server: SANDBOX_URL (default http://127.0.0.1:9447/).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
let chromium;try{({chromium}=await import('playwright'));}catch{({chromium}=createRequire(new URL('../../soemdsp-sandbox/package.json',import.meta.url))('playwright'));}
const spectral=["spectralResonator","spectralSmear","spectralFreeze","spectralDelay","spectralBlur","spectralWarble","spectralWarp","spectralPrism","spectralCrossSynthesis","spectralNotcher","spectralGate","spectralContrast","spectralReverb"];
const stay={spectralOsc:"oscillator",noiseConvReverb:"space"};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 await page.route('**/*',r=>r.request().method()==='GET'?r.continue():r.abort());
 await page.goto((process.env.SANDBOX_URL||'http://127.0.0.1:9447/')+'?mode=circuitbuilder',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.body.dataset.nodeBootFinished==='interface-ready',null,{timeout:60000});
 const listed=await page.evaluate(()=>{
  const out={};
  for(const [d,entries] of nodeGraphModuleStorePublicEntriesByDepartment(nodeGraphModuleStoreEntries())){const dep=typeof d==="string"?d:d?.id;
   for(const e of entries)(out[e.type]||=[]).push(dep);}
  return out;
 });
 const rows=[...spectral,...Object.keys(stay)].map(type=>({type,departments:(listed[type]||[]).join(', ')}));
 console.table(rows);
 for(const type of spectral)assert.deepEqual(listed[type],['spectral'],type+' must be listed once, under Spectral');
 for(const[type,dep]of Object.entries(stay))assert.deepEqual(listed[type],[dep],type+' must stay in '+dep);
 console.log('Spectral department: '+spectral.length+' frame-based effects listed once each, under Spectral; Spectral Oscillator and Noise Convolution Reverb unchanged.');
}finally{await browser.close();}
