export function setupWorks(root) {
 const rows=[...root.querySelectorAll('.selected-works li')];
 const art=[...root.querySelectorAll('.plates img')];
 let current=1;
 function choose(index){
  if(index===current)return;
  current=index;
  rows.forEach((li,i)=>{
   const on=i===index;
   li.classList.toggle('chosen',on);
   li.querySelector('button').setAttribute('aria-pressed',String(on));
   art[i].classList.toggle('visible',on);
  });
 }
 rows.forEach((row,i)=>{
  row.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))choose(i)});
  row.addEventListener('focusin',()=>choose(i));
  row.querySelector('button').onclick=()=>choose(i);
 });
}
