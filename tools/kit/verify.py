"""Read back a NULL//DIVINITY delivery and cross-check its recorded results.

Python 3.10+, no external packages. Run from a copy you trust. By default the
script checks the directory that contains it. Pass a ZIP or extracted folder
to check it instead. Data archives are read directly without extraction.
"""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
from zipfile import ZipFile
from contextlib import ExitStack

def require(ok, message):
    if not ok:
        raise ValueError(message)

def digest(src):
    h = hashlib.sha256()
    for block in iter(lambda: src.read(1024*1024), b''):
        h.update(block)
    return h.hexdigest()

def sha256(data):
    return hashlib.sha256(data).hexdigest()

def validate(read):
    def doc(name):
        return json.loads(read(name))

    report = doc('Engineering/Results.json')
    build = report['builds']
    require(report['branch']=='expansion/the-second-hand' and report['commit']!=report['original'], 'branch')
    require(report['original']=='3368693a49edcf8386f27e70ae2347b0f40f3f5b', 'original')
    require(build['source_files']==build['bundle_files_verified']==len(read('Source/files.sha256').splitlines()), 'source file count')
    release=dict((line[66:],line[:64]) for line in read('Source/release.sha256').decode().splitlines())
    require(len(release)==34 and release['dist/main.js']==build['web_js'] and release['NULL-DIVINITY.html']==build['offline'], 'release')
    require(sha256(read('Original/original.sha256'))==report['preservation']['backup_file_list_sha256'], 'production tree')
    require(report['preservation']['original_commit']==report['original'], 'original commit')
    print('Source revision  ',report['commit'],build['source_files'],'files')
    flights = []
    for name in ['retail-campaign','campaign-webkit','campaign-firefox','offline-webkit',
                 'keys','keys-loss','pad','touch']:
        flight = doc('Runs/'+name+'/report.json')
        require(flight['passed'] and not flight['errors'] and not flight['remote'], name)
        require(not flight['device']['lost'] and not flight['device']['error'], name+' WebGL')
        require(flight['visits']==list(range(flight['start'],21)), name+' order')
        require(flight['keep']==flight['stasisAfterDecision'],name+' choice')
        if name=='offline-webkit':
            require(flight['sha256']==build['offline'] and flight['offline'] and flight['httpRequests']==0, name+' bytes')
        else:
            require(flight['js']==build['web_js'], name+' script')
        if flight['start']==1:
            require(flight['bookmark']=='Continue · The First Morning', name+' reload')
            entries = flight['campaign']['entries']
            require(len(entries)==20 and entries[-1]['at']=='morning', name+' progression')
            flights.append(entries[-1]['families'])
        else:
            require(flight['unchangedCampaign'], name+' preview storage')
    require(len(flights)==4, 'complete flights')
    print('Live campaigns    3 web and 1 offline, families saved',*flights)
    print('Preview routes    4, all retained the campaign')
    for name,count in [('flight',28),('continuous',66914)]:
        flight = doc('Runs/'+name+'/report.json')
        final = flight['main']['final']
        require(flight['passed'] and not flight['errors'] and not flight['main']['incidents'], name)
        require(final['frames']==66914 and final['renders']==count, name+' frames')
        require(len(final['unlocked'])==20 and len(final['v2']['entries'])==20, name+' entrances')
        require(final['deaths']==0 and final['mortal'] and final['rescued']==2048, name+' outcome')
        require(all(final['legacy'].values()) and final['paperBird'],name+' pilots')
    print('Continuous route  66,914 draws in Chromium, all 2,048 rescued')
    legacy = doc('Runs/previous-release/report.json')
    require(legacy['passed'] and legacy['before']==legacy['after'], 'old bookmark')
    require(len(legacy['flight']['bookmarks'])==15 and legacy['extended']['last']=='second', 'migration')
    for fps in (30,60,120):
        run = doc('Runs/campaign'+str(fps)+'.json')
        require(run['final']['fps']==fps and len(run['visited'])==20 and run['final']['checkpoints']==20, 'fixed timing')
        require(not run['final']['deaths'] and run['final']['rescued']==2048, 'survivors')
    paused = 0
    for key in ('slow','stall','uneven','refresh'):
        row, = doc('Runs/cadence/'+key+'.json')
        require(row['checkpoints']==20 and not row['deaths'] and row['maxAdvanceError']<1e-8,key)
        paused += len(row['pauses'])
    require(paused==36, 'pause trials')
    pairs = doc('Runs/decisions.json')
    require(len(pairs)==256,'ending count')
    for i in range(128):
        a,b=pairs[i*2:i*2+2]
        require((a['hz'],b['hz'])==(60,30) and b['reload'] and not a['reload'],'cadences')
        require(a['mask']==b['mask']==i and not a['deaths'] and not b['deaths'],'ending state')
        require(a['choice']==('keep' if i&32 else 'give') and a['stasis']==bool(i&32),'ending clock')
        require(all(a[k]==b[k] for k in ['mask','bird','count','legacy','choice','beacon','stasis']), 'paired ending')
    comp = doc('Runs/returns/report.json')
    require(comp['passed'] and len(comp['views'])==10 and comp['js']==build['tests_js'],'shore captures')
    ref = [s['sha256'] for s in comp['views']['home']]
    for scene,series in comp['views'].items():
        require(len(series)==33 and ([s['sha256'] for s in series]==ref)==(scene in ('home','repeat')),scene)
        for frame in series:
            require(hashlib.sha256(read('Runs/returns/images/'+frame['file'])).hexdigest()==frame['sha256'],frame['file'])
            require(not frame['lost'] and not frame['glError'],frame['file'])
    comparisons = doc('Runs/returns/matched.json')['measurements']
    require(len(comparisons)==9,'matched table')
    for scene,measured in comparisons.items():
        rows = comp['views'][scene]
        count = sum(row['sha256']!=h for row,h in zip(rows,ref,strict=True))
        require(measured['changed_files']==count and (measured['max_pixels']>0)==(scene!='repeat'),scene+' measurements')
        for base,other,test in zip(comp['views']['home'],rows,measured['frames'],strict=True):
            require(base['step']==other['step']==test['step'], scene+' tick')
            require(all(base[k]==other[k] for k in ('position','aim'))==test['pose_equal'],scene+' pose')
    selected=doc('Source/shore.json')
    for moment in selected:
        for side,scene in zip(moment['sides'],('home',moment['id']),strict=True):
            pic, = [f for f in comp['views'][scene] if f['step']==moment['step']]
            require(pic['sha256']==side['sha256'],scene+' photograph')
    print('Saved histories   Unchanged v1, 256 ending flights and 330 matched pictures')
    print('Timing profiles   3 fixed, 4 uneven, 36 pauses during clock transfers')
    sweep = doc('Browsers/audit.json')
    require(sweep['bundleSha256']==build['tests_js'] and len(sweep['profiles'])==11, 'browser builds')
    require(not sweep['glErrors'] and not sweep['errors'] and sweep['pictures']==167, 'browser sweep')
    require(sum(sweep['warningCount'].values())==7, 'expected extension warnings')
    for name in sweep['profiles']:
        require(doc('Browsers/'+name+'.json')['passed'], name)
    require(len(doc('Runs/ui/results.json'))==24, 'input layouts')
    require(not doc('Runs/audio/report.json')['bad'], 'audio')
    for key in ('main','deep','route','quality'):
        require(not doc('Runs/nd-memory-'+key+'.json')['summary']['drift'], key+' resources')
    print('Render profiles   11 configurations, 167 title and gameplay checks')
    print('Input and sound   24 UI checks, Web Audio and four retention runs')
    for kind in ['disk','http']:
        for page in ['START-HERE','Flight-Guide','Screening-Room','Studio-Notes','doors']:
            test=doc('Runs/kit/'+kind+'-'+page+('' if page=='doors' else '-audit')+'.json')
            require(test['offline']==(kind=='disk') and test['passed'],page)
            require(not any(test.get(k) for k in ['remote','warnings','errors','external']),page+' requests')
            if page=='doors':
                require(len(test['navigation'])==6 and all(not d['gl'] and not d['lost'] for d in test['navigation']),page)
            elif page=='Screening-Room':
                require(len(test['profiles'])==11 and len(test['cuts'])==24,page+' cuts')
            else:
                require(len(test['profiles'])==10,page+' profiles')
            if page=='Studio-Notes':
                require(test['flight']['frames']==28 and test['shore']['pairs']==len(selected),page+' pairs')
    print('Review tools      Six entrances, 24 timeline cues,',len(selected),'pairs of ending stills')
    software = report['software']
    for logfile,n in [('baseline',261),('launch-tests',348),('source-tests',348)]:
        log = read('Logs/'+logfile+'.log').decode()
        for item,amount in [('tests',n),('pass',n),('skipped',0),('fail',0),('cancelled',0)]:
            require(f'{item} {amount}\n' in log,logfile+' '+item)
    require(software['tests']==348 and not software['failed'], 'test summary')
    print('Automated tests   261 original and 348 expansion checks passed')
    bench = list(csv.DictReader(io.StringIO(read('Engineering/GPU-timings.csv').decode())))
    require(len(bench)==14,'benchmark table')
    for mode in ('auto','cinematic'):
        d = doc('Voyager/result/bench-1-24-'+mode+'.json')
        require(d['hash']['movie.js']==build['profile'] and len(d['data'])==7,mode)
        for row,raw in zip([row for row in bench if row['quality']==mode],d['data'],strict=True):
            require(raw['steps']==240 and raw['warmup']==35 and raw['gpu']['n']==240,mode+' frames')
            require((raw['device']['w'],raw['device']['h'])==(1920,1080),mode+' size')
            require(abs(raw['fps']-float(row['fps']))<1e-5 and abs(raw['fps']-240000/raw['elapsed'])<1e-5,mode+' timing')
            require(abs(raw['gpu']['p95']-float(row['gpu_p95_ms']))<.01,mode+' GPU')
    print('NVIDIA L4         14 windows at 1080p, 3,360 timed callbacks')
    meter = doc('Engineering/Voyager.json')
    require(meter['balance_before']-meter['balance_after']==meter['allocation']['cost']['credits']==42,'billing')
    require(meter['purchased']==0 and meter['balance_after']==1758, 'balance')
    print('Voyager receipt   42 credits used, 1,758 remaining at settlement')
    takes=[]
    for series in ['1-24','2-5','6-24']:
        x=doc('Voyager/exposure/film-'+series+'-cinematic.json')
        require(x['hash']['movie.js']==build['film'], 'capture bundle')
        takes.extend(x['data'])
    film = doc('Capture/flight.json')
    require(len(takes)==len(film['shots'])==24 and len(film['events'])==276,'edit')
    for a,b in zip(takes,film['shots']):
        require(a['c']['shot']==b['shot'] and a['wrote']==b['end']-b['start'], 'take')
        for trace,key in zip(a['traces'],b['keys'],strict=True):
            require(all(trace[k]==v for k,v in key.items()),'camera')
    total = sum(take['wrote'] for take in takes)
    for name in ('master','viewing'):
        movie=doc('Engineering/'+name+'-audit.json')
        require(movie['frames']==movie['uniqueLumaSignatures']==total==5370,name)
        require(movie['fps']==60 and not movie['ptsErrors'] and movie['seconds']==89.5, name+' cadence')
    require(len(doc('Runs/reveal/telemetry.json')['samples'])==total, 'flight record')
    print('Reveal reports    24 shots, 5,370 frames, 89.5 seconds at 60 fps')
    return report

