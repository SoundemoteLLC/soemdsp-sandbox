# Circuit Explorer v3

## Part 1: Structured Tags

Patch metadata uses an optional top-level `tags` object:

```json
{
  "tags": {
    "type": ["Pluck"],
    "nonInstrument": [],
    "style": ["Ambient"],
    "character": ["Dark"],
    "source": ["Synthetic"]
  }
}
```

`nodeGraphPatchTagSets` in `public/node-graph-patch-normalizers.js` declares the
five sets and every allowed value from the GO brief. The normalizer rejects
invalid set names, shapes and values with an explicit error. Duplicate choices
are set members, not repeated tags. No values are inferred. A patch without
`tags` stays without `tags` through normalization, cloning and export.

The Explorer footer's Tags button edits the selected file without loading it
into the builder. User files/variations use Save Tags with the baseline read
when opening the editor, through the existing conflict-protected overwrite API.
Only `tags` changes in the saved snapshot. Editing the loaded User file also
updates its in-memory metadata while retaining unsaved nodes and dirty state;
this explicitly skips audio replanning. A failed write does not update live tags.

Factory items use Save User Copy, never overwrite Factory. Existing User-copy
name collisions are rejected by the normal named-save API, not silently replaced.
This does not yet add library manifests (Part 4).

The canonical object is carried by both Factory and User catalogs. Existing
free-form info.tags lists remain readable in the current display/search path;
they are not automatically classified into the five sets or rewritten.

### Verification

- JS schema tests: optional data, invalid-value errors, list projection.
- Actual app browser: clone/load/export retention, no auto-tagging, checkbox
  editing, save/reopen, User conflict query, Factory-to-User copy and unchanged
  builder. Writes are mocked; no repository patch is modified.
- Temporary HTTP library: actual disk save/reload, both catalog responses,
  preserved unrelated fields, untouched untagged/Factory files, stale rejection.
- Loaded-metadata contract: retain unsaved circuit edits and dirty state, skip
  audio replanning, and leave live metadata alone when the save fails.
- Existing targeted refresh, variation-parent filtering and real-tag text
  contracts passed. JS syntax/Python compile and scoped whitespace checks passed.
- Restarting 8767 was blocked by the tool; it was left untouched. Port 8768 was
  OS-reserved; the updated server started separately on 9331. No plugin build, full sweep or push. Unrelated
  keyedge1 work is excluded.

## Part 2: Left-pane Views And Tag Filtering

- Added the Folders / Library / Tags segmented view switch inside the existing
  draggable sidebar. Folders retains the existing filtered tree. Library is an
  honest empty state until manifest loading is implemented in Part 4.
- Tags shows the five canonical sets as collapsible chip sections. Selected
  chips appear above the virtualized circuit list, with individual remove
  buttons and Clear. Every selected tag must match the same preset (AND), even
  for choices in one set. Search, favorites and Factory/User remain additional
  filters. Matching circuit parents retain their full associated variation strip.
- Tag filtering uses catalog metadata or cached details; no DSP or eager
  whole-library fetch was added. Old free-form tags remain visible as pills,
  but are not guessed into curated sets. Tags/Library views ignore the previous
  folder restriction; returning to Folders restores it.
- Rows use small pills in a single horizontally scrollable strip, keeping
  stable virtual-row heights. Active chips wrap above the list. Sidebar view,
  selected filters and collapsed sections are saved with Explorer preferences;
  only known taxonomy values are restored from local UI state.
- No tooltips, native engine changes, plugin build, library manifests, patch
  writes or keyedge1 changes. Cache suffix: v3views2.
- Fixed the dependency ordering exposed by refresh: Explorer binding waits for
  the existing deferred-scripts-ready event when the taxonomy has not loaded.
  No polling or script-tag reordering. Focused boot-order, AND-filter,
  favorites/variation-context and legacy real-tag text contracts passed.
- Browser verification passed for all three views, cross/same-set AND,
  individual removal/Clear, real tag pills, search, a full reload restoring
  open view/filters/collapsed sets, and narrow layout. No file writes or builder
  changes. JS syntax and scoped whitespace checks passed within the part's box.

## Remaining Queue

No remaining implementation parts. Architect review/shipping is pending.

## Part 4: Libraries And Banks

- Shipped `public/libraries/factory.json`: Factory Library, 18 flat banks,
  136 tracked patch references. No patch content is copied. Init, bug fixtures,
  untracked working patches and variation folders are not included as presets.
- Library navigation shows library, then flat banks, then filters the existing
  preset list by resolved path. User is an automatically derived JSON manifest
  over saved User files, so a first Factory-to-User save creates it without
  duplicating source files or maintaining another directory tree.
