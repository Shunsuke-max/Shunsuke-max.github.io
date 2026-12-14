"""Survey, alternative views and matched six-way proofs."""
from render import OUT, picture, save
from forms import form, angles
import json

# Same camera, bounds and geometry between material columns.
short = {
    1:((-49,-4,-27),64),
    5:((-18,15,6),14),
    6:((-29,14,-28),10),
    9:((26,-34,-18),90),
    10:((-51,8,26),41),
    17:((11,35,-24),42)
}
views = [(32,-35,-22),(-61,11,24),(-26,61,51),(6,43,-16),(-70,-7,86)]
treatments = [
    # material, light, palette, opacity, dark, scale, x offset
    (0,0,0,1,False,.85,0), (0,1,0,1,False,.85,0),
    (0,2,0,1,False,.85,0), (0,0,2,.77,False,.72,-.08),
    (0,1,1,.94,True,.91,.0), (0,0,3,.97,False,.91,0)
]


def run():
    measures = {}
    for i in range(1,25):
        mesh=form(i)
        info={}
        save(picture(i,mesh=mesh,info=info), f'survey/{i:02}.jpg')
        measures[str(i)]=info
        if i in [1,3,5,6,9,10,16,17,21,22,24,4]:
            for j,angle in enumerate([angles[i],*views]):
                save(picture(i,(415,340),mesh=mesh,camera=angle),f'views/{i:02}-{j}.jpg')
        if i not in short:
            continue
        cam, freq = short[i]
        for mat in [1,2,3,4]:
            save(picture(i,(660,520),camera=cam,material=mat,mesh=mesh,
                         freq=min(20,freq) if mat==3 else freq),f'shade/{i:02}-{mat}.jpg')
        for j,(m,l,p,op,dark,fill,x) in enumerate(treatments):
            save(picture(i,(560,480),camera=cam,material=6 if i==17 else m,
                         palette=p,opacity=op,light=l,dark=dark,fill=fill,shift=(x,0),
                         mesh=mesh,freq=freq),f'colour/{i:02}-{j}.jpg')
    (OUT/'survey.json').write_text(json.dumps(measures,indent=2))


if __name__ == '__main__':
    run()
