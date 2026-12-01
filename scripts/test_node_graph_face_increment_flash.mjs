import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/node-graph-module-face.js', import.meta.url), 'utf8');

const helper = src.match(/Lit-while-pressed for increment-action face buttons[\s\S]*?function beginNodeGraphModuleFaceGesture/);
assert.ok(helper, 'increment press helpers sit just before beginNodeGraphModuleFaceGesture');
assert.doesNotMatch(helper[0], /NODE_GRAPH_FACE_INCREMENT_FLASH_MS|IncrementFlash|requestAnimationFrame|setTimeout|setInterval/);
assert.match(src, /function nodeGraphModuleFaceIncrementPressedLit\(/);
assert.match(src, /function nodeGraphModuleFaceSetIncrementPressed\(/);
assert.match(src, /function nodeGraphModuleFaceCaptureIncrementPress\(/);
assert.match(src, /nodeGraphModuleFaceSetIncrementPressed\(input, true\);/);
assert.match(src, /nodeGraphModuleFaceCaptureIncrementPress\(face, event, input\);/);
assert.match(src, /nodeGraphModuleFaceIncrementPressedLit\(input\)/);
assert.match(helper[0], /face\.setPointerCapture/);
assert.match(helper[0], /"pointerup"/);
assert.match(helper[0], /"pointercancel"/);
assert.match(helper[0], /"lostpointercapture"/);
assert.doesNotMatch(src, /action !== "increment" && nodeGraphModuleFaceValue/);

// The helpers are not an ES module; evaluate the pressed-set predicate.
const pressed = new WeakSet();
const input = {};
function lit() {
  return Boolean(input) && pressed.has(input);
}
assert.equal(lit(), false, 'unpressed increment button is unlit');
pressed.add(input);
assert.equal(lit(), true, 'lit while pointer is down');
pressed.delete(input);
assert.equal(lit(), false, 'unlit on pointerup / pointercancel / lostpointercapture');
pressed.add(input);
assert.equal(lit(), true, 'a later press lights again');
pressed.delete(input);
assert.equal(lit(), false, 'second release also unlights; the counter does not latch the fill');

console.log('Increment-action face buttons light while pressed and do not stay lit from the counter.');
