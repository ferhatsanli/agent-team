#!/bin/bash
# Shows a standard macOS dialog to the CEO and prints the answer on stdout.
#
#   ask.sh "Question?"                      -> Evet | Hayır
#   ask.sh --buttons "Geçti,Kaldı" "Q?"     -> the button pressed
#   ask.sh --input "Q?"                     -> the typed text
#   ask.sh --info "Message"                 -> OK (just informs)
#
# Title: $AGENT_DIALOG_TITLE (default "Agent Team"). Waits up to $ASK_TIMEOUT seconds (default
# 100, below the 2-minute limit of an agent's shell command), then prints TIMEOUT itself.
# CANCELLED means the dialog was closed or killed, not that time ran out. Exit code 0 on every answer, so an agent reads "Hayır" instead of
# treating it as an error. The text goes in as an argument, never into AppleScript source, so
# quotes in it are safe.

mode="ask"
buttons="Hayır,Evet"
case "$1" in
  --buttons) buttons="$2"; shift 2 ;;
  --input) mode="input"; shift ;;
  --info) mode="info"; shift ;;
esac
message="$1"
timeout="${ASK_TIMEOUT:-100}"
title="${AGENT_DIALOG_TITLE:-Agent Team}"

if [ -z "$message" ]; then
  echo "usage: ask.sh [--buttons \"A,B\" | --input | --info] \"message\"" >&2
  exit 2
fi
if ! command -v osascript >/dev/null 2>&1; then
  echo "NO_DIALOG"
  exit 0
fi

osascript - "$mode" "$message" "$buttons" "$timeout" "$title" <<'APPLESCRIPT'
on run argv
  set mode to item 1 of argv
  set msg to item 2 of argv
  set AppleScript's text item delimiters to ","
  set btns to text items of (item 3 of argv)
  set AppleScript's text item delimiters to ""
  set secs to (item 4 of argv) as integer
  set ttl to item 5 of argv
  try
    tell application "System Events"
      activate
      if mode is "input" then
        set r to display dialog msg default answer "" buttons {"Gönder"} default button 1 with title ttl giving up after secs
      else if mode is "info" then
        set r to display dialog msg buttons {"OK"} default button 1 with title ttl giving up after secs
      else
        set r to display dialog msg buttons btns default button (count of btns) with title ttl giving up after secs
      end if
    end tell
  on error
    return "CANCELLED"
  end try
  if gave up of r then return "TIMEOUT"
  if mode is "input" then return text returned of r
  return button returned of r
end run
APPLESCRIPT
