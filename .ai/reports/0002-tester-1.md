# 0002 tester round 1
Result: BLOCKED
Commit: 71f07a0 (developer report on top of b2e012c)
Checks (step 1):
- git pull --ff-only: up to date, developer commit present.
- npm test: 259 passed. npm run typecheck: clean. npm run build: ok. Version 0.3.0.
- Diff covers the Done-when bullets: tasks.ts, protocol/hub tasks snapshot, web board, log line, stale 15 min with open-call rule, README, TEAM.md Short line, plans/STATUS.md.
- test/watch.test.sh: finished with "1 failed" (only the tail was captured, failing case not identified; last passing line "trusted folder starts by itself"). Not a Done-when item of this task; the PM should check whether it fails on main too.
Device test: NOT RUN. This session was refused permission to start `dashboard/run.sh`, to read/run `ask.sh` and to run `watch.sh tasks`, so no dialogs could be shown to the CEO (not TIMEOUT, not CANCELLED: never asked).
Next: Project Manager runs the four dialog checks of the task (board with Şimdi/Bekleyen/Biten, 3 to 5 word summaries, light line over log in Detail, collapse by clicking title), or re-launches the tester with those permissions. Code checks are green.
