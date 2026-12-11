# Status: agent-team
Updated: 2026-12-11 03:15 (Europe/Amsterdam)

## Now
- Task 0001 (dashboard log panel, longer speech bubbles) IN_PROGRESS on `feat/dashboard-log-panel`,
  worked in `~/Projects/agent-team-dev`.

## Done recently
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
- Dashboard 0001 device test (dialogs).

## Next
- macOS widget for the team (pause and end-of-day buttons), as a task for the team.
- Telegram notifications, later commands.
- "New project" setup task (folder, repo, CLAUDE.md, settings, list entry).