def check_edition(records,read):
    # Link the reports to the supplied binaries and every file in the source ZIP.
    with ZipFile(io.BytesIO(read('NULL-DIVINITY-Verification.zip'))) as checks:
        def data(name):
            return checks.read('Verification/'+name)
        report=validate(data)
        compiled=report['builds']
        require(records['Verify.py']==sha256(data('Verify.py')),'verifier')
        require(records['Engineering/Results.json']==sha256(data('Engineering/Results.json')),'report')
        def check_zip(name,key,root,inventory,extra=None):
            require(records[name]==compiled[key],name)
            with ZipFile(io.BytesIO(read(name))) as z:
                if key=='source_zip':
                    require(z.comment.decode()==report['commit'],'source revision')
                entries=[n for n in z.namelist() if not n.endswith('/')]
                expected={root+n:h for n,h in inventory.items()}
                require(sorted(entries)==sorted(expected),name+' members')
                for n,h in expected.items():
                    with z.open(n) as f:
                        require(digest(f)==h,n)
                if extra:
                    for n,h in extra.items():
                        require(expected[n]==h,n+' reference')
        sources={l[66:]:l[:64] for l in data('Source/files.sha256').decode().splitlines()}
        web={l[71:]:l[:64] for l in data('Source/release.sha256').decode().splitlines() if l[66:].startswith('dist/')}
        check_zip('NULL-DIVINITY-Source.zip','source_zip','NULL-DIVINITY/',sources,{
            'NULL-DIVINITY/release.sha256':sha256(data('Source/release.sha256')),
            'NULL-DIVINITY/tools/kit/verify.py':records['Verify.py'],
            'NULL-DIVINITY/art/Nautilus.glb':records['Studio/Nautilus.glb'],
            'NULL-DIVINITY/art/Nautilus.blend':records['Studio/Nautilus.blend']})
        check_zip('NULL-DIVINITY-Web.zip','static_zip','',web)
        require(records['NULL-DIVINITY-Expansion.bundle']==compiled['git_bundle'],'Git history')
        name='NULL-DIVINITY-The-Second-Hand'
        require(records[name+'.html']==compiled['offline'],'portable')
        require(records[name+'.mp4']==report['reveal']['sha256'],'master')
        require(records['Reveal-720p60.mp4']==report['reveal']['review_copy_sha256'],'viewing copy')
        require(records['Original/NULL-DIVINITY-Reveal.mp4']=='96e788c947cd5291ae2f84c92e5f7dced1f8e385fc0f75be12545bbec68c2f1e','previous master')
        old=report['preservation']
        require(records['Original/NULL-DIVINITY-GitHub-before-expansion.bundle']==old['NULL-DIVINITY-GitHub-before-expansion.bundle']['sha256'],'original history')
        require(records['Original/NULL-DIVINITY-Original-Build.zip']==old['archived_game_builds']['zip_sha256'],'old game')
        photos=json.loads(data('Engineering/stills.json'))
        require(len(photos)==10 and all(records['Stills/'+s['file']]==s['sha256'] for s in photos),'stills')
        require(all(records[l[66:]]==l[:64] for l in read('Player.sha256').decode().splitlines()),'player files')
        print('Edition           Source, web build, portable game, Git archives, original build, films and stills agree')

