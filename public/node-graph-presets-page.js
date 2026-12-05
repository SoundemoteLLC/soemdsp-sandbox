// Circuit Explorer: fullscreen library, using the existing audition and Canvas paths.
// Search, Both/Factory/User, one folder list, Save Preset / Save Variation /
// Load / Remove / Rename, and first-iteration audition (▶).
// Confirm steps clear on events, never a timer. Hosted / static sites are load-only.
// ▶ previews the chosen preset in a separate live engine. It never replaces
// the live patch, undo stack, canvas, selection or live mark. Load is the only
// action that replaces the live patch. No test note, no offline render.
// Autoplay and up/down move through visible presets without replacing the live patch.

const NODE_GRAPH_PRESET_EXPLORER_SOURCE = Object.freeze({
  both: "both",
  factory: "factory",
  user: "user",
});

const NODE_GRAPH_PRESET_EXPLORER_SOURCE_KEY = "soemdsp-sandbox.presetExplorer.source";

function nodeGraphPresetExplorerStoredSource() {
  try {
    if (typeof localStorage === "undefined") return NODE_GRAPH_PRESET_EXPLORER_SOURCE.both;
    const value = String(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_SOURCE_KEY) || "");
    if (NODE_GRAPH_PRESET_EXPLORER_SOURCE[value]) return value;
  } catch {
    /* storage may be blocked */
  }
  return NODE_GRAPH_PRESET_EXPLORER_SOURCE.both;
}

function nodeGraphPresetExplorerPersistSource(key) {
  if (!NODE_GRAPH_PRESET_EXPLORER_SOURCE[key]) return;
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_SOURCE_KEY, key);
  } catch {
    /* storage may be blocked */
  }
}

const NODE_GRAPH_PRESET_EXPLORER_AUTOPLAY_KEY = "soemdsp-sandbox.presetExplorer.autoplay";
const NODE_GRAPH_PRESET_EXPLORER_FAVORITES_KEY = "soemdsp-sandbox.presetExplorer.favorites";
const NODE_GRAPH_PRESET_EXPLORER_SPLIT_KEY = "soemdsp-sandbox.presetExplorer.split";
const NODE_GRAPH_PRESET_EXPLORER_FOLDER_WIDTH_KEY = "soemdsp-sandbox.presetExplorer.folderWidth";
const NODE_GRAPH_PRESET_EXPLORER_VIEW_KEY = "soemdsp-sandbox.presetExplorer.view";
const NODE_GRAPH_EXPLORER_LIBRARIES_KEY="soemdsp-sandbox.explorer.libraries";

function nodeGraphLibraryBaseUrl() { return new URL("./",location.href).href; }

function normalizeNodeGraphLibrary(manifest,baseUrl,id) {
  if(!manifest||typeof manifest!=="object"||Array.isArray(manifest)||typeof manifest.name!=="string"||!manifest.name.trim()||!Array.isArray(manifest.banks))throw new Error("Library needs a name and a banks array");
  if(manifest.version!==undefined&&manifest.version!==1)throw new Error("Unsupported library version");
  const names=new Set();
  const banks=manifest.banks.map(bank=>{
    if(!bank||typeof bank.name!=="string"||!bank.name.trim()||!Array.isArray(bank.patches)||bank.banks!==undefined)throw new Error("Banks need a name and patch paths; sub-banks are not supported");
    if(names.has(bank.name))throw new Error(`Duplicate bank: ${bank.name}`);
    names.add(bank.name);
    return {name:bank.name,patches:bank.patches.map(path=>{
      if(typeof path!=="string"||!path.trim())throw new Error("Patch paths must be nonempty strings");
      const url=new URL(path,baseUrl);
      if(!["http:","https:"].includes(url.protocol)||url.username||url.password||!url.pathname.toLowerCase().endsWith(".json"))throw new Error(`Unsupported patch path: ${path}`);
      return url.href;
    })};
  });
  return {id,name:manifest.name,banks,manifest,baseUrl};
}

function nodeGraphPresetExplorerStoredLibraries() {
  try {const data=JSON.parse(localStorage.getItem(NODE_GRAPH_EXPLORER_LIBRARIES_KEY)||"[]");return Array.isArray(data)?data:[];}
  catch {return [];}
}

function nodeGraphPresetExplorerLibraries() {
  const state=nodeGraphPresetExplorerState;
  const libraries=state.factoryLibrary?[state.factoryLibrary]:[];
  if(state.user.length)libraries.push(normalizeNodeGraphLibrary({name:"User",version:1,banks:[{name:"Presets",patches:state.user.map(item=>`saved-patches/${encodeURIComponent(item.filename)}`)}]},nodeGraphLibraryBaseUrl(),"user"));
  return [...libraries,...state.importedLibraries];
}

function nodeGraphPresetExplorerImportLibrary(manifest,baseUrl=nodeGraphLibraryBaseUrl()) {
  if(["factory library","user"].includes(String(manifest?.name).trim().toLowerCase()))throw new Error("Factory Library and User are reserved library names");
  const library=normalizeNodeGraphLibrary(manifest,baseUrl,`import:${manifest.name}`);
  const state=nodeGraphPresetExplorerState;
  state.importedLibraries=state.importedLibraries.filter(item=>item.id!==library.id).concat(library);
  localStorage.setItem(NODE_GRAPH_EXPLORER_LIBRARIES_KEY,JSON.stringify(state.importedLibraries.map(({manifest,baseUrl})=>({manifest,baseUrl}))));
  state.libraryId=library.id;state.libraryBank=-1;state.leftPane="library";
  return library;
}

function nodeGraphPresetExplorerLibraryReferences() {
  const state=nodeGraphPresetExplorerState;
  const known=new Set([...state.factory.map(item=>new URL(item.url||`patches/${item.slug}.json`,nodeGraphLibraryBaseUrl()).href),...state.user.map(item=>new URL(`saved-patches/${encodeURIComponent(item.filename)}`,nodeGraphLibraryBaseUrl()).href)]);
  const entries=[];
  for(const library of state.importedLibraries)for(const bank of library.banks)for(const url of bank.patches){
    if(known.has(url))continue;
    known.add(url);
    const filename=decodeURIComponent(new URL(url).pathname.split("/").pop());
    entries.push({id:`library:${url}`,source:"library",slug:filename.replace(/\.json$/i,""),name:filename.replace(/\.json$/i,""),url,folder:"Imported"});
  }
  return entries;
}

function nodeGraphPresetExplorerLibraryContains(item) {
  const state=nodeGraphPresetExplorerState;
  if(state.leftPane!=="library"||!state.libraryId)return true;
  const library=nodeGraphPresetExplorerLibraries().find(entry=>entry.id===state.libraryId);
  if(!library)return false;
  const banks=state.libraryBank<0?library.banks:library.banks.slice(state.libraryBank,state.libraryBank+1);
  const url=new URL(item.source==="user"?`saved-patches/${encodeURIComponent(item.filename)}`:item.url||`patches/${item.slug}.json`,nodeGraphLibraryBaseUrl()).href;
  return banks.some(bank=>bank.patches.includes(url));
}

function nodeGraphPresetExplorerStoredView() {
  try {
    const saved = JSON.parse(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_VIEW_KEY) || "null");
    return saved && typeof saved === "object" ? saved : {};
  } catch { return {}; }
}

function nodeGraphPresetExplorerPersistView() {
  const state = nodeGraphPresetExplorerState;
  const panel = document.getElementById("nodePresetsPage");
  try {
    localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_VIEW_KEY, JSON.stringify({
      open: Boolean(panel && !panel.hidden), folder: state.folder,
      selectedId: state.selectedId, query: state.query, name: state.name,
      tab: state.tab, favoritesOnly: state.favoritesOnly, editMode: state.editMode === true,
      leftPane:state.leftPane, tagFilters:state.tagFilters, closedTagSets:state.closedTagSets,
      libraryId:state.libraryId,libraryBank:state.libraryBank,
      variationPages: state.variationPages, previewVolume: state.previewVolume,
      scrollTop: document.getElementById("nodePresetExplorerList")?.scrollTop || 0,
      folderScrollTop: document.getElementById("nodePresetExplorerFolders")?.scrollTop || 0,
    }));
  } catch { /* browser storage unavailable */ }
}

function nodeGraphPresetExplorerStoredFolderWidth() {
  try {
    const width = Number.parseFloat(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_FOLDER_WIDTH_KEY));
    if (Number.isFinite(width)) return width;
  } catch { /* browser storage unavailable */ }
  return 200;
}

function nodeGraphPresetExplorerSetFolderWidth(value, persist = false) {
  const workspace = document.querySelector(".node-preset-explorer-workspace");
  const max = Math.max(80, Math.min(480, (workspace?.clientWidth || window.innerWidth) * 0.4));
  const width = Math.max(80, Math.min(max, value));
  nodeGraphPresetExplorerState.folderWidth = width;
  workspace?.closest(".node-preset-explorer")?.style.setProperty("--preset-folder-width", `${width}px`);
  const handle = document.getElementById("nodePresetExplorerFolderSplit");
  handle?.setAttribute("aria-valuenow", String(Math.round(width)));
  handle?.setAttribute("aria-valuemax", String(Math.round(max)));
  if (persist) {
    try { localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_FOLDER_WIDTH_KEY, String(width)); }
    catch { /* retain the session width */ }
  }
}

function nodeGraphPresetExplorerStoredSplit() {
  try {
    const value = Number.parseFloat(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_SPLIT_KEY));
    if (Number.isFinite(value)) return Math.max(15, Math.min(85, value));
  } catch { /* browser storage unavailable */ }
  return 60;
}

function nodeGraphPresetExplorerSetSplit(value, persist = false) {
  const percent = Math.max(15, Math.min(85, value));
  nodeGraphPresetExplorerState.split = percent;
  const content = document.querySelector(".node-preset-explorer-content");
  content?.style.setProperty("--preset-list-fraction", `${percent}fr`);
  content?.style.setProperty("--preset-preview-fraction", `${100 - percent}fr`);
  document.getElementById("nodePresetExplorerSplit")?.setAttribute("aria-valuenow", String(Math.round(percent)));
  if (persist) {
    try { localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_SPLIT_KEY, String(percent)); }
    catch { /* keep the in-session split */ }
  }
}

function nodeGraphPresetExplorerSyncTop() {
  const row = document.querySelector(".node-view-tabs");
  document.getElementById("nodePresetsPage")?.style.setProperty("--preset-explorer-top", `${Math.max(0, row?.getBoundingClientRect().bottom || 0)}px`);
}

function nodeGraphPresetExplorerStoredFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_FAVORITES_KEY) || "[]");
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function nodeGraphPresetExplorerStoredAutoplay() {
  try {
    if (typeof localStorage === "undefined") return false;
    const raw = localStorage.getItem(NODE_GRAPH_PRESET_EXPLORER_AUTOPLAY_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* storage may be blocked */
  }
  return false;
}

function nodeGraphPresetExplorerPersistAutoplay(on) {
  const value = on === true ? "true" : "false";
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_AUTOPLAY_KEY, value);
  } catch {
    /* storage may be blocked */
  }
}

const nodeGraphPresetExplorerState = {
  source: nodeGraphPresetExplorerStoredSource(),
  query: "",
  name: "",
  loadOnly: false,
  editMode: false,
  editDraft: null,
  saving: false,
  libraryKnown: false,
  factory: [],
  user: [],
  variationMap: {},
  folderWidth: nodeGraphPresetExplorerStoredFolderWidth(),
  variationPages: Object.create(null),
  previewVolume: 1,
  previewNote:60,
  folder: "",
  leftPane:"folders",
  tagFilters:[],
  closedTagSets:{},
  factoryLibrary:null,
  importedLibraries:[],
  libraryId:"",
  libraryBank:-1,
  openIds: Object.create(null),
  selectedId: "",
  liveId: "",
  confirm: null,
  status: "",
  statusOk: true,
  loading: false,
  refreshSerial: 0,
  catalogFromDisk: false,
  catalogWarnings: [],
  previewId: "",
  autoplay: nodeGraphPresetExplorerStoredAutoplay(),
  favorites: nodeGraphPresetExplorerStoredFavorites(),
  favoritesOnly: false,
  // Control is the first tab and the default; a tab the user picked is restored on the next open.
  tab: "control",
  detailId: "",
  details: new Map(),
  performanceStage: null,
  performanceHome: null,
  previousCanvasMode: "off",
  scopeFrame: 0,
  split: nodeGraphPresetExplorerStoredSplit(),
};

const nodeGraphPresetExplorerPreview = {
  serial: 0,
  starting: false,
  context: null,
  node: null,
  outputGain: null,
  onStatus: null,
  analyser: null,
  samples: null,
};

function nodeGraphPresetExplorerNaturalKey(name) {
  const parts = String(name || "").split(/(\d+)/);
  return parts.map((part) => (/^\d+$/.test(part) ? [0, Number(part)] : [1, part.toLowerCase()]));
}

function nodeGraphPresetExplorerCompareNames(a, b) {
  const ka = nodeGraphPresetExplorerNaturalKey(a);
  const kb = nodeGraphPresetExplorerNaturalKey(b);
  const n = Math.max(ka.length, kb.length);
  for (let i = 0; i < n; i += 1) {
    const xa = ka[i] || [1, ""];
    const xb = kb[i] || [1, ""];
    if (xa[0] !== xb[0]) return xa[0] - xb[0];
    if (xa[1] < xb[1]) return -1;
    if (xa[1] > xb[1]) return 1;
  }
  return 0;
}

function nodeGraphPresetExplorerDisplayName(entry) {
  return String(entry?.name || entry?.label || entry?.stem || entry?.filename || "").trim()
    || String(entry?.slug || "").trim()
    || "Untitled";
}

function nodeGraphPresetExplorerIsLoadOnly(env) {
  const host = String(env?.hostname || "").toLowerCase();
  const protocol = String(env?.protocol || "").toLowerCase();
  if (protocol === "file:") return true;
  if (host === "soundemote.io" || host.endsWith(".soundemote.io")) return true;
  if (env && Object.prototype.hasOwnProperty.call(env, "apiOk")) return env.apiOk === false;
  return false;
}

function nodeGraphPresetExplorerMatchesQuery(entry, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return true;
  const hay = [
    nodeGraphPresetExplorerDisplayName(entry),
    entry?.folder,
    entry?.author,
    entry?.slug,
    entry?.filename,
    entry?.stem,
    ...nodeGraphPatchTagLabels(entry?.tags),
  ]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
  return hay.includes(needle);
}

function nodeGraphPresetExplorerBuildItems(factoryPatches, userPatches) {
  const folders = new Map();
  const root = [];
  for (const entry of factoryPatches || []) {
    const item = {
      type: "preset",
      source: entry.source || "factory",
      id: entry.id || `factory:${String(entry.slug || entry.url || nodeGraphPresetExplorerDisplayName(entry))}`,
      slug: entry.slug || "",
      name: nodeGraphPresetExplorerDisplayName(entry),
      folder: entry.folder || "",
      author: entry.author || "",
      tags: nodeGraphPatchTagLabels(entry.tags),
      tagSets:entry.tags,
      previewBehavior:entry.previewBehavior,
      url: entry.url || "",
      stem: String(entry.slug || "").split("/").pop() || String(entry.label || ""),
      variations: Array.isArray(entry.variations) ? entry.variations.slice() : [],
      variationEntries: Array.isArray(entry.variationEntries) ? entry.variationEntries : null,
      peaks: entry.peaks || entry.thumb || null,
    };
    if (item.folder) {
      if (!folders.has(item.folder)) folders.set(item.folder, []);
      folders.get(item.folder).push(item);
    } else {
      root.push(item);
    }
  }
  for (const entry of userPatches || []) {
    const filename = String(entry.filename || "").trim();
    const stem = filename.replace(/\.json$/i, "");
    root.push({
      type: "preset",
      source: "user",
      id: `user:${filename || stem}`,
      filename,
      stem,
      name: String(entry.name || stem),
      author: entry.author || "",
      tags: nodeGraphPatchTagLabels(entry.tags),
      tagSets:entry.tags,
      previewBehavior:entry.previewBehavior,
      folder: "",
      bytes: entry.bytes,
      modifiedUtc: entry.modifiedUtc,
      variations: [],
      peaks: entry.peaks || entry.thumb || null,
    });
  }
  const top = [];
  for (const [folder, children] of folders) {
    children.sort((a, b) => nodeGraphPresetExplorerCompareNames(a.name, b.name));
    top.push({
      type: "folder",
      source: "factory",
      id: `folder:${folder}`,
      name: folder,
      folder,
      children,
    });
  }
  top.push(...root);
  top.sort((a, b) => nodeGraphPresetExplorerCompareNames(a.name, b.name));
  return top;
}

function nodeGraphPresetExplorerMatchesTags(item) {
  const detail = nodeGraphPresetExplorerState.details.get(item.id);
  const tags = detail?.patch?.tags ?? item.tagSets;
  return nodeGraphPresetExplorerState.tagFilters.every(({set,value}) => Array.isArray(tags?.[set]) && tags[set].includes(value));
}

function nodeGraphPresetExplorerFilterItems(items, query, source, includeUnfavorited = false) {
  const want = source || NODE_GRAPH_PRESET_EXPLORER_SOURCE.both;
  const out = [];
  for (const item of items || []) {
    if (item.type === "folder") {
      const folderHits = nodeGraphPresetExplorerMatchesQuery(item, query);
      const sourceFiltered = nodeGraphPresetExplorerFilterItems(item.children, "", want);
      const children = nodeGraphPresetExplorerFilterItems(item.children, query, want);
      if (folderHits && sourceFiltered.length) out.push({ ...item, children: sourceFiltered });
      else if (children.length) out.push({ ...item, children });
      continue;
    }
    const sourceMatches = want === NODE_GRAPH_PRESET_EXPLORER_SOURCE.both || item.source === want;
    const detail = nodeGraphPresetExplorerState.details.get(item.id);
    const matches = sourceMatches && nodeGraphPresetExplorerMatchesQuery(detail?.tags ? { ...item, tags: detail.tags } : item, query)
      && (includeUnfavorited || !nodeGraphPresetExplorerState.favoritesOnly || nodeGraphPresetExplorerState.favorites.has(item.id))
      && (includeUnfavorited || nodeGraphPresetExplorerMatchesTags(item));
    // Variations belong to their circuit even when saved in a different library.
    const variations = nodeGraphPresetExplorerFilterItems(item.variationItems || [], matches ? "" : query,
      sourceMatches ? NODE_GRAPH_PRESET_EXPLORER_SOURCE.both : want, matches);
    if (!matches && !variations.length) continue;
    out.push(item.variationItems ? { ...item, variationItems: variations } : item);
  }
  return out;
}

function nodeGraphPresetExplorerFindItem(items, id) {
  for (const item of items || []) {
    if (item.id === id) return item;
    if (item.children) {
      const found = nodeGraphPresetExplorerFindItem(item.children, id);
      if (found) return found;
    }
    if (item.variationItems) {
      const found = nodeGraphPresetExplorerFindItem(item.variationItems, id);
      if (found) return found;
    }
  }
  return null;
}

function nodeGraphPresetExplorerParentOfVariation(items, id) {
  for (const item of items || []) {
    if (item.type === "folder" && item.children) {
      const found = nodeGraphPresetExplorerParentOfVariation(item.children, id);
      if (found) return found;
    }
    const vars = item.variationItems || [];
    if (vars.some((row) => row.id === id)) return item;
  }
  return null;
}

