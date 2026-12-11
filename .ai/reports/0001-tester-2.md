# 0001 tester round 2
Result: PASS
Checks:
- Branch up to date; developer commit e42402d present. Diff since round 1 touches only bubbles test, demo sim notes and README, not dialogs 1 to 3.
- `npm test`: 16 files, 237 tests passed. `npm run typecheck`: clean. `npm run build`: built.
- Version 0.2.0; README updated (demo notes, elevator note).
Device test (dashboard on port 4580, new build; the old one was gone):
- Dialog 4 on `?demo`, Detail view: Geçti (bubbles stay long enough).
- Dialog 4 on the live view: "Balon çıkmadı" (no bubble appeared). This matches the developer finding: real developer and tester notes are mostly technical and the speech filter drops them. Not a failure of the bubble timing, which is unit-tested and passed on demo.
- Dialogs 1 to 3 passed in round 1, not repeated.
Notes:
- Live bubbles are rare because of the existing filter rules (out of scope to change). The Planner may want to decide if the filter should be relaxed.
- The dashboard started by the tester runs in the background and ends with the session. I could not run `curl` (denied), so the port check used `lsof`.
Next: Planner merge.
