"""Stereo edit of original in-game recordings and the browser Foley mix.
Run from the repository root with the directory containing suit.wav and
flight.json. There are no image assets, film sounds or external music.
"""
import argparse, json, math, subprocess as sp
from pathlib import Path
import numpy as np
from scipy import ndimage,signal

p=argparse.ArgumentParser()
p.add_argument('directory',type=Path)
p.add_argument('--foley',type=Path)
arg=p.parse_args()
root=arg.directory
cut=json.loads((root/'flight.json').read_text())
hz=48000
n=int(cut['frames']*hz/60)
def read(path):
    return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','2','-ar',str(hz),'-f','f32le','-']),'<f4').reshape((-1,2))
def db(x):
    return 20*np.log10(np.maximum(x,1.e-8))
def gain(x):
    return np.power(10.,np.asarray(x)*.05)
def meter(data):
    res=sp.run(['ffmpeg','-hide_banner','-f','f32le','-ac','2','-ar',str(hz),'-i','pipe:0',
        '-af','ebur128=peak=true','-f','null','-'],input=data.astype('<f4').tobytes(),check=True,stderr=sp.PIPE)
    report=res.stderr.decode().split('Summary:')[-1].split()
    return {field:float(report[report.index(field)+1]) for field in ('I:','LRA:','Peak:')}
def curve(keys,frames=n):
    t=[item[0]*hz for item in keys]
    return gain(np.interp(np.arange(frames),t,[item[1] for item in keys]))[:,None].astype(np.float32)

fx=read(arg.foley or root/'suit.wav').copy()
assert len(fx)==n
music=np.zeros_like(fx)
def piece(name,where,until,offset,level,up,down):
    lo=round(hz*where)
    hi=round(hz*until)
    start=round(hz*offset)
    a,b=round(hz*up),round(hz*down)
    s=read(Path('assets')/(name+'.mp3'))[start:start+hi-lo].copy()
    assert len(s)==hi-lo
    s[:a]*=np.sin(np.linspace(0,math.pi/2,a))[:,None]
    s[-b:]*=np.cos(np.linspace(0,math.pi/2,b))[:,None]
    s*=gain(level)
    music[lo:hi]+=s

# All cues below are the game's own original recordings. Keep the weight
# of the suit and clocks in the foreground. The sustained note under the
# housing release resolves on the new world clock in both edits.
if n==86*hz and cut['shots'][0]['id']=='scan':
    # EXTENDED. Pull the second light path out of the live receiver.
    # Rest the score under the first reply, then let the wind-up come
    # to a stop at the cut from the weight to Vesper.
    piece('umbra',0,3.95,10.12,-4.4,.083,.94)
    piece('spring',2.95,11.26,9.45,1.06,.63,1.21)
    piece('vesper',9.22,17.54,63.78,-3.82,.78,1.44)
    # Carry the descent across the surface. Submerge the ensemble on
    # stasis (27.05 s), exposing the change of direction at 29.53 s.
    piece('strata',15.42,35.89,13.80,-6.74,1.58,1.26)
    piece('ledger',34.16,44.95,33.44,-1.30,1.17,1.56)
    # The long gill shot gets a single unbroken pulse. Sustain the bass
    # through the artillery and into the two generations of light.
    piece('heart',43.82,63.85,.82,-7.76,.88,1.97)
    piece('umbra',61.61,79.56,95.90,-5.78,1.93,1.01)
    # Separate the mirrored clock from daybreak. The final attack on the
    # piano answers the grip at 80.9 s, then let the last partial decay.
    piece('east',78.61,86,40.81,2.16,1.38,1.83)
    music*=curve([(0,-1.7),(.63,.75),(2.55,0),(3.33,-5.2),(4,-3.41),(5.22,-.39),
        (7.12,.17),(7.58,-1.42),(8.19,.12),(9.58,-.95),(9.88,-3.44),(10.44,.77),
        (11.68,-.51),(13.96,-.32),(14.3,-3.18),(15.36,.34),(17.85,-.48),
        (19.02,.36),(21.4,-.89),(23.42,-.26),(25.72,1.43),(27,1.04),(27.18,-9.08),
        (29.03,-8),(29.95,-1.22),(31.54,.47),(33.48,-2.09),(34.2,.17),(36.4,-.21),
        (38,.09),(39.22,-2.3),(39.89,.08),(41.61,.13),(42.48,-2.13),(43.08,-.17),
        (44.33,-2.11),(45.46,.55),(48.31,-1.82),(48.9,-.33),(51.5,.34),(51.72,-3.1),
        (52.43,.27),(54.71,.2),(55.36,-3.33),(56.95,-1.31),(58.69,.29),(59.4,-1.13),
        (60.42,.87),(62.4,-1.07),(62.58,-4.57),(63.27,-.89),(64,.51),(66.77,.56),
        (68.66,-1.16),(69.43,-4.91),(70.06,-2.42),(71.47,.54),(74.53,1.1),
        (75.77,.27),(76.5,-.78),(77.9,.28),(78.38,-2.28),(79.27,-8.36),
        (80.02,-.3),(81.94,.78),(84.66,.6),(85.92,-8),(86,-80)])
    fx*=curve([(0,.22),(.9,1.72),(2.69,2.41),(3.52,1.1),(4.2,3.77),(6.4,3.59),
        (7.81,.19),(9.71,-.43),(10.47,1.27),(12.55,.69),(14.22,-1.33),(16.62,1.14),
        (18.4,1.62),(23.67,.3),(25.52,1.17),(27,2.06),(27.29,.6),(29.46,2.46),
        (31.16,1.74),(33.6,.75),(35.14,1.37),(37,.39),(39.3,.87),(41.72,2.44),
        (43.69,1.39),(45.48,2.28),(47.33,1.68),(48.3,-.43),(50.11,.3),(51.71,-1.43),
        (54,.9),(55.31,2.68),(57.6,1.26),(59.39,.67),(60.95,0),(62.41,-1.06),
        (64.26,1.46),(66.52,2.14),(68.81,.46),(69.48,-.59),(71.12,1.48),(74.08,2.08),
        (75.51,.29),(77.29,1.57),(78.51,.23),(79.56,2.69),(81.75,2.04),(83.68,2.47),
        (84.76,.58),(85.62,-8.6),(86,-83)])
