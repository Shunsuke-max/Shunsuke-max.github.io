"""Numerical invariants, repeatability and release proof checks."""
import json
from pathlib import Path
import unittest
import numpy as np
from PIL import Image
from forms import form
from render import OUT, picture
from editions import ART, PLATES, FRAMES, MOVIE, frame, framing


class Grammar(unittest.TestCase):
    def test_survey(self):
        for i in range(1,25):
            with self.subTest(i=i):
                v,f,m,q=form(i).arrays()
                self.assertEqual(v.shape[1],11)
                self.assertEqual(f.shape[1],3)
                self.assertTrue(np.isfinite(v).all())
                self.assertTrue(f.min()>=0 and f.max()<len(v))
                self.assertEqual(len(f),len(m))
                self.assertTrue((q>0).all())

    def test_six_locked_centres(self):
        for t in np.arange(8)/8:
            parts=form(6,t,variant=1).parts
            self.assertEqual(len(parts),6)
            for p,*_ in parts:
                v=p.reshape(341,37,-1)
                np.testing.assert_allclose(v[0,18,:3],[1.2,0,0],atol=1e-9)
                np.testing.assert_allclose(v[0,:,:3],v[-1,:,:3],atol=1e-9)

    def test_corresponding_lips(self):
        # True 3D distance at the corresponding parameter. Projected edges can overlap.
        for t in np.arange(8)/8:
            a,b=[p.reshape(341,116,-1)[:,0,:3] for p,*_ in form(10,t,variant=5).parts]
            gap=np.linalg.norm(a-b,axis=1)
            u=np.linspace(0,1,341)
            d=.068+.094*(.5+.5*np.cos(2*np.pi*(u-t)-.84))**4
            np.testing.assert_allclose(gap,d,atol=1e-9)

    def test_uv_correspondence(self):
        p,f,_,_=form(17,0,variant=2).arrays()
        v,g,_,_=form(17,.42,variant=2).arrays()
        np.testing.assert_array_equal(f,g)
        np.testing.assert_array_equal(p[:,6:8],v[:,6:8])
        self.assertGreater(np.abs(p[:,:3]-v[:,:3]).max(),.05)

    def test_closed_loops(self):
        for k,(idx,v,_,_) in ART.items():
            a=form(idx,0,variant=v).arrays()[0]
            b=form(idx,1,variant=v).arrays()[0]
            np.testing.assert_allclose(a,b,atol=1e-6)
            box=framing(k)
            first,last=[np.asarray(frame(k,t,box,(384,320)),dtype=float) for t in (0,1)]
            error=np.abs(last-first).mean()
            print('Closure',k,'mean absolute 8-bit channel difference',error)
            self.assertLess(error,.02)

    def test_repeatable(self):
        for k,(idx,v,_,_) in ART.items():
            def sample():
                return np.asarray(picture(idx,(256,256),variant=v,t=.25))
            np.testing.assert_array_equal(sample(),sample())

    def test_reference_and_plates(self):
        for j in range(25):
            with Image.open(OUT/f'survey/{j:02}.jpg') as im:
                self.assertEqual(im.size,(1680,1440) if j==0 else (840,720))
        for k in ART:
            for aspect,dims in PLATES.items():
                for bg in ['light','dark']:
                    with Image.open(OUT/f'masters/{k}-{aspect}-{bg}.jpg') as im:
                        self.assertEqual(im.size,dims)
                        im.verify()
            for size in [32,64,128]:
                for mode in [0,1]:
                    with Image.open(OUT/f'small/{k}-{mode}-{size}.png') as im:
                        self.assertEqual(im.size,(size,size))
            for device,dims in [('desktop',(2880,1800)),('mobile',(780,1688))]:
                with Image.open(OUT/f'mock/{k}-{device}.jpg') as im:
                    self.assertEqual(im.size,dims)

    def test_animation(self):
        stats=json.loads((OUT/'loop.json').read_text())
        self.assertEqual(len(stats),FRAMES*3)
        for path,info in stats.items():
            self.assertGreater(min(info['bounds'][:2]),.04)
            self.assertLess(max(info['bounds'][2:]),.96)
            with Image.open(OUT/path) as im:
                self.assertEqual(im.size,MOVIE)
        for k in ART:
            with Image.open(Path('review')/f'{k}.webp') as im:
                self.assertEqual(im.n_frames,FRAMES//2)
                duration=0
                for i in range(im.n_frames):
                    im.seek(i)
                    im.load()
                    duration+=im.info['duration']
                self.assertEqual(duration,6000)


if __name__=='__main__':
    unittest.main(verbosity=2)
