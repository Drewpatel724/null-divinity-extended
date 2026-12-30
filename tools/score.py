"""Master the five original instrumental reels for use in Web Audio.

Each WAV is a new independent Sound recording. Store one in the input
folder under each of the five names below. No remote service at runtime.
"""
import sys, wave, json, subprocess
from pathlib import Path
import numpy as np

settings = [
    ('spring', 11.35, .81), ('strata', 2.1, 1.64), ('ledger', 3.04, 2.33),
    ('heart', -.46, 1.2), ('east', 18.4, 1.13)]
root=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else Path('assets')
out.mkdir(exist_ok=True,parents=True)

def prepare(name,gain,length):
    wav=wave.open(str(root/(name+'.wav')), 'rb')
    assert wav.getsampwidth()==2
    hz=wav.getframerate()
    channels=wav.getnchannels()
    buf=np.frombuffer(wav.readframes(wav.getnframes()),np.int16).reshape(-1,channels).astype(np.float64)
    buf-=buf.mean(axis=0)
    n=round(length*hz)
    a=np.linspace(0,np.pi/2,n)[:,None]
    buf[:n]=buf[:n]*np.sin(a)+buf[-n:]*np.cos(a)
    buf=buf[:-n]*10**(gain/20)
    assert abs(buf).max()<32624
    # Loop starts exactly where the outgoing and incoming fades overlap.
    # The game fades it up by a separate envelope if entered from a fold.
    result=out/(name+'.mp3')
    subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(hz),'-ac',str(channels),
        '-i','pipe:0','-metadata','title=NULL//DIVINITY - '+name,'-metadata','album=The Second Hand',
        '-codec:a','libmp3lame','-q:a','2',str(result)],input=np.rint(buf).astype('<i2').tobytes(),check=True)
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(result),'-f','f32le','-'])
    decoded=np.frombuffer(raw,np.float32).reshape(-1,channels)
    assert len(decoded)==len(buf)
    seam=float(abs(decoded[0]-decoded[-1]).max())
    print(json.dumps(dict(name=name,duration=len(buf)/hz,hz=hz,channels=channels,
        encodedBytes=result.stat().st_size,seam=seam,peak=float(abs(decoded).max()))))
    return name

for s in settings:
    prepare(*s)
