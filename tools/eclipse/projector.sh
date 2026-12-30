#!/usr/bin/env bash
# Build on original campaign media using the simulation's two 120 Hz steps.
# Run from the directory made by stage.mjs. Software rendering disabled.
source ./env.sh
export OMP_NUM_THREADS=2
flags=()
if [[ "${LOCAL_CAPTURE_UNSANDBOXED:-0}" == 1 ]]; then flags+=(--no-sandbox); fi
run() { python3 -u render.py "$@" "${flags[@]}"; }
action="$1"; shift
case "$action" in
  test)
    run test --direct --width "${WIDTH:-3840}" --threads 8 --shots "${SHOTS:-1,42,47}" --out gates --double --msaa --limit "${NFRAMES:-40}" "$@" | tee notes/gates.log
    ;;
  film)
    dst="${NEGATIVE:-negative}"
    source="${REEL:-cuts}"
    run film --direct --width "${WIDTH:-3840}" --threads "${THREADS:-9}" --preset veryfast --crf 12 --edit "$source" --prime 24 --double --msaa --out "$dst" "$@" | tee -a "notes/$dst.log"
    ;;
  bench)
    run bench --width "${WIDTH:-1920}" --shots "${SHOTS:-1,4,16,18,22,26,28,32,35,38,42,47,51,54}" --out "timing-${WIDTH:-1920}" --quality "${QUALITY:-cinematic}" --steps 240 --warmup 90 "$@" | tee "notes/bench-${WIDTH:-1920}-${QUALITY:-cinematic}.log"
    ;;
  print)
    # Edit, source negative, output basename, width, Mbit/s cap.
    python3 -u finish.py "$1" "$2" "$3.mp4" --width "$4" --rate "$5" --threads "${THREADS:-10}" --preset "${PRESET:-fast}" --checks --picture-only | tee "notes/$3.log"
    ;;
  soak)
    python3 -u marathon.py soak "${flags[@]}" "$@"
    ;;
  campaign)
    python3 -u marathon.py film --out archive --threads 8 --rate 13 "${flags[@]}" "$@" | tee notes/archive.log
    ;;
  *) echo "Choose test, film, bench, print, soak or campaign";exit 2;;
esac
