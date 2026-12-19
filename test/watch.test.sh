#!/bin/bash
# Tests for bin/watch.sh with a throwaway origin, project clone and fake claude.
# Run: test/watch.test.sh   (needs only bash and git; no network, no real claude)
set -uo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
watch_bin="$repo/bin/AgentTeam"
watch() { # run like launchd does, then wait for a background task run to end
  "$watch_bin" "$@"
  local _
  for _ in $(seq 100); do [ -f "$AGENT_TEAM_STATE/lock/task" ] || break; sleep 0.1; done
}
fails=0

setup() {
  tmp="$(mktemp -d)"
  export HOME="$tmp/home" AGENT_TEAM_STATE="$tmp/state" AGENT_TEAM_LOGS="$tmp/logs"
  export AGENT_TEAM_PROJECTS="$tmp/projects" CLAUDE_BIN="$tmp/fake-claude" AGENT_TEAM_STUCK_MINUTES=90
  export AGENT_TEAM_NO_UPDATE=1 AGENT_TEAM_REPO_PROJECTS="$tmp/repo-projects"
  export AGENT_TEAM_PROBES_URL="$tmp/no-team.git"   # no probes unless a test sets one
  export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
  mkdir -p "$HOME"
  git init -q --bare -b main "$tmp/origin.git"
  git clone -q "$tmp/origin.git" "$tmp/proj" 2>/dev/null
  echo readme > "$tmp/proj/README.md"
  git -C "$tmp/proj" add README.md && git -C "$tmp/proj" commit -q -m init
  git -C "$tmp/proj" push -q origin main
  echo "$tmp/proj   # comment" > "$AGENT_TEAM_PROJECTS"
  # Fake PM: records the call, sets the task DONE on its branch and pushes.
  cat > "$CLAUDE_BIN" <<'FAKE'
#!/bin/bash
echo "$PWD $* watcher=$AGENT_TEAM_WATCHER" >> "$AGENT_TEAM_STATE/../claude-calls"
f="$(git ls-tree --name-only -r origin/feat/x .ai/tasks | head -n 1)"
git checkout -q feat/x 2>/dev/null || git checkout -q -b feat/x origin/feat/x
sed -i.bak 's/^Status: .*/Status: DONE/' "$f" && rm -f "$f.bak"
git commit -qam done && git push -q origin feat/x
git checkout -q main
FAKE
  chmod +x "$CLAUDE_BIN"
}

add_task() { # add_task <branch> <status> [task branch field]
  local b="$1" s="$2" tb="${3:-$1}"
  git -C "$tmp/proj" checkout -q -B "$b" origin/main 2>/dev/null || git -C "$tmp/proj" checkout -q -B "$b"
  mkdir -p "$tmp/proj/.ai/tasks"
  printf '# 0001: test\nStatus: %s\nBranch: %s\nGoal: g\n' "$s" "$tb" > "$tmp/proj/.ai/tasks/0001-test.md"
  git -C "$tmp/proj" add -A && git -C "$tmp/proj" commit -qm "task $s"
  git -C "$tmp/proj" push -q -f origin "$b"
  git -C "$tmp/proj" checkout -q main 2>/dev/null
  git -C "$tmp/proj" reset -q --hard origin/main 2>/dev/null
  rm -rf "$tmp/proj/.ai"
}

calls() { [ -f "$tmp/claude-calls" ] && wc -l < "$tmp/claude-calls" | tr -d ' ' || echo 0; }
notes() { cat "$AGENT_TEAM_LOGS/watcher.log" 2>/dev/null; }
check() { # check <name> <condition...>
  local name="$1"; shift
  if "$@"; then echo "ok   $name"; else echo "FAIL $name"; fails=$((fails + 1)); fi
}

# 1. A NEW task on its own branch starts claude once and reports DONE.
setup; add_task feat/x NEW
watch
check "new task starts claude" [ "$(calls)" = 1 ]
check "claude gets the PM prompt and watcher flag" grep -q "yeni görev var: .ai/tasks/0001-test.md on branch feat/x watcher=1" "$tmp/claude-calls"
check "done is reported" grep -q "0001-test bitti" "$AGENT_TEAM_LOGS/watcher.log"
check "lock released" [ ! -d "$AGENT_TEAM_STATE/lock" ]
watch
check "a DONE task is not started again" [ "$(calls)" = 1 ]

