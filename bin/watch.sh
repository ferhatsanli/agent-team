#!/bin/bash
# Starts the Project Manager by itself when the Planner pushes a new task.
# launchd runs this every 120 s (install.sh --watcher). One pass:
#   - git fetch every project listed in the projects file
#   - find a task whose Status is NEW on its own Branch
#   - start `claude -p "yeni görev var"` in that project, one task at a time
#
#   watch.sh            one pass (what launchd runs)
#   watch.sh pause      no new tasks start until resume (a running task finishes)
#   watch.sh resume
#   watch.sh status     paused or not, the running task, the projects
#
# Files (all outside the repos):
#   ~/.claude/agent-team.projects    one project folder per line, # for comments
#   ~/.claude/agent-team-state/      paused flag, lock, notes about what was already reported
#   ~/Library/Logs/agent-team/       watcher.log and one log per task run
# Written for the bash 3.2 that ships with macOS.

set -uo pipefail

state="${AGENT_TEAM_STATE:-$HOME/.claude/agent-team-state}"
projects_file="${AGENT_TEAM_PROJECTS:-$HOME/.claude/agent-team.projects}"
logs="${AGENT_TEAM_LOGS:-$HOME/Library/Logs/agent-team}"
claude_bin="${CLAUDE_BIN:-claude}"
stuck_minutes="${AGENT_TEAM_STUCK_MINUTES:-90}"
lock="$state/lock"

mkdir -p "$state/reported" "$logs"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$logs/watcher.log"; }

# notify <title> <message>: macOS notification. With terminal-notifier (brew) a click opens
# watcher.log; plain osascript notifications open Script Editor when clicked, so it is only
# the fallback. Text goes in as arguments, never into a script.
notify() {
  log "notify: $1: $2"
  if command -v terminal-notifier >/dev/null 2>&1; then
    terminal-notifier -title "$1" -message "$2" -group "agent-team-$RANDOM" \
      -execute "open -a Console '$logs/watcher.log'" >/dev/null 2>&1 && return 0
  fi
  command -v osascript >/dev/null 2>&1 || return 0
  osascript - "$1" "$2" <<'APPLESCRIPT' >/dev/null 2>&1
on run argv
  display notification (item 2 of argv) with title (item 1 of argv)
end run
APPLESCRIPT
}

# notify_once <key> <title> <message>: same message only once (key is a file name).
notify_once() {
  [ -e "$state/reported/$1" ] && return 0
  touch "$state/reported/$1"
  notify "$2" "$3"
}

lock_alive() { # true if a task holds the lock and its process still runs
  [ -d "$lock" ] || return 1
  local pid
  pid="$(cat "$lock/pid" 2>/dev/null)"
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

projects() { # project folders, ~ expanded, comments and blank lines skipped
  [ -f "$projects_file" ] || return 0
  local line
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%%#*}"
    line="$(echo "$line" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
    [ -z "$line" ] && continue
    case "$line" in "~"*) line="$HOME${line#\~}" ;; esac
    echo "$line"
  done < "$projects_file"
}

field() { # field <name>: first "<name>: value" line of the task on stdin
  sed -n "s/^$1:[[:space:]]*//p" | head -n 1 | sed 's/[[:space:]]*$//'
}

# tasks <project>: one line per task, read from the task's own Branch on origin:
#   <task file> <branch> <status>
tasks() {
  local p="$1" ref f content branch status
  git -C "$p" for-each-ref --format='%(refname:short)' refs/remotes/origin |
    grep -v '^origin/HEAD$' | grep -v '^origin$' |
  while IFS= read -r ref; do
    git -C "$p" ls-tree --name-only "$ref" .ai/tasks/ 2>/dev/null | grep '\.md$' |
    while IFS= read -r f; do
      content="$(git -C "$p" show "$ref:$f" 2>/dev/null)" || continue
      branch="$(echo "$content" | field Branch)"
      status="$(echo "$content" | field Status | awk '{print $1}')"
      [ "origin/$branch" = "$ref" ] || continue   # only the copy on the task's own branch counts
      echo "$f $branch $status"
    done
  done | sort -u
}

