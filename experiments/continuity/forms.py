"""Twenty-four constructive studies. Length units, colour and time are artistic."""
from functools import lru_cache
import numpy as np
from numpy import pi, sin, cos, exp, sqrt

TAU = 2*pi
angles = {
    1:(-37,12,-22), 2:(-57,5,13), 3:(-29,27,18), 4:(-21,-16,16),
    5:(-13,14,22), 6:(-27,13,-33), 7:(-35,18,17), 8:(-25,17,-20),
    9:(-24,20,21), 10:(-33,-23,15), 11:(-41,33,15), 12:(-15,8,12),
    13:(-25,18,-31), 14:(-21,18,-8), 15:(-27,8,-26), 16:(-45,-16,17),
    17:(7,-17,23), 18:(-24,15,34), 19:(-45,5,-22), 20:(-25,9,-38),
    21:(-19,-10,14), 22:(-25,8,-23), 23:(-27,-6,14), 24:(-55,10,36)
}


def norm(a):
    return np.sqrt(np.sum(a*a,axis=-1))


def unit(a):
    return a/np.maximum(norm(a)[...,None],1e-10)


def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),-1)


def grid(n=250,m=94):
    return np.linspace(0,1,n+1)[:,None],np.linspace(0,1,m+1)[None,:]


@lru_cache(maxsize=48)
def triangles(n,m):
    i = np.arange(n*m).reshape(n,m)[:-1,:-1].ravel()
    return np.vstack((xyz(i,i+m,i+1),xyz(i+m+1,i+1,i+m)))


def grad(a,dim,wrap):
    b = np.gradient(a,axis=dim)
    if wrap:
        z = np.swapaxes(b,0,dim)
        z[-1] = z[0] = (a.take(1,axis=dim)-a.take(-2,axis=dim))*.5
    return b


class Mesh:
    def __init__(self):
        self.parts=[]

    def sheet(self,p,m=0,f=41,tone=None,fade=1,loop=True,tube=False,texture=None):
        n=unit(np.cross(grad(p,0,loop),grad(p,1,tube)))
        a,b=p.shape[:2]
        u,v=grid(a-1,b-1)
        if tone is None:
            tone=.5+.38*sin(TAU*(u+.16))-.18*cos(pi*v)
        if texture is not None:
            u,v=texture
        self.part(p,triangles(a,b),n,u,v,tone,fade,m,f)

    def part(self,p,indices,n,u,v,tone,fade,m,f):
        cols = np.stack(np.broadcast_arrays(u,v,tone,0.,fade,p[...,0]),-1)[...,:5]
        data=np.concatenate([p,n,cols],axis=-1).reshape(-1,11)
        self.parts.append((data,indices,m,f))

    def arrays(self):
        nodes,faces,mats,freq=[],[],[],[]
        start=0
        for v,t,m,f in self.parts:
            nodes.append(v)
            faces.append(t+start)
            mats.append(np.full(len(t),m,np.int32))
            freq.append(np.full(len(t),f,np.float32))
            start+=len(v)
        return (np.ascontiguousarray(np.vstack(nodes),np.float32),
                np.ascontiguousarray(np.vstack(faces),np.int32),
                np.concatenate(mats),np.concatenate(freq))


def transport(curve):
    """Discrete shortest-rotation transport, for open arcs without cusps."""
    tangent=unit(np.gradient(curve,axis=0))
    b=np.empty_like(tangent)
    b[0]=unit(np.cross([0,0,1],tangent[0]))
    for i in range(1,len(curve)):
        a,d=tangent[i-1],tangent[i]
        # The two-frame plane rotates, all orthogonal components stay fixed.
        b[i]=b[i-1]-(a+d)*(b[i-1]@d)/(1+a@d)
    return b,np.cross(tangent,b)


def bent_arc(u):
    a=(u-.48)*5.42
    return xyz(1.4*sin(a),-.98*cos(a)+.71*(u-.5),.65*sin(2*a+.23))


