"""Render a keyboard-accessible viewer of actual regression captures."""
import json
from html import escape as esc
from make import game, uri

descriptions = [
  'The second hand races across the face as the falling wreckage stops.',
  'The inverted streets of Vesper hang under a stream of evacuated traffic.',
  'A mirror turns above Pelagos. The rim of the refuge curves over the pilot.',
  'Two charged bodies lie between the pilot and the light of the accretion disc.',
  'Pressure rings spread through the space inside the hull.',
  'An opening in the iris frames the violet edge of the gravity well.',
  'Individual skiffs split around the column of fire.',
  'A close exchange of fire with the Wardens floods the receiving hand with light.',
  'The small world of Ione curves away beneath the first tether.',
  'The rings of the Orrery frame a miniature sky.',
  'A blue cradle and the echo of a prior flight sit against a wall of black metal.',
  'The Custodian hangs inside its clockwork armour.',
  'Two instruments face each other across the distorted stellar disc.',
  'The ring of light bends above and below the event horizon.',
  'The last universe waits at the end of the harbour.',
  'Through the clear pane, a child waves at the pilot in stopped time.',
  'Aster crosses the front of a pressure wave.',
  'From orbit the inhabited sea is still a blue sphere.',
  'A suspended wall of water hangs over the inhabited towers.',
  'While the neighbourhood is still, a young kite swims towards the sun.',
  'The sky of a previous life appears within the rim of a watch.',
  'Eight segmented hands close around a hole in the sky.',
  'The Eater unfolds its gills around a star.',
  'Ribs and translucent tissue line the open gill.',
  'Young organisms swim between the arteries of the Eater.',
  'At the pier the pilot can see the child through glass again.',
  'The folded bird rises. The sun is still below the horizon.',
  'First light reaches the water. The hands are empty.'
]
def flight():
    path = game / 'media/flight'
    samples = json.loads((path/'samples.json').read_text())
    assert len(samples)==len(descriptions)==28
    assert sorted({r['chapter'] for r in samples})==list(range(1,21))
    shots = options = ''
    for index,(r,description) in enumerate(zip(samples,descriptions)):
        n = r['chapter']
        minute,second = divmod(r['frame']/60,60)
        jump = f"{n:02d} · {esc(r['title'])}"
        name = f"{minute:02.0f}:{second:05.2f}"
        clock = {0:'Running',1:'Stopped',2:'Fast',-1:'Reversing'}[r['mode']]
        if r['loan']:clock+=' · '+r['loan']
        source = uri(path/r['file'],'image/jpeg')
        target = 'flight-'+str(index)
        options+=f'<option value="{index}">{jump} · {name}</option>'
        shots+=f'''<figure id="{target}" class="sample-view"{' hidden' if index else ''}>
        <img src="{source}" width="672" height="378" alt="{esc(description)}" loading="lazy">
        <figcaption>
        <div><span class="frame-number">{jump}</span><time>{name}</time></div>
        <p>{esc(description)}</p></figcaption>
        <dl><div><dt>Frame</dt><dd>{r["frame"]:,}</dd></div><div><dt>Clock</dt><dd>{esc(clock)}</dd></div>
        <div><dt>Draw calls</dt><dd>{r["calls"]}</dd></div><div><dt>Triangles</dt><dd>{r["triangles"]:,}</dd></div></dl>
        </figure>'''
    return f'''<div class="journey" id="flight-reader" role="group" aria-label="Campaign screenshots">
      <p>Follow one flight through all 20 chapters. Each image is a 672 × 378 readback from the Auto profile. The clock shows the time in the world. Timestamps measure elapsed simulation time. The last frame includes the sunrise.</p>
      <div class="film-strip">
      <label><span class="sr-only">Choose a sample</span><select id="flight-pick">{options}</select></label>
      <div><button type="button" id="earlier" aria-label="Previous frame">←</button>
      <span id="shot-no" role="status">01 / 28</span>
      <button type="button" id="later" aria-label="Next frame">→</button></div></div>
      <div class="readback" tabindex="0" aria-label="Use the left and right arrows to change the sample">{shots}</div>
      <p class="key">The pilot uses ordinary controls at 60 simulation steps per second. These images come from the run that drew selected frames. The separate full-draw run uses Performance at 320 × 180. Neither measures live frame rate.</p>
      </div>'''

def compare():
    path=game/'media/flight'
    labels = [
        ('berth-before.jpg','First pass','The launch faces away. The pilot is waving at a closed hull.'),
        ('16-second.jpg','Release','Aster completes its turn before the prompt. The family can see the reply.')]
    photos=''
    for filename,name,alt in labels:
        photos+=f'''<figure><img width="672" height="378" loading="lazy" src="{uri(path/filename,'image/jpeg')}" alt="{alt}"><figcaption><b>{name}</b>{alt}</figcaption></figure>'''
    return f'''<div class="before-after" role="group" aria-label="Chapter 16 arrival at frame 44,810">{photos}</div>'''

def shore():
    from hashlib import sha256
    folder=game/'media/shore'
    entries=json.loads((folder/'views.json').read_text())
    assert len({c['id'] for c in entries})==len(entries)>=3
    jump=pairs=''
    for i,entry in enumerate(entries):
        t=entry['step']
        minutes,rem=divmod(t,60*60)
        name=esc(entry['title'])
        stamp=f'{minutes:02d}:{rem/60:05.2f}'
        jump+=f'<option value="{i}">{i+1:02d} · {name}</option>'
        pictures=buttons=''
        for j,side in enumerate(entry['sides']):
            branch=entry['id'] if j else 'home'
            filename=folder/f'{branch}-{t:04d}.jpg'
            assert sha256(filename.read_bytes()).hexdigest()==side['sha256']
            desc=esc(side['description'])
            label=esc(side['label'])
            hid=' hidden' if j else ''
            image_id=f'shore-frame-{i}-{j}'
            buttons+=f'''<button type="button" aria-controls="{image_id}" aria-pressed="{str(not j).lower()}">{label}</button>'''
            pictures+=f'''<figure id="{image_id}"{hid}>
              <img loading="lazy" width="960" height="540" src="{uri(filename,'image/jpeg')}" alt="{desc}">
              <figcaption>{desc}</figcaption>
            </figure>'''
        assert len(entry['sides'])==2
        comparison='Same position and aim' if entry['identicalPose'] else 'Two approaches · The pilot follows the last signal when Aster is gone'
        pairs+=f'''<div class="shore-pair" data-time="{stamp}"{' hidden' if i else ''}>
          <div role="group" aria-label="{name}" class="shore-switch">{buttons}</div>
          <div class="shore-pictures">{pictures}</div>
          <p class="key shore-note">{comparison}</p>
        </div>'''
    return f'''<div id="shore" role="group" aria-labelledby="shore-title">
      <div class="eyebrow">Chapter 20 &nbsp; / &nbsp; Spoilers</div>
      <h4 id="shore-title">What came home</h4>
      <p>Choose a moment, then switch between two flights at the same second. Each pair changes one decision or one rescue count. The first flight brought everyone home.</p>
      <div class="shore-selector">
        <label><span class="sr-only">Choose a moment at the pier</span>
        <select id="shore-pick">{jump}</select></label>
        <time aria-label="Chapter time" id="shore-time"></time>
      </div>
      {pairs}
      <span class="sr-only" role="status"></span>
      <p class="key">Cinematic · 960 × 540 · 60 simulation steps per second. Each flight starts at a saved chapter entrance. The suit follows the current objective. Use the arrow keys on either button to switch views. <a href="#tour">See the flight tests</a>.</p>
    </div>'''
