/* YAU MUSIC: plays the song on older posts / reels. */
(()=>{
const $=id=>document.getElementById(id),sb=()=>window.__sb;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okUrl=u=>/^(https:\/\/|blob:)/.test(u||'');
const COLS='id,title,movie,music_director,year,audio_url,audio_path,uploader_name,status,confirmed_at,reject_reason,created_at,rttl';
 async function signSong(s){if(!s)return s;if(s.audio_path){const r=await sb().storage.from('songs').createSignedUrl(s.audio_path,3600);s.audio_url=!r.error&&r.data?.signedUrl?r.data.signedUrl:'';}return s;}
let A=new Audio(),playBtn=null;

/* ---------- styles ---------- */
const st=document.createElement('style');st.textContent=`
.ys-ov{position:fixed;inset:0;z-index:200;background:rgba(7,20,22,.55);display:flex;align-items:flex-end;justify-content:center}
.ys-box{position:relative;width:100%;max-width:520px;max-height:92dvh;overflow:auto;background:#fff;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px))}
@media(min-width:600px){.ys-ov{align-items:center}.ys-box{border-radius:22px}}
.ys-box h2{margin:0 36px 10px 0;font-size:1.15rem;color:var(--ink)}
.ys-x{position:absolute;top:10px;right:12px;border:0;background:var(--mint);width:34px;height:34px;border-radius:50%;font-size:1.3rem;line-height:1}
.ys-tabs{display:flex;gap:6px;margin-bottom:12px}
.ys-tabs button{flex:1;border:0;border-radius:12px;padding:9px 6px;background:var(--mint);font-weight:700;font-size:.9rem}
.ys-tabs button.on{background:var(--teal);color:#fff}
.ys-f{display:flex;flex-direction:column;gap:10px}
.ys-f label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:.88rem}
.ys-f input[type=text],.ys-f select,.ys-f input[type=file],.ys-search{padding:11px;border:1.5px solid var(--line);border-radius:12px;font-size:16px;background:#f6faf9;width:100%}
.ys-tick{flex-direction:row!important;align-items:flex-start;gap:9px!important;padding:12px;border:1.5px solid var(--gold);border-radius:14px;background:#fff8e4;font-weight:500!important;line-height:1.45}
.ys-tick input{width:20px;height:20px;margin-top:2px;flex:none}
.ys-f button.btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
.ys-msg{min-height:1.2em;font-size:.88rem;font-weight:600;color:var(--teal)}.ys-msg.err{color:var(--red)}
.ys-row{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
.ys-row .t{flex:1;min-width:0}.ys-row b{display:block}.ys-row small{display:block;color:var(--muted);line-height:1.35}
.ys-row button{border:0;border-radius:10px;padding:8px 11px;font-weight:700;background:var(--mint)}
.ys-row button.go{background:var(--gold)}.ys-row button.no{background:#fde4e2;color:var(--red)}
.ys-pill{display:inline-block;padding:1px 8px;border-radius:99px;font-size:.72rem;font-weight:700;background:var(--mint)}
.ys-pill.pending{background:#fff1cc}.ys-pill.rejected,.ys-pill.removed{background:#fde4e2;color:var(--red)}
.ys-sel,.ys-chip{display:flex;align-items:center;gap:10px;margin:8px 0;padding:10px 12px;border-radius:14px;background:var(--mint);color:var(--ink)}
.ys-chip{margin:8px 14px}.ys-sel .t,.ys-chip .t{flex:1;min-width:0}.ys-sel small,.ys-chip small{display:block;color:var(--muted);line-height:1.35}
.ys-chips{display:flex;gap:6px;overflow-x:auto;margin:8px 0}.ys-chips button{flex:none;border:1px solid var(--line);background:#fff;border-radius:99px;padding:7px 12px;font-weight:700}.ys-sl{display:flex;flex-direction:column;gap:2px;font-size:.85rem;font-weight:600;margin:4px 0}.ys-sl span{display:flex;justify-content:space-between}.ys-sl input{width:100%;accent-color:var(--teal)}
.ys-sel button,.ys-chip button{border:0;border-radius:50%;width:34px;height:34px;background:#fff;font-weight:700}
.ys-page{position:fixed;inset:0;z-index:150;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}
.ys-ph{position:sticky;top:0;z-index:2;display:flex;gap:10px;align-items:center;padding:12px 14px;background:#fff;border-bottom:1px solid var(--line);font-size:1.05rem;color:var(--ink)}
.ys-ph button{border:0;background:var(--mint);border-radius:50%;width:36px;height:36px;font-size:1.1rem}
.ys-pb{max-width:640px;margin:auto;padding:12px 12px calc(40px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}
.ys-pb h2{margin:0 0 10px;font-size:1.05rem;color:var(--ink)}
#ysOpen{position:fixed;left:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:90;border:0;border-radius:99px;padding:10px 14px;background:var(--teal);color:#fff;font-weight:700;box-shadow:0 6px 16px rgba(0,0,0,.25)}
.ys-rs{position:absolute;left:12px;right:76px;bottom:64px;z-index:6;display:flex;gap:8px;align-items:center;padding:7px 11px;border-radius:14px;background:rgba(0,0,0,.5);color:#fff;font-size:.85rem;line-height:1.3}
.ys-rs small{display:block;opacity:.8}.ys-rs .t{flex:1;min-width:0}.ys-rs button{border:0;background:none;color:#fff;font-size:1.1rem}
.ys-chips button.on{background:var(--teal);color:#fff;border-color:var(--teal)}
.ys-cw{position:relative;width:fit-content;margin:0 auto;overflow:hidden;border-radius:14px;touch-action:none;background:#000}.ys-cw canvas{display:block}
.ys-cr{position:absolute;border:2px solid #fff;box-shadow:0 0 0 100vmax rgba(0,0,0,.55);cursor:move;display:none;box-sizing:border-box}.ys-cr i{position:absolute;width:26px;height:26px;background:#fff;border:2px solid var(--teal);border-radius:50%;margin:-13px 0 0 -13px}
.ys-wvw{position:relative;border-radius:12px;overflow:hidden;background:#eef5f3;height:84px}
.ys-wv{position:absolute;inset:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch}.ys-wv::-webkit-scrollbar{display:none}
.ys-hl{position:absolute;top:0;bottom:0;border:2px solid var(--teal);border-radius:6px;background:rgba(15,118,110,.10);box-shadow:0 0 0 100vmax rgba(255,255,255,.72);pointer-events:none;box-sizing:border-box}
.ys-sub{font-size:.8rem;color:var(--muted);line-height:1.35;margin:1px 0}.ys-sub b,.ys-t{color:var(--ink)}.ys-t{font-weight:700}
.ys-sz{font-size:.8rem;color:var(--muted);background:var(--mint);border-radius:10px;padding:7px 10px;line-height:1.4}`;
st.textContent+='.ys-chip{display:none!important}';st.textContent+='.posthead .meta{display:flex;flex-direction:column}.posthead .meta .ys-sub{order:9;margin-top:4px;padding:4px 8px;border-radius:10px;background:linear-gradient(90deg,#fff8e4,#fff);border-left:3px solid var(--gold);font-size:.74rem;line-height:1.35;color:var(--muted)}.ys-sub .ys-t{font-family:DotGothic16,Latha,"Mukta Malar",sans-serif;font-size:.86rem;font-weight:700;color:#0B3B3C}.posthead .meta .ys-sub b{display:inline;white-space:normal;overflow:visible}';document.head.appendChild(st);
function play(url,btn){if(!okUrl(url))return;toneStop();if(playBtn===btn&&!A.paused){A.pause();btn.textContent='▶';return}
 if(playBtn)playBtn.textContent='▶';playBtn=btn;A.onloadedmetadata=null;A.ontimeupdate=null;A.src=url;A.play().catch(()=>{});btn.textContent='⏸';A.onended=()=>{btn.textContent='▶'}}
const CLIP=20,LEN=s=>Math.min(CLIP,+s.len||CLIP),fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function playClip(url,btn,start,len){if(!okUrl(url))return;toneStop();start=+start||0;len=+len||CLIP;
 if(playBtn===btn&&!A.paused){A.pause();btn.textContent='▶';return}
 if(playBtn)playBtn.textContent='▶';playBtn=btn;A.onloadedmetadata=()=>{A.currentTime=start;A.play().catch(()=>{})};
 A.ontimeupdate=()=>{if(A.currentTime>=start+len){A.pause();btn.textContent='▶'}};A.onended=()=>{btn.textContent='▶'};A.src=url;btn.textContent='⏸'}
const meta=s=>esc([s.movie,s.music_director,s.year].filter(Boolean).join(' · '));
const credit=s=>s.rttl?'🎹 Ringtone · '+esc(s.uploader_name||'YAU'):(s.local||s.status==='personal'?'🎵 Own song · ':'🎁 Donated by ')+esc(s.uploader_name||'Member');
/* ---------- RTTL ringtone = Nokia keypad beep (text only, no audio file / storage) ---------- */
const TN={ac:null,m:null,t:[],btn:null},SEMI={c:0,'c#':1,d:2,'d#':3,e:4,f:5,'f#':6,g:7,'g#':8,a:9,'a#':10,b:11};
function rttlPlan(txt){const p=String(txt||'').trim().split(':');if(p.length<3)return null;const d0={d:4,o:6,b:63};
 p[1].split(',').forEach(x=>{const m=x.trim().toLowerCase().match(/^([dob])=(\d+)$/);if(m)d0[m[1]]=+m[2]});if(d0.b<20||d0.b>400)return null;
 const out=[];let at=0;
 for(const t of p.slice(2).join(':').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)){
  const m=t.match(/^(\d+)?(p|[a-g]#?)(\.)?(\d)?(\.)?$/);if(!m)return null;const d=m[1]?+m[1]:d0.d;if(![1,2,4,8,16,32].includes(d))return null;
  const o=m[4]?+m[4]:d0.o;let len=(240/d0.b)/d;if(m[3]||m[5])len*=1.5;
  out.push({at,len,f:m[2]==='p'?0:440*Math.pow(2,(12*(o+1)+SEMI[m[2]]-69)/12)});at+=len;if(out.length>300||at>90)return null}
 return out.length?{pl:out,end:at}:null}
function toneStop(){TN.t.forEach(clearTimeout);TN.t=[];if(TN.m){try{TN.m.disconnect()}catch(_){}TN.m=null}if(TN.btn){TN.btn.textContent='▶';TN.btn=null}}
function tonePlay(txt,btn,loop){toneStop();const r=rttlPlan(txt);if(!r)return;A.pause();if(playBtn){playBtn.textContent='▶';playBtn=null}
 try{const c=TN.ac||(TN.ac=new(window.AudioContext||window.webkitAudioContext)());if(c.state==='suspended')c.resume();
  const run=()=>{TN.m=c.createGain();TN.m.gain.value=.25;TN.m.connect(c.destination);const t0=c.currentTime+.05;
   r.pl.forEach(x=>{if(!x.f)return;const o=c.createOscillator(),g=c.createGain(),a=t0+x.at;o.type='square';o.frequency.value=x.f;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(1,a+.004);g.gain.setValueAtTime(1,a+x.len*.88);g.gain.linearRampToValueAtTime(0,a+x.len*.95);o.connect(g);g.connect(TN.m);o.start(a);o.stop(a+x.len)});
   TN.t=[setTimeout(()=>{if(loop){try{TN.m.disconnect()}catch(_){}run()}else toneStop()},(r.end+.15)*1000)]};
  TN.btn=btn||null;if(btn)btn.textContent='⏸';run()}catch(_){toneStop()}}
let ft;async function decorate(){const F=$('feed');if(!F||!sb())return;
 const arts=[...F.querySelectorAll('article.post[data-id]:not([data-ys])')];if(!arts.length)return;arts.forEach(a=>a.dataset.ys=1);
 const p=await sb().from('posts').select('id,song_id,song_start,song_len').in('id',arts.map(a=>a.dataset.id)).not('song_id','is',null);if(!p.data||!p.data.length)return;
 const s=await sb().from('yau_songs').select(COLS).in('id',[...new Set(p.data.map(x=>x.song_id))]);const M={};const signed=await Promise.all((s.data||[]).map(signSong));signed.forEach(x=>M[x.id]=x);
 p.data.forEach(x=>{const song=M[x.song_id],art=F.querySelector('article.post[data-id="'+x.id+'"]');if(!song||!art||art.querySelector('.ys-sub'))return;
  const pb=document.createElement('button');
  const mt=art.querySelector('.posthead .meta');if(mt){const d=document.createElement('div');d.className='ys-sub';d.innerHTML='🎵 <span class="ys-t">'+esc(song.title)+'</span> · '+meta(song)+'<br>'+credit(song)+'';mt.insertBefore(d,mt.children[1]||null)}
  bindTap(art,song,x.song_start,pb,x.song_len)})}

/* auto: post screen-la varumbodhu song thaanaa play; vittu poga pause. Photo tap = play/stop. Video play/pause = song play/pause (video muted) */
const AIO=new IntersectionObserver(es=>es.forEach(e=>{const h=e.target._ys;if(h)e.isIntersecting?h.on():h.off()}),{threshold:.6});
function bindTap(art,song,start,pb,len){const med=[...art.querySelectorAll('img,video')].find(e=>!e.closest('.posthead,.avatar,button'));if(!med)return;
 const isOn=()=>song.rttl?TN.btn===pb:(playBtn===pb&&!A.paused),go=()=>{if(!isOn()){if(song.rttl)tonePlay(song.rttl,pb);else playClip(song.audio_url,pb,start,len)}},stop=()=>{if(isOn()){if(song.rttl)toneStop();else{A.pause();pb.textContent='▶'}}};
 if(med.tagName==='VIDEO'){med.muted=true;med.addEventListener('volumechange',()=>{if(!med.muted)med.muted=true});
  med.addEventListener('play',go);med.addEventListener('pause',stop);med.addEventListener('ended',stop);
  med._ys={on:()=>{med.play().catch(()=>{})},off:()=>{med.pause();stop()}}}
 else{med.style.cursor='pointer';med.addEventListener('click',e=>{e.stopPropagation();isOn()?stop():go()});med._ys={on:go,off:stop}}
 AIO.observe(med)}

/* ---------- song in Reel: video muted, song plays while the card is on screen ---------- */
const R=new Audio();R.loop=true;let rmute=false,SONGM={};
function reelHook(S,P){
 const io=new IntersectionObserver(es=>es.forEach(e=>{const c=e.target,s=SONGM[c.dataset.song];if(!s)return;
  if(s.rttl){if(e.isIntersecting){R.pause();A.pause();R._c=c;if(!rmute)tonePlay(s.rttl,null,true)}else if(R._c===c){toneStop()}return}
  if(e.isIntersecting){A.pause();const st=+c.dataset.ss||0,ln=+c.dataset.sl||CLIP;R.onloadedmetadata=()=>{R.currentTime=st};R.ontimeupdate=()=>{if(R.currentTime>=st+ln)R.currentTime=st};R.src=s.audio_url;R.muted=rmute;R.play().catch(()=>{});const v=c.querySelector('video');if(v)v.muted=true}
  else if(R._c===c){R.pause()}if(e.isIntersecting)R._c=c}),{root:S,threshold:.65});
 async function deco(){const cards=[...S.querySelectorAll('.frc[data-id]:not([data-ys])')];if(!cards.length)return;cards.forEach(c=>c.dataset.ys=1);
  const p=await sb().from('posts').select('id,song_id,song_start,song_len').in('id',cards.map(c=>c.dataset.id)).not('song_id','is',null);if(!p.data||!p.data.length)return;
  const q=await sb().from('yau_songs').select(COLS).in('id',[...new Set(p.data.map(x=>x.song_id))]);const signed=await Promise.all((q.data||[]).map(signSong));signed.forEach(x=>SONGM[x.id]=x);
  p.data.forEach(x=>{const s=SONGM[x.song_id],c=S.querySelector('.frc[data-id="'+x.id+'"]');if(!s||!c||(!s.rttl&&!okUrl(s.audio_url)))return;c.dataset.song=s.id;c.dataset.ss=x.song_start||0;c.dataset.sl=x.song_len||CLIP;
   const d=document.createElement('div');d.className='ys-rs';d.innerHTML='<span>🎵</span><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+' · '+credit(s)+'</small></div><button aria-label="Mute song">'+(rmute?'🔇':'🔊')+'</button>';
   d.querySelector('button').onclick=e=>{rmute=!rmute;R.muted=rmute;if(rmute)toneStop();S.querySelectorAll('.ys-rs button').forEach(b=>b.textContent=rmute?'🔇':'🔊')};c.appendChild(d);
   const v=c.querySelector('video');if(v)v.addEventListener('volumechange',()=>{if(!v.muted)v.muted=true});io.observe(c)})}
 let t;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(deco,150)}).observe(S,{childList:true});deco();
 if(P)new MutationObserver(()=>{if(!P.classList.contains('open')){R.pause();toneStop()}}).observe(P,{attributes:true,attributeFilter:['class']})}
const rw=setInterval(()=>{const S=$('frS');if(S&&sb()){clearInterval(rw);reelHook(S,$('frP'))}},800);

const boot=setInterval(()=>{const F=$('feed');if(!F||!sb()||$('app')?.classList.contains('hidden'))return;clearInterval(boot);
 new MutationObserver(()=>{clearTimeout(ft);ft=setTimeout(decorate,150)}).observe(F,{childList:true,subtree:true});decorate();
},500);
})();
