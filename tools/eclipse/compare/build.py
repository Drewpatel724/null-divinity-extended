"""Build a single, offline comparison page from matching game captures."""
from __future__ import annotations
import argparse
import array
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import wave

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "tools/kit"))
import make as kit

# The coordinate selects the centre of a detail, without cropping the file.
VIEWS = [
    ("glass", "window", "3.08", "Aster", "Through the glass", (.66, .46),
     "A child raises a glove beside a paper bird on a cord.",
     "Watch the raised glove and the arcs of light above the visors. The pane catches the curve of the berth."),
    ("print", "window", "4.67", "Aster", "A wave returned", (.595, .48),
     "The pilot raises a hand in reply through the cabin window.",
     "Find the child’s palm, just right of centre. A warm print on the inner pane marks the moment the pilot waves back."),
    ("city", "ocean", "43", "The Ocean Above", "Below the sea", (.823, .735),
     "An amber gateway and lit apartment blocks rise into a blue water ceiling.",
     "Look from the banks of lit windows to the right glove. Choose First pass to see the stronger copper cast on the plates beneath a blue sea."),
    ("disk", "penumbra", "1", "Penumbra", "Light on steel", (.15, .862),
     "A stream of incandescent gas curves over the black hole and back under it.",
     "Compare the exposed edges of the left fingers with the dark gaps between them. The disk lights the joints from one side."),
    ("load", "penumbra", "46", "Penumbra", "Under tension", (.175, .818),
     "A blue beam joins the suit to a descending seed.",
     "Follow the pull from the beam to the left wrist. The little finger takes the load first. The index finger stays free to aim."),
    ("split", "penumbra", "69.32", "Penumbra", "The split", (.818, .86),
     "A ring of light expands from the seed at the instant of separation.",
     "Switch between the first pass and the new lighting. Look for the gaps between the fingers on the free hand as the wrist recoils."),
    ("transit", "transit", "6", "Penumbra", "Light age", (.58, .42),
     "The upper arc of the disk glows cyan during the sweep. A pale line curls around the shadow.",
     "Same flight, same build. Pressing E sweeps through the disk by light travel time. Trace the cyan edge as it curls around the shadow."),
]

def uri(media: str, data: bytes) -> str:
    return "data:" + media + ";base64," + base64.b64encode(data).decode("ascii")

def image(folder: Path, t: str) -> tuple[dict, dict]:
    file = folder / (t + ".jpg")
    raw = file.read_bytes()
    if raw[:2] != b"\xff\xd8":
        raise ValueError(f"Expected an original JPEG at {file}")
    result = subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0",
        "-show_entries","stream=width,height","-of","json",str(file)])
    frame = json.loads(result)["streams"][0]
    records = list(folder.glob("*-frames.json"))
    if len(records) != 1:
        raise ValueError(f"Need one scout frame record in {folder}")
    state = next(v for v in json.loads(records[0].read_text()) if float(v["t"]) == float(t))
    if abs(state["j"] - float(t)*60) > .51:
        raise ValueError(f"Unexpected simulation step at {file}")
    shot = dict(src=uri("image/jpeg",raw),sha=hashlib.sha256(raw).hexdigest(),
                calls=state["calls"],tris=state["tris"])
    return shot, dict(**frame,**{k:state[k] for k in ("j","x","dir","phase")})

def collect(root: Path, draft: bool) -> list[dict]:
    frames = []
    for key,kind,t,where,title,point,alt,note in VIEWS:
        mid = None
        target = root / ("one" if draft else "final") / kind
        if kind == "window":
            source = root / "window/before"
            if draft:
                target = root / "window/final"
        elif kind == "transit":
            if draft:
                continue
            source = root / "final/control"
        else:
            source = root / "baseline" / kind
            if key in ["city","split"] and not draft:
                mid = root / "one" / kind
        before,a = image(source,t)
        after,b = image(target,t)
        if a != b:
            raise ValueError(f"Scene mismatch for {key}. {a} vs {b}")
        if before["sha"] == after["sha"]:
            raise ValueError(f"Unchanged sample at {key}")
        first = None
        if mid:
            first,f = image(mid,t)
            if first["sha"] in (before["sha"],after["sha"]):
                raise ValueError(f"Redundant first pass at {key}")
            if a != f:
                raise ValueError(f"First-pass sample mismatch at {key}")
        if draft and key in ("split","city"):
            note = "Early lighting pass. Compare the hand response with the original."
        frames.append(dict(key=key,where=where,title=title,point=point,alt=alt,note=note,
                           before=before,after=after,first=first,**a))
    return frames

