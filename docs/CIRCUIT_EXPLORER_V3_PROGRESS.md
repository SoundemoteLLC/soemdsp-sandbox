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

3. Variation behavior metadata, stacked numbered controls and preview triggering.
4. Read-only Factory manifest, User library, flat banks and manifest import.

The currently named Canvas tab remains Canvas; the brief's Performance references
refer to that same existing tab. The new Controls-view discussion is separate.
