"""Generate the flight guide and studio notes. Requires Pandoc and lxml."""
import argparse, html, json, os, posixpath, re, subprocess
from pathlib import Path
from lxml import etree
from route import compare, flight, shore
from lxml.html import fragment_fromstring, tostring
from make import game, here, page, read, fill, stem, uri, wordmark, icons, cues
esc=html.escape
def rich(txt):
    return subprocess.check_output(['pandoc','--from=gfm','--to=html5','--wrap=none','--no-highlight'],input=txt.encode()).decode()
def render(tree):
    return ''.join(tostring(n,encoding='unicode',method='html') for n in tree)
def doc(path):
    return fragment_fromstring(rich((game/path).read_text()),create_parent='div')
def photo(i,tag):
    text=uri(game/f'media/second-hand-{i:02}.jpg','image/jpeg')
    return f'<figure class="inline-photo"><img src="{text}" alt="{esc(tag)}" width="1152" height="648" loading="lazy"><figcaption>{esc(tag)}</figcaption></figure>'
def tablewrap(tree):
    for t in tree.xpath('.//table'):
        n=len(t.xpath('.//thead//th'))
        div=etree.Element('div',{'class':'tablewrap'+(' wide' if n>4 else ''),'tabindex':'0','role':'region','aria-label':'Scrollable data table'})
        if n==4 and 'Keyboard' in t.text_content():
            for row in t.xpath('.//tbody/tr'):
                for entry,label in zip(row.xpath('td'),['Action','Keyboard','Gamepad','Touch']):
                    entry.set('data-label',label)
        t.getparent().replace(t,div)
        div.append(t)
def frame(title,deck,description,photo_id,menu,body,guide):
    options=links=''
    for i,(key,name,category) in enumerate(menu):
        if category:links+=f'<p>{category}</p>'
        links+=f'<a href="#{key}"><span>{i+1:02}</span>{esc(name)}</a>\n'
        options+=f'<option value="{key}">{i+1:02} &nbsp; {esc(name)}</option>\n'
    hero=uri(game/f'media/second-hand-{photo_id:02}.jpg','image/jpeg')
    if guide:
        nav='<a href="START-HERE.html">Player kit</a><a class="campaign" href="@GAME@">Open game @UPRIGHT@</a>'
        cta='<a class="action" href="@GAME@?chapter=16">Play chapter 16 @ARROW@</a><a class="text-link" href="@GAME@">Full campaign @UPRIGHT@</a>'
        foot='<a href="START-HERE.html">Player kit</a><a href="@GAME@">Open game</a>'
        home='START-HERE.html'
    else:
        nav='<a href="#story">Story</a><a href="#evidence">Verification</a><a href="#bench" class="campaign">Benchmarks @ARROW@</a>'
        cta='<a class="action" href="#bench">GPU timings @ARROW@</a><a class="text-link" href="#story">Making the game @ARROW@</a>'
        foot='<a href="#evidence">Verification</a><a href="#build">Rebuild</a>'
        home='#home'
    content=fill(f'''
<a class="skip" href="#reading">Skip to articles</a>
<header id="home"><div class="top frame">
  <a href="{home}" aria-label="NULL//DIVINITY">@MARK@</a>
  <nav aria-label="Quick links">{nav}</nav>
</div></header>
<section class="cover" aria-labelledby="main">
<img src="{hero}" width="1152" height="648" alt="">
<div class="frame">
  <div class="eyebrow">{deck}</div>
  <h1 id="main">{title}</h1>
  <p>{description}</p>
  <div class="inline">{cta}</div>
</div>
</section>
<main class="layout frame">
<nav class="sidebar" aria-label="Contents">
  <label for="contents"><span class="sr-only">Jump to section</span>
  <select name="contents" id="contents">{options}</select></label>
  <div class="desktop">{links}</div>
</nav>
<article id="reading" class="reading">
{body}
</article>
</main>
<div class="frame"><footer class="foot">
  <small>NULL//DIVINITY &nbsp; / &nbsp; The Second Hand &nbsp; · &nbsp; 2.0</small>
  <nav aria-label="More">{foot}<a href="#home">Back to top ↑</a></nav>
</footer></div>''',{})
    return page(title+' · NULL//DIVINITY',read('book.css')+('' if guide else read('route.css')),
                content,read('book.js')+('' if guide else '\n;'+read('route.js')))
