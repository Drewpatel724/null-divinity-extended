#!/usr/bin/env bash
# Browser profiling and capture stay local to the machine. This pipeline
# must be run after certify.py. No software switch is allowed here.
set -euo pipefail
export PYTHONUNBUFFERED=1
export PYTHONPATH="$PWD/browser-tools:$PWD/vendor:${PYTHONPATH:-}"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/browser-cache"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-$PWD/rundir}"
mkdir -p "$XDG_RUNTIME_DIR"
if ! python3 -c 'from playwright.sync_api import sync_playwright'; then
    if python3 -m pip --version >/dev/null 2>&1; then
       python3 -m pip install --disable-pip-version-check --target "$PWD/browser-tools" -q playwright
    else
       uv pip install --target "$PWD/browser-tools" -q playwright
    fi
fi
if !(command -v google-chrome || command -v chromium || command -v chromium-browser || test -n "$(find browser-cache -type f \( -name 'headless_shell' -o -name 'chrome-headless-shell' \) -print -quit 2>/dev/null)"); then
    python3 -m playwright install --only-shell chromium > browser-install.log 2>&1 || { tail -8 browser-install.log; exit 2; }
fi
for part in ffmpeg ffprobe; do command -v "$part"; done
exec python3 render.py "$@"
