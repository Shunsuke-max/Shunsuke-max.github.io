import { createScene } from './scene.mjs';
import { linkArt, envelope } from './field.mjs';
import { clamp01, lerp, smooth } from './projection.mjs';
import { setupWorks } from './works.mjs';

function mount(root) {
 const $ = s => root.querySelector(s);
 const all = s => Array.from(root.querySelectorAll(s));
 const bar = $('.mast'), room = $('.room'), journey = $('#journey'), guide = $('#fold-help');
 const A=$('#edition'),B=$('#story'),C=$('#show'),notes=$('#fold-notes'),figure=$('#dots');
 const nav=all('.fold-nav button'),steps=all('.stop'),chapters=all('.chapters [data-go]'),picks=all('.specimens button');
 const rows = all('.rows button');
 // The comparison label and the accessible chart must always report the same rounded value.
 const readings = rows.map(button => button.lastElementChild.textContent);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const scene=createScene($('.whole'),$('#plane'),$('#dust'),all('.specimens canvas'),request);
 let current=-1,stage=-1,model=0,az=0,el=0,drag,layout,raf=0,travel=null,prior=-1,quiet=0;
 let previousY=-1,deltaY=0,returnFrame=0;
 const intro=$('#home'),film=$('#film-plume'),works=$('#works'),foot=$('footer');
 let held;
 function motor(visible) {
   if (held === !visible) return;
   held = !visible;
   intro.dispatchEvent(new CustomEvent('fluxhold', {detail: held}));
 }
 const transfer = linkArt($('#transfer'), intro, $('.flux-art'), film, request, reduced);
 const workLink=$('.main-nav [data-way=works]');
 let expanded=false;
 const workTop=()=>Math.round(works.getBoundingClientRect().top+scrollY);
 const theme=document.querySelector('meta[name=theme-color]');
 const centered=(rect,b)=>[rect.left-b.left+rect.width*.5,rect.top-b.top+rect.height*.5,rect.width,rect.height];
 function measure(){
   const prev=layout,was=scrollY;
   const box=room.getBoundingClientRect(),w=box.width,h=box.height;
   const lead=Math.max(0,Math.ceil(A.offsetHeight-h));
   const a=centered($('.print').getBoundingClientRect(),box);
   a[1]+=deltaY-lead; a.length=3;
   const win=$('#sequence').getBoundingClientRect();
   const portrait=win.top-box.top>.1*h;
   const z=centered(win,box);z[2]=Math.max(z[2],z[3])*(portrait?1:1.056);z.length=3;
   const g=centered(figure.getBoundingClientRect(),box);
   const part=Math.round(Math.max(Math.min(h,1120),430));
   const finish=lead+4*part;
   const start=Math.round(h*.99),extra=Math.round(.19*h);
   const stop=start+(expanded?finish:lead)+extra;
   layout={a,z,g,w,h,zTop:win.top-box.top,portrait,lead,part,finish,extra,head:bar.offsetHeight,start,stop};
   journey.style.setProperty('--start',start+'px');
   journey.style.height=(stop+h)+'px';
   scene.resize(layout);transfer.size(layout);
   layout.works=workTop();
   if(prev&&(prev.w!==w||prev.h!==h)&&was>0&&was<prev.works+prev.h){
     const y=was>=prev.works?layout.works+was-prev.works:was>=prev.stop?stop+(was-prev.stop)*h/prev.h:
       was<=prev.start?was*start/prev.start:was<=prev.start+prev.lead?start+(was-prev.start)*lead/Math.max(1,prev.lead):
       start+lead+(was-prev.start-prev.lead)*part/prev.part;
     travel=null;window.scrollTo(0,Math.round(y));
   }
   prior=-1;previousY=-1;request();
 }
 function request(){if(!raf)raf=requestAnimationFrame(run)}
 function layer(node,alpha,interactive){
   node.style.opacity=String(alpha);
   node.style.visibility=alpha>.0001?'visible':'hidden';
   if(node.inert===interactive)node.inert=!interactive;
 }
 function color(q,paper,notesOn){
   const a=smooth(0,.92,q),d=smooth(3.105,3.31,q);
   const light=notesOn||d<.385;
   const tone=notesOn?'#fff':!light?'#001014':a>.1?'#ddfafb':'#fff';
   bar.style.color=light?'#032e36':'#f9fffe';
   const flat=q===0||notesOn;
   bar.style.background=flat?'white':!light?'linear-gradient(rgba(0,16,20,.87),rgba(0,16,20,.72))':'linear-gradient(rgba(221,250,251,'+(.75*a)+'),rgba(221,250,251,'+(.23*a)+'))';
   theme.content=tone;
   room.style.background=paper;
   root.dataset.mode=light?'paper':'gallery';
 }
 function activate(q,y,reader,introTime,atWorks){
   const t=q<.46?0:q<3.45?1:4;
   const n=reader?5:t;
   if(n!==current){
     current=n;
     for(const b of nav){
       if(+b.dataset.go===n)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');
     }
   }
   const s=Math.max(0,Math.min(2,Math.round(q)-1));
   if(s!==stage){
     stage=s;
     steps.forEach((p,i)=>{p.inert=i!==s;p.classList.toggle('active',i===s);p.setAttribute('aria-hidden',i!==s?'true':'false')});
     chapters.slice(0,3).forEach((b,i)=>b.setAttribute('aria-pressed',i===s?'true':'false'));
     $('.cue').textContent=stage===2?'下へ進むと5件を比較':'スクロールで観察';
   }
   deltaY=Math.min(layout.lead,y);
   A.style.transform='translateY('+(-deltaY)+'px)';
   motor(introTime<.004);
   if(intro.inert!==(introTime>.185))intro.inert=introTime>.185;
   intro.style.visibility=introTime>=(transfer.available() ? .415 : .66)?'hidden':'visible';
   transfer.paint(introTime,layout);
   const [, ,plate,words] = transfer.available() ? envelope(introTime) :
     [0,0,smooth(.38,.66,introTime),smooth(.42,.69,introTime)];
   A.style.setProperty('--printed',words);
   layer(A,plate*(1-smooth(.03,.4,q)),introTime>.885&&q<.32&&!atWorks);
   layer(B,smooth(.42,.77,q)*(1-smooth(3.035,3.103,q)),q>.52&&q<3.07);
   layer(C,smooth(3.75,3.965,q),q>3.855&&y<layout.finish+layout.extra+layout.h-layout.head);
   const ice=smooth(.045,.905,q);
   const paper=q>=3.31?'#001014':'rgb('+[255-34*ice,255-5*ice,255-4*ice].join(',')+')';
   const state=atWorks?'works':introTime<.807?'intro':'fold';
   if(bar.dataset.section!==state){
     bar.dataset.section=state;
     if(atWorks)workLink.setAttribute('aria-current','location');else workLink.removeAttribute('aria-current');
   }
   if(state==='fold')color(q,paper,reader);
   else{
     const lift=1-smooth(.31,.79,introTime);
     bar.style.background=atWorks?'#e8f8f6':'transparent';
     bar.style.color='#09282d';
     theme.content=atWorks?'#e8f8f6':'#e5f9f0';
     room.style.background=atWorks?paper:'rgb('+[255-14*lift,255-3*lift,255-4*lift].join(',')+')';
     root.dataset.mode='paper';
   }
 }
 function expand(on){
   if(expanded===on)return;
   expanded=on;
   notes.hidden=foot.hidden=!on;
   measure();
 }
 function showScene(y){
   // Below the opening the existing exhibition owns scrolling. Stop writing
   // canvas and accessibility state while the reader browses later projects.
   if (previousY >= layout.works && y >= layout.works && !travel) {
     previousY = y;
     return;
   }
   if(expanded&&y<=layout.start+1&&(!travel||travel.to<=layout.start))expand(false);
   const {start,lead,part,finish,extra,h}=layout;
   const local=Math.max(0,y-start);
   const t=reduced.matches?Number(y>=.5*start):smooth(.028,.943,y/start);
   const p=expanded?Math.max(0,Math.min(4,(local-lead)/part)):0,i=Math.floor(p);
   const q=reduced.matches?Math.round(p):i+smooth(i===0 ? 0.016:.102,.892,p-i);
   const reader=expanded&&local>=finish+extra+h*.53;
   activate(q,local,reader,t,y>=layout.works-layout.head-1);
   const moving=!!drag||!!returnFrame||(q>3&&q<3.995&&prior!==q);
   if(moving&&q>3){clearTimeout(quiet);quiet=setTimeout(request,155)}
   if((q>0||prior>0||prior===-1)&&local<finish+extra+h)scene.render(q,model,az,el,moving);
   prior=q;previousY=y;
 }
 function run(time){
   raf=0;if(!layout)return;
   const action=travel;
   if(action){
     if(!action.start)action.start=time;
     const v=clamp01((time-action.start)/action.duration);
     // Let the intermediate fold open before the particles meet the scientific plate.
     const opening=action.from<.05*layout.h&&action.to===layout.start;
     const eased=opening?v+.052*Math.sin(2*Math.PI*v)-.034*Math.sin(4*Math.PI*v):
           .45*v+.55*(v*v*(3-2*v));
     window.scrollTo(0,Math.round(lerp(action.from,action.to,eased)));
     if(v>=1)travel=null;else request();
   }
   showScene(Math.max(0,scrollY));
   if(action&&!travel&&action.focus)action.focus.focus({preventScroll:true});
 }
 function cancel(){travel=null}
 function go(n,focus=null,immediate=false){
   cancel();
   if(guide.open)guide.close();
   if(n>0)expand(true);
   const {start,lead,part,finish,h,extra,head}=layout;
   const end=start+(n===5?finish+extra+h-head:!n?0:lead+n*part);
   const from=Math.max(0,scrollY),d=Math.abs(end-from)/part;
   scene.approach(n, reduced.matches);
   const speed=n===5?670:n===4&&from<start+finish?1760:n===1&&from<start+part?1460:1110;
   move(end,focus,speed*Math.min(2,Math.max(.55,Math.sqrt(d))),immediate||d<.06||n===5&&d>1.6||n===0&&from>start+finish+extra+h*.5);
 }
 function move(end,focus,duration,skip){
   cancel();
   if(skip||reduced.matches||Math.abs(end-scrollY)<2){
     window.scrollTo(0,end);showScene(Math.max(0,scrollY));
     if(focus)focus.focus({preventScroll:true});return;
   }
   travel={from:Math.max(0,scrollY),to:end,duration,start:0,focus};request();
 }
 function way(name,skip=false){
   const home=name==='home',index=name==='works';
   const y=home?0:index?workTop():layout.start;
   if (!home && !index) transfer.prime();
   const dest=home?$('#profile-name'):index?$('#works-title'):$('#a-title');
   const distance=Math.abs(scrollY-y)/layout.h;
   const duration=distance>1.5?2520:!home&&!index?2340:home?1840:900;
   move(y,dest,duration,skip||expanded&&distance>1.6);
 }
 function mark(hash) {
   if (location.hash !== hash) history.pushState(null, '', hash);
 }
 all('[data-way],.wordmark').forEach(b=>b.addEventListener('click', e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   e.preventDefault();
   const name = b.dataset.way || 'home';
   mark(name === 'home' ? '#main' : b.hash);
   way(name);
 }));
 all('details').forEach(d=>d.addEventListener('toggle',()=>{layout.works=workTop();request()}));
 function select(index){
   model=index;
   $('#model').textContent='Model 0'+(index+1);
   $('#reading').textContent=index?'全体RMSD　'+readings[index-1]:'全体RMSDの基準';
   picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   figure.setAttribute('aria-label','Model 0'+(index+1)+'の点描。ドラッグか矢印キーで回転、Homeキーで元の向きに戻ります。');
   request();
 }
 function settle(){
   if(returnFrame)cancelAnimationFrame(returnFrame);returnFrame=0;
 }
 function reset(){
   settle();
   const a=Math.atan2(Math.sin(az),Math.cos(az)),e=Math.atan2(Math.sin(el),Math.cos(el));
   if(reduced.matches||Math.abs(a)+Math.abs(e)<.01){az=el=0;request();return}
   const start=performance.now();
   function step(t){
     const u=smooth(0,560,t-start);
     az=a*(1-u);el=e*(1-u);
     returnFrame=u<1?requestAnimationFrame(step):0;
     request();
   }
   returnFrame=requestAnimationFrame(step);
 }
 all('[data-go]').forEach(b=>b.addEventListener('click',()=>{
   const n=+b.dataset.go;
   const dest=b.closest('nav')?null:n===5?$('#fold-notes-title'):n===4?figure:n===0?nav[0]:
     b.classList.contains('explore-next')?steps[n-1].querySelector('button'):chapters[n-1];
   mark(locations[n]);
   go(n,dest);
 }));
 picks.forEach((b,i)=>b.onclick=()=>select(i));
 rows.forEach((b,i)=>b.onclick=()=>{mark(locations[4]);select(i+1);go(4,figure,true)});
 $('#reset').addEventListener('click',reset);
 figure.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   settle();figure.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,az,el};
 };
 figure.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const k=3.65/Math.min(layout.g[2],layout.g[3]);
   az=drag.az+(e.clientX-drag.x)*k;el=drag.el+(e.clientY-drag.y)*k;request();
 };
 figure.onlostpointercapture=figure.onpointercancel=()=>{drag=null;request()};
 figure.onkeydown=e=>{
   if(e.key==='Home'){reset();e.preventDefault();return}
   const delta={ArrowLeft:[-.165,0],ArrowRight:[.165,0],ArrowUp:[0,-.165],ArrowDown:[0,.165]}[e.key];
   if(delta){settle();e.preventDefault();az+=delta[0];el+=delta[1];request()}
 };
 $('.info').onclick=()=>guide.showModal();
 guide.onclick=e=>{
   if(e.target!==guide)return;
   const rect=guide.getBoundingClientRect();
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)guide.close();
 };

 for(const type of ['wheel','touchstart','pointerdown','keydown'])addEventListener(type,cancel,{passive:true,capture:true});
 addEventListener('scroll',()=>{if(Math.abs(scrollY-previousY)>.2)request()},{passive:true});
 // The downstream 3D exhibit repositions its active stop on resize. Commit
 // the opening height before it reads document offsets, including on rotation.
 // Canvas painting remains batched in the next animation frame.
 addEventListener('resize', measure, {capture: true, passive: true});
 if(reduced.addEventListener)reduced.addEventListener('change',()=>{cancel();request()});
 const locations = ['#foldlens', '#foldlens-observe', '#foldlens-contact',
    '#foldlens-confidence', '#foldlens-compare', '#fold-notes'];
 root.classList.add('ready');
 measure();
 select(0);
 function restore() {
   cancel();
   const n = locations.indexOf(location.hash);
   if (n >= 0) go(n, null, true);
   else if (location.hash === '#works') move(workTop(), null, 0, true);
   else if (location.hash === '#main' || !location.hash) move(0, null, 0, true);
   else request();
 }
 restore();
 addEventListener('hashchange',restore);
 if(document.fonts)document.fonts.ready.then(measure);
}

const opening = document.querySelector('.opening');
setupWorks(opening);
if (opening && document.createElement('canvas').getContext('2d')) mount(opening);