- Import Library accepts a local JSON file; paths are relative to Sandbox's
  root URL (browsers do not expose a picked file's containing directory).
  Load Library URL also accepts a served manifest; paths there are relative to
  that manifest URL. Imported manifests/base URLs persist in local browser
  storage, never as copied presets. Canonical shape:

```json
{"name":"Rooms","version":1,"banks":[{"name":"Small","patches":["patches/demo_patches/dsf.json"]}]}
```

- Only HTTP(S) JSON patch references are accepted. Reserved built-in names,
  malformed manifests, sub-banks and duplicate bank names are rejected clearly.
  References outside the catalog get read-only entries and can be loaded without
  inheriting a writable file target. Cross-origin patch fetches omit credentials.
- Factory presets are read-only at the overwrite endpoint. Explorer saves and
  the main Overwrite Original command create a User copy instead, detach the
  Factory target and adopt the User baseline. Name collisions are never silently
  overwritten; the existing explicit overwrite confirmation/error path applies.
- No plugin, zip export, audio-engine changes, patch edits or keyedge1 edits.
  The existing 9331 Python process must be restarted to activate the new server
  guard; JS library UI and manifests are served directly from the changed files.
- Verification passed: manifest/reference validation and persistence, automatic
  User library, main Overwrite Original retargeting, Factory overwrite rejection,
  User stale/path isolation, restored browser regressions, file manifest import,
  bank filtering and Factory-to-User save. JS/Python syntax and scoped whitespace
  checks passed. No full suite or module/patch sweep.
- Screenshot inspected at 1280x900 with real DSF loaded from the real catalog:
  TEMP/explorer-v3-library-real-preset.png. Fixed bank/folder wrapping and resetting
  the grid to page 0 when selecting an original. Volume is bottom-aligned; no
  unused panel region sits beneath it. Circuit aspect ratio is preserved.

### Deleted-test Coverage Audit

The Part 3 behavior suite did **not** cover everything in the deleted 108-line
test. Restored `scripts/test_circuit_explorer_variations.mjs` with its missing:
icon-tuning absence; Text default; star/play/name offsets and 24px star; button
hover/press/release and stable geometry; per-row favorite/play controls; obsolete
source/preview labels absent; Orbitron registration; Text/waveform palette; 16px
Volume and its value; global play count; favorites filter and visible row order;
folder navigation; original 0 and paging through 23; selected slot; unchanged
builder; and desktop/390px button/window fit.

The old expectation that multiple per-row strips are visible simultaneously is
intentionally retired by the approved Part 3 single-grid design. The restored
test selects each circuit and verifies its right-panel grid instead. It also
checks manifest import, bank filtering, automatic User library creation, and
captures a normal-size screenshot with the real DSF preset loaded.

## Part 3: Variation Behaviors And Compact Preview

- Optional top-level `previewBehavior`: `loop`, `pitched` (default), `oneshot`.
  Explicit invalid values fail validation. Clone/load/export retain it; originals
  use slot 0 and variations follow from 1. Save Variation writes the behavior.
- The selected circuit's grid now lives atop the right panel: two fixed rows
  of five number/icon buttons, behavior-colored borders, and 0-9/10-19 paging.
  Unavailable slots are disabled. Title is parent name plus selected slot index.
  A Behavior menu and explicit Save use the same guarded metadata path as Tags;
  Factory edits create a User copy. Shared metadata saving preserves unsaved
  live circuit edits and does not recompile audio.
- Tabs remain Circuit / Canvas / Text under the grid. The diagram fits a small
  90-240px frame, with zoom/pan intact, and the waveform strip is 48px. No
  decorative mockup elements, new keyboard UI, sample drag/export or plugin work.
- Loop seeds the patch's saved keyboard latches/signals as before. Trigger modes
  send one note, followed by a 120ms gate release; decay tails are not cut off.
  Pitched uses the audition note (initially MIDI 60) and existing keyboard/
  Mutator note hooks. One-shot keeps the patch's saved keyboard note (or MIDI
  60 if absent), ignoring incoming pitch changes. Unwired Trigger/Gate/Reset
  roots receive one existing input-poke event, never a temporary audio route.
  Wired trigger inputs are not also poked. All calls target only the preview
  worklet; stopping/swapping cancels its one-shot gate-release timer.
- Replaced obsolete per-row variation strips and their old browser test with
  the behavior/grid contract suite; old test backed up to TEMP. Updated related
  regression selectors to the new single grid. No patch files were edited.
- Targeted behavior-message tests, metadata store tests, Tags-save regression,
  JS/Python syntax, and browser grid/paging/roundtrip/compact-frame checks passed.
- Actual native-worklet audition on the pluck fixture produced nonzero audio;
  the authoring patch/history stayed unchanged and stop/close did not resume
  builder playback. No repository patch was written by the test.
  Cache suffix: v3behavior3. No push or plugin build.

The currently named Canvas tab remains Canvas; the brief's Performance references
refer to that same existing tab. The new Controls-view discussion is separate.

## Separate Follow-up: Full-height Preview Column

- Right column fills the workspace height. Grid/Behavior/header remain compact;
  Circuit/Canvas/Text use the remaining space and Volume stays at the bottom.
  Idle waveform space is hidden; playing previews retain their waveform strip.
- Pager arrows share the title header; its empty-state label is Variations.
- Focused browser geometry check passed at short/tall heights. Verified empty
  slots are disabled and filled slots show all three icons and distinct borders.

## Part 5: Direct Originals, Tags And Edit Mode

This supersedes Part 4's Factory read-only save policy: originals can be
overwritten directly, with no automatic User copy. Library contents are unchanged.
Edit mode is persistent and off by default. The follow-up supersedes tag-only
writes: tags, display name and behavior edit one pending draft. One Overwrite
saves the original and updates deployment-index aliases; live catalogs scan
the files. Tags are edited only in the Tags pane. Row pills remain flat and
select the row. Selected tags are outlined in both modes; filters remain filled.
Switching presets or disabling Edit prompts Overwrite / Discard / Cancel.
The variation title row and separate metadata Save controls are removed;
paging follows Behavior. The grid remains first and Volume stays at the bottom.
See SAFE_CLEANUP_REPORT.md for bounded test results and screenshot locations.
