# Choices Editor (fixed vs free choices) — soemdsp-sandbox

## Problem
Parameter `choices` arrays tie list order to stored index. Retired modes become duplicate labels
(audioPlayer interpolation: Square, Linear, Sinc, PolyBLEP, Sinc, Sinc, Sinc, Tape), and display order
only exists as one-off face `values` arrays (audioPlayer face rows `values: [0,3,1]` and `[2,7]`).
Custom choices let you pick and name values, but there's no way to reorder, and they fight hard-coded lists.

## Two cases
1. **Fixed choices** (parameter definition owns the list): per entry you can rename, reorder, and show/hide.
   Stored values never change. Entries can't be added or deleted. Retired values (e.g. 4/5/6) are not rows;
   they map to a live value on load (already: load as Sinc 2).
2. **Free choices** (plain integer param): Min and Max set the integer range; one row per integer with an
   arbitrary name and show/hide; reorder works the same way. Names stick to their integer when min/max change.

## UI (param settings, one editor, same row design for both)
- Row: drag handle, show/hide checkbox, plain HTML text box for the name, dim stored-value text on the right
  (fixed) or the integer (free). Hidden rows are faded.
- Clearing the text box reverts to the original name; the original shows as dim placeholder text in the box.
- Free mode: Min / Max number boxes at top; rows appear/disappear with the range.
- Optional small "reset order" (names reset by clearing text). No tooltips, no arrow cursors.
- Mockup: attached separately to Argi (fixed left, free right).

## Data
- Definition: fixed choices become entries with stable `value` + default `label` (+ optional `retired: true`
  with `mapsTo`). Parameter definitions remain the only source of limits.
- Per-instance saved override: `{ order: [values...], hidden: [values...], labels: { value: "name" } }`.
  Missing/unknown values fall back to definition order; empty label = definition label.
- Faces and menus render visible entries in override order. Migrate audioPlayer interpolation face
  rows to read from this (keep the current two-row split only if a face explicitly asks for it).

## Rules
Event-driven only, no tooltips, text boxes stay HTML, 1:1 displays, bump `?v=` cache-busts,
old patches load unchanged (no override = current behavior).

## Testing scope
- audioPlayer interpolation: hide/rename/reorder, save/reload, clear a name reverts.
- Load an old patch with interpolation 4/5/6, confirm it lands on Sinc.
- Free integer switch: set min/max, name rows, hide one, switch snaps only to visible values.
- Test only the touched files and their direct dependents. Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box. Stop after reporting.
- Mockup (described): fixed-choices panel left (rows Sinc 2, Tape 7 checked; Square 0, PolyBLEP 3, Linear 1 hidden/faded; "Reset names and order" button), free-choices panel right (Min 0 / Max 3, rows 0 Dry, 1 Bus A, 2 Bus B checked, 3 Both hidden); below each, the resulting face switch shows only visible entries in order.
