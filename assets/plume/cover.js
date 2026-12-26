import { profiles, point } from './paths.mjs';

(() => {
  const header = document.querySelector('.mast');
  const toggle = header.querySelector('.plume-menu');
  const menu = header.querySelector('#site-nav');
  const small = matchMedia('(max-width:760px)');
  const open = () => toggle.getAttribute('aria-expanded') === 'true';
  function setMenu(on, restore=false) {
    if(open() === on) return;
    header.classList.toggle('menu-open',on);
    toggle.setAttribute('aria-expanded',String(on));
    toggle.setAttribute('aria-label',on?'メニューを閉じる':'メニューを開く');
    if (on) menu.querySelector('a').focus({preventScroll:true});
    else if (restore) toggle.focus({preventScroll:true});
  }
  toggle.hidden=false;
  toggle.addEventListener('click',()=>setMenu(!open()));
  header.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false)});
  document.addEventListener('keydown',e=>{if (open() && e.key==='Escape')setMenu(false,true)});
  document.addEventListener('pointerdown',e=>{if(open()&&!header.contains(e.target))setMenu(false)});
  document.addEventListener('focusin',e=>{if(open()&&!header.contains(e.target))setMenu(false)});
  small.addEventListener('change',()=>setMenu(false));
  addEventListener('scroll',()=>setMenu(false),{passive:true});
})();