function nodeGraphPresetExplorerButtonState(options) {
  const selected = options?.selected || null;
  const confirm = options?.confirm || null;
  const loadOnly = Boolean(options?.loadOnly);
  const hasParent = Boolean(options?.hasParent);
  const isUserPreset = selected?.type === "preset" && selected?.source === "user";
  const isUserVariation = selected?.type === "variation" && selected?.source === "user";
  const isLoadable = selected?.type === "preset" || selected?.type === "variation";
  const canMutate = !loadOnly && options?.editMode === true;
  const labels = {
    savePreset: isLoadable ? "Overwrite" : "Save Preset",
    saveVariation: "Save Variation",
    load: "Load",
    remove: "Delete Preset",
  };
  if (confirm?.type === "load") labels.load = "Confirm Load";
  if (confirm?.type === "overwrite-preset" || confirm?.type === "overwrite-variation") {
    labels[confirm.type === "overwrite-preset" ? "savePreset" : "saveVariation"] = "Confirm Overwrite";
  }
  if (confirm?.type === "remove") labels.remove = "Confirm Delete Preset";
  return {
    labels,
    loadOnly,
    savePresetEnabled: canMutate && isLoadable && selected.source !== "library",
    saveVariationEnabled: canMutate && hasParent,
    loadEnabled: isLoadable,
    // Delete Preset moves the file to the trash, so factory originals can go too (never library references).
    removeEnabled: canMutate && selected?.type === "preset" && (selected.source === "user" || selected.source === "factory"),
  };
}

function nodeGraphPresetExplorerClearConfirm() {
  nodeGraphPresetExplorerState.confirm = null;
}

function nodeGraphPresetExplorerSetStatus(message, ok) {
  nodeGraphPresetExplorerState.status = String(message || "");
  nodeGraphPresetExplorerState.statusOk = ok !== false;
}

function nodeGraphPresetExplorerLiveInfoName() {
  const info = nodeGraphMvp?.patch?.info;
  return String(info?.name || "").trim();
}

function nodeGraphPresetExplorerLiveFilename() {
  return String(nodeGraphMvp?.currentSavedPatchFilename || "").trim().split("/").pop();
}


function nodeGraphPresetExplorerLiveSlug() {
  return String(nodeGraphMvp?.loadedPatchSlug || "").trim().replace(/\.json$/i, "");
}

function nodeGraphPresetExplorerItemIsLoadable(item) {
  return item?.type === "preset" || item?.type === "variation";
}

function nodeGraphPresetExplorerItemMatchesLive(item, options = {}) {
  if (!nodeGraphPresetExplorerItemIsLoadable(item)) return false;
  if (options.useId !== false && nodeGraphPresetExplorerState.liveId && item.id === nodeGraphPresetExplorerState.liveId) {
    return true;
  }
  if (item.type === "variation") return false;
  if (item.source === "user") {
    const file = nodeGraphPresetExplorerLiveFilename().toLowerCase();
    return Boolean(file) && String(item.filename || "").toLowerCase() === file;
  }
  const slug = nodeGraphPresetExplorerLiveSlug().toLowerCase();
  const itemSlug = String(item.slug || "").replace(/\.json$/i, "").toLowerCase();
  if (slug && itemSlug && (slug === itemSlug || slug.endsWith(`/${itemSlug}`))) return true;
  return false;
}

function nodeGraphPresetExplorerNeedsLoad(item) {
  return nodeGraphPresetExplorerItemIsLoadable(item) && !nodeGraphPresetExplorerItemMatchesLive(item);
}

function nodeGraphPresetExplorerInferLiveId(items) {
  const walk = (rows) => {
    for (const row of rows || []) {
      if (nodeGraphPresetExplorerItemMatchesLive(row, { useId: false })) return row.id;
      const found = walk(row.children) || walk(row.variationItems);
      if (found) return found;
    }
    return "";
  };
  return walk(items);
}

function nodeGraphPresetExplorerSyncLiveId(items) {
  if (nodeGraphPresetExplorerState.liveId && nodeGraphPresetExplorerFindItem(items, nodeGraphPresetExplorerState.liveId)) {
    return nodeGraphPresetExplorerState.liveId;
  }
  nodeGraphPresetExplorerState.liveId = nodeGraphPresetExplorerInferLiveId(items);
  return nodeGraphPresetExplorerState.liveId;
}

function nodeGraphPresetExplorerMarkLive(item) {
  if (!item) return;
  nodeGraphPresetExplorerState.liveId = item.id;
}

function nodeGraphPresetExplorerEncodePatchPath(rel) {
  const trimmed = String(rel || "").replace(/\.json$/i, "");
  const parts = trimmed.split("/").filter(Boolean).map((part) => encodeURIComponent(part));
  return `${parts.join("/")}.json`;
}

function nodeGraphPresetExplorerFactoryUrls(selected) {
  const urls = [];
  if (selected?.type === "variation") {
    const folder = selected.folder ? `${selected.folder}/` : "";
    const file = `${selected.base}__variations/${selected.base}__${selected.name}.json`;
    const encoded = nodeGraphPresetExplorerEncodePatchPath(`${folder}${file}`);
    urls.push(`/soemdsp-sandbox/patches/${encoded}`, `/patches/${encoded}`);
  } else if (selected?.url) {
    urls.push(selected.url);
  } else if (selected?.slug) {
    const encoded = nodeGraphPresetExplorerEncodePatchPath(selected.slug);
    urls.push(`/soemdsp-sandbox/patches/${encoded}`, `/patches/${encoded}`);
  }
  return urls;
}


function nodeGraphPresetExplorerAllItems() {
  return nodeGraphPresetExplorerFilterItems(
    nodeGraphPresetExplorerAttachVariations(
      nodeGraphPresetExplorerBuildItems(
        [...nodeGraphPresetExplorerState.factory,...(nodeGraphPresetExplorerState.importedLibraries.length?nodeGraphPresetExplorerLibraryReferences():[])],
        nodeGraphPresetExplorerState.user,
      ),
      nodeGraphPresetExplorerState.variationMap,
    ),
    nodeGraphPresetExplorerState.query,
    nodeGraphPresetExplorerState.source,
  );
}

function nodeGraphPresetExplorerAttachVariations(items, variationMap) {
  return (items || []).map((item) => {
    if (item.type === "folder") {
      return { ...item, children: nodeGraphPresetExplorerAttachVariations(item.children, variationMap) };
    }
    if (item.type !== "preset"||item.source==="library") return item;
    const listed = variationMap[item.stem] || variationMap[item.slug] || [];
    const names = listed.length
      ? listed
      : (item.variationEntries || (item.variations || []).map((name) => ({ name, source: item.source })));
    const variationItems = names.map((row) => {
      const name = typeof row === "string" ? row : row.name;
      const source = typeof row === "string" ? item.source : (row.source || item.source);
      return {
        type: "variation",
        id: `variation:${item.stem}:${name}`,
        name,
        source,
        previewBehavior:row.previewBehavior,
        base: item.stem,
        filename: item.filename || "",
        url: item.url || "",
        folder: item.folder || "",
        bytes: row.bytes,
        modifiedUtc: row.modifiedUtc,
        peaks: row.peaks || row.thumb || null,
      };
    });
    return { ...item, variationItems };
  });
}

function nodeGraphPresetExplorerSelected(items) {
  return nodeGraphPresetExplorerFindItem(items, nodeGraphPresetExplorerState.selectedId);
}

function nodeGraphPresetExplorerHasSaveParent(items) {
  const selected = nodeGraphPresetExplorerSelected(items);
  if (selected?.type === "preset") return true;
  if (selected?.type === "variation") return true;
  if (nodeGraphPresetExplorerLiveFilename()) return true;
  if (nodeGraphPresetExplorerLiveInfoName()) return true;
  return false;
}

function nodeGraphPresetExplorerVisibleRows(items) {
  const out = [];
  const folder = nodeGraphPresetExplorerState.leftPane === "folders" ? nodeGraphPresetExplorerState.folder : "";
  const walk = (rows) => {
    for (const row of rows || []) {
      if (row.type === "folder") {
        if (!folder || row.folder === folder) walk(row.children);
      } else if ((!folder || row.folder === folder)&&nodeGraphPresetExplorerLibraryContains(row)) out.push(row);
    }
  };
  walk(items || nodeGraphPresetExplorerAllItems());
  return out;
}

function nodeGraphPresetExplorerNeighbor(direction, items) {
  const visible = nodeGraphPresetExplorerVisibleRows(items).flatMap((item) => [item, ...(item.variationItems || [])]);
  if (!visible.length) return null;
  const step = direction < 0 ? -1 : 1;
  const selectedId = nodeGraphPresetExplorerState.selectedId;
  let index = visible.findIndex((row) => row.id === selectedId);
  if (index < 0) {
    if (step > 0) {
      return visible.find((row) => nodeGraphPresetExplorerItemIsLoadable(row)) || null;
    }
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      if (nodeGraphPresetExplorerItemIsLoadable(visible[i])) return visible[i];
    }
    return null;
  }
  for (let i = index + step; i >= 0 && i < visible.length; i += step) {
    if (nodeGraphPresetExplorerItemIsLoadable(visible[i])) return visible[i];
  }
  return null;
}

function nodeGraphPresetExplorerPreviewIsActive() {
  return Boolean(
    nodeGraphPresetExplorerState.previewId
    || nodeGraphPresetExplorerPreview.starting
    || nodeGraphPresetExplorerPreview.node,
  );
}

function nodeGraphPresetExplorerTogglePreview() {
  if (nodeGraphPresetExplorerPreviewIsActive()) {
    return nodeGraphPresetExplorerStopPreview({ message: "Preview stopped." });
  }
  const selected = nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems());
  if (nodeGraphPresetExplorerItemIsLoadable(selected)) return nodeGraphPresetExplorerAudition(selected);
}

function nodeGraphPresetExplorerScrollSelectedIntoView() {
  const list = document.getElementById("nodePresetExplorerList");
  const rows = nodeGraphPresetExplorerVisibleRows();
  const index = rows.findIndex((item) => item.id === nodeGraphPresetExplorerState.selectedId
    || item.variationItems?.some((variation) => variation.id === nodeGraphPresetExplorerState.selectedId));
  if (list && index >= 0) {
    const top = rows.slice(0, index).reduce((sum, item) => sum + nodeGraphPresetExplorerRowHeight(item), 0);
    const bottom = top + nodeGraphPresetExplorerRowHeight(rows[index]);
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    nodeGraphPresetExplorerRenderList();
  }
  const row = list && list.querySelector(".node-preset-explorer-row.is-selected");
  if (!row) return;
  row.scrollIntoView({ block: "nearest" });
}

function nodeGraphPresetExplorerApplySelection(item) {
  if (!item) return;
  const state = nodeGraphPresetExplorerState;
  if (state.saving) return false;
  if (state.editDraft && state.editDraft.id !== item.id) {
    nodeGraphPresetExplorerResolvePending(()=>nodeGraphPresetExplorerApplySelection(item));
    return false;
  }
  if(item.type==="preset")nodeGraphPresetExplorerState.variationPages[item.id]=0;
  nodeGraphPresetExplorerState.selectedId = item.id;
  if (item.type === "variation") {
    for (const parent of nodeGraphPresetExplorerVisibleRows()) {
      const index = parent.variationItems?.findIndex((variation) => variation.id === item.id) ?? -1;
      if (index >= 0) nodeGraphPresetExplorerState.variationPages[parent.id] = Math.floor((index + 1) / 10);
    }
  }
  if (item.type === "preset" || item.type === "variation") {
    const field = document.getElementById("nodePresetExplorerName");
    if (field && !nodeGraphPresetExplorerState.confirm) {
      nodeGraphPresetExplorerState.name = state.editDraft?.id === item.id ? state.editDraft.patch.info?.name || item.name : item.name;
      field.value = nodeGraphPresetExplorerState.name;
    }
  }
  nodeGraphPresetExplorerClearConfirm();
  renderNodeGraphPresetExplorer();
  nodeGraphPresetExplorerScrollSelectedIntoView();
  return true;
}

function nodeGraphPresetExplorerToggleFolder(item) {
  if (item?.type !== "folder") return;
  if (nodeGraphPresetExplorerState.saving) return;
  if (nodeGraphPresetExplorerState.editDraft) {
    nodeGraphPresetExplorerResolvePending(()=>nodeGraphPresetExplorerToggleFolder(item));
    return;
  }
  if (nodeGraphPresetExplorerState.openIds[item.id]) {
    delete nodeGraphPresetExplorerState.openIds[item.id];
  } else {
    nodeGraphPresetExplorerState.openIds[item.id] = true;
  }
  nodeGraphPresetExplorerState.selectedId = item.id;
  nodeGraphPresetExplorerClearConfirm();
  renderNodeGraphPresetExplorer();
  nodeGraphPresetExplorerScrollSelectedIntoView();
}

function nodeGraphPresetExplorerMoveSelection(direction) {
  const items = nodeGraphPresetExplorerAllItems();
  const next = nodeGraphPresetExplorerNeighbor(direction, items);
  if (!next) return null;
  const shouldPreview = nodeGraphPresetExplorerState.autoplay === true
    || nodeGraphPresetExplorerPreviewIsActive();
  if (nodeGraphPresetExplorerApplySelection(next) === false) return null;
  if (shouldPreview && nodeGraphPresetExplorerItemIsLoadable(next)
    && nodeGraphPresetExplorerState.previewId !== next.id) {
    void nodeGraphPresetExplorerAudition(next);
  }
  return next;
}

