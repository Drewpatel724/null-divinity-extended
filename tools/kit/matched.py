"""Measure visible differences between matched Chapter 20 gameplay captures."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import numpy as np
from PIL import Image

def picture(folder, row):
    name = row['file']
    assert Path(name).name == name
    raw = (folder/'images'/name).read_bytes()
    assert sha256(raw).hexdigest() == row['sha256'], name
    with Image.open(BytesIO(raw)) as im:
        assert im.mode == 'RGB' and im.size == (960,540)
        return np.array(im, dtype=np.int16)

def compare(folder, partial=False):
    data = json.loads((folder/'report.json').read_text())
    assert data['passed'] or partial
    assert not data['warnings'] and not data['errors']
    source = data['views']
    assert len(source['home']) == 33
    base = source['home']
    out = {
        'origin':'Chapter 20 campaign entrance via Continue. Test build with six warm-up draws before each capture.',
        'method':'Compare JPEG decodes at the same 60 Hz simulation tick. Count a pixel when at least one RGB byte differs by more than 8. Mean absolute error uses all channels of all pixels. Pose tests are exact. An altered course can move the whole image.',
        'image_size':[960,540], 'reference':'home', 'measurements':{}
    }
    tables=out['measurements']
    images=[picture(folder,row) for row in base]
    for name, variant in source.items():
        assert len(variant)==len(base)
        if name=='home':
            continue
        points=[]
        for a,b,im in zip(base,variant,images):
            assert a['step']==b['step']==b['t']*60
            assert not (a['lost'] or b['lost'] or a['glError'] or b['glError'])
            assert a['file']==f"home-{a['step']:04d}.jpg" and b['file']==f"{name}-{a['step']:04d}.jpg"
            assert a['width']==b['width']==960 and a['height']==b['height']==540
            error=np.abs(im-picture(folder,b))
            difference=error.max(axis=2)
            pixels=int(np.count_nonzero(difference>8))
            same=all(a[f]==b[f] for f in ('position','aim'))
            points.append(dict(step=b['step'], seconds=b['t'], pose_equal=same,
                               jpeg_equal=a['sha256']==b['sha256'], changed_px=pixels,
                               mean_abs=round(float(error.mean()),7), peak=int(error.max())))
        different=sum(not p['jpeg_equal'] for p in points)
        winner=max(points,key=lambda p:p['changed_px'])
        tables[name]=dict(changed_files=different,equal_pose=sum(p['pose_equal'] for p in points),
                          above_threshold=sum(p['changed_px']>0 for p in points),
                          max_extent_step=winner['step'], max_pixels=winner['changed_px'], frames=points)
        if name=='repeat':
            assert different==0 and all(p['pose_equal'] and not p['peak'] for p in points)
        else:
            assert different>0
        print(name, different, 'JPEGs,',tables[name]['equal_pose'],'equal poses,',
              winner['changed_px'],'pixels at',winner['seconds'],'seconds')
    if not partial:
        assert set(tables)=={'repeat','aster','bird','reply','population','brood','nursery','echo','keep'}
        (folder/'matched.json').write_text(json.dumps(out,indent=2)+'\n')
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('flight',type=Path)
    parser.add_argument('--partial',action='store_true',help='Inspect a running job without saving a result')
    args=parser.parse_args()
    compare(args.flight, args.partial)
