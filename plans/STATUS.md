# Status: agent-team
Updated: 2026-12-19 22:15 (Europe/Amsterdam)

## Now
- **0001 Dashboard log panel**: DONE (tester PASS) on `feat/dashboard-log-panel`; merge into
  main waits for the CEO's ok.
- **0002 Tasks board and log line**: BLOCKED on `feat/dashboard-tasks-board`. Code checks green;
  the device test could not run because in the headless run `dashboard/run.sh` and `ask.sh`
  were refused (the permission patterns did not match the way the tester wrote the commands).

## Done recently
- The PM updates `plans/STATUS.md` on the project's main branch at the end of every task
  (MANAGER.md "Close"); the watcher pushes task work and STATUS commits a headless run could not
  push (fast-forward only), and keeps the Mac awake while a task runs.
- Watcher (`bin/watch.sh`, launchd job "AgentTeam", every 60 s): starts NEW tasks one at a time,
  updates this checkout by itself, notifications, pause/resume, resumes after the usage limit,
  waits for untrusted folders, starts the PM on the task's branch.
- Probes: read-only command output for the Planner through the `probes` branch.
- Dashboard (read-only office) merged into main.
- Skill `agent-team-planner`: any session can be the Planner; linked into `~/.claude/skills`.
- Projects watched: `projects.txt` (in git) plus `~/.claude/agent-team.projects`.

## Decisions
- Three roles only; the Planner writes decision-complete tasks; max 3 rounds.
- The Planner keeps `plans/STATUS.md` current in every project after every piece of work.
- Simple safe steps are done without asking the CEO; system, security, permission and billing
  changes need his yes.

## Waiting on Ferhat
- Ok to merge 0001 into main.
- 0002: either open `claude` in `~/Projects/agent-team-dev` and say "devam et" (dialogs), or allow
  the dashboard and dialog commands for headless runs.

## Next
- macOS widget for the team (pause and end-of-day buttons), as a task for the team.
- Telegram notifications, later commands.
- "New project" setup task (folder, repo, CLAUDE.md, settings, list entry).
