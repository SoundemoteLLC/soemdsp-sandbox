import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../public/node-graph-script-status.js", import.meta.url), "utf8");

function loadStatus() {
  const vmLog = [];
  const errorLog = [];
  const help = [];
  const window = {
    SE: {
      VM(message) { vmLog.push(String(message)); },
      ERROR(message, kind) { errorLog.push({ message: String(message), kind }); },
    },
  };
  const context = vm.createContext({
    window,
    setNodeInteractionHelp(message) { help.push(String(message)); },
  });
  vm.runInContext(source, context);
  return {
    vmLog,
    errorLog,
    help,
    setStatus: (message, ok) => context.setNodeGraphScriptStatus(message, ok),
    isQuiet: (message, ok) => context.nodeGraphScriptStatusIsQuietLog(message, ok),
  };
}

const quiet = [
  "parameter changed",
  "parameter synced",
  "metadata synced",
  "slider adjusted",
  "seed changed",
  "parameter returned to default",
  "timing synced",
  "  parameter changed  ",
];
const logged = [
  "Autosaving",
  "parameter reset to default",
  "script synced",
  "patch saved: demo.json",
  "patch loaded: file",
  "wires cleared",
  "camera adjusted",
  "script synced before save",
];

const quietRun = loadStatus();
for (const message of quiet) {
  assert.equal(quietRun.isQuiet(message, true), true, `expected quiet: ${message}`);
  quietRun.setStatus(message, true);
}
assert.deepEqual(quietRun.vmLog, [], "quiet statuses must not call SE.VM");
assert.deepEqual(quietRun.errorLog, [], "quiet statuses must not call SE.ERROR");
assert.deepEqual(quietRun.help, quiet.map((message) => String(message)), "help strip still receives quiet statuses");

const keepRun = loadStatus();
for (const message of logged) {
  assert.equal(keepRun.isQuiet(message, true), false, `expected log: ${message}`);
  keepRun.setStatus(message, true);
}
assert.deepEqual(
  keepRun.vmLog,
  logged.map((message) => `[status] ${message}`),
  "autosave and real statuses still go to SE.VM",
);
assert.deepEqual(keepRun.errorLog, []);
assert.deepEqual(keepRun.help, logged);

const errorRun = loadStatus();
errorRun.setStatus("parameter changed; schedule blocked", false);
errorRun.setStatus("patch save failed: disk full", false);
errorRun.setStatus("parameter changed", false);
assert.equal(errorRun.isQuiet("parameter changed; schedule blocked", false), false);
assert.equal(errorRun.isQuiet("parameter changed", false), false);
assert.deepEqual(errorRun.vmLog, []);
assert.deepEqual(errorRun.errorLog, [
  { message: "[status] parameter changed; schedule blocked", kind: "status" },
  { message: "[status] patch save failed: disk full", kind: "status" },
  { message: "[status] parameter changed", kind: "status" },
]);
assert.equal(errorRun.help.length, 3);

errorRun.setStatus("", true);
errorRun.setStatus(null, true);
assert.deepEqual(errorRun.vmLog, [], "empty messages stay out of the log");

console.log("Script status quiet log: per-tweak statuses skip SE.VM, help strip still updates, autosave and errors still log.");