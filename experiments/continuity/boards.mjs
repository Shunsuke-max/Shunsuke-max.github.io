// Typeset the proof sheets. These are print artefacts and illustrative mockups only.
import {createCanvas, loadImage} from '@napi-rs/canvas';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const paper='#fbfaf6', ink='#0b2227', mute='#486065', accent='#05665f', line='#b6c9c7';
const sans='"Helvetica Neue","Arial","Hiragino Sans","Noto Sans CJK JP",sans-serif';
const mono='"Menlo","Liberation Mono",monospace';
const digits=n=>String(n).padStart(2,'0');
const chosen=[1,5,6,9,10,17], keys=['A','B','C'];
const titles=['Confluence','Interval','Resolution'];
const names=['Pleat','Torsion','Rise','Saddle','Transport','Leaves','Confluence','Mantle','Orbit',
             'Bridge','Interval','Corners','Double cover','Relief','Passage','Phyllotaxis','Frill',
             'Resolution','Sections','Hinge','Trace','Echo','Contact','Drift','Interference'];
const families=['Formation','Ensemble','Alignment','Generation','Representation','Interaction'];
const jp=['折る','重ねる','結ぶ','育てる','写し換える','響き合う'];
const phrases=['6枚の帯が、ひとつの点を通る。','2枚の面の間に、細い余白が生まれる。','点から線へ、線から面へ。'];
let canvas,g,W,H;
mkdirSync('review',{recursive:true});
mkdirSync('build/mock',{recursive:true});

