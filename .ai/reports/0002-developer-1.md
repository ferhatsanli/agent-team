# 0002 developer round 1
Result: PASS
Commit: b2e012cfe3d5872f56c2c7b24617406b113e344b
Did:
- Daemon `src/daemon/tasks.ts`: `TaskPoller` runs `watch.sh tasks | projects | status` every 30 s (switches to 60 s by itself when a pass takes over 5 s) and `git -C <dir> show origin/<branch>:<file>` per task; only project, number, summary (`Short:` or first 5 title words, through the secret mask), status, branch, running leave it. Unknown project folders and unreadable task files are skipped; no watcher, or no task readable -> `ok:false`. Path override: `AGENT_TEAM_WATCH_SH`.
- Protocol `tasks` message; Hub `setTasks` (emits only on change) and `snapshots()`; server sends session + tasks on connect.
- Web: "Görevler" board top right below the HUD (live daemon only, not in ?demo/?replay), groups Şimdi / Bekleyen / Biten, accent + pulsing dot for running, dimmed done, 320 px max, ellipsis, title click collapses (localStorage `agent-team.tasksCollapsed`). Empty group shows "yok". Pure helpers in `web/src/office/tasks.ts`.
- Log panel: `.log::before` 1 px line, 76% centered, 4vw fades, white 35% + glow; grip untouched.
- Stale: STALE_MS 5 -> 15 min (late call starts); a call still open at the end of adopted history is picked up whatever its age; open calls (run/web/wait) are no longer force-ended after 10 min and keep the root working; TranscriptSource does not switch away from a quiet session while the hub says it has an open call.
- Dashboard 0.3.0 (package.json + lock), README "Agent team changes", TEAM.md `Short:` line, new `plans/STATUS.md`.
Checks:
- npm test -> 259 passed (new: tasks.test.ts, tasks-board.test.ts, hub tasks + 3 stale tests, server connect order, transcripts busy hold)
- npm run typecheck -> clean
- npm run build -> ok
- test/watch.test.sh -> not run (permission prompt; bin/ unchanged)
Notes:
- Could not time `watch.sh tasks` on this Mac (running it needed approval); the poller adapts to 60 s on its own if slow.
- Decision: the old test "adopt() ignores calls abandoned long ago" was replaced, since the task says an open call is never stale. Side effect: a harness that died mid-command keeps its run shown until a new session takes over.
- No browser look done by me.
Next: tester runs `dashboard/run.sh`, checks the board (groups, summaries, running line color/dot, collapse kept after reload), the line above the log in Detail (and that it follows a drag of the top edge), and the four dialog questions in the task.