def twist(u,v,phase=0):
    a=u*TAU
    h=2*v-1
    bend=.53*sin(2*a+.4)+.28*cos(3*a+.12)
    width=(.42+.2*cos(a-.1)+.18*sin(2*a+.55))
    angle=a+.47*sin(2*a)+.42*h+phase
    r=1+width*h*cos(angle)
    return xyz(1.16*r*cos(a),r*sin(a),bend+width*h*sin(angle))


def frill(steps):
    # Cubic B-spline refinement of a closed rim with successive normal offsets.
    a=np.arange(12)*TAU/12
    p=xyz(cos(a),sin(a),.48*sin(3*a))
    for i in range(steps):
        l,r=np.roll(p,1,0),np.roll(p,-1,0)
        p=np.stack(((l+6*p+r)/8,(p+r)/2),1).reshape(-1,3)
        a=np.arange(len(p))*TAU/len(p)
        p+=xyz(.35*cos(a),.35*sin(a),1)*(.13*.61**i*sin((5*2**i)*a+i))[:,None]
    return np.vstack([p,p[0]])


@lru_cache(maxsize=1)
def spots():
    # Dimensionless Gray-Scott stencil. Isolated numerical texture experiment.
    from scipy.ndimage import convolve
    a=np.ones((176,112))
    b=np.zeros_like(a)
    rng=np.random.default_rng(23)
    for x,y in rng.integers([0,6],[171,103],size=(33,2)):
        b[x:x+5,y:y+5]=.75
        a[x:x+5,y:y+5]=.23
    lap=np.array([[.05,.2,.05],[.2,-1,.2],[.05,.2,.05]])
    for _ in range(1700):
        abb=a*b*b
        a+=convolve(a,lap,mode='wrap')-abb+.038*(1-a)
        b+=.5*convolve(b,lap,mode='wrap')+abb-(.038+.061)*b
    return b


def sphere_cut(vertices, faces):
    """Clip the nodal mesh on a sphere without exposing voxel stair steps."""
    inner = norm(vertices)<1
    count = inner[faces].sum(axis=1)
    points = [vertices]
    patches = [faces[count==3]]
    cursor = len(vertices)
    for n in [1,2]:
        tri = faces[count==n]
        if not len(tri):
            continue
        one = np.argmax(inner[tri]==(n==1),axis=1)
        a,b,c = np.take_along_axis(tri,(one[:,None]+np.arange(3))%3,axis=1).T
        cut = []
        for j in (b,c):
            p = vertices[a]
            d = vertices[j]-p
            A = norm(d)**2
            B = (d*p).sum(axis=1)
            C = norm(p)**2-1
            t = (-B+np.sqrt(np.maximum(0,B*B-A*C))*(1 if n==1 else -1))/np.maximum(A,1e-12)
            points.append(p+np.clip(t,0,1)[:,None]*d)
            cut.append(np.arange(cursor,cursor+len(t)))
            cursor+=len(t)
        q,r = cut
        if n==1:
            patches.append(xyz(a,q,r))
        else:
            patches.extend([xyz(q,b,c),xyz(q,c,r)])
    rows = np.vstack(patches)
    used, flat = np.unique(rows.ravel(),return_inverse=True)
    return np.vstack(points)[used],flat.reshape(-1,3)


