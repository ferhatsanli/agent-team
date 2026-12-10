#!/bin/bash
# adb-devices: connected Android devices (phone, watch).
. "$(dirname "$0")/lib.sh"
for a in adb "${ANDROID_HOME:-/none}/platform-tools/adb" "$HOME/Library/Android/sdk/platform-tools/adb"; do
  command -v "$a" >/dev/null 2>&1 && exec "$a" devices -l
done
echo "adb not found"
