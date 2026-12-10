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

Updates: `git -C ~/Projects/agent-team pull`. Nothing else to run.

## Use in a project

1. The project's `CLAUDE.md` holds its rules and commands, plus the line
   "Project Manager: follow ~/.claude/agent-team/playbook/MANAGER.md".
2. The project's `.claude/settings.json` allows the build, test, adb, git and
   `~/.claude/agent-team/bin/ask.sh` commands the team needs.
3. Tasks arrive in `.ai/tasks/`; open `claude` in the project and say "yeni görev var".

Formats and flow: `playbook/TEAM.md`.

Watch the team work (optional, read-only): `dashboard/run.sh`, see `dashboard/README.md`.