function nodeGraphPresetExplorerEnsureDom(body) {

  if (body.dataset.explorerBuilt === "true") return;
  body.dataset.explorerBuilt = "true";
  body.innerHTML = "";
  const root = document.createElement("div");
  root.className = "node-preset-explorer";
  root.innerHTML = [
    '<div class="node-preset-explorer-toolbar"><div class="node-preset-explorer-toolbar-controls">',
    '<label class="node-preset-explorer-search">',
    '<span class="node-preset-explorer-field-label">Search</span>',
    '<input id="nodePresetExplorerSearch" type="search" placeholder="Search" aria-label="Search circuits" autocomplete="off" spellcheck="false">',
    "</label>",
    '<div class="node-preset-explorer-header">',
    '<div class="node-preset-explorer-switch" role="radiogroup" aria-label="Preset source">',
    '<button type="button" data-source="both" aria-pressed="true">Both</button>',
    '<button type="button" data-source="factory" aria-pressed="false">Factory</button>',
    '<button type="button" data-source="user" aria-pressed="false">User</button>',
    "</div>",
    '<button type="button" id="nodePresetExplorerFavorites" aria-pressed="false" aria-label="Star: favorites only">Star</button>',
    '<button type="button" id="nodePresetExplorerEditMode" aria-pressed="false">Edit</button><strong id="nodePresetExplorerEditing" hidden>EDITING</strong>',
    '<div class="node-preset-explorer-transport">',
    '<button type="button" id="nodePresetExplorerAutoplay" aria-pressed="false" aria-label="Autoplay">Autoplay</button>',
    '<button type="button" id="nodePresetExplorerUp" aria-label="Previous preset">\u25b2</button>',
    '<button type="button" id="nodePresetExplorerDown" aria-label="Next preset">\u25bc</button>',
    '<button type="button" id="nodePresetExplorerRefresh">Refresh</button>',
    "</div>",
    "</div></div></div>",
    '<div class="node-preset-explorer-workspace"><nav id="nodePresetExplorerFolders" aria-label="Circuit folders"></nav><div class="node-preset-explorer-content">',
    '<div class="node-preset-explorer-list-column"><div id="nodePresetExplorerTagFilters" class="node-preset-explorer-tag-filters" aria-label="Active tag filters" hidden></div><div id="nodePresetExplorerList" class="node-preset-explorer-list" role="listbox" aria-label="Presets" tabindex="0"></div></div>',
    '<div id="nodePresetExplorerSplit" class="node-preset-explorer-split" role="separator" aria-label="Circuit list and preview width" aria-orientation="vertical" aria-valuemin="15" aria-valuemax="85" tabindex="0"></div>',
    '<section class="node-preset-explorer-detail" aria-label="Selected preset">',
    // Preset strip: the name (a title outside Edit), its status, and the preset actions.
    '<section class="node-preset-explorer-preset-panel" aria-label="Preset">',
    '<label class="node-preset-explorer-name-field">',
    '<span class="node-preset-explorer-field-label">Name</span>',
    '<input id="nodePresetExplorerName" type="text" placeholder="Name" aria-label="Circuit name" autocomplete="off" spellcheck="false">',
    "</label>",
    '<p id="nodePresetExplorerStatus" class="node-preset-explorer-status" role="status"></p>',
    '<div class="node-preset-explorer-buttons node-preset-explorer-preset-buttons">',
    '<button type="button" data-explorer-action="load" class="node-preset-explorer-load">Load</button>',
    '<button type="button" data-explorer-action="save-preset" class="node-preset-explorer-save-preset">Overwrite</button>',
    '<button type="button" data-explorer-action="remove" class="node-preset-explorer-remove">Delete Preset</button>',
    "</div></section>",
    // Variation strip: Edit-only tools row, the 0-9 grid with stacked step buttons, the always-reserved scope.
    '<section class="node-preset-explorer-variation-panel" aria-label="Variations">',
    '<div class="node-preset-explorer-behavior node-preset-explorer-variation-tools">',
    '<button type="button" data-explorer-action="save-variation" class="node-preset-explorer-save-variation">Save Variation</button>',
    '<button type="button" data-explorer-action="delete-variation">Delete Variation</button>',
    '<label>Behavior <select id="nodePresetExplorerBehavior"><option value="loop">Loop</option><option value="pitched">Pitched</option><option value="oneshot">One-shot</option></select></label>',
    '</div>',
    '<div class="node-preset-explorer-variation-row">',
    '<div id="nodePresetExplorerVariationGrid" role="group" aria-label="Circuit variations"></div>',
    '<div class="node-preset-explorer-variation-step" role="group" aria-label="Step variation">',
    '<button type="button" id="nodePresetExplorerVariationPrevious" aria-label="Previous variation">▲</button>',
    '<button type="button" id="nodePresetExplorerVariationNext" aria-label="Next variation">▼</button>',
    '</div></div>',
    '<div class="node-preset-explorer-preview"><canvas id="nodePresetExplorerScope" aria-label="Preview waveform"></canvas></div>',
    '</section><section class="node-preset-explorer-view-panel" aria-label="Circuit views">',
    '<div class="node-preset-explorer-tabs" role="tablist" aria-label="Preset view">',
    '<button id="nodePresetExplorerControlTab" type="button" role="tab" data-explorer-tab="control" aria-controls="nodePresetExplorerControl" aria-selected="true">Control</button>',
    '<button id="nodePresetExplorerCircuitTab" type="button" role="tab" data-explorer-tab="circuit" aria-controls="nodePresetExplorerCircuit" aria-selected="false">Circuit</button>',
    '<button id="nodePresetExplorerPerformanceTab" type="button" role="tab" data-explorer-tab="performance" aria-controls="nodePresetExplorerPerformance" aria-selected="false">Canvas</button>',
    '<button id="nodePresetExplorerTextTab" type="button" role="tab" data-explorer-tab="text" aria-controls="nodePresetExplorerText" aria-selected="false">Text</button>',
    '</div>',
    '<div id="nodePresetExplorerCircuit" role="tabpanel" aria-labelledby="nodePresetExplorerCircuitTab" hidden><canvas id="nodePresetExplorerCircuitCanvas" aria-label="Read-only circuit diagram"></canvas></div>',
    '<div id="nodePresetExplorerControl" role="tabpanel" aria-labelledby="nodePresetExplorerControlTab" hidden></div>',
    '<pre id="nodePresetExplorerText" role="tabpanel" aria-labelledby="nodePresetExplorerTextTab" tabindex="0" hidden>Select a preset.</pre>',
    '<div id="nodePresetExplorerPerformance" role="tabpanel" aria-labelledby="nodePresetExplorerPerformanceTab"></div>',
    '</section></section></div></div>',
    '<dialog id="nodePresetExplorerUnsaved" aria-label="Unsaved circuit changes"></dialog>',
  ].join("");
  body.append(root);
  root.querySelector("#nodePresetExplorerEditMode").addEventListener("click", () => {
    const state = nodeGraphPresetExplorerState;
    nodeGraphPresetExplorerResolvePending(()=>{
      state.editMode = state.editMode !== true;
      state.confirm = null;
      nodeGraphPresetExplorerPersistView();
      renderNodeGraphPresetExplorer();
    });
  });
  root.querySelector("#nodePresetExplorerBehavior").addEventListener("change",async event=>{
    const state=nodeGraphPresetExplorerState;
    const item=nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems());
    if (!item || state.loadOnly || !state.editMode) return;
    const detail = await nodeGraphPresetExplorerReadDetail(item);
    if (!state.editMode || state.saving || state.selectedId !== item.id || !detail.patch) return;
    nodeGraphPresetExplorerDraft(item,detail).patch.previewBehavior=normalizeNodeGraphPreviewBehavior(event.target.value);
    nodeGraphPresetExplorerDraftChanged();
  });
  for (const [id,delta] of [["nodePresetExplorerVariationPrevious",-1],["nodePresetExplorerVariationNext",1]]) {
    root.querySelector(`#${id}`).addEventListener("click",()=>nodeGraphPresetExplorerStepVariation(delta));
  }
  root.addEventListener("input", nodeGraphPresetExplorerPersistView);
  root.addEventListener("click", nodeGraphPresetExplorerPersistView);
  root.addEventListener("keyup", nodeGraphPresetExplorerPersistView);
  root.querySelector("#nodePresetExplorerList").addEventListener("scroll", nodeGraphPresetExplorerPersistView, { passive: true });
  root.querySelector("#nodePresetExplorerFolders").addEventListener("scroll", nodeGraphPresetExplorerPersistView, { passive: true });
  // Split top bar: the title heads the sidebar column (above Folders / Library / Tags) and the toolbar
  // sits over the list and preview columns, starting at the list column's left edge.
  const sidebar = document.createElement("div");
  sidebar.className = "node-preset-explorer-sidebar";
  const title = document.createElement("strong");
  title.className = "node-preset-explorer-title";
  title.textContent = "Circuit Explorer";
  const main = document.createElement("div");
  main.className = "node-preset-explorer-main";
  const folders = root.querySelector("#nodePresetExplorerFolders");
  folders.before(sidebar);
  sidebar.append(title, folders);
  const content = root.querySelector(".node-preset-explorer-content");
  content.before(main);
  main.append(root.querySelector(".node-preset-explorer-toolbar"), content);
  const folderSplit = document.createElement("div");
  folderSplit.id = "nodePresetExplorerFolderSplit";
  folderSplit.className = "node-preset-explorer-split node-preset-explorer-folder-split";
  folderSplit.tabIndex = 0;
  folderSplit.setAttribute("role", "separator");
  folderSplit.setAttribute("aria-label", "Folder column width");
  folderSplit.setAttribute("aria-orientation", "vertical");
  folderSplit.setAttribute("aria-valuemin", "80");
  sidebar.after(folderSplit);
  nodeGraphPresetExplorerSetFolderWidth(nodeGraphPresetExplorerState.folderWidth);
  folderSplit.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    folderSplit.focus({ preventScroll: true });
    const startX = event.clientX;
    const start = nodeGraphPresetExplorerState.folderWidth;
    watchNodeGraphSectionResizeDrag(event, {
      handle: folderSplit,
      onMove: (point) => nodeGraphPresetExplorerSetFolderWidth(start + point.x - startX),
      onEnd: () => nodeGraphPresetExplorerSetFolderWidth(nodeGraphPresetExplorerState.folderWidth, true),
    });
  });
  folderSplit.addEventListener("dblclick", () => nodeGraphPresetExplorerSetFolderWidth(200, true));
  folderSplit.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const next = event.key === "Home" ? 80 : event.key === "End" ? 480
      : nodeGraphPresetExplorerState.folderWidth + (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 20 : 4);
    nodeGraphPresetExplorerSetFolderWidth(next, true);
  });
  const previewControls = document.createElement("div");
  previewControls.className = "node-preset-explorer-preview-controls";
  const volumeLabel = document.createElement("label");
  volumeLabel.textContent = "Volume";
  const volume = document.createElement("input");
  volume.id = "nodePresetExplorerPreviewVolume";
  volume.type = "range";
  volume.min = "0";
  volume.max = "1";
  volume.step = "0.01";
  volume.value = String(nodeGraphPresetExplorerState.previewVolume);
  volume.addEventListener("input", () => {
    const value = Number(volume.value);
    nodeGraphPresetExplorerState.previewVolume = value;
    const preview = nodeGraphPresetExplorerPreview;
    if (preview.outputGain && preview.context && !preview.starting) {
      preview.outputGain.gain.setTargetAtTime(value, preview.context.currentTime, 0.01);
    }
  });
  volumeLabel.append(volume);
  const previewPlay = document.createElement("button");
  previewPlay.id = "nodePresetExplorerPreviewPlay";
  previewPlay.type = "button";
  previewPlay.addEventListener("click", nodeGraphPresetExplorerTogglePreview);
  previewControls.append(volumeLabel, previewPlay);
  root.querySelector(".node-preset-explorer-view-panel").append(previewControls);
  nodeGraphPresetExplorerSetSplit(nodeGraphPresetExplorerState.split);
  const split = root.querySelector("#nodePresetExplorerSplit");
  split.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    const content = split.parentElement;
    split.focus({ preventScroll: true });
    const width = content.getBoundingClientRect().width - split.getBoundingClientRect().width;
    if (!(width > 0)) return;
    const startX = event.clientX;
    const start = nodeGraphPresetExplorerState.split;
    watchNodeGraphSectionResizeDrag(event, {
      handle: split,
      onMove: (point) => nodeGraphPresetExplorerSetSplit(start + (point.x - startX) / width * 100),
      onEnd: () => nodeGraphPresetExplorerSetSplit(nodeGraphPresetExplorerState.split, true),
    });
  });
  split.addEventListener("dblclick", () => nodeGraphPresetExplorerSetSplit(60, true));
  split.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const next = event.key === "Home" ? 15 : event.key === "End" ? 85
      : nodeGraphPresetExplorerState.split + (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 5 : 1);
    nodeGraphPresetExplorerSetSplit(next, true);
  });
  root.querySelector("#nodePresetExplorerFavorites").addEventListener("click", () => {
    nodeGraphPresetExplorerState.favoritesOnly = !nodeGraphPresetExplorerState.favoritesOnly;
    renderNodeGraphPresetExplorer();
  });
  root.querySelectorAll("[data-explorer-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      nodeGraphPresetExplorerState.tab = button.dataset.explorerTab;
      nodeGraphPresetExplorerRenderDetail();
    });
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const tabs = [...root.querySelectorAll("[data-explorer-tab]")];
      const offset = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs[(tabs.indexOf(button) + offset + tabs.length) % tabs.length];
      stateTab(next.dataset.explorerTab);
    });
  });
  const stateTab = (key) => {
    nodeGraphPresetExplorerState.tab = key;
    nodeGraphPresetExplorerRenderDetail();
    root.querySelector(`[data-explorer-tab="${key}"]`).focus();
  };
  const list = root.querySelector("#nodePresetExplorerList");
  list.addEventListener("scroll", nodeGraphPresetExplorerRenderList, { passive: true });
  const resize = new ResizeObserver(() => {
    const panel = document.getElementById("nodePresetsPage");
    if (panel && !panel.hidden) {
      nodeGraphPresetExplorerSyncTop();
      nodeGraphPresetExplorerSetFolderWidth(nodeGraphPresetExplorerState.folderWidth);
      nodeGraphPresetExplorerRenderList();
      if (nodeGraphPresetExplorerState.performanceStage) nodeGraphLayoutCanvasReapplyTileRects();
      if (nodeGraphPresetExplorerState.tab === "circuit") nodeGraphPresetExplorerRenderDetail();
    }
  });
  resize.observe(list);
  resize.observe(root.querySelector("#nodePresetExplorerPerformance"));
  resize.observe(root.querySelector("#nodePresetExplorerCircuit"));
  const diagram = root.querySelector("#nodePresetExplorerCircuitCanvas");
  resize.observe(diagram, {box:"device-pixel-content-box"});
  const redrawDiagram = () => { diagram._circuitKey = null; nodeGraphPresetExplorerRenderDetail(); };
  diagram.addEventListener("wheel", event => {
    const view = diagram._circuitView;
    if (!view) return;
    event.preventDefault(); event.stopPropagation();
    const box = diagram.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    const wx = view.x + x / view.zoom, wy = view.y + y / view.zoom;
    view.zoom = Math.max(0.02, Math.min(16, view.zoom * Math.exp(-event.deltaY * 0.0015)));
    view.x = wx - x / view.zoom; view.y = wy - y / view.zoom;
    redrawDiagram();
  }, {passive:false});
  diagram.addEventListener("pointerdown", event => {
    if (diagram._circuitView && typeof nodeGraphMiddleDoublePress === "function" && nodeGraphMiddleDoublePress(event, diagram)) {
      event.preventDefault(); event.stopPropagation();
      nodeGraphPresetExplorerCenterCircuit();
      return;
    }
    if ((event.button !== 0 && event.button !== 1) || !diagram._circuitView) return;
    event.preventDefault(); event.stopPropagation();
    diagram.setPointerCapture(event.pointerId);
    diagram._circuitDrag = {x:event.clientX, y:event.clientY, id:event.pointerId};
  });
  diagram.addEventListener("pointermove", event => {
    const drag = diagram._circuitDrag, view = diagram._circuitView;
    if (!drag || !view || drag.id !== event.pointerId) return;
    view.x -= (event.clientX - drag.x) / view.zoom;
    view.y -= (event.clientY - drag.y) / view.zoom;
    drag.x = event.clientX; drag.y = event.clientY;
    redrawDiagram();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    diagram.addEventListener(name, event => {
      if (diagram._circuitDrag?.id === event.pointerId) diagram._circuitDrag = null;
    });
  }
  for (const name of ["mousedown", "auxclick"]) {
    diagram.addEventListener(name, event => {
      if (event.button === 1) event.preventDefault();
    });
  }
  diagram.addEventListener("dblclick", () => { diagram._circuitView = null; redrawDiagram(); });
  window.addEventListener("resize", () => {
    if (nodeGraphPresetExplorerState.tab === "circuit") nodeGraphPresetExplorerRenderDetail();
  });
  const toolbar = document.querySelector(".node-view-tabs");
  if (toolbar) resize.observe(toolbar);

  const search = root.querySelector("#nodePresetExplorerSearch");
  search.addEventListener("input", () => {
    nodeGraphPresetExplorerState.query = search.value;
    nodeGraphPresetExplorerClearConfirm();
    renderNodeGraphPresetExplorer();
  });
  const name = root.querySelector("#nodePresetExplorerName");
  name.addEventListener("input", () => {
    if (!nodeGraphPresetExplorerState.editMode) return;
    nodeGraphPresetExplorerState.name = name.value;
    const item=nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems());
    const draft=item && nodeGraphPresetExplorerDraft(item,nodeGraphPresetExplorerState.details.get(item.id));
    if (!draft) return;
    draft.patch.info={...draft.patch.info,name:name.value};
    nodeGraphPresetExplorerDraftChanged();
  });
  root.querySelectorAll(".node-preset-explorer-switch button").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.getAttribute("data-source");
      if (!NODE_GRAPH_PRESET_EXPLORER_SOURCE[key]) return;
      nodeGraphPresetExplorerState.source = key;
      nodeGraphPresetExplorerPersistSource(key);
      nodeGraphPresetExplorerClearConfirm();
      renderNodeGraphPresetExplorer();
    });
  });
  root.querySelectorAll("[data-explorer-action]").forEach((button) => {
    button.addEventListener("click", () => {
      void nodeGraphPresetExplorerHandleAction(button.getAttribute("data-explorer-action"));
    });
  });
  const autoplay = root.querySelector("#nodePresetExplorerAutoplay");
  autoplay.addEventListener("click", () => {
    nodeGraphPresetExplorerState.autoplay = nodeGraphPresetExplorerState.autoplay !== true;
    nodeGraphPresetExplorerPersistAutoplay(nodeGraphPresetExplorerState.autoplay);
    nodeGraphPresetExplorerClearConfirm();
    renderNodeGraphPresetExplorer();
  });
  root.querySelector("#nodePresetExplorerUp").addEventListener("click", () => {
    nodeGraphPresetExplorerMoveSelection(-1);
  });
  root.querySelector("#nodePresetExplorerDown").addEventListener("click", () => {
    nodeGraphPresetExplorerMoveSelection(1);
  });
  root.querySelector("#nodePresetExplorerRefresh").addEventListener("click", () => {
    void nodeGraphPresetExplorerRefresh({ announce: true });
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const target = event.target;
    const tag = String(target && target.tagName || "");
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    event.preventDefault();
    nodeGraphPresetExplorerMoveSelection(event.key === "ArrowDown" ? 1 : -1);
  });
}

function nodeGraphPresetExplorerRowHeight(item) {
  return 48;
}

function nodeGraphPresetExplorerRenderFolders(items) {
  const nav = document.getElementById("nodePresetExplorerFolders");
  if (!nav) return;
  nav.replaceChildren();
  const state = nodeGraphPresetExplorerState;
  nav.dataset.pane = state.leftPane;
  nav.setAttribute("aria-label", "Circuit library navigation");
  const views = document.createElement("div");
  views.className = "node-preset-explorer-pane-switch";
  views.setAttribute("role","group"); views.setAttribute("aria-label","Library navigation view");
  for (const [key,label] of [["folders","Folders"],["library","Library"],["tags","Tags"]]) {
    const button = document.createElement("button");button.type="button";
    button.textContent=label;button.dataset.leftPane=key;
    button.setAttribute("aria-pressed",String(state.leftPane===key));
    button.addEventListener("click",()=>{
      state.leftPane=key;nav.scrollTop=0;
      document.getElementById("nodePresetExplorerList").scrollTop=0;
      renderNodeGraphPresetExplorer();
      nav.querySelector(`[data-left-pane="${key}"]`)?.focus();
    });
    views.append(button);
  }
  nav.append(views);
  if (state.leftPane === "library") {
    const pick=(library,bank)=>{state.libraryId=library.id;state.libraryBank=bank;document.getElementById("nodePresetExplorerList").scrollTop=0;renderNodeGraphPresetExplorer();};
    for(const library of nodeGraphPresetExplorerLibraries()){
      const button=document.createElement("button");button.type="button";button.textContent=library.name;
      button.dataset.library=library.id;button.setAttribute("aria-pressed",String(state.libraryId===library.id&&state.libraryBank<0));
      button.addEventListener("click",()=>pick(library,-1));nav.append(button);
      library.banks.forEach((bank,index)=>{
        const row=document.createElement("button");row.type="button";row.textContent=bank.name;row.className="node-preset-explorer-bank";
        row.setAttribute("aria-pressed",String(state.libraryId===library.id&&state.libraryBank===index));
        row.addEventListener("click",()=>pick(library,index));nav.append(row);
      });
    }
    const file=document.createElement("input");file.type="file";file.accept=".json,application/json";file.hidden=true;
    file.addEventListener("change",async()=>{
      try{if(file.files?.[0]){nodeGraphPresetExplorerImportLibrary(JSON.parse(await file.files[0].text()));renderNodeGraphPresetExplorer();nodeGraphPresetExplorerPersistView();}}
      catch(error){nodeGraphPresetExplorerSetStatus(error.message,false);renderNodeGraphPresetExplorer();}
    });
    const add=document.createElement("button");add.type="button";add.textContent="Import Library";add.addEventListener("click",()=>file.click());
    nav.append(add,file);
    const url=document.createElement("input");url.type="url";url.placeholder="Manifest URL";url.setAttribute("aria-label","Library manifest URL");
    const load=document.createElement("button");load.type="button";load.textContent="Load Library URL";
    load.addEventListener("click",async()=>{
      try{const href=new URL(url.value,nodeGraphLibraryBaseUrl());if(!["http:","https:"].includes(href.protocol))throw new Error("Library URL must use HTTP or HTTPS");
        const response=await fetch(href,{cache:"no-store",credentials:href.origin===location.origin?"same-origin":"omit"});
        if(!response.ok)throw new Error(`Library HTTP ${response.status}`);
        nodeGraphPresetExplorerImportLibrary(await response.json(),href.href);renderNodeGraphPresetExplorer();nodeGraphPresetExplorerPersistView();
      }catch(error){nodeGraphPresetExplorerSetStatus(error.message,false);renderNodeGraphPresetExplorer();}
    });
    nav.append(url,load);return;
  }
  if (state.leftPane === "tags") {
    for (const [key,set] of Object.entries(nodeGraphPatchTagSets)) {
      const section=document.createElement("details");
      section.dataset.tagSet=key;section.open=!state.closedTagSets[key];
      const heading=document.createElement("summary");heading.textContent=set.label;
      section.append(heading);
      const chips=document.createElement("div");chips.className="node-preset-explorer-tag-options";
      for (const value of set.values) {
        const chip=document.createElement("button");chip.type="button";chip.textContent=value;
        chip.dataset.tagSet=key;chip.dataset.tagValue=value;
        const selected = nodeGraphPresetExplorerSelected(items);
        const selectedTags = state.details.get(selected?.id)?.patch?.tags || selected?.tagSets;
        chip.classList.toggle("has-selected-tag",selectedTags?.[key]?.includes(value) === true);
        chip.classList.toggle("is-filter",state.tagFilters.some(filter=>filter.set===key&&filter.value===value));
        chip.setAttribute("aria-pressed",String(state.editMode ? selectedTags?.[key]?.includes(value) === true : state.tagFilters.some(filter=>filter.set===key&&filter.value===value)));
        chip.addEventListener("click",()=>{
          const item = nodeGraphPresetExplorerSelected(items);
          if (state.editMode) {
            if (nodeGraphPresetExplorerItemIsLoadable(item)) void nodeGraphPresetExplorerTogglePatchTag(item,key,value);
          } else nodeGraphPresetExplorerToggleTagFilter(key,value);
          nav.querySelector(`[data-tag-set="${key}"][data-tag-value="${value}"]`)?.focus();
        });
        chips.append(chip);
      }
      section.append(chips);
      section.addEventListener("toggle",()=>{
        if (!section.isConnected) return;
        state.closedTagSets[key]=!section.open;nodeGraphPresetExplorerPersistView();
      });
      nav.append(section);
    }
    return;
  }
  const add = (folder, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(nodeGraphPresetExplorerState.folder === folder));
    button.addEventListener("click", () => {
      nodeGraphPresetExplorerState.folder = folder;
      document.getElementById("nodePresetExplorerList").scrollTop = 0;
      renderNodeGraphPresetExplorer();
    });
    nav.append(button);
  };
  add("", "📂 Top Level");
  for (const item of items) if (item.type === "folder") add(item.folder, `📁 ${item.name}`);
}

function nodeGraphPresetExplorerToggleTagFilter(set,value) {
  const state=nodeGraphPresetExplorerState;
  const index=state.tagFilters.findIndex(filter=>filter.set===set&&filter.value===value);
  if (index<0) state.tagFilters.push({set,value});else state.tagFilters.splice(index,1);
  document.getElementById("nodePresetExplorerList").scrollTop=0;
  nodeGraphPresetExplorerClearConfirm();renderNodeGraphPresetExplorer();
}

function nodeGraphPresetExplorerRenderTagFilters() {
  const bar=document.getElementById("nodePresetExplorerTagFilters");
  const state=nodeGraphPresetExplorerState;
  bar.replaceChildren();bar.hidden=!state.tagFilters.length;
  for (const {set,value} of state.tagFilters) {
    const chip=document.createElement("button");chip.type="button";
    chip.textContent=`${value} \u2715`;chip.setAttribute("aria-label",`Remove ${nodeGraphPatchTagSets[set].label} filter ${value}`);
    chip.addEventListener("click",()=>nodeGraphPresetExplorerToggleTagFilter(set,value));bar.append(chip);
  }
  if (state.tagFilters.length) {
    const clear=document.createElement("button");clear.type="button";clear.textContent="Clear";
    clear.addEventListener("click",()=>{
      state.tagFilters=[];document.getElementById("nodePresetExplorerList").scrollTop=0;
      nodeGraphPresetExplorerClearConfirm();renderNodeGraphPresetExplorer();
    });
    bar.append(clear);
  }
}