def guide(target):
    text=(game/'docs/SECOND-HAND.md').read_text().split('\n[Original route]')[0]
    text=re.sub(r' \[(?:Water, boats and recovery|Addresses and portals|The throw and the anatomy)\]\(.*?\.md\)','',text)
    groups=re.split(r'^## (.+?)\n',text,flags=re.M)[1:]
    keys=['arrival','enter','suit-controls','spoilers']
    short=['First thirty seconds','Previews & saves','Suit controls','Five chapter hints']
    menu=[];body=''
    for i,(head,part) in enumerate(zip(groups[::2],groups[1::2])):
        id=keys[i]
        menu.append((id,short[i],'The Second Hand' if i==0 else 'Spoilers' if i==3 else ''))
        tree=fragment_fromstring(rich(part),create_parent='div')
        tablewrap(tree)
        intro=''
        if i==0:intro=photo(1,'The window of Aster. Wait for the smaller hand to rise.')
        if i==3:
            for j,h in enumerate(tree.xpath('./h3')):
                link=etree.Element('a',href=stem+f'.html?chapter={16+j}',attrib={'class':'text-link'})
                link.text='Preview chapter '+str(16+j)+' ↗'
                box=etree.Element('div',attrib={'class':'inline'})
                box.append(link)
                nxt=h.getnext()
                while nxt.getnext() is not None and nxt.getnext().tag!='h3':nxt=nxt.getnext()
                nxt.addnext(box)
            body+='<details id="spoilers"><summary>Chapter 16–20 hints and both endings</summary>'+render(tree)+'</details>\n'
        else:
            body+=f'<section id="{id}"><h2>{head}</h2>{intro}{render(tree)}</section>\n'
    menu.append(('original','Original campaign',''))
    original=doc('AUDIT-GAMEPLAY.md')
    rows=original.xpath('.//table')[1].xpath('.//tbody/tr')
    assert len(rows)==15
    notes=['Use Follow to close in on the stellar seed. Wait for the prompt and absorb it.',
       'Switch to the Past at the city circuit. Divert it to drop the shield in the Present.',
       'Fire at the mirror cable in the Past. In the Present, hold Grip to catch the mirror. Match the moving socket and release on green. Pull along the rail with Grip and Follow. In the Future, align the new lens and press Use to light the gardens.',
       'Use the Present to break the exposed seal. A direct hit with a thrown piece of salvage can do it in one pass.',
       'Press Use to send a pulse. Catch the returning wave with Grip. Draw the nerve sideways, release in the gold band and follow the wave. Shift to the Future to open the pupil.',
       'Enter the Future. Stop the gate when it opens wide enough for your suit.',
       'Hold Grip to split the convoy around the column. Release to bring the skiffs together. At the breach in Aster, catch the paper bird with Grip before you rewind. Approach the slot, let go of Follow, then aim and release Grip on blue. Wait for the return signal. Now reverse the breach. Tow Aster into the updraft and let go. Sweep Fire along the scar. Freeze the pressure wave and boost through.',
       'Strafe after the sentinels lock their aim. Return fire with Grip or slip out of their age.',
       'Dive into the drop and follow the coast. Fire through the mirror as it opens. Fly ahead of Ione and pull in the plane of the orbit. Release Grip in the marked belt. Race to the far side and fire one pulse at the sail near the high point.',
       'Approach the choir in the mechanical cathedral and absorb it to restore health and strengthen your lance.',
       'Carry the two weights on separate flights. Reverse the first echo to free the second. Freeze them together in the Future. Absorb the pair and reach through the mirror.',
       'The Custodian’s three shells belong to the Past, the Future and the Present, in that order. Break the reflecting shell with a returned shot, thrown mass or a volley banked in stasis. For the volley, stop time, hold Fire, aim and resume. Keep moving as the last shell fires at your earlier positions.',
       'Press Use to take the far clock. Follow the red skiff and hold Grip on its near clock until the gap reaches 2.34 seconds. Release Grip. Fly with the spin to shift the light blue. Shoot the second image, race the light to the relay and release both hands.',
       'Fly into the event horizon. Release anything you want to leave on the near side.',
       'Near the relic, let go of Fire, Grip and Use for 6.6 seconds after the opening cue. Stay within 28 metres. Moving is fine. Wait for the harbour to fill before following Aster.']
    body+='<details id="original"><summary>Chapter 1–15 route hints</summary>'
    for j,(row,note) in enumerate(zip(rows,notes)):
        name=row.xpath('td')[1].text_content().strip()
        body+=f'<div class="route"><span class="index">{j+1:02}</span><div><h3>{esc(name)}</h3><p>{esc(note)}</p></div></div>'
    body+='</details><p class="back"><a href="#home">Back to top ↑</a></p>'
    (target/'Flight-Guide.html').write_text(frame('Flight guide','The Second Hand','How to approach Aster, use the watch and continue a saved flight. Chapter hints stay closed until you open them.',3,menu,body,True))
