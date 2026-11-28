# MUTATOR-GATE-1: Mutator keyboard gate on mouse down + Shift-click hold

Status: ready. Origin: Argi, 2026-11-28. (Earlier notes: HP-09 deferred Mutator strip gate to HP-12; this plan does it now.)

## 1. Mouse down triggers gate
- Pressing a key on the Mutator keyboard opens the Mutator's Gate output (gate high) on pointerdown. Currently pressing a key sends no gate.
- Releasing the mouse (pointerup, or pointer leaving / cancel) closes the gate.
- Key/pitch changes still happen on pointerdown as now; gate rises at the same moment.
- Dragging across keys while held moves to the new key; gate stays high (legato). Retrigger is not needed.

## 2. Shift-click holds gate open
- Shift+click on a key: gate goes high and STAYS high after mouse up (latched).
- While latched: a normal click on another key changes the key and keeps the gate high. Shift+click on the latched key again, or a plain click on the same key, releases the latch and closes the gate.
- Show the latched key with a simple static marker on the keyboard (no animation, no hover effect).

## Notes
- If the Mutator has no Gate output jack yet, add one (0/1) and report it.
- Mouse and touch both: touch press = mouse down. Shift latch is mouse only.
- Params are the single source of truth; event-driven redraws only.

## Standing rules
- patches/bugs/ is Argi's sketch pad. Skip it and never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Do not look for it.

## Testing scope
- Test only the touched files and their direct dependents.
- Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box.
- Commit, then stop after reporting. Argi does his own flow testing.
