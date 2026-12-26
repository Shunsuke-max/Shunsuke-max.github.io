(function(){
'use strict';
const get=id=>document.getElementById(id);
const datasets={
 fold:[
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case1-workspace.png",alt:'FoldLensで3D模型の下に予測誤差の分布を表示した画面',caption:'立体構造と、AIが見積もった位置の誤差をひとつの画面で確認できます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case1-models.png",alt:'FoldLensで5つの予測のずれと接触の一致率を並べた表',caption:'同じ2本の鎖について、5つの予測のずれを一覧で比べられます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case2-divergence.png",alt:'3本の鎖の配置が予測によって異なり、過半数を占める配置がなかったことを示す画面',caption:'3本の鎖の例では、予測によって鎖の配置が大きく異なります。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/demo-tour-step5-agent.png",alt:'FoldLensで、質問への回答とAIが参照した数値を示す画面',caption:'AIがどの数値を参照し、どう答えたかを、収録した例でたどれます。'}
 ],
 part:[
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/home.jpg",alt:'Part5 Proのホーム。実力診断、今日の10問、ミス復習を選べます。',title:'実力診断と演習',caption:'ホームから実力診断や短い演習を始められます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/training.jpg",alt:'Part5 Proの演習画面。短時間の練習、苦手な問題の復習、模試から選べます。',title:'目的別の演習',caption:'文法や語彙など、苦手な分野に絞って練習できます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/mock-question.png",alt:'Part5 Proの模試。残り時間と問題文、4つの選択肢が表示されています。',title:'本番を想定した模試',caption:'制限時間内にどこまで解けるか、時間配分を試せます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/feedback.png",alt:'Part5 Proの解説画面。正解、選択肢ごとの語義、解説が並びます。',title:'解答と解説',caption:'正解の理由を読み、問題に出てきた語句の意味を復習できます。'}
 ]
};
const galleries=Array.from(document.querySelectorAll('[data-gallery]'));
function showImage(group,index){
 const item=datasets[group]?.[index];if(!item)return;
 const img=get(group+'Image');img.hidden=false;
 const notice=img.closest('.image-area')?.querySelector('.image-unavailable');
 if(notice)notice.hidden=true;
 // The case studies keep a local copy of the exact published image.
 // The pinned original is available if this site is missing the file.
 img.alt=item.alt;
 img.dataset.original=item.src;
 img.src='assets/gallery/'+item.src.split('/').pop();
 get(group+'Caption').textContent=item.caption;
 if(group==='fold')get('foldImageLink').href=img.src;
 if(group==='part')get('partTitle').textContent=item.title;
 galleries.filter(b=>b.dataset.gallery===group).forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.index)===index)));
}
galleries.forEach(b=>b.addEventListener('click',()=>showImage(b.dataset.gallery,Number(b.dataset.index))));
for(const img of document.querySelectorAll('.image-area img')){
 function fail(){
  if(img.dataset.original && img.src!==img.dataset.original){
   img.src=img.dataset.original;
   const link=img.closest('a');
   if(link)link.href=img.src;
   return;
  }
  img.hidden=true;
  const notice=img.closest('.image-area')?.querySelector('.image-unavailable');
  if(notice)notice.hidden=false;
 }
 img.addEventListener('error',fail);
 if(img.complete&&!img.naturalWidth)fail();
}

const contacts=[84,104,103,92,81,110,81,80];
const clashNotes={0:'（衝突あり、最短距離 2.02 Å）',7:'（衝突あり、最短距離 1.62 Å）'};
const frames=Array.from(document.querySelectorAll('[data-frame]'));
frames.forEach(b=>b.addEventListener('click',()=>{
 const i=Number(b.dataset.frame);
 get('ensembleFrame').textContent='構造 '+(i+1)+' / 8'+(clashNotes[i]||'（衝突なし、最短距離 2.2 Å以上）');
 get('ensembleContacts').textContent=contacts[i]+' ペア';
 frames.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
}));

const phases=[
 ['設計条件を決める','文献や公開されている立体構造を調べ、小さなタンパク質（バインダー）を標的のどこに結合させたいかを決めました。'],
 ['RFdiffusion3で構造を生成する','標的に対するバインダーの配置を指定し、立体構造を生成しました。'],
 ['ProteinMPNNで配列を設計する','生成した構造の主鎖に合うアミノ酸配列を設計しました。'],
 ['RF3で構造を再予測する','設計した配列から複合体の構造を予測し直し、向きや接触位置を元の設計と比べました。予測の信頼度を示すipTMとpLDDTも確認しました。']
];
// The four steps describe the competition. The five scenes explain the concepts with a separate public structure.
const relatedScenes = [
 ['designJourney', '3Dで形の変化を見る ↓'],
 ['designAtoms', '3Dで原子の配置を見る ↓'],
 ['designSequenceScene', '3Dで配列と形を見比べる ↓'],
 ['designCompare', '3Dで2つの形を重ねる ↓']
];
const phaseButtons=Array.from(document.querySelectorAll('[data-phase-button]'));
phaseButtons.forEach(b=>b.addEventListener('click',()=>{
 const i=Number(b.dataset.phaseButton);
 get('phaseTitle').textContent=phases[i][0];
 get('phaseText').textContent=phases[i][1];
 const [target, label] = relatedScenes[i];
 get('phaseScene').href = '#' + target;
 get('phaseScene').textContent = label;
 phaseButtons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 document.querySelectorAll('.pipeline-graphic [data-phase]').forEach(g=>g.classList.toggle('is-selected',Number(g.dataset.phase)===i));
}));

// Scroll changes the current entry, never the position of the evidence itself.
const exhibits = Array.from(document.querySelectorAll('.exhibit'));
let ticking=false;
const entries = new Map(Array.from(document.querySelectorAll('.work-list a'), a=>[a.hash.slice(1),a]));
let active;
function move(){
 ticking=false;
 let current;
 for(const e of exhibits){
  const rect=e.getBoundingClientRect();
  if(rect.top<=innerHeight*.35 && rect.bottom>innerHeight*.35) current=entries.get(e.id);
 }
 if(active!==current){
  active?.removeAttribute('aria-current');
  current?.setAttribute('aria-current','location');
  active=current;
 }
}
function scheduleMove(){if(!ticking){ticking=true;requestAnimationFrame(move);}}
window.addEventListener('scroll',scheduleMove,{passive:true});
window.addEventListener('resize',scheduleMove,{passive:true});
move();
})();
