#!/usr/bin/env bash
# Run inside the working directory with the source programs, the existing
# packed Blender mesh, and writable user space. All render assets are local.
set -euo pipefail
export LC_ALL=C.UTF-8
export PYTHONUNBUFFERED=1
export PYTHONPATH="$PWD/vendor:${PYTHONPATH:-}"
exec > >(tee bake.log) 2>&1
printf 'Hardware\n'
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
printf 'Available tools\n'
for exe in blender nvcc python3 pip ffmpeg ffprobe google-chrome chromium chromium-browser uv; do command -v "$exe" || :; done
if ! command -v nvcc >/dev/null && [ -x /usr/local/cuda/bin/nvcc ]; then
    export PATH=/usr/local/cuda/bin:"$PATH"
fi
# The creative CUDA host has the NVIDIA driver and Python libraries,
# but may omit the compiler. Install user-space tools only when missing.
if ! command -v nvcc >/dev/null; then
    if ! [ -x "$PWD/vendor/nvidia/cu13/bin/nvcc" ]; then
        python3 -m pip install --target "$PWD/vendor" --disable-pip-version-check -q \
          'nvidia-cuda-nvcc==13.2.86' 'nvidia-cuda-runtime==13.2.*' \
          'nvidia-cuda-crt==13.2.*' 'nvidia-nvvm==13.2.*' cupy-cuda12x 'numpy==2.2.6'
    fi
    export PATH="$PWD/vendor/nvidia/cu13/bin:$PATH"
    cuda_libs="$(python3 - <<'EOS'
from pathlib import Path
import sys
print(':'.join(str(p) for base in sys.path if 'site-packages' in base for p in (Path(base)/'nvidia').glob('*/lib') if p.is_dir()))
EOS
)"
    export LD_LIBRARY_PATH="${cuda_libs:+$cuda_libs:}$PWD/vendor/nvidia/cu13/lib:${LD_LIBRARY_PATH:-}"
fi
nvcc --version | tail -1
sm="$(nvidia-smi --query-gpu=compute_cap --format=csv,noheader | head -1 | tr -d ' .')"
arch="${ARCH:-sm_$sm}"
# Preserve the authored Blender mesh. Export both signed-index budgets,
# alongside an ordinary GLB with the eight source materials.
blender -b scene.blend --python-exit-code 1 --python nautilus.py -- . --export --glb
if ! python3 -c 'import PIL,numpy,cupy;r=cupy.arange(64);print("CUDA toolkit",cupy.cuda.runtime.runtimeGetVersion(),float(r.sum()))'; then
    pip_args=(python3 -m pip install --disable-pip-version-check --target "$PWD/vendor" -q)
    if ! python3 -m pip --version >/dev/null 2>&1; then pip_args=(uv pip install -q --target "$PWD/vendor"); fi
    major="$(nvcc --version | sed -n 's/.*release \([0-9]*\).*/\1/p' | head -n1)"
    if [ "$major" = "13" ]; then wheel=cupy-cuda13x; else wheel=cupy-cuda12x; fi
    "${pip_args[@]}" "$wheel" pillow 'numpy<2.5'
fi
python3 -c 'import PIL,numpy,cupy;print("CuPy",cupy.__version__,"Pillow",PIL.__version__,"NumPy",numpy.__version__)'
for part in air cavity drops; do
    nvcc -x cu -arch="$arch" -O3 --use_fast_math -std=c++17 -DGPU "$part.cpp" -o "$part"
done
./drops 96 drops.ppm
./air 384 320 164 air.ppm
./cavity . nautilus.mesh 2048
python3 tide.py --cuda --size 768 --samples 8 --rays 8 --out tide.webp
python3 certify.py
printf 'Assets ready\n'
sha256sum air.webp drops.webp nautilus.mesh tide.webp Nautilus.glb
