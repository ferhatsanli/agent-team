# Probes: command output for the Planner, without the CEO typing

The Planner (a claude.ai chat) cannot run commands on the Mac. Instead it asks for one of the
read-only probes in this folder, and the watcher runs it and pushes the output back.

- Only the scripts in this folder **on `main`** can run. A request names a probe and its
  arguments; nothing in a request is ever run as a command. A new probe is a commit to `main`.
- Probes only read. `git fetch` is the only thing they change (remote-tracking refs).
- Arguments: letters, digits, `.`, `_`, `-`, `/`; no `..`, no leading `-`. Max 4.
- Output: at most 400 lines, on the `probes` branch only (never on `main`).

## Ask (Planner)

On branch `probes`, push `requests/<id>.txt` with one line: `<probe> <args...>`.
`<id>` is `YYYYMMDD-HHMMSS-<word>`. Within about a minute the watcher pushes
`results/<id>.txt` (header: probe, time, exit code; then the output). Fetch and read it.

## Probes

| Probe | Shows |
| --- | --- |
| `git-status <project>` | branch, ahead/behind, changed and untracked files, last commits |
| `git-log <project> [ref] [n]` | commits, newest first |
| `git-ls <project> <ref> [path]` | names in a folder of a branch |
| `git-diff-stat <project> [ref]` | changes against a ref, untracked files |
| `tasks` | every task of every watched project with its status |
| `watcher-log [n]` | watcher state and the end of its log |
| `task-log <project> [task] [n]` | the end of the newest claude run log of a task |
| `adb-devices` | connected Android devices |
| `env-info` | macOS and tool versions |
| `find-repos [depth]` | git checkouts under ~/Projects: branch, ahead/behind, changed files, origin |

`<project>` is the folder name of a watched project (`ComAppAV`), or `agent-team`.
