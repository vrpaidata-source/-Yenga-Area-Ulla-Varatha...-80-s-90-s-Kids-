/* Video views: 2 விநாடி பார்த்தா count; 15 விநாடிக்கு ஒரு தடவை live update */
(()=>{'use strict';
const count={},sent=new Set(),watched=new WeakMap();
let modalId=null,timer;
const sb=()=>window.__sb;
const css=document.createElement('style');
css.textContent='.yvc{position:absolute;left:8px;top:8px;z-index:6;background:#000a;color:#fff;border-radius:99px;padding:3px 9px;font:600 12px/1.4 system-ui;pointer-events:none}';
document.head.appendChild(css);

/* full-screen player-ல எந்த post ஓடுதுன்னு தெரிஞ்சுக்க */
const mark=window.__yhMarkV;
window.__yhMarkV=id=>{modalId=String(id);mark&&mark(id)};

const boxes=()=>document.querySelectorAll('.yvt[data-yv], .rlc[data-id], .frc[data-id], #yauPM .frc, article.post[data-id] video, #pdBody video');
function idOf(el){
  if(el.closest('#yauPM'))return modalId;
  const t=el.closest('[data-yv]');if(t)return t.dataset.yv;
  const a=el.closest('.rlc[data-id], .frc[data-id], article.post[data-id]');if(a)return a.dataset.id;
  if(el.closest('#pdBody'))return window.YAU&&window.YAU.detail&&window.YAU.detail.id;
  return null;
}
const valid=id=>/^\d+$/.test(String(id||''));

function paint(){
  boxes().forEach(el=>{
    const id=idOf(el),host=el.tagName==='VIDEO'?el.parentElement:el;
    if(!valid(id)||!host||count[id]===undefined)return;
    let b=host.querySelector(':scope > .yvc');
    if(!b){b=document.createElement('span');b.className='yvc';if(getComputedStyle(host).position==='static')host.style.position='relative';host.appendChild(b)}
    const text='\u{1F441} '+count[id];if(b.textContent!==text)b.textContent=text;
  });
}
async function refresh(){
  if(document.hidden||!sb())return;
  const ids=new Set();
  boxes().forEach(el=>{const id=idOf(el),r=el.getBoundingClientRect();if(valid(id)&&r.height&&r.bottom>-300&&r.top<innerHeight+300)ids.add(String(id))});
  if(!ids.size)return;
  const r=await sb().rpc('yau_get_video_views',{p_ids:[...ids].slice(0,100).map(Number)});
  if(r.error)return;
  ids.forEach(id=>count[id]=0);
  (r.data||[]).forEach(x=>count[x.post_id]=x.views);
  paint();
}
async function add(id){
  if(!sb()||sent.has(id))return;sent.add(id);
  const r=await sb().from('yau_video_views').insert({post_id:Number(id)});
  if(r.error&&r.error.code!=='23505'){sent.delete(id);return}  /* 23505 = ஏற்கனவே பார்த்தாச்சு */
  refresh();
}
/* media events bubble ஆகாது, அதனால capture */
document.addEventListener('timeupdate',e=>{
  const v=e.target;if(v.tagName!=='VIDEO'||v.paused)return;
  const id=idOf(v);if(!valid(id))return;
  let w=watched.get(v);if(!w||w.id!==id){w={id,t:0,last:v.currentTime};watched.set(v,w)}
  const d=v.currentTime-w.last;w.last=v.currentTime;if(d>0&&d<1.5)w.t+=d;
  if(w.t>=Math.min(2,(v.duration||2)*.8))add(String(id));
},true);

new MutationObserver(()=>{paint();clearTimeout(timer);timer=setTimeout(refresh,800)}).observe(document.body,{childList:true,subtree:true});
addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(refresh,800)},true);
setInterval(refresh,15000);
})();
