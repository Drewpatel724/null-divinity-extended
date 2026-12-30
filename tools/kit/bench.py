"""Build an offline WebGL performance check using the local test renderer and film driver."""
from make import game,page,read,uri,wordmark
from pathlib import Path
import argparse,base64,hashlib,json,re,subprocess

def digest(src):
    return hashlib.sha256(src.read_bytes()).hexdigest()

def make_player():
    web=game/'test-web'
    js=(web/'main.js').read_text()
    assert '__FIXED__' in js and '.sampler' in js
    media=set()
    def texture(match):
        asset=web/match[1]
        media.add(match[1].split('-')[0])
        return uri(asset,'image/webp')
    js=re.sub(r'\./([a-z]+-[A-Z0-9]{8}\.webp)',texture,js)
    assert media=={'firmament','drops','tide','air'}
    # The opening sound prefetch also runs on a silent diagnostic page.
    # Use the portable source path with zero audio bytes and no network.
    js,n=re.subn(r'\./[a-z]+-[A-Z0-9]{8}\.mp3', 'data:audio/mpeg;base64,', js)
    assert n==19
    css=re.sub(r'url\([^)]*\)', 'none', (web/'main.css').read_text())
    html=(web/'index.html').read_text()
    html=re.sub(r'<link rel="(?:stylesheet|preload|license)"[^\n]*?>\s*(?=\n)', '', html)
    html=html.replace('</head>',security_meta(),1)
    prelude=('<script>window.__FIXED__=true;window.flightOptions=__FLIGHT_OPTIONS__;'
             'Object.defineProperty(navigator,"xr",{value:undefined});'
             'Object.defineProperty(document,"fullscreenEnabled",{value:false});</script>')
    assets='<style>'+css+'body{pointer-events:none}#boot{visibility:hidden}#hud{display:none!important}</style>'
    html=html.replace('<!--SKIN-->',assets)
    recorder=subprocess.check_output([
        str(game/'node_modules/.bin/esbuild'),'tools/reveal/record.ts','--target=es2021',
        '--bundle','--minify','--log-level=warning','--tsconfig-raw={"compilerOptions":{"paths":{"three":["./tools/full-flight-math.ts"]}}}'
    ],cwd=game).decode('utf8')
    scripts=prelude+''.join('<script>'+text.replace('</script','<\\/script')+'</script>'
                            for text in [js,recorder,read('bench-frame.js')])
    html,n=re.subn('<script defer src="./main.js"></script>',lambda _:scripts,html)
    assert n==1 and 'href="./' not in html and '<script src="' not in html
    return base64.b64encode(html.encode()).decode(),digest(web/'main.js'),hashlib.sha256(recorder.encode()).hexdigest()

def security_meta():
    # Template and scripts stay inside a storage-isolated frame.
    return '<meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; img-src data: blob:; media-src data:; script-src \x27unsafe-inline\x27; style-src \x27unsafe-inline\x27"><!--SKIN--></head>'

def prepare(target):
    film=json.loads((game/'tools/reveal/cuts.json').read_text())
    positions=[1,2,7,14,18,22,24]
    scenes=[c for c in film if c['shot'] in positions]
    assert [x['shot'] for x in scenes]==positions
    table=[list(map(str.strip,line.strip('|').split('|'))) for line in (game/'docs/ENGINEERING.md').read_text().splitlines()
           if line.startswith(('| Auto |','| Cinematic |'))]
    assert len(table)==14
    for i,c in enumerate(scenes):
        c['chapter']=16+['second','ocean','archive','eater','morning'].index(c['id'])
        c['short']=table[i][1]
        c['reference']={}
        for j in [i,i+7]:
            row=table[j]
            assert row[1]==c['short'] and int(row[2])==c['start']
            c['reference'][row[0].lower()]={'fps':float(row[3]),'p95':float(row[4]),'gpu95':float(row[7]),'worst':float(row[5]),'cold':float(row[8])}
    template,source,recorder=make_player()
    body=read('bench.html').replace('@MARK@',wordmark()).replace('@OCEAN@',uri(game/'media/second-hand-03.jpg','image/jpeg'))
    data={'scenes':scenes,'diagnostic':source,'recorder':recorder}
    script='const record='+json.dumps(data,ensure_ascii=False)+', flight="'+template+'";\n'+read('bench.js')
    target.mkdir(parents=True,exist_ok=True)
    dest=target/'GPU-Benchmark.html'
    dest.write_text(page('Flight benchmark · NULL//DIVINITY',read('bench.css'),body,script))
    print(dest.name,dest.stat().st_size,digest(dest))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target',type=Path)
    prepare(parser.parse_args().target.resolve())