# All production articles are taken from the very same source as the
# release. Internal links remain navigable on a computer with no network.
catalog=[
 ('systems','Game systems','The expansion','docs/ENGINEERING.md'),
 ('bench','GPU timings','',''),
 ('evidence','Verification','',''),
 ('story','Development story','Production','HOW_IT_WAS_BUILT.md'),
 ('design','The original plan','','docs/PLAN.md'),
 ('plan','Expansion plan','','docs/SECOND-HAND-PLAN.md'),
 ('pilot','Flight guide','Flight and worlds','docs/SECOND-HAND.md'),
 ('response','Controls & combat','','docs/RESPONSE.md'),
 ('sea','The Ocean Above','','docs/ocean.md'),
 ('vault','The Archive','','docs/archive.md'),
 ('life','The Eater of Light','','docs/eater.md'),
 ('reveal','Gameplay reveal','Film and engineering','docs/REVEAL.md'),
 ('browser','Browser checks','','docs/COMPAT.md'),
 ('retention','Memory','','docs/MEMORY.md'),
 ('sound','Spatial sound','','docs/AUDIO-TEST.md'),
 ('tour','Flight verification','','docs/FLIGHT-TEST.md'),
 ('build','Rebuild & provenance','Source','BUILD-PROVENANCE.md'),
 ('credits','Media & credits','','MEDIA.md'),
 ('mechanics','Original gameplay','Original release','AUDIT-GAMEPLAY.md'),
 ('renderer','Original rendering','','AUDIT-RENDERING.md')]
def performance(src):
    rows=[line.strip().strip('|').split('|') for line in src.splitlines() if re.match(r'^\| (?:Auto|Cinematic) \|',line)]
    rows=[[v.strip() for v in row] for row in rows]
    assert len(rows)==14
    out='<div class="pacing"><h3>Where the GPU spent its time</h3><div class="inline"><label>Rendering mode</label><button data-mode="auto" aria-pressed="true">Auto</button><button data-mode="cinematic" aria-pressed="false">Cinematic</button></div><div class="budget">'
    for a,b in zip(rows[:7],rows[7:]):
        assert a[1]==b[1]
        out+=f'<div class="sample" data-auto="{a[7]}" data-cinematic="{b[7]}"><span>{a[1]}</span><i style="--value:{6*float(a[7]):.3f}%" aria-hidden="true"></i><b>{a[7]} ms</b></div>'
    out+='</div><p class="key">NVIDIA L4 · 1080p. Bar length shows the 95th percentile of GPU draw time within one 16.67 ms frame. CPU work and callback intervals are measured separately in the table below.</p><span class="sr-only" role="status"></span></div>'
    return out