# check_stuck <project> <task file> <branch>: IN_PROGRESS with no running task for a long time.
check_stuck() {
  local p="$1" f="$2" branch="$3" last now key
  lock_alive && return 0
  last="$(git -C "$p" log -1 --format=%ct "origin/$branch" 2>/dev/null)" || return 0
  now="$(date +%s)"
  [ $(( (now - last) / 60 )) -ge "$stuck_minutes" ] || return 0
  key="stuck-$(basename "$p")-$(basename "$f" .md)-$last"
  notify_once "$key" "Agent team: $(basename "$p")" \
    "$(basename "$f" .md) yarıda kalmış olabilir. Devam için projede claude açıp \"devam et\" de."
}

run_task() { # run_task <project> <task file> <branch>
  local p="$1" f="$2" branch="$3" name task run_log result
  name="$(basename "$p")"
  task="$(basename "$f" .md)"
  if [ -n "$(git -C "$p" status --porcelain 2>/dev/null)" ]; then
    notify_once "dirty-$name-$task" "Agent team: $name" \
      "$task bekliyor: projede commit'lenmemiş değişiklik var, temizleyince başlar."
    return 0
  fi
  rm -f "$state/reported/dirty-$name-$task"

  mkdir "$lock" 2>/dev/null || return 0   # someone else just took it
  echo "$$" > "$lock/pid"
  printf '%s\n%s\n' "$p" "$task" > "$lock/task"
  trap 'rm -rf "$lock"' EXIT

  run_log="$logs/$name-$task-$(date '+%Y%m%d-%H%M%S').log"
  log "start: $name $task ($branch), log $run_log"
  notify "Agent team: $name" "$task başladı."
  (cd "$p" && AGENT_TEAM_WATCHER=1 nice -n 10 "$claude_bin" -p "yeni görev var") >> "$run_log" 2>&1
  log "claude exited $? for $name $task"

  git -C "$p" fetch --quiet origin "$branch" 2>/dev/null
  result="$(git -C "$p" show "origin/$branch:$f" 2>/dev/null | field Status | awk '{print $1}')"
  case "$result" in
    DONE) notify "Agent team: $name" "$task bitti. Planner'a \"kontrol et\" diyebilirsin." ;;
    WAITING_CEO) notify "Agent team: $name" "$task seni bekliyor: hazır olunca projede claude açıp \"devam et\" de." ;;
    BLOCKED) notify "Agent team: $name" "$task takıldı (BLOCKED). Planner'a \"kontrol et\" de." ;;
    *) notify "Agent team: $name" "$task durdu (Status: ${result:-?}). Log: $run_log" ;;
  esac
  rm -rf "$lock"
  trap - EXIT
}

one_pass() {
  [ -e "$state/paused" ] && return 0
  if [ -d "$lock" ] && ! lock_alive; then
    log "stale lock removed: $(tr '\n' ' ' 2>/dev/null < "$lock/task")"
    rm -rf "$lock"
  fi
  lock_alive && return 0

  local p f branch status found=""
  while IFS= read -r p; do
    if [ ! -d "$p/.git" ]; then
      notify_once "missing-$(echo "$p" | tr '/' '_')" "Agent team" "Proje klasörü bulunamadı: $p"
      continue
    fi
    git -C "$p" fetch --quiet --prune origin 2>>"$logs/watcher.log" || { log "fetch failed: $p"; continue; }
    while read -r f branch status; do
      case "$status" in
        NEW) [ -z "$found" ] && found="$p|$f|$branch" ;;
        IN_PROGRESS) check_stuck "$p" "$f" "$branch" ;;
      esac
    done <<EOF
$(tasks "$p")
EOF
    [ -n "$found" ] && break   # projects in list order, oldest task first
  done <<EOF
$(projects)
EOF

  [ -n "$found" ] || return 0
  IFS='|' read -r p f branch <<EOF
$found
EOF
  run_task "$p" "$f" "$branch"
}

case "${1:-}" in
  "") one_pass ;;
  pause) touch "$state/paused"; log "paused"; echo "Paused. A running task finishes; no new task starts." ;;
  resume) rm -f "$state/paused"; log "resumed"; echo "Resumed." ;;
  status)
    if [ -e "$state/paused" ]; then echo "paused"; else echo "active"; fi
    if lock_alive; then echo "running: $(tr '\n' ' ' < "$lock/task")"; else echo "running: none"; fi
    echo "projects ($projects_file):"
    projects | sed 's/^/  /'
    ;;
  *) echo "usage: watch.sh [pause | resume | status]" >&2; exit 2 ;;
esac
