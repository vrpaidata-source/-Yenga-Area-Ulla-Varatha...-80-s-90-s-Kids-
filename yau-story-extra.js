/* Story: full screen, 3-dot menu, auto progress, message sheet (footer add-on) */
(function(){
const V='#storyViewerPanel',st=document.createElement('style');
st.textContent=`
${V} .box{position:relative;overflow:hidden}
${V} .head{flex:0 0 56px;height:56px;box-sizing:border-box;padding:8px 14px}
${V} .head h2{font-size:1.05rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${V} .head .close,${V} .story-meta,${V} .story-viewers,${V} .story-viewer-actions{display:none!important}
#storyViewerBody{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
${V} #storyViewerBody .story-media{flex:1 1 0;min-height:0;height:0;width:100%;object-fit:contain;background:transparent}
${V} .story-reactions{background:none;margin:0;padding:4px;flex:0 0 auto}
${V} .story-caption-emoji{min-height:0;font-size:1.3rem;flex:0 0 auto}
#ysCap{text-align:center;padding:2px 14px;max-height:3.2em;overflow:hidden}
#ysProg{height:3px;margin:0 10px;background:#fff4;flex:0 0 3px}#ysProg i{display:block;height:100%;width:0;background:#fff}
#ysMore{background:none;border:0;color:#fff;font-size:1.7rem;min-width:44px;min-height:44px}
#ysFoot{display:flex;gap:8px;padding:8px 12px;align-items:center}
#ysFoot button{min-height:44px;min-width:44px;border-radius:99px;border:1px solid #fff6;background:none;color:#fff}
#ysFoot #ysOpen{flex:1;text-align:left;padding:0 16px}
#ysSheet,#ysMenu{position:absolute;left:0;right:0;bottom:0;z-index:5;background:#fff;color:#123;border-radius:20px 20px 0 0;padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px;max-height:65%;transform:translateY(105%);visibility:hidden;transition:transform .6s ease,visibility .6s}
#ysSheet.on,#ysMenu.on{transform:none;visibility:visible}
#ysMenu{overflow:auto}#ysMenu button{border:0;background:none;color:inherit;font:inherit;text-align:left;min-height:44px}
#ysList{overflow:auto;min-height:80px}
.ysm{margin:6px 0;padding:8px 12px;border-radius:16px;background:#eef4f3;width:fit-content;max-width:85%;overflow-wrap:anywhere;animation:ysIn .45s ease both}.ysm.me{margin-left:auto;background:#d7efe9}
#ysSheet form{display:flex;gap:8px}#ysSheet input{flex:1;min-width:0;font-size:16px;padding:10px 14px;border-radius:99px;border:1px solid #cdd}`;
st.textContent+=`
@keyframes ysIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
#storyViewerBody .ysv{flex:1 1 0;min-height:0;border-radius:0;position:relative}
${V} #storyViewerBody .ysv .story-media{position:absolute;inset:0;width:100%;height:100%!important;min-height:0}
#ysFoot{display:grid!important;grid-template-columns:1fr 48px auto!important;flex:0 0 auto}
#ysFoot>button{position:static!important;grid-row:1!important;width:auto!important;height:48px!important;margin:0!important;box-shadow:none!important;transform:none!important;background:transparent!important;color:#fff!important}
#ysFoot>button[hidden]{display:none!important}
.ys-open #ysFoot{visibility:hidden}
#ysDim{position:absolute;inset:0;z-index:4;background:#0007;opacity:0;visibility:hidden;transition:.3s}
.ys-open #ysDim{opacity:1;visibility:visible}
#ysMenu{font-family:system-ui,sans-serif}
#ysMenu>b{padding:4px 2px;font-size:1.05rem}
#ysMenu>button{border-bottom:1px solid #eee;min-height:52px;font-weight:500}
#ysMenu textarea{font:inherit;font-size:16px;color:#111;background:#f5f6f7;border:1px solid #d9dde1;border-radius:12px;padding:12px;resize:none}
#ysMenu small{color:#667;text-align:right}
.ysRow{display:flex;gap:10px}#ysMenu .ysRow button{flex:1;text-align:center;border-radius:12px;background:#f0f2f3;font-weight:600;min-height:48px}
#ysMenu .ysRow .main{background:#0b3b3c;color:#fff}`;
st.textContent+=`
${V}{padding:0!important;align-items:stretch!important}
${V} .box{width:100%!important;max-width:none!important;height:100vh!important;height:100dvh!important;max-height:none!important;margin:0!important;border-radius:0!important;padding:0 0 env(safe-area-inset-bottom,0px)!important;display:flex!important;flex-direction:column!important;background:#000;color:#fff}
#storyViewerBody{padding:0!important;margin:0!important}
${V} #storyViewerBody .ysv .story-media,${V} #storyViewerBody .story-media{object-fit:cover!important;border-radius:0!important;max-height:none!important}`;
document.head.appendChild(st);
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(parent)parent.appendChild(e);return e};
const get=k=>{try{return JSON.parse(localStorage.getItem('ys_'+k))||{}}catch(_){return{}}};
const put=(k,v)=>{try{localStorage.setItem('ys_'+k,JSON.stringify(v))}catch(_){}};
const say=m=>{const t=document.getElementById('toast');if(!t)return alert(m);t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3000)};
function start(){
  const body=document.getElementById('storyViewerBody'),strip=document.getElementById('storiesStrip');if(!body)return;
  const box=body.parentNode,panel=box.parentNode,head=box.querySelector('.head'),x=head.querySelector('[data-story-close]');
  const more=el('button','⋮',head);more.id='ysMore';more.type='button';more.setAttribute('aria-label','Story menu');
  const foot=el('div','',box);foot.id='ysFoot';
  const openBtn=el('button','Message…',foot),plus=el('button','＋',foot),eye=el('button','👁',foot);
  openBtn.id='ysOpen';plus.setAttribute('aria-label','Messages');
  const sheet=el('div','',box);sheet.id='ysSheet';
  const title=el('b','',sheet),list=el('div','',sheet);list.id='ysList';
  const form=el('form','',sheet),input=el('input','',form);input.maxLength=300;input.placeholder='Message…';
  const send=el('button','Send',form);send.className='btn';
  const menu=el('div','',box);menu.id='ysMenu';
  let id=null,owner=null,me=null,media=null,seq=0,held=null;
  const sb=()=>window.__sb,shut=()=>{sheet.classList.remove('on');menu.classList.remove('on')};
  const hold=on=>{if(on&&!held){held=body.querySelector('.ysv-z.m');held?.dispatchEvent(new PointerEvent('pointerdown'))}else if(!on&&held){held.dispatchEvent(new PointerEvent('pointerup'));held=null}};
  const dim=el('div','',box);dim.id='ysDim';dim.onclick=shut;
  const sync=()=>{const on=sheet.classList.contains('on')||menu.classList.contains('on');box.classList.toggle('ys-open',on);hold(on)};
  [sheet,menu].forEach(n=>new MutationObserver(sync).observe(n,{attributes:true,attributeFilter:['class']}));
  const names=async ids=>{const n={};if(ids.length){const p=await sb().from('profiles_public').select('id,username').in('id',ids);(p.data||[]).forEach(u=>n[u.id]=u.username)}return n};
  async function chat(){
    const sid=id,r=await sb().from('story_comments').select('id,user_id,body').eq('story_id',sid).order('created_at').limit(200);
    if(sid!==id)return;if(r.error){list.textContent=r.error.message;return}
    const n=await names(r.data.map(c=>c.user_id));if(sid!==id)return;
    list.textContent=r.data.length?'':'இன்னும் message இல்ல';
    r.data.forEach((c,i)=>{const row=el('div','',list);row.className='ysm'+(c.user_id===me?' me':'');row.style.animationDelay=Math.min(i,8)*90+'ms';el('b',n[c.user_id]||'Member',row);el('div',c.body,row);
      if(c.user_id===me||owner===me){const d=el('button','🗑️',row);d.type='button';d.setAttribute('aria-label','Delete message');d.onclick=async()=>{if(!confirm('Delete பண்ணவா?'))return;const z=await sb().from('story_comments').delete().eq('id',c.id);if(z.error)say(z.error.message);chat()}}});
    list.scrollTop=list.scrollHeight;
  }
  async function views(){
    const sid=id,r=await sb().from('story_views').select('viewer_id').eq('story_id',sid);
    const n=await names((r.data||[]).map(v=>v.viewer_id));if(sid!==id)return;
    list.textContent=r.data?.length?'':'இன்னும் views இல்ல';(r.data||[]).forEach(v=>el('div',n[v.viewer_id]||'Member',list).className='ysm');
  }
  const openSheet=(t,fn,typing)=>{menu.classList.remove('on');title.textContent=t;form.style.display=typing?'':'none';list.textContent='⏳';sheet.classList.add('on');fn()};
  openBtn.onclick=plus.onclick=()=>id&&openSheet('Messages',chat,true);
  eye.onclick=()=>openSheet('Views',views,false);
  form.onsubmit=async e=>{e.preventDefault();const t=input.value.trim();if(!t||!id)return;send.disabled=true;
    const r=await sb().from('story_comments').insert({story_id:id,user_id:me,body:t});send.disabled=false;
    if(r.error)return say(r.error.message);input.value='';chat()};
  const next=()=>{const b=document.getElementById('storyNext');b?b.click():x.click()};
  const item=(label,fn)=>{el('button',label,menu).onclick=()=>{menu.classList.remove('on');fn()}};
  const hide=hours=>{const h=get('hide');h[owner]=Date.now()+hours*36e5;put('hide',h);x.click();arrange()};
  async function update(change){const r=await sb().from('stories').update(change).eq('id',id).eq('user_id',me).select('id');
    say(r.error||!r.data.length?'Save ஆகல: '+(r.error?.message||'update permission இல்ல'):'✓ Saved');return !r.error&&r.data.length}
  function settings(){menu.textContent='';el('b','Story settings',menu);
    item('Public',()=>update({visibility:'public'}));item('Friends (Followers)',()=>update({visibility:'followers'}));
    item('Only me',()=>update({visibility:'private'}));item('Favorites',()=>update({visibility:'favorites'}));menu.classList.add('on')}
  function editCaption(){menu.textContent='';const c=document.getElementById('ysCap');el('b','Edit caption',menu);
    const t=el('textarea','',menu);t.maxLength=300;t.rows=3;t.value=c?.textContent||'';t.placeholder='Write a caption…';
    const n=el('small','',menu),count=()=>n.textContent=t.value.length+'/300';t.oninput=count;count();
    const row=el('div','',menu);row.className='ysRow';const no=el('button','Cancel',row),ok=el('button','Save',row);ok.className='main';
    no.onclick=shut;ok.onclick=async()=>{ok.disabled=true;if(await update({caption:t.value.trim()})){if(c)c.textContent=t.value.trim();shut()}ok.disabled=false};
    menu.classList.add('on');t.focus()}
  more.onclick=()=>{if(!id)return;sheet.classList.remove('on');menu.textContent='';
    if(owner===me){
      item('Edit caption',editCaption);
      item('Delete',()=>document.getElementById('storyDelete')?.click());
      item('Story settings',settings);
    }else{
      item('Mute',()=>hide(876000));item('Not interested',()=>hide(24));
      item('Interested',()=>{const f=get('fav');f[owner]=1;put('fav',f);const h=get('hide');delete h[owner];put('hide',h);say('✓ இவங்க story முன்னாடி வரும்');arrange()});
    }
    if(Object.keys(get('hide')).length)item('Unmute all',()=>{put('hide',{});arrange()});
    item('Close story',()=>x.click());menu.classList.add('on')};
  function arrange(){if(!strip)return;const h=get('hide'),f=get('fav'),add=strip.querySelector('.story-add');let prev=add;
    strip.querySelectorAll('[data-story-user]').forEach(c=>{const u=c.dataset.storyUser;c.hidden=h[u]>Date.now();
      if(f[u]&&prev){if(prev.nextElementSibling!==c)prev.after(c);prev=c}})}
  if(strip)new MutationObserver(arrange).observe(strip,{childList:true});
  async function setup(m){
    const my=++seq;media=m;id=body.dataset.storyId;owner=body.dataset.owner;shut();input.value='';
    me=(await sb().auth.getSession()).data.session?.user.id;if(my!==seq)return;
    eye.hidden=owner!==me;eye.textContent='👁';
    const r=await sb().from('stories').select('caption').eq('id',id).maybeSingle();if(my!==seq)return;
    const c=el('div',r.data?.caption||'');c.id='ysCap';(m.closest('.ysv')||m).after(c);
    if(owner===me){const v=await sb().from('story_views').select('viewer_id',{count:'exact',head:true}).eq('story_id',id);if(my===seq)eye.textContent='👁 '+(v.count||0)}
  }
  new MutationObserver(()=>{const m=body.querySelector('.story-media');if(m===media)return;if(m)setup(m);else{seq++;media=null;id=null;shut()}}).observe(body,{childList:true});
  /* tap the media to close a sheet; swipe down to close the story */
  let y=null;
  body.addEventListener('touchstart',e=>y=e.touches[0].clientY,{passive:true});
  body.addEventListener('touchend',e=>{if(y!==null&&e.changedTouches[0].clientY-y>120)x.click();y=null});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

/* Overlay footer + heart button: tap = ❤️, long press = reaction picker */
(function(){
function start(){
  const body=document.getElementById('storyViewerBody'),foot=document.getElementById('ysFoot');if(!body||!foot)return;
  const box=foot.parentNode,plus=foot.children[1];
  const st=document.createElement('style');
  st.textContent=`
#storyViewerBody{position:relative;z-index:0;overflow:hidden!important}
#storyViewerPanel #storyViewerBody .ysv{position:absolute;inset:0;height:100%!important;margin:0}
#storyViewerPanel #storyViewerBody .story-reactions{display:none!important}
#storyViewerPanel #storyViewerBody .story-caption-emoji,#storyViewerBody #ysCap{position:absolute;left:0;right:0;z-index:5;pointer-events:none;background:none;text-shadow:0 1px 4px #000;padding:0 14px}
#storyViewerPanel #storyViewerBody .story-caption-emoji{bottom:80px}#storyViewerBody #ysCap{bottom:126px}
#storyViewerPanel #ysFoot{position:absolute;left:0;right:0;bottom:env(safe-area-inset-bottom,0px);z-index:3;background:linear-gradient(transparent,#0009);grid-template-columns:1fr 48px auto!important}
#ysFoot>button.ysPlusOff{display:none!important}
#ysHeart{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none;font-size:1.5rem;padding:0}
#ysPick{position:absolute;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:6;display:flex;gap:6px;padding:8px;border-radius:99px;background:#000a}
#ysPick[hidden]{display:none}#ysPick button{width:48px;height:48px;border:0;border-radius:50%;background:none;font-size:1.8rem}
.ysFly{position:absolute;bottom:80px;z-index:3;pointer-events:none;font-size:2.6rem;animation:ysFly 1.8s ease-out forwards}
@keyframes ysFly{0%{transform:scale(.4);opacity:0}20%{opacity:1}100%{transform:translateY(-55vh) scale(1.5);opacity:0}}`;
  document.head.appendChild(st);
  plus.classList.add('ysPlusOff');
  const heart=document.createElement('button');heart.id='ysHeart';heart.type='button';heart.textContent='❤️';heart.setAttribute('aria-label','React (long press for more)');
  plus.after(heart);
  const pick=document.createElement('div');pick.id='ysPick';pick.hidden=true;box.appendChild(pick);
  function fly(e){for(let i=0;i<6;i++){const s=document.createElement('span');s.className='ysFly';s.textContent=e;s.style.left=(10+Math.random()*75)+'%';s.style.animationDelay=i*120+'ms';s.style.opacity=0;box.appendChild(s);setTimeout(()=>s.remove(),2800)}}
  async function react(e){
    pick.hidden=true;const sid=body.dataset.storyId;if(!sid)return;fly(e);
    const own=body.querySelector('[data-story-emoji="'+e+'"]');if(own){own.click();return}
    const sb=window.__sb,me=(await sb.auth.getSession()).data.session?.user.id;if(!me)return;
    const r=await sb.from('story_reactions').upsert({story_id:sid,viewer_id:me,emoji:e},{onConflict:'story_id,viewer_id'});
    if(r.error)console.warn('reaction not saved',r.error.message);
  }
  ['❤️','😊','😢','😡'].forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent=e;b.onclick=()=>react(e);pick.appendChild(b)});
  let timer=0,held=false;
  heart.addEventListener('pointerdown',()=>{held=false;clearTimeout(timer);timer=setTimeout(()=>{held=true;pick.hidden=false;navigator.vibrate&&navigator.vibrate(20)},450)});
  ['pointerup','pointercancel','pointerleave'].forEach(t=>heart.addEventListener(t,()=>clearTimeout(timer)));
  heart.addEventListener('contextmenu',e=>e.preventDefault());
  heart.onclick=()=>{if(held){held=false;return}pick.hidden?react('❤️'):pick.hidden=true};
  document.addEventListener('pointerdown',e=>{if(!pick.contains(e.target)&&e.target!==heart)pick.hidden=true},true);
  new MutationObserver(()=>pick.hidden=true).observe(body,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