elif n==30*hz and cut['shots'][0]['id']=='scan':
    # A fresh mix for the short reel. On the drop into the water the
    # metal is replaced by filtered strings. Let the wave stop the score.
    piece('umbra',0,3.85,10.18,-3.46,.095,.87)
    piece('spring',2.40,6.91,10.26,.85,.97,1.14)
    piece('strata',5.54,13.86,19.08,-6.46,.9,1.44)
    piece('ledger',12.4,17.86,31.85,-1.27,.94,.86)
    piece('heart',16.59,22.94,38.79,-6.24,.62,.71)
    piece('umbra',21.93,28.64,103.75,-5.86,1.01,.86)
    piece('east',27.37,30,42.14,1.8,.68,1.03)
    music*=curve([(0,-2),(.54,.2),(2.79,0),(3.16,-5.8),(4.23,-1),(6,.84),
        (8.4,.2),(9.14,1),(9.29,-9),(11.46,-8.1),(11.95,.62),(13.25,.69),
        (14.1,-2),(15.87,.33),(17.35,1.3),(20.8,-.47),(21.36,2.1),(22.23,.37),
        (23.16,-4),(23.96,1.15),(25.52,.54),(25.87,-3.87),(27.36,-1.6),
        (28.01,1.14),(29.62,.1),(30,-83)])
    fx*=curve([(0,1),(.9,1.9),(2.57,1.09),(3.29,3.91),(5.13,3.68),(6.1,1.4),
        (8,1.02),(9.92,1.86),(11.6,2.41),(13.83,1.2),(15.7,2.6),(16.96,1.9),
        (17.81,2.6),(20.41,.24),(21.39,1.2),(23.58,2.14),(24.95,1.7),(26.12,2.37),
        (27.09,2.1),(28,1.49),(29.65,-.54),(30,-84)])
elif n==15*hz and cut['shots'][0]['id']=='scan':
    # The teaser goes straight from the ticking instrument to the return
    # of the flood. Keep the lead up to the throw continuous.
    piece('spring',0,5.14,8.91,1.18,.071,.92)
    piece('heart',4.08,10.21,61.65,-6.6,.89,.71)
    piece('umbra',9.31,13.03,102.92,-5.74,.74,.85)
    piece('east',12.18,15,42.17,1.91,.70,1.12)
    music*=curve([(0,-1.53),(.48,1.42),(2.32,1),(2.72,-4.3),(4.26,-1.2),
        (4.61,-7),(5.43,-6.65),(5.82,.4),(7.49,.1),(8.62,1.32),(9.75,.53),
        (10.45,-4.58),(11.29,.82),(12.41,-1.52),(12.71,.27),(14.08,.3),(15,-83)])
    fx*=curve([(0,1.19),(2,1.36),(2.93,3.26),(4.45,2.5),(5.62,3.04),(6.71,2.3),
        (8.56,.68),(9.18,1.93),(10.12,1),(11.2,1.7),(12.6,1.26),(14.31,.82),(15,-84)])
