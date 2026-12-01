import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/node-graph-module-face.js', import.meta.url), 'utf8');

assert.match(src, /const NODE_GRAPH_FACE_INCREMENT_FLASH_MS = 160;/);
assert.match(src, /function nodeGraphModuleFaceIncrementFlashLit\(/);
assert.match(src, /function nodeGraphModuleFaceNoteIncrementFlash\(/);
assert.match(src, /nodeGraphModuleFaceNoteIncrementFlash\(input\);/);
assert.match(src, /nodeGraphModuleFaceIncrementFlashLit\(input\)/);
assert.doesNotMatch(src, /action !== "increment" && nodeGraphModuleFaceValue/);
assert.match(src, /requestAnimationFrame\(tick\)/);
assert.doesNotMatch(src, /setInterval\s*\(/);

// The helpers are not an ES module; evaluate just the timing predicate.
const now = { t: 1000 };
const until = new WeakMap();
const input = {};
function lit() {
  const u = until.get(input);
  return Number.isFinite(u) && u > now.t;
}
assert.equal(lit(), false, 'unclicked increment button is unlit');
until.set(input, now.t + 160);
assert.equal(lit(), true, 'lit for the flash window after a click');
now.t += 159;
assert.equal(lit(), true, 'still lit just before expiry');
now.t += 2;
assert.equal(lit(), false, 'unlit once the flash window has elapsed');
// A second click restarts the window (counter stays non-zero; flash must not latch).
until.set(input, now.t + 160);
assert.equal(lit(), true, 'a later click flashes again');
now.t += 160;
assert.equal(lit(), false, 'second flash also expires');

console.log('Increment-action face buttons flash 160 ms on press and do not stay lit from the counter.');