def snapshots():
    return '''<div class="quick"><div class="grid">
<div><div class="figure">20 <small>chapters</small></div><div class="measure"><a href="#flight-reader">One continuous flight</a></div></div>
<div><div class="figure">348 <small>tests</small></div><div class="measure"><a href="#evidence">All passed on the release tree</a></div></div>
<div><div class="figure">3,360 <small>frames</small></div><div class="measure"><a href="#bench">14 warm GPU measurements</a></div></div>
<div><div class="figure">42 <small>credits</small></div><div class="measure"><a href="#systems-what-voyager-contributed">Voyager L4 use, 1,758 left</a></div></div>
</div><p>This edition contains original campaign and ending spoilers. You can <a href="#shore">compare the same morning on two flights</a>. Paths refer to files in the private source archive. The five complete creative briefs are in <code>PROMPTS.md</code>.</p></div>'''
def studio(target):
    files={path:key for key,_,_,path in catalog if path}
    trees={}
    for key,name,category,path in catalog:
        if not path:continue
        tree=doc(path)
        tablewrap(tree)
        for el in tree.xpath('.//*[@id]'):el.set('id',key+'-'+el.get('id'))
        trees[key]=tree
    ids={node.get('id') for tree in trees.values() for node in tree.xpath('.//*[@id]')}
    # Split the report into three first-class chapters.
    engineering=trees['systems']
    rest=fragment_fromstring('',create_parent='div')
    evidence=fragment_fromstring('',create_parent='div')
    active=None
    for node in list(engineering):
        if node.get('id')=='systems-measurements':active=rest
        elif node.get('id')=='systems-verification':active=evidence
        if active is not None:
            engineering.remove(node)
            active.append(node)
    trees['bench']=rest;trees['evidence']=evidence
    illustrations={
      'sea':(3,'A glass kite crosses the city. The live solver runs in the threatened district.'),
      'vault':(5,'A watch becomes a doorway. The room on the other side is drawn from a transformed eye point.'),
      'life':(7,'The Eater reaches for the star. A moving moon supplies the first impulse.'),
      'reveal':(1,'The opening shot. The pilot can choose whether to reply.'),
      'story':(10,'After the last choice, the world can keep moving without the pilot.')}
    body=''
    for i,(key,name,category,path) in enumerate(catalog):
        tree=trees[key]
        if not path:path='docs/ENGINEERING.md'
        first=tree[0]
        first.tag='h2'
        first.set('id',first.get('id',key+'-heading'))
        if key=='systems':first.text='Inside The Second Hand'
        if key=='bench':first.text='Performance and GPU work'
        if key=='design':first.text='The original game plan'
        for h in tree.xpath('.//h2|.//h3|.//h4'):
            if h is first:continue
            h.tag='h'+str(min(5,int(h.tag[-1])+1))
        for a in tree.xpath('.//a[@href]'):
            raw=a.get('href')
            if raw.startswith('https://') and 'github.com/' not in raw:
                a.set('rel','noreferrer');continue
            dest,_,fragment=raw.partition('#')
            file=posixpath.normpath(posixpath.join(posixpath.dirname(path),dest)) if dest else path
            k=files.get(file)
            if k:
                goal=k+'-'+fragment if fragment and k+'-'+fragment in ids else k
                a.set('href','#'+goal)
            elif raw.startswith('http://127.0.0.1:'):
                a.tag='code';a.attrib.clear();a.text=raw
            elif file=='PROMPTS.md':
                a.tag='span';a.attrib.clear();a.text='Prompt history in PROMPTS.md'
            else:
                a.tag='span';a.attrib.clear()
                if not raw.startswith('http'):a.set('title',file)
        for img in tree.xpath('.//img'):
            asset=(game/posixpath.dirname(path)/img.get('src')).resolve()
            if asset.exists():
                img.set('src',uri(asset,'image/'+('jpeg' if asset.suffix=='.jpg' else asset.suffix[1:])))
            else:img.drop_tree()
        hero=photo(*illustrations[key]) if key in illustrations else ''
        if key=='systems':hero=snapshots()
        if key=='bench':
            hero=performance((game/path).read_text())
            if (target/'GPU-Benchmark.html').is_file():
                hero+='<p><a href="GPU-Benchmark.html">Run the seven scenes on this device ↗</a></p>'
        if key=='tour':hero=flight()
        if key=='story':
            focus=tree.xpath('.//*[@id="story-the-wrong-side-of-aster"]')[0]
            focus.addnext(fragment_fromstring(compare()))
            end=tree.xpath('.//*[@id="story-keeping-the-last-gesture-honest"]')[0]
            end.getnext().getnext().addnext(fragment_fromstring(shore()))
        if key=='reveal' and (target/'Screening-Room.html').is_file():
            hero+='<p><a href="Screening-Room.html">Watch with the flight recorder ↗</a> to follow the watch and pilot inputs through each shot.</p>'
        title=tostring(first,encoding='unicode',method='html')
        tree.remove(first)
        body+=f'<section id="{key}"><div class="eyebrow">{i+1:02} &nbsp; / &nbsp; {name}</div>{title}{hero}{render(tree)}<p class="back"><a href="#home">Back to top ↑</a></p></section>'
    result=frame('Studio notes','The Second Hand','The physics of a borrowed second, the anatomy of a star eater and the work behind a 60 FPS gameplay reveal.',7,[a[:3] for a in catalog],body,False)
    check=fragment_fromstring(result.split('<body>')[1].split('</body>')[0],create_parent='div')
    allids=[a.get('id') for a in check.xpath('.//*[@id]')]
    assert len(set(allids))==len(allids),[x for x in set(allids) if allids.count(x)>1]
    assert not (missing:=[a.get('href') for a in check.xpath('.//a[starts-with(@href,"#")]') if a.get('href')[1:] not in allids]),missing
    (target/'Studio-Notes.html').write_text(result)
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--guide-only',action='store_true')
    args=parser.parse_args()
    guide(args.folder.resolve())
    if not args.guide_only:studio(args.folder.resolve())
