"""Compile the offline player companion around the released game and stills."""
from pathlib import Path
import argparse, base64, hashlib, html, json, re, shutil

here=Path(__file__).resolve().parent
game=here.parent.parent
dist=game/'dist'
stem='NULL-DIVINITY-The-Second-Hand'
def read(name):return (here/name).read_text()
def uri(path,media):
    return 'data:'+media+';base64,'+base64.b64encode(path.read_bytes()).decode()
def face(f,pattern):
    font=next(dist.glob(pattern+'-latin-500-normal-*.woff2'))
    return '@font-face{font-family:'+f+';font-style:normal;font-weight:400 700;font-display:swap;src:url('+uri(font,'font/woff2')+') format("woff2")}'
def palette():
    return '\n'.join([face("Plex","ibm-plex-mono"),face("Grotesk","space-grotesk"),face("Oxanium","oxanium"),read('shell.css')])
def wordmark():
    return re.search('<svg class="titleMark".*?</svg>',(dist/'index.html').read_text(),re.S).group(0)
def icon(d):
    return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
icons={'ARROW':icon('M3 12h17m-7-7 7 7-7 7'),'UPRIGHT':icon('M5 19 18 6M7 6h11v11'),
       'EXPAND':icon('M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5'),
       'CLOSE':icon('M5 5l14 14M5 19 19 5'),'DOWN':icon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4')}
def page(title,css,body,script=''):
    doc='''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#070b10"><meta name="referrer" content="no-referrer">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%2309121c'/%3E%3Cpath d='M9 33 22 7M18 33 31 7' stroke='%2387ecff' stroke-width='3.4'/%3E%3C/svg%3E">
'''
    legal=html.escape((dist/'THIRD-PARTY-NOTICES.txt').read_text())
    return (doc+'<title>'+html.escape(title)+'</title>\n<style>'+palette()+'\n'+css+'</style></head>\n<body>\n'+body+
            '\n<template id="licences">'+legal+'</template>\n'+('<script>'+script+'</script>' if script else '')+'\n</body></html>\n')
def clock(s):
    h,m,sec=s.split(':')
    return float(sec)+60*int(m)+3600*int(h)
def cues(name):
    text=(here.parent/'reveal'/name).read_text().strip()
    return [[clock(a),clock(b),line.strip()] for a,b,line in re.findall(r'(?ms)^([\d.:]+) --> ([\d.:]+)\n(.+?)(?=\n\n|\Z)',text)]
def fill(template,values):
    items=dict(icons,**values,MARK=wordmark(),BASE=stem,GAME=stem+'.html')
    return re.sub('@([A-Z]+)@',lambda m:items[m[1]],template)
def make(target):
    # The source PNGs, 720p film and shot manifest come from the render.
    shots=json.loads(read('stills.json'))
    assert len(shots)==10
    for j,entry in enumerate(shots):
        assert entry['chapter']==16+j//2
        assert entry['sha256']==hashlib.sha256((target/'Stills'/entry['file']).read_bytes()).hexdigest()
    assert (target/'Reveal-720p60.mp4').is_file()
    shutil.copyfile(game/'NULL-DIVINITY.html',target/(stem+'.html'))
    for alias,suffix in [('second-hand','en'),('chapters','chapters')]:
        shutil.copyfile(here.parent/'reveal'/(alias+'.vtt'),target/(stem+'.'+suffix+'.vtt'))
    intro='''NULL//DIVINITY
The Second Hand     /     2.0.0

An original first-person game built with Three.js and WebGL 2.
The playable edition runs locally. Its renderer and simulation use data and
geometry prepared with Blender, CUDA and Voyager. The reveal uses the game's
first-person camera and original Sound recordings, mixed with in-game cues.

The MIT licence below applies to the source code. Audio, gameplay images,
fonts, rendered media and third-party material retain their applicable rights.

'''
    (target/'Notices.txt').write_text(intro+(game/'LICENSE').read_text()+'\n\n'+(game/'MEDIA.md').read_text()+'\n\n'+(dist/'THIRD-PARTY-NOTICES.txt').read_text())
    names=['Harbour','Ocean','Archive','Eater','Morning']
    hints=[
        'Lend a frozen wheel a few seconds. Then find the launch before the shock reaches it.',
        'Slip under the sea suspended above the city. Catch a breaking wave in your hand.',
        'Fly through a dead pilot’s watch. Find what 7,429 earlier universes tried to keep inside.',
        'Swing a fragment around a moon. Ride the eruption into the gills of a creature feeding on a star.',
        'Return to the pier. See who made it home and decide what to do with the last clock.'
    ]
    track=''
    cards=''
    parts=cues('chapters.vtt')
    captions=cues('second-hand.vtt')
    assert len(parts)==5 and len(captions)==27
    for i,(time,_,title) in enumerate(parts):
        chapter=i+16
        j=[1,2,4,6,9][i]
        shot=shots[j]
        sec=int(time)
        track+=f'''<button data-seek="{time:g}" aria-label="Watch {title}" aria-current="false"><span class="time">{sec//60:02d}:{sec%60:02d}</span>{names[i]}</button>\n'''
        cards+=f'''<article>
    <button type="button" class="tile" data-view="{j}" aria-label="Enlarge {shot['caption']}">
      <img src="Stills/{shot['file']}" alt="{shot['description']}" loading="lazy" decoding="async" width="1920" height="1080">{icons['EXPAND']}
    </button>
    <div class="chapter-no">{chapter} &nbsp; / &nbsp; 20</div>
    <h3>{title}</h3>
    <p>{hints[i]}</p>
    <a class="text-link" href="{stem}.html?chapter={chapter}" aria-label="Preview {title}">Preview chapter {icons['UPRIGHT']}</a>
</article>\n'''
    safe=lambda d:json.dumps(d,ensure_ascii=False).replace('<',r'\u003c')
    body=fill(read('start.html'),dict(CARDS=cards,TRACK=track,STILLS=safe(shots),CAPTIONS=safe(captions)))
    (target/'START-HERE.html').write_text(page('The Second Hand · NULL//DIVINITY',read('launcher.css'),body,read('launcher.js')))
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('folder',type=Path,help='Folder containing Stills and Reveal-720p60.mp4')
    args=ap.parse_args()
    make(args.folder.resolve())
