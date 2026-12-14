"""Final plates, loop studies, print masters and reduced proofs."""
import argparse
import json
import statistics
import numpy as np
from PIL import Image
from render import OUT, packing, picture, save
from forms import form

# Front, three-quarter, reverse, tall. Degrees in object X, Y, Z order.
ART = {
    'A': (6,1,12,[(-28,14,-30),(-45,8,10),(2,44,-17),(-16,-16,55)]),
    'B': (10,5,54,[(-20,-28,23),(-37,6,34),(-6,21,-16),(-20,-24,94)]),
    'C': (17,2,48,[(0,0,30),(7,-19,27),(-41,18,-32),(7,-19,112)])
}
PLATES = {'square':(3200,3200),'wide':(3840,2160),'tall':(2400,3200)}
FRAMES=144
MOVIE=(1152,960)


def options(k,cam=0,t=0,cinema=False):
    i,v,q,views=ART[k]
    c=np.array(views[cam],dtype=float)
    if cinema:
        c+=np.array({'A':[2,3,0],'B':[0,0,0],'C':[-4,3,0]}[k])*np.sin(t*np.pi*2)
    return dict(idx=i,variant=v,freq=q,camera=c,palette=5,t=t,fill=.818)


def framing(k):
    # One fixed field of view for the loop. No pulsing auto-fit or scale drift.
    lows,highs=[],[]
    i,v,_,_=ART[k]
    for j in range(24):
        t=j/24
        mesh=form(i,t,1,v)
        points=packing(mesh,options(k,0,t,True)['camera'])[0][:,:3]
        lows.append(points.min(axis=0))
        highs.append(points.max(axis=0))
    a,b=np.min(lows,axis=0),np.max(highs,axis=0)
    return (a+b)/2,b-a


def frame(k,t,box,size=MOVIE,info=None):
    return picture(**options(k,0,t,True),fixed=box,dims=size,info=info)


def print_plate(k,aspect,dark,proof=False):
    size=PLATES[aspect]
    if proof:
        size=tuple(d//6 for d in size)
    info={}
    opt=options(k,3 if aspect=='tall' else 0)
    if aspect=='wide':
        opt.update(shift=(.087,0),fill=.83)
    if aspect=='tall':
        opt.update(fill=.86)
    im=picture(**opt,dims=size,dark=dark,level=1 if proof else 2,info=info)
    prefix='formats' if proof else 'masters'
    path=f"{prefix}/{k}-{aspect}-{'dark' if dark else 'light'}.jpg"
    save(im,path,96)
    assert min(info['bounds'][:2])>.025 and max(info['bounds'][2:])<.975
    print(path,info,flush=True)
    return path,info


def mock_art():
    for k in ART:
        save(picture(**options(k),dims=(1512,1164),level=1.5),f'mock/{k}-art.jpg',97)


def run(mode):
    if mode=='print':
        mock_art()
    log={}
    for k in ART:
        if mode in ('proof','print'):
            for aspect in PLATES:
                for dark in [False,True]:
                    name,info=print_plate(k,aspect,dark,mode=='proof')
                    log[name]=info
        if mode=='print':
            for j in range(4):
                save(picture(**options(k,j),dims=(1120,960),level=1.5),f'angle/{k}-{j}.jpg')
            front=Image.open(OUT/f'masters/{k}-square-light.jpg')
            optical=options(k)
            optical.update(freq={'A':4,'B':16,'C':15}[k],fill=.942)
            reduced=picture(**optical,dims=(512,512),material=4 if k=='A' else None,
                            opacity=1.16,light=1)
            for n in (32,64,128):
                for j,im in enumerate([front,reduced]):
                    path=OUT/f'small/{k}-{j}-{n}.png'
                    path.parent.mkdir(exist_ok=True,parents=True)
                    im.resize((n,n),Image.Resampling.LANCZOS).save(path)
        if mode in ('proof','loop'):
            box=framing(k)
            for j in range(0,FRAMES,24 if mode=='proof' else 1):
                info={}
                proof=mode=='proof'
                im=frame(k,j/FRAMES,box,(480,400) if proof else MOVIE,info)
                dest='sequence' if proof else 'frames'
                name=f'{dest}/{k}/{j:03}.jpg'
                save(im,name,94)
                assert min(info['bounds'][:2])>.04 and max(info['bounds'][2:])<.96
                log[name]=info
                if j%24==0:
                    print(name,info,flush=True)
        if mode=='bench':
            box=framing(k)
            records=[]
            for j in range(6):
                info={}
                frame(k,0,box,info=info)
                if j:
                    records.append(info['seconds'])
            log[k]=dict(info,samples=records,median=statistics.median(records))
            print(k,log[k])
    (OUT/f'{mode}.json').write_text(json.dumps(log,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['proof','print','loop','bench'])
    run(p.parse_args().mode)
