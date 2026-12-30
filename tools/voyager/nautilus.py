"""Author and export the tide counterweight as Blender mesh data. No rendering.

blender -b --factory-startup --python-exit-code 1 --python tools/voyager/nautilus.py -- /tmp/tide-clock
blender -b scene.blend --python-exit-code 1 --python tools/voyager/nautilus.py -- /tmp/packed --export
The two shells use identical control points. The master has denser rims,
recessed fasteners and segmented copper windings. The ocean light uses a
smaller cut of the same instrument. No external files or add-ons.
"""
from pathlib import Path
import bpy, sys, math, struct, json, time
from math import cos,sin,pi,sqrt,tau
from mathutils import Vector
from array import array

begin=time.monotonic()
args=sys.argv[sys.argv.index("--")+1:]
folder=Path(args[0])
folder.mkdir(parents=True,exist_ok=True)
palette=[
 ('Abyss enamel',.012,.028,.039,.79,.265,0),
 ('Rolled bronze',.47,.169,.049,.895,.328,0),
 ('Salt gold',.98,.523,.145,.917,.201,0),
 ('Whalebone',.922,.786,.612,.255,.309,0),
 ('Celadon glass',.078,.947,1.,.89,.218,1.24),
 ('Incandescent lumen',1.,.405,.067,.73,.24,1.98),
 ('Hardened silver',.417,.52,.567,.923,.176,0),
 ('Black glass',.016,.041,.046,.974,.102,0),
]
def material(spec):
    name,r,g,b,m,s,power=spec
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(r,g,b,1)
    mat.metallic=m
    mat.roughness=s
    mat.use_nodes=True
    node=mat.node_tree.nodes.get('Principled BSDF')
    if node:
        node.inputs['Base Color'].default_value=(r,g,b,1)
        node.inputs['Metallic'].default_value=m
        node.inputs['Roughness'].default_value=s
        if power:
            node.inputs['Emission Color'].default_value=(r,g,b,1)
            node.inputs['Emission Strength'].default_value=power
    return mat

def shell(name,detail,materials):
    xyz=[]
    faces=[]
    info=[]
    def vert(p):
        xyz.append(p)
        return len(xyz)-1
    def face(q,mat):
        faces.append(q)
        info.append(mat)
    # Sweep oriented profiles. The common longitudinal parameter increases
    # counterclockwise viewed from +Z. Latitudinal parameter points north.
    def connect(prev,ring,mat,flip=False):
        for j in range(-1,len(ring)-1):
            q=(prev[j],prev[j+1],ring[j+1],ring[j])
            face(q[::-1] if flip else q,mat)
    def spherical(a,w,r):
        return (r*cos(w)*cos(a),r*cos(w)*sin(a),r*sin(w))
    def turning(profile,n):
        start=prev=None
        for r,z,id in profile:
            ring=[vert((r*cos(tau*i/n),r*sin(tau*i/n),z)) for i in range(n)]
            if prev is not None:connect(prev,ring,id)
            else:start=ring
            prev=ring
        connect(prev,start,profile[0][2])
    def band(r,z,t,d,m,n):
        prof=[]
        for j in range(d):
            w=tau*j/d
            prof.append((r+t*cos(w),z+t*sin(w),m))
        turning(prof,n)
    # Profile of a cut chamber. Straight paired edges, a long curved spine,
    # and a shallow, centred inlay following the migrating meridian.
    for row,k in enumerate([8,12,16,12,8]):
        w0=([-.988,-.606,-.215,.215,.606])[row]
        w1=([-.606,-.215,.215,.606,.988])[row]
        for j in range(k):
            a0=tau*(j+.5)/k+row*.273
            def chart(u,v,dr=0.):
                # Spiral, with a cusp which changes handedness at the equator.
                w=w0+(w1-w0)*v
                a=a0+tau/k*(u-.5)+.441*w+.071*math.sin(v*pi)
                d=1.275+.041*cos(pi*(u-.46))+.034*sin(pi*v)+dr
                return spherical(a,w,d)
            edge=[(.147,.0),(.47,.0),(.896,.0),(1.,.157),(1.,.50),(1.,.836),
                  (.842,1.),(.481,1.),(.083,1.),(.0,.837),(.0,.519),(.0,.119)]
            if detail==0:edge=[edge[i] for i in [0,2,3,5,6,8,9,11]]
            def plate(border,cx,cy,profile,close):
                prev=None
                for scale,dr,id in profile:
                    ring=[vert(chart(cx+(u-cx)*scale,cy+(v-cy)*scale,dr)) for u,v in border]
                    if prev is not None:connect(prev,ring,id)
                    prev=ring
                if close>=0:
                    center=vert(chart(cx,cy,profile[-1][1]))
                    for i in range(-1,len(prev)-1):
                        face((prev[i],prev[i+1],center),close)
            enamel=3 if (j+2*row)%4==0 or row==2 and j%2==1 else (0 if row!=2 else 1)
            profile=[(.869,-.113,7),(.975,-.043,0),(.953,.003,1),(.917,.016,2),
                     (.812,.011,2),(.79,.004,0),(.69,.021,enamel),(.32,.057,enamel)]
            if not detail:profile=[profile[i] for i in [0,2,4,7]]
            plate(edge,.5,.5,profile,enamel)
            if not detail:continue
            # The golden pointer is slotted underneath a small blue rivet.
            motif=[(.195,.357),(.715,.413),(.814,.497),(.69,.572),(.386,.698),(.234,.666),(.515,.518)]
            plate(motif,.522,.511,[(1.05,.027,0),(1.012,.064,1),(.84,.079,2)],2)
            u,v=.687,.493
            rim=[(u+.074*cos(tau*x/8),v+.094*sin(tau*x/8)) for x in range(8)]
            plate(rim,u,v,[(1.08,.06,2),(1.,.102,0),(.657,.107,6),(.583,.093,7)],4 if (j+row)%3 else 5)
            for side in [-1,1]:
                # Two paired combs catch the light at the breaks in the enamel.
                if row not in (1,3) and j%3:continue
                y=.5+side*.254
                edge2=[(.31,y-.031),(.55,y-.031),(.67,y+.02),(.35,y+.023)]
                plate(edge2,.49,y,[(1.,.015,7),(.858,.06,1)],2)
    # The instrument has an open throat. The interior bronze bands stop
    # before the poles so the live core and not a painted dot shows through.
    n=112 if detail else 48
    prof=[]
    for i in range(23 if detail else 13):
        w=-1.021+2.042*i/(22 if detail else 12)
        prof.append((1.206*cos(w),1.206*sin(w),7))
    for i in range(9):
        w=1.021-2.042*i/8
        prof.append((1.149*cos(w),1.149*sin(w),0))
    turning(prof,n)
    for s in (1,-1):
        prof=[(.712,.933,0),(.749,1.086,1),(.706,1.128,2),(.639,1.139,1),(.624,1.161,2),
              (.616,1.186,7),(.594,1.20,1),(.565,1.211,2),(.494,1.202,1),(.466,1.168,2),
              (.454,1.117,6),(.478,1.068,0),(.492,1.011,4),(.519,.957,1)]
        if not detail:prof=prof[1::2]
        if s<0:
            prof=[(a,-b,prof[(i+1)%len(prof)][2]) for i,(a,b,c) in enumerate(prof)][::-1]
        turning(prof,n)
        band(.521,s*1.204,.017,6 if detail else 4,5,n)
        if detail:
            band(.68,s*1.148,.017,6,0,n)
            band(.694,s*1.144,.0066,5,2,n)
            for j in range(32):
                a=tau*j/32
                t=.045 if j%4==0 else .025
                h=.019 if j%4==0 else .009
                cx=.572
                prev=None
                for z,scale,mat in [(1.176,1.,0),(1.22,1.,1),(1.234,.85,2)]:
                    ring=[]
                    for x,y in [(-t,-h),(t,-h),(t,h),(-t,h)]:
                        r=cx+x*scale
                        ring.append(vert((cos(a)*r-s*sin(a)*y*scale,sin(a)*r+s*cos(a)*y*scale,s*z)))
                    if prev:connect(prev,ring,mat)
                    prev=ring
                face(tuple(prev),5 if j%4==0 else 6)
    # Braided windings rise from the steel socket and dive into the next
    # valley. Their paths follow the interstices of the chamber seams.
    for z in [-.606,-.215,.215,.606]:
        r=1.292*cos(z)
        if detail:
            for side in [-1,1]:
                band(r-.007,1.292*sin(z)+side*.016,.012,5,2 if side>0 else 1,n)
        band(r,1.292*sin(z),.013,5 if detail else 3,4,n)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(xyz,[],faces)
    for m in materials:mesh.materials.append(m)
    for i,f in enumerate(mesh.polygons):
        f.material_index=info[i]
        f.use_smooth=True
    if mesh.validate(verbose=True):raise ValueError('Invalid face')
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj['master']=bool(detail)
    obj['units']='metres'
    obj['chambers']=56
    return obj