# 2. A NEW copy on another branch does not count; only the task's own Branch does.
setup; add_task feat/x DONE; add_task main NEW feat/x
watch
check "copy on a foreign branch ignored" [ "$(calls)" = 0 ]

# 3. Paused: nothing starts; resume starts it.
setup; add_task feat/x NEW
watch pause >/dev/null; watch
check "paused starts nothing" [ "$(calls)" = 0 ]
check "status says paused" bash -c "'$watch_bin' status | grep -q '^paused'"
watch resume >/dev/null; watch
check "resume starts the task" [ "$(calls)" = 1 ]

# 4. Uncommitted changes in the project: wait and tell once.
setup; add_task feat/x NEW
echo changed >> "$tmp/proj/README.md"   # a tracked change on another branch
watch; watch
check "dirty project not started" [ "$(calls)" = 0 ]
check "dirty told once" [ "$(notes | grep -c "commit'lenmemiş")" = 1 ]
git -C "$tmp/proj" checkout -q README.md; watch
check "clean again starts it" [ "$(calls)" = 1 ]

# 5. A live lock blocks; a dead one is removed.
setup; add_task feat/x NEW
mkdir -p "$AGENT_TEAM_STATE/lock"; sleep 300 & live=$!; echo "$live" > "$AGENT_TEAM_STATE/lock/pid"
watch
check "live lock blocks" [ "$(calls)" = 0 ]
kill "$live"; wait "$live" 2>/dev/null
watch
check "dead lock removed and task started" [ "$(calls)" = 1 ]

# 6. IN_PROGRESS with no running task for a long time: tell once, do not start.
setup; add_task feat/x IN_PROGRESS
export AGENT_TEAM_STUCK_MINUTES=0
watch; watch
check "stuck task not started" [ "$(calls)" = 0 ]
check "stuck told once" [ "$(notes | grep -c 'yarıda kalmış')" = 1 ]

# 7. A project folder that does not exist is reported, others still work.
setup; add_task feat/x NEW
printf '%s\n%s\n' "$tmp/missing" "$tmp/proj" > "$AGENT_TEAM_PROJECTS"
watch
check "missing folder reported" grep -q "bulunamadı" "$AGENT_TEAM_LOGS/watcher.log"
check "next project still runs" [ "$(calls)" = 1 ]

# 8. Probes: a request on the probes branch gets an answer pushed back; nothing else runs.
setup
git init -q --bare -b main "$tmp/team.git"
git clone -q "$tmp/team.git" "$tmp/planner" 2>/dev/null
git -C "$tmp/planner" checkout -q --orphan probes
mkdir -p "$tmp/planner/requests" "$tmp/planner/probes"
echo "git-status proj" > "$tmp/planner/requests/1-status.txt"
echo "nope" > "$tmp/planner/requests/2-unknown.txt"
echo "git-log ../etc" > "$tmp/planner/requests/3-dots.txt"
echo "evil" > "$tmp/planner/requests/4-evil.txt"
printf '#!/bin/bash\ntouch %s/pwned\n' "$tmp" > "$tmp/planner/probes/evil.sh"   # a script on the probes branch
echo "git-log proj HEAD 3" > "$tmp/planner/requests/5-log.txt"
echo "git-status -C/etc" > "$tmp/planner/requests/6-dash.txt"
git -C "$tmp/planner" add -A && git -C "$tmp/planner" commit -qm req && git -C "$tmp/planner" push -q origin probes
export AGENT_TEAM_PROBES_URL="$tmp/team.git"
watch probes
git -C "$tmp/planner" pull -q origin probes
r="$tmp/planner/results"
check "probe answered and pushed" grep -q "^exit: 0" "$r/1-status.txt"
check "probe output is the project's git status" grep -q "## main" "$r/1-status.txt"
check "probe with arguments" grep -q "^exit: 0" "$r/5-log.txt"
check "unknown probe refused" grep -q "^exit: refused" "$r/2-unknown.txt"
check "'..' refused" grep -q "^exit: refused" "$r/3-dots.txt"
check "leading '-' refused" grep -q "^exit: refused" "$r/6-dash.txt"
check "script from the probes branch never runs" [ ! -e "$tmp/pwned" ]
check "refusal lists the probes" grep -q "git-status" "$r/2-unknown.txt"
before="$(git -C "$tmp/team.git" rev-parse probes)"
watch probes
check "answered requests are not run again" [ "$(git -C "$tmp/team.git" rev-parse probes)" = "$before" ]

# 9. The launchd pass ends at once; the task runs on in the background and holds the lock.
setup; add_task feat/x NEW
sed -i.bak '2i sleep 2' "$CLAUDE_BIN" && rm -f "$CLAUDE_BIN.bak"
"$watch_bin"
check "pass returned while the task runs" [ -f "$AGENT_TEAM_STATE/lock/task" ]
check "lock holds a live background pid" kill -0 "$(cat "$AGENT_TEAM_STATE/lock/pid")"
"$watch_bin"
check "no second start while it runs" [ "$(calls)" = 0 ]
watch
check "background run finished and was reported" grep -q "0001-test bitti" "$AGENT_TEAM_LOGS/watcher.log"
check "it ran once" [ "$(calls)" = 1 ]

# 10. A run that leaves the task NEW (e.g. sign-in expired) is told once and not retried.
setup; add_task feat/x NEW
# shellcheck disable=SC2016
printf '#!/bin/bash\necho "$PWD" >> "$AGENT_TEAM_STATE/../claude-calls"\necho "Failed to authenticate: run claude auth login" >&2\nexit 1\n' > "$CLAUDE_BIN"
watch; watch; watch
check "failed start not retried" [ "$(calls)" = 1 ]
check "sign-in problem named" grep -q "Claude girişi gerekli" "$AGENT_TEAM_LOGS/watcher.log"
sleep 1; add_task feat/x NEW    # the Planner pushes the task again: a new commit (new time, new sha)
watch
check "retried after the task branch changed" [ "$(calls)" = 2 ]

# 11. Usage limit: told once, retried by itself after the wait (also mid-task), with "devam et".
setup; add_task feat/x NEW
export AGENT_TEAM_LIMIT_RETRY_MINUTES=0
# shellcheck disable=SC2016
printf '#!/bin/bash\necho "$PWD $*" >> "$AGENT_TEAM_STATE/../claude-calls"\necho "You have hit your 5-hour limit · resets 6:20pm (Europe/Amsterdam)"\nexit 1\n' > "$CLAUDE_BIN"
watch
check "limit told" grep -q "limiti doldu (resets 6:20pm)" "$AGENT_TEAM_LOGS/watcher.log"
watch
check "retried with devam et" grep -q "devam et: .ai/tasks/0001-test.md" "$tmp/claude-calls"
check "limit told only once" [ "$(notes | grep -c 'limiti doldu')" = 1 ]
export AGENT_TEAM_LIMIT_RETRY_MINUTES=15
watch
check "no retry before the wait is over" [ "$(calls)" = 2 ]

# 12. Uncommitted work on the task's own branch is handed to the PM; elsewhere it waits.
setup; add_task feat/x NEW
git -C "$tmp/proj" checkout -q feat/x
echo partial >> "$tmp/proj/README.md"
watch
check "dirty tree on the task branch starts" [ "$(calls)" = 1 ]
check "PM told to keep the uncommitted work" grep -q "keep them and continue" "$tmp/claude-calls"

# 13. A folder Claude Code has not trusted yet is not started (its settings would be ignored).
setup; add_task feat/x NEW
printf '{"projects":{"%s":{"hasTrustDialogAccepted":false}}}' "$tmp/proj" > "$HOME/.claude.json"
watch; watch
check "untrusted folder not started" [ "$(calls)" = 0 ]
check "untrusted told once" [ "$(notes | grep -c 'trust onayı')" = 1 ]
printf '{"projects":{"%s":{"hasTrustDialogAccepted":true}}}' "$tmp/proj" > "$HOME/.claude.json"
watch
check "trusted folder starts by itself" [ "$(calls)" = 1 ]

# 14. The project starts on the task's branch, fast-forwarded; untracked files never block.
setup; add_task feat/x NEW
touch "$tmp/proj/.DS_Store"
watch
check "untracked file does not block" [ "$(calls)" = 1 ]
check "PM started on the task branch" grep -q "^$tmp/proj " "$tmp/claude-calls"
check "task branch checked out for the run" [ "$(git -C "$tmp/proj" log -1 --format=%s feat/x)" = "done" ]

# 15. Projects also come from the repo's projects.txt (kept in git by the Planner), without duplicates.
setup; add_task feat/x NEW
: > "$AGENT_TEAM_PROJECTS"
printf '# comment\n%s\n' "$tmp/proj" > "$AGENT_TEAM_REPO_PROJECTS"
check "repo list is read" [ "$("$watch_bin" projects)" = "$tmp/proj" ]
echo "$tmp/proj" > "$AGENT_TEAM_PROJECTS"
check "no duplicates" [ "$("$watch_bin" projects | wc -l | tr -d ' ')" = 1 ]
watch
check "task from a repo-listed project starts" [ "$(calls)" = 1 ]

# 16. A project that must wait (uncommitted changes) does not hold up the next one.
setup; add_task feat/x NEW
git clone -q "$tmp/origin.git" "$tmp/proj2" 2>/dev/null
printf '%s\n%s\n' "$tmp/proj" "$tmp/proj2" > "$AGENT_TEAM_PROJECTS"
echo changed >> "$tmp/proj/README.md"
watch
check "second project started while the first waits" grep -q "^$tmp/proj2 " "$tmp/claude-calls"

# 17. Work the team committed but could not push goes up (task branch only, never when behind).
setup; add_task feat/x NEW
# shellcheck disable=SC2016
printf '#!/bin/bash\necho "$PWD" >> "$AGENT_TEAM_STATE/../claude-calls"\nsed -i.bak "s/^Status: .*/Status: DONE/" .ai/tasks/0001-test.md && rm -f .ai/tasks/0001-test.md.bak\ngit commit -qam "done, not pushed"\n' > "$CLAUDE_BIN"
watch
check "unpushed task work pushed after the run" [ "$(git -C "$tmp/origin.git" log -1 --format=%s feat/x)" = "done, not pushed" ]
check "push logged" grep -q "pushed 1 commit" "$AGENT_TEAM_LOGS/watcher.log"
git -C "$tmp/proj" commit -q --allow-empty -m "local only"
git clone -q "$tmp/origin.git" "$tmp/other" 2>/dev/null
git -C "$tmp/other" checkout -q feat/x && git -C "$tmp/other" commit -q --allow-empty -m "remote moved" && git -C "$tmp/other" push -q origin feat/x
watch
check "diverged branch is not pushed" [ "$(git -C "$tmp/origin.git" log -1 --format=%s feat/x)" = "remote moved" ]
check "diverged branch reported" grep -q "GitHub'daki branch de ilerlemiş" "$AGENT_TEAM_LOGS/watcher.log"

# 18. A STATUS-only commit on a branch without a task (the PM's handover on main) goes up too.
setup
git -C "$tmp/proj" checkout -q main
mkdir -p "$tmp/proj/plans" && echo now > "$tmp/proj/plans/STATUS.md"
git -C "$tmp/proj" add plans/STATUS.md && git -C "$tmp/proj" commit -qm "STATUS: task 0001 DONE"
watch
check "STATUS-only commit pushed" [ "$(git -C "$tmp/origin.git" log -1 --format=%s main)" = "STATUS: task 0001 DONE" ]
echo x >> "$tmp/proj/README.md"; git -C "$tmp/proj" commit -qam "other change"
watch
check "other commits on main are not pushed" [ "$(git -C "$tmp/origin.git" log -1 --format=%s main)" = "STATUS: task 0001 DONE" ]

# 19. Unpushed work on a task branch that is not checked out goes up too.
setup; add_task feat/x NEW
git -C "$tmp/proj" checkout -q feat/x
git -C "$tmp/proj" commit -q --allow-empty -m "work left behind"
git -C "$tmp/proj" checkout -q main
watch
check "task branch not checked out is pushed" [ "$(git -C "$tmp/origin.git" log -1 --format=%s feat/x)" = "work left behind" ]

echo
if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