function nodeGraphPresetExplorerRenderTagPills(host, values) {
  host.replaceChildren();
  for (const value of values) {
    const pill = document.createElement("span");
    pill.className = "node-preset-explorer-tag-pill";
    pill.textContent = value;
    host.append(pill);
  }
}

async function nodeGraphPresetExplorerTogglePatchTag(item, key, value) {
  const state = nodeGraphPresetExplorerState;
  if (!state.editMode || state.saving || !nodeGraphPresetExplorerItemIsLoadable(item)) return;
  const detail = await nodeGraphPresetExplorerReadDetail(item);
  if (!state.editMode || state.saving || state.selectedId !== item.id || !detail.patch) return;
  const draft = nodeGraphPresetExplorerDraft(item,detail);
  const tags = normalizeNodeGraphPatchTags(draft.patch.tags) || normalizeNodeGraphPatchTags({});
  tags[key] = tags[key].includes(value) ? tags[key].filter(tag=>tag!==value) : [...tags[key],value];
  draft.patch.tags = tags;
  nodeGraphPresetExplorerDraftChanged();
}

function nodeGraphPresetExplorerRenderList(items) {
  const list = document.getElementById("nodePresetExplorerList");
  if (!list || document.getElementById("nodePresetsPage")?.hidden) return;
  const all = Array.isArray(items) ? items : nodeGraphPresetExplorerAllItems();
  const rows = nodeGraphPresetExplorerVisibleRows(all);
  const offsets = [0];
  for (const item of rows) offsets.push(offsets.at(-1) + nodeGraphPresetExplorerRowHeight(item));
  const maxScroll = Math.max(0, offsets.at(-1) - list.clientHeight);
  const scroll = Math.min(list.scrollTop, maxScroll);
  const first = offsets.findIndex((offset, index) => index < rows.length && offsets[index + 1] > scroll);
  const start = Math.max(0, first - 4);
  let end = start;
  while (end < rows.length && offsets[end] < scroll + list.clientHeight + 376) end++;
  list.replaceChildren();
  const spacer = (height) => {
    const el = document.createElement("div");
    el.style.height = `${height}px`;
    el.setAttribute("aria-hidden", "true");
    list.append(el);
  };
  spacer(offsets[start]);
  for (let i = start; i < end; i++) {
    nodeGraphPresetExplorerRenderRow(rows[i], 0, list);
  }
  spacer(offsets.at(-1) - offsets[end]);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "node-preset-explorer-empty";
    empty.textContent = nodeGraphPresetExplorerState.loading ? "Loading…" : "No presets match.";
    list.append(empty);
  }
  list.scrollTop = scroll;
}

async function nodeGraphPresetExplorerReadDetail(item) {
  const cache = nodeGraphPresetExplorerState.details;
  let detail = cache.get(item.id);
  if (!detail) {
    detail = {};
    cache.set(item.id, detail);
    detail.pending = (async () => {
      if (nodeGraphPresetExplorerFileReference(item)) detail.baseline=await nodeGraphPresetStoreJson(`/api/patches/meta${nodeGraphPresetStoreQuery({filename:nodeGraphPresetExplorerFileReference(item),source:item.source})}`);
      return nodeGraphPresetExplorerFetchItem(item);
    })().then((payload) => {
      const patch = payload.patch || JSON.parse(payload.text);
      detail.tags = nodeGraphPatchTagLabels(patch.tags ?? patch.info?.tags);
      detail.text = JSON.stringify(patch, null, 2);
      detail.patch = patch;
      if (nodeGraphPresetExplorerState.selectedId === item.id) queueMicrotask(renderNodeGraphPresetExplorer);
      return detail;
    }).catch((error) => {
      detail.error = `Could not read ${item.name}: ${error.message || error}`;
      return detail;
    });
  }
  return detail.pending;
}

function nodeGraphPresetExplorerVariationGroup() {
  const items=nodeGraphPresetExplorerAllItems();
  const selected=nodeGraphPresetExplorerSelected(items);
  if (!nodeGraphPresetExplorerItemIsLoadable(selected)) return null;
  const parent=selected.type==="variation" ? nodeGraphPresetExplorerParentOfVariation(items,selected.id) : selected;
  return parent ? {parent,selected,slots:[parent,...(parent.variationItems || [])]} : null;
}

function nodeGraphPresetExplorerItemBehavior(item) {
  const detail=nodeGraphPresetExplorerState.details.get(item?.id);
  return normalizeNodeGraphPreviewBehavior(detail?.patch?.previewBehavior ?? item?.previewBehavior);
}

function nodeGraphPresetExplorerRenderVariationGrid() {
  const grid=document.getElementById("nodePresetExplorerVariationGrid");
  if (!grid) return;
  const state=nodeGraphPresetExplorerState,group=nodeGraphPresetExplorerVariationGroup();
  grid.replaceChildren();
  const slots=group?.slots || [],parent=group?.parent;
  const selectedIndex=slots.findIndex(slot=>slot.id===group?.selected.id);
  // The page is the one holding the selected slot; the step buttons walk slot by slot across pages.
  const page=Math.max(0,Math.floor(selectedIndex/10));
  document.getElementById("nodePresetExplorerVariationPrevious").disabled=!(selectedIndex>0);
  document.getElementById("nodePresetExplorerVariationNext").disabled=!(selectedIndex>=0&&selectedIndex<slots.length-1);
  for(let i=0;i<10;i++) {
    const index=page*10+i,item=slots[index];
    const button=document.createElement("button");button.type="button";button.disabled=!item;
    const number=document.createElement("span");number.textContent=String(index);
    const icon=document.createElement("span");icon.setAttribute("aria-hidden","true");
    if(item){
      const behavior=nodeGraphPresetExplorerItemBehavior(item);
      button.dataset.behavior=behavior;icon.textContent={loop:"➿",pitched:"🎹",oneshot:"💥"}[behavior];
      button.setAttribute("aria-label",`${index===0?"Original":"Variation"} ${index}: ${behavior}`);
      button.setAttribute("aria-pressed",String(group.selected.id===item.id));
      button.addEventListener("click",()=>{
        if(nodeGraphPresetExplorerApplySelection(item)!==false && state.autoplay)void nodeGraphPresetExplorerAudition(item);
      });
      if(!state.details.has(item.id))void nodeGraphPresetExplorerReadDetail(item).then(()=>{
        if(grid.isConnected&&nodeGraphPresetExplorerVariationGroup()?.parent.id===parent.id)nodeGraphPresetExplorerRenderVariationGrid();
      });
    }
    button.append(number,icon);grid.append(button);
  }
  const menu=document.getElementById("nodePresetExplorerBehavior");
  menu.disabled=!group||!state.editMode||state.saving;
  // Behavior is chosen in Edit; browsing reads it from the slot stroke and icon.
  menu.closest("label").hidden=!state.editMode;
  menu.value=nodeGraphPresetExplorerItemBehavior(group?.selected);
}

function nodeGraphPresetExplorerStepVariation(delta) {
  const group=nodeGraphPresetExplorerVariationGroup();
  if(!group)return;
  const index=group.slots.findIndex(slot=>slot.id===group.selected.id);
  const item=group.slots[index+delta];
  if(!item)return;
  if(nodeGraphPresetExplorerApplySelection(item)!==false && nodeGraphPresetExplorerState.autoplay)void nodeGraphPresetExplorerAudition(item);
}

function nodeGraphPresetExplorerReleasePerformance() {
  const state = nodeGraphPresetExplorerState;
  if (!state.performanceStage) return;
  const stage = state.performanceStage;
  state.performanceHome.replaceWith(stage);
  state.performanceStage = null;
  state.performanceHome = null;
  nodeGraphLayoutCanvasClose({ silent: true });
  if (state.previousCanvasMode !== "off") nodeGraphLayoutCanvasOpen(state.previousCanvasMode, { silent: true });
}

const nodeGraphPresetExplorerControlLimit = 8;

// Control lists only dedicated control modules, in circuit order. Each entry id is what
// explorer.controlHidden stores: the node id, or "gradient:<lane>" for a lane with no module.
function nodeGraphPresetExplorerControlEntries(patch) {
  const entries = [];
  const lanes = new Set();
  const types = new Set(["gradient","pitchMutator","knob","pluginSlider","toggleButton","momentaryButton"]);
  for (const node of patch.nodes || []) {
    if (!types.has(node.type)) continue;
    const gradient = node.type === "gradient" && (patch.gradients || []).find(gradient=>gradient.id === node.gradientId);
    if (gradient) {
      if (lanes.has(gradient.id)) continue;
      lanes.add(gradient.id);
      entries.push({id:node.id,type:"gradient",node,gradientId:gradient.id,name:gradient.name || node.alias || "Gradient"});
    } else entries.push({id:node.id,type:node.type,node,name:node.alias || `${nodeGraphNodeLabels[node.type] || node.type} ${node.id.split("-").at(-1)}`});
  }
  for (const gradient of patch.gradients || []) {
    if (!lanes.has(gradient.id)) entries.push({id:`gradient:${gradient.id}`,type:"gradient",gradientId:gradient.id,name:gradient.name || "Gradient"});
  }
  return entries;
}

function nodeGraphPresetExplorerControlHidden(patch) {
  return new Set(patch.explorer?.controlHidden || []);
}

function nodeGraphPresetExplorerControlSetHidden(item, entryId, hidden) {
  const state = nodeGraphPresetExplorerState;
  const detail = state.details.get(item.id);
  if (!state.editMode || state.saving || state.selectedId !== item.id || !detail?.patch) return;
  if (state.editDraft?.id !== item.id) {
    const working = nodeGraphPresetExplorerControlPatch(item,detail);
    const draft = nodeGraphPresetExplorerDraft(item,detail);
    draft.patch = structuredClone(working);
  }
  const draft = state.editDraft;
  const list = new Set(draft.patch.explorer?.controlHidden || []);
  if (hidden) list.add(entryId); else list.delete(entryId);
  const explorer = {...draft.patch.explorer,controlHidden:[...list]};
  if (!list.size) delete explorer.controlHidden;
  if (Object.keys(explorer).length) draft.patch.explorer = explorer; else delete draft.patch.explorer;
  draft.controlHiddenEdited = true;
  nodeGraphPresetExplorerDraftChanged();
}

function nodeGraphPresetExplorerControlPatch(item, detail) {
  const state = nodeGraphPresetExplorerState;
  if (state.editDraft?.id === item.id) return state.editDraft.patch;
  if (state.controlWorking?.id !== item.id) state.controlWorking = {id:item.id,patch:structuredClone(detail.patch)};
  return state.controlWorking.patch;
}

function nodeGraphPresetExplorerControlChange(item, entry, key, value) {
  const state = nodeGraphPresetExplorerState;
  const detail = state.details.get(item.id);
  if (state.saving || state.selectedId !== item.id || !detail?.patch) return;
  let patch = nodeGraphPresetExplorerControlPatch(item,detail);
  if (state.editMode) {
    if (state.editDraft?.id !== item.id) {
      const draft = nodeGraphPresetExplorerDraft(item,detail);
      // A browse audition is temporary; adopting it into Edit makes it saveable.
      draft.patch = structuredClone(patch);
    }
    patch = state.editDraft.patch;
  }
  const node = entry.node && patch.nodes.find(node=>node.id === entry.node.id);
  if (entry.gradientId) {
    const gradient = patch.gradients.find(gradient=>gradient.id === entry.gradientId);
    gradient.position = value;
    if (node) node.params = {...node.params,playhead:value};
  } else if (node) node.params = {...node.params,[key]:value};
  if (state.editMode) {
    state.editDraft.controlEdits ||= [];
    const edit={nodeId:node?.id,key,gradientId:entry.gradientId};
    if (!state.editDraft.controlEdits.some(row=>row.nodeId===edit.nodeId && row.key===key && row.gradientId===edit.gradientId)) state.editDraft.controlEdits.push(edit);
    nodeGraphPresetExplorerDraftChanged({controlInput:true});
  }
  const preview = nodeGraphPresetExplorerPreview;
  if (state.previewId !== item.id || !preview.node || preview.starting) return;
  preview.notePatch = patch;
  if (entry.gradientId) {
    preview.node.port.postMessage({type:"gradientPlayhead",sourceId:nodeGraphGradientSourceId(entry.gradientId,patch),value});
  } else {
    preview.parameterSerial = (preview.parameterSerial || 1) + 1;
    preview.node.port.postMessage({
      type:"setParams",sessionId:1,planSerial:preview.parameterSerial,patchFingerprint:preview.patchFingerprint,
      nodes:nodeGraphBuildLiveParameterNodesForPatch(patch,null,null,{nativeGradientLanes:true}),
      autoSmoothingSeconds:nodeGraphMvp.live.autoSmoothingSeconds,
    });
  }
}

const nodeGraphPresetExplorerControlSections = [
  ["knob","Knobs"],["pluginSlider","Sliders"],["gradient","Gradients"],["pitchMutator","Mutators"],
  ["toggleButton","Toggles"],["momentaryButton","Momentary"],
];

function nodeGraphPresetExplorerKnobArc(radius, fromTurn, toTurn) {
  // Turns are 0..1 across a 270 degree sweep starting at the lower left.
  const point=turn=>{const angle=(-225+turn*270)*Math.PI/180;return [30+radius*Math.cos(angle),30+radius*Math.sin(angle)];};
  const [x0,y0]=point(fromTurn),[x1,y1]=point(toTurn);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${radius} ${radius} 0 ${(toTurn-fromTurn)*270>180?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function nodeGraphPresetExplorerBuildKnob(input) {
  const svgNs="http://www.w3.org/2000/svg";
  const knob=document.createElement("div");knob.className="node-preset-control-knob";knob.setAttribute("aria-hidden","true");
  const svg=document.createElementNS(svgNs,"svg");svg.setAttribute("viewBox","0 0 60 60");
  const make=(name,cls)=>{const element=document.createElementNS(svgNs,name);element.setAttribute("class",cls);svg.append(element);return element;};
  const track=make("path","knob-track");track.setAttribute("d",nodeGraphPresetExplorerKnobArc(24,0,1));
  const cap=make("circle","knob-cap");cap.setAttribute("cx","30");cap.setAttribute("cy","30");cap.setAttribute("r","17");
  const arc=make("path","knob-arc");
  const pointer=make("line","knob-pointer");pointer.setAttribute("x1","30");pointer.setAttribute("y1","30");
  knob.append(svg);
  const draw=()=>{
    const turn=Number(input.value);
    if(turn>0.0005)arc.setAttribute("d",nodeGraphPresetExplorerKnobArc(24,0,Math.min(turn,0.9995)));else arc.removeAttribute("d");
    const angle=(-225+turn*270)*Math.PI/180;
    pointer.setAttribute("x2",(30+15*Math.cos(angle)).toFixed(2));pointer.setAttribute("y2",(30+15*Math.sin(angle)).toFixed(2));
  };
  input.addEventListener("input",draw);
  knob.addEventListener("pointerdown",event=>{
    if(event.button!==0)return;
    event.preventDefault();input.focus({preventScroll:true});
    knob.setPointerCapture(event.pointerId);knob.classList.add("is-dragging");
    const startY=event.clientY,startTravel=Number(input.value);
    const move=moveEvent=>{
      // 200px of vertical travel sweeps the full knob; Shift gives fine travel.
      const span=moveEvent.shiftKey?1000:200;
      const next=String(startTravel+(startY-moveEvent.clientY)/span);
      if(next===input.value)return;
      input.value=next;input.dispatchEvent(new Event("input",{bubbles:true}));
    };
    const end=()=>{
      knob.classList.remove("is-dragging");
      knob.removeEventListener("pointermove",move);knob.removeEventListener("pointerup",end);knob.removeEventListener("lostpointercapture",end);
      input.dispatchEvent(new Event("change",{bubbles:true}));
    };
    knob.addEventListener("pointermove",move);knob.addEventListener("pointerup",end);knob.addEventListener("lostpointercapture",end);
  });
  return {knob,draw};
}

function nodeGraphPresetExplorerRenderControls(host,item,detail) {
  if (!host) return;
  if (!item || !detail?.patch) {
    host.replaceChildren(); host.textContent = detail?.error || "Select a preset."; return;
  }
  const state = nodeGraphPresetExplorerState;
  const patch = nodeGraphPresetExplorerControlPatch(item,detail);
  const hiddenKey = JSON.stringify(patch.explorer?.controlHidden || []);
  if (host._controlPatch === patch && host._controlId === item.id && host._controlEdit === state.editMode && host._controlHidden === hiddenKey) return;
  host._controlPatch = patch;host._controlId = item.id;host._controlEdit = state.editMode;host._controlHidden = hiddenKey;
  host.replaceChildren();
  const allEntries = nodeGraphPresetExplorerControlEntries(patch);
  if (!allEntries.length) {host.textContent = "No gradients, mutators or macro controls.";return;}
  const hidden = nodeGraphPresetExplorerControlHidden(patch);
  const shown = new Set(allEntries.filter(entry=>!hidden.has(entry.id)).slice(0,nodeGraphPresetExplorerControlLimit).map(entry=>entry.id));
  const visibleCount = allEntries.filter(entry=>!hidden.has(entry.id)).length;
  if (visibleCount > nodeGraphPresetExplorerControlLimit) {
    const note=document.createElement("p");note.className="node-preset-control-note";
    note.textContent=`Showing the first ${nodeGraphPresetExplorerControlLimit} of ${visibleCount}. Hide some in Edit mode to choose which ${nodeGraphPresetExplorerControlLimit} show.`;
    host.append(note);
  }
  const entries = state.editMode ? allEntries : allEntries.filter(entry=>shown.has(entry.id));
  if (!entries.length) {
    const empty=document.createElement("p");empty.className="node-preset-control-note";
    empty.textContent="All controls are hidden. Turn them back on in Edit mode.";host.append(empty);return;
  }
  const groups = new Map();
  for (const [type,label] of nodeGraphPresetExplorerControlSections) {
    if (!entries.some(entry=>entry.type===type)) continue;
    const group=document.createElement("section");group.className="node-preset-control-group";group.dataset.controlType=type;
    const heading=document.createElement("h3");heading.textContent=label;
    const cards=document.createElement("div");cards.className="node-preset-control-cards";
    group.append(heading,cards);host.append(group);groups.set(type,cards);
  }
  for (const entry of entries) {
    const card=document.createElement("article");card.className="node-preset-control-card";
    card.dataset.controlType=entry.type;
    card.dataset.controlId=entry.id;
    const header=document.createElement("header");header.className="node-preset-control-card-header";
    const name=document.createElement("h4");name.textContent=entry.name;header.append(name);card.append(header);
    if (hidden.has(entry.id)) card.classList.add("is-hidden-control");
    else if (!shown.has(entry.id)) card.classList.add("is-over-limit");
    if (state.editMode) {
      const isShown=!hidden.has(entry.id);
      const eye=document.createElement("button");eye.type="button";eye.className="node-preset-control-eye";
      eye.setAttribute("aria-label",`Show ${entry.name} in Control`);eye.setAttribute("aria-pressed",String(isShown));
      eye.innerHTML=isShown
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><path d="M4 20 20 4"/></svg>';
      eye.addEventListener("click",()=>nodeGraphPresetExplorerControlSetHidden(item,entry.id,isShown));
      header.append(eye);
    }
    const node=entry.node || {type:"gradient",params:{playhead:patch.gradients.find(g=>g.id===entry.gradientId).position}};
    const parameters=nodeGraphPatchNodeParameterDefinitions(node).filter(parameter=>!parameter.hidden && node.paramMeta?.[parameter.key]?.visible !== false);
    const showLabels=parameters.length>1;
    const controls=document.createElement("div");controls.className="node-preset-control-body";card.append(controls);
    for (const parameter of parameters) {
      const metadata=nodeGraphReadPatchParameterMetadata(node,parameter.key);
      const carrier=document.createElement("input");carrier.type="range";
      setNodeSliderMetadata(carrier,metadata);
      const row=document.createElement("label");row.className="node-preset-control-row";
      const title=document.createElement("span");title.className="node-preset-control-label";title.textContent=parameter.label;title.hidden=!showLabels;
      const output=document.createElement("output");
      if (entry.type === "toggleButton" || entry.type === "momentaryButton") {
        const button=document.createElement("button");button.type="button";
        button.setAttribute("aria-label",`${entry.name} ${parameter.label}`);
        let current=Number(node.params?.[parameter.key] ?? parameter.defaultValue);
        const update=value=>{
          current=value;button.textContent=value===Number(metadata.max) ? metadata.choices?.at(-1) || "On" : metadata.choices?.[0] || "Off";
          button.setAttribute("aria-pressed",String(value===Number(metadata.max)));
        };
        const send=value=>{try{nodeGraphPresetExplorerControlChange(item,entry,parameter.key,value);update(value);}catch(error){nodeGraphPresetExplorerSetStatus(error.message,false);}};
        update(current);
        if(entry.type === "toggleButton") button.addEventListener("click",()=>send(current===Number(metadata.max)?Number(metadata.min):Number(metadata.max)));
        else {
          button.addEventListener("pointerdown",event=>{if(event.button!==0)return;button.setPointerCapture(event.pointerId);send(Number(metadata.max));});
          for(const event of ["pointerup","pointercancel","lostpointercapture","blur"])button.addEventListener(event,()=>{if(current!==Number(metadata.min))send(Number(metadata.min));});
          button.addEventListener("keydown",event=>{if([" ","Enter"].includes(event.key)){event.preventDefault();if(!event.repeat)send(Number(metadata.max));}});
          button.addEventListener("keyup",event=>{if([" ","Enter"].includes(event.key)){event.preventDefault();send(Number(metadata.min));}});
        }
        row.append(title,button);controls.append(row);continue;
      }
      const input=document.createElement("input");input.type="range";input.min="0";input.max="1";input.step="any";
      input.dataset.controlNode=node.id || entry.gradientId;input.dataset.controlParam=parameter.key;
      input.setAttribute("aria-label",`${entry.name} ${parameter.label}`);
      const value=entry.gradientId ? patch.gradients.find(g=>g.id===entry.gradientId).position ?? metadata.def : node.params?.[parameter.key] ?? parameter.defaultValue;
      const defaultValue=entry.gradientId ? metadata.def ?? 0 : parameter.defaultValue ?? metadata.def;
      input.value=String(nodeSliderTravelFromValue(carrier,Number(value)));
      const fill=()=>row.style.setProperty("--control-fill",`${(Number(input.value)*100).toFixed(2)}%`);
      const readout=value=>{output.textContent=`${formatNodeSliderNumber(value,{maxDigits:metadata.maxDigits,removeTrailingZeros:metadata.removeTrailingZeros})}${metadata.unit ? " " + metadata.unit : ""}`;};
      readout(Number(value));fill();
      // A Gradient module driven by a cable plays where its signal puts it, not only at its Blend knob: the preview's data bus
      // moves this marker (signal motion, never written to the patch).
      if (entry.type === "gradient" && entry.node) input._livePlayhead=live=>{
        row.classList.add("has-live-playhead");row.style.setProperty("--control-live",String(nodeSliderTravelFromValue(carrier,live)));
      };
      input.addEventListener("input",()=>{
        fill();
        const value=quantizeNodeSliderDragValue(carrier,nodeSliderValueFromTravel(carrier,Number(input.value)));
        try {nodeGraphPresetExplorerControlChange(item,entry,parameter.key,value);readout(value);}
        catch(error){nodeGraphPresetExplorerSetStatus(error.message,false);document.getElementById("nodePresetExplorerStatus").textContent=error.message;}
      });
      input.addEventListener("change",()=>nodeGraphPresetExplorerRenderDetail());
      const reset=event=>{
        if(defaultValue===undefined || !Number.isFinite(Number(defaultValue)))return;
        event.preventDefault();
        input.value=String(nodeSliderTravelFromValue(carrier,Number(defaultValue)));
        input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));
      };
      if (entry.type === "knob") {
        row.classList.add("is-knob");input.classList.add("node-preset-control-knob-input");
        const {knob,draw}=nodeGraphPresetExplorerBuildKnob(input);draw();
        knob.addEventListener("dblclick",reset);
        row.append(title,input,knob,output);
      } else {
        row.classList.add("is-slider");
        input.addEventListener("dblclick",reset);
        row.append(title,input,output);
      }
      controls.append(row);
    }
    groups.get(entry.type).append(card);
  }
}

