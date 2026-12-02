import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const context = vm.createContext({ nodeSliderMetadata: s => ({ min: 0, max: 1000, mid: 100, def: 100, ...s.metadata }) });
vm.runInContext(fs.readFileSync(new URL("../public/node-graph-slider-dragging.js", import.meta.url), "utf8"), context);
const expand = (value, metadata = {}, dataset = {}) => context.nodeSliderMetadataForTypedRange({ metadata, dataset }, value);
assert.equal(expand(5000).max, 5000);
assert.equal(expand(5000).mid, 100); assert.equal(expand(5000).def, 100);
for (const v of [NaN, Infinity, 999, 1000, 0]) assert.equal(expand(v), null);
// HP-24: typing below the min extends the min, the same way (same function, same metadata write, mid / default kept).
assert.equal(expand(-1).min, -1); assert.equal(expand(-1).max, 1000);
assert.equal(expand(-250).mid, 100); assert.equal(expand(-250).def, 100);
for (const m of [{ choices: ["Off", "On"] }, { kind: "seed" }, { wraparound: true }]) assert.equal(expand(-5, m), null);
for (const c of ["cpu", "gpu", "ram", "memory"]) assert.equal(expand(-5, {}, { constraint: c }), null);
assert.equal(expand(-5, {}, { hardClamp: "true" }), null);
// Type-in hardMin/hardMax cap how far a typed value can extend the saved slider / unit-band MOD range.
for (const m of [{ choices: ["Off", "On"] }, { kind: "seed" }, { wraparound: true }]) assert.equal(expand(5000, m), null);
for (const c of ["cpu", "gpu", "ram", "memory"]) assert.equal(expand(5000, {}, { constraint: c }), null);
assert.equal(expand(5000, {}, { hardClamp: "true" }), null);
// A wider type-in ceiling caps the extension at the typed value (or the
// ceiling if the typed value is past it). It must not skip the extend path,
// and it must not jump paramMeta.max all the way to the ceiling.
assert.equal(expand(5000, {}, { hardClamp: "true", hardMax: "2000" }).max, 2000);
assert.equal(expand(1500, {}, { constraint: "cpu", hardMax: "2000" }).max, 1500);
assert.equal(expand(1024, { min: 1, max: 64, mid: 2, def: 1 }, { hardMax: "1024" }).max, 1024);
assert.equal(expand(80, { min: 1, max: 64, mid: 2, def: 1 }, { hardMax: "1024" }).max, 80);
assert.equal(expand(80, { min: 1, max: 64, mid: 2, def: 1 }, { hardMax: "1024" }).mid, 2);
assert.equal(expand(0, { min: 1, max: 64, mid: 2, def: 1 }, { hardMin: "0" }).min, 0);
assert.equal(expand(-50, {}, { hardClamp: "true", hardMin: "-20" }).min, -20);
assert.equal(expand(-10, {}, { constraint: "cpu", hardMin: "-20" }).min, -10);
// Clock Rate: spawn max 68, type-in hardMax 999. Typing 100 raises max to 100, not 999.
const clockRate = { min: 0, max: 68, mid: 10, def: 2 };
assert.equal(expand(100, clockRate, { hardMax: "999" }).max, 100);
assert.equal(expand(100, clockRate, { hardMax: "999" }).mid, 10);
assert.equal(expand(999, clockRate, { hardMax: "999" }).max, 999);
assert.equal(expand(2000, clockRate, { hardMax: "999" }).max, 999);
assert.equal(expand(50, clockRate, { hardMax: "999" }), null);
const node = { id: "child", type: "test", paramMeta: { release: { max: 1000, mid: 100, alias: "kept", domainOffset: 42 } } };
context.nodeGraphMvp = { patch: { nodes: [node] } };
context.normalizeNodeGraphPatchParameterMetadata = (_type, _key, m) => ({ ...m });
context.setNodeSliderMetadata = (_s, m) => {
  assert.equal(node.paramMeta.release.max, 5000, "save metadata before repaint");
  assert.equal(m.alias, "kept"); assert.equal(m.domainOffset, 42);
};
context.nodeGraphApplyTypedSliderRange({ dataset: { param: "release" } }, node, { max: 5000 });
assert.equal(node.paramMeta.release.max, 5000);
const owner = { id: "meta", type: "meta", paramMeta: { mx_release: { max: 1000, alias: "shell" } } };
node.ownerMetamoduleId = owner.id;
context.nodeGraphMvp.patch.nodes.push(owner);
context.nodeGraphIsContainerShellType = type => type === "meta";
context.nodeGraphMetamoduleResolveExposeTarget = () => ({ child: node, paramKey: "release" });
context.nodeGraphMetamoduleIsParamExposed = () => true;
context.nodeGraphMetamoduleExposeParamKey = () => "mx_release";
context.nodeGraphSliderForParameter = () => null;
context.setNodeSliderMetadata = () => {};
context.nodeGraphApplyTypedSliderRange({ dataset: { param: "mx_release" } }, owner, { max: 6000 });
assert.equal(node.paramMeta.release.max, 6000); assert.equal(owner.paramMeta.mx_release.max, 6000);
assert.equal(node.paramMeta.release.alias, "kept"); assert.equal(owner.paramMeta.mx_release.alias, "shell");
context.nodeGraphApplyTypedSliderRange({ dataset: { param: "release" } }, node, { max: 7000 });
assert.equal(node.paramMeta.release.max, 7000); assert.equal(owner.paramMeta.mx_release.max, 7000);
// The min writes through the same path (child and exposed shell alike).
context.nodeGraphApplyTypedSliderRange({ dataset: { param: "release" } }, node, { min: -300, max: 7000 });
assert.equal(node.paramMeta.release.min, -300); assert.equal(owner.paramMeta.mx_release.min, -300);
assert.equal(node.paramMeta.release.max, 7000);
console.log("Typed range (max and HP-24 min): expansion, unchanged midpoint/default, invalid/in-range entries, choices, wrapping, resources, hardMax caps extension at the typed value, Clock Rate raises max, and metadata preservation pass.");

// Spawn definitions: slider max is the default saved/MOD range; hardMax is only the type-in ceiling.
const defs = fs.readFileSync(new URL("../public/node-graph-module-definitions.js", import.meta.url), "utf8");
function typeBlock(type) {
  const m = defs.match(new RegExp(`\\n  ${type}: \\{[\\s\\S]*?\\n  \\w+: \\{`));
  return m ? m[0] : "";
}
function paramBlock(type, key) {
  const m = typeBlock(type).match(new RegExp(`\\{[^{}]*key: "${key}"[^{}]*\\}`));
  return m ? m[0] : "";
}
function field(block, name) {
  const m = block.match(new RegExp(`${name}: "([^"]*)"`));
  return m ? m[1] : null;
}
const darkness = paramBlock("hyperpluck", "darkness");
assert.ok(darkness, "hyperpluck darkness param found");
assert.equal(field(darkness, "max"), "64");
assert.equal(field(darkness, "hardMax"), "1024");
const metaSrc = fs.readFileSync(new URL("../public/node-graph-parameter-metadata.js", import.meta.url), "utf8");
assert.match(metaSrc, /Never use hardMax here/);
assert.match(metaSrc, /source\.max/);
console.log("Definition spawn max stays the slider max (Hyperpluck Darkness 64 / hardMax 1024); comments document hardMax is not the default range.");