def inspect(path):
    with ExitStack() as stack:
        if path.is_file():
            z = stack.enter_context(ZipFile(path))
            names = z.namelist()
            require(len(names)==len(set(names)),'duplicate ZIP entry')
            manifests = [n for n in names if PurePosixPath(n).name in ('SHA256SUMS','release.sha256')]
            require(manifests, 'no embedded SHA256SUMS or release.sha256')
            manifest = min(manifests,key=lambda s:(s.count('/'),s))
            prefix = manifest[:-len(PurePosixPath(manifest).name)]
            def open_member(n):
                return z.open(prefix+n)
        else:
            path = path.resolve(strict=True)
            name = 'SHA256SUMS' if (path/'SHA256SUMS').exists() else 'Player.sha256'
            require((path/name).is_file(),'pass a distribution directory with a manifest')
            manifest = name
            def open_member(n):
                entry=(path/n).resolve(strict=True)
                require(entry.is_relative_to(path),n)
                return entry.open('rb')
        def read(n):
            with open_member(n) as src:
                return src.read()
        listing=read(PurePosixPath(manifest).name).decode()
        records={}
        for line in listing.splitlines():
            m=re.fullmatch('([a-f0-9]{64})  (.+)',line)
            require(m, 'unexpected manifest entry')
            h,n=m.groups()
            require(n not in records and not n.startswith('/') and '\\' not in n and '..' not in PurePosixPath(n).parts,n)
            records[n]=h
        if path.is_file():
            require(set(names)=={prefix+k for k in records}|{manifest}, 'unexpected or missing archive member')
        for n,h in records.items():
            with open_member(n) as f:
                require(digest(f)==h,n)
        print(f'{len(records):,} files agree with {PurePosixPath(manifest).name}')
        if 'Runs/decisions.json' in records:
            validate(read)
        if 'NULL-DIVINITY-Verification.zip' in records:
            check_edition(records,read)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path',nargs='?',type=Path,default=Path(__file__).resolve().parent)
    args=parser.parse_args()
    inspect(args.path)
    print('Readback passed. This checks stored results, without rerunning the game or decoding the movies.')
