"""Orthographic plate renderer. No dependencies on the portfolio or its data."""
from pathlib import Path
import ctypes as ct
import time
import numpy as np
from scipy import ndimage
from PIL import Image
from forms import form, norm, angles

BASE = Path(__file__).resolve().parent
OUT = BASE / 'build'
OUT.mkdir(exist_ok=True)
lib = ct.CDLL(str(OUT / 'silk.so'))
P = ct.c_void_p
I = ct.c_int
F = ct.c_float
lib.draw.argtypes = [I,I,I,P,I,P,P,P,I,I,I,F,F,F,P]
lib.draw.restype = None


def packing(mesh, camera):
    # z toward observer, y upward. No anisotropic scaling.
    x, y, z = np.radians(camera)
    c, s = np.cos, np.sin
    rx = [[1,0,0], [0,c(x),-s(x)], [0,s(x),c(x)]]
    ry = [[c(y),0,s(y)], [0,1,0], [-s(y),0,c(y)]]
    rz = [[c(z),-s(z),0], [s(z),c(z),0], [0,0,1]]
    rot = np.asarray(rz) @ ry @ rx
    v, f, m, q = mesh.arrays()
    v[:, :3] = v[:, :3] @ rot.T
    v[:, 3:6] = v[:, 3:6] @ rot.T
    return v, f, m, q


def box(v):
    a, b = v[:, :3].min(0), v[:, :3].max(0)
    return (a+b)/2, b-a


def contact(v, faces, extent):
    # Sample surface-area density in a pair of smoothed voxel grids.
    # This approximates cavity shading, not ray-traced shadows.
    n = 68
    k = (n-14)/extent
    xyz = v[:, :3]*k + n/2
    a,b,c = xyz[faces].transpose(1,0,2)
    weights = norm(np.cross(b-a,c-a))*.5
    bins = np.clip(np.rint((a+b+c)/3),0,n-1).astype(np.int32)
    field = np.bincount(np.ravel_multi_index(bins.T,(n,n,n)),weights,minlength=n**3).reshape(n,n,n)
    density = np.zeros(len(v))
    for sigma, significance in [(1.65,.36),(4.6,.41)]:
        smoothed = ndimage.gaussian_filter(field,sigma,mode='constant')
        hits = ndimage.map_coordinates(smoothed,xyz.T,order=1)
        density += significance*np.maximum(0, hits*(2.5066*sigma)-.81)
    return np.minimum(1.18, density)


def picture(idx, dims=(840,720), camera=None, material=None, palette=0, dark=False,
            light=0, opacity=1., fill=.835, shift=(0,0), freq=None, t=0,
            ss=2, level=1, fixed=None, variant=0, mesh=None, info=None):
    start = time.perf_counter()
    w,h = dims
    if min(w,h,ss)<=0 or palette not in range(8) or level<=0:
        raise ValueError("Invalid format, palette or tessellation")
    x,y = w*ss,h*ss
    if mesh is None:
        mesh = form(idx,t,level,variant)
    v, f, m, q = packing(mesh, angles[idx] if camera is None else camera)
    center, span = box(v) if fixed is None else fixed
    scale = min(x/span[0],y/span[1])*fill
    v[:,:3] -= center
    extent = max(span)
    v[:,9] = contact(v, f, extent)
    v[:,0] = .5+shift[0]+v[:,0]*(scale/x)
    v[:,1] = .5+shift[1]-v[:,1]*(scale/y)
    v[:,2] *= 2.4/extent
    if material is not None:
        m[:] = material
    if freq is not None:
        q[:] = freq
    if not (np.isfinite(v).all() and f.min()>=0 and f.max()<len(v)
            and len(f)==len(q)==len(m)):
        raise ValueError('Invalid mesh for native rendering')
    if info is not None:
        info.update(nodes=len(v), triangles=len(f), bounds=np.round(
            [*v[:,:2].min(0), *v[:,:2].max(0)],5).tolist())
    buf = np.empty((y,x,3),np.uint8)
    lib.draw(x,y,len(v),v.ctypes.data,len(f),f.ctypes.data,m.ctypes.data,q.ctypes.data,
             palette,int(dark),light,opacity,2*np.pi*t,.008*ss,buf.ctypes.data)
    im = Image.fromarray(buf,'RGB')
    if ss>1:
        im = im.resize(dims,Image.Resampling.LANCZOS)
    if info is not None:
        info['seconds'] = round(time.perf_counter()-start,4)
    return im


def save(im, name, quality=94):
    path = OUT / name
    path.parent.mkdir(exist_ok=True,parents=True)
    im.save(path,quality=quality,subsampling=0)


if __name__=='__main__':
    import sys
    for i in map(int,sys.argv[1:]):
        info = {}
        save(picture(i, info=info), f'survey/{i:02}.jpg')
        print(i,info,flush=True)