def recording(path: Path, rate: int) -> dict:
    with wave.open(str(path),"rb") as reader:
        if reader.getparams()[:4] != (2,2,48000,576000):
            raise ValueError(f"Expected 12 seconds of signed 16-bit stereo at 48 kHz in {path}")
        samples = array.array("h",reader.readframes(reader.getnframes()))
    if sys.byteorder != "little":
        samples.byteswap()
    # Sixty values a second per channel, measured from the original PCM.
    waveforms = [[], []]
    for start in range(0,len(samples),1600):
        for side in (0,1):
            band = samples[start+side:start+1600:2]
            power = sum(v*v for v in band)/(800*32768**2)
            value = 1.+10*math.log10(max(1.e-9,power))/72
            waveforms[side].append(round(max(0,value)*100))
    with tempfile.TemporaryDirectory() as scratch:
        encoded = Path(scratch) / "track.mp3"
        subprocess.run(["ffmpeg","-nostdin","-v","error","-threads","1","-i",str(path),
            "-map","0:a:0","-map_metadata","-1","-codec:a","libmp3lame","-ar","48000",
            "-ac","2","-b:a",f"{rate}k","-threads","1",str(encoded)],check=True)
        return dict(src=uri("audio/mpeg",encoded.read_bytes()),shape=waveforms)

def build(root: Path, edition: Path, web: Path, draft: bool, film: bool) -> None:
    kit.dist = web
    if draft and (edition/"START-HERE.html").is_file():
        raise ValueError("Use a separate proof directory for a draft")
    read = lambda name:(HERE / name).read_text(encoding="utf-8")
    shots = collect(root,draft)
    link = ""
    if film or (edition/"Light-Age.mp4").is_file():
        link = ('<a id="movie" href="Light-Age.mp4" target="_blank" rel="noopener" '
                'aria-label="Watch the Light age sweep in a new tab">Watch the sweep'
                '<span>MP4</span>'+kit.icons['UPRIGHT']+'</a>')
    # A 12 s CBR track encodes at least 12 × rate × 1000/8 bytes.
    # Skip needless encodes if even the raw image payload plus audio
    # will exceed the page budget after base64 expansion.
    empty = len(kit.page("",read("compare.css"),read("compare.html"),read("compare.js")).encode())
    for rate in (192,160,128,128):
        estimate = empty + len(json.dumps(shots)) + rate*6000
        if rate > 128 and estimate > 7_000_000:
            continue
        tracks = [recording(root/"suit"/(name+".wav"),rate) for name in ("before","after","winch")]
        payload = json.dumps(dict(draft=draft,shots=shots,tracks=tracks),ensure_ascii=False,
                             separators=(",",":")).replace("<",r"\u003c")
        body = kit.fill(read("compare.html"),dict(DATA=payload,MOVIE=link))
        data = kit.page("NULL//DIVINITY · Inside Penumbra",read("compare.css"),body,
                        read("compare.js")).encode("utf-8")
        if len(data) <= 7_000_000:
            break
        if rate == 128:
            shots = [s for s in shots if s["key"]!="load"]
    else:
        raise ValueError("Selection exceeds the seven megabyte budget")
    destination = edition/"Changes.html"
    edition.mkdir(parents=True,exist_ok=True)
    destination.write_bytes(data)
    print(f"{destination} ({len(data):,} bytes, {len(shots)} pairs, {rate} kb/s stereo)")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root",type=Path,help="Folder with the matching captures and the three WAV files")
    parser.add_argument("edition",type=Path)
    parser.add_argument("--web",type=Path,default=Path(os.getenv("WEB_OUTPUT",ROOT/"dist")))
    parser.add_argument("--draft",action="store_true",help="Make a rehearsal in a separate proof directory")
    parser.add_argument("--film",action="store_true",help="Reserve a local link for Light-Age.mp4 while rendering")
    args = parser.parse_args()
    build(args.root,args.edition,args.web,args.draft,args.film)
