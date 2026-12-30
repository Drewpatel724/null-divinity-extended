"""Copy selected, unretouched ending readbacks and the two captions per pair."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from make import game

# Times are elapsed seconds in Chapter 20, not positions in the film.
moments=[
    ('aster',18.5,'Aster’s berth',
     ('Aster escaped','Aster turns its window toward you. Two faces, one raised hand and the old gold bird fill the space above the pier.'),
     ('Aster was lost','The bearing leads to the last signal. A hoop marks the empty berth. The bird is still here.')),
    ('population',15,'The harbour windows',
     ('2,048 families','The windows climbing the curve of the building behind Aster are full of people. Look just below the tree.'),
     ('1,434 families','Several rows below the tree are dark. The display counts the launches you saved during the Exodus.')),
    ('reply',17,'An answered wave',
     ('Waved back','You answered at the first window. The suit lifts its right hand again in time with the child.'),
     ('Stayed silent','The child still waves. Your hand stays low. Both flights are looking through the same glass.')),
    ('bird',19.5,'A gift from the fleet',
     ('Returned the bird','The folded paper bird waits at the right of the cabin. This flight brought it back in Chapter 7.'),
     ('Left it behind','A round light waits instead. The family was rescued in both flights.')),
    ('keep',37.5,'The last choice',
     ('Gave up time','The winding key stands on the dial at the right. Your hands drop away as the paper bird takes flight.'),
     ('Kept time','The dial is empty. Both hands stay bright and the watch still answers to you. The bird takes the same path.')),
    ('echo',39,'Aster’s echo',
     ('Carried the echo','Follow the fine inner line of the broken ring from the peak on the left toward the bird. It runs through the gaps.'),
     ('Left it behind','A little light remains on the broken plates. The line between them fades into the sky.')),
    ('brood',45,'The crossing flock',
     ('Hatched the brood','A flock crosses the band of light above the eastern pass. These are the young you gave time to inside the Eater.'),
     ('Left the eggs','The space above the pass is quiet. The paper bird still flies out alone.')),
    ('nursery',57,'The nursery',
     ('Rescued the school','Look just above the water, to the right of the sun. The blue school from the ocean has come down to the harbour.'),
     ('Missed the nursery','Only the smaller, dark flock crosses the pass. The water beneath it is empty.')),
]

def collect(src, output):
    report=json.loads((src/'report.json').read_text())
    assert not report['errors'] and not report['warnings']
    data=report['views']
    rows=[]
    output.mkdir(parents=True,exist_ok=True)
    for key,t,title,a,b in moments:
        step=round(t*60)
        entry={'id':key,'step':step,'title':title,'sides':[]}
        sides=[]
        for variant,(label,desc) in [('home',a),(key,b)]:
            item,=[f for f in data[variant] if f['step']==step]
            sides.append(item)
            name=f'{variant}-{step:04d}.jpg'
            assert name==item['file'] and t==item['t']
            assert not item['lost'] and not item['glError'] and (item['width'],item['height'])==(960,540)
            contents=(src/'images'/name).read_bytes()
            assert sha256(contents).hexdigest()==item['sha256']
            entry['sides'].append(dict(label=label,description=desc,sha256=item['sha256']))
            (output/name).write_bytes(contents)
        ref,alt=sides
        assert ref['sha256']!=alt['sha256']
        entry['identicalPose']=all(ref[k]==alt[k] for k in ['position','aim'])
        rows.append(entry)
    (output/'views.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
    print(len(rows),'comparisons in',output)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('flight',type=Path)
    parser.add_argument('--dest',type=Path,default=game/'media/shore')
    args=parser.parse_args()
    collect(args.flight,args.dest)
