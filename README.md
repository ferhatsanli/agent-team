# agent-team

My AI development team for Claude Code, shared by all my projects.

| Role | Where | What it does |
| --- | --- | --- |
| CEO | me | ideas and decisions |
| Planner | claude.ai chat | plans, writes tasks into the project's `.ai/tasks/` and pushes them |
| Project Manager | `claude` in the project folder | runs the loop, reports to me (`playbook/MANAGER.md`) |
| developer | `agents/developer.md` | builds the task until it is green |
| tester | `agents/tester.md` | checks, reviews, device tests with macOS dialogs |

## Install (once per Mac)

```bash
git clone git@github.com:ferhatsanli/agent-team.git ~/Projects/agent-team
~/Projects/agent-team/install.sh
```

Updates: the watcher pulls `main` by itself each minute (clean checkout of `main` only); without
the watcher, `git -C ~/Projects/agent-team pull`.

## Use in a project

1. The project's `CLAUDE.md` holds its rules and commands, plus the line
   "Project Manager: follow ~/.claude/agent-team/playbook/MANAGER.md".
2. The project's `.claude/settings.json` allows the build, test, adb, git and
   `~/.claude/agent-team/bin/ask.sh` commands the team needs.
3. Tasks arrive in `.ai/tasks/`; the watcher starts them, or open `claude` in the project and
   say "yeni görev var".

Formats and flow: `playbook/TEAM.md`.

## Working on the team itself

The team improves this repo too, in a second checkout so the live install (main) never changes
under it: `git clone git@github.com:ferhatsanli/agent-team.git ~/Projects/agent-team-dev`, then
add `~/Projects/agent-team-dev` to `~/.claude/agent-team.projects`. Rules: `CLAUDE.md`.

## Watcher (tasks start by themselves)

```bash
~/Projects/agent-team/install.sh --watcher        # once, from a terminal where `claude` works
echo ~/Projects/Android/ComAppAV >> ~/.claude/agent-team.projects
~/.claude/agent-team/bin/watch.sh status          # also: pause, resume
```

Every 60 s launchd runs `bin/AgentTeam` (listed under Login Items as "AgentTeam"), which runs
`bin/watch.sh`: it answers probe requests, then it fetches each listed project (no tokens) and, if a task
with `Status: NEW` sits on its own `Branch:`, starts `claude -p "yeni görev var"` there in the background at low
priority. One task at a time on the Mac; macOS notifications when a task starts, ends, waits for
you or blocks, and when an `IN_PROGRESS` task seems stuck (never resumed by itself). With
`brew install terminal-notifier` a click on a notification opens the log. A project
with uncommitted changes waits. Logs: `~/Library/Logs/agent-team/`. In headless mode only the
commands allowed in the project's `.claude/settings.json` run.
Sign-in for unattended runs (once; a normal login expires for headless use): run
`claude setup-token`, then `security add-generic-password -a "$USER" -s agent-team-claude -w` and
paste the token when asked. The watcher reads it from the login keychain; it is never in a file.
A start that leaves the task `NEW` is reported once and retried only after the task changes.
Remove: `install.sh --remove-watcher`. Tests: `test/watch.test.sh`.

## Probes (command output for the Planner)

The same watcher answers the Planner's requests on the
`probes` branch with the output of a read-only script from `probes/` on `main`, so the CEO does not
copy command output by hand. Details and the list: `probes/README.md`.

Watch the team work (optional, read-only): `dashboard/run.sh`, see `dashboard/README.md`.
