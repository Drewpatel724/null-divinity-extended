#!/usr/bin/env bash
# Local working directory contains the exported meshes, solvers and env.sh.
source ./env.sh
case "$1" in
  setup)
    nvidia-smi --query-gpu=name,memory.total,driver_version,compute_cap --format=csv | tee notes/device.csv
    df -h .
    if ! command -v nvcc >/dev/null; then
        python3 -m pip install --target "$PWD/vendor" --disable-pip-version-check -q \
          'nvidia-cuda-nvcc==13.2.86' 'nvidia-cuda-runtime==13.2.*' \
          'nvidia-cuda-crt==13.2.*' 'nvidia-nvvm==13.2.*' cupy-cuda12x \
          'numpy==2.2.6' 'scipy==1.15.3' pillow
    fi
    source ./env.sh
    nvcc --version | tail -1
    for src in returning broadcast cavity; do
      nvcc -x cu -arch=native -O3 -std=c++17 -DGPU "$src.cpp" -o "$src"
    done
    ./returning short.raw 512 256 512 .014 16 | tee notes/calibration.txt
    ./broadcast base.raw 6144 .026 1 | tee notes/base.txt
    ./cavity hull hull/low.mesh 512 | tee notes/low.jsonl
    ;;
  math)
    python3 -c 'import scipy,cupy as cp,numpy,PIL;print(cp.__version__,numpy.__version__,PIL.__version__,cp.cuda.runtime.runtimeGetVersion(),cp.fft.rfft(cp.arange(72,dtype=cp.float32))[0])'
    python3 test-plasma.py --cuda -v 2>&1 | tee notes/check-tests.log
    python3 plasma_check.py --cuda --report notes/plasma-check.json > notes/plasma-check.txt
    python3 swell_check.py --cuda --report notes/swell-check.json > notes/swell-check.txt
    python3 plasma.py --cuda --grid 8192 --steps 32 --progress 1 --report notes/timing.json | tee notes/timing.log
    ;;
  hull)
    for unit in hull crew lifeboat; do
        ./cavity "$unit" "$unit/transfer.mesh" "${2:-65536}" | tee "notes/$unit.jsonl"
    done
    sha256sum */transfer.mesh
    ;;
  return)
    ./returning disk.raw "${2:-1536}" "${3:-2048}" "${4:-8192}" "${5:-.013}" 16 | tee notes/energy.txt
    python3 returning.py returning.mesh disk.raw > notes/energy.json
    cat notes/energy.json | head -22
    ;;
  city)
    ./broadcast broad.raw "${2:-24576}" "${3:-.012}" 0 | tee notes/time.txt
    python3 broadcast.py broadcast.mesh broad.raw base.raw > notes/time.json
    tail -14 notes/time.json
    ;;
  disk)
    python3 plasma.py --cuda --warmup "${2:-2048:.20,4096:.50,6144:.82}" --grid "${3:-8192}" --until 1.10 --size 2048 \
      --checkpoint plasma.npz --save-every 145 --out plasma.webp --preview diagnostic.png --report notes/plasma.json | tee notes/disk.log
    ;;
  ocean)
    shift
    python3 swell.py --cuda --grid 2048 --subdiv "${DIVISIONS:-4}" --shutter 12 --frames 128 --checkpoint "${SEA:-sea.npz}" \
      --out swell.webp --report notes/swell.json --progress 4 "$@" | tee -a notes/swell.log
    ;;
  far)
    python3 shore.py city --gpu --width 8192 --samples "${2:-16384}" --batch 8 --seconds "${3:-660}" --checkpoint 90 | tee notes/shore.log
    cp city/shore-report.json city/shore-progress.jsonl notes/
    cp city/shore*.webp .
    ;;
  *) echo 'Specify setup, math, hull, return, city, disk, ocean or far.' >&2; exit 2;;
esac