def form(idx, t=0, level=1, variant=0):
    o=Mesh()
    add=o.sheet
    def uv(n,m):
        return grid(max(18,round(n*level)),max(8,round(m*level)))
    u,v=uv(260,104)
    a=u*TAU
    h=2*v-1
    phase=TAU*t
    if variant:
        if idx not in (6,10,17):
            raise ValueError("Only studies 6, 10 and 17 have editions")
        return edition(idx,t,level,variant)
    if idx==1:  # single ring with changing width and section orientation
        add(twist(u,v,phase=.21*sin(phase)),f=52)
    elif idx==2:  # helicoid-inspired open ramp with a flared lip
        b=(u-.4)*TAU*1.45
        r=(.21+.99*v**1.3)*(1+.4*u)
        add(xyz(r*cos(b),r*sin(b),1.9*u-.7+.42*v**2*sin(b+.7)),f=54,loop=False)
    elif idx==3:  # Enneper's polynomial patch, cut on a circle
        r=.002+1.22*v
        x,y=r*cos(a),r*sin(a)
        add(xyz(x-x**3/3+x*y*y,y-y**3/3+y*x*x,x*x-y*y),f=44)
    elif idx==4:  # open arc with a transported, twisted section
        path=bent_arc(u[:,0])
        b,n=transport(path)
        theta=4.4*u+.9*sin(2*a+.4)+.46*h
        d=cos(theta)[...,None]*b[:,None]+sin(theta)[...,None]*n[:,None]
        w=(.075+.5*sin(pi*u)**.7)*h
        add(path[:,None]+w[...,None]*d,0,42,loop=False)
    elif idx==5:  # a single spine, successive leaf angles
        u,v=uv(144,34)
        for j in np.linspace(-1,1,11):
            b=(u-.5)*3.12
            d=.64*j+.7*sin(2*b)
            r=(.12+.99*sin(pi*u)**.68)
            w=(v-.35)*r
            add(xyz(1.4*b/1.56+.17*j*sin(b),.56*sin(1.8*b)+w*cos(d)+.33*j,
                    .48*cos(b)+w*sin(d)+.49*j),2,14,tone=.49+.4*j+.23*v,loop=False)
    elif idx==6:  # a family constrained to pass through the same point
        u,v=uv(256,26)
        a=u*TAU
        for j in np.linspace(-1,1,7):
            r=1+(.22*j+.09*(v-.5))*(1-cos(a))+.2*cos(2*a)
            add(xyz(r*cos(a),r*sin(a),.48*sin(2*a+.3)+.7*j*sin(a)+.29*(v-.5)*cos(a)),
                0,10,tone=.58+.39*j-.2*sin(a))
    elif idx==7:  # similar shell sections nested around a common hollow
        u,v=uv(154,42)
        for j in np.linspace(0,1,6):
            b=(u-.55)*(4.36+.9*j)
            e=(v-.42)*1.56+.68*j
            r=.36+.77*j+.43*cos(e)
            add(xyz(r*cos(b),r*sin(b),.6*sin(e)+.49*sin(b*1.42)+.45*(1-j)+.4*u),
                2,19,tone=.21+.61*j+.2*sin(b),loop=False)
    elif idx==8:  # orbits of a swept volume with distinct phases
        u,v=uv(222,10)
        for j in np.arange(32)/32:
            b=TAU*u
            d=TAU*(j+u)+.92*sin(2*b)
            r=1+(.42+.22*cos(b+.45))*cos(d)+.041*(v-.5)
            add(xyz(r*cos(b),r*sin(b),.52*sin(d)+.3*sin(2*b)+.041*(v-.5)),
                4,3,tone=.47+.36*cos(d)+.19*sin(b))
    elif idx==9:  # ellipses joined by nonuniform phase correspondence
        b=a+2.29+.46*sin(2*a-.63)
        x=(1-v)*cos(a)+v*1.14*cos(b)
        y=(1-v)*sin(a)+v*.88*sin(b)
        z=.39*(1-v)*cos(a)+.52*v*sin(b)+1.72*(v-.5)
        add(xyz(x,y,z),1,114,texture=(v,a/TAU))
    elif idx==10:  # one undulating seam shared across a narrow opening
        for s in [-1,1]:
            r=.058+v*(.67+.18*cos(a+.88*s))
            b=2.2*(u-.5)
            add(xyz(2.9*(u-.5)+s*.41*v**2*cos(4*u),
                    .42*sin(a-.4)+s*r*cos(b),.48*cos(a+.7)+s*r*sin(b)+.2*v*v),
                0,34,tone=.49+.26*s+.17*sin(a)+.13*h,loop=False)
    elif idx==11:  # rounded square transformed into a circle
        e=2+5*v*v
        r=(np.abs(cos(a))**e+np.abs(sin(a))**e)**(-1/e)*(.56+.45*h*h)
        add(xyz(r*cos(a+1.44*v),r*sin(a+1.44*v),.88*h+.23*cos(2*a)),3,22,texture=(u,v))
    elif idx==12:  # stitch together a closed rail and its double cover
        b=2*a+.38
        x=(1-v)*1.21*cos(a)+v*.59*cos(b)
        y=(1-v)*.89*sin(a)+v*.59*sin(b)
        z=(1-v)*.43*sin(3*a)+v*(.86+.33*sin(b))
        add(xyz(x,y,z),5,127,texture=(v,u),tone=.31+.39*v+.21*cos(a))
    elif idx==13:  # periodic Gray-Scott concentration becomes a relief
        from scipy.ndimage import map_coordinates
        u,v=uv(330,206)
        a=u*TAU
        b=map_coordinates(spots(),np.stack(np.broadcast_arrays(u*176,v*112)),mode='grid-wrap')
        lat=(v-.5)*2.29
        r=(1+.4*b)*cos(lat)
        add(xyz(r*cos(a),r*sin(a),.81*sin(lat)+.32*cos(2*a)+.19*b),4,32,tone=.31+1.55*b)
    elif idx==14:  # a Fourier nodal surface, not an exact minimal gyroid
        from skimage.measure import marching_cubes
        n=round(82*level)
        x,y,z=np.ogrid[-3.86:3.86:n*1j,-3.86:3.86:n*1j,-3.86:3.86:n*1j]
        f=sin(x)*cos(y)+sin(y)*cos(z)+sin(z)*cos(x)
        vtx,faces,_,_=marching_cubes(f,level=0)
        p,faces=sphere_cut((vtx*2/(n-1)-1)*3.86/3.54,faces)
        x,y,z=(3.54*p).T
        normals=unit(xyz(cos(x)*cos(y)-sin(z)*sin(x),cos(y)*cos(z)-sin(x)*sin(y),
                         cos(z)*cos(x)-sin(y)*sin(z)))
        o.part(p,faces,normals,p[:,0],p[:,1],.5+.41*p[:,0],1,7,17)
    elif idx==15:  # sequential growth at the golden angle
        u,v=uv(38,18)
        for j in range(63):
            b=j*pi*(3-sqrt(5))+.75*(v-.5)+.33*u
            rho=sqrt((j+.8)/63)
            r=.72*rho+u*(.17+.62*rho**1.6)+.072*sin(pi*v)
            add(xyz(r*cos(b),r*sin(b),.49-.73*rho+.31*u+.27*u**3+.26*sin(pi*v)),
                0,10,tone=.91-.71*rho+.23*u,loop=False)
    elif idx==16:  # subdivision of an undulating rim with successively finer creases
        rim=frill(4)
        u,v=grid(len(rim)-1,85)
        a=u*TAU
        add(xyz(cos(a)*(.28+.49*v),sin(a)*(.28+.49*v),-.51+.85*v+.28*sin(3*a)*v)+
            (rim[:,None,:]-xyz(cos(a),sin(a),0))*(.61*v**3)[...,None],0,45)
    elif idx==17:  # ordered dots, lines and then an opaque field
        b=(v-.5)*pi*.94
        r=cos(b)*(1+.17*sin(3*a+.5)+.12*sin(2*b-2*a))
        add(xyz(r*cos(a),r*.85*sin(a),sin(b)+.27*cos(a*2+.37)),6,64,
            tone=.6+.12*sin(3*a)-.41*v)
    elif idx==18:  # horizontal slices of the Cassini quartic
        u,v=uv(225,8)
        a=TAU*u
        for j in np.linspace(-1,1,23):
            z=j+.055*(v-.5)
            c=.84+.28*cos(z*2.7)
            B=c+.08+.19*(1-cos(2.95*z))
            r=sqrt(c*c*cos(2*a)+sqrt(B**4-c**4*sin(2*a)**2))
            add(xyz(r*cos(a),z*.95,r*sin(a)),4,4,tone=.42+.26*sin(a)+.25*z)
    elif idx==19:  # developed grid joined to a polynomial saddle
        for sign,mode in [(-1,3),(1,0)]:
            x=2*u-1
            y=sign*v
            z=.9*(x*x-y*y)+.35*sin(4*x)*cos(2*y)
            add(xyz(x,y,z),mode,16 if sign<0 else 32,loop=False,tone=.4+.29*x+.22*y)
    elif idx==20:  # periodic cross sections turn a stroke into a volume
        u,v=uv(56,5)
        a=TAU*u
        centers=bent_arc(np.linspace(.05,.95,68))
        n,b=transport(centers)
        for i,(center,nb,bb) in enumerate(zip(centers,n,b)):
            j=i/(len(centers)-1)
            r=.064+.57*sin(pi*j)**2
            pos=center+r*(cos(a)[...,None]*nb+sin(a)[...,None]*bb)
            add(pos+.019*(v-.5)[...,None]*np.cross(nb,bb),4,2,tone=j)
    elif idx==21:  # two sheets respond to the same local displacement
        for sign in (-1,1):
            rad=.74+.29*h+.13*cos(3*a)*v
            bump=exp(-3*(1-cos(a-.39)))
            b=a+.56*v
            x=rad*cos(a)-.75-.21*bump
            add(xyz(sign*x,sign*rad*sin(a),.34*sin(2*b)+sign*.4*h+.61*bump),0,38,
                tone=.5+.22*sign+.23*cos(a))
    elif idx==22:  # complementary contact faces with opposite response
        for sign in (-1,1):
            b=v*pi*.996+.002
            w=sin(b)
            x=.66-.62*cos(b)+.29*sin(3*w*sin(a)+.42)*exp(-.8*b*b)*sign
            add(xyz(x*sign,1.1*w*sin(a),w*cos(a)),0,82,
                tone=.42+.26*sign+.37*w*cos(a),texture=(v,u))
    elif idx==23:  # pack of streamlines deflected by a soft obstacle
        u,v=uv(173,6)
        for j in np.linspace(-1,1,42):
            p=np.array([-2.,j*.72,.24*sin(2.3*j)])
            line=[]
            def field(x):
                r=norm(x)
                return unit(np.array([1.,0,0])+1.37*x*exp(-1.77*(r-.54)**2)
                            +.81*np.array([0,-x[2],x[1]])*exp(-.9*r*r))
            step=4.18/(len(u)-1)
            for _ in u:
                line.append(p)
                p=p+step*field(p+.5*step*field(p))
            add(np.array(line)[:,None,:]+xyz(0,.023*v,.031*v),4,4,tone=.47+.4*j,loop=False)
    elif idx==24:  # radial impulses add on the surface of a stretched disk
        x,y=1.35*(.001+v)*cos(a),(.001+v)*sin(a)
        d=sqrt((x-.54)**2+(y-.1)**2)
        e=sqrt((x+.45)**2+(y+.17)**2)
        z=.37*(cos(12*d)*exp(-1.7*d*d)-cos(12*e)*exp(-1.7*e*e))
        add(xyz(x,y,z+.35*x*y),0,56,tone=.52+.45*z+.23*x)
    else:
        raise ValueError('Unknown form')
    return o