function nodeGraphPresetExplorerRenderDetail() {
  const state = nodeGraphPresetExplorerState;
  const text = document.getElementById("nodePresetExplorerText");
  const performance = document.getElementById("nodePresetExplorerPerformance");
  const circuit = document.getElementById("nodePresetExplorerCircuit");
  const control = document.getElementById("nodePresetExplorerControl");
  if (state.tab !== "circuit") nodeGraphPresetExplorerReleaseCircuit();
  if (!text || document.getElementById("nodePresetsPage")?.hidden) return;
  nodeGraphPresetExplorerRenderVariationGrid();
  const item = nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems());
  const id = nodeGraphPresetExplorerItemIsLoadable(item) ? item.id : "";
  if (state.detailId !== id || state.tab !== "performance") nodeGraphPresetExplorerReleasePerformance();
  state.detailId = id;
  text.hidden = state.tab !== "text";
  performance.hidden = state.tab !== "performance";
  circuit.hidden = state.tab !== "circuit";
  if (control) control.hidden = state.tab !== "control";
  document.querySelectorAll("[data-explorer-tab]").forEach((tab) => {
    tab.setAttribute("aria-selected", String(tab.dataset.explorerTab === state.tab));
    tab.tabIndex = tab.dataset.explorerTab === state.tab ? 0 : -1;
  });
  if (state.tab === "control") {
    const detail = state.details.get(id);
    if (detail?.patch || !id || detail?.error) nodeGraphPresetExplorerRenderControls(control,item,detail);
    else {
      control.textContent = "Loading controls…";
      void nodeGraphPresetExplorerReadDetail(item).then(()=>{
        if (state.detailId === id && state.tab === "control") nodeGraphPresetExplorerRenderDetail();
      });
    }
    return;
  }
  if (state.tab === "circuit") {
    const detail = state.details.get(id);
    if (detail?.patch || !id || detail?.error) {
      nodeGraphPresetExplorerDrawCircuit(detail, id);
    } else {
      nodeGraphPresetExplorerDrawCircuit(null, id);
      void nodeGraphPresetExplorerReadDetail(item).then(() => {
        if (state.detailId === id && state.tab === "circuit") nodeGraphPresetExplorerRenderDetail();
      });
    }
    return;
  }
  if (state.tab === "text") {
    const detail = state.details.get(id);
    const source = id ? (detail?.error || detail?.text || "Loading patch text…") : "Select a preset.";
    nodeGraphPresetExplorerRenderText(text, source, Boolean(detail?.text));
    if (id && !detail?.text && !detail?.error) {
      void nodeGraphPresetExplorerReadDetail(item).then(() => {
        if (state.detailId === id && state.tab === "text") nodeGraphPresetExplorerRenderDetail();
      });
    }
    return;
  }
  if (!id || !nodeGraphPresetExplorerItemMatchesLive(item) || nodeGraphPresetExplorerPreviewIsActive()) {
    nodeGraphPresetExplorerReleasePerformance();
    performance.textContent = nodeGraphPresetExplorerPreviewIsActive()
      ? "Preview plays independently. Canvas controls for preview are not available yet."
      : "Canvas controls are currently available only for the loaded preset. Preview does not replace your patch.";
    return;
  }
  if (state.performanceStage) return;
  performance.replaceChildren();
  state.previousCanvasMode = nodeGraphLayoutCanvasMode();
  if (!nodeGraphLayoutCanvasOpen("perform", { silent: true })) {
    performance.textContent = "This preset has no controls pinned to Canvas view.";
    return;
  }
  const stage = document.getElementById("nodeScreenSoloStage");
  const home = document.createComment("Circuit Explorer Performance stage home");
  stage.replaceWith(home);
  performance.append(stage);
  state.performanceStage = stage;
  state.performanceHome = home;
  nodeGraphLayoutCanvasReapplyTileRects();
  nodeGraphScreenSoloRefreshPaint();
}

// A projection only: helpers receive copies, never authoring nodes or live DOM.
function nodeGraphPresetExplorerCircuitModel(patch) {
  // Same space as a saved patch: modules centred on the origin, so the diagram opens on X 0, Y 0.
  if (patch && typeof nodeGraphCenterPatchOnOrigin === "function") {
    patch = JSON.parse(JSON.stringify(patch));
    nodeGraphCenterPatchOnOrigin(patch);
  }
  const gx = Number(patch?.grid?.widthPx) || 28;
  const gy = Number(patch?.grid?.heightPx) || 28;
  const nodes = new Map();
  const unresolved = [];
  for (const original of patch?.nodes || []) {
    const node = structuredClone(original);
    const definition = nodeGraphModuleDefinitions[node.type];
    const shell = typeof nodeGraphIsContainerShellType === "function" && nodeGraphIsContainerShellType(node.type);
    const ports = (side) => {
      // Container helpers inspect the live graph. Use declared and incident
      // ports instead; never resolve a preview shell against the builder.
      const values = shell
        ? [...(definition?.[side === "input" ? "dataInputs" : "dataOutputs"] || []), ...(definition?.[side === "input" ? "inputs" : "outputs"] || [])]
        : (side === "input" ? nodeGraphPatchNodeInputPorts(node) : nodeGraphPatchNodeOutputPorts(node));
      return [...new Set(values || [])].map(key => ({key, label: nodeGraphPatchNodePortDisplayLabel(node, node.type, key, side)}));
    };
    const title = nodeGraphPatchNodeTitle(node);
    const width = Math.min(nodeGraphPatchNodeGridWidthUnits(node) * gx,
      Math.max(64, nodeGraphGlLinesMeasureText(title, 14) + 24));
    nodes.set(node.id, {id: node.id, type: node.type, title,
      x: Number.isFinite(node.gx) ? node.gx * gx : 0,
      y: Number.isFinite(node.gy) ? node.gy * gy : 0,
      w: width, inputs: ports("input"), outputs: ports("output"), unknown: !definition});
  }
  const wires = [], pairs = new Map();
  for (const [kind, entries] of [["signal", patch?.connections], ["graph", patch?.graphConnections], ["modulation", patch?.modulations]]) {
    for (const edge of entries || []) {
      const from = nodes.get(edge.sourceNode), to = nodes.get(edge.destinationNode);
      if (!from || !to) { unresolved.push(edge); continue; }
      const destination = kind === "modulation" ? edge.destinationParam : edge.destinationPort;
      if (!edge.sourcePort || !destination) { unresolved.push(edge); continue; }
      const inputKey = kind === "modulation" ? `@${destination}` : destination;
      const add = (list, key, label) => {
        if (!list.some(port => port.key === key)) list.push({key, label});
      };
      add(from.outputs, edge.sourcePort, edge.sourcePort);
      add(to.inputs, inputKey, destination);
      const css = kind === "modulation" ? "#ba85ff"
        : nodeGraphJackWireColor(from.type, edge.sourcePort, "output") || "#e8bd80";
      const pairKey = JSON.stringify([from.id,to.id]);
      let wire = pairs.get(pairKey);
      if (!wire) {
        wire = {from:from.id,to:to.id,kind,css,connections:[]};
        pairs.set(pairKey,wire); wires.push(wire);
      }
      wire.connections.push({kind,output:edge.sourcePort,input:inputKey});
    }
  }
  for (const node of nodes.values()) {
    node.h = 34;
    node.inlet = {x:node.x,y:node.y + node.h / 2};
    node.outlet = {x:node.x + node.w,y:node.y + node.h / 2};
  }
  const bounds = {left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity};
  const include = (x, y) => {
    bounds.left = Math.min(bounds.left, x); bounds.top = Math.min(bounds.top, y);
    bounds.right = Math.max(bounds.right, x); bounds.bottom = Math.max(bounds.bottom, y);
  };
  for (const node of nodes.values()) { include(node.x - 4, node.y - 4); include(node.x + node.w + 4, node.y + node.h + 4); }
  for (const wire of wires) {
    const from = nodes.get(wire.from).outlet;
    const to = nodes.get(wire.to).inlet;
    wire.points = nodeGraphGlGraphCubic(from.x, from.y, to.x, to.y, 0.4);
    for (let i = 0; i < wire.points.length; i += 2) include(wire.points[i], wire.points[i + 1]);
  }
  if (!nodes.size) Object.assign(bounds, {left: 0, top: 0, right: 1, bottom: 1});
  return {nodes: [...nodes.values()], wires, bounds, unresolved};
}

/** Home / middle double-click on the circuit diagram: X 0, Y 0 back in the middle at the current zoom. */
function nodeGraphPresetExplorerCenterCircuit() {
  const canvas = document.getElementById("nodePresetExplorerCircuitCanvas");
  const panel = document.getElementById("nodePresetExplorerCircuit");
  const page = document.getElementById("nodePresetsPage");
  const view = canvas?._circuitView;
  if (!view || !panel || panel.hidden || !page || page.hidden) return false;
  view.x = -panel.clientWidth / (2 * view.zoom);
  view.y = -panel.clientHeight / (2 * view.zoom);
  canvas._circuitKey = null;
  nodeGraphPresetExplorerRenderDetail();
  return true;
}

function nodeGraphPresetExplorerReleaseCircuit() {
  const canvas = document.getElementById("nodePresetExplorerCircuitCanvas");
  if (!canvas) return;
  if (canvas._circuitFrame) cancelAnimationFrame(canvas._circuitFrame);
  canvas._circuitFrame = 0;
  canvas._circuitKey = null;
  canvas._circuitDetail = null;
  canvas._circuitModel = null;
  canvas._circuitView = null;
  canvas._circuitDrag = null;
  if (canvas._circuitDevice) {
    canvas._circuitDevice.removeEventListener("webglcontextrestored", canvas._circuitRestore);
    canvas._circuitDevice = null;
  }
  if (canvas._circuitDpr) {
    canvas._circuitDpr.removeEventListener("change", canvas._circuitRestore);
    canvas._circuitDpr = null;
  }
  canvas.width = canvas.height = 1;
}

function nodeGraphPresetExplorerDrawCircuit(detail, id) {
  const canvas = document.getElementById("nodePresetExplorerCircuitCanvas");
  const panel = document.getElementById("nodePresetExplorerCircuit");
  if (!canvas || panel.hidden || document.hidden) return;
  const width = panel.clientWidth, height = panel.clientHeight;
  if (!(width > 0 && height > 0)) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(width, height));
  const key = `${id}|${width}|${height}|${ratio}|${detail?.patch ? "ready" : detail?.error || ""}`;
  if (canvas._circuitFrame) cancelAnimationFrame(canvas._circuitFrame);
  canvas._circuitFrame = 0;
  if (canvas._circuitKey === key && canvas._circuitDetail === detail) return;
  canvas._circuitFrame = requestAnimationFrame(() => {
    canvas._circuitFrame = 0;
    if (panel.hidden || document.getElementById("nodePresetsPage").hidden || document.hidden) return;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    try {
      if (detail?.patch && !detail.diagram) detail.diagram = nodeGraphPresetExplorerCircuitModel(detail.patch);
      const model = detail?.diagram;
      const b = model?.bounds;
      // Fit around the origin (X 0, Y 0 in the middle), wide enough for the farther edge on each axis.
      const spanX = b ? 2 * Math.max(Math.abs(b.left), Math.abs(b.right)) : 1;
      const spanY = b ? 2 * Math.max(Math.abs(b.top), Math.abs(b.bottom)) : 1;
      const zoom = b ? Math.min(Math.max(1, width - 32) / Math.max(1, spanX), Math.max(1, height - 32) / Math.max(1, spanY), 1.6) : 1;
      const fitId = `${id}|${width}|${height}`;
      if (!canvas._circuitView || canvas._circuitFitId !== fitId || canvas._circuitDetail !== detail) {
        canvas._circuitView = {x: -width / (2 * zoom), y: -height / (2 * zoom), zoom};
        canvas._circuitFitId = fitId;
      }
      const camera = canvas._circuitView;
      const drawZoom = camera.zoom;
      const sx = x => (x - camera.x) * drawZoom;
      const sy = y => (y - camera.y) * drawZoom;
      const batch = nodeGraphGlLinesBegin(canvas, [0.035, 0.052, 0.063, 1],
        {scale: ratio, edge: "chrome", textInk: false, publishNodeId: "", exactText:false});
      if (!batch) throw new Error("WebGL circuit diagram unavailable");
      if (!model?.nodes.length) {
        nodeGraphGlLinesText(batch, detail?.error || (id && !detail?.patch ? "Loading circuit…" : "No modules"), width / 2, height / 2,
          {px: 13, maxWidth: width - 24, rgba: [.65, .75, .8, 1]});
      }
      for (const wire of model?.wires || []) {
        const color = nodeGraphGlLinesCss(wire.css);
        const points = Float32Array.from(wire.points, (value, i) => i % 2 ? sy(value) : sx(value));
        nodeGraphGlLinesPolyline(batch, points, Math.max(0.5, 0.8 * drawZoom), 1, color);
      }
      for (const node of model?.nodes || []) {
        const layer = nodeGraphGlLinesLayer(batch);
        nodeGraphGlLinesRoundRect(layer, sx(node.x), sy(node.y), node.w * drawZoom, node.h * drawZoom, {radius: 3 * drawZoom,
          fill: [.075,.105,.125,1], strokeRgba: node.unknown ? [.95,.65,.3,1] : [.38,.65,.72,1], stroke: 1, feather: 1});
        nodeGraphGlLinesText(layer, node.title, sx(node.x + node.w / 2), sy(node.y + 15),
          {px: 14 * drawZoom, maxWidth: (node.w - 14) * drawZoom, rgba:[.87,.92,.92,1]});
        for (const [ports,port] of [[node.inputs,node.inlet],[node.outputs,node.outlet]]) {
          if (ports.length) nodeGraphGlLinesDot(layer, sx(port.x), sy(port.y), Math.max(1.5, 2.5 * drawZoom), 1, [.5,.8,.87,1]);
        }
      }
      if (nodeGraphGlLinesEnd(batch) === false) throw new Error("WebGL circuit diagram presentation failed");
      canvas._circuitKey = key;
      canvas._circuitDetail = detail;
      canvas._circuitDraws = (canvas._circuitDraws || 0) + 1;
      canvas._circuitModel = model;
      canvas._circuitError = "";
      canvas._circuitRestore ||= () => { canvas._circuitKey = null; nodeGraphPresetExplorerRenderDetail(); };
      const deviceCanvas = nodeGraphPictureDevice()?.canvas;
      if (canvas._circuitDevice !== deviceCanvas) {
        canvas._circuitDevice?.removeEventListener("webglcontextrestored", canvas._circuitRestore);
        canvas._circuitDevice = deviceCanvas;
        deviceCanvas?.addEventListener("webglcontextrestored", canvas._circuitRestore);
      }
      canvas._circuitDpr?.removeEventListener("change", canvas._circuitRestore);
      canvas._circuitDpr = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      canvas._circuitDpr.addEventListener("change", canvas._circuitRestore);
    } catch (error) {
      if (canvas._circuitError !== error.message) console.error("[circuit explorer diagram]", error);
      canvas._circuitError = error.message;
      canvas._circuitKey = key;
      canvas._circuitDetail = detail;
      nodeGraphPresetExplorerSetStatus(`Circuit diagram: ${error.message}`, false);
    }
  });
}

