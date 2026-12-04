import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const store = new Map();
const context = vm.createContext({ console, localStorage: {
  getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value),
} });
vm.runInContext(fs.readFileSync(new URL('../public/node-graph-patch-normalizers.js', import.meta.url), 'utf8'), context);
vm.runInContext(fs.readFileSync(new URL('../public/node-graph-presets-page.js', import.meta.url), 'utf8'), context);
vm.runInContext(`
  nodeGraphPresetExplorerState.factory = [{ slug: 'room', name: 'Room', folder: 'Space', variations: ['Dark'] }];
  nodeGraphPresetExplorerState.favoritesOnly = true;
  nodeGraphPresetExplorerState.favorites.add('variation:room:Dark');
  globalThis.filtered = nodeGraphPresetExplorerAllItems();
  nodeGraphPresetExplorerFetchItem = async () => ({ text: JSON.stringify({ info: { tags: ['warm', 'room'] }, nodes: [] }) });
`, context);
assert.equal(context.filtered.length, 1);
assert.equal(context.filtered[0].children[0].variationItems[0].name, 'Dark');
vm.runInContext(`nodeGraphPresetExplorerState.favorites.clear(); globalThis.empty = nodeGraphPresetExplorerAllItems();`, context);
assert.equal(context.empty.length, 0, 'no empty folders in favorites');
const detail = await context.nodeGraphPresetExplorerReadDetail({ id: 'test', name: 'Test' });
assert.equal(detail.text, JSON.stringify({ info: { tags: ['warm', 'room'] }, nodes: [] }, null, 2));
assert.deepEqual(Array.from(detail.tags), ['warm', 'room']);
vm.runInContext(`localStorage.setItem(NODE_GRAPH_PRESET_EXPLORER_FAVORITES_KEY, 'broken json');`, context);
assert.equal(context.nodeGraphPresetExplorerStoredFavorites().size, 0);
assert.equal(typeof context.nodeGraphPresetExplorerThumbSvg, 'undefined');
console.log('PASS variation favorites retain parent context, empty folders removed, formatted real patch text/tags, corrupt local preferences, no SVG thumbnails');
