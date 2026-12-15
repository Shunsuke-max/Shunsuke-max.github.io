/* Registered film / particle handoff. All distances use the same orthographic projection. */
const clamp01=x=>Math.min(1,Math.max(0,x));
const lerp=(a,b,f)=>a+(b-a)*f;
const smooth=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t)};
const mixList=(a,b,f)=>a.map((v,i)=>lerp(v,b[i],f));
function product(l,r){
 const out=[];
 for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)out.push(l[i]*r[j]+l[i+1]*r[j+3]+l[i+2]*r[j+6]);
 return out;
}
function viewing(yaw,pitch,roll){
 const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),e=Math.cos(roll),f=Math.sin(roll);
 return product([a,0,b,-d*b,c,d*a,-c*b,-d,c*a],[e,f,0,-f,e,0,0,0,1]);
}
function xy(m,p){
 return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2]];
}
// z = [centre x, centre y, square side of the last optical frame].
// g = [centre x, centre y, available width and height of the interactive sculpture].
function projection(path,u,z,g,az=0,el=0){
 const tall=g[3]>g[2]*.87;
 const w=tall?33.3:46,h=tall?40.5:29, off=tall?[3.6,3.9]:[0,0];
 const a=smooth(.30,.976,u),t=a*(path.turn.length-1);
 const i=Math.min(path.turn.length-2,Math.floor(t));
 const turn=mixList(path.turn[i],path.turn[i+1],t-i);
 const yaw=Math.atan2(Math.sin(az),Math.cos(az)),pitch=Math.atan2(Math.sin(el),Math.cos(el));
 const M=product(viewing(yaw*a,pitch*a,tall?.5*a:0),turn);
 const S=path.marks[path.marks.length-1],p=xy(M,path.spot);
 return {M, pos:[z[0]+z[2]*S[2],z[1]+z[2]*S[3]], near:z[2]/S[0],g,w,h,off,a,p,turning:!!(az||el)};
}

export { clamp01, lerp, smooth, projection, mixList };