function nodeGraphPresetExplorerDraft(item, detail) {
  const state = nodeGraphPresetExplorerState;
  if (state.editDraft?.id === item.id) return state.editDraft;
  if (!detail?.patch) return null;
  const patch = nodeGraphPresetExplorerItemMatchesLive(item)
    ? cloneNodeGraphPatch(nodeGraphMvp.patch) : structuredClone(detail.patch);
  state.editDraft = {id:item.id,item,patch,baseline:detail.baseline,original:structuredClone(detail.patch)};
  return state.editDraft;
}

function nodeGraphPresetExplorerDraftChanged(options = {}) {
  const state = nodeGraphPresetExplorerState;
  const draft = state.editDraft;
  if (!draft) return;
  const detail = state.details.get(draft.id);
  if (detail) {
    detail.patch = draft.patch;
    detail.tags = nodeGraphPatchTagLabels(draft.patch.tags ?? draft.patch.info?.tags);
    detail.text = JSON.stringify(draft.patch,null,2);
  }
  nodeGraphPresetExplorerSetStatus("Unsaved changes.",true);
  if (options.controlInput) {
    document.querySelector('[data-explorer-action="save-preset"]')?.classList.add("has-unsaved-changes");
    const status = document.getElementById("nodePresetExplorerStatus");
    if (status) {status.textContent = "Unsaved changes.";status.classList.remove("is-error");}
    return;
  }
  renderNodeGraphPresetExplorer();
}

function nodeGraphPresetExplorerDiscardDraft() {
  const state = nodeGraphPresetExplorerState;
  const draft = state.editDraft;
  if (!draft) return;
  const detail = state.details.get(draft.id);
  if (detail) {
    detail.patch = draft.original;
    detail.tags = nodeGraphPatchTagLabels(draft.original.tags ?? draft.original.info?.tags);
    detail.text = JSON.stringify(draft.original,null,2);
  }
  state.editDraft = null;
  state.controlWorking = null;
  const preview=nodeGraphPresetExplorerPreview;
  if (state.previewId === draft.id && preview.node && !preview.starting && draft.controlEdits?.length) {
    preview.notePatch=structuredClone(draft.original);
    preview.parameterSerial=(preview.parameterSerial || 1)+1;
    preview.node.port.postMessage({type:"setParams",sessionId:1,planSerial:preview.parameterSerial,
      nodes:nodeGraphBuildLiveParameterNodesForPatch(draft.original,null,null,{nativeGradientLanes:true}),
      gradientLanes:nodeGraphGradientLanesForPatch(draft.original),autoSmoothingSeconds:nodeGraphMvp.live.autoSmoothingSeconds});
  }
  state.name = draft.original.info?.name || draft.item.name;
  nodeGraphPresetExplorerSetStatus("Discarded changes.",true);
}

function nodeGraphPresetExplorerResolvePending(proceed) {
  const state = nodeGraphPresetExplorerState;
  if (!state.editDraft) { proceed(); return; }
  const dialog = document.getElementById("nodePresetExplorerUnsaved");
  if (dialog.open) return;
  dialog.replaceChildren();
  const message = document.createElement("p");
  message.textContent = "Unsaved changes.";
  dialog.append(message);
  for (const action of ["Overwrite","Discard","Cancel"]) {
    const button = document.createElement("button");
    button.type = "button"; button.textContent = action;
    button.addEventListener("click", async () => {
      if (action === "Cancel") { dialog.close(); return; }
      dialog.querySelectorAll("button").forEach(button=>button.disabled=true);
      try {
        if (action === "Overwrite") await nodeGraphPresetExplorerSavePreset(state.editDraft.item);
        else nodeGraphPresetExplorerDiscardDraft();
        dialog.close(); proceed();
      } catch (error) {
        message.textContent = error.message;
        dialog.querySelectorAll("button").forEach(button=>button.disabled=false);
      }
    });
    dialog.append(button);
  }
  dialog.showModal();
}

function nodeGraphPresetExplorerRenderText(host, source, isPatch) {
  if (host._presetText === source && host._presetIsPatch === isPatch) return;
  host._presetText = source;
  host._presetIsPatch = isPatch;
  const code = document.createElement("code");
  if (isPatch) {
    const gutter = document.createElement("span");
    gutter.className = "node-preset-explorer-line-numbers";
    gutter.setAttribute("aria-hidden", "true");
    gutter.textContent = source.split("\n").map((_, index) => index + 1).join("\n");
    code.innerHTML = window.nodeCodeSettingsEditor.jsonHighlightHtml(source);
    host.replaceChildren(gutter, code);
  } else {
    code.textContent = source;
    host.replaceChildren(code);
  }
  host.scrollTop = 0;
  host.scrollLeft = 0;
}

// The scope row is always reserved: idle it draws a dim flat center line, playing it draws the waveform.
// Zero is always the center line; the vertical scale is fixed (no re-centering on the signal).
function nodeGraphPresetExplorerDrawScope(canvas, samples) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(2, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const batch = nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], { transparent: true });
  if (!batch) return;
  const mid = canvas.height * 0.5;
  if (!samples) {
    nodeGraphGlLinesPolyline(batch, [0, mid, canvas.width, mid], ratio * 0.6, ratio, [0.5, 0.78, 0.85, 0.28]);
  } else {
    const points = [];
    const count = Math.min(samples.length, canvas.width);
    for (let i = 0; i < count; i++) {
      points.push(i / (count - 1) * canvas.width, mid - canvas.height * 0.45 * samples[Math.floor(i / count * samples.length)]);
    }
    nodeGraphGlLinesPolyline(batch, points, ratio * 0.6, ratio, [0.5, 0.78, 0.85, 1]);
  }
  nodeGraphGlLinesEnd(batch);
}

function nodeGraphPresetExplorerSyncScope() {
  const state = nodeGraphPresetExplorerState;
  const preview = nodeGraphPresetExplorerPreview;
  const canvas = document.getElementById("nodePresetExplorerScope");
  if (!canvas) return;
  const visible = !document.getElementById("nodePresetsPage")?.hidden && !document.hidden;
  const playing = Boolean(preview.analyser && preview.context?.state === "running" && visible);
  if (!playing) {
    cancelAnimationFrame(state.scopeFrame);
    state.scopeFrame = 0;
    state.scopePlaying = false;
    // One idle frame after layout settles; the canvas keeps its space either way.
    if (visible && !state.scopeIdleFrame) {
      state.scopeIdleFrame = requestAnimationFrame(() => {
        state.scopeIdleFrame = 0;
        if (!state.scopePlaying && canvas.isConnected) nodeGraphPresetExplorerDrawScope(canvas, null);
      });
    }
    return;
  }
  state.scopePlaying = true;
  if (state.scopeFrame) return;
  const draw = () => {
    state.scopeFrame = 0;
    if (!preview.analyser || document.getElementById("nodePresetsPage")?.hidden || document.hidden) return;
    preview.analyser.getFloatTimeDomainData(preview.samples);
    nodeGraphPresetExplorerDrawScope(canvas, preview.samples);
    state.scopeFrame = requestAnimationFrame(draw);
  };
  state.scopeFrame = requestAnimationFrame(draw);
}

function nodeGraphPresetExplorerItemIsPlaying(item) {
  const preview = nodeGraphPresetExplorerPreview;
  return Boolean(preview.node && preview.context?.state === "running" && !preview.starting
    && (nodeGraphPresetExplorerState.previewId === item.id
      || item.variationItems?.some((variation) => variation.id === nodeGraphPresetExplorerState.previewId)));
}

function nodeGraphPresetExplorerRenderRow(item, depth, list) {
  const row = document.createElement("div");
  row.className = "node-preset-explorer-row";
  row.setAttribute("role", "option");
  row.dataset.id = item.id;
  row.dataset.depth = String(depth);
  row.style.setProperty("--preset-explorer-depth", String(depth));
  if (nodeGraphPresetExplorerState.selectedId === item.id) {
    row.setAttribute("aria-selected", "true");
    row.classList.add("is-selected");
  } else {
    row.setAttribute("aria-selected", "false");
  }
  if (nodeGraphPresetExplorerItemMatchesLive(item)) {
    row.classList.add("is-live");
  }
  if (nodeGraphPresetExplorerItemIsPlaying(item)) {
    row.classList.add("is-preview");
  }
  const hasKids = item.type === "folder" && (item.children || []).length;
  if (hasKids) {
    const twist = document.createElement("button");
    twist.type = "button";
    twist.className = "node-preset-explorer-twist";
    const open = Boolean(nodeGraphPresetExplorerState.openIds[item.id]);
    twist.setAttribute("aria-expanded", open ? "true" : "false");
    twist.setAttribute("aria-label", open ? "Collapse" : "Expand");
    twist.textContent = open ? "▾" : "▸";
    twist.addEventListener("click", (event) => {
      event.stopPropagation();
      if (nodeGraphPresetExplorerState.openIds[item.id]) {
        delete nodeGraphPresetExplorerState.openIds[item.id];
      } else {
        nodeGraphPresetExplorerState.openIds[item.id] = true;
        if (item.type === "preset") {
          void nodeGraphPresetExplorerEnsureVariations(item).then(() => {
            renderNodeGraphPresetExplorer();
          });
        }
      }
      nodeGraphPresetExplorerClearConfirm();
      renderNodeGraphPresetExplorer();
    });
    row.append(twist);
  } else {
    const spacer = document.createElement("span");
    spacer.className = "node-preset-explorer-twist-spacer";
    spacer.setAttribute("aria-hidden", "true");
    row.append(spacer);
  }
  const name = document.createElement("span");
  name.className = "node-preset-explorer-name";
  name.textContent = nodeGraphPresetExplorerState.editDraft?.id === item.id ? nodeGraphPresetExplorerState.editDraft.patch.info?.name || item.name : item.name;
  if (item.type !== "folder") {
    const tags = document.createElement("small");
    tags.className = "node-preset-explorer-tags";
    tags.tabIndex=0;tags.setAttribute("aria-label",`Tags for ${item.name}`);
    nodeGraphPresetExplorerRenderTagPills(tags,nodeGraphPresetExplorerState.details.get(item.id)?.tags || item.tags || [],item);
    name.append(tags);
    void nodeGraphPresetExplorerReadDetail(item).then((detail) => {
      if (row.isConnected && detail.tags) nodeGraphPresetExplorerRenderTagPills(tags,detail.tags,item);
    });
  }
  const favorite = document.createElement("button");
  favorite.type = "button";
  favorite.className = "node-preset-explorer-star";
  const starred = nodeGraphPresetExplorerState.favorites.has(item.id);
  favorite.textContent = starred ? "★" : "☆";
  favorite.setAttribute("aria-label", `Favorite ${item.name}`);
  favorite.setAttribute("aria-pressed", String(starred));
  favorite.addEventListener("click", (event) => {
    event.stopPropagation();
    const ids = nodeGraphPresetExplorerState.favorites;
    if (ids.has(item.id)) ids.delete(item.id); else ids.add(item.id);
    try { localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_FAVORITES_KEY, JSON.stringify([...ids])); }
    catch { nodeGraphPresetExplorerSetStatus("Favorites could not be saved in this browser.", false); }
    renderNodeGraphPresetExplorer();
  });
  row.append(favorite);
  if (nodeGraphPresetExplorerItemIsLoadable(item)) {
    const play = document.createElement("button");
    play.type = "button";
    play.className = "node-preset-explorer-play";
    const active = nodeGraphPresetExplorerState.previewId === item.id
      || item.variationItems?.some((variation) => variation.id === nodeGraphPresetExplorerState.previewId);
    play.textContent = active ? "■" : "▶";
    play.setAttribute("aria-label", active ? `Stop ${item.name}` : `Preview ${item.name}`);
    play.setAttribute("aria-pressed", String(Boolean(active)));
    play.addEventListener("click", (event) => {
      event.stopPropagation();
      if (active) void nodeGraphPresetExplorerStopPreview({ message: "Preview stopped." });
      else {
        if (nodeGraphPresetExplorerApplySelection(item) !== false) void nodeGraphPresetExplorerAudition(item);
      }
    });
    row.append(play);
  }
  row.append(name);
  row.addEventListener("click", () => {
    if (item.type === "folder") {
      nodeGraphPresetExplorerToggleFolder(item);
      return;
    }
    if (nodeGraphPresetExplorerApplySelection(item) === false) return;
    if (nodeGraphPresetExplorerState.autoplay === true && nodeGraphPresetExplorerItemIsLoadable(item)) {
      if (nodeGraphPresetExplorerState.previewId !== item.id) {
        void nodeGraphPresetExplorerAudition(item);
      }
    }
  });
  if (item.variationItems?.some(variation => variation.id === nodeGraphPresetExplorerState.selectedId)) {
    row.classList.add("is-selected");
    row.setAttribute("aria-selected", "true");
  }
  list.append(row);
}

function renderNodeGraphPresetExplorer() {
  const body = document.getElementById("nodePresetsPageBody");
  if (!body) return;
  nodeGraphPresetExplorerEnsureDom(body);
  const items = nodeGraphPresetExplorerAllItems();
  nodeGraphPresetExplorerRenderTagFilters();
  nodeGraphPresetExplorerRenderFolders(items);
  nodeGraphPresetExplorerSyncLiveId(items);
  nodeGraphPresetExplorerRenderList(items);
  body.querySelector("#nodePresetExplorerFavorites").setAttribute("aria-pressed", String(nodeGraphPresetExplorerState.favoritesOnly));
  nodeGraphPresetExplorerRenderDetail();
  nodeGraphPresetExplorerSyncScope();
  const selected = nodeGraphPresetExplorerSelected(items);
  const previewPlay = body.querySelector("#nodePresetExplorerPreviewPlay");
  const previewActive = nodeGraphPresetExplorerPreviewIsActive();
  previewPlay.disabled = !previewActive && !nodeGraphPresetExplorerItemIsLoadable(selected);
  previewPlay.textContent = previewActive ? "■" : "▶";
  previewPlay.setAttribute("aria-label", previewActive ? "Stop preview" : "Preview selected circuit");
  previewPlay.setAttribute("aria-pressed", String(previewActive));
  const buttons = nodeGraphPresetExplorerButtonState({
    selected,
    confirm: nodeGraphPresetExplorerState.confirm,
    loadOnly: nodeGraphPresetExplorerState.loadOnly,
    editMode: nodeGraphPresetExplorerState.editMode,
    hasParent: nodeGraphPresetExplorerHasSaveParent(items),
  });
  const setButton = (action, enabled, label) => {
    const button = body.querySelector(`[data-explorer-action="${action}"]`);
    if (!button) return;
    button.textContent = label;
    button.disabled = !enabled;
    button.hidden = (buttons.loadOnly && action !== "load")
      || (action === "save-preset" && nodeGraphPresetExplorerState.editMode !== true);
  };
  setButton("save-preset", buttons.savePresetEnabled, buttons.labels.savePreset);
  setButton("save-variation", buttons.saveVariationEnabled, buttons.labels.saveVariation);
  body.querySelector(".node-preset-explorer").classList.toggle("is-editing", nodeGraphPresetExplorerState.editMode === true);
  body.querySelector("#nodePresetExplorerEditMode").setAttribute("aria-pressed", String(nodeGraphPresetExplorerState.editMode === true));
  body.querySelector("#nodePresetExplorerEditing").hidden = !nodeGraphPresetExplorerState.editMode;
  body.querySelector(".node-preset-explorer-variation-tools").hidden = !nodeGraphPresetExplorerState.editMode;
  body.querySelector("#nodePresetExplorerEditMode").disabled = nodeGraphPresetExplorerState.saving;
  body.querySelector('[data-explorer-action="save-preset"]').classList.toggle("has-unsaved-changes",Boolean(nodeGraphPresetExplorerState.editDraft));
  setButton("delete-variation", !buttons.loadOnly && nodeGraphPresetExplorerState.editMode && selected?.type === "variation" && selected.source === "user",
    nodeGraphPresetExplorerState.confirm?.type === "delete-variation" ? "Confirm Delete Variation" : "Delete Variation");
  setButton("load", buttons.loadEnabled, buttons.labels.load);
  setButton("remove", buttons.removeEnabled, buttons.labels.remove);
  if (nodeGraphPresetExplorerState.saving) body.querySelectorAll('[data-explorer-action]').forEach(button=>button.disabled=true);
  body.querySelectorAll(".node-preset-explorer-switch button").forEach((button) => {
    const on = button.getAttribute("data-source") === nodeGraphPresetExplorerState.source;
    button.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const autoplay = body.querySelector("#nodePresetExplorerAutoplay");
  body.querySelector("#nodePresetExplorerRefresh").disabled = nodeGraphPresetExplorerState.loading;
  if (autoplay) {
    const on = nodeGraphPresetExplorerState.autoplay === true;
    autoplay.setAttribute("aria-pressed", on ? "true" : "false");
  }
  const search = document.getElementById("nodePresetExplorerSearch");
  if (search && search.value !== nodeGraphPresetExplorerState.query) {
    search.value = nodeGraphPresetExplorerState.query;
  }
  const name = document.getElementById("nodePresetExplorerName");
  name.disabled = !nodeGraphPresetExplorerState.editMode || nodeGraphPresetExplorerState.saving || !nodeGraphPresetExplorerState.details.get(selected?.id)?.patch;
  if (name && name.value !== nodeGraphPresetExplorerState.name) {
    name.value = nodeGraphPresetExplorerState.name;
  }
  const status = document.getElementById("nodePresetExplorerStatus");
  if (status) {
    status.textContent = nodeGraphPresetExplorerState.editDraft && nodeGraphPresetExplorerState.statusOk !== false ? "Unsaved changes." : nodeGraphPresetExplorerState.status;
    status.classList.toggle("is-error", !nodeGraphPresetExplorerState.statusOk && Boolean(nodeGraphPresetExplorerState.status));
  }
}

async function nodeGraphPresetExplorerLoadCatalog() {
  nodeGraphPresetExplorerState.catalogFromDisk = false;
  nodeGraphPresetExplorerState.catalogWarnings = [];
  const local = typeof location !== "undefined" && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (local) {
    const response = await fetch("/api/patches/catalog", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      if (!data.ok || !Array.isArray(data.patches)) throw new Error("Invalid local patch catalog response.");
      nodeGraphPresetExplorerState.catalogFromDisk = true;
      nodeGraphPresetExplorerState.catalogWarnings = data.warnings || [];
      return data.patches;
    }
    if (response.status !== 404 && response.status !== 405) throw new Error(`Local patch scan failed: HTTP ${response.status}`);
  }
  const urls = ["/soemdsp-sandbox/patches/index.json", "/patches/index.json", "./patches/index.json"];
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) continue;
      const data = await response.json();
      if (data && Array.isArray(data.patches)) return data.patches;
    } catch {
      /* try the next catalog URL */
    }
  }
  return [];
}

