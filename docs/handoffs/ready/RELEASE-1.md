# RELEASE-1 - Full release (Argi, 2026-11-28)

Argi wants a full release done by you (not MasterBot). master is ~30 commits ahead of origin (MUSIC-2, Fret Quantizer 1-5, Mutator gate 1-2, cursors, sample drag 1-2, plans).

## Steps
1. Preflight: git status. Leave Argi's uncommitted patches/init.json and patches/soundemotecommusicplayer.json untouched; never stash, reset, force, switch branches or amend. Confirm any pending work (e.g. FRET-QUANTIZER-5, SAMPLE-DRAG-2) is committed; if a ready plan is half-done, stop and report instead of releasing.
2. Version: bump to the next minor version from the last tag, in every place the version lives (follow how the previous release did it).
3. Release notes: short, user-facing, grouped (New modules, Improvements, Fixes) from the commits since the last tag. Skip docs/plan commits.
4. Run the release smoke tests and the full test suite; native build for all platforms the CI covers. Stop and report on any failure.
5. Commit the version + notes, tag vX.Y.Z, push master and the tag to origin.
6. Follow the existing multiplatform release workflow (Windows, macOS, Linux; Sabrina Reverb setup is the reference). Confirm CI builds pass and artifacts exist.
7. Publish the GitHub release on SoundemoteLLC/sandbox with the artifacts and notes, the same way as previous releases.
8. soundemote.io: only update it if the smoke tests passed, the same way as previous releases.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No REAPER testing.

## Testing scope
- Smoke tests + full suite + builds as in step 4, and CI green in step 6. Nothing else. Report the version, tag, release URL and any skipped step, then stop.