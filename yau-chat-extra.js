/* Chat extras: online, typing, reply, search. No database changes. */
(function(){
const $=id=>document.getElementById(id);
let sb,me,pair=null,peer=null,quote='',online=new Set(),hideT,lastSent=0;
function make(tag,props,parent,before){const e=Object.assign(document.createElement(tag),props);parent.insertBefore(e,before||null);return e}
const timer=setInterval(async()=>{
  if(!window.__sb||!$('chatMessages'))return;
  const u=(await window.__sb.auth.getUser()).data.user; if(!u||me)return;
  me=u.id; sb=window.__sb; clearInterval(timer); init();
},1000);
function init(){
  const list=$('chatMessages'),body=list.parentNode,input=$('messageBody'),send=$('sendMessage');
  const status=make('div',{className:'small'},body,list);
  const search=make('input',{type:'search',placeholder:'Search chat',className:'notranslate'},body,list);
  search.style.cssText='width:100%;margin:6px 0;padding:8px 12px;border-radius:12px;border:1px solid var(--line)';
  const bar=make('button',{type:'button',className:'btn secondary',hidden:true},body,list.nextSibling);
  const clearQuote=()=>{quote='';bar.hidden=true};
  bar.onclick=clearQuote;
  const filter=()=>{const q=search.value.trim().toLowerCase();
    list.querySelectorAll('[data-mid]').forEach(m=>{const d=q&&!m.textContent.toLowerCase().includes(q)?'none':'';if(m.style.display!==d)m.style.display=d})};
  const decorate=()=>{
    list.querySelectorAll('[data-mid]:not(.shot-note)').forEach(m=>{
      if(m.querySelector('.yrep'))return;
      const b=make('button',{type:'button',className:'yrep',textContent:'↩'},m.querySelector('.small')||m);
      b.setAttribute('aria-label','Reply'); b.style.cssText='border:0;background:none;color:inherit;padding:2px 10px';
      b.onclick=e=>{e.stopPropagation();const c=m.cloneNode(true);c.querySelectorAll('.small,button').forEach(x=>x.remove());
        quote=(c.textContent.trim()||'📎 Media').slice(0,60);bar.textContent='↪ '+quote+'  ✕';bar.hidden=false;input.focus()};
    });
    filter();
  };
  new MutationObserver(decorate).observe(list,{childList:true,subtree:true});
  search.oninput=filter;
  const addQuote=()=>{const t=input.value.trim();if(quote&&t){input.value='↪ “'+quote+'” — '+t;clearQuote()}};
  send.addEventListener('click',addQuote,true);
  document.addEventListener('keydown',e=>{if(e.target===input&&e.key==='Enter')addQuote()},true);
  const paint=()=>{status.textContent=peer&&online.has(peer)?'🟢 Online':''};
  const room=sb.channel('yau-online',{config:{presence:{key:me}}});
  room.on('presence',{event:'sync'},()=>{online=new Set(Object.keys(room.presenceState()));paint()})
      .subscribe(s=>{if(s==='SUBSCRIBED')room.track({at:Date.now()})});
  function open(id){
    if(!id||id===peer)return; peer=id; if(pair)sb.removeChannel(pair);
    clearQuote(); search.value=''; paint();
    pair=sb.channel('yau-typing-'+[me,id].sort().join('-'));
    pair.on('broadcast',{event:'typing'},m=>{if(m.payload.from!==peer)return;
      status.textContent='✍️ typing…';clearTimeout(hideT);hideT=setTimeout(paint,2500)}).subscribe();
  }
  document.addEventListener('yau:chat-open',e=>open(e.detail.id));

  /* multi-select: copy, delete for me, delete for everyone */
  const picked=new Set(); let selecting=false;
  const tool=(text,fn,parent)=>{const b=make('button',{type:'button',className:'btn secondary',textContent:text},parent);b.onclick=fn;return b};
  const top=make('div',{},body,list), acts=make('div',{hidden:true},body,list);
  acts.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
  const count=make('b',{},acts);
  const rows=()=>[...list.querySelectorAll('[data-mid]')];
  function mark(){
    rows().forEach(m=>{const v=picked.has(m.dataset.mid)?'2px solid var(--accent,#16865d)':'';if(m.style.outline!==v)m.style.outline=v});
    const t=picked.size+' selected';if(count.textContent!==t)count.textContent=t;
  }
  function mode(on){selecting=on;picked.clear();acts.hidden=!on;top.hidden=on;mark()}
  tool('☑️ Select',()=>mode(true),top);
  const chosen=()=>rows().filter(m=>picked.has(m.dataset.mid));
  const clean=m=>{const c=m.cloneNode(true);c.querySelectorAll('.small,button').forEach(x=>x.remove());return c.textContent.trim()};
  tool('Select all',()=>{rows().forEach(m=>{if(m.style.display!=='none')picked.add(m.dataset.mid)});mark()},acts);
  tool('📋 Copy',async()=>{const t=chosen().map(clean).filter(Boolean).join('\n');if(!t)return;
    try{await navigator.clipboard.writeText(t);mode(false)}catch(e){alert('Copy ஆகல')}},acts);
  tool('Delete for me',async()=>{const ids=[...picked];if(!ids.length||!confirm(ids.length+' message delete பண்ணவா?'))return;
    const r=await sb.from('message_hides').insert(ids.map(id=>({user_id:me,message_id:id})));
    if(r.error)return alert(r.error.message);mode(false);window.__loadChat&&window.__loadChat()},acts);
  tool('Delete for everyone',async()=>{
    const ids=chosen().filter(m=>m.style.textAlign==='right'&&!m.classList.contains('shot-note')).map(m=>m.dataset.mid);
    if(!ids.length)return alert('நீங்கள் அனுப்பிய message-ஐ select பண்ணுங்க');
    if(!confirm('உங்கள் '+ids.length+' message-ஐ இருவருக்கும் delete பண்ணவா?'))return;
    const r=await sb.from('messages').delete().in('id',ids).eq('sender_id',me).select('id');
    if(r.error)return alert(r.error.message);if(r.data.length<ids.length)alert((ids.length-r.data.length)+' message delete ஆகல');
    mode(false);window.__loadChat&&window.__loadChat()},acts);
  tool('✕',()=>mode(false),acts);
  const hold=e=>{const m=selecting&&list.contains(e.target)&&e.target.closest('[data-mid]');if(!m)return;
    e.stopPropagation();if(e.type!=='click')return;e.preventDefault();
    const id=m.dataset.mid;picked.has(id)?picked.delete(id):picked.add(id);mark()};
  ['click','pointerdown','contextmenu'].forEach(t=>body.addEventListener(t,hold,true));
  new MutationObserver(mark).observe(list,{childList:true});

  /* jump to latest message */
  const down=tool('⬇️',()=>{list.scrollTop=list.scrollHeight},body);
  body.insertBefore(down,list.nextSibling);down.hidden=true;
  list.addEventListener('scroll',()=>{down.hidden=list.scrollHeight-list.scrollTop-list.clientHeight<120});

  /* keep unsent text for each chat */
  const key=()=>'yau_draft_'+me+'_'+peer;
  const save=()=>{try{peer&&localStorage.setItem(key(),input.value)}catch(e){}};
  input.addEventListener('input',save);
  send.addEventListener('click',()=>{try{localStorage.removeItem(key())}catch(e){}},true);
  document.addEventListener('yau:chat-open',()=>{mode(false);try{input.value=localStorage.getItem(key())||''}catch(e){}});
  open(window.__chatUser);
  input.addEventListener('input',()=>{if(pair&&Date.now()-lastSent>1500){lastSent=Date.now();pair.send({type:'broadcast',event:'typing',payload:{from:me}})}});
  decorate();
}
})();