function start(w,h,bg=paper,scale=1){
  W=w; H=h;
  canvas=createCanvas(w*scale,h*scale);
  g=canvas.getContext('2d');
  g.scale(scale,scale);
  rect(0,0,w,h,bg);
  g.imageSmoothingQuality='high';
}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function txt(s,x,y,size,color=ink,align='left',weight=400,font=sans,tracking=0){
  g.font=weight+' '+size+'px '+font;
  g.fillStyle=color; g.textAlign=align;
  g.letterSpacing=tracking+'px';
  g.fillText(s,x,y);
  const w=g.measureText(s).width;
  g.letterSpacing='0px';
  return w;
}
function tag(s,x,y,size=19,col=accent,align='left'){txt(s,x,y,size,col,align,400,mono)}
function rule(x,y,w,c=line){rect(x,y,w,1,c)}
function write(path,q=93){writeFileSync(path+'.jpg',canvas.toBuffer('image/jpeg',q))}
async function art(path,x,y,w,h,cover=false){
  const im=await loadImage(path);
  const scale=(cover?Math.max:Math.min)(w/im.width,h/im.height);
  const rw=im.width*scale,rh=im.height*scale;
  g.save();
  g.beginPath();g.rect(x,y,w,h);g.clip();
  g.drawImage(im,x+(w-rw)/2,y+(h-rh)/2,rw,rh);
  g.restore();
}
function head(no,title,end){
  txt('Morphē',58,66,37,ink,'left',400,sans,-1.2);
  tag('CONTINUITY OF FORM',W/2,63,18,mute,'center');
  tag('PLATE   '+no, W-60,63,19,accent,'right');
  rule(60,90,W-120);
  txt(title,56,185,72,ink,'left',300,sans,-2.7);
  txt(end,W-60,180,23,mute,'right');
}
function foot(s){
  rule(60,H-78,W-120);
  tag('MORPHĒ    /    FORM STUDIES',60,H-33,17,mute);
  txt(s,W-60,H-33,19,mute,'right');
}
async function survey(){
  start(2200,3128);
  head('01','One grammar. Many forms.','原型と 24 の造形実験');
  await art('build/survey/00.jpg',60,225,366,291);
  tag('00   /   CONTROL',519,296);
  txt('Pleat',517,378,61,ink,'left',300,sans,-1.7);
  txt('現在の曲面を比較の起点にする。',519,448,25,mute);
  tag('01 — 24    /    INDEX',1320,296);
  txt('帯や点をどのように結ぶか。',1320,370,31);
  txt('6つの問いに、それぞれ4通りの答えを描いた。',1320,421,24,mute);
  txt('緑の下線は次の比較へ進めた6案。',1320,472,22,accent);
  for(let r=0;r<6;r++){
    const y=548+r*418;
    rule(60,y,2080);
    tag('0'+(r+1),60,y+54,21);
    txt(families[r],58,y+130,38,ink,'left',400,sans,-1.2);
    txt(jp[r],60,y+184,23,mute);
    for(let j=0;j<4;j++){
      const i=1+4*r+j,x=410+j*436;
      await art('build/survey/'+digits(i)+'.jpg',x,y+12,422,341);
      tag(digits(i),x+22,y+387,20);
      txt(names[i],x+83,y+388,25);
      if(chosen.includes(i)) rect(x+22,y+397,28,3,accent);
    }
  }
  foot('すべて数理的な抽象図。分子構造や研究の測定値は含まない。');
  write('review/contact');
}
async function compare(kind){
  const mat=kind==='material', n=mat?4:6, cell=mat?438:292, dy=mat?342:249;
  const labels=mat?['Filament','Membrane','Wireframe','Solid surface']:
                    ['Soft','Side','Rim','Sage','Night','Warm'];
  start(2180,355+dy*6);
  head(mat?'02':'03',mat?'Material studies':'Light & colour',mat?'同じ形と視点で素材を替える':'光を比較し、色と構図を探る');
  for(let j=0;j<n;j++)txt(labels[j],376+j*cell+cell/2,254,25,mute,'center');
  for(const [r,i] of chosen.entries()){
    const y=281+r*dy;
    rule(60,y,W-120);
    tag(digits(i),60,y+60,22);
    txt(names[i],59,y+116,35,ink,'left',400,sans,-1.1);
    for(let j=0;j<n;j++){
      const p=mat?'shade/'+digits(i)+'-'+(j+1):'colour/'+digits(i)+'-'+j;
      await art('build/'+p+'.jpg',376+cell*j,y+4,cell-8,dy-9);
    }
  }
  foot(mat?'同じ行ではカメラと光を固定。格子の列は密度を抑えた。':'左の3列は光源のみを変更。右の3列は色、透過率、画面内の大きさも調整。');
  write('review/'+kind,92);
}
async function trio(){
  start(2160,1060);
  head('04','Continuity of Form','最終候補 3 案');
  for(const [j,k] of keys.entries()){
    const x=60+j*685;
    await art('build/masters/'+k+'-square-light.jpg',x,228,670,583,true);
    rule(x,838,661);
    tag(k+'   /   '+['06','10','17'][j],x,887,22);
    txt(titles[j],x+160,891,43,ink,'left',300,sans,-1.3);
    txt(phrases[j],x,950,24,mute);
  }
  foot('共点　／　余白　／　解像　　　　いずれも抽象的なブランド造形。');
  write('review/final',95);
}
async function angles(){
  start(2160,1620);
  head('05','View studies','視点を変えたときに残る特徴');
  for(const [j,k] of keys.entries()){
    const y=244+j*432;
    rule(60,y,W-120);
    tag(k,60,y+50,23);
    txt(titles[j],60,y+110,33);
    for(let n=0;n<4;n++)await art('build/angle/'+k+'-'+n+'.jpg',315+456*n,y+8,451,410);
  }
  foot('左から正面、別角度 1、別角度 2、縦位置用。各列の回転角は作品ごとに異なる。');
  write('review/angles');
}
async function scale(){
  start(1180,694);
  txt('Optical sizes',34,65,42,ink,'left',300,sans,-1.2);
  txt('原寸で比較',W-34,63,17,mute,'right');
  rule(34,91,W-68);
  for(const [j,s] of ['原図の縮小','小サイズ用の調整'].entries()){
    txt(s,213+482*j,125,17,accent);
    for(const [i,size] of [128,64,32].entries()){
      tag(size+' px',277+482*j+165*i,164,15,mute,'center');
    }
  }
  for(const [j,k] of keys.entries()){
    const y=185+j*157;
    rule(34,y,W-68);
    tag(k,34,y+65,17);
    txt(titles[j],34,y+100,23);
    for(let v=0;v<2;v++)for(const [i,n] of [128,64,32].entries()){
      await art('build/small/'+k+'-'+v+'-'+n+'.png',277+482*v+165*i-n/2,y+79-n/2,n,n);
    }
  }
  write('review/scale',98);
}
async function formats(){
  start(2190,1850);
  head('06','Light & dark','正方形、横長、縦長の対照');
  for(const [j,k] of keys.entries()){
    const y=228+j*505;
    rule(60,y,W-120);
    tag(k+'    /    '+titles[j].toUpperCase(),60,y+51,20);
    let x=60;
    for(const [format,w,h] of [['square',337,337],['wide',449,253],['tall',219,292]]){
      for(const bg of ['light','dark']){
        await art('build/masters/'+k+'-'+format+'-'+bg+'.jpg',x,y+273-h/2,w,h);
        x+=w+10;
      }
    }
  }
  foot('横長では左側に余白を確保。縦位置はカメラを回し、原図の縦横比を保つ。');
  write('review/formats');
}

const mark=await loadImage(Buffer.from(readFileSync('../../assets/pleat.svg','utf8')
    .replace('viewBox=', 'width="260" height="180" viewBox=')));

