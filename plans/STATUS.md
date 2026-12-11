# Status

## Dashboard

- 0001 log panel, secret mask, longer speech bubbles: done (feat/dashboard-log-panel).
- 0002 tasks board, log panel top line, no vanishing during long builds: developer round 1 done,
  waiting for the tester (feat/dashboard-tasks-board). Dashboard 0.3.0.
  - Board reads `watch.sh tasks | projects | status` and `git show` every 30 s (60 s if slow).
  - Task files may carry an optional `Short:` line (playbook/TEAM.md) for the board.
  - Open tool calls keep a session on screen; late call starts are history after 15 min (was 5).
