#!/usr/bin/env node
// Disabling a module must never stop the audio engine (headless Chrome, SwiftShader).
// The owner's repro: a Display chain (Display In -> Subpixel -> Screen Glass -> Display Out) next to a
// Hypersaw2 on Output. Disabling Subpixel (or any module) is a bypass toggle, the plan shape stays the
// same and the host sends setConnections. That payload once carried reachableNodes: [] (the live plan has
// no reachable list), the worklet read it as "nothing reachable", compiled 0 native nodes and went silent.
//   node scripts/test_bypass_keeps_audio.mjs
import assert from "node:assert/strict";
import { openPage } from "./lib/display-lanes-page.mjs";

const { page, pageErrors, close } = await openPage();
try {
  await page.evaluate(() => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes = [];
    for (const k of Object.keys(p)) if (Array.isArray(p[k]) && k !== "nodes") p[k] = [];
    const add = (type, id, gx, gy) => p.nodes.push(createNodeGraphPatchNode(type, { id, gx, gy }));
    add("displayIn", "din", 2, 2);
    add("subpixel", "sp", 12, 2);
    add("screenBend", "sg", 24, 2);
    add("displayOut", "dout", 36, 2);
    add("hypersaw2", "hs", 2, 24);
    add("output", "output", 24, 24);
    const c = (sourceNode, sourcePort, destinationNode, destinationPort) => ({ sourceNode, sourcePort, destinationNode, destinationPort, tracePoints: [] });
    p.connections = [
      c("din", "rgba", "sp", "rgba"), c("sp", "rgba", "sg", "rgba"), c("sg", "rgba", "dout", "rgba"),
      c("hs", "Left", "output", "Left"), c("hs", "Right", "output", "Right"),
    ];
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
  });
  await page.waitForTimeout(1200);
  await page.mouse.click(5, 300);
  await page.evaluate(() => toggleNodeGraphLiveOutput());
  await page.waitForFunction(() => ["running", "error"].includes(document.getElementById("nodeLiveStatus")?.textContent), null, { timeout: 60000 });
  assert.equal(await page.evaluate(() => document.getElementById("nodeLiveStatus")?.textContent), "running", "engine started");
  await page.evaluate(() => {
    const live = nodeGraphMvp.live;
    const an = live.context.createAnalyser();
    an.fftSize = 2048;
    live.node.connect(an);
    window.__an = an;
    window.__status = [];
    window.__posts = [];
    live.node.port.addEventListener("message", (e) => {
      const d = e.data || {};
      if (d.type === "nativeGraphStatus") window.__status.push(`${d.status}: ${d.message || ""}`);
    });
    const orig = live.node.port.postMessage.bind(live.node.port);
    live.node.port.postMessage = (m, t) => {
      if (m?.type === "setConnections") window.__posts.push({ reachableNodes: m.reachableNodes, inactiveNodes: m.inactiveNodes });
      return orig(m, t);
    };
  });
  // Peak over ~1 s of analyser windows (event-driven waits only on the page side: rAF).
  const peak = () => page.evaluate(() => new Promise((resolve) => {
    const buf = new Float32Array(window.__an.fftSize);
    let p = 0;
    let n = 0;
    const step = () => {
      window.__an.getFloatTimeDomainData(buf);
      for (const v of buf) p = Math.max(p, Math.abs(v));
      n += 1;
      if (n >= 30) resolve(p); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }));
  const takeStatus = () => page.evaluate(() => { const s = window.__status; window.__status = []; return s; });
  await page.waitForTimeout(1500);
  const p0 = await peak();
  console.log("playing peak", p0.toFixed(4));
  assert.ok(p0 > 0.01, `audio before any toggle: peak ${p0}`);
  await takeStatus();

  const toggle = (id) => page.evaluate((id) => toggleNodeGraphModuleBypassFromNode(document.querySelector(`[data-node="${id}"]`), null), id);
  for (const id of ["sp", "sg", "din", "dout"]) {
    assert.equal(await toggle(id), true, `toggle ${id} off`);
    await page.waitForTimeout(800);
    const off = await peak();
    const sOff = await takeStatus();
    assert.equal(await toggle(id), true, `toggle ${id} on`);
    await page.waitForTimeout(800);
    const on = await peak();
    const sOn = await takeStatus();
    console.log(`${id}: disabled peak ${off.toFixed(4)}, re-enabled peak ${on.toFixed(4)}`);
    const dead = [...sOff, ...sOn].filter((s) => /nodes=0|graph not compiled/.test(s));
    assert.deepEqual(dead, [], `native graph emptied after toggling ${id}`);
    assert.ok(off > 0.01, `audio keeps playing with ${id} disabled: peak ${off}`);
    assert.ok(on > 0.01, `audio keeps playing after ${id} is re-enabled: peak ${on}`);
  }
  const posts = await page.evaluate(() => window.__posts);
  assert.ok(posts.length >= 8, `bypass toggles went out as setConnections (${posts.length})`);
  for (const m of posts) {
    assert.ok(!(Array.isArray(m.reachableNodes) && m.reachableNodes.length === 0), "setConnections never sends an empty reachable list");
  }
  assert.equal(await page.evaluate(() => document.getElementById("nodeLiveStatus")?.textContent), "running", "engine still running");
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join(" | ")}`);
  console.log("OK");
} finally {
  await close();
}