// Reference the current copy, grid, ink and wordmark. No executable controls here.
function header(m){
  const x=m?20:72,y=m?31:42,s=m?21:30;
  g.drawImage(mark,x,y-s*.57,s*1.64,s*1.14);
  txt('Morphē',x+2*s,y+s*.34,s,ink,'left',400,sans,-s*.05);
  const items=m?['EN','自己紹介','3D展示','作品']:['EN','GitHub ↗','自己紹介','3D展示','作品'];
  let right=W-x;
  for(const item of items){
    right-=txt(item,right,y+(m?4:5),m?12:14,ink,'right')+(m?14:39);
  }
  rule(x,2*y,W-2*x,'#ccd8d7');
}
function copy(m){
  const x=m?20:72,y=m?103:252;
  const length=txt('Shunsuke Asai',x,y,m?15.5:17,ink,'left',400,sans,-.35);
  rule(x+length+14,y-5,32,'#a1b6b6');
  txt('研究・開発',x+length+59,y,m?12:13,mute);
  for(const [j,s] of ['AIの予測を、','どう確かめるか。'].entries()){
    txt(s,x,(m?158:341)+j*(m?46:71),m?34:52,ink,'left',300,sans,m?-1:-1.6);
  }
  const lines=m?['薬学を学びながら、タンパク質の構造予測を',
                 '比べるツールを開発しています。動画解析では、',
                 '物体の分離に使う注意機構を追加学習し、',
                 '精度を評価しました。']:
                ['薬学を学びながら、タンパク質の構造予測を比べる',
                 'ツールを開発しています。動画解析では、物体の分離に',
                 '使う注意機構を追加学習し、精度を評価しました。'];
  for(const [j,s] of lines.entries())txt(s,x,(m?245:474)+j*(m?27:31),m?14.5:16,'#24393d');
  let left=x;
  for(const [j,s] of ['代表作品を見る','FoldLensの解析例'].entries()){
    const base=m?379:608;
    const w=m?(j?146:131):(j?172:148);
    txt(s,left,base,m?13.25:14);
    txt('↓',left+w,base,m?16:18,ink,'right');
    rule(left,base+15,w,ink);
    left+=w+(m?22:32);
  }
}
async function mock(j,m){
  const k=keys[j], w=m?390:1440,h=m?844:900;
  start(w,h,'#fbfcfa',2);
  const x=m?20:612,y=m?423:133, fw=m?350:756,fh=fw*.77;
  const size=2*fw,high=Math.round(2*fh);
  const tile=createCanvas(size,high), c=tile.getContext('2d');
  const src=await loadImage('build/mock/'+k+'-art.jpg');
  c.drawImage(src,0,0,size,high);
  c.globalCompositeOperation='destination-in';
  for(const [a,b] of [[size,0],[0,high]]){
    const grad=c.createLinearGradient(0,0,a,b);
    for(const [p,t] of [[0,0],[.073,1],[.927,1],[1,0]])grad.addColorStop(p,'rgba(0,0,0,'+t+')');
    c.fillStyle=grad; c.fillRect(0,0,size,high);
  }
  g.drawImage(tile,x,y,fw,fh);
  header(m);
  copy(m);
  for(const [x0,y0,d] of [[x,y+.05*fh,1],[x+fw,y+.95*fh,-1]]){
    rect(x0,y0,d*11,1,'#a1b6b6');
    rect(x0,y0,1,d*11,'#a1b6b6');
  }
  const cap=m?731:756;
  let left=m?x+65:x;
  for(const [n,s] of ['抽象図','距離行列','実験構造'].entries()){
    const width=txt(s,left,cap,m?12.3:13,n===0?accent:mute);
    if(n===0)rect(left,cap+10,width,1.5,accent);
    left+=width+(m?31:26);
  }
  txt(phrases[j],m?w/2:w-72,m?776:cap,m?12:13,mute,m?'center':'right');
  rule(m?20:72,m?822:817,m?350:1296,'#ccd8d7');
  if(!m){
    txt('代表作品',72,877,22);
    txt('01',612,877,16,accent);
    txt('FoldLens',684,877,24);
    txt('タンパク質構造予測の比較',1368,877,14,mute,'right');
  }
  write('build/mock/'+k+(m?'-mobile':'-desktop'),95);
}
async function mocks(){
  for(const j of [0,1,2])for(const m of [false,true])await mock(j,m);
  start(2120,3290,'#f1f4f1');
  head('07','In context','最初の画面で比較する　　1440 × 900   /   390 × 844');
  for(const [j,k] of keys.entries()){
    const y=240+988*j;
    tag(k+'   /   '+titles[j].toUpperCase(),60,y+9);
    await art('build/mock/'+k+'-desktop.jpg',60,y+36,1440,900);
    await art('build/mock/'+k+'-mobile.jpg',1590,y+36,900*390/844,900);
  }
  foot('現行サイトの見出しと本文を使った配置模型。公開サイトのキャプチャではない。');
  write('review/context',94);
}
if(process.argv[2]!=='mock'){
  await survey();
  await compare('material');
  await compare('light');
  await trio();
  await angles();
  await formats();
  await scale();
}
await mocks();
