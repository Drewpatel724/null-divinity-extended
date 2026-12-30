"""Assemble the editor's table from deterministic flights and local media."""
import argparse, json
from pathlib import Path
from make import page, fill, read, cues, game, uri, stem

chapters=[
    ('second','The Second Hand'), ('ocean','The Ocean Above'),
    ('archive','The Archive of Dead Gods'), ('eater','The Eater of Light'),
    ('morning','The First Morning')
]
notes=[
    'Watch the seconds on Aster slip past the harbour clock. Stop time in front of the window and you have a few seconds to wave back.',
    'The pilot lends the brass wheel a second. Grip holds the loaded spring. Release it and resume time to send the weight through the lock.',
    'Stop the shock and pass the moving second to Aster. The launch needs time to clear the strike. Resume too soon and the window will be dark in the last chapter.',
    'Follow the curve of the water to the city. First the whole planet holds a single reflection. Near the surface it breaks into thousands of moving highlights.',
    'The flight crosses the surface without a loading screen. The water changes the colour of the sun and the sound of the suit. Look for the eye just beneath the surface.',
    'Fly over the inhabited roofs under an inverted sea. Watch the animal cross the street high above the windows, then pick out the much closer grains passing the visor.',
    'Stop the breaker as it falls. You can fly through the suspended spray and give the pump time to work while the crest stays still.',
    'Switch to the Past. The eastern basin is whole in this age. The crossing changes where you can put the water without moving your hands.',
    'Grip a stream and steer it into the catchment. A bad release can be rewound. Watch the curve of the blue line as the flow changes direction.',
    'Lend the nursery the only moving second in the water. The young swim clear of the collapse. You can see the consequences again at the pier.',
    'Cross a watch into another arrangement of the sky. Gold openings lead back to the route. Blue openings let you visit other addresses in the Archive.',
    'The shape behind the glass is the helmet of an earlier pilot. Its size becomes clear as the structures around it fall away.',
    'Fly through the watch case. A rim that fit on your wrist now encloses a whole shelter. Following the gold opening takes you inside the movement.',
    'Hold reverse in the Present. The broken gears run back into their bearings. You can now give the escapement a beat of its own.',
    'Close the breach in the Future and take the last imprint. For a moment, the hands around the eye explain what the earlier pilots were holding back.',
    'The vanishing point is alive. Follow the line of the ribs towards the moon. The dark structures show the motion of the Eater before you reach it.',
    'Hold the shard, then release on gold. The moon bends its path into the star. The resulting eruption opens a way through the gill.',
    'Fire into a gravity well and ride the opening through the gill. The same flight controls now have to work against the currents inside the body.',
    'Give the eggs a second of motion. The young break out of the clutch. A shot into the brood would have ended this branch here.',
    'Move into the Past and lend the bypass heart a beat. The young hang still around it. In the Future you can reverse that pulse through the valve.',
    'Return to the Present. The exposed tether can finally be cut with a shot. Look for the young escaping through the split.',
    'The window returns. The family behind it made it here because the pilot waited in the shock. Press Use to greet them.',
    'The paper bird came back through Aster’s slot in Chapter 7. Here the pilot holds Use to give up control of time. Grip would keep it.',
    'The pilot is free to fly but can no longer freeze the sun. The cut holds for 445 frames. Listen for the water after the last mechanical sound.'
]

def screening(folder, record):
    flight=json.loads((record/'flight.json').read_text())
    data=json.loads((record/'telemetry.json').read_text())
    samples=data['samples']
    assert len(notes)==len(flight['shots'])==24
    assert data['hz']==60 and len(samples)==flight['frames']==5370
    assert data['columns']==['world','mode','timeline','loan','speed','dial','dialSeconds','heldMask','mortal']
    assert samples[13][1]==0 and samples[14][1]==1
    assert samples[15][0]==samples[54][0] and samples[15][6]<samples[54][6]
    assert not samples[0][-1] and samples[-1][-1]
    data['chapters']=[c for _,c in chapters]
    data['cc']=cues('second-hand.vtt')
    data['shots']=[]
    end=0
    for n,(s,note) in enumerate(zip(flight['shots'],notes,strict=True)):
        assert s['offset']==end and s['shot']==n+1
        ch=next(i for i,(tag,_) in enumerate(chapters) if tag==s['id'])
        end+=s['end']-s['start']
        # The still, aim and opening of every cut were checked at capture.
        for time,key in zip([s['start'],s['still'],s['end']-1],s['keys'],strict=True):
            row=samples[s['offset']+time-s['start']]
            assert abs(row[0]-key['world'])<.001 and row[1:4]==[key['mode'],key['age'],key['owner']]
        data['shots'].append(dict(name=s['title'],chapter=ch,offset=s['offset'],end=end,start=s['start'],note=note))
    assert end==len(samples)
    for movie in [stem+'.mp4','Reveal-720p60.mp4']:
        assert (folder/movie).is_file(),movie
    poster=uri(game/'media/second-hand-01.jpg','image/jpeg')
    text=json.dumps(data,separators=(',',':'),ensure_ascii=False).replace('<','\\u003c')
    body=fill(read('screen.html'),dict(POSTER=poster,DATA=text))
    doc=page('The Second Hand  //  Screening room',read('screen.css'),body,read('screen.js'))
    target=folder/'Screening-Room.html'
    target.write_text(doc)
    print(target,target.stat().st_size,'bytes ·',len(samples),'frames')

if __name__=='__main__':
    arg=argparse.ArgumentParser()
    arg.add_argument('folder',type=Path)
    arg.add_argument('record',type=Path,nargs='?',default=game/'artifacts/edition')
    a=arg.parse_args()
    screening(a.folder,a.record)
