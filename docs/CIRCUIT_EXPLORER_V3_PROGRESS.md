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

## Remaining Queue

2. Folders / Library / Tags left pane, chips, AND filters and row pills.
3. Variation behavior metadata, stacked numbered controls and preview triggering.
4. Read-only Factory manifest, User library, flat banks and manifest import.

The currently named Canvas tab remains Canvas; the brief's Performance references
refer to that same existing tab. The new Controls-view discussion is separate.