/* Glints travel along the fibres and the thread in the two natural-size plates. */
(() => {
  const home = document.getElementById('home');
  const surface = document.getElementById('plume-light');
  const ctx = surface.getContext('2d');
  const button = home.querySelector('.flux-control');
  const link = home.querySelector('.profile-actions a');
  const tall = matchMedia('(max-aspect-ratio: 1/1)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saver = navigator.connection;
  const plate = home.querySelector('picture img');
  if (!ctx) return;

  const sprites = {};
  // A tiny optical point spread function, re-used at different projected depths.
  function light(color) {
    if(sprites[color]) return sprites[color];
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g=c.getContext('2d'), p=g.createImageData(48,48);
    for (let i=0;i<48*48;i++) {
      const d=((i%48-23.5)**2+(Math.floor(i/48)-23.5)**2)/576;
      p.data[i*4]=color[0];p.data[i*4+1]=color[1];p.data[i*4+2]=color[2];
      p.data[i*4+3]=Math.min(255,245*Math.exp(-d*37)+72*Math.exp(-d*5.5));
    }
    g.putImageData(p,0,0);
    return sprites[color]=c;
  }
  const pearl=light([255,255,245]), coral=light([255,88,70]), ice=light([140,255,247]), teal=light([0,152,149]);
  const tau=Math.PI*2, {sin,cos}=Math;
  let seed=783;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const motes=Array.from({length:204},(_,i)=>({
    offset:random(), period:8+random()*13, slope:random()-.5,
    phase:tau*random(),depth:random(),radius:1.6+4.2*random()**3,
    band:i<116?'stream':i<152?'curl':'spray'
  }));
  function glint(sprite,x,y,r,o){
    if(o<.008) return;
    ctx.globalAlpha=Math.min(1,o);
    ctx.drawImage(sprite,x-r,y-r,2*r,2*r);
  }
  let shape, clock=0, id=0, last=0, tick=0, hover=0, interest=0, spark=-10;
  let on=!home.hasAttribute('data-scroll-light')&&!reduce.matches&&!saver?.saveData, held=false, visible=true, loaded=false;
  function paint(){
    const s=shape;
    ctx.clearRect(0,0,s.w,s.h);
    const t=clock, mouse=hover;
    for(const m of motes) {
      const v=(t/m.period+m.offset)%1;
      const phase=m.phase+t*.7, amp=sin(Math.PI*v);
      const flicker=.55+.4*sin(phase*2.8)+.05*cos(phase*5);
      if(m.band==='spray'){
        const age=(v*2)%1;
        const z=m.depth*120-55+20*sin(phase);
        const lens=500/(500-z);
        const x=s.spray[0]+lens*(m.slope*(77+100*age)+22*sin(phase+age*3)+age*33);
        const y=s.spray[1]+lens*(35-age*(215+25*m.slope)+29*age*age);
        glint(m.depth>.55?teal:ice,x,y,m.radius*lens*1.15,sin(Math.PI*age)*(.46+.28*mouse)*flicker);
        continue;
      }
      const curve=s[m.band], far=m.band==='curl';
      const z=point(curve,v,2)+28*sin(phase)+m.depth*49;
      const lens=510/(510-z);
      const displacement=(m.slope*(far?14:62)+sin(phase+v*tau)*5)*lens;
      const x=point(curve,v,0)+displacement*sin(v*3.5);
      const y=point(curve,v,1)+displacement*cos(v*2.6);
      const lit=.58+.48*cos(t*1.4-9*v);
      const energy=amp*flicker*lit*(.87+.5*mouse);
      glint(far||m.depth>.48?pearl:ice,x,y,m.radius*lens*1.44,energy);
      if(m.radius>4)glint(pearl,x,y,18*lens,energy*.3);
    }
    // Keep the type still. A highlight follows the thread into the artwork.
    const elapsed=t-spark<2.8?t-spark:(t+.52)%7.8;
    const a=elapsed/(t-spark<2.8?1.5:2.7);
    const path=s.thread;
    if(a>=0 && a<=1){
      const u=a*a*(3-2*a), intensity=sin(a*Math.PI)**.5;
      const x=point(path,u,0),y=point(path,u,1);
      glint(coral,x,y,18,.93*intensity);
      glint(pearl,x,y,8.4,.98*intensity);
    }
    ctx.globalAlpha=1;
  }
  function fit(){
    shape=tall.matches?profiles.tall:profiles.wide;
    const scale=Math.min(1.35,Math.max(0.54,surface.clientWidth*(devicePixelRatio||1)/shape.w));
    surface.width=Math.round(shape.w*scale);surface.height=Math.round(shape.h*scale);
    ctx.setTransform(surface.width/shape.w,0,0,surface.height/shape.h,0,0);
    if (loaded && on) paint();
  }
  // On the home page the reading position drives the light until Play is selected.
  if (home.hasAttribute('data-scroll-light')) home.moveLight = turn => {
    if (!shape || !loaded || on || reduce.matches || saver?.saveData) return;
    clock = turn * 7.1;
    spark = -10;
    hover = 0;
    paint();
  };
  function play(now){
    if(!last)last=now;
    const dt=Math.min(.09,(now-last)/1000);
    last=now;clock+=dt;
    hover+=(interest-hover)*(1-Math.exp(-dt*4));
    if(now-tick>=32){tick=now;paint()}
    id=requestAnimationFrame(play);
  }
  function sync(){
    const active=loaded && on && !held && visible && !document.hidden;
    if(active && !id){last=0;id=requestAnimationFrame(play)}
    if(!active&&id){cancelAnimationFrame(id);id=0}
    surface.dataset.state = active ? 'playing' : on ? 'held' : 'paused';
    button.classList.toggle('playing', on);
    button.setAttribute('aria-label',on?'〈羽〉の光の動きを一時停止':'〈羽〉の光の動きを再生');
    const caption = button.querySelector('.light-caption');
    if (caption) {
      caption.textContent = on ? '光を止める' : '光を動かす';
      button.title = on ? '羽の光を止める' : '羽に沿って光を動かす';
      button.setAttribute('aria-label', caption.textContent + '（表紙の羽）');
    }
    button.hidden=!loaded;
  }
  function updatePlate(){
    loaded=plate.naturalWidth>0;
    if(loaded) fit();
    else ctx.clearRect(0,0,shape?.w||0,shape?.h||0);
    sync();
  }
  for(const e of ['pointerenter','focus'])link.addEventListener(e,()=>{interest=1;if(clock-spark>1.8)spark=clock});
  for(const e of ['pointerleave','blur'])link.addEventListener(e,()=>interest=0);
  home.addEventListener('fluxhold',e=>{held=!!e.detail;sync()});
  document.addEventListener('visibilitychange',sync);
  button.addEventListener('click',()=>{on=!on;sync()});
  plate.addEventListener('load',updatePlate);
  plate.addEventListener('error',updatePlate);
  if(plate.complete)updatePlate();
  const prefer=()=>{if(reduce.matches||saver?.saveData){on=false;sync();ctx.clearRect(0,0,shape?.w||0,shape?.h||0)}};
  reduce.addEventListener('change',prefer);
  saver?.addEventListener?.('change',prefer);
  if('IntersectionObserver'in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(home);
  }
  const observer=new ResizeObserver(()=>{if(loaded)fit()});
  observer.observe(surface);
  tall.addEventListener('change',fit);
})();