def edition(idx,t,level,variant):
    """A six-fold family, a pair of offsets, or the sampled skin.
    Time is a loop fraction. The locked points are in object coordinates.
    """
    o=Mesh()
    s=TAU*t
    n=round(340*level)
    if idx==6:
        # Every lamina goes through (1.2,0,0) at u=0, v=.5.
        u,v=grid(n,round(36*level))
        a=u*TAU
        w=v-.5
        neck=1-exp(-8.4*(1-cos(a)))
        opening=(1-.11*(1-cos(s)))
        for j in np.linspace(-1,1,6):
            swing=.026*sin(a*2+s+.36*j)*sin(a/2)**2
            b=a+.08*j*sin(a)+.1*sin(2*a)*sin(s)
            r=1+.2*cos(2*a)+.23*opening*j*(1-cos(a))+swing
            z=.43*sin(2*a+.21*sin(s))-.43*sin(.21*sin(s))+.7*j*opening*sin(a)
            d=1.22-.51*cos(a)+.25*sin(3*a)
            breadth=[0,.135,.143,.175,.12][variant]
            width=breadth*w*d*(.235+.765*neck)
            r=r+width*cos(.49*sin(2*a)+.16*j)
            z=z+width*(1.65*cos(a+.17*j)+.28*sin(b*2))
            tone=.52+.41*j*neck-.29*sin(a+.29)+.19*w
            o.sheet(xyz(r*cos(b),r*sin(b),z),8,12,tone)
    elif idx==10:
        # A pair of lips along a single sinusoidal rail.
        u,v=grid(n,round(115*level))
        a=u*TAU
        pulse=(.5+.5*cos(a-s-.84))**4
        y=.418*sin(a-.4)+.074*sin(s)*sin(pi*u)
        z=.48*cos(a+.7)
        tilt=2.19*(u-.5)+.15*sin(s)*sin(pi*u)
        gap=.034+.047*pulse
        for sign in [-1,1]:
            width=(.6+.21*cos(a+.88*sign))*(.35+.65*sin(pi*u)**.64)
            if variant==2:
                width=.76+.16*cos(a+.88*sign)
            if variant==3:
                width=(.67+.18*cos(a+.88*sign))*(.026+.974*sin(pi*u)**.7)
            if variant==4:
                width=(.8+.21*cos(a+.88*sign))*(.14+.86*sin(pi*u)**1.25)
            if variant>=5:
                width=(.83+.19*cos(a+.7*sign))*(.055+.945*sin(pi*u)**.87)
            r=gap+v*width
            x=2.94*(u-.5)+sign*.43*v*v*cos(4*u)*sin(pi*u)**.85
            d=tilt+.43*v*sin(a+.4*sign)
            if variant>=5:
                p=(u-.5)
                x+=sign*.18*sin(a-.7)*v
                d+=.63*p+(.42+.2*(variant-5))*sin(a-.51)*v
            o.sheet(xyz(x,y+sign*r*cos(d),z+sign*r*sin(d)+.18*v*v),
                    9,54,tone=.38+.22*sign+.21*sin(a+.2)+.25*v,loop=False)
    else:
        # Keep every material sample in correspondence while the partition
        # between visible dots, edges and film runs around the shell.
        u,v=grid(n,round(157*level))
        a=TAU*u
        b=(v-.5)*pi*(.918 if variant!=2 else .79)
        wave=sin(a+.26)*cos(s)+cos(a+.26)*sin(s)
        r=cos(b)*(1+.177*sin(3*a+.5)+.135*sin(2*b-2*a)+.053*wave)
        if variant==3:
            r*=1+.21*cos(3*b+.27)
        x=r*cos(a)
        y=.895*r*sin(a)
        z=sin(b)+.255*cos(a*2+.37)+.073*wave
        if variant==4:
            z=z+.21*sin(a+b)
        tone=.57+.31*sin(a+.6)-.23*v+.10*wave
        # Pattern location is fixed in UV. The phase shift changes the coating.
        o.sheet(xyz(x,y,z),10,60,tone,fade=.93+.07*wave)
    return o
