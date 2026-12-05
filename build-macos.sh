#!/usr/bin/env bash
#
# build-macos.sh — Build Extension Hub on macOS
#
# Run from any directory:
#   /path/to/extension-hub/build-macos.sh
#
# Options:
#   (none)           Install dependencies if needed, typecheck, build host + webview
#   -p, --package    Build and package a .vsix file
#   -i, --install    Build, package and install into VS Code
#   -o, --open       Reveal the dist folder / .vsix file in Finder
#   -c, --clean      Remove dist and .vsix files before building
#       --skip-typecheck
#   -h, --help

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

PACKAGE=0
INSTALL_EXTENSION=0
OPEN_RESULT=0
CLEAN=0
SKIP_TYPECHECK=0

if [[ -t 1 && -z "${NO_COLOR:-}" ]]; then
  RESET=$'\033[0m'
  BOLD=$'\033[1m'
  GREEN=$'\033[32m'
  YELLOW=$'\033[33m'
  RED=$'\033[31m'
else
  RESET=""
  BOLD=""
  GREEN=""
  YELLOW=""
  RED=""
fi

info() { printf '%s==>%s %s\n' "$BOLD" "$RESET" "$*"; }
ok() { printf '%s✔%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '%s!%s %s\n' "$YELLOW" "$RESET" "$*"; }
fail() {
  printf '%s✖%s %s\n' "$RED" "$RESET" "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
Usage: ./build-macos.sh [options]

  (no options)        Install dependencies if needed, typecheck, build host + webview
  -p, --package       Build and package a .vsix file
  -i, --install       Build, package and install into VS Code (implies --package)
  -o, --open          Reveal the dist folder (and the .vsix file if present) in Finder
  -c, --clean         Remove dist and .vsix files before building
      --skip-typecheck Skip the TypeScript check
  -h, --help          Show this help

Examples:
  ./build-macos.sh                 # build for F5
  ./build-macos.sh --package       # build + create VSIX
  ./build-macos.sh --install       # build + create VSIX + install into VS Code
  ./build-macos.sh --clean -p -o   # clean, build, package, reveal in Finder
EOF
}

while (($# > 0)); do
  case "$1" in
    -p | --package)
      PACKAGE=1
      ;;
    -i | --install)
      INSTALL_EXTENSION=1
      PACKAGE=1
      ;;
    -o | --open)
      OPEN_RESULT=1
      ;;
    -c | --clean)
      CLEAN=1
      ;;
    --skip-typecheck)
      SKIP_TYPECHECK=1
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      printf 'Invalid option: %s\n\n' "$1" >&2
      usage
      exit 1
      ;;
  esac
  shift
done

START_SECONDS=$SECONDS

if [[ "$(uname -s)" != "Darwin" ]]; then
  warn "This script is tuned for macOS; continuing on $(uname -s) anyway."
fi

command -v node >/dev/null 2>&1 || fail "Node.js not found. Install it from https://nodejs.org (>= 20 recommended)."
command -v npm >/dev/null 2>&1 || fail "npm not found."

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
if ((NODE_MAJOR < 20)); then
  fail "Current Node.js is $(node -v); version >= 20 is required to build with Vite 6."
fi

info "Extension Hub — macOS build"
printf '    Directory : %s\n' "$ROOT_DIR"
printf '    Node      : %s\n' "$(node -v)"
printf '    npm       : %s\n\n' "$(npm -v)"

if ((CLEAN)); then
  info "Cleaning..."
  rm -rf "$ROOT_DIR/dist"
  rm -f "$ROOT_DIR"/extension-hub-*.vsix
  ok "Removed dist and old .vsix files"
fi

if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  info "Installing dependencies (first run)..."
  if [[ -f "$ROOT_DIR/package-lock.json" ]]; then
    npm ci --no-audit --no-fund
  else
    npm install --no-audit --no-fund
  fi
  ok "Dependencies installed"
elif [[ "$ROOT_DIR/package.json" -nt "$ROOT_DIR/node_modules/.package-lock.json" ]]; then
  info "package.json changed — updating dependencies..."
  npm install --no-audit --no-fund
  ok "Dependencies updated"
else
  ok "Dependencies are up to date"
fi

if ((SKIP_TYPECHECK == 0)); then
  info "Checking TypeScript..."
  npm run typecheck
  ok "TypeScript is valid"
fi

if ((PACKAGE == 0)); then
  info "Building extension host + webview..."
  npm run build
  ok "Build complete: dist/extension.js and dist/webview/"
fi

VSIX=""
if ((PACKAGE == 1)); then
  VERSION="$(node -p "require('./package.json').version")"
  VSIX="$ROOT_DIR/extension-hub-$VERSION.vsix"
  VSCE="$ROOT_DIR/node_modules/.bin/vsce"
  [[ -x "$VSCE" ]] || fail "vsce not found. Run: npm install"

  info "Packaging VSIX (vsce runs 'vscode:prepublish' to build first)..."
  "$VSCE" package --no-dependencies --allow-missing-repository --out "$VSIX"
  ok "VSIX: $VSIX"
fi

if ((INSTALL_EXTENSION == 1)); then
  CODE_CLI=""
  for candidate in \
    "$(command -v code 2>/dev/null || true)" \
    "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" \
    "/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code" \
    "$HOME/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"; do
    if [[ -n "$candidate" && -x "$candidate" ]]; then
      CODE_CLI="$candidate"
      break
    fi
  done

  [[ -n "$CODE_CLI" ]] || fail "The 'code' command was not found. In VS Code run: Shell Command: Install 'code' command in PATH."
  [[ -n "$VSIX" && -f "$VSIX" ]] || fail "No VSIX file to install."

  info "Installing the extension into VS Code..."
  "$CODE_CLI" --install-extension "$VSIX" --force
  ok "Installed. Run 'Developer: Reload Window' in VS Code to load the extension."
fi

if ((OPEN_RESULT == 1)); then
  if [[ -d "$ROOT_DIR/dist" ]]; then
    open "$ROOT_DIR/dist"
  fi
  if [[ -n "$VSIX" && -f "$VSIX" ]]; then
    open -R "$VSIX"
  fi
fi

ELAPSED=$((SECONDS - START_SECONDS))
printf '\n%s✔ Build finished in %ss%s\n' "$BOLD$GREEN" "$ELAPSED" "$RESET"
printf '  Host    : %s\n' "$ROOT_DIR/dist/extension.js"
printf '  Webview : %s\n' "$ROOT_DIR/dist/webview"
if [[ -n "$VSIX" ]]; then
  printf '  VSIX    : %s\n' "$VSIX"
fi
printf '\nOpen the project in VS Code and press F5 to run the extension.\n'