def export(obj,path):
    mesh=obj.data
    mesh.calc_loop_triangles()
    idx={}
    vertices=[]
    faces=[]
    for t in mesh.loop_triangles:
        corners=[]
        for v in t.vertices:
            sig=v,t.material_index
            if sig not in idx:
                idx[sig]=len(vertices)
                point=mesh.vertices[v]
                pos=point.co
                n=point.normal
                assert .99<n.length<1.01
                vertices.append((*pos,*n,t.material_index))
            corners.append(idx[sig])
        faces.extend(corners)
    assert len(vertices)<65536
    with path.open('wb') as f:
        f.write(struct.pack('<2I',len(vertices),len(faces)//3))
        for p in vertices:f.write(struct.pack('<6fI',*p))
        f.write(array('I',faces).tobytes())
    return dict(name=obj.name,vertices=len(vertices),triangles=len(faces)//3,bytes=path.stat().st_size)

if '--export' not in args:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials=[material(m) for m in palette]
    for detail in [0,1]:
        obj=shell('Nautilus · '+('chambers' if detail else 'distance'),detail,materials)
        if detail:
            obj.select_set(True)
            bpy.context.view_layer.objects.active=obj
        else:
            obj.hide_render=True
            obj.hide_viewport=True
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'scene.blend'),compress=True)
manifest=[]
for obj in sorted(bpy.context.scene.objects,key=lambda o:o.get('master',False),reverse=True):
    if obj.type=='MESH':
        manifest.append(export(obj,folder/('master.raw' if obj['master'] else 'far.raw')))
assert len(manifest)==2
if '--glb' in args:
    master=next(obj for obj in bpy.context.scene.objects if obj.get('master',False))
    for obj in bpy.context.selected_objects:obj.select_set(False)
    master.select_set(True)
    bpy.context.view_layer.objects.active=master
    bpy.ops.export_scene.gltf(filepath=str((folder/'Nautilus.glb').resolve()),
                              export_format='GLB', use_selection=True, export_materials='EXPORT',
                              export_normals=True,export_cameras=False,export_lights=False)
print(json.dumps(dict(version=bpy.app.version_string,meshes=manifest,seconds=time.monotonic()-begin)))
