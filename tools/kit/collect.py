"""Select the documented in-engine frames from a full-flight.mjs report."""
import argparse, json, shutil
from pathlib import Path
from make import game

def collect(run, out, earlier):
    raw=json.loads((run/'report.json').read_text())
    main=raw['main']
    assert raw['passed'] and not raw['errors'] and not raw['warnings']
    assert len(main['samples'])==28 and len(main['chapters'])==20 and not main['final']['preview']
    assert main['final']['done'] and main['final']['deaths']==0
    assert main['final']['mortal'] and main['final']['rescued']==2048 and main['final']['paperBird']
    assert raw['fps']==60 and raw['stride']==0 and raw['mode']=='auto'
    out.mkdir(exist_ok=True,parents=True)
    titles={ch['id']:(i,ch['title']) for i,ch in enumerate(main['chapters'],1)}
    samples=[]
    for r in main['samples']:
        n,title=titles[r['id']]
        assert not r['glError'] and not r['contextLost'] and (r['width'],r['height'])==(672,378)
        file=Path(r['file']).name
        assert file==r['file'] and file.endswith('.jpg')
        shutil.copyfile(run/file,out/file)
        samples.append(dict(chapter=n,title=title,**{key:r[key] for key in
            ('file','t','frame','elapsed','triangles','calls','mode','hp','loan')}))
    assert {s['chapter'] for s in samples}==set(range(1,21))
    (out/'samples.json').write_text(json.dumps(samples,indent=2,ensure_ascii=False)+'\n')
    if earlier:
        old=json.loads((earlier/'report.json').read_text())['main']['samples'][15]
        current=samples[15]
        assert old['frame']==current['frame']==44810 and old['elapsed']==current['elapsed']==4.5
        assert old['file']==current['file']=='16-second.jpg'
        shutil.copyfile(earlier/'16-second.jpg',out/'berth-before.jpg')
    print('Collected 28 checks for 20 chapters in',out)
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run',type=Path)
    parser.add_argument('--earlier',type=Path,help='Optional pre-correction capture folder for the Aster comparison')
    parser.add_argument('--out',type=Path,default=game/'media/flight')
    args=parser.parse_args()
    collect(args.run,args.out,args.earlier)
