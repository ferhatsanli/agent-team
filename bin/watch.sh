#!/bin/bash
# Starts the Project Manager by itself when the Planner pushes a new task.
# launchd runs this every 60 s (install.sh --watcher). One pass:
#   - answer the Planner's probe requests
#   - git fetch every project listed in the projects file
#   - find a task whose Status is NEW on its own Branch
#   - start `claude -p "yeni görev var"` in that project, one task at a time
#
#   watch.sh            one pass: probes, then tasks (what launchd runs, via bin/AgentTeam)
#   watch.sh pause      no new tasks start until resume (a running task finishes)
#   watch.sh resume
#   watch.sh status     paused or not, the running task, the projects
#   watch.sh probes     only answer the Planner's probe requests (probes/README.md)
#   watch.sh projects | tasks   print the watched folders / their tasks
#
# Files (all outside the repos):
#   ~/.claude/agent-team.projects    one project folder per line, # for comments
#   <repo>/projects.txt              the same, kept in git by the Planner
#   ~/.claude/agent-team-state/      paused flag, lock, notes about what was already reported
#   ~/Library/Logs/agent-team/       watcher.log and one log per task run
# Written for the bash 3.2 that ships with macOS.

set -uo pipefail

state="${AGENT_TEAM_STATE:-$HOME/.claude/agent-team-state}"
projects_file="${AGENT_TEAM_PROJECTS:-$HOME/.claude/agent-team.projects}"
logs="${AGENT_TEAM_LOGS:-$HOME/Library/Logs/agent-team}"
claude_bin="${CLAUDE_BIN:-claude}"
stuck_minutes="${AGENT_TEAM_STUCK_MINUTES:-90}"
limit_retry_minutes="${AGENT_TEAM_LIMIT_RETRY_MINUTES:-15}"
lock="$state/lock"
repo="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$state/reported" "$logs"

# Unattended runs sign in with a long-lived token (claude setup-token) kept in the login keychain,
# never in a file: security add-generic-password -a "$USER" -s agent-team-claude -w
if [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}" ] && command -v security >/dev/null 2>&1; then
  if CLAUDE_CODE_OAUTH_TOKEN="$(security find-generic-password -s agent-team-claude -w 2>/dev/null)"; then
    export CLAUDE_CODE_OAUTH_TOKEN
  else
    unset CLAUDE_CODE_OAUTH_TOKEN
  fi
fi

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

projects() { # project folders from the CEO's file and from this repo's projects.txt (~ expanded)
  local line
  cat "$projects_file" "${AGENT_TEAM_REPO_PROJECTS:-$repo/projects.txt}" 2>/dev/null |
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%%#*}"
    line="$(echo "$line" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
    [ -z "$line" ] && continue
    case "$line" in "~"*) line="$HOME${line#\~}" ;; esac
    echo "$line"
  done | awk '!seen[$0]++'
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

# trusted <project>: Claude Code ignores a project's .claude/settings.json (its allowed commands)
# until the folder is trusted once in an interactive session. Unknown means trusted.
trusted() {
  [ -f "$HOME/.claude.json" ] && command -v python3 >/dev/null 2>&1 || return 0
  python3 -I -c 'import json, os, sys
try:
    d = json.load(open(os.path.expanduser("~/.claude.json")))
except Exception:
    sys.exit(0)
sys.exit(0 if d.get("projects", {}).get(sys.argv[1], {}).get("hasTrustDialogAccepted") else 1)' "$1"
}

