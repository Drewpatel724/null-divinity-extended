"""Package matched full-resolution flight frames in the offline A/B viewer."""
import json
import sys
from pathlib import Path
from build import HERE, image, kit

SCENES = [
    ('return','wave','6.6','Penumbra','The second arc',(.58,.55),
     'A second line of cyan light bends under the shadow of the black hole.',
     'Follow the lower arc as it curls back under the black hole. Look for dark gaps between streams of hot plasma to the right.'),
    ('orbit','ocean','4','The Ocean Above','First descent',(.52,.63),
     'An illuminated planet viewed from orbit.',
     'Compare the silhouette of the planet and the short motion trails during the orbital dive.'),
    ('city','ocean','43','The Ocean Above','A city under glass',(.82,.54),
     'A ring of light stands among towers beneath an inverted sea.',
     'Look past the ring to the rows of windows. Sunlight now breaks across the façades, and some rooms sit much farther back than others.'),
    ('glass','portrait','3.08','Aster','The other pilot',(.67,.43),
     'A small figure holds a hand up to the cabin window.',
     'Follow the ceiling lights across the curved visors. Look for the pilot reflected in the pane and a shadow where each helmet meets its collar.'),
    ('crest','ocean','58','The Ocean Above','White water',(.44,.46),
     'A wave breaks over the submerged city.',
     'Follow the lip of the wave from the fold to its thin edge. A band of foam breaks into spray.'),
    ('watch','wrist','3.3','Penumbra','Before the echo',(.39,.53),
     'The suit clock is raised against the disk of a rotating black hole.',
     'Zoom into the housing around the digits. The clamps meet the case in shadow. Blue light runs along the instrument before the second arrival.'),
    ('echo','wrist','5','Penumbra','Second arrival',(.39,.53),
     'The wrist instrument turns amber as the second signal reaches the pilot.',
     'Compare the colour in the light guides with the earlier reading. The display and escaping light respond to the same signal.'),
    ('shadow','wave','1.25','Penumbra','In the current',(.31,.45),
     'A turbulent spiral of gas curves around the shadow.',
     'Inspect the bright, approaching side of the disk. The hotter strands shine through cooler plasma, with distinct structures on each bent light path.'),
    ('hand','portrait','4.67','Aster','A wave returned',(.61,.49),
     'The pilot raises a metal hand opposite a smaller glove.',
     'Compare the layered metal of the fingers with the highlights on the cabin glass. Look closely at the contact between the palm and window.'),
    ('split','penumbra','69.32','Penumbra','Separation',(.79,.79),
     'A flash of light expands from the separating seed.',
     'Switch between frames to follow the reflected light along the joints of the right glove. Check the gold sparks and the thin blue edge of the pressure front.'),
    ('wake','opening','5.18','The Fall','Awakening',(.37,.44),
     'Fractured ships float between the pilot and the black hole.',
     'The same moment in the opening flight. Check the reflected sky on the plates, gaps in the mechanical palms and the bright gas above the shadow.')
]

def assemble(root: Path, edition: Path, partial: bool = False):
    shots, manifest = [], []
    for key,scene,t,where,title,point,alt,note in SCENES:
        if partial and not list((root/'ship'/scene).glob('*-frames.json')):
            continue
        left, a = image(root/'base'/scene,t)
        right, b = image(root/'ship'/scene,t)
        if a != b or left['sha'] == right['sha']:
            raise ValueError(f'Mismatched pose or duplicate at {scene} {t}: {a} {b}')
        shots.append(dict(key=key,where=where,title=title,point=point,alt=alt,note=note,
                          before=left,after=right,first=None,**a))
        meta = lambda frame: {k:v for k,v in frame.items() if k!='src'}
        manifest.append(dict(scene=scene,time=t,before=meta(left),after=meta(right),**a))
    if not shots:
        raise ValueError('No captures')
    kit.dist=edition/'web'
    data=json.dumps(dict(draft=False,shots=shots,tracks=[]),ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    read=lambda name:(HERE/name).read_text(encoding='utf-8')
    page=read('compare.html')
    method="""  <details id="record"><summary>Capture details</summary><div class="method">
    <div><h3>Two flights, one camera</h3><p>On the left is Penumbra 2.1.1. On the right is Optics 2.1.2. Both flights replay the same controls at 60 simulation steps per second. Each pair matches in position, gaze, step, phase and resolution.</p></div>
    <div><h3>Current frame</h3><dl id="stats"></dl></div>
    <div><h3>How to read these frames</h3><p>These are the original JPEG game captures in Chromium on the Cinematic setting, with the interface hidden. Zoom crops the view without replacing the image. Draw counts describe the sampled frame. They exclude earlier resource preparation and cannot predict frame rate.</p></div>
    </div></details>
    """
    page=page[:page.index('  <section id="sound"')]+method+page[page.index('</main>'):]
    page=page.replace('Inside Penumbra','Optics').replace('<a href="#sound">Sound</a>',
        '<a href="NULL-DIVINITY-Optics.html">Play ↗</a>').replace(' and play sound','')
    body=kit.fill(page,dict(DATA=data,MOVIE=''))
    script=read('compare.js').split('// A single sample clock')[0]
    css=read('compare.css')+'\n@media(min-width:946px){#list{max-height:min(42vw,710px);overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--muted) transparent}}'
    (edition/'Compare.html').write_text(kit.page('NULL//DIVINITY · Optics',css,body,script))
    (edition/'Verification'/'Frame-pairs.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('Verified',len(shots),'pairs')

if __name__=='__main__':
    assemble(Path(sys.argv[1]),Path(sys.argv[2]),'--partial' in sys.argv)
