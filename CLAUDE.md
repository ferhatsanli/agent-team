# agent-team

The CEO's AI development team: playbooks, subagents, the watcher (`bin/watch.sh`), probes
(`probes/`) and the read-only office dashboard (`dashboard/`). See `README.md`.

## Who is who

- **CEO**: the user. Talks Turkish, decides. Never reads code diffs.
- **Planner**: a claude.ai chat. Writes tasks (`.ai/tasks/`) and pushes them.
- **Project Manager**: the main Claude Code session in this folder. Follow
  `~/.claude/agent-team/playbook/MANAGER.md`.
- **developer** and **tester**: the subagents in `agents/`, started by the Project Manager only.

## Two checkouts on the Mac

- `~/Projects/agent-team` is the live install (main only; the watcher pulls it every minute).
  The team never works there.
- `~/Projects/agent-team-dev` is where the team works on task branches. Nothing there is live
  until the Planner merges the branch into main.

## House rules (everyone)

- Code, identifiers, comments, commits, logs: English. Talk to the CEO in Turkish, short.
  Never use the "–" character in text for the CEO.
- Work on the branch the task names. Never `git push --force`, never rewrite pushed history.
- Never put a session or conversation link in commits or PR descriptions.
- Dashboard: bump `dashboard/package.json` version with every dashboard change.
- Dashboard privacy: loopback only; never read user prompts or tool outputs; anything shown that
  comes from a tool input goes through the secret mask; nothing from transcripts is written to disk.
- Shell scripts run on the bash 3.2 of macOS.
- Before saying something is pushed, check it on the remote (`git ls-remote origin <branch>`).

## Commands

- Dashboard (in `dashboard/`): `npm ci`, then `npm test`, `npm run typecheck`, `npm run build`
- Watcher tests: `test/watch.test.sh`
- Run the dashboard for a look: `dashboard/run.sh --no-open` (http://127.0.0.1:4580/), stop it after
- Ask the CEO on screen (macOS dialog): `~/.claude/agent-team/bin/ask.sh`, title "Agent Team Tester"

## For the tester

- No phone app here. A "device test" means the CEO looks at the dashboard in the browser on the
  Mac: start it with `dashboard/run.sh` (opens a window), then ask with dialogs.
