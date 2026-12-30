#!/usr/bin/env bash
# Run in a clean staging directory on the RTX. Python modules are local.
set -euo pipefail
export LC_ALL=C.UTF-8 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
export PYTHONPATH="$PWD/browser-tools:$PWD/vendor:${PYTHONPATH:-}"
export PATH="$PWD/vendor/nvidia/cu13/bin:/usr/local/cuda/bin:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/browser-cache"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-$PWD/rundir}"
mkdir -p "$XDG_RUNTIME_DIR" notes
cuda_libs="$(python3 - <<'PY'
from pathlib import Path
import sys
print(':'.join(str(p) for base in sys.path if 'site-packages' in base or 'vendor' in base for p in (Path(base)/'nvidia').glob('*/lib') if p.is_dir()))
PY
)"
export LD_LIBRARY_PATH="${cuda_libs:+$cuda_libs:}${LD_LIBRARY_PATH:-}"
