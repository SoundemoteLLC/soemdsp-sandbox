// Command Center / toolbar Play: a single click starts play immediately
// with no lock. A left double-click (second click in the system
// double-click window) keeps that play and adds the unfocused lock.
// Real page on its own server.py port unless SANDBOX_URL is set.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = createRequire(path.join(root, "package.json"))("playwright")); }

const playingish = (transport) => transport === "playing" || transport === "starting";

let server = null;
let browser = null;
try {
  let baseUrl = process.env.SANDBOX_URL;
  if (!baseUrl) {
    const port = await freePort();
    server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--port", String(port)], { cwd: root, stdio: "ignore" });
    baseUrl = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i += 1) {
      try { if ((await fetch(baseUrl)).ok) break; } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
  const start = page.locator("#nodeBootStartButton");
  if (await start.isVisible().catch(() => false)) {
    await start.click();
  }
  await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });
  await page.waitForTimeout(1500);

  const resetTransport = async () => {
    await page.evaluate(() => {
      if (typeof nodeGraphLiveSetKeepPlayingWhenUnfocused === "function") {
        nodeGraphLiveSetKeepPlayingWhenUnfocused(false);
      }
      if (typeof nodeGraphTransportHandleAction === "function") {
        nodeGraphTransportHandleAction("stop");
      }
    });
    await page.waitForFunction(() => {
      const t = typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : "stopped";
      return t === "stopped" && !nodeGraphMvp?.live?.keepPlayingWhenUnfocused;
    }, null, { timeout: 20000 });
  };

  const readState = () => page.evaluate(() => ({
    transport: typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : null,
    keep: Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused),
    toolbarLocked: Boolean(document.getElementById("nodeTransportPlay")?.classList.contains("is-keep-playing")),
    ccLocked: Boolean(document.querySelector("#nodeSceneTransportGroup [data-transport-action='play']")?.classList.contains("is-keep-playing")),
  }));

  // Spy the live handlers around a sync button click / synthetic double-click so
  // we measure dispatch, not how long the audio engine takes to come up.
  const probe = async (selector, mode) => page.evaluate(({ selector, mode }) => {
    const button = document.querySelector(selector);
    if (!button) throw new Error("missing " + selector);
    const origAction = nodeGraphTransportHandleAction;
    const origToggle = typeof nodeGraphLiveToggleKeepPlayingWhenUnfocused === "function"
      ? nodeGraphLiveToggleKeepPlayingWhenUnfocused
      : null;
    const actions = [];
    let toggles = 0;
    let playAt = null;
    const t0 = performance.now();
    nodeGraphTransportHandleAction = function(action, btn) {
      actions.push(action);
      if (action === "play" && playAt == null) playAt = performance.now() - t0;
      return origAction.apply(this, arguments);
    };
    if (origToggle) {
      nodeGraphLiveToggleKeepPlayingWhenUnfocused = function() {
        toggles += 1;
        return origToggle.apply(this, arguments);
      };
    }
    try {
      if (mode === "single") {
        button.click();
      } else {
        const fire = (type, detail) => {
          button.dispatchEvent(new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: window,
            button: 0,
            detail,
          }));
        };
        fire("click", 1);
        fire("click", 2);
        fire("dblclick", 2);
      }
      return {
        actions,
        toggles,
        playAt,
        transport: typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : null,
        keep: Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused),
      };
    } finally {
      nodeGraphTransportHandleAction = origAction;
      if (origToggle) nodeGraphLiveToggleKeepPlayingWhenUnfocused = origToggle;
    }
  }, { selector, mode });

  const waitPlaying = async (wantLock) => {
    await page.waitForFunction((wantLock) => {
      const t = typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : "";
      const keep = Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused);
      return (t === "playing" || t === "starting") && keep === wantLock;
    }, wantLock, { timeout: 15000 });
    return readState();
  };

  await page.locator("#nodeTransportPlay").waitFor({ state: "visible", timeout: 20000 });
  await page.evaluate(() => {
    if (typeof openNodeGraphUnifiedWindowPage === "function") {
      openNodeGraphUnifiedWindowPage("commandCenter", { force: true, position: { left: 24, top: 24 } });
    } else if (typeof openNodeGraphCommandCenter === "function") {
      openNodeGraphCommandCenter(24, 24);
    }
  });
  await page.locator("#nodeSceneTransportGroup [data-transport-action='play']").waitFor({ state: "visible", timeout: 20000 });

  const cases = [
    { name: "toolbar", selector: "#nodeTransportPlay", lockKey: "toolbarLocked" },
    { name: "Command Center", selector: "#nodeSceneTransportGroup [data-transport-action='play']", lockKey: "ccLocked" },
  ];

  for (const item of cases) {
    await resetTransport();
    const single = await probe(item.selector, "single");
    assert.ok(single.actions.includes("play"), item.name + " single click should dispatch play, got " + JSON.stringify(single.actions));
    assert.ok(!single.actions.includes("pause") && !single.actions.includes("stop"), item.name + " single click should not stop play");
    assert.equal(single.toggles, 0, item.name + " single click must not toggle the lock");
    assert.equal(single.keep, false, item.name + " single click must not lock");
    assert.ok(single.playAt != null && single.playAt < 50, item.name + " play must be dispatched immediately, took " + single.playAt + "ms");
    const singleState = await waitPlaying(false);
    assert.ok(playingish(singleState.transport), item.name + " single click should leave transport playing, got " + singleState.transport);
    assert.equal(singleState.keep, false, item.name + " single click must stay unlocked after the engine starts");
    assert.equal(singleState[item.lockKey], false, item.name + " single click must not show the lock glyph");

    await resetTransport();
    const dbl = await probe(item.selector, "double");
    assert.ok(dbl.actions.includes("play"), item.name + " double-click should dispatch play, got " + JSON.stringify(dbl.actions));
    assert.ok(!dbl.actions.includes("pause") && !dbl.actions.includes("stop"), item.name + " second click must not toggle play off, got " + JSON.stringify(dbl.actions));
    assert.equal(dbl.toggles, 1, item.name + " double-click should toggle the lock once, got " + dbl.toggles);
    assert.equal(dbl.keep, true, item.name + " double-click should lock immediately");
    assert.ok(dbl.playAt != null && dbl.playAt < 50, item.name + " first click of a double-click must play immediately, took " + dbl.playAt + "ms");
    const dblState = await waitPlaying(true);
    assert.ok(playingish(dblState.transport), item.name + " double-click should leave transport playing, got " + dblState.transport);
    assert.equal(dblState.keep, true, item.name + " double-click should stay locked after the engine starts");
    assert.equal(dblState[item.lockKey], true, item.name + " double-click should show the lock glyph");
  }

  // Lock must survive pause, stop, and a later play. Only the explicit
  // toggle turns it off.
  await resetTransport();
  await probe("#nodeTransportPlay", "double");
  await waitPlaying(true);
  // Pause only applies once the engine is fully playing, not while "starting".
  await page.waitForFunction(() => {
    const t = typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : "";
    return t === "playing" && Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused);
  }, null, { timeout: 30000 });
  await page.evaluate(() => nodeGraphTransportHandleAction("pause"));
  await page.waitForFunction(() => {
    const t = typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : "";
    return t === "paused" && Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused);
  }, null, { timeout: 15000 });
  let afterPause = await readState();
  assert.equal(afterPause.transport, "paused", "pause should pause, got " + afterPause.transport);
  assert.equal(afterPause.keep, true, "pause must keep the unfocused lock");
  assert.equal(afterPause.toolbarLocked, true, "pause must keep the lock glyph");
  assert.equal(afterPause.ccLocked, true, "pause must keep the Command Center lock glyph");

  await page.evaluate(() => nodeGraphTransportHandleAction("play"));
  afterPause = await waitPlaying(true);
  assert.ok(playingish(afterPause.transport), "play after pause should resume, got " + afterPause.transport);
  assert.equal(afterPause.keep, true, "play after pause must keep the unfocused lock");
  assert.equal(afterPause.toolbarLocked, true, "play after pause must keep the lock glyph");

  await page.evaluate(() => nodeGraphTransportHandleAction("stop"));
  await page.waitForFunction(() => {
    const t = typeof nodeGraphLiveTransportUiState === "function" ? nodeGraphLiveTransportUiState() : "";
    return t === "stopped" && Boolean(nodeGraphMvp?.live?.keepPlayingWhenUnfocused);
  }, null, { timeout: 20000 });
  const afterStop = await readState();
  assert.equal(afterStop.transport, "stopped", "stop should stop, got " + afterStop.transport);
  assert.equal(afterStop.keep, true, "stop must keep the unfocused lock");
  assert.equal(afterStop.toolbarLocked, true, "stop must keep the lock glyph while stopped");
  assert.equal(afterStop.ccLocked, true, "stop must keep the Command Center lock glyph while stopped");

  await page.evaluate(() => nodeGraphTransportHandleAction("play"));
  const afterReplay = await waitPlaying(true);
  assert.ok(playingish(afterReplay.transport), "play after stop should start with the lock still on, got " + afterReplay.transport);
  assert.equal(afterReplay.keep, true, "play after stop must keep the unfocused lock");
  assert.equal(afterReplay.toolbarLocked, true, "play after stop must keep the lock glyph");
  assert.equal(afterReplay.ccLocked, true, "play after stop must keep the Command Center lock glyph");

  await page.evaluate(() => nodeGraphLiveToggleKeepPlayingWhenUnfocused());
  await page.waitForFunction(() => !nodeGraphMvp?.live?.keepPlayingWhenUnfocused, null, { timeout: 5000 });
  const afterUnlock = await readState();
  assert.equal(afterUnlock.keep, false, "the explicit lock toggle should still turn the lock off");
  assert.equal(afterUnlock.toolbarLocked, false, "unlocking should clear the lock glyph");

  assert.equal(errors.length, 0, "page errors: " + errors.join(" | "));
  console.log("test_command_center_play_lock: ok");
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
}
