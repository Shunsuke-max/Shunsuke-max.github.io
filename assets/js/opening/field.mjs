import { displayData, plumeData } from './data.mjs';
import { clamp01, lerp, smooth } from './projection.mjs';

const calibration = {"axes": [0.99334681, 0.11469944, -0.01030305, -0.11514654, 0.99066721, -0.07293663, 0.0018411, 0.07363773, 0.99728336], "offset": [-0.46921, -1.8723515, 1.1178488], "span": 83.73583269};

/* Three actual spaces. View of Plume at the user's time, a folded sheet in free space,
   and the orthographic view of the first FoldLens drawing. No image deformation. */
function makeField(guide,paths,cal){
 const N=2473,cols=12,hot=489,rose=14,n=N*cols+hot*rose;
 const A=new Float32Array(n*3),B=new Float32Array(n*3);
 const key=new Float32Array(n*6),m=cal.axes,off=cal.offset,span=cal.span;
 const {sin,cos,sqrt,min,max,PI,floor,abs}=Math;
 let seed=31843,phase=-1;
 function noise(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 // The final positions are sampled from the aligned display strips used by the interactive gallery.
 for(let i=0;i<n;i++){
   const warm=i>=N*cols,j=warm?i-N*cols:i,w=warm?rose:cols;
   const lane=j%w,row=floor(j/w),v=lane/(w-1)*2-1;
   const s=(row+(warm?N:0))*7,k=i*3;
   const x=paths[s]/620+paths[s+3]*v/16000,y=paths[s+1]/620+paths[s+4]*v/16000,z=paths[s+2]/620+paths[s+5]*v/16000;
   for(let h=0;h<3;h++)B[k+h]=(m[h*3]*x+m[h*3+1]*y+m[h*3+2]*z+off[h])/span;
   const band=warm?2:(row%3===1?1:0),q=warm?row/488:floor(row/3)/824;
   const u=warm?v:((row%3)*cols+lane)/35*2-1;
   const e=6*i;
   key[e]=q; key[e+1]=u;key[e+2]=band;key[e+3]=noise();
   key[e+4]=noise();key[e+5]=noise();
 }
 function collect(time){
  let f=(time%16+16)%16;
  if(phase===f)return;
  phase=f;
  const grid=new Float32Array(3*192*9),ix=floor(f)*grid.length,iy=((floor(f)+1)%16)*grid.length;
  for(let j=0;j<grid.length;j++)grid[j]=lerp(guide[ix+j],guide[iy+j],f%1)/16000;
  for(let i=0;i<n;i++){
   let e=i*6,t=key[e],band=key[e+2],u=key[e+1],warm=band===2;
   const row=floor((i%(N*cols))/cols);
   const s=warm ? 0.004+t*.531:band ? 0.877+t*.533:row%3===0 ? 0.917+.629*t:.928+.6*t;
   const v=warm?u:u*3+2-(row%3)*2;
   const l=192*(s%1),start=band*1728,a=start+floor(l)*9,b=start+((floor(l)+1)%192)*9;
   const r=l%1,bulge=sqrt(max(0,1-v*v))*(band===0&&row%3===2?-1:1);
   for(let h=0;h<3;h++){
    const lo=lerp(grid[a+h],grid[b+h],r),hi=lerp(grid[a+h+3],grid[b+h+3],r),top=lerp(grid[a+h+6],grid[b+h+6],r);
    A[i*3+h]=lerp(lo,hi,.5+.5*v)+(top-.5*(lo+hi))*bulge;
   }
  }
 }
 // Raster space is in device pixels. origin and print change with the real CSS layout.
 function draw(buf,W,H,t,time,origin,print,portrait=false){
   buf.fill(0);if(t<=0||t>=1)return;
   collect(time);
   const [sx,sy,dist]=origin,[tx,ty,size]=print;
   const unit=portrait?min(H*.835,W*1.67):min(W,H*1.78);
   const angle=portrait?-1.025:-.085,cu=cos(angle),su=sin(angle);
   const sx0=W*(portrait ? 0.5:.508),sy0=H*(portrait ? 0.516:.53);
   const lag=.108, lift=smooth(.042,.503,t),gather=smooth(.45,.957,t);
   const wave=lift*(1-gather),moment=.87*t;
   const R=min(3.1,max(.58,unit/940))*(.98+.18*wave);
   for(let i=0;i<n;i++){
     const k=i*3,e=i*6;
     const u=key[e],v=key[e+1],warm=key[e+2]===2;
     const cold=key[e+3],sp=key[e+4],jitter=key[e+5],ed=abs(v);
     const a=(u-.5)*PI;
     const scattered=sp>.917?((sp-.917)*12)**3:0;
     const rip=sin(a*3.45+moment),turn=cos(a*2.5-.56+moment);
     const progress=t+lag*wave*(.45*turn-.42*v+.24*cold-.14);
     const l=smooth(.087,.489,progress),r=smooth(.466,.850,progress),mid=l*(1-r);
     const inner=warm ? 0.0051*v: .128*v*(.72+.41*sin(3.8*a+.3));
     const arc=2.92*a-.24+moment;
     const curve=warm?sin(a*2-.4)*.077-.034:inner*(cos(arc)+.38*sin(4.43*a+.65*v))+.022*v*v;
     const cx=(u-.5)*1.16-.163*sin(2*a-.19)+.17*inner+inner*1.39*sin(arc-.68)+(warm?-.054*sin(3*a):0);
     const cy=-.13*(u-.5)+.134*rip+.059*sin(2*a-.13)+curve;
     const cz=.228*turn-.064*cos(a*3.8)+inner*sin(arc)+.07*v*v+(warm ? 0.065:0);
     const depth=1/(1-.29*cz);
     const chaos=(warm ? 0.064:.15)*scattered+.00046;
     const fx=cx*depth+chaos*(cold-.5)*2,fy=cy*depth+chaos*(jitter-.5)*2;
     const px=sx+dist*(portrait?-A[k+1]:A[k]),py=sy+dist*(portrait?A[k]:A[k+1]);
     const x=px*(1-l)*(1-r)+mid*(sx0+unit*(cu*fx-su*fy))+r*(tx+size*B[k]);
     const y=py*(1-l)*(1-r)+mid*(sy0+unit*(su*fx+cu*fy))+r*(ty+size*B[k+1]);
     const depth3D=lerp(lerp(A[k+2],cz,l),B[k+2],r);
     if(x<0||x>W||y<0||y>H)continue;
     const light=clamp01(.42+depth3D*1.29+.22*cos(arc*2+v*3.5)+.17*jitter);
     const gloss=clamp01(.6*light+.45*cold+.30*ed+.12*turn-.46);
     const f=warm?0:.5+.42*turn+.08*v;
     const red=warm?182+64*light+24*gloss:3+6*light+159*gloss*gloss;
     const green=warm?49+72*light+60*gloss:52+105*light+42*f+50*gloss;
     const blue=warm?28+50*light+69*gloss:80+102*light+22*(1-f)+33*gloss;
     const radius=R*(warm ? 0.60+.37*light:.54+.36*light+.17*ed)*(.97+.55*depth3D)*(.87+.24*jitter)*(1+((sp>.997&&cold>.48)?2.55:0)*wave);
     const op=(warm ? 0.59:.48+.24*ed)*(.6+.4*jitter+.21*light)*(.9+.1*wave)*(1-.57*scattered);
     const br=radius+.59,L=max(0,floor(x-br)),U=min(W-1,floor(x+br)),T=max(0,floor(y-br)),D=min(H-1,floor(y+br));
     for(let j=T;j<=D;j++){
       let d=(y-j-.5)**2;
       for(let h=L;h<=U;h++){
         let ds=d+(x-h-.5)**2;if(ds>br*br)continue;
         let z=(j*W+h)*4,alpha=op*min(1,br-sqrt(ds)),b0=buf[z+3]/255*(1-alpha);
         let total=b0+alpha,blend=alpha/(total+1e-8);
         buf[z]+=(red-buf[z])*blend;buf[z+1]+=(green-buf[z+1])*blend;buf[z+2]+=(blue-buf[z+2])*blend;buf[z+3]=255*total;
       }
     }
   }
 }
 return draw;
}
export function envelope(t){
 return [1-smooth(.099,.414,t),1-smooth(.029,.265,t),smooth(.795,.941,t),smooth(.757,.948,t),smooth(.039,.30,t)*(1-smooth(.831,.955,t))];
}
export function linkArt(surface, plume, frame, film, wake, reduced) {
 const ctx = surface.getContext('2d');
 let field, buf, key = '', o, loading;
 const copyNode = plume.querySelector('.profile-copy');
 const control = plume.querySelector('.flux-control');

 function prime() {
   if (loading || reduced.matches) return;
   loading = Promise.all([plumeData(), displayData()]).then(([guide, paths]) => {
     if (!guide || !paths) return;
     field = makeField(new Int16Array(guide), new Int16Array(paths), calibration);
     wake();
   });
 }
 // Classic anchor visits and data savers should not request animation data on entry.
 if (!location.hash && !navigator.connection?.saveData) {
   if ('requestIdleCallback' in window) requestIdleCallback(prime, {timeout: 1400});
   else setTimeout(prime, 180);
 }
 function size(layout){
  const box=plume.getBoundingClientRect(),rect=frame.getBoundingClientRect();
  const h0=frame.offsetHeight,w0=frame.offsetWidth;
  const portrait=matchMedia('(orientation:portrait)').matches;
  const d=Math.max(w0,h0*1.6),offset=(w0-d)*parseFloat(getComputedStyle(film).objectPosition)/100;
  const x=rect.left-box.left,y=rect.top-box.top;
  o=portrait?[x+h0-(h0-d*.625)*.5,y+offset,d]:[x+offset,y+(h0-d*.625)*.5,d];
  key='';
 }
 function paint(t,layout){
  const {w,h,a,lead}=layout;
  const [paper,copy,,,ink]=envelope(field ? t : smooth(.29,.85,t));
  if (t > 0 && t < 1) prime();
  const lit = field && t > 0 && t < 1 && ink > .001;
  surface.style.visibility=lit?'visible':'hidden';
  plume.style.opacity = field ? paper : 1 - smooth(.38,.66,t);
  const text = copyNode;
  text.style.opacity=copy;text.style.transform='translateY('+(-35*(1-copy))+'px)';
  control.style.opacity=copy;
  if(t===0||t===1||!lit)return;
  const stamp=[Math.round(t*3000),film.currentTime].join('/');
  if(key===stamp)return;key=stamp;
  const r=Math.min(Math.max(devicePixelRatio,1.25),2.5,2380/Math.max(w,h),Math.sqrt(2730000/(w*h)));
  const fw=Math.round(w*r),fh=Math.round(h*r);
  if(!buf||buf.width!==fw||buf.height!==fh){
    surface.width=fw;surface.height=fh;buf=ctx.createImageData(fw,fh);
  }
  const ptr=[a[0]*r,(a[1]+lead)*r,a[2]*r];
  field(buf.data,fw,fh,t,film.currentTime||0,o.map(x=>x*r),ptr,matchMedia('(orientation:portrait)').matches);
  ctx.putImageData(buf,0,0);surface.style.opacity=ink;
 }
 return {size,paint,prime,available: () => !!field};
}