async function nodeGraphPresetExplorerRefresh(options = {}) {
  if (!nodeGraphPresetExplorerState.editDraft) nodeGraphPresetExplorerState.controlWorking=null;
  const serial = ++nodeGraphPresetExplorerState.refreshSerial;
  for (const id of nodeGraphPresetExplorerState.details.keys()) {
    if (id !== nodeGraphPresetExplorerState.editDraft?.id) nodeGraphPresetExplorerState.details.delete(id);
  }
  nodeGraphPresetExplorerState.loading = true;
  renderNodeGraphPresetExplorer();
  let factory;
  try {
    factory = await nodeGraphPresetExplorerLoadCatalog();
  } catch (error) {
    if (serial !== nodeGraphPresetExplorerState.refreshSerial) return;
    nodeGraphPresetExplorerState.loading = false;
    nodeGraphPresetExplorerSetStatus(`Refresh failed: ${error.message || error}`, false);
    renderNodeGraphPresetExplorer();
    return;
  }
  if (serial !== nodeGraphPresetExplorerState.refreshSerial) return;
  nodeGraphPresetExplorerState.factory = factory;
  if(!nodeGraphPresetExplorerState.factoryLibrary){
    try{const response=await fetch(new URL("public/libraries/factory.json",nodeGraphLibraryBaseUrl()),{cache:"no-store"});
      if(!response.ok)throw new Error(`Factory Library HTTP ${response.status}`);
      const library=normalizeNodeGraphLibrary(await response.json(),nodeGraphLibraryBaseUrl(),"factory");
      if(serial!==nodeGraphPresetExplorerState.refreshSerial)return;
      nodeGraphPresetExplorerState.factoryLibrary=library;
    }catch(error){nodeGraphPresetExplorerState.catalogWarnings.push(error.message);nodeGraphPresetExplorerSetStatus(error.message,false);}
  }
  let apiOk = false;
  let user = [];
  try {
    const response = await fetch("/api/patches", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    apiOk = response.ok && data.ok !== false;
    if (apiOk) user = Array.isArray(data.patches) ? data.patches : [];
  } catch {
    apiOk = false;
  }
  if (serial !== nodeGraphPresetExplorerState.refreshSerial) return;
  nodeGraphPresetExplorerState.user = user;
  nodeGraphPresetExplorerState.libraryKnown = true;
  nodeGraphPresetExplorerState.loadOnly = nodeGraphPresetExplorerIsLoadOnly({
    hostname: typeof location !== "undefined" ? location.hostname : "",
    protocol: typeof location !== "undefined" ? location.protocol : "",
    apiOk,
  });
  const variationMap = {};
  for (const entry of factory) {
    const stem = String(entry.slug || "").split("/").pop();
    const names = Array.isArray(entry.variations) ? entry.variations : [];
    if (stem && (names.length || entry.variationEntries?.length)) {
      variationMap[stem] = entry.variationEntries || names.map((name) => ({ name, source: "factory" }));
    }
  }
  if (!nodeGraphPresetExplorerState.loadOnly && typeof nodeGraphListVariations === "function") {
    const stems = new Set();
    for (const entry of user) {
      const stem = String(entry.filename || "").replace(/\.json$/i, "");
      if (stem) stems.add(stem);
    }
    for (const id of Object.keys(nodeGraphPresetExplorerState.openIds || {})) {
      let stem = "";
      if (id.startsWith("user:")) stem = id.slice(5).replace(/\.json$/i, "");
      else if (id.startsWith("factory:")) stem = id.slice(8).split("/").pop();
      if (stem) stems.add(stem);
    }
    for (const stem of stems) {
      try {
        const result = await nodeGraphListVariations(stem);
        if (result?.ok) variationMap[stem] = result.variations || [];
      } catch {
        /* keep catalog names */
      }
    }
  }
  if (serial !== nodeGraphPresetExplorerState.refreshSerial) return;
  nodeGraphPresetExplorerState.variationMap = variationMap;
  nodeGraphPresetExplorerState.loading = false;
  if (options.announce) {
    const warnings = nodeGraphPresetExplorerState.catalogWarnings;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const message = local && !nodeGraphPresetExplorerState.catalogFromDisk
      ? "Restart the local server to enable folder rescans. Showing the published catalog."
      : `Refreshed ${factory.length + user.length} presets.${warnings.length ? ` ${warnings.length} files could not be read: ${warnings[0]}` : ""}`;
    nodeGraphPresetExplorerSetStatus(message, !(local && !nodeGraphPresetExplorerState.catalogFromDisk) && !warnings.length);
  }
  renderNodeGraphPresetExplorer();
}

async function nodeGraphPresetExplorerEnsureVariations(item) {
  if (nodeGraphPresetExplorerState.loadOnly || !item?.stem) return;
  if (typeof nodeGraphListVariations !== "function") return;
  try {
    const result = await nodeGraphListVariations(item.stem);
    if (result?.ok) {
      nodeGraphPresetExplorerState.variationMap[item.stem] = result.variations || [];
    }
  } catch {
    /* leave catalog names in place */
  }
}

function nodeGraphPresetExplorerLivePatchForSave(name) {
  const patch = typeof cloneNodeGraphPatch === "function"
    ? cloneNodeGraphPatch(nodeGraphMvp.patch)
    : JSON.parse(JSON.stringify(nodeGraphMvp.patch || {}));
  if (!patch.info || typeof patch.info !== "object") patch.info = {};
  if (name) patch.info.name = name;
  return patch;
}

function nodeGraphPresetExplorerConfirmOrRun(type, selectedId, run) {
  const current = nodeGraphPresetExplorerState.confirm;
  if (!current || current.type !== type || current.id !== selectedId) {
    nodeGraphPresetExplorerState.confirm = { type, id: selectedId };
    renderNodeGraphPresetExplorer();
    return;
  }
  nodeGraphPresetExplorerClearConfirm();
  return run();
}

async function nodeGraphPresetExplorerHandleAction(action) {
  if (nodeGraphPresetExplorerState.saving) return;
  if (action !== "load" && !nodeGraphPresetExplorerState.editMode) return;
  if (action !== "save-preset" && nodeGraphPresetExplorerState.editDraft) {
    nodeGraphPresetExplorerResolvePending(()=>nodeGraphPresetExplorerHandleAction(action));
    return;
  }
  const items = nodeGraphPresetExplorerAllItems();
  const selected = nodeGraphPresetExplorerSelected(items);
  try {
    if (action === "load") {
      if (!selected || (selected.type !== "preset" && selected.type !== "variation")) return;
      await nodeGraphPresetExplorerConfirmOrRun("load", selected.id, () => nodeGraphPresetExplorerLoad(selected));
      return;
    }
    if (action === "save-preset") {
      await nodeGraphPresetExplorerSavePreset(selected);
      return;
    }
    if (action === "save-variation") {
      await nodeGraphPresetExplorerSaveVariation(selected, items);
      return;
    }
    if (action === "delete-variation") {
      if (selected?.type !== "variation" || selected.source !== "user") return;
      await nodeGraphPresetExplorerConfirmOrRun("delete-variation", selected.id, () => nodeGraphPresetExplorerRemove(selected));
      return;
    }
    if (action === "remove") {
      if (selected?.type !== "preset") return;
      await nodeGraphPresetExplorerConfirmOrRun("remove", selected.id, () => nodeGraphPresetExplorerRemove(selected));
      return;
    }
  } catch (error) {
    nodeGraphPresetExplorerSetStatus(String(error?.message || error || "action failed"), false);
    if (action === "load" && typeof nodeGraphShowPatchLoadFault === "function"
      && !(typeof nodeGraphPatchLoadFaultIsOpen === "function" && nodeGraphPatchLoadFaultIsOpen())) {
      nodeGraphShowPatchLoadFault({message: String(error?.message || error), title: "Failed to load circuit"});
    }
    renderNodeGraphPresetExplorer();
  }
}

async function nodeGraphPresetExplorerFetchItem(selected) {
  if (selected.source === "user" && selected.type === "preset") {
    const response = await fetch(`/api/patches/file?name=${encodeURIComponent(selected.filename)}`, { cache: "no-store" });
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { text, filename: selected.filename };
  }
  if (selected.type === "variation" && selected.source === "user" && typeof nodeGraphLoadVariationFile === "function") {
    const result = await nodeGraphLoadVariationFile(selected.base, selected.name);
    if (!result?.ok) throw new Error(result?.error || "variation load failed");
    return { patch: result.patch };
  }
  const urls = nodeGraphPresetExplorerFactoryUrls(selected);
  let lastError = "preset not found";
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store",credentials:selected.source==="library"?"omit":"same-origin" });
      if (!response.ok) {
        lastError = `HTTP ${response.status}`;
        continue;
      }
      return { text: await response.text() };
    } catch (error) {
      lastError = String(error?.message || error);
    }
  }
  throw new Error(lastError);
}

async function nodeGraphPresetExplorerLoad(selected) {
  nodeGraphPresetExplorerReleasePerformance();
  await nodeGraphPresetExplorerStopPreview({ silent: true });
  if (typeof nodeGraphScriptReadyForGraphAction === "function"
    && !nodeGraphScriptReadyForGraphAction("load preset")) {
    nodeGraphPresetExplorerSetStatus("The circuit is not ready to load a patch.", false);
    renderNodeGraphPresetExplorer();
    return false;
  }
  nodeGraphPresetExplorerSetStatus(`Loading ${selected.name}…`, true);
  renderNodeGraphPresetExplorer();
  if (typeof recordNodeGraphHistory === "function") recordNodeGraphHistory();
  const payload = await nodeGraphPresetExplorerFetchItem(selected);
  let patch = payload.patch;
  if (!patch) {
    patch = typeof loadNodeGraphPatchFromScript === "function"
      ? loadNodeGraphPatchFromScript(payload.text)
      : JSON.parse(payload.text);
  }
  const kind = selected.type === "variation" ? "variation" : "preset";
  if (typeof commitNodeGraphLoadedPatchAtOrigin === "function") {
    commitNodeGraphLoadedPatchAtOrigin(patch, {
      patchDirtyState: "saved",
      status: `${kind} loaded: ${selected.name}`,
    });
  }
  // A new circuit must never inherit another file's writable handle or baseline.
  if (typeof nodeGraphClearPatchFileTabState === "function") nodeGraphClearPatchFileTabState();
  const reference = nodeGraphPresetExplorerFileReference(selected);
  nodeGraphMvp.loadedPatchSlug = selected.source === "factory" ? reference.replace(/\.json$/i, "") : "";
  nodeGraphMvp.currentSavedPatchFilename = reference;
  nodeGraphMvp.selectedSavedPatchFilename = reference;
  nodeGraphMvp.patchRestoredFromSession = false;
  if (typeof setNodeGraphCurrentSavedPatch === "function") setNodeGraphCurrentSavedPatch(reference);
  else if (typeof syncNodeGraphHeaderPatchTitle === "function") syncNodeGraphHeaderPatchTitle();
  if (reference && typeof nodeGraphRefreshServerPatchFileBaseline === "function") {
    await nodeGraphRefreshServerPatchFileBaseline(reference, selected.source);
  }
  nodeGraphPresetExplorerMarkLive(selected);
  nodeGraphPresetExplorerSetStatus(`Loaded ${selected.name}.`, true);
  nodeGraphPresetExplorerClearConfirm();
  renderNodeGraphPresetExplorer();
  return true;
}

function nodeGraphPresetExplorerFileReference(item) {
  if (!item) return "";
  if(item.source==="library")return "";
  const path = item.type === "variation"
    ? `${item.source === "factory" && item.folder ? `${item.folder}/` : ""}${item.base}__variations/${item.base}__${item.name}`
    : (item.filename || item.slug || item.stem || item.name);
  return `${String(path || "").replace(/\.json$/i, "")}.json`;
}

/** Gradient modules whose playhead a cable or modulation moves: only these need the preview's data-bus snapshots. */
function nodeGraphPresetExplorerDrivenGradients(patch) {
  const ids = new Set((patch?.nodes || []).filter(node=>node.type === "gradient" && node.gradientId).map(node=>node.id));
  const driven = new Set();
  for (const c of patch?.connections || []) if (ids.has(c.destinationNode)) driven.add(c.destinationNode);
  for (const m of patch?.modulations || []) if (ids.has(m.destinationNode) && m.destinationParam === "playhead") driven.add(m.destinationNode);
  return driven;
}

function nodeGraphPresetExplorerPreviewSnapshot(snapshot) {
  const preview = nodeGraphPresetExplorerPreview;
  if (!preview.drivenGradients?.size) return;
  for (const [nodeId, port, value] of snapshot.dataPorts || []) {
    if (port !== "Playhead" || !preview.drivenGradients.has(String(nodeId))) continue;
    const live = Number(value?.[0]);
    if (!Number.isFinite(live)) continue;
    const input = document.querySelector(`#nodePresetExplorerControl input[data-control-node="${CSS.escape(String(nodeId))}"][data-control-param="playhead"]`);
    input?._livePlayhead?.(live);
  }
  // Flow control: the worklet posts its next snapshot after this ack, so one ack per display frame paces it to the screen. Patches
  // with no driven Gradient never ack, so they never pay for it.
  if (preview.snapshotAckFrame) return;
  preview.snapshotAckFrame = requestAnimationFrame(() => {
    preview.snapshotAckFrame = 0;
    try { preview.node?.port?.postMessage({ type: "scopeAck", sessionId: 1 }); } catch { /* worklet gone */ }
  });
}

function nodeGraphPresetExplorerPreviewOnMessage(event, serial) {
  const msg = event?.data;
  if (!msg || typeof msg !== "object") return;
  if (serial !== nodeGraphPresetExplorerPreview.serial) return;
  if (msg.type === "scope") nodeGraphPresetExplorerPreviewSnapshot(msg);
  else if (msg.type === "frameBatch" && msg.scope) nodeGraphPresetExplorerPreviewSnapshot(msg.scope);
  if (msg.type === "nativeGraphStatus" && typeof nodeGraphPresetExplorerPreview.onStatus === "function") {
    nodeGraphPresetExplorerPreview.onStatus(msg);
  }
  if (msg.type === "nativeGraphStatus" && msg.status === "error" && !nodeGraphPresetExplorerPreview.starting) {
    void nodeGraphPresetExplorerStopPreview({ message: `Preview failed: ${msg.detail || msg.message || "native engine error"}`, ok: false });
  }
}

function nodeGraphPresetExplorerPreviewPatchFromPayload(payload) {
  let patch = payload?.patch;
  if (!patch) {
    patch = typeof loadNodeGraphPatchFromScript === "function"
      ? loadNodeGraphPatchFromScript(payload.text)
      : JSON.parse(payload.text);
  }
  if (typeof cloneNodeGraphPatch === "function") return cloneNodeGraphPatch(patch);
  return JSON.parse(JSON.stringify(patch));
}

async function nodeGraphPresetExplorerStopPreview(options = {}) {
  cancelAnimationFrame(nodeGraphPresetExplorerPreview.snapshotAckFrame || 0);
  nodeGraphPresetExplorerPreview.snapshotAckFrame = 0;
  nodeGraphPresetExplorerPreview.drivenGradients = null;
  document.querySelectorAll('#nodePresetExplorerControl .has-live-playhead').forEach(row=>row.classList.remove('has-live-playhead'));
  clearTimeout(nodeGraphPresetExplorerPreview.noteReleaseTimer);
  nodeGraphPresetExplorerPreview.noteReleaseTimer=0;
  nodeGraphPresetExplorerPreview.notePatch=null;
  const preview = nodeGraphPresetExplorerPreview;
  const node = preview.node;
  const context = preview.context;
  const gain = preview.outputGain;
  preview.analyser?.disconnect();
  preview.analyser = null;
  preview.samples = null;
  if (!options.keepId) preview.serial += 1;
  preview.node = null;
  preview.context = null;
  preview.outputGain = null;
  preview.onStatus = null;
  preview.starting = false;
  nodeGraphPresetExplorerSyncScope();
  if (!options.keepId) nodeGraphPresetExplorerState.previewId = "";
  try { node?.port?.postMessage({ type: "setSpeed", speed: 0 }); } catch { /* already gone */ }
  try { node?.disconnect(); } catch { /* already disconnected */ }
  try { gain?.disconnect(); } catch { /* already disconnected */ }
  if (context && context.state !== "closed") {
    try { await context.close(); } catch { /* already closing */ }
  }
  if (!options.silent) {
    if (options.message != null) nodeGraphPresetExplorerSetStatus(options.message, options.ok !== false);
    renderNodeGraphPresetExplorer();
  }
}

async function nodeGraphPresetExplorerStartPreviewEngine(item, patch, serial) {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor || typeof createNodeGraphLiveWorkletNode !== "function") {
    throw new Error("Preview needs a second live engine, which is not available here.");
  }
  const plan = nodeGraphBuildLivePlanForPatch(patch);
  nodeGraphPresetExplorerPreview.patchFingerprint = plan.patchFingerprint;
  nodeGraphPresetExplorerPreview.parameterSerial = 1;
  nodeGraphPresetExplorerPreview.drivenGradients = nodeGraphPresetExplorerDrivenGradients(patch);
  if (typeof nodeGraphEnsureLiveSamplesForPlan === "function") {
    await nodeGraphEnsureLiveSamplesForPlan(plan, patch);
  }
  if (serial !== nodeGraphPresetExplorerPreview.serial) return false;
  const wantRate = typeof nodeGraphBaseSampleRate === "function" ? nodeGraphBaseSampleRate() : 48000;
  let context;
  try {
    context = new AudioContextConstructor({ sampleRate: wantRate });
  } catch {
    context = new AudioContextConstructor();
  }
  if (serial !== nodeGraphPresetExplorerPreview.serial) {
    await context.close();
    return false;
  }
  nodeGraphPresetExplorerPreview.context = context;
  if (context.state === "suspended") await context.resume();
  if (serial !== nodeGraphPresetExplorerPreview.serial) {
    try { await context.close(); } catch { /* superseded */ }
    return false;
  }
  const workletNode = await createNodeGraphLiveWorkletNode(context, plan, {
    onMessage: (event) => nodeGraphPresetExplorerPreviewOnMessage(event, serial),
    onProcessorError: () => {
      if (serial === nodeGraphPresetExplorerPreview.serial) {
        void nodeGraphPresetExplorerStopPreview({ message: "Preview engine crashed.", ok: false });
      }
    },
  });
  if (serial !== nodeGraphPresetExplorerPreview.serial) {
    try { workletNode.disconnect(); } catch { /* superseded */ }
    try { await context.close(); } catch { /* superseded */ }
    return false;
  }
  const outputGain = context.createGain();
  nodeGraphPresetExplorerPreview.node = workletNode;
  nodeGraphPresetExplorerPreview.outputGain = outputGain;
  outputGain.gain.value = 0;
  workletNode.connect(outputGain);
  outputGain.connect(context.destination);
  const audio = typeof nodeGraphAudioDerivation === "function"
    ? nodeGraphAudioDerivation(patch, context.sampleRate)
    : { clampedEngineSampleRate: context.sampleRate, oversamplingRatio: 1, oversamplingFactor: 1 };
  const pitchReference = typeof normalizeNodeGraphPatchAudio === "function"
    ? normalizeNodeGraphPatchAudio(patch.audio)
    : { pitchReferenceHz: 440, pitchReferenceMidiNote: 69 };
  const compile = new Promise((resolve, reject) => {
    nodeGraphPresetExplorerPreview.onStatus = (msg) => {
      if (msg.status === "compiled") resolve();
      if (msg.status === "error") reject(new Error(String(msg.detail || msg.message || "preview compile failed")));
    };
  });
  workletNode.port.postMessage({
    type: "setPlan",
    plan,
    planSerial: 1,
    patchFingerprint: plan.patchFingerprint,
    sampleRate: context.sampleRate,
    engineSampleRate: audio.clampedEngineSampleRate,
    oversamplingRatio: audio.oversamplingRatio,
    oversamplingFactor: audio.oversamplingFactor ?? audio.oversamplingRatio,
    pitchReferenceHz: pitchReference.pitchReferenceHz,
    pitchReferenceMidiNote: pitchReference.pitchReferenceMidiNote,
    delayCompensation: pitchReference.delayCompensation,
    sessionId: 1,
    timing: patch.timing || null,
    displayFps: typeof nodeGraphSimulationDisplayFps === "function" ? nodeGraphSimulationDisplayFps() : 60,
    efficientProduct: typeof nodeGraphEfficientProductEnabled === "function"
      ? nodeGraphEfficientProductEnabled()
      : true,
  });
  workletNode.port.postMessage({ type: "setSpeed", speed: 1 });
  // Saved keyboard latches are interface-owned signals, not part of setPlan.
  // Seed this circuit's worklet from its own patch; never read the live UI state.
  // Every behavior gets the saved arp latch (an arp patch is silent without its keys); only Loop
  // replays the saved key signal, Pitched / One-shot play their own note below.
  const loopBehavior = normalizeNodeGraphPreviewBehavior(patch.previewBehavior) === "loop";
  for (const node of patch.nodes || []) {
    if (node.type !== "keyboard" && node.type !== "gridKeyboard") continue;
    const settings = node.traceDisplaySettings || {};
    const latch = nodeGraphKeyboardArpLatchFromKeys(settings.arpKeys);
    workletNode.port.postMessage({ type: "setKeyboardArpLatch", nodeId: node.id, ...latch });
    if (loopBehavior && settings.lastSignal) {
      workletNode.port.postMessage({ type: "setKeyboardModuleSignal", nodeId: node.id, signal: settings.lastSignal });
    }
  }
  if (typeof nodeGraphLiveAwaitStartup === "function") {
    await nodeGraphLiveAwaitStartup(compile, "Preview engine startup timed out.");
  } else {
    await compile;
  }
  if (serial !== nodeGraphPresetExplorerPreview.serial) {
    try { workletNode.disconnect(); } catch { /* superseded */ }
    try { await context.close(); } catch { /* superseded */ }
    return false;
  }
  const live = nodeGraphMvp.live;
  if (live.node || live.context || live.outputEnabled || live.inputActive) {
    await stopNodeGraphLiveEngineFully();
  }
  if (serial !== nodeGraphPresetExplorerPreview.serial) {
    try { workletNode.disconnect(); } catch { /* superseded */ }
    try { await context.close(); } catch { /* superseded */ }
    return false;
  }
  outputGain.gain.setTargetAtTime(nodeGraphPresetExplorerState.previewVolume, context.currentTime, 0.01);
  await context.resume();
  nodeGraphPresetExplorerPreview.context = context;
  nodeGraphPresetExplorerPreview.node = workletNode;
  nodeGraphPresetExplorerPreview.outputGain = outputGain;
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  outputGain.connect(analyser);
  nodeGraphPresetExplorerPreview.analyser = analyser;
  nodeGraphPresetExplorerPreview.samples = new Float32Array(analyser.fftSize);
  nodeGraphPresetExplorerPreview.starting = false;
  const preview=nodeGraphPresetExplorerPreview;
  preview.behavior=normalizeNodeGraphPreviewBehavior(patch.previewBehavior);
  preview.notePatch=patch;
  preview.fixedNote=(patch.nodes||[]).find(node=>Number.isFinite(node.traceDisplaySettings?.lastSignal?.midi))?.traceDisplaySettings.lastSignal.midi ?? 60;
  // The audition note is held for as long as the preview plays (a 120 ms tap used to cut sustained
  // patches and arps to a blip); keys and MIDI played during the preview still send their own on / off.
  if(preview.behavior!=="loop") nodeGraphPresetExplorerPreviewNote(nodeGraphPresetExplorerState.previewNote,true);
  nodeGraphPresetExplorerState.previewId = item.id;
  nodeGraphPresetExplorerSetStatus(`Previewing ${item.name}.`, true);
  renderNodeGraphPresetExplorer();
  return true;
}