elif n==90*hz:
    # The first chime falls between the two backward ticks. Avoid a big
    # orchestral hit until the instant the armature throws off its weight.
    piece('spring',0.,7.53,5.36,2.0,.39,1.09)
    piece('vesper',5.54,22.51,47.96,-4.55,.83,2.41)
    piece('strata',19.74,36.11,13.21,-3.93,1.72,2.04)
    piece('ledger',33.33,43.5,5.61,.59,.95,1.97)
    # Cut the long low onset across the red cell, keeping the whole
    # capture, throw and strike around the slingshot in a single shot.
    piece('heart',41.01,53.87,.24,-4.32,.49,1.62)
    piece('heart',51.34,60.73,73.,-3.85,1.52,1.91)
    # Close the orchestral rise as the hand answers, then let daylight
    # come in at 83.4 s. The last breath belongs to the player.
    piece('umbra',58.52,80.64,94.85,-3.83,1.88,1.56)
    piece('east',79.37,90,39.06,2.61,1.29,2.24)
    music*=curve([(0,-4.6),(.72,-2),(3.02,0),(6.01,-1.15),(6.48,-1.4),(8.,0),
        (10,.85),(12.41,-1.61),(16.4,-.28),(19.23,.54),(21.67,-.66),(23.46,.89),
        (26.61,.44),(27.66,.19),(27.88,-6.5),(29.3,-5.1),(30.07,-.42),(31.62,0),
        (33.59,1.2),(34.99,.37),(40.51,.4),(41.81,-1.7),(44.08,-1),(45.95,0),
        (47.64,-1.57),(48.53,-.45),(50.65,0),(53.14,-.21),(53.28,-3.6),(54.96,-1.9),
        (55.24,.31),(57.9,0),(59.96,-.82),(62.33,.5),(65.79,-.74),(66.18,-2.14),
        (66.5,-6.21),(68.88,-4.4),(69.95,.38),(73.1,.46),(74.11,-1.6),
        (76.6,.41),(77.21,-3.1),(79.18,-2.89),(79.84,-4.8),(80.8,.41),
        (82.92,-.32),(83.96,1.08),(88.6,.46)])
    fx*=curve([(0,-.5),(.68,-.8),(1.29,3.31),(3.89,3.94),(4.3,.42),(7.11,-.89),(8.77,-.4),
        (12.41,-2),(14.02,-2.11),(16.32,-.6),(19.49,.28),(23.21,1.17),(25.81,1.05),(27.78,.2),
        (30.12,1.51),(32.93,2.12),(36.93,1.18),(40.67,1.27),(42.76,1.02),(46.91,.21),
        (50.05,1),(52.36,-.99),(54.99,-.94),(57.28,-1.04),(60.44,1.28),(63.56,2.68),
        (65.99,-.86),(67.,-.17),(69.67,2.21),(71.64,1.43),(74.45,2.85),(76.53,.89),
        (77.17,2.52),(80.42,1.71),(84,3),(87.17,2),(88.97,-6),(90,-77)])
elif n==192*hz:
    piece('spring',0,13.4,5.37,2.83,.32,1.66)
    piece('vesper',11.34,30.72,36.53,-4.11,1.82,2.27)
    piece('pelagos',28.18,46.84,42.26,-3.52,1.25,1.99)
    piece('strata',45.43,70.54,8.16,-3.93,1.73,2.18)
    piece('parallax',67.86,83.3,12.11,1.37,2.07,1.92)
    piece('ledger',81.52,90.25,5.84,1.04,1.03,2.15)
    piece('heart',87.71,109.24,.12,-4.79,.54,1.79)
    piece('heart',107.31,126.24,67.42,-4.07,1.78,1.53)
    piece('umbra',123.44,159.68,82.23,-4.96,2.53,2.28)
    piece('parallax',156.36,170.67,36.34,1.26,1.02,2.31)
    piece('east',167.72,192,29.16,1.8,1.01,2.48)
    keys=[(0,-3.75),(.95,-1),(3.96,0),(5.59,-1.57),(6.87,0),(12.59,-.9),
        (18,.35),(21.04,-1.2),(23.74,0),(30.4,-.78),(37.9,.4),(45.91,-.3),
        (52,.23),(55.48,-.2),(56.2,-6.22),(57.95,-5),(58.6,-.5),(63.45,.4),
        (70,-.45),(75,.4),(79,1.2),(83,-.27),(88.4,-1.6),(91.45,0),
        (96.17,-1.4),(97.63,-.1),(100,.1),(107,-.72),(112,.11),
        (117.4,-.4),(117.89,-4.3),(119.6,-3.41),(120,.14),(123.5,-.11),
        (130,.24),(138.6,.14),(140.7,-.6),(141.68,-4.9),(145.62,-3.6),
        (146.45,0),(151.59,.22),(153.53,-2.11),(155.5,-1.16),(157,0),(158,-.35),(159,-.92),(160.93,-2.5),
        (162.16,-2.7),(163.88,.1),(164.75,-3.67),(166.05,.5),(169.16,.3),(178,.3),(184,1.17),(190,.4)]
    music*=curve(keys)
    fx*=curve([(0,-.6),(1,1.5),(4.6,3.3),(5.38,.1),(11,.31),(18,-1.4),(26,-1.12),
        (37,.4),(46,.7),(50,1.4),(57,1.9),(63,1.07),(70,1.6),(78,.48),
        (88,1.63),(92,.15),(97,-.38),(103,1.41),(109,0),(118,-.7),(123,-.57),
        (126,1.65),(132,.13),(138,2.31),(141,-.18),(142,.2),(146,1.67),(153,2.66),
        (157,1.14),(158,1.92),(160,1.37),(162,2.32),(165,2.67),(168,1.99),
        (169,1.14),(175,2.46),(182,1.57),(187.6,2.5),(190,-1.1),(192,-75)])
