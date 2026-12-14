(function(){
'use strict';
const get=id=>document.getElementById(id);
const datasets={
 fold:[
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case1-workspace.png",alt:'FoldLensで3D構造と予測誤差の分布を並べた画面',caption:'3D構造と、相対位置の誤差の見積もり（PAE）を対応づけて確認できます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case1-models.png",alt:'FoldLensで5つの予測構造を比較した画面',caption:'2鎖の例で、重原子の接触ペアの一致率（Jaccard係数）は85〜91%。界面のPAEの中央値は11.0 Åでした。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/real-af3-case2-divergence.png",alt:'FoldLensの3鎖複合体の配置比較画面',caption:'3鎖からなる複合体の例です。鎖の配置が予測ごとに大きく異なります。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/foldlens-portfolio/13cf73812526f6d3e13dcbf8647dbbb9ecdb18a4/assets/demo-tour-step5-agent.png",alt:'FoldLensのAIが解析結果を示しながら質問に答える画面',caption:'事前に用意した回答例です。AIは解析結果を根拠に答え、データから判断できない質問には回答を控えます。'}
 ],
 part:[
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/home.jpg",alt:'Part5 Proのホーム画面',title:'実力診断と演習',caption:'ホーム画面から、実力診断や短時間の演習を始められます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/training.jpg",alt:'Part5 Proのトレーニング画面',title:'目的別の演習',caption:'文法や語彙など、苦手な分野を選んで練習できます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/mock-question.png",alt:'Part5 Proの模試問題画面',title:'本番を想定した模試',caption:'制限時間内に問題を解き、本番の時間配分を練習できます。'},
  {src:"https://raw.githubusercontent.com/Shunsuke-max/part5-pro-portfolio/eb615a38262dd8bb2e2ebf188849895f87cc43eb/assets/feedback.png",alt:'Part5 Proの解答と解説の画面',title:'解答と解説',caption:'正解とその理由を確認し、問題に出てきた語句の意味を復習できます。'}
 ]
};
const galleries=Array.from(document.querySelectorAll('[data-gallery]'));
function showImage(group,index){
 const item=datasets[group]?.[index];if(!item)return;
 const img=get(group+'Image');img.hidden=false;
 const notice=img.closest('.image-area')?.querySelector('.image-unavailable');
 if(notice)notice.hidden=true;
 img.alt=item.alt;img.src=item.src;
 get(group+'Caption').textContent=item.caption;
 if(group==='fold')get('foldImageLink').href=item.src;
 if(group==='part')get('partTitle').textContent=item.title;
 galleries.filter(b=>b.dataset.gallery===group).forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.index)===index)));
}
galleries.forEach(b=>b.addEventListener('click',()=>showImage(b.dataset.gallery,Number(b.dataset.index))));
for(const img of document.querySelectorAll('.image-area img')){
 function fail(){img.hidden=true;const notice=img.closest('.image-area')?.querySelector('.image-unavailable');if(notice)notice.hidden=false;}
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
 ['設計条件を決める','文献と公開されている立体構造を調べ、標的のどこにバインダーを結合させたいかを決めました。'],
 ['RFdiffusion3で構造を生成する','標的に対してどのように配置するかを指定し、バインダーの立体構造を生成しました。'],
 ['ProteinMPNNで配列を設計する','生成した立体構造をもとに、主鎖の形に合うアミノ酸配列を設計しました。'],
 ['RF3で構造を再予測する','設計した配列から複合体の構造を再予測し、向きや接触位置を元の設計と比べました。予測の信頼度を示すipTMとpLDDTも確認しました。']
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

const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
const skippedExhibits=new WeakSet();
const exhibits=Array.from(document.querySelectorAll('.exhibit'));
for(const el of exhibits){
 el.addEventListener('contentvisibilityautostatechange',ev=>{
  if(ev.skipped)skippedExhibits.add(el);
  else skippedExhibits.delete(el);
 });
}
let ticking=false;
const entries = new Map(Array.from(document.querySelectorAll('.work-list a'), a=>[a.hash.slice(1),a]));
let active;
function move(){
 ticking=false;
 let current;
 for(const e of exhibits){
  if(skippedExhibits.has(e))continue;
  const rect=e.getBoundingClientRect();
  if(rect.bottom<0||rect.top>innerHeight){e.style.setProperty('--exhibit-shift','0px');continue;}
  if(rect.top<=innerHeight*.35 && rect.bottom>innerHeight*.35) current=entries.get(e.id);
  const offset=motion.matches?0:Math.max(-24,Math.min(24,(rect.top+rect.height/2-innerHeight/2)*.06));
  e.style.setProperty('--exhibit-shift',offset.toFixed(1)+'px');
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
