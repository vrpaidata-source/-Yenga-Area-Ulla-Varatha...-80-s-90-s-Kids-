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
  search.style.cssText='width:100%;box-sizing:border-box;padding:8px 12px';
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
      status.textContent='✍️ typing…';clearTimeout(hideT);hideT=setTimeout(paint,2500)}).on('broadcast',{event:'changed'},()=>window.__loadChat&&window.__loadChat()).subscribe();
  }
  document.addEventListener('yau:chat-open',e=>open(e.detail.id));

  /* long-press select + 90s window theme */
  const css=make('style',{},document.head);
  css.textContent=`
#chat{font-family:Tahoma,"MS Sans Serif","Noto Sans Tamil",sans-serif}
#messagesPanel #chat:not(.hidden){background:#c0c0c0}
#chat .yrh{background:linear-gradient(90deg,#000080,#1084d0);color:#fff;border:3px outset #dfdfdf}
#chat .yrh .small,#chat .yrh button{color:#fff}
#chat .ytabs{background:#c0c0c0}
#chat .ytabs button{border:2px outset #fff;border-radius:0;background:#c0c0c0;color:#000}
#chat .ytabs button.on{border-style:inset;background:#dfdfdf}
#chat #chatBody .chat-safety{background:#ffffe1;color:#000;border:1px solid #000;margin:4px}
#chat #chatMessages{background:#fff;border:3px inset #dfdfdf;margin:0 4px;padding:8px}
#chat #chatMessages [data-mid]{border:2px outset #fff;border-radius:0!important;background:#dfdfdf;color:#000;width:fit-content;max-width:85%;margin:5px auto 5px 0;padding:6px 9px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#chat #chatMessages [data-mid][style*="right"]{background:#ffffc0;margin:5px 0 5px auto}
#chat #chatMessages [data-mid].ysel{background:#000080!important;color:#fff}
#chat #chatMessages .ysel *{color:#fff}
#chat input,#chat textarea{border:2px inset #dfdfdf!important;border-radius:0!important;background:#fff;color:#000}
#chat #chatBody .composer{background:#c0c0c0}
#chat .btn,.ydlg button{border:3px outset #fff!important;border-radius:0!important;background:#c0c0c0!important;color:#000!important;box-shadow:none}
#chat .btn:active,.ydlg button:active{border-style:inset!important}
.ybar{display:flex;gap:4px;align-items:center;padding:4px;flex:none;background:#c0c0c0}
.ybar[hidden],.ydlg[hidden]{display:none!important}
.ybar .btn{width:auto;margin:0;padding:6px 12px;min-height:40px}
.ybar.sel{background:#000080;color:#fff}.ybar.sel b{flex:1;padding-left:6px}
.ydlg{position:fixed;inset:0;z-index:100001;background:#0006;display:flex;align-items:center;justify-content:center}
.ydlg>div{width:min(300px,86vw);background:#c0c0c0;border:3px outset #fff;font-family:Tahoma,"Noto Sans Tamil",sans-serif}
.ydlg h4{margin:0;padding:8px 10px;background:#000080;color:#fff}
.ydlg button{display:block;width:calc(100% - 20px);margin:10px;padding:11px;font:inherit}`;
  const picked=new Set(); let selecting=false;
  const tool=(text,fn,parent,label)=>{const b=make('button',{type:'button',className:'btn secondary',textContent:text},parent);b.onclick=fn;b.title=label||text;b.setAttribute('aria-label',b.title);return b};
  const menu=make('div',{className:'ybar'},body,list), acts=make('div',{className:'ybar sel',hidden:true},body,list);
  search.hidden=true;
  const dlg=make('div',{className:'ydlg',hidden:true},document.body), win=make('div',{},dlg);
  const close=()=>{dlg.hidden=true};
  dlg.onclick=e=>{if(e.target===dlg)close()};
  const rows=()=>[...list.querySelectorAll('[data-mid]')];
  const chosen=()=>rows().filter(m=>picked.has(m.dataset.mid));
  const clean=m=>{const c=m.cloneNode(true);c.querySelectorAll('.small,button').forEach(x=>x.remove());return c.textContent.trim()};
  function mark(){rows().forEach(m=>m.classList.toggle('ysel',picked.has(m.dataset.mid)));count.textContent=picked.size+' selected';if(typeof emo!=='undefined'){emo.hidden=!selecting||picked.size!==1;edit.hidden=picked.size!==1||!editable(chosen()[0])}}
  function mode(on){selecting=on;picked.clear();acts.hidden=!on;menu.hidden=on;mark()}
  tool('✕',()=>mode(false),acts,'Cancel');
  const count=make('b',{},acts);
  tool('All',()=>{rows().forEach(m=>{if(m.style.display!=='none')picked.add(m.dataset.mid)});mark()},acts,'Select all');
  tool('📋',async()=>{const t=chosen().map(clean).filter(Boolean).join('\n');if(!t)return;
    try{await navigator.clipboard.writeText(t);mode(false)}catch(e){alert('Copy ஆகல')}},acts,'Copy');
  async function remove(everyone,ids){close();
    const r=everyone?await sb.from('messages').delete().in('id',ids).eq('sender_id',me).select('id')
      :await sb.from('message_hides').insert(ids.map(id=>({user_id:me,message_id:id})));
    if(r.error)return alert(r.error.message);
    if(everyone&&r.data.length<ids.length)alert((ids.length-r.data.length)+' message delete ஆகல');
    mode(false);window.__loadChat&&window.__loadChat()}
  tool('🗑️',()=>{const sel=chosen();if(!sel.length)return;const ids=sel.map(m=>m.dataset.mid);
    win.textContent='';make('h4',{textContent:'Delete '+ids.length+' message'+(ids.length>1?'s':'')+'?'},win);
    if(sel.every(m=>m.style.textAlign==='right'&&!m.classList.contains('shot-note')))tool('Delete for everyone',()=>remove(true,ids),win);
    tool('Delete for me',()=>remove(false,ids),win);tool('Cancel',close,win);dlg.hidden=false},acts,'Delete');
  tool('🔍 Find',()=>{search.hidden=!search.hidden;if(search.hidden){search.value='';filter()}else search.focus()},menu);
  tool('☑ Select',()=>mode(true),menu);
  const EMO=['❤️','👍','😂','😮','😢','🙏'];
  const ping=()=>pair&&pair.send({type:'broadcast',event:'changed',payload:{}});
  const emo=make('div',{className:'ybar',hidden:true},body,list);
  async function paintReacts(){
    const ms=rows(); if(!ms.length)return;
    const r=await sb.from('yau_msg_reactions').select('message_id,user_id,emoji').in('message_id',ms.map(m=>m.dataset.mid)); if(r.error)return;
    ms.forEach(m=>{m.querySelector('.yre')?.remove();const x=r.data.filter(a=>a.message_id===m.dataset.mid);
      if(x.length)make('div',{className:'small yre',textContent:x.map(a=>a.emoji).join(' ')},m)});
  }
  async function react(e){
    const id=[...picked][0];
    const old=await sb.from('yau_msg_reactions').select('emoji').eq('message_id',id).eq('user_id',me).maybeSingle();
    const r=old.data&&old.data.emoji===e?await sb.from('yau_msg_reactions').delete().eq('message_id',id).eq('user_id',me)
      :await sb.from('yau_msg_reactions').upsert({message_id:id,user_id:me,emoji:e},{onConflict:'message_id,user_id'});
    if(r.error)return alert(r.error.message); mode(false);paintReacts();ping();
  }
  EMO.forEach(e=>tool(e,()=>react(e),emo,'React '+e));
  const editable=m=>m&&m.style.textAlign==='right'&&!m.classList.contains('shot-note')&&!m.querySelector('img,video,audio,a')&&clean(m);
  const edit=tool('✏️',()=>{const m=chosen()[0];if(!editable(m))return;const id=m.dataset.mid;
    win.textContent='';make('h4',{textContent:'Edit message'},win);
    const t=make('textarea',{value:clean(m),rows:3,maxLength:4000},win);t.style.cssText='display:block;width:calc(100% - 20px);margin:10px;box-sizing:border-box;font:inherit';
    tool('Save',async()=>{const r=await sb.rpc('yau_edit_message',{p_id:id,p_body:t.value});
      if(r.error)return alert(r.error.message);if(!r.data)return alert('15 நிமிடத்துக்குள் அனுப்பியதை மட்டும் edit பண்ணலாம்');
      close();mode(false);window.__loadChat&&window.__loadChat();ping()},win);
    tool('Cancel',close,win);dlg.hidden=false;t.focus()},acts,'Edit');
  new MutationObserver(paintReacts).observe(list,{childList:true});paintReacts();
  const toggle=id=>{picked.has(id)?picked.delete(id):picked.add(id);if(!picked.size)mode(false);else mark()};
  let timer2,x0,y0,held=false;
  const stopHold=()=>clearTimeout(timer2);
  list.addEventListener('pointerdown',e=>{held=false;stopHold();const m=e.target.closest('[data-mid]');if(!m||selecting)return;
    x0=e.clientX;y0=e.clientY;timer2=setTimeout(()=>{held=true;mode(true);toggle(m.dataset.mid);navigator.vibrate&&navigator.vibrate(30)},450)});
  list.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x0,e.clientY-y0)>10)stopHold()});
  ['pointerup','pointercancel','scroll'].forEach(t=>list.addEventListener(t,stopHold));
  list.addEventListener('contextmenu',e=>{if(e.target.closest('[data-mid]'))e.preventDefault()});
  list.addEventListener('click',e=>{const m=e.target.closest('[data-mid]');if(!m||(!selecting&&!held))return;
    e.preventDefault();e.stopPropagation();if(held){held=false;return}toggle(m.dataset.mid)},true);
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
  document.addEventListener('yau:chat-open',()=>{mode(false);close();try{input.value=localStorage.getItem(key())||''}catch(e){}});
  open(window.__chatUser);
  input.addEventListener('input',()=>{if(pair&&Date.now()-lastSent>1500){lastSent=Date.now();pair.send({type:'broadcast',event:'typing',payload:{from:me}})}});
  decorate();
}
})();