run_task() { # run_task <project> <task file> <branch> [resume]; 1 = this project must wait
  local p="$1" f="$2" branch="$3" mode="${4:-}" name task run_log sha prompt current
  name="$(basename "$p")"
  task="$(basename "$f" .md)"
  current="$(git -C "$p" rev-parse --abbrev-ref HEAD 2>/dev/null)"
  prompt="yeni görev var: $f on branch $branch"
  [ "$mode" = resume ] && prompt="devam et: $f on branch $branch (the last run stopped at the Claude usage limit)"
  if ! trusted "$p"; then
    notify_once "untrusted-$name" "Agent team: $name" \
      "$task bekliyor: bu klasörde bir kere claude açıp trust onayı ver, sonra kendisi başlar."
    return 1   # not started: the next project may go
  fi
  rm -f "$state/reported/untrusted-$name"
  if [ -n "$(git -C "$p" status --porcelain --untracked-files=no 2>/dev/null)" ]; then
    # Uncommitted changes on the task's own branch are the work of an earlier stopped run of
    # this task: hand them to the PM. On any other branch they are someone else's: wait.
    if [ "$current" != "$branch" ]; then
      notify_once "dirty-$name-$task" "Agent team: $name" \
        "$task bekliyor: projede commit'lenmemiş değişiklik var, temizleyince başlar."
      return 1
    fi
    prompt="$prompt. Uncommitted changes in the tree are from an earlier stopped run of this task: keep them and continue from them."
  fi
  rm -f "$state/reported/dirty-$name-$task"
  # Start on the task's branch, up to date: Claude Code reads .claude/settings.json (the allowed
  # commands) from the checked-out tree once, at start. Only a clean tree, only fast-forward.
  if [ -z "$(git -C "$p" status --porcelain --untracked-files=no 2>/dev/null)" ]; then
    if [ "$current" != "$branch" ]; then
      git -C "$p" checkout -q "$branch" 2>>"$logs/watcher.log" || log "could not switch $name to $branch"
    fi
    if [ "$(git -C "$p" rev-parse --abbrev-ref HEAD 2>/dev/null)" = "$branch" ]; then
      git -C "$p" merge -q --ff-only "origin/$branch" 2>>"$logs/watcher.log" || log "$name $branch: not a fast-forward, left as is"
    fi
  fi

  mkdir "$lock" 2>/dev/null || return 0   # someone else just took it
  printf '%s\n%s\n' "$p" "$task" > "$lock/task"
  echo "$$" > "$lock/pid"                  # until the background run writes its own pid

  sha="$(git -C "$p" rev-parse "origin/$branch")"
  run_log="$logs/$name-$task-$(date '+%Y%m%d-%H%M%S').log"
  log "start: $name $task ($branch), log $run_log"
  notify "Agent team: $name" "$task başladı."
  # The run goes to the background so this pass (and the probes) end quickly; the lock holds the
  # background pid until the run ends. launchd keeps it alive (AbandonProcessGroup).
  (
    trap 'rm -rf "$lock"' EXIT
    # caffeinate -i: the Mac does not idle-sleep while the team works (the screen may still sleep)
    keep_awake=""; command -v caffeinate >/dev/null 2>&1 && keep_awake="caffeinate -i"
    # shellcheck disable=SC2086
    (cd "$p" && AGENT_TEAM_WATCHER=1 $keep_awake nice -n 10 "$claude_bin" -p "$prompt") >> "$run_log" 2>&1
    log "claude exited $? for $name $task"
    push_task_work "$p"
    git -C "$p" fetch --quiet origin "$branch" 2>/dev/null
    result="$(git -C "$p" show "origin/$branch:$f" 2>/dev/null | field Status | awk '{print $1}')"
    if grep -q "hit your .*limit" "$run_log"; then
      # Usage limit: the watcher retries by itself every $limit_retry_minutes min (NEW or IN_PROGRESS)
      [ -e "$state/reported/limit-$name-$task" ] ||
        notify "Agent team: $name" "$task: Claude kullanım limiti doldu ($(grep -o 'resets [^(]*' "$run_log" | head -n 1 | sed 's/[[:space:]]*$//')). Limit açılınca kendisi devam eder."
      date +%s > "$state/reported/limit-$name-$task"
      exit 0
    fi
    rm -f "$state/reported/limit-$name-$task"
    case "$result" in
      DONE) notify "Agent team: $name" "$task bitti. Planner'a \"kontrol et\" diyebilirsin." ;;
      WAITING_CEO) notify "Agent team: $name" "$task seni bekliyor: hazır olunca projede claude açıp \"devam et\" de." ;;
      BLOCKED) notify "Agent team: $name" "$task takıldı (BLOCKED). Planner'a \"kontrol et\" de." ;;
      NEW)
        touch "$state/reported/failed-$name-$task-$sha"
        if grep -q "Failed to authenticate\|claude auth login\|setup-token" "$run_log"; then
          notify "Agent team: $name" "$task başlamadı: Claude girişi gerekli (claude setup-token, README). Yeniden denemez."
        else
          notify "Agent team: $name" "$task başlamadı, yeniden denemez. Log: $run_log"
        fi ;;
      *) notify "Agent team: $name" "$task durdu (Status: ${result:-?}). Log: $run_log" ;;
    esac
  ) </dev/null >/dev/null 2>&1 &
  echo "$!" > "$lock/pid"
}

# --- probes: run the read-only scripts in $repo/probes (main only) that the Planner asks for
probe_arg_ok() { # letters, digits . _ - /, no "..", no leading "-"
  case "$1" in ''|-*|*..*) return 1 ;; esac
  case "$1" in *[!A-Za-z0-9._/-]*) return 1 ;; esac
  return 0
}

