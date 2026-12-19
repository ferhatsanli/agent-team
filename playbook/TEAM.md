# How the team works

```
CEO (user) <-> Planner (claude.ai chat)      decide, then the Planner pushes a task
CEO  -> Project Manager (claude in project)   "yeni görev var" (or the watcher starts it)
PM   -> developer -> PM -> tester -> PM       loop until the task's goal is met
tester -> CEO                                 macOS dialog, only for checks on real devices
PM   -> CEO                                   short Turkish summary at the end
```

After every task the Project Manager updates `plans/STATUS.md` on the project's main branch
(`MANAGER.md`, "Close"), and after every decision or check the Planner does too: it is the handover that lets any session, in any
app, continue where the last one stopped (skill: `skills/agent-team-planner`).

The Planner needs command output from the Mac? It asks a probe (`probes/README.md`) instead of
asking the CEO to copy it.

Subagents cannot talk to each other directly: every handoff goes through the Project Manager (PM).
The PM passes only what the next role needs (file paths, not the whole story).

## In each project

- `CLAUDE.md`: what the project is, house rules, build/test/check commands, and one line:
  "Project Manager: follow ~/.claude/agent-team/playbook/MANAGER.md".
- `.ai/tasks/NNNN-slug.md`: one task each, written by the Planner. The PM changes only `Status:`.
- `.ai/reports/NNNN-<role>-<round>.md`: one report per subagent run.
- `plans/pending/`: longer plans the tasks point to (optional).

## Task file (written by the Planner)

```
# NNNN: <title>
Status: NEW | IN_PROGRESS | WAITING_CEO | DONE | BLOCKED
Short: <3 to 5 words, for the dashboard tasks board>
Branch: <branch>
Plan: <plan file and step ids, or none>
Goal: <one sentence, measurable>
Done when:
- <checkable bullet>
Device test: none | <what the CEO checks on which device>
Out of scope: <what not to do>
Notes: <anything else, including what to do on a known failure>
```

## Report file (developer or tester, under ~40 lines)

```
# NNNN <role> round <n>
Result: PASS | FAIL | BLOCKED
Commit: <sha on the remote, or none>
Did: <3-6 bullets>
Checks: <command> -> <result>, one per line
Problems: <only on FAIL/BLOCKED: what, where, the exact error line>
Next: <what the other role or the PM must do>
```
