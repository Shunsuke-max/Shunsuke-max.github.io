// A single ruled surface with three configurations. The copper filament
// follows the folds, a path from the floor experiment, and the audio envelope.
export function createSilk(el, flight) {
  const gl = el.getContext('webgl2', {
    alpha: false,
    antialias: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const { sin, cos, PI, sqrt, pow, exp, abs, max, min, hypot } = Math,
    tau = 2 * PI;
  // Normalised 12.5 ms RMS samples from the two phrases in wonder-wide.mp4.
  // They shape the width and twist of the third surface.
  const speech = new Float32Array([
    0.0363, 0.0501, 0.0561, 0.0553, 0.0517, 0.0485, 0.0465, 0.0458, 0.0527, 0.0889, 0.1911, 0.3604, 0.5245, 0.6075,
    0.618, 0.6121, 0.6269, 0.6676, 0.7248, 0.7864, 0.8429, 0.8886, 0.9293, 0.972, 1.0, 0.9739, 0.8685, 0.7078,
    0.5532, 0.4563, 0.4337, 0.4838, 0.5861, 0.6904, 0.7547, 0.7798, 0.7855, 0.7818, 0.7766, 0.7897, 0.8427, 0.9213,
    0.9697, 0.9497, 0.8705, 0.7512, 0.6145, 0.5136, 0.4882, 0.5028, 0.4973, 0.4609, 0.4155, 0.374, 0.3393, 0.3139,
    0.2999, 0.291, 0.2784, 0.2634, 0.2556, 0.2582, 0.2613, 0.254, 0.2333, 0.1997, 0.1601, 0.1288, 0.1123, 0.1046,
    0.1003, 0.0993, 0.1009, 0.1042, 0.1088, 0.1136, 0.1165, 0.1155, 0.1049, 0.0788, 0.0565, 0.0793, 0.0908, 0.0912,
    0.0868, 0.083, 0.081, 0.0799, 0.0831, 0.1038, 0.1681, 0.2871, 0.4236, 0.5221, 0.5694, 0.591, 0.6181, 0.6637,
    0.7217, 0.7805, 0.8347, 0.8862, 0.9395, 0.9862, 1.0, 0.9505, 0.83, 0.6745, 0.5455, 0.4863, 0.5048, 0.58,
    0.6619, 0.699, 0.6843, 0.6513, 0.6297, 0.6336, 0.6672, 0.7155, 0.7532, 0.772, 0.787, 0.8197, 0.863, 0.8722,
    0.8115, 0.6875, 0.5476, 0.4566, 0.4361, 0.4396, 0.4208, 0.3832, 0.3489, 0.324, 0.3043, 0.2882, 0.2766, 0.2677,
    0.2561, 0.2405, 0.2285, 0.2293, 0.2429, 0.2542, 0.2416, 0.2008, 0.1528, 0.1202, 0.1061, 0.1022, 0.1014, 0.0986,
    0.0922, 0.0885, 0.0923, 0.0978, 0.0922, 0.0697,
  ]);
  const clamp = (x) => max(0, min(1, x)),
    blend = (a, b, t) => a + (b - a) * t;
  const p3 = (a, b, t) => [blend(a[0], b[0], t), blend(a[1], b[1], t), blend(a[2], b[2], t)];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  function unit(v) {
    const d = hypot(...v) || 1;
    return v.map((x) => x / d);
  }
  const dir = (a, b) => unit(add(a, b, -1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rx = ([x, y, z], v) => [x, cos(v) * y - sin(v) * z, sin(v) * y + cos(v) * z];
  const ry = ([x, y, z], v) => [cos(v) * x + sin(v) * z, y, -sin(v) * x + cos(v) * z];
  const rz = ([x, y, z], v) => [cos(v) * x - sin(v) * y, sin(v) * x + cos(v) * y, z];
  const spiral = (t) => [
    0.304 * (sin(t) + 2 * sin(t * 2)),
    0.3 * (cos(t) - 2 * cos(t * 2)),
    0.47 * sin(t * 3 + 0.36),
  ];
  function envelope(u) {
    const ss = clamp(u) * (speech.length - 1),
      i = Math.floor(ss);
    return blend(speech[i], speech[i + 1] ?? 0, ss - i);
  }
  function foldSurface(u, v) {
    const t = tau * u + 0.35;
    const center = spiral(t),
      T = dir(spiral(t + 0.001), spiral(t - 0.001));
    const N = unit(cross(T, [0, 0, 1])),
      B = cross(T, N);
    const twist = 0.54 + 1.14 * sin(3 * t + 0.85) + 0.26 * sin(t + 0.45);
    const d = (0.213 + 0.024 * cos(t * 3 + 0.15)) * v * (0.79 + 0.21 * cos(3 * t));
    const w = 0.051 * (1 - v * v) + 0.0085 * sin(4 * v + 5 * t);
    const p = add(add(center, N, d * cos(twist) - w * sin(twist)), B, w * cos(twist) + d * sin(twist));
    const [x, y, z] = rz(ry(rx(p, 0.19), -0.25), 0.08);
    return [1.18 * x, 0.958 * y + 0.016, z];
  }
  function gate(u, v) {
    const t = tau * u + 1.83;
    const rad = 0.826 + 0.078 * cos(v * 3.12) + 0.078 * sin(3 * t + v * 1.3);
    let p = [rad * cos(t), rad * sin(t), 0.346 * v + 0.094 * cos(2 * t + 0.4)];
    p = rz(ry(rx(p, 0.06), 0.905), -0.575);
    return [p[0] * 1.12, p[1] * 1.06, p[2]];
  }
  function loud(u) {
    let total = 0;
    for (let j = -10; j <= 10; j++) total += (envelope(u + j * 0.008) * (0.5 + 0.5 * cos((j * PI) / 11))) / 11;
    return total;
  }
  function voice(u, v) {
    const a = loud(u),
      t = u * tau,
      c = sin(PI * clamp(u));
    const twist = 2.16 * sin(t + -1.2) + 0.45 * sin(2 * t + 0.52);
    const wide = 0.022 + 0.312 * c + 0.186 * a;
    const x = 2.41 * (u - 0.5) + (0.29 * c + 0.022) * v * sin(t + 0.74);
    const y =
      0.33 * (u - 0.5) +
      (0.39 * c + 0.1 * a) * sin(t * 1.85 + -0.45) +
      v * wide * cos(twist) +
      0.12 * (1 - v * v) * sin(2 * t - 0.62);
    const z = 0.46 * cos(t * 1.18 - 0.5) + v * wide * sin(twist) + 0.09 * (1 - v * v);
    return [x, 1.26 * y, z];
  }
  const skins = [foldSurface, gate, voice];
  function strand(i, u) {
    if (i === 0) {
      const t = u * tau;
      let p = foldSurface(u, 0.75 + 0.38 * cos(2 * t - 0.3));
      return add(p, [0.038 * sin(t), 0.037 * cos(t), 0.042]);
    }
    if (i === 1) {
      const f = clamp(u) * (flight.length - 1),
        j = Math.floor(f);
      const [x, y] = flight[j],
        [x2, y2] = flight[j + 1] || flight[j];
      return [blend(x, x2, f - j), 1.24 * (blend(y, y2, f - j) - 0.427), 1.88 * (u - 0.5) + 0.12];
    }
    const t = tau * u,
      e = loud(u);
    return [
      2.48 * (u - 0.5),
      0.38 * (u - 0.5) + (0.1 + 0.32 * e) * sin(1.71 * t - 1.52) + 0.06 * sin(t + 0.42),
      0.4 * cos(1.7 * t - 0.2) + 0.18,
    ];
  }
  function wire(i, u, v) {
    const p = strand(i, u),
      T = dir(strand(i, u + 0.0002), strand(i, u - 0.0002));
    const A = unit(cross(T, [0, 0, 1])),
      B = cross(T, A);
    const width = i === 0 ? 0.0076 : i === 1 ? 0.0072 : 0.0065;
    return add(add(p, A, width * cos(v * PI)), B, width * sin(v * PI));
  }
  const vs = `#version 300 es
 precision highp float;
 layout(location=0) in vec2 st;
 layout(location=1) in vec3 a;layout(location=2) in vec3 b;layout(location=3) in vec3 c;
 layout(location=4) in vec3 ax;layout(location=5) in vec3 bx;layout(location=6) in vec3 cx;
 layout(location=7) in vec3 ay;layout(location=8) in vec3 by;layout(location=9) in vec3 cy;
 uniform vec3 phase;
 uniform vec2 fit;
 uniform vec2 rot;
 uniform vec3 offset;
 uniform float scale;
 out vec3 N;out vec3 P;out vec2 uv;out vec3 T;out vec3 B;
 vec3 turn(vec3 p){
  p.xz=mat2(cos(rot.x),-sin(rot.x),sin(rot.x),cos(rot.x))*p.xz;
  p.xy=mat2(cos(rot.y),sin(rot.y),-sin(rot.y),cos(rot.y))*p.xy;
  return p;
 }
 void main(){
  uv=st;
  P=turn((a*phase.x+b*phase.y+c*phase.z)*scale+offset);
  T=normalize(turn(ax*phase.x+bx*phase.y+cx*phase.z));
  B=normalize(turn(ay*phase.x+by*phase.y+cy*phase.z));
  N=normalize(cross(T,B));
  gl_Position=vec4(P.xy*fit*(1.+P.z*.042),-P.z*.32,1.);
 }`;
  const fs = `#version 300 es
 precision highp float;
 in vec3 N;in vec3 P;in vec2 uv;in vec3 T;in vec3 B;
 uniform vec3 phase;uniform int mode;uniform float orb;
 out vec4 col;
 const float pi=3.141592653589793;
 float sat(float a){return clamp(a,0.,1.);}
 float sq(float x){return x*x;}
 float spec(float k,float n){return pow(max(k,0.),n);}
 float line(float x,float width){
  float f=max(fwidth(x),.002),l=abs(fract(x+.5)-.5);
  return (1.-smoothstep(width-.55*f,width+.55*f,l))*max(.0,1.-smoothstep(.44,1.15,f));
 }
 void main(){
  vec3 n=normalize(N);if(n.z<0.)n=-n;
  float dotV=max(.0001,n.z),s=uv.x,q=.5*(1.+uv.y);
  vec3 r=reflect(vec3(.0,.0,-1.),n);
  vec3 up=normalize(vec3(-.47,.75,.61));
  float light=dot(up,n),L=light*.5+.5;
  float k=dot(up,r),edge=pow(1.-dotV,2.);
  float top=spec(k,22.),glint=spec(k,84.);
  float sky=smoothstep(.3,.85,r.y);
  float window1=exp(-sq((r.x+.51+.24*r.y)*7.))*smoothstep(.28,.99,r.z);
  float window2=exp(-sq((r.y-.62+.33*r.x)*12.))*smoothstep(.01,.97,r.z);
  float back=exp(-sq((r.x-.25*r.y-.68)*7.))*(1.-smoothstep(.2,.95,r.z));
  float rim=smoothstep(.935,.998,abs(uv.y));
  if(mode==2||mode==3){
   float v=.025+.73*L+.12*sky-.13*edge+.03*P.z;
   vec3 body=mix(vec3(.46,.035,.014),vec3(1.24,.535,.399),sat(v));
   body+=vec3(.053,.077,.074)*sky;
   body+=vec3(.98,.87,.7)*(glint*.78+top*.57+window1*.13+window2*.09);
   body+=vec3(.7,.87,.83)*(.38*edge+back*.22);
   body+=vec3(.35,.16,.081)*exp(-sq((n.y+.85)*12.));
   if(mode==3){
     body+=vec3(.58,.73,.63)*spec(dot(r,normalize(vec3(.68,.64,-.36))),45.);
     body+=vec3(.31,.08,.02)*exp(-sq((n.y+.47)*3.));
   }
   if(mode==2&&phase.y>.77&&s>orb&&fract(s*51.)>.50)discard;
   col=vec4(body,1.);return;
  }
  // Two directions of fine ribbing and a small polished lip at the edges.
  float nLines=phase.x*76.+phase.y*52.+phase.z*94.;
  float rib=line(q*nLines,.112);
  float rib2=line(q*nLines-.34,.125);
  float comb=.125*line(s*mix(259.,200.,phase.y),.105);
  float pleat=sin(q*2.*pi*nLines*.238);
  float crease=smoothstep(.88,.985,abs(uv.y));
  float fres=1.-dotV;
  float a=.90+.105*sin(12.566*s-1.2)+.056*sin(q*5.+6.28*s);
  float tint=sat(.47-.55*P.z+.18*uv.y);
  float band=.5+.5*cos(12.5664*q+.63*sin(6.2832*s));
  float ends=smoothstep(.977,1.,abs(uv.y));
  float depth=(.23+.54*fres+.33*edge+.027*pleat+.50*rib+.11*comb+.33*crease);
  depth*=a*(1.-.39*sky-.22*window1)*(.65+.52*tint)*(.65+.44*band);
  // Soft contact darkening along the crossing folds.
  float occ=smoothstep(-.04,.4,-P.z),width=.19+.055*phase.y;
  depth*=1.0+.38*occ;
  depth+=.16*ends+.14*line(q*9.,.04);
  depth*=1.-.12*phase.z;
  if(mode==0){
   vec3 absorp=mix(vec3(2.99,.43,.55),vec3(2.82,.88,.78),tint);
   col=vec4(exp(-absorp*depth),1.);
   return;
  }
  float sinAniso=1.-sq(dot(normalize(T),normalize(vec3(-.24,.56,.82))));
  float streak=spec(sinAniso,16.);
  float fresDark=sat(.19+.72*fres+.20*tint+.22*band);
  vec3 jade=mix(vec3(.10,.79,.72),vec3(.0,.135,.147),fresDark);
  jade+=vec3(.06,.16,.11)*(L-.44);
  jade*=1.-.34*comb-.27*rib-.05*pleat;
  float shine=glint*.42+top*.37+window1*.63+window2*.52+.33*sky+.23*streak+.61*back;
  shine+=.46*rib2+.16*spec(1.-rim,2.)*streak;
  shine+=.69*line(q*9.-.087,.013)+.14*line(q*5.,.018);
  shine*=1.-.31*occ;
  shine=sat(shine+.24*rim);
  vec3 gloss=vec3(.99,1.,.98);
  vec3 surface=mix(jade,gloss,shine);
  float dens=sat(.085+.17*fresDark+.22*edge+.69*shine+.22*crease+.16*comb);
  if(mode==4){col=vec4(mix(jade,gloss,.24+shine*.8),.27+.27*shine);return;}
  col=vec4(surface,dens);
 }`;
  function shader(type, src) {
    const obj = gl.createShader(type);
    gl.shaderSource(obj, src);
    gl.compileShader(obj);
    if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(obj));
    return obj;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const loc = (name) => gl.getUniformLocation(prog, name);
  const U = {};
  for (const n of ['phase', 'mode', 'fit', 'rot', 'offset', 'scale', 'orb']) U[n] = loc(n);
  function geometry(nu, nv, evaluate) {
    const stride = 29,
      vertices = (nu + 1) * (nv + 1);
    const f = new Float32Array(stride * vertices),
      idx = new Uint16Array(nu * nv * 6);
    let h = 0;
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const k = i * (nv + 1) + j,
          u = i / nu,
          v = (2 * j) / nv - 1;
        f[k * stride] = u;
        f[k * stride + 1] = v;
        for (let z = 0; z < 3; z++) f.set(evaluate(z, u, v), k * stride + 2 + 3 * z);
        if (i && j) {
          idx[h++] = k;
          idx[h++] = k - 1;
          idx[h++] = k - nv - 1;
          idx[h++] = k - 1;
          idx[h++] = k - nv - 2;
          idx[h++] = k - nv - 1;
        }
      }
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const d = (i * (nv + 1) + j) * stride + 2,
          ds = (nv + 1) * stride;
        for (let k = d; k < d + 9; k++) {
          f[k + 9] = f[k + (i < nu ? ds : 0)] - f[k - (i > 0 ? ds : 0)];
          f[k + 18] = f[k + (j < nv ? stride : 0)] - f[k - (j > 0 ? stride : 0)];
        }
      }
    const arr = gl.createVertexArray();
    gl.bindVertexArray(arr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    for (let i = 0; i < 10; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i ? 3 : 2, gl.FLOAT, false, stride * 4, (i ? 2 + 3 * (i - 1) : 0) * 4);
    }
    return (mode) => {
      gl.bindVertexArray(arr);
      gl.uniform1i(U.mode, mode);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };
  }
  // Loose threads and grains are attached to material coordinates, not the screen.
  function makeDew() {
    const pt = gl.createProgram();
    gl.attachShader(
      pt,
      shader(
        gl.VERTEX_SHADER,
        `#version 300 es
   precision highp float;
   layout(location=0)in vec3 a; layout(location=1)in vec3 b;layout(location=2)in vec3 c;
   layout(location=3)in vec4 spec;
   uniform vec3 phase;uniform vec2 fit;uniform vec2 rot;uniform float size;
   out vec4 ink;out float opacity;
   void main(){
    vec3 p=a*phase.x+b*phase.y+c*phase.z;
    p.xz=mat2(cos(rot.x),-sin(rot.x),sin(rot.x),cos(rot.x))*p.xz;
    p.xy=mat2(cos(rot.y),sin(rot.y),-sin(rot.y),cos(rot.y))*p.xy;
    gl_Position=vec4(p.xy*fit*(1.+p.z*.042),-p.z*.32-.0001,1.);
    vec3 jade=mix(vec3(.016,.22,.24),vec3(.10,.67,.61),spec.y);
    vec3 tint=spec.z>.874?vec3(.94,.32,.14):jade;
    if(spec.z<.175)tint=vec3(1.,1.,.96);
    float amount=phase.x*.35+phase.y*.14+phase.z;
    float wt=1.-smoothstep(amount-.12,amount,spec.w);
    float f=size*spec.x*(.55+.45*wt);
    gl_PointSize=max(1.05,f);
    ink=vec4(tint,f);
    opacity=wt*.90*min(f,1.);
   }`
      )
    );
    gl.attachShader(
      pt,
      shader(
        gl.FRAGMENT_SHADER,
        `#version 300 es
   precision highp float;
   in vec4 ink;in float opacity;out vec4 col;
   void main(){
    vec2 v=gl_PointCoord-vec2(.5);
    float w=length(v);
    if(w>.5)discard;
    float specular=exp(-120.*dot(v+vec2(.138),v+vec2(.138)))*min(1.,ink.w*.2);
    col=vec4(ink.rgb+vec3(specular*.67),opacity*(1.-smoothstep(.25,.50,w)));
   }`
      )
    );
    gl.linkProgram(pt);
    if (!gl.getProgramParameter(pt, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pt));
    const L = Object.fromEntries(['phase', 'rot', 'fit', 'size'].map((k) => [k, gl.getUniformLocation(pt, k)]));
    let seed = 8235;
    const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const n = 10200,
      d = new Float32Array(n * 13),
      g = () => r() + r() + r() - 1.5;
    for (let k = 0; k < n; k++) {
      const u = r(),
        side = r() < 0.52 ? -1 : 1;
      const v = side * (0.97 + g() * 0.103);
      const cloud = r(),
        spread = cloud ** 2.7;
      const dx = g(),
        dy = g(),
        dz = g(),
        mag = r();
      for (let i = 0; i < 3; i++) {
        const ps = skins[i](u, v),
          noise = i === 2 ? 0.084 + 0.31 * spread : 0.019 + 0.275 * spread;
        d.set(add(ps, [dx, dy, dz], noise), k * 13 + i * 3);
      }
      d.set([0.0026 + 0.005 * mag ** 4 + 0.012 * r() ** 51, r(), r(), r()], k * 13 + 9);
    }
    const arr = gl.createVertexArray();
    gl.bindVertexArray(arr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 3 ? 4 : 3, gl.FLOAT, false, 52, 12 * i);
    }
    return (weights, rot, fit, k) => {
      gl.useProgram(pt);
      gl.bindVertexArray(arr);
      gl.uniform3fv(L.phase, weights);
      gl.uniform2fv(L.rot, rot);
      gl.uniform2fv(L.fit, fit);
      gl.uniform1f(L.size, k);
      gl.drawArrays(gl.POINTS, 0, n);
    };
  }

  const surface = geometry(372, 40, (i, u, v) => skins[i](u, v));
  const thread = geometry(448, 12, wire);
  const echoes = geometry(336, 16, (i, u, v) => {
    const p = skins[i](u, -v * 0.92);
    if (i === 0) return add(p, [0.02 * sin(u * tau), 0.016 * cos(u * tau), -0.06]);
    if (i === 1) return [p[0] * 0.87, p[1] * 0.87, p[2] * 0.87];
    return [p[0] * 0.97, p[1] * 0.63 + 0.16 * cos(u * tau + 0.8), p[2] * -0.85 - 0.08];
  });
  const glints = makeDew();
  const sphere = geometry(54, 36, (i, u, v) => [
    cos(u * tau) * cos((v * PI) / 2),
    sin((v * PI) / 2),
    sin(u * tau) * cos((v * PI) / 2),
  ]);
  const position = (o, k) => {
    gl.uniform3fv(U.offset, o);
    gl.uniform1f(U.scale, k);
  };
  function lightOrb(weights, u, k) {
    const point = add(add([0, 0, 0], strand(0, u), weights[0]), strand(1, u), weights[1]);
    position(add(point, strand(2, u), weights[2]), k);
    sphere(3);
  }
  gl.clearColor(229 / 255, 247 / 255, 245 / 255, 1);
  gl.depthFunc(gl.LEQUAL);
  function paint(t) {
    const angle = clamp(t),
      b = clamp(t - 1),
      w = [1 - angle, angle - b, b],
      bend = sin(t * PI);
    const width = el.width,
      height = el.height;
    gl.useProgram(prog);
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fit = min(width / 2.94, height / 2.5) * (1 + 0.105 * bend * bend);
    gl.uniform2f(U.fit, (fit * 2) / width, (fit * 2) / height);
    gl.uniform3fv(U.phase, w);
    gl.uniform2f(U.rot, 0.34 * bend, 0.16 * bend);
    const orb = clamp(0.742 + 0.56 * (t - 1));
    gl.uniform1f(U.orb, orb);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    position([0, 0, 0], 1);
    thread(2);
    lightOrb(w, orb, 0.009 + 0.161 * w[1]);
    position([0, 0, 0], 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    gl.depthMask(false);
    surface(0);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    surface(1);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    surface(1);
    gl.uniform1f(U.scale, 1);
    echoes(4);
    glints(w, [0.34 * bend, 0.16 * bend], [(fit * 2) / width, (fit * 2) / height], fit, t);
    gl.useProgram(prog);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return { paint };
}