probe_names() {
  local f
  for f in "$repo"/probes/*.sh; do
    f="$(basename "$f" .sh)"; [ "$f" = lib ] || printf '%s ' "$f"
  done
}

answer_probes() {
  local work="$state/probes-repo" url req id res line name ok arg out done_ids=""
  url="${AGENT_TEAM_PROBES_URL:-$(git -C "$repo" remote get-url origin 2>/dev/null)}"
  [ -n "$url" ] || return 0
  if [ ! -d "$work/.git" ]; then
    git clone -q --single-branch -b probes "$url" "$work" 2>>"$logs/watcher.log" ||
      { log "probes: no probes branch yet"; rm -rf "$work"; return 0; }
  fi
  git -C "$work" pull -q --rebase origin probes 2>>"$logs/watcher.log" || { log "probes: pull failed"; return 0; }
  mkdir -p "$work/results"
  for req in "$work"/requests/*.txt; do
    [ -e "$req" ] || continue
    id="$(basename "$req" .txt)"
    res="$work/results/$id.txt"
    [ -e "$res" ] && continue
    line="$(head -n 1 "$req" | tr -d '\r')"
    set -f   # split into words below; no globbing, nothing is evaluated
    # shellcheck disable=SC2086
    set -- $line
    set +f
    name="${1:-}"; [ $# -gt 0 ] && shift
    ok=1
    case "$name" in ''|*[!a-z0-9-]*|lib) ok=0 ;; esac
    [ "$ok" = 1 ] && [ ! -f "$repo/probes/$name.sh" ] && ok=0
    [ $# -le 4 ] || ok=0
    for arg in "$@"; do probe_arg_ok "$arg" || ok=0; done
    {
      echo "probe: $line"
      echo "time: $(date '+%Y-%m-%d %H:%M:%S %Z')"
      if [ "$ok" = 1 ]; then
        out="$(bash "$repo/probes/$name.sh" "$@" 2>&1)"; echo "exit: $?"; echo "---"
        printf '%s\n' "$out" | head -n 400 | cut -c1-300
      else
        echo "exit: refused"; echo "---"
        echo "unknown probe or bad arguments. Probes: $(probe_names)"
      fi
    } > "$res"
    done_ids="$done_ids $id"
    log "probe answered: $id ($name)"
  done
  [ -n "$done_ids" ] || return 0
  git -C "$work" add results
  git -C "$work" commit -q -m "probe results:$done_ids" || return 0
  for _ in 1 2; do
    git -C "$work" push -q origin probes 2>>"$logs/watcher.log" && return 0
    git -C "$work" pull -q --rebase origin probes 2>>"$logs/watcher.log"
  done
  log "probes: push failed"
}

# push_task_work <project>: commits the team made but could not push (no push permission in a
# headless run, network trouble) go up here, fast-forward only, never forced:
#   - every local task branch (a task file on it names the branch itself)
#   - the checked-out branch when its unpushed commits only change plans/STATUS.md
# A branch that is ahead and behind (diverged) is reported, not pushed.
push_branch() { # push_branch <project> <branch>
  local p="$1" b="$2" ahead behind name
  name="$(basename "$p")"
  git -C "$p" rev-parse --verify -q "origin/$b" >/dev/null || return 0
  ahead="$(git -C "$p" rev-list --count "origin/$b..$b" 2>/dev/null)" || return 0
  behind="$(git -C "$p" rev-list --count "$b..origin/$b" 2>/dev/null)" || return 0
  [ "$ahead" -gt 0 ] || return 0
  if [ "$behind" -gt 0 ]; then
    notify_once "diverged-$name-$(echo "$b" | tr / _)-$(git -C "$p" rev-parse --short "$b")" "Agent team: $name" \
      "$b: Mac'te push'lanmamış $ahead commit var ama GitHub'daki branch de ilerlemiş. Planner'a \"kontrol et\" de."
    return 0
  fi
  if git -C "$p" push -q origin "$b" 2>>"$logs/watcher.log"; then
    log "pushed $ahead commit(s) the team left on $name $b"
  else
    log "push failed: $name $b"
  fi
}

push_task_work() {
  local p="$1" b f cur
  git -C "$p" for-each-ref --format='%(refname:short)' refs/heads | while IFS= read -r b; do
    for f in $(git -C "$p" ls-tree --name-only "$b" .ai/tasks/ 2>/dev/null | grep '\.md$'); do
      if [ "$(git -C "$p" show "$b:$f" 2>/dev/null | field Branch)" = "$b" ]; then
        push_branch "$p" "$b"; break
      fi
    done
  done
  cur="$(git -C "$p" rev-parse --abbrev-ref HEAD 2>/dev/null)" || return 0
  git -C "$p" rev-parse --verify -q "origin/$cur" >/dev/null || return 0
  [ "$(git -C "$p" diff --name-only "origin/$cur..$cur" 2>/dev/null)" = "plans/STATUS.md" ] &&
    push_branch "$p" "$cur"
  return 0
}

one_pass() {
  [ -e "$state/paused" ] && return 0
  if [ -d "$lock" ] && ! lock_alive; then
    log "stale lock removed: $(tr '\n' ' ' 2>/dev/null < "$lock/task")"
    rm -rf "$lock"
  fi
  lock_alive && return 0

  local p f branch status mode limit pick found=""
  while IFS= read -r p; do
    if [ ! -d "$p/.git" ]; then
      notify_once "missing-$(echo "$p" | tr '/' '_')" "Agent team" "Proje klasörü bulunamadı: $p"
      continue
    fi
    git -C "$p" fetch --quiet --prune origin 2>>"$logs/watcher.log" || { log "fetch failed: $p"; continue; }
    lock_alive || push_task_work "$p"   # never while a run may still be committing
    pick=""
    while read -r f branch status; do
      case "$status" in
        NEW|IN_PROGRESS)
          limit="$state/reported/limit-$(basename "$p")-$(basename "$f" .md)"
          if [ -e "$limit" ]; then   # stopped at the usage limit: retry when the wait is over
            [ $(( $(date +%s) - $(cat "$limit") )) -ge $(( limit_retry_minutes * 60 )) ] &&
              [ -z "$pick" ] && pick="$p|$f|$branch|resume"
            continue
          fi
          if [ "$status" = IN_PROGRESS ]; then check_stuck "$p" "$f" "$branch"; continue; fi
          # a start that left the task NEW is not retried until the task's branch changes
          [ -e "$state/reported/failed-$(basename "$p")-$(basename "$f" .md)-$(git -C "$p" rev-parse "origin/$branch")" ] && continue
          [ -z "$pick" ] && pick="$p|$f|$branch" ;;
      esac
    done <<EOF
$(tasks "$p")
EOF
    # one candidate per project, projects in list order, oldest task first
    [ -n "$pick" ] && found="$found$pick
"
  done <<EOF
$(projects)
EOF

  # Start the first candidate that can start; a project that must wait (dirty, untrusted)
  # does not hold up the others.
  while IFS='|' read -r p f branch mode; do
    [ -n "$p" ] || continue
    run_task "$p" "$f" "$branch" "$mode" && break
  done <<EOF
$found
EOF
}

case "${1:-}" in
  "")
    # keep the team up to date with main (only a clean checkout of main, fast-forward only)
    if [ "$(git -C "$repo" rev-parse --abbrev-ref HEAD 2>/dev/null)" = main ] &&
       [ -z "$(git -C "$repo" status --porcelain --untracked-files=no 2>/dev/null)" ] && [ -z "${AGENT_TEAM_NO_UPDATE:-}" ]; then
      before="$(git -C "$repo" rev-parse HEAD)"
      git -C "$repo" pull -q --ff-only origin main 2>>"$logs/watcher.log"
      if [ "$(git -C "$repo" rev-parse HEAD)" != "$before" ]; then
        log "agent-team updated to $(git -C "$repo" rev-parse --short HEAD)"
        bash "$repo/install.sh" >/dev/null 2>>"$logs/watcher.log"   # links only (agents, skills)
        exec "$0"
      fi
    fi
    answer_probes; one_pass ;;
  probes) answer_probes ;;
  projects) projects ;;
  tasks) projects | while IFS= read -r p; do [ -d "$p/.git" ] && tasks "$p" | sed "s|^|$(basename "$p") |"; done ;;
  pause) touch "$state/paused"; log "paused"; echo "Paused. A running task finishes; no new task starts." ;;
  resume) rm -f "$state/paused"; log "resumed"; echo "Resumed." ;;
  status)
    if [ -e "$state/paused" ]; then echo "paused"; else echo "active"; fi
    if lock_alive; then echo "running: $(tr '\n' ' ' < "$lock/task")"; else echo "running: none"; fi
    echo "projects ($projects_file):"
    projects | sed 's/^/  /'
    ;;
  *) echo "usage: watch.sh [pause | resume | status | probes | projects | tasks]" >&2; exit 2 ;;
esac
