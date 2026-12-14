"""View tests between the material proofs and the print selections."""
from render import picture, save

exploration=[[[-27,13,-33],[-21,14,-19],[-32,10,-43],[-49,12,12],[2,44,-17],[-8,8,32]],[[-45,6,22],[-34,5,32],[-55,9,20],[-20,-8,12],[-52,-18,10],[-13,27,18]],[[9,21,24],[-27,61,45],[-65,18,28],[0,0,-28],[-43,24,-18],[16,-24,11]]]
edits=[
    [(-28,14,-30),(-30,1,-21),(-33,3,-31),(-34,4,-39),(-23,11,-36),(-20,-8,-32)],
    [(-19,-21,14),(-37,6,34),(-6,21,-16),(-27,-16,17),(-20,-28,23),(-33,0,12)],
    [(7,-19,27),(0,0,30),(-26,45,-36),(-41,18,-32),(21,-35,54),(-62,14,-31)]
]


def proofs():
    for j, idx in enumerate([6,10,17]):
        for n,cam in enumerate(edits[j]):
            for v in range(2):
                save(picture(idx,(535,434),variant=[[1,4],[5,6],[2,2]][j][v],
                             camera=cam,palette=[5,6][v],light=v,freq=48 if j==2 else None),
                     f'proofs/{j}-{v}-{n}.jpg')
        for n,cam in enumerate(exploration[j]):
            for v in [1,2,3,4]:
                save(picture(idx,(492,403),variant=v,camera=cam,palette=[5,6,5,7][v-1],dark=v==4),
                     f'angles/{idx:02}-{v}-{n}.jpg')


if __name__=='__main__':
    proofs()
