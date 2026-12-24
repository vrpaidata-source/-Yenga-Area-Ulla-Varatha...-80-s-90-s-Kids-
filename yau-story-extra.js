/* Story: full-screen layout and comments */
(function(){
const st=document.createElement('style');
st.textContent=`
#storyViewerPanel .box{position:relative;overflow:hidden}
#storyViewerPanel .head{flex:0 0 56px;box-sizing:border-box;height:56px;padding:6px 14px}
#storyViewerPanel .head h2{font-size:1.05rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#storyViewerBody{position:relative;overflow-x:hidden}
#storyViewerPanel .story-media{position:relative;z-index:1;flex:0 0 auto;height:calc(100dvh - 186px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));min-height:0;width:100%;object-fit:contain;background:transparent}
.ybg{position:absolute;top:0;left:0;right:0;height:calc(100dvh - 186px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));background:center/cover;filter:blur(24px) brightness(.45);transform:scale(1.1);clip-path:inset(5%);pointer-events:none}
#storyViewerPanel .ysv{flex:0 0 auto;height:100%;z-index:1;border-radius:0;background:transparent}
#storyViewerBody:has(.story-reactions) .ysv{height:calc(100% - 76px)}
#storyViewerPanel .ysv .story-media{height:100%;min-height:0}
#storyViewerPanel .ybg{height:100%}
#storyViewerPanel .story-reactions{background:none;margin:0;flex:0 0 auto}
#ysBtn{margin:6px 14px;padding:10px;border-radius:99px;border:1px solid #fff6;background:none;color:#fff;flex:0 0 auto}
#ysSheet{position:absolute;left:0;right:0;bottom:0;max-height:60%;z-index:5;background:#fff;color:#123;border-radius:20px 20px 0 0;padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px}
#ysSheet[hidden]{display:none}
#ysList{overflow:auto;min-height:60px}
#ysSheet form{display:flex;gap:8px}
#ysSheet input{flex:1;min-width:0;padding:10px 14px;border-radius:99px;border:1px solid #cdd}`;
document.head.appendChild(st);
function el(tag,text,parent){const e=document.createElement(tag);if(text)e.textContent=text;if(parent)parent.appendChild(e);return e}
function start(){
  const body=document.getElementById('storyViewerBody'); if(!body)return;
  const box=body.parentNode;
  const btn=el('button','💬 Comments',box);btn.id='ysBtn';btn.type='button';
  const sheet=el('div','',box);sheet.id='ysSheet';sheet.hidden=true;
  const close=el('button','✕ Close',sheet);close.type='button';close.className='btn secondary';
  const list=el('div','',sheet);list.id='ysList';
  const form=el('form','',sheet);
  const input=el('input','',form);input.maxLength=300;input.placeholder='Comment…';
  const post=el('button','Send',form);post.className='btn';
  let story=null,owner=null;
  const shut=()=>{sheet.hidden=true;story=null};
  close.onclick=shut;
  box.querySelector('[data-story-close]')?.addEventListener('click',shut);
  ['pointerdown','touchstart','touchend','click','keydown'].forEach(t=>sheet.addEventListener(t,e=>e.stopPropagation()));
  async function load(){
    const sb=window.__sb,id=story; if(!sb||!id)return;
    const me=(await sb.auth.getUser()).data.user.id;
    const r=await sb.from('story_comments').select('id,user_id,body').eq('story_id',id).order('created_at').limit(200);
    if(id!==story)return;
    if(r.error){list.textContent='Comments ஏற்ற முடியல: '+r.error.message;return}
    let names={};
    if(r.data.length){const p=await sb.from('profiles_public').select('id,username').in('id',r.data.map(x=>x.user_id));(p.data||[]).forEach(x=>names[x.id]=x.username)}
    list.textContent=r.data.length?'':'இன்னும் comment இல்ல';
    r.data.forEach(c=>{const row=el('div','',list),n=el('b',names[c.user_id]||'Member',row);n.translate=false;el('span','  '+c.body,row);
      if(c.user_id===me||owner===me){const d=el('button','🗑️',row);d.type='button';d.setAttribute('aria-label','Delete comment');d.style.cssText='border:0;background:none';
        d.onclick=async()=>{if(!confirm('Comment delete பண்ணவா?'))return;const x=await sb.from('story_comments').delete().eq('id',c.id);if(x.error)alert(x.error.message);load()}}});
  }
  btn.onclick=()=>{story=body.dataset.storyId;owner=body.dataset.owner;if(!story)return;body.querySelector('video')?.pause();input.value='';list.textContent='⏳';sheet.hidden=false;load()};
  form.onsubmit=async e=>{e.preventDefault();const t=input.value.trim();if(!t||!story)return;post.disabled=true;
    const sb=window.__sb,me=(await sb.auth.getUser()).data.user.id;
    const r=await sb.from('story_comments').insert({story_id:story,user_id:me,body:t});post.disabled=false;
    if(r.error)return alert(r.error.message);input.value='';load()};
  new MutationObserver(()=>{const m=body.querySelector('img.story-media');if(m&&!body.querySelector('.ybg')){const bg=document.createElement('div');bg.className='ybg';bg.style.backgroundImage='url("'+m.src+'")';body.insertBefore(bg,m)}}).observe(body,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
