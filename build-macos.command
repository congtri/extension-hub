#!/usr/bin/env bash
#
# build-macos.command — double-click in Finder to build and package the VSIX.
# On macOS, a .command file opens Terminal automatically.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

STATUS=0
"$SCRIPT_DIR/build-macos.sh" --package "$@" || STATUS=$?

echo
read -n 1 -s -r -p "Press any key to close this window..."
echo
exit "$STATUS"
