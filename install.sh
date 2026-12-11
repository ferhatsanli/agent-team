#!/bin/bash
# Makes this agent team available in every project on this Mac:
#   ~/.claude/agent-team        -> this repo
#   ~/.claude/agents/<name>.md  -> agents/<name>.md
#   ~/.claude/skills/<name>     -> skills/<name> (e.g. agent-team-planner)
# Safe to run again (after a git pull nothing needs re-running; the links follow the repo).
# Never deletes anything: an existing real file is moved aside to <name>.md.bak-<date>.
#
#   install.sh                  links only
#   install.sh --watcher        links, plus the launchd watcher (bin/AgentTeam every 60 s: probes, tasks)
#   install.sh --remove-watcher stops and removes the watcher (links stay)
set -euo pipefail

repo="$(cd "$(dirname "$0")" && pwd)"
agents_dir="$HOME/.claude/agents"
label="agent-team.watcher"
plist="$HOME/Library/LaunchAgents/$label.plist"
probes_label="agent-team.probes"   # old, removed by --watcher
probes_plist="$HOME/Library/LaunchAgents/$probes_label.plist"
logs="$HOME/Library/Logs/agent-team"
projects_file="$HOME/.claude/agent-team.projects"

link() { # link <target> <link path>
  if [ -L "$2" ]; then
    rm "$2"  # only an old symlink, never a real file
  elif [ -e "$2" ]; then
    mv "$2" "$2.bak-$(date +%Y%m%d%H%M%S)"
    echo "moved aside: $2"
  fi
  ln -s "$1" "$2"
  echo "linked: $2"
}

xml() { # escape text for the plist
  printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
}

remove_watcher() {
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
  launchctl bootout "gui/$(id -u)/$probes_label" 2>/dev/null || true
  rm -f "$plist" "$probes_plist"
  echo "watcher removed"
}

write_plist() { # write_plist <label> <file> <seconds>
  cat > "$2" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$1</string>
  <key>ProgramArguments</key>
  <array><string>$(xml "$repo/bin/AgentTeam")</string></array>
  <key>StartInterval</key><integer>$3</integer>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>LowPriorityIO</key><true/>
  <key>Nice</key><integer>10</integer>
  <key>AbandonProcessGroup</key><true/>
  <key>StandardOutPath</key><string>$(xml "$logs/launchd-$1.log")</string>
  <key>StandardErrorPath</key><string>$(xml "$logs/launchd-$1.log")</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>CLAUDE_BIN</key><string>$(xml "$claude_bin")</string>
$env_entries  </dict>
</dict>
</plist>
PLIST
  launchctl bootout "gui/$(id -u)/$1" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$2"
}

install_watcher() {
  local claude_bin env_entries="" name value
  claude_bin="$(command -v claude || true)"
  if [ -z "$claude_bin" ]; then
    echo "claude not found in PATH; open a terminal where 'claude' works and run this again" >&2
    exit 1
  fi
  mkdir -p "$HOME/Library/LaunchAgents" "$logs"
  if [ ! -f "$projects_file" ]; then
    printf '%s\n' "# One project folder per line. The watcher starts new tasks in these, in this order." > "$projects_file"
    echo "created: $projects_file (add your project folders)"
  fi
  # launchd starts with an almost empty environment: keep what builds and claude need.
  for name in PATH JAVA_HOME ANDROID_HOME ANDROID_SDK_ROOT LANG; do
    value="${!name:-}"
    [ -n "$value" ] && env_entries="$env_entries    <key>$name</key><string>$(xml "$value")</string>
"
  done
  # older installs had a second job for the probes
  launchctl bootout "gui/$(id -u)/$probes_label" 2>/dev/null || true
  rm -f "$probes_plist"
  write_plist "$label" "$plist" 60
  echo "watcher installed: every 60 s (probes, then tasks), logs in $logs"
  command -v terminal-notifier >/dev/null 2>&1 ||
    echo "tip: brew install terminal-notifier (a click on a notification then opens the log)"
}

if [ "${1:-}" = "--remove-watcher" ]; then
  remove_watcher
  exit 0
fi

mkdir -p "$HOME/.claude"
link "$repo" "$HOME/.claude/agent-team"
mkdir -p "$agents_dir"
for agent in "$repo"/agents/*.md; do
  link "$agent" "$agents_dir/$(basename "$agent")"
done
mkdir -p "$HOME/.claude/skills"
for skill in "$repo"/skills/*/; do
  [ -f "$skill/SKILL.md" ] && link "${skill%/}" "$HOME/.claude/skills/$(basename "$skill")"
done
chmod +x "$repo/bin/ask.sh" "$repo/bin/watch.sh" "$repo/bin/AgentTeam"

if [ "${1:-}" = "--watcher" ]; then
  install_watcher
fi

echo "Done. Test a dialog: ~/.claude/agent-team/bin/ask.sh --info \"Agent team ready\""