function nodeGraphPresetExplorerPreviewNote(note,gate=true) {
  const preview=nodeGraphPresetExplorerPreview,patch=preview.notePatch;
  if(!patch||!preview.node?.port||preview.behavior==="loop")return false;
  if(!Number.isFinite(Number(note)))return false;
  clearTimeout(preview.noteReleaseTimer);preview.noteReleaseTimer=0;
  const midi=preview.behavior==="oneshot" ? preview.fixedNote : Number(note);
  if(preview.behavior==="pitched")nodeGraphPresetExplorerState.previewNote=midi;
  const frequency=440*2**((midi-69)/12),send=message=>preview.node.port.postMessage(message);
  for(const node of patch.nodes||[]) {
    if(node.type==="keyboard"||node.type==="gridKeyboard") {
      send({type:"setKeyboardModuleSignal",nodeId:node.id,signal:{midi,rawMidi:midi,frequency,gate:gate?1:0,gatePulse:gate?1:0,velocity:1}});
    } else if(node.type==="pitchMutator") {
      send({type:"setMutatorKeyboardKey",nodeId:node.id,note:midi,gate:gate?1:0});
    } else if(gate) {
      const ports=nodeGraphPatchNodeInputPorts(structuredClone(node));
      const triggers=["Trigger","Gate","Reset"].filter(port=>ports.includes(port));
      const wired=triggers.some(port=>(patch.connections||[]).some(edge=>edge.destinationNode===node.id&&edge.destinationPort===port));
      if(!wired&&triggers.length)send({type:"inputWireBreakTrigger",nodeId:node.id,port:triggers[0]});
    }
  }
  return true;
}

async function nodeGraphPresetExplorerAudition(item) {
  if (!nodeGraphPresetExplorerItemIsLoadable(item)) return false;
  nodeGraphPresetExplorerClearConfirm();
  if (nodeGraphPresetExplorerState.previewId === item.id
    && (nodeGraphPresetExplorerPreview.node || nodeGraphPresetExplorerPreview.starting)) {
    await nodeGraphPresetExplorerStopPreview({ message: "Preview stopped." });
    return true;
  }
  const serial = nodeGraphPresetExplorerPreview.serial + 1;
  nodeGraphPresetExplorerPreview.serial = serial;
  await nodeGraphPresetExplorerStopPreview({ silent: true, keepId: true });
  if (serial !== nodeGraphPresetExplorerPreview.serial) return false;
  nodeGraphPresetExplorerPreview.starting = true;
  nodeGraphPresetExplorerState.previewId = item.id;
  nodeGraphPresetExplorerSetStatus(`Starting preview of ${item.name}…`, true);
  renderNodeGraphPresetExplorer();
  try {
    const working = nodeGraphPresetExplorerState.editDraft?.id === item.id ? nodeGraphPresetExplorerState.editDraft.patch
      : nodeGraphPresetExplorerState.controlWorking?.id === item.id ? nodeGraphPresetExplorerState.controlWorking.patch : null;
    const payload = working ? {patch:working} : await nodeGraphPresetExplorerFetchItem(item);
    if (serial !== nodeGraphPresetExplorerPreview.serial) return false;
    const patch = nodeGraphPresetExplorerPreviewPatchFromPayload(payload);
    const started = await nodeGraphPresetExplorerStartPreviewEngine(item, patch, serial);
    return started;
  } catch (error) {
    if (serial !== nodeGraphPresetExplorerPreview.serial) return false;
    await nodeGraphPresetExplorerStopPreview({
      message: String(error?.message || error || "could not start preview"),
      ok: false,
    });
    return false;
  }
}

async function nodeGraphPresetExplorerSavePreset(selected) {
  const state = nodeGraphPresetExplorerState;
  if (state.loadOnly || !state.editMode || state.saving) return;
  state.saving = true;
  renderNodeGraphPresetExplorer();
  try {
    const reference = nodeGraphPresetExplorerFileReference(selected);
    if (!reference) throw new Error("Select a circuit with a writable original file");
    const draft = state.editDraft?.id === selected.id ? state.editDraft : null;
    const detail = await nodeGraphPresetExplorerReadDetail(selected);
    if (!detail.patch) throw new Error(detail.error || "Could not read original circuit");
    const loaded = nodeGraphPresetExplorerItemMatchesLive(selected);
    const original = loaded ? nodeGraphMvp.patchFileBaseline : null;
    const baseline = draft?.baseline || (original?.name === reference && original.source === selected.source
      ? {ok:true,mtimeMs:original.lastModified,bytes:original.size} : detail.baseline);
    if (!baseline?.ok) throw new Error(baseline?.error || "Could not read original file baseline");
    const patch = loaded ? cloneNodeGraphPatch(nodeGraphMvp.patch) : structuredClone(draft?.patch || detail.patch);
    if (draft) {
      if (Object.hasOwn(draft.patch,"tags")) patch.tags = structuredClone(draft.patch.tags);
      patch.info = {...patch.info,...draft.patch.info};
      if (Object.hasOwn(draft.patch,"previewBehavior")) patch.previewBehavior=draft.patch.previewBehavior;
      if (draft.controlHiddenEdited) {
        const explorer={...patch.explorer};
        if (draft.patch.explorer?.controlHidden?.length) explorer.controlHidden=[...draft.patch.explorer.controlHidden];
        else delete explorer.controlHidden;
        if (Object.keys(explorer).length) patch.explorer=explorer; else delete patch.explorer;
      }
      for (const edit of draft.controlEdits || []) {
        if (edit.nodeId) {
          const target=patch.nodes.find(node=>node.id===edit.nodeId);
          const source=draft.patch.nodes.find(node=>node.id===edit.nodeId);
          if(target && source)target.params={...target.params,[edit.key]:source.params[edit.key]};
        }
        if(edit.gradientId) {
          const target=patch.gradients?.find(gradient=>gradient.id===edit.gradientId);
          const source=draft.patch.gradients?.find(gradient=>gradient.id===edit.gradientId);
          if(target && source)target.position=source.position;
        }
      }
    }
    if (!state.editMode) return;
    const saved = await nodeGraphPresetStoreJson(`/api/patches/overwrite${nodeGraphPresetStoreQuery({
      filename:reference,source:selected.source,expectedMtimeMs:baseline.mtimeMs,expectedSize:baseline.bytes,
    })}`, {method:"POST",headers:{"Content-Type":"application/json"},body:nodeGraphPresetStoreCenteredBody(patch)});
    if (!saved?.ok) throw new Error(saved?.error || "Overwrite failed");
    if (loaded) {
      commitNodeGraphPatch(patch,{softDom:true,skipLivePlan:true,markPending:false,patchDirtyState:"saved"});
      await nodeGraphRefreshServerPatchFileBaseline(reference,selected.source);
      setNodeGraphPatchDirtyState("saved");
    }
    state.editDraft=null;
    await nodeGraphPresetExplorerRefresh();
    nodeGraphPresetExplorerSetStatus(`Saved ${patch.info?.name || selected.name}.`,true);
    renderNodeGraphPresetExplorer();
  } finally {
    state.saving = false;
    renderNodeGraphPresetExplorer();
  }
}


async function nodeGraphPresetExplorerEnsureNamedParent(selected, items) {
  if (selected?.type === "preset") {
    return { base: selected.stem, filename: selected.filename || "", source: selected.source };
  }
  if (selected?.type === "variation") {
    const parent = nodeGraphPresetExplorerParentOfVariation(items, selected.id);
    return { base: selected.base, filename: parent?.filename || "", source: parent?.source || selected.source };
  }
  const liveFile = nodeGraphPresetExplorerLiveFilename();
  if (liveFile) {
    return { base: liveFile.replace(/\.json$/i, ""), filename: liveFile, source: "user" };
  }
  throw new Error("Select an existing original circuit before saving a variation");
}

async function nodeGraphPresetExplorerSaveVariation(selected, items) {
  if (nodeGraphPresetExplorerState.loadOnly || !nodeGraphPresetExplorerState.editMode) return;
  const live = nodeGraphPresetExplorerFindItem(items, nodeGraphPresetExplorerState.liveId) || selected;
  const parent = await nodeGraphPresetExplorerEnsureNamedParent(live, items);
  if (!nodeGraphPresetExplorerState.editMode) return;
  const typed = typeof nodeGraphSanitizePresetName === "function"
    ? nodeGraphSanitizePresetName(nodeGraphPresetExplorerState.name)
    : String(nodeGraphPresetExplorerState.name || "").trim();
  const name = typed && typed !== selected?.name && typed !== live?.name ? typed : undefined;
  const patch = nodeGraphPresetExplorerLivePatchForSave(nodeGraphPresetExplorerLiveInfoName() || parent.base);
  patch.previewBehavior=normalizeNodeGraphPreviewBehavior(patch.previewBehavior);
  const saved = await nodeGraphSaveVariation(parent.base, patch, { name });
  if (!saved?.ok) throw new Error(saved?.error || "save variation failed");
  nodeGraphPresetExplorerState.openIds[`user:${parent.filename}`] = true;
  nodeGraphPresetExplorerState.openIds[`factory:${parent.base}`] = true;
  nodeGraphPresetExplorerSetStatus(`Saved variation ${saved.name}.`, true);
  await nodeGraphPresetExplorerRefresh();
  const variation = {type: "variation", source: "user", base: parent.base, name: saved.name};
  const reference = nodeGraphPresetExplorerFileReference(variation);
  nodeGraphClearPatchFileTabState();
  nodeGraphMvp.loadedPatchSlug = "";
  setNodeGraphCurrentSavedPatch(reference);
  await nodeGraphRefreshServerPatchFileBaseline(reference, "user");
  setNodeGraphPatchDirtyState("saved");
  nodeGraphPresetExplorerState.selectedId = `variation:${parent.base}:${saved.name}`;
  nodeGraphPresetExplorerState.liveId = nodeGraphPresetExplorerState.selectedId;
  const savedItem = nodeGraphPresetExplorerFindItem(nodeGraphPresetExplorerAllItems(), nodeGraphPresetExplorerState.selectedId);
  if (savedItem) nodeGraphPresetExplorerApplySelection(savedItem);
  else renderNodeGraphPresetExplorer();
}

async function nodeGraphPresetExplorerRemove(selected) {
  if (!nodeGraphPresetExplorerState.editMode || nodeGraphPresetExplorerState.loadOnly) return;
  if (selected.type === "variation") {
    const result = await nodeGraphTrashVariation(selected.base, selected.name);
    if (!result?.ok) throw new Error(result?.error || "delete failed");
    if (nodeGraphPresetExplorerState.liveId === selected.id) {
      nodeGraphPresetExplorerState.liveId = "";
      nodeGraphClearPatchFileTabState();
      nodeGraphMvp.loadedPatchSlug = "";
      nodeGraphMvp.selectedSavedPatchFilename = "";
      setNodeGraphCurrentSavedPatch("");
      setNodeGraphPatchDirtyState("edited");
    }
    nodeGraphPresetExplorerState.selectedId = "";
    nodeGraphPresetExplorerSetStatus(`Moved ${selected.name} to the trash.`, true);
    await nodeGraphPresetExplorerRefresh();
    return;
  }
  const reference = nodeGraphPresetExplorerFileReference(selected);
  if (!reference) throw new Error("Select a circuit with a deletable original file");
  const result = await nodeGraphTrashPreset(reference, selected.source);
  if (!result?.ok) throw new Error(result?.error || "delete failed");
  if (nodeGraphPresetExplorerState.liveId === selected.id) nodeGraphPresetExplorerState.liveId = "";
  nodeGraphPresetExplorerState.selectedId = "";
  nodeGraphPresetExplorerSetStatus(`Moved ${selected.name} to the trash (${result.trash}).`, true);
  await nodeGraphPresetExplorerRefresh();
}


function setNodeGraphPresetsPageOpen(open, restoreView = null) {
  const panel = document.getElementById("nodePresetsPage");
  if (!panel) {
    return;
  }
  panel.hidden = !open;
  document.body.classList.toggle("node-preset-explorer-open", Boolean(open));
  const book = document.getElementById("nodeSettingsViewButton");
  book?.setAttribute("aria-pressed", String(Boolean(open)));
  book?.classList.toggle("active", Boolean(open));
  if (open) {
    nodeGraphPresetExplorerSyncTop();
    panel.classList.add("node-preset-explorer-fullscreen");
    panel.querySelector(".scene-context-heading span").textContent = "Circuit Explorer";
    const page = nodeGraphUnifiedWindowActivePage();
    const floating = page && nodeGraphUnifiedWindowElement(page);
    if (floating) raiseNodeGraphFloatingWindow(floating);
    void nodeGraphPresetExplorerRefresh().then(() => {
      if (restoreView && !panel.hidden) {
        document.getElementById("nodePresetExplorerList").scrollTop = Math.max(0, Number(restoreView.scrollTop) || 0);
        document.getElementById("nodePresetExplorerFolders").scrollTop = Math.max(0, Number(restoreView.folderScrollTop) || 0);
      }
      nodeGraphPresetExplorerPersistView();
    });
    document.getElementById("nodePresetExplorerSearch")?.focus();
  } else {
    nodeGraphPresetExplorerReleasePerformance();
    nodeGraphPresetExplorerReleaseCircuit();
    nodeGraphPresetExplorerClearConfirm();
    void nodeGraphPresetExplorerStopPreview({ silent: true });
    renderNodeGraphPresetExplorer();
  }
  nodeGraphPresetExplorerPersistView();
}

function bindNodeGraphPresetsPageEvents() {
  if (typeof nodeGraphPatchTagSets === "undefined") {
    window.addEventListener("nodeGraphDeferredScriptsReady",bindNodeGraphPresetsPageEvents,{once:true});
    return;
  }
  if (document.documentElement.dataset.presetsPageBound === "true") {
    return;
  }
  document.documentElement.dataset.presetsPageBound = "true";
  const saved = nodeGraphPresetExplorerStoredView();
  const state = nodeGraphPresetExplorerState;
  for (const key of ["folder", "selectedId", "query", "name"]) {
    if (typeof saved[key] === "string") state[key] = saved[key];
  }
  state.tab = ["control","circuit","performance","text"].includes(saved.tab) ? saved.tab : "control";
  for(const savedLibrary of nodeGraphPresetExplorerStoredLibraries()){
    try{
      const manifest=savedLibrary.manifest;
      if(!["factory library","user"].includes(String(manifest?.name).trim().toLowerCase()))state.importedLibraries.push(normalizeNodeGraphLibrary(manifest,savedLibrary.baseUrl,`import:${manifest.name}`));
    }catch(error){nodeGraphPresetExplorerSetStatus(`Library: ${error.message}`,false);}
  }
  if(typeof saved.libraryId==="string")state.libraryId=saved.libraryId;
  if(Number.isInteger(saved.libraryBank)&&saved.libraryBank>=-1)state.libraryBank=saved.libraryBank;
  if (["folders","library","tags"].includes(saved.leftPane)) state.leftPane=saved.leftPane;
  if (Array.isArray(saved.tagFilters)) {
    const seen=new Set();
    state.tagFilters=saved.tagFilters.filter(filter=>{
      if (!filter || !Object.hasOwn(nodeGraphPatchTagSets,filter.set) || !nodeGraphPatchTagSets[filter.set].values.includes(filter.value)) return false;
      const key=JSON.stringify([filter.set,filter.value]);
      if (seen.has(key)) return false;
      seen.add(key);return true;
    }).map(({set,value})=>({set,value}));
  }
  if (saved.closedTagSets && typeof saved.closedTagSets === "object") {
    for (const key of Object.keys(nodeGraphPatchTagSets)) state.closedTagSets[key]=saved.closedTagSets[key]===true;
  }
  state.favoritesOnly = saved.favoritesOnly === true;
  state.editMode = saved.editMode === true;
  if (saved.variationPages && typeof saved.variationPages === "object") {
    for (const [key, page] of Object.entries(saved.variationPages)) {
      if (Number.isInteger(page) && page >= 0) state.variationPages[key] = page;
    }
  }
  if (Number.isFinite(saved.previewVolume)) state.previewVolume = Math.max(0, Math.min(1, saved.previewVolume));
  window.addEventListener("pagehide", nodeGraphPresetExplorerPersistView);
  window.addEventListener("beforeunload", event => {
    if (nodeGraphPresetExplorerState.editDraft) { event.preventDefault(); event.returnValue = ""; }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || document.getElementById("nodePresetsPage")?.hidden) return;
    if (typeof nodeGraphPatchLoadFaultIsOpen === "function" && nodeGraphPatchLoadFaultIsOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setNodeGraphPresetsPageOpen(false);
    document.getElementById("nodeSettingsViewButton")?.focus();
  }, true);
  document.addEventListener("visibilitychange", () => {
    nodeGraphPresetExplorerSyncScope();
    if (document.hidden) nodeGraphPresetExplorerReleaseCircuit();
    else if (state.tab === "circuit") nodeGraphPresetExplorerRenderDetail();
  });
  const body = document.getElementById("nodePresetsPageBody");
  if (body) nodeGraphPresetExplorerEnsureDom(body);
  renderNodeGraphPresetExplorer();
  if (saved.open === true) setNodeGraphPresetsPageOpen(true, saved);
  document.getElementById("nodePresetsPageClose")?.addEventListener("click", () => {
    nodeGraphPresetExplorerClearConfirm();
    setNodeGraphPresetsPageOpen(false);
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindNodeGraphPresetsPageEvents, { once: true });
  } else {
    bindNodeGraphPresetsPageEvents();
  }
}
