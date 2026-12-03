import fs from "node:fs";
import assert from "node:assert/strict";
async function load(path) {
  const module = await WebAssembly.compile(fs.readFileSync(path));
  const imports = {};
  for (const i of WebAssembly.Module.imports(module)) { imports[i.module] ??= {}; imports[i.module][i.name] = () => 0; }
  return (await WebAssembly.instantiate(module, imports)).exports;
}
const path = process.argv[2];
function configure(x, h, num = 1, den = 4) {
  x.soemdsp_ping_pong_delay_set_params(h, 0.35, 0.35, 1, num, den, 0, 0, 25,
    0, 0.35, 0.25, 1, 8000, 20, 120, 44100, 1);
}
async function velvet(withPing) {
  const x = await load(path), baseline = x.soemdsp_memory_stat(0);
  const reverb = x.soemdsp_velvet_reverb_create(44100);
  assert.ok(reverb > 0);
  x.soemdsp_velvet_reverb_set_seed(reverb, 15990300);
  const reverbBytes = x.soemdsp_memory_stat(0);
  let ping = 0;
  if (withPing) {
    ping = x.soemdsp_ping_pong_delay_create(); configure(x, ping);
    assert.ok(x.soemdsp_memory_stat(0) > reverbBytes, "Ping rings must belong to the shared pool");
  }
  const out = new Float64Array(44100);
  for (let i = 0; i < out.length; i++) {
    if (withPing && i === 4096) configure(x, ping, 1, 1);
    if (withPing) x.soemdsp_ping_pong_delay_process_block(ping, 1);
    out[i] = x.soemdsp_velvet_reverb_sample(reverb, Number(i === 0), Number(i === 0),
      300, 1.8961226957377613, 0.43181818181818177, 0.5636363636363636, 44100,
      0.36908702394560544, 719.3758560952748, -96, 0.6299212598425195,
      5.04029625369127, 0.8636363636363636, 0);
  }
  assert.ok(out.every(Number.isFinite));
  if (withPing) { x.soemdsp_ping_pong_delay_destroy(ping); assert.equal(x.soemdsp_memory_stat(0), reverbBytes); }
  x.soemdsp_velvet_reverb_destroy(reverb);
  assert.equal(x.soemdsp_memory_stat(0), baseline);
  return out;
}
assert.deepEqual(await velvet(true), await velvet(false), "Ping allocation/growth must not modify Velvet audio");
const budget = await load(path);
budget.soemdsp_memory_set_budget_mb(1);
const h = budget.soemdsp_ping_pong_delay_create();
configure(budget, h, 1, 1);
assert.equal(budget.soemdsp_memory_stat(0), 0, "partial stereo allocation failure must release its first ring");
budget.soemdsp_ping_pong_delay_destroy(h);
async function pingOnly(file) {
  const x = await load(file), h = x.soemdsp_ping_pong_delay_create();
  x.soemdsp_ping_pong_delay_set_seed(h, 3026679);
  configure(x, h);
  const out = new Float64Array(48000);
  for (let i = 0; i < out.length; i++) {
    if (i === 2048) configure(x, h, 1, 1);
    if (i === 8192) configure(x, h);
    const p = x.soemdsp_ping_pong_delay_block_input_ptr(h) / 8;
    new Float64Array(x.memory.buffer)[p] = i % 257 === 0 ? 0.25 : 0;
    x.soemdsp_ping_pong_delay_process_block(h, 1);
    out[i] = new Float64Array(x.memory.buffer)[x.soemdsp_ping_pong_delay_block_output_left_ptr(h) / 8];
  }
  x.soemdsp_ping_pong_delay_destroy(h);
  return out;
}
if (process.argv[3]) assert.deepEqual(await pingOnly(path), await pingOnly(process.argv[3]), "allocator-only change must null for Ping audio");
console.log("PASS shared ring ownership, unaffected Velvet impulse, growth/release, allocation-failure cleanup, Ping audio null");