elif cut['shots'][0]['id']=='mirrors':
    # One uninterrupted flight. Use the Photon Sea recording at its native
    # speed, then let the expansion's closing music meet the receiver.
    piece('umbra',0,120.5,0,-5.14,1.43,4.98)
    piece('east',117.46,135.41,35.43,2.27,3.81,3.87)
    # As the receiver opens, the recorded performance slows to the clocks.
    # Fall back to the diegetic clicks before the two carriers reunite.
    piece('parallax',131.58,173.96,8.56,1.12,3.19,3.76)
    piece('east',169.40,n/hz,42.07,2.41,3.41,2.62)
    music*=curve([(0,0),(22.6,-.31),(23.7,-5.48),(26.52,-4.4),(27.41,0),
         (44,.42),(58,-2.46),(66,-1.21),(74,-.4),(75.4,-5.21),(79.26,-5.27),
         (81.2,-.1),(91,.38),(98,-1.14),(105,0),(118,0),(123.7,-2),(125.9,.29),(131,.38),
         (138,-.7),(139.92,-5.32),(143.1,-4.14),(145,.37),(157,1.08),(164,.06),
         (166,-2),(169,-.82),(170,-4.8),(173,-4.8),(175,.49),(181,.57)])
    fx*=curve([(0,-1.2),(2.34,1.16),(23,.41),(36,1.42),(45.2,2.58),(74.2,1.52),
         (75.1,.05),(83.2,2.32),(107,2.19),(122,3.06),(126,.89),(132.86,.46),
         (138,1.35),(142,2.13),(149,.68),(156,1.01),(160,2.18),(167,1.23),
         (170,2.55),(176,3.71),(180,2.45),(183.2,.72),(n/hz,-84)])
else:
    raise RuntimeError('No synchronized music edit for this reel')
fx[:700]*=np.linspace(0,1,700)[:,None]
# Continuous side-chain, same gain both channels. Leave attack detail intact.
power=np.mean(fx**2,axis=1)
level=db(np.sqrt(np.maximum(ndimage.uniform_filter1d(power,hz//9),0.)))
duck=gain(-np.clip((level+27.)*.255,0,2.37))
premix=fx+music*duck[:,None]
hp=signal.butter(2,27,'highpass',fs=hz,output='sos')
premix=signal.sosfilt(hp,premix,axis=0)
input_level=meter(premix)
def limit(boost):
    mixed=premix*gain(boost)
    # 6.5 ms lookahead and a smooth 96 ms release, keyed to the louder ear.
    peak=ndimage.maximum_filter1d(abs(mixed).max(axis=1),size=493,origin=-86)
    required=np.minimum(1.,gain(-1.92)/np.maximum(1e-8,peak))
    knee=ndimage.minimum_filter1d(required,241)
    release=signal.lfilter([.000222],[1,-.999778],1-knee)
    trim=ndimage.uniform_filter1d(np.minimum(knee,1-release),211)
    return mixed*trim[:,None],float(db(trim.min()))

boost=-14.85-input_level['I:']
master,drop=limit(boost)
level=meter(master)
master,drop=limit(boost+(-14.85-level['I:']))
level=meter(master)
data=dict(duration=n/hz,samples=n,pre=input_level,master=level,limit_db=round(drop,2),rms=[float(db(np.sqrt(np.mean(master[:,ch]**2)))) for ch in [0,1]])
print(json.dumps(data))
assert level['Peak:']<=-.9 and -15.8<level['I:']<-13.83 and np.isfinite(master).all()
(root/'sound.json').write_text(json.dumps(data,indent=1)+'\n')
sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(hz),'-ac','2','-i','pipe:0',
    '-c:a','pcm_s24le',str(root/'release.wav')],input=master.astype('<f4').tobytes(),check=True)
