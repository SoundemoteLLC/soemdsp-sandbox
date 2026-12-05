// B1 variations store: a pure client over the /api/variations and
// /api/patches/rename|remove endpoints. The client never sends a path;
// it sends `base` (the parent stem) and `name`. No UI.

const NODE_GRAPH_PRESET_NAME_MAX = 64;
const NODE_GRAPH_PRESET_UNSAFE_CHARS = /[\\/:*?"<>|\x00-\x1f]/g;
const NODE_GRAPH_PRESET_RESERVED = new Set([
  "CON", "PRN", "AUX", "NUL",
  "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
  "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
]);

function nodeGraphIsReservedPresetName(value) {
  const stem = String(value || "").split(".", 1)[0].toUpperCase();
  return NODE_GRAPH_PRESET_RESERVED.has(stem);
}

function nodeGraphSanitizePresetName(value, maxLen) {
  const limit = Number.isFinite(maxLen) ? maxLen : NODE_GRAPH_PRESET_NAME_MAX;
  if (typeof value !== "string") return "";
  let text = value.trim();
  if (text.includes("..")) return "";
  text = text.replace(NODE_GRAPH_PRESET_UNSAFE_CHARS, "").trim().replace(/\.+$/, "");
  if (!text) return "";
  if (text.length > limit) {
    text = text.slice(0, limit).trim().replace(/\.+$/, "");
  }
  if (!text || text.includes("..") || nodeGraphIsReservedPresetName(text)) return "";
  return text;
}

function nodeGraphNextUntitledPresetName(existingNames) {
  const used = new Set();
  for (const raw of existingNames || []) {
    const name = String(raw || "").trim().toLowerCase();
    if (name) used.add(name);
  }
  let n = 1;
  while (used.has(`untitled ${n}`)) n += 1;
  return `Untitled ${n}`;
}

function nodeGraphNextVariationAutoName(existingNames) {
  const used = new Set();
  for (const raw of existingNames || []) {
    const text = String(raw || "").trim();
    if (/^\d+$/.test(text)) used.add(Number(text));
  }
  let n = 1;
  while (used.has(n)) n += 1;
  return String(n);
}

function nodeGraphPresetStoreQuery(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

// Saved patches sit centred on the origin (nodeGraphCenterPatchOnOrigin); the caller's object is untouched.
function nodeGraphPresetStoreCenteredBody(patch) {
  const copy = JSON.parse(JSON.stringify(patch));
  if (typeof nodeGraphCenterPatchOnOrigin === "function") nodeGraphCenterPatchOnOrigin(copy);
  return JSON.stringify(copy);
}

async function nodeGraphPresetStoreJson(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const result = await response.json().catch(() => ({}));
  const body = result && typeof result === "object" ? result : {};
  const ok = response.ok && body.ok !== false;
  return { ...body, ok, httpStatus: response.status };
}

async function nodeGraphListVariations(base) {
  return nodeGraphPresetStoreJson(
    `/api/variations${nodeGraphPresetStoreQuery({ base })}`,
  );
}

async function nodeGraphLoadVariationFile(base, name) {
  const url = `/api/variations/file${nodeGraphPresetStoreQuery({ base, name })}`;
  const response = await fetch(url, { cache: "no-store" });
  const text = await response.text();
  if (!response.ok) {
    let error = `HTTP ${response.status}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.error) error = String(parsed.error);
    } catch {
      /* the error body is not JSON */
    }
    return { ok: false, error, httpStatus: response.status };
  }
  try {
    return { ok: true, patch: JSON.parse(text), httpStatus: response.status };
  } catch (error) {
    return { ok: false, error: `variation JSON parse failed: ${error}`, httpStatus: response.status };
  }
}

async function nodeGraphSaveVariation(base, patch, options) {
  const opts = options || {};
  const query = nodeGraphPresetStoreQuery({
    base,
    name: opts.name,
    overwrite: opts.overwrite ? "1" : "",
    expectedMtimeMs: opts.expectedMtimeMs,
    expectedSize: opts.expectedSize,
  });
  return nodeGraphPresetStoreJson(`/api/variations/save${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: nodeGraphPresetStoreCenteredBody(patch),
  });
}

async function nodeGraphRenameVariation(base, name, newName) {
  return nodeGraphPresetStoreJson(
    `/api/variations/rename${nodeGraphPresetStoreQuery({ base, name, newName })}`,
    { method: "POST" },
  );
}

async function nodeGraphRemoveVariation(base, name) {
  return nodeGraphPresetStoreJson(
    `/api/variations/remove${nodeGraphPresetStoreQuery({ base, name })}`,
    { method: "POST" },
  );
}

async function nodeGraphRenameUserPreset(filename, newName) {
  return nodeGraphPresetStoreJson(
    `/api/patches/rename${nodeGraphPresetStoreQuery({ filename, name: newName })}`,
    { method: "POST" },
  );
}

async function nodeGraphRemoveUserPreset(filename) {
  return nodeGraphPresetStoreJson(
    `/api/patches/remove${nodeGraphPresetStoreQuery({ filename })}`,
    { method: "POST" },
  );
}

// Delete Preset / Delete Variation never hard-delete: the server moves the file into a .trash folder
// (original relative path plus a timestamp) so it can be recovered.
async function nodeGraphTrashPreset(filename, source) {
  return nodeGraphPresetStoreJson(
    `/api/patches/trash${nodeGraphPresetStoreQuery({ filename, source })}`,
    { method: "POST" },
  );
}

async function nodeGraphTrashVariation(base, name) {
  return nodeGraphPresetStoreJson(
    `/api/variations/trash${nodeGraphPresetStoreQuery({ base, name })}`,
    { method: "POST" },
  );
}

async function nodeGraphAllocateUntitledPresetName() {
  const response = await fetch("/api/patches", { cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok === false) {
    return {
      ok: false,
      error: result.error || `HTTP ${response.status}`,
      httpStatus: response.status,
    };
  }
  const names = [];
  for (const entry of result.patches || []) {
    if (entry && entry.name) names.push(String(entry.name));
    if (entry && entry.filename) {
      const stem = String(entry.filename).replace(/\.json$/i, "");
      if (stem) names.push(stem);
    }
  }
  return { ok: true, name: nodeGraphNextUntitledPresetName(names), httpStatus: response.status };
}

async function nodeGraphSaveUserPreset(name, patch, options) {
  const opts = options || {};
  const query = nodeGraphPresetStoreQuery({
    name,
    overwrite: opts.overwrite ? "1" : "",
    expectedMtimeMs: opts.expectedMtimeMs,
    expectedSize: opts.expectedSize,
  });
  return nodeGraphPresetStoreJson(`/api/patches/save-named${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: nodeGraphPresetStoreCenteredBody(patch),
  });
}
