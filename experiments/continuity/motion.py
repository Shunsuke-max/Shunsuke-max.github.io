"""Encode the three isolated loops and a synchronous proof. FFmpeg with libx264."""
import os
import subprocess
from pathlib import Path
from PIL import Image
from editions import ART, FRAMES, OUT

encoder=os.environ.get('FFMPEG','ffmpeg')


def encode(key):
    directory=OUT/'masters'
    directory.mkdir(exist_ok=True)
    path=directory/f'{key}.mp4'
    common=[encoder,'-hide_banner','-loglevel','error','-y']
    command=[*common,'-framerate','24','-start_number','0',
             '-i',str(OUT/'frames'/key/'%03d.jpg'),'-frames:v',str(FRAMES),
             '-c:v','libx264','-crf','15','-preset','medium','-pix_fmt','yuv420p',
             '-movflags','+faststart','-an',str(path)]
    subprocess.run(command,check=True)
    # Decode all frames, including the last one. Check the count as well as the codec.
    result=subprocess.run([*common,'-xerror','-i',str(path),'-map','0:v',
                           '-f','framemd5','-'],capture_output=True,check=True)
    assert sum(row.startswith(b'0,') for row in result.stdout.splitlines())==FRAMES
    print(key,path.stat().st_size,flush=True)


def reduced(k):
    paths=[OUT/'frames'/k/f'{j:03}.jpg' for j in range(0,FRAMES,2)]
    frames=[Image.open(p).resize((432,360),Image.Resampling.LANCZOS) for p in paths]
    frames[0].save(f'review/{k}.webp',save_all=True,append_images=frames[1:],
                   duration=[83,84,83]*(len(frames)//3),quality=85,method=4,loop=0)


def run():
    Path('review').mkdir(exist_ok=True)
    for k in ART:
        encode(k)
        reduced(k)
    dst=OUT/'frames'/'ABC'
    dst.mkdir(exist_ok=True,parents=True)
    for j in range(FRAMES):
        f=f'{j:03}.jpg'
        im=Image.new('RGB',(1728,480))
        for col,k in enumerate(ART):
            cell=Image.open(OUT/'frames'/k/f).resize((576,480),Image.Resampling.LANCZOS)
            im.paste(cell,(col*576,0))
        im.save(dst/f,quality=97,subsampling=0)
    encode('ABC')


if __name__=='__main__':
    run()
