import { path } from './camera.mjs';
import { lerp, smooth, mixList, projection } from './projection.mjs';
import { displayData, frameUrl } from './data.mjs';
import { particleGallery } from './points.mjs';

/* The film and the interaction share a single projection. No scrolling video or external fetch. */
export function createScene(whole,plane,dust,thumbs,wake){
 const wash = document.getElementById('wash');
 const status = document.querySelector('#show .model-status');
 const target = document.getElementById('dots');
 const reset = document.getElementById('reset');
 const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
 const shots=new Map(),N=path.N,last=N*3;
 shots.set(0,{img:whole,ready:whole.complete&&!!whole.naturalWidth});
 const film=plane.getContext('2d',{alpha:false});
 const dots=dust.getContext('2d',{alpha:false});
 let painter,pixels,view,ratio=1,heading=1,desired=0,oldPlate='',oldDots='',queue=0;
 function prime(k){
   if(k<0||k>last||shots.has(k))return;
   const photo=new Image();photo.decoding='async';
   const entry={img:photo,ready:false};
   shots.set(k,entry);photo.src=frameUrl(k);
   const done=()=>{
     if(shots.get(k)!==entry)return;
     entry.ready=!!photo.naturalWidth;
     if(Math.abs(desired-k)<1.01&&entry.ready)wake();
   };
   if(photo.decode)photo.decode().then(done,()=>{if(photo.complete)done();else photo.onload=done});
   else photo.onload=done;
 }
 if(!shots.get(0).ready)whole.addEventListener('load',()=>{shots.get(0).ready=true;wake()},{once:true});
 function warm(k){
   const m=Math.round(k);
   if(k!==desired)heading=k>desired?1:-1;
   desired=k;
   prime(Math.floor(k));prime(Math.ceil(k));
   // Bound the decoded working set on mobile. Endpoints are kept for navigation.
   for(const j of shots.keys())if(j%N&&Math.abs(j-m)>4)shots.delete(j);
   if (!lowMotion.matches && !navigator.connection?.saveData) {
     for (const j of [1,-1,2,3]) prime(m+j*heading);
   }
 }
 let loading, unavailable = false;
 function prepare() {
   if (!painter) {
     if (!loading) {
       loading = displayData().then(data => {
         if (!data) {
           unavailable = true;
           wake();
           return;
         }
         painter = particleGallery(data);
         prepare();
         wake();
       });
     }
     return;
   }
   if(!queue&&thumbs.length){
     function preview(){
       const cn=thumbs.shift();
       const tc=cn.getContext('2d',{alpha:false}),px=tc.createImageData(cn.width,cn.height);
       painter(px.data,cn.width,cn.height,+cn.dataset.idx);
       tc.putImageData(px,0,0);
       queue=thumbs.length?requestAnimationFrame(preview):0;
     }
     queue=requestAnimationFrame(preview);
   }
 }
 // No film frames are requested until a visitor opens the close-ups.
 function approach(index, reduced) {
   if (index > 0 && index < 4) {
     prime(index * N);
     if (!reduced) warm(0);
   }
   if (index === 4) prepare();
 }
 function resize(v){
   view=v;
   ratio=Math.min(Math.max(1.4,devicePixelRatio||1),2.3,2540/v.w,2140/v.h,Math.sqrt(3400000/(v.w*v.h)));
   if (plane.width > 300) { plane.width = 1; plane.height = 1; }
   oldPlate=oldDots='';
 }
 function ramp(ctx,x,y,l,h,paper,points){
   const g=ctx.createLinearGradient(x,y,l,h);
   for(const [at,a] of points)g.addColorStop(at,'rgba('+paper+','+a+')');
   ctx.fillStyle=g;ctx.fillRect(0,0,view.w,view.h);
 }
 function ribbon(q){
   const {a,z,w,h,portrait}=view, k=Math.min(q,3)*N;
   warm(k);
   // An instantaneous chapter jump should not magnify the distant overview
   // while the correct high-resolution frame is still decoding.
   if (lowMotion.matches && !shots.get(k)?.ready) return Boolean(oldPlate);
   let i=Math.floor(k),j=Math.ceil(k);
   while(i>=0&&!shots.get(i)?.ready)i--;
   while(j<=last&&!shots.get(j)?.ready)j++;
   if(i<0)i=j;
   if(j>last)j=i;
   if(!shots.get(i)?.ready)return false;
   if (j-i>3) {if(k-i<j-k)j=i;else i=j}
   if (Math.abs(i - k) > 4 && Math.abs(j - k) > 4 && oldPlate) return true;
   const signature=[k,i,j].join('_');
   if(signature===oldPlate)return true;
   oldPlate=signature;
   const aa=Math.floor(k),bb=Math.ceil(k);
   const [span,ice,u,v]=mixList(path.marks[aa],path.marks[bb],k-aa);
   const paper=[255-Math.round(34*ice),255-Math.round(5*ice),255-Math.round(4*ice)].join(',');
   const shift=smooth(0,1,q),W=lerp(a[2],z[2],shift);
   const X=lerp(a[0],z[0],shift)+W*u,Y=lerp(a[1],z[1],shift)+W*v;
   if (plane.width !== Math.round(w * ratio) || plane.height !== Math.round(h * ratio)) {
     plane.width = Math.round(w * ratio);
     plane.height = Math.round(h * ratio);
   }
   film.setTransform(ratio,0,0,ratio,0,0);
   film.globalAlpha=1;film.fillStyle='rgb('+paper+')';film.fillRect(0,0,w+1,h+1);
   film.imageSmoothingEnabled=true;film.imageSmoothingQuality='high';
   function show(ix,opacity){
     const [s,,x,y]=path.marks[ix];
     // Both neighbouring camera samples are registered on a single bend before interpolation.
     const width=W*s/span;
     film.globalAlpha=opacity;
     film.drawImage(shots.get(ix).img,X-width*(.5+x),Y-width*(.5+y),width,width);
   }
   show(i,1);
   if(i!==j)show(j,(k-i)/(j-i));
   film.globalAlpha=1;
   // Edge falloff follows the window, so short and portrait screens keep a clear type area.
   const f=smooth(0,.295,q);
   const edge=W*.5, left=X-u*W-edge,top=Y-v*W-edge;
   if(f>0){
     const L=portrait?left:Math.max(left,w*.222),d=portrait ? 0.087*W:Math.min(.285*w,.38*W);
     const b=portrait?Math.max(top,view.zTop):Math.max(top,0);
     const T=portrait?Math.min(.21*W,.17*h):.155*h;
     ramp(film,L,0,L+d,0,paper,[[0,f],[.23,f*.89],[1,0]]);
     ramp(film,0,b,0,b+T,paper,[[0,f],[.34,f*.56],[1,0]]);
     const bot=Math.min(h,top+W);
     ramp(film,0,bot,0,bot-h*(portrait ? 0.185:.215),paper,[[0,f],[.17,.87*f],[1,0]]);
     if(left+W<w+.086*W){
       const reach=lerp(.085,.019,smooth(.5,.985,q));
       ramp(film,left+W,0,left+(1-reach)*W,0,paper,[[0,f],[1,0]]);
     }
   }
   return true;
 }
 function gallery(u,model,yaw,pitch,moving){
   if (!painter) return;
   const {w,h,z,g}=view;
   const r=Math.min(ratio,moving?Math.min(1380/Math.max(w,h),1.52):ratio);
   const width=Math.round(w*r),height=Math.round(h*r);
   const key=[Math.round(u*10000),model,yaw,pitch,width,height].join('_');
   if(key===oldDots)return;
   oldDots=key;
   if(!pixels||dust.width!==width||dust.height!==height){
     dust.width=width;dust.height=height;
     pixels=dots.createImageData(width,height);
   }
   const cam=projection(path,u,z.map(x=>x*r),g.map(x=>x*r),yaw,pitch);
   painter(pixels.data,width,height,model,cam);
   dots.putImageData(pixels,0,0);
 }
 function render(q,model,yaw,pitch,moving){
   const u=q-3,dark=smooth(.105,.31,u);
   if (q > 2.1) prepare();
   // Keep the numerical comparison usable even if the display file fails to load.
   const state = q <= 3 ? 'idle' : painter ? 'ready' : unavailable ? 'fallback' : 'loading';
   if (dust.dataset.state !== state) {
     dust.dataset.state = state;
     status.hidden = state === 'ready' || state === 'idle';
     status.textContent = status.hidden ? '' : unavailable
       ? '点描を読み込めませんでした。下の番号を選ぶと、各予測のずれを数値で確認できます。'
       : '点描を読み込んでいます…';
     target.inert = unavailable;
     reset.hidden = !status.hidden;
   }
   const usePlate=q>0&&dark<1&&ribbon(q);
   whole.style.visibility=usePlate?'hidden':'inherit';
   plane.style.visibility=usePlate?'visible':'hidden';
   dust.style.visibility=dark>0?'visible':'hidden';
   wash.style.opacity=String(4*dark*(1-dark));
   if(dark>0){
     dust.style.opacity=String(dark);
     gallery(u,u>.749?model:0,yaw,pitch,moving);
   }
 }
 thumbs.forEach((cn,i)=>cn.dataset.idx=i);
 return {resize,render,approach};
}
