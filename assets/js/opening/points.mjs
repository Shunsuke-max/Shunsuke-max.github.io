import { lerp } from './projection.mjs';

/* Orthographic point projection. Pre-aligned display paths for all five plates. */
export function particleGallery(input) {
  const paths = new Int16Array(input), count = 2962, cut = 2473;
  const clamp = x => Math.min(1,Math.max(0,x));
  function shape(model) {
    const cloud = new Float32Array(1100000), p = new Float32Array(count*7);
    for(let m=0;m<p.length;m++)p[m]=paths[model*count*7+m]/(m%7<3?620:m%7<6?16000:30000);
    let seed=1031,num=0;
    function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
    for(const [a,b,warm] of [[0,cut,0],[cut,count,1]]) {
      const step=.234;
      for(let i=a,goal=0,s=0;i<b-1;i++){
        const j=i*7,x=p[j],y=p[j+1],z=p[j+2];
        const dx=p[j+7]-x,dy=p[j+8]-y,dz=p[j+9]-z;
        const l=Math.hypot(dx,dy,dz);
        for(;goal<s+l;goal+=step){
          const t=(goal-s)/l;
          const q=k=>p[j+k]*(1-t)+p[j+7+k]*t;
          const h=q(3),v=q(4),w=q(5),oc=q(6);
          const nx=dy*w-dz*v,ny=dz*h-dx*w,nz=dx*v-dy*h;
          const inv=1/Math.max(.0001,Math.hypot(nx,ny,nz));
          for(let lane=-6;lane<=6;lane++){
            const u=lane/6,e=Math.abs(u),spark=rnd(),rim=lane===-6||lane===6;
            const g=t+(rnd()-.5)*.07/l;
            const lift=.177*Math.sqrt(1-u*u);
            cloud[num++]=x+dx*g+h*u+nx*inv*lift;cloud[num++]=y+dy*g+v*u+ny*inv*lift;cloud[num++]=z+dz*g+w*u+nz*inv*lift;
            cloud[num++]=nx*inv;cloud[num++]=ny*inv;cloud[num++]=nz*inv;cloud[num++]=oc;
            cloud[num++]=warm;cloud[num++]=rim?1:0;cloud[num++]=spark;
          }
        }
        s+=l;
      }
    }
    return cloud.slice(0,num);
  }
  const models=[];
  let scratch=new Float32Array(1),depth=new Float32Array(1);
  function paint(rgba,W,H,model,cam=null) {
    const mini=!cam;
    if(!models[model])models[model]=shape(model);
    const pts=models[model], total=pts.length;
    if(scratch.length<total)scratch=new Float32Array(total);
    const M=mini?[1,0,0,0,1,0,0,0,1]:cam.M;
    let sc=Math.min(W/92,H/58),cx=W*.5,cy=H*.5;
    if(cam){
      const {g,off,a,p,pos,near}=cam;
      let {w,h}=cam;
      // Bounds depend on the complete set, preserving the scale on model changes.
      if(cam.turning)for(let j=0;j<paths.length;j+=21){
        const x=paths[j]/620,y=paths[j+1]/620,z=paths[j+2]/620;
        w=Math.max(w,Math.abs(M[0]*x+M[1]*y+M[2]*z-off[0])+2.2);
        h=Math.max(h,Math.abs(M[3]*x+M[4]*y+M[5]*z-off[1])+2.2);
      }
      const far=Math.min(g[2]/(w*2),g[3]/(h*2));
      sc=near*Math.pow(far/near,a);
      cx=lerp(pos[0],g[0]+far*(p[0]-off[0]),a)-sc*p[0];
      cy=lerp(pos[1],g[1]+far*(p[1]-off[1]),a)-sc*p[1];
    }
    const cell=Math.max(2,Math.ceil(sc*.46));
    const nx=Math.ceil(W/cell),ny=Math.ceil(H/cell);
    if(depth.length<nx*ny)depth=new Float32Array(nx*ny);
    depth.fill(-80);
    let arr=new Uint32Array(rgba.buffer,rgba.byteOffset,W*H);
    arr.fill(0xff141000);
    for(let i=0;i<total;i+=10){
      const dx=pts[i],dy=pts[i+1],dz=pts[i+2];
      const rx=M[0]*dx+M[1]*dy+M[2]*dz,ry=M[3]*dx+M[4]*dy+M[5]*dz;
      const x=cx+sc*rx, y=cy+sc*ry, z=M[6]*dx+M[7]*dy+M[8]*dz;
      const key=((y/cell)|0)*nx+((x/cell)|0);
      scratch[i]=x;scratch[i+1]=y;scratch[i+2]=z;scratch[i+3]=key;
      if(x>0&&x<W&&y>0&&y<H&&z>depth[key])depth[key]=z;
    }
    for(let i=0;i<total;i+=10){
      const x=scratch[i],y=scratch[i+1],z=scratch[i+2],key=scratch[i+3];
      if(x<1||x>W-1||y<1||y>H-1)continue;
      const back=.18+.82/(1+.12*Math.max(0,depth[key]-z-.26)**2);
      const jx=pts[i+3],jy=pts[i+4],jz=pts[i+5];
      const kx=M[0]*jx+M[1]*jy+M[2]*jz,ky=M[3]*jx+M[4]*jy+M[5]*jz,kz=M[6]*jx+M[7]*jy+M[8]*jz;
      const occ=pts[i+6],warm=pts[i+7],edge=pts[i+8],spark=pts[i+9];
      const diff=.5+.5*(.46*kz-.35*kx-.81*ky)*Math.sign(kz);
      const shine=clamp(1-3.4*Math.abs(.59+kz*2*(ky+.3*kx)))**2;
      const shade=clamp(.1+diff*.72+.014*z+edge*.18-.21*occ+spark*.18);
      const frost=clamp((shade-.56)*1.92+edge*.32+shine*.45+.09*spark);
      const light=(.375+.668*shade+.1*spark+.13*edge)*back;
      const r=(warm?297:16+222*frost)*light;
      const g=(warm?73+168*frost:242+44*frost)*light;
      const b=(warm?38+168*frost:246+30*frost)*light;
      const radius=mini?.55:.04+sc*(.044+.014*edge+.009*spark+.016*shade);
      const spread=.56+radius;
      const loX=Math.max(0,Math.floor(x-spread)),hiX=Math.min(W-1,Math.ceil(x+spread));
      const loY=Math.max(0,Math.floor(y-spread)),hiY=Math.min(H-1,Math.ceil(y+spread));
      for(let v=loY;v<=hiY;v++){
        const yy=(v-y)*(v-y);
        for(let u=loX;u<=hiX;u++){
          const dd=yy+(u-x)*(u-x);
          if(dd>=spread*spread)continue;
          const alpha=Math.min(1,(spread-Math.sqrt(dd))*(mini?1.16:1.2));
          const a=(v*W+u)*4;
          rgba[a]=Math.max(rgba[a],r*alpha);
          rgba[a+1]=Math.max(rgba[a+1],16+g*alpha);
          rgba[a+2]=Math.max(rgba[a+2],20+b*alpha);
        }
      }
    }
  }
  return paint;
}
